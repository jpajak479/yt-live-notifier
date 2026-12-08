import { LayoutDashboard, History, Settings, Tv } from 'lucide-react';
import type { Tone } from '../components/ui';

export type Tab = 'dashboard' | 'channels' | 'history' | 'settings';

export const TABS: { id: Tab; label: string; slug: string; icon: typeof Tv }[] = [
  { id: 'dashboard', label: 'Pulpit', slug: 'pulpit', icon: LayoutDashboard },
  { id: 'channels', label: 'Kanały', slug: 'kanaly', icon: Tv },
  { id: 'history', label: 'Historia', slug: 'historia', icon: History },
  { id: 'settings', label: 'Ustawienia', slug: 'ustawienia', icon: Settings },
];

/** Stan workera z `/api/dashboard` jako tekst i ton (kolor + symbol). */
export const WORKER: Record<string, { tone: Tone; short: string; long: string }> = {
  healthy: { tone: 'ok', short: 'Monitoring działa', long: 'Worker pracuje i sprawdza kanały zgodnie z interwałem.' },
  running: { tone: 'busy', short: 'Sprawdzam kanały', long: 'Trwa cykl sprawdzania kanałów.' },
  warning: { tone: 'warn', short: 'Worker się spóźnia', long: 'Od ostatniego cyklu minęło ponad 10 minut.' },
  error: { tone: 'err', short: 'Worker nie działa', long: 'Ostatni cykl zakończył się błędem.' },
  idle: { tone: 'idle', short: 'Worker czeka', long: 'Worker jeszcze nie wykonał żadnego cyklu.' },
};

export const workerInfo = (status: string) =>
  WORKER[status] ?? { tone: 'idle' as Tone, short: `Worker: ${status}`, long: '' };
