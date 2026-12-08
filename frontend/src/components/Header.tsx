import React, { useEffect, useId, useRef, useState } from 'react';
import { LogOut, RefreshCw, Settings } from 'lucide-react';
import { TABS, Tab, workerInfo } from '../lib/status';
import { everyLabel, fmtTime, secondsSince, shortAgo } from '../lib/format';
import { StatusMark } from './ui';

export const Logo: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <span className="inline-flex items-center gap-2.5">
    <span className="relative inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-ink" aria-hidden="true">
      <span className="absolute right-[7px] top-[7px] h-2.5 w-2.5 rounded-full bg-live" />
    </span>
    {!compact && <span className="hidden text-[17px] font-medium tracking-title min-[420px]:inline">Live Notifier</span>}
  </span>
);

interface HeaderProps {
  currentTab: Tab;
  onSelectTab: (tab: Tab) => void;
  liveCount: number;
  channelCount: number;
  workerStatus: string;
  lastChecked: string | null;
  intervalSeconds: number | null;
  onRefresh: () => void;
  isRefreshing: boolean;
  username: string;
  onLogout: () => void;
}

/** Puls monitoringu: pierścień wypełnia się od ostatniego sprawdzenia do następnego. */
const MonitorPulse: React.FC<{ workerStatus: string; lastChecked: string | null; intervalSeconds: number | null }> = ({
  workerStatus,
  lastChecked,
  intervalSeconds,
}) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const info = workerInfo(workerStatus);
  const since = secondsSince(lastChecked, now);
  const progress = since !== null && intervalSeconds ? Math.min(1, since / intervalSeconds) : 0;
  const r = 7;
  const c = 2 * Math.PI * r;
  const ring = info.tone === 'ok' ? '#22a565' : info.tone === 'warn' ? '#e8a317' : info.tone === 'err' ? '#e0434b' : '#15161a';

  return (
    <div
      className="flex h-10 items-center gap-2.5 rounded-full bg-surface pl-2 pr-3.5 text-[13px] shadow-lift"
      title={`${info.short}. Ostatnie sprawdzenie: ${fmtTime(lastChecked)}${intervalSeconds ? `, ${everyLabel(intervalSeconds)}` : ''}.`}
    >
      <span className="relative inline-flex h-6 w-6 items-center justify-center" aria-hidden="true">
        <svg viewBox="0 0 20 20" className="absolute inset-0 h-6 w-6 -rotate-90">
          <circle cx="10" cy="10" r={r} fill="none" stroke="#e1e3ea" strokeWidth="2.5" />
          <circle cx="10" cy="10" r={r} fill="none" stroke={ring} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - progress)} />
        </svg>
      </span>
      <span className="flex items-center gap-1.5" role="status">
        <span className={`hidden font-medium sm:inline ${info.tone === 'err' ? 'text-err-ink' : info.tone === 'warn' ? 'text-warn-ink' : ''}`}>
          {info.short}
        </span>
        <span className="sm:hidden">
          <StatusMark tone={info.tone} />
          <span className="sr-only">{info.short}</span>
        </span>
        <span className="text-muted">
          <span className="hidden sm:inline">· </span>
          <span className="sr-only">ostatnie sprawdzenie </span>
          <span className="num">{shortAgo(since)}</span>
          <span className="hidden lg:inline"> temu</span>
        </span>
      </span>
    </div>
  );
};

/** Menu konta: klawiatura (strzałki, Escape), zamykanie kliknięciem obok. */
const AccountMenu: React.FC<{ username: string; onLogout: () => void; onSettings: () => void }> = ({ username, onLogout, onSettings }) => {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    items()[0]?.focus();
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      const list = items();
      const i = list.indexOf(document.activeElement as HTMLElement);
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        list[(i + 1) % list.length]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        list[(i - 1 + list.length) % list.length]?.focus();
      } else if (e.key === 'Tab') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-ink text-sm font-medium uppercase text-white transition hover:bg-[#2b2d35] md:h-10 md:w-10"
      >
        <span aria-hidden="true">{username.charAt(0)}</span>
        <span className="sr-only">Konto: {username}</span>
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Konto"
          className="toast-enter absolute right-0 top-[calc(100%+8px)] z-50 w-60 rounded-2xl bg-surface p-1.5 shadow-pop"
        >
          <div className="px-3 pb-2 pt-2" role="presentation">
            <p className="text-sm font-medium">{username}</p>
            <p className="text-xs text-muted">administrator panelu</p>
          </div>
          <div className="my-1 h-px bg-line" role="separator" />
          <button role="menuitem" type="button" onClick={() => choose(onSettings)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm hover:bg-sunken focus-visible:bg-sunken md:min-h-10">
            <Settings className="h-4 w-4 text-muted" aria-hidden="true" /> Ustawienia
          </button>
          <button role="menuitem" type="button" onClick={() => choose(onLogout)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm hover:bg-sunken focus-visible:bg-sunken md:min-h-10">
            <LogOut className="h-4 w-4 text-muted" aria-hidden="true" /> Wyloguj się
          </button>
        </div>
      )}
    </div>
  );
};

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onSelectTab,
  liveCount,
  channelCount,
  workerStatus,
  lastChecked,
  intervalSeconds,
  onRefresh,
  isRefreshing,
  username,
  onLogout,
}) => (
  <header className="sticky top-0 z-30 bg-canvas/85 backdrop-blur-md supports-[backdrop-filter]:bg-canvas/75">
    <div className="mx-auto grid h-16 max-w-[1240px] grid-cols-[1fr_auto] items-center gap-3 px-4 md:h-[72px] md:px-8 lg:grid-cols-[1fr_auto_1fr]">
      <a href="#/pulpit" onClick={(e) => { e.preventDefault(); onSelectTab('dashboard'); }} className="justify-self-start rounded-xl" aria-label="Live Notifier, pulpit">
        <Logo />
      </a>

      <nav aria-label="Główna nawigacja" className="hidden rounded-full bg-stage/70 p-1 lg:flex">
        {TABS.map((t) => {
          const active = t.id === currentTab;
          const count = t.id === 'channels' ? channelCount : null;
          return (
            <a
              key={t.id}
              href={`#/${t.slug}`}
              onClick={(e) => { e.preventDefault(); onSelectTab(t.id); }}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition ${
                active ? 'bg-surface text-ink shadow-lift' : 'text-muted hover:text-ink'
              }`}
            >
              {t.label}
              {t.id === 'channels' && liveCount > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-live px-1.5 text-[11px] font-semibold text-ink">
                  <span className="sr-only">, na żywo: </span>
                  {liveCount}
                </span>
              ) : count !== null ? (
                <span className="num text-xs text-muted">{count}</span>
              ) : null}
            </a>
          );
        })}
      </nav>

      <div className="flex items-center justify-self-end gap-1.5 md:gap-2">
        <MonitorPulse workerStatus={workerStatus} lastChecked={lastChecked} intervalSeconds={intervalSeconds} />
        <button onClick={onRefresh} disabled={isRefreshing} className="icon-btn" title="Odśwież dane" aria-label="Odśwież dane">
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
        <AccountMenu username={username} onLogout={onLogout} onSettings={() => onSelectTab('settings')} />
      </div>
    </div>
  </header>
);
