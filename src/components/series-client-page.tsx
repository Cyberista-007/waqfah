'use client';

import { useState, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUser, useCollection } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { Play, Search, Share2, Clock, ListVideo, Rss, X, Flame, ArrowDownUp } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { LectureCard } from '@/components/lecture-card';
import { SeriesCertificate } from './series-certificate';
import { formatTotalDuration, getVideoIdFromUrl, getInitials, normalizeArabic, cn } from '@/lib/utils';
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
            </div>
          </div>

          {filteredLectures.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredLectures.map((lecture, index) => (
                <LectureCard key={lecture.id} lecture={lecture} index={index} />
              ))}
            </div>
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
