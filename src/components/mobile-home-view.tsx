'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpDown,
  ArrowUpLeft,
  BookOpen,
  BookOpenCheck,
  Compass,
  Flag,
  GraduationCap,
  Headphones,
  Layers,
  Mic2,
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
import { LectureCard } from '@/components/lecture-card';
import { SeriesCard } from '@/components/series-card';
import { useSearch } from '@/components/search-provider';
import { useUser } from '@/firebase';
import { cn } from '@/lib/utils';
import { SECTION_LOGO_ITEMS } from '@/components/section-logos';
import { getPlaceholderImage } from '@/lib/images';
import type { Lecture, ListenHistoryItem, Playlist, Program, Series } from '@/lib/types';

interface MobileHomeViewProps {
  latestLectures: Lecture[];
  topPrograms: Program[];
  latestSeries: Series[];
  listenHistory?: ListenHistoryItem[] | null;
  playlists?: Playlist[] | null;
  hijriDate?: string;
  timeGreeting?: string;
  onOpenAbout?: () => void;
}

type CircleCategory = 'all' | 'lectures' | 'series' | 'programs' | 'books';
type SegmentMode = 'lectures' | 'series';
type SortMode = 'latest' | 'popular';

const QUICK_PORTALS = [
  { href: '/quran', label: 'المصحف', icon: BookOpenCheck, color: 'bento-pastel-mint border' },
  { href: '/books', label: 'الكتب', icon: BookOpen, color: 'bento-pastel-amber border' },
  { href: '/hadith', label: 'الحديث', icon: Layers, color: 'bento-pastel-sky border' },
  { href: '/adhkar', label: 'الأذكار', icon: Headphones, color: 'bento-pastel-lavender border' },
  { href: '/seerah', label: 'السيرة', icon: Compass, color: 'bento-pastel-peach border' },
  { href: '/aqeedah', label: 'العقيدة', icon: ShieldCheck, color: 'bento-pastel-sky border' },
  { href: '/podcasts', label: 'البودكاست', icon: Mic2, color: 'bento-pastel-lavender border' },
  { href: '/radio', label: 'الإذاعة', icon: Radio, color: 'bento-pastel-mint border' },
];

const DESKTOP_EXTRA_CIRCLES = [
  { href: '/quran', label: 'المصحف', icon: BookOpenCheck },
  { href: '/hadith', label: 'الحديث', icon: Layers },
  { href: '/adhkar', label: 'الأذكار', icon: Headphones },
  { href: '/seerah', label: 'السيرة', icon: Compass },
  { href: '/aqeedah', label: 'العقيدة', icon: ShieldCheck },
  { href: '/palestine', label: 'فلسطين', icon: Flag },
];

function DraggableLogoRow({
  items,
  rowIdx,
  reverse = false,
}: {
  items: { href: string; label: string; logo: string }[];
  rowIdx: number;
  reverse?: boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const isHoveredRef = useRef(false);
  const isDraggingRef = useRef(false);
  const didDragRef = useRef(false);
  const startXRef = useRef(0);
  const startOffsetRef = useRef(0);
  const offsetRef = useRef(0);
  const halfWidthRef = useRef(0);
  const [isGrabbing, setIsGrabbing] = useState(false);

  const normalizeOffset = (val: number, half: number) => {
    if (half <= 0) return val;
    let next = val % half;
    if (next > 0) next -= half;
    return next;
  };

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const updateHalfWidth = () => {
      halfWidthRef.current = track.scrollWidth / 2;
      if (offsetRef.current === 0 && halfWidthRef.current > 0 && reverse) {
        offsetRef.current = -halfWidthRef.current / 2;
      }
      track.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
    };

    updateHalfWidth();
    const resizeObserver = new ResizeObserver(updateHalfWidth);
    resizeObserver.observe(track);

    let rafId = 0;
    let lastTime = performance.now();
    let isVisible = true;
    const pixelsPerSecond = reverse ? 18 : -18;

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) {
          lastTime = performance.now();
        }
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(track);

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (isVisible && !isHoveredRef.current && !isDraggingRef.current && halfWidthRef.current > 0) {
        offsetRef.current = normalizeOffset(
          offsetRef.current + pixelsPerSecond * dt,
          halfWidthRef.current
        );
        track.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, [reverse, items.length]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current || !trackRef.current) return;
      const dx = e.clientX - startXRef.current;
      if (Math.abs(dx) > 5) {
        didDragRef.current = true;
      }
      offsetRef.current = normalizeOffset(
        startOffsetRef.current + dx,
        halfWidthRef.current
      );
      trackRef.current.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
    };

    const handlePointerUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsGrabbing(false);
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, []);

  return (
    <div
      onMouseEnter={() => {
        isHoveredRef.current = true;
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
      }}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        isDraggingRef.current = true;
        didDragRef.current = false;
        startXRef.current = e.clientX;
        startOffsetRef.current = offsetRef.current;
        setIsGrabbing(true);
      }}
      className={cn(
        'overflow-hidden py-2.5 select-none touch-pan-y',
        isGrabbing ? 'cursor-grabbing' : 'cursor-grab'
      )}
    >
      <div
        ref={trackRef}
        className="flex items-center gap-3.5 sm:gap-4 w-max will-change-transform"
      >
        {[...items, ...items].map((item, idx) => (
          <Link
            key={`${rowIdx}-${item.href}-${idx}`}
            href={item.href}
            prefetch={false}
            draggable={false}
            title={item.label}
            aria-label={item.label}
            onClick={(e) => {
              if (didDragRef.current) {
                e.preventDefault();
              }
            }}
            className="group relative block shrink-0 rounded-[22px] overflow-hidden shadow-sm ring-1 ring-black/10 dark:ring-white/10"
          >
            <img
              src={item.logo}
              alt={item.label}
              width={112}
              height={112}
              draggable={false}
              loading={idx < 8 ? 'eager' : 'lazy'}
              decoding="async"
              className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 object-cover block pointer-events-none"
            />
          </Link>
        ))}
      </div>
    </div>
  );
}

export function MobileHomeView({
  latestLectures = [],
  topPrograms = [],
  latestSeries = [],
  listenHistory,
  playlists,
  hijriDate,
  timeGreeting,
  onOpenAbout,
}: MobileHomeViewProps) {
  const { user } = useUser();
  const { openSearch } = useSearch();

  const [activeCircle, setActiveCircle] = useState<CircleCategory>('all');
  const [segmentMode, setSegmentMode] = useState<SegmentMode>('lectures');
  const [sortMode, setSortMode] = useState<SortMode>('latest');

  const userName = user?.displayName || 'طالب العلم';

  const programImageMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const prog of topPrograms) {
      if (prog.id && prog.imageUrl) {
        map[prog.id] = prog.imageUrl;
      }
    }
    return map;
  }, [topPrograms]);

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

  const showSeriesOrPrograms =
    segmentMode === 'series' || activeCircle === 'series' || activeCircle === 'programs';

  return (
    <section
      id="hero"
      className="container mx-auto w-full max-w-full overflow-x-clip px-4 pt-3 md:pt-6 pb-2 space-y-5 md:space-y-6"
      dir="rtl"
    >
      {/* 1. Greeting Header + Search Bar + Filter Button (Unified Bento Workspace Header) */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 md:bento-card md:rounded-[24px] md:px-6 md:py-4">
        {/* Greeting + Hijri Date */}
        <div className="flex items-center justify-between md:justify-start gap-3">
          <Link
            href={user ? '/profile' : '/auth/login'}
            className="flex items-center gap-3 min-w-0 group"
          >
            <div className="w-11 h-11 md:w-12 md:h-12 rounded-full overflow-hidden border-2 border-primary/30 bg-primary/10 flex items-center justify-center shrink-0">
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
              <p className="text-sm md:text-base font-black font-headline text-foreground truncate mt-1 group-hover:text-primary transition-colors">
                {userName}
              </p>
            </div>
          </Link>

          {hijriDate && (
            <div className="px-3.5 py-1.5 rounded-full bento-pastel-mint border text-[11px] font-black shrink-0">
              {hijriDate}
            </div>
          )}
        </div>

        {/* Search Bar + Filter Sheet Trigger */}
        <div className="flex items-center gap-2.5 w-full md:max-w-md lg:max-w-lg">
          <button
            type="button"
            onClick={openSearch}
            className="flex-1 h-11 rounded-full bg-card md:bg-muted/50 border border-border px-4 flex items-center gap-2.5 text-right shadow-sm md:shadow-none hover:border-primary/40 active:scale-[0.99] transition-all cursor-pointer"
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
                className="w-11 h-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-sm hover:bg-primary/90 active:scale-95 transition-all cursor-pointer"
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

      {/* 2.5. Sections Marquee Ticker (شريطا شعارات الأقسام القابلان للسحب بالماوس) */}
      <div className="space-y-1 py-1" dir="ltr" aria-label="شريط أقسام المنصة">
        <DraggableLogoRow
          items={SECTION_LOGO_ITEMS.slice(0, Math.ceil(SECTION_LOGO_ITEMS.length / 2))}
          rowIdx={0}
        />
        <DraggableLogoRow
          items={SECTION_LOGO_ITEMS.slice(Math.ceil(SECTION_LOGO_ITEMS.length / 2))}
          rowIdx={1}
          reverse
        />
      </div>

      {/* 3. Signature Bento Hero Spotlight + Desktop Quick Portals Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bento-spotlight p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3 relative z-10 flex-1">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-black text-[#D9F99D]">
              <span className="w-2 h-2 rounded-full bg-[#BFEF45]" />
              <span>وقف علمي رقمي • بلا إعلانات</span>
            </span>
            <h1 className="text-xl sm:text-3xl font-black font-headline leading-snug text-white">
              ابدأ مسارك العلمي{' '}
              <span className="text-[#BFEF45]">مجاناً</span>
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/80 leading-relaxed max-w-lg">
              منهجية واضحة في القرآن الكريم والحديث النبوي والعقيدة والتزكية لنخبة من العلماء والمشايخ.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button
                asChild
                size="sm"
                className="h-10 rounded-full px-5 bento-lime-pill hover:opacity-95 font-black text-xs sm:text-sm shadow-sm border-0"
              >
                <Link href="/pathways" className="inline-flex items-center gap-2">
                  <span>ابدأ رحلتك الآن</span>
                  <ArrowUpLeft className="w-4 h-4" />
                </Link>
              </Button>
              {onOpenAbout && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={onOpenAbout}
                  className="hidden sm:inline-flex h-10 rounded-full px-4 bg-white/12 hover:bg-white/20 text-white border border-white/15 font-bold text-xs sm:text-sm cursor-pointer"
                >
                  التعريف بـ وقفة
                </Button>
              )}
            </div>
          </div>

          {/* Mini Bento KPI Cluster (Donezo / Eduplex inspired stats) */}
          <div className="relative z-10 flex sm:flex-col gap-2.5 shrink-0">
            <div className="flex-1 sm:w-40 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-3.5 text-right">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-white/75">المحاضرات</span>
                <GraduationCap className="w-4 h-4 text-[#BFEF45]" />
              </div>
              <div className="text-2xl font-black text-white tabular-nums mt-1">
                {latestLectures.length.toLocaleString('ar-EG')}+
              </div>
            </div>
            <div className="flex-1 sm:w-40 rounded-2xl bg-black/20 border border-white/10 p-3.5 text-right">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-white/75">
                <span>السلاسل والبرامج</span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#BFEF45]/20 text-[#BFEF45] text-[10px] font-black">
                  متجدد
                </span>
              </div>
              <div className="text-xl font-black text-[#D9F99D] tabular-nums mt-1">
                {(latestSeries.length + topPrograms.length).toLocaleString('ar-EG')}
              </div>
            </div>
          </div>
        </div>

        {/* Desktop Quick Portals Card (beside Promo Banner) */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bento-card rounded-[24px] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-black font-headline text-foreground">بوابات المنصة</h2>
              <p className="text-[11px] text-muted-foreground font-medium mt-0.5">
                وصول سريع لأقسام العلم والتزكية
              </p>
            </div>
            <Link
              href="/sciences-tree"
              className="group inline-flex items-center gap-1.5 text-xs font-black text-primary"
            >
              <span>شجرة العلوم</span>
              <span className="bento-arrow-btn !w-7 !h-7">
                <ArrowUpLeft className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>
          <div className="grid grid-cols-4 gap-2.5">
            {QUICK_PORTALS.map((portal) => {
              const Icon = portal.icon;
              return (
                <Link
                  key={portal.href}
                  href={portal.href}
                  className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-muted/40 hover:bg-muted border border-transparent hover:border-border transition-all group"
                >
                  <div
                    className={cn(
                      'w-10 h-10 rounded-2xl flex items-center justify-center group-hover:scale-105 transition-transform',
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

      {/* 5. Featured Showcase — Uses Original LectureCard / SeriesCard */}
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
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-2.5 md:overflow-visible md:pb-0">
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
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-2.5 md:overflow-visible md:pb-0">
            {latestSeries.slice(0, 6).map((ser, index) => (
              <div
                key={ser.id}
                className="w-[80vw] max-w-[320px] md:w-full md:max-w-none shrink-0 snap-start"
              >
                <SeriesCard series={ser} index={index} />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-2.5 md:overflow-visible md:pb-0">
            {featuredLectures.map((lecture, index) => (
              <div
                key={lecture.id}
                className="w-[82vw] max-w-[315px] md:w-full md:max-w-none shrink-0 snap-start"
              >
                <LectureCard
                  lecture={lecture}
                  index={index}
                  listenHistory={listenHistory || undefined}
                  playlists={playlists || undefined}
                  programImageUrl={
                    lecture.programId ? programImageMap[lecture.programId] : undefined
                  }
                />
              </div>
            ))}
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
