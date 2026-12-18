"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Doctor } from "@/lib/types";

const BATCH_SIZE = 24;

// عرض الدكاترة بشكل تدريجي (24 في كل دفعة) مع إيقاف التحميل المسبق التلقائي للروابط لتقليل طلبات Cloudflare وعبء المتصفح
export default function DoctorGrid({ doctors }: { doctors: Doctor[] }) {
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [doctors]);

  const hasMore = visibleCount < doctors.length;

  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(doctors.length, prev + BATCH_SIZE));
        }
      },
      { rootMargin: "350px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, doctors.length]);

  const visibleDoctors = doctors.slice(0, visibleCount);

  return (
    <>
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
            onClick={() => setVisibleCount((prev) => Math.min(doctors.length, prev + BATCH_SIZE))}
            className="rounded-full border border-olive/15 bg-white px-6 py-2.5 text-xs font-black text-olive-dark shadow-card transition hover:bg-olive/5"
          >
            عرض المزيد ({visibleDoctors.length.toLocaleString("ar")} من {doctors.length.toLocaleString("ar")})
          </button>
        </div>
      )}
    </>
  );
}
