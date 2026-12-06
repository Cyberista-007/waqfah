'use client';

import { useState, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Loader2, Check } from 'lucide-react';

type ButtonState = 'idle' | 'loading' | 'success' | 'error';

interface FluidButtonProps {
  onClick?: () => Promise<void> | void;
  children: ReactNode;
  className?: string;
  successText?: string;
  errorText?: string;
  disabled?: boolean;
  variant?: 'primary' | 'outline' | 'ghost';
  'aria-label'?: string;
}

/**
 * Lightweight CSS-animated button that morphs into loading/success/error states
 * without pulling framer-motion into every card.
 */
export function FluidButton({
  onClick,
  children,
  className,
  successText = 'تم!',
  errorText = 'خطأ',
  disabled,
  variant = 'primary',
  'aria-label': ariaLabel,
}: FluidButtonProps) {
  const [state, setState] = useState<ButtonState>('idle');

  const handleClick = async () => {
    if (state !== 'idle' || disabled || !onClick) return;
    setState('loading');
    try {
      await onClick();
      setState('success');
      setTimeout(() => setState('idle'), 2000);
    } catch {
      setState('error');
      setTimeout(() => setState('idle'), 2000);
    }
  };

  const baseClass = cn(
    'relative inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm',
    'transition-all duration-200 overflow-hidden select-none active:scale-[0.96]',
    variant === 'primary' && 'bg-primary text-primary-foreground shadow-[0_0_20px_hsl(var(--primary)/0.3)] hover:shadow-[0_0_30px_hsl(var(--primary)/0.5)]',
    variant === 'outline' && 'border border-border bg-transparent hover:bg-primary/5 hover:border-primary/50',
    variant === 'ghost' && 'bg-transparent hover:bg-primary/10',
    (state === 'loading' || disabled) && 'opacity-80 cursor-not-allowed',
    state === 'success' && 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-400',
    state === 'error' && 'bg-destructive/20 border border-destructive/50 text-destructive',
    className
  );

  return (
    <button
      type="button"
      className={baseClass}
      onClick={handleClick}
      disabled={state === 'loading' || disabled}
      aria-label={ariaLabel}
    >
      {state === 'idle' && <span className="flex items-center gap-2">{children}</span>}
      {state === 'loading' && (
        <span className="flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>جارٍ التنفيذ...</span>
        </span>
      )}
      {state === 'success' && (
        <span className="flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{successText}</span>
        </span>
      )}
      {state === 'error' && (
        <span className="flex items-center gap-2">
          <span>{errorText}</span>
        </span>
      )}
    </button>
  );
}
