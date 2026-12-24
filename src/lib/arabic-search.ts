/**
 * Isomorphic Arabic Morphological & Full-Text Search Engine
 * Zero Node/DOM dependencies — runs identically on server (API routes / RAG)
 * and client (in-series search, quick search overlay, offline fallback).
 */

import type { TranscriptItem } from '@/lib/types';

export type SearchMatchMode = 'relevance' | 'all' | 'any' | 'exact';

export type SearchScopeType =
  | 'all'
  | 'lectures'
  | 'series'
  | 'programs'
  | 'books'
  | 'shubuhat'
  | 'qa';

export type MatchedRange = [number, number];

export interface TranscriptSearchHit {
  timestamp: number;
  text: string;
  score: number;
  matchedByMorph: boolean;
  ranges: MatchedRange[];
}

export interface TextMatchResult {
  matched: boolean;
  score: number;
  exactPhraseMatch: boolean;
  matchedTokenCount: number;
  totalTokenCount: number;
  matchedByMorph: boolean;
  ranges: MatchedRange[];
}

const ARABIC_DIACRITICS_OR_TATWEEL_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200C-\u200F\u202A-\u202E]/;
const TOKEN_CHAR_RE = /[\p{L}\p{N}]/u;

export function normalizeArabicChar(ch: string): string {
  if (ARABIC_DIACRITICS_OR_TATWEEL_RE.test(ch)) return '';
  switch (ch) {
    case 'أ':
    case 'إ':
    case 'آ':
    case 'ٱ':
      return 'ا';
    case 'ة':
      return 'ه';
    case 'ى':
      return 'ي';
    case 'ؤ':
      return 'و';
    case 'ئ':
      return 'ي';
    default:
      return ch.toLowerCase();
  }
}

/**
 * Normalizes Arabic/Latin text while stripping diacritics, tatweel, and hamza/alef variants.
 */
export function normalizeArabicText(text: string): string {
  if (!text) return '';
  let out = '';
  for (let i = 0; i < text.length; i++) {
    out += normalizeArabicChar(text[i]);
  }
  return out;
}

/**
 * Normalizes text while keeping a 1:1 map from normalized character index back to original index.
 */
export function normalizeWithIndexMap(text: string): { norm: string; map: number[] } {
  const chars: string[] = [];
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const mapped = normalizeArabicChar(text[i]);
    if (mapped) {
      chars.push(mapped);
      map.push(i);
    }
  }
  return { norm: chars.join(''), map };
}

/**
 * Common Arabic stopwords ignored in multi-word token matching & RAG retrieval
 * (still preserved when searching in `exact` phrase mode).
 */
const ARABIC_STOPWORDS = new Set([
  'في', 'من', 'علي', 'الي', 'عن', 'مع', 'هذا', 'هذه', 'هؤلاء', 'ذلك', 'تلك',
  'التي', 'الذي', 'الذين', 'اللائي', 'اللاتي', 'هو', 'هي', 'هم', 'هن', 'ان',
  'انا', 'نحن', 'انت', 'انتم', 'ما', 'لا', 'لم', 'لن', 'قد', 'لقد', 'كان',
  'كانت', 'يكون', 'تكون', 'او', 'ام', 'ثم', 'بل', 'لكن', 'يا', 'بين', 'عند',
  'كل', 'بعض', 'غير', 'مثل', 'حول', 'بعد', 'قبل', 'هل', 'كيف', 'لماذا',
  'ماذا', 'اين', 'متي', 'اي', 'اذا', 'اذ', 'حتى', 'حتي', 'وهو', 'وهي',
  'فيها', 'فيه', 'منه', 'منها', 'عنه', 'عنها', 'عليه', 'عليها', 'اليه', 'اليها',
  'له', 'لها', 'لهم', 'بها', 'به', 'بهم', 'معه', 'معها', 'لان', 'بان', 'فان',
  'والتي', 'والذي', 'اليوم', 'فقط', 'اكثر', 'اقل',
  'the', 'and', 'for', 'with', 'about', 'what', 'how', 'why', 'is', 'are', 'of', 'in', 'to',
]);

/**
 * Curated Arabic word families covering broken plurals, hollow/defective roots,
 * and frequent Islamic & scholarly vocabulary that light stemmers cannot unify.
 */
const RAW_WORD_FAMILIES: string[][] = [
  ['صلاة', 'صلوات', 'صلي', 'صلى', 'يصلي', 'تصلي', 'نصلي', 'اصلي', 'مصلين', 'مصلي', 'صلاتك', 'صلاته', 'صلاتهم'],
  ['زكاة', 'تزكية', 'زكي', 'زكى', 'يزكي', 'تزكي', 'مزكي', 'مزكى', 'زكوات', 'ازكياء'],
  ['ايمان', 'امن', 'آمن', 'يؤمن', 'مؤمن', 'مؤمنون', 'مؤمنين', 'مؤمنة', 'مؤمنات', 'ايماني', 'ايمانية'],
  ['اسلام', 'اسلم', 'يسلم', 'مسلم', 'مسلمون', 'مسلمين', 'مسلمة', 'مسلمات', 'اسلامي', 'اسلامية'],
  ['قران', 'قرآن', 'قرا', 'قرأ', 'قراءة', 'قارئ', 'قراء', 'قراءات', 'قراني', 'قرآني'],
  ['حديث', 'احاديث', 'أحاديث', 'محدث', 'محدثين', 'تحديث', 'حدث', 'يحدث'],
  ['سنة', 'سنن', 'مسنون', 'مسنونة', 'سني'],
  ['توحيد', 'موحد', 'موحدين', 'وحدانية', 'وحد'],
  ['شرك', 'مشرك', 'مشركون', 'مشركين', 'اشرك', 'يشرك', 'مشركات'],
  ['دعوة', 'دعا', 'يدعو', 'دعاء', 'ادعية', 'داعية', 'دعاة', 'مدعو', 'دعوي', 'دعوية'],
  ['علم', 'علوم', 'عالم', 'علماء', 'تعلم', 'يتعلم', 'متعلم', 'تعليم', 'معلم', 'معلوم', 'معلومات', 'علمي', 'علمية', 'اعلم'],
  ['فقه', 'فقيه', 'فقهاء', 'تفقه', 'يتفقه', 'فقهي', 'فقهية', 'افقه'],
  ['هداية', 'هدي', 'هدى', 'يهدي', 'مهتدي', 'مهتدين', 'اهتداء', 'اهتدى', 'هادي'],
  ['توبة', 'تاب', 'يتوب', 'تائب', 'تائبين', 'تائبون', 'تواب', 'متوب'],
  ['شبهة', 'شبهات', 'اشتباه', 'متشابه', 'تشابه', 'مشتبه', 'شبه'],
  ['نفس', 'انفس', 'نفوس', 'نفسي', 'نفسية', 'انفسهم', 'نفوسهم'],
  ['قلب', 'قلوب', 'قلبي', 'قلبية', 'قلوبهم', 'قلبك'],
  ['حكم', 'احكام', 'حكمة', 'حكيم', 'حكماء', 'تحكيم', 'يحكم', 'حاكم', 'حكام', 'محكوم'],
  ['نية', 'نيات', 'نوايا', 'نوى', 'ينوي'],
  ['عمل', 'اعمال', 'عامل', 'عاملين', 'يعمل', 'تعمل', 'معاملة', 'معاملات', 'عملي', 'عملية'],
  ['ذكر', 'اذكار', 'ذاكر', 'ذاكرين', 'تذكير', 'تذكرة', 'مذكر', 'يذكر', 'ذكرى'],
  ['شكر', 'شاكر', 'شاكرين', 'شكور', 'يشكر', 'تشكر', 'مشكور'],
  ['صبر', 'صابر', 'صابرين', 'صابرون', 'يصبر', 'تصبر', 'مصابرة', 'صبور'],
  ['تقوي', 'تقوى', 'اتقي', 'اتقى', 'يتقي', 'متقي', 'متقين', 'متقون', 'تقي', 'اتقياء'],
  ['خشوع', 'خاشع', 'خاشعين', 'خاشعون', 'خشية', 'خشي', 'يخشي', 'تخشع', 'مخشوع'],
  ['اخلاص', 'مخلص', 'مخلصين', 'مخلصون', 'اخلص', 'يخلص'],
  ['يقين', 'موقن', 'موقنين', 'موقنون', 'ايقان', 'تيقن'],
  ['توكل', 'متوكل', 'متوكلين', 'يتوكل', 'وكيل', 'توكيل'],
  ['محبة', 'حب', 'يحب', 'تحب', 'محب', 'محبين', 'حبيب', 'احب', 'محبوب'],
  ['خوف', 'خاف', 'يخاف', 'خائف', 'خائفين', 'خائفون', 'تخويف', 'مخافة'],
  ['رجاء', 'رجا', 'يرجو', 'راجي', 'راجين'],
  ['رضا', 'رضي', 'يرضي', 'مرضي', 'راضي', 'راضين', 'رضوان'],
  ['ذنب', 'ذنوب', 'مذنب', 'مذنبين', 'مذنبون', 'اذنب', 'يذنب'],
  ['معصية', 'عصي', 'عصى', 'يعصي', 'معاصي', 'عاصي', 'عصاة', 'عصيان'],
  ['غفلة', 'غافل', 'غافلين', 'غافلون', 'يغفل', 'تغفل', 'مغفل'],
  ['ابتلاء', 'بلاء', 'ابتلي', 'ابتلى', 'يبتلي', 'مبتلي', 'بلايا'],
  ['فتنة', 'فتن', 'مفتون', 'يفتن', 'تفتن', 'فاتن'],
  ['موت', 'ميت', 'اموات', 'موتي', 'موتى', 'يموت', 'تموت', 'ممات', 'منية', 'وفاة', 'توفي', 'متوفي'],
  ['جنة', 'جنات'],
  ['نار', 'نيران'],
  ['دنيا', 'دنيوي', 'دنيوية'],
  ['اخرة', 'أخرة', 'اخروي', 'أخروي', 'اخروية'],
  ['رزق', 'ارزاق', 'رازق', 'يرزق', 'مرزوق'],
  ['بركة', 'مبارك', 'بارك', 'يبارك', 'تبارك', 'بركات'],
  ['اصلاح', 'مصلح', 'مصلحين', 'مصلحون', 'صالح', 'صالحين', 'صالحات', 'اصلح', 'يصلح', 'صلاح'],
  ['بناء', 'بني', 'بنى', 'يبني', 'بنيان', 'مباني', 'مبني'],
  ['تربية', 'ربي', 'ربى', 'يربي', 'مربي', 'مربين', 'تربوي', 'تربوية', 'رباني'],
  ['سيرة', 'سير', 'سار', 'يسير', 'مسيرة'],
  ['صحابة', 'صحابي', 'صاحب', 'اصحاب', 'صحب', 'مصاحبة'],
  ['نبي', 'انبياء', 'نبوة', 'نبوي', 'نبوية'],
  ['رسول', 'رسل', 'رسالة', 'رسالات', 'مرسل', 'مرسلين'],
  ['اخلاق', 'خلق', 'خلقي', 'تخلق', 'اخلاقي', 'اخلاقية'],
  ['حلال', 'احل', 'تحليل'],
  ['حرام', 'محرم', 'محرمات', 'حرم', 'تحريم', 'يحرم'],
  ['جهاد', 'جاهد', 'مجاهد', 'مجاهدين', 'مجاهدون', 'يجاهد'],
  ['امة', 'امم', 'اممي'],
  ['حق', 'حقوق', 'حقيقة', 'حقائق', 'تحقيق', 'محقق', 'حقيقي'],
  ['باطل', 'اباطيل', 'ابطال', 'يبطل', 'مبطل'],
  ['دليل', 'ادلة', 'أدلة', 'استدلال', 'مستدل', 'يستدل'],
  ['برهان', 'براهين'],
  ['سؤال', 'اسئلة', 'سأل', 'سال', 'يسال', 'سائل', 'تساؤل', 'تساؤلات'],
  ['جواب', 'اجوبة', 'اجابة', 'اجاب', 'يجيب', 'مجيب'],
  ['كتاب', 'كتب', 'كتابة', 'كاتب', 'مؤلف', 'مؤلفات', 'تاليف', 'مكتبة'],
  ['تفسير', 'فسر', 'يفسر', 'مفسر', 'مفسرين', 'تفاسير'],
  ['شريعة', 'شرعي', 'شرعية', 'تشريع', 'تشريعات', 'شرائع', 'مشروع', 'مشروعة'],
  ['عقيدة', 'عقائد', 'اعتقاد', 'اعتقادات', 'عقدي', 'عقدية', 'معتقد', 'معتقدات'],
  ['احسان', 'محسن', 'محسنين', 'محسنون', 'احسن', 'يحسن'],
  ['ظلم', 'ظالم', 'ظالمين', 'ظالمون', 'مظلوم', 'مظلومين', 'مظالم', 'يظلم'],
  ['عدل', 'عادل', 'عدالة', 'تعديل', 'يعدل'],
  ['صدق', 'صادق', 'صادقين', 'صديقين', 'تصديق', 'يصدق'],
  ['صدقة', 'صدقات', 'متصدق', 'يتصدق', 'تصدق'],
  ['كذب', 'كاذب', 'كاذبين', 'تكذيب', 'يكذب', 'كذاب'],
  ['حسد', 'حاسد', 'محسود', 'يحسد'],
  ['كبر', 'متكبر', 'متكبرين', 'تكبر', 'كبرياء'],
  ['رياء', 'مرائي', 'يرائي', 'مراءاة'],
  ['قدوة', 'اقتداء', 'يقتدي', 'مقتدي'],
  ['ثبات', 'ثابت', 'تثبيت', 'يثبت', 'ثابتين'],
  ['امانة', 'امين', 'امناء', 'ائتمان'],
  ['طهارة', 'طاهر', 'تطهير', 'يتطهر', 'متطهرين'],
  ['صيام', 'صوم', 'صائم', 'صائمين', 'صائمون', 'يصوم', 'تصوم'],
  ['حج', 'حجاج', 'حجة', 'يحج'],
  ['زواج', 'زوج', 'ازواج', 'زوجة', 'زوجات', 'نكاح', 'تزوج', 'متزوج', 'متزوجين'],
  ['اسرة', 'أسر', 'اسر', 'اسري', 'اسرية'],
  ['ابناء', 'ابن', 'ابنا', 'اولاد', 'ولد', 'والد', 'والدين', 'بر الوالدين', 'بنات', 'بنت'],
  ['مسجد', 'مساجد'],
  ['فلسطين', 'غزة', 'اقصي', 'أقصى', 'الاقصى', 'الأقصى', 'قدس', 'مقدس', 'مقدسات'],
  ['حرية', 'حر', 'احرار', 'تحرير', 'يتحرر'],
  ['شهادة', 'شهيد', 'شهداء', 'استشهاد'],
  ['عبادة', 'عبادات', 'عبد', 'عباد', 'عبيد', 'يعبد', 'تعبد', 'متعبد', 'عابد', 'عابدين'],
  ['قضاء', 'قدر', 'مقدر', 'اقدار', 'مقادير', 'تقدير'],
  ['مراة', 'مرأة', 'امرأة', 'نساء', 'نسائي', 'نسائية'],
  ['شباب', 'شاب', 'فتي', 'فتيان', 'فتاة', 'فتيات', 'جيل', 'اجيال'],
  ['عقل', 'عقول', 'عقلي', 'عقلية', 'عاقل', 'عقلاء', 'تعقل', 'يعقلون'],
  ['روح', 'ارواح', 'روحي', 'روحانية', 'روحاني'],
  ['وقت', 'اوقات', 'توقيت', 'موقت'],
  ['طاعة', 'اطاع', 'يطيع', 'مطيع', 'مطيعين', 'طائع'],
  ['استغفار', 'مغفرة', 'غفر', 'يغفر', 'غفور', 'غفار', 'مستغفر', 'مستغفرين'],
  ['رحمة', 'رحيم', 'رحمن', 'يرحم', 'راحم', 'ارحم', 'تراحم'],
  ['عذاب', 'معذب', 'يعذب', 'تعذيب'],
  ['شفاعة', 'شفيع', 'يشفع', 'شافع'],
  ['قبر', 'قبور', 'مقابر', 'مقبرة'],
  ['حساب', 'محاسبة', 'يحاسب', 'حاسب', 'احتساب', 'محتسب'],
  ['بدايه', 'بداية', 'مبتدئ', 'مبتدئين', 'بدء', 'ابتداء'],
  ['منهج', 'مناهج', 'منهجية', 'منهجي', 'منهاج'],
  ['اصول', 'اصل', 'تاصيل', 'تأصيل', 'اصيل', 'مؤصل'],
  ['سلف', 'سلفي', 'سلفية', 'اسلاف'],
  ['خلافة', 'خليفة', 'خلفاء', 'استخلاف'],
  ['فتوي', 'فتوى', 'فتاوي', 'فتاوى', 'مفتي', 'استفتاء', 'افتي'],
  ['قراءة', 'قراءه', 'مقروء', 'اقرا', 'يقرا'],
  ['معرفة', 'عرف', 'يعرف', 'عارف', 'عارفين', 'معارف'],
  ['فهم', 'يفهم', 'مفهوم', 'مفاهيم', 'تفهم', 'افهام'],
  ['تدبر', 'يتدبر', 'متدبر', 'تامل', 'يتامل'],
  ['تواضع', 'متواضع', 'يتواضع'],
  ['عفة', 'عف', 'عفيف', 'عفيفات', 'تعفف', 'استعفاف'],
  ['شهوة', 'شهوات', 'مشتهي', 'يشتهي'],
  ['غضب', 'غاضب', 'يغضب', 'مغضوب'],
  ['غيبة', 'نميمة', 'اغتاب', 'يغتاب'],
  ['أدب', 'ادب', 'اداب', 'آداب', 'تاديب', 'مؤدب', 'متادب'],
  ['حياة', 'حي', 'احياء', 'يحيي'],
];

const LEXICON_FAMILY_MAP = new Map<string, string>();
RAW_WORD_FAMILIES.forEach((family, familyIdx) => {
  const familyKey = `fam:${familyIdx}`;
  for (const form of family) {
    const norm = normalizeArabicText(form).trim();
    if (norm && !norm.includes(' ')) {
      LEXICON_FAMILY_MAP.set(norm, familyKey);
    }
  }
});

const PREFIXES = ['وال', 'بال', 'كال', 'فال', 'لل', 'ال', 'وس', 'فس', 'و', 'ف', 'ب', 'ك', 'ل', 'س'];
const SUFFIXES = [
  'كما', 'هما', 'هم', 'هن', 'كم', 'كن', 'ون', 'ين', 'ان', 'ات', 'ها', 'نا', 'ني', 'تم', 'تن', 'وا', 'ه', 'ي', 'ت',
];

function stripArabicAffixes(word: string): string {
  let w = word;
  // Strip one leading prefix carefully
  for (const prefix of PREFIXES) {
    if (w.startsWith(prefix) && w.length - prefix.length >= 3) {
      w = w.slice(prefix.length);
      break;
    }
  }
  // Sometimes `و` + `ال` remained only if not matched above (handled by `وال`)
  // Strip up to two suffixes while preserving at least 3 chars
  for (let pass = 0; pass < 2; pass++) {
    let stripped = false;
    for (const suffix of SUFFIXES) {
      if (w.endsWith(suffix) && w.length - suffix.length >= 3) {
        w = w.slice(0, -suffix.length);
        stripped = true;
        break;
      }
    }
    if (!stripped) break;
  }
  // Normalize final taa marbuta mapped to `ه` -> drop when stem >= 4
  if (w.endsWith('ه') && w.length >= 4) {
    w = w.slice(0, -1);
  }
  return w;
}

/**
 * Light Arabic morphological stemmer inspired by ISRI rules + curated lexicon.
 * Returns a canonical stem string suitable for matching inflections & derivatives.
 */
export function stemArabicWord(rawWord: string): string {
  const norm = normalizeArabicText(rawWord).replace(/[^\p{L}\p{N}]/gu, '');
  if (!norm) return '';
  if (norm.length <= 2) return norm;

  // Direct lexicon check before stripping
  const directFam = LEXICON_FAMILY_MAP.get(norm);
  if (directFam) return directFam;

  const stripped = stripArabicAffixes(norm);
  const strippedFam = LEXICON_FAMILY_MAP.get(stripped);
  if (strippedFam) return strippedFam;

  // Check also with `ال` stripped only (handles `التزكية` -> `تزكية`)
  if (norm.startsWith('ال') && norm.length >= 5) {
    const noAl = norm.slice(2);
    const noAlFam = LEXICON_FAMILY_MAP.get(noAl);
    if (noAlFam) return noAlFam;
  }
  // Check common prefix `و/ف/ب/ك/ل` + lexicon entry directly
  if (norm.length >= 4 && 'وفبكل'.includes(norm[0])) {
    const rest = norm.slice(1);
    const restFam = LEXICON_FAMILY_MAP.get(rest);
    if (restFam) return restFam;
    if (rest.startsWith('ال') && rest.length >= 5) {
      const restNoAlFam = LEXICON_FAMILY_MAP.get(rest.slice(2));
      if (restNoAlFam) return restNoAlFam;
    }
  }

  let s = stripped;

  // Pattern-based light normalization for Arabic words (only if Latin is absent)
  if (/[\u0600-\u06FF]/.test(s)) {
    // 10-form prefix: استـ (e.g. استغفار / مستغفر -> غفر)
    if (s.startsWith('است') && s.length >= 6) {
      s = s.slice(3);
    } else if (s.startsWith('مست') && s.length >= 6) {
      s = s.slice(3);
    }
    // Remove common infix alef/yaa/waw for long stems (length >= 5) to unify فاعل / مفعول / تفعيل / إفعال
    if (s.length >= 5 && s.startsWith('مت')) {
      s = s.slice(2);
    } else if (s.length >= 5 && s.startsWith('من')) {
      s = s.slice(2);
    } else if (s.length >= 5 && s.startsWith('م')) {
      s = s.slice(1);
    } else if (s.length >= 5 && s.startsWith('ت') && !s.startsWith('تقو')) {
      // تفعيل -> فعل / تعلم -> علم
      const cand = s.slice(1);
      if (cand.length >= 3) s = cand;
    } else if (s.length >= 5 && s.startsWith('ا')) {
      // إفعال / انفعال / افتعال
      if (s.startsWith('ان') && s.length >= 5) s = s.slice(2);
      else s = s.slice(1);
    }

    // Drop single middle vowel (ا/و/ي) when length == 4 to reduce فاعل/فعيل/فعول/فعال -> فعل
    if (s.length === 4) {
      if (s[1] === 'ا') s = s[0] + s.slice(2);
      else if (s[2] === 'ي' || s[2] === 'و' || s[2] === 'ا') s = s.slice(0, 2) + s[3];
    } else if (s.length === 5) {
      // e.g. مفعول after dropping م -> فعول (len 4) handled above; تفاعل -> فاعل
      if (s[2] === 'ا' && s[3] !== 'ا') s = s.slice(0, 2) + s.slice(3);
      else if (s[3] === 'ا' || s[3] === 'ي' || s[3] === 'و') s = s.slice(0, 3) + s[4];
      if (s.length === 4 && (s[1] === 'ا' || s[2] === 'ي' || s[2] === 'و' || s[2] === 'ا')) {
        s = s[1] === 'ا' ? s[0] + s.slice(2) : s.slice(0, 2) + s[3];
      }
    }

    // Check lexicon one last time on normalized bare stem
    const postFam = LEXICON_FAMILY_MAP.get(s);
    if (postFam) return postFam;
  }

  return s;
}

/**
 * Strips leading/trailing punctuation and returns normalized word tokens with original ranges.
 */
export function extractTokensWithPositions(text: string): Array<{
  raw: string;
  norm: string;
  stem: string;
  start: number;
  end: number;
}> {
  const tokens: Array<{
    raw: string;
    norm: string;
    stem: string;
    start: number;
    end: number;
  }> = [];

  if (!text) return tokens;
  let i = 0;
  const n = text.length;

  while (i < n) {
    while (i < n && !TOKEN_CHAR_RE.test(text[i])) i++;
    if (i >= n) break;
    const start = i;
    while (i < n && (TOKEN_CHAR_RE.test(text[i]) || ARABIC_DIACRITICS_OR_TATWEEL_RE.test(text[i]))) {
      i++;
    }
    const end = i;
    const raw = text.slice(start, end);
    const norm = normalizeArabicText(raw);
    if (norm) {
      tokens.push({ raw, norm, stem: stemArabicWord(norm), start, end });
    }
  }

  return tokens;
}

export interface ParsedQuery {
  raw: string;
  normPhrase: string;
  tokens: Array<{ norm: string; stem: string }>;
  allRawTokens: Array<{ norm: string; stem: string }>;
}

/**
 * Parses a user query into normalized phrase + content tokens (with stopword fallback).
 */
export function parseSearchQuery(rawQuery: string): ParsedQuery {
  const raw = (rawQuery || '').trim();
  const normPhrase = normalizeArabicText(raw).replace(/\s+/g, ' ').trim();
  const extracted = extractTokensWithPositions(raw);
  const seen = new Set<string>();
  const allRawTokens: Array<{ norm: string; stem: string }> = [];

  for (const tok of extracted) {
    if (!seen.has(tok.norm)) {
      seen.add(tok.norm);
      allRawTokens.push({ norm: tok.norm, stem: tok.stem });
    }
  }

  const contentTokens = allRawTokens.filter(
    (t) => t.norm.length >= 2 && !ARABIC_STOPWORDS.has(t.norm)
  );

  return {
    raw,
    normPhrase,
    tokens: contentTokens.length > 0 ? contentTokens : allRawTokens,
    allRawTokens,
  };
}

/**
 * Checks whether a single document word matches a single query token.
 * Returns `'exact' | 'prefix' | 'morph' | null`.
 */
export function matchTokenToWord(
  docNorm: string,
  docStem: string,
  queryNorm: string,
  queryStem: string,
  morph: boolean
): 'exact' | 'prefix' | 'morph' | null {
  if (!docNorm || !queryNorm) return null;
  if (docNorm === queryNorm) return 'exact';

  // Tolerate attached Arabic clitic prefix (ال, و, ف, ب, ك, ل) even when morph=false
  if (docNorm.includes(queryNorm)) {
    if (docNorm.startsWith(queryNorm)) return 'prefix';
    if (
      queryNorm.length >= 3 &&
      (docNorm.endsWith(queryNorm) ||
        docNorm === `ال${queryNorm}` ||
        docNorm === `وال${queryNorm}` ||
        docNorm === `بال${queryNorm}` ||
        docNorm === `كال${queryNorm}` ||
        docNorm === `فال${queryNorm}` ||
        docNorm === `لل${queryNorm}` ||
        docNorm.startsWith(`و${queryNorm}`) ||
        docNorm.startsWith(`ف${queryNorm}`) ||
        docNorm.startsWith(`ب${queryNorm}`) ||
        docNorm.startsWith(`ل${queryNorm}`) ||
        docNorm.startsWith(`ك${queryNorm}`))
    ) {
      return 'prefix';
    }
  }

  if (morph && queryStem && docStem) {
    if (docStem === queryStem) return 'morph';
    // Shared lexicon family key already caught by equality; allow prefix on non-family stems >= 4
    if (
      !docStem.startsWith('fam:') &&
      !queryStem.startsWith('fam:') &&
      docStem.length >= 4 &&
      queryStem.length >= 4 &&
      (docStem.startsWith(queryStem) || queryStem.startsWith(docStem))
    ) {
      return 'morph';
    }
  }

  return null;
}

/**
 * Merges overlapping `[start, end)` ranges cleanly so highlight spans never duplicate.
 */
export function mergeRanges(ranges: MatchedRange[]): MatchedRange[] {
  if (ranges.length <= 1) return ranges;
  const sorted = [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out: MatchedRange[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const prev = out[out.length - 1];
    const curr = sorted[i];
    if (curr[0] <= prev[1]) {
      prev[1] = Math.max(prev[1], curr[1]);
    } else {
      out.push(curr);
    }
  }
  return out;
}

/**
 * Finds normalized substring ranges for exact phrase matching (preserving original diacritic indices).
 */
export function findExactPhraseRanges(text: string, phrase: string): MatchedRange[] {
  const normPhrase = normalizeArabicText(phrase).replace(/\s+/g, ' ').trim();
  if (!normPhrase || !text) return [];

  // Collapse whitespace in normalized text while keeping original char map
  const chars: string[] = [];
  const map: number[] = [];
  let prevSpace = true;

  for (let i = 0; i < text.length; i++) {
    const raw = text[i];
    if (/\s/.test(raw)) {
      if (!prevSpace) {
        chars.push(' ');
        map.push(i);
        prevSpace = true;
      }
      continue;
    }
    const mapped = normalizeArabicChar(raw);
    if (mapped) {
      chars.push(mapped);
      map.push(i);
      prevSpace = false;
    }
  }

  const normText = chars.join('');
  const ranges: MatchedRange[] = [];
  let from = 0;
  while (from <= normText.length - normPhrase.length) {
    const idx = normText.indexOf(normPhrase, from);
    if (idx === -1) break;
    const startOrig = map[idx];
    let endOrig = map[idx + normPhrase.length - 1] + 1;
    while (endOrig < text.length && ARABIC_DIACRITICS_OR_TATWEEL_RE.test(text[endOrig])) {
      endOrig++;
    }
    ranges.push([startOrig, endOrig]);
    from = idx + normPhrase.length;
  }

  return ranges;
}

/**
 * Finds all highlight ranges in `text` matching `rawQuery` according to `matchMode` and `morph`.
 * Pure string indexing — zero RegExp injection or crashes.
 */
export function findAdvancedMatchRanges(
  text: string,
  rawQuery: string,
  matchMode: SearchMatchMode = 'relevance',
  morph = true
): MatchedRange[] {
  if (!text || !rawQuery.trim()) return [];
  const parsed = parseSearchQuery(rawQuery);
  if (parsed.tokens.length === 0) return [];

  if (matchMode === 'exact') {
    return findExactPhraseRanges(text, rawQuery);
  }

  const ranges: MatchedRange[] = findExactPhraseRanges(text, rawQuery);
  const docTokens = extractTokensWithPositions(text);

  for (const dt of docTokens) {
    for (const qt of parsed.tokens) {
      if (matchTokenToWord(dt.norm, dt.stem, qt.norm, qt.stem, morph)) {
        ranges.push([dt.start, dt.end]);
        break;
      }
    }
  }

  return mergeRanges(ranges);
}

/**
 * Evaluates a single text field against a parsed query under the chosen match mode and morph flag.
 */
export function evaluateTextMatch(
  text: string,
  parsed: ParsedQuery,
  matchMode: SearchMatchMode,
  morph: boolean
): TextMatchResult {
  if (!text || !parsed.normPhrase || parsed.tokens.length === 0) {
    return {
      matched: false,
      score: 0,
      exactPhraseMatch: false,
      matchedTokenCount: 0,
      totalTokenCount: parsed.tokens.length,
      matchedByMorph: false,
      ranges: [],
    };
  }

  const phraseRanges = findExactPhraseRanges(text, parsed.raw);
  const exactPhraseMatch = phraseRanges.length > 0;

  if (matchMode === 'exact') {
    if (!exactPhraseMatch) {
      return {
        matched: false,
        score: 0,
        exactPhraseMatch: false,
        matchedTokenCount: 0,
        totalTokenCount: parsed.tokens.length,
        matchedByMorph: false,
        ranges: [],
      };
    }
    return {
      matched: true,
      score: 100 + Math.min(30, phraseRanges.length * 8),
      exactPhraseMatch: true,
      matchedTokenCount: parsed.tokens.length,
      totalTokenCount: parsed.tokens.length,
      matchedByMorph: false,
      ranges: phraseRanges,
    };
  }

  const docTokens = extractTokensWithPositions(text);
  const tokenHits = new Map<string, { exact: number; prefix: number; morph: number }>();
  const ranges: MatchedRange[] = [...phraseRanges];

  for (const dt of docTokens) {
    for (const qt of parsed.tokens) {
      const kind = matchTokenToWord(dt.norm, dt.stem, qt.norm, qt.stem, morph);
      if (kind) {
        const entry = tokenHits.get(qt.norm) || { exact: 0, prefix: 0, morph: 0 };
        entry[kind]++;
        tokenHits.set(qt.norm, entry);
        ranges.push([dt.start, dt.end]);
      }
    }
  }

  const matchedTokenCount = tokenHits.size;
  const totalTokenCount = parsed.tokens.length;

  if (matchMode === 'all' && matchedTokenCount < totalTokenCount) {
    return {
      matched: false,
      score: 0,
      exactPhraseMatch,
      matchedTokenCount,
      totalTokenCount,
      matchedByMorph: false,
      ranges: [],
    };
  }

  if (matchedTokenCount === 0 && !exactPhraseMatch) {
    return {
      matched: false,
      score: 0,
      exactPhraseMatch: false,
      matchedTokenCount: 0,
      totalTokenCount,
      matchedByMorph: false,
      ranges: [],
    };
  }

  let score = 0;
  let usedMorphOnly = false;

  if (exactPhraseMatch) {
    score += 55 + Math.min(25, phraseRanges.length * 6);
  }
  if (matchedTokenCount === totalTokenCount && totalTokenCount > 1) {
    score += 24;
  }

  for (const qt of parsed.tokens) {
    const stat = tokenHits.get(qt.norm);
    if (!stat) continue;
    const total = stat.exact + stat.prefix + stat.morph;
    const tfSat = total / (total + 1.5); // BM25-style frequency saturation
    if (stat.exact > 0) {
      score += 18 * tfSat + 10;
    } else if (stat.prefix > 0) {
      score += 14 * tfSat + 7;
    } else {
      score += 11 * tfSat + 5;
      usedMorphOnly = true;
    }
  }

  return {
    matched: true,
    score,
    exactPhraseMatch,
    matchedTokenCount,
    totalTokenCount,
    matchedByMorph: usedMorphOnly && !exactPhraseMatch,
    ranges: mergeRanges(ranges),
  };
}

/**
 * Checks combined multi-field match (important for `all` mode when one query word is in the title
 * and another is in the description/transcript!).
 */
export function evaluateMultiFieldMatch(
  fields: Array<{ text: string; weight: number }>,
  parsed: ParsedQuery,
  matchMode: SearchMatchMode,
  morph: boolean
): {
  matched: boolean;
  score: number;
  matchedFields: number[];
  exactPhraseMatch: boolean;
  matchedByMorph: boolean;
} {
  if (!parsed.normPhrase || parsed.tokens.length === 0) {
    return {
      matched: false,
      score: 0,
      matchedFields: [],
      exactPhraseMatch: false,
      matchedByMorph: false,
    };
  }

  let totalScore = 0;
  let exactPhraseMatch = false;
  let anyMorphOnly = false;
  let anyExactOrPrefix = false;
  const matchedFields: number[] = [];
  const coveredTokens = new Set<string>();

  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    if (!f.text) continue;
    const res = evaluateTextMatch(
      f.text,
      parsed,
      matchMode === 'exact' ? 'exact' : 'any',
      morph
    );
    if (res.matched) {
      matchedFields.push(i);
      totalScore += res.score * f.weight;
      if (res.exactPhraseMatch) exactPhraseMatch = true;
      if (res.matchedByMorph) anyMorphOnly = true;
      else anyExactOrPrefix = true;

      // Track cross-field token coverage for `all` mode
      if (matchMode !== 'exact') {
        const docTokens = extractTokensWithPositions(f.text);
        for (const qt of parsed.tokens) {
          if (coveredTokens.has(qt.norm)) continue;
          if (docTokens.some((dt) => Boolean(matchTokenToWord(dt.norm, dt.stem, qt.norm, qt.stem, morph)))) {
            coveredTokens.add(qt.norm);
          }
        }
      }
    }
  }

  if (matchMode === 'exact') {
    return {
      matched: exactPhraseMatch,
      score: totalScore,
      matchedFields,
      exactPhraseMatch,
      matchedByMorph: false,
    };
  }

  if (matchMode === 'all') {
    const allCovered = coveredTokens.size >= parsed.tokens.length;
    return {
      matched: allCovered,
      score: allCovered ? totalScore + 20 : 0,
      matchedFields,
      exactPhraseMatch,
      matchedByMorph: anyMorphOnly && !anyExactOrPrefix,
    };
  }

  const matched = matchedFields.length > 0;
  if (matched && coveredTokens.size === parsed.tokens.length && parsed.tokens.length > 1) {
    totalScore += 18;
  }

  return {
    matched,
    score: totalScore,
    matchedFields,
    exactPhraseMatch,
    matchedByMorph: anyMorphOnly && !anyExactOrPrefix,
  };
}

/**
 * Extracts a readable contextual excerpt centered around the first match range.
 */
export function extractMatchedSnippet(
  text: string,
  ranges: MatchedRange[],
  maxLength = 220
): string {
  if (!text) return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength || ranges.length === 0) {
    return clean.length > maxLength ? `${clean.slice(0, maxLength).trim()}…` : clean;
  }

  const firstStart = ranges[0][0];
  const half = Math.floor(maxLength / 2);
  let start = Math.max(0, firstStart - half);
  let end = Math.min(clean.length, start + maxLength);
  if (end === clean.length) start = Math.max(0, end - maxLength);

  // Snap to word boundaries
  if (start > 0) {
    const nextSpace = clean.indexOf(' ', start);
    if (nextSpace !== -1 && nextSpace < firstStart) start = nextSpace + 1;
  }
  if (end < clean.length) {
    const prevSpace = clean.lastIndexOf(' ', end);
    if (prevSpace > firstStart + 10) end = prevSpace;
  }

  const prefix = start > 0 ? '…' : '';
  const suffix = end < clean.length ? '…' : '';
  return `${prefix}${clean.slice(start, end).trim()}${suffix}`;
}

/**
 * Searches inside a lecture's timestamped transcript items and merges adjacent cues
 * into readable excerpts with clickable start timestamps.
 */
export function searchTranscriptItems(
  transcript: TranscriptItem[] | undefined,
  parsed: ParsedQuery,
  matchMode: SearchMatchMode,
  morph: boolean,
  maxHits = 3
): { hits: TranscriptSearchHit[]; totalHits: number } {
  if (!Array.isArray(transcript) || transcript.length === 0 || !parsed.normPhrase) {
    return { hits: [], totalHits: 0 };
  }

  // Group into short overlapping windows (~3 cues) so multi-word phrases spanning cue breaks match!
  const hits: TranscriptSearchHit[] = [];
  const usedIndices = new Set<number>();

  for (let i = 0; i < transcript.length; i++) {
    const cue = transcript[i];
    if (!cue?.text) continue;

    // Build window combining current cue + next cue if short
    const prevCue = i > 0 ? transcript[i - 1] : null;
    const nextCue = i + 1 < transcript.length ? transcript[i + 1] : null;
    const selfText = cue.text.trim();
    const combinedText = [selfText, nextCue?.text?.trim() || ''].filter(Boolean).join(' ');

    const selfMatch = evaluateTextMatch(
      selfText,
      parsed,
      matchMode === 'relevance' ? 'any' : matchMode,
      morph
    );
    const windowMatch =
      !selfMatch.matched && nextCue?.text
        ? evaluateTextMatch(
            combinedText,
            parsed,
            matchMode === 'relevance' ? 'any' : matchMode,
            morph
          )
        : selfMatch;

    if (!windowMatch.matched) continue;
    // Deduplicate hits overlapping directly with the previous matched window
    if (usedIndices.has(i) || (i > 0 && usedIndices.has(i - 1))) continue;

    usedIndices.add(i);
    if (!selfMatch.matched && nextCue) usedIndices.add(i + 1);

    const displayParts = [
      prevCue?.text && selfText.length < 70 ? prevCue.text.trim() : '',
      selfText,
      nextCue?.text ? nextCue.text.trim() : '',
    ].filter(Boolean);
    const fullExcerpt = displayParts.join(' ');
    const ranges = findAdvancedMatchRanges(fullExcerpt, parsed.raw, matchMode, morph);
    const snippet = extractMatchedSnippet(fullExcerpt, ranges, 220);

    hits.push({
      timestamp: Math.max(0, Math.floor(cue.timestamp || 0)),
      text: snippet,
      score: windowMatch.score,
      matchedByMorph: windowMatch.matchedByMorph,
      ranges: findAdvancedMatchRanges(snippet, parsed.raw, matchMode, morph),
    });
  }

  hits.sort((a, b) => b.score - a.score || a.timestamp - b.timestamp);
  return {
    hits: hits.slice(0, maxHits),
    totalHits: hits.length,
  };
}

/**
 * Chunk a lecture's transcript into ~400–600 char passages with exact start timestamps
 * suitable for grounded RAG retrieval and citation links.
 */
export function chunkTranscriptForRag(
  transcript: TranscriptItem[] | undefined,
  maxChars = 520
): Array<{ timestamp: number; text: string }> {
  if (!Array.isArray(transcript) || transcript.length === 0) return [];
  const chunks: Array<{ timestamp: number; text: string }> = [];
  let bufText = '';
  let bufStart = Math.max(0, Math.floor(transcript[0].timestamp || 0));

  for (const cue of transcript) {
    const t = cue?.text?.replace(/\s+/g, ' ').trim();
    if (!t) continue;
    if (!bufText) {
      bufStart = Math.max(0, Math.floor(cue.timestamp || 0));
      bufText = t;
    } else if (bufText.length + t.length + 1 <= maxChars) {
      bufText = `${bufText} ${t}`;
    } else {
      chunks.push({ timestamp: bufStart, text: bufText });
      bufStart = Math.max(0, Math.floor(cue.timestamp || 0));
      bufText = t;
    }
  }
  if (bufText) {
    chunks.push({ timestamp: bufStart, text: bufText });
  }
  return chunks;
}

/**
 * Splits a long text (e.g. a book chapter or long refutation) into readable RAG passages.
 */
export function chunkPlainTextForRag(text: string, maxChars = 600): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const out: string[] = [];
  let cursor = 0;
  while (cursor < clean.length) {
    let end = Math.min(clean.length, cursor + maxChars);
    if (end < clean.length) {
      const sentenceStop = Math.max(
        clean.lastIndexOf('.', end),
        clean.lastIndexOf('،', end),
        clean.lastIndexOf('؛', end),
        clean.lastIndexOf('؟', end)
      );
      if (sentenceStop > cursor + maxChars * 0.5) {
        end = sentenceStop + 1;
      } else {
        const space = clean.lastIndexOf(' ', end);
        if (space > cursor + 80) end = space;
      }
    }
    out.push(clean.slice(cursor, end).trim());
    cursor = end;
  }
  return out.filter(Boolean);
}

/**
 * Computes a clean Arabic-aware sort timestamp in milliseconds from various Firestore/ISO formats.
 */
export function parseAnyTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'string') {
    const d = Date.parse(ts);
    return Number.isNaN(d) ? 0 : d;
  }
  if (typeof (ts as { toDate?: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().getTime();
  }
  const obj = ts as { seconds?: number; _seconds?: number };
  if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  if (typeof obj._seconds === 'number') return obj._seconds * 1000;
  return 0;
}
