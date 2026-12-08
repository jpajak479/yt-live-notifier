const LOCALE = 'pl-PL';

const parse = (s: string | null | undefined): Date | null => {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

export const fmtDateTime = (s: string | null | undefined): string => {
  const d = parse(s);
  if (!d) return s ? s : '—';
  return d.toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

export const fmtTime = (s: string | null | undefined): string => {
  const d = parse(s);
  if (!d) return s ? s : '—';
  return d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

export const fmtClock = (s: string | null | undefined): string => {
  const d = parse(s);
  if (!d) return '—';
  return d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
};

/** Polska odmiana liczebnika: 1 kanał, 2 kanały, 5 kanałów. */
export const plural = (n: number, one: string, few: string, many: string): string => {
  if (n === 1) return one;
  const d = n % 10;
  const t = n % 100;
  return d >= 2 && d <= 4 && (t < 10 || t >= 20) ? few : many;
};

export const ago = (s: string | null | undefined, now = Date.now()): string => {
  const d = parse(s);
  if (!d) return s ? s : 'nigdy';
  const sec = Math.max(0, Math.round((now - d.getTime()) / 1000));
  if (sec < 45) return 'przed chwilą';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min temu`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} godz. temu`;
  const days = Math.round(h / 24);
  return days === 1 ? 'wczoraj' : `${days} ${plural(days, 'dzień', 'dni', 'dni')} temu`;
};

export const secondsSince = (s: string | null | undefined, now = Date.now()): number | null => {
  const d = parse(s);
  return d ? Math.max(0, Math.round((now - d.getTime()) / 1000)) : null;
};

export const shortAgo = (sec: number | null): string => {
  if (sec === null) return '—';
  if (sec < 60) return `${sec} s`;
  if (sec < 3600) return `${Math.floor(sec / 60)} min`;
  return `${Math.floor(sec / 3600)} godz.`;
};

export const duration = (from: string | null | undefined, to: string | null | undefined): string | null => {
  const a = parse(from);
  const b = parse(to);
  if (!a || !b) return null;
  const min = Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} godz. ${m} min` : `${h} godz.`;
};

export const delaySeconds = (from: string | null | undefined, to: string | null | undefined): number | null => {
  const a = parse(from);
  const b = parse(to);
  return a && b ? Math.max(0, Math.round((b.getTime() - a.getTime()) / 1000)) : null;
};

export const everyLabel = (sec: number): string =>
  sec % 60 === 0 ? `co ${sec / 60} min` : `co ${sec} s`;

const dayKeyOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export const dayKey = (s: string | null | undefined): string => {
  const d = parse(s);
  return d ? dayKeyOf(d) : 'brak';
};

export const dayLabel = (s: string | null | undefined): string => {
  const d = parse(s);
  if (!d) return 'Bez daty';
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (dayKeyOf(d) === dayKeyOf(today)) return 'Dziś';
  if (dayKeyOf(d) === dayKeyOf(yesterday)) return 'Wczoraj';
  const label = d.toLocaleDateString(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

/** Krótka etykieta dnia do wąskiej kolumny: „Dziś”, „Wczoraj”, „6 gru”. */
export const dayShort = (s: string | null | undefined): string => {
  const full = dayLabel(s);
  if (full === 'Dziś' || full === 'Wczoraj' || full === 'Bez daty') return full;
  const d = new Date(s as string);
  return d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
};
