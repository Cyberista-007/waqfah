'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';
import {
  Notebook,
  Search,
  Play,
  Clock,
  Trash2,
  Copy,
  Check,
  Download,
  ExternalLink,
  BookOpen,
  X,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { useCollection, useFirestore, useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { cn, formatDuration, getVideoIdFromUrl } from '@/lib/utils';
import type { Lecture, LectureNote, ListenHistoryItem } from '@/lib/types';

function toMillis(val: any): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val?.toDate === 'function') return val.toDate().getTime();
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  const parsed = Date.parse(String(val));
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseTimestampToSeconds(ts: string): number {
  const parts = ts.split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function normalizeArabic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

function extractNoteLines(content: string): Array<{ raw: string; timestamp?: string; seconds?: number; text: string }> {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((raw) => {
      const m = raw.match(/^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(.*)$/);
      if (m) {
        return {
          raw,
          timestamp: m[1],
          seconds: parseTimestampToSeconds(m[1]),
          text: m[2] || '',
        };
      }
      return { raw, text: raw };
    });
}

export default function NotesHubPage() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'notes' | 'continue'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [lectureMap, setLectureMap] = useState<Map<string, Lecture>>(() => new Map());
  const [isLoadingLectures, setIsLoadingLectures] = useState(false);

  const notesPath = user ? `users/${user.uid}/notes` : null;
  const historyPath = user ? `users/${user.uid}/listenHistory` : null;

  const { data: rawNotes, isLoading: notesLoading } = useCollection<LectureNote>(
    notesPath,
    useMemo(() => ({ orderBy: ['updatedAt', 'desc'] as [string, 'desc'], limit: 150 }), [])
  );

  const { data: rawHistory, isLoading: historyLoading } = useCollection<ListenHistoryItem>(
    historyPath,
    useMemo(() => ({ orderBy: ['lastListened', 'desc'] as [string, 'desc'], limit: 60 }), [])
  );

  const notes = useMemo(
    () => (rawNotes || []).filter((n) => typeof n.content === 'string' && n.content.trim().length > 0),
    [rawNotes]
  );

  const inProgressHistory = useMemo(
    () =>
      (rawHistory || []).filter((h) => {
        const pos = Number(h.position) || 0;
        const dur = Number(h.duration) || 0;
        return pos >= 10 && (dur <= 0 || pos / dur < 0.93);
      }),
    [rawHistory]
  );

  // Batch-fetch referenced lectures in parallel chunks of 10
  const neededLectureIds = useMemo(() => {
    const ids = new Set<string>();
    for (const n of notes) ids.add(n.lectureId || n.id);
    for (const h of inProgressHistory) ids.add(h.lectureId || h.id);
    return Array.from(ids).filter(Boolean);
  }, [notes, inProgressHistory]);

  useEffect(() => {
    if (!firestore || neededLectureIds.length === 0) return;

    const missing = neededLectureIds.filter((id) => !lectureMap.has(id));
    if (missing.length === 0) return;

    let cancelled = false;
    setIsLoadingLectures(true);

    (async () => {
      try {
        const chunks: string[][] = [];
        for (let i = 0; i < missing.length; i += 10) {
          chunks.push(missing.slice(i, i + 10));
        }
        const snaps = await Promise.all(
          chunks.map((chunk) =>
            getDocs(query(collection(firestore, 'lectures'), where(documentId(), 'in', chunk)))
          )
        );
        if (cancelled) return;
        setLectureMap((prev) => {
          const next = new Map(prev);
          snaps.forEach((snap) => {
            snap.forEach((d) => {
              next.set(d.id, { ...(d.data() as Lecture), id: d.id });
            });
          });
          return next;
        });
      } catch (err) {
        console.error('Failed to resolve lecture metadata for /notes:', err);
      } finally {
        if (!cancelled) setIsLoadingLectures(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [firestore, neededLectureIds, lectureMap]);

  const normalizedQuery = useMemo(() => normalizeArabic(searchQuery), [searchQuery]);

  const filteredNotes = useMemo(() => {
    if (!normalizedQuery) return notes;
    return notes.filter((n) => {
      const lec = lectureMap.get(n.lectureId || n.id);
      const hay = normalizeArabic(`${n.content || ''} ${lec?.title || ''} ${lec?.programName || ''} ${lec?.seriesTitle || ''}`);
      return hay.includes(normalizedQuery);
    });
  }, [notes, lectureMap, normalizedQuery]);

  const filteredContinue = useMemo(() => {
    if (!normalizedQuery) return inProgressHistory;
    return inProgressHistory.filter((h) => {
      const lec = lectureMap.get(h.lectureId || h.id);
      const hay = normalizeArabic(`${lec?.title || ''} ${lec?.programName || ''} ${lec?.seriesTitle || ''}`);
      return hay.includes(normalizedQuery);
    });
  }, [inProgressHistory, lectureMap, normalizedQuery]);

  const handleCopyNote = useCallback(
    async (note: LectureNote, lectureTitle?: string) => {
      const header = lectureTitle ? `# ${lectureTitle}\n\n` : '';
      try {
        await navigator.clipboard.writeText(`${header}${note.content}`);
        setCopiedId(note.id);
        toast({ title: 'تم نسخ الملاحظة إلى الحافظة' });
        setTimeout(() => setCopiedId((prev) => (prev === note.id ? null : prev)), 2000);
      } catch {
        toast({ variant: 'destructive', title: 'تعذر النسخ' });
      }
    },
    [toast]
  );

  const handleDeleteNote = useCallback(
    async (note: LectureNote) => {
      if (!firestore || !user) return;
      setDeletingId(note.id);
      try {
        await deleteDoc(doc(firestore, 'users', user.uid, 'notes', note.id));
        toast({ title: 'تم حذف الملاحظة بنجاح' });
      } catch {
        toast({ variant: 'destructive', title: 'تعذر حذف الملاحظة' });
      } finally {
        setDeletingId(null);
      }
    },
    [firestore, user, toast]
  );

  const handleExportAllNotes = useCallback(() => {
    if (notes.length === 0) return;
    const sections = notes.map((n) => {
      const lec = lectureMap.get(n.lectureId || n.id);
      const title = lec?.title || 'محاضرة';
      const program = lec?.programName ? ` (${lec.programName})` : '';
      return `## ${title}${program}\n\n${n.content.trim()}`;
    });
    const markdown = `# دفتر ملاحظاتي العلمية — منصة وقفة\n\n${sections.join('\n\n---\n\n')}\n`;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `waqfah-notes-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: 'تم تصدير جميع ملاحظاتك بنجاح' });
  }, [notes, lectureMap, toast]);

  if (isUserLoading) {
    return (
      <div className="container mx-auto px-4 py-20 flex items-center justify-center" dir="rtl">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-2xl" dir="rtl">
        <div className="bento-card rounded-3xl p-8 sm:p-12 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center mx-auto">
            <Notebook className="h-8 w-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-headline text-foreground">
            ملاحظاتي ومتابعة التعلّم
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-md mx-auto">
            سجّل الدخول لعرض جميع فوائدك وملاحظاتك الموقوتة من المحاضرات، واستكمال الدروس من حيث توقفت.
          </p>
          <Button asChild size="lg" className="rounded-xl px-8 font-bold">
            <Link href="/auth/login?redirect_to=/notes">تسجيل الدخول</Link>
          </Button>
        </div>
      </div>
    );
  }

  const isLoading = notesLoading || historyLoading;

  return (
    <div className="container mx-auto px-4 py-8 md:py-12 max-w-6xl space-y-8 pb-28" dir="rtl">
      {/* Header */}
      <header className="bento-card rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>مركز المراجعة والتعلّم الشخصي</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black font-headline text-foreground">
            ملاحظاتي ومتابعة التعلّم
          </h1>
          <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
            اجمع فوائدك من جميع الدروس في مكان واحد مع بحث فوري وروابط مباشرة للحظة كل ملاحظة داخل الفيديو أو الصوت.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-2xl bg-muted/60 border border-border text-center min-w-[96px]">
            <span className="block text-xl font-black text-foreground tabular-nums">{notes.length}</span>
            <span className="text-[11px] font-bold text-muted-foreground">دفتر ملاحظات</span>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-muted/60 border border-border text-center min-w-[96px]">
            <span className="block text-xl font-black text-foreground tabular-nums">{inProgressHistory.length}</span>
            <span className="text-[11px] font-bold text-muted-foreground">قيد المتابعة</span>
          </div>
          {notes.length > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={handleExportAllNotes}
              className="rounded-xl gap-2 font-bold h-11"
            >
              <Download className="w-4 h-4 text-primary" />
              <span>تصدير الكل</span>
            </Button>
          )}
        </div>
      </header>

      {/* Search Bar & Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="space-y-6">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث داخل الملاحظات أو عناوين الدروس..."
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

          <TabsList className="h-11 rounded-xl p-1 bg-muted/70 border border-border">
            <TabsTrigger value="all" className="rounded-lg text-xs sm:text-sm font-bold px-4">
              الكل
            </TabsTrigger>
            <TabsTrigger value="continue" className="rounded-lg text-xs sm:text-sm font-bold px-4 gap-1.5">
              <span>أكمل المشاهدة</span>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 tabular-nums">
                {filteredContinue.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="notes" className="rounded-lg text-xs sm:text-sm font-bold px-4 gap-1.5">
              <span>ملاحظاتي</span>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 tabular-nums">
                {filteredNotes.length}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center py-14">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        )}

        {/* Continue Watching Section */}
        {!isLoading && (activeTab === 'all' || activeTab === 'continue') && (
          <TabsContent value={activeTab} className="mt-0 space-y-4">
            {(activeTab === 'continue' || filteredContinue.length > 0) && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg sm:text-xl font-black font-headline text-foreground flex items-center gap-2">
                    <Clock className="w-5 h-5 text-primary" />
                    <span>أكمل من حيث توقفت</span>
                  </h2>
                  {isLoadingLectures && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                </div>

                {filteredContinue.length === 0 ? (
                  <div className="bento-card rounded-2xl p-8 text-center text-muted-foreground space-y-3">
                    <Clock className="w-10 h-10 mx-auto opacity-30" />
                    <p className="text-sm font-bold">لا توجد دروس غير مكتملة حالياً.</p>
                    <Button asChild variant="outline" size="sm" className="rounded-xl">
                      <Link href="/lectures">تصفح المحاضرات</Link>
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredContinue.map((item) => {
                      const lecId = item.lectureId || item.id;
                      const lec = lectureMap.get(lecId);
                      const pos = Math.floor(Number(item.position) || 0);
                      const dur = Number(item.duration) || lec?.duration || 0;
                      const progress = dur > 0 ? Math.min(99, Math.round((pos / dur) * 100)) : 0;
                      const vid = getVideoIdFromUrl(lec?.youtubeUrl);
                      const thumb = vid ? `https://i.ytimg.com/vi/${vid}/mqdefault.jpg` : null;
                      const href = lec?.slug ? `/lectures/${lec.slug}?t=${pos}` : '/lectures';

                      return (
                        <Link
                          key={item.id}
                          href={href}
                          className="group bento-card rounded-2xl overflow-hidden hover:border-primary/40 transition-colors flex flex-col"
                        >
                          <div className="relative aspect-video bg-muted overflow-hidden">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={lec?.title || ''}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                                <BookOpen className="w-8 h-8 opacity-40" />
                              </div>
                            )}
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <span className="w-11 h-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg">
                                <Play className="w-4 h-4 fill-current" />
                              </span>
                            </div>
                            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-mono tabular-nums">
                              {formatDuration(pos)}
                              {dur > 0 ? ` / ${formatDuration(dur)}` : ''}
                            </span>
                            {progress > 0 && (
                              <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                                <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
                              </div>
                            )}
                          </div>
                          <div className="p-4 space-y-1 flex-1">
                            <h3 className="text-sm font-bold text-foreground line-clamp-2 group-hover:text-primary transition-colors leading-snug">
                              {lec?.title || 'محاضرة قيد المتابعة'}
                            </h3>
                            <p className="text-xs text-muted-foreground truncate">
                              {lec?.programName || 'منصة وقفة'}
                              {progress > 0 ? ` • ${progress}%` : ''}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </TabsContent>
        )}

        {/* Notes List Section */}
        {!isLoading && (activeTab === 'all' || activeTab === 'notes') && (
          <section className="space-y-4">
            <h2 className="text-lg sm:text-xl font-black font-headline text-foreground flex items-center gap-2">
              <Notebook className="w-5 h-5 text-primary" />
              <span>دفتر ملاحظاتي ({filteredNotes.length})</span>
            </h2>

            {filteredNotes.length === 0 ? (
              <div className="bento-card rounded-3xl p-10 text-center space-y-4">
                <Notebook className="w-12 h-12 mx-auto text-muted-foreground/30" />
                <h3 className="text-lg font-bold text-foreground">
                  {searchQuery ? 'لا توجد نتائج مطابقة لبحثك' : 'لم تقم بتدوين أي ملاحظات بعد'}
                </h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  افتح أي محاضرة وانتقل إلى تبويب «ملاحظاتي» لتسجيل فوائدك وربطها بلحظتها داخل الفيديو.
                </p>
                <Button asChild className="rounded-xl px-6 font-bold">
                  <Link href="/lectures">تصفح المحاضرات</Link>
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredNotes.map((note) => {
                  const lec = lectureMap.get(note.lectureId || note.id);
                  const lines = extractNoteLines(note.content);
                  const updatedMs = toMillis(note.updatedAt);

                  return (
                    <article key={note.id} className="bento-card rounded-2xl p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-3">
                        <div className="min-w-0 space-y-1">
                          {lec?.slug ? (
                            <Link
                              href={`/lectures/${lec.slug}`}
                              className="text-base sm:text-lg font-black text-foreground hover:text-primary transition-colors inline-flex items-center gap-1.5"
                            >
                              <span className="truncate">{lec.title}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" />
                            </Link>
                          ) : (
                            <h3 className="text-base font-black text-foreground">ملاحظات محاضرة</h3>
                          )}
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            {lec?.programName && <span className="font-bold text-primary">{lec.programName}</span>}
                            {updatedMs > 0 && (
                              <span>
                                {lec?.programName ? '• ' : ''}
                                آخر تعديل {formatDistanceToNow(new Date(updatedMs), { addSuffix: true, locale: ar })}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-xl"
                            onClick={() => void handleCopyNote(note, lec?.title)}
                            title="نسخ الملاحظة"
                            aria-label="نسخ الملاحظة"
                          >
                            {copiedId === note.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            disabled={deletingId === note.id}
                            className="h-8 w-8 rounded-xl hover:text-destructive hover:border-destructive/40"
                            onClick={() => void handleDeleteNote(note)}
                            title="حذف الملاحظة"
                            aria-label="حذف الملاحظة"
                          >
                            {deletingId === note.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {lines.map((line, idx) => (
                          <div key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed">
                            {line.timestamp && lec?.slug ? (
                              <Link
                                href={`/lectures/${lec.slug}?t=${line.seconds ?? 0}`}
                                className={cn(
                                  'shrink-0 px-2 py-0.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 text-xs font-mono font-bold tabular-nums transition-colors'
                                )}
                                title="الانتقال إلى هذه اللحظة في المحاضرة"
                              >
                                {line.timestamp}
                              </Link>
                            ) : null}
                            <p className="text-foreground/90 whitespace-pre-wrap">{line.text || line.raw}</p>
                          </div>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </Tabs>
    </div>
  );
}
