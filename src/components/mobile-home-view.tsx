'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  BookOpenCheck,
  Compass,
  GraduationCap,
  Headphones,
  Layers,
  Mic2,
  Play,
  Podcast,
  Radio,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { MediaThumbnail } from '@/components/media-thumbnail';
import { FavoriteButton } from '@/components/favorite-button';
import { useAudioPlayer } from '@/components/audio-player-provider';
import { useSearch } from '@/components/search-provider';
import { useUser } from '@/firebase';
import { cn, formatDuration, getVideoIdFromUrl } from '@/lib/utils';
import { getPlaceholderImage } from '@/lib/images';
import type { Lecture, Program, Series } from '@/lib/types';

interface MobileHomeViewProps {
  latestLectures: Lecture[];
  topPrograms: Program[];
  latestSeries: Series[];
  hijriDate?: string;
  timeGreeting?: string;
  onOpenAbout?: () => void;
}

type CircleCategory = 'all' | 'lectures' | 'series' | 'programs' | 'books';
type SegmentMode = 'lectures' | 'series';
type SortMode = 'latest' | 'popular';

const QUICK_PORTALS = [
  { href: '/quran', label: 'المصحف', icon: BookOpenCheck, color: 'text-emerald-500 bg-emerald-500/10' },
  { href: '/books', label: 'الكتب', icon: BookOpen, color: 'text-amber-500 bg-amber-500/10' },
  { href: '/hadith', label: 'الحديث', icon: Layers, color: 'text-blue-500 bg-blue-500/10' },
  { href: '/adhkar', label: 'الأذكار', icon: Headphones, color: 'text-cyan-500 bg-cyan-500/10' },
  { href: '/seerah', label: 'السيرة', icon: Compass, color: 'text-rose-500 bg-rose-500/10' },
  { href: '/aqeedah', label: 'العقيدة', icon: ShieldCheck, color: 'text-indigo-500 bg-indigo-500/10' },
  { href: '/podcasts', label: 'البودكاست', icon: Mic2, color: 'text-violet-500 bg-violet-500/10' },
  { href: '/radio', label: 'الإذاعة', icon: Radio, color: 'text-teal-500 bg-teal-500/10' },
];

const DESKTOP_EXTRA_CIRCLES = [
  { href: '/quran', label: 'المصحف', icon: BookOpenCheck },
  { href: '/hadith', label: 'الحديث', icon: Layers },
  { href: '/adhkar', label: 'الأذكار', icon: Headphones },
  { href: '/seerah', label: 'السيرة', icon: Compass },
  { href: '/aqeedah', label: 'العقيدة', icon: ShieldCheck },
];

export function MobileHomeView({
  latestLectures = [],
  topPrograms = [],
  latestSeries = [],
  hijriDate,
  timeGreeting,
  onOpenAbout,
}: MobileHomeViewProps) {
  const { user } = useUser();
  const { openSearch } = useSearch();
  const { playTrack, playIframe } = useAudioPlayer();

  const [activeCircle, setActiveCircle] = useState<CircleCategory>('all');
  const [segmentMode, setSegmentMode] = useState<SegmentMode>('lectures');
  const [sortMode, setSortMode] = useState<SortMode>('latest');

  const userName = user?.displayName || 'طالب العلم';

  const handleCircleSelect = (id: CircleCategory) => {
    setActiveCircle(id);
    if (id === 'series' || id === 'programs') {
      setSegmentMode('series');
    } else if (id === 'lectures' || id === 'all') {
      setSegmentMode('lectures');
    }
  };

  const featuredLectures = useMemo(() => {
    const list = [...latestLectures];
    if (sortMode === 'popular') {
      list.sort(
        (a, b) =>
          (b.youtubeViewCount || b.viewCount || 0) - (a.youtubeViewCount || a.viewCount || 0)
      );
    }
    return list.slice(0, 8);
  }, [latestLectures, sortMode]);

  const handleQuickPlay = (lecture: Lecture) => {
    const videoId = getVideoIdFromUrl(lecture.youtubeUrl);
    if (videoId) {
      playIframe({
        type: 'youtube',
        src: videoId,
        title: lecture.title,
        lectureId: lecture.id,
        programName: lecture.programName,
        slug: lecture.slug,
      });
      return;
    }
    if (lecture.audioSrc) {
      playTrack({
        id: lecture.id,
        title: lecture.title,
        audioSrc: lecture.audioSrc,
        imageId: lecture.imageId,
        slug: lecture.slug,
        programName: lecture.programName || 'وقفة',
        youtubeUrl: lecture.youtubeUrl,
      });
    }
  };

  const showSeriesOrPrograms =
    segmentMode === 'series' || activeCircle === 'series' || activeCircle === 'programs';

  return (
    <section
      id="hero"
      className="container mx-auto w-full max-w-full overflow-x-clip px-4 pt-3 md:pt-6 pb-2 space-y-5 md:space-y-6"
      dir="rtl"
    >
      {/* 1. Greeting Header + Search Bar + Filter Button (Unified Mobile & Desktop) */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 md:rounded-3xl md:bg-card md:border md:border-border md:px-6 md:py-4 md:shadow-sm">
        {/* Greeting + Hijri Date */}
        <div className="flex items-center justify-between md:justify-start gap-3">
          <Link
            href={user ? '/profile' : '/auth/login'}
            className="flex items-center gap-3 min-w-0"
          >
            <div className="w-11 h-11 md:w-12 md:h-12 rounded-full overflow-hidden border-2 border-primary/25 bg-primary/10 flex items-center justify-center shrink-0">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={userName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <UserIcon className="w-5 h-5 text-primary" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold text-muted-foreground leading-none">
                  أهلاً بك 👋
                </p>
                {timeGreeting && (
                  <span className="hidden lg:inline text-[11px] font-bold text-muted-foreground/80">
                    • {timeGreeting}
                  </span>
                )}
              </div>
              <p className="text-sm md:text-base font-black font-headline text-foreground truncate mt-1">
                {userName}
              </p>
            </div>
          </Link>

          {hijriDate && (
            <div className="px-3 py-1.5 rounded-full bg-card md:bg-muted/60 border border-border text-[11px] font-bold text-primary shrink-0 shadow-sm md:shadow-none">
              {hijriDate}
            </div>
          )}
        </div>

        {/* Search Bar + Filter Sheet Trigger */}
        <div className="flex items-center gap-2.5 w-full md:max-w-md lg:max-w-lg">
          <button
            type="button"
            onClick={openSearch}
            className="flex-1 h-11 rounded-2xl bg-card md:bg-muted/40 border border-border px-3.5 flex items-center gap-2.5 text-right shadow-sm md:shadow-none hover:border-primary/40 active:scale-[0.99] transition-all"
          >
            <Search className="w-4 h-4 text-muted-foreground shrink-0" />
            <span className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
              ابحث عن محاضرة، سلسلة، كتاب، أو شيخ...
            </span>
          </button>

          <Sheet>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="تصفية سريعة وأقسام المنصة"
                className="w-11 h-11 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-sm hover:bg-primary/90 active:scale-95 transition-all"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              className="inset-x-0 w-full max-w-none rounded-t-3xl bg-card border-border p-5"
              dir="rtl"
            >
              <SheetHeader className="text-right pl-8 pb-4 border-b border-border">
                <SheetTitle className="text-base font-black font-headline text-foreground">
                  الوصول السريع والأقسام
                </SheetTitle>
              </SheetHeader>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-3 pt-4 pb-2 max-w-4xl mx-auto">
                {QUICK_PORTALS.map((portal) => {
                  const Icon = portal.icon;
                  return (
                    <SheetClose asChild key={portal.href}>
                      <Link
                        href={portal.href}
                        className="flex flex-col items-center gap-2 p-2.5 rounded-2xl bg-muted/40 border border-border/70 hover:border-primary/40 active:scale-95 transition-all"
                      >
                        <div
                          className={cn(
                            'w-10 h-10 rounded-full flex items-center justify-center',
                            portal.color
                          )}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-bold text-foreground">{portal.label}</span>
                      </Link>
                    </SheetClose>
                  );
                })}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* 2. Circular Category Icons Strip (5 on mobile, 10 on desktop) */}
      <div className="grid grid-cols-5 md:flex md:flex-wrap md:items-center md:justify-center gap-2 md:gap-5 lg:gap-7">
        {[
          { id: 'all' as CircleCategory, label: 'الكل', icon: Sparkles },
          { id: 'lectures' as CircleCategory, label: 'محاضرات', icon: Headphones },
          { id: 'series' as CircleCategory, label: 'السلاسل', icon: Layers },
          { id: 'programs' as CircleCategory, label: 'البرامج', icon: Podcast },
          { id: 'books' as CircleCategory, label: 'الكتب', icon: BookOpen, href: '/books' },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = activeCircle === item.id;

          if (item.href) {
            return (
              <Link
                key={item.id}
                href={item.href}
                className="flex flex-col items-center gap-1.5 group md:min-w-[64px]"
              >
                <span className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-card border border-border flex items-center justify-center text-foreground/80 shadow-sm group-hover:border-primary/40 group-hover:text-primary group-active:scale-95 transition-all">
                  <Icon className="w-5 h-5 md:w-6 md:h-6" />
                </span>
                <span className="text-[11px] md:text-xs font-bold text-muted-foreground group-hover:text-foreground truncate max-w-full">
                  {item.label}
                </span>
              </Link>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleCircleSelect(item.id)}
              className="flex flex-col items-center gap-1.5 md:min-w-[64px]"
            >
              <span
                className={cn(
                  'w-12 h-12 md:w-14 md:h-14 rounded-full flex items-center justify-center border transition-all shadow-sm cursor-pointer',
                  isActive
                    ? 'bg-primary text-primary-foreground border-primary scale-105 shadow-md'
                    : 'bg-card text-foreground/80 border-border hover:border-primary/40 hover:text-primary'
                )}
              >
                <Icon className="w-5 h-5 md:w-6 md:h-6" />
              </span>
              <span
                className={cn(
                  'text-[11px] md:text-xs truncate max-w-full transition-colors',
                  isActive ? 'font-black text-primary' : 'font-bold text-muted-foreground'
                )}
              >
                {item.label}
              </span>
            </button>
          );
        })}

        {/* Desktop-only direct category circles */}
        {DESKTOP_EXTRA_CIRCLES.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="hidden md:flex flex-col items-center gap-1.5 group min-w-[64px]"
            >
              <span className="w-14 h-14 rounded-full bg-card border border-border flex items-center justify-center text-foreground/80 shadow-sm group-hover:border-primary/40 group-hover:text-primary transition-all">
                <Icon className="w-6 h-6" />
              </span>
              <span className="text-xs font-bold text-muted-foreground group-hover:text-foreground truncate">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>

      {/* 3. Highlight Action Banner + Desktop Quick Portals Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 relative overflow-hidden rounded-3xl bg-gradient-to-l from-primary via-primary to-primary/80 text-primary-foreground p-5 sm:p-7 shadow-md flex items-center justify-between gap-4">
          <div className="space-y-2.5 relative z-10 flex-1">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-primary-foreground/15 border border-primary-foreground/25 text-[11px] font-bold">
              وقف علمي رقمي • بلا إعلانات
            </span>
            <h1 className="text-base sm:text-2xl font-black font-headline leading-snug">
              ابدأ مسارك العلمي{' '}
              <span className="underline decoration-primary-foreground/50">مجاناً</span>
            </h1>
            <p className="text-[11px] sm:text-sm font-medium text-primary-foreground/85 leading-relaxed max-w-lg">
              منهجية واضحة في القرآن الكريم والحديث النبوي والعقيدة والتزكية لنخبة من العلماء والمشايخ.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button
                asChild
                size="sm"
                className="h-9 sm:h-10 rounded-full px-5 bg-background text-foreground hover:bg-background/90 font-black text-xs sm:text-sm shadow-sm"
              >
                <Link href="/pathways">ابدأ رحلتك الآن</Link>
              </Button>
              {onOpenAbout && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={onOpenAbout}
                  className="hidden sm:inline-flex h-10 rounded-full px-4 bg-primary-foreground/15 hover:bg-primary-foreground/25 text-primary-foreground font-bold text-xs sm:text-sm"
                >
                  التعريف بـ وقفة
                </Button>
              )}
            </div>
          </div>

          <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl sm:rounded-3xl bg-primary-foreground/15 border border-primary-foreground/25 flex items-center justify-center shrink-0 relative z-10">
            <GraduationCap className="w-8 h-8 sm:w-12 sm:h-12 text-primary-foreground" />
          </div>
        </div>

        {/* Desktop Quick Portals Card (beside Promo Banner) */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between rounded-3xl bg-card border border-border p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black font-headline text-foreground">بوابات المنصة</h2>
            <Link href="/sciences-tree" className="text-xs font-bold text-primary hover:underline">
              شجرة العلوم
            </Link>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {QUICK_PORTALS.map((portal) => {
              const Icon = portal.icon;
              return (
                <Link
                  key={portal.href}
                  href={portal.href}
                  className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-muted/60 transition-colors group"
                >
                  <div
                    className={cn(
                      'w-10 h-10 rounded-full flex items-center justify-center group-hover:scale-105 transition-transform',
                      portal.color
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-foreground/90">{portal.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Segmented Switch + Sort Button */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center p-1 rounded-full bg-card border border-border shadow-sm">
          <button
            type="button"
            onClick={() => {
              setSegmentMode('lectures');
              if (activeCircle === 'series' || activeCircle === 'programs') {
                setActiveCircle('lectures');
              }
            }}
            className={cn(
              'px-3.5 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer',
              !showSeriesOrPrograms
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            المحاضرات
          </button>
          <button
            type="button"
            onClick={() => setSegmentMode('series')}
            className={cn(
              'px-3.5 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer',
              showSeriesOrPrograms
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            السلاسل والبرامج
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSortMode((prev) => (prev === 'latest' ? 'popular' : 'latest'))}
          className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-card border border-border text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5 shadow-sm hover:border-primary/40 transition-colors cursor-pointer"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-primary" />
          <span>{sortMode === 'latest' ? 'الأحدث' : 'الأكثر مشاهدة'}</span>
        </button>
      </div>

      {/* 5. Featured Showcase (Horizontal Swipe on Mobile, 4-Col Grid on Desktop) */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-xl font-black font-headline text-foreground">
            {activeCircle === 'programs'
              ? 'أبرز البرامج والقنوات'
              : showSeriesOrPrograms
              ? 'أحدث السلاسل العلمية'
              : 'مختارات لك'}
          </h2>
          <Link
            href={
              activeCircle === 'programs'
                ? '/programs'
                : showSeriesOrPrograms
                ? '/series'
                : '/lectures'
            }
            className="text-xs sm:text-sm font-bold text-primary flex items-center gap-1 hover:underline"
          >
            <span>عرض الكل</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        {activeCircle === 'programs' ? (
          <div className="flex gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-5 md:overflow-visible md:pb-0">
            {topPrograms.slice(0, 8).map((prog) => {
              const placeholder = getPlaceholderImage(prog.imageId);
              const imgSrc = prog.imageUrl || placeholder?.imageUrl;
              return (
                <Link
                  key={prog.id}
                  href={`/programs/${prog.slug}`}
                  className="w-[74vw] max-w-[270px] md:w-full md:max-w-none shrink-0 snap-start rounded-3xl overflow-hidden bg-card border border-border shadow-sm hover:border-primary/40 hover:shadow-md transition-all group"
                >
                  <div className="relative h-40 md:h-44 bg-muted overflow-hidden">
                    <MediaThumbnail
                      src={imgSrc}
                      alt={prog.name}
                      fallbackTitle={prog.name}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-bold">
                      قناة علمية
                    </span>
                    <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-primary text-primary-foreground text-[11px] font-black shadow group-hover:scale-105 transition-transform">
                      تصفح القناة
                    </span>
                  </div>
                  <div className="p-3.5 space-y-0.5">
                    <h3 className="text-sm font-black font-headline text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                      {prog.name}
                    </h3>
                    <p className="text-[11px] text-muted-foreground line-clamp-1">
                      {prog.bio || 'دروس ومحاضرات متسلسلة'}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : showSeriesOrPrograms ? (
          <div className="flex gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-5 md:overflow-visible md:pb-0">
            {latestSeries.slice(0, 8).map((ser) => {
              const placeholder = getPlaceholderImage(ser.imageId);
              return (
                <Link
                  key={ser.id}
                  href={`/series/${ser.slug}`}
                  className="w-[78vw] max-w-[290px] md:w-full md:max-w-none shrink-0 snap-start rounded-3xl overflow-hidden bg-card border border-border shadow-sm hover:border-primary/40 hover:shadow-md transition-all group"
                >
                  <div className="relative h-44 bg-muted overflow-hidden">
                    <MediaThumbnail
                      src={placeholder?.imageUrl}
                      alt={ser.title}
                      fallbackTitle={ser.title}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-bold">
                      {ser.lectureCount || 0} درس
                    </span>
                    <span className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-black shadow-lg group-hover:scale-105 transition-transform whitespace-nowrap">
                      استعراض السلسلة
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1">
                    <h3 className="text-sm font-black font-headline text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                      {ser.title}
                    </h3>
                    <p className="text-[11px] text-muted-foreground line-clamp-1">
                      {ser.programName || 'سلسلة علمية'}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="flex gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-5 md:overflow-visible md:pb-0">
            {featuredLectures.map((lecture) => {
              const videoId = getVideoIdFromUrl(lecture.youtubeUrl);
              const placeholder = getPlaceholderImage(lecture.imageId);
              const thumbSrc = videoId
                ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
                : placeholder?.imageUrl;

              return (
                <div
                  key={lecture.id}
                  className="w-[82vw] max-w-[310px] md:w-full md:max-w-none shrink-0 snap-start rounded-3xl overflow-hidden bg-card border border-border shadow-sm hover:border-primary/40 hover:shadow-md transition-all flex flex-col group"
                >
                  <div className="relative h-44 bg-muted overflow-hidden">
                    <MediaThumbnail
                      src={thumbSrc}
                      videoId={videoId}
                      alt={lecture.title}
                      fallbackTitle={lecture.title}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                    {/* Top-right duration badge */}
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-bold">
                      {formatDuration(lecture.duration)}
                    </span>

                    {/* Top-left quick action circles */}
                    <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5 z-10">
                      <button
                        type="button"
                        onClick={() => handleQuickPlay(lecture)}
                        aria-label="تشغيل سريع"
                        className="w-8 h-8 rounded-full bg-black/55 hover:bg-primary backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                      <FavoriteButton
                        lectureId={lecture.id}
                        className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white"
                      />
                    </div>

                    {/* Center-bottom primary pill action */}
                    <Link
                      href={`/lectures/${lecture.slug}`}
                      className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-black shadow-lg whitespace-nowrap hover:scale-105 transition-transform"
                    >
                      عرض المحاضرة
                    </Link>
                  </div>

                  <Link href={`/lectures/${lecture.slug}`} className="p-3.5 space-y-1 block">
                    <h3 className="text-sm font-black font-headline text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                      {lecture.title}
                    </h3>
                    <p className="text-[11px] text-muted-foreground line-clamp-1">
                      {lecture.programName || 'منصة وقفة العلمية'}
                    </p>
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 6. Mobile Quick Portal Strip (hidden on lg+ where it sits alongside promo banner) */}
      <div className="lg:hidden rounded-3xl bg-card border border-border p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black font-headline text-foreground">بوابات المنصة</h2>
          <Link href="/sciences-tree" className="text-[11px] font-bold text-primary">
            شجرة العلوم
          </Link>
        </div>
        <div className="grid grid-cols-4 gap-2.5">
          {QUICK_PORTALS.map((portal) => {
            const Icon = portal.icon;
            return (
              <Link
                key={portal.href}
                href={portal.href}
                className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-muted/50 active:scale-95 transition-transform"
              >
                <div
                  className={cn(
                    'w-10 h-10 rounded-full flex items-center justify-center',
                    portal.color
                  )}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[11px] font-bold text-foreground/90">{portal.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
