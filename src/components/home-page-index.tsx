"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import { DIRECTORY_GROUPS } from "@/lib/home-directory";
import { SECTION_LOGO_MAP } from "@/components/section-logos";
import {
  Home,
  Grid,
  Layers,
  GraduationCap,
  PlayCircle,
  HelpCircle,
  ChevronUp,
  Sparkles,
  X,
} from "lucide-react";

const PAGE_SECTIONS = [
  { id: "hero", label: "الرئيسية", sub: "بداية الرحلة والبحث", icon: Home },
  { id: "latest", label: "مركز الوسائط", sub: "المحاضرات والسلاسل والبرامج", icon: PlayCircle },
  { id: "featured-strips", label: "الشرائط الموضوعية", sub: "قوائم منتقاة ومختارة", icon: Sparkles },
  { id: "categories", label: "أبواب العلم", sub: "القرآن والعلوم الشرعية", icon: Grid },
  { id: "pathways", label: "المسارات المنهجية", sub: "خرائط طريق لطلب العلم", icon: GraduationCap },
  { id: "faq", label: "الأسئلة الشائعة", sub: "إجابات لاستفساراتك", icon: HelpCircle },
];

export function PageIndex() {
  const [activeSection, setActiveSection] = useState("hero");
  const [activeTab, setActiveTab] = useState<"sections" | "directory">("sections");
  const [isOpen, setIsOpen] = useState(false);
  const [availableIds, setAvailableIds] = useState<Set<string>>(new Set());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const elements = PAGE_SECTIONS
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);

    setAvailableIds(new Set(elements.map((el) => el.id)));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      const offset = el.offsetTop - 90;
      window.scrollTo({
        top: Math.max(0, offset),
        behavior: "smooth",
      });
    }
    setIsOpen(false);
  };

  const visibleSections = PAGE_SECTIONS.filter(
    (s) => s.id !== "featured-strips" || availableIds.has(s.id)
  );

  return (
    <div
      ref={containerRef}
      className="fixed bottom-24 md:bottom-8 right-4 md:right-24 z-40"
      dir="rtl"
    >
      {isOpen && (
        <div className="absolute bottom-14 right-0 w-72 sm:w-80 rounded-2xl bg-card/95 backdrop-blur-md border border-border p-3 shadow-2xl space-y-2.5 animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between px-1 pb-2 border-b border-border/60">
            <span className="text-xs font-black text-foreground">فهرس الصفحة والأقسام</span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="إغلاق الفهرس"
              className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Tabs: In-Page Anchors vs All Sections Directory */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-muted/60 border border-border/60">
            <button
              type="button"
              onClick={() => setActiveTab("sections")}
              className={cn(
                "py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer",
                activeTab === "sections"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              أقسام الصفحة
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("directory")}
              className={cn(
                "py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer",
                activeTab === "directory"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              بقية الأقسام والأدوات
            </button>
          </div>

          {activeTab === "sections" ? (
            <div className="space-y-1">
              {visibleSections.map((section) => {
                const isActive = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => scrollTo(section.id)}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-all text-right cursor-pointer",
                      isActive
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-foreground/80 hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <section.icon size={16} className="shrink-0" />
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold truncate">{section.label}</span>
                      <span
                        className={cn(
                          "text-[10px] truncate",
                          isActive ? "text-primary-foreground/80" : "text-muted-foreground"
                        )}
                      >
                        {section.sub}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto space-y-3 pl-1">
              {DIRECTORY_GROUPS.map((group) => (
                <div key={group.id} className="space-y-1.5">
                  <p className="text-[10px] font-black text-muted-foreground px-1">
                    {group.label}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const logoSrc = SECTION_LOGO_MAP[item.href];
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center gap-2 p-2 rounded-xl bg-muted/40 hover:bg-primary/10 border border-border/60 hover:border-primary/40 transition-colors group"
                        >
                          {logoSrc ? (
                            <img
                              src={logoSrc}
                              alt={item.label}
                              loading="lazy"
                              className="w-6 h-6 rounded-lg object-cover shrink-0"
                            />
                          ) : (
                            <div className={cn("w-6 h-6 rounded-full bg-background border border-border flex items-center justify-center shrink-0", item.color)}>
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                          )}
                          <span className="text-[11px] font-bold text-foreground/85 group-hover:text-foreground truncate">
                            {item.label}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-1 border-t border-border/60">
            <button
              type="button"
              onClick={() => {
                window.scrollTo({ top: 0, behavior: "smooth" });
                setIsOpen(false);
              }}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>العودة للأعلى</span>
            </button>
          </div>
        </div>
      )}

      {/* Compact On-Demand Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "إغلاق فهرس الصفحة" : "فتح فهرس الصفحة"}
        title="فهرس الصفحة وبقية الأقسام"
        className={cn(
          "h-11 px-3.5 rounded-full border shadow-lg backdrop-blur-md flex items-center gap-2 text-xs font-bold transition-all cursor-pointer",
          isOpen
            ? "bg-primary text-primary-foreground border-primary"
            : "bg-card/90 border-border text-foreground hover:border-primary/50 hover:text-primary"
        )}
      >
        {isOpen ? <X className="w-4 h-4 shrink-0" /> : <Layers className="w-4 h-4 shrink-0 text-primary" />}
        <span className="hidden sm:inline">فهرس الصفحة</span>
      </button>
    </div>
  );
}

export function HomePageIndexWrapper() {
  const pathname = usePathname();
  if (pathname !== "/") return null;
  return <PageIndex />;
}
