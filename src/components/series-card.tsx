'use client';

import { memo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpLeft,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  Layers,
  MessageSquare,
  Play,
  Podcast,
  Star,
} from 'lucide-react';

import { useCollection } from '@/firebase';
import { getPlaceholderImage } from '@/lib/images';
import type { Lecture, Series } from '@/lib/types';
import { cn, getVideoIdFromUrl } from '@/lib/utils';

export function isQASeries(series: Pick<Series, 'isQA' | 'category' | 'title' | 'description'>): boolean {
  if (typeof series.isQA === 'boolean') return series.isQA;
  if (series.category && /أسئلة|اسئلة|فتاو|سؤال|qa/i.test(series.category)) return true;
  const text = `${series.title || ''} ${series.description || ''}`;
  return /أسئلة\s+وأجوبة|اسئلة\s+واجوبة|سؤال\s+وجواب|فتاوى|فتوى|إجابات|Q\s*&\s*A|س\/ج/i.test(text);
}

export function isCoreSeries(series: Pick<Series, 'isCore' | 'category'>): boolean {
  if (typeof series.isCore === 'boolean') return series.isCore;
  return Boolean(series.category && /مركزي|تأسيسي|أصول|اصول/i.test(series.category));
}

export function getSeriesYear(series: Pick<Series, 'year' | 'createdAt'>): number | null {
  if (typeof series.year === 'number' && series.year > 1900 && series.year < 2200) {
    return series.year;
  }
  const ts = series.createdAt as unknown;
  if (!ts) return null;
  let ms = 0;
  if (typeof ts === 'string' || typeof ts === 'number') {
    const d = new Date(ts);
    ms = Number.isNaN(d.getTime()) ? 0 : d.getTime();
  } else if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
    ms = (ts as { toDate: () => Date }).toDate().getTime();
  } else if (typeof (ts as { seconds?: number }).seconds === 'number') {
    ms = (ts as { seconds: number }).seconds * 1000;
  }
  return ms > 0 ? new Date(ms).getFullYear() : null;
}

interface SeriesCardProps {
  series: Series;
  index?: number;
  pinnedMessage?: string;
}

const SeriesCardComponent = ({ series, pinnedMessage }: SeriesCardProps) => {
  const placeholder = getPlaceholderImage(series.imageId);
  const shouldFetchThumb = !placeholder?.imageUrl;
  const [imgFailed, setImgFailed] = useState(false);

  const { data: lectures } = useCollection<Lecture>(
    shouldFetchThumb ? 'lectures' : null,
    {
      where: ['seriesId', '==', series.id],
      limit: 1,
      once: true,
    }
  );

  const firstLecture = lectures?.[0];
  const videoId = firstLecture ? getVideoIdFromUrl(firstLecture.youtubeUrl) : null;
  const thumbnailUrl = !imgFailed
    ? placeholder?.imageUrl ||
      (videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : '')
    : '';

  const lectureCount = series.lectureCount || 0;
  const coreBadge = isCoreSeries(series);
  const qaBadge = isQASeries(series);
  const hasTranscriptBadge = Boolean(
    series.hasTranscript || (firstLecture?.transcript && firstLecture.transcript.length > 0)
  );
  const seriesYear = getSeriesYear(series);
  const totalHours =
    typeof series.totalDuration === 'number' && series.totalDuration > 0
      ? Math.max(1, Math.round(series.totalDuration / 3600))
      : null;

  return (
    <Link
      href={`/series/${series.slug}`}
      dir="rtl"
      className="group block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[22px]"
    >
      <article
        className={cn(
          'bento-card relative h-full flex flex-col overflow-hidden p-2.5',
          'hover:-translate-y-0.5'
        )}
      >
        {/* Top Playlist Cover Area */}
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-muted border border-border/50">
          {thumbnailUrl ? (
            <img
              src={thumbnailUrl}
              alt={series.title}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-primary/15 via-muted to-card p-6 text-center">
              <div className="h-12 w-12 rounded-2xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary mb-2">
                <Layers className="h-6 w-6" />
              </div>
              <span className="text-xs font-bold text-muted-foreground">
                سلسلة علمية
              </span>
            </div>
          )}

          {/* Subtle Bottom Scrim for Pill Readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent pointer-events-none" />

          {/* Top Status & Feature Badges */}
          <div className="absolute top-2.5 right-2.5 left-2.5 z-10 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black shadow-sm',
                  series.isCompleted
                    ? 'bento-lime-pill'
                    : 'bg-zinc-900/90 text-white border border-white/15'
                )}
              >
                {series.isCompleted ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <Clock className="h-3 w-3 text-spotlight-accent" />
                )}
                <span>{series.isCompleted ? 'مكتملة' : 'مستمرة'}</span>
              </span>

              {coreBadge && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/95 text-zinc-950 px-2.5 py-1 text-[10px] font-black shadow-sm">
                  <Star className="h-2.5 w-2.5 fill-current" />
                  <span>مادة مركزية</span>
                </span>
              )}

              {qaBadge && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-600/95 text-white px-2.5 py-1 text-[10px] font-black shadow-sm">
                  <HelpCircle className="h-2.5 w-2.5" />
                  <span>أسئلة وأجوبة</span>
                </span>
              )}
            </div>

            {hasTranscriptBadge && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/95 text-white px-2.5 py-1 text-[10px] font-black shadow-sm">
                <FileText className="h-2.5 w-2.5" />
                <span>مفرّغة</span>
              </span>
            )}
          </div>

          {/* Bottom Episode Count & Year Badges */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between gap-2">
            {seriesYear ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/75 border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white/95 shadow-sm tabular-nums">
                <Calendar className="h-3 w-3 text-spotlight-accent" />
                <span>{seriesYear}</span>
              </span>
            ) : (
              <span />
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/80 border border-white/15 px-3 py-1 text-xs font-black text-white shadow-sm tabular-nums">
              <Layers className="h-3.5 w-3.5 text-spotlight-accent" />
              <span>{lectureCount.toLocaleString('ar-EG')} محاضرة</span>
            </span>
          </div>
        </div>

        {/* Body Content */}
        <div className="flex flex-1 flex-col justify-between px-2 pt-3.5 pb-1.5 gap-4">
          <div className="space-y-2">
            {series.programName && (
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bento-pastel-mint border">
                <Podcast className="h-3 w-3 shrink-0" />
                <span className="truncate">{series.programName}</span>
              </div>
            )}

            <h3 className="font-headline text-base sm:text-lg font-black text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
              {series.title}
            </h3>

            <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed line-clamp-2 min-h-[2.4rem]">
              {series.description ||
                'سلسلة علمية ودعوية منظمة تضم مجموعة مترابطة من الدروس والمحاضرات.'}
            </p>

            {pinnedMessage && (
              <div className="mt-2 rounded-xl bg-primary/10 border border-primary/20 px-3 py-2 flex items-start gap-2">
                <MessageSquare className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                <p className="text-[11px] font-medium text-primary line-clamp-2 leading-relaxed">
                  {pinnedMessage}
                </p>
              </div>
            )}
          </div>

          {/* Footer Action Row */}
          <div className="pt-3 border-t border-border/60 flex items-center justify-between text-xs font-bold gap-2">
            <div className="flex items-center gap-2.5 text-muted-foreground tabular-nums min-w-0">
              <span className="inline-flex items-center gap-1 shrink-0">
                <Play className="h-3.5 w-3.5 text-primary fill-primary/20" />
                <span>{lectureCount.toLocaleString('ar-EG')} حلقة</span>
              </span>
              {totalHours !== null && (
                <span className="inline-flex items-center gap-1 shrink-0">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  <span>{totalHours} س</span>
                </span>
              )}
            </div>

            <span className="inline-flex items-center gap-2 text-primary font-black shrink-0">
              <span>تصفح السلسلة</span>
              <span className="bento-arrow-btn !w-7 !h-7">
                <ArrowUpLeft className="h-3.5 w-3.5" />
              </span>
            </span>
          </div>
        </div>
      </article>
    </Link>
  );
};

export const SeriesCard = memo(SeriesCardComponent);
