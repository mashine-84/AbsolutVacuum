// Sicher speichern (ablage.js): alter Stand bleibt bei Abbruch erhalten, beschädigte Datei → Sicherung, Zugangsdaten ohne Sicherung.
// Dazu das eigene Schiff (kampagne.json) als echtes Beispiel. Aufruf: node code-pruefung/ablage.js
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'absolutvacuum-'));
const ROOT = path.join(__dirname, '..');
const ablage = require('../ablage');
let fehler = 0;
const ok = (bed, text) => { console.log((bed ? '  ✓ ' : '  ✗ ') + text); if (!bed) fehler++; };
const F = path.join(TMP, 'daten.json'), lies = f => fs.readFileSync(f, 'utf8');
const meldungen = []; ablage.beiProblem(t => meldungen.push(t));

(async () => {
  ok(ablage.laden(F) === null && !meldungen.length, 'Datei gibt es noch nicht: null, keine Meldung');
  ablage.schreiben(F, '{"n":1}'); ablage.schreiben(F, '{"n":2}');
  ok(ablage.laden(F).n === 2 && lies(F + '.bak') === '{"n":1}', 'voriger Stand liegt als .bak daneben');
  ok(!fs.existsSync(F + '.tmp'), 'keine Zwischendatei bleibt liegen');

  for (const [kaputt, was] of [['{"n":', 'halb geschriebene Datei'], ['', 'leere Datei']]) {
    fs.writeFileSync(F, '{"n":3}'); ablage.schreiben(F, '{"n":4}');
    fs.writeFileSync(F + '.x', kaputt); fs.renameSync(F + '.x', F);
    meldungen.length = 0;
    ok(ablage.laden(F).n === 3 && meldungen.length === 1, `${was}: Sicherung geladen und gemeldet`);
    ok(JSON.parse(lies(F)).n === 3 && lies(F + '.kaputt') === kaputt, `${was}: repariert, beschädigte Fassung aufgehoben`);
  }
  const G = path.join(TMP, 'ohne.json'); fs.writeFileSync(G, '{kaputt'); meldungen.length = 0;
  ok(ablage.laden(G) === null && /keine Sicherung/.test(meldungen[0] || ''), 'ohne Sicherung: null, aber gemeldet');
  fs.rmSync(F); ok(ablage.laden(F) === null, 'bewusst gelöschte Datei kommt nicht aus der Sicherung zurück');

  const H = path.join(TMP, 'geheim.json');
  ablage.schreiben(H, '{"token":1}', { sicherung: false, mode: 0o600 }); ablage.schreiben(H, '{}', { sicherung: false, mode: 0o600 });
  ok(!fs.existsSync(H + '.bak') && (process.platform === 'win32' || (fs.statSync(H).mode & 0o777) === 0o600), 'Zugangsdaten: keine Sicherung, nur für den Besitzer lesbar');
  let geworfen = false; try { ablage.schreiben(path.join(TMP, 'gibtsnicht', 'x.json'), '{}'); } catch (_) { geworfen = true; }
  ok(geworfen, 'Schreiben unmöglich: Fehler geht an den Aufrufer');

  // Hart abgeschossen (wie Stecker ziehen, nur ohne die SD-Karte selbst): Datei muss immer lesbar sein
  const K = path.join(TMP, 'dauer.json');
  let heil = 0; const runden = 12;
  for (let i = 0; i < runden; i++) {
    const kind = spawn(process.execPath, ['-e', `const a=require(${JSON.stringify(path.join(ROOT, 'ablage.js'))});const t=JSON.stringify({x:'y'.repeat(3e6)});for(;;)a.schreiben(${JSON.stringify(K)},t,{sofort:false})`]);
    await new Promise(r => setTimeout(r, 120 + i * 13));
    await new Promise(r => { kind.on('exit', r); kind.kill('SIGKILL'); });
    try { if (!fs.existsSync(K) || JSON.parse(lies(K)).x.length === 3e6) heil++; } catch (_) {}
  }
  ok(fs.existsSync(K) && heil === runden, `mitten im Schreiben abgeschossen: ${heil} von ${runden}-mal lesbar`);

  // Das eigene Schiff am echten Server: ausbauen, hart beenden, neu starten, dann die Datei beschädigen
  const S = path.join(TMP, 'kampagne.json'), PORT = 3391, wo = `http://localhost:${PORT}/`;
  fs.writeFileSync(S, JSON.stringify({ gut: 20, stufen: { waffen: 0, funk: 0 }, regal: [], missionen: 3, siege: 2 }));
  const start = async () => { const k = spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: { ...process.env, PORT, KAMPAGNE: S }, stdio: 'ignore' }); for (let i = 0; i < 50; i++) { try { await fetch(wo + 'api/adresse'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } } return k; };
  const ende = k => new Promise(r => { k.on('exit', r); k.kill('SIGKILL'); }), tu = b => fetch(wo + 'api/befehl', { method: 'POST', body: JSON.stringify(b) }).then(r => r.json());
  const stand = async () => { const d = (await fetch(wo + 'events?rolle=tv')).body.getReader(), e = new TextDecoder(); let x = ''; while (!/data: .*\n\n/.test(x)) x += e.decode((await d.read()).value, { stream: true }); d.cancel(); return JSON.parse(x.match(/data: (.*)\n\n/)[1]).basis; };
  let k = await start(); const a = (await tu({ art: 'beitreten', name: 'A', rolle: 'techniker' })).id, b = (await tu({ art: 'beitreten', name: 'B', rolle: 'panzer' })).id;
  await tu({ id: b, art: 'ausbauen', raum: 'funk' }); ok((await stand()).stufen.funk === 0, 'nur der Captain baut aus');
  await tu({ id: a, art: 'ausbauen', raum: 'funk' }); await tu({ id: a, art: 'ausbauen', raum: 'waffen' }); await ende(k); k = await start();
  let s = await stand(); ok(s.gut === 9 && s.stufen.funk === 1 && s.stufen.waffen === 1, 'Schiff ist nach einem Neustart noch da');
  await ende(k); fs.writeFileSync(S, lies(S).slice(0, 20)); k = await start(); s = await stand(); ok(s.missionen === 3 && s.stufen.funk === 1, 'Datei beschädigt: höchstens die letzte Änderung fehlt'); await ende(k);

  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(fehler ? `\n${fehler} Prüfung(en) fehlgeschlagen.` : '\nAlles in Ordnung.');
  process.exit(fehler ? 1 : 0);
})();
