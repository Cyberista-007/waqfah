'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Filter,
  Globe,
  HelpCircle,
  Layers,
  ListVideo,
  Loader2,
  Mic,
  MicOff,
  Mic2,
  Search as SearchIcon,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { HighlightedText } from '@/components/search/highlighted-text';
import {
  SearchableFacetSelect,
  type FacetOption,
} from '@/components/search/searchable-facet-select';
import { RagAssistant, type RagFacets } from '@/components/search/rag-assistant';
import {
  evaluateMultiFieldMatch,
  extractMatchedSnippet,
  findAdvancedMatchRanges,
  parseSearchQuery,
  type SearchMatchMode,
  type SearchScopeType,
  type TranscriptSearchHit,
} from '@/lib/arabic-search';
import { formatCompactTimestamp } from '@/lib/transcript-utils';
import { formatDuration, getVideoIdFromUrl, cn } from '@/lib/utils';
import { getPlaceholderImage } from '@/lib/images';
import { resolveApiUrl } from '@/lib/route-param';
import { useTranslation } from '@/lib/i18n';

interface SearchStats {
  lectures: number;
  lecturesWithTranscript: number;
  series: number;
  programs: number;
  books: number;
  shubuhat: number;
  qa: number;
  totalHours: number;
  firestoreStatus: 'ok' | 'quota_limited' | 'partial';
}

interface SearchCounts {
  all: number;
  lectures: number;
  series: number;
  programs: number;
  books: number;
  shubuhat: number;
  qa: number;
}

interface ApiSearchResponse {
  query: string;
  matchMode: SearchMatchMode;
  morph: boolean;
  type: SearchScopeType;
  stats: SearchStats;
  facets: {
    series: Array<{ id: string; slug: string; title: string; programId?: string; count?: number }>;
    programs: Array<{ id: string; slug: string; name: string; count?: number }>;
    books: Array<{ id: string; slug: string; title: string; author?: string; category?: string }>;
  };
  counts: SearchCounts;
  total: number;
  results: {
    lectures: Array<any & {
      score: number;
      exactPhraseMatch: boolean;
      matchedByMorph: boolean;
      matchedIn: string[];
      hasTranscript: boolean;
      descriptionSnippet: string;
      transcriptHits: TranscriptSearchHit[];
      totalTranscriptHits: number;
    }>;
    series: Array<any>;
    programs: Array<any>;
    books: Array<any>;
    shubuhat: Array<any>;
    qa: Array<any>;
  };
}

const MATCH_MODES: Array<{ id: SearchMatchMode; label: string; desc: string }> = [
  { id: 'relevance', label: 'الأقرب صلة', desc: 'يرتب النتائج حسب الصلة وأهمية الموضع' },
  { id: 'all', label: 'كل الكلمات', desc: 'يجب وجود جميع كلمات البحث في النتيجة' },
  { id: 'any', label: 'أي كلمة', desc: 'يعرض النتائج التي تحتوي على كلمة واحدة على الأقل' },
  { id: 'exact', label: 'العبارة نفسها', desc: 'يطابق العبارة بنفس الترتيب تماماً' },
];

const TYPE_FILTERS: Array<{
  id: SearchScopeType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: 'الكل', icon: Sparkles },
  { id: 'lectures', label: 'المحاضرات', icon: ListVideo },
  { id: 'series', label: 'السلاسل', icon: Layers },
  { id: 'programs', label: 'البرامج', icon: Mic2 },
  { id: 'books', label: 'الكتب', icon: BookOpen },
  { id: 'shubuhat', label: 'الشبهات', icon: ShieldAlert },
  { id: 'qa', label: 'سؤال وجواب', icon: HelpCircle },
];

const EXAMPLE_QUERIES = [
  'حفظ القرآن الكريم',
  'القضاء والقدر',
  'أحاديث الآحاد',
  'تزكية النفس',
  'تعدد القراءات',
  'النية والإخلاص',
  'السنة النبوية',
  'حد السرقة',
];

function formatArabicBooks(count: number): string {
  if (count === 1) return 'كتاب واحد';
  if (count === 2) return 'كتابين';
  if (count >= 3 && count <= 10) return `${count} كتب`;
  return `${count} كتاباً`;
}

function getLectureThumb(lecture: any): string {
  const vid = getVideoIdFromUrl(lecture.youtubeUrl);
  if (vid) return `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`;
  return (
    getPlaceholderImage(lecture.imageId)?.imageUrl ||
    `https://picsum.photos/seed/${lecture.slug || lecture.id}/320/180`
  );
}

function SearchPageInner() {
  const { isRtl } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // URL-synced state
  const urlMode = searchParams.get('mode') === 'rag' ? 'rag' : 'keyword';
  const urlQuery = searchParams.get('q') || '';
  const urlMatch = (['relevance', 'all', 'any', 'exact'].includes(searchParams.get('match') || '')
    ? searchParams.get('match')
    : 'relevance') as SearchMatchMode;
  const urlMorph = searchParams.get('morph') !== 'false';
  const urlType = (['all', 'lectures', 'series', 'programs', 'books', 'shubuhat', 'qa'].includes(
    searchParams.get('type') || ''
  )
    ? searchParams.get('type')
    : 'all') as SearchScopeType;
  const urlSeriesId = searchParams.get('series') || searchParams.get('seriesId') || '';
  const urlProgramId = searchParams.get('program') || searchParams.get('programId') || '';
  const urlBookId = searchParams.get('book') || searchParams.get('bookId') || '';
  const urlLang = searchParams.get('lang') || 'all';
  const urlDuration = searchParams.get('duration') || 'any';
  const urlSort = (['relevance', 'newest', 'oldest'].includes(searchParams.get('sort') || '')
    ? searchParams.get('sort')
    : 'relevance') as 'relevance' | 'newest' | 'oldest';
  const urlTranscript = searchParams.get('transcript') !== 'false';

  const [inputValue, setInputValue] = useState(urlQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(urlQuery);
  const [isFiltersOpen, setIsFiltersOpen] = useState(
    Boolean(urlSeriesId || urlProgramId || urlBookId || urlLang !== 'all' || urlDuration !== 'any' || urlSort !== 'relevance')
  );
  const [expandedShubuhat, setExpandedShubuhat] = useState<Set<string>>(new Set());
  const [expandedQa, setExpandedQa] = useState<Set<string>>(new Set());

  const [data, setData] = useState<ApiSearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Voice search state
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    setVoiceSupported(
      typeof window !== 'undefined' &&
        ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
    );
  }, []);

  useEffect(() => {
    setInputValue(urlQuery);
    setDebouncedQuery(urlQuery);
  }, [urlQuery]);

  const updateParams = useCallback(
    (patch: Record<string, string | null | undefined>) => {
      const next = new URLSearchParams(Array.from(searchParams.entries()));
      for (const [key, val] of Object.entries(patch)) {
        if (val === null || val === undefined || val === '') next.delete(key);
        else next.set(key, val);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  // Debounce typing cleanly into URL + API fetch
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = inputValue.trim();
      setDebouncedQuery(trimmed);
      if (trimmed !== urlQuery.trim()) {
        updateParams({ q: trimmed || null });
      }
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputValue]);

  // Client-only static fallback when API route is unavailable (e.g. offline/static Capacitor)
  const runLocalFallback = useCallback(
    async (q: string): Promise<ApiSearchResponse | null> => {
      try {
        const [shubhaRes, libRes] = await Promise.all([
          fetch('/data/shubuhat.json').catch(() => null),
          fetch('/data/library.json').catch(() => null),
        ]);
        const shubuhatRaw: any[] = shubhaRes?.ok ? await shubhaRes.json() : [];
        const libJson: any = libRes?.ok ? await libRes.json() : { books: [] };
        const booksRaw: any[] = Array.isArray(libJson.books) ? libJson.books : [];

        const parsed = parseSearchQuery(q);
        const matchedShubuhat = q.trim()
          ? shubuhatRaw
              .map((s) => {
                const m = evaluateMultiFieldMatch(
                  [
                    { text: s.question || '', weight: 2.5 },
                    { text: s.category || '', weight: 1.0 },
                    { text: s.summary || '', weight: 1.3 },
                    { text: s.answer || '', weight: 1.3 },
                    { text: s.sources || '', weight: 0.7 },
                  ],
                  parsed,
                  urlMatch,
                  urlMorph
                );
                if (!m.matched) return null;
                const ranges = findAdvancedMatchRanges(s.answer || '', q, urlMatch, urlMorph);
                return {
                  ...s,
                  id: String(s.id),
                  score: Math.round(m.score * 10) / 10,
                  exactPhraseMatch: m.exactPhraseMatch,
                  matchedByMorph: m.matchedByMorph,
                  snippet:
                    ranges.length > 0
                      ? extractMatchedSnippet(s.answer || '', ranges, 240)
                      : s.summary || '',
                };
              })
              .filter(Boolean)
              .sort((a: any, b: any) => b.score - a.score)
          : [];

        const matchedBooks = q.trim()
          ? booksRaw
              .map((b) => {
                const m = evaluateMultiFieldMatch(
                  [
                    { text: b.title || '', weight: 2.5 },
                    { text: b.author || '', weight: 1.4 },
                    { text: b.category || '', weight: 0.9 },
                    { text: b.description || '', weight: 1.3 },
                  ],
                  parsed,
                  urlMatch,
                  urlMorph
                );
                if (!m.matched) return null;
                return {
                  ...b,
                  score: Math.round(m.score * 10) / 10,
                  exactPhraseMatch: m.exactPhraseMatch,
                  matchedByMorph: m.matchedByMorph,
                  snippet: b.description || '',
                  hasFullText: false,
                };
              })
              .filter(Boolean)
          : [];

        const counts: SearchCounts = {
          lectures: 0,
          series: 0,
          programs: 0,
          books: matchedBooks.length,
          shubuhat: matchedShubuhat.length,
          qa: 0,
          all: matchedBooks.length + matchedShubuhat.length,
        };

        return {
          query: q,
          matchMode: urlMatch,
          morph: urlMorph,
          type: urlType,
          stats: {
            lectures: 0,
            lecturesWithTranscript: 0,
            series: 0,
            programs: 0,
            books: booksRaw.length,
            shubuhat: shubuhatRaw.length,
            qa: 0,
            totalHours: 0,
            firestoreStatus: 'quota_limited',
          },
          facets: {
            series: [],
            programs: [],
            books: booksRaw.map((b) => ({
              id: String(b.id || b.slug),
              slug: String(b.slug || b.id),
              title: b.title,
              author: b.author,
              category: b.category,
            })),
          },
          counts,
          total: counts.all,
          results: {
            lectures: [],
            series: [],
            programs: [],
            books: urlType === 'all' || urlType === 'books' ? (matchedBooks as any[]) : [],
            shubuhat: urlType === 'all' || urlType === 'shubuhat' ? (matchedShubuhat as any[]) : [],
            qa: [],
          },
        };
      } catch {
        return null;
      }
    },
    [urlMatch, urlMorph, urlType]
  );

  // Fetch search API (or metadata when query is empty)
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      const q = debouncedQuery.trim();
      setError(null);
      if (q) setIsLoading(true);

      const sp = new URLSearchParams();
      if (q) {
        sp.set('q', q);
        sp.set('match', urlMatch);
        sp.set('morph', String(urlMorph));
        sp.set('type', urlType);
        sp.set('transcript', String(urlTranscript));
        sp.set('sort', urlSort);
        sp.set('lang', urlLang);
        sp.set('duration', urlDuration);
        if (urlSeriesId) sp.set('seriesId', urlSeriesId);
        if (urlProgramId) sp.set('programId', urlProgramId);
        if (urlBookId) sp.set('bookId', urlBookId);
        sp.set('limit', '30');
      } else {
        sp.set('meta', '1');
      }

      try {
        const res = await fetch(resolveApiUrl(`/api/search/?${sp.toString()}`), {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as ApiSearchResponse;
        if (active) setData(json);
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        const fallback = await runLocalFallback(q);
        if (active) {
          if (fallback) {
            setData(fallback);
          } else {
            setError('تعذر الاتصال بخادم البحث حالياً. يرجى المحاولة بعد قليل.');
          }
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [
    debouncedQuery,
    urlMatch,
    urlMorph,
    urlType,
    urlTranscript,
    urlSort,
    urlLang,
    urlDuration,
    urlSeriesId,
    urlProgramId,
    urlBookId,
    runLocalFallback,
  ]);

  const handleVoiceToggle = () => {
    if (!voiceSupported) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SR();
    recognitionRef.current = rec;
    rec.lang = 'ar-SA';
    rec.continuous = false;
    rec.interimResults = true;
    rec.onstart = () => setIsListening(true);
    rec.onresult = (event: any) => {
      const r = event.results[event.resultIndex];
      const text = r?.[0]?.transcript || '';
      if (text) setInputValue(text);
      if (r?.isFinal) setIsListening(false);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    rec.start();
  };

  const facetOptions: RagFacets = useMemo(
    () => ({
      series: (data?.facets?.series || []).map((s) => ({
        id: s.id,
        label: s.title,
        count: s.count,
      })) as FacetOption[],
      programs: (data?.facets?.programs || []).map((p) => ({
        id: p.id,
        label: p.name,
        count: p.count,
      })) as FacetOption[],
      books: (data?.facets?.books || []).map((b) => ({
        id: b.id,
        label: b.title,
        subtitle: [b.author, b.category].filter(Boolean).join(' • '),
      })) as FacetOption[],
    }),
    [data?.facets]
  );

  const activeAdvancedFilterCount = [
    urlSeriesId,
    urlProgramId,
    urlBookId,
    urlLang !== 'all' ? urlLang : '',
    urlDuration !== 'any' ? urlDuration : '',
    urlSort !== 'relevance' ? urlSort : '',
  ].filter(Boolean).length;

  const resetAllFilters = () => {
    updateParams({
      match: null,
      morph: null,
      type: null,
      series: null,
      seriesId: null,
      program: null,
      programId: null,
      book: null,
      bookId: null,
      lang: null,
      duration: null,
      sort: null,
      transcript: null,
    });
  };

  const toggleExpanded = (
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    id: string
  ) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const stats = data?.stats;
  const counts = data?.counts || {
    all: 0,
    lectures: 0,
    series: 0,
    programs: 0,
    books: 0,
    shubuhat: 0,
    qa: 0,
  };
  const results = data?.results;
  const hasQuery = debouncedQuery.trim().length > 0;
  const hasResults = (data?.total || 0) > 0;

  return (
    <div className="min-h-screen pb-24" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="container mx-auto max-w-6xl px-3 sm:px-6 pt-6 md:pt-10 space-y-6 sm:space-y-8">
        {/* ── 1. BENTO SPOTLIGHT HEADER WITH LIVE CORPUS STATS ── */}
        <header className="bento-spotlight p-6 sm:p-8 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 relative z-10">
            <div className="space-y-2.5">
              <div className="bento-lime-pill inline-flex items-center gap-2 px-3.5 py-1 text-xs font-black">
                <SearchIcon className="w-3.5 h-3.5" />
                <span>محرك البحث الصرفي والمساعد البحثي</span>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black font-headline text-white tracking-tight">
                البحث <span className="text-spotlight-accent">المتقدم</span>
              </h1>
              <p className="text-sm sm:text-base text-white/80 max-w-2xl leading-relaxed">
                ابحث بالكلمة أو العبارة مع مطابقة صيغ الكلمات العربية داخل التفريغ النصي للمحاضرات والسلاسل والكتب والشبهات، أو اسأل المساعد البحثي للحصول على إجابة موثّقة بمصادرها.
              </p>
            </div>

            <Link
              href="/rag"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold backdrop-blur-md transition-colors self-start lg:self-auto shrink-0"
            >
              <Sparkles className="w-4 h-4 text-spotlight-accent" />
              <span>فتح المساعد البحثي المستقل</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </Link>
          </div>

          {stats && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/15 text-xs font-bold text-white/90 relative z-10 tabular-nums">
              {stats.lectures > 0 && (
                <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
                  {stats.lectures} محاضرة
                </span>
              )}
              {stats.series > 0 && (
                <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
                  {stats.series} سلسلة
                </span>
              )}
              {stats.books > 0 && (
                <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
                  {stats.books} كتاب
                </span>
              )}
              {stats.shubuhat > 0 && (
                <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
                  {stats.shubuhat} شبهة وردّها
                </span>
              )}
              {stats.qa > 0 && (
                <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
                  {stats.qa} سؤال وجواب
                </span>
              )}
              {stats.totalHours > 0 && (
                <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
                  {stats.totalHours} ساعة علم
                </span>
              )}
            </div>
          )}
        </header>

        {/* Quota Notice (honest & non-blocking) */}
        {stats?.firestoreStatus === 'quota_limited' && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              قاعدة بيانات المحاضرات السحابية بلغت حد القراءة المؤقت حالياً — يعرض البحث الآن النتائج الفورية من الأرشيف المحلي ({stats.shubuhat} شبهة وردّ موثق و{formatArabicBooks(stats.books)})، وسيُستكمل فهرس المحاضرات تلقائياً فور تجدد الحصة.
            </span>
          </div>
        )}

        {/* ── 2. DUAL-TAB SWITCHER (Keyword Search vs AI RAG Q&A) ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-muted/50 p-1.5 rounded-3xl border border-border">
          <button
            type="button"
            onClick={() => updateParams({ mode: null })}
            className={cn(
              'flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl text-right transition-all cursor-pointer border',
              urlMode === 'keyword'
                ? 'bg-card border-primary/40 shadow-sm text-foreground'
                : 'bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-card/50'
            )}
          >
            <div
              className={cn(
                'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                urlMode === 'keyword'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              )}
            >
              <SearchIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-black leading-snug">
                ابحث في المحتوى بالكلمة أو العبارة
              </p>
              <p className="text-[11px] sm:text-xs text-muted-foreground font-medium mt-0.5">
                4 أنماط مطابقة + مطابقة صيغ الكلمة + مقتطفات زمنية
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => updateParams({ mode: 'rag' })}
            className={cn(
              'flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl text-right transition-all cursor-pointer border',
              urlMode === 'rag'
                ? 'bg-card border-primary/40 shadow-sm text-foreground'
                : 'bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-card/50'
            )}
          >
            <div
              className={cn(
                'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                urlMode === 'rag'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              )}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-black leading-snug">
                اسأل سؤالًا
              </p>
              <p className="text-[11px] sm:text-xs text-muted-foreground font-medium mt-0.5">
                إجابة آلية من المحتوى مع مصادرها المرقّمة
              </p>
            </div>
          </button>
        </div>

        {/* ── 3A. AI RAG ASSISTANT TAB ── */}
        {urlMode === 'rag' ? (
          <RagAssistant
            initialQuery={debouncedQuery}
            initialSeriesId={urlSeriesId}
            initialProgramId={urlProgramId}
            initialBookId={urlBookId}
            facets={facetOptions}
          />
        ) : (
          /* ── 3B. KEYWORD + MORPHOLOGICAL SEARCH TAB ── */
          <div className="space-y-6">
            {/* Search Console */}
            <section className="bento-card rounded-3xl p-4 sm:p-6 space-y-4">
              {/* Primary Input Bar */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <SearchIcon className="w-5 h-5 text-muted-foreground absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="اكتب كلمة، عبارة، موضوعاً، أو اسم شيخ أو كتاب..."
                    className="h-12 sm:h-13 pr-12 pl-20 rounded-2xl bg-background border-border text-sm sm:text-base font-semibold"
                  />
                  <div className="absolute left-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {inputValue && (
                      <button
                        type="button"
                        onClick={() => setInputValue('')}
                        aria-label="مسح البحث"
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    {voiceSupported && (
                      <button
                        type="button"
                        onClick={handleVoiceToggle}
                        aria-label={isListening ? 'إيقاف البحث الصوتي' : 'بحث صوتي'}
                        className={cn(
                          'p-1.5 rounded-lg transition-colors cursor-pointer',
                          isListening
                            ? 'bg-destructive/15 text-destructive animate-pulse'
                            : 'text-muted-foreground hover:text-primary hover:bg-muted'
                        )}
                      >
                        {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>

                {inputValue.trim() && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => updateParams({ mode: 'rag', q: inputValue.trim() })}
                    className="h-12 px-4 rounded-2xl font-bold gap-2 border-primary/30 text-primary hover:bg-primary/10 shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>اسأل المساعد عن هذا</span>
                  </Button>
                )}
              </div>

              {/* Match Mode Pills (`الأقرب صلة` | `كل الكلمات` | `أي كلمة` | `العبارة نفسها`) + Morph Switch */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-1.5 bg-muted/50 p-1 rounded-2xl border border-border/70">
                  {MATCH_MODES.map((m) => {
                    const active = urlMatch === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateParams({ match: m.id === 'relevance' ? null : m.id })}
                        title={m.desc}
                        className={cn(
                          'px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap',
                          active
                            ? 'bg-primary text-primary-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground hover:bg-card/80'
                        )}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Morphological Matching Toggle */}
                  <label
                    htmlFor="morph-toggle"
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-background border border-border cursor-pointer hover:border-primary/40 transition-colors"
                    title="يطابق المشتقات والتصريفات العربية مثل: تزكية ↔ يزكي ↔ زكى"
                  >
                    <Switch
                      id="morph-toggle"
                      checked={urlMorph}
                      disabled={urlMatch === 'exact'}
                      onCheckedChange={(checked) => updateParams({ morph: checked ? null : 'false' })}
                    />
                    <span className="text-xs font-bold text-foreground select-none">
                      مطابقة صيغ الكلمة
                    </span>
                  </label>

                  {/* Transcript Search Toggle */}
                  <label
                    htmlFor="transcript-toggle"
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-background border border-border cursor-pointer hover:border-primary/40 transition-colors"
                  >
                    <Switch
                      id="transcript-toggle"
                      checked={urlTranscript}
                      onCheckedChange={(checked) =>
                        updateParams({ transcript: checked ? null : 'false' })
                      }
                    />
                    <span className="text-xs font-bold text-foreground select-none">
                      البحث في التفريغ
                    </span>
                  </label>

                  {/* Expandable Filter Drawer Trigger */}
                  <Button
                    type="button"
                    variant={isFiltersOpen || activeAdvancedFilterCount > 0 ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() => setIsFiltersOpen((o) => !o)}
                    className="h-9 px-3.5 rounded-xl text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>تصفية</span>
                    {activeAdvancedFilterCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-black tabular-nums">
                        {activeAdvancedFilterCount}
                      </span>
                    )}
                    {isFiltersOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </Button>
                </div>
              </div>

              {/* Active match mode brief hint */}
              <p className="text-[11px] text-muted-foreground font-medium">
                {MATCH_MODES.find((m) => m.id === urlMatch)?.desc}
                {urlMatch !== 'exact' && urlMorph
                  ? ' — مطابقة صيغ الكلمة مفعّلة (مثل: تزكية ↔ يزكي ↔ زكى، صلاة ↔ مصلين ↔ صلوات).'
                  : ''}
              </p>

              {/* Expandable Advanced Filter Drawer (`تصفية`) */}
              {isFiltersOpen && (
                <div className="pt-4 border-t border-border/60 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    <SearchableFacetSelect
                      label="تصفية حسب السلسلة"
                      placeholder="ابحث عن سلسلة..."
                      allLabel="كل السلاسل"
                      options={facetOptions.series}
                      value={urlSeriesId}
                      onChange={(val) =>
                        updateParams({ series: val || null, seriesId: null, book: null, bookId: null })
                      }
                      icon={Layers}
                    />
                    <SearchableFacetSelect
                      label="تصفية حسب البرنامج / الشيخ"
                      placeholder="ابحث عن برنامج أو شيخ..."
                      allLabel="كل البرامج"
                      options={facetOptions.programs}
                      value={urlProgramId}
                      onChange={(val) => updateParams({ program: val || null, programId: null })}
                      icon={Mic2}
                    />
                    <SearchableFacetSelect
                      label="تصفية حسب الكتاب"
                      placeholder="ابحث عن كتاب..."
                      allLabel="كل الكتب"
                      options={facetOptions.books}
                      value={urlBookId}
                      onChange={(val) =>
                        updateParams({ book: val || null, bookId: null, series: null, seriesId: null })
                      }
                      icon={BookOpen}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold text-muted-foreground flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-primary" />
                        <span>اللغة</span>
                      </Label>
                      <Select
                        value={urlLang}
                        onValueChange={(v) => updateParams({ lang: v === 'all' ? null : v })}
                      >
                        <SelectTrigger className="h-10 rounded-xl bg-background border-border text-xs font-bold">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="all">كل اللغات</SelectItem>
                          <SelectItem value="ar">العربية</SelectItem>
                          <SelectItem value="en">English</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold text-muted-foreground flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-primary" />
                        <span>مدة المحاضرة</span>
                      </Label>
                      <Select
                        value={urlDuration}
                        onValueChange={(v) => updateParams({ duration: v === 'any' ? null : v })}
                      >
                        <SelectTrigger className="h-10 rounded-xl bg-background border-border text-xs font-bold">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="any">أي مدة</SelectItem>
                          <SelectItem value="under30">أقل من 30 دقيقة</SelectItem>
                          <SelectItem value="30to60">30 - 60 دقيقة</SelectItem>
                          <SelectItem value="over60">أكثر من ساعة</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold text-muted-foreground flex items-center gap-1.5">
                        <Filter className="w-3.5 h-3.5 text-primary" />
                        <span>الترتيب</span>
                      </Label>
                      <Select
                        value={urlSort}
                        onValueChange={(v) => updateParams({ sort: v === 'relevance' ? null : v })}
                      >
                        <SelectTrigger className="h-10 rounded-xl bg-background border-border text-xs font-bold">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="relevance">الأقرب صلة</SelectItem>
                          <SelectItem value="newest">الأحدث نشراً</SelectItem>
                          <SelectItem value="oldest">الأقدم نشراً</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {activeAdvancedFilterCount > 0 && (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={resetAllFilters}
                        className="text-xs font-bold text-primary hover:bg-primary/10 gap-1.5 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>إعادة ضبط جميع الفلاتر</span>
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Content Type Radio Filters with Live Counts */}
              {hasQuery && (
                <div className="pt-3 border-t border-border/60 flex flex-wrap items-center gap-2" role="radiogroup" aria-label="تصفية حسب نوع المحتوى">
                  {TYPE_FILTERS.map((tf) => {
                    const Icon = tf.icon;
                    const count = counts[tf.id] || 0;
                    const active = urlType === tf.id;
                    return (
                      <button
                        key={tf.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => updateParams({ type: tf.id === 'all' ? null : tf.id })}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer tabular-nums',
                          active
                            ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                            : 'bg-background text-muted-foreground border-border hover:border-primary/40 hover:text-foreground',
                          count === 0 && !active && 'opacity-55'
                        )}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tf.label}</span>
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded-full text-[10px] font-black',
                            active
                              ? 'bg-primary-foreground/20 text-primary-foreground'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Results / Loading / Empty / Starter Examples */}
            {error ? (
              <div className="rounded-3xl border border-destructive/30 bg-destructive/10 p-8 text-center space-y-2">
                <AlertCircle className="w-8 h-8 text-destructive mx-auto" />
                <p className="text-sm font-bold text-foreground">{error}</p>
              </div>
            ) : isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3">
                <Loader2 className="animate-spin h-9 w-9 text-primary" />
                <p className="text-xs font-bold text-muted-foreground">
                  جاري البحث ومطابقة الصيغ العربية والنصوص...
                </p>
              </div>
            ) : !hasQuery ? (
              <div className="space-y-6">
                {/* Clickable Example Queries */}
                <section className="bento-card rounded-3xl p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <h2 className="text-sm sm:text-base font-black text-foreground">
                      أمثلة بحث جاهزة للتجربة
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {EXAMPLE_QUERIES.map((example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => setInputValue(example)}
                        className="px-4 py-2 rounded-full bg-muted/60 hover:bg-primary hover:text-primary-foreground border border-border hover:border-primary text-xs sm:text-sm font-bold text-foreground transition-all cursor-pointer"
                      >
                        {example}
                      </button>
                    ))}
                  </div>
                </section>

                {/* Feature Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    {
                      icon: SearchIcon,
                      title: '4 أنماط مطابقة ومطابقة الصيغ',
                      desc: 'ابحث بالأقرب صلة أو كل الكلمات أو أي كلمة أو العبارة نفسها، مع مطابقة التصريفات والجذور العربية مثل (تزكية ↔ يزكي ↔ زكى).',
                    },
                    {
                      icon: ListVideo,
                      title: 'نتائج داخل التفريغ النصي بالدقيقة',
                      desc: 'تظهر مقتطفات مميّزة من تفريغ المحاضرات مع روابط زمنية تقفز بك مباشرةً إلى اللحظة المطلوبة.',
                    },
                    {
                      icon: Sparkles,
                      title: 'مساعد بحثي موثّق بالمصادر',
                      desc: 'انتقل لتبويب «اسأل سؤالًا» لطرح سؤال مفتوح واستلام إجابة آلية مستندة إلى أرشيف المنصة مع أرقام المصادر.',
                    },
                  ].map((card, i) => (
                    <div
                      key={i}
                      className="bento-card rounded-2xl p-5 space-y-2.5 text-center"
                    >
                      <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto text-primary">
                        <card.icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-foreground">{card.title}</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">{card.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : !hasResults ? (
              <div className="text-center py-16 px-4 bg-card/50 border border-dashed border-border rounded-3xl space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-muted flex items-center justify-center">
                  <SearchIcon className="h-7 w-7 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-black text-foreground">لا توجد نتائج مطابقة</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    لم نعثر على نتائج مطابقة لـ «{debouncedQuery}» بالإعدادات الحالية.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {urlMatch !== 'any' && (
                    <Button
                      variant="outline"
                      onClick={() => updateParams({ match: 'any', morph: null })}
                      className="rounded-xl font-bold cursor-pointer"
                    >
                      جرّب «أي كلمة» مع مطابقة الصيغ
                    </Button>
                  )}
                  <Button
                    onClick={() => updateParams({ mode: 'rag', q: debouncedQuery })}
                    className="rounded-xl font-bold gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>اسأل المساعد البحثي</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-10">
                {/* Summary line */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-muted-foreground px-1">
                  <p>
                    تم العثور على <strong className="text-foreground tabular-nums">{data?.total || 0}</strong> نتيجة
                    عن <strong className="text-primary">«{debouncedQuery}»</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => updateParams({ mode: 'rag', q: debouncedQuery })}
                    className="text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>تلخيص وإجابة ذكية عن هذا البحث</span>
                  </button>
                </div>

                {/* ── LECTURES ── */}
                {results && results.lectures.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-lg sm:text-xl font-black text-foreground flex items-center gap-2">
                      <ListVideo className="w-5 h-5 text-emerald-500" />
                      <span>المحاضرات</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {counts.lectures}
                      </span>
                    </h2>

                    <div className="space-y-3.5">
                      {results.lectures.map((lec) => (
                        <article
                          key={lec.id}
                          className="bento-card rounded-2xl p-4 sm:p-5 space-y-3.5 hover:border-primary/40 transition-colors"
                        >
                          <div className="flex flex-col sm:flex-row gap-4">
                            <Link
                              href={`/lectures/${lec.slug}`}
                              className="relative w-full sm:w-44 aspect-video rounded-xl overflow-hidden bg-muted shrink-0 border border-border/60"
                            >
                              <Image
                                src={getLectureThumb(lec)}
                                alt={lec.title}
                                fill
                                sizes="(max-width: 640px) 100vw, 176px"
                                className="object-cover"
                              />
                              {lec.duration > 0 && (
                                <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-bold tabular-nums">
                                  {formatDuration(lec.duration)}
                                </span>
                              )}
                            </Link>

                            <div className="flex-1 min-w-0 space-y-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {lec.matchedIn?.includes('title') && (
                                  <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                                    عنوان
                                  </span>
                                )}
                                {lec.matchedIn?.includes('transcript') && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold tabular-nums">
                                    تفريغ نصي ({lec.totalTranscriptHits})
                                  </span>
                                )}
                                {lec.matchedByMorph && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                    مطابقة صرفية
                                  </span>
                                )}
                                {lec.programName && (
                                  <span className="text-[11px] font-semibold text-muted-foreground">
                                    {lec.programName}
                                  </span>
                                )}
                                {lec.seriesTitle && (
                                  <span className="text-[11px] font-semibold text-muted-foreground">
                                    • {lec.seriesTitle}
                                  </span>
                                )}
                              </div>

                              <Link
                                href={`/lectures/${lec.slug}`}
                                className="text-base sm:text-lg font-black text-foreground hover:text-primary transition-colors block leading-snug"
                              >
                                <HighlightedText
                                  text={lec.title}
                                  query={debouncedQuery}
                                  matchMode={urlMatch}
                                  morph={urlMorph}
                                />
                              </Link>

                              {lec.descriptionSnippet && (
                                <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                                  <HighlightedText
                                    text={lec.descriptionSnippet}
                                    query={debouncedQuery}
                                    matchMode={urlMatch}
                                    morph={urlMorph}
                                  />
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Timestamped Transcript Snippets */}
                          {lec.transcriptHits?.length > 0 && (
                            <div className="pt-3 border-t border-border/60 space-y-2">
                              <p className="text-[11px] font-bold text-muted-foreground">
                                مقتطفات من التفريغ النصي (اضغط على الوقت للانتقال المباشر):
                              </p>
                              <div className="space-y-1.5">
                                {lec.transcriptHits.map((hit: TranscriptSearchHit, hIdx: number) => (
                                  <Link
                                    key={hIdx}
                                    href={`/lectures/${lec.slug}?t=${hit.timestamp}`}
                                    className="flex items-start gap-2.5 p-2.5 rounded-xl bg-muted/40 hover:bg-primary/10 border border-border/60 hover:border-primary/30 transition-colors group"
                                  >
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-background border border-border text-[11px] font-mono font-bold text-primary shrink-0 tabular-nums mt-0.5 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                      <Clock className="w-3 h-3" />
                                      {formatCompactTimestamp(hit.timestamp)}
                                    </span>
                                    <p className="text-xs text-foreground/90 leading-relaxed flex-1">
                                      <HighlightedText
                                        text={hit.text}
                                        ranges={hit.ranges}
                                      />
                                    </p>
                                  </Link>
                                ))}
                              </div>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  </section>
                )}

                {/* ── SERIES ── */}
                {results && results.series.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-lg sm:text-xl font-black text-foreground flex items-center gap-2">
                      <Layers className="w-5 h-5 text-purple-500" />
                      <span>السلاسل العلمية</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 tabular-nums">
                        {counts.series}
                      </span>
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {results.series.map((s) => (
                        <article
                          key={s.id}
                          className="bento-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 hover:border-primary/40 transition-colors"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground font-bold">
                              <span>{s.programName || 'سلسلة علمية'}</span>
                              {s.lectureCount > 0 && <span>• {s.lectureCount} محاضرة</span>}
                              {s.matchedByMorph && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px]">
                                  مطابقة صرفية
                                </span>
                              )}
                            </div>
                            <Link
                              href={`/series/${s.slug}`}
                              className="text-base font-black text-foreground hover:text-primary transition-colors block"
                            >
                              <HighlightedText
                                text={s.title}
                                query={debouncedQuery}
                                matchMode={urlMatch}
                                morph={urlMorph}
                              />
                            </Link>
                            {s.description && (
                              <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                                <HighlightedText
                                  text={s.description}
                                  query={debouncedQuery}
                                  matchMode={urlMatch}
                                  morph={urlMorph}
                                />
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50">
                            <Button asChild size="sm" className="h-8 px-3 rounded-xl text-xs font-bold">
                              <Link href={`/series/${s.slug}`}>عرض السلسلة</Link>
                            </Button>
                            <Button
                              asChild
                              variant="outline"
                              size="sm"
                              className="h-8 px-3 rounded-xl text-xs font-bold gap-1"
                            >
                              <Link href={`/rag?seriesId=${encodeURIComponent(s.id)}&q=${encodeURIComponent(debouncedQuery)}`}>
                                <Sparkles className="w-3 h-3 text-primary" />
                                <span>اسأل عن السلسلة</span>
                              </Link>
                            </Button>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )}

                {/* ── PROGRAMS ── */}
                {results && results.programs.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-lg sm:text-xl font-black text-foreground flex items-center gap-2">
                      <Mic2 className="w-5 h-5 text-primary" />
                      <span>البرامج والقنوات</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-primary/10 text-primary tabular-nums">
                        {counts.programs}
                      </span>
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {results.programs.map((p) => (
                        <Link
                          key={p.id}
                          href={`/programs/${p.slug}`}
                          className="bento-card rounded-2xl p-4 hover:border-primary/40 transition-colors space-y-1.5 block"
                        >
                          <h3 className="text-sm sm:text-base font-black text-foreground">
                            <HighlightedText
                              text={p.name}
                              query={debouncedQuery}
                              matchMode={urlMatch}
                              morph={urlMorph}
                            />
                          </h3>
                          {p.bio && (
                            <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                              <HighlightedText
                                text={p.bio}
                                query={debouncedQuery}
                                matchMode={urlMatch}
                                morph={urlMorph}
                              />
                            </p>
                          )}
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {/* ── BOOKS ── */}
                {results && results.books.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-lg sm:text-xl font-black text-foreground flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-amber-500" />
                      <span>الكتب</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 tabular-nums">
                        {counts.books}
                      </span>
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {results.books.map((b) => (
                        <article
                          key={b.id}
                          className="bento-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 hover:border-primary/40 transition-colors"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                {b.hasFullText ? 'نص الكتاب المفهرس' : 'بيانات الكتاب وملخصه'}
                              </span>
                              {b.category && (
                                <span className="text-[11px] font-semibold text-muted-foreground">
                                  {b.category}
                                </span>
                              )}
                              {b.matchedByMorph && (
                                <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                                  مطابقة صرفية
                                </span>
                              )}
                            </div>

                            <h3 className="text-base font-black text-foreground">
                              <HighlightedText
                                text={b.title}
                                query={debouncedQuery}
                                matchMode={urlMatch}
                                morph={urlMorph}
                              />
                            </h3>
                            {b.author && (
                              <p className="text-xs font-bold text-muted-foreground">
                                المؤلف:{' '}
                                <HighlightedText
                                  text={b.author}
                                  query={debouncedQuery}
                                  matchMode={urlMatch}
                                  morph={urlMorph}
                                />
                              </p>
                            )}
                            {b.snippet && (
                              <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                                <HighlightedText
                                  text={b.snippet}
                                  query={debouncedQuery}
                                  matchMode={urlMatch}
                                  morph={urlMorph}
                                />
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50">
                            <Button asChild size="sm" className="h-8 px-3 rounded-xl text-xs font-bold">
                              <Link href="/books">فتح في المكتبة</Link>
                            </Button>
                            <Button
                              asChild
                              variant="outline"
                              size="sm"
                              className="h-8 px-3 rounded-xl text-xs font-bold gap-1"
                            >
                              <Link href={`/rag?bookId=${encodeURIComponent(b.id)}&q=${encodeURIComponent(debouncedQuery)}`}>
                                <Sparkles className="w-3 h-3 text-primary" />
                                <span>اسأل عن الكتاب</span>
                              </Link>
                            </Button>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )}

                {/* ── SHUBUHAT (490 verified entries!) ── */}
                {results && results.shubuhat.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-lg sm:text-xl font-black text-foreground flex items-center gap-2">
                      <ShieldAlert className="w-5 h-5 text-sky-500" />
                      <span>تفنيد الشبهات</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 tabular-nums">
                        {counts.shubuhat}
                      </span>
                    </h2>
                    <div className="space-y-3">
                      {results.shubuhat.map((s) => {
                        const isOpen = expandedShubuhat.has(s.id);
                        return (
                          <article
                            key={s.id}
                            className="bento-card rounded-2xl p-4 sm:p-5 space-y-2.5 hover:border-primary/40 transition-colors"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                                {s.category}
                              </span>
                              {s.matchedByMorph && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                  مطابقة صرفية
                                </span>
                              )}
                            </div>

                            <h3 className="text-sm sm:text-base font-black text-foreground leading-snug">
                              <HighlightedText
                                text={s.question}
                                query={debouncedQuery}
                                matchMode={urlMatch}
                                morph={urlMorph}
                              />
                            </h3>

                            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                              <HighlightedText
                                text={isOpen ? s.answer : s.snippet || s.summary}
                                query={debouncedQuery}
                                matchMode={urlMatch}
                                morph={urlMorph}
                              />
                            </p>

                            {isOpen && s.sources && (
                              <p className="text-[11px] font-semibold text-primary pt-1 border-t border-border/50">
                                المراجع: {s.sources}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => toggleExpanded(setExpandedShubuhat, s.id)}
                                className="h-7 px-2.5 rounded-lg text-xs font-bold text-primary cursor-pointer"
                              >
                                {isOpen ? 'إخفاء الجواب الكامل' : 'قراءة الجواب الكامل'}
                              </Button>
                              <Link
                                href="/shubuhat"
                                className="text-xs font-bold text-muted-foreground hover:text-primary"
                              >
                                فتح قسم الشبهات
                              </Link>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* ── Q&A (`question_answers`) ── */}
                {results && results.qa.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-lg sm:text-xl font-black text-foreground flex items-center gap-2">
                      <HelpCircle className="w-5 h-5 text-rose-500" />
                      <span>سؤال وجواب</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 tabular-nums">
                        {counts.qa}
                      </span>
                    </h2>
                    <div className="space-y-3">
                      {results.qa.map((q) => {
                        const isOpen = expandedQa.has(q.id);
                        return (
                          <article
                            key={q.id}
                            className="bento-card rounded-2xl p-4 sm:p-5 space-y-2 hover:border-primary/40 transition-colors"
                          >
                            <h3 className="text-sm sm:text-base font-black text-foreground leading-snug">
                              <HighlightedText
                                text={q.question}
                                query={debouncedQuery}
                                matchMode={urlMatch}
                                morph={urlMorph}
                              />
                            </h3>
                            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                              <HighlightedText
                                text={isOpen ? q.answer : q.snippet || q.answer}
                                query={debouncedQuery}
                                matchMode={urlMatch}
                                morph={urlMorph}
                              />
                            </p>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleExpanded(setExpandedQa, q.id)}
                              className="h-7 px-2.5 rounded-lg text-xs font-bold text-primary cursor-pointer"
                            >
                              {isOpen ? 'عرض مختصر' : 'عرض الإجابة كاملة'}
                            </Button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SearchFallbackSkeleton() {
  return (
    <div className="container mx-auto max-w-6xl px-3 sm:px-6 pt-6 md:pt-10 space-y-6" dir="rtl">
      <Skeleton className="h-44 w-full rounded-3xl" />
      <Skeleton className="h-20 w-full rounded-3xl" />
      <Skeleton className="h-40 w-full rounded-3xl" />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchFallbackSkeleton />}>
      <SearchPageInner />
    </Suspense>
  );
}
