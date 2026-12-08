import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database import Base

def utcnow():
    return datetime.datetime.now(datetime.timezone.utc)

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Channel(Base):
    __tablename__ = "channels"

    id = Column(Integer, primary_key=True, index=True)
    youtube_channel_id = Column(String(64), unique=True, nullable=False, index=True)
    name = Column(String(255), nullable=False)
    handle = Column(String(100), nullable=True, index=True)
    channel_url = Column(String(500), nullable=False)
    avatar_url = Column(String(1000), nullable=True)
    enabled = Column(Boolean, default=True, nullable=False)
    is_live = Column(Boolean, default=False, nullable=False)
    current_video_id = Column(String(64), nullable=True)
    current_stream_title = Column(String(500), nullable=True)
    last_checked_at = Column(DateTime(timezone=True), nullable=True)
    last_live_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    streams = relationship("Stream", back_populates="channel", lazy="selectin", cascade="all, delete-orphan", order_by="desc(Stream.detected_at)")


class Stream(Base):
    __tablename__ = "streams"

    id = Column(Integer, primary_key=True, index=True)
    channel_id = Column(Integer, ForeignKey("channels.id", ondelete="CASCADE"), nullable=False, index=True)
    youtube_video_id = Column(String(64), unique=True, nullable=False, index=True)
    title = Column(String(500), nullable=False)
    video_url = Column(String(500), nullable=False)
    thumbnail_url = Column(String(1000), nullable=True)
    status = Column(String(32), default="live", nullable=False)  # 'live', 'ended', 'upcoming'
    scheduled_start_at = Column(DateTime(timezone=True), nullable=True)
    actual_start_at = Column(DateTime(timezone=True), nullable=True)
    ended_at = Column(DateTime(timezone=True), nullable=True)
    detected_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    channel = relationship("Channel", back_populates="streams", lazy="selectin")
    notifications = relationship("Notification", back_populates="stream", lazy="selectin", cascade="all, delete-orphan")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    stream_id = Column(Integer, ForeignKey("streams.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(String(32), default="telegram", nullable=False)
    status = Column(String(32), default="PENDING", nullable=False)  # 'PENDING', 'SENT', 'FAILED'
    sent_at = Column(DateTime(timezone=True), nullable=True)
    error = Column(Text, nullable=True)
    retry_count = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    stream = relationship("Stream", back_populates="notifications")


class AppSetting(Base):
    __tablename__ = "settings"

    key = Column(String(100), primary_key=True, index=True)
    value = Column(Text, nullable=True)
    description = Column(String(255), nullable=True)
    is_secret = Column(Boolean, default=False, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)
