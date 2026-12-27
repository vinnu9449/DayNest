import React, { createContext, useCallback, useContext, useState } from 'react';
import { Bell, CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message, options = {}) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const toast = {
        id,
        message,
        title: options.title || null,
        type: options.type || 'info', // 'success' | 'error' | 'info' | 'reminder'
        duration: options.duration ?? 4000,
      };
      setToasts((prev) => [...prev.slice(-3), toast]);
      if (toast.duration > 0) {
        setTimeout(() => dismiss(id), toast.duration);
      }
      return id;
    },
    [dismiss]
  );

  const toast = {
    success: (message, opts) => push(message, { ...opts, type: 'success' }),
    error: (message, opts) => push(message, { ...opts, type: 'error', duration: 5500 }),
    info: (message, opts) => push(message, { ...opts, type: 'info' }),
    reminder: (title, message) => push(message, { title, type: 'reminder', duration: 10000 }),
    dismiss,
  };

  const icons = {
    success: <CheckCircle2 className="h-5 w-5 text-success shrink-0" />,
    error: <AlertCircle className="h-5 w-5 text-danger shrink-0" />,
    info: <Info className="h-5 w-5 text-accent shrink-0" />,
    reminder: <Bell className="h-5 w-5 text-warning shrink-0" />,
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="fixed bottom-20 md:bottom-5 right-4 left-4 sm:left-auto z-[70] flex flex-col gap-2.5 sm:w-80 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto dn-card animate-dn-scale-in px-3.5 py-3 flex items-start gap-2.5 shadow-float border-line-strong"
          >
            {icons[t.type] || icons.info}
            <div className="min-w-0 flex-1 text-sm">
              {t.title && <p className="font-semibold text-ink leading-snug">{t.title}</p>}
              <p className="text-ink-secondary leading-snug break-words">{t.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-ink-muted hover:text-ink p-0.5 rounded-md transition-colors shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
