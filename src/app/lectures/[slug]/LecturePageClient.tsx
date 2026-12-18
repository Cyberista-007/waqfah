'use client';

import { useParams, notFound, useSearchParams } from 'next/navigation';
import { resolveDynamicParam } from '@/lib/route-param';
import { useCollection, useFirestore } from '@/firebase';
import { useMemo, useEffect, useState } from 'react';
import type { Lecture, Playlist } from '@/lib/types';
import { LectureClientPage } from '@/components/lecture-client-page';
import { CinematicAppLoader } from '@/components/skeletons';
import { useMood } from '@/components/mood-provider';
import { doc, getDoc, query, collection, where, getDocs, documentId } from 'firebase/firestore';

const MOOD_COLORS: Record<string, string> = {
  فلسطين: '#10b981',
  العقيدة: '#3b82f6',
  التزكية: '#8b5cf6',
  السيرة: '#f59e0b',
};

function getSortableMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().getTime();
  }
  const obj = ts as { seconds?: number; _seconds?: number };
  if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  if (typeof obj._seconds === 'number') return obj._seconds * 1000;
  const d = new Date(ts as string | number | Date);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

export default function LecturePageClient() {
  const { setMoodColor } = useMood();
  const params = useParams();
  const slug = resolveDynamicParam(params.slug, 1);
  const searchParams = useSearchParams();
  const playlistId = searchParams.get('playlist');
  const playlistOwnerId = searchParams.get('u');
  const firestore = useFirestore();
  const [playlistLectures, setPlaylistLectures] = useState<Lecture[] | null>(null);
  const [playlistData, setPlaylistData] = useState<Playlist | null>(null);
  const [isPlaylistLoading, setIsPlaylistLoading] = useState(false);

  const { data: lectures, isLoading: lectureLoading } = useCollection<Lecture>(
    slug ? 'lectures' : null,
    useMemo(() => ({ where: ['slug', '==', slug] as [string, '==', string], limit: 1, once: true }), [slug])
  );

  const lecture = lectures?.[0];

  useEffect(() => {
    async function fetchPlaylistContext() {
      if (!playlistId || !firestore) {
        setPlaylistLectures(null);
        setPlaylistData(null);
        return;
      }
      setIsPlaylistLoading(true);
      try {
        let userId = playlistOwnerId;
        if (!userId && playlistId.includes('_')) {
          userId = playlistId.split('_')[0];
        }
        if (!userId) {
          setIsPlaylistLoading(false);
          return;
        }

        const playlistDoc = await getDoc(doc(firestore, 'users', userId, 'playlists', playlistId));
        if (playlistDoc.exists()) {
          const data = playlistDoc.data() as Playlist;
          setPlaylistData(data);
          const lectureIds = data.lectureIds || [];

          if (lectureIds.length > 0) {
            const chunks: string[][] = [];
            for (let i = 0; i < lectureIds.length; i += 10) {
              chunks.push(lectureIds.slice(i, i + 10));
            }
            const snapshots = await Promise.all(
              chunks.map((chunk) =>
                getDocs(query(collection(firestore, 'lectures'), where(documentId(), 'in', chunk)))
              )
            );
            const fetchedLectures: Lecture[] = [];
            snapshots.forEach((snapshot) => {
              snapshot.forEach((d) => fetchedLectures.push({ id: d.id, ...d.data() } as Lecture));
            });
            const byId = new Map(fetchedLectures.map((l) => [l.id, l]));
            const sorted = lectureIds.map((id) => byId.get(id)).filter(Boolean) as Lecture[];
            setPlaylistLectures(sorted);
          } else {
            setPlaylistLectures([]);
          }
        }
      } catch (error) {
        console.error('Error fetching playlist context:', error);
      } finally {
        setIsPlaylistLoading(false);
      }
    }
    fetchPlaylistContext();
  }, [playlistId, playlistOwnerId, firestore]);

  const shouldFetchSeries = !playlistId && Boolean(lecture?.seriesId);
  const { data: seriesLectures, isLoading: seriesLoading } = useCollection<Lecture>(
    shouldFetchSeries ? 'lectures' : null,
    useMemo(
      () => ({
        where: ['seriesId', '==', lecture?.seriesId || ''] as [string, '==', string],
        limit: 100,
        once: true,
      }),
      [lecture?.seriesId]
    )
  );

  const shouldFetchProgramFallback = !playlistId && !lecture?.seriesId && Boolean(lecture?.programId);
  const { data: programLectures, isLoading: programLoading } = useCollection<Lecture>(
    shouldFetchProgramFallback ? 'lectures' : null,
    useMemo(
      () => ({
        where: ['programId', '==', lecture?.programId || ''] as [string, '==', string],
        limit: 12,
        once: true,
      }),
      [lecture?.programId]
    )
  );

  const orderedRelated = useMemo(() => {
    if (playlistLectures) return playlistLectures;
    if (seriesLectures && seriesLectures.length > 0) {
      return [...seriesLectures].sort(
        (a, b) => getSortableMs(a.publishedAt || a.createdAt) - getSortableMs(b.publishedAt || b.createdAt)
      );
    }
    if (programLectures && programLectures.length > 0) {
      return [...programLectures].sort(
        (a, b) => getSortableMs(b.publishedAt || b.createdAt) - getSortableMs(a.publishedAt || a.createdAt)
      );
    }
    return [];
  }, [playlistLectures, seriesLectures, programLectures]);

  // Only block initial page render on the primary lecture document.
  // Related series/program/playlist lectures stream into the sidebar asynchronously.
  const isRelatedLoading =
    isPlaylistLoading ||
    (shouldFetchSeries && seriesLoading) ||
    (shouldFetchProgramFallback && programLoading);

  useEffect(() => {
    if (lecture) {
      const match = Object.keys(MOOD_COLORS).find(
        (key) => lecture.programName?.includes(key) || lecture.title?.includes(key)
      );
      if (match) {
        setMoodColor(MOOD_COLORS[match]);
      } else {
        const hues = [200, 240, 280, 320, 160];
        const charCodeSum = (lecture.slug || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        setMoodColor(`hsl(${hues[charCodeSum % hues.length]}, 70%, 50%)`);
      }
    }
    return () => setMoodColor('hsl(var(--primary))');
  }, [lecture, setMoodColor]);

  if (lectureLoading) {
    return <CinematicAppLoader />;
  }

  if (!lecture) {
    notFound();
    return null;
  }

  return (
    <LectureClientPage
      lecture={lecture}
      relatedLectures={orderedRelated}
      isRelatedLoading={isRelatedLoading}
      playlist={playlistData || undefined}
      sidebarTitle={
        playlistData
          ? playlistData.name
          : lecture.seriesTitle
            ? lecture.seriesTitle
            : lecture.programName
              ? `المزيد من ${lecture.programName}`
              : 'محاضرات ذات صلة'
      }
    />
  );
}
