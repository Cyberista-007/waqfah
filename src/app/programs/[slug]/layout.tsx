'use client';

import { useParams, notFound, usePathname } from 'next/navigation';
import type { Program, Lecture, Series } from '@/lib/types';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { getPlaceholderImage } from '@/lib/images';
import { getInitials, getVideoIdFromUrl, isShortLecture, cn } from '@/lib/utils';
import {
  Users,
  Video,
  Clapperboard,
  ListVideo,
  Home,
  Play,
  Share2,
  Verified,
  Sparkles,
  X,
  ArrowUpLeft,
} from 'lucide-react';
import { FollowButton } from '@/components/follow-button';
import { useCollection } from '@/firebase';
import { CinematicAppLoader } from '@/components/skeletons';
import { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Html5Player } from '@/components/html5-player';
import { useToast } from '@/hooks/use-toast';
import { ProgramDataProvider } from './program-context';

function ProgramHeader({
  program,
  contentCounts,
  featuredLecture,
}: {
  program: Program;
  contentCounts: { lectures: number; shorts: number; series: number };
  featuredLecture: Lecture | null;
}) {
  const pathname = usePathname();
  const { toast } = useToast();
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [showPlayer, setShowPlayer] = useState(false);

  const placeholder = getPlaceholderImage(program.imageId);
  const imageUrl = program.imageUrl || placeholder?.imageUrl;

  const featuredVideoId = featuredLecture ? getVideoIdFromUrl(featuredLecture.youtubeUrl) : null;
  const featuredThumbnail = featuredVideoId
    ? `https://img.youtube.com/vi/${featuredVideoId}/maxresdefault.jpg`
    : bannerUrl || null;

  const tabs = [
    { href: `/programs/${program.slug}`, label: 'الرئيسية', icon: Home },
    { href: `/programs/${program.slug}/lectures`, label: 'المحاضرات', icon: Clapperboard, count: contentCounts.lectures },
    { href: `/programs/${program.slug}/series`, label: 'السلاسل', icon: ListVideo, count: contentCounts.series },
    { href: `/programs/${program.slug}/shorts`, label: 'مقاطع قصيرة', icon: Video, count: contentCounts.shorts },
  ];

  useEffect(() => {
    if (!program.youtubeUrl) return;
    const fetchBanner = async () => {
      try {
        const response = await fetch(`${window.location.origin}/api/youtube-import`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: program.youtubeUrl, fetchChannelInfo: true }),
        });
        if (response.ok) {
          const data = await response.json();
          if (data.channelInfo?.bannerUrl) {
            setBannerUrl(data.channelInfo.bannerUrl.replace('=w1060', '=w2560'));
          }
        }
      } catch (e) {
        console.error('Failed to fetch YouTube banner:', e);
      }
    };
    fetchBanner();
  }, [program.youtubeUrl]);

  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (!url) return;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: program.name, text: program.bio || program.name, url });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'تم نسخ رابط القناة!' });
    } catch {
      toast({ variant: 'destructive', title: 'فشل نسخ الرابط' });
    }
  };

  const quickStats = [
    {
      label: 'المتابعون',
      value: (program.followerCount || 0).toLocaleString('ar-EG'),
      icon: Users,
      pastel: 'bento-pastel-sky',
      href: undefined,
    },
    {
      label: 'المحاضرات',
      value: contentCounts.lectures.toLocaleString('ar-EG'),
      icon: Clapperboard,
      pastel: 'bento-pastel-mint',
      href: `/programs/${program.slug}/lectures`,
    },
    {
      label: 'السلاسل',
      value: contentCounts.series.toLocaleString('ar-EG'),
      icon: ListVideo,
      pastel: 'bento-pastel-lavender',
      href: `/programs/${program.slug}/series`,
    },
    {
      label: 'المقاطع',
      value: contentCounts.shorts.toLocaleString('ar-EG'),
      icon: Video,
      pastel: 'bento-pastel-amber',
      href: `/programs/${program.slug}/shorts`,
    },
  ];

  return (
    <header className="w-full pt-4 md:pt-6" dir="rtl">
      <div className="container mx-auto px-3 sm:px-6 space-y-5">
        {/* ─── BENTO HERO SPLIT (Inspired by Waqfah Reference) ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5 items-stretch">
          {/* Main Spotlight Channel Card (8 cols) */}
          <div className="lg:col-span-8 bento-spotlight p-5 sm:p-7 md:p-8 flex flex-col justify-between gap-6">
            {/* Subtle Banner Backdrop */}
            {featuredThumbnail && (
              <div className="absolute inset-0 pointer-events-none opacity-20 mix-blend-luminosity">
                <img
                  src={featuredThumbnail}
                  alt=""
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-l from-black/60 via-black/40 to-transparent" />
              </div>
            )}

            <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-right flex-1 min-w-0">
                {/* Avatar */}
                <div className="relative shrink-0">
                  <Avatar className="h-24 w-24 sm:h-28 sm:w-28 border-4 border-white/25 shadow-2xl">
                    {imageUrl && <AvatarImage src={imageUrl} alt={program.name} className="object-cover" />}
                    <AvatarFallback className="text-3xl font-black bg-white/15 text-white">
                      {getInitials(program.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div
                    className="absolute -bottom-1 -left-1 w-8 h-8 rounded-full bento-lime-pill flex items-center justify-center shadow-lg ring-2 ring-black/20"
                    title="قناة علمية موثقة"
                  >
                    <Verified className="w-4 h-4" />
                  </div>
                </div>

                {/* Channel Identity */}
                <div className="space-y-2.5 flex-1 min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/15 text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>قناة علمية • وقف رقمي</span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl md:text-4xl font-black font-headline tracking-tight leading-tight">
                    {program.name}
                  </h1>

                  {program.bio && (
                    <p className="text-sm md:text-base opacity-90 leading-relaxed line-clamp-2 max-w-2xl">
                      {program.bio}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Action Pills Row */}
            <div className="relative z-10 flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
              <FollowButton
                programId={program.id}
                className="h-11 px-6 rounded-full text-sm font-black bento-lime-pill hover:opacity-95 border-0 shadow-md"
              />

              {featuredVideoId && (
                <Button
                  onClick={() => setShowPlayer(true)}
                  className="h-11 px-5 rounded-full text-sm font-bold gap-2 bg-white text-slate-900 hover:bg-white/90 shadow-sm"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>شاهد أحدث محاضرة</span>
                </Button>
              )}

              <Button
                onClick={handleShare}
                variant="ghost"
                className="h-11 px-4 rounded-full text-sm font-bold gap-2 bg-white/15 hover:bg-white/25 text-current border border-white/20 backdrop-blur-md"
                aria-label="مشاركة القناة"
              >
                <Share2 className="w-4 h-4" />
                <span className="hidden sm:inline">مشاركة</span>
              </Button>
            </div>
          </div>

          {/* Left Bento Card: Channel Portals & Stats (4 cols) */}
          <div className="lg:col-span-4 bento-card p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-foreground">بوابات القناة</h2>
              <span className="text-xs font-bold text-primary">ملخص المحتوى</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {quickStats.map((stat) => {
                const Icon = stat.icon;
                const inner = (
                  <div className="group flex items-center gap-3 p-3 rounded-2xl border border-border/60 bg-background/60 hover:border-primary/40 hover:bg-muted/40 transition-all">
                    <div
                      className={cn(
                        'w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105',
                        stat.pastel
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-black text-foreground leading-none">{stat.value}</p>
                      <p className="text-[11px] font-semibold text-muted-foreground mt-1 truncate">
                        {stat.label}
                      </p>
                    </div>
                    {stat.href && (
                      <ArrowUpLeft className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    )}
                  </div>
                );

                return stat.href ? (
                  <Link key={stat.label} href={stat.href}>
                    {inner}
                  </Link>
                ) : (
                  <div key={stat.label}>{inner}</div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ─── BENTO PILL NAVIGATION TABS ─── */}
        <div className="sticky top-16 z-30 py-2 bg-background/85 backdrop-blur-xl">
          <nav
            className="bento-card p-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
            aria-label="أقسام القناة"
          >
            {tabs.map((tab) => {
              const isActive = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={cn(
                    'relative inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold whitespace-nowrap rounded-2xl transition-all',
                    isActive
                      ? 'text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                  )}
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeProgramTab"
                      className="absolute inset-0 bg-primary rounded-2xl -z-10 shadow-sm"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <tab.icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && tab.count > 0 && (
                    <span
                      className={cn(
                        'text-[11px] font-bold px-2 py-0.5 rounded-full',
                        isActive
                          ? 'bg-primary-foreground/20 text-primary-foreground'
                          : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* ─── FEATURED PLAYER MODAL ─── */}
      <AnimatePresence>
        {showPlayer && featuredVideoId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 md:p-10"
            onClick={() => setShowPlayer(false)}
          >
            <motion.div
              initial={{ scale: 0.94, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 16 }}
              className="w-full max-w-5xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between gap-4">
                <h2 className="text-white font-bold text-base md:text-lg line-clamp-1">
                  {featuredLecture?.title}
                </h2>
                <button
                  onClick={() => setShowPlayer(false)}
                  className="text-white/70 hover:text-white transition-colors p-2 rounded-xl hover:bg-white/10 shrink-0"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <Html5Player
                videoId={featuredVideoId}
                title={featuredLecture?.title}
                thumbnailUrl={`https://img.youtube.com/vi/${featuredVideoId}/maxresdefault.jpg`}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export default function ProgramLayout({ children }: { children: React.ReactNode }) {
  const params = useParams();
  const slugParam = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const slug = decodeURIComponent(slugParam as string);

  const { data: matchedPrograms, isLoading: programsLoading } = useCollection<Program>('programs', {
    where: ['slug', '==', slug],
    limit: 1,
    once: true,
  });
  const matchedProgram = matchedPrograms?.[0] || null;

  const { data: programLectures, isLoading: lecturesLoading } = useCollection<Lecture>(
    matchedProgram ? 'lectures' : null,
    matchedProgram ? { where: ['programId', '==', matchedProgram.id], limit: 2000, once: true } : undefined
  );
  const { data: programSeries, isLoading: seriesLoading } = useCollection<Series>(
    matchedProgram ? 'series' : null,
    matchedProgram ? { where: ['programId', '==', matchedProgram.id], limit: 200, once: true } : undefined
  );

  const isLoading = programsLoading || (!!matchedProgram && (lecturesLoading || seriesLoading));

  const programData = useMemo(() => {
    if (isLoading || !matchedProgram) {
      return {
        program: null,
        sortedLectures: [] as Lecture[],
        seriesList: [] as Series[],
        contentCounts: { lectures: 0, shorts: 0, series: 0 },
        featuredLecture: null,
      };
    }

    const lecturesList = programLectures || [];
    const seriesList = programSeries || [];

    let lectureCount = 0;
    let shortCount = 0;
    let featuredLecture: Lecture | null = null;

    const toMs = (ts: any) => {
      if (!ts) return 0;
      if (typeof ts.toDate === 'function') return ts.toDate().getTime();
      if (typeof ts.seconds === 'number') return ts.seconds * 1000;
      if (typeof ts._seconds === 'number') return ts._seconds * 1000;
      const d = new Date(ts);
      return isNaN(d.getTime()) ? 0 : d.getTime();
    };

    const sortedLectures = [...lecturesList].sort(
      (a, b) => toMs(b.publishedAt || b.createdAt) - toMs(a.publishedAt || a.createdAt)
    );

    sortedLectures.forEach((l) => {
      if (isShortLecture(l)) {
        shortCount++;
      } else {
        lectureCount++;
        if (!featuredLecture && l.youtubeUrl) {
          featuredLecture = l;
        }
      }
    });

    return {
      program: matchedProgram,
      sortedLectures,
      seriesList,
      contentCounts: { lectures: lectureCount, shorts: shortCount, series: seriesList.length },
      featuredLecture,
    };
  }, [isLoading, matchedProgram, programLectures, programSeries]);

  const { program, sortedLectures, seriesList, contentCounts, featuredLecture } = programData;

  if (isLoading) {
    return <CinematicAppLoader />;
  }

  if (!program) {
    notFound();
    return null;
  }

  return (
    <ProgramDataProvider
      value={{
        program,
        lectures: sortedLectures,
        series: seriesList,
        contentCounts,
      }}
    >
      <div className="min-h-screen bg-background">
        <ProgramHeader program={program} contentCounts={contentCounts} featuredLecture={featuredLecture} />
        <main className="container mx-auto px-3 sm:px-6 py-6 md:py-8" dir="rtl">
          {children}
        </main>
      </div>
    </ProgramDataProvider>
  );
}
