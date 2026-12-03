"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LectureCard } from "@/components/lecture-card";
import { ChannelFilterStrip } from "@/components/channel-filter-strip";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useCollection } from "@/firebase";
import type { Lecture, Program, Series } from "@/lib/types";
import { getPlaceholderImage } from "@/lib/images";
import { Skeleton } from "@/components/ui/skeleton";
import { useMemo, useState, useEffect, Suspense } from "react";
import dynamic from "next/dynamic";
import { Search, Sparkles, Clapperboard, Clock, ListVideo, Filter, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Fuse from "fuse.js";
import { normalizeArabic, cn } from "@/lib/utils";
import { Pagination } from "@/components/pagination";
import { motion } from "framer-motion";

const LecturePageClient = dynamic(() => import("./[slug]/LecturePageClient"), {
  ssr: false,
  loading: () => <LecturesFallbackSkeleton />,
});

const ITEMS_PER_PAGE = 12;

function LecturesListPageClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentPage = Number(searchParams.get("page")) || 1;
  const seriesFilter = searchParams.get("series");
  const programFilter = searchParams.get("program");
  const formatFilter = searchParams.get("type") || "all";
  const sortOrder = searchParams.get("sort") || "newest";
  const [searchTerm, setSearchTerm] = useState("");

  // Stage 1: Fetch the newest 24 lectures immediately for fast initial render
  const { data: initialLectures, isLoading: initialLoading } = useCollection<Lecture>("lectures", {
    orderBy: ["createdAt", "desc"],
    limit: 24,
    once: true,
  });

  // Stage 2: Load the full archive silently after initial paint (or immediately when filtering/searching)
  const [loadFullArchive, setLoadFullArchive] = useState(false);
  useEffect(() => {
    if (loadFullArchive) return;
    if (
      searchTerm.trim() ||
      seriesFilter ||
      programFilter ||
      formatFilter !== "all" ||
      currentPage > 2 ||
      sortOrder !== "newest"
    ) {
      setLoadFullArchive(true);
      return;
    }
    if (!initialLoading) {
      const timer = setTimeout(() => setLoadFullArchive(true), 120);
      return () => clearTimeout(timer);
    }
  }, [initialLoading, loadFullArchive, searchTerm, seriesFilter, programFilter, formatFilter, currentPage, sortOrder]);

  const { data: fullLectures } = useCollection<Lecture>(loadFullArchive ? "lectures" : null, {
    orderBy: ["createdAt", "desc"],
    once: true,
  });

  const allLectures = fullLectures ?? initialLectures;
  const lecturesLoading = initialLoading && !allLectures;

  const { data: allSeries } = useCollection<Series>("series", {
    orderBy: ["title", "asc"],
    once: true,
  });
  const { data: allPrograms } = useCollection<Program>("programs", {
    orderBy: ["followerCount", "desc"],
    once: true,
  });

  const selectedProgram = useMemo(() => {
    if (!programFilter || !allPrograms) return null;
    return (
      allPrograms.find((p) => p.id === programFilter || p.slug === programFilter) ||
      null
    );
  }, [allPrograms, programFilter]);

  const programImageMap = useMemo(() => {
    const map: Record<string, string | undefined> = {};
    for (const p of allPrograms || []) {
      map[p.id] = p.imageUrl || getPlaceholderImage(p.imageId)?.imageUrl;
    }
    return map;
  }, [allPrograms]);

  const channelSeriesIds = useMemo(() => {
    if (!selectedProgram || !allLectures) return null;
    const ids = new Set<string>();
    for (const l of allLectures) {
      const matchesChannel =
        l.programId === selectedProgram.id ||
        (selectedProgram.slug && l.programSlug === selectedProgram.slug) ||
        l.programName === selectedProgram.name;
      if (matchesChannel && l.seriesId) {
        ids.add(l.seriesId);
      }
    }
    return ids;
  }, [selectedProgram, allLectures]);

  const availableSeries = useMemo(() => {
    if (!allSeries) return [];
    if (!selectedProgram) return allSeries;
    return allSeries.filter(
      (s) =>
        s.programId === selectedProgram.id ||
        s.programName === selectedProgram.name ||
        (channelSeriesIds && channelSeriesIds.has(s.id))
    );
  }, [allSeries, selectedProgram, channelSeriesIds]);

  const handleFilterChange = (
    type: "series" | "sort" | "program" | "type",
    value: string | null
  ) => {
    const current = new URLSearchParams(Array.from(searchParams.entries()));
    current.set("page", "1");

    if (type === "program") {
      current.delete("series");
    }

    if (!value || value === "all") {
      current.delete(type);
    } else {
      current.set(type, value);
    }

    const search = current.toString();
    const query = search ? `?${search}` : "";
    router.push(`${pathname}${query}`);
  };

  const resetAllFilters = () => {
    setSearchTerm("");
    const current = new URLSearchParams(Array.from(searchParams.entries()));
    current.delete("series");
    current.delete("program");
    current.delete("type");
    current.set("page", "1");
    const search = current.toString();
    router.push(search ? `${pathname}?${search}` : pathname);
  };

  const handlePageChange = (page: number) => {
    const current = new URLSearchParams(Array.from(searchParams.entries()));
    current.set("page", page.toString());
    const search = current.toString();
    const query = search ? `?${search}` : "";
    window.scrollTo({ top: 0, behavior: "smooth" });
    router.push(`${pathname}${query}`, { scroll: false });
  };

  const totalHours = useMemo(() => {
    if (!allLectures) return 0;
    const totalSec = allLectures.reduce((acc, l) => acc + (l.duration || 0), 0);
    return Math.max(1, Math.round(totalSec / 3600));
  }, [allLectures]);

  const filteredLectures = useMemo(() => {
    if (!allLectures) return [];

    let lectures = [...allLectures];

    if (selectedProgram) {
      lectures = lectures.filter(
        (l) =>
          l.programId === selectedProgram.id ||
          (selectedProgram.slug && l.programSlug === selectedProgram.slug) ||
          l.programName === selectedProgram.name
      );
    }

    if (seriesFilter && seriesFilter !== "all") {
      lectures = lectures.filter((l) => l.seriesId === seriesFilter);
    }

    if (formatFilter === "long") {
      lectures = lectures.filter((l) => (l.duration || 0) > 180);
    } else if (formatFilter === "shorts") {
      lectures = lectures.filter((l) => (l.duration || 0) > 0 && (l.duration || 0) <= 180);
    }

    if (searchTerm.trim()) {
      const fuseOptions = {
        includeScore: false,
        keys: ["title", "description", "programName", "seriesTitle"],
        threshold: 0.4,
        ignoreLocation: true,
        getFn: (obj: any, path: string | string[]) => {
          const keys = Array.isArray(path) ? path : path.split(".");
          let value = obj;
          for (const key of keys) {
            if (value == null) break;
            value = value[key];
          }
          if (typeof value === "string") return normalizeArabic(value);
          return value;
        },
      };
      const fuse = new Fuse(lectures, fuseOptions);
      lectures = fuse.search(normalizeArabic(searchTerm)).map((result) => result.item);
    }

    lectures.sort((a, b) => {
      const parseDate = (ts: any): Date => {
        if (!ts) return new Date(0);
        if (typeof ts.toDate === "function") return ts.toDate();
        if (typeof ts.seconds === "number") return new Date(ts.seconds * 1000);
        if (typeof ts._seconds === "number") return new Date(ts._seconds * 1000);
        const d = new Date(ts);
        return isNaN(d.getTime()) ? new Date(0) : d;
      };
      const dateA = parseDate(a.publishedAt || a.createdAt);
      const dateB = parseDate(b.publishedAt || b.createdAt);

      switch (sortOrder) {
        case "oldest":
          return dateA.getTime() - dateB.getTime();
        case "most_popular":
          return (b.youtubeViewCount ?? b.viewCount ?? 0) - (a.youtubeViewCount ?? a.viewCount ?? 0);
        case "alphabetical":
          return a.title.localeCompare(b.title, "ar");
        case "newest":
        default:
          return dateB.getTime() - dateA.getTime();
      }
    });

    return lectures;
  }, [allLectures, selectedProgram, seriesFilter, formatFilter, sortOrder, searchTerm]);

  const totalPages = Math.ceil(filteredLectures.length / ITEMS_PER_PAGE);
  const lecturesForPage = filteredLectures.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const isLoading = lecturesLoading;

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
      selectedProgram ||
      (seriesFilter && seriesFilter !== "all") ||
      formatFilter !== "all"
  );

  return (
    <div className="min-h-screen pb-20" dir="rtl">
      <div className="container mx-auto px-3 sm:px-6 pt-6 md:pt-10 space-y-8">
        {/* ── 1. BENTO SPOTLIGHT HEADER ── */}
        <header className="bento-spotlight p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 relative z-10">
            <div className="bento-lime-pill inline-flex items-center gap-2 px-3.5 py-1 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>مكتبة وقفة الصوتية والمرئية</span>
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black font-headline text-white tracking-tight">
              مكتبة <span className="text-[#BFEF45]">المحاضرات</span>
            </h1>
            <p className="text-sm md:text-base text-white/80 max-w-2xl leading-relaxed">
              تصفح جميع الدروس العلمية والمحاضرات الصوتية والمرئية لنخبة من العلماء والدعاة.
            </p>
          </div>

          {/* Live Stats Pills */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold relative z-10 tabular-nums">
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-white backdrop-blur-md">
              <Clapperboard className="w-4 h-4 text-[#BFEF45]" />
              <span>{allLectures?.length || 0} محاضرة</span>
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-white backdrop-blur-md">
              <ListVideo className="w-4 h-4 text-[#BFEF45]" />
              <span>{allSeries?.length || 0} سلسلة</span>
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-white backdrop-blur-md">
              <Clock className="w-4 h-4 text-[#BFEF45]" />
              <span>{totalHours}+ ساعة علم</span>
            </div>
          </div>
        </header>

        {/* ── 2. SEARCH & FILTER TOOLBAR ── */}
        <section className="bento-card p-4 sm:p-5 space-y-3">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 lg:max-w-md">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="ابحث عن محاضرة بالاسم أو المضمون..."
                className="pr-10 pl-9 h-11 bg-background border-border rounded-xl text-sm font-medium text-right"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  aria-label="مسح البحث"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Filters & Sort */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Series Select */}
              <div className="relative w-full sm:w-60">
                <Filter className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10 pointer-events-none" />
                <Select
                  onValueChange={(value) => handleFilterChange("series", value)}
                  value={seriesFilter || "all"}
                >
                  <SelectTrigger className="h-11 pr-9 bg-background border-border rounded-xl text-sm font-semibold">
                    <SelectValue placeholder="فلترة حسب السلسلة" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">
                      {selectedProgram
                        ? `كل سلاسل القناة (${availableSeries.length})`
                        : "كل السلاسل"}
                    </SelectItem>
                    {availableSeries.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Video Format Filter (Long Videos vs Shorts) */}
              <div className="flex items-center gap-1 p-1 bg-muted/60 border border-border rounded-full overflow-x-auto no-scrollbar">
                {[
                  { value: "all", label: "الكل" },
                  { value: "long", label: "فيديوهات طويلة" },
                  { value: "shorts", label: "شورتس" },
                ].map((opt) => {
                  const isActive = formatFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleFilterChange("type", opt.value)}
                      className={cn(
                        "px-3.5 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap",
                        isActive
                          ? "bento-lime-pill shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Sort Segmented Control */}
              <div className="flex items-center gap-1 p-1 bg-muted/60 border border-border rounded-full overflow-x-auto no-scrollbar">
                {[
                  { value: "newest", label: "الأحدث" },
                  { value: "most_popular", label: "الأكثر مشاهدة" },
                  { value: "oldest", label: "الأقدم" },
                ].map((option) => {
                  const isActive = sortOrder === option.value;
                  return (
                    <button
                      key={option.value}
                      onClick={() => handleFilterChange("sort", option.value)}
                      className={cn(
                        "relative px-4 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap flex-1 sm:flex-none text-center",
                        isActive
                          ? "text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="activeSortTab"
                          className="absolute inset-0 bg-primary rounded-full shadow-sm"
                          transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        />
                      )}
                      <span className="relative z-10">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Filters Bar */}
          {hasActiveFilters && (
            <div className="flex items-center justify-between pt-2 border-t border-border/50 text-xs text-muted-foreground">
              <span>
                عرض <strong className="text-foreground">{filteredLectures.length}</strong> محاضرة مطابقة
                {selectedProgram ? ` في قناة ${selectedProgram.name}` : ""}
              </span>
              <button
                onClick={resetAllFilters}
                className="text-primary font-bold hover:underline flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>إعادة ضبط الفلاتر</span>
              </button>
            </div>
          )}
        </section>

        {/* ── 2.5. CHANNEL TILES FILTER BAR ── */}
        {allPrograms && allPrograms.length > 0 && (
          <section className="pt-1">
            <ChannelFilterStrip
              programs={allPrograms}
              selectedProgramId={selectedProgram?.id || null}
              onSelectProgram={(programId) => handleFilterChange("program", programId)}
              totalCount={allLectures?.length || 0}
              hintText="اضغط على صورة القناة لعرض فيديوهاتها:"
            />
          </section>
        )}

        {/* ── 3. LECTURES GRID ── */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="bento-card p-3 space-y-3">
                <Skeleton className="w-full aspect-video rounded-2xl" />
                <div className="space-y-2 px-1 pb-1">
                  <Skeleton className="h-4 w-4/5 rounded-lg" />
                  <Skeleton className="h-3 w-1/2 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : lecturesForPage.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {lecturesForPage.map((lecture, index) => (
              <LectureCard
                key={lecture.id}
                lecture={lecture}
                index={index}
                programImageUrl={lecture.programId ? programImageMap[lecture.programId] : undefined}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-card/50 border border-dashed border-border rounded-3xl space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-muted flex items-center justify-center">
              <Search className="h-7 w-7 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <p className="text-lg font-bold text-foreground">لا توجد محاضرات تطابق بحثك</p>
              <p className="text-sm text-muted-foreground">جرّب تغيير كلمات البحث أو إزالة الفلتر المحدد.</p>
            </div>
            <Button
              variant="outline"
              onClick={resetAllFilters}
              className="rounded-xl font-bold"
            >
              إعادة ضبط الفلاتر
            </Button>
          </div>
        )}

        {/* ── 4. PAGINATION ── */}
        {totalPages > 1 && (
          <div className="flex justify-center pt-4">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function LecturesFallbackSkeleton() {
  return (
    <div className="container mx-auto px-3 sm:px-6 pt-6 md:pt-10 space-y-8" dir="rtl">
      <Skeleton className="w-full h-44 rounded-[28px]" />
      <Skeleton className="w-full h-24 rounded-3xl" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="w-full h-60 rounded-3xl" />
        ))}
      </div>
    </div>
  );
}

function LecturesRouterGate() {
  const pathname = usePathname();
  const pathParts = pathname.split("/").filter(Boolean);
  if (pathParts.length > 1) {
    return <LecturePageClient />;
  }
  return <LecturesListPageClient />;
}

export default function LecturesPage() {
  return (
    <Suspense fallback={<LecturesFallbackSkeleton />}>
      <LecturesRouterGate />
    </Suspense>
  );
}
