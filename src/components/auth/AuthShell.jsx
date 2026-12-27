import React from 'react';
import { Sun, Moon, ShieldCheck, CalendarHeart, Sparkles, Lock } from 'lucide-react';
import { BrandMark } from '../layout/BrandMark';
import { CozyCloudSticker, CozySparkleSticker } from '../layout/CozyStickers';
import { useAuth } from '../../contexts/AuthContext';
import { THEMES } from '../../lib/constants';

export function AuthShell({ title, subtitle, children, footer }) {
  const { theme, colorMode, toggleColorMode, updateProfile, authMode } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Top minimal bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <BrandMark size={32} />
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center bg-surface border border-line rounded-control p-0.5">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => updateProfile({ theme: t.id })}
                className={`px-2.5 py-1 text-xs font-semibold rounded-[calc(var(--radius-control)-2px)] transition-colors ${
                  theme === t.id ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleColorMode}
            aria-label="Toggle light or dark mode"
            className="h-9 w-9 rounded-control bg-surface border border-line flex items-center justify-center text-ink-secondary hover:text-ink transition-colors"
          >
            {colorMode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Calm Intro Panel */}
          <div className="hidden lg:flex lg:col-span-6 flex-col gap-5 relative pr-4">
            <CozySparkleSticker className="h-12 w-12 absolute -top-8 right-6 opacity-90" />
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-badge bg-accent-soft text-accent text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" />
              Your private daily sanctuary
            </div>
            <h1 className="text-4xl font-display font-bold tracking-tight text-ink leading-[1.15]">
              Organize your days gently, in your own private space.
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed max-w-md">
              DayNest brings together your tasks, calendar, habits, personal journal, and goals — with separate private accounts for you and your friends.
            </p>
            <div className="grid grid-cols-1 gap-3 pt-2 max-w-md">
              <div className="flex items-start gap-3 p-3.5 dn-card">
                <div className="h-9 w-9 rounded-control bg-accent-soft text-accent flex items-center justify-center shrink-0">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-ink">100% private per account</p>
                  <p className="text-xs text-ink-muted">Friends can never see your tasks, notes, habits, or goals.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3.5 dn-card">
                <div className="h-9 w-9 rounded-control bg-secondary-tint text-accent flex items-center justify-center shrink-0">
                  <CalendarHeart className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-ink">Cozy, Minimal, or Neutral themes</p>
                  <p className="text-xs text-ink-muted">Switch anytime between light and dark mode on phone or laptop.</p>
                </div>
              </div>
            </div>
            <CozyCloudSticker className="h-12 w-24 mt-1 opacity-90" />
          </div>

          {/* Auth Card */}
          <div className="w-full max-w-md mx-auto lg:col-span-6">
            <div className="dn-card p-6 sm:p-8 shadow-float">
              <div className="mb-6">
                <h2 className="text-2xl font-display font-bold text-ink">{title}</h2>
                {subtitle && <p className="text-sm text-ink-muted mt-1">{subtitle}</p>}
              </div>

              {children}

              {footer && <div className="mt-6 pt-5 border-t border-line text-center text-sm text-ink-secondary">{footer}</div>}
            </div>

            <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-ink-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-success" />
              <span>
                {authMode === 'supabase'
                  ? 'Protected by Supabase Auth & Row Level Security'
                  : 'Running in Local Preview Mode (browser-isolated accounts)'}
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
