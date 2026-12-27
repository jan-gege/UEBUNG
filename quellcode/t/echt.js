// Reaktion auf ECHTE, leise beginnende Stimmen: node echt.js ORDNER_MIT_F32 template2.html [Sprechbeginn in s nach dem Antippen]
// Aufnahmen: Datensatz VocalSet (CC BY 4.0, https://doi.org/10.5281/zenodo.1442513), Technik „messa“, je Datei: ffmpeg -i x.wav -ac 1 -ar 48000 -af highpass=f=60 -f f32le x.f32
// Umgebung: OLD=-62 = gemerktes Raumgeräusch, NEED=0.025 = RIDE_VOICE_SEC, SET='{…}' = Einstellungen, FPS, CH (Ton-Häppchen in ms), GAIN=-5 = Stimme 5 dB leiser, V=1 = einzeln
const fs=require('fs'),path=require('path');const D=path.resolve(process.argv.splice(2,1)[0])+'/';
const tpl=fs.readFileSync(process.argv[2],'utf8'),START=+(process.argv[3]||1.6),CH=+(process.env.CH||20)/1000,FPS=+(process.env.FPS||60),sr=48000;
const core=fs.readFileSync(__dirname+'/core2.js','utf8');const cut=(a,b)=>{const i=tpl.indexOf(a);if(i<0)throw a;return tpl.slice(i,tpl.indexOf(b,i));};
const sset=(()=>{const i=tpl.indexOf('const SETTINGS');return tpl.slice(i,tpl.indexOf('\n};',i)+3);})();
const need=['clamp','median'].filter(n=>!new RegExp('(const|function) '+n+'\\b').test(core));
const M=new Function('const store={get:(k,d)=>k==="dehn_floor"&&process.env.OLD?process.env.OLD:d};'+core+'\n'+(need.includes('clamp')?'const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));':'')+(need.includes('median')?'const median=a=>{const b=[...a].sort((x,y)=>x-y);return b[b.length>>1];};':'')+sset+'\n'+cut('const RAIL = (()','let rideEl')+'\nreturn {SETTINGS,RAIL,newRide,stepRide,rideHome,voiceNow,rideAmp:typeof rideAmp==="function"?rideAmp:null,rideHeight:typeof rideHeight==="function"?rideHeight:null,rideFloor:typeof rideFloor==="function"?rideFloor:null};')();
const S=M.SETTINGS,RAIL=M.RAIL;Object.assign(S,JSON.parse(process.env.SET||'{}'));const H=RAIL.top-RAIL.start,N=2048,med=a=>{const b=[...a].filter(isFinite).sort((x,y)=>x-y);return b.length?b[b.length>>1]:NaN;},p90=a=>{const b=[...a].map(v=>isFinite(v)?v:9999).sort((x,y)=>x-y);return b[Math.floor(b.length*0.9)];};
const A={d8:[],d24:[],d60:[],stop:0,sec:0,jerk:[],top:0,back:0};
for(const f of fs.readdirSync(D).filter(f=>f.endsWith('.f32'))){const b=fs.readFileSync(D+f),y=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+(b.length>>2<<2)));
  const rms=(a,e,n)=>{let s=0;for(let i=Math.max(0,e-n);i<e;i++)s+=a[i]*a[i];return Math.sqrt(s/n);};
  let pk=0,ip=0;for(let i=4800;i<y.length;i+=960){const v=rms(y,i,4800);if(v>pk){pk=v;ip=i;}}
  // Stimmbeginn = erste Stelle über −38 dB unter dem Lautesten (Rauschen liegt 45 dB darunter)
  let i0=0,g0=pk*Math.pow(10,-38/20);for(let i=ip;i>1920;i-=240)if(rms(y,i,1920)<g0){i0=i-960;break;}if((ip-i0)/sr>9)continue;
  const F=+process.env.TEMPO||0;let seg=y.subarray(i0,ip+4800);const pre=Math.round(START*sr),x=new Float32Array(pre+seg.length+sr);let sd=5;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647*2-1,nz=pk*Math.pow(10,-45/20)*Math.sqrt(3);
  for(let i=0;i<x.length;i++)x[i]=rnd()*nz;for(let i=0;i<seg.length;i++)x[pre+i]+=seg[i];const g=0.1/pk*Math.pow(10,(+process.env.GAIN||0)/20);for(let i=0;i<x.length;i++)x[i]*=g;
  const db=(e,n)=>20*Math.log10(rms(x,e,n)+1e-6),base=[];const top=0.8*0.1;let R=M.newRide(),L=[],buf=new Float32Array(N),floor=null;
  const NEED=+(process.env.NEED||0),NEW=!!M.rideFloor,arm=0.95;
  for(let k=6;k<(pre+seg.length)/sr*FPS;k++){const t=k/FPS,e=Math.floor(Math.floor(t/CH+1e-6)*CH*sr);if(e<N)continue;buf.set(x.subarray(e-N,e));const d=db(e,1024);
    if(!NEW){if(t<arm){if(t>=0.45)base.push(d);continue;}if(floor===null)floor=Math.max(med(base),S.LIVE_FLOOR_MIN_DBFS);const sp=d>floor+S.LIVE_FLOOR_DB;M.stepRide(R,1/FPS,M.rideAmp?M.rideAmp(buf,sr)/top:Math.pow(10,d/20)/top,sp,!R.on&&sp&&M.voiceNow(buf,sr,S,floor),0);}
    else{if(!R.Q)R.Q={v:[]};if(!R.on)floor=M.rideFloor(R.Q,d,t);const sp=d>floor+S.LIVE_FLOOR_DB;M.stepRide(R,1/FPS,M.rideHeight(M.rideAmp(buf,sr),top,floor),sp,!R.on&&sp&&M.voiceNow(buf,sr,S,floor),NEED);}
    L.push([t,R.s,R.phase]);}
  const at=q=>{const l=L.find(l=>l[0]>=START-0.05&&l[1]>=RAIL.start+q);return l?(l[0]-START)*1000:NaN;};const r=[at(8),at(24),at(60)];A.d8.push(r[0]);A.d24.push(r[1]);A.d60.push(r[2]);
  const U=L.filter(l=>l[2]==='hoch'&&l[0]>=START),v=[];for(let i=1;i<U.length;i++)v.push((U[i][1]-U[i-1][1])*FPS);let st=0,go=false,jk=0;for(let i=0;i<v.length;i++){if(v[i]>25)go=true;if(go&&v[i]<4){st++;go=false;}if(v[i]<0)A.back-=v[i]/FPS;if(i)jk+=((v[i]-v[i-1])*1)**2;}
  /*SPITZE*/{const w=v.slice(0);let hi=Math.max(...w),mi=w.reduce((a,b)=>a+b,0)/w.length;(A.sp=A.sp||[]).push(hi/mi);let q=0;for(let i=1;i<w.length;i++)q+=Math.abs(w[i]-w[i-1])*FPS;(A.ac=A.ac||[]).push(q/w.length);const o=L.find(l=>l[1]>=RAIL.top-1);(A.tt=A.tt||[]).push(o?o[0]-START:NaN);}
  A.stop+=st;A.sec+=v.length/FPS;A.jerk.push(Math.sqrt(jk/Math.max(1,v.length)));if(L.some(l=>l[2]==='oben'))A.top++;
  if(process.env.SPUR&&f.startsWith(process.env.SPUR)){let o='';for(let i=0;i<L.length;i+=3)o+=`${L[i][0].toFixed(2)}:${(L[i][1]-RAIL.start).toFixed(0)}${L[i][2][0]} `;console.log(f,o);}
  if(process.env.V)console.log(f,'zurück',Math.round(v.reduce((q,z)=>q-Math.min(0,z)/FPS,0)),'Anstieg',(seg.length/sr).toFixed(1)+'s','8:',r[0]|0,'24:',r[1]|0,'60:',r[2]|0,'Halte',st);
}
console.log(`${(process.env.N||path.basename(process.argv[2])).padEnd(30)} spricht ${START}s nach Tippen | sichtbar los ${Math.round(med(A.d8))} ms (90%: ${Math.round(p90(A.d8))}) | klar unterwegs ${Math.round(med(A.d24))} (${Math.round(p90(A.d24))}) | 1/4 Höhe ${Math.round(med(A.d60))} (${Math.round(p90(A.d60))}) | Stopps/s ${(A.stop/A.sec).toFixed(2)} | Ruck ${med(A.jerk).toFixed(1)} | zurück ${Math.round(A.back)} | oben ${A.top}/${A.d8.length} | Spitze/Mittel ${med(A.sp).toFixed(1)} | Beschl. ${med(A.ac).toFixed(0)} | Gipfel nach ${med(A.tt).toFixed(2)} s`);
