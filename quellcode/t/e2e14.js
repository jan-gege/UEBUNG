// Prüft: nur manuell gespeicherte Versuche, Aufräumen alter Einträge, Live-Graph, neue Wortliste (auch wenn die alte Standardliste gespeichert war)
const { chromium } = require('playwright'); const SC=process.cwd(); const fs=require('fs');
const waitFb=async(p)=>{ for(let i=0;i<120;i++){ await p.waitForTimeout(250); if(!(await p.locator('#screenFb').isHidden())) return true; } return false; };
(async()=>{
  const wav=process.argv[2]||'syn_good', word=process.argv[3]||'Ma|ma';
  const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+SC+'/'+wav+'.wav']});
  const ctx=await b.newContext({viewport:{width:375,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const p=await ctx.newPage(); const logs=[]; p.on('pageerror',e=>logs.push('PAGEERROR '+e.message)); p.on('console',m=>{ if(m.type()==='error') logs.push('CONSOLE '+m.text()); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(300);
  // alte Version simulieren: alte Standardliste gespeichert + ein markierter und zwei nicht markierte Versuche
  await p.evaluate(async(old)=>{ localStorage.setItem('dehn_words', old);
    const mk=(m)=>({ts:Date.now(),word:'Alt',level:'gut',hint:'',text:'',values:null,airCheck:false,strict:'streng',forTherapist:m,wav:new ArrayBuffer(44)});
    for (const r of [mk(true),mk(false),mk(false)]) await tx('readwrite',(s)=>s.add(r)); }, fs.readFileSync(SC+'/oldwords.txt','utf8'));
  await p.reload(); await p.waitForTimeout(800);
  const left=await p.evaluate(async()=>(await logAll()).map(r=>r.forTherapist));
  console.log('Nach Neuladen im Speicher:', JSON.stringify(left), '(erwartet [true])');
  console.log('Wörter geladen:', await p.evaluate(()=>words().length||window.__app.words().length).catch(async()=>await p.evaluate(()=>window.__app.words().length)), '| alte Liste entfernt:', await p.evaluate(()=>localStorage.getItem('dehn_words')===null));
  // Live-Graph
  await p.evaluate(w=>{ cur=parseWords(w)[0]; renderWord(); },word);
  await p.click('#liveBtn'); console.log('Live-Knopf:', await p.locator('#liveBtn').getAttribute('class'), '|', await p.locator('#status').innerText());
  await p.screenshot({path:SC+'/bar_live.png'});
  await p.click('#rec');
  let shot=false; for(let i=0;i<120;i++){ await p.waitForTimeout(100);
    const n=await p.evaluate(()=>{ const c=document.getElementById('live'); return c.hidden?-1:1; });
    const ph=await p.locator('#status').innerText();
    if(!shot && ph.startsWith('Ich höre')){ await p.waitForTimeout(1200); await p.screenshot({path:SC+'/live_rec.png'}); shot=true; console.log('Live-Canvas sichtbar während Aufnahme:', n===1); break; } }
  await waitFb(p); await p.waitForTimeout(400);
  console.log(`[${word}] ${await p.locator('#verdict').innerText()} | ${await p.locator('#fbText').innerText()}`);
  await p.screenshot({path:SC+'/fb_live.png'});
  console.log('Vor Speichern in DB:', await p.evaluate(async()=>(await logAll()).length), '(erwartet 1)', '| Knopf:', await p.locator('#markTher').innerText());
  await p.click('#markTher'); await p.waitForTimeout(400);
  console.log('Nach Speichern:', await p.evaluate(async()=>(await logAll()).length), '(erwartet 2)', '| Knopf:', await p.locator('#markTher').innerText());
  await p.click('#markTher'); await p.waitForTimeout(400);
  console.log('Nach erneutem Tippen:', await p.evaluate(async()=>(await logAll()).length), '(erwartet 1)', '| Knopf:', await p.locator('#markTher').innerText());
  await p.click('#markTher'); await p.waitForTimeout(400);
  await p.evaluate(()=>show('screenMain')); await p.click('#openLog'); await p.waitForTimeout(300);
  console.log('Protokoll:', await p.locator('#logInfo').innerText(), '| Einträge:', await p.locator('.logitem').count(), '|', await p.locator('#zipMake').innerText());
  await p.screenshot({path:SC+'/log_new.png', fullPage:true});
  console.log(logs.join('\n')||'(keine Fehler)'); await b.close();
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
