# Aufruf: curl -sSfL URL/ARCHIV.tar.gz | python3 hole.py - roh0 40   (je Wort die erste Aufnahme aus MLCommons/ml_spoken_words, data/opus/de/dev/audio/0…6.tar.gz)
import sys,tarfile,urllib.request,os,time,collections
url,out,maxsec=sys.argv[1],sys.argv[2],float(sys.argv[3]); os.makedirs(out,exist_ok=True)
t0=time.time(); r=sys.stdin.buffer if url=='-' else urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'curl/8'}),timeout=30)
tf=tarfile.open(fileobj=r,mode='r|gz'); per=collections.Counter(); n=0; seen=0; first=[]
for m in tf:
    if time.time()-t0>maxsec: break
    if not m.isfile(): continue
    seen+=1; p=m.name.split('/'); 
    if len(first)<5: first.append(m.name)
    w=p[-2] if len(p)>1 else p[-1].split('_')[0]
    if len(w)<3 or per[w]>=1: continue
    b=tf.extractfile(m).read(); per[w]+=1; n+=1
    open(f'{out}/{w}__{os.path.basename(m.name)}','wb').write(b)
print(first,seen,'gesehen',n,'behalten',len(per),'Wörter',round(time.time()-t0),'s')
c=collections.Counter(w[0] for w in per); print(dict(sorted(c.items())))
