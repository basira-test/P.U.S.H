"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

interface Item { id: string; name_ar: string; code: string | null }

const BATCH_SIZE = 24;

// قائمة مساقات الجامعة مع بحث فوري وتحميل تدريجي (Lazy Render) عند التمرير لتخفيف الضغط على المتصفح والخادم.
export default function UniversityCourseList({ universityId, courses }: { universityId: string; courses: Item[] }) {
  const [q, setQ] = useState("");
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return courses;
    return courses.filter((c) => c.name_ar.toLowerCase().includes(t) || (c.code ?? "").toLowerCase().includes(t));
  }, [q, courses]);

  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [q, courses]);

  const hasMore = visibleCount < list.length;

  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(list.length, prev + BATCH_SIZE));
        }
      },
      { rootMargin: "300px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, list.length]);

  const visibleList = list.slice(0, visibleCount);

  return (
    <div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="ابحث عن مساق بالاسم أو الرقم..."
        className="mb-5 w-full rounded-2xl border border-olive/10 bg-white px-4 py-3.5 text-sm text-ink shadow-card outline-none focus:border-gold"
      />
      {list.length === 0 && (
        <div className="rounded-3xl border border-olive/10 bg-white p-12 text-center shadow-card">
          <h2 className="font-display text-2xl font-bold text-olive-dark">
            {courses.length === 0 ? "لا توجد مساقات مضافة بعد لهذه الجامعة" : "لا يوجد مساق مطابق للبحث"}
          </h2>
          <Link href="/submit/course" prefetch={false} className="mt-3 inline-block text-sm font-bold text-clay hover:underline">
            اقترح مساقًا جديدًا
          </Link>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {visibleList.map((c) => (
          <Link
            key={c.id}
            href={`/universities/${universityId}/${c.id}`}
            prefetch={false}
            className="group flex items-center justify-between rounded-3xl border border-olive/10 bg-white p-5 shadow-card transition hover:-translate-y-1 hover:border-gold/40 hover:shadow-soft"
          >
            <span>
              <span className="block font-display text-lg font-bold text-olive-dark">{c.name_ar}</span>
              <span className="mt-1 block text-xs font-bold text-ink/40">{c.code || "بدون رمز"}</span>
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-olive/5 text-olive transition group-hover:bg-olive group-hover:text-parchment">←</span>
          </Link>
        ))}
      </div>

      {hasMore && (
        <div ref={sentinelRef} className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => Math.min(list.length, prev + BATCH_SIZE))}
            className="rounded-full border border-olive/15 bg-white px-6 py-2.5 text-xs font-black text-olive-dark shadow-card transition hover:bg-olive/5"
          >
            عرض المزيد ({visibleList.length.toLocaleString("ar")} من {list.length.toLocaleString("ar")})
          </button>
        </div>
      )}
    </div>
  );
}
