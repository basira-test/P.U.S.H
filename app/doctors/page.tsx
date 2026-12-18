import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { searchDoctors } from "@/lib/data";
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

export default async function DoctorsPage({ searchParams: searchParamsPromise }: Props) {
  const searchParams = await searchParamsPromise;
  let doctors: Awaited<ReturnType<typeof searchDoctors>> = [];
  let errored = false;
  try {
    doctors = await searchDoctors({
      q: searchParams.q,
      universityId: searchParams.university,
    });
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

        {!errored && doctors.length === 0 && (
          <div className="mt-5 rounded-3xl border border-olive/10 bg-white p-12 text-center shadow-card">
            <div className="mx-auto h-10 w-10 rounded-2xl bg-olive/8" />
            <h2 className="mt-4 font-display text-2xl font-bold text-olive-dark">
              لا توجد نتائج مطابقة
            </h2>
            <p className="mt-2 text-sm text-ink/50">
              جرّب تعديل البحث أو إزالة الفلاتر، أو كن أول من يضيف هذا الدكتور.
            </p>
          </div>
        )}

        {doctors.length > 0 && <DoctorGrid doctors={doctors} />}
      </div>
    </div>
  );
}
