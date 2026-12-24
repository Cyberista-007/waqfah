

"use client";

import { Suspense, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import type { Program, Series } from "@/lib/types";
import { useAuth, useCollection, useFirestore } from "@/firebase";
import { sendAdminNewEpisodeNotifications } from "@/lib/push-notifications";
import type { EpisodeAlertInput } from "@/lib/notifications-server";
import { doc, collection, query, where, getDocs, increment, writeBatch, setDoc, Timestamp, type DocumentReference } from "firebase/firestore";
import { Loader2, Trash2, Edit, PlusCircle, Podcast, Upload, RefreshCw, Sparkles, Database } from "lucide-react";
import { DeleteConfirmationDialog } from "@/components/admin/delete-dialog";
import { ProgramForm } from "@/app/admin/program-form";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { getPlaceholderImage } from "@/lib/images";
import { getInitials, getVideoIdFromUrl } from "@/lib/utils";

const toSlug = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";

function AdminProgramsContent() {
    const { toast } = useToast();
    const firestore = useFirestore();
    const auth = useAuth();
    const searchParams = useSearchParams();
    const router = useRouter();
    const youtubeUrl = searchParams.get('youtubeUrl');

    const [programToDelete, setProgramToDelete] = useState<Program | null>(null);
    const [programToEdit, setProgramToEdit] = useState<Program | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(!!youtubeUrl);
    const [isSyncingAll, setIsSyncingAll] = useState(false);
    const [isRefreshingAll, setIsRefreshingAll] = useState(false);
    const [isScanningOrphans, setIsScanningOrphans] = useState(false);
    const [isDeletingOrphans, setIsDeletingOrphans] = useState(false);
    const [orphanPreview, setOrphanPreview] = useState<{
      lectureRefs: DocumentReference[];
      seriesRefs: DocumentReference[];
      summary: string;
    } | null>(null);
    const [syncProgress, setSyncProgress] = useState<{
      mode: 'import' | 'refresh';
      current: number;
      total: number;
      programName: string;
      count: number;
    } | null>(null);
    const cancelSyncRef = useRef(false);
    
    const { data: allPrograms, isLoading } = useCollection<Program>('programs', { orderBy: ['name', 'asc'] });

    const handleSyncAllChannels = async () => {
      if (!firestore) return;
      const targets = (allPrograms || []).filter((p) => Boolean(p.youtubeUrl || p.channelId));
      if (targets.length === 0) {
        toast({
          variant: "destructive",
          title: "لا توجد قنوات مرتبطة",
          description: "أضف رابط يوتيوب للبرامج أولاً ليتم الاستيراد منها.",
        });
        return;
      }

      cancelSyncRef.current = false;
      setIsSyncingAll(true);
      let totalImported = 0;
      let failedCount = 0;

      for (let i = 0; i < targets.length; i++) {
        if (cancelSyncRef.current) break;
        const prog = targets[i];
        const targetUrl = prog.youtubeUrl || `https://www.youtube.com/channel/${prog.channelId}`;
        setSyncProgress({
          mode: 'import',
          current: i + 1,
          total: targets.length,
          programName: prog.name,
          count: totalImported,
        });

        try {
          const res = await fetch('/api/youtube-import', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: targetUrl }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            failedCount++;
            continue;
          }

          const fetchedMap = new Map<string, any>();
          for (const item of [...(data.videos || []), ...(data.shorts || [])]) {
            if (item?.videoId && !fetchedMap.has(item.videoId)) {
              fetchedMap.set(item.videoId, item);
            }
          }
          if (fetchedMap.size === 0) continue;

          const existingSnap = await getDocs(
            query(collection(firestore, 'lectures'), where('programId', '==', prog.id))
          );
          const existingIds = new Set<string>();
          existingSnap.forEach((d) => {
            const l = d.data();
            const vid = getVideoIdFromUrl(l.youtubeUrl || l.audioSrc || '');
            if (vid) existingIds.add(vid);
          });

          const newVideos = Array.from(fetchedMap.values()).filter((v) => !existingIds.has(v.videoId));
          if (newVideos.length === 0) continue;

          const programSlugSafe = prog.slug || toSlug(prog.name) || prog.id;
          const progEpisodeAlerts: EpisodeAlertInput[] = [];
          for (let c = 0; c < newVideos.length; c += 400) {
            const batch = writeBatch(firestore);
            const slice = newVideos.slice(c, c + 400);
            slice.forEach((video) => {
              const baseSlug = toSlug(video.title || video.videoId) || 'lecture';
              const slug = `${baseSlug}-${video.videoId.slice(0, 6)}`;
              const pubDate = video.publishedAt ? new Date(video.publishedAt) : new Date();
              const lectureRef = doc(collection(firestore, 'lectures'));
              batch.set(lectureRef, {
                title: video.title,
                slug,
                description: video.description || '',
                programId: prog.id,
                programName: prog.name,
                programSlug: programSlugSafe,
                audioSrc: `https://www.youtube.com/watch?v=${video.videoId}`,
                youtubeUrl: `https://www.youtube.com/watch?v=${video.videoId}`,
                duration: video.durationInSeconds || 0,
                isShort: Boolean(video.isShort),
                imageId: `lecture-thumbnail-${Math.floor(Math.random() * 4) + 1}`,
                rating: 0,
                ratingCount: 0,
                viewCount: 0,
                youtubeViewCount: video.viewCount || 0,
                transcript: [],
                createdAt: Timestamp.now(),
                publishedAt: Timestamp.fromDate(isNaN(pubDate.getTime()) ? new Date() : pubDate),
                language: 'ar',
              });
              progEpisodeAlerts.push({
                id: lectureRef.id,
                title: video.title,
                slug,
                programId: prog.id,
                programName: prog.name,
                youtubeUrl: `https://www.youtube.com/watch?v=${video.videoId}`,
                thumbnailUrl: `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`,
              });
            });
            await batch.commit();
          }

          if (progEpisodeAlerts.length > 0) {
            void sendAdminNewEpisodeNotifications(auth, progEpisodeAlerts);
          }

          await setDoc(
            doc(firestore, 'stats', 'global'),
            { lectures: increment(newVideos.length) },
            { merge: true }
          );

          totalImported += newVideos.length;
        } catch {
          failedCount++;
        }
      }

      setIsSyncingAll(false);
      setSyncProgress(null);

      toast({
        title: cancelSyncRef.current ? "تم إيقاف الاستيراد" : "اكتمل استيراد جميع القنوات",
        description: `تم استيراد ${totalImported} مقطع جديد${failedCount > 0 ? ` (تعذر فحص ${failedCount} قناة)` : ''}.`,
      });
    };

    const handleRefreshAllChannels = async () => {
      if (!firestore) return;
      const targets = (allPrograms || []).filter((p) => Boolean(p.youtubeUrl || p.channelId));
      if (targets.length === 0) {
        toast({
          variant: "destructive",
          title: "لا توجد قنوات مرتبطة",
          description: "أضف رابط يوتيوب للبرامج أولاً ليتم تحديث بياناتها.",
        });
        return;
      }

      cancelSyncRef.current = false;
      setIsRefreshingAll(true);
      let updatedProgramsCount = 0;
      let updatedLecturesCount = 0;
      let failedCount = 0;

      for (let i = 0; i < targets.length; i++) {
        if (cancelSyncRef.current) break;
        const prog = targets[i];
        const targetUrl = prog.youtubeUrl || `https://www.youtube.com/channel/${prog.channelId}`;
        setSyncProgress({
          mode: 'refresh',
          current: i + 1,
          total: targets.length,
          programName: prog.name,
          count: updatedLecturesCount,
        });

        try {
          const res = await fetch('/api/youtube-import', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: targetUrl, fetchChannelInfo: true }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            failedCount++;
            continue;
          }

          // 1. Update program metadata safely (never overwrite custom Arabic name/bio)
          const progPatch: Record<string, any> = {};
          const ch = data.channelInfo;
          if (ch?.imageUrl && ch.imageUrl !== prog.imageUrl) {
            progPatch.imageUrl = ch.imageUrl;
          }
          if (ch?.id && !prog.channelId) {
            progPatch.channelId = ch.id;
          }
          if (ch?.description && !prog.bio?.trim()) {
            progPatch.bio = ch.description;
          }
          if (Object.keys(progPatch).length > 0) {
            const batch = writeBatch(firestore);
            batch.update(doc(firestore, 'programs', prog.id), progPatch);
            await batch.commit();
            updatedProgramsCount++;
          }

          // 2. Refresh existing lectures for this program (isShort, youtubeViewCount, duration)
          const ytMap = new Map<string, any>();
          for (const item of [...(data.videos || []), ...(data.shorts || [])]) {
            if (item?.videoId && !ytMap.has(item.videoId)) {
              ytMap.set(item.videoId, item);
            }
          }

          if (ytMap.size > 0) {
            const existingSnap = await getDocs(
              query(collection(firestore, 'lectures'), where('programId', '==', prog.id))
            );
            const pendingUpdates: Array<{ ref: DocumentReference; patch: Record<string, any> }> = [];

            existingSnap.forEach((d) => {
              const l = d.data();
              const vid = getVideoIdFromUrl(l.youtubeUrl || l.audioSrc || '');
              const yt = vid ? ytMap.get(vid) : null;
              if (!yt) return;

              const patch: Record<string, any> = {};
              if (typeof yt.isShort === 'boolean' && l.isShort !== yt.isShort) {
                patch.isShort = yt.isShort;
              }
              if (typeof yt.viewCount === 'number' && yt.viewCount > 0 && l.youtubeViewCount !== yt.viewCount) {
                patch.youtubeViewCount = yt.viewCount;
              }
              if ((!l.duration || l.duration === 0) && yt.durationInSeconds > 0) {
                patch.duration = yt.durationInSeconds;
              }

              if (Object.keys(patch).length > 0) {
                pendingUpdates.push({ ref: d.ref, patch });
              }
            });

            for (let c = 0; c < pendingUpdates.length; c += 400) {
              const batch = writeBatch(firestore);
              pendingUpdates.slice(c, c + 400).forEach(({ ref, patch }) => {
                batch.update(ref, patch);
              });
              await batch.commit();
            }
            updatedLecturesCount += pendingUpdates.length;
          }
        } catch {
          failedCount++;
        }
      }

      // 3. Reconcile series lectureCounts and global stats if not cancelled
      let updatedSeriesCount = 0;
      if (!cancelSyncRef.current) {
        try {
          const [programsSnap, seriesSnap, lecturesSnap] = await Promise.all([
            getDocs(collection(firestore, 'programs')),
            getDocs(collection(firestore, 'series')),
            getDocs(collection(firestore, 'lectures')),
          ]);

          const seriesCounts = new Map<string, number>();
          lecturesSnap.forEach((d) => {
            const sid = d.data()?.seriesId;
            if (sid) seriesCounts.set(sid, (seriesCounts.get(sid) || 0) + 1);
          });

          const seriesUpdates: Array<{ ref: DocumentReference; count: number }> = [];
          seriesSnap.forEach((d) => {
            const actual = seriesCounts.get(d.id) || 0;
            if (d.data()?.lectureCount !== actual) {
              seriesUpdates.push({ ref: d.ref, count: actual });
            }
          });

          for (let c = 0; c < seriesUpdates.length; c += 400) {
            const batch = writeBatch(firestore);
            seriesUpdates.slice(c, c + 400).forEach(({ ref, count }) => {
              batch.update(ref, { lectureCount: count });
            });
            await batch.commit();
          }
          updatedSeriesCount = seriesUpdates.length;

          await setDoc(
            doc(firestore, 'stats', 'global'),
            {
              programs: programsSnap.size,
              series: seriesSnap.size,
              lectures: lecturesSnap.size,
            },
            { merge: true }
          );
        } catch (statsErr) {
          console.error("Failed reconciling global stats:", statsErr);
        }
      }

      setIsRefreshingAll(false);
      setSyncProgress(null);

      toast({
        title: cancelSyncRef.current ? "تم إيقاف التحديث" : "اكتمل تحديث بيانات القنوات",
        description: `تم تحديث ${updatedProgramsCount} قناة، و${updatedLecturesCount} محاضرة، ومزامنة ${updatedSeriesCount} سلسلة والعدادات العامة${failedCount > 0 ? ` (تعذر فحص ${failedCount} قناة)` : ''}.`,
      });
    };

    const handleDelete = async () => {
        if (!programToDelete || !firestore) return;

        try {
            const programRef = doc(firestore, 'programs', programToDelete.id);
            const statsRef = doc(firestore, 'stats', 'global');

            const [seriesSnap, lecturesByProgramSnap] = await Promise.all([
                getDocs(query(collection(firestore, 'series'), where('programId', '==', programToDelete.id))),
                getDocs(query(collection(firestore, 'lectures'), where('programId', '==', programToDelete.id))),
            ]);

            const refsToDelete = new Map<string, ReturnType<typeof doc>>();
            lecturesByProgramSnap.forEach((d) => refsToDelete.set(`lectures/${d.id}`, d.ref));

            const seriesIds = seriesSnap.docs.map((d) => d.id);
            for (let i = 0; i < seriesIds.length; i += 30) {
                const chunk = seriesIds.slice(i, i + 30);
                const seriesLecturesSnap = await getDocs(
                    query(collection(firestore, 'lectures'), where('seriesId', 'in', chunk))
                );
                seriesLecturesSnap.forEach((d) => refsToDelete.set(`lectures/${d.id}`, d.ref));
            }

            const lecturesToDeleteCount = refsToDelete.size;
            const seriesToDeleteCount = seriesSnap.size;

            seriesSnap.forEach((d) => refsToDelete.set(`series/${d.id}`, d.ref));
            refsToDelete.set(`programs/${programToDelete.id}`, programRef);

            const allRefs = Array.from(refsToDelete.values());
            for (let i = 0; i < allRefs.length; i += 400) {
                const batch = writeBatch(firestore);
                allRefs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
                await batch.commit();
            }

            await setDoc(
                statsRef,
                {
                    programs: increment(-1),
                    series: increment(-seriesToDeleteCount),
                    lectures: increment(-lecturesToDeleteCount),
                },
                { merge: true }
            );

            toast({
                variant: "destructive",
                title: "تم الحذف بنجاح",
                description: `تم حذف البرنامج "${programToDelete.name}" و(${lecturesToDeleteCount} محاضرة، ${seriesToDeleteCount} سلسلة) مرتبطة به.`,
            });
        } catch (error) {
            console.error("Error deleting program and related content:", error);
            toast({
                variant: "destructive",
                title: "فشل الحذف",
                description: "لم نتمكن من حذف البرنامج والمحتوى المرتبط به.",
            });
        } finally {
            setProgramToDelete(null);
        }
    };

    const handleScanOrphans = async () => {
        if (!firestore) return;
        setIsScanningOrphans(true);
        try {
            const [programsSnap, seriesSnap, lecturesSnap] = await Promise.all([
                getDocs(collection(firestore, 'programs')),
                getDocs(collection(firestore, 'series')),
                getDocs(collection(firestore, 'lectures')),
            ]);

            const validProgramIds = new Set(programsSnap.docs.map((d) => d.id));
            if (validProgramIds.size === 0) {
                toast({
                    variant: "destructive",
                    title: "تعذر الفحص بأمان",
                    description: "لم يتم العثور على برامج حالية — تم إيقاف الفحص لحماية البيانات.",
                });
                return;
            }

            const orphanSeriesRefs: DocumentReference[] = [];
            const orphanSeriesIds = new Set<string>();
            const channelCounts = new Map<string, number>();

            seriesSnap.forEach((d) => {
                const s = d.data();
                if (s.programId && !validProgramIds.has(s.programId)) {
                    orphanSeriesRefs.push(d.ref);
                    orphanSeriesIds.add(d.id);
                    const label = s.programName || s.programId;
                    channelCounts.set(label, (channelCounts.get(label) || 0) + 1);
                }
            });

            const orphanLectureRefs: DocumentReference[] = [];
            lecturesSnap.forEach((d) => {
                const l = d.data();
                const hasMissingProgram = Boolean(l.programId) && !validProgramIds.has(l.programId);
                const hasOrphanSeries = Boolean(l.seriesId) && orphanSeriesIds.has(l.seriesId);
                if (hasMissingProgram || hasOrphanSeries) {
                    orphanLectureRefs.push(d.ref);
                    const label = l.programName || l.programId || 'قناة محذوفة';
                    channelCounts.set(label, (channelCounts.get(label) || 0) + 1);
                }
            });

            if (orphanLectureRefs.length === 0 && orphanSeriesRefs.length === 0) {
                toast({
                    title: "قاعدة البيانات نظيفة تماماً",
                    description: "لا توجد أي محاضرات أو سلاسل يتيمة تابعة لقنوات محذوفة.",
                });
                return;
            }

            const channelsSummary = Array.from(channelCounts.entries())
                .slice(0, 5)
                .map(([name, count]) => `${name} (${count})`)
                .join('، ');

            setOrphanPreview({
                lectureRefs: orphanLectureRefs,
                seriesRefs: orphanSeriesRefs,
                summary: `تم العثور على ${orphanLectureRefs.length} محاضرة و${orphanSeriesRefs.length} سلسلة لقنوات محذوفة: ${channelsSummary}. هل أنت متأكد من حذفها نهائياً؟`,
            });
        } catch (err) {
            console.error("Orphan scan failed:", err);
            toast({
                variant: "destructive",
                title: "فشل فحص البقايا",
                description: "حدث خطأ أثناء قراءة البيانات من Firestore.",
            });
        } finally {
            setIsScanningOrphans(false);
        }
    };

    const handleConfirmDeleteOrphans = async () => {
        if (!firestore || !orphanPreview) return;
        setIsDeletingOrphans(true);
        try {
            const allRefs = [...orphanPreview.lectureRefs, ...orphanPreview.seriesRefs];
            for (let i = 0; i < allRefs.length; i += 400) {
                const batch = writeBatch(firestore);
                allRefs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
                await batch.commit();
            }

            const statsUpdate: Record<string, any> = {};
            if (orphanPreview.lectureRefs.length > 0) {
                statsUpdate.lectures = increment(-orphanPreview.lectureRefs.length);
            }
            if (orphanPreview.seriesRefs.length > 0) {
                statsUpdate.series = increment(-orphanPreview.seriesRefs.length);
            }
            if (Object.keys(statsUpdate).length > 0) {
                await setDoc(doc(firestore, 'stats', 'global'), statsUpdate, { merge: true });
            }

            toast({
                title: "تم التنظيف بنجاح",
                description: `تم حذف ${orphanPreview.lectureRefs.length} محاضرة و${orphanPreview.seriesRefs.length} سلسلة يتيمة.`,
            });
            setOrphanPreview(null);
        } catch (err) {
            console.error("Orphan delete failed:", err);
            toast({
                variant: "destructive",
                title: "فشل الحذف",
                description: "حدث خطأ أثناء حذف البقايا.",
            });
        } finally {
            setIsDeletingOrphans(false);
        }
    };
    
    const handleNew = () => {
      setProgramToEdit(null);
      setIsFormOpen(true);
    }
    
    const handleEdit = (program: Program) => {
        setProgramToEdit(program);
        setIsFormOpen(true);
    }
    
    const handleFormClose = () => {
      setIsFormOpen(false);
      setProgramToEdit(null);
      router.replace('/admin/programs', { scroll: false });
    }

    if (isFormOpen) {
      return <ProgramForm program={programToEdit} onFormClose={handleFormClose} initialYoutubeUrl={youtubeUrl || undefined} />
    }

    return (
        <>
        <Card>
        <CardHeader className="flex flex-col sm:flex-row justify-between items-start gap-4">
            <div>
            <CardTitle className="text-2xl font-headline flex items-center gap-2"><Podcast/>إدارة البرامج</CardTitle>
            <CardDescription>
                أضف أو عدّل أو احذف البرامج في الموقع.
            </CardDescription>
            {syncProgress && (
              <p className="mt-2 text-xs font-bold text-primary">
                {syncProgress.mode === 'import'
                  ? `جاري استيراد (${syncProgress.current}/${syncProgress.total}): ${syncProgress.programName} — تم استيراد ${syncProgress.count} جديد`
                  : `جاري تحديث (${syncProgress.current}/${syncProgress.total}): ${syncProgress.programName} — تم تحديث ${syncProgress.count} محاضرة`}
              </p>
            )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isSyncingAll || isRefreshingAll ? (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    cancelSyncRef.current = true;
                  }}
                >
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                  {isRefreshingAll ? 'إيقاف التحديث' : 'إيقاف الاستيراد'}
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSyncAllChannels}
                    disabled={isLoading || !allPrograms?.length}
                  >
                    <RefreshCw className="ml-2 h-4 w-4" />
                    استيراد جميع القنوات
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleRefreshAllChannels}
                    disabled={isLoading || !allPrograms?.length}
                  >
                    <Database className="ml-2 h-4 w-4 text-primary" />
                    تحديث بيانات القنوات
                  </Button>
                </>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={handleScanOrphans}
                disabled={isLoading || isSyncingAll || isRefreshingAll || isScanningOrphans || isDeletingOrphans}
              >
                {isScanningOrphans ? (
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="ml-2 h-4 w-4 text-amber-500" />
                )}
                تنظيف البقايا اليتيمة
              </Button>
              <Button onClick={handleNew} disabled={isLoading || isSyncingAll || isRefreshingAll}>
                <PlusCircle className="mr-2 h-4 w-4" />
                إضافة برنامج جديد
              </Button>
            </div>
        </CardHeader>
        <CardContent>
            <Table>
            <TableHeader>
                <TableRow>
                <TableHead>البرنامج</TableHead>
                <TableHead className="hidden md:table-cell">النبذة التعريفية</TableHead>
                <TableHead className="text-left">إجراءات</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center">
                      <Loader2 className="mx-auto my-8 h-8 w-8 animate-spin" />
                    </TableCell>
                  </TableRow>
                ) : allPrograms?.map((program) => {
                    const placeholder = getPlaceholderImage(program.imageId);
                    const imageUrl = program.imageUrl || placeholder?.imageUrl;
                    return (
                        <TableRow key={program.id}>
                            <TableCell className="font-medium">
                                <div className="flex items-center gap-3">
                                    <Avatar className="h-9 w-9">
                                        <AvatarImage src={imageUrl} alt={program.name} />
                                        <AvatarFallback>{getInitials(program.name)}</AvatarFallback>
                                    </Avatar>
                                    <span>{program.name}</span>
                                </div>
                            </TableCell>
                            <TableCell className="hidden md:table-cell max-w-sm truncate text-muted-foreground">{program.bio}</TableCell>
                            <TableCell className="text-left">
                            <div className="flex gap-2 justify-end">
                                <Button asChild variant="outline" size="sm" disabled={!program.youtubeUrl}>
                                    <Link href={`/admin/import?youtubeUrl=${encodeURIComponent(program.youtubeUrl!)}`} title="استيراد المحتوى">
                                        <Upload className="h-4 w-4" />
                                    </Link>
                                </Button>
                                <Button onClick={() => handleEdit(program)} variant="outline" size="sm">
                                <Edit className="h-4 w-4" />
                                </Button>
                                <Button onClick={() => setProgramToDelete(program)} variant="destructive" size="sm">
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                            </TableCell>
                        </TableRow>
                    )
                })}
            </TableBody>
            </Table>
            {!isLoading && !allPrograms?.length && (
              <p className="py-8 text-center text-muted-foreground">لم تتم إضافة أي برامج بعد.</p>
            )}
        </CardContent>
        </Card>
        
        <DeleteConfirmationDialog 
          isOpen={!!programToDelete}
          onClose={() => setProgramToDelete(null)}
          onConfirm={handleDelete}
          title="حذف البرنامج"
          description={`هل أنت متأكد من رغبتك في حذف البرنامج "${programToDelete?.name}"؟ سيتم حذف جميع المحاضرات والسلاسل المرتبطة به بشكل دائم.`}
        />

        <DeleteConfirmationDialog
          isOpen={!!orphanPreview}
          onClose={() => !isDeletingOrphans && setOrphanPreview(null)}
          onConfirm={handleConfirmDeleteOrphans}
          title="تنظيف الفيديوهات بلا قناة"
          description={orphanPreview?.summary || ''}
        />
      </>
    );
}

export default function AdminProgramsPage() {
  return (
    <Suspense fallback={<div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
      <AdminProgramsContent />
    </Suspense>
  );
}
