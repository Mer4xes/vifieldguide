import json,subprocess,sys,os,html
exec(open('data.py').read())
V=json.load(open('/home/claude/vids.json'))+[{'id':'random-tiger-van','p':''}]
SM='/mnt/user-data/uploads/Elgato Studio/video/smaa/';SH='/home/claude/vifieldguide/src'
from PIL import Image,ImageEnhance,ImageFilter
F={'mission':('#ff2e88','#fff'),'col':('#12d8c4','#04201d'),'chal':('#ffc61a','#241a00'),'side':('#9a66ff','#fff'),'gang':('#ff3b30','#fff'),'event':('#ff8a1f','#241200'),'race':('#2f9bff','#fff')}
I={'mission':'<path d="M12 1.8l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.300 3.600 1.500-7.100L1.800 9.200 9 8.400z"/>',
'col':'<path d="M5 3.500h9.500a1.800 1.800 0 011.800 1.800v13.400a1.800 1.800 0 01-1.800 1.800H5a1.800 1.800 0 01-1.800-1.800V5.300A1.800 1.800 0 015 3.500z"/><path d="M18 6.200l2.300.7a1.500 1.500 0 011 1.900l-3.300 10.700z"/>',
'chal':'<path d="M6 2.500h12v2h3.500v2.700a4.800 4.800 0 01-4.300 4.800 6 6 0 01-3.700 2.900v2.600h3.500v3.500H7v-3.500h3.500v-2.600A6 6 0 016.800 12a4.800 4.800 0 01-4.300-4.800V4.500H6zM4.500 6.500v.7c0 1.300.6 2.200 1.500 2.600zm15 0L18 9.800c.9-.4 1.500-1.300 1.500-2.600z"/>',
'side':'<path d="M8.500 5.500V4a1.800 1.800 0 011.800-1.800h3.400A1.800 1.800 0 0115.500 4v1.500H20a2 2 0 012 2v11a2 2 0 01-2 2H4a2 2 0 01-2-2v-11a2 2 0 012-2zm2 0h3V4.300h-3z"/>',
'gang':'<path fill-rule="evenodd" d="M10.700 1.500h2.600v2.700a8 8 0 016.500 6.500h2.700v2.600h-2.700a8 8 0 01-6.500 6.500v2.700h-2.600v-2.700a8 8 0 01-6.500-6.500H1.500v-2.600h2.700a8 8 0 016.500-6.500zM12 7a5 5 0 100 10 5 5 0 000-10zm0 3a2 2 0 110 4 2 2 0 010-4z"/>',
'event':'<path d="M9.800 1.500h4.400l-.8 13.500h-2.800zM12 17.300a2.600 2.600 0 110 5.200 2.600 2.600 0 010-5.200z"/>',
'race':'<path fill-rule="evenodd" d="M3 2h2.500v20H3zM6.500 3h15v11h-15zM10.200 3v3.700h3.800V3zM17.800 3v3.700h3.700V3zM6.500 6.700v3.600h3.700V6.700zM14 6.700v3.600h3.800V6.700zM10.200 10.300V14h3.800v-3.700zM17.800 10.300V14h3.700v-3.700z"/>'}
H=[]
for n,(s,z,cx,cy,ty,mk,a,b) in D.items():
    o=f'src/{n}.jpg'
    if s=='p': im=Image.open(SH+V[n-1]['p'])
    elif s[:2]=='m:': im=Image.open(f'{SH}/assets/img/shots/mission/{s[2:]}.webp')
    elif s[:2]=='f:': im=Image.open(f'{s[2:]}.png')
    else:
        f,t=s[2:].rsplit('@',1);subprocess.run(['ffmpeg','-v','error','-y','-ss',t,'-i',SM+f+'.mp4','-frames:v','1','/tmp/f.png']);im=Image.open('/tmp/f.png')
    im=im.convert('RGB');W,Q=im.size;w,h=W/z,Q/z;x=min(max(cx*W-w/2,0),W-w);y=min(max(cy*Q-h/2,0),Q-h)
    im=im.crop((int(x),int(y),int(x+w),int(y+h))).resize((1280,720),3)
    g=im.convert('L').resize((40,22));m=sum(g.getdata())/880
    if m<95: im=im.point([min(255,int(255*(v/255)**max(.55,m/95))) for v in range(256)]*3)
    im=ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.3)).enhance(1.08).filter(ImageFilter.UnsharpMask(2,70,2));im.save(o,quality=93)
    c,t=F[ty];L=max(len(a),len(b)*.86);fs=min(165 if b else 200,int(1000/ (L*.45)))
    H.append(f'''<div class="t" id="t{n}" style="--c:{c};--k:{t}"><img class="u" src="src/{n}.jpg"><img class="o" src="src/{n}.jpg"><i></i><div class="m"><svg viewBox="0 0 24 24">{I[ty]}</svg>{mk}</div><div class="x" style="font-size:{fs}px">{html.escape(a)}{f'<br><b>{html.escape(b)}</b>' if b else ''}</div><em></em></div>''')
open('t.html','w').write('''<style>@font-face{font-family:A;src:url(/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf)}body{margin:0;font-family:A}.t{position:relative;width:1280px;height:720px;overflow:hidden}.t img{position:absolute;top:0;left:0}.t .u{left:-950px;filter:blur(18px);transform:scaleX(-1)}.t .o{left:250px;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 130px)}.t i{position:absolute;inset:0;background:linear-gradient(90deg,rgba(6,3,14,.94) 0,rgba(6,3,14,.82) 24%,rgba(6,3,14,.25) 48%,transparent 62%),linear-gradient(0deg,rgba(6,3,14,.6) 0,transparent 38%)}
.m{position:absolute;left:0;top:0;background:var(--c);color:var(--k);font-size:88px;line-height:1;padding:22px 40px 26px 36px;display:flex;align-items:center;gap:22px;border-radius:0 0 30px 0;letter-spacing:.02em;white-space:nowrap;box-shadow:0 6px 30px rgba(0,0,0,.5)}.m svg{width:84px;height:84px;fill:var(--k)}
.x{position:absolute;left:44px;bottom:34px;color:#fff;line-height:1.08;letter-spacing:.005em;text-shadow:0 5px 0 rgba(0,0,0,.45),0 0 28px rgba(0,0,0,.75);white-space:nowrap}.x b{font-weight:400;color:var(--c);filter:brightness(1.12)}.t em{position:absolute;inset:0;border:14px solid var(--c);border-top:0;box-sizing:border-box}</style>'''+''.join(H))
