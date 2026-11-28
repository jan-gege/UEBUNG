// Testmodus: Mikrofon-Aufnahme, Upload, Fehlerarten, Auswerten, Vorschlag, CSV
const { chromium } = require('playwright'); const SC=__dirname; const fs=require('fs');
(async()=>{
  const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+SC+'/syn_air.wav']});
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,acceptDownloads:true});
  const p=await ctx.newPage(); const logs=[]; p.on('pageerror',e=>logs.push('PAGEERROR '+e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(300);
  await p.click('#gear'); await p.click('#openTest'); await p.waitForTimeout(200);
  await p.click('#testRec'); console.log('ohne Wort:', await p.locator('#testStatus').innerText());
  await p.fill('#testWord','Mut'); await p.click('#testRec');
  for(let i=0;i<80;i++){ await p.waitForTimeout(250); if((await p.locator('#testStatus').innerText()).startsWith('Gespeichert')) break; }
  console.log('Mikrofon:', await p.locator('#testStatus').innerText(), '| Einträge:', await p.locator('.titem').count());
  const ts=SC+'/testset/'; const files=fs.readdirSync(ts).filter(f=>f.endsWith('.wav')).map(f=>ts+f).concat([SC+'/syn_inhale.wav',SC+'/syn_hard.wav']);
  await p.setInputFiles('#testFiles', files); await p.waitForFunction(n=>document.querySelectorAll('.titem').length>=n, files.length+1, {timeout:60000});
  // Fehlerarten setzen (nach Dateiname)
  const map=(n)=>n.startsWith('korrekt')?'korrekt':n.includes('schnell')?'kurz':n.includes('ganzeswort')||n.includes('restfehlt')?'ganz':n.includes('inhale')?'einatmen':n.includes('hard')?'hart':n.startsWith('Aufnahme')?'luft':'sonst';
  await p.evaluate(()=>{});
  const items=await p.locator('.titem').all();
  for(const it of items){ const name=await it.locator('.nm').innerText(); await it.locator('select').selectOption(map(name));
    if(name.startsWith('syn_')) await it.locator('input[type=text]').fill('Mut'), await it.locator('input[type=text]').dispatchEvent('change'); }
  await p.click('#testRun'); await p.waitForFunction(()=>!document.getElementById('testSummary').textContent.startsWith('Werte'),null,{timeout:120000});
  console.log('Zusammenfassung:', await p.locator('#testSummary').innerText());
  console.log('Tabelle:\n'+await p.locator('#testTable').innerText());
  console.log('Vorschlag:\n'+await p.locator('#testSuggest').innerText());
  for(const it of await p.locator('.titem').all()){ const r=await it.locator('.res').innerText(); if(r.includes('✗')) console.log('  ✗', await it.locator('.nm').innerText(), '→', r.slice(0,120)); }
  await p.screenshot({path:SC+'/test_mode.png',fullPage:true});
  await p.evaluate(()=>{ LIMITS.START_HARD_DB=12; LIMITS.AIR_MIN_SEC=0.7; LIMITS.SLOW_MIN=0.5; }); await p.click('#testRun'); await p.waitForTimeout(3000);
  console.log('Mit absichtlich schlechten Werten (12 dB / 0,7 s / 0,5 s):\n'+await p.locator('#testSuggest').innerText());
  await p.click('#testCsv'); const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#testCsvLink')]); await dl.saveAs(SC+'/test.csv'); console.log('CSV:', dl.suggestedFilename());
  await p.reload(); await p.click('#gear'); await p.click('#openTest'); await p.waitForTimeout(400); console.log('nach Neuladen noch da:', await p.locator('.titem').count());
  console.log(logs.join('\n')||'(keine Fehler)'); await b.close();
})().catch(e=>{console.error('FAIL',e);process.exit(1)});
