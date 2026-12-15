'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Quote,
  Copy,
  Check,
  Download,
  ImageIcon,
  FileText,
  Share2,
  MessageCircle,
  Send,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Loader2,
  Clock,
  X,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  formatCompactTimestamp,
  stripTashkeel,
  type TranscriptParagraph,
} from '@/lib/transcript-utils';
import type { Lecture } from '@/lib/types';

interface QuoteShareDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  lecture: Pick<Lecture, 'id' | 'title' | 'slug' | 'programName' | 'seriesTitle'>;
  initialQuote?: string;
  initialTimestamp?: number;
  paragraphs?: TranscriptParagraph[];
  currentTime?: number;
}

const QUOTE_THEMES = [
  {
    id: 'emerald',
    name: 'الزمردي',
    bgClass: 'bg-gradient-to-br from-[#0b2b20] via-[#134634] to-[#0a2219]',
    textColor: '#f8fafc',
    accentColor: '#bfef45',
    mutedColor: 'rgba(248, 250, 252, 0.72)',
    borderColor: 'rgba(191, 239, 69, 0.25)',
    swatch: '#134634',
  },
  {
    id: 'ivory',
    name: 'العاجي',
    bgClass: 'bg-gradient-to-br from-[#fcfaf4] via-[#f7f2e5] to-[#efe6d2]',
    textColor: '#1e1b16',
    accentColor: '#8a6d2f',
    mutedColor: 'rgba(30, 27, 22, 0.65)',
    borderColor: 'rgba(138, 109, 47, 0.28)',
    swatch: '#f3ebd8',
  },
  {
    id: 'obsidian',
    name: 'الليلي الذهبي',
    bgClass: 'bg-gradient-to-br from-[#111318] via-[#181b22] to-[#0b0d11]',
    textColor: '#f8fafc',
    accentColor: '#f5c451',
    mutedColor: 'rgba(248, 250, 252, 0.68)',
    borderColor: 'rgba(245, 196, 81, 0.28)',
    swatch: '#181b22',
  },
  {
    id: 'slate',
    name: 'الأزرق الهادئ',
    bgClass: 'bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a]',
    textColor: '#f1f5f9',
    accentColor: '#38bdf8',
    mutedColor: 'rgba(241, 245, 249, 0.7)',
    borderColor: 'rgba(56, 189, 248, 0.28)',
    swatch: '#1e293b',
  },
] as const;

type AspectRatio = 'square' | 'landscape' | 'story';

export function QuoteShareDialog({
  isOpen,
  onOpenChange,
  lecture,
  initialQuote,
  initialTimestamp,
  paragraphs = [],
  currentTime = 0,
}: QuoteShareDialogProps) {
  const { toast } = useToast();
  const cardRef = useRef<HTMLDivElement>(null);

  const [quoteText, setQuoteText] = useState('');
  const [quoteTimestamp, setQuoteTimestamp] = useState<number>(0);
  const [paragraphIdx, setParagraphIdx] = useState<number>(-1);
  const [showTashkeel, setShowTashkeel] = useState(true);
  const [includeTimestamp, setIncludeTimestamp] = useState(true);
  const [selectedThemeId, setSelectedThemeId] = useState<string>('emerald');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('square');
  const [isExporting, setIsExporting] = useState(false);
  const [isCopyingImage, setIsCopyingImage] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  // Initialize quote when dialog opens
  useEffect(() => {
    if (!isOpen) return;
    setCopiedText(false);

    if (initialQuote && initialQuote.trim()) {
      setQuoteText(initialQuote.trim());
      setQuoteTimestamp(Math.max(0, Math.floor(initialTimestamp ?? currentTime ?? 0)));
      const matchedIdx = paragraphs.findIndex(
        (p) => Math.abs(p.startTime - (initialTimestamp ?? 0)) <= 2
      );
      setParagraphIdx(matchedIdx);
      return;
    }

    if (paragraphs.length > 0) {
      const idx = paragraphs.reduce((acc, p, i) => (currentTime >= p.startTime ? i : acc), 0);
      const picked = paragraphs[idx] || paragraphs[0];
      setParagraphIdx(idx);
      setQuoteText(picked.text);
      setQuoteTimestamp(Math.floor(picked.startTime));
      return;
    }

    setParagraphIdx(-1);
    setQuoteText('');
    setQuoteTimestamp(Math.max(0, Math.floor(currentTime || 0)));
  }, [isOpen, initialQuote, initialTimestamp, paragraphs, currentTime]);

  const activeTheme = useMemo(
    () => QUOTE_THEMES.find((t) => t.id === selectedThemeId) || QUOTE_THEMES[0],
    [selectedThemeId]
  );

  const displayQuote = useMemo(() => {
    const trimmed = quoteText.trim();
    return showTashkeel ? trimmed : stripTashkeel(trimmed);
  }, [quoteText, showTashkeel]);

  const lectureShareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const base = window.location.href.split('?')[0];
    return includeTimestamp && quoteTimestamp > 0 ? `${base}?t=${quoteTimestamp}` : base;
  }, [includeTimestamp, quoteTimestamp]);

  const formattedShareText = useMemo(() => {
    const lines: string[] = [];
    if (displayQuote) {
      lines.push(`«${displayQuote}»`);
      lines.push('');
    }
    const metaParts: string[] = [`من محاضرة: ${lecture.title}`];
    if (lecture.programName) metaParts.push(lecture.programName);
    if (includeTimestamp && quoteTimestamp > 0) {
      metaParts.push(`الدقيقة ${formatCompactTimestamp(quoteTimestamp)}`);
    }
    lines.push(`— ${metaParts.join(' • ')}`);
    if (lectureShareUrl) {
      lines.push(lectureShareUrl);
    }
    return lines.join('\n');
  }, [displayQuote, lecture.title, lecture.programName, includeTimestamp, quoteTimestamp, lectureShareUrl]);

  const handleStepParagraph = (delta: number) => {
    if (paragraphs.length === 0) return;
    const base = paragraphIdx >= 0 ? paragraphIdx : 0;
    const nextIdx = Math.max(0, Math.min(paragraphs.length - 1, base + delta));
    const p = paragraphs[nextIdx];
    if (!p) return;
    setParagraphIdx(nextIdx);
    setQuoteText(p.text);
    setQuoteTimestamp(Math.floor(p.startTime));
  };

  const handleCopyText = async () => {
    if (!displayQuote) {
      toast({ variant: 'destructive', title: 'أدخل نص الاقتباس أولاً' });
      return;
    }
    try {
      await navigator.clipboard.writeText(formattedShareText);
      setCopiedText(true);
      toast({ title: 'تم نسخ الاقتباس المكتوب!' });
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      toast({ variant: 'destructive', title: 'تعذر نسخ النص' });
    }
  };

  const handleNativeShare = async () => {
    if (!displayQuote) return;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: lecture.title,
          text: formattedShareText,
          url: lectureShareUrl || undefined,
        });
        return;
      } catch {
        // User cancelled or unsupported; fallback to copy
      }
    }
    await handleCopyText();
  };

  const handleDownloadCard = async () => {
    if (!cardRef.current || !displayQuote) return;
    setIsExporting(true);
    try {
      const { toPng } = await import('html-to-image');
      const dataUrl = await toPng(cardRef.current, { cacheBust: true, pixelRatio: 2 });
      const link = document.createElement('a');
      link.download = `waqfah-quote-${lecture.slug || 'lecture'}-${quoteTimestamp || 0}.png`;
      link.href = dataUrl;
      link.click();
      toast({ title: 'تم تحميل بطاقة الاقتباس بنجاح!' });
    } catch (error) {
      console.error('Quote card export error:', error);
      toast({ variant: 'destructive', title: 'تعذر تصدير الصورة' });
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyCardImage = async () => {
    if (!cardRef.current || !displayQuote) return;
    setIsCopyingImage(true);
    try {
      const { toBlob } = await import('html-to-image');
      const blob = await toBlob(cardRef.current, { cacheBust: true, pixelRatio: 2 });
      if (blob && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        toast({ title: 'تم نسخ صورة الاقتباس للحافظة!' });
      } else {
        await handleDownloadCard();
      }
    } catch (error) {
      console.error('Copy card image failed:', error);
      toast({ variant: 'destructive', title: 'تعذر نسخ الصورة، جرّب التحميل مباشرة.' });
    } finally {
      setIsCopyingImage(false);
    }
  };

  const fontSizeClass =
    displayQuote.length > 280
      ? 'text-sm sm:text-base leading-relaxed'
      : displayQuote.length > 150
        ? 'text-base sm:text-lg leading-relaxed'
        : 'text-lg sm:text-xl leading-[1.85]';

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton
        dir="rtl"
        className="max-w-3xl max-h-[92vh] overflow-y-auto p-0 rounded-2xl sm:rounded-3xl border border-border bg-card text-card-foreground"
      >
        <DialogHeader className="p-5 sm:p-6 border-b border-border flex flex-row items-center justify-between gap-3 space-y-0 text-right">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Quote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base sm:text-lg font-black">
                مشاركة اقتباس مكتوب
              </DialogTitle>
              <DialogDescription className="text-xs truncate">
                {lecture.title}
              </DialogDescription>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onOpenChange(false)}
            className="rounded-xl shrink-0 cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </Button>
        </DialogHeader>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Quote Editor + Transcript Stepper */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-foreground">نص الاقتباس</label>
              <div className="flex flex-wrap items-center gap-1.5">
                {paragraphs.length > 0 && (
                  <div className="flex items-center gap-1 bg-muted/60 border border-border rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => handleStepParagraph(-1)}
                      disabled={paragraphIdx <= 0}
                      className="p-1 rounded hover:bg-background disabled:opacity-40 cursor-pointer"
                      title="الفقرة السابقة"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[11px] font-bold px-1.5 tabular-nums text-muted-foreground">
                      {paragraphIdx >= 0 ? `فقرة ${paragraphIdx + 1}/${paragraphs.length}` : 'اختر فقرة'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleStepParagraph(1)}
                      disabled={paragraphIdx >= paragraphs.length - 1}
                      className="p-1 rounded hover:bg-background disabled:opacity-40 cursor-pointer"
                      title="الفقرة التالية"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowTashkeel((v) => !v)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer',
                    showTashkeel
                      ? 'bg-primary/10 text-primary border-primary/30'
                      : 'bg-muted/50 text-muted-foreground border-border'
                  )}
                >
                  التشكيل: {showTashkeel ? 'ظاهر' : 'مخفي'}
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeTimestamp((v) => !v)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors flex items-center gap-1 cursor-pointer',
                    includeTimestamp
                      ? 'bg-primary/10 text-primary border-primary/30'
                      : 'bg-muted/50 text-muted-foreground border-border'
                  )}
                >
                  <Clock className="w-3 h-3" />
                  <span>{quoteTimestamp > 0 ? formatCompactTimestamp(quoteTimestamp) : 'التوقيت'}</span>
                </button>
              </div>
            </div>

            <Textarea
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              rows={3}
              placeholder="اكتب الاقتباس أو اختر فقرة من التفريغ النصي..."
              className="rounded-xl bg-muted/30 border-border text-sm leading-relaxed resize-none"
            />
          </div>

          <Tabs defaultValue="text" dir="rtl" className="w-full">
            <TabsList className="grid w-full grid-cols-2 rounded-xl bg-muted/60 p-1 h-11">
              <TabsTrigger value="text" className="rounded-lg text-xs sm:text-sm font-bold gap-2 cursor-pointer">
                <FileText className="w-4 h-4" />
                <span>نص منسّق</span>
              </TabsTrigger>
              <TabsTrigger value="card" className="rounded-lg text-xs sm:text-sm font-bold gap-2 cursor-pointer">
                <ImageIcon className="w-4 h-4" />
                <span>بطاقة مصوّرة (PNG)</span>
              </TabsTrigger>
            </TabsList>

            {/* Text Quote Sharing */}
            <TabsContent value="text" className="mt-4 space-y-4">
              <div className="rounded-2xl bg-muted/40 border border-border p-4 sm:p-5 text-sm leading-relaxed whitespace-pre-wrap text-foreground/90 font-medium">
                {displayQuote ? (
                  formattedShareText
                ) : (
                  <span className="text-muted-foreground">سيظهر الاقتباس المنسق هنا...</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={handleCopyText}
                  disabled={!displayQuote}
                  className="rounded-xl font-bold gap-2 cursor-pointer"
                >
                  {copiedText ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedText ? 'تم النسخ' : 'نسخ الاقتباس'}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleNativeShare}
                  disabled={!displayQuote}
                  className="rounded-xl font-bold gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>مشاركة</span>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  className="rounded-xl font-bold gap-2"
                >
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(formattedShareText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="w-4 h-4 text-[#25D366]" />
                    <span>واتساب</span>
                  </a>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  className="rounded-xl font-bold gap-2"
                >
                  <a
                    href={`https://t.me/share/url?url=${encodeURIComponent(lectureShareUrl || '')}&text=${encodeURIComponent(formattedShareText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Send className="w-4 h-4 text-[#229ED9]" />
                    <span>تيليجرام</span>
                  </a>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  className="rounded-xl font-bold gap-2"
                >
                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(formattedShareText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>إكس</span>
                  </a>
                </Button>
              </div>
            </TabsContent>

            {/* Visual Quote Card Designer */}
            <TabsContent value="card" className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-muted-foreground">النمط:</span>
                  <div className="flex items-center gap-1.5">
                    {QUOTE_THEMES.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setSelectedThemeId(theme.id)}
                        title={theme.name}
                        className={cn(
                          'w-7 h-7 rounded-full border-2 transition-transform cursor-pointer',
                          selectedThemeId === theme.id
                            ? 'border-primary scale-110 ring-2 ring-primary/30'
                            : 'border-border hover:scale-105'
                        )}
                        style={{ backgroundColor: theme.swatch }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-xl border border-border">
                  {(
                    [
                      { id: 'square', label: '1:1' },
                      { id: 'landscape', label: '16:9' },
                      { id: 'story', label: '9:16' },
                    ] as const
                  ).map((ratio) => (
                    <button
                      key={ratio.id}
                      type="button"
                      onClick={() => setAspectRatio(ratio.id)}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer',
                        aspectRatio === ratio.id
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {ratio.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Card Preview Surface */}
              <div className="flex justify-center p-4 rounded-2xl bg-muted/40 border border-border overflow-x-auto">
                <div
                  ref={cardRef}
                  dir="rtl"
                  className={cn(
                    'relative overflow-hidden rounded-3xl p-7 sm:p-9 flex flex-col justify-between shadow-2xl shrink-0',
                    activeTheme.bgClass,
                    aspectRatio === 'square' && 'w-full max-w-[440px] min-h-[400px]',
                    aspectRatio === 'landscape' && 'w-full max-w-[540px] min-h-[304px]',
                    aspectRatio === 'story' && 'w-[320px] min-h-[520px]'
                  )}
                  style={{
                    color: activeTheme.textColor,
                    border: `1px solid ${activeTheme.borderColor}`,
                  }}
                >
                  {/* Top Badge */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center font-black text-sm"
                        style={{
                          backgroundColor: activeTheme.borderColor,
                          color: activeTheme.accentColor,
                        }}
                      >
                        ❝
                      </span>
                      {lecture.seriesTitle && (
                        <span
                          className="text-[11px] font-bold px-2.5 py-1 rounded-full"
                          style={{
                            backgroundColor: activeTheme.borderColor,
                            color: activeTheme.accentColor,
                          }}
                        >
                          {lecture.seriesTitle}
                        </span>
                      )}
                    </div>
                    {includeTimestamp && quoteTimestamp > 0 && (
                      <span
                        className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full"
                        style={{
                          backgroundColor: activeTheme.borderColor,
                          color: activeTheme.textColor,
                        }}
                      >
                        {formatCompactTimestamp(quoteTimestamp)}
                      </span>
                    )}
                  </div>

                  {/* Quote Content */}
                  <div className="my-6">
                    <p
                      className={cn('font-bold text-right whitespace-pre-wrap', fontSizeClass)}
                      style={{ color: activeTheme.textColor }}
                    >
                      {displayQuote || 'اختر اقتباساً من المحاضرة لمشاركته...'}
                    </p>
                  </div>

                  {/* Footer Attribution */}
                  <div
                    className="pt-4 flex items-end justify-between gap-4"
                    style={{ borderTop: `1px solid ${activeTheme.borderColor}` }}
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-black truncate" style={{ color: activeTheme.textColor }}>
                        {lecture.title}
                      </p>
                      {lecture.programName && (
                        <p className="text-[11px] font-semibold truncate mt-0.5" style={{ color: activeTheme.mutedColor }}>
                          {lecture.programName}
                        </p>
                      )}
                    </div>
                    <span
                      className="text-xs font-black tracking-wide shrink-0"
                      style={{ color: activeTheme.accentColor }}
                    >
                      وقفة
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={handleDownloadCard}
                  disabled={!displayQuote || isExporting}
                  className="rounded-xl font-bold gap-2 cursor-pointer"
                >
                  {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  <span>تحميل البطاقة (PNG)</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyCardImage}
                  disabled={!displayQuote || isCopyingImage}
                  className="rounded-xl font-bold gap-2 cursor-pointer"
                >
                  {isCopyingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}
                  <span>نسخ الصورة</span>
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
