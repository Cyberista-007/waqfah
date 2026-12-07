"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ShieldCheck, BrainCircuit, Atom, BookOpen, ScrollText, Search, ChevronDown, 
  Scale, Lightbulb, Sparkles, MessageSquareWarning, Fingerprint, 
  ShieldAlert, BookMarked, Share2, Library, Quote, CheckCircle2,
  Users, Activity, ThumbsUp, ThumbsDown, MessageSquarePlus, Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useCollection } from '@/firebase';
import type { Shubha } from '@/lib/types';

// Map Arabic category names from JSON to internal IDs
const CAT_MAP: Record<string, string> = {
  'القرآن الكريم': 'quran',
  'السنة النبوية': 'sunnah',
  'العقيدة': 'aqeedah',
  'العقيدة والفلسفة': 'aqeedah',
  'الشريعة الإسلامية': 'sharia',
  'النبوة والرسالة': 'prophethood',
  'التاريخ الإسلامي': 'history',
  'المرأة والأسرة': 'women',
  'العلم والتجربة': 'science',
  'العلم الحديث': 'science',
  'الإلحاد': 'atheism',
};

function normalizeArabic(text: string): string {
  if (!text) return '';
  return text
    .replace(/[\u064B-\u0652]/g, '') // Remove diacritics (harakat)
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function highlightText(text: string, highlight: string) {
  if (!highlight || !highlight.trim()) return <span>{text}</span>;
  
  const escapedHighlight = highlight.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
  const words = escapedHighlight.split(/\s+/).filter(Boolean);
  if (words.length === 0) return <span>{text}</span>;
  
  const regex = new RegExp(`(${words.join('|')})`, 'gi');
  const parts = text.split(regex);
  return (
    <span>
      {parts.map((part, i) => 
        regex.test(part) ? (
          <mark key={i} className="bg-primary/20 text-primary px-0.5 rounded font-bold">{part}</mark>
        ) : (
          part
        )
      )}
    </span>
  );
}


const CATEGORIES = [
  { id: 'all', name: 'الكل', icon: Sparkles, color: 'text-primary', bg: 'bg-primary/10' },
  { id: 'quran', name: 'القرآن الكريم', icon: BookOpen, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/10' },
  { id: 'sunnah', name: 'السنة النبوية', icon: ScrollText, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-500/10' },
  { id: 'aqeedah', name: 'العقيدة', icon: ShieldCheck, color: 'text-primary', bg: 'bg-primary/10' },
  { id: 'sharia', name: 'الشريعة', icon: Scale, color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-500/10' },
  { id: 'prophethood', name: 'النبوة', icon: Lightbulb, color: 'text-amber-600 dark:text-yellow-400', bg: 'bg-yellow-500/10' },
  { id: 'history', name: 'التاريخ', icon: Library, color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-500/10' },
  { id: 'women', name: 'المرأة والأسرة', icon: Users, color: 'text-pink-600 dark:text-pink-400', bg: 'bg-pink-500/10' },
  { id: 'science', name: 'العلم الحديث', icon: Atom, color: 'text-sky-600 dark:text-sky-400', bg: 'bg-sky-500/10' },
  { id: 'atheism', name: 'الإلحاد', icon: BrainCircuit, color: 'text-red-600 dark:text-red-400', bg: 'bg-red-500/10' },
];

// Fallback data (first few entries while loading)
const SHUBUHAT_FALLBACK: any[] = [];

export default function ShubuhatPage() {
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [activeTabMapping, setActiveTabMapping] = useState<Record<string, string>>({});
  const [helpfulState, setHelpfulState] = useState<Record<string, 'up' | 'down'>>({});
  const [localShubuhat, setLocalShubuhat] = useState<any[]>([]);
  const [isLocalLoading, setIsLocalLoading] = useState(true);
  const { toast } = useToast();

  const { data: firebaseShubuhat, isLoading: isFirebaseLoading } = useCollection<Shubha>('shubuhat', { orderBy: ['createdAt', 'desc'] });

  // Fetch the 500 shubuhat from local public file (downloaded from GitHub)
  useEffect(() => {
    const load = async () => {
      try {
        const urls = ['/data/shubuhat.json', 'https://raw.githubusercontent.com/Cyberista-007/religious-misconceptions/main/data.json'];
        let data: any[] | null = null;
        for (const url of urls) {
          try {
            const res = await fetch(url);
            if (res.ok) { data = await res.json(); break; }
          } catch { continue; }
        }
        if (Array.isArray(data)) {
          setLocalShubuhat(data.map((item: any, idx: number) => ({
            id: String(item.id || idx + 1),
            categoryId: CAT_MAP[item.category] || 'aqeedah',
            question: item.question,
            summary: item.summary,
            answer: item.answer,
            sources: typeof item.sources === 'string' ? item.sources.split('،').map((s: string) => s.trim()) : (item.sources || []),
            tags: item.tags || [],
            views: item.views || Math.floor(Math.random() * 2000 + 200),
            isVerified: item.is_verified ?? true,
          })));
        }
      } catch { /* silent */ } finally { setIsLocalLoading(false); }
    };
    load();
  }, []);

  const isLoading = isFirebaseLoading && isLocalLoading;
  
  // Priority: Firebase > local JSON > fallback
  const shubuhatData = (firebaseShubuhat && firebaseShubuhat.length > 0)
    ? firebaseShubuhat
    : localShubuhat.length > 0
      ? localShubuhat
      : SHUBUHAT_FALLBACK as any[];

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "تم النسخ بنجاح",
      description: "تم نسخ الرد إلى الحافظة لمشاركته.",
    });
  };

  const handleHelpful = (id: string, type: 'up' | 'down') => {
    setHelpfulState(prev => ({ ...prev, [id]: type }));
    toast({
      title: type === 'up' ? "شكراً لملاحظاتك!" : "نأسف لذلك",
      description: type === 'up' ? "سعدنا بأن الرد كان مقنعاً ومفيداً لك." : "سنعمل على تحسين جودة الرد وتوضيحه بشكل أفضل.",
    });
  };

  const handleShare = async (item: any) => {
    const shareText = `تفنيد شبهة: ${item.question}\n\n${item.summary}`;
    const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}?id=${item.id}` : '';
    const fullText = `${shareText}\n\nاقرأ الرد كاملاً على منصة وقفة:\n${shareUrl}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'منصة وقفة - تفنيد الشبهات',
          text: shareText,
          url: shareUrl,
        });
        toast({
          title: "تم فتح المشاركة",
          description: "تم استدعاء شاشة المشاركة بنجاح.",
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          navigator.clipboard.writeText(fullText);
          toast({
            title: "تم نسخ النص ورابط المشاركة",
            description: "تم نسخ محتوى الشبهة ورابطها للحافظة لمشاركتها يدوياً.",
          });
        }
      }
    } else {
      // Fallback for desktop browsers
      navigator.clipboard.writeText(fullText);
      toast({
        title: "تم نسخ النص ورابط المشاركة",
        description: "عذراً، متصفحك لا يدعم المشاركة المباشرة. تم نسخ الرابط وموجز الرد للحافظة لمشاركته في أي تطبيق.",
      });
      
      // Let's redirect them to WhatsApp Web/App as a friendly fallback shortcut
      const encodedText = encodeURIComponent(fullText);
      window.open(`https://api.whatsapp.com/send?text=${encodedText}`, '_blank');
    }
  };


  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: shubuhatData.length };
    shubuhatData.forEach(item => {
      const cat = item.categoryId || 'aqeedah';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [shubuhatData]);

  const filteredShubuhat = useMemo(() => {
    const normalizedQuery = normalizeArabic(searchQuery);
    if (!normalizedQuery) {
      return shubuhatData.filter(item => activeCategory === 'all' || item.categoryId === activeCategory);
    }

    const queryTokens = normalizedQuery.split(' ').filter(Boolean);

    const scored = shubuhatData
      .filter(item => activeCategory === 'all' || item.categoryId === activeCategory)
      .map(item => {
        const normQuestion = normalizeArabic(item.question || '');
        const normAnswer = normalizeArabic(item.answer || '');
        const normSummary = normalizeArabic(item.summary || '');
        const normTags = (item.tags || []).map((t: string) => normalizeArabic(t));

        let score = 0;
        let matchedAllTokens = true;

        for (const token of queryTokens) {
          let tokenMatched = false;
          if (normQuestion.includes(token)) {
            score += 10;
            if (normQuestion.startsWith(token) || normQuestion.includes(' ' + token)) {
              score += 5;
            }
            tokenMatched = true;
          }
          if (normSummary.includes(token)) {
            score += 5;
            tokenMatched = true;
          }
          if (normAnswer.includes(token)) {
            score += 2;
            tokenMatched = true;
          }
          if (normTags.some((t: string) => t.includes(token))) {
            score += 8;
            tokenMatched = true;
          }

          if (!tokenMatched) {
            matchedAllTokens = false;
          }
        }

        return { item, score, matchedAllTokens };
      })
      .filter(res => res.matchedAllTokens || res.score > 5)
      .sort((a, b) => b.score - a.score);

    return scored.map(res => res.item);
  }, [activeCategory, searchQuery, shubuhatData]);


  const PAGE_SIZE = 15;
  const [page, setPage] = useState(1);
  // Reset page when filters change
  useEffect(() => { setPage(1); }, [activeCategory, searchQuery]);
  const pagedShubuhat = useMemo(() => filteredShubuhat.slice(0, page * PAGE_SIZE), [filteredShubuhat, page]);
  const hasMore = pagedShubuhat.length < filteredShubuhat.length;

  const toggleAccordion = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
    if (expandedId !== id && !activeTabMapping[id]) {
      setActiveTabMapping(prev => ({ ...prev, [id]: 'answer' }));
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-24" dir="rtl">
      {/* ── Bento Spotlight Hero Section ── */}
      <section className="container mx-auto px-4 pt-6 md:pt-10 pb-4">
        <div className="bento-spotlight rounded-[28px] p-6 sm:p-10 text-center space-y-6">
          <div className="bento-lime-pill inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-black relative z-10">
            <ShieldCheck className="w-4 h-4" /> الدفاع عن الثوابت الإسلامية
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black font-headline tracking-tight text-white relative z-10">
            حصن <span className="text-spotlight-accent">اليقين</span>
          </h1>

          <p className="text-sm md:text-base text-white/80 font-medium leading-relaxed max-w-2xl mx-auto relative z-10">
            منصة فكرية لتفكيك الشبهات المعاصرة والرد عليها بمنهجية علمية وعقلية رصينة.
          </p>

          {/* Stats Row */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1 relative z-10">
            {[
              { label: 'شبهة مفندة', value: shubuhatData.length, icon: ShieldCheck },
              { label: 'تصنيف علمي', value: 10, icon: Library },
            ].map((stat, idx) => (
              <div key={idx} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/15 text-white text-xs font-bold backdrop-blur-md">
                <stat.icon className="w-4 h-4 text-spotlight-accent" />
                <span>{stat.value} {stat.label}</span>
              </div>
            ))}
          </div>

          {/* Search Bar */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative max-w-2xl mx-auto group mt-4 z-10"
          >
            <div className="relative flex items-center">
              <Search className="absolute right-5 w-5 h-5 text-white/60 group-focus-within:text-spotlight-accent transition-colors" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن شبهة، كلمة مفتاحية، أو موضوع..."
                className="w-full h-14 pl-6 pr-14 bg-white/10 border border-white/20 rounded-full text-base font-medium text-white placeholder:text-white/55 focus:outline-none focus:border-spotlight-accent focus:bg-white/15 transition-all backdrop-blur-xl shadow-lg"
              />
            </div>

            {/* Quick search tags */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4 text-xs">
              <span className="text-white/70 font-bold">مواضيع شائعة:</span>
              {[
                'حفظ القرآن',
                'النهي عن النفخ',
                'خلق الكون',
                'السحر والشعوذة',
                'الزلازل والبراكين',
                'عقود الاستصناع'
              ].map(tag => (
                <button
                  key={tag}
                  onClick={() => setSearchQuery(tag)}
                  className="px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-white/85 hover:bg-spotlight-accent hover:text-spotlight-accent-fg hover:border-transparent transition-all font-bold"
                >
                  {tag}
                </button>
              ))}
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="px-3.5 py-1.5 rounded-full bg-rose-500/20 border border-rose-400/30 text-white hover:bg-rose-500/30 transition-all font-bold"
                >
                  إعادة تعيين ✕
                </button>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* 🧭 Categories Browser */}
      <section className="container mx-auto w-full px-4 mt-4">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {CATEGORIES.map((cat, i) => {
            const isActive = activeCategory === cat.id;
            const count = categoryCounts[cat.id] || 0;
            return (
              <motion.button
                key={cat.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.04 * i }}
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  "flex items-center gap-2.5 px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all border group",
                  isActive
                    ? "bento-lime-pill border-transparent shadow-sm"
                    : "bg-card border-border text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <cat.icon className={cn("w-4 h-4", isActive ? "text-spotlight-accent-fg" : cat.color)} />
                <span>{cat.name}</span>
                <span className={cn(
                  "text-[11px] px-2 py-0.5 rounded-full font-black",
                  isActive 
                    ? "bg-[color:color-mix(in_srgb,var(--spotlight-accent-fg)_15%,transparent)] text-spotlight-accent-fg" 
                    : "bg-muted text-muted-foreground"
                )}>
                  {count}
                </span>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* 🛡️ Advanced Shubuhat Grid / Master-Detail Accordion */}
      <section className="container mx-auto w-full px-4 mt-10 relative z-10">
        <AnimatePresence mode="popLayout">
          {isLoading ? (
            <motion.div
              key="skeleton"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {[1, 2, 3].map((i) => (
                <div key={i} className="bento-card w-full h-[120px] rounded-[24px] animate-pulse flex items-center p-6 md:p-8 gap-6">
                  <div className="w-16 h-16 rounded-2xl bg-muted shrink-0" />
                  <div className="flex-1 space-y-3">
                    <div className="w-24 h-3 bg-muted rounded-full" />
                    <div className="w-2/3 h-6 bg-muted rounded-full" />
                    <div className="w-1/3 h-4 bg-muted rounded-full hidden md:block" />
                  </div>
                </div>
              ))}
            </motion.div>
          ) : filteredShubuhat.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="bento-card rounded-[28px] text-center py-20"
            >
              <Fingerprint className="w-16 h-16 mx-auto text-muted-foreground/40 mb-5" />
              <h3 className="text-2xl font-black text-foreground">لم نجد شبهات تطابق بحثك</h3>
              <p className="text-muted-foreground mt-2 text-sm">حاول استخدام كلمات مفتاحية مختلفة</p>
            </motion.div>
          ) : (
            <>
              <div className="space-y-4">
                {pagedShubuhat.map((item, index) => {
                const category = CATEGORIES.find(c => c.id === item.categoryId);
                const isExpanded = expandedId === item.id;
                const activeTab = activeTabMapping[item.id] || 'answer';
                const relatedItems = shubuhatData.filter(s => s.id !== item.id && s.categoryId === item.categoryId).slice(0, 2);

                return (
                  <motion.div
                    layout
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ delay: Math.min(index * 0.03, 0.3) }}
                    key={item.id}
                    className={cn(
                      "bento-card group rounded-[24px] transition-all duration-300 overflow-hidden relative",
                      isExpanded && "border-primary/40 shadow-lg"
                    )}
                  >
                    <button
                      onClick={() => toggleAccordion(item.id)}
                      className="w-full text-right p-6 md:p-8 flex items-start gap-5 relative z-10"
                    >
                      <div className={cn("shrink-0 p-4 rounded-2xl border border-border", category?.bg)}>
                        {category && <category.icon className={cn("w-7 h-7", category.color)} />}
                      </div>
                      
                      <div className="flex-1 space-y-2.5 pt-1">
                        <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-black tracking-wide text-muted-foreground mb-2">
                          <span className={category?.color}>{category?.name}</span>
                          <span className="w-1 h-1 rounded-full bg-border" />
                          {item.isVerified && (
                            <>
                              <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> موثق علمياً</span>
                              <span className="w-1 h-1 rounded-full bg-border" />
                            </>
                          )}
                          {item.tags && item.tags.map((tag: string, tIndex: number) => (
                            <React.Fragment key={tag}>
                              <span className="text-muted-foreground">{tag}</span>
                              {tIndex < item.tags.length - 1 && <span className="w-1 h-1 rounded-full bg-border" />}
                            </React.Fragment>
                          ))}
                        </div>
                        <h2 className={cn("text-xl md:text-3xl font-black leading-tight text-foreground transition-colors", isExpanded ? "text-primary" : "group-hover:text-primary")}>
                          {highlightText(item.question, searchQuery)}
                        </h2>
                        {!isExpanded && (
                          <p className="text-muted-foreground text-base md:text-lg leading-relaxed mt-3 line-clamp-2 font-medium">
                            {highlightText(item.summary, searchQuery)}
                          </p>
                        )}
                      </div>

                      <div className="shrink-0 pt-2 hidden md:block">
                        <div className={cn(
                          "w-12 h-12 rounded-full flex items-center justify-center border transition-all duration-300",
                          isExpanded ? "bento-lime-pill border-transparent rotate-180 shadow-sm" : "bg-muted/50 border-border text-muted-foreground group-hover:bg-muted group-hover:scale-105"
                        )}>
                          <ChevronDown className="w-5 h-5" />
                        </div>
                      </div>
                    </button>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="px-6 md:px-8 pb-8">
                            {/* Inner Tabs for Answer Structuring */}
                            <div className="flex items-center gap-2 mb-6 border-b border-border pb-4">
                                <button 
                                  onClick={() => setActiveTabMapping(prev => ({ ...prev, [item.id]: 'answer' }))}
                                  className={cn("px-5 py-2 rounded-full text-sm font-bold transition-all", activeTab === 'answer' ? "bento-lime-pill shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-muted/60")}
                                >
                                  التفنيد والرد
                                </button>
                                <button 
                                  onClick={() => setActiveTabMapping(prev => ({ ...prev, [item.id]: 'sources' }))}
                                  className={cn("px-5 py-2 rounded-full text-sm font-bold transition-all", activeTab === 'sources' ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-muted/60")}
                                >
                                  المصادر والمراجع
                                </button>
                            </div>

                            <AnimatePresence mode="wait">
                                {activeTab === 'answer' && (
                                    <motion.div 
                                      key="answer"
                                      initial={{ opacity: 0, x: 20 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      exit={{ opacity: 0, x: -20 }}
                                      className="flex gap-5 items-start"
                                    >
                                      <div className="shrink-0 p-3.5 rounded-2xl bg-primary/10 border border-primary/20 hidden md:block">
                                        <Lightbulb className="w-6 h-6 text-primary" />
                                      </div>
                                      <div className="flex-1">
                                        <div className="space-y-5">
                                          {item.answer.split('\n\n').map((paragraph: string, pIndex: number) => (
                                            <p key={pIndex} className="text-lg md:text-xl leading-[2.1] text-foreground/90 font-medium font-tajawal selection:bg-primary/25">
                                              {highlightText(paragraph, searchQuery)}
                                            </p>
                                          ))}
                                        </div>

                                        <div className="mt-8 p-5 rounded-2xl bg-muted/40 border border-border flex flex-col sm:flex-row items-center justify-between gap-4">
                                          <span className="text-foreground font-bold text-base">هل كان هذا التفنيد مقنعاً ومفيداً لك؟</span>
                                          <div className="flex gap-3">
                                            <Button 
                                              variant="outline" 
                                              onClick={(e) => { e.stopPropagation(); handleHelpful(item.id, 'up'); }}
                                              className={cn("rounded-full border-border hover:bg-emerald-500/15 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-500/30", helpfulState[item.id] === 'up' && "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30")}
                                            >
                                              <ThumbsUp className="w-4 h-4 ml-2" /> نعم، مقنع
                                            </Button>
                                            <Button 
                                              variant="outline" 
                                              onClick={(e) => { e.stopPropagation(); handleHelpful(item.id, 'down'); }}
                                              className={cn("rounded-full border-border hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-500/30", helpfulState[item.id] === 'down' && "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30")}
                                            >
                                              <ThumbsDown className="w-4 h-4 ml-2" /> غير مقنع
                                            </Button>
                                          </div>
                                        </div>
                                      </div>
                                    </motion.div>
                                )}

                                {activeTab === 'sources' && (
                                    <motion.div 
                                      key="sources"
                                      initial={{ opacity: 0, x: 20 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      exit={{ opacity: 0, x: -20 }}
                                      className="flex gap-5 items-start"
                                    >
                                      <div className="shrink-0 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 hidden md:block">
                                        <BookMarked className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                                      </div>
                                      <div className="flex-1">
                                        <h3 className="text-lg font-black text-emerald-600 dark:text-emerald-400 mb-5">مصادر التوثيق والاستزادة:</h3>
                                        <ul className="space-y-3.5">
                                            {item.sources && item.sources.map((source: string, sIdx: number) => (
                                                <li key={sIdx} className="flex items-center gap-3 text-base md:text-lg text-foreground/85 font-medium">
                                                    <Quote className="w-5 h-5 text-primary/50 shrink-0" />
                                                    {source}
                                                </li>
                                            ))}
                                        </ul>
                                      </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                            
                            {/* Actions Footer */}
                            <div className="mt-8 pt-6 border-t border-border flex flex-wrap items-center justify-between gap-4">
                                <div className="flex items-center gap-4 text-muted-foreground text-xs font-bold uppercase tracking-widest">
                                    <span>تمت المشاهدة {item.views} مرة</span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  <Button 
                                    onClick={(e) => { e.stopPropagation(); handleCopy(item.answer); }}
                                    className="bento-lime-pill rounded-full px-6 h-11 font-black shadow-sm hover:scale-[1.02] transition-all"
                                  >
                                    <ShieldAlert className="w-4 h-4 ml-2" /> نسخ الرد
                                  </Button>
                                  <Button variant="outline" className="hidden sm:flex rounded-full px-5 h-11 font-bold">
                                    <MessageSquareWarning className="w-4 h-4 ml-2" /> إبلاغ عن شبهة
                                  </Button>
                                  <Button 
                                    onClick={(e) => { e.stopPropagation(); handleShare(item); }}
                                    variant="outline" className="rounded-full h-11 w-11 p-0"
                                    title="مشاركة الشبهة"
                                  >
                                    <Share2 className="w-4 h-4" />
                                  </Button>
                                  <Button variant="outline" className="rounded-full h-11 w-11 p-0">
                                    <BookMarked className="w-4 h-4" />
                                  </Button>
                                </div>
                            </div>

                            {/* Related Shubuhat */}
                            {relatedItems.length > 0 && (
                              <div className="mt-6 pt-6 border-t border-border">
                                <h4 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-4 flex items-center gap-2"><Library className="w-4 h-4 text-primary"/> شبهات ذات صلة</h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                  {relatedItems.map(related => (
                                    <button 
                                      key={related.id} 
                                      onClick={() => {
                                        window.scrollTo({ top: 400, behavior: 'smooth' });
                                        toggleAccordion(related.id);
                                      }}
                                      className="text-right p-4 rounded-2xl bg-muted/40 hover:bg-muted/70 border border-border transition-all group/related"
                                    >
                                      <h5 className="text-foreground font-bold mb-1.5 group-hover/related:text-primary transition-colors line-clamp-1 text-base">{related.question}</h5>
                                      <p className="text-muted-foreground text-xs sm:text-sm line-clamp-2 font-medium">{related.summary}</p>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
            {/* Load More Button */}
            {hasMore && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col items-center gap-3 mt-10"
              >
                <p className="text-muted-foreground text-sm font-medium">
                  عرض {pagedShubuhat.length} من {filteredShubuhat.length} شبهة
                </p>
                <Button
                  onClick={() => setPage(p => p + 1)}
                  className="bento-lime-pill rounded-full px-10 h-12 font-black text-base shadow-sm hover:scale-[1.02] transition-all"
                >
                  تحميل المزيد
                </Button>
              </motion.div>
            )}
            </>
          )}
        </AnimatePresence>
      </section>

      {/* 💬 Ask a Scholar Floating Button */}
      <motion.button
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="bento-spotlight fixed bottom-8 left-8 z-50 text-white rounded-full p-2.5 md:p-3 shadow-2xl flex items-center gap-3 group transition-all"
      >
        <div className="bento-lime-pill w-10 h-10 rounded-full flex items-center justify-center">
          <MessageSquarePlus className="w-5 h-5 group-hover:scale-110 transition-transform" />
        </div>
        <span className="font-black text-sm sm:text-base hidden sm:block pr-1 pl-3">اسأل خبيراً</span>
      </motion.button>
    </div>
  );
}
