import React from 'react';

// Cute, lightweight animated kawaii anime-style cat companion for DayNest auth pages.
// Adapts smoothly to both light and dark mode and respects prefers-reduced-motion.
export function AnimePet({ className = '' }) {
  return (
    <div className={`relative w-full max-w-md pt-2 select-none ${className}`} aria-hidden="true">
      {/* Subtle cozy ground track */}
      <div className="relative h-[168px] w-full rounded-[1.5rem] bg-surface/65 border border-line/80 shadow-soft overflow-hidden">
        {/* Soft background stars / clouds */}
        <svg viewBox="0 0 420 168" preserveAspectRatio="xMidYMid slice" fill="none" className="w-full h-full">
          <circle cx="52" cy="36" r="3" fill="#F9A8D4" className="animate-pet-twinkle" />
          <circle cx="364" cy="40" r="2.5" fill="#C4B5FD" className="animate-pet-twinkle-delayed" />
          <circle cx="195" cy="24" r="2" fill="#FDBA74" className="animate-pet-twinkle" />
          <path
            d="M270 46h42c5 0 9-3.6 9-8s-3.5-7.6-8-8c-1.5-5.5-6.6-9.5-12.5-9.5-4.7 0-8.8 2.4-11 6-1-.4-2.1-.6-3.3-.6-5.2 0-9.5 3.9-9.8 9-4 .6-7.1 3.7-7.1 7.6 0 4 3.6 7.5 8 7.5Z"
            fill="#FFFBF5"
            opacity="0.7"
          />
          <path
            d="M78 58h28c3.3 0 6-2.4 6-5.3 0-2.8-2.3-5-5.2-5.3-1-3.6-4.4-6.3-8.3-6.3-3.1 0-5.8 1.6-7.3 4-3.4.3-6.2 2.9-6.4 6.2-2.6.4-4.6 2.5-4.6 5 0 2.7 2.4 4.7 5.3 4.7Z"
            fill="#FFFBF5"
            opacity="0.65"
          />
          {/* Cozy pastel ground line */}
          <rect x="0" y="138" width="420" height="30" fill="var(--accent-soft)" opacity="0.6" />
          <ellipse cx="210" cy="144" rx="180" ry="6" fill="var(--border-color)" opacity="0.35" />

          {/* Moving kawaii pet group (gentle walk back & forth across the nest track) */}
          <g className="animate-pet-roam">
            {/* Ground shadow */}
            <ellipse cx="0" cy="136" rx="28" ry="5" fill="#7C5CD6" opacity="0.16" className="animate-pet-shadow" />

            {/* Floating mini heart above head */}
            <g className="animate-pet-heart" transform="translate(22, 46)">
              <path
                d="M0 4c0-3 4-5 6.5-2C9-1 13 1 13 4c0 4.5-6.5 8-6.5 8S0 8.5 0 4Z"
                fill="#F472B6"
              />
            </g>

            {/* Bouncing body group */}
            <g className="animate-pet-bob" transform="translate(0, 0)">
              {/* Swaying tail */}
              <path
                className="animate-pet-tail"
                d="M-24 114 C-46 112 -48 86 -36 82"
                stroke="#C4B5FD"
                strokeWidth="8"
                strokeLinecap="round"
                fill="none"
              />
              <path
                className="animate-pet-tail"
                d="M-24 114 C-46 112 -48 86 -36 82"
                stroke="#EDE9FE"
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />

              {/* Little paws */}
              <ellipse cx="-14" cy="129" rx="7" ry="5" fill="#FFFBF5" stroke="#DDD6FE" strokeWidth="2" className="animate-pet-paw-l" />
              <ellipse cx="14" cy="129" rx="7" ry="5" fill="#FFFBF5" stroke="#DDD6FE" strokeWidth="2" className="animate-pet-paw-r" />

              {/* Round chibi body */}
              <ellipse cx="0" cy="112" rx="27" ry="20" fill="#FFFBF5" stroke="#D8B4FE" strokeWidth="2.5" />
              {/* Cozy belly patch */}
              <ellipse cx="4" cy="115" rx="14" ry="11" fill="#FCE7F3" opacity="0.7" />
              {/* Tiny lavender collar + golden bell */}
              <path d="M-19 98 Q0 106 19 98" stroke="#8262D9" strokeWidth="4" strokeLinecap="round" fill="none" />
              <circle cx="3" cy="104" r="4.2" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1.2" />

              {/* Ears (with cute pink inner ear) */}
              <g className="animate-pet-ear-l" style={{ transformOrigin: '-20px 72px' }}>
                <path d="M-29 77 L-26 49 L-6 66 Z" fill="#FFFBF5" stroke="#D8B4FE" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M-24 72 L-22 57 L-11 67 Z" fill="#FBCFE8" />
              </g>
              <g className="animate-pet-ear-r" style={{ transformOrigin: '20px 72px' }}>
                <path d="M29 77 L26 49 L6 66 Z" fill="#FFFBF5" stroke="#D8B4FE" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M24 72 L22 57 L11 67 Z" fill="#FBCFE8" />
              </g>

              {/* Soft anime head */}
              <ellipse cx="0" cy="81" rx="31" ry="24" fill="#FFFBF5" stroke="#D8B4FE" strokeWidth="2.5" />
              {/* Cute lavender forehead stripes */}
              <path d="M-5 59 Q-3 66 -2 67" stroke="#C4B5FD" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              <path d="M3 58 Q3 65 3 67" stroke="#C4B5FD" strokeWidth="2.5" strokeLinecap="round" fill="none" />
              <path d="M11 60 Q9 66 8 67" stroke="#C4B5FD" strokeWidth="2.5" strokeLinecap="round" fill="none" />

              {/* Rosy blush cheeks */}
              <ellipse cx="-18" cy="86" rx="5.5" ry="3.2" fill="#F9A8D4" opacity="0.65" />
              <ellipse cx="18" cy="86" rx="5.5" ry="3.2" fill="#F9A8D4" opacity="0.65" />

              {/* Sparkling anime eyes (with blink animation!) */}
              <g className="animate-pet-blink" style={{ transformOrigin: '0px 80px' }}>
                <ellipse cx="-11" cy="79" rx="4.2" ry="5" fill="#3B2B54" />
                <circle cx="-12.2" cy="77.2" r="1.7" fill="#FFFFFF" />
                <circle cx="-9.8" cy="81.2" r="0.9" fill="#FBCFE8" />

                <ellipse cx="11" cy="79" rx="4.2" ry="5" fill="#3B2B54" />
                <circle cx="9.8" cy="77.2" r="1.7" fill="#FFFFFF" />
                <circle cx="12.2" cy="81.2" r="0.9" fill="#FBCFE8" />
              </g>

              {/* Cute w mouth & tiny nose */}
              <path d="M-2 84.5 L0 86.2 L2 84.5" stroke="#F472B6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <path d="M-5.5 88.2 Q-2.7 91 0 87.8 Q2.7 91 5.5 88.2" stroke="#4C3869" strokeWidth="1.6" strokeLinecap="round" fill="none" />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}
