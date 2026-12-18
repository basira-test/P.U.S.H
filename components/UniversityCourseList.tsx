"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import HighlightedText from "@/components/HighlightedText";
import { scoreArabicMatch } from "@/lib/arabic";

interface Item {
  id: string;
  name_ar: string;
  code: string | null;
}

const BATCH_SIZE = 24;

// قائمة مساقات الجامعة مع بحث حي فوري مرتّب حسب تطابق الأحرف وتحميل تدريجي (Lazy Render).
export default function UniversityCourseList({
  universityId,
  courses,
}: {
  universityId: string;
  courses: Item[];
}) {
  const [q, setQ] = useState("");
  const [openDropdown, setOpenDropdown] = useState(false);
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  const trimmed = q.trim();

  const list = useMemo(() => {
    if (!trimmed) return courses;
    const scored: Array<{ item: Item; score: number }> = [];
    for (const c of courses) {
      const s = Math.max(scoreArabicMatch(c.name_ar, trimmed), scoreArabicMatch(c.code, trimmed));
      if (s > 0) scored.push({ item: c, score: s });
    }
    scored.sort((a, b) => b.score - a.score || a.item.name_ar.localeCompare(b.item.name_ar, "ar"));
    return scored.map((x) => x.item);
  }, [trimmed, courses]);

  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [trimmed, courses]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setOpenDropdown(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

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
  const quickSuggestions = trimmed ? list.slice(0, 6) : [];

  return (
    <div>
      <div ref={searchWrapRef} className="relative mb-5">
        <input
          value={q}
          onFocus={() => setOpenDropdown(true)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpenDropdown(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpenDropdown(false);
          }}
          placeholder="ابحث عن مساق بالاسم أو الرقم..."
          autoComplete="off"
          className="w-full rounded-2xl border border-olive/10 bg-white py-3.5 pe-4 ps-10 text-sm text-ink shadow-card outline-none focus:border-gold"
        />
        {q && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              setOpenDropdown(false);
            }}
            aria-label="مسح البحث"
            className="absolute left-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-xs font-bold text-ink/40 transition hover:bg-olive/10 hover:text-olive-dark"
          >
            ×
          </button>
        )}

        {openDropdown && quickSuggestions.length > 0 && (
          <div
            role="listbox"
            className="absolute inset-x-0 top-full z-40 mt-2 max-h-[300px] overflow-y-auto rounded-2xl border border-olive/15 bg-white p-1.5 shadow-soft"
          >
            <p className="px-3 py-1 text-[11px] font-black text-olive/55">
              اقتراحات سريعة ({list.length.toLocaleString("ar")})
            </p>
            {quickSuggestions.map((c) => (
              <Link
                key={c.id}
                href={`/universities/${universityId}/${c.id}`}
                prefetch={false}
                onClick={() => setOpenDropdown(false)}
                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-right transition hover:bg-olive/5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-olive-dark">
                    <HighlightedText text={c.name_ar} query={trimmed} />
                  </p>
                  {c.code && (
                    <p className="truncate text-[11px] text-ink/45">
                      <HighlightedText text={c.code} query={trimmed} />
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-xs font-bold text-clay">←</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {list.length === 0 && (
        <div className="rounded-3xl border border-olive/10 bg-white p-12 text-center shadow-card">
          <h2 className="font-display text-2xl font-bold text-olive-dark">
            {courses.length === 0
              ? "لا توجد مساقات مضافة بعد لهذه الجامعة"
              : "لا يوجد مساق مطابق للبحث"}
          </h2>
          <Link
            href="/submit/course"
            prefetch={false}
            className="mt-3 inline-block text-sm font-bold text-clay hover:underline"
          >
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
              <span className="block font-display text-lg font-bold text-olive-dark">
                {trimmed ? <HighlightedText text={c.name_ar} query={trimmed} /> : c.name_ar}
              </span>
              <span className="mt-1 block text-xs font-bold text-ink/40">
                {c.code ? (
                  trimmed ? (
                    <HighlightedText text={c.code} query={trimmed} />
                  ) : (
                    c.code
                  )
                ) : (
                  "بدون رمز"
                )}
              </span>
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-olive/5 text-olive transition group-hover:bg-olive group-hover:text-parchment">
              ←
            </span>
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
            عرض المزيد ({visibleList.length.toLocaleString("ar")} من{" "}
            {list.length.toLocaleString("ar")})
          </button>
        </div>
      )}
    </div>
  );
}
