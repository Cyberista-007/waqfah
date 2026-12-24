import { NextRequest, NextResponse } from 'next/server';
import {
  evaluateMultiFieldMatch,
  extractMatchedSnippet,
  findAdvancedMatchRanges,
  parseAnyTimestampMs,
  parseSearchQuery,
  searchTranscriptItems,
  type SearchMatchMode,
  type SearchScopeType,
  type TranscriptSearchHit,
} from '@/lib/arabic-search';
import { getSearchCorpus, sortSearchItems } from '@/lib/search-corpus';

export const dynamic = 'force-dynamic';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

function parseBool(value: string | null | undefined, fallback: boolean): boolean {
  if (value === null || value === undefined || value === '') return fallback;
  return value === 'true' || value === '1';
}

function parseMatchMode(value: string | null | undefined): SearchMatchMode {
  if (value === 'all' || value === 'any' || value === 'exact' || value === 'relevance') {
    return value;
  }
  return 'relevance';
}

function parseScopeType(value: string | null | undefined): SearchScopeType {
  if (
    value === 'lectures' ||
    value === 'series' ||
    value === 'programs' ||
    value === 'books' ||
    value === 'shubuhat' ||
    value === 'qa'
  ) {
    return value;
  }
  return 'all';
}

function parseSort(value: string | null | undefined): 'relevance' | 'newest' | 'oldest' {
  if (value === 'newest' || value === 'oldest') return value;
  return 'relevance';
}

export interface SearchApiParams {
  q: string;
  match: SearchMatchMode;
  morph: boolean;
  type: SearchScopeType;
  seriesId?: string;
  programId?: string;
  bookId?: string;
  lang?: string;
  duration?: string;
  sort: 'relevance' | 'newest' | 'oldest';
  searchTranscript: boolean;
  limit: number;
  metaOnly?: boolean;
}

async function runSearch(params: SearchApiParams) {
  const corpus = await getSearchCorpus();

  const facets = {
    series: corpus.series
      .map((s) => ({
        id: s.id,
        slug: s.slug,
        title: s.title,
        programId: s.programId,
        count: s.lectureCount || 0,
      }))
      .sort((a, b) => (b.count || 0) - (a.count || 0) || a.title.localeCompare(b.title, 'ar')),
    programs: corpus.programs
      .map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        count: p.followerCount || 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    books: corpus.books
      .map((b) => ({
        id: b.id,
        slug: b.slug,
        title: b.title,
        author: b.author || '',
        category: b.category || b.programName || '',
      }))
      .sort((a, b) => a.title.localeCompare(b.title, 'ar')),
  };

  const emptyResult = {
    query: params.q,
    matchMode: params.match,
    morph: params.morph,
    type: params.type,
    stats: corpus.stats,
    facets,
    counts: {
      all: 0,
      lectures: 0,
      series: 0,
      programs: 0,
      books: 0,
      shubuhat: 0,
      qa: 0,
    },
    total: 0,
    results: {
      lectures: [] as any[],
      series: [] as any[],
      programs: [] as any[],
      books: [] as any[],
      shubuhat: [] as any[],
      qa: [] as any[],
    },
  };

  if (params.metaOnly || !params.q.trim()) {
    return emptyResult;
  }

  const parsed = parseSearchQuery(params.q);
  if (!parsed.normPhrase || parsed.tokens.length === 0) {
    return emptyResult;
  }

  const selectedBook = params.bookId
    ? corpus.books.find((b) => b.id === params.bookId || b.slug === params.bookId)
    : undefined;

  // ── 1. Lectures (title + description + program/series + full timestamped transcript!) ──
  const matchedLectures: Array<{
    score: number;
    dateMs: number;
    item: any;
  }> = [];

  for (const lec of corpus.lectures) {
    if (params.seriesId && lec.seriesId !== params.seriesId) continue;
    if (params.programId && lec.programId !== params.programId) continue;
    if (params.lang && params.lang !== 'all' && lec.language !== params.lang) continue;
    if (params.duration && params.duration !== 'any') {
      const dur = Number(lec.duration) || 0;
      if (params.duration === 'under30' && dur >= 1800) continue;
      if (params.duration === '30to60' && (dur < 1800 || dur > 3600)) continue;
      if (params.duration === 'over60' && dur <= 3600) continue;
    }

    // If user filtered by a specific book, only include lectures referencing its title
    if (selectedBook) {
      const refText = `${lec.title || ''} ${lec.description || ''} ${lec.seriesTitle || ''}`;
      const bookTitleParsed = parseSearchQuery(selectedBook.title);
      if (!evaluateMultiFieldMatch([{ text: refText, weight: 1 }], bookTitleParsed, 'any', true).matched) {
        continue;
      }
    }

    const metaMatch = evaluateMultiFieldMatch(
      [
        { text: lec.title || '', weight: 2.6 },
        { text: lec.seriesTitle || '', weight: 1.0 },
        { text: lec.programName || '', weight: 0.9 },
        { text: lec.topic || '', weight: 0.8 },
        { text: lec.description || '', weight: 1.0 },
      ],
      parsed,
      params.match,
      params.morph
    );

    let transcriptHits: TranscriptSearchHit[] = [];
    let totalTranscriptHits = 0;
    let transcriptScore = 0;

    if (params.searchTranscript && lec.transcript.length > 0) {
      const trRes = searchTranscriptItems(lec.transcript, parsed, params.match, params.morph, 3);
      transcriptHits = trRes.hits;
      totalTranscriptHits = trRes.totalHits;
      if (trRes.hits.length > 0) {
        transcriptScore =
          trRes.hits.reduce((sum, h) => sum + h.score, 0) * 0.9 + Math.min(25, trRes.totalHits * 3);
      }
    }

    // For `all` mode: allow matching even if meta alone failed as long as transcript matched `all`
    const matched = metaMatch.matched || totalTranscriptHits > 0;
    if (!matched) continue;

    const matchedIn: string[] = [];
    if (metaMatch.matchedFields.includes(0)) matchedIn.push('title');
    if (metaMatch.matchedFields.includes(4)) matchedIn.push('description');
    if (totalTranscriptHits > 0) matchedIn.push('transcript');

    const descRanges = lec.description
      ? findAdvancedMatchRanges(lec.description, params.q, params.match, params.morph)
      : [];
    const descriptionSnippet =
      lec.description && metaMatch.matchedFields.includes(4)
        ? extractMatchedSnippet(lec.description, descRanges, 200)
        : (lec.description || '').slice(0, 160);

    const { transcript: _omit, ...lectureSummary } = lec;
    const totalScore = Math.round((metaMatch.score + transcriptScore) * 10) / 10;

    matchedLectures.push({
      score: totalScore,
      dateMs: parseAnyTimestampMs(lec.publishedAt || lec.createdAt),
      item: {
        ...lectureSummary,
        score: totalScore,
        exactPhraseMatch: metaMatch.exactPhraseMatch,
        matchedByMorph:
          metaMatch.matchedByMorph ||
          (!metaMatch.matched && transcriptHits.some((h) => h.matchedByMorph)),
        matchedIn,
        hasTranscript: lec.transcript.length > 0,
        descriptionSnippet,
        transcriptHits,
        totalTranscriptHits,
      },
    });
  }

  // ── 2. Series ──
  const matchedSeries: Array<{ score: number; dateMs: number; item: any }> = [];
  if (!selectedBook) {
    for (const s of corpus.series) {
      if (params.seriesId && s.id !== params.seriesId) continue;
      if (params.programId && s.programId !== params.programId) continue;
      if (params.lang && params.lang !== 'all' && s.language && s.language !== params.lang) continue;

      const m = evaluateMultiFieldMatch(
        [
          { text: s.title || '', weight: 2.5 },
          { text: s.programName || '', weight: 0.9 },
          { text: s.description || '', weight: 1.2 },
        ],
        parsed,
        params.match,
        params.morph
      );
      if (!m.matched) continue;

      matchedSeries.push({
        score: Math.round(m.score * 10) / 10,
        dateMs: parseAnyTimestampMs(s.createdAt),
        item: {
          ...s,
          score: Math.round(m.score * 10) / 10,
          exactPhraseMatch: m.exactPhraseMatch,
          matchedByMorph: m.matchedByMorph,
        },
      });
    }
  }

  // ── 3. Programs ──
  const matchedPrograms: Array<{ score: number; dateMs: number; item: any }> = [];
  if (!params.seriesId && !selectedBook) {
    for (const p of corpus.programs) {
      if (params.programId && p.id !== params.programId) continue;
      const m = evaluateMultiFieldMatch(
        [
          { text: p.name || '', weight: 2.5 },
          { text: p.bio || '', weight: 1.1 },
        ],
        parsed,
        params.match,
        params.morph
      );
      if (!m.matched) continue;

      matchedPrograms.push({
        score: Math.round(m.score * 10) / 10,
        dateMs: parseAnyTimestampMs(p.createdAt),
        item: {
          ...p,
          score: Math.round(m.score * 10) / 10,
          exactPhraseMatch: m.exactPhraseMatch,
          matchedByMorph: m.matchedByMorph,
        },
      });
    }
  }

  // ── 4. Books (title + author + category + description + any indexed contentText) ──
  const matchedBooks: Array<{ score: number; dateMs: number; item: any }> = [];
  if (!params.seriesId && !params.programId) {
    for (const b of corpus.books) {
      if (selectedBook && b.id !== selectedBook.id) continue;
      const m = evaluateMultiFieldMatch(
        [
          { text: b.title || '', weight: 2.5 },
          { text: b.author || '', weight: 1.5 },
          { text: `${b.category || ''} ${b.programName || ''}`, weight: 0.9 },
          { text: b.description || '', weight: 1.3 },
          { text: b.contentText || '', weight: 1.5 },
        ],
        parsed,
        params.match,
        params.morph
      );
      if (!m.matched) continue;

      const sourceForSnippet =
        b.contentText && m.matchedFields.includes(4) ? b.contentText : b.description || '';
      const ranges = sourceForSnippet
        ? findAdvancedMatchRanges(sourceForSnippet, params.q, params.match, params.morph)
        : [];
      const snippet = sourceForSnippet
        ? extractMatchedSnippet(sourceForSnippet, ranges, 220)
        : '';

      const { contentText: _omitContent, ...bookMeta } = b;
      matchedBooks.push({
        score: Math.round(m.score * 10) / 10,
        dateMs: 0,
        item: {
          ...bookMeta,
          score: Math.round(m.score * 10) / 10,
          exactPhraseMatch: m.exactPhraseMatch,
          matchedByMorph: m.matchedByMorph,
          hasFullText: Boolean(b.contentText && b.contentText.length > 100),
          snippet,
        },
      });
    }
  }

  // ── 5. Shubuhat (490 verified entries: question + summary + answer + sources + category) ──
  const matchedShubuhat: Array<{ score: number; dateMs: number; item: any }> = [];
  if (!params.seriesId && !params.programId && !selectedBook) {
    for (const s of corpus.shubuhat) {
      const m = evaluateMultiFieldMatch(
        [
          { text: s.question, weight: 2.6 },
          { text: s.category, weight: 1.0 },
          { text: s.summary, weight: 1.4 },
          { text: s.answer, weight: 1.3 },
          { text: s.sources, weight: 0.8 },
        ],
        parsed,
        params.match,
        params.morph
      );
      if (!m.matched) continue;

      const answerRanges = findAdvancedMatchRanges(s.answer, params.q, params.match, params.morph);
      const snippet =
        answerRanges.length > 0
          ? extractMatchedSnippet(s.answer, answerRanges, 250)
          : s.summary || s.answer.slice(0, 220);

      matchedShubuhat.push({
        score: Math.round(m.score * 10) / 10,
        dateMs: 0,
        item: {
          ...s,
          score: Math.round(m.score * 10) / 10,
          exactPhraseMatch: m.exactPhraseMatch,
          matchedByMorph: m.matchedByMorph,
          snippet,
        },
      });
    }
  }

  // ── 6. Q&A (`question_answers`) ──
  const matchedQa: Array<{ score: number; dateMs: number; item: any }> = [];
  if (!params.seriesId && !params.programId && !selectedBook) {
    for (const q of corpus.qa) {
      const m = evaluateMultiFieldMatch(
        [
          { text: q.question || '', weight: 2.5 },
          { text: q.answer || '', weight: 1.4 },
        ],
        parsed,
        params.match,
        params.morph
      );
      if (!m.matched) continue;

      const answerRanges = findAdvancedMatchRanges(q.answer || '', params.q, params.match, params.morph);
      const snippet = extractMatchedSnippet(q.answer || '', answerRanges, 240);

      matchedQa.push({
        score: Math.round(m.score * 10) / 10,
        dateMs: parseAnyTimestampMs(q.createdAt),
        item: {
          ...q,
          score: Math.round(m.score * 10) / 10,
          exactPhraseMatch: m.exactPhraseMatch,
          matchedByMorph: m.matchedByMorph,
          snippet,
        },
      });
    }
  }

  const counts = {
    lectures: matchedLectures.length,
    series: matchedSeries.length,
    programs: matchedPrograms.length,
    books: matchedBooks.length,
    shubuhat: matchedShubuhat.length,
    qa: matchedQa.length,
    all:
      matchedLectures.length +
      matchedSeries.length +
      matchedPrograms.length +
      matchedBooks.length +
      matchedShubuhat.length +
      matchedQa.length,
  };

  const cap = Math.min(Math.max(params.limit || 20, 1), 60);

  return {
    query: params.q,
    matchMode: params.match,
    morph: params.morph,
    type: params.type,
    stats: corpus.stats,
    facets,
    counts,
    total: counts.all,
    results: {
      lectures:
        params.type === 'all' || params.type === 'lectures'
          ? sortSearchItems(matchedLectures, params.sort).slice(0, cap).map((x) => x.item)
          : [],
      series:
        params.type === 'all' || params.type === 'series'
          ? sortSearchItems(matchedSeries, params.sort).slice(0, cap).map((x) => x.item)
          : [],
      programs:
        params.type === 'all' || params.type === 'programs'
          ? sortSearchItems(matchedPrograms, params.sort).slice(0, cap).map((x) => x.item)
          : [],
      books:
        params.type === 'all' || params.type === 'books'
          ? sortSearchItems(matchedBooks, params.sort).slice(0, cap).map((x) => x.item)
          : [],
      shubuhat:
        params.type === 'all' || params.type === 'shubuhat'
          ? sortSearchItems(matchedShubuhat, params.sort).slice(0, cap).map((x) => x.item)
          : [],
      qa:
        params.type === 'all' || params.type === 'qa'
          ? sortSearchItems(matchedQa, params.sort).slice(0, cap).map((x) => x.item)
          : [],
    },
  };
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const data = await runSearch({
      q: sp.get('q') || '',
      match: parseMatchMode(sp.get('match')),
      morph: parseBool(sp.get('morph'), true),
      type: parseScopeType(sp.get('type')),
      seriesId: sp.get('seriesId') || undefined,
      programId: sp.get('programId') || undefined,
      bookId: sp.get('bookId') || undefined,
      lang: sp.get('lang') || 'all',
      duration: sp.get('duration') || 'any',
      sort: parseSort(sp.get('sort')),
      searchTranscript: parseBool(sp.get('transcript'), true),
      limit: Number(sp.get('limit')) || 24,
      metaOnly: parseBool(sp.get('meta'), false),
    });

    return NextResponse.json(data, { headers: corsHeaders });
  } catch (error: any) {
    console.error('[api/search] GET error:', error);
    return NextResponse.json(
      { error: 'SEARCH_FAILED', message: error?.message || 'حدث خطأ أثناء تنفيذ البحث.' },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const data = await runSearch({
      q: typeof body.q === 'string' ? body.q : '',
      match: parseMatchMode(body.match),
      morph: typeof body.morph === 'boolean' ? body.morph : true,
      type: parseScopeType(body.type),
      seriesId: typeof body.seriesId === 'string' && body.seriesId ? body.seriesId : undefined,
      programId: typeof body.programId === 'string' && body.programId ? body.programId : undefined,
      bookId: typeof body.bookId === 'string' && body.bookId ? body.bookId : undefined,
      lang: typeof body.lang === 'string' ? body.lang : 'all',
      duration: typeof body.duration === 'string' ? body.duration : 'any',
      sort: parseSort(body.sort),
      searchTranscript: typeof body.searchTranscript === 'boolean' ? body.searchTranscript : true,
      limit: Number(body.limit) || 24,
      metaOnly: Boolean(body.metaOnly),
    });

    return NextResponse.json(data, { headers: corsHeaders });
  } catch (error: any) {
    console.error('[api/search] POST error:', error);
    return NextResponse.json(
      { error: 'SEARCH_FAILED', message: error?.message || 'حدث خطأ أثناء تنفيذ البحث.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
