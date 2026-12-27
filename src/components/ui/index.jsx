import React, { useEffect } from 'react';
import {
  X,
  Droplets,
  BookOpen,
  Code,
  GraduationCap,
  Footprints,
  Sparkles,
  Moon,
  Heart,
  Dumbbell,
  Coffee,
  Sun,
  Music,
  PenLine,
  Apple,
  Loader2,
  AlertTriangle,
} from 'lucide-react';

export const HABIT_ICON_MAP = {
  droplets: Droplets,
  'book-open': BookOpen,
  code: Code,
  'graduation-cap': GraduationCap,
  footprints: Footprints,
  sparkles: Sparkles,
  moon: Moon,
  heart: Heart,
  dumbbell: Dumbbell,
  coffee: Coffee,
  sun: Sun,
  music: Music,
  'pen-line': PenLine,
  apple: Apple,
};

export function HabitIcon({ name, className = 'h-4 w-4', style }) {
  const Icon = HABIT_ICON_MAP[name] || Sparkles;
  return <Icon className={className} style={style} />;
}

export function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/45 backdrop-blur-[2px] animate-dn-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[92vh] sm:max-h-[88vh] flex flex-col bg-surface border border-line rounded-t-[1.5rem] sm:rounded-card shadow-float animate-dn-scale-in overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-line shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-display font-bold text-ink leading-tight">{title}</h2>
            {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 -mr-1 rounded-control text-ink-muted hover:text-ink hover:bg-surface-alt transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  message = 'This action cannot be undone.',
  confirmLabel = 'Delete',
  busy = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-sm">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-full bg-danger-soft text-danger flex items-center justify-center shrink-0">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <p className="text-sm text-ink-secondary leading-relaxed pt-1">{message}</p>
      </div>
      <div className="flex items-center justify-end gap-2.5 mt-6">
        <button type="button" onClick={onClose} className="dn-btn-secondary" disabled={busy}>
          Cancel
        </button>
        <button type="button" onClick={onConfirm} className="dn-btn-danger" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4">
      {Icon && (
        <div className="h-12 w-12 rounded-2xl bg-accent-soft text-accent flex items-center justify-center mb-3">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-display font-semibold text-ink">{title}</h3>
      {description && <p className="text-sm text-ink-muted max-w-sm mt-1 leading-relaxed">{description}</p>}
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="dn-btn-primary mt-4">
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function LoadingScreen({ label = 'Loading your nest...' }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-canvas text-ink">
      <Loader2 className="h-8 w-8 animate-spin text-accent" />
      <p className="text-sm font-medium text-ink-secondary">{label}</p>
    </div>
  );
}

export function PriorityBadge({ priority, colorMode = 'light' }) {
  const styles = {
    high: {
      label: 'High',
      color: colorMode === 'dark' ? '#F8718A' : '#C93855',
      bg: colorMode === 'dark' ? 'rgba(248,113,138,0.16)' : '#FDECEF',
    },
    medium: {
      label: 'Medium',
      color: colorMode === 'dark' ? '#FBBF63' : '#A96618',
      bg: colorMode === 'dark' ? 'rgba(251,191,99,0.16)' : '#FEF3E2',
    },
    low: {
      label: 'Low',
      color: colorMode === 'dark' ? '#94A3B8' : '#475569',
      bg: colorMode === 'dark' ? 'rgba(148,163,184,0.16)' : '#F1F5F9',
    },
  };
  const meta = styles[priority] || styles.medium;
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-badge leading-tight"
      style={{ color: meta.color, backgroundColor: meta.bg }}
    >
      {meta.label}
    </span>
  );
}

export function ProgressRing({ value = 0, size = 44, stroke = 4, color = 'var(--accent)' }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border-color)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <span className="absolute text-[10px] font-bold text-ink">{clamped}%</span>
    </div>
  );
}

export function FieldLabel({ htmlFor, children, optional }) {
  return (
    <label htmlFor={htmlFor} className="block text-xs font-semibold text-ink-secondary mb-1.5">
      {children}
      {optional && <span className="font-normal text-ink-muted ml-1">(optional)</span>}
    </label>
  );
}
