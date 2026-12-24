'use client';

import { useEffect, useState, useRef, useMemo, useCallback, Fragment } from 'react';
import type { LectureChapter, TranscriptItem } from '@/lib/types';
import { useAudioPlayer } from './audio-player-provider';
import { cn } from '@/lib/utils';
import { resolveApiUrl } from '@/lib/route-param';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import {
  Search,
  ChevronDown,
  ChevronUp,
  X,
  Copy,
  Check,
  Download,
  Quote,
  Link2,
  Radio,
  Sparkles,
  FileText,
  FileDown,
  Loader2,
  ArrowDown,
  Captions,
  Upload,
} from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import {
  stripTashkeel,
  findNormalizedMatchRanges,
  formatCompactTimestamp,
  groupTranscriptIntoParagraphs,
  getWordSearchSlices,
  formatTranscriptAsText,
  formatTranscriptAsSRT,
  formatTranscriptAsVTT,
  formatTranscriptAsMarkdown,
  parseSubtitleOrTranscriptText,
  type TranscriptParagraphWord,
} from '@/lib/transcript-utils';

interface InteractiveTranscriptProps {
  transcript: TranscriptItem[];
  chapters?: LectureChapter[];
  lectureId?: string;
  lectureTitle?: string;
  programName?: string;
  seriesTitle?: string;
  youtubeUrl?: string;
  pdfUrl?: string;
  lectureDuration?: number;
  onSeek?: (timestamp: number) => void;
  activeTime?: number;
  isPlaying?: boolean;
  playbackRate?: number;
  onShareQuote?: (quote: string, timestamp: number) => void;
  onCopyTimestampLink?: (timestamp: number) => void;
  onTranscriptLoaded?: (items: TranscriptItem[]) => void;
}

const TASHKEEL_PREF_KEY = 'waqfah_transcript_show_tashkeel';
const FOLLOW_PREF_KEY = 'waqfah_transcript_follow_playback';
const FONT_LEVEL_PREF_KEY = 'waqfah_transcript_font_level';

const TRANSCRIPT_FONT_CLASSES = [
  'text-sm leading-[2]',
  'text-[15px] leading-[2.05]',
  'text-base sm:text-[17px] leading-[2.15]',
  'text-lg sm:text-[19px] leading-[2.2]',
  'text-xl sm:text-[22px] leading-[2.25]',
] as const;

export function InteractiveTranscript({
  transcript,
  chapters = [],
  lectureId,
  lectureTitle = '',
  programName = '',
  seriesTitle = '',
  youtubeUrl,
  pdfUrl,
  lectureDuration,
  onSeek,
  activeTime,
  isPlaying = false,
  playbackRate = 1,
  onShareQuote,
  onCopyTimestampLink,
  onTranscriptLoaded,
}: InteractiveTranscriptProps) {
  const { audioRef, playTrack, track, videoPlayerRef } = useAudioPlayer();
  const { toast } = useToast();

  const [polledTime, setPolledTime] = useState(0);
  const [polledPlaying, setPolledPlaying] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'text' | 'formats'>('text');
  const [followPlayback, setFollowPlayback] = useState(true);
  const [showTashkeel, setShowTashkeel] = useState(true);
  const [fontLevel, setFontLevel] = useState<number>(2);
  const [includeExportTimestamps, setIncludeExportTimestamps] = useState(true);
  const [includeExportChapters, setIncludeExportChapters] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [userScrolledAway, setUserScrolledAway] = useState(false);
  const [activeWordIndex, setActiveWordIndex] = useState<number>(-1);

  // On-demand transcript fetch when stored transcript is empty
  const [fetchedTranscript, setFetchedTranscript] = useState<TranscriptItem[]>([]);
  const [isFetchingTranscript, setIsFetchingTranscript] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [showImportBox, setShowImportBox] = useState(false);
  const [pastedTranscript, setPastedTranscript] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasAttemptedAutoFetchRef = useRef(false);

  // Selection popover state
  const [selectionState, setSelectionState] = useState<{
    text: string;
    timestamp: number;
    top: number;
    left: number;
  } | null>(null);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isAutoScrollingRef = useRef(false);
  const clockAnchorRef = useRef<{ baseTime: number; perfTime: number }>({
    baseTime: 0,
    perfTime: 0,
  });

  // Load persisted toggles
  useEffect(() => {
    try {
      const savedTashkeel = localStorage.getItem(TASHKEEL_PREF_KEY);
      if (savedTashkeel !== null) setShowTashkeel(savedTashkeel === 'true');
      const savedFollow = localStorage.getItem(FOLLOW_PREF_KEY);
      if (savedFollow !== null) setFollowPlayback(savedFollow === 'true');
      const savedFontLevel = Number(localStorage.getItem(FONT_LEVEL_PREF_KEY));
      if (Number.isInteger(savedFontLevel) && savedFontLevel >= 0 && savedFontLevel < TRANSCRIPT_FONT_CLASSES.length) {
        setFontLevel(savedFontLevel);
      }
    } catch {}
  }, []);

  const changeFontLevel = (delta: number) => {
    setFontLevel((prev) => {
      const next = Math.max(0, Math.min(TRANSCRIPT_FONT_CLASSES.length - 1, prev + delta));
      try {
        localStorage.setItem(FONT_LEVEL_PREF_KEY, String(next));
      } catch {}
      return next;
    });
  };

  const toggleTashkeel = () => {
    setShowTashkeel((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(TASHKEEL_PREF_KEY, String(next));
      } catch {}
      return next;
    });
  };

  const toggleFollowPlayback = () => {
    setFollowPlayback((prev) => {
      const next = !prev;
      if (next) setUserScrolledAway(false);
      try {
        localStorage.setItem(FOLLOW_PREF_KEY, String(next));
      } catch {}
      return next;
    });
  };

  const effectiveTranscript = useMemo(
    () => (transcript && transcript.length > 0 ? transcript : fetchedTranscript),
    [transcript, fetchedTranscript]
  );

  const handleFetchTranscript = useCallback(async (forceRefresh = false, useAiOnly = false) => {
    if (!youtubeUrl || isFetchingTranscript) return;
    setIsFetchingTranscript(true);
    setFetchError(null);
    try {
      const res = await fetch(resolveApiUrl('/api/lectures/transcript/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lectureId,
          youtubeUrl,
          duration: lectureDuration,
          forceRefresh,
          useAiOnly,
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.transcript) || data.transcript.length === 0) {
        setFetchError(data.message || 'لا يتوفر تفريغ نصي تلقائي لهذا المقطع.');
        return;
      }
      setFetchedTranscript(data.transcript);
      onTranscriptLoaded?.(data.transcript);
    } catch {
      setFetchError('تعذر الاتصال لجلب التفريغ النصي.');
    } finally {
      setIsFetchingTranscript(false);
    }
  }, [lectureId, youtubeUrl, lectureDuration, isFetchingTranscript, onTranscriptLoaded]);

  useEffect(() => {
    hasAttemptedAutoFetchRef.current = false;
    setFetchedTranscript([]);
    setFetchError(null);
  }, [youtubeUrl]);

  useEffect(() => {
    if (
      (!transcript || transcript.length === 0) &&
      youtubeUrl &&
      !hasAttemptedAutoFetchRef.current
    ) {
      hasAttemptedAutoFetchRef.current = true;
      void handleFetchTranscript();
    }
  }, [transcript, youtubeUrl, handleFetchTranscript]);

  // Fallback high-frequency polling only if parent doesn't supply activeTime
  useEffect(() => {
    if (activeTime !== undefined) return;
    const interval = setInterval(() => {
      let time = 0;
      let playing = false;
      if (audioRef.current) {
        playing = !audioRef.current.paused;
        time = audioRef.current.currentTime || 0;
      } else if (videoPlayerRef.current && typeof videoPlayerRef.current.getPlayerState === 'function') {
        try {
          const state = videoPlayerRef.current.getPlayerState();
          playing = state === 1;
          if ([1, 2, 3].includes(state)) {
            time = videoPlayerRef.current.getCurrentTime();
          }
        } catch {}
      }
      setPolledPlaying(playing);
      if (time > 0) setPolledTime(time);
    }, 100);
    return () => clearInterval(interval);
  }, [activeTime, audioRef, videoPlayerRef]);

  const effectiveTime = activeTime !== undefined ? activeTime : polledTime;
  const effectivePlaying = activeTime !== undefined ? isPlaying : polledPlaying;

  const sortedItems = useMemo(
    () =>
      [...effectiveTranscript]
        .filter((i) => i && typeof i.text === 'string' && i.text.trim().length > 0)
        .sort((a, b) => a.timestamp - b.timestamp),
    [effectiveTranscript]
  );

  const paragraphs = useMemo(
    () => groupTranscriptIntoParagraphs(sortedItems, chapters),
    [sortedItems, chapters]
  );

  const allWords = useMemo<TranscriptParagraphWord[]>(
    () => paragraphs.flatMap((p) => p.words),
    [paragraphs]
  );

  // Binary search for the active word at time `t` (O(log N))
  const findActiveWordIndex = useCallback(
    (t: number): number => {
      if (allWords.length === 0) return -1;
      if (t <= 0 && t < allWords[0].start) return -1;
      if (t < allWords[0].start) return -1;

      let lo = 0;
      let hi = allWords.length - 1;
      let best = 0;

      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (allWords[mid].start <= t) {
          best = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }

      // If playback is well past the end of `best` word (e.g. a long pause before next paragraph),
      // keep `best` subtly highlighted until the next word starts unless gap > 4s
      const word = allWords[best];
      if (t > word.end + 4 && best + 1 < allWords.length && t < allWords[best + 1].start) {
        return -1;
      }
      return word.globalWordIndex;
    },
    [allWords]
  );

  // Anchor smooth clock whenever player reports updated time
  useEffect(() => {
    clockAnchorRef.current = {
      baseTime: effectiveTime,
      perfTime: typeof performance !== 'undefined' ? performance.now() : 0,
    };
    const nextIdx = findActiveWordIndex(effectiveTime);
    setActiveWordIndex((prev) => (prev === nextIdx ? prev : nextIdx));
  }, [effectiveTime, findActiveWordIndex]);

  // 60fps word-by-word interpolation between 100ms player ticks while playing
  useEffect(() => {
    if (!effectivePlaying || allWords.length === 0) return;

    let rafId = 0;
    const tick = () => {
      const elapsedSec =
        ((performance.now() - clockAnchorRef.current.perfTime) / 1000) * playbackRate;
      const smoothTime =
        clockAnchorRef.current.baseTime + Math.min(0.35, Math.max(0, elapsedSec));
      const nextIdx = findActiveWordIndex(smoothTime);
      setActiveWordIndex((prev) => (prev === nextIdx ? prev : nextIdx));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [effectivePlaying, playbackRate, allWords.length, findActiveWordIndex]);

  const activeParagraphIndex = useMemo(() => {
    if (paragraphs.length === 0) return -1;
    if (activeWordIndex >= 0) {
      const idx = paragraphs.findIndex(
        (p) =>
          p.words.length > 0 &&
          activeWordIndex >= p.words[0].globalWordIndex &&
          activeWordIndex <= p.words[p.words.length - 1].globalWordIndex
      );
      if (idx !== -1) return idx;
    }
    if (effectiveTime <= 0 && effectiveTime < paragraphs[0].startTime) return -1;
    return paragraphs.reduce((acc, p, idx) => (effectiveTime >= p.startTime ? idx : acc), 0);
  }, [paragraphs, activeWordIndex, effectiveTime]);

  const seekToTimestamp = useCallback(
    (timestamp: number) => {
      const target = Math.max(0, timestamp);
      clockAnchorRef.current = {
        baseTime: target,
        perfTime: typeof performance !== 'undefined' ? performance.now() : 0,
      };
      setActiveWordIndex(findActiveWordIndex(target));

      if (onSeek) {
        onSeek(target);
        return;
      }
      if (audioRef.current && track) {
        audioRef.current.currentTime = target;
        if (audioRef.current.paused) playTrack(track);
      } else if (videoPlayerRef.current?.seekTo) {
        videoPlayerRef.current.seekTo(target, true);
        videoPlayerRef.current.playVideo?.();
      }
    },
    [onSeek, audioRef, track, playTrack, videoPlayerRef, findActiveWordIndex]
  );

  const scrollContainerToElement = useCallback((el: HTMLElement | null) => {
    const container = containerRef.current;
    if (!container || !el) return;

    const containerRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const offsetInsideContainer = elRect.top - containerRect.top + container.scrollTop;
    const targetScrollTop = Math.max(
      0,
      offsetInsideContainer - container.clientHeight * 0.42
    );

    isAutoScrollingRef.current = true;
    container.scrollTo({ top: targetScrollTop, behavior: 'smooth' });
    setTimeout(() => {
      isAutoScrollingRef.current = false;
    }, 400);
  }, []);

  // Gently follow active word inside the transcript scroll container only
  useEffect(() => {
    if (
      viewMode !== 'text' ||
      !followPlayback ||
      userScrolledAway ||
      searchQuery.trim() ||
      (activeWordIndex < 0 && activeParagraphIndex < 0)
    ) {
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const targetEl =
      (activeWordIndex >= 0
        ? document.getElementById(`transcript-word-${activeWordIndex}`)
        : null) ||
      (activeParagraphIndex >= 0
        ? document.getElementById(`transcript-para-${activeParagraphIndex}`)
        : null);

    if (!targetEl) return;

    const containerRect = container.getBoundingClientRect();
    const elRect = targetEl.getBoundingClientRect();
    const topThreshold = containerRect.top + containerRect.height * 0.18;
    const bottomThreshold = containerRect.top + containerRect.height * 0.72;

    if (elRect.top < topThreshold || elRect.bottom > bottomThreshold) {
      scrollContainerToElement(targetEl);
    }
  }, [
    viewMode,
    followPlayback,
    userScrolledAway,
    searchQuery,
    activeWordIndex,
    activeParagraphIndex,
    scrollContainerToElement,
  ]);

  const handleContainerScroll = () => {
    if (isAutoScrollingRef.current || !followPlayback || viewMode !== 'text') return;
    const container = containerRef.current;
    const activeEl =
      (activeWordIndex >= 0
        ? document.getElementById(`transcript-word-${activeWordIndex}`)
        : null) ||
      (activeParagraphIndex >= 0
        ? document.getElementById(`transcript-para-${activeParagraphIndex}`)
        : null);

    if (!container || !activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const elRect = activeEl.getBoundingClientRect();
    const outOfView =
      elRect.bottom < containerRect.top + 8 || elRect.top > containerRect.bottom - 8;
    setUserScrolledAway(outOfView);
  };

  // Search matches across paragraphs (tashkeel-insensitive & Arabic-normalized)
  const matches = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    const list: Array<{ paragraphIndex: number; timestamp: number; count: number }> = [];
    paragraphs.forEach((p, pIdx) => {
      const ranges = findNormalizedMatchRanges(p.text, q);
      if (ranges.length > 0) {
        list.push({ paragraphIndex: pIdx, timestamp: p.startTime, count: ranges.length });
      }
    });
    return list;
  }, [searchQuery, paragraphs]);

  const totalOccurrences = useMemo(
    () => matches.reduce((sum, m) => sum + m.count, 0),
    [matches]
  );

  const handleNextMatch = () => {
    if (matches.length === 0) return;
    const nextIdx = (currentMatchIndex + 1) % matches.length;
    setCurrentMatchIndex(nextIdx);
    scrollContainerToElement(
      document.getElementById(`transcript-para-${matches[nextIdx].paragraphIndex}`)
    );
  };

  const handlePrevMatch = () => {
    if (matches.length === 0) return;
    const prevIdx = (currentMatchIndex - 1 + matches.length) % matches.length;
    setCurrentMatchIndex(prevIdx);
    scrollContainerToElement(
      document.getElementById(`transcript-para-${matches[prevIdx].paragraphIndex}`)
    );
  };

  useEffect(() => {
    if (matches.length > 0) {
      setCurrentMatchIndex(0);
      scrollContainerToElement(
        document.getElementById(`transcript-para-${matches[0].paragraphIndex}`)
      );
    }
  }, [searchQuery, matches, scrollContainerToElement]);

  const renderWordWithHighlights = (
    displayWord: string,
    localRanges: Array<[number, number]>
  ) => {
    if (!localRanges || localRanges.length === 0) return displayWord;

    const nodes: React.ReactNode[] = [];
    let cursor = 0;
    localRanges.forEach(([start, end], idx) => {
      if (start > cursor) {
        nodes.push(displayWord.slice(cursor, start));
      }
      nodes.push(
        <mark
          key={`${start}-${idx}`}
          className="bg-amber-400/35 text-foreground rounded-sm ring-1 ring-amber-500/40"
        >
          {displayWord.slice(start, end)}
        </mark>
      );
      cursor = end;
    });
    if (cursor < displayWord.length) {
      nodes.push(displayWord.slice(cursor));
    }
    return nodes;
  };

  // Mouse/touch text selection for instant "مشاركة اقتباس مكتوب"
  const handleTextSelection = () => {
    if (typeof window === 'undefined' || viewMode !== 'text') return;
    const selection = window.getSelection();
    const selectedText = selection?.toString().replace(/\s+/g, ' ').trim() || '';
    if (!selection || selectedText.length < 4 || !wrapperRef.current || !containerRef.current) {
      setSelectionState(null);
      return;
    }

    const range = selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    if (!range || !containerRef.current.contains(range.commonAncestorContainer)) {
      setSelectionState(null);
      return;
    }

    let node: Node | null = range.startContainer;
    let detectedTimestamp = Math.max(0, Math.floor(effectiveTime));
    while (node && node !== containerRef.current) {
      if (node instanceof HTMLElement && node.dataset.timestamp) {
        const ts = parseInt(node.dataset.timestamp, 10);
        if (!Number.isNaN(ts)) detectedTimestamp = ts;
        break;
      }
      node = node.parentNode;
    }

    const rect = range.getBoundingClientRect();
    const wrapperRect = wrapperRef.current.getBoundingClientRect();
    const top = Math.max(8, rect.top - wrapperRect.top - 48);
    const left = Math.max(
      16,
      Math.min(wrapperRect.width - 210, rect.left - wrapperRect.left + rect.width / 2 - 95)
    );

    setSelectionState({
      text: selectedText,
      timestamp: detectedTimestamp,
      top,
      left,
    });
  };

  useEffect(() => {
    const clearIfCollapsed = () => {
      const sel = window.getSelection()?.toString().trim();
      if (!sel) setSelectionState(null);
    };
    document.addEventListener('selectionchange', clearIfCollapsed);
    return () => document.removeEventListener('selectionchange', clearIfCollapsed);
  }, []);

  const copyWithFeedback = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast({ title: label });
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      toast({ variant: 'destructive', title: 'فشل النسخ للحافظة' });
    }
  };

  const downloadFile = (
    filename: string,
    content: string,
    mimeType = 'text/plain;charset=utf-8'
  ) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: `تم تحميل ${filename}` });
  };

  const fullFormattedText = useMemo(
    () =>
      formatTranscriptAsText(paragraphs, {
        includeTimestamps: includeExportTimestamps,
        includeTashkeel: showTashkeel,
        includeChapters: includeExportChapters,
        title: lectureTitle,
        programName,
      }),
    [paragraphs, includeExportTimestamps, showTashkeel, includeExportChapters, lectureTitle, programName]
  );

  const safeFileBase =
    (lectureTitle || 'lecture')
      .trim()
      .replace(/[\\/:*?"<>|]/g, '')
      .slice(0, 60) || 'transcript';

  const applyImportedTranscript = useCallback(
    (rawText: string) => {
      const parsed = parseSubtitleOrTranscriptText(rawText, lectureDuration || 0);
      if (parsed.length === 0) {
        toast({
          variant: 'destructive',
          title: 'تعذر قراءة التفريغ',
          description: 'تأكد من أن الملف أو النص بصيغة SRT أو VTT أو نص عربي واضح.',
        });
        return;
      }
      setFetchedTranscript(parsed);
      setFetchError(null);
      setShowImportBox(false);
      setPastedTranscript('');
      onTranscriptLoaded?.(parsed);
      toast({
        title: `تم تحميل التفريغ بنجاح (${parsed.length} مقطع)`,
        description: 'التتبع كلمة بكلمة والبحث والاقتباس متاحة الآن.',
      });
    },
    [lectureDuration, onTranscriptLoaded, toast]
  );

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      applyImportedTranscript(text);
    } catch {
      toast({ variant: 'destructive', title: 'فشل قراءة الملف' });
    } finally {
      e.target.value = '';
    }
  };

  if (isFetchingTranscript && sortedItems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-center" dir="rtl">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm font-bold text-foreground">جاري استخراج التفريغ النصي للمقطع...</p>
        <p className="text-xs text-muted-foreground">
          يتم جلب النص وتقسيمه كلمة بكلمة مع الطوابع الزمنية
        </p>
      </div>
    );
  }

  if (sortedItems.length === 0) {
    return (
      <div
        className="p-6 sm:p-10 text-center border-2 border-dashed border-border rounded-3xl bg-muted/20 space-y-5"
        dir="rtl"
      >
        <Captions className="w-10 h-10 text-muted-foreground/40 mx-auto" />
        <div className="space-y-1.5 max-w-lg mx-auto">
          <p className="text-foreground font-bold text-base">
            {fetchError || 'لا يوجد تفريغ نصي لهذه المحاضرة حالياً.'}
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {youtubeUrl
              ? 'يمكنك إعادة المحاولة من يوتيوب، أو استيراد ملف تفريغ (SRT / VTT / TXT) لتفعيل التتبع كلمة بكلمة فوراً.'
              : 'يمكنك استيراد ملف تفريغ (SRT / VTT / TXT) أو لصق النص لتفعيل التتبع كلمة بكلمة.'}
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".srt,.vtt,.txt,.json,text/plain"
          onChange={handleImportFile}
          className="hidden"
        />

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {youtubeUrl && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleFetchTranscript(true, false)}
                disabled={isFetchingTranscript}
                className="rounded-xl font-bold gap-2 cursor-pointer"
              >
                {isFetchingTranscript ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-primary" />
                )}
                <span>محاولة جلب التفريغ من يوتيوب</span>
              </Button>
              <Button
                type="button"
                variant="default"
                onClick={() => void handleFetchTranscript(true, true)}
                disabled={isFetchingTranscript}
                className="rounded-xl font-bold gap-2 cursor-pointer"
              >
                {isFetchingTranscript ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>توليد التفريغ بالذكاء الاصطناعي</span>
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl font-bold gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-primary" />
            <span>استيراد ملف (SRT / VTT / TXT)</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setShowImportBox((v) => !v)}
            className="rounded-xl font-bold gap-2 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>{showImportBox ? 'إخفاء اللصق اليدوي' : 'لصق نص التفريغ'}</span>
          </Button>
        </div>

        {showImportBox && (
          <div className="max-w-2xl mx-auto text-right space-y-3 pt-2">
            <Textarea
              value={pastedTranscript}
              onChange={(e) => setPastedTranscript(e.target.value)}
              rows={5}
              placeholder={'ألصق نص التفريغ هنا (يدعم صيغة SRT أو VTT أو الطوابع الزمنية مثل [0:05] النص... أو النص العادي)'}
              className="rounded-2xl bg-card border-border text-sm leading-relaxed"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => applyImportedTranscript(pastedTranscript)}
                disabled={!pastedTranscript.trim()}
                className="rounded-xl font-bold cursor-pointer"
              >
                تشغيل التفريغ والتتبع كلمة بكلمة
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className="relative space-y-4" dir="rtl">
      {/* ── Top Interactive Toolbar (Search + نص/صيغ + تتبع التشغيل + التشكيل) ── */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* نص / صيغ Segmented Toggle */}
          <div className="inline-flex items-center bg-muted/70 border border-border rounded-xl p-1 gap-1">
            <button
              type="button"
              onClick={() => setViewMode('text')}
              className={cn(
                'px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer',
                viewMode === 'text'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>نص</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('formats')}
              className={cn(
                'px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer',
                viewMode === 'formats'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>صيغ</span>
            </button>
          </div>

          {/* Playback Tracking (Word-by-Word) & Tashkeel Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleFollowPlayback}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 cursor-pointer',
                followPlayback
                  ? 'bg-primary/12 text-primary border-primary/35 shadow-sm'
                  : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground'
              )}
              title="تتبع الكلمة المقروءة تلقائياً أثناء التشغيل"
            >
              <Radio className={cn('w-3.5 h-3.5', followPlayback && effectivePlaying && 'animate-pulse')} />
              <span>تتبع التشغيل</span>
            </button>

            <button
              type="button"
              onClick={toggleTashkeel}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer',
                showTashkeel
                  ? 'bg-primary/12 text-primary border-primary/35 shadow-sm'
                  : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground'
              )}
              title="إظهار أو إخفاء التشكيل (الحركات)"
            >
              <span className="font-serif text-sm leading-none">َُِ</span>
              <span>التشكيل</span>
            </button>

            {/* Transcript Font Size Controls (أ- / أ+) */}
            <div className="inline-flex items-center rounded-xl border border-border bg-muted/50 p-0.5 gap-0.5">
              <button
                type="button"
                onClick={() => changeFontLevel(-1)}
                disabled={fontLevel <= 0}
                className="h-7 px-2 rounded-lg text-xs font-black text-foreground hover:bg-card disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default"
                title="تصغير حجم خط التفريغ"
                aria-label="تصغير حجم خط التفريغ"
              >
                أ-
              </button>
              <span className="text-[10px] font-bold text-muted-foreground px-1 tabular-nums select-none">
                {Math.round((0.85 + fontLevel * 0.1) * 100)}%
              </span>
              <button
                type="button"
                onClick={() => changeFontLevel(1)}
                disabled={fontLevel >= TRANSCRIPT_FONT_CLASSES.length - 1}
                className="h-7 px-2 rounded-lg text-xs font-black text-foreground hover:bg-card disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default"
                title="تكبير حجم خط التفريغ"
                aria-label="تكبير حجم خط التفريغ"
              >
                أ+
              </button>
            </div>
          </div>
        </div>

        {/* In-Episode Search Bar (shown in نص mode) */}
        {viewMode === 'text' && (
          <div className="flex items-center gap-2.5 bg-muted/40 border border-border rounded-2xl px-3.5 py-2 focus-within:border-primary/50 focus-within:bg-background transition-colors">
            <Search className="w-4 h-4 text-muted-foreground shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentMatchIndex(0);
              }}
              placeholder="البحث في محتوى المقطع..."
              className="flex-1 bg-transparent border-none outline-none text-sm text-foreground placeholder:text-muted-foreground/70 focus:ring-0"
            />
            {searchQuery && (
              <div className="flex items-center gap-1.5 border-r border-border pr-2.5">
                <span className="text-[11px] font-bold text-muted-foreground tabular-nums whitespace-nowrap">
                  {matches.length > 0
                    ? `${currentMatchIndex + 1} من ${matches.length} (${totalOccurrences})`
                    : 'لا توجد نتائج'}
                </span>
                <button
                  type="button"
                  onClick={handlePrevMatch}
                  disabled={matches.length === 0}
                  className="p-1 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer"
                  title="النتيجة السابقة"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMatch}
                  disabled={matches.length === 0}
                  className="p-1 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer"
                  title="النتيجة التالية"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCurrentMatchIndex(0);
                  }}
                  className="p-1 hover:bg-muted rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
                  title="مسح البحث"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── VIEW 1: WORD-BY-WORD INTERACTIVE TRANSCRIPT (نص) ── */}
      {viewMode === 'text' ? (
        <div className="relative">
          {/* Floating Selection Action Bar */}
          {selectionState && (
            <div
              style={{ top: selectionState.top, left: selectionState.left }}
              className="absolute z-30 flex items-center gap-1 bg-popover text-popover-foreground border border-border shadow-xl rounded-xl p-1 animate-in fade-in zoom-in-95 duration-150"
            >
              {onShareQuote && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onShareQuote(selectionState.text, selectionState.timestamp);
                    setSelectionState(null);
                    window.getSelection()?.removeAllRanges();
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 cursor-pointer"
                >
                  <Quote className="w-3.5 h-3.5" />
                  <span>مشاركة اقتباس</span>
                </button>
              )}
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  void copyWithFeedback('selection', selectionState.text, 'تم نسخ النص المحدد');
                  setSelectionState(null);
                  window.getSelection()?.removeAllRanges();
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-muted text-xs font-bold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ</span>
              </button>
            </div>
          )}

          <div
            ref={containerRef}
            onScroll={handleContainerScroll}
            onMouseUp={handleTextSelection}
            onTouchEnd={handleTextSelection}
            className="h-[52vh] min-h-[340px] max-h-[620px] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-muted/20 p-3 sm:p-5 space-y-2.5 custom-scrollbar"
          >
            {paragraphs.map((para, pIdx) => {
              const isActivePara = pIdx === activeParagraphIndex && effectiveTime > 0;
              const isMatchedPara = matches[currentMatchIndex]?.paragraphIndex === pIdx;
              const displayPlainPara = showTashkeel ? para.text : stripTashkeel(para.text);
              const wordSearchSlices = searchQuery.trim()
                ? getWordSearchSlices(para.words, searchQuery, showTashkeel)
                : null;

              return (
                <div
                  key={para.id}
                  id={`transcript-para-${pIdx}`}
                  data-timestamp={Math.floor(para.startTime)}
                  className="space-y-2"
                >
                  {/* Inline Chapter Header Divider */}
                  {para.chapter && (
                    <button
                      type="button"
                      onClick={() => seekToTimestamp(para.chapter!.startTime)}
                      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-primary/10 border border-primary/25 hover:bg-primary/15 transition-colors text-right group cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2 py-0.5 rounded-lg bg-primary text-primary-foreground text-xs font-black tabular-nums shrink-0">
                          {String(para.chapter.index).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-black text-foreground group-hover:text-primary transition-colors truncate">
                          {showTashkeel ? para.chapter.title : stripTashkeel(para.chapter.title)}
                        </span>
                      </div>
                      <span className="text-xs font-mono font-bold text-primary shrink-0 tabular-nums">
                        {formatCompactTimestamp(para.chapter.startTime)}
                      </span>
                    </button>
                  )}

                  {/* Timestamped Paragraph Row with Word-by-Word Karaoke */}
                  <div
                    className={cn(
                      'group/para relative rounded-2xl p-3 sm:p-4 border transition-colors duration-200',
                      isActivePara
                        ? 'bg-primary/[0.06] border-primary/35 shadow-sm'
                        : isMatchedPara && searchQuery.trim()
                          ? 'bg-amber-500/10 border-amber-500/40'
                          : 'bg-card/70 border-border/50 hover:border-border hover:bg-card'
                    )}
                  >
                    <div className="flex items-start gap-3 sm:gap-4">
                      {/* Clickable Timestamp Pill */}
                      <button
                        type="button"
                        onClick={() => seekToTimestamp(para.startTime)}
                        className={cn(
                          'shrink-0 mt-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer',
                          isActivePara
                            ? 'bg-primary text-primary-foreground shadow-sm'
                            : 'bg-muted text-muted-foreground hover:bg-primary/15 hover:text-primary'
                        )}
                        title={`الانتقال إلى ${formatCompactTimestamp(para.startTime)}`}
                      >
                        {formatCompactTimestamp(para.startTime)}
                      </button>

                      {/* Word-by-Word Interactive Paragraph */}
                      <p
                        className={cn(
                          'flex-1 text-foreground/90 font-medium transition-all duration-150',
                          TRANSCRIPT_FONT_CLASSES[fontLevel] || TRANSCRIPT_FONT_CLASSES[2]
                        )}
                      >
                        {para.words.map((word, wIdx) => {
                          const isActiveWord = word.globalWordIndex === activeWordIndex;
                          const displayWord = showTashkeel ? word.text : word.plainText;
                          const localSlices = wordSearchSlices ? wordSearchSlices[wIdx] : [];

                          return (
                            <Fragment key={word.globalWordIndex}>
                              <span
                                id={`transcript-word-${word.globalWordIndex}`}
                                data-timestamp={Math.floor(word.start)}
                                onClick={() => seekToTimestamp(word.start)}
                                className={cn(
                                  'cursor-pointer rounded-md py-0.5 transition-colors duration-75',
                                  isActiveWord
                                    ? 'bg-primary/20 text-primary px-1 -mx-1 ring-1 ring-primary/45 border-b-2 border-primary'
                                    : 'hover:bg-primary/10 hover:text-primary'
                                )}
                              >
                                {renderWordWithHighlights(displayWord, localSlices)}
                              </span>
                              {wIdx < para.words.length - 1 ? ' ' : ''}
                            </Fragment>
                          );
                        })}
                      </p>
                    </div>

                    {/* Hover / Focus Quick Actions per Paragraph */}
                    <div className="flex items-center justify-end gap-1 mt-2 pt-2 border-t border-border/40 opacity-85 sm:opacity-0 sm:group-hover/para:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                      {onShareQuote && (
                        <button
                          type="button"
                          onClick={() => onShareQuote(displayPlainPara, para.startTime)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                        >
                          <Quote className="w-3.5 h-3.5" />
                          <span>مشاركة اقتباس</span>
                        </button>
                      )}
                      {onCopyTimestampLink && (
                        <button
                          type="button"
                          onClick={() => onCopyTimestampLink(para.startTime)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>رابط الدقيقة</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          copyWithFeedback(`para-${pIdx}`, displayPlainPara, 'تم نسخ الفقرة')
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                      >
                        {copiedId === `para-${pIdx}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>نسخ</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Jump Back to Active Playback Pill */}
          {followPlayback && userScrolledAway && (activeWordIndex >= 0 || activeParagraphIndex >= 0) && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setUserScrolledAway(false);
                  const targetEl =
                    (activeWordIndex >= 0
                      ? document.getElementById(`transcript-word-${activeWordIndex}`)
                      : null) ||
                    document.getElementById(`transcript-para-${activeParagraphIndex}`);
                  scrollContainerToElement(targetEl);
                }}
                className="rounded-full shadow-lg font-bold gap-1.5 px-4 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>العودة للموضع الحالي ({formatCompactTimestamp(effectiveTime)})</span>
              </Button>
            </div>
          )}
        </div>
      ) : (
        /* ── VIEW 2: FORMATS & EXPORT PANEL (صيغ) ── */
        <div className="space-y-5 rounded-2xl border border-border bg-muted/20 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
            <div>
              <h3 className="text-base font-black text-foreground">صيغ النص والتصدير</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                انسخ التفريغ كاملاً أو حمّله بالصيغة المناسبة (يتبع اختيار التشكيل أعلاه).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIncludeExportTimestamps((v) => !v)}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer',
                  includeExportTimestamps
                    ? 'bg-primary/10 text-primary border-primary/30'
                    : 'bg-card text-muted-foreground border-border'
                )}
              >
                الطوابع الزمنية: {includeExportTimestamps ? 'نعم' : 'لا'}
              </button>
              {chapters.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIncludeExportChapters((v) => !v)}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer',
                    includeExportChapters
                      ? 'bg-primary/10 text-primary border-primary/30'
                      : 'bg-card text-muted-foreground border-border'
                  )}
                >
                  عناوين الفهرس: {includeExportChapters ? 'نعم' : 'لا'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                copyWithFeedback('full-txt', fullFormattedText, 'تم نسخ التفريغ النصي كاملاً')
              }
              className="h-auto py-3.5 px-4 rounded-2xl justify-start gap-3 bg-card hover:bg-muted/60 cursor-pointer"
            >
              {copiedId === 'full-txt' ? (
                <Check className="w-5 h-5 text-emerald-500 shrink-0" />
              ) : (
                <Copy className="w-5 h-5 text-primary shrink-0" />
              )}
              <div className="text-right">
                <p className="text-xs font-black text-foreground">نسخ النص الكامل</p>
                <p className="text-[11px] text-muted-foreground">نسخ مباشر للحافظة</p>
              </div>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => downloadFile(`${safeFileBase}.txt`, fullFormattedText)}
              className="h-auto py-3.5 px-4 rounded-2xl justify-start gap-3 bg-card hover:bg-muted/60 cursor-pointer"
            >
              <Download className="w-5 h-5 text-primary shrink-0" />
              <div className="text-right">
                <p className="text-xs font-black text-foreground">ملف نصي (TXT)</p>
                <p className="text-[11px] text-muted-foreground">مرتب في فقرات</p>
              </div>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() =>
                downloadFile(
                  `${safeFileBase}.md`,
                  formatTranscriptAsMarkdown(
                    { title: lectureTitle, programName, seriesTitle, youtubeUrl },
                    paragraphs,
                    chapters,
                    { includeTashkeel: showTashkeel }
                  ),
                  'text/markdown;charset=utf-8'
                )
              }
              className="h-auto py-3.5 px-4 rounded-2xl justify-start gap-3 bg-card hover:bg-muted/60 cursor-pointer"
            >
              <FileText className="w-5 h-5 text-primary shrink-0" />
              <div className="text-right">
                <p className="text-xs font-black text-foreground">ماركداون (MD)</p>
                <p className="text-[11px] text-muted-foreground">مع الفهرس والبيانات</p>
              </div>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() =>
                downloadFile(
                  `${safeFileBase}.srt`,
                  formatTranscriptAsSRT(sortedItems, { includeTashkeel: showTashkeel })
                )
              }
              className="h-auto py-3.5 px-4 rounded-2xl justify-start gap-3 bg-card hover:bg-muted/60 cursor-pointer"
            >
              <Captions className="w-5 h-5 text-primary shrink-0" />
              <div className="text-right">
                <p className="text-xs font-black text-foreground">ملف ترجمة (SRT)</p>
                <p className="text-[11px] text-muted-foreground">قياسي لبرامج الفيديو</p>
              </div>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() =>
                downloadFile(
                  `${safeFileBase}.vtt`,
                  formatTranscriptAsVTT(sortedItems, { includeTashkeel: showTashkeel }),
                  'text/vtt;charset=utf-8'
                )
              }
              className="h-auto py-3.5 px-4 rounded-2xl justify-start gap-3 bg-card hover:bg-muted/60 cursor-pointer"
            >
              <Captions className="w-5 h-5 text-primary shrink-0" />
              <div className="text-right">
                <p className="text-xs font-black text-foreground">ترجمة ويب (VTT)</p>
                <p className="text-[11px] text-muted-foreground">WebVTT قياسي</p>
              </div>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() =>
                downloadFile(
                  `${safeFileBase}.json`,
                  JSON.stringify(
                    {
                      title: lectureTitle,
                      programName,
                      seriesTitle,
                      chapters,
                      transcript: showTashkeel
                        ? sortedItems
                        : sortedItems.map((i) => ({ ...i, text: stripTashkeel(i.text) })),
                    },
                    null,
                    2
                  ),
                  'application/json;charset=utf-8'
                )
              }
              className="h-auto py-3.5 px-4 rounded-2xl justify-start gap-3 bg-card hover:bg-muted/60 cursor-pointer"
            >
              <FileDown className="w-5 h-5 text-primary shrink-0" />
              <div className="text-right">
                <p className="text-xs font-black text-foreground">بيانات (JSON)</p>
                <p className="text-[11px] text-muted-foreground">للباحثين والمطورين</p>
              </div>
            </Button>

            {pdfUrl && (
              <Button
                asChild
                variant="outline"
                className="h-auto py-3.5 px-4 rounded-2xl justify-start gap-3 bg-emerald-500/10 border-emerald-500/30 hover:bg-emerald-500/15 sm:col-span-2 lg:col-span-3"
              >
                <a href={pdfUrl} download target="_blank" rel="noopener noreferrer">
                  <FileDown className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="text-right">
                    <p className="text-xs font-black text-foreground">تحميل التفريغ الرسمي (PDF)</p>
                    <p className="text-[11px] text-muted-foreground">النسخة المنسقة المعتمدة للطباعة</p>
                  </div>
                </a>
              </Button>
            )}
          </div>

          {/* Live Preview Box */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-muted-foreground block">معاينة النص المنسق</span>
            <pre className="max-h-56 overflow-y-auto rounded-xl bg-card border border-border p-4 text-xs leading-relaxed text-foreground/85 whitespace-pre-wrap font-sans custom-scrollbar">
              {fullFormattedText}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
