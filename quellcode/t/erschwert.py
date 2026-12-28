# Prüfstimmen, wie sie am Handy ankommen (Hall, Hauch, lauter Raum, leiser als sonst, sofort losgesprochen), als Aufgabenliste für schnell.js
# python3 erschwert.py ORDNER_MIT_wort_good.wav AUSGABEORDNER  -> AUSGABEORDNER/aufgaben.json (von = Sekunde, ab der die Stimme klingt)
import numpy as np, subprocess, json, sys, os
SR=48000; E,Z=[os.path.abspath(a)+'/' for a in sys.argv[1:3]]; os.makedirs(Z,exist_ok=True); rng=np.random.default_rng(3); jobs=[]
W=dict(berlin='Ber|lin',elefant='E|le|fant',familie='Fa|mi|lie',kamera='Ka|me|ra',marathon='Ma|ra|thon',november='No|vem|ber',papagei='Pa|pa|gei',polizei='Po|li|zei')
def load(f): return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-af','highpass=f=60','-f','f32le','-']),np.float32).astype(float)
def filt(x,lo,hi): X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X[(f<lo)|(f>hi)]=0; return np.fft.irfft(X,len(x))
def env(x,w=.02): k=int(w*SR); return np.sqrt(np.convolve(x*x,np.ones(k)/k,'same')+1e-14)
def hall(x,rt=.5,dr=.8):
    n=int(rt*SR); h=rng.standard_normal(n)*10**(-3*np.arange(n)/n); h=filt(h,100,6000); h[:int(.004*SR)]=0; h*=dr/np.sqrt((h**2).sum()); h[0]=1; m=len(x)+n; return np.fft.irfft(np.fft.rfft(x,m)*np.fft.rfft(h,m),m)
def hauch(x,hnr=5): n=filt(rng.standard_normal(len(x)),300,7000); n/=np.sqrt((n**2).mean()); return x+n*env(x)*10**(-hnr/20)
src={w:(load(E+w+'_good.wav'),s) for w,s in W.items()}
def rauh(x):   # knarrig: Lautstärke schwankt schnell und unregelmäßig
    n=len(x); m=np.interp(np.arange(n),np.arange(0,n+1200,1200),rng.uniform(.35,1,len(np.arange(0,n+1200,1200)))); return x*m
C={'sauber':(lambda x:x,-24,-64,1.3),'leise':(lambda x:x,-40,-72,1.3),'hall':(hall,-34,-64,1.3),'hauch':(hauch,-34,-64,1.3),'hall+hauch laut. Raum':(lambda x:hall(hauch(x)),-34,-56,1.3),'sofort':(lambda x:x,-34,-64,0),'sofort hall+hauch':(lambda x:hall(hauch(x)),-34,-64,0),'mitten':(hauch,-34,-64,-1),'sehr behaucht':(lambda x:hauch(x,0),-34,-62,.6),'starker Hall':(lambda x:hall(x,.9,1.4),-34,-62,.6),'lauter Raum':(lambda x:x,-34,-50,.6),'knarrig+Hall':(lambda x:hall(rauh(x)),-34,-60,.6),'viel leiser als sonst':(hauch,-42,-66,.6)}
for w,(x,s) in src.items():
    l=env(filt(x,60,900),.02); p=np.percentile(l,99); a=l>p*10**(-30/20); k=int(.05*SR); on=next(i for i in range(0,len(a)-k,240) if a[i:i+k].all())/SR
    for c,(fn,db,room,at) in C.items():
        y=fn(x).astype(np.float32); f=f'{Z}{w}_{list(C).index(c)}.f32'; y.tofile(f); st=at if at>0 else max(0,.25-on) if at==0 else .08-on
        jobs.append(dict(name=f'{c}:{w}',wav=f,db=db,room=room,at=round(st,3),sec=8,word=s,store=({'dehn_top2':'[0.06]'} if 'sonst' in c else {}),von=round(st+on,3)))
json.dump(jobs,open(Z+'aufgaben.json','w')); print(len(jobs))
