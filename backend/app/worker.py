import asyncio
import signal
import logging
from app.config import settings
from app.database import AsyncSessionLocal, engine, Base
from app.services.monitor import MonitorService, get_app_setting, set_app_setting
from app.models import utcnow

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [worker]: %(message)s"
)
logger = logging.getLogger("worker")

class BackgroundWorker:
    def __init__(self):
        self.running = False
        self._shutdown_event = asyncio.Event()

    def stop(self, *args):
        logger.info("Received termination signal. Shutting down worker gracefully...")
        self.running = False
        self._shutdown_event.set()

    async def start(self):
        self.running = True
        logger.info("YouTube Live Monitor Worker starting up...")

        # Ensure database tables are created if starting worker independently
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

        loop = asyncio.get_running_loop()
        for sig in (signal.SIGINT, signal.SIGTERM):
            try:
                loop.add_signal_handler(sig, self.stop)
            except NotImplementedError:
                # Windows signal compatibility
                pass

        logger.info("Worker initialization complete. Entering monitoring loop.")

        while self.running:
            try:
                async with AsyncSessionLocal() as session:
                    # Read dynamic check interval
                    interval_str = await get_app_setting(session, "check_interval_seconds")
                    interval = int(interval_str) if interval_str and interval_str.isdigit() else settings.CHECK_INTERVAL_SECONDS

                    # Execute monitoring cycle
                    await MonitorService.run_monitoring_cycle(session)

            except Exception as e:
                logger.error(f"Unexpected error in worker loop: {e}", exc_info=True)
                try:
                    async with AsyncSessionLocal() as session:
                        await set_app_setting(session, "worker_status", "error", f"Worker error: {str(e)}")
                except Exception:
                    pass

            # Wait for next cycle or shutdown signal
            try:
                await asyncio.wait_for(self._shutdown_event.wait(), timeout=interval)
                break  # If set, exit loop
            except asyncio.TimeoutError:
                # Timeout reached, continue next iteration
                continue

        logger.info("Worker stopped cleanly.")

if __name__ == "__main__":
    worker = BackgroundWorker()
    try:
        asyncio.run(worker.start())
    except (KeyboardInterrupt, SystemExit):
        logger.info("Worker interrupted by user.")
