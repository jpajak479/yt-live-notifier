import pytest
from unittest.mock import AsyncMock, patch
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from app.models import Channel, Stream, Notification, utcnow
from app.services.monitor import MonitorService
from app.services.youtube import LiveStatus

@pytest.mark.asyncio
async def test_monitor_deduplication_and_flow(test_db):
    # 1. Create a channel
    channel = Channel(
        youtube_channel_id="UC_test_channel_001",
        name="Test Gaming Channel",
        channel_url="https://youtube.com/channel/UC_test_channel_001",
        enabled=True,
        is_live=False,
        created_at=utcnow(),
        updated_at=utcnow()
    )
    test_db.add(channel)
    await test_db.commit()
    await test_db.refresh(channel)

    mock_live_status = LiveStatus(
        is_live=True,
        video_id="LIVE_VID_12345",
        title="Epic Grand Finals Tournament",
        video_url="https://www.youtube.com/watch?v=LIVE_VID_12345",
        thumbnail_url="https://i.ytimg.com/vi/LIVE_VID_12345/hqdefault.jpg"
    )

    with patch("app.services.youtube.YouTubeService.check_channel_live", new_callable=AsyncMock) as mock_check, \
         patch("app.services.telegram.TelegramService.send_live_alert", new_callable=AsyncMock) as mock_tg:
        
        mock_check.return_value = mock_live_status
        mock_tg.return_value = (True, None)

        # First cycle - live detected, notification MUST be sent
        res1 = await MonitorService.check_single_channel(test_db, channel.id)
        assert res1["live_detected"] is True
        assert res1["notification_sent"] is True
        assert mock_tg.call_count == 1

        # Check DB state
        stream_res = await test_db.execute(
            select(Stream).options(selectinload(Stream.notifications)).where(Stream.youtube_video_id == "LIVE_VID_12345")
        )
        stream = stream_res.scalars().first()
        assert stream is not None
        assert stream.status == "live"
        assert len(stream.notifications) == 1
        assert stream.notifications[0].status == "SENT"

        # Second cycle - channel is STILL live with the same video_id
        # Notification MUST NOT be sent again (deduplication check)!
        res2 = await MonitorService.check_single_channel(test_db, channel.id)
        assert res2["live_detected"] is True
        assert res2["notification_sent"] is False
        assert mock_tg.call_count == 1  # Call count remains 1!

        # Third cycle - stream ended
        mock_check.return_value = LiveStatus(is_live=False)
        res3 = await MonitorService.check_single_channel(test_db, channel.id)
        assert res3["is_live"] is False
        assert res3["notification_sent"] is False

        # Verify stream status in DB updated to ended
        await test_db.refresh(stream)
        assert stream.status == "ended"
        assert stream.ended_at is not None

        # Fourth cycle - New stream started with DIFFERENT video_id
        mock_check.return_value = LiveStatus(
            is_live=True,
            video_id="LIVE_VID_67890",
            title="Next Day Stream",
            video_url="https://www.youtube.com/watch?v=LIVE_VID_67890"
        )
        res4 = await MonitorService.check_single_channel(test_db, channel.id)
        assert res4["live_detected"] is True
        assert res4["notification_sent"] is True
        assert mock_tg.call_count == 2  # New alert sent for different video_id!
