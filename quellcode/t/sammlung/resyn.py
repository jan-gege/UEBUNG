# Aufruf: python3 resyn.py ORDNER   (ORDNER/wav/*.wav = Einzelwörter, Ergebnis: ORDNER/syn/*.f32 und ORDNER/syn.json; braucht numpy, scipy, soundfile, pyworld)
# Baut aus echten, normal gesprochenen Einzelwörtern (viele Sprecher) gedehnte Fassungen mit bekannter Eigenschaft (WORLD-Vocoder).
import sys,os,glob,json,re,numpy as np,soundfile as sf,pyworld as pw
from scipy.signal import resample_poly
from math import gcd
from concurrent.futures import ProcessPoolExecutor
SP=sys.argv[1]; IN=SP+'/wav'; OUT=SP+'/syn'; SR=22050; FP=5.0
os.makedirs(OUT,exist_ok=True)
def load(f):
    x,sr=sf.read(f); x=x if x.ndim==1 else x.mean(1); g=gcd(sr,SR); return resample_poly(x,SR//g,sr//g)
def smooth(a,k): return np.convolve(np.pad(a,(k//2,k//2),mode='edge'),np.ones(k)/k,'valid')[:len(a)]
def prep(f):
    x=load(f); x=x/max(1e-6,np.abs(x).max())*0.5
    f0,t=pw.harvest(x,SR,f0_floor=65,f0_ceil=420,frame_period=FP); sp=pw.cheaptrick(x,f0,t,SR); ap=pw.d4c(x,f0,t,SR)
    hop=int(SR*FP/1000); n=len(f0); e=np.array([np.sqrt(np.mean(x[max(0,i*hop-128):i*hop+128]**2)+1e-12) for i in range(n)]); d=20*np.log10(e+1e-6)
    fl=np.percentile(d,8); pk=np.percentile(d,99); 
    if pk-fl<25: return None
    on=np.where(d>max(fl+12,pk-35))[0]; a,b=on[0],on[-1]
    v=(f0>0)&(d>pk-25); run=0; vs=None
    for i in range(a,b):
        run=run+1 if v[i] else 0
        if run>=6: vs=i-5; break
    if vs is None: return None
    lim=min(b,vs+60); 
    c=vs+6+int(np.argmax(smooth(d,5)[vs+6:max(vs+8,lim)]))       # lautester stimmhafter Punkt der ersten 300 ms = Vokal der ersten Silbe
    if not v[max(vs,c-3):c+4].all(): return None
    # zweiter Vokal: nächster lauter stimmhafter Gipfel nach einem Tal (für „falsche Silbe gedehnt“)
    ds=smooth(d,7); c2=None; m=c+6
    while m<b-8 and not (ds[m]<=ds[m-1] and ds[m]<ds[m+1] and ds[m]<ds[c]-5): m+=1
    if m<b-8:
        k=m+int(np.argmax(np.where(v[m:b],ds[m:b],-200)))
        if ds[k]>ds[m]+5 and ds[k]>pk-14 and v[k-3:k+4].all(): c2=k
    return dict(f0=f0,sp=sp,ap=ap,a=a,b=b,vs=vs,c=c,c2=c2,n=n)
# Verlauf der CD-Vorbilder (Median): lange unten, erst zum Ende steil hoch – u = Anteil der Dehnung, Ergebnis 0–1 (Amplitude)
def bahn(u,a0,a1,q): return (a0+a1*u+(1-a0-a1)*u**q)*np.clip(u/.06,0,1)
def build(p,kind,rng,wort=''):
    f0,sp,ap,a,b,vs,c=p['f0'],p['sp'],p['ap'],p['a'],p['b'],p['vs'],p['c']; art=kind; c1=c
    if kind in('other','two') and p['c2'] is None: return None
    if kind=='consonly' and (not re.match('[lmnrwj]',wort) or c-vs<10): return None
    if kind=='other': c=p['c2']                                       # Fehler: erst die zweite Silbe gedehnt
    if kind=='consonly': c=vs+5                                       # Fehler: nur der Mitlaut gehalten, Vokal normal
    lead0=vs-a                                                        # stimmloser Anfang (Rahmen à 5 ms)
    D={'short':rng.uniform(.25,.4),'whole':rng.uniform(1.6,2.2)}.get(kind,rng.uniform(1.4,2.4)); nD=int(D*200)
    pre=np.arange(a,c).astype(float)
    if kind=='leadlong':                                             # Fehler: stimmloser Anfang wird mitgedehnt
        if lead0<8: return None
        m0=a+lead0//2; pre=np.concatenate([np.arange(a,m0),np.full(int(rng.uniform(.45,.8)*200),m0)+rng.integers(-1,2,1),np.arange(m0,c)]).astype(float)
    if kind=='good2': nD=int(nD*.5); pre=np.concatenate([np.arange(a,vs+5),np.full(nD,vs+5)+2*np.sin(np.linspace(0,7,nD)),np.arange(vs+5,c)]).astype(float)   # erst den ersten stimmhaften Laut halten, dann den Vokal
    st=np.clip(c+4*np.sin(np.linspace(0,np.pi*2*D*0.5,nD))+np.linspace(-3,3,nD),vs,b-1)
    if kind=='slow': nD=8; st=st[:0]; st=np.full(nD,float(c)); q=rng.uniform(2.6,3.4); pre=np.concatenate([np.arange(a,vs),np.linspace(vs,c,max(2,int((c-vs)*q)))]).astype(float); rest=np.linspace(c,b,max(2,int((b-c)*q)))   # Fehler: alles gleichmäßig langsam, nichts gehalten
    elif kind=='whole': rest=np.linspace(c+3,b,max(2,int((b-c)*3.2)))
    elif kind=='two':                                                 # Fehler: erste und zweite Silbe gedehnt
        c2=p['c2']; n2=int(rng.uniform(.6,1.)*200); rest=np.concatenate([np.arange(c+3,c2),c2+3*np.sin(np.linspace(0,6,n2)),np.arange(c2+3,b+1)]).astype(float)
    else: rest=np.arange(c+3,b+1).astype(float) if kind!='norest' else np.arange(c+3,min(b,c+7)).astype(float)
    idx=np.concatenate([pre.astype(float),st,rest]); lo=np.floor(idx).astype(int); hi=np.minimum(lo+1,p['n']-1); w=(idx-lo)[:,None]
    S=np.exp((1-w)*np.log(sp[lo]+1e-16)+w*np.log(sp[hi]+1e-16)); A=(1-w)*ap[lo]+w*ap[hi]
    base=np.median(f0[max(vs,c-4):c+5]); F=np.where((f0[lo]>0)&(f0[hi]>0),(1-w[:,0])*f0[lo]+w[:,0]*f0[hi],0.0)
    iv=len(pre)-(c-vs) if kind not in('good2','slow') else vs-a
    if kind=='other': iv=len(pre)-10
    e=len(pre)+nD; tt=np.arange(e-iv)/200.0; T=tt[-1]
    # Tonhöhe: leicht fallend, kleine natürliche Schwankung
    drift={'drift':rng.uniform(-8,-6.5)}.get(kind,rng.uniform(-2.2,0.5)); jit=smooth(rng.normal(0,0.35,len(tt)),21)
    st_=drift*np.clip(tt/T,0,1)+jit
    if kind=='jump': st_=st_+np.where(tt>T*rng.uniform(.35,.65),rng.uniform(4,6)*rng.choice([-1,1]),0)
    if kind=='tremble': st_=st_+rng.uniform(.7,1.1)*np.sin(2*np.pi*rng.uniform(4.5,6)*tt)
    voiced=F[iv:e]>0; F[iv:e]=np.where(voiced|(np.arange(e-iv)>=len(pre)-iv),base*2**(st_/12),0)
    # Lautstärke
    P=np.array([S[i].sum() for i in range(len(idx))]); L=10*np.log10(P+1e-20); 
    if kind in('hard','hardflat'): r0=rng.uniform(.015,.03); s0=rng.uniform(-6,-3) if kind=='hard' else rng.uniform(1,3); 
    else: s0=-1
    slope=rng.uniform(3.5,7); shape=None
    if kind in('good','good2','norest','jump','tremble','drift','break','short','air','whole','leadlong','other','consonly','two','slow'): shape=bahn(tt/T,rng.uniform(.08,.22),rng.uniform(.1,.3),rng.uniform(3,6))
    if kind=='linear': shape=np.clip(.06+.94*tt/T,0,1)               # gleichmäßige Steigung
    if kind=='early': shape=np.clip(.06+.86*tt/(T*rng.uniform(.2,.35)),0,.92)+.08*tt/T   # sofort hoch, dann nur noch geradeaus
    if kind=='flat': slope=rng.uniform(-.5,1)
    if kind=='fade': slope=rng.uniform(-7,-4)
    end=slope*(tt-T)
    if kind=='hard':
        h=rng.uniform(-2,0); env=np.where(tt<r0,-30+(30+h)*tt/r0,h-(h+60)*0+0); m=tt>=r0; dec=h-22*(tt-r0); tgt=np.where(tt<r0,env,np.maximum(dec,end))
    elif kind=='hardflat': tgt=np.where(tt<r0,-30+(30+s0)*tt/r0,0); m=tt>=r0; tgt[m]=s0*np.exp(-(tt[m]-r0)/.25)
    else:
        rate=rng.uniform(25,45); tgt=np.minimum(end,-24+rate*tt)     # sanfter Einsatz: 25–45 dB je s, unter dem Literaturwert 52,3
        if kind=='flat' or kind=='fade': tgt=np.minimum(end,-14+rate*tt)
    if shape is not None: tgt=20*np.log10(np.maximum(shape,.01))
    tgt=tgt+smooth(rng.normal(0,.6,len(tt)),15)
    g=np.zeros(len(idx)); ref=np.median(L[e-20:e]); g[iv:e]=tgt-(L[iv:e]-ref); 
    un=iv; 
    pr=np.arange(len(rest)); rl=ref+(-2 if kind not in('whole','slow') else 0); mx=L[e:].max(); gr=rl-mx; g[:iv]=gr                                                  # stimmloser Anfang so laut wie im normal gesprochenen Wort
    g[e:]=gr+(tgt[-1]-gr)*np.exp(-pr/6.0)
    if kind=='norest': g[e-16:]+=np.linspace(0,-40,len(g)-(e-16))
    S=S*10**(g/10)[:,None]
    if kind=='break': 
        q=int(e-iv)//2+iv; ln=int(rng.uniform(.26,.36)*200); F[q:q+ln]=0; S[q:q+ln]*=10**(-1.2)
    y=pw.synthesize(F.astype(np.float64),np.ascontiguousarray(S),np.ascontiguousarray(np.clip(A,0,1)),SR,FP)
    lead=np.zeros(int(.9*SR)); 
    if kind=='air':
        d=rng.uniform(.35,.5); k=int(d*SR); nz=np.convolve(rng.normal(0,1,k+64),np.hanning(9)/4.5,'same')[:k]; lv=np.sqrt(np.mean(y[int((iv+ (e-iv)*.6)/200*SR):][:2000]**2))*10**(-20/20); nz=nz/np.sqrt(np.mean(nz**2))*lv; nz[:300]*=np.linspace(0,1,300); lead[-k:]=nz
    y=np.concatenate([lead,y,np.zeros(int(.8*SR))])
    pk=np.abs(y).max(); y=y/pk*.5; snr=rng.uniform(32,46); nl=.5/3.5*10**(-snr/20); nn=np.cumsum(rng.normal(0,1,len(y))); nn=nn-smooth(nn,41); nn/=nn.std()
    y=y+nl*(.6*nn+.6*rng.normal(0,1,len(y))); return y.astype(np.float32),[float(D),.9+iv/200,.9+e/200]          # Dehnung (s), wahrer Beginn der Stimme, wahres Ende der Dehnung
KINDS=os.environ['ARTEN'].split(',') if 'ARTEN' in os.environ else ['good','good2','linear','early','leadlong','norest','hard','hardflat','flat','fade','jump','drift','tremble','break','short','air','whole','slow','two','other','consonly']
def job(f):
    r=[]; nm=re.sub(r'^LL-Q188_\(deu\)-','',os.path.basename(f)[:-4]); 
    try: p=prep(f)
    except Exception as e: return r
    if p is None: return r
    import zlib; rng=np.random.default_rng(zlib.crc32(nm.encode()))
    for k in KINDS:
        try: y,D=build(p,k,rng,nm)
        except Exception as e: continue
        fn=f'{k}__{nm}'; y.tofile(f'{OUT}/{fn}.f32'); r.append([fn,k,nm,D])
    x=load(f); x=np.concatenate([np.zeros(int(.9*SR)),x/np.abs(x).max()*.5,np.zeros(int(.6*SR))]); x=(x+rng.normal(0,.0012,len(x))).astype(np.float32); x.tofile(f'{OUT}/normal__{nm}.f32'); r.append(['normal__'+nm,'normal',nm,[0,.9+p['vs']/200,0]]); return r
if __name__=='__main__':
    fs=sorted(glob.glob(IN+'/*.wav'))[::int(os.environ.get('JEDES','1'))]          # JEDES=2: nur jedes zweite Wort
    with ProcessPoolExecutor(4) as ex: R=[q for r in ex.map(job,fs) for q in r]
    json.dump(R,open(SP+'/syn.json','w'),ensure_ascii=False); print(len(fs),'Wörter →',len(R),'Dateien')
