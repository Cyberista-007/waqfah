import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  getLecturesArchiveInitial,
  getSeriesArchiveList,
  getTopPrograms,
} from '@/lib/data';
import { LecturesListClient, LecturesFallbackSkeleton } from './LecturesListClient';

export const metadata: Metadata = {
  title: 'مكتبة المحاضرات | وقفة',
  description:
    'تصفح جميع الدروس العلمية والمحاضرات الصوتية والمرئية والسلاسل المنهجية لنخبة من العلماء والدعاة.',
};

export const revalidate = 120;

export default async function LecturesPage() {
  const [initialLectures, initialSeries, initialPrograms] = await Promise.all([
    getLecturesArchiveInitial(),
    getSeriesArchiveList(),
    getTopPrograms(),
  ]);

  return (
    <Suspense fallback={<LecturesFallbackSkeleton />}>
      <LecturesListClient
        initialLectures={initialLectures}
        initialSeries={initialSeries}
        initialPrograms={initialPrograms}
      />
    </Suspense>
  );
}
