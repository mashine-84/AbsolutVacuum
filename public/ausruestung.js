// Ausrüstung: was es gibt, was es bewirkt und welche Klasse es tragen kann. Läuft in Node und im Browser.
// Jeder Marine hat zwei Plätze, waffe und geraet. gut: ohne Nachteil, malus: geht, aber schlechter. Wer in keiner Liste steht, kann es nicht tragen.
(function (root, fabrik) {
  if (typeof module === 'object' && module.exports) module.exports = fabrik();
  else root.Ausruestung = fabrik();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SCHWER = 'Trifft erst ab 5', DOPPELT = 'Verbraucht sich beim ersten Mal';
  // n: so oft nutzbar, tat: braucht eine eigene Aktion
  const DINGE = {
    schrot: { name: 'Schrotflinte', platz: 'waffe', kurz: 'Treffer machen 1 Schaden mehr. Angreifen macht 1 Lärm mehr.', malusText: SCHWER, gut: ['schuetze', 'panzer'], malus: ['techniker', 'funker'] },
    flammen: { name: 'Flammenwerfer', platz: 'waffe', kurz: 'Trifft schon ab 3. Angreifen macht 1 Lärm mehr.', gut: ['techniker', 'panzer'], malus: [] },
    bolzen: { name: 'Bolzenpistole', platz: 'waffe', kurz: 'Angreifen macht nur 1 Lärm.', malusText: SCHWER, gut: ['schuetze', 'sanitaeter', 'funker'], malus: ['techniker'] },
    schweiss: { name: 'Schweißgerät', platz: 'geraet', n: 2, kurz: 'Eine Reparatur zählt doppelt und macht keinen Lärm.', malusText: DOPPELT, gut: ['techniker'], malus: ['schuetze', 'panzer', 'funker'] },
    melder: { name: 'Bewegungsmelder', platz: 'geraet', kurz: 'Warnt dich immer, wenn das Alien nebenan ist.', malusText: 'Piept: jede Runde 1 Lärm bei dir', gut: ['techniker', 'schuetze', 'funker'], malus: ['sanitaeter'] },
    granate: { name: 'Lärmgranate', platz: 'geraet', n: 1, tat: 'Werfen', kurz: 'Macht 3 Lärm in einem Raum, der bis zu 2 Räume weit weg ist.', malusText: 'Fliegt nur in den Nachbarraum', gut: ['schuetze', 'panzer', 'funker'], malus: ['techniker', 'sanitaeter'] },
    tank: { name: 'Ersatztank', platz: 'geraet', n: 1, tat: 'Auffüllen', kurz: 'Füllt dir 2 Striche auf, ohne das Fass zu belasten.', malusText: 'Füllt nur 1 Strich auf', gut: ['sanitaeter', 'funker'], malus: ['techniker', 'schuetze', 'panzer'] },
    platte: { name: 'Panzerplatte', platz: 'geraet', n: 2, kurz: 'Ein Treffer des Aliens kostet dich 1 Strich weniger.', malusText: DOPPELT, gut: ['schuetze', 'panzer'], malus: ['funker'] },
  };
  // Womit jede Klasse an Bord geht. Hat keine Besonderheit und lässt sich nicht ablegen.
  const DIENST = { techniker: 'Nietpistole', schuetze: 'Sturmgewehr', sanitaeter: 'Injektorpistole', panzer: 'Stutzen', funker: 'Maschinenpistole' };
  const eignung = (art, rolle) => (DINGE[art].gut.includes(rolle) ? 'gut' : DINGE[art].malus.includes(rolle) ? 'malus' : 'nie');

  // Zeichnungen für Handy und Fernseher, 48 mal 24, einfarbig
  const lang = 'M2 9h9l3-3h17v2h14v3H31v3h-7l-2 7h-5l1-7h-5l-4 5H2z';
  const BILD = {
    techniker: 'M10 6h24v3h6v3h-6v3H21l-1 7h-6l1-7h-5zM22 16h9v3h-9z', schuetze: lang + 'M25 14h5l1 7h-5zM15 3h11v2H15z', sanitaeter: 'M12 7h18v2h5v1h7v1h-7v1h-5v2H20l-1 8h-6l1-8h-2zM17 3h9v3h-9z', panzer: 'M3 10l10-3h31v2H15v1h29v2H26v3h-8l-2 6h-5l1-6-9 3z', funker: 'M6 8h24v2h8v2h-8v3h-5l1 7h-5l-1-7h-3l-1 6h-5l1-6H6z',
    schrot: 'M1 12l12-5h33v3H15v1h26v2H29v3h-9l-3 1-2 5h-5l2-6-11 4z', flammen: 'M4 7h22v2h13V7h6v6h-6v-2H26v3H15l-1 8H9l1-8H4zM17 15h17a3 3 0 0 1 0 7H17a3 3 0 0 1 0-7z', bolzen: 'M9 9h8V6h25v7H22v2h-3l-1 8h-6l1-8H9z',
    schweiss: 'M14 7h2V3h5v4h2v15h-9zM25 7h2V3h5v4h2v15h-9zM35 5h3v10l5 4-2 2-6-5z', melder: 'M16 6h13V1h2v5h1v17H16zM18.500 8.500v7h11v-7zM19 18v3h5v-3zM27 18v3h3v-3z', granate: 'M14 8h3V4h4v4h3v14H14zM25 8h3V4h4v4h3v14H25zM21 3h8v1.500h-8z',
    tank: 'M17 5h5V2h4v3h5v3H17zM17 9h14v10H17zM17 20h14v3H17z', platte: 'M12 3l6-1 3 3h6l3-3 6 1v13l-7 7H19l-7-7zM15.500 8v1.800h17V8z',
  };
  const bild = art => `<svg class="ding" viewBox="0 0 48 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${BILD[art]}"/></svg>`;
  return { DINGE, DIENST, eignung, bild };
});
