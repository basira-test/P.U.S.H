# دليل نشر منصة PUSH على Cloudflare Workers

تم تجهيز المشروع للعمل على **Cloudflare Workers** باستخدام المحوّل الرسمي `@opennextjs/cloudflare` (البديل المعتمد من Cloudflare لـ Next.js App Router وNode.js runtime).

## 1. المتطلبات

- **Node.js 22.12+** (تم تحديدها في `package.json` ضمن `engines`).
- حساب Cloudflare مع تفعيل **Workers** (الباقة المجانية كافية للبدء دون الحاجة لـ R2).

## 2. النشر التلقائي من GitHub عبر Cloudflare Dashboard (المُوصى به)

1. ارفع المشروع إلى مستودع GitHub.
2. افتح لوحة تحكم Cloudflare ← **Workers & Pages** ← **Create** ← **Import a repository**.
3. اختر المستودع واضبط إعدادات البناء كالتالي:
   - **Build command**: `npm run cf:build`
   - **Deploy command**: `npx wrangler deploy`
   - **Node version** (ضمن Build environment variables): `NODE_VERSION=22`
4. أضف **متغيرات البناء (Build variables)** المطلوبة أثناء `next build`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` (رابط موقعك على Cloudflare أو النطاق المخصص، مثل `https://push.example.com`)
5. أضف **متغيرات التشغيل والأسرار (Runtime Secrets & Variables)** في إعدادات الـ Worker (Settings ← Variables and Secrets):
   - **أساسية**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OWNER_EMAIL`
   - **Google Drive**: `GOOGLE_DRIVE_FOLDER_ID`, `GOOGLE_DRIVE_UPLOAD_FOLDER_ID`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`
   - **واتساب + Gemini (اختياري)**: `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_BOT_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `GEMINI_API_KEY`, `GEMINI_MODEL`

> ملاحظة: تم تفعيل `"keep_vars": true` في `wrangler.jsonc` حتى لا تُحذف المتغيرات المضبوطة من لوحة Cloudflare عند عمليات النشر اللاحقة.

## 3. النشر اليدوي أو المعاينة المحلية عبر CLI

```bash
# 1) تثبيت الحزم
npm ci

# 2) للمعاينة المحلية بمحرك Cloudflare (workerd)
# انسخ .env.example إلى .dev.vars واملأ القيم المحلية
cp .env.example .dev.vars
npm run preview

# 3) تسجيل الدخول والنشر مباشرة إلى Cloudflare Workers
npx wrangler login
npm run deploy
```

## 4. خطوات مهمة بعد النشر

1. **Supabase Auth**: افتح **Authentication → URL Configuration** في لوحة Supabase وأضف نطاق Cloudflare الجديد إلى:
   - **Site URL**: `https://your-cloudflare-domain`
   - **Redirect URLs**: `https://your-cloudflare-domain/auth/callback`
2. **فحص الفهرسة والروابط**: تأكد أن الروابط التالية تعمل وتعرض نطاقك الجديد:
   - `/robots.txt`
   - `/sitemap.xml`
3. **حجم حزمة Worker (مهم للباقة المجانية)**:
   - الحد الأقصى لحزمة Worker المضغوطة هو **3 MiB** في الباقة المجانية و**10 MiB** في الباقة المدفوعة (Workers Paid).
4. **كاش ISR عبر Cloudflare R2 (اختياري)**:
   - افتراضيًا يعمل المشروع بدون R2 على الباقة المجانية. إذا أردت تفعيل كاش ISR الدائم عبر R2، أنشئ Bucket باسم `push-next-inc-cache` وأزل التعليق عن قسم `r2_buckets` في `wrangler.jsonc` وعن `r2IncrementalCache` في `open-next.config.ts`.
