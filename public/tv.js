// Bild und Ton am Fernseher. TV.bauen(element, { adresse }) baut die Bühne, zeige(ansicht) zeichnet den Stand.
// Für den Raspberry Pi: bewegt werden nur transform und opacity, keine Filter, ein einziger AudioContext.
(function (root) {
  'use strict';
  const { ROLLEN, DEFEKTE } = root.Spiel, { DINGE, eignung, bild } = root.Ausruestung, { RAEUME: AUSBAU, naechste } = root.Basis;
  const X = r => 8 + r.x * 238, Y = r => 6 + r.y * 160, B = 200, H = 126;
  const FARBE = { funker: '#3fc4a2', techniker: '#5fb3d9', schuetze: '#e88a6a', sanitaeter: '#f6ecd6', panzer: '#b7a1dc' };
  const AMT = '<svg class="amt" viewBox="0 0 14 16" aria-label="Captain"><path d="M1 0h4v16H1zM9 0h4v16H9z"/></svg>';   // zwei Balken: das Abzeichen des Captains
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  // Einrichtung je Raum, gezeichnet in einer Fläche von 200 x 126. k = Kante, h = hellere Platte
  const k = 'fill="none" stroke="#3d8a6f" stroke-width="2"', h = 'fill="#1b5140"';
  const kiste = (x, y, s) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" ${h}/><path d="M${x} ${y}h${s}v${s}h-${s}zM${x} ${y + s / 2}h${s}" ${k}/>`;
  const bett = (x, y) => `<rect x="${x}" y="${y}" width="24" height="42" ${h}/><rect x="${x + 4}" y="${y + 4}" width="16" height="9" fill="#93b8a8"/>`;
  const MOEBEL = {
    lager: kiste(14, 40, 30) + kiste(14, 78, 34) + kiste(152, 38, 32) + kiste(150, 82, 26),
    kuehl: [14, 158].map(x => `<rect x="${x}" y="38" width="28" height="74" ${h}/>` + [44, 58, 72, 86, 100].map(y => `<circle cx="${x + 8}" cy="${y}" r="4" ${k}/><circle cx="${x + 20}" cy="${y}" r="4" ${k}/>`).join('')).join(''),
    maschine: `<circle cx="34" cy="78" r="24" ${h}/><circle cx="34" cy="78" r="24" ${k}/><circle cx="34" cy="78" r="8" ${k}/><path d="M150 40h36v70h-36zM150 58h36M150 76h36M150 94h36" ${k}/>`,
    brut: [[28, 56, 14], [22, 90, 18], [52, 100, 12], [172, 52, 16], [168, 94, 20]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r * .8}" ry="${r}" fill="#24382c" stroke="#6d8f6d" stroke-width="2"/>`).join(''),
    schleuse: `<path d="M4 40v72M10 40v72" stroke="#93b8a8" stroke-width="4"/><circle cx="32" cy="76" r="15" ${k}/><path d="M32 61v30M17 76h30" ${k}/>`,
    gang: `<path d="M20 60h160M20 98h160" ${k} stroke-dasharray="18 12"/>`,
    bar: `<path d="M150 38h34v74h-34z" ${h}/><path d="M150 38v74" stroke="#93b8a8" stroke-width="4"/>` + [48, 68, 88, 106].map(y => `<circle cx="136" cy="${y}" r="6" ${k}/>`).join('') + '<rect x="166" y="46" width="6" height="14" fill="#a8620c"/><rect x="166" y="68" width="6" height="14" fill="#a8620c"/>',
    aufzug: `<path d="M22 40h156v72H22z" ${k}/><path d="M36 88l14-14 14 14M36 72l14-14 14 14M136 88l14-14 14 14M136 72l14-14 14 14" fill="none" stroke="#f6ecd6" stroke-width="4"/>`,
    kranken: bett(14, 40) + bett(162, 40) + `<path d="M26 96v16M18 104h16" stroke="#93b8a8" stroke-width="5"/>`,
    quartier: bett(12, 40) + bett(42, 40) + bett(164, 40) + bett(134, 40),
    kern: `<circle cx="100" cy="78" r="33" ${k}/><circle cx="100" cy="78" r="24" ${h}/><path d="M100 45V36M100 111v9M67 78H56M133 78h11" ${k}/>`,
  };
  MOEBEL.messe = `<path d="M62 58h76v34H62z" ${h}/><path d="M62 58h76v34H62z" ${k}/><path d="M70 65h60v20H70z" fill="#a8620c"/>` + [12, 30, 48, 140, 158, 176].map(x => `<rect x="${x}" y="36" width="14" height="14" ${h}/>`).join('');
  MOEBEL.waffen = `<path d="M12 38h176v16H12z" ${h}/><path d="M20 46h36M70 46h36M120 46h36" stroke="#93b8a8" stroke-width="4"/><rect x="12" y="88" width="26" height="24" ${h}/>`;
  MOEBEL.funk = `<path d="M20 38h160v18H20z" ${h}/>` + [30, 58, 122, 150].map(x => `<rect x="${x}" y="41" width="20" height="12" fill="#3d8a6f"/>`).join('') + `<circle cx="100" cy="47" r="8" ${k}/><circle cx="100" cy="86" r="9" ${h}/>`;
  MOEBEL.werkstatt = `<path d="M12 38h96v18H12z" ${h}/><path d="M20 44h12M40 44h12M60 44h12M80 44h12" stroke="#93b8a8" stroke-width="4"/><path d="M136 40h48v34h-48z" ${h}/><circle cx="152" cy="57" r="9" ${k}/><circle cx="170" cy="57" r="6" ${k}/>`;
  MOEBEL.training = `<path d="M18 40h16v34H18zM8 48h36" ${h}/><path d="M8 48h36" stroke="#93b8a8" stroke-width="4"/>` + [100, 134, 168].map(x => `<circle cx="${x}" cy="50" r="11" ${k}/><circle cx="${x}" cy="50" r="4" fill="#a8620c"/>`).join('') + `<path d="M88 74h92" ${k}/>`;
  const zacken = 'M8 0H192L200 8V118L192 126H8L0 118V8Z';

  function marineSvg(m) {
    const f = FARBE[m.rolle], voll = m.ko ? 0 : m.glas / 10;
    // von oben: Lichtkegel, Tank auf dem Rücken (zeigt das Glas), Schultern, Helm
    return `<g data-teil="licht"><path d="M0 -8L-34 -62Q0 -78 34 -62Z" fill="#f6ecd6" opacity=".13"/></g>
      <rect x="-9" y="8" width="18" height="20" fill="#04140f" stroke="#93b8a8" stroke-width="2"/><rect data-teil="tank" x="-7" y="10" width="14" height="16" fill="#eda321" style="transform-origin:0 26px;transform:scaleY(${voll})"/>
      <path d="M-23 4Q-24 -9 -10 -9H10Q24 -9 23 4Q22 13 10 12H-10Q-22 13 -23 4Z" fill="${f}" stroke="#04140f" stroke-width="2"/>
      <circle r="11.5" fill="#dfe5da" stroke="#04140f" stroke-width="2"/><path d="M-8 -4Q0 -12 8 -4L6 1Q0 -4 -6 1Z" fill="#04140f"/>
      <g data-teil="kern"><circle cx="20" cy="-16" r="8" fill="#f6ecd6"/><circle cx="20" cy="-16" r="4" fill="#e5412d"/></g>
      <text class="gross18" y="45" text-anchor="middle" font-weight="600" fill="#f6ecd6" stroke="#04140f" stroke-width="4" paint-order="stroke">${esc(m.name)}</text>`;
  }
  // Das Alien: fast schwarz, zu viele Beine, kein Gesicht
  const ALIEN = `<g fill="none" stroke="#010806" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M-16 -14L-46 -40L-62 -22M-20 -4L-58 -10L-74 14M-18 8L-50 22L-54 46M-8 16L-22 44L-14 60M16 -14L42 -44L64 -36M20 -4L56 -16L78 2M18 8L52 18L64 42M8 16L26 46L20 62"/></g>
    <path d="M0 -52C17 -50 20 -26 22 -6C24 14 12 30 0 34C-12 30 -24 14 -22 -6C-20 -26 -17 -50 0 -52Z" fill="#010806"/>
    <path d="M0 -44C8 -42 10 -30 9 -20M-12 0Q0 6 12 0M-10 10Q0 16 10 10M-7 20Q0 25 7 20" fill="none" stroke="#2f5a4a" stroke-width="2.5"/>`;

  // Eine Missionskarte, gleich für Fernseher und Handy (Text steht in public/spiel.js)
  const missionskarte = (k, extra = '', tag = 'div') => `<${tag} class="mkarte ${extra}" data-karte="${k.id}"><strong>${k.name}</strong><span>${k.kurz}</span><em>${k.sonder}</em><small><b>Gefahr</b>${[1, 2, 3].map(i => `<i class="${i <= k.gefahr ? 'an' : ''}"></i>`).join('')}</small>${k.dafuer && k.dafuer.length ? `<u>Dafür: ${k.dafuer.map(esc).join(', ')}</u>` : ''}</${tag}>`;
  const auftrag = m => m.schritte.map(s => `<li class="${s.fertig ? 'fertig' : s.aktiv ? 'jetzt' : ''}">${s.text}${s.soll > 1 ? ` <b>${s.ist}/${s.soll}</b>` : ''}</li>`).join('');
  const striche = (n, max) => `<div class="striche">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'an' : ''}"></i>`).join('')}</div>`;
  function glasSvg(m, b = 46, ho = 76) {
    const y = v => ho - 6 - (ho - 12) * v / 10;
    return `<svg width="${b}" height="${ho}" viewBox="0 0 ${b} ${ho}"><path d="M5 ${y(m.glas)}H${b - 5}V${ho - 6}H5Z" fill="#eda321" ${m.glas ? '' : 'opacity="0"'}/>${m.glas ? `<path d="M5 ${y(m.glas) - 5}H${b - 5}v5H5z" fill="#f6ecd6"/>` : ''}
      <path d="M3 2V${ho - 3}H${b - 3}V2" fill="none" stroke="#f6ecd6" stroke-width="3"/>${[2, 4, 6, 8].map(v => `<path d="M${b - 13} ${y(v)}h9" stroke="#04140f" stroke-width="2"/>`).join('')}</svg>`;
  }
  const AUGEN = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  const wuerfel = n => `<svg class="rollt" width="230" height="230" viewBox="0 0 100 100"><path d="M8 0H92L100 8V92L92 100H8L0 92V8Z" fill="#f6ecd6"/>${(AUGEN[n] || []).map(i => `<circle cx="${22 + ((i - 1) % 3) * 28}" cy="${22 + Math.floor((i - 1) / 3) * 28}" r="9" fill="#04140f"/>`).join('')}</svg>`;

  // ---------- Ton: alles im Browser erzeugt ----------
  function tonwerk() {
    let c = null, brummen, herz = 0;
    const an = () => {
      if (c) { c.resume(); return; }
      const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
      c = new AC();
      brummen = c.createGain(); brummen.gain.value = .0001; brummen.connect(c.destination);
      const tief = c.createBiquadFilter(); tief.type = 'lowpass'; tief.frequency.value = 170; tief.connect(brummen);
      [41, 41.6, 61.7].forEach(f => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(tief); o.start(); });
      brummen.gain.linearRampToValueAtTime(.16, c.currentTime + 3);
    };
    const laeuft = () => c && c.state === 'running';
    function ton(f0, f1, dauer, laut, typ = 'sine', start = 0) {
      if (!laeuft()) return; const t = c.currentTime + start, o = c.createOscillator(), g = c.createGain();
      o.type = typ; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dauer);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(laut, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dauer + .05);
    }
    function rauschen(dauer, laut, frequenz, start = 0) {
      if (!laeuft()) return; const t = c.currentTime + start, n = Math.floor(c.sampleRate * dauer), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = frequenz; f.Q.value = .8;
      g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(.0001, t + dauer); s.connect(f).connect(g).connect(c.destination); s.start(t);
    }
    return {
      an, laeuft,
      // Je näher das Alien, desto leiser das Schiff und desto schneller das Herz
      naehe(n) {
        if (!laeuft()) return;
        brummen.gain.cancelScheduledValues(c.currentTime); brummen.gain.setTargetAtTime(n <= 1 ? .02 : n === 2 ? .07 : .16, c.currentTime, .8);
        clearInterval(herz); herz = 0;
        if (n <= 2) { const schlag = () => { ton(62, 38, .16, .5); ton(54, 34, .2, .35, 'sine', .2); }; schlag(); herz = setInterval(schlag, n <= 1 ? 780 : 1250); }
      },
      leck() { rauschen(1.5, .5, 4200); ton(300, 60, .5, .3, 'square'); },
      alarm() { [0, .5, 1].forEach(s => ton(440, 330, .4, .16, 'square', s)); },
      kratzen() { [0, .17, .3, .62].forEach(s => rauschen(.12, .5, 900 + Math.random() * 1500, s)); },
      schuss() { rauschen(.3, .8, 700); ton(180, 40, .25, .5, 'square'); },
      wuerfel() { [0, .1, .19, .3, .44].forEach(s => rauschen(.05, .5, 2300, s)); },
      gong() { ton(523, 520, .5, .14); ton(392, 390, .8, .14, 'sine', .22); },
      klirr() { [2100, 2790, 3480].forEach((f, i) => ton(f, f * .99, 1.1, .16, 'sine', i * .012)); },
    };
  }

  function bauen(wurzel, { adresse = '', flach = false } = {}) {
    wurzel.classList.add('tv');
    wurzel.innerHTML = `<div class="buehne">
      <div class="spielfeld">
        <canvas class="raumbild" hidden></canvas><div class="schilder" hidden></div>
        <svg class="karte" width="960" height="456" font-family="Barlow Condensed">
        </svg>
        <div class="schatten"></div>
        <div class="kopf"><b>Absolut Vacuum</b><span class="runde"></span><span class="lage"></span></div>
        <div class="uhr"></div>
        <div class="vorrat"><h3>Fass <span class="fasszahl"></span></h3>
          <svg width="248" height="236" viewBox="0 0 248 236"><defs><clipPath id="fassform"><path d="M44 8H204Q236 118 204 228H44Q12 118 44 8Z"/></clipPath></defs>
            <g clip-path="url(#fassform)"><rect width="248" height="236" fill="#061a14"/><g class="fluessig"><rect y="8" width="248" height="228" fill="#eda321"/><rect y="8" width="248" height="9" fill="#f6ecd6"/></g></g>
            <path d="M44 8H204Q236 118 204 228H44Q12 118 44 8Z" fill="none" stroke="#93b8a8" stroke-width="4"/><path d="M30 62H218M30 174H218" stroke="#93b8a8" stroke-width="7"/></svg>
          <h3 style="margin-top:8px">Hülle <span class="huelle"></span></h3><div class="platten">${'<i></i>'.repeat(20)}</div></div>
        <div class="konsole"><p>Fass<b class="kfass"></b></p><div class="striche kf"></div><p>Hülle<b class="khuelle"></b></p><div class="striche kh"></div><p class="mtitel"></p><ul class="auftrag"></ul></div>
        <div class="flachauftrag"></div>
        <div class="szene"></div>
        <div class="bord"></div><div class="trupp"></div>
      </div>
      <div class="rotlicht"></div>
      <div class="gross" hidden></div>
      <div class="lobby"><div class="links"><h1>Absolut <br>Vacuum</h1><p>Ein Trupp, ein Alien, ein Schiff ohne Zukunft. Stellt jedem ein Glas hin und macht zehn Striche daran.</p><div class="schiffzeile"></div></div>
        <div class="rechts"><div class="qr"></div><div>Mitspielen</div><small>${esc(adresse.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</small></div></div>
      <button class="tonknopf">Ton einschalten</button></div>`;
    const $ = s => wurzel.querySelector(s), buehne = $('.buehne'), ton = tonwerk();
    const setzen = (e, html) => { if (e._h !== html) { e._h = html; e.innerHTML = html; return true; } return false; };
    const passe = () => { const s = Math.min(wurzel.clientWidth / 1280, wurzel.clientHeight / 720); buehne.style.transform = `translate(${(wurzel.clientWidth - 1280 * s) / 2}px,${(wurzel.clientHeight - 720 * s) / 2}px) scale(${s})`; };
    new ResizeObserver(passe).observe(wurzel); passe();
    if (adresse && root.QR) $('.qr').innerHTML = root.QR.toSvg(adresse, { light: '#d8d2c0', dark: '#04140f' });
    else $('.rechts').innerHTML = '<div style="padding:0 40px;text-align:center;font-size:44px;line-height:1.05">Hier steht am Fernseher der QR-Code</div>';
    const tonAn = () => { ton.an(); setTimeout(() => { if (ton.laeuft()) { $('.tonknopf').hidden = true; ton.naehe(alt ? alt.naehe : 9); } }, 120); };
    $('.tonknopf').onclick = tonAn; addEventListener('keydown', tonAn, { once: true }); ton.an(); tonAn();   // im Kiosk-Modus ohne Klick

    // 3D-Karte, wenn der Browser es kann. Sonst (oder mit /tv?flach=1) bleibt die gezeichnete Karte von oben.
    let karte3d = null;
    if (!flach && root.Karte3D && root.Karte3D.geht()) {
      karte3d = root.Karte3D.bauen($('.raumbild'), $('.schilder'), ok => { if (!ok) { karte3d = null; return; } $('.raumbild').hidden = $('.schilder').hidden = false; $('.karte').style.display = 'none'; wurzel.classList.add('tief'); });
    }

    let alt = null, tippt = 0, uhrSchluessel = '', prostUhr = 0;
    function schreibe(text) {           // Der Bordcomputer tippt
      clearInterval(tippt); const b = $('.bord'); b._t = text;
      if (!text) { b.textContent = ''; return; }
      ton.gong(); let i = 0; b.innerHTML = '<span>Bordcomputer</span><q style="quotes:none"></q>'; const q = b.lastChild;
      tippt = setInterval(() => { i += 2; q.textContent = text.slice(0, i); if (i >= text.length) clearInterval(tippt); }, 45);
    }
    // Gezeichnete Karte. Ein neues Schiff baut sie neu auf, ein entdeckter Raum füllt nur sein Feld.
    let schiff = null, umriss = '';
    const R = id => schiff.R(id);
    function zeichne(karte) {
      schiff = root.Schiff.lies(karte); const u = karte.raeume.map(r => r.id + r.x + r.y).join(), svg = $('.karte');
      if (u !== umriss) {
        umriss = u; const b = schiff.spalten * 238 - 22, ho = schiff.zeilen * 160 - 22; svg.setAttribute('viewBox', `0 0 ${b} ${ho}`);
        svg.style.setProperty('--s', Math.min(1.3, Math.max(b / 960, ho / 456)));   // kleinere Karte, größere Schrift
        svg.innerHTML = `<g class="gaenge"></g>${schiff.raeume.map(r => `<g transform="translate(${X(r)} ${Y(r)})"><path d="${zacken}" fill="#061a14" stroke="#1d5040" stroke-width="2"/><text class="gross21" data-ziel="${r.id}" style="opacity:0" x="12" y="26" font-weight="600" fill="#93b8a8"></text>
            <g class="raum" data-raum="${r.id}" style="opacity:0"></g><g class="raum" data-licht="${r.id}" style="opacity:0"><path d="${zacken}" fill="#f6ecd6" opacity=".1"/></g>
            <g data-defekt="${r.id}"></g><g data-laerm="${r.id}"></g></g>`).join('')}<g class="funde"></g><g class="liegt"></g><g class="es" style="opacity:0">${ALIEN}</g><g class="leute"></g>`;
      }
      let neu = false;
      schiff.raeume.forEach(r => { $(`[data-ziel="${r.id}"]`).textContent = r.name || ''; if (setzen($(`[data-raum="${r.id}"]`), r.art ? `<path d="${zacken}" fill="#0f3529" stroke="#2b6a55" stroke-width="2"/>${MOEBEL[r.art]}<text class="gross21" x="12" y="26" font-weight="600" fill="#f6ecd6">${r.name}</text>` : '')) neu = true; });
      setzen($('.gaenge'), schiff.kanten.map(([a, b]) => { const p = R(a), q = R(b), quer = p.y === q.y, x = quer ? Math.min(X(p), X(q)) + B - 4 : X(p) + B / 2 - 22, y = quer ? Y(p) + H / 2 - 18 : Math.min(Y(p), Y(q)) + H - 4;
        return `<rect x="${x}" y="${y}" width="${quer ? 46 : 44}" height="${quer ? 36 : 42}" fill="#1d5040"/>`; }).join(''));
      if (neu) svg.getBoundingClientRect();       // damit das Aufdecken eingeblendet wird
    }
    const ruestung = m => `<span class="ruestung">${['waffe', 'geraet'].map(p => (m[p] ? `<b class="${eignung(m[p].art, m.rolle)}">${bild(m[p].art)}</b>` : p === 'waffe' ? `<b class="dienst">${bild(m.rolle)}</b>` : '')).join('')}</span>`;
    const platz = (i, n) => [100 + (i - (n - 1) / 2) * Math.min(56, 170 / n), 80];

    function zeige(a) {
      const war = alt || {}; alt = a; if (karte3d) karte3d.zeige(a);
      const lobby = a.phase === 'lobby'; $('.lobby').hidden = !lobby; wurzel.classList.toggle('wartet', lobby);
      const bord = a.karte.start === 'b-messe', b = a.basis; wurzel.classList.toggle('bord', bord);
      if (lobby) {
        const teuer = Object.keys(AUSBAU).map(r => [r, naechste(b, r)]).filter(x => x[1]).sort((x, y) => x[1].kosten - y[1].kosten)[0];
        setzen($('.schiffzeile'), `<b>Bergegut ${b.gut}</b><span>${a.szene ? esc(a.szene) : teuer ? `${teuer[1].kosten <= b.gut ? 'Jetzt möglich' : `Ab ${teuer[1].kosten}`}: ${AUSBAU[teuer[0]].name} Stufe ${b.stufen[teuer[0]] + 1}` : 'Alles ausgebaut'}</span>`);
        $('.gross').hidden = true; schreibe(''); ton.naehe(9);
      }
      // Räume, Licht, Gänge
      const gesehen = new Set(a.entdeckt), belegt = new Set(a.marines.filter(m => !m.ko).map(m => m.raum));
      zeichne(a.karte);
      schiff.raeume.forEach(r => {
        $(`[data-raum="${r.id}"]`).style.opacity = !gesehen.has(r.id) ? 0 : a.dunkel ? (belegt.has(r.id) ? .55 : .05) : belegt.has(r.id) ? 1 : .55;
        $(`[data-licht="${r.id}"]`).style.opacity = a.geraeusch === r.id ? 1 : belegt.has(r.id) && !a.dunkel ? .55 : 0;
        const d = gesehen.has(r.id) && a.defekte[r.id];
        setzen($(`[data-defekt="${r.id}"]`), d ? `<path d="M8 0H192L200 8V32H0V8Z" fill="#e5412d"/><text x="12" y="24" font-size="21" font-weight="700" fill="#fff">${DEFEKTE[d.typ]}${d.rest < 2 ? ', halb' : ''}</text>` : '');
        const l = a.laerm[r.id];
        setzen($(`[data-laerm="${r.id}"]`), l && a.phase !== 'gegner' ? `<circle class="ring" cx="100" cy="80" r="${38 + l * 9}" fill="none" stroke="#f6ecd6" stroke-width="${2 + l}"/><path d="M200 0h-52l10 32h42z" fill="#f6ecd6"/><text x="194" y="22" text-anchor="end" font-size="19" font-weight="700" fill="#04140f">Lärm ${l}</text>` : '');
      });
      wurzel.querySelectorAll('[data-ziel]').forEach(e => { e.style.opacity = !gesehen.has(e.dataset.ziel) && (bord || a.ziele.includes(e.dataset.ziel)) ? bord ? .6 : 1 : 0; });
      setzen($('.funde'), a.dinge.filter(d => d.raum && !d.traeger).map(d => `<g transform="translate(${X(R(d.raum)) + 100} ${Y(R(d.raum)) + 72})"><g class="fund"><circle r="13" fill="#f6ecd6"/><circle r="6" fill="${d.da ? '#5fae7a' : '#e5412d'}"/></g></g>`).join('') + a.ziele.filter(z => gesehen.has(z)).map(z => `<path d="M${X(R(z)) + 8} ${Y(R(z)) - 1}H${X(R(z)) + 192}" stroke="#eda321" stroke-width="6"/>`).join(''));
      setzen($('.liegt'), Object.entries(a.funde).map(([r, f]) => `<g transform="translate(${X(R(r)) + 142} ${Y(R(r)) + 94})"><rect width="52" height="27" fill="#04140f" stroke="#f6ecd6" stroke-width="1.500"/><g fill="#f6ecd6" transform="translate(2 1.500)">${bild(f.art).replace(/^<svg[^>]*>|<\/svg>$/g, '').replace('currentColor', '#f6ecd6')}</g></g>`).join(''));
      // Leute
      const leute = $('.leute');
      if (leute.childElementCount !== a.marines.length || (leute.firstChild && leute.firstChild.dataset.id !== a.marines[0].id)) leute.innerHTML = a.marines.map(m => `<g class="wer" data-id="${esc(m.id)}">${marineSvg(m)}</g>`).join('');
      a.marines.forEach((m, i) => {
        const g = leute.children[i], im = a.marines.filter(x => x.raum === m.raum), r = R(m.raum), p = platz(im.indexOf(m), im.length);
        g.style.transform = `translate(${X(r) + p[0]}px,${Y(r) + p[1]}px)`; g.style.opacity = m.ko ? .4 : 1;
        g.querySelector('[data-teil=tank]').style.transform = `scaleY(${m.glas / 10})`;
        g.querySelector('[data-teil=kern]').style.opacity = m.traegt ? 1 : 0; g.querySelector('[data-teil=licht]').style.opacity = m.ko ? 0 : 1;
      });
      // Das Alien sieht man nur im selben Raum
      const es = $('.es');
      if (a.alien) { const r = R(a.alien); es.style.transition = war.alien ? '' : 'opacity .5s'; es.style.transform = `translate(${X(r) + 100}px,${Y(r) + 58}px) scale(${a.treffer ? 1.5 : 1.05})`; }
      es.style.opacity = a.alien ? .96 : 0;
      $('.schatten').style.opacity = a.phase === 'gegner' && a.naehe <= 2 ? .28 : 0;
      // Vorräte
      if (lobby) return;
      $('.runde').textContent = bord ? `An Bord der ${b.name}` : `Deck 1, Runde ${a.runde || 1}`;
      $('.lage').textContent = { mission: 'Auftrag wählen', ausruesten: 'Ausrüsten', planen: 'Plant gemeinsam', handeln: 'Der Trupp handelt', wurf: 'Angriff', prost: 'Prost-Angriff', gegner: 'Still', leck: 'An die Gläser', ansage: 'Andocken' }[a.phase] || '';
      $('.fasszahl').textContent = a.fass; $('.huelle').textContent = a.huelle;
      $('.fluessig').style.transform = `translateY(${220 * (1 - (a.fassMax ? a.fass / a.fassMax : 0))}px)`;
      [...$('.platten').children].forEach((e, i) => e.classList.toggle('weg', i >= a.huelle));
      setzen($('.trupp'), a.marines.map(m => `<div class="mann ${m.ko ? 'ko' : ''} ${m.glas <= 3 ? 'knapp' : ''}" style="--c:${FARBE[m.rolle]}">${karte3d ? '' : glasSvg(m)}<div><strong>${a.captain === m.id ? AMT : ''}${esc(m.name)} <span>${ROLLEN[m.rolle].nach}</span></strong><em>${m.ko ? karte3d ? 'k.o.' : 'K.o., braucht Rettung' : a.phase === 'ausruesten' ? m.fertig ? 'bereit' : 'wählt' : karte3d && a.phase === 'planen' ? m.fertig ? 'bereit' : 'plant' : a.phase === 'planen' ? m.fertig ? 'bereit' : 'plant noch' : ROLLEN[m.rolle].name}</em>${karte3d ? striche(m.glas, 10) + `<b class="stand">${m.glas}</b>` : ''}${ruestung(m)}</div></div>`).join(''));
      const auf = a.mission ? auftrag(a.mission) : ''; $('.mtitel').textContent = a.mission ? a.mission.name : ''; setzen($('.auftrag'), auf); setzen($('.flachauftrag'), a.mission && !karte3d ? `<b>${a.mission.name}</b><ul>${auf}</ul>` : '');
      if (karte3d) { $('.kfass').textContent = a.fass; $('.khuelle').textContent = a.huelle; setzen($('.kf'), striche(a.fass, a.fassMax)); setzen($('.kh'), striche(a.huelle, a.huelleMax)); $('.konsole').classList.toggle('schlimm', a.huelle <= 6); }
      setzen($('.szene'), a.szene && !['wurf', 'prost', 'leck', 'ende', 'mission', 'ansage'].includes(a.phase) ? `<span>${esc(a.szene)}</span>` : '');
      if (a.spruch !== $('.bord')._t) schreibe(a.spruch);
      // Zeitbalken
      const u = a.phase + a.runde, uhr = $('.uhr');
      if (u !== uhrSchluessel) { uhrSchluessel = u; uhr.style.transition = 'none'; uhr.style.transform = a.rest ? 'none' : 'scaleX(0)'; if (a.rest && ['planen', 'ausruesten'].includes(a.phase)) { uhr.getBoundingClientRect(); uhr.style.transition = `transform ${a.rest}ms linear`; uhr.style.transform = 'scaleX(0)'; } else uhr.style.transform = 'scaleX(0)'; }
      // Große Momente
      const gross = $('.gross'); clearInterval(prostUhr); gross.classList.toggle('offen', ['wurf', 'prost', 'ansage'].includes(a.phase)); gross.classList.toggle('waehlt', a.phase === 'mission');
      let html = '';
      if (a.phase === 'wurf' && a.wurf) html = `<h1>${esc(a.marines.find(m => m.id === a.wurf.id).name)}</h1>${a.wurf.wert ? wuerfel(a.wurf.wert) : '<p>Würfle am Handy</p>'}<p>${a.wurf.frage ? 'Daneben. Überladen und neu würfeln?' : a.wurf.wert ? esc(a.szene.includes('greift') ? '' : a.szene) + '&nbsp;' : `Ab ${a.wurf.ab} ist es ein Treffer`}</p>`;
      if (a.phase === 'leck') html = `<h1>An die Gläser</h1><div class="leckreihe">${a.marines.filter(m => m.echt !== m.glas).map(m => `<div>${karte3d ? `<div class="zahl">${m.glas}</div>` : glasSvg(m, 110, 190) + '<br>'}${esc(m.name)}<small>${m.glas < m.echt ? 'trinkt' : 'schenkt nach'} bis ${m.glas}</small></div>`).join('') || '<p>Alles dicht</p>'}</div>`;
      if (a.phase === 'mission' && a.wahl) { const c = a.marines.find(m => m.id === a.wahl.chef); html = `<h1>${a.wahl.fest ? 'Der Auftrag steht' : 'Welcher Auftrag?'}</h1><div class="karten ${a.wahl.karten.length > 3 ? 'vier' : ''}">${a.wahl.karten.map(k => missionskarte(k, a.wahl.fest ? k.id === a.wahl.fest ? 'gewaehlt' : 'weg' : '')).join('')}</div><p>${a.wahl.fest ? '&nbsp;' : `Captain ${esc(c.name)} ${ROLLEN[c.rolle].nach} entscheidet am Handy, die anderen stimmen ab`}</p>`; }
      if (a.phase === 'ansage' && a.mission) html = `<h1>${a.mission.name}</h1><p style="max-width:820px;color:var(--schaum)">${a.mission.kurz}</p><p style="max-width:820px">${a.mission.sonder}</p>`;
      if (a.phase === 'ende') html = `<h1>${{ sieg: a.mission ? a.mission.sieg : 'Deck geschafft', huelle: 'Die Hülle ist weg', alleKo: 'Niemand ist mehr wach' }[a.ende]}</h1><p>${esc(a.spruch)}</p>${a.lohn ? `<p style="color:var(--schaum)">Bergegut +${a.lohn.gut}, zusammen ${b.gut}.${a.lohn.mit.length ? ` Ins Regal kommt: ${a.lohn.mit.map(x => DINGE[x].name).join(', ')}.` : ''}</p>` : ''}<p style="color:#93b8a8">${a.runde} Runden. Am Handy geht es zurück zum Schiff.</p>`;
      if (a.phase === 'prost' && a.prost) {
        const los = Date.now() + a.prost.los;
        const mal = () => { const r = los - Date.now(); setzen(gross, a.prost.ergebnis ? `<h1>${a.prost.ergebnis === 'ja' ? 'Prost' : 'Zu ungleich'}</h1><p>${esc(a.szene)}</p>` : `<h1>Stoßt an</h1><div class="zahl">${r > 0 ? Math.ceil(r / 1000) : 'Jetzt'}</div><p>Bei „Jetzt“ alle gleichzeitig aufs Handy tippen</p>`); };
        mal(); if (!a.prost.ergebnis) prostUhr = setInterval(mal, 80); gross.hidden = false;
      } else { setzen(gross, html); gross.hidden = !html; }
      // Ton und Rotlicht
      if (a.naehe !== war.naehe) ton.naehe(a.naehe);
      if (a.geraeusch && a.geraeusch !== war.geraeusch) ton.kratzen();
      if (a.treffer && !war.treffer) ton.leck();
      if (a.wurf && a.wurf.wert && !(war.wurf && war.wurf.wert)) ton.wuerfel();
      if (/Treffer|Volltreffer/.test(a.szene) && a.szene !== war.szene) ton.schuss();
      if (Object.keys(a.defekte).length > Object.keys(war.defekte || {}).length) ton.alarm();
      if (a.prost && a.prost.ergebnis && !(war.prost && war.prost.ergebnis)) ton.klirr();
      $('.rotlicht').style.opacity = a.treffer ? karte3d ? .06 : .24 : 0;
    }
    return { zeige, ton: tonAn };
  }
  root.TV = { bauen };
})(self);
