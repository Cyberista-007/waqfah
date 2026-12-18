
'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { ThemeProvider } from '@/components/theme-provider';
import { AudioPlayerProvider, useAudioPlayer } from '@/components/audio-player-provider';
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
import { isCapacitorNative, resolveApiUrl } from '@/lib/route-param';

function CapacitorApiBridge() {
  useEffect(() => {
    if (!isCapacitorNative()) return;
    const w = window as unknown as { __waqfahFetchPatched?: boolean };
    if (w.__waqfahFetchPatched) return;
    w.__waqfahFetchPatched = true;

    const origFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      if (typeof input === 'string') {
        return origFetch(resolveApiUrl(input), init);
      }
      if (input instanceof URL) {
        return origFetch(resolveApiUrl(input.toString()), init);
      }
      if (input instanceof Request) {
        const rewritten = resolveApiUrl(input.url);
        if (rewritten !== input.url) {
          return origFetch(new Request(rewritten, input), init);
        }
      }
      return origFetch(input, init);
    };
  }, []);

  return null;
}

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

const ForegroundPushListener = dynamic(
  () => import('./foreground-push-listener').then(mod => mod.ForegroundPushListener),
  { ssr: false }
);

const ClientAutoSync = dynamic(
  () => import('./client-auto-sync').then(mod => mod.ClientAutoSync),
  { ssr: false }
);

const THEME_VALUES = themes.map((t) => t.value);

/**
 * Defers background push & auto-sync listeners until after initial paint & hydration
 * so every page loads faster while keeping all background features active.
 */
function DeferredGlobalListeners() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let handle: number | ReturnType<typeof setTimeout>;
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      handle = (
        window as Window & {
          requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
        }
      ).requestIdleCallback(() => setReady(true), { timeout: 2500 });
      return () =>
        (
          window as Window & { cancelIdleCallback: (id: number) => void }
        ).cancelIdleCallback(handle as number);
    }
    handle = setTimeout(() => setReady(true), 2000);
    return () => clearTimeout(handle);
  }, []);

  if (!ready) return null;
  return (
    <>
      <ForegroundPushListener />
      <ClientAutoSync />
    </>
  );
}

/**
 * Only downloads and mounts FloatingAudioPlayer / FloatingVideoPlayer chunks
 * once the user actually starts audio or floating video playback.
 */
function LazyFloatingPlayers() {
  const { track, isPlayerVisible, iframeTrack } = useAudioPlayer();
  const [audioActivated, setAudioActivated] = useState(false);
  const [videoActivated, setVideoActivated] = useState(false);

  useEffect(() => {
    if (track) setAudioActivated(true);
  }, [track]);

  useEffect(() => {
    if (isPlayerVisible && iframeTrack) setVideoActivated(true);
  }, [isPlayerVisible, iframeTrack]);

  return (
    <>
      {(audioActivated || Boolean(track)) && <FloatingAudioPlayer />}
      {(videoActivated || (isPlayerVisible && Boolean(iframeTrack))) && <FloatingVideoPlayer />}
    </>
  );
}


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
          themes={THEME_VALUES}
          value={NEXT_THEMES_VALUE_MAP}
        >
          <ThemeModeClassSync />
          <CapacitorApiBridge />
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
                <DeferredGlobalListeners />
                <MaintenanceHandler maintenanceMode={maintenanceMode}>
                    <RadioProvider>
                    <AudioPlayerProvider>
                        <SearchProvider>
                            <MoodProvider>
                                <TooltipProvider delayDuration={300}>
                                    {/* ══ Content ══ */}
                                    {children}
                                    <LazyFloatingPlayers />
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
