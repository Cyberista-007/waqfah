'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Search, Sparkles } from 'lucide-react';
import { RagAssistant } from '@/components/search/rag-assistant';
import { Skeleton } from '@/components/ui/skeleton';
import type { SearchScopeType } from '@/lib/arabic-search';

function RagPageInner() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const seriesId = searchParams.get('seriesId') || searchParams.get('series') || '';
  const programId = searchParams.get('programId') || searchParams.get('program') || '';
  const bookId = searchParams.get('bookId') || searchParams.get('book') || '';
  const lectureId = searchParams.get('lectureId') || searchParams.get('lecture') || '';
  const rawType = searchParams.get('type') || '';

  const initialTypes: SearchScopeType[] =
    rawType && ['lectures', 'series', 'books', 'shubuhat', 'qa'].includes(rawType)
      ? [rawType as SearchScopeType]
      : ['all'];

  return (
    <div className="min-h-screen pb-24" dir="rtl">
      <div className="container mx-auto max-w-5xl px-3 sm:px-6 pt-6 md:pt-10 space-y-6">
        <header className="bento-spotlight p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="space-y-2.5 relative z-10">
            <div className="bento-lime-pill inline-flex items-center gap-2 px-3.5 py-1 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>إجابات موثّقة من محتوى منصة وقفة</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black font-headline text-white tracking-tight">
              المساعد <span className="text-spotlight-accent">البحثي الذكي</span>
            </h1>
            <p className="text-sm sm:text-base text-white/80 max-w-2xl leading-relaxed">
              اطرح سؤالك ليتم البحث صرفياً ودلالياً في تفريغ المحاضرات والكتب والشبهات والفتاوى، وتقديم إجابة منظمة ومسنودة بأرقام المصادر واللحظات الزمنية.
            </p>
          </div>

          <Link
            href="/search"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold backdrop-blur-md transition-colors self-start md:self-auto shrink-0 relative z-10"
          >
            <Search className="w-4 h-4 text-spotlight-accent" />
            <span>البحث النصي المتقدم</span>
            <ArrowRight className="w-3.5 h-3.5 rotate-180 opacity-80" />
          </Link>
        </header>

        <RagAssistant
          initialQuery={initialQuery}
          initialTypes={initialTypes}
          initialSeriesId={seriesId}
          initialProgramId={programId}
          initialBookId={bookId}
          initialLectureId={lectureId}
          autoSubmitInitialQuery={Boolean(initialQuery.trim())}
        />
      </div>
    </div>
  );
}

function RagSkeleton() {
  return (
    <div className="container mx-auto max-w-5xl px-3 sm:px-6 pt-6 md:pt-10 space-y-6" dir="rtl">
      <Skeleton className="h-44 w-full rounded-3xl" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-64 w-full rounded-3xl" />
    </div>
  );
}

export default function RagPage() {
  return (
    <Suspense fallback={<RagSkeleton />}>
      <RagPageInner />
    </Suspense>
  );
}
