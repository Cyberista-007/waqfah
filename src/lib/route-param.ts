'use client';

const PROD_API_ORIGIN = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://waqfa.vercel.app'
).replace(/\/$/, '');

/**
 * Checks whether the app is currently running inside a Capacitor native container.
 */
export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

/**
 * Resolves a dynamic route parameter in static-exported Capacitor builds.
 * When Capacitor serves a fallback shell like `/lectures/default/index.html`
 * for `/lectures/<real-slug>/`, `useParams()` contains `'default'`, so we
 * extract the real segment from `window.location.pathname`.
 */
export function resolveDynamicParam(
  paramValue: string | string[] | undefined,
  segmentIndex = 1
): string {
  const raw = Array.isArray(paramValue) ? paramValue[0] : paramValue;
  if (typeof window !== 'undefined' && (!raw || raw === 'default')) {
    const parts = window.location.pathname.split('/').filter(Boolean);
    if (parts[segmentIndex]) {
      try {
        return decodeURIComponent(parts[segmentIndex]);
      } catch {
        return parts[segmentIndex];
      }
    }
  }
  if (!raw) return '';
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * Resolves `/api/...` paths to the live production origin when running inside
 * the static Capacitor APK so API-backed features work whenever online.
 */
export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (typeof window === 'undefined' || !isCapacitorNative()) {
    return path;
  }
  if (path.startsWith('/api/')) {
    return `${PROD_API_ORIGIN}${path}`;
  }
  const localOrigin = window.location.origin;
  if (path.startsWith(`${localOrigin}/api/`)) {
    return `${PROD_API_ORIGIN}${path.slice(localOrigin.length)}`;
  }
  return path;
}
