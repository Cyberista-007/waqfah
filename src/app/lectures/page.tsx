"use client";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LectureCard } from "@/components/lecture-card";
import { ChannelFilterStrip } from "@/components/channel-filter-strip";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useCollection } from "@/firebase";
import type { Lecture, Program, Series } from "@/lib/types";
import { getPlaceholderImage } from "@/lib/images";
import { Skeleton } from "@/components/ui/skeleton";
import { useMemo, useState, Suspense } from "react";
import dynamic from "next/dynamic";
import { Search, Sparkles, Clapperboard, Clock, ListVideo, Filter, X, Check, ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Fuse from "fuse.js";
import { normalizeArabic, cn, isShortLecture } from "@/lib/utils";
import { Pagination } from "@/components/pagination";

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
  const formatFilter = searchParams.get("type") === "shorts" ? "shorts" : "long";
  const sortOrder = searchParams.get("sort") || "newest";
  const [searchTerm, setSearchTerm] = useState("");
  const [isSeriesOpen, setIsSeriesOpen] = useState(false);
  const [seriesSearch, setSeriesSearch] = useState("");

  const { data: allSeries } = useCollection<Series>("series", {
    orderBy: ["title", "asc"],
    limit: 200,
    once: true,
  });
  const { data: allPrograms } = useCollection<Program>("programs", {
    orderBy: ["followerCount", "desc"],
    limit: 100,
    once: true,
  });

  const selectedProgram = useMemo(() => {
    if (!programFilter || !allPrograms) return null;
    return (
      allPrograms.find((p) => p.id === programFilter || p.slug === programFilter) ||
      null
    );
  }, [allPrograms, programFilter]);

  const [archiveExpanded, setArchiveExpanded] = useState(false);

  const lectureQueryOptions = useMemo(() => {
    if (selectedProgram) {
      return {
        where: ["programId", "==", selectedProgram.id] as [string, "==", string],
        limit: 250,
        once: true,
      };
    }
    if (seriesFilter && seriesFilter !== "all") {
      return {
        where: ["seriesId", "==", seriesFilter] as [string, "==", string],
        limit: 250,
        once: true,
      };
    }
    if (archiveExpanded || searchTerm.trim() || formatFilter === "shorts" || sortOrder !== "newest") {
      return {
        orderBy: ["createdAt", "desc"] as [string, "desc"],
        limit: archiveExpanded ? 600 : 250,
        once: true,
      };
    }
    const pageLimit = Math.max(36, (currentPage + 1) * ITEMS_PER_PAGE);
    return {
      orderBy: ["createdAt", "desc"] as [string, "desc"],
      limit: pageLimit,
      once: true,
    };
  }, [selectedProgram, seriesFilter, archiveExpanded, searchTerm, formatFilter, sortOrder, currentPage]);

  const { data: allLectures, isLoading: lecturesLoading } = useCollection<Lecture>(
    "lectures",
    lectureQueryOptions
  );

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

  const baseLectures = useMemo(() => {
    if (!allLectures) return [];

    let lectures = allLectures;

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
      lectures = lectures.filter((l) => !isShortLecture(l));
    } else if (formatFilter === "shorts") {
      lectures = lectures.filter((l) => isShortLecture(l));
    }

    return lectures;
  }, [allLectures, selectedProgram, seriesFilter, formatFilter]);

  const lectureFuse = useMemo(() => {
    if (!baseLectures.length) return null;
    return new Fuse(baseLectures, {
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
    });
  }, [baseLectures]);

  const filteredLectures = useMemo(() => {
    let lectures =
      searchTerm.trim() && lectureFuse
        ? lectureFuse.search(normalizeArabic(searchTerm)).map((result) => result.item)
        : [...baseLectures];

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
  }, [baseLectures, lectureFuse, sortOrder, searchTerm]);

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
      formatFilter === "shorts"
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
              {/* Elegant Series Picker */}
              <Popover open={isSeriesOpen} onOpenChange={setIsSeriesOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="h-11 w-full sm:w-64 px-3.5 rounded-xl bg-background border border-border hover:border-primary/50 transition-colors flex items-center justify-between gap-2 text-sm font-semibold text-foreground cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <ListVideo className="h-4 w-4 text-primary shrink-0" />
                      <span className="truncate">
                        {seriesFilter && seriesFilter !== "all"
                          ? availableSeries.find((s) => s.id === seriesFilter)?.title || "سلسلة مختارة"
                          : selectedProgram
                            ? `كل سلاسل القناة (${availableSeries.length})`
                            : "كل السلاسل"}
                      </span>
                    </span>
                    <ChevronDown className={cn("h-4 w-4 text-muted-foreground shrink-0 transition-transform", isSeriesOpen && "rotate-180")} />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  sideOffset={8}
                  dir="rtl"
                  className="w-[300px] sm:w-[340px] p-2.5 rounded-2xl border-border bg-popover text-popover-foreground shadow-2xl space-y-2"
                >
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={seriesSearch}
                      onChange={(e) => setSeriesSearch(e.target.value)}
                      placeholder="ابحث عن سلسلة..."
                      className="h-9 pr-8 pl-3 rounded-xl text-xs bg-muted/50 border-border"
                    />
                  </div>
                  <ScrollArea className="max-h-64 pr-1" dir="rtl">
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          handleFilterChange("series", "all");
                          setIsSeriesOpen(false);
                        }}
                        className={cn(
                          "w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-colors text-right cursor-pointer",
                          !seriesFilter || seriesFilter === "all"
                            ? "bg-primary/15 text-primary"
                            : "text-foreground hover:bg-muted"
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <Filter className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {selectedProgram
                              ? `كل سلاسل القناة (${availableSeries.length})`
                              : "كل السلاسل"}
                          </span>
                        </span>
                        {(!seriesFilter || seriesFilter === "all") && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>

                      {availableSeries
                        .filter((s) =>
                          !seriesSearch.trim() ||
                          normalizeArabic(s.title.toLowerCase()).includes(normalizeArabic(seriesSearch.toLowerCase()))
                        )
                        .map((s) => {
                          const isSelected = seriesFilter === s.id;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                handleFilterChange("series", s.id);
                                setIsSeriesOpen(false);
                              }}
                              className={cn(
                                "w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors text-right cursor-pointer",
                                isSelected
                                  ? "bg-primary/15 text-primary font-bold"
                                  : "text-foreground/85 hover:bg-muted hover:text-foreground"
                              )}
                            >
                              <span className="flex items-center gap-2 min-w-0 flex-1">
                                <span className={cn("w-2 h-2 rounded-full shrink-0", isSelected ? "bg-primary" : "bg-muted-foreground/40")} />
                                <span className="truncate">{s.title}</span>
                              </span>
                              <span className="flex items-center gap-1.5 shrink-0">
                                {typeof s.lectureCount === "number" && s.lectureCount > 0 && (
                                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground tabular-nums">
                                    {s.lectureCount}
                                  </span>
                                )}
                                {isSelected && <Check className="w-3.5 h-3.5 text-primary" />}
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  </ScrollArea>
                </PopoverContent>
              </Popover>

              {/* Video Format Filter (Videos vs Shorts) */}
              <div className="flex items-center gap-1 p-1 bg-muted/60 border border-border rounded-full overflow-x-auto no-scrollbar shrink-0">
                {[
                  { value: "long", label: "الفيديوهات" },
                  { value: "shorts", label: "شورتس" },
                ].map((opt) => {
                  const isActive = formatFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleFilterChange("type", opt.value)}
                      className={cn(
                        "px-4 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap cursor-pointer",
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
                        "relative px-4 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap flex-1 sm:flex-none text-center cursor-pointer",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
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
        {(totalPages > 1 || (!archiveExpanded && (allLectures?.length || 0) >= lectureQueryOptions.limit)) && (
          <div className="flex flex-col items-center gap-4 pt-4">
            {totalPages > 1 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            )}
            {!archiveExpanded && (allLectures?.length || 0) >= lectureQueryOptions.limit && (
              <Button
                variant="outline"
                onClick={() => setArchiveExpanded(true)}
                className="rounded-full px-7 h-10 text-xs sm:text-sm font-bold"
              >
                تحميل المزيد من أرشيف المحاضرات
              </Button>
            )}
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
