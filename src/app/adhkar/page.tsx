'use client';

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sun,
  Moon,
  Star,
  BookOpen,
  RefreshCw,
  Check,
  Heart,
  Fingerprint,
  Search,
  Volume2,
  Copy,
  Sparkles,
  Type,
  EyeOff,
  Eye,
  VolumeX,
  Plus,
  Minus,
  RotateCcw,
  CheckCircle2,
  Compass,
  Clock,
  X,
  BookOpenCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useReadingMode } from '@/components/reading-provider';
import { ReadingModeToggle } from '@/components/reading-mode-toggle';
import { ImanCardGenerator } from '@/components/iman-card-generator';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import {
  ADHKAR_CATEGORIES,
  TASBIH_PRESETS,
  type AdhkarCategoryId,
  type Dhikr,
} from './adhkar-data';

const CATEGORY_ICONS: Record<AdhkarCategoryId, React.ElementType> = {
  morning: Sun,
  evening: Moon,
  after_prayer: Clock,
  sleep: Star,
  waking_mosque: Compass,
  general: BookOpen,
};

const VerseOfTheDay = dynamic(
  () => import('@/components/verse-of-the-day').then((m) => m.VerseOfTheDay),
  { ssr: false }
);
const SpiritualPrescription = dynamic(
  () => import('@/components/spiritual-prescription').then((m) => m.SpiritualPrescription),
  { ssr: false }
);

function stripArabicTashkeel(text: string): string {
  return text.replace(/[\u064B-\u065F\u0670]/g, '');
}

function normalizeArabic(text: string): string {
  return stripArabicTashkeel(text)
    .replace(/[أإآا]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}

function playSoftClickTone() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(240, ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  } catch {}
}

// ━━━━━━━━━━━ SMART DIGITAL TASBIH WIDGET ━━━━━━━━━━━

function SmartTasbihCard({
  soundEnabled,
  onToggleSound,
  onIncrementTotal,
}: {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onIncrementTotal: () => void;
}) {
  const [presetIdx, setPresetIdx] = useState(0);
  const [customText, setCustomText] = useState('');
  const [isEditingCustom, setIsEditingCustom] = useState(false);
  const [count, setCount] = useState(0);
  const [rounds, setRounds] = useState(0);
  const [target, setTarget] = useState<number>(33);

  const activeText = customText.trim() || TASBIH_PRESETS[presetIdx].text;
  const progress = target > 0 ? Math.min(((count % target) / target) * 100 || (count > 0 && count % target === 0 ? 100 : 0), 100) : 100;
  const currentInRound = target > 0 ? (count > 0 && count % target === 0 ? target : count % target) : count;

  useEffect(() => {
    try {
      const saved = localStorage.getItem('waqfah_masbaha_state');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.count === 'number') setCount(parsed.count);
        if (typeof parsed.rounds === 'number') setRounds(parsed.rounds);
        if (typeof parsed.target === 'number') setTarget(parsed.target);
        if (typeof parsed.presetIdx === 'number') setPresetIdx(parsed.presetIdx);
        if (typeof parsed.customText === 'string') setCustomText(parsed.customText);
      }
    } catch {}
  }, []);

  const persistMasbaha = (next: {
    count: number;
    rounds: number;
    target: number;
    presetIdx: number;
    customText: string;
  }) => {
    try {
      localStorage.setItem('waqfah_masbaha_state', JSON.stringify(next));
    } catch {}
  };

  const handleTap = () => {
    const nextCount = count + 1;
    let nextRounds = rounds;
    if (target > 0 && nextCount % target === 0) {
      nextRounds += 1;
      if (typeof window !== 'undefined' && window.navigator?.vibrate) {
        window.navigator.vibrate([25, 40, 25]);
      }
    } else if (typeof window !== 'undefined' && window.navigator?.vibrate) {
      window.navigator.vibrate(10);
    }

    if (soundEnabled) playSoftClickTone();

    setCount(nextCount);
    setRounds(nextRounds);
    onIncrementTotal();
    persistMasbaha({ count: nextCount, rounds: nextRounds, target, presetIdx, customText });
  };

  const handleReset = () => {
    setCount(0);
    setRounds(0);
    persistMasbaha({ count: 0, rounds: 0, target, presetIdx, customText });
  };

  return (
    <div className="bento-card p-5 sm:p-6 flex flex-col justify-between gap-4 h-full">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-full bento-pastel-mint border flex items-center justify-center shrink-0">
            <Fingerprint className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-black text-foreground leading-none">المسبحة الإلكترونية</h2>
            <p className="text-[11px] text-muted-foreground mt-1">الجولات: {rounds}</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleSound}
            className="w-8 h-8 rounded-full border border-border bg-background hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            title={soundEnabled ? 'كتم صوت النقرة' : 'تفعيل صوت النقرة'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-primary" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="w-8 h-8 rounded-full border border-border bg-background hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            title="تصفير المسبحة"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Phrase selector */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {TASBIH_PRESETS.map((preset, idx) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setPresetIdx(idx);
                setCustomText('');
                setIsEditingCustom(false);
                setTarget(preset.defaultTarget);
                persistMasbaha({
                  count,
                  rounds,
                  target: preset.defaultTarget,
                  presetIdx: idx,
                  customText: '',
                });
              }}
              className={cn(
                'px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition-all shrink-0',
                !customText && presetIdx === idx
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-muted/50 border-border text-muted-foreground hover:text-foreground'
              )}
            >
              {stripArabicTashkeel(preset.text).split(' ').slice(0, 2).join(' ')}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setIsEditingCustom((v) => !v)}
            className={cn(
              'px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition-all shrink-0',
              customText || isEditingCustom
                ? 'bento-pastel-lavender border'
                : 'bg-muted/50 border-border text-muted-foreground hover:text-foreground'
            )}
          >
            ذكر مخصص
          </button>
        </div>

        {isEditingCustom && (
          <input
            type="text"
            value={customText}
            onChange={(e) => {
              setCustomText(e.target.value);
              persistMasbaha({ count, rounds, target, presetIdx, customText: e.target.value });
            }}
            placeholder="اكتب ذكراً مخصصاً..."
            className="w-full h-9 px-3 rounded-xl bg-background border border-border text-xs font-bold text-foreground outline-none focus:border-primary"
          />
        )}
      </div>

      {/* Big Tactile Counter Ring Button */}
      <button
        type="button"
        onClick={handleTap}
        className="group relative mx-auto w-36 h-36 rounded-full flex flex-col items-center justify-center bg-muted/30 hover:bg-primary/5 active:scale-95 transition-all select-none cursor-pointer"
      >
        <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 144 144">
          <circle
            cx="72"
            cy="72"
            r="64"
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            className="text-border"
          />
          <circle
            cx="72"
            cy="72"
            r="64"
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 64}
            strokeDashoffset={2 * Math.PI * 64 * (1 - progress / 100)}
            className="text-primary transition-all duration-200"
          />
        </svg>
        <span className="text-3xl font-black text-foreground tabular-nums leading-none">
          {currentInRound}
        </span>
        <span className="text-[11px] font-bold text-muted-foreground mt-1.5 px-3 line-clamp-1">
          {stripArabicTashkeel(activeText)}
        </span>
        {target > 0 && (
          <span className="text-[10px] font-black text-primary mt-0.5 tabular-nums">
            من {target}
          </span>
        )}
      </button>

      {/* Target selector */}
      <div className="flex items-center justify-center gap-1.5">
        {[33, 100, 1000, 0].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTarget(t);
              persistMasbaha({ count, rounds, target: t, presetIdx, customText });
            }}
            className={cn(
              'px-3 py-1 rounded-full text-[11px] font-bold border transition-all tabular-nums',
              target === t
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background border-border text-muted-foreground hover:text-foreground'
            )}
          >
            {t === 0 ? 'مفتوح' : t}
          </button>
        ))}
      </div>
    </div>
  );
}

// ━━━━━━━━━━━ DHIKR CARD ━━━━━━━━━━━

function DhikrCard({
  dhikr,
  index,
  current,
  isFavorite,
  isPlaying,
  hideTashkeel,
  fontSize,
  isReadingMode,
  onTap,
  onReset,
  onToggleFavorite,
  onTogglePlay,
  onCopy,
}: {
  dhikr: Dhikr;
  index: number;
  current: number;
  isFavorite: boolean;
  isPlaying: boolean;
  hideTashkeel: boolean;
  fontSize: number;
  isReadingMode: boolean;
  onTap: () => void;
  onReset: () => void;
  onToggleFavorite: () => void;
  onTogglePlay: () => void;
  onCopy: () => void;
}) {
  const done = current >= dhikr.count;
  const progress = Math.min((current / dhikr.count) * 100, 100);
  const displayArabic = hideTashkeel ? stripArabicTashkeel(dhikr.arabic) : dhikr.arabic;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={onTap}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTap();
        }
      }}
      role="button"
      tabIndex={0}
      className={cn(
        'bento-card p-5 sm:p-6 flex flex-col justify-between gap-4 text-right cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-all',
        done && 'border-emerald-500/40 bg-emerald-500/[0.04]'
      )}
    >
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/70">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              'w-7 h-7 rounded-full text-xs font-black flex items-center justify-center shrink-0 tabular-nums',
              done ? 'bento-pastel-mint border' : 'bg-primary/10 text-primary'
            )}
          >
            {done ? <Check className="w-3.5 h-3.5" /> : index + 1}
          </span>
          {dhikr.source && (
            <span className="text-[11px] font-bold text-muted-foreground truncate">
              {dhikr.source}
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-1 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onTogglePlay}
            className={cn(
              'w-8 h-8 rounded-full border flex items-center justify-center transition-colors',
              isPlaying
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background border-border text-muted-foreground hover:text-primary'
            )}
            title={isPlaying ? 'إيقاف القراءة' : 'استماع صوتي'}
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onCopy}
            className="w-8 h-8 rounded-full bg-background border border-border flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            title="نسخ الذكر"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleFavorite}
            className={cn(
              'w-8 h-8 rounded-full border flex items-center justify-center transition-colors',
              isFavorite
                ? 'bg-rose-500/15 border-rose-500/30 text-rose-500'
                : 'bg-background border-border text-muted-foreground hover:text-rose-500'
            )}
            title={isFavorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
          >
            <Heart className={cn('w-3.5 h-3.5', isFavorite && 'fill-current')} />
          </button>

          <ImanCardGenerator
            title="أذكار المسلم"
            content={dhikr.arabic}
            source={dhikr.source || 'حصن المسلم — وقفة'}
            trigger={
              <button
                type="button"
                className="w-8 h-8 rounded-full bg-background border border-border flex items-center justify-center text-muted-foreground hover:text-primary transition-colors"
                title="مشاركة كبطاقة دعوية"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            }
          />
        </div>
      </div>

      {/* Main Dhikr Arabic Text */}
      <div className="space-y-3">
        <p
          className={cn(
            'font-quran text-foreground text-right leading-[1.95] transition-all',
            done && 'opacity-75',
            isReadingMode && 'reading-text'
          )}
          style={{ fontSize: `${fontSize}px` }}
        >
          {displayArabic}
        </p>

        {(dhikr.meaning || dhikr.virtue) && (
          <div className="p-3 rounded-2xl bg-muted/40 border border-border/60 space-y-1">
            {dhikr.meaning && (
              <p className="text-xs font-bold text-foreground/85">{dhikr.meaning}</p>
            )}
            {dhikr.virtue && (
              <p className="text-xs font-semibold text-primary">
                الفضل: {dhikr.virtue}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Interactive Counter Bar */}
      <div className="pt-2 space-y-2.5">
        <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-300',
              done ? 'bg-emerald-500' : 'bg-primary'
            )}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'px-3 py-1 rounded-full text-xs font-black tabular-nums border',
                done
                  ? 'bento-pastel-mint border'
                  : 'bg-primary/10 text-primary border-primary/20'
              )}
            >
              {done ? 'تم بفضل الله ✓' : `${current} / ${dhikr.count}`}
            </span>
            {!done && (
              <span className="text-[11px] font-bold text-muted-foreground">
                اضغط للعدّ (المتبقي {dhikr.count - current})
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReset();
            }}
            className="h-8 px-3 rounded-full bg-background border border-border hover:bg-muted text-xs font-bold text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 transition-colors"
            title="إعادة ضبط العداد"
          >
            <RefreshCw className="w-3 h-3" />
            <span>إعادة</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// ━━━━━━━━━━━ MAIN PAGE ━━━━━━━━━━━

export default function AdhkarPage() {
  const { isReadingMode } = useReadingMode();
  const { toast } = useToast();

  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<AdhkarCategoryId | 'favorites'>('morning');
  const [spiritualTab, setSpiritualTab] = useState<'verse' | 'prescription'>('verse');
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [favorites, setFavorites] = useState<number[]>([]);
  const [dailyTotal, setDailyTotal] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [fontSize, setFontSize] = useState(24);
  const [hideTashkeel, setHideTashkeel] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [playingDhikrId, setPlayingDhikrId] = useState<number | null>(null);

  const suggestedCategory: AdhkarCategoryId = useMemo(() => {
    const hour = new Date().getHours();
    return hour >= 4 && hour < 15 ? 'morning' : 'evening';
  }, []);

  useEffect(() => {
    setMounted(true);
    setActiveTab(suggestedCategory);

    // Load individual dhikr counts
    const loadedCounts: Record<number, number> = {};
    ADHKAR_CATEGORIES.forEach((cat) => {
      cat.adhkar.forEach((d) => {
        try {
          const val = localStorage.getItem(`dhikr_count_${d.id}`);
          if (val) {
            const parsed = parseInt(val, 10);
            if (!isNaN(parsed) && parsed > 0) loadedCounts[d.id] = Math.min(parsed, d.count);
          }
        } catch {}
      });
    });
    setCounts(loadedCounts);

    // Load favorites, preferences, and daily counter
    try {
      const savedFavs = localStorage.getItem('waqfah_adhkar_favorites');
      if (savedFavs) setFavorites(JSON.parse(savedFavs));

      const savedFont = localStorage.getItem('waqfah_adhkar_font_size');
      if (savedFont) setFontSize(parseInt(savedFont, 10));

      const savedTashkeel = localStorage.getItem('waqfah_adhkar_hide_tashkeel');
      if (savedTashkeel) setHideTashkeel(savedTashkeel === 'true');

      const todayKey = new Date().toISOString().slice(0, 10);
      const dailyRaw = localStorage.getItem('waqfah_adhkar_daily');
      if (dailyRaw) {
        const parsed = JSON.parse(dailyRaw);
        if (parsed.date === todayKey) setDailyTotal(parsed.total || 0);
      }
    } catch {}

    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [suggestedCategory]);

  const incrementDailyTotal = useCallback(() => {
    setDailyTotal((prev) => {
      const next = prev + 1;
      try {
        const todayKey = new Date().toISOString().slice(0, 10);
        localStorage.setItem('waqfah_adhkar_daily', JSON.stringify({ date: todayKey, total: next }));
      } catch {}
      return next;
    });
  }, []);

  const handleTapDhikr = useCallback(
    (dhikr: Dhikr) => {
      const cur = counts[dhikr.id] || 0;
      if (cur >= dhikr.count) return;
      const next = cur + 1;
      setCounts((prev) => ({ ...prev, [dhikr.id]: next }));
      try {
        localStorage.setItem(`dhikr_count_${dhikr.id}`, String(next));
      } catch {}
      if (soundEnabled) playSoftClickTone();
      if (typeof window !== 'undefined' && window.navigator?.vibrate) {
        window.navigator.vibrate(next >= dhikr.count ? [20, 30, 20] : 10);
      }
      incrementDailyTotal();
    },
    [counts, soundEnabled, incrementDailyTotal]
  );

  const handleResetDhikr = useCallback((id: number) => {
    setCounts((prev) => ({ ...prev, [id]: 0 }));
    try {
      localStorage.removeItem(`dhikr_count_${id}`);
    } catch {}
  }, []);

  const handleResetCategory = useCallback(
    (catId: AdhkarCategoryId) => {
      const cat = ADHKAR_CATEGORIES.find((c) => c.id === catId);
      if (!cat) return;
      setCounts((prev) => {
        const next = { ...prev };
        cat.adhkar.forEach((d) => {
          next[d.id] = 0;
          try {
            localStorage.removeItem(`dhikr_count_${d.id}`);
          } catch {}
        });
        return next;
      });
      toast({ title: `تمت إعادة ضبط عدادات ${cat.label}` });
    },
    [toast]
  );

  const toggleFavorite = useCallback(
    (id: number) => {
      setFavorites((prev) => {
        const exists = prev.includes(id);
        const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
        try {
          localStorage.setItem('waqfah_adhkar_favorites', JSON.stringify(next));
        } catch {}
        toast({
          title: exists ? 'تمت الإزالة من المفضلة' : 'تمت الإضافة إلى المفضلة',
          duration: 1400,
        });
        return next;
      });
    },
    [toast]
  );

  const togglePlayDhikr = useCallback(
    (dhikr: Dhikr) => {
      if (typeof window === 'undefined' || !window.speechSynthesis) {
        toast({ title: 'القراءة الصوتية غير مدعومة في متصفحك' });
        return;
      }
      if (playingDhikrId === dhikr.id) {
        window.speechSynthesis.cancel();
        setPlayingDhikrId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(dhikr.arabic);
      utterance.lang = 'ar-SA';
      const arVoice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith('ar'));
      if (arVoice) utterance.voice = arVoice;
      utterance.onend = () => setPlayingDhikrId(null);
      utterance.onerror = () => setPlayingDhikrId(null);
      setPlayingDhikrId(dhikr.id);
      window.speechSynthesis.speak(utterance);
    },
    [playingDhikrId, toast]
  );

  const allAdhkar = useMemo(
    () => ADHKAR_CATEGORIES.flatMap((c) => c.adhkar),
    []
  );

  const activeCategoryMeta = useMemo(
    () =>
      activeTab === 'favorites'
        ? null
        : ADHKAR_CATEGORIES.find((c) => c.id === activeTab) || ADHKAR_CATEGORIES[0],
    [activeTab]
  );

  const displayedAdhkar = useMemo(() => {
    let list: Dhikr[] = [];
    if (searchQuery.trim().length >= 2) {
      const q = normalizeArabic(searchQuery.trim());
      list = allAdhkar.filter(
        (d) =>
          normalizeArabic(d.arabic).includes(q) ||
          (d.meaning && normalizeArabic(d.meaning).includes(q)) ||
          (d.virtue && normalizeArabic(d.virtue).includes(q))
      );
    } else if (activeTab === 'favorites') {
      list = allAdhkar.filter((d) => favorites.includes(d.id));
    } else {
      list = activeCategoryMeta?.adhkar || [];
    }

    if (hideCompleted) {
      list = list.filter((d) => (counts[d.id] || 0) < d.count);
    }
    return list;
  }, [searchQuery, allAdhkar, activeTab, favorites, activeCategoryMeta, hideCompleted, counts]);

  const categoryProgress = useMemo(() => {
    const targetList =
      activeTab === 'favorites'
        ? allAdhkar.filter((d) => favorites.includes(d.id))
        : activeCategoryMeta?.adhkar || [];
    const total = targetList.length;
    const completed = targetList.filter((d) => (counts[d.id] || 0) >= d.count).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, pct };
  }, [activeTab, allAdhkar, favorites, activeCategoryMeta, counts]);

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-background text-foreground pb-24" dir="rtl">
      <div
        className={cn(
          'container mx-auto max-w-7xl px-3 sm:px-6 pt-5 md:pt-7 space-y-6',
          isReadingMode && 'reading-content'
        )}
      >
        {/* ─── 1. HERO BENTO SPLIT: Spotlight Summary (8) + Smart Digital Tasbih (4) ─── */}
        {!isReadingMode && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Spotlight Card */}
            <div className="lg:col-span-8 bento-spotlight p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="relative z-10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/15 border border-white/15 text-xs font-bold">
                    <Heart className="w-3.5 h-3.5 fill-current" />
                    <span>حصن المسلم اليومي</span>
                  </div>

                  {activeTab !== suggestedCategory && (
                    <button
                      type="button"
                      onClick={() => setActiveTab(suggestedCategory)}
                      className="bento-lime-pill px-3.5 py-1 rounded-full text-xs font-black inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity"
                    >
                      {suggestedCategory === 'morning' ? (
                        <>
                          <Sun className="w-3.5 h-3.5" />
                          <span>انتقل لأذكار الصباح</span>
                        </>
                      ) : (
                        <>
                          <Moon className="w-3.5 h-3.5" />
                          <span>انتقل لأذكار المساء</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div>
                  <h1 className="text-3xl sm:text-4xl md:text-5xl font-black font-headline tracking-tight">
                    الأذكار والتسبيحات
                  </h1>
                  <p className="text-sm sm:text-base opacity-90 mt-2 max-w-2xl leading-relaxed">
                    «أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ» — نظّم وردك اليومي من الأذكار المأثورة مع مسبحة ذكية ومتابعة تلقائية لتقدّمك.
                  </p>
                </div>
              </div>

              {/* Daily & Category Progress Footer inside Spotlight */}
              <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
                  <p className="text-[11px] opacity-80 font-bold">إنجاز القسم الحالي</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-black tabular-nums">
                      {categoryProgress.completed} / {categoryProgress.total}
                    </span>
                    <span className="text-xs font-black bento-lime-pill px-2 py-0.5 rounded-full tabular-nums">
                      {categoryProgress.pct}%
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
                  <p className="text-[11px] opacity-80 font-bold">مجموع تسبيحات اليوم</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-black tabular-nums">{dailyTotal}</span>
                    <span className="text-[11px] opacity-80 font-bold">ذِكر وتكرار</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] opacity-80 font-bold">المفضلة</p>
                    <p className="text-xl font-black tabular-nums mt-0.5">{favorites.length}</p>
                  </div>
                  {activeCategoryMeta && (
                    <button
                      type="button"
                      onClick={() => handleResetCategory(activeCategoryMeta.id)}
                      className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                      title="تصفير أذكار هذا القسم"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>تصفير</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Smart Digital Tasbih Card */}
            <div className="lg:col-span-4">
              <SmartTasbihCard
                soundEnabled={soundEnabled}
                onToggleSound={() => setSoundEnabled((s) => !s)}
                onIncrementTotal={incrementDailyTotal}
              />
            </div>
          </section>
        )}

        {/* ─── 1.5. DAILY SPIRITUAL SANCTUARY (زاد القلب اليومي) ─── */}
        {!isReadingMode && (
          <section id="spiritual" className="bento-card rounded-[28px] p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/70">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bento-pastel-mint border text-[11px] font-black w-fit">
                  <Sparkles className="w-3 h-3" />
                  <span>الوجبة الإيمانية اليومية</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black font-headline text-foreground">
                  زاد القلب <span className="text-primary">اليومي</span>
                </h2>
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
        )}

        {/* ─── 2. TOOLBAR: Search + Font Size + Tashkeel + Hide Completed + Reading Mode ─── */}
        <section className="bento-card p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {!isReadingMode && (
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث في جميع الأذكار أو الفضل..."
                className="w-full h-11 pr-11 pl-10 rounded-full bg-background border border-border text-sm font-medium text-foreground placeholder:text-muted-foreground focus:border-primary outline-none transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {/* Font Size Stepper */}
            <div className="inline-flex items-center gap-1 bg-muted/50 border border-border rounded-full px-2 py-1">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(18, fontSize - 2);
                  setFontSize(next);
                  try {
                    localStorage.setItem('waqfah_adhkar_font_size', String(next));
                  } catch {}
                }}
                className="w-7 h-7 rounded-full hover:bg-background flex items-center justify-center text-foreground"
                title="تصغير الخط"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-black px-1.5 tabular-nums">{fontSize}px</span>
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(40, fontSize + 2);
                  setFontSize(next);
                  try {
                    localStorage.setItem('waqfah_adhkar_font_size', String(next));
                  } catch {}
                }}
                className="w-7 h-7 rounded-full hover:bg-background flex items-center justify-center text-foreground"
                title="تكبير الخط"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Tashkeel Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !hideTashkeel;
                setHideTashkeel(next);
                try {
                  localStorage.setItem('waqfah_adhkar_hide_tashkeel', String(next));
                } catch {}
              }}
              className={cn(
                'h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 transition-all',
                hideTashkeel
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background border-border text-muted-foreground hover:text-foreground'
              )}
            >
              <Type className="w-3.5 h-3.5" />
              <span>{hideTashkeel ? 'بدون تشكيل' : 'إزالة التشكيل'}</span>
            </button>

            {/* Hide Completed Toggle */}
            {!isReadingMode && (
              <button
                type="button"
                onClick={() => setHideCompleted((v) => !v)}
                className={cn(
                  'h-9 px-3.5 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 transition-all',
                  hideCompleted
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background border-border text-muted-foreground hover:text-foreground'
                )}
              >
                {hideCompleted ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{hideCompleted ? 'عرض الكل' : 'إخفاء المكتمل'}</span>
              </button>
            )}

            <ReadingModeToggle />
          </div>
        </section>

        {/* ─── 3. CATEGORY PILL TABS ─── */}
        {!isReadingMode && !searchQuery && (
          <nav
            className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1"
            aria-label="أقسام الأذكار"
          >
            {ADHKAR_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.id];
              const isActive = activeTab === cat.id;
              const catDone = cat.adhkar.every((d) => (counts[d.id] || 0) >= d.count);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveTab(cat.id)}
                  className={cn(
                    'inline-flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs sm:text-sm font-bold whitespace-nowrap transition-all shrink-0',
                    isActive
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                      : 'bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span>{cat.label}</span>
                  {catDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums',
                        isActive
                          ? 'bg-primary-foreground/20 text-primary-foreground'
                          : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {cat.adhkar.length}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setActiveTab('favorites')}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs sm:text-sm font-bold whitespace-nowrap transition-all shrink-0',
                activeTab === 'favorites'
                  ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                  : 'bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40'
              )}
            >
              <Heart className="w-4 h-4" />
              <span>المفضلة</span>
              {favorites.length > 0 && (
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums',
                    activeTab === 'favorites'
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  {favorites.length}
                </span>
              )}
            </button>
          </nav>
        )}

        {/* ─── 4. ACTIVE SECTION HEADER & ADHKAR CARDS ─── */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {activeCategoryMeta && !searchQuery ? (
                <>
                  <div
                    className={cn(
                      'w-10 h-10 rounded-full border flex items-center justify-center shrink-0',
                      activeCategoryMeta.pastel
                    )}
                  >
                    {(() => {
                      const Icon = CATEGORY_ICONS[activeCategoryMeta.id];
                      return <Icon className="w-5 h-5" />;
                    })()}
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-foreground">
                      {activeCategoryMeta.label}
                    </h2>
                    <p className="text-xs text-muted-foreground">{activeCategoryMeta.shortDesc}</p>
                  </div>
                </>
              ) : (
                <div>
                  <h2 className="text-xl font-black text-foreground">
                    {searchQuery ? `نتائج البحث (${displayedAdhkar.length})` : 'أذكاري المفضلة'}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {searchQuery
                      ? 'نتائج مطابقة من جميع أقسام الأذكار'
                      : 'الأذكار التي قمت بحفظها للوصول السريع'}
                  </p>
                </div>
              )}
            </div>

            {categoryProgress.total > 0 && categoryProgress.completed === categoryProgress.total && (
              <span className="bento-lime-pill px-4 py-1.5 rounded-full text-xs font-black">
                ما شاء الله! أتممت هذا القسم كاملاً ✓
              </span>
            )}
          </div>

          {displayedAdhkar.length === 0 ? (
            <div className="bento-card text-center py-20 px-6 space-y-3">
              <div className="w-14 h-14 rounded-full bento-pastel-sky border flex items-center justify-center mx-auto">
                <BookOpen className="w-6 h-6" />
              </div>
              <p className="text-lg font-black text-foreground">
                {searchQuery
                  ? 'لا توجد نتائج تطابق بحثك'
                  : hideCompleted
                  ? 'أتممت جميع أذكار هذا القسم!'
                  : 'لا توجد أذكار في المفضلة بعد'}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {hideCompleted
                  ? 'يمكنك إظهار الأذكار المكتملة أو إعادة ضبط عدادات القسم.'
                  : 'تصفح الأذكار واضغط على أيقونة القلب لحفظها هنا.'}
              </p>
              {hideCompleted && (
                <Button
                  onClick={() => setHideCompleted(false)}
                  variant="outline"
                  className="rounded-full text-xs font-bold"
                >
                  عرض جميع الأذكار
                </Button>
              )}
            </div>
          ) : (
            <div
              className={cn(
                'grid gap-5',
                isReadingMode ? 'grid-cols-1 max-w-3xl mx-auto' : 'grid-cols-1 lg:grid-cols-2'
              )}
            >
              <AnimatePresence mode="popLayout">
                {displayedAdhkar.map((dhikr, index) => (
                  <DhikrCard
                    key={dhikr.id}
                    dhikr={dhikr}
                    index={index}
                    current={counts[dhikr.id] || 0}
                    isFavorite={favorites.includes(dhikr.id)}
                    isPlaying={playingDhikrId === dhikr.id}
                    hideTashkeel={hideTashkeel}
                    fontSize={fontSize}
                    isReadingMode={isReadingMode}
                    onTap={() => handleTapDhikr(dhikr)}
                    onReset={() => handleResetDhikr(dhikr.id)}
                    onToggleFavorite={() => toggleFavorite(dhikr.id)}
                    onTogglePlay={() => togglePlayDhikr(dhikr)}
                    onCopy={() => {
                      navigator.clipboard.writeText(
                        `${dhikr.arabic}${dhikr.source ? `\n(${dhikr.source})` : ''}\n\nمن تطبيق وقفة`
                      );
                      toast({ title: 'تم نسخ الذكر بنجاح' });
                    }}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
