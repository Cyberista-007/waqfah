'use client';

import { useEffect, useCallback, useState, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Maximize2,
  Minimize2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  GripHorizontal,
  CheckCircle2,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  PictureInPicture,
  Volume2,
  VolumeX,
  Scaling,
  ListVideo,
  SkipForward,
  Moon,
  Trash2,
  Keyboard,
  MoreHorizontal,
} from 'lucide-react';
import { useAudioPlayer } from './audio-player-provider';
import { cn } from '@/lib/utils';
import { Button } from './ui/button';
import { useToast } from '@/hooks/use-toast';
import { resolveApiUrl } from '@/lib/route-param';

const SPEED_OPTIONS = [1, 1.25, 1.5, 2] as const;
const WIDTH_PRESETS = [340, 440, 560] as const;
const CHROME_OVERHEAD_PX = 8; // Pure 16:9 YouTube-style frameless miniplayer

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function FloatingVideoPlayer() {
  const {
    iframeTrack,
    videoPlayerRef,
    isPlayerVisible,
    hidePlayer,
    onPlayerStateChange,
    markVideoAsComplete,
    videoQueue,
    autoplayNextVideo,
    setAutoplayNextVideo,
    sleepAtEndOfVideo,
    setSleepAtEndOfVideo,
    removeFromVideoQueue,
    clearVideoQueue,
    playNextVideo,
    playIframe,
  } = useAudioPlayer();
  const { toast } = useToast();

  // Window state
  const [isExpanded, setIsExpanded] = useState(true);
  const [isCollapsedMini, setIsCollapsedMini] = useState(false);
  const [width, setWidth] = useState(440);
  const [position, setPosition] = useState({ x: 24, y: 80 });
  const [isInitialized, setIsInitialized] = useState(false);

  // Playback state
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  // Queue & Sleep Timer state
  const [showQueuePanel, setShowQueuePanel] = useState(false);
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const sleepIntervalRef = useRef<number | null>(null);

  // PiP state
  const [isNativePiP, setIsNativePiP] = useState(false);
  const pipWindowRef = useRef<any>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const canvasVideoRef = useRef<HTMLVideoElement | null>(null);
  const canvasDrawIntervalRef = useRef<number | null>(null);
  const isPlayingRef = useRef(false);
  const iframeTrackRef = useRef<any>(null);
  const playbackRateRef = useRef(1);
  const wasPlayerVisibleRef = useRef(false);

  // Drag, Hover & Resize state
  const [activeHandle, setActiveHandle] = useState<string | null>(null);
  const [isMiniHovered, setIsMiniHovered] = useState(false);
  const [isMiniMenuOpen, setIsMiniMenuOpen] = useState(false);
  const [touchControlsVisible, setTouchControlsVisible] = useState(false);
  const touchHideTimerRef = useRef<number | null>(null);
  const hasDraggedRef = useRef(false);
  const dragOriginRef = useRef({ clientX: 0, clientY: 0, w: 440, posX: 24, posY: 80 });

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    iframeTrackRef.current = iframeTrack;
  }, [iframeTrack]);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    if (isPlayerVisible && iframeTrack?.src) {
      if (!wasPlayerVisibleRef.current) {
        setIsExpanded(true);
        setIsCollapsedMini(false);
        setPlaybackRate(1);
        playbackRateRef.current = 1;
      } else {
        setCurrentTime(0);
      }
      wasPlayerVisibleRef.current = true;
    } else if (!isPlayerVisible) {
      wasPlayerVisibleRef.current = false;
    }
  }, [isPlayerVisible, iframeTrack?.src]);

  // Clamp position inside viewport when initialized or toggled
  const clampPosition = useCallback(
    (rawX: number, rawY: number, boxW: number, mini = false) => {
      if (typeof window === 'undefined') return { x: rawX, y: rawY };
      const margin = 12;
      const estHeight = mini ? 64 : Math.round((boxW * 9) / 16) + CHROME_OVERHEAD_PX;
      const maxX = Math.max(margin, window.innerWidth - boxW - margin);
      const maxY = Math.max(margin, window.innerHeight - estHeight - margin);
      return {
        x: Math.max(margin, Math.min(maxX, rawX)),
        y: Math.max(margin, Math.min(maxY, rawY)),
      };
    },
    []
  );

  useEffect(() => {
    if (isPlayerVisible && !isInitialized && typeof window !== 'undefined') {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const initialWidth = Math.min(440, Math.max(300, w - 24));
      const estHeight = Math.round((initialWidth * 9) / 16) + CHROME_OVERHEAD_PX;
      setWidth(initialWidth);
      setPosition(clampPosition(w - initialWidth - 20, h - estHeight - 24, initialWidth, false));
      setIsInitialized(true);
    }
  }, [isPlayerVisible, isInitialized, clampPosition]);

  // Keep floating window inside viewport if browser resizes
  useEffect(() => {
    const onResize = () => {
      if (!isInitialized || isExpanded) return;
      const nextWidth = Math.min(width, Math.max(300, window.innerWidth - 24));
      if (nextWidth !== width) setWidth(nextWidth);
      setPosition((prev) => clampPosition(prev.x, prev.y, nextWidth, isCollapsedMini));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isInitialized, isExpanded, width, isCollapsedMini, clampPosition]);

  const onPlayerReady = useCallback(
    (event: any) => {
      if (videoPlayerRef) videoPlayerRef.current = event.target;
      setDuration(event.target.getDuration?.() || 0);
      setIsMuted(Boolean(event.target.isMuted?.()));
      try {
        if (playbackRateRef.current !== 1) {
          event.target.setPlaybackRate?.(playbackRateRef.current);
        }
      } catch {
        // Ignore if playbackRate is not yet ready
      }
      event.target.playVideo?.();
      setIsPlaying(true);
    },
    [videoPlayerRef]
  );

  // Playback progress sync
  useEffect(() => {
    if (!isPlayerVisible) return;
    const interval = setInterval(() => {
      const player = videoPlayerRef.current;
      if (!player || typeof player.getCurrentTime !== 'function') return;
      try {
        const time = player.getCurrentTime();
        const total = player.getDuration();
        if (typeof time === 'number' && !isNaN(time)) setCurrentTime(time);
        if (typeof total === 'number' && total > 0) setDuration(total);
        const state = player.getPlayerState?.();
        setIsPlaying(state === 1);
      } catch {
        // Player may be transitioning into/out of PiP
      }
    }, 500);
    return () => clearInterval(interval);
  }, [isPlayerVisible, videoPlayerRef]);

  const createPlayer = useCallback(() => {
    if (!isPlayerVisible || !iframeTrack || iframeTrack.type !== 'youtube') return;
    if (!playerContainerRef.current) return;

    if (videoPlayerRef.current && typeof videoPlayerRef.current.destroy === 'function') {
      videoPlayerRef.current.destroy();
    }

    new (window as any).YT.Player(playerContainerRef.current, {
      videoId: iframeTrack.src,
      playerVars: {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        rel: 0,
        modestbranding: 1,
        iv_load_policy: 3,
        playsinline: 1,
        enablejsapi: 1,
      },
      events: {
        onReady: onPlayerReady,
        onStateChange: onPlayerStateChange,
      },
    });
  }, [isPlayerVisible, iframeTrack, onPlayerReady, onPlayerStateChange, videoPlayerRef]);

  useEffect(() => {
    if (!isPlayerVisible || !iframeTrack || iframeTrack.type !== 'youtube') {
      if (videoPlayerRef.current && typeof videoPlayerRef.current.destroy === 'function') {
        videoPlayerRef.current.destroy();
        videoPlayerRef.current = null;
      }
      setIsInitialized(false);
      return;
    }

    if (!(window as any).YT || !(window as any).YT.Player) {
      const existingScript = document.querySelector('script[src*="youtube.com/iframe_api"]');
      if (!existingScript) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        const firstScriptTag = document.getElementsByTagName('script')[0];
        firstScriptTag?.parentNode?.insertBefore(tag, firstScriptTag);
      }

      const previousCallback = (window as any).onYouTubeIframeAPIReady;
      (window as any).onYouTubeIframeAPIReady = () => {
        if (previousCallback) previousCallback();
        createPlayer();
      };
    } else {
      setTimeout(createPlayer, 0);
    }

    return () => {
      if ((window as any).onYouTubeIframeAPIReady) {
        (window as any).onYouTubeIframeAPIReady = null;
      }
    };
  }, [isPlayerVisible, iframeTrack, createPlayer, videoPlayerRef]);

  const togglePlay = useCallback(() => {
    const player = videoPlayerRef.current;
    if (!player) return;
    if (isPlayingRef.current) {
      player.pauseVideo?.();
      setIsPlaying(false);
    } else {
      player.playVideo?.();
      setIsPlaying(true);
    }
  }, [videoPlayerRef]);

  const skip = useCallback((seconds: number) => {
    const player = videoPlayerRef.current;
    if (!player || typeof player.getCurrentTime !== 'function') return;
    const next = Math.max(0, player.getCurrentTime() + seconds);
    player.seekTo?.(next, true);
    setCurrentTime(next);
  }, [videoPlayerRef]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const player = videoPlayerRef.current;
    if (!player) return;
    const val = parseFloat(e.target.value);
    player.seekTo?.(val, true);
    setCurrentTime(val);
  };

  const toggleMute = useCallback(() => {
    const player = videoPlayerRef.current;
    if (!player) return;
    if (isMuted) {
      player.unMute?.();
      setIsMuted(false);
    } else {
      player.mute?.();
      setIsMuted(true);
    }
  }, [isMuted, videoPlayerRef]);

  const cancelSleepTimer = useCallback(() => {
    if (sleepIntervalRef.current) {
      window.clearInterval(sleepIntervalRef.current);
      sleepIntervalRef.current = null;
    }
    setSleepRemainingSec(0);
    setSleepAtEndOfVideo(false);
    setShowSleepMenu(false);
  }, [setSleepAtEndOfVideo]);

  const startSleepTimer = useCallback((minutes: number) => {
    if (sleepIntervalRef.current) {
      window.clearInterval(sleepIntervalRef.current);
      sleepIntervalRef.current = null;
    }
    setSleepAtEndOfVideo(false);
    setSleepRemainingSec(minutes * 60);
    setShowSleepMenu(false);
    toast({
      title: `تم ضبط مؤقت النوم (${minutes} دقيقة)`,
      description: 'سيتوقف التشغيل تلقائياً عند انتهاء المؤقت.',
    });
  }, [setSleepAtEndOfVideo, toast]);

  const enableSleepAtEnd = useCallback(() => {
    if (sleepIntervalRef.current) {
      window.clearInterval(sleepIntervalRef.current);
      sleepIntervalRef.current = null;
    }
    setSleepRemainingSec(0);
    setSleepAtEndOfVideo(true);
    setShowSleepMenu(false);
    toast({
      title: 'مؤقت النوم: نهاية الدرس الحالي',
      description: 'سيتوقف التشغيل عند انتهاء هذا الدرس دون الانتقال للتالي.',
    });
  }, [setSleepAtEndOfVideo, toast]);

  // Sleep timer countdown effect
  const isSleepCountdownActive = sleepRemainingSec > 0;

  useEffect(() => {
    if (isPlayerVisible) return;
    if (sleepIntervalRef.current) {
      window.clearInterval(sleepIntervalRef.current);
      sleepIntervalRef.current = null;
    }
    setSleepRemainingSec(0);
    setSleepAtEndOfVideo(false);
    setShowQueuePanel(false);
    setShowSleepMenu(false);
    setIsMiniMenuOpen(false);
    setTouchControlsVisible(false);
  }, [isPlayerVisible, setSleepAtEndOfVideo]);

  useEffect(() => {
    if (!isPlayerVisible || !isSleepCountdownActive) return;

    sleepIntervalRef.current = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          if (sleepIntervalRef.current) {
            window.clearInterval(sleepIntervalRef.current);
            sleepIntervalRef.current = null;
          }
          try {
            videoPlayerRef.current?.pauseVideo?.();
          } catch {}
          setIsPlaying(false);
          toast({
            title: 'انتهى مؤقت النوم',
            description: 'تم إيقاف التشغيل مؤقتاً.',
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (sleepIntervalRef.current) {
        window.clearInterval(sleepIntervalRef.current);
        sleepIntervalRef.current = null;
      }
    };
  }, [isPlayerVisible, isSleepCountdownActive, videoPlayerRef, toast]);

  // Keyboard shortcuts when floating video player is active
  useEffect(() => {
    if (!isPlayerVisible || iframeTrack?.type !== 'youtube') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key;
      if (key === ' ' || key === 'k' || key === 'K') {
        e.preventDefault();
        togglePlay();
      } else if (key === 'ArrowLeft' || key === 'j' || key === 'J') {
        e.preventDefault();
        skip(-10);
      } else if (key === 'ArrowRight' || key === 'l' || key === 'L') {
        e.preventDefault();
        skip(10);
      } else if (key === 'm' || key === 'M') {
        e.preventDefault();
        toggleMute();
      } else if ((key === 'n' || key === 'N') && videoQueue.length > 0) {
        e.preventDefault();
        playNextVideo();
      } else if (key === 'Escape') {
        if (showSleepMenu) {
          setShowSleepMenu(false);
        } else if (showQueuePanel) {
          setShowQueuePanel(false);
        } else if (isExpanded) {
          setIsExpanded(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isPlayerVisible,
    iframeTrack?.type,
    togglePlay,
    skip,
    toggleMute,
    playNextVideo,
    videoQueue.length,
    showSleepMenu,
    showQueuePanel,
    isExpanded,
  ]);

  // OS / Hardware MediaSession controls for the floating video player
  useEffect(() => {
    if (
      !isPlayerVisible ||
      !iframeTrack ||
      iframeTrack.type !== 'youtube' ||
      typeof navigator === 'undefined' ||
      !('mediaSession' in navigator)
    ) {
      return;
    }

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: iframeTrack.title,
        artist: iframeTrack.programName || 'منصة وقفة',
        artwork: [
          {
            src: `https://i.ytimg.com/vi/${iframeTrack.src}/hqdefault.jpg`,
            sizes: '480x360',
            type: 'image/jpeg',
          },
        ],
      });
      navigator.mediaSession.setActionHandler('play', () => {
        videoPlayerRef.current?.playVideo?.();
        setIsPlaying(true);
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        videoPlayerRef.current?.pauseVideo?.();
        setIsPlaying(false);
      });
      navigator.mediaSession.setActionHandler('seekbackward', () => skip(-10));
      navigator.mediaSession.setActionHandler('seekforward', () => skip(10));
      navigator.mediaSession.setActionHandler(
        'nexttrack',
        videoQueue.length > 0 ? () => playNextVideo() : null
      );
    } catch {
      // Some browsers restrict specific MediaSession action handlers
    }

    return () => {
      try {
        navigator.mediaSession.setActionHandler('nexttrack', null);
      } catch {}
    };
  }, [isPlayerVisible, iframeTrack, videoQueue.length, playNextVideo, skip, videoPlayerRef]);

  const cyclePlaybackSpeed = () => {
    const currentIdx = SPEED_OPTIONS.indexOf(playbackRate as any);
    const nextRate = SPEED_OPTIONS[(currentIdx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(nextRate);
    try {
      videoPlayerRef.current?.setPlaybackRate?.(nextRate);
    } catch {
      // Ignore if YT player hasn't exposed playbackRate yet
    }
  };

  const cycleWidthPreset = () => {
    if (typeof window === 'undefined') return;
    const nextPreset = WIDTH_PRESETS.find((p) => p > width + 10) || WIDTH_PRESETS[0];
    const clampedW = Math.min(nextPreset, window.innerWidth - 24);
    setWidth(clampedW);
    setIsCollapsedMini(false);
    setPosition((prev) => clampPosition(prev.x, prev.y, clampedW, false));
  };

  // Native Canvas fallback PiP
  const startCanvasPiP = async () => {
    try {
      if (canvasDrawIntervalRef.current) {
        window.clearInterval(canvasDrawIntervalRef.current);
        canvasDrawIntervalRef.current = null;
      }
      if (canvasVideoRef.current) {
        await document.exitPictureInPicture().catch(() => {});
        canvasVideoRef.current = null;
      }

      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const drawFrame = () => {
        const grad = ctx.createRadialGradient(320, 180, 50, 320, 180, 320);
        grad.addColorStop(0, '#164E39');
        grad.addColorStop(1, '#081C15');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 640, 360);

        ctx.fillStyle = '#BFEF45';
        ctx.beginPath();
        ctx.arc(320, 105, 28, 0, 2 * Math.PI);
        ctx.fill();

        ctx.fillStyle = '#0D2E22';
        ctx.beginPath();
        if (isPlayingRef.current) {
          ctx.fillRect(312, 93, 5, 24);
          ctx.fillRect(323, 93, 5, 24);
        } else {
          ctx.moveTo(313, 93);
          ctx.lineTo(333, 105);
          ctx.lineTo(313, 117);
          ctx.closePath();
          ctx.fill();
        }

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        const titleText = iframeTrackRef.current?.title || 'وقفة';
        const cleanTitle = titleText.substring(0, 44) + (titleText.length > 44 ? '...' : '');
        ctx.fillText(cleanTitle, 320, 180);

        ctx.fillStyle = '#D9F99D';
        ctx.font = '14px system-ui, -apple-system, sans-serif';
        ctx.fillText(isPlayingRef.current ? 'جاري التشغيل في الخلفية' : 'متوقف مؤقتاً', 320, 212);

        const time = Date.now() * 0.006;
        for (let i = 0; i < 15; i++) {
          const waveHeight = isPlayingRef.current ? 10 + Math.abs(Math.sin(time + i * 0.4)) * 28 : 6;
          ctx.fillStyle = isPlayingRef.current ? '#BFEF45' : 'rgba(255,255,255,0.25)';
          const x = 320 - (15 * 14) / 2 + i * 14;
          ctx.fillRect(x, 272 - waveHeight / 2, 8, waveHeight);
        }
      };

      drawFrame();

      const stream = (canvas as any).captureStream
        ? (canvas as any).captureStream(30)
        : (canvas as any).mozCaptureStream(30);
      const video = document.createElement('video');
      video.muted = true;
      video.srcObject = stream;
      video.playsInline = true;
      video.width = 640;
      video.height = 360;
      video.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
      document.body.appendChild(video);

      await video.play();
      await video.requestPictureInPicture();

      canvasVideoRef.current = video;
      setIsNativePiP(true);
      canvasDrawIntervalRef.current = window.setInterval(drawFrame, 33);

      video.addEventListener('leavepictureinpicture', () => {
        setIsNativePiP(false);
        if (canvasDrawIntervalRef.current) {
          window.clearInterval(canvasDrawIntervalRef.current);
          canvasDrawIntervalRef.current = null;
        }
        canvasVideoRef.current = null;
        video.remove();
      });

      video.onplay = () => {
        videoPlayerRef.current?.playVideo?.();
        setIsPlaying(true);
      };
      video.onpause = () => {
        videoPlayerRef.current?.pauseVideo?.();
        setIsPlaying(false);
      };

      toast({
        title: 'تم تفعيل النافذة العائمة الخارجية',
        description: 'يمكنك متابعة الاستماع حتى أثناء تصفح تبويبات أخرى.',
      });
    } catch {
      toast({
        title: 'فشل تفعيل النافذة العائمة',
        description: 'لم نتمكن من تشغيل نافذة المتصفح العائمة على هذا الجهاز.',
        variant: 'destructive',
      });
    }
  };

  const startDirectVideoPiP = async () => {
    if (!iframeTrack) return;

    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const video = document.createElement('video');
    video.src = resolveApiUrl(`/api/download?videoId=${iframeTrack.src}&itag=18`);
    video.currentTime = currentTime;
    video.playsInline = true;
    video.width = 640;
    video.height = 360;
    video.muted = false;
    video.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
    document.body.appendChild(video);

    const executeFallback = () => {
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      video.pause();
      video.remove();
      void startCanvasPiP();
    };

    fallbackTimer = setTimeout(executeFallback, 3500);
    video.onerror = executeFallback;

    video.oncanplay = async () => {
      if (!fallbackTimer) return;
      clearTimeout(fallbackTimer);
      fallbackTimer = null;

      try {
        videoPlayerRef.current?.pauseVideo?.();
        setIsPlaying(false);
        await video.play();
        await video.requestPictureInPicture();
        canvasVideoRef.current = video;
        setIsNativePiP(true);

        video.addEventListener('leavepictureinpicture', () => {
          setIsNativePiP(false);
          const endSeconds = video.currentTime;
          if (videoPlayerRef.current?.seekTo) {
            videoPlayerRef.current.seekTo(endSeconds, true);
            if (!video.paused) {
              videoPlayerRef.current.playVideo?.();
              setIsPlaying(true);
            }
          }
          canvasVideoRef.current = null;
          video.remove();
        });

        video.onplay = () => setIsPlaying(true);
        video.onpause = () => setIsPlaying(false);
      } catch {
        executeFallback();
      }
    };
  };

  const toggleNativePiP = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (isNativePiP) {
      if (pipWindowRef.current) {
        pipWindowRef.current.close();
      } else if (document.pictureInPictureElement) {
        await document.exitPictureInPicture().catch(() => {});
      }
      return;
    }

    if (typeof window === 'undefined') return;

    if (!('documentPictureInPicture' in window)) {
      const videoEl = document.createElement('video');
      if (!('requestPictureInPicture' in videoEl)) {
        toast({
          title: 'النافذة الخارجية غير مدعومة',
          description: 'متصفحك الحالي لا يدعم هذه الميزة.',
          variant: 'destructive',
        });
        return;
      }
      await startDirectVideoPiP();
      return;
    }

    try {
      const pipH = Math.round((width * 9) / 16);
      const pipWindow = await (window as any).documentPictureInPicture.requestWindow({
        width,
        height: pipH,
      });

      pipWindowRef.current = pipWindow;
      setIsNativePiP(true);

      const playerContainer = playerContainerRef.current;
      if (playerContainer) {
        if (playerContainer.tagName === 'IFRAME') {
          const currentSrc = playerContainer.getAttribute('src') || '';
          const [baseUrl, queryStr] = currentSrc.split('?');
          const urlParams = new URLSearchParams(queryStr || '');
          urlParams.set('start', Math.floor(currentTime).toString());
          urlParams.set('autoplay', '1');
          playerContainer.setAttribute('src', `${baseUrl}?${urlParams.toString()}`);
        }

        pipWindow.document.body.appendChild(playerContainer);
        pipWindow.document.body.style.margin = '0';
        pipWindow.document.body.style.backgroundColor = '#000';
        pipWindow.document.body.style.overflow = 'hidden';
        playerContainer.style.width = '100vw';
        playerContainer.style.height = '100vh';

        playerContainer.onload = () => {
          new (window as any).YT.Player(playerContainer, {
            events: {
              onReady: (event: any) => {
                videoPlayerRef.current = event.target;
                setIsPlaying(true);
              },
              onStateChange: (event: any) => {
                if (event.data === 1) setIsPlaying(true);
                else if (event.data === 2) setIsPlaying(false);
                onPlayerStateChange(event);
              },
            },
          });
        };
      }

      pipWindow.addEventListener('pagehide', () => {
        setIsNativePiP(false);
        pipWindowRef.current = null;

        const originalWrapper = document.getElementById('player-video-wrapper');
        const containerEl = playerContainerRef.current;
        if (originalWrapper && containerEl) {
          originalWrapper.appendChild(containerEl);
          containerEl.style.width = '100%';
          containerEl.style.height = '100%';

          if (containerEl.tagName === 'IFRAME') {
            const currentSrc = containerEl.getAttribute('src') || '';
            const [baseUrl, queryStr] = currentSrc.split('?');
            const urlParams = new URLSearchParams(queryStr || '');
            urlParams.set('start', Math.floor(currentTime).toString());
            urlParams.set('autoplay', isPlaying ? '1' : '0');
            containerEl.setAttribute('src', `${baseUrl}?${urlParams.toString()}`);
          }

          containerEl.onload = () => createPlayer();
        }
      });
    } catch {
      toast({
        title: 'تعذر فتح النافذة العائمة الخارجية',
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    return () => {
      if (pipWindowRef.current) pipWindowRef.current.close();
      if (canvasDrawIntervalRef.current) window.clearInterval(canvasDrawIntervalRef.current);
      if (document.pictureInPictureElement && document.pictureInPictureElement === canvasVideoRef.current) {
        document.exitPictureInPicture().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (!isPlayerVisible) {
      if (pipWindowRef.current) pipWindowRef.current.close();
      if (canvasDrawIntervalRef.current) {
        window.clearInterval(canvasDrawIntervalRef.current);
        canvasDrawIntervalRef.current = null;
      }
      if (document.pictureInPictureElement && document.pictureInPictureElement === canvasVideoRef.current) {
        document.exitPictureInPicture().catch(() => {});
      }
      canvasVideoRef.current = null;
    }
  }, [isPlayerVisible]);

  const triggerTouchControls = useCallback(() => {
    setTouchControlsVisible(true);
    if (touchHideTimerRef.current) {
      window.clearTimeout(touchHideTimerRef.current);
    }
    touchHideTimerRef.current = window.setTimeout(() => {
      setTouchControlsVisible(false);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (touchHideTimerRef.current) {
        window.clearTimeout(touchHideTimerRef.current);
      }
    };
  }, []);

  // Drag and horizontal resize handlers (width drives 16:9 height automatically)
  const handlePointerStart = (
    e: React.MouseEvent | React.TouchEvent,
    handle: 'move' | 'resize-right' | 'resize-left'
  ) => {
    if ('button' in e && e.button !== 0) return;
    e.stopPropagation();

    const point = 'touches' in e ? e.touches[0] : e;
    hasDraggedRef.current = false;
    setActiveHandle(handle);
    dragOriginRef.current = {
      clientX: point.clientX,
      clientY: point.clientY,
      w: width,
      posX: position.x,
      posY: position.y,
    };
  };

  useEffect(() => {
    if (!activeHandle) return;

    const handleMove = (e: MouseEvent | TouchEvent) => {
      const point = 'touches' in e ? e.touches[0] : e;
      const dx = point.clientX - dragOriginRef.current.clientX;
      const dy = point.clientY - dragOriginRef.current.clientY;

      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        hasDraggedRef.current = true;
      }

      if (activeHandle === 'move') {
        const nextPos = clampPosition(
          dragOriginRef.current.posX + dx,
          dragOriginRef.current.posY + dy,
          width,
          isCollapsedMini
        );
        setPosition(nextPos);
        return;
      }

      const maxAllowedW = Math.min(680, window.innerWidth - 24);
      const minW = 300;

      if (activeHandle === 'resize-right') {
        const clampedW = Math.max(
          minW,
          Math.min(maxAllowedW, window.innerWidth - dragOriginRef.current.posX - 12, dragOriginRef.current.w + dx)
        );
        setWidth(clampedW);
        setPosition((prev) => clampPosition(prev.x, prev.y, clampedW, isCollapsedMini));
      } else if (activeHandle === 'resize-left') {
        const rightEdge = dragOriginRef.current.posX + dragOriginRef.current.w;
        const desiredW = dragOriginRef.current.w - dx;
        const clampedW = Math.max(minW, Math.min(maxAllowedW, rightEdge - 12, desiredW));
        const nextX = Math.max(12, rightEdge - clampedW);
        setWidth(clampedW);
        setPosition((prev) => clampPosition(nextX, prev.y, clampedW, isCollapsedMini));
      }
    };

    const handleEnd = () => {
      setActiveHandle(null);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchmove', handleMove, { passive: true });
    window.addEventListener('touchend', handleEnd);
    window.addEventListener('touchcancel', handleEnd);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleEnd);
      window.removeEventListener('touchcancel', handleEnd);
    };
  }, [activeHandle, width, isCollapsedMini, clampPosition]);

  if (!isPlayerVisible || !iframeTrack) return null;

  const progressPct = Math.min(100, Math.max(0, (currentTime / (duration || 1)) * 100));
  const showMiniOverlay =
    !isPlaying ||
    isMiniHovered ||
    touchControlsVisible ||
    isMiniMenuOpen ||
    showQueuePanel ||
    showSleepMenu ||
    Boolean(activeHandle);

  return (
    <AnimatePresence>
      <motion.div
        ref={windowRef}
        initial={{ opacity: 0, scale: isExpanded ? 0.97 : 0.92, y: isExpanded ? 0 : 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: isExpanded ? 0.97 : 0.92, y: isExpanded ? 0 : 16 }}
        transition={{ duration: 0.2 }}
        style={
          isExpanded
            ? undefined
            : {
                width,
                left: position.x,
                top: position.y,
                position: 'fixed',
              }
        }
        className={cn(
          isExpanded
            ? 'fixed inset-0 z-[100] flex flex-col bg-background/95 backdrop-blur-2xl p-4 sm:p-6 md:p-8 overflow-y-auto'
            : cn(
                'z-[100] rounded-2xl border border-white/15 bg-black text-white overflow-hidden flex flex-col select-none',
                activeHandle === 'move'
                  ? 'shadow-[0_32px_90px_-10px_rgba(0,0,0,0.85)] ring-2 ring-primary/60'
                  : 'shadow-[0_24px_65px_-12px_rgba(0,0,0,0.75)]'
              )
        )}
      >
        {/* ─── Expanded Header ─── */}
        {isExpanded && (
          <div
            className="container mx-auto max-w-5xl flex justify-between items-center shrink-0 mb-4"
            dir="rtl"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xl sm:text-2xl font-black font-headline text-primary shrink-0">
                وقفة
              </span>
              {iframeTrack.programName && (
                <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-bold text-primary truncate max-w-[260px]">
                  {iframeTrack.programName}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  setIsCollapsedMini(false);
                }}
                variant="outline"
                size="sm"
                className="h-9 rounded-full gap-1.5 font-bold px-3.5"
                title="تصغير إلى نافذة عائمة"
              >
                <ChevronDown className="w-4 h-4" />
                <span className="hidden sm:inline">نافذة عائمة</span>
              </Button>
              <Button
                type="button"
                onClick={hidePlayer}
                variant="outline"
                size="icon"
                className="h-9 w-9 rounded-full hover:text-destructive hover:border-destructive/40"
                title="إغلاق المشغل"
                aria-label="إغلاق المشغل"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {/* ─── Video Viewport (Theater Mode OR Frameless YouTube-Style Miniplayer) ─── */}
        <div
          className={cn(
            isExpanded
              ? 'container mx-auto max-w-5xl flex-1 flex flex-col items-center justify-center gap-5 py-2'
              : 'w-full flex flex-col'
          )}
          dir="rtl"
        >
          <div
            onMouseEnter={() => !isExpanded && setIsMiniHovered(true)}
            onMouseLeave={() => !isExpanded && setIsMiniHovered(false)}
            className={cn(
              isExpanded
                ? 'w-full max-w-4xl aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl border border-border/50 relative shrink-0 group/theater'
                : isCollapsedMini
                ? 'h-0 overflow-hidden opacity-0 pointer-events-none'
                : 'w-full aspect-video bg-black relative overflow-hidden group/mini'
            )}
          >
            <div
              id="player-video-wrapper"
              className={cn(
                'w-full h-full relative z-0 [&_iframe]:w-full [&_iframe]:h-full [&_iframe]:block pointer-events-none'
              )}
            >
              <div ref={playerContainerRef} id="youtube-player-container" className="w-full h-full" />
            </div>

            {/* Theater mode click-to-toggle overlay (since YT controls=0 keeps frame spotless) */}
            {isExpanded && !isNativePiP && (
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                className="absolute inset-0 z-10 flex items-center justify-center bg-transparent focus:outline-none"
              >
                <span
                  className={cn(
                    'h-16 w-16 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center transition-all duration-200 shadow-2xl',
                    isPlaying
                      ? 'opacity-0 group-hover/theater:opacity-100 scale-95 group-hover/theater:scale-100'
                      : 'opacity-100 scale-100'
                  )}
                >
                  {isPlaying ? (
                    <Pause className="w-7 h-7 fill-current" />
                  ) : (
                    <Play className="w-7 h-7 fill-current translate-x-[1px]" />
                  )}
                </span>
              </button>
            )}

            {/* Floating Miniplayer Overlay — YouTube Miniplayer Aesthetic */}
            {!isExpanded && !isCollapsedMini && !isNativePiP && (
              <div
                dir="ltr"
                onMouseDown={(e) => handlePointerStart(e, 'move')}
                onTouchStart={(e) => handlePointerStart(e, 'move')}
                onClick={() => {
                  if (hasDraggedRef.current) return;
                  if (!showMiniOverlay) {
                    triggerTouchControls();
                    return;
                  }
                  togglePlay();
                  triggerTouchControls();
                }}
                className={cn(
                  'absolute inset-0 z-10 flex flex-col justify-between transition-opacity duration-200 touch-none',
                  activeHandle === 'move' ? 'cursor-grabbing' : 'cursor-pointer'
                )}
              >
                {/* Vignette Scrim */}
                <div
                  className={cn(
                    'pointer-events-none absolute inset-0 bg-gradient-to-b from-black/75 via-black/15 to-black/80 transition-opacity duration-200',
                    showMiniOverlay ? 'opacity-100' : 'opacity-0'
                  )}
                />

                {/* Top Corner Controls: Close (left), Title/More pill (center), Expand (right) */}
                <div
                  className={cn(
                    'relative z-20 flex items-center justify-between gap-2 px-2.5 pt-2 transition-opacity duration-200',
                    showMiniOverlay ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  )}
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Top-Left: Close X */}
                  <button
                    type="button"
                    onClick={hidePlayer}
                    className="h-8 w-8 rounded-full inline-flex items-center justify-center text-white/95 hover:text-white hover:bg-white/15 transition-colors"
                    title="إغلاق المشغل"
                    aria-label="إغلاق المشغل"
                  >
                    <X className="w-5 h-5 drop-shadow" />
                  </button>

                  {/* Top-Center: Subtle draggable title pill + utilities trigger */}
                  <div
                    onMouseDown={(e) => handlePointerStart(e, 'move')}
                    onTouchStart={(e) => handlePointerStart(e, 'move')}
                    className={cn(
                      'flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/10 max-w-[62%] min-w-0',
                      activeHandle === 'move' ? 'cursor-grabbing' : 'cursor-grab'
                    )}
                    dir="rtl"
                  >
                    <GripHorizontal className="w-3.5 h-3.5 text-white/60 shrink-0" />
                    <span className="text-[11px] font-bold text-white/95 truncate">
                      {iframeTrack.title}
                    </span>
                    <button
                      type="button"
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      onClick={() => {
                        setIsMiniMenuOpen((v) => !v);
                        setShowQueuePanel(false);
                        setShowSleepMenu(false);
                      }}
                      className={cn(
                        'h-5 w-5 rounded-full inline-flex items-center justify-center shrink-0 transition-colors',
                        isMiniMenuOpen || showQueuePanel || showSleepMenu
                          ? 'bg-primary text-primary-foreground'
                          : 'text-white/80 hover:text-white hover:bg-white/15'
                      )}
                      title="المزيد من الأدوات"
                      aria-label="المزيد من الأدوات"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Top-Right: Expand to Theater Mode (matches YouTube miniplayer top-right icon) */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsCollapsedMini(false);
                      setIsExpanded(true);
                    }}
                    className="h-8 w-8 rounded-full inline-flex items-center justify-center text-white/95 hover:text-white hover:bg-white/15 transition-colors"
                    title="توسيع لوضع المسرح"
                    aria-label="توسيع لوضع المسرح"
                  >
                    <Maximize2 className="w-4 h-4 drop-shadow" />
                  </button>
                </div>

                {/* Center Transport: -10s · Play/Pause · +10s · Next */}
                <div
                  className={cn(
                    'relative z-20 flex items-center justify-center gap-3 transition-opacity duration-200',
                    showMiniOverlay ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  )}
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => skip(-10)}
                    className={cn(
                      'h-8 w-8 rounded-full inline-flex items-center justify-center text-white/85 hover:text-white hover:bg-white/15 transition-all',
                      isMiniHovered || touchControlsVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-90 pointer-events-none'
                    )}
                    title="تأخير 10 ثوانٍ (J)"
                    aria-label="تأخير 10 ثوانٍ"
                  >
                    <RotateCcw className="w-4 h-4 drop-shadow" />
                  </button>

                  <button
                    type="button"
                    onClick={togglePlay}
                    className="h-12 w-12 rounded-full inline-flex items-center justify-center text-white hover:bg-white/15 transition-transform active:scale-95"
                    title={isPlaying ? 'إيقاف مؤقت (Space)' : 'تشغيل (Space)'}
                    aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                  >
                    {isPlaying ? (
                      <Pause className="w-8 h-8 fill-current drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]" />
                    ) : (
                      <Play className="w-8 h-8 fill-current translate-x-[1.5px] drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => skip(10)}
                    className={cn(
                      'h-8 w-8 rounded-full inline-flex items-center justify-center text-white/85 hover:text-white hover:bg-white/15 transition-all',
                      isMiniHovered || touchControlsVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-90 pointer-events-none'
                    )}
                    title="تقديم 10 ثوانٍ (L)"
                    aria-label="تقديم 10 ثوانٍ"
                  >
                    <RotateCw className="w-4 h-4 drop-shadow" />
                  </button>

                  {videoQueue.length > 0 && (
                    <button
                      type="button"
                      onClick={playNextVideo}
                      className={cn(
                        'h-8 w-8 rounded-full inline-flex items-center justify-center text-white/90 hover:text-white hover:bg-white/15 transition-all',
                        isMiniHovered || touchControlsVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-90 pointer-events-none'
                      )}
                      title="الدرس التالي (N)"
                      aria-label="الدرس التالي"
                    >
                      <SkipForward className="w-4 h-4 fill-current drop-shadow" />
                    </button>
                  )}
                </div>

                {/* Bottom Row: Compact Quick Pills (left) + Timestamp (right) + Flush Progress Edge */}
                <div
                  className="relative z-20 flex flex-col"
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    className={cn(
                      'flex items-center justify-between gap-2 px-2.5 pb-1.5 transition-opacity duration-200',
                      showMiniOverlay ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    )}
                  >
                    {/* Left compact utility triggers */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={toggleMute}
                        className="h-6 w-6 rounded-full inline-flex items-center justify-center text-white/85 hover:text-white hover:bg-white/15 transition-colors"
                        title={isMuted ? 'إلغاء الكتم (M)' : 'كتم الصوت (M)'}
                        aria-label={isMuted ? 'إلغاء الكتم' : 'كتم الصوت'}
                      >
                        {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      </button>

                      <button
                        type="button"
                        onClick={cyclePlaybackSpeed}
                        className="px-1.5 py-0.5 rounded bg-black/50 hover:bg-white/20 text-[10px] font-mono font-bold text-white/95 transition-colors"
                        title="تغيير سرعة التشغيل"
                      >
                        {playbackRate}x
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowQueuePanel((v) => !v);
                          setShowSleepMenu(false);
                          setIsMiniMenuOpen(false);
                        }}
                        className={cn(
                          'h-6 px-1.5 rounded-full inline-flex items-center gap-1 text-[10px] font-bold transition-colors',
                          showQueuePanel || videoQueue.length > 0
                            ? 'bg-primary/85 text-primary-foreground'
                            : 'text-white/85 hover:text-white hover:bg-white/15'
                        )}
                        title="قائمة الانتظار"
                        aria-label="قائمة الانتظار"
                      >
                        <ListVideo className="w-3 h-3" />
                        {videoQueue.length > 0 && <span className="font-mono">{videoQueue.length}</span>}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowSleepMenu((v) => !v);
                          setShowQueuePanel(false);
                          setIsMiniMenuOpen(false);
                        }}
                        className={cn(
                          'h-6 px-1.5 rounded-full inline-flex items-center gap-1 text-[10px] font-bold transition-colors',
                          sleepRemainingSec > 0 || sleepAtEndOfVideo || showSleepMenu
                            ? 'bg-primary/85 text-primary-foreground'
                            : 'text-white/85 hover:text-white hover:bg-white/15'
                        )}
                        title="مؤقت النوم"
                        aria-label="مؤقت النوم"
                      >
                        <Moon className="w-3 h-3" />
                        {sleepRemainingSec > 0 && (
                          <span className="font-mono">{formatTime(sleepRemainingSec)}</span>
                        )}
                      </button>
                    </div>

                    {/* Right Timestamp matching YouTube miniplayer style */}
                    <span className="text-[11px] font-mono font-semibold text-white/95 tabular-nums drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                      {formatTime(currentTime)}
                      {duration > 0 ? ` / ${formatTime(duration)}` : ''}
                    </span>
                  </div>

                  {/* Ultra-thin Flush Bottom Progress Scrub Bar (YouTube miniplayer signature) */}
                  <div className="relative w-full h-[3px] group-hover/mini:h-[6px] bg-white/25 transition-all duration-150 cursor-pointer">
                    <div
                      className="absolute inset-y-0 left-0 bg-primary transition-all duration-150"
                      style={{ width: `${progressPct}%` }}
                    />
                    <div
                      className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-primary shadow-md opacity-0 group-hover/mini:opacity-100 transition-opacity"
                      style={{ left: `${progressPct}%` }}
                    />
                    <input
                      type="range"
                      min="0"
                      max={duration || 100}
                      step="0.5"
                      value={currentTime}
                      onChange={handleSeek}
                      aria-label="تقديم أو تأخير المقطع"
                      className="absolute -top-2 inset-x-0 bottom-0 w-full opacity-0 cursor-pointer z-20"
                    />
                  </div>
                </div>

                {/* Bottom Left / Right corner drag-resize grips */}
                <div
                  onMouseDown={(e) => handlePointerStart(e, 'resize-left')}
                  onTouchStart={(e) => handlePointerStart(e, 'resize-left')}
                  onClick={(e) => e.stopPropagation()}
                  className="hidden sm:block absolute bottom-0 left-0 w-4 h-4 cursor-ew-resize touch-none z-30"
                  title="سحب لتغيير العرض"
                />
                <div
                  onMouseDown={(e) => handlePointerStart(e, 'resize-right')}
                  onTouchStart={(e) => handlePointerStart(e, 'resize-right')}
                  onClick={(e) => e.stopPropagation()}
                  className="hidden sm:block absolute bottom-0 right-0 w-4 h-4 cursor-ew-resize touch-none z-30"
                  title="سحب لتغيير العرض"
                />
              </div>
            )}

            {isNativePiP && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/95 z-20 text-center p-4">
                <PictureInPicture className="w-10 h-10 text-primary animate-pulse mb-2" />
                <p className="text-sm font-black text-white">الفيديو نشط خارج المتصفح</p>
                <p className="text-xs text-white/60 mt-1">أغلق نافذة PiP للعودة إلى هنا.</p>
              </div>
            )}
          </div>

          {/* ─── Expanded Mode Full Transport & Info Deck ─── */}
          {isExpanded && (
            <div className="w-full max-w-4xl space-y-4 text-center sm:text-right">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl lg:text-3xl font-black font-headline text-foreground leading-snug line-clamp-2">
                    {iframeTrack.title}
                  </h1>
                  {iframeTrack.programName && (
                    <p className="text-sm sm:text-base text-primary font-bold mt-1 truncate">
                      {iframeTrack.programName}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => skip(-10)}
                    className="rounded-xl gap-1.5 font-bold"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>-10ث</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={togglePlay}
                    className="rounded-xl gap-1.5 font-black px-4"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current" />
                    )}
                    <span>{isPlaying ? 'إيقاف' : 'تشغيل'}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => skip(10)}
                    className="rounded-xl gap-1.5 font-bold"
                  >
                    <span>+10ث</span>
                    <RotateCw className="w-4 h-4" />
                  </Button>
                  {videoQueue.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={playNextVideo}
                      className="rounded-xl gap-1.5 font-bold text-primary border-primary/30 hover:bg-primary/10"
                      title="تشغيل الدرس التالي (N)"
                    >
                      <SkipForward className="w-4 h-4" />
                      <span>التالي</span>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={cyclePlaybackSpeed}
                    className="rounded-xl font-mono font-black px-3"
                    title="سرعة التشغيل"
                  >
                    {playbackRate}x
                  </Button>
                  <Button
                    type="button"
                    variant={sleepRemainingSec > 0 || sleepAtEndOfVideo ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setShowSleepMenu((v) => !v);
                      setShowQueuePanel(false);
                    }}
                    className="rounded-xl gap-1.5 font-bold px-3"
                    title="مؤقت النوم"
                  >
                    <Moon className="w-4 h-4" />
                    <span className="text-xs font-mono">
                      {sleepRemainingSec > 0
                        ? formatTime(sleepRemainingSec)
                        : sleepAtEndOfVideo
                        ? 'نهاية الدرس'
                        : 'النوم'}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant={showQueuePanel ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setShowQueuePanel((v) => !v);
                      setShowSleepMenu(false);
                    }}
                    className="rounded-xl gap-1.5 font-bold px-3"
                    title="قائمة الانتظار"
                  >
                    <ListVideo className="w-4 h-4" />
                    <span>قائمة الانتظار</span>
                    {videoQueue.length > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-primary/15 text-primary text-[11px] font-mono">
                        {videoQueue.length}
                      </span>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={toggleMute}
                    className="rounded-xl w-9 h-9"
                    title={isMuted ? 'إلغاء الكتم' : 'كتم الصوت'}
                    aria-label={isMuted ? 'إلغاء الكتم' : 'كتم الصوت'}
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={toggleNativePiP}
                    className="rounded-xl gap-1.5 font-bold"
                    title="نافذة عائمة خارج المتصفح"
                  >
                    <PictureInPicture className="w-4 h-4" />
                    <span className="hidden sm:inline">عائم</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      markVideoAsComplete();
                      hidePlayer();
                    }}
                    className="rounded-xl gap-1.5 font-bold"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span className="hidden sm:inline">مكتمل</span>
                  </Button>
                  {iframeTrack.slug && (
                    <Button asChild variant="outline" size="sm" className="rounded-xl gap-1.5 font-bold">
                      <Link
                        href={`/lectures/${iframeTrack.slug}`}
                        onClick={() => setIsExpanded(false)}
                      >
                        <span>تفاصيل الدرس</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5" dir="ltr">
                <div className="relative w-full h-2 bg-muted rounded-full overflow-hidden cursor-pointer">
                  <div
                    className="absolute inset-y-0 left-0 bg-primary transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                  <input
                    type="range"
                    min="0"
                    max={duration || 100}
                    step="0.5"
                    value={currentTime}
                    onChange={handleSeek}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  />
                </div>
                <div className="flex justify-between text-xs font-mono text-muted-foreground">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* Expanded Sleep Timer / Queue Panels */}
              {showSleepMenu && (
                <div
                  dir="rtl"
                  className="p-3 rounded-2xl border border-border/70 bg-card/95 shadow-lg flex flex-wrap items-center justify-between gap-2 text-right"
                >
                  <div className="flex items-center gap-2 text-xs font-black text-foreground">
                    <Moon className="w-4 h-4 text-primary" />
                    <span>مؤقت النوم:</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[15, 30, 45, 60].map((mins) => (
                      <Button
                        key={mins}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => startSleepTimer(mins)}
                        className="h-7 rounded-full text-xs font-bold px-2.5"
                      >
                        {mins} د
                      </Button>
                    ))}
                    <Button
                      type="button"
                      size="sm"
                      variant={sleepAtEndOfVideo ? 'default' : 'outline'}
                      onClick={enableSleepAtEnd}
                      className="h-7 rounded-full text-xs font-bold px-2.5"
                    >
                      نهاية الدرس
                    </Button>
                    {(sleepRemainingSec > 0 || sleepAtEndOfVideo) && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={cancelSleepTimer}
                        className="h-7 rounded-full text-xs font-bold text-destructive hover:text-destructive px-2.5"
                      >
                        إلغاء
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {showQueuePanel && (
                <div
                  dir="rtl"
                  className="p-3.5 rounded-2xl border border-border/70 bg-card/95 shadow-lg space-y-2.5 text-right"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ListVideo className="w-4 h-4 text-primary" />
                      <span className="text-xs font-black text-foreground">
                        قائمة الانتظار ({videoQueue.length})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAutoplayNextVideo(!autoplayNextVideo)}
                        className={cn(
                          'px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors',
                          autoplayNextVideo
                            ? 'bg-primary/15 text-primary border-primary/30'
                            : 'bg-muted text-muted-foreground border-border'
                        )}
                      >
                        التشغيل التلقائي: {autoplayNextVideo ? 'مفعّل' : 'متوقف'}
                      </button>
                      {videoQueue.length > 0 && (
                        <button
                          type="button"
                          onClick={clearVideoQueue}
                          className="text-[11px] font-bold text-muted-foreground hover:text-destructive inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>مسح الكل</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {videoQueue.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      لا توجد دروس في قائمة الانتظار. يمكنك إضافة دروس من أي بطاقة درس عبر زر «إضافة لقائمة انتظار الفيديو».
                    </p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto space-y-1.5 pr-0.5">
                      {videoQueue.map((item, idx) => (
                        <div
                          key={`${item.src}-${idx}`}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-muted/50 hover:bg-muted transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => playIframe(item)}
                            className="min-w-0 flex-1 text-right flex items-center gap-2"
                          >
                            <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                              {idx + 1}.
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-foreground truncate">{item.title}</p>
                              {item.programName && (
                                <p className="text-[10px] text-primary/80 truncate">{item.programName}</p>
                              )}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromVideoQueue(item.src)}
                            className="h-6 w-6 rounded-full inline-flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-background shrink-0"
                            title="إزالة من القائمة"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="pt-1 border-t border-border/50 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    <Keyboard className="w-3 h-3 shrink-0" />
                    <span>اختصارات: Space تشغيل/إيقاف • ←/→ ±10ث • M كتم • N التالي</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ─── Floating Audio-Only Slim Bar (only when user collapses video) ─── */}
        {!isExpanded && isCollapsedMini && (
          <div
            dir="rtl"
            onMouseDown={(e) => handlePointerStart(e, 'move')}
            onTouchStart={(e) => handlePointerStart(e, 'move')}
            className="flex items-center justify-between gap-2 px-3 py-2.5 bg-zinc-950 text-white touch-none cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <button
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                onClick={togglePlay}
                className="h-7 w-7 rounded-full bg-primary text-primary-foreground inline-flex items-center justify-center shrink-0"
                title={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate">{iframeTrack.title}</p>
                <p className="text-[10px] font-mono text-white/60">
                  {formatTime(currentTime)}
                  {duration > 0 ? ` / ${formatTime(duration)}` : ''}
                </p>
              </div>
            </div>
            <div
              className="flex items-center gap-1 shrink-0"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  setIsCollapsedMini(false);
                  setPosition((prev) => clampPosition(prev.x, prev.y, width, false));
                }}
                className="h-7 w-7 rounded-full inline-flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10"
                title="إظهار الفيديو"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={hidePlayer}
                className="h-7 w-7 rounded-full inline-flex items-center justify-center text-white/80 hover:text-red-400 hover:bg-white/10"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ─── Optional Compact Utilities Drawer (Only open on click) ─── */}
        {!isExpanded && isMiniMenuOpen && (
          <div
            dir="rtl"
            className="px-3 py-2.5 border-t border-white/10 bg-zinc-950/95 text-white flex flex-wrap items-center justify-between gap-1.5"
          >
            <button
              type="button"
              onClick={() => {
                const nextMini = !isCollapsedMini;
                setIsCollapsedMini(nextMini);
                setIsMiniMenuOpen(false);
                setPosition((prev) => clampPosition(prev.x, prev.y, width, nextMini));
              }}
              className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-bold inline-flex items-center gap-1"
            >
              <Minimize2 className="w-3 h-3" />
              <span>{isCollapsedMini ? 'إظهار الفيديو' : 'صوت فقط'}</span>
            </button>

            <button
              type="button"
              onClick={cycleWidthPreset}
              className="hidden sm:inline-flex px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-bold items-center gap-1"
            >
              <Scaling className="w-3 h-3" />
              <span>الحجم</span>
            </button>

            <button
              type="button"
              onClick={toggleNativePiP}
              className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-bold inline-flex items-center gap-1"
            >
              <PictureInPicture className="w-3 h-3" />
              <span>خارج المتصفح</span>
            </button>

            {iframeTrack.slug && (
              <Link
                href={`/lectures/${iframeTrack.slug}`}
                className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-bold inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                <span>الدرس</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => {
                markVideoAsComplete();
                hidePlayer();
              }}
              className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 text-[11px] font-bold inline-flex items-center gap-1"
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>مكتمل</span>
            </button>
          </div>
        )}

        {/* ─── Floating Docked Sleep Timer / Up Next Drawer (OUTSIDE video frame) ─── */}
        {!isExpanded && showSleepMenu && (
          <div
            dir="rtl"
            className="px-3 py-2.5 border-t border-white/10 bg-zinc-950/95 text-white space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black inline-flex items-center gap-1.5">
                <Moon className="w-3.5 h-3.5 text-primary" />
                <span>مؤقت النوم</span>
              </span>
              {(sleepRemainingSec > 0 || sleepAtEndOfVideo) && (
                <button
                  type="button"
                  onClick={cancelSleepTimer}
                  className="text-[10px] font-bold text-red-400 hover:underline"
                >
                  إلغاء المؤقت
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[15, 30, 45, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => startSleepTimer(mins)}
                  className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-primary/25 text-[11px] font-bold transition-colors"
                >
                  {mins} د
                </button>
              ))}
              <button
                type="button"
                onClick={enableSleepAtEnd}
                className={cn(
                  'px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors',
                  sleepAtEndOfVideo
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-white/10 hover:bg-primary/25'
                )}
              >
                نهاية الدرس
              </button>
            </div>
          </div>
        )}

        {!isExpanded && showQueuePanel && (
          <div
            dir="rtl"
            className="px-3 py-2.5 border-t border-white/10 bg-zinc-950/95 text-white space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black inline-flex items-center gap-1.5">
                <ListVideo className="w-3.5 h-3.5 text-primary" />
                <span>قائمة الانتظار ({videoQueue.length})</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAutoplayNextVideo(!autoplayNextVideo)}
                  className={cn(
                    'px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors',
                    autoplayNextVideo
                      ? 'bg-primary/25 text-primary-foreground'
                      : 'bg-white/10 text-white/70'
                  )}
                >
                  تلقائي: {autoplayNextVideo ? 'نعم' : 'لا'}
                </button>
                {videoQueue.length > 0 && (
                  <button
                    type="button"
                    onClick={clearVideoQueue}
                    className="text-[10px] font-bold text-white/60 hover:text-red-400"
                    title="مسح القائمة"
                  >
                    مسح
                  </button>
                )}
              </div>
            </div>

            {videoQueue.length === 0 ? (
              <p className="text-[11px] text-white/65 leading-relaxed">
                القائمة فارغة. أضف دروساً من بطاقات المحاضرات لتشغيلها تباعاً.
              </p>
            ) : (
              <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
                {videoQueue.map((item, idx) => (
                  <div
                    key={`${item.src}-${idx}`}
                    className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => playIframe(item)}
                      className="min-w-0 flex-1 text-right flex items-center gap-1.5"
                    >
                      <span className="text-[10px] font-mono text-white/55 shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="text-[11px] font-bold truncate">
                        {item.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromVideoQueue(item.src)}
                      className="h-5 w-5 rounded-full inline-flex items-center justify-center text-white/60 hover:text-red-400 shrink-0"
                      title="إزالة"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[10px] text-white/50 pt-1 border-t border-white/10 truncate">
              اختصارات: Space تشغيل • ←/→ ±10ث • M كتم • N التالي
            </p>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
