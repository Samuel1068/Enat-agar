import React from 'react';
import { ArrowLeft, Baby, LogOut, RefreshCw, Settings } from 'lucide-react';
import type { User } from '../../types';
import { cn } from '../../lib/utils';
import { Avatar, StaffThemeProvider, THEMES, ToastProvider } from './ui';

export interface StaffTab<T extends string> {
  id: T;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface StaffShellProps<T extends string> {
  role: 'admin' | 'clinician';
  user: User;
  tabs: StaffTab<T>[];
  active: T | 'settings';
  onNavigate: (id: T | 'settings') => void;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  onLogout: () => void;
  children: React.ReactNode;
}

const ROLE_LABEL = { admin: 'ሲስተም አስተዳዳሪ', clinician: 'የጤና ባለሙያ' } as const;
const ROLE_LABEL_EN = { admin: 'System Admin', clinician: 'Clinician' } as const;

/**
 * Layout for staff roles, deliberately unlike the patient app:
 * - desktop: dark sidebar with sections, settings and the signed-in user;
 * - phone: dark top bar (title, settings, sign out) and a bottom tab bar
 *   holding only this role's sections.
 */
export function StaffShell<T extends string>({
  role, user, tabs, active, onNavigate, title, subtitle, actions, onRefresh, refreshing, onLogout, children
}: StaffShellProps<T>) {
  const theme = THEMES[role];
  const inSettings = active === 'settings';

  const sideItem = (id: T | 'settings', label: string, Icon: React.ComponentType<{ className?: string }>, badge?: number) => {
    const isActive = active === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => onNavigate(id)}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all',
          isActive ? theme.solid : 'text-slate-300 hover:bg-white/10 hover:text-white'
        )}
      >
        <Icon className="w-[18px] h-[18px] shrink-0" />
        <span className="truncate">{label}</span>
        {badge !== undefined && badge > 0 && (
          <span className={cn(
            'ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center tabular-nums',
            isActive ? 'bg-white/25 text-white' : 'bg-white/10 text-slate-200'
          )}>
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
        <div data-portal={role} className="min-h-screen bg-slate-100 text-slate-900 md:pl-64">
          {/* ── Desktop sidebar ── */}
          <aside className="hidden md:flex fixed inset-y-0 left-0 w-64 bg-slate-900 flex-col z-30 print:hidden">
            <div className="px-5 py-5 flex items-center gap-3 border-b border-white/10">
              <span className={cn('w-10 h-10 rounded-xl flex items-center justify-center', theme.solid)}>
                <Baby className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="font-extrabold text-white leading-tight">እናት አጋር</p>
                <p className="text-[11px] text-slate-400">{ROLE_LABEL_EN[role]} · {ROLE_LABEL[role]}</p>
              </div>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Sections">
              {tabs.map(t => sideItem(t.id, t.label, t.icon, t.badge))}
            </nav>
            <div className="p-3 border-t border-white/10 space-y-1">
              {sideItem('settings', 'ቅንብሮች (Settings)', Settings)}
              <div className="flex items-center gap-3 px-3 py-2.5 mt-1 rounded-xl bg-white/5">
                <Avatar name={user.name} className="w-9 h-9 bg-white/10 text-white" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">{user.name}</p>
                  <p className="text-[11px] text-slate-400 truncate">{user.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  title="ውጣ (Sign out)"
                  aria-label="Sign out"
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </aside>

          {/* ── Top bar (phone: app bar; desktop: page header) ── */}
          <header className="sticky top-0 z-20 bg-slate-900 md:bg-white/90 md:backdrop-blur md:border-b md:border-slate-200 print:static print:bg-white">
            <div className="flex items-center gap-2 px-3 sm:px-4 md:px-8 h-14 md:h-16 max-w-6xl">
              {inSettings ? (
                <button
                  type="button"
                  onClick={() => onNavigate(tabs[0].id)}
                  className="md:hidden p-2 -ml-1 rounded-xl text-white hover:bg-white/10"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              ) : (
                <span className={cn('md:hidden w-9 h-9 rounded-xl flex items-center justify-center shrink-0', theme.solid)}>
                  <Baby className="w-5 h-5" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="font-bold text-[15px] md:text-xl text-white md:text-slate-900 truncate leading-tight">{title}</h1>
                {subtitle && <p className="text-[11px] md:text-xs text-slate-400 md:text-slate-500 truncate">{subtitle}</p>}
              </div>
              <div className="hidden md:flex items-center gap-2 print:hidden">{actions}</div>
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  title="አድስ (Refresh)"
                  aria-label="Refresh"
                  className="p-2 rounded-xl text-slate-300 hover:bg-white/10 md:text-slate-500 md:hover:bg-slate-100 print:hidden"
                >
                  <RefreshCw className={cn('w-5 h-5', refreshing && 'animate-spin')} />
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                aria-label="Settings"
                className={cn('md:hidden p-2 rounded-xl hover:bg-white/10', inSettings ? 'text-white bg-white/10' : 'text-slate-300')}
              >
                <Settings className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                className="md:hidden p-2 -mr-1 rounded-xl text-slate-300 hover:bg-white/10"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </header>

          {/* ── Page ── */}
          <main className="px-3 sm:px-4 md:px-8 py-4 md:py-6 pb-28 md:pb-10 max-w-6xl">
            {actions && <div className="md:hidden flex flex-wrap gap-2 mb-4 print:hidden">{actions}</div>}
            {children}
          </main>

          {/* ── Phone bottom tabs ── */}
          <nav
            className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] safe-bottom print:hidden"
            aria-label="Sections"
          >
            <div className="flex">
              {tabs.map(t => {
                const isActive = active === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onNavigate(t.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className="flex-1 min-w-0 flex flex-col items-center gap-0.5 pt-2 pb-2.5 relative"
                  >
                    <span className={cn(
                      'relative px-4 py-1 rounded-full transition-all',
                      isActive ? cn(theme.soft, theme.text) : 'text-slate-500'
                    )}>
                      <t.icon className="w-5 h-5" />
                      {t.badge !== undefined && t.badge > 0 && (
                        <span className="absolute -top-1 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                          {t.badge > 99 ? '99+' : t.badge}
                        </span>
                      )}
                    </span>
                    <span className={cn('text-[11px] font-bold truncate max-w-full px-1', isActive ? theme.textStrong : 'text-slate-500')}>
                      {t.shortLabel || t.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
  );
}

/** Theme + toasts for a whole portal; wrap the portal component, not just the shell. */
export function StaffRoot({ role, children }: { role: 'admin' | 'clinician'; children: React.ReactNode }) {
  return (
    <StaffThemeProvider value={THEMES[role]}>
      <ToastProvider>{children}</ToastProvider>
    </StaffThemeProvider>
  );
}
