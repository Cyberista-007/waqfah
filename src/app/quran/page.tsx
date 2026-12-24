
'use client';

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useVirtualizer, useWindowVirtualizer } from '@tanstack/react-virtual';
import { useQuranRadio } from '@/hooks/quran/use-quran-radio';
import { useQuranChat } from '@/hooks/quran/use-quran-chat';
import {
  SURAH_JUZ_MAPPING,
  JUZ_DATA,
  RECITERS,
  TAFSEERS,
  SCRIPTS,
  TOPICS,
  MEMO_PLANS,
  TRANSLATIONS,
  SEMANTIC_TOPICS,
  AMBIENT_SOUNDS,
  PREMIUM_RECITERS_STATIONS,
  MEMORIZATION_STATUS,
  CARD_THEMES,
  CARD_PATTERNS,
  CARD_FRAMES
} from '@/components/quran/quran-constants';
import type { SurahInfo, RadioStation } from '@/components/quran/quran-constants';

// ── Static imports (needed at render time) ──
import { ModalPortal, PlanProgress } from '@/components/quran/quran-modals';
import { VerseCard } from '@/components/quran/verse-card';
import { LOCAL_SCHOLAR_DB, getLocalFallbackExplanation } from '@/components/quran/local-scholar-db';

// ── Dynamic imports (loaded on demand — saves ~180KB initial bundle) ──
const SurahInfoModal    = dynamic(() => import('@/components/quran/quran-modals').then(m => ({ default: m.SurahInfoModal })),    { ssr: false });
const ShareModal        = dynamic(() => import('@/components/quran/quran-modals').then(m => ({ default: m.ShareModal })),        { ssr: false });
const ExamModal         = dynamic(() => import('@/components/quran/quran-modals').then(m => ({ default: m.ExamModal })),         { ssr: false });
const WordAnalysisModal = dynamic(() => import('@/components/quran/quran-modals').then(m => ({ default: m.WordAnalysisModal })), { ssr: false });
const CustomPlanModal   = dynamic(() => import('@/components/quran/quran-modals').then(m => ({ default: m.CustomPlanModal })),   { ssr: false });
const TajweedGuideModal = dynamic(() => import('@/components/quran/quran-modals').then(m => ({ default: m.TajweedGuideModal })), { ssr: false });
const TafseerChatModal  = dynamic(() => import('@/components/quran/quran-modals').then(m => ({ default: m.TafseerChatModal })),  { ssr: false });
const QuickJumpModal    = dynamic(() => import('@/components/quran/quran-modals').then(m => ({ default: m.QuickJumpModal })),    { ssr: false });
const QuranNavDrawer    = dynamic(() => import('@/components/quran/quran-nav-drawer').then(m => ({ default: m.QuranNavDrawer })), { ssr: false });
const LuminousMushaf    = dynamic(() => import('@/components/quran/luminous-mushaf').then(m => ({ default: m.LuminousMushaf })), { ssr: false, loading: () => <div className="flex items-center justify-center h-96"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div> });
const AmbientScreenSaver = dynamic(() => import('@/components/quran/ambient-screensaver').then(m => ({ default: m.AmbientScreenSaver })), { ssr: false });

import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen, Copy, Share2, Check, Search, X,
  Layers, Heart, Star, Bookmark, LayoutGrid, Sparkles,
  Play, Pause, Volume2, Settings2, ArrowLeft, ArrowRight, ArrowUpDown, ArrowUpLeft,
  Maximize2, Minimize2, Languages, History, Info,
  User, ChevronDown, Music, Quote, Download, Image as ImageIcon, ImagePlus,
  Palette, Edit3, Smartphone, Trophy, Target, CheckCircle2, Clock,
  Flame, BookmarkCheck, FileText, AlignRight, ChevronLeft, ChevronRight,
  Loader2, Mic, Eye, EyeOff, ChevronsDown, Map, Minus, Plus, Menu,
  Radio, VolumeX, Trash2, ExternalLink
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useReadingMode } from '@/components/reading-provider';
import { ReadingModeToggle } from '@/components/reading-mode-toggle';
import { useSync } from '@/hooks/useSync';
import { QURAN_DATA, Verse as VerseType } from '@/lib/quran-data';
import { useRadio } from '@/components/radio-provider';

// ── Lazy-load confetti to avoid adding 28KB to initial bundle ──
const fireConfetti = () => import('canvas-confetti').then(m => m.default({ particleCount: 200, spread: 80, origin: { y: 0.6 } }));

// ━━━━━━━━━━━ TYPES & CONSTANTS ━━━━━━━━━━━

// ── Helper ──
const getYoutubeId = (url: string): string | null => {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|live\/)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
};

const formatArabicDate = (dateStr: string) => {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  } catch (e) {
    return dateStr;
  }
};

const formatTime = (secs: number) => {
  if (isNaN(secs) || !isFinite(secs)) return '0:00';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  const sStr = s < 10 ? `0${s}` : s;
  if (h > 0) {
    const mStr = m < 10 ? `0${m}` : m;
    return `${h}:${mStr}:${sStr}`;
  }
  return `${m}:${sStr}`;
};

// ━━━━━━━━━━━ MAIN PAGE ━━━━━━━━━━━

export default function QuranPage() {
  const { isReadingMode, fontSize } = useReadingMode();
  const { state, updateState } = useSync();
  const [view, setView] = useState<'full' | 'plan' | 'luminous' | 'radio'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const queryView = params.get('view');
      if (queryView === 'radio') return 'radio';
      if (queryView === 'plan') return 'plan';
      if (queryView === 'luminous') return 'luminous';
      if (queryView === 'full') return 'full';
    }
    return 'full';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const queryView = params.get('view');
      if (queryView === 'radio') setView('radio');
      else if (queryView === 'plan') setView('plan');
      else if (queryView === 'luminous') setView('luminous');
      else if (queryView === 'full') setView('full');
    }
  }, []);

  // ── Quran Radio Hook Integration ──
  const {
    currentStation: currentRadioStation,
    isPlayingRadio,
    isRadioBuffering,
    radioVolume,
    setRadioVolume,
    handlePlayRadio,
    handleToggleRadio,
    stopRadio,
    activeYoutubeId,
    radioSearchQuery,
    setRadioSearchQuery,
    favoriteRadioIds,
    setFavoriteRadioIds,
    radioStations,
    isLoadingRadios,
    customRadioStations,
    setCustomRadioStations,
    isAddCustomRadioOpen,
    setIsAddCustomRadioOpen,
    customRadioName,
    setCustomRadioName,
    customRadioUrl,
    setCustomRadioUrl,
    customRadioIcon,
    setCustomRadioIcon,
    isAmbientScreenSaver,
    setIsAmbientScreenSaver,
    radioQuality,
    setRadioQuality,
    radioHistory,
    isShareCopied,
    setIsShareCopied,
    radioCategory,
    setRadioCategory,
    importedRadioStations,
    visualizerStyle,
    setVisualizerStyle,
    alarmTime,
    setAlarmTime,
    isAlarmEnabled,
    setIsAlarmEnabled,
    alarmStationId,
    setAlarmStationId,
    isRecording,
    recordingDuration,
    listeningMinutes,
    canvasRef,
    radioAudioRef,
    analyserNodeRef,
    currentTime,
    duration,
    seekTo,
    toggleFavoriteRadio,
    startRecording,
    stopRecording,
    handleAddCustomRadio
  } = useQuranRadio();

  const [activeCollection, setActiveCollection] = useState(QURAN_DATA[0].id);
  const [activeTopic, setActiveTopic] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [surahs, setSurahs] = useState<SurahInfo[]>([]);
  const [selectedSurah, setSelectedSurah] = useState<number | null>(null);
  const [surahContent, setSurahContent] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentAudio, setCurrentAudio] = useState<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedReciter, setSelectedReciter] = useState(RECITERS[0]);
  const [selectedTafseer, setSelectedTafseer] = useState(TAFSEERS[0]);
  const [selectedScript, setSelectedScript] = useState(SCRIPTS[0]);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isAutoPlay, setIsAutoPlay] = useState(true);
  const [playMode, setPlayMode] = useState<'ayah' | 'surah' | 'single'>('surah');
  const [isLoop, setIsLoop] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSurahInfo, setActiveSurahInfo] = useState<SurahInfo | null>(null);
  const [dailyVerse, setDailyVerse] = useState<any>(null);
  const [sharingVerse, setSharingVerse] = useState<any>(null);
  const [isExamOpen, setIsExamOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'ayah' | 'page'>('ayah');
  const [currentPage, setCurrentPage] = useState(1);
  const [recentSurahs, setRecentSurahs] = useState<number[]>([]);
  const [activeWordAnalysis, setActiveWordAnalysis] = useState<{ verse: any, wordIndex: number, wordData?: any, loading?: boolean, error?: boolean } | null>(null);
  const [mushafError, setMushafError] = useState(false);
  const [pageViewLayout, setPageViewLayout] = useState<'single' | 'double'>('double');
  const [showSidePanel, setShowSidePanel] = useState<boolean>(false);
  const [showPageReciterMenu, setShowPageReciterMenu] = useState<boolean>(false);
  const [navDrawerOpen, setNavDrawerOpen] = useState<boolean>(false);
  type NavTab = 'surahs' | 'juz' | 'bookmarks';
  const [navDrawerTab, setNavDrawerTab] = useState<NavTab>('surahs');

  // Audio repetition and looping states
  const [verseRepetition, setVerseRepetition] = useState<number>(1);
  const [verseRepetitionCount, setVerseRepetitionCount] = useState<number>(0);
  const [rangeLoopActive, setRangeLoopActive] = useState<boolean>(false);
  const [rangeStartVerse, setRangeStartVerse] = useState<any>(null);
  const [rangeEndVerse, setRangeEndVerse] = useState<any>(null);
  const [rangeLoopCount, setRangeLoopCount] = useState<number>(0);
  const [maxRangeLoop, setMaxRangeLoop] = useState<number>(1);

  // AI Speech Recitation Check states
  const [isTestingRecitation, setIsTestingRecitation] = useState<boolean>(false);
  const [testVerse, setTestVerse] = useState<any>(null);
  const [isListeningRecitation, setIsListeningRecitation] = useState<boolean>(false);
  const [testWordsResult, setTestWordsResult] = useState<any[] | null>(null);
  const [testMatchPercentage, setTestMatchPercentage] = useState<number>(0);

  // Dual-page image sources and loading states
  const [rightImgSrc, setRightImgSrc] = useState<string>('');
  const [isRightImageLoading, setIsRightImageLoading] = useState<boolean>(true);
  const [leftImgSrc, setLeftImgSrc] = useState<string>('');
  const [isLeftImageLoading, setIsLeftImageLoading] = useState<boolean>(true);
  const [rightImgError, setRightImgError] = useState<boolean>(false);
  const [leftImgError, setLeftImgError] = useState<boolean>(false);
  const [globalResults, setGlobalResults] = useState<any[]>([]);
  const [tafseerResults, setTafseerResults] = useState<any[]>([]);
  const [isSearchingGlobal, setIsSearchingGlobal] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);

  // ── Phase 2: New Smart Features States ──
  const [isHideRevealMode, setIsHideRevealMode] = useState<boolean>(false);
  const [quranHideMode, setQuranHideMode] = useState<'show' | 'hideFirst' | 'hideSecond' | 'hideAll'>('hideAll');
  const [isAutoScrollActive, setIsAutoScrollActive] = useState<boolean>(false);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState<number>(3);
  const [pauseSecondsBetweenAyahs, setPauseSecondsBetweenAyahs] = useState<number>(0);
  const autoScrollRef = useRef<number | null>(null);
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceRecognitionRef = useRef<any>(null);
  const [searchFilter, setSearchFilter] = useState<'all' | 'surahs' | 'verses' | 'tafseer'>('all');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // ── ① Debounced Search (reduces re-renders on every keystroke) ──
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(searchQuery);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => setDebouncedSearchQuery(value), 300);
  }, [setSearchQuery]);

  // ── ② Virtual Scrolling container refs ──
  const surahsListRef = useRef<HTMLDivElement>(null);
  const versesListRef = useRef<HTMLDivElement>(null);
  const [versesScrollMargin, setVersesScrollMargin] = useState(0);

  useEffect(() => {
    const measure = () => {
      setVersesScrollMargin(versesListRef.current?.offsetTop ?? 0);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [surahContent.length]);

  const versesVirtualizer = useWindowVirtualizer({
    count: surahContent.length,
    estimateSize: () => 350,
    overscan: 6,
    scrollMargin: versesScrollMargin,
  });

  // Synchronize Radio & Quran Recitation: pause verse player when radio plays
  useEffect(() => {
    if (isPlayingRadio) {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
    }
  }, [isPlayingRadio]);

  // YouTube Channel Import States
  const [customImportMode, setCustomImportMode] = useState<'single' | 'youtube_channel'>('single');
  const [channelImportUrl, setChannelImportUrl] = useState('');
  const [isImportingChannel, setIsImportingChannel] = useState(false);
  const [importedChannels, setImportedChannels] = useState<{ id: string; name: string; description: string; imageUrl: string; videoCount: number }[]>([]);
  const [selectedImportedChannelId, setSelectedImportedChannelId] = useState<string | null>(null);
  const [episodeSearchQuery, setEpisodeSearchQuery] = useState('');
  const [episodeSortOrder, setEpisodeSortOrder] = useState<'desc' | 'asc'>('desc');
  const [listenedEpisodeIds, setListenedEpisodeIds] = useState<string[]>([]);
  const [selectedEpisodeIds, setSelectedEpisodeIds] = useState<string[]>([]);

  // Load imported channels & listened episode statuses
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('quran_imported_channels');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          setImportedChannels(parsed);
          if (parsed.length > 0) {
            setSelectedImportedChannelId(parsed[0].id);
          }
        } catch (e) {}
      }
      const savedListened = localStorage.getItem('quran_listened_episodes');
      if (savedListened) {
        try {
          setListenedEpisodeIds(JSON.parse(savedListened));
        } catch (e) {}
      }
    }
  }, []);

  // Migrate old imported stations without channelId
  useEffect(() => {
    if (customRadioStations.length === 0) return;

    let modified = false;
    const migratedStations = customRadioStations.map(station => {
      if (station.id.startsWith('custom_yt_') && !station.channelId && station.subtitle) {
        const generatedChannelId = `migrated_${encodeURIComponent(station.subtitle).replace(/%/g, '_')}`;
        modified = true;
        return {
          ...station,
          channelId: generatedChannelId
        };
      }
      return station;
    });

    if (modified) {
      const channelsMap: Record<string, { id: string; name: string; description: string; imageUrl: string; videoCount: number }> = {};
      
      importedChannels.forEach(c => {
        channelsMap[c.id] = c;
      });

      migratedStations.forEach(station => {
        if (station.id.startsWith('custom_yt_') && station.channelId) {
          if (!channelsMap[station.channelId]) {
            channelsMap[station.channelId] = {
              id: station.channelId,
              name: station.subtitle || 'قناة مستوردة',
              description: 'قناة تم استيرادها تلقائياً',
              imageUrl: typeof station.icon === 'string' && station.icon.startsWith('http') ? station.icon : '📻',
              videoCount: 0
            };
          }
          channelsMap[station.channelId].videoCount += 1;
        }
      });

      const nextChannels = Object.values(channelsMap);
      
      setCustomRadioStations(migratedStations);
      localStorage.setItem('quran_custom_radios', JSON.stringify(migratedStations));

      setImportedChannels(nextChannels);
      localStorage.setItem('quran_imported_channels', JSON.stringify(nextChannels));
      
      if (nextChannels.length > 0 && !selectedImportedChannelId) {
        setSelectedImportedChannelId(nextChannels[0].id);
      }
    }
  }, [customRadioStations, importedChannels, selectedImportedChannelId, setCustomRadioStations]);

  // Clear selections when switching channel
  useEffect(() => {
    setSelectedEpisodeIds([]);
  }, [selectedImportedChannelId]);

  // Memoized episodes per selected channel
  const channelEpisodes = useMemo(() => {
    if (!selectedImportedChannelId) return [];
    if (selectedImportedChannelId === 'independent_custom') {
      return customRadioStations.filter(s => !s.channelId);
    }
    return customRadioStations.filter(s => s.channelId === selectedImportedChannelId);
  }, [customRadioStations, selectedImportedChannelId]);

  // Filtered & Sorted episodes list
  const filteredChannelEpisodes = useMemo(() => {
    let result = [...channelEpisodes];
    if (episodeSearchQuery.trim()) {
      const query = episodeSearchQuery.toLowerCase();
      result = result.filter(station => station.name.toLowerCase().includes(query));
    }
    result.sort((a, b) => {
      const dateA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const dateB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return episodeSortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });
    return result;
  }, [channelEpisodes, episodeSearchQuery, episodeSortOrder]);

  // Most listened channel/podcast calculation
  const mostListenedChannel = useMemo(() => {
    if (listenedEpisodeIds.length === 0) return 'لا يوجد بيانات بعد';
    
    const counts: Record<string, number> = {};
    const channelNames: Record<string, string> = {
      'independent_custom': 'إذاعات أخرى'
    };
    
    importedChannels.forEach(c => {
      channelNames[c.id] = c.name;
    });

    listenedEpisodeIds.forEach(id => {
      const station = customRadioStations.find(s => s.id === id);
      if (station) {
        const cId = station.channelId || 'independent_custom';
        counts[cId] = (counts[cId] || 0) + 1;
      }
    });

    let maxCount = 0;
    let maxChannelId = '';
    Object.entries(counts).forEach(([cId, count]) => {
      if (count > maxCount) {
        maxCount = count;
        maxChannelId = cId;
      }
    });

    if (maxCount === 0) return 'لا يوجد بيانات بعد';
    return channelNames[maxChannelId] || 'قناة مخصصة';
  }, [listenedEpisodeIds, customRadioStations, importedChannels]);

  // ── Phase 3: Brand New Optimized & Developed Features States ──
  const [mushafType, setMushafType] = useState<'image' | 'digital'>('image');
  const [selectedTranslation, setSelectedTranslation] = useState(TRANSLATIONS[0]);
  const [activeAmbient, setActiveAmbient] = useState<string | null>(null);
  const [ambientVolume, setAmbientVolume] = useState<number>(0.3);
  const [isCustomPlanModalOpen, setIsCustomPlanModalOpen] = useState<boolean>(false);
  const [isTajweedGuideOpen, setIsTajweedGuideOpen] = useState<boolean>(false);
  const [customPagesInput, setCustomPagesInput] = useState<number>(2);
  const [customDurationInput, setCustomDurationInput] = useState<number>(6);
  const [customPlanType, setCustomPlanType] = useState<'pages' | 'duration'>('pages');
  const ambientAudioRef = useRef<HTMLAudioElement | null>(null);

  // ── Phase 4: Comparison & AI Chat Hook Integration ──
  const {
    isComparisonMode,
    setIsComparisonMode,
    selectedSecondaryTafseer,
    setSelectedSecondaryTafseer,
    selectedSecondaryTranslation,
    setSelectedSecondaryTranslation,
    activeChatVerse,
    setActiveChatVerse,
    chatMessages,
    setChatMessages,
    chatInput,
    setChatInput,
    isChatLoading,
    setIsChatLoading,
    chatConnectionMode,
    setChatConnectionMode,
    handleSendChatMessage,
    startTafseerChat
  } = useQuranChat();

  // ── Phase 5: Dynamic Typography Engine States ──
  const [isTypographyPanelOpen, setIsTypographyPanelOpen] = useState<boolean>(false);
  const [typoFontWeight, setTypoFontWeight] = useState<number>(400);
  const [typoLineHeight, setTypoLineHeight] = useState<number>(2.3);
  const [typoWordSpacing, setTypoWordSpacing] = useState<number>(0);
  const [typoLetterSpacing, setTypoLetterSpacing] = useState<number>(0);
  const [typoFontSize, setTypoFontSize] = useState<number>(32);

  // ── Sleep Timer, Surah Filters & Quick Jump States ──
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState<number>(0);
  const [customTimerMinutes, setCustomTimerMinutes] = useState<string>('');
  const sleepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [surahTypeFilter, setSurahTypeFilter] = useState<'all' | 'Meccan' | 'Medinan'>('all');
  const [surahJuzFilter, setSurahJuzFilter] = useState<number>(0);
  const [quickJumpSurah, setQuickJumpSurah] = useState<number>(1);
  const [quickJumpAyah, setQuickJumpAyah] = useState<string>('');
  const [isQuickJumpOpen, setIsQuickJumpOpen] = useState<boolean>(false);

  // Sync typography to CSS variables
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--quran-weight', String(typoFontWeight));
    root.style.setProperty('--quran-line-height', String(typoLineHeight));
    root.style.setProperty('--quran-word-spacing', `${typoWordSpacing}px`);
    root.style.setProperty('--quran-kashida', `${typoLetterSpacing}em`);
    root.style.setProperty('--quran-font-size', `${typoFontSize}px`);
  }, [typoFontWeight, typoLineHeight, typoWordSpacing, typoLetterSpacing, typoFontSize]);

  // Persistence Effect
  useEffect(() => {
    const savedReciter = localStorage.getItem('quran_reciter');
    const savedTafseer = localStorage.getItem('quran_tafseer');
    const savedTranslation = localStorage.getItem('quran_translation');
    const savedMushafType = localStorage.getItem('quran_mushaf_type');
    const savedScript = localStorage.getItem('quran_script');
    const savedSpeed = localStorage.getItem('quran_speed');
    const savedHistory = localStorage.getItem('quran_search_history');
    const savedPlayMode = localStorage.getItem('quran_play_mode');

    if (savedReciter) setSelectedReciter(JSON.parse(savedReciter));
    if (savedTafseer) setSelectedTafseer(JSON.parse(savedTafseer));
    if (savedTranslation) setSelectedTranslation(JSON.parse(savedTranslation));
    if (savedMushafType) setMushafType(savedMushafType as any);
    if (savedScript) setSelectedScript(JSON.parse(savedScript));
    if (savedSpeed) setPlaybackSpeed(parseFloat(savedSpeed));
    if (savedHistory) setSearchHistory(JSON.parse(savedHistory));
    if (savedPlayMode) setPlayMode(savedPlayMode as any);
  }, []);

  // Handle tab routing from URL
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab === 'radio') {
        setView('radio');
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('quran_reciter', JSON.stringify(selectedReciter));
    localStorage.setItem('quran_tafseer', JSON.stringify(selectedTafseer));
    localStorage.setItem('quran_translation', JSON.stringify(selectedTranslation));
    localStorage.setItem('quran_mushaf_type', mushafType);
    localStorage.setItem('quran_script', JSON.stringify(selectedScript));
    localStorage.setItem('quran_speed', playbackSpeed.toString());
    localStorage.setItem('quran_play_mode', playMode);
  }, [selectedReciter, selectedTafseer, selectedTranslation, mushafType, selectedScript, playbackSpeed, playMode]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackSpeed;
  }, [playbackSpeed, currentAudio]);

  useEffect(() => {
    const handleScroll = () => {
      const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
      const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const scrolled = (winScroll / height) * 100;
      setScrollProgress(scrolled);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // ── Auto-Scroll (Tahajjud Mode) Effect ──
  useEffect(() => {
    if (isAutoScrollActive) {
      const scrollStep = () => {
        window.scrollBy(0, autoScrollSpeed * 0.4);
        autoScrollRef.current = requestAnimationFrame(scrollStep);
      };
      autoScrollRef.current = requestAnimationFrame(scrollStep);
    } else {
      if (autoScrollRef.current) {
        cancelAnimationFrame(autoScrollRef.current);
        autoScrollRef.current = null;
      }
    }
    return () => {
      if (autoScrollRef.current) {
        cancelAnimationFrame(autoScrollRef.current);
        autoScrollRef.current = null;
      }
    };
  }, [isAutoScrollActive, autoScrollSpeed]);

  // ── Cleanup pause timer on unmount ──
  useEffect(() => {
    return () => {
      if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
    };
  }, []);

  // ── Ambient Sound Control Effect ──
  useEffect(() => {
    if (!ambientAudioRef.current && typeof Audio !== 'undefined') {
      ambientAudioRef.current = new Audio();
      ambientAudioRef.current.loop = true;
    }

    if (activeAmbient) {
      const sound = AMBIENT_SOUNDS.find(s => s.id === activeAmbient);
      if (sound && ambientAudioRef.current) {
        ambientAudioRef.current.src = sound.url;
        ambientAudioRef.current.volume = ambientVolume;
        ambientAudioRef.current.play().catch(e => console.warn("Failed to play ambient sound:", e));
      }
    } else {
      if (ambientAudioRef.current) {
        ambientAudioRef.current.pause();
      }
    }
  }, [activeAmbient, ambientVolume]);

  useEffect(() => {
    if (ambientAudioRef.current) {
      ambientAudioRef.current.volume = ambientVolume;
    }
  }, [ambientVolume]);

  useEffect(() => {
    return () => {
      if (ambientAudioRef.current) {
        ambientAudioRef.current.pause();
        ambientAudioRef.current = null;
      }
    };
  }, []);

  

  

  // ── Sleep Timer Logic ──
  const startSleepTimer = useCallback((minutes: number) => {
    if (sleepTimerRef.current) clearInterval(sleepTimerRef.current);
    setSleepTimerMinutes(minutes);
    setSleepTimerRemaining(minutes * 60);
    sleepTimerRef.current = setInterval(() => {
      setSleepTimerRemaining(prev => {
        if (prev <= 1) {
          // Time's up - stop all audio
          stopRadio();
          if (audioRef.current) {
            audioRef.current.pause();
            setIsPlaying(false);
          }

          clearInterval(sleepTimerRef.current!);
          sleepTimerRef.current = null;
          setSleepTimerMinutes(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [stopRadio, setIsPlaying]);

  const cancelSleepTimer = useCallback(() => {
    if (sleepTimerRef.current) clearInterval(sleepTimerRef.current);
    sleepTimerRef.current = null;
    setSleepTimerMinutes(null);
    setSleepTimerRemaining(0);
  }, []);

  useEffect(() => {
    return () => { if (sleepTimerRef.current) clearInterval(sleepTimerRef.current); };
  }, []);

  

  useEffect(() => {
    const cachedSurahs = typeof window !== 'undefined' ? sessionStorage.getItem('quran_surahs_list') : null;
    if (cachedSurahs) {
      setSurahs(JSON.parse(cachedSurahs));
    } else {
      fetch('https://api.alquran.cloud/v1/surah')
        .then(res => res.json())
        .then(data => {
          setSurahs(data.data);
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('quran_surahs_list', JSON.stringify(data.data));
          }
        })
        .catch(console.error);
    }
    const recents = JSON.parse(localStorage.getItem('quran_recents') || '[]');
    setRecentSurahs(recents);
    const randomAyah = Math.floor(Math.random() * 6236) + 1;
    fetch(`https://api.alquran.cloud/v1/ayah/${randomAyah}/editions/${selectedScript.edition},ar.jalalayn`).then(res => res.json()).then(data => {
      const scriptData = data.data[0]; const jalalayn = data.data[1];
      setDailyVerse({ id: scriptData.number, arabic: scriptData.text, tafseer: jalalayn.text, surah: scriptData.surah.name, ayahNumber: scriptData.numberInSurah });
    });
  }, [selectedScript]);


  const loadSurah = useCallback(async (num: number) => {
    setIsLoading(true); setSelectedSurah(num);
    setRecentSurahs(prev => {
      const newRecents = [num, ...prev.filter(n => n !== num)].slice(0, 4);
      localStorage.setItem('quran_recents', JSON.stringify(newRecents));
      return newRecents;
    });

    const cacheKey = `surah_${num}_${selectedScript.edition}_${selectedTafseer.id}_${selectedTranslation.id}_${selectedSecondaryTafseer.id}_${selectedSecondaryTranslation.id}`;
    if (typeof window !== 'undefined' && (window as any).__surahCache && (window as any).__surahCache[cacheKey]) {
      const cached = (window as any).__surahCache[cacheKey];
      setSurahContent(cached);
      if (cached.length > 0) {
        setCurrentPage(cached[0].page_number);
      }
      setIsLoading(false);
      return;
    }

    try {
      const [scriptData, tafseer, translationData, secTafseerData, secTranslationData] = await Promise.all([
        fetch(`https://api.alquran.cloud/v1/surah/${num}/editions/${selectedScript.edition}`).then(res => res.json()),
        fetch(`https://api.alquran.cloud/v1/surah/${num}/${selectedTafseer.id}`).then(res => res.json()),
        fetch(`https://api.alquran.cloud/v1/surah/${num}/${selectedTranslation.id}`).then(res => res.json()),
        fetch(`https://api.alquran.cloud/v1/surah/${num}/${selectedSecondaryTafseer.id}`).then(res => res.json()),
        fetch(`https://api.alquran.cloud/v1/surah/${num}/${selectedSecondaryTranslation.id}`).then(res => res.json())
      ]);
      const combined = scriptData.data[0].ayahs.map((ayah: any, i: number) => ({
        id: ayah.number,
        surah: scriptData.data[0].name,
        surahNumber: num,
        ayahNumber: ayah.numberInSurah,
        arabic: ayah.text,
        tafseer: tafseer.data.ayahs[i].text,
        translation: translationData?.data?.ayahs?.[i]?.text || '',
        secondaryTafseer: secTafseerData?.data?.ayahs?.[i]?.text || '',
        secondaryTranslation: secTranslationData?.data?.ayahs?.[i]?.text || '',
        sajdah: ayah.sajdah,
        page_number: ayah.page || 1,
        juz_number: ayah.juz || 1
      }));

      // Clean Bismillah from first verse if surah is not Fatiha (1) or Tawbah (9)
      if (num !== 1 && num !== 9 && combined.length > 0) {
        // Very aggressive regex to handle almost all Bismillah variations across different APIs/Scripts
        const bismillahPattern = /^بِسْمِ[\s\S]*?الرَّحِيْمِ\s*|^بِسْمِ[\s\S]*?الرَّحِيمِ\s*/;
        combined[0].arabic = combined[0].arabic.replace(bismillahPattern, "").trim();
      }

      if (typeof window !== 'undefined') {
        if (!(window as any).__surahCache) (window as any).__surahCache = {};
        (window as any).__surahCache[cacheKey] = combined;
      }

      setSurahContent(combined);
      // Immediately set current page to the first page of this surah
      if (combined.length > 0) {
        setCurrentPage(combined[0].page_number);
      }
    } catch (e) { console.error(e); } finally { setIsLoading(false); }
  }, [selectedTafseer, selectedScript, selectedTranslation, selectedSecondaryTafseer, selectedSecondaryTranslation]);

  // Effect to reload surah when tafseer, translation or script changes
  useEffect(() => {
    if (selectedSurah) loadSurah(selectedSurah);
  }, [selectedTafseer, selectedScript, selectedTranslation, selectedSecondaryTafseer, selectedSecondaryTranslation, loadSurah, selectedSurah]);

  const rightPage = useMemo(() => {
    return pageViewLayout === 'double' ? (currentPage % 2 === 0 ? currentPage - 1 : currentPage) : currentPage;
  }, [currentPage, pageViewLayout]);

  const leftPage = useMemo(() => {
    return rightPage + 1;
  }, [rightPage]);

  // Load right page image
  useEffect(() => {
    setRightImgError(false);
    setIsRightImageLoading(true);
    setRightImgSrc(`https://quran.islam-db.com/public/data/pages/quranpages_1920/images/page${String(rightPage).padStart(3, '0')}.png`);
  }, [rightPage]);

  // Load left page image
  useEffect(() => {
    setLeftImgError(false);
    setIsLeftImageLoading(true);
    setLeftImgSrc(`https://quran.islam-db.com/public/data/pages/quranpages_1920/images/page${String(leftPage).padStart(3, '0')}.png`);
  }, [leftPage]);

  // Fallback handlers
  const handleRightImageError = useCallback(() => {
    if (rightImgSrc.includes('quranpages_1920')) {
      setRightImgSrc(`https://quran.islam-db.com/public/data/pages/quranpages_1024/images/page${String(rightPage).padStart(3, '0')}.png`);
    } else {
      setRightImgError(true);
    }
  }, [rightImgSrc, rightPage]);

  const handleLeftImageError = useCallback(() => {
    if (leftImgSrc.includes('quranpages_1920')) {
      setLeftImgSrc(`https://quran.islam-db.com/public/data/pages/quranpages_1024/images/page${String(leftPage).padStart(3, '0')}.png`);
    } else {
      setLeftImgError(true);
    }
  }, [leftImgSrc, leftPage]);

  // If right image fails, or both fail, we fallback to text
  useEffect(() => {
    if (pageViewLayout === 'double') {
      if (rightImgError && leftImgError) {
        setMushafError(true);
      } else {
        setMushafError(false);
      }
    } else {
      if (rightImgError) {
        setMushafError(true);
      } else {
        setMushafError(false);
      }
    }
  }, [rightImgError, leftImgError, pageViewLayout]);

  const normalizeArabic = (text: string) => {
    if (!text) return '';
    return text
      .replace(/[\u064B-\u065F\u06D6-\u06ED]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .trim();
  };

  const highlightMatch = (text: string, query: string) => {
    if (!query || !text) return text;
    const normalizedQuery = normalizeArabic(query.toLowerCase());
    const words = text.split(' ');

    return words.map((word, i) => {
      const normalizedWord = normalizeArabic(word.toLowerCase());
      if (normalizedWord.includes(normalizedQuery)) {
        return (
          <span key={i} className="text-primary drop-shadow-glow-primary font-black">
            {word}{' '}
          </span>
        );
      }
      return word + ' ';
    });
  };

  const filteredSurahs = useMemo(() => {
    let result = surahs;
    // ③ Use debouncedSearchQuery so filtering only runs 300ms after user stops typing
    const query = normalizeArabic(debouncedSearchQuery.toLowerCase());
    if (query) {
      result = result.filter(s =>
        normalizeArabic(s.name).includes(query) ||
        s.englishName.toLowerCase().includes(query) ||
        s.number.toString() === query
      );
    }

    if (surahTypeFilter !== 'all') {
      result = result.filter(s => s.revelationType === surahTypeFilter);
    }

    if (surahJuzFilter > 0) {
      result = result.filter(s => SURAH_JUZ_MAPPING[s.number] === surahJuzFilter);
    }

    return result;
  }, [surahs, debouncedSearchQuery, surahTypeFilter, surahJuzFilter]);

  const semanticResults = useMemo(() => {
    const query = normalizeArabic(searchQuery.trim().toLowerCase());
    if (!query || query.length < 2) return [];

    const foundTopic = SEMANTIC_TOPICS.find(topic =>
      topic.keywords.some(keyword => query.includes(normalizeArabic(keyword)) || normalizeArabic(keyword).includes(query))
    );

    if (!foundTopic) return [];

    return foundTopic.ayahs.map((a, index) => {
      const surahObj = surahs.find(s => s.number === a.surah);
      const surahName = surahObj ? surahObj.name : 'سورة مجهولة';
      return {
        id: a.surah * 1000 + a.ayah,
        surah: surahName,
        surahNumber: a.surah,
        ayahNumber: a.ayah.toString(),
        arabic: a.text,
        tafseer: `مطابقة دلالية لموضوع: ${foundTopic.title}`,
        type: 'verse',
        isSemantic: true,
        semanticTitle: foundTopic.title
      };
    });
  }, [searchQuery, surahs]);

  const searchResults = useMemo(() => {
    const query = normalizeArabic(searchQuery.trim());
    if (!query || query.length < 2) return [];

    const results: any[] = [];

    // 0. Prepend Semantic Results
    semanticResults.forEach(v => {
      results.push({
        ...v,
        accentColor: 'text-emerald-400',
        border: 'border-emerald-500/20'
      });
    });

    // 1. Search in global results first (most accurate for broad search)
    globalResults.forEach(v => {
      if (!results.some(r => r.surahNumber === v.surahNumber && r.ayahNumber.toString() === v.ayahNumber.toString())) {
        results.push({
          ...v,
          type: 'verse',
          accentColor: 'text-primary',
          border: 'border-primary/20',
          isGlobal: true
        });
      }
    });

    // 2. Search in selected collections
    if (results.length < 10) {
      QURAN_DATA.forEach(col => {
        col.verses.forEach(v => {
          if (normalizeArabic(v.arabic).includes(query) || normalizeArabic(v.tafseer).includes(query)) {
            if (!results.some(r => r.surahNumber === v.surahNumber && r.ayahNumber.toString() === v.ayahNumber.toString())) {
              results.push({ ...v, type: 'verse', accentColor: col.color, border: col.border });
            }
          }
        });
      });
    }

    // 3. Search in currently loaded surah content
    if (surahContent.length > 0 && results.length < 15) {
      surahContent.forEach(v => {
        if (normalizeArabic(v.arabic).includes(query) || normalizeArabic(v.tafseer).includes(query)) {
          if (!results.some(r => r.surahNumber === v.surahNumber && r.ayahNumber.toString() === v.ayahNumber.toString())) {
            results.push({ ...v, type: 'verse', accentColor: 'text-primary', border: 'border-primary/20' });
          }
        }
      });
    }

    return results.slice(0, 30);
  }, [searchQuery, surahContent, globalResults, semanticResults]);

  // Global Search Effect (Debounced)
  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 3) {
      setGlobalResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingGlobal(true);
      try {
        // Save to history if query is significant
        if (query.length > 3) {
          setSearchHistory(prev => {
            const next = [query, ...prev.filter(h => h !== query)].slice(0, 6);
            localStorage.setItem('quran_search_history', JSON.stringify(next));
            return next;
          });
        }

        // Fetch BOTH Quran and Tafseer results for separate tabs
        const [quranRes, tafseerRes] = await Promise.all([
          fetch(`https://api.alquran.cloud/v1/search/${query}/all/quran-simple`),
          fetch(`https://api.alquran.cloud/v1/search/${query}/all/ar.muyassar`)
        ]);

        const [quranData, tafseerData] = await Promise.all([quranRes.json(), tafseerRes.json()]);

        if (quranData.data && quranData.data.matches) {
          setGlobalResults(quranData.data.matches.map((m: any) => ({
            id: m.number,
            surah: m.surah.name,
            surahNumber: m.surah.number,
            ayahNumber: m.numberInSurah,
            arabic: m.text,
            type: 'verse',
            page_number: m.page
          })));
        }

        if (tafseerData.data && tafseerData.data.matches) {
          setTafseerResults(tafseerData.data.matches.map((m: any) => ({
            id: m.number,
            surah: m.surah.name,
            surahNumber: m.surah.number,
            ayahNumber: m.numberInSurah,
            arabic: m.text,
            type: 'tafseer',
            page_number: m.page
          })));
        }
      } catch (e) {
        console.error("Global search failed", e);
      } finally {
        setIsSearchingGlobal(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSearchResultClick = (v: any) => {
    setView('full');
    setViewMode('ayah');
    setSelectedSurah(v.surahNumber);
    loadSurah(v.surahNumber);
    setSearchQuery('');

    let attempts = 0;
    const scrollInterval = setInterval(() => {
      const el = document.getElementById(`verse-${v.id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('ring-4', 'ring-primary/40', 'ring-offset-8');
        setTimeout(() => el.classList.remove('ring-4', 'ring-primary/40', 'ring-offset-8'), 3000);
        clearInterval(scrollInterval);
      }
      if (attempts++ > 15) clearInterval(scrollInterval);
    }, 400);
  };

  const getGlobalVerseNumber = useCallback((surahNum: number, ayahNum: number) => {
    let count = 0;
    for (let i = 1; i < surahNum; i++) {
      const s = surahs.find(item => item.number === i);
      if (s) count += s.numberOfAyahs;
    }
    return count + ayahNum;
  }, [surahs]);

  const handleQuickJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickJumpSurah) return;

    setIsQuickJumpOpen(false);
    setSelectedSurah(quickJumpSurah);
    loadSurah(quickJumpSurah);
    setView('full');
    setViewMode('ayah');

    if (quickJumpAyah) {
      const ayahNum = Number(quickJumpAyah);
      if (!isNaN(ayahNum)) {
        const targetGlobalId = getGlobalVerseNumber(quickJumpSurah, ayahNum);
        let attempts = 0;
        const scrollInterval = setInterval(() => {
          const el = document.getElementById(`verse-${targetGlobalId}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('ring-4', 'ring-primary/40', 'ring-offset-8');
            setTimeout(() => el.classList.remove('ring-4', 'ring-primary/40', 'ring-offset-8'), 3000);
            clearInterval(scrollInterval);
          }
          if (attempts++ > 20) clearInterval(scrollInterval);
        }, 300);
      }
    }
  };

  const toggleBookmark = (verse: any) => {
    const currentBookmarks = state.favorites || [];
    const id = `quran_${verse.id}`;
    if (currentBookmarks.includes(id)) { updateState({ favorites: currentBookmarks.filter(b => b !== id) }); }
    else { updateState({ favorites: [...currentBookmarks, id] }); }
  };

  const updateMemorization = (surahNum: number, status: keyof typeof MEMORIZATION_STATUS) => {
    const currentProg = state.quranMemorization || {};
    updateState({ quranMemorization: { ...currentProg, [surahNum]: status } });
  };

  const memorizedVerses = useMemo(() => {
    const list: any[] = [];
    QURAN_DATA.forEach(col => {
      col.verses.forEach(v => {
        if (state.quranMemorization?.[v.surahNumber] === 'completed') {
          list.push(v);
        }
      });
    });
    return list;
  }, [state.quranMemorization]);

  const pages = useMemo(() => {
    if (!selectedSurah || surahContent.length === 0) return {};
    const grouped: { [key: number]: any[] } = {};
    surahContent.forEach((v: any) => {
      const p = v.page_number || 1;
      if (!grouped[p]) grouped[p] = [];
      grouped[p].push(v);
    });
    return grouped;
  }, [selectedSurah, surahContent]);

  const pageNumbers = useMemo(() => Object.keys(pages).map(Number).sort((a, b) => a - b), [pages]);

  // Touch gesture state and handlers for page flipping
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (touchStart === null || touchEnd === null) return;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > 50;
    const isRightSwipe = distance < -50;

    const currentIndex = pageNumbers.indexOf(currentPage);
    if (currentIndex === -1) return;

    if (isLeftSwipe) {
      // Swiping left (finger moves left) -> previous page in RTL
      if (currentIndex > 0) {
        setCurrentPage(pageNumbers[currentIndex - 1]);
      }
    } else if (isRightSwipe) {
      // Swiping right (finger moves right) -> next page in RTL
      if (currentIndex < pageNumbers.length - 1) {
        setCurrentPage(pageNumbers[currentIndex + 1]);
      }
    }
  }, [touchStart, touchEnd, pageNumbers, currentPage]);

  const memorizationStats = useMemo(() => {
    const prog = state.quranMemorization || {};
    const completed = Object.values(prog).filter(s => s === 'completed' || s === 'reviewed').length;
    return { completed, percentage: Math.round((completed / 114) * 100) };
  }, [state.quranMemorization]);

  const handlePlayVerse = useCallback((verse: any) => {
    if (currentAudio?.id === verse.id) {
      if (isPlaying) { audioRef.current?.pause(); setIsPlaying(false); }
      else { audioRef.current?.play(); setIsPlaying(true); }
      return;
    }

    // Stop radio if playing
    if (isPlayingRadio) {
      stopRadio();
    }

    setCurrentAudio(verse);
    setIsPlaying(true);
    if (audioRef.current) {
      audioRef.current.src = `https://cdn.islamic.network/quran/audio/128/${selectedReciter.id}/${verse.id}.mp3`;
      audioRef.current.playbackRate = playbackSpeed;
      audioRef.current.play();
    }
  }, [selectedReciter, isPlaying, currentAudio, playbackSpeed, isPlayingRadio, stopRadio]);




  const cleanArabicText = useCallback((text: string) => {
    if (!text) return '';
    return text
      .replace(/[\u064B-\u065F\u06D6-\u06ED\u0670\u0671\u06E5\u06E6]/g, "") // remove tashkeel & quran stop signs
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/[\.\,\?\!\-\،\؛\؟]/g, "") // remove punctuation
      .replace(/\s+/g, " ")
      .trim();
  }, []);

  const compareRecitation = useCallback((spokenText: string, originalText: string) => {
    const origWords = originalText.split(/\s+/);
    const spokenWords = spokenText.split(/\s+/);

    const results = [];
    let sp = 0;
    let correctCount = 0;

    for (let i = 0; i < origWords.length; i++) {
      const origWord = origWords[i];
      const normOrig = cleanArabicText(origWord);

      let matched = false;
      // lookahead window of 4 words in spoken text
      for (let offset = 0; offset < 4; offset++) {
        const checkIndex = sp + offset;
        if (checkIndex < spokenWords.length) {
          const normSpoken = cleanArabicText(spokenWords[checkIndex]);
          if (normOrig === normSpoken || normOrig.includes(normSpoken) || normSpoken.includes(normOrig)) {
            matched = true;
            sp = checkIndex + 1;
            break;
          }
        }
      }

      if (matched) {
        results.push({ word: origWord, status: 'correct' });
        correctCount++;
      } else {
        results.push({ word: origWord, status: 'incorrect' });
      }
    }

    const percentage = origWords.length > 0 ? Math.round((correctCount / origWords.length) * 100) : 0;
    return { results, percentage };
  }, [cleanArabicText]);

  const startListeningRecitation = useCallback((verse: any) => {
    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      alert('متصفحك لا يدعم التحليل الصوتي المتقدم. يُرجى استخدام متصفح Chrome أو Edge.');
      return;
    }

    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
    }

    setTestVerse(verse);
    setIsTestingRecitation(true);
    setIsListeningRecitation(true);
    setTestWordsResult(null);
    setTestMatchPercentage(0);

    const recognition = new SpeechRecognitionAPI();
    voiceRecognitionRef.current = recognition;
    recognition.lang = 'ar-SA';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (e: any) => {
      let currentTranscript = '';
      for (let i = 0; i < e.results.length; ++i) {
        currentTranscript += e.results[i][0].transcript + ' ';
      }

      if (currentTranscript.trim()) {
        const { results, percentage } = compareRecitation(currentTranscript, verse.arabic);
        setTestWordsResult(results);
        setTestMatchPercentage(percentage);
      }
    };

    recognition.onend = () => setIsListeningRecitation(false);
    recognition.start();
  }, [compareRecitation, isPlaying]);

  const stopListeningRecitation = useCallback(() => {
    if (voiceRecognitionRef.current) {
      voiceRecognitionRef.current.stop();
      voiceRecognitionRef.current = null;
    }
    setIsListeningRecitation(false);
  }, []);

  const handleAudioEnded = useCallback(() => {
    // 1. Verse Repetition
    if (verseRepetition > 1 && verseRepetitionCount < verseRepetition - 1) {
      setVerseRepetitionCount(prev => prev + 1);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play();
      }
      return;
    } else {
      setVerseRepetitionCount(0);
    }

    // 2. Loop Verse (Legacy loop toggle)
    if (isLoop) {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play();
      }
      return;
    }

    // 3. Range Loop Active
    if (rangeLoopActive && rangeStartVerse && rangeEndVerse) {
      if (currentAudio?.id === rangeEndVerse.id) {
        if (rangeLoopCount + 1 < maxRangeLoop) {
          setRangeLoopCount(prev => prev + 1);
          handlePlayVerse(rangeStartVerse);
        } else {
          setIsPlaying(false);
          setRangeLoopCount(0);
        }
        return;
      } else {
        const idx = surahContent.findIndex(v => v.id === currentAudio?.id);
        if (idx !== -1 && idx < surahContent.length - 1) {
          const nextVerse = surahContent[idx + 1];
          if (nextVerse.id <= rangeEndVerse.id) {
            handlePlayVerse(nextVerse);
            return;
          }
        }
        setIsPlaying(false);
        return;
      }
    }

    // 4. Normal Autoplay
    if (playMode === 'single') {
      setIsPlaying(false);
      return;
    }

    let nextVerse = null;
    if (playMode === 'surah') {
      const idx = surahContent.findIndex(v => v.id === currentAudio?.id);
      if (idx !== -1 && idx < surahContent.length - 1) {
        nextVerse = surahContent[idx + 1];
        if (viewMode === 'page' && nextVerse.page && nextVerse.page !== currentPage) {
          setCurrentPage(nextVerse.page);
        }
      }
    } else {
      if (viewMode === 'ayah') {
        const idx = surahContent.findIndex(v => v.id === currentAudio?.id);
        if (idx !== -1 && idx < surahContent.length - 1) nextVerse = surahContent[idx + 1];
      } else {
        const currentPageVerses = pages[currentPage] || [];
        const idx = currentPageVerses.findIndex(v => v.id === currentAudio?.id);
        if (idx !== -1 && idx < currentPageVerses.length - 1) {
          nextVerse = currentPageVerses[idx + 1];
        } else {
          const pageIndex = pageNumbers.indexOf(currentPage);
          if (pageIndex !== -1 && pageIndex < pageNumbers.length - 1) {
            const nextPage = pageNumbers[pageIndex + 1];
            setCurrentPage(nextPage);
            const nextPageVerses = pages[nextPage] || [];
            if (nextPageVerses.length > 0) {
              nextVerse = nextPageVerses[0];
            }
          }
        }
      }
    }

    if (nextVerse) {
      if (pauseSecondsBetweenAyahs > 0) {
        // Clear any previous pause timer
        if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = setTimeout(() => {
          handlePlayVerse(nextVerse);
        }, pauseSecondsBetweenAyahs * 1000);
      } else {
        handlePlayVerse(nextVerse);
      }
    } else {
      setIsPlaying(false);
    }
  }, [
    verseRepetition,
    verseRepetitionCount,
    isLoop,
    rangeLoopActive,
    rangeStartVerse,
    rangeEndVerse,
    rangeLoopCount,
    maxRangeLoop,
    playMode,
    viewMode,
    surahContent,
    pages,
    currentPage,
    pageNumbers,
    currentAudio,
    handlePlayVerse,
    pauseSecondsBetweenAyahs
  ]);



  const activatePlan = (planId: string) => {
    if (planId === 'custom') {
      setIsCustomPlanModalOpen(true);
      return;
    }
    updateState({
      activeMemoPlan: {
        planId,
        startDate: new Date().toISOString(),
        dailyReminderTime: '08:00'
      }
    });
    // Request notification permission
    if (typeof window !== "undefined" && "Notification" in window) {
      Notification.requestPermission();
    }
  };

  const handleExamComplete = (points: number) => {
    updateState({ points: (state.points || 0) + points });
  };

  
  
  const saveCustomPlan = () => {
    let pagesPerDay = customPagesInput;
    let months = 0;
    if (customPlanType === 'duration') {
      months = customDurationInput;
      pagesPerDay = Math.round((604 / (months * 30)) * 10) / 10;
    }
    updateState({
      activeMemoPlan: {
        planId: 'custom',
        startDate: new Date().toISOString(),
        dailyReminderTime: '08:00',
        customPagesPerDay: pagesPerDay,
        customMonths: months
      }
    });
    setIsCustomPlanModalOpen(false);
  };

  const getDailyWord = useCallback(() => {
    if (!state.activeMemoPlan) return null;
    const plan = MEMO_PLANS.find(p => p.id === state.activeMemoPlan?.planId);
    if (!plan) return { page: 1, surah: 'البقرة' };

    let pagesPerDay = plan.pagesPerDay;
    if (plan.id === 'custom') {
      pagesPerDay = state.activeMemoPlan.customPagesPerDay || 1.0;
    }

    const start = new Date(state.activeMemoPlan.startDate);
    const today = new Date();
    const diffDays = Math.floor((today.getTime() - start.getTime()) / (1000 * 3600 * 24));

    const targetPage = Math.min(604, Math.floor(diffDays * pagesPerDay) + 1);

    // Simple lookup for surah based on page (could be more precise with a full map)
    let surah = 'البقرة';
    if (targetPage > 582) surah = 'النبأ';
    else if (targetPage > 562) surah = 'الملك';
    else if (targetPage > 526) surah = 'الواقعة';
    else if (targetPage > 499) surah = 'الأحقاف';
    else if (targetPage > 440) surah = 'يس';
    else if (targetPage > 282) surah = 'الإسراء';
    else if (targetPage > 177) surah = 'الأعراف';

    return { page: targetPage, surah };
  }, [state.activeMemoPlan]);

  const dailyWord = useMemo(() => getDailyWord(), [getDailyWord]);

  useEffect(() => {
    if (pageNumbers.length > 0 && !pageNumbers.includes(currentPage)) {
      setCurrentPage(pageNumbers[0]);
    }
  }, [pageNumbers, currentPage]);

  const handleShare = useCallback((verse: any) => {
    setSharingVerse({ ...verse, fontClass: selectedScript.font });
  }, [selectedScript]);

  const streak = useMemo(() => {
    // Simple streak logic (could be more complex with actual dates)
    return memorizationStats.completed > 0 ? (memorizationStats.completed % 7) + 1 : 0;
  }, [memorizationStats]);

  const filteredStations = useMemo(() => {
    let list: RadioStation[] = [];

    if (radioCategory === 'custom') {
      list = customRadioStations;
    } else if (radioCategory === 'premium_reciters') {
      list = PREMIUM_RECITERS_STATIONS;
    } else if (radioCategory === 'imported') {
      list = importedRadioStations;
    } else if (radioCategory === 'favorites') {
      list = [...customRadioStations, ...radioStations, ...PREMIUM_RECITERS_STATIONS, ...importedRadioStations].filter(s => favoriteRadioIds.includes(s.id));
    } else if (radioCategory === 'history') {
      const all = [...customRadioStations, ...radioStations, ...PREMIUM_RECITERS_STATIONS, ...importedRadioStations];
      list = radioHistory
        .map(histId => all.find(s => s.id === histId))
        .filter((s): s is RadioStation => !!s);
    } else if (radioCategory === 'adhkar') {
      list = [...customRadioStations, ...radioStations, ...PREMIUM_RECITERS_STATIONS, ...importedRadioStations].filter(s =>
        s.name.includes('أذكار') || s.name.includes('رقية') || s.name.includes('دعاء') || s.name.includes('حصن')
      );
    } else {
      list = [...customRadioStations, ...radioStations, ...PREMIUM_RECITERS_STATIONS, ...importedRadioStations];
    }

    if (radioSearchQuery.trim()) {
      const q = radioSearchQuery.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u065F]/g, '');
      list = list.filter(s => s.name.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u065F]/g, '').includes(q));
    }

    // Pinned favorites at top if not looking at history or favorites tabs
    if (radioCategory !== 'history' && radioCategory !== 'favorites') {
      return [...list].sort((a, b) => {
        const aFav = favoriteRadioIds.includes(a.id) ? 1 : 0;
        const bFav = favoriteRadioIds.includes(b.id) ? 1 : 0;
        return bFav - aFav;
      });
    }

    return list;
  }, [radioSearchQuery, favoriteRadioIds, radioStations, customRadioStations, radioHistory, radioCategory, importedRadioStations]);

  const handleWordClick = async (verse: any, wordIndex: number) => {
    // verse.surahNumber must be available. If not, we might need a lookup, but it should be available.
    const sNum = verse.surahNumber || QURAN_DATA.find(c => c.verses.some(v => v.id === verse.id))?.verses.find(v => v.id === verse.id)?.surahNumber || 2;

    setActiveWordAnalysis({ verse, wordIndex, loading: true });
    try {
      // language=ar gives Arabic translation, text_uthmani for clean display
      const res = await fetch(`https://api.quran.com/api/v4/verses/by_key/${sNum}:${verse.ayahNumber}?language=ar&words=true&word_fields=text_uthmani,translation,transliteration`);
      const data = await res.json();
      const apiWords = data.verse.words;
      // Map frontend clicked word to API word array. API array often includes the end symbol as a word.
      const wordData = apiWords[wordIndex] || apiWords[apiWords.length - 2];

      setActiveWordAnalysis({ verse, wordIndex, wordData, loading: false });
    } catch (e) {
      setActiveWordAnalysis({ verse, wordIndex, error: true, loading: false });
    }
  };

  return (
    <div className="min-h-screen pb-40 bg-background text-foreground">
      <div className="fixed top-0 left-0 w-full h-1 z-[250] pointer-events-none">
        <motion.div className="h-full bg-primary" style={{ width: `${scrollProgress}%` }} />
      </div>

      <audio ref={audioRef} preload="none" onEnded={handleAudioEnded} onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} />

      {/* ── Quran Nav Drawer ── */}
      <QuranNavDrawer
        isOpen={navDrawerOpen}
        activeTab={navDrawerTab}
        onClose={() => setNavDrawerOpen(false)}
        onTabChange={setNavDrawerTab}
        surahs={surahs}
        currentPage={currentPage}
        selectedSurah={selectedSurah}
        onSelectSurah={(n: number) => { loadSurah(n); setView('full'); setViewMode('ayah'); }}
        onSelectJuzPage={(page: number) => { setCurrentPage(page); setView('full'); setViewMode('page'); }}
        bookmarks={state.favorites || []}
        onSelectBookmark={(id: string | number) => { /* scroll to verse */ }}
      />

      {/* ── 3 Floating Bento Nav Strip Buttons ── */}
      <div className="fixed right-0 top-1/2 -translate-y-1/2 z-[190] flex flex-col gap-1.5" dir="ltr">
        {/* Strip 1 — السور */}
        <button
          onClick={() => { setNavDrawerTab('surahs'); setNavDrawerOpen(true); }}
          className="group flex items-center gap-0 overflow-hidden rounded-l-2xl transition-all duration-300 hover:gap-2 bg-card border border-border border-r-0 hover:border-amber-500/40 shadow-md cursor-pointer"
          title="قائمة السور"
        >
          <span className="text-[10px] font-black text-amber-600 dark:text-amber-400 whitespace-nowrap max-w-0 group-hover:max-w-[60px] overflow-hidden transition-all duration-300 pl-3">
            السور
          </span>
          <div className="w-9 h-11 flex items-center justify-center shrink-0">
            <div className="flex flex-col gap-[3px]">
              <span className="block w-4 h-[2px] bg-amber-500 rounded-full" />
              <span className="block w-4 h-[2px] bg-amber-500 rounded-full" />
              <span className="block w-4 h-[2px] bg-amber-500 rounded-full" />
            </div>
          </div>
        </button>

        {/* Strip 2 — الأجزاء */}
        <button
          onClick={() => { setNavDrawerTab('juz'); setNavDrawerOpen(true); }}
          className="group flex items-center gap-0 overflow-hidden rounded-l-2xl transition-all duration-300 hover:gap-2 bg-card border border-border border-r-0 hover:border-emerald-500/40 shadow-md cursor-pointer"
          title="قائمة الأجزاء"
        >
          <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap max-w-0 group-hover:max-w-[60px] overflow-hidden transition-all duration-300 pl-3">
            الأجزاء
          </span>
          <div className="w-9 h-11 flex items-center justify-center shrink-0">
            <div className="flex flex-col gap-[3px]">
              <span className="block w-4 h-[2px] bg-emerald-500 rounded-full" />
              <span className="block w-3 h-[2px] bg-emerald-500 rounded-full" />
              <span className="block w-4 h-[2px] bg-emerald-500 rounded-full" />
            </div>
          </div>
        </button>

        {/* Strip 3 — علامات */}
        <button
          onClick={() => { setNavDrawerTab('bookmarks'); setNavDrawerOpen(true); }}
          className="group flex items-center gap-0 overflow-hidden rounded-l-2xl transition-all duration-300 hover:gap-2 bg-card border border-border border-r-0 hover:border-violet-500/40 shadow-md cursor-pointer"
          title="العلامات المرجعية"
        >
          <span className="text-[10px] font-black text-violet-600 dark:text-violet-400 whitespace-nowrap max-w-0 group-hover:max-w-[60px] overflow-hidden transition-all duration-300 pl-3">
            علامات
          </span>
          <div className="w-9 h-11 flex items-center justify-center shrink-0">
            <Bookmark className="w-3.5 h-3.5 text-violet-500" />
          </div>
        </button>
      </div>
      <AnimatePresence>
        {sharingVerse && <ShareModal verse={sharingVerse} onClose={() => setSharingVerse(null)} />}
        {isExamOpen && <ExamModal memorizedVerses={memorizedVerses} onClose={() => setIsExamOpen(false)} onComplete={handleExamComplete} />}
        {activeSurahInfo && <SurahInfoModal surah={activeSurahInfo} onClose={() => setActiveSurahInfo(null)} />}
        {activeWordAnalysis && <WordAnalysisModal analysis={activeWordAnalysis} onClose={() => setActiveWordAnalysis(null)} />}
        {isCustomPlanModalOpen && (
          <CustomPlanModal
            onClose={() => setIsCustomPlanModalOpen(false)}
            customPagesInput={customPagesInput}
            setCustomPagesInput={setCustomPagesInput}
            customDurationInput={customDurationInput}
            setCustomDurationInput={setCustomDurationInput}
            customPlanType={customPlanType}
            setCustomPlanType={setCustomPlanType}
            onSave={saveCustomPlan}
          />
        )}
        {isTajweedGuideOpen && <TajweedGuideModal onClose={() => setIsTajweedGuideOpen(false)} />}
        {activeChatVerse && (
          <TafseerChatModal
            verse={activeChatVerse}
            messages={chatMessages}
            isListLoading={isChatLoading}
            connectionMode={chatConnectionMode}
            onClose={() => setActiveChatVerse(null)}
            onSendMessage={handleSendChatMessage}
            chatInput={chatInput}
            setChatInput={setChatInput}
          />
        )}
      </AnimatePresence>

      {/* ════════════ TYPOGRAPHY PANEL BUTTON ════════════ */}
      <button
        onClick={() => setIsTypographyPanelOpen(p => !p)}
        className={cn(
          "fixed right-0 bottom-36 z-[190] group flex items-center gap-0 overflow-hidden rounded-l-2xl transition-all duration-300 hover:gap-2 border border-r-0 shadow-md cursor-pointer",
          isTypographyPanelOpen
            ? "bg-primary border-primary text-primary-foreground"
            : "bg-card border-border hover:border-primary/40 text-primary"
        )}
        title="لوحة تحكم الخطوط"
      >
        <span className="text-[10px] font-black whitespace-nowrap max-w-0 group-hover:max-w-[80px] overflow-hidden transition-all duration-300 pl-3">
          الخطوط
        </span>
        <div className="w-9 h-11 flex items-center justify-center shrink-0">
          <span className="text-sm font-black">Aa</span>
        </div>
      </button>

      {/* ════════════ TYPOGRAPHY PANEL ════════════ */}
      <AnimatePresence>
        {isTypographyPanelOpen && (
          <motion.div
            initial={{ opacity: 0, x: 40, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.95 }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed right-12 bottom-16 z-[189] w-80 bg-card/95 text-foreground backdrop-blur-2xl border border-border rounded-[24px] shadow-2xl overflow-hidden"
            dir="rtl"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/40">
              <h3 className="text-sm font-black text-foreground flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bento-pastel-mint border flex items-center justify-center text-xs font-black">Aa</span>
                <span>محرّك الخط القرآني</span>
              </h3>
              <button onClick={() => setIsTypographyPanelOpen(false)} className="p-1.5 rounded-full bg-muted text-muted-foreground hover:text-foreground transition-all cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Preview */}
            <div className="mx-5 mt-4 p-4 rounded-2xl bento-pastel-mint border text-right">
              <p className="text-[10px] font-black opacity-70 mb-1.5">معاينة مباشرة</p>
              <span
                dir="rtl"
                style={{
                  fontSize: `${typoFontSize}px`,
                  fontWeight: typoFontWeight,
                  lineHeight: typoLineHeight,
                  letterSpacing: `${typoLetterSpacing}em`,
                  wordSpacing: `${typoWordSpacing}px`
                }}
                className="leading-loose block"
              >
                بِسْمِ اللَّهِ
              </span>
            </div>

            {/* Controls */}
            <div className="p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-black text-muted-foreground">حجم الخط</span>
                  <span className="text-xs font-black text-primary bg-primary/10 px-2 py-0.5 rounded-full tabular-nums">{typoFontSize}px</span>
                </div>
                <input
                  type="range" min={20} max={72} step={2}
                  value={typoFontSize}
                  onChange={e => setTypoFontSize(Number(e.target.value))}
                  className="w-full accent-primary h-1.5 rounded-full cursor-pointer bg-muted"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-black text-muted-foreground">سماكة الخط</span>
                  <span className="text-xs font-black text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full tabular-nums">{typoFontWeight}</span>
                </div>
                <input
                  type="range" min={100} max={900} step={100}
                  value={typoFontWeight}
                  onChange={e => setTypoFontWeight(Number(e.target.value))}
                  className="w-full accent-amber-500 h-1.5 rounded-full cursor-pointer bg-muted"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-black text-muted-foreground">تباعد الأسطر</span>
                  <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full tabular-nums">{typoLineHeight.toFixed(1)}</span>
                </div>
                <input
                  type="range" min={1.2} max={4.0} step={0.1}
                  value={typoLineHeight}
                  onChange={e => setTypoLineHeight(Number(e.target.value))}
                  className="w-full accent-emerald-500 h-1.5 rounded-full cursor-pointer bg-muted"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-black text-muted-foreground">تباعد الكلمات</span>
                  <span className="text-xs font-black text-violet-600 dark:text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded-full tabular-nums">{typoWordSpacing}px</span>
                </div>
                <input
                  type="range" min={0} max={30} step={1}
                  value={typoWordSpacing}
                  onChange={e => setTypoWordSpacing(Number(e.target.value))}
                  className="w-full accent-violet-500 h-1.5 rounded-full cursor-pointer bg-muted"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-black text-muted-foreground">تمديد الحروف (كشيدة)</span>
                  <span className="text-xs font-black text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full tabular-nums">{typoLetterSpacing.toFixed(2)}em</span>
                </div>
                <input
                  type="range" min={0} max={0.3} step={0.01}
                  value={typoLetterSpacing}
                  onChange={e => setTypoLetterSpacing(Number(e.target.value))}
                  className="w-full accent-rose-500 h-1.5 rounded-full cursor-pointer bg-muted"
                />
              </div>

              <button
                onClick={() => { setTypoFontWeight(400); setTypoLineHeight(2.3); setTypoWordSpacing(0); setTypoLetterSpacing(0); setTypoFontSize(32); }}
                className="w-full py-2.5 rounded-full bg-muted border border-border text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-all text-xs font-black mt-1 cursor-pointer"
              >
                ↺ إعادة الضبط الافتراضي
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="container mx-auto relative z-10 px-4 pt-5 md:pt-7 space-y-6" dir="rtl">
        {/* ═══════════════════ BENTO WORKSPACE NAVIGATION BAR ═══════════════════ */}
        <div className="bento-card rounded-[24px] p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Right: Main Mode Pills */}
          <div className={cn("flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-full bg-muted/55 border border-border/80 w-fit max-w-full", isReadingMode && "opacity-0 pointer-events-none")}>
            {['full', 'plan', 'luminous', 'radio'].map((v: any) => (
              <button
                key={v}
                onClick={() => setView(v as any)}
                className={cn(
                  "px-4 sm:px-5 py-2 rounded-full font-black text-xs transition-all whitespace-nowrap cursor-pointer",
                  view === v
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-card/80"
                )}
              >
                {v === 'full' ? 'المصحف كاملاً' : v === 'luminous' ? 'المصحف المضيء' : v === 'plan' ? 'خطة الحفظ' : 'إذاعة القرآن'}
              </button>
            ))}
          </div>

          {/* Left: View Mode, Font, Tajweed & Reading Toggle */}
          <div className="flex flex-wrap items-center gap-2 justify-between lg:justify-end">
            <div className={cn("flex bg-muted/55 border border-border rounded-full p-1", isReadingMode && "opacity-0 pointer-events-none")}>
              <button onClick={() => setViewMode('ayah')} className={cn("px-3.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer", viewMode === 'ayah' ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>آيات</button>
              <button onClick={() => setViewMode('page')} className={cn("px-3.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer", viewMode === 'page' ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>صفحة</button>
            </div>

            <button
              onClick={() => setIsTypographyPanelOpen(p => !p)}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-2 rounded-full transition-all text-xs font-black border cursor-pointer",
                isTypographyPanelOpen
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/60 border-border text-foreground hover:border-primary/40"
              )}
              title="تغيير حجم الخط والتباعد"
            >
              <span>Aa حجم الخط</span>
            </button>

            <button
              onClick={() => setIsTajweedGuideOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-full bento-pastel-lavender border hover:opacity-90 transition-all text-xs font-black cursor-pointer"
            >
              <span>📖 التجويد</span>
            </button>

            <ReadingModeToggle />
          </div>
        </div>

        {/* ═══ Contextual Bento Settings Strip ═══ */}
        <div className={cn("bento-card rounded-[24px] p-3.5 sm:p-4 transition-all", (isReadingMode || view === 'radio') && "hidden")}>
          <div className="flex flex-wrap items-center gap-2.5 justify-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5 justify-center">
              {/* Tafseer Selector */}
              <div className="relative group">
                <div className="flex items-center gap-2.5 bg-muted/50 border border-border rounded-2xl px-3 py-2 hover:border-primary/40 cursor-pointer transition-colors">
                  <div className="w-8 h-8 rounded-xl bento-pastel-mint border flex items-center justify-center"><FileText className="w-4 h-4" /></div>
                  <div className="text-right">
                    <p className="text-[9px] font-black text-muted-foreground">التفسير</p>
                    <p className="text-xs font-bold text-foreground">{selectedTafseer.name}</p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
                <div className="absolute top-[92%] right-0 pt-2 w-56 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto transition-all z-[80]">
                  <div className="bg-popover border border-border rounded-2xl p-2 shadow-xl">
                    {TAFSEERS.map(t => (<button key={t.id} onClick={() => setSelectedTafseer(t)} className={cn("w-full text-right px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer", selectedTafseer.id === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>{t.name}</button>))}
                  </div>
                </div>
              </div>

              {/* Translation Selector */}
              <div className="relative group">
                <div className="flex items-center gap-2.5 bg-muted/50 border border-border rounded-2xl px-3 py-2 hover:border-primary/40 cursor-pointer transition-colors">
                  <div className="w-8 h-8 rounded-xl bento-pastel-sky border flex items-center justify-center"><Languages className="w-4 h-4" /></div>
                  <div className="text-right">
                    <p className="text-[9px] font-black text-muted-foreground">الترجمة</p>
                    <p className="text-xs font-bold text-foreground">{selectedTranslation.name}</p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
                <div className="absolute top-[92%] right-0 pt-2 w-56 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto transition-all z-[80]">
                  <div className="bg-popover border border-border rounded-2xl p-2 shadow-xl">
                    {TRANSLATIONS.map(t => (<button key={t.id} onClick={() => setSelectedTranslation(t)} className={cn("w-full text-right px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer", selectedTranslation.id === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>{t.name}</button>))}
                  </div>
                </div>
              </div>

              {/* Script Selector */}
              <div className="relative group">
                <div className="flex items-center gap-2.5 bg-muted/50 border border-border rounded-2xl px-3 py-2 hover:border-primary/40 cursor-pointer transition-colors">
                  <div className="w-8 h-8 rounded-xl bento-pastel-amber border flex items-center justify-center"><AlignRight className="w-4 h-4" /></div>
                  <div className="text-right">
                    <p className="text-[9px] font-black text-muted-foreground">نوع الرسم</p>
                    <p className="text-xs font-bold text-foreground">{selectedScript.name}</p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
                <div className="absolute top-[92%] right-0 pt-2 w-64 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto transition-all z-[75]">
                  <div className="bg-popover border border-border rounded-2xl p-2 shadow-xl">
                    {SCRIPTS.map(s => (<button key={s.id} onClick={() => setSelectedScript(s)} className={cn("w-full text-right px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-between cursor-pointer", selectedScript.id === s.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}><span>{s.name}</span>{selectedScript.id === s.id && <Check className="w-3.5 h-3.5" />}</button>))}
                  </div>
                </div>
              </div>

              {/* Reciter Selector */}
              <div className="relative group">
                <div className="flex items-center gap-2.5 bg-muted/50 border border-border rounded-2xl px-3 py-2 hover:border-primary/40 cursor-pointer transition-colors">
                  <div className="w-8 h-8 rounded-xl bento-pastel-peach border flex items-center justify-center text-base">{selectedReciter.icon}</div>
                  <div className="text-right">
                    <p className="text-[9px] font-black text-muted-foreground">القارئ</p>
                    <p className="text-xs font-bold text-foreground">{selectedReciter.name}</p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
                <div className="absolute top-[92%] left-0 pt-2 w-64 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto transition-all z-[70]">
                  <div className="bg-popover border border-border rounded-2xl p-2 shadow-xl">
                    <div className="grid gap-1">{RECITERS.map(r => (<button key={r.id} onClick={() => setSelectedReciter(r)} className={cn("flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all cursor-pointer", selectedReciter.id === r.id ? "bg-primary text-primary-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground")}><span className="font-bold text-xs">{r.name}</span><span className="text-base">{r.icon}</span></button>))}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Comparison & Memorization Toggles */}
            <div className="flex flex-wrap items-center gap-2 justify-center">
              <button
                onClick={() => setIsComparisonMode(!isComparisonMode)}
                className={cn(
                  "flex items-center gap-2.5 border rounded-2xl px-3.5 py-2 transition-all cursor-pointer text-right",
                  isComparisonMode
                    ? "bento-pastel-amber border"
                    : "bg-muted/50 border-border text-foreground hover:border-primary/40"
                )}
                title="تفعيل مقارنة التراجم والتفاسير جنبًا إلى جنب"
              >
                <LayoutGrid className="w-4 h-4 shrink-0" />
                <span className="text-xs font-black">{isComparisonMode ? "مقارنة نشطة" : "شاشة المقارنة"}</span>
              </button>

              <button
                onClick={() => setIsHideRevealMode(!isHideRevealMode)}
                className={cn(
                  "flex items-center gap-2.5 border rounded-2xl px-3.5 py-2 transition-all cursor-pointer text-right",
                  isHideRevealMode
                    ? "bento-pastel-lavender border"
                    : "bg-muted/50 border-border text-foreground hover:border-primary/40"
                )}
                title="تفعيل وضع اختبار الحفظ (إخفاء/إظهار الكلمات)"
              >
                <EyeOff className="w-4 h-4 shrink-0" />
                <span className="text-xs font-black">{isHideRevealMode ? "اختبار الحفظ نشط" : "اختبار الحفظ"}</span>
              </button>
            </div>
          </div>

          {isComparisonMode && (
            <div className="flex flex-wrap items-center justify-center gap-3 mt-3 pt-3 border-t border-border/70">
              {/* Secondary Tafseer Selector */}
              <div className="relative group">
                <div className="flex items-center gap-2.5 bento-pastel-amber border rounded-2xl px-3 py-2 cursor-pointer">
                  <FileText className="w-4 h-4" />
                  <div className="text-right">
                    <p className="text-[9px] font-black opacity-75">التفسير المقارن</p>
                    <p className="text-xs font-bold">{selectedSecondaryTafseer.name}</p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                </div>
                <div className="absolute top-[92%] right-0 pt-2 w-56 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto transition-all z-[80]">
                  <div className="bg-popover border border-border rounded-2xl p-2 shadow-xl">
                    {TAFSEERS.map(t => (
                      <button
                        key={t.id}
                        onClick={() => setSelectedSecondaryTafseer(t)}
                        className={cn(
                          "w-full text-right px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                          selectedSecondaryTafseer.id === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Secondary Translation Selector */}
              <div className="relative group">
                <div className="flex items-center gap-2.5 bento-pastel-amber border rounded-2xl px-3 py-2 cursor-pointer">
                  <Languages className="w-4 h-4" />
                  <div className="text-right">
                    <p className="text-[9px] font-black opacity-75">الترجمة المقارنة</p>
                    <p className="text-xs font-bold">{selectedSecondaryTranslation.name}</p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                </div>
                <div className="absolute top-[92%] right-0 pt-2 w-56 opacity-0 translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto transition-all z-[80]">
                  <div className="bg-popover border border-border rounded-2xl p-2 shadow-xl">
                    {TRANSLATIONS.map(t => (
                      <button
                        key={t.id}
                        onClick={() => setSelectedSecondaryTranslation(t)}
                        className={cn(
                          "w-full text-right px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                          selectedSecondaryTranslation.id === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Plan View Summary Bento Grid ── */}
        {!isReadingMode && !selectedSurah && view === 'plan' && (
          <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="w-full grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Memorization Progress (Spans 2 columns) */}
            <div className="md:col-span-2 bento-card p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bento-pastel-mint border flex items-center justify-center shrink-0">
                    <Trophy className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-black text-foreground">إنجاز الحفظ</h3>
                    <p className="text-muted-foreground text-xs sm:text-sm font-bold flex items-center gap-2 mt-0.5">
                      <span>المصحف كاملاً</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-border" />
                      <span className="tabular-nums">114 سورة</span>
                    </p>
                  </div>
                </div>
                <span className="px-3.5 py-1 rounded-full bento-pastel-mint border text-xs font-black tabular-nums">
                  تم حفظ {memorizationStats.completed} سورة
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-end justify-between">
                  <span className="text-4xl sm:text-5xl font-black text-primary tabular-nums">{memorizationStats.percentage}%</span>
                  <span className="text-xs font-bold text-muted-foreground">معدل الإتمام</span>
                </div>
                <div className="h-3.5 bg-muted rounded-full overflow-hidden border border-border p-0.5">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${memorizationStats.percentage}%` }} className="h-full bg-primary rounded-full" />
                </div>
              </div>
            </div>

            {/* Daily Streak Spotlight Card */}
            <div className="bento-spotlight p-6 sm:p-8 flex flex-col justify-center items-center text-center gap-3">
              <div className="w-16 h-16 rounded-2xl bg-white/12 border border-white/20 flex items-center justify-center text-spotlight-accent relative z-10">
                <Flame className="w-8 h-8" />
              </div>
              <h4 className="text-4xl sm:text-5xl font-black text-white tabular-nums relative z-10">{streak}</h4>
              <p className="text-spotlight-accent text-xs font-black relative z-10">أيام متتالية</p>
              <span className="px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-white/85 relative z-10">
                حافظ على وردك اليومي 🔥
              </span>
            </div>

            {/* Quick Access Cards */}
            <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bento-card p-5 flex items-center justify-between group cursor-pointer" onClick={() => setView('plan')}>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bento-pastel-sky border flex items-center justify-center"><Target className="w-5 h-5" /></div>
                  <div>
                    <h4 className="text-foreground font-black text-sm">الخطة الحالية</h4>
                    <p className="text-muted-foreground text-xs font-bold mt-0.5">متابعة الورد اليومي</p>
                  </div>
                </div>
                <span className="bento-arrow-btn"><ArrowUpLeft className="w-4 h-4" /></span>
              </div>

              <div className="bento-card p-5 flex items-center justify-between group cursor-pointer" onClick={() => { setNavDrawerOpen(true); setNavDrawerTab('bookmarks'); }}>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bento-pastel-mint border flex items-center justify-center"><BookmarkCheck className="w-5 h-5" /></div>
                  <div>
                    <h4 className="text-foreground font-black text-sm">الآيات المحفوظة</h4>
                    <p className="text-muted-foreground text-xs font-bold mt-0.5">راجع علاماتك المرجعية</p>
                  </div>
                </div>
                <span className="bento-arrow-btn"><ArrowUpLeft className="w-4 h-4" /></span>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── Hero Bento Row: Daily Verse Spotlight + Quick Actions & Resume ── */}
        {!isReadingMode && !selectedSurah && view === 'full' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 8-col Spotlight Daily Verse */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="lg:col-span-8 bento-spotlight p-6 sm:p-9 flex flex-col justify-between gap-6">
              <div className="flex items-center justify-between gap-3 relative z-10">
                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bento-lime-pill text-xs font-black shadow-sm">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>آية اليوم الملهمة</span>
                </span>
                {dailyVerse && (
                  <span className="px-3.5 py-1 rounded-full bg-white/12 border border-white/15 text-xs font-bold text-spotlight-accent">
                    سورة {dailyVerse.surah} • آية {dailyVerse.ayahNumber}
                  </span>
                )}
              </div>

              {dailyVerse ? (
                <div className="space-y-4 relative z-10 text-right">
                  <p
                    className={cn("text-2xl sm:text-3xl md:text-4xl text-white leading-[1.9]", selectedScript.font)}
                  >
                    {dailyVerse.arabic}
                  </p>
                  <p className="text-white/80 text-xs sm:text-sm leading-relaxed max-w-2xl font-medium">
                    «{dailyVerse.tafseer}»
                  </p>
                </div>
              ) : (
                <div className="py-10 flex justify-center relative z-10">
                  <Loader2 className="w-8 h-8 text-spotlight-accent animate-spin" />
                </div>
              )}

              {dailyVerse && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 relative z-10">
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => handlePlayVerse(dailyVerse)}
                      className="h-11 px-5 rounded-full bento-lime-pill hover:opacity-95 font-black text-xs sm:text-sm flex items-center gap-2 shadow-sm cursor-pointer transition-opacity"
                    >
                      {currentAudio?.id === dailyVerse.id && isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                      <span>{currentAudio?.id === dailyVerse.id && isPlaying ? 'إيقاف التلاوة' : 'استماع للآية'}</span>
                    </button>
                    <button
                      onClick={() => handleShare(dailyVerse)}
                      className="h-11 px-4 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
                      title="تصميم بطاقة للآية"
                    >
                      <ImageIcon className="w-4 h-4 text-spotlight-accent" />
                      <span>بطاقة مشاركة</span>
                    </button>
                  </div>

                  <button
                    onClick={() => loadSurah(dailyVerse.surahNumber || 1)}
                    className="h-10 px-4 rounded-full bg-black/25 hover:bg-black/35 border border-white/15 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>فتح السورة</span>
                    <ArrowUpLeft className="w-3.5 h-3.5 text-spotlight-accent" />
                  </button>
                </div>
              )}
            </motion.div>

            {/* 4-col Quick Stats, Quick Jump & Resume Reading Bento Card */}
            <div className="lg:col-span-4 bento-card p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-black text-foreground">مصحف وقفة التفاعلي</h2>
                    <p className="text-[11px] text-muted-foreground font-medium mt-0.5">القراءة والتفسير والتسميع الذكي</p>
                  </div>
                  <button
                    onClick={() => setIsQuickJumpOpen(true)}
                    className="w-10 h-10 rounded-full bento-lime-pill flex items-center justify-center shadow-sm hover:opacity-90 cursor-pointer"
                    title="الانتقال السريع لآية"
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3.5 rounded-2xl bento-pastel-mint border">
                    <span className="text-[10px] font-black opacity-75 block">إجمالي السور</span>
                    <span className="text-2xl font-black tabular-nums mt-0.5 block">114</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bento-pastel-amber border">
                    <span className="text-[10px] font-black opacity-75 block">نسبة الحفظ</span>
                    <span className="text-2xl font-black tabular-nums mt-0.5 block">{memorizationStats.percentage}%</span>
                  </div>
                </div>
              </div>

              {/* Continue Reading / Quick Jump */}
              <div className="space-y-2.5 pt-3 border-t border-border/70">
                <div className="flex items-center justify-between text-xs font-black text-muted-foreground">
                  <span className="flex items-center gap-1.5"><History className="w-3.5 h-3.5 text-primary" /> استكمل قراءتك</span>
                  <button onClick={() => setIsQuickJumpOpen(true)} className="text-primary hover:underline text-[11px] cursor-pointer">
                    انتقال سريع ⚡
                  </button>
                </div>

                {recentSurahs.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {recentSurahs.slice(0, 4).map(num => {
                      const surah = surahs.find(s => s.number === num);
                      if (!surah) return null;
                      return (
                        <button
                          key={num}
                          onClick={() => loadSurah(num)}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted/70 hover:bg-primary hover:text-primary-foreground border border-border text-xs font-bold transition-colors cursor-pointer"
                        >
                          <span className="w-5 h-5 rounded-full bg-primary/15 text-primary text-[10px] font-black flex items-center justify-center tabular-nums">{num}</span>
                          <span>{surah.name}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <button
                    onClick={() => loadSurah(1)}
                    className="w-full py-2.5 rounded-full bg-primary text-primary-foreground font-black text-xs flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
                  >
                    <span>ابدأ بقراءة سورة الفاتحة</span>
                    <ArrowUpLeft className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Bento Search Bar ── */}
        <div className={cn("w-full space-y-4", (isReadingMode || view === 'radio') && "hidden")}>
          <div className="bento-card rounded-[24px] p-3 sm:p-4 space-y-3">
            <div className="relative flex items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder={view === 'full' ? "ابحث عن سورة، آية، جزء، أو رقم..." : "ابحث في الآيات المختارة..."}
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="w-full h-12 bg-muted/50 border border-border rounded-full ps-14 pe-11 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary transition-all font-medium"
                />
                {searchQuery && (
                  <button
                    onClick={() => handleSearchChange('')}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label="مسح البحث"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                onClick={() => {
                  if (isListening) {
                    voiceRecognitionRef.current?.stop();
                    setIsListening(false);
                    return;
                  }
                  const SpeechRecognitionAPI =
                    (window as any).SpeechRecognition ||
                    (window as any).webkitSpeechRecognition;
                  if (!SpeechRecognitionAPI) {
                    alert('متصفحك لا يدعم البحث الصوتي. يُرجى استخدام Chrome أو Edge.');
                    return;
                  }
                  const recognition = new SpeechRecognitionAPI();
                  voiceRecognitionRef.current = recognition;
                  recognition.lang = 'ar-SA';
                  recognition.continuous = false;
                  recognition.interimResults = true;
                  recognition.maxAlternatives = 1;
                  recognition.onstart = () => setIsListening(true);
                  recognition.onresult = (e: any) => {
                    const result = e.results[e.resultIndex];
                    const transcript = result[0].transcript;
                    setSearchQuery(transcript);
                    if (result.isFinal) setIsListening(false);
                  };
                  recognition.onerror = () => setIsListening(false);
                  recognition.onend = () => setIsListening(false);
                  try {
                    recognition.start();
                  } catch {
                    setIsListening(false);
                  }
                }}
                className={cn(
                  "w-12 h-12 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer border",
                  isListening
                    ? "bg-primary text-primary-foreground border-primary animate-pulse"
                    : "bento-pastel-mint border hover:opacity-90"
                )}
                title={isListening ? 'إيقاف الاستماع' : 'بحث صوتي باللغة العربية'}
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 justify-center sm:justify-start">
              {['الجنة', 'الصبر', 'الرحمة', 'القلب', 'الاستغفار', 'التوكل'].map(keyword => (
                <button
                  key={keyword}
                  onClick={() => setSearchQuery(keyword)}
                  className="px-3.5 py-1 rounded-full bg-muted/60 border border-border text-[11px] font-bold text-muted-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all cursor-pointer"
                >
                  # {keyword}
                </button>
              ))}
              {searchHistory.length > 0 && searchQuery.length === 0 && searchHistory.slice(0, 4).map(h => (
                <button key={h} onClick={() => setSearchQuery(h)} className="px-3.5 py-1 rounded-full bento-pastel-sky border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer">
                  <Clock className="w-3 h-3" /> {h}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Search Results Overlay ── */}
        <AnimatePresence>
          {searchQuery.length > 1 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="w-full space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 px-2">
                <h3 className="text-sm font-black text-foreground flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" /> نتائج البحث الذكي ({searchResults.length})
                </h3>
                <div className="flex bg-card border border-border rounded-full p-1">
                  {[
                    { id: 'all', label: 'الكل' },
                    { id: 'surahs', label: 'سور' },
                    { id: 'verses', label: 'آيات' },
                    { id: 'tafseer', label: 'تفسير' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setSearchFilter(tab.id as any)}
                      className={cn(
                        "px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer",
                        searchFilter === tab.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-5">
                {isSearchingGlobal && (
                  <div className="flex items-center justify-center py-8 gap-3 text-primary">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="text-xs font-black">جاري البحث في كامل المصحف...</span>
                  </div>
                )}

                {(searchFilter === 'all' || searchFilter === 'surahs') && filteredSurahs.length > 0 && searchQuery.length > 1 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredSurahs.slice(0, 6).map((s: any) => (
                      <button
                        key={`search-surah-${s.number}`}
                        onClick={() => { setSelectedSurah(s.number); loadSurah(s.number); setView('full'); setViewMode('ayah'); setSearchQuery(''); }}
                        className="bento-card p-5 flex items-center justify-between gap-4 text-right group cursor-pointer"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-2xl bento-pastel-mint border text-xs font-black flex items-center justify-center tabular-nums">{s.number}</div>
                          <div>
                            <h4 className="text-foreground font-black text-sm group-hover:text-primary transition-colors">{highlightMatch(s.name, searchQuery)}</h4>
                            <p className="text-[11px] text-muted-foreground font-bold tabular-nums">{s.numberOfAyahs} آية</p>
                          </div>
                        </div>
                        <span className="bento-arrow-btn"><ArrowUpLeft className="w-4 h-4" /></span>
                      </button>
                    ))}
                  </div>
                )}

                {(searchFilter === 'all' || searchFilter === 'verses') && searchResults.map((v, i) => (
                  <div key={`search-container-${v.id}`} onClick={() => handleSearchResultClick(v)} className="cursor-pointer">
                    <VerseCard
                      id={v.id}
                      verse={v}
                      accentColor={v.accentColor}
                      border={v.border}
                      index={i}
                      searchQuery={searchQuery}
                      isHideRevealMode={isHideRevealMode}
                      quranHideMode={quranHideMode}
                      onPlay={handlePlayVerse}
                      onShare={handleShare}
                      onBookmark={toggleBookmark}
                      onWordClick={handleWordClick}
                      isPlaying={currentAudio?.id === v.id && isPlaying}
                      isBookmarked={state.favorites?.includes(`quran_${v.id}`)}
                      reciterName={selectedReciter.name}
                      fontClass={selectedScript.font}
                      selectedTranslation={selectedTranslation}
                      onChatClick={startTafseerChat}
                      isComparisonMode={isComparisonMode}
                      selectedSecondaryTafseerName={selectedSecondaryTafseer.name}
                      selectedSecondaryTranslation={selectedSecondaryTranslation}
                    />
                  </div>
                ))}

                {(searchFilter === 'all' || searchFilter === 'tafseer') && tafseerResults.map((v) => (
                  <div key={`search-tafseer-${v.id}`} onClick={() => handleSearchResultClick(v)} className="cursor-pointer">
                    <div className="bento-card p-6 sm:p-7 text-right group">
                      <div className="flex justify-between items-center mb-4">
                        <span className="px-3.5 py-1 rounded-full bento-pastel-amber border text-[11px] font-black">نتائج التفسير الميسر</span>
                        <span className="text-xs font-black text-muted-foreground">{v.surah} - آية {v.ayahNumber}</span>
                      </div>
                      <p className="text-lg sm:text-xl text-foreground leading-relaxed font-medium">
                        {highlightMatch(v.arabic, searchQuery)}
                      </p>
                      <div className="mt-3 flex items-center gap-2 text-primary text-xs font-bold">
                        <Sparkles className="w-3.5 h-3.5" /> اضغط للانتقال لموضع الآية في المصحف
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="h-px w-full bg-border my-6" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Content View ── */}
        <div className="w-full">
          {view === 'full' && (
            <div className="space-y-8">
              {!selectedSurah ? (
                <div className="space-y-5">
                  {/* Bento Filters & Quick Jump Panel */}
                  <div className="bento-card rounded-[24px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3" dir="rtl">
                    <div className="flex items-center gap-1.5 bg-muted/60 rounded-full p-1 border border-border">
                      {[
                        { id: 'all', label: 'الكل' },
                        { id: 'Meccan', label: 'مكية 🕋' },
                        { id: 'Medinan', label: 'مدنية 🕌' }
                      ].map(type => (
                        <button
                          key={type.id}
                          onClick={() => setSurahTypeFilter(type.id as any)}
                          className={cn(
                            "px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer",
                            surahTypeFilter === type.id
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {type.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-black text-muted-foreground">حسب الجزء:</span>
                      <select
                        value={surahJuzFilter}
                        onChange={(e) => setSurahJuzFilter(Number(e.target.value))}
                        className="bg-muted/60 border border-border rounded-full px-4 py-2 text-xs font-bold text-foreground outline-none focus:border-primary transition-all cursor-pointer"
                      >
                        <option value={0}>كل الأجزاء</option>
                        {Array.from({ length: 30 }, (_, i) => i + 1).map(juz => (
                          <option key={juz} value={juz}>الجزء {juz}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-bold text-muted-foreground">
                        السور: <span className="text-primary font-black px-2.5 py-0.5 rounded-full bento-pastel-mint border tabular-nums">{(filteredSurahs || []).length}</span>
                      </span>
                      {((surahTypeFilter !== 'all' ? 1 : 0) + (surahJuzFilter !== 0 ? 1 : 0)) > 0 && (
                        <button
                          onClick={() => { setSurahTypeFilter('all'); setSurahJuzFilter(0); }}
                          className="text-rose-600 dark:text-rose-400 text-xs font-black bento-pastel-peach border px-3 py-1 rounded-full cursor-pointer"
                        >
                          إلغاء التصفية
                        </button>
                      )}
                      <button
                        onClick={() => setIsQuickJumpOpen(true)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-black bento-lime-pill hover:opacity-95 transition-all shadow-sm cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>انتقال سريع لآية ⚡</span>
                      </button>
                    </div>
                  </div>

                  {filteredSurahs.length === 0 ? (
                    <div className="bento-card text-center py-16">
                      <BookOpen className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
                      <p className="text-muted-foreground text-sm font-bold">لم يتم العثور على أي سور تطابق التصفية الحالية.</p>
                      <button
                        onClick={() => { setSurahTypeFilter('all'); setSurahJuzFilter(0); setSearchQuery(''); }}
                        className="mt-3 text-xs font-black text-primary hover:underline cursor-pointer"
                      >
                        إعادة تعيين التصفية
                      </button>
                    </div>
                  ) : (
                    <div ref={surahsListRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredSurahs.map((s: SurahInfo) => {
                        const status = (state.quranMemorization?.[s.number] || 'not-started') as keyof typeof MEMORIZATION_STATUS;
                        const config = MEMORIZATION_STATUS[status];
                        const StatusIcon = config.icon;
                        const juzNum = SURAH_JUZ_MAPPING[s.number];
                        const isMeccan = s.revelationType === 'Meccan';

                        return (
                          <button
                            key={s.number}
                            onClick={() => loadSurah(s.number)}
                            className="bento-card group flex flex-col justify-between p-5 text-right relative overflow-hidden hover:-translate-y-0.5 cursor-pointer"
                          >
                            {/* Top row: badges & arrow */}
                            <div className="flex items-center justify-between w-full mb-4">
                              <div className="flex items-center gap-1.5">
                                <span className={cn(
                                  "px-2.5 py-0.5 rounded-full text-[11px] font-black border",
                                  isMeccan ? "bento-pastel-amber" : "bento-pastel-mint"
                                )}>
                                  {isMeccan ? '🕋 مكية' : '🕌 مدنية'}
                                </span>
                                {juzNum && (
                                  <span className="px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] font-bold border border-border tabular-nums">
                                    جزء {juzNum}
                                  </span>
                                )}
                              </div>
                              <span className="bento-arrow-btn !w-8 !h-8">
                                <ArrowUpLeft className="w-3.5 h-3.5" />
                              </span>
                            </div>

                            {/* Main content row */}
                            <div className="flex items-center gap-3.5 w-full">
                              <div className={cn(
                                "w-12 h-12 rounded-2xl border flex items-center justify-center text-sm font-black shrink-0 tabular-nums transition-colors",
                                status !== 'not-started' ? "bento-pastel-mint" : "bg-muted/70 border-border text-foreground"
                              )}>
                                {status === 'not-started' ? s.number : <StatusIcon className="w-5 h-5" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="text-lg font-black text-foreground group-hover:text-primary transition-colors font-tajawal truncate">
                                  {s.name}
                                </h3>
                                <p className="text-xs text-muted-foreground font-semibold mt-0.5 tabular-nums">
                                  {s.numberOfAyahs} آية • {s.englishName}
                                </p>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-8">
                  <div className={cn("bento-spotlight p-6 sm:p-9 flex flex-col lg:flex-row justify-between items-center gap-6", isReadingMode && "fixed top-6 left-6 right-6 z-50")}>
                    <button onClick={() => setSelectedSurah(null)} className="relative z-10 flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/12 hover:bg-white/20 text-white border border-white/20 transition-all font-black text-xs cursor-pointer"><ArrowRight className="w-4 h-4" /> الفهرس</button>
                    <div className="text-center group relative z-10 space-y-4">
                      <h2
                        onClick={() => {
                          const surah = surahs.find(s => s.number === selectedSurah);
                          if (surah) setActiveSurahInfo(surah);
                        }}
                        className="text-4xl sm:text-6xl font-black text-white tracking-tight cursor-pointer hover:text-spotlight-accent transition-colors flex items-center justify-center gap-3"
                      >
                        {surahContent[0]?.surah}
                        <Info className="w-6 h-6 opacity-50 group-hover:opacity-100 transition-opacity text-spotlight-accent" />
                      </h2>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {Object.entries(MEMORIZATION_STATUS).map(([key, config]) => (
                          <button
                            key={key}
                            onClick={() => updateMemorization(selectedSurah, key as any)}
                            className={cn(
                              "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-black transition-all border cursor-pointer",
                              (state.quranMemorization?.[selectedSurah] || 'not-started') === key
                                ? "bento-lime-pill border-transparent shadow-sm"
                                : "bg-white/10 text-white/75 border-white/15 hover:bg-white/20"
                            )}
                          >
                            <config.icon className="w-3.5 h-3.5" /> {config.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-col items-center lg:items-end gap-2.5 shrink-0 relative z-10">
                      {/* Reciter Selector */}
                      <div className="relative">
                        <button
                          onClick={() => setShowPageReciterMenu(prev => !prev)}
                          className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-black transition-all border bg-white/12 text-white border-white/20 hover:bg-white/20 cursor-pointer"
                        >
                          <span>{selectedReciter.icon}</span>
                          <span>{selectedReciter.name}</span>
                          <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                        </button>
                        {showPageReciterMenu && (
                          <div className="absolute top-11 left-1/2 -translate-x-1/2 md:translate-x-0 md:left-auto md:right-0 z-50 bg-popover text-popover-foreground border border-border rounded-2xl p-2 shadow-2xl min-w-[210px] space-y-1">
                            <p className="text-[10px] font-black text-muted-foreground px-3 pb-2 border-b border-border mb-1 text-right">اختر القارئ</p>
                            {RECITERS.map(r => (
                              <button
                                key={r.id}
                                onClick={() => { setSelectedReciter(r); setShowPageReciterMenu(false); }}
                                className={cn(
                                  "w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-all text-right cursor-pointer",
                                  selectedReciter.id === r.id
                                    ? "bg-primary text-primary-foreground"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                )}
                              >
                                <span className="text-base">{r.icon}</span>
                                <span className="flex-1">{r.name}</span>
                                {selectedReciter.id === r.id && <Check className="w-3.5 h-3.5" />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Playback Mode Control */}
                      <div className="flex items-center gap-1 bg-black/25 p-1 rounded-full border border-white/15" dir="rtl">
                        <button
                          onClick={() => setPlayMode('surah')}
                          className={cn("px-3.5 py-1.5 rounded-full text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer", playMode === 'surah' ? "bento-lime-pill" : "text-white/75 hover:text-white")}
                          title="تشغيل السورة كاملة متواصلة"
                        >
                          🔁 السورة
                        </button>
                        <button
                          onClick={() => setPlayMode('ayah')}
                          className={cn("px-3.5 py-1.5 rounded-full text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer", playMode === 'ayah' ? "bento-lime-pill" : "text-white/75 hover:text-white")}
                          title="تشغيل آية بعد آية تلقائياً"
                        >
                          ⏭️ متواصل
                        </button>
                        <button
                          onClick={() => setPlayMode('single')}
                          className={cn("px-3.5 py-1.5 rounded-full text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer", playMode === 'single' ? "bento-lime-pill" : "text-white/75 hover:text-white")}
                          title="تشغيل آية واحدة فقط والوقوف"
                        >
                          🔂 آية
                        </button>
                      </div>
                    </div>
                  </div>
                  {isLoading ? (
                    <div className="flex flex-col items-center py-36 gap-4"><Loader2 className="w-12 h-12 text-primary animate-spin" /><p className="text-muted-foreground font-black text-xs">جاري جلب الآيات العظيمة...</p></div>
                  ) : (
                    <>
                      {viewMode === 'ayah' ? (
                        <div
                          ref={versesListRef}
                          style={{
                            height: `${versesVirtualizer.getTotalSize()}px`,
                            width: '100%',
                            position: 'relative',
                          }}
                        >
                          {selectedSurah !== 1 && selectedSurah !== 9 && (
                            <div className={cn("text-center py-6 opacity-90 absolute top-0 left-0 right-0 z-0", selectedScript.font)} style={{ transform: `translateY(-76px)` }}>
                              <p className="text-3xl md:text-5xl text-foreground">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ</p>
                            </div>
                          )}
                          {versesVirtualizer.getVirtualItems().map((virtualItem) => {
                            const v = surahContent[virtualItem.index];
                            if (!v) return null;
                            return (
                              <div
                                key={virtualItem.key}
                                ref={versesVirtualizer.measureElement}
                                data-index={virtualItem.index}
                                className="w-full absolute left-0 right-0 pb-10"
                                style={{
                                  transform: `translateY(${virtualItem.start - versesVirtualizer.options.scrollMargin}px)`,
                                }}
                              >
                                <VerseCard
                                  id={v.id}
                                  verse={v}
                                  accentColor="text-primary"
                                  border="border-primary/20"
                                  index={virtualItem.index}
                                  isReadingMode={isReadingMode}
                                  fontSize={fontSize}
                                  isHideRevealMode={isHideRevealMode}
                                  quranHideMode={quranHideMode}
                                  onPlay={handlePlayVerse}
                                  onShare={handleShare}
                                  onBookmark={toggleBookmark}
                                  onWordClick={handleWordClick}
                                  isBookmarked={state.favorites?.includes(`quran_${v.id}`)}
                                  isPlaying={currentAudio?.id === v.id && isPlaying}
                                  reciterName={selectedReciter.name}
                                  fontClass={selectedScript.font}
                                  selectedTranslation={selectedTranslation}
                                  onChatClick={startTafseerChat}
                                  isComparisonMode={isComparisonMode}
                                  selectedSecondaryTafseerName={selectedSecondaryTafseer.name}
                                  selectedSecondaryTranslation={selectedSecondaryTranslation}
                                />
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-6 w-full">
                          {/* Layout Controls Bar */}
                          <div className="w-full bento-card p-4 flex flex-wrap items-center justify-between gap-3" dir="rtl">
                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                onClick={() => setPageViewLayout(pageViewLayout === 'double' ? 'single' : 'double')}
                                className={cn("px-4 py-2 rounded-full text-xs font-black transition-all border cursor-pointer", pageViewLayout === 'double' ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-foreground border-border hover:border-primary/40")}
                              >
                                {pageViewLayout === 'double' ? "عرض صفحة واحدة" : "عرض صفحتين (3D)"}
                              </button>

                              <button
                                onClick={() => setMushafType(mushafType === 'digital' ? 'image' : 'digital')}
                                className={cn("px-4 py-2 rounded-full text-xs font-black transition-all border cursor-pointer", mushafType === 'digital' ? "bento-lime-pill border-transparent" : "bg-muted text-foreground border-border hover:border-primary/40")}
                              >
                                {mushafType === 'digital' ? "عرض المصحف المصور 🖼️" : "عرض المصحف الرقمي التفاعلي ✍️"}
                              </button>

                              <button
                                onClick={() => setShowSidePanel(!showSidePanel)}
                                className={cn("px-4 py-2 rounded-full text-xs font-black transition-all border cursor-pointer", showSidePanel ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-foreground border-border hover:border-primary/40")}
                              >
                                {showSidePanel ? "إخفاء اللوحة الذكية" : "إظهار اللوحة الذكية"}
                              </button>

                              {/* ── Reciter Selector in Page View ── */}
                              <div className="relative">
                                <button
                                  onClick={() => setShowPageReciterMenu(prev => !prev)}
                                  className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-black transition-all border bento-pastel-amber cursor-pointer"
                                >
                                  <span>{selectedReciter.icon}</span>
                                  <span>{selectedReciter.name}</span>
                                  <ChevronDown className="w-3 h-3 opacity-60" />
                                </button>
                                {showPageReciterMenu && (
                                  <div className="absolute top-11 right-0 z-50 bg-popover text-popover-foreground border border-border rounded-2xl p-2 shadow-2xl min-w-[210px] space-y-1">
                                    <p className="text-[10px] font-black text-muted-foreground px-3 pb-2 border-b border-border mb-1 text-right">اختر القارئ</p>
                                    {RECITERS.map(r => (
                                      <button
                                        key={r.id}
                                        onClick={() => { setSelectedReciter(r); setShowPageReciterMenu(false); }}
                                        className={cn(
                                          "w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-all text-right cursor-pointer",
                                          selectedReciter.id === r.id
                                            ? "bg-primary text-primary-foreground"
                                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                        )}
                                      >
                                        <span className="text-base">{r.icon}</span>
                                        <span className="flex-1">{r.name}</span>
                                        {selectedReciter.id === r.id && <Check className="w-3.5 h-3.5" />}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* ── Playback Mode Selector in Page View ── */}
                              <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-full border border-border" dir="rtl">
                                <button
                                  onClick={() => setPlayMode('surah')}
                                  className={cn("px-3 py-1 rounded-full text-[11px] font-black transition-all cursor-pointer", playMode === 'surah' ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                                  title="سماع السورة كاملة"
                                >
                                  🔁 السورة
                                </button>
                                <button
                                  onClick={() => setPlayMode('ayah')}
                                  className={cn("px-3 py-1 rounded-full text-[11px] font-black transition-all cursor-pointer", playMode === 'ayah' ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                                  title="سماع آية بعد آية"
                                >
                                  ⏭️ متواصل
                                </button>
                                <button
                                  onClick={() => setPlayMode('single')}
                                  className={cn("px-3 py-1 rounded-full text-[11px] font-black transition-all cursor-pointer", playMode === 'single' ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                                  title="سماع آية واحدة فقط"
                                >
                                  🔂 آية
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 text-muted-foreground text-xs font-bold tabular-nums">
                              <span>سورة {surahContent[0]?.surah || '-'}</span>
                              <span className="opacity-30">|</span>
                              <span>صفحة {currentPage}</span>
                              <span className="opacity-30">|</span>
                              <span>الجزء {pages[currentPage]?.[0]?.juz_number || '-'}</span>
                            </div>
                          </div>

                          {/* Swipe Hint — mobile only */}
                          <div className="lg:hidden flex items-center justify-center gap-2 text-muted-foreground text-xs font-bold mb-2 select-none" dir="rtl">
                            <span className="text-base">👆</span>
                            <span>مرّر إصبعك على المصحف لتقليب الصفحات</span>
                          </div>

                          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                            {/* Left: The page workspace (double/single) */}
                            <div className={cn("w-full transition-all duration-500", showSidePanel ? "lg:col-span-8" : "lg:col-span-12")}>
                              {pages[currentPage] ? (
                                <div className="space-y-6">
                                  {pageViewLayout === 'double' ? (
                                    <>
                                      {/* Desktop Double-Page Flip Book Spread */}
                                      <div
                                        onTouchStart={handleTouchStart}
                                        onTouchMove={handleTouchMove}
                                        onTouchEnd={handleTouchEnd}
                                        className="hidden lg:block relative bg-[#2a1b0e] p-8 rounded-[3rem] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] border-8 border-[#3d2715]"
                                      >
                                        <div className="grid grid-cols-2 gap-0 relative bg-[#fbf9f1] rounded-2xl shadow-inner overflow-hidden min-h-[550px]">
                                          {/* Spine gutter shadow */}
                                          <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-black/10 z-20 pointer-events-none" />
                                          <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-10 bg-gradient-to-r from-black/15 via-transparent to-black/15 z-10 pointer-events-none" />

                                          {/* Right Page (Odd) */}
                                          <div className="relative border-l border-black/5 p-8 flex flex-col justify-between">
                                            <div className="flex justify-between items-center text-[9px] font-black text-amber-950/40 pb-2 border-b border-amber-950/5 mb-4">
                                              <span>صفحة {rightPage}</span>
                                              <span>الجزء {pages[rightPage]?.[0]?.juz_number || '-'}</span>
                                            </div>

                                            {!rightImgError && mushafType !== 'digital' ? (
                                              <div className="relative flex-1 flex items-center justify-center">
                                                {isRightImageLoading && (
                                                  <Loader2 className="w-8 h-8 animate-spin text-amber-800/40 absolute" />
                                                )}
                                                <Image
                                                  src={rightImgSrc}
                                                  onLoad={() => setIsRightImageLoading(false)}
                                                  onError={handleRightImageError}
                                                  alt={`Page ${rightPage}`}
                                                  width={800}
                                                  height={1160}
                                                  className={cn("max-h-[580px] w-auto h-auto object-contain mix-blend-multiply opacity-95 transition-opacity duration-300", isRightImageLoading ? "opacity-0" : "opacity-95")}
                                                  priority={true}
                                                />
                                              </div>
                                            ) : (
                                              <div className="flex-1 text-center font-quran text-2xl text-amber-950 leading-loose flex flex-wrap justify-center content-center gap-x-2 gap-y-1" dir="rtl">
                                                {pages[rightPage]?.map((v: any) => (
                                                  <span key={v.id} onClick={() => handlePlayVerse(v)} className={cn("cursor-pointer hover:text-primary transition-all rounded px-1", currentAudio?.id === v.id ? "text-primary font-black bg-primary/10" : "")}>
                                                    {v.arabic}
                                                    <span className="mx-1 inline-flex w-8 h-8 rounded-full border border-amber-950/20 items-center justify-center text-[9px] font-sans text-amber-900 bg-amber-950/5 align-middle">
                                                      {v.ayahNumber}
                                                    </span>
                                                  </span>
                                                ))}
                                              </div>
                                            )}
                                            <div className="absolute inset-0 pointer-events-none opacity-[0.1] bg-[url('https://www.transparenttextures.com/patterns/natural-paper.png')] mix-blend-overlay" />
                                          </div>

                                          {/* Left Page (Even) */}
                                          <div className="relative p-8 flex flex-col justify-between">
                                            <div className="flex justify-between items-center text-[9px] font-black text-amber-950/40 pb-2 border-b border-amber-950/5 mb-4">
                                              <span>الجزء {pages[leftPage]?.[0]?.juz_number || '-'}</span>
                                              <span>صفحة {leftPage}</span>
                                            </div>

                                            {!leftImgError && mushafType !== 'digital' ? (
                                              <div className="relative flex-1 flex items-center justify-center">
                                                {isLeftImageLoading && (
                                                  <Loader2 className="w-8 h-8 animate-spin text-amber-800/40 absolute" />
                                                )}
                                                <Image
                                                  src={leftImgSrc}
                                                  onLoad={() => setIsLeftImageLoading(false)}
                                                  onError={handleLeftImageError}
                                                  alt={`Page ${leftPage}`}
                                                  width={800}
                                                  height={1160}
                                                  className={cn("max-h-[580px] w-auto h-auto object-contain mix-blend-multiply opacity-95 transition-opacity duration-300", isLeftImageLoading ? "opacity-0" : "opacity-95")}
                                                  priority={true}
                                                />
                                              </div>
                                            ) : (
                                              <div className="flex-1 text-center font-quran text-2xl text-amber-950 leading-loose flex flex-wrap justify-center content-center gap-x-2 gap-y-1" dir="rtl">
                                                {pages[leftPage]?.map((v: any) => (
                                                  <span key={v.id} onClick={() => handlePlayVerse(v)} className={cn("cursor-pointer hover:text-primary transition-all rounded px-1", currentAudio?.id === v.id ? "text-primary font-black bg-primary/10" : "")}>
                                                    {v.arabic}
                                                    <span className="mx-1 inline-flex w-8 h-8 rounded-full border border-amber-950/20 items-center justify-center text-[9px] font-sans text-amber-900 bg-amber-950/5 align-middle">
                                                      {v.ayahNumber}
                                                    </span>
                                                  </span>
                                                ))}
                                              </div>
                                            )}
                                            <div className="absolute inset-0 pointer-events-none opacity-[0.1] bg-[url('https://www.transparenttextures.com/patterns/natural-paper.png')] mix-blend-overlay" />
                                          </div>
                                        </div>
                                      </div>

                                      {/* Mobile Single-Page Fallback */}
                                      <div
                                        onTouchStart={handleTouchStart}
                                        onTouchMove={handleTouchMove}
                                        onTouchEnd={handleTouchEnd}
                                        className="lg:hidden relative bg-[#2a1b0e] p-5 rounded-[2.5rem] shadow-[0_20px_50px_-15px_rgba(0,0,0,0.8)] border-6 border-[#3d2715]"
                                      >
                                        <div className="relative bg-[#fbf9f1] rounded-xl shadow-inner overflow-hidden p-6 min-h-[480px] flex flex-col justify-between">
                                          <div className="flex justify-between items-center text-[9px] font-black text-amber-950/40 pb-2 border-b border-amber-950/5 mb-4">
                                            <span>صفحة {currentPage}</span>
                                            <span>الجزء {pages[currentPage]?.[0]?.juz_number || '-'}</span>
                                          </div>

                                          {!mushafError && mushafType !== 'digital' ? (
                                            <div className="relative flex-1 flex items-center justify-center">
                                              {isRightImageLoading && (
                                                <Loader2 className="w-8 h-8 animate-spin text-amber-800/40 absolute" />
                                              )}
                                              <Image
                                                src={rightImgSrc}
                                                onLoad={() => setIsRightImageLoading(false)}
                                                onError={handleRightImageError}
                                                alt={`Page ${currentPage}`}
                                                width={800}
                                                height={1160}
                                                className={cn("max-h-[500px] w-auto h-auto object-contain mix-blend-multiply opacity-95 transition-opacity duration-300", isRightImageLoading ? "opacity-0" : "opacity-95")}
                                                priority={true}
                                              />
                                            </div>
                                          ) : (
                                            <div className="flex-1 text-center font-quran text-xl text-amber-950 leading-loose flex flex-wrap justify-center content-center gap-x-2 gap-y-1" dir="rtl">
                                              {pages[currentPage]?.map((v: any) => (
                                                <span key={v.id} onClick={() => handlePlayVerse(v)} className={cn("cursor-pointer hover:text-primary transition-all rounded px-1", currentAudio?.id === v.id ? "text-primary font-black bg-primary/10" : "")}>
                                                  {v.arabic}
                                                  <span className="mx-1 inline-flex w-8 h-8 rounded-full border border-amber-950/20 items-center justify-center text-[9px] font-sans text-amber-900 bg-amber-950/5 align-middle">
                                                    {v.ayahNumber}
                                                  </span>
                                                </span>
                                              ))}
                                            </div>
                                          )}
                                          <div className="absolute inset-0 pointer-events-none opacity-[0.1] bg-[url('https://www.transparenttextures.com/patterns/natural-paper.png')] mix-blend-overlay" />
                                        </div>
                                      </div>
                                    </>
                                  ) : (
                                    /* Single-Page Layout (All Screens) */
                                    <div
                                      onTouchStart={handleTouchStart}
                                      onTouchMove={handleTouchMove}
                                      onTouchEnd={handleTouchEnd}
                                      className="relative bg-[#2a1b0e] p-8 rounded-[3rem] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] border-8 border-[#3d2715] max-w-xl mx-auto"
                                    >
                                      <div className="relative bg-[#fbf9f1] rounded-2xl shadow-inner overflow-hidden p-8 min-h-[550px] flex flex-col justify-between">
                                        <div className="flex justify-between items-center text-[9px] font-black text-amber-950/40 pb-2 border-b border-amber-950/5 mb-4">
                                          <span>صفحة {currentPage}</span>
                                          <span>الجزء {pages[currentPage]?.[0]?.juz_number || '-'}</span>
                                        </div>

                                        {!mushafError && mushafType !== 'digital' ? (
                                          <div className="relative flex-1 flex items-center justify-center">
                                            {isRightImageLoading && (
                                              <Loader2 className="w-8 h-8 animate-spin text-amber-800/40 absolute" />
                                            )}
                                            <Image
                                              src={rightImgSrc}
                                              onLoad={() => setIsRightImageLoading(false)}
                                              onError={handleRightImageError}
                                              alt={`Page ${currentPage}`}
                                              width={800}
                                              height={1160}
                                              className={cn("max-h-[580px] w-auto h-auto object-contain mix-blend-multiply opacity-95 transition-opacity duration-300", isRightImageLoading ? "opacity-0" : "opacity-95")}
                                              priority={true}
                                            />
                                          </div>
                                        ) : (
                                          <div className="flex-1 text-center font-quran text-2xl text-amber-950 leading-loose flex flex-wrap justify-center content-center gap-x-2 gap-y-1" dir="rtl">
                                            {pages[currentPage]?.map((v: any) => (
                                              <span key={v.id} onClick={() => handlePlayVerse(v)} className={cn("cursor-pointer hover:text-primary transition-all rounded px-1", currentAudio?.id === v.id ? "text-primary font-black bg-primary/10" : "")}>
                                                {v.arabic}
                                                <span className="mx-1 inline-flex w-8 h-8 rounded-full border border-amber-950/20 items-center justify-center text-[9px] font-sans text-amber-900 bg-amber-950/5 align-middle">
                                                  {v.ayahNumber}
                                                </span>
                                              </span>
                                            ))}
                                          </div>
                                        )}
                                        <div className="absolute inset-0 pointer-events-none opacity-[0.1] bg-[url('https://www.transparenttextures.com/patterns/natural-paper.png')] mix-blend-overlay" />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="py-20 flex flex-col items-center gap-4 text-white/20">
                                  <Loader2 className="w-8 h-8 animate-spin" />
                                  <p className="text-[10px] font-black uppercase tracking-widest">جاري إعداد الصفحة...</p>
                                </div>
                              )}
                            </div>

                            {/* Right: The Split-Screen Side Panel Drawer */}
                            {showSidePanel && (
                              <div className="w-full lg:col-span-4 bento-card rounded-[24px] p-5 sm:p-6 space-y-5 lg:sticky lg:top-6" dir="rtl">
                                <div className="flex justify-between items-center pb-3.5 border-b border-border">
                                  <div className="flex items-center gap-2">
                                    <Sparkles className="w-4 h-4 text-primary" />
                                    <h3 className="text-foreground font-black text-sm">اللوحة الذكية التفاعلية</h3>
                                  </div>
                                  <button onClick={() => setShowSidePanel(false)} className="w-8 h-8 rounded-full bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer">
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>

                                {/* Verses Interactive Directory */}
                                <div className="space-y-3">
                                  <h4 className="text-xs font-black text-muted-foreground">آيات الصفحة الحالية</h4>
                                  <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
                                    {((pageViewLayout === 'double'
                                      ? [...(pages[rightPage] || []), ...(pages[leftPage] || [])]
                                      : (pages[currentPage] || [])) as any[]).map((verse: any) => {
                                        const isCurrentActive = currentAudio?.id === verse.id;
                                        return (
                                          <div
                                            key={verse.id}
                                            onClick={() => handlePlayVerse(verse)}
                                            className={cn(
                                              "p-3.5 rounded-2xl border transition-all cursor-pointer text-right space-y-2",
                                              isCurrentActive
                                                ? "bg-primary/10 border-primary/40"
                                                : "bg-muted/40 border-border hover:bg-muted/70"
                                            )}
                                          >
                                            <div className="flex justify-between items-center text-[10px] font-bold text-muted-foreground tabular-nums">
                                              <span className="px-2 py-0.5 rounded-full bg-card border border-border">آية {verse.ayahNumber}</span>
                                              <span>صفحة {verse.page_number}</span>
                                            </div>
                                            <p className="font-quran text-base text-foreground leading-relaxed">{verse.arabic}</p>
                                            {isCurrentActive && (
                                              <div className="pt-2.5 border-t border-border/70 text-xs text-muted-foreground font-tajawal space-y-1">
                                                <p className="text-primary font-black">تفسير الآية:</p>
                                                <p className="leading-relaxed text-xs text-foreground/80">{verse.tafseer}</p>
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                  </div>
                                </div>

                                {/* memorization repetition module */}
                                <div className="bg-muted/45 border border-border rounded-2xl p-4 space-y-4">
                                  <h4 className="text-xs font-black text-muted-foreground pb-2 border-b border-border/70">أدوات الحفظ والمراجعة التكرارية</h4>

                                  {/* Single Verse Repetition */}
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-foreground font-bold">تكرار الآية الحالية:</span>
                                    <div className="flex items-center gap-2">
                                      <button onClick={() => setVerseRepetition(prev => Math.max(1, prev - 1))} className="w-8 h-8 rounded-full bg-card border border-border hover:border-primary/40 text-foreground flex items-center justify-center font-bold text-sm cursor-pointer">-</button>
                                      <span className="w-6 text-center text-primary font-black tabular-nums">{verseRepetition}x</span>
                                      <button onClick={() => setVerseRepetition(prev => prev + 1)} className="w-8 h-8 rounded-full bg-card border border-border hover:border-primary/40 text-foreground flex items-center justify-center font-bold text-sm cursor-pointer">+</button>
                                    </div>
                                  </div>

                                  {/* Range Loop */}
                                  <div className="space-y-3 pt-3 border-t border-border/70">
                                    <div className="flex items-center justify-between text-xs">
                                      <span className="text-foreground font-bold">تكرار نطاق من الآيات:</span>
                                      <button
                                        onClick={() => setRangeLoopActive(!rangeLoopActive)}
                                        className={cn("px-3.5 py-1 rounded-full text-[11px] font-black transition-all cursor-pointer", rangeLoopActive ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground")}
                                      >
                                        {rangeLoopActive ? "مفعل" : "مغلق"}
                                      </button>
                                    </div>

                                    {rangeLoopActive && (
                                      <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-1">
                                          <label className="text-[10px] text-muted-foreground font-bold block">من آية:</label>
                                          <select
                                            value={rangeStartVerse?.id || ''}
                                            onChange={(e) => {
                                              const currentRangeVerses = pageViewLayout === 'double'
                                                ? [...(pages[rightPage] || []), ...(pages[leftPage] || [])]
                                                : (pages[currentPage] || []);
                                              const v = currentRangeVerses.find((x: any) => x.id === Number(e.target.value));
                                              if (v) setRangeStartVerse(v);
                                            }}
                                            className="w-full bg-card border border-border rounded-xl p-2 text-xs text-foreground focus:outline-none"
                                          >
                                            <option value="">اختر...</option>
                                            {((pageViewLayout === 'double'
                                              ? [...(pages[rightPage] || []), ...(pages[leftPage] || [])]
                                              : (pages[currentPage] || [])) as any[]).map((x: any) => (
                                                <option key={x.id} value={x.id}>آية {x.ayahNumber}</option>
                                              ))}
                                          </select>
                                        </div>

                                        <div className="space-y-1">
                                          <label className="text-[10px] text-muted-foreground font-bold block">إلى آية:</label>
                                          <select
                                            value={rangeEndVerse?.id || ''}
                                            onChange={(e) => {
                                              const currentRangeVerses = pageViewLayout === 'double'
                                                ? [...(pages[rightPage] || []), ...(pages[leftPage] || [])]
                                                : (pages[currentPage] || []);
                                              const v = currentRangeVerses.find((x: any) => x.id === Number(e.target.value));
                                              if (v) setRangeEndVerse(v);
                                            }}
                                            className="w-full bg-card border border-border rounded-xl p-2 text-xs text-foreground focus:outline-none"
                                          >
                                            <option value="">اختر...</option>
                                            {((pageViewLayout === 'double'
                                              ? [...(pages[rightPage] || []), ...(pages[leftPage] || [])]
                                              : (pages[currentPage] || [])) as any[]).map((x: any) => (
                                                <option key={x.id} value={x.id}>آية {x.ayahNumber}</option>
                                              ))}
                                          </select>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Speech Recitation Verification Panel */}
                                {currentAudio && (
                                  <div className="bento-pastel-mint border rounded-2xl p-4 space-y-3.5">
                                    <div className="flex justify-between items-center">
                                      <h4 className="text-xs font-black">تسميع الآية بالذكاء الاصطناعي</h4>
                                      {isTestingRecitation && (
                                        <button
                                          onClick={() => {
                                            stopListeningRecitation();
                                            setIsTestingRecitation(false);
                                            setTestWordsResult(null);
                                          }}
                                          className="text-[11px] font-bold underline cursor-pointer"
                                        >
                                          إلغاء
                                        </button>
                                      )}
                                    </div>

                                    {!isTestingRecitation ? (
                                      <button
                                        onClick={() => startListeningRecitation(currentAudio)}
                                        className="w-full py-2.5 rounded-full bg-primary text-primary-foreground font-black text-xs hover:opacity-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                                      >
                                        <Mic className="w-3.5 h-3.5" />
                                        <span>ابدأ التسميع الصوتي الآن</span>
                                      </button>
                                    ) : (
                                      <div className="space-y-3">
                                        <div className="p-3 bg-card rounded-xl border border-border min-h-[60px] flex items-center justify-center flex-wrap gap-1" dir="rtl">
                                          {testWordsResult ? (
                                            testWordsResult.map((w, idx) => (
                                              <span
                                                key={idx}
                                                className={cn(
                                                  "text-sm font-quran transition-colors",
                                                  w.status === 'correct' ? "text-emerald-600 dark:text-emerald-400 font-bold" : "text-red-500 line-through opacity-70"
                                                )}
                                              >
                                                {w.word}
                                              </span>
                                            ))
                                          ) : (
                                            <p className="text-muted-foreground text-xs font-bold animate-pulse">اقرأ الآية بصوتك المرتل الآن...</p>
                                          )}
                                        </div>

                                        <div className="flex items-center justify-between text-xs">
                                          <div className="flex items-center gap-2">
                                            <span className={cn("w-2 h-2 rounded-full", isListeningRecitation ? "bg-emerald-500 animate-ping" : "bg-red-500")} />
                                            <span className="text-[11px] font-bold">{isListeningRecitation ? "جاري الاستماع..." : "متوقف"}</span>
                                          </div>

                                          <div className="flex items-center gap-2">
                                            {isListeningRecitation ? (
                                              <button
                                                onClick={stopListeningRecitation}
                                                className="px-3 py-1 bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25 rounded-full text-[11px] font-black cursor-pointer"
                                              >
                                                إيقاف
                                              </button>
                                            ) : (
                                              <button
                                                onClick={() => startListeningRecitation(currentAudio)}
                                                className="px-3 py-1 bg-primary text-primary-foreground rounded-full text-[11px] font-black cursor-pointer"
                                              >
                                                تحدث مجدداً
                                              </button>
                                            )}
                                          </div>
                                        </div>

                                        {testMatchPercentage > 0 && (
                                          <div className="space-y-1">
                                            <div className="flex justify-between text-[11px] font-black">
                                              <span>نسبة التطابق:</span>
                                              <span className="tabular-nums">{testMatchPercentage}%</span>
                                            </div>
                                            <div className="w-full h-1.5 bg-card rounded-full overflow-hidden">
                                              <div className="h-full bg-primary transition-all duration-300" style={{ width: `${testMatchPercentage}%` }} />
                                            </div>
                                            {testMatchPercentage === 100 && (
                                              <p className="text-xs font-black text-center pt-1">ما شاء الله! قراءة متقنة 100% ✨</p>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* ── Ambient Focus Sounds ── */}
                                <div className="bg-muted/45 border border-border rounded-2xl p-4 space-y-3.5">
                                  <div className="flex justify-between items-center pb-2 border-b border-border/70">
                                    <h4 className="text-xs font-black text-muted-foreground">أصوات التركيز المهدئة 🌧️</h4>
                                    {activeAmbient && (
                                      <button
                                        onClick={() => setActiveAmbient(null)}
                                        className="text-[11px] text-primary font-bold hover:underline cursor-pointer"
                                      >
                                        إيقاف الكل
                                      </button>
                                    )}
                                  </div>

                                  <div className="grid grid-cols-2 gap-2">
                                    {AMBIENT_SOUNDS.map(s => {
                                      const isActive = activeAmbient === s.id;
                                      return (
                                        <button
                                          key={s.id}
                                          onClick={() => setActiveAmbient(isActive ? null : s.id)}
                                          className={cn(
                                            "p-2.5 rounded-xl text-[11px] font-black text-right transition-all flex items-center justify-between border cursor-pointer",
                                            isActive
                                              ? "bento-pastel-amber border"
                                              : "bg-card border-border text-muted-foreground hover:text-foreground"
                                          )}
                                        >
                                          <span>{s.name}</span>
                                          {isActive && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />}
                                        </button>
                                      );
                                    })}
                                  </div>

                                  {activeAmbient && (
                                    <div className="space-y-1.5 pt-2">
                                      <div className="flex justify-between items-center text-[10px] font-black text-muted-foreground">
                                        <span>حجم صوت الخلفية</span>
                                        <span className="tabular-nums">{Math.round(ambientVolume * 100)}%</span>
                                      </div>
                                      <input
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.05"
                                        value={ambientVolume}
                                        onChange={(e) => setAmbientVolume(parseFloat(e.target.value))}
                                        className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                                      />
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Pagination Control buttons at the bottom of the page */}
                          <div className="flex items-center gap-4 mt-4">
                            <button
                              disabled={pageNumbers.indexOf(currentPage) === 0}
                              onClick={() => setCurrentPage(pageNumbers[pageNumbers.indexOf(currentPage) - 1])}
                              className="w-12 h-12 rounded-full bg-card border border-border flex items-center justify-center text-foreground hover:text-primary hover:border-primary/40 transition-all disabled:opacity-30 shadow-sm cursor-pointer"
                            >
                              <ChevronRight className="w-5 h-5" />
                            </button>
                            <div className="px-6 h-12 rounded-full bg-card border border-border flex items-center justify-center font-black text-foreground text-xs tabular-nums shadow-sm">
                              {pageNumbers.indexOf(currentPage) + 1} <span className="mx-2 text-muted-foreground">/</span> {pageNumbers.length}
                            </div>
                            <button
                              disabled={pageNumbers.indexOf(currentPage) === pageNumbers.length - 1}
                              onClick={() => setCurrentPage(pageNumbers[pageNumbers.indexOf(currentPage) + 1])}
                              className="w-12 h-12 rounded-full bg-card border border-border flex items-center justify-center text-foreground hover:text-primary hover:border-primary/40 transition-all disabled:opacity-30 shadow-sm cursor-pointer"
                            >
                              <ChevronLeft className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {view === 'plan' && (
            <div className="space-y-8">
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="relative">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 relative z-10">
                  {/* Left Column: Progress & Quick Actions */}
                  <div className="lg:col-span-4 space-y-5">
                    <div className="bento-card rounded-[26px] p-7 text-center">
                      <PlanProgress percentage={memorizationStats.percentage} />
                      <div className="mt-6">
                        <h3 className="text-xl font-black text-foreground mb-1.5">تقدمك الحالي</h3>
                        <p className="text-muted-foreground text-xs font-bold leading-relaxed">
                          أنت تسير بشكل رائع! لقد أنجزت {memorizationStats.completed} سورة من أصل 114 سورة.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3 mt-6">
                        <div className="p-4 rounded-2xl bento-pastel-mint border">
                          <p className="text-[10px] font-black opacity-75 mb-1">سور محفوظة</p>
                          <p className="text-xl font-black tabular-nums">{memorizationStats.completed}</p>
                        </div>
                        <div className="p-4 rounded-2xl bento-pastel-sky border">
                          <p className="text-[10px] font-black opacity-75 mb-1">النقاط</p>
                          <p className="text-xl font-black tabular-nums">{(state.points || 0) + (memorizationStats.completed * 50)}</p>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => setIsExamOpen(true)}
                      disabled={memorizedVerses.length === 0}
                      className="w-full p-6 rounded-[24px] bento-pastel-amber border hover:opacity-95 transition-all flex items-center justify-between group disabled:opacity-45 cursor-pointer"
                    >
                      <div className="text-right">
                        <h4 className="font-black text-sm mb-1">اختبار الحفظ</h4>
                        <p className="text-xs opacity-75 font-bold">ثبت حفظك بالاختبارات</p>
                      </div>
                      <span className="w-11 h-11 rounded-2xl bg-card/60 flex items-center justify-center"><Trophy className="w-5 h-5" /></span>
                    </button>
                  </div>

                  {/* Right Column: Active Plan & Selection */}
                  <div className="lg:col-span-8 space-y-5">
                    {state.activeMemoPlan ? (
                      <div className="bento-card rounded-[26px] p-6 sm:p-8 space-y-8">
                        <div className="flex flex-col md:flex-row items-stretch justify-between gap-6">
                          <div className="text-right flex-1">
                            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bento-pastel-mint border text-xs font-black mb-4">
                              <Target className="w-3.5 h-3.5" /> الخطة الحالية
                            </div>
                            <h2 className="text-2xl sm:text-3xl font-black text-foreground mb-2">
                              {MEMO_PLANS.find(p => p.id === state.activeMemoPlan?.planId)?.label}
                            </h2>
                            <p className="text-muted-foreground text-xs sm:text-sm leading-relaxed max-w-md font-medium">
                              تتطلب هذه الخطة حفظ {MEMO_PLANS.find(p => p.id === state.activeMemoPlan?.planId)?.pagesPerDay} صفحة يومياً لإكمال المصحف كاملاً.
                            </p>
                          </div>

                          <div className="w-full md:w-72 p-6 bento-spotlight text-center flex flex-col justify-between gap-4">
                            <p className="text-[11px] font-black text-spotlight-accent relative z-10">الورد اليومي المقترح</p>
                            <h3 className="text-xl font-black text-white relative z-10">
                              صفحة {dailyWord?.page} - {dailyWord?.surah}
                            </h3>
                            <button
                              onClick={() => {
                                setView('full');
                                setViewMode('page');
                                setCurrentPage(dailyWord?.page || 1);
                              }}
                              className="w-full py-2.5 bento-lime-pill rounded-full font-black text-xs flex items-center justify-center gap-2 transition-opacity hover:opacity-95 relative z-10 cursor-pointer"
                            >
                              <span>ابدأ الآن</span>
                              <ArrowUpLeft className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="pt-6 border-t border-border">
                          <h4 className="text-xs font-black text-muted-foreground mb-4">تغيير الخطة</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                            {MEMO_PLANS.map(plan => {
                              const isActive = state.activeMemoPlan?.planId === plan.id;
                              return (
                                <button
                                  key={plan.id}
                                  onClick={() => activatePlan(plan.id)}
                                  className={cn(
                                    "p-4 rounded-2xl border transition-all text-right cursor-pointer",
                                    isActive ? "bento-pastel-mint border-primary shadow-sm" : "bg-muted/45 border-border hover:border-primary/40"
                                  )}
                                >
                                  <h5 className={cn("font-black text-xs mb-1", isActive ? "text-primary" : "text-foreground")}>{plan.label}</h5>
                                  <p className="text-[11px] text-muted-foreground font-bold">{plan.months > 0 ? `${plan.months} شهراً` : 'مخصص'}</p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bento-card rounded-[26px] p-8 sm:p-10 text-center space-y-6">
                        <Sparkles className="w-12 h-12 text-primary mx-auto opacity-60" />
                        <div>
                          <h2 className="text-2xl font-black text-foreground mb-2">ابدأ رحلتك المباركة</h2>
                          <p className="text-muted-foreground text-xs sm:text-sm max-w-md mx-auto leading-relaxed">قم باختيار الخطة التي تناسب وقتك وقدراتك لنقوم بمساعدتك في تتبع وردك اليومي ومراجعتك بانتظام.</p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
                          {MEMO_PLANS.map(plan => (
                            <button key={plan.id} onClick={() => activatePlan(plan.id)} className="bento-card p-6 text-right group cursor-pointer">
                              <div className="flex items-center justify-between mb-2">
                                <h4 className="text-foreground font-black text-base group-hover:text-primary transition-colors">{plan.label}</h4>
                                <span className="bento-arrow-btn !w-7 !h-7"><ArrowUpLeft className="w-3.5 h-3.5" /></span>
                              </div>
                              <p className="text-xs text-muted-foreground font-bold">{plan.months > 0 ? `${plan.months} شهراً` : 'خطة حرة'}</p>
                              <div className="mt-4 pt-3 border-t border-border/70 flex items-center justify-between">
                                <span className="text-sm font-black text-primary tabular-nums">{plan.pagesPerDay} <span className="text-xs text-muted-foreground font-semibold">صفحة/يوم</span></span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="bento-card p-5 flex items-center justify-between">
                        <div className="text-right">
                          <h4 className="text-foreground font-black text-sm mb-1">أوسمة الإنجاز</h4>
                          <p className="text-xs text-muted-foreground font-bold">مكافآت الاستمرار في الحفظ</p>
                        </div>
                        <div className="flex -space-x-2">
                          {[1, 2, 3].map(i => <div key={i} className="w-9 h-9 rounded-full bento-pastel-amber border flex items-center justify-center text-xs shadow-sm">🏆</div>)}
                        </div>
                      </div>
                      <div className="bento-card p-5 flex items-center justify-between">
                        <div className="text-right">
                          <h4 className="text-foreground font-black text-sm mb-1">سجل المراجعة</h4>
                          <p className="text-xs text-muted-foreground font-bold">حافظ على وردك اليومي</p>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bento-pastel-sky border flex items-center justify-center"><History className="w-5 h-5" /></div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          )}

          {view === 'radio' && (
            <div className="space-y-6 md:space-y-7 animate-in fade-in slide-in-from-bottom-5 duration-500">
              {/* Listening Analytics Bento Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" dir="rtl">
                <div className="bento-card p-5 flex items-center gap-4 group">
                  <div className="w-12 h-12 rounded-2xl bento-pastel-sky border flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-muted-foreground block font-bold">إجمالي دقائق الاستماع</span>
                    <span className="text-xl font-black text-foreground tabular-nums">{listeningMinutes} دقيقة</span>
                  </div>
                </div>

                <div className="bento-card p-5 flex items-center gap-4 group">
                  <div className="w-12 h-12 rounded-2xl bento-pastel-mint border flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-muted-foreground block font-bold">الحلقات المكتملة</span>
                    <span className="text-xl font-black text-foreground tabular-nums">{listenedEpisodeIds.length} حلقة</span>
                  </div>
                </div>

                <div className="bento-card p-5 flex items-center gap-4 group min-w-0">
                  <div className="w-12 h-12 rounded-2xl bento-pastel-amber border flex items-center justify-center shrink-0">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div className="text-right min-w-0 flex-1">
                    <span className="text-xs text-muted-foreground block font-bold">القناة الأكثر استماعاً</span>
                    <span className="text-sm font-black text-foreground truncate block">{mostListenedChannel}</span>
                  </div>
                </div>
              </div>

              {/* Top Banner Player (Spotlight Anchor) */}
              <div className="bento-spotlight p-6 md:p-8 relative overflow-hidden">
                <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-6 md:gap-8" dir="rtl">
                  {/* Left Column: Metadata & Vinyl & Play Button */}
                  <div className="flex flex-col sm:flex-row items-center gap-5 md:gap-6 lg:w-[55%] w-full">
                    <div className="relative w-28 h-28 md:w-32 md:h-32 flex items-center justify-center shrink-0">
                      <div
                        className={cn(
                          "absolute inset-0 rounded-full border border-white/15 bg-black/40 transition-all shadow-2xl flex items-center justify-center",
                          isPlayingRadio && !isRadioBuffering ? "animate-spin" : ""
                        )}
                        style={{ animationDuration: '10s', transitionDuration: '4000ms' }}
                      >
                        <div className="absolute inset-1.5 rounded-full border border-dashed border-white/15" />
                        <div className="absolute inset-4 rounded-full border border-white/10" />
                      </div>
                      <div className={cn(
                        "w-14 h-14 rounded-full bg-gradient-to-tr flex flex-col items-center justify-center border-[3px] border-white/25 shadow-xl relative z-10 overflow-hidden",
                        currentRadioStation ? currentRadioStation.color : "from-emerald-900 to-emerald-950"
                      )}>
                        {currentRadioStation && currentRadioStation.icon ? (
                          currentRadioStation.icon.startsWith('http') ? (
                            <img
                              src={currentRadioStation.icon}
                              alt={currentRadioStation.name}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-2xl">{currentRadioStation.icon}</span>
                          )
                        ) : (
                          <Radio className="w-6 h-6 text-spotlight-accent" />
                        )}
                      </div>
                    </div>

                    <div className="flex-1 text-center sm:text-right space-y-2.5 min-w-0">
                      <div className="px-3.5 py-1 rounded-full bg-white/12 border border-white/15 text-spotlight-accent text-[11px] font-black inline-flex items-center gap-2">
                        <span className={cn("w-2 h-2 rounded-full", isPlayingRadio ? "bg-spotlight-accent animate-ping" : "bg-spotlight-accent")} />
                        <span>إذاعة القرآن الكريم</span>
                      </div>

                      <div className="space-y-1">
                        {currentRadioStation ? (
                          <>
                            <h3 className="text-xl sm:text-2xl font-black text-white leading-snug truncate">{currentRadioStation.name}</h3>
                            <p className="text-white/75 text-xs font-semibold truncate">{currentRadioStation.subtitle}</p>
                          </>
                        ) : (
                          <>
                            <h3 className="text-xl sm:text-2xl font-black text-white">بانتظار اختيار محطة</h3>
                            <p className="text-white/75 text-xs sm:text-sm font-medium">اختر من بين عشرات القراء وإذاعات البث المباشر على مدار الساعة</p>
                          </>
                        )}
                      </div>

                      <div className="flex items-center justify-center sm:justify-start gap-3 pt-1">
                        {currentRadioStation && (
                          <button
                            onClick={() => handlePlayRadio(currentRadioStation)}
                            className="w-12 h-12 rounded-full bento-lime-pill flex items-center justify-center hover:opacity-95 active:scale-95 transition-all shadow-sm shrink-0 cursor-pointer"
                            aria-label={isPlayingRadio ? "إيقاف مؤقت" : "تشغيل"}
                          >
                            {isRadioBuffering ? (
                              <Loader2 className="w-5 h-5 animate-spin" />
                            ) : isPlayingRadio ? (
                              <Pause className="w-5 h-5 fill-current" />
                            ) : (
                              <Play className="w-5 h-5 fill-current" />
                            )}
                          </button>
                        )}

                        <div className="flex items-center gap-2.5 bg-black/25 border border-white/15 px-3.5 py-2 rounded-full w-full max-w-[180px]">
                          <button onClick={() => setRadioVolume(radioVolume === 0 ? 0.8 : 0)} className="text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer" aria-label="كتم الصوت">
                            {radioVolume === 0 ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-spotlight-accent" />}
                          </button>
                          <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            value={radioVolume}
                            onChange={(e) => setRadioVolume(parseFloat(e.target.value))}
                            className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-spotlight-accent"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Center Column: Real-time Visualizer & Shortcuts */}
                  <div className="flex flex-col justify-center gap-3 lg:w-[45%] w-full">
                    <div className="w-full h-16 relative overflow-hidden rounded-2xl border border-white/15 bg-black/35 group/viz">
                      <canvas ref={isAmbientScreenSaver ? null : canvasRef} className="w-full h-full" />

                      <div className="absolute top-2 left-2 z-20 flex gap-1 bg-black/60 backdrop-blur-md p-1 rounded-full border border-white/15">
                        {([
                          { id: 'columns', name: 'أعمدة' },
                          { id: 'waves', name: 'موجات' },
                          { id: 'particles', name: 'نبضات' }
                        ] as const).map(style => (
                          <button
                            key={style.id}
                            onClick={() => setVisualizerStyle(style.id)}
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10px] font-black transition-all whitespace-nowrap cursor-pointer",
                              visualizerStyle === style.id ? "bento-lime-pill" : "text-white/70 hover:text-white"
                            )}
                          >
                            {style.name}
                          </button>
                        ))}
                      </div>

                      {isRadioBuffering && (
                        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/70 text-white text-xs font-black backdrop-blur-sm">
                          <Loader2 className="w-4 h-4 animate-spin text-spotlight-accent" />
                          <span>جاري الاتصال بالبث...</span>
                        </div>
                      )}
                    </div>

                    {currentRadioStation && (
                      <div className="grid grid-cols-4 gap-2 w-full">
                        <button
                          onClick={() => setRadioQuality(prev => prev === 'high' ? 'low' : 'high')}
                          className={cn(
                            "flex flex-col items-center justify-center py-2 px-1 rounded-2xl border text-[10px] font-black transition-all active:scale-95 cursor-pointer",
                            radioQuality === 'high'
                              ? "bg-white/15 text-spotlight-accent border-white/25"
                              : "bg-black/20 text-white/75 border-white/10 hover:bg-white/10"
                          )}
                        >
                          <span className="text-xs mb-0.5">⚡</span>
                          <span className="truncate w-full text-center">{radioQuality === 'high' ? "جودة عالية" : "توفير الباقة"}</span>
                        </button>

                        <button
                          onClick={() => setIsAmbientScreenSaver(true)}
                          className="flex flex-col items-center justify-center py-2 px-1 rounded-2xl bg-black/20 text-white/85 border border-white/10 hover:bg-white/15 transition-all active:scale-95 text-[10px] font-black cursor-pointer"
                        >
                          <span className="text-xs mb-0.5">🌙</span>
                          <span className="truncate w-full text-center">الشاشة الهادئة</span>
                        </button>

                        <button
                          onClick={isRecording ? stopRecording : startRecording}
                          className={cn(
                            "flex flex-col items-center justify-center py-2 px-1 rounded-2xl border text-[10px] font-black transition-all active:scale-95 cursor-pointer",
                            isRecording
                              ? "bg-rose-500/30 text-rose-200 border-rose-400/40 animate-pulse"
                              : "bg-black/20 text-white/85 border-white/10 hover:bg-white/15"
                          )}
                        >
                          <span className="text-xs mb-0.5">{isRecording ? "🔴" : "🎙️"}</span>
                          <span className="truncate w-full text-center">{isRecording ? `${recordingDuration}ث` : "تسجيل البث"}</span>
                        </button>

                        <button
                          onClick={() => {
                            const shareUrl = `${window.location.origin}${window.location.pathname}?radio=${currentRadioStation.id}`;
                            navigator.clipboard.writeText(shareUrl);
                            setIsShareCopied(true);
                            setTimeout(() => setIsShareCopied(false), 2000);
                          }}
                          className={cn(
                            "flex flex-col items-center justify-center py-2 px-1 rounded-2xl border text-[10px] font-black transition-all active:scale-95 cursor-pointer",
                            isShareCopied
                              ? "bento-lime-pill border-transparent"
                              : "bg-black/20 text-white/85 border-white/10 hover:bg-white/15"
                          )}
                        >
                          <span className="text-xs mb-0.5">{isShareCopied ? "✓" : "🔗"}</span>
                          <span className="truncate w-full text-center">{isShareCopied ? "تم النسخ!" : "مشاركة البث"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {currentRadioStation && duration > 0 && duration !== Infinity && (
                  <div className="relative z-10 mt-5 pt-4 border-t border-white/15 space-y-2 w-full" dir="rtl">
                    <div className="flex items-center justify-between text-[11px] text-white/80 font-bold tabular-nums">
                      <span className="font-mono">{formatTime(currentTime)}</span>
                      <span className="font-mono">{formatTime(duration)}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max={duration}
                      step="1"
                      value={currentTime}
                      onChange={(e) => seekTo(parseInt(e.target.value, 10))}
                      className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-spotlight-accent"
                    />
                  </div>
                )}
              </div>

              {/* Bottom Sections Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 relative z-10">
                {/* Stations List Grid Section (lg:col-span-2) */}
                <div className="lg:col-span-2 space-y-5 flex flex-col">
                  {/* Search bar inside Radio View */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="relative group flex-1">
                      <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input
                        type="text"
                        placeholder="ابحث عن محطة بث أو اسم قارئ..."
                        value={radioSearchQuery}
                        onChange={(e) => setRadioSearchQuery(e.target.value)}
                        className="w-full h-12 bg-card border border-border rounded-full ps-11 pe-10 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary transition-all shadow-sm"
                      />
                      {radioSearchQuery && (
                        <button onClick={() => setRadioSearchQuery('')} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer" aria-label="مسح البحث">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="px-4 py-2.5 rounded-full bg-card border border-border text-xs font-black text-foreground flex items-center justify-center gap-2 shrink-0 shadow-sm tabular-nums">
                      <Radio className="w-3.5 h-3.5 text-primary" />
                      <span>{filteredStations.length} محطة</span>
                    </div>
                  </div>

                  {/* Category Selector Tabs */}
                  <div className="flex flex-wrap gap-2 pb-1" dir="rtl">
                    {[
                      { id: 'all', label: 'الكل 📻' },
                      { id: 'premium_reciters', label: 'كبار القرّاء 🎙️' },
                      { id: 'favorites', label: 'المفضلة ❤️' },
                      { id: 'history', label: 'استمعت مؤخراً ⏳' },
                      { id: 'custom', label: 'إذاعاتي الخاصة ➕' },
                      { id: 'adhkar', label: 'إذاعات الأذكار 📿' },
                      { id: 'imported', label: 'محاضرات يوتيوب المستوردة 🎥' },
                    ].map(cat => (
                      <button
                        key={cat.id}
                        onClick={() => setRadioCategory(cat.id as any)}
                        className={cn(
                          "px-4 py-2 rounded-full text-xs font-black transition-all border whitespace-nowrap active:scale-95 cursor-pointer",
                          radioCategory === cat.id
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : "bg-card text-muted-foreground border-border hover:text-foreground hover:border-primary/40"
                        )}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* Add Custom Radio Station form/trigger row */}
                  {radioCategory === 'custom' && (
                    <div className="bento-card p-4 sm:p-5 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-black text-foreground">أضف إذاعة جديدة مخصصة:</span>
                        <button
                          onClick={() => setIsAddCustomRadioOpen(!isAddCustomRadioOpen)}
                          className="px-3.5 py-1.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-[11px] font-black hover:bg-primary/20 transition-all"
                        >
                          {isAddCustomRadioOpen ? "إخفاء الاستمارة ✖" : "فتح الاستمارة ➕"}
                        </button>
                      </div>

                      {isAddCustomRadioOpen && (
                        <div className="space-y-4 pt-3 border-t border-border">
                          {/* Toggle Mode */}
                          <div className="flex border-b border-border pb-2 mb-1 gap-4">
                            <button
                              type="button"
                              onClick={() => setCustomImportMode('single')}
                              className={cn(
                                "text-xs font-black pb-1.5 border-b-2 transition-all",
                                customImportMode === 'single' ? "text-primary border-primary" : "text-muted-foreground border-transparent hover:text-foreground"
                              )}
                            >
                              إضافة إذاعة منفردة 📻
                            </button>
                            <button
                              type="button"
                              onClick={() => setCustomImportMode('youtube_channel')}
                              className={cn(
                                "text-xs font-black pb-1.5 border-b-2 transition-all",
                                customImportMode === 'youtube_channel' ? "text-primary border-primary" : "text-muted-foreground border-transparent hover:text-foreground"
                              )}
                            >
                              استيراد قناة يوتيوب كاملة كأصوات 🎥
                            </button>
                          </div>

                          {customImportMode === 'single' ? (
                            <div className="space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <input
                                  type="text"
                                  placeholder="اسم الإذاعة (مثال: إذاعة القارئ فلان)"
                                  value={customRadioName}
                                  onChange={(e) => setCustomRadioName(e.target.value)}
                                  className="bg-muted/40 border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-primary/40 focus:bg-background transition-all"
                                />
                                <input
                                  type="text"
                                  placeholder="رابط البث المباشر (URL) أو رابط يوتيوب"
                                  value={customRadioUrl}
                                  onChange={(e) => setCustomRadioUrl(e.target.value)}
                                  className="bg-muted/40 border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-primary/40 focus:bg-background transition-all text-left"
                                  dir="ltr"
                                />
                              </div>
                              <p className="text-[11px] text-muted-foreground text-right leading-relaxed font-semibold">
                                💡 يمكنك إدخال رابط بث مباشر أو فيديو من يوتيوب، وسنقوم بتشغيل الصوت منه تلقائياً كبث مباشر صوتي!
                              </p>
                              <div className="flex flex-wrap gap-2 justify-end items-center">
                                <div className="flex gap-1.5 items-center bg-muted/40 border border-border rounded-xl px-3 py-1.5 text-xs">
                                  <span className="text-muted-foreground font-bold">أيقونة:</span>
                                  {['📻', '🕌', '🌙', '📖', '🎙️', '🌟', '🛡️'].map(emoji => (
                                    <button
                                      key={emoji}
                                      type="button"
                                      onClick={() => setCustomRadioIcon(emoji)}
                                      className={cn(
                                        "p-1 rounded-lg text-sm transition-all hover:bg-muted",
                                        customRadioIcon === emoji ? "bg-primary/15 ring-1 ring-primary/30 scale-110" : ""
                                      )}
                                    >
                                      {emoji}
                                    </button>
                                  ))}
                                </div>
                                <button
                                  onClick={() => {
                                    if (!customRadioName.trim() || !customRadioUrl.trim()) {
                                      alert('الرجاء تعبئة جميع الحقول');
                                      return;
                                    }
                                    if (!customRadioUrl.startsWith('http://') && !customRadioUrl.startsWith('https://')) {
                                      alert('رابط البث يجب أن يبدأ بـ http:// أو https://');
                                      return;
                                    }
                                    
                                    const newStation: RadioStation = {
                                      id: `custom_${Date.now()}`,
                                      name: customRadioName.trim(),
                                      subtitle: 'إذاعة مخصصة بواسطة المستخدم',
                                      url: customRadioUrl.trim(),
                                      icon: customRadioIcon,
                                      color: 'from-violet-500/20 to-violet-950/40',
                                      borderColor: 'border-violet-500/30',
                                      textColor: 'text-violet-400'
                                    };
                                    
                                    setCustomRadioStations(prev => {
                                      const next = [newStation, ...prev];
                                      localStorage.setItem('quran_custom_radios', JSON.stringify(next));
                                      return next;
                                    });
                                    
                                    setCustomRadioName('');
                                    setCustomRadioUrl('');
                                    setIsAddCustomRadioOpen(false);
                                  }}
                                  className="px-5 py-2 rounded-full bg-primary text-primary-foreground font-black text-xs hover:bg-primary/90 transition-all shadow-sm active:scale-95"
                                >
                                  حفظ الإذاعة 💾
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <div className="flex flex-col gap-1.5">
                                <input
                                  type="text"
                                  placeholder="رابط القناة (مثل: https://www.youtube.com/@ChannelName)"
                                  value={channelImportUrl}
                                  onChange={(e) => setChannelImportUrl(e.target.value)}
                                  className="bg-muted/40 border border-border rounded-xl px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-primary/40 focus:bg-background transition-all text-left"
                                  dir="ltr"
                                />
                              </div>
                              <p className="text-[11px] text-muted-foreground text-right leading-relaxed font-semibold">
                                💡 الصق رابط قناة يوتيوب، وسيقوم النظام بجلب كافة فيديوهاتها واستيرادها كقنوات صوتية مخصصة مع معلومات القناة وشعارها (Logo).
                              </p>
                              <div className="flex gap-2 justify-end">
                                <button
                                  disabled={isImportingChannel}
                                  onClick={async () => {
                                    if (!channelImportUrl.trim()) {
                                      alert('الرجاء إدخال رابط القناة');
                                      return;
                                    }
                                    setIsImportingChannel(true);
                                    try {
                                      const response = await fetch('/api/youtube-import', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ url: channelImportUrl.trim() }),
                                      });

                                      const data = await response.json();
                                      if (!response.ok) throw new Error(data.message || 'فشل في جلب القناة');

                                      const channelInfo = data.channelInfo;
                                      const videos = data.videos || [];
                                      const shorts = data.shorts || [];
                                      const allFetched = [...videos, ...shorts];

                                      if (allFetched.length === 0) {
                                        alert('لم يتم العثور على أي فيديوهات في هذه القناة');
                                        return;
                                      }

                                      const channelId = channelInfo.id || `yt_channel_${Date.now()}`;
                                      const newStations: RadioStation[] = allFetched.map((video) => ({
                                        id: `custom_yt_${video.videoId}`,
                                        name: video.title,
                                        subtitle: channelInfo.name,
                                        url: `https://www.youtube.com/watch?v=${video.videoId}`,
                                        icon: channelInfo.imageUrl || '📻',
                                        color: 'from-emerald-500/20 to-emerald-950/40',
                                        borderColor: 'border-emerald-500/30',
                                        textColor: 'text-emerald-400',
                                        channelId: channelId,
                                        publishedAt: video.publishedAt
                                      }));

                                      setCustomRadioStations(prev => {
                                        const existingIds = new Set(prev.map(s => s.id));
                                        const filteredNew = newStations.filter(s => !existingIds.has(s.id));
                                        const next = [...filteredNew, ...prev];
                                        localStorage.setItem('quran_custom_radios', JSON.stringify(next));
                                        return next;
                                      });

                                      const newChannel = {
                                        id: channelId,
                                        name: channelInfo.name,
                                        description: channelInfo.description || '',
                                        imageUrl: channelInfo.imageUrl || '📻',
                                        videoCount: allFetched.length
                                      };

                                      setImportedChannels(prev => {
                                        const next = [newChannel, ...prev.filter(c => c.id !== channelId)];
                                        localStorage.setItem('quran_imported_channels', JSON.stringify(next));
                                        setSelectedImportedChannelId(channelId);
                                        return next;
                                      });

                                      alert(`تم استيراد ${newStations.length} فيديو كصوت بنجاح من قناة "${channelInfo.name}"!`);
                                      setChannelImportUrl('');
                                      setIsAddCustomRadioOpen(false);
                                    } catch (err: any) {
                                      alert(err.message || 'حدث خطأ أثناء استيراد القناة');
                                    } finally {
                                      setIsImportingChannel(false);
                                    }
                                  }}
                                  className="px-5 py-2.5 rounded-full bg-primary text-primary-foreground font-black text-xs hover:bg-primary/90 transition-all shadow-sm active:scale-95 flex items-center gap-1.5"
                                >
                                  {isImportingChannel ? (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      جاري استيراد القناة...
                                    </>
                                  ) : (
                                    'بدء الاستيراد كأصوات 📥'
                                  )}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Stations Grid */}
                  {radioCategory === 'custom' ? (
                    <div className="space-y-6 animate-in fade-in duration-300">
                      {/* Channels list grid */}
                      {importedChannels.length > 0 || customRadioStations.some(s => !s.channelId) ? (
                        <div className="space-y-3 mb-4 text-right" dir="rtl">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse" />
                            <h3 className="text-xs font-black text-foreground">قنوات البودكاست والإذاعات الخاصة بك</h3>
                          </div>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pb-2" dir="rtl">
                            {/* Manual custom stations virtual card */}
                            {customRadioStations.some(s => !s.channelId) && (() => {
                              const manualStations = customRadioStations.filter(s => !s.channelId);
                              const totalCount = manualStations.length;
                              const completedCount = manualStations.filter(s => listenedEpisodeIds.includes(s.id)).length;
                              const progressPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
                              const isActive = selectedImportedChannelId === 'independent_custom';
                              return (
                                <div
                                  onClick={() => setSelectedImportedChannelId('independent_custom')}
                                  className={cn(
                                    "bento-card relative flex flex-col justify-between p-5 cursor-pointer transition-all duration-300 group min-h-[140px] overflow-hidden",
                                    isActive
                                      ? "border-primary ring-2 ring-primary/20 bg-primary/[0.04]"
                                      : "hover:border-primary/30"
                                  )}
                                >
                                  <div className="flex gap-3.5 items-start relative z-10">
                                    <div className="w-13 h-13 rounded-2xl overflow-hidden shrink-0 border border-border bg-muted/50 flex items-center justify-center text-2xl">
                                      📻
                                    </div>
                                    <div className="flex-1 text-right min-w-0">
                                      <h4 className="font-black text-sm text-foreground group-hover:text-primary leading-snug truncate transition-colors">إذاعات وقنوات أخرى</h4>
                                      <p className="text-[11px] text-muted-foreground mt-1 font-medium line-clamp-2 leading-relaxed">
                                        الإذاعات والبث المباشر التي قمت بإضافتها بشكل يدوي منفرد.
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between mt-4 relative z-10 pt-3 border-t border-border">
                                    <span className="text-[10px] text-muted-foreground font-bold">مضافة يدوياً</span>
                                    <div className="text-right">
                                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                                        {completedCount}/{totalCount} مكتمل
                                      </p>
                                      {totalCount > 0 && (
                                        <div className="w-20 h-1.5 bg-muted rounded-full mt-1.5 overflow-hidden">
                                          <div className="h-full bg-primary transition-all duration-500 rounded-full" style={{ width: `${progressPercentage}%` }} />
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Imported Channels Cards */}
                            {importedChannels.map(channel => {
                              const isActive = selectedImportedChannelId === channel.id;
                              const channelEpisodesList = customRadioStations.filter(s => s.channelId === channel.id);
                              const totalCount = channelEpisodesList.length;
                              const completedCount = channelEpisodesList.filter(s => listenedEpisodeIds.includes(s.id)).length;
                              const progressPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
                              return (
                                <div
                                  key={channel.id}
                                  onClick={() => setSelectedImportedChannelId(channel.id)}
                                  title={channel.description}
                                  className={cn(
                                    "bento-card relative flex flex-col justify-between p-5 cursor-pointer transition-all duration-300 group min-h-[140px] overflow-hidden",
                                    isActive
                                      ? "border-primary ring-2 ring-primary/20 bg-primary/[0.04]"
                                      : "hover:border-primary/30"
                                  )}
                                >
                                  <div className="flex gap-3.5 items-start relative z-10">
                                    <div className="w-13 h-13 rounded-2xl overflow-hidden shrink-0 border border-border bg-muted">
                                      <img src={channel.imageUrl} alt={channel.name} loading="lazy" decoding="async" className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" />
                                    </div>
                                    <div className="flex-1 text-right min-w-0">
                                      <h4 className="font-black text-sm text-foreground group-hover:text-primary leading-snug truncate transition-colors">{channel.name}</h4>
                                      <p className="text-[11px] text-muted-foreground mt-1 font-medium line-clamp-2 leading-relaxed">
                                        {channel.description || "لا يوجد وصف متوفر لهذه القناة"}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between mt-4 relative z-10 pt-3 border-t border-border">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (confirm(`هل أنت متأكد من حذف القناة "${channel.name}" وكل حلقاتها؟`)) {
                                          setImportedChannels(prev => {
                                            const next = prev.filter(c => c.id !== channel.id);
                                            localStorage.setItem('quran_imported_channels', JSON.stringify(next));
                                            if (selectedImportedChannelId === channel.id) {
                                              setSelectedImportedChannelId(next.length > 0 ? next[0].id : null);
                                            }
                                            return next;
                                          });
                                          setCustomRadioStations(prev => {
                                            const next = prev.filter(s => s.channelId !== channel.id);
                                            localStorage.setItem('quran_custom_radios', JSON.stringify(next));
                                            return next;
                                          });
                                        }
                                      }}
                                      className="text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500 hover:text-white border border-rose-500/20 px-2.5 py-1 rounded-full transition-all"
                                      title="حذف القناة"
                                    >
                                      حذف القناة 🗑
                                    </button>
                                    <div className="text-right">
                                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                                        {completedCount}/{totalCount} مكتمل
                                      </p>
                                      {totalCount > 0 && (
                                        <div className="w-20 h-1.5 bg-muted rounded-full mt-1.5 overflow-hidden">
                                          <div className="h-full bg-primary transition-all duration-500 rounded-full" style={{ width: `${progressPercentage}%` }} />
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}

                      {/* Episode list for selected channel */}
                      {selectedImportedChannelId ? (
                        <div className="space-y-4 text-right animate-in fade-in duration-300" dir="rtl">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
                            <div className="flex items-center gap-2 flex-wrap">
                              <BookOpen className="w-4 h-4 text-primary" />
                              <h4 className="text-xs font-black text-foreground">
                                حلقات البودكاست لـ: <span className="text-primary">{
                                  selectedImportedChannelId === 'independent_custom' 
                                    ? 'إذاعات أخرى' 
                                    : (importedChannels.find(c => c.id === selectedImportedChannelId)?.name || '')
                                }</span>
                              </h4>
                              <span className="text-[10px] font-bold bg-muted border border-border px-2.5 py-0.5 rounded-full text-muted-foreground tabular-nums">
                                {filteredChannelEpisodes.length} حلقة
                              </span>
                            </div>

                            {/* Control Bar: Search & Sort */}
                            <div className="flex items-center gap-2.5">
                              <div className="relative">
                                <Search className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                                <input
                                  type="text"
                                  placeholder="بحث في الحلقات..."
                                  value={episodeSearchQuery}
                                  onChange={(e) => setEpisodeSearchQuery(e.target.value)}
                                  className="bg-muted/40 border border-border rounded-xl pr-8 pl-7 py-1.5 text-[11px] text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-primary/40 focus:bg-background transition-all w-40 sm:w-48 text-right"
                                  dir="rtl"
                                />
                                {episodeSearchQuery && (
                                  <button
                                    onClick={() => setEpisodeSearchQuery('')}
                                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>

                              <button
                                onClick={() => setEpisodeSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
                                className="px-3 py-1.5 rounded-xl bg-muted/40 border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-all flex items-center gap-1.5"
                                title={episodeSortOrder === 'desc' ? "الترتيب: الأحدث أولاً" : "الترتيب: الأقدم أولاً"}
                              >
                                <ArrowUpDown className="w-3.5 h-3.5" />
                                <span className="text-[10px] font-bold hidden sm:inline">
                                  {episodeSortOrder === 'desc' ? "الأحدث" : "الأقدم"}
                                </span>
                              </button>
                            </div>
                          </div>

                          {/* Bulk Actions Bar */}
                          <div className="flex flex-wrap items-center justify-between gap-2 bento-card bg-muted/30 p-3">
                            {selectedEpisodeIds.length > 0 ? (
                              <div className="flex items-center gap-2 flex-wrap">
                                <button
                                  onClick={() => {
                                    if (confirm(`هل أنت متأكد من حذف ${selectedEpisodeIds.length} حلقة محددة؟`)) {
                                      setCustomRadioStations(prev => {
                                        const next = prev.filter(s => !selectedEpisodeIds.includes(s.id));
                                        localStorage.setItem('quran_custom_radios', JSON.stringify(next));
                                        return next;
                                      });
                                      setSelectedEpisodeIds([]);
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 hover:bg-rose-500 hover:text-white transition-all text-xs font-bold flex items-center gap-1.5"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  حذف المحدد ({selectedEpisodeIds.length})
                                </button>

                                <button
                                  onClick={() => {
                                    setListenedEpisodeIds(prev => {
                                      const next = [...new Set([...prev, ...selectedEpisodeIds])];
                                      localStorage.setItem('quran_listened_episodes', JSON.stringify(next));
                                      return next;
                                    });
                                    setSelectedEpisodeIds([]);
                                  }}
                                  className="px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white transition-all text-xs font-bold flex items-center gap-1"
                                >
                                  حفظ كمكتمل ✔
                                </button>

                                <button
                                  onClick={() => {
                                    setListenedEpisodeIds(prev => {
                                      const next = prev.filter(id => !selectedEpisodeIds.includes(id));
                                      localStorage.setItem('quran_listened_episodes', JSON.stringify(next));
                                      return next;
                                    });
                                    setSelectedEpisodeIds([]);
                                  }}
                                  className="px-3 py-1.5 rounded-full bg-background border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-all text-xs font-bold flex items-center gap-1"
                                >
                                  إلغاء كمكتمل ✖
                                </button>

                                <button
                                  onClick={() => setSelectedEpisodeIds([])}
                                  className="text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1.5 font-bold"
                                >
                                  إلغاء التحديد
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => {
                                  if (confirm('هل أنت متأكد من حذف جميع حلقات هذه القناة؟')) {
                                    setCustomRadioStations(prev => {
                                      const next = prev.filter(s => s.channelId !== selectedImportedChannelId);
                                      localStorage.setItem('quran_custom_radios', JSON.stringify(next));
                                      return next;
                                    });
                                    setSelectedEpisodeIds([]);
                                  }
                                }}
                                className="text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500 hover:text-white border border-rose-500/20 px-3 py-1.5 rounded-full transition-all"
                              >
                                حذف جميع الحلقات 🗑
                              </button>
                            )}

                            {/* Select All Checkbox */}
                            <label className="flex items-center gap-2 cursor-pointer select-none">
                              <span className="text-xs font-bold text-muted-foreground">تحديد الكل</span>
                              <input
                                type="checkbox"
                                checked={filteredChannelEpisodes.length > 0 && selectedEpisodeIds.length === filteredChannelEpisodes.length}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedEpisodeIds(filteredChannelEpisodes.map(s => s.id));
                                  } else {
                                    setSelectedEpisodeIds([]);
                                  }
                                }}
                                className="w-4 h-4 rounded border-border accent-primary cursor-pointer"
                              />
                            </label>
                          </div>

                          <div className="flex flex-col gap-2.5 max-h-[480px] overflow-y-auto pe-1 no-scrollbar">
                            {filteredChannelEpisodes.map(station => {
                              const isCurrent = currentRadioStation?.id === station.id;
                              const isPlayingThis = isCurrent && isPlayingRadio;
                              const isFav = favoriteRadioIds.includes(station.id);
                              const isListened = listenedEpisodeIds.includes(station.id);
                              const ytId = getYoutubeId(station.url);
                              return (
                                <div
                                  key={station.id}
                                  onClick={() => handlePlayRadio(station)}
                                  className={cn(
                                    "bento-card flex items-center justify-between gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 cursor-pointer transition-all duration-300 group",
                                    isCurrent
                                      ? "border-primary ring-2 ring-primary/20 bg-primary/[0.04]"
                                      : "hover:border-primary/30",
                                    isListened && !isCurrent && "opacity-75 hover:opacity-100"
                                  )}
                                >
                                  {/* Selection Checkbox */}
                                  <div className="ms-1" onClick={(e) => e.stopPropagation()}>
                                    <input
                                      type="checkbox"
                                      checked={selectedEpisodeIds.includes(station.id)}
                                      onChange={(e) => {
                                        setSelectedEpisodeIds(prev => 
                                          e.target.checked 
                                            ? [...prev, station.id] 
                                            : prev.filter(id => id !== station.id)
                                        );
                                      }}
                                      className="w-4 h-4 rounded border-border accent-primary cursor-pointer"
                                    />
                                  </div>

                                  {/* Play Button */}
                                  <div className={cn(
                                    "w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all duration-300",
                                    isCurrent
                                      ? "bg-primary text-primary-foreground shadow-sm scale-105"
                                      : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-105"
                                  )}>
                                    {isPlayingThis
                                      ? <Pause className="w-4 h-4 fill-current" />
                                      : <Play className="w-4 h-4 fill-current translate-x-[1px]" />
                                    }
                                  </div>

                                  {/* Title & Date */}
                                  <div className="flex-1 text-right min-w-0 px-1">
                                    <div className="flex items-center gap-1.5 justify-start">
                                      <p className={cn(
                                        "font-bold text-xs leading-snug truncate",
                                        isCurrent ? "text-primary" : "text-foreground group-hover:text-primary transition-colors"
                                      )}>
                                        {station.name}
                                      </p>
                                      {isListened && (
                                        <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full shrink-0">
                                          مكتمل ✔
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[10px] text-muted-foreground font-semibold mt-1">
                                      {station.publishedAt ? formatArabicDate(station.publishedAt) : "بث مخصص"}
                                    </p>
                                  </div>

                                  {/* Thumbnail/Logo */}
                                  <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-border relative bg-muted/40">
                                    {(() => {
                                      const thumbnail = ytId 
                                        ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` 
                                        : (station.icon && (station.icon.startsWith('http://') || station.icon.startsWith('https://')) ? station.icon : null);
                                      if (thumbnail) {
                                        return <img src={thumbnail} alt={station.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />;
                                      }
                                      return (
                                        <div className="w-full h-full flex items-center justify-center text-xl">
                                          {station.icon || '📻'}
                                        </div>
                                      );
                                    })()}
                                  </div>

                                  {/* Actions panel */}
                                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                    {/* Mark as Listened Button */}
                                    <button
                                      onClick={() => {
                                        setListenedEpisodeIds(prev => {
                                          const next = prev.includes(station.id) 
                                            ? prev.filter(id => id !== station.id) 
                                            : [...prev, station.id];
                                          localStorage.setItem('quran_listened_episodes', JSON.stringify(next));
                                          return next;
                                        });
                                      }}
                                      className={cn(
                                        "w-8 h-8 rounded-full flex items-center justify-center transition-all z-10 shrink-0",
                                        isListened
                                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                          : "hover:bg-muted text-muted-foreground hover:text-foreground"
                                      )}
                                      title={isListened ? "إلغاء الحفظ كمكتمل" : "حفظ كمكتمل"}
                                    >
                                      <CheckCircle2 className="w-4 h-4" />
                                    </button>

                                    {/* Download button (Only for youtube videos) */}
                                    {ytId && (
                                      <a
                                        href={`/api/download?videoId=${ytId}&itag=140`}
                                        download
                                        className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-primary/10 text-muted-foreground hover:text-primary transition-all z-10 shrink-0"
                                        title="تحميل الملف الصوتي (MP3)"
                                      >
                                        <Download className="w-4 h-4" />
                                      </a>
                                    )}

                                    {/* Favorite */}
                                    <button
                                      onClick={(e) => toggleFavoriteRadio(station.id, e)}
                                      className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-muted transition-all z-10 shrink-0 group/fav"
                                      title="إضافة إلى المفضلة"
                                    >
                                      <Heart
                                        className={cn(
                                          "w-4 h-4 transition-all duration-300 transform group-hover/fav:scale-110",
                                          isFav
                                            ? "text-rose-500 fill-rose-500"
                                            : "text-muted-foreground group-hover:text-foreground"
                                        )}
                                      />
                                    </button>

                                    {/* Delete Button */}
                                    <button
                                      onClick={() => {
                                        if (confirm('هل أنت متأكد من حذف هذه الحلقة؟')) {
                                          setCustomRadioStations(prev => {
                                            const next = prev.filter(s => s.id !== station.id);
                                            localStorage.setItem('quran_custom_radios', JSON.stringify(next));
                                            return next;
                                          });
                                          if (currentRadioStation?.id === station.id) {
                                            stopRadio();
                                          }
                                        }
                                      }}
                                      className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-rose-500/10 text-rose-500/70 hover:text-rose-600 dark:hover:text-rose-400 transition-all z-10 shrink-0 group/del"
                                      title="حذف الحلقة"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}

                            {filteredChannelEpisodes.length === 0 && (
                              <div className="bento-card py-16 text-center text-muted-foreground">
                                <Search className="w-10 h-10 mx-auto opacity-30 mb-3" />
                                <p className="text-xs font-bold">لم نجد أي حلقات تطابق بحثك</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="bento-card py-16 text-center text-muted-foreground">
                          <Radio className="w-10 h-10 mx-auto opacity-30 mb-3" />
                          <p className="text-xs font-bold">الرجاء تحديد قناة لعرض الحلقات</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[600px] overflow-y-auto pe-1 no-scrollbar" dir="rtl">
                      {filteredStations.map(station => {
                        const isCurrent = currentRadioStation?.id === station.id;
                        const isPlayingThis = isCurrent && isPlayingRadio;
                        const isFav = favoriteRadioIds.includes(station.id);
                        return (
                          <div
                            key={station.id}
                            onClick={() => handlePlayRadio(station)}
                            className={cn(
                              "bento-card flex items-center justify-between gap-3 p-3.5 cursor-pointer group",
                              isCurrent
                                ? "bg-primary/10 border-primary/45 shadow-sm"
                                : "hover:-translate-y-0.5"
                            )}
                          >
                            {/* Icon */}
                            <div className={cn(
                              "w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 overflow-hidden border transition-transform duration-300 group-hover:scale-105",
                              isCurrent ? "bento-pastel-mint" : "bg-muted border-border"
                            )}>
                              {station.icon && (station.icon.startsWith('http://') || station.icon.startsWith('https://')) ? (
                                <img src={station.icon} alt={station.name} loading="lazy" decoding="async" className="w-full h-full object-cover rounded-2xl" />
                              ) : (
                                station.icon
                              )}
                            </div>

                            {/* Name */}
                            <div className="flex-1 text-right min-w-0">
                              <p className={cn(
                                "font-bold text-sm leading-snug truncate",
                                isCurrent ? "text-primary" : "text-foreground group-hover:text-primary transition-colors"
                              )}>
                                {station.name}
                              </p>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className={cn(
                                  "w-1.5 h-1.5 rounded-full shrink-0",
                                  isPlayingThis ? "bg-emerald-500 animate-ping" : isCurrent && isRadioBuffering ? "bg-amber-500 animate-pulse" : "bg-muted-foreground/40"
                                )} />
                                <p className={cn(
                                  "text-[11px] font-semibold truncate",
                                  isPlayingThis ? "text-emerald-600 dark:text-emerald-400" : isCurrent && isRadioBuffering ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"
                                )}>
                                  {isPlayingThis ? "البث نشط الآن" : isCurrent && isRadioBuffering ? "جاري التوصيل..." : "بث مباشر"}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={(e) => toggleFavoriteRadio(station.id, e)}
                                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-muted transition-all z-10 shrink-0 group/fav cursor-pointer"
                                title="إضافة إلى المفضلة"
                                aria-label="إضافة إلى المفضلة"
                              >
                                <Heart
                                  className={cn(
                                    "w-4 h-4 transition-all duration-300 transform group-hover/fav:scale-110",
                                    isFav
                                      ? "text-rose-500 fill-rose-500"
                                      : "text-muted-foreground group-hover/fav:text-foreground"
                                  )}
                                />
                              </button>

                              {station.id.startsWith('custom_') && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (confirm('هل أنت متأكد من حذف هذه الإذاعة المخصصة؟')) {
                                      setCustomRadioStations(prev => {
                                        const next = prev.filter(s => s.id !== station.id);
                                        localStorage.setItem('quran_custom_radios', JSON.stringify(next));
                                        return next;
                                      });
                                      if (currentRadioStation?.id === station.id) {
                                        stopRadio();
                                      }
                                    }
                                  }}
                                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-rose-500/15 text-rose-500 transition-all z-10 shrink-0 cursor-pointer"
                                  title="حذف الإذاعة"
                                  aria-label="حذف الإذاعة"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}

                              <div className={cn(
                                "w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all duration-300",
                                isCurrent
                                  ? "bento-lime-pill scale-105"
                                  : "bg-muted text-foreground group-hover:bg-primary group-hover:text-primary-foreground"
                              )}>
                                {isPlayingThis
                                  ? <Pause className="w-4 h-4 fill-current" />
                                  : <Play className="w-4 h-4 fill-current translate-x-[1px]" />
                                }
                              </div>
                            </div>
                          </div>
                        );
                      })}

                    {isLoadingRadios && (
                      <div className="col-span-full py-20 text-center text-muted-foreground">
                        <Loader2 className="w-10 h-10 mx-auto mb-4 animate-spin text-primary" />
                        <p className="text-sm font-bold text-foreground">جاري تحميل محطات الإذاعة...</p>
                        <p className="text-xs text-muted-foreground mt-1">يتصل بـ mp3quran.net</p>
                      </div>
                    )}

                    {!isLoadingRadios && filteredStations.length === 0 && (
                      <div className="col-span-full py-20 text-center text-muted-foreground">
                        <Radio className="w-12 h-12 mx-auto opacity-30 mb-4" />
                        <p className="text-sm font-bold text-foreground">لم نجد محطة بث تطابق بحثك</p>
                        <p className="text-xs text-muted-foreground mt-1">تأكد من إدخال اسم القارئ بشكل صحيح</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

                {/* Sidebar (lg:col-span-1): Analytics & Ambient focus mixer */}
                <div className="lg:col-span-1 space-y-5 flex flex-col">
                  {/* Playback Tools Card (Sleep Timer & Alarm) */}
                  <div className="bento-card p-5 space-y-4 text-right" dir="rtl">
                    <div className="flex items-center justify-between pb-3 border-b border-border">
                      <h4 className="text-sm font-black text-foreground flex items-center gap-2">
                        <span>⏰ مؤقت النوم والتشغيل</span>
                      </h4>
                      <span className="text-[11px] font-black bento-pastel-mint border px-2.5 py-0.5 rounded-full">الأدوات</span>
                    </div>

                    <div className="space-y-3.5">
                      {/* Sleep Timer */}
                      <div className="bg-muted/45 border border-border rounded-2xl p-4 flex flex-col justify-between gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-foreground">⏳ مؤقت النوم</span>
                          {sleepTimerMinutes && <span className="text-[10px] font-black bento-pastel-mint border px-2 py-0.5 rounded-full">نشط</span>}
                        </div>

                        {sleepTimerMinutes ? (
                          <div className="flex flex-col items-center justify-center py-2">
                            <span className="text-3xl font-black text-primary tracking-wider font-mono tabular-nums">
                              {Math.floor(sleepTimerRemaining / 60)}:{String(sleepTimerRemaining % 60).padStart(2, '0')}
                            </span>
                            <button
                              onClick={cancelSleepTimer}
                              className="mt-2 text-xs font-bold text-rose-500 hover:underline cursor-pointer"
                            >
                              إلغاء المؤقت ✖
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <div className="flex gap-2">
                              <input
                                type="number"
                                placeholder="دقائق"
                                value={customTimerMinutes}
                                onChange={(e) => setCustomTimerMinutes(e.target.value)}
                                className="w-20 bg-card border border-border rounded-full px-2.5 py-2 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary text-center"
                                min="1"
                              />
                              <button
                                onClick={() => {
                                  const mins = parseInt(customTimerMinutes);
                                  if (mins > 0) {
                                    startSleepTimer(mins);
                                    setCustomTimerMinutes('');
                                  }
                                }}
                                className="flex-1 py-2 rounded-full bg-primary text-primary-foreground font-black text-xs hover:opacity-95 transition-all cursor-pointer"
                              >
                                تفعيل ⚡
                              </button>
                            </div>
                            <div className="grid grid-cols-4 gap-1.5">
                              {[15, 30, 45, 60].map(mins => (
                                <button
                                  key={mins}
                                  onClick={() => startSleepTimer(mins)}
                                  className="py-1.5 rounded-full bg-card text-foreground text-xs font-black hover:text-primary hover:border-primary/40 transition-all border border-border cursor-pointer tabular-nums"
                                >
                                  {mins}د
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Scheduled Alarm */}
                      <div className="bg-muted/45 border border-border rounded-2xl p-4 flex flex-col justify-between gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-foreground">🔔 تشغيل تلقائي</span>
                          {isAlarmEnabled && <span className="text-[10px] font-black bento-pastel-mint border px-2 py-0.5 rounded-full">مفعل</span>}
                        </div>

                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <input
                              type="time"
                              value={alarmTime}
                              onChange={(e) => {
                                setAlarmTime(e.target.value);
                                localStorage.setItem('quran_radio_alarm_time', e.target.value);
                              }}
                              className="w-28 bg-card border border-border rounded-full px-2.5 py-2 text-xs text-foreground outline-none focus:border-primary text-center font-mono"
                            />
                            <button
                              onClick={() => {
                                const nextVal = !isAlarmEnabled;
                                setIsAlarmEnabled(nextVal);
                                localStorage.setItem('quran_radio_alarm_enabled', String(nextVal));
                                if (nextVal && currentRadioStation) {
                                  setAlarmStationId(currentRadioStation.id);
                                  localStorage.setItem('quran_radio_alarm_station', currentRadioStation.id);
                                }
                              }}
                              className={cn(
                                "flex-1 py-2 rounded-full font-black text-xs transition-all cursor-pointer",
                                isAlarmEnabled ? "bento-pastel-peach border" : "bg-primary text-primary-foreground hover:opacity-95"
                              )}
                            >
                              {isAlarmEnabled ? "إلغاء" : "جدولة"}
                            </button>
                          </div>
                          <p className="text-[11px] text-muted-foreground text-center leading-tight">
                            {isAlarmEnabled ? `يعمل تلقائياً الساعة ${alarmTime}` : "جدول موعد لتشغيل الإذاعة تلقائياً"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                  {/* Listening Analytics Dashboard Card */}
                  <div className="bento-card p-5 space-y-4 text-right" dir="rtl">
                    <div className="flex items-center justify-between pb-3 border-b border-border">
                      <h4 className="text-sm font-black text-foreground flex items-center gap-2">
                        <span>📊 الهدف اليومي والحسنات</span>
                      </h4>
                      <span className="text-[11px] font-black bento-pastel-sky border px-2.5 py-0.5 rounded-full">مباشر</span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="bento-pastel-sky border rounded-2xl p-4 text-center">
                        <span className="text-xl font-black block tabular-nums">{listeningMinutes}</span>
                        <span className="text-[11px] font-bold block mt-1 opacity-80">دقائق الاستماع</span>
                      </div>
                      <div className="bento-pastel-mint border rounded-2xl p-4 text-center">
                        <span className="text-xl font-black block tabular-nums">+{listeningMinutes * 10}</span>
                        <span className="text-[11px] font-bold block mt-1 opacity-80">حسنات تقديرية</span>
                      </div>
                    </div>

                    <div className="bg-muted/45 border border-border rounded-2xl p-4 space-y-2.5">
                      <div className="flex justify-between text-xs text-foreground font-bold">
                        <span>الهدف اليومي: 30 دقيقة</span>
                        <span className="text-primary tabular-nums">{Math.min(100, Math.round((listeningMinutes / 30) * 100))}%</span>
                      </div>
                      <div className="w-full h-2 bg-card rounded-full overflow-hidden border border-border">
                        <div
                          className="h-full bg-primary transition-all duration-500 rounded-full"
                          style={{ width: `${Math.min(100, (listeningMinutes / 30) * 100)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground text-center font-semibold pt-0.5">
                        {listeningMinutes >= 30 ? "🎉 أحسنت! لقد أكملت هدف الاستماع اليومي." : "استمر في الاستماع لتصل إلى هدفك اليومي!"}
                      </p>
                    </div>
                  </div>

                  {/* Ambient Focus Sound Mixer Card */}
                  <div className="bento-card p-5 space-y-4 text-right" dir="rtl">
                    <div className="flex items-center justify-between pb-3 border-b border-border">
                      <h4 className="text-sm font-black text-foreground flex items-center gap-2">
                        <span>🌧️ الأصوات الإيمانية المهدئة</span>
                      </h4>
                      {activeAmbient && (
                        <button
                          onClick={() => setActiveAmbient(null)}
                          className="text-xs text-rose-500 font-bold hover:underline cursor-pointer"
                        >
                          إيقاف
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      اختر مؤثراً صوتياً طبيعياً لدمجه وتشغيله بهدوء في الخلفية أثناء استماعك للقرآن الكريم:
                    </p>

                    <div className="grid grid-cols-2 gap-2.5">
                      {AMBIENT_SOUNDS.map(s => {
                        const isActive = activeAmbient === s.id;
                        return (
                          <button
                            key={s.id}
                            onClick={() => setActiveAmbient(isActive ? null : s.id)}
                            className={cn(
                              "p-3 rounded-2xl text-xs font-black text-right transition-all flex items-center justify-between border active:scale-95 cursor-pointer",
                              isActive
                                ? "bento-pastel-mint border"
                                : "bg-muted/45 border-border text-foreground/80 hover:border-primary/40"
                            )}
                          >
                            <span>{s.name}</span>
                            {isActive && <span className="w-2 h-2 rounded-full bg-primary animate-ping" />}
                          </button>
                        );
                      })}
                    </div>

                    {activeAmbient && (
                      <div className="space-y-2 pt-2">
                        <div className="flex justify-between items-center text-xs font-black text-muted-foreground">
                          <span>حجم صوت الطبيعة المدمج</span>
                          <span className="text-primary tabular-nums">{Math.round(ambientVolume * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={ambientVolume}
                          onChange={(e) => setAmbientVolume(parseFloat(e.target.value))}
                          className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>
          )}
        </div>
      </div>

      {/* ── Luminous Mushaf View ── */}
      {view === 'luminous' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-[200] bg-black overflow-y-auto">
          <div className="sticky top-4 left-4 z-50 flex justify-end px-4">
            <button onClick={() => setView('full')} className="bg-white/10 hover:bg-white/20 text-white p-4 rounded-full backdrop-blur-md">
              <X className="w-6 h-6" />
            </button>
          </div>
          <LuminousMushaf
            surahs={surahs}
            currentAudio={currentAudio}
            isPlaying={isPlaying}
            onPlay={handlePlayVerse}
            selectedScript={selectedScript}
            selectedTafseer={selectedTafseer}
            selectedReciter={selectedReciter}
            reciters={RECITERS}
            onSelectReciter={setSelectedReciter}
            selectedTranslation={selectedTranslation}
            translations={TRANSLATIONS}
            onSelectTranslation={setSelectedTranslation}
            audioRef={audioRef}
          />
        </motion.div>
      )}

      <AnimatePresence>
        {currentAudio && (
          <motion.div initial={{ y: 150, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 150, opacity: 0 }} className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] w-[95%] max-w-2xl">
            <div className="bg-card/95 text-foreground backdrop-blur-2xl border border-border rounded-[26px] p-4 sm:p-5 shadow-2xl flex items-center justify-between gap-4 sm:gap-6">
              <div className="flex items-center gap-3.5 overflow-hidden">
                <div className="w-12 h-12 rounded-2xl bento-pastel-mint border flex items-center justify-center shrink-0">
                  <span className="text-xl">{selectedReciter.icon}</span>
                </div>
                <div className="overflow-hidden">
                  <h4 className="text-foreground font-black text-sm sm:text-base truncate mb-0.5">سورة {currentAudio.surah}</h4>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bento-pastel-mint border text-[10px] font-black tabular-nums">آية {currentAudio.ayahNumber}</span>
                    <span className="text-muted-foreground text-[11px] font-bold truncate">بصوت {selectedReciter.name}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="hidden sm:flex items-center gap-1 bg-muted/60 p-1 rounded-full border border-border" dir="rtl">
                  <button
                    onClick={() => setPlayMode('surah')}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[10px] font-black transition-all cursor-pointer",
                      playMode === 'surah' ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                    title="سماع السورة كاملة"
                  >
                    🔁 السورة
                  </button>
                  <button
                    onClick={() => setPlayMode('ayah')}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[10px] font-black transition-all cursor-pointer",
                      playMode === 'ayah' ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                    title="سماع آية بعد آية"
                  >
                    ⏭️ متواصل
                  </button>
                  <button
                    onClick={() => setPlayMode('single')}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[10px] font-black transition-all cursor-pointer",
                      playMode === 'single' ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                    title="سماع آية واحدة فقط"
                  >
                    🔂 آية
                  </button>
                </div>
                <div className="hidden md:flex items-center gap-1 px-2 py-1 bg-muted/60 rounded-full border border-border">
                  {[0.5, 1, 1.5, 2].map(speed => (
                    <button key={speed} onClick={() => setPlaybackSpeed(speed)} className={cn("w-7 h-7 rounded-full text-[10px] font-black transition-all cursor-pointer tabular-nums", playbackSpeed === speed ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-card")}>{speed}x</button>
                  ))}
                </div>
                <button onClick={() => setIsPlaying(!isPlaying)} className="w-12 h-12 rounded-full bento-lime-pill flex items-center justify-center hover:opacity-95 transition-all shadow-sm shrink-0 cursor-pointer">{isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}</button>
                <button onClick={() => { setCurrentAudio(null); setIsPlaying(false); audioRef.current?.pause(); }} className="w-10 h-10 rounded-full bg-muted border border-border text-muted-foreground hover:text-foreground transition-all flex items-center justify-center shrink-0 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Floating Radio Mini-Bar (shows when radio plays & not on radio tab) ── */}
      <AnimatePresence>
        {isPlayingRadio && currentRadioStation && view !== 'radio' && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[150] w-[92%] max-w-md"
          >
            <div className="bg-card/95 text-foreground backdrop-blur-2xl border border-border rounded-full px-4 py-2.5 shadow-2xl flex items-center gap-3.5" dir="rtl">
              <div className="w-10 h-10 rounded-full bento-pastel-mint border flex items-center justify-center text-lg shrink-0 overflow-hidden">
                {currentRadioStation.icon && (currentRadioStation.icon.startsWith('http://') || currentRadioStation.icon.startsWith('https://')) ? (
                  <img src={currentRadioStation.icon} alt="" className="w-full h-full object-cover" />
                ) : (
                  currentRadioStation.icon
                )}
              </div>
              <div className="flex-1 min-w-0 text-right">
                <p className="text-xs font-black text-foreground truncate">{currentRadioStation.name}</p>
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">🟢 بث مباشر{sleepTimerMinutes ? ` • ⏳ ${Math.floor(sleepTimerRemaining / 60)}:${String(sleepTimerRemaining % 60).padStart(2, '0')}` : ''}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => { setView('radio'); }}
                  className="p-2 rounded-full bg-muted text-muted-foreground hover:text-primary transition-all cursor-pointer"
                  title="الذهاب للإذاعة"
                >
                  <Radio className="w-4 h-4" />
                </button>
                <button
                  onClick={stopRadio}
                  className="p-2 rounded-full bento-pastel-peach border hover:opacity-90 transition-all cursor-pointer"
                  title="إيقاف البث"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isQuickJumpOpen && (
          <QuickJumpModal
            onClose={() => setIsQuickJumpOpen(false)}
            surahs={surahs}
            quickJumpSurah={quickJumpSurah}
            setQuickJumpSurah={setQuickJumpSurah}
            quickJumpAyah={quickJumpAyah}
            setQuickJumpAyah={setQuickJumpAyah}
            onSubmit={handleQuickJumpSubmit}
          />
        )}
      </AnimatePresence>

      {/* ── Ambient Sleep Screen Saver Overlay ── */}
      <AmbientScreenSaver
        isAmbientScreenSaver={isAmbientScreenSaver}
        setIsAmbientScreenSaver={setIsAmbientScreenSaver}
        canvasRef={canvasRef}
        analyserNodeRef={analyserNodeRef}
        isPlayingRadio={isPlayingRadio}
        currentRadioStation={currentRadioStation}
        visualizerStyle={visualizerStyle}
        setVisualizerStyle={setVisualizerStyle}
        isRadioBuffering={isRadioBuffering}
        radioVolume={radioVolume}
        setRadioVolume={setRadioVolume}
        handlePlayRadio={handlePlayRadio}
        sleepTimerMinutes={sleepTimerMinutes}
        sleepTimerRemaining={sleepTimerRemaining}
      />

      {/* Hidden YouTube Player Iframe */}
      {activeYoutubeId && (
        <iframe
          id="youtube-radio-player"
          width="1"
          height="1"
          src={`https://www.youtube.com/embed/${activeYoutubeId}?enablejsapi=1&autoplay=1&controls=0&mute=0`}
          title="YouTube Radio Player"
          className="absolute -top-1000 -left-1000 w-1 h-1 opacity-0 pointer-events-none"
          allow="autoplay"
        />
      )}
    </div>
  );
}

