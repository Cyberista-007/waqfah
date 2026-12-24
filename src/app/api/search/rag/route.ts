import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  getSearchCorpus,
  retrieveRagPassages,
  type RagPassage,
  type RagScope,
} from '@/lib/search-corpus';
import type { SearchScopeType } from '@/lib/arabic-search';
import { formatCompactTimestamp } from '@/lib/transcript-utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const FALLBACK_MODELS = [
  'gemini-3.5-flash',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
];

const MAX_QUESTION_LEN = 800;

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

function buildExtractiveFallbackAnswer(question: string, sources: RagPassage[]): string {
  if (sources.length === 0) {
    return `لم يتم العثور على مقتطفات مطابقة للسؤال «${question}» ضمن المصادر المحددة حالياً. جرّب توسيع نطاق المصادر أو إعادة صياغة السؤال بكلمات أبسط.`;
  }

  const lines: string[] = [
    `فيما يلي أبرز المقتطفات ذات الصلة المستخرجة مباشرةً من محتوى المنصة حول سؤالك «${question}»:`,
    '',
  ];

  sources.slice(0, 5).forEach((s, idx) => {
    const num = idx + 1;
    const excerpt = s.text.length > 260 ? `${s.text.slice(0, 260).trim()}…` : s.text;
    const timeNote = typeof s.timestamp === 'number' ? ` (${formatCompactTimestamp(s.timestamp)})` : '';
    lines.push(`- **${s.title}**${timeNote}: ${excerpt} [${num}]`);
  });

  lines.push('');
  lines.push('يمكنك الضغط على أرقام المصادر أو البطاقات أدناه للوصول إلى النص الكامل أو اللحظة الزمنية داخل المحاضرة.');
  return lines.join('\n');
}

function sanitizeTypes(raw: unknown): SearchScopeType[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<SearchScopeType>([
    'all',
    'lectures',
    'series',
    'books',
    'shubuhat',
    'qa',
  ]);
  return raw.filter((v): v is SearchScopeType => typeof v === 'string' && allowed.has(v as SearchScopeType));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawQuestion = typeof body.question === 'string' ? body.question.trim() : '';

    if (!rawQuestion) {
      return NextResponse.json(
        { error: 'EMPTY_QUESTION', message: 'يرجى كتابة سؤال بحثي أولاً.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const question = rawQuestion.slice(0, MAX_QUESTION_LEN);
    const rawScope = body.scope && typeof body.scope === 'object' ? body.scope : {};
    const scope: RagScope = {
      types: sanitizeTypes(rawScope.types),
      seriesId: typeof rawScope.seriesId === 'string' && rawScope.seriesId ? rawScope.seriesId : undefined,
      programId: typeof rawScope.programId === 'string' && rawScope.programId ? rawScope.programId : undefined,
      bookId: typeof rawScope.bookId === 'string' && rawScope.bookId ? rawScope.bookId : undefined,
      lectureId: typeof rawScope.lectureId === 'string' && rawScope.lectureId ? rawScope.lectureId : undefined,
    };

    const clientPassages: RagPassage[] = Array.isArray(body.clientPassages)
      ? body.clientPassages.slice(0, 180)
      : [];

    // Include last user question terms optionally to enrich follow-up retrieval
    const history: Array<{ role: string; text: string }> = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .filter((h: any) => h && typeof h.text === 'string' && h.text.trim())
          .map((h: any) => ({ role: h.role === 'assistant' ? 'assistant' : 'user', text: h.text.slice(0, 600) }))
      : [];

    const corpus = await getSearchCorpus();
    let passages = retrieveRagPassages(corpus, question, scope, {
      maxPassages: 8,
      clientPassages,
      matchMode: 'any',
    });

    // If follow-up question was too short/contextual and yielded no hits, blend previous user question
    if (passages.length === 0 && history.length > 0) {
      const lastUser = [...history].reverse().find((h) => h.role === 'user');
      if (lastUser) {
        passages = retrieveRagPassages(corpus, `${lastUser.text} ${question}`, scope, {
          maxPassages: 8,
          clientPassages,
          matchMode: 'any',
        });
      }
    }

    const numberedSources = passages.map((p, idx) => ({
      index: idx + 1,
      id: p.id,
      type: p.type,
      docId: p.docId,
      title: p.title,
      subtitle: p.subtitle,
      href: p.href,
      timestamp: p.timestamp,
      snippet: p.text,
      score: p.score || 0,
    }));

    if (numberedSources.length === 0) {
      return NextResponse.json(
        {
          answer:
            'لم أجد نصوصاً مطابقة لسؤالك ضمن المصادر المحددة حالياً في أرشيف المنصة. جرّب توسيع نطاق البحث (مثل اختيار «الكل» في المصادر) أو إعادة صياغة السؤال بكلمات مفتاحية أوضح.',
          sources: [],
          stats: corpus.stats,
          fallback: false,
        },
        { headers: corsHeaders }
      );
    }

    const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          answer: buildExtractiveFallbackAnswer(question, passages),
          sources: numberedSources,
          stats: corpus.stats,
          fallback: true,
          fallbackReason: 'API_KEY_MISSING',
        },
        { headers: corsHeaders }
      );
    }

    const typeLabel = (t: string) => {
      switch (t) {
        case 'lectures':
          return 'تفريغ محاضرة';
        case 'series':
          return 'سلسلة علمية';
        case 'books':
          return 'بيانات/مقتطف كتاب';
        case 'shubuhat':
          return 'تفنيد شبهات';
        case 'qa':
          return 'سؤال وجواب';
        default:
          return 'مصدر';
      }
    };

    const contextBlock = numberedSources
      .map((s) => {
        const timeStr =
          typeof s.timestamp === 'number' ? ` | التوقيت: ${formatCompactTimestamp(s.timestamp)}` : '';
        return `[${s.index}] (${typeLabel(s.type)}${timeStr}) العنوان: ${s.title}\nالوصف/القسم: ${s.subtitle}\nالنص:\n${s.snippet}`;
      })
      .join('\n\n---\n\n');

    const historyText =
      history.length > 0
        ? `\nسياق المحادثة السابق (للاستئناس عند الأسئلة المتتابعة فقط):\n${history
            .map((h) => `${h.role === 'user' ? 'المستخدم' : 'المساعد'}: ${h.text}`)
            .join('\n')}\n`
        : '';

    const systemPrompt = `أنت «المساعد البحثي الذكي» لمنصة «وقفة» العلمية الإسلامية.
مهمتك الإجابة عن سؤال الباحث بالاعتماد **حصراً** على المقتطفات المرقّمة التالية من أرشيف المنصة.

قواعد صارمة لا يجوز مخالفتها:
1. أجب بلغة عربية فصيحة، واضحة، وموضوعية، ومنظمة في فقرات قصيرة أو نقاط عند الحاجة.
2. بعد كل معلومة أو اقتباس مستمد من مصدر، ضع رقم المصدر بين قوسين مربعين هكذا: [1] أو [2]. يمكن جمع أكثر من مصدر هكذا: [1][3].
3. لا تُخترع أي أحكام أو أقوال أو مراجع أو أرقام غير موجودة في المقتطفات المرفقة.
4. إذا كانت المقتطفات لا تغطي السؤال بشكل كامل، صرّح بذلك بوضوح في بداية الإجابة أو نهايتها، ثم لخّص ما ورد في المقتطفات ذات الصلة فقط.
5. لا تستخدم أرقام مصادر خارج النطاق [1] إلى [${numberedSources.length}].
6. لا تكتب قائمة المراجع في نهاية الإجابة (الواجهة تعرض البطاقات تلقائياً تحت إجابتك).

${historyText}
المصادر المرفقة:
${contextBlock}

سؤال الباحث:
${question}`;

    const genAI = new GoogleGenerativeAI(apiKey);
    let generatedAnswer = '';
    let usedModel = '';

    for (const candidateModel of FALLBACK_MODELS) {
      try {
        const model = genAI.getGenerativeModel({
          model: candidateModel,
          generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 1200,
          },
        });
        const result = await model.generateContent(systemPrompt);
        const text = result.response.text()?.trim();
        if (text) {
          generatedAnswer = text;
          usedModel = candidateModel;
          break;
        }
      } catch (err: any) {
        const msg = String(err?.message || err || '').toLowerCase();
        if (msg.includes('api_key_invalid') || msg.includes('api key not valid') || msg.includes('401') || msg.includes('403')) {
          break;
        }
        // Try next fallback model
      }
    }

    if (!generatedAnswer) {
      return NextResponse.json(
        {
          answer: buildExtractiveFallbackAnswer(question, passages),
          sources: numberedSources,
          stats: corpus.stats,
          fallback: true,
          fallbackReason: 'AI_UNAVAILABLE',
        },
        { headers: corsHeaders }
      );
    }

    return NextResponse.json(
      {
        answer: generatedAnswer,
        sources: numberedSources,
        stats: corpus.stats,
        model: usedModel,
        fallback: false,
      },
      { headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('[api/search/rag] Error:', error);
    return NextResponse.json(
      { error: 'RAG_FAILED', message: error?.message || 'حدث خطأ أثناء معالجة السؤال البحثي.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
