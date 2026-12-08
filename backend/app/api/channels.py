import logging
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.database import get_db
from app.models import Channel, User, utcnow
from app.schemas import ChannelCreate, ChannelOut
from app.security import get_current_user
from app.services.monitor import MonitorService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/channels", tags=["Channels"])

@router.get("", response_model=List[ChannelOut])
async def list_channels(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(Channel).order_by(Channel.name.asc()))
    return result.scalars().all()

@router.post("", response_model=ChannelOut, status_code=status.HTTP_201_CREATED)
async def add_channel(
    payload: ChannelCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    yt_service = await MonitorService.get_youtube_service(db)

    try:
        info = await yt_service.resolve_channel(payload.input_text)
    except Exception as e:
        logger.warning(f"Failed to resolve channel for input '{payload.input_text}': {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Nie udało się zidentyfikować kanału YouTube: {str(e)}"
        )

    # Check for duplicate youtube_channel_id
    existing = await db.execute(select(Channel).where(Channel.youtube_channel_id == info.channel_id))
    if existing.scalars().first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Kanał '{info.name}' ({info.channel_id}) jest już dodany do monitorowania."
        )

    new_channel = Channel(
        youtube_channel_id=info.channel_id,
        name=info.name,
        handle=info.handle,
        channel_url=info.channel_url,
        avatar_url=info.avatar_url,
        enabled=True,
        is_live=False,
        created_at=utcnow(),
        updated_at=utcnow()
    )
    db.add(new_channel)
    await db.commit()
    await db.refresh(new_channel)

    logger.info(f"User {current_user.username} added channel {new_channel.name} ({new_channel.youtube_channel_id})")

    # Optionally trigger immediate live check in background
    try:
        await MonitorService.check_single_channel(db, new_channel.id)
        await db.refresh(new_channel)
    except Exception as e:
        logger.warning(f"Initial check for new channel failed: {e}")

    return new_channel

@router.delete("/{channel_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_channel(
    channel_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(Channel).where(Channel.id == channel_id))
    channel = result.scalars().first()
    if not channel:
        raise HTTPException(status_code=404, detail="Kanał nie został znaleziony.")

    await db.delete(channel)
    await db.commit()
    logger.info(f"User {current_user.username} deleted channel ID {channel_id}")
    return None

@router.post("/{channel_id}/toggle", response_model=ChannelOut)
async def toggle_channel(
    channel_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(Channel).where(Channel.id == channel_id))
    channel = result.scalars().first()
    if not channel:
        raise HTTPException(status_code=404, detail="Kanał nie został znaleziony.")

    channel.enabled = not channel.enabled
    channel.updated_at = utcnow()
    await db.commit()
    await db.refresh(channel)
    return channel

@router.post("/{channel_id}/check")
async def check_channel_now(
    channel_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        result = await MonitorService.check_single_channel(db, channel_id)
        return {
            "message": "Sprawdzenie kanału zakończone.",
            "result": result
        }
    except Exception as e:
        logger.error(f"Error checking channel {channel_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
