const isDev = process.env.NODE_ENV !== "production";

let supabaseOrigin = "";
try {
  supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "";
} catch {
  supabaseOrigin = "";
}

// سياسة أمان المحتوى: تسمح فقط بما يحتاجه الموقع (Supabase، رفع Google Drive، معاينات Drive/YouTube).
const csp = [
  "default-src 'self'",
  // Next.js يحقن سكربتات inline للتهيئة؛ unsafe-eval للتطوير فقط
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://img.youtube.com https://i.ytimg.com https://drive.google.com https://*.googleusercontent.com",
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseOrigin} https://www.googleapis.com https://*.supabase.co${isDev ? " ws: http://localhost:*" : ""}`.trim(),
  "frame-src 'self' https://drive.google.com https://docs.google.com https://www.youtube-nocookie.com https://www.youtube.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const longCacheHeader = [
  { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  compress: true,
  images: {
    // تعطيل محسن الصور المدمج لأن Cloudflare Workers لا يشغّل sharp محليًا بدون Cloudflare Images
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "drive.google.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // الأيقونات والشعار ثابتة: تخزين طويل في المتصفح وCloudflare Edge لتقليل الطلبات
      { source: "/push-logo.jpg", headers: longCacheHeader },
      { source: "/favicon.ico", headers: longCacheHeader },
      { source: "/icon-48.png", headers: longCacheHeader },
      { source: "/icon-192.png", headers: longCacheHeader },
      { source: "/apple-touch-icon.png", headers: longCacheHeader },
      // واجهات API لا يجب تخزينها في الكاش المشترك
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
      // معاينة الملف داخل الموقع (iframe من نفس النطاق): نسمح بالتضمين من الموقع نفسه فقط.
      {
        source: "/api/dl/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;

// تفعيل محاكاة بيئة Cloudflare أثناء التطوير المحلي (next dev)
if (process.env.NODE_ENV === "development") {
  import("@opennextjs/cloudflare")
    .then(({ initOpenNextCloudflareForDev }) => initOpenNextCloudflareForDev())
    .catch(() => {});
}
