'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { collection, getDocs, limit, orderBy, query, doc, getDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowUpLeft,
  Award,
  BookOpen,
  BookOpenCheck,
  ChevronDown,
  Compass,
  Headphones,
  Heart,
  HeartHandshake,
  Layers,
  Library,
  Mail,
  MessageCircle,
  Podcast,
  Play,
  Quote,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';

import { cn, getVideoIdFromUrl } from '@/lib/utils';
import { IMPACTFUL_HADITHS } from '@/data/impactful-hadiths';
import type {
  HomepageDetailedConfig,
  HomepagePathConfig,
  HomepageQuoteConfig,
  Inspiration,
  Lecture,
  ListenHistoryItem,
  Playlist,
  Program,
  QAPair,
  ScheduleItem,
  Series,
} from '@/lib/types';
import { useTranslation } from '@/lib/i18n';
import { useCollection, useFirestore, useUser } from '@/firebase';
import { Button } from '@/components/ui/button';
import { LatestLecturesSection } from '@/components/latest-lectures-section';
import { FeaturedProgramsSection } from '@/components/featured-programs-section';
import { MobileHomeView } from '@/components/mobile-home-view';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { SeriesCard } from '@/components/series-card';

// Dynamically imported interactive & below-the-fold widgets
const RecommendedLectures = dynamic(() => import('@/components/recommended-lectures').then((m) => m.RecommendedLectures), { ssr: false });
const ContinueWatching = dynamic(() => import('@/components/continue-listening').then((m) => m.ContinueWatching), { ssr: false });
const AboutPlatformModal = dynamic(() => import('@/components/about-platform-modal').then((m) => m.AboutPlatformModal), { ssr: false });
const PinnedItems = dynamic(() => import('@/app/pinned-items').then((m) => m.PinnedItems), { ssr: false, loading: () => null });
const ShortsCarousel = dynamic(() => import('@/components/ShortsCarousel').then((m) => m.ShortsCarousel), { ssr: false, loading: () => null });
const FeaturedStrips = dynamic(() => import('@/components/featured-strips').then((m) => m.FeaturedStrips), { ssr: false, loading: () => null });

interface HomePageClientProps {
  latestLectures: Lecture[];
  topPrograms: Program[];
  latestSeries: Series[];
  upcomingLesson?: ScheduleItem | null;
  latestQAPair?: QAPair | null;
  publicPlaylists?: Playlist[];
  homepageConfig?: HomepageDetailedConfig | null;
  stripLectures?: Lecture[];
}

const iconMap: Record<string, React.ElementType> = {
  ArrowLeft,
  ShieldCheck,
  Headphones,
  Layers,
  BookOpen,
  Sparkles,
  Heart,
  HeartHandshake,
  Star,
  Award,
  Compass,
  Zap,
};

const STRIP_TOPICS = [
  {
    title: 'لا يسع الجاهل جهله',
    subtitle: 'قضايا مصيرية يجب أن يعرفها كل مسلم',
    accentColor: '#10b981',
    keywords: ['فلسطين', 'يجهل', 'لا يسع', 'واجب', 'مصير', 'الأمة'],
    viewAllHref: '/lectures',
  },
  {
    title: 'محاضرات في تزكية النفس',
    subtitle: 'رحلة القلب نحو الله تعالى',
    accentColor: '#8b5cf6',
    keywords: ['قلب', 'توبة', 'إخلاص', 'زهد', 'تزكية', 'نفس', 'روح'],
    viewAllHref: '/lectures',
  },
  {
    title: 'العقيدة والثوابت',
    subtitle: 'أصول لا يجوز الجهل بها',
    accentColor: '#f59e0b',
    keywords: ['توحيد', 'عقيدة', 'إيمان', 'شرك', 'سنة', 'أصول العقيدة'],
    viewAllHref: '/lectures',
  },
];

const CORE_SCIENCES = [
  {
    name: 'العقيدة والتوحيد',
    desc: 'أصول الدين وأركان الإيمان الستة وثوابت الاعتقاد',
    icon: ShieldCheck,
    accent: '#3b82f6',
    pastelClass: 'bento-pastel-sky',
    href: '/aqeedah',
  },
  {
    name: 'الحديث النبوي',
    desc: 'مصنفات السنة النبوية المشرفة وشروحها المحققة',
    icon: BookOpen,
    accent: '#f59e0b',
    pastelClass: 'bento-pastel-amber',
    href: '/hadith',
  },
  {
    name: 'السيرة النبوية',
    desc: 'رحلة تفاعلية في حياة الحبيب المصطفى ﷺ وغزواته',
    icon: Compass,
    accent: '#f43f5e',
    pastelClass: 'bento-pastel-peach',
    href: '/seerah',
  },
  {
    name: 'الفقه والتفسير',
    desc: 'أحكام العبادات والمعاملات وتدبر معاني التنزيل',
    icon: Layers,
    accent: '#10b981',
    pastelClass: 'bento-pastel-mint',
    href: '/search?category=الفقه',
  },
];

const DEFAULT_PATHS: HomepagePathConfig[] = [
  {
    title: 'تأسيس طالب العلم',
    desc: 'البداية الصحيحة لدراسة المتون العلمية والمقدمات الضرورية في كل فن.',
    parts: ['متن الآجرومية', 'الأربعين النووية', 'كتاب التوحيد'],
    icon: 'BookOpen',
    color: 'text-blue-500',
    border: 'border-blue-500/25',
  },
  {
    title: 'مسار العبادة والقلوب',
    desc: 'رحلة إيمانية تركز على تزكية النفس، السيرة النبوية، وفقه العبادات اليومية.',
    parts: ['فقه الصلاة', 'تهذيب الأخلاق', 'سيرة النبوة'],
    icon: 'HeartHandshake',
    color: 'text-rose-500',
    border: 'border-rose-500/25',
  },
  {
    title: 'الردود والشبهات',
    desc: 'حصن نفسك بعلم متين للرد على الشبهات المعاصرة بناءً على أصول أهل السنة.',
    parts: ['تنبيه الغبي', 'ردود على الإلحاد', 'أصول المنهج'],
    icon: 'ShieldCheck',
    color: 'text-emerald-500',
    border: 'border-emerald-500/25',
  },
];

const DEFAULT_TESTIMONIALS = [
  {
    name: 'أحمد العتيبي',
    role: 'طالب علم',
    quote: 'منصة وقفة وفرت علي عناء البحث الطويل. التنظيم هنا يجعلك تشعر أن العلم أصبح في متناول يدك دائماً.',
  },
  {
    name: 'سارة محمد',
    role: 'باحثة ماجستير',
    quote: 'أفضل ميزة هي الاستماع دون إنترنت. في المواصلات أو السفر، رفيقي الوحيد هو محاضرات وقفة.',
  },
  {
    name: 'محمد خالد',
    role: 'محاضر جامعي',
    quote: 'المحتوى هنا منتقى بعناية بالغة. الثقة في المشايخ هي ما يجعل هذه المنصة هي الأولى لي ولطلابي.',
  },
];

const DEFAULT_FAQS = [
  {
    q: 'هل المنصة مجانية بالكامل؟',
    a: 'نعم، كافة الدروس والمحاضرات والمميزات التقنية على منصة وقفة مجانية ومتاحة للجميع كوقف لله سبحانه وتعالى.',
  },
  {
    q: 'كيف يمكنني استخدام ميزة الاستماع دون إنترنت؟',
    a: 'بمجرد تثبيت المنصة كتطبيق PWA على هاتفك، سيتم حفظ المحاضرات التي تستمع إليها تلقائياً في ذاكرة التطبيق، أو يمكنك النقر على أيقونة الحفظ المتوفرة.',
  },
  {
    q: 'ما هو أفضل مسار للبدء بالنسبة للمبتدئين؟',
    a: "ننصح بشدة بالبدء بـ 'مسار تأسيس طالب العلم' المتوفر في قسم المسارات المقترحة، حيث يركز على المتون الأولية في العقيدة والفقه واللغة.",
  },
  {
    q: 'كيف يمكنني المساهمة في تطوير الموقع؟',
    a: "يمكنك المساهمة من خلال التبرع المادي عبر قسم التبرعات، أو التطوع التقني من خلال صفحة 'التواصل'، أو بمجرد نشر رابط الموقع ليعم النفع.",
  },
];

function getSectionMeta(title: string) {
  if (title.includes('محاضرات')) {
    return {
      icon: Headphones,
      badge: 'مكتبة الدروس المسموعة',
      subtitle: 'محاضرات وتوجيهات منتقاة بعناية لترسيخ العلم الشرعي وتزكية النفوس',
      badgeClass: 'luxury-badge-emerald',
    };
  }
  if (title.includes('البرامج')) {
    return {
      icon: Podcast,
      badge: 'البرامج والقنوات العلمية',
      subtitle: 'قنوات ومسارات متسلسلة لنخبة من كبار العلماء والمشايخ الموثوقين',
      badgeClass: 'luxury-badge-primary',
    };
  }
  if (title.includes('السلاسل')) {
    return {
      icon: Layers,
      badge: 'الدورات والتأصيل العلمي',
      subtitle: 'شروحات رصينة ومتكاملة للمتون الفقهية والعقدية والكتب المعتمدة',
      badgeClass: 'luxury-badge-gold',
    };
  }
  return {
    icon: Sparkles,
    badge: 'محتوى مميز',
    subtitle: 'محتوى معرفي وإيماني متجدد لخدمة طالب العلم والمستفيد',
    badgeClass: 'luxury-badge-primary',
  };
}

function getPathHref(path: HomepagePathConfig): string {
  if (!path.linkType || path.linkType === 'none' || !path.linkId) return '/pathways';
  switch (path.linkType) {
    case 'series':
      return `/series/${path.linkId}`;
    case 'lecture':
      return `/lectures/${path.linkId}`;
    case 'playlist':
      return `/playlists/${path.linkId}`;
    case 'url':
      return path.linkId;
    default:
      return '/pathways';
  }
}

function SectionHeading({
  badge,
  title,
  highlight,
  subtitle,
  actionHref,
  actionLabel,
}: {
  badge: string;
  title: string;
  highlight?: string;
  subtitle?: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bento-pastel-mint border text-[11px] font-black w-fit">
          <Sparkles className="w-3 h-3" />
          <span>{badge}</span>
        </div>
        <h2 className="text-xl sm:text-2xl md:text-3xl font-black font-headline tracking-tight text-foreground">
          {title} {highlight && <span className="text-primary">{highlight}</span>}
        </h2>
        {subtitle && (
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl font-medium leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="group inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-card border border-border hover:border-primary/40 text-xs sm:text-sm font-bold text-primary transition-colors self-start sm:self-auto shrink-0 shadow-sm"
        >
          <span>{actionLabel}</span>
          <span className="bento-arrow-btn !w-6 !h-6">
            <ArrowUpLeft className="h-3 w-3" />
          </span>
        </Link>
      )}
    </div>
  );
}

function PaginatedSection({
  title,
  items,
  renderItem,
  viewAllHref,
  itemsPerPage = 4,
  gridClassName,
  filterBar,
}: {
  title: string;
  items: any[] | null;
  renderItem: (item: any, index: number) => React.ReactNode;
  viewAllHref: string;
  itemsPerPage?: number;
  gridClassName?: string;
  filterBar?: React.ReactNode;
}) {
  const [visibleCount, setVisibleCount] = useState(itemsPerPage);
  const meta = useMemo(() => getSectionMeta(title), [title]);
  const SectionIcon = meta.icon;

  useEffect(() => {
    setVisibleCount(itemsPerPage);
  }, [items, itemsPerPage]);

  if (!items || items.length === 0) {
    if (title.includes('محاضرات')) {
      return (
        <section className="relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 pb-4 border-b border-border/70">
            <div>
              <div className={cn('luxury-badge mb-2.5', meta.badgeClass)}>
                <SectionIcon className="w-3.5 h-3.5" />
                <span>{meta.badge}</span>
              </div>
              <h2 className="text-2xl md:text-3xl font-black font-headline text-foreground tracking-tight">
                {title}
              </h2>
              <p className="text-sm text-muted-foreground mt-1 font-medium">{meta.subtitle}</p>
            </div>
            <Link href={viewAllHref} className="luxury-pill-btn group self-start sm:self-auto">
              <span>عرض الكل</span>
              <ArrowLeft className="h-4 w-4 text-primary group-hover:-translate-x-1 transition-transform duration-200" />
            </Link>
          </div>
          <div className="text-center py-12 luxury-glass rounded-2xl text-muted-foreground font-medium">
            لا يوجد محتوى لعرضه حالياً في هذا القسم.
          </div>
        </section>
      );
    }
    return null;
  }

  const handleShowMore = () => {
    setVisibleCount((prev) => Math.min(prev + itemsPerPage, items.length));
  };

  const hasMoreToLoad = visibleCount < items.length;

  return (
    <section className="relative">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[11px] font-black mb-2">
            <SectionIcon className="w-3 h-3" />
            <span>{meta.badge}</span>
          </div>
          <h2 className="text-xl md:text-2xl font-black font-headline text-foreground tracking-tight flex items-center gap-2.5">
            <span>{title}</span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
              {items.length}
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 font-medium max-w-2xl">{meta.subtitle}</p>
        </div>
        <Link
          href={viewAllHref}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-card border border-border hover:border-primary/40 text-xs sm:text-sm font-bold text-primary transition-colors self-start sm:self-auto shadow-sm"
        >
          <span>عرض الكل</span>
          <ArrowLeft className="h-3.5 w-3.5" />
        </Link>
      </div>

      {filterBar && <div className="mb-6">{filterBar}</div>}

      <div className={cn('grid gap-3.5', gridClassName || 'grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))]')}>
        {items.slice(0, visibleCount).map((item, index) => renderItem(item, index))}
      </div>

      {hasMoreToLoad && (
        <div className="text-center mt-7">
          <button
            type="button"
            onClick={handleShowMore}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-card border border-border hover:border-primary/40 text-xs sm:text-sm font-black text-foreground cursor-pointer shadow-sm transition-colors"
          >
            <span>تحميل المزيد من {title}</span>
            <ChevronDown className="w-4 h-4 text-primary" />
          </button>
        </div>
      )}
    </section>
  );
}

const FALLBACK_QUOTES: Inspiration[] = [
  {
    id: 'f1',
    text: '"إنما الأعمالُ بالنياتِ، وإنما لكلِّ امرئٍ ما نَوى"',
    author: 'عمر بن الخطاب',
    title: 'رواه البخاري ومسلم',
    type: 'hadith',
  },
  {
    id: 'f2',
    text: '"من سلَك طريقًا يلتَمِسُ فيه علمًا، سهَّل اللهُ له به طريقًا إلى الجنةِ"',
    author: 'أبو هريرة',
    title: 'رواه مسلم',
    type: 'hadith',
  },
  {
    id: 'f3',
    text: '"العلمُ صيدٌ والكتابةُ قيدُه ... قَيِّدْ صيودَكَ بالحبالِ الواثقَة"',
    author: 'الإمام الشافعي',
    title: 'رحمه الله تعالى',
    type: 'quote',
  },
];

function InspirationSlider({ customQuote }: { customQuote?: HomepageQuoteConfig | null }) {
  const [index, setIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const { data: remoteQuotes } = useCollection<Inspiration>('inspiration', {
    orderBy: ['createdAt', 'desc'],
    once: true,
  });

  const quotes = useMemo(() => {
    const adminItem: Inspiration[] = customQuote?.quote
      ? [
          {
            id: 'admin-homepage-quote',
            text: customQuote.quote,
            author: customQuote.author || 'منصة وقفة',
            title: 'مختارات الصفحة الرئيسية',
            type: 'quote',
          },
        ]
      : [];
    const merged = [...adminItem, ...(remoteQuotes ?? []), ...FALLBACK_QUOTES, ...IMPACTFUL_HADITHS];
    const seen = new Set<string>();
    return merged.filter((item) => {
      const normalized = item.text
        .replace(/[\u064B-\u065F\u0670"'«».,،؛؟!…\s]+/g, '')
        .trim();
      if (!normalized || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  }, [remoteQuotes, customQuote]);

  useEffect(() => {
    if (isHovered || !quotes.length) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setIndex((prev) => (prev + 1) % quotes.length);
    }, 10000);
    return () => clearInterval(timer);
  }, [quotes.length, isHovered]);

  if (!quotes.length) return null;

  const activeIndex = index % quotes.length;
  const current = quotes[activeIndex];
  const Icon = current.type === 'hadith' ? Sparkles : current.type === 'quote' ? Quote : BookOpen;

  const maxVisibleDots = 7;
  const dotWindowSize = Math.min(maxVisibleDots, quotes.length);
  const halfWindow = Math.floor(dotWindowSize / 2);
  let dotStart = Math.max(0, activeIndex - halfWindow);
  if (dotStart + dotWindowSize > quotes.length) {
    dotStart = Math.max(0, quotes.length - dotWindowSize);
  }

  const handleRandomQuote = () => {
    if (quotes.length <= 1) return;
    let next = activeIndex;
    while (next === activeIndex) {
      next = Math.floor(Math.random() * quotes.length);
    }
    setIndex(next);
  };

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="bento-card relative rounded-[24px] p-7 sm:p-10 min-h-[180px]"
    >
      <div className="flex flex-col md:flex-row items-center gap-6 md:gap-10" dir="rtl">
        <div className="shrink-0 w-14 h-14 md:w-16 md:h-16 rounded-2xl bento-pastel-mint border flex items-center justify-center">
          <Icon className="w-7 h-7" />
        </div>

        <div className="flex-1 space-y-3 text-center md:text-right">
          <p className="text-xl md:text-2xl lg:text-[1.75rem] font-headline leading-relaxed font-black text-foreground">
            {current.text}
          </p>
          <div className="flex items-center justify-center md:justify-start gap-3">
            <div className="h-[1px] w-7 bg-primary/50" />
            <div className="flex items-baseline gap-2.5 flex-wrap justify-center md:justify-start">
              <span className="text-base text-primary font-black font-headline">{current.author}</span>
              {current.title && (
                <span className="text-xs text-muted-foreground font-bold">{current.title}</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIndex((prev) => (prev - 1 + quotes.length) % quotes.length)}
            aria-label="الاقتباس السابق"
            className="rounded-full bg-muted/60 hover:bg-muted h-9 w-9 border border-border text-foreground"
          >
            <ArrowLeft className="w-4 h-4 rotate-180" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIndex((prev) => (prev + 1) % quotes.length)}
            aria-label="الاقتباس التالي"
            className="rounded-full bg-muted/60 hover:bg-muted h-9 w-9 border border-border text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleRandomQuote}
            aria-label="حديث عشوائي"
            title="حديث عشوائي"
            className="rounded-full bg-muted/60 hover:bg-muted h-9 w-9 border border-border text-foreground"
          >
            <Shuffle className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-center gap-3" dir="rtl">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: dotWindowSize }, (_, offset) => {
            const targetIndex = dotStart + offset;
            return (
              <button
                key={targetIndex}
                type="button"
                onClick={() => setIndex(targetIndex)}
                aria-label={`اقتباس ${targetIndex + 1}`}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-200 cursor-pointer',
                  targetIndex === activeIndex
                    ? 'w-7 bg-primary'
                    : 'w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50'
                )}
              />
            );
          })}
        </div>
        <span className="text-[11px] font-bold text-muted-foreground tabular-nums px-2 py-0.5 rounded-full bg-muted border border-border">
          {activeIndex + 1} / {quotes.length}
        </span>
      </div>
    </div>
  );
}

function AnimatedCounter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (value <= 0) {
      setDisplay(0);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setDisplay(value);
      return;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || hasAnimatedRef.current) return;
        hasAnimatedRef.current = true;
        const duration = 900;
        const start = performance.now();
        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          setDisplay(Math.round(value * eased));
          if (progress < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        observer.disconnect();
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);

  return (
    <span ref={ref} className="tabular-nums">
      {display.toLocaleString('ar-EG')}
      {suffix}
    </span>
  );
}

export function HomePageClient({
  latestLectures: initialLectures,
  topPrograms: initialPrograms,
  latestSeries: initialSeries,
  homepageConfig: initialHomepageConfig,
  stripLectures = [],
}: HomePageClientProps) {
  const { t, lang } = useTranslation();
  const router = useRouter();
  const firestore = useFirestore();
  const [mediaSearchQuery, setMediaSearchQuery] = useState('');
  const [globalStats, setGlobalStats] = useState<{ lectures?: number; series?: number; programs?: number } | null>(null);

  // Use SSR data immediately; hydrate from client only if SSR yielded empty (e.g., static export)
  const [fallbackLectures, setFallbackLectures] = useState<Lecture[]>(initialLectures);
  const [fallbackPrograms, setFallbackPrograms] = useState<Program[]>(initialPrograms);
  const [fallbackSeries, setFallbackSeries] = useState<Series[]>(initialSeries);
  const [fallbackConfig, setFallbackConfig] = useState<HomepageDetailedConfig | null>(
    initialHomepageConfig ?? null
  );

  const latestLectures = initialLectures.length > 0 ? initialLectures : fallbackLectures;
  const topPrograms = initialPrograms.length > 0 ? initialPrograms : fallbackPrograms;
  const latestSeries = initialSeries.length > 0 ? initialSeries : fallbackSeries;
  const homepageConfig = initialHomepageConfig ?? fallbackConfig;

  useEffect(() => {
    const needsFallback =
      initialLectures.length === 0 &&
      initialPrograms.length === 0 &&
      initialSeries.length === 0;
    if (!needsFallback || !firestore) return;

    let cancelled = false;
    (async () => {
      try {
        const [lecSnap, progSnap, serSnap, cfgSnap] = await Promise.all([
          getDocs(query(collection(firestore, 'lectures'), orderBy('createdAt', 'desc'), limit(12))),
          getDocs(query(collection(firestore, 'programs'), orderBy('followerCount', 'desc'), limit(50))),
          getDocs(query(collection(firestore, 'series'), orderBy('createdAt', 'desc'), limit(12))),
          getDoc(doc(firestore, 'settings', 'homepage')),
        ]);
        if (cancelled) return;
        setFallbackLectures(lecSnap.docs.map((d) => ({ ...(d.data() as Lecture), id: d.id })));
        setFallbackPrograms(progSnap.docs.map((d) => ({ ...(d.data() as Program), id: d.id })));
        setFallbackSeries(serSnap.docs.map((d) => ({ ...(d.data() as Series), id: d.id })));
        if (cfgSnap.exists()) setFallbackConfig(cfgSnap.data() as HomepageDetailedConfig);
      } catch {
        // Ignore silent client fallback errors
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [firestore, initialLectures.length, initialPrograms.length, initialSeries.length]);

  const [isAboutModalOpen, setIsAboutModalOpen] = useState(false);
  const [activeMediaTab, setActiveMediaTab] = useState<'lectures' | 'series' | 'programs' | 'shorts' | 'recommended'>('lectures');
  const [hijriDate, setHijriDate] = useState<string>('');
  const [timeGreeting, setTimeGreeting] = useState<string>('طاب يومك بالعلم والإيمان');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSent, setNewsletterSent] = useState(false);

  // Best-effort read of `stats/global` for animated counters (gracefully ignored if unavailable)
  useEffect(() => {
    if (!firestore) return;
    let cancelled = false;
    getDoc(doc(firestore, 'stats', 'global'))
      .then((snap) => {
        if (!cancelled && snap.exists()) {
          setGlobalStats(snap.data() as { lectures?: number; series?: number; programs?: number });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [firestore]);

  const mediaCollageThumbs = useMemo(() => {
    const urls: string[] = [];
    const seen = new Set<string>();
    for (const lec of [...latestLectures, ...stripLectures]) {
      const vid = getVideoIdFromUrl(lec.youtubeUrl);
      if (vid && !seen.has(vid)) {
        seen.add(vid);
        urls.push(`https://i.ytimg.com/vi/${vid}/mqdefault.jpg`);
      }
      if (urls.length >= 12) break;
    }
    return urls;
  }, [latestLectures, stripLectures]);

  const mediaStats = useMemo(() => {
    const seriesCount = globalStats?.series || latestSeries.length;
    const summedSeriesLectures = latestSeries.reduce((s, item) => s + (item.lectureCount || 0), 0);
    const lecturesCount = Math.max(
      globalStats?.lectures || 0,
      summedSeriesLectures,
      latestLectures.length
    );
    const totalSec = latestLectures.reduce((s, item) => s + (item.duration || 0), 0);
    const seriesDurationSec = latestSeries.reduce((s, item) => s + (item.totalDuration || 0), 0);
    const hoursCount = Math.max(
      Math.round(Math.max(totalSec, seriesDurationSec) / 3600),
      lecturesCount > 0 ? Math.round(lecturesCount * 0.5) : 0
    );
    return { seriesCount, lecturesCount, hoursCount };
  }, [globalStats, latestSeries, latestLectures]);

  useEffect(() => {
    try {
      const now = new Date();
      const hour = now.getHours();
      if (hour >= 4 && hour < 12) setTimeGreeting(t('صباح الخير والبركة', 'Blessed Morning'));
      else if (hour >= 12 && hour < 17) setTimeGreeting(t('طاب يومك بذكر الله', 'Peaceful Day'));
      else setTimeGreeting(t('مساء السكينة والطمأنينة', 'Serene Evening'));

      const formatted = new Intl.DateTimeFormat(
        lang === 'ar' ? 'ar-SA-u-ca-islamic' : 'en-US-u-ca-islamic',
        { day: 'numeric', month: 'long', year: 'numeric' }
      ).format(now);
      setHijriDate(formatted);
    } catch {
      // Ignore if Intl Islamic calendar is unavailable
    }
  }, [lang, t]);

  const { shorts, regularLectures } = useMemo(() => {
    if (!latestLectures) return { shorts: [], regularLectures: [] };
    const shortsArr: Lecture[] = [];
    const regularLecturesArr: Lecture[] = [];
    latestLectures.forEach((lecture) => {
      if (lecture.duration <= 180) shortsArr.push(lecture);
      else regularLecturesArr.push(lecture);
    });
    return { shorts: shortsArr, regularLectures: regularLecturesArr };
  }, [latestLectures]);

  const featuredStrips = useMemo(() => {
    if (!latestLectures) return [];
    const allAvailableLectures = [...latestLectures];
    const knownIds = new Set(latestLectures.map((l) => l.id));
    for (const lec of stripLectures) {
      if (!knownIds.has(lec.id)) {
        allAvailableLectures.push(lec);
        knownIds.add(lec.id);
      }
    }
    if (allAvailableLectures.length === 0) return [];
    const lecturesById = Object.fromEntries(allAvailableLectures.map((l) => [l.id, l]));

    if (homepageConfig?.featuredStrips?.length) {
      return homepageConfig.featuredStrips
        .map((strip) => {
          const lectures = (strip.lectureIds || []).map((id) => lecturesById[id]).filter(Boolean);
          if (lectures.length === 0) {
            const titleWords = strip.title.split(' ').filter((w) => w.length > 2);
            const matched = latestLectures.filter((lec) =>
              titleWords.some((kw) => lec.title?.includes(kw) || lec.description?.includes(kw))
            );
            return {
              title: strip.title,
              subtitle: strip.subtitle,
              accentColor: strip.accentColor,
              lectures: matched.length > 0 ? matched : latestLectures.slice(0, 6),
              viewAllHref: strip.viewAllHref,
            };
          }
          return {
            title: strip.title,
            subtitle: strip.subtitle,
            accentColor: strip.accentColor,
            lectures,
            viewAllHref: strip.viewAllHref,
          };
        })
        .filter((s) => s.lectures.length > 0);
    }

    return STRIP_TOPICS.map((topic) => {
      const matched = latestLectures.filter((lec) =>
        topic.keywords.some(
          (kw) => lec.title?.includes(kw) || lec.description?.includes(kw) || lec.programName?.includes(kw)
        )
      );
      return {
        title: topic.title,
        subtitle: topic.subtitle,
        accentColor: topic.accentColor,
        lectures: matched.length >= 2 ? matched : latestLectures.slice(0, 6),
        viewAllHref: topic.viewAllHref,
      };
    }).filter((s) => s.lectures.length > 0);
  }, [latestLectures, stripLectures, homepageConfig]);

  const { user } = useUser();
  const listenHistoryPath = user ? `users/${user.uid}/listenHistory` : null;
  const { data: listenHistory } = useCollection<ListenHistoryItem>(
    listenHistoryPath,
    useMemo(() => ({ orderBy: ['lastListened', 'desc'], limit: 30, once: true }), [])
  );

  const playlistsPath = user ? `users/${user.uid}/playlists` : null;
  const { data: playlists } = useCollection<Playlist>(
    playlistsPath,
    useMemo(() => ({ limit: 30, once: true }), [])
  );

  const paths = homepageConfig?.paths?.length ? homepageConfig.paths : DEFAULT_PATHS;
  const faqs = homepageConfig?.faqs?.length ? homepageConfig.faqs : DEFAULT_FAQS;
  const features = homepageConfig?.features ?? [];
  const hasCustomStrips = Boolean(homepageConfig?.featuredStrips?.length);
  const testimonials = homepageConfig?.testimonials?.length
    ? homepageConfig.testimonials.map((t) => ({ name: t.name, role: t.role, quote: t.quote }))
    : DEFAULT_TESTIMONIALS;

  return (
    <div className="pb-14 space-y-10 md:space-y-14">
      {/* ══════════════════════════════════════════════════════════════════
          1. DAILY & RESUME HUB (Hero + Resume Shelf + Daily Spiritual Sanctuary)
      ══════════════════════════════════════════════════════════════════ */}
      <MobileHomeView
        latestLectures={latestLectures}
        topPrograms={topPrograms}
        latestSeries={latestSeries}
        listenHistory={listenHistory}
        playlists={playlists}
        hijriDate={hijriDate}
        timeGreeting={timeGreeting}
        onOpenAbout={() => setIsAboutModalOpen(true)}
      />

      <div className="container mx-auto px-4 space-y-8 empty:hidden">
        <Suspense>
          <PinnedItems />
        </Suspense>
        <Suspense>
          <ContinueWatching />
        </Suspense>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          2. TABBED MEDIA DISCOVERY HUB (Collage Banner + Counters + Search + Tabs)
      ══════════════════════════════════════════════════════════════════ */}
      <section id="latest" className="container mx-auto px-4 space-y-6" dir="rtl">
        {/* Video Thumbnail Collage Showcase Banner with Animated Counters & Inline Search */}
        <div className="bento-spotlight relative overflow-hidden rounded-[28px] p-6 sm:p-8 lg:p-10">
          {/* Background Video Thumbnail Collage */}
          {mediaCollageThumbs.length > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 p-2 opacity-20 scale-105 -rotate-2"
            >
              {mediaCollageThumbs.map((src, i) => (
                <div key={i} className="rounded-xl overflow-hidden bg-black/40 aspect-video">
                  <img
                    src={src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-l from-[var(--spotlight-from,#0e3829)]/95 via-[var(--spotlight-from,#0e3829)]/88 to-[var(--spotlight-to,#05120d)]/92"
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="bento-lime-pill inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-black w-fit">
                <Headphones className="w-3.5 h-3.5" />
                <span>مكتبة الصوتيات والمرئيات</span>
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-black font-headline tracking-tight text-white">
                مركز <span className="text-spotlight-accent">الوسائط والمحاضرات</span>
              </h2>
              <p className="text-xs sm:text-sm text-white/80 max-w-xl font-medium leading-relaxed">
                تصفح أحدث المحاضرات، السلاسل العلمية، البرامج، والمقاطع القصيرة، أو ابحث مباشرةً داخل التفريغ النصي ومحتوى المنصة.
              </p>

              {/* Inline Direct Search Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = mediaSearchQuery.trim();
                  router.push(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
                }}
                className="flex flex-col sm:flex-row gap-2 max-w-xl pt-1"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-white/60 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={mediaSearchQuery}
                    onChange={(e) => setMediaSearchQuery(e.target.value)}
                    placeholder="ابحث في المحاضرات، السلاسل، التفريغ، والكتب..."
                    className="w-full h-11 pr-10 pl-4 rounded-2xl bg-white/12 border border-white/25 text-white placeholder:text-white/60 text-xs sm:text-sm font-semibold outline-none focus:bg-white/18 focus:border-spotlight-accent backdrop-blur-md transition-colors"
                  />
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button
                    type="submit"
                    className="h-11 px-5 rounded-2xl bento-lime-pill hover:opacity-95 font-black text-xs sm:text-sm border-0 cursor-pointer"
                  >
                    بحث
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      const q = mediaSearchQuery.trim();
                      router.push(q ? `/rag?q=${encodeURIComponent(q)}` : '/rag');
                    }}
                    className="h-11 px-3.5 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 text-white font-bold text-xs gap-1.5 cursor-pointer"
                    title="اسأل المساعد البحثي الذكي"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-spotlight-accent" />
                    <span className="hidden sm:inline">اسأل</span>
                  </Button>
                </div>
              </form>
            </div>

            {/* Animated Statistical Counters */}
            <div className="lg:col-span-5 grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md p-3.5 sm:p-4 text-center space-y-1">
                <p className="text-xl sm:text-3xl font-black text-spotlight-accent leading-none">
                  <AnimatedCounter value={mediaStats.seriesCount} />
                </p>
                <p className="text-[11px] sm:text-xs font-bold text-white/80">سلسلة علمية</p>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md p-3.5 sm:p-4 text-center space-y-1">
                <p className="text-xl sm:text-3xl font-black text-spotlight-accent leading-none">
                  <AnimatedCounter value={mediaStats.lecturesCount} />
                </p>
                <p className="text-[11px] sm:text-xs font-bold text-white/80">محاضرة ودرس</p>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md p-3.5 sm:p-4 text-center space-y-1">
                <p className="text-xl sm:text-3xl font-black text-spotlight-accent leading-none">
                  <AnimatedCounter value={mediaStats.hoursCount} suffix="+" />
                </p>
                <p className="text-[11px] sm:text-xs font-bold text-white/80">ساعة علم</p>
              </div>

              <Link
                href={
                  activeMediaTab === 'series'
                    ? '/series'
                    : activeMediaTab === 'programs'
                    ? '/programs'
                    : '/lectures'
                }
                className="col-span-3 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 text-xs sm:text-sm font-black text-white transition-colors"
              >
                <span>عرض كل {activeMediaTab === 'series' ? 'السلاسل' : activeMediaTab === 'programs' ? 'البرامج' : 'المحاضرات'}</span>
                <ArrowUpLeft className="h-4 w-4 text-spotlight-accent" />
              </Link>
            </div>
          </div>
        </div>

        {/* Media Hub Tab Switcher */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2">
          {[
            { id: 'lectures' as const, label: 'أحدث المحاضرات', icon: Headphones, count: regularLectures.length },
            { id: 'series' as const, label: 'السلاسل العلمية', icon: Layers, count: latestSeries.length },
            { id: 'programs' as const, label: 'البرامج والقنوات', icon: Podcast, count: topPrograms.length },
            ...(shorts.length > 0
              ? [{ id: 'shorts' as const, label: 'مقاطع قصيرة', icon: Play, count: shorts.length }]
              : []),
            { id: 'recommended' as const, label: 'مختارات لك', icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeMediaTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveMediaTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-black transition-all cursor-pointer border shrink-0',
                  isActive
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : 'bg-card text-muted-foreground border-border hover:text-foreground hover:border-primary/40'
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={cn(
                      'text-[10px] px-2 py-0.5 rounded-full tabular-nums',
                      isActive ? 'bg-white/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Media Hub Active Content */}
        <div className="space-y-8">
          {activeMediaTab === 'lectures' && (
            <LatestLecturesSection
              programs={topPrograms}
              regularLectures={regularLectures}
              listenHistory={listenHistory}
              playlists={playlists}
              embedded
            />
          )}

          {activeMediaTab === 'series' && (
            <PaginatedSection
              title="أحدث السلاسل"
              items={latestSeries}
              viewAllHref="/series"
              itemsPerPage={6}
              gridClassName="md:grid-cols-2 lg:grid-cols-3"
              renderItem={(item, index) => <SeriesCard series={item} index={index} key={item.id} />}
            />
          )}

          {activeMediaTab === 'programs' && (
            <FeaturedProgramsSection programs={topPrograms} embedded />
          )}

          {activeMediaTab === 'shorts' && shorts.length > 0 && (
            <div className="py-6 px-4 sm:px-7 bento-card rounded-[26px]">
              <ShortsCarousel shorts={shorts} embedded />
            </div>
          )}

          {activeMediaTab === 'recommended' && (
            <div className="space-y-8">
              <Suspense>
                <RecommendedLectures />
              </Suspense>
              {!hasCustomStrips && featuredStrips.length > 0 && <FeaturedStrips strips={featuredStrips} />}
            </div>
          )}
        </div>
      </section>

      {/* Auto-surface custom Featured Strips when configured in Admin Homepage Studio */}
      {hasCustomStrips && featuredStrips.length > 0 && (
        <section id="featured-strips" className="container mx-auto px-4 cv-auto" dir="rtl">
          <FeaturedStrips strips={featuredStrips} />
        </section>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          3. UNIFIED KNOWLEDGE HUB — "أبواب العلم والتزكية"
      ══════════════════════════════════════════════════════════════════ */}
      <section id="categories" className="container mx-auto px-4 cv-auto">
        <SectionHeading
          badge={t('خريطة المعرفة الشرعية', 'Islamic Knowledge Map')}
          title={t('أبواب العلم', 'Doors of')}
          highlight={t('والتزكية', 'Knowledge')}
          subtitle={t('بوابة منظمة تجمع القرآن الكريم والسنة النبوية والعلوم الشرعية وأدوات طالب العلم في مكان واحد.', 'An organized gateway uniting the Quran, Sunnah, Islamic sciences, and student tools.')}
          actionHref="/sciences-tree"
          actionLabel={t('شجرة العلوم', 'Sciences Tree')}
        />

        {/* Primary Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" dir="rtl">
          <div className="md:col-span-2 lg:row-span-2">
            <div className="bento-spotlight flex flex-col justify-between h-full min-h-[290px] p-6 sm:p-8">
              <div className="space-y-4 relative z-10">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-white/12 border border-white/20 flex items-center justify-center text-spotlight-accent">
                    <BookOpenCheck className="w-6 h-6" />
                  </div>
                  <span className="px-3.5 py-1 rounded-full bento-lime-pill text-[11px] font-black shadow-sm">
                    الركن الأعظم
                  </span>
                </div>
                <div className="space-y-2 pt-1">
                  <h3 className="text-xl sm:text-2xl font-black font-headline text-white leading-tight">
                    القرآن الكريم والتدبر
                  </h3>
                  <p className="text-white/80 text-xs sm:text-sm leading-relaxed max-w-md font-medium">
                    تصفح المصحف الشامل مع التفسير الموضوعي، واستمع إلى البث المباشر لإذاعة القرآن الكريم وكبار القراء.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-6 relative z-10">
                <Button asChild className="rounded-full bento-lime-pill hover:opacity-95 font-black px-5 h-10 text-xs sm:text-sm border-0 shadow-sm">
                  <Link href="/quran" prefetch={false} className="flex items-center gap-2">
                    <span>المصحف والتدبر</span>
                    <ArrowUpLeft className="w-4 h-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  className="rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white font-bold px-4 h-10 text-xs sm:text-sm"
                >
                  <Link href="/quran?view=radio" className="flex items-center gap-2">
                    <Radio className="w-4 h-4 text-spotlight-accent" />
                    <span>إذاعة القرآن</span>
                  </Link>
                </Button>
              </div>
            </div>
          </div>

          {CORE_SCIENCES.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link key={cat.href} href={cat.href} className="block h-full group">
                <div className="bento-card p-5 h-full flex flex-col justify-between gap-4 hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <div
                      className={cn(
                        'w-11 h-11 rounded-2xl border flex items-center justify-center',
                        cat.pastelClass
                      )}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="bento-arrow-btn">
                      <ArrowUpLeft className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-black text-base sm:text-lg text-foreground font-headline group-hover:text-primary transition-colors">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed font-medium">
                      {cat.desc}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* 2 Spotlight Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4" dir="rtl">
          {[
            {
              name: 'ما لا يسع المسلم جهله',
              desc: 'العلوم والأساسيات العينية المفروضة والتأصيل الشرعي الميسر للمبتدئين',
              icon: BookOpenCheck,
              pastelClass: 'bento-pastel-mint',
              href: '/essential-knowledge',
              image: '/images/essential_knowledge_cover.png',
            },
            {
              name: 'المكتبة والكتب المشروحة',
              desc: 'المكتبة العلمية الرقمية للمتون والمؤلفات المعتمدة وشروحها الصوتية',
              icon: Library,
              pastelClass: 'bento-pastel-amber',
              href: '/books',
              image: '/images/book_card_cover.png',
            },
          ].map((spotlight) => {
            const Icon = spotlight.icon;
            return (
              <Link key={spotlight.href} href={spotlight.href} className="group block">
                <div className="bento-card relative p-5 sm:p-6 overflow-hidden flex items-center justify-between gap-4 min-h-[120px] hover:-translate-y-0.5">
                  <div className="absolute inset-0 z-0 opacity-[0.06] group-hover:opacity-[0.12] transition-opacity duration-300">
                    <Image
                      src={spotlight.image}
                      alt={spotlight.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-l from-card via-card/75 to-transparent" />
                  </div>
                  <div className="relative z-10 flex items-center gap-3.5">
                    <div
                      className={cn(
                        'w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0',
                        spotlight.pastelClass
                      )}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base sm:text-lg font-black font-headline text-foreground group-hover:text-primary transition-colors">
                        {spotlight.name}
                      </h3>
                      <p className="text-xs text-muted-foreground font-medium max-w-md">{spotlight.desc}</p>
                    </div>
                  </div>
                  <span className="bento-arrow-btn relative z-10">
                    <ArrowUpLeft className="w-4 h-4" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          4. STRUCTURED LEARNING PATHWAYS
      ══════════════════════════════════════════════════════════════════ */}
      <section id="pathways" className="container mx-auto px-4 cv-auto">
        <SectionHeading
          badge={t('مسارات علمية متدرجة', 'Structured Learning Paths')}
          title={t('خارطة طريقٍ', 'Structured')}
          highlight={t('ممنهجة', 'Roadmaps')}
          subtitle={t('«من أراد العلم فليقرأ القرآن، ومن أراد الفهم فليقرأ سيرة النبي ﷺ، ومن أراد الحكمة فليأخذ من كل فن نصيباً»', 'Guided curriculums designed step-by-step for seekers of beneficial knowledge.')}
          actionHref="/pathways"
          actionLabel={t('جميع المسارات', 'All Pathways')}
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5" dir="rtl">
          {paths.map((path, idx) => {
            const IconComponent = iconMap[path.icon as string] || BookOpen;
            const pastelStyles = ['bento-pastel-sky', 'bento-pastel-peach', 'bento-pastel-mint'];
            const pastelClass = pastelStyles[idx % pastelStyles.length];
            return (
              <div
                key={idx}
                className={cn(
                  'bento-card p-6 flex flex-col justify-between relative overflow-hidden hover:-translate-y-0.5',
                  idx === 0 && 'border-primary/35'
                )}
              >
                <div className="absolute top-5 left-5 text-5xl font-black text-foreground/[0.04] tabular-nums select-none pointer-events-none">
                  0{idx + 1}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div
                      className={cn(
                        'w-12 h-12 rounded-2xl flex items-center justify-center border',
                        pastelClass
                      )}
                    >
                      <IconComponent className="w-6 h-6" />
                    </div>
                    {idx === 0 && (
                      <span className="px-3 py-1 rounded-full bento-lime-pill text-[10px] font-black">
                        المسار الموصى به
                      </span>
                    )}
                  </div>

                  <h3 className="text-lg sm:text-xl font-black font-headline mb-2 text-foreground">{path.title}</h3>
                  <p className="text-muted-foreground text-xs sm:text-sm mb-4 leading-relaxed font-medium">
                    {path.desc}
                  </p>

                  <div className="space-y-2.5 pt-4 border-t border-border/70">
                    <div className="text-[11px] font-black text-muted-foreground">
                      منهج المسار
                    </div>
                    {path.parts.map((part, i) => (
                      <div key={i} className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            'w-6 h-6 rounded-full flex items-center justify-center text-xs font-black border shrink-0 tabular-nums',
                            pastelClass
                          )}
                        >
                          {i + 1}
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-foreground/90">{part}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <Button
                  asChild
                  className={cn(
                    'w-full mt-6 h-10 rounded-full font-black transition-colors text-xs sm:text-sm',
                    idx === 0
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                      : 'bg-muted hover:bg-primary text-foreground hover:text-primary-foreground border border-border hover:border-primary'
                  )}
                >
                  <Link href={getPathHref(path)} className="flex items-center justify-center gap-2">
                    <span>ابدأ المسار الآن</span>
                    <ArrowUpLeft className="w-4 h-4" />
                  </Link>
                </Button>
              </div>
            );
          })}
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          7. INSPIRATION, TESTIMONIALS & FAQ
      ══════════════════════════════════════════════════════════════════ */}
      <section className="container mx-auto px-4 space-y-12 cv-auto">
        <div className="max-w-4xl mx-auto">
          <InspirationSlider customQuote={homepageConfig?.quote} />
        </div>

        {/* Platform Features (Why Waqfah) — Controlled from Admin Homepage Studio */}
        {features.length > 0 && (
          <div id="features" dir="rtl">
            <SectionHeading
              badge="لماذا وقفة؟"
              title="مميزات"
              highlight="المنصة"
              subtitle="تجربة علمية هادئة وموثوقة صُممت لتيسير طلب العلم في كل وقت."
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {features.map((feat, idx) => {
                const FeatIcon = iconMap[feat.icon] || Star;
                return (
                  <div key={idx} className="bento-card p-6 space-y-3 hover:-translate-y-0.5">
                    <div
                      className={cn(
                        'w-11 h-11 rounded-2xl flex items-center justify-center',
                        feat.color || 'bg-primary/10 text-primary'
                      )}
                    >
                      <FeatIcon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base sm:text-lg font-black font-headline text-foreground">
                      {feat.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed font-medium">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <SectionHeading
            badge="تجارب طلاب العلم"
            title="أصوات من رحاب"
            highlight="المنصة"
            subtitle="أثر الوقف العلمي لا يقاس بالأرقام فحسب، بل بحياة تغيرت وعقول استنارت."
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5" dir="rtl">
            {testimonials.map((tItem, idx) => (
              <div key={idx} className="bento-card p-6 relative flex flex-col justify-between">
                <Quote className="absolute top-5 left-5 w-7 h-7 text-primary/15" />
                <div>
                  <div className="flex gap-1 mb-3">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    ))}
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed mb-5 text-foreground/90 font-medium">«{tItem.quote}»</p>
                </div>
                <div className="flex items-center gap-3 pt-4 border-t border-border/60">
                  <div className="w-9 h-9 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center font-black text-sm text-primary">
                    {tItem.name[0]}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-foreground">{tItem.name}</h4>
                    <p className="text-xs text-muted-foreground">{tItem.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div id="faq" className="max-w-4xl mx-auto">
          <div className="text-center mb-6 space-y-2">
            <h2 className="text-2xl md:text-3xl font-black font-headline tracking-tight text-foreground">
              الأسئلة الشائعة
            </h2>
            <p className="text-muted-foreground text-xs sm:text-sm font-medium">
              كل ما تحتاج معرفته عن استخدام المنصة ودعم المشروع.
            </p>
          </div>
          <Accordion type="single" collapsible className="w-full space-y-3">
            {faqs.map((item, idx) => (
              <AccordionItem
                key={idx}
                value={`item-${idx}`}
                className="bg-card rounded-2xl px-5 border border-border overflow-hidden transition-colors hover:border-primary/40 shadow-sm"
              >
                <AccordionTrigger className="text-right py-4 font-bold text-sm sm:text-base text-foreground hover:no-underline hover:text-primary transition-colors">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="text-right text-muted-foreground leading-relaxed pb-4 text-xs sm:text-sm">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          8. UNIFIED CLOSING: WAQF CONTRIBUTION & NEWSLETTER
      ══════════════════════════════════════════════════════════════════ */}
      <section className="container mx-auto px-4 cv-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" dir="rtl">
          <div className="lg:col-span-7 bento-spotlight p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3 relative z-10">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/20 text-spotlight-accent text-xs font-black w-fit">
                <HeartHandshake className="w-4 h-4 text-spotlight-accent" />
                <span>{t('ساهم في الأجر', 'Share the Reward')}</span>
              </div>
              <h2 className="text-xl sm:text-3xl font-black font-headline tracking-tight text-white">
                {t('كن جزءاً من رحلة', 'Be part of spreading')} <span className="text-spotlight-accent">{t('نشر العلم', 'knowledge')}</span>
              </h2>
              <p className="text-xs sm:text-sm text-white/80 font-medium leading-relaxed max-w-xl">
                {t('ساهم في استكمال هذا المشروع الوقفي وتوسيع انتشاره ليصل العلم لكل طالب وراغب. وقفتك اليوم هي صدقة جارية وأجر مستمر.', 'Support this non-profit Islamic endowment so beneficial knowledge reaches every seeker worldwide.')}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 relative z-10">
              <Button
                asChild
                size="lg"
                className="h-11 px-6 rounded-full text-xs sm:text-sm font-black bento-lime-pill hover:opacity-95 border-0 shadow-sm"
              >
                <Link href="/donations" prefetch={false} className="flex items-center gap-2">
                  <Heart className="w-4 h-4 fill-current" />
                  <span>{t('ادعم المشروع الآن', 'Support Now')}</span>
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="h-11 px-6 rounded-full text-xs sm:text-sm font-bold bg-white/12 hover:bg-white/20 border border-white/20 text-white"
              >
                <Link href="/contact" prefetch={false} className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-spotlight-accent" />
                  <span>{t('تطوع معنا', 'Volunteer')}</span>
                </Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5 bento-card rounded-[24px] p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="w-11 h-11 rounded-2xl bento-pastel-mint border flex items-center justify-center">
                <Mail className="w-5 h-5" />
              </div>
              <h3 className="text-lg sm:text-xl font-black font-headline text-foreground">{t('ابقَ على اتصال بكل جديد', 'Stay Updated')}</h3>
              <p className="text-xs sm:text-sm text-muted-foreground font-medium leading-relaxed">
                {t('اشترك لتصلك أحدث المحاضرات والسلاسل العلمية فور صدورها.', 'Subscribe to receive the latest lectures and series upon release.')}
              </p>
            </div>

            <form
              className="space-y-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newsletterEmail.trim()) return;
                setNewsletterSent(true);
                setNewsletterEmail('');
              }}
            >
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => {
                    setNewsletterEmail(e.target.value);
                    if (newsletterSent) setNewsletterSent(false);
                  }}
                  placeholder="بريدك الإلكتروني"
                  className="flex-1 h-11 px-4 rounded-full bg-muted/40 border border-border text-xs sm:text-sm font-bold outline-none focus:border-primary"
                />
                <Button type="submit" className="h-11 px-5 rounded-full font-bold shrink-0 cursor-pointer text-xs sm:text-sm">
                  <Send className="w-4 h-4 ml-1.5" />
                  <span>اشترك</span>
                </Button>
              </div>
              {newsletterSent && (
                <p className="text-xs font-bold text-emerald-500">تم تسجيل بريدك بنجاح، جزاك الله خيراً.</p>
              )}
            </form>

            <div className="flex items-center gap-3 pt-2 border-t border-border/60">
              <span className="text-xs text-muted-foreground font-bold">قنواتنا:</span>
              <Link
                href="/contact"
                aria-label="التواصل عبر الواتساب"
                className="p-2 rounded-full bg-muted border border-border hover:border-sky-500/40 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-sky-500" />
              </Link>
              <Link
                href="/contact"
                aria-label="التواصل عبر تليجرام"
                className="p-2 rounded-full bg-muted border border-border hover:border-blue-500/40 transition-colors"
              >
                <Send className="w-4 h-4 text-blue-500" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {isAboutModalOpen && (
        <AboutPlatformModal open={isAboutModalOpen} onOpenChange={setIsAboutModalOpen} />
      )}
    </div>
  );
}
