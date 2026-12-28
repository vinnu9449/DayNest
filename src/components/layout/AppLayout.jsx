import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  CheckCircle2,
  NotebookPen,
  Flag,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  LogOut,
  MailWarning,
  Info,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/planner', label: 'Planner', icon: CalendarDays },
  { to: '/habits', label: 'Habits', icon: CheckCircle2 },
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/resolutions', label: 'Resolutions', icon: Flag },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const { profile, user, authMode, colorMode, toggleColorMode, logout, resendVerification } = useAuth();
  const { loadDemoData, tasks, habits, notes, goals } = useData();
  const toast = useToast();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);

  const initials = (profile?.display_name || 'F')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const isEmptyWorkspace = tasks.length === 0 && habits.length === 0 && notes.length === 0 && goals.length === 0;
  const emailUnverified = profile && !profile.email_verified;

  const handleLogout = async () => {
    try {
      await logout();
      toast.info('Signed out safely. See you soon!');
      navigate('/login');
    } catch (err) {
      toast.error(err.message || 'Could not sign out.');
    }
  };

  const handleResendVerification = async () => {
    setVerifying(true);
    try {
      const res = await resendVerification();
      toast.success(res?.message || 'Verification updated.');
    } catch (err) {
      toast.error(err.message || 'Could not send verification email.');
    } finally {
      setVerifying(false);
    }
  };

  const handleLoadSample = async () => {
    setLoadingDemo(true);
    try {
      await loadDemoData();
      toast.success('Sample demo data loaded! Edit or delete anything freely.');
    } catch (err) {
      toast.error(err.message || 'Could not load sample data.');
    } finally {
      setLoadingDemo(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-transparent text-ink">
      {/* Desktop / Tablet Collapsible Fixed Sidebar (stays constant while scrolling) */}
      <aside
        className={`hidden md:flex flex-col fixed top-0 left-0 bottom-0 h-screen bg-surface/95 backdrop-blur-sm border-r border-line transition-[width] duration-200 ease-out shrink-0 z-30 ${
          collapsed ? 'w-[76px]' : 'w-[248px]'
        }`}
      >
        <div className={`flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-4'} h-16 border-b border-line`}>
          <BrandMark showWordmark={!collapsed} size={32} />
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-2 rounded-control text-ink-muted hover:text-ink hover:bg-surface-alt transition-colors"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="p-2 rounded-control text-ink-muted hover:text-ink hover:bg-surface-alt transition-colors"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        <nav aria-label="Primary navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={collapsed ? label : undefined}
              className={({ isActive }) =>
                `flex items-center ${collapsed ? 'justify-center px-0' : 'px-3.5 gap-3'} min-h-[44px] rounded-control text-sm font-semibold transition-all duration-150 ${
                  isActive
                    ? 'bg-accent-soft text-accent shadow-soft'
                    : 'text-ink-secondary hover:bg-surface-alt hover:text-ink'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-line p-3 space-y-2">
          <button
            type="button"
            onClick={toggleColorMode}
            title={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-0' : 'px-3 gap-3'
            } min-h-[40px] rounded-control text-sm font-medium text-ink-secondary hover:bg-surface-alt hover:text-ink transition-colors`}
          >
            {colorMode === 'dark' ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
            {!collapsed && <span>{colorMode === 'dark' ? 'Light mode' : 'Dark mode'}</span>}
          </button>

          <div
            className={`flex items-center ${
              collapsed ? 'justify-center' : 'justify-between px-2'
            } py-1.5 rounded-control bg-surface-alt/70`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-full bg-accent text-accent-ink flex items-center justify-center text-xs font-bold shrink-0">
                {initials}
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink truncate">{profile?.display_name || 'Friend'}</p>
                  <p className="text-[11px] text-ink-muted truncate">{user?.email}</p>
                </div>
              )}
            </div>
            {!collapsed && (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                title="Log out"
                className="p-1.5 rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors shrink-0"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area (offset to clear fixed desktop sidebar) */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-[padding] duration-200 ease-out ${
          collapsed ? 'md:pl-[76px]' : 'md:pl-[248px]'
        }`}
      >
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between bg-surface/95 backdrop-blur-sm border-b border-line">
          <BrandMark size={28} />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleColorMode}
              aria-label="Toggle light or dark mode"
              className="h-10 w-10 rounded-control flex items-center justify-center text-ink-secondary hover:bg-surface-alt"
            >
              {colorMode === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              className="h-10 w-10 rounded-control flex items-center justify-center text-ink-secondary hover:text-danger hover:bg-danger-soft"
            >
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </div>
        </header>

        {/* Contextual Notice Banners */}
        <div className="px-4 sm:px-6 lg:px-8 pt-3 space-y-2 max-w-6xl w-full mx-auto empty:hidden">
          {authMode === 'local' && !bannerDismissed && (
            <div className="flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-control bg-accent-soft/75 border border-line text-xs text-ink-secondary">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 flex-1">
                <div className="flex items-start gap-2 min-w-0">
                  <Info className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-ink">Local Preview Mode:</strong> Data is saved privately per account in this browser. Connect Supabase in <code className="px-1 py-0.5 rounded bg-surface/70">.env</code> for cloud sync across devices.
                  </span>
                </div>
                {isEmptyWorkspace && (
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    disabled={loadingDemo}
                    className="font-semibold text-accent hover:underline shrink-0"
                  >
                    {loadingDemo ? 'Loading…' : 'Load sample demo data'}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                aria-label="Dismiss preview notice"
                className="p-0.5 text-ink-muted hover:text-ink shrink-0 mt-0.5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {emailUnverified && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-control bg-warning-soft border border-warning/25 text-xs text-ink-secondary">
              <div className="flex items-center gap-2 min-w-0">
                <MailWarning className="h-4 w-4 text-warning shrink-0" />
                <span>
                  {authMode === 'supabase'
                    ? 'Please verify your email address to keep your account recoverable.'
                    : 'Preview account email is not yet marked verified.'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={verifying}
                className="font-semibold text-warning hover:underline shrink-0"
              >
                {verifying ? 'Working…' : authMode === 'supabase' ? 'Resend verification email' : 'Mark as verified'}
              </button>
            </div>
          )}
        </div>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 md:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-md border-t border-line pb-safe"
      >
        <div className="grid grid-cols-6 gap-0.5 px-1 pt-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center min-h-[50px] rounded-control text-[10px] font-semibold transition-colors ${
                  isActive ? 'text-accent bg-accent-soft/70' : 'text-ink-muted hover:text-ink'
                }`
              }
            >
              <Icon className="h-[19px] w-[19px] mb-0.5" />
              <span className="leading-none truncate max-w-full px-0.5">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
