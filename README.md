# PUSH — Palestine University Students Hub

منصة طلابية تجمع الملخصات والامتحانات والملفات وفيديوهات الشرح لطلاب الجامعات الفلسطينية، مع حسابات Google ومساهمات تتم مراجعتها قبل النشر.

## التقنية  : 

- Next.js 14 (App Router) + TypeScript + Tailwind CSS
- Supabase Auth (PKCE Flow) + PostgreSQL + Row Level Security
- Google OAuth للحسابات
- رفع مباشر قابل للاستئناف (Resumable Upload) إلى Google Drive عبر REST API بدون مكتبات ضخمة
- Vercel للاستضافة

## إعداد Supabase

> **الهيكل: جامعة ← مساق ← منشورات (بدون كليات).**
> - قاعدة جديدة: نفّذ **كامل ملف `supabase/schema.sql`**.
> - قاعدة قائمة: نفّذ ملفات الترحيل في `supabase/migrations/` بالترتيب:
>   1. `supabase/migrations/2026-10-13-remove-faculties.sql` (إذا كانت القاعدة قديمة وتحتوي على جدول `faculties`)
>   2. `supabase/migrations/2026-10-15-security-and-features.sql` (لتحديثات الأمان، الفهارس، تطبيع البحث العربي، الإشعارات، والبلاغات)
>   3. `supabase/migrations/2026-10-16-profile-contact-info.sql` (حقول الهاتف والواتساب والجامعة الإلزامية في الملف الشخصي)
>   5. `supabase/migrations/2026-10-18-security-hardening.sql` (حصص الرفع، التصويت الذري، حدود الأطوال، تقوية الصلاحيات) — **إلزامي**
   4. `supabase/migrations/2026-10-17-university-admin-role.sql` (دور «مسؤول الجامعة» وربط سجل النشاط بالجامعة) — **إلزامي قبل نشر هذا الإصدار**

### الأدوار والصلاحيات

| الدور | النطاق | الصلاحيات |
|---|---|---|
| **المالك** `owner` | كل الجامعات | كل الصلاحيات، ولا يملك أحد صلاحية عليه |
| **المسؤول** `admin` | كل الجامعات | كل الصلاحيات، لكن لا صلاحية له على المالك |
| **مسؤول (اسم الجامعة)** `uni_admin` | جامعته فقط | يرى أعضاء جامعته وطلباتها (مساهمات، دكاترة، بلاغات، سجل) ويدير مساقاتها ومواردها. لا يعدّل صلاحيات أحد ولا يحذف حسابات ولا يضيف/يعدّل/يحذف الجامعات |
| **مستخدم** `user` | — | لا وصول للوحة الإدارة |

- تعيين مسؤول جامعة: من «الأعضاء والصلاحيات» اختر «مسؤول جامعة» للعضو (تُؤخذ جامعته من ملفه الشخصي) — متاح للمالك والمسؤول العادي فقط.
- نطاق مسؤول الجامعة محفوظ في `profiles.managed_university_id` (منفصل عن `university_id` الذي يختاره الطالب)، فلا يستطيع توسيع نطاقه بتغيير جامعته.
- كل التقييد يتم على السيرفر في `app/api/admin/*` عبر `requireStaff()` — وليس في الواجهة فقط.

لتعيين بريد المالك الأساسي في قاعدة البيانات أيضًا (اختياري بجانب متغير البيئة `OWNER_EMAIL`):

```sql
insert into public.app_settings(key, value)
values ('owner_email', 'your-owner-email@example.com')
on conflict (key) do update set value = excluded.value;
```

### تفعيل Google Auth

من لوحة تحكم Supabase:
1. Authentication → Providers → Google → فعّل Google.
2. أضف بيانات OAuth الخاصة بتطبيق Google.
3. أضف رابط إعادة التوجيه الخاص بالمشروع:
   - في الإنتاج: `https://YOUR-DOMAIN.com/auth/callback`
   - محليًا: `http://localhost:3000/auth/callback`

## متغيرات البيئة

انسخ ملف `.env.example` إلى `.env.local` واضبط المتغيرات التالية:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...

# بريد المالك الأساسي للمنصة (أو عدة عناوين مفصولة بفاصلة)
OWNER_EMAIL=your-owner-email@example.com

# رابط الموقع العام (لـ Sitemap و OpenGraph)
NEXT_PUBLIC_SITE_URL=https://your-domain.vercel.app

# Google Drive: حساب الخدمة للقراءة/الإدارة القديمة، OAuth للرفع الجديد
GOOGLE_DRIVE_FOLDER_ID=1AbCDEfGhIjKlMnOpQrStUvWxYz
GOOGLE_DRIVE_UPLOAD_FOLDER_ID=...
GOOGLE_SERVICE_ACCOUNT_EMAIL=...
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY=...
GOOGLE_OAUTH_CLIENT_ID=...
GOOGLE_OAUTH_CLIENT_SECRET=...
GOOGLE_OAUTH_REFRESH_TOKEN=...
```

> **إعداد Google Drive بنمط split:** أنشئ مجلد رفع جديدًا بحساب Google الذي يستخدم OAuth، واضبط `GOOGLE_DRIVE_UPLOAD_FOLDER_ID` عليه. استخدم OAuth scope المحدود `https://www.googleapis.com/auth/drive.file` لإنشاء الملفات الجديدة؛ لا تستخدم المجلد القديم كوجهة رفع. أبقِ `GOOGLE_DRIVE_FOLDER_ID` للمجلد القديم، واجعل حساب الخدمة الاعتماد الافتراضي للقراءة والتنزيل والإدارة. شارك مجلد الرفع الجديد مع بريد `GOOGLE_SERVICE_ACCOUNT_EMAIL` بصلاحية **محرر (Writer/Editor)** لكي يتمكن من التحقق من الملفات وقراءتها ومشاركتها. مجلد الرفع يجب أن يكون مرئيًا وقابلًا للكتابة لحساب OAuth. حصة التخزين لا تُستنتج من حصة حساب الخدمة؛ عند منع Google قياسها بسبب نطاق `drive.file` تظهر «غير متاحة» ولا تمنع الرفع.
## أبرز ميزات الأمان وجودة المحتوى

- **التحقق الصارم من الروابط (`validateLink`)**: قبول روابط `https://` الموثوقة فقط ومنع `javascript:` و`data:` والروابط المحلية في كل مسارات الإدخال والعرض.
- **حماية رفع الملفات**: قائمة سماح للامتدادات والـ MIME Types الأكاديمية (PDF، Office، الصور، والملفات المضغوطة) مع فحص نوع الملف الفعلي من Google Drive عند الإنهاء وحذف أي ملف مخالف أو مرفوض تلقائيًا.
- **إفصاح Drive للمساهمين**: قد يصبح الملف قابلًا للمشاهدة لمن يملك رابط Drive أثناء انتظار المراجعة، مع أن ظهوره في مكتبة الموقع العامة لا يحدث إلا بعد موافقة الإدارة؛ يظهر هذا التنبيه قبل أداة الرفع في الواجهة وسياسة الخصوصية.
- **استئناف الرفع التلقائي**: حفظ جلسة الرفع في `localStorage` لاستئناف رفع الملفات الكبيرة من نفس النقطة حتى بعد إغلاق الصفحة.
- **مراجعة غنية وذرّية (Atomic Review)**: معاينة مدمجة للملف والفيديو في لوحة الإدارة، كشف تلقائي لتكرار العناوين، إمكانية تعديل البيانات قبل القبول، قبول جماعي، وأسباب رفض جاهزة مع إرسال إشعارات فورية للمساهم.
- **حماية ما بعد القبول**: يستطيع صاحب المادة خلال 6 ساعات تعديل العنوان والوصف مباشرة، بينما يتحول أي تغيير في رابط الملف إلى «تعديل معلّق» يمر بمراجعة الإدارة.

## تشغيل المشروع والاختبارات

```bash
npm install
npm run dev
```

لتشغيل اختبارات الوحدات (Unit Tests):

```bash
npm test
```

## النشر على Vercel

عند نشر المشروع على Vercel، أضف **جميع** متغيرات البيئة التالية في إعدادات المشروع (Environment Variables):
1. متغيرات Supabase الثلاثة (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
2. متغير بريد المالك (`OWNER_EMAIL`) ورابط الموقع (`NEXT_PUBLIC_SITE_URL`).
3. متغيرات Google Drive: المجلدان `GOOGLE_DRIVE_FOLDER_ID` و`GOOGLE_DRIVE_UPLOAD_FOLDER_ID`، بيانات OAuth، وبريد/مفتاح حساب الخدمة؛ شارك مجلد الرفع مع حساب الخدمة كـ Editor.
4. تأكد من إضافة رابط `https://YOUR-VERCEL-DOMAIN.vercel.app/auth/callback` في إعدادات Supabase Redirect URLs.


## ملاحظات أمنية (إصدار التقوية)
- ويب هوك واتساب يتطلب `WHATSAPP_APP_SECRET` (Meta) و/أو `WHATSAPP_BOT_SECRET` (n8n)، وإلا يرفض الطلبات.
- مسار `/api/dl/[id]` يقبل معرّف مادة (UUID) فقط.
- التصويت «مفيد» يتطلب تسجيل الدخول.
- الترقية التلقائية إلى «مالك» تتطلب بريدًا موثّقًا في Supabase Auth.
- يُنصح بتفعيل تأكيد البريد في Supabase وتدوير أي مفاتيح سبق مشاركتها.
