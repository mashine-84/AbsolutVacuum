// Spielt viele Partien ohne Bildschirm durch. Prüft: Jede endet, kein Wert läuft aus dem Rahmen,
// Geheimes landet nicht am Fernseher, niemand schenkt mehr als erlaubt nach. Aufruf: node code-pruefung/partien.js
'use strict';
const { Spiel, WERTE, NACHBARN, MISSIONEN } = require('../public/spiel.js');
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
  Object.values(NACHBARN).forEach(n => soll(n.length, 'Raum ohne Tür'));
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
