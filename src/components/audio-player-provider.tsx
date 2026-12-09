
"use client"

import type { ReactNode } from "react";
import { createContext, useContext, useState, useRef, useCallback, useEffect, useMemo } from "react";
import type { Lecture } from "@/lib/types";
import { useUser, useFirestore } from "@/firebase";
import { doc, getDoc, setDoc, Timestamp, runTransaction, increment } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { getVideoIdFromUrl } from "@/lib/utils";

export type Track = Pick<Lecture, 'audioSrc' | 'title' | 'id' | 'seriesId' | 'seriesTitle' | 'seriesSlug' | 'imageId' | 'slug' | 'programName' | 'youtubeUrl'> & { transcript?: Lecture['transcript'] };
export type IframeTrack = {
  type: 'youtube' | 'soundcloud';
  src: string; // youtube videoId or soundcloud URL
  title: string;
  lectureId?: string;
  seriesId?: string;
  programName?: string;
  slug?: string;
};

type AudioPlayerContextType = {
  // Audio state
  track: Track | null;
  isPlaying: boolean;
  isYoutubeAudio: boolean;
  audioRef: React.RefObject<HTMLAudioElement>;
  clipEndTime: number | null;
  playTrack: (track: Track, startTime?: number, endTime?: number | null) => void;
  pauseTrack: () => void;
  closePlayer: () => void;
  togglePlayPause: () => void;
  seekAudio: (seconds: number) => void;
  setAudioRate: (rate: number) => void;
  setAudioVolume: (vol: number) => void;
  setAudioMuted: (muted: boolean) => void;

  // Iframe player state
  iframeTrack: IframeTrack | null;
  isPlayerVisible: boolean;
  videoPlayerRef: React.MutableRefObject<any>;
  playIframe: (track: IframeTrack, queueRest?: IframeTrack[]) => void;
  hidePlayer: () => void;
  setVideoClipEndTime: (endTime: number | null) => void;
  onPlayerStateChange: (event: any) => void;
  markVideoAsComplete: () => Promise<void>;

  // Video queue & sleep-at-end state
  videoQueue: IframeTrack[];
  autoplayNextVideo: boolean;
  setAutoplayNextVideo: (enabled: boolean) => void;
  sleepAtEndOfVideo: boolean;
  setSleepAtEndOfVideo: (enabled: boolean) => void;
  addToVideoQueue: (track: IframeTrack) => void;
  removeFromVideoQueue: (src: string) => void;
  clearVideoQueue: () => void;
  playNextVideo: () => boolean;
};

type AudioProgressContextType = {
  audioCurrentTime: number;
  audioDuration: number;
};

const AudioPlayerContext = createContext<AudioPlayerContextType | undefined>(undefined);
const AudioProgressContext = createContext<AudioProgressContextType>({ audioCurrentTime: 0, audioDuration: 0 });
const SiteTimeContext = createContext<number>(0);

export const AudioPlayerProvider = ({ children }: { children: ReactNode }) => {
  // Audio State
  const [track, setTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [clipEndTime, setClipEndTime] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Hidden YouTube Audio-Only Player state
  const [youtubeAudioId, setYoutubeAudioId] = useState<string | null>(null);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const ytAudioPlayerRef = useRef<any>(null);
  const ytAudioHostRef = useRef<HTMLDivElement>(null);
  const ytAudioStartRef = useRef<number>(0);

  // Iframe Player State
  const [iframeTrack, setIframeTrack] = useState<IframeTrack | null>(null);
  const [isPlayerVisible, setIsPlayerVisible] = useState(false);
  const videoPlayerRef = useRef<any>(null);
  const [videoClipEndTime, setVideoClipEndTime] = useState<number | null>(null);
  const videoUpdateIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [videoQueue, setVideoQueue] = useState<IframeTrack[]>([]);
  const [autoplayNextVideo, setAutoplayNextVideoState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('waqfah_video_autoplay_next');
    return saved === null ? true : saved === 'true';
  });
  const [sleepAtEndOfVideo, setSleepAtEndOfVideo] = useState(false);
  const videoQueueRef = useRef<IframeTrack[]>([]);
  const autoplayNextVideoRef = useRef(autoplayNextVideo);
  const sleepAtEndOfVideoRef = useRef(sleepAtEndOfVideo);

  useEffect(() => {
    videoQueueRef.current = videoQueue;
  }, [videoQueue]);

  useEffect(() => {
    autoplayNextVideoRef.current = autoplayNextVideo;
  }, [autoplayNextVideo]);

  useEffect(() => {
    sleepAtEndOfVideoRef.current = sleepAtEndOfVideo;
  }, [sleepAtEndOfVideo]);

  const setAutoplayNextVideo = useCallback((enabled: boolean) => {
    setAutoplayNextVideoState(enabled);
    if (typeof window !== 'undefined') {
      localStorage.setItem('waqfah_video_autoplay_next', String(enabled));
    }
  }, []);

  // Site Time State
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [siteTimeInSeconds, setSiteTimeInSeconds] = useState(0);
  const [hasInitializedTime, setHasInitializedTime] = useState(false);
  const lastSaveTime = useRef(Date.now());
  const updateIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const pauseTrack = useCallback(() => {
    setIsPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (ytAudioPlayerRef.current && typeof ytAudioPlayerRef.current.pauseVideo === 'function') {
      try { ytAudioPlayerRef.current.pauseVideo(); } catch {}
    }
  }, []);

  const pauseVideo = useCallback(() => {
    if (videoPlayerRef.current && typeof videoPlayerRef.current.pauseVideo === 'function') {
      videoPlayerRef.current.pauseVideo();
    }
  }, []);

  // Load / sync hidden YouTube Audio-Only player when youtubeAudioId changes
  useEffect(() => {
    if (!youtubeAudioId) {
      if (ytAudioPlayerRef.current && typeof ytAudioPlayerRef.current.destroy === 'function') {
        try { ytAudioPlayerRef.current.destroy(); } catch {}
        ytAudioPlayerRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const initPlayer = () => {
      if (cancelled || !ytAudioHostRef.current || !(window as any).YT?.Player) return;

      if (ytAudioPlayerRef.current && typeof ytAudioPlayerRef.current.loadVideoById === 'function') {
        try {
          ytAudioPlayerRef.current.loadVideoById({
            videoId: youtubeAudioId,
            startSeconds: Math.floor(ytAudioStartRef.current || 0),
          });
          setIsPlaying(true);
          return;
        } catch {}
      }

      ytAudioHostRef.current.innerHTML = '';
      const playerDiv = document.createElement('div');
      ytAudioHostRef.current.appendChild(playerDiv);

      ytAudioPlayerRef.current = new (window as any).YT.Player(playerDiv, {
        width: '1',
        height: '1',
        videoId: youtubeAudioId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          start: Math.floor(ytAudioStartRef.current || 0),
        },
        events: {
          onReady: (event: any) => {
            if (cancelled) return;
            try {
              const savedVol = parseFloat(localStorage.getItem('audioPlayerVolume') || '1');
              event.target.setVolume(Math.round(savedVol * 100));
              const savedRate = parseFloat(localStorage.getItem('audioPlayerSpeed') || '1');
              if (typeof event.target.setPlaybackRate === 'function') {
                event.target.setPlaybackRate(savedRate);
              }
              event.target.playVideo();
              const dur = event.target.getDuration?.() || 0;
              if (dur > 0) setAudioDuration(dur);
              setIsPlaying(true);
            } catch {}
          },
          onStateChange: (event: any) => {
            if (cancelled) return;
            const YTState = (window as any).YT?.PlayerState;
            if (!YTState) return;
            if (event.data === YTState.PLAYING) {
              setIsPlaying(true);
              const dur = event.target.getDuration?.() || 0;
              if (dur > 0) setAudioDuration(dur);
            } else if (event.data === YTState.PAUSED) {
              setIsPlaying(false);
            } else if (event.data === YTState.ENDED) {
              setIsPlaying(false);
            }
          },
        },
      });
    };

    if ((window as any).YT?.Player) {
      initPlayer();
    } else {
      const existingScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
      if (!existingScript) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
      const prevReady = (window as any).onYouTubeIframeAPIReady;
      (window as any).onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === 'function') prevReady();
        initPlayer();
      };
      const poll = setInterval(() => {
        if ((window as any).YT?.Player) {
          clearInterval(poll);
          initPlayer();
        }
      }, 200);
      return () => {
        cancelled = true;
        clearInterval(poll);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [youtubeAudioId]);

  // Poll YouTube audio progress & handle clipEndTime
  useEffect(() => {
    if (!youtubeAudioId) return;
    const interval = setInterval(() => {
      const player = ytAudioPlayerRef.current;
      if (!player || typeof player.getCurrentTime !== 'function') return;
      try {
        const cur = player.getCurrentTime() || 0;
        const dur = player.getDuration?.() || 0;
        setAudioCurrentTime(cur);
        if (dur > 0) setAudioDuration(dur);
        if (clipEndTime && cur >= clipEndTime) {
          pauseTrack();
          setClipEndTime(null);
        }
      } catch {}
    }, 400);
    return () => clearInterval(interval);
  }, [youtubeAudioId, clipEndTime, pauseTrack]);

  // Sync native <audio> progress
  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl || youtubeAudioId) return;

    const onTime = () => {
      setAudioCurrentTime(audioEl.currentTime || 0);
      setAudioDuration(audioEl.duration || 0);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audioEl.addEventListener('timeupdate', onTime);
    audioEl.addEventListener('loadedmetadata', onTime);
    audioEl.addEventListener('play', onPlay);
    audioEl.addEventListener('pause', onPause);
    return () => {
      audioEl.removeEventListener('timeupdate', onTime);
      audioEl.removeEventListener('loadedmetadata', onTime);
      audioEl.removeEventListener('play', onPlay);
      audioEl.removeEventListener('pause', onPause);
    };
  }, [youtubeAudioId]);

  const playTrack = useCallback((newTrack: Track, startTime: number = 0, endTime: number | null = null) => {
    const resolvedSrc = newTrack.audioSrc || newTrack.youtubeUrl || '';
    if (!resolvedSrc) return;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('waqfah:media-started', { detail: { source: 'lecture' } }));
    }
    if (isPlayerVisible) {
      pauseVideo();
    }
    setVideoClipEndTime(null);
    setClipEndTime(endTime);

    const normalizedTrack: Track = { ...newTrack, audioSrc: resolvedSrc };
    const vId = getVideoIdFromUrl(resolvedSrc) || getVideoIdFromUrl(newTrack.youtubeUrl);
    if (vId) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
      }
      ytAudioStartRef.current = startTime;
      setAudioCurrentTime(startTime);
      setAudioDuration(0);
      setTrack(normalizedTrack);
      if (youtubeAudioId === vId && ytAudioPlayerRef.current?.seekTo) {
        try {
          ytAudioPlayerRef.current.seekTo(startTime, true);
          ytAudioPlayerRef.current.playVideo();
          setIsPlaying(true);
        } catch {}
      } else {
        setYoutubeAudioId(vId);
      }
      return;
    }

    // Native direct audio URL
    setYoutubeAudioId(null);
    setAudioCurrentTime(startTime);
    setAudioDuration(0);

    if (track?.id !== normalizedTrack.id) {
      setTrack(normalizedTrack);
      if (audioRef.current) {
        const el = audioRef.current;
        el.crossOrigin = 'anonymous';
        el.onerror = () => {
          if (el.crossOrigin === 'anonymous') {
            el.removeAttribute('crossOrigin');
            el.src = resolvedSrc;
            el.load();
            el.play().then(() => setIsPlaying(true)).catch(() => {});
          }
        };
        el.src = resolvedSrc;
        el.load();
      }
    }

    setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.currentTime = startTime;
        audioRef.current.play().then(() => {
          setIsPlaying(true);
        }).catch(e => console.error("Error playing audio:", e));
      }
    }, 50);
  }, [isPlayerVisible, pauseVideo, track?.id, youtubeAudioId]);

  const playIframe = useCallback((iframe: IframeTrack, queueRest?: IframeTrack[]) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('waqfah:media-started', { detail: { source: 'video' } }));
    }
    pauseTrack();
    setClipEndTime(null);
    setIframeTrack({ ...iframe });
    setIsPlayerVisible(true);
    if (Array.isArray(queueRest)) {
      setVideoQueue(queueRest.filter((item) => item.src !== iframe.src));
    } else {
      setVideoQueue((prev) => prev.filter((item) => item.src !== iframe.src));
    }
  }, [pauseTrack]);

  const addToVideoQueue = useCallback((item: IframeTrack) => {
    if (iframeTrack?.src === item.src) {
      toast({
        title: "الدرس قيد التشغيل حالياً",
        description: item.title,
      });
      return;
    }
    if (videoQueueRef.current.some((q) => q.src === item.src)) {
      toast({
        title: "موجود بالفعل في قائمة الانتظار",
        description: item.title,
      });
      return;
    }
    setVideoQueue((prev) => (prev.some((q) => q.src === item.src) ? prev : [...prev, item]));
    toast({
      title: "تمت الإضافة لقائمة الانتظار",
      description: item.title,
    });
  }, [iframeTrack?.src, toast]);

  const removeFromVideoQueue = useCallback((src: string) => {
    setVideoQueue((prev) => prev.filter((item) => item.src !== src));
  }, []);

  const clearVideoQueue = useCallback(() => {
    setVideoQueue([]);
  }, []);

  const playNextVideo = useCallback(() => {
    const queue = videoQueueRef.current;
    if (!queue || queue.length === 0) return false;
    const [nextItem, ...rest] = queue;
    setVideoQueue(rest);
    playIframe(nextItem);
    return true;
  }, [playIframe]);

  // Pause lecture/video playback automatically if Radio/Podcast starts
  useEffect(() => {
    const onOtherMediaStarted = (event: Event) => {
      const detail = (event as CustomEvent<{ source?: string }>).detail;
      if (detail?.source === 'radio') {
        pauseTrack();
        pauseVideo();
      }
    };
    window.addEventListener('waqfah:media-started', onOtherMediaStarted);
    return () => window.removeEventListener('waqfah:media-started', onOtherMediaStarted);
  }, [pauseTrack, pauseVideo]);

  const togglePlayPause = useCallback(() => {
    if (youtubeAudioId && ytAudioPlayerRef.current) {
      try {
        if (isPlaying) {
          ytAudioPlayerRef.current.pauseVideo();
          setIsPlaying(false);
        } else {
          ytAudioPlayerRef.current.playVideo();
          setIsPlaying(true);
        }
      } catch {}
      return;
    }

    if (isPlaying) {
      pauseTrack();
    } else if (track) {
      playTrack(track, audioRef.current?.currentTime || 0);
    }
  }, [youtubeAudioId, isPlaying, pauseTrack, track, playTrack]);

  const seekAudio = useCallback((seconds: number) => {
    if (youtubeAudioId && ytAudioPlayerRef.current?.seekTo) {
      try {
        ytAudioPlayerRef.current.seekTo(seconds, true);
        setAudioCurrentTime(seconds);
      } catch {}
    } else if (audioRef.current) {
      audioRef.current.currentTime = seconds;
      setAudioCurrentTime(seconds);
    }
  }, [youtubeAudioId]);

  const setAudioRate = useCallback((rate: number) => {
    if (youtubeAudioId && ytAudioPlayerRef.current?.setPlaybackRate) {
      try { ytAudioPlayerRef.current.setPlaybackRate(rate); } catch {}
    } else if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, [youtubeAudioId]);

  const setAudioVolume = useCallback((vol: number) => {
    if (youtubeAudioId && ytAudioPlayerRef.current?.setVolume) {
      try { ytAudioPlayerRef.current.setVolume(Math.round(vol * 100)); } catch {}
    } else if (audioRef.current) {
      audioRef.current.volume = vol;
    }
  }, [youtubeAudioId]);

  const setAudioMuted = useCallback((muted: boolean) => {
    if (youtubeAudioId && ytAudioPlayerRef.current) {
      try {
        if (muted) ytAudioPlayerRef.current.mute();
        else ytAudioPlayerRef.current.unMute();
      } catch {}
    } else if (audioRef.current) {
      audioRef.current.muted = muted;
    }
  }, [youtubeAudioId]);

  const closePlayer = useCallback(() => {
    pauseTrack();
    setYoutubeAudioId(null);
    setTrack(null);
    setClipEndTime(null);
    setAudioCurrentTime(0);
    setAudioDuration(0);
  }, [pauseTrack]);

  const hidePlayer = useCallback(() => {
    if (videoPlayerRef.current && typeof videoPlayerRef.current.destroy === 'function') {
      videoPlayerRef.current.destroy();
      videoPlayerRef.current = null;
    }
    setIsPlayerVisible(false);
    setIframeTrack(null);
    setVideoClipEndTime(null);
  }, []);

  // Effect to handle auto-pause for AUDIO clips
  useEffect(() => {
    const audioElement = audioRef.current;
    if (!audioElement) return;

    const handleTimeUpdate = () => {
      if (clipEndTime && audioElement.currentTime >= clipEndTime) {
        pauseTrack();
        setClipEndTime(null);
      }
    };

    audioElement.addEventListener('timeupdate', handleTimeUpdate);
    return () => {
      audioElement.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [audioRef, clipEndTime, pauseTrack]);

  // Effect to handle auto-pause for VIDEO clips
  useEffect(() => {
    if (!isPlayerVisible || !videoPlayerRef.current || !videoClipEndTime || iframeTrack?.type !== 'youtube') return;

    const player = videoPlayerRef.current;
    let interval: NodeJS.Timeout;

    const checkTime = () => {
      try {
        const currentTime = player.getCurrentTime();
        if (currentTime >= videoClipEndTime) {
          player.pauseVideo();
          setVideoClipEndTime(null);
          if (interval) clearInterval(interval);
        }
      } catch (e) {
        console.error("Error checking video time", e);
        setVideoClipEndTime(null);
        if (interval) clearInterval(interval);
      }
    };

    interval = setInterval(checkTime, 250);

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlayerVisible, videoClipEndTime, iframeTrack]);

  const updateListenHistory = useCallback(async () => {
    if (!user || !firestore || !track || !audioRef.current) return;

    const currentTime = audioRef.current.currentTime;
    const duration = audioRef.current.duration;

    if (currentTime > 0 && duration > 0) {
      const historyRef = doc(firestore, 'users', user.uid, 'listenHistory', track.id);
      const updateData: any = {
        lectureId: track.id,
        position: currentTime,
        duration: duration,
        lastListened: Timestamp.now(),
      };
      
      if (track.seriesId) updateData.seriesId = track.seriesId;

      setDoc(historyRef, updateData, { merge: true }).catch(error => {
        console.error("Failed to update listen history:", error);
      });
    }
  }, [user, firestore, track]);

  const handleEnded = useCallback(() => {
    if (updateIntervalRef.current) clearInterval(updateIntervalRef.current);

    if (user && firestore && track && audioRef.current) {
      const userRef = doc(firestore, 'users', user.uid);
      const historyRef = doc(firestore, 'users', user.uid, 'listenHistory', track.id);

      runTransaction(firestore, async (transaction) => {
        transaction.set(historyRef, {
          position: audioRef.current!.duration,
          duration: audioRef.current!.duration,
          lastListened: Timestamp.now(),
        }, { merge: true });

        transaction.update(userRef, { lecturesCompleted: increment(1) });
      }).catch(error => {
        console.error("Transaction failed on lecture end:", error);
      });
    }

    closePlayer();
  }, [user, firestore, track, closePlayer]);

  const updateVideoListenHistory = useCallback(async () => {
    if (!user || !firestore || !iframeTrack || iframeTrack.type !== 'youtube' || !videoPlayerRef.current) return;

    const player = videoPlayerRef.current;
    if (typeof player.getCurrentTime !== 'function' || typeof player.getDuration !== 'function') return;

    const currentTime = player.getCurrentTime();
    const duration = player.getDuration();

    if (currentTime > 0 && duration > 0 && iframeTrack.lectureId) {
      const historyRef = doc(firestore, 'users', user.uid, 'listenHistory', iframeTrack.lectureId);
      const updateData: any = {
        lectureId: iframeTrack.lectureId,
        position: currentTime,
        duration: duration,
        lastListened: Timestamp.now(),
      };

      if (iframeTrack.seriesId) updateData.seriesId = iframeTrack.seriesId;

      setDoc(historyRef, updateData, { merge: true }).catch(error => {
        console.error("Failed to update video listen history:", error);
      });
    }
  }, [user, firestore, iframeTrack]);

  const markVideoAsComplete = useCallback(async () => {
    if (!user || !firestore || !iframeTrack?.lectureId) {
      toast({
        title: "غير قادر على إتمام الإجراء",
        description: "يرجى تسجيل الدخول والمحاولة مرة أخرى.",
        variant: "destructive",
      });
      return;
    }

    const userRef = doc(firestore, 'users', user.uid);
    const historyRef = doc(firestore, 'users', user.uid, 'listenHistory', iframeTrack.lectureId);

    try {
      await runTransaction(firestore, async (transaction) => {
        const player = videoPlayerRef.current;
        const duration = player && typeof player.getDuration === 'function' ? player.getDuration() : 0;
        const historyDoc = await transaction.get(historyRef);

        const updateData: any = {
          lectureId: iframeTrack.lectureId,
          position: duration,
          duration: duration,
          lastListened: Timestamp.now(),
        };

        if (iframeTrack.seriesId) updateData.seriesId = iframeTrack.seriesId;

        transaction.set(historyRef, updateData, { merge: true });

        // Only increment if it wasn't already complete
        if (!historyDoc.exists() || (historyDoc.data().duration > 0 && (historyDoc.data().position / historyDoc.data().duration) < 0.95)) {
          transaction.update(userRef, { lecturesCompleted: increment(1) });
        }
      });
      toast({
        title: "اكتملت المحاضرة",
        description: `تم تحديد "${iframeTrack.title}" كمكتملة.`,
      });
      hidePlayer();
    } catch (error) {
      console.error("Failed to mark as complete:", error);
      toast({
        title: "حدث خطأ",
        description: "لم نتمكن من تحديد المحاضرة كمكتملة.",
        variant: "destructive",
      });
    }
  }, [user, firestore, iframeTrack, toast, hidePlayer]);

  const onPlayerStateChange = useCallback((event: any) => {
    if (event.data === 1) { // playing
      pauseTrack();
      if (videoUpdateIntervalRef.current) clearInterval(videoUpdateIntervalRef.current);
      videoUpdateIntervalRef.current = setInterval(updateVideoListenHistory, 10000);
    } else if (event.data === 2) { // paused
      if (videoUpdateIntervalRef.current) clearInterval(videoUpdateIntervalRef.current);
      updateVideoListenHistory();
    } else if (event.data === 0) { // ended
      if (videoUpdateIntervalRef.current) clearInterval(videoUpdateIntervalRef.current);
      if (user && firestore && iframeTrack?.lectureId) {
        const userRef = doc(firestore, 'users', user.uid);
        const historyRef = doc(firestore, 'users', user.uid, 'listenHistory', iframeTrack.lectureId);
        runTransaction(firestore, async (transaction) => {
          const player = videoPlayerRef.current;
          if (!player || typeof player.getDuration !== 'function') return;
          const duration = player.getDuration();
          transaction.set(historyRef, {
            position: duration,
            duration: duration,
            lastListened: Timestamp.now(),
          }, { merge: true });
          transaction.update(userRef, { lecturesCompleted: increment(1) });
        }).catch(error => {
          console.error("Transaction failed on video end:", error);
        });
      }
      if (sleepAtEndOfVideoRef.current) {
        setSleepAtEndOfVideo(false);
        toast({
          title: "انتهى مؤقت النوم",
          description: "تم إيقاف التشغيل بعد نهاية الدرس الحالي.",
        });
        hidePlayer();
        return;
      }
      if (autoplayNextVideoRef.current && videoQueueRef.current.length > 0) {
        playNextVideo();
        return;
      }
      hidePlayer();
    }
  }, [pauseTrack, updateVideoListenHistory, user, firestore, iframeTrack, hidePlayer, playNextVideo, toast]);

  useEffect(() => {
    const audioElement = audioRef.current;
    if (!audioElement || youtubeAudioId) return;

    const handlePlay = () => {
      if (updateIntervalRef.current) clearInterval(updateIntervalRef.current);
      updateIntervalRef.current = setInterval(updateListenHistory, 10000);
    };

    const handlePause = () => {
      if (updateIntervalRef.current) clearInterval(updateIntervalRef.current);
      updateListenHistory();
    };

    audioElement.addEventListener('play', handlePlay);
    audioElement.addEventListener('pause', handlePause);
    audioElement.addEventListener('ended', handleEnded);

    if (track?.audioSrc) {
      if (audioElement.src !== track.audioSrc) {
        audioElement.src = track.audioSrc;
        audioElement.load();
      }
    }

    return () => {
      audioElement.removeEventListener('play', handlePlay);
      audioElement.removeEventListener('pause', handlePause);
      audioElement.removeEventListener('ended', handleEnded);
      if (updateIntervalRef.current) {
        clearInterval(updateIntervalRef.current);
      }
    };
  }, [track, youtubeAudioId, updateListenHistory, handleEnded]);

  useEffect(() => {
    if (youtubeAudioId) return;
    const audioElement = audioRef.current;
    if (!audioElement || !track?.audioSrc) return;
    if (isPlaying) {
      audioElement.play().catch(e => console.error("Error playing audio:", e));
    } else {
      audioElement.pause();
    }
  }, [isPlaying, youtubeAudioId, track?.audioSrc]);


  // --- New Site Time Logic (isolated from main AudioPlayerContext) ---
  const siteTimeBaseRef = useRef(0);
  const siteTimeLoadedAtRef = useRef(Date.now());
  const getCurrentSiteTimeSeconds = useCallback(() => {
    return siteTimeBaseRef.current + Math.floor((Date.now() - siteTimeLoadedAtRef.current) / 1000);
  }, []);

  // Initialize time from firestore
  useEffect(() => {
    if (user && firestore && !hasInitializedTime) {
      const fetchInitialTime = async () => {
        const userRef = doc(firestore, 'users', user.uid);
        try {
          const docSnap = await getDoc(userRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            const initialSeconds = Math.floor((data.minutesListened || 0) * 60);
            siteTimeBaseRef.current = initialSeconds;
            siteTimeLoadedAtRef.current = Date.now();
            setSiteTimeInSeconds(initialSeconds);
          }
        } catch (e) {
          console.error("Failed to fetch initial site time", e);
        } finally {
          setHasInitializedTime(true);
        }
      };
      fetchInitialTime();
    } else if (!user) {
      siteTimeBaseRef.current = 0;
      siteTimeLoadedAtRef.current = Date.now();
      setHasInitializedTime(false);
      setSiteTimeInSeconds(0);
    }
  }, [user, firestore, hasInitializedTime]);

  // Periodically save & sync SiteTimeContext every 30s (avoiding 1-second global state ticks)
  useEffect(() => {
    if (!user || !firestore || !hasInitializedTime) return;

    const saveTimeToDb = () => {
      const currentTotal = getCurrentSiteTimeSeconds();
      if (currentTotal > 0) {
        setSiteTimeInSeconds(currentTotal);
        const userRef = doc(firestore, 'users', user.uid);
        setDoc(userRef, { minutesListened: currentTotal / 60 }, { merge: true }).catch(() => {});
        lastSaveTime.current = Date.now();
      }
    };

    const saveInterval = setInterval(saveTimeToDb, 30000);

    const handleBeforeUnload = () => {
      if (Date.now() - lastSaveTime.current > 5000) {
        saveTimeToDb();
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(saveInterval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      saveTimeToDb();
    };
  }, [user, firestore, hasInitializedTime, getCurrentSiteTimeSeconds]);

  const isYoutubeAudio = Boolean(youtubeAudioId);

  const playerContextValue = useMemo<AudioPlayerContextType>(() => ({
    track,
    isPlaying,
    isYoutubeAudio,
    audioRef,
    clipEndTime,
    playTrack,
    pauseTrack,
    closePlayer,
    togglePlayPause,
    seekAudio,
    setAudioRate,
    setAudioVolume,
    setAudioMuted,
    iframeTrack,
    isPlayerVisible,
    videoPlayerRef,
    playIframe,
    hidePlayer,
    setVideoClipEndTime,
    onPlayerStateChange,
    markVideoAsComplete,
    videoQueue,
    autoplayNextVideo,
    setAutoplayNextVideo,
    sleepAtEndOfVideo,
    setSleepAtEndOfVideo,
    addToVideoQueue,
    removeFromVideoQueue,
    clearVideoQueue,
    playNextVideo,
  }), [
    track,
    isPlaying,
    isYoutubeAudio,
    clipEndTime,
    playTrack,
    pauseTrack,
    closePlayer,
    togglePlayPause,
    seekAudio,
    setAudioRate,
    setAudioVolume,
    setAudioMuted,
    iframeTrack,
    isPlayerVisible,
    playIframe,
    hidePlayer,
    onPlayerStateChange,
    markVideoAsComplete,
    videoQueue,
    autoplayNextVideo,
    setAutoplayNextVideo,
    sleepAtEndOfVideo,
    addToVideoQueue,
    removeFromVideoQueue,
    clearVideoQueue,
    playNextVideo,
  ]);

  const progressContextValue = useMemo<AudioProgressContextType>(() => ({
    audioCurrentTime,
    audioDuration,
  }), [audioCurrentTime, audioDuration]);

  return (
    <AudioPlayerContext.Provider value={playerContextValue}>
      <AudioProgressContext.Provider value={progressContextValue}>
        <SiteTimeContext.Provider value={siteTimeInSeconds}>
          {children}
          <audio ref={audioRef} preload="metadata" className="hidden" />
          <div
            ref={ytAudioHostRef}
            aria-hidden="true"
            className="fixed -left-[9999px] -top-[9999px] w-px h-px opacity-0 pointer-events-none"
          />
        </SiteTimeContext.Provider>
      </AudioProgressContext.Provider>
    </AudioPlayerContext.Provider>
  );
};

export const useAudioPlayer = () => {
  const context = useContext(AudioPlayerContext);
  if (context === undefined) {
    throw new Error("useAudioPlayer must be used within an AudioPlayerProvider");
  }
  return context;
};

export const useAudioProgress = () => {
  return useContext(AudioProgressContext);
};

export const useSiteTime = () => {
  const baseSeconds = useContext(SiteTimeContext);
  const [liveSeconds, setLiveSeconds] = useState(baseSeconds);
  const { user } = useUser();

  useEffect(() => {
    setLiveSeconds(baseSeconds);
  }, [baseSeconds]);

  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      setLiveSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [user]);

  return liveSeconds;
};

