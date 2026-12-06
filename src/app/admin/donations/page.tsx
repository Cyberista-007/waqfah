'use client';

import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import type { Donation, DonationSettings } from '@/lib/types';
import { useCollection, useDoc, useFirestore } from '@/firebase';
import { doc, setDoc, runTransaction, increment, collection, Timestamp } from 'firebase/firestore';
import {
  Loader2, Heart, Edit, Trash2, PlusCircle, Settings, List, Bot,
  Search, Download, RefreshCw, Users, TrendingUp, Target, Wallet,
  CheckCircle2, AlertTriangle, Copy, X, Sparkles, BookOpen, Code2, HandHeart
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { DonationForm } from '@/components/admin/donation-form';
import { DeleteConfirmationDialog } from '@/components/admin/delete-dialog';
import { deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { format } from 'date-fns';
import { useAdminAuth } from '@/hooks/use-admin-auth';
import { cn } from '@/lib/utils';

type DonationSettingsExtended = DonationSettings & {
  distribution?: {
    books?: number;
    dev?: number;
    orphans?: number;
  };
};

function formatEGP(value: number): string {
  return new Intl.NumberFormat('ar-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function getDonationDate(donatedAt: unknown): Date | null {
  if (!donatedAt) return null;
  if (typeof (donatedAt as { toDate?: () => Date }).toDate === 'function') {
    return (donatedAt as { toDate: () => Date }).toDate();
  }
  const d = new Date(donatedAt as string | number | Date);
  return Number.isNaN(d.getTime()) ? null : d;
}

// ─── Settings & Waqf Distribution Tab ───────────────────────
function SettingsTab({
  donations,
}: {
  donations: Donation[] | null | undefined;
}) {
  const { toast } = useToast();
  const firestore = useFirestore();
  const { data: currentSettings, isLoading } = useDoc<DonationSettingsExtended>('settings/donations');

  const [monthlyGoal, setMonthlyGoal] = useState(0);
  const [currentAmount, setCurrentAmount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [distBooks, setDistBooks] = useState(40);
  const [distDev, setDistDev] = useState(35);
  const [distOrphans, setDistOrphans] = useState(25);

  const totalDist = distBooks + distDev + distOrphans;

  useEffect(() => {
    if (currentSettings) {
      setMonthlyGoal(currentSettings.monthlyGoal || 0);
      setCurrentAmount(currentSettings.currentAmount || 0);
      if (currentSettings.distribution) {
        setDistBooks(currentSettings.distribution.books ?? 40);
        setDistDev(currentSettings.distribution.dev ?? 35);
        setDistOrphans(currentSettings.distribution.orphans ?? 25);
        return;
      }
    }
    const saved = localStorage.getItem('waqfah_donations_dist');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setDistBooks(parsed.books ?? 40);
        setDistDev(parsed.dev ?? 35);
        setDistOrphans(parsed.orphans ?? 25);
      } catch {
        // ignore invalid localStorage
      }
    }
  }, [currentSettings]);

  const sumFromLedger = useMemo(
    () => (donations || []).reduce((acc, d) => acc + (Number(d.amount) || 0), 0),
    [donations]
  );

  const handleSyncFromLedger = () => {
    setCurrentAmount(sumFromLedger);
    toast({ title: `تم احتساب المجموع من السجل: ${formatEGP(sumFromLedger)}` });
  };

  const handleSubmit = async () => {
    if (!firestore) {
      toast({ variant: 'destructive', title: 'خطأ في الاتصال بقاعدة البيانات.' });
      return;
    }
    if (totalDist !== 100) {
      toast({ variant: 'destructive', title: 'يجب أن يكون مجموع نسب التوزيع 100% تماماً.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const settingsRef = doc(firestore, 'settings', 'donations');
      const distribution = { books: distBooks, dev: distDev, orphans: distOrphans };
      await setDoc(
        settingsRef,
        {
          monthlyGoal: Number(monthlyGoal),
          currentAmount: Number(currentAmount),
          distribution,
        },
        { merge: true }
      );
      localStorage.setItem('waqfah_donations_dist', JSON.stringify(distribution));
      toast({ title: 'تم حفظ إعدادات التبرع ونسب التوزيع بنجاح!' });
    } catch (error) {
      console.error('Error saving donation settings:', error);
      toast({ variant: 'destructive', title: 'فشل حفظ الإعدادات.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Column 1: Goal & Amount */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-5">
        {isLoading ? (
          <div className="flex justify-center p-10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <Target className="h-5 w-5 text-primary" />
                  <span>مستهدفات التمويل الوقفي</span>
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  حدّد الهدف الشهري وتابع الرصيد التراكمي الظاهر للزوار.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="monthly-goal" className="text-xs font-bold text-foreground">
                الهدف الشهري (بالجنيه المصري)
              </Label>
              <Input
                id="monthly-goal"
                type="number"
                min={0}
                value={monthlyGoal}
                onChange={(e) => setMonthlyGoal(Number(e.target.value))}
                className="bg-background border-border font-mono"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[3000, 5000, 10000, 25000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMonthlyGoal(preset)}
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[11px] font-mono border transition-colors',
                      monthlyGoal === preset
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground'
                    )}
                  >
                    {formatEGP(preset)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="current-amount" className="text-xs font-bold text-foreground">
                  المبلغ الذي تم جمعه (بالجنيه المصري)
                </Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleSyncFromLedger}
                  className="h-7 px-2 text-[11px] text-primary hover:text-primary gap-1"
                >
                  <RefreshCw className="h-3 w-3" />
                  مزامنة من السجل ({formatEGP(sumFromLedger)})
                </Button>
              </div>
              <Input
                id="current-amount"
                type="number"
                min={0}
                value={currentAmount}
                onChange={(e) => setCurrentAmount(Number(e.target.value))}
                className="bg-background border-border font-mono"
              />
            </div>

            <Button
              onClick={handleSubmit}
              disabled={isSubmitting || totalDist !== 100}
              className="w-full font-bold h-11"
            >
              {isSubmitting && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              حفظ الإعدادات والتوزيع
            </Button>
          </>
        )}
      </div>

      {/* Column 2: Category Distribution */}
      <div className="rounded-2xl border border-border bg-muted/30 p-6 space-y-5">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <span>توزيع مصارف الوقف والتبرعات</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-1">
              حدّد نسب توزيع التبرعات الواردة على مصارف الوقف المختلفة بشفافية.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-[11px]"
            onClick={() => {
              setDistBooks(40);
              setDistDev(35);
              setDistOrphans(25);
            }}
          >
            استعادة الافتراضي
          </Button>
        </div>

        {/* Visual Stacked Bar */}
        <div className="space-y-1.5">
          <div className="h-3 w-full rounded-full overflow-hidden bg-muted flex">
            <div
              className="bg-primary transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, distBooks))}%` }}
              title={`كتب ومصاحف: ${distBooks}%`}
            />
            <div
              className="bg-blue-500 transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, distDev))}%` }}
              title={`تطوير المنصة: ${distDev}%`}
            />
            <div
              className="bg-emerald-500 transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, distOrphans))}%` }}
              title={`كفالة الأيتام: ${distOrphans}%`}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs font-bold">
              <Label htmlFor="dist-books" className="text-foreground flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-primary" />
                كتب ومصاحف ورقية لطلبة العلم
              </Label>
              <span className="font-mono text-primary">
                {distBooks}% {currentAmount > 0 && `(${formatEGP((currentAmount * distBooks) / 100)})`}
              </span>
            </div>
            <Input
              id="dist-books"
              type="number"
              min={0}
              max={100}
              value={distBooks}
              onChange={(e) => setDistBooks(Number(e.target.value))}
              className="bg-background border-border font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs font-bold">
              <Label htmlFor="dist-dev" className="text-foreground flex items-center gap-1.5">
                <Code2 className="h-3.5 w-3.5 text-blue-500" />
                بث وتطوير وصيانة منصة وقفة
              </Label>
              <span className="font-mono text-blue-500">
                {distDev}% {currentAmount > 0 && `(${formatEGP((currentAmount * distDev) / 100)})`}
              </span>
            </div>
            <Input
              id="dist-dev"
              type="number"
              min={0}
              max={100}
              value={distDev}
              onChange={(e) => setDistDev(Number(e.target.value))}
              className="bg-background border-border font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs font-bold">
              <Label htmlFor="dist-orphans" className="text-foreground flex items-center gap-1.5">
                <HandHeart className="h-3.5 w-3.5 text-emerald-500" />
                كفالة الأيتام والطلبة المحتاجين
              </Label>
              <span className="font-mono text-emerald-500">
                {distOrphans}% {currentAmount > 0 && `(${formatEGP((currentAmount * distOrphans) / 100)})`}
              </span>
            </div>
            <Input
              id="dist-orphans"
              type="number"
              min={0}
              max={100}
              value={distOrphans}
              onChange={(e) => setDistOrphans(Number(e.target.value))}
              className="bg-background border-border font-mono"
            />
          </div>
        </div>

        <div
          className={cn(
            'p-3 rounded-xl text-center text-xs font-bold flex items-center justify-center gap-2 border',
            totalDist === 100
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
              : 'bg-destructive/10 text-destructive border-destructive/30'
          )}
        >
          {totalDist === 100 ? (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>المجموع: 100% (جاهز للحفظ)</span>
            </>
          ) : (
            <>
              <AlertTriangle className="h-4 w-4" />
              <span>يجب أن يكون مجموع النسب 100% (المجموع الحالي: {totalDist}%)</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Donations Ledger Tab ───────────────────────────────────
function DonationsListTab({
  donations,
  isLoading,
}: {
  donations: Donation[] | null | undefined;
  isLoading: boolean;
}) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<Donation | null>(null);
  const [itemToDelete, setItemToDelete] = useState<Donation | null>(null);
  const [thankYouDonor, setThankYouDonor] = useState<Donation | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'named' | 'anon'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'highest'>('newest');

  const firestore = useFirestore();
  const { toast } = useToast();
  const { isAdmin } = useAdminAuth();
  const [isCreatingFake, setIsCreatingFake] = useState(false);

  const filteredDonations = useMemo(() => {
    const list = [...(donations || [])];
    const q = searchTerm.trim().toLowerCase();

    const filtered = list.filter((d) => {
      if (visibilityFilter === 'named' && d.isAnonymous) return false;
      if (visibilityFilter === 'anon' && !d.isAnonymous) return false;
      if (q && !(d.donorName || '').toLowerCase().includes(q)) return false;
      return true;
    });

    if (sortBy === 'highest') {
      filtered.sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0));
    }
    return filtered;
  }, [donations, searchTerm, visibilityFilter, sortBy]);

  const handleNew = () => {
    setItemToEdit(null);
    setIsFormOpen(true);
  };

  const handleEdit = (item: Donation) => {
    setItemToEdit(item);
    setIsFormOpen(true);
  };

  const handleFormClose = () => {
    setIsFormOpen(false);
    setItemToEdit(null);
  };

  const handleDelete = async () => {
    if (!itemToDelete || !firestore) return;
    deleteDocumentNonBlocking(doc(firestore, 'donations', itemToDelete.id));
    toast({ title: 'تم حذف التبرع بنجاح.' });
    setItemToDelete(null);
  };

  const handleCreateFakeDonation = async () => {
    if (!firestore) return;
    setIsCreatingFake(true);

    const fakeDonation = {
      donorName: 'متبرع تجريبي',
      amount: Math.floor(Math.random() * (500 - 50 + 1) + 50),
      isAnonymous: Math.random() < 0.3,
      donatedAt: Timestamp.now(),
      userId: null,
    };

    try {
      const donationRef = doc(collection(firestore, 'donations'));
      const settingsRef = doc(firestore, 'settings', 'donations');

      await runTransaction(firestore, async (transaction) => {
        transaction.set(donationRef, fakeDonation);
        transaction.set(settingsRef, { currentAmount: increment(fakeDonation.amount) }, { merge: true });
      });

      toast({ title: 'تم إنشاء تبرع تجريبي بنجاح' });
    } catch (error) {
      console.error('Error creating fake donation:', error);
      toast({ variant: 'destructive', title: 'فشل إنشاء التبرع التجريبي' });
    } finally {
      setIsCreatingFake(false);
    }
  };

  const handleExportCsv = () => {
    if (!filteredDonations.length) {
      toast({ variant: 'destructive', title: 'لا توجد بيانات للتصدير' });
      return;
    }
    const header = ['الاسم', 'المبلغ (ج.م)', 'التاريخ', 'مجهول'];
    const rows = filteredDonations.map((d) => {
      const dt = getDonationDate(d.donatedAt);
      return [
        `"${(d.donorName || '').replace(/"/g, '""')}"`,
        d.amount || 0,
        dt ? format(dt, 'yyyy/MM/dd') : '-',
        d.isAnonymous ? 'نعم' : 'لا',
      ].join(',');
    });
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'waqfah-donations.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'تم تصدير سجل التبرعات CSV' });
  };

  if (isFormOpen) {
    return <DonationForm item={itemToEdit} onFormClose={handleFormClose} />;
  }

  return (
    <div className="space-y-4">
      {/* Toolbar: Search, Filters, Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث باسم المتبرع..."
              className="pr-9 bg-background"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'named', label: 'ظاهر' },
                { id: 'anon', label: 'مجهول' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setVisibilityFilter(f.id)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
                  visibilityFilter === f.id
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSortBy((s) => (s === 'newest' ? 'highest' : 'newest'))}
            className="text-xs"
          >
            الترتيب: {sortBy === 'newest' ? 'الأحدث' : 'الأعلى مبلغاً'}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleExportCsv} className="gap-1.5">
            <Download className="h-3.5 w-3.5" />
            تصدير CSV
          </Button>
          {isAdmin && (
            <Button onClick={handleCreateFakeDonation} disabled={isCreatingFake} variant="secondary" size="sm">
              {isCreatingFake ? <Loader2 className="me-1.5 h-3.5 w-3.5 animate-spin" /> : <Bot className="me-1.5 h-3.5 w-3.5" />}
              تبرع تجريبي
            </Button>
          )}
          <Button onClick={handleNew} size="sm">
            <PlusCircle className="me-1.5 h-4 w-4" /> إضافة تبرع جديد
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border overflow-hidden bg-card">
        <Table dir="rtl">
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="text-right font-bold">اسم المتبرع</TableHead>
              <TableHead className="text-right font-bold">المبلغ</TableHead>
              <TableHead className="text-right font-bold">التاريخ</TableHead>
              <TableHead className="text-right font-bold">الظهور</TableHead>
              <TableHead className="text-right font-bold">إجراءات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10">
                  <Loader2 className="animate-spin mx-auto h-6 w-6 text-primary" />
                </TableCell>
              </TableRow>
            ) : filteredDonations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10 text-muted-foreground text-sm">
                  لا توجد تبرعات مطابقة حالياً.
                </TableCell>
              </TableRow>
            ) : (
              filteredDonations.map((d) => {
                const dt = getDonationDate(d.donatedAt);
                return (
                  <TableRow key={d.id}>
                    <TableCell className="text-right font-medium text-foreground">{d.donorName}</TableCell>
                    <TableCell className="text-right font-bold font-mono text-emerald-600 dark:text-emerald-400">
                      {d.amount ? formatEGP(d.amount) : 'N/A'}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground text-xs font-mono">
                      {dt ? format(dt, 'yyyy/MM/dd') : '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={d.isAnonymous ? 'secondary' : 'outline'} className="text-[11px]">
                        {d.isAnonymous ? 'مجهول' : 'ظاهر'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1.5 justify-start">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setThankYouDonor(d)}
                          className="text-xs text-primary font-bold bg-primary/10 border-primary/25 hover:bg-primary/20"
                        >
                          <Sparkles className="me-1 h-3 w-3" />
                          شكر
                        </Button>
                        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleEdit(d)}>
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="destructive" size="icon" className="h-8 w-8" onClick={() => setItemToDelete(d)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <DeleteConfirmationDialog
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleDelete}
        title="حذف التبرع"
        description="هل أنت متأكد من رغبتك في حذف هذا التبرع؟"
      />

      {/* Theme-safe Thank-You Card Modal */}
      {thankYouDonor && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <Card className="max-w-md w-full bg-popover text-popover-foreground border-border p-6 space-y-5 text-center relative shadow-2xl rounded-3xl">
            <button
              type="button"
              onClick={() => setThankYouDonor(null)}
              className="absolute top-4 left-4 text-muted-foreground hover:text-foreground p-1 rounded-lg"
              aria-label="إغلاق"
            >
              <X className="h-4 w-4" />
            </button>
            <CardHeader className="p-0">
              <CardTitle className="text-xl font-bold font-headline">بطاقة شكر المتبرع الجاهزة</CardTitle>
              <CardDescription>يمكنك نسخ النص الجاهز لمشاركته مع الداعم الكريم.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 space-y-4">
              <div className="bg-primary/5 border border-primary/20 p-5 rounded-2xl space-y-3 text-right">
                <p className="text-xs text-muted-foreground font-bold text-center">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ</p>
                <p className="text-sm text-foreground leading-relaxed">
                  تتقدم <strong>منصة وقفة التعليمية</strong> بخالص الشكر والامتنان للمحسن الكريم:
                  <span className="text-primary font-black block my-1.5 text-center text-lg">{thankYouDonor.donorName}</span>
                  على مساهمته الوقفية الكريمة بقيمة{' '}
                  <span className="text-emerald-600 dark:text-emerald-400 font-black">
                    {formatEGP(thankYouDonor.amount || 0)}
                  </span>{' '}
                  في دعم طباعة ونشر كتب ورقية وبث مواد علمية شرعية.
                </p>
                <p className="text-[11px] text-muted-foreground text-center font-semibold">«مَا نَقَصَتْ صَدَقَةٌ مِنْ مَالٍ»</p>
              </div>

              <Button
                onClick={() => {
                  const text = `تتقدم منصة وقفة التعليمية بخالص الشكر والامتنان للمحسن الكريم ${thankYouDonor.donorName} على مساهمته الوقفية بقيمة ${formatEGP(thankYouDonor.amount || 0)} في دعم وبث المواد العلمية الشرعية. «مَا نَقَصَتْ صَدَقَةٌ مِنْ مَالٍ»`;
                  navigator.clipboard.writeText(text);
                  toast({ title: 'تم نسخ نص الشكر بنجاح!' });
                }}
                className="w-full rounded-xl py-5 text-sm font-bold gap-2"
              >
                <Copy className="h-4 w-4" />
                نسخ نص الشكر للحافظة
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

// ─── Main Admin Donations Page ──────────────────────────────
export default function AdminDonationsPage() {
  const { data: currentSettings } = useDoc<DonationSettingsExtended>('settings/donations');
  const { data: donations, isLoading: donationsLoading } = useCollection<Donation>('donations', {
    orderBy: ['donatedAt', 'desc'],
  });

  const goal = currentSettings?.monthlyGoal || 0;
  const current = currentSettings?.currentAmount || 0;
  const percentage = goal > 0 ? Math.min(Math.round((current / goal) * 100), 100) : 0;
  const remaining = Math.max(goal - current, 0);

  const donorCount = donations?.length || 0;
  const ledgerTotal = useMemo(
    () => (donations || []).reduce((acc, d) => acc + (Number(d.amount) || 0), 0),
    [donations]
  );
  const averageDonation = donorCount > 0 ? Math.round(ledgerTotal / donorCount) : 0;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      <Card className="border-border bg-card">
        <CardHeader className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-2xl font-headline flex items-center gap-2.5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500">
                  <Heart className="h-5 w-5 fill-rose-500" />
                </span>
                <span>إدارة التبرعات والأوقاف</span>
              </CardTitle>
              <CardDescription className="mt-1">
                تحكم في إعدادات التبرع، تابع سجل الإسهامات، ونظّم توزيع مصارف الوقف بشفافية.
              </CardDescription>
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
                <span>المبلغ المجمّع</span>
                <Wallet className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="text-lg sm:text-xl font-black font-mono text-foreground">{formatEGP(current)}</p>
            </div>
            <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
                <span>الهدف الشهري</span>
                <Target className="h-4 w-4 text-primary" />
              </div>
              <p className="text-lg sm:text-xl font-black font-mono text-foreground">{formatEGP(goal)}</p>
            </div>
            <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
                <span>عدد الإسهامات</span>
                <Users className="h-4 w-4 text-blue-500" />
              </div>
              <p className="text-lg sm:text-xl font-black font-mono text-foreground">{donorCount}</p>
            </div>
            <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-medium">
                <span>متوسط المساهمة</span>
                <TrendingUp className="h-4 w-4 text-amber-500" />
              </div>
              <p className="text-lg sm:text-xl font-black font-mono text-foreground">{formatEGP(averageDonation)}</p>
            </div>
          </div>

          {/* Monthly Progress Bar */}
          {goal > 0 && (
            <div className="p-4 sm:p-5 rounded-2xl border border-border bg-muted/25 space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2 text-sm">
                <span className="text-muted-foreground font-bold">الهدف الشهري لتمويل المنصة والكتب:</span>
                <span className="font-bold font-mono text-foreground">
                  {formatEGP(current)} من {formatEGP(goal)}
                </span>
              </div>
              <div className="w-full bg-muted h-3 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 h-full rounded-full transition-all duration-700"
                  style={{ width: `${percentage}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-xs text-muted-foreground font-medium">
                <span>نسبة تحقيق الهدف: <strong className="text-foreground font-mono">{percentage}%</strong></span>
                <span>متبقي: <strong className="text-foreground font-mono">{formatEGP(remaining)}</strong></span>
              </div>
            </div>
          )}
        </CardHeader>

        <CardContent>
          <Tabs defaultValue="settings" dir="rtl" className="w-full">
            <TabsList className="grid w-full grid-cols-2 h-11 rounded-xl">
              <TabsTrigger value="settings" className="gap-2 font-bold rounded-lg">
                <Settings className="h-4 w-4" />
                الإعدادات والتوزيع
              </TabsTrigger>
              <TabsTrigger value="donations" className="gap-2 font-bold rounded-lg">
                <List className="h-4 w-4" />
                سجل التبرعات وشرفية الداعمين
                {donorCount > 0 && (
                  <Badge variant="secondary" className="h-5 px-1.5 text-[10px] font-mono">
                    {donorCount}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="settings" className="mt-6">
              <SettingsTab donations={donations} />
            </TabsContent>
            <TabsContent value="donations" className="mt-6">
              <DonationsListTab donations={donations} isLoading={donationsLoading} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
