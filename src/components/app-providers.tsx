
'use client';

import { useEffect } from 'react';
import { useTheme } from 'next-themes';
import { ThemeProvider } from '@/components/theme-provider';
import { AudioPlayerProvider } from '@/components/audio-player-provider';
import { RadioProvider } from '@/components/radio-provider';
import { AppearanceProvider } from '@/components/appearance-provider';
import dynamic from 'next/dynamic';
import { MaintenanceHandler } from '@/components/maintenance-handler';
import type { AppearanceSettings } from '@/lib/types';
import { FirebaseClientProvider } from '@/firebase';
import {
  DEFAULT_LIGHT_THEME,
  NEXT_THEMES_VALUE_MAP,
  THEME_BY_VALUE,
  isLightTheme,
  resolveActiveTheme,
  themes,
} from '@/lib/themes';
import { SearchProvider } from './search-provider';
import { MoodProvider } from './mood-provider';
import { TooltipProvider } from '@/components/ui/tooltip';

function ThemeModeClassSync() {
  const { theme, resolvedTheme } = useTheme();

  useEffect(() => {
    const active = resolveActiveTheme(theme, resolvedTheme);
    const isLight = isLightTheme(active);
    const root = document.documentElement;

    root.classList.toggle('dark', !isLight);
    root.style.colorScheme = isLight ? 'light' : 'dark';
    root.dataset.theme = active;

    const metaTheme = THEME_BY_VALUE.get(active);
    if (metaTheme) {
      let meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'theme-color');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', metaTheme.colors[0]);
    }
  }, [theme, resolvedTheme]);

  return null;
}

const FloatingVideoPlayer = dynamic(
  () => import('./floating-video-player'),
  { ssr: false }
);

const FloatingAudioPlayer = dynamic(
  () => import('@/components/floating-audio-player').then(mod => mod.FloatingAudioPlayer),
  { ssr: false }
);




const AuroraBackground = dynamic(
  () => import('./aurora-background').then(mod => mod.AuroraBackground),
  { ssr: false }
);


export function AppProviders({
  children,
  appearanceSettings,
}: {
  children: React.ReactNode;
  appearanceSettings: AppearanceSettings | null;
}) {
    const maintenanceMode = appearanceSettings?.maintenanceMode || false;
    const defaultTheme = appearanceSettings?.defaultTheme;
    const defaultFont = appearanceSettings?.defaultFont;
    const quranIconUrl = appearanceSettings?.quranIconUrl;
    const hadithIconUrl = appearanceSettings?.hadithIconUrl;
    const heroImageUrl = appearanceSettings?.heroImageUrl;
    const heroTitle = appearanceSettings?.heroTitle;
    const heroSubtitle = appearanceSettings?.heroSubtitle;
    const heroBanners = appearanceSettings?.heroBanners;
    
    return (
        <ThemeProvider 
          attribute="class" 
          defaultTheme={defaultTheme || DEFAULT_LIGHT_THEME}
          enableSystem={true}
          disableTransitionOnChange
          themes={themes.map(t => t.value)}
          value={NEXT_THEMES_VALUE_MAP}
        >
          <ThemeModeClassSync />
          <AppearanceProvider 
            defaultFont={defaultFont}
            quranIconUrl={quranIconUrl}
            hadithIconUrl={hadithIconUrl}
            heroImageUrl={heroImageUrl}
            heroTitle={heroTitle}
            heroSubtitle={heroSubtitle}
            heroBanners={heroBanners}
          >
            <FirebaseClientProvider>
                <MaintenanceHandler maintenanceMode={maintenanceMode}>
                    <RadioProvider>
                    <AudioPlayerProvider>
                        <SearchProvider>
                            <MoodProvider>
                                <TooltipProvider delayDuration={300}>
                                    {/* ══ Content ══ */}
                                    {children}
                                    <FloatingAudioPlayer />
                                    <FloatingVideoPlayer />
                                </TooltipProvider>
                            </MoodProvider>
                        </SearchProvider>
                    </AudioPlayerProvider>
                    </RadioProvider>
              </MaintenanceHandler>
            </FirebaseClientProvider>
          </AppearanceProvider>
        </ThemeProvider>
    )
}
