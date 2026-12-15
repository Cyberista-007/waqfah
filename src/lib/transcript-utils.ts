import type { Lecture, LectureChapter, TranscriptItem } from '@/lib/types';

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;

/**
 * Removes Arabic diacritics (tashkeel) from a string.
 */
export function stripTashkeel(text: string): string {
  if (!text) return '';
  return text.replace(ARABIC_DIACRITICS_REGEX, '');
}

/**
 * Normalizes a single character for Arabic-tolerant matching.
 * Returns empty string for characters that should be ignored during search (diacritics, tatweel).
 */
function normalizeChar(ch: string): string {
  if (/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/.test(ch)) return '';
  if (ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ٱ') return 'ا';
  if (ch === 'ة') return 'ه';
  if (ch === 'ى') return 'ي';
  return ch.toLowerCase();
}

/**
 * Normalizes Arabic text for search (strips tashkeel/tatweel and unifies alef/taa/yaa variants).
 */
export function normalizeArabicForSearch(text: string): string {
  if (!text) return '';
  let out = '';
  for (let i = 0; i < text.length; i++) {
    out += normalizeChar(text[i]);
  }
  return out;
}

/**
 * Finds all character index ranges `[start, end)` in `text` that match `query`
 * under Arabic-normalized (tashkeel-insensitive) comparison.
 */
export function findNormalizedMatchRanges(text: string, query: string): Array<[number, number]> {
  const normQuery = normalizeArabicForSearch(query.trim());
  if (!normQuery || !text) return [];

  const normChars: string[] = [];
  const origIndices: number[] = [];

  for (let i = 0; i < text.length; i++) {
    const mapped = normalizeChar(text[i]);
    if (mapped) {
      normChars.push(mapped);
      origIndices.push(i);
    }
  }

  const normText = normChars.join('');
  const ranges: Array<[number, number]> = [];
  let fromIndex = 0;

  while (fromIndex <= normText.length - normQuery.length) {
    const matchIdx = normText.indexOf(normQuery, fromIndex);
    if (matchIdx === -1) break;

    const startOrig = origIndices[matchIdx];
    const lastNormIdx = matchIdx + normQuery.length - 1;
    let endOrig = origIndices[lastNormIdx] + 1;

    // Include trailing diacritics attached to the last matched letter
    while (endOrig < text.length && normalizeChar(text[endOrig]) === '' && /[\u064B-\u065F\u0670\u06D6-\u06ED]/.test(text[endOrig])) {
      endOrig++;
    }

    ranges.push([startOrig, endOrig]);
    fromIndex = matchIdx + normQuery.length;
  }

  return ranges;
}

/**
 * Formats seconds as concise timestamp: `0:05`, `12:34`, or `1:05:12` (matching reference UX).
 */
export function formatCompactTimestamp(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const secs = Math.floor(totalSeconds);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Formats seconds as SRT/VTT timestamp (`00:05:12,000` or `00:05:12.000`).
 */
function formatSubtitleTimestamp(totalSeconds: number, separator: ',' | '.'): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${separator}000`;
}

/**
 * Formats an ISO/Timestamp date in clean `D/M/YYYY` or Arabic format.
 */
export function formatLectureDate(ts: unknown): string {
  if (!ts) return '';
  let date: Date | null = null;
  if (typeof ts === 'string' || typeof ts === 'number') {
    date = new Date(ts);
  } else if (ts instanceof Date) {
    date = ts;
  } else if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
    date = (ts as { toDate: () => Date }).toDate();
  } else {
    const obj = ts as { seconds?: number; _seconds?: number };
    const secs = typeof obj.seconds === 'number' ? obj.seconds : obj._seconds;
    if (typeof secs === 'number') date = new Date(secs * 1000);
  }
  if (!date || Number.isNaN(date.getTime())) return '';
  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
}

/**
 * Parses timestamps (`0:05`, `05:33`, `1:02:15`) from a YouTube-style description into chapters.
 */
export function parseChaptersFromDescription(description?: string): LectureChapter[] {
  if (!description) return [];
  const lines = description.split(/\r?\n/);
  const chapters: LectureChapter[] = [];
  const seenTimes = new Set<number>();

  // Match lines containing a timestamp either at start (`0:05 Title`, `[05:33] - Title`, `01. 02:54 Title`)
  // or at the end (`Title 05:33`)
  const timePattern = /(?:\[|\()?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:\]|\))?/;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.length > 180) continue;
    // Skip URLs that happen to contain colons
    if (/https?:\/\//i.test(line)) continue;

    const match = line.match(timePattern);
    if (!match || match.index === undefined) continue;

    const hours = match[1] ? parseInt(match[1], 10) : 0;
    const mins = parseInt(match[2], 10);
    const secs = parseInt(match[3], 10);
    if (mins >= 60 && hours > 0) continue;
    if (secs >= 60) continue;

    const startTime = hours * 3600 + mins * 60 + secs;
    if (seenTimes.has(startTime)) continue;

    const before = line.slice(0, match.index).replace(/^[\d٠-٩]+[.\-)\s]+/, '').trim();
    const after = line.slice(match.index + match[0].length).replace(/^[\s\-–—:|•]+/, '').trim();
    const title = (after || before).replace(/[\s\-–—:|•]+$/, '').trim();

    if (!title || title.length < 2) continue;
    seenTimes.add(startTime);
    chapters.push({ title, startTime });
  }

  return chapters.sort((a, b) => a.startTime - b.startTime);
}

/**
 * Resolves effective chapters for a lecture, falling back to timestamps parsed from description.
 */
export function getEffectiveChapters(lecture: Pick<Lecture, 'chapters' | 'description'>): LectureChapter[] {
  if (lecture.chapters && lecture.chapters.length > 0) {
    return [...lecture.chapters].sort((a, b) => a.startTime - b.startTime);
  }
  return parseChaptersFromDescription(lecture.description);
}

export interface TranscriptParagraphWord {
  text: string;
  plainText: string;
  start: number;
  end: number;
  globalWordIndex: number;
}

export interface TranscriptParagraph {
  id: number;
  startTime: number;
  endTime: number;
  items: Array<TranscriptItem & { globalIndex: number }>;
  words: TranscriptParagraphWord[];
  text: string;
  chapter?: {
    index: number;
    title: string;
    startTime: number;
  };
}

function buildCueWords(
  item: TranscriptItem,
  cueEnd: number,
  startingWordIndex: number
): TranscriptParagraphWord[] {
  if (item.words && item.words.length > 0) {
    return item.words
      .filter((w) => w.text && w.text.trim().length > 0)
      .map((w, idx) => {
        const t = w.text.trim();
        return {
          text: t,
          plainText: stripTashkeel(t),
          start: Math.max(0, w.start),
          end: Math.max(w.start + 0.08, w.end),
          globalWordIndex: startingWordIndex + idx,
        };
      });
  }

  const tokens = item.text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const cueStart = Math.max(0, item.timestamp);
  const rawSpan = Math.max(0.6, cueEnd - cueStart);
  const estimatedSpeechSpan =
    item.duration && item.duration > 0
      ? Math.min(rawSpan, Math.max(0.6, item.duration))
      : Math.min(rawSpan, Math.max(1.2, tokens.length * 0.5));

  const weights = tokens.map((tok) => {
    const core = stripTashkeel(tok).replace(/[^\p{L}\p{N}]/gu, '');
    const pauseBonus = /[,،؛:.!؟?!]$/.test(tok) ? 1.8 : 0;
    return Math.max(1.5, core.length) + pauseBonus;
  });
  const totalWeight = weights.reduce((sum, w) => sum + w, 0) || tokens.length;

  let cursorTime = cueStart;
  return tokens.map((tok, idx) => {
    const portion = (weights[idx] / totalWeight) * estimatedSpeechSpan;
    const start = cursorTime;
    const end = start + Math.max(0.08, portion);
    cursorTime = end;
    return {
      text: tok,
      plainText: stripTashkeel(tok),
      start,
      end,
      globalWordIndex: startingWordIndex + idx,
    };
  });
}

/**
 * Finds highlighted character sub-ranges per word for a search query (including multi-word queries).
 */
export function getWordSearchSlices(
  words: TranscriptParagraphWord[],
  searchQuery: string,
  showTashkeel: boolean
): Array<Array<[number, number]>> {
  const q = searchQuery.trim();
  if (!q || words.length === 0) return words.map(() => []);

  const displayWords = words.map((w) => (showTashkeel ? w.text : w.plainText));
  const joined = displayWords.join(' ');
  const matchRanges = findNormalizedMatchRanges(joined, q);
  if (matchRanges.length === 0) return words.map(() => []);

  const perWordRanges: Array<Array<[number, number]>> = [];
  let offset = 0;

  for (let i = 0; i < displayWords.length; i++) {
    const wLen = displayWords[i].length;
    const wStart = offset;
    const wEnd = offset + wLen;
    const localRanges: Array<[number, number]> = [];

    for (const [mStart, mEnd] of matchRanges) {
      const overlapStart = Math.max(wStart, mStart);
      const overlapEnd = Math.min(wEnd, mEnd);
      if (overlapStart < overlapEnd) {
        localRanges.push([overlapStart - wStart, overlapEnd - wStart]);
      }
    }

    perWordRanges.push(localRanges);
    offset = wEnd + 1; // +1 for space separator
  }

  return perWordRanges;
}

/**
 * Groups fine-grained transcript caption cues into readable, timestamped paragraphs
 * with word-level timings and aligns chapter markers inline.
 */
export function groupTranscriptIntoParagraphs(
  transcript: TranscriptItem[],
  chapters: LectureChapter[] = []
): TranscriptParagraph[] {
  if (!transcript || transcript.length === 0) return [];

  const sortedItems = [...transcript]
    .filter((item) => item && typeof item.text === 'string' && item.text.trim().length > 0)
    .sort((a, b) => a.timestamp - b.timestamp);

  if (sortedItems.length === 0) return [];

  const sortedChapters = [...chapters].sort((a, b) => a.startTime - b.startTime);
  const usedChapterIndices = new Set<number>();

  const paragraphs: TranscriptParagraph[] = [];
  let currentGroup: Array<TranscriptItem & { globalIndex: number }> = [];
  let groupStart = sortedItems[0].timestamp;
  let globalWordCounter = 0;

  const flushGroup = (nextStartTime?: number) => {
    if (currentGroup.length === 0) return;

    const words: TranscriptParagraphWord[] = [];
    for (let gIdx = 0; gIdx < currentGroup.length; gIdx++) {
      const item = currentGroup[gIdx];
      const nextCueStart =
        gIdx + 1 < currentGroup.length
          ? currentGroup[gIdx + 1].timestamp
          : nextStartTime ?? item.timestamp + (item.duration || 5);
      const cueWords = buildCueWords(item, nextCueStart, globalWordCounter);
      globalWordCounter += cueWords.length;
      words.push(...cueWords);
    }

    const text = words.map((w) => w.text).join(' ').trim();
    const lastTs = currentGroup[currentGroup.length - 1].timestamp;
    const endTime = nextStartTime !== undefined ? nextStartTime : lastTs + 5;

    // Attach the first unused chapter that begins at or right inside this paragraph
    let matchedChapter: TranscriptParagraph['chapter'] | undefined;
    for (let cIdx = 0; cIdx < sortedChapters.length; cIdx++) {
      if (usedChapterIndices.has(cIdx)) continue;
      const ch = sortedChapters[cIdx];
      if (ch.startTime <= groupStart + 3 || (ch.startTime >= groupStart && ch.startTime < endTime)) {
        usedChapterIndices.add(cIdx);
        matchedChapter = {
          index: cIdx + 1,
          title: ch.title,
          startTime: ch.startTime,
        };
        break;
      }
    }

    paragraphs.push({
      id: paragraphs.length,
      startTime: groupStart,
      endTime,
      items: currentGroup,
      words,
      text,
      chapter: matchedChapter,
    });
    currentGroup = [];
  };

  for (let i = 0; i < sortedItems.length; i++) {
    const item = sortedItems[i];
    const cleanText = item.text.trim();

    if (currentGroup.length === 0) {
      groupStart = item.timestamp;
    }

    // Check if an unused chapter starts near this item (force paragraph break before chapter)
    if (currentGroup.length > 0) {
      const hasChapterBoundaryHere = sortedChapters.some(
        (ch, cIdx) => !usedChapterIndices.has(cIdx) && Math.abs(ch.startTime - item.timestamp) <= 2 && item.timestamp > groupStart + 2
      );
      if (hasChapterBoundaryHere) {
        flushGroup(item.timestamp);
        groupStart = item.timestamp;
      }
    }

    currentGroup.push({ ...item, text: cleanText, globalIndex: i });

    const nextItem = sortedItems[i + 1];
    if (!nextItem) {
      flushGroup();
      break;
    }

    const elapsedInGroup = nextItem.timestamp - groupStart;
    const gapToNext = nextItem.timestamp - item.timestamp;
    const endsSentence = /[.!؟?!۔]$/.test(cleanText);
    const totalChars = currentGroup.reduce((acc, g) => acc + g.text.length, 0);

    const shouldBreak =
      gapToNext >= 4 ||
      (endsSentence && elapsedInGroup >= 10) ||
      (endsSentence && totalChars >= 140) ||
      elapsedInGroup >= 24 ||
      totalChars >= 360;

    if (shouldBreak) {
      flushGroup(nextItem.timestamp);
    }
  }

  return paragraphs;
}

export function formatTranscriptAsText(
  paragraphs: TranscriptParagraph[],
  options: {
    includeTimestamps: boolean;
    includeTashkeel: boolean;
    includeChapters?: boolean;
    title?: string;
    programName?: string;
  }
): string {
  const clean = (s: string) => (options.includeTashkeel ? s : stripTashkeel(s));
  const lines: string[] = [];

  if (options.title) {
    lines.push(clean(options.title));
    if (options.programName) lines.push(clean(options.programName));
    lines.push('='.repeat(32));
    lines.push('');
  }

  for (const p of paragraphs) {
    if (options.includeChapters && p.chapter) {
      lines.push('');
      lines.push(
        `## ${String(p.chapter.index).padStart(2, '0')} ${clean(p.chapter.title)} (${formatCompactTimestamp(p.chapter.startTime)})`
      );
    }
    const body = clean(p.text);
    if (options.includeTimestamps) {
      lines.push(`[${formatCompactTimestamp(p.startTime)}] ${body}`);
    } else {
      lines.push(body);
    }
  }

  return lines.join('\n').trim();
}

export function formatTranscriptAsSRT(
  items: TranscriptItem[],
  options: { includeTashkeel: boolean }
): string {
  const sorted = [...items].sort((a, b) => a.timestamp - b.timestamp);
  return sorted
    .map((item, idx) => {
      const start = item.timestamp;
      const next = sorted[idx + 1]?.timestamp;
      const end = next && next > start ? Math.min(next, start + 10) : start + 5;
      const text = options.includeTashkeel ? item.text : stripTashkeel(item.text);
      return `${idx + 1}\n${formatSubtitleTimestamp(start, ',')} --> ${formatSubtitleTimestamp(end, ',')}\n${text.trim()}`;
    })
    .join('\n\n');
}

export function formatTranscriptAsVTT(
  items: TranscriptItem[],
  options: { includeTashkeel: boolean }
): string {
  const sorted = [...items].sort((a, b) => a.timestamp - b.timestamp);
  const body = sorted
    .map((item, idx) => {
      const start = item.timestamp;
      const next = sorted[idx + 1]?.timestamp;
      const end = next && next > start ? Math.min(next, start + 10) : start + 5;
      const text = options.includeTashkeel ? item.text : stripTashkeel(item.text);
      return `${formatSubtitleTimestamp(start, '.')} --> ${formatSubtitleTimestamp(end, '.')}\n${text.trim()}`;
    })
    .join('\n\n');
  return `WEBVTT\n\n${body}`;
}

export function formatTranscriptAsMarkdown(
  lecture: Pick<Lecture, 'title' | 'programName' | 'seriesTitle' | 'youtubeUrl'>,
  paragraphs: TranscriptParagraph[],
  chapters: LectureChapter[],
  options: { includeTashkeel: boolean }
): string {
  const clean = (s: string) => (options.includeTashkeel ? s : stripTashkeel(s));
  const out: string[] = [`# ${clean(lecture.title)}`];
  if (lecture.programName) out.push(`- **المتحدث / البرنامج:** ${clean(lecture.programName)}`);
  if (lecture.seriesTitle) out.push(`- **السلسلة:** ${clean(lecture.seriesTitle)}`);
  if (lecture.youtubeUrl) out.push(`- **الرابط:** ${lecture.youtubeUrl}`);
  out.push('');

  if (chapters.length > 0) {
    out.push('## الفهرس');
    chapters.forEach((ch, idx) => {
      out.push(`- **${String(idx + 1).padStart(2, '0')}.** ${clean(ch.title)} — \`${formatCompactTimestamp(ch.startTime)}\``);
    });
    out.push('');
  }

  out.push('## التفريغ النصي');
  for (const p of paragraphs) {
    if (p.chapter) {
      out.push(`\n### ${String(p.chapter.index).padStart(2, '0')} — ${clean(p.chapter.title)} (\`${formatCompactTimestamp(p.chapter.startTime)}\`)`);
    }
    out.push(`- **\`${formatCompactTimestamp(p.startTime)}\`** ${clean(p.text)}`);
  }

  return out.join('\n');
}

function parseSrtOrVttTimestamp(raw: string): number | null {
  const m = raw.trim().match(/(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?/);
  if (!m) return null;
  const h = m[1] ? parseInt(m[1], 10) : 0;
  const min = parseInt(m[2], 10);
  const sec = parseInt(m[3], 10);
  const ms = m[4] ? parseInt(m[4].padEnd(3, '0').slice(0, 3), 10) : 0;
  return h * 3600 + min * 60 + sec + ms / 1000;
}

/**
 * Parses SRT, WebVTT, JSON transcript arrays, timestamped text lines (`[0:05] ...` / `0:05 ...`),
 * or plain text into `TranscriptItem[]`.
 */
export function parseSubtitleOrTranscriptText(
  rawInput: string,
  fallbackDurationSec = 0
): TranscriptItem[] {
  const input = (rawInput || '').replace(/^\uFEFF/, '').trim();
  if (!input) return [];

  // 1. JSON array or { transcript: [...] }
  if (input.startsWith('{') || input.startsWith('[')) {
    try {
      const parsed = JSON.parse(input);
      const list = Array.isArray(parsed) ? parsed : parsed?.transcript;
      if (Array.isArray(list)) {
        const mapped = list
          .filter((item) => item && typeof item.text === 'string' && item.text.trim())
          .map((item) => ({
            timestamp: Math.max(0, Number(item.timestamp ?? item.start ?? 0) || 0),
            ...(typeof item.duration === 'number' && item.duration > 0 ? { duration: item.duration } : {}),
            text: String(item.text).replace(/\s+/g, ' ').trim(),
            ...(Array.isArray(item.words) ? { words: item.words } : {}),
          }));
        if (mapped.length > 0) return mapped;
      }
    } catch {}
  }

  // 2. SRT / VTT cue blocks containing `-->`
  if (input.includes('-->')) {
    const blocks = input.replace(/^WEBVTT[^\r\n]*\r?\n+/i, '').split(/\r?\n\s*\r?\n/);
    const cues: TranscriptItem[] = [];
    for (const block of blocks) {
      const lines = block
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) continue;

      const arrowIdx = lines.findIndex((l) => l.includes('-->'));
      if (arrowIdx === -1) continue;

      const [startPart, endPart] = lines[arrowIdx].split('-->');
      const start = parseSrtOrVttTimestamp(startPart);
      const end = parseSrtOrVttTimestamp((endPart || '').split(/\s+/)[0] || '');
      if (start === null) continue;

      const textLines = lines
        .slice(arrowIdx + 1)
        .join(' ')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!textLines) continue;

      cues.push({
        timestamp: start,
        ...(end !== null && end > start ? { duration: end - start } : {}),
        text: textLines,
      });
    }
    if (cues.length > 0) return cues;
  }

  // 3. Timestamped lines: `[0:05] text`, `0:05 text`, `00:05:12 - text`
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const linePattern = /^(?:\[|\()?((?:\d{1,2}:)?\d{1,2}:\d{2})(?:\]|\))?[\s\-–—:|]+(.+)$/;
  const timestamped: TranscriptItem[] = [];

  for (const line of lines) {
    const m = line.match(linePattern);
    if (!m) continue;
    const sec = parseSrtOrVttTimestamp(m[1]);
    const text = m[2].replace(/\s+/g, ' ').trim();
    if (sec !== null && text) {
      timestamped.push({ timestamp: sec, text });
    }
  }
  if (timestamped.length > 0) {
    return timestamped.sort((a, b) => a.timestamp - b.timestamp);
  }

  // 4. Plain text fallback — split into ~12-18 word segments distributed across duration
  const sentences = input
    .split(/(?<=[.!?؟۔\n])\s+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const chunks = sentences.length > 1 ? sentences : input.split(/\s+/).reduce<string[]>((acc, word, idx) => {
    const bucket = Math.floor(idx / 14);
    acc[bucket] = acc[bucket] ? `${acc[bucket]} ${word}` : word;
    return acc;
  }, []);

  if (chunks.length === 0) return [];
  const totalWords = chunks.reduce((sum, c) => sum + c.split(/\s+/).length, 0) || 1;
  const totalSpan = fallbackDurationSec > 10 ? fallbackDurationSec : totalWords * 0.45;
  let cursor = 0;

  return chunks.map((chunk) => {
    const wCount = chunk.split(/\s+/).length;
    const dur = Math.max(2, (wCount / totalWords) * totalSpan);
    const item: TranscriptItem = {
      timestamp: Number(cursor.toFixed(2)),
      duration: Number(dur.toFixed(2)),
      text: chunk,
    };
    cursor += dur;
    return item;
  });
}
