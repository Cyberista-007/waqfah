'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import {
  AlertTriangle,
  EyeOff,
  Angry,
  MessageSquareX,
  Info,
  CalendarDays,
  BookOpen,
  ScrollText,
  Video,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Target,
  Zap,
  Stethoscope,
  ShieldPlus,
  ActivitySquare,
  Network,
  Check,
  Copy,
  NotebookPen,
  Trash2,
  Plus,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { DestructiveSin, MuhlikatProgressItem } from '@/lib/types';
import {
  getSinTheme,
  DEFAULT_CURE_STEPS,
  DEFAULT_TEST_QUESTIONS,
} from '@/app/muhlikat/muhlikat-data';
import { useToast } from '@/hooks/use-toast';

export interface SinJournalNote {
  id: string;
  text: string;
  date: string;
}

export function renderSinIcon(iconName: string, className?: string) {
  const iconClass = cn('w-6 h-6', className);
  if (iconName?.startsWith('http')) {
    return <img src={iconName} alt="" loading="lazy" decoding="async" className={cn(iconClass, 'object-contain')} />;
  }
  switch (iconName) {
    case 'MessageSquareX':
      return <MessageSquareX className={iconClass} />;
    case 'EyeOff':
      return <EyeOff className={iconClass} />;
    case 'Angry':
      return <Angry className={iconClass} />;
    default:
      return <AlertTriangle className={iconClass} />;
  }
}

export function normalizeSinProgress(
  raw: number | MuhlikatProgressItem | undefined | null
): MuhlikatProgressItem | null {
  if (!raw) return null;
  if (typeof raw === 'number') {
    return {
      status: raw >= 2 ? 'completed' : 'focused',
      checkedSteps: [],
    };
  }
  return raw;
}

interface SinDetailDialogProps {
  sin: DestructiveSin | null;
  allSins: DestructiveSin[];
  progress: MuhlikatProgressItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSelectSinId: (id: string) => void;
  onToggleFocus: (id: string) => void;
  onUpdateProgress: (id: string, updates: Partial<MuhlikatProgressItem>) => void;
  onRewardPoints: (amount: number) => void;
  notes: SinJournalNote[];
  onAddNote: (sinId: string, text: string) => void;
  onDeleteNote: (sinId: string, noteId: string) => void;
  isReadingMode?: boolean;
  fontSize?: number;
}

export function SinDetailDialog({
  sin,
  allSins,
  progress,
  isOpen,
  onClose,
  onSelectSinId,
  onToggleFocus,
  onUpdateProgress,
  onRewardPoints,
  notes,
  onAddNote,
  onDeleteNote,
  isReadingMode = false,
  fontSize = 18,
}: SinDetailDialogProps) {
  const [activeTab, setActiveTab] = useState<'info' | 'cure' | 'test' | 'journal'>('info');
  const [testAnswers, setTestAnswers] = useState<Record<number, number>>({});
  const [noteInput, setNoteInput] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    setActiveTab('info');
    setTestAnswers({});
    setNoteInput('');
  }, [sin?.id]);

  if (!sin) return null;

  const theme = getSinTheme(sin.title);
  const isFocused = !!progress;
  const isCompleted = progress?.status === 'completed';
  const checkedSteps = progress?.checkedSteps || [];
  const savedScore = progress?.score;
  const lastTestedAt = progress?.lastTestedAt;

  const cureSteps =
    sin.curePlan && sin.curePlan.length > 0 ? sin.curePlan : DEFAULT_CURE_STEPS;
  const testQuestions =
    sin.testQuestions && sin.testQuestions.length > 0
      ? sin.testQuestions
      : DEFAULT_TEST_QUESTIONS;

  const isTestComplete = savedScore !== undefined;
  const isAllAnswered = Object.keys(testAnswers).length === testQuestions.length;
  const cureProgressPercent =
    cureSteps.length > 0 ? Math.round((checkedSteps.length / cureSteps.length) * 100) : 0;

  const relatedSins =
    sin.relatedSinIds && sin.relatedSinIds.length > 0
      ? allSins.filter((s) => sin.relatedSinIds!.includes(s.id) && s.id !== sin.id)
      : allSins.filter((s) => s.id !== sin.id).slice(0, 3);

  const handleToggleStep = (idx: number) => {
    if (!isFocused) {
      onToggleFocus(sin.id);
    }
    const currentSteps = progress?.checkedSteps || [];
    const newChecked = currentSteps.includes(idx)
      ? currentSteps.filter((i) => i !== idx)
      : [...currentSteps, idx];

    const willBeCompleted = newChecked.length === cureSteps.length && cureSteps.length > 0;
    const isAlreadyCompleted = progress?.status === 'completed';
    const hasBeenAwarded = progress?.pointsAwarded === true;

    let awardedNow = false;
    if (willBeCompleted && !isAlreadyCompleted && !hasBeenAwarded) {
      onRewardPoints(50);
      awardedNow = true;
      toast({
        title: 'تهانينا على إتمام خطة العلاج!',
        description: 'تم منحك +50 نقطة تزكية تقديراً لمجاهدتك.',
      });
    }

    onUpdateProgress(sin.id, {
      status: willBeCompleted ? 'completed' : 'focused',
      checkedSteps: newChecked,
      pointsAwarded: hasBeenAwarded || awardedNow,
    });
  };

  const handleQuizComplete = () => {
    const calculatedScore = Object.values(testAnswers).reduce((sum, v) => sum + v, 0);
    onUpdateProgress(sin.id, {
      status: isCompleted ? 'completed' : 'focused',
      score: calculatedScore,
      lastTestedAt: new Date().toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
    });
  };

  const handleReevaluate = () => {
    setTestAnswers({});
    onUpdateProgress(sin.id, { score: undefined });
  };

  const handleCopySummary = () => {
    const summary = [
      `• المهلكة: ${sin.dialogTitle || sin.title} (${theme.category})`,
      sin.concept ? `التشخيص: ${sin.concept}` : '',
      `العلاج بالضد: ${theme.oppositeVirtue}`,
      'خطوات العلاج:',
      ...cureSteps.map((s, i) => `${i + 1}. ${s}`),
      '— منصة وقفة',
    ]
      .filter(Boolean)
      .join('\n');

    navigator.clipboard.writeText(summary);
    toast({ title: 'تم نسخ بطاقة التشخيص والعلاج' });
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    onAddNote(sin.id, noteInput.trim());
    setNoteInput('');
    toast({ title: 'تم حفظ وقفة المحاسبة بسرية على جهازك' });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          'p-0 border border-border bg-card text-foreground overflow-hidden shadow-2xl transition-all duration-300',
          isReadingMode
            ? 'max-w-4xl w-[96vw] h-[94vh] rounded-[24px]'
            : 'max-w-3xl w-[94vw] max-h-[90vh] rounded-[28px]'
        )}
        dir="rtl"
      >
        <div className="flex flex-col h-full max-h-[90vh]">
          {/* Header */}
          <div className="flex-shrink-0 px-5 sm:px-7 pt-5 pb-4 border-b border-border bg-muted/30">
            <div className="flex items-start justify-between gap-4 pl-8">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={cn(
                    'w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center shrink-0',
                    theme.accentBg,
                    theme.accentBorder,
                    theme.accentText
                  )}
                >
                  {renderSinIcon(sin.icon, 'w-6 h-6 sm:w-7 sm:h-7')}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full border text-[11px] font-bold',
                        theme.badgeClass
                      )}
                    >
                      {theme.category}
                    </span>
                    <span className="text-[11px] font-bold text-muted-foreground">
                      الضد النافع: {theme.oppositeVirtue}
                    </span>
                  </div>
                  <DialogTitle className="text-xl sm:text-2xl font-black font-headline text-foreground truncate">
                    {sin.dialogTitle || sin.title}
                  </DialogTitle>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopySummary}
                  className="rounded-full h-9 px-3 text-xs font-bold gap-1.5"
                  title="نسخ ملخص العلاج"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">نسخ</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onToggleFocus(sin.id)}
                  className={cn(
                    'rounded-full h-9 px-3.5 text-xs font-black gap-1.5 border',
                    isFocused
                      ? isCompleted
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/25'
                      : 'bg-primary text-primary-foreground border-transparent hover:opacity-90'
                  )}
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>
                    {isCompleted
                      ? 'تمت التزكية'
                      : isFocused
                      ? 'تحت العلاج'
                      : 'إضافة لخطتي'}
                  </span>
                </Button>
              </div>
            </div>

            {/* Inner Navigation Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mt-4 pt-1">
              {[
                { id: 'info', label: 'التشخيص والأدلة', icon: Stethoscope },
                {
                  id: 'cure',
                  label: `خطة العلاج (${checkedSteps.length}/${cureSteps.length})`,
                  icon: ShieldPlus,
                },
                { id: 'test', label: 'التقييم الذاتي', icon: ActivitySquare },
                {
                  id: 'journal',
                  label: `ملاحظاتي${notes.length > 0 ? ` (${notes.length})` : ''}`,
                  icon: NotebookPen,
                },
              ].map((tab) => {
                const TabIcon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as typeof activeTab)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all border',
                      active
                        ? 'bento-lime-pill border-transparent shadow-sm'
                        : 'bg-background/80 border-border text-muted-foreground hover:text-foreground hover:bg-muted'
                    )}
                  >
                    <TabIcon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Tab Body */}
          <ScrollArea className="flex-1 min-h-0">
            <div className="p-5 sm:p-7 space-y-5">
              <AnimatePresence mode="wait">
                {activeTab === 'info' && (
                  <motion.div
                    key="info"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="space-y-4"
                  >
                    {sin.concept && (
                      <div className="rounded-2xl bg-muted/40 border border-border p-5">
                        <div className="flex items-center gap-2 text-xs font-black text-muted-foreground mb-2">
                          <Info className="w-4 h-4 text-primary" />
                          <span>حقيقة الداء وتشخيصه</span>
                        </div>
                        <p
                          className="text-foreground font-medium leading-relaxed"
                          style={isReadingMode ? { fontSize: `${fontSize}px` } : undefined}
                        >
                          {sin.concept}
                        </p>
                      </div>
                    )}

                    {sin.quranVerses && sin.quranVerses.length > 0 && (
                      <div className="rounded-2xl p-5 border bento-pastel-amber">
                        <div className="flex items-center gap-2 text-xs font-black text-amber-700 dark:text-amber-400 mb-3">
                          <BookOpen className="w-4 h-4" />
                          <span>من هدي القرآن الكريم</span>
                        </div>
                        <div className="space-y-3">
                          {sin.quranVerses.map((v, i) => (
                            <p
                              key={i}
                              className="text-foreground font-headline text-lg sm:text-xl leading-relaxed border-r-2 border-amber-500/40 pr-4"
                            >
                              &ldquo;{v}&rdquo;
                            </p>
                          ))}
                        </div>
                      </div>
                    )}

                    {sin.hadiths && sin.hadiths.length > 0 && (
                      <div className="rounded-2xl p-5 border bento-pastel-mint">
                        <div className="flex items-center gap-2 text-xs font-black text-emerald-700 dark:text-emerald-400 mb-3">
                          <ScrollText className="w-4 h-4" />
                          <span>من السنة النبوية الشريفة</span>
                        </div>
                        <div className="space-y-3">
                          {sin.hadiths.map((h, i) => (
                            <p
                              key={i}
                              className="text-foreground/90 text-sm sm:text-base leading-relaxed border-r-2 border-emerald-500/40 pr-4"
                            >
                              {h}
                            </p>
                          ))}
                        </div>
                      </div>
                    )}

                    {sin.dailyLifeExamples && sin.dailyLifeExamples.length > 0 && (
                      <div className="rounded-2xl p-5 border bento-pastel-sky">
                        <div className="flex items-center gap-2 text-xs font-black text-sky-700 dark:text-sky-400 mb-3">
                          <Zap className="w-4 h-4" />
                          <span>صور من واقعنا اليومي</span>
                        </div>
                        <ul className="space-y-2 list-disc list-inside text-sm sm:text-base text-foreground/85 leading-relaxed">
                          {sin.dailyLifeExamples.map((ex, i) => (
                            <li key={i}>{ex}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {relatedSins.length > 0 && (
                      <div className="rounded-2xl bg-muted/30 border border-border p-5">
                        <div className="flex items-center gap-2 text-xs font-black text-muted-foreground mb-3">
                          <Network className="w-4 h-4" />
                          <span>مهلكات مرتبطة احذر تسللها</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {relatedSins.map((rel) => (
                            <button
                              key={rel.id}
                              type="button"
                              onClick={() => onSelectSinId(rel.id)}
                              className="px-3.5 py-2 rounded-full bg-background border border-border text-xs font-bold text-foreground hover:border-primary/50 hover:bg-muted transition-colors inline-flex items-center gap-1.5"
                            >
                              <span>{rel.title}</span>
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}

                {activeTab === 'cure' && (
                  <motion.div
                    key="cure"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="space-y-4"
                  >
                    <div className={cn('p-5 rounded-2xl border space-y-3', theme.pastelClass)}>
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h3 className={cn('text-base sm:text-lg font-black', theme.accentText)}>
                            البروتوكول العلاجي العملي
                          </h3>
                          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                            العلاج بالضد: قابل هذا الداء بـ{' '}
                            <strong className="text-foreground">{theme.oppositeVirtue}</strong>
                          </p>
                        </div>
                        <span className="text-lg font-black tabular-nums text-foreground">
                          {cureProgressPercent}%
                        </span>
                      </div>

                      <div className="h-2 w-full bg-background/70 rounded-full overflow-hidden border border-border/40">
                        <motion.div
                          className="h-full bg-emerald-500 rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${cureProgressPercent}%` }}
                          transition={{ duration: 0.4 }}
                        />
                      </div>
                    </div>

                    {!isFocused && (
                      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-300">
                          <Target className="w-4 h-4 shrink-0" />
                          <span>عند الضغط على أي خطوة سيتم إضافة هذا الداء لخطتك تلقائياً.</span>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => onToggleFocus(sin.id)}
                          className="rounded-full text-xs font-black h-8 px-4 bento-lime-pill border-0"
                        >
                          تفعيل خطة العلاج الآن
                        </Button>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {cureSteps.map((step, idx) => {
                        const isChecked = checkedSteps.includes(idx);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleToggleStep(idx)}
                            className={cn(
                              'w-full text-right p-4 rounded-2xl border transition-all flex items-start gap-3.5',
                              isChecked
                                ? 'bg-emerald-500/10 border-emerald-500/30'
                                : 'bg-muted/30 border-border hover:bg-muted/60'
                            )}
                          >
                            <span
                              className={cn(
                                'w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-colors',
                                isChecked
                                  ? 'bg-emerald-500 border-emerald-500 text-white'
                                  : 'bg-background border-border text-transparent'
                              )}
                            >
                              <Check className="w-4 h-4" strokeWidth={3} />
                            </span>
                            <span
                              className={cn(
                                'text-sm sm:text-base font-medium leading-relaxed flex-1',
                                isChecked
                                  ? 'text-foreground line-through decoration-emerald-500/50'
                                  : 'text-foreground'
                              )}
                            >
                              {step}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {isCompleted && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2"
                      >
                        <Sparkles className="w-7 h-7 text-emerald-500 mx-auto" />
                        <h4 className="text-base sm:text-lg font-black text-emerald-700 dark:text-emerald-400">
                          أتممت خطوات العلاج بفضل الله
                        </h4>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                          تم احتساب +50 نقطة تزكية — استمر على المراقبة حتى لا يعود الأثر.
                        </p>
                      </motion.div>
                    )}
                  </motion.div>
                )}

                {activeTab === 'test' && (
                  <motion.div
                    key="test"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="space-y-4"
                  >
                    {!isTestComplete ? (
                      <>
                        <div className="p-5 rounded-2xl bg-muted/40 border border-border text-center space-y-1.5">
                          <ActivitySquare className={cn('w-8 h-8 mx-auto', theme.accentText)} />
                          <h3 className="text-lg font-black text-foreground">
                            مقياس خطورة الداء في القلب
                          </h3>
                          <p className="text-xs sm:text-sm text-muted-foreground">
                            أجب بصدق وشفافية بينك وبين الله لتحديد مستوى احتياجك للعلاج.
                          </p>
                        </div>

                        <div className="space-y-3">
                          {testQuestions.map((q, idx) => (
                            <div
                              key={idx}
                              className="p-4 sm:p-5 rounded-2xl bg-muted/25 border border-border space-y-3"
                            >
                              <p className="font-bold text-sm sm:text-base text-foreground leading-relaxed">
                                {idx + 1}. {q}
                              </p>
                              <div className="grid grid-cols-3 gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTestAnswers((prev) => ({ ...prev, [idx]: 3 }))
                                  }
                                  className={cn(
                                    'py-2.5 px-2 rounded-xl border text-xs font-bold transition-colors',
                                    testAnswers[idx] === 3
                                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-400'
                                      : 'bg-background border-border text-muted-foreground hover:text-foreground'
                                  )}
                                >
                                  دائماً (حرج)
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTestAnswers((prev) => ({ ...prev, [idx]: 2 }))
                                  }
                                  className={cn(
                                    'py-2.5 px-2 rounded-xl border text-xs font-bold transition-colors',
                                    testAnswers[idx] === 2
                                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-400'
                                      : 'bg-background border-border text-muted-foreground hover:text-foreground'
                                  )}
                                >
                                  أحياناً (متوسط)
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTestAnswers((prev) => ({ ...prev, [idx]: 0 }))
                                  }
                                  className={cn(
                                    'py-2.5 px-2 rounded-xl border text-xs font-bold transition-colors',
                                    testAnswers[idx] === 0
                                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                      : 'bg-background border-border text-muted-foreground hover:text-foreground'
                                  )}
                                >
                                  نادراً (سليم)
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        {isAllAnswered && (
                          <Button
                            onClick={handleQuizComplete}
                            className="w-full h-12 rounded-2xl bento-lime-pill border-0 font-black text-sm sm:text-base"
                          >
                            حفظ النتيجة وتحديث التشخيص
                          </Button>
                        )}
                      </>
                    ) : (
                      <div className="text-center py-6 px-4 space-y-4">
                        <div
                          className={cn(
                            'w-20 h-20 rounded-full mx-auto flex items-center justify-center border-4 font-black text-3xl',
                            savedScore > 5
                              ? 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-400'
                              : savedScore > 2
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400'
                              : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                          )}
                        >
                          {savedScore}
                        </div>
                        <div>
                          <h3 className="text-2xl font-black text-foreground">
                            {savedScore > 5
                              ? 'مستوى حرج يحتاج مجاهدة عاجلة'
                              : savedScore > 2
                              ? 'مستوى تحذيري ينبغي تداركه'
                              : 'قلب مطمئن بفضل الله'}
                          </h3>
                          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                            {savedScore > 5
                              ? 'سارع بتطبيق خطة العلاج العملية واستعن بالله وكثرة الاستغفار.'
                              : savedScore > 2
                              ? 'بدايات الآفة سهلة التدارك، التزم بالوقاية ولا تتهاون.'
                              : 'ثبّتك الله، استمر في المراقبة والأوراد اليومية.'}
                          </p>
                          {lastTestedAt && (
                            <p className="text-xs text-muted-foreground flex items-center justify-center gap-1.5 mt-3 font-bold">
                              <CalendarDays className="w-3.5 h-3.5" /> آخر تقييم: {lastTestedAt}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap justify-center gap-2 pt-2">
                          <Button
                            onClick={() => setActiveTab('cure')}
                            className="rounded-full px-6 font-black text-sm bento-lime-pill border-0 gap-1.5"
                          >
                            <span>{isCompleted ? 'مراجعة خطة العلاج' : 'الانتقال لخطة العلاج'}</span>
                            <ArrowRight className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="outline"
                            onClick={handleReevaluate}
                            className="rounded-full px-5 font-bold text-sm"
                          >
                            إعادة التقييم
                          </Button>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}

                {activeTab === 'journal' && (
                  <motion.div
                    key="journal"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="space-y-4"
                  >
                    <div className="p-4 rounded-2xl bg-muted/40 border border-border">
                      <p className="text-xs sm:text-sm font-bold text-foreground mb-1">
                        دفتر المحاسبة السري (محفوظ على جهازك فقط)
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        دوّن المواقف التي استثارت هذا الداء أو العهود التي قطعتها مع الله لتعالج السبب الجذري لا العرض فقط.
                      </p>
                    </div>

                    <form onSubmit={handleSaveNote} className="space-y-2.5">
                      <textarea
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="مثال: شعرت ببادرة هذا الداء عندما... والبديل العملي الذي سأفعله هو..."
                        className="w-full min-h-[96px] rounded-2xl bg-background border border-border p-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                      />
                      <Button
                        type="submit"
                        disabled={!noteInput.trim()}
                        className="rounded-full px-5 h-9 text-xs font-black bento-lime-pill border-0 gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>حفظ وقفة محاسبة</span>
                      </Button>
                    </form>

                    {notes.length === 0 ? (
                      <div className="text-center py-8 text-xs text-muted-foreground border border-dashed border-border rounded-2xl">
                        لا توجد تدوينات مسجلة لهذا الداء بعد. ابدأ بكتابة أول ملاحظة لتشخيص مواطن الضعف.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {notes.map((n) => (
                          <div
                            key={n.id}
                            className="p-4 rounded-2xl bg-background border border-border flex items-start justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <p className="text-sm text-foreground leading-relaxed">{n.text}</p>
                              <p className="text-[11px] text-muted-foreground font-bold">
                                {n.date}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteNote(sin.id, n.id)}
                              className="text-muted-foreground hover:text-destructive p-1.5 rounded-lg transition-colors"
                              title="حذف الملاحظة"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </ScrollArea>

          {/* Sticky Footer Video CTA (when available & not in reading mode) */}
          {sin.linkedVideoId && !isReadingMode && (
            <div className="flex-shrink-0 px-5 sm:px-7 py-4 border-t border-border bg-muted/20">
              <Button
                asChild
                className="w-full h-11 rounded-full bento-lime-pill border-0 font-black text-sm gap-2"
              >
                <Link href={`/lectures/${sin.linkedVideoId}`}>
                  <Video className="w-4 h-4" />
                  <span>مشاهدة الدرس التطبيقي المرتبط</span>
                </Link>
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
