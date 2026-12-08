import React from 'react';
import { TABS, Tab } from '../lib/status';

/** Dolny pasek nawigacji na telefonie i tablecie (poniżej 1024 px). */
export const Sidebar: React.FC<{ currentTab: Tab; onSelectTab: (tab: Tab) => void; liveCount: number }> = ({
  currentTab,
  onSelectTab,
  liveCount,
}) => (
  <nav aria-label="Główna nawigacja" className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden">
    <div className="mx-auto grid max-w-lg grid-cols-4">
      {TABS.map((t) => {
        const Icon = t.icon;
        const active = t.id === currentTab;
        return (
          <a
            key={t.id}
            href={`#/${t.slug}`}
            onClick={(e) => { e.preventDefault(); onSelectTab(t.id); }}
            aria-current={active ? 'page' : undefined}
            className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${active ? 'text-ink' : 'text-muted'}`}
          >
            <span className={`relative flex h-7 w-12 items-center justify-center rounded-full transition ${active ? 'bg-stage' : ''}`}>
              <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
              {t.id === 'channels' && liveCount > 0 && (
                <span className="absolute -right-0.5 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full border-2 border-surface bg-live px-1 text-[10px] font-semibold text-ink">
                  {liveCount}
                  <span className="sr-only"> na żywo</span>
                </span>
              )}
            </span>
            {t.label}
          </a>
        );
      })}
    </div>
  </nav>
);
