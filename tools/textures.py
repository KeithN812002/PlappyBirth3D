# Sinh vật liệu lặp liền mạch (đá, rêu, gợn nước, lông vũ, sương) bằng numpy.
import sys, numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates
N=1024; out=sys.argv[1]; rng=np.random.default_rng(7)
Y,X=np.mgrid[0:N,0:N]/N
g=lambda a,s:gaussian_filter(a,s,mode='wrap')
def norm(a): a=a-a.min(); return a/a.max()
def spec(beta,lo=1,hi=400,ax=1.,ay=1.):                       # nhiễu phổ tuần hoàn
    fx=np.fft.fftfreq(N)*N; fy=fx[:,None]; r=np.sqrt((fx*ax)**2+(fy*ay)**2); r[0,0]=1e9
    a=r**(-beta)*(r>=lo)*np.exp(-(r/hi)**2)
    f=np.fft.ifft2(np.fft.fft2(rng.normal(size=(N,N)))*a).real; return (f-f.mean())/f.std()
def warp(a,dx,dy): return map_coordinates(a,[(Y+dy)*N,(X+dx)*N],order=1,mode='grid-wrap')
def cells(n,sx=1,sy=1,wx=0,wy=0):                              # Voronoi tuần hoàn
    p=rng.random((n,2)); q=np.stack([((X+wx)%1).ravel(),((Y+wy)%1).ravel()],1)%1
    t=cKDTree(p*[sx,sy],boxsize=[sx,sy]); d,i=t.query(np.clip(q*[sx,sy],0,[sx-1e-9,sy-1e-9]),k=2,workers=-1)
    off=(q-p[i[:,0]]+.5)%1-.5
    return d[:,0].reshape(N,N),(d[:,1]-d[:,0]).reshape(N,N),i[:,0].reshape(N,N),off.reshape(N,N,2)
def normal(h,k):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k
    l=np.sqrt(dx*dx+dy*dy+1); return -dx/l*.5+.5, dy/l*.5+.5
def save(name,ch,q=88):
    a=np.stack(ch,2) if isinstance(ch,(list,tuple)) else ch
    Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).save(f'{out}/{name}.webp',quality=q,method=6)
mix=lambda a,b,t:a*(1-t[...,None])+b*t[...,None]
col=lambda s:np.array([int(s[i:i+2],16)/255 for i in(0,2,4)])
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))

# --- đá: khối nứt gãy nhiều cỡ, mỗi mặt nghiêng khác nhau, có thớ ngang ---
w1,w2=spec(1.7,2,120)*.02,spec(1.7,2,120)*.02
h=np.zeros((N,N)); crack=np.ones((N,N))
for n,amp,sy,cr,wk in((14,1.,1.6,.010,1),(60,.5,2.2,.006,1.2),(230,.2,1.3,.003,.8)):
    d,e,i,o=cells(n,1,sy,w1*wk,w2*wk)
    tilt=rng.normal(size=(n,2))*2.6*np.sqrt(n/14); lvl=rng.random(n)
    h+=amp*(lvl[i]*.9+(o*tilt[i]).sum(2)*.6); crack*=.6+.4*ss(0,cr*2.2,e+.006*spec(1.2,8,200))
ridge=sum((1-np.abs(np.tanh(spec(1.6,lo,lo*7)*.9)))*w for lo,w in((3,.30),(9,.17),(26,.09)))
strata=warp(norm(spec(1.1,3,200,.12,1.)),w1*2,w2*2)
h=norm(g(h,1.4))+ridge*.75+.42*strata+.05*spec(1.1,10,350)+.012*spec(.5,60,420); h=norm(h)-.10*(1-crack)
h=norm(h); cav=np.clip((h-g(h,7))*7+.5,0,1); cav2=np.clip((h-g(h,30))*3+.5,0,1)
tone=norm(spec(1.5,2,120)); c=mix(np.ones((N,N,3))*col('45443f'),col('96918a'),ss(.2,.9,cav2*.55+tone*.5))
c=mix(c,col('77634b'),ss(.55,.9,norm(spec(1.6,2,80)))*.6); c=mix(c,col('3a4048'),ss(.6,.9,norm(spec(1.6,2,80)))*.6)
lich=ss(.6,.78,norm(spec(1.05,6,260)))*ss(.4,.7,cav2); c=mix(c,col('b3b4a2'),lich*.55)
c*=(.38+.95*cav)[...,None]*(.78+.22*crack)[...,None]*(.75+.4*cav2)[...,None]; c*=(1+.08*spec(.4,60,500))[...,None]
save('rock_c',c); nx,ny=normal(h,15); save('rock_n',[nx,ny,h],92)

# --- rêu và cỏ thấp: búi tròn nhiều cỡ ---
h=np.zeros((N,N)); v=np.zeros((N,N))
for n,a in((160,1),(900,.6),(5000,.36)):
    d,e,i,o=cells(n,wx=w1*.5,wy=w2*.5); r=1/np.sqrt(n); h+=a*np.sqrt(np.clip(1-(d/r/.95)**2,0,1)); v+=a*rng.random(n)[i]
h+=.09*spec(.9,40,300); h=norm(h); cav=np.clip((h-g(h,12))*2.6+.5,0,1); v=norm(v+.5*spec(1.5,2,40))
c=mix(np.ones((N,N,3))*col('24380f'),col('5d8a22'),cav); c=mix(c,col('93ad35'),ss(.55,.95,v)*cav*.75); c=mix(c,col('56451f'),ss(.72,.95,norm(spec(1.5,3,60)))*.5)
c*=(1+.09*spec(.7,40,300))[...,None]; save('moss_c',c); nx,ny=normal(h,9); save('moss_n',[nx,ny,h],90)

# --- gợn nước ---
h=norm(spec(2.3,4,60,1,.7))+.3*norm(spec(2.2,12,90)); nx,ny=normal(h,34)
f=norm(1-np.abs(spec(1.5,5,90)))**3; save('water',[nx,ny,f],90)

# --- lông vũ: phiến lông có sợi xiên, sống lông ở giữa ---
W,H=128,512; yy,xx=np.mgrid[0:H,0:W]; t=1-yy/(H-1); x=(xx/(W-1)-.5)*2
wid=.92*np.clip(np.sin(np.pi*np.clip(t*.93+.05,0,1)**.62),0,1)**.5; wid*=1-.0*x
split=np.zeros((H,W)); r2=np.random.default_rng(3)
for k in range(7):
    s=r2.choice([-1,1]); b=r2.uniform(.25,.93); split+=np.exp(-(((t-b)-abs(x)*.16)/.004)**2)*((x*s)>.45-.2*r2.random())
barb=(t-np.abs(x)*.17); fib=.5+.5*np.sin(barb*620+3*np.sin(x*4)); fib2=.5+.5*np.sin(barb*233+x)
edge=wid-.05*fib2-.03*fib; a=np.clip((edge-np.abs(x))*18,0,1)*(1-np.clip(split,0,1)); sh=np.exp(-(x/.045)**2)
a=np.maximum(a,(np.abs(x)<.05)*(t<.12)); lum=.62+.2*fib*.8+.14*fib2+.18*np.sign(x)*np.abs(x)**.5*.6; lum=lum*(1-sh*.5)+sh*.62
lum*=.7+.3*ss(0,.4,t); Image.fromarray((np.clip(np.stack([lum,lum,lum,a],2),0,1)*255).astype('uint8')).save(f'{out}/feather.png',optimize=True)

# --- sương / bọt ---
M=256; q=norm(spec(1.75,2,60))[:M*4:4,:M*4:4]; yy,xx=np.mgrid[0:M,0:M]/M-.5; r=np.sqrt(xx**2+yy**2)*2
save('mist',[ss(1,.05,r+(.5-q)*.75)*(.35+.65*q)]*3,85)
