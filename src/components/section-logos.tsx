import React from 'react';
import { cn } from '@/lib/utils';

type LogoProps = { className?: string };

export const SECTION_LOGO_MAP: Record<string, string> = {
  '/hadith': '/logos/hadith.jpg',
  '/quran': '/logos/quran.jpg',
  '/adhkar': '/logos/adhkar.jpg',
  '/dua': '/logos/dua.svg',
  '/books': '/logos/books.svg',
  '/playlists': '/logos/playlists.svg',
  '/bayan': '/logos/bayan.jpg',
  '/athar': '/logos/athar.jpg',
  '/namaa': '/logos/namaa.jpg',
  '/mirath': '/logos/mirath.svg',
  '/adab': '/logos/adab.svg',
  '/kanaf': '/logos/kanaf.jpg',
  '/aqeedah': '/logos/aqeedah.jpg',
  '/essentials': '/logos/essentials.svg',
  '/sciences-tree': '/logos/sciences-tree.svg',
  '/memorize': '/logos/memorize.svg',
  '/curriculums': '/logos/curriculums.svg',
  '/shubuhat': '/logos/shubuhat.svg',
  '/muhlikat': '/logos/muhlikat.svg',
  '/chastity': '/logos/chastity.jpg',
  '/accountability': '/logos/accountability.svg',
  '/challenges': '/logos/challenges.svg',
  '/badges': '/logos/badges.svg',
  '/leaderboard': '/logos/leaderboard.svg',
  '/qa': '/logos/qa.svg',
  '/contact': '/logos/contact.svg',
};

export const SECTION_LOGO_ITEMS: { href: string; label: string; logo: string }[] = [
  { href: '/hadith', label: 'الحديث النبوي', logo: '/logos/hadith.jpg' },
  { href: '/quran', label: 'آيات قرآنية', logo: '/logos/quran.jpg' },
  { href: '/adhkar', label: 'الأذكار والتسبيحات', logo: '/logos/adhkar.jpg' },
  { href: '/dua', label: 'الأدعية المأثورة', logo: '/logos/dua.svg' },
  { href: '/books', label: 'الكتب', logo: '/logos/books.svg' },
  { href: '/playlists', label: 'قوائم التشغيل', logo: '/logos/playlists.svg' },
  { href: '/bayan', label: 'بيان', logo: '/logos/bayan.jpg' },
  { href: '/athar', label: 'أثر', logo: '/logos/athar.jpg' },
  { href: '/namaa', label: 'نماء', logo: '/logos/namaa.jpg' },
  { href: '/mirath', label: 'المواريث', logo: '/logos/mirath.svg' },
  { href: '/adab', label: 'أدب', logo: '/logos/adab.svg' },
  { href: '/kanaf', label: 'كنف', logo: '/logos/kanaf.jpg' },
  { href: '/aqeedah', label: 'العقيدة', logo: '/logos/aqeedah.jpg' },
  { href: '/essentials', label: 'ما لا يسع المسلم جهله', logo: '/logos/essentials.svg' },
  { href: '/sciences-tree', label: 'شجرة العلوم', logo: '/logos/sciences-tree.svg' },
  { href: '/memorize', label: 'حافظ المتون', logo: '/logos/memorize.svg' },
  { href: '/curriculums', label: 'المناهج التعليمية', logo: '/logos/curriculums.svg' },
  { href: '/shubuhat', label: 'تفنيد الشبهات', logo: '/logos/shubuhat.svg' },
  { href: '/muhlikat', label: 'المهلكات', logo: '/logos/muhlikat.svg' },
  { href: '/chastity', label: 'درع العفة', logo: '/logos/chastity.jpg' },
  { href: '/accountability', label: 'محاسبة النفس', logo: '/logos/accountability.svg' },
  { href: '/challenges', label: 'التحديات', logo: '/logos/challenges.svg' },
  { href: '/badges', label: 'الأوسمة', logo: '/logos/badges.svg' },
  { href: '/leaderboard', label: 'لوحة الصدارة', logo: '/logos/leaderboard.svg' },
  { href: '/qa', label: 'سؤال وجواب', logo: '/logos/qa.svg' },
  { href: '/contact', label: 'تواصل معنا', logo: '/logos/contact.svg' },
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

export const LogoHadith = ({ className }: LogoProps) => <BrandLogoImg src="/logos/hadith.jpg" alt="الحديث" className={className} />;
export const LogoQuran = ({ className }: LogoProps) => <BrandLogoImg src="/logos/quran.jpg" alt="القرآن" className={className} />;
export const LogoAdhkar = ({ className }: LogoProps) => <BrandLogoImg src="/logos/adhkar.jpg" alt="الأذكار" className={className} />;
export const LogoDua = ({ className }: LogoProps) => <BrandLogoImg src="/logos/dua.svg" alt="الأدعية" className={className} />;
export const LogoBooks = ({ className }: LogoProps) => <BrandLogoImg src="/logos/books.svg" alt="الكتب" className={className} />;
export const LogoPlaylists = ({ className }: LogoProps) => <BrandLogoImg src="/logos/playlists.svg" alt="قوائم التشغيل" className={className} />;
export const LogoBayan = ({ className }: LogoProps) => <BrandLogoImg src="/logos/bayan.jpg" alt="بيان" className={className} />;
export const LogoAthar = ({ className }: LogoProps) => <BrandLogoImg src="/logos/athar.jpg" alt="أثر" className={className} />;
export const LogoNamaa = ({ className }: LogoProps) => <BrandLogoImg src="/logos/namaa.jpg" alt="نماء" className={className} />;
export const LogoMirath = ({ className }: LogoProps) => <BrandLogoImg src="/logos/mirath.svg" alt="المواريث" className={className} />;
export const LogoAdab = ({ className }: LogoProps) => <BrandLogoImg src="/logos/adab.svg" alt="أدب" className={className} />;
export const LogoKanaf = ({ className }: LogoProps) => <BrandLogoImg src="/logos/kanaf.jpg" alt="كنف" className={className} />;
export const LogoAqeedah = ({ className }: LogoProps) => <BrandLogoImg src="/logos/aqeedah.jpg" alt="العقيدة" className={className} />;
export const LogoEssentials = ({ className }: LogoProps) => <BrandLogoImg src="/logos/essentials.svg" alt="ما لا يسع المسلم جهله" className={className} />;
export const LogoSciencesTree = ({ className }: LogoProps) => <BrandLogoImg src="/logos/sciences-tree.svg" alt="شجرة العلوم" className={className} />;
export const LogoMemorize = ({ className }: LogoProps) => <BrandLogoImg src="/logos/memorize.svg" alt="حافظ المتون" className={className} />;
export const LogoCurriculums = ({ className }: LogoProps) => <BrandLogoImg src="/logos/curriculums.svg" alt="المناهج" className={className} />;
export const LogoShubuhat = ({ className }: LogoProps) => <BrandLogoImg src="/logos/shubuhat.svg" alt="تفنيد الشبهات" className={className} />;
export const LogoMuhlikat = ({ className }: LogoProps) => <BrandLogoImg src="/logos/muhlikat.svg" alt="المهلكات" className={className} />;
export const LogoChastity = ({ className }: LogoProps) => <BrandLogoImg src="/logos/chastity.jpg" alt="درع العفة" className={className} />;
export const LogoAccountability = ({ className }: LogoProps) => <BrandLogoImg src="/logos/accountability.svg" alt="محاسبة النفس" className={className} />;
export const LogoChallenges = ({ className }: LogoProps) => <BrandLogoImg src="/logos/challenges.svg" alt="التحديات" className={className} />;
export const LogoBadges = ({ className }: LogoProps) => <BrandLogoImg src="/logos/badges.svg" alt="الأوسمة" className={className} />;
export const LogoLeaderboard = ({ className }: LogoProps) => <BrandLogoImg src="/logos/leaderboard.svg" alt="لوحة الصدارة" className={className} />;
export const LogoQA = ({ className }: LogoProps) => <BrandLogoImg src="/logos/qa.svg" alt="سؤال وجواب" className={className} />;
export const LogoContact = ({ className }: LogoProps) => <BrandLogoImg src="/logos/contact.svg" alt="تواصل معنا" className={className} />;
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
