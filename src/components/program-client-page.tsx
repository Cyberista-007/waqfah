'use client';

import type { Program, Lecture, Series, ListenHistoryItem, Playlist } from '@/lib/types';
import { LectureCard } from '@/components/lecture-card';
import { SeriesCard } from '@/components/series-card';
import {
  Play,
  Sparkles,
  ChevronLeft,
  Clapperboard,
  ListVideo,
  Video,
  Clock,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ShortsCarousel } from '@/components/ShortsCarousel';
import { motion, Variants } from 'framer-motion';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';
import { cn, getVideoIdFromUrl, isShortLecture } from '@/lib/utils';
import { Html5Player } from '@/components/html5-player';
import { useCollection, useUser } from '@/firebase';

const sectionVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.45, ease: 'easeOut' },
  }),
};

function SectionHeader({
  title,
  subtitle,
  viewAllHref,
  icon: Icon,
  pastel = 'bento-pastel-sky',
}: {
  title: string;
  subtitle?: string;
  viewAllHref?: string;
  icon: React.ElementType;
  pastel?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'w-10 h-10 rounded-full border flex items-center justify-center shrink-0',
            pastel
          )}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-black font-headline text-foreground tracking-tight leading-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm text-muted-foreground font-medium mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {viewAllHref && (
        <Link
          href={viewAllHref}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-border bg-card hover:border-primary/40 hover:bg-muted/50 text-xs sm:text-sm font-bold text-primary transition-all group"
        >
          <span>عرض الكل</span>
          <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
        </Link>
      )}
    </div>
  );
}

export function ProgramClientPage({
  program,
  lectures,
  series,
}: {
  program: Program;
  lectures: Lecture[];
  series: Series[];
}) {
  const { shorts, regularLectures } = useMemo(() => {
    const shortsArr: Lecture[] = [];
    const regularArr: Lecture[] = [];
    lectures.forEach((l) => {
      if (isShortLecture(l)) shortsArr.push(l);
      else regularArr.push(l);
    });
    return { shorts: shortsArr, regularLectures: regularArr };
  }, [lectures]);

  const defaultFeatured = useMemo(
    () => regularLectures.find((l) => !!l.youtubeUrl) || null,
    [regularLectures]
  );

  const [selectedLectureId, setSelectedLectureId] = useState<string | null>(null);

  const activeLecture = useMemo(() => {
    if (selectedLectureId) {
      const found = regularLectures.find((l) => l.id === selectedLectureId && !!l.youtubeUrl);
      if (found) return found;
    }
    return defaultFeatured;
  }, [selectedLectureId, regularLectures, defaultFeatured]);

  const activeVideoId = activeLecture ? getVideoIdFromUrl(activeLecture.youtubeUrl) : null;

  const { user } = useUser();
  const listenHistoryPath = user ? `users/${user.uid}/listenHistory` : null;
  const { data: listenHistory } = useCollection<ListenHistoryItem>(listenHistoryPath);

  const playlistsPath = user ? `users/${user.uid}/playlists` : null;
  const { data: playlists } = useCollection<Playlist>(playlistsPath);

  const hasContent = shorts.length > 0 || regularLectures.length > 0 || series.length > 0;

  if (!hasContent) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bento-card text-center py-24 px-6"
      >
        <div className="w-16 h-16 mx-auto mb-5 rounded-full bento-pastel-sky border flex items-center justify-center">
          <Sparkles className="w-8 h-8" />
        </div>
        <p className="text-xl font-black text-foreground mb-2">لا يوجد محتوى حالياً</p>
        <p className="text-sm text-muted-foreground font-medium">
          ترقّب الجديد قريباً من هذه القناة!
        </p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-12" dir="rtl">
      {/* ── FEATURED LECTURE BENTO PLAYER & PLAYLIST ── */}
      {activeLecture && activeVideoId && (
        <motion.section
          custom={0}
          variants={sectionVariants}
          initial="hidden"
          animate="visible"
        >
          <SectionHeader
            title="أحدث المحاضرات"
            subtitle="ابدأ المشاهدة مباشرةً أو اختر من قائمة التشغيل"
            icon={Play}
            pastel="bento-pastel-mint"
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Player Card */}
            <div className="lg:col-span-8 bento-card p-3 sm:p-4 flex flex-col gap-3">
              <div className="rounded-2xl overflow-hidden bg-black">
                <Html5Player
                  videoId={activeVideoId}
                  title={activeLecture.title}
                  thumbnailUrl={`https://img.youtube.com/vi/${activeVideoId}/maxresdefault.jpg`}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-1">
                <div className="min-w-0 flex-1">
                  <h3 className="text-base sm:text-lg font-black text-foreground line-clamp-1">
                    {activeLecture.title}
                  </h3>
                  {activeLecture.duration > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-semibold mt-1">
                      <Clock className="w-3.5 h-3.5 text-primary" />
                      <span>
                        {Math.floor(activeLecture.duration / 60)} دقيقة
                      </span>
                    </div>
                  )}
                </div>
                <Link
                  href={`/lectures/${activeLecture.slug}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground text-xs font-bold transition-colors shrink-0"
                >
                  <span>صفحة المحاضرة</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Playlist Bento Sidebar */}
            <div className="lg:col-span-4 bento-card flex flex-col overflow-hidden h-[380px] lg:h-auto lg:max-h-[540px]">
              <div className="px-4 py-3.5 border-b border-border flex items-center justify-between bg-muted/30">
                <span className="text-xs font-black text-foreground">
                  قائمة التشغيل
                </span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                  {regularLectures.slice(0, 8).length} محاضرة
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                {regularLectures.slice(0, 8).map((lecture) => {
                  const vid = getVideoIdFromUrl(lecture.youtubeUrl);
                  const thumb = vid
                    ? `https://img.youtube.com/vi/${vid}/mqdefault.jpg`
                    : `https://picsum.photos/seed/${lecture.slug}/120/68`;
                  const isActive = lecture.id === activeLecture.id;

                  return (
                    <button
                      key={lecture.id}
                      type="button"
                      onClick={() => {
                        if (vid) setSelectedLectureId(lecture.id);
                      }}
                      className={cn(
                        'w-full text-right flex items-center gap-3 p-2.5 rounded-2xl transition-all border group',
                        isActive
                          ? 'bg-primary/10 border-primary/35 shadow-sm'
                          : 'bg-background/60 hover:bg-muted/60 border-border/50 hover:border-primary/25'
                      )}
                    >
                      <div className="relative shrink-0 w-24 h-14 rounded-xl overflow-hidden bg-muted">
                        <img
                          src={thumb}
                          alt={lecture.title}
                          className="w-full h-full object-cover"
                        />
                        <div
                          className={cn(
                            'absolute inset-0 flex items-center justify-center transition-opacity',
                            isActive
                              ? 'opacity-100 bg-black/45'
                              : 'opacity-0 group-hover:opacity-100 bg-black/40'
                          )}
                        >
                          <Play
                            className={cn(
                              'w-5 h-5',
                              isActive
                                ? 'text-primary fill-primary'
                                : 'text-white fill-white'
                            )}
                          />
                        </div>
                        <span className="absolute bottom-1 right-1 text-[10px] font-bold bg-black/80 text-white px-1.5 py-0.5 rounded-md">
                          {Math.floor((lecture.duration || 0) / 60)}:
                          {String((lecture.duration || 0) % 60).padStart(2, '0')}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p
                          className={cn(
                            'text-xs sm:text-sm font-bold line-clamp-2 leading-snug',
                            isActive
                              ? 'text-primary'
                              : 'text-foreground group-hover:text-primary'
                          )}
                        >
                          {lecture.title}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {regularLectures.length > 8 && (
                <div className="p-3 border-t border-border bg-muted/20">
                  <Link
                    href={`/programs/${program.slug}/lectures`}
                    className="flex items-center justify-center gap-1.5 py-2.5 text-xs sm:text-sm font-bold text-primary hover:bg-primary/10 rounded-xl transition-colors"
                  >
                    <span>عرض جميع المحاضرات</span>
                    <ChevronLeft className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </motion.section>
      )}

      {/* ── SHORTS ── */}
      {shorts.length > 0 && (
        <motion.section
          custom={1}
          variants={sectionVariants}
          initial="hidden"
          animate="visible"
        >
          <SectionHeader
            title="مقاطع قصيرة"
            subtitle={`${shorts.length} مقطع متاح`}
            viewAllHref={shorts.length > 6 ? `/programs/${program.slug}/shorts` : undefined}
            icon={Video}
            pastel="bento-pastel-amber"
          />
          <ShortsCarousel shorts={shorts.slice(0, 12)} />
        </motion.section>
      )}

      {/* ── MORE LECTURES CAROUSEL ── */}
      {regularLectures.length > 1 && (
        <motion.section
          custom={2}
          variants={sectionVariants}
          initial="hidden"
          animate="visible"
        >
          <SectionHeader
            title="المحاضرات"
            subtitle="اكتشف المزيد من المحاضرات العلمية"
            viewAllHref={
              regularLectures.length > 4
                ? `/programs/${program.slug}/lectures`
                : undefined
            }
            icon={Clapperboard}
            pastel="bento-pastel-sky"
          />
          <div className="relative px-1 md:px-0">
            <Carousel
              opts={{ align: 'start', direction: 'rtl', dragFree: true }}
              className="w-full"
            >
              <CarouselContent className="-ml-5 py-2">
                {regularLectures
                  .slice(defaultFeatured ? 1 : 0, defaultFeatured ? 11 : 10)
                  .map((l, i) => (
                    <CarouselItem key={l.id} className="pl-5 basis-auto shrink-0">
                      <div className="w-[84vw] sm:w-[310px] md:w-[330px]">
                        <LectureCard
                          lecture={l}
                          index={i}
                          listenHistory={listenHistory || undefined}
                          playlists={playlists || undefined}
                        />
                      </div>
                    </CarouselItem>
                  ))}
              </CarouselContent>
              <CarouselPrevious className="hidden md:flex -right-4 top-1/2 -translate-y-1/2 bg-card border-border shadow-md" />
              <CarouselNext className="hidden md:flex -left-4 top-1/2 -translate-y-1/2 bg-card border-border shadow-md" />
            </Carousel>
          </div>
        </motion.section>
      )}

      {/* ── SERIES CAROUSEL ── */}
      {series.length > 0 && (
        <motion.section
          custom={3}
          variants={sectionVariants}
          initial="hidden"
          animate="visible"
        >
          <SectionHeader
            title="السلاسل العلمية"
            subtitle="تصفح السلاسل الكاملة والمنظمة"
            viewAllHref={
              series.length > 3 ? `/programs/${program.slug}/series` : undefined
            }
            icon={ListVideo}
            pastel="bento-pastel-lavender"
          />
          <div className="relative px-1 md:px-0">
            <Carousel
              opts={{ align: 'start', direction: 'rtl', dragFree: true }}
              className="w-full"
            >
              <CarouselContent className="-ml-5 py-2">
                {series.slice(0, 10).map((s, i) => (
                  <CarouselItem key={s.id} className="pl-5 basis-auto shrink-0">
                    <div className="w-[84vw] sm:w-[340px] md:w-[360px]">
                      <SeriesCard series={s} index={i} />
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="hidden md:flex -right-4 top-1/2 -translate-y-1/2 bg-card border-border shadow-md" />
              <CarouselNext className="hidden md:flex -left-4 top-1/2 -translate-y-1/2 bg-card border-border shadow-md" />
            </Carousel>
          </div>
        </motion.section>
      )}
    </div>
  );
}
