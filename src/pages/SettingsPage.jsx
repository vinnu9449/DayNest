import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Palette,
  Sun,
  Moon,
  LayoutDashboard,
  KeyRound,
  LogOut,
  Check,
  Loader2,
  Download,
  Sparkles,
  Trash2,
  Bell,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useToast } from '../contexts/ToastContext';
import { ConfirmDialog, FieldLabel } from '../components/ui';
import { ACCENT_SWATCHES, THEMES, WIDGET_LABELS } from '../lib/constants';
import { authService, validatePassword } from '../lib/dataService';

export function SettingsPage() {
  const {
    user,
    profile,
    authMode,
    theme,
    colorMode,
    accentColor,
    showStickers,
    dashboardWidgets,
    updateProfile,
    logout,
  } = useAuth();
  const { loadDemoData, exportBackup, clearLocalData } = useData();
  const toast = useToast();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const [loadingDemo, setLoadingDemo] = useState(false);
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wiping, setWiping] = useState(false);

  const [notifStatus, setNotifStatus] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported'
  );

  const handleSaveName = async (e) => {
    e.preventDefault();
    if (!displayName.trim()) {
      toast.error('Display name cannot be empty.');
      return;
    }
    setSavingName(true);
    try {
      await updateProfile({ display_name: displayName.trim() });
      toast.success('Display name saved!');
    } catch (err) {
      toast.error(err.message || 'Could not update display name.');
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const err = validatePassword(newPassword);
    if (err) {
      toast.error(err);
      return;
    }
    if (newPassword !== confirmPw) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      await authService.changePassword({
        currentPassword: authMode === 'local' ? currentPassword : undefined,
        newPassword,
        userId: user.id,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPw('');
      toast.success('Password updated!');
    } catch (errObj) {
      toast.error(errObj.message || 'Could not change password.');
    } finally {
      setSavingPw(false);
    }
  };

  const handleToggleWidget = async (key) => {
    try {
      await updateProfile({
        dashboard_widgets: { ...dashboardWidgets, [key]: !dashboardWidgets[key] },
      });
    } catch (err) {
      toast.error(err.message || 'Could not save dashboard preference.');
    }
  };

  const handleExport = async () => {
    try {
      const backup = await exportBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `daynest-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Backup downloaded!');
    } catch (err) {
      toast.error(err.message || 'Could not export backup.');
    }
  };

  const handleLoadDemo = async () => {
    setLoadingDemo(true);
    try {
      await loadDemoData();
      toast.success('Sample demo data added to your account!');
    } catch (err) {
      toast.error(err.message || 'Could not load demo data.');
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleClearLocal = async () => {
    setWiping(true);
    try {
      await clearLocalData();
      setWipeOpen(false);
      toast.info('Your local preview workspace has been cleared.');
    } catch (err) {
      toast.error(err.message || 'Could not clear data.');
    } finally {
      setWiping(false);
    }
  };

  const requestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const permission = await window.Notification.requestPermission();
    setNotifStatus(permission);
    if (permission === 'granted') {
      toast.success('Browser reminders enabled!');
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out safely.');
    navigate('/login');
  };

  return (
    <div className="space-y-5 max-w-3xl animate-dn-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink">Settings</h1>
        <p className="text-sm text-ink-muted">Personalize your DayNest look, dashboard, and account security.</p>
      </div>

      {/* Profile */}
      <section className="dn-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <User className="h-5 w-5 text-accent" />
          <h2 className="text-base font-display font-bold text-ink">Profile</h2>
        </div>
        <form onSubmit={handleSaveName} className="space-y-3">
          <div>
            <FieldLabel htmlFor="settings-name">Display name</FieldLabel>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="settings-name"
                className="dn-input flex-1"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
              <button type="submit" disabled={savingName} className="dn-btn-primary shrink-0">
                {savingName && <Loader2 className="h-4 w-4 animate-spin" />}
                Save name
              </button>
            </div>
          </div>
          <p className="text-xs text-ink-muted">
            Signed in as <strong className="text-ink">{user?.email}</strong> ·{' '}
            {profile?.email_verified ? (
              <span className="text-success font-semibold">Email verified</span>
            ) : (
              <span className="text-warning font-semibold">Verification pending</span>
            )}
          </p>
        </form>
      </section>

      {/* Appearance & Themes */}
      <section className="dn-card p-5 space-y-5">
        <div className="flex items-center gap-2">
          <Palette className="h-5 w-5 text-accent" />
          <h2 className="text-base font-display font-bold text-ink">Appearance & Theme</h2>
        </div>

        {/* Theme Picker */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {THEMES.map((t) => {
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => updateProfile({ theme: t.id })}
                className={`text-left p-4 rounded-card border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                  active ? 'border-accent ring-2 ring-accent/35 bg-accent-soft/40' : 'border-line bg-surface-alt/60 hover:border-line-strong'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-display font-bold text-sm text-ink">{t.name}</span>
                  {active && (
                    <span className="h-5 w-5 rounded-full bg-accent text-accent-ink flex items-center justify-center">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="flex gap-1.5 mb-2">
                  {t.swatches.map((hex) => (
                    <span
                      key={hex}
                      className="h-5 w-5 rounded-full border border-black/10"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <p className="text-[11px] text-ink-muted leading-snug">{t.subtitle}</p>
              </button>
            );
          })}
        </div>

        {/* Light / Dark Mode */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line">
          <div>
            <p className="text-sm font-semibold text-ink">Color mode</p>
            <p className="text-xs text-ink-muted">Switch between light and dark mode anytime.</p>
          </div>
          <div className="inline-flex bg-surface-alt border border-line rounded-control p-1">
            <button
              type="button"
              onClick={() => updateProfile({ color_mode: 'light' })}
              className={`px-3 py-1.5 rounded-[calc(var(--radius-control)-3px)] inline-flex items-center gap-1.5 text-xs font-semibold ${
                colorMode === 'light' ? 'bg-surface text-accent shadow-soft' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Sun className="h-3.5 w-3.5" /> Light
            </button>
            <button
              type="button"
              onClick={() => updateProfile({ color_mode: 'dark' })}
              className={`px-3 py-1.5 rounded-[calc(var(--radius-control)-3px)] inline-flex items-center gap-1.5 text-xs font-semibold ${
                colorMode === 'dark' ? 'bg-surface text-accent shadow-soft' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Moon className="h-3.5 w-3.5" /> Dark
            </button>
          </div>
        </div>

        {/* Accent Color Swatches */}
        <div className="pt-3 border-t border-line">
          <p className="text-sm font-semibold text-ink mb-1">Accent color</p>
          <p className="text-xs text-ink-muted mb-3">Keep your theme’s signature color or pick your own highlight.</p>
          <div className="flex flex-wrap gap-2.5">
            {ACCENT_SWATCHES.map((sw) => {
              const selected = (accentColor || null) === sw.value;
              return (
                <button
                  key={sw.id}
                  type="button"
                  title={sw.label}
                  onClick={() => updateProfile({ accent_color: sw.value })}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-badge border text-xs font-semibold transition-all ${
                    selected ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface-alt text-ink-secondary'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: sw.value || 'var(--accent)' }}
                  />
                  {sw.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Cozy decorative stickers toggle */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-line">
          <div>
            <p className="text-sm font-semibold text-ink">Cozy decorative stickers</p>
            <p className="text-xs text-ink-muted">Show subtle sparkle and cloud illustrations in the Cozy theme.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showStickers}
            onClick={() => updateProfile({ show_stickers: !showStickers })}
            className={`relative h-7 w-12 rounded-full transition-colors shrink-0 ${
              showStickers ? 'bg-accent' : 'bg-line-strong'
            }`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                showStickers ? 'left-6' : 'left-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Dashboard Preferences */}
      <section className="dn-card p-5 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <LayoutDashboard className="h-5 w-5 text-accent" />
          <h2 className="text-base font-display font-bold text-ink">Dashboard Sections</h2>
        </div>
        <div className="divide-y divide-line">
          {WIDGET_LABELS.map((w) => {
            const on = dashboardWidgets[w.key] !== false;
            return (
              <div key={w.key} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{w.label}</p>
                  <p className="text-xs text-ink-muted">{w.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  onClick={() => handleToggleWidget(w.key)}
                  className={`relative h-6 w-11 rounded-full transition-colors shrink-0 ${on ? 'bg-accent' : 'bg-line-strong'}`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                      on ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Reminders */}
      {notifStatus !== 'unsupported' && (
        <section className="dn-card p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Bell className="h-5 w-5 text-accent shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-display font-bold text-ink">Task Reminders</h2>
              <p className="text-xs text-ink-muted">
                In-website reminder alerts are always on. Optional browser notifications:{' '}
                <strong className="capitalize text-ink">{notifStatus}</strong>.
              </p>
            </div>
          </div>
          {notifStatus !== 'granted' && (
            <button type="button" onClick={requestNotifications} className="dn-btn-secondary text-xs">
              Enable browser alerts
            </button>
          )}
        </section>
      )}

      {/* Password */}
      <section className="dn-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-accent" />
          <h2 className="text-base font-display font-bold text-ink">Change Password</h2>
        </div>
        <form onSubmit={handleChangePassword} className="space-y-3">
          {authMode === 'local' && (
            <div>
              <FieldLabel htmlFor="pw-current">Current password</FieldLabel>
              <input
                id="pw-current"
                type="password"
                className="dn-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="pw-new">New password</FieldLabel>
              <input
                id="pw-new"
                type="password"
                className="dn-input"
                placeholder="At least 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <div>
              <FieldLabel htmlFor="pw-confirm">Confirm new password</FieldLabel>
              <input
                id="pw-confirm"
                type="password"
                className="dn-input"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                required
              />
            </div>
          </div>
          <button type="submit" disabled={savingPw} className="dn-btn-secondary">
            {savingPw && <Loader2 className="h-4 w-4 animate-spin" />}
            Update password
          </button>
        </form>
      </section>

      {/* Data & Account */}
      <section className="dn-card p-5 space-y-4">
        <h2 className="text-base font-display font-bold text-ink">Data & Account</h2>
        <p className="text-xs text-ink-muted leading-relaxed">
          Storage mode:{' '}
          <strong className="text-ink">
            {authMode === 'supabase' ? 'Supabase Cloud (PostgreSQL + RLS)' : 'Local Preview Mode (this browser only)'}
          </strong>
          . Sample demo data is strictly separated and only loaded if you click the button below.
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={handleExport} className="dn-btn-secondary text-xs">
            <Download className="h-4 w-4" />
            Export my data (JSON)
          </button>
          <button type="button" onClick={handleLoadDemo} disabled={loadingDemo} className="dn-btn-secondary text-xs">
            {loadingDemo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Load sample demo data
          </button>
          {authMode === 'local' && (
            <button
              type="button"
              onClick={() => setWipeOpen(true)}
              className="dn-btn-secondary text-xs text-danger hover:bg-danger-soft"
            >
              <Trash2 className="h-4 w-4" />
              Clear local preview data
            </button>
          )}
        </div>

        <div className="pt-4 border-t border-line flex justify-end">
          <button type="button" onClick={handleLogout} className="dn-btn-danger">
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={wipeOpen}
        onClose={() => setWipeOpen(false)}
        onConfirm={handleClearLocal}
        title="Clear your preview data?"
        message="This removes all tasks, habits, notes, and goals from your current local preview account. Other accounts are never affected."
        confirmLabel="Clear data"
        busy={wiping}
      />
    </div>
  );
}
