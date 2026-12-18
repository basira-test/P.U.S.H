"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import HighlightedText from "@/components/HighlightedText";
import { getUniversities } from "@/lib/data";
import {
  getClientDoctors,
  suggestDoctorsLive,
  type LiveDoctorSuggestion,
} from "@/lib/liveSearch";
import type { University } from "@/lib/types";
import { SELECT_CLASS } from "@/lib/styles";

export default function DoctorFilters() {
  const router = useRouter();
  const sp = useSearchParams();
  const q = sp.get("q") ?? "";
  const universityId = sp.get("university") ?? "";
  const [term, setTerm] = useState(q);
  const [universities, setUniversities] = useState<University[]>([]);
  const [suggestions, setSuggestions] = useState<LiveDoctorSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTerm(q);
  }, [q]);

  useEffect(() => {
    getUniversities()
      .then(setUniversities)
      .catch(() => setUniversities([]));
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    const trimmed = term.trim();
    if (!trimmed) {
      setSuggestions([]);
      setActiveIdx(-1);
      return;
    }
    let cancelled = false;
    suggestDoctorsLive(trimmed, universityId || undefined, 7).then((res) => {
      if (cancelled) return;
      setSuggestions(res);
      setActiveIdx(-1);
    });
    return () => {
      cancelled = true;
    };
  }, [term, universityId]);

  function updateParam(key: string, value: string, reset: string[] = []) {
    const p = new URLSearchParams(sp.toString());
    if (value) p.set(key, value);
    else p.delete(key);
    reset.forEach((k) => p.delete(k));
    router.push(`/doctors?${p.toString()}`);
  }

  function pickDoctor(name: string) {
    setTerm(name);
    setOpen(false);
    updateParam("q", name);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Enter" && activeIdx >= 0 && suggestions[activeIdx]) {
      e.preventDefault();
      pickDoctor(suggestions[activeIdx].full_name);
    }
  }

  const trimmed = term.trim();

  return (
    <div className="rounded-[24px] border border-olive/10 bg-white/80 p-5 shadow-card">
      <div className="grid gap-3 sm:grid-cols-2">
        <div ref={wrapRef} className="relative sm:col-span-2">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setOpen(false);
              updateParam("q", term.trim());
            }}
          >
            <div className="relative flex-1">
              <input
                value={term}
                onFocus={() => {
                  setOpen(true);
                  void getClientDoctors();
                }}
                onChange={(e) => {
                  setTerm(e.target.value);
                  setOpen(true);
                }}
                onKeyDown={handleKeyDown}
                placeholder="ابحث باسم الدكتور أو اسم المساق الذي يدرّسه..."
                autoComplete="off"
                aria-autocomplete="list"
                    className={`${SELECT_CLASS} ps-9`}
              />
              {term && (
                <button
                  type="button"
                  onClick={() => {
                    setTerm("");
                    setOpen(false);
                    if (q) updateParam("q", "");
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
              className="shrink-0 rounded-2xl bg-clay px-5 py-3 text-sm font-bold text-parchment shadow-sm hover:bg-clay-dark"
            >
              بحث
            </button>
          </form>

          {open && trimmed && (
            <div
              role="listbox"
              className="absolute inset-x-0 top-full z-50 mt-2 max-h-[360px] overflow-y-auto rounded-2xl border border-olive/15 bg-white p-1.5 shadow-soft"
            >
              {suggestions.length === 0 ? (
                <p className="px-3 py-3 text-center text-xs text-ink/50">
                  لا يوجد دكتور أو مساق مطابق لـ «{trimmed}»
                </p>
              ) : (
                suggestions.map((d, idx) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => pickDoctor(d.full_name)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-right transition ${
                      idx === activeIdx ? "bg-olive/10" : "hover:bg-olive/5"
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
                        ) : d.courses.length > 0 ? (
                          ` · ${d.courses.slice(0, 2).join("، ")}`
                        ) : null}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-clay">←</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <select
          className={SELECT_CLASS}
          value={universityId}
          onChange={(e) => updateParam("university", e.target.value)}
        >
          <option value="">كل الجامعات</option>
          {universities.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name_ar}
            </option>
          ))}
        </select>
        {(q || universityId) && (
          <button
            type="button"
            onClick={() => {
              setTerm("");
              setOpen(false);
              router.push("/doctors");
            }}
            className="rounded-2xl bg-clay/5 py-2.5 text-xs font-bold text-clay hover:bg-clay/10"
          >
            إعادة ضبط الفلاتر
          </button>
        )}
      </div>
    </div>
  );
}
