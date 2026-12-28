import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export function YearSelect({ value, options = [], onChange, ariaLabel = 'Select year', variant = 'surface' }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const bgClass = variant === 'alt' ? 'bg-surface-alt' : 'bg-surface';

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 ${bgClass} border border-line hover:border-line-strong rounded-control px-3 py-1.5 text-xs font-bold text-ink transition-colors min-h-[34px]`}
      >
        <span>{value}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 mt-1.5 min-w-[96px] py-1 rounded-control bg-surface border border-line shadow-float z-40 animate-dn-scale-in"
        >
          {options.map((yr) => {
            const selected = Number(yr) === Number(value);
            return (
              <li key={yr} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(Number(yr));
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selected ? 'bg-accent-soft text-accent' : 'text-ink-secondary hover:bg-surface-alt hover:text-ink'
                  }`}
                >
                  <span>{yr}</span>
                  {selected && <Check className="h-3.5 w-3.5" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
