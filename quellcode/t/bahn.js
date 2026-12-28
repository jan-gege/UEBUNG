// Achterbahn während der Aufnahme beobachten: node bahn.js "Po|li|zei" WAV(ohne .wav; Pfad erlaubt) [Breite] [Höhe]; BREMSE=4 = Prozessor 4-fach gedrosselt (wie ein älteres Handy); BILDER=1 = Bilder speichern; TOP=0.12 = gemerkte Lautstärke; DUNKEL=1; SEITE=andere index.html
// Misst: springt der Wagen (Weg je Bild, Rückwärtsfahrt, Ruck), verschiebt sich die Fläche, ändert sich die Schiene?
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const [w, f, W = 375, H = 667] = process.argv.slice(2), wav = path.resolve(f + '.wav'), out = path.resolve(f);
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav + '%noloop'] });
  const p = await (await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: process.env.DUNKEL ? 'dark' : 'light' })).newPage(), err = [];
  p.on('pageerror', (e) => err.push(e.message)); await p.addInitScript((t) => { localStorage.setItem('dehn_live', 'bahn'); if (t) localStorage.setItem('dehn_top2', `[${t}]`); }, process.env.TOP || '');
  await p.goto('file://' + path.resolve(process.env.SEITE || __dirname + '/../../index.html')); await p.evaluate((x) => { cur = parseWords(x)[0]; renderWord(); }, w); await p.waitForTimeout(200);
  if (process.env.BREMSE) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.BREMSE });
  await p.evaluate(() => { window.L = []; $('rec').addEventListener('click', () => { window.T0 = performance.now(); }, true); window.rail0 = $('ride').firstChild.outerHTML; const box = () => ['ride', 'word', 'rec'].map((i) => Math.round($(i).getBoundingClientRect().top * 2) / 2).join('/'); window.box0 = box();
    const old = drawRide; drawRide = (R) => { old(R); if (rec) L.push([performance.now(), R.s, R.phase, R.loud, box(), R.on]); }; });
  if (process.env.BILDER) await p.screenshot({ path: out + '_0.png' });
  await p.click('#rec'); let fertig = false; const shots = (async () => { let k = 1; while (!fertig && k < 40) { await p.waitForTimeout(130); if (process.env.BILDER && await p.evaluate(() => !!rec && rec.phase === 'speak')) await p.screenshot({ path: `${out}_${k++}.png` }); } })();
  await p.waitForFunction(() => !$('screenFb').hidden, null, { timeout: 25000 }).catch(() => {}); fertig = true; await shots; if (process.env.BILDER) await p.screenshot({ path: out + '_fb.png' });
  const r = await p.evaluate(() => {
    const M = L.filter((l) => (l[5] || l[2] !== 'start') && l[1] < RAIL.end - 1); let maxV = 0, back = 0, wechsel = 0, dir = 0, ruck = 0, pv = null, langs = 0; const ph = []; for (const l of L) if (ph[ph.length - 1] !== l[2]) ph.push(l[2]);
    for (let i = 1; i < M.length; i++) { const dt = (M[i][0] - M[i - 1][0]) / 1000, d = M[i][1] - M[i - 1][1], v = d / Math.max(dt, 1e-3); if (dt > 0.034) langs++; maxV = Math.max(maxV, Math.abs(d)); if (d < -0.3) back += -d; if (Math.abs(d) > 0.3) { const s = Math.sign(d); if (dir && s !== dir) wechsel++; dir = s; } if (pv != null) ruck = Math.max(ruck, Math.abs(d - pv)); pv = d; }
    const on = L.find((l) => l[5]), vor = L.filter((l) => !on || l[0] < on[0]);
    return { 'fährt los, ms nach dem Antippen': on ? Math.round((L.find((l) => l[0] >= on[0] && l[1] > RAIL.start + 8) || on)[0] - T0) : null, phasen: ph.join(' → '), bilder: M.length, 'Bilder über 34 ms': langs, 'größter Weg je Bild': +maxV.toFixed(1), 'größter Ruck je Bild': +ruck.toFixed(1), 'rückwärts gesamt': +back.toFixed(1), Richtungswechsel: wechsel, 'bewegt vor der Stimme': +(Math.max(0, ...vor.map((l) => l[1])) - RAIL.start).toFixed(2), 'Fläche fest': new Set([box0, ...L.map((l) => l[4])]).size === 1, 'Schiene fest': rail0 === $('ride').firstChild.outerHTML,
      hoechstens: +((Math.max(...L.map((l) => l[1])) - RAIL.start) / (RAIL.top - RAIL.start)).toFixed(2), weg: (() => { const o = [], T0 = on ? on[0] : 0; for (let t = 0; t < 5; t += 0.25) { const l = L.find((x) => x[0] >= T0 + t * 1000); if (l) o.push(((l[1] - RAIL.start) / (RAIL.top - RAIL.start)).toFixed(2)); } return o.join(' '); })(), top: localStorage.getItem('dehn_top2'), ergebnis: $('verdict').textContent + ' | ' + $('fbText').textContent, box: [box0, ...new Set(L.map((l) => l[4]))].join('  ') };
  });
  console.log(`== ${w} ${path.basename(f)}`, JSON.stringify(r, null, 0), 'Fehler:', err); await b.close();
})();
