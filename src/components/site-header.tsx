"use client"

import { useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { usePathname, useRouter } from "next/navigation"
import { signOut } from "firebase/auth"
import {
  Menu,
  Search,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  User as UserIcon,
  LogOut,
  LayoutDashboard,
  Palette,
  CaseSensitive,
  HelpCircle,
  Heart,
  Mail,
  ListMusic,
  Radio,
  Home,
  ListVideo,
  Settings,
  Podcast,
  Flame,
  BookCheck,
  Trophy,
  GraduationCap,
  Layers,
  BookOpen,
  Headphones,
  HandHeart,
  TriangleAlert,
  Shield,
  Medal,
  Flag,
  Sparkles,
  Droplets,
  Scale,
  Compass,
  Mic2,
  Grid2x2,
  MoreHorizontal,
  Notebook,
  HardDrive,
} from "lucide-react"

import { cn, getInitials } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet"
import { CurvedDrawerNav } from "@/components/curved-drawer-nav"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { useScroll } from "@/hooks/use-scroll"
import { useAdminAuth } from "@/hooks/use-admin-auth"
import { useAppearance } from "@/components/appearance-provider"
import { AppearanceManager } from "@/components/appearance-manager"
import { NotificationBell } from "@/components/notification-bell"
import { useAuth, useUser } from "@/firebase"
import { useSearch } from "@/components/search-provider"
import { useTranslation } from "@/lib/i18n"
import { languages } from "@/components/language-switcher"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  SECTION_LOGO_MAP,
  LogoHadith,
  LogoQuran,
  LogoAdhkar,
  LogoDua,
  LogoBooks,
  LogoPlaylists,
  LogoBayan,
  LogoAthar,
  LogoNamaa,
  LogoMirath,
  LogoAdab,
  LogoKanaf,
  LogoAqeedah,
  LogoEssentials,
  LogoSciencesTree,
  LogoMemorize,
  LogoCurriculums,
  LogoShubuhat,
  LogoMuhlikat,
  LogoChastity,
  LogoAccountability,
  LogoChallenges,
  LogoBadges,
  LogoLeaderboard,
  LogoQA,
  LogoContact,
  LogoAdmin,
} from "@/components/section-logos"

const ThemeSwitcherDialog = dynamic(
  () => import("./theme-switcher").then((mod) => mod.ThemeSwitcherDialog),
  { ssr: false }
)
const FontSwitcherDialog = dynamic(
  () => import("./font-switcher").then((mod) => mod.FontSwitcherDialog),
  { ssr: false }
)
const SolidColorSwitcherDialog = dynamic(
  () => import("./solid-color-switcher").then((mod) => mod.SolidColorSwitcherDialog),
  { ssr: false }
)
const LanguageSwitcherDialog = dynamic(
  () => import("./language-switcher").then((mod) => mod.LanguageSwitcherDialog),
  { ssr: false }
)

interface NavItem {
  href: string
  label: string
  enLabel: string
  icon: React.ComponentType<{ className?: string }>
  isLive?: boolean
}

const PRIMARY_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "الرئيسية", enLabel: "Home", icon: Home },
  { href: "/lectures", label: "المحاضرات", enLabel: "Lectures", icon: ListVideo },
  { href: "/podcasts", label: "البودكاست", enLabel: "Podcasts", icon: Mic2 },
  { href: "/radio", label: "الإذاعة", enLabel: "Radio", icon: Headphones },
  { href: "/pathways", label: "المسارات", enLabel: "Pathways", icon: GraduationCap },
]

const SECONDARY_QUICK_ITEMS: NavItem[] = [
  { href: "/pathways", label: "المسارات", enLabel: "Pathways", icon: GraduationCap },
  { href: "/programs", label: "البرامج", enLabel: "Programs", icon: Podcast },
  { href: "/lectures", label: "المحاضرات", enLabel: "Lectures", icon: ListVideo },
  { href: "/palestine", label: "فلسطين", enLabel: "Palestine", icon: Flag },
  { href: "/profile", label: "مكتبتي", enLabel: "My Library", icon: ListMusic },
]

const MORE_NAV_ITEMS: NavItem[] = [
  { href: "/rag", label: "المساعد البحثي الذكي", enLabel: "Research Assistant", icon: Sparkles },
  { href: "/live", label: "البث المباشر", enLabel: "Live", icon: Radio, isLive: true },
  { href: "/hadith", label: "الحديث النبوي", enLabel: "Hadith", icon: LogoHadith },
  { href: "/quran", label: "آيات قرآنية", enLabel: "Quran Verses", icon: LogoQuran },
  { href: "/adhkar", label: "الأذكار والتسبيحات", enLabel: "Adhkar", icon: LogoAdhkar },
  { href: "/dua", label: "الأدعية المأثورة", enLabel: "Duas", icon: LogoDua },
  { href: "/books", label: "الكتب", enLabel: "Books", icon: LogoBooks },
  { href: "/playlists", label: "قوائم التشغيل", enLabel: "Playlists", icon: LogoPlaylists },
  { href: "/bayan", label: "بيان (معجم المفردات)", enLabel: "Bayan (Lexicon)", icon: LogoBayan },
  { href: "/athar", label: "أثر (أطلس التاريخ)", enLabel: "Athar (Atlas)", icon: LogoAthar },
  { href: "/namaa", label: "نماء (حاسبة الزكاة)", enLabel: "Namaa (Zakat)", icon: LogoNamaa },
  { href: "/mirath", label: "حاسبة المواريث", enLabel: "Inheritance Calc", icon: LogoMirath },
  { href: "/adab", label: "أدب (الآداب الأخلاقية)", enLabel: "Adab (Ethics)", icon: LogoAdab },
  { href: "/kanaf", label: "كنف (البيت والتربية)", enLabel: "Kanaf (Family)", icon: LogoKanaf },
  { href: "/aqeedah", label: "العقيدة", enLabel: "Aqeedah", icon: LogoAqeedah },
  { href: "/essentials", label: "ما لا يسع المسلم جهله", enLabel: "Essentials", icon: LogoEssentials },
  { href: "/sciences-tree", label: "شجرة العلوم الشرعية", enLabel: "Sciences Tree", icon: LogoSciencesTree },
  { href: "/memorize", label: "حافظ المتون التفاعلي", enLabel: "Memorization", icon: LogoMemorize },
  { href: "/curriculums", label: "المناهج التعليمية", enLabel: "Curriculums", icon: LogoCurriculums },
  { href: "/shubuhat", label: "تفنيد الشبهات", enLabel: "Refutations", icon: LogoShubuhat },
  { href: "/muhlikat", label: "المهلكات", enLabel: "Heart Diseases", icon: LogoMuhlikat },
  { href: "/chastity", label: "درع العفة", enLabel: "Chastity Shield", icon: LogoChastity },
  { href: "/accountability", label: "محاسبة النفس", enLabel: "Accountability", icon: LogoAccountability },
  { href: "/challenges", label: "التحديات", enLabel: "Challenges", icon: LogoChallenges },
  { href: "/badges", label: "الأوسمة", enLabel: "Badges", icon: LogoBadges },
  { href: "/leaderboard", label: "لوحة الصدارة", enLabel: "Leaderboard", icon: LogoLeaderboard },
  { href: "/qa", label: "سؤال وجواب", enLabel: "Q & A", icon: LogoQA },
  { href: "/contact", label: "تواصل معنا", enLabel: "Contact Us", icon: LogoContact },
]

const MOBILE_DOCK_ITEMS: NavItem[] = [
  { href: "/", icon: Home, label: "الرئيسية", enLabel: "Home" },
  { href: "/lectures", icon: ListVideo, label: "المحاضرات", enLabel: "Lectures" },
  { href: "/books", icon: BookOpen, label: "الكتب", enLabel: "Books" },
  { href: "/profile", icon: UserIcon, label: "حسابي", enLabel: "Profile" },
]

export function SiteHeader() {
  const scrolled = useScroll(32)
  const { user, isUserLoading } = useUser()
  const auth = useAuth()
  const { isAdmin } = useAdminAuth()
  const router = useRouter()
  const pathname = usePathname()

  const [isThemeSwitcherOpen, setIsThemeSwitcherOpen] = useState(false)
  const [isFontSwitcherOpen, setIsFontSwitcherOpen] = useState(false)
  const [isSolidColorSwitcherOpen, setIsSolidColorSwitcherOpen] = useState(false)
  const [isLanguageSwitcherOpen, setIsLanguageSwitcherOpen] = useState(false)
  const [isHeaderHidden, setIsHeaderHidden] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isMoreSheetOpen, setIsMoreSheetOpen] = useState(false)

  const { openSearch } = useSearch()
  const { language: activeLanguage } = useAppearance()
  const { t, isRtl } = useTranslation()

  const activeLanguageCode =
    activeLanguage === "en"
      ? "EN"
      : languages.find((l) => l.value === activeLanguage)?.name.slice(0, 2) || "عر"

  const isRouteActive = (href: string) =>
    (href === "/" && pathname === "/") || (href !== "/" && pathname.startsWith(href))

  const handleLogout = async () => {
    if (auth) {
      await signOut(auth)
    }
    router.push("/")
  }

  const allDrawerMain = Array.from(
    new Map(
      [...PRIMARY_NAV_ITEMS, ...SECONDARY_QUICK_ITEMS].map((item) => [item.href, item])
    ).values()
  )
  const drawerMore = isAdmin
    ? [
        ...MORE_NAV_ITEMS,
        {
          href: "/admin/dashboard",
          label: "لوحة التحكم",
          enLabel: "Admin Dashboard",
          icon: LogoAdmin,
        },
      ]
    : MORE_NAV_ITEMS

  const allMobileSections = Array.from(
    new Map(
      [
        ...PRIMARY_NAV_ITEMS,
        ...SECONDARY_QUICK_ITEMS,
        ...drawerMore,
        { href: "/settings", label: "الإعدادات", enLabel: "Settings", icon: Settings },
      ].map((item) => [item.href, item])
    ).values()
  )

  return (
    <>
      <AppearanceManager />

      {/* Reveal button when header is collapsed */}
      {isHeaderHidden && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[60]">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsHeaderHidden(false)}
            className="h-7 px-3 rounded-full bg-card border-border shadow-md hover:border-primary/50 hover:text-primary gap-1 text-xs font-bold"
            title={t("إظهار الشريط العلوي", "Show Header")}
            aria-label={t("إظهار الشريط العلوي", "Show Header")}
          >
            <ChevronDown className="h-3.5 w-3.5" />
            <span>{t("إظهار القائمة", "Show Bar")}</span>
          </Button>
        </div>
      )}

      {/* Main Sticky Header */}
      <header
        dir={isRtl ? "rtl" : "ltr"}
        className={cn(
          "sticky top-0 z-50 w-full max-w-full overflow-x-clip transition-all duration-200",
          isHeaderHidden && "-translate-y-full opacity-0 pointer-events-none",
          scrolled ? "px-2 sm:px-6 pt-2" : "px-0 pt-0"
        )}
      >
        <div
          className={cn(
            "mx-auto transition-all duration-200 backdrop-blur-md",
            scrolled
              ? "max-w-[1440px] rounded-[22px] border border-border bg-card/95 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.1)] dark:shadow-[0_10px_30px_-10px_rgba(0,0,0,0.45)] px-3 sm:px-5"
              : "w-full border-b border-border/80 bg-card/90 px-3 sm:px-8"
          )}
        >
          <div className="mx-auto flex h-14 sm:h-16 max-w-[1440px] items-center justify-between gap-2 sm:gap-3">
            {/* Start Zone: Navigation Drawer + Brand Logo */}
            <div className="flex items-center gap-2.5 shrink-0">
              <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 rounded-full border-border bg-background/80 hover:bg-muted hover:border-primary/40 hover:text-primary shrink-0"
                    aria-label={t("فتح القائمة الجانبية للتنقل", "Open navigation menu")}
                  >
                    <Menu className="h-4 w-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side={isRtl ? "right" : "left"}
                  className="w-[310px] sm:w-[360px] p-0 border-white/10 text-white shadow-2xl flex flex-col h-full [&>button]:text-white/80 [&>button:hover]:text-white [&>button:hover]:bg-white/10"
                  style={{
                    backgroundColor: "var(--spotlight-from, #0e3829)",
                    backgroundImage:
                      "linear-gradient(180deg, var(--spotlight-from, color-mix(in srgb, hsl(var(--primary)) 42%, #071912)) 0%, var(--spotlight-to, color-mix(in srgb, hsl(var(--primary)) 56%, #05120d)) 100%)",
                  }}
                  dir={isRtl ? "rtl" : "ltr"}
                >
                  {isMobileMenuOpen && (
                    <div className="flex flex-col h-full min-h-0">
                      <div className="p-5 border-b border-white/15 bg-black/15 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className={isRtl ? "text-right" : "text-left"}>
                            <h2 className="text-xl font-black font-headline text-white">
                              {t("وقـــفــــة", "WAQFAH")}
                            </h2>
                            <p className="text-xs text-white/70 mt-0.5">
                              {t("القائمة الرئيسية للمنصة", "Main Navigation")}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setIsMobileMenuOpen(false)
                            openSearch()
                          }}
                          className="w-full flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 px-3 py-2 text-xs text-white/85 transition-colors"
                        >
                          <span className="flex items-center gap-2">
                            <Search className="h-3.5 w-3.5 text-white/90" />
                            <span>{t("ابحث عن درس أو شيخ...", "Search lectures, scholars...")}</span>
                          </span>
                          <kbd className="rounded border border-white/20 bg-black/25 px-1.5 py-0.5 font-mono text-[10px] text-white/80">
                            ⌘K
                          </kbd>
                        </button>
                      </div>

                      <CurvedDrawerNav
                        mainItems={allDrawerMain}
                        moreItems={drawerMore}
                        mainTitle={t("التنقل السريع", "Quick Navigation")}
                        moreTitle={t("الأقسام والمعارف", "Sections & Tools")}
                        isRouteActive={isRouteActive}
                        isRtl={isRtl}
                        isOpen={isMobileMenuOpen}
                        t={t}
                      />

                      <div className="p-4 border-t border-white/15 bg-black/15 grid grid-cols-2 gap-2">
                        <ThemeToggle
                          showLabel
                          className="h-9 border border-white/15 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 rounded-xl text-xs font-bold gap-1.5 border-white/15 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                          onClick={() => setIsThemeSwitcherOpen(true)}
                        >
                          <Palette className="h-3.5 w-3.5 text-white/90" />
                          <span>{t("الثيمات", "Themes")}</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 rounded-xl text-xs font-bold gap-1.5 border-white/15 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                          onClick={() => setIsFontSwitcherOpen(true)}
                        >
                          <CaseSensitive className="h-3.5 w-3.5 text-white/90" />
                          <span>{t("الخط", "Font")}</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 rounded-xl text-xs font-bold border-white/15 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                          onClick={() => setIsLanguageSwitcherOpen(true)}
                        >
                          {activeLanguageCode}
                        </Button>
                      </div>
                    </div>
                  )}
                </SheetContent>
              </Sheet>

              <Link
                href="/"
                className="flex items-center gap-2.5 shrink-0 whitespace-nowrap group"
              >
                <img
                  src="/logos/waqfah-logo.webp"
                  alt={t("وقفة", "WAQFAH")}
                  className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl object-cover shadow-sm ring-1 ring-border/60 group-hover:scale-105 transition-transform"
                />
                <span className="text-xl sm:text-2xl font-black font-headline tracking-tight text-foreground group-hover:text-primary transition-colors">
                  {t("وقفة", "WAQFAH")}
                </span>
              </Link>

              {/* Back & Forward Navigation Controls (Desktop/Tablet) */}
              <div className="hidden sm:flex items-center rounded-full border border-border bg-muted/50 p-0.5 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => router.back()}
                  className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary hover:bg-card"
                  title={t("رجوع", "Back")}
                  aria-label={t("رجوع", "Back")}
                >
                  {isRtl ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => router.forward()}
                  className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary hover:bg-card"
                  title={t("للأمام", "Forward")}
                  aria-label={t("للأمام", "Forward")}
                >
                  {isRtl ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            {/* Center Zone: Bounded, Non-Overlapping Primary Links */}
            <nav
              aria-label={t("التنقل الرئيسي", "Primary navigation")}
              className="hidden lg:flex flex-1 min-w-0 justify-center px-1"
            >
              <div className="flex items-center justify-center gap-0.5 rounded-full bg-muted/45 border border-border/80 p-1">
                {PRIMARY_NAV_ITEMS.map((item) => {
                  const active = isRouteActive(item.href)
                  const isXlOnly = item.href === "/pathways"
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={false}
                      className={cn(
                        isXlOnly ? "hidden 2xl:inline-flex" : "inline-flex",
                        "items-center gap-1.5 px-2.5 py-1.5 xl:px-3 rounded-full text-xs xl:text-[13px] font-bold whitespace-nowrap shrink-0 transition-all",
                        active
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground hover:bg-card/80"
                      )}
                    >
                      <item.icon className={cn("h-3.5 w-3.5 shrink-0", active && "text-current")} />
                      <span>{t(item.label, item.enLabel)}</span>
                      {item.isLive && (
                        <span className="relative flex h-2 w-2 shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                        </span>
                      )}
                    </Link>
                  )
                })}

                {/* 2xl+ Extra Direct Link */}
                <Link
                  href="/programs"
                  prefetch={false}
                  className={cn(
                    "hidden 2xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 transition-all",
                    isRouteActive("/programs")
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-card/80"
                  )}
                >
                  <Podcast className="h-3.5 w-3.5 shrink-0" />
                  <span>{t("البرامج", "Programs")}</span>
                </Link>

                {/* Click-Friendly More Dropdown */}
                <DropdownMenu dir={isRtl ? "rtl" : "ltr"}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      className="h-8 px-2.5 xl:px-3 rounded-full text-xs xl:text-[13px] font-bold text-muted-foreground hover:text-foreground hover:bg-card/80 gap-1 whitespace-nowrap shrink-0"
                    >
                      <Grid2x2 className="h-3.5 w-3.5" />
                      <span>{t("الأقسام", "Sections")}</span>
                      <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                    </Button>
                  </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="center"
                  collisionPadding={12}
                  sideOffset={8}
                  className="w-[min(600px,calc(100vw-2rem))] max-h-[calc(100vh-5.5rem)] overflow-y-auto p-3 rounded-2xl border-border bg-popover text-popover-foreground shadow-xl"
                >
                  <div className="mb-2">
                    <DropdownMenuLabel className="px-2 py-1 text-[11px] font-bold text-muted-foreground">
                      {t("وصول سريع", "Quick Access")}
                    </DropdownMenuLabel>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 mt-1">
                      {SECONDARY_QUICK_ITEMS.map((item) => (
                        <DropdownMenuItem key={item.href} asChild className="rounded-xl cursor-pointer">
                          <Link
                            href={item.href}
                            prefetch={false}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 font-bold text-xs"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <item.icon className="h-3.5 w-3.5 text-primary shrink-0" />
                              <span className="truncate">{t(item.label, item.enLabel)}</span>
                            </span>
                            <ChevronLeft className="h-3 w-3 opacity-40 shrink-0" />
                          </Link>
                        </DropdownMenuItem>
                      ))}
                    </div>
                  </div>

                  <DropdownMenuSeparator />

                  <DropdownMenuLabel className="px-2 py-1 text-[11px] font-bold text-muted-foreground mt-1">
                    {t("المكتبة والأدوات التفاعلية", "Library & Interactive Tools")}
                  </DropdownMenuLabel>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-1">
                    {drawerMore.map((item) => (
                      <DropdownMenuItem key={item.href} asChild className="rounded-xl cursor-pointer">
                        <Link
                          href={item.href}
                          prefetch={false}
                          className="flex items-center gap-2.5 px-2 py-1.5 text-xs font-bold"
                        >
                          <item.icon className="w-7 h-7 rounded-lg shrink-0" />
                          <span className="truncate">{t(item.label, item.enLabel)}</span>
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </div>

                  <DropdownMenuSeparator className="my-2" />

                  <div className="grid grid-cols-3 gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="justify-center sm:justify-start gap-2 rounded-xl text-xs font-bold h-8"
                      onClick={() => setIsThemeSwitcherOpen(true)}
                    >
                      <Palette className="h-3.5 w-3.5 text-primary" />
                      <span>{t("الثيم", "Theme")}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="justify-center sm:justify-start gap-2 rounded-xl text-xs font-bold h-8"
                      onClick={() => setIsFontSwitcherOpen(true)}
                    >
                      <CaseSensitive className="h-3.5 w-3.5 text-primary" />
                      <span>{t("الخط", "Font")}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="justify-center sm:justify-start gap-2 rounded-xl text-xs font-bold h-8"
                      onClick={() => setIsSolidColorSwitcherOpen(true)}
                    >
                      <Droplets className="h-3.5 w-3.5 text-primary" />
                      <span>{t("الألوان", "Colors")}</span>
                    </Button>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
              </div>
            </nav>

            {/* End Zone: Search, Utilities, Donate CTA, User */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Single-line Search Pill on xl+ */}
              <button
                type="button"
                onClick={openSearch}
                className="hidden xl:flex items-center justify-between gap-2 h-9 w-36 2xl:w-52 rounded-full border border-border bg-muted/50 hover:bg-muted hover:border-primary/40 px-3 text-xs text-muted-foreground transition-colors whitespace-nowrap shrink-0 group cursor-pointer"
                aria-label={t("بحث", "Search")}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                  <span className="truncate font-medium">
                    {t("ابحث في وقفة...", "Search Waqfah...")}
                  </span>
                </span>
                <kbd className="hidden 2xl:inline-flex h-5 items-center gap-0.5 rounded-full border border-border bg-card px-2 font-mono text-[10px] font-semibold text-muted-foreground shrink-0">
                  ⌘K
                </kbd>
              </button>

              {/* Compact Search Icon on smaller screens */}
              <Button
                variant="outline"
                size="icon"
                onClick={openSearch}
                className="xl:hidden h-9 w-9 rounded-full border-border bg-background/80 hover:bg-muted hover:text-primary shrink-0"
                aria-label={t("بحث", "Search")}
              >
                <Search className="h-4 w-4" />
              </Button>

              <NotificationBell />

              {/* Mobile Quick Day/Night Toggle */}
              <div className="md:hidden shrink-0">
                <ThemeToggle className="h-9 w-9 rounded-full border border-border bg-background/80 text-foreground hover:bg-muted" />
              </div>

              {/* Unified Compact Utility Bar (Day/Night, Themes, Language, Collapse Header) */}
              <div className="hidden md:flex items-center rounded-full border border-border bg-muted/45 p-0.5 shrink-0">
                <ThemeToggle className="rounded-full" />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsThemeSwitcherOpen(true)}
                  className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary hover:bg-card"
                  title={t("المظهر والثيمات", "Theme & Appearance")}
                  aria-label={t("المظهر والثيمات", "Theme & Appearance")}
                >
                  <Palette className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsLanguageSwitcherOpen(true)}
                  className="h-8 px-2.5 rounded-full text-[11px] font-black text-muted-foreground hover:text-primary hover:bg-card"
                  title={t("تغيير اللغة", "Change Language")}
                  aria-label={t("تغيير اللغة", "Change Language")}
                >
                  {activeLanguageCode}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsHeaderHidden(true)}
                  className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary hover:bg-card"
                  title={t("إخفاء الشريط العلوي", "Hide Header")}
                  aria-label={t("إخفاء الشريط العلوي", "Hide Header")}
                >
                  <ChevronUp className="h-4 w-4" />
                </Button>
              </div>

              {/* Donate Button */}
              <Button
                asChild
                variant="outline"
                size="sm"
                className="hidden sm:inline-flex h-9 px-3.5 rounded-full border-primary/30 bg-secondary text-secondary-foreground hover:bg-primary hover:text-primary-foreground font-bold whitespace-nowrap shrink-0 transition-colors"
              >
                <Link href="/donations" prefetch={false} className="inline-flex items-center gap-1.5">
                  <Heart className="h-3.5 w-3.5 fill-primary/20 text-primary group-hover:text-current" />
                  <span>{t("ادعمنا", "Donate")}</span>
                </Link>
              </Button>

              {/* Auth / Profile */}
              {isUserLoading ? (
                <Skeleton className="h-9 w-9 rounded-full shrink-0" />
              ) : user ? (
                <DropdownMenu dir={isRtl ? "rtl" : "ltr"}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-9 w-9 rounded-full border-border p-0 overflow-hidden shrink-0"
                    >
                      <Avatar className="h-9 w-9 rounded-full">
                        <AvatarImage
                          src={user.photoURL || undefined}
                          alt={user.displayName || "User"}
                        />
                        <AvatarFallback className="rounded-full text-xs font-bold">
                          {getInitials(user.displayName)}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 rounded-xl bg-popover border-border">
                    <DropdownMenuItem asChild className="rounded-lg">
                      <Link href="/profile" prefetch={false}>
                        <UserIcon className="me-2 h-4 w-4" />
                        {t("الملف الشخصي", "Profile")}
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild className="rounded-lg">
                      <Link href="/notes" prefetch={false}>
                        <Notebook className="me-2 h-4 w-4" />
                        {t("ملاحظاتي ومتابعة التعلّم", "My Notes & Study")}
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild className="rounded-lg">
                      <Link href="/downloads" prefetch={false}>
                        <HardDrive className="me-2 h-4 w-4" />
                        {t("التنزيلات بدون إنترنت", "Offline Downloads")}
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild className="rounded-lg">
                      <Link href="/settings" prefetch={false}>
                        <Settings className="me-2 h-4 w-4" />
                        {t("الإعدادات", "Settings")}
                      </Link>
                    </DropdownMenuItem>
                    {isAdmin && (
                      <DropdownMenuItem asChild className="rounded-lg">
                        <Link href="/admin/dashboard" prefetch={false}>
                          <LayoutDashboard className="me-2 h-4 w-4" />
                          {t("لوحة التحكم", "Admin Dashboard")}
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout} className="rounded-lg text-destructive focus:text-destructive">
                      <LogOut className="me-2 h-4 w-4" />
                      {t("تسجيل الخروج", "Sign Out")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button
                  asChild
                  size="sm"
                  className="h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold whitespace-nowrap shrink-0"
                >
                  <Link href="/auth/login" prefetch={false}>
                    {t("دخول", "Sign In")}
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (Redesigned 5-Tab Dock with Prominent More Button) */}
      <nav
        aria-label={t("شريط التنقل السريع للهاتف", "Mobile navigation")}
        dir={isRtl ? "rtl" : "ltr"}
        className={cn(
          "md:hidden fixed bottom-0 inset-x-0 z-40 w-full bg-card/95 backdrop-blur-xl border-t border-border/80 shadow-[0_-8px_28px_rgba(0,0,0,0.08)] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-5 items-center gap-1 transition-all duration-200",
          isHeaderHidden && "translate-y-full opacity-0 pointer-events-none"
        )}
      >
        {MOBILE_DOCK_ITEMS.map((item) => {
          const active = isRouteActive(item.href)
          const href =
            (item.href === "/profile" || item.href === "/settings") && !user
              ? `/auth/login?redirect_to=${item.href}`
              : item.href
          const label = t(item.label, item.enLabel)

          return (
            <Link
              key={item.href}
              href={href}
              prefetch={false}
              aria-label={label}
              title={label}
              className={cn(
                "relative min-w-0 flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-2xl transition-all duration-200 select-none active:scale-95",
                active
                  ? "text-primary bg-primary/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              {active && (
                <span className="absolute top-0 w-6 h-0.5 rounded-full bg-primary" />
              )}
              <item.icon
                className={cn(
                  "h-5 w-5 transition-transform duration-200 shrink-0",
                  active ? "stroke-[2.25] scale-105" : "stroke-[1.75]"
                )}
              />
              <span
                className={cn(
                  "text-[11px] leading-none whitespace-nowrap truncate max-w-full",
                  active ? "font-black" : "font-semibold"
                )}
              >
                {label}
              </span>
            </Link>
          )
        })}

        <button
          type="button"
          onClick={() => setIsMoreSheetOpen(true)}
          aria-label={t("المزيد", "More")}
          title={t("المزيد", "More")}
          className={cn(
            "relative min-w-0 flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-2xl transition-all duration-200 select-none cursor-pointer active:scale-95",
            isMoreSheetOpen
              ? "text-primary bg-primary/15"
              : "text-primary/90 hover:text-primary hover:bg-primary/10"
          )}
        >
          {isMoreSheetOpen && (
            <span className="absolute top-0 w-6 h-0.5 rounded-full bg-primary" />
          )}
          <span
            className={cn(
              "flex h-6 w-9 items-center justify-center rounded-full transition-colors",
              isMoreSheetOpen ? "bg-primary text-primary-foreground" : "bg-primary/15 text-primary"
            )}
          >
            <Grid2x2 className="h-4 w-4 shrink-0" />
          </span>
          <span className="text-[11px] leading-none font-black whitespace-nowrap truncate max-w-full">
            {t("المزيد", "More")}
          </span>
        </button>
      </nav>

      {/* Mobile "More" Bottom Sheet with 4-Column Circular Section Grid */}
      <Sheet open={isMoreSheetOpen} onOpenChange={setIsMoreSheetOpen}>
        <SheetContent
          side="bottom"
          dir={isRtl ? "rtl" : "ltr"}
          className="md:hidden rounded-t-[28px] border-t border-border bg-card text-card-foreground px-4 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] max-h-[78vh] flex flex-col gap-4 [&>button]:hidden"
        >
          <div className="flex flex-col items-center gap-2 shrink-0">
            <span className="w-10 h-1 rounded-full bg-muted-foreground/30" />
            <div className="w-full flex items-center justify-between px-1">
              <h3 className="text-sm font-black text-foreground">
                {t("جميع الأقسام", "All Sections")}
              </h3>
              <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
                {allMobileSections.length}
              </span>
            </div>
          </div>

          <div className="overflow-y-auto no-scrollbar pb-2">
            <div className="grid grid-cols-4 gap-x-2 gap-y-5">
              {allMobileSections.map((item) => {
                const active = isRouteActive(item.href)
                const href =
                  (item.href === "/profile" || item.href === "/settings") && !user
                    ? `/auth/login?redirect_to=${item.href}`
                    : item.href
                const label = t(item.label, item.enLabel)
                const brandLogoSrc = SECTION_LOGO_MAP[item.href]

                return (
                  <Link
                    key={item.href}
                    href={href}
                    prefetch={false}
                    onClick={() => setIsMoreSheetOpen(false)}
                    className="flex flex-col items-center gap-2 group select-none"
                  >
                    <span
                      className={cn(
                        "w-12 h-12 rounded-full flex items-center justify-center border transition-all shadow-sm group-active:scale-95 overflow-hidden",
                        active
                          ? "bg-primary/15 border-primary text-primary ring-2 ring-primary/25"
                          : "bg-muted/70 border-border text-foreground group-hover:border-primary/40"
                      )}
                    >
                      {brandLogoSrc ? (
                        <img
                          src={brandLogoSrc}
                          alt={label}
                          loading="lazy"
                          className="w-12 h-12 object-cover"
                        />
                      ) : (
                        <item.icon className="w-5 h-5" />
                      )}
                    </span>
                    <span
                      className={cn(
                        "text-[11px] font-bold text-center leading-tight line-clamp-2 px-0.5",
                        active ? "text-primary" : "text-foreground/90"
                      )}
                    >
                      {label}
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {isThemeSwitcherOpen && (
        <ThemeSwitcherDialog
          isOpen={isThemeSwitcherOpen}
          onOpenChange={setIsThemeSwitcherOpen}
        />
      )}
      {isFontSwitcherOpen && (
        <FontSwitcherDialog
          isOpen={isFontSwitcherOpen}
          onOpenChange={setIsFontSwitcherOpen}
        />
      )}
      {isSolidColorSwitcherOpen && (
        <SolidColorSwitcherDialog
          isOpen={isSolidColorSwitcherOpen}
          onOpenChange={setIsSolidColorSwitcherOpen}
        />
      )}
      {isLanguageSwitcherOpen && (
        <LanguageSwitcherDialog
          isOpen={isLanguageSwitcherOpen}
          onOpenChange={setIsLanguageSwitcherOpen}
        />
      )}
    </>
  )
}
