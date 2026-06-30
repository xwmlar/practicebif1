import React, { useEffect, useState } from 'react';
import {
  Award, BarChart3, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList,
  Database, LayoutDashboard, LogOut, Sparkles, Trophy, UserRound, UsersRound
} from 'lucide-react';
import { MAX_EXP, getLevelInfo } from '../api.js';
import { Tooltip } from './ui/Tooltip.jsx';
import { cn } from '../utils/cn.js';
import { initials } from '../utils/initials.js';

const STORAGE_KEY = 'pq-sidebar-collapsed';

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEY) === 'true'; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, String(collapsed)); } catch { /* ignore */ }
  }, [collapsed]);
  return [collapsed, setCollapsed];
}

function NavItem({ item, active, collapsed, onClick }) {
  const button = (
    <button
      type="button"
      className={cn('sidebar-item', active && 'active')}
      onClick={() => onClick(item.key)}
      aria-current={active ? 'page' : undefined}
    >
      <span className="item-icon">{item.icon}</span>
      <span className="item-label">{item.label}</span>
    </button>
  );
  return collapsed ? <Tooltip content={item.label}>{button}</Tooltip> : button;
}

export function Sidebar({
  user, navItems, activeView, onNavigate, onLogout,
  collapsed, onToggleCollapse, mobileOpen, onMobileClose
}) {
  const level = user.role === 'trainee' ? getLevelInfo(user.expTotal) : { name: 'Администратор' };

  return (
    <>
      <aside className={cn('sidebar', collapsed && 'sidebar-collapsed', mobileOpen && 'sidebar-open')}>
        <div className="sidebar-brand">
          <div className="brand-logo" title="Школа 21"><Sparkles size={20} /></div>
          <div className="sidebar-brand-text">
            <strong>Школа 21</strong>
            <span>{user.role === 'trainee' ? level.name : 'Администратор'}</span>
          </div>
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Развернуть меню' : 'Свернуть меню'}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Основная навигация">
          <p className="sidebar-label">Меню</p>
          {navItems.map(item => (
            <NavItem
              key={item.key}
              item={item}
              active={activeView === item.key}
              collapsed={collapsed}
              onClick={onNavigate}
            />
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user" title={user.fullName}>
            <div className="sidebar-avatar">{initials(user.fullName)}</div>
            <div className="sidebar-user-info">
              <strong>{user.fullName}</strong>
              <span>{user.role === 'admin' ? 'Администратор' : `${user.expTotal}/${MAX_EXP} EXP`}</span>
            </div>
          </div>
          <button type="button" className="sidebar-logout" onClick={onLogout} title="Выйти">
            <LogOut size={17} />
            <span>Выйти</span>
          </button>
        </div>
      </aside>
      {mobileOpen ? <div className="sidebar-overlay" onClick={onMobileClose} aria-hidden="true" /> : null}
    </>
  );
}

export const TRAINEE_NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { key: 'quests', label: 'Мои квесты', icon: <ClipboardList size={18} /> },
  { key: 'achievements', label: 'Достижения', icon: <Award size={18} /> },
  { key: 'rating', label: 'Рейтинг', icon: <BarChart3 size={18} /> },
  { key: 'profile', label: 'Профиль', icon: <UserRound size={18} /> }
];

export const ADMIN_NAV = [
  { key: 'trainees', label: 'База и рейтинг', icon: <Database size={18} /> },
  { key: 'groups', label: 'Группы', icon: <UsersRound size={18} /> },
  { key: 'checklists', label: 'Чек-листы', icon: <ClipboardList size={18} /> },
  { key: 'assessment', label: 'Оценка', icon: <CheckCircle2 size={18} /> },
  { key: 'profile', label: 'Профиль', icon: <UserRound size={18} /> }
];
