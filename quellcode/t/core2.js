// ==== CORE START
const ANALYSIS_SR = 22050, HOP_SEC = 0.005, FRAME_N = 512, NB = 16;
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function percentile(arr, p) {
  const s = Float32Array.from(arr).sort();
  return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))))] : 0;
}
const _fftCache = {};
function getFFT(N) {
  if (_fftCache[N]) return _fftCache[N];
  const cos = new Float64Array(N / 2), sin = new Float64Array(N / 2), rev = new Uint32Array(N), bits = Math.log2(N);
  for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = Math.sin(2 * Math.PI * i / N); }
  for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
  const win = new Float64Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
  const fft = (re, im) => {
    for (let i = 0; i < N; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let size = 2; size <= N; size *= 2) {
      const half = size / 2, step = N / size;
      for (let i = 0; i < N; i += size) for (let j = i, k = 0; j < i + half; j++, k += step) {
        const l = j + half, tre = re[l] * cos[k] + im[l] * sin[k], tim = -re[l] * sin[k] + im[l] * cos[k];
        re[l] = re[j] - tre; im[l] = im[j] - tim; re[j] += tre; im[j] += tim;
      }
    }
  };
  return (_fftCache[N] = { fft, win });
}
function bandEdges(sr) {
  const fmin = 100, fmax = Math.min(8000, sr / 2 * 0.95), e = [];
  for (let b = 0; b <= NB; b++) e.push(Math.round(fmin * Math.pow(fmax / fmin, b / NB) / (sr / FRAME_N)));
  for (let b = 1; b <= NB; b++) if (e[b] <= e[b - 1]) e[b] = e[b - 1] + 1;
  return e;
}
function analyzeFrames(x, sr) {
  const hop = Math.max(1, Math.round(sr * HOP_SEC));
  const n = x.length >= FRAME_N ? Math.floor((x.length - FRAME_N) / hop) + 1 : 0;
  const rms = new Float32Array(n), bands = new Float32Array(n * NB);
  const { fft, win } = getFFT(FRAME_N), edges = bandEdges(sr), re = new Float64Array(FRAME_N), im = new Float64Array(FRAME_N);
  for (let i = 0; i < n; i++) {
    const o = i * hop; let s = 0;
    for (let k = 0; k < FRAME_N; k++) { const v = x[o + k]; s += v * v; re[k] = v * win[k]; im[k] = 0; }
    rms[i] = Math.sqrt(s / FRAME_N); fft(re, im);
    for (let b = 0; b < NB; b++) { let p = 0; for (let k = edges[b]; k < edges[b + 1]; k++) p += re[k] * re[k] + im[k] * im[k]; bands[i * NB + b] = p / (edges[b + 1] - edges[b]); }
  }
  return { rms, bands, hop, n, sr, dt: hop / sr, t0: FRAME_N / 2 / sr };
}
// Hochpass wie bei der Mikrofonaufnahme (BiquadFilter 'highpass', Standard-Q): Dateien und CD-Vorlagen müssen denselben Filter durchlaufen, sonst sind die Messwerte nicht vergleichbar
function highpass(x, sr, hz) {
  const w = 2 * Math.PI * hz / sr, c = Math.cos(w), al = Math.sin(w) / (2 * Math.pow(10, 1 / 20)), a0 = 1 + al, b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, a1 = -2 * c / a0, a2 = (1 - al) / a0, y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
const toDb = (r) => 20 * Math.log10(r + 1e-6);
function noiseProfile(fr, mask) {
  const out = new Float64Array(NB); let c = 0;
  for (let i = 0; i < fr.n; i++) if (mask[i]) { c++; for (let b = 0; b < NB; b++) out[b] += fr.bands[i * NB + b]; }
  if (!c) { out.fill(1e-12); return Array.from(out); }
  for (let b = 0; b < NB; b++) out[b] = Math.max(out[b] / c, 1e-12);
  return Array.from(out);
}
function median(a) { if (!a.length) return 0; const s = Float32Array.from(a).sort(); return s[s.length >> 1]; }


// stimmhafte Rahmen (Selbstähnlichkeit im Grundtonbereich): Vokale, m, n, l … = ja; ch, s, sch, f, Verschlusslaute = nein
function voicedFlags(x, fr, env, floorDb, S, minAbove, i0, i1) {
  const n = fr.n, hop = fr.hop, lagMin = Math.floor(fr.sr / S.PITCH_MAX_HZ), lagMax = Math.ceil(fr.sr / S.PITCH_MIN_HZ), W = FRAME_N - lagMax, v = new Uint8Array(n), rr = new Float32Array(n);
  const above = minAbove != null ? minAbove : S.ONSET_ABOVE_FLOOR_DB;
  for (let i = i0 || 0; i < (i1 != null ? Math.min(n, i1) : n); i += 2) {
    if (env[i] < floorDb + above) continue;
    const o = i * hop; let e0 = 0; for (let k = 0; k < W; k++) e0 += x[o + k] * x[o + k];
    let best = 0;
    for (let lag = lagMin; lag <= lagMax; lag++) {
      let c = 0, e1 = 0; for (let k = 0; k < W; k++) { const b = x[o + k + lag]; c += x[o + k] * b; e1 += b * b; }
      const r = c / Math.sqrt(e0 * e1 + 1e-12); if (r > best) best = r;
    }
    v[i] = best >= S.VOICED_MIN_R ? 1 : 0; rr[i] = best; if (i + 1 < n) { v[i + 1] = v[i]; rr[i + 1] = best; }
  }
  v.r = rr;   // Stärke der Stimmhaftigkeit (0–1)
  return v;
}


// Schwingt der Kehlkopf? Robuster Test für den Übergang stimmlos → stimmhaft (P|o, Sch|n), auch live: nur tiefe Frequenzen ansehen,
// dort klingt Stimme periodisch und kräftig, ein Zischen oder Hauchen nicht.
function lowBand(x, sr, hz) {   // Tiefpass 4. Ordnung, danach auf ca. 11 kHz ausgedünnt
  let y = x; for (const q of [0.54, 1.31]) {
    const w = 2 * Math.PI * hz / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = (1 - c) / 2 / a0, b1 = (1 - c) / a0, a1 = -2 * c / a0, a2 = (1 - al) / a0, z = new Float32Array(y.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < y.length; i++) { const v = b0 * y[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; z[i] = v; } y = z;
  }
  const D = Math.max(1, Math.round(sr / 11025)), n = Math.floor(y.length / D), out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = y[i * D];
  return { y: out, sr: sr / D, D };
}
function periodicity(y, o, W, lagMin, lagMax) {   // stärkste Selbstähnlichkeit (0–1) im Grundtonbereich ab Stelle o
  let e0 = 0, best = 0; for (let k = 0; k < W; k++) e0 += y[o + k] * y[o + k];
  for (let lag = lagMin; lag <= lagMax; lag++) { let c = 0, e1 = 0; for (let k = 0; k < W; k++) { const b = y[o + k + lag]; c += y[o + k] * b; e1 += b * b; } const r = c / Math.sqrt(e0 * e1 + 1e-12); if (r > best) best = r; }
  return best;
}
// Beginn der Stimme nach einem stimmlosen Anfang: erste Stelle zwischen t0 und t1 (s), die VOICE_HOLD_SEC lang schwingt. -1 = keine
function findVoiceStart(x, sr, S, t0, t1, floorDb) {
  const b = lowBand(x, sr, S.VOICE_LOWPASS_HZ), y = b.y, lagMin = Math.floor(b.sr / S.PITCH_MAX_HZ), lagMax = Math.ceil(b.sr / S.PITCH_MIN_HZ), W = Math.round(S.VOICE_WIN_SEC * b.sr), L = W + lagMax, hop = Math.round(HOP_SEC * b.sr), hw = Math.round(0.01 * b.sr), need = Math.round(S.VOICE_HOLD_SEC / HOP_SEC);
  let run = 0; for (let m = Math.max(L >> 1, Math.round(t0 * b.sr)); m + (L >> 1) + 1 < y.length && m < t1 * b.sr; m += hop) {      // m = Mitte des Fensters
    let lo = 0, full = 0; for (let k = -hw; k < hw; k++) { lo += y[m + k] * y[m + k]; } lo /= 2 * hw; const M = m * b.D, H = hw * b.D; let c = 0; for (let k = Math.max(0, M - H); k < Math.min(x.length, M + H); k++) { full += x[k] * x[k]; c++; } full /= Math.max(1, c);
    const ld = toDb(Math.sqrt(lo)), fd = toDb(Math.sqrt(full)), ok = ld >= floorDb + S.AIR_NOISE_DB && ld >= fd - S.VOICE_LOW_SHARE_DB && periodicity(y, m - (L >> 1), W, lagMin, lagMax) >= S.VOICE_MIN_R;
    run = ok ? run + 1 : 0; if (run >= need) return (m - (need - 1) * hop) / b.sr;
  }
  return -1;
}

// Dasselbe live: Schwingt die Stimme am Ende dieses kurzen Puffers (2048 Werte vom Mikrofon)?
function voiceNow(buf, sr, S, floorDb) {
  const b = lowBand(buf, sr, S.VOICE_LOWPASS_HZ), y = b.y, lagMax = Math.ceil(b.sr / S.PITCH_MIN_HZ), W = Math.min(Math.round(S.VOICE_WIN_SEC * b.sr), y.length - lagMax - 30), k = Math.round(0.02 * b.sr), K = k * b.D;
  let lo = 0, full = 0; for (let i = y.length - k; i < y.length; i++) lo += y[i] * y[i]; for (let i = buf.length - K; i < buf.length; i++) full += buf[i] * buf[i];
  const ld = toDb(Math.sqrt(lo / k)), fd = toDb(Math.sqrt(full / K));
  return ld >= floorDb + S.AIR_NOISE_DB && ld >= fd - S.VOICE_LOW_SHARE_DB && periodicity(y, y.length - W - lagMax, W, Math.floor(b.sr / S.PITCH_MAX_HZ), lagMax) >= S.VOICE_MIN_R;
}

// Ein Bild für das Zuhören: r = wie regelmäßig schwingt es (1 = reiner Ton), hz = Tonhöhe, low = Pegel unter 900 Hz, share = wie viel leiser der tiefe Anteil ist als alles
function voiceFrame(buf, sr, S) {
  const b = lowBand(buf, sr, S.VOICE_LOWPASS_HZ), y = b.y, a = Math.floor(b.sr / S.PITCH_MAX_HZ), z = Math.ceil(b.sr / S.PITCH_MIN_HZ), W = Math.min(Math.round(S.VOICE_WIN_SEC * b.sr), y.length - z - 30), i0 = y.length - W, k = Math.round(0.02 * b.sr), K = k * b.D;
  let lo = 0, full = 0; for (let i = y.length - k; i < y.length; i++) lo += y[i] * y[i]; for (let i = buf.length - K; i < buf.length; i++) full += buf[i] * buf[i];
  const c = []; let r = 0, lag = 0; for (let l = a; l <= z; l++) { let s = 0, p = 0, q = 0; for (let i = i0; i < y.length; i++) { const u = y[i], v = y[i - l]; s += u * v; p += u * u; q += v * v; } c[l] = s / Math.sqrt(p * q + 1e-20); if (c[l] > r) { r = c[l]; lag = l; } }
  for (let l = a + 1; l < lag * 0.75; l++) if (c[l] > 0.9 * r && c[l] >= c[l - 1] && c[l] >= c[l + 1]) { lag = l; break; }   // Grundton statt Unterton
  const low = toDb(Math.sqrt(lo / k)); return { r, hz: lag ? b.sr / lag : 0, low, share: toDb(Math.sqrt(full / K)) - low };
}

// Grundfrequenz nach dem YIN-Verfahren (de Cheveigné & Kawahara): robust gegen Oktavfehler
function yinPitch(x, i0, sr, S) {
  const lagMin = Math.floor(sr / S.PITCH_MAX_HZ), lagMax = Math.ceil(sr / S.PITCH_MIN_HZ), W = 640;
  if (i0 < 0 || i0 + W + lagMax >= x.length) return 0;
  const d = new Float32Array(lagMax + 1);
  for (let tau = 1; tau <= lagMax; tau++) { let a = 0; for (let j = 0; j < W; j++) { const df = x[i0 + j] - x[i0 + j + tau]; a += df * df; } d[tau] = a; }
  const dn = new Float32Array(lagMax + 1); let run = 0; dn[0] = 1;
  for (let tau = 1; tau <= lagMax; tau++) { run += d[tau]; dn[tau] = run > 0 ? (d[tau] * tau) / run : 1; }
  let tau = -1;
  for (let t = lagMin; t <= lagMax; t++) { if (dn[t] < S.YIN_THRESHOLD) { while (t + 1 <= lagMax && dn[t + 1] < dn[t]) t++; tau = t; break; } }
  if (tau < 0) return 0;
  const a = dn[tau - 1], b = dn[tau], c = dn[Math.min(lagMax, tau + 1)], den = a - 2 * b + c, off = den !== 0 ? 0.5 * (a - c) / den : 0;
  return sr / (tau + off);
}

// Messung einer Aufnahme (oder eines Referenz-Abschnitts)
function analyzeTake(x, sr, S, ref, syl, lead) {   // lead: Wort beginnt stimmlos (P, Sch, H …). syl: Silbenzahl des Wortes (ab 2 wird der Beginn des normal gesprochenen Rests genauer gesucht). ref: optional die ersten 0,5 s der Aufnahme (nur Raumgeräusch) als Bezug für das Grundrauschen
  const fr = analyzeFrames(x, sr), n = fr.n;
  if (n < 20) return { valid: false, reason: 'short' };
  const env = new Float32Array(n); for (let i = 0; i < n; i++) env[i] = toDb(fr.rms[i]);
  const peakDb = percentile(env, 99.5);
  let floorDb = percentile(env, 5), noise = null, floorFromRef = false;
  if (ref && ref.length >= FRAME_N * 3) {                       // Grundrauschen aus den ersten 0,5 s, falls dort wirklich nur Rauschen ist
    const fr2 = analyzeFrames(ref, sr), e2 = Array.from(fr2.rms, toDb), fRef = median(e2);
    if (fRef <= percentile(env, 20) + 3) { floorDb = fRef; noise = noiseProfile(fr2, e2.map(() => true)); floorFromRef = true; }
  }
  if (!noise) noise = noiseProfile(fr, Array.from(env, (v) => v <= floorDb + 6));
  const snr = peakDb - floorDb;
  const base = { floorDb, peakDb, snr, floorFromRef, dur: x.length / sr };
  if (snr < S.MIN_SNR_DB) return { valid: false, reason: 'quiet', ...base };
  const frames = (sec) => Math.round(sec / fr.dt), tOf = (i) => fr.t0 + i * fr.dt;

  // Stimme von … bis …
  const thrOn = Math.min(floorDb + S.ONSET_ABOVE_FLOOR_DB, peakDb - 6), hold = Math.max(1, frames(S.ONSET_HOLD_SEC));
  let iOn = -1, iOff = -1, run = 0;
  for (let i = 0; i < n; i++) { run = env[i] >= thrOn ? run + 1 : 0; if (run >= hold) { iOn = i - hold + 1; break; } }
  run = 0;
  for (let i = n - 1; i >= 0; i--) { run = env[i] >= thrOn ? run + 1 : 0; if (run >= hold) { iOff = i + hold - 1; break; } }
  if (iOn < 0 || iOff <= iOn) return { valid: false, reason: 'novoice', ...base };

  // Pausen mitten im Wort
  const breaks = []; run = 0;
  for (let i = iOn; i <= iOff; i++) {
    if (env[i] < floorDb + S.BREAK_ABOVE_FLOOR_DB) run++; else { if (run >= frames(S.BREAK_SEC)) breaks.push([tOf(i - run), tOf(i)]); run = 0; }
  }

  // Änderungsgeschwindigkeit des Klangs (dB pro Sekunde): gedehnt = langsam, normal gesprochen = schnell
  const pv = new Float64Array(NB);
  for (let i = iOn; i <= iOff; i++) for (let b = 0; b < NB; b++) pv[b] += fr.bands[i * NB + b] / (iOff - iOn + 1);
  let use = []; for (let b = 0; b < NB; b++) if (pv[b] >= S.BAND_MIN_SNR * noise[b]) use.push(b);
  if (use.length < 4) use = Array.from({ length: NB }, (_, b) => b);
  const lv = new Float32Array(n * NB);
  for (let i = 0; i < n; i++) for (const b of use) lv[i * NB + b] = 10 * Math.log10(Math.max(fr.bands[i * NB + b] - noise[b], 0.3 * noise[b]) + 1e-20);
  // nur die Klangfarbe zählt: Gesamtlautstärke je Rahmen abziehen (ein absichtlich ansteigender weicher Einsatz ist keine Klangänderung)
  for (let i = 0; i < n; i++) { let m = 0; for (const b of use) m += lv[i * NB + b]; m /= use.length; for (const b of use) lv[i * NB + b] -= m; }
  const lvMean = (i, b) => { let s = 0, c = 0; for (let k = Math.max(0, i - 1); k <= Math.min(n - 1, i + 1); k++) { s += lv[k * NB + b]; c++; } return s / c; };
  const Dl = frames(S.FLUX_SPAN_SEC), flux = new Float32Array(n);
  for (let i = Dl; i < n - Dl; i++) { let a = 0; for (const b of use) { const d = lvMean(i + Dl, b) - lvMean(i - Dl, b); a += d * d; } flux[i] = Math.sqrt(a / use.length) / (2 * Dl * fr.dt); }
  const hw = frames(S.FLUX_MEDIAN_SEC) >> 1, fluxMed = new Float32Array(n);
  for (let i = 0; i < n; i++) fluxMed[i] = median(flux.subarray(Math.max(0, i - hw), Math.min(n, i + hw + 1)));

  // gedehnte Stelle: zusammenhängende Bereiche, in denen sich der Klang nur langsam ändert (Lücken bis FLUX_GAP_SEC
  // werden überbrückt, z. B. Verschlusslaute). Alles davor (Anfangsmitlaute, Übergänge) gehört zur ersten Silbe.
  const gapMax = frames(S.FLUX_GAP_SEC), runMin = frames(S.SLOW_RUN_MIN_SEC), runs = [];
  let rs = -1, lastSlow = -1;
  for (let j = iOn; j <= iOff + 1; j++) {
    const slow = j <= iOff && fluxMed[j] < S.SLOW_FLUX_MAX;
    if (slow) { if (rs < 0) rs = j; lastSlow = j; }
    else if (rs >= 0 && (j > iOff || j - lastSlow > gapMax)) { if (lastSlow - rs + 1 >= runMin) runs.push([rs, lastSlow]); rs = -1; }
  }
  const longRuns = runs.filter((r) => r[1] - r[0] + 1 >= frames(S.SLOW_RUN_LONG_SEC));
  let iSlowEnd = iOn;
  if (longRuns.length) iSlowEnd = longRuns[longRuns.length - 1][1];
  else if (runs.length) iSlowEnd = runs.reduce((m, r) => (r[1] - r[0] > m[1] - m[0] ? r : m))[1];
  iSlowEnd = clamp(iSlowEnd, iOn, iOff);
  // Rest des Wortes: Ein normal gesprochener Rest ist an mindestens einem schnellen Klangwechsel am Ende zu erkennen (kurzer Median, 25 ms).
  // tailFlux = stärkster Wechsel in den letzten TAIL_SEC. Kurze Reste (< 0,3 s) verschluckt der geglättete Verlauf oben, deshalb hier die genaue Kante.
  let tailFlux = null, tailLen = 0;
  {
    const f5 = (i) => median(flux.subarray(Math.max(0, i - 2), Math.min(n, i + 3))), pl = Array.from(env.subarray(iOn, iOff + 1)).sort((a, b) => a - b), P = pl[Math.floor(pl.length * 0.6)];
    let last = iOff; while (last > iOn && env[last] < P - S.TAIL_RANGE_DB) last--;
    const from = Math.max(iOn + frames(0.4), last - frames(S.TAIL_SEC)); let edge = -1; tailFlux = 0;
    for (let i = from; i <= last - 3; i++) { const v = f5(i); if (v > tailFlux) tailFlux = v; if (edge < 0 && v >= S.TAIL_EDGE_FLUX) edge = i; }
    tailLen = edge > 0 ? (last - edge) * fr.dt : 0;
    if (syl >= 2 && edge > 0 && edge < iSlowEnd) iSlowEnd = Math.max(iOn, edge - 2);
  }
  const slowRuns = runs.map((r) => [tOf(r[0]), tOf(r[1])]);

  // Einsatz: Anstiegszeit (10→90 %) und Anfangsspitze
  const A = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = Math.max(0, i - 1); k <= Math.min(n - 1, i + 1); k++) { s += fr.rms[k]; c++; } A[i] = s / c; }
  const iStart = Math.max(0, iOn - frames(0.1)), lowAbs = Math.pow(10, floorDb / 20) * 1.5;
  const w = clamp(iSlowEnd - iOn, frames(0.15), frames(S.ATTACK_WINDOW_SEC)), iA = Math.min(iOff, iOn + w), iB = Math.min(iA, iOn + (w >> 1));
  let L = 0; for (let i = iB; i <= iA; i++) L += A[i] / (iA - iB + 1);
  let i90 = iA; for (let i = iStart; i <= iA; i++) if (A[i] >= S.RISE_HIGH * L) { i90 = i; break; }
  const low = Math.min(Math.max(S.RISE_LOW * L, lowAbs), 0.5 * L);
  let i10 = i90; while (i10 > iStart && A[i10] > low) i10--;
  const pk = (a, b) => { let m = -Infinity; for (let i = a; i <= Math.min(b, n - 1); i++) m = Math.max(m, env[i]); return m; };
  const later = []; for (let i = iOn + frames(0.4); i <= Math.min(iSlowEnd, iOn + frames(1.0)); i++) later.push(env[i]);
  const overshoot = later.length > 10 ? pk(iOn, iOn + frames(0.15)) - median(later) : null;

  // Lautstärkeverlauf nur über die stimmhaften Laute (Endlaute wie ch, s, t sind von Natur aus leiser und zählen nicht)
  const voiced = voicedFlags(x, fr, env, floorDb, S), gapV = frames(S.VOICED_GAP_SEC);
  const envS = new Float32Array(n); for (let i = 0; i < n; i++) { let s2 = 0, c2 = 0; for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) { s2 += env[k]; c2++; } envS[i] = s2 / c2; }
  // Luft vor dem Laut: vom ersten Rauschen über dem Grundrauschen bis zum Einsetzen der Stimme (Tonhöhe erkennbar)
  let airDur = null, tVoice = null, tAir = null, inhaleDur = null, tInhale = null, iVoice = -1;
  { const need = frames(0.03), a0 = Math.max(0, iOn - frames(0.8)), a1 = Math.min(n, iOn + frames(1.5)); let iV = -1;
    // Stimme = Tonhöhe erkennbar, auch wenn sie noch leise ist (weicher Einsatz): eigene Prüfung ab knapp über dem Grundrauschen
    const vLow = voicedFlags(x, fr, env, floorDb, S, S.AIR_NOISE_DB, a0, a1);
    // erst die sichere Stimme (deutlich über dem Rauschen, 30 ms am Stück), dann zurück bis zu ihrem leisen Beginn
    for (let i = a0; i <= Math.min(iOff, a1) - need; i++) { if (!voiced[i] || env[i] < floorDb + S.ONSET_ABOVE_FLOOR_DB) continue; let ok = true; for (let k = 1; k < need; k++) if (!voiced[i + k]) { ok = false; break; } if (ok) { iV = i; break; } }
    if (lead) { const tv = findVoiceStart(x, sr, S, tOf(a0), tOf(Math.min(iOff, iOn + frames(3))), floorDb); if (tv >= 0) iV = clamp(Math.round((tv - fr.t0) / fr.dt), 0, n - 1); }   // stimmloser Anfang: genauer Test, lange gezogenes „Sch“ nicht für Stimme halten
    else if (iV >= 0) { let gap = 0, k = iV; while (k > a0) { if (vLow[k - 1]) { gap = 0; k--; iV = k; } else if (++gap <= 2) k--; else break; } }
    if (iV >= 0) { let j = iV, dips = 0; const lim = Math.max(0, iV - frames(1.5));
      const gapOk = lead ? frames(S.LEAD_GAP_SEC) : 3;   // stimmloser Anfang: kurze Stille gehört dazu (Verschluss in St, Sp, Pf)
      while (j > lim) { if (envS[j - 1] >= floorDb + S.AIR_NOISE_DB) { dips = 0; j--; } else if (++dips <= gapOk) j--; else break; }
      j += Math.min(dips, gapOk);
      // Einatmen statt Luft: Beim Wechsel von Ein- zu Ausatmen bricht der Pegel kurz vor der Stimme ein
      const e3 = (i) => (env[Math.max(0, i - 1)] + env[i] + env[Math.min(n - 1, i + 1)]) / 3;
      if (!lead && iV - j >= frames(S.INHALE_MIN_SEC)) {
        let iDip = -1, mn = Infinity; const w0 = Math.max(j + frames(S.INHALE_MIN_SEC), iV - frames(S.INHALE_DIP_WINDOW_SEC));
        for (let i = w0; i <= iV - 2; i++) { const v = e3(i); if (v < mn) { mn = v; iDip = i; } }
        if (iDip >= 0) { const bef = []; for (let i = j; i < iDip - 2; i++) bef.push(env[i]);
          if (bef.length && median(bef) - mn >= S.INHALE_DIP_DB) { inhaleDur = (iDip - j) * fr.dt; tInhale = tOf(j); j = iDip; } }
      }
      // Einatmen mit kurzer Pause davor: Rauschen ohne Tonhöhe, das höchstens INHALE_GAP_MAX_SEC vor Luft/Stimme endet
      if (!lead && inhaleDur == null) {
        let k = j - 1; const kLim = Math.max(0, j - frames(S.INHALE_GAP_MAX_SEC));
        while (k > kLim && envS[k] < floorDb + S.AIR_NOISE_DB) k--;
        if (envS[k] >= floorDb + S.AIR_NOISE_DB) {
          let k0 = k, d2 = 0; const lim2 = Math.max(0, k - frames(1.5));
          while (k0 > lim2) { if (envS[k0 - 1] >= floorDb + S.AIR_NOISE_DB) { d2 = 0; k0--; } else if (++d2 <= 3) k0--; else break; }
          k0 += Math.min(d2, 3);
          if (k - k0 >= frames(S.INHALE_MIN_SEC)) {
            const vv = voicedFlags(x, fr, env, floorDb, S, S.AIR_NOISE_DB, k0, k + 1); let nv = 0; for (let i = k0; i <= k; i++) nv += vv[i];
            if (nv / (k - k0 + 1) < 0.3) { inhaleDur = (k - k0) * fr.dt; tInhale = tOf(k0); }
          }
        }
      }
      airDur = Math.max(0, (iV - j) * fr.dt); tVoice = tOf(iV); tAir = tOf(j); iVoice = iV; } }
  // Gedehnt wird erst ab der Stimme: Alles davor (P, Sch, Luft …) zählt weder zur Dauer noch zum Lautstärkeverlauf
  const iStartV = iVoice >= 0 ? clamp(iVoice, iOn - frames(0.3), iOff) : iOn;
  let vS = -1, vE = -1; for (let i = Math.max(iOn, iStartV); i <= iOff; i++) if (voiced[i]) { vS = i; break; } for (let i = iOff; i >= iOn; i--) if (voiced[i]) { vE = i; break; }
  const vIdx = []; { let last = -1; for (let i = vS; i >= 0 && i <= vE; i++) if (voiced[i]) { if (last >= 0 && i - last > 1 && i - last - 1 <= gapV) for (let k = last + 1; k < i; k++) vIdx.push(k); vIdx.push(i); last = i; } }
  let profile = null;
  if (vIdx.length >= frames(S.VOICED_MIN_SEC)) {
    // Kern = stimmhafte Rahmen zwischen dem ersten und letzten Rahmen, der höchstens PROFILE_TRIM_DB unter dem Spitzenwert liegt
    const lv = vIdx.map((i) => envS[i]), peakV = percentile(lv, 90);
    let k0 = 0, k1 = vIdx.length - 1; while (k0 < k1 && lv[k0] < peakV - S.PROFILE_TRIM_DB) k0++; while (k1 > k0 && lv[k1] < peakV - S.PROFILE_TRIM_DB) k1--;
    const core = vIdx.slice(k0, k1 + 1).filter((i) => i <= iSlowEnd), m = core.length;   // nur die gedehnte Stelle (der normal gesprochene Rest hat eigene Lautstärke und Tonhöhe)
    if (m >= frames(S.VOICED_MIN_SEC)) {
      const take = (a, b) => core.slice(Math.floor(a), Math.max(Math.floor(a) + 1, Math.floor(b))).map((i) => envS[i]);
      const nStart = Math.min(m >> 1, frames(0.15)), nEnd = Math.max(Math.min(m >> 1, frames(0.2)), Math.floor(m * 0.2));
      const startL = median(take(0, nStart)), plateau = median(take(m * 0.3, m * 0.8)), endL = median(take(m - nEnd, m));
      let sx = 0, sy = 0, sxx = 0, sxy = 0; for (let k = 0; k < m; k++) { const t = k * fr.dt, y = envS[core[k]]; sx += t; sy += y; sxx += t * t; sxy += t * y; }
      const slope = (m * sxy - sx * sy) / (m * sxx - sx * sx + 1e-12);
      // Anstieg ohne den Einsatz selbst (erst ab SLOPE_SKIP_SEC nach Beginn): Ein sanfter Einsatz allein macht noch keine „lauter werdende“ Dehnung
      let slopeLate = null; { const k0 = Math.min(frames(S.SLOPE_SKIP_SEC), Math.round(m * 0.35)); let c = 0, ax = 0, ay = 0, axx = 0, axy = 0; for (let k = k0; k < m; k++) { const t = k * fr.dt, y = envS[core[k]]; c++; ax += t; ay += y; axx += t * t; axy += t * y; } if (c > 10) slopeLate = (c * axy - ax * ay) / (c * axx - ax * ax + 1e-12); }
      // Form der Achterbahn: Wie hoch (Anteil der Spitze, 0–1) ist die Stimme schon nach der halben Dehnung? Lange unten = klein
      const half = Math.pow(10, (median(take(m * 0.44, m * 0.56)) - percentile(core.map((i) => envS[i]), 95)) / 20);
      const hw2 = frames(0.05), lvC = core.map((i) => envS[i]); let maxDrop = 0, runMax = -Infinity;
      for (let k = Math.floor(m * 0.1); k < m; k++) { const md = median(lvC.slice(Math.max(0, k - hw2), Math.min(m, k + hw2 + 1))); runMax = Math.max(runMax, md); maxDrop = Math.max(maxDrop, runMax - md); }

      // Tonhöhe (Stimmlage) im Kern: Sprünge, Wackeln, Absinken; Stimmabbrüche; Ruckeln der Lautstärke
      const fr10 = []; for (let k = 0; k < m; k += 2) { const i = core[k], f = yinPitch(x, i * fr.hop, fr.sr, S); fr10.push({ i, f }); }
      const ok = fr10.filter((o) => o.f > 0), fmed = ok.length ? median(ok.map((o) => o.f)) : 0;
      let pitch = null;
      if (ok.length >= 0.6 * fr10.length && ok.length >= 20) {
        // Oktavfehler der Tonhöhenmessung (ziemlich genau 12 Halbtöne daneben) zurückrechnen, sonst sähe das wie ein Tonsprung aus
        const fold = (v) => { const k = Math.round(v / 12); return k && Math.abs(v - 12 * k) < 1.5 ? v - 12 * k : v; };
        const st = fr10.map((o) => (o.f > 0 ? fold(12 * Math.log2(o.f / fmed)) : null)), sm = st.map((v, k) => { const w = st.slice(Math.max(0, k - 1), k + 2).filter((q) => q != null); return w.length ? median(w) : null; });
        // Tonsprünge: Die Tonhöhe der nächsten 50 ms liegt dauerhaft mehr als PITCH_STEP_ST Halbtöne neben der der letzten 50 ms
        let jumps = 0; const jumpAts = []; const vv = sm.map((v) => (v == null ? NaN : v));
        const kEnd = vv.length - Math.round(S.PITCH_SKIP_END_SEC / 0.01);   // Anfang und Übergang zur nächsten Silbe auslassen
        for (let k = Math.max(5, Math.round(S.PITCH_SKIP_SEC / 0.01)); k + 5 <= kEnd; k++) { const A5 = vv.slice(k - 5, k).filter((q) => !isNaN(q)), B5 = vv.slice(k, k + 5).filter((q) => !isNaN(q)); if (A5.length >= 3 && B5.length >= 3 && Math.abs(median(B5) - median(A5)) > S.PITCH_STEP_ST) { jumps++; jumpAts.push(tOf(fr10[Math.min(k, fr10.length - 1)].i)); k += 10; } }
        const dev = []; const hwp = 15; for (let k = 0; k < sm.length; k++) { if (sm[k] == null) continue; const w = sm.slice(Math.max(0, k - hwp), k + hwp + 1).filter((q) => q != null); dev.push(Math.abs(sm[k] - median(w))); }
        const seg = (a, b) => { const q = sm.slice(Math.floor(a), Math.max(Math.floor(a) + 1, Math.floor(b))).filter((v) => v != null); return q.length ? median(q) : null; };
        const nn = sm.length, e0 = seg(nn * 0.3, nn * 0.8), e1 = seg(nn * 0.8, nn), s0 = seg(0, nn * 0.2), d1 = seg(nn * 0.85, nn), d0 = seg(nn * 0.1, nn * 0.35);
        pitch = { f0: fmed, jumps, jumpAts, wobble: median(dev), endSt: e1 != null && e0 != null ? e1 - e0 : null, drift: d1 != null && d0 != null ? d1 - d0 : null, startSt: s0 != null && e0 != null ? s0 - e0 : null, track: fr10.map((o) => [tOf(o.i), o.f]) };
      }
      // Stimmabbrüche: stimmlose Lücken im Kern, obwohl Schall da ist (nicht Stille, nicht ch/s-Endlaut)
      // (stimmhafte Inseln unter BREAK_ISLAND_SEC gelten nicht als Stimme: Rauschen wirkt für einzelne Rahmen zufällig periodisch)
      let breakMax = 0, breakAt = null; {
        const isl = frames(S.BREAK_ISLAND_SEC), i1 = core[m - 1]; let i0 = core[0];
        { let run = 0; for (let i = i0; i <= i1; i++) { run = voiced[i] ? run + 1 : 0; if (run >= frames(0.05)) { i0 = i - run + 1; break; } } i0 = Math.min(i1, Math.max(i0, Math.max(iOn, iStartV) + frames(S.BREAK_SKIP_SEC))); }   // erst ab sicherer Stimme (Anfangsmitlaut wie „Sch“ zählt nicht)
        const rMin = Math.max(S.VOICED_MIN_R, S.BREAK_R_FRACTION * median(core.map((i) => voiced.r[i])));
        const v = Uint8Array.from(voiced.r.subarray(i0, i1 + 1), (r) => (r >= rMin ? 1 : 0)), v0 = Uint8Array.from(v);
        for (let i = 0; i < v.length;) { let k = i; while (k < v.length && v[k] === v[i]) k++; if (v[i] && i > 0 && k < v.length && k - i < isl) { let lg = 0, rg = 0; for (let q = i - 1; q >= 0 && !v0[q]; q--) lg++; for (let q = k; q < v.length && !v0[q]; q++) rg++; if (lg >= 3 || rg >= 3) v.fill(0, i, k); } i = k; }
        let gap = 0; const upd = (end) => { if (gap > breakMax) { breakMax = gap; breakAt = tOf(end - gap); } };
        for (let i = i0; i <= i1; i++) { if (!v[i - i0] && env[i] >= floorDb + S.ONSET_ABOVE_FLOOR_DB) gap++; else { upd(i); gap = 0; } } upd(i1 + 1); breakMax *= fr.dt; }
      // Ruckeln: Abweichung der Lautstärke von ihrem eigenen Verlauf (gleitender Median 0,3 s)
      const hwr = frames(0.15), res = []; for (let k = 0; k < m; k++) res.push(Math.abs(lvC[k] - median(lvC.slice(Math.max(0, k - hwr), Math.min(m, k + hwr + 1)))));
      const rough = median(res); let rk = 0; for (let k = 1; k < m; k++) if (res[k] > res[rk]) rk = k; const roughAt = tOf(core[rk]);
      profile = { pitch, breakMax, breakAt, roughAt, rough, voicedDur: m * fr.dt, startRel: startL - plateau, endRel: endL - plateau, maxDrop, slope, slopeLate, half, vStart: tOf(core[0]), vEnd: tOf(core[m - 1]), core: [tOf(core[0]), tOf(core[m - 1])] };
    }
  }
  // Schleifpunkt: Moment, in dem die Stimme „greift“ = sie erreicht zum ersten Mal ihren tragenden Pegel (höchstens GRIP_BELOW_DB unter dem
  // Pegel der Dehnung, 30 ms gehalten). gripLead = wie lange vorher schon leise angesetzt wurde, gripDb = Anstieg dort (dB je GRIP_SPAN_SEC).
  // Nur Anzeige, noch keine Bewertung (erst mit echten Logopäden-Aufnahmen einstellen).
  let tGrip = null, gripDb = null, gripLead = null;
  if (tVoice != null) {
    const ix = (tt) => Math.round((tt - fr.t0) / fr.dt), iV0 = ix(tVoice), iS = ix(tAir != null && !lead ? tAir : tVoice), iEnd = iSlowEnd - iV0 > frames(0.6) ? iSlowEnd : iOff;
    const pl = []; for (let k = Math.round(iV0 + (iEnd - iV0) * 0.3); k <= Math.round(iV0 + (iEnd - iV0) * 0.8); k++) pl.push(envS[k]);
    if (pl.length > 5) {
      const thr = median(pl) - S.GRIP_BELOW_DB, hold = frames(0.03), D = Math.max(2, frames(S.GRIP_SPAN_SEC));
      for (let k = iS; k <= Math.min(iEnd, iV0 + frames(S.GRIP_WINDOW_SEC)); k++) { let ok = true; for (let q = 0; q < hold; q++) if (envS[k + q] < thr) { ok = false; break; }
        if (ok) { tGrip = tOf(k); gripLead = Math.max(0, tGrip - tVoice); /* ab Einsetzen der Stimme, Luft davor zählt nicht */ gripDb = envS[Math.min(n - 1, k + (D >> 1))] - envS[Math.max(0, k - (D >> 1))]; break; } }
    }
  }
  // Stimmeinsatz: Wie plötzlich kommt die Stimme? Steilster Pegelanstieg über ONSET_SPAN_SEC rund um das Einsetzen der Stimme (dB pro s).
  // Bezug ist der Pegel der Dehnung: Was mehr als ONSET_RANGE_DB darunter liegt, zählt als „noch still“ (macht den Wert unabhängig vom Grundrauschen).
  let onset = null;
  if (tVoice != null) {
    const iV0 = Math.round((tVoice - fr.t0) / fr.dt), iEnd = iSlowEnd - iV0 > frames(0.5) ? iSlowEnd : iOff, pl = [];
    for (let k = Math.round(iV0 + (iEnd - iV0) * 0.3); k <= Math.round(iV0 + (iEnd - iV0) * 0.8); k++) pl.push(envS[k]);
    if (pl.length > 5) {
      const P = median(pl), lo = P - S.ONSET_RANGE_DB, D = frames(S.ONSET_SPAN_SEC), lev = (i) => (lead && i < iV0 ? lo : Math.max(lo, envS[clamp(i, 0, n - 1)]));   // stimmloser Anfang (P, Sch …) darf laut sein: vor der Stimme zählt „still“
      let best = 0, at = iV0; for (let k = iV0 - D; k <= Math.min(iEnd - D, iV0 + frames(S.ONSET_WINDOW_SEC)); k++) { const d = lev(k + D) - lev(k); if (d > best) { best = d; at = k; } }
      onset = { rate: best / (D * fr.dt), at: tOf(clamp(at + (D >> 1), 0, n - 1)), level: P };
    }
  }
  let Amax = 0; for (let i = iOn; i <= iOff; i++) Amax = Math.max(Amax, A[i]);
  const restFlux = iOff - iSlowEnd > 4 ? median(flux.subarray(iSlowEnd, iOff + 1)) : null;
  const sf0 = iOn + frames(0.25), slowFlux = iSlowEnd - sf0 > 10 ? median(flux.subarray(sf0, iSlowEnd + 1)) : null;

  return {
    feat: (() => { // pro Rahmen: Lautstärke (dB), stimmhaft, Anteil hoher Frequenzen, Anteil tiefer Frequenzen
      const hfr = new Float32Array(n), lfr = new Float32Array(n);
      for (let i = 0; i < n; i++) { let tot = 1e-20, hf = 0, lf = 0; for (let b = 0; b < NB; b++) { const p = fr.bands[i * NB + b]; tot += p; if (b >= 12) hf += p; if (b <= 6) lf += p; } hfr[i] = hf / tot; lfr[i] = lf / tot; }
      return { env, voiced, hfr, lfr, dt: fr.dt, t0: fr.t0, n }; })(),
    parts: heldParts(fr, noise, voiced, S, iVoice >= 0 ? iVoice : iOn, iOff),
    valid: true, ...base, A, Amax, dt: fr.dt, t0: fr.t0, n, tOn: tOf(iOn), tOff: tOf(iOff), tSlowEnd: tOf(iSlowEnd),
    voiced: tOf(iOff) - tOf(iOn), tStart: tOf(iStartV), slowDur: Math.max(0, tOf(iSlowEnd) - tOf(iStartV)), restDur: tOf(iOff) - tOf(iSlowEnd), restFlux, slowFlux,
    medFlux: median(flux.subarray(iOn, iOff + 1)), breaks, slowRuns, nLong: longRuns.length, rise: Math.max(fr.dt, tOf(i90) - tOf(i10)), t10: tOf(i10), t90: tOf(i90), i10, i90, overshoot, profile, airDur, tVoice, tAir, inhaleDur, tInhale, tGrip, gripDb, gripLead, onset, tailFlux, tailLen,
  };
}

// Zerlegt das Wort ab der Stimme in gleichbleibende Klänge: Wo wechselt der Laut (m → a), wie lange wird jeder gehalten?
// Wechsel = Klangfarbe kurz davor und kurz danach unterscheiden sich deutlich. up = Um wie viel dB wird dabei der mittlere Bereich (600–3000 Hz) lauter: Mitlaut → Vokal nach oben, Vokal → Mitlaut nach unten
function heldParts(fr, noise, voiced, S, i0, i1) {
  const F = (s) => Math.round(s / fr.dt), a = F(S.PART_NEAR_SEC), b = F(S.PART_FAR_SEC), n = fr.n, cum = new Float64Array((n + 1) * NB), mid = new Float64Array(n + 1), low = new Float64Array(n + 1), all = new Float64Array(n + 1), sm = new Float64Array(NB), B = fr.bands;
  const nz = Array.from({ length: NB }, (_, q) => S.PART_NOISE * (0.5 * noise[Math.max(0, q - 1)] + noise[q] + 0.5 * noise[Math.min(NB - 1, q + 1)]) + 1e-14);
  for (let i = 0; i < n; i++) {   // Bänder verschmiert (Tonhöhe zählt kaum, nur die Klangfarbe), Raumgeräusch als Untergrenze, Lautstärke abgezogen
    let m = 0; for (let q = 0; q < NB; q++) { sm[q] = 10 * Math.log10(Math.max(nz[q], 0.5 * B[i * NB + Math.max(0, q - 1)] + B[i * NB + q] + 0.5 * B[i * NB + Math.min(NB - 1, q + 1)])); m += sm[q] / NB; }
    for (let q = 0; q < NB; q++) cum[(i + 1) * NB + q] = cum[i * NB + q] + sm[q] - m;
    let u = 0, d = 0; for (let q = 0; q <= 11; q++) { const p = Math.max(1e-12, B[i * NB + q] - noise[q]); if (q >= 6) u += p; else d += p; } mid[i] = 10 * Math.log10(u); low[i] = 10 * Math.log10(d); all[i] = 20 * Math.log10(fr.rms[i] + 1e-9);
  }
  const dist = (p0, p1, q0, q1) => { let d = 0; for (let k = 0; k < NB; k++) { const v = (cum[q1 * NB + k] - cum[q0 * NB + k]) / (q1 - q0) - (cum[p1 * NB + k] - cum[p0 * NB + k]) / (p1 - p0); d += v * v; } return Math.sqrt(d / NB); };
  const nov = new Float32Array(n); for (let i = i0 + a + 2; i <= i1 - a - 2; i++) nov[i] = dist(Math.max(i0, i - b), i - a, i + a, Math.min(i1 + 1, i + b));
  const cut = [], w = F(0.05); for (let i = i0; i <= i1; i++) { if (nov[i] < S.PART_CHANGE_DB) continue; let top = true; for (let k = Math.max(i0, i - w); k <= Math.min(i1, i + w); k++) if (nov[k] > nov[i] || (nov[k] === nov[i] && k < i)) { top = false; break; } if (top) cut.push(i); }
  // Gleicher Laut? Nachbarn mit fast gleicher Klangfarbe wieder zusammenlegen (Zittern der Stimme ist kein neuer Laut), das ähnlichste Paar zuerst
  const e = [i0, ...cut, i1 + 1]; for (;;) { let best = S.PART_SAME_DB, at = -1; for (let k = 1; k + 1 < e.length; k++) { const d = dist(e[k - 1], e[k], e[k], e[k + 1]); if (d < best) { best = d; at = k; } } if (at < 0) break; e.splice(at, 1); }
  const lvl = (p, q, x = mid) => { const v = []; for (let i = Math.max(i0, p); i <= Math.min(i1, q); i++) v.push(x[i]); return v.length ? median(v) : 0; };
  const out = []; for (let k = 0; k + 1 < e.length; k++) out.push({ t0: fr.t0 + e[k] * fr.dt, t1: fr.t0 + (e[k + 1] - 1) * fr.dt, dur: (e[k + 1] - e[k]) * fr.dt, lev: lvl(e[k], e[k + 1], all), lev0: lvl(e[k], Math.min(e[k + 1], e[k] + F(0.15)), all), voi: lvl(e[k], e[k + 1], voiced), dark: lvl(e[k], e[k + 1], low) - lvl(e[k], e[k + 1]), nov: k + 2 < e.length ? +nov[e[k + 1]].toFixed(1) : 0, up: k + 2 < e.length ? lvl(e[k + 1] + a, e[k + 1] + b) - lvl(e[k + 1] - b, e[k + 1] - a) : 0 });
  return out;
}

// Was davon war gedehnt? Vergleicht die Klänge aus heldParts mit dem Wort: vo = wordVoice(text). hold = so lange die richtige Stelle (stimmhafter Mitlaut + Vokal),
// late = Zeit davor, wenn dort schon normal laut gesprochen wurde (dann wurde erst später im Wort gedehnt; ein leiser, weicher Anfang ist keine eigene Stelle), next = längster stimmhafter Laut danach, rest = Zeit bis zum Ende des Worts, consOnly = nur der Mitlaut gehalten
function heldWhat(parts, vo, L) {
  const p = (parts || []).filter((q) => q.dur >= 0.045); if (!p.length || !vo) return null;
  const long = L.PART_LONG_SEC; let m = 0; p.forEach((q, i) => { if (q.dur > p[m].dur) m = i; });
  let f = p.findIndex((q) => q.dur >= Math.min(long, p[m].dur)); const before = p.slice(0, f), sum = (a) => a.reduce((s, q) => s + q.dur, 0);
  const late = sum(before) >= L.LATE_SEC && before.length >= vo.nC + 1 && Math.max(...before.map((q) => q.lev)) >= p[f].lev0 ? sum(before) : 0; let e = m;            // e = letzter Klang, der noch zur richtigen Stelle gehört
  if (vo.nC && f === m && sum(before) < 0.2) { let up = 0, gap = 0; for (let j = m + 1; j < p.length && j <= m + 3; j++) { up += p[j - 1].up; if (p[j].dur >= long) { if (up >= 1 && gap <= 0.26) e = j; break; } gap += p[j].dur; } }   // Mitlaut lang, danach der Vokal lang: genau richtig
  let consOnly = false; if (vo.nC && e === m && sum(p.slice(0, m)) < 0.15) { let up = 0; for (let j = m + 1; j < p.length && j <= m + (/^[iuü]/i.test(vo.vow) ? 1 : 2) && p[j].dur < long; j++) { up += p[j - 1].up; if (p[j].voi && up >= 5 && p[m].dark - p[j].dark >= 5) consOnly = true; } }   // gleich danach wird es viel heller und lauter: Das war erst der Vokal, gehalten war nur der Mitlaut
  if (vo.glide && e + 1 < p.length) e++;                                                                          // ei, au, er: der zweite Teil gehört dazu
  const top = Math.max(...p.map((q) => q.lev)); let z = p.length - 1; while (z > e && (p[z].lev < top - 30 || (!p[z].voi && p[z].dur > 0.3 && p[z].lev < top - 15))) z--;   // Ausatmen oder Rauschen nach dem Wort zählt nicht zum Rest
  const end = p[e].t1, tail = p.slice(e + 1, z + 1), after = tail.filter((q) => q.voi);
  return { hold: end - p[late ? f : 0].t0, end, late, next: after.length ? Math.max(...after.map((q) => q.dur)) : 0, rest: sum(tail.map((q) => ({ dur: q.voi ? q.dur : Math.min(q.dur, 0.2) }))), consOnly };
}

// Bewertung: vergleicht die Messung mit den Grenzwerten (LIMITS, aus den CD-Beispielen abgeleitet).
// word = { syl: Anzahl Silben }. Ergebnis: { pass, items: [{ ok, text }], ... }
function judge(t, word, L) {
  const f = (v, d = 1) => v.toFixed(d).replace('.', ','), N = Math.max(1, word.syl || 1), items = [];
  const vo = word.voice || null, H = vo && vo.hold ? `„${vo.hold}“` : '', ab = H ? `Ab dem ${H}` : N >= 2 ? 'Die erste Silbe' : 'Das Wort', das = H ? `Das ${H}` : 'Den Laut', voiceless = !!vo && vo.voiceless;
  // Zielbereich der Dehnung: mit eigenem Vorbild aus der CD wortspezifisch, sonst Mittelwerte aller Beispiele
  const ref = word.ref || null;
  let lo = L.SLOW_MIN, hi = L.SLOW_MAX;
  if (ref) {
    lo = clamp(ref.slowDur * L.WORD_LO_FACTOR, L.ABS_MIN_SEC, L.ABS_MAX_SEC); hi = clamp(ref.slowDur * L.WORD_HI_FACTOR, L.ABS_MIN_SEC, L.ABS_MAX_SEC);
    if (L.WORD_ONLY_WIDEN) { lo = Math.min(lo, L.SLOW_MIN); hi = Math.max(hi, L.SLOW_MAX); }
  }
  if (!t.valid) {
    const m = { quiet: 'Zu leise oder zu viel Rauschen → näher ans Mikrofon, etwas lauter sprechen.', novoice: 'Keine Stimme erkannt → nochmal versuchen.', short: 'Aufnahme zu kurz → nochmal versuchen.' };
    return { pass: false, fatal: true, level: 'nochmal', lo, hi, items: [{ ok: false, text: m[t.reason] || m.short }] };
  }
  let whole = false; const wh = L.PART_LONG_SEC != null ? heldWhat(t.parts, vo, L) : null;   // was genau gedehnt wurde
  // 0. Stimmloser Anfang (P, Sch, H …): kurz und normal sprechen, gedehnt wird erst ab der Stimme
  if (voiceless && t.airDur != null) {
    if (L.LEAD_MAX_SEC != null && t.airDur > L.LEAD_MAX_SEC) items.push({ ok: false, key: 'lead', text: vo.stop ? `Nach dem „${vo.pre}“ kam zu lange Luft. „${vo.pre}“ kurz und normal, dann leise das ${H} ansetzen.` : `„${vo.pre}“ war gedehnt. Stimmlose Laute kurz und normal sprechen, erst ab dem ${H} dehnen.` });
    else items.push({ ok: true, key: 'lead', text: `„${vo.pre}“ war kurz und normal.` });
  }
  // 1. Dehnung der ersten Silbe: Länge
  // Rest gesprochen? Entscheidend ist ein schneller Klangwechsel am Ende, nicht die Dauer (zügig gesprochene Silben sind nur 0,1–0,2 s lang)
  const restMissing = N >= 2 && ((t.tailLen < L.REST_TAIL_MIN_SEC && t.restDur < L.REST_MIN_SEC && t.tailFlux < L.REST_TAIL_FLUX) || (t.restFlux != null && t.restFlux < L.REST_FLUX_MIN && t.restDur > 0.3));
  const len = wh ? Math.min(t.slowDur, wh.hold) : t.slowDur;
  if (N >= 2 && (t.slowDur > hi || (t.slowDur > L.WHOLE_WORD_SEC && restMissing))) { whole = true; items.push({ ok: false, key: 'whole', text: 'Das ganze Wort war gedehnt. Oben angekommen normal zu Ende sprechen.' }); }
  else if (wh && !wh.late && N >= 2 && wh.next >= L.NEXT_WHOLE_SEC) { whole = true; items.push({ ok: false, key: 'whole', text: `Nicht nur ${H} war gedehnt, auch danach noch. Nur ${H} dehnen, den Rest normal sprechen.` }); }
  else if (len < lo * L.TOO_FAST_FRACTION) items.push({ ok: false, key: 'fast', text: `Das war fast normales Tempo. ${ab} deutlich länger ziehen.` });
  else if (L.SHORT_HINT && len < (L.SHORT_MIN_SEC != null ? Math.min(L.SHORT_MIN_SEC, lo) : lo)) items.push({ ok: false, key: 'short', text: `Etwas kurz. ${ab} noch ein bisschen länger ziehen.` });   // nur „Fast“: die genaue Dauer ist nicht entscheidend, weich zählt
  else if (t.slowDur > hi) items.push({ ok: false, key: 'long', text: `Zu lang gezogen. ${N >= 2 ? 'Früher oben ankommen und normal zu Ende sprechen' : 'Früher zum Ende kommen'}.` });
  else items.push({ ok: true, key: 'dur', text: 'Die Länge passt.' });
  // Richtige Stelle? Erst der stimmhafte Mitlaut (wenn da), dann der Vokal
  if (wh && wh.late) items.push({ ok: false, key: 'place', text: `Gedehnt war erst eine spätere Stelle. Gleich ${H} dehnen, dann normal weiter.` });
  else if (wh && wh.consOnly) items.push({ ok: false, key: 'vowel', text: `Nur das „${vo.cons}“ war gedehnt. Weiter in das „${vo.vow}“ gehen und auch das dehnen.` });
  else if (wh && !whole && H && !items.some((i) => i.key === 'fast')) items.push({ ok: true, key: 'place', text: `${H} gedehnt, wie markiert.` });
  // (Prüfung „Mundbewegung zu zackig“ entfernt: zu unzuverlässig)
  // 3. Rest des Wortes (nur bei mehrsilbigen Wörtern): normal schnell
  if (N >= 2 && !whole) {
    const rd = wh ? Math.min(t.restDur, wh.rest + 0.1) : t.restDur, per = rd / (N - 1), slowRest = per > L.REST_SYL_MAX_SEC || (rd > L.REST_BASE_SEC + L.REST_PER_SYL_SEC * (N - 1) && t.restFlux != null && t.restFlux < L.REST_SLOW_FLUX);
    if (restMissing) items.push({ ok: false, key: 'rest', text: 'Der Rest fehlt oder war auch gedehnt. Oben angekommen das Wort normal zu Ende sprechen.' });
    else if (slowRest || (wh && !wh.late && (wh.next >= L.NEXT_LONG_SEC || wh.rest > Math.max(L.REST_SLOW_BASE + L.REST_SLOW_PER * vo.nRest, ref ? ref.voiced - ref.slowDur + 0.15 : 0)))) items.push({ ok: false, key: 'restslow', text: `Der Rest war zu langsam. ${H ? `Nur ${H} dehnen, dann` : 'Oben angekommen'} normal schnell zu Ende sprechen.` });
    else items.push({ ok: true, key: 'rest', text: 'Der Rest war normal gesprochen.', tip: wh && L.REST_TIP_BASE != null && wh.rest > L.REST_TIP_BASE + L.REST_SLOW_PER * vo.nRest ? `Noch besser: nach ${H} den Rest etwas zügiger sprechen.` : '' });
  }
  // 4. Pause mitten im Wort
  const brk = t.breaks.filter((b) => b[1] - b[0] >= L.BREAK_FAIL_SEC);
  if (brk.length) items.push({ ok: false, key: 'break', text: 'Da war eine Pause mitten im Wort. Alles in einem Zug sprechen.' });
  // 5. Lautstärkeverlauf – nur über die stimmhaften Laute (Endlaute wie ch/s/t zählen nicht)
  const p = t.profile;
  if (p) {
    // Einsatz: kommt die Stimme schlagartig UND sofort laut, oder ist der Anfang viel lauter als die Mitte? Bei b, d, g + Vokal (Ba-, Do-) ist der Sprung normal.
    // Tempo allein reicht nicht: Auch gute Vorbilder setzen teils schnell ein (Gra, Bru), bleiben dabei aber leiser als in der Mitte.
    const abrupt = !!t.onset && !word.stopStart && t.onset.rate > Math.max(L.ONSET_RATE, ref && ref.onset ? ref.onset * 1.1 : 0);
    if (p.startRel > L.START_HARD_DB || (abrupt && p.startRel > L.ONSET_HARD_DB)) items.push({ ok: false, key: 'hard', text: `Die Stimme kam zu hart. ${das} ganz leise ansetzen, erst dann lauter werden.` });
    else if (abrupt && L.ONSET_FULL_DB != null && p.startRel > L.ONSET_FULL_DB) items.push({ ok: false, key: 'onset', text: `Der Einsatz war noch etwas plötzlich. ${das} leiser ansetzen, die Stimme langsam kommen lassen.` });
    else items.push({ ok: true, key: 'onset', text: 'Weicher Einsatz.' });
    // Verlauf danach: ohne den Einsatz selbst gemessen
    // Ziel ist die Achterbahn: lange unten bleiben, dann immer steiler hoch. half = Höhe nach der halben Dehnung
    const late = p.slopeLate != null ? p.slopeLate : p.slope, soon = 'Du warst zu früh oben. Am Anfang länger leise bleiben, erst dann steigen.';
    if (late < L.SLOPE_FADE || (p.endRel < L.END_FADE_DB && p.slope < L.SLOPE_FADE)) items.push({ ok: false, key: 'fade', text: 'Du wirst zum Ende leiser. Andersherum: leise anfangen, dann immer weiter hoch.' });
    else if (L.SLOPE_MIN != null && late < L.SLOPE_MIN) items.push({ ok: false, key: 'flat', text: p.startRel < L.EARLY_START_DB ? soon : 'Die Lautstärke bleibt gleich. Ganz leise anfangen, dann immer lauter werden.' });
    else if (L.HALF_MAX != null && p.half > (L.HALF_MAX_LOUD != null && p.startRel > L.SOFT_START_DB ? L.HALF_MAX_LOUD : L.HALF_MAX)) items.push({ ok: false, key: 'early', text: soon });
    else if (L.HALF_TIP != null && p.half > L.HALF_TIP) items.push({ ok: true, key: 'loud', tip: 'Noch besser: am Anfang länger leise bleiben, dann steiler hoch.', text: 'Du wirst gleichmäßig lauter. Noch besser: am Anfang länger leise bleiben, dann steiler hoch.' });
    else items.push({ ok: true, key: 'loud', text: late >= L.SLOPE_RISING ? 'Erst langsam, dann immer steiler hoch. So soll es sein.' : 'Lautstärke steigt an.' });
  }
  // 6. Stimmlage und Stimmführung (nur an der gedehnten Stelle): Tonhöhe, Stimmabbrüche, Ruckeln
  const q = p && p.pitch;
  if (q) {
    if (q.jumps > L.PITCH_STEPS_MAX || q.wobble > L.PITCH_WOBBLE_MAX) items.push({ ok: false, key: 'pitch', text: `Die Tonhöhe ${q.jumps > L.PITCH_STEPS_MAX ? 'springt' : 'wackelt'}. Auf einem ruhigen Ton bleiben.` });
    else if (q.drift != null && q.drift < L.PITCH_DRIFT_MIN_ST) items.push({ ok: false, key: 'air', text: 'Die Tonhöhe sackt zum Ende ab, die Luft wird knapp. Vorher ruhig einatmen oder etwas kürzer dehnen.' });
    else items.push({ ok: true, key: 'pitch', text: 'Tonhöhe ruhig und gleichmäßig.' });
  }
  if (p) {
    if (p.breakMax > L.VOICE_BREAK_MAX_SEC) items.push({ ok: false, key: 'voicebreak', text: 'Die Stimme setzt zwischendurch aus. Durchgehend schwingen lassen.' });
    if (p.rough > L.ROUGH_MAX) items.push({ ok: false, key: 'rough', text: 'Die Lautstärke ruckelt. Ruhig und ohne Schwanken lauter werden.' });
  }
  // 7. Luft vor dem Laut (nur bei Wörtern, die mit Vokal oder stimmhaftem Laut beginnen; pro Wort ein-/ausschaltbar)
  if (word.airCheck && !voiceless && t.airDur != null) {
    const refAir = ref && ref.air != null ? ref.air : L.AIR_REF_DEFAULT_SEC, lim = Math.max(L.AIR_MIN_SEC, refAir + L.AIR_EXTRA_SEC);
    if (t.airDur > lim) items.push({ ok: false, key: 'airstart', text: 'Vor der Stimme kam Luft. Die Stimme sofort einsetzen lassen, ohne vorher auszuatmen.' });
    else items.push({ ok: true, key: 'airstart', text: 'Stimme setzt ohne Luft davor ein.' });
  }
  // 8. Einatmen hörbar (direkt vor dem Wort; wie der Luft-Check nur bei Wörtern mit Vokal/stimmhaftem Anfang, sonst ist Rauschen davor ein Mitlaut)
  if (L.INHALE_HINT && word.airCheck && !voiceless && t.inhaleDur != null && t.inhaleDur >= L.INHALE_HINT_MIN_SEC)
    items.push({ ok: false, key: 'inhale', text: 'Das Einatmen war hörbar. Ruhig und leise einatmen, dann weich einsetzen.' });
  const MAJOR = ['fast', 'whole', 'place', 'rest', 'break', 'hard', 'voicebreak'];
  items.forEach((i) => { if (!i.ok) i.sev = MAJOR.includes(i.key) ? 'major' : 'minor'; });
  const bad = items.filter((i) => !i.ok), level = !bad.length ? 'gut' : bad.some((i) => i.sev === 'major') ? 'nochmal' : 'fast';
  bad.sort((a, b) => (a.sev === b.sev ? 0 : a.sev === 'major' ? -1 : 1));
  return { pass: level === 'gut', level, tip: (items.find((i) => i.ok && i.tip) || {}).tip || '', items: [...bad, ...items.filter((i) => i.ok)], lo, hi };
}

// Ab welchem Buchstaben wird gedehnt? Erst ab dem ersten stimmhaften Laut, den man halten kann (Kehlkopf schwingt).
// pre = alles davor, normal gesprochen (P in Polizei, Sch in Schnecke, B in Berlin), hold = gedehnte Stelle: stimmhafte Mitlaute und der Vokal danach (o, ne, er; Ma in Mama),
// cons/vow = ihre beiden Teile, nC = Zahl der Mitlaute darin, glide = der Vokal wandert (ei, au, er), nRest = Laute danach,
// voiceless = der Anfang ist stimmlos (p, t, k, f, s vor Mitlaut, sch, ch, h, z …)
function wordVoice(text) {
  const p = wordPhones(text); if (!p.length) return { pre: '', hold: text, voiceless: false };
  let k = 0, pre = ''; while (k < p.length - 1 && 'PFHB'.includes(p[k].c)) pre += p[k++].g;
  if (/^qu/i.test(text) && p[1] && p[2]) { pre = p[0].g + p[1].g; k = 2; }            // Qualle: das „u“ klingt wie ein kurzes w und gehört noch zum Anfang
  let v = k; while (v < p.length - 1 && 'NLRZ'.includes(p[v].c)) v++; if (p[v].c !== 'V') v = k;                        // Vokal nach den stimmhaften Mitlauten
  const cons = p.slice(k, v).map((x) => x.g).join(''); let vow = p[v].g, e = v + 1;
  if (e < p.length && p[e].c === 'V' && /^r/i.test(p[e].g)) vow += p[e++].g;                                             // Ber-lin: das r klingt hier wie ein Vokal
  if (/h$/i.test(vow) && /^[aeiouäöüy]/i.test(text.slice((pre + cons + vow).length))) vow = vow.slice(0, -1);            // Uhu: „U“, nicht „Uh“
  const glide = e - v > 1 || /^(ei|ai|au|eu|äu|ey|ay|oi)/i.test(vow);
  return { pre, hold: cons + vow, cons, vow, nC: v - k, glide, nRest: p.length - e, voiceless: 'PFH'.includes(p[0].c), stop: p.slice(0, k).every((x) => x.c === 'P') || /^qu/i.test(text) };   // stop: Anfang nur aus Verschlusslauten (kann man nicht dehnen, höchstens hauchen)
}
// Beginnt das Wort mit b, d, g direkt vor einem Vokal (Ba-, Do-)? Dann springt die Lautstärke von Natur aus. (Bei P, T, K wird erst ab der Stimme gemessen.)
function stopStart(text) { const p = wordPhones(text); return p.length > 1 && p[0].c === 'B' && p[1].c === 'V'; }

// Spektrogramm (Klangbild) zur Anzeige: Zeit x Frequenz, Helligkeit = Lautstärke
function spectrogram(x, sr, maxHz) {
  const N = 1024, hop = Math.round(sr * 0.01), { fft, win } = getFFT(N), binHz = sr / N, nb = Math.floor(maxHz / binHz);
  const n = x.length >= N ? Math.floor((x.length - N) / hop) + 1 : 0, re = new Float64Array(N), im = new Float64Array(N), db = new Float32Array(n * nb);
  let mx = -Infinity;
  for (let i = 0; i < n; i++) {
    const o = i * hop; for (let k = 0; k < N; k++) { re[k] = x[o + k] * win[k]; im[k] = 0; } fft(re, im);
    for (let b = 0; b < nb; b++) { const v = 10 * Math.log10(re[b] * re[b] + im[b] * im[b] + 1e-12); db[i * nb + b] = v; if (v > mx) mx = v; }
  }
  return { db, n, nb, hop, sr, maxDb: mx, t0: N / 2 / sr, dt: hop / sr, binHz };
}

// ---------- Zuordnung der Laute zu den Buchstaben des Wortes ----------
// Aus der Schreibweise werden die erwarteten Laute abgeleitet (grobe deutsche Regeln), jeder Laut gehört zu einer Klasse:
// V Vokal, N Nasal (m, n, ng), L Fließlaut (l, r), Z stimmhafter Reibelaut (w, j, s vor Vokal), F stimmloser Reibelaut (f, s, sch, ch),
// H Hauchlaut (h), P Verschlusslaut stimmlos (p, t, k), B Verschlusslaut stimmhaft (b, d, g)
function wordPhones(text) {
  const orig = text.replace(/[^A-Za-zÄÖÜäöüß]/g, ''), t = orig.toLowerCase(), VOW = 'aeiouäöüy', out = [];
  const isV = (c) => c != null && VOW.includes(c);
  let i = 0;
  const push = (len, c, g) => { out.push({ g: g != null ? g : orig.substr(i, len), c }); };
  while (i < t.length) {
    const r = t.slice(i), c = t[i], nx = t[i + 1], pv = t[i - 1], at = (s) => r.startsWith(s);
    if (i === 0 && at('sch')) { push(3, 'F'); i += 3; continue; }
    if (i === 0 && (at('st') || at('sp'))) { out.push({ g: orig[0], c: 'F' }); i += 1; continue; }
    if (i === 0 && /^ch(or|ao|ara|ro|ri|lo)/.test(t)) { push(2, 'P'); i += 2; continue; }                  // Chor, Chaos, Charakter: k
    if (i === 0 && c === 'y' && isV(nx)) { push(1, 'Z'); i += 1; continue; }                              // Yoga, Yacht: j
    if (i === 0 && /^v(as|an|am|ul|id|io|il|ik|ent|eg)/.test(t)) { push(1, 'Z'); i += 1; continue; }     // Vase, Vulkan, Video: w
    if (at('tsch')) { out.push({ g: orig[i], c: 'P' }); out.push({ g: orig.substr(i + 1, 3), c: 'F' }); i += 4; continue; }
    if (at('sch')) { push(3, 'F'); i += 3; continue; }
    if (at('ch')) { push(2, 'F'); i += 2; continue; }
    if (at('pf')) { out.push({ g: orig[i], c: 'P' }); out.push({ g: orig[i + 1], c: 'F' }); i += 2; continue; }
    if (at('ph')) { push(2, 'F'); i += 2; continue; }
    if (at('tz')) { out.push({ g: orig[i], c: 'P' }); out.push({ g: orig[i + 1], c: 'F' }); i += 2; continue; }
    if (at('ck')) { push(2, 'P'); i += 2; continue; }
    if (at('ng')) { push(2, 'N'); i += 2; continue; }
    if (at('nk')) { out.push({ g: orig[i], c: 'N' }); out.push({ g: orig[i + 1], c: 'P' }); i += 2; continue; }
    if (at('qu')) { out.push({ g: orig[i], c: 'P' }); out.push({ g: orig[i + 1], c: 'Z' }); i += 2; continue; }
    if (at('ie') || at('ei') || at('ai') || at('au') || at('eu') || at('äu') || at('aa') || at('ee') || at('oo') || at('ou')) { push(2, 'V'); i += 2; continue; }
    if (isV(c)) { push(1, 'V'); i += 1; continue; }
    if (c === 'h' && isV(pv)) { if (out.length) out[out.length - 1].g += orig[i]; i += 1; continue; }     // Dehnungs-h
    if (nx === c && !'aeiou'.includes(c)) { out.push({ g: orig.substr(i, 2), c: classOf(c, pv, t[i + 2]) }); i += 2; continue; }   // Doppelkonsonant = ein Laut
    if (c === 'z' || c === 'x') { out.push({ g: orig[i], c: 'P' }); out.push({ g: '', c: 'F' }); i += 1; continue; }
    push(1, classOf(c, pv, nx)); i += 1;
  }
  return out.filter((p) => !(p.g === '' && p.c === 'F' && false));
  function classOf(c, pv, nx) {
    if (c === 'r') return isV(pv) && !isV(nx) ? 'V' : 'R';
    if (c === 'l') return 'L';
    if (c === 'm' || c === 'n') return 'N';
    if (c === 'f' || c === 'v' || c === 'ß') return 'F';
    if (c === 's') return isV(nx) && !(pv && 'ptk'.includes(pv)) ? 'Z' : 'F';     // Psychologie: stimmlos
    if (c === 'w' || c === 'j') return 'Z';
    if (c === 'h') return 'H';
    if (c === 'p' || c === 't' || c === 'k' || c === 'c' || c === 'q') return 'P';
    if (c === 'b' || c === 'd' || c === 'g') return 'B';
    return 'L';
  }
}
function alignWord(take, text) {
  const f = take.feat; if (!take.valid || !f) return null;
  const ph = wordPhones(text); if (ph.length < 1 || ph.length > 16) return null;
  const step = 2, dt = f.dt * step, tr = (x, a, b, c, d) => (x <= a || x >= d ? 0 : x < b ? (x - a) / (b - a) : x <= c ? 1 : (d - x) / (d - c));
  let iA = Math.round((take.tOn - f.t0) / f.dt); { const lim = Math.max(0, iA - Math.round(0.8 / f.dt)); while (iA > lim && f.env[iA - 1] >= take.floorDb + 4) iA--; iA = Math.max(0, iA - 2); }
  const iB = Math.min(f.n - 1, Math.round((take.tOff - f.t0) / f.dt) + 4);
  const nf = Math.floor((iB - iA) / step) + 1; if (nf < ph.length * 3) return null;
  const cls = ['V', 'N', 'L', 'R', 'Z', 'F', 'H', 'P', 'B'], cost = {}; cls.forEach((c) => { cost[c] = new Float64Array(nf + 1); });
  for (let k = 0; k < nf; k++) {
    const i = iA + k * step, rel = f.env[i] - take.peakDb, ab = f.env[i] - take.floorDb, vo = f.voiced[i] ? 1 : 0, hf = f.hfr[i], lf = f.lfr[i];
    const sc = {
      V: vo * tr(rel, -30, -14, 3, 6) * (1 - 0.8 * Math.min(1, hf * 2)),
      N: vo * tr(rel, -40, -28, -8, -2) * Math.min(1, lf / 0.7) * (1 - Math.min(1, hf * 4)),
      L: vo * tr(rel, -36, -22, -6, -1) * (1 - 0.5 * Math.min(1, hf * 1.5)),
      Z: vo * tr(hf, 0.08, 0.2, 0.6, 0.95) * tr(rel, -40, -28, -6, -1),
      F: (1 - 0.7 * vo) * tr(hf, 0.2, 0.45, 1, 1.01) * tr(ab, 5, 12, 80, 99),
      H: (1 - 0.5 * vo) * tr(hf, 0.08, 0.2, 0.7, 0.95) * tr(ab, 3, 8, 30, 60),
      P: Math.max(tr(ab, -1, 0, 4, 10), (1 - vo) * tr(hf, 0.2, 0.4, 1, 1.01) * 0.7),
      B: Math.max(0.6 * tr(ab, -1, 0, 4, 10), vo * tr(rel, -45, -34, -18, -6) * 0.8),
    };
    sc.R = Math.max(sc.L, 0.8 * sc.F, 0.6 * sc.H);
    cls.forEach((c) => { cost[c][k + 1] = cost[c][k] + (1 - sc[c]); });
  }
  const minF = { V: 6, N: 4, L: 3, R: 3, Z: 4, F: 5, H: 3, P: 4, B: 3 }, m = ph.length, INF = 1e18;
  const dp = Array.from({ length: m + 1 }, () => new Float64Array(nf + 1).fill(INF)), bk = Array.from({ length: m + 1 }, () => new Int32Array(nf + 1));
  dp[0][0] = 0;
  for (let j = 1; j <= m; j++) {
    const c = ph[j - 1].c, mn = minF[c] || 3, cs = cost[c], plosive = c === 'P' || c === 'B';
    for (let i = j * 3; i <= nf; i++) {
      let best = INF, arg = 0;
      for (let d = mn; d <= i; d++) {
        const prev = dp[j - 1][i - d]; if (prev >= INF) continue;
        let v = prev + (cs[i] - cs[i - d]) + (plosive && d > 25 ? 0.05 * (d - 25) : 0) + (!plosive && d > 150 ? 0.01 * (d - 150) : 0);
        if (v < best) { best = v; arg = d; }
      }
      dp[j][i] = best; bk[j][i] = arg;
    }
  }
  if (dp[m][nf] >= INF) return null;
  const seg = []; let i = nf;
  for (let j = m; j >= 1; j--) { const d = bk[j][i]; seg.unshift({ g: ph[j - 1].g, c: ph[j - 1].c, t0: f.t0 + (iA + (i - d) * step) * f.dt, t1: f.t0 + (iA + i * step) * f.dt }); i -= d; }
  const conf = 1 - dp[m][nf] / nf;
  return { seg, conf };
}

// ---------- Wo in der Aufnahme steckt das Wort? ----------
// Sucht den stärksten zusammenhängenden Sprachabschnitt; kurze Geräusche (Klicks, Klopfen) und alles davor/danach fallen weg.
function findWordRegion(x, sr, S) {
  const hop = Math.round(sr * 0.01), n = Math.floor(x.length / hop); if (n < 30) return null;
  const raw = new Float32Array(n), env = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < hop; k++) { const v = x[i * hop + k]; s += v * v; } raw[i] = toDb(Math.sqrt(s / hop)); }
  for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) { s += raw[k]; c++; } env[i] = s / c; }   // 50 ms geglättet
  const floor = percentile(env, 10), on = floor + S.REGION_START_DB, hold = floor + S.REGION_HOLD_DB, gap = Math.round(S.REGION_GAP_SEC / 0.01), runs = [];
  let a = -1, last = -1, active = false;
  for (let i = 0; i <= n; i++) {
    const v = i < n ? env[i] : -999;
    if (!active && v >= on) { active = true; if (a < 0 || i - last > gap) { if (a >= 0) runs.push([a, last]); a = i; } }
    if (active) { if (v >= hold) last = i; else active = false; }
  }
  if (a >= 0) runs.push([a, last]);
  let best = null, bestScore = 0;
  for (const [s, e] of runs) {
    if ((e - s + 1) * 0.01 < S.REGION_MIN_SEC) continue;            // zu kurz: Klick oder Klopfen
    let sc = 0; for (let i = s; i <= e; i++) if (env[i] >= hold) sc += env[i] - hold;
    if (sc > bestScore) { bestScore = sc; best = [s, e]; }
  }
  if (!best) return null;
  // leise Ränder dazunehmen (weicher Einsatz, leises f/s), höchstens REGION_EDGE_SEC und nicht über Lücken hinweg
  let s0 = best[0], e0 = best[1]; const ext = Math.round(S.REGION_EDGE_SEC / 0.01), soft = floor + S.REGION_EDGE_DB;
  const grow = (i, dir) => { let dips = 0, k = 0, j = i; while (k++ < ext) { const nx = j + dir; if (nx < 0 || nx >= n) break; if (env[nx] >= soft) { dips = 0; j = nx; } else if (++dips > 5) break; else j = nx; } return j - dir * Math.min(dips, 5); };
  s0 = grow(s0, -1); e0 = grow(e0, 1);
  const pad = Math.round(S.REGION_PAD_SEC / 0.01);
  return { start: Math.max(0, (s0 - pad) * hop), end: Math.min(x.length, (e0 + 1 + pad) * hop), runs: runs.length };
}
// ==== CORE END
