'use client';

import { useParams, notFound } from 'next/navigation';
import type { Program, Lecture } from '@/lib/types';
import { LectureCard } from '@/components/lecture-card';
import { useCollection } from '@/firebase';
import { useMemo, useState } from 'react';
import { Search, Loader2, Clapperboard } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { HomePageSkeleton } from '@/components/skeletons';

function ProgramLecturesContent({ program }: { program: Program }) {
  const [searchTerm, setSearchTerm] = useState('');

  const { data: lectures, isLoading } = useCollection<Lecture>('lectures', {
    where: ['programId', '==', program.id],
    limit: 500,
  });

  const filteredLectures = useMemo(() => {
    if (!lectures) return [];
    const regular = lectures.filter((l) => (l.duration || 0) > 180);
    const base = regular.length > 0 ? regular : lectures;
    return base.filter(
      (l) =>
        l.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        l.description?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [lectures, searchTerm]);

  if (isLoading) {
    return (
      <div className="bento-card flex flex-col items-center justify-center py-20 gap-4">
        <Loader2 className="w-9 h-9 text-primary animate-spin" />
        <p className="text-sm font-bold text-muted-foreground">جاري تحميل المحاضرات...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="bento-card p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bento-pastel-sky border flex items-center justify-center shrink-0">
            <Clapperboard className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black font-headline text-foreground">
                محاضرات {program.name}
              </h2>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                {filteredLectures.length}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              تصفح جميع الحلقات والمحاضرات الخاصة بهذه القناة
            </p>
          </div>
        </div>

        <div className="relative w-full md:w-80 group">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" />
          <Input
            className="h-11 pr-10 rounded-full bg-background border-border focus:border-primary transition-all text-sm"
            placeholder="ابحث في عناوين المحاضرات..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {filteredLectures.map((lecture, index) => (
          <LectureCard key={lecture.id} lecture={lecture} index={index} />
        ))}
      </div>

      {filteredLectures.length === 0 && (
        <div className="bento-card text-center py-20 px-6">
          <p className="text-lg font-bold text-muted-foreground">
            {searchTerm
              ? 'لا توجد نتائج تطابق بحثك حالياً.'
              : 'لا توجد محاضرات متاحة في هذه القناة حالياً.'}
          </p>
        </div>
      )}
    </div>
  );
}

export default function ProgramLecturesPageClient() {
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

  return <ProgramLecturesContent program={program} />;
}
