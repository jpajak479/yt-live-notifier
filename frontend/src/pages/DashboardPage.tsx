import React from 'react';
import { ArrowRight, BellRing, Clock3, ExternalLink, Radio, Tv } from 'lucide-react';
import { Channel, DashboardOverview, Stream } from '../types';
import { ago, dayLabel, dayShort, delaySeconds, duration, everyLabel, fmtClock, plural } from '../lib/format';
import { workerInfo } from '../lib/status';
import { Avatar, Button, StatusPill, Thumb, Tone } from '../components/ui';
import type { MonitorConfig } from '../App';

interface DashboardPageProps {
  data: DashboardOverview | null;
  channels: Channel[];
  onNavigate: (tab: string) => void;
  config?: MonitorConfig;
}

const ytThumb = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

export const alertState = (s: Stream): { tone: Tone; text: string } => {
  const n = s.notification;
  if (!n) return { tone: 'idle', text: 'Bez alertu' };
  if (n.status === 'SENT') {
    const d = delaySeconds(s.detected_at, n.sent_at);
    return { tone: 'ok', text: d === null ? 'Alert wysłany' : `Alert po ${d < 60 ? `${d} s` : `${Math.round(d / 60)} min`}` };
  }
  if (n.status === 'PENDING') return { tone: 'busy', text: 'Alert w kolejce' };
  return { tone: 'err', text: 'Alert nie wyszedł' };
};

const channelTone = (c: Channel): { tone: Tone; text: string } =>
  c.is_live ? { tone: 'live', text: 'Na żywo' } : c.enabled ? { tone: 'idle', text: 'Offline' } : { tone: 'off', text: 'Wyłączony' };

const InspectorRow: React.FC<{ icon: React.ReactNode; label: string; children: React.ReactNode; aside?: React.ReactNode }> = ({ icon, label, children, aside }) => (
  <div className="flex items-start gap-3 rounded-2xl px-3 py-3">
    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sunken text-muted" aria-hidden="true">
      {icon}
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-sm font-medium text-ink">{label}</p>
      <div className="mt-0.5 text-[13px] text-muted">{children}</div>
    </div>
    {aside && <div className="shrink-0 pt-0.5">{aside}</div>}
  </div>
);

export const DashboardPage: React.FC<DashboardPageProps> = ({ data, channels, onNavigate, config }) => {
  if (!data) {
    return (
      <div className="grid gap-6 lg:grid-cols-12" aria-busy="true" aria-label="Wczytuję pulpit">
        <div className="space-y-4 lg:col-span-5">
          <span className="skeleton block h-6 w-40 rounded-full" />
          <span className="skeleton block h-16 w-4/5 rounded-2xl" />
          <span className="skeleton block h-4 w-3/5 rounded-full" />
        </div>
        <div className="skeleton h-80 rounded-stage lg:col-span-7" />
      </div>
    );
  }

  const { stats, recent_streams, recent_notifications } = data;
  const worker = workerInfo(stats.worker_status);
  const live = channels.filter((c) => c.is_live);
  const disabled = channels.filter((c) => !c.enabled).length;
  const featured = live[0];
  const featuredStream = featured ? recent_streams.find((s) => s.youtube_video_id === featured.current_video_id) : undefined;
  const lastStream = recent_streams.find((s) => s.status !== 'live') ?? recent_streams[0];
  const failed = recent_notifications.filter((n) => n.status === 'FAILED').length;
  const lastSent = recent_notifications.find((n) => n.status === 'SENT')?.sent_at ?? null;
  const sortedChannels = [...channels].sort((a, b) => Number(b.is_live) - Number(a.is_live) || Number(b.enabled) - Number(a.enabled) || a.name.localeCompare(b.name, 'pl'));

  const telegram: { tone: Tone; text: string } =
    config?.telegramConfigured === false
      ? { tone: 'warn', text: 'Brak konfiguracji' }
      : failed > 0
        ? { tone: 'err', text: `${failed} z ${recent_notifications.length} nie wyszło` }
        : recent_notifications.length
          ? { tone: 'ok', text: 'Alerty dochodzą' }
          : { tone: 'idle', text: 'Brak alertów' };

  const headline =
    live.length === 0 ? (
      <>Cisza na<br />kanałach.</>
    ) : live.length === 1 ? (
      <>Na żywo:<br /><span className="break-words">{featured!.name}</span></>
    ) : (
      <>Nadają {live.length}<br />{plural(live.length, 'kanał', 'kanały', 'kanałów')}.</>
    );

  return (
    <div className="space-y-12 md:space-y-16">
      <section aria-labelledby="now-title" className="grid gap-6 lg:grid-cols-12 lg:gap-x-10 lg:gap-y-10">
        {/* Co jest teraz */}
        <div className="lg:col-span-5 lg:pt-6">
          <StatusPill tone={worker.tone}>{worker.short}</StatusPill>
          <h1 id="now-title" className="mt-5 text-[44px] font-medium leading-[0.95] tracking-display sm:text-[56px] xl:text-[68px]">
            {live.length > 0 && <span className="signal mb-[0.12em] mr-3 inline-block h-[0.22em] w-[0.22em] rounded-full bg-live align-middle" aria-hidden="true" />}
            {headline}
          </h1>
          <p className="mt-5 max-w-md text-muted">
            Pilnuję <strong className="font-medium text-ink">{stats.monitored_channels}</strong> z {stats.total_channels}{' '}
            {plural(stats.total_channels, 'kanału', 'kanałów', 'kanałów')}
            {config?.intervalSeconds ? <>, sprawdzam {everyLabel(config.intervalSeconds)}</> : null}.
            {live.length === 0 && lastStream && <> Ostatnio nadawał {lastStream.channel_name ?? 'kanał'}, {ago(lastStream.detected_at)}.</>}
          </p>
          <div className="mt-7 flex flex-wrap gap-2">
            {featured?.current_video_id ? (
              <a href={`https://www.youtube.com/watch?v=${featured.current_video_id}`} target="_blank" rel="noreferrer" className="btn btn-primary">
                Oglądaj na YouTube <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : (
              <Button variant="primary" onClick={() => onNavigate('channels')} icon={<Tv className="h-4 w-4" aria-hidden="true" />}>
                Kanały
              </Button>
            )}
            <Button variant="secondary" onClick={() => onNavigate('history')}>
              Historia
            </Button>
          </div>
        </div>

        {/* Scena: podgląd transmisji i stan monitoringu */}
        <div className="rounded-stage bg-stage p-2.5 md:p-3 lg:col-span-7 lg:row-span-2 lg:self-start">
          <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_300px]">
            <div className="flex flex-col">
              {featured ? (
                <>
                  <a
                    href={featured.current_video_id ? `https://www.youtube.com/watch?v=${featured.current_video_id}` : featured.channel_url}
                    target="_blank"
                    rel="noreferrer"
                    className="group block rounded-[22px]"
                  >
                    <Thumb
                      src={featuredStream?.thumbnail_url ?? (featured.current_video_id ? ytThumb(featured.current_video_id) : null)}
                      className="w-full rounded-[22px]"
                      live
                    />
                    <span className="sr-only">Otwórz transmisję w YouTube</span>
                  </a>
                  <div className="flex items-start gap-3 px-2 pb-1 pt-4">
                    <Avatar src={featured.avatar_url} name={featured.name} size={36} />
                    <div className="min-w-0">
                      <p className="line-clamp-2 font-medium leading-snug">{featured.current_stream_title || featuredStream?.title || 'Transmisja na żywo'}</p>
                      <p className="mt-0.5 text-[13px] text-muted">
                        {featured.name}
                        {featuredStream && <> · od <span className="num">{fmtClock(featuredStream.actual_start_at || featuredStream.detected_at)}</span></>}
                      </p>
                    </div>
                  </div>
                  {live.length > 1 && (
                    <ul className="mt-3 space-y-1 border-t border-black/5 px-2 pt-3" aria-label="Pozostałe kanały na żywo">
                      {live.slice(1).map((c) => (
                        <li key={c.id} className="flex items-center gap-3 py-1.5 text-sm">
                          <Avatar src={c.avatar_url} name={c.name} size={28} live />
                          <span className="min-w-0 flex-1 truncate">
                            <span className="font-medium">{c.name}</span>
                            <span className="text-muted"> · {c.current_stream_title || 'na żywo'}</span>
                          </span>
                          {c.current_video_id && (
                            <a className="icon-btn" href={`https://www.youtube.com/watch?v=${c.current_video_id}`} target="_blank" rel="noreferrer" aria-label={`Oglądaj: ${c.name}`}>
                              <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <div className="flex min-h-[260px] flex-1 flex-col justify-between rounded-[22px] bg-surface/45 p-5 md:p-6">
                  <div className="flex items-center gap-2.5 text-muted">
                    <Radio className="h-5 w-5" aria-hidden="true" />
                    <span className="text-sm font-medium">Poza anteną</span>
                  </div>
                  <p className="my-8 max-w-xs text-2xl font-medium leading-tight tracking-title text-ink">
                    Gdy któryś kanał zacznie nadawać, pojawi się tutaj, a alert pójdzie na Telegram.
                  </p>
                  {lastStream ? (
                    <div className="flex items-center gap-3">
                      <Thumb src={lastStream.thumbnail_url} className="w-24" dimmed />
                      <div className="min-w-0 text-[13px]">
                        <p className="text-muted">Ostatnia transmisja · {ago(lastStream.detected_at)}</p>
                        <p className="line-clamp-1 font-medium text-ink">{lastStream.title}</p>
                        <p className="truncate text-muted">{lastStream.channel_name}</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[13px] text-muted">Jeszcze żadnej nie wykryłem.</p>
                  )}
                </div>
              )}
            </div>

            <aside aria-labelledby="health-title" className="rounded-[22px] bg-surface p-1.5 shadow-lift">
              <div className="px-3 pb-1 pt-3">
                <h2 id="health-title" className="text-[17px] font-medium tracking-title">Stan monitoringu</h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">{worker.long}</p>
              </div>
              <InspectorRow icon={<Clock3 className="h-4 w-4" />} label="Ostatnie sprawdzenie">
                <span className="num text-ink">{fmtClock(stats.last_checked_at)}</span> · {ago(stats.last_checked_at)}
                {config?.intervalSeconds ? <><br />Sprawdzam {everyLabel(config.intervalSeconds)}</> : null}
              </InspectorRow>
              <div className="mx-3 h-px bg-line" />
              <InspectorRow icon={<Tv className="h-4 w-4" />} label="Kanały">
                {stats.monitored_channels} {plural(stats.monitored_channels, 'pilnowany', 'pilnowane', 'pilnowanych')}
                {disabled > 0 && <> · {disabled} {plural(disabled, 'wyłączony', 'wyłączone', 'wyłączonych')}</>}
              </InspectorRow>
              <div className="mx-3 h-px bg-line" />
              <InspectorRow icon={<BellRing className="h-4 w-4" />} label="Telegram">
                <StatusPill tone={telegram.tone} className="my-1">{telegram.text}</StatusPill>
                <br />
                {lastSent ? <>Ostatni alert {ago(lastSent)}</> : 'Nie wysłałem jeszcze alertu'}
              </InspectorRow>
              <div className="p-1.5 pt-2">
                <Button size="sm" variant="secondary" className="w-full" onClick={() => onNavigate('settings')}>
                  Ustawienia powiadomień
                </Button>
              </div>
            </aside>
          </div>
        </div>

        {/* Pilnowane kanały */}
        <section aria-labelledby="watch-title" className="lg:col-span-5">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 id="watch-title" className="section-title">
              Kanały <span className="num text-sm font-normal text-muted">{channels.length}</span>
            </h2>
            <button onClick={() => onNavigate('channels')} className="link inline-flex min-h-11 items-center text-sm md:min-h-0">
              Zarządzaj
            </button>
          </div>
          {channels.length === 0 ? (
            <div className="border-t border-black/10 py-6">
              <p className="text-sm text-muted">Nie pilnuję jeszcze żadnego kanału.</p>
              <Button className="mt-3" size="sm" variant="primary" onClick={() => onNavigate('channels')}>Dodaj kanał</Button>
            </div>
          ) : (
            <ul className="border-t border-black/10">
              {sortedChannels.slice(0, 6).map((c) => {
                const s = channelTone(c);
                return (
                  <li key={c.id} className="flex items-center gap-3 border-b border-black/10 py-2.5">
                    <Avatar src={c.avatar_url} name={c.name} size={32} />
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-medium ${c.enabled ? '' : 'text-muted'}`}>{c.name}</p>
                      <p className="truncate text-xs text-muted">{c.enabled ? `sprawdzony ${ago(c.last_checked_at)}` : 'monitoring wyłączony'}</p>
                    </div>
                    <StatusPill tone={s.tone}>{s.text}</StatusPill>
                  </li>
                );
              })}
              {channels.length > 6 && (
                <li className="py-2.5 text-sm text-muted">
                  i {channels.length - 6} {plural(channels.length - 6, 'kolejny', 'kolejne', 'kolejnych')}
                </li>
              )}
            </ul>
          )}
        </section>
      </section>

      {/* Ostatnie zdarzenia */}
      <section aria-labelledby="events-title">
        <div className="mb-3 flex items-end justify-between gap-4">
          <div>
            <h2 id="events-title" className="text-2xl font-medium tracking-title">Ostatnie zdarzenia</h2>
            <p className="mt-1 text-sm text-muted">
              Łącznie {stats.total_streams_detected} {plural(stats.total_streams_detected, 'transmisja', 'transmisje', 'transmisji')} i{' '}
              {stats.total_notifications_sent} {plural(stats.total_notifications_sent, 'alert', 'alerty', 'alertów')} na Telegram.
            </p>
          </div>
          <button onClick={() => onNavigate('history')} className="btn btn-ghost btn-sm shrink-0">
            Cała historia <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {recent_streams.length === 0 ? (
          <div className="panel">
            <p className="px-6 py-10 text-sm text-muted">Jeszcze nic się nie wydarzyło. Pierwsza wykryta transmisja pojawi się tutaj.</p>
          </div>
        ) : (
          <ol className="panel divide-y divide-line overflow-hidden">
            {recent_streams.map((s) => {
              const a = alertState(s);
              const len = duration(s.actual_start_at || s.detected_at, s.ended_at);
              return (
                <li key={s.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 px-4 py-4 sm:grid-cols-[84px_auto_minmax(0,1fr)_auto] sm:items-center md:px-6">
                  <div className="hidden text-right sm:block">
                    <p className="num text-sm text-ink">{fmtClock(s.detected_at)}</p>
                    <p className="text-xs text-muted">{dayShort(s.detected_at)}</p>
                  </div>
                  <a href={s.video_url} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden="true">
                    <Thumb src={s.thumbnail_url} className="w-24 md:w-28" live={s.status === 'live'} />
                  </a>
                  <div className="min-w-0">
                    <p className="text-sm">
                      <span className="font-medium">{s.channel_name || 'Kanał YouTube'}</span>{' '}
                      <span className="text-muted">
                        {s.status === 'live' ? 'nadaje teraz' : s.status === 'upcoming' ? 'zapowiada transmisję' : len ? `nadawał ${len}` : 'nadawał'}
                      </span>
                    </p>
                    <a href={s.video_url} target="_blank" rel="noreferrer" className="mt-0.5 line-clamp-1 text-[13px] text-muted hover:text-ink hover:underline">
                      {s.title}
                    </a>
                    <p className="num mt-1 text-xs text-muted sm:hidden">{dayLabel(s.detected_at)}, {fmtClock(s.detected_at)}</p>
                  </div>
                  <div className="col-start-2 sm:col-start-auto">
                    <StatusPill tone={a.tone} title={s.notification?.error ?? undefined}>{a.text}</StatusPill>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
};
