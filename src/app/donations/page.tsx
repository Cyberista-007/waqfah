'use client';

import { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { doc } from 'firebase/firestore';
import {
  ArrowDown,
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  Crown,
  Download,
  Film,
  Gem,
  Gift,
  Globe,
  HandHeart,
  Heart,
  HelpCircle,
  Landmark,
  Loader2,
  MessageCircle,
  PieChart,
  Quote,
  Server,
  Share2,
  Shield,
  Smartphone,
  Sparkles,
  Star,
  Users,
  Zap,
} from 'lucide-react';

import type { Donation, DonationSettings, UserProfile } from '@/lib/types';
import { useCollection, useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Currency = {
  code: string;
  name: string;
  rate: number;
  symbol: string;
};

const CURRENCIES: Currency[] = [
  { code: 'EGP', name: 'جنيه مصري', rate: 1, symbol: 'ج.م' },
  { code: 'SAR', name: 'ريال سعودي', rate: 3.75 / 47.5, symbol: 'ر.س' },
  { code: 'AED', name: 'درهم إماراتي', rate: 3.67 / 47.5, symbol: 'د.إ' },
  { code: 'KWD', name: 'دينار كويتي', rate: 0.31 / 47.5, symbol: 'د.ك' },
  { code: 'USD', name: 'دولار أمريكي', rate: 1 / 47.5, symbol: '$' },
  { code: 'EUR', name: 'يورو', rate: 0.92 / 47.5, symbol: '€' },
];

function formatMoney(amountInEgp: number, currency: Currency): string {
  const converted = Math.max(1, Math.round(amountInEgp * currency.rate));
  return `${new Intl.NumberFormat('ar-EG').format(converted)} ${currency.symbol}`;
}

function OneClickDonation({ currency }: { currency: Currency }) {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState<number | null>(null);

  const userDocRef = useMemoFirebase(
    () => (user && firestore ? doc(firestore, 'users', user.uid) : null),
    [user, firestore]
  );
  const { data: userProfile, isLoading } = useDoc<UserProfile>(userDocRef);

  const handleOneClickDonate = async (amount: number) => {
    setIsSubmitting(amount);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    toast({
      title: 'شكراً لدعمك المستمر!',
      description: `تم تسجيل مساهمتك بمبلغ ${formatMoney(amount, currency)} بنجاح.`,
    });
    setIsSubmitting(null);
  };

  if (isLoading || !user || !userProfile?.savedCardLast4) return null;

  const cardBrand = userProfile?.savedCardBrand || 'Visa';
  const last4 = userProfile?.savedCardLast4 || '4242';
  const amounts = [100, 250, 500];

  return (
    <div className="bento-card p-5 space-y-3 border-primary/25">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bento-pastel-sky border flex items-center justify-center">
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-foreground">تبرع سريع بنقرة واحدة</h3>
            <p className="text-[11px] text-muted-foreground">
              {cardBrand} •••• {last4}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {amounts.map((amount) => (
          <Button
            key={amount}
            size="sm"
            className="flex-1 min-w-[95px] h-10 rounded-full font-bold text-xs cursor-pointer"
            onClick={() => handleOneClickDonate(amount)}
            disabled={!!isSubmitting}
          >
            {isSubmitting === amount ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              formatMoney(amount, currency)
            )}
          </Button>
        ))}
      </div>
    </div>
  );
}

type InfoTab = 'transparency' | 'tiers' | 'non_monetary' | 'supporters' | 'faq';
type PaymentMethod = 'card' | 'wallet' | 'bank';

export default function DonationsPage() {
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(CURRENCIES[0]);
  const { data: settings } = useDoc<DonationSettings>('settings/donations');
  const { data: recentDonations } = useCollection<Donation>('donations', {
    where: ['isAnonymous', '==', false],
    orderBy: ['donatedAt', 'desc'],
    limit: 30,
  });
  const { toast } = useToast();
  const { t, isRtl } = useTranslation();

  const [activeInfoTab, setActiveInfoTab] = useState<InfoTab>('transparency');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Contribution state
  const [frequency, setFrequency] = useState<'once' | 'monthly'>('once');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [impactAmountEgp, setImpactAmountEgp] = useState(250);
  const [checkoutAmount, setCheckoutAmount] = useState('250');
  const [donorName, setDonorName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [dedication, setDedication] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [isProcessingCheckout, setIsProcessingCheckout] = useState(false);
  const [isCheckoutDone, setIsCheckoutDone] = useState(false);
  const [receiptCode, setReceiptCode] = useState('');

  useEffect(() => {
    const localeCurrencyMap: Record<string, string> = {
      'ar-EG': 'EGP',
      'ar-SA': 'SAR',
      'ar-AE': 'AED',
      'ar-KW': 'KWD',
      'en-GB': 'EUR',
      'de-DE': 'EUR',
      'fr-FR': 'EUR',
    };
    const currencyCode = localeCurrencyMap[navigator.language];
    if (currencyCode) {
      const found = CURRENCIES.find((c) => c.code === currencyCode);
      if (found) setSelectedCurrency(found);
    }
  }, []);

  const monthlyGoalEgp =
    settings?.monthlyGoal && settings.monthlyGoal > 0 ? settings.monthlyGoal : 8000;
  const currentAmountEgp = settings?.currentAmount ?? 3200;
  const progress = Math.min((currentAmountEgp / monthlyGoalEgp) * 100, 100);
  const remainingEgp = Math.max(monthlyGoalEgp - currentAmountEgp, 0);

  const impacts = useMemo(
    () => ({
      students: Math.max(1, Math.floor(impactAmountEgp / 5)),
      minutesEdited: Math.max(1, Math.floor(impactAmountEgp / 15)),
      pagesTranslated: Math.max(1, Math.floor(impactAmountEgp / 50)),
      serverHours: Math.max(1, Math.floor(impactAmountEgp / 10)),
    }),
    [impactAmountEgp]
  );

  const handleSelectPreset = (amountInEgp: number) => {
    setImpactAmountEgp(amountInEgp);
    setCheckoutAmount(String(Math.max(1, Math.round(amountInEgp * selectedCurrency.rate))));
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAnonymous && !donorName.trim()) return;
    if (paymentMethod === 'card' && !cardNumber.trim()) return;

    setIsProcessingCheckout(true);
    await new Promise((resolve) => setTimeout(resolve, 1100));
    setIsProcessingCheckout(false);
    setReceiptCode(`WQF-${Math.floor(100000 + Math.random() * 900000)}`);
    setIsCheckoutDone(true);
    toast({
      title: 'جزاكم الله خيراً على مساهمتكم!',
      description: 'تم إصدار إيصال المساهمة بنجاح.',
    });
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `تم نسخ ${label}` });
    } catch {
      toast({ title: 'تعذر النسخ', variant: 'destructive' });
    }
  };

  const handleSharePlatform = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://waqfah.app';
    const shareData = {
      title: 'منصة وقفة العلمية',
      text: 'منصة وقفة — وقف علمي رقمي مجاني للقرآن والحديث والمحاضرات الشرعية بلا إعلانات.',
      url: shareUrl,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {}
    }
    handleCopyText(shareUrl, 'رابط المنصة');
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const tiers = [
    { name: 'داعم برونزي', icon: Star, pastel: 'bento-pastel-amber', amount: 500 },
    { name: 'داعم فضي', icon: Star, pastel: 'bento-pastel-sky', amount: 2500 },
    { name: 'داعم ذهبي', icon: Shield, pastel: 'bento-pastel-amber', amount: 5000 },
    { name: 'داعم بلاتيني', icon: Gem, pastel: 'bento-pastel-mint', amount: 10000 },
    { name: 'داعم ماسي', icon: Crown, pastel: 'bento-pastel-lavender', amount: 25000 },
    { name: 'محسن معطاء', icon: HandHeart, pastel: 'bento-pastel-peach', amount: 50000, highlight: true },
  ];

  const budgetBreakdown = [
    {
      icon: Server,
      title: 'استدامة الخوادم والبث',
      pct: 45,
      pastel: 'bento-pastel-sky',
      description: 'تغطية الخوادم السحابية، قواعد البيانات، وسرعة تشغيل الصوتيات والفيديو بلا إعلانات.',
    },
    {
      icon: Film,
      title: 'إنتاج وتنقية الدروس',
      pct: 30,
      pastel: 'bento-pastel-mint',
      description: 'تنقية الصوتيات، المونتاج، وفهرسة السلاسل العلمية وتجهيزها لطلبة العلم.',
    },
    {
      icon: BookOpen,
      title: 'التفريغ النصي والتطوير',
      pct: 25,
      pastel: 'bento-pastel-lavender',
      description: 'تفريغ المحاضرات، تدقيق نصوص الحديث والمصحف، وتطوير ميزات المنصة.',
    },
  ];

  const faqs = [
    {
      q: 'أين تذهب المساهمات بالتحديد؟',
      a: '١٠٠٪ من المساهمات تُخصّص لتشغيل الخوادم، السعات التخزينية، معالجة الصوتيات وتفريغ الدروس، وتطوير أدوات المنصة، ولا تُصرف كرواتب شخصية أو أرباح.',
    },
    {
      q: 'هل ستظل منصة وقفة خالية من الإعلانات؟',
      a: 'نعم، هذا ميثاق أساسي للمنصة: تقديم العلم الشرعي والقرآن والسنة في بيئة نقية خالية تماماً من أي إعلانات مزعجة أو مشتتات.',
    },
    {
      q: 'هل يمكنني جعل المساهمة صدقة جارية عن والدٍ أو قريب؟',
      a: 'بكل تأكيد؛ يمكنك كتابة اسم من تهدي له الثواب في خانة "النية وإهداء الثواب" داخل بوابة المساهمة ليظهر في الإيصال التوثيقي الخاص بك.',
    },
    {
      q: 'كيف أدعم المنصة إذا لم أستطع المساهمة مادياً؟',
      a: 'نشر المنصة والدلالة على الخير من أعظم الدعم؛ كما يمكنك المساهمة بالوقت أو الخبرة التقنية واللغوية عبر صفحة التواصل، ولا تنسنا من صالح دعائك.',
    },
  ];

  const infoTabs: { id: InfoTab; label: string; icon: React.ElementType }[] = [
    { id: 'transparency', label: 'توزيع الوقف والشفافية', icon: PieChart },
    { id: 'tiers', label: 'درجات الإحسان', icon: Crown },
    { id: 'non_monetary', label: 'دعم بلا مال', icon: Share2 },
    { id: 'supporters', label: 'سجل الداعمين', icon: Heart },
    { id: 'faq', label: 'الأسئلة الشائعة', icon: HelpCircle },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground pb-24" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="container mx-auto max-w-7xl px-3 sm:px-6 pt-5 md:pt-7 space-y-6">
        {/* ─── 1. HERO BENTO SPLIT: Spotlight Endowment Card (8) + Monthly Progress Card (4) ─── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8 bento-spotlight p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="relative z-10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/15 border border-white/15 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t('وقف علمي رقمي • بلا إعلانات', 'Ad-Free Knowledge Endowment')}</span>
                </div>

                <Select
                  value={selectedCurrency.code}
                  onValueChange={(code) => {
                    const next = CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
                    setSelectedCurrency(next);
                    setCheckoutAmount(String(Math.max(1, Math.round(impactAmountEgp * next.rate))));
                  }}
                >
                  <SelectTrigger className="w-40 h-9 rounded-full bg-white/15 border-white/20 text-xs font-bold text-current">
                    <SelectValue placeholder={t('العملة', 'Currency')} />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.name} ({c.symbol})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2.5">
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-black font-headline tracking-tight leading-tight">
                  {t('كن شريكاً في أجر نشر العلم', 'Be a Partner in Spreading Knowledge')}
                </h1>
                <p className="text-sm sm:text-base opacity-90 max-w-2xl leading-relaxed">
                  {t(
                    '«وقفة» مشروع وقفي خالص لخدمة القرآن والسنة والعلم الشرعي بلا إعلانات. مساهمتك تضمن استمرار الخوادم وإنتاج الدروس وتفريغها صدقةً جاريةً باقية.',
                    'Waqfah is an ad-free Islamic knowledge endowment. Your support keeps servers running and lessons accessible as Sadaqah Jariyah.'
                  )}
                </p>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="button"
                onClick={() => scrollToSection('contribute')}
                className="h-11 px-6 rounded-full bento-lime-pill font-black text-sm gap-2 hover:opacity-95 border-0 cursor-pointer"
              >
                <span>{t('ساهم الآن', 'Contribute Now')}</span>
                <ArrowDown className="w-4 h-4" />
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setActiveInfoTab('transparency');
                  scrollToSection('info-hub');
                }}
                className="h-11 px-5 rounded-full bg-white/15 hover:bg-white/25 text-current border border-white/20 font-bold text-sm cursor-pointer"
              >
                {t('أين يذهب تبرعك؟', 'Where Funds Go')}
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={handleSharePlatform}
                className="h-11 px-4 rounded-full bg-white/10 hover:bg-white/20 text-current border border-white/15 font-bold text-sm gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>انشر الوقف</span>
              </Button>
            </div>
          </div>

          {/* Monthly Goal Bento Card */}
          <div className="lg:col-span-4 bento-card p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-black text-primary">هدف التشغيل الشهري</span>
                <h2 className="text-lg font-black text-foreground mt-0.5">استدامة الوقف التقني</h2>
              </div>
              <span className="bento-lime-pill px-3 py-1 rounded-full text-xs font-black tabular-nums">
                {Math.round(progress)}%
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between text-xs font-bold text-muted-foreground">
                <span>جُمع: {formatMoney(currentAmountEgp, selectedCurrency)}</span>
                <span>الهدف: {formatMoney(monthlyGoalEgp, selectedCurrency)}</span>
              </div>
              <div className="w-full h-3 bg-muted rounded-full overflow-hidden border border-border/60 p-0.5">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.9, ease: 'easeOut' }}
                  className="h-full bg-primary rounded-full"
                />
              </div>
              <p className="text-xs font-semibold text-muted-foreground">
                {remainingEgp > 0
                  ? `المتبقي هذا الشهر: ${formatMoney(remainingEgp, selectedCurrency)}`
                  : 'اكتمل هدف الشهر بحمد الله، وأي زيادة تُوجّه للتطوير.'}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bento-pastel-mint border flex items-center gap-2.5">
              <Shield className="w-4 h-4 shrink-0" />
              <p className="text-[11px] font-bold leading-relaxed">
                ١٠٠٪ من الدعم يُصرف على الخوادم ونشر العلم دون أي رواتب شخصية.
              </p>
            </div>
          </div>
        </section>

        {/* ─── 2. CONTRIBUTION PORTAL (7) + INTERACTIVE IMPACT CALCULATOR (5) ─── */}
        <section id="contribute" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-5">
            <OneClickDonation currency={selectedCurrency} />

            <div className="bento-card p-5 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bento-pastel-sky border flex items-center justify-center shrink-0">
                    <HandHeart className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-black text-foreground">
                      بوابة المساهمة المباشرة
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      سجّل مساهمتك أو نيتك الوقفية مع إيصال فوري قابل للطباعة
                    </p>
                  </div>
                </div>

                {/* Once vs Monthly Switch */}
                <div className="flex items-center bg-muted/60 p-1 rounded-full border border-border">
                  <button
                    type="button"
                    onClick={() => setFrequency('once')}
                    className={cn(
                      'px-3.5 py-1.5 rounded-full text-xs font-bold transition-all',
                      frequency === 'once'
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    مرة واحدة
                  </button>
                  <button
                    type="button"
                    onClick={() => setFrequency('monthly')}
                    className={cn(
                      'px-3.5 py-1.5 rounded-full text-xs font-bold transition-all',
                      frequency === 'monthly'
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    وقف شهري
                  </button>
                </div>
              </div>

              <AnimatePresence mode="wait">
                {!isCheckoutDone ? (
                  <motion.form
                    key="checkout-form"
                    onSubmit={handleCheckoutSubmit}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="space-y-4"
                  >
                    {/* Payment Method Tabs */}
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'card' as const, label: 'بطاقة بنكية', icon: CreditCard },
                        { id: 'wallet' as const, label: 'محفظة / انستاباي', icon: Smartphone },
                        { id: 'bank' as const, label: 'تحويل بنكي', icon: Landmark },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setPaymentMethod(m.id)}
                          className={cn(
                            'p-3 rounded-2xl border text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-2 transition-all',
                            paymentMethod === m.id
                              ? 'bg-primary/10 border-primary text-primary'
                              : 'bg-background border-border text-muted-foreground hover:text-foreground'
                          )}
                        >
                          <m.icon className="w-4 h-4 shrink-0" />
                          <span>{m.label}</span>
                        </button>
                      ))}
                    </div>

                    {/* Quick Presets */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-muted-foreground block">
                        اختر مبلغاً أو اكتب القيمة ({selectedCurrency.code}):
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {[100, 250, 500, 1000, 2500].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleSelectPreset(preset)}
                            className={cn(
                              'px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer',
                              impactAmountEgp === preset
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'bg-background text-muted-foreground border-border hover:text-foreground'
                            )}
                          >
                            {formatMoney(preset, selectedCurrency)}
                          </button>
                        ))}
                      </div>
                      <Input
                        type="number"
                        min={1}
                        value={checkoutAmount}
                        onChange={(e) => {
                          setCheckoutAmount(e.target.value);
                          const val = parseInt(e.target.value, 10);
                          if (!isNaN(val) && val > 0) {
                            setImpactAmountEgp(Math.round(val / selectedCurrency.rate));
                          }
                        }}
                        className="h-11 bg-background border-border text-right text-base font-black rounded-2xl"
                        required
                      />
                    </div>

                    {/* Donor Name + Anonymous Toggle + Dedication */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-muted-foreground">
                            اسم المساهم:
                          </label>
                          <button
                            type="button"
                            onClick={() => setIsAnonymous((v) => !v)}
                            className={cn(
                              'text-[11px] font-bold px-2.5 py-0.5 rounded-full border transition-colors',
                              isAnonymous
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'bg-muted text-muted-foreground border-border'
                            )}
                          >
                            فاعل خير
                          </button>
                        </div>
                        <Input
                          placeholder={isAnonymous ? 'سيُسجّل كـ فاعل خير' : 'اكتب اسمك الكريم...'}
                          value={isAnonymous ? 'فاعل خير' : donorName}
                          disabled={isAnonymous}
                          onChange={(e) => setDonorName(e.target.value)}
                          className="h-11 bg-background border-border text-right text-sm rounded-2xl"
                          required={!isAnonymous}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-muted-foreground block">
                          النية وإهداء الثواب (اختياري):
                        </label>
                        <Input
                          placeholder="مثلاً: صدقة جارية عن والديّ"
                          value={dedication}
                          onChange={(e) => setDedication(e.target.value)}
                          className="h-11 bg-background border-border text-right text-sm rounded-2xl"
                        />
                      </div>
                    </div>

                    {paymentMethod === 'card' && (
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-muted-foreground block">
                          رقم البطاقة (نموذج تجريبي آمن):
                        </label>
                        <Input
                          placeholder="4242 4242 4242 4242"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          className="h-11 bg-background border-border text-right text-sm rounded-2xl font-mono"
                          required
                        />
                      </div>
                    )}

                    {paymentMethod === 'wallet' && (
                      <div className="p-4 rounded-2xl bg-muted/40 border border-border flex items-center justify-between gap-3">
                        <div className="text-xs space-y-1">
                          <p className="font-black text-foreground">انستاباي / محفظة إلكترونية</p>
                          <p className="text-muted-foreground font-mono">waqfah@instapay</p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleCopyText('waqfah@instapay', 'عنوان الدفع')}
                          className="rounded-full text-xs font-bold gap-1.5"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ</span>
                        </Button>
                      </div>
                    )}

                    {paymentMethod === 'bank' && (
                      <div className="p-4 rounded-2xl bg-muted/40 border border-border flex items-center justify-between gap-3">
                        <div className="text-xs space-y-1">
                          <p className="font-black text-foreground">تحويل بنكي وقفي مباشر</p>
                          <p className="text-muted-foreground">
                            للحصول على بيانات الحساب البنكي الرسمية تواصل معنا مباشرة.
                          </p>
                        </div>
                        <Button asChild variant="outline" size="sm" className="rounded-full text-xs font-bold shrink-0">
                          <Link href="/contact">طلب البيانات</Link>
                        </Button>
                      </div>
                    )}

                    <Button
                      type="submit"
                      disabled={isProcessingCheckout}
                      className="w-full rounded-full h-12 font-black text-sm sm:text-base cursor-pointer"
                    >
                      {isProcessingCheckout ? (
                        <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                      ) : (
                        `إتمام ${frequency === 'monthly' ? 'الوقف الشهري' : 'المساهمة'} (${checkoutAmount} ${selectedCurrency.symbol})`
                      )}
                    </Button>
                  </motion.form>
                ) : (
                  <motion.div
                    key="receipt"
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="p-6 rounded-3xl bg-muted/35 border border-emerald-500/35 text-center space-y-4"
                  >
                    <div className="w-14 h-14 rounded-full bento-pastel-mint border flex items-center justify-center mx-auto">
                      <BadgeCheck className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-foreground">
                        تقبل الله مساهمتكم الكريمة!
                      </h3>
                      <p className="text-xs text-muted-foreground mt-1">
                        رقم المرجع: <span className="font-mono font-bold text-primary">{receiptCode}</span>
                      </p>
                    </div>

                    <div className="bg-card border border-border p-4 rounded-2xl space-y-2 text-xs sm:text-sm max-w-md mx-auto text-right">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">المساهم:</span>
                        <span className="font-bold text-foreground">
                          {isAnonymous ? 'فاعل خير' : donorName}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">المبلغ:</span>
                        <span className="font-black text-primary">
                          {checkoutAmount} {selectedCurrency.symbol} (
                          {frequency === 'monthly' ? 'شهري' : 'مرة واحدة'})
                        </span>
                      </div>
                      {dedication.trim() && (
                        <div className="flex justify-between gap-4 pt-1 border-t border-border/60">
                          <span className="text-muted-foreground shrink-0">النية:</span>
                          <span className="font-bold text-foreground">{dedication}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <Button
                        onClick={() => window.print()}
                        className="flex-1 rounded-full font-bold text-xs gap-1.5"
                      >
                        <Download className="w-4 h-4" />
                        <span>طباعة الإيصال</span>
                      </Button>
                      <Button
                        onClick={() => setIsCheckoutDone(false)}
                        variant="outline"
                        className="flex-1 rounded-full text-xs font-bold"
                      >
                        مساهمة جديدة
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Interactive Impact Calculator */}
          <div className="lg:col-span-5 bento-card p-5 sm:p-7 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bento-pastel-amber border flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-foreground">حاسبة الأثر التفاعلية</h2>
                <p className="text-xs text-muted-foreground">
                  حرّك المؤشر لترى الأثر التقديري لمساهمتك
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-muted/40 border border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-muted-foreground">قيمة المساهمة</span>
                <span className="text-xl font-black text-primary tabular-nums">
                  {formatMoney(impactAmountEgp, selectedCurrency)}
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={5000}
                step={50}
                value={Math.min(5000, Math.max(50, impactAmountEgp))}
                onChange={(e) => handleSelectPreset(parseInt(e.target.value, 10))}
                className="w-full h-2 bg-muted rounded-lg cursor-pointer accent-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'طالب علم مستفيد', value: impacts.students, icon: Users, pastel: 'bento-pastel-sky' },
                { label: 'دقيقة محتوى منقّاة', value: impacts.minutesEdited, icon: Film, pastel: 'bento-pastel-peach' },
                { label: 'صفحة مفرغة/مترجمة', value: impacts.pagesTranslated, icon: Globe, pastel: 'bento-pastel-mint' },
                { label: 'ساعة تشغيل للخوادم', value: impacts.serverHours, icon: Server, pastel: 'bento-pastel-lavender' },
              ].map((item, i) => (
                <div
                  key={i}
                  className="p-4 rounded-2xl bg-background/70 border border-border/80 flex flex-col gap-2"
                >
                  <div className={cn('w-9 h-9 rounded-full border flex items-center justify-center', item.pastel)}>
                    <item.icon className="w-4 h-4" />
                  </div>
                  <div className="text-xl font-black text-foreground tabular-nums leading-none">
                    +{item.value}
                  </div>
                  <div className="text-[11px] text-muted-foreground font-bold">{item.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── 3. ORGANIZED TABS HUB: Transparency | Tiers | Non-Monetary | Supporters | FAQ ─── */}
        <section id="info-hub" className="space-y-5">
          <nav
            className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1"
            aria-label="معلومات الوقف والدعم"
          >
            {infoTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeInfoTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveInfoTab(tab.id)}
                  className={cn(
                    'inline-flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs sm:text-sm font-bold whitespace-nowrap transition-all shrink-0',
                    isActive
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                      : 'bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <AnimatePresence mode="wait">
            {activeInfoTab === 'transparency' && (
              <motion.div
                key="transparency"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 md:grid-cols-3 gap-5"
              >
                {budgetBreakdown.map((item, idx) => (
                  <div key={idx} className="bento-card p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className={cn('w-11 h-11 rounded-2xl border flex items-center justify-center', item.pastel)}>
                          <item.icon className="w-5 h-5" />
                        </div>
                        <span className="text-lg font-black text-primary tabular-nums">{item.pct}%</span>
                      </div>
                      <h3 className="text-lg font-black text-foreground">{item.title}</h3>
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                    <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${item.pct}%` }} />
                    </div>
                  </div>
                ))}
              </motion.div>
            )}

            {activeInfoTab === 'tiers' && (
              <motion.div
                key="tiers"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4"
              >
                {tiers.map((tier, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      handleSelectPreset(tier.amount);
                      scrollToSection('contribute');
                    }}
                    className={cn(
                      'bento-card p-5 text-center flex flex-col items-center justify-between gap-3 cursor-pointer',
                      tier.highlight && 'ring-2 ring-primary/40'
                    )}
                  >
                    <div className={cn('w-12 h-12 rounded-full border flex items-center justify-center', tier.pastel)}>
                      <tier.icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-foreground">{tier.name}</h3>
                      <p className="text-xs font-bold text-primary mt-1 tabular-nums">
                        {formatMoney(tier.amount, selectedCurrency)}+
                      </p>
                    </div>
                  </button>
                ))}
              </motion.div>
            )}

            {activeInfoTab === 'non_monetary' && (
              <motion.div
                key="non_monetary"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 md:grid-cols-3 gap-5"
              >
                <div className="bento-card p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-full bento-pastel-sky border flex items-center justify-center">
                      <Share2 className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-black text-foreground">شارك المنصة مع أحبابك</h3>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      الدال على الخير كفاعله؛ مشاركة رابط المنصة أو سلاسلها العلمية صدقة جارية عظيمة لا تكلفك شيئاً.
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={handleSharePlatform}
                    variant="outline"
                    className="rounded-full text-xs font-bold gap-2 self-start"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>مشاركة رابط وقفة</span>
                  </Button>
                </div>

                <div className="bento-card p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-full bento-pastel-mint border flex items-center justify-center">
                      <MessageCircle className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-black text-foreground">التطوع التقني والعلمي</h3>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      هل تتقن البرمجة، التصميم، التفريغ النصي، أو تدقيق الصوتيات؟ انضم إلى فريق المتطوعين.
                    </p>
                  </div>
                  <Button asChild variant="outline" className="rounded-full text-xs font-bold gap-2 self-start">
                    <Link href="/contact">
                      <span>تواصل للتطوع</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </Link>
                  </Button>
                </div>

                <div className="bento-card p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-full bento-pastel-lavender border flex items-center justify-center">
                      <Gift className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-black text-foreground">الدعاء الصادق بظهر الغيب</h3>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      دعوة صادقة بالقبول والثبات والتيسير لكل القائمين على هذا الوقف العلمي هي خير عون.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                    <Check className="w-3.5 h-3.5" />
                    <span>جزاكم الله خيراً</span>
                  </span>
                </div>
              </motion.div>
            )}

            {activeInfoTab === 'supporters' && (
              <motion.div
                key="supporters"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bento-card p-6 sm:p-8 text-center space-y-5"
              >
                <div className="space-y-1.5">
                  <h3 className="text-xl font-black text-foreground">سجل الداعمين بأثرهم</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    «أحب الأعمال إلى الله أدومها وإن قلّ» — جزا الله كل من ساهم ويسّر نشر العلم.
                  </p>
                </div>

                {recentDonations && recentDonations.length > 0 ? (
                  <div className="flex flex-wrap justify-center gap-2.5 max-w-4xl mx-auto">
                    {recentDonations.slice(0, 24).map((supporter, index) => (
                      <div
                        key={supporter.id || index}
                        className="px-4 py-2 rounded-full bg-muted/50 border border-border flex items-center gap-2 text-xs sm:text-sm font-bold text-foreground"
                      >
                        {index < 3 && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                        <span>{supporter.donorName}</span>
                        <span className="text-[11px] text-primary font-black">
                          {formatMoney(supporter.amount || 0, selectedCurrency)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground py-4">
                    كُن أول من يخط اسمه في سجل الداعمين لهذا الشهر.
                  </p>
                )}
              </motion.div>
            )}

            {activeInfoTab === 'faq' && (
              <motion.div
                key="faq"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-3"
              >
                {faqs.map((item, idx) => {
                  const isOpen = openFaqIdx === idx;
                  return (
                    <div key={idx} className="bento-card overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        className="w-full p-5 flex items-center justify-between gap-4 text-right font-black text-sm sm:text-base text-foreground"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={cn(
                            'w-4 h-4 text-muted-foreground shrink-0 transition-transform',
                            isOpen && 'rotate-180 text-primary'
                          )}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-5 pt-3 text-xs sm:text-sm text-muted-foreground leading-relaxed border-t border-border/50">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* ─── 4. DEVELOPER'S MESSAGE BENTO CARD ─── */}
        <section className="bento-card p-6 sm:p-8 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
          <Quote className="absolute top-5 left-5 w-24 h-24 text-primary/[0.06] pointer-events-none" />
          <div className="space-y-3 relative z-10 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>كلمة من مطور المنصة</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-black font-headline text-foreground">
              حكاية وقفة.. ورسالة مطورها
            </h2>
            <p className="text-sm sm:text-base text-foreground/90 font-bold leading-relaxed border-r-4 border-primary pr-3.5">
              «مشروع وقفة هو جهدٌ تطوعي خالص لوجه الله تعالى؛ كل مساهماتكم تُوجّه بالكامل لتغطية تكاليف الخوادم وتشغيل المنصة وتطويرها دون أي رواتب شخصية.»
            </p>
          </div>

          <div className="flex items-center gap-3.5 relative z-10 shrink-0">
            <Avatar className="h-14 w-14 border-2 border-primary/30">
              <AvatarImage src="/icon.jpg" alt="منصة وقفة" />
              <AvatarFallback className="bg-primary/15 text-primary font-black text-xl">و</AvatarFallback>
            </Avatar>
            <div>
              <p className="font-black text-sm text-foreground">مطور منصة وقفة</p>
              <p className="text-xs text-primary font-bold">خادم لطلبة العلم</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
