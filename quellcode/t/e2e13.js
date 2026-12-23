// Home-Bildschirm (Manifest, Icon, einmaliger Hinweis), Export-Warnung nach 5 Tagen, „normal“ nur wichtigster Fehler
const { chromium, devices } = require('playwright'); const SC=__dirname;
const waitFb=async(p)=>{ for(let i=0;i<120;i++){ await p.waitForTimeout(250); if(!(await p.locator('#screenFb').isHidden())) return; } };
(async()=>{
  const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+SC+'/syn_air.wav']});
  const ctx=await b.newContext({...devices['iPhone 13'],acceptDownloads:true}); const p=await ctx.newPage(); const logs=[]; p.on('pageerror',e=>logs.push('PAGEERROR '+e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(300);
  console.log('Hinweis beim 1. Öffnen sichtbar:', await p.locator('#a2hs').isVisible());
  await p.screenshot({path:SC+'/a2hs.png'});
  await p.reload(); await p.waitForTimeout(300); console.log('Hinweis beim 2. Öffnen sichtbar:', await p.locator('#a2hs').isVisible());
  for(const f of ['manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png']){ const r=await p.request.get('http://localhost:8765/'+f); console.log(' ',f,r.status()); }
  console.log('  apple-mobile-web-app-capable:', await p.locator('meta[name=apple-mobile-web-app-capable]').getAttribute('content'));
  // Punkt 5
  await p.evaluate(()=>{ cur=parseWords('Mut')[0]; renderWord(); }); await p.click('#rec'); await waitFb(p); await p.waitForTimeout(300);
  for(const m of ['streng','normal']){ await p.evaluate((m)=>{ $('strictness').value=m; const L=window.__app.last(); const j=JSON.parse(JSON.stringify(L.j)); j.items.unshift({ok:false,key:'airstart',sev:'minor',text:'Luft vor dem Laut, Stimme früher einsetzen.'}); j.items.splice(1,0,{ok:false,key:'rough',sev:'minor',text:'Lautstärke ruckelt.'}); showResult(L.t,j); },m);
    console.log(`  ${m}: ${await p.locator('#fbText').innerText()} | Zeile: ${await p.locator('#crit').isVisible() ? (await p.locator('#crit').innerText()).replace(/\n/g,' ') : '(ausgeblendet)'}`); }
  // Export-Warnung: markierter Versuch von vor 6 Tagen
  await p.click('#markTher'); await p.waitForTimeout(300);   // seit Dez. 2026 nur noch manuell gespeichert
  await p.evaluate(async()=>{ const r=await logGet(curLogId); r.forTherapist=true; r.ts=Date.now()-6*864e5; await logPut(r); });
  await p.evaluate(()=>show('screenMain')); await p.click('#openLog'); await p.waitForTimeout(300);
  console.log('Warnung:', await p.locator('#logWarn').isVisible() ? await p.locator('#logWarn').innerText() : '(keine)');
  await p.click('#zipMake'); await p.waitForTimeout(200); const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#zipLink')]); await p.waitForTimeout(1200);
  console.log('nach Export Warnung sichtbar:', await p.locator('#logWarn').isVisible());
  console.log(logs.join('\n')||'(keine Fehler)'); await b.close();
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
