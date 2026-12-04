'use client';

import { useParams, notFound } from 'next/navigation';
import type { Program, Series } from '@/lib/types';
import { SeriesCard } from '@/components/series-card';
import { useCollection } from '@/firebase';
import { useMemo, useState } from 'react';
import { Search, Loader2, ListVideo, Flame, Clock, History } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { HomePageSkeleton } from '@/components/skeletons';
import { cn } from '@/lib/utils';

type SortOption = 'newest' | 'popular' | 'oldest';

function getTimestampMs(ts: any): number {
  if (!ts) return 0;
  if (typeof ts.toDate === 'function') return ts.toDate().getTime();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  if (typeof ts._seconds === 'number') return ts._seconds * 1000;
  const d = new Date(ts);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

function ProgramSeriesContent({ program }: { program: Program }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const { data: seriesList, isLoading } = useCollection<Series>('series', {
    where: ['programId', '==', program.id],
    limit: 200,
    once: true,
  });

  const filteredSeries = useMemo(() => {
    if (!seriesList) return [];
    const filtered = seriesList.filter(
      (s) =>
        s.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.description?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return [...filtered].sort((a, b) => {
      if (sortBy === 'popular') {
        return (b.lectureCount || 0) - (a.lectureCount || 0);
      }
      const dateA = getTimestampMs(a.createdAt);
      const dateB = getTimestampMs(b.createdAt);
      return sortBy === 'oldest' ? dateA - dateB : dateB - dateA;
    });
  }, [seriesList, searchTerm, sortBy]);

  if (isLoading) {
    return (
      <div className="bento-card flex flex-col items-center justify-center py-20 gap-4">
        <Loader2 className="w-9 h-9 text-primary animate-spin" />
        <p className="text-sm font-bold text-muted-foreground">جاري تحميل السلاسل...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="bento-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bento-pastel-lavender border flex items-center justify-center shrink-0">
            <ListVideo className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black font-headline text-foreground">
                سلاسل {program.name}
              </h2>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary tabular-nums">
                {filteredSeries.length}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              تصفح جميع السلاسل العلمية والدروس المرتبة لهذه القناة
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
          <div className="inline-flex items-center rounded-full border border-border bg-muted/50 p-1 shrink-0">
            {(
              [
                { id: 'newest', label: 'الأحدث', icon: Clock },
                { id: 'popular', label: 'الرائجة', icon: Flame },
                { id: 'oldest', label: 'الأقدم', icon: History },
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

          <div className="relative w-full sm:w-64 group">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" />
            <Input
              className="h-10 pr-10 rounded-full bg-background border-border focus:border-primary transition-all text-sm"
              placeholder="ابحث في عناوين السلاسل..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredSeries.map((series, idx) => (
          <SeriesCard key={series.id} series={series} index={idx} />
        ))}
      </div>

      {filteredSeries.length === 0 && (
        <div className="bento-card text-center py-20 px-6">
          <p className="text-lg font-bold text-muted-foreground">
            {searchTerm
              ? 'لا توجد نتائج تطابق بحثك حالياً.'
              : 'لا توجد سلاسل متاحة في هذه القناة حالياً.'}
          </p>
        </div>
      )}
    </div>
  );
}

export default function ProgramSeriesPageClient() {
  const params = useParams();
  const slugParam = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const slug = decodeURIComponent(slugParam as string);

  const { data: programs, isLoading: programsLoading } = useCollection<Program>('programs', {
    where: ['slug', '==', slug],
    limit: 1,
    once: true,
  });

  const program = programs?.[0] || null;

  if (programsLoading) return <HomePageSkeleton />;
  if (!program) {
    notFound();
    return null;
  }

  return <ProgramSeriesContent program={program} />;
}
