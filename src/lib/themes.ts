export type ThemeMode = "light" | "dark"

export type ThemeCategory = "default" | "modern" | "islamic" | "classic"

export interface ThemeDefinition {
  name: string
  value: string
  mode: ThemeMode
  category: ThemeCategory
  colors: [string, string, string]
  desc: string
}

export const DEFAULT_LIGHT_THEME = "theme-default-light"
export const DEFAULT_DARK_THEME = "theme-default-dark"

export const themes: ThemeDefinition[] = [
  {
    name: "Bento الزمردي (النهاري) ☀️",
    value: "theme-default-light",
    mode: "light",
    category: "default",
    colors: ["#f6f7fb", "#165a40", "#bef264"],
    desc: "خلفية فاتحة هادئة ببطاقات بيضاء صافية ولمسات زمردية وليمونية",
  },
  {
    name: "Obsidian Bento (الليلي) 🌙",
    value: "theme-default-dark",
    mode: "dark",
    category: "default",
    colors: ["#0f1115", "#27ce83", "#bef264"],
    desc: "فحمي داكن مريح للعين مع لمسات زمردية وليمونية عالية التباين",
  },
  {
    name: "Deep Slate",
    value: "theme-deep-slate",
    mode: "dark",
    category: "modern",
    colors: ["#090e1a", "#3891f1", "#101828"],
    desc: "أزرق رمادي عميق — احترافي وهادئ ومتطور",
  },
  {
    name: "Coral Slate 🎨",
    value: "theme-coral-slate",
    mode: "dark",
    category: "modern",
    colors: ["#222536", "#E85D75", "#7C83FD"],
    desc: "كحلي داكن عصري مع لمسات مرجانية وبنفسجية هادئة",
  },
  {
    name: "Midnight Indigo",
    value: "theme-midnight-indigo",
    mode: "dark",
    category: "modern",
    colors: ["#0d0b1f", "#9171ef", "#1a1640"],
    desc: "بنفسجي كوني عميق — مستوحى من الكون الواسع",
  },
  {
    name: "Golden Dusk",
    value: "theme-golden-dusk",
    mode: "dark",
    category: "classic",
    colors: ["#0e0a06", "#fabc0c", "#1a1108"],
    desc: "ذهبي ملكي فاخر — ليالي العرب والصحاري الملكية",
  },
  {
    name: "Forest Sage",
    value: "theme-forest-sage",
    mode: "dark",
    category: "modern",
    colors: ["#060e09", "#2ec376", "#0c1e10"],
    desc: "أخضر الطبيعة الهادئ — سكينة الغابات والبحر",
  },
  {
    name: "Arctic White",
    value: "theme-arctic-white",
    mode: "light",
    category: "modern",
    colors: ["#f2f7ff", "#0a84ff", "#e5effc"],
    desc: "فاتح نظيف وأنيق — مستوحى من تصميم Apple",
  },
  {
    name: "Desert Gold 🏜️",
    value: "theme-desert-gold",
    mode: "dark",
    category: "classic",
    colors: ["#0f0b05", "#f0a216", "#1a1108"],
    desc: "بُني ذهبي صحراوي — دافئ وفاخر كرمال العرب",
  },
  {
    name: "Ruby Ember 🔥",
    value: "theme-ruby-ember",
    mode: "dark",
    category: "modern",
    colors: ["#0f0505", "#e92c2c", "#1a0808"],
    desc: "أحمر ياقوتي ناري — قوي وجريء كالجمر المتأجج",
  },
  {
    name: "Aqua Deep 🌊",
    value: "theme-aqua-deep",
    mode: "dark",
    category: "modern",
    colors: ["#030c0d", "#0cd7d2", "#061518"],
    desc: "أزرق مائي عميق — هادئ وحديث كعمق البحار",
  },
  {
    name: "Rose Garden 🌸",
    value: "theme-rose-garden",
    mode: "dark",
    category: "modern",
    colors: ["#0e0609", "#f24b82", "#1a0c11"],
    desc: "وردي فاخر راقٍ — دافئ كبتلات الورد الجوري",
  },
  {
    name: "Obsidian Neon ⚫",
    value: "theme-obsidian-neon",
    mode: "dark",
    category: "modern",
    colors: ["#080808", "#1edc64", "#0d0d0d"],
    desc: "أسود عميق ونيون أخضر — عالم رقمي حاد التباين",
  },
  {
    name: "Emerald Oasis 🌴",
    value: "theme-emerald-oasis",
    mode: "dark",
    category: "islamic",
    colors: ["#050c08", "#10b981", "#0b1c12"],
    desc: "أخضر زمردي وذهبي دافئ — مستوحى من واحات النخيل الخصبة",
  },
  {
    name: "Vintage Parchment 📜",
    value: "theme-vintage-parchment",
    mode: "light",
    category: "classic",
    colors: ["#fbf7f0", "#8c6239", "#f2ebd9"],
    desc: "مخطوطة عتيقة دافئة — طابع الكتب والوثائق الكلاسيكية",
  },
  {
    name: "Royal Velvet 👑",
    value: "theme-royal-velvet",
    mode: "dark",
    category: "classic",
    colors: ["#0d0514", "#8b5cf6", "#1a0b29"],
    desc: "بنفسجي مخملي ملكي — مستوحى من الأروقة والتحف الكلاسيكية",
  },
  {
    name: "Ocean Breeze 🌀",
    value: "theme-ocean-breeze",
    mode: "light",
    category: "modern",
    colors: ["#f0f8ff", "#0ea5e9", "#e0f2fe"],
    desc: "نسيم البحر الفاتح — أزرق سماوي صافي مريح ومشرق",
  },
  {
    name: "عاجي وذهبي 🕌",
    value: "theme-ivory-gold",
    mode: "light",
    category: "islamic",
    colors: ["#fcfbf7", "#8a6d2f", "#e8d5a3"],
    desc: "خلفية عاجية دافئة بلمسات ذهبية وقورة ومريحة للقراءة",
  },
  {
    name: "ضباب الخزامى 🌸",
    value: "theme-lavender-mist",
    mode: "light",
    category: "modern",
    colors: ["#f7f5fc", "#6d28d9", "#ddd6fe"],
    desc: "أبيض مائل للبنفسجي الناعم مع لمسات أرجوانية هادئة",
  },
  {
    name: "نسيم النعناع 🌿",
    value: "theme-mint-breeze",
    mode: "light",
    category: "modern",
    colors: ["#f2fbf7", "#0d9488", "#99f6e4"],
    desc: "فاتح منعش بدرجات التركواز والنعناع الهادئة للعين",
  },
  {
    name: "زهر الورد 🌷",
    value: "theme-rose-blossom",
    mode: "light",
    category: "modern",
    colors: ["#fff7f9", "#be123c", "#fecdd3"],
    desc: "أبيض ناعم بلمسات وردية أنيقة ومشرقة",
  },
  {
    name: "رمال الحجاز 🏜️",
    value: "theme-warm-sand",
    mode: "light",
    category: "classic",
    colors: ["#faf6f0", "#b45309", "#fde68a"],
    desc: "كريمي دافئ مستوحى من الرمال الذهبية والخط العربي",
  },
  {
    name: "سماء الضحى ☀️",
    value: "theme-sky-indigo",
    mode: "light",
    category: "modern",
    colors: ["#f4f7fb", "#2563eb", "#93c5fd"],
    desc: "نهاري واضح بتباين عالٍ ولمسات زرقاء سماوية صافية",
  },
  {
    name: "كريمي ووردي ✨",
    value: "theme-editorial-cream",
    mode: "light",
    category: "modern",
    colors: ["#F5F0E6", "#1B1A18", "#F4B8DC"],
    desc: "كريمي دافئ ببطاقات عاجية ولمسات حبر أسود ووردي ناعم وزيتوني",
  },
  {
    name: "الروضة الشريفة 🕌",
    value: "theme-rawdah",
    mode: "dark",
    category: "islamic",
    colors: ["#020d08", "#c5a880", "#041a10"],
    desc: "أخضر زمردي وهادئ — مستوحى من الروضة الشريفة والسكينة الإيمانية",
  },
  {
    name: "كسوة الكعبة 🕋",
    value: "theme-kaaba",
    mode: "dark",
    category: "islamic",
    colors: ["#050508", "#d4af37", "#0b0c10"],
    desc: "أسود وذهبي فاخر — مستوحى من كسوة الكعبة المشرفة وهيبة الحرم",
  },
  {
    name: "سماء الليل 🌌",
    value: "theme-night-sky",
    mode: "dark",
    category: "islamic",
    colors: ["#050716", "#818cf8", "#090d26"],
    desc: "أزرق داكن وهادئ — مستوحى من سماء الليل الصافية والوقار",
  },
  {
    name: "شروق الفجر 🌅",
    value: "theme-dawn-sunrise",
    mode: "dark",
    category: "islamic",
    colors: ["#0a0805", "#f59e0b", "#16110a"],
    desc: "بني دافئ مائل للبرتقالي — مستوحى من شروق الفجر والبدايات المباركة",
  },
  {
    name: "الوقار الكلاسيكي 🏛️",
    value: "theme-classic-dignity",
    mode: "dark",
    category: "classic",
    colors: ["#0a0a0c", "#2dd4bf", "#131a1a"],
    desc: "داكن هادئ مع لمسة تركوازية — للتركيز والوقار الكلاسيكي",
  },
]

export const LIGHT_THEME_VALUES = new Set(
  themes.filter((t) => t.mode === "light").map((t) => t.value)
)

export const THEME_BY_VALUE = new Map(themes.map((t) => [t.value, t]))

export function isLightTheme(theme?: string | null): boolean {
  if (!theme) return false
  return theme === "light" || LIGHT_THEME_VALUES.has(theme)
}

export function resolveActiveTheme(
  rawTheme?: string | null,
  resolvedTheme?: string | null
): string {
  const candidate = !rawTheme || rawTheme === "system" ? resolvedTheme : rawTheme
  if (candidate === "light") return DEFAULT_LIGHT_THEME
  if (candidate === "dark") return DEFAULT_DARK_THEME
  return candidate || DEFAULT_LIGHT_THEME
}

export const NEXT_THEMES_VALUE_MAP: Record<string, string> = {
  light: DEFAULT_LIGHT_THEME,
  dark: DEFAULT_DARK_THEME,
  ...Object.fromEntries(themes.map((t) => [t.value, t.value])),
}
