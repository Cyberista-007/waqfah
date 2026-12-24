'use client';

import { useMemo, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { normalizeArabicText } from '@/lib/arabic-search';
import { cn } from '@/lib/utils';

export interface FacetOption {
  id: string;
  label: string;
  subtitle?: string;
  count?: number;
}

interface SearchableFacetSelectProps {
  label: string;
  placeholder: string;
  allLabel: string;
  options: FacetOption[];
  value: string;
  onChange: (value: string) => void;
  icon?: React.ComponentType<{ className?: string }>;
  className?: string;
}

export function SearchableFacetSelect({
  label,
  placeholder,
  allLabel,
  options,
  value,
  onChange,
  icon: Icon,
  className,
}: SearchableFacetSelectProps) {
  const [open, setOpen] = useState(false);
  const [filterText, setFilterText] = useState('');

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = normalizeArabicText(filterText.trim());
    if (!q) return options;
    return options.filter(
      (opt) =>
        normalizeArabicText(opt.label).includes(q) ||
        (opt.subtitle && normalizeArabicText(opt.subtitle).includes(q))
    );
  }, [options, filterText]);

  return (
    <div className={cn('space-y-1.5', className)}>
      <span className="text-[11px] font-bold text-muted-foreground flex items-center gap-1.5">
        {Icon && <Icon className="w-3.5 h-3.5 text-primary" />}
        <span>{label}</span>
      </span>

      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setFilterText('');
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              'h-10 w-full px-3 rounded-xl border bg-background text-right flex items-center justify-between gap-2 text-xs font-bold transition-colors cursor-pointer',
              selectedOption
                ? 'border-primary/50 text-foreground bg-primary/5'
                : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'
            )}
          >
            <span className="truncate">{selectedOption ? selectedOption.label : allLabel}</span>
            <span className="flex items-center gap-1 shrink-0">
              {selectedOption && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation();
                      onChange('');
                    }
                  }}
                  aria-label={`مسح ${label}`}
                  className="p-0.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3 h-3" />
                </span>
              )}
              <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', open && 'rotate-180')} />
            </span>
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="start"
          sideOffset={6}
          dir="rtl"
          className="w-[min(320px,calc(100vw-2rem))] p-2.5 rounded-2xl border-border bg-popover text-popover-foreground shadow-xl space-y-2"
        >
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={placeholder}
              className="h-9 pr-8 pl-3 rounded-xl text-xs bg-muted/50 border-border"
            />
          </div>

          <div
            role="listbox"
            className="max-h-60 overflow-y-auto overscroll-contain pl-1 space-y-1 [scrollbar-width:thin]"
          >
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className={cn(
                'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-colors text-right cursor-pointer',
                !value
                  ? 'bg-primary/15 text-primary'
                  : 'text-foreground hover:bg-muted'
              )}
            >
              <span>{allLabel}</span>
              {!value && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>

            {filteredOptions.length === 0 ? (
              <p className="text-center py-6 text-xs text-muted-foreground">
                لا توجد خيارات مطابقة
              </p>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = value === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.id);
                      setOpen(false);
                    }}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition-colors text-right cursor-pointer',
                      isSelected
                        ? 'bg-primary/15 text-primary font-bold'
                        : 'text-foreground/90 hover:bg-muted font-medium'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{opt.label}</p>
                      {opt.subtitle && (
                        <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                          {opt.subtitle}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {typeof opt.count === 'number' && opt.count > 0 && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground tabular-nums">
                          {opt.count}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 text-primary" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
