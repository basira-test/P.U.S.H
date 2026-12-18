import type { Metadata } from "next";
import { Amiri, Tajawal } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { AuthProvider } from "@/components/AuthProvider";
import ProfileGate from "@/components/ProfileGate";
import GeolocationVisitTracker from "@/components/GeolocationVisitTracker";
import SiteVisitTracker from "@/components/SiteVisitTracker";

const amiri = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

const tajawal = Tajawal({
  subsets: ["arabic"],
  weight: ["300", "400", "500", "700", "900"],
  variable: "--font-tajawal",
  display: "swap",
});

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://p-u-s-h-pal.com").replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  verification: { google: "7TKK7d9zp1X964_lYcfsgYxzMDz4d1jNrNLqbgq4MYo" },
  title: { default: "PUSH | مكتبة طلاب الجامعات الفلسطينية", template: "%s | PUSH" },
  description:
    "مكتبة طلابية فلسطينية مجانية للملخصات والامتحانات السابقة والمواد التعليمية، مرتبة حسب الجامعة والمساق لتسهيل الدراسة والوصول إلى المعرفة.",
  keywords: [
    "طلاب الجامعات الفلسطينية",
    "ملخصات جامعية",
    "امتحانات سابقة",
    "مواد تعليمية",
    "مساقات جامعية",
    "مكتبة طلابية",
  ],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/icon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "PUSH | مكتبة طلاب الجامعات الفلسطينية",
    description: "ملخصات جامعية وامتحانات سابقة ومواد تعليمية مجانية، مرتبة حسب الجامعة والمساق.",
    type: "website",
    locale: "ar_PS",
    siteName: "PUSH",
    images: [{ url: "/push-logo.jpg", width: 2048, height: 2048, alt: "شعار منصة PUSH" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PUSH | مكتبة طلاب الجامعات الفلسطينية",
    description: "ملخصات جامعية وامتحانات سابقة ومواد تعليمية مجانية لطلاب الجامعات الفلسطينية.",
    images: ["/push-logo.jpg"],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "PUSH",
      alternateName: "مكتبة طلاب الجامعات الفلسطينية",
      url: SITE_URL,
    },
    {
      "@type": "Organization",
      name: "PUSH",
      url: SITE_URL,
      logo: `${SITE_URL}/icon-192.png`,
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${amiri.variable} ${tajawal.variable}`}>
      <body className="font-body">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <AuthProvider>
          <div id="app-shell">
            <Header />
            <main className="min-h-[70vh]">{children}</main>
            <Footer />
          </div>
          <ProfileGate />
          <GeolocationVisitTracker />
          <SiteVisitTracker />
        </AuthProvider>
      </body>
    </html>
  );
}
