// Fahrt ohne Browser nachrechnen: node fahrt.js ORDNER_MIT_WAV [template.html] [Ton-Häppchen in ms] [Bilder/s] -> Verzug (ms hinter der Stimme) und Ruhe des Wagens
// V=1 = jede Aufnahme einzeln, MOD=1.5 = Stimme schwankt um 1,5 dB, SET='{"RIDE_STIFF":30}' = Einstellungen ausprobieren. Dateinamen: wort_good.wav, _early, _hard, _whole, _leadlong
const fs=require('fs'),cp=require('child_process'),path=require('path');
const os=require('os'),T=path.join(__dirname,'..')+'/',DIR=path.resolve(process.argv.splice(2,1)[0]),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'fahrt'));const tpl=fs.readFileSync(process.argv[2]||T+'build/template2.html','utf8');
const CH=(+process.argv[3]||20)/1000,FPS=+process.argv[4]||60,VERB=process.env.V;
const core=fs.readFileSync(T+'t/core2.js','utf8');
const cut=(a,b)=>{const i=tpl.indexOf(a);if(i<0)throw a;return tpl.slice(i,tpl.indexOf(b,i));};
const sset=(()=>{const i=tpl.indexOf('const SETTINGS');return tpl.slice(i,tpl.indexOf('\n};',i)+3);})();
const src=sset+'\n'+cut('const RAIL = (()','let rideEl');
const need=['clamp','median'].filter(n=>!new RegExp('(const|function) '+n+'\\b').test(core));
const M=new Function(core+'\n'+(need.includes('clamp')?'const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));':'')+(need.includes('median')?'const median=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1];};':'')+src+'\nreturn {SETTINGS,RAIL,newRide,stepRide,rideHome,voiceNow,rideAmp:typeof rideAmp==="function"?rideAmp:null,rideHeight:typeof rideHeight==="function"?rideHeight:null,rideLevel:typeof rideLevel==="function"?rideLevel:null};')();
const {SETTINGS:S,RAIL}=M,sr=48000;Object.assign(S,JSON.parse(process.env.SET||'{}'));const MOD=+process.env.MOD||0;
const files=fs.readdirSync(DIR).filter(f=>/_(good|early|hard|whole|leadlong|lang)\.wav$/.test(f));
const med=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[b.length>>1]:NaN;};
const agg={on:[],l30:[],l60:[],stop:0,back:0,acc:[],turn:0,j:[],m8:[]};
for(const f of files){
  const c=path.join(TMP,f+'.f32');if(!fs.existsSync(c))cp.execSync(`ffmpeg -v error -y -i "${DIR}/${f}" -ac 1 -ar ${sr} -af highpass=f=60 -f f32le "${c}"`);
  const b=fs.readFileSync(c),x=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+(b.length>>2<<2)));
  if(MOD){let a=0,b2=0,seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647-0.5;const n=Math.ceil(x.length/480)+1,g=[];for(let i=0;i<n;i++){a+=(rnd()*2-a)*0.25;b2+=(a-b2)*0.06;g.push(a-b2);}const sd=Math.sqrt(g.reduce((q,v)=>q+v*v,0)/n);for(let i=0;i<x.length;i++){const p=i/480,j=p|0,v=g[j]+(g[j+1]-g[j])*(p-j);x[i]*=Math.pow(10,MOD*v/sd/20);}}
  const N=2048,db=(e,n)=>{let s=0;for(let i=Math.max(0,e-n);i<e;i++)s+=x[i]*x[i];return 20*Math.log10(Math.sqrt(s/n)+1e-6);};
  const base=[];for(let t=0.45;t<0.95;t+=1/60)base.push(db(Math.round(t*sr),1024));const fl=Math.max(med(base.filter(v=>v>-100))||-70,S.LIVE_FLOOR_MIN_DBFS);
  // Bezug: Lautstärke ohne Verzug (Fenster mittig)
  const w=1920,ref=(t)=>{const m=Math.round(t*sr);let s=0,ws=0;for(let i=-w/2;i<w/2;i+=2){const h=0.5+0.5*Math.cos(2*Math.PI*i/w),v=x[m+i]||0;s+=h*v*v;ws+=h;}return Math.sqrt(s/ws);};
  // Gipfel wie in der App nach ein paar Versuchen: 0,8 × lauteste halbe Sekunde
  let pk=[];for(let t=1;t<x.length/sr;t+=0.01)pk.push(ref(t));pk.sort((a,b)=>a-b);const top=0.8*pk[Math.floor(pk.length*0.97)];
  let R=M.newRide(),L=[],buf=new Float32Array(N),lev={};
  // wahrer Stimmbeginn: erste Stelle, an der das Fenster (30 ms) schwingt
  for(let k=Math.round(0.95*FPS);k<x.length/sr*FPS;k++){const t=k/FPS,e=Math.floor(Math.floor(t/CH+1e-6)*CH*sr);if(e<N)continue;buf.set(x.subarray(e-N,e));
    if(M.rideLevel){M.rideLevel(R,buf,sr,1/FPS,top,fl);M.stepRide(R,1/FPS);}
    else{const d=db(e,1024),sp=d>fl+S.LIVE_FLOOR_DB;M.stepRide(R,1/FPS,M.rideHeight?M.rideHeight(M.rideAmp(buf,sr),top,fl):(M.rideAmp?M.rideAmp(buf,sr):Math.pow(10,d/20))/top,sp,!R.on&&sp&&M.voiceNow(buf,sr,S,fl),S.RIDE_VOICE_SEC);}
    L.push([t,R.s,R.phase,R.on]);}
  const vf=path.join(TMP,f+'.txt');let von=fs.existsSync(vf)?+fs.readFileSync(vf,'utf8'):null;if(von===null)for(let t=0.95;t<x.length/sr-0.1;t+=0.005){const ok=(tt)=>{const e=Math.round(tt*sr)+720;buf.fill(0);buf.set(x.subarray(Math.max(0,e-N),e));return db(e,1024)>fl+S.LIVE_FLOOR_DB&&M.voiceNow(buf,sr,S,fl);};if(ok(t)&&ok(t+0.02)&&ok(t+0.04)&&ok(t+0.06)){von=t;fs.writeFileSync(vf,''+t);break;}}
  const m8=L.find(l=>l[1]>RAIL.start+8&&l[0]>=von-0.1);if(m8)agg.m8.push((m8[0]-von)*1000);const mv=L.find(l=>l[1]>RAIL.start+2&&l[0]>=von-0.1),H=RAIL.top-RAIL.start,lagAt=(p)=>{let tr=null;for(let t=von;t<x.length/sr;t+=0.005)if(ref(t)/top>=p){tr=t;break;}const l=L.find(l=>l[0]>=von&&l[1]>=RAIL.start+p*H);return tr!=null&&l?l[0]-tr:NaN;};
  const U=L.filter(l=>l[2]==='hoch'&&l[0]>=von),v=[];for(let i=1;i<U.length;i++)v.push((U[i][1]-U[i-1][1])*FPS);
  let stop=0,go=false,turn=0,dir=0,back=0,acc=0;for(let i=0;i<v.length;i++){if(v[i]>60)go=true;if(go&&v[i]<8){stop++;go=false;}if(Math.abs(v[i])>10){const s=Math.sign(v[i]);if(dir&&s!==dir)turn++;dir=s;}if(v[i]<0)back-=v[i]/FPS;if(i)acc=Math.max(acc,Math.abs(v[i]-v[i-1])/FPS);}
  const r={f,on:mv?(mv[0]-von)*1000:NaN,l30:lagAt(0.3)*1000,l60:lagAt(0.6)*1000,stop,turn,back:Math.round(back),acc:+acc.toFixed(1)};
  if(VERB)console.log(f.padEnd(24),'los',Math.round(r.on),'30%',Math.round(r.l30),'60%',Math.round(r.l60),'Halte',stop,'Wenden',turn,'zurück',r.back,'Ruck',r.acc,'von',von&&von.toFixed(2));
  for(const k of ['on','l30','l60'])if(isFinite(r[k]))agg[k].push(r[k]);agg.stop+=stop;agg.turn+=turn;agg.back+=back;agg.acc.push(acc);for(let i=3;i<v.length;i++)agg.j.push(((v[i]-v[i-1])/FPS)**2);
}
const mx=a=>Math.round(Math.max(...a));
console.log(`n=${files.length} Ton alle ${CH*1000} ms, ${FPS} Bilder/s | losfahren ${Math.round(med(agg.on))} (max ${mx(agg.on)}) ms, deutlich ${Math.round(med(agg.m8))} (max ${mx(agg.m8)}) ms | 30 % Höhe ${Math.round(med(agg.l30))} (max ${mx(agg.l30)}) | 60 % ${Math.round(med(agg.l60))} (max ${mx(agg.l60)}) | Halte ${agg.stop} Wenden ${agg.turn} zurück ${Math.round(agg.back)} | Ruck Median ${med(agg.acc).toFixed(1)} max ${Math.max(...agg.acc).toFixed(1)} Unruhe ${Math.sqrt(agg.j.reduce((a,b)=>a+b,0)/agg.j.length).toFixed(2)}`);
