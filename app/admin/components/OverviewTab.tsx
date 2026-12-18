"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { authFetch } from "@/lib/authFetch";
import { ACTIVITY_ACTION_LABELS, MATERIAL_TYPE_LABELS, type MaterialType } from "@/lib/types";
import { ROLE_LABELS, type UserRole } from "@/lib/roles";
import { formatBytes } from "@/lib/uploadLimits";
import type { DriveQuotaInfo } from "@/lib/types";

export type AdminTabKey =
  | "overview"
  | "submissions"
  | "doctors"
  | "reports"
  | "content"
  | "members"
  | "log";

interface VisitStats {
  today: number;
  today_members: number;
  today_guests: number;
  yesterday: number;
  total: number;
  total_members: number;
  total_guests: number;
  since: string | null;
  days: { day: string; visits: number }[];
}

interface Overview {
  visits: VisitStats | null;
  visitsUnavailable: boolean;
  scoped: boolean;
  totals: {
    materials: number;
    courses: number;
    universities: number;
    doctors: number;
    members: number;
    downloads: number;
  };
  week: { materials: number; members: number };
  attention: { unverifiedMaterials: number; incompleteProfiles: number };
  roles: Record<UserRole, number> | null;
  topMaterials: { id: string; title_ar: string; type: string; downloads: number; course_name: string | null }[];
  recentActivity: {
    id: string;
    actor_name: string | null;
    actor_email: string | null;
    action: string;
    title_ar: string | null;
    created_at: string;
  }[];
}

const n = (v: number) => v.toLocaleString("ar");

export default function OverviewTab({
  pending,
  driveQuota,
  scopeName,
  onNavigate,
}: {
  pending: { submissions: number; doctorSubmissions: number; reports: number; total: number };
  driveQuota: DriveQuotaInfo | null;
  scopeName: string | null;
  onNavigate: (tab: AdminTabKey) => void;
}) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [driveCheck, setDriveCheck] = useState<null | {
    mode: string;
    uploadMode?: string;
    accountEmail: string | null;
    folderName: string | null;
    folderOwnerEmail: string | null;
    inSharedDrive: boolean;
    canWrite: boolean | null;
    publicEditAccess?: boolean | null;
    error: string | null;
  }>(null);
  const [checkingDrive, setCheckingDrive] = useState(false);

  async function runDriveCheck() {
    setCheckingDrive(true);
    try {
      const r = await authFetch("/api/admin/drive-check");
      setDriveCheck(
        r.ok
          ? await r.json()
          : {
              mode: "?",
              uploadMode: "unconfigured",
              accountEmail: null,
              folderName: null,
              folderOwnerEmail: null,
              inSharedDrive: false,
              canWrite: null,
              error: "تعذر تنفيذ الفحص",
            }
      );
    } catch {
      setDriveCheck(null);
    }
    setCheckingDrive(false);
  }

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const r = await authFetch("/api/admin/overview");
      if (r.ok) setData(await r.json());
      else setError(true);
    } catch {
      setError(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const queue: { key: AdminTabKey; label: string; hint: string; count: number }[] = [
    { key: "submissions", label: "مساهمات معلقة", hint: "مواد ومساقات مقترحة", count: pending.submissions },
    { key: "doctors", label: "طلبات الدكاترة", hint: "إضافة وتعديل بيانات", count: pending.doctorSubmissions },
    { key: "reports", label: "بلاغات مفتوحة", hint: "روابط معطلة ومخالفات", count: pending.reports },
  ];

  const kpis = data
    ? [
        { label: "المواد", value: data.totals.materials, sub: `+${n(data.week.materials)} هذا الأسبوع`, tab: "content" as AdminTabKey },
        { label: "المساقات", value: data.totals.courses, tab: "content" as AdminTabKey },
        ...(data.scoped ? [] : [{ label: "الجامعات", value: data.totals.universities, tab: "content" as AdminTabKey }]),
        { label: "الدكاترة", value: data.totals.doctors, tab: "doctors" as AdminTabKey },
        { label: "الأعضاء", value: data.totals.members, sub: `+${n(data.week.members)} هذا الأسبوع`, tab: "members" as AdminTabKey },
        { label: "التنزيلات", value: data.totals.downloads },
      ]
    : [];

  const rolesTotal = data?.roles ? Object.values(data.roles).reduce((a, b) => a + b, 0) || 1 : 1;

  return (
    <div className="space-y-5">
      {/* 1) صندوق المهام العاجلة */}
      <section className="rounded-[26px] border border-olive/10 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-bold text-olive-dark">يحتاج إجراءً الآن</h3>
            <p className="text-xs text-ink/45">اضغط على أي بطاقة للانتقال مباشرة إلى صندوق المراجعة</p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-black ${
              pending.total > 0 ? "bg-red-50 text-red-700 ring-1 ring-red-200" : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
            }`}
          >
            {pending.total > 0 ? `${n(pending.total)} طلب معلّق` : "كل شيء مُراجَع ✓"}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {queue.map((q) => (
            <button
              key={q.key}
              type="button"
              onClick={() => onNavigate(q.key)}
              className={`group rounded-2xl border p-4 text-right transition hover:-translate-y-0.5 hover:shadow-card ${
                q.count > 0 ? "border-red-200 bg-red-50/60" : "border-olive/10 bg-[#fbfaf7]"
              }`}
            >
              <div className="flex items-baseline justify-between">
                <p className={`font-display text-3xl font-bold ${q.count > 0 ? "text-red-700" : "text-olive-dark"}`}>
                  {n(q.count)}
                </p>
                <span className="text-xs font-black text-ink/30 transition group-hover:-translate-x-0.5 group-hover:text-olive-dark">
                  فتح ←
                </span>
              </div>
              <p className="mt-1 text-sm font-black text-olive-dark">{q.label}</p>
              <p className="mt-0.5 text-xs text-ink/45">{q.hint}</p>
            </button>
          ))}
        </div>

        {data && (data.attention.unverifiedMaterials > 0 || data.attention.incompleteProfiles > 0) && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-olive/10 pt-3">
            {data.attention.unverifiedMaterials > 0 && (
              <button
                type="button"
                onClick={() => onNavigate("content")}
                className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
              >
                • {n(data.attention.unverifiedMaterials)} مادة غير موثّقة
              </button>
            )}
            {data.attention.incompleteProfiles > 0 && (
              <button
                type="button"
                onClick={() => onNavigate("members")}
                className="rounded-full bg-olive/7 px-3 py-1 text-xs font-bold text-olive-dark hover:bg-olive/15"
              >
                • {n(data.attention.incompleteProfiles)} عضو لم يكمل بياناته
              </button>
            )}
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-2xl bg-clay/5 p-4 text-center text-sm font-bold text-clay-dark">
          تعذر تحميل ملخص اللوحة.
          <button type="button" onClick={load} className="mr-2 underline">
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* 2) مؤشرات المنصة */}
      <section>
        <div className="mb-2.5 flex items-center justify-between px-1">
          <h3 className="font-display text-lg font-bold text-olive-dark">
            {scopeName ? `أرقام ${scopeName}` : "مؤشرات المنصة"}
          </h3>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="rounded-xl border border-olive/10 bg-white px-3 py-1 text-xs font-black text-ink/55 hover:bg-olive/5 hover:text-olive-dark disabled:opacity-50"
          >
            {loading ? "جارٍ التحديث..." : "تحديث ↻"}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {loading && !data
            ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl border border-olive/10 bg-white" />
              ))
            : kpis.map((k) => {
                const body = (
                  <>
                    <p className="text-xs font-black text-ink/45">{k.label}</p>
                    <p className="mt-1 font-display text-3xl font-bold text-olive-dark">{n(k.value)}</p>
                    {k.sub && <p className="mt-0.5 text-[11px] font-bold text-olive/70">{k.sub}</p>}
                  </>
                );
                return k.tab ? (
                  <button
                    key={k.label}
                    type="button"
                    onClick={() => onNavigate(k.tab!)}
                    className="rounded-2xl border border-olive/10 bg-white p-4 text-right shadow-card transition hover:-translate-y-0.5 hover:border-olive/25"
                  >
                    {body}
                  </button>
                ) : (
                  <div key={k.label} className="rounded-2xl border border-olive/10 bg-white p-4 shadow-card">
                    {body}
                  </div>
                );
              })}
        </div>
      </section>

      {/* 3) زيارات الموقع (للمالك فقط) */}
      {data?.visitsUnavailable && (
        <div className="rounded-2xl bg-amber-50 p-4 text-sm font-bold leading-6 text-amber-900">
          عدّاد الزيارات غير مفعّل بعد: شغّل ترحيل 2026-11-03-site-visits.sql في Supabase.
        </div>
      )}
      {data?.visits && (
        <section className="rounded-[26px] border border-olive/10 bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-bold text-olive-dark">زيارات الموقع</h3>
              <p className="text-xs text-ink/45">
                زيارة واحدة لكل متصفح يوميًا (يتجدد العدّ منتصف الليل بتوقيت فلسطين)
              </p>
            </div>
            {data.visits.since && (
              <span className="rounded-full bg-olive/7 px-3 py-1 text-[11px] font-bold text-ink/55">
                منذ {new Date(data.visits.since + "T00:00:00").toLocaleDateString("ar")}
              </span>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-olive/10 bg-[#fbfaf7] p-4">
              <p className="text-xs font-black text-ink/45">زيارات اليوم</p>
              <p className="mt-1 font-display text-3xl font-bold text-olive-dark">{n(data.visits.today)}</p>
              <p className="mt-1 text-[11px] font-bold text-olive/75">
                {n(data.visits.today_members)} أعضاء · {n(data.visits.today_guests)} زوار
              </p>
              <p className="mt-0.5 text-[11px] text-ink/40">أمس: {n(data.visits.yesterday)}</p>
            </div>
            <div className="rounded-2xl border border-olive/10 bg-[#fbfaf7] p-4">
              <p className="text-xs font-black text-ink/45">إجمالي الزيارات</p>
              <p className="mt-1 font-display text-3xl font-bold text-olive-dark">{n(data.visits.total)}</p>
              <p className="mt-1 text-[11px] font-bold text-olive/75">
                {n(data.visits.total_members)} أعضاء · {n(data.visits.total_guests)} زوار
              </p>
            </div>
            <div className="rounded-2xl border border-olive/10 bg-[#fbfaf7] p-4">
              <p className="text-xs font-black text-ink/45">آخر 14 يومًا</p>
              {(() => {
                const max = Math.max(1, ...data.visits.days.map((d) => d.visits));
                return (
                  <div className="mt-3 flex h-14 items-end gap-1" dir="ltr">
                    {data.visits.days.map((d) => (
                      <div
                        key={d.day}
                        title={`${d.day}: ${d.visits}`}
                        className="flex-1 rounded-t bg-olive/75 transition hover:bg-olive"
                        style={{ height: `${Math.max(d.visits ? 8 : 3, Math.round((d.visits / max) * 100))}%` }}
                      />
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </section>
      )}

      {/* 4) الأكثر تنزيلًا + آخر النشاط */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[26px] border border-olive/10 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-bold text-olive-dark">الأكثر تنزيلًا</h3>
            <button
              type="button"
              onClick={() => onNavigate("content")}
              className="text-xs font-black text-clay hover:underline"
            >
              إدارة المحتوى
            </button>
          </div>
          <div className="mt-3.5 space-y-2">
            {(data?.topMaterials ?? []).map((m, i) => (
              <Link
                key={m.id}
                href={`/material/${m.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-2xl border border-olive/10 bg-[#fbfaf7] p-3 transition hover:bg-olive/5"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-olive text-xs font-black text-parchment">
                  {n(i + 1)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-olive-dark">{m.title_ar}</span>
                  <span className="block truncate text-xs text-ink/45">
                    {MATERIAL_TYPE_LABELS[m.type as MaterialType] ?? m.type}
                    {m.course_name ? ` · ${m.course_name}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-black text-clay">{n(m.downloads)} ⬇</span>
              </Link>
            ))}
            {data && data.topMaterials.length === 0 && (
              <p className="rounded-2xl border border-dashed border-olive/15 p-8 text-center text-sm text-ink/40">
                لا توجد بيانات تنزيل بعد.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-[26px] border border-olive/10 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-bold text-olive-dark">آخر النشاط</h3>
            <button
              type="button"
              onClick={() => onNavigate("log")}
              className="text-xs font-black text-clay hover:underline"
            >
              عرض السجل كاملًا
            </button>
          </div>
          <div className="mt-3.5 space-y-2">
            {(data?.recentActivity ?? []).slice(0, 5).map((a) => (
              <div key={a.id} className="rounded-2xl border border-olive/10 bg-[#fbfaf7] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-bold text-olive-dark">
                    {a.actor_name || a.actor_email || "مستخدم محذوف"}
                  </p>
                  <span className="shrink-0 text-[11px] text-ink/35">
                    {new Date(a.created_at).toLocaleDateString("ar")}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-ink/55">
                  {ACTIVITY_ACTION_LABELS[a.action] || a.action}
                  {a.title_ar ? ` · ${a.title_ar}` : ""}
                </p>
              </div>
            ))}
            {data && data.recentActivity.length === 0 && (
              <p className="rounded-2xl border border-dashed border-olive/15 p-8 text-center text-sm text-ink/40">
                لا يوجد نشاط مسجّل بعد.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* 5) توزيع الأعضاء + التخزين وصحة Drive (للمسؤول العام والمالك) */}
      {data?.roles && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-[26px] border border-olive/10 bg-white p-5 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-olive-dark">توزيع الأعضاء</h3>
              <button
                type="button"
                onClick={() => onNavigate("members")}
                className="text-xs font-black text-clay hover:underline"
              >
                إدارة الأعضاء
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {(["owner", "admin", "uni_admin", "user"] as UserRole[]).map((r) => {
                const count = data.roles![r];
                const pct = Math.round((count / rolesTotal) * 100);
                return (
                  <div key={r}>
                    <div className="flex justify-between text-xs font-bold text-ink/60">
                      <span>{ROLE_LABELS[r]}</span>
                      <span>
                        {n(count)} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-olive/10">
                      <div className="h-full rounded-full bg-olive" style={{ width: `${Math.max(pct, count ? 3 : 0)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-[26px] border border-olive/10 bg-white p-5 shadow-card">
            <h3 className="font-display text-xl font-bold text-olive-dark">التخزين (Google Drive)</h3>
            {driveQuota ? (
              driveQuota.unavailableReason === "service_account" || driveQuota.unavailableReason === "drive_file_scope" ? (
                <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-900">
                  لا يمكن قياس حصة المالك بأمان عبر صلاحية drive.file؛ لا يعني ظهور 0 B أن مساحة الرفع متاحة. فشل القياس لا يمنع الرفع.
                </p>
              ) : (
                <div className="mt-3">
                  <p className="text-sm font-bold text-olive-dark">
                    {formatBytes(driveQuota.usage)}
                    {driveQuota.limit ? ` من ${formatBytes(driveQuota.limit)}` : ""}
                  </p>
                  {driveQuota.percentUsed !== null && (
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-olive/10">
                      <div
                        className={`h-full rounded-full ${driveQuota.isNearLimit ? "bg-red-500" : "bg-olive"}`}
                        style={{ width: `${Math.min(100, driveQuota.percentUsed)}%` }}
                      />
                    </div>
                  )}
                  <p className={`mt-2 text-xs font-bold ${driveQuota.isNearLimit ? "text-red-700" : "text-ink/45"}`}>
                    {driveQuota.isNearLimit
                      ? "⚠️ اقتربت المساحة من الحد الأقصى — احذف ملفات غير لازمة أو وسّع المساحة."
                      : "المساحة ضمن الحد الآمن."}
                  </p>
                </div>
              )
            ) : (
              <p className="mt-3 text-xs text-ink/45">اضغط الزر أدناه للتحقق من اتصال مجلد Google Drive.</p>
            )}

            <div className="mt-4 border-t border-olive/10 pt-4">
              <button
                type="button"
                onClick={runDriveCheck}
                disabled={checkingDrive}
                className="rounded-xl bg-olive px-4 py-2 text-xs font-black text-parchment transition hover:bg-olive-dark disabled:opacity-50"
              >
                {checkingDrive ? "جارٍ الفحص..." : "فحص إعدادات الرفع إلى Drive"}
              </button>
              {driveCheck && (
                <dl className="mt-3 space-y-1.5 text-xs text-ink/70" dir="rtl">
                  <div>
                    <dt className="inline font-black">الوضع: </dt>
                    <dd className="inline">
                      {driveCheck.mode === "split"
                        ? "وضع منفصل: حساب الخدمة للقراءة والإدارة + OAuth للرفع"
                        : driveCheck.mode === "oauth"
                        ? "حساب Google (OAuth)"
                        : driveCheck.mode === "service_account"
                        ? "حساب خدمة (Service Account)"
                        : driveCheck.mode}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-black">الحساب: </dt>
                    <dd className="inline" dir="ltr">
                      {driveCheck.accountEmail ?? "غير معروف"}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-black">المجلد: </dt>
                    <dd className="inline">{driveCheck.folderName ?? "غير ظاهر للحساب"}</dd>
                  </div>
                  <p
                    className={`rounded-xl p-2.5 font-black ${
                      driveCheck.canWrite ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"
                    }`}
                  >
                    {driveCheck.canWrite
                      ? "✓ الحساب يملك صلاحية الكتابة في مجلد الموقع."
                      : `✗ ${driveCheck.error ?? "تعذر التأكد من الصلاحية"}`}
                  </p>
                  <p
                    className={`rounded-xl p-2.5 font-black ${
                      driveCheck.publicEditAccess ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {driveCheck.publicEditAccess
                      ? "⚠️ خطر: المجلد مفتوح للتعديل لأي شخص معه الرابط."
                      : "✓ لا يوجد وصول عام بالتعديل على المجلد."}
                  </p>
                </dl>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
