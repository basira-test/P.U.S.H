"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import HighlightedText from "@/components/HighlightedText";
import {
  getClientCourses,
  suggestCoursesLive,
  type LiveCourseSuggestion,
} from "@/lib/liveSearch";

export default function CourseSearch() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<LiveCourseSuggestion[]>([]);
  const [busy, setBusy] = useState(false);

  const trimmed = q.trim();

  // بحث حي فوري أثناء الكتابة حسب الأحرف بالترتيب مع التطبيع العربي
  useEffect(() => {
    if (!trimmed) {
      setResults([]);
      setBusy(false);
      return;
    }
    let cancelled = false;
    setBusy(true);
    suggestCoursesLive(trimmed, undefined, 12)
      .then((items) => {
        if (!cancelled) {
          setResults(items);
          setBusy(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResults([]);
          setBusy(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [trimmed]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!trimmed) return;
    setBusy(true);
    suggestCoursesLive(trimmed, undefined, 25)
      .then((items) => {
        setResults(items);
        setBusy(false);
      })
      .catch(() => {
        setResults([]);
        setBusy(false);
      });
  }

  return (
    <div>
      <form
        onSubmit={submit}
        className="flex w-full gap-2 rounded-[22px] border border-olive/10 bg-white p-1.5 shadow-soft"
      >
        <div className="relative flex-1">
          <input
            value={q}
            onFocus={() => void getClientCourses()}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث عن اسم المساق أو رقمه..."
            autoComplete="off"
            className="w-full rounded-2xl bg-transparent py-3.5 pe-4 ps-9 text-sm text-ink placeholder:text-ink/35 focus:outline-none"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="مسح البحث"
              className="absolute left-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-xs font-bold text-ink/40 transition hover:bg-olive/10 hover:text-olive-dark"
            >
              ×
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-[17px] bg-clay px-5 text-sm font-bold text-parchment shadow-card transition hover:bg-clay-dark"
        >
          {busy ? "جارٍ البحث..." : "بحث"}
        </button>
      </form>

      {trimmed && (
        <div className="mt-4 space-y-2">
          {results.length === 0 && !busy && (
            <div className="rounded-2xl border border-dashed border-olive/15 bg-white p-5 text-center text-sm text-ink/45">
              لا يوجد مساق مطابق للاسم أو الرقم المدخل.
            </div>
          )}
          {results.map((c) => (
            <Link
              key={c.id}
              href={`/universities/${c.university_id}/${c.id}`}
              prefetch={false}
              className="flex items-center justify-between rounded-2xl border border-olive/10 bg-white p-4 shadow-card transition hover:border-gold/40"
            >
              <div>
                <p className="font-bold text-olive-dark">
                  <HighlightedText text={c.name_ar} query={trimmed} />
                </p>
                <p className="mt-1 text-xs text-ink/45">
                  {c.code ? (
                    <>
                      <HighlightedText text={c.code} query={trimmed} /> ·{" "}
                    </>
                  ) : null}
                  {c.university_name}
                </p>
              </div>
              <span className="text-clay">←</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
