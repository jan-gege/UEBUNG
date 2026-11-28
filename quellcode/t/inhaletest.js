// Einatmen vs. Luft vor dem Laut: künstliche Aufnahmen
const {voice}=require('./synth.js'); const R=require('./ref.js'); const {C}=R; const sr=22050;
// kind: 'air' = ausgeatmete Luft (h-artig, hochfrequent, geht direkt in die Stimme über)
//       'inhale' = Einatmen (tiefer, rauschiger), danach kurzer Pegeleinbruch (dipDb, dipSec) vor der Stimme
function make(kind,{D=0.45,lvl=0.025,dipSec=0.06,dipDb=10,gap=0}={}){
  const lead=1.4, x=voice({lead}); let p=0,lp=0;
  const a0=Math.round((lead-D-dipSec-gap)*sr), a1=Math.round((lead-dipSec-gap)*sr), d1=Math.round((lead-gap)*sr);
  for(let i=a0;i<d1;i++){ const r=(Math.random()-0.5)*2; let s;
    if(kind==='air'){ s=r-p; p=r; } else { lp+=0.25*(r-lp); s=lp*1.8+0.25*r; }   // Luft: hochpass; Einatmen: tiefpass + etwas Breitband
    const t=(i-a0)/(a1-a0); let g=Math.min(1,t/0.08);
    if(i>=a1) g=Math.pow(10,-dipDb/20);                                               // Einbruch vor der Stimme
    x[i]+=s*lvl*g; }
  return x; }
const cases=[
 ['Luft 0,45 s direkt in die Stimme',make('air',{dipSec:0})],
 ['Luft 0,3 s direkt in die Stimme',make('air',{D:0.3,dipSec:0})],
 ['Einatmen 0,45 s, Einbruch 60 ms −10 dB',make('inhale')],
 ['Einatmen 0,45 s, Einbruch 40 ms −6 dB',make('inhale',{dipSec:0.04,dipDb:6})],
 ['Einatmen 0,45 s, Einbruch 25 ms −4 dB',make('inhale',{dipSec:0.025,dipDb:4})],
 ['Einatmen 0,45 s ohne Einbruch',make('inhale',{dipSec:0})],
 ['Einatmen 0,6 s, 0,15 s Pause',make('inhale',{D:0.6,dipSec:0,gap:0.15})],
 ['Einatmen tief, ohne Einbruch, leise',make('inhale',{dipSec:0,lvl:0.012})],
 ['Luft hochfrequent mit kleinem Einbruch 30 ms −5 dB',make('air',{dipSec:0.03,dipDb:5})],
];
for(const [lab,x] of cases){ const t=C.analyzeTake(x,sr,C.SETTINGS); const j=C.judge(t,{syl:1,airCheck:true,ref:null},C.LIMITS);
  const bad=j.items.filter(i=>!i.ok).map(i=>i.key).join(',')||'gut';
  console.log(lab.padEnd(50),'Luft',t.airDur.toFixed(2),'Einatmen',t.inhaleDur==null?'-':t.inhaleDur.toFixed(2), t.airTilt!=null?'Neigung '+t.airTilt.toFixed(1):'', '->',bad); }
