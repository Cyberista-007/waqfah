"use client";

import { useState, useRef, useEffect } from "react";
import { Loader2, ExternalLink, AlertCircle, RotateCw } from "lucide-react";
import { useAudioPlayer } from "./audio-player-provider";
import { cn, getVideoIdFromUrl } from "@/lib/utils";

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

function getCleanVideoId(idOrUrl: string): string | null {
  if (!idOrUrl) return null;
  const trimmed = idOrUrl.trim();
  if (/^[0-9A-Za-z_-]{11}$/.test(trimmed)) return trimmed;
  const extracted = getVideoIdFromUrl(trimmed);
  if (extracted && /^[0-9A-Za-z_-]{11}$/.test(extracted)) return extracted;
  const match = trimmed.match(/(?:v=|\/)([0-9A-Za-z_-]{11})(?:$|[?&/#])/);
  return match ? match[1] : null;
}

function getYouTubeErrorMessage(code: number): { title: string; detail: string; canOpenExternal: boolean } {
  switch (code) {
    case 101:
    case 150:
      return {
        title: "التضمين معطّل لهذا الفيديو",
        detail: "صاحب القناة منع تشغيل هذا الفيديو داخل المواقع الخارجية، لكن يمكنك مشاهدته مباشرة على يوتيوب.",
        canOpenExternal: true,
      };
    case 100:
      return {
        title: "الفيديو غير متوفر على يوتيوب",
        detail: "ربما تم حذف الفيديو أو تحويله إلى خاص أو غير مدرج.",
        canOpenExternal: true,
      };
    case 152:
    case 153:
      return {
        title: "تعذر التحقق من نطاق المشغل",
        detail: "حظر يوتيوب التشغيل المضمّن من هذا النطاق أو المتصفح. جرّب فتح الفيديو مباشرة على يوتيوب.",
        canOpenExternal: true,
      };
    case 2:
      return {
        title: "رابط أو معرف الفيديو غير صالح",
        detail: "تأكد من صحة رابط يوتيوب المحفوظ لهذه المحاضرة.",
        canOpenExternal: false,
      };
    default:
      return {
        title: "تعذر تشغيل الفيديو هنا",
        detail: "حدث خطأ مؤقت من مشغل يوتيوب. يمكنك إعادة المحاولة أو فتح المقطع على يوتيوب مباشرة.",
        canOpenExternal: true,
      };
  }
}

export function Html5Player({
  videoId,
  thumbnailUrl,
  className,
  startTime = 0,
  playbackRate = 1,
  onPlaybackRateChange,
  onPlayingChange,
  onTimeUpdate,
  onDurationChange,
  onEnded,
}: Html5PlayerProps) {
  const { videoPlayerRef } = useAudioPlayer();

  const [mounted, setMounted] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [playerError, setPlayerError] = useState<number | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const playerContainerRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<any>(null);
  const startTimeRef = useRef(startTime);
  const playbackRateRef = useRef(playbackRate);
  const hasAppliedStartRef = useRef(false);
  const lastReportedTimeRef = useRef(-1);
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
  }, [
    startTime,
    playbackRate,
    onTimeUpdate,
    onDurationChange,
    onEnded,
    onPlaybackRateChange,
    onPlayingChange,
  ]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const cleanVideoId = videoId ? getCleanVideoId(videoId) : null;

  // Native YouTube IFrame API Integration (event-driven, zero dead polling)
  useEffect(() => {
    if (!mounted || !cleanVideoId) return;

    let cancelled = false;
    let timeUpdateInterval: ReturnType<typeof setInterval> | undefined;
    let prevOnReady: (() => void) | undefined;
    hasAppliedStartRef.current = false;
    lastReportedTimeRef.current = -1;
    setIsReady(false);
    setPlayerError(null);

    const stopTimePolling = () => {
      if (timeUpdateInterval) {
        clearInterval(timeUpdateInterval);
        timeUpdateInterval = undefined;
      }
    };

    const startTimePolling = (target: any) => {
      if (timeUpdateInterval || !target?.getCurrentTime) return;
      // Poll at 250ms ONLY while actively playing; InteractiveTranscript interpolates 60fps in between.
      timeUpdateInterval = setInterval(() => {
        try {
          const time = target.getCurrentTime();
          if (typeof time === "number" && Math.abs(time - lastReportedTimeRef.current) >= 0.15) {
            lastReportedTimeRef.current = time;
            onTimeUpdateRef.current?.(time);
          }
        } catch {
          // Player may have been destroyed
        }
      }, 250);
    };

    const initYouTubePlayer = () => {
      if (cancelled || !playerContainerRef.current || !(window as any).YT?.Player) return;
      const initialStart = startTimeRef.current > 0 ? Math.floor(startTimeRef.current) : undefined;

      ytPlayerRef.current = new (window as any).YT.Player(playerContainerRef.current, {
        videoId: cleanVideoId,
        playerVars: {
          autoplay: 0,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          cc_load_policy: 1,
          hl: "ar",
          playsinline: 1,
          ...(typeof window !== "undefined" && window.location.origin.startsWith("http")
            ? { origin: window.location.origin }
            : {}),
          ...(initialStart ? { start: initialStart } : {}),
        },
        events: {
          onReady: (event: any) => {
            if (cancelled) return;
            setIsReady(true);
            const dur = event.target.getDuration?.() || 0;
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
          },
          onStateChange: (event: any) => {
            // 0 = ended, 1 = playing, 2 = paused, 3 = buffering
            if (event.data === 1) {
              onPlayingChangeRef.current?.(true);
              startTimePolling(event.target);
            } else if (event.data === 2 || event.data === 3) {
              stopTimePolling();
              onPlayingChangeRef.current?.(false);
              try {
                const time = event.target.getCurrentTime?.();
                if (typeof time === "number" && Math.abs(time - lastReportedTimeRef.current) >= 0.05) {
                  lastReportedTimeRef.current = time;
                  onTimeUpdateRef.current?.(time);
                }
              } catch {}
            } else if (event.data === 0) {
              stopTimePolling();
              onPlayingChangeRef.current?.(false);
              onEndedRef.current?.();
            }
          },
          onPlaybackRateChange: (event: any) => {
            if (typeof event?.data === "number") {
              onPlaybackRateChangeRef.current?.(event.data);
            }
          },
          onError: (event: any) => {
            stopTimePolling();
            onPlayingChangeRef.current?.(false);
            setIsReady(true);
            setPlayerError(typeof event?.data === "number" ? event.data : -1);
          },
        },
      });
    };

    if ((window as any).YT?.Player) {
      initYouTubePlayer();
    } else {
      prevOnReady = (window as any).onYouTubeIframeAPIReady;
      (window as any).onYouTubeIframeAPIReady = () => {
        if (typeof prevOnReady === "function") prevOnReady();
        initYouTubePlayer();
      };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        tag.async = true;
        document.head.appendChild(tag);
      }
    }

    return () => {
      cancelled = true;
      stopTimePolling();
      onPlayingChangeRef.current?.(false);
      if (ytPlayerRef.current?.destroy) {
        try {
          ytPlayerRef.current.destroy();
        } catch {}
      }
      if (videoPlayerRef && videoPlayerRef.current === ytPlayerRef.current) {
        videoPlayerRef.current = null;
      }
    };
  }, [mounted, cleanVideoId, videoPlayerRef, retryCount]);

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

  // Use hqdefault.jpg for reliable instant poster (avoids maxresdefault 404 roundtrips)
  const posterUrl =
    (cleanVideoId ? `https://i.ytimg.com/vi/${cleanVideoId}/hqdefault.jpg` : null) ||
    thumbnailUrl ||
    null;

  const errorInfo = playerError !== null ? getYouTubeErrorMessage(playerError) : null;

  return (
    <div className={cn("relative w-full aspect-video bg-black", className)} dir="ltr">
      <div className="relative w-full h-full overflow-hidden bg-black">
        {/* Instant lightweight poster while YouTube iframe initializes */}
        {!isReady && playerError === null && (
          <div className="absolute inset-0 z-0 flex items-center justify-center bg-black">
            {posterUrl && (
              <img
                src={posterUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
            )}
            <div className="relative z-10 flex items-center justify-center w-14 h-14 rounded-full bg-black/60 backdrop-blur-sm border border-white/15">
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
            </div>
          </div>
        )}

        {/* Helpful Arabic fallback when YouTube blocks embedding or video is unavailable */}
        {errorInfo && (
          <div
            dir="rtl"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 p-6 text-center bg-zinc-950/95 text-white"
          >
            {posterUrl && (
              <img
                src={posterUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-15 pointer-events-none"
              />
            )}
            <div className="relative z-10 flex flex-col items-center gap-3 max-w-md">
              <div className="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="text-base sm:text-lg font-black">{errorInfo.title}</h3>
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">{errorInfo.detail}</p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {errorInfo.canOpenExternal && cleanVideoId && (
                  <a
                    href={`https://www.youtube.com/watch?v=${cleanVideoId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>مشاهدة على يوتيوب</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setRetryCount((c) => c + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold border border-white/15 transition-colors cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                  <span>إعادة المحاولة</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="relative z-10 w-full h-full border-none">
          {mounted && <div ref={playerContainerRef} className="w-full h-full border-none outline-none" />}
        </div>
      </div>
    </div>
  );
}
