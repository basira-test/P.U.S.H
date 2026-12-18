"use client";

import { supabase } from "@/lib/supabase/client";
import { isMockMode, isSupabaseLive } from "@/lib/data";
import { MOCK_COURSES, MOCK_DOCTORS, MOCK_MATERIALS, MOCK_UNIVERSITIES } from "@/lib/mockData";
import { buildArabicSearchVariants, normalizeArabic, scoreArabicMatch } from "@/lib/arabic";
import type { MaterialType } from "@/lib/types";

export interface LiveCourseSuggestion {
  id: string;
  university_id: string;
  name_ar: string;
  code: string | null;
  university_name: string;
}

export interface LiveMaterialSuggestion {
  id: string;
  title_ar: string;
  type: MaterialType;
  course_name: string;
  course_code: string | null;
  university_name: string;
}

export interface LiveDoctorSuggestion {
  id: string;
  full_name: string;
  university_id: string;
  university_name: string;
  courses: string[];
  matchedCourse?: string;
}

export interface LiveSearchBundle {
  courses: LiveCourseSuggestion[];
  materials: LiveMaterialSuggestion[];
  doctors: LiveDoctorSuggestion[];
}

const CLIENT_TTL_MS = 5 * 60 * 1000;
const MAX_MAT_CACHE = 60;

let coursesCache: { items: LiveCourseSuggestion[]; expiresAt: number } | null = null;
let coursesInFlight: Promise<LiveCourseSuggestion[]> | null = null;

let doctorsCache: { items: LiveDoctorSuggestion[]; expiresAt: number } | null = null;
let doctorsInFlight: Promise<LiveDoctorSuggestion[]> | null = null;

const materialsQueryCache = new Map<string, { items: LiveMaterialSuggestion[]; expiresAt: number }>();

/**
 * تحميل وتخزين قائمة المساقات مرة واحدة في ذاكرة المتصفح لجعل البحث الحي فوريًا (0ms)
 * بدون أي استدعاء لـ Cloudflare Workers.
 */
export async function getClientCourses(): Promise<LiveCourseSuggestion[]> {
  if (isMockMode()) {
    return MOCK_COURSES.map((c) => ({
      id: c.id,
      university_id: c.university_id,
      name_ar: c.name_ar,
      code: c.code,
      university_name: MOCK_UNIVERSITIES.find((u) => u.id === c.university_id)?.name_ar ?? "",
    }));
  }
  if (!isSupabaseLive()) return [];

  const now = Date.now();
  if (coursesCache && coursesCache.expiresAt > now) return coursesCache.items;
  if (coursesInFlight) return coursesInFlight;

  coursesInFlight = (async () => {
    try {
      const { data, error } = await supabase
        .from("courses")
        .select("id, university_id, name_ar, code, universities:university_id(name_ar)")
        .order("name_ar", { ascending: true });
      if (error) throw error;
      const items: LiveCourseSuggestion[] = (data ?? []).map((row: Record<string, unknown>) => {
        const uni = row.universities as { name_ar?: string } | null;
        return {
          id: String(row.id),
          university_id: String(row.university_id),
          name_ar: String(row.name_ar ?? ""),
          code: (row.code as string | null) ?? null,
          university_name: uni?.name_ar ?? "",
        };
      });
      coursesCache = { items, expiresAt: Date.now() + CLIENT_TTL_MS };
      return items;
    } catch {
      return coursesCache?.items ?? [];
    } finally {
      coursesInFlight = null;
    }
  })();

  return coursesInFlight;
}

/**
 * تحميل وتخزين قائمة الدكاترة مرة واحدة في ذاكرة المتصفح لجعل البحث الحي فوريًا (0ms)
 * بدون أي استدعاء لـ Cloudflare Workers.
 */
export async function getClientDoctors(): Promise<LiveDoctorSuggestion[]> {
  if (isMockMode()) {
    return MOCK_DOCTORS.map((d) => ({
      id: d.id,
      full_name: d.full_name,
      university_id: d.university_id,
      university_name:
        d.university_name ?? MOCK_UNIVERSITIES.find((u) => u.id === d.university_id)?.name_ar ?? "",
      courses: d.courses ?? [],
    }));
  }
  if (!isSupabaseLive()) return [];

  const now = Date.now();
  if (doctorsCache && doctorsCache.expiresAt > now) return doctorsCache.items;
  if (doctorsInFlight) return doctorsInFlight;

  doctorsInFlight = (async () => {
    try {
      const { data, error } = await supabase
        .from("doctors")
        .select("id, full_name, university_id, courses, universities:university_id(name_ar)")
        .order("full_name", { ascending: true });
      if (error) throw error;
      const items: LiveDoctorSuggestion[] = (data ?? []).map((row: Record<string, unknown>) => {
        const uni = row.universities as { name_ar?: string } | null;
        return {
          id: String(row.id),
          full_name: String(row.full_name ?? ""),
          university_id: String(row.university_id ?? ""),
          university_name: uni?.name_ar ?? "",
          courses: Array.isArray(row.courses) ? (row.courses as string[]) : [],
        };
      });
      doctorsCache = { items, expiresAt: Date.now() + CLIENT_TTL_MS };
      return items;
    } catch {
      return doctorsCache?.items ?? [];
    } finally {
      doctorsInFlight = null;
    }
  })();

  return doctorsInFlight;
}

export async function suggestCoursesLive(
  query: string,
  universityId?: string,
  limit = 6
): Promise<LiveCourseSuggestion[]> {
  const q = query.trim();
  if (!q) return [];
  const all = await getClientCourses();
  const scored: Array<{ item: LiveCourseSuggestion; score: number }> = [];

  for (const c of all) {
    if (universityId && c.university_id !== universityId) continue;
    const s = Math.max(scoreArabicMatch(c.name_ar, q), scoreArabicMatch(c.code, q));
    if (s > 0) scored.push({ item: c, score: s });
  }

  scored.sort((a, b) => b.score - a.score || a.item.name_ar.localeCompare(b.item.name_ar, "ar"));
  return scored.slice(0, limit).map((x) => x.item);
}

export async function suggestDoctorsLive(
  query: string,
  universityId?: string,
  limit = 6
): Promise<LiveDoctorSuggestion[]> {
  const q = query.trim();
  if (!q) return [];
  const all = await getClientDoctors();
  const scored: Array<{ item: LiveDoctorSuggestion; score: number }> = [];

  for (const d of all) {
    if (universityId && d.university_id !== universityId) continue;
    const nameScore = scoreArabicMatch(d.full_name, q);
    let bestCourseScore = 0;
    let matchedCourse: string | undefined;

    for (const c of d.courses) {
      const cs = scoreArabicMatch(c, q);
      if (cs > bestCourseScore) {
        bestCourseScore = cs;
        matchedCourse = c;
      }
    }

    // نمنح أولوية بسيطة لتطابق اسم الدكتور قبل تطابق اسم المساق
    const best = Math.max(nameScore, bestCourseScore * 0.9);
    if (best > 0) {
      scored.push({
        item: nameScore >= bestCourseScore ? d : { ...d, matchedCourse },
        score: best,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.full_name.localeCompare(b.item.full_name, "ar"));
  return scored.slice(0, limit).map((x) => x.item);
}

export async function suggestMaterialsLive(
  query: string,
  opts: { universityId?: string; type?: string; limit?: number } = {}
): Promise<LiveMaterialSuggestion[]> {
  const q = query.trim();
  const norm = normalizeArabic(q);
  const limit = opts.limit ?? 6;
  if (norm.length < 2) return [];

  if (isMockMode()) {
    const scored: Array<{ item: LiveMaterialSuggestion; score: number }> = [];
    for (const m of MOCK_MATERIALS) {
      if (opts.type && m.type !== opts.type) continue;
      if (opts.universityId && m.university_id !== opts.universityId) continue;
      const s = Math.max(
        scoreArabicMatch(m.title_ar, q),
        scoreArabicMatch(m.course_name, q) * 0.85,
        scoreArabicMatch(m.course_code, q) * 0.85
      );
      if (s > 0) {
        scored.push({
          item: {
            id: m.id,
            title_ar: m.title_ar,
            type: m.type,
            course_name: m.course_name ?? "",
            course_code: m.course_code ?? null,
            university_name: m.university_name ?? "",
          },
          score: s,
        });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map((x) => x.item);
  }

  if (!isSupabaseLive()) return [];

  const cacheKey = `${norm}|${opts.universityId ?? ""}|${opts.type ?? ""}`;
  const now = Date.now();
  const cached = materialsQueryCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.items.slice(0, limit);
  }

  const searchTerm = normalizeArabic(buildArabicSearchVariants(q)[0] ?? "").slice(0, 60);
  if (!searchTerm) return [];

  const selectStr = `
    id, title_ar, type,
    courses:course_id!inner (
      name_ar, code, university_id,
      universities:university_id ( name_ar )
    )
  `;

  try {
    let req = supabase
      .from("materials")
      .select(selectStr)
      .or(`search_text.ilike.%${searchTerm}%,title_ar.ilike.%${searchTerm}%`)
      .order("downloads_count", { ascending: false })
      .limit(20);

    if (opts.universityId) req = req.eq("courses.university_id", opts.universityId);
    if (opts.type && ["exam", "summary", "file", "video"].includes(opts.type)) {
      req = req.eq("type", opts.type);
    }

    let { data, error } = await req;
    if (error) {
      // احتياط في حال غياب عمود search_text
      let fb = supabase
        .from("materials")
        .select(selectStr)
        .ilike("title_ar", `%${searchTerm}%`)
        .limit(20);
      if (opts.universityId) fb = fb.eq("courses.university_id", opts.universityId);
      if (opts.type && ["exam", "summary", "file", "video"].includes(opts.type)) {
        fb = fb.eq("type", opts.type);
      }
      const res = await fb;
      if (res.error) throw res.error;
      data = res.data;
    }

    const mapped: LiveMaterialSuggestion[] = (data ?? []).map((row: Record<string, unknown>) => {
      const course = row.courses as {
        name_ar?: string;
        code?: string | null;
        universities?: { name_ar?: string } | null;
      } | null;
      return {
        id: String(row.id),
        title_ar: String(row.title_ar ?? ""),
        type: (row.type as MaterialType) ?? "file",
        course_name: course?.name_ar ?? "",
        course_code: course?.code ?? null,
        university_name: course?.universities?.name_ar ?? "",
      };
    });

    // ترتيب النتائج حسب دقة تطابق الأحرف بالترتيب
    mapped.sort((a, b) => {
      const sa = Math.max(
        scoreArabicMatch(a.title_ar, q),
        scoreArabicMatch(a.course_name, q) * 0.85,
        scoreArabicMatch(a.course_code, q) * 0.85
      );
      const sb = Math.max(
        scoreArabicMatch(b.title_ar, q),
        scoreArabicMatch(b.course_name, q) * 0.85,
        scoreArabicMatch(b.course_code, q) * 0.85
      );
      return sb - sa;
    });

    if (materialsQueryCache.size >= MAX_MAT_CACHE) {
      const oldest = materialsQueryCache.keys().next().value;
      if (oldest !== undefined) materialsQueryCache.delete(oldest);
    }
    materialsQueryCache.set(cacheKey, { items: mapped, expiresAt: now + 90_000 });
    return mapped.slice(0, limit);
  } catch {
    return [];
  }
}

export async function suggestAllLive(
  query: string,
  opts: { universityId?: string; type?: string } = {}
): Promise<LiveSearchBundle> {
  const [courses, materials, doctors] = await Promise.all([
    suggestCoursesLive(query, opts.universityId, 4),
    suggestMaterialsLive(query, { universityId: opts.universityId, type: opts.type, limit: 5 }),
    suggestDoctorsLive(query, opts.universityId, 3),
  ]);
  return { courses, materials, doctors };
}
