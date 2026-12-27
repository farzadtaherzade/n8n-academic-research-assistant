# n8n nodes · راهنمای نودها

[English](../README.en.md) · [فارسی](../README.md) · [V3 motion video · ویدیوی دو دقیقه‌ای](Academic-Research-V3-Motion-FA.mp4)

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
| Prepare Outcome | Associates the research report with its job | اتصال گزارش به شناسهٔ اجرا |
| Record Run Outcome | Saves the result, coverage and delivery queue or records a failure | ثبت نتیجه، وضعیت منابع و صف ارسال یا خطا |

## Telegram Controller · پنل تلگرام

| Node | Role | عملکرد |
|---|---|---|
| Private Telegram Updates | Long polling while published, no inbound webhook | دریافت پیام بدون وب‌هوک |
| Owner and Command Router | Check private sender and select a branch | بررسی مدیر و انتخاب مسیر |
| Dashboard and Settings | Home, preferences and help | پیشخوان، تنظیمات و راهنما |
| Manage Topics and Run Now | List topics, pause, delete or queue | فهرست، توقف، حذف یا اجرا |
| Schedule and Time Picker | Create or edit schedules | ساخت و ویرایش برنامه |
| Manage Academic Sources | Pin databases, journals and papers | مدیریت پایگاه، مجله و مقاله |
| Library and History | Browse summaries and delivery history | مرور خلاصه و تاریخچه |
| Update Existing Menu | Choose edit or new message | انتخاب نوع پاسخ |
| Edit Telegram Menu | Replace button panel in place | ویرایش منوی فعلی |
| Send Telegram Menu | Reply to a typed message | پاسخ به پیام متنی |

## Delivery Manager · ارسال گزارش

| Node | Role | عملکرد |
|---|---|---|
| Report Queue | Watch for due messages | بررسی صف |
| Reserve Next Delivery | Lock a single message | رزرو پیام |
| Telegram Destination | Select channel | انتخاب مقصد |
| Send Scheduled Telegram | Send the current part via Telegram | ارسال بخش فعلی به تلگرام |
| Send Scheduled Bale | Send the current part via Bale | ارسال بخش فعلی به بله |
| Record Delivery Status | Track receipt, retry or hold | ثبت وضعیت و تلاش مجدد |

The controller and delivery triggers run only when published. Manual trigger tests do not poll or send. Restart n8n after changing local node code.

تریگر ربات و ارسال پس از انتشار کار می‌کنند. تست دستی تریگر پیام نمی‌فرستد. پس از تغییر کد نودها n8n را دوباره راه‌اندازی کنید.
