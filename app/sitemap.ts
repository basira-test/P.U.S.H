import type { MetadataRoute } from "next";
import { supabase } from "@/lib/supabase/client";
import { getCourses, getUniversities, isSupabaseLive } from "@/lib/data";

// الخريطة تُخزّن 6 ساعات وتُبنى باستعلامات خفيفة متوازية (id, created_at فقط) لتقليل زمن الاستجابة واستهلاك البيانات
export const revalidate = 21600;

const BATCH_SIZE = 1000;
const MAX_SITEMAP_URLS = 45_000;

async function getSitemapMaterials(): Promise<{ id: string; created_at: string | null }[]> {
  if (!isSupabaseLive()) return [];
  const { count } = await supabase.from("materials").select("id", { count: "exact", head: true });
  const total = Math.min(count ?? 0, MAX_SITEMAP_URLS);
  if (total === 0) return [];

  const pageCount = Math.ceil(total / BATCH_SIZE);
  const batches = await Promise.all(
    Array.from({ length: pageCount }, (_, i) => {
      const from = i * BATCH_SIZE;
      const to = Math.min(from + BATCH_SIZE - 1, total - 1);
      return supabase
        .from("materials")
        .select("id, created_at")
        .order("created_at", { ascending: false })
        .range(from, to)
        .then((r) => (r.data ?? []) as { id: string; created_at: string | null }[]);
    })
  );
  return batches.flat();
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://p-u-s-h-pal.com").replace(
    /\/+$/,
    ""
  );

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: new Date(), changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/browse`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    {
      url: `${baseUrl}/universities`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/doctors`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  try {
    const [universities, courses, materialsRes] = await Promise.all([
      getUniversities().catch(() => []),
      getCourses().catch(() => []),
      getSitemapMaterials().catch(() => []),
    ]);

    const uniRoutes: MetadataRoute.Sitemap = universities.map((u) => ({
      url: `${baseUrl}/universities/${u.id}`,
      lastModified: u.created_at ? new Date(u.created_at) : new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    const courseRoutes: MetadataRoute.Sitemap = courses.map((c) => ({
      url: `${baseUrl}/universities/${c.university_id}/${c.id}`,
      lastModified: c.created_at ? new Date(c.created_at) : new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    const materialRoutes: MetadataRoute.Sitemap = materialsRes.map((m) => ({
      url: `${baseUrl}/material/${m.id}`,
      lastModified: m.created_at ? new Date(m.created_at) : new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    }));

    return [...staticRoutes, ...uniRoutes, ...courseRoutes, ...materialRoutes];
  } catch {
    return staticRoutes;
  }
}
