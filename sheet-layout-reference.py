# sheet prints (HTML -> image) and surface textures
import base64,glob,cv2,numpy as np
from playwright.sync_api import sync_playwright
F='node_modules/@fontsource/'
def ff(n,d,w):
    g=glob.glob(f'{F}{d}/files/{d}-latin-{w}-normal.woff2')[0];return f"@font-face{{font-family:'{n}';font-weight:{w};src:url(data:font/woff2;base64,{base64.b64encode(open(g,'rb').read()).decode()})}}"
css=ff('Bowlby One','bowlby-one',400)+ff('Archivo','archivo',600)+ff('Archivo','archivo',700)+ff('Pen','covered-by-your-grace',400)
im=lambda n:'data:image/jpeg;base64,'+base64.b64encode(open(n,'rb').read()).decode()
def sheet(ph,num,col,mon,day,note,circ=True):
    c='<svg width="1560" height="2160" style="position:absolute;left:0;top:0"><path d="M210 1450 C470 1370 860 1390 940 1590 C1005 1790 800 1960 510 1968 C240 1974 70 1850 96 1660 C118 1510 330 1412 640 1424" fill="none" stroke="#2a44a6" stroke-width="11" stroke-linecap="round" opacity=".88"/></svg>' if circ else ''
    return f'''<div style="position:relative;width:1560px;height:2160px;background:#f3f1e8;overflow:hidden"><img src="{im(ph)}" style="position:absolute;left:60px;top:150px;width:1440px;height:1210px;object-fit:cover">
<div style="position:absolute;left:60px;top:1420px;width:930px;text-align:center;font:540px/500px 'Bowlby One';letter-spacing:-16px;color:{col}">{num}</div>
<div style="position:absolute;left:1040px;top:1490px;color:{col};font:700 88px/112px Archivo;letter-spacing:-2px">{mon}</div><div style="position:absolute;left:1040px;top:1606px;color:{col};font:600 88px/112px Archivo;letter-spacing:-2px">2026</div>
<div style="position:absolute;left:1040px;top:1740px;width:460px;height:7px;background:{col}"></div><div style="position:absolute;left:1040px;top:1772px;color:{col};font:600 80px/100px Archivo;letter-spacing:-1px">{day}</div>{c}
<div style="position:absolute;left:150px;top:1978px;font:128px/140px Pen;color:#2a44a6;opacity:.9;transform:rotate(-1.4deg);white-space:nowrap">{note}</div></div>'''
def cover():
    return '''<div style="position:relative;width:1560px;height:2160px;background:#f3f1e8;overflow:hidden;text-align:center"><div style="position:absolute;left:0;top:215px;width:1560px;font:830px/745px 'Bowlby One';letter-spacing:-26px;color:#c3202b">20<br>26</div>
<div style="position:absolute;left:0;top:1840px;width:1560px;font:190px/200px Pen;color:#2a44a6;transform:rotate(-2deg)">Our year in 12 photos</div></div>'''
def card():
    k=''.join(f'<circle cx="{x}" cy="{y}" r="34"/>' for x in range(0,1801,48) for y in range(0,2761,48) if (x//48+y//48)%2==0)
    return f'''<div style="position:relative;width:1760px;height:2640px;background:#e2a21d;overflow:hidden"><svg width="1760" height="2640" style="position:absolute;left:0;top:0"><g fill="none" stroke="#8e1531" stroke-width="3.400" opacity=".2">{k}</g><rect x="22" y="22" width="1716" height="2596" fill="none" stroke="#8e1531" stroke-width="12"/><rect x="48" y="48" width="1664" height="2544" fill="none" stroke="#8e1531" stroke-width="4"/></svg>
<div style="position:absolute;left:560px;top:2492px;width:640px;height:76px;background:#8e1531;color:#f7e6b8;font:600 44px/74px Archivo;text-align:center">made with @the_k.ed</div></div>'''
def end():
    return f'''<div style="position:relative;width:1560px;height:2160px;background:#f3f1e8;overflow:hidden"><div style="position:absolute;left:60px;top:150px;width:1430px;height:1200px;border:5px solid #c3202b"></div><div style="position:absolute;left:0;top:400px;width:1560px;text-align:center;font:288px/270px Pen;color:#2a44a6;transform:rotate(-4deg)">What’s next<br>for me?</div>
<div style="position:absolute;left:60px;top:1420px;width:930px;text-align:center;font:540px/500px 'Bowlby One';color:#c3202b">1</div><div style="position:absolute;left:1040px;top:1490px;color:#c3202b;font:700 88px/112px Archivo">January<br>2027</div><div style="position:absolute;left:1040px;top:1740px;width:460px;height:7px;background:#c3202b"></div><div style="position:absolute;left:1040px;top:1772px;color:#c3202b;font:600 80px/100px Archivo">Friday</div></div>'''
R,G='#c3202b','#1d5c40'
S=dict(dec=(sheet('sunset.jpg','20',R,'December','Sunday','Best sunset ever'),1560,2160),nov=(sheet('day.jpg','14',G,'November','Saturday','First beach day!'),1560,2160),cover=(cover().replace('Our year','My year'),1560,2160),end=(end(),1560,2160),card=(card(),1760,2640))
rng=np.random.default_rng(2)
def fbm(h,w,o,seed):
    r=np.random.default_rng(seed);z=np.zeros((h,w),np.float32);a=1
    for i in o: z+=a*cv2.resize(r.standard_normal((max(2,h//i+1),max(2,w//i+1))).astype(np.float32),(w,h),interpolation=cv2.INTER_CUBIC);a*=.62
    return z/z.std()
with sync_playwright() as p:
    b=p.chromium.launch()
    for n,(h,w,ht) in S.items():
        g=b.new_page(viewport={'width':w,'height':ht});g.set_content(f'<style>body{{margin:0}}{css}</style>{h}');g.wait_for_timeout(500);g.screenshot(path=n+'.png')
        a=cv2.imread(n+'.png').astype(np.float32)
        ink=1-a.min(2)/255.  # uneven ink + paper fibre
        f=fbm(ht,w,[90,30,10],5);fi=fbm(ht,w,[3,2],6)
        a=a*(1+.012*f+.012*fi)[...,None]+ (np.clip(fi-1.7,0,1)*ink*26)[...,None]
        a=cv2.GaussianBlur(a,(0,0),.7);cv2.imwrite(n+'.jpg',np.clip(a,0,255).astype(np.uint8),[1,92])
def nrm(z,s,o):
    gx=cv2.Sobel(z,cv2.CV_32F,1,0)*s;gy=cv2.Sobel(z,cv2.CV_32F,0,1)*s;n=np.dstack([np.ones_like(z),gy,-gx]);n/=np.linalg.norm(n,axis=2,keepdims=True);cv2.imwrite(o,((n*.5+.5)*255).astype(np.uint8),[1,95])
# plaster
H=W=2048;z=fbm(H,W,[420,200,90,40],11)*.8+fbm(H,W,[22,10,5],12)*.24+fbm(H,W,[2],13)*.05
tr=np.zeros((H,W),np.float32)
for _ in range(420): # trowel / brush marks
    x,y=rng.integers(0,W),rng.integers(0,H);an=rng.normal(0,.5);l=rng.integers(80,340);cv2.line(tr,(int(x),int(y)),(int(x+l*np.cos(an)),int(y+l*np.sin(an))),float(rng.normal(0,1)),int(rng.integers(6,34)))
z+=cv2.GaussianBlur(tr,(0,0),5)*.5
ck=np.zeros((H,W),np.float32)
for sx,sy in((1750,0),(180,2047)):
    x,y=sx,sy;d=1 if sy==0 else -1
    for i in range(150): nx,ny=x+rng.normal(-2*d,9),y+d*rng.uniform(3,9);cv2.line(ck,(int(x),int(y)),(int(nx),int(ny)),1.,2);x,y=nx,ny
ck=cv2.GaussianBlur(ck,(0,0),1.0);nrm(z-ck*2.2,.55,'wall_n.jpg')
st=fbm(H,W,[600,260,100,40],21);sp=np.clip(fbm(H,W,[60,24,9],22)-2.15,0,1)
base=np.array([118,124,74],np.float32) # BGR teal
c=base*(1+.055*st+.02*fbm(H,W,[6,3],23))[...,None];c=c*(1-sp[...,None]*.3)+np.array([188,200,190],np.float32)*sp[...,None]*.3;c*=(1-ck*.45)[...,None]
cv2.imwrite('wall.jpg',np.clip(c,0,255).astype(np.uint8),[1,92])
# paper normal: gentle waves, creases, fibre
P=1024;z=fbm(P,P,[300,140],31)*2.6+fbm(P,P,[4,2],32)*.10;cr=np.zeros((P,P),np.float32)
for _ in range(9):
    x,y=rng.integers(0,P,2);an=rng.uniform(0,3.14);l=rng.integers(120,420);cv2.line(cr,(int(x),int(y)),(int(x+l*np.cos(an)),int(y+l*np.sin(an))),1.,1)
nrm(z+cv2.GaussianBlur(cr,(0,0),2.2)*1.6,.5,'paper_n.jpg')
# brushed metal roughness
m=cv2.resize(rng.normal(0,1,(256,8)).astype(np.float32),(1024,256))*.6+fbm(256,1024,[60,20],41)*.4;cv2.imwrite('metal.jpg',np.clip(125+m*12,0,255).astype(np.uint8))
# window light: panes, bars, leaf shadows (projected by the lamp)
g=np.zeros((1024,1024),np.float32)
g[:]=.0
for i in range(2):
    for j in range(3): cv2.rectangle(g,(250+i*270,120+j*262),(250+i*270+246,120+j*262+238),1.,-1)
lf=np.ones_like(g)
for _ in range(46):
    x,y=rng.normal(700,120),rng.normal(170,150);cv2.ellipse(lf,(int(x),int(y)),(int(rng.integers(34,66)),int(rng.integers(9,17))),float(rng.normal(40,35)),0,360,0.12,-1)
g=cv2.GaussianBlur(g,(0,0),10)*cv2.GaussianBlur(lf,(0,0),9);cv2.imwrite('gobo.jpg',np.clip(g*255,0,255).astype(np.uint8))
