import { NextRequest, NextResponse } from 'next/server';
import { YoutubeTranscript } from 'youtube-transcript';
import { getVideoIdFromUrl } from '@/lib/utils';
import { initializeAdminApp } from '@/lib/firebase-admin';
import type { TranscriptItem, TranscriptWord } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const INNERTUBE_URL = 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false';
const IOS_UA = 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X)';
const ANDROID_UA = 'com.google.android.youtube/20.10.38 (Linux; U; Android 14)';
const WEB_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const POSITIVE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 2 * 60 * 1000;
const MAX_CACHE_ENTRIES = 120;
const MAX_FIRESTORE_TRANSCRIPT_BYTES = 650_000;

interface CacheEntry {
  items: TranscriptItem[];
  blocked: boolean;
  expiresAt: number;
}

const transcriptCache = new Map<string, CacheEntry>();

function readCache(videoId: string): CacheEntry | null {
  const entry = transcriptCache.get(videoId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    transcriptCache.delete(videoId);
    return null;
  }
  return entry;
}

function writeCache(videoId: string, items: TranscriptItem[], blocked: boolean) {
  if (transcriptCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = transcriptCache.keys().next().value;
    if (oldestKey) transcriptCache.delete(oldestKey);
  }
  transcriptCache.set(videoId, {
    items,
    blocked,
    expiresAt: Date.now() + (items.length > 0 ? POSITIVE_CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS),
  });
}

function compactTranscriptForFirestore(items: TranscriptItem[]): TranscriptItem[] | null {
  try {
    const withWords = JSON.stringify(items);
    if (withWords.length <= MAX_FIRESTORE_TRANSCRIPT_BYTES) {
      return items;
    }
    const compact = items.map(({ timestamp, duration, text }) => ({
      timestamp,
      ...(typeof duration === 'number' && duration > 0 ? { duration } : {}),
      text,
    }));
    if (JSON.stringify(compact).length <= MAX_FIRESTORE_TRANSCRIPT_BYTES) {
      return compact;
    }
    return null;
  } catch {
    return null;
  }
}

async function readTranscriptFromFirestore(lectureId: string): Promise<TranscriptItem[] | null> {
  try {
    const { firestore } = initializeAdminApp();
    if (!firestore) return null;
    const snap = await firestore.collection('lectures').doc(lectureId).get();
    if (!snap.exists) return null;
    const data = snap.data();
    const list = data?.transcript;
    if (Array.isArray(list) && list.length > 0) {
      return list as TranscriptItem[];
    }
    return null;
  } catch {
    return null;
  }
}

async function persistTranscriptToFirestore(lectureId: string, items: TranscriptItem[]): Promise<void> {
  try {
    const { firestore } = initializeAdminApp();
    if (!firestore || items.length === 0) return;
    const payload = compactTranscriptForFirestore(items);
    if (!payload) return;
    await firestore.collection('lectures').doc(lectureId).set({ transcript: payload }, { merge: true });
  } catch {
    // Best-effort cache write; never fail the API response
  }
}

interface CaptionTrack {
  baseUrl: string;
  languageCode: string;
  kind?: string;
}

interface CaptionTrackSet {
  tracks: CaptionTrack[];
  ua: string;
  sendCookie: boolean;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

function getCookieHeader(): string {
  const envCookie = (process.env.YOUTUBE_COOKIE || '').trim();
  const consent = 'CONSENT=YES+cb.20210328-17-p0.en+FX+999';
  if (!envCookie) return consent;
  return envCookie.includes('CONSENT=') ? envCookie : `${envCookie}; ${consent}`;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

/**
 * Clamps overlapping rolling ASR word end timestamps so word `i` ends no later than word `i+1` starts.
 */
function clampOverlappingWords(items: TranscriptItem[]): TranscriptItem[] {
  const allWords: TranscriptWord[] = [];
  for (const item of items) {
    if (item.words) {
      allWords.push(...item.words);
    }
  }
  for (let i = 0; i < allWords.length - 1; i++) {
    const cur = allWords[i];
    const next = allWords[i + 1];
    if (next.start >= cur.start && cur.end > next.start) {
      cur.end = Math.max(cur.start + 0.06, next.start);
    }
  }
  return items;
}

function parseJson3WithWords(jsonText: string): TranscriptItem[] {
  try {
    const data = JSON.parse(jsonText);
    const events = Array.isArray(data?.events) ? data.events : [];
    const items: TranscriptItem[] = [];

    for (const ev of events) {
      if (!Array.isArray(ev?.segs) || typeof ev?.tStartMs !== 'number') continue;
      const pStartMs = ev.tStartMs;
      const pDurMs = typeof ev.dDurationMs === 'number' && ev.dDurationMs > 0 ? ev.dDurationMs : 4000;
      const pEndMs = pStartMs + Math.max(400, pDurMs);

      const rawSlices: Array<{ text: string; startMs: number }> = [];
      for (const seg of ev.segs) {
        const text = String(seg?.utf8 || '').replace(/\s+/g, ' ').trim();
        if (!text || text === '♪' || text === '♪ ♪') continue;
        const offsetMs = typeof seg?.tOffsetMs === 'number' ? seg.tOffsetMs : 0;
        rawSlices.push({ text, startMs: pStartMs + offsetMs });
      }

      if (rawSlices.length === 0) continue;

      const words: TranscriptWord[] = [];
      for (let i = 0; i < rawSlices.length; i++) {
        const slice = rawSlices[i];
        const nextStartMs = i + 1 < rawSlices.length ? rawSlices[i + 1].startMs : pEndMs;
        const sliceEndMs = Math.max(slice.startMs + 80, nextStartMs);
        const tokens = slice.text.split(/\s+/).filter(Boolean);

        if (tokens.length === 1) {
          words.push({
            text: tokens[0],
            start: slice.startMs / 1000,
            end: sliceEndMs / 1000,
          });
        } else if (tokens.length > 1) {
          const span = Math.max(80 * tokens.length, sliceEndMs - slice.startMs);
          const step = span / tokens.length;
          tokens.forEach((tok, tIdx) => {
            const st = slice.startMs + tIdx * step;
            words.push({
              text: tok,
              start: st / 1000,
              end: (st + step) / 1000,
            });
          });
        }
      }

      if (words.length === 0) continue;
      items.push({
        timestamp: pStartMs / 1000,
        duration: Math.max(0.4, pDurMs / 1000),
        text: words.map((w) => w.text).join(' '),
        words,
      });
    }

    return clampOverlappingWords(items);
  } catch {
    return [];
  }
}

function parseXmlCaptions(xml: string): TranscriptItem[] {
  const items: TranscriptItem[] = [];

  // 1. Parse srv3 <p t="..." d="..."><s t="...">...</s></p>
  const pRegex = /<p\s+([^>]*)>([\s\S]*?)<\/p>/g;
  let pMatch: RegExpExecArray | null;

  while ((pMatch = pRegex.exec(xml)) !== null) {
    const attrs = pMatch[1];
    const body = pMatch[2];

    const tMatch = attrs.match(/\bt="(\d+(?:\.\d+)?)"/);
    const dMatch = attrs.match(/\bd="(\d+(?:\.\d+)?)"/);
    if (!tMatch) continue;

    const pStartMs = parseFloat(tMatch[1]);
    const pDurMs = dMatch ? parseFloat(dMatch[1]) : 4000;
    const pEndMs = pStartMs + Math.max(400, pDurMs);

    const sRegex = /<s(?:\s+([^>]*))?>([\s\S]*?)<\/s>/g;
    const rawWordSlices: Array<{ text: string; startMs: number }> = [];
    let sMatch: RegExpExecArray | null;

    while ((sMatch = sRegex.exec(body)) !== null) {
      const sAttrs = sMatch[1] || '';
      const sText = decodeXmlEntities(sMatch[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
      if (!sText) continue;

      const sOffsetMatch = sAttrs.match(/\bt="(\d+(?:\.\d+)?)"/);
      const offsetMs = sOffsetMatch ? parseFloat(sOffsetMatch[1]) : 0;
      rawWordSlices.push({
        text: sText,
        startMs: pStartMs + offsetMs,
      });
    }

    let words: TranscriptWord[] | undefined;
    let plainText = '';

    if (rawWordSlices.length > 0) {
      const expanded: TranscriptWord[] = [];
      for (let i = 0; i < rawWordSlices.length; i++) {
        const slice = rawWordSlices[i];
        const nextStartMs =
          i + 1 < rawWordSlices.length ? rawWordSlices[i + 1].startMs : pEndMs;
        const sliceEndMs = Math.max(slice.startMs + 80, nextStartMs);
        const tokens = slice.text.split(/\s+/).filter(Boolean);

        if (tokens.length === 1) {
          expanded.push({
            text: tokens[0],
            start: slice.startMs / 1000,
            end: sliceEndMs / 1000,
          });
        } else if (tokens.length > 1) {
          const span = Math.max(80 * tokens.length, sliceEndMs - slice.startMs);
          const step = span / tokens.length;
          tokens.forEach((tok, tIdx) => {
            const st = slice.startMs + tIdx * step;
            expanded.push({
              text: tok,
              start: st / 1000,
              end: (st + step) / 1000,
            });
          });
        }
      }
      if (expanded.length > 0) {
        words = expanded;
        plainText = expanded.map((w) => w.text).join(' ');
      }
    }

    if (!plainText) {
      plainText = decodeXmlEntities(body.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    }
    if (!plainText) continue;

    items.push({
      timestamp: pStartMs / 1000,
      duration: Math.max(0.4, pDurMs / 1000),
      text: plainText,
      ...(words ? { words } : {}),
    });
  }

  if (items.length > 0) {
    return clampOverlappingWords(items);
  }

  // 2. Fallback: classic <text start="1.23" dur="3.45">...</text> XML
  const textRegex = /<text\s+([^>]*)>([\s\S]*?)<\/text>/g;
  let textMatch: RegExpExecArray | null;
  while ((textMatch = textRegex.exec(xml)) !== null) {
    const attrs = textMatch[1];
    const startMatch = attrs.match(/\bstart="([^"]+)"/);
    const durMatch = attrs.match(/\bdur="([^"]+)"/);
    if (!startMatch) continue;
    const start = parseFloat(startMatch[1]);
    const dur = durMatch ? parseFloat(durMatch[1]) : undefined;
    const text = decodeXmlEntities(textMatch[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    if (!Number.isFinite(start) || !text) continue;
    items.push({
      timestamp: Math.max(0, start),
      ...(dur && Number.isFinite(dur) && dur > 0 ? { duration: dur } : {}),
      text,
    });
  }

  return items;
}

function extractInlineJsonObject(html: string, regex: RegExp): any {
  const match = regex.exec(html);
  if (!match || match.index === undefined) return null;
  const braceStart = html.indexOf('{', match.index);
  if (braceStart === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = braceStart; i < html.length; i++) {
    const ch = html[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(braceStart, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

async function fetchCaptionTrackSets(
  videoId: string
): Promise<{ sets: CaptionTrackSet[]; blocked: boolean }> {
  const cookieHeader = getCookieHeader();
  const hasCustomCookie = Boolean((process.env.YOUTUBE_COOKIE || '').trim());
  const sets: CaptionTrackSet[] = [];
  let sawBlocked = false;

  // Try cookie-less mobile Innertube clients FIRST so a stale desktop YOUTUBE_COOKIE
  // cannot poison mobile API calls with LOGIN_REQUIRED / 403.
  const innertubeClients = [
    {
      ua: IOS_UA,
      body: { context: { client: { clientName: 'IOS', clientVersion: '20.10.4', hl: 'ar' } }, videoId },
      sendCookie: false,
    },
    {
      ua: ANDROID_UA,
      body: { context: { client: { clientName: 'ANDROID', clientVersion: '20.10.38', hl: 'ar' } }, videoId },
      sendCookie: false,
    },
    ...(hasCustomCookie
      ? [
          {
            ua: IOS_UA,
            body: { context: { client: { clientName: 'IOS', clientVersion: '20.10.4', hl: 'ar' } }, videoId },
            sendCookie: true,
          },
          {
            ua: ANDROID_UA,
            body: { context: { client: { clientName: 'ANDROID', clientVersion: '20.10.38', hl: 'ar' } }, videoId },
            sendCookie: true,
          },
        ]
      : []),
  ];

  for (const client of innertubeClients) {
    try {
      const res = await fetch(INNERTUBE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': client.ua,
          ...(client.sendCookie && cookieHeader ? { Cookie: cookieHeader } : {}),
        },
        body: JSON.stringify(client.body),
        signal: AbortSignal.timeout(7000),
      });

      if (!res.ok) continue;
      const json = await res.json();
      const status = json?.playabilityStatus?.status;
      if (status === 'LOGIN_REQUIRED' || status === 'ERROR') {
        sawBlocked = true;
      }
      const tracks = json?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
      if (Array.isArray(tracks) && tracks.length > 0) {
        sets.push({ tracks, ua: client.ua, sendCookie: client.sendCookie });
        // Return immediately once we get playable tracks; we'll still fall back to HTML if timedtext fails
        break;
      }
    } catch {}
  }

  // Fallback: Watch page HTML (cookie-less first with CONSENT, then with YOUTUBE_COOKIE if configured)
  if (sets.length === 0) {
    const htmlModes = hasCustomCookie ? [false, true] : [false];
    for (const sendCookie of htmlModes) {
      try {
        const htmlRes = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=ar`, {
          headers: {
            'Accept-Language': 'ar,en;q=0.9',
            'User-Agent': WEB_UA,
            Cookie: sendCookie ? cookieHeader : 'CONSENT=YES+cb.20210328-17-p0.en+FX+999',
          },
          signal: AbortSignal.timeout(8000),
        });
        if (!htmlRes.ok) continue;
        const html = await htmlRes.text();
        if (html.includes('class="g-recaptcha"') || html.includes('sorry/index')) {
          sawBlocked = true;
          continue;
        }
        const parsed = extractInlineJsonObject(html, /ytInitialPlayerResponse\s*=\s*\{/);
        const tracks = parsed?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
        if (Array.isArray(tracks) && tracks.length > 0) {
          sets.push({ tracks, ua: WEB_UA, sendCookie });
          break;
        }
        const status = parsed?.playabilityStatus?.status;
        if (status === 'LOGIN_REQUIRED') sawBlocked = true;
      } catch {}
    }
  }

  return { sets, blocked: sawBlocked };
}

function rankTracks(tracks: CaptionTrack[]): CaptionTrack[] {
  const score = (t: CaptionTrack): number => {
    if (t.languageCode === 'ar' && t.kind !== 'asr') return 0;
    if (t.languageCode === 'ar') return 1;
    if (t.languageCode?.startsWith('ar')) return 2;
    if (t.kind !== 'asr') return 3;
    return 4;
  };
  return [...tracks].filter((t) => Boolean(t?.baseUrl)).sort((a, b) => score(a) - score(b));
}

async function tryFetchTrackUrl(
  baseTrackUrl: URL,
  headers: Record<string, string>
): Promise<TranscriptItem[]> {
  // 1. json3 (word-level tOffsetMs JSON)
  try {
    const jsonUrl = new URL(baseTrackUrl.toString());
    jsonUrl.searchParams.set('fmt', 'json3');
    const jsonRes = await fetch(jsonUrl.toString(), {
      headers,
      signal: AbortSignal.timeout(7000),
    });
    if (jsonRes.ok) {
      const txt = await jsonRes.text();
      if (txt.trim().startsWith('{')) {
        const parsed = parseJson3WithWords(txt);
        if (parsed.length > 0) return parsed;
      }
    }
  } catch {}

  // 2. srv3 XML
  try {
    const srv3Url = new URL(baseTrackUrl.toString());
    srv3Url.searchParams.set('fmt', 'srv3');
    const xmlRes = await fetch(srv3Url.toString(), {
      headers,
      signal: AbortSignal.timeout(7000),
    });
    if (xmlRes.ok) {
      const xml = await xmlRes.text();
      const parsed = parseXmlCaptions(xml);
      if (parsed.length > 0) return parsed;
    }
  } catch {}

  // 3. raw baseUrl
  try {
    const rawRes = await fetch(baseTrackUrl.toString(), {
      headers,
      signal: AbortSignal.timeout(7000),
    });
    if (rawRes.ok) {
      const xml = await rawRes.text();
      const parsed = parseXmlCaptions(xml);
      if (parsed.length > 0) return parsed;
    }
  } catch {}

  return [];
}

async function fetchDirectTimedText(videoId: string): Promise<TranscriptItem[]> {
  const candidates = [
    `https://www.youtube.com/api/timedtext?v=${encodeURIComponent(videoId)}&lang=ar&fmt=json3`,
    `https://www.youtube.com/api/timedtext?v=${encodeURIComponent(videoId)}&lang=ar&kind=asr&fmt=json3`,
    `https://www.youtube.com/api/timedtext?v=${encodeURIComponent(videoId)}&lang=ar&fmt=srv3`,
  ];
  const headers = { 'User-Agent': WEB_UA, 'Accept-Language': 'ar,en;q=0.9' };

  for (const url of candidates) {
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(6000) });
      if (!res.ok) continue;
      const txt = await res.text();
      if (!txt || txt.trim().length === 0) continue;
      const parsed = txt.trim().startsWith('{') ? parseJson3WithWords(txt) : parseXmlCaptions(txt);
      if (parsed.length > 0) return parsed;
    } catch {}
  }
  return [];
}

async function fetchWordLevelTranscript(
  videoId: string
): Promise<{ items: TranscriptItem[]; blocked: boolean; hasTracks: boolean }> {
  const { sets, blocked } = await fetchCaptionTrackSets(videoId);
  if (sets.length === 0) {
    const direct = await fetchDirectTimedText(videoId);
    if (direct.length > 0) {
      return { items: direct, blocked: false, hasTracks: true };
    }
    return { items: [], blocked, hasTracks: false };
  }

  const cookieHeader = getCookieHeader();

  for (const trackSet of sets) {
    const ranked = rankTracks(trackSet.tracks).slice(0, 4);
    // Try matched User-Agent/cookie first, then clean cookie-less matched UA, then WEB_UA fallback
    const headerVariants: Record<string, string>[] = [
      {
        'User-Agent': trackSet.ua,
        ...(trackSet.sendCookie && cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      ...(trackSet.sendCookie ? [{ 'User-Agent': trackSet.ua }] : []),
      ...(trackSet.ua !== WEB_UA ? [{ 'User-Agent': WEB_UA }] : []),
    ];

    for (const track of ranked) {
      let baseTrackUrl: URL;
      try {
        baseTrackUrl = new URL(track.baseUrl);
        if (!baseTrackUrl.hostname.endsWith('.youtube.com')) continue;
      } catch {
        continue;
      }

      for (const reqHeaders of headerVariants) {
        const items = await tryFetchTrackUrl(baseTrackUrl, reqHeaders);
        if (items.length > 0) {
          return { items, blocked: false, hasTracks: true };
        }
      }
    }
  }

  const direct = await fetchDirectTimedText(videoId);
  if (direct.length > 0) {
    return { items: direct, blocked: false, hasTracks: true };
  }

  return { items: [], blocked, hasTracks: true };
}

function normalizeTranscriptOffsets(
  raw: Array<{ text: string; offset: number; duration?: number }>,
  durationHintSec?: number
): TranscriptItem[] {
  if (!raw || raw.length === 0) return [];
  const maxOffset = Math.max(...raw.map((r) => Number(r.offset) || 0));
  const maxDur = Math.max(...raw.map((r) => Number(r.duration) || 0));

  const looksLikeMilliseconds =
    (durationHintSec && durationHintSec > 0 && maxOffset > durationHintSec * 5) ||
    maxDur >= 100 ||
    maxOffset >= 10000;

  return raw
    .map((item) => {
      const rawOffset = Number(item.offset) || 0;
      const rawDur = Number(item.duration) || 0;
      const timestamp = looksLikeMilliseconds ? rawOffset / 1000 : rawOffset;
      const duration = rawDur > 0 ? (looksLikeMilliseconds ? rawDur / 1000 : rawDur) : undefined;
      return {
        text: String(item.text || '').replace(/\s+/g, ' ').trim(),
        timestamp: Math.max(0, timestamp),
        ...(duration ? { duration } : {}),
      };
    })
    .filter((item) => item.text.length > 0);
}

const GEMINI_INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const GEMINI_MODELS = ['gemini-4-hydrogen', 'gemini-2.5-flash'] as const;

function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
}

function parseTimestampToSeconds(raw: string): number {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return 0;
  const parts = cleaned.split(':').map((p) => Number(p.trim()));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function extractInteractionText(payload: any): string {
  if (typeof payload?.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text;
  }
  const steps = Array.isArray(payload?.steps) ? payload.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    const contents = Array.isArray(step?.content)
      ? step.content
      : Array.isArray(step?.outputs)
        ? step.outputs
        : Array.isArray(step?.model_output?.content)
          ? step.model_output.content
          : [];
    for (let j = contents.length - 1; j >= 0; j--) {
      const part = contents[j];
      if (typeof part?.text === 'string' && part.text.trim()) {
        return part.text;
      }
    }
    if (typeof step?.text === 'string' && step.text.trim()) {
      return step.text;
    }
  }
  const outputs = Array.isArray(payload?.outputs) ? payload.outputs : [];
  for (let i = outputs.length - 1; i >= 0; i--) {
    if (typeof outputs[i]?.text === 'string' && outputs[i].text.trim()) {
      return outputs[i].text;
    }
  }
  return '';
}

async function transcribeWithGemini(
  videoId: string,
  durationHintSec?: number
): Promise<TranscriptItem[]> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return [];

  const youtubeUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const prompt = [
    'استمع إلى هذا المقطع العربي وقدّم تفريغاً نصياً دقيقاً ومنظماً باللغة العربية مع الطوابع الزمنية.',
    'القواعد:',
    '1. أخرج فقرات متتابعة من بداية الفيديو حتى نهايته دون حذف الأفكار المهمة.',
    '2. لكل فقرة ضع الطابع الزمني بصيغة MM:SS أو HH:MM:SS.',
    '3. التزم بالكلام المنطوق فعلاً داخل الفيديو دون إضافة معلومات من خارج المقطع.',
    '4. أعد النتيجة بصيغة JSON فقط مطابقة للمخطط المطلوب.',
  ].join('\n');

  const schema = {
    type: 'object',
    properties: {
      segments: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            timestamp: { type: 'string' },
            text: { type: 'string' },
          },
          required: ['timestamp', 'text'],
        },
      },
    },
    required: ['segments'],
  };

  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(GEMINI_INTERACTIONS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          model,
          input: [
            { type: 'text', text: prompt },
            { type: 'video', uri: youtubeUrl },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
        }),
        signal: AbortSignal.timeout(45000),
      });

      if (!res.ok) continue;
      const json = await res.json();
      const rawText = extractInteractionText(json).trim();
      if (!rawText) continue;

      const cleanedJson = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJson);
      const rawSegments = Array.isArray(parsed?.segments) ? parsed.segments : [];
      if (rawSegments.length === 0) continue;

      const mapped = rawSegments
        .map((seg: any) => ({
          timestamp: Math.max(0, parseTimestampToSeconds(seg?.timestamp)),
          text: String(seg?.text || '').replace(/\s+/g, ' ').trim(),
        }))
        .filter((item: { timestamp: number; text: string }) => item.text.length > 0)
        .sort((a: { timestamp: number }, b: { timestamp: number }) => a.timestamp - b.timestamp);

      if (mapped.length === 0) continue;

      return mapped.map((item: { timestamp: number; text: string }, idx: number) => {
        const nextTs = idx + 1 < mapped.length ? mapped[idx + 1].timestamp : undefined;
        const fallbackEnd =
          durationHintSec && durationHintSec > item.timestamp ? durationHintSec : item.timestamp + 15;
        const dur = Math.max(2, (nextTs && nextTs > item.timestamp ? nextTs : fallbackEnd) - item.timestamp);
        return {
          timestamp: item.timestamp,
          duration: dur,
          text: item.text,
        };
      });
    } catch {
      // Try next Gemini model candidate
    }
  }

  return [];
}

async function checkHasCaptionsViaDataApi(videoId: string): Promise<boolean | null> {
  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  if (!apiKey) return null;
  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/captions?part=snippet&videoId=${encodeURIComponent(videoId)}&key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.items) && data.items.length > 0;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawInput = String(body?.videoId || body?.youtubeUrl || '').trim();
    const lectureId = typeof body?.lectureId === 'string' && body.lectureId.trim() ? body.lectureId.trim() : '';
    const forceRefresh = Boolean(body?.forceRefresh);
    const useAiOnly = Boolean(body?.useAiOnly);
    const canUseAi = Boolean(getGeminiApiKey());
    const durationHint = typeof body?.duration === 'number' ? body.duration : undefined;

    const videoId =
      rawInput.length === 11 && /^[a-zA-Z0-9_-]{11}$/.test(rawInput)
        ? rawInput
        : getVideoIdFromUrl(rawInput);

    if (!videoId) {
      return NextResponse.json(
        { reason: 'INVALID_URL', message: 'معرف أو رابط يوتيوب غير صالح.' },
        { status: 400, headers: corsHeaders }
      );
    }

    // 0a. Check persistent Firestore transcript cache first
    if (!forceRefresh && lectureId) {
      const stored = await readTranscriptFromFirestore(lectureId);
      if (stored && stored.length > 0) {
        writeCache(videoId, stored, false);
        return NextResponse.json({ transcript: stored, source: 'firestore' }, { headers: corsHeaders });
      }
    }

    // 0b. Check in-memory LRU cache to prevent hammering YouTube on repeated page views
    if (!forceRefresh && !useAiOnly) {
      const cached = readCache(videoId);
      if (cached) {
        if (cached.items.length > 0) {
          return NextResponse.json({ transcript: cached.items, source: 'cache', canUseAi }, { headers: corsHeaders });
        }
        if (!canUseAi) {
          return NextResponse.json(
            {
              transcript: [],
              canUseAi,
              reason: cached.blocked ? 'YOUTUBE_BLOCKED' : 'NO_CAPTIONS',
              message: cached.blocked
                ? 'تعذر سحب الترجمة تلقائياً بسبب قيود مؤقتة من يوتيوب على الخادم. يمكنك إعادة المحاولة أو استيراد ملف تفريغ (SRT / VTT / TXT).'
                : 'هذا المقطع لا يحتوي على ترجمة أو تفريغ نصي مفعّل على يوتيوب.',
            },
            { status: 404, headers: corsHeaders }
          );
        }
      }
    }

    let transcript: TranscriptItem[] = [];
    let source: 'youtube' | 'gemini' = 'youtube';
    let primaryBlocked = false;

    if (!useAiOnly) {
      // 1. Multi-client YouTube caption extractor (cookie-less first, matched UA/cookies, ranked tracks, direct timedtext)
      const primary = await fetchWordLevelTranscript(videoId);
      transcript = primary.items;
      primaryBlocked = primary.blocked;

      // 2. Fallback to youtube-transcript package
      if (transcript.length === 0) {
        let rawTranscript: Array<{ text: string; offset: number; duration?: number }> = [];
        try {
          if (typeof YoutubeTranscript?.fetchTranscript === 'function') {
            rawTranscript = await YoutubeTranscript.fetchTranscript(videoId, { lang: 'ar' });
          }
        } catch {
          try {
            if (typeof YoutubeTranscript?.fetchTranscript === 'function') {
              rawTranscript = await YoutubeTranscript.fetchTranscript(videoId);
            }
          } catch {
            rawTranscript = [];
          }
        }
        transcript = normalizeTranscriptOffsets(rawTranscript, durationHint);
      }
    }

    // 3. Permanent official fallback via Google Gemini Video Understanding API
    // (Immune to YouTube datacenter IP blocks; results are saved permanently to Firestore.)
    if (transcript.length === 0 && canUseAi) {
      const geminiItems = await transcribeWithGemini(videoId, durationHint);
      if (geminiItems.length > 0) {
        transcript = geminiItems;
        source = 'gemini';
      }
    }

    if (transcript.length === 0) {
      const apiHasCaptions = useAiOnly ? null : await checkHasCaptionsViaDataApi(videoId);
      const isBlocked = primaryBlocked || apiHasCaptions === true;
      if (!useAiOnly) writeCache(videoId, [], isBlocked);
      return NextResponse.json(
        {
          transcript: [],
          canUseAi,
          reason: useAiOnly ? 'AI_FAILED' : isBlocked ? 'YOUTUBE_BLOCKED' : 'NO_CAPTIONS',
          message: useAiOnly
            ? 'تعذر توليد التفريغ بالذكاء الاصطناعي حالياً. تأكد من صلاحية مفتاح Gemini API أو أن المقطع عام على يوتيوب.'
            : isBlocked
              ? 'تعذر سحب الترجمة تلقائياً بسبب قيود مؤقتة من يوتيوب على الخادم. يمكنك إعادة المحاولة أو توليد التفريغ بالذكاء الاصطناعي أو استيراد ملف تفريغ (SRT / VTT / TXT).'
              : 'هذا المقطع لا يحتوي على ترجمة أو تفريغ نصي مفعّل على يوتيوب.',
        },
        { status: 404, headers: corsHeaders }
      );
    }

    writeCache(videoId, transcript, false);
    if (lectureId) {
      await persistTranscriptToFirestore(lectureId, transcript);
    }

    return NextResponse.json({ transcript, source, canUseAi }, { headers: corsHeaders });
  } catch (error: unknown) {
    console.error('Error fetching YouTube transcript:', error);
    return NextResponse.json(
      { reason: 'INTERNAL_ERROR', message: 'تعذر جلب التفريغ النصي حاليًا.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
