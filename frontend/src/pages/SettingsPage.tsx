import React, { useEffect, useState } from 'react';
import { BellRing, Gauge, KeyRound, Save, Send } from 'lucide-react';
import { api } from '../api/client';
import { everyLabel } from '../lib/format';
import { Button, Note } from '../components/ui';
import { useToast } from '../components/feedback';

const SECTIONS = [
  { id: 'telegram', label: 'Telegram', icon: BellRing },
  { id: 'sprawdzanie', label: 'Sprawdzanie kanałów', icon: Gauge },
  { id: 'haslo', label: 'Hasło do panelu', icon: KeyRound },
];

const Row: React.FC<{ id: string; label: string; hint: React.ReactNode; children: React.ReactNode }> = ({ id, label, hint, children }) => (
  <div className="grid gap-3 px-5 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] md:gap-8 md:px-7">
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <span id={`${id}-hint`} className="hint">{hint}</span>
    </div>
    <div className="md:pt-0.5">{children}</div>
  </div>
);

const Group: React.FC<{ id: string; title: string; description: string; children: React.ReactNode; footer?: React.ReactNode }> = ({ id, title, description, children, footer }) => (
  <section id={id} aria-labelledby={`${id}-title`} className="panel scroll-mt-24 overflow-hidden">
    <div className="border-b border-line px-5 py-5 md:px-7">
      <h2 id={`${id}-title`} className="text-xl font-medium tracking-title">{title}</h2>
      <p className="mt-1 text-sm text-muted">{description}</p>
    </div>
    <div className="divide-y divide-line">{children}</div>
    {footer && <div className="flex flex-col gap-3 border-t border-line bg-sunken/60 px-5 py-4 sm:flex-row sm:items-center md:px-7">{footer}</div>}
  </section>
);

export const SettingsPage: React.FC<{ onSaved?: () => void }> = ({ onSaved }) => {
  const toast = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [intervalSec, setIntervalSec] = useState('120');

  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isChangingPw, setIsChangingPw] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ success: boolean; message: string } | null>(null);

  const [isSaving, setIsSaving] = useState(false);

  const fetchSettings = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await api.getSettings();
      res.settings.forEach((s) => {
        if (s.key === 'telegram_bot_token') setBotToken(s.value || '');
        if (s.key === 'telegram_chat_id') setChatId(s.value || '');
        if (s.key === 'youtube_api_key') setApiKey(s.value || '');
        if (s.key === 'check_interval_seconds') setIntervalSec(s.value || '120');
      });
    } catch (err: any) {
      setLoadError(err.message || 'Nie udało się wczytać ustawień.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const interval = parseInt(intervalSec, 10);
  const intervalInvalid = !Number.isFinite(interval) || interval < 30 || interval > 3600;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (intervalInvalid) return;
    setIsSaving(true);
    try {
      await api.updateSettings({
        telegram_bot_token: botToken,
        telegram_chat_id: chatId,
        youtube_api_key: apiKey,
        check_interval_seconds: interval || 120,
      });
      toast('Zapisano ustawienia.');
      fetchSettings();
      onSaved?.();
    } catch (err: any) {
      toast(`Nie udało się zapisać ustawień: ${err.message}`, 'err');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestTelegram = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await api.testTelegram(botToken, chatId);
      setTestResult({ success: res.success, message: res.message });
    } catch (err: any) {
      setTestResult({ success: false, message: err.message || 'Nie udało się wysłać wiadomości testowej.' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword || !newPassword) return;
    setIsChangingPw(true);
    setPasswordMsg(null);
    try {
      const res = await api.changePassword(oldPassword, newPassword);
      setPasswordMsg({ success: true, message: res.message });
      setOldPassword('');
      setNewPassword('');
    } catch (err: any) {
      setPasswordMsg({ success: false, message: err.message || 'Nie udało się zmienić hasła.' });
    } finally {
      setIsChangingPw(false);
    }
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="page-title">Ustawienia</h1>
        <p className="mt-3 max-w-lg text-muted">Dokąd wysyłać alerty, jak często sprawdzać kanały i jak chronić panel.</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Sekcje ustawień" className="hidden lg:block">
          <ul className="sticky top-28 space-y-1">
            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <li key={id}>
                <a href={`#${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="flex h-10 items-center gap-3 rounded-full px-4 text-sm text-muted transition hover:bg-surface hover:text-ink">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-6">
          {loadError && (
            <Note tone="err">
              {loadError} <button className="link" onClick={fetchSettings}>Spróbuj ponownie</button>
            </Note>
          )}

          {isLoading ? (
            <div className="panel space-y-4 p-7" aria-busy="true" aria-label="Wczytuję ustawienia">
              <span className="skeleton block h-5 w-40 rounded-full" />
              <span className="skeleton block h-11 w-full rounded-xl" />
              <span className="skeleton block h-11 w-full rounded-xl" />
            </div>
          ) : (
            <form onSubmit={handleSaveSettings} className="space-y-6" noValidate>
              <Group
                id="telegram"
                title="Telegram"
                description="Gdy kanał zacznie nadawać, bot wyśle wiadomość na ten czat."
                footer={
                  <>
                    <Button type="button" variant="secondary" onClick={handleTestTelegram} loading={isTesting} disabled={!botToken || !chatId} icon={<Send className="h-4 w-4" aria-hidden="true" />}>
                      {isTesting ? 'Wysyłam…' : 'Wyślij wiadomość testową'}
                    </Button>
                    {testResult ? (
                      <Note tone={testResult.success ? 'ok' : 'err'} className="flex-1">{testResult.message}</Note>
                    ) : (
                      <span className="text-[13px] text-muted">Test używa wartości z pól powyżej, także niezapisanych.</span>
                    )}
                  </>
                }
              >
                <Row id="bot-token" label="Token bota" hint={<>Od <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="link">@BotFather</a> po komendzie /newbot. Zapisany token pokazuję skrócony.</>}>
                  <input id="bot-token" type="text" autoComplete="off" spellCheck={false} value={botToken} onChange={(e) => setBotToken(e.target.value)} placeholder="7123456789:AAH7…" aria-describedby="bot-token-hint" className="field font-mono text-sm" />
                </Row>
                <Row id="chat-id" label="Identyfikator czatu" hint={<>Twój numer albo numer grupy (zaczyna się od -100). Podpowie go <a href="https://t.me/userinfobot" target="_blank" rel="noreferrer" className="link">@userinfobot</a>.</>}>
                  <input id="chat-id" type="text" inputMode="numeric" autoComplete="off" spellCheck={false} value={chatId} onChange={(e) => setChatId(e.target.value)} placeholder="123456789" aria-describedby="chat-id-hint" className="field font-mono text-sm" />
                </Row>
              </Group>

              <Group id="sprawdzanie" title="Sprawdzanie kanałów" description="Im krócej, tym szybciej dowiesz się o transmisji.">
                <Row id="interval" label="Interwał" hint="Od 30 do 3600 sekund. Zwykle wystarczy 60–180.">
                  <div className="flex items-center gap-3">
                    <div className="relative w-36">
                      <input
                        id="interval"
                        type="number"
                        min={30}
                        max={3600}
                        inputMode="numeric"
                        value={intervalSec}
                        onChange={(e) => setIntervalSec(e.target.value)}
                        aria-invalid={intervalInvalid || undefined}
                        aria-describedby="interval-hint interval-state"
                        className="field pr-9 font-mono"
                      />
                      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-muted">s</span>
                    </div>
                    <span id="interval-state" className={`text-sm ${intervalInvalid ? 'text-err-ink' : 'text-muted'}`}>
                      {intervalInvalid ? 'Podaj liczbę od 30 do 3600.' : `Sprawdzam ${everyLabel(interval)}.`}
                    </span>
                  </div>
                </Row>
                <Row id="api-key" label="Klucz YouTube Data API" hint="Opcjonalny. Z kluczem potwierdzam transmisje przez oficjalne API Google; jedno sprawdzenie to 1 jednostka limitu.">
                  <input id="api-key" type="text" autoComplete="off" spellCheck={false} value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="AIzaSy…" aria-describedby="api-key-hint" className="field font-mono text-sm" />
                </Row>
              </Group>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button type="submit" variant="primary" loading={isSaving} disabled={intervalInvalid} icon={<Save className="h-4 w-4" aria-hidden="true" />}>
                  {isSaving ? 'Zapisuję…' : 'Zapisz ustawienia'}
                </Button>
                <span className="text-[13px] text-muted">Zapisuje Telegram i sprawdzanie kanałów. Hasło zmienia się osobno.</span>
              </div>
            </form>
          )}

          <form onSubmit={handleChangePassword}>
            <Group
              id="haslo"
              title="Hasło do panelu"
              description="Po zmianie zaloguj się nowym hasłem na innych urządzeniach."
              footer={
                <>
                  <Button type="submit" variant="secondary" loading={isChangingPw} disabled={!oldPassword || newPassword.length < 6} icon={<KeyRound className="h-4 w-4" aria-hidden="true" />}>
                    Zmień hasło
                  </Button>
                  {passwordMsg && <Note tone={passwordMsg.success ? 'ok' : 'err'} className="flex-1">{passwordMsg.message}</Note>}
                </>
              }
            >
              <Row id="old-pw" label="Obecne hasło" hint="Potwierdza, że to Ty.">
                <input id="old-pw" type="password" autoComplete="current-password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} required aria-describedby="old-pw-hint" className="field" />
              </Row>
              <Row id="new-pw" label="Nowe hasło" hint="Co najmniej 6 znaków.">
                <input id="new-pw" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} aria-describedby="new-pw-hint" className="field" />
              </Row>
            </Group>
          </form>
        </div>
      </div>
    </div>
  );
};
