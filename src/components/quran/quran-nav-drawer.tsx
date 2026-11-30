'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, X, Bookmark } from 'lucide-react';
import { cn } from '@/lib/utils';
import { JUZ_DATA, SurahInfo } from './quran-constants';

export type NavTab = 'surahs' | 'juz' | 'bookmarks';

export function QuranNavDrawer({
  isOpen,
  activeTab,
  onClose,
  onTabChange,
  surahs,
  currentPage,
  onSelectSurah,
  onSelectJuzPage,
  selectedSurah,
  bookmarks,
  onSelectBookmark,
}: {
  isOpen: boolean;
  activeTab: NavTab;
  onClose: () => void;
  onTabChange: (tab: NavTab) => void;
  surahs: SurahInfo[];
  currentPage: number;
  onSelectSurah: (n: number) => void;
  onSelectJuzPage: (page: number) => void;
  selectedSurah: number | null;
  bookmarks: string[];
  onSelectBookmark: (id: string) => void;
}) {
  const tabs: { id: NavTab; label: string }[] = [
    { id: 'surahs', label: 'السور' },
    { id: 'juz', label: 'الأجزاء' },
    { id: 'bookmarks', label: 'علامات' },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[400] bg-black/60 backdrop-blur-sm"
          />
          {/* Drawer panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed top-0 right-0 bottom-0 z-[401] w-80 bg-card text-foreground border-l border-border flex flex-col shadow-2xl"
            dir="rtl"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bento-pastel-mint border flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-black text-foreground leading-none">مصحف وقفة</p>
                  <p className="text-[11px] text-muted-foreground font-bold mt-1 tabular-nums">صفحة {currentPage}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-muted hover:bg-muted/80 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 p-3 border-b border-border shrink-0 bg-muted/40">
              {tabs.map(t => (
                <button
                  key={t.id}
                  onClick={() => onTabChange(t.id)}
                  className={cn(
                    'flex-1 py-2 rounded-full text-xs font-black transition-all cursor-pointer',
                    activeTab === t.id
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-card hover:text-foreground'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto">
              {/* Surahs Tab */}
              {activeTab === 'surahs' && (
                <div className="py-2">
                  {surahs.map(s => (
                    <button
                      key={s.number}
                      onClick={() => { onSelectSurah(s.number); onClose(); }}
                      className={cn(
                        'w-full flex items-center justify-between px-5 py-3 text-right transition-all hover:bg-muted/60 cursor-pointer',
                        selectedSurah === s.number && 'bg-primary/10 border-r-2 border-primary'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span className={cn(
                          'w-7 h-7 rounded-xl border flex items-center justify-center text-[11px] font-black shrink-0 tabular-nums',
                          s.revelationType === 'Meccan'
                            ? 'bento-pastel-amber'
                            : 'bento-pastel-mint'
                        )}>
                          {s.number}
                        </span>
                        <span className={cn(
                          'text-sm font-black',
                          selectedSurah === s.number ? 'text-primary' : 'text-foreground'
                        )}>
                          {s.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-muted-foreground font-bold tabular-nums">{s.numberOfAyahs} آية</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Juz Tab */}
              {activeTab === 'juz' && (
                <div className="py-2">
                  {JUZ_DATA.map(j => (
                    <button
                      key={j.juz}
                      onClick={() => { onSelectJuzPage(j.page); onClose(); }}
                      className="w-full flex items-center justify-between px-5 py-3 text-right transition-all hover:bg-muted/60 group cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-xl bento-pastel-mint border flex items-center justify-center text-xs font-black shrink-0 tabular-nums">
                          {j.juz}
                        </span>
                        <div>
                          <p className="text-sm font-black text-foreground group-hover:text-primary transition-colors">
                            الجزء {j.juz}
                          </p>
                          <p className="text-[11px] text-primary font-bold mt-0.5">
                            {j.surah}: <span className="text-muted-foreground">{j.start}</span>
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] text-muted-foreground font-bold shrink-0 tabular-nums">{j.page}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Bookmarks Tab */}
              {activeTab === 'bookmarks' && (
                <div className="py-2">
                  {bookmarks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-4 px-6 text-center">
                      <div className="w-16 h-16 rounded-2xl bg-muted border border-border flex items-center justify-center">
                        <Bookmark className="w-7 h-7 text-muted-foreground" />
                      </div>
                      <p className="text-foreground text-xs font-bold">لا توجد علامات مرجعية بعد</p>
                      <p className="text-muted-foreground text-[11px]">اضغط على أيقونة الإشارة في أي آية لحفظها هنا</p>
                    </div>
                  ) : (
                    bookmarks.filter(b => b.startsWith('quran_')).map(b => (
                      <button
                        key={b}
                        onClick={() => { onSelectBookmark(b); onClose(); }}
                        className="w-full flex items-center gap-3 px-5 py-3 text-right transition-all hover:bg-muted/60 cursor-pointer"
                      >
                        <Bookmark className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-sm text-foreground font-bold">{b.replace('quran_', '')}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
