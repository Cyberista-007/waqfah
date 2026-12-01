'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, useScroll, useTransform } from 'framer-motion';
import {
  Sparkles,
  Star,
  Moon,
  Heart,
  Shield,
  BookOpen,
  Sun,
  Wind,
  Cloud,
  Users,
  Sword,
  Crown,
  Quote,
  ArrowLeft,
  Compass,
  Check,
  Bookmark,
  Layers,
  ListTree,
  Search,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';

// Original Beloved Seerah Storytelling Modules
import {
  SeerahScrollProgress,
  SeerahAudioPlayer,
  SeerahSectionHeader,
  SeerahBentoCard,
} from '@/components/seerah/layout/elements';
import { SeerahHero } from '@/components/seerah/identity/hero';
import { SeerahTimeline } from '@/components/seerah/history/timeline';
import { SeerahCompanions } from '@/components/seerah/people/companions';
import { SeerahQuiz } from '@/components/seerah/interactive/quiz';
import { SeerahInteractiveMap } from '@/components/seerah/interactive/map';
import { SeerahPropheticDay } from '@/components/seerah/identity/prophetic-day';
import { GPSHistory } from '@/components/seerah/history/gps-history';
import { SeerahBattles } from '@/components/seerah/history/battles';
import { MiraclesGallery } from '@/components/seerah/miracles/miracles-gallery';
import { RoyalLetters } from '@/components/seerah/history/royal-letters';
import { PropheticTraits } from '@/components/seerah/identity/prophetic-traits';
import { RevelationCave } from '@/components/seerah/history/revelation-cave';
import { MothersOfBelievers } from '@/components/seerah/people/mothers-of-believers';
import { BadrSky } from '@/components/seerah/history/badr-sky';
import { MosqueBuilder } from '@/components/seerah/interactive/mosque-builder';
import { KiswaSimulator } from '@/components/seerah/interactive/kiswa-simulator';
import { ArmoryGallery } from '@/components/seerah/history/armory-gallery';
import { TimeLens } from '@/components/seerah/interactive/time-lens';
import { LineageTree } from '@/components/seerah/people/lineage-tree';
import { ParchmentScroll } from '@/components/seerah/history/parchment-scroll';
import { IsraAscension } from '@/components/seerah/history/isra-ascension';
import { BattleFog } from '@/components/seerah/interactive/battle-fog';
import { StellarConquests } from '@/components/seerah/interactive/stellar-conquests';
import { SEERAH_TIMELINE } from '@/app/seerah/seerah-data';

type ChapterId =
  | 'makkah'
  | 'character'
  | 'family'
  | 'hijrah'
  | 'madinah'
  | 'battles'
  | 'companions'
  | 'legacy';

interface StoryChapter {
  id: ChapterId;
  num: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'makkah',
    num: '٠١',
    title: 'فجر الوحي بمكة',
    subtitle: 'الميلاد، الكعبة، غار حراء، والدعوة الأولى',
    icon: Sparkles,
  },
  {
    id: 'character',
    num: '٠٢',
    title: 'خُلق عظيم ويوم النبوة',
    subtitle: 'الرحمة، الصدق، الشمائل، والبرنامج اليومي',
    icon: Heart,
  },
  {
    id: 'family',
    num: '٠٣',
    title: 'آل البيت والإسراء',
    subtitle: 'النسب الشريف، أمهات المؤمنين، ورحلة المعراج',
    icon: Users,
  },
  {
    id: 'hijrah',
    num: '٠٤',
    title: 'طريق الهجرة والخريطة',
    subtitle: 'غار ثور، مسار الهجرة، والمواقع التاريخية اليوم',
    icon: Compass,
  },
  {
    id: 'madinah',
    num: '٠٥',
    title: 'المدينة وبناء الدولة',
    subtitle: 'صحيفة المدينة، رسائل الملوك، وبناء المسجد',
    icon: Star,
  },
  {
    id: 'battles',
    num: '٠٦',
    title: 'أيام الله والمعجزات',
    subtitle: 'الغزوات الخالدة، السلاح النبوي، ودلائل النبوة',
    icon: Sword,
  },
  {
    id: 'companions',
    num: '٠٧',
    title: 'الصحابة والوصية الخالدة',
    subtitle: 'أصحابي كالنجوم، حجة الوداع، والخلفاء الراشدون',
    icon: Crown,
  },
  {
    id: 'legacy',
    num: '٠٨',
    title: 'الاختبار والفتوحات',
    subtitle: 'اختبار السيرة، الفتوحات المضيئة، والوصية الأخيرة',
    icon: BookOpen,
  },
];

const CHAPTER_PROGRESS_KEY = 'waqfah_seerah_chapters_read_v1';
const LAST_CHAPTER_KEY = 'waqfah_seerah_last_chapter_v1';
const SALAWAT_KEY = 'waqfah_seerah_salawat_v1';

export default function SeerahPage() {
  const { scrollY } = useScroll();
  const parallaxY = useTransform(scrollY, [0, 1000], [0, -200]);
  const { toast } = useToast();

  const [viewMode, setViewMode] = useState<'full' | 'focused'>('full');
  const [activeChapter, setActiveChapter] = useState<ChapterId>('makkah');
  const [completedChapters, setCompletedChapters] = useState<ChapterId[]>([]);
  const [lastStoppedChapter, setLastStoppedChapter] = useState<ChapterId | null>(null);
  const [salawatCount, setSalawatCount] = useState(0);
  const [isLessonsModalOpen, setIsLessonsModalOpen] = useState(false);
  const [lessonsQuery, setLessonsQuery] = useState('');

  // Keep reference to parallaxY so motion transform stays reactive if extended
  void parallaxY;

  useEffect(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    try {
      const savedChapters = localStorage.getItem(CHAPTER_PROGRESS_KEY);
      if (savedChapters) setCompletedChapters(JSON.parse(savedChapters));
    } catch {
      // ignore
    }
    try {
      const savedLast = localStorage.getItem(LAST_CHAPTER_KEY) as ChapterId | null;
      if (savedLast) setLastStoppedChapter(savedLast);
    } catch {
      // ignore
    }
    try {
      const savedSalawat = localStorage.getItem(SALAWAT_KEY);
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

  const jumpToChapter = (chapterId: ChapterId) => {
    setActiveChapter(chapterId);
    setLastStoppedChapter(chapterId);
    try {
      localStorage.setItem(LAST_CHAPTER_KEY, chapterId);
    } catch {
      // ignore
    }
    if (viewMode === 'full') {
      const el = document.getElementById(`chapter-${chapterId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const toggleChapterComplete = (chapterId: ChapterId) => {
    const isDone = completedChapters.includes(chapterId);
    const next = isDone
      ? completedChapters.filter((id) => id !== chapterId)
      : [...completedChapters, chapterId];
    setCompletedChapters(next);
    try {
      localStorage.setItem(CHAPTER_PROGRESS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    toast({
      title: isDone ? 'تم إلغاء تمييز الفصل' : 'بارك الله فيك — تم إتمام قراءة الفصل',
    });
  };

  const handleSalawat = () => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const next = salawatCount + 1;
    setSalawatCount(next);
    try {
      localStorage.setItem(SALAWAT_KEY, JSON.stringify({ date: todayKey, count: next }));
    } catch {
      // ignore
    }
  };

  const filteredQuickLessons = useMemo(() => {
    const q = lessonsQuery.trim();
    if (!q) return SEERAH_TIMELINE;
    return SEERAH_TIMELINE.filter(
      (ev) =>
        ev.title.includes(q) ||
        ev.summary.includes(q) ||
        ev.lessons.some((l) => l.includes(q))
    );
  }, [lessonsQuery]);

  const progressPct = Math.round(
    (completedChapters.length / STORY_CHAPTERS.length) * 100
  );

  const shouldRenderChapter = (id: ChapterId) =>
    viewMode === 'full' || activeChapter === id;

  return (
    <main
      id="seerah-page"
      className="min-h-screen text-foreground selection:bg-amber-500/30 selection:text-amber-400 overflow-x-hidden relative"
      dir="rtl"
    >
      {/* 🧩 Original Layout Foundation */}
      <SeerahScrollProgress />
      <SeerahAudioPlayer />

      {/* 🧭 NEW: Organized Story Navigator & Progress Bento Strip */}
      <div className="sticky top-2 z-40 px-3 sm:px-6 pt-2 pointer-events-none">
        <div className="max-w-7xl mx-auto pointer-events-auto rounded-2xl border border-border/80 bg-background/85 backdrop-blur-xl shadow-lg px-3 py-2.5 sm:px-4 sm:py-3 space-y-2.5 overflow-hidden relative">
          {/* Thin Chapter Progress Bar */}
          <div className="absolute bottom-0 inset-x-0 h-0.5 bg-muted">
            <div
              className="h-full bg-amber-500 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {/* Top Bar: Story Title + Interactive Tools */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400 text-xs font-black">
                <ListTree className="w-3.5 h-3.5" />
                <span>فصول قصة السيرة ({completedChapters.length}/{STORY_CHAPTERS.length})</span>
              </span>

              <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-muted text-xs font-bold text-muted-foreground tabular-nums">
                الإنجاز {progressPct}%
              </span>

              {lastStoppedChapter && viewMode === 'full' && (
                <button
                  type="button"
                  onClick={() => jumpToChapter(lastStoppedChapter)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 text-xs font-bold hover:bg-emerald-500/20 transition-colors"
                >
                  <Bookmark className="w-3 h-3" />
                  <span>
                    متابعة: {STORY_CHAPTERS.find((c) => c.id === lastStoppedChapter)?.title}
                  </span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Salawat Interactive Pill */}
              <button
                type="button"
                onClick={handleSalawat}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bento-lime-pill text-xs font-black hover:opacity-95 transition-opacity"
                title="اضغط للصلاة على النبي ﷺ"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>صلِّ على النبي ﷺ</span>
                <span className="px-1.5 py-0.5 rounded-full bg-black/15 tabular-nums text-[11px]">
                  {salawatCount}
                </span>
              </button>

              {/* Quick Lessons Search Button */}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setIsLessonsModalOpen(true)}
                className="rounded-full h-8 px-3 text-xs font-bold gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ملخص الدروس والبحث</span>
                <span className="sm:hidden">الدروس</span>
              </Button>

              {/* Full Story vs Focused Chapter Toggle */}
              <div className="flex items-center bg-muted/70 p-0.5 rounded-full border border-border">
                <button
                  type="button"
                  onClick={() => setViewMode('full')}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-black transition-colors',
                    viewMode === 'full'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  القصة كاملة
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('focused')}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[11px] font-black transition-colors inline-flex items-center gap-1',
                    viewMode === 'focused'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Layers className="w-3 h-3" />
                  <span>فصل بفصل</span>
                </button>
              </div>
            </div>
          </div>

          {/* Horizontal Chapter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {STORY_CHAPTERS.map((ch) => {
              const Icon = ch.icon;
              const isSelected = activeChapter === ch.id;
              const isDone = completedChapters.includes(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => jumpToChapter(ch.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all shrink-0',
                    isSelected
                      ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                      : isDone
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                      : 'bg-background/80 border-border text-muted-foreground hover:text-foreground hover:bg-muted'
                  )}
                >
                  <span className="text-[10px] font-black opacity-75">{ch.num}</span>
                  <Icon className="w-3.5 h-3.5" />
                  <span>{ch.title}</span>
                  {isDone && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* CHAPTER 1: MAKKAH - THE DAWN OF REVELATION                      */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {shouldRenderChapter('makkah') && (
        <div id="chapter-makkah" className="scroll-mt-36">
          <SeerahHero
            title="مكة المكرمة"
            subtitle="حيث بدأ النور، ومنبع الرسالة الخالدة التي غيرت مجرى التاريخ البشري.."
            image="/seerah_hero_cinematic_1777413309420.png"
          />

          {/* 🕋 Kaaba Kiswa Simulator */}
          <KiswaSimulator />

          <div className="w-full px-4 md:px-8 lg:px-12">
            <SeerahSectionHeader
              title="العهد المكي"
              subtitle="من الميلاد إلى الهجرة"
              icon={Sparkles}
            />
            <SeerahTimeline era="makkah" />
          </div>

          {/* 🏔️ The First Revelation */}
          <RevelationCave />

          <ChapterFooterMarker
            chapter={STORY_CHAPTERS[0]}
            isDone={completedChapters.includes('makkah')}
            onToggle={() => toggleChapterComplete('makkah')}
            nextChapter={STORY_CHAPTERS[1]}
            onNext={() => jumpToChapter('character')}
          />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* CHAPTER 2: THE PROPHET'S CHARACTER & PROPHETIC DAY              */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {shouldRenderChapter('character') && (
        <div id="chapter-character" className="scroll-mt-36">
          <section className="w-full max-w-7xl mx-auto px-4 md:px-8 py-16 md:py-24">
            <SeerahSectionHeader
              title="خُلق عظيم"
              subtitle="كان خلقه القرآن"
              icon={Heart}
            />
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 w-full">
              <SeerahBentoCard
                title="الرحمة المهداة"
                subtitle="وَمَا أَرْسَلْنَاكَ إِلَّا رَحْمَةً لِّلْعَالَمِينَ"
                icon={<Heart />}
                image="/prophet_mercy_symbol_cinematic_1777413683628.png"
                className="md:col-span-8 h-[360px] md:h-[420px]"
              >
                كان أرحم الناس بالصغير والكبير، بالعدو والصديق، وحتى بالحيوان والجماد. شملت رحمته كل ذي كبد رطبة، فكان غيثاً يحيي القلوب الميتة ويزرع الأمل في النفوس المنكسرة.
              </SeerahBentoCard>

              <SeerahBentoCard
                title="الصادق الأمين"
                subtitle="قبل البعثة وبعدها"
                icon={<Shield />}
                className="md:col-span-4 h-[360px] md:h-[420px]"
              >
                لم يُعرف عنه كذبة قط، حتى أعداؤه في قمة خصومتهم كانوا يضعون أماناتهم عنده. شهد له القريب والبعيد بنقاء السريرة وصدق الحديث، وكان هذا الصدق هو مفتاح القلوب لرسالته.
              </SeerahBentoCard>

              <SeerahBentoCard
                title="التواضع"
                icon={<Wind />}
                className="md:col-span-4 h-[320px] md:h-[360px]"
                delay={0.2}
              >
                كان يجلس حيث ينتهي به المجلس، ويخصف نعله، ويرقع ثوبه، ويخدم في مهنة أهله. لم يكن يطري عليه المديح، بل كان يقول: &ldquo;إنما أنا عبد الله ورسوله&rdquo;.
              </SeerahBentoCard>

              <SeerahBentoCard
                title="الحلم والصبر"
                icon={<Cloud />}
                className="md:col-span-8 h-[320px] md:h-[360px]"
                delay={0.2}
              >
                ما خُيّر بين أمرين إلا اختار أيسرهما ما لم يكن إثماً. كان يقابل الإساءة بالإحسان، ويعفو عند المقدرة، ويصبر على الأذى في سبيل الله حتى أتاه اليقين ونصر الله القريب.
              </SeerahBentoCard>
            </div>
          </section>

          {/* ⏰ A Day in the Life */}
          <SeerahPropheticDay />

          {/* 👤 Prophetic Traits */}
          <PropheticTraits />

          <ChapterFooterMarker
            chapter={STORY_CHAPTERS[1]}
            isDone={completedChapters.includes('character')}
            onToggle={() => toggleChapterComplete('character')}
            nextChapter={STORY_CHAPTERS[2]}
            onNext={() => jumpToChapter('family')}
          />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* CHAPTER 3: AHL AL-BAYT, MOTHERS & ISRA                          */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {shouldRenderChapter('family') && (
        <div id="chapter-family" className="scroll-mt-36">
          <div className="w-full px-4 md:px-8 lg:px-12 pt-16">
            <SeerahSectionHeader
              title="أهل البيت"
              subtitle="النسب الشريف والأصل الطيب"
              icon={Users}
            />
          </div>
          <LineageTree />

          {/* 👑 Mothers of the Believers */}
          <MothersOfBelievers />

          {/* 🌌 Isra and Mi'raj */}
          <IsraAscension />

          <ChapterFooterMarker
            chapter={STORY_CHAPTERS[2]}
            isDone={completedChapters.includes('family')}
            onToggle={() => toggleChapterComplete('family')}
            nextChapter={STORY_CHAPTERS[3]}
            onNext={() => jumpToChapter('hijrah')}
          />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* CHAPTER 4: THE HIJRAH & INTERACTIVE MAPS                        */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {shouldRenderChapter('hijrah') && (
        <div id="chapter-hijrah" className="scroll-mt-36">
          <section className="relative py-28 md:py-36 overflow-hidden border-y border-border bg-card/50">
            <div className="w-full px-4 md:px-8 lg:px-12 relative z-10 text-center">
              <div className="w-32 h-32 md:w-40 md:h-40 rounded-full bg-amber-500/10 border-2 border-amber-500/20 flex items-center justify-center mx-auto mb-12 group hover:scale-110 transition-transform duration-700 shadow-[0_0_80px_rgba(245,158,11,0.2)]">
                <Moon className="w-16 h-16 md:w-20 md:h-20 text-amber-500" />
              </div>
              <h2 className="text-5xl md:text-8xl font-black font-headline text-foreground tracking-tight mb-8">
                طريق الهجرة
              </h2>
              <p className="text-xl md:text-3xl text-muted-foreground max-w-5xl mx-auto font-bold leading-relaxed mb-16">
                &ldquo;لا تحزن إن الله معنا&rdquo; — كلمات خلدها التاريخ في غار ثور، لتبدأ أعظم رحلة غيرت وجه الأرض وأرخت للعالم فجراً جديداً.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
                <StatCard
                  icon={<Heart className="text-rose-500" />}
                  label="الإيثار"
                  value="آخى بين المهاجرين والأنصار"
                />
                <StatCard
                  icon={<Shield className="text-blue-500" />}
                  label="التخطيط"
                  value="الأخذ بالأسباب والتوكل"
                />
                <StatCard
                  icon={<Star className="text-amber-500" />}
                  label="اليقين"
                  value="ثقة مطلقة في نصر الله"
                />
              </div>
            </div>
          </section>

          {/* 📍 Interactive Map */}
          <SeerahInteractiveMap />

          {/* 📍 GPS History */}
          <GPSHistory />

          <ChapterFooterMarker
            chapter={STORY_CHAPTERS[3]}
            isDone={completedChapters.includes('hijrah')}
            onToggle={() => toggleChapterComplete('hijrah')}
            nextChapter={STORY_CHAPTERS[4]}
            onNext={() => jumpToChapter('madinah')}
          />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* CHAPTER 5: MADINAH - THE STATE OF LIGHT                         */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {shouldRenderChapter('madinah') && (
        <div id="chapter-madinah" className="scroll-mt-36">
          <SeerahHero
            title="المدينة المنورة"
            subtitle="طابة الطيبة، ومأرز الإيمان، وعاصمة الإسلام الأولى التي احتضنت النور وبنت الدولة.."
            image="/madinah_early_mosque_cinematic_1777413331481.png"
            tag="عاصمة النور واليقين"
          />

          {/* 📜 Madinah Constitution */}
          <ParchmentScroll />

          {/* ✉️ Royal Letters */}
          <RoyalLetters />

          {/* 🏗️ Mosque Builder */}
          <MosqueBuilder />

          <div className="w-full px-4 md:px-8 lg:px-12">
            <SeerahSectionHeader
              title="العهد المدني"
              subtitle="بناء الدولة والتمكين"
              icon={Star}
            />
            <SeerahTimeline era="madinah" />
          </div>

          {/* 🔍 Time Lens Madinah */}
          <TimeLens />

          {/* 🌌 Badr Sky */}
          <BadrSky />

          <ChapterFooterMarker
            chapter={STORY_CHAPTERS[4]}
            isDone={completedChapters.includes('madinah')}
            onToggle={() => toggleChapterComplete('madinah')}
            nextChapter={STORY_CHAPTERS[5]}
            onNext={() => jumpToChapter('battles')}
          />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* CHAPTER 6: BATTLES OF ISLAM, ARMORY & MIRACLES                  */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {shouldRenderChapter('battles') && (
        <div id="chapter-battles" className="scroll-mt-36">
          <section className="py-28 md:py-36 bg-zinc-950/90 text-white border-y border-white/5">
            <div className="w-full px-4 md:px-8 lg:px-12">
              <SeerahSectionHeader
                title="أيام خالدة"
                subtitle="غزوات الرسول ﷺ"
                icon={Sword}
              />
              <SeerahBattles />
            </div>
          </section>

          {/* 🗡️ Prophetic Armory */}
          <ArmoryGallery />

          {/* 🌫️ Battle Fog of War */}
          <BattleFog />

          {/* ✨ Miracles Gallery */}
          <MiraclesGallery />

          <ChapterFooterMarker
            chapter={STORY_CHAPTERS[5]}
            isDone={completedChapters.includes('battles')}
            onToggle={() => toggleChapterComplete('battles')}
            nextChapter={STORY_CHAPTERS[6]}
            onNext={() => jumpToChapter('companions')}
          />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* CHAPTER 7: THE SAHABA, FAREWELL PILGRIMAGE & RASHIDUN CALIPHS   */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {shouldRenderChapter('companions') && (
        <div id="chapter-companions" className="scroll-mt-36">
          <section className="w-full px-4 md:px-8 lg:px-12 py-28 md:py-36">
            <SeerahSectionHeader
              title="أصحابي كالنجوم"
              subtitle="جيل النصر والفرقان"
              icon={Users}
            />
            <SeerahCompanions />
          </section>

          {/* 📜 The Farewell Pilgrimage & Legacy */}
          <section className="relative py-36 md:py-48 bg-[#050505] text-white overflow-hidden">
            <div className="absolute inset-0">
              <Image
                src="/farewell_pilgrimage_arafat_cinematic_1777414009459.png"
                fill
                className="object-cover opacity-20 brightness-50"
                alt="Legacy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-transparent to-[#050505]" />
            </div>
            <div className="w-full px-4 md:px-8 lg:px-12 relative z-10 text-center">
              <SeerahSectionHeader
                title="الوصية الخالدة"
                subtitle="حجة الوداع والكمال"
                icon={Quote}
              />
              <div className="max-w-5xl mx-auto p-8 sm:p-14 rounded-[3rem] sm:rounded-[4.5rem] bg-white/[0.03] backdrop-blur-2xl border border-white/10 shadow-2xl transition-all duration-700 hover:border-emerald-500/25">
                <p className="text-2xl md:text-5xl font-black text-white italic leading-snug mb-10 font-headline">
                  &ldquo;أيها الناس، إن دماءكم وأموالكم عليكم حرام كحرمة يومكم هذا في شهركم هذا في بلدكم هذا..&rdquo;
                </p>
                <div className="h-1 w-40 bg-amber-500 mx-auto opacity-40 mb-10" />
                <p className="text-lg md:text-xl text-white/60 font-bold leading-relaxed">
                  أرسى النبي في هذه الخطبة قواعد حقوق الإنسان، والعدالة، والمساواة، وأكمل بها الدين وأتم النعمة على المسلمين أجمعين.
                </p>
              </div>
            </div>
          </section>

          {/* 🏛️ The Rashidun Caliphs */}
          <section className="relative py-28 md:py-36 overflow-hidden bg-zinc-950 text-white border-y border-white/5">
            <div className="absolute inset-0 z-0">
              <Image
                src="/four_caliphs_pillars_cinematic_1777413858589.png"
                fill
                className="object-cover opacity-10 brightness-50"
                alt="Rashidun Caliphs"
              />
            </div>

            <div className="w-full px-4 md:px-8 lg:px-12 relative z-10">
              <SeerahSectionHeader
                title="خلفاء الهدى"
                subtitle="الخلفاء الراشدون"
                icon={Crown}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                <CaliphCard
                  name="أبو بكر الصديق"
                  title="خليفة رسول الله"
                  desc="رجل الثبات في المحن، ناصر الدين في حروب الردة."
                  color="border-amber-500/30"
                />
                <CaliphCard
                  name="عمر بن الخطاب"
                  title="الفاروق"
                  desc="مؤسس الدولة، ناشر العدل، وفتح في عهده بيت المقدس."
                  color="border-rose-500/30"
                />
                <CaliphCard
                  name="عثمان بن عفان"
                  title="ذو النورين"
                  desc="المنفق السخي، جامع القرآن، وصاحب أول أسطول بحري."
                  color="border-blue-500/30"
                />
                <CaliphCard
                  name="علي بن أبي طالب"
                  title="أبو التراب"
                  desc="باب مدينة العلم، الفدائي الأول، والشجاع الذي لم يُهزم."
                  color="border-emerald-500/30"
                />
              </div>
            </div>
          </section>

          <ChapterFooterMarker
            chapter={STORY_CHAPTERS[6]}
            isDone={completedChapters.includes('companions')}
            onToggle={() => toggleChapterComplete('companions')}
            nextChapter={STORY_CHAPTERS[7]}
            onNext={() => jumpToChapter('legacy')}
          />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* CHAPTER 8: INTERACTIVE QUIZ, STELLAR CONQUESTS & FINAL LEGACY   */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {shouldRenderChapter('legacy') && (
        <div id="chapter-legacy" className="scroll-mt-36">
          {/* 💡 Interactive Quiz */}
          <SeerahQuiz />

          {/* 🌟 Stellar Conquests Map */}
          <StellarConquests />

          <ChapterFooterMarker
            chapter={STORY_CHAPTERS[7]}
            isDone={completedChapters.includes('legacy')}
            onToggle={() => toggleChapterComplete('legacy')}
          />

          {/* 📜 Final Footer Quote */}
          <section className="py-36 md:py-48 text-center bg-black text-white relative">
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-amber-500/5 to-transparent opacity-30" />
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              className="w-full px-4 md:px-8 lg:px-12 relative z-10"
            >
              <Sun className="w-20 h-20 text-amber-500 mx-auto mb-12 opacity-40" />
              <h2 className="text-4xl md:text-7xl font-black text-white font-headline leading-tight mb-12">
                &ldquo;لقد تركت فيكم ما إن تمسكتم به لن تضلوا بعدي أبداً: <br />
                <span className="text-amber-500">كتاب الله وسنتي</span>&rdquo;
              </h2>
              <div className="flex justify-center gap-6 mb-10">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="w-3 h-3 rounded-full bg-amber-500/30" />
                ))}
              </div>
              <p className="text-lg md:text-2xl text-white/40 font-black tracking-[0.25em]">
                عليه أفضل الصلاة وأتم التسليم
              </p>

              <div className="mt-20 flex flex-wrap justify-center gap-3">
                <Link
                  href="/"
                  className="px-10 py-4 rounded-full border border-white/15 bg-white/10 text-white font-black hover:bg-white/20 transition-all inline-flex items-center gap-3"
                >
                  <ArrowLeft className="w-5 h-5" /> العودة للرئيسية
                </Link>
              </div>
            </motion.div>
          </section>
        </div>
      )}

      {/* 🔍 Quick Story Summary & Lessons Search Modal */}
      <Dialog open={isLessonsModalOpen} onOpenChange={setIsLessonsModalOpen}>
        <DialogContent
          className="max-w-3xl w-[94vw] max-h-[88vh] p-0 border border-border bg-card text-foreground rounded-[28px] overflow-hidden"
          dir="rtl"
        >
          <div className="flex flex-col max-h-[88vh]">
            <DialogHeader className="px-6 pt-6 pb-4 border-b border-border bg-muted/30 text-right">
              <DialogTitle className="text-xl font-black font-headline pl-8">
                ملخص محطات السيرة والدروس المستفادة
              </DialogTitle>
              <div className="relative mt-3">
                <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={lessonsQuery}
                  onChange={(e) => setLessonsQuery(e.target.value)}
                  placeholder="ابحث عن محطة، مكان، أو درس من السيرة..."
                  className="h-10 pr-10 rounded-xl bg-background border-border text-sm"
                />
              </div>
            </DialogHeader>

            <ScrollArea className="flex-1 min-h-0">
              <div className="p-6 space-y-3">
                {filteredQuickLessons.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 rounded-2xl bg-muted/35 border border-border space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-black text-base text-foreground">
                        {ev.title}
                      </h4>
                      <span className="text-xs font-bold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {ev.year} — {ev.location}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      {ev.details}
                    </p>
                    <div className="pt-2 border-t border-border/60 space-y-1">
                      <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                        أبرز الدروس:
                      </span>
                      <ul className="list-disc list-inside text-xs text-foreground/90 space-y-0.5">
                        {ev.lessons.map((l, i) => (
                          <li key={i}>{l}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function ChapterFooterMarker({
  chapter,
  isDone,
  onToggle,
  nextChapter,
  onNext,
}: {
  chapter: StoryChapter;
  isDone: boolean;
  onToggle: () => void;
  nextChapter?: StoryChapter;
  onNext?: () => void;
}) {
  return (
    <div className="max-w-5xl mx-auto px-4 my-10">
      <div className="bento-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/25 text-amber-600 dark:text-amber-400 font-black text-sm flex items-center justify-center">
            {chapter.num}
          </span>
          <div>
            <p className="text-sm font-black text-foreground">
              نهاية فصل: {chapter.title}
            </p>
            <p className="text-xs text-muted-foreground">{chapter.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={isDone ? 'secondary' : 'outline'}
            onClick={onToggle}
            className="rounded-full h-9 px-4 text-xs font-bold gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{isDone ? 'تمت القراءة ✓' : 'تمييز الفصل كمقروء'}</span>
          </Button>
          {nextChapter && onNext && (
            <Button
              type="button"
              size="sm"
              onClick={onNext}
              className="rounded-full h-9 px-4 text-xs font-black bento-lime-pill border-0 gap-1.5"
            >
              <span>الفصل التالي: {nextChapter.title}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="p-8 md:p-10 rounded-[2.25rem] bg-card/85 backdrop-blur-xl border border-border shadow-lg transition-all duration-500 hover:border-emerald-500/35 group text-right">
      <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <p className="text-muted-foreground text-xs font-black tracking-wider mb-2">
        {label}
      </p>
      <h4 className="text-xl md:text-2xl font-black text-foreground">{value}</h4>
    </div>
  );
}

function CaliphCard({
  name,
  title,
  desc,
  color,
}: {
  name: string;
  title: string;
  desc: string;
  color: string;
}) {
  return (
    <motion.div
      whileHover={{ y: -8 }}
      className={cn(
        'p-8 md:p-10 rounded-[2.5rem] bg-white/[0.03] backdrop-blur-2xl border transition-all duration-500 group relative overflow-hidden shadow-2xl',
        color,
        'hover:bg-white/[0.06]'
      )}
    >
      <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity">
        <Star className="w-24 h-24 text-white" />
      </div>
      <h3 className="text-2xl md:text-3xl font-black text-white mb-2 font-headline leading-tight">
        {name}
      </h3>
      <p className="text-amber-400 font-black text-xs mb-6">{title}</p>
      <p className="text-white/60 text-sm md:text-base leading-relaxed font-medium">
        {desc}
      </p>

      <div className="mt-8 flex justify-end">
        <div className="w-12 h-1 bg-white/10 group-hover:w-24 group-hover:bg-amber-500/50 transition-all duration-500" />
      </div>
    </motion.div>
  );
}
