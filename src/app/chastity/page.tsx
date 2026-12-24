'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Shield,
  Flame,
  EyeOff,
  Eye,
  Zap,
  ShieldAlert,
  Award,
  Video,
  HelpCircle,
  Heart,
  Check,
  Plus,
  AlertCircle,
  ChevronDown,
  BookOpen,
  Clock,
  Activity,
  Compass,
  Brain,
  Sparkles,
  Volume2,
  VolumeX,
  Calculator,
  FileJson,
  Download,
  Upload,
  CheckCircle2,
  Lock,
  Play,
  FileText,
  BarChart3,
  BookOpenCheck,
  X,
  ArrowLeft,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSync } from '@/hooks/useSync';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  CHASTITY_FAQS,
  COPING_PRESETS,
  DAILY_HABITS,
  DEFAULT_CHASTITY_DATA,
  EDUCATIONAL_VIDEOS,
  NEURO_REGIONS,
  QUIZ_QUESTIONS,
  RECOVERY_MILESTONES,
  SPIRITUAL_ANCHOR_PRESETS,
  TRIGGER_PRESETS,
  type ChastityData,
  type JournalEntry,
  type PreventionPlan,
  type RelapseLog,
  type ResistedUrgeLog,
} from './chastity-data';
import { UrgeEmergencyModal } from './urge-emergency-modal';

type MainTab = 'dashboard' | 'challenge' | 'prevention' | 'quiz' | 'videos' | 'academy';

function getRecoveryLevel(days: number) {
  if (days < 3)
    return {
      title: 'المستيقظ',
      desc: 'مرحلة اليقظة ومواجهة أعراض الانسحاب الأولية.',
      icon: AlertCircle,
      pastel: 'bento-pastel-peach',
    };
  if (days < 7)
    return {
      title: 'المجاهد',
      desc: 'كسر الدورة الأولى للإدمان وبناء الصبر.',
      icon: Zap,
      pastel: 'bento-pastel-amber',
    };
  if (days < 14)
    return {
      title: 'المبصر',
      desc: 'تلاشي الضباب العقلي وعودة النشاط الطبيعي.',
      icon: EyeOff,
      pastel: 'bento-pastel-sky',
    };
  if (days < 30)
    return {
      title: 'الثابت',
      desc: 'ثبات العزيمة وبدء إعادة تهيئة مستقبلات الدوبامين.',
      icon: Shield,
      pastel: 'bento-pastel-lavender',
    };
  if (days < 60)
    return {
      title: 'العفيف',
      desc: 'عفة النفس وصفاء القلب والبصر.',
      icon: Sparkles,
      pastel: 'bento-pastel-mint',
    };
  if (days < 90)
    return {
      title: 'الحر',
      desc: 'تذوق طعم الحرية الحقيقية والاتزان النفسي.',
      icon: Flame,
      pastel: 'bento-pastel-mint',
    };
  return {
    title: 'القدوة العفيف',
    desc: 'بلوغ 90 يوماً من التعافي وإعادة برمجة الدماغ.',
    icon: Award,
    pastel: 'bento-pastel-amber',
  };
}

export default function ChastityPage() {
  const { state: globalState, updateState: syncUpdate } = useSync();
  const { toast } = useToast();

  const [isClient, setIsClient] = useState(false);
  const [privacyScreen, setPrivacyScreen] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>('dashboard');

  const [chastityData, setChastityData] = useState<ChastityData>(DEFAULT_CHASTITY_DATA);
  const [timeElapsed, setTimeElapsed] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  // Modals
  const [showUrgeModal, setShowUrgeModal] = useState(false);
  const [showStartModal, setShowStartModal] = useState(false);
  const [showRelapseModal, setShowRelapseModal] = useState(false);
  const [showResistModal, setShowResistModal] = useState(false);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

  // Forms
  const [customStartDate, setCustomStartDate] = useState('');
  const [resistMood, setResistMood] = useState('طبيعي');
  const [resistTrigger, setResistTrigger] = useState('الملل والفراغ');
  const [resistIntensity, setResistIntensity] = useState(6);
  const [relapseMood, setRelapseMood] = useState('ملل وفراغ');
  const [relapseTrigger, setRelapseTrigger] = useState('الهاتف بمفردي في السرير');
  const [relapseNotes, setRelapseNotes] = useState('');

  // Prevention & Journal state
  const [planTriggers, setPlanTriggers] = useState<string[]>([]);
  const [planCopings, setPlanCopings] = useState<string[]>([]);
  const [planAnchors, setPlanAnchors] = useState<string[]>([]);
  const [planContacts, setPlanContacts] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState({ trigger: '', coping: '', anchor: '', contact: '' });
  const [journalUrge, setJournalUrge] = useState(3);
  const [journalMood, setJournalMood] = useState('هادئ');
  const [journalReflection, setJournalReflection] = useState('');
  const [analyzerSubTab, setAnalyzerSubTab] = useState<'journals' | 'resisted' | 'relapses'>('journals');

  // Quiz state
  const [quizStep, setQuizStep] = useState<number>(-1);
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);

  // Videos filter
  const [videoCategory, setVideoCategory] = useState<'all' | 'medical' | 'psych' | 'spiritual'>('all');

  // Academy state
  const [selectedNeuroPart, setSelectedNeuroPart] = useState<'pfc' | 'dopamine' | 'amygdala' | 'pathways'>('pfc');
  const [simDopamine, setSimDopamine] = useState(100);
  const [simReceptors, setSimReceptors] = useState(100);
  const [simStatus, setSimStatus] = useState('الدماغ في حالة اتزان فطري طبيعي.');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Ambient synthesizer
  const [ambientPlaying, setAmbientPlaying] = useState<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioNode | null>(null);

  const saveChastityData = (newData: ChastityData) => {
    setChastityData(newData);
    try {
      localStorage.setItem('waqfah_chastity_data', JSON.stringify(newData));
    } catch {}
  };

  // Load saved data
  useEffect(() => {
    setIsClient(true);
    try {
      const saved = localStorage.getItem('waqfah_chastity_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        const merged: ChastityData = {
          ...DEFAULT_CHASTITY_DATA,
          ...parsed,
          habitChecklist: { ...DEFAULT_CHASTITY_DATA.habitChecklist, ...(parsed.habitChecklist || {}) },
          relapsesLog: Array.isArray(parsed.relapsesLog) ? parsed.relapsesLog : [],
          watchedVideos: Array.isArray(parsed.watchedVideos) ? parsed.watchedVideos : [],
          completedDays: Array.isArray(parsed.completedDays) ? parsed.completedDays : [],
          journalLogs: Array.isArray(parsed.journalLogs) ? parsed.journalLogs : [],
          resistedUrgesLog: Array.isArray(parsed.resistedUrgesLog) ? parsed.resistedUrgesLog : [],
          quizHistory: Array.isArray(parsed.quizHistory)
            ? parsed.quizHistory
            : parsed.quizResult
            ? [parsed.quizResult]
            : [],
        };
        setChastityData(merged);
        if (merged.preventionPlan) {
          setPlanTriggers(merged.preventionPlan.riskTriggers || []);
          setPlanCopings(merged.preventionPlan.copingStrategies || []);
          setPlanAnchors(merged.preventionPlan.spiritualAnchors || []);
          setPlanContacts(merged.preventionPlan.safeContacts || []);
        }
      }
    } catch (e) {
      console.error('Failed to parse chastity data', e);
    }

    return () => {
      try {
        sourceNodeRef.current?.disconnect();
        audioCtxRef.current?.close();
      } catch {}
    };
  }, []);

  // Daily gaze & habit reset
  useEffect(() => {
    if (!isClient) return;
    const todayStr = new Date().toLocaleDateString('en-US');
    if (chastityData.lastGazeResetDate !== todayStr || chastityData.lastHabitResetDate !== todayStr) {
      saveChastityData({
        ...chastityData,
        gazeLowerings: chastityData.lastGazeResetDate !== todayStr ? 0 : chastityData.gazeLowerings,
        lastGazeResetDate: todayStr,
        habitChecklist:
          chastityData.lastHabitResetDate !== todayStr
            ? { ...DEFAULT_CHASTITY_DATA.habitChecklist }
            : chastityData.habitChecklist,
        lastHabitResetDate: todayStr,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClient]);

  // Live timer
  useEffect(() => {
    if (!chastityData.startDate) return;
    const updateTimer = () => {
      const start = new Date(chastityData.startDate!).getTime();
      const diff = Date.now() - start;
      if (diff <= 0) {
        setTimeElapsed({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }
      const totalSeconds = Math.floor(diff / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      setTimeElapsed({ days, hours, minutes, seconds });
    };
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [chastityData.startDate]);

  // Sync completed days & best streak cleanly
  useEffect(() => {
    if (!chastityData.startDate || timeElapsed.days <= 0) return;
    const autoDays = Array.from({ length: Math.min(timeElapsed.days, 90) }, (_, i) => i + 1);
    const needsDaysUpdate = autoDays.some((d) => !chastityData.completedDays.includes(d));
    const needsStreakUpdate = timeElapsed.days > chastityData.bestStreak;
    if (needsDaysUpdate || needsStreakUpdate) {
      saveChastityData({
        ...chastityData,
        completedDays: needsDaysUpdate
          ? Array.from(new Set([...chastityData.completedDays, ...autoDays]))
          : chastityData.completedDays,
        bestStreak: Math.max(chastityData.bestStreak, timeElapsed.days),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeElapsed.days, chastityData.startDate]);

  const awardPoints = (amount: number, reason: string) => {
    if (globalState) {
      syncUpdate({ points: (globalState.points || 0) + amount });
      toast({ title: `+${amount} نقطة تزكية`, description: reason });
      confetti({ particleCount: 35, spread: 50, origin: { y: 0.8 } });
    }
  };

  const handleStartTracker = (dateString?: string) => {
    saveChastityData({
      ...chastityData,
      startDate: dateString || new Date().toISOString(),
      habitChecklist: { ...DEFAULT_CHASTITY_DATA.habitChecklist },
    });
    setShowStartModal(false);
    toast({ title: 'انطلق مسار التعافي', description: 'استعن بالله ولا تعجز.' });
    awardPoints(25, 'بدء مسار درع العفة');
  };

  const handleLogResistUrge = (custom?: { mood: string; trigger: string; intensity: number }) => {
    const newUrge: ResistedUrgeLog = {
      date: new Date().toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      mood: custom?.mood || resistMood,
      trigger: custom?.trigger || resistTrigger,
      intensity: custom?.intensity ?? resistIntensity,
    };
    saveChastityData({
      ...chastityData,
      resistedUrgesLog: [newUrge, ...chastityData.resistedUrgesLog],
    });
    setShowResistModal(false);
    setShowUrgeModal(false);
    awardPoints(15, 'مقاومة رغبة بنجاح');
  };

  const handleLogRelapse = () => {
    if (!chastityData.startDate) return;
    const item: RelapseLog = {
      date: new Date().toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      mood: relapseMood,
      trigger: relapseTrigger,
      notes: relapseNotes,
      hour: new Date().getHours(),
    };
    saveChastityData({
      ...chastityData,
      startDate: new Date().toISOString(),
      relapsesLog: [item, ...chastityData.relapsesLog],
      completedDays: [],
    });
    setShowRelapseModal(false);
    setRelapseNotes('');
    toast({
      title: 'كبوة لا تعني النهاية',
      description: 'توضأ وصلِّ ركعتين وابدأ من جديد بعزيمة أقوى.',
      variant: 'destructive',
    });
  };

  const handleIncrementGaze = () => {
    const next = chastityData.gazeLowerings + 1;
    saveChastityData({ ...chastityData, gazeLowerings: next });
    if (next === 5) awardPoints(20, 'إتمام 5 مرات غض بصر اليوم');
  };

  const handleToggleHabit = (key: string) => {
    const nextVal = !chastityData.habitChecklist[key];
    saveChastityData({
      ...chastityData,
      habitChecklist: { ...chastityData.habitChecklist, [key]: nextVal },
    });
    if (nextVal) awardPoints(5, 'إتمام عادة وقائية');
  };

  const handleToggleVideoWatch = (id: string) => {
    const watched = chastityData.watchedVideos.includes(id);
    const nextWatched = watched
      ? chastityData.watchedVideos.filter((v) => v !== id)
      : [...chastityData.watchedVideos, id];
    saveChastityData({ ...chastityData, watchedVideos: nextWatched });
    if (!watched) awardPoints(10, 'مشاهدة مادة توعوية');
  };

  const handleSavePreventionPlan = () => {
    if (planTriggers.length === 0 || planCopings.length === 0) {
      toast({
        title: 'أكمل الخطة أولاً',
        description: 'اختر محفزاً واحداً واستراتيجية تعامل واحدة على الأقل.',
        variant: 'destructive',
      });
      return;
    }
    const plan: PreventionPlan = {
      riskTriggers: planTriggers,
      copingStrategies: planCopings,
      spiritualAnchors: planAnchors,
      safeContacts: planContacts,
    };
    saveChastityData({ ...chastityData, preventionPlan: plan });
    awardPoints(40, 'حفظ خطة الوقاية الشخصية');
  };

  const handleJournalSubmit = () => {
    if (!journalReflection.trim()) {
      toast({ title: 'اكتب بضع كلمات للتفريغ', variant: 'destructive' });
      return;
    }
    const entry: JournalEntry = {
      date: new Date().toLocaleDateString('ar-EG'),
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      urgeLevel: journalUrge,
      mood: journalMood,
      reflection: journalReflection,
    };
    saveChastityData({
      ...chastityData,
      journalLogs: [entry, ...chastityData.journalLogs],
      lastJournalDate: entry.date,
    });
    setJournalReflection('');
    awardPoints(15, 'تدوين مذكرة الوعي اليومية');
  };

  const handleQuizAnswer = (optIdx: number) => {
    const nextAnswers = [...quizAnswers, optIdx];
    setQuizAnswers(nextAnswers);
    if (quizStep < QUIZ_QUESTIONS.length - 1) {
      setQuizStep(quizStep + 1);
    } else {
      const score = nextAnswers.reduce((s, c) => s + c, 0);
      let level = 'سليم أو تعرّض خفيف جداً';
      if (score > 25) level = 'تعلّق حرج يتطلب خطة تعافٍ صارمة';
      else if (score > 15) level = 'تعلّق شديد يتطلب التزاماً يومياً';
      else if (score > 5) level = 'تعلّق متوسط في مرحلة الخطر';

      const result = {
        score,
        level,
        date: new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }),
      };
      saveChastityData({
        ...chastityData,
        quizResult: result,
        quizHistory: [result, ...(chastityData.quizHistory || [])],
      });
      setQuizStep(QUIZ_QUESTIONS.length);
      awardPoints(35, 'إتمام مقياس التعافي الذاتي');
    }
  };

  const handleExportData = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(chastityData, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `waqfah_chastity_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    toast({ title: 'تم تصدير النسخة الاحتياطية بنجاح' });
  };

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid');
        saveChastityData({ ...DEFAULT_CHASTITY_DATA, ...parsed });
        toast({ title: 'تم استيراد بياناتك بنجاح' });
      } catch {
        toast({ title: 'ملف غير صالح', variant: 'destructive' });
      }
    };
    reader.readAsText(file, 'UTF-8');
  };

  // Offline Web Audio Ambient Player
  const stopAmbient = () => {
    try {
      sourceNodeRef.current?.disconnect();
      audioCtxRef.current?.close();
    } catch {}
    sourceNodeRef.current = null;
    audioCtxRef.current = null;
    setAmbientPlaying(null);
  };

  const startAmbient = (type: string) => {
    stopAmbient();
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const bufferSize = 6 * ctx.sampleRate;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const out = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        out[i] = type === 'rain' ? white * 0.08 : lastOut * 2.6;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = type === 'ocean' ? 0.3 : 0.45;
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start();
      sourceNodeRef.current = source;
      setAmbientPlaying(type);
      toast({ title: 'تم تشغيل الصوت المهدئ' });
    } catch {
      toast({ title: 'تعذر تشغيل الصوت في المتصفح', variant: 'destructive' });
    }
  };

  const currentLevel = getRecoveryLevel(timeElapsed.days);
  const dopaminePercentage = useMemo(() => {
    if (timeElapsed.days <= 0) return 40;
    if (timeElapsed.days >= 90) return 100;
    return Math.min(100, Math.round(40 + (timeElapsed.days / 90) * 60));
  }, [timeElapsed.days]);

  const calculatorYield = useMemo(() => {
    const hrsWeek = chastityData.wastedHoursPerWeek || 7;
    const hoursSaved = Math.round(timeElapsed.days * (hrsWeek / 7));
    const yearlyWastedHours = hrsWeek * 52;
    return {
      hoursSaved,
      yearlyWastedHours,
      yearlyWastedDays: Math.round(yearlyWastedHours / 24),
      booksRead: Math.round(yearlyWastedHours / 6),
      coursesFinished: Math.round(yearlyWastedHours / 15),
    };
  }, [chastityData.wastedHoursPerWeek, timeElapsed.days]);

  const achievements = useMemo(
    () => [
      { id: 'start', title: 'عقد العزم', desc: 'بدء عداد التعافي.', unlocked: !!chastityData.startDate, icon: Flame, pastel: 'bento-pastel-amber' },
      { id: 'gaze', title: 'حارس البصر', desc: '5 مرات غض بصر في يوم.', unlocked: chastityData.gazeLowerings >= 5, icon: EyeOff, pastel: 'bento-pastel-mint' },
      { id: 'week', title: 'الأسبوع الأول', desc: '7 أيام من الصمود.', unlocked: chastityData.bestStreak >= 7, icon: Shield, pastel: 'bento-pastel-sky' },
      { id: 'month', title: 'درع الشهر', desc: '30 يوماً من العفة.', unlocked: chastityData.bestStreak >= 30, icon: Award, pastel: 'bento-pastel-lavender' },
      { id: 'quiz', title: 'وعي الذات', desc: 'إتمام مقياس التعافي.', unlocked: !!chastityData.quizResult, icon: Brain, pastel: 'bento-pastel-peach' },
      { id: 'plan', title: 'درع الوقاية', desc: 'بناء خطة الطوارئ.', unlocked: !!chastityData.preventionPlan, icon: BookOpenCheck, pastel: 'bento-pastel-amber' },
      { id: 'videos', title: 'الوعي المعرفي', desc: 'مشاهدة كل الدروس.', unlocked: chastityData.watchedVideos.length >= 8, icon: Video, pastel: 'bento-pastel-sky' },
      { id: 'ninety', title: 'بطل التسعين', desc: 'إتمام 90 يوماً.', unlocked: chastityData.bestStreak >= 90, icon: Sparkles, pastel: 'bento-pastel-mint' },
    ],
    [chastityData]
  );

  const triggerStats = useMemo(() => {
    const total = chastityData.relapsesLog.length;
    const totalResisted = chastityData.resistedUrgesLog.length;
    const victoryRatio =
      totalResisted + total > 0 ? Math.round((totalResisted / (totalResisted + total)) * 100) : 100;

    const triggerCounts: Record<string, number> = {};
    chastityData.relapsesLog.forEach((l) => {
      triggerCounts[l.trigger] = (triggerCounts[l.trigger] || 0) + 1;
    });
    const triggers = Object.entries(triggerCounts)
      .map(([name, count]) => ({ name, count, pct: total > 0 ? Math.round((count / total) * 100) : 0 }))
      .sort((a, b) => b.count - a.count);

    const lateNightCount = chastityData.relapsesLog.filter(
      (l) => l.hour !== undefined && (l.hour >= 22 || l.hour <= 4)
    ).length;

    return {
      total,
      totalResisted,
      victoryRatio,
      triggers,
      hasNightRisk: total > 0 && lateNightCount >= Math.ceil(total / 2),
    };
  }, [chastityData.relapsesLog, chastityData.resistedUrgesLog]);

  const showRescueCard = chastityData.relapsesLog.length > 0 && !!chastityData.startDate && timeElapsed.days < 3;
  const filteredVideos = EDUCATIONAL_VIDEOS.filter(
    (v) => videoCategory === 'all' || v.category === videoCategory
  );

  const tabs: { id: MainTab; label: string; icon: React.ElementType }[] = [
    { id: 'dashboard', label: 'لوحة التعافي', icon: Shield },
    { id: 'challenge', label: 'تحدي 90 يوماً', icon: Flame },
    { id: 'prevention', label: 'الوقاية والمذكرات', icon: FileText },
    { id: 'quiz', label: 'مقياس التعافي', icon: BarChart3 },
    { id: 'videos', label: 'المكتبة المرئية', icon: Video },
    { id: 'academy', label: 'الأكاديمية والأسئلة', icon: HelpCircle },
  ];

  if (!isClient) return null;

  // Quick Privacy / Disguise Screen
  if (privacyScreen) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
        <div className="bento-card max-w-lg w-full p-8 text-center space-y-6">
          <div className="w-14 h-14 rounded-full bento-pastel-mint border flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <span className="text-xs font-bold text-primary">أذكار المسلم اليومية</span>
            <h1 className="text-2xl font-black text-foreground">وضع القراءة الهادئة</h1>
            <p className="font-quran text-xl text-foreground/90 leading-loose pt-3">
              «سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ»
            </p>
          </div>
          <Button
            onClick={() => setPrivacyScreen(false)}
            variant="outline"
            className="rounded-full text-xs font-bold gap-2"
          >
            <Eye className="w-4 h-4" />
            <span>العودة إلى لوحة المتابعة</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground pb-24" dir="rtl">
      <div className="container mx-auto max-w-7xl px-3 sm:px-6 pt-5 md:pt-7 space-y-6">
        {/* ─── 1. HERO BENTO SPLIT: Recovery Spotlight (8) + Emergency & Gaze Shield (4) ─── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Spotlight Recovery Card */}
          <div className="lg:col-span-8 bento-spotlight p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/15 border border-white/15 text-xs font-bold">
                <Lock className="w-3.5 h-3.5" />
                <span>درع العفة • خصوصية ١٠٠٪ على جهازك</span>
              </div>

              <div className="flex items-center gap-2">
                {chastityData.startDate && (
                  <span className="px-3.5 py-1 rounded-full bg-white/15 text-xs font-black">
                    المستوى: {currentLevel.title}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setPrivacyScreen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-bold transition-colors"
                  title="إخفاء الشاشة مؤقتاً للخصوصية"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>تمويه سريع</span>
                </button>
              </div>
            </div>

            {!chastityData.startDate ? (
              <div className="relative z-10 space-y-4 py-2">
                <h1 className="text-3xl sm:text-4xl font-black font-headline">
                  بوابة التعافي والتحرر
                </h1>
                <p className="text-sm sm:text-base opacity-90 max-w-2xl leading-relaxed">
                  رحلة عملية وعلمية للتحرر من المثيرات الرقمية وبناء حياة متزنة. كل سجلاتك محفوظة محلياً بسرية تامة.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <Button
                    onClick={() => handleStartTracker()}
                    className="h-11 px-6 rounded-full bento-lime-pill font-black text-sm border-0 hover:opacity-95"
                  >
                    ابدأ العداد من هذه اللحظة
                  </Button>
                  <Button
                    onClick={() => setShowStartModal(true)}
                    variant="ghost"
                    className="h-11 px-5 rounded-full bg-white/15 hover:bg-white/25 text-current border border-white/20 text-sm font-bold"
                  >
                    تحديد وقت انطلاق سابق
                  </Button>
                </div>
              </div>
            ) : (
              <div className="relative z-10 space-y-5">
                <div className="grid grid-cols-4 gap-2.5 sm:gap-4 max-w-xl">
                  {[
                    { value: timeElapsed.days, label: 'أيام' },
                    { value: timeElapsed.hours, label: 'ساعات' },
                    { value: timeElapsed.minutes, label: 'دقائق' },
                    { value: timeElapsed.seconds, label: 'ثوانٍ' },
                  ].map((unit, idx) => (
                    <div
                      key={idx}
                      className="p-3 sm:p-4 rounded-2xl bg-white/12 border border-white/15 text-center backdrop-blur-md"
                    >
                      <span className="text-2xl sm:text-4xl font-black tabular-nums block leading-none">
                        {String(unit.value).padStart(2, '0')}
                      </span>
                      <span className="text-[11px] opacity-80 font-bold block mt-1.5">
                        {unit.label}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      onClick={() => setShowResistModal(true)}
                      className="h-10 px-5 rounded-full bento-lime-pill font-black text-xs gap-1.5 border-0 hover:opacity-95"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>قاومت رغبة بنجاح</span>
                    </Button>
                    <Button
                      onClick={() => {
                        navigator.clipboard.writeText(
                          `بفضل الله أكملت ${timeElapsed.days} يوماً و${timeElapsed.hours} ساعة في مسار العفة على منصة وقفة.`
                        );
                        toast({ title: 'تم نسخ إنجازك بسرية' });
                      }}
                      variant="ghost"
                      className="h-10 px-4 rounded-full bg-white/15 hover:bg-white/25 text-current text-xs font-bold gap-1.5"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>مشاركة التقدم</span>
                    </Button>
                    <Button
                      onClick={() => setShowRelapseModal(true)}
                      variant="ghost"
                      className="h-10 px-4 rounded-full bg-rose-500/20 hover:bg-rose-500/30 text-current text-xs font-bold gap-1.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>تسجيل تعثر</span>
                    </Button>
                  </div>

                  <span className="text-xs font-bold opacity-85">
                    أطول سلسلة: {chastityData.bestStreak} يوم
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Emergency & Gaze Shield Card */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            <button
              type="button"
              onClick={() => setShowUrgeModal(true)}
              className="bento-card p-5 text-right border-rose-500/35 bg-rose-500/[0.06] hover:bg-rose-500/[0.1] transition-all flex items-center justify-between gap-3 group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bento-pastel-peach border flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-foreground">
                    أشعر برغبة ملحة الآن!
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    افتح غرفة الطوارئ (مؤقت 10 دقائق + تنفس)
                  </p>
                </div>
              </div>
              <span className="bento-arrow-btn shrink-0">
                <ArrowLeft className="w-4 h-4" />
              </span>
            </button>

            <div className="bento-card p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bento-pastel-mint border flex items-center justify-center">
                    <EyeOff className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-foreground">حصن غض البصر</h3>
                    <p className="text-[11px] text-muted-foreground">الهدف اليومي: 5 مرات</p>
                  </div>
                </div>
                <span className="text-2xl font-black text-primary tabular-nums">
                  {chastityData.gazeLowerings}
                </span>
              </div>

              <Button
                type="button"
                onClick={handleIncrementGaze}
                className="w-full h-10 rounded-full font-black text-xs gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>سجّل غض بصر ناجح (+1)</span>
              </Button>
            </div>
          </div>
        </section>

        {/* ─── 2. NAVIGATION PILL TABS ─── */}
        <nav
          className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1"
          aria-label="أقسام درع العفة"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs sm:text-sm font-bold whitespace-nowrap transition-all shrink-0',
                  active
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : 'bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40'
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* ─── 3. TAB CONTENT ─── */}
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {showRescueCard && (
                <div className="bento-card p-5 border-amber-500/35 bento-pastel-amber flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-black">تنبيه تأثير الملاحقة (الأيام الثلاثة الأولى)</h3>
                    <p className="text-xs opacity-90">
                      بعد أي تعثر يشتد إلحاح الدماغ في أول 72 ساعة. التزم بغرفة الطوارئ عند أي رغبة وتجنب العزلة.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => setShowUrgeModal(true)}
                    className="rounded-full text-xs font-black shrink-0"
                  >
                    فتح غرفة الطوارئ
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left 8 cols */}
                <div className="lg:col-span-8 space-y-5">
                  {/* Daily Habits Checklist */}
                  <div className="bento-card p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-black text-foreground">العادات الوقائية اليومية</h3>
                        <p className="text-xs text-muted-foreground">سلوكيات تحميك من الوصول للمثيرات</p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-black tabular-nums">
                        {Object.values(chastityData.habitChecklist).filter(Boolean).length} / 6
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {DAILY_HABITS.map((item) => {
                        const checked = chastityData.habitChecklist[item.key] || false;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => handleToggleHabit(item.key)}
                            className={cn(
                              'p-4 rounded-2xl border text-right flex items-start gap-3 transition-all cursor-pointer',
                              checked
                                ? 'bg-primary/10 border-primary/35'
                                : 'bg-background border-border hover:border-primary/30'
                            )}
                          >
                            <span
                              className={cn(
                                'w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5',
                                checked
                                  ? 'bg-primary border-primary text-primary-foreground'
                                  : 'border-border bg-muted'
                              )}
                            >
                              {checked && <Check className="w-3.5 h-3.5 stroke-[3px]" />}
                            </span>
                            <div>
                              <p className="text-xs sm:text-sm font-bold text-foreground">{item.label}</p>
                              <p className="text-[11px] text-muted-foreground mt-0.5">{item.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dopamine Curve + Time Calculator */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="bento-card p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Activity className="w-4 h-4 text-primary" />
                          <h3 className="text-base font-black text-foreground">تعافي الدوبامين</h3>
                        </div>
                        <span className="text-lg font-black text-primary tabular-nums">
                          {dopaminePercentage}%
                        </span>
                      </div>
                      <div className="h-32 rounded-2xl bg-muted/40 border border-border p-3 flex items-end">
                        <svg className="w-full h-full" viewBox="0 0 100 50">
                          <path
                            d="M 5,45 Q 25,30 45,20 T 95,6"
                            fill="none"
                            stroke="currentColor"
                            className="text-muted-foreground/20"
                            strokeWidth="2"
                          />
                          <path
                            d={`M 5,45 Q 25,30 45,20 T ${Math.min(95, 5 + (timeElapsed.days / 90) * 90)},${
                              45 - ((dopaminePercentage - 40) / 60) * 39
                            }`}
                            fill="none"
                            stroke="currentColor"
                            className="text-primary"
                            strokeWidth="3"
                            strokeLinecap="round"
                          />
                        </svg>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {dopaminePercentage < 70
                          ? 'المستقبلات في مرحلة استشفاء وتوازن تدريجي.'
                          : 'تحسن كبير في استشعار متعة الحياة الطبيعية.'}
                      </p>
                    </div>

                    <div className="bento-card p-6 space-y-4">
                      <div className="flex items-center gap-2">
                        <Calculator className="w-4 h-4 text-primary" />
                        <h3 className="text-base font-black text-foreground">الوقت المسترد</h3>
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-muted/40 p-3 rounded-2xl border border-border">
                        <span className="text-xs font-bold text-muted-foreground">ساعاتك أسبوعياً سابقاً:</span>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={chastityData.wastedHoursPerWeek}
                          onChange={(e) =>
                            saveChastityData({
                              ...chastityData,
                              wastedHoursPerWeek: Math.max(1, Number(e.target.value)),
                            })
                          }
                          className="w-16 h-8 rounded-xl bg-background border border-border text-center text-xs font-black text-primary"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 text-center">
                        <div className="p-3 rounded-2xl bento-pastel-mint border">
                          <span className="text-lg font-black block tabular-nums">
                            {calculatorYield.hoursSaved} س
                          </span>
                          <span className="text-[11px] font-bold">مستردة حتى الآن</span>
                        </div>
                        <div className="p-3 rounded-2xl bento-pastel-sky border">
                          <span className="text-lg font-black block tabular-nums">
                            {calculatorYield.booksRead} كتاب
                          </span>
                          <span className="text-[11px] font-bold">ما يعادلها سنوياً</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right 4 cols: Ambient Sounds + Badges + Backup */}
                <div className="lg:col-span-4 space-y-5">
                  <div className="bento-card p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-primary" />
                      <h3 className="text-base font-black text-foreground">أصوات التهدئة والتركيز</h3>
                    </div>
                    {[
                      { id: 'brown', label: 'ضوضاء بنية عميقة' },
                      { id: 'rain', label: 'صوت المطر الهادئ' },
                      { id: 'ocean', label: 'أمواج البحر' },
                    ].map((s) => (
                      <div
                        key={s.id}
                        className="p-3 rounded-2xl bg-muted/40 border border-border flex items-center justify-between"
                      >
                        <span className="text-xs font-bold text-foreground">{s.label}</span>
                        {ambientPlaying === s.id ? (
                          <Button size="icon" variant="destructive" onClick={stopAmbient} className="w-8 h-8 rounded-full">
                            <VolumeX className="w-3.5 h-3.5" />
                          </Button>
                        ) : (
                          <Button size="icon" onClick={() => startAmbient(s.id)} className="w-8 h-8 rounded-full">
                            <Volume2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="bento-card p-5 space-y-3">
                    <h3 className="text-base font-black text-foreground">الأوسمة ({achievements.filter((a) => a.unlocked).length}/8)</h3>
                    <div className="grid grid-cols-4 gap-2">
                      {achievements.map((ach) => (
                        <div
                          key={ach.id}
                          title={`${ach.title}: ${ach.desc}`}
                          className={cn(
                            'aspect-square rounded-2xl border flex flex-col items-center justify-center p-1.5 text-center',
                            ach.unlocked ? ach.pastel : 'bg-muted/30 border-border opacity-40'
                          )}
                        >
                          <ach.icon className="w-5 h-5" />
                          <span className="text-[9px] font-bold truncate w-full mt-1">{ach.title}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bento-card p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <FileJson className="w-4 h-4 text-primary" />
                      <h3 className="text-base font-black text-foreground">نسخ احتياطي (JSON)</h3>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="outline" onClick={handleExportData} className="rounded-xl text-xs font-bold gap-1.5">
                        <Download className="w-3.5 h-3.5" />
                        <span>تصدير</span>
                      </Button>
                      <label className="h-9 px-3 rounded-xl border border-dashed border-border hover:border-primary flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>استيراد</span>
                        <input type="file" accept=".json" onChange={handleImportData} className="hidden" />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'challenge' && (
            <motion.div
              key="challenge"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="bento-card p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-black text-foreground">تحدي الـ 90 يوماً للتحول العصبي</h2>
                    <p className="text-xs text-muted-foreground">
                      الأيام المنجزة: {chastityData.completedDays.length} من 90 يوماً
                    </p>
                  </div>
                  <span className="bento-lime-pill px-3.5 py-1 rounded-full text-xs font-black tabular-nums">
                    {Math.round((chastityData.completedDays.length / 90) * 100)}%
                  </span>
                </div>

                <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-[repeat(15,minmax(0,1fr))] gap-2">
                  {Array.from({ length: 90 }, (_, i) => {
                    const day = i + 1;
                    const done = chastityData.completedDays.includes(day);
                    const current = timeElapsed.days === i && !!chastityData.startDate;
                    return (
                      <div
                        key={day}
                        className={cn(
                          'aspect-square rounded-xl border flex flex-col items-center justify-center text-xs font-black tabular-nums',
                          done
                            ? 'bg-primary text-primary-foreground border-primary'
                            : current
                            ? 'border-primary bg-primary/15 text-primary ring-2 ring-primary/30'
                            : 'bg-muted/30 border-border text-muted-foreground'
                        )}
                      >
                        <span>{day}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {RECOVERY_MILESTONES.map((m) => {
                  const reached = timeElapsed.days >= m.day;
                  return (
                    <div
                      key={m.day}
                      className={cn(
                        'bento-card p-5 space-y-2',
                        reached && 'border-primary/40 bg-primary/[0.04]'
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className={cn('px-3 py-0.5 rounded-full text-xs font-black', reached ? 'bento-pastel-mint border' : 'bg-muted text-muted-foreground')}>
                          اليوم {m.day}
                        </span>
                        {reached && <CheckCircle2 className="w-4 h-4 text-primary" />}
                      </div>
                      <h3 className="text-base font-black text-foreground">{m.title}</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">{m.desc}</p>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {activeTab === 'prevention' && (
            <motion.div
              key="prevention"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5"
            >
              {/* Prevention Plan Builder */}
              <div className="lg:col-span-7 bento-card p-6 space-y-5">
                <h2 className="text-lg font-black text-foreground">بناء خطة الوقاية الشخصية</h2>

                {[
                  { title: 'أبرز محفزاتك', presets: TRIGGER_PRESETS, state: planTriggers, setter: setPlanTriggers, customKey: 'trigger' as const },
                  { title: 'بدائل الطوارئ', presets: COPING_PRESETS, state: planCopings, setter: setPlanCopings, customKey: 'coping' as const },
                  { title: 'مراسي إيمانية', presets: SPIRITUAL_ANCHOR_PRESETS, state: planAnchors, setter: setPlanAnchors, customKey: 'anchor' as const },
                ].map((group) => (
                  <div key={group.customKey} className="space-y-2.5">
                    <h3 className="text-xs font-black text-primary">{group.title}</h3>
                    <div className="flex flex-wrap gap-2">
                      {group.presets.map((p) => {
                        const selected = group.state.includes(p);
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() =>
                              group.setter(
                                selected ? group.state.filter((x) => x !== p) : [...group.state, p]
                              )
                            }
                            className={cn(
                              'px-3 py-1.5 rounded-full text-xs font-bold border transition-all',
                              selected
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'bg-background border-border text-muted-foreground hover:text-foreground'
                            )}
                          >
                            {p}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-2">
                      <Input
                        value={customInput[group.customKey]}
                        onChange={(e) =>
                          setCustomInput({ ...customInput, [group.customKey]: e.target.value })
                        }
                        placeholder="أضف عنصراً خاصاً بك..."
                        className="h-9 text-xs rounded-full"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="rounded-full text-xs"
                        onClick={() => {
                          const val = customInput[group.customKey].trim();
                          if (!val) return;
                          if (!group.state.includes(val)) group.setter([...group.state, val]);
                          setCustomInput({ ...customInput, [group.customKey]: '' });
                        }}
                      >
                        إضافة
                      </Button>
                    </div>
                  </div>
                ))}

                {/* Letter to Self */}
                <div className="space-y-2 pt-2 border-t border-border">
                  <label className="text-xs font-black text-foreground block">
                    عهد الطهارة (رسالتك لنفسك وقت الأزمات):
                  </label>
                  <textarea
                    rows={3}
                    value={chastityData.letterToSelf}
                    onChange={(e) => saveChastityData({ ...chastityData, letterToSelf: e.target.value })}
                    placeholder="اكتب لماذا بدأت هذه الرحلة وماذا تريد أن تكون..."
                    className="w-full p-3.5 rounded-2xl bg-background border border-border text-xs sm:text-sm outline-none focus:border-primary"
                  />
                </div>

                <Button onClick={handleSavePreventionPlan} className="w-full rounded-full h-11 font-black text-xs">
                  حفظ خطة الوقاية الشخصية (+40 نقطة)
                </Button>
              </div>

              {/* Journal & Analytics */}
              <div className="lg:col-span-5 space-y-5">
                <div className="bento-card p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-black text-foreground">نسبة الانتصار والتحليل</h3>
                    <span className="bento-lime-pill px-3 py-0.5 rounded-full text-xs font-black tabular-nums">
                      {triggerStats.victoryRatio}% انتصار
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="p-3 rounded-2xl bento-pastel-mint border">
                      <span className="text-xl font-black block tabular-nums">{triggerStats.totalResisted}</span>
                      <span className="text-[11px] font-bold">رغبة مقاومة</span>
                    </div>
                    <div className="p-3 rounded-2xl bento-pastel-peach border">
                      <span className="text-xl font-black block tabular-nums">{triggerStats.total}</span>
                      <span className="text-[11px] font-bold">عثرات مسجلة</span>
                    </div>
                  </div>
                  {triggerStats.hasNightRisk && (
                    <div className="p-3 rounded-2xl bento-pastel-amber border text-xs font-bold">
                      تنبيه: أغلب عثراتك تحدث بعد الساعة 10 مساءً — أبقِ الهاتف خارج الغرفة ليلاً.
                    </div>
                  )}
                </div>

                <div className="bento-card p-6 space-y-3">
                  <h3 className="text-base font-black text-foreground">تدوين تأمل اليوم</h3>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>مستوى الرغبة اليوم: {journalUrge}/10</span>
                    <select
                      value={journalMood}
                      onChange={(e) => setJournalMood(e.target.value)}
                      className="bg-background border border-border rounded-full px-3 py-1 text-xs"
                    >
                      {['هادئ', 'متفائل', 'متوتر', 'ملل'].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={journalUrge}
                    onChange={(e) => setJournalUrge(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                  <textarea
                    rows={3}
                    value={journalReflection}
                    onChange={(e) => setJournalReflection(e.target.value)}
                    placeholder="اكتب مشاعرك أو ما تعلمته اليوم..."
                    className="w-full p-3 rounded-2xl bg-background border border-border text-xs outline-none focus:border-primary"
                  />
                  <Button onClick={handleJournalSubmit} className="w-full rounded-full text-xs font-black">
                    حفظ المذكرة (+15 نقطة)
                  </Button>
                </div>

                <div className="bento-card p-5 space-y-3">
                  <div className="flex gap-1.5">
                    {[
                      { id: 'journals' as const, label: 'المذكرات' },
                      { id: 'resisted' as const, label: 'الانتصارات' },
                      { id: 'relapses' as const, label: 'العثرات' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setAnalyzerSubTab(t.id)}
                        className={cn(
                          'flex-1 py-1.5 rounded-full text-xs font-bold',
                          analyzerSubTab === t.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-2 text-xs">
                    {analyzerSubTab === 'journals' &&
                      (chastityData.journalLogs.length === 0 ? (
                        <p className="text-muted-foreground text-center py-4">لا توجد مذكرات بعد.</p>
                      ) : (
                        chastityData.journalLogs.slice(0, 6).map((j, i) => (
                          <div key={i} className="p-3 rounded-xl bg-muted/40 border border-border space-y-1">
                            <div className="flex justify-between font-bold text-primary">
                              <span>{j.mood}</span>
                              <span>{j.date}</span>
                            </div>
                            <p className="text-foreground/90">{j.reflection}</p>
                          </div>
                        ))
                      ))}
                    {analyzerSubTab === 'resisted' &&
                      (chastityData.resistedUrgesLog.length === 0 ? (
                        <p className="text-muted-foreground text-center py-4">لم تُسجّل مقاومات بعد.</p>
                      ) : (
                        chastityData.resistedUrgesLog.slice(0, 6).map((r, i) => (
                          <div key={i} className="p-3 rounded-xl bento-pastel-mint border flex justify-between">
                            <span className="font-bold">{r.trigger}</span>
                            <span>{r.date}</span>
                          </div>
                        ))
                      ))}
                    {analyzerSubTab === 'relapses' &&
                      (chastityData.relapsesLog.length === 0 ? (
                        <p className="text-muted-foreground text-center py-4">سجل نظيف تماماً.</p>
                      ) : (
                        chastityData.relapsesLog.slice(0, 6).map((r, i) => (
                          <div key={i} className="p-3 rounded-xl bento-pastel-peach border space-y-1">
                            <div className="flex justify-between font-bold">
                              <span>{r.trigger}</span>
                              <span>{r.date}</span>
                            </div>
                            {r.notes && <p className="opacity-85">{r.notes}</p>}
                          </div>
                        ))
                      ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'quiz' && (
            <motion.div
              key="quiz"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bento-card p-6 sm:p-8 max-w-3xl mx-auto space-y-6"
            >
              {quizStep === -1 ? (
                <div className="text-center space-y-4 py-6">
                  <div className="w-14 h-14 rounded-full bento-pastel-lavender border flex items-center justify-center mx-auto">
                    <Brain className="w-7 h-7" />
                  </div>
                  <h2 className="text-2xl font-black text-foreground">مقياس شدة التعلّق والتعافي</h2>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    اختبار سري من 10 أسئلة لتقييم مستوى التعلق السلوكي وتحديد الخطة الأنسب لك.
                  </p>
                  {chastityData.quizResult && (
                    <div className="p-4 rounded-2xl bg-muted/40 border border-border max-w-md mx-auto text-xs font-bold">
                      آخر نتيجة ({chastityData.quizResult.date}):{' '}
                      <span className="text-primary">{chastityData.quizResult.level}</span> (
                      {chastityData.quizResult.score}/30)
                    </div>
                  )}
                  <Button
                    onClick={() => {
                      setQuizAnswers([]);
                      setQuizStep(0);
                    }}
                    className="rounded-full px-8 h-11 font-black text-sm"
                  >
                    ابدأ التقييم الآن
                  </Button>
                </div>
              ) : quizStep < QUIZ_QUESTIONS.length ? (
                <div className="space-y-5">
                  <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
                    <span>
                      سؤال {quizStep + 1} من {QUIZ_QUESTIONS.length}
                    </span>
                    <span>{Math.round(((quizStep + 1) / QUIZ_QUESTIONS.length) * 100)}%</span>
                  </div>
                  <h3 className="text-lg font-black text-foreground">{QUIZ_QUESTIONS[quizStep].q}</h3>
                  <div className="grid grid-cols-1 gap-2.5">
                    {QUIZ_QUESTIONS[quizStep].opts.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleQuizAnswer(idx)}
                        className="p-4 rounded-2xl border border-border bg-background hover:border-primary hover:bg-primary/5 text-right text-sm font-bold transition-all"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-4 py-4">
                  <Award className="w-12 h-12 text-primary mx-auto" />
                  <h3 className="text-xl font-black text-foreground">
                    {chastityData.quizResult?.level}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    الدرجة: {chastityData.quizResult?.score} من 30
                  </p>
                  <Button
                    onClick={() => {
                      setQuizAnswers([]);
                      setQuizStep(0);
                    }}
                    variant="outline"
                    className="rounded-full font-bold text-xs"
                  >
                    إعادة الاختبار
                  </Button>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'videos' && (
            <motion.div
              key="videos"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-5"
            >
              <div className="bento-card p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'all' as const, label: 'الكل' },
                    { id: 'medical' as const, label: 'علم الأعصاب' },
                    { id: 'psych' as const, label: 'نفسي وسلوكي' },
                    { id: 'spiritual' as const, label: 'إيماني وتربوي' },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setVideoCategory(c.id)}
                      className={cn(
                        'px-4 py-1.5 rounded-full text-xs font-bold border transition-all',
                        videoCategory === c.id
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background border-border text-muted-foreground'
                      )}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-bold text-primary">
                  تمت مشاهدة {chastityData.watchedVideos.length} / {EDUCATIONAL_VIDEOS.length}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {filteredVideos.map((v) => {
                  const watched = chastityData.watchedVideos.includes(v.id);
                  return (
                    <div key={v.id} className="bento-card overflow-hidden flex flex-col justify-between">
                      <div>
                        <button
                          type="button"
                          onClick={() => setActiveVideoId(v.id)}
                          className="relative w-full aspect-video bg-muted block group overflow-hidden"
                        >
                          <img
                            src={`https://img.youtube.com/vi/${v.id}/mqdefault.jpg`}
                            alt={v.title}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <div className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <span className="w-11 h-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg">
                              <Play className="w-5 h-5 fill-current" />
                            </span>
                          </div>
                          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/80 text-white text-[10px] font-bold">
                            {v.duration}
                          </span>
                        </button>
                        <div className="p-4 space-y-1.5">
                          <span className="text-[10px] font-bold text-primary">{v.channel}</span>
                          <h3 className="text-sm font-black text-foreground line-clamp-2">{v.title}</h3>
                          <p className="text-xs text-muted-foreground line-clamp-2">{v.desc}</p>
                        </div>
                      </div>
                      <div className="px-4 pb-4">
                        <button
                          type="button"
                          onClick={() => handleToggleVideoWatch(v.id)}
                          className={cn(
                            'w-full py-2 rounded-full text-xs font-bold border transition-all',
                            watched
                              ? 'bento-pastel-mint border'
                              : 'bg-background border-border text-muted-foreground hover:text-foreground'
                          )}
                        >
                          {watched ? 'تمت المشاهدة ✓' : 'تحديد كمكتمل (+10ن)'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {activeTab === 'academy' && (
            <motion.div
              key="academy"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Brain Regions Explorer */}
                <div className="lg:col-span-7 bento-card p-6 space-y-4">
                  <h2 className="text-lg font-black text-foreground">تشريح الدماغ ومسار التعافي</h2>
                  <div className="flex flex-wrap gap-2">
                    {NEURO_REGIONS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSelectedNeuroPart(r.id)}
                        className={cn(
                          'px-3.5 py-1.5 rounded-full text-xs font-bold border',
                          selectedNeuroPart === r.id
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-background border-border text-muted-foreground'
                        )}
                      >
                        {r.name.split(' (')[0]}
                      </button>
                    ))}
                  </div>
                  {(() => {
                    const region = NEURO_REGIONS.find((r) => r.id === selectedNeuroPart)!;
                    return (
                      <div className="p-5 rounded-2xl bg-muted/40 border border-border space-y-3">
                        <h3 className="text-base font-black text-primary">{region.name}</h3>
                        <p className="text-xs font-bold text-foreground">الوظيفة: {region.role}</p>
                        <p className="text-xs text-muted-foreground leading-relaxed">{region.impact}</p>
                        <div className="p-3 rounded-xl bento-pastel-mint border text-xs font-bold">
                          التعافي: {region.recovery}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Interactive Dopamine Simulator */}
                <div className="lg:col-span-5 bento-card p-6 space-y-4">
                  <h3 className="text-lg font-black text-foreground">محاكي الدوبامين</h3>
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="p-3 rounded-2xl bg-muted/40 border border-border">
                      <span className="text-[11px] font-bold text-muted-foreground block">مستوى الدوبامين</span>
                      <span className="text-2xl font-black text-primary tabular-nums">{simDopamine}%</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-muted/40 border border-border">
                      <span className="text-[11px] font-bold text-muted-foreground block">حساسية المستقبلات</span>
                      <span className="text-2xl font-black text-foreground tabular-nums">{simReceptors}%</span>
                    </div>
                  </div>
                  <p className="text-xs font-bold text-foreground bg-muted/30 p-3 rounded-xl border border-border">
                    {simStatus}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-full text-xs"
                      onClick={() => {
                        setSimDopamine(320);
                        setSimReceptors(45);
                        setSimStatus('ارتفاع مصطنع حاد يسبب تبلد المستقبلات وفتور الهمة لاحقاً.');
                      }}
                    >
                      مثير إباحي
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-full text-xs"
                      onClick={() => {
                        setSimDopamine(135);
                        setSimReceptors(100);
                        setSimStatus('دوبامين صحي متوازن من الرياضة والقراءة والصحبة.');
                      }}
                    >
                      رياضة وإنجاز
                    </Button>
                    <Button
                      size="sm"
                      className="rounded-full text-xs"
                      onClick={() => {
                        setSimDopamine(100);
                        setSimReceptors(100);
                        setSimStatus('الدماغ في حالة اتزان فطري طبيعي.');
                      }}
                    >
                      توازن فطري
                    </Button>
                  </div>
                </div>
              </div>

              {/* FAQs */}
              <div className="space-y-3">
                <h2 className="text-lg font-black text-foreground">الأسئلة الشائعة</h2>
                {CHASTITY_FAQS.map((faq, idx) => (
                  <div key={idx} className="bento-card overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(openFaqIdx === idx ? null : idx)}
                      className="w-full p-5 flex items-center justify-between gap-3 text-right font-black text-sm text-foreground"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={cn(
                          'w-4 h-4 text-muted-foreground transition-transform',
                          openFaqIdx === idx && 'rotate-180 text-primary'
                        )}
                      />
                    </button>
                    {openFaqIdx === idx && (
                      <div className="px-5 pb-5 pt-3 border-t border-border text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        {faq.a}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Emergency Modal */}
      <AnimatePresence>
        {showUrgeModal && (
          <UrgeEmergencyModal
            letterToSelf={chastityData.letterToSelf}
            onClose={() => setShowUrgeModal(false)}
            onVictory={() =>
              handleLogResistUrge({
                mood: 'تجاوزت غرفة الطوارئ',
                trigger: 'رغبة مفاجئة',
                intensity: 8,
              })
            }
          />
        )}
      </AnimatePresence>

      {/* Start Date Modal */}
      <AnimatePresence>
        {showStartModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="bento-card max-w-md w-full p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-black text-foreground">تحديد تاريخ بداية سابق</h3>
                <button onClick={() => setShowStartModal(false)}><X className="w-4 h-4" /></button>
              </div>
              <Input
                type="datetime-local"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="rounded-xl"
              />
              <Button
                onClick={() => handleStartTracker(customStartDate ? new Date(customStartDate).toISOString() : undefined)}
                className="w-full rounded-full font-black text-xs"
              >
                حفظ وبدء المتابعة
              </Button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Resist Modal */}
      <AnimatePresence>
        {showResistModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="bento-card max-w-md w-full p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-black text-foreground">توثيق مقاومة رغبة</h3>
                <button onClick={() => setShowResistModal(false)}><X className="w-4 h-4" /></button>
              </div>
              <Input
                value={resistTrigger}
                onChange={(e) => setResistTrigger(e.target.value)}
                placeholder="ما الذي أثار الرغبة؟"
                className="rounded-xl text-xs"
              />
              <Input
                value={resistMood}
                onChange={(e) => setResistMood(e.target.value)}
                placeholder="حالتك المزاجية وقتها"
                className="rounded-xl text-xs"
              />
              <div className="space-y-1">
                <label className="text-xs font-bold">شدة الرغبة: {resistIntensity}/10</label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={resistIntensity}
                  onChange={(e) => setResistIntensity(Number(e.target.value))}
                  className="w-full accent-primary"
                />
              </div>
              <Button onClick={() => handleLogResistUrge()} className="w-full rounded-full font-black text-xs">
                توثيق الانتصار (+15 نقطة)
              </Button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Relapse Modal */}
      <AnimatePresence>
        {showRelapseModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="bento-card max-w-md w-full p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-black text-foreground">تسجيل تعثر وإعادة الانطلاق</h3>
                <button onClick={() => setShowRelapseModal(false)}><X className="w-4 h-4" /></button>
              </div>
              <Input
                value={relapseTrigger}
                onChange={(e) => setRelapseTrigger(e.target.value)}
                placeholder="السبب أو المحفز..."
                className="rounded-xl text-xs"
              />
              <Input
                value={relapseMood}
                onChange={(e) => setRelapseMood(e.target.value)}
                placeholder="الحالة المزاجية..."
                className="rounded-xl text-xs"
              />
              <textarea
                rows={2}
                value={relapseNotes}
                onChange={(e) => setRelapseNotes(e.target.value)}
                placeholder="درس تعلمته لتجنب تكراره..."
                className="w-full p-3 rounded-xl bg-background border border-border text-xs"
              />
              <Button
                variant="destructive"
                onClick={handleLogRelapse}
                className="w-full rounded-full font-black text-xs"
              >
                تسجيل والبدء من جديد
              </Button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Video Player Modal */}
      <AnimatePresence>
        {activeVideoId && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
            onClick={() => setActiveVideoId(null)}
          >
            <div
              className="w-full max-w-4xl aspect-video rounded-3xl overflow-hidden bg-black relative shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setActiveVideoId(null)}
                className="absolute top-3 left-3 z-10 w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
              <iframe
                src={`https://www.youtube.com/embed/${activeVideoId}?autoplay=1`}
                className="w-full h-full"
                allow="autoplay; encrypted-media"
                allowFullScreen
              />
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
