'use client';

import { memo, useMemo } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Play } from 'lucide-react';
import { MediaThumbnail } from '@/components/media-thumbnail';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAudioPlayer } from '@/components/audio-player-provider';
import { formatDuration, getInitials, getVideoIdFromUrl } from '@/lib/utils';
import type { Lecture } from '@/lib/types';

interface LectureEditorialCardProps {
  lecture: Lecture;
  programImageUrl?: string;
  compact?: boolean;
}

function resolveDateLabel(ts: unknown): string {
  if (!ts) return '';
  let d: Date | null = null;
  if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
    d = (ts as { toDate: () => Date }).toDate();
  } else {
    const obj = ts as { seconds?: number; _seconds?: number };
    if (typeof obj.seconds === 'number') d = new Date(obj.seconds * 1000);
    else if (typeof obj._seconds === 'number') d = new Date(obj._seconds * 1000);
    else d = new Date(ts as string | number | Date);
  }
  if (!d || Number.isNaN(d.getTime())) return '';
  return format(d, 'd MMMM yyyy', { locale: ar });
}

function LectureEditorialCardComponent({
  lecture,
  programImageUrl,
  compact = false,
}: LectureEditorialCardProps) {
  const { playTrack, playIframe } = useAudioPlayer();

  const videoId = getVideoIdFromUrl(lecture.youtubeUrl);
  const thumbnailUrl = videoId
    ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`
    : `https://picsum.photos/seed/${lecture.slug}/480/270`;

  const dateLabel = useMemo(
    () => resolveDateLabel(lecture.publishedAt || lecture.createdAt),
    [lecture.publishedAt, lecture.createdAt]
  );

  const handleQuickPlay = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (videoId) {
      playIframe({
        type: 'youtube',
        src: videoId,
        title: lecture.title,
        lectureId: lecture.id,
        seriesId: lecture.seriesId,
        programName: lecture.programName,
        slug: lecture.slug,
      });
    } else if (lecture.audioSrc) {
      playTrack({
        id: lecture.id,
        title: lecture.title,
        audioSrc: lecture.audioSrc,
        imageId: lecture.imageId,
        seriesId: lecture.seriesId,
        seriesSlug: lecture.seriesSlug,
        seriesTitle: lecture.seriesTitle,
        slug: lecture.slug,
        programName: lecture.programName,
      });
    }
  };

  return (
    <article
      className="group relative flex items-start gap-4 p-3 rounded-2xl hover:bg-muted/45 transition-colors"
      dir="rtl"
    >
      {/* Rectangular 16:9 Cover Artwork (Right in RTL) */}
      <div
        className={`relative aspect-video shrink-0 rounded-xl sm:rounded-2xl overflow-hidden bg-muted shadow-sm ${
          compact ? 'w-32 sm:w-36 xl:w-40' : 'w-36 sm:w-44 md:w-48'
        }`}
      >
        <Link
          href={`/lectures/${lecture.slug}`}
          prefetch={false}
          className="absolute inset-0 z-10"
          aria-label={lecture.title}
        />
        <MediaThumbnail
          src={thumbnailUrl}
          videoId={videoId}
          alt={lecture.title}
          fallbackTitle={lecture.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <button
          type="button"
          onClick={handleQuickPlay}
          aria-label={`تشغيل ${lecture.title}`}
          className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
        >
          <span className="w-10 h-10 rounded-full bg-background/90 text-primary flex items-center justify-center shadow-md">
            <Play className="w-4 h-4 fill-current" />
          </span>
        </button>
        {(lecture.duration ?? 0) > 0 && (
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-bold tabular-nums">
            {formatDuration(lecture.duration)}
          </span>
        )}
      </div>

      {/* Editorial Text & Metadata */}
      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2 py-0.5">
        <div className="space-y-1.5">
          <Link href={`/lectures/${lecture.slug}`} prefetch={false} className="block">
            <h3 className="text-base sm:text-lg font-black font-headline text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
              {lecture.title}
            </h3>
          </Link>

          {lecture.description && (
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-2">
              {lecture.description}
            </p>
          )}
        </div>

        <div className="space-y-1 pt-0.5">
          {lecture.programName && (
            <div className="flex items-center gap-2 min-w-0">
              <Avatar className="w-5 h-5 shrink-0 border border-border/60">
                <AvatarImage src={programImageUrl} alt={lecture.programName} />
                <AvatarFallback className="text-[9px] font-bold bg-primary/10 text-primary">
                  {getInitials(lecture.programName)}
                </AvatarFallback>
              </Avatar>
              <span className="text-xs font-bold text-primary truncate">
                {lecture.programName}
              </span>
            </div>
          )}

          {(lecture.seriesTitle || dateLabel) && (
            <p className="text-[11px] sm:text-xs text-muted-foreground/85 truncate">
              {lecture.seriesTitle && (
                <span>
                  في <span className="font-semibold text-foreground/80">{lecture.seriesTitle}</span>
                </span>
              )}
              {lecture.seriesTitle && dateLabel && <span className="mx-1.5">•</span>}
              {dateLabel && <span>{dateLabel}</span>}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

export const LectureEditorialCard = memo(LectureEditorialCardComponent);
