"""Persian narration, bilingual timed captions and sample-accurate edit points."""
from pathlib import Path
import asyncio, hashlib, subprocess
import numpy as np
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parent
TEMP = ROOT / ".render"
TEMP.mkdir(exist_ok=True)
FF = imageio_ffmpeg.get_ffmpeg_exe()
SR = 48000
VOICE = "fa-IR-DilaraNeural"
RATE = "+5%"
# Each pair of cues is one continuous camera shot.
LINES = [
 ("دو پایگاه علمی، دو نتیجه. یعنی دو مقاله پیدا کردیم؟",
  "Two databases. Two results. Did we find two papers?"),
 ("بیایید ردّ یک مقاله را از جست‌وجو تا گزارش دنبال کنیم.",
  "Let's follow one paper from search to report."),
 ("در فرم پژوهش، موضوع را می‌نویسیم. تشخیص تصویر با شبکه‌های عمیق.",
  "Enter a topic in the form: image recognition with deep networks."),
 ("زبان گزارش را فارسی می‌گذاریم. اگر مقاله‌ای مدّ نظرمان باشد، لینک یا شناسه‌اش را هم وارد می‌کنیم.",
  "Choose Persian for the report. Add a link or DOI to include a particular paper."),
 ("هوش مصنوعی، موضوع را به کلیدواژه‌های جست‌وجو تبدیل می‌کند.",
  "The AI turns the topic into search terms."),
 ("گردش کار، بر اساس رشته و دسترسی ما، پایگاه‌های عمومی و تخصصی را انتخاب می‌کند.",
  "The workflow chooses general and specialist databases based on discipline and access."),
 ("در این مثال، دو پایگاه همان مقاله را دربارهٔ یادگیری باقیمانده پیدا کرده‌اند.",
  "In this example, both databases return the same paper about residual learning."),
 ("شناسه‌ها یکی‌اند. پس یک مقاله داریم، با دو مسیر جست‌وجو که هر دو ثبت می‌شوند.",
  "The DOIs match. We keep one paper and both search records."),
 ("حالا عنوان، سال انتشار و شناسه را با اطلاعات ثبت‌شده در کراس‌رِف مقایسه می‌کنیم.",
  "Now compare the title, year and DOI with the Crossref record."),
 ("اگر مشخصات ناسازگار باشند یا مقاله پس گرفته شده باشد، وارد خلاصه نمی‌شود.",
  "Conflicting records and reported retractions are excluded from the summary."),
 ("اما تطبیق مشخصات، کیفیت پژوهش را تضمین نمی‌کند.",
  "Matching metadata does not guarantee research quality."),
 ("از یازده معیار، اینجا فقط دو مورد شواهد کافی دارند. بقیه منتظر بررسی‌اند.",
  "Only two of the eleven checks have enough evidence here. The rest are pending."),
 ("خلاصه از روی چکیده نوشته می‌شود. در این مقاله، پژوهشگران شبکه‌هایی تا صد و پنجاه و دو لایه را آزمایش کردند.",
  "The summary uses the abstract. Here, the researchers tested networks up to 152 layers deep."),
 ("برای بررسی جزئیات، از لینک زیرِ خلاصه به مقالهٔ اصلی برمی‌گردیم.",
  "Use the link below the summary to check the original paper."),
 ("در حالت پیش‌نمایش، گزارش را داخل خودِ اِن اِیت اِن می‌خوانیم.",
  "In preview mode, read the report inside n8n."),
 ("اگر ربات‌ها را تنظیم کرده باشیم، می‌توانیم تلگرام، بله، یا هر دو را انتخاب کنیم.",
  "With bots configured, choose Telegram, Bale, or both."),
 ("برای شروع، تنظیمات مدل را در فایل محیطی وارد کنید و کانتینر را بالا بیاورید.",
  "To start, configure the model in your .env file and start the container."),
 ("گردش کار را وارد و منتشر کنید. حالا با یک موضوع و حالت پیش‌نمایش امتحانش کنید.",
  "Import and publish the workflow. Try a topic in preview mode.")
]

def clip(i):
    key = hashlib.sha256((VOICE + RATE + LINES[i][0]).encode()).hexdigest()[:14]
    return TEMP / f"{key}.mp3"

async def generate():
    import edge_tts
    for i, (fa, _) in enumerate(LINES):
        if clip(i).exists():
            continue
        for attempt in range(4):
            try:
                tmp = clip(i).with_suffix(".part")
                await edge_tts.Communicate(fa, VOICE, rate=RATE).save(str(tmp))
                tmp.replace(clip(i))
                print(i, clip(i).name, flush=True)
                break
            except Exception:
                if attempt == 3:
                    raise
                await asyncio.sleep(2 + attempt)

def read(i):
    buf = subprocess.check_output([FF, "-loglevel","error","-i",str(clip(i)),
                                  "-ar",str(SR),"-ac","1","-f","f32le","-"])
    a = np.frombuffer(buf,"<f4")
    active = np.where(np.abs(a) > .003)[0]
    return a[max(0,active[0]-2400):active[-1]+4800]

def edit():
    start, audio = [], []
    for i in range(len(LINES)):
        audio.append(np.zeros(int(SR*(.55 if i%2==0 else .30)),dtype="f"))
        start.append(sum(map(len,audio))/SR)
        audio.append(read(i))
        if i%2:
            audio.append(np.zeros(int(SR*(1.9 if i==17 else .55)),dtype="f"))
    voice = np.concatenate(audio)
    start.append(len(voice)/SR)
    return voice, start

def subtitles(times, language):
    def stamp(t):
        m,ms = divmod(round(t*1000),1000)
        return f"00:{m//60:02}:{m%60:02},{ms:03}"
    path = ROOT / ("overview."+language+".srt")
    lines = []
    for i,pair in enumerate(LINES):
        end = times[i+1] - (.75 if i%2 else .15)
        lines.append(f"{i+1}\n{stamp(times[i])} --> {stamp(end)}\n{pair[int(language=='en')]}\n")
    path.write_text("\n".join(lines), encoding="utf-8")
    return path

if __name__ == "__main__":
    asyncio.run(generate())
    _, times = edit()
    print([round(t,2) for t in times])
    for lang in ("fa","en"):
        subtitles(times,lang)
