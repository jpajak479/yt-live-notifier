import pytest
from app.services.youtube import YouTubeService, LiveStatus

def test_parse_channel_input():
    # Channel ID
    t, v = YouTubeService.parse_channel_input("UC_x5XG1OV2P6uZZ5FSM9Ttw")
    assert t == "id"
    assert v == "UC_x5XG1OV2P6uZZ5FSM9Ttw"

    # Direct handle
    t, v = YouTubeService.parse_channel_input("@GoogleDevelopers")
    assert t == "handle"
    assert v == "@GoogleDevelopers"

    # URL with handle
    t, v = YouTubeService.parse_channel_input("https://www.youtube.com/@mkbhd")
    assert t == "handle"
    assert v == "@mkbhd"

    # URL with channel ID
    t, v = YouTubeService.parse_channel_input("https://www.youtube.com/channel/UCBJycsmduvYEL83R_U4JriQ")
    assert t == "id"
    assert v == "UCBJycsmduvYEL83R_U4JriQ"

    # Plain name without @
    t, v = YouTubeService.parse_channel_input("veritasium")
    assert t == "handle"
    assert v == "@veritasium"

def test_parse_live_html_active_stream():
    service = YouTubeService()
    html = '''
    <html>
        <meta property="og:title" content="Tech Live Stream 2026">
        <meta property="og:image" content="https://i.ytimg.com/vi/abc123XYZ01/maxresdefault.jpg">
        <script>
            var ytInitialPlayerResponse = {"videoDetails":{"isLive":true,"title":"Tech Live Stream 2026"}};
        </script>
    </html>
    '''
    status = service._parse_live_html(html, "abc123XYZ01")
    assert status.is_live is True
    assert status.video_id == "abc123XYZ01"
    assert status.title == "Tech Live Stream 2026"
    assert status.is_upcoming is False

def test_parse_live_html_upcoming_or_premiere():
    service = YouTubeService()
    html = '''
    <html>
        <meta property="og:title" content="Upcoming Premiere of New Device">
        <script>
            var ytInitialPlayerResponse = {"videoDetails":{"isLive":false,"isUpcoming":true,"isLiveContent":true}};
        </script>
    </html>
    '''
    status = service._parse_live_html(html, "prem123XYZ0")
    assert status.is_live is False
    assert status.is_upcoming is True

def test_parse_live_html_offline():
    service = YouTubeService()
    html = '<html><title>Offline Channel</title></html>'
    status = service._parse_live_html(html, "off123XYZ00")
    assert status.is_live is False
