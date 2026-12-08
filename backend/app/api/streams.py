from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Stream, User
from app.schemas import StreamOut, NotificationSimple
from app.security import get_current_user

router = APIRouter(prefix="/streams", tags=["Streams"])

@router.get("", response_model=List[StreamOut])
async def list_streams(
    channel_id: Optional[int] = Query(None, description="Filtruj po ID kanału"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = (
        select(Stream)
        .options(selectinload(Stream.channel), selectinload(Stream.notifications))
        .order_by(Stream.detected_at.desc())
    )

    if channel_id is not None:
        query = query.where(Stream.channel_id == channel_id)

    query = query.limit(limit).offset(offset)
    result = await db.execute(query)
    streams = result.scalars().all()

    output = []
    for s in streams:
        notif_simple = None
        if s.notifications:
            # Pick first/telegram notification
            n = s.notifications[0]
            notif_simple = NotificationSimple(
                id=n.id,
                provider=n.provider,
                status=n.status,
                sent_at=n.sent_at,
                error=n.error,
                retry_count=n.retry_count
            )

        output.append(StreamOut(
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

    return output
