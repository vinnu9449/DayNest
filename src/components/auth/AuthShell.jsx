import React from 'react';
import { Sun, Moon, ShieldCheck, Sparkles } from 'lucide-react';
import { BrandMark } from '../layout/BrandMark';
import { CozySparkleSticker } from '../layout/CozyStickers';
import { AnimePet } from './AnimePet';
import { useAuth } from '../../contexts/AuthContext';

export function AuthShell({ title, subtitle, children, footer }) {
  const { colorMode, toggleColorMode, authMode } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Full-width top bar with balanced padding */}
      <header className="w-full px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between">
        <BrandMark size={32} />
        <button
          type="button"
          onClick={toggleColorMode}
          aria-label="Toggle light or dark mode"
          className="h-9 w-9 rounded-control bg-surface border border-line flex items-center justify-center text-ink-secondary hover:text-ink transition-colors"
        >
          {colorMode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </header>

      {/* Spacious full-width grid without excess empty side margins */}
      <main className="flex-1 w-full px-5 sm:px-8 lg:px-12 py-6 sm:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Intro Panel + Moving Cute Anime Pet */}
          <div className="hidden lg:flex lg:col-span-7 flex-col gap-5 relative">
            <CozySparkleSticker className="h-12 w-12 absolute -top-6 right-12 opacity-90" />
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-badge bg-accent-soft text-accent text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" />
              Your private daily sanctuary
            </div>
            <h1 className="text-4xl xl:text-5xl font-display font-bold tracking-tight text-ink leading-[1.12] max-w-2xl">
              Organize your days gently, in your own private space.
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed max-w-xl">
              DayNest brings together your plans, daily habits, colorful sticky notes, and yearly resolutions — with separate private accounts for you and your friends.
            </p>

            {/* Cute animated anime pet replacing the two feature cards */}
            <AnimePet className="max-w-xl mt-2" />
          </div>

          {/* Auth Card */}
          <div className="w-full max-w-md mx-auto lg:ml-auto lg:mr-0 lg:col-span-5">
            <div className="dn-card p-6 sm:p-8 shadow-float">
              <div className="mb-6">
                <h2 className="text-2xl font-display font-bold text-ink">{title}</h2>
                {subtitle && <p className="text-sm text-ink-muted mt-1">{subtitle}</p>}
              </div>

              {children}

              {footer && <div className="mt-6 pt-5 border-t border-line text-center text-sm text-ink-secondary">{footer}</div>}
            </div>

            {/* Mobile cute anime pet */}
            <div className="lg:hidden mt-6">
              <AnimePet />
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
