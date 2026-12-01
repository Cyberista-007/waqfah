'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  ShieldAlert,
  X,
  Wind,
  Brain,
  FileText,
  Zap,
  BookOpen,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Award,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';

interface UrgeEmergencyModalProps {
  letterToSelf: string;
  onClose: () => void;
  onVictory: () => void;
}

export function UrgeEmergencyModal({
  letterToSelf,
  onClose,
  onVictory,
}: UrgeEmergencyModalProps) {
  const { toast } = useToast();
  const [panicTab, setPanicTab] = useState<
    'timer' | 'breathe' | 'stroop' | 'letter' | 'disrupt' | 'spiritual'
  >('timer');

  // 10-Minute Urge Delay Timer
  const [delaySeconds, setDelaySeconds] = useState(600);
  const [timerRunning, setTimerRunning] = useState(true);

  useEffect(() => {
    if (!timerRunning || delaySeconds <= 0) return;
    const t = setInterval(() => {
      setDelaySeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [timerRunning, delaySeconds]);

  const delayMins = Math.floor(delaySeconds / 60);
  const delaySecs = delaySeconds % 60;
  const timerProgress = Math.round(((600 - delaySeconds) / 600) * 100);

  // Breathing configuration state
  const [breathingMode, setBreathingMode] = useState<'box' | 'deep' | 'coherent'>('box');
  const [breathePhase, setBreathePhase] = useState<'inhale' | 'hold1' | 'exhale' | 'hold2'>('inhale');
  const [breatheSeconds, setBreatheSeconds] = useState(4);

  const breathingConfig = useMemo(() => {
    if (breathingMode === 'box') {
      return {
        inhale: 4,
        hold1: 4,
        exhale: 4,
        hold2: 4,
        title: 'التنفس المربع (4-4-4-4)',
        desc: 'تهدئة عاجلة للوزة المخ وإبطاء تسارع الأفكار.',
      };
    }
    if (breathingMode === 'deep') {
      return {
        inhale: 4,
        hold1: 7,
        exhale: 8,
        hold2: 0,
        title: 'تنفس الاسترخاء (4-7-8)',
        desc: 'مثالي لتخفيف التوتر الشديد واستعادة الهدوء.',
      };
    }
    return {
      inhale: 5,
      hold1: 0,
      exhale: 5,
      hold2: 0,
      title: 'التنفس المتناغم (5-5)',
      desc: 'يوازن نبضات القلب ويخفض التوتر العصبي.',
    };
  }, [breathingMode]);

  useEffect(() => {
    setBreathePhase('inhale');
    setBreatheSeconds(breathingConfig.inhale);
  }, [breathingMode, breathingConfig]);

  useEffect(() => {
    if (panicTab !== 'breathe') return;
    const interval = setInterval(() => {
      setBreatheSeconds((prev) => {
        if (prev > 1) return prev - 1;
        let nextPhase: typeof breathePhase = 'inhale';
        if (breathePhase === 'inhale') nextPhase = breathingConfig.hold1 > 0 ? 'hold1' : 'exhale';
        else if (breathePhase === 'hold1') nextPhase = 'exhale';
        else if (breathePhase === 'exhale') nextPhase = breathingConfig.hold2 > 0 ? 'hold2' : 'inhale';
        else nextPhase = 'inhale';

        setBreathePhase(nextPhase);
        if (nextPhase === 'inhale') return breathingConfig.inhale;
        if (nextPhase === 'hold1') return breathingConfig.hold1;
        if (nextPhase === 'exhale') return breathingConfig.exhale;
        return breathingConfig.hold2;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [panicTab, breathePhase, breathingConfig]);

  // Stroop Game State
  const [stroopRound, setStroopRound] = useState(0);
  const [stroopScore, setStroopScore] = useState(0);
  const [stroopCompleted, setStroopCompleted] = useState(false);

  const colorsList = useMemo(
    () => [
      { name: 'أحمر', hex: '#ef4444', id: 'red' },
      { name: 'أزرق', hex: '#3b82f6', id: 'blue' },
      { name: 'أخضر', hex: '#10b981', id: 'green' },
      { name: 'أصفر', hex: '#eab308', id: 'yellow' },
    ],
    []
  );

  const currentStroopQuestion = useMemo(() => {
    const wordIdx = Math.floor(Math.random() * 4);
    let colorIdx = Math.floor(Math.random() * 4);
    while (colorIdx === wordIdx) {
      colorIdx = Math.floor(Math.random() * 4);
    }
    return {
      word: colorsList[wordIdx].name,
      textColorHex: colorsList[colorIdx].hex,
      correctColorId: colorsList[colorIdx].id,
    };
  }, [stroopRound, colorsList]);

  const handleStroopAnswer = (selectedColorId: string) => {
    if (selectedColorId === currentStroopQuestion.correctColorId) {
      const nextScore = stroopScore + 1;
      setStroopScore(nextScore);
      if (nextScore >= 5) {
        setStroopCompleted(true);
        confetti({ particleCount: 45, spread: 55, origin: { y: 0.7 } });
        toast({
          title: 'تم تشتيت الرغبة بنجاح!',
          description: 'أكملت 5 جولات تركيز وتم إعادة تنشيط الفص الجبهي.',
        });
      } else {
        setStroopRound((prev) => prev + 1);
      }
    } else {
      setStroopScore(0);
      setStroopRound((prev) => prev + 1);
      toast({
        title: 'اختر لون الخط الفعلي',
        description: 'اضغط على اللون الذي كُتبت به الكلمة وليس معناها.',
        variant: 'destructive',
      });
    }
  };

  // Spiritual Reminders
  const [quranIndex, setQuranIndex] = useState(0);
  const spiritualReminders = [
    {
      text: '«قُل لِّلْمُؤْمِنِينَ يَغُضُّوا مِنْ أَبْصَارِهِمْ وَيَحْفَظُوا فُرُوجَهُمْ ذَلِكَ أَزْكَى لَهُمْ إِنَّ اللَّهَ خَبِيرٌ بِمَا يَصْنَعُونَ»',
      ref: 'سورة النور — آية ٣٠',
    },
    { text: '«أَلَمْ يَعْلَم بِأَنَّ اللَّهَ يَرَى»', ref: 'سورة العلق — آية ١٤' },
    {
      text: '«وَمَن يَتَّقِ اللَّهَ يَجْعَل لَّهُ مَخْرَجًا * وَيَرْزُقْهُ مِنْ حَيْثُ لَا يَحْتَسِبُ»',
      ref: 'سورة الطلاق',
    },
    {
      text: 'موجة الرغبة كاذبة ومؤقتة؛ اصمد عشر دقائق فقط وسيتراجع إلحاح الدوبامين وتفوز بطمأنينة القلب وعزة النفس.',
      ref: 'قاعدة ركوب الموجة',
    },
  ];

  const panicTabs = [
    { id: 'timer' as const, label: 'مؤقت 10 دقائق', icon: Timer },
    { id: 'breathe' as const, label: 'التنفس', icon: Wind },
    { id: 'stroop' as const, label: 'تشتيت التركيز', icon: Brain },
    { id: 'disrupt' as const, label: 'كسر الحلقة', icon: Zap },
    { id: 'letter' as const, label: 'عهدك لنفسك', icon: FileText },
    { id: 'spiritual' as const, label: 'التثبيت الإيماني', icon: BookOpen },
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4" dir="rtl">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-md"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 16 }}
        className="bento-card relative w-full max-w-2xl p-5 sm:p-7 text-right z-10 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bento-pastel-peach border flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black text-foreground">
                غرفة الطوارئ والتحصين العاجل
              </h3>
              <p className="text-xs text-muted-foreground">
                لا تتخذ أي قرار قبل انتهاء موجة الدوبامين العابرة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-muted border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inner Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-3 border-b border-border">
          {panicTabs.map((t) => {
            const Icon = t.icon;
            const active = panicTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setPanicTab(t.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all shrink-0',
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background border-border text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto py-5 min-h-[290px] flex flex-col justify-center">
          {panicTab === 'timer' && (
            <div className="text-center space-y-5">
              <div className="space-y-1">
                <h4 className="text-base font-black text-foreground">
                  تأجيل الاستجابة لمدة 10 دقائق
                </h4>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  تؤكد الدراسات أن ذروة الرغبة تنكسر إذا أُجِّلت 10 دقائق مع تغيير المكان. دع المؤقت يعمل وغادر الشاشة الآن.
                </p>
              </div>

              <div className="relative w-40 h-40 mx-auto flex flex-col items-center justify-center">
                <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 160 160">
                  <circle
                    cx="80"
                    cy="80"
                    r="70"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="7"
                    className="text-muted"
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r="70"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 70}
                    strokeDashoffset={2 * Math.PI * 70 * (1 - timerProgress / 100)}
                    className="text-primary transition-all duration-500"
                  />
                </svg>
                <span className="text-3xl font-black text-foreground tabular-nums">
                  {String(delayMins).padStart(2, '0')}:{String(delaySecs).padStart(2, '0')}
                </span>
                <span className="text-[11px] font-bold text-primary mt-1">
                  {delaySeconds === 0 ? 'انتصرت على الموجة!' : 'تنكسر الموجة قريباً'}
                </span>
              </div>

              <div className="flex items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="rounded-full text-xs font-bold gap-1.5"
                >
                  {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{timerRunning ? 'إيقاف مؤقت' : 'استئناف'}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setDelaySeconds(600);
                    setTimerRunning(true);
                  }}
                  className="rounded-full text-xs font-bold gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة 10 دقائق</span>
                </Button>
              </div>
            </div>
          )}

          {panicTab === 'breathe' && (
            <div className="text-center space-y-5">
              <div className="flex items-center justify-center gap-1.5">
                {[
                  { id: 'box' as const, label: 'المربع 4-4-4-4' },
                  { id: 'deep' as const, label: 'الاسترخاء 4-7-8' },
                  { id: 'coherent' as const, label: 'المتناغم 5-5' },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setBreathingMode(mode.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-bold border transition-all',
                      breathingMode === mode.id
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background border-border text-muted-foreground'
                    )}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <div>
                <h4 className="text-sm font-black text-foreground">{breathingConfig.title}</h4>
                <p className="text-xs text-muted-foreground mt-0.5">{breathingConfig.desc}</p>
              </div>

              <div className="relative w-40 h-40 mx-auto flex items-center justify-center">
                <motion.div
                  animate={{
                    scale:
                      breathePhase === 'inhale' || breathePhase === 'hold1' ? 1.18 : 0.88,
                  }}
                  transition={{ duration: breatheSeconds, ease: 'easeInOut' }}
                  className="w-32 h-32 rounded-full bg-primary/15 border-2 border-primary flex flex-col items-center justify-center shadow-lg"
                >
                  <span className="text-xs font-black text-foreground">
                    {breathePhase === 'inhale' && 'شهيق عميق'}
                    {breathePhase === 'hold1' && 'احبس النفس'}
                    {breathePhase === 'exhale' && 'زفير هادئ'}
                    {breathePhase === 'hold2' && 'سكون'}
                  </span>
                  <span className="text-2xl font-black text-primary mt-1 tabular-nums">
                    {breatheSeconds}ث
                  </span>
                </motion.div>
              </div>
            </div>
          )}

          {panicTab === 'stroop' && (
            <div className="text-center space-y-5">
              <div>
                <h4 className="text-sm font-black text-foreground">
                  اختبار ستروب لتشتيت حلقة الاشتهاء
                </h4>
                <p className="text-xs text-muted-foreground mt-1">
                  اضغط على <strong>لون الخط الفعلي</strong> وليس الكلمة المكتوبة.
                </p>
              </div>

              {!stroopCompleted ? (
                <div className="space-y-5">
                  <div className="flex justify-center gap-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div
                        key={i}
                        className={cn(
                          'w-8 h-2 rounded-full transition-all',
                          i < stroopScore ? 'bg-primary' : 'bg-muted'
                        )}
                      />
                    ))}
                  </div>
                  <div
                    className="text-4xl sm:text-5xl font-black py-3 select-none"
                    style={{ color: currentStroopQuestion.textColorHex }}
                  >
                    {currentStroopQuestion.word}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-md mx-auto">
                    {colorsList.map((color) => (
                      <Button
                        key={color.id}
                        type="button"
                        variant="outline"
                        onClick={() => handleStroopAnswer(color.id)}
                        className="rounded-2xl font-bold h-11"
                      >
                        {color.name}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-5 rounded-2xl bento-pastel-mint border max-w-md mx-auto space-y-3">
                  <Award className="w-10 h-10 mx-auto" />
                  <h5 className="font-black text-base">أحسنت! تم كسر حلقة الاشتهاء</h5>
                  <p className="text-xs leading-relaxed">
                    بتركيزك في التمييز اللوني أعدت تنشيط الفص الجبهي. خذ نفساً عميقاً وابتعد عن الهاتف الآن.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setStroopScore(0);
                      setStroopCompleted(false);
                    }}
                    className="rounded-full text-xs font-bold"
                  >
                    جولة جديدة
                  </Button>
                </div>
              )}
            </div>
          )}

          {panicTab === 'disrupt' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  title: 'الوضوء بالماء البارد',
                  desc: 'اغسل وجهك وأطرافك بماء بارد فوراً لكسر التوتر العصبي.',
                },
                {
                  title: '20 تمرين ضغط أو مشي',
                  desc: 'صرف الطاقة الجسدية يعيد توجيه الدورة الدموية خلال دقيقة.',
                },
                {
                  title: 'مغادرة الغرفة فوراً',
                  desc: 'اجلس مع أهلك أو اخرج للهواء الطلق؛ العزلة هي وقود الانتكاسة.',
                },
                {
                  title: 'ترك الهاتف في غرفة أخرى',
                  desc: 'أغلق الشاشة وضع الهاتف بعيداً لمدة 15 دقيقة كاملة.',
                },
              ].map((act, i) => (
                <div
                  key={i}
                  className="p-4 rounded-2xl bg-muted/40 border border-border space-y-1.5"
                >
                  <h5 className="font-black text-sm text-primary">{act.title}</h5>
                  <p className="text-xs text-muted-foreground leading-relaxed">{act.desc}</p>
                </div>
              ))}
            </div>
          )}

          {panicTab === 'letter' && (
            <div className="space-y-3 max-w-lg mx-auto w-full">
              <h4 className="text-sm font-black text-foreground text-center">
                رسالتك وعهدك لنفسك وقت الصفاء
              </h4>
              {letterToSelf ? (
                <div className="p-5 rounded-2xl bg-muted/40 border border-border text-sm font-bold text-foreground leading-relaxed whitespace-pre-wrap max-h-52 overflow-y-auto">
                  {letterToSelf}
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-muted/30 border border-dashed border-border text-center text-xs text-muted-foreground">
                  لم تكتب رسالتك الشخصية بعد — يمكنك كتابتها من تبويب «خطة الوقاية والمذكرات» لتجدها هنا وقت الأزمات.
                </div>
              )}
            </div>
          )}

          {panicTab === 'spiritual' && (
            <div className="text-center space-y-4">
              <div className="p-6 rounded-3xl bento-pastel-mint border max-w-md mx-auto space-y-3">
                <p className="font-quran text-lg sm:text-xl leading-loose">
                  {spiritualReminders[quranIndex].text}
                </p>
                <span className="text-xs font-bold block opacity-80">
                  — {spiritualReminders[quranIndex].ref}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuranIndex((quranIndex + 1) % spiritualReminders.length)}
                className="rounded-full text-xs font-bold"
              >
                عرض تذكير آخر
              </Button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-muted-foreground">
            هل هدأت الموجة وتجاوزت الاختبار؟
          </span>
          <Button
            type="button"
            onClick={onVictory}
            className="rounded-full px-6 h-10 text-xs font-black gap-2 bento-lime-pill border-0 hover:opacity-95"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>نعم، صمدت وعبرت بأمان (+15 نقطة)</span>
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
