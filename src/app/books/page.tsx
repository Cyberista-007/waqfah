'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import {
  Search,
  Download,
  Eye,
  Library,
  Bookmark,
  Heart,
  X,
  BookOpen,
  LayoutGrid,
  List,
  Layers,
  Trash2,
  Star,
  ArrowLeft,
  Sparkles,
  User as UserIcon,
  Compass,
  SlidersHorizontal,
} from 'lucide-react';
import { doc, runTransaction } from 'firebase/firestore';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DeleteConfirmationDialog } from '@/components/admin/delete-dialog';
import { Pagination } from '@/components/pagination';
import { BookCover } from '@/components/books/book-cover';
import { BookReaderDialog } from '@/components/books/book-reader-dialog';
import { useCollection, useFirestore, useUser } from '@/firebase';
import { useAdminAuth } from '@/hooks/use-admin-auth';
import { useToast } from '@/hooks/use-toast';
import { useSync } from '@/hooks/useSync';
import { cn, normalizeArabic, getInitials } from '@/lib/utils';
import type { Book } from '@/lib/types';

const ITEMS_PER_PAGE = 20;

type FeedTab = 'for-you' | 'new-releases' | 'featured';
type NavSection = 'all' | 'favorites' | 'reading';
type ViewMode = 'detailed' | 'shelf';

function BooksListSkeleton({ viewMode }: { viewMode: ViewMode }) {
  if (viewMode === 'shelf') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-5">
        {[...Array(10)].map((_, i) => (
          <div key={i} className="flex flex-col gap-3 animate-pulse">
            <div className="aspect-[3/4] w-full bg-muted border border-border rounded-2xl" />
            <div className="space-y-2 px-1">
              <div className="h-4 bg-muted rounded-full w-3/4" />
              <div className="h-3 bg-muted/60 rounded-full w-1/2" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          className="flex gap-4 p-4 rounded-2xl bg-card border border-border animate-pulse"
        >
          <div className="w-28 sm:w-32 aspect-[3/4] rounded-xl bg-muted shrink-0" />
          <div className="flex-1 space-y-3 py-1">
            <div className="h-3 bg-muted rounded-full w-24" />
            <div className="h-5 bg-muted rounded-full w-4/5" />
            <div className="h-3 bg-muted/70 rounded-full w-1/2" />
            <div className="h-9 bg-muted rounded-full w-28 mt-6" />
          </div>
        </div>
      ))}
    </div>
  );
}

function getBookCategory(book: Book): string {
  return book.programName || book.category || 'مكتبة عامة';
}

function getBookAuthor(book: Book): string {
  return book.author?.trim() || 'مؤلف غير محدد';
}

function formatArabicCount(count: number, singular: string, dual: string, plural: string): string {
  if (count === 1) return `كتاب واحد`;
  if (count === 2) return `كتابان`;
  if (count >= 3 && count <= 10) return `${count} ${plural}`;
  return `${count} ${singular}`;
}

export default function BooksPage() {
  const { data: firestoreBooks, isLoading: isFirestoreLoading } = useCollection<Book>('books', {
    orderBy: ['title', 'asc'],
    once: true,
  });
  const [publicBooks, setPublicBooks] = useState<Book[]>([]);
  const [isPublicLoading, setIsPublicLoading] = useState(true);

  const { user } = useUser();
  const { isAdmin } = useAdminAuth();
  const { toast } = useToast();
  const firestore = useFirestore();
  const { state: userState, updateState: syncUpdate } = useSync();

  const favorites = userState.favorites;
  const readingProgress = userState.bookProgress;

  const [bookToDelete, setBookToDelete] = useState<Book | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeNav, setActiveNav] = useState<NavSection>('all');
  const [feedTab, setFeedTab] = useState<FeedTab>('for-you');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedAuthor, setSelectedAuthor] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('detailed');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const fetchPublicLibrary = async () => {
      try {
        const url =
          'https://raw.githubusercontent.com/Cyberista-007/Islamic-Books-Library/main/library.json';
        let res = await fetch(url);
        if (!res.ok) res = await fetch('/data/library.json');
        if (res.ok) {
          const data = await res.json();
          if (data.books) {
            setPublicBooks(
              data.books.map((b: any) => ({
                ...b,
                slug: b.slug || b.id,
                programName: b.programName || b.category || 'مكتبة عامة',
                imageUrl: b.imageUrl || b.coverUrl,
                isPublic: true,
              }))
            );
          }
        }
      } catch {
        // silent fallback
      } finally {
        setIsPublicLoading(false);
      }
    };
    fetchPublicLibrary();
  }, []);

  const allBooks = useMemo(() => {
    const list = Array.isArray(firestoreBooks) ? firestoreBooks : [];
    const seenIds = new Set(list.map((b) => b.id));
    const uniquePublic = publicBooks.filter((b) => !seenIds.has(b.id));
    return [...list, ...uniquePublic];
  }, [firestoreBooks, publicBooks]);

  const categoriesWithCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of allBooks) {
      const cat = getBookCategory(b);
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [allBooks]);

  const famousAuthors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of allBooks) {
      const author = b.author?.trim();
      if (!author || author === 'مؤلف غير محدد') continue;
      counts.set(author, (counts.get(author) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [allBooks]);

  const continueReadingBooks = useMemo(() => {
    const inProgress = allBooks.filter((b) => (readingProgress[b.id] || 0) > 0);
    if (inProgress.length > 0) {
      return { books: inProgress.slice(0, 3), isFallback: false };
    }
    return { books: allBooks.slice(0, 3), isFallback: true };
  }, [allBooks, readingProgress]);

  const readingCount = useMemo(
    () => allBooks.filter((b) => (readingProgress[b.id] || 0) > 0).length,
    [allBooks, readingProgress]
  );

  const favoriteCount = useMemo(
    () => allBooks.filter((b) => favorites.includes(b.id)).length,
    [allBooks, favorites]
  );

  const filteredBooks = useMemo(() => {
    let result = allBooks;

    if (activeNav === 'favorites') {
      result = result.filter((b) => favorites.includes(b.id));
    } else if (activeNav === 'reading') {
      result = result.filter((b) => (readingProgress[b.id] || 0) > 0);
    }

    if (selectedCategory !== 'all') {
      result = result.filter((b) => getBookCategory(b) === selectedCategory);
    }

    if (selectedAuthor) {
      result = result.filter((b) => getBookAuthor(b) === selectedAuthor);
    }

    if (searchTerm.trim()) {
      const q = normalizeArabic(searchTerm.toLowerCase());
      result = result.filter(
        (b) =>
          normalizeArabic((b.title || '').toLowerCase()).includes(q) ||
          normalizeArabic(getBookCategory(b).toLowerCase()).includes(q) ||
          normalizeArabic(getBookAuthor(b).toLowerCase()).includes(q) ||
          normalizeArabic((b.description || '').toLowerCase()).includes(q)
      );
    }

    if (feedTab === 'new-releases') {
      result = [...result].reverse();
    } else if (feedTab === 'featured') {
      result = [...result].sort((a, b) => {
        const aScore = (favorites.includes(a.id) ? 2 : 0) + (a.description ? 1 : 0);
        const bScore = (favorites.includes(b.id) ? 2 : 0) + (b.description ? 1 : 0);
        return bScore - aScore;
      });
    }

    return result;
  }, [
    allBooks,
    activeNav,
    selectedCategory,
    selectedAuthor,
    searchTerm,
    feedTab,
    favorites,
    readingProgress,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, activeNav, selectedCategory, selectedAuthor, feedTab]);

  const totalPages = Math.ceil(filteredBooks.length / ITEMS_PER_PAGE);
  const paginatedBooks = useMemo(
    () =>
      filteredBooks.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE),
    [filteredBooks, currentPage]
  );

  const toggleFavorite = (bookId: string) => {
    const exists = favorites.includes(bookId);
    const newFavs = exists ? favorites.filter((id) => id !== bookId) : [...favorites, bookId];
    syncUpdate({ favorites: newFavs });
    toast({ title: exists ? 'تمت الإزالة من الكتب المحفوظة' : 'تم حفظ الكتاب في مفضلتك' });
  };

  const updateProgress = (bookId: string, page: number) => {
    syncUpdate({ bookProgress: { ...readingProgress, [bookId]: page } });
  };

  const handleDelete = async () => {
    if (!bookToDelete || !firestore) return;
    try {
      await runTransaction(firestore, async (t) => {
        const statsRef = doc(firestore, 'stats', 'global');
        const statsDoc = await t.get(statsRef);
        t.set(
          statsRef,
          { books: Math.max(0, (statsDoc.data()?.books || 0) - 1) },
          { merge: true }
        );
        t.delete(doc(firestore, 'books', bookToDelete.id));
      });
      toast({ title: 'تم حذف الكتاب بنجاح' });
    } catch {
      toast({ variant: 'destructive', title: 'فشل حذف الكتاب' });
    } finally {
      setBookToDelete(null);
    }
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setActiveNav('all');
    setSelectedCategory('all');
    setSelectedAuthor(null);
    setFeedTab('for-you');
  };

  const isLoading = isFirestoreLoading && isPublicLoading && allBooks.length === 0;
  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
      activeNav !== 'all' ||
      selectedCategory !== 'all' ||
      selectedAuthor !== null
  );

  const readerName = user?.displayName || 'طالب العلم';

  return (
    <div className="min-h-screen pb-24 bg-background" dir="rtl">
      <div className="container mx-auto px-3 sm:px-6 pt-5 md:pt-8">
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-7 items-start">
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
              1. RIGHT SIDEBAR (Kindle Welcome + Hypebooks Subjects)
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          <aside className="hidden lg:flex w-72 shrink-0 flex-col gap-5 sticky top-20">
            <div className="bento-card rounded-[26px] p-4 space-y-5">
              {/* Welcome Card (Bento Spotlight) */}
              <div className="bento-spotlight rounded-2xl p-4 text-center space-y-3 text-white">
                <div className="mx-auto w-14 h-14 rounded-2xl overflow-hidden border-2 border-[color:color-mix(in_srgb,var(--spotlight-accent)_50%,transparent)] bg-white/10 flex items-center justify-center shadow-sm relative z-10">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={readerName}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-6 h-6 text-spotlight-accent" />
                  )}
                </div>
                <div className="space-y-0.5 relative z-10">
                  <p className="text-[11px] font-semibold text-white/75">أهلاً بعودتك</p>
                  <p className="text-sm font-black font-headline text-white truncate">
                    {readerName}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 relative z-10">
                  <div className="rounded-xl bg-white/10 border border-white/15 py-1.5 px-2 backdrop-blur-md">
                    <span className="block text-xs font-black text-spotlight-accent tabular-nums">{readingCount}</span>
                    <span className="text-[10px] font-semibold text-white/80">
                      قيد القراءة
                    </span>
                  </div>
                  <div className="rounded-xl bg-white/10 border border-white/15 py-1.5 px-2 backdrop-blur-md">
                    <span className="block text-xs font-black text-spotlight-accent tabular-nums">{favoriteCount}</span>
                    <span className="text-[10px] font-semibold text-white/80">
                      محفوظة
                    </span>
                  </div>
                </div>
              </div>

              {/* Navigation Menu (Kindle-inspired) */}
              <nav className="space-y-1" aria-label="أقسام المكتبة">
                {[
                  { id: 'all' as NavSection, label: 'لوحة المكتبة', icon: Compass, count: allBooks.length },
                  { id: 'reading' as NavSection, label: 'قيد القراءة', icon: BookOpen, count: readingCount },
                  { id: 'favorites' as NavSection, label: 'الكتب المحفوظة', icon: Bookmark, count: favoriteCount },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveNav(item.id)}
                      className={cn(
                        'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all',
                        active
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={cn(
                          'text-[10px] px-2 py-0.5 rounded-full font-bold',
                          active
                            ? 'bg-primary-foreground/20 text-primary-foreground'
                            : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </nav>

              <div className="h-px bg-border" />

              {/* Search Inside Sidebar (Hypebooks-inspired) */}
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                <Input
                  type="text"
                  placeholder="العنوان، المؤلف، الموضوع..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pr-9 pl-7 h-9 rounded-xl bg-muted/40 border-border text-xs text-right"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    aria-label="مسح البحث"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Popular Subjects & Categories List (Hypebooks-inspired) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-black text-foreground flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-primary" />
                    <span>التصنيفات والموضوعات</span>
                  </h2>
                  {selectedCategory !== 'all' && (
                    <button
                      onClick={() => setSelectedCategory('all')}
                      className="text-[11px] font-bold text-primary hover:underline"
                    >
                      الكل
                    </button>
                  )}
                </div>

                <div className="max-h-60 overflow-y-auto pl-1 space-y-1">
                  <button
                    onClick={() => setSelectedCategory('all')}
                    className={cn(
                      'w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors',
                      selectedCategory === 'all'
                        ? 'bg-primary/10 text-primary font-bold'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                    )}
                  >
                    <span>جميع العلوم</span>
                    <span className="text-[10px] opacity-75">{allBooks.length}</span>
                  </button>

                  {categoriesWithCounts.map((cat) => {
                    const isActive = selectedCategory === cat.name;
                    return (
                      <button
                        key={cat.name}
                        onClick={() => setSelectedCategory(cat.name)}
                        className={cn(
                          'w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors text-right',
                          isActive
                            ? 'bg-primary/10 text-primary font-bold'
                            : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                        )}
                      >
                        <span className="truncate">{cat.name}</span>
                        <span className="text-[10px] opacity-75 shrink-0 mr-2">{cat.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Brand Footer */}
              <div className="pt-2 border-t border-border/60 text-center">
                <p className="text-[11px] font-bold text-muted-foreground">
                  إصدار <span className="text-foreground font-black">منصة وقفة</span> العلمية
                </p>
              </div>
            </div>
          </aside>

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
              2. MAIN WORKSPACE (Top Bar + Continue Reading + Catalog)
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          <div className="flex-1 min-w-0 space-y-7 w-full">
            {/* Top Editorial Bar */}
            <header className="bento-card rounded-[26px] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                {/* Brand + Mobile Welcome */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-primary/15 border border-primary/25 flex items-center justify-center shrink-0">
                      <Library className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h1 className="text-xl sm:text-2xl font-black font-headline text-foreground tracking-tight leading-none">
                        مكتبة وقفة<span className="text-primary">.</span>
                      </h1>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        {allBooks.length} كتاباً ومرجعاً علمياً للقراءة والتحميل
                      </p>
                    </div>
                  </div>

                  {/* Mobile Saved Count */}
                  <button
                    onClick={() =>
                      setActiveNav(activeNav === 'favorites' ? 'all' : 'favorites')
                    }
                    className={cn(
                      'lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold transition-colors',
                      activeNav === 'favorites'
                        ? 'bg-rose-500/15 border-rose-500/30 text-rose-500'
                        : 'bg-muted/50 border-border text-foreground'
                    )}
                  >
                    <Heart className={cn('w-3.5 h-3.5', favoriteCount > 0 && 'fill-rose-500 text-rose-500')} />
                    <span>{favoriteCount}</span>
                  </button>
                </div>

                {/* Search + View Toggle */}
                <div className="flex items-center gap-2.5 flex-1 md:max-w-md">
                  <div className="relative flex-1">
                    <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                    <Input
                      type="text"
                      placeholder="ابحث في كتبك ومؤلفيك..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pr-10 pl-8 h-10 rounded-full bg-muted/40 border-border text-xs sm:text-sm text-right"
                    />
                    {searchTerm && (
                      <button
                        onClick={() => setSearchTerm('')}
                        aria-label="مسح البحث"
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* View Switcher (Detailed 2-Col vs Shelf Grid) */}
                  <div className="flex items-center p-1 rounded-full bg-muted/60 border border-border shrink-0">
                    <button
                      onClick={() => setViewMode('detailed')}
                      className={cn(
                        'h-8 px-3 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all',
                        viewMode === 'detailed'
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                      title="بطاقات تفصيلية"
                    >
                      <List className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">تفصيلي</span>
                    </button>
                    <button
                      onClick={() => setViewMode('shelf')}
                      className={cn(
                        'h-8 px-3 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all',
                        viewMode === 'shelf'
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                      title="عرض الرفوف"
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">رفوف</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Editorial Feed Tabs (Hypebooks + Kindle top links) */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/60">
                <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
                  {[
                    { id: 'for-you' as FeedTab, label: 'مختارات لك' },
                    { id: 'new-releases' as FeedTab, label: 'أحدث الإصدارات' },
                    { id: 'featured' as FeedTab, label: 'الأكثر تميزاً' },
                  ].map((tab) => {
                    const active = feedTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setFeedTab(tab.id)}
                        className={cn(
                          'relative pb-1.5 text-sm sm:text-base font-headline transition-colors whitespace-nowrap',
                          active
                            ? 'font-black text-foreground'
                            : 'font-semibold text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {tab.label}
                        {active && (
                          <span className="absolute bottom-0 right-0 left-0 h-0.5 rounded-full bg-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Desktop Saved Pill + Deep Search Link */}
                <div className="hidden lg:flex items-center gap-2">
                  <Link
                    href="/search?type=books"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-primary/25 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground text-xs font-bold transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>البحث المتقدم في الكتب</span>
                  </Link>
                  <button
                    onClick={() =>
                      setActiveNav(activeNav === 'favorites' ? 'all' : 'favorites')
                    }
                    className={cn(
                      'inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-bold transition-colors',
                      activeNav === 'favorites'
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                        : 'bg-muted/40 border-border text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Heart
                      className={cn(
                        'w-3.5 h-3.5',
                        favoriteCount > 0 && 'fill-rose-500 text-rose-500'
                      )}
                    />
                    <span>المحفوظات ({favoriteCount})</span>
                  </button>
                </div>
              </div>

              {/* Mobile Quick Navigation & Categories */}
              <div className="lg:hidden space-y-2.5 pt-1">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {[
                    { id: 'all' as NavSection, label: 'الكل' },
                    { id: 'reading' as NavSection, label: `قيد القراءة (${readingCount})` },
                    { id: 'favorites' as NavSection, label: `المحفوظة (${favoriteCount})` },
                  ].map((nav) => (
                    <button
                      key={nav.id}
                      onClick={() => setActiveNav(nav.id)}
                      className={cn(
                        'px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors',
                        activeNav === nav.id
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-muted/40 text-muted-foreground border-border'
                      )}
                    >
                      {nav.label}
                    </button>
                  ))}
                  {categoriesWithCounts.map((cat) => (
                    <button
                      key={cat.name}
                      onClick={() =>
                        setSelectedCategory(selectedCategory === cat.name ? 'all' : cat.name)
                      }
                      className={cn(
                        'px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors',
                        selectedCategory === cat.name
                          ? 'bg-foreground text-background border-foreground'
                          : 'bg-card text-muted-foreground border-border'
                      )}
                    >
                      {cat.name} ({cat.count})
                    </button>
                  ))}
                </div>
              </div>
            </header>

            {/* ── SECTION 1: BOOKS YOU READ LAST (Kindle Overlapping Cover Strip) ── */}
            {!isLoading && continueReadingBooks.books.length > 0 && !hasActiveFilters && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <h2 className="text-base sm:text-lg font-black font-headline text-foreground">
                      {continueReadingBooks.isFallback
                        ? 'مقترحات للبدء السريع'
                        : 'كتب قرأتها مؤخراً'}
                    </h2>
                  </div>
                  {!continueReadingBooks.isFallback && (
                    <button
                      onClick={() => setActiveNav('reading')}
                      className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
                    >
                      <span>عرض الكل</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 pt-4">
                  {continueReadingBooks.books.map((book) => {
                    const page = readingProgress[book.id];
                    const cat = getBookCategory(book);
                    const author = getBookAuthor(book);
                    return (
                      <BookReaderDialog
                        key={`recent-${book.id}`}
                        book={book}
                        progress={page}
                        isFav={favorites.includes(book.id)}
                        toggleFavorite={toggleFavorite}
                        updateProgress={updateProgress}
                        trigger={
                          <button className="group relative flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-l from-card via-card to-primary/10 border border-border hover:border-primary/40 p-4 pr-28 sm:pr-32 text-right shadow-sm hover:shadow-md transition-all min-h-[112px]">
                            {/* Protruding 3D Book Cover (Kindle Signature!) */}
                            <div className="absolute -top-4 right-4 w-20 sm:w-24 aspect-[3/4] rounded-xl overflow-hidden shadow-xl border border-border/80 bg-muted transition-transform duration-300 group-hover:-translate-y-1">
                              <BookCover
                                src={book.imageUrl}
                                title={book.title}
                                author={author}
                                category={cat}
                                compact
                              />
                            </div>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <h3 className="text-sm font-black font-headline text-foreground line-clamp-2 group-hover:text-primary transition-colors leading-snug">
                                {book.title}
                              </h3>
                              <p className="text-[11px] font-medium text-muted-foreground truncate">
                                {author}
                              </p>
                              <div className="flex items-center gap-2 pt-0.5">
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-primary/15 text-primary">
                                  {page ? `صفحة ${page} • آخر قراءة` : 'جاهز للقراءة الآن'}
                                </span>
                              </div>
                            </div>

                            <span className="w-8 h-8 rounded-full bg-background/80 border border-border flex items-center justify-center shrink-0 text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary transition-colors">
                              <ArrowLeft className="w-4 h-4" />
                            </span>
                          </button>
                        }
                      />
                    );
                  })}
                </div>
              </section>
            )}

            {/* ── ACTIVE FILTER BAR ── */}
            {!isLoading && hasActiveFilters && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-card border border-border text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
                  <span className="text-muted-foreground">
                    عرض <strong className="text-foreground">{filteredBooks.length}</strong> كتاب
                  </span>
                  {selectedCategory !== 'all' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-bold">
                      القسم: {selectedCategory}
                      <button onClick={() => setSelectedCategory('all')} aria-label="إلغاء القسم">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {selectedAuthor && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold">
                      المؤلف: {selectedAuthor}
                      <button onClick={() => setSelectedAuthor(null)} aria-label="إلغاء المؤلف">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {searchTerm.trim() && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-muted text-foreground font-bold">
                      &quot;{searchTerm}&quot;
                      <button onClick={() => setSearchTerm('')} aria-label="مسح البحث">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>

                <button
                  onClick={resetAllFilters}
                  className="text-primary font-bold hover:underline flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>إعادة ضبط الفلاتر</span>
                </button>
              </div>
            )}

            {/* ── SECTION 2: MAIN BOOKS CATALOG ── */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base sm:text-lg font-black font-headline text-foreground">
                  {activeNav === 'favorites'
                    ? 'الكتب المحفوظة'
                    : activeNav === 'reading'
                    ? 'كتبك قيد القراءة'
                    : selectedCategory !== 'all'
                    ? selectedCategory
                    : feedTab === 'new-releases'
                    ? 'أحدث الإصدارات المضافة'
                    : feedTab === 'featured'
                    ? 'أمهات الكتب المميزة'
                    : 'مكتبة الكتب والمراجع'}
                </h2>
                <span className="text-xs font-bold text-muted-foreground">
                  {formatArabicCount(filteredBooks.length, 'كتاب', 'كتابان', 'كتب')}
                </span>
              </div>

              {isLoading ? (
                <BooksListSkeleton viewMode={viewMode} />
              ) : filteredBooks.length === 0 ? (
                <div className="py-16 px-4 flex flex-col items-center justify-center text-center space-y-4 bg-card border border-dashed border-border rounded-3xl">
                  <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center">
                    <Library className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-foreground">
                      لم يتم العثور على كتب مطابقة
                    </h3>
                    <p className="text-sm text-muted-foreground max-w-md">
                      جرّب تغيير كلمات البحث أو إعادة ضبط التصنيف والمؤلف لعرض كافة الكتب المتاحة.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={resetAllFilters}
                    className="rounded-full px-6 font-bold"
                  >
                    عرض جميع الكتب
                  </Button>
                </div>
              ) : viewMode === 'detailed' ? (
                /* ── HYPEBOOKS-INSPIRED 2-COLUMN DETAILED CARDS ── */
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                  {paginatedBooks.map((book, idx) => {
                    const isFav = favorites.includes(book.id);
                    const progress = readingProgress[book.id];
                    const cat = getBookCategory(book);
                    const author = getBookAuthor(book);
                    const isTopFeatured = idx < 2 && currentPage === 1 && !hasActiveFilters;

                    return (
                      <article
                        key={book.id}
                        className="group relative flex gap-4 sm:gap-5 p-4 rounded-2xl bg-card border border-border hover:border-primary/40 hover:shadow-lg transition-all duration-300"
                      >
                        {/* Cover (Right side in RTL) */}
                        <div className="relative w-28 sm:w-36 aspect-[3/4] rounded-xl overflow-hidden bg-muted shrink-0 shadow-md border border-border/60">
                          <BookCover
                            src={book.imageUrl}
                            title={book.title}
                            author={author}
                            category={cat}
                          />

                          {/* Corner Ribbon Tag (Hypebooks Best Seller style) */}
                          {(progress || isTopFeatured) && (
                            <div
                              className={cn(
                                'absolute top-2.5 right-0 px-2.5 py-0.5 rounded-l-full text-[10px] font-black shadow-md',
                                progress
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-amber-500 text-amber-950'
                              )}
                            >
                              {progress ? `ص ${progress}` : 'مختار'}
                            </div>
                          )}
                        </div>

                        {/* Details (Left side in RTL) */}
                        <div className="flex-1 min-w-0 flex flex-col justify-between text-right py-0.5">
                          <div className="space-y-1.5">
                            <span className="inline-block text-[11px] font-bold text-primary">
                              {cat}
                            </span>

                            <h3 className="text-base sm:text-lg font-black font-headline text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                              {book.title}
                            </h3>

                            <p className="text-xs font-medium text-muted-foreground line-clamp-1">
                              {author}
                            </p>

                            {/* 5-star editorial indicator */}
                            <div className="flex items-center gap-1 pt-0.5" aria-hidden="true">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className="w-3.5 h-3.5 fill-amber-400 text-amber-400"
                                />
                              ))}
                              <span className="text-[11px] font-bold text-muted-foreground mr-1.5">
                                نسخة PDF رقمية
                              </span>
                            </div>

                            {book.description && (
                              <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed pt-1">
                                {book.description}
                              </p>
                            )}
                          </div>

                          {/* Bottom Action Row (Hypebooks Pill CTA + Heart) */}
                          <div className="flex flex-wrap items-center gap-2 pt-3 mt-2 border-t border-border/50">
                            <BookReaderDialog
                              book={book}
                              progress={progress}
                              isFav={isFav}
                              toggleFavorite={toggleFavorite}
                              updateProgress={updateProgress}
                              trigger={
                                <Button
                                  size="sm"
                                  className="rounded-full px-5 h-9 font-bold text-xs gap-1.5 bg-foreground text-background hover:bg-primary hover:text-primary-foreground transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>{progress ? 'متابعة القراءة' : 'اقرأ الآن'}</span>
                                </Button>
                              }
                            />

                            {book.pdfUrl && (
                              <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="rounded-full h-9 px-3.5 font-bold text-xs gap-1.5"
                              >
                                <a
                                  href={book.pdfUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                >
                                  <Download className="w-3.5 h-3.5 text-primary" />
                                  <span>تحميل</span>
                                </a>
                              </Button>
                            )}

                            <button
                              onClick={() => toggleFavorite(book.id)}
                              aria-label={isFav ? 'إزالة من المحفوظات' : 'إضافة للمحفوظات'}
                              className={cn(
                                'h-9 w-9 rounded-full inline-flex items-center justify-center transition-colors border mr-auto',
                                isFav
                                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                                  : 'bg-muted/40 border-border text-muted-foreground hover:text-rose-500'
                              )}
                            >
                              <Heart className={cn('w-4 h-4', isFav && 'fill-current')} />
                            </button>

                            {isAdmin && (
                              <button
                                onClick={() => setBookToDelete(book)}
                                aria-label="حذف الكتاب"
                                className="h-9 w-9 rounded-full inline-flex items-center justify-center text-destructive hover:bg-destructive/10 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                /* ── KINDLE-INSPIRED VERTICAL SHELF GRID ── */
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-5">
                  {paginatedBooks.map((book) => {
                    const isFav = favorites.includes(book.id);
                    const progress = readingProgress[book.id];
                    const cat = getBookCategory(book);
                    const author = getBookAuthor(book);

                    return (
                      <article key={book.id} className="group flex flex-col gap-2.5 text-right">
                        <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-muted border border-border shadow-sm group-hover:shadow-xl group-hover:-translate-y-1 transition-all duration-300">
                          <BookCover
                            src={book.imageUrl}
                            title={book.title}
                            author={author}
                            category={cat}
                          />

                          {progress && (
                            <div className="absolute top-0 right-2.5 px-2 pt-1 pb-1.5 bg-primary text-primary-foreground rounded-b-lg text-[10px] font-black shadow">
                              ص {progress}
                            </div>
                          )}

                          <button
                            onClick={() => toggleFavorite(book.id)}
                            aria-label={isFav ? 'إزالة من المحفوظات' : 'إضافة للمحفوظات'}
                            className={cn(
                              'absolute top-2.5 left-2.5 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border transition-all',
                              isFav
                                ? 'bg-rose-500 text-white border-rose-400'
                                : 'bg-black/45 text-white border-white/20 opacity-0 group-hover:opacity-100'
                            )}
                          >
                            <Heart className={cn('w-3.5 h-3.5', isFav && 'fill-current')} />
                          </button>

                          {/* Hover Quick Read & Download */}
                          <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center gap-2 p-3">
                            <BookReaderDialog
                              book={book}
                              progress={progress}
                              isFav={isFav}
                              toggleFavorite={toggleFavorite}
                              updateProgress={updateProgress}
                              trigger={
                                <Button
                                  size="sm"
                                  className="w-full rounded-full font-bold text-xs gap-1.5"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>اقرأ الآن</span>
                                </Button>
                              }
                            />
                            {book.pdfUrl && (
                              <Button
                                asChild
                                size="sm"
                                variant="secondary"
                                className="w-full rounded-full font-bold text-xs gap-1.5"
                              >
                                <a
                                  href={book.pdfUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>تحميل PDF</span>
                                </a>
                              </Button>
                            )}
                            {isAdmin && (
                              <Button
                                size="icon"
                                variant="destructive"
                                onClick={() => setBookToDelete(book)}
                                className="h-8 w-8 rounded-full"
                                title="حذف الكتاب"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1 px-0.5">
                          <h3 className="text-xs sm:text-sm font-black font-headline text-foreground line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                            {book.title}
                          </h3>
                          <p className="text-[11px] text-muted-foreground line-clamp-1">{author}</p>
                          <span className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-muted/70 border border-border text-muted-foreground truncate max-w-full">
                            {cat}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* ── PAGINATION ── */}
            {totalPages > 1 && (
              <div className="flex justify-center pt-2">
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={(page) => {
                    setCurrentPage(page);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </div>
            )}

            {/* ── SECTION 3: FAMOUS AUTHORS WIDGET (Kindle-inspired) ── */}
            {!isLoading && famousAuthors.length > 0 && (
              <section className="rounded-3xl bg-card border border-border p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <h2 className="text-base font-black font-headline text-foreground">
                      أبرز المؤلفين والعلماء
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      اضغط على اسم المؤلف لتصفية كتبه في المكتبة
                    </p>
                  </div>
                  {selectedAuthor && (
                    <button
                      onClick={() => setSelectedAuthor(null)}
                      className="text-xs font-bold text-primary hover:underline"
                    >
                      عرض الكل
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {famousAuthors.map((author) => {
                    const isSelected = selectedAuthor === author.name;
                    return (
                      <button
                        key={author.name}
                        onClick={() =>
                          setSelectedAuthor(isSelected ? null : author.name)
                        }
                        className={cn(
                          'flex items-center gap-3 p-3 rounded-2xl border text-right transition-all',
                          isSelected
                            ? 'bg-primary/10 border-primary shadow-sm'
                            : 'bg-muted/30 border-border/80 hover:border-primary/40 hover:bg-muted/60'
                        )}
                      >
                        <div
                          className={cn(
                            'w-10 h-10 rounded-full flex items-center justify-center font-black text-xs shrink-0 border',
                            isSelected
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-background text-primary border-border'
                          )}
                        >
                          {getInitials(author.name)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-foreground truncate">
                            {author.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {formatArabicCount(author.count, 'كتاب', 'كتابان', 'كتب')}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>

      <DeleteConfirmationDialog
        isOpen={!!bookToDelete}
        onClose={() => setBookToDelete(null)}
        onConfirm={handleDelete}
        title="حذف الكتاب"
        description={`هل أنت متأكد من رغبتك في حذف كتاب "${bookToDelete?.title}"؟`}
      />
    </div>
  );
}
