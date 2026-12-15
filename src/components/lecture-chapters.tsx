'use client';

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ListVideo, ChevronDown, ChevronUp, Search, Play, Clock } from 'lucide-react';
import { cn, formatDuration } from '@/lib/utils';
import { formatCompactTimestamp, normalizeArabicForSearch } from '@/lib/transcript-utils';
import type { LectureChapter } from '@/lib/types';

interface LectureChaptersProps {
  chapters: LectureChapter[];
  currentTime?: number;
  totalDuration?: number;
  onSeek?: (time: number) => void;
  variant?: 'card' | 'tab';
  className?: string;
}

export function LectureChapters({
  chapters,
  currentTime = 0,
  totalDuration = 0,
  onSeek,
  variant = 'card',
  className,
}: LectureChaptersProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [filterQuery, setFilterQuery] = useState('');

  const sorted = useMemo(
    () => [...(chapters || [])].sort((a, b) => a.startTime - b.startTime),
    [chapters]
  );

  const filtered = useMemo(() => {
    const q = normalizeArabicForSearch(filterQuery.trim());
    if (!q) return sorted.map((ch, idx) => ({ ch, originalIndex: idx }));
    return sorted
      .map((ch, idx) => ({ ch, originalIndex: idx }))
      .filter(({ ch }) => normalizeArabicForSearch(ch.title).includes(q));
  }, [sorted, filterQuery]);

  if (!chapters || chapters.length === 0) {
    if (variant === 'tab') {
      return (
        <div
          className="p-8 sm:p-10 text-center border-2 border-dashed border-border rounded-3xl bg-muted/20 space-y-2"
          dir="rtl"
        >
          <ListVideo className="w-10 h-10 text-muted-foreground/40 mx-auto" />
          <p className="text-foreground font-bold text-base">لا يوجد فهرس محاور لهذه الحلقة حالياً.</p>
          <p className="text-xs text-muted-foreground">
            عند إضافة فصول أو أوقات مقسمة في وصف المقطع، ستظهر هنا تلقائياً لسهولة التنقل.
          </p>
        </div>
      );
    }
    return null;
  }

  const activeIdx = sorted.reduce((acc, ch, idx) => {
    return currentTime >= ch.startTime ? idx : acc;
  }, 0);

  const listContent = (
    <div className="space-y-3" dir="rtl">
      {variant === 'tab' && sorted.length > 5 && (
        <div className="flex items-center gap-2.5 bg-muted/40 border border-border rounded-xl px-3 py-2">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="ابحث في محاور الفهرس..."
            className="flex-1 bg-transparent border-none outline-none text-sm text-foreground placeholder:text-muted-foreground/70"
          />
        </div>
      )}

      <div className={cn(variant === 'tab' ? 'space-y-2' : 'pb-2 divide-y divide-border/30')}>
        {filtered.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-6">
            لا توجد محاور مطابقة للبحث.
          </p>
        ) : (
          filtered.map(({ ch: chapter, originalIndex: idx }) => {
            const isActive = idx === activeIdx;
            const nextChapter = sorted[idx + 1];
            const chapterEnd = nextChapter
              ? nextChapter.startTime
              : totalDuration > chapter.startTime
                ? totalDuration
                : undefined;
            const chapterDuration = chapterEnd ? chapterEnd - chapter.startTime : undefined;
            const progressPct =
              isActive && chapterDuration && chapterDuration > 0
                ? Math.max(0, Math.min(100, ((currentTime - chapter.startTime) / chapterDuration) * 100))
                : 0;

            return (
              <motion.button
                key={`${chapter.startTime}-${idx}`}
                type="button"
                onClick={() => onSeek?.(chapter.startTime)}
                whileHover={{ x: -3 }}
                whileTap={{ scale: 0.99 }}
                className={cn(
                  'relative w-full flex items-center gap-3.5 text-right transition-all cursor-pointer overflow-hidden',
                  variant === 'tab'
                    ? 'p-3.5 sm:p-4 rounded-2xl border'
                    : 'px-5 py-3.5 hover:bg-muted/40',
                  variant === 'tab' &&
                    (isActive
                      ? 'bg-primary/10 border-primary/40 shadow-sm'
                      : 'bg-card/70 border-border/60 hover:border-border hover:bg-card'),
                  variant === 'card' && isActive && 'bg-primary/10'
                )}
              >
                {/* Chapter Number / Active Play Badge (`01`, `02`, ...) */}
                <div
                  className={cn(
                    'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-xs font-black tabular-nums transition-all',
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-md shadow-primary/25'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  {isActive ? (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <span>{String(idx + 1).padStart(2, '0')}</span>
                  )}
                </div>

                {/* Title + Meta */}
                <div className="flex-1 min-w-0 space-y-1">
                  <p
                    className={cn(
                      'text-sm leading-snug',
                      variant === 'tab' ? 'line-clamp-2' : 'truncate',
                      isActive ? 'font-black text-primary' : 'font-bold text-foreground/90'
                    )}
                  >
                    {chapter.title}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1 font-mono font-bold tabular-nums px-2 py-0.5 rounded-md bg-muted/80 text-foreground/80">
                      <Clock className="w-3 h-3 text-primary" />
                      {formatCompactTimestamp(chapter.startTime)}
                    </span>
                    {chapterDuration && chapterDuration > 0 && (
                      <span className="tabular-nums opacity-75">
                        المدة: {formatDuration(chapterDuration)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Active Chapter Live Progress Bar */}
                {isActive && progressPct > 0 && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary/15">
                    <div
                      className="h-full bg-primary transition-all duration-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                )}
              </motion.button>
            );
          })
        )}
      </div>
    </div>
  );

  if (variant === 'tab') {
    return <div className={className}>{listContent}</div>;
  }

  return (
    <div
      className={cn(
        'rounded-2xl border border-border/50 bg-card/60 backdrop-blur-sm overflow-hidden',
        className
      )}
    >
      <button
        type="button"
        onClick={() => setIsExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-muted/30 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
            <ListVideo className="w-4 h-4 text-primary" />
          </div>
          <div className="text-right">
            <p className="font-bold text-sm">فهرس المحاضرة</p>
            <p className="text-[11px] text-muted-foreground">{chapters.length} محور</p>
          </div>
        </div>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>

      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            {listContent}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
