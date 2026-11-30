'use client';

import React from 'react';
import { Book as BookIcon, Bookmark, Download, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { Book } from '@/lib/types';

interface BookReaderDialogProps {
  book: Book;
  progress?: number;
  isFav: boolean;
  toggleFavorite: (id: string) => void;
  updateProgress: (id: string, page: number) => void;
  trigger: React.ReactNode;
}

export function BookReaderDialog({
  book,
  progress,
  isFav,
  toggleFavorite,
  updateProgress,
  trigger,
}: BookReaderDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        className="max-w-6xl w-full h-[92vh] p-0 overflow-hidden flex flex-col rounded-2xl md:rounded-3xl border-border bg-card"
        dir="rtl"
      >
        <DialogHeader className="p-3.5 md:p-4 border-b border-border bg-muted/40 flex flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <BookIcon className="w-4 h-4 text-primary" />
            </div>
            <div className="min-w-0 text-right">
              <DialogTitle className="text-sm md:text-base font-bold text-foreground truncate">
                {book.title}
              </DialogTitle>
              {book.author && (
                <p className="text-xs text-muted-foreground truncate">{book.author}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 pl-8">
            <div className="flex items-center gap-1.5 bg-background px-2.5 py-1 rounded-xl border border-border">
              <span className="text-[11px] font-semibold text-muted-foreground">صفحة</span>
              <input
                type="number"
                min={1}
                defaultValue={progress || 1}
                aria-label="رقم الصفحة الحالية"
                className="w-12 h-7 bg-muted/50 border border-border rounded-lg text-center text-xs font-bold text-foreground outline-none focus:border-primary [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && val > 0) updateProgress(book.id, val);
                }}
              />
            </div>

            <Button
              variant="outline"
              size="icon"
              onClick={() => toggleFavorite(book.id)}
              className={cn(
                'h-9 w-9 rounded-xl',
                isFav && 'bg-rose-500/10 border-rose-500/30 text-rose-500'
              )}
              title={isFav ? 'إزالة من المحفوظات' : 'إضافة للمحفوظات'}
            >
              <Bookmark className={cn('w-4 h-4', isFav && 'fill-current')} />
            </Button>

            {book.pdfUrl && (
              <>
                <Button
                  asChild
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 rounded-xl"
                  title="فتح في تبويب جديد"
                >
                  <a href={book.pdfUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </Button>
                <Button asChild size="sm" className="h-9 px-3.5 rounded-xl font-bold gap-1.5">
                  <a href={book.pdfUrl} target="_blank" rel="noopener noreferrer" download>
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">تحميل</span>
                  </a>
                </Button>
              </>
            )}
          </div>
        </DialogHeader>

        <div className="flex-1 relative bg-muted/30 overflow-hidden">
          {book.pdfUrl ? (
            <embed
              src={`${book.pdfUrl}#view=FitH&toolbar=0&navpanes=0`}
              type="application/pdf"
              className="w-full h-full border-none"
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-muted-foreground gap-2">
              <BookIcon className="w-10 h-10 opacity-40" />
              <p className="text-sm font-semibold">رابط القراءة غير متاح حالياً لهذا الكتاب.</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
