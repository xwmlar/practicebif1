import { useState } from 'react';
import { api } from '../../api.js';
import { getLevelInfo } from '../../utils/gamification.js';
import { cn } from '../../utils/cn.js';
import { Sidebar, useSidebarCollapsed, TRAINEE_NAV, ADMIN_NAV } from '../../components/Sidebar.jsx';
import { TraineeApp } from '../trainee/TraineeApp.jsx';
import { AdminPanel } from '../admin/AdminPanel.jsx';

export function Layout({ user, setUser, children, view, onNavigate, navItems }) {
  const level = user.role === 'trainee' ? getLevelInfo(user.expTotal) : { theme: 'level-1' };
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useSidebarCollapsed();

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' });
    setUser(null);
  }

  return (
    <div className={cn('app-shell', `theme-${level.theme}`, collapsed && 'sidebar-collapsed')}>
      <Sidebar
        user={user}
        navItems={navItems}
        activeView={view}
        onNavigate={key => { onNavigate(key); setSidebarOpen(false); }}
        onLogout={logout}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(v => !v)}
        mobileOpen={sidebarOpen}
        onMobileClose={() => setSidebarOpen(false)}
      />
      <button type="button" className="sidebar-toggle" onClick={() => setSidebarOpen(v => !v)} aria-label="Меню">
        <span /><span /><span />
      </button>
      <div className="main-wrap">{children}</div>
    </div>
  );
}

export function AppLayout({ user, setUser, view, setView }) {
  const navItems = user.role === 'admin' ? ADMIN_NAV : TRAINEE_NAV;
  return (
    <Layout user={user} setUser={setUser} view={view} onNavigate={setView} navItems={navItems}>
      {user.role === 'admin'
        ? <AdminPanel user={user} tab={view} />
        : <TraineeApp currentUser={user} setUser={setUser} view={view} />}
    </Layout>
  );
}
