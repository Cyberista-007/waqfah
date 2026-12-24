'use client';

import React, { useMemo } from 'react';
import {
  findAdvancedMatchRanges,
  type MatchedRange,
  type SearchMatchMode,
} from '@/lib/arabic-search';
import { cn } from '@/lib/utils';

interface HighlightedTextProps {
  text: string;
  query?: string;
  matchMode?: SearchMatchMode;
  morph?: boolean;
  ranges?: MatchedRange[];
  className?: string;
  markClassName?: string;
}

/**
 * Safely highlights exact and morphological Arabic matches in plain text using JSX <mark> nodes
 * while preserving original diacritics and punctuation (zero RegExp / zero HTML injection).
 */
export function HighlightedText({
  text,
  query = '',
  matchMode = 'relevance',
  morph = true,
  ranges: explicitRanges,
  className,
  markClassName,
}: HighlightedTextProps) {
  const ranges = useMemo(() => {
    if (!text) return [];
    if (explicitRanges && explicitRanges.length > 0) return explicitRanges;
    if (!query.trim()) return [];
    return findAdvancedMatchRanges(text, query, matchMode, morph);
  }, [text, query, matchMode, morph, explicitRanges]);

  if (!text) return null;
  if (ranges.length === 0) return <span className={className}>{text}</span>;

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  for (let i = 0; i < ranges.length; i++) {
    const [start, end] = ranges[i];
    if (start < cursor || start >= text.length) continue;
    const safeEnd = Math.min(text.length, end);
    if (start > cursor) {
      nodes.push(<React.Fragment key={`t-${i}`}>{text.slice(cursor, start)}</React.Fragment>);
    }
    nodes.push(
      <mark
        key={`m-${i}`}
        className={cn(
          'rounded-[4px] bg-amber-400/30 dark:bg-amber-400/25 text-foreground px-0.5 font-bold ring-1 ring-amber-500/30',
          markClassName
        )}
      >
        {text.slice(start, safeEnd)}
      </mark>
    );
    cursor = safeEnd;
  }

  if (cursor < text.length) {
    nodes.push(<React.Fragment key="tail">{text.slice(cursor)}</React.Fragment>);
  }

  return <span className={className}>{nodes}</span>;
}
