'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRouter, notFound, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import {
  Download,
  Facebook,
  FileDown,
  Play,
  Notebook,
  Share2,
  X,
  Loader2,
  MessageCircle,
  Sparkles,
  ShieldCheck,
  Headphones,
  Eye,
  Info,
  Maximize2,
  Minimize2,
  Shuffle,
  Repeat,
  Repeat1,
  Brain,
  Check,
  AlertCircle,
  Award,
  Wifi,
  ListVideo,
  SkipForward,
  SkipBack,
  FileText,
  PictureInPicture,
  Clock,
  Trash2,
  PlayCircle,
  Quote,
  Calendar,
  Gauge,
  Search,
  ArrowUpDown,
  Link2,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { LectureHeader } from '@/components/lecture-header';
import { LectureChapters } from '@/components/lecture-chapters';
import type { LectureAudioPlayerHandle } from '@/components/lecture-audio-player';
import { Html5Player } from './html5-player';
import { useAudioPlayer } from '@/components/audio-player-provider';
import { useUser, useCollection } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { downloadAudioForOffline, deleteAudioFromOffline, checkIsAudioOffline } from '@/lib/offline-audio';
import { getVideoIdFromUrl, formatDuration, formatViews, cn } from '@/lib/utils';
import {
  formatCompactTimestamp,
  formatLectureDate,
  getEffectiveChapters,
  groupTranscriptIntoParagraphs,
  normalizeArabicForSearch,
} from '@/lib/transcript-utils';
import { getPlaceholderImage } from '@/lib/images';
import { resolveApiUrl } from '@/lib/route-param';
import type { Lecture, ListenHistoryItem, Playlist, TranscriptItem } from '@/lib/types';

const InteractiveTranscript = dynamic(
  () => import('@/components/interactive-transcript').then((mod) => mod.InteractiveTranscript),
  {
    loading: () => (
      <div className="flex justify-center p-8">
        <Loader2 className="animate-spin h-7 w-7 text-muted-foreground" />
      </div>
    ),
    ssr: false,
  }
);

const LectureNotes = dynamic(
  () => import('@/components/lecture-notes').then((mod) => mod.LectureNotes),
  {
    loading: () => (
      <div className="flex justify-center p-8">
        <Loader2 className="animate-spin h-7 w-7 text-muted-foreground" />
      </div>
    ),
    ssr: false,
  }
);

const CommentsSection = dynamic(
  () => import('@/components/comments-section').then((mod) => mod.CommentsSection),
  {
    loading: () => (
      <div className="flex justify-center p-8">
        <Loader2 className="animate-spin h-7 w-7 text-muted-foreground" />
      </div>
    ),
    ssr: false,
  }
);

const LectureAudioPlayer = dynamic(
  () => import('@/components/lecture-audio-player').then((mod) => mod.LectureAudioPlayer),
  {
    loading: () => (
      <div className="flex items-center justify-center w-full h-full min-h-[260px] text-white/70">
        <Loader2 className="animate-spin h-8 w-8 text-primary" />
      </div>
    ),
    ssr: false,
  }
);

const DownloaderModal = dynamic(
  () => import('./downloader-modal').then((mod) => mod.DownloaderModal),
  { ssr: false }
);

const QuoteShareDialog = dynamic(
  () => import('@/components/quote-share-dialog').then((mod) => mod.QuoteShareDialog),
  { ssr: false }
);

interface LectureClientPageProps {
  lecture: Lecture;
  relatedLectures: Lecture[];
  isRelatedLoading?: boolean;
  playlist?: Playlist;
  sidebarTitle?: string;
}

export function LectureClientPage({
  lecture,
  relatedLectures,
  isRelatedLoading = false,
  playlist,
  sidebarTitle,
}: LectureClientPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const playlistId = searchParams.get('playlist');
  const userId = searchParams.get('u');
  const { playIframe, videoPlayerRef } = useAudioPlayer();
  const { user } = useUser();
  const { toast } = useToast();

  const audioPlayerRef = useRef<LectureAudioPlayerHandle>(null);
  const activeEpisodeRef = useRef<HTMLAnchorElement>(null);

  const hasSidebarItems = relatedLectures.length > 0;

  const [shareUrl, setShareUrl] = useState('');
  const [isDownloaderOpen, setIsDownloaderOpen] = useState(false);
  const [downloadFormats, setDownloadFormats] = useState([]);
  const [isFetchingFormats, setIsFetchingFormats] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(hasSidebarItems);
  const userToggledSidebarRef = useRef(false);
  const lastPlayerTimeRef = useRef(0);

  const urlStartTime = useMemo(() => {
    const raw = Number(searchParams.get('t') || '0');
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  }, [searchParams]);

  const [playerCurrentTime, setPlayerCurrentTime] = useState(urlStartTime);
  const [isPlayerPlaying, setIsPlayerPlaying] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'none' | 'one' | 'all'>('none');
  const [initialTime, setInitialTime] = useState(urlStartTime);
  const [videoDuration, setVideoDuration] = useState(lecture?.duration || 0);
  const [playMode, setPlayMode] = useState<'video' | 'audio'>('video');
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isSpeedMenuOpen, setIsSpeedMenuOpen] = useState(false);
  const [copiedMinuteLink, setCopiedMinuteLink] = useState(false);
  const [activeTab, setActiveTab] = useState('transcript');
  const [episodeQuery, setEpisodeQuery] = useState('');
  const [episodeSortReversed, setEpisodeSortReversed] = useState(false);
  const [loadedTranscript, setLoadedTranscript] = useState<TranscriptItem[] | null>(null);
  const [quoteDialog, setQuoteDialog] = useState<{
    open: boolean;
    text?: string;
    timestamp?: number;
  }>({ open: false });

  const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;

  const effectiveTranscript = useMemo(
    () =>
      lecture?.transcript && lecture.transcript.length > 0
        ? lecture.transcript
        : loadedTranscript || [],
    [lecture?.transcript, loadedTranscript]
  );

  const effectiveChapters = useMemo(
    () => (lecture ? getEffectiveChapters(lecture) : []),
    [lecture]
  );

  const transcriptParagraphs = useMemo(
    () => groupTranscriptIntoParagraphs(effectiveTranscript, effectiveChapters),
    [effectiveTranscript, effectiveChapters]
  );

  const publishedDateLabel = useMemo(
    () => formatLectureDate(lecture?.publishedAt || lecture?.createdAt),
    [lecture?.publishedAt, lecture?.createdAt]
  );

  const filteredEpisodes = useMemo(() => {
    const base = episodeSortReversed ? [...relatedLectures].reverse() : relatedLectures;
    const q = normalizeArabicForSearch(episodeQuery.trim());
    if (!q) return base;
    return base.filter(
      (item) =>
        normalizeArabicForSearch(item.title).includes(q) ||
        normalizeArabicForSearch(item.programName || '').includes(q)
    );
  }, [relatedLectures, episodeQuery, episodeSortReversed]);

  const videoId = useMemo(() => getVideoIdFromUrl(lecture?.youtubeUrl), [lecture?.youtubeUrl]);
  const isVideoAvailable = Boolean(videoId);
  const currentPlayMode = isVideoAvailable ? playMode : 'audio';

  const playableAudioSrc = useMemo(() => {
    if (!lecture?.audioSrc) return '';
    const isYt =
      lecture.audioSrc.includes('youtube.com') ||
      lecture.audioSrc.includes('youtu.be') ||
      isVideoAvailable;
    return isYt ? '' : lecture.audioSrc;
  }, [lecture?.audioSrc, isVideoAvailable]);

  const getLectureImageUrl = useCallback((item: Lecture) => {
    const vId = getVideoIdFromUrl(item.youtubeUrl);
    if (vId) return `https://i.ytimg.com/vi/${vId}/mqdefault.jpg`;
    return getPlaceholderImage(item.imageId)?.imageUrl || `https://picsum.photos/seed/${item.slug}/320/180`;
  }, []);

  const handlePlayerTimeUpdate = useCallback(
    (time: number) => {
      const minDelta = activeTab === 'transcript' ? 0.25 : 1;
      if (Math.abs(time - lastPlayerTimeRef.current) >= minDelta) {
        lastPlayerTimeRef.current = time;
        setPlayerCurrentTime(time);
      }
    },
    [activeTab]
  );

  // Sync saved play mode, playback rate & URL ?t= safely on client (avoids SSR hydration mismatch)
  useEffect(() => {
    try {
      const savedMode = localStorage.getItem('waqfah_lecture_play_mode');
      if (savedMode === 'video' || savedMode === 'audio') {
        setPlayMode(savedMode);
      }
      const savedRate = parseFloat(localStorage.getItem('waqfah_lecture_playback_rate') || '1');
      if ([0.75, 1, 1.25, 1.5, 1.75, 2].includes(savedRate)) {
        setPlaybackRate(savedRate);
      }
      if (window.innerWidth < 1024) {
        setIsSidebarOpen(false);
      }
      if (urlStartTime > 0) {
        setInitialTime(urlStartTime);
        setPlayerCurrentTime(urlStartTime);
      }
      const basePath = window.location.href.split('?')[0];
      setShareUrl(urlStartTime > 0 ? `${basePath}?t=${urlStartTime}` : basePath);
    } catch {
      // ignore storage/URL errors
    }
  }, [urlStartTime]);

  const handlePlaybackRateChange = useCallback((rate: number) => {
    setPlaybackRate(rate);
    setIsSpeedMenuOpen(false);
    try {
      localStorage.setItem('waqfah_lecture_playback_rate', String(rate));
    } catch {}
  }, []);

  // Keep sidebar closed automatically if there are no related lectures,
  // and open it smoothly on desktop once async episodes finish arriving.
  useEffect(() => {
    if (!hasSidebarItems && !isRelatedLoading) {
      setIsSidebarOpen(false);
    } else if (hasSidebarItems && !userToggledSidebarRef.current && typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setIsSidebarOpen(true);
    }
  }, [hasSidebarItems, isRelatedLoading]);

  // Escape key exits Theater Mode
  useEffect(() => {
    if (!isTheaterMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsTheaterMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTheaterMode]);

  // Scroll active item smoothly inside episode list on open
  useEffect(() => {
    if (isSidebarOpen && activeEpisodeRef.current) {
      activeEpisodeRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [isSidebarOpen, lecture?.id]);

  // Listen History for progress badges and resume suggestion
  const listenHistoryPath = user ? `users/${user.uid}/listenHistory` : null;
  const { data: allHistory } = useCollection<ListenHistoryItem>(
    listenHistoryPath,
    useMemo(() => ({ orderBy: ['lastListened', 'desc'] as [string, 'desc'], limit: 100, once: true }), [])
  );

  const historyByLectureId = useMemo(() => {
    const map = new Map<string, ListenHistoryItem>();
    if (!allHistory) return map;
    for (const h of allHistory) {
      if (h.id) map.set(h.id, h);
      if (h.lectureId) map.set(h.lectureId, h);
    }
    return map;
  }, [allHistory]);

  const currentHistory = lecture?.id ? historyByLectureId.get(lecture.id) : undefined;

  const resumePosition = useMemo(() => {
    if (!currentHistory || !currentHistory.position) return 0;
    const dur = currentHistory.duration || videoDuration || lecture?.duration || 0;
    if (currentHistory.position > 10 && (dur <= 0 || currentHistory.position < dur * 0.92)) {
      return Math.floor(currentHistory.position);
    }
    return 0;
  }, [currentHistory, videoDuration, lecture?.duration]);

  // AI Summary & Quiz State
  const [aiData, setAiData] = useState<{
    summary: string;
    keyTakeaways: string[];
    quiz: Array<{
      question: string;
      options: string[];
      correctAnswer: number;
      explanation: string;
    }>;
  } | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});

  // Offline Audio Cache State
  const [isOfflineCached, setIsOfflineCached] = useState(false);
  const [isOfflineDownloading, setIsOfflineDownloading] = useState(false);
  const [offlineDownloadProgress, setOfflineDownloadProgress] = useState(0);

  useEffect(() => {
    if (!playableAudioSrc) {
      setIsOfflineCached(false);
      return;
    }
    checkIsAudioOffline(playableAudioSrc).then(setIsOfflineCached).catch(() => {});
  }, [playableAudioSrc]);

  const buildLectureHref = useCallback(
    (targetSlug: string) =>
      `/lectures/${targetSlug}${playlistId ? `?playlist=${playlistId}${userId ? `&u=${userId}` : ''}` : ''}`,
    [playlistId, userId]
  );

  const currentIndex = relatedLectures.findIndex((l) => l.id === lecture.id);
  const prevLecture = currentIndex > 0 ? relatedLectures[currentIndex - 1] : null;
  const nextLecture =
    currentIndex >= 0 && currentIndex < relatedLectures.length - 1
      ? relatedLectures[currentIndex + 1]
      : null;

  const handleSeekToTime = useCallback(
    (t: number) => {
      if (currentPlayMode === 'audio') {
        audioPlayerRef.current?.seekTo(t);
        setPlayerCurrentTime(t);
      } else if (videoPlayerRef.current && typeof videoPlayerRef.current.seekTo === 'function') {
        try {
          videoPlayerRef.current.seekTo(t, true);
          if (videoPlayerRef.current.getPlayerState?.() !== 1) {
            videoPlayerRef.current.playVideo?.();
          }
          setPlayerCurrentTime(t);
        } catch (err) {
          console.error('Error seeking:', err);
        }
      }
    },
    [currentPlayMode, videoPlayerRef]
  );

  const handleVideoEnded = useCallback(() => {
    if (repeatMode === 'one') {
      handleSeekToTime(0);
      return;
    }

    if (isShuffle) {
      const others = relatedLectures.filter((l) => l.id !== lecture.id);
      if (others.length > 0) {
        const pick = others[Math.floor(Math.random() * others.length)];
        router.push(buildLectureHref(pick.slug));
        return;
      }
    }

    if (nextLecture) {
      router.push(buildLectureHref(nextLecture.slug));
    } else if (repeatMode === 'all' && relatedLectures.length > 0) {
      router.push(buildLectureHref(relatedLectures[0].slug));
    }
  }, [repeatMode, isShuffle, relatedLectures, lecture.id, nextLecture, router, buildLectureHref, handleSeekToTime]);

  const switchPlayMode = (mode: 'video' | 'audio') => {
    setPlayMode(mode);
    try {
      localStorage.setItem('waqfah_lecture_play_mode', mode);
    } catch {}
    if (mode === 'video') {
      audioPlayerRef.current?.pause();
    } else if (videoPlayerRef.current?.pauseVideo) {
      try {
        videoPlayerRef.current.pauseVideo();
      } catch {}
    }
  };

  const handleWatchFloatingVideo = () => {
    if (!videoId) return;
    const startIdx = currentIndex >= 0 ? currentIndex + 1 : 0;
    const queueRest = relatedLectures
      .slice(startIdx)
      .map((item) => {
        const vid = getVideoIdFromUrl(item.youtubeUrl);
        if (!vid) return null;
        return {
          type: 'youtube' as const,
          src: vid,
          title: item.title,
          lectureId: item.id,
          seriesId: item.seriesId,
          programName: item.programName,
          slug: item.slug,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    playIframe(
      {
        type: 'youtube',
        src: videoId,
        title: lecture.title,
        lectureId: lecture.id,
        seriesId: lecture.seriesId,
        programName: lecture.programName,
        slug: lecture.slug,
      },
      queueRest.length > 0 ? queueRest : undefined
    );
  };

  const getActivePlaybackSeconds = useCallback(() => {
    if (currentPlayMode === 'video' && videoPlayerRef.current?.getCurrentTime) {
      try {
        return Math.max(0, Math.floor(videoPlayerRef.current.getCurrentTime()));
      } catch {}
    }
    return Math.max(0, Math.floor(playerCurrentTime));
  }, [currentPlayMode, playerCurrentTime, videoPlayerRef]);

  const getCurrentShareUrl = useCallback(
    (overrideSeconds?: number) => {
      if (typeof window === 'undefined') return '';
      const path = window.location.href.split('?')[0];
      const time =
        overrideSeconds !== undefined ? Math.max(0, Math.floor(overrideSeconds)) : getActivePlaybackSeconds();
      return time > 0 ? `${path}?t=${time}` : path;
    },
    [getActivePlaybackSeconds]
  );

  const shareText = `استمع إلى محاضرة "${lecture.title}"`;

  const handleCopyMinuteLink = useCallback(
    async (overrideSeconds?: number) => {
      const time =
        overrideSeconds !== undefined ? Math.max(0, Math.floor(overrideSeconds)) : getActivePlaybackSeconds();
      const url = getCurrentShareUrl(time);
      if (!url) return;
      try {
        await navigator.clipboard.writeText(url);
        setCopiedMinuteLink(true);
        toast({
          title: time > 0 ? `تم نسخ رابط الدقيقة ${formatCompactTimestamp(time)}` : 'تم نسخ رابط الحلقة!',
          description: time > 0 ? 'سيبدأ التشغيل من هذه اللحظة عند فتح الرابط.' : undefined,
        });
        setTimeout(() => setCopiedMinuteLink(false), 2000);
      } catch {
        toast({ variant: 'destructive', title: 'فشل نسخ الرابط' });
      }
    },
    [getActivePlaybackSeconds, getCurrentShareUrl, toast]
  );

  const handleOpenQuoteDialog = useCallback(
    (quoteText?: string, timestamp?: number) => {
      setQuoteDialog({
        open: true,
        text: quoteText,
        timestamp: timestamp !== undefined ? timestamp : getActivePlaybackSeconds(),
      });
    },
    [getActivePlaybackSeconds]
  );

  const handleShare = useCallback(async () => {
    const url = getCurrentShareUrl();
    if (!url) return;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: shareText, text: shareText, url });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'تم نسخ الرابط!' });
    } catch {
      toast({ variant: 'destructive', title: 'فشل نسخ الرابط' });
    }
  }, [getCurrentShareUrl, shareText, toast]);

  const handleOfflineToggle = async () => {
    if (isOfflineCached || !playableAudioSrc) return;
    setIsOfflineDownloading(true);
    setOfflineDownloadProgress(0);
    try {
      await downloadAudioForOffline({ ...lecture, audioSrc: playableAudioSrc }, setOfflineDownloadProgress);
      setIsOfflineCached(true);
      toast({
        title: 'تم الحفظ للاستماع دون اتصال!',
        description: 'يمكنك الآن الاستماع لهذه المحاضرة في أي وقت بدون إنترنت.',
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'فشل الحفظ دون اتصال',
        description: error.message || 'حدث خطأ غير متوقع.',
      });
    } finally {
      setIsOfflineDownloading(false);
    }
  };

  const handleDeleteOffline = async () => {
    try {
      await deleteAudioFromOffline(lecture.id, playableAudioSrc);
      setIsOfflineCached(false);
      toast({ title: 'تمت إزالة المحاضرة من الذاكرة المؤقتة' });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'فشل حذف الملف', description: error.message });
    }
  };

  const fetchAiSummary = async () => {
    if (aiData || isAiLoading) return;
    setIsAiLoading(true);
    setAiError(null);
    try {
      const response = await fetch(resolveApiUrl('/api/ai/summarize'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lectureSlug: lecture.slug }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'حدث خطأ أثناء الاتصال بالخادم.');
      }
      setAiData(data);
    } catch (err: any) {
      setAiError(err.message || 'فشل تحميل التحليل الذكي للمحاضرة.');
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleDownload = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      if (lecture.youtubeUrl) {
        setIsFetchingFormats(true);
        try {
          const response = await fetch(resolveApiUrl('/api/youtube-import'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: lecture.youtubeUrl, getFormats: true }),
          });
          const data = await response.json();
          if (!response.ok) {
            throw new Error(data.description || data.message || 'فشل في جلب صيغ التنزيل.');
          }
          if (data.formats?.length > 0) {
            setDownloadFormats(data.formats);
            setIsDownloaderOpen(true);
          } else {
            toast({ variant: 'destructive', title: 'لم يتم العثور على صيغ تنزيل متاحة.' });
          }
        } catch (error: any) {
          toast({ variant: 'destructive', title: 'خطأ', description: error.message });
        } finally {
          setIsFetchingFormats(false);
        }
        return;
      }

      if (!lecture.audioSrc) {
        toast({ variant: 'destructive', title: 'رابط التحميل غير متوفر' });
        return;
      }
      const a = document.createElement('a');
      a.href = lecture.audioSrc;
      a.download = `${lecture.title}.mp3`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast({ title: 'بدأ التحميل!', description: 'جاري تحميل الملف الصوتي...' });
    },
    [lecture, toast]
  );

  if (!lecture) notFound();

  const seriesLink = `/series/${lecture.seriesSlug}`;

  return (
    <>
      <div
        className={cn(
          'mx-auto transition-all duration-300',
          isTheaterMode ? 'w-full max-w-none px-0 py-0' : 'container px-3 sm:px-6 py-5 md:py-8 space-y-6 sm:space-y-8'
        )}
        dir="rtl"
      >
        {/* ── 1. MEDIA STAGE + EPISODE SIDEBAR ── */}
        <div
          className={cn(
            'grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch',
            isTheaterMode && 'gap-0 lg:h-screen'
          )}
        >
          {/* Main Player Column */}
          <div
            className={cn(
              'order-1 flex flex-col gap-4 transition-all duration-300',
              isSidebarOpen && hasSidebarItems && !isTheaterMode
                ? 'lg:col-span-8 xl:col-span-9'
                : 'lg:col-span-12'
            )}
          >
            {/* Stage Container */}
            <div
              className={cn(
                'relative bg-black overflow-hidden border border-border/60 shadow-2xl flex items-center justify-center w-full',
                isTheaterMode
                  ? 'rounded-none h-screen border-none'
                  : currentPlayMode === 'audio'
                    ? 'rounded-2xl md:rounded-3xl min-h-[420px] md:aspect-video md:min-h-0'
                    : 'rounded-2xl md:rounded-3xl aspect-video'
              )}
            >
              {/* Floating Mode & Theater Controls */}
              <div className="absolute top-3.5 left-3.5 z-20 flex items-center gap-2">
                {isVideoAvailable && (
                  <div className="flex bg-black/75 backdrop-blur-md p-1 rounded-xl border border-white/15 gap-1">
                    <button
                      type="button"
                      onClick={() => switchPlayMode('video')}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer',
                        currentPlayMode === 'video'
                          ? 'bg-primary text-primary-foreground shadow'
                          : 'text-white/75 hover:text-white'
                      )}
                    >
                      <ListVideo className="w-3.5 h-3.5" />
                      <span>فيديو</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchPlayMode('audio')}
                      className={cn(
                        'px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer',
                        currentPlayMode === 'audio'
                          ? 'bg-primary text-primary-foreground shadow'
                          : 'text-white/75 hover:text-white'
                      )}
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span>صوت</span>
                    </button>
                  </div>
                )}

                {isTheaterMode && (
                  <button
                    type="button"
                    onClick={() => setIsTheaterMode(false)}
                    className="px-3 py-1.5 rounded-xl bg-black/75 backdrop-blur-md border border-white/15 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-white/15 transition-all cursor-pointer"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>خروج (Esc)</span>
                  </button>
                )}
              </div>

              {currentPlayMode === 'video' && videoId ? (
                <Html5Player
                  videoId={videoId}
                  title={lecture.title}
                  thumbnailUrl={getLectureImageUrl(lecture)}
                  className="w-full h-full rounded-none"
                  startTime={initialTime}
                  playbackRate={playbackRate}
                  onPlaybackRateChange={handlePlaybackRateChange}
                  onPlayingChange={setIsPlayerPlaying}
                  onTimeUpdate={handlePlayerTimeUpdate}
                  onDurationChange={setVideoDuration}
                  onEnded={handleVideoEnded}
                  transcript={effectiveTranscript}
                />
              ) : (
                <LectureAudioPlayer
                  ref={audioPlayerRef}
                  lecture={lecture}
                  videoId={videoId}
                  playableAudioSrc={playableAudioSrc}
                  imageUrl={getLectureImageUrl(lecture)}
                  initialTime={initialTime}
                  playbackRate={playbackRate}
                  onPlaybackRateChange={handlePlaybackRateChange}
                  onPlayingChange={setIsPlayerPlaying}
                  onTimeUpdate={handlePlayerTimeUpdate}
                  onDurationChange={setVideoDuration}
                  onEnded={handleVideoEnded}
                />
              )}
            </div>

            {/* ── 2. TITLE, METADATA & ACTION BAR ── */}
            {!isTheaterMode && (
              <div className="bento-card rounded-2xl md:rounded-3xl p-5 md:p-6 space-y-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {lecture.seriesTitle && (
                      <Link
                        href={seriesLink}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary font-bold hover:bg-primary/20 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{lecture.seriesTitle}</span>
                      </Link>
                    )}
                    {lecture.programName && lecture.programSlug && (
                      <Link
                        href={`/programs/${lecture.programSlug}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-muted text-foreground font-semibold hover:bg-muted/80 transition-colors"
                      >
                        <Headphones className="w-3.5 h-3.5 text-primary" />
                        <span>{lecture.programName}</span>
                      </Link>
                    )}
                    {(lecture.youtubeViewCount ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60">
                        <Eye className="w-3.5 h-3.5" />
                        <span>{formatViews(lecture.youtubeViewCount ?? 0)}</span>
                      </span>
                    )}
                    {(videoDuration || lecture.duration || 0) > 0 && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 font-mono">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatDuration(videoDuration || lecture.duration || 0)}</span>
                      </span>
                    )}
                    {publishedDateLabel && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 font-mono tabular-nums">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{publishedDateLabel}</span>
                      </span>
                    )}
                    {/* Playback Speed Control Pill (1x) */}
                    <Popover open={isSpeedMenuOpen} onOpenChange={setIsSpeedMenuOpen}>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          className={cn(
                            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono font-bold transition-colors cursor-pointer border',
                            playbackRate !== 1
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-muted/60 text-foreground border-border/60 hover:bg-muted'
                          )}
                          title="تغيير سرعة التشغيل"
                        >
                          <Gauge className="w-3.5 h-3.5" />
                          <span>{playbackRate}x</span>
                        </button>
                      </PopoverTrigger>
                      <PopoverContent align="start" className="w-48 p-2 rounded-2xl" dir="rtl">
                        <p className="text-[11px] font-bold text-muted-foreground px-2 py-1">
                          سرعة التشغيل
                        </p>
                        <div className="grid grid-cols-3 gap-1 mt-1">
                          {SPEED_OPTIONS.map((rate) => (
                            <button
                              key={rate}
                              type="button"
                              onClick={() => handlePlaybackRateChange(rate)}
                              className={cn(
                                'px-2 py-1.5 rounded-xl text-xs font-mono font-bold transition-colors cursor-pointer',
                                playbackRate === rate
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-muted/50 hover:bg-muted text-foreground'
                              )}
                            >
                              {rate}x
                            </button>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                    {resumePosition > 0 && playerCurrentTime < 5 && (
                      <button
                        type="button"
                        onClick={() => handleSeekToTime(resumePosition)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bento-lime-pill text-xs font-black hover:opacity-95 transition-opacity cursor-pointer"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>متابعة من {formatDuration(resumePosition)}</span>
                      </button>
                    )}
                  </div>

                  <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-foreground font-headline leading-snug">
                    {lecture.title}
                  </h1>
                </div>

                {/* Actions Row */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border/60">
                  <Button
                    onClick={handleDownload}
                    disabled={isFetchingFormats}
                    size="sm"
                    className="h-10 px-4 rounded-xl font-bold gap-2 cursor-pointer"
                  >
                    {isFetchingFormats ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>تنزيل</span>
                  </Button>

                  {playableAudioSrc && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        onClick={handleOfflineToggle}
                        disabled={isOfflineDownloading}
                        variant={isOfflineCached ? 'secondary' : 'outline'}
                        size="sm"
                        className={cn(
                          'h-10 px-4 rounded-xl font-bold gap-2 cursor-pointer',
                          isOfflineCached && 'text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
                        )}
                      >
                        {isOfflineDownloading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : isOfflineCached ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Wifi className="w-4 h-4" />
                        )}
                        <span>
                          {isOfflineDownloading
                            ? `جاري الحفظ (${offlineDownloadProgress}%)`
                            : isOfflineCached
                              ? 'محفوظة دون اتصال'
                              : 'حفظ دون اتصال'}
                        </span>
                      </Button>

                      {isOfflineCached && (
                        <Button
                          onClick={handleDeleteOffline}
                          variant="ghost"
                          size="icon"
                          className="h-10 w-10 rounded-xl text-destructive hover:bg-destructive/10 cursor-pointer"
                          title="حذف من الجهاز"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  )}

                  {lecture.pdfUrl && (
                    <Button asChild variant="outline" size="sm" className="h-10 px-4 rounded-xl font-bold gap-2">
                      <a href={lecture.pdfUrl} download>
                        <FileDown className="w-4 h-4 text-emerald-500" />
                        <span>التفريغ PDF</span>
                      </a>
                    </Button>
                  )}

                  {videoId && (
                    <Button
                      onClick={handleWatchFloatingVideo}
                      variant="outline"
                      size="sm"
                      className="h-10 px-4 rounded-xl font-bold gap-2 cursor-pointer"
                    >
                      <PictureInPicture className="w-4 h-4" />
                      <span className="hidden sm:inline">مشغل عائم</span>
                    </Button>
                  )}

                  <Button
                    onClick={() => setIsTheaterMode(true)}
                    variant="outline"
                    size="sm"
                    className="h-10 px-4 rounded-xl font-bold gap-2 cursor-pointer"
                  >
                    <Maximize2 className="w-4 h-4" />
                    <span className="hidden sm:inline">وضع السينما</span>
                  </Button>

                  {hasSidebarItems && (
                    <Button
                      onClick={() => {
                        userToggledSidebarRef.current = true;
                        setIsSidebarOpen((o) => !o);
                      }}
                      variant={isSidebarOpen ? 'secondary' : 'outline'}
                      size="sm"
                      className="h-10 px-4 rounded-xl font-bold gap-2 cursor-pointer"
                    >
                      <ListVideo className="w-4 h-4" />
                      <span className="hidden sm:inline">
                        {isSidebarOpen ? 'إخفاء القائمة' : `عرض القائمة (${relatedLectures.length})`}
                      </span>
                    </Button>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 mr-auto">
                    <Button
                      onClick={() => handleCopyMinuteLink()}
                      variant="outline"
                      size="sm"
                      className={cn(
                        'h-10 px-3.5 rounded-xl font-bold gap-2 cursor-pointer transition-colors',
                        copiedMinuteLink && 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      )}
                      title="نسخ رابط يفتح عند هذه الدقيقة"
                    >
                      {copiedMinuteLink ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Link2 className="w-4 h-4 text-primary" />
                      )}
                      <span>
                        {copiedMinuteLink
                          ? 'تم النسخ!'
                          : playerCurrentTime > 0
                            ? `نسخ رابط الدقيقة ${formatCompactTimestamp(playerCurrentTime)}`
                            : 'نسخ رابط هذه الدقيقة'}
                      </span>
                    </Button>
                    <Button
                      onClick={() => handleOpenQuoteDialog()}
                      variant="outline"
                      size="sm"
                      className="h-10 px-3.5 rounded-xl font-bold gap-2 cursor-pointer"
                      title="إنشاء ومشاركة اقتباس مكتوب أو بطاقة من المحاضرة"
                    >
                      <Quote className="w-4 h-4 text-primary" />
                      <span>مشاركة اقتباس مكتوب</span>
                    </Button>
                    <Button
                      onClick={handleShare}
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 rounded-xl cursor-pointer"
                      title="مشاركة"
                    >
                      <Share2 className="w-4 h-4" />
                    </Button>
                    <Button asChild variant="outline" size="icon" className="h-10 w-10 rounded-xl" title="واتساب">
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(shareText + ' ' + (shareUrl || ''))}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="w-4 h-4 text-[#25D366]" />
                      </a>
                    </Button>
                    <Button asChild variant="outline" size="icon" className="h-10 w-10 rounded-xl" title="فيسبوك">
                      <a
                        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl || '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Facebook className="w-4 h-4 text-[#1877F2]" />
                      </a>
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Playlist / Up-Next Sidebar (renders skeleton while loading asynchronously) */}
          {((isSidebarOpen && hasSidebarItems) || (isRelatedLoading && !hasSidebarItems)) && !isTheaterMode && (
            <aside className="lg:col-span-4 xl:col-span-3 order-2 flex flex-col min-h-0 bento-card rounded-2xl md:rounded-3xl overflow-hidden max-h-[520px] lg:max-h-[680px]">
              <div className="p-4 border-b border-border bg-muted/40 flex items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <h3 className="font-bold text-sm sm:text-base text-foreground truncate">
                    {sidebarTitle || playlist?.name || 'قائمة المحاضرات'}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                    {currentIndex >= 0 ? `${currentIndex + 1} من ${relatedLectures.length}` : `${relatedLectures.length} محاضرة`}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsShuffle((s) => !s)}
                    className={cn(
                      'rounded-lg h-8 w-8 cursor-pointer',
                      isShuffle ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                    )}
                    title={isShuffle ? 'إيقاف الترتيب العشوائي' : 'ترتيب عشوائي'}
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setRepeatMode((m) => (m === 'none' ? 'all' : m === 'all' ? 'one' : 'none'))
                    }
                    className={cn(
                      'rounded-lg h-8 w-8 cursor-pointer',
                      repeatMode !== 'none' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                    )}
                    title={
                      repeatMode === 'none'
                        ? 'تكرار الكل'
                        : repeatMode === 'all'
                          ? 'تكرار الحلقة'
                          : 'إيقاف التكرار'
                    }
                  >
                    {repeatMode === 'one' ? <Repeat1 className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      userToggledSidebarRef.current = true;
                      setIsSidebarOpen(false);
                    }}
                    className="rounded-lg h-8 w-8 text-muted-foreground cursor-pointer"
                    aria-label="إغلاق القائمة"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-border/40">
                {isRelatedLoading && relatedLectures.length === 0 ? (
                  <div className="p-3 space-y-3">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <div key={idx} className="flex items-center gap-3 animate-pulse">
                        <div className="w-5 h-3 rounded bg-muted shrink-0" />
                        <div className="w-24 aspect-video rounded-lg bg-muted shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 rounded bg-muted w-4/5" />
                          <div className="h-2.5 rounded bg-muted w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  relatedLectures.map((item, idx) => {
                  const isCurrent = item.id === lecture.id;
                  const history = historyByLectureId.get(item.id);
                  const progress =
                    history && history.duration ? Math.min(100, (history.position / history.duration) * 100) : 0;

                  return (
                    <Link
                      key={item.id}
                      ref={isCurrent ? activeEpisodeRef : undefined}
                      href={buildLectureHref(item.slug)}
                      className={cn(
                        'flex gap-3 p-3 hover:bg-muted/60 transition-colors items-center group',
                        isCurrent && 'bg-primary/10'
                      )}
                    >
                      <div className="w-5 shrink-0 flex items-center justify-center text-xs font-bold text-muted-foreground tabular-nums">
                        {isCurrent ? (
                          <Play className="w-3.5 h-3.5 text-primary fill-current" />
                        ) : (
                          <span>{idx + 1}</span>
                        )}
                      </div>

                      <div className="relative w-24 aspect-video rounded-lg overflow-hidden shrink-0 bg-black">
                        <Image
                          src={getLectureImageUrl(item)}
                          alt={item.title}
                          fill
                          sizes="96px"
                          loading="lazy"
                          className="object-cover"
                        />
                        {progress > 0 && (
                          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/20">
                            <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
                          </div>
                        )}
                        <div className="absolute bottom-1 left-1 bg-black/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] tabular-nums">
                          {formatDuration(item.duration ?? 0)}
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <h4
                          className={cn(
                            'text-xs font-bold line-clamp-2 leading-snug',
                            isCurrent ? 'text-primary' : 'text-foreground group-hover:text-primary'
                          )}
                        >
                          {item.title}
                        </h4>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {item.programName || 'وقفة'}
                        </p>
                      </div>
                    </Link>
                  );
                })
                )}
              </div>
            </aside>
          )}
        </div>

        {/* ── 3. NEXT / PREVIOUS NAVIGATION ── */}
        {(prevLecture || nextLecture) && !isTheaterMode && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {prevLecture ? (
              <Link
                href={buildLectureHref(prevLecture.slug)}
                className="flex items-center gap-3 p-4 rounded-2xl bg-card border border-border hover:border-primary/40 hover:bg-muted/40 transition-all group"
              >
                <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center shrink-0 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                  <SkipBack className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-muted-foreground block">المحاضرة السابقة</span>
                  <span className="text-sm font-bold text-foreground truncate block">{prevLecture.title}</span>
                </div>
              </Link>
            ) : (
              <div className="hidden sm:block" />
            )}

            {nextLecture && (
              <Link
                href={buildLectureHref(nextLecture.slug)}
                className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-primary/10 border border-primary/25 hover:bg-primary/15 transition-all group"
              >
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-primary block">المحاضرة التالية</span>
                  <span className="text-sm font-bold text-foreground truncate block">{nextLecture.title}</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                  <SkipForward className="w-4 h-4" />
                </div>
              </Link>
            )}
          </div>
        )}

        {/* ── 4. DETAILS, CHAPTERS & INTERACTIVE TABS ── */}
        {!isTheaterMode && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div
                className={cn(
                  'bento-card rounded-2xl md:rounded-3xl p-6 md:p-8',
                  effectiveChapters.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
                )}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-primary mb-4">
                  <Info className="w-4 h-4" />
                  <span>تفاصيل المحاضرة والتقييم</span>
                </div>
                <LectureHeader lecture={lecture} seriesLink={seriesLink} />
              </div>

              {effectiveChapters.length > 0 && (
                <div className="lg:col-span-5">
                  <LectureChapters
                    chapters={effectiveChapters}
                    currentTime={playerCurrentTime}
                    totalDuration={videoDuration || lecture.duration || 0}
                    onSeek={handleSeekToTime}
                  />
                </div>
              )}
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} dir="rtl" className="w-full">
              <div className="flex justify-center mb-6">
                <TabsList className="flex flex-wrap sm:grid w-full max-w-4xl sm:grid-cols-6 bg-muted/60 border border-border rounded-2xl h-auto sm:h-12 p-1 gap-1">
                  <TabsTrigger value="transcript" className="flex-1 min-w-[115px] rounded-xl text-xs sm:text-sm font-bold gap-1.5 py-2 sm:py-0 cursor-pointer">
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>محتوى المقطع</span>
                  </TabsTrigger>
                  <TabsTrigger value="chapters" className="flex-1 min-w-[85px] rounded-xl text-xs sm:text-sm font-bold gap-1.5 py-2 sm:py-0 cursor-pointer">
                    <ListVideo className="w-4 h-4 shrink-0" />
                    <span>الفهرس</span>
                    {effectiveChapters.length > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary tabular-nums">
                        {effectiveChapters.length}
                      </span>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="episodes" className="flex-1 min-w-[85px] rounded-xl text-xs sm:text-sm font-bold gap-1.5 py-2 sm:py-0 cursor-pointer">
                    <PlayCircle className="w-4 h-4 shrink-0" />
                    <span>الحلقات</span>
                    {relatedLectures.length > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary tabular-nums">
                        {relatedLectures.length}
                      </span>
                    )}
                  </TabsTrigger>
                  <TabsTrigger
                    value="ai"
                    onClick={fetchAiSummary}
                    className="flex-1 min-w-[80px] rounded-xl text-xs sm:text-sm font-bold gap-1.5 py-2 sm:py-0 cursor-pointer"
                  >
                    <Brain className="w-4 h-4 shrink-0" />
                    <span>الذكاء</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="notes"
                    className="flex-1 min-w-[85px] rounded-xl text-xs sm:text-sm font-bold gap-1.5 py-2 sm:py-0 cursor-pointer"
                  >
                    <Notebook className="w-4 h-4 hidden sm:inline shrink-0" />
                    <span>ملاحظاتي</span>
                  </TabsTrigger>
                  <TabsTrigger value="comments" className="flex-1 min-w-[85px] rounded-xl text-xs sm:text-sm font-bold py-2 sm:py-0 cursor-pointer">
                    التعليقات
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="transcript" className="mt-0 outline-none">
                <div className="bento-card rounded-2xl md:rounded-3xl p-5 sm:p-6 md:p-8 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-primary/10 rounded-xl text-primary">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-lg sm:text-xl font-bold text-foreground">
                          البحث في محتوى المقطع والتفريغ التفاعلي
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          اضغط على أي توقيت أو فقرة للانتقال إليها، أو ظلّل أي جملة لمشاركتها كاقتباس.
                        </p>
                      </div>
                    </div>
                  </div>
                  <InteractiveTranscript
                    transcript={effectiveTranscript}
                    chapters={effectiveChapters}
                    lectureId={lecture.id}
                    lectureTitle={lecture.title}
                    programName={lecture.programName}
                    seriesTitle={lecture.seriesTitle}
                    youtubeUrl={lecture.youtubeUrl}
                    pdfUrl={lecture.pdfUrl}
                    lectureDuration={videoDuration || lecture.duration}
                    onSeek={handleSeekToTime}
                    activeTime={playerCurrentTime}
                    isPlaying={isPlayerPlaying}
                    playbackRate={playbackRate}
                    onShareQuote={handleOpenQuoteDialog}
                    onCopyTimestampLink={handleCopyMinuteLink}
                    onTranscriptLoaded={setLoadedTranscript}
                  />
                </div>
              </TabsContent>

              <TabsContent value="chapters" className="mt-0 outline-none">
                <div className="bento-card rounded-2xl md:rounded-3xl p-5 sm:p-6 md:p-8 space-y-5">
                  <div className="flex items-center gap-3 border-b border-border pb-4">
                    <div className="p-2.5 bg-primary/10 rounded-xl text-primary">
                      <ListVideo className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-bold text-foreground">فهرس المحاضرة</h2>
                      <p className="text-xs text-muted-foreground">
                        محاور الحلقة مقسمة زمنياً للوصول السريع إلى أي موضوع.
                      </p>
                    </div>
                  </div>
                  <LectureChapters
                    variant="tab"
                    chapters={effectiveChapters}
                    currentTime={playerCurrentTime}
                    totalDuration={videoDuration || lecture.duration || 0}
                    onSeek={handleSeekToTime}
                  />
                </div>
              </TabsContent>

              <TabsContent value="episodes" className="mt-0 outline-none">
                <div className="bento-card rounded-2xl md:rounded-3xl p-5 sm:p-6 md:p-8 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-primary/10 rounded-xl text-primary">
                        <PlayCircle className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-lg sm:text-xl font-bold text-foreground">
                          {sidebarTitle || playlist?.name || 'حلقات السلسلة'}
                        </h2>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {relatedLectures.length > 0
                            ? `${relatedLectures.length} حلقة متاحة للتنقل المباشر`
                            : 'لا توجد حلقات أخرى مرتبطة حالياً'}
                        </p>
                      </div>
                    </div>

                    {relatedLectures.length > 1 && (
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <div className="flex items-center gap-2 bg-muted/40 border border-border rounded-xl px-3 py-1.5 flex-1 sm:w-60">
                          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
                          <input
                            type="text"
                            value={episodeQuery}
                            onChange={(e) => setEpisodeQuery(e.target.value)}
                            placeholder="ابحث في الحلقات..."
                            className="flex-1 bg-transparent border-none outline-none text-xs sm:text-sm text-foreground placeholder:text-muted-foreground/70"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setEpisodeSortReversed((r) => !r)}
                          className="rounded-xl gap-1.5 text-xs font-bold shrink-0 cursor-pointer"
                          title="عكس ترتيب الحلقات"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">
                            {episodeSortReversed ? 'الأحدث أولاً' : 'التسلسل الأصلي'}
                          </span>
                        </Button>
                      </div>
                    )}
                  </div>

                  {filteredEpisodes.length === 0 ? (
                    <div className="p-8 text-center border-2 border-dashed border-border rounded-2xl text-muted-foreground text-sm font-semibold">
                      {relatedLectures.length === 0
                        ? 'هذه المحاضرة غير مرتبطة بسلسلة أو قائمة تشغيل حالياً.'
                        : 'لم يتم العثور على حلقات مطابقة لبحثك.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[55vh] overflow-y-auto overscroll-contain pl-1 custom-scrollbar">
                      {filteredEpisodes.map((item) => {
                        const isCurrent = item.id === lecture.id;
                        const origIdx = relatedLectures.findIndex((r) => r.id === item.id);
                        const history = allHistory?.find((h) => h.id === item.id || h.lectureId === item.id);
                        const progress =
                          history && history.duration
                            ? Math.min(100, (history.position / history.duration) * 100)
                            : 0;
                        const epDate = formatLectureDate(item.publishedAt || item.createdAt);

                        return (
                          <Link
                            key={item.id}
                            href={buildLectureHref(item.slug)}
                            className={cn(
                              'flex items-center gap-3 p-3 rounded-2xl border transition-all group',
                              isCurrent
                                ? 'bg-primary/10 border-primary/40 shadow-sm'
                                : 'bg-card/70 border-border/60 hover:border-primary/30 hover:bg-muted/40'
                            )}
                          >
                            <div
                              className={cn(
                                'w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-black tabular-nums',
                                isCurrent
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-muted text-muted-foreground'
                              )}
                            >
                              {isCurrent ? (
                                <Play className="w-3.5 h-3.5 fill-current" />
                              ) : (
                                <span>{String(origIdx + 1).padStart(2, '0')}</span>
                              )}
                            </div>

                            <div className="relative w-24 aspect-video rounded-xl overflow-hidden shrink-0 bg-black">
                              <Image
                                src={getLectureImageUrl(item)}
                                alt={item.title}
                                fill
                                className="object-cover"
                              />
                              {progress > 0 && (
                                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/20">
                                  <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
                                </div>
                              )}
                              <div className="absolute bottom-1 left-1 bg-black/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-[5px] tabular-nums">
                                {formatDuration(item.duration ?? 0)}
                              </div>
                            </div>

                            <div className="flex-1 min-w-0 space-y-1">
                              <h3
                                className={cn(
                                  'text-xs sm:text-sm font-bold line-clamp-2 leading-snug',
                                  isCurrent ? 'text-primary' : 'text-foreground group-hover:text-primary'
                                )}
                              >
                                {item.title}
                              </h3>
                              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                {item.programName && <span className="truncate">{item.programName}</span>}
                                {epDate && <span className="font-mono tabular-nums opacity-80">• {epDate}</span>}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="ai" className="mt-0 outline-none">
                <div className="bento-card rounded-2xl md:rounded-3xl p-6 md:p-8 space-y-6">
                  <div className="flex items-center gap-3 border-b border-border pb-4">
                    <div className="p-2.5 bg-primary/10 rounded-xl text-primary">
                      <Brain className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-foreground">المساعد التعليمي الذكي</h2>
                      <p className="text-xs text-muted-foreground">
                        تلخيص ذكي للمحاضرة وأبرز الفوائد مع اختبار تفاعلي لقياس الفهم.
                      </p>
                    </div>
                  </div>

                  {isAiLoading && (
                    <div className="flex flex-col items-center justify-center py-16 gap-3">
                      <Loader2 className="animate-spin h-10 w-10 text-primary" />
                      <p className="text-sm text-muted-foreground font-semibold">
                        جاري تحليل المحاضرة وتلخيصها وتوليد الاختبار...
                      </p>
                    </div>
                  )}

                  {aiError && (
                    <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                      <AlertCircle className="w-12 h-12 text-destructive" />
                      <h3 className="text-lg font-bold text-foreground">فشل التحليل الذكي</h3>
                      <p className="text-sm text-muted-foreground max-w-md">{aiError}</p>
                      <Button onClick={fetchAiSummary} className="mt-2 rounded-xl cursor-pointer">
                        إعادة المحاولة
                      </Button>
                    </div>
                  )}

                  {!isAiLoading && !aiError && !aiData && (
                    <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                      <Brain className="w-14 h-14 text-muted-foreground/30" />
                      <h3 className="text-lg font-bold text-foreground">الملخص الذكي والاختبار</h3>
                      <p className="text-sm text-muted-foreground max-w-md">
                        اضغط على زر التوليد لتحليل المحاضرة والحصول على ملخص شامل واختبار فهم ذاتي.
                      </p>
                      <Button onClick={fetchAiSummary} className="mt-2 rounded-xl px-6 font-bold cursor-pointer">
                        توليد التلخيص الذكي
                      </Button>
                    </div>
                  )}

                  {aiData && (
                    <div className="space-y-8">
                      <section className="space-y-3">
                        <h3 className="text-lg font-bold text-foreground border-r-4 border-primary pr-3">
                          الملخص العام للمحاضرة
                        </h3>
                        <div className="bg-muted/40 rounded-2xl p-5 border border-border text-foreground/90 text-sm md:text-base leading-relaxed whitespace-pre-line">
                          {aiData.summary}
                        </div>
                      </section>

                      {aiData.keyTakeaways?.length > 0 && (
                        <section className="space-y-3">
                          <h3 className="text-lg font-bold text-foreground border-r-4 border-primary pr-3">
                            الفوائد المستخلصة
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {aiData.keyTakeaways.map((takeaway, idx) => (
                              <div key={idx} className="bg-primary/5 border border-primary/20 rounded-2xl p-5 space-y-2">
                                <span className="inline-flex items-center justify-center h-7 w-7 bg-primary/15 rounded-lg text-primary text-xs font-bold">
                                  {idx + 1}
                                </span>
                                <p className="text-sm text-foreground font-medium leading-relaxed">{takeaway}</p>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                      {aiData.quiz?.length > 0 && (
                        <section className="space-y-4 pt-4 border-t border-border">
                          <div className="flex items-center gap-2">
                            <Award className="w-5 h-5 text-amber-500" />
                            <h3 className="text-lg font-bold text-foreground">اختبر فهمك للدرس</h3>
                          </div>
                          <div className="space-y-5">
                            {aiData.quiz.map((q, qIdx) => {
                              const isAnswered = selectedAnswers[qIdx] !== undefined;
                              const selectedOpt = selectedAnswers[qIdx];

                              return (
                                <div key={qIdx} className="bg-muted/30 rounded-2xl p-5 border border-border space-y-3">
                                  <h4 className="text-base font-bold text-foreground">
                                    السؤال {qIdx + 1}: {q.question}
                                  </h4>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {q.options.map((opt, optIdx) => {
                                      const isSelected = selectedOpt === optIdx;
                                      const isCorrectOpt = q.correctAnswer === optIdx;
                                      let optStyle = 'bg-card hover:bg-muted text-foreground border-border';
                                      if (isAnswered) {
                                        if (isCorrectOpt) {
                                          optStyle = 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40 font-bold';
                                        } else if (isSelected) {
                                          optStyle = 'bg-destructive/15 text-destructive border-destructive/40 font-bold';
                                        } else {
                                          optStyle = 'bg-muted/30 text-muted-foreground border-border/50';
                                        }
                                      }

                                      return (
                                        <button
                                          key={optIdx}
                                          type="button"
                                          disabled={isAnswered}
                                          onClick={() =>
                                            setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                                          }
                                          className={cn(
                                            'w-full text-right p-3.5 rounded-xl border text-sm transition-all flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default',
                                            optStyle
                                          )}
                                        >
                                          <span>{opt}</span>
                                          {isAnswered && isCorrectOpt && (
                                            <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                                          )}
                                          {isAnswered && isSelected && !isCorrectOpt && (
                                            <X className="w-4 h-4 text-destructive shrink-0" />
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>

                                  {isAnswered && (
                                    <div className="p-3.5 bg-primary/10 rounded-xl border border-primary/20 space-y-1">
                                      <span className="text-xs font-bold text-primary block">التوضيح:</span>
                                      <p className="text-xs md:text-sm text-foreground/90 leading-relaxed">{q.explanation}</p>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      )}
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="notes" className="mt-0 outline-none">
                {user ? (
                  <div className="bento-card rounded-2xl md:rounded-3xl p-6 md:p-8 space-y-6">
                    <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-primary/10 rounded-xl text-primary">
                          <Notebook className="w-5 h-5" />
                        </div>
                        <div>
                          <h2 className="text-xl font-bold text-foreground">ملاحظاتي</h2>
                          <p className="text-xs text-muted-foreground">سجل فوائدك وخواطرك المرتبطة بهذه المحاضرة.</p>
                        </div>
                      </div>
                      <div className="px-3 py-1 rounded-full bg-muted border border-border text-[11px] font-bold text-primary flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>محفوظة بحسابك</span>
                      </div>
                    </div>
                    <LectureNotes lecture={lecture} userId={user.uid} />
                  </div>
                ) : (
                  <div className="bento-card rounded-2xl md:rounded-3xl p-10 text-center space-y-4">
                    <Notebook className="h-12 w-12 text-muted-foreground/40 mx-auto" />
                    <h3 className="text-lg font-bold text-foreground">سجّل الدخول لحفظ ملاحظاتك</h3>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto">
                      قم بتسجيل الدخول لتتمكن من كتابة ومراجعة ملاحظاتك الخاصة على هذه المحاضرة.
                    </p>
                    <Button asChild className="rounded-xl px-6 font-bold">
                      <Link href={`/auth/login?redirect_to=/lectures/${lecture.slug}`}>تسجيل الدخول</Link>
                    </Button>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="comments" className="mt-0 outline-none">
                <div className="bento-card rounded-2xl md:rounded-3xl p-6 md:p-8">
                  <CommentsSection lectureId={lecture.id} />
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </div>

      {isDownloaderOpen && (
        <DownloaderModal
          isOpen={isDownloaderOpen}
          onOpenChange={setIsDownloaderOpen}
          formats={downloadFormats}
          title={lecture.title}
          videoId={videoId}
        />
      )}

      {quoteDialog.open && (
        <QuoteShareDialog
          isOpen={quoteDialog.open}
          onOpenChange={(open) => setQuoteDialog((prev) => ({ ...prev, open }))}
          lecture={lecture}
          initialQuote={quoteDialog.text}
          initialTimestamp={quoteDialog.timestamp}
          paragraphs={transcriptParagraphs}
          currentTime={playerCurrentTime}
        />
      )}
    </>
  );
}
