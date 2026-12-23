// Das Handy. Handy.bauen(element, sende) baut die Oberfläche, zeige(ansicht) zeichnet den Stand.
// sende({ art, … }) schickt einen Befehl und liefert ein Versprechen mit { id } oder { fehler }.
(function (root) {
  'use strict';
  const { ROLLEN, DEFEKTE } = root.Spiel, { DINGE, DIENST, eignung, bild } = root.Ausruestung;
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const TATEN = { angreifen: 'Angreifen', reparieren: 'Reparieren', nachtanken: 'Nachtanken', sammeln: 'Sammeln', retten: 'Retten', prost: 'Prost-Angriff', befehl: 'Befehl', schutz: 'Schutz', heilen: 'Versorgen', fernschuss: 'Fernschuss', granate: 'Lärmgranate', tank: 'Ersatztank' };
  // Eine Missionskarte, gleich für Fernseher und Handy (Text steht in public/spiel.js)
  const missionskarte = (k, extra = '', tag = 'div') => `<${tag} class="mkarte ${extra}" data-karte="${k.id}"><strong>${k.name}</strong><span>${k.kurz}</span><em>${k.sonder}</em><small><b>Gefahr</b>${[1, 2, 3].map(i => `<i class="${i <= k.gefahr ? 'an' : ''}"></i>`).join('')}</small>${k.dafuer && k.dafuer.length ? `<u>Dafür: ${k.dafuer.map(esc).join(', ')}</u>` : ''}</${tag}>`;
  const vibriere = m => { if (navigator.vibrate) navigator.vibrate(m); };   // iPhones können das nicht, darum immer auch Bild und Ton

  function bauen(wurzel, sende) {
    wurzel.classList.add('handy');
    wurzel.innerHTML = `<div class="bier"></div><div class="schaumkrone"></div><div class="skala">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(v => `<i class="${v === 5 ? 'lang' : ''}" style="bottom:${v * 9.5}%"></i>`).join('')}<b class="marke"></b></div><div class="flaeche"></div><div class="rotlicht"></div>`;
    const $ = s => wurzel.querySelector(s), flaeche = $('.flaeche');
    let a = null, karteHier = null, plan = [], fertig = false, runde = -1, auswahl = null, karte = null, offen = false, form = { name: '', rolle: 'techniker', fehler: '' }, letztes = '', letztesGlas = null, prostUhr = 0, ac = null;

    function zisch() {                  // Leck hörbar am eigenen Handy
      try {
        ac = ac || new (root.AudioContext || root.webkitAudioContext)(); ac.resume();
        const n = ac.sampleRate, b = ac.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
        const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'highpass'; f.frequency.value = 2500; g.gain.value = .35; s.buffer = b; s.connect(f).connect(g).connect(ac.destination); s.start();
      } catch (_) { /* ohne Ton geht es auch */ }
    }
    const raumName = id => karteHier.name(id);
    function stand(v) {                 // v Striche: 9,5 % der Höhe je Strich, oben bleibt Platz
      const h = v * 9.5 / 100; $('.bier').style.transform = `scaleY(${h})`; $('.schaumkrone').style.transform = `translateY(${wurzel.clientHeight * (1 - h) - 8}px)`; $('.schaumkrone').style.opacity = v ? 1 : 0;
    }
    const ichZeile = (m, text) => `<div class="tafel ich"><div class="stand">${m.glas}</div><div><strong>${a.captain === m.id ? 'Captain ' : ''}${esc(m.name)} ${ROLLEN[m.rolle].nach}</strong><span><b>${ROLLEN[m.rolle].name}</b> ${text}</span></div></div>`;
    const planRaum = bis => { let r = a.ich.raum; plan.slice(0, bis).forEach(p => { if (p.art === 'bewegen') r = p.ziel; }); return r; };
    const planText = p => p.art === 'bewegen' ? 'Nach ' + raumName(p.ziel) : p.art === 'fernschuss' || p.art === 'granate' ? (p.art === 'granate' ? 'Granate: ' : 'Schuss: ') + raumName(p.ziel) : p.art === 'heilen' || p.art === 'befehl' ? (p.art === 'heilen' ? 'Versorgt ' : 'Befehl an ') + esc(a.marines.find(m => m.id === p.ziel).name) : p.art === 'sammeln' && (p.was || p.ding) ? p.was || DINGE[p.ding].name : TATEN[p.art];
    const schicke = () => sende({ art: 'plan', plan, fertig });

    // Der Auftrag bleibt beim Planen immer sichtbar. Antippen klappt die ganze Karte auf.
    function auftrag() {
      const m = a.mission; if (!m) return ''; const s = m.schritte.find(x => x.aktiv) || m.schritte[m.schritte.length - 1];
      return offen ? `<button class="auftragzeile gross" data-tu="auftrag"><b>${m.name}</b><span>${m.kurz}</span><em>${m.sonder}</em>${m.schritte.map(x => `<i class="${x.fertig ? 'fertig' : x.aktiv ? 'jetzt' : ''}">${x.text}${x.soll > 1 ? ` ${x.ist}/${x.soll}` : ''}</i>`).join('')}</button>`
        : `<button class="auftragzeile" data-tu="auftrag"><b>${m.name}</b><span>${s.text}${s.soll > 1 ? `, ${s.ist} von ${s.soll}` : ''}</span></button>`;
    }
    const TRAEGT = { kern: 'trägt den Kern', kiste: 'trägt eine Kiste', mensch: 'führt Flameson' };
    // ---------- Ausrüstung ----------
    const hatMalus = (art, m) => eignung(art, m.rolle) === 'malus', mal = x => (x.n > 1 ? `, noch ${x.n}-mal` : '');
    const ruestzeile = m => `<button class="ruest" data-tu="ruest" aria-label="Ausrüstung ansehen"><span>${bild(m.waffe ? m.waffe.art : m.rolle)}<em>${m.waffe ? DINGE[m.waffe.art].name : DIENST[m.rolle]}${m.waffe && hatMalus(m.waffe.art, m) ? '<i>Malus</i>' : ''}</em></span><span class="${m.geraet ? '' : 'leer'}">${m.geraet ? bild(m.geraet.art) : ''}<em>${m.geraet ? DINGE[m.geraet.art].name : 'Kein Gerät'}${m.geraet && hatMalus(m.geraet.art, m) ? '<i>Malus</i>' : ''}</em></span></button>`;
    const dingKarte = (x, m) => { const d = DINGE[x.art]; return `<div class="dingkarte">${bild(x.art)}<div><h3>${d.name}</h3><p>${d.kurz}${x.n > 1 ? ` Noch ${x.n}-mal nutzbar.` : x.n ? ' Einmal nutzbar.' : ''}</p>${hatMalus(x.art, m) ? `<p class="malus">Malus für ${ROLLEN[m.rolle].name}: ${d.malusText}</p>` : ''}</div></div>`; };
    function ruestung(m) {
      const hier = planRaum(plan.length), da = a.marines.filter(x => x.id !== m.id && x.raum === m.raum && !x.ko), darf = a.phase === 'planen' && !fertig && !m.ko, voll = plan.length >= m.aktionen;
      const knoepfe = p => { const x = m[p], d = DINGE[x.art]; if (!darf) return '';
        const nutzen = d.tat ? `<button class="haupt" data-tat="${x.art}" ${voll || plan.some(q => q.art === x.art) || (x.art === 'tank' && (m.glas >= 10 || m.nach >= 10)) ? 'disabled' : ''}>${d.tat}, 1 Aktion</button>` : '';
        const an = da.filter(z => !z[p] && eignung(x.art, z.rolle) !== 'nie').map(z => `<button class="neben" data-an="${esc(z.id)}" data-platz="${p}">An ${esc(z.name)} geben${hatMalus(x.art, z) ? ' (Malus)' : ''}</button>`).join('');
        return nutzen + `<div class="gib">${an}${a.funde[m.raum] ? '' : `<button class="neben" data-ab="${p}">Hier ablegen</button>`}</div>`; };
      const liste = e => Object.keys(DINGE).filter(k => eignung(k, m.rolle) === e).map(k => DINGE[k].name).join(', ');
      return `<div class="inhalt breit"><div class="rollt"><div class="tafel"><h2>Ausrüstung</h2></div>
        <div class="tafel">${m.waffe ? dingKarte(m.waffe, m) : `<div class="dingkarte">${bild(m.rolle)}<div><h3>${DIENST[m.rolle]}</h3><p>Deine Dienstwaffe. Trifft ab 4, Angreifen macht 2 Lärm.</p></div></div>`}</div>${m.waffe ? knoepfe('waffe') : ''}
        <div class="tafel">${m.geraet ? dingKarte(m.geraet, m) : '<div class="dingkarte"><div><h3>Kein Gerät</h3><p>Auf dem Schiff liegt einiges herum. Entdeckte Funde stehen auf der Karte.</p></div></div>'}</div>${m.geraet ? knoepfe('geraet') : ''}
        <div class="tafel eignung"><p><b>${ROLLEN[m.rolle].name} trägt ohne Malus</b>${liste('gut')}</p>${liste('malus') ? `<p><b>Mit Malus</b>${liste('malus')}</p>` : ''}<p><b>Gar nicht</b>${liste('nie')}</p></div></div>
        <button class="neben" data-tu="zurueck">Zurück</button></div>`;
    }
    function fundansicht(m, hier) {      // vor dem Mitnehmen: Was ist es, taugt es für mich, was lasse ich dafür liegen?
      const x = a.funde[hier]; if (!x) { auswahl = null; return planen(); } const alt = m[DINGE[x.art].platz];
      return `<div class="inhalt"><div class="luft"></div><div class="tafel"><p class="hinweis">Fund in: ${raumName(hier)}</p></div><div class="tafel">${dingKarte(x, m)}</div>${alt ? `<div class="tafel hinweis">Dafür bleibt hier liegen: ${DINGE[alt.art].name}</div>` : ''}<button class="haupt" data-tu="nehmen">Mitnehmen, 1 Aktion</button><button class="neben" data-tu="zurueck">Zurück</button></div>`;
    }
    function planen() {
      const m = a.ich, hier = planRaum(plan.length), n = m.aktionen, voll = plan.length >= n, tun = a.tun[hier] && !plan.some(p => p.art === 'sammeln' && p.ort === hier && p.was && !/noch/.test(a.tun[hier].was)) ? a.tun[hier] : null, d = a.defekte[hier];
      // Sammeln nimmt erst den Auftrag, dann den Fund, dann den Vorrat im Lager. Was schon geplant ist, zählt nicht noch einmal.
      const fund = !plan.some(p => p.ding && p.ort === hier) && a.funde[hier], passt = fund && eignung(fund.art, m.rolle), kisten = a.vorrat.includes(hier) && !plan.some(p => p.art === 'sammeln' && p.ort === hier && !p.was && !p.ding), nimm = !tun && fund && passt !== 'nie';
      const mit = a.marines.filter(x => x.id !== m.id && x.raum === hier);
      if (auswahl === 'fund') return fundansicht(m, hier);
      if (auswahl === 'granate') {
        const nah = karteHier.nachbarn[hier], weit = hatMalus('granate', m) ? [] : nah.flatMap(r => karteHier.nachbarn[r]), ziele = [...new Set([...nah, ...weit])].filter(r => r !== hier);
        return `<div class="inhalt"><div class="luft"></div><div class="tafel"><h2>Wohin wirfst du?</h2><p class="hinweis" style="margin-top:6px">Dort entstehen 3 Lärm.</p></div>${ziele.map(r => `<button class="neben" data-ziel="${esc(r)}">${karteHier.R(r).name || 'Unbekannter Raum'}</button>`).join('')}<button class="neben" data-tu="zurueck">Zurück</button></div>`;
      }
      if (['heilen', 'fernschuss', 'befehl'].includes(auswahl)) {
        const liste = auswahl !== 'fernschuss' ? mit.filter(x => !x.ko).map(x => [x.id, `${esc(x.name)}, Stand ${x.glas}`]) : karteHier.nachbarn[hier].map(r => [r, raumName(r)]);
        return `<div class="inhalt"><div class="luft"></div><div class="tafel"><h2>${auswahl === 'heilen' ? 'Wen versorgst du?' : auswahl === 'befehl' ? 'Wer bekommt nächste Runde drei Aktionen?' : 'Wohin schießt du?'}</h2></div>${liste.map(([id, t]) => `<button class="haupt" data-ziel="${esc(id)}">${t}</button>`).join('') || '<div class="tafel hinweis">Hier ist gerade niemand.</div>'}<button class="neben" data-tu="zurueck">Zurück</button></div>`;
      }
      const taten = [['angreifen', `Lärm ${m.laerm.angreifen}, ab ${m.ab}`], ['prost', 'Lärm 4, 1 Strich'], ['reparieren', d ? DEFEKTE[d] + (m.laerm.reparieren ? '' : ', leise') : 'Nichts kaputt', !d], ['nachtanken', `Fass ${a.fass}`, !a.fass || m.nach >= 10],
        ['sammeln', tun ? tun.was : nimm ? DINGE[fund.art].name + (passt === 'malus' ? ', Malus' : '') : kisten ? '2 Striche fürs Fass' : fund ? `${DINGE[fund.art].name}: nichts für dich` : 'Nichts da', !tun && !kisten && !nimm],
        a.marines.some(x => x.ko && x.raum === hier) ? ['retten', 'Fass 3', a.fass < 3] : { funker: ['befehl', 'Dritte Aktion', !mit.some(x => !x.ko)], schuetze: ['fernschuss', 'Nachbarraum'], sanitaeter: ['heilen', 'Kostet 1 Strich', m.glas < 2 || !mit.length], panzer: ['schutz', 'Lockt es an'], techniker: ['retten', 'Niemand k.o.', true] }[m.rolle]];
      return `<div class="inhalt plant">${ichZeile(m, raumName(m.raum) + (m.traegt ? ', ' + TRAEGT[m.traegt] : ''))}
        ${ruestzeile(m)}
        ${auftrag()}
        ${a.warnung ? '<div class="tafel hinweis rot">Bewegung hinter dir. Nur du weißt es.</div>' : a.alienHier ? '<div class="tafel hinweis rot">Es ist hier drin.</div>' : ''}
        <div class="luft"></div>
        <div class="tafel netz ${karteHier.zeilen > 3 ? 'hoch' : ''}" style="grid-template-columns:repeat(${karteHier.spalten},1fr)">${[...Array(karteHier.zeilen).keys()].map(y => [...Array(karteHier.spalten).keys()].map(x => { const r = karteHier.raeume.find(q => q.x === x && q.y === y); if (!r) return '<i></i>';
          const nah = !fertig && !voll && karteHier.nachbarn[hier].includes(r.id), bek = !!r.name, ziel = a.ziele.includes(r.id), tuer = (dx, dy) => { const n = karteHier.raeume.find(q => q.x === x + dx && q.y === y + dy); return n && karteHier.nachbarn[r.id].includes(n.id); };
          return `<div class="feld ${tuer(1, 0) ? 'rechts' : ''} ${tuer(0, 1) ? 'unten' : ''}"><button lang="de" class="${r.id === hier ? 'hier' : nah ? 'nah' : ''} ${ziel ? 'ziel' : ''}" ${nah ? `data-geh="${r.id}"` : 'tabindex="-1"'}>${bek ? r.name.replace(/(kammer|raum|station)$/, '\u00AD$1') : '?'}${a.defekte[r.id] ? `<small class="d">${DEFEKTE[a.defekte[r.id]]}</small>` : ''}${a.funde[r.id] ? `<span class="fund ${eignung(a.funde[r.id].art, m.rolle)}">${bild(a.funde[r.id].art)}</span>` : ''}</button></div>`; }).join('')).join('')}</div>
        <div class="plaetze" style="grid-template-columns:repeat(${n},1fr)">${[0, 1, 2].slice(0, n).map(i => `<button ${plan[i] ? `data-loesche="${i}"` : 'class="leer"'}>${plan[i] ? planText(plan[i]) : ['Erste Aktion', 'Zweite Aktion', 'Dritte Aktion'][i]}</button>`).join('')}</div>
        <div class="taten">${taten.map(([t, k, aus]) => `<button data-tat="${t}" ${t === 'sammeln' && nimm ? 'data-fund' : ''} class="${t === 'sammeln' && tun ? 'auftragstat' : ''}" ${aus || voll || fertig ? 'disabled' : ''}>${t === 'sammeln' && tun ? tun.tat : TATEN[t]}<small>${k}</small></button>`).join('')}</div>
        <button class="haupt" data-tu="fertig">${fertig ? 'Doch ändern' : plan.length < n ? 'Fertig, Rest auslassen' : 'Fertig'}</button></div>`;
    }

    const beitritt = () => form.name.trim() && form.rolle ? `Als ${esc(form.name.trim())} ${ROLLEN[form.rolle].nach} beitreten` : 'Beitreten';
    function html() {
      const m = a.ich;
      if (!m) {
        const weg = a.marines.map(x => x.rolle); if (weg.includes(form.rolle)) form.rolle = Object.keys(ROLLEN).find(r => !weg.includes(r)) || '';
        return `<div class="inhalt" style="right:12px;overflow-y:auto"><div class="luft"></div><div class="tafel"><h1>Absolut Vacuum</h1></div>
          <div class="tafel"><label for="hname" class="hinweis">Dein Rufname</label><input type="text" id="hname" maxlength="12" autocomplete="off" value="${esc(form.name)}"></div>
          <div class="tafel rollen">${Object.entries(ROLLEN).map(([id, r]) => `<button data-rolle="${id}" class="${form.rolle === id ? 'an' : ''}" ${weg.includes(id) ? 'disabled' : ''}>${r.name} ${r.nach}<small>${r.kurz}</small></button>`).join('')}</div>
          ${form.fehler ? `<div class="tafel hinweis rot">${esc(form.fehler)}</div>` : ''}<button class="haupt" data-tu="beitreten">${beitritt()}</button></div>`;
      }
      if (a.phase === 'lobby') return `<div class="inhalt">${ichZeile(m, ROLLEN[m.rolle].kurz)}<div class="luft"></div>
        <div class="tafel"><h2>Glas voll?</h2><p class="hinweis" style="margin-top:8px">Zehn Striche ans Glas, bis oben einschenken. Es geht mit jedem Getränk, auch mit Wasser.</p></div>
        <div class="tafel liste">${a.marines.map(x => `<div><span>${a.captain === x.id ? 'Captain ' : ''}${esc(x.name)} ${ROLLEN[x.rolle].nach}<small>${ROLLEN[x.rolle].name}</small></span>${a.captain === m.id && x.id !== m.id ? `<button data-captain="${esc(x.id)}">Zum Captain</button>` : ''}</div>`).join('')}<p class="hinweis">Der Captain wählt den Auftrag.</p></div>
        ${a.marines.length < 3 ? `<label class="tafel haken"><input type="checkbox" data-bots ${a.bots ? 'checked' : ''}>Auf drei Marines mit Bots auffüllen</label>` : ''}
        <button class="haupt" data-tu="start">Losgehen</button><button class="neben" data-tu="verlassen">Zurück zur Auswahl</button></div>`;
      if (a.phase === 'mission' && a.wahl) {
        const chef = a.wahl.chef === m.id, c = a.marines.find(x => x.id === a.wahl.chef); if (karte && !a.wahl.karten.some(k => k.id === karte)) karte = null;
        if (a.wahl.fest) return `<div class="inhalt breit"><div class="luft"></div><div class="tafel"><h2>Der Auftrag steht</h2></div>${missionskarte(a.wahl.karten.find(k => k.id === a.wahl.fest), 'gewaehlt')}<div class="luft"></div></div>`;
        return `<div class="inhalt breit"><div class="tafel"><h2>${chef ? 'Wähle euren Auftrag' : 'Welcher Auftrag?'}</h2><p class="hinweis" style="margin-top:6px">${chef ? 'Sprecht euch ab. Du entscheidest.' : `Tippe an, wofür du bist. Captain ${esc(c.name)} ${ROLLEN[c.rolle].nach} entscheidet.`}</p></div><div class="kartenliste">${a.wahl.karten.map(k => missionskarte(k, karte === k.id ? 'gewaehlt' : '', 'button')).join('')}</div>${chef ? `<button class="haupt" data-tu="annehmen" ${karte ? '' : 'disabled'}>${karte ? 'Diesen Auftrag annehmen' : 'Erst eine Karte antippen'}</button>` : ''}</div>`;
      }
      if (a.phase === 'ansage' && a.mission) return `<div class="inhalt breit"><div class="tafel"><h2>Euer Auftrag</h2></div>${missionskarte(a.mission)}<div class="luft"></div></div>`;
      if (a.phase === 'ende') return `<div class="inhalt"><div class="luft"></div><div class="tafel"><h1>${{ sieg: a.mission.sieg, huelle: 'Die Hülle ist weg', alleKo: 'Niemand ist mehr wach' }[a.ende]}</h1><p class="hinweis" style="margin-top:10px">Dein Glas steht bei ${m.glas}. Nachgeschenkt: ${m.nach}.</p></div><button class="haupt" data-tu="nochmal">Neue Partie</button></div>`;
      if (a.phase === 'leck' && m.echt !== m.glas) {
        const leck = m.glas < m.echt;
        return `<div class="inhalt"><div class="tafel"><h1>${!leck ? 'Nachschenken' : m.glas ? 'Leck' : 'Austrinken'}</h1><p class="hinweis" style="margin-top:8px;font-size:18px">${leck ? 'Trink bis Strich' : 'Schenk nach bis Strich'}</p><div class="riesig" style="margin-top:14px">${m.glas}</div></div><div class="luft"></div>
          <button class="haupt" data-tu="dicht" style="min-height:84px;font-size:32px">${leck ? 'Dicht' : 'Voll genug'}</button></div>`;
      }
      if (a.phase === 'wurf' && a.wurf && a.wurf.id === m.id) {
        if (a.wurf.frage) return `<div class="inhalt"><div class="tafel"><h1>Daneben</h1><p class="hinweis" style="margin-top:10px;font-size:17px">Du kannst überladen: einen Strich opfern und neu würfeln.</p></div><div class="luft"></div><button class="haupt" data-tu="ueberladen" style="min-height:84px;font-size:27px">Überladen, 1 Strich</button><button class="neben" data-tu="lassen">Lieber nicht</button></div>`;
        return a.wurf.wert ? `<div class="voll"><div class="tafel"><div class="riesig">${a.wurf.wert}</div></div></div>` : `<button class="voll" data-tu="wuerfeln"><div class="tafel"><h1>Wischen zum Würfeln</h1><p class="hinweis" style="margin-top:10px">Antippen geht auch. Ab ${a.wurf.ab} triffst du.</p></div></button>`;
      }
      if (a.phase === 'prost' && a.prost && a.prost.ids.includes(m.id) && !a.prost.ergebnis) return a.prost.da.includes(m.id)
        ? '<div class="voll"><div class="tafel"><h1>Getippt</h1></div></div>' : '<button class="voll" data-tu="prost"><div class="tafel"><h1>Stoßt an</h1><div class="riesig prostzahl"></div><p class="hinweis" style="margin-top:12px">Bei „Jetzt“ tippen</p></div></button>';
      if (m.ko) return `<div class="inhalt"><div class="luft"></div><div class="tafel"><h1>Anzug aus</h1><p class="hinweis" style="margin-top:10px">Du liegst hier: ${raumName(m.raum)}. Jemand muss zu dir kommen und dich retten, das kostet 3 aus dem Fass. Im Fass sind ${a.fass}.</p></div></div>`;
      if (auswahl === 'ruest' && ['planen', 'handeln', 'gegner', 'leck'].includes(a.phase)) return ruestung(m);
      if (a.phase === 'planen') return planen();
      const text = { gegner: 'Leise jetzt.', leck: 'Dein Glas stimmt. Die anderen trinken noch.' }[a.phase] || a.szene || 'Schau auf den Fernseher.';
      return `<div class="inhalt">${ichZeile(m, raumName(m.raum))}${ruestzeile(m)}${auftrag()}<div class="luft"></div><div class="tafel"><h2>${esc(text)}</h2></div></div>`;
    }

    function male() {
      const h = html(); if (h === letztes) return; letztes = h;
      const f = document.activeElement && document.activeElement.id === 'hname' && document.activeElement.selectionStart;
      flaeche.innerHTML = h;
      if (typeof f === 'number') { const e = $('#hname'); if (e) { e.focus(); e.setSelectionRange(f, f); } }
    }
    function zeige(neu) {
      const war = a; a = neu; karteHier = root.Schiff.lies(a.karte);
      if (a.phase === 'planen' && a.runde !== runde) { runde = a.runde; offen = false; plan = []; fertig = false; auswahl = null; vibriere(40); }
      if (a.phase === 'lobby') { runde = -1; karte = null; }
      const m = a.ich;
      if (m) {
        if (letztesGlas !== null && m.glas < letztesGlas && a.phase !== 'lobby') { vibriere([200, 80, 300]); zisch(); const r = $('.rotlicht'); r.classList.remove('an'); r.getBoundingClientRect(); r.classList.add('an'); }
        letztesGlas = m.glas; if (a.warnung && !(war && war.warnung)) vibriere([30, 90, 30]);
      } else letztesGlas = null;
      stand(m ? m.glas : 3); $('.marke').textContent = m && a.phase !== 'lobby' ? m.glas : ''; $('.marke').style.bottom = (m ? m.glas * 9.5 : 0) + '%';
      male(); clearInterval(prostUhr);
      if (a.phase === 'prost' && $('.prostzahl')) { const los = Date.now() + a.prost.los, z = () => { const e = $('.prostzahl'); if (e) e.textContent = los > Date.now() ? Math.ceil((los - Date.now()) / 1000) : 'Jetzt'; }; z(); prostUhr = setInterval(z, 60); if (!(war && war.phase === 'prost')) vibriere(60); }
    }

    flaeche.addEventListener('input', e => { if (e.target.id === 'hname') { form.name = e.target.value; $('[data-tu=beitreten]').innerHTML = beitritt(); } });
    flaeche.addEventListener('change', e => { if ('bots' in e.target.dataset) sende({ art: 'bots', an: e.target.checked }); });
    flaeche.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'hname') tu('beitreten'); });
    let wischY = null;
    flaeche.addEventListener('pointerdown', e => { wischY = [e.clientX, e.clientY]; if (e.target.closest('[data-tu=prost]')) tu('prost'); });
    flaeche.addEventListener('pointerup', e => { if (wischY && a && a.phase === 'wurf' && Math.hypot(e.clientX - wischY[0], e.clientY - wischY[1]) > 40) tu('wuerfeln'); });
    async function tu(was) {
      if (was === 'beitreten') { const r = await sende({ art: 'beitreten', name: form.name, rolle: form.rolle }); form.fehler = r && r.fehler || ''; male(); return; }
      if (was === 'fertig') { fertig = !fertig; schicke(); male(); return; }
      if (was === 'zurueck') { auswahl = null; male(); return; }
      if (was === 'ruest') { auswahl = 'ruest'; male(); return; }
      if (was === 'nehmen') { const ort = planRaum(plan.length); plan.push({ art: 'sammeln', ort, ding: a.funde[ort].art }); auswahl = null; schicke(); male(); return; }
      if (was === 'auftrag') { offen = !offen; male(); return; }
      if (was === 'annehmen') { sende({ art: 'mission', karte }); return; }
      if (was === 'verlassen') letztesGlas = null;
      sende({ art: was });
    }
    flaeche.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; vibriere(12);
      if (d.karte) { karte = d.karte; if (a.wahl && a.phase === 'mission') sende({ art: 'stimme', karte }); male(); }
      else if (d.captain) sende({ art: 'captain', an: d.captain });
      else if (d.rolle) { form.rolle = d.rolle; male(); }
      else if (d.geh) { plan.push({ art: 'bewegen', ziel: d.geh }); schicke(); male(); }
      else if (d.loesche) { fertig = false; plan = plan.slice(0, +d.loesche); schicke(); male(); }
      else if (d.ziel) { plan.push({ art: auswahl, ziel: d.ziel }); auswahl = null; schicke(); male(); }
      else if (d.an) sende({ art: 'geben', an: d.an, platz: d.platz });
      else if (d.ab) sende({ art: 'ablegen', platz: d.ab });
      else if ('fund' in d) { auswahl = 'fund'; male(); }
      else if (d.tat === 'tank') { plan.push({ art: 'tank' }); auswahl = null; schicke(); male(); }
      else if (['heilen', 'fernschuss', 'befehl', 'granate'].includes(d.tat)) { auswahl = d.tat; male(); }
      else if (d.tat) { const ort = planRaum(plan.length), t = d.tat === 'sammeln' && a.tun[ort]; plan.push({ art: d.tat, ort, was: t ? t.tat : null }); schicke(); male(); }
      else if (d.tu && d.tu !== 'prost') tu(d.tu);
    });
    new ResizeObserver(() => { if (a) stand(a.ich ? a.ich.glas : 3); }).observe(wurzel);
    return { zeige };
  }
  root.Handy = { bauen };
})(self);
