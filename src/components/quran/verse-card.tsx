'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Star, EyeOff, Music, Pause, Play, Info, Languages, Sparkles,
  Eye, ImageIcon, BookmarkCheck, Check, Copy
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface VerseCardProps {
  verse: any;
  accentColor?: string;
  border?: string;
  index: number;
  isReadingMode?: boolean;
  fontSize?: number;
  onPlay?: (verse: any) => void;
  onShare?: () => void;
  onBookmark?: () => void;
  onWordClick?: (verse: any, index: number) => void;
  isPlaying?: boolean;
  isBookmarked?: boolean;
  reciterName?: string;
  id: string;
  fontClass?: string;
  searchQuery?: string;
  isHideRevealMode?: boolean;
  quranHideMode?: 'hideAll' | 'hideFirst' | 'hideSecond';
  selectedTranslation?: string;
  onChatClick?: () => void;
  isComparisonMode?: boolean;
  selectedSecondaryTafseerName?: string;
  selectedSecondaryTranslation?: string;
}

export const VerseCard = React.memo(function VerseCard({
  verse,
  accentColor,
  border,
  index,
  isReadingMode,
  fontSize,
  onPlay,
  onShare,
  onBookmark,
  onWordClick,
  isPlaying,
  isBookmarked,
  reciterName,
  id,
  fontClass,
  searchQuery,
  isHideRevealMode,
  quranHideMode = 'hideAll',
  selectedTranslation,
  onChatClick,
  isComparisonMode,
  selectedSecondaryTafseerName,
  selectedSecondaryTranslation,
}: any) {
  const [copied, setCopied] = useState(false);
  const verseRef = useRef<HTMLDivElement>(null);
  const [revealedWords, setRevealedWords] = useState<Set<number>>(new Set());
  const [isCinematicFocus, setIsCinematicFocus] = useState(false);
  const [isLocalHideActive, setIsLocalHideActive] = useState<boolean>(false);
  const [isLocalRevealedOverride, setIsLocalRevealedOverride] = useState<boolean>(false);

  // Reset local overrides when global hide reveal mode changes
  useEffect(() => {
    setIsLocalHideActive(false);
    setIsLocalRevealedOverride(false);
  }, [isHideRevealMode]);

  const isVerseCurrentlyHidden = isHideRevealMode ? !isLocalRevealedOverride : isLocalHideActive;

  // Reset revealed words when hide/reveal mode changes, quranHideMode changes or verse changes
  useEffect(() => {
    setRevealedWords(new Set());
  }, [isHideRevealMode, quranHideMode, verse?.id]);

  const normalizeArabic = (text: string) => {
    if (!text) return '';
    return text
      .replace(/[ًٌٍَُِّْ]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .trim();
  };

  const highlightMatch = (text: string, query: string) => {
    if (!query || query.length < 2) return text;
    const normalizedText = normalizeArabic(text);
    const normalizedQuery = normalizeArabic(query);

    if (normalizedText.includes(normalizedQuery)) {
      return <span className="text-primary drop-shadow-glow-primary font-black">{text}</span>;
    }
    return text;
  };

  // Auto-scroll effect
  useEffect(() => {
    if (isPlaying && verseRef.current) {
      verseRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [isPlaying]);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(`${verse.arabic}\n— ${verse.surah}: ${verse.ayahNumber}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleRevealWord = (wordIndex: number) => {
    setRevealedWords(prev => {
      const next = new Set(prev);
      if (next.has(wordIndex)) next.delete(wordIndex);
      else next.add(wordIndex);
      return next;
    });
  };

  return (
    <motion.div
      ref={verseRef}
      id={`verse-${id}`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.3) }}
      className={cn(
        "group relative border overflow-hidden p-6 md:p-9 transition-all duration-300",
        isCinematicFocus
          ? "fixed inset-0 z-[500] rounded-none bg-zinc-950/95 text-white backdrop-blur-3xl flex flex-col justify-center overflow-y-auto m-0 shadow-2xl border-transparent"
          : "bento-card rounded-[24px]",
        !isCinematicFocus && isPlaying
          ? "bg-primary/[0.06] border-primary/60 shadow-[0_14px_36px_-10px_rgba(var(--primary-rgb),0.2)]"
          : "",
        !isCinematicFocus && !isPlaying && border
      )}
      style={{
        contentVisibility: isCinematicFocus ? 'visible' : 'auto' as any,
        containIntrinsicSize: isCinematicFocus ? 'none' : '350px',
      }}
    >
      {verse.sajdah && (
        <div className="absolute top-0 left-0 bento-lime-pill px-4 py-1.5 rounded-br-2xl text-[10px] font-black flex items-center gap-1.5 z-20 shadow-sm">
          <Star className="w-3 h-3 fill-current" /> سجدة تلاوة
        </div>
      )}
      {isVerseCurrentlyHidden && (
        <div className="absolute top-4 left-4 z-20 flex items-center gap-2 px-3 py-1 rounded-full bento-pastel-lavender border">
          <EyeOff className="w-3 h-3" />
          <span className="text-[10px] font-black">
            {isHideRevealMode ? "وضع الاختبار" : "إخفاء الآية"}
          </span>
        </div>
      )}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <span className="px-3.5 py-1 rounded-full text-xs font-black bento-pastel-mint border">
            {verse.surah}
          </span>
          <span className={cn(
            "px-3.5 py-1 rounded-full text-xs font-black border tabular-nums",
            isCinematicFocus ? "border-white/15 bg-white/10 text-white/80" : "border-border bg-muted text-muted-foreground"
          )}>
            آية {verse.ayahNumber}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          {isPlaying && (
            <span className="text-[11px] font-black text-primary animate-pulse flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
              <Music className="w-3.5 h-3.5" /> جاري التلاوة...
            </span>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onPlay?.(verse); }}
            aria-label={isPlaying ? "إيقاف التلاوة" : "تشغيل التلاوة"}
            className={cn(
              "w-11 h-11 rounded-full transition-all duration-200 flex items-center justify-center cursor-pointer",
              isPlaying
                ? "bento-lime-pill shadow-sm scale-105"
                : isCinematicFocus
                ? "bg-white/10 text-white hover:bg-primary hover:text-primary-foreground"
                : "bg-muted border border-border text-foreground/75 hover:bg-primary hover:text-primary-foreground hover:border-primary"
            )}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
          </button>
        </div>
      </div>
      <p
        dir="rtl"
        className={cn(
          "text-right transition-all duration-300 select-none",
          isCinematicFocus ? "text-white" : "text-foreground",
          isReadingMode ? "text-4xl md:text-6xl" : "text-2xl md:text-3xl",
          fontClass
        )}
        style={{
          fontWeight: 'var(--quran-weight, 400)',
          wordSpacing: 'var(--quran-word-spacing, 0px)',
          letterSpacing: 'var(--quran-kashida, 0em)',
          fontSize: isReadingMode && fontSize ? `${fontSize + 10}px` : 'var(--quran-font-size, 2rem)',
          lineHeight: 'var(--quran-line-height, 2.3)',
          paddingTop: '0.25rem',
          paddingBottom: '0.25rem'
        }}
      >
        {verse.arabic.split(' ').map((word: string, i: number) => {
          const isRevealed = revealedWords.has(i);
          const totalWords = verse.arabic.split(' ').length;
          const halfCount = Math.ceil(totalWords / 2);
          const isHiddenByDefault = quranHideMode === 'hideAll' || (quranHideMode === 'hideFirst' && i < halfCount) || (quranHideMode === 'hideSecond' && i >= halfCount);
          const isHidden = isVerseCurrentlyHidden && isHiddenByDefault && !isRevealed;
          return (
            <motion.span
              key={i}
              whileHover={{ scale: 1.08, y: -2, transition: { type: "spring", stiffness: 300, damping: 18 } }}
              onClick={() => {
                if (isVerseCurrentlyHidden) {
                  toggleRevealWord(i);
                } else {
                  onWordClick?.(verse, i);
                }
              }}
              onMouseEnter={(e: any) => {
                if (isVerseCurrentlyHidden && !isRevealed) {
                  e.currentTarget.style.filter = 'blur(0px)';
                  e.currentTarget.style.opacity = '1';
                }
              }}
              onMouseLeave={(e: any) => {
                if (isVerseCurrentlyHidden && !isRevealed) {
                  e.currentTarget.style.filter = 'blur(6px)';
                  e.currentTarget.style.opacity = '0.25';
                }
              }}
              className={cn(
                "rounded-xl px-1.5 py-0.5 cursor-pointer transition-colors duration-200 inline-block",
                isHidden
                  ? "opacity-25 bg-muted hover:bg-violet-500/15"
                  : "hover:text-primary hover:bg-primary/10"
              )}
              style={isHidden ? { filter: 'blur(6px)' } : {}}
              title={isVerseCurrentlyHidden ? "اضغط لكشف الكلمة" : "انقر لمعرفة التحليل اللغوي"}
            >
              {searchQuery ? highlightMatch(word, searchQuery) : word}{' '}
            </motion.span>
          );
        })}
      </p>
      <div className={cn("mt-7 pt-6 border-t flex flex-col gap-5", isCinematicFocus ? "border-white/10" : "border-border/70")}>
        {!isComparisonMode ? (
          <div className="flex flex-col gap-3 max-w-3xl text-right">
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-xl bento-pastel-mint border flex items-center justify-center shrink-0 mt-0.5">
                <Info className="w-3.5 h-3.5" />
              </div>
              <p className={cn("text-sm leading-relaxed font-medium", isCinematicFocus ? "text-white/80" : "text-muted-foreground", isVerseCurrentlyHidden && "blur-sm hover:blur-none transition-all duration-300")}>{verse.tafseer}</p>
            </div>
            {verse.translation && (
              <div className={cn("flex items-start gap-3 border-t pt-3", isCinematicFocus ? "border-white/10" : "border-border/60")} dir={selectedTranslation?.lang === 'ur' ? 'rtl' : 'ltr'}>
                <div className="w-7 h-7 rounded-xl bento-pastel-sky border flex items-center justify-center shrink-0 mt-0.5">
                  <Languages className="w-3.5 h-3.5" />
                </div>
                <p className={cn("text-xs sm:text-sm font-semibold leading-relaxed", isCinematicFocus ? "text-white/70" : "text-foreground/80")}>{verse.translation}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-right w-full">
            {/* Column 1: Primary Interpretation */}
            <div className="flex flex-col gap-3.5 p-5 rounded-2xl bg-muted/50 border border-border">
              <div className="flex items-center gap-2 pb-2 border-b border-border/70">
                <span className="w-2 h-2 rounded-full bg-primary" />
                <span className="text-[11px] font-black text-foreground">التفسير والترجمة الأساسية</span>
              </div>

              <div className="flex items-start gap-3">
                <Info className="w-4 h-4 text-primary mt-1 shrink-0" />
                <div>
                  <p className="text-[10px] font-bold text-muted-foreground mb-1">تفسير الآية</p>
                  <p className={cn("text-foreground/85 text-xs leading-relaxed font-tajawal", isVerseCurrentlyHidden && "blur-sm hover:blur-none transition-all duration-300")}>{verse.tafseer}</p>
                </div>
              </div>

              {verse.translation && (
                <div className="flex items-start gap-3 border-t border-border/60 pt-3" dir={selectedTranslation?.lang === 'ur' ? 'rtl' : 'ltr'}>
                  <Languages className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-1 shrink-0" />
                  <div className="text-right">
                    <p className="text-[10px] font-bold text-muted-foreground mb-1">الترجمة ({selectedTranslation?.name})</p>
                    <p className="text-foreground/80 text-xs font-semibold leading-relaxed">{verse.translation}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Column 2: Secondary Interpretation (Comparison) */}
            <div className="flex flex-col gap-3.5 p-5 rounded-2xl bento-pastel-amber border">
              <div className="flex items-center gap-2 pb-2 border-b border-current/15">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="text-[11px] font-black">المقارنة الجانبية</span>
              </div>

              <div className="flex items-start gap-3">
                <Info className="w-4 h-4 mt-1 shrink-0 opacity-80" />
                <div>
                  <p className="text-[10px] font-bold opacity-75 mb-1">التفسير المقارن ({selectedSecondaryTafseerName})</p>
                  <p className={cn("text-xs leading-relaxed font-tajawal", isVerseCurrentlyHidden && "blur-sm hover:blur-none transition-all duration-300")}>{verse.secondaryTafseer || "لا يوجد تفسير مقارن متوفر"}</p>
                </div>
              </div>

              {verse.secondaryTranslation && (
                <div className="flex items-start gap-3 border-t border-current/15 pt-3" dir={selectedSecondaryTranslation?.lang === 'ur' ? 'rtl' : 'ltr'}>
                  <Languages className="w-4 h-4 mt-1 shrink-0 opacity-80" />
                  <div className="text-right">
                    <p className="text-[10px] font-bold opacity-75 mb-1">الترجمة المقارنة ({selectedSecondaryTranslation?.name})</p>
                    <p className="text-xs font-semibold leading-relaxed">{verse.secondaryTranslation}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Actions Row */}
        <div className={cn("flex flex-wrap items-center justify-between gap-2.5 pt-4 border-t w-full", isCinematicFocus ? "border-white/10" : "border-border/60")}>
          <div className="flex flex-wrap items-center gap-2">
            {/* Smart AI Tafseer Companion Trigger Button */}
            <button
              onClick={(e: any) => { e.stopPropagation(); onChatClick?.(verse); }}
              className="px-4 py-2 rounded-full bento-pastel-lavender border hover:opacity-90 transition-all flex items-center gap-2 text-xs font-black cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>رفيق التدبر والتفسير الذكي</span>
            </button>

            {/* Cinematic Focus Mode Button */}
            <button
              onClick={(e: any) => { e.stopPropagation(); setIsCinematicFocus(!isCinematicFocus); }}
              className={cn(
                "px-4 py-2 rounded-full transition-all flex items-center gap-2 text-xs font-bold border cursor-pointer",
                isCinematicFocus
                  ? "bento-lime-pill border-transparent"
                  : "bg-muted/70 text-foreground/80 border-border hover:bg-muted hover:text-foreground"
              )}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isCinematicFocus ? 'إغلاق التركيز' : 'وضع التركيز'}</span>
            </button>

            {/* Local Hide/Reveal Mode Toggle Button */}
            <button
              onClick={(e: any) => {
                e.stopPropagation();
                if (isHideRevealMode) {
                  setIsLocalRevealedOverride(!isLocalRevealedOverride);
                } else {
                  setIsLocalHideActive(!isLocalHideActive);
                }
              }}
              className={cn(
                "px-4 py-2 rounded-full transition-all flex items-center gap-2 text-xs font-bold border cursor-pointer",
                isVerseCurrentlyHidden
                  ? "bento-pastel-lavender border"
                  : isCinematicFocus
                  ? "bg-white/10 text-white border-white/15"
                  : "bg-muted/70 text-foreground/80 border-border hover:bg-muted hover:text-foreground"
              )}
              title={isHideRevealMode ? "كشف الآية كاملة للمطابقة" : "إخفاء هذه الآية لاختبار الحفظ"}
            >
              {isVerseCurrentlyHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{isVerseCurrentlyHidden ? "كشف الآية" : "إخفاء الآية"}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={(e: any) => { e.stopPropagation(); onShare?.(verse); }}
              className={cn(
                "px-3.5 py-2 rounded-full border transition-all flex items-center gap-1.5 text-xs font-bold cursor-pointer",
                isCinematicFocus
                  ? "bg-white/10 text-white border-white/15"
                  : "bg-muted/70 border-border text-foreground/80 hover:border-primary/40 hover:text-primary"
              )}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>بطاقة</span>
            </button>
            <button
              onClick={(e: any) => { e.stopPropagation(); onBookmark?.(verse); }}
              aria-label="حفظ الآية"
              className={cn(
                "w-9 h-9 rounded-full border flex items-center justify-center transition-all cursor-pointer",
                isBookmarked
                  ? "bg-primary text-primary-foreground border-primary"
                  : isCinematicFocus
                  ? "bg-white/10 text-white border-white/15"
                  : "bg-muted/70 border-border text-muted-foreground hover:text-primary"
              )}
            >
              <BookmarkCheck className={cn("w-4 h-4", isBookmarked && "fill-current")} />
            </button>
            <button
              onClick={handleCopy}
              aria-label="نسخ الآية"
              className={cn(
                "w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer",
                isCinematicFocus
                  ? "bg-white/10 text-white border-white/15"
                  : "bg-muted/70 border-border text-muted-foreground hover:text-foreground"
              )}
            >
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
});
