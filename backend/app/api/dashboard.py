from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Channel, Stream, Notification, AppSetting, User
from app.schemas import DashboardOverview, DashboardStats, StreamOut, NotificationSimple
from app.security import get_current_user
from app.services.monitor import get_app_setting

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("", response_model=DashboardOverview)
async def get_dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Total channels
    total_ch_res = await db.execute(select(func.count(Channel.id)))
    total_channels = total_ch_res.scalar() or 0

    # Monitored channels
    monitored_ch_res = await db.execute(select(func.count(Channel.id)).where(Channel.enabled == True))
    monitored_channels = monitored_ch_res.scalar() or 0

    # Active live count
    live_ch_res = await db.execute(select(func.count(Channel.id)).where(Channel.is_live == True))
    active_live_count = live_ch_res.scalar() or 0

    # Total streams detected
    streams_cnt_res = await db.execute(select(func.count(Stream.id)))
    total_streams_detected = streams_cnt_res.scalar() or 0

    # Total notifications sent
    notif_cnt_res = await db.execute(select(func.count(Notification.id)).where(Notification.status == "SENT"))
    total_notifications_sent = notif_cnt_res.scalar() or 0

    # Most recent channel check
    latest_check_res = await db.execute(select(func.max(Channel.last_checked_at)))
    last_checked_at = latest_check_res.scalar()

    # Worker status from settings
    worker_status_val = await get_app_setting(db, "worker_status", "idle")
    worker_last_run_str = await get_app_setting(db, "worker_last_run_at")
    worker_last_run_at = None
    if worker_last_run_str:
        try:
            worker_last_run_at = datetime.fromisoformat(worker_last_run_str)
        except Exception:
            pass

    # If worker hasn't run for more than 10 minutes and we have channels, mark as warning
    effective_status = worker_status_val
    if worker_last_run_at and monitored_channels > 0:
        delta_sec = (datetime.now(timezone.utc) - worker_last_run_at).total_seconds()
        if delta_sec > 600:
            effective_status = "warning"

    stats = DashboardStats(
        total_channels=total_channels,
        monitored_channels=monitored_channels,
        active_live_count=active_live_count,
        total_streams_detected=total_streams_detected,
        total_notifications_sent=total_notifications_sent,
        last_checked_at=last_checked_at,
        worker_status=effective_status,
        worker_last_run_at=worker_last_run_at
    )

    # Recent streams (limit 6)
    streams_q = (
        select(Stream)
        .options(selectinload(Stream.channel), selectinload(Stream.notifications))
        .order_by(Stream.detected_at.desc())
        .limit(6)
    )
    streams_res = await db.execute(streams_q)
    recent_streams_raw = streams_res.scalars().all()

    recent_streams = []
    for s in recent_streams_raw:
        notif_simple = None
        if s.notifications:
            n = s.notifications[0]
            notif_simple = NotificationSimple(
                id=n.id,
                provider=n.provider,
                status=n.status,
                sent_at=n.sent_at,
                error=n.error,
                retry_count=n.retry_count
            )
        recent_streams.append(StreamOut(
            id=s.id,
            channel_id=s.channel_id,
            channel_name=s.channel.name if s.channel else None,
            channel_avatar=s.channel.avatar_url if s.channel else None,
            youtube_video_id=s.youtube_video_id,
            title=s.title,
            video_url=s.video_url,
            thumbnail_url=s.thumbnail_url,
            status=s.status,
            scheduled_start_at=s.scheduled_start_at,
            actual_start_at=s.actual_start_at,
            ended_at=s.ended_at,
            detected_at=s.detected_at,
            notification=notif_simple
        ))

    # Recent notifications (limit 10)
    notifs_q = (
        select(Notification)
        .order_by(Notification.created_at.desc())
        .limit(10)
    )
    notifs_res = await db.execute(notifs_q)
    recent_notifs = [
        NotificationSimple.model_validate(n) for n in notifs_res.scalars().all()
    ]

    return DashboardOverview(
        stats=stats,
        recent_streams=recent_streams,
        recent_notifications=recent_notifs
    )
