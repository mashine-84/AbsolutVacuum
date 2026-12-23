// Spielregeln des Mocks: ein ausgewürfeltes Deck (public/schiff.js), 5 Rollen, 6 Missionen, Alien, 3 Defekte.
// Läuft auf dem Server (Node) und in der Vorschau direkt im Browser. Kennt weder Netzwerk noch Bildschirm:
// herein kommen Befehle (befehl), heraus gehen Ansichten (ansichtTV, ansichtHandy).
// Geheimes (Bewegung nebenan, Scanner) steht nur in ansichtHandy des jeweiligen Spielers.
(function (root, fabrik) {
  if (typeof module === 'object' && module.exports) module.exports = fabrik(require('./schiff.js'), require('./ausruestung.js'), require('./basis.js'), require('./faehigkeiten.js'));
  else root.Spiel = fabrik(root.Schiff, root.Ausruestung, root.Basis, root.Faehigkeiten);
})(typeof self !== 'undefined' ? self : this, function (Schiff, Ausruestung, Basis, Faehigkeiten) {
  'use strict';
  const { DINGE, eignung } = Ausruestung;

  // Jede Figur hat einen festen Nachnamen, eine ganz leicht verfremdete Spirituosenmarke. Spieler wählen nur den Rufnamen. Im Spiel verliert niemand ein Wort darüber.
  // Captain ist keine Klasse, sondern ein Amt: Einer aus dem Trupp hat es zusätzlich zu seiner Klasse (siehe captain()).
  const ROLLEN = {
    techniker: { name: 'Techniker', nach: 'Denials', kurz: 'Behebt einen Defekt mit einer Aktion' },
    schuetze: { name: 'Schütze', nach: 'Scream', kurz: 'Schießt auch in den Nachbarraum' },
    sanitaeter: { name: 'Sanitäter', nach: 'Hendrips', kurz: 'Trinkt 1 Strich, jemand füllt 2 auf' },
    panzer: { name: 'Panzer', nach: 'Smirnuff', kurz: 'Zieht das Alien an und fängt Treffer ab' },
    funker: { name: 'Funker', nach: 'Morgue', kurz: 'Gibt jemandem im Raum eine dritte Aktion' },
  };
  const DEFEKTE = { riss: 'Hüllenriss', strom: 'Stromausfall', rohr: 'Rohrbruch' };
  // ---------- Missionen ----------
  // n: Namen der Orte, o: ihre Räume, s: das Schiff. Wo eine Mission spielt, würfelt public/schiff.js aus.
  // Schritte: holen (ding aus orte nach …; wo es liegt, kann unbekannt sein), arbeit (tat an orten, je n Mal), hebel (beide in derselben Runde), flucht (alle, die stehen, nach …)
  const MISSIONEN = {
    bergung: { name: 'Bergung', gefahr: 1, kurz: () => 'Holt den Energiekern aus der Kernkammer und bringt ihn zum Aufzug.', sonder: 'Keine Sonderregel. Gut zum Kennenlernen.', sieg: 'Kern geborgen',
      schritte: (o, s) => [{ art: 'holen', ding: 'kern', was: 'Energiekern', orte: o, nach: s.aufzug, text: 'Energiekern zum Aufzug' }] },
    reserve: { name: 'Eiserne Reserve', gefahr: 1, kurz: n => `Drei Vorratskisten: ${n[0]}, ${n[1]} und ${n[2]}. Bringt sie zum Aufzug.`, sonder: 'Jede gerettete Kiste füllt das Fass um 2. Jeder trägt nur eine.', sieg: 'Vorräte gerettet',
      schritte: (o, s) => [{ art: 'holen', ding: 'kiste', was: 'Vorratskiste', orte: o, nach: s.aufzug, text: 'Vorratskisten zum Aufzug', fass: 2 }] },
    letzter: { name: 'Der letzte Mann', gefahr: 2, kurz: () => 'Flameson, der Schiffskoch, lebt noch. Findet ihn und bringt ihn zur Schleuse.', sonder: 'Wo er steckt, weiß niemand. Er hat Angst und macht jede Runde 1 Lärm.', sieg: 'Flameson ist gerettet',
      schritte: (o, s) => [{ art: 'holen', ding: 'mensch', was: 'Flameson', orte: o, einer: true, nach: s.start, text: 'Flameson zur Schleuse' }] },
    notstrom: { name: 'Licht aus', gefahr: 2, kurz: n => `Zwei Hebel: ${n[0]} und ${n[1]}. Zieht beide in derselben Runde. Dann alle zum Aufzug.`, sonder: 'Bis beide Hebel gezogen sind, bleibt es an Bord dunkel.', sieg: 'Das Licht brennt wieder',
      schritte: (o, s) => [{ art: 'hebel', orte: o, tat: 'Hebel ziehen', text: 'Beide Hebel in einer Runde' }, { art: 'flucht', nach: s.aufzug, text: 'Alle zum Aufzug' }] },
    verschrotten: { name: 'Verschrotten', gefahr: 3, kurz: n => `Drei Sprengladungen: ${n[0]}, ${n[1]} und ${n[2]}. Dann alle zurück zur Schleuse.`, sonder: 'Nach der letzten Ladung verliert die Hülle jede Runde 2 mehr.', sieg: 'Rechtzeitig raus', huelle: 2,
      schritte: (o, s) => [{ art: 'arbeit', orte: o, n: 1, tat: 'Ladung legen', ding: 'ladung', text: 'Sprengladungen legen' }, { art: 'flucht', nach: s.start, text: 'Alle zur Schleuse' }] },
    quarantaene: { name: 'Quarantäne', gefahr: 3, kurz: () => 'Verbrennt das Gelege in der Brutkammer. Dann alle zum Aufzug.', sonder: 'Vier Mal verbrennen, jedes Mal 2 Lärm. Das Alien wohnt dort.', sieg: 'Das Gelege ist Asche',
      schritte: (o, s) => [{ art: 'arbeit', orte: o, n: 4, tat: 'Eier verbrennen', laerm: 2, text: 'Gelege verbrennen' }, { art: 'flucht', nach: s.aufzug, text: 'Alle zum Aufzug' }] },
  };
  const LAERM = { reparieren: 1, angreifen: 2, prost: 4, granate: 3, flicken: 1 };
  const BOTNAMEN = ['Mika', 'Toni', 'Kim', 'Robin', 'Alex'];

  // Zahlen zum Ausprobieren. Schaden und Tempo entsprechen Deck 2 (Jäger), weil der Mock nur ein Deck hat.
  const WERTE = { striche: 10, fassJe: 5, huelle: 20, alienSchaden: 2, alienJeMarine: 2, alienTempo: 2, nachMax: 10, planenMs: 60000, wahlMs: 60000, ruestMs: 90000, karten: 3, flicken: 4, rettung: 3 };

  const SPRUECHE = {
    start: ['Willkommen an Bord. Bitte beachten Sie, dass sich derzeit kein Personal um Sie kümmern kann.', 'Willkommen an Bord. Die Zahl der Rettungswesten entspricht der Zahl der Passagiere von gestern.'],
    riss: ['Dieser Bereich verfügt jetzt über Frischluftzufuhr. Bitte halten Sie den Atem an.', 'Eine Außenwand wurde soeben zur Aussicht.', 'Es zieht. Wir bitten, das zu entschuldigen.'],
    strom: ['Wir sparen Energie. Danke, dass Sie mitmachen.', 'Die Beleuchtung macht Pause. Sie hat lange durchgehalten.', 'Zu Ihrer Sicherheit sehen Sie jetzt weniger.'],
    rohr: ['Ein Teil des Vorrats befindet sich jetzt auf dem Fußboden.', 'Die Leitung gibt nach. Ein Beispiel für uns alle.', 'Es tropft. Bitte stellen Sie nichts darunter, das Sie behalten möchten.'],
    treffer: ['Ihr Anzug verliert Flüssigkeit. Bitte bewahren Sie Ruhe und schlucken Sie.', 'Ein Leck wurde festgestellt. Es ist Ihres.', 'Ihr Anzug hat jetzt eine zusätzliche Öffnung.', 'Wir haben den Vorfall als Berührung vermerkt.'],
    ko: ['Ihre Schicht wurde vorzeitig beendet. Der Urlaubsanspruch verfällt.', 'Ein Mitarbeiter hat sich hingelegt. Das wird vom Lohn abgezogen.'],
    fass: ['Der Vorrat neigt sich dem Ende. Die Stimmung vermutlich auch.'],
    repariert: ['Der Schaden ist behoben. Niemand muss davon erfahren.', 'Danke. Die Wartung war erst für nächstes Jahr vorgesehen.'],
    vertrieben: ['Der Gast hat den Raum verlassen. Er hat keine Bewertung hinterlassen.', 'Es ist jetzt in der Lüftung. Bitte atmen Sie sparsam.'],
    wahl: ['Es liegen Aufträge vor. Der Captain möge sich für einen entscheiden. Die anderen bleiben liegen.', 'Bitte wählen Sie eine Tätigkeit. Keine davon ist versichert.'],
    ruesten: ['Die Waffenkammer ist geöffnet. Bitte bringen Sie alles zurück, auch sich selbst.', 'Ausgabe von Dienstgerät. Der Empfang ist mit Ihrem Leben zu quittieren.'],
    kern: ['Sie tragen nun einen Energiekern. Bitte nicht fallen lassen. Wirklich nicht.'],
    kiste: ['Die Mitnahme von Bordverpflegung ist untersagt. Wir sehen kurz weg.'],
    mensch: ['Ein Mitarbeiter wurde gefunden. Seine Überstunden verfallen zum Monatsende.'],
    ladung: ['Dieser Gegenstand gehört nicht zur Ausstattung. Bitte treten Sie zurück. Weiter.'],
    letzteladung: ['Alle Ladungen sind platziert. Wir bitten um zügiges Verlassen der Wirklichkeit.'],
    feuer: ['Offenes Feuer ist an Bord nicht gestattet. In diesem Fall machen wir eine Ausnahme.'],
    hebel: ['Die Beleuchtung ist zurück. Manches hätten Sie lieber nicht gesehen.'],
    sieg: ['Deck abgeschlossen. Bitte bewerten Sie Ihren Aufenthalt.'],
    huelle: ['Die Hülle ist keine mehr. Wir danken für Ihre Reise mit uns.'],
    alleKo: ['Es sind keine Fahrgäste mehr ansprechbar. Das Bordprogramm entfällt.'],
  };

  const ABBRUCH = {};

  class Spiel {
    // basis: gespeicherter Stand des Bergungsschiffs, speichere: bekommt ihn nach jeder Änderung
    constructor({ beiAenderung = () => {}, tempo = 1, zufall = Math.random, basis = null, speichere = () => {} } = {}) {
      this.basis = Basis.pruefe(basis); this.speichere = speichere;
      this.melde = beiAenderung; this.tempo = tempo; this.zufall = zufall;
      this.lauf = 0; this.nr = 0; this.stapel = [];   // Missionsdeck: gespielte Karten kommen erst wieder, wenn alle durch sind
      this.marines = []; this.bots = true; this.captainId = null;
      this.zuruecksetzen();
    }

    zuruecksetzen() {
      this.lauf++;                      // bricht einen laufenden Ablauf ab
      this.warter = null;
      this.phase = 'lobby'; this.runde = 0; this.ende = null; this.szene = ''; this.spruch = ''; this.frist = 0;
      this.marines = this.marines.filter(m => !m.bot);
      this.baueSchiff(Schiff.wuerfle(this.zufall));   // jede Partie ein neues Schiff
      this.marines.forEach(m => this.frisch(m));
      this.alien = { raum: this.schiff.brut, leben: 0, weg: 0, wach: false };
      this.fass = this.fassMax = 0; this.huelle = WERTE.huelle;
      this.defekte = {}; this.laerm = {}; this.entdeckt = new Set([this.schiff.start]);
      this.mission = null; this.missionId = null; this.wahl = null; this.stufe = 0; this.dinge = []; this.rest = {}; this.gezogen = new Set(); this.lagerLeer = new Set(); this.funde = {}; this.lager = null; this.lohn = null; this.flicken = 0; this.gerettet = 0; this.stille = new Set(); this.dicht = new Set();
      this.wurf = null; this.prost = null; this.treffer = null; this.geraeusch = null; this.gesagt = {}; this.gewarnt = new Set();
      this.melde();
    }
    baueSchiff(schiff) {
      const karte = Schiff.lies(schiff); this.schiff = schiff; this.nachbarn = karte.nachbarn; this.raumName = karte.name; this.missionen = {};
      Object.entries(MISSIONEN).forEach(([id, m]) => { const o = schiff.orte[id]; this.missionen[id] = { ...m, kurz: m.kurz(o.map(karte.name)), schritte: m.schritte(o, schiff) }; });
    }
    // Was ein Gerät vom Schiff wissen darf: den Umriss immer, Namen und Türen nur von bekannten Räumen
    karte(benannt, tueren) {
      const s = this.schiff; return { start: s.start, raeume: s.raeume.map(r => (benannt.has(r.id) ? r : { id: r.id, x: r.x, y: r.y })), kanten: s.kanten.filter(([a, b]) => tueren.has(a) || tueren.has(b)) };
    }
    frisch(m) { Object.assign(m, { raum: this.schiff.start, glas: WERTE.striche, echt: WERTE.striche, nach: 0, ko: false, plan: [], fertig: false, schutz: false, aktionen: 2, extra: false, waffe: null, geraet: null, faehig: [], treffer: 0 }); }

    // ---------- Hilfen ----------
    eins(liste) { return liste[Math.floor(this.zufall() * liste.length)]; }
    sage(art) {
      const alle = SPRUECHE[art], schon = this.gesagt[art] || (this.gesagt[art] = []);
      const frei = alle.filter(s => !schon.includes(s));
      if (!frei.length) return;         // kein Spruch zweimal am Abend, dann lieber still
      const s = this.eins(frei); schon.push(s); this.spruch = s;
    }
    // Wer zuerst beitritt, ist Captain. In der Lobby kann er das Amt abgeben. Bots sind es nie.
    captain() { return this.marines.find(m => m.id === this.captainId && !m.bot) || this.marines.find(m => !m.bot) || null; }
    istLager(raum) { return this.schiff.raeume.some(r => r.id === raum && r.art === 'lager'); }
    // ---------- Fähigkeiten (Texte in public/faehigkeiten.js) ----------
    kann(m, id) { return m.faehig.some(f => f.id === id && f.n !== 0); }
    nutze(m, id) { m.faehig.find(f => f.id === id).n--; }
    zurWahl(m) { return Faehigkeiten.LISTE[m.rolle].slice(0, Basis.training(this.basis).wahl); }
    waehleFaehigkeit(m, id) {           // antippen wählt, noch einmal antippen wählt ab. Ist kein Platz mehr, weicht die älteste.
      if (!this.zurWahl(m).includes(id)) return;
      if (m.faehig.some(f => f.id === id)) m.faehig = m.faehig.filter(f => f.id !== id);
      else m.faehig = [...m.faehig, { id, n: Faehigkeiten.TEXTE[id].n }].slice(-Basis.training(this.basis).plaetze);
    }
    erreicht(m, raum, id) { return raum === m.raum || (this.kann(m, id) && this.nachbarn[m.raum].includes(raum)); }   // id: Fähigkeit, die in den Nachbarraum reicht
    rettungKostet(m) { const st = this.basis.stufen.kranken; return Math.max(1, (st >= 2 || (st && !this.gerettet) ? 1 : WERTE.rettung) - (this.kann(m, 'notfall') ? 1 : 0)); }
    // ---------- Ausrüstung (Tabelle in public/ausruestung.js) ----------
    hat(m, art) { const d = DINGE[art], x = m[d.platz]; return x && x.art === art ? eignung(art, m.rolle) : null; }   // 'gut', 'malus' oder null
    verbrauche(m, art) { m.geraet.n -= this.hat(m, art) === 'malus' ? 2 : 1; if (m.geraet.n <= 0) m.geraet = null; }
    trefferAb(m) { return (m.waffe && this.hat(m, m.waffe.art) === 'malus' ? 5 : this.hat(m, 'flammen') ? 3 : 4) - (this.kann(m, 'zielrohr') ? 1 : 0); }
    laermVon(m, tat) {
      if (tat === 'angreifen' || tat === 'fernschuss') return (this.hat(m, 'bolzen') ? 1 : LAERM.angreifen + (this.hat(m, 'schrot') || this.hat(m, 'flammen') ? 1 : 0)) - (this.kann(m, 'daempfer') ? 1 : 0);
      if (tat === 'reparieren') return this.hat(m, 'schweiss') || this.kann(m, 'leise') ? 0 : LAERM.reparieren;
      return LAERM[tat] || 0;
    }
    // Funde liegen in beliebigen Räumen, höchstens einer je Raum. Es kommt nur vor, was jemand aus dem Trupp ohne Nachteil tragen kann.
    verteileFunde() {
      const mische = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.zufall() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
      const orte = mische(this.schiff.raeume.map(r => r.id).filter(r => r !== this.schiff.start && r !== this.schiff.aufzug)), arten = mische(Object.keys(DINGE).filter(d => this.marines.some(m => eignung(d, m.rolle) === 'gut')));
      this.funde = {}; arten.slice(0, this.marines.length + 2).forEach((art, i) => { this.funde[orte[i]] = { art, n: DINGE[art].n || 0 }; });
    }
    nimmFund(m) {                       // was auf dem Platz war, bleibt dafür liegen
      const f = this.funde[m.raum]; if (!f || eignung(f.art, m.rolle) === 'nie') return false;
      const platz = DINGE[f.art].platz, alt = m[platz]; m[platz] = f; if (alt) this.funde[m.raum] = alt; else delete this.funde[m.raum];
      this.szene = `${m.name} nimmt: ${DINGE[f.art].name}`; return true;
    }
    lebende() { return this.marines.filter(m => !m.ko); }
    warte(ms) {
      const lauf = this.lauf;
      this.melde();
      return new Promise((ok, nein) => setTimeout(() => (lauf === this.lauf ? ok() : nein(ABBRUCH)), ms * this.tempo));
    }
    // wartet, bis bedingung() stimmt, höchstens ms
    warteAuf(bedingung, ms) {
      const lauf = this.lauf;
      this.frist = Date.now() + ms;
      return new Promise((ok, nein) => {
        let uhr;
        const schluss = () => { clearTimeout(uhr); this.warter = null; this.frist = 0; if (lauf === this.lauf) ok(); else nein(ABBRUCH); };
        uhr = setTimeout(schluss, ms);
        this.warter = () => { if (bedingung()) schluss(); };
        this.melde();
        this.warter();
      });
    }
    weg(von, nach) {                    // kürzester Weg (Breitensuche), ohne den Startraum
      const her = { [von]: null }, offen = [von];
      while (offen.length) {
        const r = offen.shift();
        if (r === nach) { const w = []; for (let x = r; x !== von; x = her[x]) w.unshift(x); return w; }
        this.nachbarn[r].forEach(n => { if (!(n in her)) { her[n] = r; offen.push(n); } });
      }
      return [];
    }
    alienLeben() { return WERTE.alienJeMarine * this.marines.length + Basis.bedrohung(this.basis); }
    alienDa() { return this.alien.wach && !this.alien.weg; }
    alienSichtbar() { return this.alienDa() && this.lebende().some(m => m.raum === this.alien.raum); }
    naehe() {                           // Abstand des Aliens zum nächsten Marine, 9 = nicht da
      if (!this.alienDa()) return 9;
      return Math.min(9, ...this.lebende().map(m => this.weg(this.alien.raum, m.raum).length));
    }
    macheLaerm(raum, wieviel) { if (!wieviel || this.stille.has(raum)) return; this.laerm[raum] = (this.laerm[raum] || 0) + wieviel; }
    verliere(m, n) {
      m.glas = Math.max(0, m.glas - n);
      if (!m.glas && !m.ko) {
        m.ko = true; m.plan = [];
        this.dinge.forEach(d => { if (d.traeger === m.id) { d.traeger = null; d.raum = m.raum; } });
        this.sage('ko');
      }
    }
    fuelle(m, n) {
      const k = Math.max(0, Math.min(n, WERTE.striche - m.glas, WERTE.nachMax - m.nach));
      m.glas += k; m.nach += k; return k;
    }

    // ---------- Befehle vom Handy ----------
    befehl(id, b) {
      const m = this.marines.find(x => x.id === id);
      if (b.art === 'beitreten') {
        if (m) return { id: m.id };
        if (this.phase !== 'lobby') return { fehler: 'Die Partie läuft schon. Warte auf die nächste.' };
        if (this.marines.length >= 5) return { fehler: 'Im Mock sind alle fünf Plätze belegt.' };
        const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 12);
        if (!name) return { fehler: 'Bitte gib einen Rufnamen ein.' };
        const frei = Object.keys(ROLLEN).filter(r => !this.marines.some(x => x.rolle === r));
        const neu = { id: b.neueId || 'm' + (++this.nr), name, rolle: frei.includes(b.rolle) ? b.rolle : frei[0] };
        this.frisch(neu); this.marines.push(neu); this.melde();
        return { id: neu.id };
      }
      if (!m) return { fehler: 'Bitte neu beitreten.' };
      if (b.art === 'verlassen' && this.phase === 'lobby') this.marines = this.marines.filter(x => x !== m);
      else if (b.art === 'rolle' && this.phase === 'lobby' && ROLLEN[b.rolle] && !this.marines.some(x => x.rolle === b.rolle)) m.rolle = b.rolle;
      else if (b.art === 'bots' && this.phase === 'lobby') this.bots = !!b.an;
      else if (b.art === 'captain' && this.phase === 'lobby' && this.captain() === m && this.marines.some(x => x.id === b.an && !x.bot)) this.captainId = b.an;
      // Der Captain baut das Schiff mit dem Bergegut aller aus
      else if (b.art === 'ausbauen' && this.phase === 'lobby' && this.captain() === m) {
        const n = Basis.naechste(this.basis, b.raum); if (!n || n.kosten > this.basis.gut) return {};
        this.basis.gut -= n.kosten; this.basis.stufen[b.raum]++; this.szene = `${Basis.RAEUME[b.raum].name}: Stufe ${this.basis.stufen[b.raum]}`; this.speichere(this.basis);
      }
      else if (b.art === 'aussortieren' && this.phase === 'lobby' && this.captain() === m && this.basis.regal.includes(b.ding)) { this.basis.regal = this.basis.regal.filter(x => x !== b.ding); this.speichere(this.basis); }
      else if (b.art === 'neuekampagne' && this.phase === 'lobby' && this.captain() === m) { this.basis = Basis.neu(); this.szene = ''; this.speichere(this.basis); }
      else if (b.art === 'ruesten' && this.phase === 'ausruesten' && !m.fertig && ['waffe', 'geraet'].includes(b.platz)) this.rueste(m, b.platz, b.ding);
      else if (b.art === 'faehigkeit' && this.phase === 'ausruesten' && !m.fertig) this.waehleFaehigkeit(m, b.id2);
      else if (b.art === 'bereit' && this.phase === 'ausruesten') m.fertig = !!b.an;
      else if (b.art === 'start' && this.phase === 'lobby') { this.starte(); return {}; }
      else if (b.art === 'stimme' && this.phase === 'mission' && this.wahl.karten.includes(b.karte)) this.wahl.stimmen[id] = b.karte;
      else if (b.art === 'mission' && this.phase === 'mission' && this.wahl.chef === id && this.wahl.karten.includes(b.karte)) this.wahl.fest = b.karte;
      else if (b.art === 'nochmal' && this.phase === 'ende') { this.zuruecksetzen(); return {}; }
      else if (b.art === 'plan' && this.phase === 'planen' && !m.ko) { m.plan = this.pruefePlan(m, b.plan); m.fertig = !!b.fertig; }
      else if (b.art === 'plan' && this.phase === 'planen' && this.kann(m, 'letzter')) m.plan = this.pruefePlan(m, b.plan).filter(a => a.art === 'befehl').slice(0, 1);   // k.o., aber der Funk geht noch
      // Abgeben und Weitergeben kosten keine Aktion, gehen aber nur beim Planen
      else if (b.art === 'ablegen' && this.phase === 'planen' && !m.ko && ['waffe', 'geraet'].includes(b.platz) && m[b.platz] && !this.funde[m.raum]) { this.funde[m.raum] = m[b.platz]; m[b.platz] = null; }
      else if (b.art === 'geben' && this.phase === 'planen' && !m.ko && ['waffe', 'geraet'].includes(b.platz) && m[b.platz]) {
        const z = this.marines.find(x => x.id === b.an); if (!z || z === m || z.ko || z.raum !== m.raum || z[b.platz] || eignung(m[b.platz].art, z.rolle) === 'nie') return {};
        z[b.platz] = m[b.platz]; m[b.platz] = null;
      }
      else if (b.art === 'wuerfeln' && this.wurf && this.wurf.id === id && !this.wurf.wert) this.wurf.wert = 1 + Math.floor(this.zufall() * 6);
      else if (b.art === 'ueberladen' && this.wurf && this.wurf.id === id && this.wurf.frage) this.wurf.antwort = 'ja';
      else if (b.art === 'lassen' && this.wurf && this.wurf.id === id && this.wurf.frage) this.wurf.antwort = 'nein';
      else if (b.art === 'prost' && this.prost && this.prost.ids.includes(id) && !this.prost.getippt[id] && Date.now() > this.prost.los - 400) this.prost.getippt[id] = Date.now();
      else if (b.art === 'dicht' && this.phase === 'leck') m.echt = m.glas;
      else return {};
      this.melde();
      if (this.warter) this.warter();
      return {};
    }
    pruefePlan(m, plan) {
      const erlaubt = ['bewegen', 'angreifen', 'reparieren', 'nachtanken', 'sammeln', 'retten', 'prost', 'granate', 'tank', 'flicken'];
      ['rammen', 'stille'].forEach(f => { if (this.kann(m, f)) erlaubt.push(f); });
      if (m.rolle === 'schuetze') erlaubt.push('fernschuss');
      if (m.rolle === 'sanitaeter') erlaubt.push('heilen');
      if (m.rolle === 'panzer') erlaubt.push('schutz');
      if (m.rolle === 'funker') erlaubt.push('befehl');
      return (Array.isArray(plan) ? plan : []).slice(0, m.aktionen).filter(a => a && erlaubt.includes(a.art))
        .map(a => ({ art: a.art, ziel: a.ziel ? String(a.ziel).slice(0, 12) : null }));
    }

    // ---------- Ablauf ----------
    starte() {
      if (this.bots) for (let i = 0; this.marines.length < 3 && i < BOTNAMEN.length; i++) {
        const rolle = Object.keys(ROLLEN).find(r => !this.marines.some(x => x.rolle === r));
        const b = { id: 'b' + i, name: BOTNAMEN[i], rolle, bot: true };
        this.frisch(b); this.marines.push(b);
      }
      this.fass = this.fassMax = WERTE.fassJe * this.marines.length;
      this.alien.leben = this.alienLeben();
      this.verteileFunde(); this.flicken = this.basis.stufen.werkstatt;
      this.partie().catch(e => { if (e !== ABBRUCH) console.error(e); });
    }
    async partie() {
      await this.waehleMission();
      await this.ausruesten();
      if (this.basis.stufen.funk >= 2) this.nachbarn[this.schiff.start].forEach(r => this.entdeckt.add(r));   // Funkraum: schon ausgekundschaftet
      this.phase = 'ansage'; this.sage('start'); this.szene = '';
      await this.warte(6500);
      while (!this.ende) {
        this.runde++;
        await this.planen();
        for (let k = 0; k < 3 && !this.ende; k++) await this.schritt(k);
        if (!this.ende) await this.gegner();
        if (!this.ende) await this.leck();
      }
      this.rechneAb();
      this.phase = 'ende'; this.szene = ''; this.melde();
    }
    // Vor der Mission holt sich jeder Startloot aus der Waffenkammer. Wie gut der ist, hängt an ihrer Stufe.
    async ausruesten() {
      this.lager = Basis.lager(this.basis, this.marines.length); this.phase = 'ausruesten'; this.szene = ''; this.spruch = ''; this.sage('ruesten');
      this.marines.forEach(m => { m.fertig = false; });
      const lauf = this.lauf; this.marines.filter(m => m.bot).forEach((m, i) => setTimeout(() => { if (lauf !== this.lauf || this.phase !== 'ausruesten') return; this.botRuesten(m); m.fertig = true; this.melde(); if (this.warter) this.warter(); }, (2500 + i * 1200) * this.tempo));
      await this.warteAuf(() => this.marines.every(m => m.fertig), WERTE.ruestMs);
      await this.warte(900); this.marines.forEach(m => { m.fertig = false; }); this.lager = null;
    }
    rueste(m, platz, id) {              // id aus dem Lager oder leer für „nichts“. Das bisherige Stück geht zurück.
      const x = id && this.lager.find(l => l.id === id); if (x && (DINGE[x.art].platz !== platz || eignung(x.art, m.rolle) === 'nie' || (!x.rest && !(m[platz] && m[platz].lager === id)))) return false;
      if (m[platz]) this.lager.find(l => l.id === m[platz].lager).rest++;
      m[platz] = x ? { art: x.art, n: DINGE[x.art].n || 0, lager: x.id } : null; if (x) x.rest--; return true;
    }
    botRuesten(m) { const w = this.zurWahl(m); if (w.length && !m.faehig.length) for (let i = 0; i < Basis.training(this.basis).plaetze; i++) { const f = w.filter(x => !m.faehig.some(y => y.id === x)); this.waehleFaehigkeit(m, this.eins(f)); }
      ['flammen', 'schrot', 'bolzen', 'schweiss', 'platte', 'tank', 'melder', 'granate'].forEach(art => { const p = DINGE[art].platz, x = this.lager.find(l => l.art === art && l.rest); if (!m[p] && x && eignung(art, m.rolle) === 'gut') this.rueste(m, p, x.id); }); }
    // Bergegut gibt es nur für Missionen, auch für verlorene. Was jemand bei einem Sieg vom Wrack mitbringt, kommt ins Regal, solange Platz ist.
    rechneAb() {
      const b = this.basis, sieg = this.ende === 'sieg', gut = sieg ? Basis.LOHN.sieg(this.mission.gefahr) : Basis.LOHN.niederlage, mit = [];
      if (sieg) this.lebende().forEach(m => [m.waffe, m.geraet].forEach(x => { if (x && !x.lager && !b.regal.includes(x.art) && b.regal.length < b.stufen.waffen) { b.regal.push(x.art); mit.push(x.art); } }));
      b.gut += gut; b.missionen++; if (sieg) b.siege++; this.lohn = { gut, mit }; this.speichere(b);
    }
    // Drei Karten ziehen, der Trupp stimmt ab, der Captain entscheidet.
    async waehleMission() {
      const anzahl = WERTE.karten + (this.basis.stufen.funk ? 1 : 0);
      if (this.stapel.length < anzahl) { const neu = Object.keys(MISSIONEN).filter(x => !this.stapel.includes(x)); for (let i = neu.length - 1; i > 0; i--) { const j = Math.floor(this.zufall() * (i + 1)); [neu[i], neu[j]] = [neu[j], neu[i]]; } this.stapel.push(...neu); }
      const karten = this.stapel.splice(0, anzahl), chef = this.captain();
      this.wahl = { karten, stimmen: {}, chef: chef.id, fest: null }; this.phase = 'mission'; this.szene = ''; this.sage('wahl');
      const lauf = this.lauf; this.marines.filter(m => m.bot).forEach((m, i) => setTimeout(() => { if (lauf === this.lauf && this.wahl) { this.wahl.stimmen[m.id] = this.eins(karten); this.melde(); } }, (2500 + i * 900) * this.tempo));
      await this.warteAuf(() => this.wahl.fest, WERTE.wahlMs);
      const id = this.wahl.fest || karten.slice().sort((x, y) => Object.values(this.wahl.stimmen).filter(s => s === y).length - Object.values(this.wahl.stimmen).filter(s => s === x).length)[0];
      this.wahl.fest = id; await this.warte(1500);
      this.stapel.push(...karten.filter(x => x !== id));      // nicht gewählte kommen unter den Stapel
      this.wahl = null; this.missionId = id; this.mission = this.missionen[id]; this.beginne(0);
    }
    beginne(stufe) {
      this.stufe = stufe; const s = this.mission.schritte[stufe]; if (!s) return;
      if (s.art === 'holen') this.dinge = (s.einer ? [this.eins(s.orte)] : s.orte).map(raum => ({ art: s.ding, was: s.was, raum, traeger: null, da: false }));
      if (s.art === 'arbeit') { this.rest = {}; s.orte.forEach(o => { this.rest[o] = s.n; }); }
    }
    schrittJetzt() { return this.mission && this.mission.schritte[this.stufe]; }
    // Räume, in denen jetzt etwas zu tun ist. id: Blick eines Marines (wer trägt, will zum Ablieferungsort)
    ziele(id) {
      const s = this.schrittJetzt(); if (!s) return [];
      if (s.art === 'flucht') return [s.nach];
      if (s.art === 'arbeit') return s.orte.filter(o => this.rest[o] > 0);
      if (s.art === 'hebel') return s.orte.filter(o => !this.gezogen.has(o));
      if (id && this.dinge.some(d => d.traeger === id)) return [s.nach];
      const offen = this.dinge.filter(d => !d.da && !d.traeger), wo = s.einer && offen.length && !this.entdeckt.has(offen[0].raum) ? s.orte.filter(o => !this.entdeckt.has(o)) : offen.map(d => d.raum);
      return [...new Set([...wo, ...(this.dinge.some(d => d.traeger) ? [s.nach] : [])])];
    }
    fortschritt() {
      return this.mission.schritte.map((s, i) => {
        let ist = 0, soll = 1; if (s.art === 'holen') { soll = s.einer ? 1 : s.orte.length; ist = this.dinge.filter(d => d.da).length; }
        if (s.art === 'arbeit') { soll = s.orte.length * s.n; ist = i === this.stufe ? soll - Object.values(this.rest).reduce((x, y) => x + y, 0) : 0; }
        if (s.art === 'hebel') { soll = 2; ist = this.gezogen.size; } if (s.art === 'flucht') { soll = Math.max(1, this.lebende().length); ist = i === this.stufe ? this.lebende().filter(m => m.raum === s.nach).length : 0; }
        if (i < this.stufe || this.ende === 'sieg') ist = soll; return { text: s.text, ist, soll, fertig: i < this.stufe || this.ende === 'sieg', aktiv: i === this.stufe && !this.ende };
      });
    }
    // Was „Sammeln“ in einem Raum bewirkt: { tat, was } oder null
    tunIn(raum, id) {
      const s = this.schrittJetzt(); if (!s) return null;
      if (s.art === 'holen' && this.dinge.some(d => d.raum === raum && !d.traeger && !d.da) && !this.dinge.some(d => d.traeger === id)) return { tat: 'Mitnehmen', was: s.was };
      if (s.art === 'arbeit' && this.rest[raum] > 0) return { tat: s.tat, was: s.n > 1 ? `noch ${this.rest[raum]}` : 'Auftrag' };
      if (s.art === 'hebel' && s.orte.includes(raum) && !this.gezogen.has(raum)) return { tat: s.tat, was: 'Auftrag' };
      return null;
    }
    fuehreAus(m) {
      const s = this.schrittJetzt(), t = this.tunIn(m.raum, m.id); if (!t) return false;
      if (s.art === 'holen') { const d = this.dinge.find(x => x.raum === m.raum && !x.traeger && !x.da); d.traeger = m.id; d.raum = null; this.szene = s.ding === 'mensch' ? `${m.name} nimmt Flameson mit` : `${m.name} trägt jetzt: ${s.was}`; this.sage(s.ding); }
      if (s.art === 'arbeit') { this.rest[m.raum]--; this.macheLaerm(m.raum, s.laerm || 1); this.szene = `${m.name}: ${s.tat}`; if (s.ding) this.dinge.push({ art: s.ding, raum: m.raum, traeger: null, da: true }); this.sage(s.ding || 'feuer'); }
      if (s.art === 'hebel') { this.gezogen.add(m.raum); this.macheLaerm(m.raum, 1); this.szene = `${m.name} zieht den Hebel`; }
      return true;
    }
    pruefeAuftrag() {                   // nach jeder Bewegung und jeder Tat
      const s = this.schrittJetzt(); if (!s || this.ende) return !!this.ende; let fertig = false;
      if (s.art === 'holen') { this.dinge.forEach(d => { const t = d.traeger && this.marines.find(m => m.id === d.traeger); if (t && t.raum === s.nach) { d.traeger = null; d.raum = s.nach; d.da = true; if (s.fass) { this.fass += s.fass; this.fassMax = Math.max(this.fassMax, this.fass); } } }); fertig = this.dinge.every(d => d.da); }
      if (s.art === 'arbeit') { fertig = !this.ziele().length; if (fertig && s.ding === 'ladung') this.sage('letzteladung'); }
      if (s.art === 'hebel') { fertig = s.orte.every(o => this.gezogen.has(o)); if (fertig) this.sage('hebel'); }
      if (s.art === 'flucht') fertig = this.lebende().length > 0 && this.lebende().every(m => m.raum === s.nach);
      if (!fertig) return false;
      if (this.stufe + 1 < this.mission.schritte.length) { this.beginne(this.stufe + 1); return this.pruefeAuftrag(); }
      this.ende = 'sieg'; this.sage('sieg'); return true;
    }
    async planen() {
      this.gezogen = new Set(); this.stille = new Set(); this.dicht = new Set(); this.alien.bleibt = false;
      this.phase = 'planen'; this.szene = ''; this.laerm = {}; this.treffer = null; this.geraeusch = null;
      this.marines.forEach(m => { m.plan = []; m.fertig = m.ko; m.schutz = false; m.aktionen = m.extra ? 3 : 2; m.extra = false; m.treffer = 0; });
      // Nur einer bekommt die Warnung aufs Handy, dazu jeder mit Bewegungsmelder. Ob er sie weitersagt, ist seine Sache.
      const nah = this.alienDa() ? this.lebende().filter(m => !m.bot && this.nachbarn[m.raum].includes(this.alien.raum)) : [];
      this.gewarnt = new Set(nah.filter(m => this.hat(m, 'melder')).map(m => m.id)); if (nah.length) this.gewarnt.add(this.eins(nah).id);
      const lauf = this.lauf;
      this.lebende().filter(m => m.bot).forEach((m, i) => setTimeout(() => {
        if (lauf !== this.lauf || this.phase !== 'planen') return;
        m.plan = this.botPlan(m); m.fertig = true; this.melde(); if (this.warter) this.warter();
      }, (1500 + i * 1100) * this.tempo));
      await this.warteAuf(() => this.marines.every(m => m.fertig), WERTE.planenMs);
      this.gewarnt = new Set();
    }
    async schritt(k) {
      this.phase = 'handeln';
      const tut = art => this.lebende().filter(m => m.plan[k] && m.plan[k].art === art);
      // Bots stoßen mit an, wenn ein Mensch im selben Raum das geplant hat
      const prostRaeume = tut('prost').map(m => m.raum);
      this.lebende().filter(m => m.bot && prostRaeume.includes(m.raum)).forEach(m => { m.plan[k] = { art: 'prost' }; });

      const gehen = tut('bewegen').filter(m => this.nachbarn[m.raum].includes(m.plan[k].ziel));
      if (gehen.length) {
        const neu = [];
        gehen.forEach(m => { m.raum = m.plan[k].ziel; if (!this.entdeckt.has(m.raum)) { this.entdeckt.add(m.raum); neu.push(this.raumName(m.raum)); } });
        this.szene = neu.length ? 'Entdeckt: ' + neu.join(', ') : 'Der Trupp bewegt sich';
        await this.warte(1500);
        if (this.pruefeAuftrag()) return;
      }
      for (const m of tut('schutz')) { m.schutz = true; this.szene = `${m.name} schlägt gegen die Wand und wartet`; await this.warte(1400); }
      for (const m of tut('stille')) { if (!this.kann(m, 'stille')) continue; this.nutze(m, 'stille'); this.stille.add(m.raum); delete this.laerm[m.raum]; this.szene = `Funkstille: ${this.raumName(m.raum)}`; await this.warte(1500); }
      for (const m of tut('rammen')) {
        const z = m.plan[k].ziel; if (!this.kann(m, 'rammen') || !this.alienDa() || this.alien.raum !== m.raum || !this.nachbarn[m.raum].includes(z)) { this.szene = `${m.name} rammt die Wand`; await this.warte(1200); continue; }
        this.nutze(m, 'rammen'); this.alien.raum = z; this.alien.bleibt = true; this.szene = `${m.name} rammt es aus dem Raum`; await this.warte(1800);
      }
      for (const m of tut('flicken')) {
        if (!this.flicken || this.huelle >= WERTE.huelle) continue;
        const n = Math.min(WERTE.flicken, WERTE.huelle - this.huelle); this.flicken--; this.huelle += n; this.macheLaerm(m.raum, LAERM.flicken); this.szene = `${m.name} flickt ${n} Hülle`; await this.warte(1600);
      }
      for (const m of tut('granate')) {
        const z = m.plan[k].ziel, e = this.hat(m, 'granate'), w = z && z in this.nachbarn ? this.weg(m.raum, z).length : 9; if (!e || !w || w > (e === 'malus' ? 1 : 2)) continue;
        m.geraet = null; this.macheLaerm(z, LAERM.granate); this.szene = `${m.name} wirft eine Lärmgranate: ${this.entdeckt.has(z) ? this.raumName(z) : 'ins Dunkel'}`; await this.warte(1700);
      }
      for (const m of tut('tank')) {
        const e = this.hat(m, 'tank'), n = e ? this.fuelle(m, e === 'malus' ? 1 : 2) : 0; if (!n) continue;
        m.geraet = null; this.szene = `${m.name} schließt den Ersatztank an: ${n === 1 ? '1 Strich' : n + ' Striche'}`; await this.warte(1500);
      }
      for (const m of tut('reparieren')) {
        const wo = m.plan[k].ziel && this.erreicht(m, m.plan[k].ziel, 'fernwartung') ? m.plan[k].ziel : m.raum, d = this.defekte[wo];
        if (!d) continue;
        if (this.kann(m, 'dicht')) this.dicht.add(wo);
        this.macheLaerm(m.raum, this.laermVon(m, 'reparieren'));
        d.rest -= m.rolle === 'techniker' || this.hat(m, 'schweiss') ? 2 : 1;
        if (this.hat(m, 'schweiss')) this.verbrauche(m, 'schweiss');
        if (d.rest <= 0) { delete this.defekte[wo]; this.sage('repariert'); }
        this.szene = d.rest <= 0 ? `${m.name} behebt: ${DEFEKTE[d.typ]}` : `${m.name} hat ${DEFEKTE[d.typ]} halb repariert`;
        await this.warte(1600);
      }
      for (const m of tut('sammeln')) {
        if (this.fuehreAus(m)) { await this.warte(1700); if (this.pruefeAuftrag()) return; continue; }
        if (this.nimmFund(m)) { await this.warte(1700); continue; }
        if (this.istLager(m.raum) && !this.lagerLeer.has(m.raum)) { this.lagerLeer.add(m.raum); this.fass += 2; this.fassMax = Math.max(this.fassMax, this.fass); this.szene = `${m.name} findet 2 Striche fürs Fass`; }
        else this.szene = `${m.name} findet nichts`;
        await this.warte(1500);
      }
      for (const m of this.marines.filter(x => x.plan[k] && x.plan[k].art === 'befehl' && (!x.ko || this.kann(x, 'letzter')))) {
        const z = this.marines.find(x => x.id === m.plan[k].ziel); if (!z || z === m || z.ko || !(m.ko || this.erreicht(m, z.raum, 'funkbefehl')) || z.extra) continue;
        z.extra = true; this.szene = `Befehl: ${z.name} hat nächste Runde drei Aktionen`; await this.warte(1500);
      }
      for (const m of tut('heilen')) {
        if (m.plan[k].ziel === 'zwei' && this.kann(m, 'verteilen') && m.glas >= 2) {
          const leute = this.lebende().filter(x => x !== m && this.erreicht(m, x.raum, 'schlauch') && x.glas < WERTE.striche && x.nach < WERTE.nachMax).sort((x, y) => x.glas - y.glas).slice(0, 2); leute.forEach(x => this.fuelle(x, 1));
          if (leute.length) { this.verliere(m, 1); this.szene = `${m.name} versorgt ${leute.map(x => x.name).join(' und ')}: je 1 Strich`; await this.warte(1500); } continue;
        }
        const z = this.marines.find(x => x.id === m.plan[k].ziel);
        if (!z || z === m || z.ko || !this.erreicht(m, z.raum, 'schlauch') || m.glas < 2) continue;
        const n = this.fuelle(z, 2);
        if (n) { this.verliere(m, 1); this.szene = `${m.name} versorgt ${z.name}: ${n} Striche`; await this.warte(1500); }
      }
      for (const m of tut('nachtanken')) {
        const n = this.fuelle(m, Math.min(2, this.fass)); this.fass -= n;
        this.szene = n ? `${m.name} tankt ${n === 1 ? '1 Strich' : n + ' Striche'} nach` : `${m.name} kann nicht nachtanken`;
        if (this.fass <= 3) this.sage('fass');
        await this.warte(1300);
      }
      for (const m of tut('retten')) {
        const z = this.marines.find(x => x.ko && x.raum === m.raum && x.nach + 3 <= WERTE.nachMax);
        const kostet = this.rettungKostet(m);
        if (!z || this.fass < kostet) { this.szene = z ? 'Zu wenig im Fass für eine Rettung' : `${m.name} findet niemanden`; await this.warte(1300); continue; }
        this.fass -= kostet; this.gerettet++; z.ko = false; z.glas = 3; z.nach += 3; this.szene = `${m.name} holt ${z.name} zurück`; await this.warte(1700);
      }
      for (const m of tut('angreifen')) await this.angriff(m, m.raum);
      for (const m of tut('fernschuss')) await this.angriff(m, m.plan[k].ziel);
      const orte = [...new Set(tut('prost').map(m => m.raum))];
      for (const r of orte) await this.anstossen(r, tut('prost').filter(m => m.raum === r));
    }
    async angriff(m, raum) {
      if (raum !== m.raum && !this.nachbarn[m.raum].includes(raum)) return;
      this.macheLaerm(m.raum, this.laermVon(m, 'angreifen'));
      if (!this.alienDa() || this.alien.raum !== raum) { this.szene = `${m.name} schießt ins Dunkel. Da war nichts.`; await this.warte(1500); return; }
      for (let versuch = 0; versuch < 2; versuch++) {
        this.phase = 'wurf'; this.szene = `${m.name} greift an`;
        this.wurf = { id: m.id, wert: 0, ab: this.trefferAb(m), frage: false, antwort: null };
        if (m.bot) { await this.warte(900); this.wurf.wert = 1 + Math.floor(this.zufall() * 6); }
        else { await this.warteAuf(() => this.wurf.wert, 12000); if (!this.wurf.wert) this.wurf.wert = 1 + Math.floor(this.zufall() * 6); }
        await this.warte(1500);         // Würfel rollt aus
        if (this.wurf.wert >= this.wurf.ab) {
          const s = (this.wurf.wert === 6 ? 2 : 1) + (this.hat(m, 'schrot') ? 1 : 0) + (m.treffer && this.kann(m, 'nachsetzen') ? 1 : 0); m.treffer++;
          this.alien.leben -= s; this.szene = `${this.wurf.wert === 6 ? 'Volltreffer' : 'Treffer'}, ${s} Schaden`;
          await this.warte(1300); break;
        }
        this.szene = 'Daneben';
        if (versuch || m.bot || m.glas < 2) { await this.warte(1200); break; }
        this.wurf.frage = true;
        await this.warteAuf(() => this.wurf.antwort, 8000);
        if (this.wurf.antwort !== 'ja') break;
        this.verliere(m, 1); this.szene = `${m.name} überlädt`;
      }
      this.wurf = null; this.phase = 'handeln';
      await this.vertreibenPruefen();
    }
    async anstossen(raum, leute) {
      if (!this.alienDa() || this.alien.raum !== raum) { this.szene = 'Ihr hebt die Gläser. Niemand ist da.'; await this.warte(1500); return; }
      this.phase = 'prost'; this.szene = 'Gläser heben';
      this.prost = { ids: leute.map(m => m.id), los: Date.now() + 4000, getippt: {}, ergebnis: null };
      const lauf = this.lauf, p = this.prost;
      leute.filter(m => m.bot).forEach(m => setTimeout(() => { if (lauf === this.lauf && this.prost === p) { p.getippt[m.id] = Date.now(); this.melde(); if (this.warter) this.warter(); } }, 4000 + 150 + this.zufall() * 400));
      await this.warteAuf(() => p.ids.every(i => p.getippt[i]), 6500);
      const t = p.ids.map(i => p.getippt[i]);
      p.ergebnis = t.every(Boolean) && Math.max(...t) - Math.min(...t) <= 1500 ? 'ja' : 'nein';
      leute.forEach(m => this.verliere(m, 1));
      this.macheLaerm(raum, LAERM.prost);
      if (p.ergebnis === 'ja') { this.alien.leben -= leute.length * 2; this.szene = `${leute.length * 2} Schaden`; }
      else this.szene = 'Nicht gleichzeitig. Kein Schaden.';
      await this.warte(2200);
      this.prost = null; this.phase = 'handeln';
      await this.vertreibenPruefen();
    }
    async vertreibenPruefen() {
      if (this.alien.leben > 0) return;
      this.alien.weg = 2; this.alien.leben = this.alienLeben();
      this.szene = 'Es flieht in die Lüftung'; this.sage('vertrieben');
      await this.warte(2200);
    }
    verlorenPruefen() {
      if (this.huelle <= 0) { this.ende = 'huelle'; this.sage('huelle'); }
      else if (!this.lebende().length) { this.ende = 'alleKo'; this.sage('alleKo'); }
      return !!this.ende;
    }
    zielDesAliens() {
      const da = this.lebende(), a = this.alien.raum;
      const lockt = da.find(m => m.schutz && (m.raum === a || this.nachbarn[a].includes(m.raum)));
      if (lockt) return lockt.raum;
      const max = Math.max(0, ...Object.values(this.laerm)), laut = Object.keys(this.laerm).filter(r => this.laerm[r] === max);
      if (max && laut.length === 1) return laut[0];
      return da.slice().sort((x, y) => y.glas - x.glas)[0].raum;
    }
    async gegner() {
      if (this.verlorenPruefen()) return;
      this.phase = 'gegner'; this.szene = ''; this.spruch = '';
      this.dinge.forEach(d => { if (d.art !== 'mensch' || d.da) return; const t = this.marines.find(m => m.id === d.traeger), r = t ? t.raum : d.raum; if (this.entdeckt.has(r)) this.macheLaerm(r, 1); });   // er hat Angst
      this.lebende().forEach(m => { if (this.hat(m, 'melder') === 'malus') this.macheLaerm(m.raum, 1); });
      const a = this.alien;
      if (!a.wach) { if (this.runde >= 1) a.wach = true; await this.warte(900); }
      else if (a.weg) {
        a.weg--;
        if (!a.weg) a.raum = this.eins(this.schiff.raeume.map(r => r.id).filter(r => this.lebende().every(m => this.weg(r, m.raum).length >= 2)).concat(this.schiff.brut));
        await this.warte(900);
      } else {
        await this.warte(1800);         // Stille
        const w = a.bleibt ? [] : this.weg(a.raum, this.zielDesAliens());
        for (const r of w.slice(0, WERTE.alienTempo)) { if (this.dicht.has(r)) { this.szene = 'Etwas schlägt gegen ein Schott'; await this.warte(1500); break; } a.raum = r; this.geraeusch = r; await this.warte(1100); if (this.lebende().some(m => m.raum === r)) break; }
        const opfer = this.lebende().filter(m => m.raum === a.raum).sort((x, y) => y.glas - x.glas);
        if (opfer.length) {
          const m = opfer.find(x => x.schutz) || opfer[0];
          const dick = this.kann(m, 'dickeplatte'), platte = !dick && this.hat(m, 'platte'), fest = !dick && m.schutz && this.kann(m, 'standfest'), n = dick ? 0 : Math.max(0, WERTE.alienSchaden - (platte ? 1 : 0) - (fest ? 1 : 0));
          if (dick) this.nutze(m, 'dickeplatte'); if (platte) this.verbrauche(m, 'platte');
          this.treffer = { id: m.id, n };
          this.szene = !n ? `${m.name} ist getroffen, aber der Anzug hält` : platte ? `${m.name} ist getroffen, die Platte fängt 1 ab` : `${m.name} ist getroffen`; if (n) this.sage('treffer'); this.verliere(m, n);
          await this.warte(2600); this.treffer = null;
        }
        this.geraeusch = null;
      }
      const offen = Object.entries(this.defekte), extra = this.mission.huelle && this.stufe ? this.mission.huelle : 0;
      if (offen.length || extra) {
        this.huelle = Math.max(0, this.huelle - offen.length - extra);
        const text = [`Hülle verliert ${offen.length + extra}`];
        if (offen.some(([, d]) => d.typ === 'rohr') && this.fass) { this.fass--; text.push('Fass verliert 1'); }
        offen.filter(([, d]) => d.typ === 'riss').forEach(([r]) => this.lebende().filter(m => m.raum === r).forEach(m => { this.verliere(m, 1); text.push(`${m.name} verliert 1 Strich`); }));
        this.szene = text.join(', '); await this.warte(2000);
      }
      if (this.runde % 2 === 1) {
        const typ = ['riss', 'strom', 'rohr'][((this.runde - 1) / 2) % 3];
        const orte = [...this.entdeckt].filter(r => !this.defekte[r] && r !== this.schiff.start);
        if (orte.length) {
          const r = this.eins(orte); this.defekte[r] = { typ, rest: 2 };
          this.szene = `${DEFEKTE[typ]}: ${this.raumName(r)}`; this.sage(typ);
          await this.warte(3200);
        }
      }
      this.verlorenPruefen();
    }
    async leck() {
      const offen = () => this.marines.filter(m => m.echt !== m.glas);
      if (!offen().length) return;
      this.phase = 'leck'; this.szene = 'Gläser angleichen';
      const lauf = this.lauf;
      offen().filter(m => m.bot).forEach((m, i) => setTimeout(() => { if (lauf === this.lauf) { m.echt = m.glas; this.melde(); if (this.warter) this.warter(); } }, (1600 + i * 700) * this.tempo));
      await this.warteAuf(() => !offen().length, 45000);
      this.marines.forEach(m => { m.echt = m.glas; });
      await this.warte(500);
    }

    // ---------- Bots ----------
    botPlan(m) {
      const plan = []; let hier = m.raum, glas = m.glas, fass = this.fass;
      const s = this.schrittJetzt(), mensch = this.lebende().find(x => !x.bot), nr = this.lebende().indexOf(m), traegt = this.dinge.some(x => x.traeger === m.id);
      const naechstes = () => { const z = this.ziele(m.id).slice().sort((x, y) => this.weg(hier, x).length - this.weg(hier, y).length); if (s && s.art === 'hebel') return s.orte.includes(hier) && !this.lebende().some((x, i) => i < nr && x.raum === hier) ? hier : s.orte.find(o => !this.lebende().some(x => x !== m && x.raum === o)) || s.orte[nr % 2]; return z.length ? z[s.art === 'arbeit' || s.art === 'holen' ? nr % z.length : 0] : null; };
      // Bots nehmen nur mit, was sie ohne Nachteil tragen und wofür der Platz frei ist
      const fund = r => { const f = this.entdeckt.has(r) && this.funde[r]; return f && eignung(f.art, m.rolle) === 'gut' && !m[DINGE[f.art].platz] && !plan.some(a => a.art === 'sammeln'); };
      for (let k = 0; k < m.aktionen; k++) {
        const d = this.defekte[hier];
        if (this.marines.some(x => x.ko && x.raum === hier && x.nach + 3 <= WERTE.nachMax) && fass >= this.rettungKostet(m)) { plan.push({ art: 'retten' }); fass -= this.rettungKostet(m); }
        else if (this.kann(m, 'rammen') && this.alienDa() && this.alien.raum === hier && !plan.some(a => a.art === 'rammen')) plan.push({ art: 'rammen', ziel: this.nachbarn[hier].slice().sort((x, y) => this.lebende().filter(q => q.raum === x).length - this.lebende().filter(q => q.raum === y).length)[0] });
        else if (this.flicken && this.huelle <= WERTE.huelle - 8 && nr === 0 && !plan.some(a => a.art === 'flicken')) plan.push({ art: 'flicken' });
        else if (!d && this.kann(m, 'fernwartung') && this.nachbarn[hier].some(x => this.defekte[x]) && !plan.some(a => a.art === 'reparieren')) plan.push({ art: 'reparieren', ziel: this.nachbarn[hier].find(x => this.defekte[x]) });
        else if (this.alienDa() && this.alien.raum === hier) plan.push({ art: m.rolle === 'panzer' && !k ? 'schutz' : 'angreifen' });
        else if (glas <= 4 && fass > 0 && m.nach < WERTE.nachMax) { plan.push({ art: 'nachtanken' }); glas += 2; fass -= 2; }
        else if (this.hat(m, 'tank') && glas <= 7 && m.nach < WERTE.nachMax && !plan.some(a => a.art === 'tank')) { plan.push({ art: 'tank' }); glas += 2; }
        else if (fund(hier) && !(s && s.art === 'flucht') && !this.tunIn(hier, m.id)) plan.push({ art: 'sammeln' });
        else if (d && !(s && s.art === 'flucht') && !(m.rolle === 'techniker' && plan.some(a => a.art === 'reparieren' && k))) plan.push({ art: 'reparieren' });
        else {
          // Der Techniker geht zu Defekten, die anderen folgen dem Auftrag
          const z = !traegt && m.rolle === 'techniker' && !(s && s.art === 'flucht') && Object.keys(this.defekte)[0] || naechstes() || (mensch && mensch.raum) || this.schiff.aufzug;
          const w = this.weg(hier, z);
          if (w.length) { plan.push({ art: 'bewegen', ziel: w[0] }); hier = w[0]; }
          else if (s && s.art === 'hebel' && !this.lebende().some(x => x !== m && s.orte.some(o => o !== hier && this.weg(x.raum, o).length <= 1))) break;   // erst ziehen, wenn der andere Hebel besetzt ist
          else if (this.tunIn(hier, m.id)) plan.push({ art: 'sammeln' });
          else if (fund(hier)) plan.push({ art: 'sammeln' });
          else if (m.rolle === 'funker' && this.lebende().some(x => x !== m && x.raum === hier && !x.extra)) plan.push({ art: 'befehl', ziel: this.lebende().find(x => x !== m && x.raum === hier && !x.extra).id });
          else if (m.rolle === 'panzer') plan.push({ art: 'schutz' });
        }
      }
      return plan;
    }

    // ---------- Ansichten ----------
    // In der Lobby, bei der Missionswahl und beim Ausrüsten ist der Trupp noch auf dem eigenen Schiff
    anBord() { return ['lobby', 'mission', 'ausruesten'].includes(this.phase); }
    gemeinsam() {
      const bord = this.anBord() ? () => (this.phase === 'ausruesten' ? 'b-waffen' : 'b-messe') : null;
      return { phase: this.phase, runde: this.runde, rest: this.frist ? Math.max(0, this.frist - Date.now()) : 0, szene: this.szene, ende: this.ende, bots: this.bots, basis: { ...Basis.blick(this.basis), lager: bord ? (this.lager || Basis.lager(this.basis, this.marines.length)).map(l => ({ ...l })) : null }, lohn: this.lohn, captain: (this.captain() || {}).id || null,
        fass: this.fass, fassMax: this.fassMax, huelle: this.huelle, huelleMax: WERTE.huelle,
        marines: this.marines.map(m => ({ id: m.id, name: m.name, rolle: m.rolle, raum: bord ? bord(m) : m.raum, glas: m.glas, echt: m.echt, ko: m.ko, fertig: m.fertig, bot: !!m.bot, traegt: (this.dinge.find(d => d.traeger === m.id) || {}).art || null, aktionen: m.aktionen, extra: m.extra, schutz: m.schutz, waffe: m.waffe && { ...m.waffe }, geraet: m.geraet && { ...m.geraet }, faehig: m.faehig.map(f => ({ ...f })) })), flicken: this.flicken,
        mission: this.mission && { id: this.missionId, name: this.mission.name, kurz: this.mission.kurz, sonder: this.mission.sonder, gefahr: this.mission.gefahr, sieg: this.mission.sieg, schritte: this.fortschritt() }, ziele: this.ende ? [] : this.ziele(),
        wahl: this.wahl && { chef: this.wahl.chef, fest: this.wahl.fest, karten: this.wahl.karten.map(k => ({ id: k, name: MISSIONEN[k].name, kurz: this.missionen[k].kurz, sonder: MISSIONEN[k].sonder, gefahr: MISSIONEN[k].gefahr, dafuer: this.marines.filter(m => this.wahl.stimmen[m.id] === k).map(m => m.name) })) },
        wurf: this.wurf && { ...this.wurf }, prost: this.prost && { ids: this.prost.ids, los: this.prost.los - Date.now(), da: Object.keys(this.prost.getippt), ergebnis: this.prost.ergebnis } };
    }
    geplanterLaerm() {
      const l = {};
      this.lebende().forEach(m => {
        let hier = m.raum;
        m.plan.forEach(a => {
          if (a.art === 'bewegen' && this.nachbarn[hier].includes(a.ziel)) hier = a.ziel;
          const n = this.laermVon(m, a.art), wo = a.art === 'granate' ? a.ziel : hier;
          if (n && (wo !== a.ziel || this.entdeckt.has(wo) || a.art !== 'granate')) l[wo] = (l[wo] || 0) + n;
        });
      });
      this.lebende().forEach(m => { if (this.hat(m, 'melder') === 'malus') l[m.raum] = (l[m.raum] || 0) + 1; });
      this.lebende().forEach(m => { let hier = m.raum; m.plan.forEach(a => { if (a.art === 'bewegen' && this.nachbarn[hier].includes(a.ziel)) hier = a.ziel; if (a.art === 'stille') delete l[hier]; }); });
      return l;
    }
    // Funde sieht man erst, wenn der Raum entdeckt ist, am Handy auch nebenan
    gesehen(raeume) { const f = {}; Object.entries(this.funde).forEach(([r, x]) => { if (raeume.has(r)) f[r] = { ...x }; }); return f; }
    ansichtTV() {
      if (this.anBord()) return { ...this.gemeinsam(), ziele: [], karte: Basis.karte(this.basis), hebel: [], funde: {}, spruch: this.spruch, entdeckt: Basis.offen(this.basis), defekte: {}, laerm: {}, dunkel: false, alien: null, naehe: 9, geraeusch: null, treffer: null, dinge: [], gezogen: [] };
      const defekte = {}; Object.entries(this.defekte).forEach(([r, d]) => { defekte[r] = d; });
      const hebel = this.missionId === 'notstrom' ? this.mission.schritte[0].orte.filter(r => this.entdeckt.has(r)) : [];
      return { ...this.gemeinsam(), karte: this.karte(new Set([...this.entdeckt, ...(this.ende ? [] : this.ziele())]), this.entdeckt), hebel, funde: this.gesehen(this.entdeckt), spruch: this.spruch, entdeckt: [...this.entdeckt], defekte, laerm: this.phase === 'planen' ? this.geplanterLaerm() : this.laerm,
        dunkel: Object.values(this.defekte).some(d => d.typ === 'strom') || (this.missionId === 'notstrom' && !this.stufe && this.phase !== 'ende'), alien: this.alienSichtbar() ? this.alien.raum : null, naehe: this.naehe(),
        geraeusch: this.geraeusch, treffer: this.treffer, dinge: this.dinge.filter(d => d.traeger || this.entdeckt.has(d.raum)).map(d => ({ ...d })), gezogen: [...this.gezogen] };
    }
    ansichtHandy(id) {
      const m = this.marines.find(x => x.id === id);
      const a = { ...this.gemeinsam(), ich: null, entdeckt: [...this.entdeckt], defekte: {}, tun: {}, funde: {}, vorrat: [], karte: this.karte(new Set(), new Set()) };
      if (a.wurf && a.wurf.id !== id) a.wurf = { id: a.wurf.id };
      if (!m) return a;
      // Scanner: Defekte in entdeckten Räumen und in den Räumen nebenan
      Object.entries(this.defekte).forEach(([r, d]) => { if (this.entdeckt.has(r) || this.nachbarn[m.raum].includes(r)) a.defekte[r] = d.typ; });
      a.ziele = this.ende ? [] : this.ziele(id);
      const nah = new Set([...this.entdeckt, ...this.nachbarn[m.raum]]); a.karte = this.karte(new Set([...nah, ...a.ziele]), nah);
      a.funde = this.gesehen(nah);
      a.vorrat = this.schiff.raeume.map(r => r.id).filter(r => nah.has(r) && this.istLager(r) && !this.lagerLeer.has(r));
      this.schiff.raeume.forEach(r => { const t = this.entdeckt.has(r.id) || this.nachbarn[m.raum].includes(r.id) || this.schrittJetzt() && !this.schrittJetzt().einer ? this.tunIn(r.id, id) : null; if (t) a.tun[r.id] = t; });
      a.ich = { ...a.marines.find(x => x.id === id), plan: m.plan, nach: m.nach, ab: this.trefferAb(m), fertig: m.fertig, rettung: this.rettungKostet(m), laerm: { angreifen: this.laermVon(m, 'angreifen'), reparieren: this.laermVon(m, 'reparieren') } };
      a.alienHier = this.alienDa() && this.alien.raum === m.raum;
      a.warnung = this.gewarnt.has(id);
      return a;
    }
  }
  return { Spiel, ROLLEN, DEFEKTE, MISSIONEN, WERTE };
});
