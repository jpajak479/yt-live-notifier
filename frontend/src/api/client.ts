import {
  User,
  Channel,
  Stream,
  DashboardOverview,
  SettingItem
} from '../types';

// Detect base API URL automatically based on pathname
const pathname = window.location.pathname;
const isSubpath = pathname.startsWith('/youtube');
export const API_BASE = isSubpath ? '/youtube/api' : '/api';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include' // include HttpOnly cookies
  });

  if (response.status === 401) {
    // If unauthorized and not currently on login page, redirect or trigger state
    if (!window.location.hash.includes('login') && endpoint !== '/auth/me') {
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }
  }

  if (!response.ok) {
    let errorMsg = `HTTP ${response.status}`;
    try {
      const errorData = await response.json();
      errorMsg = errorData.detail || errorData.message || errorMsg;
    } catch {
      // ignore
    }
    throw new Error(errorMsg);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

export const api = {
  // Auth
  login: (username: string, password: string) =>
    request<{ access_token: string; username: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    }),

  logout: () => request<{ message: string }>('/auth/logout', { method: 'POST' }),

  getMe: () => request<User>('/auth/me'),

  changePassword: (old_password: string, new_password: string) =>
    request<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ old_password, new_password })
    }),

  // Dashboard
  getDashboard: () => request<DashboardOverview>('/dashboard'),

  // Channels
  getChannels: () => request<Channel[]>('/channels'),

  addChannel: (input_text: string) =>
    request<Channel>('/channels', {
      method: 'POST',
      body: JSON.stringify({ input_text })
    }),

  deleteChannel: (id: number) =>
    request<void>(`/channels/${id}`, { method: 'DELETE' }),

  toggleChannel: (id: number) =>
    request<Channel>(`/channels/${id}/toggle`, { method: 'POST' }),

  checkChannel: (id: number) =>
    request<{ message: string; result: any }>(`/channels/${id}/check`, { method: 'POST' }),

  // Streams History
  getStreams: (channel_id?: number, limit = 50, offset = 0) => {
    let query = `?limit=${limit}&offset=${offset}`;
    if (channel_id !== undefined) query += `&channel_id=${channel_id}`;
    return request<Stream[]>(`/streams${query}`);
  },

  // Settings
  getSettings: () => request<{ settings: SettingItem[] }>('/settings'),

  updateSettings: (data: {
    telegram_bot_token?: string;
    telegram_chat_id?: string;
    youtube_api_key?: string;
    check_interval_seconds?: number;
  }) =>
    request<{ message: string }>('/settings', {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  testTelegram: (bot_token?: string, chat_id?: string) =>
    request<{ success: boolean; message: string; details?: any }>('/settings/test-telegram', {
      method: 'POST',
      body: JSON.stringify({ bot_token, chat_id })
    }),

  getHealth: () => request<any>('/health')
};
