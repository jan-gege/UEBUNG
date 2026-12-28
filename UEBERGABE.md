# Dehnübung (Stottertherapie): Übergabe für einen neuen Claude-Chat

> Übergangsweise liegt der Quellcode auch hier unter `quellcode/` (statt `stottertherapie/quellcode/`), bis das private Repo `jan-gege/dehnuebung` erreichbar ist.

Stand: 25.12.2026: Gedehnt und bewertet wird erst ab dem ersten stimmhaften Laut (P in Polizei zählt nicht), Zielkurve in Achterbahn-Form (lange unten, dann steil, oben gerade, Rest normal), neue Ansicht „Achterbahn“. Davor (23.12.2026): neue Oberfläche, 369 Wörter, Auswertung neu geeicht.

## 1. Worum es geht

- Eine einfache Übungsseite fürs Handy zum **Prolongieren (Dehnen)** nach Kasseler Stottertherapie bzw. Fluency Shaping: weicher Stimmeinsatz, erste Silbe gedehnt, gleichmäßig anschwellen, Rest des Wortes normal.
- Alles läuft **nur im Browser**: Web Audio, keine Server-Logik, kein Login, keine Cloud, keine Spracherkennung, keine KI-API.
- **Live-Seite:** https://jan-gege.github.io/UEBUNG/

## 2. Repos und Veröffentlichen

| Repo | Inhalt |
|---|---|
| `jan-gege/dehnuebung` (privat) | Arbeits-Repo: Ordner `stottertherapie/` mit fertiger Seite, Icons, Manifest, `UEBERGABE.md` und `quellcode/` |
| `jan-gege/UEBUNG` (öffentlich, GitHub Pages aus `main`, Root) | nur die fertige Seite: `index.html`, `manifest.webmanifest`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `.nojekyll` |

So wird veröffentlicht (macht Claude selbst, ist freigegeben):

1. In `dehnuebung`: `python3 stottertherapie/quellcode/build/build.py` (schreibt `stottertherapie/index.html`). Nur bei Icon-Änderungen auch `python3 stottertherapie/quellcode/build/mkicons.py`.
2. In `dehnuebung` committen und pushen (Branch `main`).
3. Die Dateien `index.html`, `manifest.webmanifest`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` aus `stottertherapie/` in den Root von `UEBUNG` kopieren, auf `main` committen und pushen. GitHub Pages ist nach ca. 1–2 Minuten aktuell.

In einer neuen Cloud-Session beide Repos mit `add_repo` (access `push`) anhängen und klonen. Sagt `add_repo` „no access“, muss der Repo-Inhaber die Claude-GitHub-App für das Repo freischalten (github.com/apps/claude → Konfigurieren → Repository auswählen).

**Nie veröffentlichen:** die CD-Tonaufnahmen des Logopäden (siehe Abschnitt 9), auch nicht im privaten Repo. Im Code stehen nur daraus abgeleitete Zahlen.

## 4. Dateien

```
stottertherapie/
  index.html                  fertige Seite (eine Datei, ca. 140 KB, ohne externe Abhängigkeiten)
  manifest.webmanifest, apple-touch-icon.png, icon-192.png, icon-512.png   Home-Bildschirm-App (aus mkicons.py)
  UEBERGABE.md                diese Datei
  quellcode/
    build/template2.html      Oberfläche: HTML, CSS, Konstanten, UI-Code; Platzhalter /*CORE*/ und /*REFWORDS*/
    build/refwords.json       Referenzwerte pro CD-Wort (erzeugt von t/genref.js)
    build/build.py            setzt template2.html + core2.js + refwords.json zusammen → ../../index.html
    build/mkicons.py          zeichnet die Icons (Pillow) und schreibt manifest.webmanifest nach ../../
    t/core2.js                Analyse-Kern (zwischen "// ==== CORE START" und "// ==== CORE END")
    t/setdef.js               liest SETTINGS/LIMITS direkt aus template2.html (keine doppelte Pflege mehr)
    t/ref.js                  lädt core2.js in Node (inkl. wordPhones) und die CD-Audios (silben.f32/antwort.f32, NICHT im Repo) + segs.json
    t/segs.json               Zeitabschnitte (Start/Ende in s) der einzelnen Beispiele auf den zwei CD-Tracks
    t/genref.js               misst die CD-Beispiele → ../build/refwords.json
    t/refpass.js              alle 15 CD-Beispiele müssen „gut“ ergeben (Luft-Check wie in der Seite aus dem ersten Laut)
    t/inhaletest.js           Einatmen vs. Luft: künstliche Fälle mit/ohne Pegeleinbruch bzw. Pause
    t/scen.js, t/synth.js     Szenarien bzw. künstliche Stimmen mit eingebauten Fehlern
    t/airtest.js              Luft-vor-dem-Laut-Tests (künstlich)
    t/mkair.js                syn_air.wav, syn_inhale.wav, syn_hard.wav für die Browser-Tests
    t/mkwav.js                künstliche Test-WAVs (syn_good/jump/break)
    t/mktestset.js            baut t/testset/ (29 WAVs aus den CD-Audios, NICHT im Repo)
    t/e2e9.js                 Playwright: mehrere Runden inkl. automatischem Start
    t/e2e10.js                Playwright: Rückmeldung, Messwerte, Screenshot
    t/e2e11.js                Playwright: Luft-Check, Protokoll, Markieren, ZIP-Export
    t/e2e12.js                Playwright: Testmodus (Mikrofon, Upload von t/testset/ + syn_*.wav, Fehlerarten, Vorschlag, CSV)
    t/e2e13.js                Playwright (iPhone 13): Home-Bildschirm-Hinweis, Manifest/Icons, Export-Warnung, „normal“ nur 1 Fehler
    t/e2e14.js                Playwright: Aufräumen alter Versuche, ☆ Speichern/Entfernen, Live-Graph, neue Wortliste ersetzt alte Standardliste (braucht t/oldwords.txt, wird aus git erzeugt, nicht im Repo)
    t/mikrofon.js             alle CD-Beispiele über den Mikrofonweg statt aus der Datei (hat am 23.12.2026 die Fehleichung aufgedeckt)
    t/schnell.js              spielt der echten App viele Aufnahmen im Zeitraffer vor (Fehlstarts, Startverzögerung, Urteile vergleichen; Aufgabenliste als JSON, Beschreibung im Kopf der Datei)
    t/erschwert.py            baut aus Testwörtern schwierige Stimmen (Hall, Hauch, lauter Raum …) samt Aufgabenliste für schnell.js
    t/bahn.js                 Achterbahn während einer Aufnahme messen: Ruckeln, Richtungswechsel, feste Schiene (BREMSE=6 = langsames Handy, BILDER=1 = Bilder)
    t/sammlung/               große Prüfsammlung: resyn.py (baut sie), auswerten.sh/.js (Tabelle je Fehlerart), siehe Abschnitt 14b
    t/.gitignore              *.f32, *.wav, *.png, *.zip, *.csv, testset
```

**Wichtig:** Die Analyse-Funktionen gibt es nur einmal, in `core2.js`. `build.py` kopiert sie in die Seite und entfernt dabei nur die alte Funktion `spectrogram`. SETTINGS und LIMITS stehen nur noch im Template; `setdef.js` liest sie von dort.

## 5. Aufbau von index.html (Reihenfolge im Script)

1. `WORDS_DEFAULT`: 369 Wörter in Gruppen (CD-Silben und CD-Wörter, dann nach Anfangslaut, eigene Gruppe c/x/y, lange Wörter, Einsilber; alle 26 Anfangsbuchstaben); `#` = Überschrift, `|` = Silbengrenze, z. B. `Ber|lin`. Silbentrennung mit pyphen (de_DE) gegengeprüft.
2. `REF_WORDS`: Inhalt von refwords.json, pro CD-Wort `slowDur, voiced, start, end, slope, onset, air, curve`.
3. `LIMITS` (Stufe „streng“, Standard), `LIMITS_NORMAL` (nachsichtiger, überschreibt einzelne Werte), `applyStrictness(mode)`.
4. `SETTINGS`: Messung, Aufnahme, Protokoll.
5. Analyse-Kern aus `core2.js`.
6. Oberfläche: Bildschirme `screenMain`, `screenFb`, `screenSet`, `screenTest`, `screenLog`, umgeschaltet mit `show(name)`. Reihenfolge im UI-Code: Wörter, Aufnahme, Auswertung, Rückmeldung, Zuordnung/Graph, Übungsprotokoll (DB-Helfer, WAV, ZIP), Testmodus, Einstellungen, Start.

### Ablauf für den Nutzer

- **Kopfzeile** (Übungs- und Ergebnisseite): „Silben“, „Luft-Check“ (pro Wort), „Live“, „Achterbahn“ (die beiden letzten schließen sich aus); blau = an. Rechts ★ mit Anzahl (gespeicherte Versuche) und ⚙.
- **Fußleiste `#dock`** (auf beiden Seiten an derselben Stelle): links `#markTher` „☆ Speichern / ★ Gespeichert“ (nur auf der Ergebnisseite sichtbar), Mitte der runde Knopf `#rec`, rechts `#next` „Nächstes Wort“. Darüber `#status` (sagt, was gerade passiert). Unter dem Knopf `#recCap` (sagt, was ein Tipp bewirkt): Sprechen / Nochmal / Moment / Bereit / Fertig. Der Pegel ist ein Ring um den Knopf (`--lvl`).
- Nach einem Versuch starten „Nochmal“ und „Nächstes Wort“ die Aufnahme sofort. „Nächstes Wort“ vor dem ersten Versuch blättert nur; mitten in der Aufnahme bricht es ab und nimmt gleich das neue Wort auf.
- **Ergebnisseite:** Stufe **Gut ✓ / Fast / Nochmal**, ein Satz (was war, was tun, ohne Zahlen), Kriterienzeile `#crit` (bei stimmlosem Anfang zuerst dieser, z. B. „P“; dann Einsatz, Dauer, Anstieg, Stimme, Rest, Luft; ✓ passt, ! fast, ✗ nochmal; Antippen zeigt den Satz dazu), Graph, „▶ Anhören“ mit mitlaufender Linie, eingeklappt „Messwerte“ (du / gut).
- **Blauer Buchstabe im Wort** = ab hier dehnen (`word.voice.hold`), davor normal sprechen. Mit „Silben“ steht darunter der Satz dazu („P“ normal, ab „o“ dehnen, Rest normal).
- `#fbNote`: „Besser als eben: … passt jetzt“ (Vergleich mit dem vorigen Versuch desselben Worts), Hinweis bei Übersteuerung (`CLIP_*`) oder lauter Umgebung (`NOISY_SNR_DB` 28).
- **Strenge „normal“:** nur der wichtigste Fehler (Satz und Markierung im Graph), keine Kriterienzeile.
- **iPhone in Safari (nicht als App):** einmalig ein Hinweis „Zum Home-Bildschirm“ (`#a2hs`, Merker `dehn_a2hs`).

## 6. Aufnahme (startRecording / finishRecording)

- `getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}})`, weil die Automatiken den Lautstärkeverlauf verfälschen. Der Mikro-Stream wird wiederverwendet, solange er „live“ ist.
- Kette: MediaStreamSource → Biquad-Hochpass 60 Hz (`REC_HIGHPASS_HZ`) → Analyser (Pegelanzeige, Sprecherkennung) und ScriptProcessor(4096) für rohes PCM.
- **Kein MediaRecorder**: Opus-Kompression hat die Messwerte verfälscht.
- Die ersten `REC_SKIP_MS` = 450 ms werden verworfen (Tipp-Klick), bei sofortigem Losreden nur `REC_TAP_MS` = 120 ms.
- **Eine Entscheidung für Zug und Aufnahme (seit 28.12.2026): `hearVoice(E, …)`.** Vorher galt für den Zug alles ab 6 dB über dem Raum als Stimme und für die Aufnahme alles ab 10 dB. Folge: Der Zug fuhr bei Geräuschen über den Berg, während die Aufnahme noch wartete, ein Tipp ergab „Abgebrochen.“, und das falsch gemerkte Raumgeräusch (`dehn_floor`) und die aus Geräuschen gelernte Lautstärke (`dehn_top`) hielten den Fehler am Leben. Beide Werte gibt es nicht mehr.
  - `voiceFrame` (core2.js) misst je Bild, wie regelmäßig der Ton schwingt, die Tonhöhe und den Anteil unter 900 Hz. Nach `HEAR_FRAMES` = 2 Bildern Stimmklang (Regelmäßigkeit ≥ `HEAR_R` 0,88, Tonhöhe ruhig, 6 dB über dem Raum) rollt der Zug an, nach `HEAR_SURE` = 5 Bildern gilt es als Stimme und die Aufnahme läuft. Danach reicht `HEAR_KEEP_R` 0,65.
  - **Beide Werte sinken automatisch in lautem Raum** (`need`): Das Geräusch klingt in der Stimme mit, sie kann dann gar nicht sauberer sein.
  - Aussetzen darf nur, wer schon klingt: höchstens so lange, wie die Stimme schon da war, bis `HEAR_HOLD_SEC` = 0,35 s (`E.hold`). Klopfen, Ticken, Tropfen kommen so kaum voran.
  - **Nicht wieder strenger stellen, ohne `t/erschwert.py` zu prüfen.** Am 28.12. war zuerst 0,9/0,75 fest eingestellt und nur mit sauberen Aufnahmen getestet: Auf dem Handy bewegte sich der Zug trotz „Gut“ kaum.
  - Das Raumgeräusch wird bei jeder Aufnahme neu gemessen (leisestes Fünftel der letzten 4 s), nichts wird gemerkt. Stimmklang zählt dabei nicht mit (außer er dauert schon 3 s = Brummen), sonst galt beim sofortigen Losreden die eigene Stimme als Raumgeräusch.
  - Stimme erkannt = im selben Bild fährt der Zug los und die Aufnahme geht auf `speak`. War es weniger als `REC_MIN_VOICE_MS` und dann `REC_FALSE_MS` nichts: Fehlstart, zurück zu `listen`, Zug rollt zurück.
  - Tippen während `listen` startet beim Üben einfach neu. „Abgebrochen.“ gibt es nur noch im Testmodus.
- **Sofort lossprechen ist erlaubt (seit 25.12.2026).** Beim Weiterblättern mitten im Wort (`midWord`/`rec.wait`) wird erst der Rest abgewartet (6 ruhige Bilder). `withQuiet` setzt vor früh begonnene Aufnahmen die leiseste halbe Sekunde, weil die Auswertung ihr Raumgeräusch am Anfang misst (sonst kippte das Urteil auf „Rest fehlt“).
- Zustände in einer requestAnimationFrame-Schleife:
  - `arm` bis `REC_ARM_MS` = 950 ms: misst das Grundrauschen (Median der dB-Werte > −100).
  - `listen`: Beim Üben entscheidet `hearVoice`. Im Testmodus: Stimme, sobald 150 ms lang mehr als `REC_VOICE_DB` = 10 dB über dem Grundrauschen.
  - `speak`: Stopp nach `REC_SILENCE_MS` = 1200 ms Stille (unter Grundrauschen + `REC_SILENCE_DB` = 9 dB), wenn insgesamt mindestens `REC_MIN_VOICE_MS` = 500 ms Stimme da war, sonst zurück zu `listen`. Kurze Geräusche setzen den Stille-Zähler nur teilweise zurück (`silenceMs − 3·dt`). Spätestens nach `REC_MAX_SPEAK_MS` = 8000 ms ist Schluss. Antippen beendet sofort.
- Danach Resampling auf 22050 Hz (`ANALYSIS_SR`) mit OfflineAudioContext, dann `evaluateRecording`, `showResult` und `logPrepare`.
- **Zwei Bedienstellen:** `RU` ist `UI_MAIN` (Knopf `#rec`, `#status`, Pegelring) oder `UI_TEST` (Knopf `#testRec`, `#testStatus`, `#testMeter`). `show()` schaltet um und bricht dabei eine laufende Aufnahme ab. `rec.mode === 'test'` heißt: nur speichern (`testFromRecording`), nicht bewerten. Klick-Logik in `recClick()`.

## 6b. Achterbahn (Chip „Achterbahn“), neu gebaut 25.12.2026

- **Grundsatz (Wunsch des Nutzers):** Die Schiene ist fest und für jedes Wort gleich. Nur der Wagen bewegt sich. **Seit 27.12.2026 schiebt ihn die Stimme (Schub), sie bestimmt nicht mehr seinen Ort.** Die erste Fassung (mitlaufender Ausschnitt, wartender Gipfel, je Wort andere Bahn) ruckelte und wurde ersetzt.
- **Aufbau:** `<div id="ride">` mit fertigen Ebenen: Szene, Fahne, blaue Fahrspur, Kupplung und zwei Wagen (einmal in `buildRide` gezeichnet). `drawRide` ändert pro Bild **nur `style.transform`** (Maße in % der Ebene), es wird nichts neu gemalt. Vorher wurden pro Bild SVG-Attribute geändert, dadurch malte Safari jedes Mal die ganze Fläche neu und es ruckelte. Die Fahrspur ist ein Fenster (`.way`), das mitfährt, während ihr Inhalt gegenläufig stehen bleibt (geht nur, weil die Schiene überall nach rechts läuft). Auch der Leuchtring am Mikrofonknopf (`#ring`) wird nur skaliert. Farben über CSS-Variablen (`--sky1`, `--hill1`, `--wood` …), auch für den Dunkelmodus.
- **`RAIL`:** Bézier-Strecke mit Tabelle nach Weglänge. Marken `start`, `top` (Gipfel), `drop` (Beginn der Abfahrt), `end`.
- **`stepRide(R, dt, amp, speech)`**, Phasen: `start` (steht, auch beim P, bis `hearVoice` Stimme meldet) → `hoch` → `oben` (ab 60 vor dem Gipfel, wird weich langsamer, bleibt nie stehen) → `ab` (Schwerkraft, fährt rechts aus dem Bild).
- **Antrieb (27.12.2026, Wunsch: flüssiger, „künstlich gepusht“, Stimme beeinflusst den Auftrieb):** Tempo = Normaltempo × (`RIDE_PUSH` 0,6 + `RIDE_GAS` 1,0 × Gas; bis 28.12. 0,5 + 1,4 × Gas², da schob eine leise Stimme fast nichts), Gas = Lautstärke hoch `RIDE_POW`, 1 = eigene übliche Lautstärke am Gipfel (`dehn_top2`). Normaltempo = Strecke ÷ eigene übliche Dehnungsdauer (`rideTime`, `dehn_len2`, Mitte der letzten 5, sonst `RIDE_TIME_SEC`). Er bleibt also nie stehen, solange die Stimme klingt. Ab `RIDE_CARRY` = 80 % trägt ihn der Schwung ohne Stimme über den Gipfel, darunter rollt er weich zurück. Stimme spürbarer: `RIDE_GAS` größer oder `RIDE_PUSH` kleiner.
- **Bewegung wie eine echte Bahn (27.12.2026, Wunsch: nichts Abruptes, kein Tempo überspringen):** Zustand = Beschleunigung `a` → Tempo `v` → Ort `s`, alle drei stetig. Anstieg: `a` strebt mit `RIDE_EASE` = 10 kritisch gedämpft zum Wunschtempo (S-Kurve aus dem Stand, rund 0,4 s; kleiner = träger, 5,5 brauchte bei leiser Stimme 0,4 s bis zur klar sichtbaren Bewegung). Gipfel: ab 60 davor langsamer (`RIDE_SPEED_TOP`), er bleibt aber nie stehen. Ab 14 vor `drop` zieht die Schwerkraft (`RIDE_FALL` × Gefälle, wenig Reibung), rechts fährt er aus dem Bild. Zurückrollen: Schwerkraft `RIDE_BACK`, weich gebremst. Hängt das Handy kurz, springt er nicht nach (`rideDt` höchstens 1,25 Bilder).
- **Ein Zug, nie umgesetzt:** `rideNow`/`nextRide` geben Ort und Tempo an die nächste Aufnahme weiter, `rideIdle` rollt ohne Aufnahme zu Ende. Nach einer ganzen Fahrt kommt er von links in den Bahnhof (`RIDE_IN`). Wer währenddessen spricht, fährt einfach weiter.
- **Test `t/sprung.js`:** sprechen → mitten in der Fahrt „Nächstes Wort“ → „Nochmal“; „sichtbare Sprünge“ muss leer sein (Fassung davor: 115 → 0 in einem Bild).
- **Schubstreifen** (`.jet`) hinter dem Zug: Länge = `R.gas`, folgt der Lautstärke in 0,05 s. So sieht man die Stimme sofort, während der Wagen ruhig fährt.
- **Preis:** Die Höhe zeigt nicht mehr die Lautstärke. Auch mit gleichbleibend leiser Stimme kommt er irgendwann oben an, nur später. Die Bewertung ist davon unabhängig.
- **Warum es sich 0,5–1 s verzögert anfühlte (gefunden 25.12.2026):** Der Wagen durfte erst nach der Ruhephase (`REC_ARM_MS` = 0,95 s) fahren. Wer 0,3 s nach dem Antippen sprach, wartete 1,0 s, und das Raumgeräusch wurde mit Stimme gemessen, sodass er teils gar nicht losfuhr. Außerdem war die Höhe linear zur Lautstärke: leise Anfänge bewegten ihn kaum, kleine Schwankungen oben ruckten.
- **Jetzt:** Er hört ab `REC_TAP_MS` zu, `rideHeight` zieht das Raumgeräusch ab, `rideAmp` = letzte 0,04 s, `rideDt` gleicht die gerundete Bildzeit von Safari aus.
- **Gemessen mit `t/schnell.js`** (spielt der echten App viele Aufnahmen im Zeitraffer vor). 128 Alltagsgeräusche ohne Sprache aus ESC-50 (https://github.com/karolpiczak/ESC-50), je −50 und −38 dBFS, Fassung 27.12. → erste vom 28.12. → jetzt: Zug bewegt sich 123 → 24 → 48 von 256, über den Gipfel 31 → 1 → 9. Es löst aus, was wie eine Stimme schwingt: Sirene, Hupe, Katze, Schnarchen, Türknarren, einzelne Klopf- und Wassergeräusche.
- **Schwierige Stimmen (`t/erschwert.py`):** Hall, Hauch, lauter Raum, sofort losgesprochen, leiser als die gemerkte Lautstärke. Erste Fassung vom 28.12. → jetzt: Zug über den Gipfel bei „viel leiser als sonst“ 1 → 14 von 14, „lauter Raum“ 0 → 13 von 14. Sichtbarer Start im Mittel 0,2–0,3 s nach dem Stimmbeginn (davon rund 0,1 s nachgebildeter Mikrofonweg). Nicht enthalten: Bildschirm, Bluetooth. Lautes Reden anderer im Raum bewegt den Zug weiterhin.
- Die Audiodateien liegen nicht im Repo. `echt.js`, `tempo.js` und `fahrt.js` sind entfernt (passten nicht mehr zum Code, `schnell.js` ersetzt sie).
- **Fehlstarts:** `t/stumm.js` mit Klopfen, Atmen, Rauschen: keiner.
- **Malaufwand** (Chromium, gleicher Abschnitt): 237 → 3 Malvorgänge in 79 Bildern. In WebKitGTK 2.52 (ohne Grafikchip) 37 → 48 Bilder/s, Aussehen gleich. **Nicht auf einem echten iPhone geprüft.** Im Stromsparmodus begrenzt iOS Animationen auf 30 Bilder/s (https://bugs.webkit.org/show_bug.cgi?id=168837), das lässt sich in der Seite nicht ändern.
- **Übliche Lautstärke:** `dehn_top2` (neuer Name, damit aus Geräuschen gelernte Werte verfallen) = Lautstärke am Ende der Dehnung in den letzten 5 Versuchen (`rideLearn`, nur gültige Versuche mit mindestens 0,7 s Stimme), davor geschätzt (`RIDE_TOP_DB`).

## 7. Auswertung

### evaluateRecording(raw, word)

1. `normalizePeak`: auf den 99,5-%-Spitzenwert der 10-ms-RMS normieren (Ziel 0,3).
2. `ref` = die ersten `NOISE_REF_SEC` = 0,5 s als Bezug für das Grundrauschen.
3. `findWordRegion`: findet das Wort in der Aufnahme. 10-ms-Hüllkurve, 50 ms geglättet, Boden = 10-%-Perzentil. Hysterese: Start bei Boden + 14 dB, halten bei + 8 dB. Ränder werden bis + 5 dB erweitert (höchstens 1,5 s), Lücken bis 0,4 s überbrückt, Mindestlänge 0,2 s, 0,3 s Rand. Alles außerhalb wird weggeschnitten (Klopfen, Räuspern, Geräusche).
4. `analyzeTake(Ausschnitt, 22050, SETTINGS, ref, Silbenzahl, stimmloser Anfang)`, dann `judge(t, {...word, airCheck: airOn(word)}, LIMITS)`.
5. Rückgabe `{t, j, audio}`; `audio` ist der rohe (nicht normierte) Wortausschnitt fürs Protokoll.

### analyzeTake (core2.js)

- **Gleicher Filter überall (23.12.2026):** `highpass()` rechnet den 60-Hz-Hochpass der Mikrofonkette nach und läuft auch über hochgeladene Dateien und die CD-Vorlagen. Vorher waren die Vorlagen ungefiltert (tiefes Rumpeln auf der CD), dadurch wichen Einsatz-Tempo und Aussetzer vom Mikrofonweg ab.

- **Welche Stelle gedehnt wird (28.12.2026, Wunsch des Nutzers):** der erste Vokal, und wenn direkt davor stimmhafte haltbare Laute stehen (m, n, l, r, w, j, stimmhaftes s), diese mit: [Ma]rathon, Sch·[ne]cke, F·[rau], P·[o]lizei, B·[er]lin. `wordVoice(text)` liefert `pre` (davor, normal), `hold` (gedehnte Stelle, im Wort blau und unter der Achterbahn), `cons`/`vow` (ihre Teile), `nC`, `glide` (ei, au, er: Vokal wandert), `nRest` (Laute danach), `voiceless`, `stop`. b/d/g sind stimmhaft, aber Verschlusslaute und nicht haltbar, sie bleiben in `pre`. **H ist im Deutschen stimmlos** ([h]) und bleibt auch in `pre`: H·[au]stür. Alle 369 Wörter durchgesehen.
- **Was wirklich gedehnt war (`heldParts`, `heldWhat`, 28.12.2026):** `heldParts` zerlegt das Wort ab der Stimme in gleichbleibende Klänge. Verglichen wird die über benachbarte Bänder verschmierte Klangfarbe 0,02–0,09 s vor und nach jeder Stelle (`PART_CHANGE_DB`); fast gleiche Nachbarn werden wieder zusammengelegt (`PART_SAME_DB`), damit Zittern der Tonhöhe kein neuer Laut ist. `heldWhat` vergleicht das mit dem Wort: `hold` (Dauer der richtigen Stelle), `late` (vorher schon normal laut gesprochen = falsche Stelle), `next` (längster stimmhafter Laut danach), `rest`, `consOnly` (nur der Mitlaut gehalten: gleich danach wird es viel heller und lauter). Ausatmen nach dem Wort zählt nicht zum Rest.
- **Nicht prüfbar:** ob ein sehr kurzer oder leiser Mitlaut vor dem Vokal lange genug war. Wer nur den Vokal dehnt („Maaa“ mit kurzem M), bekommt deshalb weiter „Gut“.
- **Stimmbeginn bei stimmlosem Anfang (`findVoiceStart`):** Tiefpass 900 Hz, 44-ms-Fenster, periodisch (r ≥ 0,65) und tiefer Anteil höchstens 8 dB unter dem Gesamtpegel, 40 ms am Stück. Grund: Der alte Test hielt ein langes „Sch“ oder „Z“ in 21–31 % der Fälle für Stimme (jetzt 11–12 %). Wörter mit stimmhaftem Anfang nutzen weiter den alten Test.
- Bei stimmlosem Anfang ist `airDur` die Dauer dieses Anfangs (Stille bis `LEAD_GAP_SEC` gehört dazu), Einatmen wird dann nicht gesucht, und beim Einsatz zählt alles vor der Stimme als still.
- **Form (`profile.half`):** Höhe nach der halben Dehnung im Verhältnis zur Spitze. CD-Kurven im Mittel 0,34 (größter Wert 0,67, Bla), gleichmäßige Steigung ca. 0,6, zu früh oben über 0,8.

- **Rahmen:** 512 Samples, Hop 5 ms, Hann-Fenster, eigene FFT. 16 logarithmische Bänder von 100 bis 8000 Hz. `env` = Rahmen-RMS in dB.
- **Grundrauschen:** Median der Ref-Rahmen, sofern plausibel (≤ 20-%-Perzentil + 3 dB), sonst 5-%-Perzentil. Dazu ein Rausch-Spektrum pro Band. Ist der Abstand Spitze − Rauschen unter `MIN_SNR_DB` = 12, ist die Aufnahme ungültig („quiet“).
- **Stimme von/bis (iOn/iOff):** erster bzw. letzter Rahmen mit 50 ms am Stück über min(Rauschen + 8 dB, Spitze − 6 dB).
- **Pausen im Wort:** ≥ 0,2 s unter Rauschen + 3 dB.
- **Dehnung über gleichbleibenden Klang, nicht über Lautstärke:**
  - Je Band die Rauschleistung abziehen und in dB umrechnen, dann pro Rahmen den Mittelwert über die Bänder abziehen. So zählt nur die Klangfarbe; ein absichtlich ansteigender weicher Einsatz gilt nicht als Klangänderung.
  - Spektraler Fluss = RMS-Änderung über ±40 ms in dB/s, danach gleitender Median über 0,4 s.
  - „Langsam“ heißt Fluss < `SLOW_FLUX_MAX` = 55. Läufe ≥ 0,4 s, Lücken bis 0,25 s überbrückt (z. B. Verschlusslaute).
  - Ende der Dehnung `iSlowEnd` = Ende des letzten Laufs ≥ 0,6 s, sonst Ende des längsten Laufs.
  - `slowDur = t(iSlowEnd) − tStart`; `tStart` = Beginn der Stimme (`tVoice`), nicht mehr der erste Laut, `restDur = t(iOff) − t(iSlowEnd)`, `restFlux` = Median-Fluss im Rest.
- **Anstiegszeit (`rise`):** 10 → 90 % der Amplitude, bezogen auf den Pegel im Einsatzfenster. Dazu `overshoot` (Anfangsspitze).
- **Stimmhaftigkeit (`voicedFlags`):** normierte Autokorrelation im Bereich 70–400 Hz, r ≥ 0,55, nur bei Pegel ≥ Rauschen + 8 dB. Optionale Parameter `minAbove, i0, i1` werden für den Luft-Check genutzt.
- **`profile`:** nur über die stimmhaften Rahmen der gedehnten Stelle (Kern, höchstens 15 dB unter der Spitze):
  - `startRel` / `endRel`: Anfang bzw. Ende gegenüber der Mitte in dB.
  - `slope`: Lautstärkeanstieg in dB/s (lineare Regression).
  - `pitch`: YIN (Schwelle 0,15) alle 10 ms. Daraus `jumps` (Sprünge > 3 Halbtöne, dauerhaft; die ersten 0,2 s und die letzten 0,2 s werden ausgelassen), `wobble` (Wackeln), `drift` (Absinken zum Ende).
  - `breakMax`: Stimmabbruch = stimmlos, obwohl Schall da ist.
  - `rough`: Ruckeln = Abweichung vom gleitenden Median über 0,3 s.
- **Luft vor dem Laut (`airDur`, `tAir`, `tVoice`), neu:**
  1. Sichere Stimme suchen: ab iOn − 0,8 s der erste Rahmen, der 30 ms am Stück stimmhaft und ≥ Rauschen + 8 dB ist.
  2. Von dort zurückgehen, solange eine zweite Stimmhaftigkeits-Prüfung schon ab Rauschen + `AIR_NOISE_DB` = 5 dB Tonhöhe findet (Lücken bis 2 Rahmen). Ergebnis ist `tVoice`, der leise Beginn der Stimme; so zählt ein sehr weicher, leiser Einsatz nicht als Luft.
  3. Von `tVoice` weiter zurückgehen, solange der Pegel (25 ms geglättet) ≥ Rauschen + 5 dB ist (Einbrüche bis 3 Rahmen). Ergebnis ist `tAir`.
  4. **Einatmen statt Luft (neu):** Liegt im Rauschen in den letzten `INHALE_DIP_WINDOW_SEC` = 0,3 s vor der Stimme ein Pegeleinbruch von mindestens `INHALE_DIP_DB` = 6 dB gegenüber dem Median davor (über 3 Rahmen geglättet), ist das Rauschen davor Einatmen: `inhaleDur`, `tInhale`. Die Luft zählt dann erst ab dem Einbruch. Physikalische Idee: Beim Wechsel von Ein- zu Ausatmen stoppt der Luftstrom kurz.
  5. **Einatmen mit Pause:** Endet ein Rauschen ohne Tonhöhe (stimmhaft < 30 %), mindestens `INHALE_MIN_SEC` = 0,15 s lang, höchstens `INHALE_GAP_MAX_SEC` = 0,5 s vor Luft/Stimme, gilt es ebenfalls als Einatmen.
  6. `airDur = tVoice − tAir`.
- **Einsatz (`onset.rate`, `onset.at`):** steilster Pegelanstieg über `ONSET_SPAN_SEC` 0,1 s rund um den Stimmbeginn in dB/s; gezählt werden nur die oberen `ONSET_RANGE_DB` 20 dB. CD gedehnt 86–209, Milch 237.
- **Lauter werden (`slopeLate`):** wie `slope`, aber erst ab `SLOPE_SKIP_SEC` 0,35 s nach Beginn, damit der weiche Einsatz selbst nicht schon als „wird lauter“ zählt.
- **Rest des Wortes (`tailLen`, `tailFlux`):** Länge und Stärke des schnellen Klangwechsels (25-ms-Median ≥ `TAIL_EDGE_FLUX` 115 dB/s) in den letzten 0,8 s. Bei mehrsilbigen Wörtern rückt `iSlowEnd` bis dorthin vor, wenn der Rest früher beginnt, als der 0,4-s-Median zeigt.
- **Stimmaussetzer (`breakMax`):** Stimmhaftigkeit unter 80 % des üblichen Werts der Aufnahme (`BREAK_R_FRACTION`), Inseln unter 60 ms zählen nicht als Stimme. Geprüft erst ab `BREAK_SKIP_SEC` 0,5 s (davor liegt das natürlich stimmlose „r“ in Fra/Pro/Dra).
- **Tonhöhe:** Messfehler um genau eine Oktave werden zurückgerechnet, sonst galten sie als Tonsprung.
- **Schleifpunkt (`tGrip`, `gripLead`, `gripDb`), seit 29.11.2026:** der Moment, in dem die Stimme „greift“, wie der Schleifpunkt der Kupplung. Aus der Therapie: erst ganz langsam und leise den Laut ansetzen, dann greift die Stimme; das ist wichtig.
  - `tGrip`: erster Rahmen ab `tAir`/`tVoice`, an dem der Pegel 30 ms lang höchstens `GRIP_BELOW_DB` = 10 dB unter dem Pegel der Dehnung liegt (Median von 30–80 % der Strecke Stimme bis Dehnungsende). Gesucht wird höchstens `GRIP_WINDOW_SEC` = 1,5 s nach Stimmeinsatz.
  - `gripLead = tGrip − tVoice`: wie lange vorher leise angesetzt wurde; Luft davor zählt nicht.
  - `gripDb`: Anstieg am Schleifpunkt in dB je `GRIP_SPAN_SEC` = 50 ms.
  - **Nur Anzeige, keine Bewertung**, bis echte Logopäden-Aufnahmen da sind.
  - CD: meist 0,00–0,03 s (Stimme setzt gleich tragend ein), Bla und Berlin 0,23–0,24 s.
  - Künstlich: „leise 0,6 s, dann sanft“ → 0,66 s, +4,9 dB; „leise 0,3 s, dann abrupt“ → 0,30 s, +23 dB.
- **Rückgabe:** zusätzlich `airDur, tVoice, tAir, inhaleDur, tInhale`, `feat` (für die Laut-Zuordnung), `A`/`Amax`/`t0`/`dt`/`n` (Kurve), `tOn`/`tOff`/`tSlowEnd`, `breaks`.

### judge(t, word, L): Regeln

`word = {parts, text, syl, ref, airCheck}`. Zielbereich der Dehnung: ohne CD-Vorbild `SLOW_MIN..SLOW_MAX` = 1,0–4,5 s. Mit Vorbild `ref.slowDur·0,7 .. ·1,6`, begrenzt auf 0,8–4,5 s; wegen `WORD_ONLY_WIDEN` wird der Bereich dabei nur größer, nie enger.

| key | Bedingung | Schwere |
|---|---|---|
| `lead` | stimmloser Anfang länger als `LEAD_MAX_SEC` 0,4 s (in „normal“ 0,6). Text je nach `stop`: „zu lange Luft“ (P, T, K) oder „war gedehnt“ (Sch, F, Z) | minor |
| `whole` | mehrsilbig und (ein späterer Laut ≥ `NEXT_WHOLE_SEC` 0,6 s oder slowDur > hi oder slowDur > `WHOLE_WORD_SEC` 3,0 bei fehlendem Rest) | major |
| `place` | falsche Stelle: vor der ersten Dehnung schon ≥ `LATE_SEC` 0,28 s normal laut gesprochen | major |
| `vowel` | `consOnly`: nur der stimmhafte Mitlaut gehalten, der Vokal nicht | minor |
| `fast` | min(slowDur, hold) < lo·`TOO_FAST_FRACTION` 0,6 (vor 03.12.2026: 0,5) | major |
| `short` | slowDur < min(`SHORT_MIN_SEC` 0,8; lo), nur wenn `SHORT_HINT` (seit 03.12.2026 wieder an, aber mit 0,8 s statt 1,0 s). Verlauf: 29.11. aus, weil gut prolongierte Versuche zu oft „zu kurz“ bekamen; 03.12. wieder an, weil mittelmäßige Versuche „sehr gut“ bekamen. Text „Etwas kurz gedehnt (x s). Für „Gut“ mindestens 0,8 s.“ | minor |
| `long` | slowDur > hi | minor |
| `rest` | mehrsilbig: (tailLen < `REST_TAIL_MIN_SEC` 0,05 s und restDur < `REST_MIN_SEC` 0,2 s und tailFlux < `REST_TAIL_FLUX` 125) oder (restFlux < 45 bei restDur > 0,3 s). Bis 23.12.2026 galt 0,25 s je Silbe; das meldete bei zügig gesprochenem Rest in über der Hälfte der Fälle falsch „Rest fehlt“. | major |
| `restslow` | späterer Laut ≥ `NEXT_LONG_SEC` 0,38 s, oder Rest > `REST_SLOW_BASE` 0,45 s + 0,08 s je Laut (CD-Wörter: eigene Vorlage), oder Rest pro Silbe > 0,9 s, oder Rest > 0,8 s + 0,22 s je weiterer Silbe bei restFlux < 90 | minor |
| `break` | Pause ≥ `BREAK_FAIL_SEC` 0,5 s | major |
| `hard` | startRel > `START_HARD_DB` 3,5; oder schlagartig (Einsatz > `ONSET_RATE` 150 dB/s bzw. 110 % der eigenen Vorlage) und startRel > `ONSET_HARD_DB` 1,0. Bei b/d/g + Vokal am Anfang (`stopStart`, z. B. Ber-) zählt nur die erste Bedingung (p/t/k seit 25.12.2026 nicht mehr ausgenommen, weil dort ab der Stimme gemessen wird). | major |
| `onset` | schlagartig und startRel > `ONSET_FULL_DB` −0,3 (in „normal“ aus) | minor |
| `fade` | slopeLate < −2, oder endRel < −3 und slope < −2 | minor |
| `flat` | slopeLate < `SLOPE_MIN` 1,5 dB/s (bis 27.12.: 1,8, am 28.12. kurz 1,2; CD min 3,2; in „normal“ aus) | minor |
| `early` | half > `HALF_MAX` 0,8 = zu früh oben (bis 27.12.: 0,7, am 28.12. kurz 0,86; in „normal“ aus). War der Anfang nicht mindestens 2,2 dB leiser als die Mitte (`SOFT_START_DB`), gilt weiter 0,7 (`HALF_MAX_LOUD`). Ab `HALF_TIP` 0,55 „Gut“ mit Tipp | minor |
| `pitch` | Sprünge > 0 oder Wackeln > 0,16 Halbtöne (vorher 0,18; CD max 0,14) | minor |
| `air` | Tonhöhe sackt ab, drift < −4,5 Halbtöne (vorher −5,5; CD min −3,7) („Luft wird knapp“) | minor |
| `voicebreak` | breakMax > 0,2 s | major |
| `rough` | rough > 0,65 dB (vorher 0,8; CD max 0,52) | minor |
| `inhale` (neu) | nur wenn `word.airCheck` und `INHALE_HINT` (in „normal“ aus): inhaleDur ≥ `INHALE_HINT_MIN_SEC` 0,2 s. Text: „Einatmen hörbar (x s). Ruhig und leise einatmen, dann weich einsetzen.“ Nur bei Wörtern mit Luft-Check, weil sonst das Rauschen eines stimmlosen Anfangs (t, s, sch) als Einatmen zählt (Tra/Troll). | minor |
| `airstart` | nur wenn `word.airCheck`: airDur > max(`AIR_MIN_SEC` 0,25; Vorlage + `AIR_EXTRA_SEC` 0,15). Vorlage = `ref.air`, sonst `AIR_REF_DEFAULT_SEC` 0,05. Text: „Luft vor dem Laut, Stimme früher einsetzen (x s Luft vor der Stimme, Vorlage y s).“ | minor |

- **Stufe:** keine Fehler = `gut`; mindestens ein major = `nochmal`; sonst `fast`. Fehler werden nach Schwere sortiert.
- **Strenger seit 03.12.2026** (nur Stufe „streng“): TOO_FAST_FRACTION, SHORT, SLOPE_MIN, SLOPE_RISING 3,0, PITCH_WOBBLE_MAX, PITCH_DRIFT_MIN_ST, ROUGH_MAX, jeweils mit Abstand zu den CD-Werten (refpass weiter 15/15). START_HARD_DB bleibt 3,5, weil „Milch“ auf der CD +3,1 hat. Ob das gegen echte mittelmäßige Versuche reicht, ist nicht mit echten Aufnahmen geprüft.
- **Anstieg milder seit 28.12.2026** (Rückmeldung: gut klingende Versuche bekamen „Fast“): Dieselben 160 Testtöne ergaben am 23.12. und 27.12. gleiche Messwerte, die Messung hatte sich also nicht verschoben. Die Grenze war zu eng: gleichmäßig 4–6 dB lauter fiel durch. Jetzt „Gut“ mit Tipp. Harte Einsätze bleiben durch `HALF_MAX_LOUD` so streng wie vorher (22 Testaufnahmen, gleiche Urteile). `SOFT_START_DB` ist nur an künstlich gedehnten Wörtern geeicht.
- **„Normal“** ändert unter anderem: SLOW_MIN 0,8, SLOW_MAX 5,0, TOO_FAST_FRACTION 0,5, SHORT_HINT false, START_HARD_DB 7, SLOPE_MIN null, SLOPE_RISING 1,5, Tonhöhe lockerer, AIR_MIN_SEC 0,35, AIR_EXTRA_SEC 0,25, INHALE_HINT false.
- Die Kommentare im Template nennen zu jedem Grenzwert die CD-Messwerte in eckigen Klammern.

## 8. Rückmeldung (showResult)

- **Satz** = Text des wichtigsten Fehlers. `TITLES[key]` nur noch für Liste, CSV und Testmodus. `CRITERIA` ordnet die Fehler den Feldern der Kriterienzeile zu.
- **Laut-/Silbenzeile (`buildChunks`):**
  - `wordPhones(text)` ist eine grobe regelbasierte deutsche Graphem→Laut-Umsetzung mit Klassen: V Vokal, N m/n/ng, L l, R r, Z stimmhafter Reibelaut (w, j, s vor Vokal), F stimmlos (f, s, sch, ch), H h, P p/t/k, B b/d/g.
  - `alignWord` ordnet die Laute per DP den Merkmalen der Aufnahme zu.
  - Verlässlich sind nur Rauschlaute, Verschlusslaute und die Grenze gedehnte Silbe / Rest. Vokale, l, r, m, n werden zu Blöcken zusammengefasst (z. B. „ra“). Bei geringer Sicherheit (conf < 0,6) gibt es nur Silbenblöcke.
- **`issueWhere`** bestimmt die markierten Blöcke und die Zeit für die orange Strichlinie. `airstart` = „vor ‚Mu‘“ bei `tAir`.
- Der Rest des Wortes ist nur noch **ein** Kästchen (die Aufteilung auf Silben war geschätzt); passt das Wort nicht hinein, steht dort „Rest“.
- **`drawPlot`** (Canvas, gibt die Umrechnung Zeit → x für die mitlaufende Linie zurück):
  - Blau: eigene Lautstärkekurve.
  - Grün gefüllt: Zielkurve aus `targetCurve`, erst ab der Stimme. Form `trackH(u)` = 0,15 + 0,2·u + 0,65·u⁵ (Mittel der 16 CD-Kurven: nach 50 % der Zeit ca. 34 % Höhe, nach 80 % ca. 49 %), danach oben gerade und leicht runter für den Rest des Worts. Alle Zahlen als `TRACK_*` in SETTINGS.
  - Senkrechte Linien „Start“ und „Ende Dehnung“ (Ende nur bei slowDur ≥ 0,3 s); die Achse beginnt bei 0 s am Anfang des Ausschnitts.
  - Violetter Punkt mit gestrichelter Linie „Schleifpunkt“ bei `tGrip` (auch in der Legende); Zeit dazu unter „Messwerte“.
  - Bei `airstart`-Fehler ein orange gefülltes Feld „Luft“ von `tAir` bis `tVoice`, bei `inhale` ein graues Feld „Einatmen“.
  - Darunter die Laut-/Silbenzeile, Fehlerblöcke orange.

## 9. CD-Referenz (Logopäden-Aufnahmen)

- Zwei MP3-Tracks einer Übungs-CD: Track „Silben mit zwei Mitlauten“ und Track „Antwort mit einem Wort“.
- Umgewandelt mit `ffmpeg -i X.mp3 -ac 1 -ar 22050 -f f32le silben.f32` bzw. `antwort.f32`. **Nicht im Repo** (Urheberrecht). Für refpass, genref und mktestset müssen sie neu bereitgestellt werden.
- `segs.json` = automatisch gefundene Abschnitte. Genutzte Indizes: silben 5 Fra, 7 Pro, 9 Krie, 11 Bla, 13 Glei, 16 Tra, 18 Frei, 20 Bru, 22 Dra, 24 Flo, 26 Schlie, 28 Gra, 30 Troll; antwort 3 Berlin, 6 Milch; „zwei“ = antwort 29,66–33,30 s. Ungerade Indizes ab 15 auf „silben“ sind normal schnell gesprochen (Negativbeispiele).
- **Seit 25.12.2026 fehlen die Aufnahmen in der Arbeitsumgebung.** refpass, genref, mktestset und mikrofon.js konnten mit der neuen Auswertung noch nicht laufen. In refwords.json wurde bei krie und flo die `slowDur` von Hand um den stimmlosen Anfang gekürzt (1,55 bzw. 1,67 s); nach dem erneuten Bereitstellen `genref.js` und `refpass.js` laufen lassen.
- Gemessen (mit 60-Hz-Filter): Dehnung 1,7–3,0 s, normale Silben 0,53–0,82 s, Einsatz 86–237 dB/s.

## 10. Luft-Check pro Wort

- Standard aus dem ersten Laut: an, wenn `wordPhones(text)[0].c` in `SETTINGS.AIR_START_CLASSES` = `'VNLRZ'` liegt (Vokal, m/n, l, r, w/j/stimmhaftes s).
- b/d/g sind standardmäßig aus, weil der Verschluss sonst als Luft gemessen würde. 
- Eigene Wahl in `localStorage['dehn_air']` = `{"Wort": true|false}`. Entspricht die Wahl dem Standard, wird der Eintrag gelöscht.
- Bei stimmlosem Anfang gibt es keinen Luft-Check, dort prüft `lead` die Dauer des Anfangs.
- Chip „Luft-Check“ blau = an. „Luft vor der Stimme“ steht nur dann unter „Messwerte“.

## 11. Übungsprotokoll

- **Speicherung:** IndexedDB, Datenbank `dehnuebung` (Version 2), Store `tries` (keyPath `id`, autoIncrement, Index `ts`) und Store `tests` (Testmodus). Helfer `tx(mode, fn, store = 'tries')`.
- **Ein Datensatz:**
  ```js
  { ts, word: 'Ber|lin', level: 'gut'|'fast'|'nochmal', hint: 'Titel', text: 'alle Fehlertexte mit |',
    values: { start, slow, rise, air, inhale, onset, gripLead, gripDb, startRel, endRel, slope } | null, airCheck, strict: 'streng'|'normal',
    forTherapist: true, exportedAt?: Zeitstempel, wav: ArrayBuffer }
  ```
- **Audio:** `wav` ist eine WAV-Datei mit 16 Bit, mono, 22050 Hz, Wortausschnitt mit Spitze auf 0,9 normiert (`wavBytes`). Bewusst ein ArrayBuffer statt Blob, weil das in Safari zuverlässiger ist.
- **Wann gespeichert wird (seit 03.12.2026):** nur, wenn man auf der Rückmeldeseite „☆ Speichern“ tippt. `finishRecording` ruft `logPrepare` auf, das den Versuch nur in `pendingRec` (Speicher) hält, samt rohem Audio; die WAV wird erst beim Speichern erzeugt. Nochmal tippen („★ Gespeichert“) löscht ihn wieder. Testmodus-Dateien landen im eigenen Store `tests`.
- **Aufräumen und Speicherschutz:** Nach dem Speichern `navigator.storage.persist()`. Beim Start löscht `logCleanup()` alle Einträge mit `forTherapist: false` (Überbleibsel älterer Versionen, die jeden Versuch automatisch abgelegt haben). `LOG_KEEP_UNMARKED` gibt es nicht mehr.
- **Ergebnisseite:** Knopf `#markTher` in der Fußleiste (`curLogId` = id nach dem Speichern, sonst null); die Zahl neben ★ zählt mit.
- **Bildschirm `screenLog`** (★ in der Kopfzeile):
  - Info-Zeile (Anzahl gespeicherter Versuche).
  - Liste der neuesten 300 mit ▶ (Audio-Element mit Blob-URL) und ✕ (mit Rückfrage).
- **ZIP-Export:** eigener ZIP-Schreiber `makeZip` ohne Kompression (STORE) mit CRC32, UTF-8-Flag (0x0800) und DOS-Zeitstempeln. Inhalt:
  - `aufnahmen/NNN_JJJJ-MM-TT_hh-mm-ss_Wort.wav` (Umlaute → ae/oe/ue/ss)
  - `versuche.csv`: UTF-8 mit BOM, `;` als Trenner, Dezimalkomma, CRLF. Spalten: Nr; Datei; Datum; Uhrzeit; Wort; Ergebnis; Hinweis; Alle Hinweise; Start (s); Dehnung erster Laut (s); Anstiegszeit (ms); Luft vor der Stimme (s); Luft-Check; Einatmen (s); Schleifpunkt nach (s); Anstieg am Schleifpunkt (dB/50 ms); Lautstärke Anfang ggü. Mitte (dB); Lautstärke Ende ggü. Mitte (dB); Lautstärke-Anstieg (dB/s); Einsatz (dB/s); Strenge
- **Herunterladen und Teilen:** Nach „Alle als ZIP exportieren“ erscheinen ein echter Link „ZIP speichern“ (`<a download>`, damit iOS den Tipp als Nutzeraktion zählt) und, falls `navigator.canShare({files})`, ein Knopf „Teilen …“ (`navigator.share`). Dateiname: `Dehnuebung_Logopaede_JJJJ-MM-TT.zip`.
- **Export merken:** Tipp auf „ZIP speichern“ oder erfolgreiches Teilen setzt `exportedAt` bei allen exportierten Versuchen (`markExported`).
- **Warnung im Protokoll (`#logWarn`):** gespeicherte Versuche ohne `exportedAt`, älter als `LOG_EXPORT_WARN_DAYS` = 5 Tage.

## 12. Testmodus (⚙ → Testmodus), für echte Logopäden-Aufnahmen

- **Aufnahmen:** per Mikrofon (Wort ins Feld `#testWord`, dann „● Aufnehmen“; gleiche Selbst-Stopp-Logik wie beim Üben) oder als Dateien hochladen (`decodeToMono`). Beides wird als WAV (22050 Hz) im IndexedDB-Store `tests` gespeichert: `{id, ts, name, word, label, wav}`. Bleibt nach dem Neuladen erhalten. ▶ abspielen, ✕ löschen, „Alle löschen“.
- **Wort aus dem Dateinamen** (`guessWord`): ab dem ersten großgeschriebenen Teil, `_` als Silbengrenze, z. B. `fehler_ganzeswort_Ber_lin.wav` → `Ber|lin`. Änderbar.
- **Fehlerart pro Aufnahme** (`TEST_TYPES`) und was als „erkannt“ zählt:

| Fehlerart | erkannt, wenn |
|---|---|
| korrekt | Stufe „gut“ |
| Luft vor dem Laut | Meldung `airstart` |
| harter Einsatz | `hard` oder `onset` |
| zu kurz | `fast` oder `short` |
| ganzes Wort gedehnt | `whole` oder `rest` |
| Einatmen hörbar | `inhale` |
| sonstiges | irgendein Fehler (nicht „gut“) |

- **„Auswerten“:** Jede Aufnahme läuft durch `evaluateRecording` (mit aktueller Strenge und Luft-Check-Einstellung des Wortes). Pro Aufnahme steht „✓ erkannt / ✗ nicht erkannt · Seite meldet: …“.
  - Zusammenfassung: korrekte als „Gut“, Fehler genau erkannt, Fehler zumindest „nicht gut“.
  - Tabelle pro Fehlerart: erkannt x von n und was stattdessen gemeldet wurde (mit Anzahl).
- **Grenzwert-Vorschlag (nur Anzeige, `suggestLimits`):** Für jeden Wert einzeln (die anderen bleiben gleich) wird ein Raster durchprobiert, jeweils mit `judge(t, word, LIMITS-Kopie)` auf den gespeicherten Messungen:
  - Dehnungsbereich: SLOW_MIN 0,5–1,6 s (Schritt 0,1) × SLOW_MAX 2,0–6,0 s (Schritt 0,25)
  - START_HARD_DB: 1–12 dB (Schritt 0,5)
  - ONSET_FULL_DB: −6 bis 1 dB (Schritt 0,5)
  - AIR_MIN_SEC: 0,1–0,8 s (Schritt 0,05)

  Bewertet wird zuerst nach „alle korrekten gut“, dann „möglichst viele fehlerhafte nicht gut“, dann „genaue Fehlerart“; bei Gleichstand gewinnt der Wert, der am nächsten am jetzigen liegt. Erst ab mindestens einer korrekten und einer fehlerhaften Aufnahme. Wird nie automatisch übernommen. Bei wenigen Aufnahmen kann der Vorschlag überangepasst sein.
- **CSV-Export** (`#testCsv` → Link „CSV speichern“): UTF-8 mit BOM, `;` als Trenner, Dezimalkomma. Spalten: Nr; Name; Datum; Wort; Fehlerart (Soll); Seite: Ergebnis; Erkannt; Gemeldete Fehler; Start; Dehnung; Anstieg (ms); Luft; Einatmen; Luft-Check; Schleifpunkt nach; Anstieg am Schleifpunkt; Lautstärke Anfang; Lautstärke-Anstieg; Einsatz; Strenge. Darunter die Vorschlagstabelle.

## 12b. Home-Bildschirm-App (iPhone-Datenverlust)

- Im `<head>`: `apple-mobile-web-app-capable`, `mobile-web-app-capable`, `apple-mobile-web-app-title`, `apple-mobile-web-app-status-bar-style`, `<link rel="manifest">`, `apple-touch-icon` (180 px), Icon 192 px.
- `manifest.webmanifest`: `display: standalone`, `start_url ./`, Icons 192/512.
- Hinweis `#a2hs` einmalig, nur auf iPhone/iPad, wenn weder `navigator.standalone` noch `display-mode: standalone`.
- **Hintergrund (wahrscheinlich, nicht selbst nachgeprüft):** Safari löscht Daten von Webseiten nach 7 Tagen ohne Nutzung. Home-Bildschirm-Apps sind ausgenommen, haben aber einen eigenen Speicher, getrennt von Safari. Darum vor dem Umstieg in Safari markierte Versuche exportieren.

## 13. localStorage-Schlüssel

`dehn_words` (eigene Wortliste; wird nur noch gespeichert, wenn sie vom Standard abweicht, und beim Start verworfen, wenn sie einer alten Standardliste entspricht: Prüfsummen in `WORDS_OLD_DEFAULTS`, bei jeder Änderung von `WORDS_DEFAULT` die alte Prüfsumme dort ergänzen), `dehn_live` ('1' Live-Graph, 'bahn' Achterbahn, '0' aus), `dehn_top2` (Spitzenpegel der letzten 5 Versuche, für den Antrieb der Achterbahn), `dehn_len2` (Dehnungsdauer der letzten 5; die alten `dehn_top`, `dehn_len`, `dehn_floor` werden nicht mehr gelesen), `dehn_syl` (Silben an), `dehn_strict` (streng/normal), `dehn_air` (Luft-Check pro Wort), `dehn_a2hs` (Home-Bildschirm-Hinweis schon gezeigt).

## 14. Tests ausführen

```bash
cd stottertherapie/quellcode/t
# CD-Audios (silben.f32, antwort.f32) und t/testset/ sind nicht im Repo, siehe Abschnitt 9
node refpass.js                    # „15 von 15“
node synth.js; node airtest.js; node inhaletest.js; node scen.js
node mkwav.js; node mkair.js       # erzeugt syn_*.wav
node e2e9.js syn_good Mut 3        # mehrere Runden, automatischer Start
(cd ../.. && python3 -m http.server 8765 &)   # Server im Ordner stottertherapie/ (IndexedDB braucht http)
node e2e11.js syn_air Mut          # Luft-Check, Protokoll, ZIP
node mktestset.js && node e2e12.js # Testmodus
node e2e13.js                      # Home-Bildschirm, Export-Warnung, „normal“
node e2e14.js syn_good Mut         # nur manuell speichern, Aufräumen, Live-Graph, neue Wortliste
for k in 0 1 2 3; do node mikrofon.js $k 4 & done; wait   # alle 15 CD-Beispiele über den Mikrofonweg
```

- Playwright und Chromium sind in der Cloud-Umgebung vorinstalliert. Die Mikrofon-Simulation läuft über `--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=DATEI.wav`.
- **Letzte Ergebnisse (23.12.2026):**
  - refpass 15/15, mikrofon.js 15/15 „Gut“, ohne eigene Vorlage (als wäre es ein fremdes Wort) 14/15 (Milch gilt dann als harter Einsatz), synth S1–S6 wie erwartet, e2e9, e2e11, e2e13, e2e14 ohne Fehler.
  - Testmodus (e2e12, 15 korrekte und 17 fehlerhafte Aufnahmen): korrekte 15/15 „Gut“, Fehler 17/17 genau erkannt. Der Grenzwert-Vorschlag ändert sich wie erwartet, wenn man absichtlich schlechte Werte setzt.
  - e2e13 alles wie erwartet.
- **inhaletest, 12 Durchläufe mit Zufallsrauschen:**
  - Einatmen mit Einbruch 60 ms/−10 dB: 12/12 als Einatmen.
  - Einbruch 40 ms/−6 dB: 10/12.
  - Einbruch −4 dB oder gar keiner: 0/12, wird als Luft gemeldet.
  - Einatmen mit 0,15 s Pause: 12/12.
  - Echte Luft direkt in die Stimme: 12/12 als Luft.
  - Luft mit kleinem Einbruch (−5 dB): 4/12 fälschlich als Einatmen.

## 14b. Große Prüfsammlung (nicht im Repo, nur lokal zum Eichen)

- **Quelle:** deutsche Einzelwörter vieler Sprecher aus MLCommons „Multilingual Spoken Words“ (aus Common Voice, CC-BY 4.0): https://huggingface.co/datasets/MLCommons/ml_spoken_words
- **`resyn.py`** zerlegt normal gesprochene Wörter mit dem WORLD-Vocoder und baut daraus gedehnte Fassungen mit bekannter Eigenschaft: gut, Rest fehlt, harter Einsatz, gleich laut, leiser werdend, Tonsprung, Absinken, Zittern, Aussetzer, zu kurz, Luft davor, ganzes Wort langsam, normal gesprochen. 305 Wörter × 14 Arten = 4270 Aufnahmen.
- **Nachbauen:** Einzelwörter als WAV nach `ORDNER/wav/` legen, `python3 resyn.py ORDNER`, dann `HALF=0 ./auswerten.sh ORDNER a` und `HALF=1 ./auswerten.sh ORDNER b`. An HALF=0 (169 Wörter) wurde eingestellt, HALF=1 (136 Wörter) diente als Gegenprobe.
- **Ergebnis der Gegenprobe, alte → neue Auswertung:**

| Art | alt | neu |
|---|---|---|
| saubere Dehnung → „Gut“ | 42 % | 94 % |
| harter Einsatz erkannt | 8 % | 70 % |
| Stimmaussetzer (0,26–0,36 s) erkannt | 1 % | 89 % |
| bleibt gleich laut erkannt | 26 % | 98 % |
| wird leiser erkannt (als „leiser“) | 5 % | 96 % |
| Tonsprung erkannt | 91 % | 91 % |
| Rest fehlt erkannt | 92 % | 88 % |
| Absinken der Tonhöhe erkannt | 32 % | 32 % |
| ganzes Wort langsam, trotzdem „Gut“ (soll klein sein) | 65 % | 46 % |

- **Neuer Aufbau 25.12.2026** (`hole.py`, `waehle.py`, dann `JEDES=2 python3 resyn.py ORDNER`): 343 Wörter, gleichmäßig über alle Anfangslaute. Der stimmlose Anfang bleibt jetzt so laut und schnell wie im normalen Wort, „gut“ folgt der CD-Form. Neue Arten: good2 (erster stimmhafter Laut gehalten), linear, early, leadlong. Gegenprobe (HALF=1, 155 Wörter), Stand 23.12. → 25.12.:

| Art | vorher | jetzt |
|---|---|---|
| saubere Dehnung → „Gut“ | 94 % | 94 % |
| stimmloser Anfang gedehnt erkannt | 0 % | 80 % |
| harter Einsatz erkannt | 73 % | 80 % |
| sofort oben, dann gleich laut erkannt | 95 % | 97 % |
| Rest fehlt / Aussetzer / Tonsprung erkannt | 73 / 88 / 92 % | 73 / 88 / 92 % |
| ganzes Wort langsam, trotzdem „Gut“ (soll klein sein) | 54 % | 55 % |

- **Stand 28.12.2026, Stellen-Prüfung** (238 andere Wörter derselben Quelle, nur mehrsilbige; neue Arten in `resyn.py`: `two`, `other`, `consonly`, `slow`). „Gut“ alt → neu: richtig gedehnt 92 → 89 % (203), zwei Silben gedehnt 43 → 10 % (136), ganzes Wort langsam 46 → 33 % (203), nur der Mitlaut gehalten 8 → 2 von 8 (nur Wörter, deren Anfangslaut im Test wirklich ein gehaltener Mitlaut war). 50 echte gehaltene Töne (VocalSet, je 3 s): keine falsche Stellen-Meldung. Mit Hall und Hauch durch die echte App (`t/schnell.js`): gute Versuche fast unverändert.
- **Dabei gefunden:** Hörbares Ausatmen nach dem Wort gab zu Unrecht „Rest zu langsam“ (3 von 14 guten Versuchen „Gut“, jetzt 11 von 14).
- **Schwächen:** ganzes Wort leicht verlangsamt und Absinken der Tonhöhe werden oft übersehen. Bei lauter Umgebung (22 dB Abstand) wird Luft vor der Stimme kaum noch erkannt.
- **Grenze der Aussage:** Die Sammlung ist künstlich aus echten Stimmen gebaut und nicht von einem Logopäden beurteilt. Sie zeigt, ob die Messung stimmt, nicht, ob ein Logopäde genauso urteilt.
- **Literatur zum Einsatz:** „Gentle onset“ bei /a/ langsamer als 52,3 dB/s (Mallard u. a. 1982, https://pubmed.ncbi.nlm.nih.gov/7120968/, nur Kurzfassung gelesen). Als Grenze hier nicht übernommen, weil auch die CD-Vorbilder schneller einsetzen (andere Messweise, Mitlaute am Anfang).
- **Echte Stotterdaten:** KSoF (Kasseler Stottertherapie, über 5500 Ausschnitte, auch mit Sprechtechnik) gibt es nur auf Antrag für nicht kommerzielle Forschung: https://zenodo.org/records/6801844

## 15. Entscheidungen und bewusst Weggelassenes

- **Entfernt:** Spektrogramm (zu kompliziert), die Prüfung „Übergänge zu zackig“ (unzuverlässig) und „Anderes Wort?“ (zu viele Fehlalarme, z. B. bei „Euro“/„Hallo“). Die Keys `flux`/`word` stehen nur noch in `TITLES`.
- **Luft vor dem Laut bleibt ein Fehler** (29.11.2026 geklärt): Erst hauchen und dann die Stimme ansetzen ist eine schlechte, angewöhnte Art. Richtig ist, den Laut ganz langsam anzusetzen; die Luft kommt dabei von selbst mit.
- **Weichheit vor Dauer:** Die genaue Dauer ist nicht entscheidend, es zählt der weiche Verlauf. Darum meldet `short` erst unter 0,8 s und nur als „Fast“.
- **Live-Graph** (Chip „Live“, Standard aus): `drawLive` auf `#live` sieht aus wie der Ergebnis-Graph (240 px hoch, gleiche Ränder, Linie 3 px, Grundlinie, Sekunden-Achse), aber ohne Ziel, Start/Ende, Schleifpunkt und Silbenzeile. Lautstärke wie in der Auswertung: RMS über ~23 ms (`FRAME_N`/`ANALYSIS_SR`), alle 5 ms (`HOP_SEC`) ein Punkt, mehrere Punkte pro Bild aus dem 2048er-Analyser-Puffer, Zeit nach der Audio-Uhr `ctx.currentTime` (mit `performance.now` zitterte die Linie), über 3 Punkte geglättet. Skala **linear und fest**: oberer Rand = `LIVE_TOP_DB` 45 dB über dem Grundrauschen (Grundrauschen mindestens `LIVE_FLOOR_MIN_DBFS` −75), unter `LIVE_FLOOR_DB` 6 dB = Nulllinie. Kein Mitzoomen (04.12.2026: vorher auf den bisher höchsten Wert normiert, das sah aus wie Rauszoomen statt Ansteigen). Keine Tonhöhe mehr. Sichtbar `LIVE_WINDOW_SEC` = 4 s, danach läuft er mit. Nur mit künstlicher Aufnahme geprüft (Rauschen −62 dBFS, Spitze −18 dBFS); klebt die Linie auf dem iPhone oben oder bleibt sie flach, `LIVE_TOP_DB` anpassen. Der Pegel für den Selbst-Stopp kommt weiter aus den letzten 1024 Werten.
- **Dehnungs-Zielbereich** bewusst großzügig (1,0–4,5 s), weil korrekte Logopäden-Prolongationen vorher als „keine Prolongation“ bewertet wurden.
- **Nicht gebaut** (Vorgabe): Bewertung von behauchter oder gepresster Stimme, Spracherkennung, Login, Cloud.

## 16. Grenzen und offene Punkte

- Achterbahn, Regel „ab der Stimme“ und neue Zielkurve (25.12.2026) sind nur mit künstlich gedehnten echten Stimmen im Browser geprüft, nicht auf einem iPhone, nicht mit den CD-Aufnahmen und nicht von einem Logopäden.
- Keine echte Worterkennung; Grenzen zwischen Vokal, l, r, m, n sind unsicher.
- Lautes, gleichmäßiges Hintergrundgeräusch lässt sich nicht herausfiltern.
- Auf dem echten iPhone nur vom Nutzer selbst getestet. Luft-Check, Einatmen, Protokoll, Testmodus und Home-Bildschirm sind nur im Browser mit künstlichen Aufnahmen getestet. Auch die neue Oberfläche, „▶ Anhören“ und die neue Eichung (23.12.2026) sind noch nicht auf einem echten iPhone geprüft; die Wiedergabe kann dort bei offenem Mikrofon leiser sein.
- **Einatmen vs. Luft ist nur teilweise lösbar:** zuverlässig nur, wenn vor der Stimme ein deutlicher Pegeleinbruch (≥ ca. 8–10 dB) oder eine Pause liegt. Geht das Einatmen ohne Einbruch direkt in die Stimme über, wird es als Luft gemeldet. Ein Spektral-Kriterium („Einatmen ist tiefer“) ist bewusst nicht eingebaut: Es wäre nur an selbst gebauten Daten geprüft. Erst mit echten Aufnahmen (Testmodus, Fehlerart „Einatmen hörbar“) entscheiden.
- ScriptProcessorNode ist veraltet, funktioniert aber in Safari und Chrome. AudioWorklet wäre die Alternative.
