# تغييرات خفض استهلاك المعالج (CPU)

| الملف | المشكلة | الإصلاح |
|---|---|---|
| `app/api/dl/[id]/route.ts` | تمرير ملفات حتى 20MB (وأي حجم مجهول) عبر دالة السيرفر عند كل معاينة/تنزيل + استعلام DB لكل طلب | الحد الافتراضي 2MB (متغير `DL_PROXY_MAX_BYTES`، و`0` يعطّله)، وما فوقه يُحوَّل مباشرة إلى Drive؛ كاش 60 ثانية لصف المادة |
| `components/AuthProvider.tsx` | `/api/me` يُستدعى مرتين عند كل تحميل (getSession + INITIAL_SESSION) وعند كل عودة للتبويب/تجديد توكن | تجاهل INITIAL_SESSION وTOKEN_REFRESHED وSIGNED_IN المكرر لنفس المستخدم |
| `lib/auth.ts` | كل طلب يستدعي `auth.getUser` + قراءة الملف الشخصي، وطلبات متزامنة بنفس التوكن تكرر العمل | دمج الطلبات المتزامنة في استعلام واحد + كاش 30 ثانية بدل 10 |
| `components/GeolocationVisitTracker.tsx` | GPS عالي الدقة + طلب API + كتابة DB عند **كل إعادة تحميل** (المفتاح يتضمن `timeOrigin`) | مرة واحدة لكل جلسة تبويب لكل عضو، دقة عادية، وقبول موقع مخزّن حتى 10 دقائق |
| `lib/geofence.mjs` | مسح كل أضلاع حدود فلسطين (ملف ~1MB) بحساب ثقيل لكل ضلع | رفض سريع بالصندوق المحيط للمضلعات والأضلاع (النتائج نفسها، والاختبارات تمر) |
| `components/MaterialCard.tsx` | `next/image` يعالج صور يوتيوب المصغّرة على السيرفر | `unoptimized` (الصور صغيرة أصلًا) |
| `app/browse/page.tsx` | صفحة ديناميكية تضرب DB عند كل زيارة | `unstable_cache` 30 ثانية للتصفح بالفلاتر (البحث النصي يبقى مباشرًا) |
| `app/material/[id]`, `app/universities/...` | نفس الاستعلام يُنفَّذ مرتين (generateMetadata + الصفحة) | `cache()` من React |
| `app/sitemap.ts` | إعادة بناء حتى 45 ألف رابط عبر عشرات الاستعلامات | `revalidate = 21600` (6 ساعات) |
| `app/admin/page.tsx` | استطلاع كل 30 ثانية حتى والتبويب مخفي | كل 60 ثانية وفقط عند ظهور التبويب |
| `components/DocViewer.tsx` | استدعاء `?mode=meta` (DB + Drive) عند كل فتح لنفس المادة | كاش 5 دقائق في sessionStorage |
| `next.config.js` | شعار 190KB بدون كاش | `Cache-Control` طويل |
