/**
 * أدوات تطبيع النص العربي لتحسين دقة البحث ومطابقة العناوين والمساقات.
 * - إزالة التشكيل والمد (التطويل)
 * - توحيد الهمزات (أ، إ، آ، ٱ -> ا)
 * - توحيد الألف المقصورة (ى -> ي) والتاء المربوطة (ة -> ه)
 * - توحيد الهمزة على واو/ياء (ؤ -> و، ئ -> ي)
 */
export function normalizeArabic(input: string): string {
  if (!input) return "";
  return input
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىی]/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * ينشئ قائمة صيغ محتملة للكلمة العربية للبحث في PostgreSQL عبر ilike
 * عندما لا يكون عمود search_text المطبّع متاحًا بعد.
 */
export function buildArabicSearchVariants(rawQuery: string): string[] {
  const clean = rawQuery.replace(/[,()%*\\"]/g, " ").replace(/\s+/g, " ").trim();
  if (!clean) return [];

  const normalized = normalizeArabic(clean);
  const withTaMarbuta = normalized.replace(/ه(\b|$)/g, "ة$1");
  const withAlefMaksora = normalized.replace(/ي(\b|$)/g, "ى$1");
  const withHamzaAbove = normalized.replace(/(^|\s)ا/g, "$1أ");
  const withHamzaBelow = normalized.replace(/(^|\s)ا/g, "$1إ");

  return Array.from(
    new Set([clean, normalized, withTaMarbuta, withAlefMaksora, withHamzaAbove, withHamzaBelow].filter(Boolean))
  );
}

/**
 * يتحقق مما إذا كان النص الهدف يحتوي على نص البحث بعد التطبيع العربي.
 */
export function matchesArabicSearch(target: string | null | undefined, query: string): boolean {
  if (!target) return false;
  const normTarget = normalizeArabic(target);
  const normQuery = normalizeArabic(query);
  if (!normQuery) return true;
  return normTarget.includes(normQuery);
}

/**
 * يحسب درجة تطابق النص مع عبارة البحث حسب الأحرف بالترتيب (مع التطبيع العربي):
 * 1) تطابق تام (1000)
 * 2) يبدأ بعبارة البحث (800)
 * 3) بداية إحدى الكلمات داخل النص (600)
 * 4) تطابق متّصل في أي موضع بالترتيب (400)
 * 5) تطابق تسلسلي للأحرف بالترتيب داخل النص (200)
 * يرجع 0 عند عدم وجود تطابق.
 */
export function scoreArabicMatch(target: string | null | undefined, query: string): number {
  if (!target) return 0;
  const normQuery = normalizeArabic(query);
  if (!normQuery) return 1;
  const normTarget = normalizeArabic(target);
  if (!normTarget) return 0;

  if (normTarget === normQuery) return 1000;

  if (normTarget.startsWith(normQuery)) {
    return 800 - Math.min(150, normTarget.length * 0.2);
  }

  const wordStartIdx = normTarget.indexOf(` ${normQuery}`);
  if (wordStartIdx !== -1) {
    return 600 - Math.min(150, wordStartIdx * 2);
  }

  const subIdx = normTarget.indexOf(normQuery);
  if (subIdx !== -1) {
    return 400 - Math.min(150, subIdx * 2);
  }

  // مطابقة تسلسلية للأحرف بالترتيب (عند إدخال حرفين فأكثر بدون مسافات طويلة متباعدة)
  const compactQuery = normQuery.replace(/\s+/g, "");
  if (compactQuery.length >= 2) {
    let qi = 0;
    let firstIdx = -1;
    let lastIdx = -1;
    for (let ti = 0; ti < normTarget.length && qi < compactQuery.length; ti++) {
      if (normTarget[ti] === compactQuery[qi]) {
        if (firstIdx === -1) firstIdx = ti;
        lastIdx = ti;
        qi++;
      }
    }
    if (qi === compactQuery.length) {
      const span = lastIdx - firstIdx + 1;
      const maxSpan = compactQuery.length * 3 + 4;
      if (span <= maxSpan) {
        return Math.max(50, 200 - Math.min(140, (span - compactQuery.length) * 6 + firstIdx));
      }
    }
  }

  return 0;
}

export interface HighlightSegment {
  text: string;
  match: boolean;
}

function normalizeChar(ch: string): string {
  const n = ch.normalize("NFKC").replace(/[\u064B-\u065F\u0670\u0640]/g, "");
  if (!n) return "";
  return n
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىی]/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .toLowerCase();
}

/**
 * يقسم النص إلى أجزاء لتمييز الأحرف المطابقة لعبارة البحث بأمان (بدون HTML خام).
 */
export function highlightArabicMatch(text: string, query: string): HighlightSegment[] {
  const normQuery = normalizeArabic(query);
  if (!text || !normQuery) return [{ text, match: false }];

  // نبني خريطة بين كل حرف في النص الأصلي وموقعه المطبّع
  const chars = Array.from(text);
  const normChars: string[] = [];
  const origIndices: number[] = [];

  for (let i = 0; i < chars.length; i++) {
    const nc = normalizeChar(chars[i]);
    if (!nc) continue;
    for (const c of Array.from(nc)) {
      if (c === " " && normChars[normChars.length - 1] === " ") continue;
      normChars.push(c);
      origIndices.push(i);
    }
  }

  const normStr = normChars.join("");
  const matchedOrig = new Set<number>();

  const subIdx = normStr.indexOf(normQuery);
  if (subIdx !== -1) {
    for (let k = subIdx; k < subIdx + normQuery.length; k++) {
      if (origIndices[k] !== undefined) matchedOrig.add(origIndices[k]);
    }
  } else {
    // مطابقة تسلسلية بالترتيب
    const compactQ = normQuery.replace(/\s+/g, "");
    let qi = 0;
    const picked: number[] = [];
    for (let k = 0; k < normChars.length && qi < compactQ.length; k++) {
      if (normChars[k] === compactQ[qi]) {
        picked.push(origIndices[k]);
        qi++;
      }
    }
    if (qi === compactQ.length) {
      picked.forEach((idx) => matchedOrig.add(idx));
    }
  }

  if (matchedOrig.size === 0) return [{ text, match: false }];

  const segments: HighlightSegment[] = [];
  for (let i = 0; i < chars.length; i++) {
    const isMatch = matchedOrig.has(i);
    const prev = segments[segments.length - 1];
    if (prev && prev.match === isMatch) {
      prev.text += chars[i];
    } else {
      segments.push({ text: chars[i], match: isMatch });
    }
  }
  return segments;
}
