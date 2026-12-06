'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpLeft,
  BookOpen,
  BookOpenCheck,
  Compass,
  GraduationCap,
  Headphones,
  Layers,
  Mic2,
  Radio,
  Search,
  ShieldCheck,
  SlidersHorizontal,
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
import { useSearch } from '@/components/search-provider';
import { useUser } from '@/firebase';
import { cn } from '@/lib/utils';
import { SECTION_LOGO_ITEMS } from '@/components/section-logos';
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

export function DraggableLogoRow({
  items,
  rowIdx = 0,
  reverse = false,
}: {
  items: { href: string; label: string; logo: string }[];
  rowIdx?: number;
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
        'overflow-hidden py-2 select-none touch-pan-y',
        isGrabbing ? 'cursor-grabbing' : 'cursor-grab'
      )}
    >
      <div
        ref={trackRef}
        className="flex items-center gap-3 w-max will-change-transform"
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
            className="group relative flex items-center gap-2.5 pl-3.5 pr-2 py-1.5 rounded-2xl bg-card border border-border/80 hover:border-primary/40 shadow-sm transition-colors shrink-0"
          >
            <img
              src={item.logo}
              alt={item.label}
              width={36}
              height={36}
              draggable={false}
              loading="lazy"
              decoding="async"
              className="w-9 h-9 rounded-xl object-cover block pointer-events-none shrink-0"
            />
            <span className="text-xs font-bold text-foreground/90 group-hover:text-primary transition-colors whitespace-nowrap">
              {item.label}
            </span>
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
  hijriDate,
  timeGreeting,
  onOpenAbout,
}: MobileHomeViewProps) {
  const { user } = useUser();
  const { openSearch } = useSearch();

  const userName = user?.displayName || 'طالب العلم';

  return (
    <section
      id="hero"
      className="container mx-auto w-full max-w-full overflow-x-clip px-4 pt-3 md:pt-6 space-y-5"
      dir="rtl"
    >
      {/* 1. Unified Workspace Header (Greeting + Hijri Date + Search + Quick Sheet) */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3.5 md:bento-card md:rounded-[24px] md:px-6 md:py-4">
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

        {/* Search Bar + Quick Portals Sheet Trigger */}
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
                aria-label="الوصول السريع والأقسام"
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

      {/* 1.5. Sections Marquee Ticker (شريطا شعارات الأقسام القابلان للسحب بالماوس) */}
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

      {/* 2. Signature Bento Hero Spotlight + Unified Quick Portals Card */}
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
                  className="h-10 rounded-full px-4 bg-white/12 hover:bg-white/20 text-white border border-white/15 font-bold text-xs sm:text-sm cursor-pointer"
                >
                  التعريف بـ وقفة
                </Button>
              )}
            </div>
          </div>

          {/* Mini Bento KPI Cluster */}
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

        {/* Single Responsive Quick Portals Card (replaces duplicate desktop/mobile blocks & top circle clutter) */}
        <div className="lg:col-span-5 flex flex-col justify-between bento-card rounded-[24px] p-4 sm:p-6 space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm sm:text-base font-black font-headline text-foreground">بوابات المنصة</h2>
              <p className="text-[11px] text-muted-foreground font-medium mt-0.5">
                وصول سريع لأقسام العلم والتزكية
              </p>
            </div>
            <Link
              href="/sciences-tree"
              className="group inline-flex items-center gap-1.5 text-xs font-black text-primary"
            >
              <span>شجرة العلوم</span>
              <span className="bento-arrow-btn !w-6 !h-6 sm:!w-7 sm:!h-7">
                <ArrowUpLeft className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
            {QUICK_PORTALS.map((portal) => {
              const Icon = portal.icon;
              return (
                <Link
                  key={portal.href}
                  href={portal.href}
                  className="flex flex-col items-center gap-1.5 p-2 sm:p-2.5 rounded-2xl bg-muted/40 hover:bg-muted border border-transparent hover:border-border active:scale-95 transition-all group"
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
    </section>
  );
}
