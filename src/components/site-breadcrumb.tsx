'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft, Home } from 'lucide-react';
import { cn } from '@/lib/utils';

const SEGMENT_LABELS: Record<string, string> = {
  hadith: 'الحديث النبوي',
  bukhari: 'صحيح البخاري',
  muslim: 'صحيح مسلم',
  abudawud: 'سنن أبي داود',
  tirmidhi: 'جامع الترمذي',
  nasai: 'سنن النسائي',
  ibnmajah: 'سنن ابن ماجه',
  malik: 'موطأ مالك',
  ahmad: 'مسند أحمد',
  darimi: 'سنن الدارمي',
  riyadussaliheen: 'رياض الصالحين',
  quran: 'المصحف الشريف',
  programs: 'القنوات والبرامج',
  lectures: 'المحاضرات',
  series: 'السلاسل العلمية',
  shorts: 'مقاطع قصيرة',
  books: 'المكتبة المقروءة',
  adhkar: 'الأذكار والتسبيحات',
  prayer: 'مواقيت الصلاة',
  radio: 'الإذاعة',
  podcasts: 'البودكاست',
  pathways: 'المسارات العلمية',
  topics: 'المواضيع',
  stories: 'قصص الأنبياء',
  shubuhat: 'دفع الشبهات',
  essentials: 'ما لا يسع المسلم جهله',
  memorize: 'الحفظ والمراجعة',
  seerah: 'السيرة النبوية',
  aqeedah: 'العقيدة',
  'sciences-tree': 'شجرة العلوم',
  live: 'البث المباشر',
  search: 'البحث المتقدم',
  rag: 'المساعد البحثي',
  playlists: 'قوائم التشغيل',
  profile: 'ملفي',
  settings: 'الإعدادات',
  donations: 'ادعمنا',
  contact: 'تواصل معنا',
  qa: 'الأسئلة والأجوبة',
  challenges: 'التحديات',
  badges: 'الأوسمة',
  leaderboard: 'لوحة الشرف',
  schedule: 'الجدول',
  palestine: 'فلسطين',
  dua: 'الأدعية',
  adab: 'الآداب',
  chastity: 'العفاف',
  muhlikat: 'المهلكات',
  accountability: 'محاسبة النفس',
  athar: 'أثر',
  bayan: 'بيان',
  kanaf: 'كنف',
  mirath: 'ميراث',
  namaa: 'نماء',
  admin: 'لوحة الإدارة',
};

function formatSegment(segment: string): string {
  const lower = segment.toLowerCase();
  if (SEGMENT_LABELS[lower]) return SEGMENT_LABELS[lower];
  try {
    return decodeURIComponent(segment).replace(/-/g, ' ');
  } catch {
    return segment.replace(/-/g, ' ');
  }
}

export function SiteBreadcrumb() {
  const pathname = usePathname();

  if (!pathname || pathname === '/') return null;

  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  const crumbs = segments.map((seg, idx) => {
    const href = '/' + segments.slice(0, idx + 1).join('/');
    const isLast = idx === segments.length - 1;
    return {
      label: formatSegment(seg),
      href,
      isLast,
    };
  });

  return (
    <div className="w-full border-b border-border/50 bg-background/70 backdrop-blur-md" dir="rtl">
      <div className="container mx-auto max-w-7xl px-3 sm:px-6 py-2">
        <nav
          aria-label="مسار التنقل"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs font-bold"
        >
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-muted-foreground hover:text-primary hover:bg-muted/60 transition-colors shrink-0"
          >
            <Home className="w-3.5 h-3.5" />
            <span>الرئيسية</span>
          </Link>

          {crumbs.map((crumb) => (
            <div key={crumb.href} className="flex items-center gap-1.5 shrink-0">
              <ChevronLeft className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
              {crumb.isLast ? (
                <span
                  className={cn(
                    'px-3 py-1 rounded-full bg-primary/10 text-primary font-black border border-primary/20 truncate max-w-[220px] sm:max-w-xs'
                  )}
                >
                  {crumb.label}
                </span>
              ) : (
                <Link
                  href={crumb.href}
                  className="px-2.5 py-1 rounded-full text-muted-foreground hover:text-primary hover:bg-muted/60 transition-colors truncate max-w-[180px]"
                >
                  {crumb.label}
                </Link>
              )}
            </div>
          ))}
        </nav>
      </div>
    </div>
  );
}
