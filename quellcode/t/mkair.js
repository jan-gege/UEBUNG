const {voice}=require('./synth.js'); const fs=require('fs'); const sr=22050;
function wav(name,x){ const b=Buffer.alloc(44+x.length*2); b.write('RIFF',0); b.writeUInt32LE(36+x.length*2,4); b.write('WAVEfmt ',8); b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22); b.writeUInt32LE(sr,24); b.writeUInt32LE(sr*2,28); b.writeUInt16LE(2,32); b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(x.length*2,40); for(let i=0;i<x.length;i++) b.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(x[i]*32767))),44+i*2); fs.writeFileSync(name,b); }
const lead=1.6, D=0.45, x=voice({lead,tail:2.5}); let p=0;
for(let i=Math.round((lead-D)*sr);i<Math.round(lead*sr);i++){ const r=(Math.random()-0.5)*2, hp=r-p; p=r; const t=(i/sr-(lead-D))/D; x[i]+=hp*0.03*Math.min(1,t/0.05); }
wav('syn_air.wav',x); console.log('ok');
// Einatmen direkt vor dem Wort (tiefer, rauschig, kurzer Pegeleinbruch) und harter Einsatz (lauter Anfangsstoß)
{ const lead=1.6, x=voice({lead,tail:2.5}); let lp=0; const a0=Math.round((lead-0.51)*sr), a1=Math.round((lead-0.06)*sr), a2=Math.round(lead*sr);
  for(let i=a0;i<a2;i++){ const r=(Math.random()-0.5)*2; lp+=0.25*(r-lp); const g=i<a1?Math.min(1,(i-a0)/(0.08*sr)):0.3; x[i]+=(lp*1.8+0.25*r)*0.025*g; }
  wav('syn_inhale.wav',x); }
{ const lead=1.6, x=voice({lead,tail:2.5,amp:(t)=>t<0.15?0.9:0.15+0.45*t/2.2}); wav('syn_hard.wav',x); }
console.log('ok2');
// leise ansetzen (0,6 s), dann greift die Stimme sanft (Schleifpunkt)
{ const x=voice({lead:1.6,tail:2.5,dur:2.4,amp:(t)=>t<0.6?0.03+0.02*t:0.05+0.45*Math.min(1,(t-0.6)/0.3)+0.05*(t-0.6)}); wav('syn_grip.wav',x); }
console.log('ok3');
