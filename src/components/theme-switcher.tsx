"use client"

import { useMemo, useState } from "react"
import { useTheme } from "next-themes"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Check, Monitor, Moon, Palette, Search, Sparkles, Sun, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import {
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  LIGHT_THEME_VALUES,
  THEME_BY_VALUE,
  isLightTheme,
  resolveActiveTheme,
  themes,
  type ThemeCategory,
  type ThemeDefinition,
} from "@/lib/themes"

export {
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  LIGHT_THEME_VALUES,
  isLightTheme,
  themes,
}

type ModeFilter = "all" | "light" | "dark"
type CategoryFilter = "all" | ThemeCategory

interface ThemeSwitcherDialogProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}

function ThemeMiniPreview({
  colors,
  isLight,
  isActive,
}: {
  colors: [string, string, string]
  isLight: boolean
  isActive: boolean
}) {
  const [bg, primary, accent] = colors
  const cardSurface = isLight ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.07)"
  const lineSurface = isLight ? "rgba(0,0,0,0.14)" : "rgba(255,255,255,0.16)"

  return (
    <div
      className="relative h-20 w-full rounded-xl overflow-hidden border p-2.5 flex flex-col justify-between transition-transform duration-200 group-hover:scale-[1.01]"
      style={{
        backgroundColor: bg,
        borderColor: isActive ? primary : lineSurface,
      }}
    >
      {/* Mini Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: primary }}
          />
          <span
            className="h-1.5 w-10 rounded-full"
            style={{ backgroundColor: lineSurface }}
          />
        </div>
        <span
          className="h-2 w-6 rounded-full"
          style={{ backgroundColor: accent }}
        />
      </div>

      {/* Mini Bento Blocks */}
      <div className="grid grid-cols-3 gap-1.5 items-end">
        <div
          className="col-span-2 h-8 rounded-lg p-1.5 flex flex-col justify-between"
          style={{ backgroundColor: cardSurface }}
        >
          <span
            className="h-1.5 w-3/4 rounded-full"
            style={{ backgroundColor: lineSurface }}
          />
          <span
            className="h-1.5 w-1/2 rounded-full opacity-70"
            style={{ backgroundColor: primary }}
          />
        </div>
        <div
          className="h-8 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: primary }}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: bg }}
          />
        </div>
      </div>

      {/* Active Pill */}
      {isActive && (
        <span
          className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black shadow-sm"
          style={{ backgroundColor: primary, color: bg }}
        >
          <Check className="w-2.5 h-2.5 stroke-[3px]" />
          مُفعّل
        </span>
      )}
    </div>
  )
}

export function ThemeSwitcherDialog({
  isOpen,
  onOpenChange,
}: ThemeSwitcherDialogProps) {
  const { theme: rawTheme, resolvedTheme, setTheme } = useTheme()
  const [filter, setFilter] = useState<ModeFilter>("all")
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all")
  const [search, setSearch] = useState("")

  const activeTheme = resolveActiveTheme(rawTheme, resolvedTheme)
  const isSystemMode = rawTheme === "system"
  const currentlyLight = isLightTheme(activeTheme)
  const currentMeta = THEME_BY_VALUE.get(activeTheme)

  const filteredThemes = useMemo(() => {
    const q = search.trim().toLowerCase()
    return themes.filter((t) => {
      if (filter !== "all" && t.mode !== filter) return false
      if (categoryFilter !== "all" && t.category !== categoryFilter) return false
      if (q && !t.name.toLowerCase().includes(q) && !t.desc.toLowerCase().includes(q)) return false
      return true
    })
  }, [filter, categoryFilter, search])

  const counts = useMemo(
    () => ({
      all: themes.length,
      light: themes.filter((t) => t.mode === "light").length,
      dark: themes.filter((t) => t.mode === "dark").length,
    }),
    []
  )

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-3xl bg-popover text-popover-foreground border-border rounded-3xl shadow-2xl overflow-hidden p-0 gap-0"
        dir="rtl"
      >
        <DialogHeader className="px-6 pl-12 pt-5 pb-4 border-b border-border/70 bg-card/40 text-right space-y-1">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="text-xl sm:text-2xl font-black font-headline text-foreground flex items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Palette className="h-4 w-4" />
              </span>
              <span>استوديو المظهر والثيمات</span>
            </DialogTitle>
            {currentMeta && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-bold text-muted-foreground">
                <Sparkles className="h-3 w-3 text-primary" />
                <span>الحالي: {currentMeta.name}</span>
              </span>
            )}
          </div>
          <DialogDescription className="text-xs sm:text-sm text-muted-foreground">
            اختر المظهر المناسب وشاهد تغيّر ألوان الموقع فوراً، مع دعم الوضع التلقائي حسب نظام جهازك.
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 pt-4 pb-2 space-y-3 bg-background/50">
          {/* Quick Mode Switcher: Light / Dark / System */}
          <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-muted/70 border border-border">
            <button
              type="button"
              onClick={() => setTheme(DEFAULT_LIGHT_THEME)}
              className={cn(
                "flex items-center justify-center gap-2 h-10 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer",
                !isSystemMode && currentlyLight
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Sun className="w-4 h-4" />
              <span>نهاري</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme(DEFAULT_DARK_THEME)}
              className={cn(
                "flex items-center justify-center gap-2 h-10 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer",
                !isSystemMode && !currentlyLight
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Moon className="w-4 h-4" />
              <span>ليلي</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme("system")}
              className={cn(
                "flex items-center justify-center gap-2 h-10 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer",
                isSystemMode
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Monitor className="w-4 h-4" />
              <span>تلقائي (النظام)</span>
            </button>
          </div>

          {/* Filter Chips & Search */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: "all", label: `الكل (${counts.all})` },
                    { id: "light", label: `فاتح (${counts.light})` },
                    { id: "dark", label: `داكن (${counts.dark})` },
                  ] as { id: ModeFilter; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={cn(
                      "px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer border",
                      filter === tab.id
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card text-muted-foreground border-border hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}

                <span className="text-border mx-0.5">|</span>

                {(
                  [
                    { id: "all", label: "كل الفئات" },
                    { id: "islamic", label: "إسلامي" },
                    { id: "modern", label: "عصري" },
                    { id: "classic", label: "كلاسيكي" },
                  ] as { id: CategoryFilter; label: string }[]
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer border",
                      categoryFilter === cat.id
                        ? "bg-primary/15 text-primary border-primary/40"
                        : "bg-card text-muted-foreground border-border hover:text-foreground"
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث باسم الثيم أو الوصف..."
                className="h-9 pr-9 pl-8 rounded-xl text-xs bg-background"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="مسح"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 2-Column Mini Preview Grid */}
        <div className="max-h-[48vh] overflow-y-auto overscroll-contain px-6 py-3" dir="rtl">
          {filteredThemes.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-10">
              لا توجد ثيمات مطابقة لهذا البحث.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2">
              {filteredThemes.map((item: ThemeDefinition) => {
                const isActive = activeTheme === item.value
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setTheme(item.value)}
                    className={cn(
                      "group text-right rounded-2xl border p-3 transition-all flex flex-col gap-2.5 cursor-pointer",
                      isActive
                        ? "border-primary bg-primary/10 ring-1 ring-primary/40 shadow-sm"
                        : "border-border bg-card hover:border-primary/40 hover:bg-muted/40"
                    )}
                  >
                    <ThemeMiniPreview
                      colors={item.colors}
                      isLight={item.mode === "light"}
                      isActive={isActive}
                    />

                  <div className="flex items-start justify-between gap-2 px-0.5">
                    <div className="min-w-0 flex-1">
                      <h3
                        className={cn(
                          "font-black text-sm truncate transition-colors",
                          isActive ? "text-primary" : "text-foreground"
                        )}
                      >
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                        {item.desc}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-border bg-muted/60 px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                      {item.mode === "light" ? "نهاري" : "ليلي"}
                    </span>
                  </div>
                </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-border/70 bg-card/40 flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground truncate">
            يُحفظ اختيارك تلقائياً على هذا الجهاز
          </span>
          <Button
            type="button"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="rounded-xl px-5 font-bold"
          >
            تم
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
