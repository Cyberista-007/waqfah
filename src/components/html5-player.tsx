"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import { useAudioPlayer } from './audio-player-provider';
import { Download, Loader2, PictureInPicture, Play, Pause, RotateCcw, RotateCw, Volume2, Captions, Maximize2, X, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { DownloaderModal } from "./downloader-modal";

// Import CSS only on client side
// Import Plyr dynamically for client-side only
const Plyr = dynamic<any>(() => import("plyr-react").then((mod: any) => mod.default || mod.Plyr || mod), {
  ssr: false
});

import "plyr/dist/plyr.css";

interface Html5PlayerProps {
  videoId?: string | null;
  title?: string;
  thumbnailUrl?: string;
  className?: string;
  startTime?: number;
  playbackRate?: number;
  onPlaybackRateChange?: (rate: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  onTimeUpdate?: (time: number) => void;
  onDurationChange?: (duration: number) => void;
  onEnded?: () => void;
  transcript?: any[];
}

export function Html5Player({
  videoId,
  title,
  thumbnailUrl,
  className,
  startTime = 0,
  playbackRate = 1,
  onPlaybackRateChange,
  onPlayingChange,
  onTimeUpdate,
  onDurationChange,
  onEnded,
  transcript,
}: Html5PlayerProps) {
  const { playIframe, videoPlayerRef } = useAudioPlayer();

  const [mounted, setMounted] = useState(false);
  const [isDownloaderOpen, setIsDownloaderOpen] = useState(false);
  const [formats, setFormats] = useState<any[]>([]);
  const [isFetchingFormats, setIsFetchingFormats] = useState(false);

  // Playback State
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolumeState] = useState(100);
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const playerContainerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<any>(null);
  const startTimeRef = useRef(startTime);
  const playbackRateRef = useRef(playbackRate);
  const hasAppliedStartRef = useRef(false);
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onDurationChangeRef = useRef(onDurationChange);
  const onEndedRef = useRef(onEnded);
  const onPlaybackRateChangeRef = useRef(onPlaybackRateChange);
  const onPlayingChangeRef = useRef(onPlayingChange);

  useEffect(() => {
    startTimeRef.current = startTime;
    playbackRateRef.current = playbackRate;
    onTimeUpdateRef.current = onTimeUpdate;
    onDurationChangeRef.current = onDurationChange;
    onEndedRef.current = onEnded;
    onPlaybackRateChangeRef.current = onPlaybackRateChange;
    onPlayingChangeRef.current = onPlayingChange;
  }, [startTime, playbackRate, onTimeUpdate, onDurationChange, onEnded, onPlaybackRateChange, onPlayingChange]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Robustly extract video ID if it's a full URL
  const getCleanVideoId = (idOrUrl: string) => {
    if (!idOrUrl) return null;
    if (idOrUrl.includes('youtube.com') || idOrUrl.includes('youtu.be')) {
      const match = idOrUrl.match(/(?:v=|\/)([0-9A-Za-z_-]{11})(?:$|&|#|\/)/);
      return match ? match[1] : idOrUrl;
    }
    return idOrUrl.trim();
  };

  const cleanVideoId = videoId ? getCleanVideoId(videoId) : null;

  const fetchFormats = async () => {
    if (!cleanVideoId) return;
    setIsFetchingFormats(true);
    try {
      const response = await fetch(`/api/youtube-import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: `https://www.youtube.com/watch?v=${cleanVideoId}`,
          getFormats: true
        })
      });
      const data = await response.json();
      if (data.formats) {
        setFormats(data.formats);
        setIsDownloaderOpen(true);
      }
    } catch (error) {
      console.error("Error fetching formats:", error);
    } finally {
      setIsFetchingFormats(false);
    }
  };

  // Native YouTube API Integration
  useEffect(() => {
    if (!mounted || !cleanVideoId) return;

    let cancelled = false;
    let timeUpdateInterval: NodeJS.Timeout | undefined;
    let apiWaitInterval: NodeJS.Timeout | undefined;
    hasAppliedStartRef.current = false;

    const initYouTubePlayer = () => {
      if (cancelled || !playerContainerRef.current || !(window as any).YT?.Player) return;
      const initialStart = startTimeRef.current > 0 ? Math.floor(startTimeRef.current) : undefined;

      ytPlayerRef.current = new (window as any).YT.Player(playerContainerRef.current, {
        videoId: cleanVideoId,
        playerVars: {
          autoplay: 0,
          controls: 1,
          rel: 0,
          showinfo: 0,
          modestbranding: 1,
          cc_load_policy: 1,
          hl: 'ar',
          ...(initialStart ? { start: initialStart } : {}),
        },
        events: {
          onReady: (event: any) => {
            if (cancelled) return;
            const dur = event.target.getDuration?.() || 0;
            setDuration(dur);
            if (dur > 0) onDurationChangeRef.current?.(dur);
            if (videoPlayerRef) {
              videoPlayerRef.current = event.target;
            }
            if (startTimeRef.current > 0 && !hasAppliedStartRef.current) {
              hasAppliedStartRef.current = true;
              try {
                const cur = event.target.getCurrentTime?.() || 0;
                if (Math.abs(cur - startTimeRef.current) > 2) {
                  event.target.seekTo?.(startTimeRef.current, true);
                }
              } catch {}
            }
            if (playbackRateRef.current && playbackRateRef.current !== 1) {
              try {
                event.target.setPlaybackRate?.(playbackRateRef.current);
              } catch {}
            }

            // High-frequency polling for smooth word-by-word transcript sync
            timeUpdateInterval = setInterval(() => {
              if (event.target?.getCurrentTime) {
                const time = event.target.getCurrentTime();
                setCurrentTime(time);
                onTimeUpdateRef.current?.(time);
              }
            }, 100);
          },
          onStateChange: (event: any) => {
            // 0 = ended, 1 = playing, 2 = paused, 3 = buffering
            if (event.data === 1) {
              setIsPlaying(true);
              onPlayingChangeRef.current?.(true);
            } else if (event.data === 2 || event.data === 3) {
              setIsPlaying(false);
              onPlayingChangeRef.current?.(false);
            } else if (event.data === 0) {
              setIsPlaying(false);
              onPlayingChangeRef.current?.(false);
              onEndedRef.current?.();
            }
          },
          onPlaybackRateChange: (event: any) => {
            if (typeof event?.data === 'number') {
              onPlaybackRateChangeRef.current?.(event.data);
            }
          },
        },
      });
    };

    if ((window as any).YT?.Player) {
      initYouTubePlayer();
    } else {
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
      }
      apiWaitInterval = setInterval(() => {
        if ((window as any).YT?.Player) {
          if (apiWaitInterval) clearInterval(apiWaitInterval);
          initYouTubePlayer();
        }
      }, 150);
    }

    return () => {
      cancelled = true;
      onPlayingChangeRef.current?.(false);
      if (timeUpdateInterval) clearInterval(timeUpdateInterval);
      if (apiWaitInterval) clearInterval(apiWaitInterval);
      if (ytPlayerRef.current?.destroy) {
        try {
          ytPlayerRef.current.destroy();
        } catch {}
      }
      if (videoPlayerRef && videoPlayerRef.current === ytPlayerRef.current) {
        videoPlayerRef.current = null;
      }
    };
  }, [mounted, cleanVideoId, videoPlayerRef]);

  // Sync late-arriving startTime (?t=...) if player mounted before initialTime settled
  useEffect(() => {
    if (startTime > 0 && !hasAppliedStartRef.current && ytPlayerRef.current?.seekTo) {
      hasAppliedStartRef.current = true;
      try {
        ytPlayerRef.current.seekTo(startTime, true);
      } catch {}
    }
  }, [startTime]);

  // Sync external playbackRate changes to YouTube player
  useEffect(() => {
    if (ytPlayerRef.current?.setPlaybackRate) {
      try {
        const current = ytPlayerRef.current.getPlaybackRate?.();
        if (current !== playbackRate) {
          ytPlayerRef.current.setPlaybackRate(playbackRate);
        }
      } catch {}
    }
  }, [playbackRate]);



  const { toast } = useToast();

  const handlePiP = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!cleanVideoId) return;

    // Pause the main video
    if (ytPlayerRef.current?.pauseVideo) {
      ytPlayerRef.current.pauseVideo();
    }

    toast({
      title: "تم تفعيل المشغل العائم",
      description: "يمكنك الآن متابعة المشاهدة أثناء تصفح الموقع.",
    });

    // Trigger the in-page cinematic floating player
    playIframe({
      type: 'youtube',
      src: cleanVideoId,
      title: title || "محاضرة وقفة",
      lectureId: typeof window !== 'undefined' ? window.location.pathname.split('/').pop() : undefined
    });
  };

  const auraImageUrl = thumbnailUrl || (cleanVideoId ? `https://img.youtube.com/vi/${cleanVideoId}/maxresdefault.jpg` : null);

  return (
    <div
      className={cn("relative w-full aspect-video group", className)}
      dir="ltr"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* 🔮 High-End Cinematic AmbiLight Aura (Refined) */}
      {auraImageUrl && mounted && (
        <div className="absolute inset-[-15%] z-0 pointer-events-none opacity-60 group-hover:opacity-100 transition-opacity duration-700 hidden md:block">
          {/* Layer 1: Intense Core Glow */}
          <motion.img
            src={auraImageUrl}
            alt=""
            animate={{ 
              scale: [1, 1.1, 1],
              opacity: isPlaying ? [0.6, 0.9, 0.6] : 0.5
            }}
            transition={{ 
              duration: 4, 
              repeat: Infinity, 
              ease: "easeInOut" 
            }}
            className="absolute inset-0 w-full h-full object-cover blur-[60px] saturate-[2.5] brightness-125"
          />
          
          {/* Layer 2: Wide Ambient Bloom */}
          <motion.img
            src={auraImageUrl}
            alt=""
            animate={{ 
              scale: [1.3, 1.2, 1.3],
              rotate: [0, 2, 0]
            }}
            transition={{ 
              duration: 10, 
              repeat: Infinity, 
              ease: "linear" 
            }}
            className="absolute inset-0 w-full h-full object-cover blur-[100px] saturate-[2] opacity-40 mix-blend-plus-lighter"
          />
        </div>
      )}

      <div className="relative w-full h-full rounded-[2rem] overflow-hidden bg-black ring-1 ring-white/10 shadow-[0_0_50px_rgba(0,0,0,0.8)] z-10 transition-transform duration-700 hover:scale-[1.005]">
        <div className="w-full h-full border-none">
          {mounted ? (
            <div ref={playerContainerRef} className="w-full h-full border-none outline-none" />
          ) : (
            <div className="w-full h-full bg-zinc-900 animate-pulse flex items-center justify-center rounded-3xl">
              <Loader2 className="w-10 h-10 text-primary animate-spin" />
            </div>
          )}
        </div>

        <DownloaderModal
          isOpen={isDownloaderOpen}
          onOpenChange={setIsDownloaderOpen}
          formats={formats}
          title={title || "فيديو"}
          videoId={cleanVideoId}
        />

        </div>
    </div>
  );
}
