"""Frame-by-frame vector motion graphics. Run voice.py first, then this file."""
from functools import lru_cache
from contextlib import contextmanager
from math import sin, cos, pi, tau
from pathlib import Path
import os, subprocess, sys
import numpy as np
import skia as sk
import uharfbuzz as hb
from voice import TEMP, ROOT, FF, SR, edit, subtitles

W,H,FPS = 1920,1080,30
INK, WHITE, LIME, RED = "151631","FAF8EF","D5FE71","FF694E"
BLUE, PURPLE, PALE, GRAY = "4844E9","B6ACFF","E9E8FA","555578"
MINT = "2EEDBE"
DOI="10.1109/CVPR.2016.90"
fontdir=Path(os.environ["WINDIR"])/"Fonts"
vazir=Path(os.environ.get("VAZIR_FONT",Path(os.environ["LOCALAPPDATA"])/"Microsoft/Windows/Fonts/Vazir-Medium.ttf"))
files={"f":vazir, "b":fontdir/"segoeuib.ttf","e":fontdir/"segoeui.ttf",
       "m":fontdir/"consola.ttf","s":fontdir/"georgiai.ttf","h":fontdir/"arialbd.ttf"}
faces={k:(sk.Typeface.MakeFromFile(str(p)),hb.Face(p.read_bytes())) for k,p in files.items()}

def cl(x): return min(1,max(0,x))
def ease(x):
    u=cl(x)
    return u*u*u*(10+u*(6*u-15))
def out(x): return 1-(1-cl(x))**4
def lerp(a,b,u): return a+(b-a)*u
def mix(a,b,u):
    return "".join(f"{round(lerp(int(a[i:i+2],16),int(b[i:i+2],16),cl(u))):02X}" for i in [0,2,4])

@lru_cache(1024)
def paint(c,w=0,alpha=255):
    p=sk.Paint(Color=(alpha<<24)|int(c,16),AntiAlias=True)
    if w:
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeWidth(w)
        p.setStrokeCap(sk.Paint.kRound_Cap)
        p.setStrokeJoin(sk.Paint.kRound_Join)
    return p

def box(x,y,w,h,r,c,line=0,a=1):
    if w>0 and h>0:
        g.drawRoundRect(sk.Rect.MakeXYWH(x,y,w,h),r,r,paint(c,line,round(255*cl(a))))

def dot(x,y,r,c,line=0,a=1):
    if r>0: g.drawCircle(x,y,r,paint(c,line,round(255*cl(a))))

def ln(x,y,X,Y,c,w=2,a=1):
    g.drawLine(x,y,X,Y,paint(c,w,round(255*cl(a))))

def path(pts,c,w=0,a=1):
    p=sk.Path()
    p.moveTo(*pts[0])
    for xy in pts[1:]: p.lineTo(*xy)
    if not w: p.close()
    g.drawPath(p,paint(c,w,round(255*cl(a))))

@contextmanager
def at(x=0,y=0,z=1,angle=0):
    g.save()
    g.translate(x,y)
    if z!=1: g.scale(max(.0001,z),max(.0001,z))
    if angle: g.rotate(angle)
    try: yield
    finally: g.restore()

@lru_cache(1500)
def shape(text,size,face):
    tf,hf=faces[face]
    font=sk.Font(tf,size)
    font.setHinting(sk.FontHinting.kNone)
    font.setSubpixel(True)
    font.setEdging(sk.Font.Edging.kAntiAlias)
    f=hb.Font(hf)
    b=hb.Buffer()
    # Persian passages are RTL with LTR runs for numbers.
    if face=="f" and not text.isdecimal():
        import re
        text=re.sub("[۰-۹]+",lambda m:m[0][::-1],text)
    b.add_str(text)
    b.guess_segment_properties()
    if text.isdecimal(): b.direction="ltr"
    hb.shape(f,b)
    positions=[]
    x=0
    k=size/hf.upem
    for p in b.glyph_positions:
        positions.append(sk.Point(x+p.x_offset*k,-p.y_offset*k))
        x+=p.x_advance*k
    builder=sk.TextBlobBuilder()
    builder.allocRunPos(font,[i.codepoint for i in b.glyph_infos],positions)
    return builder.make(),x

def txt(text,x,y,size,c=INK,face="f",align="c",limit=1540,a=1):
    if not text or a<=0: return 0
    blob,width=shape(text,size,face)
    scale=min(1,limit/max(1,width))
    with at(x,y,scale):
        g.drawTextBlob(blob,-width*{"l":0,"c":.5,"r":1}[align],0,paint(c,0,round(255*cl(a))))
    return width*scale

def reveal(text,x,y,size,c,u,face="f",align="c",limit=1400):
    k=out(u)
    if k<=0: return
    with at():
        g.clipRect(sk.Rect.MakeXYWH(-2000,y-size*1.35,4400,size*1.72))
        txt(text,x,y+size*1.35*(1-k),size,c,face,align,limit,k)

def tick(x,y,q,c=INK,r=16):
    k=cl(q*2.7)
    if k: ln(x-r,y,x-r+.69*r*k,y+.67*r*k,c,r*.24)
    k=cl((q-.37)/.63)
    if k: ln(x-r*.31,y+r*.67,x+r*(1.17*k-.31),y+r*(.67-1.42*k),c,r*.24)

def label(text,x,y,w,c,bg,face="m",size=23):
    box(x-w/2,y-24,w,48,24,bg)
    txt(text,x,y+8,size,c,face,limit=w-22)

def wire(x,y,X,Y,t,c,bead=None,w=2,opacity=1):
    # Symmetric cubic, progressively drawn; moving tracer follows the curve.
    def xy(k):
        return (lerp(x,X,k*(1.5+k*(k-1.5))),lerp(y,Y,k*k*(3-2*k)))
    if t<1:
        path([xy(i*cl(t)/36) for i in range(37)],c,w,opacity)
    else:
        p=sk.Path()
        p.moveTo(x,y)
        p.cubicTo((x+X)/2,y,(x+X)/2,Y,X,Y)
        g.drawPath(p,paint(c,w,round(255*opacity)))
    if bead and t>0:
        v=ease(t%1)
        for j in range(6,0,-1):
            dot(*xy(max(0,v-.012*j)),8-j,bead,a=(7-j)/9)
        dot(*xy(v),8,bead)

def rosette(x,y,r,t,c,w=2,n=36):
    # Parametric wire sculpture of overlapping, precessing elliptical layers.
    with at(x,y,1,t*5):
        for j in range(n):
            u=j/n
            with at(.18*r*sin(t*.71+tau*u),.12*r*cos(t*.57+tau*u),1,u*180):
                h=r*(.53+.13*sin(t*.82+u*tau))
                g.drawOval(sk.Rect.MakeLTRB(-r,-h,r,h),paint(c,w))

def stack(x,y,t,z,c,accent):
    # Orthographic projection of a turning neural lattice with residual arc.
    def proj(i,j,k):
        a=.37+.22*sin(t*.65)
        return (i*37*cos(a)+j*24*sin(a),k*22+j*11*cos(a)-i*9*sin(a))
    with at(x,y,z):
        for i in range(-3,4):
            q=cl(1-abs((t*.84%1)*9-4.5-i)*.94)
            color=mix(c,accent,q)
            for j in range(-2,3):
                path([proj(i,j,-2),proj(i,j,2)],color,1.3,.65)
                path([proj(i,-2,j),proj(i,2,j)],color,1.3,.65)
                for k in range(-2,3):
                    dot(*proj(i,j,k),2+q*2,color)
        for j in [-2,2]:
            for k in [-2,2]: path([proj(-3,j,k),proj(3,j,k)],c,1,.4)

def paper(x,y,z,angle,t,source="Crossref",accent=BLUE):
    with at(x,y,z,angle):
        for j in (20,13,6):
            box(-220+j*.44,-262+j,440,534,20,INK,a=.12)
        box(-220,-262,440,534,18,WHITE)
        box(-220,-262,440,534,18,INK,2)
        dot(-176,-216,12,accent)
        txt(source,-151,-207,25,INK,"b","l")
        txt("2016",186,-207,23,INK,"m","r")
        ln(-184,-182,184,-182,INK)
        txt("Deep Residual Learning",-184,-127,32,INK,"b","l",370)
        txt("for Image Recognition",-184,-86,32,INK,"b","l",370)
        txt("K. He   /   X. Zhang   /   S. Ren   /   J. Sun",-184,-48,17,GRAY,"e","l",376)
        box(-184,-18,368,198,8,INK)
        stack(0,81,t,1.08,PURPLE,LIME)
        box(-184,196,368,49,8,LIME)
        txt(DOI,0,229,26,INK,"m")

def pointer(x,y,k=0):
    with at(x,y,1-.16*k,-10):
        p=[(0,0),(5,46),(16,34),(25,53),(35,48),(25,30),(42,28),(0,0)]
        path(p,INK,8)
        path(p,WHITE)
        if k>0: dot(0,0,36*(1-k)+8,RED,4,k)

def opener(t,b,d):
    v=ease((t-b+.05)/1.12)
    z=ease((t-b-1.05)/1.4)
    for i in range(3):
        dot(800,438,295+i*86+sin(t*.72)*21,PURPLE,1.6,.24)
    rosette(800,442,307+22*cos(.89*t),t,PURPLE,1.6,32)
    for j in [1,-1]:
        k=out((t-.05-(j+1)*.12)/.97)
        x=800+j*(360-194*v+41*z+(1-k)*285)
        y=407+80*(1-k)+sin(t*1.23+j)*11-v*83
        paper(x,y,(.93+.055*k)*(1-.26*v),j*(7+5*v+20*(1-k)),t,
              "OpenAlex" if j==1 else "Crossref",RED if j==1 else BLUE)
    q=out((t-1.55)/.61)
    if q>0 and v<1:
        with at(800,408,q*(1-v),-12*q):
            dot(0,0,93,LIME)
            txt("؟",0,46,145)
    if v<.5: reveal("دو نتیجه، دو مقاله؟",800,790+60*v,84,WHITE,(t-.64)/.61)
    if v:
        box(0,621,1600,240,0,INK,a=v)
        reveal("از جست‌وجو تا گزارش",800,753,86,LIME,(t-b-.22)/.8)
        reveal("Academic Research Assistant",800,816,32,WHITE,(t-b-.55)/.76,"s")

def form(t,b,d):
    p=ease((t-b+.15)/1)
    u=out(t/.84)
    k=ease((t-b-2.35)/.8)
    x=442-35*k
    with at(x,449,.92+.08*u):
        rosette(0,-46,260,t,BLUE,2.1,38)
        dot(0,-46,138,BLUE)
        # Magnifying glass turns into a plus.
        dot(-14,-57,46*(1-p)+.01,WHITE,11)
        ln(-14+34*(1-p),-57+34*(1-p),62-76*p,19-9*p,WHITE,11)
        if p:
            ln(-14,-57,-14,-120,WHITE,11,p)
            ln(-14-63*p,-57,-14+63*p,-57,WHITE,11)
        reveal("موضوع پژوهش",0,322-64*p,56,INK,t/.7)
        if p:
            box(-310,221,620,137,0,PALE,a=p)
            reveal("افزودن مقالهٔ دلخواه",0,315,53,INK,(t-b)/.74)
    with at(1100+144*(1-u),446,1+.045*k,-5*(1-u)):
        box(-326,-303,676,656,30,BLUE)
        box(-338,-320,676,656,30,WHITE)
        box(-338,-320,676,656,30,INK,2)
        dot(-280,-267,12,RED)
        txt("Research Form",-252,-255,32,INK,"b","l")
        txt("n8n",288,-256,27,GRAY,"m","r")
        ln(-290,-223,290,-223,INK)
        txt("Topic",-288,-175,24,GRAY,"e","l")
        box(-290,-151,580,80,14,BLUE if not p else PALE,2)
        topic="تشخیص تصویر با شبکه‌های عمیق"
        n=int(len(topic)*cl((t-.78)/max(1,b-2)))
        width=txt(topic[:n],257,-101,32,INK,"f","r",520)
        if not p and sin(t*10)>-.3: ln(252-width,-130,252-width,-94,BLUE,3)
        for a,name,value in [(-290,"Translate to","Persian"),(-80,"Articles","3"),(80,"Destinations","preview")]:
            txt(name,a,-19,21,GRAY,"e","l")
            reveal(value,a,25,30,BLUE,(t-b-(a+290)/700)/.5,"b","l")
        txt("Article links or DOI",-290,90,23,GRAY,"e","l")
        box(-290,111,580,65,10,mix(PALE,LIME,k))
        reveal(DOI,-269,154,29,INK,(t-b-2.76)/.55,"m","l")
        s=ease((t-d+1.65)/.88)
        box(-290,213,580,74,14,INK if t<d-.84 else BLUE)
        txt("Submit",0,261,28,WHITE,"b")
        pointer(240-180*s,155+115*s,cl(1-abs(t-d+.84)*6))

def search(t,b,d):
    k=ease((t-b+.45)/1.21)
    # A query fans out into keywords, then into supported providers.
    X=lerp(599,249,k)
    Y=443
    for j in range(3):
        y=Y+140*(j-1)
        u=(t-.55-.2*j)/1.2
        wire(X+62,Y,X+260,y,u,PURPLE,LIME,3)
    if k:
        for i in range(6):
            y=185+i*103
            u=(t-b-.09*i)/1.54
            wire(X+585,Y+140*(i//2-1),1195,y,u,PURPLE,LIME,2,.75)
    for i,term in enumerate(["Image recognition","Deep learning","Residual networks"]):
        y=Y+140*(i-1)
        q=out((t-1.08-.32*i)/.63)
        with at(X+421,y,q):
            box(-175,-42,350,84,15,PALE)
            txt(term,0,10,29,INK,"b")
    with at(X,Y,out(t/.85)):
        rosette(0,0,133+sin(t*2)*9,t*1.6,LIME,1.8,24)
        dot(0,0,83,LIME)
        txt("AI",0,25,76,INK,"h")
        txt("Search Strategist",0,221,24,WHITE,"m")
    for j,term in enumerate(["Crossref","OpenAlex","DOAJ","Semantic Scholar","IEEE Xplore","Scopus"]):
        y=185+j*103
        q=out((t-b-.52-j*.105)/.68)
        with at(1334,y,q):
            box(-166,-39,332,78,16,LIME if j<4 else PURPLE)
            if j<4: dot(-132,0,9,INK)
            else:
                dot(-138,0,7,INK,3)
                ln(-131,0,-115,0,INK,3)
                ln(-119,0,-119,7,INK,3)
            txt(term,-99,9,26,INK,"b","l",245)
    reveal("انتخاب پایگاه بر اساس موضوع و دسترسی" if k else "ساخت کلیدواژه از موضوع",
           800,795,47,WHITE,(t-b+.4)/.8 if k else (t-.7)/.7)
    if k:
        reveal("نیازمند دسترسی",1334,773,24,PURPLE,(t-b-1.65)/.64)

def merge(t,b,d):
    k=ease((t-b+.1)/1.35)
    u=ease((t-b-1.53)/1.34)
    p=ease((t-b-3)/1.44)
    for j in [-1,1]:
        x=800+j*(364-364*u)-360*p
        y=422-33*k+sin(1.25*t)*7
        src="Crossref" if j<0 else "OpenAlex"
        a=out((t-.05-(j+1)*.12)/.98)
        if p:
            wire(x+242,y,1020,y+j*100,(t-b-2.9)/1.37,BLUE,RED,3)
            with at(1200,y+j*100,out((t-b-3.72-.11*j)/.62)):
                box(-190,-55,380,110,16,INK)
                txt(src,0,0,33,WHITE,"b")
                txt("query  /  URL  /  time",0,33,21,LIME,"m")
        if j<0 or u<1:
            paper(x+100*j*(1-a),y+196*(1-a),a*(.98-.19*k+.31*u),j*(5+14*(1-a))*(1-k),t,
                  src if u<.95 else "CVPR",BLUE if j<0 else RED)
    q=out((t-2.18)/.77)*(1-u)
    if q>0:
        for j in [-1,1]:
            with at(800+j*364*(1-u),610+30*k,q):
                box(-256,-53,512,106,17,INK)
                txt(DOI,0,12,39,LIME,"m")
        with at(800,614,q):
            dot(0,0,44,BLUE)
            txt("=",0,17,62,WHITE,"b")
    if u<.5:
        reveal("دو رکورد با یک شناسه",800,800,56,INK,(t-.75)/.8)
    else:
        reveal("یک مقاله، دو مسیر جست‌وجو",800,800,56,INK,(t-b-2.09)/.72)
    if p:
        reveal("سابقهٔ جست‌وجو",1200,205,40,BLUE,(t-b-3.65)/.7)

def audit(t,b,d):
    u=ease((t-b+.05)/.97)
    x=425+90*u
    rosette(x,439,304+15*cos(t*.7),t,BLUE,1.8,29)
    paper(x,444,.99-.08*u,-6+4*u+1.6*sin(.87*t),t,"CVPR")
    v=cl((t-.6)/3.48)
    if 0<v<1:
        y=207+492*v
        box(x-259,y-27,518,54,10,LIME,a=.38)
        ln(x-276,y,x+276,y,RED,4)
        dot(x+276,y,8,RED)
    with at(1120+41*sin(.37*t),445,1-.08*u):
        if u<1:
            with at(0,-110*u):
                reveal("Crossref",0,-244,65,WHITE,t/.8,"s")
                for i,(tag,value) in enumerate([("Title","Deep Residual Learning…"),("Year","2016"),("DOI",DOI)]):
                    k=out((t-.6-i*1.16)/.65)
                    y=-125+125*i
                    box(-308,y-46,616*k,94,15,"28294C")
                    q=out((t-1.05-i*1.16)/.65)
                    txt(tag,-275,y+9,24,PURPLE,"m","l",90,q)
                    txt(value,-169,y+9,26,WHITE,"b" if i==0 else "m","l",375,q)
                    dot(254,y,24*q,LIME)
                    tick(254,y,cl((t-1.23-i*1.16)/.45),INK,13)
                reveal("مشخصات یکسان است",0,278,45,LIME,(t-4)/.67)
        if u:
            box(-360,-385,720,790,0,INK,a=u)
            reveal("چه مواردی حذف می‌شوند؟",0,-220,52,WHITE,(t-b-.22)/.7)
            for i,(fa,en) in enumerate([("تعارض در مشخصات","Conflict"),("گزارش پس‌گرفتن مقاله","Retraction")]):
                q=out((t-b-.75-i*1.57)/.7)
                with at(0,-82+151*i,q):
                    box(-320,-53,640,106,16,RED)
                    ln(-282,-10,-259,13,INK,5)
                    ln(-282,13,-259,-10,INK,5)
                    txt(en,-230,9,26,INK,"m","l")
                    txt(fa,287,11,34,INK,"f","r",354)
            reveal("این مقاله در فهرست می‌ماند",0,255,42,LIME,(t-b-3.67)/.68)

def gates(t,b,d):
    p=ease((t-b+.38)/1.32)
    x=800-354*p
    with at(x,444,1-.065*p):
        for i in range(11):
            a=tau*i/11-pi/2
            q=out((t-.18-i*.042)/1.03)
            ispass=i in (2,3)
            hit=ease((t-b-1.28-i*.09)/.55) if ispass else 0
            c=mix(PURPLE,LIME,hit)
            with at(0,0,q,(-24*(1-q))+a*180/pi):
                for j in range(9):
                    theta=(j-4)*.048
                    with at(0,0,1,theta*180/pi):
                        ln(210,0,272+12*sin(t*1.56+i+j*.23)+hit*22,0,c,6)
            with at(333*cos(a),333*sin(a),q):
                dot(0,0,32,c)
                txt(f"S{i+1}",0,8,23,INK,"m")
        if p<.45:
            dot(0,0,172,WHITE)
            tick(0,-32,cl(t-.13),BLUE,59)
            reveal("تطبیق مشخصات",0,82,32,INK,(t-.52)/.67)
        else:
            k=out((t-b-1.2)/.68)
            reveal("۲" if k else "۰",0,32,148,LIME,(t-b-.18)/.66)
            reveal("از ۱۱ معیار",0,111,42,WHITE,(t-b-.4)/.65)
    if p<.4:
        reveal("کیفیت پژوهش هنوز نیاز به بررسی دارد",800,841,37,WHITE,(t-.95)/.72)
    if p:
        with at(1130+60*(1-p),426):
            reveal("بررسی شواهد",0,-196,67,WHITE,(t-b-.09)/.7)
            for i,(tag,title) in enumerate([("S3","ثبت سابقهٔ جست‌وجو"),("S4","نوع انتشار مقاله"),("۹","در انتظار بررسی")]):
                q=out((t-b-1.22-i*.45-(1.26 if i==2 else 0))/.6)
                with at(0,-65+i*121,q):
                    box(-297,-48,594,96,18,LIME if i<2 else PURPLE)
                    txt(tag,-253,11,32,INK,"f" if i==2 else "m","l")
                    if i==2:
                        dot(-147,0,19,INK,3)
                        ln(-147,0,-147,-13,INK,3)
                        ln(-147,0,-137,7,INK,3)
                    else: tick(-147,0,q,INK,18)
                    txt(title,254,12,36,INK,"f","r",362)
            reveal("Article Finder  /  Evidence Gates",0,307,23,WHITE,(t-b-4.1)/.8,"m")

def report(t,b,d):
    u=ease((t-b+.04)/1.31)
    k=ease((t-3.54)/2.38)
    with at(425-60*u,428,1-.16*u):
        stack(0,-65-87*k,t,1.93+.18*sin(.72*t),BLUE,RED)
        if k:
            reveal(str(int(152*k)).translate(str.maketrans("0123456789","۰۱۲۳۴۵۶۷۸۹")),0,169,196,INK,(t-3.58)/.76)
            reveal("لایه",0,258,64,BLUE,(t-4.01)/.71)
        else:
            reveal("خلاصه از روی چکیده",0,244,51,INK,(t-.39)/.65)
    with at(1110-73*u,450, .94+.12*u+.0035*t):
        box(-335,-324,714,680,27,BLUE)
        box(-351,-338,714,680,27,WHITE)
        box(-351,-338,714,680,27,INK,2)
        txt("CVPR   /   2016",-296,-270,23,GRAY,"m","l")
        label("در انتظار بررسی",196,-279,210,INK,PALE,"f")
        reveal("یادگیری باقیمانده برای تشخیص تصویر",300,-187,39,INK,t/.7,"f","r",610)
        ln(-297,-146,303,-146,INK)
        for i,(tag,value) in enumerate([("روش","آموزش شبکه با یادگیری اختلاف ورودی و خروجی"),("یافته","آزمایش شبکه‌هایی با عمق حداکثر ۱۵۲ لایه"),("محدودیت","این خلاصه فقط به چکیده متکی است")]):
            y=-79+i*113
            q=out((t-[1.13,4.14,6.32][i])/.8)
            reveal(tag,302,y,26,BLUE,q,"f","r")
            if i==1: box(309-578*k,y+16,578*k,46,6,LIME)
            reveal(value,302,y+48,30,INK,q,"f","r",605)
        box(-298,239,607,67,13,mix(PALE,LIME,u))
        txt("doi.org/"+DOI,-276,282,27,INK,"m","l")
        path([(248,288),(278,258),(255,258)],INK,3)
        ln(278,258,278,281,INK,3)
        s=ease((t-b-1.11)/1.32)
        if u: pointer(316-88*s,131+151*s,cl(1-abs(t-b-2.57)*5))
    if u:
        reveal("پیوند مقالهٔ اصلی",359,756,42,BLUE,(t-b-1.51)/.83)

def delivery(t,b,d):
    u=ease((t-b+.15)/1)
    x=800-391*u
    with at(x,428,.93+.1*out(t/.91)-.15*u):
        box(-352,-251,704,517,32,INK)
        box(-336,-235,672,470,18,WHITE)
        for j in range(3): dot(-300+26*j,-198,7,[RED,PURPLE,BLUE][j])
        txt("n8n   /   Executions",291,-189,26,GRAY,"m","r")
        ln(-334,-163,332,-163,INK)
        reveal("Build Research Report",0,-86,43,INK,t/.68,"b")
        for j,v in enumerate(["formattedReportMarkdown","sourceVerification","sourceCoverage"]):
            s=out((t-.59-j*.38)/.69)
            y=-10+71*j
            box(-285,y-31,570*s,56,10,LIME if j==0 else PALE)
            txt(v,-255,y+5,24,INK,"m","l",480,s)
            tick(245,y-3,s,BLUE,11)
        box(-413,251,826,28,12,INK)
        if u<.95:
            with at(0,346,1-u):
                label("preview",0,0,215,INK,LIME,"m",30)
    for i,name in enumerate(["Telegram","بله"]):
        y=289+i*275
        s=(t-b-.53-i*.68)/1.3
        if s>0:
            wire(718,438,1100,y,s,WHITE,LIME,3)
        q=out((s-.55)/.54)
        with at(1260,y,q):
            box(-185,-95,370,190,32,WHITE)
            dot(-101,0,50,BLUE if i==0 else MINT)
            if i==0:
                path([(-137,-1),(-69,-29),(-82,28),(-106,11),(-84,-10),(-116,7)],WHITE)
                txt(name,-26,11,35,INK,"b","l")
            else:
                box(-130,-22,58,43,14,INK)
                path([(-119,12),(-118,33),(-91,11)],INK)
                tick(-101,-1,q,WHITE,11)
                txt(name,39,11,45,INK)
            if t>b+3.18:
                dot(156,-75,26*cl((t-b-3.18)*6),LIME)
                tick(156,-75,cl((t-b-3.32)*5),INK,13)
    if u:
        reveal("ارسال اختیاری با ربات‌های تنظیم‌شده",813,806,45,WHITE,(t-b-.43)/.75)
        reveal("both",908,450,29,LIME,(t-b-3.24)/.76,"m")

def setup(t,b,d):
    k=ease((t-b+.23)/1.16)
    u=ease((t-b-2.38)/1.12)
    with at(800,446):
        rosette(0,0,393+sin(t*.56)*22,t,BLUE,2.3,36)
        if u<1:
            with at(0,-156*u,1-.52*u):
                box(-571,-252,1168,538,32,RED)
                box(-586,-269,1168,538,32,INK)
                for j in range(3): dot(-527+j*32,-207,9,[RED,LIME,PURPLE][j])
                txt("localhost   /   5678",521,-197,28,WHITE,"m","r")
                ln(-584,-154,580,-154,GRAY)
                if k<1:
                    with at(-55*k,0,1-.08*k):
                        reveal(".env.example  →  .env",-506,-70,43,LIME,t/.72,"b","l")
                        reveal("AI_BASE_URL     AI_MODEL     AI_API_KEY",-506,3,33,WHITE,(t-.62)/.7,"m","l")
                        line="docker compose up -d"
                        s=cl((t-2.38)/2.18)
                        txt(">",-506,163,43,RED,"m","l")
                        w=txt(line[:int(s*len(line))],-444,163,46,WHITE,"m","l")
                        if sin(t*10)>0: box(-436+w,126,5,45,1,LIME)
                if k:
                    box(-583,-148,1162,371,22,INK,a=k)
                    reveal("Import workflow.json",0,-6,57,WHITE,(t-b+.14)/.73,"m")
                    q=out((t-b-.98)/.55)
                    with at(0,125,q):
                        box(-157,-46,314,92,16,LIME)
                        txt("Publish",0,13,39,INK,"b")
                        pointer(88,15,cl(1-abs(t-b-1.78)*6))
        if u:
            with at(0,0,u):
                dot(0,0,351,LIME)
                txt("n8n",0,-140,62,BLUE,"b")
                txt("اولین جست‌وجو",0,-16,75,INK)
                txt("را شروع کنید",0,86,75,INK)
                label("preview",0,180,255,WHITE,INK,"m",34)
                box(-520,257,1040,91,45,INK)
                txt("localhost:5678/form/academic-research-form",0,313,36,WHITE,"m")

SCENES=[opener,form,search,merge,audit,gates,report,delivery,setup]
BGS=[INK,PALE,INK,WHITE,INK,BLUE,PALE,BLUE,PALE]
TAGS=["ACADEMIC RESEARCH","RESEARCH FORM","SEARCH PLAN","DEDUPLICATION","DOI AUDIT","EVIDENCE GATES","RESEARCH REPORT","DELIVERY","LOCAL SETUP"]

def shot(i,t):
    bg=BGS[i]
    dark=bg in (INK,BLUE)
    fg=WHITE if dark else INK
    s=cuts[i]
    with at():
        box(-1,-1,1602,902,0,bg)
        SCENES[i](t-s,times[i*2+1]-s,cuts[i+1]-s)
        with at(73,55):
            for j in range(3):
                y=9*sin(2*t+j*2)
                if j: ln((j-1)*23,9*sin(2*t+(j-1)*2),j*23,y,fg,3)
                dot(j*23,y,7,fg)
            txt("n8n",68,10,30,fg,"b","l")
            txt("/  "+TAGS[i],151,9,23,fg,"m","l")
            txt(f"{i+1:02}   /   09",1453,9,23,fg,"m","r")
        for j in range(9):
            x=73+162*j
            box(x,876,151,4,2,fg,a=.21)
            box(x,876,151*cl((t-cuts[j])/(cuts[j+1]-cuts[j])),4,2,RED if not dark else LIME)

def draw(t):
    i=max(0,min(8,sum(t>=s for s in cuts)-1))
    shot(i,t)
    if i<8 and cuts[i+1]-t<.62:
        q=ease(1-(cuts[i+1]-t)/.62)
        # Curved traveling matte and two offset leading rims.
        with at():
            x=lerp(-1235,805,q)
            y=300 if i%2 else 600
            dot(x,y,1200,RED)
            dot(x,y,1160,LIME)
            g.clipPath(sk.Path().addCircle(x,y,1120),doAntiAlias=True)
            shot(i+1,cuts[i+1])
    surface.flushAndSubmit()

def canvas(w,h):
    global g, pix, surface
    pix=np.empty((h,w,4),dtype=np.uint8)
    info=sk.ImageInfo.Make(w,h,sk.ColorType.kBGRA_8888_ColorType,sk.AlphaType.kPremul_AlphaType)
    surface=sk.Surface.MakeRasterDirect(info,pix)
    g=surface.getCanvas()
    g.scale(w/1600,h/900)

def proofs():
    canvas(800,450)
    sheet=sk.Surface(1600,450*9)
    for i in range(9):
        for j,t in enumerate([times[i*2+1]-1.12,cuts[i+1]-1.21]):
            draw(t)
            sheet.getCanvas().drawImage(surface.makeImageSnapshot(),800*j,450*i)
    sheet.makeImageSnapshot().save(str(TEMP/"proof.png"),sk.kPNG)

def sound():
    # Original procedural foley. No music, samples, or downloaded effects.
    from scipy.signal import butter,sosfilt
    rng=np.random.default_rng(42)
    audio=np.column_stack([voice,voice])*.84
    def fx(t,kind,vol=.09,pan=0):
        n=int(SR*{"swipe":.6,"paper":.31,"key":.07,"tap":.18}[kind])
        x=np.arange(n)/SR
        noise=rng.standard_normal(n)
        if kind in ("swipe","paper"):
            filt=butter(2,[280,1500] if kind=="swipe" else [1600,5400],fs=SR,btype="bandpass",output="sos")
            a=sosfilt(filt,noise)*np.sin(pi*x/x[-1])**4
            pan=np.linspace(-.75,.75,n)
        else:
            f=1250 if kind=="key" else 590
            a=(.6*np.sin(tau*f*x*(1-.38*np.tanh(56*x)))+.25*noise)*np.exp(-x*49)
            a+=.4*np.sin(tau*193*x)*np.exp(-x*70)
        j=round(t*SR)
        audio[j:j+n,0]+=vol*a*np.sqrt(1-pan)
        audio[j:j+n,1]+=vol*a*np.sqrt(1+pan)
    for t in cuts[1:-1]: fx(t-.63,"swipe",.09)
    for i,local in enumerate([[.2,.46,1.66],[3.1,8.35],[1.3,1.63,1.97],[.3,.55,2.52],[1.41,2.56,3.7],[.61],[1.4,4.52,6.53],[.89,1.25,1.61],[.64]]):
        for j,t in enumerate(local): fx(cuts[i]+t,"tap",.085,.32*sin(j*3+1))
    for i,t in [(0,.1),(0,4.98),(3,7.44),(6,8.28),(8,8.7)]: fx(cuts[i]+t,"paper",.057)
    for i,t,step,n in [(1,.8,.122,28),(8,2.39,.12,18)]:
        for j in range(n): fx(cuts[i]+t+j*step,"key",rng.uniform(.018,.04),.2)
    for i,t in [(1,cuts[2]-cuts[1]-.84),(3,7.8),(5,5.91),(6,10.94),(7,7.44),(8,7.38)]:
        fx(cuts[i]+t,"tap",.125)
    wav=TEMP/"mix.wav"
    subprocess.run([FF,"-v","error","-y","-f","f32le","-ar",str(SR),"-ac","2","-i","-",
                    "-af","loudnorm=I=-16:LRA=8:TP=-1.5","-ar",str(SR),str(wav)],
                   input=audio.astype("<f4").tobytes(),check=True)
    return wav

def render():
    wav=sound()
    canvas(W,H)
    movie=TEMP/"overview.mp4"
    args=[FF,"-v","error","-y","-f","rawvideo","-pix_fmt","bgra","-s",f"{W}x{H}","-r",str(FPS),"-i","-",
          "-i",str(wav),"-i",str(subtitles(times,"fa")),"-i",str(subtitles(times,"en")),
          "-map","0:v","-map","1:a","-map","2:s","-map","3:s",
          "-c:v","libx264","-preset","veryfast","-crf","15","-pix_fmt","yuv420p",
          "-vf","scale=out_color_matrix=bt709","-colorspace","bt709","-color_trc","bt709","-color_primaries","bt709",
          "-c:a","aac","-b:a","192k","-metadata:s:a:0","language=fas","-c:s","mov_text",
          "-metadata:s:s:0","language=fas","-metadata:s:s:1","language=eng","-disposition:s:0","0",
          "-disposition:s:1","0","-movflags","+faststart",str(movie)]
    frames=round(cuts[-1]*FPS)
    with subprocess.Popen(args,stdin=subprocess.PIPE) as proc:
        for i in range(frames):
            draw(i/FPS)
            proc.stdin.write(memoryview(pix).cast('B'))
            if i%300==0: print(i,frames,flush=True)
        proc.stdin.close()
        if proc.wait(): raise RuntimeError("Encoding failed")
    finish(movie)

def optional_captions(movie):
    """Some MOV muxers enable the first caption even with disposition 0."""
    with movie.open("r+b") as f:
        def boxes(start, end):
            while start+8<=end:
                f.seek(start)
                size=int.from_bytes(f.read(4),"big")
                kind=f.read(4)
                if size<8 or start+size>end:
                    raise ValueError("Unexpected MP4 box")
                yield kind, (start+8,start+size)
                start+=size
        moov=next(span for kind,span in boxes(0,movie.stat().st_size) if kind==b"moov")
        for kind,span in boxes(*moov):
            if kind!=b"trak": continue
            track=dict(boxes(*span))
            media=dict(boxes(*track[b"mdia"]))
            f.seek(media[b"hdlr"][0]+8)
            if f.read(4)!=b"sbtl": continue
            flag=track[b"tkhd"][0]+3
            f.seek(flag)
            value=f.read(1)[0]
            f.seek(flag)
            f.write(bytes([value & 0xfe]))

def finish(movie):
    """Add seekable chapter boundaries, and use an actual frame as the cover."""
    meta=TEMP/"chapters.txt"
    chapters=["دو نتیجه، دو مقاله؟","ورود موضوع و شناسه","جست‌وجوی علمی",
              "ادغام رکوردهای تکراری","تطبیق مشخصات","یازده معیار شواهد",
              "گزارش فارسی","پیش‌نمایش و ارسال","راه‌اندازی"]
    data=[";FFMETADATA1","title=Academic Research Assistant | n8n"]
    for i,title in enumerate(chapters):
        data.extend(["[CHAPTER]","TIMEBASE=1/1000",f"START={round(cuts[i]*1000)}",
                     f"END={round(cuts[i+1]*1000)}","title="+title])
    meta.write_text("\n".join(data)+"\n", encoding="utf-8")
    final=TEMP/"final.mp4"
    # Retain the original bitstream when it fits in a regular GitHub repository.
    video=[] if movie.stat().st_size<99_000_000 else [
        "-c:v","libx264","-preset","fast","-crf","17","-pix_fmt","yuv420p"]
    subprocess.run([FF,"-v","error","-y","-i",str(movie),"-f","ffmetadata","-i",str(meta),
                    "-map","0:v","-map","0:a","-map","0:s","-map_metadata","1","-map_chapters","1",
                    "-c","copy",*video,"-disposition:s:0","0","-disposition:s:1","0",
                    "-movflags","+faststart",str(final)],check=True)
    subprocess.run([FF,"-v","error","-y","-ss","3.4","-i",str(final),"-frames:v","1",
                    "-vf","scale=1280:720","-q:v","2",str(ROOT/"overview.jpg")],check=True)
    optional_captions(final)
    final.replace(ROOT/"overview.mp4")

if __name__=="__main__":
    voice,times=edit()
    cuts=[t-.55 for t in times[:-1:2]]+[times[-1]]
    if "--proof" in sys.argv:
        proofs()
    elif "--chapters" in sys.argv:
        finish(ROOT/"overview.mp4")
    else:
        render()
