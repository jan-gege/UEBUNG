// Alle CD-Beispiele über den Mikrofonweg (künstliches Mikrofon) statt aus der Datei: node mikrofon.js <Teil> <Teile> [Ordner]   (Server auf 8765 nötig)
const { chromium } = require('playwright'); const fs=require('fs'), path=require('path'); const [k,n]=process.argv.slice(2).map(Number), dir=path.resolve(process.argv[4]||__dirname+'/testset');
const F=fs.readdirSync(dir).filter(f=>f.startsWith('korrekt_')).sort();
(async()=>{ for(const f of F.filter((_,i)=>i%n===k)){ const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+dir+'/'+f]});
 const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage(); await p.goto('http://localhost:8765/index.html'); const w=f.slice(8,-4).replace(/_/g,'|');
 await p.evaluate(w=>{cur=parseWords(w)[0];renderWord();},w); await p.click('#rec'); for(let i=0;i<100;i++){await p.waitForTimeout(150);if(await p.locator('#screenFb').isVisible())break;}
 console.log(w.padEnd(8),await p.locator('#verdict').innerText(),'|',(await p.locator('#crit').innerText()).replace(/\n/g,' '),'| Einsatz',await p.evaluate(()=>{const r=lastResult;return Math.round(r.t.onset.rate)+' dB/s (Vorlage '+(r.word.ref&&r.word.ref.onset)+'), Rauschabstand '+r.t.snr.toFixed(0)+' dB'})); await b.close(); } })();
