# n8n nodes · راهنمای نودها

[English](../README.en.md) · [فارسی](../README.md)

## Research · پژوهش

| Node | Role | عملکرد |
|---|---|---|
| Research Form | Browser input form | دریافت درخواست از فرم مرورگر |
| Research Webhook | API input endpoint | دریافت درخواست از API |
| Scheduled Research | Accepts internal jobs alongside the original form and webhook | ورودی داخلی در کنار فرم و وب‌هوک |
| Validate Request | Checks topic, count, translation, recipients and manual links | اعتبارسنجی ورودی موضوع، تعداد، ترجمه، مقصد و لینک‌ها |
| AI • Search Strategist | Generates search queries and disciplines | تولید کلیدواژه و تشخیص حوزه علمی |
| Search Plan | Parses and validates the AI search plan | آماده‌سازی و اعتبارسنجی طرح جست‌وجو |
| Academic API Availability | Detects optional IEEE and Scopus credentials | بررسی کلیدهای اختیاری IEEE و Scopus |
| Add Academic Articles (DOI / Link) | Accepts manual records and editable fixed links | دریافت لینک‌ها و DOI دستی |
| Build Search Targets | Selects scholarly providers and builds requests | انتخاب پایگاه‌ها و ساخت درخواست‌ها |
| Search Selected Academic APIs | Queries the selected databases | جست‌وجو در پایگاه‌های انتخاب‌شده |
| Verify Metadata & Deduplicate | Filters, normalizes, merges and records provenance | پاکسازی اطلاعات، حذف تکرار و ثبت منشأ جست‌وجو |
| Filter New Articles | Excludes previously delivered or reserved papers before ranking by DOI or normalized title when DOI is absent | حذف موارد ارسال‌شده یا در صف با DOI یا در نبود آن با عنوان یکسان‌سازی‌شده |
| New Candidates | Skips DOI requests for an empty batch | عبور از بررسی DOI برای فهرست خالی |
| Prepare DOI Audit | Prepares canonical DOI metadata requests | آماده‌سازی درخواست بررسی DOI |
| Resolve DOI Metadata | Retrieves Crossref records for identity checks | دریافت اطلاعات رسمی DOI از Crossref |
| Article Finder • Evidence Gates | Records eleven gates, flags conflicts and retractions, creates reference drafts | ثبت ۱۱ معیار، تشخیص تناقض و پس‌گرفتگی و تولید پیش‌نویس منابع |
| Eligible Evidence | Skips AI summarization when no paper passes the checks | جلوگیری از خلاصه‌سازی فهرست خالی |
| No New Evidence | Provides source status for the empty-result notice | آماده‌سازی وضعیت منابع برای اعلان نبود مقاله تازه |
| AI • Rank & Summarize | Selects eligible candidates and summarizes in requested language | انتخاب و خلاصه‌سازی به زبان درخواستی |
| Validate AI Format | Checks JSON structure and truncation | بررسی ساختار و کامل بودن پاسخ |
| Complete AI Response | Routes a complete response to the report builder | هدایت پاسخ کامل به گزارش‌ساز |
| Retry Incomplete Report | Retries once with fewer abstracts | یک تلاش مجدد با چکیده‌های کمتر |
| Build Research Report | Produces markdown, rich Telegram report, and structured evidence JSON | تولید گزارش Markdown، پیام ساختاریافته و شواهد |
| Scheduled Output | Separates scheduled reports from immediate delivery | جداسازی گزارش زمان‌بندی‌شده از ارسال مستقیم |
| Return Scheduled Report | Returns the report and discovered metadata to the scheduler | بازگرداندن گزارش و مشخصات مقاله‌ها به زمان‌بند |
| Prepare Bot Messages | Creates destination-specific message items | آماده‌سازی پیام‌ها برای مقصد |
| Telegram selected & configured | Checks selection and credentials | بررسی فعال بودن مقصد تلگرام |
| Bale selected & configured | Checks selection and credentials | بررسی فعال بودن مقصد بله |
| Send to Telegram | Sends rich messages | ارسال پیام ساختاریافته به تلگرام |
| Send to Bale | Sends HTML messages | ارسال پیام HTML به بله |

## Scheduler · زمان‌بند

| Node | Role | عملکرد |
|---|---|---|
| Every Minute | Checks for work once per minute | بررسی صف در هر دقیقه |
| Claim Due Runs | Locks one queued or overdue topic in PostgreSQL and advances an overdue schedule once, skipping missed intervals | قفل یک موضوع در پایگاه داده و جبران همه نوبت‌های ازدست‌رفته آن با یک اجرا |
| Topic Ready | Ends idle ticks | پایان اجرا در صورت خالی بودن صف |
| Run Academic Research | Calls AcademicResearch01 and waits for its result | فراخوانی گردش‌کار اصلی و انتظار برای نتیجه |
| Record Run Outcome | Saves the result, coverage and delivery queue or records a failure | ثبت نتیجه، وضعیت منابع و صف ارسال یا خطا |
