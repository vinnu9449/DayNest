import React from 'react';
import { useAuth } from '../../contexts/AuthContext';

// Subtle, toggleable decorative SVG stickers displayed ONLY in the Cozy theme.
export function CozySparkleSticker({ className = '' }) {
  const { theme, showStickers } = useAuth();
  if (theme !== 'cozy' || !showStickers) return null;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none animate-dn-float ${className}`}
    >
      <path
        d="M32 8l4.5 15.5L52 28l-15.5 4.5L32 48l-4.5-15.5L12 28l15.5-4.5L32 8Z"
        fill="#FBCFE8"
        stroke="#F472B6"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="49" cy="14" r="4" fill="#FED7AA" />
      <circle cx="15" cy="49" r="3" fill="#DDD6FE" />
    </svg>
  );
}

export function CozyCloudSticker({ className = '' }) {
  const { theme, showStickers } = useAuth();
  if (theme !== 'cozy' || !showStickers) return null;

  return (
    <svg
      viewBox="0 0 88 50"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M22 40h46c7.732 0 14-5.5 14-12.5 0-6.5-5.2-11.8-11.9-12.4C68 8.3 61.6 3.5 54 3.5c-5.6 0-10.6 2.8-13.5 7-1.6-.6-3.4-1-5.2-1-7.4 0-13.4 5.5-14 12.6C14.7 22.8 10 27.6 10 33.2 10 37 15.4 40 22 40Z"
        fill="#FFFBF5"
        stroke="#E9D5FF"
        strokeWidth="2"
      />
      <circle cx="38" cy="27" r="2" fill="#9D8EB4" />
      <circle cx="52" cy="27" r="2" fill="#9D8EB4" />
      <path d="M42.5 31c1.5 1.4 3.5 1.4 5 0" stroke="#F472B6" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function CozyLeafSticker({ className = '' }) {
  const { theme, showStickers } = useAuth();
  if (theme !== 'cozy' || !showStickers) return null;

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M12 36c0-14 10-26 26-26 0 16-12 26-26 26Z"
        fill="#D1FAE5"
        stroke="#6EE7B7"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12 36c6-8 14-16 24-24" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
