// Spielt viele Partien ohne Bildschirm durch. Prüft: Jede endet, kein Wert läuft aus dem Rahmen,
// Geheimes landet nicht am Fernseher, niemand schenkt mehr als erlaubt nach. Aufruf: node code-pruefung/partien.js
'use strict';
const { Spiel, WERTE, MISSIONEN } = require('../public/spiel.js'), Schiff = require('../public/schiff.js'), { DINGE, DIENST, eignung, bild } = require('../public/ausruestung.js'), Basis = require('../public/basis.js'), { LISTE, TEXTE } = require('../public/faehigkeiten.js');
const fehler = [], benutzt = {};
const soll = (ok, text) => { if (!ok) fehler.push(text); };

function partie(n, basis = null) {
  return new Promise(fertig => {
    let gespeichert = null; const s = new Spiel({ tempo: 0, basis, speichere: b => { gespeichert = JSON.parse(JSON.stringify(b)); } }), vorher = s.basis.gut; let runde = 0, geruestet = false; const ids = [], M = Object.keys(MISSIONEN), soll1 = M[n % M.length]; s.stapel = [soll1, ...M.filter(x => x !== soll1)];
    s.melde = () => {
      const tv = s.ansichtTV();
      soll(s.fass >= 0 && s.huelle >= 0, 'Fass oder Hülle unter 0');
      s.marines.forEach(m => { soll(m.glas >= 0 && m.glas <= WERTE.striche, 'Glas außerhalb 0 bis 10'); soll(m.nach <= WERTE.nachMax, 'zu viel nachgeschenkt: ' + m.nach); });
      if (s.anBord()) soll(tv.karte.start === 'b-messe' && tv.marines.every(m => tv.entdeckt.includes(m.raum)) && !JSON.stringify(tv.karte).includes('Brutkammer'), 'Lobby zeigt nicht das eigene Schiff'); else soll(tv.karte.start === s.schiff.start, 'Mission zeigt nicht das Wrack');
      if (s.phase === 'ausruesten') { soll(s.lager.every(l => l.rest >= 0), 'Lager unter 0'); if (!geruestet) { geruestet = true; setImmediate(() => ids.forEach(id => { const m = s.marines.find(x => x.id === id); s.botRuesten(m); s.befehl(id, { art: 'bereit', an: true }); })); } }
      if (tv.alien) soll(s.lebende().some(m => m.raum === tv.alien), 'Alien am Fernseher, obwohl niemand im Raum ist');
      const kennt = new Set([...tv.entdeckt, ...tv.ziele]); if (!s.anBord()) soll(tv.karte.raeume.every(r => kennt.has(r.id) || (!r.name && !r.art)), 'Fernseher verrät unentdeckte Räume'); soll(tv.karte.kanten.every(([a, b]) => tv.entdeckt.includes(a) || tv.entdeckt.includes(b)), 'Fernseher verrät Türen');
      s.marines.forEach(m => { const h = s.ansichtHandy(m.id), da = new Set([...h.entdeckt, ...h.ziele, ...s.nachbarn[m.raum]]); soll(h.karte.raeume.every(r => da.has(r.id) || !r.name), 'Handy verrät unentdeckte Räume'); });
      soll(Object.keys(tv.funde).every(r => tv.entdeckt.includes(r)), 'Fernseher verrät Funde');
      s.marines.forEach(m => { ['waffe', 'geraet'].forEach(p => { if (m[p]) { benutzt[m[p].art] = 1; soll(DINGE[m[p].art].platz === p, 'Gegenstand auf falschem Platz'); soll(eignung(m[p].art, m.rolle) !== 'nie', `${m.rolle} trägt ${m[p].art}`); soll(!DINGE[m[p].art].n || m[p].n > 0, 'leerer Gegenstand'); } }); const h = s.ansichtHandy(m.id); soll(Object.keys(h.funde).every(r => h.entdeckt.includes(r) || s.nachbarn[m.raum].includes(r)), 'Handy verrät Funde'); });
      soll(!('warnung' in tv) && !JSON.stringify(tv).includes('gewarnt'), 'Warnung am Fernseher');
      if (s.phase === 'mission' && !s.wahl.fest) setImmediate(() => { if (!s.wahl) return; soll(s.wahl.karten.length === (s.basis.stufen.funk ? 4 : 3), 'falsche Zahl an Karten'); soll(s.wahl.chef === ids[n % ids.length], 'nicht der Captain wählt'); ids.filter(i => i !== s.wahl.chef).forEach(i => { s.befehl(i, { art: 'mission', karte: soll1 }); soll(!s.wahl || !s.wahl.fest || s.wahl.chef, 'falscher Chef'); }); s.befehl(s.wahl.chef, { art: 'mission', karte: soll1 }); });
      if (s.missionId === 'letzter' && s.mission && !s.stufe && !s.ende) { const d = s.dinge[0]; if (d && d.raum && !s.entdeckt.has(d.raum)) soll(!tv.dinge.length, 'Fernseher verrät den Überlebenden'); }
      if (s.phase === 'planen' && runde !== s.runde) { runde = s.runde; setImmediate(() => ids.forEach(id => { const m = s.marines.find(x => x.id === id); if (!m.ko) s.befehl(id, { art: 'plan', plan: s.botPlan(m), fertig: true }); })); }
      if (s.wurf && ids.includes(s.wurf.id)) setImmediate(() => { if (!s.wurf) return; if (!s.wurf.wert) s.befehl(s.wurf.id, { art: 'wuerfeln' }); else if (s.wurf.frage && !s.wurf.antwort) s.befehl(s.wurf.id, { art: n % 2 ? 'ueberladen' : 'lassen' }); });
      if (s.phase === 'leck') setImmediate(() => ids.forEach(id => { const m = s.marines.find(x => x.id === id); if (m && m.echt !== m.glas) s.befehl(id, { art: 'dicht' }); }));
      if (s.phase === 'ende') { s.melde = () => {}; soll(gespeichert && gespeichert.gut === vorher + (s.ende === 'sieg' ? MISSIONEN[soll1].gefahr + 1 : 1), 'Bergegut falsch'); soll(gespeichert && gespeichert.regal.length <= gespeichert.stufen.waffen, 'Regal zu voll'); soll(JSON.stringify(Basis.pruefe(gespeichert)) === JSON.stringify(gespeichert), 'Speicherstand nicht lesbar'); fertig({ mission: soll1, ende: s.ende, runden: s.runde, verloren: s.marines.map(m => 10 + m.nach - m.glas), huelle: s.huelle }); }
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
  // Ausrüstung: Tabelle vollständig, jede Klasse kann etwas tragen, Regeln einzeln
  const rollen = Object.keys(DIENST);
  Object.entries(DINGE).forEach(([id, d]) => { soll(d.gut.length, id + ' passt zu niemandem'); soll([...d.gut, ...d.malus].every(r => rollen.includes(r)) && !d.gut.some(r => d.malus.includes(r)), id + ': Klassen falsch'); soll(!d.malus.length || d.malusText, id + ' ohne Malustext'); soll(!bild(id).includes('undefined'), id + ' ohne Bild'); });
  rollen.forEach(r => { soll(Object.keys(DINGE).some(d => eignung(d, r) === 'nie'), r + ' darf alles'); ['waffe', 'geraet'].forEach(p => soll(Object.keys(DINGE).some(d => DINGE[d].platz === p && eignung(d, r) === 'gut'), `${r} findet nie: ${p}`)); });
  { const s = new Spiel({ tempo: 0 }), [t, p, a] = [['T', 'techniker'], ['P', 'panzer'], ['S', 'sanitaeter']].map(([name, rolle]) => { const id = s.befehl(null, { art: 'beitreten', name, rolle }).id; return s.marines.find(m => m.id === id); }), hier = s.schiff.start;
    s.phase = 'planen'; const lege = (art, n = DINGE[art].n || 0) => { s.funde = { [hier]: { art, n } }; };
    lege('schrot'); soll(!s.nimmFund(a), 'Sanitäter nimmt Schrotflinte'); soll(s.nimmFund(t) && s.trefferAb(t) === 5 && s.laermVon(t, 'angreifen') === 3, 'Malus der Schrotflinte fehlt');
    s.befehl(t.id, { art: 'geben', platz: 'waffe', an: a.id }); soll(t.waffe && !a.waffe, 'Weitergabe an gesperrte Klasse'); s.befehl(t.id, { art: 'geben', platz: 'waffe', an: p.id }); soll(!t.waffe && p.waffe && s.trefferAb(p) === 4, 'Weitergabe klappt nicht');
    lege('flammen'); soll(s.nimmFund(p) && p.waffe.art === 'flammen' && s.funde[hier].art === 'schrot' && s.trefferAb(p) === 3, 'Tausch mit dem Fund'); s.befehl(p.id, { art: 'ablegen', platz: 'waffe' }); soll(p.waffe, 'Ablegen auf einen anderen Fund');
    lege('schweiss'); s.nimmFund(p); s.verbrauche(p, 'schweiss'); soll(!p.geraet, 'Malus beim Verbrauch'); lege('schweiss'); s.nimmFund(t); s.verbrauche(t, 'schweiss'); soll(t.geraet && t.geraet.n === 1 && s.laermVon(t, 'reparieren') === 0, 'Schweißgerät'); s.befehl(t.id, { art: 'ablegen', platz: 'geraet' }); soll(!t.geraet && s.funde[hier].n === 1, 'Ablegen'); }
  // Fähigkeiten und Räume des eigenen Schiffs, jede Wirkung einzeln
  soll(Object.values(LISTE).flat().every(f => TEXTE[f]) && Object.values(LISTE).flat().length === Object.keys(TEXTE).length && Object.keys(DIENST).every(r => LISTE[r].length === 3), 'Fähigkeiten unvollständig');
  { const probe = (stufen, ...leute) => { const s = new Spiel({ tempo: 0, basis: { gut: 0, stufen } }); const m = leute.map(([rolle, ...f]) => { const id = s.befehl(null, { art: 'beitreten', name: rolle, rolle }).id, x = s.marines.find(y => y.id === id); x.faehig = f.map(i => ({ id: i, n: TEXTE[i].n })); return x; }); s.fass = s.fassMax = 10; s.runde = 1; s.missionId = 'bergung'; s.mission = s.missionen.bergung; s.beginne(0); s.alien.leben = 99; s.alien.wach = true; s.flicken = s.basis.stufen.werkstatt; return [s, ...m, s.schiff.start, s.nachbarn[s.schiff.start][0]]; };
    const tu = async (s, m, a) => { m.plan = [a]; await s.schritt(0); m.plan = []; };
    { const [s, m, hier, dort] = probe({}, ['techniker', 'leise', 'fernwartung', 'dicht']); s.alien.raum = s.schiff.brut; s.defekte[dort] = { typ: 'riss', rest: 2 }; await tu(s, m, { art: 'reparieren', ziel: dort }); soll(!s.defekte[dort] && !s.laerm[hier] && s.dicht.has(dort), 'Fernwartung, Leise Hände oder Schott dicht'); m.raum = dort; s.alien.raum = hier; s.zielDesAliens = () => dort; await s.gegner(); soll(s.alien.raum === hier && m.glas === 10, 'Alien kommt durch das dichte Schott'); }
    { const [s, m] = probe({}, ['schuetze', 'daempfer', 'zielrohr']); soll(s.trefferAb(m) === 3 && s.laermVon(m, 'angreifen') === 1, 'Zielfernrohr oder Schalldämpfer'); m.faehig = [{ id: 'nachsetzen' }]; m.bot = true; s.alien.raum = m.raum; s.zufall = () => .7; await s.angriff(m, m.raum); await s.angriff(m, m.raum); soll(s.alien.leben === 96, 'Nachsetzen: ' + s.alien.leben); }
    { const [s, m, z, y, hier, dort] = probe({ kranken: 1 }, ['sanitaeter', 'schlauch', 'verteilen'], ['panzer'], ['techniker']); s.alien.raum = s.schiff.brut; z.glas = y.glas = 5; z.raum = dort; await tu(s, m, { art: 'heilen', ziel: z.id }); soll(z.glas === 7 && m.glas === 9, 'Langer Schlauch'); await tu(s, m, { art: 'heilen', ziel: 'zwei' }); soll(z.glas === 8 && y.glas === 6 && m.glas === 8, 'Verteilen');
      const falle = async () => { y.glas = 0; y.nach = 0; y.ko = true; const f = s.fass; await tu(s, m, { art: 'retten' }); soll(!y.ko, 'Rettung klappt nicht'); return f - s.fass; }; soll(await falle() === 1, 'erste Rettung billiger'); soll(await falle() === 3, 'zweite Rettung normal'); m.faehig = [{ id: 'notfall' }]; soll(await falle() === 2, 'Notfallset'); s.basis.stufen.kranken = 2; soll(await falle() === 1, 'Krankenstation Stufe 2'); }
    { const [s, m, hier, dort] = probe({ werkstatt: 1 }, ['panzer', 'dickeplatte', 'standfest', 'rammen']); s.runde = 2; s.alien.raum = hier; m.schutz = true; await s.gegner(); soll(m.glas === 10, 'Dicke Platte'); await s.gegner(); soll(m.glas === 9, 'Standfest'); m.schutz = false; await tu(s, m, { art: 'rammen', ziel: dort }); soll(s.alien.raum === dort, 'Rammen'); await s.gegner(); soll(s.alien.raum === dort && m.glas === 9, 'gerammtes Alien kommt sofort zurück'); s.huelle = 10; await tu(s, m, { art: 'flicken' }); await tu(s, m, { art: 'flicken' }); soll(s.huelle === 14, 'Hülle flicken: ' + s.huelle); }
    { const [s, m, z, hier, dort] = probe({}, ['funker', 'funkbefehl', 'stille'], ['panzer']); s.alien.raum = s.schiff.brut; z.raum = dort; await tu(s, m, { art: 'befehl', ziel: z.id }); soll(z.extra, 'Funkbefehl'); s.macheLaerm(hier, 2); await tu(s, m, { art: 'stille' }); s.macheLaerm(hier, 2); soll(!s.laerm[hier] && !s.kann(m, 'stille'), 'Funkstille'); z.extra = false; z.raum = s.schiff.brut; m.ko = true; await tu(s, m, { art: 'befehl', ziel: z.id }); soll(!z.extra, 'Befehl trotz k.o. ohne Fähigkeit'); m.faehig = [{ id: 'letzter' }]; s.phase = 'planen'; s.befehl(m.id, { art: 'plan', plan: [{ art: 'bewegen', ziel: dort }, { art: 'befehl', ziel: z.id }] }); soll(m.plan.length === 1 && m.plan[0].art === 'befehl', 'k.o. darf mehr als befehlen'); await s.schritt(0); soll(z.extra, 'Letzter Befehl'); }
    { const s = new Spiel({ tempo: 0, basis: { stufen: { training: 1 } } }), id = s.befehl(null, { art: 'beitreten', name: 'A', rolle: 'panzer' }).id, m = s.marines[0]; s.phase = 'ausruesten'; const w = i => { s.befehl(id, { art: 'faehigkeit', id2: i }); return m.faehig.map(f => f.id).join(); }; soll(w('rammen') === '' && w('leise') === '' && w('standfest') === 'standfest' && w('dickeplatte') === 'dickeplatte', 'Auswahl der Fähigkeit'); s.basis.stufen.training = 3; soll(w('rammen') === 'dickeplatte,rammen' && w('rammen') === 'dickeplatte', 'zwei Fähigkeiten'); }
  }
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
  const e = await Promise.race([Promise.all(Array.from({ length: 400 }, (_, i) => partie(i, i % 2 ? { gut: 0, stufen: { waffen: i % 4, funk: i % 3, werkstatt: i % 3, kranken: (i >> 1) % 3, training: (i >> 1) % 4 } } : null))), new Promise(r => setTimeout(() => r(null), 60000))]);
  if (!e) { console.error('✗ Eine Partie hängt'); process.exit(1); }
  const mittelR = l => (l.reduce((a, b) => a + b.runden, 0) / l.length).toFixed(1);
  Object.keys(MISSIONEN).forEach(m => { const l = e.filter(x => x.mission === m), w = l.filter(x => x.ende === 'sieg'); soll(w.length, `${m} ist nicht zu gewinnen`); console.log(`  ${MISSIONEN[m].name.padEnd(16)} gewonnen ${w.length} von ${l.length}, Runden im Schnitt ${mittelR(l)}`); });
  soll(Object.keys(benutzt).length === Object.keys(DINGE).length, 'nie benutzt: ' + Object.keys(DINGE).filter(d => !benutzt[d]));
  const z = {}; e.forEach(x => { z[x.ende] = (z[x.ende] || 0) + 1; });
  const mittel = l => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1);
  console.log('Ausgang', z, '· Runden im Schnitt', mittel(e.map(x => x.runden)), '· getrunkene Striche im Schnitt', mittel(e.flatMap(x => x.verloren)), '· höchstens', Math.max(...e.flatMap(x => x.verloren)));
  if (fehler.length) { console.error('✗', [...new Set(fehler)].join('\n✗ ')); process.exit(1); }
  console.log('✓ 400 Partien ohne Fehler'); process.exit(0);
})();
