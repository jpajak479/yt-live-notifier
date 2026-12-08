export interface User {
  id: number;
  username: string;
  created_at: string;
}

export interface Channel {
  id: number;
  youtube_channel_id: string;
  name: string;
  handle: string | null;
  channel_url: string;
  avatar_url: string | null;
  enabled: boolean;
  is_live: boolean;
  current_video_id: string | null;
  current_stream_title: string | null;
  last_checked_at: string | null;
  last_live_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationSimple {
  id: number;
  provider: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  sent_at: string | null;
  error: string | null;
  retry_count: number;
}

export interface Stream {
  id: number;
  channel_id: number;
  channel_name: string | null;
  channel_avatar: string | null;
  youtube_video_id: string;
  title: string;
  video_url: string;
  thumbnail_url: string | null;
  status: 'live' | 'ended' | 'upcoming';
  scheduled_start_at: string | null;
  actual_start_at: string | null;
  ended_at: string | null;
  detected_at: string;
  notification: NotificationSimple | null;
}

export interface DashboardStats {
  total_channels: number;
  monitored_channels: number;
  active_live_count: number;
  total_streams_detected: number;
  total_notifications_sent: number;
  last_checked_at: string | null;
  worker_status: 'healthy' | 'idle' | 'warning' | 'error' | 'running';
  worker_last_run_at: string | null;
}

export interface DashboardOverview {
  stats: DashboardStats;
  recent_streams: Stream[];
  recent_notifications: NotificationSimple[];
}

export interface SettingItem {
  key: string;
  value: string | null;
  description: string | null;
  is_secret: boolean;
}
