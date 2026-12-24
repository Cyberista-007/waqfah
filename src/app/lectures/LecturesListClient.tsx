"use client";

import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import Fuse from "fuse.js";
import {
  Search,
  Sparkles,
  Clapperboard,
  Clock,
  ListVideo,
  Filter,
  X,
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  Shuffle,
  EyeOff,
  Tag,
  Calendar,
  HelpCircle,
} from "lucide-react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LectureCard } from "@/components/lecture-card";
import { LectureEditorialCard } from "@/components/lecture-editorial-card";
import { ChannelFilterStrip } from "@/components/channel-filter-strip";
import { Pagination } from "@/components/pagination";
import { useCollection, useUser } from "@/firebase";
import { getPlaceholderImage } from "@/lib/images";
import { normalizeArabic, cn, isShortLecture } from "@/lib/utils";
import type { Lecture, ListenHistoryItem, Program, Series } from "@/lib/types";

const LecturePageClient = dynamic(() => import("./[slug]/LecturePageClient"), {
  ssr: false,
  loading: () => <LecturesFallbackSkeleton />,
});

const ITEMS_PER_PAGE = 12;

type DurationBucket = "all" | "short" | "medium" | "long";
type FormatFilter = "all" | "long" | "shorts";
type KindFilter = "all" | "lessons" | "qa";
type ViewMode = "grid" | "list";

function isQALecture(lecture: Lecture): boolean {
  if (lecture.kind === "qa") return true;
  if (lecture.kind === "lecture") return false;
  const hay = `${lecture.title || ""} ${lecture.topic || ""} ${lecture.seriesTitle || ""}`;
  return /أسئلة\s+وأجوبة|اسئلة\s+واجوبة|سؤال\s+وجواب|فتوى|فتاوى|س\/ج|Q\s*&\s*A|؟/i.test(hay);
}

interface LecturesListClientProps {
  initialLectures: Lecture[];
  initialSeries: Series[];
  initialPrograms: Program[];
}

function parseTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof (ts as { toDate?: () => Date }).toDate === "function") {
    return (ts as { toDate: () => Date }).toDate().getTime();
  }
  const obj = ts as { seconds?: number; _seconds?: number };
  if (typeof obj.seconds === "number") return obj.seconds * 1000;
  if (typeof obj._seconds === "number") return obj._seconds * 1000;
  const d = new Date(ts as string | number | Date);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

export function LecturesFallbackSkeleton() {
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

function LecturesListInner({
  initialLectures,
  initialSeries,
  initialPrograms,
}: LecturesListClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useUser();

  const currentPage = Number(searchParams.get("page")) || 1;
  const seriesFilter = searchParams.get("series");
  const programFilter = searchParams.get("program");
  const topicFilter = searchParams.get("topic") || "all";
  const durationFilter = (searchParams.get("duration") as DurationBucket) || "all";
  const yearFilter = searchParams.get("year") || "all";
  const rawKind = searchParams.get("kind");
  const kindFilter: KindFilter =
    rawKind === "qa" ? "qa" : rawKind === "lessons" ? "lessons" : "all";
  const rawType = searchParams.get("type");
  const formatFilter: FormatFilter =
    rawType === "shorts" ? "shorts" : rawType === "all" ? "all" : "long";
  const sortOrder = searchParams.get("sort") || "newest";
  const urlQuery = searchParams.get("q") || "";

  const [searchInput, setSearchInput] = useState(urlQuery);
  const deferredSearch = useDeferredValue(searchInput);
  const [isSeriesOpen, setIsSeriesOpen] = useState(false);
  const [seriesSearch, setSeriesSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [listColumns, setListColumns] = useState<2 | 3>(2);
  const [hideWatched, setHideWatched] = useState(false);
  const [archiveExpanded, setArchiveExpanded] = useState(false);

  // Sync local search input when browser Back/Forward changes ?q=
  useEffect(() => {
    setSearchInput(urlQuery);
  }, [urlQuery]);

  // Persist ?q= into URL cleanly with 350ms debounce
  const isFirstUrlSync = useRef(true);
  useEffect(() => {
    if (isFirstUrlSync.current) {
      isFirstUrlSync.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const normalized = searchInput.trim();
      if (normalized === urlQuery.trim()) return;
      const params = new URLSearchParams(Array.from(searchParams.entries()));
      params.set("page", "1");
      if (normalized) {
        params.set("q", normalized);
      } else {
        params.delete("q");
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, urlQuery, pathname, router, searchParams]);

  // Restore saved viewMode & columns preferences
  useEffect(() => {
    try {
      const saved = localStorage.getItem("waqfah_lectures_view");
      if (saved === "grid" || saved === "list") setViewMode(saved);
      const savedCols = localStorage.getItem("waqfah_lectures_list_cols");
      if (savedCols === "2" || savedCols === "3") setListColumns(Number(savedCols) as 2 | 3);
    } catch {
      // ignore
    }
  }, []);

  const handleListColumnsChange = (cols: 2 | 3) => {
    setListColumns(cols);
    try {
      localStorage.setItem("waqfah_lectures_list_cols", String(cols));
    } catch {
      // ignore
    }
  };

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem("waqfah_lectures_view", mode);
    } catch {
      // ignore
    }
  };

  // Client collections: only query Firestore when SSR data was empty OR when expanding/filtering beyond initial batch
  const needsClientMetaFallback = initialSeries.length === 0 || initialPrograms.length === 0;
  const { data: clientSeries } = useCollection<Series>(
    needsClientMetaFallback ? "series" : null,
    useMemo(() => ({ orderBy: ["title", "asc"] as [string, "asc"], limit: 200, once: true }), [])
  );
  const { data: clientPrograms } = useCollection<Program>(
    needsClientMetaFallback ? "programs" : null,
    useMemo(() => ({ orderBy: ["followerCount", "desc"] as [string, "desc"], limit: 100, once: true }), [])
  );

  const allSeries = useMemo(
    () => (initialSeries.length > 0 ? initialSeries : clientSeries || []),
    [initialSeries, clientSeries]
  );
  const allPrograms = useMemo(
    () => (initialPrograms.length > 0 ? initialPrograms : clientPrograms || []),
    [initialPrograms, clientPrograms]
  );

  const selectedProgram = useMemo(() => {
    if (!programFilter || allPrograms.length === 0) return null;
    return allPrograms.find((p) => p.id === programFilter || p.slug === programFilter) || null;
  }, [allPrograms, programFilter]);

  const shouldQueryLecturesClient = Boolean(
    initialLectures.length === 0 ||
      archiveExpanded ||
      selectedProgram ||
      (seriesFilter && seriesFilter !== "all") ||
      deferredSearch.trim().length > 0 ||
      formatFilter !== "long" ||
      topicFilter !== "all" ||
      durationFilter !== "all" ||
      yearFilter !== "all" ||
      kindFilter !== "all" ||
      sortOrder !== "newest" ||
      currentPage > 3
  );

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
    if (
      archiveExpanded ||
      deferredSearch.trim() ||
      formatFilter !== "long" ||
      topicFilter !== "all" ||
      durationFilter !== "all" ||
      yearFilter !== "all" ||
      kindFilter !== "all" ||
      sortOrder !== "newest"
    ) {
      return {
        orderBy: ["createdAt", "desc"] as [string, "desc"],
        limit: archiveExpanded ? 600 : 250,
        once: true,
      };
    }
    return {
      orderBy: ["createdAt", "desc"] as [string, "desc"],
      limit: Math.max(48, (currentPage + 1) * ITEMS_PER_PAGE),
      once: true,
    };
  }, [
    selectedProgram,
    seriesFilter,
    archiveExpanded,
    deferredSearch,
    formatFilter,
    topicFilter,
    durationFilter,
    yearFilter,
    kindFilter,
    sortOrder,
    currentPage,
  ]);

  const { data: fetchedLectures, isLoading: clientLecturesLoading } = useCollection<Lecture>(
    shouldQueryLecturesClient ? "lectures" : null,
    lectureQueryOptions
  );

  // Merge SSR initial lectures cleanly so UI never flashes blank during expanded fetches
  const allLectures = useMemo(() => {
    if (fetchedLectures && fetchedLectures.length > 0) return fetchedLectures;
    return initialLectures;
  }, [fetchedLectures, initialLectures]);

  const listenHistoryPath = user ? `users/${user.uid}/listenHistory` : null;
  const { data: listenHistory } = useCollection<ListenHistoryItem>(
    listenHistoryPath,
    useMemo(() => ({ orderBy: ["lastListened", "desc"], limit: 200, once: true }), [])
  );

  const watchedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const h of listenHistory || []) {
      const done =
        (h as { completed?: boolean }).completed ||
        (h.duration > 0 && h.position >= h.duration * 0.9);
      if (done) ids.add(h.lectureId || h.id);
    }
    return ids;
  }, [listenHistory]);

  const programImageMap = useMemo(() => {
    const map: Record<string, string | undefined> = {};
    for (const p of allPrograms) {
      map[p.id] = p.imageUrl || getPlaceholderImage(p.imageId)?.imageUrl;
    }
    return map;
  }, [allPrograms]);

  const channelSeriesIds = useMemo(() => {
    if (!selectedProgram || allLectures.length === 0) return null;
    const ids = new Set<string>();
    for (const l of allLectures) {
      const matchesChannel =
        l.programId === selectedProgram.id ||
        (selectedProgram.slug && l.programSlug === selectedProgram.slug) ||
        l.programName === selectedProgram.name;
      if (matchesChannel && l.seriesId) ids.add(l.seriesId);
    }
    return ids;
  }, [selectedProgram, allLectures]);

  const availableSeries = useMemo(() => {
    if (!selectedProgram) return allSeries;
    return allSeries.filter(
      (s) =>
        s.programId === selectedProgram.id ||
        s.programName === selectedProgram.name ||
        (channelSeriesIds && channelSeriesIds.has(s.id))
    );
  }, [allSeries, selectedProgram, channelSeriesIds]);

  const availableTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of allLectures) {
      const tp = l.topic?.trim();
      if (tp) counts.set(tp, (counts.get(tp) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [allLectures]);

  const availableYears = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of allLectures) {
      const ms = parseTimestampMs(l.publishedAt || l.createdAt);
      if (ms > 0) {
        const yr = String(new Date(ms).getFullYear());
        counts.set(yr, (counts.get(yr) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([year, count]) => ({ year, count }))
      .sort((a, b) => Number(b.year) - Number(a.year));
  }, [allLectures]);

  const updateParam = (
    key: "series" | "sort" | "program" | "type" | "topic" | "duration" | "year" | "kind",
    value: string | null
  ) => {
    const current = new URLSearchParams(Array.from(searchParams.entries()));
    current.set("page", "1");
    if (key === "program") current.delete("series");
    if (!value || value === "all") {
      current.delete(key);
    } else {
      current.set(key, value);
    }
    const qs = current.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const resetAllFilters = () => {
    setSearchInput("");
    setHideWatched(false);
    const current = new URLSearchParams(Array.from(searchParams.entries()));
    current.delete("series");
    current.delete("program");
    current.delete("type");
    current.delete("topic");
    current.delete("duration");
    current.delete("year");
    current.delete("kind");
    current.delete("q");
    current.set("page", "1");
    const qs = current.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handlePageChange = (page: number) => {
    const current = new URLSearchParams(Array.from(searchParams.entries()));
    current.set("page", page.toString());
    const qs = current.toString();
    window.scrollTo({ top: 0, behavior: "smooth" });
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const totalHours = useMemo(() => {
    if (allLectures.length === 0) return 0;
    const totalSec = allLectures.reduce((acc, l) => acc + (l.duration || 0), 0);
    return Math.max(1, Math.round(totalSec / 3600));
  }, [allLectures]);

  const baseLectures = useMemo(() => {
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
    if (topicFilter !== "all") {
      lectures = lectures.filter((l) => l.topic?.trim() === topicFilter);
    }
    if (formatFilter === "long") {
      lectures = lectures.filter((l) => !isShortLecture(l));
    } else if (formatFilter === "shorts") {
      lectures = lectures.filter((l) => isShortLecture(l));
    }
    if (kindFilter === "qa") {
      lectures = lectures.filter((l) => isQALecture(l));
    } else if (kindFilter === "lessons") {
      lectures = lectures.filter((l) => !isQALecture(l));
    }
    if (yearFilter !== "all") {
      lectures = lectures.filter((l) => {
        const ms = parseTimestampMs(l.publishedAt || l.createdAt);
        return ms > 0 && String(new Date(ms).getFullYear()) === yearFilter;
      });
    }
    if (durationFilter !== "all") {
      lectures = lectures.filter((l) => {
        const d = l.duration || 0;
        if (durationFilter === "short") return d > 0 && d < 900;
        if (durationFilter === "medium") return d >= 900 && d <= 2700;
        if (durationFilter === "long") return d > 2700;
        return true;
      });
    }
    if (hideWatched && watchedIds.size > 0) {
      lectures = lectures.filter((l) => !watchedIds.has(l.id));
    }

    return lectures;
  }, [
    allLectures,
    selectedProgram,
    seriesFilter,
    topicFilter,
    formatFilter,
    kindFilter,
    yearFilter,
    durationFilter,
    hideWatched,
    watchedIds,
  ]);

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
        return typeof value === "string" ? normalizeArabic(value) : value;
      },
    });
  }, [baseLectures]);

  const filteredLectures = useMemo(() => {
    const q = deferredSearch.trim();
    const list =
      q && lectureFuse
        ? lectureFuse.search(normalizeArabic(q)).map((r) => r.item)
        : [...baseLectures];

    list.sort((a, b) => {
      switch (sortOrder) {
        case "oldest":
          return parseTimestampMs(a.publishedAt || a.createdAt) - parseTimestampMs(b.publishedAt || b.createdAt);
        case "most_popular":
          return (b.youtubeViewCount ?? b.viewCount ?? 0) - (a.youtubeViewCount ?? a.viewCount ?? 0);
        case "alphabetical":
          return (a.title || "").localeCompare(b.title || "", "ar");
        case "newest":
        default:
          return parseTimestampMs(b.publishedAt || b.createdAt) - parseTimestampMs(a.publishedAt || a.createdAt);
      }
    });

    return list;
  }, [baseLectures, lectureFuse, sortOrder, deferredSearch]);

  const totalPages = Math.ceil(filteredLectures.length / ITEMS_PER_PAGE);
  const lecturesForPage = filteredLectures.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const isLoading = allLectures.length === 0 && clientLecturesLoading;

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      selectedProgram ||
      (seriesFilter && seriesFilter !== "all") ||
      topicFilter !== "all" ||
      durationFilter !== "all" ||
      yearFilter !== "all" ||
      kindFilter !== "all" ||
      rawType === "shorts" ||
      rawType === "all" ||
      hideWatched
  );

  const handlePickRandomLecture = () => {
    const pool = filteredLectures.length > 0 ? filteredLectures : allLectures;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick?.slug) {
      router.push(`/lectures/${pick.slug}`);
    }
  };

  return (
    <div className="min-h-screen pb-20" dir="rtl">
      <div className="container mx-auto px-3 sm:px-6 pt-6 md:pt-10 space-y-6 sm:space-y-8">
        {/* ── 1. BENTO SPOTLIGHT HEADER ── */}
        <header className="bento-spotlight p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 relative z-10">
            <div className="bento-lime-pill inline-flex items-center gap-2 px-3.5 py-1 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>مكتبة وقفة الصوتية والمرئية</span>
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black font-headline text-white tracking-tight">
              مكتبة <span className="text-spotlight-accent">المحاضرات</span>
            </h1>
            <p className="text-sm md:text-base text-white/80 max-w-2xl leading-relaxed">
              تصفح جميع الدروس العلمية والمحاضرات الصوتية والمرئية لنخبة من العلماء والدعاة.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 relative z-10">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/10 border border-white/15 text-white backdrop-blur-md">
                <Clapperboard className="w-4 h-4 text-spotlight-accent" />
                <span>{filteredLectures.length} محاضرة متاحة</span>
              </div>
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/10 border border-white/15 text-white backdrop-blur-md">
                <ListVideo className="w-4 h-4 text-spotlight-accent" />
                <span>{allSeries.length} سلسلة</span>
              </div>
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/10 border border-white/15 text-white backdrop-blur-md">
                <Clock className="w-4 h-4 text-spotlight-accent" />
                <span>{totalHours}+ ساعة علم</span>
              </div>
            </div>

            {allLectures.length > 0 && (
              <Button
                type="button"
                onClick={handlePickRandomLecture}
                className="bento-lime-pill hover:opacity-95 rounded-2xl h-10 px-4 text-xs font-black gap-1.5 border-0 shadow-sm shrink-0 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>اختر لي درساً</span>
              </Button>
            )}
          </div>
        </header>

        {/* ── 2. SEARCH & SMART FILTER TOOLBAR ── */}
        <section className="bento-card p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 lg:max-w-md">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="ابحث عن محاضرة بالاسم أو المضمون..."
                className="pr-10 pl-9 h-11 bg-background border-border rounded-xl text-sm font-medium text-right"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label="مسح البحث"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Filters & View Toggle */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
              {/* Series Picker */}
              <Popover open={isSeriesOpen} onOpenChange={setIsSeriesOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="h-11 w-full sm:w-56 px-3.5 rounded-xl bg-background border border-border hover:border-primary/50 transition-colors flex items-center justify-between gap-2 text-sm font-semibold text-foreground cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <ListVideo className="h-4 w-4 text-primary shrink-0" />
                      <span className="truncate">
                        {seriesFilter && seriesFilter !== "all"
                          ? availableSeries.find((s) => s.id === seriesFilter)?.title || "سلسلة مختارة"
                          : selectedProgram
                            ? `سلاسل القناة (${availableSeries.length})`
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
                  <div
                    dir="rtl"
                    className="max-h-64 overflow-y-auto overscroll-contain pl-1 space-y-1 [scrollbar-width:thin]"
                  >
                      <button
                        type="button"
                        onClick={() => {
                          updateParam("series", "all");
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
                          <span>{selectedProgram ? `كل سلاسل القناة (${availableSeries.length})` : "كل السلاسل"}</span>
                        </span>
                        {(!seriesFilter || seriesFilter === "all") && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>

                      {availableSeries
                        .filter(
                          (s) =>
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
                                updateParam("series", s.id);
                                setIsSeriesOpen(false);
                              }}
                              className={cn(
                                "w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors text-right cursor-pointer",
                                isSelected ? "bg-primary/15 text-primary font-bold" : "text-foreground/85 hover:bg-muted hover:text-foreground"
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
                </PopoverContent>
              </Popover>

              {/* Format Filter (All | Long | Shorts) */}
              <div className="flex items-center gap-1 p-1 bg-muted/60 border border-border rounded-full overflow-x-auto no-scrollbar shrink-0">
                {[
                  { value: "long", label: "المحاضرات" },
                  { value: "shorts", label: "شورتس" },
                  { value: "all", label: "الكل" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateParam("type", opt.value)}
                    className={cn(
                      "px-3.5 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap cursor-pointer",
                      formatFilter === opt.value
                        ? "bento-lime-pill shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Sort Segmented Control (includes alphabetical) */}
              <div className="flex items-center gap-1 p-1 bg-muted/60 border border-border rounded-full overflow-x-auto no-scrollbar">
                {[
                  { value: "newest", label: "الأحدث" },
                  { value: "most_popular", label: "الأكثر مشاهدة" },
                  { value: "oldest", label: "الأقدم" },
                  { value: "alphabetical", label: "أبجدياً" },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => updateParam("sort", option.value)}
                    className={cn(
                      "px-3.5 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap cursor-pointer",
                      sortOrder === option.value
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              {/* Grid / List View Switcher */}
              <div className="flex items-center gap-1 p-1 bg-muted/60 border border-border rounded-full shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => handleViewModeChange("grid")}
                  aria-label="عرض شبكي"
                  title="عرض شبكي"
                  className={cn(
                    "p-2 rounded-full transition-colors cursor-pointer",
                    viewMode === "grid" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleViewModeChange("list")}
                  aria-label="عرض قائمة"
                  title="عرض قائمة"
                  className={cn(
                    "p-2 rounded-full transition-colors cursor-pointer",
                    viewMode === "list" ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>

              {/* 2 vs 3 Columns Toggle (Editorial List Mode) */}
              {viewMode === "list" && (
                <div className="hidden md:flex items-center gap-1 p-1 bg-muted/60 border border-border rounded-full shrink-0">
                  {([2, 3] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      onClick={() => handleListColumnsChange(cols)}
                      title={`${cols} بطاقات في الصف`}
                      className={cn(
                        "px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer",
                        listColumns === cols
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {cols === 2 ? "بطاقتان" : "3 بطاقات"}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Secondary Filter Strip: Kind (Lessons/Q&A) + Year + Duration + Topics + Hide Watched */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-border/50">
            <div className="flex flex-wrap items-center gap-2">
              {/* Kind Filter: Lessons vs Q&A */}
              <div className="inline-flex items-center gap-1 p-0.5 bg-muted/60 border border-border rounded-full">
                {[
                  { id: "all", label: "الكل" },
                  { id: "lessons", label: "محاضرات ودروس" },
                  { id: "qa", label: "أسئلة وأجوبة" },
                ].map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => updateParam("kind", k.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1",
                      kindFilter === k.id
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {k.id === "qa" && <HelpCircle className="w-3 h-3" />}
                    <span>{k.label}</span>
                  </button>
                ))}
              </div>

              {/* Publication Year Filter */}
              <Select
                value={yearFilter}
                onValueChange={(v) => updateParam("year", v)}
              >
                <SelectTrigger className="h-8 w-auto min-w-[125px] px-3 rounded-full bg-background border-border text-[11px] font-bold gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                  <SelectValue placeholder="سنة النشر" />
                </SelectTrigger>
                <SelectContent className="rounded-xl max-h-64">
                  <SelectItem value="all">كل السنوات</SelectItem>
                  {availableYears.map((y) => (
                    <SelectItem key={y.year} value={y.year}>
                      {y.year} ({y.count})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <span className="text-[11px] font-bold text-muted-foreground flex items-center gap-1 mr-1">
                <Clock className="w-3.5 h-3.5" />
                المدة:
              </span>
              {[
                { id: "all", label: "أي مدة" },
                { id: "short", label: "< 15د" },
                { id: "medium", label: "15 – 45د" },
                { id: "long", label: "+45د" },
              ].map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => updateParam("duration", d.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer",
                    durationFilter === d.id
                      ? "bg-primary/15 text-primary border-primary/40"
                      : "bg-background text-muted-foreground border-border hover:text-foreground"
                  )}
                >
                  {d.label}
                </button>
              ))}

              {availableTopics.length > 0 && (
                <div className="flex items-center gap-1.5 mr-2 flex-wrap">
                  <span className="text-[11px] font-bold text-muted-foreground flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5" />
                    الموضوع:
                  </span>
                  {availableTopics.slice(0, 6).map((tp) => (
                    <button
                      key={tp.name}
                      type="button"
                      onClick={() => updateParam("topic", topicFilter === tp.name ? "all" : tp.name)}
                      className={cn(
                        "px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer",
                        topicFilter === tp.name
                          ? "bg-primary/15 text-primary border-primary/40"
                          : "bg-background text-muted-foreground border-border hover:text-foreground"
                      )}
                    >
                      {tp.name} ({tp.count})
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {user && watchedIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setHideWatched((v) => !v)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer",
                    hideWatched
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-muted-foreground border-border hover:text-foreground"
                  )}
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>إخفاء المشاهَد ({watchedIds.size})</span>
                </button>
              )}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs text-primary font-bold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>إعادة ضبط</span>
                </button>
              )}
            </div>
          </div>

          {hasActiveFilters && (
            <div className="text-xs text-muted-foreground">
              عرض <strong className="text-foreground">{filteredLectures.length}</strong> محاضرة مطابقة
              {selectedProgram ? ` في قناة ${selectedProgram.name}` : ""}
              {kindFilter === "qa" ? " · أسئلة وأجوبة" : kindFilter === "lessons" ? " · محاضرات ودروس" : ""}
              {yearFilter !== "all" ? ` · سنة ${yearFilter}` : ""}
              {topicFilter !== "all" ? ` · موضوع: ${topicFilter}` : ""}
            </div>
          )}
        </section>

        {/* ── 2.5. CHANNEL TILES FILTER BAR ── */}
        {allPrograms.length > 0 && (
          <section className="pt-1">
            <ChannelFilterStrip
              programs={allPrograms}
              selectedProgramId={selectedProgram?.id || null}
              onSelectProgram={(programId) => updateParam("program", programId)}
              totalCount={allLectures.length}
              hintText="اضغط على صورة القناة لعرض فيديوهاتها:"
            />
          </section>
        )}

        {/* ── 3. LECTURES GRID OR LIST ── */}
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
          viewMode === "list" ? (
            <div
              className={cn(
                "grid grid-cols-1 md:grid-cols-2 gap-y-5",
                listColumns === 3 ? "lg:grid-cols-3 gap-x-5" : "gap-x-8"
              )}
            >
              {lecturesForPage.map((lecture) => (
                <LectureEditorialCard
                  key={lecture.id}
                  lecture={lecture}
                  programImageUrl={lecture.programId ? programImageMap[lecture.programId] : undefined}
                  compact={listColumns === 3}
                />
              ))}
            </div>
          ) : (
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
          )
        ) : (
          <div className="text-center py-20 bg-card/50 border border-dashed border-border rounded-3xl space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-muted flex items-center justify-center">
              <Search className="h-7 w-7 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <p className="text-lg font-bold text-foreground">لا توجد محاضرات تطابق بحثك</p>
              <p className="text-sm text-muted-foreground">جرّب تغيير كلمات البحث أو إزالة الفلتر المحدد.</p>
            </div>
            <Button variant="outline" onClick={resetAllFilters} className="rounded-xl font-bold">
              إعادة ضبط الفلاتر
            </Button>
          </div>
        )}

        {/* ── 4. PAGINATION ── */}
        {(totalPages > 1 || (!archiveExpanded && allLectures.length >= lectureQueryOptions.limit)) && (
          <div className="flex flex-col items-center gap-4 pt-4">
            {totalPages > 1 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            )}
            {!archiveExpanded && allLectures.length >= lectureQueryOptions.limit && (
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

export function LecturesListClient(props: LecturesListClientProps) {
  const pathname = usePathname();
  const pathParts = pathname.split("/").filter(Boolean);
  if (pathParts.length > 1) {
    return <LecturePageClient />;
  }
  return <LecturesListInner {...props} />;
}
