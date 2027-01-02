S='/home/claude/vifieldguide/src/assets/img/shots/';T='src/'
# (bilde, farge, cx%)
P=[(T+'64.jpg','#ff8a1f',74),(T+'61.jpg','#9a66ff',58),(T+'1.jpg','#ff2e88',40),(T+'60.jpg','#ff2e88',50),(T+'63.jpg','#2f9bff',64),(T+'5.jpg','#12d8c4',50),(T+'48.jpg','#9a66ff',50),(T+'18.jpg','#2f9bff',46),(T+'49.jpg','#ff8a1f',55),(T+'57.jpg','#ffc61a',52)]
w=262;h=''
for i,(s,c,x) in enumerate(P):
    h+=f'<div class="p" style="left:{i*w-22}px;--c:{c}"><div style="background-image:url({s});background-position:{x}% 50%"></div></div>'
L=[('MISSIONS','#ff2e88','#fff'),('COLLECTIBLES','#12d8c4','#04201d'),('CHALLENGES','#ffc61a','#241a00'),('SIDE JOBS','#9a66ff','#fff'),('GANG OPS','#ff3b30','#fff')]
pl=''.join(f'<span style="background:{b};color:{k}">{t}</span>' for t,b,k in L)
open('b.html','w').write(f'''<style>@font-face{{font-family:A;src:url(/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf)}}body{{margin:0;font-family:A}}
#b{{position:relative;width:2560px;height:1440px;overflow:hidden;background:#08040f}}
.bg{{position:absolute;inset:-60px;background:url(src/60.jpg) 50% 40%/cover;filter:blur(26px) brightness(.42) saturate(1.2)}}
.bg2{{position:absolute;inset:0;background:linear-gradient(0deg,rgba(255,46,136,.28),transparent 35%,transparent 65%,rgba(154,102,255,.25))}}
.band{{position:absolute;left:0;right:0;top:478px;height:484px;overflow:hidden;box-shadow:0 0 90px rgba(0,0,0,.8)}}
.p{{position:absolute;top:0;width:256px;height:484px;transform:skewX(-9deg);overflow:hidden;border-right:6px solid var(--c);box-sizing:content-box}}
.p div{{position:absolute;inset:0 -60px;transform:skewX(9deg);background-size:auto 484px}}
.sh{{position:absolute;inset:0;background:linear-gradient(90deg,transparent 0,transparent 19%,rgba(8,4,15,.9) 31%,rgba(8,4,15,.96) 50%,rgba(8,4,15,.9) 69%,transparent 81%)}}
.l{{position:absolute;left:0;right:0;height:10px;background:linear-gradient(90deg,#ff2e88 0 20%,#12d8c4 20% 40%,#ffc61a 40% 60%,#9a66ff 60% 80%,#ff3b30 80%)}}
.c{{position:absolute;left:507px;width:1546px;top:509px;height:423px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;color:#fff;white-space:nowrap}}
.k{{font-size:45px;letter-spacing:.09em;color:#ffd27a;line-height:1.1}}.t{{font-size:166px;line-height:1.08;text-shadow:0 6px 0 rgba(0,0,0,.5)}}.t b{{font-weight:400;color:#ff2e88}}
.s{{display:flex;gap:14px}}.s span{{font-size:46px;line-height:1;padding:11px 22px 14px;border-radius:12px;letter-spacing:.02em}}</style>
<div id="b"><div class="bg"></div><div class="bg2"></div><div class="band">{h}<div class="sh"></div><div class="l" style="top:0"></div><div class="l" style="bottom:0"></div></div>
<div class="c"><div class="k">UNOFFICIAL GTA 6 GUIDE · 100% IN 4K</div><div class="t">THE <b>VI</b> FIELD GUIDE</div><div class="s">{pl}</div></div></div>''')
