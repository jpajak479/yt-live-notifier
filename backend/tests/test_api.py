import pytest
from unittest.mock import AsyncMock, patch
from app.services.youtube import ChannelInfo, LiveStatus

@pytest.mark.asyncio
async def test_health_endpoint(client):
    response = await client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["database"] == "healthy"
    assert data["status"] == "healthy"

@pytest.mark.asyncio
async def test_auth_and_channel_crud(client):
    # 1. Login with incorrect password
    bad_login = await client.post("/api/auth/login", json={"username": "admin", "password": "WrongPassword"})
    assert bad_login.status_code == 401

    # 2. Login with correct password
    login_resp = await client.post("/api/auth/login", json={"username": "admin", "password": "tylko-do-testow-1"})
    assert login_resp.status_code == 200
    token_data = login_resp.json()
    access_token = token_data["access_token"]
    headers = {"Authorization": f"Bearer {access_token}"}

    # 3. Add channel with mock YouTube service
    mock_channel = ChannelInfo(
        channel_id="UC1234567890abcdef123456",
        name="Mock Science Channel",
        handle="@mockscience",
        channel_url="https://youtube.com/channel/UC1234567890abcdef123456",
        avatar_url="https://example.com/avatar.jpg"
    )

    with patch("app.services.youtube.YouTubeService.resolve_channel", new_callable=AsyncMock) as mock_resolve, \
         patch("app.services.youtube.YouTubeService.check_channel_live", new_callable=AsyncMock) as mock_live:
        
        mock_resolve.return_value = mock_channel
        mock_live.return_value = LiveStatus(is_live=False)

        # Add channel
        add_resp = await client.post(
            "/api/channels",
            json={"input_text": "@mockscience"},
            headers=headers
        )
        assert add_resp.status_code == 201
        channel_data = add_resp.json()
        assert channel_data["name"] == "Mock Science Channel"
        assert channel_data["youtube_channel_id"] == "UC1234567890abcdef123456"

        # Try adding the same channel again - should return 409 Conflict
        duplicate_resp = await client.post(
            "/api/channels",
            json={"input_text": "@mockscience"},
            headers=headers
        )
        assert duplicate_resp.status_code == 409

        # List channels
        list_resp = await client.get("/api/channels", headers=headers)
        assert list_resp.status_code == 200
        channels = list_resp.json()
        assert len(channels) == 1

        # Toggle channel enabled/disabled
        ch_id = channels[0]["id"]
        toggle_resp = await client.post(f"/api/channels/{ch_id}/toggle", headers=headers)
        assert toggle_resp.status_code == 200
        assert toggle_resp.json()["enabled"] is False

        # Dashboard overview
        dash_resp = await client.get("/api/dashboard", headers=headers)
        assert dash_resp.status_code == 200
        dash_data = dash_resp.json()
        assert dash_data["stats"]["total_channels"] == 1
        assert dash_data["stats"]["monitored_channels"] == 0

        # Delete channel
        del_resp = await client.delete(f"/api/channels/{ch_id}", headers=headers)
        assert del_resp.status_code == 204

        # List channels again
        empty_list_resp = await client.get("/api/channels", headers=headers)
        assert len(empty_list_resp.json()) == 0
