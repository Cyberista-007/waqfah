'use client';

import React, { useState } from 'react';
import { motion, useSpring, AnimatePresence } from 'framer-motion';
import { Scale, Plus, Sparkles, AlertCircle, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ReflectionMessage {
  text: string;
  source: string;
  description: string;
}

const reflectionMessages: Record<'good' | 'bad' | 'neutral', ReflectionMessage[]> = {
  good: [
    {
      text: 'إِنَّ الْحَسَنَاتِ يُذْهِبْنَ السَّيِّئَاتِ ۚ ذَٰلِكَ ذِكْرَىٰ لِلذَّاكِرِينَ',
      source: 'سورة هود - الآية ١١٤',
      description: 'كل حسنة تفعلها تمحو أثراً سيئاً في قلبك وصحيفتك. استمر في البناء والترقي.',
    },
    {
      text: 'مَن جَاءَ بِالْحَسَنَةِ فَلَهُ عَشْرُ أَمْثَالِهَا ۖ وَمَن جَاءَ بِالسَّيِّئَةِ فَلَا يُجْزَىٰ إِلَّا مِثْلَهَا',
      source: 'سورة الأنعام - الآية ١٦٠',
      description: 'كرم الله واسع، الحسنة تضاعف لعشرة أمثالها، فاجعل كفة الخير هي الراجحة دائماً.',
    },
  ],
  bad: [
    {
      text: 'وَخُلِقَ الْإِنسَانُ ضَعِيفًا',
      source: 'سورة النساء - الآية ٢٨',
      description: 'إذا زلت قدمك، فلا تيأس من روح الله. اتبع السيئة الحسنة تمحها وعجّل بالتوبة.',
    },
    {
      text: 'كَلَّا ۖ بَلْ ۜ رَانَ عَلَىٰ قُلُوبِهِم مَّا كَانُوا يَكْسِبُونَ',
      source: 'سورة المطففين - الآية ١٤',
      description: 'كثرة الذنوب تنكت في القلب نكتة سوداء حتى يغطيه الران. طهّر قلبك بالاستغفار الآن.',
    },
    {
      text: 'وَمَا أَصَابَكُم مِّن مُّصِيبَةٍ فَبِمَا كَسَبَتْ أَيْدِيكُمْ وَيَعْفُو عَن كَثِيرٍ',
      source: 'سورة الشورى - الآية ٣٠',
      description: 'حذر نفسك من صغائر الذنوب فإنها تجتمع على المرء حتى تهلكه. تدارك الميزان بالتوبة.',
    },
  ],
  neutral: [
    {
      text: 'وَآخَرُونَ اعْتَرَفُوا بِذُنُوبِهِمْ خَلَطُوا عَمَلًا صَالِحًا وَآخَرَ سَيِّئًا عَسَى اللَّهُ أَن يَتُوبَ عَلَيْهِمْ',
      source: 'سورة التوبة - الآية ١٠٢',
      description: 'أنت في مرحلة مدافعة. لا ترضَ بالتعادل، بل ادفع كفة الخير لتثقل موازينك وتسعد في الدارين.',
    },
    {
      text: 'وَنَضَعُ الْمَوَازِينَ الْقِسْطَ لِيَوْمِ الْقِيَامَةِ فَلَا تُظْلَمُ نَفْسٌ شَيْئًا',
      source: 'سورة الأنبياء - الآية ٤٧',
      description: 'كل مثقال ذرة مرصود. تفكر في أعمالك اليومية واجعل همك ترجيح كفة الصالحات.',
    },
  ],
};

const QUICK_GOOD_DEEDS = ['استغفار صادق', 'حفظ اللسان', 'صدقة خفية', 'غض البصر', 'تسامح وعفو'];
const QUICK_BAD_DEEDS = ['غيبة / نميمة', 'غضب وانفعال', 'تأخير صلاة', 'حسد أو غل', 'غفلة ولهو'];

export function DeedsScale() {
  const [goodDeeds, setGoodDeeds] = useState(0);
  const [badDeeds, setBadDeeds] = useState(0);
  const [lastLoggedAction, setLastLoggedAction] = useState<string | null>(null);
  const [particles, setParticles] = useState<{ id: number; x: number; color: string }[]>([]);

  const balance = useSpring(0, { stiffness: 80, damping: 15, mass: 1.5 });

  const updateBalance = (g: number, b: number) => {
    const diff = g - b;
    let angle = (diff / 8) * 28;
    if (angle > 32) angle = 32;
    if (angle < -32) angle = -32;
    balance.set(angle);
  };

  const isGoodWinning = goodDeeds > badDeeds && goodDeeds - badDeeds >= 2;
  const isBadWinning = badDeeds > goodDeeds && badDeeds - goodDeeds >= 2;

  const spawnParticles = (isGood: boolean) => {
    const color = isGood ? '#10b981' : '#ef4444';
    const newParticles = Array.from({ length: 6 }).map((_, i) => ({
      id: Math.random() + i + Date.now(),
      x: (Math.random() - 0.5) * 60,
      color,
    }));
    setParticles((prev) => [...prev, ...newParticles]);
    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !newParticles.some((np) => np.id === p.id)));
    }, 1100);
  };

  const getReflection = (): ReflectionMessage => {
    let category: 'good' | 'bad' | 'neutral' = 'neutral';
    if (isGoodWinning) category = 'good';
    else if (isBadWinning) category = 'bad';

    const list = reflectionMessages[category];
    const index = Math.abs(goodDeeds - badDeeds) % list.length;
    return list[index];
  };

  const addGood = (label?: string) => {
    if (typeof window !== 'undefined' && window.navigator?.vibrate) {
      window.navigator.vibrate(40);
    }
    const newG = goodDeeds + 1;
    setGoodDeeds(newG);
    setLastLoggedAction(label ? `+ حسنة: ${label}` : '+ أُضيفت حسنة');
    updateBalance(newG, badDeeds);
    spawnParticles(true);
  };

  const addBad = (label?: string) => {
    if (typeof window !== 'undefined' && window.navigator?.vibrate) {
      window.navigator.vibrate([80, 40, 80]);
    }
    const newB = badDeeds + 1;
    setBadDeeds(newB);
    setLastLoggedAction(label ? `− سيئة: ${label}` : '− أُضيفت سيئة');
    updateBalance(goodDeeds, newB);
    spawnParticles(false);
  };

  const reset = () => {
    setGoodDeeds(0);
    setBadDeeds(0);
    setLastLoggedAction(null);
    updateBalance(0, 0);
    setParticles([]);
  };

  const currentReflection = getReflection();

  return (
    <section
      className="bento-card p-6 sm:p-8 lg:p-10 relative overflow-hidden"
      dir="rtl"
    >
      {/* Subtle Ambient Glow */}
      <motion.div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.12)_0%,transparent_65%)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: isGoodWinning ? 1 : 0 }}
        transition={{ duration: 0.6 }}
      />
      <motion.div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(239,68,68,0.12)_0%,transparent_65%)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: isBadWinning ? 1 : 0 }}
        transition={{ duration: 0.6 }}
      />

      {/* Header */}
      <div className="relative z-10 text-center max-w-2xl mx-auto mb-8">
        <div
          className={cn(
            'w-16 h-16 mx-auto rounded-2xl flex items-center justify-center mb-4 border transition-all duration-500 relative',
            isGoodWinning
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
              : isBadWinning
              ? 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-400'
              : 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400'
          )}
        >
          <Scale className="w-8 h-8" />
          {isGoodWinning && (
            <Sparkles className="absolute -top-2 -right-2 w-5 h-5 text-emerald-500 animate-pulse" />
          )}
          {isBadWinning && (
            <AlertCircle className="absolute -top-2 -left-2 w-5 h-5 text-rose-500 animate-bounce" />
          )}
        </div>

        <h2 className="text-2xl sm:text-4xl font-black font-headline text-foreground mb-2">
          ميزان الأعمال اليومي
        </h2>
        <p className="text-muted-foreground text-sm sm:text-base font-medium">
          &ldquo;فَمَن ثَقُلَتْ مَوَازِينُهُ فَأُولَٰئِكَ هُمُ الْمُفْلِحُونَ&rdquo; — حاسب نفسك قبل أن تُحاسَب
        </p>

        {lastLoggedAction && (
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-muted border border-border text-xs font-bold text-foreground">
            {lastLoggedAction}
          </div>
        )}
      </div>

      {/* Interactive Scale Canvas */}
      <div className="relative w-full max-w-3xl mx-auto h-[420px] sm:h-[460px] flex items-end justify-center pb-20 z-10">
        <motion.div
          animate={
            isBadWinning
              ? {
                  x: [0, -2, 2, -2, 2, 0],
                  transition: { repeat: Infinity, duration: 0.6, repeatDelay: 1.4 },
                }
              : { x: 0 }
          }
          className="relative w-[290px] sm:w-[520px] h-[78%] flex flex-col items-center justify-end"
        >
          {/* Beam */}
          <motion.div
            className="absolute top-[18%] w-full h-4 bg-gradient-to-r from-amber-700 via-amber-400 to-amber-700 rounded-full shadow-md z-20 flex justify-between border border-amber-300/40"
            style={{ rotate: balance, transformOrigin: 'center center' }}
          >
            {/* Center Pivot Pin */}
            <div className="absolute left-1/2 -top-2.5 -translate-x-1/2 w-7 h-8 bg-gradient-to-b from-amber-300 to-amber-700 rounded-full border-2 border-card shadow-md z-30" />

            {/* Right Pan (Good Deeds) */}
            <motion.div className="absolute right-0 -top-1 w-0 h-0">
              <motion.div style={{ rotate: balance, scaleY: -1 }} className="relative origin-top">
                <div className="absolute right-[-62px] sm:right-[-70px] top-0 w-[124px] sm:w-[140px] h-[175px]">
                  <svg className="absolute inset-0 w-full h-full pointer-events-none" strokeWidth="2">
                    <line x1="65" y1="0" x2="14" y2="148" stroke="#d97706" strokeOpacity="0.8" />
                    <line x1="65" y1="0" x2="116" y2="148" stroke="#d97706" strokeOpacity="0.8" />
                  </svg>
                  <div className="absolute bottom-0 left-0 w-full h-9 bg-gradient-to-b from-emerald-500 to-emerald-800 rounded-[50%] shadow-lg border-2 border-emerald-300/60 flex justify-center items-center z-20">
                    <span className="text-white font-black text-xl leading-none tabular-nums">
                      {goodDeeds}
                    </span>
                  </div>
                  <div className="absolute bottom-7 left-1/2 -translate-x-1/2 w-full h-full z-10 pointer-events-none">
                    <AnimatePresence>
                      {Array.from({ length: Math.min(goodDeeds, 12) }).map((_, i) => (
                        <motion.div
                          key={`good-${i}`}
                          initial={{ y: -150, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          className="w-12 h-3.5 bg-gradient-to-b from-yellow-300 to-amber-500 rounded-full border border-amber-700/60 shadow-sm absolute"
                          style={{
                            bottom: `${i * 7}px`,
                            left: `${32 + ((i * 7) % 18)}px`,
                          }}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                  <AnimatePresence>
                    {particles
                      .filter((p) => p.color === '#10b981')
                      .map((p) => (
                        <motion.div
                          key={p.id}
                          initial={{ x: `calc(-50% + ${p.x}px)`, y: 140, opacity: 1, scale: 0.6 }}
                          animate={{ y: 20, opacity: 0, scale: 1.4 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 1, ease: 'easeOut' }}
                          className="absolute left-1/2 w-2.5 h-2.5 rounded-full bg-emerald-400 pointer-events-none z-30"
                        />
                      ))}
                  </AnimatePresence>
                </div>
              </motion.div>
            </motion.div>

            {/* Left Pan (Bad Deeds) */}
            <motion.div className="absolute left-0 -top-1 w-0 h-0">
              <motion.div style={{ rotate: balance, scaleY: -1 }} className="relative origin-top">
                <div className="absolute left-[-62px] sm:left-[-70px] top-0 w-[124px] sm:w-[140px] h-[175px]">
                  <svg className="absolute inset-0 w-full h-full pointer-events-none" strokeWidth="2">
                    <line x1="65" y1="0" x2="14" y2="148" stroke="#d97706" strokeOpacity="0.8" />
                    <line x1="65" y1="0" x2="116" y2="148" stroke="#d97706" strokeOpacity="0.8" />
                  </svg>
                  <div className="absolute bottom-0 left-0 w-full h-9 bg-gradient-to-b from-rose-600 to-rose-900 rounded-[50%] shadow-lg border-2 border-rose-300/50 flex justify-center items-center z-20">
                    <span className="text-white font-black text-xl leading-none tabular-nums">
                      {badDeeds}
                    </span>
                  </div>
                  <div className="absolute bottom-7 left-1/2 -translate-x-1/2 w-full h-full z-10 pointer-events-none">
                    <AnimatePresence>
                      {Array.from({ length: Math.min(badDeeds, 12) }).map((_, i) => (
                        <motion.div
                          key={`bad-${i}`}
                          initial={{ y: -150, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          className="w-10 h-6 bg-gradient-to-br from-zinc-500 to-zinc-800 rounded-[40%] border border-zinc-700 shadow-sm absolute"
                          style={{
                            bottom: `${i * 9}px`,
                            left: `${32 + ((i * 9) % 20)}px`,
                          }}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                  <AnimatePresence>
                    {particles
                      .filter((p) => p.color === '#ef4444')
                      .map((p) => (
                        <motion.div
                          key={p.id}
                          initial={{ x: `calc(-50% + ${p.x}px)`, y: 140, opacity: 1, scale: 0.6 }}
                          animate={{ y: 20, opacity: 0, scale: 1.4 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 1, ease: 'easeOut' }}
                          className="absolute left-1/2 w-2.5 h-2.5 rounded-full bg-rose-500 pointer-events-none z-30"
                        />
                      ))}
                  </AnimatePresence>
                </div>
              </motion.div>
            </motion.div>
          </motion.div>

          {/* Stand Pillar */}
          <div className="w-8 h-[78%] bg-gradient-to-r from-amber-900 via-amber-600 to-amber-900 border-x border-amber-800 z-10 shadow-md relative flex justify-center rounded-t-full">
            <div className="w-1.5 h-full bg-white/15" />
          </div>
          {/* Base Plate */}
          <div className="w-48 sm:w-56 h-10 bg-gradient-to-t from-amber-950 via-amber-800 to-amber-600 rounded-t-[50%] border-t-2 border-amber-400/60 shadow-lg z-10" />
        </motion.div>

        {/* Primary Controls Bar */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-xl flex items-center justify-between gap-2 px-4 py-2.5 bg-background/90 backdrop-blur-xl border border-border rounded-full shadow-lg z-30">
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => addBad()}
            className="flex items-center gap-2 px-4 sm:px-6 py-2.5 bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/30 text-rose-600 dark:text-rose-400 rounded-full font-black text-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>سيئة ({badDeeds})</span>
          </motion.button>

          <button
            onClick={reset}
            title="تفريغ الميزان"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-muted-foreground hover:text-foreground rounded-full text-xs font-bold transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">تصفير</span>
          </button>

          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => addGood()}
            className="flex items-center gap-2 px-4 sm:px-6 py-2.5 bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 rounded-full font-black text-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>حسنة ({goodDeeds})</span>
          </motion.button>
        </div>
      </div>

      {/* Quick Presets Row */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto mt-6">
        <div className="p-4 rounded-2xl bg-emerald-500/8 border border-emerald-500/20 space-y-2.5">
          <p className="text-xs font-black text-emerald-700 dark:text-emerald-400">
            إضافة سريعة لكفة الحسنات
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_GOOD_DEEDS.map((item) => (
              <button
                key={item}
                onClick={() => addGood(item)}
                className="px-3 py-1.5 rounded-full bg-background/80 hover:bg-emerald-500 hover:text-white border border-emerald-500/25 text-xs font-bold text-foreground transition-colors"
              >
                + {item}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-rose-500/8 border border-rose-500/20 space-y-2.5">
          <p className="text-xs font-black text-rose-700 dark:text-rose-400">
            رصد سريع لهفوة أو مهلكة (لتتبعها بالتوبة)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_BAD_DEEDS.map((item) => (
              <button
                key={item}
                onClick={() => addBad(item)}
                className="px-3 py-1.5 rounded-full bg-background/80 hover:bg-rose-500 hover:text-white border border-rose-500/25 text-xs font-bold text-foreground transition-colors"
              >
                + {item}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Reflection Box */}
      <div className="max-w-4xl mx-auto mt-6 relative z-10">
        <div className="rounded-2xl bg-muted/50 border border-border p-5 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentReflection.text}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
              className="space-y-3"
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'w-2.5 h-2.5 rounded-full',
                    isGoodWinning
                      ? 'bg-emerald-500'
                      : isBadWinning
                      ? 'bg-rose-500 animate-pulse'
                      : 'bg-amber-500'
                  )}
                />
                <span className="text-xs font-bold text-muted-foreground">
                  تأملات قرآنية في الميزان
                </span>
              </div>
              <p
                className={cn(
                  'text-base sm:text-xl font-bold font-headline leading-relaxed',
                  isGoodWinning
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : isBadWinning
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-amber-700 dark:text-amber-400'
                )}
              >
                &ldquo;{currentReflection.text}&rdquo;
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs border-t border-border/70 pt-3 gap-2">
                <span className="font-bold text-foreground">{currentReflection.source}</span>
                <span className="text-muted-foreground leading-relaxed">
                  {currentReflection.description}
                </span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
