"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import HighlightedText from "@/components/HighlightedText";
import {
  getClientCourses,
  getClientDoctors,
  suggestCoursesLive,
  suggestDoctorsLive,
  suggestMaterialsLive,
  type LiveCourseSuggestion,
  type LiveDoctorSuggestion,
  type LiveMaterialSuggestion,
} from "@/lib/liveSearch";
import type { MaterialType } from "@/lib/types";

const TYPE_LABEL: Record<MaterialType, string> = {
  exam: "امتحان",
  summary: "ملخص",
  file: "ملف",
  video: "فيديو",
};

interface FlatOption {
  key: string;
  href: string;
}

export default function SearchBox({
  placeholder = "ابحث عن مساق، رمز مساق، ملخص، امتحان أو فيديو...",
}: {
  placeholder?: string;
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const [value, setValue] = useState(sp.get("q") ?? "");
  const [open, setOpen] = useState(false);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [courses, setCourses] = useState<LiveCourseSuggestion[]>([]);
  const [materials, setMaterials] = useState<LiveMaterialSuggestion[]>([]);
  const [doctors, setDoctors] = useState<LiveDoctorSuggestion[]>([]);
  const [activeIdx, setActiveIdx] = useState(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const reqSeqRef = useRef(0);

  const universityFilter = sp.get("university") ?? undefined;
  const typeFilter = sp.get("type") ?? undefined;

  // مزامنة القيمة عند تغيّر رابط الصفحة
  useEffect(() => {
    setValue(sp.get("q") ?? "");
  }, [sp]);

  // إغلاق القائمة عند النقر خارجها
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  // البحث الحي: المساقات والدكاترة فورًا من الكاش المحلي، والمواد بعد مهلة 220ms
  useEffect(() => {
    const q = value.trim();
    if (!q) {
      setCourses([]);
      setMaterials([]);
      setDoctors([]);
      setLoadingMaterials(false);
      setActiveIdx(-1);
      return;
    }

    const seq = ++reqSeqRef.current;
    let cancelled = false;

    Promise.all([
      suggestCoursesLive(q, universityFilter, 4),
      suggestDoctorsLive(q, universityFilter, 3),
    ]).then(([c, d]) => {
      if (cancelled || seq !== reqSeqRef.current) return;
      setCourses(c);
      setDoctors(d);
    });

    if (q.length < 2) {
      setMaterials([]);
      setLoadingMaterials(false);
      return () => {
        cancelled = true;
      };
    }

    setLoadingMaterials(true);
    const timer = window.setTimeout(() => {
      suggestMaterialsLive(q, {
        universityId: universityFilter,
        type: typeFilter,
        limit: 5,
      }).then((m) => {
        if (cancelled || seq !== reqSeqRef.current) return;
        setMaterials(m);
        setLoadingMaterials(false);
      });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, universityFilter, typeFilter]);

  const browseHref = useMemo(() => {
    const p = new URLSearchParams(sp.toString());
    if (value.trim()) p.set("q", value.trim());
    else p.delete("q");
    p.delete("page");
    return `/browse?${p.toString()}`;
  }, [sp, value]);

  const flatOptions = useMemo<FlatOption[]>(() => {
    const list: FlatOption[] = [];
    for (const c of courses) {
      list.push({ key: `c:${c.id}`, href: `/universities/${c.university_id}/${c.id}` });
    }
    for (const m of materials) {
      list.push({ key: `m:${m.id}`, href: `/materials/${m.id}` });
    }
    for (const d of doctors) {
      list.push({ key: `d:${d.id}`, href: `/doctors?q=${encodeURIComponent(d.full_name)}` });
    }
    if (value.trim()) {
      list.push({ key: "all", href: browseHref });
    }
    return list;
  }, [courses, materials, doctors, value, browseHref]);

  useEffect(() => {
    setActiveIdx(-1);
  }, [value]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setOpen(false);
    router.push(browseHref);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || flatOptions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % flatOptions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? flatOptions.length - 1 : prev - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Enter" && activeIdx >= 0 && flatOptions[activeIdx]) {
      e.preventDefault();
      setOpen(false);
      router.push(flatOptions[activeIdx].href);
    }
  }

  const trimmed = value.trim();
  const hasAny = courses.length > 0 || materials.length > 0 || doctors.length > 0;
  let runningIdx = -1;

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={submit}
        className="flex w-full gap-2 rounded-[22px] border border-olive/10 bg-white p-1.5 shadow-soft"
      >
        <div className="relative flex-1">
          <svg
            viewBox="0 0 24 24"
            className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-olive/45"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            value={value}
            onFocus={() => {
              setOpen(true);
              // تهيئة كاش المساقات والدكاترة بهدوء عند أول تركيز على الحقل
              void getClientCourses();
              void getClientDoctors();
            }}
            onChange={(e) => {
              setValue(e.target.value);
              setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            autoComplete="off"
            aria-autocomplete="list"
            className="w-full rounded-2xl bg-transparent py-3.5 pe-12 ps-9 text-sm text-ink placeholder:text-ink/35 focus:outline-none"
          />
          {value && (
            <button
              type="button"
              onClick={() => {
                setValue("");
                setOpen(false);
              }}
              aria-label="مسح البحث"
              className="absolute left-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-xs font-bold text-ink/40 transition hover:bg-olive/10 hover:text-olive-dark"
            >
              ×
            </button>
          )}
        </div>
        <button
          type="submit"
          className="rounded-[17px] bg-clay px-5 text-sm font-bold text-parchment shadow-card transition hover:bg-clay-dark"
        >
          بحث
        </button>
      </form>

      {open && trimmed && (
        <div
          role="listbox"
          className="absolute inset-x-0 top-full z-50 mt-2 max-h-[430px] overflow-y-auto rounded-[22px] border border-olive/15 bg-white/98 p-2 shadow-soft backdrop-blur-md"
        >
          {courses.length > 0 && (
            <div className="mb-1.5">
              <p className="px-3 py-1.5 text-[11px] font-black tracking-wide text-olive/55">
                المساقات الدراسية
              </p>
              {courses.map((c) => {
                runningIdx += 1;
                const isSelected = runningIdx === activeIdx;
                return (
                  <Link
                    key={c.id}
                    href={`/universities/${c.university_id}/${c.id}`}
                    prefetch={false}
                    onClick={() => setOpen(false)}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-right transition ${
                      isSelected ? "bg-olive/10" : "hover:bg-olive/5"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-olive-dark">
                        <HighlightedText text={c.name_ar} query={trimmed} />
                      </p>
                      <p className="truncate text-[11px] text-ink/50">
                        {c.code ? (
                          <>
                            <HighlightedText text={c.code} query={trimmed} /> ·{" "}
                          </>
                        ) : null}
                        {c.university_name}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-olive/8 px-2.5 py-0.5 text-[10px] font-bold text-olive">
                      مساق
                    </span>
                  </Link>
                );
              })}
            </div>
          )}

          {(materials.length > 0 || loadingMaterials) && (
            <div className="mb-1.5">
              <p className="flex items-center justify-between px-3 py-1.5 text-[11px] font-black tracking-wide text-olive/55">
                <span>المواد والملفات</span>
                {loadingMaterials && (
                  <span className="text-[10px] font-medium text-ink/40">جارٍ التحديث...</span>
                )}
              </p>
              {materials.map((m) => {
                runningIdx += 1;
                const isSelected = runningIdx === activeIdx;
                return (
                  <Link
                    key={m.id}
                    href={`/materials/${m.id}`}
                    prefetch={false}
                    onClick={() => setOpen(false)}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-right transition ${
                      isSelected ? "bg-olive/10" : "hover:bg-olive/5"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-olive-dark">
                        <HighlightedText text={m.title_ar} query={trimmed} />
                      </p>
                      <p className="truncate text-[11px] text-ink/50">
                        {m.course_name}
                        {m.university_name ? ` · ${m.university_name}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-clay/10 px-2.5 py-0.5 text-[10px] font-bold text-clay">
                      {TYPE_LABEL[m.type] ?? "مادة"}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}

          {doctors.length > 0 && (
            <div className="mb-1.5">
              <p className="px-3 py-1.5 text-[11px] font-black tracking-wide text-olive/55">
                دليل الدكاترة
              </p>
              {doctors.map((d) => {
                runningIdx += 1;
                const isSelected = runningIdx === activeIdx;
                return (
                  <Link
                    key={d.id}
                    href={`/doctors?q=${encodeURIComponent(d.full_name)}`}
                    prefetch={false}
                    onClick={() => setOpen(false)}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-right transition ${
                      isSelected ? "bg-olive/10" : "hover:bg-olive/5"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-olive-dark">
                        <HighlightedText text={d.full_name} query={trimmed} />
                      </p>
                      <p className="truncate text-[11px] text-ink/50">
                        {d.university_name}
                        {d.matchedCourse ? (
                          <>
                            {" · "}
                            <HighlightedText text={d.matchedCourse} query={trimmed} />
                          </>
                        ) : null}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-gold/20 px-2.5 py-0.5 text-[10px] font-bold text-olive-dark">
                      دكتور
                    </span>
                  </Link>
                );
              })}
            </div>
          )}

          {!hasAny && !loadingMaterials && (
            <p className="px-3 py-4 text-center text-xs text-ink/50">
              لا توجد اقتراحات مطابقة لـ «{trimmed}» — اضغط بحث لعرض النتائج الشاملة.
            </p>
          )}

          <div className="mt-1 border-t border-olive/10 pt-1.5">
            {(() => {
              runningIdx += 1;
              const isSelected = runningIdx === activeIdx;
              return (
                <Link
                  href={browseHref}
                  prefetch={false}
                  onClick={() => setOpen(false)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-black text-clay transition ${
                    isSelected ? "bg-clay/10" : "hover:bg-clay/5"
                  }`}
                >
                  <span>عرض كل النتائج لـ «{trimmed}» في المكتبة</span>
                  <span>←</span>
                </Link>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
