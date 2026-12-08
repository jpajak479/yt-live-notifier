import pytest
from app.services.telegram import TelegramService

def test_telegram_message_formatting():
    service = TelegramService(bot_token="test_token", chat_id="123456789")
    caption = service.format_live_caption(
        channel_name="Tech Channel <Cool>",
        title="Epic 24/7 Stream & Q&A",
        video_url="https://www.youtube.com/watch?v=xyz123"
    )
    assert "Tech Channel &lt;Cool&gt;" in caption
    assert "Epic 24/7 Stream &amp; Q&amp;A" in caption
    assert "https://www.youtube.com/watch?v=xyz123" in caption
    assert "🔴 <b>LIVE!</b>" in caption

    kb = service.get_inline_keyboard("https://www.youtube.com/watch?v=xyz123")
    assert kb["inline_keyboard"][0][0]["text"] == "▶️ Otwórz transmisję"
    assert kb["inline_keyboard"][0][0]["url"] == "https://www.youtube.com/watch?v=xyz123"

@pytest.mark.asyncio
async def test_telegram_unconfigured():
    service = TelegramService(bot_token=None, chat_id=None)
    success, err = await service.send_live_alert("Channel", "Title", "https://youtube.com/watch?v=123")
    assert success is False
    assert "nie jest skonfigurowany" in err
