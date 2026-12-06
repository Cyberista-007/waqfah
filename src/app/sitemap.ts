import { MetadataRoute } from 'next';
import { getAllLectures, getAllSeries, getAllPrograms, getAllTopics, getAllCurriculums } from '@/lib/data';

export const revalidate = 3600;

const STATIC_LAST_MODIFIED = new Date('2026-12-03T00:00:00.000Z');

const toDate = (timestamp: unknown): Date => {
  if (!timestamp) return STATIC_LAST_MODIFIED;
  if (timestamp instanceof Date) return Number.isNaN(timestamp.getTime()) ? STATIC_LAST_MODIFIED : timestamp;
  if (typeof timestamp === 'object' && timestamp !== null) {
    const obj = timestamp as Record<string, unknown>;
    if (typeof obj.toDate === 'function') {
      const d = (obj.toDate as () => Date)();
      return Number.isNaN(d.getTime()) ? STATIC_LAST_MODIFIED : d;
    }
    if (typeof obj._seconds === 'number') {
      return new Date(obj._seconds * 1000);
    }
    if (typeof obj.seconds === 'number') {
      return new Date(obj.seconds * 1000);
    }
  }
  if (typeof timestamp === 'string' || typeof timestamp === 'number') {
    const parsed = new Date(timestamp);
    return Number.isNaN(parsed.getTime()) ? STATIC_LAST_MODIFIED : parsed;
  }
  return STATIC_LAST_MODIFIED;
};

const formatUrl = (siteUrl: string, route: string): string => {
  if (route === '/') return `${siteUrl}/`;
  const clean = route.startsWith('/') ? route : `/${route}`;
  return `${siteUrl}${clean.endsWith('/') ? clean : `${clean}/`}`;
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://waqfa.vercel.app').replace(/\/$/, '');

  // Fetch minimal metadata only for sitemap (prevents pulling large transcript blobs)
  const [lectures, series, programs, topics, curriculums] = await Promise.all([
    getAllLectures(['slug', 'createdAt']),
    getAllSeries(['slug', 'createdAt']),
    getAllPrograms(['slug', 'createdAt']),
    getAllTopics(['slug']),
    getAllCurriculums(['slug', 'createdAt']),
  ]);

  const lectureEntries: MetadataRoute.Sitemap = lectures
    .filter((item) => Boolean(item.slug))
    .map(({ slug, createdAt }) => ({
      url: formatUrl(siteUrl, `/lectures/${slug}`),
      lastModified: toDate(createdAt),
      changeFrequency: 'monthly',
      priority: 0.75,
    }));

  const seriesEntries: MetadataRoute.Sitemap = series
    .filter((item) => Boolean(item.slug))
    .map(({ slug, createdAt }) => ({
      url: formatUrl(siteUrl, `/series/${slug}`),
      lastModified: toDate(createdAt),
      changeFrequency: 'monthly',
      priority: 0.7,
    }));

  const programEntries: MetadataRoute.Sitemap = programs
    .filter((item) => Boolean(item.slug))
    .map(({ slug, createdAt }) => ({
      url: formatUrl(siteUrl, `/programs/${slug}`),
      lastModified: toDate(createdAt),
      changeFrequency: 'weekly',
      priority: 0.85,
    }));

  const topicEntries: MetadataRoute.Sitemap = topics
    .filter((item) => Boolean(item.slug))
    .map(({ slug }) => ({
      url: formatUrl(siteUrl, `/topics/${slug}`),
      lastModified: STATIC_LAST_MODIFIED,
      changeFrequency: 'monthly',
      priority: 0.6,
    }));

  const curriculumEntries: MetadataRoute.Sitemap = curriculums
    .filter((item) => Boolean(item.slug))
    .map(({ slug, createdAt }) => ({
      url: formatUrl(siteUrl, `/curriculums/${slug}`),
      lastModified: toDate(createdAt),
      changeFrequency: 'weekly',
      priority: 0.8,
    }));

  const staticPages: MetadataRoute.Sitemap = [
    '/',
    '/podcasts',
    '/quran',
    '/hadith',
    '/prayer',
    '/adhkar',
    '/daily-sanctuary',
    '/dua',
    '/lectures',
    '/series',
    '/programs',
    '/topics',
    '/books',
    '/chastity',
    '/radio',
    '/curriculums',
    '/pathways',
    '/sciences-tree',
    '/aqeedah',
    '/seerah',
    '/adab',
    '/stories',
    '/shubuhat',
    '/muhlikat',
    '/mirath',
    '/memorize',
    '/bayan',
    '/athar',
    '/essentials',
    '/kanaf',
    '/namaa',
    '/palestine',
    '/accountability',
    '/leaderboard',
    '/badges',
    '/playlists',
    '/schedule',
    '/qa',
    '/donations',
    '/contact',
  ].map((route) => {
    let priority = 0.7;
    let changeFrequency: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never' = 'weekly';

    if (route === '/') {
      priority = 1.0;
      changeFrequency = 'daily';
    } else if (['/quran', '/hadith', '/podcasts', '/prayer', '/adhkar', '/lectures'].includes(route)) {
      priority = 0.95;
      changeFrequency = 'daily';
    } else if (['/series', '/programs', '/books', '/chastity', '/radio', '/curriculums', '/pathways'].includes(route)) {
      priority = 0.85;
      changeFrequency = 'weekly';
    } else if (['/aqeedah', '/seerah', '/sciences-tree', '/dua', '/muhlikat', '/mirath', '/shubuhat', '/athar', '/bayan'].includes(route)) {
      priority = 0.8;
      changeFrequency = 'weekly';
    }

    return {
      url: formatUrl(siteUrl, route),
      lastModified: STATIC_LAST_MODIFIED,
      changeFrequency,
      priority,
    };
  });

  return [
    ...staticPages,
    ...lectureEntries,
    ...seriesEntries,
    ...programEntries,
    ...topicEntries,
    ...curriculumEntries,
  ];
}
