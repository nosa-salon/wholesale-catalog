كتالوج الجملة - خطوات التشغيل (Firebase Spark + GitHub Pages)

الملفات: index.html, app.js, style.css, sw.js, manifest.webmanifest, firebase-config.js, icon-192.png, icon-512.png, database.rules.json

1) مشروع Firebase جديد
   - console.firebase.google.com ثم Add project. الاسم مثلاً wholesale-catalog. اقفل Google Analytics.

2) قاعدة البيانات
   - Build ثم Realtime Database ثم Create Database.
   - المنطقة: europe-west1. الوضع: Locked mode.

3) تسجيل الدخول (لك انت بس)
   - Build ثم Authentication ثم Get started ثم Email/Password ثم Enable ثم Save.
   - تبويب Users ثم Add user: اكتب إيميلك وكلمة سر.
   - انسخ الـ User UID بتاع المستخدم ده.

4) القواعد
   - Realtime Database ثم Rules.
   - الصق محتوى ملف database.rules.json وبدّل PUT_ADMIN_UID_HERE بالـ UID اللي نسخته.
   - اضغط Publish.
   (القراءة مفتوحة للعملاء، والكتابة لحسابك انت بس.)

5) إعدادات التطبيق
   - Project settings (أيقونة الترس) ثم Your apps ثم أيقونة الويب </> ثم Register app.
   - انسخ firebaseConfig، وافتح ملف firebase-config.js والصق القيم مكان PASTE.
   - لازم تتأكد إن databaseURL موجود (من صفحة Realtime Database).

6) الرفع على GitHub Pages
   - اعمل Repository جديد (Public) اسمه wholesale-catalog.
   - ارفع كل الملفات مرة واحدة (Add file ثم Upload files).
   - Settings ثم Pages ثم Branch: main ثم Folder: / (root) ثم Save.
   - بعد دقيقة هيظهر لينك زي: https://اسمك.github.io/wholesale-catalog/

7) الاستخدام
   - افتح اللينك، انزل لتحت واضغط "دخول صاحب الكتالوج".
   - ادخل بالإيميل وكلمة السر، وضيف المنتجات. أي تغيير بيظهر للعملاء على طول.
   - من الإعدادات حط رقم واتساب والاسم.
   - ابعت اللينك للعملاء. زر "نزّل التطبيق" بيخليهم يضيفوه على الشاشة.

ملاحظات
   - الصور بتتخزن مضغوطة جوه قاعدة البيانات (خطة Spark مفيهاش Storage مجاني)، وبتتحمل للعميل كل صورة لما تظهر.
   - لو غيّرت اسم الكتالوج وعايز اسم الأيقونة يتغير، عدّل "name" في manifest.webmanifest.
   - لو عدّلت ملفات التطبيق بعد النشر وماظهرش التعديل، افتح الصفحة مرتين (التطبيق بيحدّث نفسه في الخلفية).


تحديث v2 (مهم)
   - لازم تنشر القواعد الجديدة: Realtime Database ثم Rules، امسح القديم والصق محتوى database.rules.json ثم Publish.
     من غيرها لوحة المتابعة مش هتشتغل والطلبات والزيارات مش هتتسجل (الكتالوج نفسه هيفضل شغال).
   - القواعد الجديدة بتخلي العميل يسجّل طلبه (إضافة بس، مش قراءة)، ولوحة المتابعة وسعر التكلفة ليك انت بس.
   - ارفع كل الملفات على GitHub بدل القديمة، وبعد دقيقة حدّث الصفحة مرتين.
