import React, { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header, Logo } from './components/Header';
import { DashboardPage } from './pages/DashboardPage';
import { ChannelsPage } from './pages/ChannelsPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';
import { LoginPage } from './pages/LoginPage';
import { Spinner } from './components/ui';
import { api } from './api/client';
import { Channel, DashboardOverview, User } from './types';
import { TABS, Tab } from './lib/status';

/** Konfiguracja potrzebna pulpitowi (interwał i to, czy Telegram jest ustawiony); czytana z /settings. */
export interface MonitorConfig {
  intervalSeconds: number | null;
  telegramConfigured: boolean | null;
}

const tabFromHash = (): Tab => TABS.find((t) => window.location.hash === `#/${t.slug}`)?.id ?? 'dashboard';

export const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [currentTab, setCurrentTab] = useState<Tab>(tabFromHash);

  const [dashboardData, setDashboardData] = useState<DashboardOverview | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [config, setConfig] = useState<MonitorConfig>({ intervalSeconds: null, telegramConfigured: null });
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Adres karty w hashu: odświeżenie i przycisk „wstecz” zostają na tej samej stronie.
  const selectTab = useCallback((tab: Tab) => {
    const slug = TABS.find((t) => t.id === tab)?.slug ?? 'pulpit';
    if (window.location.hash !== `#/${slug}`) window.location.hash = `/${slug}`;
    setCurrentTab(tab);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onHash = () => setCurrentTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const checkAuth = useCallback(async () => {
    setIsAuthChecking(true);
    try {
      setCurrentUser(await api.getMe());
    } catch {
      setCurrentUser(null);
    } finally {
      setIsAuthChecking(false);
    }
  }, []);

  const loadConfig = useCallback(async () => {
    try {
      const { settings } = await api.getSettings();
      const get = (k: string) => settings.find((s) => s.key === k)?.value ?? '';
      const interval = parseInt(get('check_interval_seconds'), 10);
      setConfig({
        intervalSeconds: Number.isFinite(interval) && interval > 0 ? interval : null,
        telegramConfigured: Boolean(get('telegram_bot_token') && get('telegram_chat_id')),
      });
    } catch {
      // bez konfiguracji pulpit pokaże „—”
    }
  }, []);

  const loadData = useCallback(async () => {
    if (!currentUser) return;
    setIsRefreshing(true);
    try {
      const [dash, chList] = await Promise.all([api.getDashboard(), api.getChannels()]);
      setDashboardData(dash);
      setChannels(chList);
    } catch (err) {
      console.error('Error fetching application state:', err);
    } finally {
      setIsRefreshing(false);
    }
  }, [currentUser]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (!currentUser) return;
    loadData();
    loadConfig();
    const timer = setInterval(loadData, 30000);
    return () => clearInterval(timer);
  }, [currentUser, loadData, loadConfig]);

  useEffect(() => {
    const handleUnauthorized = () => setCurrentUser(null);
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    } finally {
      setCurrentUser(null);
    }
  };

  if (isAuthChecking) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4" role="status">
        <Logo />
        <p className="flex items-center gap-2 text-sm text-muted">
          <Spinner /> Wczytuję panel…
        </p>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginPage onLoginSuccess={checkAuth} />;
  }

  const activeLiveCount = dashboardData?.stats.active_live_count ?? channels.filter((c) => c.is_live).length;
  const workerStatus = dashboardData?.stats.worker_status ?? 'idle';
  const lastChecked = dashboardData?.stats.last_checked_at ?? null;

  const content = (() => {
    switch (currentTab) {
      case 'channels':
        return <ChannelsPage channels={channels} onReload={loadData} />;
      case 'history':
        return <HistoryPage />;
      case 'settings':
        return <SettingsPage onSaved={loadConfig} />;
      default:
        return <DashboardPage data={dashboardData} channels={channels} onNavigate={(t) => selectTab(t as Tab)} config={config} />;
    }
  })();

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Przejdź do treści
      </a>
      <Header
        currentTab={currentTab}
        onSelectTab={selectTab}
        liveCount={activeLiveCount}
        channelCount={channels.length}
        workerStatus={workerStatus}
        lastChecked={lastChecked}
        intervalSeconds={config.intervalSeconds}
        onRefresh={loadData}
        isRefreshing={isRefreshing}
        username={currentUser.username}
        onLogout={handleLogout}
      />
      <main id="main" tabIndex={-1} className="mx-auto max-w-[1240px] px-4 pb-28 pt-4 outline-none md:px-8 md:pt-6 lg:pb-16">
        <div key={currentTab} className="page-enter">
          {content}
        </div>
      </main>
      <Sidebar currentTab={currentTab} onSelectTab={selectTab} liveCount={activeLiveCount} />
    </div>
  );
};
