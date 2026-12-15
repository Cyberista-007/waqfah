import { NextRequest, NextResponse } from 'next/server';
import { YoutubeTranscript } from 'youtube-transcript';
import { getVideoIdFromUrl } from '@/lib/utils';
import type { TranscriptItem, TranscriptWord } from '@/lib/types';

export const dynamic = 'force-dynamic';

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

interface CaptionTrack {
  baseUrl: string;
  languageCode: string;
  kind?: string;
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

async function fetchCaptionTracks(
  videoId: string
): Promise<{ tracks: CaptionTrack[]; blocked: boolean }> {
  const cookieHeader = getCookieHeader();
  let sawBlocked = false;

  const innertubeClients = [
    {
      ua: IOS_UA,
      body: { context: { client: { clientName: 'IOS', clientVersion: '20.10.4' } }, videoId },
      sendCookie: true,
    },
    {
      ua: ANDROID_UA,
      body: { context: { client: { clientName: 'ANDROID', clientVersion: '20.10.38' } }, videoId },
      sendCookie: true,
    },
    {
      ua: IOS_UA,
      body: { context: { client: { clientName: 'IOS', clientVersion: '20.10.4' } }, videoId },
      sendCookie: false,
    },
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
        return { tracks, blocked: false };
      }
      if (status === 'OK') {
        // Playable response came back with genuinely 0 caption tracks
        return { tracks: [], blocked: false };
      }
    } catch {}
  }

  // Fallback: Watch page HTML with cookie + CONSENT
  try {
    const htmlRes = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=ar`, {
      headers: {
        'Accept-Language': 'ar,en;q=0.9',
        'User-Agent': WEB_UA,
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      signal: AbortSignal.timeout(8000),
    });
    if (htmlRes.ok) {
      const html = await htmlRes.text();
      if (html.includes('class="g-recaptcha"') || html.includes('sorry/index')) {
        sawBlocked = true;
      } else {
        const parsed = extractInlineJsonObject(html, /ytInitialPlayerResponse\s*=\s*\{/);
        const tracks = parsed?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
        if (Array.isArray(tracks) && tracks.length > 0) {
          return { tracks, blocked: false };
        }
        const status = parsed?.playabilityStatus?.status;
        if (status === 'LOGIN_REQUIRED') sawBlocked = true;
        else if (status === 'OK') return { tracks: [], blocked: false };
      }
    }
  } catch {}

  return { tracks: [], blocked: sawBlocked };
}

function pickBestTrack(tracks: CaptionTrack[]): CaptionTrack | null {
  if (!tracks || tracks.length === 0) return null;
  const arStandard = tracks.find((t) => t.languageCode === 'ar' && t.kind !== 'asr');
  if (arStandard) return arStandard;
  const arAny = tracks.find((t) => t.languageCode === 'ar');
  if (arAny) return arAny;
  const arRegional = tracks.find((t) => t.languageCode?.startsWith('ar'));
  if (arRegional) return arRegional;
  return tracks[0];
}

async function fetchWordLevelTranscript(
  videoId: string
): Promise<{ items: TranscriptItem[]; blocked: boolean; hasTracks: boolean }> {
  const { tracks, blocked } = await fetchCaptionTracks(videoId);
  if (!tracks || tracks.length === 0) {
    return { items: [], blocked, hasTracks: false };
  }

  const chosenTrack = pickBestTrack(tracks);
  if (!chosenTrack?.baseUrl) {
    return { items: [], blocked, hasTracks: false };
  }

  let baseTrackUrl: URL;
  try {
    baseTrackUrl = new URL(chosenTrack.baseUrl);
    if (!baseTrackUrl.hostname.endsWith('.youtube.com')) {
      return { items: [], blocked: false, hasTracks: false };
    }
  } catch {
    return { items: [], blocked: false, hasTracks: false };
  }

  const cookieHeader = getCookieHeader();
  const reqHeaders = {
    'User-Agent': WEB_UA,
    ...(cookieHeader ? { Cookie: cookieHeader } : {}),
  };

  // 1. Try json3 (cleanest word-level tOffsetMs JSON)
  try {
    const jsonUrl = new URL(baseTrackUrl.toString());
    jsonUrl.searchParams.set('fmt', 'json3');
    const jsonRes = await fetch(jsonUrl.toString(), {
      headers: reqHeaders,
      signal: AbortSignal.timeout(8000),
    });
    if (jsonRes.ok) {
      const txt = await jsonRes.text();
      if (txt.trim().startsWith('{')) {
        const parsed = parseJson3WithWords(txt);
        if (parsed.length > 0) {
          return { items: parsed, blocked: false, hasTracks: true };
        }
      }
    }
  } catch {}

  // 2. Try srv3 XML (<p>/<s> or <text>)
  try {
    const srv3Url = new URL(baseTrackUrl.toString());
    srv3Url.searchParams.set('fmt', 'srv3');
    const xmlRes = await fetch(srv3Url.toString(), {
      headers: reqHeaders,
      signal: AbortSignal.timeout(8000),
    });
    if (xmlRes.ok) {
      const xml = await xmlRes.text();
      const parsed = parseXmlCaptions(xml);
      if (parsed.length > 0) {
        return { items: parsed, blocked: false, hasTracks: true };
      }
    }
  } catch {}

  // 3. Try raw baseUrl without fmt override
  try {
    const rawRes = await fetch(baseTrackUrl.toString(), {
      headers: reqHeaders,
      signal: AbortSignal.timeout(8000),
    });
    if (rawRes.ok) {
      const xml = await rawRes.text();
      const parsed = parseXmlCaptions(xml);
      if (parsed.length > 0) {
        return { items: parsed, blocked: false, hasTracks: true };
      }
    }
  } catch {}

  return { items: [], blocked: false, hasTracks: true };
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

    // 1. Multi-client YouTube caption extractor (json3 -> srv3 -> raw XML)
    const primary = await fetchWordLevelTranscript(videoId);
    let transcript = primary.items;

    // 2. Fallback to youtube-transcript package
    if (transcript.length === 0) {
      let rawTranscript: Array<{ text: string; offset: number; duration?: number }> = [];
      try {
        rawTranscript = await YoutubeTranscript.fetchTranscript(videoId, { lang: 'ar' });
      } catch {
        try {
          rawTranscript = await YoutubeTranscript.fetchTranscript(videoId);
        } catch {
          rawTranscript = [];
        }
      }
      transcript = normalizeTranscriptOffsets(rawTranscript, durationHint);
    }

    if (transcript.length === 0) {
      const apiHasCaptions = await checkHasCaptionsViaDataApi(videoId);
      const isBlocked = primary.blocked || apiHasCaptions === true;
      return NextResponse.json(
        {
          transcript: [],
          reason: isBlocked ? 'YOUTUBE_BLOCKED' : 'NO_CAPTIONS',
          message: isBlocked
            ? 'تعذر سحب الترجمة تلقائياً بسبب قيود مؤقتة من يوتيوب على الخادم. يمكنك إعادة المحاولة أو استيراد ملف تفريغ (SRT / VTT / TXT).'
            : 'هذا المقطع لا يحتوي على ترجمة أو تفريغ نصي مفعّل على يوتيوب.',
        },
        { status: 404, headers: corsHeaders }
      );
    }

    return NextResponse.json({ transcript }, { headers: corsHeaders });
  } catch (error: unknown) {
    console.error('Error fetching YouTube transcript:', error);
    return NextResponse.json(
      { reason: 'INTERNAL_ERROR', message: 'تعذر جلب التفريغ النصي حاليًا.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
