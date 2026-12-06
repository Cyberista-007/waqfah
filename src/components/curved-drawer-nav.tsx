"use client"

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { SheetClose } from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"

export interface DrawerNavItem {
  href: string
  label: string
  enLabel: string
  icon: React.ComponentType<{ className?: string }>
  isLive?: boolean
}

interface CurvedDrawerNavProps {
  mainItems: DrawerNavItem[]
  moreItems: DrawerNavItem[]
  mainTitle: string
  moreTitle: string
  isRouteActive: (href: string) => boolean
  isRtl: boolean
  isOpen: boolean
  t: (ar: string, en: string) => string
}

interface IndicatorState {
  top: number
  height: number
  visible: boolean
}

/**
 * Navigation list with a curved-corner sliding indicator mirrored for RTL.
 * Uses native overscroll-contain scrolling and ignores pointer-hover changes
 * while actively scrolling so wheel/touch scrolling stays completely smooth.
 */
export function CurvedDrawerNav({
  mainItems,
  moreItems,
  mainTitle,
  moreTitle,
  isRouteActive,
  isRtl,
  isOpen,
  t,
}: CurvedDrawerNavProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<Map<string, HTMLAnchorElement>>(new Map())

  const [hoveredHref, setHoveredHref] = useState<string | null>(null)
  const [indicator, setIndicator] = useState<IndicatorState>({
    top: 0,
    height: 44,
    visible: false,
  })
  const [hasMeasured, setHasMeasured] = useState(false)
  const lastScrollAtRef = useRef(0)

  const activeHref = useMemo(() => {
    const match = [...mainItems, ...moreItems].find((item) => isRouteActive(item.href))
    return match?.href ?? null
  }, [mainItems, moreItems, isRouteActive])

  const targetHref = hoveredHref ?? activeHref

  const setItemRef = useCallback(
    (href: string) => (el: HTMLAnchorElement | null) => {
      if (el) {
        itemRefs.current.set(href, el)
      } else {
        itemRefs.current.delete(href)
      }
    },
    []
  )

  const measureIndicator = useCallback((href: string | null) => {
    if (!href) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev))
      return
    }
    const el = itemRefs.current.get(href)
    const container = listRef.current
    if (!el || !container) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev))
      return
    }

    // Offset relative to listRef without getBoundingClientRect scroll-drift
    let top = 0
    let node: HTMLElement | null = el
    while (node && node !== container) {
      top += node.offsetTop
      node = node.offsetParent as HTMLElement | null
    }
    const height = el.offsetHeight || 44

    setIndicator((prev) =>
      prev.visible && prev.top === top && prev.height === height
        ? prev
        : { top, height, visible: true }
    )
  }, [])

  // Position indicator when opening or when targetHref changes (without scrolling)
  useLayoutEffect(() => {
    if (!isOpen) {
      setHasMeasured(false)
      setHoveredHref(null)
      return
    }
    measureIndicator(targetHref)
    const frame = window.requestAnimationFrame(() => {
      setHasMeasured(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [isOpen, targetHref, measureIndicator])

  // Only scroll the active item into view ONCE when opening the drawer
  useEffect(() => {
    if (!isOpen || !activeHref) return
    const frame = window.requestAnimationFrame(() => {
      const el = itemRefs.current.get(activeHref)
      el?.scrollIntoView({ block: "nearest" })
      measureIndicator(activeHref)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [isOpen, activeHref, measureIndicator])

  const handlePointerHover = (href: string, pointerType: string) => {
    if (pointerType === "touch") return
    // Suppress hover indicator chases while user is scrolling the list
    if (performance.now() - lastScrollAtRef.current < 180) return
    setHoveredHref(href)
  }

  const renderGroup = (
    title: string,
    items: DrawerNavItem[],
    variant: "main" | "more"
  ) => (
    <div className="space-y-1">
      <p
        className={cn(
          "pb-1.5 text-[11px] font-bold tracking-wide text-white/65",
          isRtl ? "pr-6 pl-4 text-right" : "pl-6 pr-4 text-left"
        )}
      >
        {title}
      </p>
      {items.map((item) => {
        const isHighlighted = targetHref === item.href
        const isCurrent = activeHref === item.href
        return (
          <SheetClose asChild key={item.href}>
            <Link
              ref={setItemRef(item.href)}
              href={item.href}
              prefetch={false}
              onPointerEnter={(e) => handlePointerHover(item.href, e.pointerType)}
              onPointerMove={(e) => {
                if (hoveredHref !== item.href) {
                  handlePointerHover(item.href, e.pointerType)
                }
              }}
              onFocus={() => setHoveredHref(item.href)}
              className={cn(
                "relative z-10 flex items-center gap-3 h-11 transition-colors duration-150 select-none outline-none",
                isRtl
                  ? "mr-3 ml-0 pr-4 pl-5 rounded-r-full text-right"
                  : "ml-3 mr-0 pl-4 pr-5 rounded-l-full text-left",
                variant === "main" ? "text-sm font-bold" : "text-xs font-semibold",
                isHighlighted
                  ? "text-primary font-bold"
                  : isCurrent
                    ? "text-white font-bold"
                    : "text-white/85 hover:text-white"
              )}
            >
              {variant === "main" ? (
                <item.icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-transform duration-150",
                    isHighlighted && "scale-110"
                  )}
                />
              ) : (
                <item.icon
                  className={cn(
                    "w-7 h-7 rounded-lg shrink-0 transition-transform duration-150",
                    isHighlighted && "scale-105"
                  )}
                />
              )}
              <span className="flex-1 truncate">{t(item.label, item.enLabel)}</span>
              {item.isLive && (
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                </span>
              )}
            </Link>
          </SheetClose>
        )
      })}
    </div>
  )

  return (
    <div
      ref={scrollRef}
      dir={isRtl ? "rtl" : "ltr"}
      onScroll={() => {
        lastScrollAtRef.current = performance.now()
      }}
      className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain no-scrollbar"
    >
      <div
        ref={listRef}
        onMouseLeave={() => setHoveredHref(null)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setHoveredHref(null)
          }
        }}
        className="relative py-5 space-y-5"
      >
        {/* Sliding Curved Inverted-Corner Active/Hover Selector */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-0 z-0 bg-background shadow-sm",
            isRtl ? "right-3 left-0 rounded-r-full" : "left-3 right-0 rounded-l-full",
            indicator.visible ? "opacity-100" : "opacity-0",
            hasMeasured
              ? "transition-[transform,opacity] duration-200 ease-out"
              : "transition-opacity duration-150"
          )}
          style={{
            transform: `translate3d(0, ${indicator.top}px, 0)`,
            height: `${indicator.height}px`,
          }}
        >
          {/* Top Outer Concave Curve */}
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            className={cn(
              "absolute -top-5 text-background pointer-events-none",
              isRtl ? "left-0" : "right-0"
            )}
          >
            <path
              fill="currentColor"
              d={
                isRtl
                  ? "M 0 0 A 20 20 0 0 0 20 20 L 0 20 Z"
                  : "M 20 0 A 20 20 0 0 1 0 20 L 20 20 Z"
              }
            />
          </svg>

          {/* Bottom Outer Concave Curve */}
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            className={cn(
              "absolute -bottom-5 text-background pointer-events-none",
              isRtl ? "left-0" : "right-0"
            )}
          >
            <path
              fill="currentColor"
              d={
                isRtl
                  ? "M 0 20 A 20 20 0 0 1 20 0 L 0 0 Z"
                  : "M 20 20 A 20 20 0 0 0 0 0 L 20 0 Z"
              }
            />
          </svg>
        </div>

        {renderGroup(mainTitle, mainItems, "main")}

        <Separator className="mx-6 w-auto bg-white/15" />

        {renderGroup(moreTitle, moreItems, "more")}
      </div>
    </div>
  )
}
