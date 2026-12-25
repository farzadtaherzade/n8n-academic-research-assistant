import json, pathlib, subprocess, tempfile, wave
from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg

ROOT=pathlib.Path(__file__).resolve().parent
FF=imageio_ffmpeg.get_ffmpeg_exe()
SLIDES=[
 ('Academic Research Assistant','Research from a topic to a structured report',['n8n + Article Finder evidence principles','Academic discovery • DOI checks • structured summaries'],'Academic Research Assistant combines academic search with the evidence based source verification approach of Article Finder. The workflow takes a research topic and produces readable reports.'),
 ('01  Start a request','Form or webhook',['Topic, language, number of articles','Optional DOI or article links','Destination: preview, Telegram, Bale'],'Start with the research form or the webhook. Enter a topic, a translation language if needed, the number of articles, and optional links or DOI identifiers. Preview keeps the results inside n eight n.'),
 ('02  Find papers','Dynamic academic sources',['AI search strategist → search plan','Crossref • OpenAlex • DOAJ • Semantic Scholar','Europe PMC • ERIC • optional IEEE and Scopus'],'The search strategist generates academic keywords and identifies disciplines. The request builder selects general and specialist databases. Manual DOI lookups are combined with automatic search results.'),
 ('03  Verify the evidence','Article Finder integration',['Record search query, retrieved URL and time','Resolve DOI metadata with Crossref','Exclude identity conflicts and reported retractions'],'Each candidate carries search provenance. The DOI audit requests canonical metadata from Crossref. The evidence gate node checks identity and records a pending or rejected verdict. Unavailable information stays pending.'),
 ('04  Eleven gates','Evidence required for approval',['S1–S3: area, subject, search record','S4–S7: type, venue, credibility, identifiers','S8–S11: recency, tier, category, reading'],'The eleven gates include source suitability, indexing and identifiers, research category and extraction evidence. Human review is required for several gates. The workflow produces APA and IEEE reference drafts and never automatically approves a paper.'),
 ('05  Read and deliver','Formatted summaries',['Rank relevant, eligible papers','Introduction • methods • findings • limitations','Markdown + rich Telegram + Bale HTML'],'The model ranks and summarizes available abstracts in the requested language. Each article includes an original source link. The report retains verification data and formatted references, then routes to the selected messaging destination.'),
 ('06  Run it locally','Setup on Kiri / Docker Compose',['Copy .env.example to .env; configure AI credentials','kiri compose up -d','Import workflow.json, publish and open localhost:5678'],'Start Kiri, create your environment file, and enter the AI provider credentials. Run Kiri compose up dash d. Open n eight n on port five six seven eight, create the owner account, import the workflow JSON, and publish.'),
 ('07  Inspect a result','Research Form → Executions',['Choose Preview for your first run','Build Research Report: sourceVerification and sourceCoverage','README.md فارسی • README.en.md English'],'Try the preview mode first. Open the execution and inspect Build Research Report. The source verification and coverage fields show evidence and unavailable providers. The bilingual documentation explains each node and setup steps.')]

def font(size,bold=False): return ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf' if bold else 'C:/Windows/Fonts/arial.ttf',size)

def frame(slide,i):
    title,sub,points,_=slide
    img=Image.new('RGB',(1280,720),'#101c2c'); d=ImageDraw.Draw(img)
    d.rectangle((0,0,1280,8),fill='#45d3bd');d.text((72,54),'RESEARCH WORKFLOW  /  N8N',font=font(22,True),fill='#45d3bd')
    d.text((72,116),title,font=font(56,True),fill='#f5fbff');d.text((74,193),sub,font=font(32),fill='#b5c8dc')
    for j,line in enumerate(points):
        y=284+j*100
        d.rounded_rectangle((72,y,1208,y+79),radius=15,fill='#1d3046',outline='#344b66',width=2)
        d.ellipse((96,y+30,115,y+49),fill='#45d3bd');d.text((139,y+22),line,font=font(27,True),fill='#f0f7fd')
    d.line((72,644,1208,644),fill='#344b66',width=2);d.text((72,666),'Article Finder-inspired verification • Local n8n project',font=font(19),fill='#b5c8dc')
    d.text((1110,665),f'{i+1:02d} / {len(SLIDES):02d}',font=font(19,True),fill='#45d3bd')
    return img

def main():
    with tempfile.TemporaryDirectory() as tmp:
        temp=pathlib.Path(tmp); script=temp/'narrate.ps1'; manifest=temp/'slides.json'; manifest.write_text(json.dumps([s[3] for s in SLIDES]),encoding='utf-8')
        script.write_text("param($manifest,$out)\nAdd-Type -AssemblyName System.Speech\n$items=Get-Content -Raw -Encoding UTF8 $manifest | ConvertFrom-Json\nfor($i=0;$i -lt $items.Count;$i++){ $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.Rate=0; $s.SetOutputToWaveFile((Join-Path $out ('voice'+$i+'.wav'))); $s.Speak($items[$i]); $s.Dispose() }",encoding='utf-8')
        subprocess.run(['powershell','-NoProfile','-ExecutionPolicy','Bypass','-File',str(script),str(manifest),str(temp)],check=True)
        segments=[]
        for i,s in enumerate(SLIDES):
            png=temp/f'slide{i}.png'; frame(s,i).save(png); voice=temp/f'voice{i}.wav'; segment=temp/f'part{i}.mp4'
            with wave.open(str(voice)) as w: duration=w.getnframes()/w.getframerate()+.7
            subprocess.run([FF,'-hide_banner','-loglevel','error','-y','-loop','1','-i',str(png),'-i',str(voice),'-t',str(duration),'-c:v','libx264','-preset','fast','-crf','22','-pix_fmt','yuv420p','-r','25','-af','apad','-ar','44100','-c:a','aac','-b:a','96k',str(segment)],check=True)
            segments.append(segment)
        concat=temp/'concat.txt';concat.write_text('\n'.join("file '"+p.as_posix()+"'" for p in segments),encoding='utf-8')
        subprocess.run([FF,'-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(concat),'-c','copy','-movflags','+faststart',str(ROOT/'overview.mp4')],check=True)
    print(ROOT/'overview.mp4')
if __name__=='__main__': main()
