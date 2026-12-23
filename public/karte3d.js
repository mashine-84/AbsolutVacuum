// Das Schiff in 3D. Perspektive wie in Party (schräg von vorn oben, folgt den Figuren), sonst eigener Stil: abgenutzter Stahl,
// Dunkelheit, Lampenkegel, Dunst. Das Raumlicht ist in Blender berechnet (werkstatt/raeume.py) und liegt als Lichtkarte auf den Räumen.
// Karte3D.bauen(canvas, schilder, bereit) → { zeige(ansicht) }. Kennt nur ansichtTV, also nie Geheimes.
(function (root) {
  'use strict';
  const T = root.THREE, { DEFEKTE, ROLLEN } = root.Spiel, { DINGE, bild: symbol } = root.Ausruestung, { ARTEN, GROESSE, lies: liesKarte } = root.Schiff, F3 = root.Figur3D;
  if (!T || !F3) return;
  const M = 1.2, PX = 6.24 * M, PZ = 4.98 * M, NEIG = .8, FOV = 36;
  const mx = r => (r.x - 1.5) * PX, mz = r => (r.y - 1) * PZ;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (v, a, b) => Math.max(a, Math.min(b, v)), sanft = (d, t) => 1 - Math.exp(-d * t), zf = (n = 1) => (Math.random() - .5) * 2 * n;
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const LICHT = { lager: '#ffcf98', kuehl: '#b5d8ff', maschine: '#ffb870', brut: '#c2cf86', schleuse: '#d4e2ff', gang: '#e6ddc4', bar: '#ffa858', aufzug: '#dfeaff', kranken: '#d8f6ff', quartier: '#ffc68c', kern: '#ff9a68', messe: '#ffd6a6', waffen: '#ffe6c4', funk: '#bfeee0', werkstatt: '#ffdcae', training: '#e6ecf2' };

  function lies(buf) {                                     // Netze aus werkstatt/raeume.py
    const n = new DataView(buf).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = {}, c = new T.Color();
    for (const k of kopf) {
      let p = 4 + n + k.ab; const e = k.ecken, g = new T.BufferGeometry(), nimm = (A, m) => { const a = new A(buf.slice(p, p + m * A.BYTES_PER_ELEMENT)); p += m * A.BYTES_PER_ELEMENT; return a; };
      g.setAttribute('position', new T.BufferAttribute(nimm(Float32Array, e * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(nimm(Float32Array, e * 2), 2)); g.setAttribute('uv1', new T.BufferAttribute(nimm(Uint16Array, e * 2), 2, true)); g.setAttribute('normal', new T.BufferAttribute(nimm(Int16Array, e * 3), 3, true));
      const f = nimm(Uint8Array, e * 3), l = new Float32Array(e * 3); p += (4 - (e * 33) % 4) % 4;
      for (let i = 0; i < e; i++) { c.setRGB(f[i * 3] / 255, f[i * 3 + 1] / 255, f[i * 3 + 2] / 255, T.SRGBColorSpace); l.set([c.r, c.g, c.b], i * 3); }
      g.setAttribute('color', new T.BufferAttribute(l, 3)); g.setIndex(new T.BufferAttribute(nimm(Uint32Array, k.index), 1)); g.addGroup(0, k.index - k.boden, 0); if (k.boden) g.addGroup(k.index - k.boden, k.boden, 1); o[k.name] = g;
    }
    return o;
  }
  const bild = (pfad, srgb, kachel) => new Promise((ok, nein) => new T.TextureLoader().load('modelle/' + pfad, t => { if (srgb) t.colorSpace = T.SRGBColorSpace; if (kachel) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; ok(t); }, undefined, () => nein(Error(pfad))));

  function bauen(canvas, schilder, bereit) {
    const G = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    G.shadowMap.enabled = true; G.shadowMap.type = T.PCFSoftShadowMap; G.toneMapping = T.NoToneMapping; G.outputColorSpace = T.LinearSRGBColorSpace; G.info.autoReset = false; G.localClippingEnabled = true;
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 16 / 9, .5, 90), NACHT = new T.Color('#020405'); sc.background = NACHT; sc.fog = new T.FogExp2('#04090a', .014);
    // Spiegelungen: dunkler Raum mit wenigen Leuchten
    const umwelt = (() => { const s = new T.Scene(); s.background = new T.Color('#05080a'); const p = (c, k, x, y, z, a, b) => { const m = new T.Mesh(new T.PlaneGeometry(a, b), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }; p('#cfe2ff', 9, 0, 6, -3, 7, .5); p('#ffc080', 7, 4, 5, 2, .4, 5); p('#9fb8c8', 3, -6, 3, 1, .5, 5); p('#3a4a50', 1, 0, 7, 2, 10, 8); const g = new T.PMREMGenerator(G), t = g.fromScene(s, .02).texture; g.dispose(); return t; })();
    const himmel = new T.HemisphereLight('#5f7480', '#0a0806', .5); sc.add(himmel);
    const haupt = new T.SpotLight('#fff', 0, 16, .78, .75, 1.4); haupt.castShadow = true; haupt.shadow.mapSize.set(1536, 1536); haupt.shadow.bias = -.0007; haupt.shadow.normalBias = .02; haupt.shadow.radius = 4; haupt.shadow.camera.near = 1; sc.add(haupt, haupt.target);
    const neben = [0, 1, 2].map(() => { const l = new T.PointLight('#fff', 0, 7, 1.6); sc.add(l); return l; }), alarm = new T.PointLight('#ff2410', 0, 7, 1.6); sc.add(alarm);
    const kegelM = c => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { f: { value: new T.Color(c) }, k: { value: 0 } }, vertexShader: 'varying float l;varying vec3 n,v;void main(){l=uv.y;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 f;uniform float k;varying float l;varying vec3 n,v;void main(){float r=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(f*k*r*l*l*l,1.);}' });
    const mesh = (g, m, p = sc, s = false) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = s; p.add(x); return x; };
    let O = null, a = null, zeit = 0, fertig = false, stoffe = null;
    let K = null, umriss = ''; const R = id => K.R(id), licht = id => LICHT[R(id).art] || '#cfdadf';   // K: was der Fernseher vom Schiff kennt
    const vorlage = {}, raeume = {}, gaenge = {}, figuren = {}, leute = new Map(), anim = [], laufe = (d, f) => anim.push({ t: 0, d, f });
    let bierM, glasM, stahlM, es = null;

    // ---------- Räume ----------
    // Jede Raumart gibt es einmal als Vorlage. Ein Schiff stellt daraus seine Räume auf, auf Wunsch gespiegelt (flip).
    function neuesSchiff() {
      Object.values(raeume).forEach(q => { sc.remove(q.g); [...q.st, ...q.zu, q.dachM, q.lampe].forEach(m => m.dispose()); }); Object.values(gaenge).forEach(w => { sc.remove(w.m); w.st.forEach(m => m.dispose()); });
      [raeume, gaenge].forEach(o => Object.keys(o).forEach(k => delete o[k])); dunst.forEach(d => { d.ort = null; });
      K.raeume.forEach(r => {
        const g = new T.Group(), innen = new T.Group(), schnitt = new T.Plane(V(0, -1, 0), 3); g.position.set(mx(r), 0, mz(r)); g.scale.setScalar(M); g.add(innen); sc.add(g);
        const q = raeume[r.id] = { r, g, innen, st: [], zu: [], schnitt, f: 1, hell: 0, offen: false, typ: null, defekt: null, ruettel: 0, laerm: 0, lampe: new T.MeshBasicMaterial({ vertexColors: true, clippingPlanes: [schnitt] }) };
        q.dach = new T.Group(); g.add(q.dach); q.dachM = stoffe[0].clone(); q.dachM.transparent = true; mesh(O.dach, [q.dachM, q.dachM], q.dach);
      });
    }
    // Teile ohne eigene Lichtkarte bekommen ein gleichmäßiges Licht in der Farbe des Raums
    const gleich = {}, glatt = farbe => gleich[farbe] || (gleich[farbe] = (() => { const c = new T.Color(farbe).multiplyScalar(.03), t = new T.DataTexture(new Float32Array([c.r, c.g, c.b, 1]), 1, 1, T.RGBAFormat, T.FloatType); t.channel = 1; t.needsUpdate = true; return t; })());
    const teil = (farbe, schnitt) => [stoffe[0], stoffe[1]].map(s => { const m = s.clone(); if (schnitt) m.clippingPlanes = [schnitt]; m.lightMap = glatt(farbe); m.lightMapIntensity = 0; return m; });
    function moebliere(q, r) {           // sobald die Raumart bekannt ist
      const v = vorlage[r.art]; q.art = r.art; q.f = r.flip ? -1 : 1; q.innen.scale.x = q.f;
      q.st = stoffe.slice(0, 2).map(s => { const m = s.clone(); m.clippingPlanes = [q.schnitt]; m.lightMap = v.karte; m.lightMapIntensity = 0; return m; });
      const w = mesh(v.netze.raum, q.st, q.innen, true); w.castShadow = false; mesh(v.netze.licht, q.lampe, q.innen); q.zu = teil(LICHT[r.art], q.schnitt);
    }
    function tueren(q) {                 // beim Entdecken: Durchgänge zu den Nachbarn, Schotts vor allem anderen
      const r = R(q.r.id), nach = K.nachbarn[r.id].map(R), hin = (dx, dy) => nach.find(n => n.x === r.x + dx && n.y === r.y + dy), schott = (art, x, z) => mesh(O[art], q.zu, q.g, true).position.set(x, 0, z);
      if (!hin(1, 0)) schott('schott_e', 2.66, 0); if (!hin(-1, 0)) schott('schott_e', -2.66, 0); if (!hin(0, 1)) schott('schott_s', 0, 2.01); if (!hin(0, -1) && ARTEN[r.art].hinten) schott('schott_n', 0, -1.95);
      nach.forEach(n => { const k = [r.id, n.id].sort().join(); if (gaenge[k]) return; const st = teil('#dfe2d4'), m = mesh(O[n.y === r.y ? 'gang_x' : 'gang_z'], st, sc, true); m.scale.setScalar(M); m.position.set((mx(r) + mx(n)) / 2, 0, (mz(r) + mz(n)) / 2); gaenge[k] = { m, st, a: r.id, b: n.id }; });
    }

    // ---------- Marines ----------
    const SPUR = { funker: '#3fc4a2', techniker: '#5fb0e8', schuetze: '#ff7a30', sanitaeter: '#f2efe4', panzer: '#b08cf0' };
    // Wo ein Gerät am Körper hängt: Knochen, Ort, Drehung, Größe
    const TRAGEN = { schweiss: ['becken', [-.2, -.02, -.1], [0, 1.2, 0], 1], melder: ['becken', [.2, .0, .06], [0, 1.35, 0], 1.1], granate: ['becken', [.2, -.01, .05], [0, 1.3, 0], 1.05], tank: ['becken', [.215, -.02, .03], [0, 1.3, 0], 1.05], platte: ['brust', [0, .12, .2], [-.12, 0, 0], .95] };
    function ruesteUm(f, m) {            // sichtbar an der Figur: Waffe in der Hand, Gerät am Gürtel oder vor der Brust
      const w = 'w_' + (m.waffe ? m.waffe.art : m.rolle), g = m.geraet ? m.geraet.art : null;
      if (f.wArt !== w) { f.wArt = w; f.waffe.geometry = O[w]; }
      if (f.gArt !== g) { f.gArt = g; f.geraet.visible = !!g; if (g) { const [k, p, d, s] = TRAGEN[g]; f.geraet.geometry = O['g_' + g]; f.gKnochen = k; f.gLage = new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(...d)), V(s, s, s)); } }
    }
    function ausruesten(f, rolle) {
      f.wArt = 'w_' + rolle; f.gArt = null; f.waffe = mesh(O['w_' + rolle], [stoffe[2], stoffe[2]], f.g, true); f.waffe.matrixAutoUpdate = false;
      f.geraet = mesh(O.g_tank, [stoffe[2], stoffe[2]], f.g, true); f.geraet.matrixAutoUpdate = false; f.geraet.visible = false;
      f.tank = new T.Group(); f.tank.matrixAutoUpdate = false; f.g.add(f.tank); const z = (r, y, l, m) => { const x = mesh(new T.CylinderGeometry(r, r, l, 20), m, f.tank); x.position.set(0, y, -.262); return x; };
      f.bier = z(.052, 0, .27, bierM.clone()); z(.06, 0, .285, glasM); z(.066, .15, .03, stahlM); z(.066, -.15, .03, stahlM);
      f.lampe = mesh(new T.SphereGeometry(.024, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(3, 2.8, 2.3) }), f.g); f.lampe.matrixAutoUpdate = false;
      const kg = new T.CylinderGeometry(.02, 1.15, 5.2, 28, 1, true); kg.translate(0, -2.6, 0); kg.rotateX(-Math.PI / 2); f.kegel = mesh(kg, kegelM('#ffe9c4'), f.g); f.kegel.matrixAutoUpdate = false;
      f.strahl = new T.SpotLight('#ffe6bd', 0, 9, .3, .55, 1.3); f.g.add(f.strahl, f.strahl.target); f.strahl.matrixAutoUpdate = f.strahl.target.matrixAutoUpdate = false;
      f.becher = mesh(new T.CylinderGeometry(.045, .038, .11, 16), bierM, f.g); f.becher.matrixAutoUpdate = false; f.blitz = mesh(new T.SphereGeometry(.09, 8, 6), new T.MeshBasicMaterial({ color: new T.Color(9, 6, 2.4) }), f.g); f.blitz.matrixAutoUpdate = false; f.blitz.visible = false;
    }
    function neuerMarine(m, i) { const r = R(m.raum); return { i, f: figuren[m.rolle], rolle: m.rolle, x: mx(r), z: mz(r) + .8, yaw: 0, ziel: 0, weg: [], stand: m.glas }; }

    // ---------- Kleinteile ----------
    let kern = null, crew = null; const dinge = [], funde = [], regal = [], lichtM = new T.MeshBasicMaterial({ color: '#ffa030' }); const ringe = [], funken = [], dunst = [];
    const FM = { strom: [5, 4, 2], rohr: [1.1, .5, .08], riss: [.7, 1, 1.4], schuss: [6, 3.6, 1.2], blut: [1.2, .5, .06] }, funkeG = new T.SphereGeometry(.016, 5, 4), funkeM = {}; for (const n in FM) funkeM[n] = new T.MeshBasicMaterial({ color: new T.Color(...FM[n]) });
    function funke(art, x, y, z, vx, vy, vz, l) { if (funken.length > 140) return; const m = mesh(funkeG, funkeM[art]); m.position.set(x, y, z); funken.push({ m, v: V(vx, vy, vz), l, l0: l, g: art === 'riss' ? 0 : 9 }); }
    const rauchBild = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); for (let i = 0; i < 70; i++) { const w = Math.random() * 7, d = Math.random() * 74, r = 22 + Math.random() * 44, x = 128 + Math.cos(w) * d, y = 128 + Math.sin(w) * d, v = g.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, 'rgba(255,255,255,.075)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, 256, 256); } const v = g.createRadialGradient(128, 128, 20, 128, 128, 126); v.addColorStop(0, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = v; g.fillRect(0, 0, 256, 256); return new T.CanvasTexture(c); })();
    for (let i = 0; i < 26; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: rauchBild, transparent: true, depthWrite: false, opacity: 0, blending: T.AdditiveBlending, rotation: Math.random() * 6 })); s.scale.setScalar(2.2 + Math.random() * 2.6); sc.add(s); dunst.push({ s, t: Math.random() * 9, d: 8 + Math.random() * 7, x: zf(3), z: zf(2.3), i }); }
    const schild = {}, dasSchild = (id, klasse) => schild[id] || (schild[id] = (() => { const d = document.createElement('div'); d.className = 'schild ' + klasse; schilder.appendChild(d); return d; })());

    // ---------- Neuer Stand ----------
    let wackel = 0, dunkelT = 0, hellung = 1.3;
    function zeige(neu) {
      const war = a; a = neu; if (!fertig) return;
      K = liesKarte(a.karte); const u = a.karte.raeume.map(r => r.id + r.x + r.y).join() + a.karte.start, neuGebaut = u !== umriss; if (neuGebaut) { umriss = u; neuesSchiff(); }
      K.raeume.forEach(r => { if (r.art && !raeume[r.id].art) moebliere(raeume[r.id], r); });
      const frisch = !war || neuGebaut || a.runde < war.runde || (a.phase === 'lobby' && war.phase !== 'lobby');
      if (frisch) { leute.clear(); Object.values(figuren).forEach(f => { f.g.visible = false; });  es.durst = .3; es.sicht = false; kam.los = false; }
      a.entdeckt.forEach(id => { const q = raeume[id]; if (q.offen) return; q.offen = true; tueren(q); if (frisch) { q.dach.visible = false; q.hell = .6; return; } q.hell = 0; laufe(.9, k => { q.dachM.opacity = 1 - k; if (k >= 1) q.dach.visible = false; }); });
      const da = new Set(a.marines.map(m => m.id)); [...leute.keys()].forEach(id => { if (!da.has(id)) { leute.get(id).f.g.visible = false; leute.delete(id); } });
      a.marines.forEach((m, i) => { let p = leute.get(m.id); if (p && p.rolle !== m.rolle) { p.f.g.visible = false; leute.delete(m.id); p = null; } if (!p) leute.set(m.id, neuerMarine(m, i)); leute.get(m.id).i = i; });
      a.marines.forEach(m => {
        const p = leute.get(m.id), im = a.marines.filter(x => x.raum === m.raum), n = im.length, j = im.indexOf(m), r = R(m.raum), ax = a.alien === m.raum;
        const sx = n === 1 ? (ax ? -1.35 : .15) : (j - (n - 1) / 2) * Math.min(1.35, 4.6 / n) - (ax ? .5 : 0), sz = .95 + (n > 1 && j % 2 ? -.42 : 0), z = { x: mx(r) + sx, z: mz(r) + sz };
        if (p.raum && p.raum !== m.raum && !m.ko) { const v = R(p.raum), q = v.y === r.y, vx = Math.sign(r.x - v.x), vz = Math.sign(r.y - v.y); p.weg = [{ x: q ? mx(v) + vx * 2.6 : mx(v), z: q ? mz(v) : mz(v) + vz * 1.6 }, { x: q ? mx(r) - vx * 2.6 : mx(r), z: q ? mz(r) : mz(r) - vz * 1.6 }, z]; }
        else if (p.sx !== sx || p.sz !== sz) { if (p.raum) p.weg = [z]; else { p.x = z.x; p.z = z.z; } }
        p.sx = sx; p.sz = sz; p.raum = m.raum; p.ko = m.ko; p.angst = ax; p.grund = [.35, -.45, .2, -.3][p.i % 4]; p.prost = !!(a.phase === 'prost' && a.prost && a.prost.ids.includes(m.id)); p.zielt = (ax || (a.wurf && a.wurf.id === m.id)) && !p.prost;
      });
      // Alien: im Raum eines Marines zu sehen, sonst nur kurz als Umriss, wenn es durch einen offenen Raum huscht
      const wo = a.alien || (a.geraeusch && raeume[a.geraeusch].offen ? a.geraeusch : null), opfer = a.treffer && leute.get(a.treffer.id);
      if (wo) { const r = R(wo), zx = mx(r) + (a.alien ? 1.0 : 0), zz = mz(r) - (a.alien ? .55 : 0); if (!es.sicht) { const v = R(K.nachbarn[wo].find(n => !a.marines.some(m => m.raum === n)) || K.nachbarn[wo][0]); es.x = zx + (mx(v) - zx) * .5; es.z = zz + (mz(v) - zz) * .5; es.yaw = Math.atan2(zx - es.x, zz - es.z); es.neu = true; es.sicht = true; dunkelT = .55; } es.zx = zx; es.zz = zz; es.weg = 0; }
      else if (es.sicht && !es.weg) { es.weg = .5; dunkelT = .5; }
      const nah = opfer || (a.alien && a.marines.filter(m => m.raum === a.alien && !m.ko).map(m => leute.get(m.id))[0]); es.blick = nah ? Math.atan2(nah.x - es.zx, nah.z - es.zz) : 0;
      if (a.treffer && !(war && war.treffer)) { es.schlag = .7; es.durst = Math.min(1, es.durst + .1 * a.treffer.n); setTimeout(() => { if (!opfer) return; wackel = .16; opfer.rueck = 1; dunkelT = .25; for (let i = 0; i < 34; i++) funke('blut', opfer.x, 1.25, opfer.z, zf(2.4), 1 + Math.random() * 2.6, zf(2.4), .9); }, 330); }
      if (a.geraeusch && !raeume[a.geraeusch].offen && !(war && war.geraeusch === a.geraeusch)) raeume[a.geraeusch].ruettel = 1.2;
      if (a.wurf && /Treffer|Volltreffer|Daneben/.test(a.szene) && !(war && war.szene === a.szene)) { const p = leute.get(a.wurf.id); if (p) p.schuss = { n: p.rolle === 'schuetze' ? 5 : 2, t: 0, trifft: !/Daneben/.test(a.szene) }; }
      K.raeume.forEach(r => {
        const q = raeume[r.id], d = q.offen && a.defekte[r.id] ? a.defekte[r.id].typ : null; q.laerm = a.phase === 'gegner' ? 0 : a.laerm[r.id] || 0; if (q.typ === d) return;
        if (q.defekt) q.innen.remove(q.defekt); q.typ = d; q.defekt = d ? mesh(O[{ riss: 'riss', rohr: 'rohr', strom: 'sicherung' }[d]], [stoffe[2], stoffe[2]], q.innen, true) : null; if (d) { q.defekt.position.set(1.5, d === 'riss' ? .1 : .2, -1.72); if (war && !frisch) { wackel = .14; dunkelT = .4; } }
      });
      // Gegenstände der Mission: Kern, Kisten, Ladungen, Hebel, der Überlebende
      const soll = a.dinge.map(d => ({ ...d })); a.hebel.forEach(r => soll.push({ art: 'hebel', raum: r, traeger: null }));
      while (dinge.length) sc.remove(dinge.pop().m); kern.visible = false; crew.da = null;
      soll.forEach((d, i) => { if (d.art === 'mensch') { crew.da = d; return; } let m = kern; if (d.art === 'kern') kern.visible = true; else { m = mesh(O[d.art], [stoffe[2], stoffe[2]], sc, true); m.scale.setScalar(M); dinge.push({ m, d, i }); } if (d.art === 'kern') kern.d = d; });
      // Funde liegen auf einer Kiste vorn im Raum, mit einem kleinen Blinklicht
      while (funde.length) sc.remove(funde.pop());
      Object.entries(a.funde).forEach(([id, x]) => { const r = R(id), f = raeume[id].f, g = new T.Group(), w = DINGE[x.art].platz === 'waffe'; g.position.set(mx(r) + f * 1.98, 0, mz(r) + 1.12); g.rotation.y = -.35 * f; sc.add(g); mesh(O.fundkiste, [stoffe[2], stoffe[2]], g, true);
        const d = mesh(O[(w ? 'w_' : 'g_') + x.art], [stoffe[2], stoffe[2]], g, true); if (w) { d.scale.setScalar(1.25); d.rotation.set(0, Math.PI / 2, Math.PI / 2 - .12, 'YXZ'); d.position.set(-.3, .4, .02); } else { d.scale.setScalar(1.7); d.rotation.set(-.5, .3, 0); d.position.set(0, x.art === 'platte' ? .56 : .54, 0); }
        g.licht = mesh(new T.SphereGeometry(.022, 8, 6), lichtM, g); g.licht.position.set(.3, .37, .18); funde.push(g); });
      regale(); beschrifte();
    }
    // Waffenkammer der eigenen Basis: Was noch da ist, hängt an der Wand oder liegt auf der Werkbank
    let regalStand = '';
    function regale() {
      const l = a.basis && a.basis.lager, s = l ? JSON.stringify(l) + umriss : ''; if (s === regalStand) return; regalStand = s; while (regal.length) { const x = regal.pop(); if (x.parent) x.parent.remove(x); } if (!l) return;
      const g = raeume['b-waffen'].innen, lege = art => { const w = DINGE[art].platz === 'waffe', m = mesh(O[(w ? 'w_' : 'g_') + art], [stoffe[2], stoffe[2]], g, true); regal.push(m); return m; }, eigen = l.filter(x => x.eigen), grund = l.filter(x => !x.eigen);
      grund.filter(x => DINGE[x.art].platz === 'waffe').forEach((x, i) => { for (let k = 0; k < x.rest; k++) { const m = lege(x.art); m.scale.setScalar({ bolzen: 1.9, flammen: 1.35 }[x.art] || 1.2); m.rotation.set(-.35, Math.PI / 2, 0, 'YXZ'); m.position.set(-1.75 + i * 1.4, 1.2 - k * .3, -1.56); } });
      grund.filter(x => DINGE[x.art].platz === 'geraet').forEach((x, i) => { for (let k = 0; k < x.rest; k++) { const m = lege(x.art); m.scale.setScalar(x.art === 'platte' ? .7 : 1); m.rotation.set(x.art === 'platte' ? -.3 : 0, k * .4 - .3, 0); m.position.set(-1.85 + i * .84 + k * .23, x.art === 'platte' ? .75 : .74, -1.36 + (k % 2) * .1); } });
      eigen.forEach((x, i) => { if (!x.rest) return; const w = DINGE[x.art].platz === 'waffe', m = lege(x.art); m.scale.setScalar(.9); m.rotation.set(0, w ? 1.3 : .4, 0); m.position.set(2.0, w ? .72 : .74, -1.42 + i * .16); });
    }
    function beschrifte() {
      Object.values(schild).forEach(d => { d.da = false; });
      const bord = a.karte.start === 'b-messe';   // auf dem eigenen Schiff sind auch die verschlossenen Räume beschriftet
      K.raeume.forEach(r => { const q = raeume[r.id]; const ziel = a.ziele.includes(r.id); if (!q.offen && !ziel && !bord) return; const d = a.defekte[r.id], s = dasSchild('r' + r.id, 'ort'); s.da = true; s.ziel = ziel; s.ort = q.offen ? [mx(r) - 3, 2.95, mz(r) - 2.4] : [mx(r) - 1.2, 1.6, mz(r)]; const h = `<b class="${q.offen ? '' : 'zu'}">${r.name}</b>${bord && !q.offen ? `<i class="v">außer Betrieb</i>` : ''}${d && q.offen ? `<i class="d">${DEFEKTE[d.typ]}${d.rest < 2 ? ', halb' : ''}</i>` : ''}${ziel ? '<i class="z">Ziel</i>' : ''}${a.funde[r.id] ? `<i class="f">${symbol(a.funde[r.id].art)}</i>` : ''}${q.laerm ? `<i class="l">Lärm ${q.laerm}</i>` : ''}`; if (s._h !== h) s.innerHTML = s._h = h; });
      a.marines.forEach(m => { const s = dasSchild('m' + m.id, 'wer3'); s.da = true; s.p = leute.get(m.id); s.style.setProperty('--c', SPUR[m.rolle]); if (s._h !== m.name) { s._h = m.name; s.innerHTML = esc(m.name); } });
      Object.values(schild).forEach(d => { d.style.display = d.da ? '' : 'none'; });
    }

    // ---------- Kamera ----------
    const kam = { x: 0, z: 0, d: 12, n: NEIG, los: false }, hf = Math.tan(FOV * Math.PI / 360);
    function kamera(dt) {
      const ziele = [], raum = (id, w = 1) => { const r = R(id); ziele.push([mx(r), mz(r), w]); }, da = a.marines.filter(m => !m.ko); let nah = 0, links = 0;
      const akt = a.wurf ? a.marines.find(m => m.id === a.wurf.id) : a.treffer ? a.marines.find(m => m.id === a.treffer.id) : null;
      if (a.phase === 'lobby') { ['b-waffen', 'b-messe', 'b-funk'].forEach(r => raum(r)); nah = .3; links = -1.6; }
      else if (a.phase === 'mission') { raum(a.karte.start); nah = .2; }
      else if (a.phase === 'ausruesten') { raum('b-waffen'); nah = .24; }
      else if (a.phase === 'prost' && a.prost) { raum(a.marines.find(x => x.id === a.prost.ids[0]).raum); nah = .22; links = 1.6; }
      else if (akt) { raum(akt.raum); nah = .22; links = a.wurf ? 1.6 : 0; }
      else if (a.phase === 'gegner' && a.geraeusch) { raum(a.geraeusch); nah = .1; }
      else { (da.length ? da : a.marines).forEach(m => raum(m.raum)); if (a.phase === 'planen') nah = -.1; }
      if (!ziele.length) raum(a.karte.start);
      const xs = ziele.map(z => z[0]), zs = ziele.map(z => z[1]), l = Math.min(...xs) - 3, r = Math.max(...xs) + 3, o = Math.min(...zs) - 2.3, u = Math.max(...zs) + 2.5;
      const zd = Math.max((r - l) / 2 / (hf * 16 / 9 * .8), ((u - o) / 2 * Math.sin(NEIG) + 1.1) / (hf * .78)) * (1 - nah) + 1.1, k = kam.los ? sanft(a.phase === 'planen' ? 1.7 : 2.4, dt) : 1; kam.los = true;
      kam.x += ((l + r) / 2 - links - kam.x) * k; kam.z += ((o + u) / 2 - kam.z) * k; kam.d += (zd - kam.d) * k; kam.n += (NEIG - Math.max(0, nah) * .55 - kam.n) * k; wackel *= Math.exp(-dt * 5);
      const hand = Math.sin(zeit * .53) * .05 + Math.sin(zeit * 1.31) * .016, n = kam.n; cam.position.set(kam.x + hand + zf(wackel), .9 + Math.sin(n) * kam.d + Math.sin(zeit * .71) * .03 + zf(wackel), kam.z + Math.cos(n) * kam.d); cam.lookAt(kam.x, .8, kam.z);
    }

    // ---------- Nachbearbeitung: Leuchten, Filmkurve, Vignette, Korn ----------
    const NB = (() => {
      const qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new T.Mesh(new T.PlaneGeometry(2, 2)); q.frustumCulled = false; qs.add(q); const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', mat = (fs, un) => new T.ShaderMaterial({ uniforms: un, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false }), ziel = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, ...o });
      const voll = ziel({ samples: 4 }), b = [ziel({ depthBuffer: false }), ziel({ depthBuffer: false }), ziel({ depthBuffer: false }), ziel({ depthBuffer: false })];
      const hell = mat('uniform sampler2D t;uniform vec2 p;varying vec2 u;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 s=min(texture2D(t,u+p*vec2(i%2==0?-1.:1.,i<2?-1.:1.)).rgb,vec3(12.));c+=s;}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75,2.2,l),1.);}', { t: { value: null }, p: { value: new T.Vector2() } });
      const weich = mat('uniform sampler2D t;uniform vec2 p;varying vec2 u;void main(){vec3 c=texture2D(t,u).rgb*.2;for(int i=1;i<5;i++){float f=float(i),w=exp(-f*f*.14)*.171;c+=(texture2D(t,u+p*f*1.5).rgb+texture2D(t,u-p*f*1.5).rgb)*w;}gl_FragColor=vec4(c,1.);}', { t: { value: null }, p: { value: new T.Vector2() } });
      const ende = mat(`uniform sampler2D t,b,c;uniform float z,k,rot;varying vec2 u;float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
        vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
        void main(){vec2 d=u-.5;float r2=dot(d,d);vec3 s;s.r=texture2D(t,u+d*r2*.006).r;s.g=texture2D(t,u).g;s.b=texture2D(t,u-d*r2*.006).b;s+=texture2D(b,u).rgb*.5+texture2D(c,u).rgb*.6;s*=k;s*=1.-r2*1.25;
        float l=dot(s,vec3(.3,.59,.11));s=mix(vec3(l),s,.86);s=mix(s,s*vec3(.8,1.02,1.06)+vec3(0.,.0012,.0016),1.-smoothstep(0.,.35,l));s.r+=rot*(.05+.3*r2);s=film(s);s=pow(s,vec3(1./2.2));s+=(h(u*vec2(1280.,720.)+fract(z)*97.)-.5)*(.055-.03*l);gl_FragColor=vec4(s,1.);}`, { t: { value: null }, b: { value: null }, c: { value: null }, z: { value: 0 }, k: { value: 1.25 }, rot: { value: 0 } });
      const gang = (m, t, z) => { q.material = m; m.uniforms.t.value = t; G.setRenderTarget(z); G.render(qs, qc); };
      return { groesse(w, h) { voll.setSize(w, h); b[0].setSize(w >> 2, h >> 2); b[1].setSize(w >> 2, h >> 2); b[2].setSize(w >> 4, h >> 4); b[3].setSize(w >> 4, h >> 4); this.w = w; this.h = h; }, ende,
        male() { if (root.__ohneBild) return; const w = this.w, h = this.h;   // __ohneBild: für Tests ohne Grafikkarte
          G.setRenderTarget(voll); G.render(sc, cam); hell.uniforms.p.value.set(1 / w, 1 / h); gang(hell, voll.texture, b[0]); weich.uniforms.p.value.set(4 / w, 0); gang(weich, b[0].texture, b[1]); weich.uniforms.p.value.set(0, 4 / h); gang(weich, b[1].texture, b[0]); weich.uniforms.p.value.set(16 / w, 0); gang(weich, b[0].texture, b[2]); weich.uniforms.p.value.set(0, 16 / h); gang(weich, b[2].texture, b[3]); ende.uniforms.b.value = b[0].texture; ende.uniforms.c.value = b[3].texture; ende.uniforms.z.value = zeit; gang(ende, voll.texture, null); } };
    })();

    // ---------- Bild ----------
    const auf = V(), VOR = V(0, 0, 1), m1 = new T.Matrix4(), v1 = V(), v2 = V(), q1 = new T.Quaternion(), EINS = V(1, 1, 1); let bw = 0, guete = 1, bilder = 0, mess = 0;
    function groesse() { const r = canvas.getBoundingClientRect(), w = Math.round(Math.min(1920, r.width * Math.min(2, root.devicePixelRatio || 1)) * guete) & ~15; if (!w || w === bw) return; bw = w; const h = Math.round(w * 9 / 16); G.setPixelRatio(1); G.setSize(w, h, false); NB.groesse(w, h); cam.setViewOffset(w, h, w * .085, h * .07, w, h); }
    function gehen(p, dt) {
      p.geht = false; if (p.weg.length) { const z = p.weg[0], dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz), s = Math.min(d, 5.4 * dt); if (d < .04) p.weg.shift(); else { p.x += dx / d * s; p.z += dz / d * s; p.ziel = Math.atan2(dx, dz); p.geht = true; } }
      if (!p.geht) p.ziel = es.sicht && p.angst && !p.prost ? Math.atan2(es.x - p.x, es.z - p.z) : p.prost ? p.grund * .6 : p.grund + Math.sin(zeit * .27 + p.i * 2.3) * (a.phase === 'lobby' ? .15 : .5) + (a.phase === 'lobby' ? 0 : [0, 1.5, -1.3, .4][p.i % 4]);
      let w = p.ziel - p.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); p.yaw += w * sanft(p.geht ? 9 : 4, dt);
    }
    function bildchen(dt) {
      zeit += dt; groesse(); dunkelT = Math.max(0, dunkelT - dt);
      for (const x of [...anim]) { x.t += dt; const k = Math.min(1, x.t / x.d); x.f(k); if (k >= 1) anim.splice(anim.indexOf(x), 1); }
      const still = a.phase === 'gegner', nah = a.naehe <= 1 && a.phase !== 'lobby', aus = dunkelT > 0 ? (Math.sin(zeit * 71) > .3 ? .5 : .06) : 1;
      const belegt = new Set(a.marines.filter(m => !m.ko).map(m => m.raum)), blickR = (a.wurf || a.treffer) ? a.marines.find(m => m.id === (a.wurf || a.treffer).id).raum : a.alien || (a.phase === 'gegner' && a.geraeusch) || [...belegt][0] || a.karte.start;
      ringe.forEach(o => { o.visible = false; });
      K.raeume.forEach((r, i) => {
        const q = raeume[r.id], fl = q.typ || r.id === a.alien || (nah && belegt.has(r.id)) ? (Math.sin(zeit * 31 + i * 7) * Math.sin(zeit * 5.7 + i) > .5 ? .35 : 1) : (Math.sin(zeit * 47 + i * 3) * Math.sin(zeit * .9 + i * 5) > .96 ? .5 : 1);
        const soll = (!q.offen ? 0 : belegt.has(r.id) ? 1 : a.karte.start === 'b-messe' ? .8 : .48) * (a.dunkel ? .07 : 1) * (still ? .6 : 1); q.hell += (soll - q.hell) * sanft(3.5, dt); const h = q.hell * fl * (belegt.has(r.id) || r.id === a.alien ? aus : 1);
        q.st.forEach(m => { m.lightMapIntensity = h * 15; m.envMapIntensity = .06 + h * .5; }); q.zu.forEach(m => { m.lightMapIntensity = h * 15; m.envMapIntensity = .06 + h * .5; }); q.lampe.color.setScalar(.03 + h * 3.4);
        // Verdeckt die Rückwand dieses Raums jemanden im Raum dahinter? Dann wird sie auf Hüfthöhe geschnitten.
        const vorn = K.raeume.some(n => n.x === r.x && n.y === r.y - 1 && (belegt.has(n.id) || n.id === a.alien || n.id === a.geraeusch)); q.schnitt.constant += ((vorn ? .62 : 3) - q.schnitt.constant) * sanft(5, dt);
        if (q.ruettel > 0) { q.ruettel -= dt; q.dach.position.y = Math.abs(Math.sin(zeit * 43)) * .05 * Math.max(0, q.ruettel); q.dach.rotation.z = Math.sin(zeit * 39) * .008 * Math.max(0, q.ruettel); }
        const o = ringe[i]; o.visible = !!q.laerm; if (q.laerm) { const k = (zeit * .7) % 1; o.position.set(mx(r), .04, mz(r) + .3); o.scale.setScalar(.5 + k * (1 + q.laerm * .32)); o.material.opacity = (1 - k) * .5; }
      });
      Object.values(gaenge).forEach(w => { const h = Math.max(raeume[w.a].hell, raeume[w.b].hell); w.st.forEach(m => { m.lightMapIntensity = h * 95; m.envMapIntensity = .06 + h * .6; }); });
      const bq = raeume[blickR], hl = Math.max(.05, bq.hell) * aus * (a.dunkel ? .2 : 1); haupt.color.set(licht(blickR)); haupt.intensity = 46 * hl; haupt.position.set(mx(bq.r) + 1.3, 4.9, mz(bq.r) + 1.5); haupt.target.position.set(mx(bq.r) - .1, 0, mz(bq.r) + .3);
      const rest = [...belegt].filter(x => x !== blickR); neben.forEach((l, i) => { const id = rest[i]; l.intensity = id ? 9 * raeume[id].hell : 0; if (id) { l.position.set(mx(R(id)), 2.7, mz(R(id)) + .2); l.color.set(licht(id)); } });
      lichtM.color.setRGB(3.2, 1.5, .3).multiplyScalar(Math.sin(zeit * 3) > .3 ? 1 : .15);
      himmel.intensity = a.dunkel ? .2 : still ? .5 : .85;
      const kaputt = K.raeume.filter(r => raeume[r.id].typ), k0 = kaputt[0]; alarm.intensity = k0 ? Math.max(0, Math.sin(zeit * 4.2)) * 9 : 0; if (k0) alarm.position.set(mx(k0) + 1.9 * raeume[k0.id].f, 2.1, mz(k0) - 1.5);
      kaputt.forEach(r => { const t = raeume[r.id].typ, x = mx(r) + 1.8 * raeume[r.id].f, z = mz(r) - 1.95; if (Math.random() > dt * (t === 'strom' ? 5 : 26)) return; if (t === 'strom') for (let i = 0; i < 14; i++) funke('strom', x, 1.2, z, zf(2), Math.random() * 2, Math.random() * 2.6, .55); else if (t === 'rohr') funke('rohr', x + zf(.1), 1.3, z + .1, zf(.25), .3, .6, .8); else funke('riss', x + zf(1.6), .3 + Math.random() * 1.6, z + 1.5 + Math.random() * 1.6, 0, 0, -3.4, .6); });
      for (const f of [...funken]) { f.l -= dt; f.v.y -= f.g * dt; f.m.position.addScaledVector(f.v, dt); if (f.m.position.y < .02) { f.m.position.y = .02; f.v.multiplyScalar(.2); } const s = Math.max(.01, f.l / f.l0); f.m.scale.set(s, s * (1 + Math.min(5, f.v.length() * .5)), s); f.m.quaternion.setFromUnitVectors(V(0, 1, 0), v1.copy(f.v).normalize()); if (f.l <= 0) { sc.remove(f.m); funken.splice(funken.indexOf(f), 1); } }
      const orte = [...belegt]; dunst.forEach(d => { d.t += belegt.has(d.ort) ? dt : dt * 3; d.s.visible = d.i < 9 * orte.length; if (d.t > d.d || !d.ort) { d.t = 0; d.ort = orte[Math.floor(Math.random() * orte.length)] || a.karte.start; d.x = zf(2.8); d.z = zf(2.1); d.c = new T.Color(licht(d.ort)); } const r = R(d.ort), k = Math.sin(d.t / d.d * Math.PI), oben = d.i % 3 === 0; d.s.position.set(mx(r) + d.x + d.t * .12, oben ? 1.7 : .35, mz(r) + d.z); d.s.material.rotation += dt * .02; d.s.material.color.copy(d.c); d.s.material.opacity = k * (oben ? .12 : .22) * raeume[d.ort].hell * (raeume[d.ort].typ === 'rohr' ? 2 : 1); });
      a.marines.forEach(m => {
        const p = leute.get(m.id); if (!p) return; const f = p.f; f.g.visible = true; gehen(p, dt);
        if (p.schuss) { const s = p.schuss; s.t -= dt; if (s.t <= 0) { if (s.n-- <= 0) p.schuss = null; else { s.t = .11; p.rueck = 1; f.blitzT = .05; const o = f.muendung || V(p.x, 1.2, p.z), r = V(Math.sin(p.yaw), .02, Math.cos(p.yaw)); for (let i = 0; i < 6; i++) funke('schuss', o.x, o.y, o.z, r.x * 14 + zf(1.6), r.y * 14 + zf(1.4), r.z * 14 + zf(1.6), .16); if (s.trifft && es.sicht) { es.zuck = .2; for (let i = 0; i < 5; i++) funke('blut', es.x + zf(.4), 1.6, es.z + zf(.4), zf(2), 1 + Math.random() * 2, zf(2), .6); } } } }
        F3.marine(f, p, dt, zeit); const kb = f.kn.brust.matrixWorld, kk = f.kn.kopf.matrixWorld;
        f.tank.matrix.copy(kb).multiply(m1.makeTranslation(0, .16, 0)); p.stand += (m.glas - p.stand) * sanft(2.2, dt); const s = Math.max(.004, p.stand / 10); f.bier.scale.y = s; f.bier.position.y = -.135 + .135 * s; f.bier.material.emissiveIntensity = 1.5 + Math.sin(zeit * 2 + p.i) * .15; f.tank.children.forEach(c => c.updateMatrix());
        ruesteUm(f, m); if (f.gArt) f.geraet.matrix.copy(f.kn[f.gKnochen].matrixWorld).multiply(f.gLage);
        const liegt = m.ko; f.waffe.visible = !(p.prost && p.pa > .6) || true; f.waffe.matrix.multiplyMatrices(f.wurzel, m1.compose(liegt ? V(.55, .9, .1) : p.wp, p.wq, EINS));
        f.muendung = V(0, .03, .74).applyMatrix4(f.waffe.matrix); f.blitzT = Math.max(0, (f.blitzT || 0) - dt); f.blitz.visible = f.blitzT > 0; f.blitz.matrix.makeTranslation(f.muendung.x, f.muendung.y, f.muendung.z);
        // Helmlampe: Punkt, Kegel in der Luft, Lichtfleck
        f.lampe.matrix.copy(kk).multiply(m1.makeTranslation(.146, .19, .08)); v1.setFromMatrixPosition(f.lampe.matrix); q1.setFromRotationMatrix(m1.extractRotation(kk)); v2.set(0, -.2, 1).normalize().applyQuaternion(q1); const an = m.ko ? .25 * (Math.sin(zeit * 17) > 0) : 1;
        f.kegel.matrix.compose(v1, new T.Quaternion().setFromUnitVectors(VOR, v2), EINS); f.kegel.material.uniforms.k.value = (a.dunkel || still ? .2 : .1) * an; f.strahl.position.copy(v1); f.strahl.target.position.copy(v1).addScaledVector(v2, 3); f.strahl.updateMatrix(); f.strahl.target.updateMatrix(); f.strahl.intensity = (a.dunkel || still ? 46 : 20) * an;
        f.becher.visible = p.pa > .5; if (f.becher.visible) f.becher.matrix.copy(f.kn.handR.matrixWorld).multiply(m1.makeTranslation(-.06, -.1, .06));
      });
      // Alien
      if (es.sicht) {
        const dx = es.zx - es.x, dz = es.zz - es.z, d = Math.hypot(dx, dz), s = Math.min(d, 4.6 * dt); es.laeuft = d > .05; if (es.laeuft) { es.x += dx / d * s; es.z += dz / d * s; } let w = (d > .4 ? Math.atan2(dx, dz) : es.blick) - es.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); es.yaw += w * sanft(5, dt); es.zuck = Math.max(0, (es.zuck || 0) - dt);
        F3.alien(es.f, es, dt, zeit); es.f.g.visible = true; es.voll += (es.durst - es.voll) * sanft(1.2, dt); const v = es.voll; es.sack.matrix.copy(es.f.kn.brust.matrixWorld).multiply(m1.compose(V(0, .2, -.32), q1.setFromEuler(new T.Euler(.42, 0, 0)), V(.13 + v * .11, .1 + v * .1 + Math.sin(zeit * 2.6) * .006, .27 + v * .13))); es.sack.material.emissiveIntensity = .55 + v * .5 + Math.sin(zeit * 2.6) * .14; es.licht.position.setFromMatrixPosition(es.sack.matrix); es.licht.intensity = 1.6 + v * 2;
        if (es.weg) { es.weg -= dt; if (es.weg <= 0) { es.weg = 0; es.sicht = false; es.f.g.visible = false; es.licht.intensity = 0; } }
      }
      // Getragenes hängt an der Hüfte oder am Arm, Abgelegtes steht im Raum
      dinge.forEach(({ m, d, i }) => { const p = d.traeger && leute.get(d.traeger); if (p) { v1.set(-.02, .1, .34).applyMatrix4(p.f.kn.becken.matrixWorld); m.position.copy(v1); m.rotation.set(0, p.yaw, 0); m.scale.setScalar(.85); } else { const r = R(d.raum), h = d.art === 'hebel'; m.position.set(mx(r) + raeume[r.id].f * (h ? -.95 : d.da && d.art === 'kiste' ? -1.7 + i * .55 : d.art === 'ladung' ? 1.55 : -.9), 0, mz(r) + (h ? -.9 : d.art === 'ladung' ? -.5 : d.da ? -1.1 : -.75)); m.rotation.set(0, h ? 0 : .3 + i, 0); } });
      if (crew.da) {
        const d = crew.da, p = d.traeger && leute.get(d.traeger), r = R(d.raum || a.karte.start); crew.g.visible = true; if (p) { const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), zx = p.x - fx * .75 + .3, zz = p.z - fz * .75, dx = zx - crew.z.x, dz = zz - crew.z.z, w = Math.hypot(dx, dz), s = w > 9 ? w : Math.min(w, 5.2 * dt); crew.z.geht = w > .25; if (w > .02) { crew.z.x += dx / w * s; crew.z.z += dz / w * s; } crew.z.yaw = crew.z.geht ? Math.atan2(dx, dz) : p.yaw; } else { crew.z.x = mx(r) - 1.5 * raeume[r.id].f; crew.z.z = mz(r) + .05; crew.z.yaw = .5 * raeume[r.id].f; crew.z.geht = false; }
        F3.marine(crew, crew.z, dt, zeit);
      } else crew.g.visible = false;
      if (kern.visible) { const p = kern.d.traeger && leute.get(kern.d.traeger), r = p ? null : R(kern.d.raum), im = !p && r.art === 'kern'; if (p) { v1.set(-.16, .02, -.2).applyMatrix4(p.f.kn.becken.matrixWorld); kern.position.copy(v1); } else kern.position.set(mx(r) + raeume[r.id].f * (im ? .95 : 1.3), im ? .45 : .02, mz(r) + (im ? -.1 : .3)); kern.rotation.set(p ? .2 : 0, p ? p.yaw : zeit * .4, 0); kern.glut.intensity = 3 + Math.sin(zeit * 5) * .8; }
      kamera(dt); NB.ende.uniforms.rot.value = a.treffer ? .16 : 0; hellung += ((a.dunkel ? 1.55 : a.phase === 'planen' ? 1.65 : 1.3) - hellung) * sanft(2, dt); NB.ende.uniforms.k.value = hellung; cam.updateMatrixWorld(); G.info.reset(); NB.male();
      Object.values(schild).forEach(s => { if (!s.da) return; if (s.p) { v1.setFromMatrixPosition(s.p.f.kn.kopf.matrixWorld); auf.set(v1.x, s.p.ko ? .75 : v1.y + .5, v1.z); } else auf.set(...s.ort); auf.project(cam); const y = (1 - auf.y) * 360; s.style.opacity = !s.p && y < 52 && !s.ziel ? 0 : 1;   // Namen am oberen Rand nur bei Zielen
        s.style.transform = `translate(${((auf.x + 1) * 640).toFixed(1)}px,${Math.max(s.p ? 0 : 56, y).toFixed(1)}px)${s.p ? ' translate(-50%,-100%)' : ''}`; });
      bilder++; mess += dt; if (mess > 4) { const fps = bilder / mess; bilder = mess = 0; if (!document.hidden && fps < 27 && guete > .5) { guete -= .17; bw = 0; if (guete < .7) haupt.castShadow = false; } }   // zu langsam: gröber rechnen
    }
    let alt = 0; const takt = t => { requestAnimationFrame(takt); const dt = klemm((t - alt) / 1000, .002, .08); alt = t; if (a && fertig && !document.hidden) bildchen(dt); };

    const hole = n => fetch('modelle/' + n).then(r => { if (!r.ok) throw Error(n); return r.arrayBuffer(); });
    (async () => {
      const kachel = await Promise.all(['wand', 'boden'].flatMap(n => [bild(`stoff-${n}-farbe.webp`, true, true), bild(`stoff-${n}-relief.webp`, false, true), bild(`stoff-${n}-rau.webp`, false, true)]));
      const metall = (i, n) => new T.MeshStandardMaterial({ vertexColors: true, map: kachel[i], normalMap: kachel[i + 1], roughnessMap: kachel[i + 2], metalnessMap: kachel[i + 2], roughness: 1, metalness: 1, normalScale: new T.Vector2(n, n), envMap: umwelt, envMapIntensity: .5 });
      stoffe = [metall(0, .8), metall(3, 1), metall(0, .6)];
      bierM = new T.MeshStandardMaterial({ color: '#c9761a', emissive: '#ff8a14', emissiveIntensity: 1.5, roughness: .2 }); glasM = new T.MeshStandardMaterial({ color: '#b8d0c8', transparent: true, opacity: .16, roughness: .05, metalness: 0, envMap: umwelt, envMapIntensity: 2, depthWrite: false }); stahlM = new T.MeshStandardMaterial({ color: '#5a5d5a', roughness: .4, metalness: .9, envMap: umwelt });
      O = lies(await hole('objekte.bin'));
      await Promise.all([...Object.keys(ARTEN).map(async art => { const [n, k] = await Promise.all([hole(`raum-${art}.bin`), bild(`raum-${art}.webp`)]); k.colorSpace = T.SRGBColorSpace; k.channel = 1; k.flipY = false; k.needsUpdate = true; vorlage[art] = { netze: lies(n), karte: k }; }),
        (async () => { crew = await F3.lade(await hole('crew.fig'), umwelt, 1.6); crew.g.visible = false; crew.z = { x: 0, z: 0, yaw: 0, i: 7, angst: true, leer: true }; sc.add(crew.g); })(),
        ...Object.keys(ROLLEN).map(async n => { const f = figuren[n] = await F3.lade(await hole(n + '.fig'), umwelt, 2); ausruesten(f, n); f.g.visible = false; sc.add(f.g); }),
        (async () => { const f = await F3.lade(await hole('alien.fig'), umwelt, 3); f.stoff.metalness = 0; f.g.visible = false; sc.add(f.g); const licht = new T.PointLight('#ff8a20', 0, 4, 1.6); sc.add(licht); const sack = mesh(new T.SphereGeometry(1, 30, 20), new T.MeshStandardMaterial({ color: '#a85f1a', emissive: '#ff7a10', emissiveIntensity: .6, roughness: .12, transparent: true, opacity: .8, envMap: umwelt, envMapIntensity: 2 }), f.g); sack.matrixAutoUpdate = false; es = { f, sack, licht, gross: 1.22, x: 0, z: 0, zx: 0, zz: 0, yaw: 0, blick: 0, schlag: 0, durst: .3, voll: .3, sicht: false, weg: 0 }; })()]);
      kern = mesh(O.energiekern, [stoffe[2], stoffe[2]], sc, true); kern.scale.setScalar(1); kern.glut = new T.PointLight('#ff4a18', 3, 2.6, 1.6); kern.glut.position.y = .3; kern.add(kern.glut); mesh(new T.CylinderGeometry(.126, .126, .16, 20), new T.MeshBasicMaterial({ color: new T.Color(3.4, .8, .2) }), kern).position.y = .28;
      for (let i = 0; i < GROESSE.max; i++) { const o = mesh(new T.RingGeometry(1.15, 1.19, 64), new T.MeshBasicMaterial({ color: '#ffb050', transparent: true, depthWrite: false, blending: T.AdditiveBlending })); o.rotation.x = -Math.PI / 2; o.visible = false; ringe.push(o); }
      fertig = true; const x = a; a = null; if (x) zeige(x); bereit(true); requestAnimationFrame(takt);
    })().catch(e => { console.error('3D-Modelle:', e); bereit(false); });
    return { zeige, zahlen: () => ({ aufrufe: G.info.render.calls, dreiecke: G.info.render.triangles }) };
  }
  root.Karte3D = { bauen, geht: () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (_) { return false; } } };
})(self);
