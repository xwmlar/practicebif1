import { useEffect, useState } from 'react';
import { api } from './api.js';
import { LoginPage } from './features/auth/LoginPage.jsx';
import { AppLayout } from './features/layout/AppLayout.jsx';
import { Spinner } from './components/ui/index.js';
import { ToastProvider } from './hooks/useToast.jsx';

export function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('dashboard');

  useEffect(() => {
    api('/api/me')
      .then(data => {
        setUser(data.user);
        setView(data.user.role === 'admin' ? 'trainees' : 'dashboard');
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner label="Загрузка…" className="page-spinner fullscreen" />;

  return (
    <ToastProvider>
      {!user ? (
        <LoginPage onLogin={u => { setUser(u); setView(u.role === 'admin' ? 'trainees' : 'dashboard'); }} />
      ) : (
        <AppLayout user={user} setUser={setUser} view={view} setView={setView} />
      )}
    </ToastProvider>
  );
}
