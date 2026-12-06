'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Book,
  Search,
  Mic,
  Heart,
  Share2,
  Sparkles,
  BookOpen,
  Quote,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Zap,
  RefreshCw,
  Copy,
  Trash2,
  Users,
  Volume2,
  Trophy,
  Check,
  X,
  Award,
  Loader2,
  FileText,
  Info,
  Library,
} from 'lucide-react';
import { ImanCardGenerator } from '@/components/iman-card-generator';
import { HadithMemorizer } from '@/components/hadith-memorizer';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { HADITH_SECTIONS_FALLBACK } from './hadith-data-hub';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

const HadithPageClient = dynamic(() => import('./[bookId]/HadithPageClient'), {
  ssr: false,
});
import {
  BADGES,
  HADITH_STATS,
  MAIN_BOOKS,
  NARRATORS,
  THEMATIC_TOPICS,
  TRIVIA_QUESTIONS,
  type FavoriteHadith,
  type Narrator,
} from './hadith-constants';

function normalizeArabic(text: string): string {
  return text
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/[أإآا]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}

function getHadithSnippet(text: string, query: string, maxLength = 110): string {
  const normalizedText = normalizeArabic(text);
  const normalizedQuery = normalizeArabic(query);
  const matchIdx = normalizedText.indexOf(normalizedQuery);
  if (matchIdx === -1) return text.substring(0, maxLength) + '...';

  const start = Math.max(0, matchIdx - 40);
  const end = Math.min(text.length, matchIdx + normalizedQuery.length + 60);
  let snippet = text.substring(start, end);
  if (start > 0) snippet = '...' + snippet;
  if (end < text.length) snippet = snippet + '...';
  return snippet;
}

function highlightSnippet(text: string, query: string) {
  if (!query) return text;
  const normalizedText = normalizeArabic(text);
  const normalizedQuery = normalizeArabic(query);
  const index = normalizedText.indexOf(normalizedQuery);
  if (index === -1) return text;

  let originalStart = 0;
  let normalizedIdx = 0;
  while (normalizedIdx < index && originalStart < text.length) {
    if (!/[\u064B-\u065F]/.test(text[originalStart])) {
      normalizedIdx++;
    }
    originalStart++;
  }
  let originalEnd = originalStart;
  let queryMatchedLen = 0;
  while (queryMatchedLen < normalizedQuery.length && originalEnd < text.length) {
    if (!/[\u064B-\u065F]/.test(text[originalEnd])) {
      queryMatchedLen++;
    }
    originalEnd++;
  }

  return (
    <>
      {text.substring(0, originalStart)}
      <span className="bg-primary/20 text-primary font-black px-1 rounded">
        {text.substring(originalStart, originalEnd)}
      </span>
      {text.substring(originalEnd)}
    </>
  );
}

type HadithTab = 'books' | 'favorites' | 'narrators' | 'notes' | 'about';

export default function HadithHubPage() {
  const pathname = usePathname();
  const { toast } = useToast();

  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<HadithTab>('books');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'chapters' | 'hadiths'>('chapters');
  const [showResults, setShowResults] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const voiceRecognitionRef = useRef<any>(null);

  const [isPlayingDaily, setIsPlayingDaily] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favorites, setFavorites] = useState<FavoriteHadith[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, number>>({});
  const [selectedNarrator, setSelectedNarrator] = useState<Narrator | null>(null);
  const [hadithNotes, setHadithNotes] = useState<
    Record<string, { note: string; hadithText: string; bookName: string; sectionId: string }>
  >({});

  const [globalHadiths, setGlobalHadiths] = useState<any[]>([]);
  const [loadingGlobalHadiths, setLoadingGlobalHadiths] = useState(false);

  // Trivia Challenge State
  const [triviaIndex, setTriviaIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showTriviaFeedback, setShowTriviaFeedback] = useState(false);
  const [triviaScore, setTriviaScore] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);

  // Daily Hadith State
  const [dailyHadith, setDailyHadith] = useState({
    text: 'إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى فمن كانت هجرته إلى الله ورسوله، فهجرته إلى الله ورسوله',
    book: 'صحيح البخاري',
    number: '1',
    grade: 'صحيح',
    bookId: 'bukhari',
  });

  // Handle SPA sub-routing for Electron
  const pathParts = pathname.split('/').filter(Boolean);
  const bookIdFromPath = pathParts.length > 1 ? pathParts[1] : null;

  const fetchRandomHadith = useCallback(async () => {
    setRefreshing(true);
    setIsPlayingDaily(false);
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    try {
      const bookIds = ['bukhari', 'muslim'];
      const randomBook = bookIds[Math.floor(Math.random() * bookIds.length)];
      const randomSection = Math.floor(Math.random() * 20) + 1;
      const res = await fetch(
        `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-${randomBook}/sections/${randomSection}.json`
      );
      const data = await res.json();
      if (data.hadiths && data.hadiths.length > 0) {
        const h = data.hadiths[Math.floor(Math.random() * data.hadiths.length)];
        setDailyHadith({
          text: h.text,
          book: randomBook === 'bukhari' ? 'صحيح البخاري' : 'صحيح مسلم',
          number: h.hadithnumber.toString(),
          grade: 'صحيح',
          bookId: randomBook,
        });
      }
    } catch (error) {
      console.error('Failed to fetch random hadith', error);
    }
    setRefreshing(false);
  }, []);

  useEffect(() => {
    setMounted(true);
    fetchRandomHadith();

    try {
      const storedFavs = localStorage.getItem('waqfah_hadith_favorites');
      if (storedFavs) setFavorites(JSON.parse(storedFavs));
    } catch {}

    try {
      const score = localStorage.getItem('waqfah_trivia_score');
      if (score) setTriviaScore(parseInt(score, 10));
      const count = localStorage.getItem('waqfah_trivia_answered');
      if (count) setAnsweredCount(parseInt(count, 10));
    } catch {}

    try {
      const progress: Record<string, number> = {};
      MAIN_BOOKS.forEach((book) => {
        const readVal = localStorage.getItem(`waqfah_read_chapters_${book.id}`);
        const readChapters = readVal ? JSON.parse(readVal) : [];
        const totalChapters = Object.keys(HADITH_SECTIONS_FALLBACK[book.id] || {}).length || 50;
        progress[book.id] = Math.min(100, Math.round((readChapters.length / totalChapters) * 100));
      });
      setProgressMap(progress);
    } catch {}
  }, [fetchRandomHadith]);

  useEffect(() => {
    try {
      const storedNotes = localStorage.getItem('waqfah_hadith_notes');
      if (storedNotes) setHadithNotes(JSON.parse(storedNotes));
    } catch {}
  }, [activeTab]);

  useEffect(() => {
    if (dailyHadith) {
      const found = favorites.some(
        (f) => f.bookId === dailyHadith.bookId && f.hadithnumber === parseInt(dailyHadith.number, 10)
      );
      setIsFavorite(found);
    }
  }, [dailyHadith, favorites]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const fetchGlobalHadithsForSearch = useCallback(async () => {
    if (globalHadiths.length > 0 || loadingGlobalHadiths) return;
    setLoadingGlobalHadiths(true);
    try {
      const [bukhariRes, muslimRes, riyadRes] = await Promise.all([
        fetch('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json', { cache: 'force-cache' }),
        fetch('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim.json', { cache: 'force-cache' }),
        fetch('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-riyadussaliheen.json', { cache: 'force-cache' }),
      ]);

      const [bukhariData, muslimData, riyadData] = await Promise.all([
        bukhariRes.ok ? bukhariRes.json() : null,
        muslimRes.ok ? muslimRes.json() : null,
        riyadRes.ok ? riyadRes.json() : null,
      ]);

      const list: any[] = [];
      bukhariData?.hadiths?.forEach((h: any) =>
        list.push({ ...h, bookId: 'bukhari', bookName: 'صحيح البخاري', pastel: 'bento-pastel-amber' })
      );
      muslimData?.hadiths?.forEach((h: any) =>
        list.push({ ...h, bookId: 'muslim', bookName: 'صحيح مسلم', pastel: 'bento-pastel-mint' })
      );
      riyadData?.hadiths?.forEach((h: any) =>
        list.push({ ...h, bookId: 'riyadussaliheen', bookName: 'رياض الصالحين', pastel: 'bento-pastel-lavender' })
      );
      setGlobalHadiths(list);
    } catch (e) {
      console.error('Failed to load global hadiths for search', e);
    } finally {
      setLoadingGlobalHadiths(false);
    }
  }, [globalHadiths.length, loadingGlobalHadiths]);

  useEffect(() => {
    if (searchMode === 'hadiths') {
      fetchGlobalHadithsForSearch();
    }
  }, [searchMode, fetchGlobalHadithsForSearch]);

  const matchingGlobalHadiths = useMemo(() => {
    if (!searchQuery || searchQuery.trim().length < 2) return [];
    const q = normalizeArabic(searchQuery.trim());
    return globalHadiths
      .filter((h: any) => {
        const text = normalizeArabic(h.text || h.arabic || '');
        const num = String(h.hadithnumber || h.number || '');
        return text.includes(q) || num.includes(q);
      })
      .slice(0, 30);
  }, [globalHadiths, searchQuery]);

  const globalResults = useMemo(() => {
    if (!searchQuery || searchQuery.length < 2) return [];
    const results: any[] = [];
    const normalizedQuery = normalizeArabic(searchQuery);

    Object.entries(HADITH_SECTIONS_FALLBACK).forEach(([bookId, sections]) => {
      Object.entries(sections).forEach(([sectionId, sectionName]) => {
        if (normalizeArabic(sectionName).includes(normalizedQuery)) {
          results.push({
            bookId,
            sectionId,
            sectionName,
            bookMeta: MAIN_BOOKS.find((b) => b.id === bookId),
          });
        }
      });
    });
    return results.slice(0, 12);
  }, [searchQuery]);

  const filteredFavorites = useMemo(() => {
    if (!searchQuery) return favorites;
    const q = normalizeArabic(searchQuery);
    return favorites.filter(
      (f) => normalizeArabic(f.text).includes(q) || normalizeArabic(f.bookName).includes(q)
    );
  }, [favorites, searchQuery]);

  const filteredNarrators = useMemo(() => {
    if (!searchQuery) return NARRATORS;
    const q = normalizeArabic(searchQuery);
    return NARRATORS.filter(
      (n) =>
        normalizeArabic(n.name).includes(q) ||
        normalizeArabic(n.title).includes(q) ||
        normalizeArabic(n.fullName).includes(q)
    );
  }, [searchQuery]);

  if (bookIdFromPath) {
    return <HadithPageClient params={Promise.resolve({ bookId: bookIdFromPath })} />;
  }

  const handleCopy = () => {
    const textToCopy = `«${dailyHadith.text}»\n\n📚 المصدر: ${dailyHadith.book}\n🔢 رقم الحديث: ${dailyHadith.number}\n\nتم النسخ من تطبيق "وقفة"`;
    navigator.clipboard.writeText(textToCopy);
    toast({ title: 'تم نسخ الحديث بنجاح', description: 'يمكنك الآن مشاركته مع أحبابك' });
  };

  const handleShare = async () => {
    const textToShare = `«${dailyHadith.text}»\n\n📚 المصدر: ${dailyHadith.book}\n🔢 رقم الحديث: ${dailyHadith.number}\n\nتمت المشاركة من تطبيق "وقفة"`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'حديث اليوم', text: textToShare });
      } catch {}
    } else {
      handleCopy();
    }
  };

  const toggleFavorite = () => {
    const nextFavorite = !isFavorite;
    setIsFavorite(nextFavorite);
    try {
      const stored = localStorage.getItem('waqfah_hadith_favorites');
      const globalFavs: FavoriteHadith[] = stored ? JSON.parse(stored) : [];
      const num = parseInt(dailyHadith.number, 10);
      const idx = globalFavs.findIndex((f) => f.bookId === dailyHadith.bookId && f.hadithnumber === num);

      if (idx > -1 && !nextFavorite) {
        globalFavs.splice(idx, 1);
      } else if (idx === -1 && nextFavorite) {
        globalFavs.push({
          bookId: dailyHadith.bookId,
          bookName: dailyHadith.book,
          hadithnumber: num,
          text: dailyHadith.text,
          grade: dailyHadith.grade,
          savedAt: Date.now(),
        });
      }
      localStorage.setItem('waqfah_hadith_favorites', JSON.stringify(globalFavs));
      setFavorites(globalFavs);

      const bookFavsKey = `fav_hadiths_${dailyHadith.bookId}`;
      const storedBookFavs = localStorage.getItem(bookFavsKey);
      let bookFavsList: number[] = storedBookFavs ? JSON.parse(storedBookFavs) : [];
      bookFavsList = nextFavorite
        ? bookFavsList.includes(num) ? bookFavsList : [...bookFavsList, num]
        : bookFavsList.filter((n) => n !== num);
      localStorage.setItem(bookFavsKey, JSON.stringify(bookFavsList));
    } catch (e) {
      console.error(e);
    }
    toast({
      title: nextFavorite ? 'تمت الإضافة للمفضلة' : 'تمت الإزالة من المفضلة',
      duration: 1500,
    });
  };

  const removeFavorite = (fav: FavoriteHadith) => {
    const nextGlobal = favorites.filter(
      (f) => !(f.bookId === fav.bookId && f.hadithnumber === fav.hadithnumber)
    );
    setFavorites(nextGlobal);
    localStorage.setItem('waqfah_hadith_favorites', JSON.stringify(nextGlobal));
    try {
      const bookFavsKey = `fav_hadiths_${fav.bookId}`;
      const storedBookFavs = localStorage.getItem(bookFavsKey);
      if (storedBookFavs) {
        const bookFavs: number[] = JSON.parse(storedBookFavs);
        localStorage.setItem(
          bookFavsKey,
          JSON.stringify(bookFavs.filter((num) => num !== fav.hadithnumber))
        );
      }
    } catch {}
    toast({ title: 'تمت إزالة الحديث من المفضلة', variant: 'destructive' });
  };

  const deleteNote = (key: string) => {
    const nextNotes = { ...hadithNotes };
    delete nextNotes[key];
    setHadithNotes(nextNotes);
    localStorage.setItem('waqfah_hadith_notes', JSON.stringify(nextNotes));
    toast({ title: 'تم حذف الملاحظة بنجاح' });
  };

  const togglePlayDaily = () => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      toast({ title: 'البث الصوتي غير مدعوم في متصفحك' });
      return;
    }
    if (isPlayingDaily) {
      window.speechSynthesis.cancel();
      setIsPlayingDaily(false);
    } else {
      setIsPlayingDaily(true);
      const utterance = new SpeechSynthesisUtterance(dailyHadith.text.replace(/«|»/g, ''));
      utterance.lang = 'ar-SA';
      const arVoice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith('ar'));
      if (arVoice) utterance.voice = arVoice;
      utterance.onend = () => setIsPlayingDaily(false);
      utterance.onerror = () => setIsPlayingDaily(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleAnswer = (optionIdx: number) => {
    if (showTriviaFeedback) return;
    setSelectedOption(optionIdx);
    setShowTriviaFeedback(true);
    const isCorrect = optionIdx === TRIVIA_QUESTIONS[triviaIndex].correct;

    let nextScore = triviaScore;
    if (isCorrect) {
      nextScore += 10;
      setTriviaScore(nextScore);
      localStorage.setItem('waqfah_trivia_score', nextScore.toString());
      toast({ title: 'إجابة صحيحة! 🎉', description: '+10 نقاط إضافية في رصيدك المعرفي', duration: 2000 });
    } else {
      toast({
        title: 'إجابة خاطئة ❌',
        description: `الإجابة الصحيحة هي: ${TRIVIA_QUESTIONS[triviaIndex].options[TRIVIA_QUESTIONS[triviaIndex].correct]}`,
        variant: 'destructive',
        duration: 3000,
      });
    }
    const nextAnswered = answeredCount + 1;
    setAnsweredCount(nextAnswered);
    localStorage.setItem('waqfah_trivia_answered', nextAnswered.toString());
  };

  const handleNextQuestion = () => {
    setSelectedOption(null);
    setShowTriviaFeedback(false);
    setTriviaIndex((prev) => (prev + 1) % TRIVIA_QUESTIONS.length);
  };

  const handleVoiceSearch = () => {
    if (isListening) {
      voiceRecognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      toast({ title: 'متصفحك لا يدعم البحث الصوتي', variant: 'destructive' });
      return;
    }
    const recognition = new SpeechRecognitionAPI();
    voiceRecognitionRef.current = recognition;
    recognition.lang = 'ar-SA';
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (e: any) => {
      const transcript = e.results[0][0].transcript;
      setSearchQuery(transcript);
      setShowResults(transcript.length > 1);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const tabs: { id: HadithTab; label: string; icon: any; count?: number }[] = [
    { id: 'books', label: 'دواوين السنة', icon: Library, count: MAIN_BOOKS.length },
    { id: 'favorites', label: 'المفضلة', icon: Heart, count: favorites.length },
    { id: 'narrators', label: 'رواة الحديث', icon: Users, count: NARRATORS.length },
    { id: 'notes', label: 'تأملاتي', icon: FileText, count: Object.keys(hadithNotes).length },
    { id: 'about', label: 'عن الموسوعة', icon: Info },
  ];

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-background text-foreground pb-24" dir="rtl">
      <div className="container mx-auto max-w-7xl px-3 sm:px-6 pt-5 md:pt-7 space-y-6">
        {/* ─── 1. TOP COMMAND & SEARCH BENTO BAR ─── */}
        <section className="bento-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-40">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bento-pastel-mint border flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black font-headline text-foreground tracking-tight">
                  موسوعة الحديث النبوي
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold">
                  <Sparkles className="w-3 h-3" />
                  كنوز الوحي
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                دواوين السنة النبوية المطهرة — بحث، تصفح، حفظ، وتأملات
              </p>
            </div>
          </div>

          {/* Smart Search Bar */}
          <div className="flex-1 w-full lg:max-w-xl relative">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowResults(e.target.value.trim().length > 1);
                  }}
                  placeholder={
                    activeTab === 'books'
                      ? 'ابحث في الأبواب أو نصوص الأحاديث...'
                      : activeTab === 'favorites'
                      ? 'ابحث في أحاديثك المحفوظة...'
                      : activeTab === 'narrators'
                      ? 'ابحث عن راوٍ بالاسم أو اللقب...'
                      : activeTab === 'notes'
                      ? 'ابحث في ملاحظاتك وتأملاتك...'
                      : 'ابحث...'
                  }
                  className="w-full h-11 pr-11 pl-11 rounded-full bg-background border border-border text-sm font-medium text-foreground placeholder:text-muted-foreground focus:border-primary outline-none transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setShowResults(false);
                    }}
                    className="absolute left-11 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                    aria-label="مسح البحث"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleVoiceSearch}
                  className={cn(
                    'absolute left-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center transition-all',
                    isListening
                      ? 'bg-rose-500 text-white animate-pulse'
                      : 'bg-muted/70 text-muted-foreground hover:text-primary'
                  )}
                  title="بحث صوتي"
                >
                  <Mic className="w-3.5 h-3.5" />
                </button>
              </div>

              {activeTab === 'books' && (
                <div className="hidden sm:flex items-center bg-muted/60 p-1 rounded-full border border-border shrink-0">
                  <button
                    type="button"
                    onClick={() => setSearchMode('chapters')}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-bold transition-all',
                      searchMode === 'chapters'
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    الأبواب
                  </button>
                  <button
                    type="button"
                    onClick={() => setSearchMode('hadiths')}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1',
                      searchMode === 'hadiths'
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <span>الأحاديث</span>
                    {loadingGlobalHadiths && <Loader2 className="w-3 h-3 animate-spin" />}
                  </button>
                </div>
              )}
            </div>

            {/* Search Dropdown */}
            <AnimatePresence>
              {showResults && activeTab === 'books' && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  className="bento-card absolute top-full left-0 right-0 mt-2.5 p-4 shadow-2xl z-50 max-h-[420px] overflow-y-auto"
                >
                  {searchMode === 'chapters' ? (
                    globalResults.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground text-xs font-bold">
                        لم نجد أبواباً تطابق بحثك. جرّب التبديل إلى «الأحاديث».
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-muted-foreground px-2 pb-1">
                          نتائج الأبواب ({globalResults.length})
                        </div>
                        {globalResults.map((res: any) => (
                          <Link
                            key={`${res.bookId}-${res.sectionId}`}
                            href={`/hadith/${res.bookId}?section=${res.sectionId}`}
                            className="flex items-center justify-between p-3 rounded-2xl hover:bg-muted/60 border border-transparent hover:border-border transition-all group"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={cn(
                                  'w-9 h-9 rounded-xl border flex items-center justify-center font-black text-xs shrink-0',
                                  res.bookMeta?.pastel || 'bento-pastel-sky'
                                )}
                              >
                                {res.sectionId}
                              </span>
                              <div>
                                <div className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                                  {res.sectionName}
                                </div>
                                <div className="text-[11px] text-muted-foreground">
                                  {res.bookMeta?.name}
                                </div>
                              </div>
                            </div>
                            <ArrowLeft className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
                          </Link>
                        ))}
                      </div>
                    )
                  ) : loadingGlobalHadiths ? (
                    <div className="flex flex-col items-center justify-center py-10 gap-3">
                      <Loader2 className="w-7 h-7 animate-spin text-primary" />
                      <p className="text-xs font-bold text-muted-foreground">
                        جاري تحميل قاعدة بيانات الأحاديث الشريفة...
                      </p>
                    </div>
                  ) : matchingGlobalHadiths.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground text-xs font-bold">
                      لم نجد أحاديث تطابق بحثك.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold text-muted-foreground px-2 pb-1">
                        نتائج نصوص الأحاديث ({matchingGlobalHadiths.length})
                      </div>
                      {matchingGlobalHadiths.map((res: any) => {
                        const snippet = getHadithSnippet(res.text || res.arabic || '', searchQuery);
                        return (
                          <Link
                            key={`${res.bookId}-${res.hadithnumber}`}
                            href={`/hadith/${res.bookId}?section=${res.reference?.book || 1}&hadith=${res.hadithnumber}`}
                            className="block p-3.5 rounded-2xl hover:bg-muted/50 border border-border/60 hover:border-primary/35 transition-all group space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className={cn(
                                  'px-2.5 py-0.5 rounded-full border text-[10px] font-bold',
                                  res.pastel || 'bento-pastel-sky'
                                )}
                              >
                                {res.bookName} • حديث {res.hadithnumber}
                              </span>
                              <ArrowLeft className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary" />
                            </div>
                            <p className="text-xs font-medium text-foreground/90 leading-relaxed line-clamp-2">
                              {highlightSnippet(snippet, searchQuery)}
                            </p>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* ─── 2. PILL NAVIGATION STRIP ─── */}
        <nav
          className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1"
          aria-label="أقسام موسوعة الحديث"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-all border shrink-0',
                  isActive
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : 'bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40'
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums',
                      isActive
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* ─── 3. MAIN CONTENT BY TAB ─── */}
        <AnimatePresence mode="wait">
          {activeTab === 'books' && (
            <motion.div
              key="books-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-8"
            >
              {/* HERO BENTO SPLIT: Daily Hadith Spotlight (8) + Thematic Portals (4) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Daily Hadith Spotlight */}
                <div className="lg:col-span-8 bento-spotlight p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <Quote className="absolute top-6 left-6 w-28 h-28 opacity-10 pointer-events-none" />

                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/15 border border-white/15 text-xs font-bold">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>حديث اليوم المختار</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        onClick={handleCopy}
                        variant="ghost"
                        size="icon"
                        className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-current"
                        title="نسخ الحديث"
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <Button
                        onClick={toggleFavorite}
                        variant="ghost"
                        size="icon"
                        className={cn(
                          'w-9 h-9 rounded-full transition-all',
                          isFavorite
                            ? 'bg-rose-500 text-white hover:bg-rose-600'
                            : 'bg-white/15 hover:bg-white/25 text-current'
                        )}
                        title="إضافة للمفضلة"
                      >
                        <Heart className={cn('w-4 h-4', isFavorite && 'fill-current')} />
                      </Button>
                      <Button
                        onClick={handleShare}
                        variant="ghost"
                        size="icon"
                        className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-current"
                        title="مشاركة الحديث"
                      >
                        <Share2 className="w-4 h-4" />
                      </Button>
                      <Button
                        onClick={togglePlayDaily}
                        variant="ghost"
                        size="icon"
                        className={cn(
                          'w-9 h-9 rounded-full',
                          isPlayingDaily
                            ? 'bento-lime-pill'
                            : 'bg-white/15 hover:bg-white/25 text-current'
                        )}
                        title={isPlayingDaily ? 'إيقاف القراءة' : 'استماع صوتي'}
                      >
                        <Volume2 className="w-4 h-4" />
                      </Button>
                      <HadithMemorizer
                        text={dailyHadith.text}
                        reference={`${dailyHadith.book} - حديث رقم: ${dailyHadith.number}`}
                      />
                      <ImanCardGenerator
                        title={`حديث اليوم - ${dailyHadith.book}`}
                        content={dailyHadith.text}
                        source={`${dailyHadith.book} - حديث رقم: ${dailyHadith.number}`}
                        trigger={
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-current"
                            title="بطاقة دعوية"
                          >
                            <Sparkles className="w-4 h-4" />
                          </Button>
                        }
                      />
                    </div>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={dailyHadith.text}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="relative z-10 py-2"
                    >
                      <p
                        className={cn(
                          'text-lg sm:text-xl md:text-2xl font-bold font-headline leading-[2] transition-all',
                          refreshing && 'opacity-50 blur-sm'
                        )}
                      >
                        «{dailyHadith.text}»
                      </p>
                    </motion.div>
                  </AnimatePresence>

                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15">
                    <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15">
                        <Book className="w-3.5 h-3.5" />
                        {dailyHadith.book}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {dailyHadith.grade}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        onClick={fetchRandomHadith}
                        disabled={refreshing}
                        className="h-9 px-4 rounded-full bento-lime-pill font-black text-xs gap-1.5 hover:opacity-95 border-0"
                      >
                        <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin')} />
                        <span>حديث آخر</span>
                      </Button>
                      <Link
                        href={`/hadith/${dailyHadith.bookId}?hadith=${dailyHadith.number}`}
                        className="h-9 px-4 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <span>في الكتاب</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Thematic Portals Card (4 cols) */}
                <div className="lg:col-span-4 bento-card p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-black text-foreground">بوابات موضوعية</h2>
                    <span className="text-xs font-bold text-primary">بحث سريع</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {THEMATIC_TOPICS.map((topic) => {
                      const Icon = topic.icon;
                      return (
                        <button
                          key={topic.title}
                          type="button"
                          onClick={() => {
                            setSearchQuery(topic.query);
                            setShowResults(true);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="group p-3.5 rounded-2xl border border-border/70 bg-background/70 hover:border-primary/40 hover:bg-muted/40 transition-all text-right flex flex-col gap-2.5"
                        >
                          <div
                            className={cn(
                              'w-10 h-10 rounded-full border flex items-center justify-center transition-transform group-hover:scale-105',
                              topic.pastel
                            )}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs sm:text-sm font-black text-foreground group-hover:text-primary transition-colors">
                              {topic.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                              {topic.desc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* STATS STRIP */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                {HADITH_STATS.map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div
                      key={stat.label}
                      className="bento-card p-4 flex items-center gap-3.5"
                    >
                      <div
                        className={cn(
                          'w-11 h-11 rounded-full border flex items-center justify-center shrink-0',
                          stat.pastel
                        )}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-lg font-black text-foreground tabular-nums leading-none">
                          {stat.value}
                        </div>
                        <div className="text-xs font-semibold text-muted-foreground mt-1">
                          {stat.label}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* BOOKS BENTO GRID */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-black font-headline text-foreground">
                      دواوين السنة النبوية
                    </h2>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                      الكتب الستة وموطأ مالك ومسند أحمد وسنن الدارمي ورياض الصالحين
                    </p>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-primary/10 text-primary">
                    {MAIN_BOOKS.length} دواوين
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {MAIN_BOOKS.map((book) => (
                    <Link key={book.id} href={`/hadith/${book.id}`} className="group block h-full">
                      <div className="bento-card h-full p-5 sm:p-6 flex flex-col justify-between gap-5">
                        <div className="space-y-4">
                          <div className="flex items-start justify-between gap-2">
                            <div
                              className={cn(
                                'w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105',
                                book.pastel
                              )}
                            >
                              <BookOpen className="w-6 h-6" />
                            </div>
                            <div className="flex items-center gap-1.5">
                              {book.isNew && (
                                <span className="bento-lime-pill px-2.5 py-0.5 rounded-full text-[10px] font-black">
                                  جديد
                                </span>
                              )}
                              <span className="px-2.5 py-0.5 rounded-full bg-muted border border-border text-[10px] font-bold text-muted-foreground">
                                {book.tag}
                              </span>
                            </div>
                          </div>

                          <div>
                            <h3 className="text-xl font-black text-foreground group-hover:text-primary transition-colors">
                              {book.name}
                            </h3>
                            <p className="text-xs font-bold text-primary mt-0.5">{book.author}</p>
                            <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 mt-2">
                              {book.desc}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-3">
                          {progressMap[book.id] > 0 && (
                            <div className="space-y-1.5 bg-muted/40 border border-border/60 p-3 rounded-2xl">
                              <div className="flex justify-between text-[11px] font-bold">
                                <span className="text-muted-foreground">تقدم القراءة</span>
                                <span className="text-primary tabular-nums">{progressMap[book.id]}%</span>
                              </div>
                              <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-primary rounded-full transition-all"
                                  style={{ width: `${progressMap[book.id]}%` }}
                                />
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-3 border-t border-border">
                            <div>
                              <span className="text-[10px] font-bold text-muted-foreground block">
                                عدد الأحاديث
                              </span>
                              <span className="text-base font-black text-foreground tabular-nums">
                                {book.count}
                              </span>
                            </div>
                            <span className="bento-arrow-btn">
                              <ArrowLeft className="w-4 h-4" />
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>

              {/* TRIVIA CHALLENGE BENTO SECTION */}
              <section className="bento-card p-6 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bento-pastel-amber border flex items-center justify-center">
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-foreground">تحدي السنة النبوية</h2>
                      <p className="text-xs text-muted-foreground">
                        اختبر معرفتك واجمع الأوسمة المعرفية • سؤال {triviaIndex + 1} من {TRIVIA_QUESTIONS.length}
                      </p>
                    </div>
                  </div>

                  <Dialog>
                    <DialogTrigger asChild>
                      <Button
                        variant="outline"
                        className="rounded-full h-9 px-4 text-xs font-black gap-2"
                      >
                        <Award className="w-4 h-4 text-primary" />
                        <span>النقاط: {triviaScore} • الأوسمة</span>
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-md bg-card border-border text-card-foreground rounded-3xl p-6 text-right">
                      <DialogHeader className="pb-3 border-b border-border">
                        <DialogTitle className="text-lg font-black flex items-center gap-2 justify-end">
                          <span>خزانة الأوسمة المعرفية</span>
                          <Award className="w-5 h-5 text-primary" />
                        </DialogTitle>
                      </DialogHeader>
                      <div className="py-3 space-y-3 max-h-[55vh] overflow-y-auto" dir="rtl">
                        {BADGES.map((badge) => {
                          const isUnlocked = triviaScore >= badge.req;
                          const BadgeIcon = badge.icon;
                          return (
                            <div
                              key={badge.id}
                              className={cn(
                                'p-3.5 rounded-2xl border flex items-center justify-between gap-3',
                                isUnlocked ? 'bg-muted/40 border-primary/30' : 'bg-muted/20 border-border opacity-60'
                              )}
                            >
                              <div className="flex items-center gap-3">
                                <div
                                  className={cn(
                                    'w-10 h-10 rounded-xl border flex items-center justify-center shrink-0',
                                    badge.pastel
                                  )}
                                >
                                  <BadgeIcon className="w-5 h-5" />
                                </div>
                                <div>
                                  <h4 className="text-sm font-black text-foreground">{badge.name}</h4>
                                  <p className="text-[11px] text-muted-foreground">{badge.desc}</p>
                                </div>
                              </div>
                              <span
                                className={cn(
                                  'px-2.5 py-1 rounded-full text-[10px] font-black shrink-0',
                                  isUnlocked
                                    ? 'bento-pastel-mint border'
                                    : 'bg-muted text-muted-foreground'
                                )}
                              >
                                {isUnlocked ? 'مفتوح' : `${badge.req} نقطة`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                  <div className="lg:col-span-5 space-y-2">
                    <h3 className="text-base sm:text-lg font-black text-foreground leading-relaxed">
                      {TRIVIA_QUESTIONS[triviaIndex].q}
                    </h3>
                    <p className="text-xs text-primary font-bold">
                      تلميح: {TRIVIA_QUESTIONS[triviaIndex].hint}
                    </p>
                  </div>

                  <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {TRIVIA_QUESTIONS[triviaIndex].options.map((option, idx) => {
                      let btnStyle =
                        'bg-background border-border text-foreground hover:border-primary/40 hover:bg-muted/40';
                      if (showTriviaFeedback) {
                        if (idx === TRIVIA_QUESTIONS[triviaIndex].correct) {
                          btnStyle = 'bento-pastel-mint border';
                        } else if (idx === selectedOption) {
                          btnStyle = 'bento-pastel-peach border';
                        } else {
                          btnStyle = 'bg-muted/30 border-border opacity-50 text-muted-foreground';
                        }
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleAnswer(idx)}
                          disabled={showTriviaFeedback}
                          className={cn(
                            'py-3 px-4 rounded-2xl border text-right font-bold text-xs sm:text-sm transition-all flex items-center justify-between gap-2',
                            btnStyle
                          )}
                        >
                          <span>{option}</span>
                          {showTriviaFeedback && idx === TRIVIA_QUESTIONS[triviaIndex].correct && (
                            <Check className="w-4 h-4 shrink-0" />
                          )}
                          {showTriviaFeedback &&
                            idx === selectedOption &&
                            idx !== TRIVIA_QUESTIONS[triviaIndex].correct && (
                              <X className="w-4 h-4 shrink-0" />
                            )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {showTriviaFeedback && (
                  <div className="flex justify-end pt-2">
                    <Button
                      onClick={handleNextQuestion}
                      className="rounded-full px-6 h-10 text-xs font-black gap-2"
                    >
                      <span>السؤال التالي</span>
                      <ArrowLeft className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </section>
            </motion.div>
          )}

          {activeTab === 'favorites' && (
            <motion.div
              key="favorites-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
            >
              {filteredFavorites.length === 0 ? (
                <div className="bento-card text-center py-20 px-6 space-y-4">
                  <div className="w-16 h-16 rounded-full bento-pastel-peach border flex items-center justify-center mx-auto">
                    <Heart className="w-7 h-7" />
                  </div>
                  <h3 className="text-xl font-black text-foreground">لا توجد أحاديث محفوظة</h3>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    {searchQuery
                      ? 'لم نجد نتائج تطابق بحثك في الأحاديث المحفوظة.'
                      : 'تصفح دواوين السنة واضغط على زر القلب لحفظ أحاديثك المفضلة هنا.'}
                  </p>
                  {!searchQuery && (
                    <Button
                      onClick={() => setActiveTab('books')}
                      className="rounded-full px-6 h-10 text-xs font-black"
                    >
                      تصفح دواوين السنة
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredFavorites.map((fav) => (
                    <div
                      key={`${fav.bookId}-${fav.hadithnumber}`}
                      className="bento-card p-6 flex flex-col justify-between gap-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-full bg-muted border border-border text-[11px] font-bold text-foreground">
                          {fav.bookName} • حديث {fav.hadithnumber}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            onClick={() => {
                              navigator.clipboard.writeText(
                                `«${fav.text}»\n\n📚 المصدر: ${fav.bookName} (${fav.hadithnumber})`
                              );
                              toast({ title: 'تم نسخ الحديث' });
                            }}
                            variant="ghost"
                            size="icon"
                            className="w-8 h-8 rounded-full"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            onClick={() => removeFavorite(fav)}
                            variant="ghost"
                            size="icon"
                            className="w-8 h-8 rounded-full text-rose-500 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                      <p className="text-base sm:text-lg font-bold font-headline leading-relaxed text-foreground">
                        «{fav.text}»
                      </p>
                      <div className="flex items-center justify-between pt-3 border-t border-border">
                        <span className="text-xs font-bold text-primary flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {fav.grade || 'صحيح'}
                        </span>
                        <Link
                          href={`/hadith/${fav.bookId}`}
                          className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
                        >
                          <span>عرض في الكتاب</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'narrators' && (
            <motion.div
              key="narrators-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-6"
            >
              <div className="bento-card p-5 sm:p-6 space-y-4">
                <h2 className="text-lg font-black text-foreground">
                  إحصائيات مرويات كبار الصحابة رضي الله عنهم
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  {NARRATORS.map((n) => {
                    const cleanCount = parseInt(n.count.replace(/[^0-9]/g, ''), 10);
                    const pct = Math.round((cleanCount / 5374) * 100);
                    return (
                      <div
                        key={n.id}
                        className="p-3.5 rounded-2xl bg-muted/40 border border-border space-y-2"
                      >
                        <p className="text-xs font-bold text-muted-foreground truncate">
                          {n.name.split(' ').slice(0, 2).join(' ')}
                        </p>
                        <p className="text-base font-black text-foreground tabular-nums">
                          {n.count.split(' ')[0]}
                        </p>
                        <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredNarrators.map((narrator) => (
                  <button
                    key={narrator.id}
                    type="button"
                    onClick={() => setSelectedNarrator(narrator)}
                    className="bento-card group p-6 text-right flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            'px-3 py-1 rounded-full border text-[11px] font-bold',
                            narrator.pastel
                          )}
                        >
                          {narrator.count}
                        </span>
                        <Users className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                      <h3 className="text-lg font-black text-foreground group-hover:text-primary transition-colors">
                        {narrator.name}
                      </h3>
                      <p className="text-xs font-bold text-primary">{narrator.title}</p>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {narrator.bio}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-border w-full text-xs font-bold text-muted-foreground group-hover:text-primary">
                      <span>سيرة الراوي</span>
                      <span className="bento-arrow-btn w-8 h-8">
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'notes' && (
            <motion.div
              key="notes-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
            >
              {Object.keys(hadithNotes).length === 0 ? (
                <div className="bento-card text-center py-20 px-6 space-y-4">
                  <div className="w-16 h-16 rounded-full bento-pastel-lavender border flex items-center justify-center mx-auto">
                    <FileText className="w-7 h-7" />
                  </div>
                  <h3 className="text-xl font-black text-foreground">لا توجد تأملات محفوظة</h3>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    عند قراءة الأحاديث داخل أي كتاب، يمكنك تدوين ملاحظاتك العلمية لتظهر هنا.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {Object.entries(hadithNotes)
                    .filter(([_, item]) => {
                      if (!searchQuery) return true;
                      return (
                        item.note.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        item.hadithText.toLowerCase().includes(searchQuery.toLowerCase())
                      );
                    })
                    .map(([key, item]) => {
                      const [bookId, hadithId] = key.split('_');
                      return (
                        <div key={key} className="bento-card p-6 flex flex-col justify-between gap-4">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between pb-3 border-b border-border">
                              <span className="text-xs font-black text-primary">
                                {item.bookName} - حديث {hadithId}
                              </span>
                              <Link
                                href={`/hadith/${bookId}?hadith=${hadithId}`}
                                className="text-xs font-bold text-muted-foreground hover:text-primary"
                              >
                                عرض الحديث
                              </Link>
                            </div>
                            <p className="text-xs text-muted-foreground bg-muted/40 p-3.5 rounded-2xl border border-border line-clamp-3">
                              «{item.hadithText}»
                            </p>
                            <p className="text-sm font-bold text-foreground whitespace-pre-line">
                              {item.note}
                            </p>
                          </div>
                          <div className="flex justify-end pt-2 border-t border-border">
                            <Button
                              onClick={() => deleteNote(key)}
                              variant="ghost"
                              className="text-xs font-bold text-rose-500 hover:bg-rose-500/10 rounded-full"
                            >
                              حذف الملاحظة
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'about' && (
            <motion.div
              key="about-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-6"
            >
              <div className="bento-card p-7 space-y-5">
                <h2 className="text-2xl font-black font-headline text-foreground">
                  عن الموسوعة الشاملة
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  مشروع رقمي يهدف إلى تقديم السنة النبوية الشريفة من أمهات المصادر المعتمدة بتجربة
                  قراءة عصرية مريحة، مع أدوات للبحث والحفظ والتأمل.
                </p>
                <div className="space-y-2.5">
                  {[
                    'مصادر موثقة من الكتب الستة والمسانيد',
                    'عرض درجات الأحاديث والتحقيق العلمي',
                    'بحث ذكي في الأبواب ونصوص الأحاديث',
                    'حفظ المفضلة وتدوين التأملات الشخصية',
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-2.5 text-sm font-bold text-primary">
                      <Zap className="w-4 h-4 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bento-spotlight p-7 flex flex-col justify-between gap-6">
                <div className="space-y-3 relative z-10">
                  <span className="bento-lime-pill inline-block px-3.5 py-1 rounded-full text-xs font-black">
                    منهجية التحقيق
                  </span>
                  <h3 className="text-2xl font-black">أمهات الكتب الحديثية</h3>
                  <p className="text-sm opacity-90 leading-relaxed">
                    تعتمد الموسوعة على الدواوين المعتمدة بإسنادها وتبويبها الفقهي، مع إتاحة أدوات
                    المراجعة والحفظ لطالب العلم والمسلم.
                  </p>
                </div>
                <Button
                  onClick={() => setActiveTab('books')}
                  className="bento-lime-pill self-start h-10 px-6 rounded-full font-black text-xs gap-2 border-0 relative z-10"
                >
                  <span>تصفح دواوين السنة</span>
                  <ArrowLeft className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Narrator Detail Modal */}
      <AnimatePresence>
        {selectedNarrator && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/75 backdrop-blur-md z-[1000] flex items-center justify-center p-4"
            onClick={() => setSelectedNarrator(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 16 }}
              className="bento-card w-full max-w-2xl p-6 sm:p-7 text-right max-h-[88vh] overflow-y-auto shadow-2xl space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between pb-4 border-b border-border">
                <div className="space-y-1.5">
                  <span
                    className={cn(
                      'inline-block px-3 py-0.5 rounded-full border text-xs font-bold',
                      selectedNarrator.pastel
                    )}
                  >
                    {selectedNarrator.count}
                  </span>
                  <h2 className="text-2xl font-black text-foreground">{selectedNarrator.name}</h2>
                  <p className="text-xs font-bold text-muted-foreground">{selectedNarrator.fullName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNarrator(null)}
                  className="w-9 h-9 rounded-full bg-muted border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-black text-primary mb-1.5">نبذة تعريفية</h4>
                  <p className="text-sm text-foreground/90 leading-relaxed">{selectedNarrator.bio}</p>
                </div>

                <div className="space-y-2.5">
                  <h4 className="text-xs font-black text-primary">محطات تاريخية</h4>
                  {selectedNarrator.details.map((detail, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 p-3.5 rounded-2xl bg-muted/40 border border-border"
                    >
                      <span className="w-6 h-6 rounded-full bg-primary/15 text-primary text-xs font-black flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed font-medium">
                        {detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-border flex justify-end">
                <Button onClick={() => setSelectedNarrator(null)} className="rounded-full px-6 text-xs font-black">
                  إغلاق
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
