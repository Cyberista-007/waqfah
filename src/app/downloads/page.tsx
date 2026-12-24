'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  HardDrive,
  Trash2,
  Play,
  ExternalLink,
  Search,
  X,
  Headphones,
  WifiOff,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  getOfflineLectures,
  deleteAudioFromOffline,
  checkIsAudioOffline,
} from '@/lib/offline-audio';
import { useAudioPlayer } from '@/components/audio-player-provider';
import { useToast } from '@/hooks/use-toast';
import { formatDuration, getVideoIdFromUrl } from '@/lib/utils';
import type { Lecture } from '@/lib/types';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 م.ب';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} ج.ب`;
  if (mb >= 1) return `${mb.toFixed(1)} م.ب`;
  return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
}

export default function DownloadsPage() {
  const { playTrack } = useAudioPlayer();
  const { toast } = useToast();

  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [verifiedMap, setVerifiedMap] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [storageInfo, setStorageInfo] = useState<{ usage: number; quota: number } | null>(null);
  const [isClearing, setIsClearing] = useState(false);

  const loadOfflineList = useCallback(async () => {
    const list = getOfflineLectures();
    setLectures(list);

    const statusEntries = await Promise.all(
      list.map(async (lec) => [lec.id, await checkIsAudioOffline(lec.audioSrc)] as const)
    );
    setVerifiedMap(Object.fromEntries(statusEntries));

    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        setStorageInfo({ usage: est.usage || 0, quota: est.quota || 0 });
      } catch {
        // Ignore storage API errors
      }
    }
  }, []);

  useEffect(() => {
    void loadOfflineList();
  }, [loadOfflineList]);

  const filteredLectures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return lectures;
    return lectures.filter(
      (l) =>
        l.title?.toLowerCase().includes(q) ||
        l.programName?.toLowerCase().includes(q) ||
        l.seriesTitle?.toLowerCase().includes(q)
    );
  }, [lectures, searchQuery]);

  const handlePlay = (lec: Lecture) => {
    if (!lec.audioSrc) {
      toast({ variant: 'destructive', title: 'الملف الصوتي غير متوفر' });
      return;
    }
    playTrack({
      id: lec.id,
      title: lec.title,
      audioSrc: lec.audioSrc,
      youtubeUrl: lec.youtubeUrl,
      imageId: lec.imageId,
      seriesId: lec.seriesId,
      seriesSlug: lec.seriesSlug,
      seriesTitle: lec.seriesTitle,
      slug: lec.slug,
      programName: lec.programName,
      transcript: lec.transcript,
    });
  };

  const handleDeleteOne = async (lec: Lecture) => {
    try {
      await deleteAudioFromOffline(lec.id, lec.audioSrc);
      toast({ title: 'تم حذف المحاضرة من التنزيلات المحلية' });
      await loadOfflineList();
    } catch {
      toast({ variant: 'destructive', title: 'تعذر حذف الملف المحفوظ' });
    }
  };

  const handleClearAll = async () => {
    if (lectures.length === 0) return;
    setIsClearing(true);
    try {
      for (const lec of lectures) {
        await deleteAudioFromOffline(lec.id, lec.audioSrc);
      }
      toast({ title: 'تم مسح جميع التنزيلات المحلية' });
      await loadOfflineList();
    } catch {
      toast({ variant: 'destructive', title: 'تعذر مسح بعض الملفات' });
    } finally {
      setIsClearing(false);
    }
  };

  const usagePercent =
    storageInfo && storageInfo.quota > 0
      ? Math.min(100, Math.round((storageInfo.usage / storageInfo.quota) * 100))
      : 0;

  return (
    <div className="container mx-auto px-4 py-8 md:py-12 max-w-5xl space-y-8 pb-28" dir="rtl">
      {/* Header */}
      <header className="bento-card rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold">
            <WifiOff className="w-3.5 h-3.5" />
            <span>الاستماع بدون إنترنت</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black font-headline text-foreground">
            إدارة التنزيلات المحلية
          </h1>
          <p className="text-sm text-muted-foreground max-w-xl leading-relaxed">
            استمع إلى المحاضرات التي قمت بحفظها على هذا الجهاز في أي وقت دون الحاجة للاتصال بالإنترنت.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-2xl bg-muted/60 border border-border text-center min-w-[96px]">
            <span className="block text-xl font-black text-foreground tabular-nums">{lectures.length}</span>
            <span className="text-[11px] font-bold text-muted-foreground">محاضرة محفوظة</span>
          </div>
          {lectures.length > 0 && (
            <Button
              type="button"
              variant="outline"
              disabled={isClearing}
              onClick={() => void handleClearAll()}
              className="rounded-xl gap-2 font-bold h-11 hover:text-destructive hover:border-destructive/40"
            >
              <Trash2 className="w-4 h-4" />
              <span>مسح الكل</span>
            </Button>
          )}
        </div>
      </header>

      {/* Storage Usage Indicator */}
      {storageInfo && storageInfo.quota > 0 && (
        <section className="bento-card rounded-2xl p-5 space-y-2.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-bold text-foreground inline-flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-primary" />
              <span>المساحة المستخدمة على هذا الجهاز</span>
            </span>
            <span className="text-xs font-mono text-muted-foreground tabular-nums">
              {formatBytes(storageInfo.usage)} / {formatBytes(storageInfo.quota)}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${usagePercent}%` }} />
          </div>
        </section>
      )}

      {/* Search */}
      {lectures.length > 0 && (
        <div className="relative max-w-md">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في المحاضرات المحفوظة..."
            className="h-11 pr-10 pl-9 rounded-xl bg-card border-border text-sm text-right"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Cached Lectures List */}
      {filteredLectures.length === 0 ? (
        <div className="bento-card rounded-3xl p-10 text-center space-y-4">
          <Headphones className="w-12 h-12 mx-auto text-muted-foreground/30" />
          <h2 className="text-lg font-bold text-foreground">
            {searchQuery ? 'لا توجد نتائج مطابقة' : 'لا توجد محاضرات محفوظة بدون إنترنت بعد'}
          </h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            افتح أي محاضرة تحتوي على ملف صوتي مباشر واضغط على زر «حفظ بدون إنترنت» لتظهر هنا.
          </p>
          <Button asChild className="rounded-xl px-6 font-bold">
            <Link href="/lectures">تصفح المحاضرات</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLectures.map((lec) => {
            const vid = getVideoIdFromUrl(lec.youtubeUrl);
            const thumb = vid ? `https://i.ytimg.com/vi/${vid}/mqdefault.jpg` : null;
            const isVerified = verifiedMap[lec.id];

            return (
              <div
                key={lec.id}
                className="bento-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="relative w-20 aspect-video rounded-xl overflow-hidden bg-muted shrink-0 border border-border/50">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={lec.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <Headphones className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm sm:text-base font-bold text-foreground truncate">
                      {lec.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {lec.programName && <span className="font-bold text-primary">{lec.programName}</span>}
                      {(lec.duration ?? 0) > 0 && (
                        <span className="font-mono tabular-nums">{formatDuration(lec.duration || 0)}</span>
                      )}
                      {isVerified === true ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> متاحة بدون إنترنت
                        </span>
                      ) : isVerified === false ? (
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-bold">
                          <AlertCircle className="w-3.5 h-3.5" /> بحاجة لإعادة حفظ
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 justify-end">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handlePlay(lec)}
                    className="rounded-xl gap-1.5 font-bold"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>تشغيل</span>
                  </Button>
                  {lec.slug && (
                    <Button asChild variant="outline" size="icon" className="h-9 w-9 rounded-xl" title="صفحة المحاضرة">
                      <Link href={`/lectures/${lec.slug}`}>
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => void handleDeleteOne(lec)}
                    className="h-9 w-9 rounded-xl hover:text-destructive hover:border-destructive/40"
                    title="حذف من التنزيلات"
                    aria-label="حذف من التنزيلات"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
