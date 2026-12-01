export type SinCategory = 'غلاظ' | 'قلبية' | 'باطنة' | 'لسانية' | 'أخرى';

export interface SinTheme {
  category: SinCategory;
  severity: 'عالية الخطورة' | 'داء قلبي خفي' | 'آفة مجتمعية' | 'تحتاج يقظة';
  badgeClass: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  pastelClass: string;
  oppositeVirtue: string;
}

export function getSinTheme(title: string): SinTheme {
  const cleanTitle = title.trim();

  // الغلاظ / الكبائر الظاهرة
  if (
    cleanTitle.includes('شرك') ||
    cleanTitle.includes('زنا') ||
    cleanTitle.includes('قتل') ||
    cleanTitle.includes('ربا') ||
    cleanTitle.includes('سحر') ||
    cleanTitle.includes('خمر') ||
    cleanTitle.includes('عقوق') ||
    cleanTitle.includes('سرقة') ||
    cleanTitle.includes('ظلم') ||
    cleanTitle.includes('كفر') ||
    cleanTitle.includes('كبائر')
  ) {
    return {
      category: 'غلاظ',
      severity: 'عالية الخطورة',
      badgeClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25',
      accentBg: 'bg-rose-500/10',
      accentText: 'text-rose-600 dark:text-rose-400',
      accentBorder: 'border-rose-500/25',
      pastelClass: 'bento-pastel-peach',
      oppositeVirtue: 'التوبة النصوح والتعظيم',
    };
  }

  // أمراض القلوب الظاهرة / الانفعالية
  if (
    cleanTitle.includes('غضب') ||
    cleanTitle.includes('قساوة') ||
    cleanTitle.includes('هوى') ||
    cleanTitle.includes('شهوة') ||
    cleanTitle.includes('بخل') ||
    cleanTitle.includes('شح') ||
    cleanTitle.includes('جزع') ||
    cleanTitle.includes('طمع')
  ) {
    return {
      category: 'قلبية',
      severity: 'تحتاج يقظة',
      badgeClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25',
      accentBg: 'bg-amber-500/10',
      accentText: 'text-amber-600 dark:text-amber-400',
      accentBorder: 'border-amber-500/25',
      pastelClass: 'bento-pastel-amber',
      oppositeVirtue: 'الحلم والجود والرضا',
    };
  }

  // الأمراض الباطنة الخفية
  if (
    cleanTitle.includes('كبر') ||
    cleanTitle.includes('عجب') ||
    cleanTitle.includes('رياء') ||
    cleanTitle.includes('نفاق') ||
    cleanTitle.includes('حسد') ||
    cleanTitle.includes('حقد') ||
    cleanTitle.includes('غل') ||
    cleanTitle.includes('غرور') ||
    cleanTitle.includes('سمعة') ||
    cleanTitle.includes('غفلة') ||
    cleanTitle.includes('سوء الظن')
  ) {
    return {
      category: 'باطنة',
      severity: 'داء قلبي خفي',
      badgeClass: 'bg-violet-500/12 text-violet-600 dark:text-violet-400 border-violet-500/25',
      accentBg: 'bg-violet-500/10',
      accentText: 'text-violet-600 dark:text-violet-400',
      accentBorder: 'border-violet-500/25',
      pastelClass: 'bento-pastel-lavender',
      oppositeVirtue: 'الإخلاص والتواضع وسلامة الصدر',
    };
  }

  // آفات اللسان
  if (
    cleanTitle.includes('كذب') ||
    cleanTitle.includes('غيبة') ||
    cleanTitle.includes('نميمة') ||
    cleanTitle.includes('بهتان') ||
    cleanTitle.includes('زور') ||
    cleanTitle.includes('سب') ||
    cleanTitle.includes('لعن') ||
    cleanTitle.includes('فحش') ||
    cleanTitle.includes('سخرية') ||
    cleanTitle.includes('استهزاء') ||
    cleanTitle.includes('لسان')
  ) {
    return {
      category: 'لسانية',
      severity: 'آفة مجتمعية',
      badgeClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25',
      accentBg: 'bg-sky-500/10',
      accentText: 'text-sky-600 dark:text-sky-400',
      accentBorder: 'border-sky-500/25',
      pastelClass: 'bento-pastel-sky',
      oppositeVirtue: 'الصمت وذكر الله والقول الحسن',
    };
  }

  return {
    category: 'أخرى',
    severity: 'تحتاج يقظة',
    badgeClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
    accentBg: 'bg-emerald-500/10',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    accentBorder: 'border-emerald-500/25',
    pastelClass: 'bento-pastel-mint',
    oppositeVirtue: 'التقوى والمراقبة',
  };
}

export const DEFAULT_CURE_STEPS: string[] = [
  'الاعتراف بالذنب واللجوء إلى الله بصدق ودعاء خالص بالمعافاة في جوف الليل',
  'مراقبة الخواطر الأولية قبل أن تتحول إلى عزيمة وفعل',
  'مخالفة النفس بفعل الطاعة المضادة لهذا الداء مباشرة (العلاج بالضد)',
  'قطع المثيرات والبيئة أو الصحبة التي تهيج هذه المهلكة في القلب',
  'الإكثار من الاستغفار، وقراءة القرآن بتدبر، والصدقة الخفية بنية التزكية',
];

export const DEFAULT_TEST_QUESTIONS: string[] = [
  'هل تشعر بتكرار الوقوع في هذا السلوك أو الخاطر مؤخراً رغم محاولة تركه؟',
  'هل يؤثر هذا الداء على خشوعك في الصلاة أو علاقتك بالناس من حولك؟',
  'هل تجد في نفسك تهاوناً أو تبريراً لهذا الفعل عند وقوعه؟',
];

export interface DailyPreventionItem {
  id: string;
  title: string;
  supplication: string;
  reference: string;
}

export const DAILY_HEART_PROTECTION: DailyPreventionItem[] = [
  {
    id: 'tazkiyah',
    title: 'دعاء تزكية النفس',
    supplication: 'اللَّهُمَّ آتِ نَفْسِي تَقْوَاهَا، وَزَكِّهَا أَنْتَ خَيْرُ مَنْ زَكَّاهَا، أَنْتَ وَلِيُّهَا وَمَوْلَاهَا.',
    reference: 'رواه مسلم',
  },
  {
    id: 'shirk_khafi',
    title: 'الاستعاذة من الرياء والشرك الخفي',
    supplication: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ أَنْ أُشْرِكَ بِكَ وَأَنَا أَعْلَمُ، وَأَسْتَغْفِرُكَ لِمَا لَا أَعْلَمُ.',
    reference: 'الأدب المفرد',
  },
  {
    id: 'salama_sadr',
    title: 'سؤال سلامة القلب واللسان',
    supplication: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ قَلْبًا سَلِيمًا، وَلِسَانًا صَادِقًا.',
    reference: 'الترمذي والنسائي',
  },
  {
    id: 'thabat',
    title: 'دعاء الثبات على الدين',
    supplication: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ.',
    reference: 'رواه الترمذي',
  },
];

export interface ScholarQuote {
  quote: string;
  author: string;
  source: string;
}

export const TAZKIYAH_QUOTES: ScholarQuote[] = [
  {
    quote: 'في القلب شعث لا يلمه إلا الإقبال على الله، وفيه وحشة لا يزيلها إلا الأنس به في خلوته.',
    author: 'الإمام ابن القيم',
    source: 'مدارج السالكين',
  },
  {
    quote: 'القلب السليم هو الذي سلم من أن يكون لغير الله فيه شرك بوجه ما، وسلم من غش المسلمين وحسدهم.',
    author: 'الإمام ابن القيم',
    source: 'إغاثة اللهفان',
  },
  {
    quote: 'ما ضرب عبد بعقوبة أعظم من قسوة القلب والبعد عن الله.',
    author: 'الإمام ابن القيم',
    source: 'الفوائد',
  },
  {
    quote: 'تأمل أحوال قلبك كل يوم؛ فموضع نظر الله من العبد قلبه لا صورته.',
    author: 'الإمام ابن رجب الحنبلي',
    source: 'جامع العلوم والحكم',
  },
];

export interface HeartCheckQuestion {
  id: string;
  category: SinCategory;
  question: string;
  hint: string;
  targetKeywords: string[];
}

export const HEART_HEALTH_QUESTIONS: HeartCheckQuestion[] = [
  {
    id: 'q1',
    category: 'باطنة',
    question: 'هل تجد في قلبك حرصاً على مدح الناس لعملك الصالح أو ضيقاً إن لم يشكروك؟',
    hint: 'يقيس سلامة الإخلاص من الرياء وحب السمعة',
    targetKeywords: ['رياء', 'سمعة', 'نفاق'],
  },
  {
    id: 'q2',
    category: 'باطنة',
    question: 'هل تشعر بانقباض خفي إذا أُثني على غيرك أو نال نعمة في دين أو دنيا؟',
    hint: 'يقيس سلامة الصدر من الحسد والغل',
    targetKeywords: ['حسد', 'حقد', 'غل'],
  },
  {
    id: 'q3',
    category: 'باطنة',
    question: 'هل يصعب عليك قبول النصيحة أو الاعتراف بالخطأ أمام من هم دونك سناً أو قدراً؟',
    hint: 'يقيس التواضع ومجاهدة الكبر والعجب',
    targetKeywords: ['كبر', 'عجب', 'غرور'],
  },
  {
    id: 'q4',
    category: 'لسانية',
    question: 'كم مرة ينزلق لسانك في ذكر عيوب الآخرين أو الخوض في سيرتهم في المجالس؟',
    hint: 'يقيس حفظ اللسان من الغيبة والنميمة',
    targetKeywords: ['غيبة', 'نميمة', 'كذب', 'سخرية'],
  },
  {
    id: 'q5',
    category: 'قلبية',
    question: 'عند الغضب أو الاستفزاز، هل تفقد السيطرة على ألفاظك أو تتخذ قرارات تندم عليها؟',
    hint: 'يقيس كظم الغيظ والحلم',
    targetKeywords: ['غضب', 'قساوة'],
  },
  {
    id: 'q6',
    category: 'قلبية',
    question: 'هل يمر عليك أيام دون ورد قرآني أو ذكر خاشع تشعر فيه بحلاوة الإيمان؟',
    hint: 'يقيس يقظة القلب من الغفلة وقسوة القلب',
    targetKeywords: ['غفلة', 'قساوة', 'هوى'],
  },
  {
    id: 'q7',
    category: 'غلاظ',
    question: 'هل تتهاون في إطلاق البصر أو السمع فيما لا يرضي الله عند الخلوة بالهاتف؟',
    hint: 'يقيس مراقبة الله في الخلوات والتورع عن المحرمات',
    targetKeywords: ['شهوة', 'زنا', 'ظلم', 'هوى'],
  },
  {
    id: 'q8',
    category: 'أخرى',
    question: 'هل تغلب عليك التمني وطول الأمل دون خطوات عملية للاستعداد للقاء الله؟',
    hint: 'يقيس المبادرة والتوبة النصوح',
    targetKeywords: ['طمع', 'بخل', 'غفلة'],
  },
];

export interface AntidotePair {
  id: string;
  disease: string;
  antidote: string;
  category: SinCategory;
  pastelClass: string;
  prescription: string;
  evidence: string;
  practicalStep: string;
}

export const PROPHETIC_ANTIDOTES: AntidotePair[] = [
  {
    id: 'kibr-tawadu',
    disease: 'الكبر والعجب',
    antidote: 'التواضع وخدمة الخلق',
    category: 'باطنة',
    pastelClass: 'bento-pastel-lavender',
    prescription: 'تذكر أصل الخلقة والفقر التام إلى الله في كل نفس، ومجالسة المساكين والبدء بالسلام.',
    evidence: '«لا يدخل الجنة من كان في قلبه مثقال ذرة من كبر» — رواه مسلم',
    practicalStep: 'بادر اليوم بالسلام على من تلقاه، واعتذر عن خطأ بصدق دون تبرير.',
  },
  {
    id: 'hasad-dua',
    disease: 'الحسد والغل',
    antidote: 'التبريك والدعاء بظهر الغيب',
    category: 'باطنة',
    pastelClass: 'bento-pastel-mint',
    prescription: 'الرضا بقسمة الله، والدعاء للمنعم عليه بالبركة؛ فإن الملائكة تؤمّن وتقول: ولك بمثل.',
    evidence: '«لا تحاسدوا ولا تباغضوا وكونوا عباد الله إخواناً» — متفق عليه',
    practicalStep: 'كلما رأيت نعمة على أحد، قل: اللهم بارك له وزده وارزقني من فضلك.',
  },
  {
    id: 'riya-sirr',
    disease: 'الرياء وحب المدح',
    antidote: 'خبيئة العمل الصالح',
    category: 'باطنة',
    pastelClass: 'bento-pastel-amber',
    prescription: 'إخفاء طاعات لا يعلم بها إلا الله: ركعتان في جوف الليل، صدقة سر، أو بكاء في خلوة.',
    evidence: '«إن الله يحب العبد التقي الغني الخفي» — رواه مسلم',
    practicalStep: 'اختر طاعة اليوم وأقسم ألا يطلع عليها مخلوق أبداً.',
  },
  {
    id: 'ghadab-hilm',
    disease: 'الغضب والاندفاع',
    antidote: 'التعوذ وتغيير الحال',
    category: 'قلبية',
    pastelClass: 'bento-pastel-peach',
    prescription: 'الاستعاذة بالله من الشيطان، السكوت، الجلوس أو الاضطجاع، والوضوء بالماء البارد.',
    evidence: '«ليس الشديد بالصرعة، إنما الشديد الذي يملك نفسه عند الغضب» — متفق عليه',
    practicalStep: 'أجّل أي رد فعل أو رسالة وقت الانفعال ٣٠ دقيقة على الأقل.',
  },
  {
    id: 'ghibah-samt',
    disease: 'الغيبة والنميمة',
    antidote: 'الذكر والذب عن الأعراض',
    category: 'لسانية',
    pastelClass: 'bento-pastel-sky',
    prescription: 'تحويل المجلس من الحديث في الناس إلى الذكر أو شأن نافع، والدعاء لمن أُسيء إليه.',
    evidence: '«من رد عن عرض أخيه رد الله عن وجهه النار يوم القيامة» — رواه الترمذي',
    practicalStep: 'إذ اُغتيب أحد أمامك، غيّر مسار الحديث فوراً بأدب ولطف.',
  },
  {
    id: 'ghaflah-dhikr',
    disease: 'الغفلة وقسوة القلب',
    antidote: 'تدبر القرآن وذكر الموت',
    category: 'قلبية',
    pastelClass: 'bento-pastel-mint',
    prescription: 'ملازمة الأذكار، زيارة القبور للعبرة، ومجالسة الصالحين الذين يذكرون بالله.',
    evidence: '«ألا بذكر الله تطمئن القلوب» — سورة الرعد',
    practicalStep: 'اقرأ صفحة قرآن بتدبر وتفكر كأنها رسالة موجهة لك وحدك.',
  },
];
