// Schleifpunkt: wie abrupt greift die Stimme? Kandidaten-Maße an CD (alle gut) und künstlichen Fällen
const R=require('./ref.js'); const {C}=R; const {voice}=require('./synth.js'); const sr=22050;
function meas(t){ if(!t.valid||t.tVoice==null) return null; const iV=Math.round((t.tVoice-t.t0)/t.dt), db=(i)=>20*Math.log10(t.A[Math.min(t.n-1,Math.max(0,i))]+1e-9), F=(s)=>Math.round(s/t.dt);
  let mx=-99; for(let k=iV;k<=iV+F(0.3);k++) mx=Math.max(mx, db(k+F(0.05))-db(k));
  // Bezug: Pegel der Dehnung (Median 0,4–1,0 s nach Schleifpunkt)
  const pl=[]; for(let k=iV+F(0.4);k<=iV+F(1.0);k++) pl.push(db(k)); pl.sort((a,b)=>a-b); const plat=pl[pl.length>>1];
  return { jump50: mx, gain100: db(iV+F(0.1))-db(iV), start100: db(iV+F(0.1))-plat }; }
const rows=[['Fra','silben',5],['Pro','silben',7],['Krie','silben',9],['Bla','silben',11],['Glei','silben',13],['Tra','silben',16],['Frei','silben',18],['Bru','silben',20],['Dra','silben',22],['Flo','silben',24],['Schlie','silben',26],['Gra','silben',28],['Troll','silben',30],['Berlin','antwort',3],['Milch','antwort',6]];
const f=(m)=>m?`Sprung/50ms ${m.jump50.toFixed(1).padStart(5)} dB | +100ms ${m.gain100.toFixed(1).padStart(5)} dB | Pegel nach 100ms ggü. Dehnung ${m.start100.toFixed(1).padStart(5)} dB`:'-';
for(const [w,n,k] of rows) console.log(w.padEnd(8),f(meas(R.an(n,k))));
const syn=(lab,x)=>console.log(lab.padEnd(30),f(meas(C.analyzeTake(x,sr,C.SETTINGS))));
console.log('--- künstlich');
syn('weich (Anstieg über 2 s)',voice({}));
syn('sehr weich (0,03 → 0,5)',voice({amp:(t)=>0.03+0.47*Math.min(1,t/1.5)}));
syn('flach (sofort volle Lautst.)',voice({amp:()=>0.4}));
syn('harter Stoß 150 ms',voice({amp:(t)=>t<0.15?0.9:0.15+0.45*t/2.2}));
syn('abruptes Einkuppeln (leise 0,3 s, dann Sprung)',voice({amp:(t)=>t<0.3?0.03:0.4+0.1*t}));
