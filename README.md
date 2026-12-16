# م. أحمد ربيع | Eng. Ahmed Rabie — Cloud SaaS Portfolio & Software Store

بورتفوليو شخصي ومتجر برمجيات سحابية حديث مصمم بمعمارية **Mobile-First**، ونظام ألوان مزدوج (**Royal Sapphire** `#0B192C` و**Clean Daylight** `#F8FAFC`)، مع دعم التبديل الفوري بين **العربية (RTL)** و**الإنجليزية (LTR)**، وربط كامل مع **Firebase (Hosting + Cloud Firestore + Authentication)**.

## هيكل المشروع (Project Structure)

```text
Ahmed_Rabie_Portfolio/
├── index.html               # الصفحة الرئيسية (Semantic HTML5 + SEO + Open Graph + JSON-LD)
├── css/
│   ├── tokens.css           # متغيرات الألوان والخطوط (Royal Sapphire & Clean Daylight)
│   └── styles.css           # التنسيقات المتجاوبة (RTL/LTR Logical Properties)
├── js/
│   ├── app.js               # المنسّق الرئيسي (Theme, i18n, Drawer, FAQ, Checkout, Inquiry)
│   ├── i18n.js              # قاموس التبديل الفوري بين العربية والإنجليزية
│   ├── firebase-config.js   # إعدادات Firebase v10 Modular (App, Firestore, Auth)
│   ├── store-service.js     # خدمة البيانات والتحقق من المدخلات ومنع XSS
│   └── admin.js             # لوحة تحكم المالك المحمية بـ Firebase Authentication فقط
├── assets/
│   ├── favicon.svg          # أيقونة المتصفح (Royal Sapphire + Gold)
│   └── icon-512.svg         # أيقونة التطبيق والـ Open Graph
├── firebase.json            # إعدادات Firebase Hosting وهيدرز الأمان (HSTS, X-Frame-Options)
├── firestore.rules          # قواعد أمان Firestore (إنشاء للزوار فقط، وإدارة للمالك فقط)
├── firestore.indexes.json   # فهارس Firestore
├── manifest.json            # بيانات التطبيق
├── sw.js                    # Service Worker لتسريع التحميل
├── sitemap.xml              # خريطة الموقع لمحركات البحث
└── robots.txt               # توجيهات عناكب البحث
```

## خطوات الربط والنشر على Firebase Hosting

1. **إعداد مشروع Firebase**:
   - أنشئ مشروعاً في [Firebase Console](https://console.firebase.google.com/).
   - فعّل **Cloud Firestore** و**Firebase Authentication** (فعّل **Google Sign-In** و/أو **Email/Password** لحساب المالك `ahmed2699ahmed@gmail.com`).
2. **إضافة مفاتيح المشروع**:
   - حدّث كائن `firebaseConfig` في `js/firebase-config.js` بمفاتيح تطبيق الويب الخاص بك.
   - حدّث معرف المشروع في `.firebaserc`.
3. **النشر عبر Firebase CLI**:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase deploy
   ```
   سيقوم الأمر بنشر الموقع على **Firebase Hosting** مع هيدرز الأمان (`HSTS`, `X-Frame-Options`, `X-Content-Type-Options`) ونشر قواعد `firestore.rules` والفهارس تلقائياً.

## الأمان (Security Highlights)
- **لا توجد أي كلمات مرور محفوظة في كود الواجهة الأمامية**: لوحة التحكم تعتمد حصراً على **Firebase Authentication** وحساب المالك المُصرّح به (`ahmed2699ahmed@gmail.com`).
- **عزل بيانات العملاء**: قواعد `firestore.rules` تسمح للزوار بإنشاء طلبات واستفسارات جديدة فقط (`create`) وتمنع قراءة أو تعديل بيانات العملاء الآخرين.
- **حماية ضد XSS**: جميع المدخلات يتم التحقق منها وتنظيفها وتهريبها قبل عرضها في الـ DOM.
