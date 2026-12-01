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
  { href: '/hadith', label: 'Ø§Ù„Ø­Ø¯ÙŠØ« Ø§Ù„Ù†Ø¨ÙˆÙŠ', logo: '/logos/hadith.webp' },
  { href: '/quran', label: 'Ø¢ÙŠØ§Øª Ù‚Ø±Ø¢Ù†ÙŠØ©', logo: '/logos/quran.webp' },
  { href: '/adhkar', label: 'Ø§Ù„Ø£Ø°ÙƒØ§Ø± ÙˆØ§Ù„ØªØ³Ø¨ÙŠØ­Ø§Øª', logo: '/logos/adhkar.webp' },
  { href: '/dua', label: 'Ø§Ù„Ø£Ø¯Ø¹ÙŠØ© Ø§Ù„Ù…Ø£Ø«ÙˆØ±Ø©', logo: '/logos/dua.webp' },
  { href: '/books', label: 'Ø§Ù„ÙƒØªØ¨', logo: '/logos/books.webp' },
  { href: '/playlists', label: 'Ù‚ÙˆØ§Ø¦Ù… Ø§Ù„ØªØ´ØºÙŠÙ„', logo: '/logos/playlists.webp' },
  { href: '/bayan', label: 'Ø¨ÙŠØ§Ù†', logo: '/logos/bayan.webp' },
  { href: '/athar', label: 'Ø£Ø«Ø±', logo: '/logos/athar.webp' },
  { href: '/namaa', label: 'Ù†Ù…Ø§Ø¡', logo: '/logos/namaa.webp' },
  { href: '/mirath', label: 'Ø§Ù„Ù…ÙˆØ§Ø±ÙŠØ«', logo: '/logos/mirath.webp' },
  { href: '/adab', label: 'Ø£Ø¯Ø¨', logo: '/logos/adab.webp' },
  { href: '/kanaf', label: 'ÙƒÙ†Ù', logo: '/logos/kanaf.webp' },
  { href: '/aqeedah', label: 'Ø§Ù„Ø¹Ù‚ÙŠØ¯Ø©', logo: '/logos/aqeedah.webp' },
  { href: '/essentials', label: 'Ù…Ø§ Ù„Ø§ ÙŠØ³Ø¹ Ø§Ù„Ù…Ø³Ù„Ù… Ø¬Ù‡Ù„Ù‡', logo: '/logos/essentials.webp' },
  { href: '/sciences-tree', label: 'Ø´Ø¬Ø±Ø© Ø§Ù„Ø¹Ù„ÙˆÙ…', logo: '/logos/sciences-tree.webp' },
  { href: '/memorize', label: 'Ø­Ø§ÙØ¸ Ø§Ù„Ù…ØªÙˆÙ†', logo: '/logos/memorize.webp' },
  { href: '/curriculums', label: 'Ø§Ù„Ù…Ù†Ø§Ù‡Ø¬ Ø§Ù„ØªØ¹Ù„ÙŠÙ…ÙŠØ©', logo: '/logos/curriculums.webp' },
  { href: '/shubuhat', label: 'ØªÙÙ†ÙŠØ¯ Ø§Ù„Ø´Ø¨Ù‡Ø§Øª', logo: '/logos/shubuhat.webp' },
  { href: '/muhlikat', label: 'Ø§Ù„Ù…Ù‡Ù„ÙƒØ§Øª', logo: '/logos/muhlikat.webp' },
  { href: '/chastity', label: 'Ø¯Ø±Ø¹ Ø§Ù„Ø¹ÙØ©', logo: '/logos/chastity.webp' },
  { href: '/accountability', label: 'Ù…Ø­Ø§Ø³Ø¨Ø© Ø§Ù„Ù†ÙØ³', logo: '/logos/accountability.webp' },
  { href: '/challenges', label: 'Ø§Ù„ØªØ­Ø¯ÙŠØ§Øª', logo: '/logos/challenges.webp' },
  { href: '/badges', label: 'Ø§Ù„Ø£ÙˆØ³Ù…Ø©', logo: '/logos/badges.webp' },
  { href: '/leaderboard', label: 'Ù„ÙˆØ­Ø© Ø§Ù„ØµØ¯Ø§Ø±Ø©', logo: '/logos/leaderboard.webp' },
  { href: '/qa', label: 'Ø³Ø¤Ø§Ù„ ÙˆØ¬ÙˆØ§Ø¨', logo: '/logos/qa.webp' },
  { href: '/contact', label: 'ØªÙˆØ§ØµÙ„ Ù…Ø¹Ù†Ø§', logo: '/logos/contact.webp' },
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

export const LogoHadith = ({ className }: LogoProps) => <BrandLogoImg src="/logos/hadith.webp" alt="Ø§Ù„Ø­Ø¯ÙŠØ«" className={className} />;
export const LogoQuran = ({ className }: LogoProps) => <BrandLogoImg src="/logos/quran.webp" alt="Ø§Ù„Ù‚Ø±Ø¢Ù†" className={className} />;
export const LogoAdhkar = ({ className }: LogoProps) => <BrandLogoImg src="/logos/adhkar.webp" alt="Ø§Ù„Ø£Ø°ÙƒØ§Ø±" className={className} />;
export const LogoDua = ({ className }: LogoProps) => <BrandLogoImg src="/logos/dua.webp" alt="Ø§Ù„Ø£Ø¯Ø¹ÙŠØ©" className={className} />;
export const LogoBooks = ({ className }: LogoProps) => <BrandLogoImg src="/logos/books.webp" alt="Ø§Ù„ÙƒØªØ¨" className={className} />;
export const LogoPlaylists = ({ className }: LogoProps) => <BrandLogoImg src="/logos/playlists.webp" alt="Ù‚ÙˆØ§Ø¦Ù… Ø§Ù„ØªØ´ØºÙŠÙ„" className={className} />;
export const LogoBayan = ({ className }: LogoProps) => <BrandLogoImg src="/logos/bayan.webp" alt="Ø¨ÙŠØ§Ù†" className={className} />;
export const LogoAthar = ({ className }: LogoProps) => <BrandLogoImg src="/logos/athar.webp" alt="Ø£Ø«Ø±" className={className} />;
export const LogoNamaa = ({ className }: LogoProps) => <BrandLogoImg src="/logos/namaa.webp" alt="Ù†Ù…Ø§Ø¡" className={className} />;
export const LogoMirath = ({ className }: LogoProps) => <BrandLogoImg src="/logos/mirath.webp" alt="Ø§Ù„Ù…ÙˆØ§Ø±ÙŠØ«" className={className} />;
export const LogoAdab = ({ className }: LogoProps) => <BrandLogoImg src="/logos/adab.webp" alt="Ø£Ø¯Ø¨" className={className} />;
export const LogoKanaf = ({ className }: LogoProps) => <BrandLogoImg src="/logos/kanaf.webp" alt="ÙƒÙ†Ù" className={className} />;
export const LogoAqeedah = ({ className }: LogoProps) => <BrandLogoImg src="/logos/aqeedah.webp" alt="Ø§Ù„Ø¹Ù‚ÙŠØ¯Ø©" className={className} />;
export const LogoEssentials = ({ className }: LogoProps) => <BrandLogoImg src="/logos/essentials.webp" alt="Ù…Ø§ Ù„Ø§ ÙŠØ³Ø¹ Ø§Ù„Ù…Ø³Ù„Ù… Ø¬Ù‡Ù„Ù‡" className={className} />;
export const LogoSciencesTree = ({ className }: LogoProps) => <BrandLogoImg src="/logos/sciences-tree.webp" alt="Ø´Ø¬Ø±Ø© Ø§Ù„Ø¹Ù„ÙˆÙ…" className={className} />;
export const LogoMemorize = ({ className }: LogoProps) => <BrandLogoImg src="/logos/memorize.webp" alt="Ø­Ø§ÙØ¸ Ø§Ù„Ù…ØªÙˆÙ†" className={className} />;
export const LogoCurriculums = ({ className }: LogoProps) => <BrandLogoImg src="/logos/curriculums.webp" alt="Ø§Ù„Ù…Ù†Ø§Ù‡Ø¬" className={className} />;
export const LogoShubuhat = ({ className }: LogoProps) => <BrandLogoImg src="/logos/shubuhat.webp" alt="ØªÙÙ†ÙŠØ¯ Ø§Ù„Ø´Ø¨Ù‡Ø§Øª" className={className} />;
export const LogoMuhlikat = ({ className }: LogoProps) => <BrandLogoImg src="/logos/muhlikat.webp" alt="Ø§Ù„Ù…Ù‡Ù„ÙƒØ§Øª" className={className} />;
export const LogoChastity = ({ className }: LogoProps) => <BrandLogoImg src="/logos/chastity.webp" alt="Ø¯Ø±Ø¹ Ø§Ù„Ø¹ÙØ©" className={className} />;
export const LogoAccountability = ({ className }: LogoProps) => <BrandLogoImg src="/logos/accountability.webp" alt="Ù…Ø­Ø§Ø³Ø¨Ø© Ø§Ù„Ù†ÙØ³" className={className} />;
export const LogoChallenges = ({ className }: LogoProps) => <BrandLogoImg src="/logos/challenges.webp" alt="Ø§Ù„ØªØ­Ø¯ÙŠØ§Øª" className={className} />;
export const LogoBadges = ({ className }: LogoProps) => <BrandLogoImg src="/logos/badges.webp" alt="Ø§Ù„Ø£ÙˆØ³Ù…Ø©" className={className} />;
export const LogoLeaderboard = ({ className }: LogoProps) => <BrandLogoImg src="/logos/leaderboard.webp" alt="Ù„ÙˆØ­Ø© Ø§Ù„ØµØ¯Ø§Ø±Ø©" className={className} />;
export const LogoQA = ({ className }: LogoProps) => <BrandLogoImg src="/logos/qa.webp" alt="Ø³Ø¤Ø§Ù„ ÙˆØ¬ÙˆØ§Ø¨" className={className} />;
export const LogoContact = ({ className }: LogoProps) => <BrandLogoImg src="/logos/contact.webp" alt="ØªÙˆØ§ØµÙ„ Ù…Ø¹Ù†Ø§" className={className} />;
export const LogoAdmin = ({ className }: LogoProps) => (
  <span
    className={cn(
      'w-7 h-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-sm text-[10px] font-black',
      className
    )}
  >
    Ø¥Ø¯Ø§Ø±Ø©
  </span>
);
