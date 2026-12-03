import React from 'react';
import { cn } from '@/lib/utils';

type LogoProps = { className?: string };

export const SECTION_LOGO_MAP: Record<string, string> = {
  '/hadith': '/logos/hadith.webp',
  '/quran': '/logos/quran.webp',
  '/adhkar': '/logos/adhkar.webp',
  '/dua': '/logos/dua.webp',
  '/books': '/logos/books.webp',
  '/playlists': '/logos/playlists.webp',
  '/bayan': '/logos/bayan.webp',
  '/athar': '/logos/athar.webp',
  '/namaa': '/logos/namaa.webp',
  '/mirath': '/logos/mirath.webp',
  '/adab': '/logos/adab.webp',
  '/kanaf': '/logos/kanaf.webp',
  '/aqeedah': '/logos/aqeedah.webp',
  '/essentials': '/logos/essentials.webp',
  '/sciences-tree': '/logos/sciences-tree.webp',
  '/memorize': '/logos/memorize.webp',
  '/curriculums': '/logos/curriculums.webp',
  '/shubuhat': '/logos/shubuhat.webp',
  '/muhlikat': '/logos/muhlikat.webp',
  '/chastity': '/logos/chastity.webp',
  '/accountability': '/logos/accountability.webp',
  '/challenges': '/logos/challenges.webp',
  '/badges': '/logos/badges.webp',
  '/leaderboard': '/logos/leaderboard.webp',
  '/qa': '/logos/qa.webp',
  '/contact': '/logos/contact.webp',
};

export const SECTION_LOGO_ITEMS: { href: string; label: string; logo: string }[] = [
  { href: '/hadith', label: 'الحديث النبوي', logo: '/logos/hadith.webp' },
  { href: '/quran', label: 'آيات قرآنية', logo: '/logos/quran.webp' },
  { href: '/adhkar', label: 'الأذكار والتسبيحات', logo: '/logos/adhkar.webp' },
  { href: '/dua', label: 'الأدعية المأثورة', logo: '/logos/dua.webp' },
  { href: '/books', label: 'الكتب', logo: '/logos/books.webp' },
  { href: '/playlists', label: 'قوائم التشغيل', logo: '/logos/playlists.webp' },
  { href: '/bayan', label: 'بيان', logo: '/logos/bayan.webp' },
  { href: '/athar', label: 'أثر', logo: '/logos/athar.webp' },
  { href: '/namaa', label: 'نماء', logo: '/logos/namaa.webp' },
  { href: '/mirath', label: 'المواريث', logo: '/logos/mirath.webp' },
  { href: '/adab', label: 'أدب', logo: '/logos/adab.webp' },
  { href: '/kanaf', label: 'كنف', logo: '/logos/kanaf.webp' },
  { href: '/aqeedah', label: 'العقيدة', logo: '/logos/aqeedah.webp' },
  { href: '/essentials', label: 'ما لا يسع المسلم جهله', logo: '/logos/essentials.webp' },
  { href: '/sciences-tree', label: 'شجرة العلوم', logo: '/logos/sciences-tree.webp' },
  { href: '/memorize', label: 'حافظ المتون', logo: '/logos/memorize.webp' },
  { href: '/curriculums', label: 'المناهج التعليمية', logo: '/logos/curriculums.webp' },
  { href: '/shubuhat', label: 'تفنيد الشبهات', logo: '/logos/shubuhat.webp' },
  { href: '/muhlikat', label: 'المهلكات', logo: '/logos/muhlikat.webp' },
  { href: '/chastity', label: 'درع العفة', logo: '/logos/chastity.webp' },
  { href: '/accountability', label: 'محاسبة النفس', logo: '/logos/accountability.webp' },
  { href: '/challenges', label: 'التحديات', logo: '/logos/challenges.webp' },
  { href: '/badges', label: 'الأوسمة', logo: '/logos/badges.webp' },
  { href: '/leaderboard', label: 'لوحة الصدارة', logo: '/logos/leaderboard.webp' },
  { href: '/qa', label: 'سؤال وجواب', logo: '/logos/qa.webp' },
  { href: '/contact', label: 'تواصل معنا', logo: '/logos/contact.webp' },
];

function BrandLogoImg({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={cn(
        'w-7 h-7 rounded-lg object-cover shrink-0 shadow-sm ring-1 ring-black/10 dark:ring-white/10',
        className
      )}
    />
  );
}

export const LogoHadith = ({ className }: LogoProps) => <BrandLogoImg src="/logos/hadith.webp" alt="الحديث" className={className} />;
export const LogoQuran = ({ className }: LogoProps) => <BrandLogoImg src="/logos/quran.webp" alt="القرآن" className={className} />;
export const LogoAdhkar = ({ className }: LogoProps) => <BrandLogoImg src="/logos/adhkar.webp" alt="الأذكار" className={className} />;
export const LogoDua = ({ className }: LogoProps) => <BrandLogoImg src="/logos/dua.webp" alt="الأدعية" className={className} />;
export const LogoBooks = ({ className }: LogoProps) => <BrandLogoImg src="/logos/books.webp" alt="الكتب" className={className} />;
export const LogoPlaylists = ({ className }: LogoProps) => <BrandLogoImg src="/logos/playlists.webp" alt="قوائم التشغيل" className={className} />;
export const LogoBayan = ({ className }: LogoProps) => <BrandLogoImg src="/logos/bayan.webp" alt="بيان" className={className} />;
export const LogoAthar = ({ className }: LogoProps) => <BrandLogoImg src="/logos/athar.webp" alt="أثر" className={className} />;
export const LogoNamaa = ({ className }: LogoProps) => <BrandLogoImg src="/logos/namaa.webp" alt="نماء" className={className} />;
export const LogoMirath = ({ className }: LogoProps) => <BrandLogoImg src="/logos/mirath.webp" alt="المواريث" className={className} />;
export const LogoAdab = ({ className }: LogoProps) => <BrandLogoImg src="/logos/adab.webp" alt="أدب" className={className} />;
export const LogoKanaf = ({ className }: LogoProps) => <BrandLogoImg src="/logos/kanaf.webp" alt="كنف" className={className} />;
export const LogoAqeedah = ({ className }: LogoProps) => <BrandLogoImg src="/logos/aqeedah.webp" alt="العقيدة" className={className} />;
export const LogoEssentials = ({ className }: LogoProps) => <BrandLogoImg src="/logos/essentials.webp" alt="ما لا يسع المسلم جهله" className={className} />;
export const LogoSciencesTree = ({ className }: LogoProps) => <BrandLogoImg src="/logos/sciences-tree.webp" alt="شجرة العلوم" className={className} />;
export const LogoMemorize = ({ className }: LogoProps) => <BrandLogoImg src="/logos/memorize.webp" alt="حافظ المتون" className={className} />;
export const LogoCurriculums = ({ className }: LogoProps) => <BrandLogoImg src="/logos/curriculums.webp" alt="المناهج" className={className} />;
export const LogoShubuhat = ({ className }: LogoProps) => <BrandLogoImg src="/logos/shubuhat.webp" alt="تفنيد الشبهات" className={className} />;
export const LogoMuhlikat = ({ className }: LogoProps) => <BrandLogoImg src="/logos/muhlikat.webp" alt="المهلكات" className={className} />;
export const LogoChastity = ({ className }: LogoProps) => <BrandLogoImg src="/logos/chastity.webp" alt="درع العفة" className={className} />;
export const LogoAccountability = ({ className }: LogoProps) => <BrandLogoImg src="/logos/accountability.webp" alt="محاسبة النفس" className={className} />;
export const LogoChallenges = ({ className }: LogoProps) => <BrandLogoImg src="/logos/challenges.webp" alt="التحديات" className={className} />;
export const LogoBadges = ({ className }: LogoProps) => <BrandLogoImg src="/logos/badges.webp" alt="الأوسمة" className={className} />;
export const LogoLeaderboard = ({ className }: LogoProps) => <BrandLogoImg src="/logos/leaderboard.webp" alt="لوحة الصدارة" className={className} />;
export const LogoQA = ({ className }: LogoProps) => <BrandLogoImg src="/logos/qa.webp" alt="سؤال وجواب" className={className} />;
export const LogoContact = ({ className }: LogoProps) => <BrandLogoImg src="/logos/contact.webp" alt="تواصل معنا" className={className} />;
export const LogoAdmin = ({ className }: LogoProps) => (
  <span
    className={cn(
      'w-7 h-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-sm text-[10px] font-black',
      className
    )}
  >
    إدارة
  </span>
);
