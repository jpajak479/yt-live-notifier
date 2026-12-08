import os
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import FastAPI, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import text

from app.config import settings
from app.database import engine, Base, get_db
from app.models import User, AppSetting, utcnow
from app.security import get_password_hash
from app.services.monitor import get_app_setting
from app.schemas import HealthResponse

from app.api.auth import router as auth_router
from app.api.channels import router as channels_router
from app.api.streams import router as streams_router
from app.api.dashboard import router as dashboard_router
from app.api.settings import router as settings_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [%(name)s]: %(message)s"
)
logger = logging.getLogger("yt-live-notifier")

async def init_database():
    logger.info("Initializing database tables and default admin...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Seed initial admin user if none exists
    from app.database import AsyncSessionLocal
    async with AsyncSessionLocal() as session:
        user_res = await session.execute(select(User).limit(1))
        if not user_res.scalars().first():
            if not settings.ADMIN_PASSWORD:
                raise RuntimeError("Ustaw ADMIN_PASSWORD przed pierwszym uruchomieniem.")
            logger.info(f"Creating initial admin user: {settings.ADMIN_USERNAME}")
            admin_user = User(
                username=settings.ADMIN_USERNAME,
                password_hash=get_password_hash(settings.ADMIN_PASSWORD),
                created_at=utcnow(),
                updated_at=utcnow()
            )
            session.add(admin_user)
            await session.commit()
            logger.info("Admin user created successfully.")

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_database()
    yield
    await engine.dispose()

app = FastAPI(
    title=settings.PROJECT_NAME,
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API Routers
app.include_router(auth_router, prefix="/api")
app.include_router(channels_router, prefix="/api")
app.include_router(streams_router, prefix="/api")
app.include_router(dashboard_router, prefix="/api")
app.include_router(settings_router, prefix="/api")

@app.get("/api/health", response_model=HealthResponse)
async def health_check(db: AsyncSession = Depends(get_db)):
    db_status = "healthy"
    try:
        await db.execute(text("SELECT 1"))
    except Exception as e:
        db_status = f"error: {str(e)}"

    worker_status = await get_app_setting(db, "worker_status", "idle")
    worker_last_run_str = await get_app_setting(db, "worker_last_run_at")
    last_cycle = None
    if worker_last_run_str:
        try:
            last_cycle = datetime.fromisoformat(worker_last_run_str)
        except Exception:
            pass

    overall_status = "healthy" if db_status == "healthy" else "degraded"

    return HealthResponse(
        status=overall_status,
        timestamp=datetime.now(timezone.utc),
        database=db_status,
        worker_status=worker_status,
        last_monitor_cycle=last_cycle
    )

# Static frontend files mount
STATIC_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "static")
if os.path.isdir(STATIC_DIR):
    app.mount("/assets", StaticFiles(directory=os.path.join(STATIC_DIR, "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            return {"error": "API route not found"}
        # Ścieżka pochodzi od klienta: serwujemy tylko pliki leżące wewnątrz STATIC_DIR.
        static_root = os.path.realpath(STATIC_DIR)
        target_file = os.path.realpath(os.path.join(static_root, full_path))
        if os.path.commonpath([static_root, target_file]) == static_root and os.path.isfile(target_file):
            return FileResponse(target_file)
        return FileResponse(os.path.join(STATIC_DIR, "index.html"))
