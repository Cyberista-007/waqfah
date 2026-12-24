import 'server-only';

import fs from 'fs';
import path from 'path';
import { initializeAdminApp } from '@/lib/firebase-admin';
import { firebaseConfig } from '@/firebase/config';
import {
  chunkPlainTextForRag,
  chunkTranscriptForRag,
  evaluateMultiFieldMatch,
  evaluateTextMatch,
  extractMatchedSnippet,
  findAdvancedMatchRanges,
  parseAnyTimestampMs,
  parseSearchQuery,
  type SearchMatchMode,
  type SearchScopeType,
} from '@/lib/arabic-search';
import type { Book, Lecture, Program, QAPair, Series, Shubha, TranscriptItem } from '@/lib/types';

const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;
const CORPUS_TTL_MS = 10 * 60 * 1000; // 10 minutes to minimize Firestore reads
const QUOTA_BACKOFF_MS = 2 * 60 * 1000; // 2 minutes backoff on 429
const PUBLIC_LIBRARY_URL =
  'https://raw.githubusercontent.com/Cyberista-007/Islamic-Books-Library/main/library.json';

export interface SearchCorpusShubha {
  id: string;
  category: string;
  question: string;
  summary: string;
  answer: string;
  sources: string;
  is_verified?: boolean;
}

export interface SearchCorpusBook extends Book {
  contentText?: string;
}

export interface RagPassage {
  id: string;
  type: Exclude<SearchScopeType, 'all' | 'programs'>;
  docId: string;
  title: string;
  subtitle: string;
  href: string;
  timestamp?: number;
  text: string;
  seriesId?: string;
  programId?: string;
  bookId?: string;
  lectureId?: string;
  score?: number;
}

export interface SearchCorpusStats {
  lectures: number;
  lecturesWithTranscript: number;
  series: number;
  programs: number;
  books: number;
  shubuhat: number;
  qa: number;
  totalHours: number;
  firestoreStatus: 'ok' | 'quota_limited' | 'partial';
}

export interface SearchCorpus {
  lectures: Lecture[];
  series: Series[];
  programs: Program[];
  books: SearchCorpusBook[];
  shubuhat: SearchCorpusShubha[];
  qa: QAPair[];
  stats: SearchCorpusStats;
  loadedAt: number;
}

let cachedCorpus: SearchCorpus | null = null;
let inFlightCorpus: Promise<SearchCorpus> | null = null;
let quotaBlockedUntil = 0;

function decodeRestValue(field: Record<string, any> | undefined): any {
  if (!field) return null;
  if ('stringValue' in field) return field.stringValue;
  if ('integerValue' in field) return Number(field.integerValue);
  if ('doubleValue' in field) return Number(field.doubleValue);
  if ('booleanValue' in field) return Boolean(field.booleanValue);
  if ('timestampValue' in field) return field.timestampValue;
  if ('nullValue' in field) return null;
  if ('arrayValue' in field) {
    return (field.arrayValue?.values || []).map((v: Record<string, any>) => decodeRestValue(v));
  }
  if ('mapValue' in field) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(field.mapValue?.fields || {})) {
      out[k] = decodeRestValue(v as Record<string, any>);
    }
    return out;
  }
  return null;
}

function decodeRestDoc<T>(doc: { name?: string; fields?: Record<string, any> }): (T & { id: string }) | null {
  if (!doc?.name) return null;
  const id = doc.name.split('/').pop() || '';
  const data: Record<string, any> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    data[k] = decodeRestValue(v as Record<string, any>);
  }
  return { ...(data as T), id };
}

function serializeValue(val: unknown): any {
  if (val === null || val === undefined) return val;
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') return val;
  if (val instanceof Date) return val.toISOString();
  if (Array.isArray(val)) return val.map(serializeValue);
  if (typeof val === 'object') {
    const obj = val as Record<string, any>;
    if (typeof obj.toDate === 'function') return obj.toDate().toISOString();
    if (typeof obj.seconds === 'number') return new Date(obj.seconds * 1000).toISOString();
    if (typeof obj._seconds === 'number') return new Date(obj._seconds * 1000).toISOString();
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) out[k] = serializeValue(v);
    return out;
  }
  return val;
}

function isQuotaError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '');
  return (
    (err as any)?.code === 8 ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('429') ||
    msg.includes('Quota exceeded')
  );
}

async function fetchCollectionPaged<T>(
  collectionName: string,
  maxDocs: number,
  selectFields?: string[]
): Promise<{ docs: (T & { id: string })[]; quotaHit: boolean }> {
  if (Date.now() < quotaBlockedUntil) {
    return { docs: [], quotaHit: true };
  }

  const { firestore } = initializeAdminApp();
  if (firestore) {
    try {
      let query: FirebaseFirestore.Query<FirebaseFirestore.DocumentData> =
        firestore.collection(collectionName).limit(maxDocs);
      if (selectFields?.length) {
        query = query.select(...selectFields);
      }
      const snap = await query.get();
      return {
        docs: snap.docs.map((d) => serializeValue({ ...(d.data() as T), id: d.id })),
        quotaHit: false,
      };
    } catch (err) {
      if (isQuotaError(err)) {
        quotaBlockedUntil = Date.now() + QUOTA_BACKOFF_MS;
        return { docs: [], quotaHit: true };
      }
      console.warn(`[search-corpus] Admin fetch failed for ${collectionName}:`, (err as Error).message);
      return { docs: [], quotaHit: false };
    }
  }

  // Fallback: Firestore REST API with pagination
  const results: (T & { id: string })[] = [];
  let pageToken = '';
  const pageSize = Math.min(300, maxDocs);

  while (results.length < maxDocs) {
    const params = new URLSearchParams();
    params.set('pageSize', String(Math.min(pageSize, maxDocs - results.length)));
    if (pageToken) params.set('pageToken', pageToken);
    if (selectFields?.length) {
      for (const field of selectFields) {
        params.append('mask.fieldPaths', field);
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`${FIRESTORE_REST_BASE}/${collectionName}?${params.toString()}`, {
        signal: controller.signal,
        cache: 'no-store',
      });
      if (res.status === 429) {
        quotaBlockedUntil = Date.now() + QUOTA_BACKOFF_MS;
        return { docs: results, quotaHit: true };
      }
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        if (txt.includes('RESOURCE_EXHAUSTED') || txt.includes('Quota exceeded')) {
          quotaBlockedUntil = Date.now() + QUOTA_BACKOFF_MS;
          return { docs: results, quotaHit: true };
        }
        break;
      }
      const json = (await res.json()) as {
        documents?: Array<{ name?: string; fields?: Record<string, any> }>;
        nextPageToken?: string;
      };
      for (const doc of json.documents || []) {
        const decoded = decodeRestDoc<T>(doc);
        if (decoded) results.push(decoded);
      }
      if (!json.nextPageToken) break;
      pageToken = json.nextPageToken;
    } catch (err) {
      if (isQuotaError(err)) {
        quotaBlockedUntil = Date.now() + QUOTA_BACKOFF_MS;
        return { docs: results, quotaHit: true };
      }
      break;
    } finally {
      clearTimeout(timer);
    }
  }

  return { docs: results, quotaHit: false };
}

function readLocalJson<T>(relativePath: string): T | null {
  try {
    const abs = path.join(process.cwd(), relativePath);
    if (!fs.existsSync(abs)) return null;
    const raw = fs.readFileSync(abs, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function loadPublicBooks(): Promise<SearchCorpusBook[]> {
  const local = readLocalJson<{ books?: any[] }>('public/data/library.json');
  const localBooks: SearchCorpusBook[] = (local?.books || []).map((b) => ({
    ...b,
    id: String(b.id || b.slug),
    slug: String(b.slug || b.id),
    programName: b.programName || b.category || 'مكتبة عامة',
    imageUrl: b.imageUrl || b.coverUrl,
    imageId: b.imageId || b.id || '',
    pdfUrl: b.pdfUrl || '',
    isPublic: true,
    contentText: typeof b.content === 'string' ? b.content : undefined,
  }));

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(PUBLIC_LIBRARY_URL, { signal: controller.signal, next: { revalidate: 1800 } });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as { books?: any[] };
      if (Array.isArray(json.books) && json.books.length > 0) {
        const seen = new Set(localBooks.map((b) => b.id));
        const remote = json.books
          .filter((b) => b && !seen.has(String(b.id || b.slug)))
          .map((b) => ({
            ...b,
            id: String(b.id || b.slug),
            slug: String(b.slug || b.id),
            programName: b.programName || b.category || 'مكتبة عامة',
            imageUrl: b.imageUrl || b.coverUrl,
            imageId: b.imageId || b.id || '',
            pdfUrl: b.pdfUrl || '',
            isPublic: true,
            contentText: typeof b.content === 'string' ? b.content : undefined,
          }));
        return [...localBooks, ...remote];
      }
    }
  } catch {
    // Graceful fallback to local library.json
  }
  return localBooks;
}

function loadLocalShubuhat(): SearchCorpusShubha[] {
  const raw = readLocalJson<any[]>('public/data/shubuhat.json');
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => ({
    id: String(item.id ?? `local-${idx}`),
    category: String(item.category || 'شبهات عامة'),
    question: String(item.question || ''),
    summary: String(item.summary || ''),
    answer: String(item.answer || ''),
    sources: String(item.sources || ''),
    is_verified: Boolean(item.is_verified),
  }));
}

function normalizeShubhaDoc(
  item: Shubha & { id?: string; category?: string; is_verified?: boolean }
): SearchCorpusShubha {
  const rawSources = item.sources as string | string[] | undefined;
  const sources = Array.isArray(rawSources)
    ? rawSources.filter(Boolean).join('، ')
    : String(rawSources || '');

  return {
    id: String(item.id || ''),
    category: String(item.category || item.categoryId || 'شبهات عامة'),
    question: String(item.question || ''),
    summary: String(item.summary || ''),
    answer: String(item.answer || ''),
    sources,
    is_verified: Boolean(item.isVerified ?? item.is_verified),
  };
}

/**
 * Loads the unified search & RAG corpus with aggressive TTL caching and Firestore 429 resilience.
 */
export async function getSearchCorpus(): Promise<SearchCorpus> {
  const now = Date.now();
  if (cachedCorpus && now - cachedCorpus.loadedAt < CORPUS_TTL_MS) {
    return cachedCorpus;
  }
  if (inFlightCorpus) {
    return inFlightCorpus;
  }

  inFlightCorpus = (async () => {
    const localShubuhat = loadLocalShubuhat();
    const publicBooks = await loadPublicBooks();

    const [lecRes, serRes, progRes, bookRes, qaRes, shubhaRes] = await Promise.all([
      fetchCollectionPaged<Lecture>('lectures', 500, [
        'slug',
        'title',
        'topic',
        'programId',
        'programName',
        'programSlug',
        'seriesId',
        'seriesSlug',
        'seriesTitle',
        'duration',
        'isShort',
        'audioSrc',
        'imageId',
        'youtubeUrl',
        'pdfUrl',
        'description',
        'transcript',
        'rating',
        'ratingCount',
        'viewCount',
        'youtubeViewCount',
        'publishedAt',
        'createdAt',
        'language',
      ]),
      fetchCollectionPaged<Series>('series', 250, [
        'slug',
        'title',
        'description',
        'programId',
        'programName',
        'programSlug',
        'lectureCount',
        'imageId',
        'createdAt',
        'language',
        'isCompleted',
      ]),
      fetchCollectionPaged<Program>('programs', 120, [
        'slug',
        'name',
        'bio',
        'imageId',
        'imageUrl',
        'followerCount',
        'createdAt',
      ]),
      fetchCollectionPaged<Book>('books', 200, [
        'slug',
        'title',
        'programName',
        'author',
        'category',
        'description',
        'pdfUrl',
        'imageUrl',
        'imageId',
        'isPublic',
      ]),
      fetchCollectionPaged<QAPair>('question_answers', 250, ['question', 'answer', 'createdAt']),
      fetchCollectionPaged<Shubha>('shubuhat', 200, ['question', 'summary', 'answer', 'sources', 'category']),
    ]);

    const anyQuota =
      lecRes.quotaHit ||
      serRes.quotaHit ||
      progRes.quotaHit ||
      bookRes.quotaHit ||
      qaRes.quotaHit ||
      shubhaRes.quotaHit;

    // If Firestore is temporarily quota-limited and we already have a richer stale cache, keep it!
    if (
      anyQuota &&
      cachedCorpus &&
      cachedCorpus.lectures.length > lecRes.docs.length
    ) {
      cachedCorpus = {
        ...cachedCorpus,
        stats: {
          ...cachedCorpus.stats,
          firestoreStatus: 'quota_limited',
        },
        loadedAt: Date.now() - CORPUS_TTL_MS + 60_000, // Retry in 1 minute
      };
      return cachedCorpus;
    }

    // Merge books (Firestore + public library)
    const seenBookIds = new Set(bookRes.docs.map((b) => b.id));
    const books: SearchCorpusBook[] = [
      ...bookRes.docs.map((b) => ({ ...b })),
      ...publicBooks.filter((b) => !seenBookIds.has(b.id)),
    ];

    // Merge shubuhat (local 490 verified entries + Firestore additions)
    const seenShubhaQuestions = new Set(localShubuhat.map((s) => s.question.trim()));
    const shubuhat: SearchCorpusShubha[] = [
      ...localShubuhat,
      ...shubhaRes.docs
        .map(normalizeShubhaDoc)
        .filter((s) => s.question && !seenShubhaQuestions.has(s.question.trim())),
    ];

    // Deduplicate transcript storage safety: ensure transcript items are valid
    const lectures = lecRes.docs.map((lec) => ({
      ...lec,
      transcript: Array.isArray(lec.transcript)
        ? (lec.transcript as TranscriptItem[]).filter((t) => t && typeof t.text === 'string')
        : [],
    }));

    const lecturesWithTranscript = lectures.filter((l) => l.transcript.length > 0).length;
    const totalSeconds = lectures.reduce((sum, l) => sum + (Number(l.duration) || 0), 0);
    const allFirestoreEmpty =
      lectures.length === 0 &&
      serRes.docs.length === 0 &&
      progRes.docs.length === 0 &&
      qaRes.docs.length === 0;

    const firestoreStatus: SearchCorpusStats['firestoreStatus'] = anyQuota
      ? allFirestoreEmpty
        ? 'quota_limited'
        : 'partial'
      : 'ok';

    const corpus: SearchCorpus = {
      lectures,
      series: serRes.docs,
      programs: progRes.docs,
      books,
      shubuhat,
      qa: qaRes.docs,
      stats: {
        lectures: lectures.length,
        lecturesWithTranscript,
        series: serRes.docs.length,
        programs: progRes.docs.length,
        books: books.length,
        shubuhat: shubuhat.length,
        qa: qaRes.docs.length,
        totalHours: Math.round(totalSeconds / 3600),
        firestoreStatus,
      },
      loadedAt: anyQuota ? Date.now() - CORPUS_TTL_MS + 90_000 : Date.now(),
    };

    cachedCorpus = corpus;
    return corpus;
  })();

  try {
    return await inFlightCorpus;
  } finally {
    inFlightCorpus = null;
  }
}

export interface RagScope {
  types?: Array<SearchScopeType>;
  seriesId?: string;
  programId?: string;
  bookId?: string;
  lectureId?: string;
}

/**
 * Retrieves top-K grounded passages across the unified corpus (and optional client-supplied passages)
 * with morphological Arabic scoring and per-document diversity caps.
 */
export function retrieveRagPassages(
  corpus: SearchCorpus,
  question: string,
  scope: RagScope = {},
  options: { maxPassages?: number; clientPassages?: RagPassage[]; matchMode?: SearchMatchMode } = {}
): RagPassage[] {
  const maxPassages = options.maxPassages ?? 8;
  const parsed = parseSearchQuery(question);
  if (!parsed.normPhrase || parsed.tokens.length === 0) return [];

  const allowedTypes = new Set<string>(
    scope.types && scope.types.length > 0 && !scope.types.includes('all')
      ? scope.types
      : ['lectures', 'series', 'books', 'shubuhat', 'qa']
  );

  // If strictly scoped to a series, lecture, or book, narrow types automatically
  const hasSpecificLecture = Boolean(scope.lectureId);
  const hasSpecificSeries = Boolean(scope.seriesId);
  const hasSpecificBook = Boolean(scope.bookId);

  const candidates: RagPassage[] = [];

  const scoreAndPush = (passage: Omit<RagPassage, 'score'>, weight = 1, titleBoost = '') => {
    const res = evaluateMultiFieldMatch(
      [
        { text: titleBoost || passage.title, weight: 1.8 },
        { text: passage.subtitle, weight: 0.7 },
        { text: passage.text, weight: 1.2 },
      ],
      parsed,
      options.matchMode || 'any',
      true
    );
    if (!res.matched) return;
    candidates.push({
      ...passage,
      score: Math.round(res.score * weight * 10) / 10,
    });
  };

  // 1. Optional client-supplied passages (crucial when server Firestore is quota-limited!)
  if (Array.isArray(options.clientPassages)) {
    for (const cp of options.clientPassages.slice(0, 200)) {
      if (!cp?.text || !cp?.title) continue;
      if (hasSpecificSeries && cp.seriesId && cp.seriesId !== scope.seriesId) continue;
      if (hasSpecificLecture && cp.lectureId && cp.lectureId !== scope.lectureId) continue;
      scoreAndPush(
        {
          id: cp.id || `client-${candidates.length}`,
          type: cp.type || 'lectures',
          docId: cp.docId || cp.lectureId || cp.id,
          title: cp.title,
          subtitle: cp.subtitle || '',
          href: cp.href || '/lectures',
          timestamp: cp.timestamp,
          text: cp.text.slice(0, 900),
          seriesId: cp.seriesId,
          programId: cp.programId,
          bookId: cp.bookId,
          lectureId: cp.lectureId,
        },
        1.15
      );
    }
  }

  // 2. Lectures (transcript chunks with exact clickable timestamps!)
  if (!hasSpecificBook && (allowedTypes.has('lectures') || hasSpecificSeries || hasSpecificLecture)) {
    for (const lec of corpus.lectures) {
      if (hasSpecificLecture && lec.id !== scope.lectureId) continue;
      if (hasSpecificSeries && lec.seriesId !== scope.seriesId) continue;
      if (scope.programId && lec.programId !== scope.programId) continue;

      const subtitle = [lec.programName, lec.seriesTitle].filter(Boolean).join(' • ') || 'محاضرة';
      const chunks = chunkTranscriptForRag(lec.transcript, 520);
      if (chunks.length > 0) {
        // Evaluate only matching chunks
        for (const ch of chunks.slice(0, 80)) {
          const m = evaluateTextMatch(ch.text, parsed, 'any', true);
          const titleM = evaluateTextMatch(lec.title || '', parsed, 'any', true);
          if (!m.matched && !titleM.matched) continue;
          const score = m.score * 1.35 + titleM.score * 0.9;
          if (score <= 0) continue;
          candidates.push({
            id: `lec:${lec.id}:${ch.timestamp}`,
            type: 'lectures',
            docId: lec.id,
            title: lec.title,
            subtitle,
            href: `/lectures/${lec.slug}?t=${ch.timestamp}`,
            timestamp: ch.timestamp,
            text: ch.text,
            seriesId: lec.seriesId,
            programId: lec.programId,
            lectureId: lec.id,
            score: Math.round(score * 10) / 10,
          });
        }
      } else if (lec.description || lec.title) {
        scoreAndPush(
          {
            id: `lec:${lec.id}:meta`,
            type: 'lectures',
            docId: lec.id,
            title: lec.title,
            subtitle,
            href: `/lectures/${lec.slug}`,
            text: (lec.description || lec.title).slice(0, 650),
            seriesId: lec.seriesId,
            programId: lec.programId,
            lectureId: lec.id,
          },
          0.95
        );
      }
    }
  }

  // 3. Series
  if (!hasSpecificBook && !hasSpecificLecture && allowedTypes.has('series')) {
    for (const s of corpus.series) {
      if (hasSpecificSeries && s.id !== scope.seriesId) continue;
      if (scope.programId && s.programId !== scope.programId) continue;
      scoreAndPush(
        {
          id: `series:${s.id}`,
          type: 'series',
          docId: s.id,
          title: s.title,
          subtitle: s.programName || 'سلسلة علمية',
          href: `/series/${s.slug}`,
          text: (s.description || s.title).slice(0, 650),
          seriesId: s.id,
          programId: s.programId,
        },
        0.9
      );
    }
  }

  // 4. Books
  if (!hasSpecificSeries && !hasSpecificLecture && (allowedTypes.has('books') || hasSpecificBook)) {
    for (const b of corpus.books) {
      if (hasSpecificBook && b.id !== scope.bookId) continue;
      const subtitle = [b.author, b.category || b.programName].filter(Boolean).join(' • ') || 'كتاب';
      const body = [b.description, b.contentText].filter(Boolean).join(' ');
      const chunks = chunkPlainTextForRag(body || `${b.title} - ${subtitle}`, 560);
      for (let idx = 0; idx < Math.min(chunks.length, 40); idx++) {
        scoreAndPush(
          {
            id: `book:${b.id}:${idx}`,
            type: 'books',
            docId: b.id,
            title: b.title,
            subtitle,
            href: `/books`,
            text: chunks[idx],
            bookId: b.id,
          },
          1.0
        );
      }
    }
  }

  // 5. Shubuhat (490 verified rich entries with answers & sources!)
  if (!hasSpecificSeries && !hasSpecificLecture && !hasSpecificBook && allowedTypes.has('shubuhat')) {
    for (const s of corpus.shubuhat) {
      const fullBody = [
        s.summary ? `ملخص الشبهة: ${s.summary}` : '',
        s.answer,
        s.sources ? `المراجع: ${s.sources}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      scoreAndPush(
        {
          id: `shubha:${s.id}`,
          type: 'shubuhat',
          docId: s.id,
          title: s.question,
          subtitle: `تفنيد الشبهات • ${s.category}`,
          href: `/shubuhat`,
          text: fullBody.slice(0, 850),
        },
        1.15
      );
    }
  }

  // 6. Q&A (question_answers)
  if (!hasSpecificSeries && !hasSpecificLecture && !hasSpecificBook && allowedTypes.has('qa')) {
    for (const q of corpus.qa) {
      scoreAndPush(
        {
          id: `qa:${q.id}`,
          type: 'qa',
          docId: q.id,
          title: q.question,
          subtitle: 'سؤال وجواب',
          href: '/qa',
          text: (q.answer || '').slice(0, 800),
        },
        1.1
      );
    }
  }

  // Deduplicate by passage ID and enforce max 2 chunks per document so results cover diverse sources
  candidates.sort((a, b) => (b.score || 0) - (a.score || 0));
  const seenIds = new Set<string>();
  const docCount = new Map<string, number>();
  const picked: RagPassage[] = [];

  for (const c of candidates) {
    if (seenIds.has(c.id)) continue;
    const docKey = `${c.type}:${c.docId}`;
    const currentCount = docCount.get(docKey) || 0;
    const perDocCap = hasSpecificLecture || hasSpecificBook ? 5 : 2;
    if (currentCount >= perDocCap) continue;
    seenIds.add(c.id);
    docCount.set(docKey, currentCount + 1);
    // Trim snippet neatly around match if longer than 600 chars
    const ranges = findAdvancedMatchRanges(c.text, question, 'any', true);
    const trimmed = c.text.length > 620 ? extractMatchedSnippet(c.text, ranges, 620) : c.text;
    picked.push({ ...c, text: trimmed });
    if (picked.length >= maxPassages) break;
  }

  return picked;
}

/**
 * Helper to sort lectures/series by relevance/newest/oldest cleanly.
 */
export function sortSearchItems<T extends { score: number; dateMs: number }>(
  items: T[],
  sort: 'relevance' | 'newest' | 'oldest'
): T[] {
  if (sort === 'newest') {
    return [...items].sort((a, b) => b.dateMs - a.dateMs || b.score - a.score);
  }
  if (sort === 'oldest') {
    return [...items].sort((a, b) => a.dateMs - b.dateMs || b.score - a.score);
  }
  return [...items].sort((a, b) => b.score - a.score || b.dateMs - a.dateMs);
}

export { parseAnyTimestampMs };
