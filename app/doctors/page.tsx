import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getDoctorsPage } from "@/lib/data";
import DoctorFilters from "@/components/DoctorFilters";
import DoctorGrid from "@/components/DoctorGrid";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "دليل الدكاترة في الجامعات الفلسطينية",
  description:
    "البريد الإلكتروني الجامعي، موقع المكتب، والمساقات التي يدرّسها أعضاء الهيئة التدريسية في الجامعات الفلسطينية.",
  alternates: { canonical: "/doctors" },
  openGraph: {
    title: "دليل ومعلومات الدكاترة | PUSH",
    description:
      "البريد الإلكتروني الجامعي، موقع المكتب، والمساقات التي يدرّسها الدكاترة في الجامعات الفلسطينية.",
  },
};

interface Props {
  searchParams: Promise<{ q?: string; university?: string }>;
}

const INITIAL_LIMIT = 24;

export default async function DoctorsPage({ searchParams: searchParamsPromise }: Props) {
  const searchParams = await searchParamsPromise;
  const q = searchParams.q?.trim() ?? "";
  const universityId = searchParams.university?.trim() ?? "";

  let initialDoctors: Awaited<ReturnType<typeof getDoctorsPage>>["items"] = [];
  let initialTotal = 0;
  let errored = false;

  try {
    // جلب أول 24 دكتور فقط على الخادم لتفادي استهلاك المعالج (Cloudflare Error 1102)
    const res = await getDoctorsPage({
      q: q || undefined,
      universityId: universityId || undefined,
      offset: 0,
      limit: INITIAL_LIMIT,
    });
    initialDoctors = res.items;
    initialTotal = res.total;
  } catch {
    errored = true;
  }

  return (
    <div className="min-h-screen bg-[#f7f5ef]">
      <section className="border-b border-olive/10 bg-[#eef1e9]">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <span className="text-xs font-bold tracking-widest text-clay">الدكاترة</span>
              <h1 className="mt-2 font-display text-4xl font-bold text-olive-dark sm:text-5xl">
                معلومات الدكاترة
              </h1>
              <p className="mt-3 text-sm leading-7 text-ink/55 sm:text-base">
                البريد الإلكتروني، المساقات، وموقع المكتب لكل دكتور — ابحث باسم الدكتور أو باسم
                المساق الذي يدرّسه.
              </p>
            </div>
            <Link
              href="/doctors/submit"
              prefetch={false}
              className="inline-flex shrink-0 rounded-full bg-clay px-5 py-3 text-sm font-black text-parchment shadow-card transition hover:-translate-y-0.5"
            >
              + إضافة معلومات دكتور
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <Suspense fallback={null}>
          <DoctorFilters />
        </Suspense>

        {errored && (
          <div className="mt-5 rounded-2xl border border-clay/20 bg-clay/5 p-5 text-sm leading-7 text-clay-dark">
            تعذّر تحميل بيانات الدكاترة في الوقت الحالي. يرجى إعادة المحاولة بعد قليل.
          </div>
        )}

        {!errored && (
          <DoctorGrid
            initialDoctors={initialDoctors}
            initialTotal={initialTotal}
            query={q}
            universityId={universityId}
          />
        )}
      </div>
    </div>
  );
}
