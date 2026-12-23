// Würfelt ein Schiff aus: Umriss, Raumarten, Türen und die Orte der Missionen. Läuft in Node und im Browser.
// wuerfle(zufall) → { raeume: [{ id, art, name, x, y, flip }], kanten: [[a, b]], start, aufzug, brut, orte: { mission: [ids] } }
// lies(karte) macht aus dem, was Fernseher oder Handy vom Schiff wissen dürfen, eine bequeme Karte zum Nachschlagen.
(function (root, fabrik) {
  if (typeof module === 'object' && module.exports) module.exports = fabrik();
  else root.Schiff = fabrik();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // hinten: In der Rückwand ist Platz für eine Tür (wie HINTEN in werkstatt/raeume.py). Kommt eine Art mehrfach vor, bekommt sie den nächsten Namen.
  const ARTEN = {
    schleuse: { namen: ['Schleuse'] }, aufzug: { namen: ['Aufzug'], hinten: true }, kern: { namen: ['Kernkammer'] }, brut: { namen: ['Brutkammer'], hinten: true },
    gang: { namen: ['Hauptgang', 'Seitengang', 'Wartungsgang'], hinten: true }, lager: { namen: ['Lager', 'Frachtraum'], hinten: true }, kuehl: { namen: ['Kühlraum', 'Gefrierkammer'] },
    maschine: { namen: ['Maschinenraum', 'Pumpenraum'], hinten: true }, bar: { namen: ['Bordbar'] }, kranken: { namen: ['Krankenstation', 'Labor'], hinten: true }, quartier: { namen: ['Quartiere', 'Kajüten'], hinten: true },
    messe: { basis: true, hinten: true }, waffen: { basis: true }, funk: { basis: true }, werkstatt: { basis: true }, training: { basis: true },   // nur auf dem Bergungsschiff, siehe public/basis.js
  };
  const IMMER = ['schleuse', 'aufzug', 'kern', 'brut', 'gang'];
  const GROESSE = { min: 10, max: 12, breit: 4, hoch: 4 };

  function wege(kanten, von) {          // Abstand jedes Raums von einem Raum
    const d = { [von]: 0 }, offen = [von];
    while (offen.length) { const r = offen.shift(); kanten.forEach(([a, b]) => { const n = a === r ? b : b === r ? a : null; if (n && !(n in d)) { d[n] = d[r] + 1; offen.push(n); } }); }
    return d;
  }

  function versuch(zufall) {
    const eins = l => l[Math.floor(zufall() * l.length)], mische = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    // 1. Umriss: wächst Feld für Feld. Felder mit wenig Nachbarn sind beliebter, das gibt Ausläufer und Lücken statt Klötze.
    const n = GROESSE.min + Math.floor(zufall() * (GROESSE.max - GROESSE.min + 1)), hoch = zufall() < .7 ? GROESSE.hoch : 3;
    const drin = new Set(), felder = [], nb = ([x, y]) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < GROESSE.breit && b < hoch), nimm = f => { drin.add(f + ''); felder.push(f); };
    nimm([Math.floor(zufall() * GROESSE.breit), Math.floor(zufall() * hoch)]);
    while (felder.length < n) { const rand = []; felder.forEach(f => nb(f).forEach(g => { if (!drin.has(g + '')) { const w = 5 - nb(g).filter(h => drin.has(h + '')).length; for (let i = 0; i < w; i++) rand.push(g); } })); nimm(eins(rand)); }
    const x0 = Math.min(...felder.map(f => f[0])), y0 = Math.min(...felder.map(f => f[1]));
    // 2. Raumarten verteilen
    const beutel = mische(Object.entries(ARTEN).filter(([, v]) => !v.basis).flatMap(([a, v]) => Array(v.namen.length - (IMMER.includes(a) ? 1 : 0)).fill(a))), arten = mische([...IMMER, ...beutel.slice(0, n - IMMER.length)]), zahl = {};
    const raeume = felder.map(([x, y], i) => { const art = arten[i]; zahl[art] = (zahl[art] || 0) + 1; return { id: 'r' + (i + 1), art, name: ARTEN[art].namen[zahl[art] - 1], x: x - x0, y: y - y0, flip: zufall() < .5 }; });
    const der = art => raeume.find(r => r.art === art).id, art = id => raeume.find(r => r.id === id).art;
    // 3. Türen: erst ein Weg zu jedem Raum, dann ein paar Abkürzungen
    const moeglich = mische(raeume.flatMap(a => raeume.filter(b => (b.x === a.x + 1 && b.y === a.y) || (b.x === a.x && b.y === a.y + 1 && ARTEN[b.art].hinten)).map(b => [a.id, b.id])));
    const gruppe = {}; raeume.forEach(r => { gruppe[r.id] = r.id; });
    const kanten = moeglich.filter(([a, b]) => { const p = gruppe[a], q = gruppe[b]; if (p === q) return zufall() < .5; raeume.forEach(r => { if (gruppe[r.id] === q) gruppe[r.id] = p; }); return true; });
    if (new Set(Object.values(gruppe)).size > 1) return null;
    // 4. Spielbar? Die wichtigen Räume liegen weder nebeneinander noch zu weit weg.
    const start = der('schleuse'), aufzug = der('aufzug'), kern = der('kern'), brut = der('brut'), s = wege(kanten, start), k = wege(kanten, kern), z = wege(kanten, aufzug);
    const weit = s[kern] + k[aufzug];
    if (s[kern] < 3 || k[aufzug] < 2 || weit < 6 || weit > 8 || s[aufzug] < 3 || s[brut] < 3 || Math.max(...Object.values(s)) > 6) return null;
    // 5. Orte der Missionen
    const aus = (arten, zahl, ok) => { const l = mische(raeume.filter(r => arten.includes(r.art)).map(r => r.id)).filter(ok); return l.length < zahl ? null : l.slice(0, zahl); };
    const kisten = aus(['lager', 'kuehl', 'bar', 'kranken'], 3, id => z[id] <= 4), versteck = aus(['quartier', 'kranken', 'kuehl', 'lager'], 3, id => s[id] >= 2 && s[id] <= 5);
    const ladungen = aus(['maschine', 'kuehl', 'kranken', 'lager', 'gang'], 3, id => s[id] >= 1 && s[id] <= 4), hebelA = mische(raeume.filter(r => ['maschine', 'kranken', 'lager', 'gang'].includes(r.art) && s[r.id] >= 1 && s[r.id] <= 4).map(r => r.id));
    let hebel = null; hebelA.forEach(a => { const d = wege(kanten, a); hebelA.forEach(b => { if (!hebel && d[b] >= 2 && d[b] <= 3) hebel = [a, b]; }); });
    if (!kisten || !versteck || !ladungen || !hebel || new Set(ladungen.map(art)).size < 2) return null;
    return { raeume, kanten, start, aufzug, brut, orte: { bergung: [kern], reserve: kisten, letzter: versteck, notstrom: hebel, verschrotten: ladungen, quarantaene: [brut] } };
  }
  function wuerfle(zufall = Math.random) {
    for (let i = 0; i < 5000; i++) { const s = versuch(zufall); if (s) { s.versuche = i + 1; return s; } }
    throw Error('Kein spielbares Schiff gefunden');
  }

  // Für die Anzeigen. Räume, deren Namen das Gerät nicht kennen darf, kommen ohne art und name an.
  function lies(karte) {
    const raeume = karte.raeume, nachbarn = {}, finde = {}; raeume.forEach(r => { nachbarn[r.id] = []; finde[r.id] = r; });
    karte.kanten.forEach(([a, b]) => { nachbarn[a].push(b); nachbarn[b].push(a); });
    return { raeume, kanten: karte.kanten, nachbarn, R: id => finde[id], name: id => (finde[id] && finde[id].name) || 'Unbekannt', spalten: Math.max(...raeume.map(r => r.x)) + 1, zeilen: Math.max(...raeume.map(r => r.y)) + 1 };
  }
  return { ARTEN, GROESSE, wuerfle, wege, lies };
});
