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
const ANDROID_VERSION = '20.10.38';
const ANDROID_UA = `com.google.android.youtube/${ANDROID_VERSION} (Linux; U; Android 14)`;
const WEB_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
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

function parseSrv3XmlWithWords(xml: string): TranscriptItem[] {
  const items: TranscriptItem[] = [];
  const pRegex = /<p\s+([^>]*)>([\s\S]*?)<\/p>/g;
  let pMatch: RegExpExecArray | null;

  while ((pMatch = pRegex.exec(xml)) !== null) {
    const attrs = pMatch[1];
    const body = pMatch[2];

    const tMatch = attrs.match(/\bt="(\d+)"/);
    const dMatch = attrs.match(/\bd="(\d+)"/);
    if (!tMatch) continue;

    const pStartMs = parseInt(tMatch[1], 10);
    const pDurMs = dMatch ? parseInt(dMatch[1], 10) : 4000;
    const pEndMs = pStartMs + Math.max(400, pDurMs);

    const sRegex = /<s(?:\s+([^>]*))?>([\s\S]*?)<\/s>/g;
    const rawWordSlices: Array<{ text: string; startMs: number }> = [];
    let sMatch: RegExpExecArray | null;

    while ((sMatch = sRegex.exec(body)) !== null) {
      const sAttrs = sMatch[1] || '';
      const sText = decodeXmlEntities(sMatch[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
      if (!sText) continue;

      const sOffsetMatch = sAttrs.match(/\bt="(\d+)"/);
      const offsetMs = sOffsetMatch ? parseInt(sOffsetMatch[1], 10) : 0;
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

  return items;
}

async function fetchCaptionTracks(videoId: string): Promise<Array<{ baseUrl: string; languageCode: string }> | null> {
  // 1. Try InnerTube Android player endpoint
  try {
    const res = await fetch(INNERTUBE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': ANDROID_UA,
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'ANDROID',
            clientVersion: ANDROID_VERSION,
          },
        },
        videoId,
      }),
      signal: AbortSignal.timeout(7000),
    });

    if (res.ok) {
      const json = await res.json();
      const tracks = json?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
      if (Array.isArray(tracks) && tracks.length > 0) {
        return tracks;
      }
    }
  } catch {}

  // 2. Fallback to watch page HTML
  try {
    const htmlRes = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: {
        'Accept-Language': 'ar,en;q=0.8',
        'User-Agent': WEB_UA,
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!htmlRes.ok) return null;
    const html = await htmlRes.text();
    const marker = 'var ytInitialPlayerResponse = ';
    const idx = html.indexOf(marker);
    if (idx === -1) return null;

    const start = idx + marker.length;
    let depth = 0;
    for (let i = start; i < html.length; i++) {
      if (html[i] === '{') depth++;
      else if (html[i] === '}') {
        depth--;
        if (depth === 0) {
          const parsed = JSON.parse(html.slice(start, i + 1));
          const tracks = parsed?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
          return Array.isArray(tracks) && tracks.length > 0 ? tracks : null;
        }
      }
    }
  } catch {}

  return null;
}

async function fetchWordLevelTranscript(videoId: string): Promise<TranscriptItem[]> {
  const tracks = await fetchCaptionTracks(videoId);
  if (!tracks || tracks.length === 0) return [];

  const chosenTrack =
    tracks.find((t) => t.languageCode === 'ar') ||
    tracks.find((t) => t.languageCode?.startsWith('ar')) ||
    tracks[0];

  if (!chosenTrack?.baseUrl) return [];

  let trackUrl: URL;
  try {
    trackUrl = new URL(chosenTrack.baseUrl);
    if (!trackUrl.hostname.endsWith('.youtube.com')) return [];
  } catch {
    return [];
  }

  // Request srv3 format to preserve <s t="..."> word-level offsets
  trackUrl.searchParams.set('fmt', 'srv3');

  const xmlRes = await fetch(trackUrl.toString(), {
    headers: { 'User-Agent': WEB_UA },
    signal: AbortSignal.timeout(8000),
  });
  if (!xmlRes.ok) return [];
  const xml = await xmlRes.text();
  return parseSrv3XmlWithWords(xml);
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
        { message: 'معرف أو رابط يوتيوب غير صالح.' },
        { status: 400, headers: corsHeaders }
      );
    }

    // 1. Try word-level srv3 XML parser first
    let transcript = await fetchWordLevelTranscript(videoId);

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
      return NextResponse.json(
        {
          transcript: [],
          message: 'لم يتم العثور على ترجمة أو تفريغ نصي متاح لهذا المقطع على يوتيوب.',
        },
        { status: 404, headers: corsHeaders }
      );
    }

    return NextResponse.json({ transcript }, { headers: corsHeaders });
  } catch (error: unknown) {
    console.error('Error fetching YouTube transcript:', error);
    return NextResponse.json(
      { message: 'تعذر جلب التفريغ النصي حاليًا.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
