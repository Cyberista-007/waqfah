
'use client';

import { useEffect, useState } from 'react';
import { useUser, useFirestore, useCollection } from '@/firebase';
import type { Lecture, ListenHistoryItem } from '@/lib/types';
import { recommendLectures } from '@/ai/flows/recommend-lectures';
import { Skeleton } from './ui/skeleton';
import { LectureCard } from './lecture-card';
import { BrainCircuit } from 'lucide-react';

export function RecommendedLectures() {
  const { user } = useUser();
  const [recommendations, setRecommendations] = useState<Lecture[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const listenHistoryPath = user ? `users/${user.uid}/listenHistory` : null;
  const { data: listenHistory, isLoading: historyLoading } = useCollection<ListenHistoryItem>(
      listenHistoryPath, 
      { orderBy: ['lastListened', 'desc'], limit: 10, once: true }
  );
  
  const { data: allLectures, isLoading: lecturesLoading } = useCollection<Lecture>(
    user ? 'lectures' : null,
    { orderBy: ['createdAt', 'desc'], limit: 48, once: true }
  );


  useEffect(() => {
    const getRecommendations = async () => {
      if (historyLoading || lecturesLoading || !listenHistory || !allLectures) {
        if (!historyLoading && !lecturesLoading) {
            setIsLoading(false);
        }
        return;
      }
      
      if (listenHistory.length === 0) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        const listenedLectureTitles = listenHistory.map(item => {
             const lecture = allLectures.find(l => l.id === item.lectureId);
             return lecture?.title || '';
        }).filter(Boolean);

        // --- Client-side Caching Logic ---
        const cachedDataJSON = localStorage.getItem('lecture_recommendations');
        if (cachedDataJSON) {
            try {
                const cachedData = JSON.parse(cachedDataJSON);
                const now = new Date().getTime();
                // Cache is valid for 6 hours and listening history is identical
                if (now - cachedData.timestamp < 6 * 60 * 60 * 1000 && 
                    JSON.stringify(cachedData.history) === JSON.stringify(listenedLectureTitles)) {
                    
                    const cachedRecs = cachedData.recommendations
                        .map((title: string) => allLectures.find(lecture => lecture.title === title))
                        .filter((l: Lecture | undefined): l is Lecture => !!l);
                    
                    setRecommendations(cachedRecs);
                    setIsLoading(false);
                    return; // Use cached data
                }
            } catch (e) {
                console.error("Failed to parse cached recommendations", e);
                localStorage.removeItem('lecture_recommendations');
            }
        }
        
        const allLectureTitles = allLectures.map(l => l.title);

        const result = await recommendLectures({
          viewingHistory: listenedLectureTitles,
          allLectures: allLectureTitles,
          numberOfRecommendations: 3,
        });

        // Store new recommendations in cache
        const dataToCache = {
            recommendations: result.recommendedLectures,
            history: listenedLectureTitles,
            timestamp: new Date().getTime(),
        };
        localStorage.setItem('lecture_recommendations', JSON.stringify(dataToCache));
        // --- End Caching Logic ---

        const recommended = result.recommendedLectures
            .map(title => allLectures.find(lecture => lecture.title === title))
            .filter((l): l is Lecture => !!l);
            
        setRecommendations(recommended);
      } catch (error) {
        console.error('Error fetching recommendations:', error);
        setRecommendations([]); // Clear recommendations on error
      } finally {
        setIsLoading(false);
      }
    };

    getRecommendations();
  }, [listenHistory, allLectures, historyLoading, lecturesLoading]);

  if (isLoading) {
    return (
        <section>
            <h2 className="text-3xl font-bold mb-6 font-headline flex items-center gap-2"><BrainCircuit /> نرشح لك</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(3)].map((_, i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="aspect-video w-full" />
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
              ))}
            </div>
        </section>
    )
  }
  
  if (recommendations.length === 0) {
      return null; // Don't show the section if there are no recommendations
  }

  return (
    <section className="py-7 px-4 sm:px-7 bento-card rounded-[26px]">
        <h2 className="text-3xl font-bold mb-6 font-headline flex items-center gap-2"><BrainCircuit /> نرشح لك</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {recommendations.map((lecture, index) => (
                <LectureCard key={lecture.id} lecture={lecture} index={index} />
            ))}
        </div>
    </section>
  );
}
