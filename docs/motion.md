# ساخت موشن‌گرافیک پژوهش دانشگاهی

[ویدیو](overview.mp4) · [فارسی](overview.fa.srt) · [English](overview.en.srt)

این ویدیو یک اجرای نمونه را با طراحی برداری بازسازی می‌کند. مسیر دو رکورد فرضی از مقالهٔ [یادگیری باقیمانده برای تشخیص تصویر](https://doi.org/10.1109/CVPR.2016.90) را می‌بینید. دو پایگاه، نتیجهٔ بررسی معیارها و پیام‌های خروجی برای توضیح منطق گردش‌کار شبیه‌سازی شده‌اند. عدد ۱۵۲ از [چکیدهٔ مقاله](https://openaccess.thecvf.com/content_cvpr_2016/html/He_Deep_Residual_Learning_CVPR_2016_paper.html) گرفته شده است.

برای تولید ویدیو روی ویندوز، پایتون ۳٫۱۳ و فونت وزیر متوسط لازم است. اگر فونت در پوشهٔ محلی کاربر نصب نشده، در متغیر `VAZIR_FONT` مسیر فایل را بدهید. دستورها را در ریشهٔ مخزن اجرا کنید. مرحلهٔ تولید گفتار، متن روایت را به سرویس آنلاین تبدیل متن به گفتار می‌فرستد. پس از ذخیره شدن صداها در `docs/.render`، می‌توانید تصویر و صدا را آفلاین ترکیب کنید. اسکریپت به فایل تنظیمات شخصی، حساب ربات یا نصب n8n نیازی ندارد.

## Build the film

The example follows two illustrative records for the same real [CVPR paper](https://doi.org/10.1109/CVPR.2016.90). The interface, search results, evidence statuses and delivery are animated examples. No bot messages are sent. The [original abstract](https://openaccess.thecvf.com/content_cvpr_2016/html/He_Deep_Residual_Learning_CVPR_2016_paper.html) describes tests on networks up to 152 layers deep.

Use Windows, Python 3.13, the standard Segoe UI, Georgia and Consolas fonts, and Vazir Medium. The renderer looks for `Vazir-Medium.ttf` under the current user's local Microsoft Windows Fonts directory. Set `$env:VAZIR_FONT` to an absolute font path to override it. Run from the repository root in PowerShell.

```powershell
python -m venv docs/.motion
docs/.motion/Scripts/python -m pip install -r docs/requirements-video.txt
docs/.motion/Scripts/python docs/voice.py
docs/.motion/Scripts/python docs/create-overview-video.py --proof
docs/.motion/Scripts/python docs/create-overview-video.py
```

- [voice.py](voice.py) contains the Persian script and English translation. It sends just the narration lines to an online speech service through edge-tts, caches the generated audio locally and calculates cue times from the recorded durations.
- [create-overview-video.py](create-overview-video.py) draws every frame from geometry and type using Skia and HarfBuzz. It synthesizes interface sounds, mixes them with the narration and encodes the result through FFmpeg. Rendering from the populated audio cache works offline.
- `--proof` writes two sample frames per shot into `docs/.render/proof.png`. The full render produces the 1080p MP4, cover image and two SRT files. Both subtitle tracks are also selectable in the MP4. Use the external SRT files if your player cannot display the embedded tracks.
- To edit the narration, keep two cues per scene in `LINES`. Run the last three commands again. Changing a cue regenerates its cached clip and shifts the chapter boundaries automatically.

## فصل‌ها · Chapters

| زمان | فارسی | English |
|---|---|---|
| 00:00 | دو نتیجه، دو مقاله؟ | Two results, two papers? |
| 00:09 | ورود موضوع و شناسه | Topic and manual DOI |
| 00:22 | انتخاب پایگاه‌ها | Search routing |
| 00:32 | ادغام رکوردهای تکراری | Deduplication |
| 00:44 | تطبیق مشخصات | DOI audit |
| 00:55 | یازده معیار شواهد | Evidence gates |
| 01:06 | خلاصه و پیوند منبع | Report and source |
| 01:19 | پیش‌نمایش و ارسال | Preview and delivery |
| 01:28 | راه‌اندازی | Local setup |
