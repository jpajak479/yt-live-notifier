import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Stream } from '../types';
import { api } from '../api/client';
import { dayKey, dayLabel, duration, fmtClock, plural } from '../lib/format';
import { Button, EmptyState, Note, Segmented, SkeletonRows, StatusPill, Thumb } from '../components/ui';
import { alertState } from './DashboardPage';

type Filter = 'all' | 'live' | 'problem';

export const HistoryPage: React.FC = () => {
  const [streams, setStreams] = useState<Stream[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const fetchHistory = async () => {
    setIsLoading(true);
    setError(null);
    try {
      setStreams(await api.getStreams(undefined, 100, 0));
    } catch (err: any) {
      setError(err.message || 'Nie udało się wczytać historii.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const problem = (s: Stream) => !s.notification || s.notification.status !== 'SENT';
  const counts = {
    all: streams.length,
    live: streams.filter((s) => s.status === 'live').length,
    problem: streams.filter(problem).length,
  };

  const groups = useMemo(() => {
    const list = streams.filter((s) => (filter === 'live' ? s.status === 'live' : filter === 'problem' ? problem(s) : true));
    const map = new Map<string, Stream[]>();
    for (const s of list) {
      const k = dayKey(s.detected_at);
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.values()];
  }, [streams, filter]);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Historia</h1>
          <p className="mt-3 max-w-lg text-muted">
            Wykryte transmisje i to, czy alert dotarł na Telegram. Pokazuję ostatnie 100.
          </p>
        </div>
        <Button variant="secondary" onClick={fetchHistory} disabled={isLoading} icon={<RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />}>
          Odśwież
        </Button>
      </header>

      <Segmented<Filter>
        label="Pokaż transmisje"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Wszystkie', count: counts.all },
          { value: 'live', label: 'Na żywo', count: counts.live },
          { value: 'problem', label: 'Bez dostarczonego alertu', count: counts.problem },
        ]}
      />

      {error && (
        <Note tone="err">
          {error}{' '}
          <button className="link" onClick={fetchHistory}>Spróbuj ponownie</button>
        </Note>
      )}

      {isLoading ? (
        <div className="panel overflow-hidden" aria-busy="true" aria-label="Wczytuję historię">
          <SkeletonRows rows={4} />
        </div>
      ) : groups.length === 0 ? (
        <div className="panel">
          {streams.length === 0 ? (
            <EmptyState title="Historia jest pusta.">Transmisje zapiszą się tutaj, gdy worker wykryje pierwszą na żywo.</EmptyState>
          ) : (
            <EmptyState title="Nic w tym widoku." action={<Button size="sm" onClick={() => setFilter('all')}>Pokaż wszystkie</Button>}>
              {filter === 'problem' ? 'Każdy alert dotarł na Telegram.' : 'Nikt teraz nie nadaje.'}
            </EmptyState>
          )}
        </div>
      ) : (
        <div className="panel overflow-hidden">
          {groups.map((items) => (
            <section key={dayKey(items[0].detected_at)} aria-label={dayLabel(items[0].detected_at)} className="border-t border-line first:border-t-0">
              <h2 className="flex items-baseline gap-2 bg-sunken px-4 py-2 text-sm font-medium md:px-6">
                {dayLabel(items[0].detected_at)}
                <span className="font-normal text-muted">
                  {items.length} {plural(items.length, 'transmisja', 'transmisje', 'transmisji')}
                </span>
              </h2>
              <ol className="divide-y divide-line">
                {items.map((s) => {
                  const a = alertState(s);
                  const start = s.actual_start_at || s.detected_at;
                  const len = duration(start, s.ended_at);
                  return (
                    <li key={s.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-2 px-4 py-4 md:grid-cols-[auto_minmax(0,1fr)_200px_170px] md:items-center md:px-6">
                      <a href={s.video_url} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden="true">
                        <Thumb src={s.thumbnail_url} className="w-28 md:w-36" live={s.status === 'live'} />
                      </a>
                      <div className="min-w-0">
                        <a href={s.video_url} target="_blank" rel="noreferrer" className="line-clamp-2 font-medium leading-snug hover:underline hover:underline-offset-4">
                          {s.title}
                        </a>
                        <p className="mt-1 truncate text-[13px] text-muted">{s.channel_name || 'Kanał YouTube'}</p>
                      </div>
                      <div className="col-start-2 text-[13px] md:col-start-auto">
                        <p className="num text-ink">
                          {fmtClock(start)}
                          {s.status === 'live' ? ' → teraz' : s.ended_at ? ` → ${fmtClock(s.ended_at)}` : ''}
                        </p>
                        <p className="text-muted">
                          {s.status === 'live' ? 'trwa' : s.status === 'upcoming' ? 'zapowiedziana' : len ?? 'zakończona'} · wykryta {fmtClock(s.detected_at)}
                        </p>
                      </div>
                      <div className="col-start-2 md:col-start-auto md:justify-self-end">
                        <StatusPill tone={a.tone} title={s.notification?.error ?? undefined}>{a.text}</StatusPill>
                        {s.notification?.status === 'FAILED' && s.notification.error && (
                          <p className="mt-1 max-w-[170px] truncate text-xs text-err-ink" title={s.notification.error}>{s.notification.error}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
