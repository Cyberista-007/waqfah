import { Suspense } from 'react';
import LecturePageClient from './LecturePageClient';
import { CinematicAppLoader } from '@/components/skeletons';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <>
      <link rel="preconnect" href="https://www.youtube.com" />
      <link rel="preconnect" href="https://i.ytimg.com" />
      <link rel="dns-prefetch" href="https://www.youtube.com" />
      <link rel="dns-prefetch" href="https://i.ytimg.com" />
      <Suspense fallback={<CinematicAppLoader />}>
        <LecturePageClient />
      </Suspense>
    </>
  );
}
