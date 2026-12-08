import html
import asyncio
import logging
from typing import Optional, Dict, Any, Tuple
import httpx

logger = logging.getLogger(__name__)

class TelegramService:
    def __init__(self, bot_token: Optional[str] = None, chat_id: Optional[str] = None, timeout: int = 15):
        self.bot_token = bot_token
        self.chat_id = chat_id
        self.timeout = timeout

    @property
    def is_configured(self) -> bool:
        return bool(self.bot_token and self.chat_id)

    @property
    def api_base_url(self) -> str:
        if not self.bot_token:
            return ""
        return f"https://api.telegram.org/bot{self.bot_token}"

    def format_live_caption(self, channel_name: str, title: str, video_url: str) -> str:
        safe_channel = html.escape(channel_name)
        safe_title = html.escape(title)
        safe_url = html.escape(video_url)

        return (
            f"🔴 <b>LIVE!</b>\n"
            f"<b>Kanał:</b> {safe_channel}\n"
            f"<b>Tytuł:</b>\n"
            f"{safe_title}\n\n"
            f"Kanał właśnie rozpoczął transmisję na żywo.\n"
            f"▶️ Otwórz transmisję:\n"
            f"{safe_url}"
        )

    def get_inline_keyboard(self, video_url: str) -> Dict[str, Any]:
        return {
            "inline_keyboard": [
                [
                    {
                        "text": "▶️ Otwórz transmisję",
                        "url": video_url
                    }
                ]
            ]
        }

    async def send_live_alert(
        self,
        channel_name: str,
        title: str,
        video_url: str,
        thumbnail_url: Optional[str] = None,
        max_retries: int = 3
    ) -> Tuple[bool, Optional[str]]:
        """
        Sends live stream alert to configured Telegram chat.
        Tries sendPhoto first, falls back to sendMessage on failure.
        Includes inline button and exponential backoff retry.
        Returns (success: bool, error_message: Optional[str])
        """
        if not self.is_configured:
            return False, "Telegram Bot Token lub Chat ID nie jest skonfigurowany."

        caption = self.format_live_caption(channel_name, title, video_url)
        reply_markup = self.get_inline_keyboard(video_url)

        attempt = 0
        last_error = None

        while attempt < max_retries:
            attempt += 1
            try:
                async with httpx.AsyncClient(timeout=self.timeout) as client:
                    # 1. Try sendPhoto if thumbnail is available
                    if thumbnail_url:
                        photo_payload = {
                            "chat_id": self.chat_id,
                            "photo": thumbnail_url,
                            "caption": caption,
                            "parse_mode": "HTML",
                            "reply_markup": reply_markup
                        }
                        resp = await client.post(f"{self.api_base_url}/sendPhoto", json=photo_payload)
                        if resp.status_code == 200:
                            logger.info(f"Telegram live photo alert sent successfully for {video_url}")
                            return True, None
                        
                        # Handle Telegram rate limiting
                        if resp.status_code == 429:
                            retry_after = resp.json().get("parameters", {}).get("retry_after", 3)
                            logger.warning(f"Telegram rate limited (429). Retrying after {retry_after}s...")
                            await asyncio.sleep(retry_after)
                            continue

                        # If photo failed with 400 (e.g. invalid photo URL or forbidden), fall back to sendMessage
                        logger.warning(f"sendPhoto failed (HTTP {resp.status_code}: {resp.text}). Falling back to sendMessage.")

                    # 2. Text message fallback or standard send
                    text_payload = {
                        "chat_id": self.chat_id,
                        "text": caption,
                        "parse_mode": "HTML",
                        "disable_web_page_preview": False,
                        "reply_markup": reply_markup
                    }
                    resp = await client.post(f"{self.api_base_url}/sendMessage", json=text_payload)
                    if resp.status_code == 200:
                        logger.info(f"Telegram live text alert sent successfully for {video_url}")
                        return True, None

                    if resp.status_code == 429:
                        retry_after = resp.json().get("parameters", {}).get("retry_after", 3)
                        await asyncio.sleep(retry_after)
                        continue

                    last_error = f"HTTP {resp.status_code}: {resp.text}"
                    logger.error(f"Telegram sendMessage failed: {last_error}")

            except (httpx.TimeoutException, httpx.NetworkError) as e:
                last_error = f"Network/Timeout error: {str(e)}"
                logger.warning(f"Telegram request failed attempt {attempt}/{max_retries}: {last_error}")
                await asyncio.sleep(2 ** attempt)
            except Exception as e:
                last_error = f"Unexpected error: {str(e)}"
                logger.error(f"Telegram error: {last_error}", exc_info=True)
                break

        return False, last_error

    async def send_test_message(self, test_bot_token: Optional[str] = None, test_chat_id: Optional[str] = None) -> Tuple[bool, str, Optional[dict]]:
        """
        Sends a test message to verify Bot Token and Chat ID.
        """
        token = test_bot_token or self.bot_token
        chat = test_chat_id or self.chat_id

        if not token or not chat:
            return False, "Podaj Token Bota i Chat ID.", None

        url = f"https://api.telegram.org/bot{token}/sendMessage"
        payload = {
            "chat_id": chat,
            "text": (
                "🔔 <b>Test powiadomień YouTube Live Notifier</b>\n\n"
                "Gratulacje! Twój bot Telegram jest poprawnie skonfigurowany i gotowy do wysyłania alertów o nowych transmisjach na żywo."
            ),
            "parse_mode": "HTML",
            "reply_markup": {
                "inline_keyboard": [
                    [
                        {
                            "text": "✅ Konfiguracja poprawna",
                            "url": "https://telegram.org"
                        }
                    ]
                ]
            }
        }

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                resp = await client.post(url, json=payload)
                data = resp.json()
                if resp.status_code == 200 and data.get("ok"):
                    return True, "Wiadomość testowa została pomyślnie wysłana na Telegram!", data.get("result")
                else:
                    description = data.get("description", resp.text)
                    return False, f"Błąd Telegram API: {description}", data
        except Exception as e:
            return False, f"Błąd połączenia z Telegramem: {str(e)}", None
