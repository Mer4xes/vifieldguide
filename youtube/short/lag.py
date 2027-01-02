import numpy as np,subprocess,os,glob,random,wave
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageEnhance
SM='/mnt/user-data/uploads/Elgato Studio/video/smaa/';R='/home/claude/vifieldguide/'
W,H,F=1080,1920,30;BY,BH=560,1000
A='/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf'
def fo(s):return ImageFont.truetype(A,s)
def grab(f,ss,d,fps,tag,path=None):
    k=f'fr/{tag}';
    if not os.path.isdir(k):
        os.makedirs(k);subprocess.run(['ffmpeg','-v','error','-ss',str(ss),'-t',str(d),'-i',path or SM+f+'.mp4','-vf',f'fps={fps},scale=-2:{1080 if path else 540}',f'{k}/%04d.png'],check=True)
    return [Image.open(x).convert('RGB') for x in sorted(glob.glob(k+'/*.png'))]
def still(p):return [Image.open(p).convert('RGB')]
def band(im,cx,z,sh):
    w,h=im.size;ch=h/z;cw=ch*W/BH;x=min(max(cx*w-cw/2,0),w-cw);y=(h-ch)/2
    o=im.resize((W,BH),Image.LANCZOS,box=(x,y,x+cw,y+ch))
    m=sum(o.convert('L').resize((20,20)).getdata())/400
    if m<85:o=o.point([min(255,int(255*(v/255)**max(.68,m/85))) for v in range(256)]*3)
    return o.filter(ImageFilter.UnsharpMask(2.2,90,2)) if sh else o
def bg(im):
    b=im.resize((54,96)).filter(ImageFilter.GaussianBlur(5)).resize((W,H),Image.BICUBIC);return ImageEnhance.Brightness(b).enhance(.32)
def fit(t,mx,mw=960):
    s=mx
    while fo(s).getlength(t)>mw:s-=4
    return s
def text(im,lines,c,y0,pop,alpha=1):
    l=Image.new('RGBA',(W,H),(0,0,0,0));d=ImageDraw.Draw(l);y=y0
    for t,mx,col in lines:
        s=fit(t,mx);f=fo(s);b=d.textbbox((0,0),t,font=f);w=b[2]-b[0]
        x=(W-w)//2-b[0];d.text((x,y-b[1]+7),t,font=f,fill=(0,0,0,170));d.text((x,y-b[1]),t,font=f,fill=col or c);y+=b[3]-b[1]+26
    if pop<1:
        k=1+.22*(1-pop)**2;cy=(y0+y)/2;l=l.transform((W,H),Image.AFFINE,(1/k,0,W/2*(1-1/k),0,1/k,cy*(1-1/k)),Image.BILINEAR)
    im.paste(l,(0,0),l)
WH='#ffffff'
COL={'event':'#ff8a1f','col':'#12d8c4','side':'#9a66ff','race':'#2f9bff','chal':'#ffc61a','mission':'#ff2e88','gang':'#ff3b30'}
def g(n,i0,i1):
    return lambda L:(lambda p:L[min(len(L)-1,int(p*len(L)))])
hair=[grab('challenge-well-groomed',40+s,.3,4,f'h{i}')[0] for i,s in enumerate([14,26,31,38,44,50,55,20])]
tg=grab('random encounter tiger van',73,2.75,4,'tg')
S=[ # dur, frames, mode, cx, z0,z1, type, lines, badge
(2.5,tg,'tiger',.5,1,1.12,'event',[('THIS TIGER',190,None),('COUNTS TOWARD 100%',130,WH)],1),
(1.5,still(R+'src/assets/img/shots/col/collectible-cards/ed-1-close.webp'),'s',.5,1.05,1.3,'col',[('SO DOES',130,WH),('THIS CARD',210,None)],1),
(2,still(R+'src/assets/img/shots/col/underwater-discoveries/yacht-place.webp'),'s',.52,1.1,1.3,'side',[('SO DOES',130,WH),('THIS WRECK',210,None)],1),
(2,grab('race-hamlet-bmx',8,13,4,'bm'),'f',.5,1,1.08,'race',[('SO DOES',130,WH),('THIS RACE',210,None)],1),
(2,grab('',29.5,2,30,'bb','/mnt/user-data/uploads/Elgato Studio/Elgato Studio (2026-12-28 22-51-56).mp4'),'f',.5,1,1.04,'chal',[('SO DOES',130,WH),('THIS JUMP SHOT',210,None)],1),
(2,hair,'f',.52,1.15,1.2,'chal',[('EVEN',130,WH),('THIS HAIRCUT',210,None)],1),
(2,grab('random merman encounter',55,2,4,'mm3'),'f',.5,1.1,1.25,'event',[('THIS MERMAN?',190,None),("DOESN'T COUNT.",130,WH)],2),
(1,grab('random merman encounter',83.5,1.25,4,'mn2'),'f',.5,1.2,1.35,'event',[('WE HELPED HIM',150,WH),('ANYWAY.',210,None)],0),
]
def badge(im,kind,p):
    if p<0:return
    k=1+.9*max(0,1-p*5)**2;c='#1fd36b' if kind==1 else '#ff3b30';r=int(92*k);x,y=930,BY+BH-10
    l=Image.new('RGBA',(W,H),(0,0,0,0));d=ImageDraw.Draw(l);d.ellipse((x-r,y-r,x+r,y+r),fill=c,outline='white',width=10)
    q=r/92
    if kind==1:d.line([(x-42*q,y+2*q),(x-12*q,y+34*q),(x+44*q,y-32*q)],fill='white',width=int(22*q),joint='curve')
    else:
        for s in(1,-1):d.line([(x-34*q,y-34*q*s),(x+34*q,y+34*q*s)],fill='white',width=int(22*q))
    im.paste(l,(0,0),l)
th=[Image.open(x).convert('RGB').resize((500,281),Image.LANCZOS) for x in sorted(glob.glob(R+'youtube/thumbs/*.jpg'))];random.Random(7).shuffle(th)
mos=Image.new('RGB',(W,305*32),'#0b0614')
for i,t in enumerate(th[:64]):mos.paste(t,(30+520*(i%2),305*(i//2)))
rt=Image.open('/tmp/rt.png').convert('RGB')
av=Image.open(R+'youtube/avatar.png').convert('RGB').resize((620,620),Image.LANCZOS);mk=Image.new('L',(620,620),0);ImageDraw.Draw(mk).ellipse((2,2,618,618),fill=255)
grad=Image.fromarray(np.linspace(0,1,700)[:,None].repeat(W,1).__mul__(255).astype('uint8'))
def dark(im,top,h,flip=0):
    m=grad.resize((W,h));m=m.transpose(Image.FLIP_TOP_BOTTOM) if flip else m;im.paste(Image.new('RGB',(W,h),'#0b0614'),(0,top),m)
def clean():
    a=Image.new('RGB',(54,96),'#0b0614');d=ImageDraw.Draw(a);d.ellipse((5,20,50,70),fill='#3a1450');return a.filter(ImageFilter.GaussianBlur(12)).resize((W,H),Image.BICUBIC)
CB=clean()
pipe=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(F),'-i','-','-c:v','libx264','-crf','15','-preset','medium','-pix_fmt','yuv420p','v.mp4'],stdin=subprocess.PIPE)
def out(im):pipe.stdin.write(im.tobytes())
cuts=[0];bad=[]
T=0
for d,L,mode,cx,z0,z1,ty,ln,bk in S:
    n=int(d*F);c=COL[ty]
    for i in range(n):
        p=i/n;t=i/F
        if mode=='tiger':
            # bakdørene åpnes, så fire frosne øyeblikk på takten
            k=[6,7,8,9,10][min(4,int(t/.5))] if 0 else None
            idx=[5,6,7,8,9][min(4,int(t/.25))] if t<1.25 else [9,9,10][min(2,int((t-1.25)/.5))]
            f=L[min(idx,len(L)-1)];z=1+.14*((t%.25)/.25 if t<1.25 else (t-1.25)/1.25)
        elif mode=='s':f=L[0];z=z0+(z1-z0)*p
        else:f=L[min(len(L)-1,int(p*len(L)))];z=z0+(z1-z0)*p
        im=bg(f);im.paste(band(f,cx,z,f.size[1]<=720),(0,BY))
        dr=ImageDraw.Draw(im);dr.rectangle((0,BY-12,W,BY),fill=c);dr.rectangle((0,BY+BH,W,BY+BH+12),fill=c)
        text(im,ln,c,190,min(1,t/.16))
        if bk and p>.42:badge(im,bk,(p-.42)*d)
        if i<3:im=Image.blend(im,Image.new('RGB',(W,H),'white'),[.55,.3,.12][i])
        out(im)
    if bk:bad.append((T+.42*d,bk))
    T+=d;cuts.append(T)
M=COL['mission']
for i in range(int(3*F)): # mosaikk
    p=i/(3*F);im=CB.copy();y=int(200+ (1-(1-p)**2)*4200);im.paste(mos.crop((0,y,W,y+1480)),(0,440));dark(im,-10,0+1) if 0 else None
    dark(im,300,420,1);dark(im,1500,420);ImageDraw.Draw(im).rectangle((0,0,W,302),fill='#0b0614')
    text(im,[('WE FILM THE WHOLE RUN',150,WH),('64 VIDEOS SO FAR',200,M)],M,170,min(1,i/F/.16));out(im)
T+=3;cuts.append(T)
tick=[]
for i in range(int(3*F)): # ruta
    p=i/(3*F);e=p*p*(3-2*p);im=CB.copy();ph=Image.new('RGB',(840,1300));y=int(430+e*2100)
    pg=rt.crop((0,y,1170,y+1811)).resize((840,1300),Image.LANCZOS);m=Image.new('L',(840,1300),0);ImageDraw.Draw(m).rounded_rectangle((0,0,839,1299),60,fill=255)
    ImageDraw.Draw(im).rounded_rectangle((108,548,972,1872),72,fill='#12d8c4');im.paste(pg,(120,560),m)
    text(im,[('IN ORDER, WITH A',130,WH),('FREE CHECKLIST',200,COL['col'])],M,190,min(1,i/F/.16));out(im)
T+=3;cuts.append(T)
for i in range(int(4*F)):
    t=i/F;im=CB.copy();k=min(1,t/.25);s=int(620*(.8+.2*(1-(1-k)**3)));im.paste(av.resize((s,s),Image.LANCZOS),((W-s)//2,330+(620-s)//2),mk.resize((s,s)))
    if t>.25:text(im,[('THE VI FIELD GUIDE',150,WH)],M,1030,min(1,(t-.25)/.16))
    if t>.75:
        q=ImageDraw.Draw(im);q.rounded_rectangle((110,1240,970,1400),40,fill=M);text(im,[('VIFIELDGUIDE.COM',104,WH)],M,1278,min(1,(t-.75)/.16))
    if t>1.25:text(im,[('SPOILER-SAFE  ·  FREE  ·  4K VIDEOS',62,'#ffc61a')],M,1455,1)
    out(im)
T+=4;cuts.append(T);pipe.stdin.close();pipe.wait();print(T,cuts)
# egen musikk, 120 bpm
sr=48000;N=int(T*sr);a=np.zeros((N+sr*2,2));rg=np.random.default_rng(3)
def add(t,s,g=1,pan=0):
    i=int(t*sr);s=s*g;s=s[:len(a)-i];a[i:i+len(s),0]+=s*(1-max(0,pan));a[i:i+len(s),1]+=s*(1+min(0,pan))
def tt(d):return np.arange(int(d*sr))/sr
def kick():x=tt(.32);return np.sin(2*np.pi*(48*x+9*(1-np.exp(-x*32))))*np.exp(-x*9)
def saw(f,d,cut,dec):
    x=tt(d);o=sum(np.sin(2*np.pi*f*k*x)/k*np.exp(-(f*k/cut)**2) for k in range(1,24));return o*np.exp(-x*dec)*np.minimum(1,x*400)
def noise(d,dec,hp=1):
    n=rg.standard_normal(int(d*sr));n=np.diff(n,prepend=0) if hp else n;return n*np.exp(-tt(d)*dec)
ch=[(57,60,64),(53,57,60),(48,52,55),(55,59,62)];hz=lambda m:440*2**((m-69)/12)
END=T-2;b=0
side=np.ones(N+sr*2)
while b*.5<T-.1:
    t=b*.5;c=ch[int(t//2)%4]
    if t<END:
        add(t,kick(),.85);j=int(t*sr);q=tt(.3);side[j:j+len(q)]=np.minimum(side[j:j+len(q)],.35+.65*np.minimum(1,q/.26))
        if b%2:add(t,noise(.22,20)+.5*np.sin(2*np.pi*190*tt(.22))*np.exp(-tt(.22)*24),.26)
        add(t+.25,noise(.07,60),.16)
        for s in(0,.125,.25,.375):add(t+s,noise(.03,130),.07)
    b+=1
mus=a.copy();a[:]=0
for b in range(int(T/.25)):
    t=b*.25;c=ch[int(t//2)%4]
    if t<END:
        add(t,saw(hz(c[0]-24 if c[0]>=53 else c[0]-12),.24,420,7),.34)
        for s,nn in((0,c[b%3]+12),(.125,c[(b+1)%3]+24)):add(t+s,saw(hz(nn),.22,2600,13),.10,.5 if b%2 else -.5)
for b in range(int(T//2)):
    for nn in ch[b%4]:
        x=saw(hz(nn),2.05,900,.4);add(b*2,x,.055,-.4);add(b*2,saw(hz(nn)*1.006,2.05,900,.4),.055,.4)
a*=side[:,None];mus+=a;a[:]=0
for t in cuts[1:-1]:
    x=tt(.22);add(t-.2,noise(.22,0,0)*(x/.22)**3,.10);add(t,noise(.5,9,0),.10)
for t,k in bad:
    if k==1:
        for f,o in((1318,0),(1976,.07)):x=tt(.35);add(t+o,np.sin(2*np.pi*f*x)*np.exp(-x*12),.2)
    else:x=tt(.4);add(t,np.sign(np.sin(2*np.pi*130*x))*np.exp(-x*6),.16)
mus+=a;mus=mus[:N];mus=np.tanh(mus*1.05);fd=int(.5*sr);mus[-fd:]*=np.linspace(1,0,fd)[:,None];mus/=abs(mus).max()/.9
w=wave.open('m.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((mus*32767).astype('<i2').tobytes());w.close()
subprocess.run('ffmpeg -v error -y -i v.mp4 -i m.wav -c:v copy -af loudnorm=I=-14:TP=-1 -ar 48000 -c:a aac -b:a 256k -movflags +faststart short-100-percent.mp4',shell=True,check=True)
