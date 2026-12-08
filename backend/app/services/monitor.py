import logging
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from app.models import Channel, Stream, Notification, AppSetting, utcnow
from app.services.youtube import YouTubeService, LiveStatus
from app.services.telegram import TelegramService
from app.config import settings

logger = logging.getLogger(__name__)

async def get_app_setting(db: AsyncSession, key: str, default: Optional[str] = None) -> Optional[str]:
    result = await db.execute(select(AppSetting).where(AppSetting.key == key))
    setting = result.scalars().first()
    if setting and setting.value is not None:
        return setting.value
    return default

async def set_app_setting(db: AsyncSession, key: str, value: str, description: Optional[str] = None, is_secret: bool = False):
    result = await db.execute(select(AppSetting).where(AppSetting.key == key))
    setting = result.scalars().first()
    if setting:
        setting.value = value
        setting.updated_at = utcnow()
    else:
        setting = AppSetting(key=key, value=value, description=description, is_secret=is_secret, updated_at=utcnow())
        db.add(setting)
    await db.commit()

class MonitorService:
    @staticmethod
    async def get_youtube_service(db: AsyncSession) -> YouTubeService:
        api_key = await get_app_setting(db, "youtube_api_key", settings.YOUTUBE_API_KEY)
        return YouTubeService(api_key=api_key, timeout=settings.REQUEST_TIMEOUT_SECONDS)

    @staticmethod
    async def get_telegram_service(db: AsyncSession) -> TelegramService:
        bot_token = await get_app_setting(db, "telegram_bot_token", settings.TELEGRAM_BOT_TOKEN)
        chat_id = await get_app_setting(db, "telegram_chat_id", settings.TELEGRAM_CHAT_ID)
        return TelegramService(bot_token=bot_token, chat_id=chat_id, timeout=settings.REQUEST_TIMEOUT_SECONDS)

    @classmethod
    async def check_single_channel(cls, db: AsyncSession, channel_id: int) -> Dict[str, Any]:
        """
        Executes an immediate live-check for a single channel by database ID.
        """
        result = await db.execute(select(Channel).where(Channel.id == channel_id))
        channel = result.scalars().first()
        if not channel:
            raise ValueError(f"Kanał o ID {channel_id} nie istnieje.")

        yt_service = await cls.get_youtube_service(db)
        tg_service = await cls.get_telegram_service(db)

        return await cls._process_channel(db, channel, yt_service, tg_service)

    @classmethod
    async def run_monitoring_cycle(cls, db: AsyncSession) -> Dict[str, Any]:
        """
        Runs a full check cycle for all enabled channels.
        Updates worker status and health in settings.
        """
        start_time = utcnow()
        logger.info(f"Starting monitoring cycle at {start_time.isoformat()}")

        await set_app_setting(db, "worker_status", "running", "Status workera w tle")
        await set_app_setting(db, "worker_last_run_at", start_time.isoformat(), "Czas ostatniego uruchomienia cyklu workera")

        result = await db.execute(select(Channel).where(Channel.enabled == True))
        active_channels = result.scalars().all()

        yt_service = await cls.get_youtube_service(db)
        tg_service = await cls.get_telegram_service(db)

        stats = {
            "channels_checked": len(active_channels),
            "lives_detected": 0,
            "notifications_sent": 0,
            "errors": 0,
        }

        for channel in active_channels:
            try:
                res = await cls._process_channel(db, channel, yt_service, tg_service)
                if res.get("live_detected"):
                    stats["lives_detected"] += 1
                if res.get("notification_sent"):
                    stats["notifications_sent"] += 1
            except Exception as e:
                stats["errors"] += 1
                logger.error(f"Error processing channel {channel.name} ({channel.youtube_channel_id}): {e}", exc_info=True)

        end_time = utcnow()
        await set_app_setting(db, "worker_status", "healthy", "Status workera w tle")
        logger.info(f"Completed monitoring cycle in {(end_time - start_time).total_seconds():.2f}s: {stats}")
        return stats

    @classmethod
    async def _process_channel(
        cls,
        db: AsyncSession,
        channel: Channel,
        yt_service: YouTubeService,
        tg_service: TelegramService
    ) -> Dict[str, Any]:
        """
        Internal channel check and state transition processor.
        """
        logger.info(f"Checking live status for channel '{channel.name}' ({channel.youtube_channel_id})...")
        live_status: LiveStatus = await yt_service.check_channel_live(
            channel_id=channel.youtube_channel_id,
            handle=channel.handle
        )

        now = utcnow()
        channel.last_checked_at = now
        outcome = {
            "channel_id": channel.id,
            "name": channel.name,
            "is_live": live_status.is_live,
            "video_id": live_status.video_id,
            "live_detected": False,
            "notification_sent": False
        }

        # Case 1: Active Live Stream detected
        if live_status.is_live and live_status.video_id:
            outcome["live_detected"] = True
            video_id = live_status.video_id
            title = live_status.title or f"Live Stream ({channel.name})"
            video_url = live_status.video_url or f"https://www.youtube.com/watch?v={video_id}"
            thumb_url = live_status.thumbnail_url

            # Query existing Stream record by unique video_id
            stream_result = await db.execute(
                select(Stream)
                .options(selectinload(Stream.notifications))
                .where(Stream.youtube_video_id == video_id)
            )
            stream = stream_result.scalars().first()

            if not stream:
                # Brand new livestream!
                logger.info(f"New livestream detected for {channel.name}: {title} (ID: {video_id})")
                stream = Stream(
                    channel_id=channel.id,
                    youtube_video_id=video_id,
                    title=title,
                    video_url=video_url,
                    thumbnail_url=thumb_url,
                    status="live",
                    detected_at=now,
                    actual_start_at=now,
                    created_at=now
                )
                db.add(stream)
                await db.flush()  # generate stream.id
            else:
                # Update status if it was previously upcoming or ended
                stream.status = "live"
                if not stream.actual_start_at:
                    stream.actual_start_at = now
                if title:
                    stream.title = title
                if thumb_url:
                    stream.thumbnail_url = thumb_url

            # Channel update
            channel.is_live = True
            channel.current_video_id = video_id
            channel.current_stream_title = title
            channel.last_live_at = now

            # Notification deduplication guard
            # Check if Telegram notification was already successfully sent for this stream
            notif_res = await db.execute(
                select(Notification).where(
                    Notification.stream_id == stream.id,
                    Notification.provider == "telegram"
                )
            )
            existing_notif = notif_res.scalars().first()

            if not existing_notif:
                # Create pending notification
                notif = Notification(
                    stream_id=stream.id,
                    provider="telegram",
                    status="PENDING",
                    retry_count=0,
                    created_at=now
                )
                db.add(notif)
                await db.flush()
                existing_notif = notif

            # Send notification if not already sent
            if existing_notif.status != "SENT":
                logger.info(f"Dispatching Telegram live alert for {channel.name} - {title}...")
                success, error_msg = await tg_service.send_live_alert(
                    channel_name=channel.name,
                    title=title,
                    video_url=video_url,
                    thumbnail_url=thumb_url
                )

                if success:
                    existing_notif.status = "SENT"
                    existing_notif.sent_at = utcnow()
                    existing_notif.error = None
                    outcome["notification_sent"] = True
                    logger.info(f"Telegram alert successfully sent for stream {video_id}")
                else:
                    existing_notif.status = "FAILED"
                    existing_notif.error = error_msg
                    existing_notif.retry_count += 1
                    logger.warning(f"Failed to send Telegram alert for stream {video_id}: {error_msg}")

        # Case 2: Channel is NOT live (or stream just ended)
        else:
            if channel.is_live:
                logger.info(f"Livestream on channel '{channel.name}' has ended.")
                # Mark ongoing stream as ended
                if channel.current_video_id:
                    s_res = await db.execute(
                        select(Stream).where(
                            Stream.youtube_video_id == channel.current_video_id,
                            Stream.status == "live"
                        )
                    )
                    active_stream = s_res.scalars().first()
                    if active_stream:
                        active_stream.status = "ended"
                        active_stream.ended_at = now

            channel.is_live = False
            channel.current_video_id = None
            channel.current_stream_title = None

        await db.commit()
        return outcome
