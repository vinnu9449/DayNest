import React from 'react';

export function BrandMark({ size = 34, showWordmark = true, className = '' }) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="18" fill="var(--accent)" />
        <path
          d="M16 36c0 9.941 7.163 16 16 16s16-6.059 16-16H16Z"
          fill="#FFFBF5"
        />
        <path
          d="M19 36c3-3 7.5-4.5 13-4.5S42 33 45 36"
          stroke="#FED7AA"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="26" cy="24" r="5" fill="#FBCFE8" />
        <circle cx="38" cy="22" r="6" fill="#FDE68A" />
        <path
          d="M21 41c4 3 18 3 22 0"
          stroke="#C4B5FD"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span className="font-display font-bold text-xl tracking-tight text-ink">
          Day<span className="text-accent">Nest</span>
        </span>
      )}
    </div>
  );
}
