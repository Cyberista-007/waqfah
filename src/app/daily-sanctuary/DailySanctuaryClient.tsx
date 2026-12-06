'use client';

import { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Sparkles,
  BookOpenCheck,
  Heart,
  RotateCcw,
  CheckCircle2,
  Circle,
  PenLine,
  Trash2,
  Copy,
  Compass,
  Sun,
  Moon,
  Flame,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const VerseOfTheDay = dynamic(
  () => import('@/components/verse-of-the-day').then((m) => m.VerseOfTheDay),
  { ssr: false }
);
const SpiritualPrescription = dynamic(
  () => import('@/components/spiritual-prescription').then((m) => m.SpiritualPrescription),
  { ssr: false }
);

const DHIKR_OPTIONS = [
  { id: 'subhan', text: 'سُبْحَانَ اللَّهِ' },
  { id: 'hamd', text: 'الْحَمْدُ لِلَّهِ' },
  { id: 'akbar', text: 'اللَّهُ أَكْبَرُ' },
  { id: 'tahlil', text: 'لَا إِلَهَ إِلَّا اللَّهُ' },
  { id: 'istighfar', text: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ' },
  { id: 'salawat', text: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ' },
];

const DAILY_HABITS = [
  { id: 'morning_adhkar', label: 'أذكار الصباح', icon: Sun },
  { id: 'evening_adhkar', label: 'أذكار المساء', icon: Moon },
  { id: 'quran_wird', label: 'ورد القرآن الكريم', icon: BookOpenCheck },
  { id: 'duha', label: 'صلاة الضحى', icon: Sparkles },
  { id: 'tasbeeh', label: 'التسبيح والاستغفار', icon: Flame },
  { id: 'witr', label: 'قيام الليل / الوتر', icon: Heart },
];

const SHORT_DUAS = [
  {
    title: 'دعاء الهداية والثبات',
    text: 'اللَّهُمَّ مُصَرِّفَ الْقُلُوبِ صَرِّفْ قُلُوبَنَا عَلَى طَاعَتِكَ.',
  },
  {
    title: 'سؤال الله العفو والعافية',
    text: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ.',
  },
  {
    title: 'الاستعاذة من الهمّ والكسل',
    text: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ.',
  },
  {
    title: 'طلب العلم النافع',
    text: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا.',
  },
];

interface ReflectionEntry {
  id: string;
  date: string;
  text: string;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function DailySanctuaryClient() {
  const { toast } = useToast();
  const [spiritualTab, setSpiritualTab] = useState<'verse' | 'prescription'>('verse');

  // Tasbeeh State
  const [selectedDhikrId, setSelectedDhikrId] = useState(DHIKR_OPTIONS[0].id);
  const [tasbeehCount, setTasbeehCount] = useState(0);
  const [tasbeehTarget, setTasbeehTarget] = useState<number>(33);
  const [totalTasbeeh, setTotalTasbeeh] = useState(0);

  // Daily Habits State
  const [completedHabits, setCompletedHabits] = useState<string[]>([]);

  // Reflection Journal State
  const [reflectionInput, setReflectionInput] = useState('');
  const [reflections, setReflections] = useState<ReflectionEntry[]>([]);

  useEffect(() => {
    try {
      const savedTotal = Number(localStorage.getItem('waqfah_tasbeeh_total') || '0');
      if (!Number.isNaN(savedTotal)) setTotalTasbeeh(savedTotal);

      const todayKey = `waqfah_habits_${getTodayKey()}`;
      const savedHabits = localStorage.getItem(todayKey);
      if (savedHabits) setCompletedHabits(JSON.parse(savedHabits));

      const savedReflections = localStorage.getItem('waqfah_daily_reflections');
      if (savedReflections) setReflections(JSON.parse(savedReflections));
    } catch {
      // ignore storage errors
    }
  }, []);

  const currentDhikr = useMemo(
    () => DHIKR_OPTIONS.find((d) => d.id === selectedDhikrId) || DHIKR_OPTIONS[0],
    [selectedDhikrId]
  );

  const handleTasbeehTap = () => {
    const next = tasbeehCount + 1;
    const nextTotal = totalTasbeeh + 1;
    setTasbeehCount(next);
    setTotalTasbeeh(nextTotal);
    try {
      localStorage.setItem('waqfah_tasbeeh_total', String(nextTotal));
    } catch {
      // ignore
    }
    if (tasbeehTarget > 0 && next === tasbeehTarget) {
      toast({ title: `تقبّل الله! أتممت ${tasbeehTarget} من ${currentDhikr.text}` });
    }
  };

  const toggleHabit = (id: string) => {
    const next = completedHabits.includes(id)
      ? completedHabits.filter((h) => h !== id)
      : [...completedHabits, id];
    setCompletedHabits(next);
    try {
      localStorage.setItem(`waqfah_habits_${getTodayKey()}`, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleAddReflection = () => {
    const trimmed = reflectionInput.trim();
    if (!trimmed) return;
    const entry: ReflectionEntry = {
      id: `${Date.now()}`,
      date: new Date().toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
      text: trimmed,
    };
    const next = [entry, ...reflections].slice(0, 20);
    setReflections(next);
    setReflectionInput('');
    try {
      localStorage.setItem('waqfah_daily_reflections', JSON.stringify(next));
    } catch {
      // ignore
    }
    toast({ title: 'تم حفظ خاطرة اليوم بنجاح' });
  };

  const handleDeleteReflection = (id: string) => {
    const next = reflections.filter((r) => r.id !== id);
    setReflections(next);
    try {
      localStorage.setItem('waqfah_daily_reflections', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const habitProgress = Math.round((completedHabits.length / DAILY_HABITS.length) * 100);
  const tasbeehProgress =
    tasbeehTarget > 0 ? Math.min(Math.round((tasbeehCount / tasbeehTarget) * 100), 100) : 100;

  return (
    <div className="container mx-auto px-4 py-8 space-y-8 max-w-6xl" dir="rtl">
      {/* Page Hero */}
      <div className="bento-card rounded-[28px] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bento-pastel-mint border text-[11px] font-black w-fit">
            <Sparkles className="w-3.5 h-3.5" />
            <span>الوجبة الإيمانية اليومية</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-headline text-foreground">
            زاد القلب <span className="text-primary">اليومي</span>
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            مساحتك اليومية الهادئة لتدبّر آية، قراءة وصفة إيمانية، متابعة وردك اليومي، والتسبيح بتركيز وخشوع.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button asChild variant="outline" size="sm" className="rounded-full gap-1.5">
            <Link href="/adhkar">
              <Compass className="w-3.5 h-3.5" />
              <span>حصن المسلم والأذكار</span>
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="rounded-full gap-1.5">
            <Link href="/">
              <span>الرئيسية</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Main Spiritual Card (Moved from Home) */}
      <section className="bento-card rounded-[28px] p-5 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/70">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black font-headline text-foreground">
              الورد والوصفة <span className="text-primary">اليومية</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              تنقّل بين آية وحديث اليوم أو اطلب وصفة إيمانية تناسب حال قلبك الآن.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-full bg-muted/70 border border-border self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setSpiritualTab('verse')}
              className={cn(
                'inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black transition-all cursor-pointer',
                spiritualTab === 'verse'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <BookOpenCheck className="w-3.5 h-3.5" />
              <span>الورد اليومي</span>
            </button>
            <button
              type="button"
              onClick={() => setSpiritualTab('prescription')}
              className={cn(
                'inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black transition-all cursor-pointer',
                spiritualTab === 'prescription'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Heart className="w-3.5 h-3.5" />
              <span>الوصفة الإيمانية</span>
            </button>
          </div>
        </div>

        {spiritualTab === 'verse' ? (
          <VerseOfTheDay embedded />
        ) : (
          <SpiritualPrescription embedded />
        )}
      </section>

      {/* Interactive Tasbeeh + Daily Wird Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tasbeeh Counter */}
        <section className="bento-card rounded-[28px] p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-black font-headline text-foreground">المسبحة التفاعلية</h2>
                <p className="text-xs text-muted-foreground">اختر الذكر والهدف ثم اضغط للعدّ</p>
              </div>
              <Badge variant="secondary" className="font-mono text-xs">
                الإجمالي: {totalTasbeeh}
              </Badge>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DHIKR_OPTIONS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setSelectedDhikrId(d.id);
                    setTasbeehCount(0);
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer',
                    selectedDhikrId === d.id
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/40 text-muted-foreground border-border hover:text-foreground'
                  )}
                >
                  {d.text}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground font-semibold">الهدف:</span>
              <div className="flex items-center gap-1.5">
                {[33, 99, 100, 0].map((target) => (
                  <button
                    key={target}
                    type="button"
                    onClick={() => setTasbeehTarget(target)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg font-mono border text-[11px] transition-colors cursor-pointer',
                      tasbeehTarget === target
                        ? 'bg-primary/15 text-primary border-primary/40 font-bold'
                        : 'bg-background text-muted-foreground border-border'
                    )}
                  >
                    {target === 0 ? 'مفتوح' : target}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="py-4 flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={handleTasbeehTap}
              className="w-40 h-40 rounded-full bg-primary/10 hover:bg-primary/15 active:scale-95 border-4 border-primary/40 flex flex-col items-center justify-center gap-1 transition-all shadow-inner cursor-pointer select-none"
            >
              <span className="text-4xl font-black font-mono text-primary">{tasbeehCount}</span>
              <span className="text-[11px] font-bold text-muted-foreground px-3 text-center line-clamp-1">
                {currentDhikr.text}
              </span>
            </button>

            <div className="w-full space-y-1.5">
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300"
                  style={{ width: `${tasbeehProgress}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{tasbeehTarget > 0 ? `${tasbeehCount} / ${tasbeehTarget}` : 'عدّ مفتوح'}</span>
                <button
                  type="button"
                  onClick={() => setTasbeehCount(0)}
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>تصفير العداد</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Daily Ibadah Checklist */}
        <section className="bento-card rounded-[28px] p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black font-headline text-foreground">متابعة وردك اليومي</h2>
              <p className="text-xs text-muted-foreground">يُحفظ إنجازك تلقائياً لهذا اليوم</p>
            </div>
            <Badge className="font-mono">{habitProgress}%</Badge>
          </div>

          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${habitProgress}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {DAILY_HABITS.map((habit) => {
              const done = completedHabits.includes(habit.id);
              const Icon = habit.icon;
              return (
                <button
                  key={habit.id}
                  type="button"
                  onClick={() => toggleHabit(habit.id)}
                  className={cn(
                    'flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-right transition-all cursor-pointer',
                    done
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-foreground'
                      : 'bg-background/60 border-border hover:border-primary/40 text-muted-foreground'
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className={cn('w-4 h-4 shrink-0', done ? 'text-emerald-500' : 'text-muted-foreground')} />
                    <span className={cn('text-xs sm:text-sm font-bold', done && 'text-foreground')}>
                      {habit.label}
                    </span>
                  </div>
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-muted-foreground/40 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Daily Reflection Journal + Short Duas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Reflection Journal */}
        <section className="bento-card rounded-[28px] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black font-headline text-foreground flex items-center gap-2">
                <PenLine className="w-4 h-4 text-primary" />
                <span>دفتر التدبر والخواطر</span>
              </h2>
              <p className="text-xs text-muted-foreground">دوّن فائدة قرآنية أو خاطرة إيمانية خاصة بك (تحفظ على جهازك)</p>
            </div>
          </div>

          <div className="space-y-2.5">
            <Textarea
              value={reflectionInput}
              onChange={(e) => setReflectionInput(e.target.value)}
              rows={3}
              placeholder="ما الآية أو الفائدة التي لامست قلبك اليوم؟"
              className="bg-background rounded-2xl"
            />
            <div className="flex justify-end">
              <Button type="button" size="sm" onClick={handleAddReflection} disabled={!reflectionInput.trim()} className="rounded-full font-bold">
                حفظ الخاطرة
              </Button>
            </div>
          </div>

          {reflections.length > 0 && (
            <div className="space-y-2 max-h-56 overflow-y-auto pt-2">
              {reflections.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl border border-border/70 bg-muted/30 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono text-muted-foreground">{item.date}</span>
                    <p className="text-xs sm:text-sm text-foreground leading-relaxed">{item.text}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteReflection(item.id)}
                    className="text-muted-foreground hover:text-destructive shrink-0 p-1 cursor-pointer"
                    aria-label="حذف الخاطرة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Quick Duas */}
        <section className="bento-card rounded-[28px] p-6 space-y-4">
          <div>
            <h2 className="text-lg font-black font-headline text-foreground">أدعية جامعة مختارة</h2>
            <p className="text-xs text-muted-foreground">انسخ الدعاء وشاركه أو رددّه في يومك</p>
          </div>

          <div className="space-y-3">
            {SHORT_DUAS.map((dua) => (
              <div
                key={dua.title}
                className="p-4 rounded-2xl border border-border/70 bg-background/60 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-xs font-bold text-primary">{dua.title}</p>
                  <p className="text-sm font-medium text-foreground leading-relaxed">{dua.text}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0 h-8 w-8 text-muted-foreground hover:text-primary"
                  onClick={() => {
                    navigator.clipboard.writeText(dua.text);
                    toast({ title: 'تم نسخ الدعاء' });
                  }}
                  aria-label={`نسخ ${dua.title}`}
                >
                  <Copy className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
