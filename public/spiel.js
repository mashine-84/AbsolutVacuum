// Spielregeln des Mocks: ein festes Deck, 4 Rollen, Alien, 3 Defekte.
// Läuft auf dem Server (Node) und in der Vorschau direkt im Browser. Kennt weder Netzwerk noch Bildschirm:
// herein kommen Befehle (befehl), heraus gehen Ansichten (ansichtTV, ansichtHandy).
// Geheimes (Bewegung nebenan, Scanner) steht nur in ansichtHandy des jeweiligen Spielers.
(function (root, fabrik) {
  if (typeof module === 'object' && module.exports) module.exports = fabrik();
  else root.Spiel = fabrik();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RAEUME = [
    { id: 'lager', name: 'Lager', x: 0, y: 0 }, { id: 'kuehl', name: 'Kühlraum', x: 1, y: 0 },
    { id: 'maschine', name: 'Maschinenraum', x: 2, y: 0 }, { id: 'brut', name: 'Brutkammer', x: 3, y: 0 },
    { id: 'schleuse', name: 'Schleuse', x: 0, y: 1 }, { id: 'gang', name: 'Hauptgang', x: 1, y: 1 },
    { id: 'bar', name: 'Bordbar', x: 2, y: 1 }, { id: 'aufzug', name: 'Aufzug', x: 3, y: 1 },
    { id: 'kranken', name: 'Krankenstation', x: 1, y: 2 }, { id: 'quartier', name: 'Quartiere', x: 2, y: 2 },
    { id: 'kern', name: 'Kernkammer', x: 3, y: 2 },
  ];
  const KANTEN = [['lager', 'schleuse'], ['lager', 'kuehl'], ['schleuse', 'gang'], ['kuehl', 'gang'], ['kuehl', 'maschine'],
    ['gang', 'bar'], ['gang', 'kranken'], ['maschine', 'bar'], ['maschine', 'brut'], ['bar', 'aufzug'], ['brut', 'aufzug'],
    ['kranken', 'quartier'], ['bar', 'quartier'], ['quartier', 'kern']];
  const NACHBARN = {};
  RAEUME.forEach(r => { NACHBARN[r.id] = []; });
  KANTEN.forEach(([a, b]) => { NACHBARN[a].push(b); NACHBARN[b].push(a); });
  const raumName = id => RAEUME.find(r => r.id === id).name;

  const ROLLEN = {
    techniker: { name: 'Techniker', kurz: 'Behebt einen Defekt mit einer Aktion' },
    schuetze: { name: 'Schütze', kurz: 'Schießt auch in den Nachbarraum' },
    sanitaeter: { name: 'Sanitäter', kurz: 'Trinkt 1 Strich, jemand füllt 2 auf' },
    panzer: { name: 'Panzer', kurz: 'Zieht das Alien an und fängt Treffer ab' },
  };
  const DEFEKTE = { riss: 'Hüllenriss', strom: 'Stromausfall', rohr: 'Rohrbruch' };
  const LAERM = { reparieren: 1, angreifen: 2, prost: 4 };
  const BOTNAMEN = ['Okafor', 'Brandt', 'Yilmaz', 'Sorel'];

  // Zahlen zum Ausprobieren. Schaden und Tempo entsprechen Deck 2 (Jäger), weil der Mock nur ein Deck hat.
  const WERTE = { striche: 10, fassJe: 5, huelle: 20, alienSchaden: 2, alienJeMarine: 2, alienTempo: 2, nachMax: 10, planenMs: 60000 };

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
    kern: ['Sie tragen nun einen Energiekern. Bitte nicht fallen lassen. Wirklich nicht.'],
    sieg: ['Deck abgeschlossen. Bitte bewerten Sie Ihren Aufenthalt.'],
    huelle: ['Die Hülle ist keine mehr. Wir danken für Ihre Reise mit uns.'],
    alleKo: ['Es sind keine Fahrgäste mehr ansprechbar. Das Bordprogramm entfällt.'],
  };

  const ABBRUCH = {};

  class Spiel {
    constructor({ beiAenderung = () => {}, tempo = 1, zufall = Math.random } = {}) {
      this.melde = beiAenderung; this.tempo = tempo; this.zufall = zufall;
      this.lauf = 0; this.nr = 0; this.marines = []; this.bots = true;
      this.zuruecksetzen();
    }

    zuruecksetzen() {
      this.lauf++;                      // bricht einen laufenden Ablauf ab
      this.warter = null;
      this.phase = 'lobby'; this.runde = 0; this.ende = null; this.szene = ''; this.spruch = ''; this.frist = 0;
      this.marines = this.marines.filter(m => !m.bot);
      this.marines.forEach(m => this.frisch(m));
      this.alien = { raum: 'brut', leben: 0, weg: 0, wach: false };
      this.fass = this.fassMax = 0; this.huelle = WERTE.huelle;
      this.defekte = {}; this.laerm = {}; this.entdeckt = new Set(['schleuse']);
      this.kern = { raum: 'kern', traeger: null }; this.lagerLeer = false;
      this.wurf = null; this.prost = null; this.treffer = null; this.geraeusch = null; this.gesagt = {}; this.gewarnt = null;
      this.melde();
    }
    frisch(m) { Object.assign(m, { raum: 'schleuse', glas: WERTE.striche, echt: WERTE.striche, nach: 0, ko: false, plan: [], fertig: false, schutz: false }); }

    // ---------- Hilfen ----------
    eins(liste) { return liste[Math.floor(this.zufall() * liste.length)]; }
    sage(art) {
      const alle = SPRUECHE[art], schon = this.gesagt[art] || (this.gesagt[art] = []);
      const frei = alle.filter(s => !schon.includes(s));
      if (!frei.length) return;         // kein Spruch zweimal am Abend, dann lieber still
      const s = this.eins(frei); schon.push(s); this.spruch = s;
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
        NACHBARN[r].forEach(n => { if (!(n in her)) { her[n] = r; offen.push(n); } });
      }
      return [];
    }
    alienDa() { return this.alien.wach && !this.alien.weg; }
    alienSichtbar() { return this.alienDa() && this.lebende().some(m => m.raum === this.alien.raum); }
    naehe() {                           // Abstand des Aliens zum nächsten Marine, 9 = nicht da
      if (!this.alienDa()) return 9;
      return Math.min(9, ...this.lebende().map(m => this.weg(this.alien.raum, m.raum).length));
    }
    macheLaerm(raum, wieviel) { this.laerm[raum] = (this.laerm[raum] || 0) + wieviel; }
    verliere(m, n) {
      m.glas = Math.max(0, m.glas - n);
      if (!m.glas && !m.ko) {
        m.ko = true; m.plan = [];
        if (this.kern.traeger === m.id) this.kern = { raum: m.raum, traeger: null };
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
        if (this.marines.length >= 4) return { fehler: 'Im Mock sind alle vier Plätze belegt.' };
        const name = String(b.name || '').replace(/\s+/g, ' ').trim().slice(0, 12);
        if (!name) return { fehler: 'Bitte gib einen Namen ein.' };
        const frei = Object.keys(ROLLEN).filter(r => !this.marines.some(x => x.rolle === r));
        const neu = { id: b.neueId || 'm' + (++this.nr), name, rolle: frei.includes(b.rolle) ? b.rolle : frei[0] };
        this.frisch(neu); this.marines.push(neu); this.melde();
        return { id: neu.id };
      }
      if (!m) return { fehler: 'Bitte neu beitreten.' };
      if (b.art === 'verlassen' && this.phase === 'lobby') this.marines = this.marines.filter(x => x !== m);
      else if (b.art === 'rolle' && this.phase === 'lobby' && ROLLEN[b.rolle] && !this.marines.some(x => x.rolle === b.rolle)) m.rolle = b.rolle;
      else if (b.art === 'bots' && this.phase === 'lobby') this.bots = !!b.an;
      else if (b.art === 'start' && this.phase === 'lobby') { this.starte(); return {}; }
      else if (b.art === 'nochmal' && this.phase === 'ende') { this.zuruecksetzen(); return {}; }
      else if (b.art === 'plan' && this.phase === 'planen' && !m.ko) { m.plan = this.pruefePlan(m, b.plan); m.fertig = !!b.fertig; }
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
      const erlaubt = ['bewegen', 'angreifen', 'reparieren', 'nachtanken', 'sammeln', 'retten', 'prost'];
      if (m.rolle === 'schuetze') erlaubt.push('fernschuss');
      if (m.rolle === 'sanitaeter') erlaubt.push('heilen');
      if (m.rolle === 'panzer') erlaubt.push('schutz');
      return (Array.isArray(plan) ? plan : []).slice(0, 2).filter(a => a && erlaubt.includes(a.art))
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
      this.alien.leben = WERTE.alienJeMarine * this.marines.length;
      this.partie().catch(e => { if (e !== ABBRUCH) console.error(e); });
    }
    async partie() {
      this.phase = 'ansage'; this.sage('start'); this.szene = 'Holt den Kern und bringt ihn zum Aufzug';
      await this.warte(5500);
      while (!this.ende) {
        this.runde++;
        await this.planen();
        for (let k = 0; k < 2 && !this.ende; k++) await this.schritt(k);
        if (!this.ende) await this.gegner();
        if (!this.ende) await this.leck();
      }
      this.phase = 'ende'; this.szene = ''; this.melde();
    }
    async planen() {
      this.phase = 'planen'; this.szene = ''; this.laerm = {}; this.treffer = null; this.geraeusch = null;
      this.marines.forEach(m => { m.plan = []; m.fertig = m.ko; m.schutz = false; });
      // Nur einer bekommt die Warnung aufs Handy. Ob er sie weitersagt, ist seine Sache.
      const nah = this.alienDa() ? this.lebende().filter(m => !m.bot && NACHBARN[m.raum].includes(this.alien.raum)) : [];
      this.gewarnt = nah.length ? this.eins(nah).id : null;
      const lauf = this.lauf;
      this.lebende().filter(m => m.bot).forEach((m, i) => setTimeout(() => {
        if (lauf !== this.lauf || this.phase !== 'planen') return;
        m.plan = this.botPlan(m); m.fertig = true; this.melde(); if (this.warter) this.warter();
      }, (1500 + i * 1100) * this.tempo));
      await this.warteAuf(() => this.marines.every(m => m.fertig), WERTE.planenMs);
      this.gewarnt = null;
    }
    async schritt(k) {
      this.phase = 'handeln';
      const tut = art => this.lebende().filter(m => m.plan[k] && m.plan[k].art === art);
      // Bots stoßen mit an, wenn ein Mensch im selben Raum das geplant hat
      const prostRaeume = tut('prost').map(m => m.raum);
      this.lebende().filter(m => m.bot && prostRaeume.includes(m.raum)).forEach(m => { m.plan[k] = { art: 'prost' }; });

      const gehen = tut('bewegen').filter(m => NACHBARN[m.raum].includes(m.plan[k].ziel));
      if (gehen.length) {
        const neu = [];
        gehen.forEach(m => { m.raum = m.plan[k].ziel; if (!this.entdeckt.has(m.raum)) { this.entdeckt.add(m.raum); neu.push(raumName(m.raum)); } });
        this.szene = neu.length ? 'Entdeckt: ' + neu.join(', ') : 'Der Trupp bewegt sich';
        await this.warte(1500);
        if (this.siegPruefen()) return;
      }
      for (const m of tut('schutz')) { m.schutz = true; this.szene = `${m.name} schlägt gegen die Wand und wartet`; await this.warte(1400); }
      for (const m of tut('reparieren')) {
        const d = this.defekte[m.raum];
        if (!d) continue;
        this.macheLaerm(m.raum, LAERM.reparieren);
        d.rest -= m.rolle === 'techniker' ? 2 : 1;
        if (d.rest <= 0) { delete this.defekte[m.raum]; this.sage('repariert'); }
        this.szene = d.rest <= 0 ? `${m.name} behebt: ${DEFEKTE[d.typ]}` : `${m.name} hat ${DEFEKTE[d.typ]} halb repariert`;
        await this.warte(1600);
      }
      for (const m of tut('sammeln')) {
        if (this.kern.raum && this.kern.raum === m.raum) { this.kern = { raum: null, traeger: m.id }; this.szene = `${m.name} trägt jetzt den Kern`; this.sage('kern'); }
        else if (m.raum === 'lager' && !this.lagerLeer) { this.lagerLeer = true; this.fass += 2; this.fassMax = Math.max(this.fassMax, this.fass); this.szene = `${m.name} findet 2 Striche fürs Fass`; }
        else this.szene = `${m.name} findet nichts`;
        await this.warte(1500);
      }
      for (const m of tut('heilen')) {
        const z = this.marines.find(x => x.id === m.plan[k].ziel);
        if (!z || z === m || z.ko || z.raum !== m.raum || m.glas < 2) continue;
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
        if (!z || this.fass < 3) { this.szene = z ? 'Zu wenig im Fass für eine Rettung' : `${m.name} findet niemanden`; await this.warte(1300); continue; }
        this.fass -= 3; z.ko = false; z.glas = 3; z.nach += 3; this.szene = `${m.name} holt ${z.name} zurück`; await this.warte(1700);
      }
      for (const m of tut('angreifen')) await this.angriff(m, m.raum);
      for (const m of tut('fernschuss')) await this.angriff(m, m.plan[k].ziel);
      const orte = [...new Set(tut('prost').map(m => m.raum))];
      for (const r of orte) await this.anstossen(r, tut('prost').filter(m => m.raum === r));
    }
    async angriff(m, raum) {
      if (raum !== m.raum && !NACHBARN[m.raum].includes(raum)) return;
      this.macheLaerm(m.raum, LAERM.angreifen);
      if (!this.alienDa() || this.alien.raum !== raum) { this.szene = `${m.name} schießt ins Dunkel. Da war nichts.`; await this.warte(1500); return; }
      for (let versuch = 0; versuch < 2; versuch++) {
        this.phase = 'wurf'; this.szene = `${m.name} greift an`;
        this.wurf = { id: m.id, wert: 0, frage: false, antwort: null };
        if (m.bot) { await this.warte(900); this.wurf.wert = 1 + Math.floor(this.zufall() * 6); }
        else { await this.warteAuf(() => this.wurf.wert, 12000); if (!this.wurf.wert) this.wurf.wert = 1 + Math.floor(this.zufall() * 6); }
        await this.warte(1500);         // Würfel rollt aus
        if (this.wurf.wert >= 4) {
          const s = this.wurf.wert === 6 ? 2 : 1;
          this.alien.leben -= s; this.szene = s === 2 ? 'Volltreffer, 2 Schaden' : 'Treffer, 1 Schaden';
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
      this.alien.weg = 2; this.alien.leben = WERTE.alienJeMarine * this.marines.length;
      this.szene = 'Es flieht in die Lüftung'; this.sage('vertrieben');
      await this.warte(2200);
    }
    siegPruefen() {
      const t = this.kern.traeger && this.marines.find(m => m.id === this.kern.traeger);
      if (t && t.raum === 'aufzug') { this.ende = 'sieg'; this.sage('sieg'); return true; }
      return false;
    }
    verlorenPruefen() {
      if (this.huelle <= 0) { this.ende = 'huelle'; this.sage('huelle'); }
      else if (!this.lebende().length) { this.ende = 'alleKo'; this.sage('alleKo'); }
      return !!this.ende;
    }
    zielDesAliens() {
      const da = this.lebende(), a = this.alien.raum;
      const lockt = da.find(m => m.schutz && (m.raum === a || NACHBARN[a].includes(m.raum)));
      if (lockt) return lockt.raum;
      const max = Math.max(0, ...Object.values(this.laerm)), laut = Object.keys(this.laerm).filter(r => this.laerm[r] === max);
      if (max && laut.length === 1) return laut[0];
      return da.slice().sort((x, y) => y.glas - x.glas)[0].raum;
    }
    async gegner() {
      if (this.verlorenPruefen()) return;
      this.phase = 'gegner'; this.szene = ''; this.spruch = '';
      const a = this.alien;
      if (!a.wach) { if (this.runde >= 1) a.wach = true; await this.warte(900); }
      else if (a.weg) {
        a.weg--;
        if (!a.weg) a.raum = this.eins(RAEUME.map(r => r.id).filter(r => this.lebende().every(m => this.weg(r, m.raum).length >= 2)).concat('brut'));
        await this.warte(900);
      } else {
        await this.warte(1800);         // Stille
        const w = this.weg(a.raum, this.zielDesAliens());
        for (const r of w.slice(0, WERTE.alienTempo)) { a.raum = r; this.geraeusch = r; await this.warte(1100); if (this.lebende().some(m => m.raum === r)) break; }
        const opfer = this.lebende().filter(m => m.raum === a.raum).sort((x, y) => y.glas - x.glas);
        if (opfer.length) {
          const m = opfer.find(x => x.schutz) || opfer[0];
          this.treffer = { id: m.id, n: WERTE.alienSchaden };
          this.szene = `${m.name} ist getroffen`; this.sage('treffer'); this.verliere(m, WERTE.alienSchaden);
          await this.warte(2600); this.treffer = null;
        }
        this.geraeusch = null;
      }
      const offen = Object.entries(this.defekte);
      if (offen.length) {
        this.huelle = Math.max(0, this.huelle - offen.length);
        const text = [`Hülle verliert ${offen.length}`];
        if (offen.some(([, d]) => d.typ === 'rohr') && this.fass) { this.fass--; text.push('Fass verliert 1'); }
        offen.filter(([, d]) => d.typ === 'riss').forEach(([r]) => this.lebende().filter(m => m.raum === r).forEach(m => { this.verliere(m, 1); text.push(`${m.name} verliert 1 Strich`); }));
        this.szene = text.join(', '); await this.warte(2000);
      }
      if (this.runde % 2 === 1) {
        const typ = ['riss', 'strom', 'rohr'][((this.runde - 1) / 2) % 3];
        const orte = [...this.entdeckt].filter(r => !this.defekte[r] && r !== 'schleuse');
        if (orte.length) {
          const r = this.eins(orte); this.defekte[r] = { typ, rest: 2 };
          this.szene = `${DEFEKTE[typ]}: ${raumName(r)}`; this.sage(typ);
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
      const zielRaum = this.kern.traeger === m.id ? 'aufzug' : this.kern.raum || null;
      for (let k = 0; k < 2; k++) {
        const d = this.defekte[hier];
        if (this.marines.some(x => x.ko && x.raum === hier && x.nach + 3 <= WERTE.nachMax) && fass >= 3) { plan.push({ art: 'retten' }); fass -= 3; }
        else if (this.alienDa() && this.alien.raum === hier) plan.push({ art: m.rolle === 'panzer' && !k ? 'schutz' : 'angreifen' });
        else if (glas <= 4 && fass > 0 && m.nach < WERTE.nachMax) { plan.push({ art: 'nachtanken' }); glas += 2; fass -= 2; }
        else if (d && !(m.rolle === 'techniker' && plan.some(a => a.art === 'reparieren' && k))) plan.push({ art: 'reparieren' });
        else {
          // Der Techniker geht zu Defekten, die anderen folgen dem Auftrag, der erste Mensch gibt das Tempo vor
          const mensch = this.lebende().find(x => !x.bot);
          let z = m.rolle === 'techniker' && Object.keys(this.defekte)[0] || zielRaum || (mensch && mensch.raum) || 'aufzug';
          const w = this.weg(hier, z);
          if (w.length) { plan.push({ art: 'bewegen', ziel: w[0] }); hier = w[0]; }
          else if (this.kern.raum === hier && (!mensch || mensch.raum !== hier)) plan.push({ art: 'sammeln' });
          else if (m.rolle === 'panzer') plan.push({ art: 'schutz' });
        }
      }
      return plan;
    }

    // ---------- Ansichten ----------
    gemeinsam() {
      return { phase: this.phase, runde: this.runde, rest: this.frist ? Math.max(0, this.frist - Date.now()) : 0, szene: this.szene, ende: this.ende, bots: this.bots,
        fass: this.fass, fassMax: this.fassMax, huelle: this.huelle, huelleMax: WERTE.huelle,
        marines: this.marines.map(m => ({ id: m.id, name: m.name, rolle: m.rolle, raum: m.raum, glas: m.glas, echt: m.echt, ko: m.ko, fertig: m.fertig, bot: !!m.bot, kern: this.kern.traeger === m.id, schutz: m.schutz })),
        wurf: this.wurf && { ...this.wurf }, prost: this.prost && { ids: this.prost.ids, los: this.prost.los - Date.now(), da: Object.keys(this.prost.getippt), ergebnis: this.prost.ergebnis } };
    }
    geplanterLaerm() {
      const l = {};
      this.lebende().forEach(m => {
        let hier = m.raum;
        m.plan.forEach(a => {
          if (a.art === 'bewegen' && NACHBARN[hier].includes(a.ziel)) hier = a.ziel;
          const n = LAERM[a.art === 'fernschuss' ? 'angreifen' : a.art];
          if (n) l[hier] = (l[hier] || 0) + n;
        });
      });
      return l;
    }
    ansichtTV() {
      const defekte = {}; Object.entries(this.defekte).forEach(([r, d]) => { defekte[r] = d; });
      return { ...this.gemeinsam(), spruch: this.spruch, entdeckt: [...this.entdeckt], defekte, laerm: this.phase === 'planen' ? this.geplanterLaerm() : this.laerm,
        dunkel: Object.values(this.defekte).some(d => d.typ === 'strom'), alien: this.alienSichtbar() ? this.alien.raum : null, naehe: this.naehe(),
        geraeusch: this.geraeusch, treffer: this.treffer, kernRaum: this.kern.raum && this.entdeckt.has(this.kern.raum) ? this.kern.raum : null };
    }
    ansichtHandy(id) {
      const m = this.marines.find(x => x.id === id);
      const a = { ...this.gemeinsam(), ich: null, entdeckt: [...this.entdeckt], defekte: {}, kernRaum: null };
      if (a.wurf && a.wurf.id !== id) a.wurf = { id: a.wurf.id };
      if (!m) return a;
      // Scanner: Defekte in entdeckten Räumen und in den Räumen nebenan
      Object.entries(this.defekte).forEach(([r, d]) => { if (this.entdeckt.has(r) || NACHBARN[m.raum].includes(r)) a.defekte[r] = d.typ; });
      if (this.kern.raum && (this.entdeckt.has(this.kern.raum) || NACHBARN[m.raum].includes(this.kern.raum))) a.kernRaum = this.kern.raum;
      a.ich = { ...a.marines.find(x => x.id === id), plan: m.plan, nach: m.nach };
      a.alienHier = this.alienDa() && this.alien.raum === m.raum;
      a.warnung = this.gewarnt === id;
      a.lagerLeer = this.lagerLeer;
      return a;
    }
  }
  return { Spiel, RAEUME, KANTEN, NACHBARN, ROLLEN, DEFEKTE, WERTE, raumName };
});
