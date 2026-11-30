'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BookCoverProps {
  src?: string;
  title: string;
  author?: string;
  category?: string;
  className?: string;
  compact?: boolean;
}

const PALETTES = [
  'from-emerald-900 via-emerald-800 to-teal-950',
  'from-amber-900 via-amber-800 to-stone-950',
  'from-slate-800 via-slate-900 to-zinc-950',
  'from-sky-900 via-blue-900 to-slate-950',
  'from-rose-900 via-rose-950 to-stone-950',
  'from-indigo-900 via-indigo-950 to-slate-950',
];

function pickPalette(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return PALETTES[Math.abs(hash) % PALETTES.length];
}

/**
 * Renders a book cover image with `no-referrer` and automatically falls back
 * to a classic Arabic typographic hardcover design if missing or failed.
 */
export function BookCover({
  src,
  title,
  author,
  category,
  className,
  compact = false,
}: BookCoverProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const palette = pickPalette(title || category || 'waqfah');

  if (!src || failed) {
    return (
      <div
        className={cn(
          'relative w-full h-full overflow-hidden bg-gradient-to-br text-white select-none flex flex-col justify-between',
          palette,
          compact ? 'p-2.5' : 'p-4',
          className
        )}
      >
        {/* Right spine shading (RTL book binding) */}
        <div className="absolute inset-y-0 right-0 w-2.5 bg-gradient-to-l from-black/45 via-black/15 to-transparent pointer-events-none" />
        {/* Ornamental double frame */}
        <div
          className={cn(
            'absolute border border-amber-200/25 rounded-lg pointer-events-none',
            compact ? 'inset-1.5' : 'inset-2.5'
          )}
        />

        <div className="relative z-10 flex items-center justify-between gap-1">
          {category && !compact ? (
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-amber-100/90 truncate max-w-[85%]">
              {category}
            </span>
          ) : (
            <span />
          )}
          <BookOpen className={cn('text-amber-200/70 shrink-0', compact ? 'w-3.5 h-3.5' : 'w-4 h-4')} />
        </div>

        <div className="relative z-10 my-auto text-center px-1 space-y-1">
          <p
            className={cn(
              'font-headline font-black leading-snug text-amber-50 line-clamp-3',
              compact ? 'text-[10px]' : 'text-xs sm:text-sm'
            )}
          >
            {title}
          </p>
        </div>

        <div className="relative z-10 text-center">
          {!compact && author && (
            <p className="text-[10px] font-medium text-amber-100/75 truncate">{author}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`غلاف كتاب ${title}`}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('w-full h-full object-cover', className)}
    />
  );
}
