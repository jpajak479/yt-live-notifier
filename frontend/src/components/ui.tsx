import React, { useState } from 'react';
import { Check, CircleDashed, Loader2, Pause, Play, TriangleAlert, X } from 'lucide-react';

export type Tone = 'live' | 'ok' | 'warn' | 'err' | 'idle' | 'off' | 'busy';

const TONE: Record<Tone, string> = {
  live: 'bg-live-tint text-live-ink',
  ok: 'bg-ok-tint text-ok-ink',
  warn: 'bg-warn-tint text-warn-ink',
  err: 'bg-err-tint text-err-ink',
  idle: 'bg-idle-tint text-muted',
  off: 'bg-idle-tint text-muted',
  busy: 'bg-idle-tint text-ink',
};

/** Symbol statusu: każdy stan ma inny kształt, więc kolor nie jest jedyną informacją. */
export const StatusMark: React.FC<{ tone: Tone; className?: string }> = ({ tone, className = '' }) => {
  const icon = `h-3.5 w-3.5 shrink-0 ${className}`;
  switch (tone) {
    case 'live':
      return <span className={`signal inline-block h-2 w-2 shrink-0 rounded-full bg-live ${className}`} aria-hidden="true" />;
    case 'ok':
      return <Check className={icon} strokeWidth={2.5} aria-hidden="true" />;
    case 'warn':
      return <TriangleAlert className={icon} strokeWidth={2.25} aria-hidden="true" />;
    case 'err':
      return <X className={icon} strokeWidth={2.75} aria-hidden="true" />;
    case 'off':
      return <Pause className={icon} strokeWidth={2.5} aria-hidden="true" />;
    case 'busy':
      return <Loader2 className={`${icon} animate-spin`} strokeWidth={2.5} aria-hidden="true" />;
    default:
      return <CircleDashed className={icon} strokeWidth={2.25} aria-hidden="true" />;
  }
};

export const StatusPill: React.FC<{ tone: Tone; children: React.ReactNode; title?: string; className?: string }> = ({
  tone,
  children,
  title,
  className = '',
}) => (
  <span
    title={title}
    className={`inline-flex h-6 max-w-full items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium ${TONE[tone]} ${className}`}
  >
    <StatusMark tone={tone} />
    <span className="truncate">{children}</span>
  </span>
);

export const Spinner: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <Loader2 className={`${className} animate-spin`} aria-hidden="true" />
);

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'sm';
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  ...rest
}) => (
  <button
    {...rest}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    className={`btn btn-${variant} ${size === 'sm' ? 'btn-sm' : ''} ${className}`}
  >
    {loading ? <Spinner /> : icon}
    {children}
  </button>
);

export const Switch: React.FC<{
  checked: boolean;
  onChange: () => void;
  label: string;
  showLabel?: boolean;
  busy?: boolean;
}> = ({ checked, onChange, label, showLabel = false, busy = false }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={showLabel ? undefined : label}
    disabled={busy}
    onClick={onChange}
    className="group inline-flex min-h-11 items-center gap-2.5 rounded-full pr-1 text-sm text-ink disabled:opacity-60 md:min-h-9"
  >
    <span
      className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-ink' : 'bg-[#c9ccd6] group-hover:bg-[#b8bcc8]'
      }`}
    >
      <span
        className={`absolute left-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4' : ''
        }`}
      >
        {busy ? <Spinner className="h-3 w-3 text-muted" /> : checked ? <Check className="h-3 w-3 text-ink" strokeWidth={3} aria-hidden="true" /> : null}
      </span>
    </span>
    {showLabel && <span>{label}</span>}
  </button>
);

export const Avatar: React.FC<{ src?: string | null; name: string; size?: number; live?: boolean }> = ({ src, name, size = 40, live = false }) => {
  const [broken, setBroken] = useState(false);
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      {src && !broken ? (
        <img src={src} alt="" onError={() => setBroken(true)} className="h-full w-full rounded-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center rounded-full bg-ink/[.07] text-sm font-medium text-muted">
          {name.trim().charAt(0).toUpperCase() || '?'}
        </span>
      )}
      {live && (
        <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-surface bg-live" aria-hidden="true" />
      )}
    </span>
  );
};

/** Miniatura 16:9 z zastępczym tłem, gdy obrazka nie ma albo się nie wczyta. */
export const Thumb: React.FC<{ src?: string | null; className?: string; live?: boolean; dimmed?: boolean }> = ({
  src,
  className = 'w-28',
  live = false,
  dimmed = false,
}) => {
  const [broken, setBroken] = useState(false);
  return (
    <span className={`relative block aspect-video shrink-0 overflow-hidden rounded-xl bg-stage ${className}`}>
      {src && !broken ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setBroken(true)}
          className={`h-full w-full object-cover ${dimmed ? 'opacity-80 grayscale-[35%]' : ''}`}
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-muted">
          <Play className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      {live && (
        <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-live px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ink">
          <span className="h-1.5 w-1.5 rounded-full bg-ink" aria-hidden="true" />
          Na żywo
        </span>
      )}
    </span>
  );
};

export const Note: React.FC<{ tone: 'ok' | 'err' | 'warn'; children: React.ReactNode; className?: string; role?: 'alert' | 'status' }> = ({
  tone,
  children,
  className = '',
  role,
}) => (
  <div
    role={role ?? (tone === 'err' ? 'alert' : 'status')}
    className={`flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-sm ${TONE[tone]} ${className}`}
  >
    <span className="mt-[3px]">
      <StatusMark tone={tone} />
    </span>
    <span className="min-w-0 break-words">{children}</span>
  </div>
);

export const EmptyState: React.FC<{ title: string; children?: React.ReactNode; action?: React.ReactNode }> = ({ title, children, action }) => (
  <div className="flex flex-col items-start gap-2 px-5 py-10 md:px-8">
    <p className="text-base font-medium text-ink">{title}</p>
    {children && <p className="max-w-md text-sm text-muted">{children}</p>}
    {action && <div className="mt-2">{action}</div>}
  </div>
);

export const SkeletonRows: React.FC<{ rows?: number; thumb?: boolean }> = ({ rows = 3, thumb = true }) => (
  <div aria-hidden="true">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-4 border-b border-line px-5 py-4 last:border-0 md:px-6">
        {thumb && <span className="skeleton block aspect-video w-24 shrink-0 rounded-xl md:w-32" />}
        <span className="flex-1 space-y-2">
          <span className="skeleton block h-3.5 w-2/3 rounded-full" />
          <span className="skeleton block h-3 w-1/3 rounded-full" />
        </span>
      </div>
    ))}
  </div>
);

/** Przełącznik filtrów w kształcie kapsuły (jak główna nawigacja). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-stage/70 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition md:h-8 ${
              active ? 'bg-surface text-ink shadow-lift' : 'text-muted hover:text-ink'
            }`}
          >
            {o.label}
            {o.count !== undefined && <span className={`num text-xs ${active ? 'text-muted' : 'text-muted'}`}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
