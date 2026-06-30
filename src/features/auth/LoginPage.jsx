import { useCallback, useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api } from '../../api.js';

function ErrorBox({ error }) {
  if (!error) return null;
  return <div className="alert error">{error.message || String(error)}</div>;
}

export function LoginPage({ onLogin }) {
  const [session, setSession] = useState(null);
  const [state, setState] = useState('idle');
  const [error, setError] = useState(null);

  const start = useCallback(async () => {
    setError(null);
    setState('loading');
    try {
      const data = await api('/api/auth/start', { method: 'POST', body: {} });
      setSession(data);
      setState('pending');
    } catch (e) {
      setError(e);
      setState('idle');
    }
  }, []);

  useEffect(() => { start(); }, [start]);

  useEffect(() => {
    if (!session?.sessionId || state !== 'pending') return undefined;
    const id = setInterval(async () => {
      try {
        const data = await api(`/api/auth/poll/${session.sessionId}`);
        if (data.status === 'authorized') {
          clearInterval(id);
          onLogin(data.user);
        }
        if (data.status === 'expired') {
          clearInterval(id);
          setState('expired');
        }
      } catch (e) {
        if (e.status === 410) setState('expired');
        if (e.status !== 409) setError(e);
      }
    }, 3000);
    return () => clearInterval(id);
  }, [session, state, onLogin]);

  return (
    <main className="login-screen">
      <section className="login-card glass">
        <div className="login-badge">GAME LOGIN</div>
        <div className="login-icon"><KeyRound size={38} /></div>
        <h1>Вход в Practice Quest</h1>
        <p>Отправьте код боту в Telegram — сайт сам определит роль по Telegram ID.</p>
        <div className="login-code" aria-label="Код входа">{session?.code || '••••••'}</div>
        <div className="bot-actions">
          {session?.telegramLink ? (
            <a className="btn primary" href={session.telegramLink} target="_blank" rel="noreferrer">Открыть @{session.botUsername}</a>
          ) : (
            <div className="alert warning">Укажите TELEGRAM_BOT_TOKEN и TELEGRAM_BOT_USERNAME в .env</div>
          )}
          <button type="button" className="btn ghost" onClick={start}>{state === 'expired' ? 'Получить новый код' : 'Обновить код'}</button>
        </div>
        <div className="login-hints">
          <div><strong>1</strong><span>Откройте Telegram-бота</span></div>
          <div><strong>2</strong><span>Отправьте код</span></div>
          <div><strong>3</strong><span>Вернитесь на сайт</span></div>
        </div>
        <p className="mini">{state === 'pending' ? 'Ожидаем подтверждения…' : state === 'loading' ? 'Создаём код…' : 'Код действует 10 минут'}</p>
        <ErrorBox error={error} />
      </section>
    </main>
  );
}
