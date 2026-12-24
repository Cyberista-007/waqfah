'use client';

import { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUser, useCollection } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { Play, Search, Share2, Clock, ListVideo, Rss, X, Flame, ArrowDownUp, Sparkles, LayoutGrid, List, Calendar } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { LectureCard } from '@/components/lecture-card';
import { SeriesCertificate } from './series-certificate';
import { HighlightedText } from '@/components/search/highlighted-text';
import { RagAssistant, type RagClientPassage } from '@/components/search/rag-assistant';
import {
  chunkTranscriptForRag,
  evaluateMultiFieldMatch,
  extractMatchedSnippet,
  findAdvancedMatchRanges,
  parseSearchQuery,
  searchTranscriptItems,
  type SearchMatchMode,
  type TranscriptSearchHit,
} from '@/lib/arabic-search';
import { formatCompactTimestamp, formatLectureDate } from '@/lib/transcript-utils';
import { formatDuration, formatTotalDuration, getVideoIdFromUrl, getInitials, normalizeArabic, cn } from '@/lib/utils';
import { getPlaceholderImage } from '@/lib/images';
import { useTranslation } from '@/lib/i18n';
import type { Series, Lecture, Program, ListenHistoryItem } from '@/lib/types';

interface SeriesClientPageProps {
  series: Series;
  lecturesInSeries: Lecture[];
  seriesCreator: Program | null;
}

type SeriesSort = 'order' | 'newest' | 'popular';

function getTimestampMs(ts: any): number {
  if (!ts) return 0;
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  if (typeof ts._seconds === 'number') return ts._seconds * 1000;
  const d = new Date(ts);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

export function SeriesClientPage({ series, lecturesInSeries, seriesCreator }: SeriesClientPageProps) {
  const { t, isRtl } = useTranslation();
  const router = useRouter();
  const { user } = useUser();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SeriesSort>('order');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [toolTab, setToolTab] = useState<'none' | 'search' | 'rag'>('none');
  const [deepQuery, setDeepQuery] = useState('');
  const [matchMode, setMatchMode] = useState<SearchMatchMode>('relevance');
  const [morph, setMorph] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('waqfah_series_view_mode');
      if (saved === 'grid' || saved === 'list') setViewMode(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleViewModeChange = (mode: 'grid' | 'list') => {
    setViewMode(mode);
    try {
      localStorage.setItem('waqfah_series_view_mode', mode);
    } catch {
      // ignore storage errors
    }
  };

  const listenHistoryPath = user ? `users/${user.uid}/listenHistory` : null;
  const { data: listenHistory } = useCollection<ListenHistoryItem>(listenHistoryPath, {
    where: ['seriesId', '==', series.id],
  });

  const filteredLectures = useMemo(() => {
    let list = lecturesInSeries;
    if (searchTerm.trim()) {
      const q = normalizeArabic(searchTerm.toLowerCase());
      list = list.filter((lecture) =>
        normalizeArabic(lecture.title.toLowerCase()).includes(q)
      );
    }

    if (sortBy === 'newest') {
      return [...list].sort(
        (a, b) => getTimestampMs(b.publishedAt || b.createdAt) - getTimestampMs(a.publishedAt || a.createdAt)
      );
    }
    if (sortBy === 'popular') {
      return [...list].sort(
        (a, b) => ((b.youtubeViewCount || 0) + (b.viewCount || 0)) - ((a.youtubeViewCount || 0) + (a.viewCount || 0))
      );
    }
    return list;
  }, [lecturesInSeries, searchTerm, sortBy]);

  const seriesProgress = useMemo(() => {
    if (!listenHistory || !lecturesInSeries || lecturesInSeries.length === 0) return 0;
    const completedLecturesCount = listenHistory.filter((item) => {
      const lecture = lecturesInSeries.find((l) => l.id === item.lectureId);
      return lecture && item.duration > 0 && item.position / item.duration > 0.95;
    }).length;
    return (completedLecturesCount / lecturesInSeries.length) * 100;
  }, [listenHistory, lecturesInSeries]);

  const totalDuration = useMemo(
    () => lecturesInSeries.reduce((acc, lecture) => acc + (lecture.duration || 0), 0),
    [lecturesInSeries]
  );

  // Build client-side RAG passages from series episodes so in-series Q&A works even under Firestore quota limits
  const seriesClientPassages = useMemo<RagClientPassage[]>(() => {
    const out: RagClientPassage[] = [];
    for (const lec of lecturesInSeries) {
      const chunks = chunkTranscriptForRag(lec.transcript, 520);
      if (chunks.length > 0) {
        for (const ch of chunks.slice(0, 60)) {
          out.push({
            id: `lec:${lec.id}:${ch.timestamp}`,
            type: 'lectures',
            docId: lec.id,
            title: lec.title,
            subtitle: series.title,
            href: `/lectures/${lec.slug}?t=${ch.timestamp}`,
            timestamp: ch.timestamp,
            text: ch.text,
            seriesId: series.id,
            programId: lec.programId,
            lectureId: lec.id,
          });
        }
      } else if (lec.description || lec.title) {
        out.push({
          id: `lec:${lec.id}:meta`,
          type: 'lectures',
          docId: lec.id,
          title: lec.title,
          subtitle: series.title,
          href: `/lectures/${lec.slug}`,
          text: (lec.description || lec.title).slice(0, 650),
          seriesId: series.id,
          programId: lec.programId,
          lectureId: lec.id,
        });
      }
      if (out.length >= 160) break;
    }
    return out;
  }, [lecturesInSeries, series.id, series.title]);

  const seriesTranscriptResults = useMemo(() => {
    const q = deepQuery.trim();
    if (!q) return [];
    const parsed = parseSearchQuery(q);
    if (!parsed.normPhrase || parsed.tokens.length === 0) return [];

    return lecturesInSeries
      .map((lec) => {
        const meta = evaluateMultiFieldMatch(
          [
            { text: lec.title || '', weight: 2.5 },
            { text: lec.description || '', weight: 1.1 },
          ],
          parsed,
          matchMode,
          morph
        );
        const trRes = searchTranscriptItems(lec.transcript, parsed, matchMode, morph, 3);
        if (!meta.matched && trRes.totalHits === 0) return null;

        const descRanges = lec.description
          ? findAdvancedMatchRanges(lec.description, q, matchMode, morph)
          : [];
        const snippet =
          meta.matchedFields.includes(1) && lec.description
            ? extractMatchedSnippet(lec.description, descRanges, 200)
            : '';

        return {
          lecture: lec,
          score: meta.score + trRes.hits.reduce((sum, h) => sum + h.score, 0),
          matchedByMorph:
            meta.matchedByMorph || (!meta.matched && trRes.hits.some((h) => h.matchedByMorph)),
          snippet,
          hits: trRes.hits as TranscriptSearchHit[],
          totalHits: trRes.totalHits,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.score - a.score);
  }, [deepQuery, lecturesInSeries, matchMode, morph]);

  const seriesStarterQuestions = useMemo(
    () => [
      `ما أبرز المحاور والأفكار الرئيسية في سلسلة «${series.title}»؟`,
      `ما الفوائد العلمية والتربوية التي يمكن استخلاصها من «${series.title}»؟`,
      `كيف رتبت حلقات هذه السلسلة وما الذي تبدأ به؟`,
      `ما أهم الأدلة أو الشواهد المذكورة في دروس السلسلة؟`,
    ],
    [series.title]
  );

  const handleShare = async () => {
    const shareData = {
      title: `${t('سلسلة:', 'Series:')} ${series.title}`,
      text: `${t('شاهد سلسلة', 'Watch series')} "${series.title}"`,
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast({ title: t('تم نسخ الرابط!', 'Link copied!') });
      }
    } catch {
      await navigator.clipboard.writeText(window.location.href);
      toast({ title: t('تم نسخ الرابط!', 'Link copied!') });
    }
  };

  const handlePlayAll = () => {
    const firstLecture = lecturesInSeries[0];
    if (firstLecture) {
      router.push(`/lectures/${firstLecture.slug}`);
    } else {
      toast({ variant: 'destructive', title: t('لا توجد محاضرات في هذه السلسلة.', 'No lectures in this series.') });
    }
  };

  const handleSubscribePodcast = async () => {
    const feedUrl = `${window.location.origin}/api/podcasts/${series.slug}`;
    try {
      await navigator.clipboard.writeText(feedUrl);
      toast({
        title: t('تم نسخ رابط البودكاست!', 'Podcast RSS URL copied!'),
        description: t(
          'يمكنك الآن لصق هذا الرابط في تطبيق البودكاست المفضل لديك للاشتراك ومتابعة السلسلة.',
          'Paste this RSS URL into your preferred podcast app to subscribe.'
        ),
      });
    } catch {
      toast({ variant: 'destructive', title: t('فشل نسخ الرابط', 'Failed to copy link'), description: feedUrl });
    }
  };

  const { imageUrl, imageHint } = useMemo(() => {
    if (lecturesInSeries && lecturesInSeries.length > 0) {
      const lectureWithImage = lecturesInSeries.find((l) => l.youtubeUrl || l.imageId);
      if (lectureWithImage) {
        const videoId = getVideoIdFromUrl(lectureWithImage.youtubeUrl);
        if (videoId) {
          return {
            imageUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
            imageHint: 'youtube thumbnail',
          };
        }
        const placeholder = getPlaceholderImage(lectureWithImage.imageId);
        if (placeholder) {
          return { imageUrl: placeholder.imageUrl, imageHint: placeholder.imageHint };
        }
      }
    }
    const seriesPlaceholder = getPlaceholderImage(series.imageId);
    return {
      imageUrl: seriesPlaceholder?.imageUrl || `https://picsum.photos/seed/${series.slug}/600/600`,
      imageHint: seriesPlaceholder?.imageHint || 'islamic art',
    };
  }, [lecturesInSeries, series.imageId, series.slug]);

  return (
    <div className="min-h-screen pb-24" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="container mx-auto px-3 sm:px-6 pt-6 md:pt-8 space-y-6 max-w-7xl">
        {/* Bento Series Overview Card */}
        <section className="bento-card rounded-3xl p-5 sm:p-7 flex flex-col md:flex-row gap-6 md:gap-8 items-center md:items-stretch">
          {/* Thumbnail */}
          <div className="relative w-full max-w-sm md:w-80 shrink-0 aspect-video rounded-2xl overflow-hidden bg-muted border border-border/60 shadow-sm">
            <Image
              src={imageUrl}
              alt={series.title}
              fill
              className="object-cover"
              priority
              data-ai-hint={imageHint}
            />
          </div>

          {/* Series Details */}
          <div className="flex-1 flex flex-col justify-between gap-4 text-center md:text-start min-w-0">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                {seriesCreator && (
                  <Link
                    href={`/programs/${seriesCreator.slug}`}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-muted border border-border hover:border-primary/40 transition-colors"
                  >
                    <Avatar className="h-5 w-5">
                      <AvatarImage src={seriesCreator.imageUrl} alt={seriesCreator.name} />
                      <AvatarFallback className="text-[10px] font-bold">
                        {getInitials(seriesCreator.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-xs font-bold text-foreground">{seriesCreator.name}</span>
                  </Link>
                )}

                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold tabular-nums">
                  <ListVideo className="w-3.5 h-3.5" />
                  <span>{lecturesInSeries.length} {t('محاضرة', 'Lectures')}</span>
                </span>

                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-muted text-muted-foreground text-xs font-semibold">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatTotalDuration(totalDuration)}</span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black font-headline text-foreground tracking-tight">
                {series.title}
              </h1>

              {series.description && (
                <p className="text-sm md:text-base text-muted-foreground leading-relaxed max-w-3xl">
                  {series.description}
                </p>
              )}
            </div>

            {/* User Progress */}
            {user && (
              <div className="bg-muted/50 border border-border/60 rounded-2xl p-3 space-y-1.5 max-w-md mx-auto md:mx-0 w-full">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted-foreground">{t('تقدّمك في السلسلة', 'Your progress')}</span>
                  <span className="text-primary tabular-nums">{Math.round(seriesProgress)}%</span>
                </div>
                <Progress value={seriesProgress} className="h-2" />
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-1">
              <Button onClick={handlePlayAll} className="h-10 px-6 rounded-xl font-bold gap-2 shadow-sm">
                <Play className="w-4 h-4 fill-current" />
                <span>{t('ابدأ السلسلة', 'Start Series')}</span>
              </Button>

              <Button
                onClick={() => setToolTab((prev) => (prev === 'search' ? 'none' : 'search'))}
                variant={toolTab === 'search' ? 'default' : 'outline'}
                className="h-10 px-4 rounded-xl font-bold gap-2 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>ابحث في السلسلة</span>
              </Button>

              <Button
                onClick={() => setToolTab((prev) => (prev === 'rag' ? 'none' : 'rag'))}
                variant={toolTab === 'rag' ? 'default' : 'outline'}
                className="h-10 px-4 rounded-xl font-bold gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>اسأل عن السلسلة</span>
              </Button>

              <Button
                onClick={handleSubscribePodcast}
                variant="outline"
                className="h-10 px-4 rounded-xl font-bold gap-2"
              >
                <Rss className="w-4 h-4 text-orange-500" />
                <span>RSS</span>
              </Button>

              <Button
                onClick={handleShare}
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-xl"
                title={t('مشاركة السلسلة', 'Share series')}
              >
                <Share2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </section>

        {/* Completion Certificate */}
        {seriesProgress >= 98 && (
          <SeriesCertificate
            seriesTitle={series.title}
            userName={user?.displayName || 'طالب علم'}
            seriesId={series.id}
          />
        )}

        {/* Two-Tab In-Series Advanced Search & RAG Tool Panel */}
        {toolTab !== 'none' && (
          <section className="bento-card rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
              <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-muted/60 border border-border">
                <button
                  type="button"
                  onClick={() => setToolTab('search')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer',
                    toolTab === 'search'
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>ابحث في السلسلة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setToolTab('rag')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer',
                    toolTab === 'rag'
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>اسأل عن السلسلة</span>
                </button>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setToolTab('none')}
                className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="إغلاق أداة السلسلة"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {toolTab === 'search' ? (
              <div className="space-y-4">
                <div className="relative">
                  <Search className="w-4 h-4 text-muted-foreground absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    value={deepQuery}
                    onChange={(e) => setDeepQuery(e.target.value)}
                    placeholder="ابحث داخل عناوين وأوصاف وتفريغ حلقات هذه السلسلة..."
                    className="h-11 pr-10 pl-9 rounded-2xl bg-background border-border text-sm"
                  />
                  {deepQuery && (
                    <button
                      type="button"
                      onClick={() => setDeepQuery('')}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5 bg-muted/50 p-1 rounded-2xl border border-border/70">
                    {(
                      [
                        { id: 'relevance', label: 'الأقرب صلة' },
                        { id: 'all', label: 'كل الكلمات' },
                        { id: 'any', label: 'أي كلمة' },
                        { id: 'exact', label: 'العبارة نفسها' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMatchMode(m.id)}
                        className={cn(
                          'px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer',
                          matchMode === m.id
                            ? 'bg-primary text-primary-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <label className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-background border border-border cursor-pointer">
                    <Switch
                      checked={morph}
                      disabled={matchMode === 'exact'}
                      onCheckedChange={setMorph}
                    />
                    <span className="text-xs font-bold text-foreground select-none">
                      مطابقة صيغ الكلمة
                    </span>
                  </label>
                </div>

                {!deepQuery.trim() ? (
                  <p className="text-xs text-muted-foreground py-3">
                    اكتب كلمة أو عبارة للبحث داخل <strong className="text-foreground">{lecturesInSeries.length}</strong> حلقة وتفريغاتها النصية مع روابط زمنية مباشرة.
                  </p>
                ) : seriesTranscriptResults.length === 0 ? (
                  <div className="py-8 text-center rounded-2xl border border-dashed border-border space-y-2">
                    <p className="text-sm font-bold text-foreground">
                      لا توجد نتائج مطابقة داخل السلسلة لـ «{deepQuery}»
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setToolTab('rag')}
                      className="rounded-xl text-xs font-bold gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-primary" />
                      <span>اسأل المساعد البحثي عن السلسلة</span>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-muted-foreground tabular-nums">
                      {seriesTranscriptResults.length} حلقة مطابقة داخل السلسلة
                    </p>
                    {seriesTranscriptResults.map((res) => (
                      <div
                        key={res.lecture.id}
                        className="rounded-2xl border border-border bg-muted/25 p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Link
                            href={`/lectures/${res.lecture.slug}`}
                            className="text-sm sm:text-base font-black text-foreground hover:text-primary transition-colors"
                          >
                            <HighlightedText
                              text={res.lecture.title}
                              query={deepQuery}
                              matchMode={matchMode}
                              morph={morph}
                            />
                          </Link>
                          <div className="flex items-center gap-1.5">
                            {res.totalHits > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold tabular-nums">
                                تفريغ نصي ({res.totalHits})
                              </span>
                            )}
                            {res.matchedByMorph && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                مطابقة صرفية
                              </span>
                            )}
                          </div>
                        </div>

                        {res.snippet && (
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            <HighlightedText
                              text={res.snippet}
                              query={deepQuery}
                              matchMode={matchMode}
                              morph={morph}
                            />
                          </p>
                        )}

                        {res.hits.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            {res.hits.map((hit, idx) => (
                              <Link
                                key={idx}
                                href={`/lectures/${res.lecture.slug}?t=${hit.timestamp}`}
                                className="flex items-start gap-2 p-2 rounded-xl bg-background border border-border/70 hover:border-primary/40 transition-colors group"
                              >
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-muted text-[11px] font-mono font-bold text-primary shrink-0 tabular-nums group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                  <Clock className="w-3 h-3" />
                                  {formatCompactTimestamp(hit.timestamp)}
                                </span>
                                <span className="text-xs text-foreground/90 leading-relaxed flex-1">
                                  <HighlightedText text={hit.text} ranges={hit.ranges} />
                                </span>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <RagAssistant
                initialSeriesId={series.id}
                lockedScopeLabel={`سلسلة: ${series.title}`}
                starterQuestions={seriesStarterQuestions}
                clientPassages={seriesClientPassages}
                compact
              />
            )}
          </section>
        )}

        {/* Episodes Bento Grid (4 cards per row on desktop) */}
        <section className="space-y-5">
          <div className="bento-card rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <ListVideo className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-black font-headline text-foreground">
                    {t('محطات السلسلة', 'Series Episodes')}
                  </h2>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary tabular-nums">
                    {filteredLectures.length}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t('تصفح المحاضرات مرتبة خطوة بخطوة.', 'Browse episodes in sequence.')}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
              <div className="inline-flex items-center rounded-full border border-border bg-muted/50 p-1 shrink-0">
                {(
                  [
                    { id: 'order', label: t('التسلسل', 'Order'), icon: ArrowDownUp },
                    { id: 'newest', label: t('الأحدث', 'Newest'), icon: Clock },
                    { id: 'popular', label: t('الرائجة', 'Popular'), icon: Flame },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortBy(opt.id)}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex-1 sm:flex-initial',
                      sortBy === opt.id
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <opt.icon className="w-3.5 h-3.5" />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder={t('ابحث داخل السلسلة...', 'Search episodes...')}
                  className="pr-10 pl-9 h-10 bg-background border-border rounded-full text-sm"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Grid / List View Switcher */}
              <div className="inline-flex items-center p-1 rounded-full bg-muted/50 border border-border shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => handleViewModeChange('grid')}
                  aria-label="عرض شبكي"
                  title="عرض شبكي"
                  className={cn(
                    'p-2 rounded-full transition-colors cursor-pointer',
                    viewMode === 'grid'
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleViewModeChange('list')}
                  aria-label="عرض قائمة"
                  title="عرض قائمة"
                  className={cn(
                    'p-2 rounded-full transition-colors cursor-pointer',
                    viewMode === 'list'
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {filteredLectures.length > 0 ? (
            viewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredLectures.map((lecture, index) => (
                  <LectureCard key={lecture.id} lecture={lecture} index={index} />
                ))}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredLectures.map((lecture, index) => {
                  const vid = getVideoIdFromUrl(lecture.youtubeUrl);
                  const thumb = vid
                    ? `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`
                    : getPlaceholderImage(lecture.imageId)?.imageUrl || '';
                  const history = listenHistory?.find(
                    (h) => h.lectureId === lecture.id || h.id === lecture.id
                  );
                  const progressPct =
                    history && history.duration > 0
                      ? Math.min(100, Math.round((history.position / history.duration) * 100))
                      : 0;
                  const dateLabel = formatLectureDate(lecture.publishedAt || lecture.createdAt);
                  return (
                    <Link
                      key={lecture.id}
                      href={`/lectures/${lecture.slug}`}
                      className="bento-card rounded-2xl p-3 sm:p-4 flex items-center gap-3 sm:gap-4 hover:border-primary/40 hover:bg-muted/30 transition-all group"
                    >
                      <span className="w-8 h-8 rounded-xl bg-muted border border-border flex items-center justify-center text-xs font-black text-muted-foreground shrink-0 tabular-nums group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary transition-colors">
                        {String(index + 1).padStart(2, '0')}
                      </span>

                      <div className="relative w-28 sm:w-36 aspect-video rounded-xl overflow-hidden bg-muted shrink-0 border border-border/50">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={lecture.title}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                            <Play className="w-5 h-5" />
                          </div>
                        )}
                        {lecture.duration > 0 && (
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-bold tabular-nums">
                            {formatDuration(lecture.duration)}
                          </span>
                        )}
                        {progressPct > 0 && (
                          <div className="absolute bottom-0 inset-x-0 h-1 bg-white/25">
                            <div className="h-full bg-primary" style={{ width: `${progressPct}%` }} />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <h3 className="text-sm sm:text-base font-black text-foreground group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                          {lecture.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-muted-foreground tabular-nums">
                          {lecture.duration > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3 text-primary" />
                              {formatDuration(lecture.duration)}
                            </span>
                          )}
                          {dateLabel && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-primary" />
                              {dateLabel}
                            </span>
                          )}
                          {progressPct > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                              تم مشاهدة {progressPct}%
                            </span>
                          )}
                        </div>
                      </div>

                      <span className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors shrink-0">
                        <Play className="w-4 h-4 fill-current" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            )
          ) : (
            <div className="bento-card text-center py-16 rounded-3xl space-y-2">
              <ListVideo className="w-10 h-10 text-muted-foreground/40 mx-auto" />
              <p className="text-base font-bold text-foreground">
                {t('لم نعثر على محاضرة مطابقة', 'No matching episode found')}
              </p>
              <p className="text-xs text-muted-foreground">
                {t('حاول البحث بكلمة مفتاحية أخرى.', 'Try another search keyword.')}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
