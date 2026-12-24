'use client';

import Link from "next/link";
import {
  Heart,
  Twitter,
  Youtube,
  Facebook,
  Instagram,
  MessageCircle,
  Send,
  Globe,
  ArrowUpRight,
} from "lucide-react";
import { useTranslation } from "@/lib/i18n";

function SoundCloudIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M11.56 8.87V17h8.76c1.5 0 2.68-1.15 2.68-2.61 0-1.4-1.08-2.55-2.46-2.62-.34-2.16-2.2-3.82-4.46-3.82-1.75 0-3.27.99-4.02 2.45a2.1 2.1 0 0 0-.5-.06ZM9.9 9.7v7.3h.96V9.45a3.7 3.7 0 0 0-.96.25Zm-1.73 1.07V17h.96v-6.64c-.34.11-.66.25-.96.41Zm-1.72 1.11V17h.95v-5.73c-.34.18-.66.38-.95.61Zm-1.73 1.48V17h.95v-4.27a4 4 0 0 0-.95.63Zm-1.72 1.4V17h.95v-2.79c-.34.16-.67.34-.95.55ZM1.4 15.6c0 .77.52 1.4 1.15 1.4h.07v-2.8h-.07c-.63 0-1.15.63-1.15 1.4Z" />
    </svg>
  );
}

function SpotifyIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.59 14.42a.62.62 0 0 1-.86.21c-2.36-1.44-5.32-1.77-8.82-.97a.62.62 0 1 1-.28-1.22c3.82-.87 7.1-.5 9.75 1.12a.62.62 0 0 1 .21.86Zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.7-1.66-6.82-2.14-10.01-1.17a.78.78 0 1 1-.45-1.49c3.65-1.1 8.19-.57 11.27 1.33.36.22.48.7.26 1.07Zm.1-2.83C14.68 8.95 9.35 8.77 6.26 9.71a.93.93 0 1 1-.54-1.78c3.54-1.07 9.43-.87 13.15 1.34a.93.93 0 0 1-.96 1.6Z" />
    </svg>
  );
}

const SOCIAL_LINKS = [
  {
    icon: Youtube,
    label: "قناة اليوتيوب",
    href: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE || "",
    color: "hover:border-red-500/40 hover:text-red-500",
  },
  {
    icon: Send,
    label: "قناة التليجرام",
    href: process.env.NEXT_PUBLIC_SOCIAL_TELEGRAM || "",
    color: "hover:border-sky-500/40 hover:text-sky-500",
  },
  {
    icon: Twitter,
    label: "حساب إكس (تويتر)",
    href: process.env.NEXT_PUBLIC_SOCIAL_TWITTER || "",
    color: "hover:border-blue-500/40 hover:text-blue-500",
  },
  {
    icon: Instagram,
    label: "حساب إنستغرام",
    href: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM || "",
    color: "hover:border-pink-500/40 hover:text-pink-500",
  },
  {
    icon: Facebook,
    label: "صفحة الفيسبوك",
    href: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK || "",
    color: "hover:border-indigo-500/40 hover:text-indigo-500",
  },
  {
    icon: MessageCircle,
    label: "قناة الواتساب",
    href: process.env.NEXT_PUBLIC_SOCIAL_WHATSAPP || "",
    color: "hover:border-green-500/40 hover:text-green-500",
  },
  {
    icon: SoundCloudIcon,
    label: "حساب ساوند كلاود",
    href: process.env.NEXT_PUBLIC_SOCIAL_SOUNDCLOUD || "",
    color: "hover:border-orange-500/40 hover:text-orange-500",
  },
  {
    icon: SpotifyIcon,
    label: "بودكاست سبوتيفاي",
    href: process.env.NEXT_PUBLIC_SOCIAL_SPOTIFY || "",
    color: "hover:border-emerald-500/40 hover:text-emerald-500",
  },
];

export function SiteFooter() {
  const { t, isRtl } = useTranslation();

  return (
    <footer
      className="relative bg-card text-foreground py-14 sm:py-16 border-t border-border mt-16"
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="container mx-auto px-4 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Brand Column */}
          <div className="lg:col-span-5 space-y-6">
            <Link href="/" prefetch={false} className="inline-flex items-center gap-3 group">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground font-black text-2xl shadow-sm group-hover:scale-105 transition-transform">
                و
              </span>
              <div>
                <span className="text-3xl font-black font-headline tracking-tight text-foreground block leading-none group-hover:text-primary transition-colors">
                  {t("وقـــفــــة", "WAQFAH")}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.28em] text-muted-foreground block mt-1.5">
                  {t("للعلم الشرعي الموثوق", "AUTHENTIC ISLAMIC KNOWLEDGE")}
                </span>
              </div>
            </Link>

            <p className="max-w-md text-sm sm:text-base text-muted-foreground leading-relaxed font-medium">
              {t(
                "صرحٌ تعليميٌّ متكاملٌ يهدفُ إلى تقريبِ العلمِ النافعِ، وربطِ المسلمِ بالكتابِ والسنةِ على فهمِ سلفِ الأمةِ، عبرَ تجربةٍ تقنيةٍ واضحةٍ وسريعة.",
                "An integrated educational platform dedicated to making beneficial Islamic knowledge accessible through a clear, fast digital experience."
              )}
            </p>

            <div className="flex flex-wrap gap-2.5">
              {SOCIAL_LINKS.map((social) => {
                const isExternal = /^https?:\/\//i.test(social.href);
                if (isExternal) {
                  return (
                    <a
                      key={social.label}
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={social.label}
                      title={social.label}
                      className={`w-10 h-10 flex items-center justify-center rounded-full bg-muted/60 border border-border text-muted-foreground transition-colors duration-200 ${social.color}`}
                    >
                      <social.icon className="w-4 h-4" />
                    </a>
                  );
                }
                return (
                  <Link
                    key={social.label}
                    href="/contact"
                    prefetch={false}
                    aria-label={social.label}
                    title={`${social.label} — تواصل معنا`}
                    className={`w-10 h-10 flex items-center justify-center rounded-full bg-muted/60 border border-border text-muted-foreground transition-colors duration-200 ${social.color}`}
                  >
                    <social.icon className="w-4 h-4" />
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Links Columns */}
          <div className="lg:col-span-7 grid grid-cols-2 md:grid-cols-3 gap-10">
            <div>
              <h3 className="text-foreground font-black text-xs uppercase tracking-widest mb-5 flex items-center gap-2">
                <span className="w-1 h-4 bg-primary rounded-full" />
                {t("المنصة", "Platform")}
              </h3>
              <ul className="space-y-3">
                {[
                  { label: t("جميع البرامج", "All Programs"), href: "/programs" },
                  { label: t("السلاسل العلمية", "Series"), href: "/series" },
                  { label: t("أحدث المحاضرات", "Latest Lectures"), href: "/lectures" },
                  { label: t("القصص والعبر", "Stories"), href: "/stories" },
                  { label: t("محاسبة النفس", "Accountability"), href: "/accountability" },
                  { label: t("المصحف الشامل", "Holy Quran"), href: "/quran" },
                ].map((link, i) => (
                  <li key={i}>
                    <Link
                      href={link.href}
                      prefetch={false}
                      className="text-muted-foreground hover:text-foreground transition-colors text-sm font-bold flex items-center gap-1 group"
                    >
                      <span>{link.label}</span>
                      <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-foreground font-black text-xs uppercase tracking-widest mb-5 flex items-center gap-2">
                <span className="w-1 h-4 bg-emerald-500 rounded-full" />
                {t("المحتوى", "Content")}
              </h3>
              <ul className="space-y-3">
                {[
                  { label: t("أركان الإيمان", "Creed (Aqeedah)"), href: "/aqeedah" },
                  { label: t("أحاديث نبوية", "Hadith"), href: "/hadith" },
                  { label: t("أذكار وأدعية", "Adhkar & Duas"), href: "/adhkar" },
                  { label: t("تزكية القلوب", "Purification of Hearts"), href: "/muhlikat" },
                  { label: t("تفسير وآيات", "Tafsir & Verses"), href: "/search?category=تفسير" },
                ].map((link, i) => (
                  <li key={i}>
                    <Link
                      href={link.href}
                      prefetch={false}
                      className="text-muted-foreground hover:text-foreground transition-colors text-sm font-bold flex items-center"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="col-span-2 md:col-span-1">
              <h3 className="text-foreground font-black text-xs uppercase tracking-widest mb-5 flex items-center gap-2">
                <span className="w-1 h-4 bg-amber-500 rounded-full" />
                {t("الدعم", "Support")}
              </h3>
              <ul className="space-y-3">
                <li>
                  <Link
                    href="/contact"
                    prefetch={false}
                    className="p-3.5 rounded-xl bg-muted/60 border border-border flex flex-col gap-1 hover:bg-muted transition-colors"
                  >
                    <span className="text-foreground font-black text-sm">{t("تواصل معنا", "Contact Us")}</span>
                    <span className="text-muted-foreground text-xs">{t("نحن هنا للإجابة على استفساراتك", "We are here to answer your questions")}</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/donations"
                    prefetch={false}
                    className="p-3.5 rounded-xl bg-primary/10 border border-primary/25 flex flex-col gap-1 hover:bg-primary/15 transition-colors"
                  >
                    <span className="text-primary font-black text-sm flex items-center gap-2">
                      <Heart className="w-3.5 h-3.5 fill-current" /> {t("ادعم المنصة", "Support Waqfah")}
                    </span>
                    <span className="text-primary/80 text-xs">{t("ساهم في نشر العلم الشرعي", "Contribute to spreading beneficial knowledge")}</span>
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-14 pt-8 border-t border-border flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-xs font-bold text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <p>© {new Date().getFullYear()} {t("منصة وقفة العلمية — وقف خيري لوجه الله تعالى", "Waqfah Platform — Non-Profit Islamic Endowment")}</p>
            </div>
            <div className="flex gap-5">
              <Link href="/contact" prefetch={false} className="hover:text-primary transition-colors">{t("سياسة الخصوصية", "Privacy Policy")}</Link>
              <Link href="/contact" prefetch={false} className="hover:text-primary transition-colors">{t("شروط الاستخدام", "Terms of Use")}</Link>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-foreground/80 text-xs font-bold bg-muted/70 px-5 py-2.5 rounded-full border border-border">
            <Globe className="w-4 h-4 text-primary shrink-0" />
            <span>{t("بُني باحترافية رقمية لنصرة الدين ونشر العلم الشرعي النافع", "Crafted digitally to serve and spread authentic Islamic knowledge")}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
