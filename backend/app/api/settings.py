from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.database import get_db
from app.models import AppSetting, User
from app.schemas import SettingsResponse, SettingItem, SettingsUpdate, TestTelegramRequest, TestTelegramResponse
from app.security import get_current_user
from app.services.monitor import get_app_setting, set_app_setting
from app.services.telegram import TelegramService
from app.config import settings

router = APIRouter(prefix="/settings", tags=["Settings"])

DEFAULT_KEYS = {
    "telegram_bot_token": {"desc": "Token Bota Telegram (od @BotFather)", "secret": True},
    "telegram_chat_id": {"desc": "Twój Telegram Chat ID", "secret": False},
    "youtube_api_key": {"desc": "Klucz YouTube Data API v3 (opcjonalny, 1 quota/live check)", "secret": True},
    "check_interval_seconds": {"desc": "Interwał sprawdzania kanałów przez workera w sekundach", "secret": False},
}

def mask_value(val: str) -> str:
    if not val:
        return ""
    if len(val) <= 8:
        return "********"
    return f"{val[:4]}...{val[-4:]}"

@router.get("", response_model=SettingsResponse)
async def list_settings(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    items = []
    for key, meta in DEFAULT_KEYS.items():
        val = await get_app_setting(db, key)
        # Fallback to env variable if setting in DB is not set
        if val is None:
            if key == "telegram_bot_token":
                val = settings.TELEGRAM_BOT_TOKEN
            elif key == "telegram_chat_id":
                val = settings.TELEGRAM_CHAT_ID
            elif key == "youtube_api_key":
                val = settings.YOUTUBE_API_KEY
            elif key == "check_interval_seconds":
                val = str(settings.CHECK_INTERVAL_SECONDS)

        display_val = mask_value(val) if (meta["secret"] and val) else val

        items.append(SettingItem(
            key=key,
            value=display_val,
            description=meta["desc"],
            is_secret=meta["secret"]
        ))

    return SettingsResponse(settings=items)

@router.put("")
async def update_settings(
    payload: SettingsUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if payload.telegram_bot_token is not None:
        # If user didn't modify masked value, do not overwrite with masked
        if not payload.telegram_bot_token.startswith("***") and "..." not in payload.telegram_bot_token:
            await set_app_setting(db, "telegram_bot_token", payload.telegram_bot_token.strip(), "Token Bota Telegram", True)

    if payload.telegram_chat_id is not None:
        await set_app_setting(db, "telegram_chat_id", payload.telegram_chat_id.strip(), "Telegram Chat ID", False)

    if payload.youtube_api_key is not None:
        if not payload.youtube_api_key.startswith("***") and "..." not in payload.youtube_api_key:
            await set_app_setting(db, "youtube_api_key", payload.youtube_api_key.strip(), "YouTube API Key", True)

    if payload.check_interval_seconds is not None:
        await set_app_setting(db, "check_interval_seconds", str(payload.check_interval_seconds), "Interwał sprawdzania (s)", False)

    return {"message": "Ustawienia zostały pomyślnie zaktualizowane."}

@router.post("/test-telegram", response_model=TestTelegramResponse)
async def test_telegram_notification(
    payload: TestTelegramRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    token = payload.bot_token
    chat_id = payload.chat_id

    # If not provided in request or masked, pull from database or env
    if not token or "..." in token:
        token = await get_app_setting(db, "telegram_bot_token", settings.TELEGRAM_BOT_TOKEN)
    if not chat_id:
        chat_id = await get_app_setting(db, "telegram_chat_id", settings.TELEGRAM_CHAT_ID)

    if not token or not chat_id:
        raise HTTPException(
            status_code=400,
            detail="Brak skonfigurowanego Telegram Bot Token lub Chat ID. Uzupełnij oba pola."
        )

    tg_service = TelegramService(bot_token=token, chat_id=chat_id, timeout=10)
    success, msg, details = await tg_service.send_test_message()

    return TestTelegramResponse(
        success=success,
        message=msg,
        details=details
    )
