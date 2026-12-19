import Link from "next/link";
import { MATERIAL_TYPE_LABELS } from "@/lib/types";

const SOCIAL_LINKS = [
  {
    name: "إنستغرام",
    href: "https://www.instagram.com/push.edu.ps",
    btnClass:
      "bg-gradient-to-l from-[#E1306C]/25 via-[#C13584]/20 to-[#F77737]/20 text-[#fbcfe8] ring-1 ring-[#E1306C]/45 hover:from-[#E1306C]/35 hover:via-[#C13584]/30 hover:to-[#F77737]/30 hover:text-white",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    name: "فيسبوك",
    href: "https://www.facebook.com/share/1JPa2s7XQ1/",
    btnClass:
      "bg-[#1877F2]/20 text-[#93c5fd] ring-1 ring-[#1877F2]/45 hover:bg-[#1877F2]/30 hover:text-white",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H7.9v3h2.6V21h3z" />
      </svg>
    ),
  },
  {
    name: "واتساب",
    href: "https://wa.me/972568081719",
    btnClass:
      "bg-[#25D366]/20 text-[#a7f3c5] ring-1 ring-[#25D366]/40 hover:bg-[#25D366]/30 hover:text-white",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        <path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.49 0 .14 5.34.14 11.91c0 2.1.55 4.15 1.59 5.96L0 24l6.31-1.65a11.9 11.9 0 0 0 5.74 1.46h.01c6.57 0 11.92-5.34 11.92-11.91 0-3.18-1.24-6.17-3.46-8.42ZM12.06 21.8h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.84 9.84 0 0 1-1.52-5.26c0-5.45 4.44-9.89 9.91-9.89 2.65 0 5.14 1.03 7.01 2.9a9.83 9.83 0 0 1 2.9 7c0 5.45-4.44 9.88-9.91 9.88Zm5.43-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
      </svg>
    ),
  },
];

export default function Footer() {
  return (
    <footer className="mt-10 bg-olive-dark text-parchment/80">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <div dir="ltr" className="font-display text-2xl font-bold tracking-[.16em] text-parchment">
              PUSH
            </div>
            <p className="mt-4 max-w-md text-sm leading-7 text-parchment/60">
              مبادرة طلابية تطوعية تجمع المعرفة الجامعية الفلسطينية في مكان واحد، لتكون المعلومة أقرب
              والطريق أوضح.
            </p>
            <div className="mt-5">
              <p className="text-xs font-bold text-parchment/50">تواصل وتابعنا على</p>
              <ul className="mt-3 flex flex-wrap items-center gap-3">
                {SOCIAL_LINKS.map((s) => (
                  <li key={s.name}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`التواصل مع PUSH عبر ${s.name}`}
                      title={s.name}
                      className={`flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition ${s.btnClass}`}
                    >
                      {s.icon}
                      <span>{s.name}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-3">
                <a
                  href="mailto:support@p-u-s-h-pal.com"
                  aria-label="مراسلة دعم PUSH عبر البريد الإلكتروني"
                  title="البريد الإلكتروني للدعم"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-amber-400/15 px-4 text-sm font-bold text-amber-200 ring-1 ring-amber-400/40 transition hover:bg-amber-400/25 hover:text-white"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
                    <path d="m3.5 6.5 8.5 6.5 8.5-6.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span dir="ltr">support@p-u-s-h-pal.com</span>
                </a>
              </div>
            </div>
          </div>

          <div>
            <p className="font-bold text-parchment">تصفّح</p>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm text-parchment/60">
              <li>
                <Link href="/browse" prefetch={false} className="hover:text-parchment">
                  كل المكتبة
                </Link>
              </li>
              {Object.entries(MATERIAL_TYPE_LABELS).map(([k, l]) => (
                <li key={k}>
                  <Link href={`/browse?type=${k}`} prefetch={false} className="hover:text-parchment">
                    {l}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/doctors" prefetch={false} className="hover:text-parchment">
                  دليل الدكاترة
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="font-bold text-parchment">عن PUSH</p>
            <p className="mt-4 text-sm leading-7 text-parchment/60">
              المحتوى يساهم به طلاب وخريجون، ونرحّب بأي إضافة أو تصحيح يساعد المجتمع الطلابي.
            </p>
            <ul className="mt-4 flex flex-col gap-2 text-sm text-parchment/60">
              <li>
                <Link href="/terms" prefetch={false} className="hover:text-parchment underline underline-offset-4">
                  شروط الاستخدام والخصوصية وحقوق النشر
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-parchment/40 sm:flex-row sm:items-center sm:justify-between">
          <span>Palestine University Students Hub — عمل تطوعي غير ربحي</span>
          <span>© {new Date().getFullYear()} PUSH</span>
        </div>

        <div className="mt-5 text-center text-sm text-parchment/50">
          تصميم وتطوير{" "}
          <a
            href="https://ahmad-eideh-portfolio.vercel.app/"
            target="_blank"
            rel="noreferrer"
            className="font-black text-blue-400 transition hover:text-blue-300"
          >
            أحمد كامل عيده
          </a>{" "}
          <span className="mx-1 text-parchment/25">·</span> برعاية{" "}
          <span className="font-bold text-parchment/70">مجتمع PPU.PDF</span>
        </div>
      </div>
    </footer>
  );
}