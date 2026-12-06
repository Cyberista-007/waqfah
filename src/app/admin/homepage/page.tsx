'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useDoc, useCollection, useFirestore, setDocumentNonBlocking } from '@/firebase';
import type {
  HomepageDetailedConfig,
  HomepagePathConfig,
  HomepageFAQConfig,
  HomepageFeatureConfig,
  HomepageFeaturedStripConfig,
  HomepageTestimonialConfig,
  HomepageStatConfig,
  HomepageQuoteConfig,
  Lecture,
} from '@/lib/types';
import { doc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import {
  Loader2, Plus, Trash2, Save, Layout, BookOpen,
  HelpCircle, Star, ExternalLink, Link2, ArrowUp, ArrowDown,
  Film, Palette, X, Search, CheckCircle2, Circle, Copy,
  Sparkles, RotateCcw, Download, Upload, MessageSquareQuote,
  BarChart3, Eye, ChevronDown, ChevronUp, Wand2
} from 'lucide-react';

// ─── Constants & Presets ───────────────────────────────────
const LINK_TYPE_LABELS: Record<string, string> = {
  none: 'بدون رابط',
  series: 'سلسلة محاضرات',
  playlist: 'قائمة تشغيل',
  lecture: 'محاضرة مفردة',
  url: 'رابط مخصص',
};

const PRESET_COLORS = [
  '#10b981', '#8b5cf6', '#f59e0b', '#ef4444',
  '#3b82f6', '#ec4899', '#14b8a6', '#f97316',
];

const ICON_PRESETS = [
  'BookOpen', 'Compass', 'Shield', 'ShieldCheck', 'Heart',
  'Sparkles', 'Star', 'GraduationCap', 'Layers', 'Scale',
  'Zap', 'Award', 'Flame', 'Lightbulb', 'ScrollText',
];

const PATH_STYLE_PRESETS = [
  { label: 'أزرق', color: 'from-blue-500/20 to-blue-500/5', border: 'border-blue-500/25', dot: '#3b82f6' },
  { label: 'زمردي', color: 'from-emerald-500/20 to-emerald-500/5', border: 'border-emerald-500/25', dot: '#10b981' },
  { label: 'بنفسجي', color: 'from-violet-500/20 to-violet-500/5', border: 'border-violet-500/25', dot: '#8b5cf6' },
  { label: 'ذهبي', color: 'from-amber-500/20 to-amber-500/5', border: 'border-amber-500/25', dot: '#f59e0b' },
  { label: 'وردي', color: 'from-rose-500/20 to-rose-500/5', border: 'border-rose-500/25', dot: '#f43f5e' },
  { label: 'سماوي', color: 'from-cyan-500/20 to-cyan-500/5', border: 'border-cyan-500/25', dot: '#06b6d4' },
];

const FEATURE_COLOR_PRESETS = [
  { label: 'أساسي', value: 'bg-primary/10 text-primary', dot: 'hsl(var(--primary))' },
  { label: 'زمردي', value: 'bg-emerald-500/10 text-emerald-500', dot: '#10b981' },
  { label: 'أزرق', value: 'bg-blue-500/10 text-blue-500', dot: '#3b82f6' },
  { label: 'بنفسجي', value: 'bg-violet-500/10 text-violet-500', dot: '#8b5cf6' },
  { label: 'ذهبي', value: 'bg-amber-500/10 text-amber-500', dot: '#f59e0b' },
  { label: 'وردي', value: 'bg-rose-500/10 text-rose-500', dot: '#f43f5e' },
];

const DEFAULT_STARTER_FAQS: HomepageFAQConfig[] = [
  {
    q: 'ما هي منصة وقفة وما الذي تقدمه؟',
    a: 'منصة وقفة هي مكتبة علمية ودعوية متكاملة تجمع الدروس، السلاسل المنهجية، القرآن الكريم، الحديث الشريف، والأذكار في واجهة عصرية خالية من المشتتات.',
  },
  {
    q: 'هل يمكنني استخدام المنصة بدون اتصال بالإنترنت؟',
    a: 'نعم، يدعم التطبيق العمل دون إنترنت لتصفح القرآن الكريم وكتب الحديث والأذكار، كما يمكنك حفظ السلاسل والمحاضرات للرجوع إليها لاحقاً.',
  },
  {
    q: 'كيف أبدأ في مسار طلب العلم المناسب لي؟',
    a: 'يمكنك اختيار أحد المسارات المنهجية في الصفحة الرئيسية أو الانتقال إلى صفحة المسارات والمناهج التدرجية لاختيار المستوى المناسب.',
  },
];

const DEFAULT_STARTER_PATHS: HomepagePathConfig[] = [
  {
    title: 'تأسيس طالب العلم',
    desc: 'منهجية متدرجة في العقيدة والفقه والأصول للمبتدئين.',
    parts: ['الأصول الثلاثة', 'القواعد الأربع', 'عمدة الأحكام'],
    icon: 'BookOpen',
    color: 'from-emerald-500/20 to-emerald-500/5',
    border: 'border-emerald-500/25',
    linkType: 'url',
    linkId: '/curriculums',
  },
  {
    title: 'مسار تدبر القرآن والسنة',
    desc: 'رحلة مع التفسير الميسر وشروح الأحاديث النبوية.',
    parts: ['تفسير جزء عم', 'الأربعون النووية', 'رياض الصالحين'],
    icon: 'Compass',
    color: 'from-blue-500/20 to-blue-500/5',
    border: 'border-blue-500/25',
    linkType: 'url',
    linkId: '/quran',
  },
];

const DEFAULT_STARTER_FEATURES: HomepageFeatureConfig[] = [
  {
    icon: 'ShieldCheck',
    title: 'محتوى موثوق ومنقح',
    desc: 'دروس وسلاسل مختارة بعناية من كبار العلماء والمشايخ.',
    color: 'bg-emerald-500/10 text-emerald-500',
  },
  {
    icon: 'Zap',
    title: 'تجربة سريعة بلا مشتتات',
    desc: 'مشغّل صوتي ومرئي مستمر مع وضع قراءة مريح للعين.',
    color: 'bg-amber-500/10 text-amber-500',
  },
  {
    icon: 'Sparkles',
    title: 'تتبع التقدم والإنجاز',
    desc: 'محاسبة يومية، قوائم تشغيل مخصصة، وإحصائيات تحفيزية.',
    color: 'bg-violet-500/10 text-violet-500',
  },
];

const DEFAULT_STARTER_TESTIMONIALS: HomepageTestimonialConfig[] = [
  {
    name: 'أحمد المنصور',
    role: 'طالب علم',
    quote: 'منصة وقفة جمعت لي الدروس المتفرقة في مسارات واضحة سهّلت عليّ المداومة اليومية.',
  },
  {
    name: 'سارة العبدالله',
    role: 'باحثة ومستفيدة',
    quote: 'تصميم هادئ ومريح للقراءة والاستماع بدون أي إعلانات أو مشتتات.',
  },
];

// ─── Generic Array Helpers ─────────────────────────────────
function moveArrayItem<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr;
  const copy = [...arr];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

function duplicateArrayItem<T>(arr: T[], idx: number): T[] {
  const copy = [...arr];
  const clone = JSON.parse(JSON.stringify(arr[idx])) as T;
  copy.splice(idx + 1, 0, clone);
  return copy;
}

// ─── Shared Card Toolbar ───────────────────────────────────
function ItemCardToolbar({
  badge,
  idx,
  total,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onRemove,
  extra,
}: {
  badge: string;
  idx: number;
  total: number;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="font-mono">{badge}</Badge>
        {extra}
      </div>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
          disabled={idx === 0}
          onClick={onMoveUp}
          title="تحريك لأعلى"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
          disabled={idx === total - 1}
          onClick={onMoveDown}
          title="تحريك لأسفل"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-primary"
          onClick={onDuplicate}
          title="تكرار العنصر"
        >
          <Copy className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
          onClick={onRemove}
          title="حذف"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ─── Path Card ─────────────────────────────────────────────
function PathCard({
  path,
  idx,
  total,
  onChange,
  onApplyPreset,
  onMove,
  onDuplicate,
  onRemove,
}: {
  path: HomepagePathConfig;
  idx: number;
  total: number;
  onChange: (idx: number, field: keyof HomepagePathConfig, value: any) => void;
  onApplyPreset: (idx: number, color: string, border: string) => void;
  onMove: (from: number, to: number) => void;
  onDuplicate: (idx: number) => void;
  onRemove: (idx: number) => void;
}) {
  return (
    <div className="p-5 border border-border/50 rounded-2xl bg-card space-y-4 relative">
      <ItemCardToolbar
        badge={`مسار ${idx + 1}`}
        idx={idx}
        total={total}
        onMoveUp={() => onMove(idx, idx - 1)}
        onMoveDown={() => onMove(idx, idx + 1)}
        onDuplicate={() => onDuplicate(idx)}
        onRemove={() => onRemove(idx)}
        extra={path.title ? <span className="text-xs font-semibold text-foreground/80 truncate max-w-[200px]">{path.title}</span> : null}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-muted-foreground">عنوان المسار</Label>
          <Input value={path.title} onChange={(e) => onChange(idx, 'title', e.target.value)} placeholder="مثال: تأسيس طالب العلم" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-muted-foreground">أيقونة (Lucide Icon)</Label>
          <div className="flex gap-2">
            <Input value={path.icon} onChange={(e) => onChange(idx, 'icon', e.target.value)} placeholder="BookOpen, Shield..." />
            <Select value={ICON_PRESETS.includes(path.icon) ? path.icon : ''} onValueChange={(v) => onChange(idx, 'icon', v)}>
              <SelectTrigger className="w-36 shrink-0">
                <SelectValue placeholder="اختر جاهزاً" />
              </SelectTrigger>
              <SelectContent>
                {ICON_PRESETS.map((ic) => (
                  <SelectItem key={ic} value={ic}>{ic}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-muted-foreground">وصف المسار</Label>
        <Textarea value={path.desc} onChange={(e) => onChange(idx, 'desc', e.target.value)} rows={2} placeholder="وصف مختصر للمسار يظهر للزوار..." />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-muted-foreground">أقسام المسار (مفصولة بفاصلة)</Label>
        <Input
          value={path.parts.join(', ')}
          onChange={(e) => onChange(idx, 'parts', e.target.value.split(',').map((p) => p.trim()).filter(Boolean))}
          placeholder="المتن الأول, المتن الثاني, المتن الثالث"
        />
      </div>

      {/* Link Binding */}
      <div className="border-t border-border/40 pt-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <Link2 className="h-3.5 w-3.5" />
          ربط المسار بمحتوى
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs">نوع الرابط</Label>
            <Select value={path.linkType || 'none'} onValueChange={(v) => onChange(idx, 'linkType', v)}>
              <SelectTrigger>
                <SelectValue placeholder="اختر نوع الرابط..." />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(LINK_TYPE_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {path.linkType && path.linkType !== 'none' && (
            <div className="space-y-1.5">
              <Label className="text-xs">
                {path.linkType === 'series' && 'Slug السلسلة (من الرابط)'}
                {path.linkType === 'playlist' && 'معرّف قائمة التشغيل'}
                {path.linkType === 'lecture' && 'Slug المحاضرة (من الرابط)'}
                {path.linkType === 'url' && 'الرابط الكامل أو المسار'}
              </Label>
              <div className="relative">
                <Input
                  value={path.linkId || ''}
                  onChange={(e) => onChange(idx, 'linkId', e.target.value)}
                  placeholder={
                    path.linkType === 'series' ? 'aqeedah-basics' :
                    path.linkType === 'playlist' ? 'playlist-id' :
                    path.linkType === 'lecture' ? 'lecture-slug' :
                    '/curriculums أو https://...'
                  }
                />
                {path.linkId && (
                  <ExternalLink className="absolute top-1/2 left-3 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Color Theme Presets + Custom */}
      <div className="border-t border-border/40 pt-4 space-y-3">
        <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-2">
          <Palette className="h-3.5 w-3.5" />
          نمط الألوان الجاهز
        </Label>
        <div className="flex flex-wrap gap-2">
          {PATH_STYLE_PRESETS.map((preset) => {
            const active = path.color === preset.color && path.border === preset.border;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onApplyPreset(idx, preset.color, preset.border)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                  active ? 'border-primary bg-primary/10 text-primary' : 'border-border/60 hover:bg-muted/60'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: preset.dot }} />
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">تدرج الخلفية (Tailwind)</Label>
            <Input value={path.color} onChange={(e) => onChange(idx, 'color', e.target.value)} className="font-mono text-xs" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">لون الحدود (Tailwind)</Label>
            <Input value={path.border} onChange={(e) => onChange(idx, 'border', e.target.value)} className="font-mono text-xs" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── FAQ Card ──────────────────────────────────────────────
function FAQCard({
  faq,
  idx,
  total,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: {
  faq: HomepageFAQConfig;
  idx: number;
  total: number;
  onChange: (idx: number, field: keyof HomepageFAQConfig, value: string) => void;
  onMove: (from: number, to: number) => void;
  onDuplicate: (idx: number) => void;
  onRemove: (idx: number) => void;
}) {
  return (
    <div className="p-5 border border-border/50 rounded-2xl bg-card space-y-4 relative">
      <ItemCardToolbar
        badge={`س ${idx + 1}`}
        idx={idx}
        total={total}
        onMoveUp={() => onMove(idx, idx - 1)}
        onMoveDown={() => onMove(idx, idx + 1)}
        onDuplicate={() => onDuplicate(idx)}
        onRemove={() => onRemove(idx)}
      />
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-muted-foreground">السؤال</Label>
        <Input value={faq.q} onChange={(e) => onChange(idx, 'q', e.target.value)} placeholder="اكتب السؤال هنا..." />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-muted-foreground">الإجابة</Label>
        <Textarea value={faq.a} onChange={(e) => onChange(idx, 'a', e.target.value)} rows={3} placeholder="اكتب الإجابة هنا..." />
      </div>
    </div>
  );
}

// ─── Feature Card ──────────────────────────────────────────
function FeatureCard({
  feature,
  idx,
  total,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: {
  feature: HomepageFeatureConfig;
  idx: number;
  total: number;
  onChange: (idx: number, field: keyof HomepageFeatureConfig, value: string) => void;
  onMove: (from: number, to: number) => void;
  onDuplicate: (idx: number) => void;
  onRemove: (idx: number) => void;
}) {
  return (
    <div className="p-5 border border-border/50 rounded-2xl bg-card space-y-4">
      <ItemCardToolbar
        badge={`ميزة ${idx + 1}`}
        idx={idx}
        total={total}
        onMoveUp={() => onMove(idx, idx - 1)}
        onMoveDown={() => onMove(idx, idx + 1)}
        onDuplicate={() => onDuplicate(idx)}
        onRemove={() => onRemove(idx)}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-muted-foreground">العنوان</Label>
          <Input value={feature.title} onChange={(e) => onChange(idx, 'title', e.target.value)} placeholder="عنوان الميزة" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-muted-foreground">الأيقونة (Lucide)</Label>
          <div className="flex gap-2">
            <Input value={feature.icon} onChange={(e) => onChange(idx, 'icon', e.target.value)} placeholder="ShieldCheck, Zap..." />
            <Select value={ICON_PRESETS.includes(feature.icon) ? feature.icon : ''} onValueChange={(v) => onChange(idx, 'icon', v)}>
              <SelectTrigger className="w-36 shrink-0">
                <SelectValue placeholder="اختر جاهزاً" />
              </SelectTrigger>
              <SelectContent>
                {ICON_PRESETS.map((ic) => (
                  <SelectItem key={ic} value={ic}>{ic}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-muted-foreground">الوصف</Label>
        <Textarea value={feature.desc} onChange={(e) => onChange(idx, 'desc', e.target.value)} rows={2} placeholder="شرح مختصر للميزة..." />
      </div>
      <div className="space-y-2">
        <Label className="text-xs font-semibold text-muted-foreground">لون التمييز</Label>
        <div className="flex flex-wrap gap-2">
          {FEATURE_COLOR_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => onChange(idx, 'color', preset.value)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                feature.color === preset.value ? 'border-primary bg-primary/10 text-primary' : 'border-border/60 hover:bg-muted/60'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: preset.dot }} />
              {preset.label}
            </button>
          ))}
        </div>
        <Input value={feature.color} onChange={(e) => onChange(idx, 'color', e.target.value)} className="font-mono text-xs" placeholder="bg-blue-500/10 text-blue-500" />
      </div>
    </div>
  );
}

// ─── Testimonial Card ──────────────────────────────────────
function TestimonialCard({
  item,
  idx,
  total,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: {
  item: HomepageTestimonialConfig;
  idx: number;
  total: number;
  onChange: (idx: number, field: keyof HomepageTestimonialConfig, value: string) => void;
  onMove: (from: number, to: number) => void;
  onDuplicate: (idx: number) => void;
  onRemove: (idx: number) => void;
}) {
  return (
    <div className="p-5 border border-border/50 rounded-2xl bg-card space-y-4">
      <ItemCardToolbar
        badge={`تزكية ${idx + 1}`}
        idx={idx}
        total={total}
        onMoveUp={() => onMove(idx, idx - 1)}
        onMoveDown={() => onMove(idx, idx + 1)}
        onDuplicate={() => onDuplicate(idx)}
        onRemove={() => onRemove(idx)}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-muted-foreground">الاسم</Label>
          <Input value={item.name} onChange={(e) => onChange(idx, 'name', e.target.value)} placeholder="اسم المستفيد" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-muted-foreground">الصفة / الدور</Label>
          <Input value={item.role} onChange={(e) => onChange(idx, 'role', e.target.value)} placeholder="طالب علم، باحث..." />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-muted-foreground">الاقتباس</Label>
        <Textarea value={item.quote} onChange={(e) => onChange(idx, 'quote', e.target.value)} rows={2} placeholder="رأي الزائر في المنصة..." />
      </div>
    </div>
  );
}

// ─── Strip Config Card ─────────────────────────────────────
function StripConfigCard({
  strip,
  idx,
  total,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
  allLectures,
  lecturesLoading,
}: {
  strip: HomepageFeaturedStripConfig;
  idx: number;
  total: number;
  onChange: (idx: number, updated: HomepageFeaturedStripConfig) => void;
  onMove: (from: number, to: number) => void;
  onDuplicate: (idx: number) => void;
  onRemove: (idx: number) => void;
  allLectures: Lecture[];
  lecturesLoading: boolean;
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [collapsed, setCollapsed] = useState(false);

  const selectedIds = useMemo(() => new Set(strip.lectureIds || []), [strip.lectureIds]);

  const filteredLectures = useMemo(() => {
    if (!allLectures) return [];
    const term = searchTerm.toLowerCase().trim();
    if (!term) return allLectures;
    return allLectures.filter(
      (l) =>
        l.title?.toLowerCase().includes(term) ||
        l.programName?.toLowerCase().includes(term) ||
        l.seriesTitle?.toLowerCase().includes(term)
    );
  }, [allLectures, searchTerm]);

  const toggleLecture = (lectureId: string) => {
    const current = strip.lectureIds || [];
    const updated = current.includes(lectureId)
      ? current.filter((id) => id !== lectureId)
      : [...current, lectureId];
    onChange(idx, { ...strip, lectureIds: updated });
  };

  const removeLectureId = (id: string) => {
    onChange(idx, { ...strip, lectureIds: (strip.lectureIds || []).filter((l) => l !== id) });
  };

  const selectedLectures = (strip.lectureIds || [])
    .map((id) => allLectures?.find((l) => l.id === id))
    .filter(Boolean) as Lecture[];

  return (
    <div className="p-5 border border-border/50 rounded-2xl bg-card space-y-4 relative">
      <ItemCardToolbar
        badge={`شريط ${idx + 1}`}
        idx={idx}
        total={total}
        onMoveUp={() => onMove(idx, idx - 1)}
        onMoveDown={() => onMove(idx, idx + 1)}
        onDuplicate={() => onDuplicate(idx)}
        onRemove={() => onRemove(idx)}
        extra={
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: strip.accentColor || '#10b981' }} />
            <span className="text-xs font-semibold truncate max-w-[180px]">{strip.title || 'بدون عنوان'}</span>
            <Badge variant="secondary" className="text-[10px] font-mono">{selectedIds.size} محاضرة</Badge>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground"
              onClick={() => setCollapsed((c) => !c)}
            >
              {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </Button>
          </div>
        }
      />

      {!collapsed && (
        <div className="space-y-5 pt-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground">عنوان الشريط</Label>
              <Input
                value={strip.title}
                onChange={(e) => onChange(idx, { ...strip, title: e.target.value })}
                placeholder="مثال: لا يسع الجاهل جهله"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground">العنوان الفرعي (اختياري)</Label>
              <Input
                value={strip.subtitle || ''}
                onChange={(e) => onChange(idx, { ...strip, subtitle: e.target.value })}
                placeholder="وصف مختصر للشريط"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-2">
              <Palette className="h-3.5 w-3.5" /> لون الشريط
            </Label>
            <div className="flex items-center gap-3 flex-wrap">
              {PRESET_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => onChange(idx, { ...strip, accentColor: color })}
                  className="w-7 h-7 rounded-full border-2 transition-all hover:scale-110"
                  style={{
                    backgroundColor: color,
                    borderColor: strip.accentColor === color ? '#fff' : 'transparent',
                    boxShadow: strip.accentColor === color ? `0 0 0 2px ${color}` : 'none',
                  }}
                  aria-label={color}
                />
              ))}
              <Input
                type="text"
                value={strip.accentColor}
                onChange={(e) => onChange(idx, { ...strip, accentColor: e.target.value })}
                className="w-28 h-8 text-xs font-mono"
                placeholder="#10b981"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-muted-foreground">رابط &quot;عرض الكل&quot; (اختياري)</Label>
            <Input
              value={strip.viewAllHref || ''}
              onChange={(e) => onChange(idx, { ...strip, viewAllHref: e.target.value })}
              placeholder="/lectures أو /series/slug"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-2">
                <Film className="h-3.5 w-3.5" /> اختيار المحاضرات
              </Label>
              <span className="text-xs text-muted-foreground">
                {selectedIds.size} مختارة من {allLectures?.length || 0}
              </span>
            </div>

            {selectedLectures.length > 0 && (
              <div className="flex flex-wrap gap-2 p-3 bg-muted/30 rounded-xl border border-border/40">
                {selectedLectures.map((lec, order) => (
                  <div
                    key={lec.id}
                    className="flex items-center gap-1.5 bg-background border border-border/50 px-2.5 py-1 rounded-lg text-xs"
                  >
                    <span className="w-4 h-4 rounded-full bg-primary/20 text-primary text-[10px] font-black flex items-center justify-center shrink-0">
                      {order + 1}
                    </span>
                    <span className="max-w-[160px] truncate font-medium">{lec.title}</span>
                    <button
                      type="button"
                      onClick={() => removeLectureId(lec.id)}
                      className="text-muted-foreground hover:text-destructive transition-colors shrink-0"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث باسم المحاضرة، السلسلة، أو البرنامج..."
                className="h-9 text-sm pr-9"
              />
            </div>

            <div className="border border-border/50 rounded-xl overflow-hidden">
              {lecturesLoading ? (
                <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">جاري تحميل المحاضرات...</span>
                </div>
              ) : (
                <ScrollArea className="h-64">
                  <div className="divide-y divide-border/30">
                    {filteredLectures.length === 0 ? (
                      <p className="text-center text-sm text-muted-foreground py-8">لا توجد نتائج لبحثك.</p>
                    ) : (
                      filteredLectures.map((lecture) => {
                        const isSelected = selectedIds.has(lecture.id);
                        return (
                          <button
                            key={lecture.id}
                            type="button"
                            onClick={() => toggleLecture(lecture.id)}
                            className={`w-full flex items-center gap-3 px-4 py-3 text-right transition-colors hover:bg-muted/50 ${
                              isSelected ? 'bg-primary/5 border-r-2 border-primary' : ''
                            }`}
                          >
                            <div className="shrink-0">
                              {isSelected ? (
                                <CheckCircle2 className="h-4 w-4 text-primary" />
                              ) : (
                                <Circle className="h-4 w-4 text-muted-foreground/40" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0 text-right">
                              <p className={`text-sm leading-snug truncate ${isSelected ? 'font-bold text-foreground' : 'font-medium text-foreground/80'}`}>
                                {lecture.title}
                              </p>
                              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                                {lecture.programName && <span>{lecture.programName}</span>}
                                {lecture.programName && lecture.seriesTitle && <span className="mx-1">·</span>}
                                {lecture.seriesTitle && <span className="opacity-70">{lecture.seriesTitle}</span>}
                              </p>
                            </div>
                            {isSelected && (
                              <div className="shrink-0 w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-black flex items-center justify-center">
                                {(strip.lectureIds || []).indexOf(lecture.id) + 1}
                              </div>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </ScrollArea>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────
export default function AdminHomepageConfigPage() {
  const { toast } = useToast();
  const firestore = useFirestore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { data: currentSettings, isLoading } = useDoc<HomepageDetailedConfig>('settings/homepage');
  const { data: allLectures, isLoading: lecturesLoading } = useCollection<Lecture>('lectures', { orderBy: ['createdAt', 'desc'] });

  const [paths, setPaths] = useState<HomepagePathConfig[]>([]);
  const [faqs, setFaqs] = useState<HomepageFAQConfig[]>([]);
  const [features, setFeatures] = useState<HomepageFeatureConfig[]>([]);
  const [strips, setStrips] = useState<HomepageFeaturedStripConfig[]>([]);
  const [testimonials, setTestimonials] = useState<HomepageTestimonialConfig[]>([]);
  const [stats, setStats] = useState<HomepageStatConfig[]>([]);
  const [quote, setQuote] = useState<HomepageQuoteConfig>({ quote: '', author: '' });

  const [faqFilter, setFaqFilter] = useState('');
  const [showFaqPreview, setShowFaqPreview] = useState(false);

  const syncFromSettings = (settings: HomepageDetailedConfig | null | undefined) => {
    setPaths(settings?.paths || []);
    setFaqs(settings?.faqs || []);
    setFeatures(settings?.features || []);
    setStrips(settings?.featuredStrips || []);
    setTestimonials(settings?.testimonials || []);
    setStats(settings?.stats || []);
    setQuote(settings?.quote || { quote: '', author: '' });
  };

  useEffect(() => {
    if (currentSettings) {
      syncFromSettings(currentSettings);
    }
  }, [currentSettings]);

  const isDirty = useMemo(() => {
    const saved: HomepageDetailedConfig = {
      paths: currentSettings?.paths || [],
      faqs: currentSettings?.faqs || [],
      features: currentSettings?.features || [],
      featuredStrips: currentSettings?.featuredStrips || [],
      testimonials: currentSettings?.testimonials || [],
      stats: currentSettings?.stats || [],
      quote: currentSettings?.quote || { quote: '', author: '' },
    };
    const draft: HomepageDetailedConfig = {
      paths,
      faqs,
      features,
      featuredStrips: strips,
      testimonials,
      stats,
      quote,
    };
    return JSON.stringify(saved) !== JSON.stringify(draft);
  }, [currentSettings, paths, faqs, features, strips, testimonials, stats, quote]);

  const handleSubmit = () => {
    if (!firestore) return;
    const settingsRef = doc(firestore, 'settings', 'homepage');
    setDocumentNonBlocking(
      settingsRef,
      {
        paths,
        faqs,
        features,
        featuredStrips: strips,
        testimonials,
        stats,
        quote: quote.quote || quote.author ? quote : undefined,
      },
      { merge: true }
    );
    toast({ title: 'تم حفظ جميع التغييرات بنجاح!' });
  };

  const handleExportJson = () => {
    const payload: HomepageDetailedConfig = {
      paths,
      faqs,
      features,
      featuredStrips: strips,
      testimonials,
      stats,
      quote,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `waqfah-homepage-config.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'تم تصدير نسخة احتياطية JSON' });
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as HomepageDetailedConfig;
        syncFromSettings(parsed);
        toast({ title: 'تم استيراد الإعدادات — اضغط حفظ التغييرات لاعتمادها' });
      } catch {
        toast({ title: 'ملف JSON غير صالح', variant: 'destructive' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Paths handlers
  const addPath = () =>
    setPaths([
      ...paths,
      {
        title: '',
        desc: '',
        parts: [],
        icon: 'BookOpen',
        color: 'from-blue-500/20 to-blue-500/5',
        border: 'border-blue-500/25',
        linkType: 'none',
        linkId: '',
      },
    ]);
  const updatePath = (idx: number, field: keyof HomepagePathConfig, value: any) => {
    const n = [...paths];
    n[idx] = { ...n[idx], [field]: value };
    setPaths(n);
  };
  const applyPathPreset = (idx: number, color: string, border: string) => {
    const n = [...paths];
    n[idx] = { ...n[idx], color, border };
    setPaths(n);
  };

  // FAQs handlers
  const addFaq = () => setFaqs([...faqs, { q: '', a: '' }]);
  const updateFaq = (idx: number, field: keyof HomepageFAQConfig, value: string) => {
    const n = [...faqs];
    n[idx] = { ...n[idx], [field]: value };
    setFaqs(n);
  };

  // Features handlers
  const addFeature = () => setFeatures([...features, { title: '', desc: '', icon: 'Star', color: 'bg-primary/10 text-primary' }]);
  const updateFeature = (idx: number, field: keyof HomepageFeatureConfig, value: string) => {
    const n = [...features];
    n[idx] = { ...n[idx], [field]: value };
    setFeatures(n);
  };

  // Strips handlers
  const addStrip = () => setStrips([...strips, { title: '', subtitle: '', accentColor: '#10b981', lectureIds: [], viewAllHref: '' }]);
  const updateStrip = (idx: number, updated: HomepageFeaturedStripConfig) => {
    const n = [...strips];
    n[idx] = updated;
    setStrips(n);
  };

  // Testimonials handlers
  const addTestimonial = () => setTestimonials([...testimonials, { name: '', role: '', quote: '' }]);
  const updateTestimonial = (idx: number, field: keyof HomepageTestimonialConfig, value: string) => {
    const n = [...testimonials];
    n[idx] = { ...n[idx], [field]: value };
    setTestimonials(n);
  };

  // Stats handlers
  const addStat = () => setStats([...stats, { label: '', value: '', icon: 'BarChart3', color: 'text-primary' }]);
  const updateStat = (idx: number, field: keyof HomepageStatConfig, value: string) => {
    const n = [...stats];
    n[idx] = { ...n[idx], [field]: value };
    setStats(n);
  };

  const filteredFaqs = useMemo(() => {
    const q = faqFilter.trim().toLowerCase();
    if (!q) return faqs.map((faq, idx) => ({ faq, idx }));
    return faqs
      .map((faq, idx) => ({ faq, idx }))
      .filter(({ faq }) => faq.q.toLowerCase().includes(q) || faq.a.toLowerCase().includes(q));
  }, [faqs, faqFilter]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-muted-foreground">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-sm">جاري تحميل الإعدادات...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      {/* Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-2xl border border-border/60 bg-card/60 backdrop-blur">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <Layout className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold font-headline">تخصيص الصفحة الرئيسية</h1>
            {isDirty ? (
              <Badge variant="outline" className="border-amber-500/50 text-amber-500 bg-amber-500/10">
                تعديلات غير محفوظة
              </Badge>
            ) : (
              <Badge variant="outline" className="border-emerald-500/40 text-emerald-500 bg-emerald-500/10">
                متزامن
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            تحكم كامل في الشرائط، المسارات، المميزات، الأسئلة الشائعة، التزكيات، والاقتباسات مع إعادة الترتيب والنسخ الاحتياطي.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={handleImportJson} />
          <Button type="button" variant="outline" size="sm" onClick={handleExportJson} className="gap-1.5" title="تصدير JSON">
            <Download className="h-3.5 w-3.5" />
            تصدير
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} className="gap-1.5" title="استيراد JSON">
            <Upload className="h-3.5 w-3.5" />
            استيراد
          </Button>
          {isDirty && (
            <Button type="button" variant="ghost" size="sm" onClick={() => syncFromSettings(currentSettings)} className="gap-1.5 text-muted-foreground">
              <RotateCcw className="h-3.5 w-3.5" />
              تراجع
            </Button>
          )}
          <Button onClick={handleSubmit} className="gap-2 font-bold shadow-lg">
            <Save className="h-4 w-4" />
            حفظ التغييرات
          </Button>
        </div>
      </div>

      {/* Quick Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'الشرائط', count: strips.length, icon: Film },
          { label: 'المسارات', count: paths.length, icon: BookOpen },
          { label: 'المميزات', count: features.length, icon: Star },
          { label: 'الأسئلة', count: faqs.length, icon: HelpCircle },
          { label: 'التزكيات', count: testimonials.length, icon: MessageSquareQuote },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center justify-between p-3 rounded-xl border border-border/50 bg-card/50">
            <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
              <stat.icon className="h-3.5 w-3.5 text-primary" />
              <span>{stat.label}</span>
            </div>
            <span className="font-mono font-bold text-sm">{stat.count}</span>
          </div>
        ))}
      </div>

      <Tabs defaultValue="strips" dir="rtl">
        <TabsList className="grid grid-cols-3 sm:grid-cols-6 w-full h-auto p-1 rounded-xl gap-1">
          <TabsTrigger value="strips" className="gap-1.5 py-2.5 rounded-lg font-bold text-xs sm:text-sm">
            <Film className="h-4 w-4" />
            الشرائط
            {strips.length > 0 && <Badge className="h-5 px-1.5 text-[10px] font-mono">{strips.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="paths" className="gap-1.5 py-2.5 rounded-lg font-bold text-xs sm:text-sm">
            <BookOpen className="h-4 w-4" />
            المسارات
            {paths.length > 0 && <Badge className="h-5 px-1.5 text-[10px] font-mono">{paths.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="features" className="gap-1.5 py-2.5 rounded-lg font-bold text-xs sm:text-sm">
            <Star className="h-4 w-4" />
            المميزات
            {features.length > 0 && <Badge className="h-5 px-1.5 text-[10px] font-mono">{features.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="faqs" className="gap-1.5 py-2.5 rounded-lg font-bold text-xs sm:text-sm">
            <HelpCircle className="h-4 w-4" />
            الأسئلة
            {faqs.length > 0 && <Badge className="h-5 px-1.5 text-[10px] font-mono">{faqs.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="testimonials" className="gap-1.5 py-2.5 rounded-lg font-bold text-xs sm:text-sm">
            <MessageSquareQuote className="h-4 w-4" />
            التزكيات
            {testimonials.length > 0 && <Badge className="h-5 px-1.5 text-[10px] font-mono">{testimonials.length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="extras" className="gap-1.5 py-2.5 rounded-lg font-bold text-xs sm:text-sm">
            <Sparkles className="h-4 w-4" />
            اقتباس وإحصائيات
          </TabsTrigger>
        </TabsList>

        {/* ── Strips Tab ── */}
        <TabsContent value="strips" className="mt-6 space-y-4">
          {currentSettings?.featuredStrips && currentSettings.featuredStrips.length > 0 && (
            <div className="flex items-center gap-3 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-sm">
              <div className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 animate-pulse" />
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                محفوظ في Firestore: {currentSettings.featuredStrips.length} شريط
                {' '}({currentSettings.featuredStrips.reduce((acc, s) => acc + (s.lectureIds?.length || 0), 0)} محاضرة إجمالاً)
              </span>
            </div>
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Film className="h-4 w-4 text-primary" />
                الشرائط الموضوعية
              </CardTitle>
              <CardDescription>
                أضف شرائط أفقية في الصفحة الرئيسية، كل شريط يعرض مجموعة محاضرات منتقاة حول موضوع معين.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {strips.length === 0 && (
                <div className="text-center py-12 text-muted-foreground border-2 border-dashed border-border/50 rounded-2xl">
                  <Film className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium">لا توجد شرائط بعد</p>
                  <p className="text-xs mt-1 opacity-60">أضف أول شريط موضوعي لعرضه في الصفحة الرئيسية</p>
                </div>
              )}
              {strips.map((strip, idx) => (
                <StripConfigCard
                  key={idx}
                  strip={strip}
                  idx={idx}
                  total={strips.length}
                  onChange={updateStrip}
                  onMove={(from, to) => setStrips(moveArrayItem(strips, from, to))}
                  onDuplicate={(i) => setStrips(duplicateArrayItem(strips, i))}
                  onRemove={(i) => setStrips(strips.filter((_, index) => index !== i))}
                  allLectures={allLectures || []}
                  lecturesLoading={lecturesLoading}
                />
              ))}
              <Button variant="outline" className="w-full border-dashed h-12 text-sm font-medium" onClick={addStrip}>
                <Plus className="ml-2 h-4 w-4" /> إضافة شريط موضوعي جديد
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Paths Tab ── */}
        <TabsContent value="paths" className="mt-6 space-y-4">
          <Card>
            <CardHeader className="pb-3 flex flex-row items-start justify-between gap-4 flex-wrap">
              <div>
                <CardTitle className="text-base">مسارات طلب العلم</CardTitle>
                <CardDescription>
                  أضف مسارات تعليمية منظمة واربطها بسلاسل أو قوائم تشغيل أو محاضرات مباشرة.
                </CardDescription>
              </div>
              {paths.length === 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setPaths(DEFAULT_STARTER_PATHS)}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  استيراد مسارات افتراضية
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {paths.length === 0 && (
                <div className="text-center py-10 text-muted-foreground border-2 border-dashed border-border/50 rounded-2xl">
                  <BookOpen className="h-8 w-8 mx-auto mb-3 opacity-40" />
                  <p className="text-sm">لا توجد مسارات بعد. أضف أول مسار أو استورد المسارات الافتراضية!</p>
                </div>
              )}
              {paths.map((path, idx) => (
                <PathCard
                  key={idx}
                  path={path}
                  idx={idx}
                  total={paths.length}
                  onChange={updatePath}
                  onApplyPreset={applyPathPreset}
                  onMove={(from, to) => setPaths(moveArrayItem(paths, from, to))}
                  onDuplicate={(i) => setPaths(duplicateArrayItem(paths, i))}
                  onRemove={(i) => setPaths(paths.filter((_, index) => index !== i))}
                />
              ))}
              <Button variant="outline" className="w-full border-dashed h-12 text-sm font-medium" onClick={addPath}>
                <Plus className="ml-2 h-4 w-4" /> إضافة مسار جديد
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Features Tab ── */}
        <TabsContent value="features" className="mt-6 space-y-4">
          <Card>
            <CardHeader className="pb-3 flex flex-row items-start justify-between gap-4 flex-wrap">
              <div>
                <CardTitle className="text-base">مميزات المنصة</CardTitle>
                <CardDescription>
                  النقاط التسويقية التي تظهر في قسم &quot;لماذا وقفة؟&quot; لإقناع الزوار الجدد.
                </CardDescription>
              </div>
              {features.length === 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setFeatures(DEFAULT_STARTER_FEATURES)}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  استيراد مميزات افتراضية
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {features.length === 0 && (
                <div className="text-center py-10 text-muted-foreground border-2 border-dashed border-border/50 rounded-2xl">
                  <Star className="h-8 w-8 mx-auto mb-3 opacity-40" />
                  <p className="text-sm">لا توجد مميزات بعد. أضف أول ميزة أو استورد المميزات الافتراضية!</p>
                </div>
              )}
              {features.map((feature, idx) => (
                <FeatureCard
                  key={idx}
                  feature={feature}
                  idx={idx}
                  total={features.length}
                  onChange={updateFeature}
                  onMove={(from, to) => setFeatures(moveArrayItem(features, from, to))}
                  onDuplicate={(i) => setFeatures(duplicateArrayItem(features, i))}
                  onRemove={(i) => setFeatures(features.filter((_, index) => index !== i))}
                />
              ))}
              <Button variant="outline" className="w-full border-dashed h-12 text-sm font-medium" onClick={addFeature}>
                <Plus className="ml-2 h-4 w-4" /> إضافة ميزة جديدة
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── FAQs Tab ── */}
        <TabsContent value="faqs" className="mt-6 space-y-4">
          <Card>
            <CardHeader className="pb-3 flex flex-row items-start justify-between gap-4 flex-wrap">
              <div>
                <CardTitle className="text-base">الأسئلة الشائعة</CardTitle>
                <CardDescription>
                  أجب على تساؤلات الزوار مباشرة في الصفحة الرئيسية مع إمكانية البحث والمعاينة.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {faqs.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => setShowFaqPreview((v) => !v)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {showFaqPreview ? 'إغلاق المعاينة' : 'معاينة للزوار'}
                  </Button>
                )}
                {faqs.length === 0 && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => setFaqs(DEFAULT_STARTER_FAQS)}
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    استيراد الأسئلة الافتراضية
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {faqs.length > 2 && (
                <div className="relative">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={faqFilter}
                    onChange={(e) => setFaqFilter(e.target.value)}
                    placeholder="ابحث داخل الأسئلة والإجابات..."
                    className="pr-9"
                  />
                </div>
              )}

              {showFaqPreview && faqs.length > 0 && (
                <div className="p-4 rounded-2xl border border-primary/30 bg-primary/5 space-y-3">
                  <p className="text-xs font-bold text-primary">معاينة كيف ستظهر الأسئلة للزوار:</p>
                  {faqs.map((item, i) => (
                    <div key={i} className="p-3 rounded-xl bg-background/80 border border-border/50 space-y-1">
                      <p className="font-bold text-sm">{item.q || 'سؤال بدون عنوان'}</p>
                      <p className="text-xs text-muted-foreground leading-relaxed">{item.a || 'لا توجد إجابة بعد'}</p>
                    </div>
                  ))}
                </div>
              )}

              {faqs.length === 0 && (
                <div className="text-center py-10 text-muted-foreground border-2 border-dashed border-border/50 rounded-2xl">
                  <HelpCircle className="h-8 w-8 mx-auto mb-3 opacity-40" />
                  <p className="text-sm">لا توجد أسئلة بعد. أضف أول سؤال أو استورد الأسئلة الافتراضية!</p>
                </div>
              )}

              {filteredFaqs.map(({ faq, idx }) => (
                <FAQCard
                  key={idx}
                  faq={faq}
                  idx={idx}
                  total={faqs.length}
                  onChange={updateFaq}
                  onMove={(from, to) => setFaqs(moveArrayItem(faqs, from, to))}
                  onDuplicate={(i) => setFaqs(duplicateArrayItem(faqs, i))}
                  onRemove={(i) => setFaqs(faqs.filter((_, index) => index !== i))}
                />
              ))}

              <Button variant="outline" className="w-full border-dashed h-12 text-sm font-medium" onClick={addFaq}>
                <Plus className="ml-2 h-4 w-4" /> إضافة سؤال جديد
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Testimonials Tab ── */}
        <TabsContent value="testimonials" className="mt-6 space-y-4">
          <Card>
            <CardHeader className="pb-3 flex flex-row items-start justify-between gap-4 flex-wrap">
              <div>
                <CardTitle className="text-base">آراء وتزكيات المستفيدين</CardTitle>
                <CardDescription>
                  أضف كلمات وتجارب طلاب العلم والزوار لتظهر في الصفحة الرئيسية.
                </CardDescription>
              </div>
              {testimonials.length === 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setTestimonials(DEFAULT_STARTER_TESTIMONIALS)}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  استيراد أمثلة جاهزة
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {testimonials.length === 0 && (
                <div className="text-center py-10 text-muted-foreground border-2 border-dashed border-border/50 rounded-2xl">
                  <MessageSquareQuote className="h-8 w-8 mx-auto mb-3 opacity-40" />
                  <p className="text-sm">لا توجد تزكيات مضافة بعد.</p>
                </div>
              )}
              {testimonials.map((item, idx) => (
                <TestimonialCard
                  key={idx}
                  item={item}
                  idx={idx}
                  total={testimonials.length}
                  onChange={updateTestimonial}
                  onMove={(from, to) => setTestimonials(moveArrayItem(testimonials, from, to))}
                  onDuplicate={(i) => setTestimonials(duplicateArrayItem(testimonials, i))}
                  onRemove={(i) => setTestimonials(testimonials.filter((_, index) => index !== i))}
                />
              ))}
              <Button variant="outline" className="w-full border-dashed h-12 text-sm font-medium" onClick={addTestimonial}>
                <Plus className="ml-2 h-4 w-4" /> إضافة تزكية جديدة
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Quote & Stats Tab ── */}
        <TabsContent value="extras" className="mt-6 space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                الاقتباس الرئيسي
              </CardTitle>
              <CardDescription>
                حكمة أو قول مأثور يظهر بشكل بارز في الصفحة الرئيسية.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground">نص الاقتباس</Label>
                <Textarea
                  value={quote.quote}
                  onChange={(e) => setQuote({ ...quote, quote: e.target.value })}
                  rows={3}
                  placeholder="مثال: من سلك طريقاً يلتمس فيه علماً سهّل الله له به طريقاً إلى الجنة..."
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground">القائل / المصدر</Label>
                <Input
                  value={quote.author}
                  onChange={(e) => setQuote({ ...quote, author: e.target.value })}
                  placeholder="مثال: حديث شريف — رواه مسلم"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                إحصائيات مخصصة
              </CardTitle>
              <CardDescription>
                أرقام وإنجازات اختيارية تعرض نبض المنصة للزوار.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {stats.length === 0 && (
                <div className="text-center py-8 text-muted-foreground border-2 border-dashed border-border/50 rounded-2xl">
                  <BarChart3 className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">لا توجد إحصائيات مخصصة بعد.</p>
                </div>
              )}
              {stats.map((stat, idx) => (
                <div key={idx} className="p-4 border border-border/50 rounded-2xl bg-card space-y-3">
                  <ItemCardToolbar
                    badge={`إحصائية ${idx + 1}`}
                    idx={idx}
                    total={stats.length}
                    onMoveUp={() => setStats(moveArrayItem(stats, idx, idx - 1))}
                    onMoveDown={() => setStats(moveArrayItem(stats, idx, idx + 1))}
                    onDuplicate={() => setStats(duplicateArrayItem(stats, idx))}
                    onRemove={() => setStats(stats.filter((_, index) => index !== idx))}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">العنوان</Label>
                      <Input value={stat.label} onChange={(e) => updateStat(idx, 'label', e.target.value)} placeholder="ساعة علمية" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">القيمة</Label>
                      <Input value={stat.value} onChange={(e) => updateStat(idx, 'value', e.target.value)} placeholder="+1,200" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">الأيقونة (Lucide)</Label>
                      <Input value={stat.icon} onChange={(e) => updateStat(idx, 'icon', e.target.value)} placeholder="BookOpen" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">اللون (Tailwind)</Label>
                      <Input value={stat.color} onChange={(e) => updateStat(idx, 'color', e.target.value)} placeholder="text-primary" />
                    </div>
                  </div>
                </div>
              ))}
              <Button variant="outline" className="w-full border-dashed h-12 text-sm font-medium" onClick={addStat}>
                <Plus className="ml-2 h-4 w-4" /> إضافة إحصائية جديدة
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Bottom Save */}
      <div className="flex justify-end pt-2">
        <Button onClick={handleSubmit} size="lg" className="gap-2 font-bold shadow-lg">
          <Save className="h-5 w-5" />
          حفظ جميع التغييرات
        </Button>
      </div>
    </div>
  );
}
