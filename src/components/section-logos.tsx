import React from 'react';

type LogoProps = { className?: string };

const base = (className?: string) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className: className || 'w-4 h-4',
});

export function LogoHadith({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6z" />
      <path d="M8 9h8M8 13h5" />
      <circle cx="15.5" cy="14.5" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function LogoQuran({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M2 7c3-2 7-2 10 0 3-2 7-2 10 0v10c-3-2-7-2-10 0-3-2-7-2-10 0V7z" />
      <path d="M12 7v10" />
      <path d="M7 20l5-3 5 3" />
    </svg>
  );
}

export function LogoAdhkar({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <circle cx="12" cy="12" r="7" strokeDasharray="2 2.5" />
      <circle cx="12" cy="4.5" r="1.6" fill="currentColor" stroke="none" />
      <path d="M12 18.5v3" />
    </svg>
  );
}

export function LogoDua({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M7 19c-2-1-3-3-3-5V9l3 2v4" />
      <path d="M17 19c2-1 3-3 3-5V9l-3 2v4" />
      <path d="M7 19h10" />
      <path d="M12 3v4M9.5 4.5l1 2M14.5 4.5l-1 2" />
    </svg>
  );
}

export function LogoBooks({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <rect x="4" y="4" width="4" height="16" rx="1" />
      <rect x="10" y="6" width="4" height="14" rx="1" />
      <path d="M16 5l4 1-2.5 14-4-1L16 5z" />
    </svg>
  );
}

export function LogoPlaylists({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M4 6h11M4 10h11M4 14h7" />
      <circle cx="17" cy="16" r="2.5" />
      <path d="M19.5 16V9l-3 1" />
    </svg>
  );
}

export function LogoBayan({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M17 3l4 4-9 9-5 1 1-5 9-9z" />
      <path d="M12 8l4 4" />
      <path d="M4 20h16" />
    </svg>
  );
}

export function LogoAthar({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <circle cx="12" cy="13" r="8" />
      <circle cx="12" cy="4" r="1.5" />
      <path d="M12 9l2.5 4-2.5 4-2.5-4L12 9z" />
    </svg>
  );
}

export function LogoNamaa({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M12 20v-8" />
      <path d="M12 12c0-4 3-7 7-7 0 4-3 7-7 7z" />
      <path d="M12 14c0-3.5-2.5-6-6-6 0 3.5 2.5 6 6 6z" />
      <path d="M7 20h10" />
    </svg>
  );
}

export function LogoMirath({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M12 4v16M7 20h10M5 7h14" />
      <path d="M5 7l-2 6h4l-2-6zM19 7l-2 6h4l-2-6z" />
    </svg>
  );
}

export function LogoAdab({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <polygon points="12 3 18.5 6.5 21 13 17.5 19.5 12 21 6.5 19.5 3 13 5.5 6.5" />
      <path d="M12 15.5s-3.5-2.2-3.5-4.5a2 2 0 0 1 3.5-1.3A2 2 0 0 1 15.5 11c0 2.3-3.5 4.5-3.5 4.5z" />
    </svg>
  );
}

export function LogoKanaf({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M3 11l9-7 9 7" />
      <path d="M5 10v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9" />
      <path d="M12 16.5s-2.5-1.6-2.5-3.2a1.4 1.4 0 0 1 2.5-.9 1.4 1.4 0 0 1 2.5.9c0 1.6-2.5 3.2-2.5 3.2z" />
    </svg>
  );
}

export function LogoAqeedah({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M6 20h12M8 20V9M16 20V9M12 20V7" />
      <path d="M5 9l7-5 7 5" />
    </svg>
  );
}

export function LogoEssentials({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M9 18h6M10 21h4" />
      <path d="M8 14a5 5 0 1 1 8 0c-.8.8-1 1.5-1 2.5H9c0-1-.2-1.7-1-2.5z" />
      <path d="M12 3v1" />
    </svg>
  );
}

export function LogoSciencesTree({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M12 20v-9" />
      <path d="M12 13l-5-4M12 11l5-4" />
      <circle cx="12" cy="5" r="2" />
      <circle cx="6" cy="8" r="2" />
      <circle cx="18" cy="6" r="2" />
    </svg>
  );
}

export function LogoMemorize({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M17 10a5 5 0 0 0-9.5-2" />
      <path d="M7 14a5 5 0 0 0 9.5 2" />
      <path d="M17 6v4h-4M7 18v-4h4" />
    </svg>
  );
}

export function LogoCurriculums({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M2 9l10-5 10 5-10 5-10-5z" />
      <path d="M6 11.5v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" />
      <path d="M22 9v6" />
    </svg>
  );
}

export function LogoShubuhat({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

export function LogoMuhlikat({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />
      <path d="M12 9v3.5M12 15.5h.01" />
    </svg>
  );
}

export function LogoChastity({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" />
      <circle cx="12" cy="11" r="2.2" />
      <path d="M8.5 11c1-2 2.2-3 3.5-3s2.5 1 3.5 3" />
    </svg>
  );
}

export function LogoAccountability({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <rect x="5" y="4" width="14" height="16" rx="2" />
      <path d="M9 9l1.5 1.5L14 7M9 15h6" />
    </svg>
  );
}

export function LogoChallenges({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M3 19l6-10 4 6 3-4 5 8H3z" />
      <path d="M12 4v4M12 4l3 1.5L12 7" />
    </svg>
  );
}

export function LogoBadges({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <circle cx="12" cy="9" r="5" />
      <path d="M9.5 13.5L8 21l4-2 4 2-1.5-7.5" />
    </svg>
  );
}

export function LogoLeaderboard({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <rect x="3" y="13" width="5" height="7" rx="1" />
      <rect x="9.5" y="9" width="5" height="11" rx="1" />
      <rect x="16" y="15" width="5" height="5" rx="1" />
      <path d="M10 6l2-2 2 2" />
    </svg>
  );
}

export function LogoQA({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 3V6z" />
      <path d="M10.5 8.5a1.5 1.5 0 1 1 2.2 1.3c-.5.3-.7.7-.7 1.2" />
      <circle cx="12" cy="13.5" r=".6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function LogoContact({ className }: LogoProps) {
  return (
    <svg {...base(className)}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </svg>
  );
}
