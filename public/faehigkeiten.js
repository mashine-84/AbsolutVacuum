// Fähigkeiten der Klassen. Der Trainingsraum auf dem eigenen Schiff schaltet sie frei, gewählt wird vor jeder Mission.
// n: so oft pro Mission, tat: braucht eine eigene Aktion. Die Wirkung steht in public/spiel.js, dort fragt kann(marine, id) danach.
(function (root, fabrik) {
  if (typeof module === 'object' && module.exports) module.exports = fabrik();
  else root.Faehigkeiten = fabrik();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // Je Klasse drei, in dieser Reihenfolge freigeschaltet
  const LISTE = {
    techniker: ['leise', 'fernwartung', 'dicht'], schuetze: ['daempfer', 'zielrohr', 'nachsetzen'], sanitaeter: ['schlauch', 'notfall', 'verteilen'],
    panzer: ['dickeplatte', 'standfest', 'rammen'], funker: ['funkbefehl', 'stille', 'letzter'],
  };
  const TEXTE = {
    leise: { name: 'Leise Hände', kurz: 'Reparieren macht keinen Lärm.' },
    fernwartung: { name: 'Fernwartung', kurz: 'Du reparierst auch im Nachbarraum.' },
    dicht: { name: 'Schott dicht', kurz: 'Nach deiner Reparatur kommt das Alien bis zur nächsten Runde nicht in den Raum.' },
    daempfer: { name: 'Schalldämpfer', kurz: 'Angreifen macht 1 Lärm weniger.' },
    zielrohr: { name: 'Zielfernrohr', kurz: 'Du triffst schon ab einer Zahl weniger.' },
    nachsetzen: { name: 'Nachsetzen', kurz: 'Dein zweiter Treffer in derselben Runde macht 1 Schaden mehr.' },
    schlauch: { name: 'Langer Schlauch', kurz: 'Du versorgst auch Leute im Nachbarraum.' },
    notfall: { name: 'Notfallset', kurz: 'Eine Rettung durch dich kostet das Fass 1 Strich weniger.' },
    verteilen: { name: 'Verteilen', kurz: 'Beim Versorgen kannst du zwei Leuten je 1 Strich geben.' },
    dickeplatte: { name: 'Dicke Platte', kurz: 'Der erste Treffer jeder Mission macht dir keinen Schaden.', n: 1 },
    standfest: { name: 'Standfest', kurz: 'Treffer, die du mit Schutz abfängst, kosten 1 Strich weniger.' },
    rammen: { name: 'Rammen', kurz: 'Schiebt das Alien in einen Nachbarraum. Dort bleibt es diese Runde.', n: 2, tat: 'Rammen' },
    funkbefehl: { name: 'Funkbefehl', kurz: 'Dein Befehl reicht bis in den Nachbarraum.' },
    stille: { name: 'Funkstille', kurz: 'In deinem Raum zählt eine Runde lang kein Lärm.', n: 1, tat: 'Funkstille halten' },
    letzter: { name: 'Letzter Befehl', kurz: 'Auch wenn du k.o. bist, gibst du jemandem eine dritte Aktion, egal wo er ist.' },
  };
  return { LISTE, TEXTE };
});
