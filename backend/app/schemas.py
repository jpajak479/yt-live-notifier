from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict

# --- Auth Schemas ---
class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str

class UserOut(BaseModel):
    id: int
    username: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(min_length=6)

# --- Channel Schemas ---
class ChannelCreate(BaseModel):
    input_text: str = Field(..., description="YouTube Channel URL, @handle, or Channel ID")

class ChannelOut(BaseModel):
    id: int
    youtube_channel_id: str
    name: str
    handle: Optional[str] = None
    channel_url: str
    avatar_url: Optional[str] = None
    enabled: bool
    is_live: bool
    current_video_id: Optional[str] = None
    current_stream_title: Optional[str] = None
    last_checked_at: Optional[datetime] = None
    last_live_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

# --- Stream Schemas ---
class NotificationSimple(BaseModel):
    id: int
    provider: str
    status: str
    sent_at: Optional[datetime] = None
    error: Optional[str] = None
    retry_count: int

    model_config = ConfigDict(from_attributes=True)

class StreamOut(BaseModel):
    id: int
    channel_id: int
    channel_name: Optional[str] = None
    channel_avatar: Optional[str] = None
    youtube_video_id: str
    title: str
    video_url: str
    thumbnail_url: Optional[str] = None
    status: str
    scheduled_start_at: Optional[datetime] = None
    actual_start_at: Optional[datetime] = None
    ended_at: Optional[datetime] = None
    detected_at: datetime
    notification: Optional[NotificationSimple] = None

    model_config = ConfigDict(from_attributes=True)

# --- Settings Schemas ---
class SettingItem(BaseModel):
    key: str
    value: Optional[str] = None
    description: Optional[str] = None
    is_secret: bool = False

class SettingsResponse(BaseModel):
    settings: List[SettingItem]

class SettingsUpdate(BaseModel):
    telegram_bot_token: Optional[str] = None
    telegram_chat_id: Optional[str] = None
    youtube_api_key: Optional[str] = None
    check_interval_seconds: Optional[int] = Field(None, ge=30, le=3600)

class TestTelegramRequest(BaseModel):
    bot_token: Optional[str] = None
    chat_id: Optional[str] = None

class TestTelegramResponse(BaseModel):
    success: bool
    message: str
    details: Optional[dict] = None

# --- Dashboard Schemas ---
class DashboardStats(BaseModel):
    total_channels: int
    monitored_channels: int
    active_live_count: int
    total_streams_detected: int
    total_notifications_sent: int
    last_checked_at: Optional[datetime] = None
    worker_status: str  # healthy, idle, warning, offline
    worker_last_run_at: Optional[datetime] = None

class DashboardOverview(BaseModel):
    stats: DashboardStats
    recent_streams: List[StreamOut]
    recent_notifications: List[NotificationSimple]

# --- Health Schemas ---
class HealthResponse(BaseModel):
    status: str
    timestamp: datetime
    database: str
    worker_status: str
    last_monitor_cycle: Optional[datetime] = None
