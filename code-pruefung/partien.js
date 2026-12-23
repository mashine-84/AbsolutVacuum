// Spielt viele Partien ohne Bildschirm durch. Prüft: Jede endet, kein Wert läuft aus dem Rahmen,
// Geheimes landet nicht am Fernseher, niemand schenkt mehr als erlaubt nach. Aufruf: node code-pruefung/partien.js
'use strict';
const { Spiel, WERTE, MISSIONEN } = require('../public/spiel.js'), Schiff = require('../public/schiff.js');
const fehler = [];
const soll = (ok, text) => { if (!ok) fehler.push(text); };

function partie(n) {
  return new Promise(fertig => {
    const s = new Spiel({ tempo: 0 }); let runde = 0; const ids = [], M = Object.keys(MISSIONEN), soll1 = M[n % M.length]; s.stapel = [soll1, ...M.filter(x => x !== soll1)];
    s.melde = () => {
      const tv = s.ansichtTV();
      soll(s.fass >= 0 && s.huelle >= 0, 'Fass oder Hülle unter 0');
      s.marines.forEach(m => { soll(m.glas >= 0 && m.glas <= WERTE.striche, 'Glas außerhalb 0 bis 10'); soll(m.nach <= WERTE.nachMax, 'zu viel nachgeschenkt: ' + m.nach); });
      if (tv.alien) soll(s.lebende().some(m => m.raum === tv.alien), 'Alien am Fernseher, obwohl niemand im Raum ist');
      const kennt = new Set([...tv.entdeckt, ...tv.ziele]); soll(tv.karte.raeume.every(r => kennt.has(r.id) || (!r.name && !r.art)), 'Fernseher verrät unentdeckte Räume'); soll(tv.karte.kanten.every(([a, b]) => tv.entdeckt.includes(a) || tv.entdeckt.includes(b)), 'Fernseher verrät Türen');
      s.marines.forEach(m => { const h = s.ansichtHandy(m.id), da = new Set([...h.entdeckt, ...h.ziele, ...s.nachbarn[m.raum]]); soll(h.karte.raeume.every(r => da.has(r.id) || !r.name), 'Handy verrät unentdeckte Räume'); });
      soll(!('warnung' in tv) && !JSON.stringify(tv).includes('gewarnt'), 'Warnung am Fernseher');
      if (s.phase === 'mission' && !s.wahl.fest) setImmediate(() => { if (!s.wahl) return; soll(s.wahl.karten.length === 3, 'keine drei Karten'); soll(s.wahl.chef === ids[n % ids.length], 'nicht der Captain wählt'); ids.filter(i => i !== s.wahl.chef).forEach(i => { s.befehl(i, { art: 'mission', karte: soll1 }); soll(!s.wahl || !s.wahl.fest || s.wahl.chef, 'falscher Chef'); }); s.befehl(s.wahl.chef, { art: 'mission', karte: soll1 }); });
      if (s.missionId === 'letzter' && s.mission && !s.stufe && !s.ende) { const d = s.dinge[0]; if (d && d.raum && !s.entdeckt.has(d.raum)) soll(!tv.dinge.length, 'Fernseher verrät den Überlebenden'); }
      if (s.phase === 'planen' && runde !== s.runde) { runde = s.runde; setImmediate(() => ids.forEach(id => { const m = s.marines.find(x => x.id === id); if (!m.ko) s.befehl(id, { art: 'plan', plan: s.botPlan(m), fertig: true }); })); }
      if (s.wurf && ids.includes(s.wurf.id)) setImmediate(() => { if (!s.wurf) return; if (!s.wurf.wert) s.befehl(s.wurf.id, { art: 'wuerfeln' }); else if (s.wurf.frage && !s.wurf.antwort) s.befehl(s.wurf.id, { art: n % 2 ? 'ueberladen' : 'lassen' }); });
      if (s.phase === 'leck') setImmediate(() => ids.forEach(id => { const m = s.marines.find(x => x.id === id); if (m && m.echt !== m.glas) s.befehl(id, { art: 'dicht' }); }));
      if (s.phase === 'ende') { s.melde = () => {}; fertig({ mission: soll1, ende: s.ende, runden: s.runde, verloren: s.marines.map(m => 10 + m.nach - m.glas), huelle: s.huelle }); }
    };
    for (let i = 0; i <= Math.floor(n / M.length) % 5; i++) ids.push(s.befehl(null, { art: 'beitreten', name: 'T' + i, rolle: ['techniker', 'funker', 'schuetze', 'sanitaeter', 'panzer'][i] }).id);
    // Das Amt wandert: nur der Captain darf es abgeben, und es hängt an keiner Klasse
    soll(s.captain().id === ids[0], 'Der Erste ist nicht Captain');
    const amt = ids[n % ids.length]; if (ids[1]) { s.befehl(ids[1], { art: 'captain', an: ids[1] }); soll(s.captain().id === ids[0], 'Amt ohne Erlaubnis genommen'); }
    s.befehl(ids[0], { art: 'captain', an: amt }); soll(s.captain().id === amt, 'Amt nicht abgegeben');
    s.befehl(ids[0], { art: 'start' });
  });
}
(async () => {
  // Ausgewürfelte Schiffe: Größe, Türen, Wege, Orte der Missionen
  const umrisse = new Set(); let versuche = 0;
  for (let i = 0; i < 2000; i++) {
    const s = Schiff.wuerfle(), k = Schiff.lies(s), w = Schiff.wege(s.kanten, s.start); umrisse.add(s.raeume.map(r => r.x + ',' + r.y).sort().join(' ')); versuche = Math.max(versuche, s.versuche);
    soll(s.raeume.length >= 10 && s.raeume.length <= 12 && k.spalten <= 4 && k.zeilen <= 4, 'Schiff hat falsche Größe');
    soll(s.raeume.every(r => r.id in w), 'Raum ohne Weg zur Schleuse');
    soll(new Set(s.raeume.map(r => r.name)).size === s.raeume.length && s.raeume.every(r => r.name), 'Raumname doppelt oder leer');
    s.kanten.forEach(([a, b]) => { const p = k.R(a), q = k.R(b); soll(Math.abs(p.x - q.x) + Math.abs(p.y - q.y) === 1, 'Tür zwischen Räumen, die nicht aneinander liegen'); if (p.x === q.x) soll(Schiff.ARTEN[(p.y > q.y ? p : q).art].hinten, 'Tür in einer vollen Rückwand'); });
    Object.keys(MISSIONEN).forEach(m => soll(s.orte[m].length && s.orte[m].every(o => k.R(o)), m + ' ohne Ort'));
  }
  console.log(`2000 Schiffe, ${umrisse.size} verschiedene Umrisse, höchstens ${versuche} Versuche`);
  const e = await Promise.race([Promise.all(Array.from({ length: 400 }, (_, i) => partie(i))), new Promise(r => setTimeout(() => r(null), 60000))]);
  if (!e) { console.error('✗ Eine Partie hängt'); process.exit(1); }
  const mittelR = l => (l.reduce((a, b) => a + b.runden, 0) / l.length).toFixed(1);
  Object.keys(MISSIONEN).forEach(m => { const l = e.filter(x => x.mission === m), w = l.filter(x => x.ende === 'sieg'); soll(w.length, `${m} ist nicht zu gewinnen`); console.log(`  ${MISSIONEN[m].name.padEnd(16)} gewonnen ${w.length} von ${l.length}, Runden im Schnitt ${mittelR(l)}`); });
  const z = {}; e.forEach(x => { z[x.ende] = (z[x.ende] || 0) + 1; });
  const mittel = l => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1);
  console.log('Ausgang', z, '· Runden im Schnitt', mittel(e.map(x => x.runden)), '· getrunkene Striche im Schnitt', mittel(e.flatMap(x => x.verloren)), '· höchstens', Math.max(...e.flatMap(x => x.verloren)));
  if (fehler.length) { console.error('✗', [...new Set(fehler)].join('\n✗ ')); process.exit(1); }
  console.log('✓ 400 Partien ohne Fehler'); process.exit(0);
})();
