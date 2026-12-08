import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Channel } from '../types';
import { api } from '../api/client';
import { ago, plural } from '../lib/format';
import { Avatar, Button, EmptyState, Note, Segmented, StatusPill, Switch } from '../components/ui';
import { useConfirm, useToast } from '../components/feedback';

interface ChannelsPageProps {
  channels: Channel[];
  onReload: () => void;
}

type Filter = 'all' | 'live' | 'on' | 'off';

export const ChannelsPage: React.FC<ChannelsPageProps> = ({ channels, onReload }) => {
  const toast = useToast();
  const confirm = useConfirm();
  const [inputUrl, setInputUrl] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<Record<number, 'check' | 'toggle' | 'delete' | undefined>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  const counts = useMemo(
    () => ({
      all: channels.length,
      live: channels.filter((c) => c.is_live).length,
      on: channels.filter((c) => c.enabled).length,
      off: channels.filter((c) => !c.enabled).length,
    }),
    [channels],
  );

  const visible = useMemo(
    () =>
      channels
        .filter((c) => (filter === 'live' ? c.is_live : filter === 'on' ? c.enabled : filter === 'off' ? !c.enabled : true))
        .sort((a, b) => Number(b.is_live) - Number(a.is_live) || Number(b.enabled) - Number(a.enabled) || a.name.localeCompare(b.name, 'pl')),
    [channels, filter],
  );

  const setRowBusy = (id: number, v: 'check' | 'toggle' | 'delete' | undefined) => setBusy((b) => ({ ...b, [id]: v }));

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl.trim()) return;
    setIsAdding(true);
    setErrorMessage(null);
    try {
      const newChannel = await api.addChannel(inputUrl.trim());
      toast(`Dodano kanał „${newChannel.name}”. Zaczynam go pilnować.`);
      setInputUrl('');
      onReload();
    } catch (err: any) {
      setErrorMessage(err.message || 'Nie udało się dodać kanału.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggle = async (channel: Channel) => {
    setRowBusy(channel.id, 'toggle');
    try {
      await api.toggleChannel(channel.id);
      toast(channel.enabled ? `Wstrzymano monitoring: ${channel.name}.` : `Wznowiono monitoring: ${channel.name}.`, 'idle');
      onReload();
    } catch (err: any) {
      toast(`Nie udało się przełączyć monitoringu: ${err.message}`, 'err');
    } finally {
      setRowBusy(channel.id, undefined);
    }
  };

  const handleDelete = async (channel: Channel) => {
    const ok = await confirm({
      title: `Usunąć „${channel.name}”?`,
      body: 'Kanał zniknie z listy, a jego transmisje z historii. Tej operacji nie można cofnąć.',
      confirmLabel: 'Usuń kanał',
      danger: true,
    });
    if (!ok) return;
    setRowBusy(channel.id, 'delete');
    try {
      await api.deleteChannel(channel.id);
      toast(`Usunięto kanał „${channel.name}”.`, 'idle');
      onReload();
    } catch (err: any) {
      toast(`Nie udało się usunąć kanału: ${err.message}`, 'err');
    } finally {
      setRowBusy(channel.id, undefined);
    }
  };

  const handleCheckNow = async (channel: Channel) => {
    setRowBusy(channel.id, 'check');
    try {
      const res = await api.checkChannel(channel.id);
      if (res.result?.is_live) toast(`${channel.name} nadaje teraz na żywo.`, 'live');
      else toast(`Sprawdzono: ${channel.name} nie nadaje.`, 'idle');
      onReload();
    } catch (err: any) {
      toast(`Nie udało się sprawdzić kanału: ${err.message}`, 'err');
    } finally {
      setRowBusy(channel.id, undefined);
    }
  };

  const copyChannelId = async (cid: string) => {
    try {
      await navigator.clipboard.writeText(cid);
      setCopiedId(cid);
      toast('Skopiowano identyfikator kanału.');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast(`Nie udało się skopiować. Identyfikator: ${cid}`, 'err');
    }
  };

  return (
    <div className="space-y-8">
      <header className="grid gap-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-5">
          <h1 className="page-title">Kanały</h1>
          <p className="mt-3 max-w-md text-muted">
            Pilnuję {counts.on} z {counts.all} {plural(counts.all, 'kanału', 'kanałów', 'kanałów')}.
            {counts.live > 0 && <> Teraz {counts.live === 1 ? 'nadaje 1' : `nadają ${counts.live}`}.</>}
          </p>
        </div>

        <form onSubmit={handleAddChannel} className="lg:col-span-7" aria-labelledby="add-title">
          <h2 id="add-title" className="sr-only">Dodaj kanał</h2>
          <div className="panel flex flex-col gap-2 p-2 sm:flex-row sm:items-center">
            <label htmlFor="channel-url" className="sr-only">Adres kanału YouTube</label>
            <input
              id="channel-url"
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              placeholder="Link, @nazwa albo identyfikator UC…"
              disabled={isAdding}
              aria-invalid={errorMessage ? true : undefined}
              aria-describedby="channel-help"
              className="field h-12 flex-1 shadow-none hover:shadow-none focus-visible:shadow-[inset_0_0_0_2px_#15161a] sm:h-11"
            />
            <Button type="submit" variant="primary" loading={isAdding} disabled={!inputUrl.trim()} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              {isAdding ? 'Szukam kanału…' : 'Dodaj kanał'}
            </Button>
          </div>
          <p id="channel-help" className="mt-2.5 flex flex-wrap items-center gap-1.5 px-2 text-[13px] text-muted">
            Przykłady:
            <code className="rounded-md bg-surface/70 px-1.5 py-0.5 font-mono text-xs text-ink">@nazwa</code>
            <code className="rounded-md bg-surface/70 px-1.5 py-0.5 font-mono text-xs text-ink">youtube.com/@nazwa</code>
            <code className="rounded-md bg-surface/70 px-1.5 py-0.5 font-mono text-xs text-ink">UC…</code>
          </p>
          {errorMessage && <Note tone="err" className="mt-3">{errorMessage}</Note>}
        </form>
      </header>

      <section aria-labelledby="list-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="list-title" className="sr-only">Lista kanałów</h2>
          <Segmented<Filter>
            label="Pokaż kanały"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Wszystkie', count: counts.all },
              { value: 'live', label: 'Na żywo', count: counts.live },
              { value: 'on', label: 'Pilnowane', count: counts.on },
              { value: 'off', label: 'Wyłączone', count: counts.off },
            ]}
          />
        </div>

        <div className="panel overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto] gap-4 border-b border-line px-6 py-3 text-xs font-medium text-muted md:grid" aria-hidden="true">
            <span>Kanał</span>
            <span>Stan</span>
            <span>Ostatnio</span>
            <span className="w-[248px] text-right">Monitoring i akcje</span>
          </div>

          {channels.length === 0 ? (
            <EmptyState title="Nie ma jeszcze żadnych kanałów.">
              Wklej link do kanału w polu powyżej, a zacznę go pilnować i dam znać na Telegramie, gdy zacznie nadawać.
            </EmptyState>
          ) : visible.length === 0 ? (
            <EmptyState title="Brak kanałów w tym widoku." action={<Button size="sm" onClick={() => setFilter('all')}>Pokaż wszystkie</Button>} />
          ) : (
            <ul className="divide-y divide-line">
              {visible.map((ch) => {
                const b = busy[ch.id];
                return (
                  <li
                    key={ch.id}
                    className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-4 transition-opacity md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto] md:px-6 ${
                      b === 'delete' ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar src={ch.avatar_url} name={ch.name} size={44} live={ch.is_live} />
                      <div className="min-w-0">
                        <a
                          href={ch.channel_url}
                          target="_blank"
                          rel="noreferrer"
                          className={`group inline-flex max-w-full items-center gap-1.5 font-medium hover:underline hover:underline-offset-4 ${ch.enabled ? 'text-ink' : 'text-muted'}`}
                        >
                          <span className="truncate">{ch.name}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted opacity-60 group-hover:opacity-100" aria-hidden="true" />
                          <span className="sr-only">(otwiera YouTube)</span>
                        </a>
                        <p className="truncate font-mono text-xs text-muted">{ch.handle || ch.youtube_channel_id}</p>
                      </div>
                    </div>

                    <div className="justify-self-end md:justify-self-start">
                      {ch.is_live ? (
                        <StatusPill tone="live">Na żywo</StatusPill>
                      ) : ch.enabled ? (
                        <StatusPill tone="idle">Offline</StatusPill>
                      ) : (
                        <StatusPill tone="off">Wyłączony</StatusPill>
                      )}
                    </div>

                    <div className="col-span-2 min-w-0 text-[13px] md:col-span-1">
                      {ch.is_live && ch.current_stream_title ? (
                        <p className="truncate text-ink">{ch.current_stream_title}</p>
                      ) : (
                        <p className="truncate text-muted">{ch.enabled ? `Sprawdzony ${ago(ch.last_checked_at)}` : 'Nie sprawdzam'}</p>
                      )}
                      <p className="truncate text-muted">Ostatnia transmisja: {ago(ch.last_live_at)}</p>
                    </div>

                    <div className="col-span-2 flex items-center justify-between gap-1 border-t border-line pt-2 md:col-span-1 md:w-[248px] md:border-0 md:pt-0">
                      <Switch checked={ch.enabled} onChange={() => handleToggle(ch)} busy={b === 'toggle'} label={ch.enabled ? 'Pilnuję' : 'Wstrzymany'} showLabel />
                      <span className="flex items-center">
                        <button
                          onClick={() => handleCheckNow(ch)}
                          disabled={!!b}
                          className="icon-btn"
                          title="Sprawdź teraz"
                          aria-label={`Sprawdź teraz: ${ch.name}`}
                        >
                          <RefreshCw className={`h-4 w-4 ${b === 'check' ? 'animate-spin' : ''}`} aria-hidden="true" />
                        </button>
                        <button
                          onClick={() => copyChannelId(ch.youtube_channel_id)}
                          className="icon-btn"
                          title={`Kopiuj identyfikator ${ch.youtube_channel_id}`}
                          aria-label={`Kopiuj identyfikator: ${ch.name}`}
                        >
                          {copiedId === ch.youtube_channel_id ? <Check className="h-4 w-4 text-ok-ink" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                        </button>
                        <button
                          onClick={() => handleDelete(ch)}
                          disabled={!!b}
                          className="icon-btn hover:!bg-err-tint hover:!text-err-ink"
                          title="Usuń kanał"
                          aria-label={`Usuń kanał: ${ch.name}`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};
