# دستیار پژوهش دانشگاهی با n8n

[![دو نتیجه، دو مقاله؟ تماشای موشن‌گرافیک فارسی](docs/overview.jpg)](docs/overview.mp4)

[تماشای ویدیو](docs/overview.mp4) · [زیرنویس فارسی](docs/overview.fa.srt) · [English subtitles](docs/overview.en.srt) · [کد و راهنمای ساخت](docs/motion.md)

گردش‌کار n8n با Docker Compose اجرا می‌شود و با یک درخواست متنی، مقالات مرتبط را از پایگاه‌های دانشگاهی پیدا می‌کند. مدل هوش مصنوعی ابتدا عبارت جست‌وجو را استخراج می‌کند، سپس مقالات بازیابی‌شده را ارزیابی، اولویت‌بندی و خلاصه می‌کند.

## راه‌اندازی

۱. Docker Desktop را اجرا کنید یا مطمئن شوید Docker Engine فعال و Docker Compose نصب است. فایل `.env.example` را به `.env` کپی کنید و مقادیر مورد نیاز را وارد کنید.

| تنظیم | کاربرد |
|---|---|
| `AI_BASE_URL` | نشانی API سازگار با OpenAI، بدون اسلش پایانی |
| `AI_API_KEY` | کلید API مدل هوش مصنوعی |
| `AI_MODEL` | نام مدل پشتیبان Chat Completions و JSON mode |
| `N8N_DNS_PRIMARY` / `N8N_DNS_SECONDARY` | DNS کانتینر n8n، قابل تنظیم متناسب با شبکه میزبان |
| `OPENALEX_API_KEY` | اختیاری؛ افزایش سهمیه رایگان OpenAlex |
| `SEMANTIC_SCHOLAR_API_KEY` | اختیاری؛ دسترسی پایدارتر به Semantic Scholar |
| `IEEE_API_KEY` | فعال‌سازی جست‌وجوی مستقیم IEEE Xplore برای موضوعات فنی |
| `SCOPUS_API_KEY` / `SCOPUS_INST_TOKEN` | فعال‌سازی جست‌وجوی Scopus با دسترسی معتبر |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | توکن و شناسه چت تلگرام |
| `BALE_BOT_TOKEN` / `BALE_CHAT_ID` | توکن و شناسه چت بله |

۲. کانتینر را با فرمان زیر اجرا کنید. برای اعمال تغییرات در `.env` نیز همین فرمان کافی است.

```powershell
docker compose up -d
```

اگر چند محیط Docker دارید، با `docker context ls` محیط درست را پیدا کنید. اگر کانتینر پروژه در محیط `default` است، برای بررسی آن از `docker --context default compose ps` استفاده کنید و همین گزینه را در سایر دستورهای Docker هم به کار ببرید.

۳. در نصب تازه، در [ویرایشگر n8n](http://localhost:5678) حساب محلی خود را بسازید. فایل `workflow.json` را از طریق Import from File وارد و سپس Publish کنید. اجرای `docker compose up -d` به‌تنهایی گردش‌کار منتشرشده را به‌روزرسانی نمی‌کند.

## استفاده

فرم تولید گزارش در [فرم پژوهش](http://localhost:5678/form/academic-research-form) در دسترس است.

- موضوع را به فارسی یا انگلیسی بنویسید.
- در صورت نیاز، زبان ترجمه را مشخص کنید یا آن را داخل متن درخواست ذکر کنید.
- تعداد مقاله را انتخاب کنید. از طریق API امکان درخواست ۱ تا ۸ مقاله وجود دارد.
- مقصد را انتخاب کنید. گزینه `both` برای تلگرام و بله است. گزینه `preview` گزارش را فقط در n8n نگه می‌دارد.
- می‌توانید حداکثر ۵ لینک مقاله یا DOI را در فیلد **Article links or DOI (optional)** وارد کنید (هر مورد در یک سطر). نود **Add Academic Articles (DOI / Link)** این مقاله‌ها را به نتایج جست‌وجوی خودکار اضافه می‌کند.
- پس از ثبت درخواست، نتیجه در بخش Executions، خروجی نود **Build Research Report** در دسترس است. فرم پس از دریافت درخواست پاسخ اولیه می‌دهد.

### تریگر API

```powershell
$body = @{
    topic = "Recent research on transformer models for medical imaging"
    translate_to = "Persian"
    count = 3
    destinations = "both"
    article_dois = @("10.1049/ipr2.70163")
} | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:5678/webhook/academic-research" -Method Post -ContentType "application/json" -Body $body
```

در صورت خالی بودن فیلد زبان، مدل دستور ترجمه را از متن درخواست استخراج می‌کند. پیش‌فرض زبان گزارش انگلیسی است.

## منابع و گزارش

| پایگاه | انتخاب منبع |
|---|---|
| [Crossref](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) | جست‌وجوی عمومی بین ناشران و ژورنال‌ها |
| [OpenAlex](https://help.openalex.org/api/) | جست‌وجوی چندرشته‌ای |
| [DOAJ](https://doaj.org/) | ژورنال‌های دسترسی آزاد |
| [Semantic Scholar](https://api.semanticscholar.org/api-docs/) | جست‌وجوی چندرشته‌ای و اطلاعات ارجاع |
| [Europe PMC](https://europepmc.org/RestfulWebService) | پزشکی و علوم زیستی |
| [ERIC](https://eric.ed.gov/) | پژوهش آموزشی و مقالات داوری‌شده |
| [IEEE Xplore](https://developer.ieee.org/) | مهندسی و کامپیوتر، در صورت تنظیم کلید API |
| [Scopus](https://dev.elsevier.com/sc_apis.html) | چندرشته‌ای، در صورت تنظیم کلید و دسترسی معتبر |

هوش مصنوعی رشته‌های مرتبط با موضوع را تشخیص می‌دهد، پایگاه‌های تخصصی را به جست‌وجوی عمومی اضافه می‌کند و می‌تواند عبارت جست‌وجوی هر پایگاه را متناسب با آن تنظیم کند. فهرست پایگاه‌های مجاز در نود **Build Search Targets** تعریف شده است. ناشران و ژورنال‌های جدید به صورت پویا از رکوردهای واقعی مقاله‌ها پیدا می‌شوند. اگر یک پایگاه پاسخ ندهد، گردش‌کار از نتایج سایر پایگاه‌ها استفاده می‌کند.

تعداد رکوردهای بازیابی‌شده و واجد شرایط هر پایگاه، وضعیت جست‌وجو و راهبرد انتخاب منابع در فیلدهای `sourceCoverage` و `searchStrategy` در خروجی گزارش قابل مشاهده‌اند.

نود **Add Academic Articles (DOI / Link)** پذیرای DOI، لینک DOI، لینک ناشر حاوی DOI، و لینک مقاله در PubMed، PMC، OpenAlex، Semantic Scholar و IEEE Xplore (در صورت تنظیم کلید API) است. در این نود می‌توان مقاله‌های ثابت را نیز در فیلد `additionalArticles` قرار داد. وضعیت دریافت مقاله‌های دستی در `searchStrategy.manualArticles` نمایش داده می‌شود. مقاله‌های دارای چکیده معتبر در اولویت گزارش قرار می‌گیرند.

گردش‌کار رکوردهای بدون چکیده و موارد تکراری را کنار می‌گذارد و تلاش می‌کند مقالات پس‌گرفته‌شده، نامه‌ها و سرمقاله‌های مشخص را حذف کند. حضور در یک پایگاه به تنهایی تضمین داوری همتا یا کیفیت علمی هر مقاله نیست. مدل بر اساس اطلاعات موجود در چکیده خلاصه می‌نویسد و محدودیت‌های اطلاعات را ذکر می‌کند. هر مقاله دارای مقدمه، روش، یافته‌ها، محدودیت‌ها، نتیجه‌گیری، نام ژورنال، نویسنده، سال و لینک DOI یا PubMed است.

هر پیام‌رسان نود جداگانه دارد و در صورت تنظیم توکن و شناسه چت و انتخاب مقصد اجرا می‌شود. در صورت خالی بودن تنظیمات آن مقصد، نود ارسال اجرا نمی‌شود و گزارش همچنان در n8n موجود است.

## قالب گزارش پیام‌رسان‌ها

- تلگرام گزارش را با قابلیت Rich Message نمایش می‌دهد. تیترهای واقعی، جدول مقالات منتخب، فهرست یافته‌ها و لینک‌های قابل کلیک در متن پیام قرار دارند.
- بله گزارش را با تیترهای برجسته، بولت‌ها، بخش‌بندی و لینک مقاله در قالب HTML متناسب با پیام متنی دریافت می‌کند.
- نسخه Markdown کامل گزارش در فیلد `formattedReportMarkdown` نود **Build Research Report** در دسترس است.

سرویس به صورت محلی روی پورت ۵۶۷۸ در دسترس است و داده‌های n8n در volume مستقل ذخیره می‌شوند.

## راهنمای نودها و اعتبارسنجی Article Finder

[English documentation](README.en.md) · [ویدیوی آموزشی](docs/overview.mp4)

پروژه [Article Finder](https://github.com/mk18dev/article-finder) برای یافتن منابع، بررسی شواهد، ارزیابی پیش‌نویس، بررسی ارجاعات و مرور نظام‌مند طراحی شده است. در این گردش‌کار اصول اعتبارسنجی منابع آن به صورت بومی پیاده‌سازی شده‌اند: ثبت عبارت جست‌وجو و زمان بازیابی، بررسی DOI با Crossref، کنترل تناقض عنوان و سال و اعلام پس‌گرفتگی، یازده معیار شواهد و پیش‌نویس رفرنس APA و IEEE. موارد نیازمند بررسی پژوهشگر در وضعیت Pending می‌مانند. گزارش بر اساس چکیده است و تأیید قطعی علمی به داده‌های مستند نیاز دارد. بررسی کامل ۷۶ قاعده پیش‌نویس، مرور PRISMA و دانلود PDF ابزارهای مستقل پروژه اصلی هستند.

| نود | وظیفه |
|---|---|
| Research Form | دریافت درخواست از فرم مرورگر |
| Research Webhook | دریافت درخواست از API |
| Validate Request | اعتبارسنجی ورودی موضوع، تعداد، ترجمه، مقصد و لینک‌ها |
| AI • Search Strategist | تولید کلیدواژه و تشخیص حوزه علمی |
| Search Plan | آماده‌سازی و اعتبارسنجی طرح جست‌وجو |
| Academic API Availability | بررسی کلیدهای اختیاری IEEE و Scopus |
| Add Academic Articles (DOI / Link) | دریافت لینک‌ها و DOI دستی |
| Build Search Targets | انتخاب پایگاه‌ها و ساخت درخواست‌ها |
| Search Selected Academic APIs | جست‌وجو در پایگاه‌های انتخاب‌شده |
| Verify Metadata & Deduplicate | پاکسازی اطلاعات، حذف تکرار و ثبت منشأ جست‌وجو |
| Prepare DOI Audit | آماده‌سازی درخواست بررسی DOI |
| Resolve DOI Metadata | دریافت اطلاعات رسمی DOI از Crossref |
| Article Finder • Evidence Gates | ثبت ۱۱ معیار، تشخیص تناقض و پس‌گرفتگی و تولید پیش‌نویس منابع |
| AI • Rank & Summarize | انتخاب و خلاصه‌سازی به زبان درخواستی |
| Build Research Report | تولید گزارش Markdown، پیام ساختاریافته و شواهد |
| Prepare Bot Messages | آماده‌سازی پیام‌ها برای مقصد |
| Telegram selected & configured | بررسی فعال بودن مقصد تلگرام |
| Bale selected & configured | بررسی فعال بودن مقصد بله |
| Send to Telegram | ارسال پیام ساختاریافته به تلگرام |
| Send to Bale | ارسال پیام HTML به بله |

برای نصب تازه، پس از تنظیم `.env` و ساخت حساب مالک در n8n، فایل `workflow.json` را وارد و منتشر کنید. برای این کار می‌توانید از دستورهای زیر در Docker Compose استفاده کنید.

```powershell
docker compose up -d
docker compose cp workflow.json n8n:/tmp/academic-workflow.json
docker compose exec -T n8n n8n import:workflow --input=/tmp/academic-workflow.json
docker compose exec -T n8n n8n publish:workflow --id=AcademicResearch01
docker compose restart n8n
```

در خروجی نود Build Research Report، فیلدهای `sourceVerification`، `verificationSummary`، `sourceCoverage` و `formattedReportMarkdown` وضعیت اعتبارسنجی و گزارش را نشان می‌دهند. هر منبع دارای ۱۱ معیار است و پیش‌نویس APA/IEEE باید توسط پژوهشگر بازبینی شود. تناقض هویت یا گزارش پس‌گرفتگی از فهرست کاندیداهای خلاصه‌سازی حذف می‌شود. کلیدهای API را در فایل خصوصی `.env` نگه دارید.
