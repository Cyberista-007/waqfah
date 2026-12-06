import {
  BookCheck,
  BookOpen,
  Compass,
  Flame,
  GraduationCap,
  HandHeart,
  Headphones,
  Heart,
  HelpCircle,
  ListMusic,
  Mail,
  Medal,
  Scale,
  Shield,
  Sparkles,
  TriangleAlert,
  Trophy,
} from 'lucide-react';
import type React from 'react';

export interface DirectoryItem {
  href: string;
  label: string;
  icon: React.ElementType;
  color: string;
}

export interface DirectoryGroup {
  id: string;
  label: string;
  items: DirectoryItem[];
}

export const DIRECTORY_GROUPS: DirectoryGroup[] = [
  {
    id: 'worship',
    label: 'العبادات والرقائق',
    items: [
      { href: '/adhkar', label: 'الأذكار', icon: Headphones, color: 'text-cyan-500' },
      { href: '/dua', label: 'الأدعية', icon: HandHeart, color: 'text-rose-500' },
      { href: '/prayer', label: 'الصلاة والخشوع', icon: Sparkles, color: 'text-teal-500' },
      { href: '/muhlikat', label: 'المهلكات', icon: TriangleAlert, color: 'text-red-500' },
      { href: '/chastity', label: 'درع العفة', icon: Shield, color: 'text-slate-400' },
      { href: '/accountability', label: 'محاسبة النفس', icon: BookCheck, color: 'text-emerald-500' },
    ],
  },
  {
    id: 'knowledge',
    label: 'التأصيل والعلوم',
    items: [
      { href: '/curriculums', label: 'المناهج العلمية', icon: GraduationCap, color: 'text-orange-500' },
      { href: '/memorize', label: 'حفظ المتون', icon: BookOpen, color: 'text-indigo-500' },
      { href: '/sciences-tree', label: 'شجرة العلوم', icon: Compass, color: 'text-teal-500' },
      { href: '/shubuhat', label: 'رد الشبهات', icon: Shield, color: 'text-indigo-500' },
      { href: '/essentials', label: 'الأساسيات', icon: BookCheck, color: 'text-cyan-500' },
      { href: '/mirath', label: 'المواريث', icon: Scale, color: 'text-yellow-500' },
      { href: '/stories', label: 'القصص والعبر', icon: Sparkles, color: 'text-violet-500' },
      { href: '/qa', label: 'سؤال وجواب', icon: HelpCircle, color: 'text-blue-500' },
    ],
  },
  {
    id: 'sections',
    label: 'أقسام ومبادرات',
    items: [
      { href: '/bayan', label: 'بيان', icon: Sparkles, color: 'text-violet-500' },
      { href: '/athar', label: 'أثر', icon: Compass, color: 'text-amber-500' },
      { href: '/namaa', label: 'نماء', icon: Scale, color: 'text-emerald-500' },
      { href: '/adab', label: 'أدب', icon: BookCheck, color: 'text-sky-500' },
      { href: '/kanaf', label: 'كنف', icon: Heart, color: 'text-rose-500' },
      { href: '/playlists', label: 'قوائم التشغيل', icon: ListMusic, color: 'text-pink-500' },
      { href: '/challenges', label: 'التحديات', icon: Flame, color: 'text-orange-500' },
      { href: '/badges', label: 'الأوسمة', icon: Medal, color: 'text-amber-500' },
      { href: '/leaderboard', label: 'لوحة الصدارة', icon: Trophy, color: 'text-yellow-500' },
      { href: '/contact', label: 'اتصل بنا', icon: Mail, color: 'text-cyan-500' },
    ],
  },
];
