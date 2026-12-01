import React from 'react';
import { cn } from '@/lib/utils';

type LogoProps = { className?: string };

export const SECTION_LOGO_MAP: Record<string, string> = {
  '/hadith': '/logos/hadith.jpg',
  '/quran': '/logos/quran.jpg',
  '/adhkar': '/logos/adhkar.jpg',
  '/dua': '/logos/dua.jpg',
  '/books': '/logos/books.jpg',
  '/playlists': '/logos/playlists.jpg',
  '/bayan': '/logos/bayan.jpg',
  '/athar': '/logos/athar.jpg',
  '/namaa': '/logos/namaa.jpg',
  '/mirath': '/logos/mirath.jpg',
  '/adab': '/logos/adab.jpg',
  '/kanaf': '/logos/kanaf.jpg',
  '/aqeedah': '/logos/aqeedah.jpg',
  '/essentials': '/logos/essentials.jpg',
  '/sciences-tree': '/logos/sciences-tree.jpg',
  '/memorize': '/logos/memorize.jpg',
  '/curriculums': '/logos/curriculums.jpg',
  '/shubuhat': '/logos/shubuhat.jpg',
  '/muhlikat': '/logos/muhlikat.jpg',
  '/chastity': '/logos/chastity.jpg',
  '/accountability': '/logos/accountability.jpg',
  '/challenges': '/logos/challenges.jpg',
  '/badges': '/logos/badges.jpg',
  '/leaderboard': '/logos/leaderboard.jpg',
  '/qa': '/logos/qa.jpg',
  '/contact': '/logos/contact.jpg',
};

export const SECTION_LOGO_ITEMS: { href: string; label: string; logo: string }[] = [
  { href: '/hadith', label: 'الحديث النبوي', logo: '/logos/hadith.jpg' },
  { href: '/quran', label: 'آيات قرآنية', logo: '/logos/quran.jpg' },
  { href: '/adhkar', label: 'الأذكار والتسبيحات', logo: '/logos/adhkar.jpg' },
  { href: '/dua', label: 'الأدعية المأثورة', logo: '/logos/dua.jpg' },
  { href: '/books', label: 'الكتب', logo: '/logos/books.jpg' },
  { href: '/playlists', label: 'قوائم التشغيل', logo: '/logos/playlists.jpg' },
  { href: '/bayan', label: 'بيان', logo: '/logos/bayan.jpg' },
  { href: '/athar', label: 'أثر', logo: '/logos/athar.jpg' },
  { href: '/namaa', label: 'نماء', logo: '/logos/namaa.jpg' },
  { href: '/mirath', label: 'المواريث', logo: '/logos/mirath.jpg' },
  { href: '/adab', label: 'أدب', logo: '/logos/adab.jpg' },
  { href: '/kanaf', label: 'كنف', logo: '/logos/kanaf.jpg' },
  { href: '/aqeedah', label: 'العقيدة', logo: '/logos/aqeedah.jpg' },
  { href: '/essentials', label: 'ما لا يسع المسلم جهله', logo: '/logos/essentials.jpg' },
  { href: '/sciences-tree', label: 'شجرة العلوم', logo: '/logos/sciences-tree.jpg' },
  { href: '/memorize', label: 'حافظ المتون', logo: '/logos/memorize.jpg' },
  { href: '/curriculums', label: 'المناهج التعليمية', logo: '/logos/curriculums.jpg' },
  { href: '/shubuhat', label: 'تفنيد الشبهات', logo: '/logos/shubuhat.jpg' },
  { href: '/muhlikat', label: 'المهلكات', logo: '/logos/muhlikat.jpg' },
  { href: '/chastity', label: 'درع العفة', logo: '/logos/chastity.jpg' },
  { href: '/accountability', label: 'محاسبة النفس', logo: '/logos/accountability.jpg' },
  { href: '/challenges', label: 'التحديات', logo: '/logos/challenges.jpg' },
  { href: '/badges', label: 'الأوسمة', logo: '/logos/badges.jpg' },
  { href: '/leaderboard', label: 'لوحة الصدارة', logo: '/logos/leaderboard.jpg' },
  { href: '/qa', label: 'سؤال وجواب', logo: '/logos/qa.jpg' },
  { href: '/contact', label: 'تواصل معنا', logo: '/logos/contact.jpg' },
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
export const LogoDua = ({ className }: LogoProps) => <BrandLogoImg src="/logos/dua.jpg" alt="الأدعية" className={className} />;
export const LogoBooks = ({ className }: LogoProps) => <BrandLogoImg src="/logos/books.jpg" alt="الكتب" className={className} />;
export const LogoPlaylists = ({ className }: LogoProps) => <BrandLogoImg src="/logos/playlists.jpg" alt="قوائم التشغيل" className={className} />;
export const LogoBayan = ({ className }: LogoProps) => <BrandLogoImg src="/logos/bayan.jpg" alt="بيان" className={className} />;
export const LogoAthar = ({ className }: LogoProps) => <BrandLogoImg src="/logos/athar.jpg" alt="أثر" className={className} />;
export const LogoNamaa = ({ className }: LogoProps) => <BrandLogoImg src="/logos/namaa.jpg" alt="نماء" className={className} />;
export const LogoMirath = ({ className }: LogoProps) => <BrandLogoImg src="/logos/mirath.jpg" alt="المواريث" className={className} />;
export const LogoAdab = ({ className }: LogoProps) => <BrandLogoImg src="/logos/adab.jpg" alt="أدب" className={className} />;
export const LogoKanaf = ({ className }: LogoProps) => <BrandLogoImg src="/logos/kanaf.jpg" alt="كنف" className={className} />;
export const LogoAqeedah = ({ className }: LogoProps) => <BrandLogoImg src="/logos/aqeedah.jpg" alt="العقيدة" className={className} />;
export const LogoEssentials = ({ className }: LogoProps) => <BrandLogoImg src="/logos/essentials.jpg" alt="ما لا يسع المسلم جهله" className={className} />;
export const LogoSciencesTree = ({ className }: LogoProps) => <BrandLogoImg src="/logos/sciences-tree.jpg" alt="شجرة العلوم" className={className} />;
export const LogoMemorize = ({ className }: LogoProps) => <BrandLogoImg src="/logos/memorize.jpg" alt="حافظ المتون" className={className} />;
export const LogoCurriculums = ({ className }: LogoProps) => <BrandLogoImg src="/logos/curriculums.jpg" alt="المناهج" className={className} />;
export const LogoShubuhat = ({ className }: LogoProps) => <BrandLogoImg src="/logos/shubuhat.jpg" alt="تفنيد الشبهات" className={className} />;
export const LogoMuhlikat = ({ className }: LogoProps) => <BrandLogoImg src="/logos/muhlikat.jpg" alt="المهلكات" className={className} />;
export const LogoChastity = ({ className }: LogoProps) => <BrandLogoImg src="/logos/chastity.jpg" alt="درع العفة" className={className} />;
export const LogoAccountability = ({ className }: LogoProps) => <BrandLogoImg src="/logos/accountability.jpg" alt="محاسبة النفس" className={className} />;
export const LogoChallenges = ({ className }: LogoProps) => <BrandLogoImg src="/logos/challenges.jpg" alt="التحديات" className={className} />;
export const LogoBadges = ({ className }: LogoProps) => <BrandLogoImg src="/logos/badges.jpg" alt="الأوسمة" className={className} />;
export const LogoLeaderboard = ({ className }: LogoProps) => <BrandLogoImg src="/logos/leaderboard.jpg" alt="لوحة الصدارة" className={className} />;
export const LogoQA = ({ className }: LogoProps) => <BrandLogoImg src="/logos/qa.jpg" alt="سؤال وجواب" className={className} />;
export const LogoContact = ({ className }: LogoProps) => <BrandLogoImg src="/logos/contact.jpg" alt="تواصل معنا" className={className} />;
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
