// Spielt viele Partien ohne Bildschirm durch. Prüft: Jede endet, kein Wert läuft aus dem Rahmen,
// Geheimes landet nicht am Fernseher, niemand schenkt mehr als erlaubt nach. Aufruf: node code-pruefung/partien.js
'use strict';
const { Spiel, WERTE, NACHBARN } = require('../public/spiel.js');
const fehler = [];
const soll = (ok, text) => { if (!ok) fehler.push(text); };

function partie(n) {
  return new Promise(fertig => {
    const s = new Spiel({ tempo: 0 }); let runde = 0; const ids = [];
    s.melde = () => {
      const tv = s.ansichtTV();
      soll(s.fass >= 0 && s.huelle >= 0, 'Fass oder Hülle unter 0');
      s.marines.forEach(m => { soll(m.glas >= 0 && m.glas <= WERTE.striche, 'Glas außerhalb 0 bis 10'); soll(m.nach <= WERTE.nachMax, 'zu viel nachgeschenkt: ' + m.nach); });
      if (tv.alien) soll(s.lebende().some(m => m.raum === tv.alien), 'Alien am Fernseher, obwohl niemand im Raum ist');
      soll(!('warnung' in tv) && !JSON.stringify(tv).includes('gewarnt'), 'Warnung am Fernseher');
      if (s.phase === 'planen' && runde !== s.runde) { runde = s.runde; setImmediate(() => ids.forEach(id => { const m = s.marines.find(x => x.id === id); if (!m.ko) s.befehl(id, { art: 'plan', plan: s.botPlan(m), fertig: true }); })); }
      if (s.wurf && ids.includes(s.wurf.id)) setImmediate(() => { if (!s.wurf) return; if (!s.wurf.wert) s.befehl(s.wurf.id, { art: 'wuerfeln' }); else if (s.wurf.frage && !s.wurf.antwort) s.befehl(s.wurf.id, { art: n % 2 ? 'ueberladen' : 'lassen' }); });
      if (s.phase === 'leck') setImmediate(() => ids.forEach(id => { const m = s.marines.find(x => x.id === id); if (m && m.echt !== m.glas) s.befehl(id, { art: 'dicht' }); }));
      if (s.phase === 'ende') { s.melde = () => {}; fertig({ ende: s.ende, runden: s.runde, verloren: s.marines.map(m => 10 + m.nach - m.glas), huelle: s.huelle }); }
    };
    for (let i = 0; i <= n % 4; i++) ids.push(s.befehl(null, { art: 'beitreten', name: 'T' + i, rolle: Object.keys({ techniker: 1, schuetze: 1, sanitaeter: 1, panzer: 1 })[i] }).id);
    s.befehl(ids[0], { art: 'start' });
  });
}
(async () => {
  Object.values(NACHBARN).forEach(n => soll(n.length, 'Raum ohne Tür'));
  const e = await Promise.race([Promise.all(Array.from({ length: 400 }, (_, i) => partie(i))), new Promise(r => setTimeout(() => r(null), 60000))]);
  if (!e) { console.error('✗ Eine Partie hängt'); process.exit(1); }
  const z = {}; e.forEach(x => { z[x.ende] = (z[x.ende] || 0) + 1; });
  const mittel = l => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1);
  console.log('Ausgang', z, '· Runden im Schnitt', mittel(e.map(x => x.runden)), '· getrunkene Striche im Schnitt', mittel(e.flatMap(x => x.verloren)), '· höchstens', Math.max(...e.flatMap(x => x.verloren)));
  if (fehler.length) { console.error('✗', [...new Set(fehler)].join('\n✗ ')); process.exit(1); }
  console.log('✓ 400 Partien ohne Fehler'); process.exit(0);
})();
