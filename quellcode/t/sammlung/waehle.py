# Aufruf im Ordner mit roh*/: python3 waehle.py   → wav/ mit bis zu 22 Wörtern je Anfangslaut (danach: JEDES=2 python3 resyn.py ORDNER)
import os,glob,re,random,subprocess,collections
from concurrent.futures import ThreadPoolExecutor
random.seed(7)
G={'p':r'p[aeiouäöü]','t':r't[aeiouäöü]','k':r'k[aeiouäöü]','pf':'pf','pl':'p[lr]','tr':'tr','kl':'k[lrn]','f':r'f[aeiouäöü]','v':r'v[eo][rlm]','fl':'f[lr]','sch':r'sch[aeiouäöü]','schn':'sch[nmlrw]','st':r'st[aeiouäöü]','str':'str','sp':r'sp[aeiouäöü]','spr':'sp[rl]','h':r'h[aeiouäöü]','z':r'z[aeiouäöü]','zw':'zw','qu':'qu',
 'V':r'[aeiouäöü][^h]','m':'m[aeiouäöü]','n':'n[aeiouäöü]','l':'l[aeiouäöü]','r':'r[aeiouäöü]','w':'w[aeiouäöü]','j':'j[aeouäöü]','s':'s[aeiouäöü]','b':'b[aeiouäöü]','d':'d[aeiouäöü]','g':'g[aeiouäöü]','br':'[bdg][rl]'}
allf=sorted(set(glob.glob('roh*/*.opus'))); by=collections.defaultdict(list); seen=set()
random.shuffle(allf)
for f in allf:
    w=os.path.basename(f).split('__')[0]
    if w in seen or not re.fullmatch('[a-zäöüß]{4,11}',w): continue
    if len(re.findall('[aeiouyäöü]+',w))>4: continue
    for g,p in G.items():
        if re.match(p,w): by[g].append(f); seen.add(w); break
os.makedirs('wav',exist_ok=True); jobs=[]
for g in G:
    n=22 if g not in('V',) else 30
    jobs+=by[g][:n]
def conv(f):
    b=os.path.basename(f).split('__')[1][:-5]; subprocess.run(['ffmpeg','-loglevel','error','-y','-i',f,'-ac','1','-ar','22050',f'wav/{b}.wav'],check=False)
with ThreadPoolExecutor(8) as ex: list(ex.map(conv,jobs))
print({g:len(by[g]) for g in G}); print(len(os.listdir('wav')))
