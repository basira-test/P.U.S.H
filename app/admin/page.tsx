"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import AuthGate, { logoutAdmin } from "./AuthGate";
import OverviewTab, { type AdminTabKey } from "./components/OverviewTab";
import { authFetch } from "@/lib/authFetch";
import { useAuth } from "@/components/AuthProvider";
import { roleLabel } from "@/lib/roles";
import type { DriveQuotaInfo } from "@/lib/types";

function TabSkeleton() {
  return (
    <div className="mt-5 space-y-4 rounded-[28px] border border-olive/10 bg-white p-6 shadow-card">
      <div className="h-6 w-48 animate-pulse rounded-xl bg-olive/10" />
      <div className="h-10 w-full animate-pulse rounded-2xl bg-olive/5" />
      <div className="h-44 w-full animate-pulse rounded-2xl bg-olive/5" />
    </div>
  );
}

// تحميل كسول لتبويبات الإدارة غير النشطة لتقليل حجم حزمة JavaScript وتسريع فتح اللوحة
const UniversityDirectoryTab = dynamic(() => import("./components/UniversityDirectoryTab"), {
  loading: () => <TabSkeleton />,
});
const SubmissionsTab = dynamic(() => import("./components/SubmissionsTab"), {
  loading: () => <TabSkeleton />,
});
const DoctorSubmissionsTab = dynamic(() => import("./components/DoctorSubmissionsTab"), {
  loading: () => <TabSkeleton />,
});
const ReportsTab = dynamic(() => import("./components/ReportsTab"), {
  loading: () => <TabSkeleton />,
});
const MembersTab = dynamic(() => import("./components/MembersTab"), {
  loading: () => <TabSkeleton />,
});
const ActivityLogTab = dynamic(() => import("./components/ActivityLogTab"), {
  loading: () => <TabSkeleton />,
});

interface NavItem {
  key: AdminTabKey;
  label: string;
  shortLabel: string;
  icon: string;
  desc: string;
  badge?: number;
}
interface NavGroup {
  title: string;
  items: NavItem[];
}

const VALID_TABS: AdminTabKey[] = ["overview", "submissions", "doctors", "reports", "content", "members", "log"];
const POLL_INTERVAL_MS = 120_000;
const VISIBILITY_COOLDOWN_MS = 30_000;

export default function AdminHome() {
  return (
    <AuthGate>
      <Dashboard />
    </AuthGate>
  );
}

function Dashboard() {
  const { profile, managedUniversityName } = useAuth();
  const isScoped = profile?.role === "uni_admin";
  const [tab, setTabState] = useState<AdminTabKey>("overview");
  const lastFetchedRef = useRef<number>(0);

  const setTab = useCallback((next: AdminTabKey) => {
    setTabState(next);
    try {
      window.history.replaceState(null, "", `#${next}`);
    } catch {
      // تجاهل
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const fromHash = window.location.hash.replace("#", "") as AdminTabKey;
    if (VALID_TABS.includes(fromHash)) setTabState(fromHash);
  }, []);

  const [pending, setPending] = useState({
    total: 0,
    submissions: 0,
    doctorSubmissions: 0,
    reports: 0,
  });
  const [driveQuota, setDriveQuota] = useState<DriveQuotaInfo | null>(null);

  const loadPendingCounts = useCallback(async (withQuota = false) => {
    lastFetchedRef.current = Date.now();
    const r = await authFetch(`/api/admin/pending-count${withQuota ? "?quota=1" : ""}`);
    if (r.ok) {
      const data = await r.json();
      setPending({
        total: data.total ?? 0,
        submissions: data.submissions ?? 0,
        doctorSubmissions: data.doctorSubmissions ?? 0,
        reports: data.reports ?? 0,
      });
      if (data.driveQuota) {
        setDriveQuota(data.driveQuota);
      }
    }
  }, []);

  useEffect(() => {
    loadPendingCounts(true);
    const t = setInterval(() => {
      if (document.visibilityState === "visible") loadPendingCounts(false);
    }, POLL_INTERVAL_MS);
    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastFetchedRef.current >= VISIBILITY_COOLDOWN_MS
      ) {
        loadPendingCounts(false);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadPendingCounts]);

  const firstPendingTab: AdminTabKey =
    pending.submissions > 0
      ? "submissions"
      : pending.doctorSubmissions > 0
      ? "doctors"
      : pending.reports > 0
      ? "reports"
      : "submissions";

  const groups: NavGroup[] = [
    {
      title: "القيادة والمتابعة",
      items: [
        {
          key: "overview",
          label: "نظرة عامة",
          shortLabel: "نظرة عامة",
          icon: "▦",
          desc: "ملخص الأرقام والمهام العاجلة وحالة النظام.",
        },
      ],
    },
    {
      title: "صندوق المراجعة",
      items: [
        {
          key: "submissions",
          label: "المساهمات المعلقة",
          shortLabel: "المساهمات",
          icon: "✎",
          desc: "مراجعة المواد والمساقات المقترحة من الأعضاء وقبولها أو رفضها.",
          badge: pending.submissions,
        },
        {
          key: "doctors",
          label: "طلبات الدكاترة",
          shortLabel: "الدكاترة",
          icon: "☺",
          desc: "طلبات إضافة الدكاترة وتعديل بياناتهم الأكاديمية.",
          badge: pending.doctorSubmissions,
        },
        {
          key: "reports",
          label: "البلاغات",
          shortLabel: "البلاغات",
          icon: "⚑",
          desc: "بلاغات الروابط المعطلة والملفات المخالفة على المواد المنشورة.",
          badge: pending.reports,
        },
      ],
    },
    {
      title: "إدارة المنصة",
      items: [
        {
          key: "content",
          label: "الجامعات والمساقات",
          shortLabel: "المحتوى",
          icon: "▤",
          desc: isScoped
            ? "إدارة مساقات جامعتك والمواد المنشورة فيها."
            : "إدارة الجامعات والمساقات والمواد المنشورة.",
        },
        {
          key: "members",
          label: "الأعضاء والصلاحيات",
          shortLabel: "الأعضاء",
          icon: "☷",
          desc: isScoped
            ? "عرض أعضاء جامعتك وبيانات التواصل."
            : "بحث الأعضاء، تعديل الصلاحيات، وتصدير السجلات.",
        },
        {
          key: "log",
          label: "سجل النشاط",
          shortLabel: "النشاط",
          icon: "☰",
          desc: "متابعة إجراءات الإضافة والمراجعة والتعديل للتدقيق.",
        },
      ],
    },
  ];

  const allItems = groups.flatMap((g) => g.items);
  const current = allItems.find((i) => i.key === tab) ?? allItems[0]!;
  const currentGroup = groups.find((g) => g.items.some((i) => i.key === tab));
  const groupBadge = (g: NavGroup) => g.items.reduce((sum, i) => sum + (i.badge ?? 0), 0);

  return (
    <main className="admin-shell min-h-screen">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* الترويسة المدمجة للوحة الإدارة */}
        <header className="rounded-[28px] bg-olive px-5 py-5 text-parchment shadow-soft sm:px-7 sm:py-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-black tracking-[.16em] text-gold-light">
                <span>PUSH · ADMIN</span>
                {profile && (
                  <span className="rounded-full bg-white/10 px-3 py-1 tracking-normal text-parchment ring-1 ring-white/15">
                    {roleLabel(profile.role, managedUniversityName)}
                  </span>
                )}
                {pending.total > 0 && (
                  <button
                    type="button"
                    onClick={() => setTab(firstPendingTab)}
                    className="flex items-center gap-2 rounded-full bg-red-500/20 px-3 py-1 tracking-normal text-white ring-1 ring-red-300/30 transition hover:bg-red-500/30"
                  >
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-300 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-red-400" />
                    </span>
                    {pending.total.toLocaleString("ar")} معلّق
                  </button>
                )}
                {driveQuota?.isNearLimit && (
                  <button
                    type="button"
                    onClick={() => setTab("overview")}
                    className="rounded-full bg-amber-500/25 px-3 py-1 tracking-normal text-amber-100 ring-1 ring-amber-300/40"
                  >
                    ⚠️ مساحة Drive شبه ممتلئة
                  </button>
                )}
              </div>
              <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">لوحة الإدارة</h1>
              <p className="mt-1 text-xs leading-6 text-parchment/70 sm:text-sm">
                {isScoped
                  ? `نطاق الإدارة: ${managedUniversityName ?? "جامعتك"} فقط.`
                  : "إدارة المحتوى، مراجعة المساهمات والبلاغات، وتنظيم الأعضاء والصلاحيات."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/"
                className="rounded-2xl bg-white/10 px-4 py-2 text-xs font-black ring-1 ring-white/15 transition hover:bg-white/20 sm:text-sm"
              >
                عرض الموقع ↗
              </Link>
              <button
                type="button"
                onClick={logoutAdmin}
                className="rounded-2xl bg-white/10 px-4 py-2 text-xs font-black ring-1 ring-white/15 transition hover:bg-white/20 sm:text-sm"
              >
                تسجيل الخروج
              </button>
            </div>
          </div>
        </header>

        {/* شريط تنقل سريع للجوال والأجهزة اللوحية */}
        <nav
          aria-label="أقسام لوحة الإدارة"
          className="mt-4 flex gap-2 overflow-x-auto pb-1 lg:hidden"
        >
          {allItems.map((i) => {
            const active = tab === i.key;
            return (
              <button
                key={i.key}
                type="button"
                onClick={() => setTab(i.key)}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-black transition ${
                  active
                    ? "border-olive bg-olive text-parchment shadow-sm"
                    : "border-olive/10 bg-white text-ink/65 hover:bg-olive/5"
                }`}
              >
                <span aria-hidden>{i.icon}</span>
                <span>{i.shortLabel}</span>
                {i.badge !== undefined && i.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] leading-4 ${
                      active ? "bg-white text-red-700" : "bg-red-600 text-white"
                    }`}
                  >
                    {i.badge > 99 ? "99+" : i.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-5 grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
          {/* القائمة الجانبية المرتبة على الشاشات الكبيرة */}
          <aside className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
            <nav
              aria-label="قائمة لوحة الإدارة"
              className="rounded-[24px] border border-olive/10 bg-white p-3 shadow-card"
            >
              {groups.map((g, gi) => (
                <div key={g.title} className={gi > 0 ? "mt-3.5 border-t border-olive/10 pt-3.5" : ""}>
                  <p className="flex items-center justify-between px-3 pb-2 text-[11px] font-black tracking-[.12em] text-ink/40">
                    <span>{g.title}</span>
                    {groupBadge(g) > 0 && (
                      <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] leading-4 text-white">
                        {groupBadge(g) > 99 ? "99+" : groupBadge(g)}
                      </span>
                    )}
                  </p>
                  <div className="space-y-1">
                    {g.items.map((i) => {
                      const active = tab === i.key;
                      return (
                        <button
                          key={i.key}
                          type="button"
                          onClick={() => setTab(i.key)}
                          aria-current={active ? "page" : undefined}
                          className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-right text-sm font-black transition ${
                            active
                              ? "bg-olive text-parchment shadow-sm"
                              : "text-ink/65 hover:bg-olive/5 hover:text-olive-dark"
                          }`}
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm ${
                              active ? "bg-white/15" : "bg-olive/7 text-olive"
                            }`}
                            aria-hidden
                          >
                            {i.icon}
                          </span>
                          <span className="flex-1 truncate">{i.label}</span>
                          {i.badge !== undefined && i.badge > 0 && (
                            <span
                              className={`inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-black leading-4 ${
                                active ? "bg-white text-red-700" : "bg-red-600 text-white"
                              }`}
                            >
                              {i.badge > 99 ? "99+" : i.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>

          {/* محتوى القسم النشط */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-[22px] border border-olive/10 bg-white/80 px-5 py-4 shadow-sm">
              <div>
                <p className="text-[11px] font-black tracking-[.14em] text-clay">
                  {currentGroup?.title}
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-bold text-olive-dark sm:text-3xl">
                  {current.label}
                </h2>
                <p className="mt-0.5 text-xs text-ink/55 sm:text-sm">{current.desc}</p>
              </div>
              {current.badge !== undefined && current.badge > 0 && (
                <span className="rounded-full bg-red-50 px-3.5 py-1.5 text-xs font-black text-red-700 ring-1 ring-red-200">
                  {current.badge.toLocaleString("ar")} بانتظار المراجعة
                </span>
              )}
            </div>

            <div className="[&>section:first-child]:mt-5">
              {tab === "overview" && (
                <div className="mt-5">
                  <OverviewTab
                    pending={pending}
                    driveQuota={driveQuota}
                    scopeName={isScoped ? managedUniversityName ?? "جامعتك" : null}
                    onNavigate={setTab}
                  />
                </div>
              )}
              {tab === "content" && <UniversityDirectoryTab />}
              {tab === "submissions" && <SubmissionsTab onReviewed={() => loadPendingCounts(false)} />}
              {tab === "doctors" && <DoctorSubmissionsTab onReviewed={() => loadPendingCounts(false)} />}
              {tab === "reports" && <ReportsTab onResolved={() => loadPendingCounts(false)} />}
              {tab === "members" && <MembersTab />}
              {tab === "log" && <ActivityLogTab />}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
