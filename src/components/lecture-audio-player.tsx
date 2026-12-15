'use client';

import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import Image from 'next/image';
import { Pause, Play, RotateCcw, RotateCw, Volume2 } from 'lucide-react';
import { formatDuration, cn } from '@/lib/utils';
import type { Lecture } from '@/lib/types';

export interface LectureAudioPlayerHandle {
  seekTo: (seconds: number) => void;
  pause: () => void;
}

interface LectureAudioPlayerProps {
  lecture: Lecture;
  videoId: string | null;
  playableAudioSrc: string;
  imageUrl: string;
  initialTime: number;
  playbackRate?: number;
  onPlaybackRateChange?: (rate: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  onTimeUpdate: (time: number) => void;
  onDurationChange: (duration: number) => void;
  onEnded: () => void;
}

export const LectureAudioPlayer = forwardRef<LectureAudioPlayerHandle, LectureAudioPlayerProps>(
  function LectureAudioPlayer(
    {
      lecture,
      videoId,
      playableAudioSrc,
      imageUrl,
      initialTime,
      playbackRate: externalPlaybackRate,
      onPlaybackRateChange,
      onPlayingChange,
      onTimeUpdate,
      onDurationChange,
      onEnded,
    },
    ref
  ) {
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(initialTime);
    const [duration, setDuration] = useState(lecture.duration || 0);
    const [internalPlaybackRate, setInternalPlaybackRate] = useState(externalPlaybackRate ?? 1);
    const [audioVolume, setAudioVolume] = useState(0.85);

    const playbackRate = externalPlaybackRate ?? internalPlaybackRate;
    const updatePlaybackRate = (rate: number) => {
      setInternalPlaybackRate(rate);
      onPlaybackRateChange?.(rate);
    };

    const inlineAudioRef = useRef<HTMLAudioElement | null>(null);
    const ytPlayerRef = useRef<any>(null);
    const ytContainerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const rafRef = useRef<number>(0);

    const onEndedRef = useRef(onEnded);
    const playbackRateRef = useRef(playbackRate);
    const initialTimeRef = useRef(initialTime);
    const hasAppliedInitialTimeRef = useRef(false);

    useEffect(() => {
      onEndedRef.current = onEnded;
      playbackRateRef.current = playbackRate;
      initialTimeRef.current = initialTime;
    }, [onEnded, playbackRate, initialTime]);

    useEffect(() => {
      onPlayingChange?.(isPlaying);
    }, [isPlaying, onPlayingChange]);

    // High-frequency time sync for native <audio> word-by-word karaoke
    useEffect(() => {
      if (videoId || !isPlaying) return;
      const interval = setInterval(() => {
        if (inlineAudioRef.current && !inlineAudioRef.current.paused) {
          const t = inlineAudioRef.current.currentTime;
          setCurrentTime(t);
          onTimeUpdate(t);
        }
      }, 100);
      return () => clearInterval(interval);
    }, [videoId, isPlaying, onTimeUpdate]);

    useImperativeHandle(ref, () => ({
      seekTo: (seconds: number) => {
        if (videoId && ytPlayerRef.current?.seekTo) {
          ytPlayerRef.current.seekTo(seconds, true);
          ytPlayerRef.current.playVideo?.();
        } else if (inlineAudioRef.current) {
          inlineAudioRef.current.currentTime = seconds;
          if (inlineAudioRef.current.paused) {
            inlineAudioRef.current.play().catch(() => {});
          }
        }
        setCurrentTime(seconds);
        onTimeUpdate(seconds);
      },
      pause: () => {
        if (videoId && ytPlayerRef.current?.pauseVideo) {
          try {
            ytPlayerRef.current.pauseVideo();
          } catch {}
        }
        if (inlineAudioRef.current) {
          inlineAudioRef.current.pause();
        }
        setIsPlaying(false);
      },
    }));

    // Sync initialTime into native audio or YT element
    useEffect(() => {
      if (initialTime <= 0 || hasAppliedInitialTimeRef.current) return;
      if (inlineAudioRef.current) {
        hasAppliedInitialTimeRef.current = true;
        inlineAudioRef.current.currentTime = initialTime;
        setCurrentTime(initialTime);
      } else if (ytPlayerRef.current?.seekTo) {
        hasAppliedInitialTimeRef.current = true;
        try {
          ytPlayerRef.current.seekTo(initialTime, true);
          setCurrentTime(initialTime);
        } catch {}
      }
    }, [initialTime]);

    // Sync volume
    useEffect(() => {
      if (inlineAudioRef.current) {
        inlineAudioRef.current.volume = audioVolume;
      }
      if (ytPlayerRef.current?.setVolume) {
        try {
          ytPlayerRef.current.setVolume(audioVolume * 100);
        } catch {}
      }
    }, [audioVolume]);

    // Sync playback rate
    useEffect(() => {
      if (inlineAudioRef.current) {
        inlineAudioRef.current.playbackRate = playbackRate;
      }
      if (ytPlayerRef.current?.setPlaybackRate) {
        try {
          ytPlayerRef.current.setPlaybackRate(playbackRate);
        } catch {}
      }
    }, [playbackRate]);

    // Safely load & initialize hidden YT player for audio-only mode without clobbering global callbacks
    useEffect(() => {
      if (!videoId || !ytContainerRef.current) return;

      let cancelled = false;
      let pollInterval: ReturnType<typeof setInterval> | null = null;
      let apiWaitInterval: ReturnType<typeof setInterval> | null = null;

      const mountPlayer = () => {
        if (cancelled || !ytContainerRef.current) return;
        const YT = (window as any).YT;
        if (!YT?.Player) return;

        if (ytPlayerRef.current?.destroy) {
          try {
            ytPlayerRef.current.destroy();
          } catch {}
        }

        ytPlayerRef.current = new YT.Player(ytContainerRef.current, {
          videoId,
          width: '0',
          height: '0',
          playerVars: {
            autoplay: 1,
            controls: 0,
            rel: 0,
            modestbranding: 1,
            start: initialTime > 0 ? Math.floor(initialTime) : undefined,
          },
          events: {
            onReady: (e: any) => {
              if (cancelled) return;
              const dur = e.target.getDuration?.() || lecture.duration || 0;
              if (dur > 0) {
                setDuration(dur);
                onDurationChange(dur);
              }
              e.target.setVolume?.(audioVolume * 100);
              if (playbackRateRef.current && playbackRateRef.current !== 1) {
                try {
                  e.target.setPlaybackRate?.(playbackRateRef.current);
                } catch {}
              }
              if (initialTimeRef.current > 0) {
                hasAppliedInitialTimeRef.current = true;
              }
              e.target.playVideo?.();
              setIsPlaying(true);

              pollInterval = setInterval(() => {
                if (!ytPlayerRef.current?.getCurrentTime) return;
                const t = ytPlayerRef.current.getCurrentTime();
                const d = ytPlayerRef.current.getDuration?.() || 0;
                setCurrentTime(t);
                onTimeUpdate(t);
                if (d > 0) {
                  setDuration(d);
                  onDurationChange(d);
                }
              }, 100);
            },
            onStateChange: (e: any) => {
              if (e.data === 1) setIsPlaying(true);
              else if (e.data === 2 || e.data === 0) setIsPlaying(false);
              if (e.data === 0) onEndedRef.current();
            },
          },
        });
      };

      if ((window as any).YT?.Player) {
        mountPlayer();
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
            mountPlayer();
          }
        }, 150);
      }

      return () => {
        cancelled = true;
        if (pollInterval) clearInterval(pollInterval);
        if (apiWaitInterval) clearInterval(apiWaitInterval);
        if (ytPlayerRef.current?.destroy) {
          try {
            ytPlayerRef.current.destroy();
          } catch {}
          ytPlayerRef.current = null;
        }
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [videoId]);

    // Media Session lock-screen controls
    useEffect(() => {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: lecture.title,
          artist: lecture.programName || lecture.seriesTitle || 'وقفة',
          album: lecture.seriesTitle || '',
          artwork: [{ src: imageUrl, sizes: '512x512', type: 'image/jpeg' }],
        });

        navigator.mediaSession.setActionHandler('play', () => {
          if (videoId) ytPlayerRef.current?.playVideo?.();
          else inlineAudioRef.current?.play().catch(() => {});
          setIsPlaying(true);
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          if (videoId) ytPlayerRef.current?.pauseVideo?.();
          else inlineAudioRef.current?.pause();
          setIsPlaying(false);
        });
        navigator.mediaSession.setActionHandler('seekbackward', (details) => {
          const skip = details.seekOffset ?? 10;
          const cur = videoId
            ? ytPlayerRef.current?.getCurrentTime?.() ?? 0
            : inlineAudioRef.current?.currentTime ?? 0;
          const next = Math.max(0, cur - skip);
          if (videoId) ytPlayerRef.current?.seekTo?.(next, true);
          else if (inlineAudioRef.current) inlineAudioRef.current.currentTime = next;
          setCurrentTime(next);
        });
        navigator.mediaSession.setActionHandler('seekforward', (details) => {
          const skip = details.seekOffset ?? 10;
          const cur = videoId
            ? ytPlayerRef.current?.getCurrentTime?.() ?? 0
            : inlineAudioRef.current?.currentTime ?? 0;
          const next = Math.min(duration || Infinity, cur + skip);
          if (videoId) ytPlayerRef.current?.seekTo?.(next, true);
          else if (inlineAudioRef.current) inlineAudioRef.current.currentTime = next;
          setCurrentTime(next);
        });
      } catch {}

      return () => {
        try {
          (['play', 'pause', 'seekbackward', 'seekforward'] as MediaSessionAction[]).forEach((action) => {
            navigator.mediaSession.setActionHandler(action, null);
          });
        } catch {}
      };
    }, [lecture, imageUrl, videoId, duration]);

    // Canvas audio equalizer: runs RAF ONLY while audio is playing (zero idle drain)
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const BAR_COUNT = 36;
      const phases = Array.from({ length: BAR_COUNT }, (_, i) => i * 0.42);
      const speeds = Array.from({ length: BAR_COUNT }, (_, i) => 0.3 + (i % 7) * 0.04);

      const drawBars = (ts: number) => {
        const now = ts / 1000;
        const W = canvas.width;
        const H = canvas.height;
        ctx.clearRect(0, 0, W, H);
        const barW = (W / BAR_COUNT) * 0.62;
        const gap = (W / BAR_COUNT) * 0.38;

        for (let i = 0; i < BAR_COUNT; i++) {
          const amp = isPlaying
            ? Math.abs(
                Math.sin(now * speeds[i] * 6 + phases[i]) * 0.55 +
                  Math.sin(now * speeds[i] * 3 + phases[i] * 1.7) * 0.45
              )
            : 0.14 + (i % 3) * 0.04;
          const barH = Math.max(4, amp * H * 0.85);
          const x = i * (barW + gap) + gap / 2;
          const y = H - barH;

          ctx.fillStyle = isPlaying ? 'rgba(191, 239, 69, 0.88)' : 'rgba(255, 255, 255, 0.25)';
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(x, y, barW, barH, barW / 2);
          } else {
            ctx.rect(x, y, barW, barH);
          }
          ctx.fill();
        }
      };

      if (!isPlaying) {
        drawBars(0);
        return;
      }

      const loop = (ts: number) => {
        drawBars(ts);
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(rafRef.current);
    }, [isPlaying]);

    const seekBy = (delta: number) => {
      const cur = videoId
        ? ytPlayerRef.current?.getCurrentTime?.() ?? currentTime
        : inlineAudioRef.current?.currentTime ?? currentTime;
      const maxDur = duration || lecture.duration || Infinity;
      const target = Math.max(0, Math.min(maxDur, cur + delta));
      if (videoId && ytPlayerRef.current?.seekTo) {
        ytPlayerRef.current.seekTo(target, true);
      } else if (inlineAudioRef.current) {
        inlineAudioRef.current.currentTime = target;
      }
      setCurrentTime(target);
      onTimeUpdate(target);
    };

    const togglePlay = () => {
      if (videoId && ytPlayerRef.current) {
        if (isPlaying) ytPlayerRef.current.pauseVideo?.();
        else ytPlayerRef.current.playVideo?.();
      } else if (inlineAudioRef.current) {
        if (isPlaying) inlineAudioRef.current.pause();
        else inlineAudioRef.current.play().catch(() => {});
      }
    };

    return (
      <div className="w-full h-full flex flex-col md:flex-row items-center justify-between gap-6 p-6 md:p-10 relative overflow-hidden bg-gradient-to-br from-[#0d2d22] via-zinc-900 to-black">
        <Image
          src={imageUrl}
          fill
          className="object-cover opacity-20 blur-3xl scale-125 select-none pointer-events-none"
          alt=""
        />

        {videoId ? (
          <div ref={ytContainerRef} className="absolute w-0 h-0 overflow-hidden pointer-events-none" aria-hidden />
        ) : (
          <audio
            ref={inlineAudioRef}
            src={playableAudioSrc}
            preload="metadata"
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              setCurrentTime(t);
              onTimeUpdate(t);
            }}
            onDurationChange={(e) => {
              const d = e.currentTarget.duration;
              if (d > 0) {
                setDuration(d);
                onDurationChange(d);
              }
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={onEnded}
          />
        )}

        {/* Cover Art */}
        <div className="flex flex-col items-center md:items-start gap-3.5 z-10 md:w-5/12">
          <div className="relative w-32 h-32 md:w-44 md:h-44 rounded-2xl overflow-hidden shadow-2xl border border-white/15">
            <Image
              src={imageUrl}
              fill
              className={cn('object-cover transition-transform duration-700', isPlaying && 'scale-105')}
              alt={lecture.title}
            />
          </div>
          <div className="text-center md:text-right space-y-1">
            <h2 className="text-base md:text-lg font-bold text-white line-clamp-2 leading-snug">
              {lecture.title}
            </h2>
            {lecture.programName && (
              <p className="text-xs text-spotlight-accent font-semibold">{lecture.programName}</p>
            )}
          </div>
        </div>

        {/* Audio Controls */}
        <div className="flex flex-col justify-center items-center w-full md:w-7/12 gap-4 z-10">
          <canvas ref={canvasRef} width={320} height={44} className="w-full h-11 rounded-xl" />

          <div className="w-full space-y-1">
            <input
              type="range"
              min="0"
              max={duration || lecture.duration || 1}
              step="1"
              value={currentTime}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                setCurrentTime(val);
                onTimeUpdate(val);
                if (videoId && ytPlayerRef.current?.seekTo) {
                  ytPlayerRef.current.seekTo(val, true);
                } else if (inlineAudioRef.current) {
                  inlineAudioRef.current.currentTime = val;
                }
              }}
              className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-spotlight-accent"
            />
            <div className="flex justify-between text-[11px] text-white/70 font-mono">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration || lecture.duration || 0)}</span>
            </div>
          </div>

          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => seekBy(-10)}
              className="p-2.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-all active:scale-95 cursor-pointer"
              title="تراجع 10 ثوانٍ"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              className="p-4 rounded-full bg-primary text-primary-foreground hover:scale-105 transition-all shadow-lg active:scale-95 cursor-pointer"
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
            </button>

            <button
              type="button"
              onClick={() => seekBy(10)}
              className="p-2.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-all active:scale-95 cursor-pointer"
              title="تقدم 10 ثوانٍ"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between w-full border-t border-white/10 pt-3">
            <div className="flex items-center gap-1.5">
              {[0.75, 1, 1.25, 1.5, 1.75, 2].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => updatePlaybackRate(val)}
                  className={cn(
                    'px-2 py-0.5 rounded-md text-[10px] font-bold transition-all border cursor-pointer',
                    playbackRate === val
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-white/5 text-white/70 border-white/15 hover:bg-white/10 hover:text-white'
                  )}
                >
                  {val}x
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Volume2 className="w-3.5 h-3.5 text-white/70" />
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={audioVolume}
                onChange={(e) => setAudioVolume(parseFloat(e.target.value))}
                className="w-16 h-1 bg-white/20 rounded-lg appearance-none cursor-pointer accent-spotlight-accent"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }
);
