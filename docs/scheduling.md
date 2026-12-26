# Topic scheduling · زمان‌بندی موضوع‌ها

## English

Use a separate bot, database volume and .env per installation. Set TELEGRAM_ADMIN_ID to the numeric Telegram **user** ID of the owner. Only a private chat with that sender can manage topics. TELEGRAM_CHAT_ID is the report recipient and can differ. Configure both token and chat ID for each channel you want. Use a bot without a webhook or another polling client. No public URL is needed.

After running install.ps1, open your bot, send /start, choose a language, then **New topic**. Enter a query and choose the report language, maximum of 1–8 papers, daily, weekly or twice weekly, distinct weekdays if required, Tehran time and destination. Review and save. For example, use *Artificial intelligence in medical imaging*, Persian, 3 papers, Monday and Thursday at 09:00, Telegram. Only configured channels are offered. /topics opens the list. /settings changes the menu language independently of reports. /new, /help and /start also work.

**My topics** opens editing, immediate execution, pause, resume and deletion with confirmation. Editing retains the topic's article history. Create a separate topic for an unrelated query. Pause stops future scheduled starts. Resume starts with the next future slot. Deleting retains history and cancels queued jobs. In-flight work may still complete. **Schedules**, **History** and **Statistics** show upcoming dates, individual outcomes and totals. A manual run queues for the next available tick without moving the regular slot.

| Node | Role |
|---|---|
| Every Minute | Checks for work once per minute |
| Claim Due Runs | Locks one queued or overdue topic in PostgreSQL and advances an overdue schedule once, skipping missed intervals |
| Topic Ready | Ends idle ticks |
| Run Academic Research | Calls AcademicResearch01 and waits for its result |
| Record Run Outcome | Saves the result, coverage and delivery queue or records a failure |
| Scheduled Research | Accepts internal jobs alongside the original form and webhook |
| Filter New Articles | Excludes previously delivered or reserved papers before ranking by DOI or normalized title when DOI is absent |
| New Candidates | Skips DOI requests for an empty batch |
| Eligible Evidence | Skips AI summarization when no paper passes the checks |
| No New Evidence | Provides source status for the empty-result notice |
| Scheduled Output | Separates scheduled reports from immediate delivery |
| Return Scheduled Report | Returns the report and discovered metadata to the scheduler |

The worker stores metadata and selected summaries, not full-text files. New means unseen for this topic and recipient, independent of publication date. Mixed availability is reported. Complete source failure is an error. Explicit rejections retry only the affected destination, up to four attempts per message. History allows retry of failed deliveries. A lost acknowledgement is marked **Check receipt** and held to avoid accidental duplicates. Check the recipient before intervening. Jobs still running after 45 minutes are marked timed out on the next tick. Manual form and webhook submissions remain independent of tracking.

## فارسی

برای هر نصب یک ربات و فایل خصوصی ‎.env‎ جداگانه داشته باشید. مقدار TELEGRAM_ADMIN_ID شناسه عددی کاربر مدیر است. فقط همان کاربر در گفت‌وگوی خصوصی دسترسی دارد. TELEGRAM_CHAT_ID مقصد گزارش است و می‌تواند متفاوت باشد. برای هر پیام‌رسان، توکن و شناسه مقصد را تنظیم کنید. ربات باید بدون وب‌هوک و بدون دریافت‌کننده هم‌زمان دیگری باشد. دامنه عمومی لازم نیست.

پس از اجرای install.ps1، دستور ‎/start‎ را بفرستید و زبان منو را انتخاب کنید. از «موضوع جدید» عبارت جست‌وجو، زبان گزارش، تعداد ۱ تا ۸ مقاله، تناوب روزانه یا یک یا دو بار در هفته، روزهای متفاوت، ساعت تهران و مقصد را تعیین و ذخیره کنید. مثلاً برای «هوش مصنوعی در تصویربرداری پزشکی» سه مقاله به زبان فارسی، دوشنبه و پنجشنبه ساعت ۹ صبح در تلگرام بخواهید. فقط مقصدهای تنظیم‌شده نمایش داده می‌شوند. زبان پنل از تنظیمات مستقل از زبان گزارش تغییر می‌کند.

در «موضوع‌ها» امکان ویرایش، اجرای فوری، توقف، ادامه و حذف با تأیید وجود دارد. ویرایش سابقه را حفظ می‌کند. اجرای فوری زمان بعدی را تغییر نمی‌دهد. ادامه از اولین نوبت آینده است. حذف، سابقه را نگه می‌دارد و کار در صف را لغو می‌کند. کار در حال اجرا ممکن است کامل شود. زمان‌بندی، تاریخچه و آمار برای مشاهده نوبت بعدی، وضعیت هر مقصد و تعداد مقاله‌ها در دسترس‌اند.

| نود | عملکرد |
|---|---|
| Every Minute | بررسی صف در هر دقیقه |
| Claim Due Runs | قفل یک موضوع در پایگاه داده و جبران همه نوبت‌های ازدست‌رفته آن با یک اجرا |
| Topic Ready | پایان اجرا در صورت خالی بودن صف |
| Run Academic Research | فراخوانی گردش‌کار اصلی و انتظار برای نتیجه |
| Record Run Outcome | ثبت نتیجه، وضعیت منابع و صف ارسال یا خطا |
| Scheduled Research | ورودی داخلی در کنار فرم و وب‌هوک |
| Filter New Articles | حذف موارد ارسال‌شده یا در صف با DOI یا در نبود آن با عنوان یکسان‌سازی‌شده |
| New Candidates | عبور از بررسی DOI برای فهرست خالی |
| Eligible Evidence | جلوگیری از خلاصه‌سازی فهرست خالی |
| No New Evidence | آماده‌سازی وضعیت منابع برای اعلان نبود مقاله تازه |
| Scheduled Output | جداسازی گزارش زمان‌بندی‌شده از ارسال مستقیم |
| Return Scheduled Report | بازگرداندن گزارش و مشخصات مقاله‌ها به زمان‌بند |

مشخصات و خلاصه‌های منتخب ذخیره می‌شوند، نه فایل کامل مقاله. تازگی بر اساس سابقه هر موضوع و گیرنده است. قطعی بخشی از منابع در گزارش مشخص می‌شود و قطعی همه منابع خطاست. برای رد صریح پیام، فقط همان مقصد حداکثر چهار بار امتحان می‌شود. از تاریخچه می‌توانید ارسال ناموفق را تکرار کنید. در صورت نامشخص بودن نتیجه، ابتدا دریافت پیام را بررسی کنید. اجرای بیش از ۴۵ دقیقه در بررسی بعدی منقضی می‌شود. فرم و وب‌هوک دستی مستقل هستند.

## Operations · نگهداری

- n8n_data stores the original n8n instance. research_pg stores settings, bot_updates, topics, schedules, runs, articles, run_articles, deliveries and delivery_articles. Keep both volumes and the private .env. Never use down -v for upgrades.
- برای نسخه پشتیبان هر دو جلد داده و فایل خصوصی تنظیمات را حفظ کنید. برای به‌روزرسانی از حذف جلدها خودداری کنید.
- Integration tests use a temporary PostgreSQL schema and simulated recipients. آزمایش‌ها از طرح موقت و گیرندگان شبیه‌سازی‌شده استفاده می‌کنند.

~~~powershell
$OutputEncoding = [Text.UTF8Encoding]::new($false)
Get-Content -Raw -Encoding utf8 tests/v2.js | docker compose exec -T telegram-bot node
~~~

For isolated staging set BOT_POLLING=false and DELIVERY_DRY_RUN=true with a **separate Compose project and database**. Dry runs record simulated successes. The flags affect the worker only. Always select preview for manual test requests. در محیط آزمایشی جداگانه از این دو متغیر استفاده کنید و برای آزمون دستی حتماً preview را انتخاب کنید.
