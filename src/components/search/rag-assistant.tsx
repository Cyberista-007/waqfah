'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Filter,
  HelpCircle,
  Layers,
  ListVideo,
  Loader2,
  Mic2,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { SearchableFacetSelect, type FacetOption } from '@/components/search/searchable-facet-select';
import { HighlightedText } from '@/components/search/highlighted-text';
import { formatCompactTimestamp } from '@/lib/transcript-utils';
import { resolveApiUrl } from '@/lib/route-param';
import { cn } from '@/lib/utils';
import type { SearchScopeType } from '@/lib/arabic-search';
import { useToast } from '@/hooks/use-toast';

export interface RagSourceItem {
  index: number;
  id: string;
  type: Exclude<SearchScopeType, 'all' | 'programs'>;
  docId: string;
  title: string;
  subtitle: string;
  href: string;
  timestamp?: number;
  snippet: string;
  score: number;
}

export interface RagClientPassage {
  id: string;
  type: Exclude<SearchScopeType, 'all' | 'programs'>;
  docId: string;
  title: string;
  subtitle: string;
  href: string;
  timestamp?: number;
  text: string;
  seriesId?: string;
  programId?: string;
  bookId?: string;
  lectureId?: string;
}

export interface RagFacets {
  series: FacetOption[];
  programs: FacetOption[];
  books: FacetOption[];
}

interface RagMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  question?: string;
  sources?: RagSourceItem[];
  fallback?: boolean;
  fallbackReason?: string;
  model?: string;
}

interface RagAssistantProps {
  initialQuery?: string;
  autoSubmitInitialQuery?: boolean;
  initialTypes?: SearchScopeType[];
  initialSeriesId?: string;
  initialProgramId?: string;
  initialBookId?: string;
  initialLectureId?: string;
  /** When embedded inside a specific series/book, lock and label the scope */
  lockedScopeLabel?: string;
  starterQuestions?: string[];
  facets?: RagFacets;
  clientPassages?: RagClientPassage[];
  compact?: boolean;
}

const DEFAULT_STARTERS = [
  'كيف نثق في حفظ القرآن الكريم عبر التاريخ؟',
  'ما مفهوم تزكية النفس وكيف يبدأ المسلم بإصلاح قلبه؟',
  'كيف نقبل أحاديث الآحاد في مسائل العقيدة والتشريع؟',
  'إذا كان كل شيء مكتوباً في القضاء والقدر فلماذا نُحاسب؟',
  'لماذا اعتمد المحدثون علم الإسناد وما أهميته في حفظ السنة؟',
  'كيف نجمع بين ثبات الشريعة وتغير الواقع المعاصر؟',
];

const SOURCE_TYPE_CHIPS: Array<{
  id: SearchScopeType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: 'الكل', icon: Sparkles },
  { id: 'lectures', label: 'المحاضرات', icon: ListVideo },
  { id: 'series', label: 'السلاسل', icon: Layers },
  { id: 'books', label: 'الكتب', icon: BookOpen },
  { id: 'shubuhat', label: 'الشبهات', icon: ShieldAlert },
  { id: 'qa', label: 'سؤال وجواب', icon: HelpCircle },
];

function getSourceMeta(type: string) {
  switch (type) {
    case 'lectures':
      return {
        label: 'محاضرة',
        icon: ListVideo,
        badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
      };
    case 'series':
      return {
        label: 'سلسلة',
        icon: Layers,
        badgeClass: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25',
      };
    case 'books':
      return {
        label: 'كتاب',
        icon: BookOpen,
        badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
      };
    case 'shubuhat':
      return {
        label: 'تفنيد الشبهات',
        icon: ShieldAlert,
        badgeClass: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
      };
    case 'qa':
      return {
        label: 'سؤال وجواب',
        icon: HelpCircle,
        badgeClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25',
      };
    default:
      return {
        label: 'مصدر',
        icon: Sparkles,
        badgeClass: 'bg-primary/10 text-primary border-primary/25',
      };
  }
}

/**
 * Safely renders inline markdown bold (`**...**`) and interactive citation markers (`[1]`).
 */
function renderInlineAnswer(
  line: string,
  sources: RagSourceItem[],
  msgId: string,
  onCitationClick: (msgId: string, index: number) => void
): React.ReactNode[] {
  const tokenRe = /(\*\*(?:(?!\*\*).)+\*\*|\[\d+\])/g;
  const parts = line.split(tokenRe);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-black text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    const citeMatch = part.match(/^\[(\d+)\]$/);
    if (citeMatch) {
      const num = parseInt(citeMatch[1], 10);
      const source = sources.find((s) => s.index === num);
      if (source) {
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onCitationClick(msgId, num)}
            title={`الانتقال إلى المصدر: ${source.title}`}
            className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 mx-0.5 rounded-full bg-primary/15 hover:bg-primary text-primary hover:text-primary-foreground text-[11px] font-black border border-primary/30 transition-colors cursor-pointer align-baseline tabular-nums"
          >
            {num}
          </button>
        );
      }
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedRagAnswer({
  text,
  sources,
  msgId,
  onCitationClick,
}: {
  text: string;
  sources: RagSourceItem[];
  msgId: string;
  onCitationClick: (msgId: string, index: number) => void;
}) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyBase: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keyBase}`} className="space-y-2 pr-4 list-disc marker:text-primary">
        {listItems.map((li, i) => (
          <li key={i} className="leading-relaxed">
            {renderInlineAnswer(li, sources, msgId, onCitationClick)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList(`empty-${idx}`);
      return;
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
      listItems.push(trimmed.slice(2).trim());
      return;
    }
    flushList(`pre-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInlineAnswer(trimmed, sources, msgId, onCitationClick)}
      </p>
    );
  });
  flushList('end');

  return <div className="space-y-3 text-sm sm:text-[15px] text-foreground/95">{blocks}</div>;
}

export function RagAssistant({
  initialQuery = '',
  autoSubmitInitialQuery = false,
  initialTypes = ['all'],
  initialSeriesId = '',
  initialProgramId = '',
  initialBookId = '',
  initialLectureId = '',
  lockedScopeLabel,
  starterQuestions = DEFAULT_STARTERS,
  facets: externalFacets,
  clientPassages,
  compact = false,
}: RagAssistantProps) {
  const { toast } = useToast();

  const [input, setInput] = useState(initialQuery);
  const [messages, setMessages] = useState<RagMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [highlightedSource, setHighlightedSource] = useState<string | null>(null);

  const [selectedTypes, setSelectedTypes] = useState<SearchScopeType[]>(
    initialTypes.length > 0 ? initialTypes : ['all']
  );
  const [seriesId, setSeriesId] = useState(initialSeriesId);
  const [programId, setProgramId] = useState(initialProgramId);
  const [bookId, setBookId] = useState(initialBookId);
  const [isScopeOpen, setIsScopeOpen] = useState(false);
  const [localFacets, setLocalFacets] = useState<RagFacets>({
    series: [],
    programs: [],
    books: [],
  });

  const hasAutoSubmittedRef = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);

  const effectiveFacets = externalFacets || localFacets;

  // Fetch facets once if parent didn't pass them and scope is unlocked
  useEffect(() => {
    if (externalFacets || lockedScopeLabel) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(resolveApiUrl('/api/search/?meta=1'));
        if (!res.ok) return;
        const json = await res.json();
        if (cancelled || !json?.facets) return;
        setLocalFacets({
          series: (json.facets.series || []).map((s: any) => ({
            id: s.id,
            label: s.title,
            count: s.count,
          })),
          programs: (json.facets.programs || []).map((p: any) => ({
            id: p.id,
            label: p.name,
            count: p.count,
          })),
          books: (json.facets.books || []).map((b: any) => ({
            id: b.id,
            label: b.title,
            subtitle: b.author || b.category,
          })),
        });
      } catch {
        // silent
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [externalFacets, lockedScopeLabel]);

  const toggleTypeChip = (typeId: SearchScopeType) => {
    if (typeId === 'all') {
      setSelectedTypes(['all']);
      return;
    }
    setSelectedTypes((prev) => {
      const clean = prev.filter((t) => t !== 'all');
      const exists = clean.includes(typeId);
      const next = exists ? clean.filter((t) => t !== typeId) : [...clean, typeId];
      return next.length === 0 ? ['all'] : next;
    });
  };

  const askQuestion = useCallback(
    async (questionText: string) => {
      const clean = questionText.trim();
      if (!clean || isLoading) return;

      const userMsg: RagMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: clean,
      };
      const priorHistory = messages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text.slice(0, 600),
      }));

      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setIsLoading(true);

      try {
        const res = await fetch(resolveApiUrl('/api/search/rag/'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: clean,
            history: priorHistory,
            scope: {
              types: lockedScopeLabel ? ['lectures', 'series'] : selectedTypes,
              seriesId: seriesId || undefined,
              programId: programId || undefined,
              bookId: bookId || undefined,
              lectureId: initialLectureId || undefined,
            },
            clientPassages: clientPassages && clientPassages.length > 0 ? clientPassages : undefined,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.message || 'تعذر معالجة السؤال البحثي.');
        }

        const assistantMsg: RagMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer || 'لم تُرجع إجابة.',
          question: clean,
          sources: Array.isArray(data.sources) ? data.sources : [],
          fallback: Boolean(data.fallback),
          fallbackReason: data.fallbackReason,
          model: data.model,
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err: any) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: err?.message || 'حدث خطأ أثناء الاتصال بالمساعد البحثي. يرجى المحاولة لاحقاً.',
            sources: [],
            fallback: true,
          },
        ]);
      } finally {
        setIsLoading(false);
        setTimeout(() => {
          endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 120);
      }
    },
    [
      isLoading,
      messages,
      lockedScopeLabel,
      selectedTypes,
      seriesId,
      programId,
      bookId,
      initialLectureId,
      clientPassages,
    ]
  );

  // Optionally auto-submit when deep-linked from `/search` or `/rag?q=...`
  useEffect(() => {
    if (autoSubmitInitialQuery && initialQuery.trim() && !hasAutoSubmittedRef.current) {
      hasAutoSubmittedRef.current = true;
      void askQuestion(initialQuery.trim());
    }
  }, [autoSubmitInitialQuery, initialQuery, askQuestion]);

  // Sync external initial query updates cleanly when user pivots from keyword tab
  useEffect(() => {
    if (initialQuery && messages.length === 0) {
      setInput(initialQuery);
    }
  }, [initialQuery, messages.length]);

  const handleCitationClick = useCallback((msgId: string, index: number) => {
    const key = `${msgId}-src-${index}`;
    setHighlightedSource(key);
    const el = document.getElementById(key);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setTimeout(() => {
      setHighlightedSource((curr) => (curr === key ? null : curr));
    }, 2200);
  }, []);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast({ title: 'تم نسخ الإجابة بنجاح' });
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
    } catch {
      toast({ variant: 'destructive', title: 'فشل نسخ النص' });
    }
  };

  const activeScopeSummary = useMemo(() => {
    const parts: string[] = [];
    if (lockedScopeLabel) {
      parts.push(lockedScopeLabel);
      return parts;
    }
    if (!selectedTypes.includes('all')) {
      parts.push(
        selectedTypes
          .map((id) => SOURCE_TYPE_CHIPS.find((c) => c.id === id)?.label || id)
          .join('، ')
      );
    }
    if (seriesId) {
      const s = effectiveFacets.series.find((x) => x.id === seriesId);
      parts.push(`سلسلة: ${s?.label || seriesId}`);
    }
    if (programId) {
      const p = effectiveFacets.programs.find((x) => x.id === programId);
      parts.push(`برنامج: ${p?.label || programId}`);
    }
    if (bookId) {
      const b = effectiveFacets.books.find((x) => x.id === bookId);
      parts.push(`كتاب: ${b?.label || bookId}`);
    }
    return parts;
  }, [lockedScopeLabel, selectedTypes, seriesId, programId, bookId, effectiveFacets]);

  return (
    <div className={cn('space-y-5', compact && 'space-y-4')} dir="rtl">
      {/* ── Source Scope Controls (`تحديد المصادر`) ── */}
      <div className="rounded-2xl border border-border bg-card/80 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-foreground">
              <Sparkles className="w-4 h-4 text-primary" />
              <span>{lockedScopeLabel ? 'نطاق البحث:' : 'تحديد المصادر:'}</span>
            </span>

            {lockedScopeLabel ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/25 text-primary text-xs font-bold">
                <Layers className="w-3.5 h-3.5" />
                <span>{lockedScopeLabel}</span>
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {SOURCE_TYPE_CHIPS.map((chip) => {
                  const Icon = chip.icon;
                  const active =
                    chip.id === 'all'
                      ? selectedTypes.includes('all')
                      : selectedTypes.includes(chip.id);
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => toggleTypeChip(chip.id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer',
                        active
                          ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                          : 'bg-background text-muted-foreground border-border hover:border-primary/40 hover:text-foreground'
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{chip.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!lockedScopeLabel && (
              <Button
                type="button"
                variant={isScopeOpen ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setIsScopeOpen((v) => !v)}
                className="h-8 px-3 rounded-full text-xs font-bold gap-1.5 cursor-pointer"
              >
                <Filter className="w-3.5 h-3.5" />
                <span>تصفية دقيقة</span>
                {(seriesId || programId || bookId) && (
                  <span className="w-2 h-2 rounded-full bg-primary" />
                )}
              </Button>
            )}

            {messages.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMessages([])}
                className="h-8 px-3 rounded-full text-xs font-bold gap-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>محادثة جديدة</span>
              </Button>
            )}
          </div>
        </div>

        {/* Specific Facets Drawer */}
        {!lockedScopeLabel && isScopeOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-border/60">
            <SearchableFacetSelect
              label="تحديد سلسلة"
              placeholder="ابحث في السلاسل..."
              allLabel="جميع السلاسل"
              options={effectiveFacets.series}
              value={seriesId}
              onChange={(v) => {
                setSeriesId(v);
                if (v) setBookId('');
              }}
              icon={Layers}
            />
            <SearchableFacetSelect
              label="تحديد برنامج / شيخ"
              placeholder="ابحث في البرامج..."
              allLabel="جميع البرامج"
              options={effectiveFacets.programs}
              value={programId}
              onChange={setProgramId}
              icon={Mic2}
            />
            <SearchableFacetSelect
              label="تحديد كتاب"
              placeholder="ابحث في الكتب..."
              allLabel="جميع الكتب"
              options={effectiveFacets.books}
              value={bookId}
              onChange={(v) => {
                setBookId(v);
                if (v) setSeriesId('');
              }}
              icon={BookOpen}
            />
          </div>
        )}

        {activeScopeSummary.length > 0 && !lockedScopeLabel && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-primary">
            <span>النطاق النشط:</span>
            {activeScopeSummary.map((txt, idx) => (
              <span
                key={idx}
                className="px-2.5 py-0.5 rounded-full bg-primary/10 border border-primary/20"
              >
                {txt}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* ── Conversation Thread / Starter Questions ── */}
      {messages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/40 p-5 sm:p-7 space-y-5">
          <div className="text-center space-y-1.5 max-w-xl mx-auto">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-base sm:text-lg font-black font-headline text-foreground">
              {lockedScopeLabel
                ? `اسأل المساعد البحثي داخل ${lockedScopeLabel}`
                : 'اطرح سؤالك ليُجاب من محتوى المنصة مع مصادره'}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              يستخرج المساعد المقتطفات الأقرب صلةً باستخدام البحث الصرفي العربي، ثم يصوغ إجابة موثّقة بأرقام المصادر والروابط الزمنية المباشرة.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold text-muted-foreground text-center">أسئلة مقترحة للبدء:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {starterQuestions.slice(0, 6).map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => void askQuestion(q)}
                  className="p-3.5 rounded-2xl border border-border bg-card hover:border-primary/40 hover:bg-primary/5 text-right text-xs sm:text-sm font-bold text-foreground transition-all cursor-pointer flex items-start justify-between gap-2 group"
                >
                  <span className="leading-snug">{q}</span>
                  <Sparkles className="w-3.5 h-3.5 text-primary/60 group-hover:text-primary shrink-0 mt-0.5" />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-3xl rounded-2xl rounded-tr-sm bg-primary text-primary-foreground px-4 py-3 text-sm font-bold shadow-sm">
                    {msg.text}
                  </div>
                </div>
              );
            }

            const sources = msg.sources || [];
            return (
              <div
                key={msg.id}
                className="rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-5"
              >
                {/* Answer Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/60">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-xs font-black text-foreground">
                        إجابة المساعد البحثي
                      </p>
                      <p className="text-[10px] text-muted-foreground font-semibold">
                        {msg.fallback
                          ? 'مقتطفات مستخرجة مباشرةً من الأرشيف (وضع الاحتياطي)'
                          : `مبنية على ${sources.length} ${sources.length === 1 ? 'مصدر موثق' : 'مصادر موثقة'}`}
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopy(msg.id, msg.text)}
                    className="h-8 px-3 rounded-xl text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    {copiedId === msg.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === msg.id ? 'تم النسخ' : 'نسخ الإجابة'}</span>
                  </Button>
                </div>

                {/* Grounded Formatted Body */}
                <FormattedRagAnswer
                  text={msg.text}
                  sources={sources}
                  msgId={msg.id}
                  onCitationClick={handleCitationClick}
                />

                {/* Numbered Sources Cards */}
                {sources.length > 0 && (
                  <div className="pt-4 border-t border-border/60 space-y-3">
                    <h4 className="text-xs font-black text-muted-foreground flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-primary" />
                      <span>المصادر المستشهد بها ({sources.length})</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {sources.map((src) => {
                        const meta = getSourceMeta(src.type);
                        const Icon = meta.icon;
                        const domId = `${msg.id}-src-${src.index}`;
                        const isHighlighted = highlightedSource === domId;

                        return (
                          <div
                            key={domId}
                            id={domId}
                            className={cn(
                              'rounded-2xl border p-3.5 bg-muted/30 transition-all space-y-2',
                              isHighlighted
                                ? 'border-primary ring-2 ring-primary/30 bg-primary/5'
                                : 'border-border/70 hover:border-primary/40'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-[11px] font-black shrink-0 tabular-nums">
                                  {src.index}
                                </span>
                                <span
                                  className={cn(
                                    'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0',
                                    meta.badgeClass
                                  )}
                                >
                                  <Icon className="w-3 h-3" />
                                  <span>{meta.label}</span>
                                </span>
                                {typeof src.timestamp === 'number' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-background border border-border text-[10px] font-mono font-bold text-foreground shrink-0 tabular-nums">
                                    <Clock className="w-2.5 h-2.5 text-primary" />
                                    {formatCompactTimestamp(src.timestamp)}
                                  </span>
                                )}
                              </div>

                              <Link
                                href={src.href}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline shrink-0"
                              >
                                <span>{typeof src.timestamp === 'number' ? 'انتقال للدقيقة' : 'فتح'}</span>
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                            </div>

                            <div className="space-y-1">
                              <Link
                                href={src.href}
                                className="text-xs sm:text-sm font-black text-foreground hover:text-primary transition-colors line-clamp-2 leading-snug block"
                              >
                                {src.title}
                              </Link>
                              {src.subtitle && (
                                <p className="text-[11px] font-semibold text-muted-foreground truncate">
                                  {src.subtitle}
                                </p>
                              )}
                            </div>

                            <p className="text-xs text-muted-foreground leading-relaxed line-clamp-4">
                              <HighlightedText
                                text={src.snippet}
                                query={msg.question || ''}
                                matchMode="any"
                                morph
                              />
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div className="rounded-3xl border border-border bg-card p-6 flex items-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin text-primary shrink-0" />
              <div>
                <p className="text-sm font-bold text-foreground">جاري البحث في الأرشيف وصياغة الإجابة...</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  يتم فحص النصوص ومطابقة صيغ الكلمات العربية وتوثيق المصادر
                </p>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

      {/* ── Question Composer ── */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void askQuestion(input);
        }}
        className="rounded-2xl border border-border bg-card p-3 sm:p-4 shadow-sm space-y-3"
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void askQuestion(input);
            }
          }}
          rows={compact ? 2 : 3}
          maxLength={800}
          placeholder={
            lockedScopeLabel
              ? `اكتب سؤالك حول ${lockedScopeLabel}...`
              : 'اكتب سؤالك البحثي هنا (مثال: ما الأدلة على حفظ القرآن الكريم؟)...'
          }
          className="resize-none bg-background border-border rounded-xl text-sm leading-relaxed"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>تنبيه: إجابات آلية مبنية على محتوى المنصة؛ يُرجى مراجعة المصادر المرفقة للتحقق.</span>
          </p>
          <Button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="h-10 px-5 rounded-xl font-bold gap-2 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>اسأل الآن</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
