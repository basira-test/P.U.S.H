import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { buildArabicSearchVariants, normalizeArabic, scoreArabicMatch } from "@/lib/arabic";
import { sanitizeFilterTerm } from "@/lib/security";
import { MATERIAL_TYPE_LABELS, type MaterialType } from "@/lib/types";

const CF_AI_MODEL = process.env.CF_AI_MODEL || "@cf/qwen/qwen3-30b-a3b-fp8";
const GROQ_MODEL = process.env.GROQ_MODEL || "qwen/qwen3.8-27b";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

// كاش خفيف لردود الأسئلة المتكررة لتوفير حصة Cloudflare Workers AI المجانية
const REPLY_CACHE = new Map<string, { replyText: string; results: BotSearchResult[]; expiresAt: number }>();
const REPLY_CACHE_TTL_MS = 10 * 60 * 1000;
const REPLY_CACHE_MAX = 80;

type BotIntent = "greeting" | "doctor" | "question" | "material";

interface ParsedQuery {
  intent: BotIntent;
  keywords: string[];
  courseCode: string | null;
  type: MaterialType | null;
  universityHint: string | null;
}

export interface BotSearchResult {
  id: string;
  title_ar: string;
  type: MaterialType;
  academic_year: string | null;
  course_name: string;
  course_code: string | null;
  university_name: string;
  courseUrl: string | null;
  materialUrl: string;
  directDownloadUrl: string;
}

const STOP_PHRASES = [
  "السلام عليكم",
  "وعليكم السلام",
  "يعطيك العافيه",
  "يعطيكم العافيه",
  "لو سمحت",
  "لو سمحتو",
  "من فضلك",
  "يا ريت",
  "ياريت",
  "في عندك",
  "عندك",
  "عندكم",
  "ابعتلي",
  "ابعت لي",
  "ابعت",
  "اعطيني",
  "اعطني",
  "ممكن",
  "بدي",
  "أريد",
  "اريد",
  "احتاج",
  "محتاج",
  "ابحث عن",
  "دورلي على",
  "دور لي على",
  "مساق",
  "ماده",
  "مادة",
  "مواد",
  "ملف",
  "ملفات",
  "دكتور",
  "دكتوره",
  "الدكتور",
  "الدكتوره",
  "ايميل",
  "بريد",
  "مكتب",
  "بيدرس",
  "يدرس",
  "يدرسها",
  "بيدرسها",
  "امتحان",
  "امتحانات",
  "فاينل",
  "ميد",
  "فيرست",
  "سكند",
  "سنوات",
  "ملخص",
  "ملخصات",
  "تلخيص",
  "فيديو",
  "فيديوهات",
  "شرح",
  "جامعة",
  "جامعه",
  "بجامعه",
  "في",
  "من",
  "عن",
  "على",
];

const UNIVERSITY_ALIASES: Array<{ pattern: RegExp; hint: string }> = [
  { pattern: /بوليتكنك|ppu|بولتكنيك/i, hint: "بوليتكنك" },
  { pattern: /الخليل|خليل|hebron/i, hint: "الخليل" },
  { pattern: /النجاح|نجاح|najah/i, hint: "النجاح" },
  { pattern: /بيرزيت|birzeit|bzu/i, hint: "بيرزيت" },
  { pattern: /العربيه الامريكيه|العربية الامريكية|الامريكيه|aaup/i, hint: "العربية" },
  { pattern: /القدس المفتوحه|المفتوحه|qou/i, hint: "المفتوحة" },
  { pattern: /ابو ديس|القدس|aqu/i, hint: "القدس" },
  { pattern: /الازهر|ازهر/i, hint: "الأزهر" },
  { pattern: /الاقصى|الاقصي|اقصى/i, hint: "الأقصى" },
  { pattern: /خضوري|ptuk/i, hint: "خضوري" },
  { pattern: /بيت لحم|bethlehem/i, hint: "بيت لحم" },
];

/**
 * محلل محلي ذكي للهجة الفلسطينية والعربية (0 Neuron — بدون استدعاء AI).
 */
function parseLocally(rawMessage: string): ParsedQuery {
  const trimmed = rawMessage.trim();
  const norm = normalizeArabic(trimmed);
  const words = norm.split(/\s+/).filter(Boolean);

  if (
    /^(مرحب|سلام|السلام عليكم|اهلا|هلا|هاي|مساء|صباح|يعطيك|مساعده|help|hi|hello|start|\/start)/i.test(norm) &&
    words.length <= 4
  ) {
    return { intent: "greeting", keywords: [], courseCode: null, type: null, universityHint: null };
  }

  const courseCode =
    trimmed.match(/\b(\d{4,9}|[A-Za-z]{2,5}\s?-?\d{3,4})\b/)?.[1]?.replace(/\s+/g, "") ?? null;

  const isDoctor = /(دكتور|دكتوره|ايميل|بريد|مكتب|يدرس|بيدرس|محاضر|(^|\s)د\.)/.test(norm);
  const isQuestion =
    !courseCode &&
    !isDoctor &&
    /^(اشرح|شرحلي|اشرحلي|شو الفرق|ما الفرق|ما هو|ما هي|عرف|عرفلي|وضح|وضحلي|كيف احسب|كيف بقدر|ليش|لماذا|علل)/.test(
      norm
    );

  const type: MaterialType | null = /امتحان|فاينل|ميد|فيرست|سكند|سنوات|(^|\s)مد(\s|$)/.test(norm)
    ? "exam"
    : /ملخص|تلخيص/.test(norm)
      ? "summary"
      : /فيديو|فيديوهات/.test(norm)
        ? "video"
        : /كتاب|كتب|سلايد|سلايدات|مرجع|مراجع/.test(norm)
          ? "file"
          : null;

  let universityHint: string | null = null;
  for (const u of UNIVERSITY_ALIASES) {
    if (u.pattern.test(norm)) {
      universityHint = u.hint;
      break;
    }
  }

  // إزالة كلمات الزيادة واللهجة لاستخراج اسم المساق أو الدكتور الصافي
  let cleaned = norm;
  if (courseCode) {
    cleaned = cleaned.replace(normalizeArabic(courseCode), " ");
  }
  for (const u of UNIVERSITY_ALIASES) {
    cleaned = cleaned.replace(u.pattern, " ");
  }
  for (const phrase of STOP_PHRASES) {
    const pNorm = normalizeArabic(phrase);
    if (!pNorm) continue;
    cleaned = cleaned.replace(new RegExp(`(^|\\s)${pNorm}(?=\\s|$)`, "g"), " ");
  }
  cleaned = cleaned.replace(/[؟?!.,،:؛"'()[\]{}]/g, " ").replace(/\s+/g, " ").trim();

  const keywords: string[] = [];
  if (cleaned.length >= 2) {
    keywords.push(cleaned);
    // إضافة الكلمات الفردية المهمة كخيار احتياطي
    const parts = cleaned.split(" ").filter((w) => w.length >= 3);
    if (parts.length > 1) {
      keywords.push(...parts.slice(0, 3));
    }
  }

  return {
    intent: isDoctor ? "doctor" : isQuestion ? "question" : "material",
    keywords: Array.from(new Set(keywords)).slice(0, 5),
    courseCode,
    type,
    universityHint,
  };
}

/**
 * استدعاء AI مجاني متدرج:
 * 1) Cloudflare Workers AI (@cf/qwen/qwen3-30b-a3b-fp8) — 10,000 Neuron/يوم مجانًا
 * 2) Groq Free Tier (اختياري عبر GROQ_API_KEY)
 * 3) Gemini API (اختياري عبر GEMINI_API_KEY)
 */
async function callFreeAI(systemPrompt: string, userPrompt: string, maxTokens = 260): Promise<string | null> {
  // 1) Cloudflare Workers AI Binding
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx?.env as { AI?: { run: (model: string, input: Record<string, unknown>) => Promise<unknown> } } | undefined;
    if (env?.AI && typeof env.AI.run === "function") {
      const out = (await env.AI.run(CF_AI_MODEL, {
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: maxTokens,
        temperature: 0.2,
      })) as { response?: string; choices?: Array<{ message?: { content?: string } }> };

      const text = out?.response ?? out?.choices?.[0]?.message?.content ?? "";
      // إزالة وسوم <think> إن ظهرت في نماذج Qwen3
      const cleaned = String(text).replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
      if (cleaned) return cleaned;
    }
  } catch {
    // في بيئة التطوير المحلي أو عند عدم ربط AI binding ننتقل للخيار التالي
  }

  // 2) Groq Free Tier (احتياطي مجاني)
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: GROQ_MODEL,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          max_tokens: maxTokens,
          temperature: 0.2,
        }),
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const text = String(data?.choices?.[0]?.message?.content ?? "")
          .replace(/<think>[\s\S]*?<\/think>/gi, "")
          .trim();
        if (text) return text;
      }
    } catch {
      // تجاهل والانتقال للخيار التالي
    }
  }

  // 3) Gemini API (احتياطي اختياري إن كان مضبوطًا)
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: maxTokens },
          }),
          cache: "no-store",
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text = String(data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "").trim();
        if (text) return text;
      }
    } catch {
      // تجاهل
    }
  }

  return null;
}

/**
 * يستعمل AI مجاني فقط عند فشل البحث المحلي (لتصحيح الأخطاء الإملائية وترجمة الاختصارات مثل "ثيرمو" -> "ديناميكا حرارية").
 */
async function expandQueryWithAI(userMessage: string): Promise<{
  keywords: string[];
  intent?: BotIntent;
  type?: MaterialType | null;
} | null> {
  const systemPrompt =
    "أنت مساعد بحث أكاديمي لمنصة PUSH للجامعات الفلسطينية. أرجع JSON فقط بدون أي شرح أو markdown.";
  const userPrompt = `حلل رسالة الطالب التالية وأعد كائن JSON فقط بالحقول:
- "keywords": مصفوفة من 1 إلى 4 مسميات عربية وإنجليزية دقيقة للمساق أو الدكتور (حوّل الاختصارات مثل ثيرمو -> ديناميكا حرارية، كالك -> تفاضل وتكامل، داتا ستركشر -> تراكيب بيانات).
- "intent": "doctor" أو "material" أو "question".
- "type": "exam" أو "summary" أو "file" أو "video" أو null.

رسالة الطالب: ${JSON.stringify(userMessage)}`;

  const raw = await callFreeAI(systemPrompt, userPrompt, 160);
  if (!raw) return null;

  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]);
    const keywords = (Array.isArray(parsed.keywords) ? parsed.keywords : [])
      .filter((k: unknown): k is string => typeof k === "string")
      .map((k: string) => sanitizeFilterTerm(k, 60))
      .filter((k: string) => k.length >= 2)
      .slice(0, 4);
    const intent: BotIntent | undefined = ["doctor", "material", "question"].includes(parsed.intent)
      ? parsed.intent
      : undefined;
    const type: MaterialType | null = ["exam", "summary", "file", "video"].includes(parsed.type)
      ? parsed.type
      : null;
    return { keywords, intent, type };
  } catch {
    return null;
  }
}

async function searchDoctorsInDb(
  keywords: string[],
  universityHint: string | null
): Promise<Array<{ full_name: string; email: string; office_location: string | null; university_name: string; courses: string[] }>> {
  const queryTerm = keywords[0] ?? "";
  if (!queryTerm) return [];

  const { data } = await supabaseAdmin
    .from("doctors")
    .select("id, full_name, email, office_location, courses, universities:university_id(name_ar)")
    .limit(500);

  const scored: Array<{
    doc: { full_name: string; email: string; office_location: string | null; university_name: string; courses: string[] };
    score: number;
  }> = [];

  for (const row of (data ?? []) as Array<Record<string, unknown>>) {
    const uni = (row.universities as { name_ar?: string } | null)?.name_ar ?? "";
    if (universityHint && scoreArabicMatch(uni, universityHint) === 0) continue;

    const fullName = String(row.full_name ?? "");
    const courses = Array.isArray(row.courses) ? (row.courses as string[]) : [];

    let best = 0;
    for (const k of keywords) {
      best = Math.max(best, scoreArabicMatch(fullName, k));
      for (const c of courses) {
        best = Math.max(best, scoreArabicMatch(c, k) * 0.9);
      }
    }

    if (best > 0) {
      scored.push({
        doc: {
          full_name: fullName,
          email: String(row.email ?? ""),
          office_location: (row.office_location as string | null) ?? null,
          university_name: uni,
          courses,
        },
        score: best,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 5).map((s) => s.doc);
}

async function searchMaterialsInDb(
  parsed: ParsedQuery,
  cleanBase: string
): Promise<BotSearchResult[]> {
  const allVariants = Array.from(
    new Set([
      ...(parsed.courseCode ? [parsed.courseCode] : []),
      ...parsed.keywords.flatMap((k) => buildArabicSearchVariants(k)),
    ])
  )
    .filter((v) => v.length >= 2)
    .slice(0, 12);

  if (allVariants.length === 0) return [];

  // 1) البحث في المساقات أولًا
  const courseOr = allVariants
    .flatMap((v) => [`name_ar.ilike.%${v}%`, `code.ilike.%${v}%`])
    .join(",");
  const { data: courses } = await supabaseAdmin
    .from("courses")
    .select("id, universities:university_id(name_ar)")
    .or(courseOr)
    .limit(40);

  const matchedCourseIds = ((courses ?? []) as Array<Record<string, unknown>>)
    .filter((c) => {
      if (!parsed.universityHint) return true;
      const uniName = (c.universities as { name_ar?: string } | null)?.name_ar ?? "";
      return scoreArabicMatch(uniName, parsed.universityHint) > 0;
    })
    .map((c) => String(c.id));

  // 2) البحث في جدول المواد
  let query = supabaseAdmin
    .from("materials")
    .select(
      `id, title_ar, description_ar, type, academic_year,
       courses:course_id!inner ( id, university_id, name_ar, code, universities:university_id ( name_ar ) )`
    )
    .order("downloads_count", { ascending: false })
    .limit(18);

  if (parsed.type) {
    query = query.eq("type", parsed.type);
  }

  const clauses = allVariants.flatMap((v) => [
    `title_ar.ilike.%${v}%`,
    `search_text.ilike.%${v}%`,
  ]);
  if (matchedCourseIds.length > 0) {
    clauses.push(`course_id.in.(${matchedCourseIds.join(",")})`);
  }
  query = query.or(clauses.join(","));

  const { data: rows } = await query;
  const queryRef = parsed.keywords[0] || parsed.courseCode || "";

  const mapped = ((rows ?? []) as Array<Record<string, unknown>>)
    .map((r) => {
      const course = r.courses as {
        id?: string;
        university_id?: string;
        name_ar?: string;
        code?: string | null;
        universities?: { name_ar?: string } | null;
      } | null;
      const uniName = course?.universities?.name_ar ?? "";
      const courseUrl =
        course?.id && course?.university_id
          ? `${cleanBase}/universities/${course.university_id}/${course.id}`
          : null;
      return {
        item: {
          id: String(r.id),
          title_ar: String(r.title_ar ?? ""),
          type: (r.type as MaterialType) ?? "file",
          academic_year: (r.academic_year as string | null) ?? null,
          course_name: course?.name_ar ?? "",
          course_code: course?.code ?? null,
          university_name: uniName,
          courseUrl,
          materialUrl: `${cleanBase}/material/${r.id}`,
          directDownloadUrl: `${cleanBase}/api/dl/${r.id}`,
        },
        uniMatch: !parsed.universityHint || scoreArabicMatch(uniName, parsed.universityHint) > 0,
        score: Math.max(
          scoreArabicMatch(String(r.title_ar ?? ""), queryRef),
          scoreArabicMatch(course?.name_ar ?? "", queryRef) * 0.9,
          scoreArabicMatch(course?.code ?? "", parsed.courseCode || queryRef)
        ),
      };
    })
    .filter((x) => x.uniMatch);

  mapped.sort((a, b) => b.score - a.score);
  return mapped.slice(0, 5).map((x) => x.item);
}

function formatDoctorsReply(
  docs: Array<{ full_name: string; email: string; office_location: string | null; university_name: string; courses: string[] }>,
  cleanBase: string
): string {
  const lines = [`وجدتُ لك *${docs.length}* نتائج في دليل الدكاترة على *PUSH*:\n`];
  docs.forEach((d, idx) => {
    lines.push(
      `*${idx + 1}. ${d.full_name}*\n` +
        (d.university_name ? `🏛️ ${d.university_name}\n` : "") +
        (d.email ? `✉️ ${d.email}\n` : "") +
        (d.office_location ? `🚪 المكتب: ${d.office_location}\n` : "") +
        (d.courses.length > 0 ? `📘 المساقات: ${d.courses.slice(0, 4).join("، ")}\n` : "")
    );
  });
  lines.push(`🔎 دليل الدكاترة الكامل: ${cleanBase}/doctors`);
  return lines.join("\n");
}

function formatMaterialsReply(results: BotSearchResult[], cleanBase: string): string {
  const lines: string[] = [];

  // إضافة رابط المساق (أو أبرز مساقين) في رأس القائمة
  const seenCourseUrls = new Set<string>();
  const topCourses: Array<{ label: string; url: string }> = [];
  for (const item of results) {
    if (!item.courseUrl || seenCourseUrls.has(item.courseUrl)) continue;
    seenCourseUrls.add(item.courseUrl);
    const codePart = item.course_code ? ` (${item.course_code})` : "";
    const uniPart = item.university_name ? ` — ${item.university_name}` : "";
    topCourses.push({
      label: `${item.course_name}${codePart}${uniPart}`,
      url: item.courseUrl,
    });
    if (topCourses.length >= 2) break;
  }

  if (topCourses.length === 1) {
    lines.push(`📘 *رابط المساق:* ${topCourses[0].label}\n🔗 ${topCourses[0].url}\n`);
  } else if (topCourses.length > 1) {
    lines.push(
      `📘 *روابط المساقات المطابقة:*\n` +
        topCourses.map((c) => `• ${c.label}\n🔗 ${c.url}`).join("\n") +
        "\n"
    );
  }

  lines.push(`وجدتُ لك *${results.length}* مواد مطابقة في مكتبة *PUSH* 📚:\n`);
  results.forEach((item, index) => {
    const typeLabel = MATERIAL_TYPE_LABELS[item.type] || "ملف";
    const codePart = item.course_code ? ` (${item.course_code})` : "";
    const yearPart = item.academic_year ? ` · ${item.academic_year}` : "";
    lines.push(
      `*${index + 1}. ${item.title_ar}*\n` +
        `📘 ${item.course_name}${codePart} — ${typeLabel}${yearPart}\n` +
        (item.university_name ? `🏛️ ${item.university_name}\n` : "") +
        `🔗 ${item.materialUrl}\n`
    );
  });
  lines.push(`🌐 تصفح المزيد: ${cleanBase}/browse`);
  return lines.join("\n");
}

/**
 * المحرك الهجين لبوت واتساب PUSH:
 * 1) بحث محلي ذكي (0 Neuron) للمواد والمساقات والدكاترة
 * 2) تدخّل Cloudflare Workers AI المجاني عند الحاجة (مرادفات، تصحيح إملائي، أو أسئلة دراسية)
 */
export async function searchMaterialsForWhatsAppBot(
  userMessage: string,
  baseUrl: string
): Promise<{ replyText: string; results: BotSearchResult[] }> {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const safeMessage = sanitizeFilterTerm(userMessage, 280);
  const cacheKey = normalizeArabic(safeMessage);

  // فحص الكاش أولًا
  const cached = REPLY_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { replyText: cached.replyText, results: cached.results };
  }

  const saveCache = (out: { replyText: string; results: BotSearchResult[] }) => {
    if (REPLY_CACHE.size >= REPLY_CACHE_MAX) {
      const firstKey = REPLY_CACHE.keys().next().value;
      if (firstKey !== undefined) REPLY_CACHE.delete(firstKey);
    }
    REPLY_CACHE.set(cacheKey, { ...out, expiresAt: Date.now() + REPLY_CACHE_TTL_MS });
    return out;
  };

  const parsed = parseLocally(safeMessage || "مرحبا");

  // 1) الترحيب (0 Neuron)
  if (parsed.intent === "greeting") {
    return {
      results: [],
      replyText:
        "أهلاً بك في مساعد منصة *PUSH* للجامعات الفلسطينية! 📚✨\n\n" +
        "اكتب لي مباشرة شو بتحتاج:\n" +
        "• *مواد وملفات:* مثال `امتحانات دوائر 4106` أو `ملخص فيزياء 1 بوليتكنك`\n" +
        "• *دليل الدكاترة:* مثال `إيميل دكتور أحمد` أو `مين بيدرس تفاضل 1`\n" +
        "• *سؤال دراسي سريع:* مثال `اشرحلي القانون الأول للديناميكا الحرارية باختصار`\n\n" +
        `🌐 الموقع: ${cleanBase}`,
    };
  }

  // 2) البحث المحلي المباشر (0 Neuron)
  if (parsed.intent === "doctor") {
    const docs = await searchDoctorsInDb(parsed.keywords, parsed.universityHint);
    if (docs.length > 0) {
      return saveCache({ results: [], replyText: formatDoctorsReply(docs, cleanBase) });
    }
  } else if (parsed.intent === "material") {
    const results = await searchMaterialsInDb(parsed, cleanBase);
    if (results.length > 0) {
      return saveCache({ results, replyText: formatMaterialsReply(results, cleanBase) });
    }
  }

  // 3) سؤال دراسي مباشر -> Cloudflare Workers AI المجاني
  if (parsed.intent === "question") {
    const aiAnswer = await callFreeAI(
      "أنت مساعد دراسي ذكي لمنصة PUSH للجامعات الفلسطينية. أجب بالعربية بوضوح واختصار مناسب لرسالة واتساب (بحد أقصى 6-8 أسطر) بدون حشو.",
      safeMessage,
      260
    );
    if (aiAnswer) {
      return saveCache({
        results: [],
        replyText: `${aiAnswer}\n\n📚 تصفح ملخصات وامتحانات المادة على PUSH:\n${cleanBase}/browse`,
      });
    }
  }

  // 4) البحث المحلي لم يجد نتائج -> نستعين بالـ AI المجاني لتصحيح الإملاء/ترجمة الاختصارات (مثل ثيرمو -> ديناميكا حرارية)
  const expanded = await expandQueryWithAI(safeMessage);
  if (expanded) {
    if (expanded.intent === "question") {
      const aiAnswer = await callFreeAI(
        "أنت مساعد دراسي ذكي لمنصة PUSH للجامعات الفلسطينية. أجب بالعربية بوضوح واختصار مناسب لرسالة واتساب (بحد أقصى 6-8 أسطر).",
        safeMessage,
        260
      );
      if (aiAnswer) {
        return saveCache({
          results: [],
          replyText: `${aiAnswer}\n\n🌐 مكتبة PUSH: ${cleanBase}/browse`,
        });
      }
    }

    if (expanded.intent === "doctor" && expanded.keywords.length > 0) {
      const docs = await searchDoctorsInDb(expanded.keywords, parsed.universityHint);
      if (docs.length > 0) {
        return saveCache({ results: [], replyText: formatDoctorsReply(docs, cleanBase) });
      }
    }

    if (expanded.keywords.length > 0) {
      const retryResults = await searchMaterialsInDb(
        {
          ...parsed,
          keywords: expanded.keywords,
          type: expanded.type ?? parsed.type,
        },
        cleanBase
      );
      if (retryResults.length > 0) {
        return saveCache({
          results: retryResults,
          replyText: formatMaterialsReply(retryResults, cleanBase),
        });
      }
    }
  }

  return {
    results: [],
    replyText:
      `لم أجد نتائج مطابقة لـ «*${safeMessage.replace(/[*_~`]/g, "")}*» حاليًا. 🔍\n\n` +
      "جرّب كتابة *اسم المساق* أو *رقمه* أو *اسم الدكتور* بشكل أوضح، أو تصفح المكتبة مباشرة:\n" +
      `${cleanBase}/browse`,
  };
}