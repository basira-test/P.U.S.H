"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getDoctorsPage, searchDoctors } from "@/lib/data";
import type { Doctor } from "@/lib/types";

const BATCH_SIZE = 24;

interface Props {
  initialDoctors: Doctor[];
  initialTotal: number;
  query: string;
  universityId: string;
}

/**
 * يعرض أول 24 دكتورًا فورًا من الخادم، ويحمّل الدفعات التالية مباشرة من Supabase في المتصفح
 * (بدون استهلاك معالج Cloudflare Workers) مع دعم البحث الكامل باسم الدكتور أو المساق.
 */
export default function DoctorGrid({
  initialDoctors,
  initialTotal,
  query,
  universityId,
}: Props) {
  const [doctors, setDoctors] = useState<Doctor[]>(initialDoctors);
  const [total, setTotal] = useState<number>(initialTotal);
  const [visibleCount, setVisibleCount] = useState<number>(BATCH_SIZE);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchingCourses, setSearchingCourses] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingRef = useRef(false);

  // إعادة ضبط الحالة عند تغيّر الفلتر أو عبارة البحث
  useEffect(() => {
    setDoctors(initialDoctors);
    setTotal(initialTotal);
    setVisibleCount(BATCH_SIZE);
    setLoadingMore(false);
    loadingRef.current = false;
  }, [initialDoctors, initialTotal, query, universityId]);

  // عند وجود نص بحث، نشغّل بحثًا شاملاً في المتصفح ليشمل أيضًا أسماء المساقات داخل مصفوفة courses
  useEffect(() => {
    if (!query) {
      setSearchingCourses(false);
      return;
    }
    let cancelled = false;
    setSearchingCourses(true);
    searchDoctors({ q: query, universityId: universityId || undefined })
      .then((allMatched) => {
        if (cancelled) return;
        setDoctors(allMatched);
        setTotal(allMatched.length);
        setSearchingCourses(false);
      })
      .catch(() => {
        if (!cancelled) setSearchingCourses(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, universityId]);

  const hasMore = query ? visibleCount < doctors.length : doctors.length < total;

  const loadMore = useCallback(async () => {
    if (query) {
      setVisibleCount((prev) => Math.min(doctors.length, prev + BATCH_SIZE));
      return;
    }
    if (loadingRef.current || doctors.length >= total) return;
    loadingRef.current = true;
    setLoadingMore(true);
    try {
      const next = await getDoctorsPage({
        universityId: universityId || undefined,
        offset: doctors.length,
        limit: BATCH_SIZE,
      });
      setDoctors((prev) => {
        const seen = new Set(prev.map((d) => d.id));
        const merged = [...prev];
        for (const item of next.items) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setTotal(next.total);
    } catch {
      // تجاهل الأخطاء المؤقتة ويمكن للمستخدم الضغط مجددًا
    } finally {
      loadingRef.current = false;
      setLoadingMore(false);
    }
  }, [query, doctors.length, total, universityId]);

  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          void loadMore();
        }
      },
      { rootMargin: "350px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  const visibleDoctors = query ? doctors.slice(0, visibleCount) : doctors;

  if (visibleDoctors.length === 0 && !searchingCourses) {
    return (
      <div className="mt-5 rounded-3xl border border-olive/10 bg-white p-12 text-center shadow-card">
        <div className="mx-auto h-10 w-10 rounded-2xl bg-olive/8" />
        <h2 className="mt-4 font-display text-2xl font-bold text-olive-dark">
          لا توجد نتائج مطابقة
        </h2>
        <p className="mt-2 text-sm text-ink/50">
          جرّب تعديل البحث أو إزالة الفلاتر، أو كن أول من يضيف هذا الدكتور.
        </p>
      </div>
    );
  }

  return (
    <>
      {searchingCourses && visibleDoctors.length === 0 && (
        <div className="mt-5 rounded-3xl border border-olive/10 bg-white p-10 text-center text-sm text-ink/55 shadow-card">
          جارٍ البحث في أسماء الدكاترة والمساقات...
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visibleDoctors.map((d) => (
          <article
            key={d.id}
            className="flex flex-col rounded-[26px] border border-olive/10 bg-white p-6 shadow-card"
          >
            <div className="flex items-start justify-between">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-olive/7 text-xl text-olive-dark">
                👤
              </span>
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-olive-dark">{d.full_name}</h2>
            <p className="mt-1 text-xs font-bold text-ink/45">{d.university_name}</p>

            <div className="mt-4 space-y-2 text-sm text-ink/65">
              <p className="flex items-center gap-2">
                <span className="text-ink/35">✉</span>
                <a
                  href={`mailto:${d.email}`}
                  className="break-all hover:text-clay hover:underline"
                >
                  {d.email}
                </a>
              </p>
              {d.office_location && (
                <p className="flex items-center gap-2">
                  <span className="text-ink/35">⌂</span> {d.office_location}
                </p>
              )}
            </div>

            {d.courses.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {d.courses.map((c, i) => (
                  <Link
                    key={i}
                    href={`/browse?university=${d.university_id}&q=${encodeURIComponent(c)}`}
                    prefetch={false}
                    title={`ابحث عن مواد مساق ${c}`}
                    className="rounded-full bg-olive/6 px-3 py-1 text-xs font-bold text-olive-dark transition hover:bg-olive hover:text-parchment"
                  >
                    {c}
                  </Link>
                ))}
              </div>
            )}

            <div className="mt-auto pt-5">
              <Link
                href={`/doctors/submit?edit=${d.id}`}
                prefetch={false}
                className="inline-block text-xs font-bold text-clay hover:underline"
              >
                تعديل هذه المعلومات ←
              </Link>
            </div>
          </article>
        ))}
      </div>

      {hasMore && (
        <div ref={sentinelRef} className="mt-7 flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void loadMore()}
            className="rounded-full border border-olive/15 bg-white px-6 py-2.5 text-xs font-black text-olive-dark shadow-card transition hover:bg-olive/5 disabled:opacity-60"
          >
            {loadingMore
              ? "جارٍ تحميل المزيد..."
              : `عرض المزيد (${visibleDoctors.length.toLocaleString("ar")} من ${total.toLocaleString("ar")})`}
          </button>
        </div>
      )}
    </>
  );
}
