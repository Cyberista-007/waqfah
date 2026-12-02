'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Target,
  HeartPulse,
  ShieldCheck,
  Sparkles,
  BookOpen,
  Scale,
  Stethoscope,
  Check,
  CheckCircle2,
  TriangleAlert,
  Send,
  Loader2,
  ArrowUpLeft,
  Compass,
  Pill,
  NotebookPen,
  Copy,
  RefreshCw,
  Filter,
} from 'lucide-react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { cn } from '@/lib/utils';
import { useCollection, useFirestore, useUser } from '@/firebase';
import type { DestructiveSin, MuhlikatProgressItem } from '@/lib/types';
import { useSync } from '@/hooks/useSync';
import { useToast } from '@/hooks/use-toast';
import { useReadingMode } from '@/components/reading-provider';
import { ReadingModeToggle } from '@/components/reading-mode-toggle';
import { DeedsScale } from '@/components/muhlikat/deeds-scale';
import {
  SinDetailDialog,
  renderSinIcon,
  normalizeSinProgress,
  type SinJournalNote,
} from '@/components/muhlikat/sin-detail-dialog';
import {
  getSinTheme,
  DEFAULT_CURE_STEPS,
  DAILY_HEART_PROTECTION,
  TAZKIYAH_QUOTES,
  HEART_HEALTH_QUESTIONS,
  PROPHETIC_ANTIDOTES,
  type SinCategory,
} from '@/app/muhlikat/muhlikat-data';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type MainTab = 'encyclopedia' | 'plan' | 'checkup' | 'remedies' | 'scale';
type StatusFilter = 'all' | 'focused' | 'completed';

const CATEGORIES: ('الكل' | SinCategory)[] = [
  'الكل',
  'قلبية',
  'باطنة',
  'لسانية',
  'غلاظ',
  'أخرى',
];

const NOTES_STORAGE_KEY = 'waqfah_muhlikat_notes_v1';
const PROTECTION_STORAGE_KEY = 'waqfah_muhlikat_daily_v1';
const CHECKUP_STORAGE_KEY = 'waqfah_muhlikat_checkup_v1';

export default function MuhlikatPage() {
  const { isReadingMode, fontSize } = useReadingMode();
  const { state: userState, updateState: syncUpdate } = useSync();
  const { data: sins, isLoading } = useCollection<DestructiveSin>('destructive_sins', { once: true });
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();

  const [isClient, setIsClient] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>('encyclopedia');
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<'الكل' | SinCategory>('الكل');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [activeSinId, setActiveSinId] = useState<string | null>(null);

  // Daily Heart Protection + Quote index
  const [dailyChecks, setDailyChecks] = useState<string[]>([]);
  const [quoteIdx, setQuoteIdx] = useState(0);

  // Secret Self-Accountability Notes per Sin
  const [journalNotes, setJournalNotes] = useState<Record<string, SinJournalNote[]>>({});

  // Comprehensive Heart Health Checkup
  const [checkupAnswers, setCheckupAnswers] = useState<Record<string, number>>({});
  const [checkupCompleted, setCheckupCompleted] = useState(false);

  // Suggest a Sin Dialog
  const [isSuggestOpen, setIsSuggestOpen] = useState(false);
  const [suggestTitle, setSuggestTitle] = useState('');
  const [suggestCategory, setSuggestCategory] = useState<SinCategory>('قلبية');
  const [suggestConcept, setSuggestConcept] = useState('');
  const [suggestDescription, setSuggestDescription] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);

  useEffect(() => {
    setIsClient(true);
    const todayKey = new Date().toISOString().slice(0, 10);

    try {
      const savedNotes = localStorage.getItem(NOTES_STORAGE_KEY);
      if (savedNotes) setJournalNotes(JSON.parse(savedNotes));
    } catch {
      // ignore storage errors
    }

    try {
      const savedProtection = localStorage.getItem(PROTECTION_STORAGE_KEY);
      if (savedProtection) {
        const parsed = JSON.parse(savedProtection);
        if (parsed.date === todayKey && Array.isArray(parsed.ids)) {
          setDailyChecks(parsed.ids);
        }
      }
    } catch {
      // ignore storage errors
    }

    try {
      const savedCheckup = localStorage.getItem(CHECKUP_STORAGE_KEY);
      if (savedCheckup) {
        const parsed = JSON.parse(savedCheckup);
        if (parsed.answers) setCheckupAnswers(parsed.answers);
        if (parsed.completed) setCheckupCompleted(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleDailyCheck = (id: string) => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const next = dailyChecks.includes(id)
      ? dailyChecks.filter((item) => item !== id)
      : [...dailyChecks, id];
    setDailyChecks(next);
    try {
      localStorage.setItem(
        PROTECTION_STORAGE_KEY,
        JSON.stringify({ date: todayKey, ids: next })
      );
    } catch {
      // ignore
    }
  };

  const addJournalNote = (sinId: string, text: string) => {
    const entry: SinJournalNote = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      date: new Date().toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
    };
    const next = {
      ...journalNotes,
      [sinId]: [entry, ...(journalNotes[sinId] || [])],
    };
    setJournalNotes(next);
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const deleteJournalNote = (sinId: string, noteId: string) => {
    const next = {
      ...journalNotes,
      [sinId]: (journalNotes[sinId] || []).filter((n) => n.id !== noteId),
    };
    setJournalNotes(next);
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const toggleFocus = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const currentProgress = userState.muhlikatProgress || {};
    const isFocused = !!currentProgress[id];
    const nextProgress = { ...currentProgress };

    if (isFocused) {
      delete nextProgress[id];
      toast({ title: 'تمت إزالة المهلكة من خطة المتابعة' });
    } else {
      nextProgress[id] = {
        status: 'focused',
        checkedSteps: [],
      };
      toast({ title: 'أُضيفت لخطة علاجك النشطة' });
    }
    syncUpdate({ muhlikatProgress: nextProgress });
  };

  const updateProgress = (id: string, progressUpdates: Partial<MuhlikatProgressItem>) => {
    const currentProgress = userState.muhlikatProgress || {};
    const existingItem = normalizeSinProgress(currentProgress[id]);
    const updatedItem: MuhlikatProgressItem = {
      status: 'focused',
      ...existingItem,
      ...progressUpdates,
    };
    syncUpdate({
      muhlikatProgress: {
        ...currentProgress,
        [id]: updatedItem,
      },
    });
  };

  const rewardPoints = (amount: number) => {
    syncUpdate({ points: (userState.points || 0) + amount });
  };

  // Aggregate progress stats
  const progressEntries = useMemo(() => {
    const map = userState.muhlikatProgress || {};
    return Object.entries(map).map(([id, raw]) => ({
      id,
      progress: normalizeSinProgress(raw)!,
    }));
  }, [userState.muhlikatProgress]);

  const focusedCount = progressEntries.length;
  const completedCount = progressEntries.filter(
    (e) => e.progress.status === 'completed'
  ).length;

  // Compute Checkup Score (0..100 Heart Health)
  const checkupStats = useMemo(() => {
    const totalQuestions = HEART_HEALTH_QUESTIONS.length;
    const answeredCount = Object.keys(checkupAnswers).length;
    // max risk per question = 2 (0 safe, 1 sometimes, 2 frequent)
    const maxRisk = totalQuestions * 2;
    const totalRisk = Object.values(checkupAnswers).reduce((sum, v) => sum + v, 0);
    const healthPercent =
      answeredCount === totalQuestions
        ? Math.max(10, Math.round(((maxRisk - totalRisk) / maxRisk) * 100))
        : null;

    // Identify category risks
    const categoryRisk: Record<SinCategory, number> = {
      قلبية: 0,
      باطنة: 0,
      لسانية: 0,
      غلاظ: 0,
      أخرى: 0,
    };
    const matchedKeywords: string[] = [];

    HEART_HEALTH_QUESTIONS.forEach((q) => {
      const val = checkupAnswers[q.id] || 0;
      categoryRisk[q.category] += val;
      if (val >= 1) {
        matchedKeywords.push(...q.targetKeywords);
      }
    });

    const recommendedSins = (sins || [])
      .filter((sin) =>
        matchedKeywords.some((kw) => sin.title.includes(kw))
      )
      .slice(0, 4);

    return {
      answeredCount,
      totalQuestions,
      healthPercent,
      categoryRisk,
      recommendedSins,
    };
  }, [checkupAnswers, sins]);

  const handleFinishCheckup = () => {
    setCheckupCompleted(true);
    try {
      localStorage.setItem(
        CHECKUP_STORAGE_KEY,
        JSON.stringify({ answers: checkupAnswers, completed: true })
      );
    } catch {
      // ignore
    }
    toast({ title: 'تم تحليل نتائج فحص سلامة القلب بنجاح' });
  };

  const handleResetCheckup = () => {
    setCheckupAnswers({});
    setCheckupCompleted(false);
    try {
      localStorage.removeItem(CHECKUP_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const filteredSins = useMemo(() => {
    if (!sins) return [];
    return sins.filter((s) => {
      const q = search.trim();
      const matchesSearch =
        !q || s.title.includes(q) || (s.concept && s.concept.includes(q));
      const theme = getSinTheme(s.title);
      const matchesCategory =
        activeCategory === 'الكل' || theme.category === activeCategory;
      const prog = normalizeSinProgress(userState.muhlikatProgress?.[s.id]);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'focused' && !!prog) ||
        (statusFilter === 'completed' && prog?.status === 'completed');

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [sins, search, activeCategory, statusFilter, userState.muhlikatProgress]);

  const activePlanSins = useMemo(() => {
    if (!sins) return [];
    return sins
      .map((sin) => ({
        sin,
        progress: normalizeSinProgress(userState.muhlikatProgress?.[sin.id]),
      }))
      .filter((item): item is { sin: DestructiveSin; progress: MuhlikatProgressItem } =>
        Boolean(item.progress)
      )
      .sort((a, b) => {
        if (a.progress.status === 'completed' && b.progress.status !== 'completed') return 1;
        if (a.progress.status !== 'completed' && b.progress.status === 'completed') return -1;
        return (b.progress.score || 0) - (a.progress.score || 0);
      });
  }, [sins, userState.muhlikatProgress]);

  const activeSin = useMemo(
    () => (sins || []).find((s) => s.id === activeSinId) || null,
    [sins, activeSinId]
  );

  const handleSuggestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suggestTitle.trim()) return;

    setIsSending(true);
    try {
      await addDoc(collection(db, 'destructive_sin_reports'), {
        title: suggestTitle,
        category: suggestCategory,
        description: suggestDescription,
        concept: suggestConcept,
        userId: user?.uid || 'anonymous',
        createdAt: serverTimestamp(),
      });
      setSendSuccess(true);
      toast({
        title: 'شكراً لمساهمتك',
        description: 'تم إرسال اقتراح المهلكة بنجاح للمراجعة والتدقيق.',
      });
      setTimeout(() => {
        setSuggestTitle('');
        setSuggestDescription('');
        setSuggestConcept('');
        setSendSuccess(false);
        setIsSuggestOpen(false);
      }, 1600);
    } catch {
      toast({
        title: 'خطأ في الإرسال',
        description: 'تعذر إرسال المقترح حالياً، يرجى المحاولة لاحقاً.',
        variant: 'destructive',
      });
    } finally {
      setIsSending(false);
    }
  };

  if (!isClient) return null;

  const currentQuote = TAZKIYAH_QUOTES[quoteIdx % TAZKIYAH_QUOTES.length];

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
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-black">
            <HeartPulse className="w-3.5 h-3.5" />
            <span>مجهر النفس وتزكية القلوب</span>
          </div>

          <div className="flex items-center gap-2">
            <ReadingModeToggle />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsSuggestOpen(true)}
              className="rounded-full h-9 px-4 text-xs font-bold gap-1.5"
            >
              <TriangleAlert className="w-3.5 h-3.5 text-rose-500" />
              <span>إبلاغ / اقتراح آفة</span>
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
                    <Compass className="w-3.5 h-3.5" />
                    <span>«إِلَّا مَنْ أَتَى اللَّهَ بِقَلْبٍ سَلِيمٍ»</span>
                  </span>
                  <span className="text-xs font-bold opacity-80">
                    التشخيص • العلاج بالضد • المحاسبة
                  </span>
                </div>

                <h1 className="text-3xl sm:text-4xl md:text-5xl font-black font-headline leading-tight">
                  موسوعة المهلكات والآفات
                </h1>
                <p className="text-sm sm:text-base opacity-90 max-w-2xl leading-relaxed">
                  رحلة عملية لتطهير القلب من أدوائه الخفية والظاهرة، عبر خطط علاجية مرحلية، مقياس خطورة، ودفتر محاسبة سري.
                </p>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10">
                <div className="p-3.5 rounded-2xl bg-white/12 border border-white/15 backdrop-blur-md">
                  <span className="text-[11px] font-bold opacity-80 block">
                    المهلكات المرصودة
                  </span>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums mt-1 block">
                    {sins?.length || 0}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/12 border border-white/15 backdrop-blur-md">
                  <span className="text-[11px] font-bold opacity-80 block">
                    في خطة علاجي
                  </span>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums mt-1 block">
                    {focusedCount}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/12 border border-white/15 backdrop-blur-md">
                  <span className="text-[11px] font-bold opacity-80 block">
                    أُتمّت تزكيتها
                  </span>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums mt-1 block">
                    {completedCount}
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/12 border border-white/15 backdrop-blur-md">
                  <span className="text-[11px] font-bold opacity-80 block">
                    أوراد الوقاية اليوم
                  </span>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums mt-1 block">
                    {dailyChecks.length}/{DAILY_HEART_PROTECTION.length}
                  </span>
                </div>
              </div>

              {/* Action Pills */}
              <div className="flex flex-wrap items-center gap-2.5 relative z-10">
                <Button
                  type="button"
                  onClick={() => setActiveTab('checkup')}
                  className="h-10 px-5 rounded-full bento-lime-pill border-0 font-black text-xs sm:text-sm gap-2 hover:opacity-95"
                >
                  <Stethoscope className="w-4 h-4" />
                  <span>فحص سلامة القلب</span>
                </Button>
                <Button
                  type="button"
                  onClick={() => setActiveTab('plan')}
                  variant="ghost"
                  className="h-10 px-5 rounded-full bg-white/15 hover:bg-white/25 text-current border border-white/20 text-xs sm:text-sm font-bold gap-2"
                >
                  <Target className="w-4 h-4" />
                  <span>خطة علاجي ({focusedCount})</span>
                </Button>
                <Button
                  type="button"
                  onClick={() => setActiveTab('remedies')}
                  variant="ghost"
                  className="h-10 px-5 rounded-full bg-white/15 hover:bg-white/25 text-current border border-white/20 text-xs sm:text-sm font-bold gap-2"
                >
                  <Pill className="w-4 h-4" />
                  <span>الترياق والأدوية</span>
                </Button>
              </div>
            </div>

            {/* Sidebar Card: Daily Protection & Scholar Quote (4 cols) */}
            <div className="lg:col-span-4 flex flex-col gap-5">
              {/* Daily Heart Protection */}
              <div className="bento-card p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-emerald-500/12 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="text-sm font-black text-foreground">
                        أوراد تحصين القلب اليومية
                      </h2>
                      <p className="text-[11px] text-muted-foreground">
                        تتجدد يومياً لوقاية قلبك
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                    {Math.round(
                      (dailyChecks.length / DAILY_HEART_PROTECTION.length) * 100
                    )}
                    %
                  </span>
                </div>

                <div className="space-y-2">
                  {DAILY_HEART_PROTECTION.map((item) => {
                    const checked = dailyChecks.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleDailyCheck(item.id)}
                        className={cn(
                          'w-full text-right p-2.5 rounded-xl border transition-all flex items-start gap-2.5',
                          checked
                            ? 'bg-emerald-500/10 border-emerald-500/30'
                            : 'bg-muted/35 border-border hover:bg-muted/60'
                        )}
                      >
                        <span
                          className={cn(
                            'w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5',
                            checked
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'bg-background border-border text-transparent'
                          )}
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={3} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-black text-foreground">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                            {item.supplication}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scholar Wisdom Card */}
              <div className="bento-card bento-pastel-lavender p-4 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-violet-700 dark:text-violet-300">
                    بصيرة في تزكية النفس
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuoteIdx((prev) => prev + 1)}
                    className="p-1.5 rounded-full hover:bg-background/50 text-muted-foreground hover:text-foreground transition-colors"
                    title="تغيير التذكرة"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs sm:text-sm font-bold text-foreground leading-relaxed">
                  &ldquo;{currentQuote.quote}&rdquo;
                </p>
                <p className="text-[11px] text-muted-foreground font-bold">
                  — {currentQuote.author} ({currentQuote.source})
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ─── 2. ORGANIZED SECTION TABS ─── */}
        <div className="bento-card p-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'encyclopedia', label: 'دليل المهلكات', icon: BookOpen, count: sins?.length },
            { id: 'plan', label: 'خطة علاجي النشطة', icon: Target, count: focusedCount },
            { id: 'checkup', label: 'فحص سلامة القلب', icon: HeartPulse },
            { id: 'remedies', label: 'الأدوية والعلاج بالضد', icon: Pill },
            { id: 'scale', label: 'ميزان الأعمال', icon: Scale },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as MainTab)}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-black whitespace-nowrap transition-all',
                  isActive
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
                      isActive ? 'bg-black/15' : 'bg-muted text-foreground'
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
          {/* TAB 1: ENCYCLOPEDIA */}
          {activeTab === 'encyclopedia' && (
            <motion.div
              key="encyclopedia"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-5"
            >
              {/* Search & Filter Toolbar */}
              {!isReadingMode && (
                <div className="bento-card p-3 sm:p-4 space-y-3">
                  <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
                    <div className="relative flex-1">
                      <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="ابحث عن مهلكة، داء قلبي، أو وصف..."
                        className="h-11 pr-10 rounded-2xl bg-background border-border text-sm font-medium"
                      />
                    </div>

                    {/* Status Filter Pills */}
                    <div className="flex items-center gap-1.5 bg-muted/50 p-1 rounded-2xl border border-border/60 shrink-0">
                      {[
                        { id: 'all', label: 'الكل' },
                        { id: 'focused', label: 'تحت العلاج' },
                        { id: 'completed', label: 'المزكّاة' },
                      ].map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setStatusFilter(st.id as StatusFilter)}
                          className={cn(
                            'px-3 py-1.5 rounded-xl text-xs font-bold transition-colors',
                            statusFilter === st.id
                              ? 'bg-background text-foreground shadow-sm'
                              : 'text-muted-foreground hover:text-foreground'
                          )}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Category Pills */}
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground shrink-0">
                      <Filter className="w-3.5 h-3.5" /> التصنيف:
                    </span>
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        className={cn(
                          'px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border',
                          activeCategory === cat
                            ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                            : 'bg-background border-border text-muted-foreground hover:text-foreground hover:bg-muted/60'
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Grid */}
              {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="bento-card p-5 h-60 animate-pulse flex flex-col justify-between"
                    >
                      <div className="flex justify-between items-center">
                        <div className="w-11 h-11 rounded-2xl bg-muted" />
                        <div className="w-16 h-6 rounded-full bg-muted" />
                      </div>
                      <div className="space-y-2">
                        <div className="w-2/3 h-5 rounded-lg bg-muted" />
                        <div className="w-full h-3 rounded-lg bg-muted" />
                        <div className="w-4/5 h-3 rounded-lg bg-muted" />
                      </div>
                      <div className="w-full h-9 rounded-full bg-muted" />
                    </div>
                  ))}
                </div>
              ) : filteredSins.length === 0 ? (
                <div className="bento-card p-12 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-muted mx-auto flex items-center justify-center text-muted-foreground">
                    <Search className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black text-foreground">
                    لا توجد نتائج مطابقة للبحث
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    جرّب تغيير كلمات البحث أو اختيار تصنيف آخر، أو اقترح إضافة هذه المهلكة للموسوعة.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSearch('');
                        setActiveCategory('الكل');
                        setStatusFilter('all');
                      }}
                      className="rounded-full text-xs font-bold"
                    >
                      عرض جميع المهلكات
                    </Button>
                    <Button
                      onClick={() => setIsSuggestOpen(true)}
                      className="rounded-full text-xs font-black bento-lime-pill border-0"
                    >
                      اقتراح مهلكة جديدة
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredSins.map((sin) => {
                    const theme = getSinTheme(sin.title);
                    const progress = normalizeSinProgress(
                      userState.muhlikatProgress?.[sin.id]
                    );
                    const isFocused = !!progress;
                    const isCompleted = progress?.status === 'completed';
                    const cureSteps =
                      sin.curePlan && sin.curePlan.length > 0
                        ? sin.curePlan
                        : DEFAULT_CURE_STEPS;
                    const checkedCount = progress?.checkedSteps?.length || 0;
                    const pct =
                      cureSteps.length > 0
                        ? Math.round((checkedCount / cureSteps.length) * 100)
                        : 0;
                    const notesCount = journalNotes[sin.id]?.length || 0;

                    return (
                      <div
                        key={sin.id}
                        onClick={() => setActiveSinId(sin.id)}
                        className={cn(
                          'bento-card p-5 flex flex-col justify-between gap-4 cursor-pointer group hover:border-primary/40 transition-all',
                          isCompleted && 'border-emerald-500/35',
                          isFocused && !isCompleted && 'border-rose-500/35'
                        )}
                      >
                        <div className="space-y-3">
                          {/* Top Row */}
                          <div className="flex items-start justify-between gap-2">
                            <div
                              className={cn(
                                'w-12 h-12 rounded-2xl border flex items-center justify-center transition-transform group-hover:scale-105',
                                theme.accentBg,
                                theme.accentBorder,
                                theme.accentText
                              )}
                            >
                              {renderSinIcon(sin.icon, 'w-6 h-6')}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  'px-2.5 py-1 rounded-full border text-[11px] font-bold',
                                  theme.badgeClass
                                )}
                              >
                                {theme.category}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => toggleFocus(sin.id, e)}
                                title={
                                  isFocused ? 'إزالة من خطتي' : 'إضافة لخطتي العلاجية'
                                }
                                className={cn(
                                  'w-8 h-8 rounded-full border flex items-center justify-center transition-colors',
                                  isCompleted
                                    ? 'bg-emerald-500 text-white border-emerald-500'
                                    : isFocused
                                    ? 'bg-rose-500 text-white border-rose-500'
                                    : 'bg-background border-border text-muted-foreground hover:text-foreground'
                                )}
                              >
                                {isCompleted ? (
                                  <Check className="w-4 h-4" strokeWidth={3} />
                                ) : (
                                  <Target className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Title & Concept */}
                          <div>
                            <h3 className="text-lg font-black font-headline text-foreground group-hover:text-primary transition-colors">
                              {sin.title}
                            </h3>
                            <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                              {sin.concept ||
                                `التعرف على حقيقة ${sin.title} وأثره على القلب وخطوات التخلص منه.`}
                            </p>
                          </div>
                        </div>

                        {/* Bottom Metadata & Action */}
                        <div className="space-y-2.5 pt-2 border-t border-border/60">
                          {isFocused ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-[11px] font-bold">
                                <span
                                  className={
                                    isCompleted
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }
                                >
                                  {isCompleted
                                    ? 'تمت التزكية'
                                    : `قيد العلاج (${checkedCount}/${cureSteps.length})`}
                                </span>
                                <span className="tabular-nums text-foreground">
                                  {pct}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                                <div
                                  className={cn(
                                    'h-full rounded-full transition-all',
                                    isCompleted ? 'bg-emerald-500' : 'bg-rose-500'
                                  )}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground font-bold">
                              <span>الضد: {theme.oppositeVirtue}</span>
                              {notesCount > 0 && (
                                <span className="inline-flex items-center gap-1 text-primary">
                                  <NotebookPen className="w-3 h-3" /> {notesCount}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-between text-xs font-black text-foreground pt-0.5">
                            <span>فتح ملف التشخيص والعلاج</span>
                            <ArrowUpLeft className="w-4 h-4 text-muted-foreground group-hover:text-foreground group-hover:-translate-x-0.5 transition-transform" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 2: MY ACTIVE TREATMENT PLAN */}
          {activeTab === 'plan' && (
            <motion.div
              key="plan"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-5"
            >
              {activePlanSins.length === 0 ? (
                <div className="bento-card p-10 text-center space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center">
                    <Target className="w-8 h-8" />
                  </div>
                  <div className="space-y-1 max-w-md mx-auto">
                    <h2 className="text-xl font-black text-foreground">
                      خطتك العلاجية فارغة حالياً
                    </h2>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      اختر آفة أو اثنتين مما تشعر أن قلبك يحتاج لمجاهدتهما الآن، أو ابدأ بفحص سلامة القلب ليرشح لك الأنسب.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    <Button
                      onClick={() => setActiveTab('checkup')}
                      className="rounded-full px-6 bento-lime-pill border-0 font-black text-xs sm:text-sm"
                    >
                      ابدأ فحص سلامة القلب
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setActiveTab('encyclopedia')}
                      className="rounded-full px-5 font-bold text-xs sm:text-sm"
                    >
                      تصفح دليل المهلكات
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activePlanSins.map(({ sin, progress }) => {
                    const theme = getSinTheme(sin.title);
                    const cureSteps =
                      sin.curePlan && sin.curePlan.length > 0
                        ? sin.curePlan
                        : DEFAULT_CURE_STEPS;
                    const checked = progress.checkedSteps || [];
                    const pct = Math.round((checked.length / cureSteps.length) * 100);
                    const isCompleted = progress.status === 'completed';
                    const nextStepIdx = cureSteps.findIndex(
                      (_, idx) => !checked.includes(idx)
                    );

                    const toggleQuickStep = (idx: number) => {
                      const nextChecked = checked.includes(idx)
                        ? checked.filter((i) => i !== idx)
                        : [...checked, idx];
                      const willComplete = nextChecked.length === cureSteps.length;
                      const awardedBefore = progress.pointsAwarded === true;
                      let rewardNow = false;
                      if (willComplete && !isCompleted && !awardedBefore) {
                        rewardPoints(50);
                        rewardNow = true;
                        toast({
                          title: 'أتممت علاج المهلكة!',
                          description: 'أُضيف +50 نقطة تزكية لرصيدك.',
                        });
                      }
                      updateProgress(sin.id, {
                        status: willComplete ? 'completed' : 'focused',
                        checkedSteps: nextChecked,
                        pointsAwarded: awardedBefore || rewardNow,
                      });
                    };

                    return (
                      <div
                        key={sin.id}
                        className={cn(
                          'bento-card p-5 sm:p-6 flex flex-col justify-between gap-4',
                          isCompleted && 'border-emerald-500/35'
                        )}
                      >
                        <div className="space-y-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div
                                className={cn(
                                  'w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0',
                                  theme.accentBg,
                                  theme.accentBorder,
                                  theme.accentText
                                )}
                              >
                                {renderSinIcon(sin.icon, 'w-6 h-6')}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h3 className="text-lg font-black text-foreground">
                                    {sin.title}
                                  </h3>
                                  <span
                                    className={cn(
                                      'px-2 py-0.5 rounded-full text-[10px] font-bold border',
                                      theme.badgeClass
                                    )}
                                  >
                                    {theme.category}
                                  </span>
                                </div>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {progress.score !== undefined
                                    ? `درجة الخطورة في الفحص: ${progress.score}`
                                    : 'لم يتم إجراء التقييم الذاتي بعد'}
                                </p>
                              </div>
                            </div>

                            <span
                              className={cn(
                                'text-sm font-black tabular-nums px-2.5 py-1 rounded-full',
                                isCompleted
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-muted text-foreground'
                              )}
                            >
                              {pct}%
                            </span>
                          </div>

                          <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all',
                                isCompleted ? 'bg-emerald-500' : 'bg-rose-500'
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>

                          {/* Next Step Interactive Box */}
                          {nextStepIdx !== -1 ? (
                            <button
                              type="button"
                              onClick={() => toggleQuickStep(nextStepIdx)}
                              className="w-full text-right p-3.5 rounded-2xl bg-muted/40 hover:bg-muted/70 border border-border transition-colors flex items-start gap-3"
                            >
                              <span className="w-5 h-5 rounded-md border border-border bg-background flex items-center justify-center shrink-0 mt-0.5 text-transparent hover:text-emerald-500">
                                <Check className="w-3.5 h-3.5" strokeWidth={3} />
                              </span>
                              <div className="flex-1 min-w-0">
                                <span className="text-[11px] font-black text-primary block">
                                  الخطوة التالية ({nextStepIdx + 1} من {cureSteps.length}):
                                </span>
                                <p className="text-xs sm:text-sm font-medium text-foreground mt-0.5 leading-relaxed">
                                  {cureSteps[nextStepIdx]}
                                </p>
                              </div>
                            </button>
                          ) : (
                            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2 text-xs font-black text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>اكتملت جميع خطوات العلاج بنجاح</span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setActiveSinId(sin.id)}
                            className="rounded-full text-xs font-bold h-8 px-4"
                          >
                            عرض كافة الخطوات والملاحظات
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleFocus(sin.id)}
                            className="rounded-full text-xs font-bold h-8 text-muted-foreground hover:text-destructive"
                          >
                            إزالة
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* TAB 3: HEART INTEGRITY CHECKUP */}
          {activeTab === 'checkup' && (
            <motion.div
              key="checkup"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-5"
            >
              <div className="bento-card p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-black font-headline text-foreground">
                      فحص سلامة القلب الشامل
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      ٨ أسئلة تشخيصية سريعة تكشف أكثر الجوانب التي تحتاج لمجاهدة الآن (تحفظ نتائجك محلياً).
                    </p>
                  </div>
                  {checkupCompleted && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleResetCheckup}
                      className="rounded-full text-xs font-bold gap-1.5 self-start sm:self-auto"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>إعادة الفحص</span>
                    </Button>
                  )}
                </div>

                {!checkupCompleted ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {HEART_HEALTH_QUESTIONS.map((q, idx) => {
                        const ans = checkupAnswers[q.id];
                        return (
                          <div
                            key={q.id}
                            className="p-4 rounded-2xl bg-muted/30 border border-border flex flex-col justify-between gap-3"
                          >
                            <div>
                              <span className="text-[11px] font-black text-muted-foreground">
                                سؤال {idx + 1} • {q.category}
                              </span>
                              <p className="text-sm font-bold text-foreground mt-1 leading-relaxed">
                                {q.question}
                              </p>
                              <p className="text-[11px] text-muted-foreground mt-1">
                                {q.hint}
                              </p>
                            </div>
                            <div className="grid grid-cols-3 gap-2 pt-1">
                              {[
                                { val: 2, label: 'كثيراً', active: 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-400' },
                                { val: 1, label: 'أحياناً', active: 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-400' },
                                { val: 0, label: 'نادراً', active: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-400' },
                              ].map((opt) => (
                                <button
                                  key={opt.val}
                                  type="button"
                                  onClick={() =>
                                    setCheckupAnswers((prev) => ({
                                      ...prev,
                                      [q.id]: opt.val,
                                    }))
                                  }
                                  className={cn(
                                    'py-2 rounded-xl border text-xs font-bold transition-colors',
                                    ans === opt.val
                                      ? opt.active
                                      : 'bg-background border-border text-muted-foreground hover:text-foreground'
                                  )}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <span className="text-xs font-bold text-muted-foreground">
                        تمت الإجابة على {checkupStats.answeredCount} من{' '}
                        {checkupStats.totalQuestions}
                      </span>
                      <Button
                        type="button"
                        disabled={checkupStats.answeredCount < checkupStats.totalQuestions}
                        onClick={handleFinishCheckup}
                        className="rounded-full px-7 h-11 bento-lime-pill border-0 font-black text-sm"
                      >
                        عرض نتيجة التشخيص والتوصيات
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Result Banner */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                      <div className="lg:col-span-5 p-6 rounded-3xl bento-pastel-mint border text-center space-y-2">
                        <span className="text-xs font-black text-emerald-700 dark:text-emerald-400">
                          مؤشر سلامة القلب التقريبي
                        </span>
                        <div className="text-5xl font-black tabular-nums text-foreground">
                          {checkupStats.healthPercent ?? 80}%
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                          {(checkupStats.healthPercent ?? 80) >= 80
                            ? 'قلبك في عافية طيبة، حافظ على الأذكار واستمر في سد الثغور.'
                            : (checkupStats.healthPercent ?? 80) >= 55
                            ? 'هناك بعض الخواطر والآفات تحتاج متابعة عملية قبل أن تستحكم.'
                            : 'قلبك يستغيث — ابدأ اليوم بأهم مهلكة في الخطة واجعل لك ورد محاسبة يومي.'}
                        </p>
                      </div>

                      <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {(['قلبية', 'باطنة', 'لسانية', 'غلاظ'] as SinCategory[]).map(
                          (cat) => {
                            const risk = checkupStats.categoryRisk[cat];
                            return (
                              <div
                                key={cat}
                                className="p-4 rounded-2xl bg-muted/35 border border-border text-center space-y-1"
                              >
                                <span className="text-xs font-black text-foreground block">
                                  {cat}
                                </span>
                                <span
                                  className={cn(
                                    'text-xs font-bold block',
                                    risk >= 3
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : risk >= 1
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-emerald-600 dark:text-emerald-400'
                                  )}
                                >
                                  {risk >= 3
                                    ? 'يحتاج تركيزاً'
                                    : risk >= 1
                                    ? 'يقظة متوسطة'
                                    : 'سليم نسبياً'}
                                </span>
                              </div>
                            );
                          }
                        )}
                      </div>
                    </div>

                    {/* Recommended Sins from Encyclopedia */}
                    {checkupStats.recommendedSins.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="text-base font-black text-foreground">
                          أولويات العلاج المقترحة لك من الموسوعة
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {checkupStats.recommendedSins.map((sin) => {
                            const isAdded = !!userState.muhlikatProgress?.[sin.id];
                            return (
                              <div
                                key={sin.id}
                                className="p-4 rounded-2xl bg-background border border-border flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <h4 className="font-black text-sm text-foreground">
                                    {sin.title}
                                  </h4>
                                  <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                                    {sin.concept}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={isAdded ? 'secondary' : 'default'}
                                    onClick={() => toggleFocus(sin.id)}
                                    className="rounded-full h-8 px-3 text-xs font-bold"
                                  >
                                    {isAdded ? 'مضافة لخطتي' : 'إضافة لخطتي'}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setActiveSinId(sin.id)}
                                    className="rounded-full h-8 px-3 text-xs font-bold"
                                  >
                                    فتح
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* TAB 4: PROPHETIC REMEDIES MATRIX */}
          {activeTab === 'remedies' && (
            <motion.div
              key="remedies"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-5"
            >
              <div className="bento-card p-5 sm:p-6">
                <h2 className="text-xl font-black font-headline text-foreground">
                  قاعدة التزكية: العلاج بالضد
                </h2>
                <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                  منهج السلف وعلماء السلوك: لا يُستأصل الداء القلبي بمجرد الكف السلبي، بل بزرع الفضيلة المضادة له وممارستها عملياً.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {PROPHETIC_ANTIDOTES.map((pair) => (
                  <div
                    key={pair.id}
                    className={cn(
                      'bento-card p-5 flex flex-col justify-between gap-4 border',
                      pair.pastelClass
                    )}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-background/80 border border-border text-[11px] font-bold text-foreground">
                          {pair.category}
                        </span>
                        <Sparkles className="w-4 h-4 text-primary" />
                      </div>

                      <div>
                        <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                          الداء: {pair.disease}
                        </p>
                        <h3 className="text-lg font-black text-foreground mt-0.5">
                          الترياق: {pair.antidote}
                        </h3>
                      </div>

                      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
                        {pair.prescription}
                      </p>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-border/60">
                      <p className="text-[11px] font-bold text-muted-foreground">
                        {pair.evidence}
                      </p>
                      <div className="p-3 rounded-xl bg-background/80 border border-border/70">
                        <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 block">
                          التطبيق العملي اليوم:
                        </span>
                        <p className="text-xs font-bold text-foreground mt-0.5">
                          {pair.practicalStep}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Prophetic Supplications Strip */}
              <div className="bento-card p-5 sm:p-6 space-y-4">
                <h3 className="text-base font-black text-foreground">
                  جوامع الأدعية النبوية لإصلاح القلوب
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {DAILY_HEART_PROTECTION.map((dua) => (
                    <div
                      key={dua.id}
                      className="p-4 rounded-2xl bg-muted/35 border border-border flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-xs font-black text-primary">{dua.title}</p>
                        <p className="text-sm font-bold text-foreground leading-relaxed">
                          {dua.supplication}
                        </p>
                        <p className="text-[11px] text-muted-foreground">{dua.reference}</p>
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          navigator.clipboard.writeText(dua.supplication);
                          toast({ title: 'تم نسخ الدعاء' });
                        }}
                        className="shrink-0 rounded-full"
                        title="نسخ الدعاء"
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 5: DEEDS SCALE */}
          {activeTab === 'scale' && (
            <motion.div
              key="scale"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              <DeedsScale />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Single Controlled Sin Detail Dialog */}
      <SinDetailDialog
        sin={activeSin}
        allSins={sins || []}
        progress={
          activeSin
            ? normalizeSinProgress(userState.muhlikatProgress?.[activeSin.id])
            : null
        }
        isOpen={!!activeSin}
        onClose={() => setActiveSinId(null)}
        onSelectSinId={(id) => setActiveSinId(id)}
        onToggleFocus={(id) => toggleFocus(id)}
        onUpdateProgress={updateProgress}
        onRewardPoints={rewardPoints}
        notes={activeSin ? journalNotes[activeSin.id] || [] : []}
        onAddNote={addJournalNote}
        onDeleteNote={deleteJournalNote}
        isReadingMode={isReadingMode}
        fontSize={fontSize}
      />

      {/* Suggest a Sin Dialog (Theme-Aware) */}
      <Dialog open={isSuggestOpen} onOpenChange={setIsSuggestOpen}>
        <DialogContent
          className="max-w-md border border-border bg-card text-foreground rounded-[28px] p-6"
          dir="rtl"
        >
          <DialogHeader>
            <DialogTitle className="text-xl font-black flex items-center gap-2">
              <TriangleAlert className="text-rose-500 w-5 h-5" />
              <span>اقتراح مهلكة جديدة</span>
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs sm:text-sm leading-relaxed">
              ساعدنا في إثراء الموسوعة عبر اقتراح داء قلبي أو سلوك مهلك ليقوم الفريق الشرعي بمراجعته وإضافته.
            </DialogDescription>
          </DialogHeader>

          {sendSuccess ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center py-8 gap-3 text-center"
            >
              <CheckCircle2 className="w-14 h-14 text-emerald-500" />
              <h3 className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                تم إرسال المقترح بنجاح
              </h3>
              <p className="text-muted-foreground text-sm">
                جزاك الله خيراً على مساهمتك في نفع المسلمين.
              </p>
            </motion.div>
          ) : (
            <form onSubmit={handleSuggestSubmit} className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground">
                  اسم المهلكة / الآفة
                </label>
                <Input
                  required
                  value={suggestTitle}
                  onChange={(e) => setSuggestTitle(e.target.value)}
                  placeholder="مثال: الحسد، الغيبة، الرياء..."
                  className="bg-background border-border rounded-xl text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground">
                  التصنيف
                </label>
                <select
                  value={suggestCategory}
                  onChange={(e) => setSuggestCategory(e.target.value as SinCategory)}
                  className="w-full bg-background border border-border rounded-xl p-2.5 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 text-sm"
                >
                  <option value="قلبية">قلبية</option>
                  <option value="باطنة">باطنة</option>
                  <option value="لسانية">لسانية</option>
                  <option value="غلاظ">غلاظ</option>
                  <option value="أخرى">أخرى</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground">
                  التشخيص / المفهوم العام
                </label>
                <textarea
                  required
                  value={suggestConcept}
                  onChange={(e) => setSuggestConcept(e.target.value)}
                  placeholder="شرح مبسط لمعنى هذه المهلكة وأثرها على القلب..."
                  className="w-full h-24 bg-background border border-border rounded-xl p-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 text-sm resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground">
                  أمثلة واقعية وعلاج مقترح (اختياري)
                </label>
                <textarea
                  value={suggestDescription}
                  onChange={(e) => setSuggestDescription(e.target.value)}
                  placeholder="أمثلة من الواقع أو خطوات عملية مقترحة..."
                  className="w-full h-20 bg-background border border-border rounded-xl p-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 text-sm resize-none"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <DialogClose asChild>
                  <Button type="button" variant="ghost" className="flex-1 rounded-full">
                    إلغاء
                  </Button>
                </DialogClose>
                <Button
                  type="submit"
                  disabled={isSending}
                  className="flex-1 rounded-full bento-lime-pill border-0 font-black gap-2"
                >
                  {isSending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>إرسال...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>إرسال المقترح</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
