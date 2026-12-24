'use client';

import { useState, useMemo } from 'react';
import {
  ArrowDownUp,
  Clapperboard,
  Clock,
  HelpCircle,
  ListVideo,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {
  SeriesCard,
  getSeriesYear,
  isCoreSeries,
  isQASeries,
} from '@/components/series-card';
import { useCollection } from '@/firebase';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { normalizeArabic, cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';
import type { Series } from '@/lib/types';

type SeriesFilterTab = 'all' | 'core' | 'qa';
type SeriesSortOrder = 'core_first' | 'newest' | 'oldest' | 'most_episodes' | 'alphabetical';

function getSeriesDateMs(series: Series): number {
  const ts = series.createdAt as unknown;
  if (!ts) return 0;
  if (typeof ts === 'string' || typeof ts === 'number') {
    const d = Date.parse(String(ts));
    return Number.isNaN(d) ? 0 : d;
  }
  if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().getTime();
  }
  if (typeof (ts as { seconds?: number }).seconds === 'number') {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function SeriesListSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          className="h-[340px] rounded-2xl bg-muted/50 animate-pulse border border-border"
        />
      ))}
    </div>
  );
}

export default function SeriesListPage() {
  const { t, isRtl } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SeriesFilterTab>('all');
  const [sortBy, setSortBy] = useState<SeriesSortOrder>('core_first');
  const [showAllSeries, setShowAllSeries] = useState(false);

  const seriesQueryOptions = useMemo(() => {
    const needsExpanded =
      showAllSeries || searchQuery.trim().length > 0 || activeTab !== 'all' || sortBy !== 'newest';
    return {
      orderBy: ['createdAt', 'desc'] as [string, 'desc'],
      limit: needsExpanded ? 200 : 36,
      once: true,
    };
  }, [showAllSeries, searchQuery, activeTab, sortBy]);

  const { data: allSeries, isLoading } = useCollection<Series>('series', seriesQueryOptions);

  const { totalLecturesCount, totalHours, coreCount, qaCount } = useMemo(() => {
    if (!allSeries) {
      return { totalLecturesCount: 0, totalHours: 0, coreCount: 0, qaCount: 0 };
    }
    let lecturesSum = 0;
    let durationSec = 0;
    let core = 0;
    let qa = 0;
    for (const s of allSeries) {
      lecturesSum += s.lectureCount || 0;
      durationSec += s.totalDuration || 0;
      if (isCoreSeries(s)) core++;
      if (isQASeries(s)) qa++;
    }
    return {
      totalLecturesCount: lecturesSum,
      totalHours: durationSec > 0 ? Math.round(durationSec / 3600) : 0,
      coreCount: core,
      qaCount: qa,
    };
  }, [allSeries]);

  const filteredSeries = useMemo(() => {
    if (!allSeries) return [];
    let list = [...allSeries];

    if (activeTab === 'core') {
      list = list.filter((s) => isCoreSeries(s));
    } else if (activeTab === 'qa') {
      list = list.filter((s) => isQASeries(s));
    }

    if (searchQuery.trim()) {
      const q = normalizeArabic(searchQuery.toLowerCase());
      list = list.filter(
        (s) =>
          normalizeArabic(s.title.toLowerCase()).includes(q) ||
          normalizeArabic((s.description || '').toLowerCase()).includes(q) ||
          normalizeArabic((s.programName || '').toLowerCase()).includes(q) ||
          String(getSeriesYear(s) || '').includes(q)
      );
    }

    list.sort((a, b) => {
      switch (sortBy) {
        case 'core_first': {
          const coreDiff = Number(isCoreSeries(b)) - Number(isCoreSeries(a));
          if (coreDiff !== 0) return coreDiff;
          return getSeriesDateMs(b) - getSeriesDateMs(a);
        }
        case 'oldest':
          return getSeriesDateMs(a) - getSeriesDateMs(b);
        case 'most_episodes':
          return (b.lectureCount || 0) - (a.lectureCount || 0);
        case 'alphabetical':
          return (a.title || '').localeCompare(b.title || '', 'ar');
        case 'newest':
        default:
          return getSeriesDateMs(b) - getSeriesDateMs(a);
      }
    });

    return list;
  }, [allSeries, activeTab, searchQuery, sortBy]);

  return (
    <div className="min-h-screen pb-20" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="container mx-auto px-3 sm:px-6 pt-6 md:pt-10 space-y-8">
        {/* Bento Spotlight Header */}
        <header className="bento-spotlight p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 relative z-10">
            <div className="bento-lime-pill inline-flex items-center gap-2 px-3.5 py-1 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('منهجية الطلب والبناء العلمي', 'Structured Learning Series')}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black font-headline text-white tracking-tight">
              {t('السلاسل', 'Scientific')} <span className="text-spotlight-accent">{t('العلمية', 'Series')}</span>
            </h1>
            <p className="text-sm md:text-base text-white/80 max-w-2xl leading-relaxed">
              {t(
                'تعلّم العلم الشرعي بخطوات ثابتة ومنهجية واضحة عبر سلاسل مترابطة تشمل شتى فنون المعرفة.',
                'Learn step by step through structured series across Islamic sciences and spiritual growth.'
              )}
            </p>
          </div>

          {/* Live Stats */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold relative z-10 tabular-nums">
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-white backdrop-blur-md">
              <ListVideo className="w-4 h-4 text-spotlight-accent" />
              <span>{allSeries?.length || 0} {t('سلسلة', 'Series')}</span>
            </div>
            {totalLecturesCount > 0 && (
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-white backdrop-blur-md">
                <Clapperboard className="w-4 h-4 text-spotlight-accent" />
                <span>{totalLecturesCount} {t('محاضرة', 'Lectures')}</span>
              </div>
            )}
            {totalHours > 0 && (
              <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-white backdrop-blur-md">
                <Clock className="w-4 h-4 text-spotlight-accent" />
                <span>{totalHours} {t('ساعة', 'Hours')}</span>
              </div>
            )}
          </div>
        </header>

        {/* Search, Category Tabs & Sort Toolbar */}
        <section className="bento-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 lg:max-w-md">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder={t('ابحث عن سلسلة علمية أو برنامج أو سنة...', 'Search series, program, or year...')}
                className="pr-10 pl-9 h-11 bg-background border-border rounded-xl text-sm font-medium"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t('مسح البحث', 'Clear search')}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Sort Control */}
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5 shrink-0">
                <ArrowDownUp className="w-3.5 h-3.5 text-primary" />
                <span>{t('الترتيب:', 'Sort:')}</span>
              </span>
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as SeriesSortOrder)}>
                <SelectTrigger className="h-11 w-full sm:w-52 bg-background border-border rounded-xl text-xs sm:text-sm font-bold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="core_first">{t('المركزية أولًا', 'Core First')}</SelectItem>
                  <SelectItem value="newest">{t('الأحدث', 'Newest')}</SelectItem>
                  <SelectItem value="oldest">{t('الأقدم', 'Oldest')}</SelectItem>
                  <SelectItem value="most_episodes">{t('الأكثر حلقات', 'Most Episodes')}</SelectItem>
                  <SelectItem value="alphabetical">{t('أبجدياً', 'Alphabetical')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Filter Tabs: All / Core Materials / Q&A */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border/60">
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="تصنيف السلاسل">
              {(
                [
                  { id: 'all', label: t('الكل', 'All'), count: allSeries?.length || 0, icon: ListVideo },
                  { id: 'core', label: t('مواد مركزية', 'Core Materials'), count: coreCount, icon: Star },
                  { id: 'qa', label: t('أسئلة وأجوبة', 'Q&A'), count: qaCount, icon: HelpCircle },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer tabular-nums',
                      active
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-background text-muted-foreground border-border hover:border-primary/40 hover:text-foreground'
                    )}
                  >
                    <tab.icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        'px-1.5 py-0.5 rounded-full text-[10px] font-black',
                        active
                          ? 'bg-primary-foreground/20 text-primary-foreground'
                          : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-muted-foreground font-semibold tabular-nums">
              {t('المعروض:', 'Showing:')} <strong className="text-foreground">{filteredSeries.length}</strong>
            </div>
          </div>
        </section>

        {/* Grid */}
        {isLoading ? (
          <SeriesListSkeleton />
        ) : filteredSeries.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSeries.map((series, index) => (
                <SeriesCard series={series} key={series.id} index={index} />
              ))}
            </div>
            {!showAllSeries && !searchQuery.trim() && activeTab === 'all' && (allSeries?.length || 0) >= 36 && (
              <div className="flex justify-center pt-4">
                <Button
                  variant="outline"
                  onClick={() => setShowAllSeries(true)}
                  className="rounded-full px-7 h-11 font-bold"
                >
                  {t('تحميل المزيد من السلاسل', 'Load More Series')}
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-20 bg-card/50 border border-dashed border-border rounded-3xl space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-muted flex items-center justify-center">
              <Search className="h-7 w-7 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <p className="text-lg font-bold text-foreground">
                {t('لا توجد سلاسل مطابقة', 'No matching series found')}
              </p>
              <p className="text-sm text-muted-foreground">
                {t('جرّب اختيار تبويب «الكل» أو البحث بكلمة أخرى.', 'Try another tab or keyword.')}
              </p>
            </div>
            {(searchQuery || activeTab !== 'all') && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchQuery('');
                  setActiveTab('all');
                }}
                className="rounded-xl font-bold"
              >
                {t('عرض كل السلاسل', 'Show All Series')}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
