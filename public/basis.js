// Die Basis: das Bergungsschiff „Nachsicht“, mit dem der Trupp ankommt. Es ist die Lobby und wächst über die Abende.
// Gespeichert wird nur stand: { gut, stufen, regal, missionen, siege }. Er gehört dem ganzen Trupp, nicht einzelnen Spielern.
(function (root, fabrik) {
  if (typeof module === 'object' && module.exports) module.exports = fabrik(require('./ausruestung.js'));
  else root.Basis = fabrik(root.Ausruestung);
})(typeof self !== 'undefined' ? self : this, function (Ausruestung) {
  'use strict';
  const { DINGE } = Ausruestung;
  const NAME = 'Nachsicht';
  // Belohnung in Bergegut. Wie viel jemand trinkt, spielt nie eine Rolle.
  const LOHN = { sieg: gefahr => gefahr + 1, niederlage: 1 };
  // Ausbaubare Räume. stufen[0] ist der Anfang, danach je Stufe Kosten und Wirkung.
  const RAEUME = {
    waffen: { name: 'Waffenkammer', stufen: [
      { kurz: 'Lärmgranate und Ersatztank', dinge: ['granate', 'tank'] },
      { kosten: 6, kurz: 'Dazu Schweißgerät und Bewegungsmelder. Ein Regalplatz für Funde.', dinge: ['schweiss', 'melder'] },
      { kosten: 9, kurz: 'Dazu Bolzenpistole und Schrotflinte. Zwei Regalplätze.', dinge: ['bolzen', 'schrot'] },
      { kosten: 13, kurz: 'Dazu Flammenwerfer und Panzerplatte. Drei Regalplätze.', dinge: ['flammen', 'platte'] }] },
    funk: { name: 'Funkraum', stufen: [
      { kurz: 'Außer Betrieb' },
      { kosten: 5, kurz: 'Vier statt drei Aufträge zur Wahl.' },
      { kosten: 10, kurz: 'Die Räume neben der Schleuse sind beim Andocken schon bekannt.' }] },
    werkstatt: { name: 'Werkstatt', stufen: [
      { kurz: 'Außer Betrieb' },
      { kosten: 7, kurz: 'Einmal pro Mission kann jemand mit einer Aktion 4 Hülle flicken.' },
      { kosten: 11, kurz: 'Hülle flicken geht zweimal pro Mission.' }] },
    kranken: { name: 'Krankenstation', stufen: [
      { kurz: 'Außer Betrieb' },
      { kosten: 6, kurz: 'Die erste Rettung jeder Mission kostet das Fass 1 statt 3 Striche.' },
      { kosten: 9, kurz: 'Jede Rettung kostet das Fass nur 1 Strich.' }] },
    training: { name: 'Trainingsraum', stufen: [
      { kurz: 'Außer Betrieb' },
      { kosten: 8, kurz: 'Jeder wählt vor der Mission eine von zwei Fähigkeiten seiner Klasse.' },
      { kosten: 12, kurz: 'Eine dritte Fähigkeit steht zur Wahl.' },
      { kosten: 16, kurz: 'Jeder nimmt zwei Fähigkeiten mit.' }] },
  };
  // Grundriss wie bei public/schiff.js. Räume ohne Ausbau sind zu sehen, aber außer Betrieb.
  const PLAN = [
    { id: 'b-werkstatt', name: 'Werkstatt', art: 'werkstatt', x: 0, y: 0 }, { id: 'b-schleuse', name: 'Schleuse', art: 'schleuse', x: 1, y: 0 }, { id: 'b-kranken', name: 'Krankenstation', art: 'kranken', x: 2, y: 0 },
    { id: 'b-waffen', name: 'Waffenkammer', art: 'waffen', x: 0, y: 1 }, { id: 'b-messe', name: 'Mannschaftsraum', art: 'messe', x: 1, y: 1 }, { id: 'b-funk', name: 'Funkraum', art: 'funk', x: 2, y: 1 }, { id: 'b-training', name: 'Trainingsraum', art: 'training', x: 3, y: 1 },
  ];
  const TUEREN = [['b-waffen', 'b-messe'], ['b-messe', 'b-funk'], ['b-schleuse', 'b-messe'], ['b-werkstatt', 'b-schleuse'], ['b-schleuse', 'b-kranken'], ['b-funk', 'b-training']];

  const neu = () => ({ gut: 0, stufen: Object.fromEntries(Object.keys(RAEUME).map(r => [r, 0])), regal: [], missionen: 0, siege: 0 });
  // Macht aus irgendetwas Gelesenem einen gültigen Stand
  function pruefe(x) {
    const s = neu(), ganz = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0)); if (!x || typeof x !== 'object') return s;
    ['gut', 'missionen', 'siege'].forEach(k => { s[k] = ganz(x[k], 99999); }); Object.keys(RAEUME).forEach(r => { s.stufen[r] = ganz(x.stufen && x.stufen[r], RAEUME[r].stufen.length - 1); });
    s.regal = (Array.isArray(x.regal) ? x.regal : []).filter((a, i, l) => typeof a === 'string' && Object.hasOwn(DINGE, a) && l.indexOf(a) === i).slice(0, s.stufen.waffen); return s;
  }
  // Je besser das Schiff, desto zäher das Alien (0 bis 4 Treffer mehr, bis es flieht). Gerade so viel, dass sich jeder Ausbau noch lohnt.
  const bedrohung = stand => { const n = Object.values(stand.stufen).reduce((a, b) => a + b, 0); return [3, 5, 8, 11].filter(g => n >= g).length; };
  const naechste = (stand, raum) => (Object.hasOwn(RAEUME, raum) && RAEUME[raum].stufen[stand.stufen[raum] + 1]) || null;
  // Was vor der Mission im Regal liegt: vom Grundbestand reicht jedes Stück für den halben Trupp, Mitgebrachtes gibt es einmal
  function lager(stand, leute) {
    const je = Math.max(1, Math.ceil(leute / 2)), grund = RAEUME.waffen.stufen.slice(0, stand.stufen.waffen + 1).flatMap(s => s.dinge);
    return [...grund.map(art => ({ id: art, art, rest: je, eigen: false })), ...stand.regal.map(art => ({ id: art + '-eigen', art, rest: 1, eigen: true }))];
  }
  const offen = stand => ['b-messe', 'b-schleuse', 'b-waffen', ...Object.keys(RAEUME).filter(r => r !== 'waffen' && stand.stufen[r]).map(r => 'b-' + r)];
  // Fähigkeiten aus dem Trainingsraum: wie viele zur Wahl stehen und wie viele jeder mitnimmt
  const training = stand => ({ wahl: [0, 2, 3, 3][stand.stufen.training], plaetze: [0, 1, 1, 2][stand.stufen.training] });
  function karte(stand) { const o = offen(stand); return { start: 'b-messe', raeume: PLAN.map(r => ({ ...r, art: o.includes(r.id) ? r.art : undefined, flip: false })), kanten: TUEREN.filter(([a, b]) => o.includes(a) || o.includes(b)) }; }
  const blick = stand => ({ name: NAME, gut: stand.gut, missionen: stand.missionen, siege: stand.siege, bedrohung: bedrohung(stand), regal: [...stand.regal], stufen: { ...stand.stufen } });
  return { NAME, LOHN, RAEUME, neu, pruefe, naechste, bedrohung, lager, offen, training, karte, blick };
});
