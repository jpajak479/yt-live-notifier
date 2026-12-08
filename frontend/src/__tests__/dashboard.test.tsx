import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DashboardPage, alertState } from '../pages/DashboardPage';
import { workerInfo } from '../lib/status';
import type { Channel, DashboardOverview, Stream } from '../types';

const NOW = new Date().toISOString();

const channel = (over: Partial<Channel>): Channel => ({
  id: 1, youtube_channel_id: 'UCdemo', name: 'Studio Przykład', handle: '@studio', channel_url: 'https://www.youtube.com/@studio',
  avatar_url: null, enabled: true, is_live: false, current_video_id: null, current_stream_title: null,
  last_checked_at: NOW, last_live_at: null, created_at: NOW, updated_at: NOW, ...over,
});

const stream = (status: 'PENDING' | 'SENT' | 'FAILED' | null): Stream => ({
  id: 1, channel_id: 1, channel_name: 'Studio Przykład', channel_avatar: null, youtube_video_id: 'demo', title: 'Test',
  video_url: 'https://www.youtube.com/', thumbnail_url: null, status: 'ended', scheduled_start_at: null,
  actual_start_at: null, ended_at: null, detected_at: '2026-12-08T10:00:00Z',
  notification: status && { id: 1, provider: 'telegram', status, sent_at: status === 'SENT' ? '2026-12-08T10:00:35Z' : null, error: null, retry_count: 0 },
});

const data = (live: number): DashboardOverview => ({
  stats: { total_channels: 6, monitored_channels: 6, active_live_count: live, total_streams_detected: 0, total_notifications_sent: 0, last_checked_at: NOW, worker_status: 'healthy', worker_last_run_at: NOW },
  recent_streams: [], recent_notifications: [],
});

const render = (channels: Channel[], telegramConfigured = true) =>
  renderToStaticMarkup(
    <DashboardPage data={data(channels.filter((c) => c.is_live).length)} channels={channels} onNavigate={() => undefined}
      config={{ intervalSeconds: 120, telegramConfigured }} />,
  );

describe('status alertu', () => {
  it('rozróżnia wysłany, w kolejce, nieudany i brak', () => {
    expect(alertState(stream('SENT'))).toEqual({ tone: 'ok', text: 'Alert po 35 s' });
    expect(alertState(stream('PENDING')).tone).toBe('busy');
    expect(alertState(stream('FAILED'))).toEqual({ tone: 'err', text: 'Alert nie wyszedł' });
    expect(alertState(stream(null)).text).toBe('Bez alertu');
  });

  it('ma opis także dla nieznanego stanu workera', () => {
    expect(workerInfo('warning').tone).toBe('warn');
    expect(workerInfo('cos').short).toBe('Worker: cos');
  });
});

describe('pulpit', () => {
  it('mówi, że nikt nie nadaje', () => {
    expect(render([channel({})])).toContain('Poza anteną');
  });

  it('odmienia nagłówek przy pięciu kanałach na żywo', () => {
    const live = [1, 2, 3, 4, 5].map((id) => channel({ id, is_live: true, name: `Kanał ${id}` }));
    const html = render(live).replace(/<[^>]+>/g, '');
    expect(html).toContain('Nadają 5');
    expect(html).toContain('kanałów.');
  });

  it('ostrzega o braku konfiguracji Telegrama', () => {
    expect(render([channel({})], false)).toContain('Brak konfiguracji');
  });
});
