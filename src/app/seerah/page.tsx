'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Calendar,
  MapPin,
  Heart,
  Sword,
  Users,
  Compass,
  BookOpen,
  HelpCircle,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Clock,
  Crown,
  ScrollText,
  Mail,
  Search,
  Trophy,
  RotateCcw,
  Shield,
  ArrowUpLeft,
  Star,
  Sun,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useReadingMode } from '@/components/reading-provider';
import { ReadingModeToggle } from '@/components/reading-mode-toggle';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  SEERAH_TIMELINE,
  SHAMAIL_TRAITS,
  PROPHETIC_DAY_SLOTS,
  SEERAH_BATTLES,
  COMPANIONS_LIST,
  LINEAGE_CHAIN,
  MADINAH_CONSTITUTION_CLAUSES,
  ROYAL_LETTERS,
  SEERAH_PLACES,
  MIRACLES_LIST,
  SEERAH_QUIZ_BANK,
  type SeerahEraId,
  type SeerahTimelineEvent,
  type BattleRecord,
  type CompanionProfile,
} from '@/app/seerah/seerah-data';

type MainTab = 'timeline' | 'shamail' | 'battles' | 'people' | 'atlas' | 'quiz';

const READ_STORAGE_KEY = 'waqfah_seerah_read_v1';
const BOOKMARKS_STORAGE_KEY = 'waqfah_seerah_bookmarks_v1';
const SUNNAH_STORAGE_KEY = 'waqfah_seerah_sunnah_v1';
const SALAWAT_STORAGE_KEY = 'waqfah_seerah_salawat_v1';

export default function SeerahPage() {
  const { isReadingMode, fontSize } = useReadingMode();
  const { toast } = useToast();

  const [isClient, setIsClient] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>('timeline');

  // Timeline filters & modal
  const [eraFilter, setEraFilter] = useState<'all' | SeerahEraId>('all');
  const [timelineSearch, setTimelineSearch] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<SeerahTimelineEvent | null>(null);

  // Battles & Companions modals / filters
  const [selectedBattle, setSelectedBattle] = useState<BattleRecord | null>(null);
  const [companionGroup, setCompanionGroup] = useState<
    'الكل' | 'الخلفاء الراشدون' | 'أمهات المؤمنين' | 'الصحابة القادة'
  >('الكل');
  const [companionSearch, setCompanionSearch] = useState('');
  const [selectedCompanion, setSelectedCompanion] = useState<CompanionProfile | null>(null);

  // User progress & trackers
  const [readEventIds, setReadEventIds] = useState<string[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [dailySunnahIds, setDailySunnahIds] = useState<string[]>([]);
  const [salawatCount, setSalawatCount] = useState(0);

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  useEffect(() => {
    setIsClient(true);
    const todayKey = new Date().toISOString().slice(0, 10);

    try {
      const savedRead = localStorage.getItem(READ_STORAGE_KEY);
      if (savedRead) setReadEventIds(JSON.parse(savedRead));
    } catch {
      // ignore
    }
    try {
      const savedBookmarks = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      if (savedBookmarks) setBookmarkedIds(JSON.parse(savedBookmarks));
    } catch {
      // ignore
    }
    try {
      const savedSunnah = localStorage.getItem(SUNNAH_STORAGE_KEY);
      if (savedSunnah) {
        const parsed = JSON.parse(savedSunnah);
        if (parsed.date === todayKey && Array.isArray(parsed.ids)) {
          setDailySunnahIds(parsed.ids);
        }
      }
    } catch {
      // ignore
    }
    try {
      const savedSalawat = localStorage.getItem(SALAWAT_STORAGE_KEY);
      if (savedSalawat) {
        const parsed = JSON.parse(savedSalawat);
        if (parsed.date === todayKey && typeof parsed.count === 'number') {
          setSalawatCount(parsed.count);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleReadEvent = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const next = readEventIds.includes(id)
      ? readEventIds.filter((x) => x !== id)
      : [...readEventIds, id];
    setReadEventIds(next);
    try {
      localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const toggleBookmark = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const exists = bookmarkedIds.includes(id);
    const next = exists
      ? bookmarkedIds.filter((x) => x !== id)
      : [...bookmarkedIds, id];
    setBookmarkedIds(next);
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    toast({
      title: exists ? 'تمت الإزالة من المحفوظات' : 'تم حفظ المحطة في مفضلتك',
    });
  };

  const toggleDailySunnah = (id: string) => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const next = dailySunnahIds.includes(id)
      ? dailySunnahIds.filter((x) => x !== id)
      : [...dailySunnahIds, id];
    setDailySunnahIds(next);
    try {
      localStorage.setItem(
        SUNNAH_STORAGE_KEY,
        JSON.stringify({ date: todayKey, ids: next })
      );
    } catch {
      // ignore
    }
  };

  const incrementSalawat = () => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const next = salawatCount + 1;
    setSalawatCount(next);
    try {
      localStorage.setItem(
        SALAWAT_STORAGE_KEY,
        JSON.stringify({ date: todayKey, count: next })
      );
    } catch {
      // ignore
    }
  };

  const filteredEvents = useMemo(() => {
    const q = timelineSearch.trim();
    return SEERAH_TIMELINE.filter((ev) => {
      const matchEra = eraFilter === 'all' || ev.era === eraFilter;
      const matchSearch =
        !q ||
        ev.title.includes(q) ||
        ev.summary.includes(q) ||
        ev.location.includes(q);
      return matchEra && matchSearch;
    });
  }, [eraFilter, timelineSearch]);

  const filteredCompanions = useMemo(() => {
    const q = companionSearch.trim();
    return COMPANIONS_LIST.filter((c) => {
      const matchGroup = companionGroup === 'الكل' || c.group === companionGroup;
      const matchSearch =
        !q || c.name.includes(q) || c.title.includes(q) || c.highlight.includes(q);
      return matchGroup && matchSearch;
    });
  }, [companionGroup, companionSearch]);

  const readPercent = Math.round(
    (readEventIds.length / SEERAH_TIMELINE.length) * 100
  );

  const handleQuizOption = (idx: number) => {
    if (quizSelected !== null) return;
    setQuizSelected(idx);
    if (idx === SEERAH_QUIZ_BANK[quizIndex].correct) {
      setQuizScore((prev) => prev + 1);
    }
  };

  const handleNextQuestion = () => {
    if (quizIndex < SEERAH_QUIZ_BANK.length - 1) {
      setQuizIndex((prev) => prev + 1);
      setQuizSelected(null);
    } else {
      setQuizFinished(true);
    }
  };

  const handleResetQuiz = () => {
    setQuizIndex(0);
    setQuizSelected(null);
    setQuizScore(0);
    setQuizFinished(false);
  };

  const handleCopyText = (text: string, label = 'تم النسخ') => {
    navigator.clipboard.writeText(text);
    toast({ title: label });
  };

  if (!isClient) return null;

  return (
    <div className="min-h-screen bg-background text-foreground pb-24" dir="rtl">
      <div
        className={cn(
          'container mx-auto max-w-7xl px-3 sm:px-6 pt-5 md:pt-7 space-y-6',
          isReadingMode && 'reading-content'
        )}
      >
        {/* Top Utility Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/12 border border-amber-500/25 text-amber-700 dark:text-amber-400 text-xs font-black">
            <Sparkles className="w-3.5 h-3.5" />
            <span>السيرة النبوية الشاملة • صلى الله عليه وسلم</span>
          </div>

          <div className="flex items-center gap-2">
            <ReadingModeToggle />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveTab('quiz')}
              className="rounded-full h-9 px-4 text-xs font-bold gap-1.5"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>اختبر معرفتك</span>
            </Button>
          </div>
        </div>

        {/* ─── 1. HERO BENTO SPLIT ─── */}
        {!isReadingMode && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Spotlight Hero (8 cols) */}
            <div className="lg:col-span-8 bento-spotlight p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3 relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/15 text-xs font-bold">
                    <Sun className="w-3.5 h-3.5" />
                    <span>«لَقَدْ كَانَ لَكُمْ فِي رَسُولِ اللَّهِ أُسْوَةٌ حَسَنَةٌ»</span>
                  </span>
                  <span className="text-xs font-bold opacity-85">
                    تاريخ • شمائل • غزوات • اقتداء عملي
                  </span>
                </div>

                <h1 className="text-3xl sm:text-4xl md:text-5xl font-black font-headline leading-tight">
                  رحلة النور في السيرة النبوية
                </h1>
                <p className="text-sm sm:text-base opacity-90 max-w-2xl leading-relaxed">
                  استكشف سيرة خير البشر ﷺ منظمةً حسب المراحل الزمنية، الشمائل والأخلاق، الغزوات والوثائق الدستورية، وسير آل البيت والصحابة مع دروس تطبيقية لحياتك اليومية.
                </p>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10">
                <div className="p-3.5 rounded-2xl bg-white/12 border border-white/15 backdrop-blur-md">
                  <span className="text-[11px] font-bold opacity-80 block">
                    تقدّمك في المحطات
                  </span>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums mt-1 block">
                    {readPercent}%
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/12 border border-white/15 backdrop-blur-md">
                  <span className="text-[11px] font-bold opacity-80 block">
                    غزوات ومواقف كبرى
                  </span>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums mt-1 block">
                    {SEERAH_BATTLES.length}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/12 border border-white/15 backdrop-blur-md">
                  <span className="text-[11px] font-bold opacity-80 block">
                    سير الأصحاب والأمهات
                  </span>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums mt-1 block">
                    {COMPANIONS_LIST.length}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/12 border border-white/15 backdrop-blur-md">
                  <span className="text-[11px] font-bold opacity-80 block">
                    محطاتك المحفوظة
                  </span>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums mt-1 block">
                    {bookmarkedIds.length}
                  </span>
                </div>
              </div>

              {/* Quick CTA Pills */}
              <div className="flex flex-wrap items-center gap-2.5 relative z-10">
                <Button
                  type="button"
                  onClick={() => setActiveTab('timeline')}
                  className="h-10 px-5 rounded-full bento-lime-pill border-0 font-black text-xs sm:text-sm gap-2 hover:opacity-95"
                >
                  <Calendar className="w-4 h-4" />
                  <span>تصفح الخط الزمني</span>
                </Button>
                <Button
                  type="button"
                  onClick={() => setActiveTab('shamail')}
                  variant="ghost"
                  className="h-10 px-5 rounded-full bg-white/15 hover:bg-white/25 text-current border border-white/20 text-xs sm:text-sm font-bold gap-2"
                >
                  <Heart className="w-4 h-4" />
                  <span>الشمائل والاقتداء</span>
                </Button>
                <Button
                  type="button"
                  onClick={() => setActiveTab('people')}
                  variant="ghost"
                  className="h-10 px-5 rounded-full bg-white/15 hover:bg-white/25 text-current border border-white/20 text-xs sm:text-sm font-bold gap-2"
                >
                  <Users className="w-4 h-4" />
                  <span>آل البيت والصحابة</span>
                </Button>
              </div>
            </div>

            {/* Sidebar Bento Stack (4 cols) */}
            <div className="lg:col-span-4 flex flex-col gap-5">
              {/* Interactive Salawat Counter Card */}
              <div className="bento-card bento-pastel-amber p-5 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-black text-foreground">
                      وِرد الصلاة على النبي ﷺ اليوم
                    </h2>
                    <p className="text-[11px] text-muted-foreground">
                      «من صلى عليّ واحدة صلى الله عليه عشراً»
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-background/80 border border-border text-sm font-black tabular-nums text-foreground">
                    {salawatCount}
                  </span>
                </div>

                <Button
                  type="button"
                  onClick={incrementSalawat}
                  className="w-full h-11 rounded-full bento-lime-pill border-0 font-black text-xs sm:text-sm gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ</span>
                </Button>
              </div>

              {/* Daily Prophetic Habit Tracker */}
              <div className="bento-card p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <h2 className="text-sm font-black text-foreground">
                      سنن الاقتداء اليومي
                    </h2>
                  </div>
                  <span className="text-xs font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                    {dailySunnahIds.length}/{PROPHETIC_DAY_SLOTS.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {PROPHETIC_DAY_SLOTS.map((slot) => {
                    const checked = dailySunnahIds.includes(slot.id);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => toggleDailySunnah(slot.id)}
                        className={cn(
                          'w-full text-right p-2.5 rounded-xl border transition-all flex items-center gap-2.5',
                          checked
                            ? 'bg-emerald-500/10 border-emerald-500/30'
                            : 'bg-muted/35 border-border hover:bg-muted/60'
                        )}
                      >
                        <span
                          className={cn(
                            'w-5 h-5 rounded-md border flex items-center justify-center shrink-0',
                            checked
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'bg-background border-border text-transparent'
                          )}
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={3} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-black text-foreground">
                            {slot.sunnahHabit}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {slot.timeRange}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ─── 2. ORGANIZED 6-TAB BAR ─── */}
        <div className="bento-card p-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'timeline', label: 'الخط الزمني', icon: Calendar, count: SEERAH_TIMELINE.length },
            { id: 'shamail', label: 'الشمائل واليوم النبوي', icon: Heart },
            { id: 'battles', label: 'الغزوات والوثائق', icon: Sword, count: SEERAH_BATTLES.length },
            { id: 'people', label: 'آل البيت والصحابة', icon: Users, count: COMPANIONS_LIST.length },
            { id: 'atlas', label: 'المعالم والمعجزات', icon: Compass },
            { id: 'quiz', label: 'الاختبار والمحفوظات', icon: HelpCircle },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as MainTab)}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-black whitespace-nowrap transition-all',
                  active
                    ? 'bento-lime-pill shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full text-[11px] tabular-nums',
                      active ? 'bg-black/15' : 'bg-muted text-foreground'
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ─── 3. TAB CONTENT ─── */}
        <AnimatePresence mode="wait">
          {/* TAB 1: TIMELINE */}
          {activeTab === 'timeline' && (
            <motion.div
              key="timeline"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-5"
            >
              {/* Era Filters & Search */}
              {!isReadingMode && (
                <div className="bento-card p-3 sm:p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                  <div className="relative flex-1">
                    <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      value={timelineSearch}
                      onChange={(e) => setTimelineSearch(e.target.value)}
                      placeholder="ابحث في أحداث السيرة، الأماكن، أو الدروس..."
                      className="h-11 pr-10 rounded-2xl bg-background border-border text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {[
                      { id: 'all', label: 'جميع المراحل' },
                      { id: 'makkah', label: 'العهد المكي' },
                      { id: 'hijrah', label: 'الهجرة والتأسيس' },
                      { id: 'madinah', label: 'العهد المدني والفتح' },
                    ].map((era) => (
                      <button
                        key={era.id}
                        type="button"
                        onClick={() => setEraFilter(era.id as typeof eraFilter)}
                        className={cn(
                          'px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all',
                          eraFilter === era.id
                            ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                            : 'bg-background border-border text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {era.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Chronological Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredEvents.map((ev, index) => {
                  const isRead = readEventIds.includes(ev.id);
                  const isBookmarked = bookmarkedIds.includes(ev.id);
                  return (
                    <div
                      key={ev.id}
                      onClick={() => setSelectedEvent(ev)}
                      className={cn(
                        'bento-card p-5 sm:p-6 flex flex-col justify-between gap-4 cursor-pointer group hover:border-amber-500/40 transition-all',
                        isRead && 'border-emerald-500/35'
                      )}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="w-7 h-7 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs font-black flex items-center justify-center tabular-nums">
                              {index + 1}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-muted border border-border text-[11px] font-bold text-foreground">
                              {ev.eraLabel}
                            </span>
                            <span className="text-[11px] font-bold text-muted-foreground">
                              {ev.year}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => toggleBookmark(ev.id, e)}
                              title="حفظ في المفضلة"
                              className={cn(
                                'w-8 h-8 rounded-full border flex items-center justify-center transition-colors',
                                isBookmarked
                                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400'
                                  : 'bg-background border-border text-muted-foreground hover:text-foreground'
                              )}
                            >
                              <Bookmark
                                className={cn(
                                  'w-3.5 h-3.5',
                                  isBookmarked && 'fill-current'
                                )}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => toggleReadEvent(ev.id, e)}
                              title="تمييز كمقروء"
                              className={cn(
                                'w-8 h-8 rounded-full border flex items-center justify-center transition-colors',
                                isRead
                                  ? 'bg-emerald-500 text-white border-emerald-500'
                                  : 'bg-background border-border text-muted-foreground hover:text-foreground'
                              )}
                            >
                              <Check className="w-4 h-4" strokeWidth={3} />
                            </button>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-lg sm:text-xl font-black font-headline text-foreground group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                            {ev.title}
                          </h3>
                          <p
                            className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed"
                            style={isReadingMode ? { fontSize: `${fontSize - 2}px` } : undefined}
                          >
                            {ev.summary}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-border/60 flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 text-muted-foreground font-bold truncate">
                          <MapPin className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                          <span className="truncate">{ev.location}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-black text-foreground shrink-0">
                          <span>القراءة والدروس</span>
                          <ArrowUpLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* TAB 2: SHAMAIL & PROPHETIC DAY */}
          {activeTab === 'shamail' && (
            <motion.div
              key="shamail"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-6"
            >
              {/* Traits Bento Grid */}
              <div className="space-y-3">
                <div className="bento-card p-5">
                  <h2 className="text-xl font-black font-headline text-foreground">
                    الشمائل المحمدية والأخلاق العظيمة ﷺ
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    «وَإِنَّكَ لَعَلَىٰ خُلُقٍ عَظِيمٍ» — كل خُلق مقرون بسُنة عملية تطبقها في يومك.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {SHAMAIL_TRAITS.map((trait) => (
                    <div
                      key={trait.id}
                      className={cn(
                        'bento-card p-5 flex flex-col justify-between gap-4 border',
                        trait.pastelClass
                      )}
                    >
                      <div className="space-y-2.5">
                        <span className="text-[11px] font-black text-muted-foreground">
                          {trait.subtitle}
                        </span>
                        <h3 className="text-xl font-black font-headline text-foreground">
                          {trait.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                          {trait.description}
                        </p>
                      </div>

                      <div className="space-y-2 pt-3 border-t border-border/60">
                        <p className="text-[11px] font-bold text-muted-foreground">
                          {trait.evidence}
                        </p>
                        <div className="p-3 rounded-xl bg-background/80 border border-border/70">
                          <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 block">
                            الاقتداء العملي:
                          </span>
                          <p className="text-xs font-bold text-foreground mt-0.5">
                            {trait.practicalSunnah}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* A Day in the Prophetic Home */}
              <div className="bento-card p-6 space-y-4">
                <div>
                  <h3 className="text-lg sm:text-xl font-black font-headline text-foreground">
                    يوم في بيت النبوة ﷺ (الجدول الإيماني والحياتي)
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                    كيف كان يوزع النبي ﷺ ساعات يومه بين العبادة، الأهل، والدعوة وقضاء حوائج الناس.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {PROPHETIC_DAY_SLOTS.map((slot) => (
                    <div
                      key={slot.id}
                      className="p-4 sm:p-5 rounded-2xl bg-muted/35 border border-border space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs font-black">
                          {slot.timeRange}
                        </span>
                        <span className="text-xs font-bold text-muted-foreground">
                          {slot.period}
                        </span>
                      </div>

                      <ul className="space-y-1.5 text-xs sm:text-sm text-foreground/90 leading-relaxed list-disc list-inside">
                        {slot.activities.map((act, idx) => (
                          <li key={idx}>{act}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 3: BATTLES, CONSTITUTION & LETTERS */}
          {activeTab === 'battles' && (
            <motion.div
              key="battles"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-6"
            >
              {/* Battles Grid */}
              <div className="space-y-3">
                <div className="bento-card p-5">
                  <h2 className="text-xl font-black font-headline text-foreground">
                    الغزوات والأيام الخالدة
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    اضغط على أي غزوة لاستعراض خطة المعركة، نقطة التحول، والدروس المستفادة.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {SEERAH_BATTLES.map((battle) => (
                    <div
                      key={battle.id}
                      onClick={() => setSelectedBattle(battle)}
                      className="bento-card p-5 flex flex-col justify-between gap-4 cursor-pointer group hover:border-rose-500/40 transition-all"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="w-10 h-10 rounded-xl bg-rose-500/12 border border-rose-500/25 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                            <Sword className="w-5 h-5" />
                          </span>
                          <span className="px-3 py-1 rounded-full bg-muted border border-border text-[11px] font-bold text-foreground">
                            {battle.year}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-lg font-black font-headline text-foreground group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                            {battle.title}
                          </h3>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                            {battle.turningPoint}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-border/60">
                        <div className="grid grid-cols-2 gap-2 text-center">
                          <div className="p-2 rounded-xl bg-muted/50">
                            <span className="text-[10px] text-muted-foreground block">
                              المسلمون
                            </span>
                            <span className="text-xs font-black text-foreground">
                              {battle.muslimForce}
                            </span>
                          </div>
                          <div className="p-2 rounded-xl bg-muted/50">
                            <span className="text-[10px] text-muted-foreground block">
                              النتيجة
                            </span>
                            <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 truncate block px-1">
                              {battle.result}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs font-black text-foreground">
                          <span>عرض تفاصيل الغزوة</span>
                          <ArrowUpLeft className="w-4 h-4 text-muted-foreground" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Madinah Constitution & Royal Letters Bento Split */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Madinah Constitution */}
                <div className="bento-card p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      <ScrollText className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="text-base font-black text-foreground">
                        مبادئ صحيفة المدينة (أول وثيقة دستورية)
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        كتبها النبي ﷺ في السنة الأولى للهجرة لتنظيم الدولة والمواطنة
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {MADINAH_CONSTITUTION_CLAUSES.map((clause, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-2xl bg-muted/35 border border-border"
                      >
                        <h4 className="text-xs font-black text-foreground">
                          {i + 1}. {clause.title}
                        </h4>
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                          {clause.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Royal Diplomatic Letters */}
                <div className="bento-card p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-sky-500/12 border border-sky-500/25 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                      <Mail className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="text-base font-black text-foreground">
                        رسائل النبي ﷺ إلى ملوك الأرض وأمرائها
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        الدعوة العالمية بعد صلح الحديبية (سنة ٦–٧ هـ)
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {ROYAL_LETTERS.map((letter, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-2xl bg-muted/35 border border-border space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-black text-foreground">
                            إلى {letter.recipient}
                          </h4>
                          <span className="text-[11px] font-bold text-muted-foreground">
                            {letter.location}
                          </span>
                        </div>
                        <p className="text-xs text-primary font-medium">{letter.tone}</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {letter.outcome}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 4: LINEAGE, MOTHERS & COMPANIONS */}
          {activeTab === 'people' && (
            <motion.div
              key="people"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-6"
            >
              {/* Noble Lineage Bento Bar */}
              <div className="bento-card bento-pastel-amber p-5 sm:p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Crown className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  <h2 className="text-lg font-black text-foreground">
                    النسب الشريف المتصل إلى عدنان ﷺ
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {LINEAGE_CHAIN.map((ancestor, idx) => (
                    <React.Fragment key={ancestor}>
                      <span
                        className={cn(
                          'px-3 py-1 rounded-full text-xs font-bold border',
                          idx === 0
                            ? 'bento-lime-pill border-transparent font-black'
                            : 'bg-background/80 border-border text-foreground'
                        )}
                      >
                        {ancestor}
                      </span>
                      {idx < LINEAGE_CHAIN.length - 1 && (
                        <span className="text-muted-foreground text-xs">←</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Filter Companions & Mothers */}
              <div className="bento-card p-3 sm:p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={companionSearch}
                    onChange={(e) => setCompanionSearch(e.target.value)}
                    placeholder="ابحث باسم صحابي أو أم للمؤمنين..."
                    className="h-11 pr-10 rounded-2xl bg-background border-border text-sm"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      'الكل',
                      'الخلفاء الراشدون',
                      'أمهات المؤمنين',
                      'الصحابة القادة',
                    ] as const
                  ).map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setCompanionGroup(grp)}
                      className={cn(
                        'px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all',
                        companionGroup === grp
                          ? 'bento-lime-pill border-transparent shadow-sm'
                          : 'bg-background border-border text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
              </div>

              {/* Companions Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCompanions.map((person) => (
                  <div
                    key={person.id}
                    onClick={() => setSelectedCompanion(person)}
                    className={cn(
                      'bento-card p-5 flex flex-col justify-between gap-4 cursor-pointer group border hover:border-primary/40 transition-all',
                      person.pastelClass
                    )}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-background/80 border border-border text-[11px] font-bold text-foreground">
                          {person.group}
                        </span>
                        <Star className="w-4 h-4 text-amber-500" />
                      </div>
                      <div>
                        <h3 className="text-lg font-black font-headline text-foreground">
                          {person.name}
                        </h3>
                        <p className="text-xs font-bold text-primary mt-0.5">
                          {person.title}
                        </p>
                      </div>
                      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                        {person.highlight}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-xs font-black text-foreground pt-2 border-t border-border/60">
                      <span>اقرأ السيرة والفضائل</span>
                      <ArrowUpLeft className="w-4 h-4 text-muted-foreground" />
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* TAB 5: GEOGRAPHY ATLAS & MIRACLES */}
          {activeTab === 'atlas' && (
            <motion.div
              key="atlas"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-6"
            >
              {/* Seerah Geography Places */}
              <div className="space-y-3">
                <div className="bento-card p-5">
                  <h2 className="text-xl font-black font-headline text-foreground">
                    الأطلس الجغرافي لمواضع السيرة المباركة
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    الأماكن التي شهدت أعظم تحولات التاريخ الإسلامي ومواقف النبوة.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {SEERAH_PLACES.map((place, idx) => (
                    <div
                      key={idx}
                      className="bento-card p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-black text-primary">
                            <MapPin className="w-3.5 h-3.5" /> {place.city}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-muted text-[11px] font-bold text-muted-foreground">
                            {place.era}
                          </span>
                        </div>
                        <h3 className="text-lg font-black text-foreground">
                          {place.name}
                        </h3>
                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                          {place.significance}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-muted/40 border border-border text-xs font-bold text-foreground">
                        الدرس المستفاد: {place.lesson}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Prophetic Miracles */}
              <div className="space-y-3">
                <div className="bento-card p-5">
                  <h2 className="text-xl font-black font-headline text-foreground">
                    دلائل النبوة والمعجزات الثابتة
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    آيات باهرة أيّد الله بها رسوله ﷺ، وأعظمها القرآن الكريم الباقي إلى قيام الساعة.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {MIRACLES_LIST.map((miracle, i) => (
                    <div
                      key={i}
                      className="bento-card bento-pastel-sky p-5 space-y-2.5 border"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-black text-foreground">
                          {miracle.title}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full bg-background/80 border border-border text-[11px] font-bold text-sky-700 dark:text-sky-300">
                          {miracle.category}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                        {miracle.desc}
                      </p>
                      <p className="text-[11px] font-bold text-muted-foreground pt-2 border-t border-border/60">
                        {miracle.ref}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 6: INTERACTIVE QUIZ & SAVED BOOKMARKS */}
          {activeTab === 'quiz' && (
            <motion.div
              key="quiz"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
            >
              {/* Quiz Module (7 cols) */}
              <div className="lg:col-span-7 bento-card p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <div>
                    <h2 className="text-xl font-black font-headline text-foreground">
                      اختبار المعرفة بالسيرة النبوية
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      ٨ أسئلة معرفية مع شرح تاريخي فوري لكل إجابة
                    </p>
                  </div>
                  {!quizFinished && (
                    <span className="px-3 py-1 rounded-full bg-muted text-xs font-black tabular-nums">
                      {quizIndex + 1} / {SEERAH_QUIZ_BANK.length}
                    </span>
                  )}
                </div>

                {!quizFinished ? (
                  <div className="space-y-4">
                    <h3 className="text-base sm:text-lg font-black text-foreground leading-relaxed">
                      {SEERAH_QUIZ_BANK[quizIndex].question}
                    </h3>

                    <div className="space-y-2.5">
                      {SEERAH_QUIZ_BANK[quizIndex].options.map((opt, idx) => {
                        const isPicked = quizSelected === idx;
                        const isRight = idx === SEERAH_QUIZ_BANK[quizIndex].correct;
                        const reveal = quizSelected !== null;

                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={reveal}
                            onClick={() => handleQuizOption(idx)}
                            className={cn(
                              'w-full text-right p-3.5 rounded-2xl border text-sm font-bold transition-all flex items-center justify-between gap-2',
                              !reveal &&
                                'bg-background border-border hover:border-primary/40 hover:bg-muted/50',
                              reveal &&
                                isRight &&
                                'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-400',
                              reveal &&
                                isPicked &&
                                !isRight &&
                                'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-400',
                              reveal &&
                                !isPicked &&
                                !isRight &&
                                'bg-muted/30 border-border text-muted-foreground opacity-70'
                            )}
                          >
                            <span>{opt}</span>
                            {reveal && isRight && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {quizSelected !== null && (
                      <div className="p-4 rounded-2xl bg-muted/45 border border-border space-y-3">
                        <p className="text-xs sm:text-sm font-medium text-foreground leading-relaxed">
                          <strong className="text-primary">الفائدة التاريخية: </strong>
                          {SEERAH_QUIZ_BANK[quizIndex].explanation}
                        </p>
                        <Button
                          onClick={handleNextQuestion}
                          className="rounded-full px-6 bento-lime-pill border-0 font-black text-xs sm:text-sm"
                        >
                          {quizIndex < SEERAH_QUIZ_BANK.length - 1
                            ? 'السؤال التالي'
                            : 'عرض النتيجة النهائية'}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-6 space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-amber-500/15 text-amber-500 mx-auto flex items-center justify-center">
                      <Trophy className="w-8 h-8" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-black text-foreground">
                        نتيجتك: {quizScore} من {SEERAH_QUIZ_BANK.length}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {quizScore >= 7
                          ? 'ما شاء الله! معرفة متينة وعميقة بسيرة المصطفى ﷺ.'
                          : quizScore >= 4
                          ? 'مستوى جيد! تصفح الخط الزمني والغزوات لمزيد من التدبر.'
                          : 'بداية طيبة! استكشف محطات السيرة ثم أعد الاختبار لترسيخها.'}
                      </p>
                    </div>
                    <Button
                      onClick={handleResetQuiz}
                      variant="outline"
                      className="rounded-full gap-2 font-bold"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>إعادة الاختبار</span>
                    </Button>
                  </div>
                )}
              </div>

              {/* Saved Bookmarks Panel (5 cols) */}
              <div className="lg:col-span-5 bento-card p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-amber-500" />
                    <h3 className="text-base font-black text-foreground">
                      محطاتك المحفوظة للمراجعة
                    </h3>
                  </div>
                  <span className="text-xs font-black tabular-nums text-muted-foreground">
                    {bookmarkedIds.length}
                  </span>
                </div>

                {bookmarkedIds.length === 0 ? (
                  <div className="text-center py-8 text-xs text-muted-foreground border border-dashed border-border rounded-2xl">
                    لم تحفظ أي محطة بعد. اضغط على أيقونة الحفظ في بطاقات الخط الزمني لتجميع مراجعاتك هنا.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {SEERAH_TIMELINE.filter((ev) => bookmarkedIds.includes(ev.id)).map(
                      (ev) => (
                        <div
                          key={ev.id}
                          onClick={() => setSelectedEvent(ev)}
                          className="p-3.5 rounded-2xl bg-muted/35 hover:bg-muted/65 border border-border cursor-pointer transition-colors flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-black text-foreground truncate">
                              {ev.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {ev.year} • {ev.location}
                            </p>
                          </div>
                          <ArrowUpLeft className="w-4 h-4 text-muted-foreground shrink-0" />
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Event Detail Modal */}
      <Dialog
        open={!!selectedEvent}
        onOpenChange={(open) => !open && setSelectedEvent(null)}
      >
        <DialogContent
          className="max-w-2xl w-[94vw] max-h-[88vh] p-0 border border-border bg-card text-foreground rounded-[28px] overflow-hidden"
          dir="rtl"
        >
          {selectedEvent && (
            <div className="flex flex-col max-h-[88vh]">
              <DialogHeader className="px-6 pt-6 pb-4 border-b border-border bg-muted/30 text-right">
                <div className="flex flex-wrap items-center gap-2 mb-1 pl-8">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-[11px] font-bold">
                    {selectedEvent.eraLabel}
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">
                    {selectedEvent.year} • العمر الشريف: {selectedEvent.prophetAge}
                  </span>
                </div>
                <DialogTitle className="text-xl sm:text-2xl font-black font-headline">
                  {selectedEvent.title}
                </DialogTitle>
              </DialogHeader>

              <ScrollArea className="flex-1 min-h-0">
                <div className="p-6 space-y-4">
                  <div className="p-4 rounded-2xl bg-muted/35 border border-border space-y-2">
                    <span className="text-xs font-black text-primary flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4" /> القصة والسياق التاريخي
                    </span>
                    <p
                      className="text-sm sm:text-base text-foreground leading-relaxed"
                      style={isReadingMode ? { fontSize: `${fontSize}px` } : undefined}
                    >
                      {selectedEvent.details}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bento-pastel-amber border space-y-1.5">
                    <span className="text-xs font-black text-amber-700 dark:text-amber-400">
                      الشاهد القرآني أو النبوي:
                    </span>
                    <p className="text-sm font-bold text-foreground leading-relaxed">
                      {selectedEvent.evidence}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bento-pastel-mint border space-y-2">
                    <span className="text-xs font-black text-emerald-700 dark:text-emerald-400">
                      الدروس والعبر الإيمانية:
                    </span>
                    <ul className="space-y-1.5 list-disc list-inside text-xs sm:text-sm text-foreground leading-relaxed">
                      {selectedEvent.lessons.map((l, i) => (
                        <li key={i}>{l}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => toggleReadEvent(selectedEvent.id)}
                      className="rounded-full bento-lime-pill border-0 font-black text-xs gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {readEventIds.includes(selectedEvent.id)
                          ? 'مقروءة ✓'
                          : 'تمييز كمقروءة'}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleCopyText(
                          `${selectedEvent.title}\n${selectedEvent.details}\n\nالدروس:\n- ${selectedEvent.lessons.join('\n- ')}`,
                          'تم نسخ ملخص المحطة'
                        )
                      }
                      className="rounded-full text-xs font-bold gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ البطاقة</span>
                    </Button>
                  </div>
                </div>
              </ScrollArea>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Battle Detail Modal */}
      <Dialog
        open={!!selectedBattle}
        onOpenChange={(open) => !open && setSelectedBattle(null)}
      >
        <DialogContent
          className="max-w-2xl w-[94vw] max-h-[88vh] p-0 border border-border bg-card text-foreground rounded-[28px] overflow-hidden"
          dir="rtl"
        >
          {selectedBattle && (
            <div className="flex flex-col max-h-[88vh]">
              <DialogHeader className="px-6 pt-6 pb-4 border-b border-border bg-muted/30 text-right">
                <div className="flex flex-wrap items-center gap-2 mb-1 pl-8">
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-400 text-[11px] font-bold">
                    {selectedBattle.year}
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">
                    {selectedBattle.location}
                  </span>
                </div>
                <DialogTitle className="text-xl sm:text-2xl font-black font-headline">
                  {selectedBattle.title}
                </DialogTitle>
              </DialogHeader>

              <ScrollArea className="flex-1 min-h-0">
                <div className="p-6 space-y-4">
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="p-3 rounded-2xl bg-muted/40 border border-border">
                      <span className="text-[11px] text-muted-foreground block">
                        جيش المسلمين
                      </span>
                      <span className="text-sm font-black text-foreground">
                        {selectedBattle.muslimForce}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-muted/40 border border-border">
                      <span className="text-[11px] text-muted-foreground block">
                        جيش الخصوم
                      </span>
                      <span className="text-sm font-black text-foreground">
                        {selectedBattle.enemyForce}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25">
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 block">
                        النتيجة
                      </span>
                      <span className="text-xs sm:text-sm font-black text-foreground">
                        {selectedBattle.result}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bento-pastel-amber border space-y-1">
                    <span className="text-xs font-black text-amber-700 dark:text-amber-400">
                      نقطة التحول الحاسمة:
                    </span>
                    <p className="text-sm font-medium text-foreground leading-relaxed">
                      {selectedBattle.turningPoint}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-muted/35 border border-border space-y-2">
                    <span className="text-xs font-black text-foreground">
                      أبرز مجريات الغزوة:
                    </span>
                    <ul className="space-y-1.5 list-disc list-inside text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      {selectedBattle.events.map((ev, i) => (
                        <li key={i}>{ev}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bento-pastel-mint border space-y-2">
                    <span className="text-xs font-black text-emerald-700 dark:text-emerald-400">
                      الدروس التربوية والقيادية:
                    </span>
                    <ul className="space-y-1.5 list-disc list-inside text-xs sm:text-sm text-foreground leading-relaxed">
                      {selectedBattle.lessons.map((l, i) => (
                        <li key={i}>{l}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </ScrollArea>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Companion Detail Modal */}
      <Dialog
        open={!!selectedCompanion}
        onOpenChange={(open) => !open && setSelectedCompanion(null)}
      >
        <DialogContent
          className="max-w-xl w-[94vw] p-6 border border-border bg-card text-foreground rounded-[28px]"
          dir="rtl"
        >
          {selectedCompanion && (
            <div className="space-y-4">
              <DialogHeader className="text-right">
                <div className="flex items-center gap-2 mb-1 pl-8">
                  <span className="px-2.5 py-0.5 rounded-full bg-muted border border-border text-[11px] font-bold">
                    {selectedCompanion.group}
                  </span>
                </div>
                <DialogTitle className="text-2xl font-black font-headline">
                  {selectedCompanion.name}
                </DialogTitle>
                <p className="text-xs font-bold text-primary">
                  {selectedCompanion.title}
                </p>
              </DialogHeader>

              <div className="p-4 rounded-2xl bg-muted/40 border border-border text-sm text-foreground leading-relaxed">
                {selectedCompanion.bio}
              </div>

              <div className="p-4 rounded-2xl bento-pastel-mint border space-y-1">
                <span className="text-xs font-black text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" /> من الفضائل والمناقب:
                </span>
                <p className="text-sm font-bold text-foreground leading-relaxed">
                  {selectedCompanion.virtue}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
