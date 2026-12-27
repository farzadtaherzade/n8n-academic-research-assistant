# Setup options · تنظیمات تکمیلی

[English](../README.en.md) · [فارسی](../README.md) · [Nodes · نودها](nodes.md) · [V3 motion video · ویدیوی دو دقیقه‌ای](Academic-Research-V3-Motion-FA.mp4)

## Docker Compose

The Windows installer runs the steps below. For Linux or macOS, copy `.env.example` to `.env`, configure the provider and bot, then set `POSTGRES_PASSWORD` using `openssl rand -hex 32`. Keep existing values when upgrading.

نصب‌کنندهٔ ویندوز مراحل زیر را انجام می‌دهد. در لینوکس یا مک، فایل نمونه را به `.env` کپی و مشخصات سرویس و ربات را وارد کنید. برای رمز پایگاه داده با دستور `openssl rand -hex 32` یک مقدار تصادفی جداگانه بسازید. هنگام ارتقا مقادیر فعلی را نگه دارید.

```sh
# V2 upgrades only, before replacing the old Compose file: docker compose stop telegram-bot
docker compose up -d --wait
docker compose cp workflow.json n8n:/tmp/research.json
docker compose cp workflows/scheduler.json n8n:/tmp/scheduler.json
docker compose exec -T n8n n8n import:workflow --input=/tmp/research.json
docker compose exec -T n8n n8n publish:workflow --id=AcademicResearch01
docker compose exec -T n8n n8n import:workflow --input=/tmp/scheduler.json
docker compose exec -T n8n n8n publish:workflow --id=ResearchScheduler02
docker compose cp workflows/telegram.json n8n:/tmp/telegram.json
docker compose cp workflows/delivery.json n8n:/tmp/delivery.json
docker compose exec -T n8n n8n import:workflow --input=/tmp/telegram.json
docker compose exec -T n8n n8n publish:workflow --id=ResearchTelegram03
docker compose exec -T n8n n8n import:workflow --input=/tmp/delivery.json
docker compose exec -T n8n n8n publish:workflow --id=ResearchDelivery04
docker compose restart n8n
docker compose ps
```

Keep both volumes (`n8n_data` and `research_pg`) and your private `.env`. Use a dedicated Telegram bot without a webhook or another polling client. For manual-only use, run `docker compose up -d n8n` and import and publish only `workflow.json`.

هر دو فضای ذخیره‌سازی و فایل تنظیمات را حفظ کنید. ربات تلگرام باید اختصاصی و بدون وب‌هوک یا دریافت‌کنندهٔ دیگر باشد. برای استفادهٔ دستی فقط سرویس n8n را اجرا و فایل `workflow.json` را وارد و منتشر کنید.

## Telegram

| Command | English | فارسی |
|---|---|---|
| `/new` | Create a topic. For 08:37 tap **08 → 30–39 → 08:37** or type the time. | ساخت موضوع و تعیین زمان با دکمه‌ها یا تایپ ساعت |
| `/topics` | Run now, change time, pause or delete. Each topic accepts up to five journal ISSNs and five DOI/article links. | اجرای فوری، تغییر ساعت، توقف یا حذف. هر موضوع تا پنج مجله و پنج مقاله می‌پذیرد. |
| `/sources` | See the latest source checks and pin extra databases. | مشاهدهٔ آخرین بررسی منابع و افزودن پایگاه |
| `/history` | Check coverage and retry failed deliveries. Confirm uncertain receipts before resending. | بررسی پوشش منابع و ارسال ناموفق. پیش از ارسال مجدد، وضعیت نامشخص را بررسی کنید. |
| `/settings` | Change dashboard language independently of report language. | تغییر زبان پنل مستقل از زبان گزارش |

The scheduler checks once per minute. **Run now** keeps your next time. An overdue active topic catches up once. Saved topics track delivered articles per recipient. Form and webhook searches run independently.

زمان‌بند هر دقیقه صف را بررسی می‌کند. اجرای فوری نوبت بعدی را تغییر نمی‌دهد. پس از قطعی، هر موضوع فعالِ عقب‌افتاده یک بار اجرا می‌شود. سابقهٔ ارسال برای هر موضوع و گیرنده جداست. فرم و وب‌هوک مستقل هستند.

## Optional proxy · پروکسی اختیاری

Set `TELEGRAM_PROXY` and `ACADEMIC_PROXY` to HTTP proxy URLs reachable from Docker. AI and Bale keep their original routes. For a Windows loopback proxy on port 10808, start Docker, WSL and your proxy, then run the following with Node.js installed. Repeat after reboot or a WSL IP change.

اگر پروکسی ویندوز روی پورت ۱۰۸۰۸ و فقط روی همین رایانه فعال است، پس از شروع Docker، WSL و پروکسی، با Node.js نصب‌شده دستور زیر را اجرا کنید. پس از راه‌اندازی دوبارهٔ ویندوز یا تغییر IP شبکهٔ WSL آن را تکرار کنید. مسیر مدل هوش مصنوعی و بله تغییر نمی‌کند.

```powershell
.\start-proxy.ps1 -LocalPort 10808 -Apply
```

## Webhook · وب‌هوک

```powershell
$body = @{topic='Solar power forecasting'; count=3; translate_to='Persian'; destinations='preview'} | ConvertTo-Json
Invoke-RestMethod -Uri http://localhost:5678/webhook/academic-research -Method Post -ContentType 'application/json' -Body $body
```

Check **Executions → Build Research Report** for results. برای مشاهدهٔ نتیجه به اجرای مربوط در n8n مراجعه کنید.
