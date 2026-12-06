'use client';

import { useState, useEffect, useRef } from 'react';
import { ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';

const RADIUS = 18;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function BackToTop() {
  const [isVisible, setIsVisible] = useState(false);
  const progressCircleRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    let rafId: number | null = null;

    const update = () => {
      rafId = null;
      const scrollY = window.scrollY;
      const shouldShow = scrollY > 350;
      setIsVisible((prev) => (prev !== shouldShow ? shouldShow : prev));

      const circle = progressCircleRef.current;
      if (circle) {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const pct = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0;
        circle.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - pct));
      }
    };

    const handleScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (!isVisible) return null;

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="الرجوع إلى أعلى الصفحة"
      title="الرجوع إلى أعلى الصفحة"
      className={cn(
        'fixed bottom-24 right-4 md:bottom-8 md:right-8 z-30 flex items-center justify-center w-11 h-11 md:w-12 md:h-12 rounded-full',
        'bg-background/90 backdrop-blur-md border border-border shadow-xl text-foreground',
        'hover:border-primary/40 hover:text-primary hover:scale-105 active:scale-95 transition-all duration-150 group cursor-pointer'
      )}
    >
      <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 44 44">
        <circle
          cx="22"
          cy="22"
          r={RADIUS}
          className="text-muted-foreground/20"
          strokeWidth="2.5"
          stroke="currentColor"
          fill="transparent"
        />
        <circle
          ref={progressCircleRef}
          cx="22"
          cy="22"
          r={RADIUS}
          className="text-primary"
          strokeWidth="2.5"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE}
          strokeLinecap="round"
          stroke="currentColor"
          fill="transparent"
        />
      </svg>

      <ArrowUp className="w-5 h-5 relative z-10 transition-transform duration-200 group-hover:-translate-y-0.5" />
    </button>
  );
}
