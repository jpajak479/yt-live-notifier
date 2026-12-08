import re
import json
import logging
from typing import Optional, Dict, Any, Tuple
from dataclasses import dataclass
import httpx

logger = logging.getLogger(__name__)

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36"
YOUTUBE_COOKIES = {
    "SOCS": "CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg",
    "CONSENT": "YES+cb.20210328-17-p0.en+FX+478"
}

@dataclass
class ChannelInfo:
    channel_id: str
    name: str
    handle: Optional[str]
    channel_url: str
    avatar_url: Optional[str]

@dataclass
class LiveStatus:
    is_live: bool
    video_id: Optional[str] = None
    title: Optional[str] = None
    video_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    actual_start_at: Optional[str] = None
    scheduled_start_at: Optional[str] = None
    is_premiere: bool = False
    is_upcoming: bool = False
    error: Optional[str] = None

class YouTubeService:
    def __init__(self, api_key: Optional[str] = None, timeout: int = 15):
        self.api_key = api_key
        self.timeout = timeout

    @staticmethod
    def parse_channel_input(input_text: str) -> Tuple[str, str]:
        """
        Parses input string (URL, handle, or ID).
        Returns tuple of (type, value) where type is 'id', 'handle', 'url', or 'unknown'.
        """
        text = input_text.strip()

        # Channel ID directly (UC...)
        if re.match(r"^UC[\w-]{22}$", text):
            return "id", text

        # @handle directly
        if text.startswith("@"):
            return "handle", text

        # URL with @handle
        handle_match = re.search(r"youtube\.com/@([\w.-]+)", text)
        if handle_match:
            return "handle", f"@{handle_match.group(1)}"

        # URL with /channel/UC...
        channel_match = re.search(r"youtube\.com/channel/(UC[\w-]{22})", text)
        if channel_match:
            return "id", channel_match.group(1)

        # URL with /c/ or /user/
        custom_match = re.search(r"youtube\.com/(c|user)/([\w.-]+)", text)
        if custom_match:
            return "custom", custom_match.group(2)

        # Generic URL or fallback
        if text.startswith("http://") or text.startswith("https://"):
            return "url", text

        # If it looks like a bare handle without @
        if re.match(r"^[\w.-]+$", text) and not text.startswith("UC"):
            return "handle", f"@{text}"

        return "unknown", text

    async def resolve_channel(self, input_text: str) -> ChannelInfo:
        """
        Resolves channel information using official API if key provided,
        with fallback to public metadata parser.
        """
        parsed_type, value = self.parse_channel_input(input_text)
        logger.info(f"Resolving channel with input: '{input_text}', parsed: {parsed_type} -> {value}")

        # Try Official API first if API key is configured
        if self.api_key:
            try:
                info = await self._resolve_channel_api(parsed_type, value)
                if info:
                    return info
            except Exception as e:
                logger.warning(f"YouTube Data API channel resolution failed: {e}. Falling back to web metadata.")

        # Fallback to web metadata parser
        return await self._resolve_channel_web(parsed_type, value, input_text)

    async def _resolve_channel_api(self, parsed_type: str, value: str) -> Optional[ChannelInfo]:
        params: Dict[str, Any] = {
            "part": "snippet,contentDetails",
            "key": self.api_key
        }
        if parsed_type == "id":
            params["id"] = value
        elif parsed_type == "handle":
            params["forHandle"] = value.lstrip("@")
        elif parsed_type == "custom":
            params["forUsername"] = value
        else:
            return None

        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.get("https://www.googleapis.com/youtube/v3/channels", params=params)
            if resp.status_code == 200:
                data = resp.json()
                items = data.get("items", [])
                if items:
                    item = items[0]
                    c_id = item.get("id")
                    snippet = item.get("snippet", {})
                    name = snippet.get("title", "Unknown Channel")
                    custom_url = snippet.get("customUrl")
                    handle = f"@{custom_url.lstrip('@')}" if custom_url else None
                    thumbnails = snippet.get("thumbnails", {})
                    avatar = thumbnails.get("default", {}).get("url") or thumbnails.get("medium", {}).get("url")
                    canonical_url = f"https://www.youtube.com/channel/{c_id}"

                    return ChannelInfo(
                        channel_id=c_id,
                        name=name,
                        handle=handle,
                        channel_url=canonical_url,
                        avatar_url=avatar
                    )
            elif resp.status_code == 403:
                logger.error(f"YouTube API Quota exceeded or invalid key: {resp.text}")
                raise RuntimeError("YouTube API Quota przekroczona lub niepoprawny klucz API")

        return None

    async def _resolve_channel_web(self, parsed_type: str, value: str, raw_input: str) -> ChannelInfo:
        if parsed_type == "id":
            target_url = f"https://www.youtube.com/channel/{value}"
        elif parsed_type == "handle":
            target_url = f"https://www.youtube.com/{value}"
        elif parsed_type == "url":
            target_url = raw_input
        else:
            target_url = f"https://www.youtube.com/{value}"

        headers = {"User-Agent": USER_AGENT, "Accept-Language": "en-US,en;q=0.9"}
        async with httpx.AsyncClient(timeout=self.timeout, follow_redirects=True, cookies=YOUTUBE_COOKIES) as client:
            resp = await client.get(target_url, headers=headers)
            if resp.status_code >= 400:
                raise ValueError(f"Nie znaleziono kanału YouTube pod adresem: {target_url} (HTTP {resp.status_code})")

            html = resp.text

            # 1. Channel ID
            channel_id_match = re.search(r'<meta itemprop="channelId" content="([^"]+)"', html)
            if not channel_id_match:
                channel_id_match = re.search(r'"externalId":"(UC[\w-]{22})"', html)
            if not channel_id_match:
                channel_id_match = re.search(r'browse_id" content="([^"]+)"', html)
            if not channel_id_match:
                channel_id_match = re.search(r'"channelId":"(UC[\w-]{22})"', html)

            if not channel_id_match:
                raise ValueError("Nie udało się odnaleźć unikalnego Channel ID dla wskazanego kanału.")

            channel_id = channel_id_match.group(1)

            # 2. Title
            title_match = re.search(r'<meta property="og:title" content="([^"]+)"', html)
            name = title_match.group(1) if title_match else "YouTube Channel"

            # 3. Avatar
            avatar_match = re.search(r'<meta property="og:image" content="([^"]+)"', html)
            avatar = avatar_match.group(1) if avatar_match else None

            # 4. Canonical URL
            canonical_match = re.search(r'<link rel="canonical" href="([^"]+)"', html)
            canonical_url = canonical_match.group(1) if canonical_match else f"https://www.youtube.com/channel/{channel_id}"

            # 5. Handle
            handle = None
            if "@" in canonical_url:
                handle_part = canonical_url.split("@")[-1]
                handle = f"@{handle_part.split('/')[0]}"
            elif parsed_type == "handle":
                handle = value

            return ChannelInfo(
                channel_id=channel_id,
                name=name,
                handle=handle,
                channel_url=canonical_url,
                avatar_url=avatar
            )

    async def check_channel_live(self, channel_id: str, handle: Optional[str] = None) -> LiveStatus:
        """
        Monitors channel for active livestreams.
        1. Queries https://www.youtube.com/channel/{channel_id}/live with follow_redirects.
        2. If live candidate detected, validates via official YouTube API (1 quota unit)
           or via metadata parser to filter out premieres and scheduled streams.
        """
        live_endpoint = f"https://www.youtube.com/channel/{channel_id}/live"
        headers = {"User-Agent": USER_AGENT, "Accept-Language": "en-US,en;q=0.9"}

        try:
            async with httpx.AsyncClient(timeout=self.timeout, follow_redirects=True, cookies=YOUTUBE_COOKIES) as client:
                resp = await client.get(live_endpoint, headers=headers)
                final_url = str(resp.url)

                # Check if redirected to a video watch URL
                video_id = None
                watch_match = re.search(r"[?&]v=([a-zA-Z0-9_-]{11})", final_url)
                if watch_match:
                    video_id = watch_match.group(1)
                else:
                    # Robust extraction directly from primary player response
                    # Do NOT regex entire HTML as it catches recommended videos on the sidebar!
                    player_match = re.search(r'ytInitialPlayerResponse\s*=\s*(\{.+?\});', resp.text)
                    if player_match:
                        try:
                            player_data = json.loads(player_match.group(1))
                            v_details = player_data.get("videoDetails", {})
                            play_status = player_data.get("playabilityStatus", {}).get("status", "")
                            
                            # Check if the player explicitly says it is live
                            if v_details.get("isLive") and play_status == "OK":
                                video_id = v_details.get("videoId")
                        except Exception as e:
                            logger.warning(f"Failed to parse ytInitialPlayerResponse: {e}")

                    # Fallback to likeEndpoint targeting primary video
                    if not video_id:
                        like_m = re.search(r'likeEndpoint":\{"status":"(?:LIKE|DISLIKE)","target":\{"videoId":"([a-zA-Z0-9_-]{11})"', resp.text)
                        if like_m and bool(re.search(r'"isLive":\s*true', resp.text)):
                            video_id = like_m.group(1)

                if not video_id:
                    # Channel is offline
                    return LiveStatus(is_live=False)

                # If we have a video_id, inspect whether it is actually a live stream right now
                # using Official API (if key available) or HTML inspection
                if self.api_key:
                    try:
                        api_status = await self._verify_video_via_api(video_id)
                        if api_status is not None:
                            return api_status
                    except Exception as e:
                        logger.warning(f"Failed to verify video {video_id} via API: {e}. Fallback to HTML analysis.")

                # Fallback analysis of HTML content
                status = self._parse_live_html(resp.text, video_id)
                if status.is_live and (not status.title or status.title == "Live Stream"):
                    oembed_title, oembed_thumb = await self._fetch_oembed_details(video_id)
                    if oembed_title:
                        status.title = oembed_title
                    if oembed_thumb:
                        status.thumbnail_url = oembed_thumb
                return status

        except httpx.TimeoutException:
            logger.warning(f"Timeout checking live status for channel {channel_id}")
            return LiveStatus(is_live=False, error="Timeout podczas sprawdzania kanału")
        except Exception as e:
            logger.error(f"Error checking channel {channel_id}: {e}", exc_info=True)
            return LiveStatus(is_live=False, error=str(e))

    async def _verify_video_via_api(self, video_id: str) -> Optional[LiveStatus]:
        """
        Calls official YouTube Data API v3 videos.list(part='snippet,liveStreamingDetails')
        Cost: 1 QUOTA UNIT ONLY!
        Distinguishes active live streams from upcoming, premieres, and ended videos.
        """
        params = {
            "part": "snippet,liveStreamingDetails,status",
            "id": video_id,
            "key": self.api_key
        }

        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.get("https://www.googleapis.com/youtube/v3/videos", params=params)
            if resp.status_code == 200:
                data = resp.json()
                items = data.get("items", [])
                if not items:
                    # Deleted or private video
                    return LiveStatus(is_live=False, video_id=video_id)

                item = items[0]
                snippet = item.get("snippet", {})
                live_details = item.get("liveStreamingDetails", {})
                live_content = snippet.get("liveBroadcastContent", "none")  # 'live', 'upcoming', 'none'
                title = snippet.get("title", "")
                thumbnails = snippet.get("thumbnails", {})
                thumbnail_url = (
                    thumbnails.get("maxres", {}).get("url")
                    or thumbnails.get("high", {}).get("url")
                    or thumbnails.get("medium", {}).get("url")
                    or f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
                )
                video_url = f"https://www.youtube.com/watch?v={video_id}"

                actual_start = live_details.get("actualStartTime")
                actual_end = live_details.get("actualEndTime")
                scheduled_start = live_details.get("scheduledStartTime")

                # Check if it is currently actively broadcasting live
                is_active_live = (
                    live_content == "live"
                    and actual_start is not None
                    and actual_end is None
                )

                is_upcoming = live_content == "upcoming" or (actual_start is None and scheduled_start is not None)
                # Check for Premiere
                # Premieres typically have liveStreamingDetails but without concurrentViewers before start
                is_premiere = is_upcoming and "premiere" in title.lower()

                if is_active_live:
                    return LiveStatus(
                        is_live=True,
                        video_id=video_id,
                        title=title,
                        video_url=video_url,
                        thumbnail_url=thumbnail_url,
                        actual_start_at=actual_start,
                        scheduled_start_at=scheduled_start,
                        is_premiere=is_premiere,
                        is_upcoming=False
                    )
                else:
                    return LiveStatus(
                        is_live=False,
                        video_id=video_id,
                        title=title,
                        video_url=video_url,
                        thumbnail_url=thumbnail_url,
                        is_premiere=is_premiere,
                        is_upcoming=is_upcoming
                    )

            elif resp.status_code == 403:
                logger.warning("YouTube API Quota exceeded during video verification.")
                return None

        return None

    async def _fetch_oembed_details(self, video_id: str) -> Tuple[Optional[str], Optional[str]]:
        try:
            oembed_url = f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={video_id}&format=json"
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                resp = await client.get(oembed_url)
                if resp.status_code == 200:
                    data = resp.json()
                    return data.get("title"), data.get("thumbnail_url")
        except Exception as e:
            logger.debug(f"Failed to fetch oembed details for {video_id}: {e}")
        return None, None

    def _parse_live_html(self, html: str, video_id: str) -> LiveStatus:
        """
        Parses YouTube HTML player metadata to detect if the stream is live right now.
        Distinguishes between active live, upcoming live/premiere, and offline.
        """
        video_url = f"https://www.youtube.com/watch?v={video_id}"
        thumbnail_url = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
        title = "Live Stream"
        is_live = False
        is_upcoming = False

        player_match = re.search(r'ytInitialPlayerResponse\s*=\s*(\{.+?\});', html)
        if player_match:
            try:
                p_data = json.loads(player_match.group(1))
                v_det = p_data.get("videoDetails", {})
                if v_det.get("title"):
                    title = v_det.get("title")
                if v_det.get("videoId"):
                    video_id = v_det.get("videoId")
                    video_url = f"https://www.youtube.com/watch?v={video_id}"
                
                thumbs = v_det.get("thumbnail", {}).get("thumbnails", [])
                if thumbs:
                    thumbnail_url = thumbs[-1].get("url")

                play_st = p_data.get("playabilityStatus", {}).get("status", "")
                is_live = bool(v_det.get("isLive")) and play_st == "OK"
                is_upcoming = bool(v_det.get("isUpcoming"))
            except Exception:
                pass

        if not is_live and not is_upcoming:
            # Fallback to meta tags or title tag
            title_match = re.search(r'<meta property="og:title" content="([^"]+)"', html)
            if not title_match:
                title_match = re.search(r'<title>([^<]+?)(?:\s*-\s*YouTube)?</title>', html)
            if title_match and title == "Live Stream":
                title = title_match.group(1).strip()

            img_match = re.search(r'<meta property="og:image" content="([^"]+)"', html)
            if img_match:
                thumbnail_url = img_match.group(1)

            is_live = bool(re.search(r'"isLive":\s*true', html))
            is_upcoming = bool(re.search(r'"isUpcoming":\s*true', html))

        is_premiere = "premiere" in html.lower() or "premiera" in html.lower()

        if is_upcoming or (is_premiere and not is_live):
            return LiveStatus(
                is_live=False,
                video_id=video_id,
                title=title,
                video_url=video_url,
                thumbnail_url=thumbnail_url,
                is_upcoming=True,
                is_premiere=is_premiere
            )

        return LiveStatus(
            is_live=is_live,
            video_id=video_id,
            title=title,
            video_url=video_url,
            thumbnail_url=thumbnail_url,
            is_upcoming=False,
            is_premiere=False
        )
