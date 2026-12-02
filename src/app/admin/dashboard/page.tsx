'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { subDays, format } from 'date-fns';
import { type DateRange } from 'react-day-picker';
import {
  Activity,
  AlertTriangle,
  ArrowUpLeft,
  Book,
  Calendar as CalendarIcon,
  CalendarClock,
  CheckCircle2,
  Clapperboard,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Globe,
  GraduationCap,
  Heart,
  HelpCircle,
  Home,
  Layers,
  LayoutDashboard,
  ListVideo,
  Loader2,
  Megaphone,
  Palette,
  Pin,
  Plus,
  Podcast,
  Quote,
  Radio,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Upload,
  UserCog,
  Wrench,
} from 'lucide-react';

import type { AnnouncementSettings, Lecture, Stats } from '@/lib/types';
import { useCollection, useDoc, useFirestore } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TrafficChart } from '@/components/admin/traffic-chart';

type AdminTab = 'overview' | 'operations' | 'directory' | 'system';

interface SinReport {
  id: string;
  title: string;
  category?: string;
  concept?: string;
  description?: string;
}

interface AdminTask {
  id: string;
  text: string;
  done: boolean;
}

interface DirectoryGroup {
  title: string;
  subtitle: string;
  pastelClass: string;
  items: {
    href: string;
    label: string;
    desc: string;
    icon: React.ElementType;
  }[];
}

const DIRECTORY_GROUPS: DirectoryGroup[] = [
  {
    title: 'إدارة المحتوى العلمي',
    subtitle: 'المكتبة الصوتية والمرئية والمقروءة',
    pastelClass: 'bento-pastel-mint',
    items: [
      { href: '/admin/programs', label: 'البرامج والقنوات', desc: 'إدارة الدعاة والقنوات', icon: Podcast },
      { href: '/admin/series', label: 'السلاسل العلمية', desc: 'تنظيم الدروس المتسلسلة', icon: ListVideo },
      { href: '/admin/lectures', label: 'المحاضرات', desc: 'إضافة وتعديل المحاضرات', icon: Clapperboard },
      { href: '/admin/books', label: 'مكتبة الكتب', desc: 'رفع وتصنيف الكتب', icon: Book },
      { href: '/admin/import', label: 'استيراد المحتوى', desc: 'جلب من يوتيوب وOPML', icon: Upload },
      { href: '/admin/duplicates', label: 'كشف المكررات', desc: 'تنظيف المحتوى المكرر', icon: Copy },
      { href: '/admin/channels', label: 'مزامنة القنوات', desc: 'متابعة القنوات المرتبطة', icon: Radio },
    ],
  },
  {
    title: 'التنظيم والمناهج',
    subtitle: 'هيكلة المسارات والمقررات',
    pastelClass: 'bento-pastel-sky',
    items: [
      { href: '/admin/curriculums', label: 'المناهج التعليمية', desc: 'خطط الدراسة المتدرجة', icon: GraduationCap },
      { href: '/admin/topics', label: 'المسارات والموضوعات', desc: 'تصنيفات العلوم الشرعية', icon: Layers },
      { href: '/admin/pinned', label: 'العناصر المثبتة', desc: 'تثبيت المحتوى المميز', icon: Pin },
      { href: '/admin/homepage', label: 'الصفحة الرئيسية', desc: 'تخصيص واجهة البداية', icon: Home },
    ],
  },
  {
    title: 'المحتوى التفاعلي والدعوي',
    subtitle: 'التزكية، الفكر، والتفاعل',
    pastelClass: 'bento-pastel-lavender',
    items: [
      { href: '/admin/sins', label: 'إدارة المهلكات', desc: 'أمراض القلوب وخطط العلاج', icon: AlertTriangle },
      { href: '/admin/muhlikat', label: 'قسم المهلكات', desc: 'إعدادات موسوعة التزكية', icon: Sparkles },
      { href: '/admin/shubuhat', label: 'حصن اليقين (الشبهات)', desc: 'الردود العلمية الموثقة', icon: ShieldCheck },
      { href: '/admin/qa', label: 'سؤال وجواب', desc: 'الفتاوى والاستفسارات', icon: HelpCircle },
      { href: '/admin/challenges', label: 'التحديات الإيمانية', desc: 'تحديات المتابعة اليومية', icon: Flame },
      { href: '/admin/badges', label: 'الأوسمة والنقاط', desc: 'شارات الإنجاز والتحفيز', icon: Trophy },
      { href: '/admin/schedule', label: 'جدول الدروس', desc: 'مواعيد البث والدروس', icon: CalendarClock },
      { href: '/admin/inspiration', label: 'الأحاديث والحكم', desc: 'الرسائل الإيمانية اليومية', icon: Quote },
    ],
  },
  {
    title: 'إدارة المنصة والمستخدمين',
    subtitle: 'الهوية، الإعلانات، والصلاحيات',
    pastelClass: 'bento-pastel-amber',
    items: [
      { href: '/admin/users', label: 'المستخدمون والصلاحيات', desc: 'إدارة الحسابات والمشرفين', icon: UserCog },
      { href: '/admin/appearance', label: 'المظهر والسمات', desc: 'الألوان والخطوط الافتراضية', icon: Palette },
      { href: '/admin/announcement', label: 'شريط الإعلان', desc: 'التنبيهات العامة بالموقع', icon: Megaphone },
      { href: '/admin/donations', label: 'إدارة التبرعات', desc: 'دعم المشاريع والوقف', icon: Heart },
    ],
  },
];

export default function AdminDashboardPage() {
  const { toast } = useToast();
  const firestore = useFirestore();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [directorySearch, setDirectorySearch] = useState('');

  const { data: stats, isLoading: statsLoading } = useDoc<Stats>('stats/global');
  const { data: popularLectures, isLoading: popularLoading } = useCollection<Lecture>('lectures', {
    orderBy: ['viewCount', 'desc'],
    limit: 5,
    once: true,
  });
  const { data: latestLectures, isLoading: latestLoading } = useCollection<Lecture>('lectures', {
    orderBy: ['createdAt', 'desc'],
    limit: 5,
    once: true,
  });
  const { data: sinReports } = useCollection<SinReport>('destructive_sin_reports', {
    limit: 10,
    once: true,
  });
  const { data: presenceData } = useCollection<{ lastActive: number; device: string }>('presence');
  const { data: announcementDoc } = useDoc<AnnouncementSettings>('settings/announcement');

  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '12m' | 'custom'>('7d');
  const [customDateRange, setCustomDateRange] = useState<DateRange | undefined>({
    from: subDays(new Date(), 6),
    to: new Date(),
  });

  // Tasks state
  const [tasks, setTasks] = useState<AdminTask[]>([]);
  const [newTaskText, setNewTaskText] = useState('');

  // Live Announcement state
  const [noticeText, setNoticeText] = useState('');
  const [noticeLink, setNoticeLink] = useState('');
  const [isNoticeActive, setIsNoticeActive] = useState(false);
  const [isSavingNotice, setIsSavingNotice] = useState(false);

  // Snapshot Export
  const [isExporting, setIsExporting] = useState(false);
  const [lastExportTime, setLastExportTime] = useState('لم يتم التصدير بعد');

  useEffect(() => {
    if (announcementDoc) {
      setNoticeText(announcementDoc.text || '');
      setNoticeLink(announcementDoc.link || '');
      setIsNoticeActive(Boolean(announcementDoc.isActive));
    }
  }, [announcementDoc]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('waqfah_admin_tasks');
      if (saved) {
        setTasks(JSON.parse(saved));
        return;
      }
    } catch {
      // ignore
    }
    setTasks([
      { id: '1', text: 'مراجعة اقتراحات المهلكات الواردة من الزوار', done: false },
      { id: '2', text: 'فحص جودة الصوتيات وتحديث السلاسل المميزة', done: true },
      { id: '3', text: 'متابعة أرشفة الصفحات في Google Search Console', done: false },
    ]);
  }, []);

  const activeSessions = useMemo(() => {
    if (!presenceData) return [];
    const cutoff = Date.now() - 45000;
    return presenceData.filter((s) => s.lastActive > cutoff);
  }, [presenceData]);

  const realtimeVisitors = activeSessions.length;

  const deviceStats = useMemo(() => {
    if (activeSessions.length === 0) return { mobile: 0, desktop: 0 };
    const mobileCount = activeSessions.filter((s) => s.device === 'mobile').length;
    const mobilePercent = Math.round((mobileCount / activeSessions.length) * 100);
    return { mobile: mobilePercent, desktop: 100 - mobilePercent };
  }, [activeSessions]);

  const persistTasks = (updated: AdminTask[]) => {
    setTasks(updated);
    try {
      localStorage.setItem('waqfah_admin_tasks', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const toggleTask = (id: string) => {
    persistTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const addTask = () => {
    if (!newTaskText.trim()) return;
    persistTasks([...tasks, { id: String(Date.now()), text: newTaskText.trim(), done: false }]);
    setNewTaskText('');
  };

  const deleteTask = (id: string) => {
    persistTasks(tasks.filter((t) => t.id !== id));
  };

  const handleSaveAnnouncement = async (nextActive?: boolean) => {
    if (!firestore) {
      toast({ variant: 'destructive', title: 'خطأ في الاتصال بقاعدة البيانات.' });
      return;
    }
    const targetActive = typeof nextActive === 'boolean' ? nextActive : isNoticeActive;
    if (targetActive && !noticeText.trim()) {
      toast({ variant: 'destructive', title: 'لا يمكن تفعيل شريط إعلان فارغ.' });
      return;
    }

    setIsSavingNotice(true);
    try {
      await setDoc(
        doc(firestore, 'settings', 'announcement'),
        {
          text: noticeText.trim(),
          link: noticeLink.trim() || null,
          isActive: targetActive,
        },
        { merge: true }
      );
      setIsNoticeActive(targetActive);
      toast({
        title: targetActive ? 'تم تفعيل شريط الإعلان على الموقع!' : 'تم حفظ إعدادات الإعلان.',
      });
    } catch {
      toast({ variant: 'destructive', title: 'تعذر حفظ إعدادات الإعلان.' });
    } finally {
      setIsSavingNotice(false);
    }
  };

  const handleDeleteSinReport = async (reportId: string) => {
    if (!firestore) return;
    try {
      await deleteDoc(doc(firestore, 'destructive_sin_reports', reportId));
      toast({ title: 'تمت أرشفة وحذف البلاغ بنجاح' });
    } catch {
      toast({ variant: 'destructive', title: 'تعذر حذف البلاغ' });
    }
  };

  const handleExportSnapshot = () => {
    setIsExporting(true);
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        stats: stats || {},
        announcement: announcementDoc || {},
        popularLectures: (popularLectures || []).map((l) => ({
          id: l.id,
          title: l.title,
          slug: l.slug,
          programName: l.programName,
          viewCount: l.viewCount || 0,
        })),
        latestLectures: (latestLectures || []).map((l) => ({
          id: l.id,
          title: l.title,
          slug: l.slug,
          programName: l.programName,
        })),
        tasks,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `waqfah-admin-snapshot-${format(new Date(), 'yyyy-MM-dd-HHmm')}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setLastExportTime(format(new Date(), 'yyyy-MM-dd HH:mm'));
      toast({ title: 'تم تصدير النسخة الاحتياطية (JSON) بنجاح!' });
    } catch {
      toast({ variant: 'destructive', title: 'حدث خطأ أثناء التصدير.' });
    } finally {
      setIsExporting(false);
    }
  };

  const filteredDirectory = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    if (!q) return DIRECTORY_GROUPS;
    return DIRECTORY_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [directorySearch]);

  const completedTasksCount = tasks.filter((t) => t.done).length;

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      {/* ─── 1. BENTO SPOTLIGHT HERO HEADER ─── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 bento-spotlight p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3 relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/15 text-xs font-black">
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>مركز قيادة منصة وقفة</span>
              </span>

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-xs font-black">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Firestore متصل</span>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl font-black font-headline leading-tight">
              لوحة الإدارة والتحكم
            </h1>
            <p className="text-sm sm:text-base opacity-90 max-w-2xl leading-relaxed">
              متابعة فورية لحركة المنصة، إدارة المحتوى الشرعي، مراجعة مساهمات الزوار، والتحكم المباشر في الإعلانات والنظام.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 relative z-10">
            <Button
              asChild
              className="h-10 px-5 rounded-full bento-lime-pill border-0 font-black text-xs sm:text-sm gap-2 hover:opacity-95"
            >
              <Link href="/admin/lectures/new">
                <Plus className="w-4 h-4" />
                <span>محاضرة جديدة</span>
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="h-10 px-4 rounded-full bg-white/15 hover:bg-white/25 text-current border border-white/20 text-xs sm:text-sm font-bold gap-2"
            >
              <Link href="/admin/series/new">
                <ListVideo className="w-4 h-4" />
                <span>سلسلة جديدة</span>
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="h-10 px-4 rounded-full bg-white/15 hover:bg-white/25 text-current border border-white/20 text-xs sm:text-sm font-bold gap-2"
            >
              <Link href="/admin/import">
                <Upload className="w-4 h-4" />
                <span>استيراد محتوى</span>
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="h-10 px-4 rounded-full bg-white/15 hover:bg-white/25 text-current border border-white/20 text-xs sm:text-sm font-bold gap-2"
            >
              <Link href="/" target="_blank">
                <ExternalLink className="w-4 h-4" />
                <span>معاينة الموقع</span>
              </Link>
            </Button>
          </div>
        </div>

        {/* Live Visitors & Quick Summary Bento Card */}
        <div className="lg:col-span-4 bento-card p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-black text-foreground">الزوار النشطون الآن</h2>
              <p className="text-[11px] text-muted-foreground">تحديث حي خلال آخر ٤٥ ثانية</p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-[11px] font-black">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              مباشر
            </span>
          </div>

          <div className="space-y-3">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-black tabular-nums text-foreground">
                {realtimeVisitors}
              </span>
              <span className="text-xs font-bold text-muted-foreground">متصفح نشط حالياً</span>
            </div>

            <div className="space-y-1.5">
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${deviceStats.mobile}%` }}
                />
              </div>
              <div className="flex justify-between text-xs font-bold text-muted-foreground">
                <span>الجوال: {deviceStats.mobile}%</span>
                <span>الحاسوب: {deviceStats.desktop}%</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-border/70 flex items-center justify-between text-xs">
            <span className="text-muted-foreground font-bold">
              بلاغات قيد المراجعة: <strong className="text-foreground">{sinReports?.length || 0}</strong>
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('operations')}
              className="font-black text-primary hover:underline"
            >
              فتح المراجعة ←
            </button>
          </div>
        </div>
      </section>

      {/* ─── 2. ORGANIZED 4-TAB NAVIGATION BAR ─── */}
      <div className="bento-card p-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'overview', label: 'نظرة عامة والتحليلات', icon: TrendingUp },
          {
            id: 'operations',
            label: 'المهام والإعلان والمراجعة',
            icon: Megaphone,
            count: (sinReports?.length || 0) + (tasks.length - completedTasksCount),
          },
          { id: 'directory', label: 'دليل أقسام الإدارة', icon: Layers },
          { id: 'system', label: 'النظام والنسخ الاحتياطي والـ SEO', icon: Wrench },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as AdminTab)}
              className={cn(
                'inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-black whitespace-nowrap transition-all',
                active
                  ? 'bento-lime-pill shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
              )}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full text-[11px] tabular-nums',
                    active ? 'bg-black/15' : 'bg-muted text-foreground'
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ─── TAB 1: OVERVIEW & ANALYTICS ─── */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Bento Row */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { title: 'إجمالي البرامج', value: stats?.programs ?? 0, icon: Podcast, pastel: 'bento-pastel-mint', href: '/admin/programs' },
              { title: 'إجمالي المحاضرات', value: stats?.lectures ?? 0, icon: Clapperboard, pastel: 'bento-pastel-sky', href: '/admin/lectures' },
              { title: 'إجمالي السلاسل', value: stats?.series ?? 0, icon: ListVideo, pastel: 'bento-pastel-lavender', href: '/admin/series' },
              { title: 'إجمالي الكتب', value: stats?.books ?? 0, icon: Book, pastel: 'bento-pastel-amber', href: '/admin/books' },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Link
                  key={kpi.title}
                  href={kpi.href}
                  className={cn(
                    'bento-card p-5 flex flex-col justify-between gap-3 border hover:border-primary/40 transition-all group',
                    kpi.pastel
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-muted-foreground">{kpi.title}</span>
                    <span className="w-9 h-9 rounded-xl bg-background/80 border border-border flex items-center justify-center text-foreground group-hover:scale-105 transition-transform">
                      <Icon className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="flex items-end justify-between">
                    <span className="text-3xl font-black tabular-nums text-foreground">
                      {statsLoading ? '...' : kpi.value.toLocaleString('ar-EG')}
                    </span>
                    <ArrowUpLeft className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                  </div>
                </Link>
              );
            })}
          </section>

          {/* Popular + Latest Lectures Tables */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Most Popular */}
            <div className="bento-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black font-headline text-foreground">
                    أكثر المحاضرات استماعاً
                  </h3>
                  <p className="text-xs text-muted-foreground">أعلى ٥ محاضرات تفاعلاً</p>
                </div>
                <Button asChild size="sm" variant="outline" className="rounded-full text-xs font-bold h-8">
                  <Link href="/admin/lectures">إدارة المحاضرات</Link>
                </Button>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">المحاضرة</TableHead>
                    <TableHead className="text-right">البرنامج</TableHead>
                    <TableHead className="text-left">الاستماعات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {popularLoading ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center py-8">
                        <Loader2 className="animate-spin mx-auto text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : !popularLectures?.length ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center py-8 text-muted-foreground text-xs">
                        لا توجد بيانات بعد.
                      </TableCell>
                    </TableRow>
                  ) : (
                    popularLectures.map((lecture, idx) => (
                      <TableRow key={lecture.id}>
                        <TableCell className="font-bold">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-primary/10 text-primary text-xs font-black flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <Link
                              href={`/admin/lectures/${lecture.slug}/edit`}
                              className="hover:text-primary hover:underline line-clamp-1 text-xs sm:text-sm"
                            >
                              {lecture.title}
                            </Link>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {lecture.programName || '—'}
                        </TableCell>
                        <TableCell className="text-left font-mono font-bold text-xs">
                          {(lecture.viewCount || 0).toLocaleString('ar-EG')}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Latest Added */}
            <div className="bento-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black font-headline text-foreground">
                    أحدث المحاضرات المضافة
                  </h3>
                  <p className="text-xs text-muted-foreground">آخر ٥ إضافات مع تعديل سريع</p>
                </div>
                <Button asChild size="sm" className="rounded-full text-xs font-black h-8 bento-lime-pill border-0">
                  <Link href="/admin/lectures/new">+ إضافة</Link>
                </Button>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">العنوان</TableHead>
                    <TableHead className="text-right">القناة</TableHead>
                    <TableHead className="text-left">تحرير</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {latestLoading ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center py-8">
                        <Loader2 className="animate-spin mx-auto text-muted-foreground" />
                      </TableCell>
                    </TableRow>
                  ) : !latestLectures?.length ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center py-8 text-muted-foreground text-xs">
                        لا توجد محاضرات بعد.
                      </TableCell>
                    </TableRow>
                  ) : (
                    latestLectures.map((lecture) => (
                      <TableRow key={lecture.id}>
                        <TableCell className="font-bold">
                          <Link
                            href={`/lectures/${lecture.slug}`}
                            target="_blank"
                            className="hover:text-primary hover:underline line-clamp-1 text-xs sm:text-sm"
                          >
                            {lecture.title}
                          </Link>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {lecture.programName || '—'}
                        </TableCell>
                        <TableCell className="text-left">
                          <Link
                            href={`/admin/lectures/${lecture.slug}/edit`}
                            className="text-xs font-bold text-primary hover:underline"
                          >
                            تعديل
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Traffic Chart */}
          <div className="bento-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-lg sm:text-xl font-black font-headline text-foreground">
                  مؤشر الزيارات التقديري
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  متابعة الاتجاه العام للمشاهدات والاستخدام
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1 p-1 bg-muted/60 border border-border rounded-full">
                  {[
                    { value: '7d', label: '7 أيام' },
                    { value: '30d', label: '30 يوماً' },
                    { value: '12m', label: '12 شهراً' },
                    { value: 'custom', label: 'مخصص' },
                  ].map((r) => (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setTimeRange(r.value as typeof timeRange)}
                      className={cn(
                        'px-3 py-1.5 rounded-full text-xs font-bold transition-colors',
                        timeRange === r.value
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                {timeRange === 'custom' && (
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm" className="rounded-full text-xs gap-2">
                        <CalendarIcon className="w-3.5 h-3.5" />
                        {customDateRange?.from
                          ? customDateRange.to
                            ? `${format(customDateRange.from, 'LLL dd')} - ${format(customDateRange.to, 'LLL dd')}`
                            : format(customDateRange.from, 'LLL dd, y')
                          : 'اختر نطاقاً'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                      <Calendar
                        initialFocus
                        mode="range"
                        defaultMonth={customDateRange?.from}
                        selected={customDateRange}
                        onSelect={setCustomDateRange}
                        numberOfMonths={2}
                      />
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            </div>
            <div className="h-[300px] w-full">
              <TrafficChart timeRange={timeRange} customDateRange={customDateRange} />
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 2: OPERATIONS, ANNOUNCEMENTS & MODERATION ─── */}
      {activeTab === 'operations' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Live Announcement Control */}
          <div className="bento-card p-6 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-amber-500/12 border border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400">
                  <Megaphone className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-black text-foreground">شريط الإعلان المباشر</h3>
                  <p className="text-xs text-muted-foreground">يظهر أعلى كافة صفحات الموقع</p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <textarea
                value={noticeText}
                onChange={(e) => setNoticeText(e.target.value)}
                className="w-full h-24 bg-background border border-border rounded-2xl p-3 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground resize-none outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="اكتب نص الإعلان أو التنبيه هنا..."
              />
              <Input
                value={noticeLink}
                onChange={(e) => setNoticeLink(e.target.value)}
                placeholder="رابط اختياري (مثلاً: /lectures أو /seerah)"
                className="h-9 rounded-xl bg-background border-border text-xs"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={isSavingNotice}
                  onClick={() => handleSaveAnnouncement(!isNoticeActive)}
                  className={cn(
                    'px-3.5 py-2 rounded-full text-xs font-black transition-all border',
                    isNoticeActive
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                      : 'bg-muted text-muted-foreground border-border hover:text-foreground'
                  )}
                >
                  {isNoticeActive ? 'نشط الآن ✓' : 'متوقف'}
                </button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isSavingNotice}
                  onClick={() => handleSaveAnnouncement()}
                  className="rounded-full px-5 bento-lime-pill border-0 font-black gap-1.5"
                >
                  {isSavingNotice ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>حفظ</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Pending User Reports Queue */}
          <div className="bento-card p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-rose-500/12 border border-rose-500/25 flex items-center justify-center text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-black text-foreground">اقتراحات المهلكات</h3>
                  <p className="text-xs text-muted-foreground">مساهمات الزوار قيد المراجعة</p>
                </div>
              </div>
              <Link href="/admin/sins" className="text-xs font-bold text-primary hover:underline">
                الإدارة
              </Link>
            </div>

            <div className="space-y-2.5 max-h-[240px] overflow-y-auto custom-scrollbar">
              {!sinReports?.length ? (
                <div className="text-center py-10 text-xs text-muted-foreground border border-dashed border-border rounded-2xl">
                  لا توجد اقتراحات معلقة حالياً.
                </div>
              ) : (
                sinReports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3 rounded-2xl bg-muted/40 border border-border flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-foreground truncate">
                        {rep.title} {rep.category ? `(${rep.category})` : ''}
                      </p>
                      {rep.concept && (
                        <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                          {rep.concept}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSinReport(rep.id)}
                      className="text-muted-foreground hover:text-destructive p-1 rounded-lg shrink-0"
                      title="حذف / إنهاء المراجعة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Admin Tasks To-Do */}
          <div className="bento-card p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-primary/12 border border-primary/25 flex items-center justify-center text-primary">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-black text-foreground">مهام الإدارة اليومية</h3>
                  <p className="text-xs text-muted-foreground">
                    منجز {completedTasksCount} من {tasks.length}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTask()}
                  placeholder="إضافة مهمة جديدة..."
                  className="h-9 rounded-xl bg-background border-border text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={addTask}
                  className="rounded-xl px-3.5 h-9 text-xs font-black"
                >
                  إضافة
                </Button>
              </div>

              <div className="max-h-[190px] overflow-y-auto custom-scrollbar space-y-2">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 bg-muted/35 border border-border p-2.5 rounded-xl text-xs"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() => toggleTask(task.id)}
                        className="w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
                      />
                      <span
                        className={cn(
                          'font-bold truncate',
                          task.done ? 'line-through text-muted-foreground' : 'text-foreground'
                        )}
                      >
                        {task.text}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      className="text-muted-foreground hover:text-destructive p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 3: FULL ORGANIZED ADMIN DIRECTORY ─── */}
      {activeTab === 'directory' && (
        <div className="space-y-5">
          <div className="bento-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
                placeholder="ابحث عن أي قسم في الإدارة (مثال: مهلكات، مستخدمون، يوتيوب)..."
                className="h-10 pr-10 rounded-2xl bg-background border-border text-sm"
              />
            </div>
            <span className="text-xs font-bold text-muted-foreground">
              ٢٣ قسم إدارة منظم حسب التخصص
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredDirectory.map((group) => (
              <div key={group.title} className="bento-card p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-border/70 pb-3">
                  <div>
                    <h3 className="text-base font-black text-foreground">{group.title}</h3>
                    <p className="text-xs text-muted-foreground">{group.subtitle}</p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-muted text-xs font-bold">
                    {group.items.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          'p-3.5 rounded-2xl border transition-all flex items-start justify-between gap-2 group hover:border-primary/40',
                          group.pastelClass
                        )}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-xl bg-background/85 border border-border flex items-center justify-center text-foreground shrink-0">
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-foreground truncate">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                              {item.desc}
                            </p>
                          </div>
                        </div>
                        <ArrowUpLeft className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground shrink-0 mt-1" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── TAB 4: SYSTEM, BACKUP & SEO TOOLS ─── */}
      {activeTab === 'system' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* JSON Backup Card */}
          <div className="bento-card p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-blue-500/12 border border-blue-500/25 flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <Activity className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-lg font-black text-foreground">
                    تصدير نسخة احتياطية (JSON)
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    تشمل الإحصائيات العامة، الإعلانات، أبرز وأحدث المحاضرات، والمهام
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-muted/40 border border-border space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">حالة قاعدة البيانات:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    متصلة وتعمل بكفاءة ✓
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">آخر تصدير محلي:</span>
                  <span className="font-mono font-bold text-foreground">{lastExportTime}</span>
                </div>
              </div>
            </div>

            <Button
              type="button"
              onClick={handleExportSnapshot}
              disabled={isExporting}
              className="w-full h-11 rounded-full bento-lime-pill border-0 font-black text-sm gap-2"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>تنزيل لقطة البيانات الآن</span>
            </Button>
          </div>

          {/* SEO & Indexing Health Card */}
          <div className="bento-card p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <Globe className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-lg font-black text-foreground">
                    أدوات الفهرسة ومحركات البحث (SEO)
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    فحص خريطة الموقع وملف الروبوتات السريع
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                <Link
                  href="/sitemap.xml"
                  target="_blank"
                  className="p-3.5 rounded-2xl bg-muted/40 hover:bg-muted/70 border border-border flex items-center justify-between text-xs font-black text-foreground"
                >
                  <span>فحص sitemap.xml</span>
                  <ExternalLink className="w-4 h-4 text-primary" />
                </Link>
                <Link
                  href="/robots.txt"
                  target="_blank"
                  className="p-3.5 rounded-2xl bg-muted/40 hover:bg-muted/70 border border-border flex items-center justify-between text-xs font-black text-foreground"
                >
                  <span>فحص robots.txt</span>
                  <ExternalLink className="w-4 h-4 text-primary" />
                </Link>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                localStorage.removeItem('waqfah_admin_tasks');
                toast({ title: 'تم تنظيف مهام المتصفح المحلية' });
              }}
              className="w-full h-11 rounded-full font-bold text-xs gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>تصفير مهام الإدارة المحلية</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
