import React, { useState } from 'react';
import { api } from '../api/client';
import { Logo } from '../components/Header';
import { Button, Note } from '../components/ui';

interface LoginPageProps {
  onLoginSuccess: (username: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.login(username, password);
      onLoginSuccess(res.username);
    } catch (err: any) {
      setErrorMessage(err.message || 'Nie udało się zalogować. Sprawdź login i hasło.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col px-5 pb-8 pt-6 md:px-10 md:pt-8">
      <Logo />
      <main className="page-enter mx-auto grid w-full max-w-[1080px] flex-1 items-center gap-10 py-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,420px)] md:gap-16">
        <div>
          <p className="inline-flex items-center gap-2 text-sm font-medium text-muted">
            <span className="signal h-2 w-2 rounded-full bg-live" aria-hidden="true" />
            YouTube → Telegram
          </p>
          <h1 className="mt-4 text-[44px] font-medium leading-[0.95] tracking-display md:text-[72px]">
            Dam znać,<br />gdy zaczną<br />nadawać.
          </h1>
          <p className="mt-5 max-w-sm text-muted">
            Prywatny panel, który pilnuje wybranych kanałów YouTube i wysyła alert na Telegram w chwili startu transmisji.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="panel p-6 md:p-8" aria-labelledby="login-title" noValidate>
          <h2 id="login-title" className="text-2xl font-medium tracking-title">Zaloguj się</h2>
          <p className="mt-1 text-sm text-muted">Panel ma jedno konto administratora.</p>

          <div className="mt-6 space-y-4">
            {errorMessage && <Note tone="err">{errorMessage}</Note>}
            <div>
              <label htmlFor="login-user" className="label">Użytkownik</label>
              <input id="login-user" type="text" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required className="field mt-1.5" />
            </div>
            <div>
              <label htmlFor="login-pass" className="label">Hasło</label>
              <input
                id="login-pass"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoFocus
                aria-invalid={errorMessage ? true : undefined}
                className="field mt-1.5"
              />
            </div>
          </div>

          <Button type="submit" variant="primary" loading={isLoading} disabled={!username || !password} className="mt-6 w-full">
            {isLoading ? 'Loguję…' : 'Zaloguj się'}
          </Button>
        </form>
      </main>
      <p className="text-center text-xs text-muted md:text-left">Live Notifier · panel prywatny</p>
    </div>
  );
};
