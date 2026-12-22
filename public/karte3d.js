// Das Schiff in 3D: Kamera schräg von vorn oben wie in Party, Modelle aus Blender (werkstatt/), Räume als Puppenhaus ohne Dach.
// Karte3D.bauen(canvas, schilder, bereit) → { zeige(ansicht) }. Kennt nur ansichtTV, also nie Geheimes.
(function (root) {
  'use strict';
  const T = root.THREE, { RAEUME, KANTEN, NACHBARN, DEFEKTE } = root.Spiel;
  if (!T) return;
  const M = 1.5, PX = 6.2 * M, PZ = 4.9 * M;               // Maßstab der Räume, Abstand der Raummitten
  const NEIG = .82, FOV = 40;                              // Blickwinkel wie in Party
  const R = id => RAEUME.find(r => r.id === id), mx = r => (r.x - 1.5) * PX, mz = r => (r.y - 1) * PZ;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), YY = V(0, 1, 0), klemm = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  function liesObjekte(buf) {                              // public/modelle/objekte.bin aus werkstatt/objekte.py
    const n = new DataView(buf).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = {};
    for (const k of kopf) {
      let p = 4 + n + k.ab; const e = k.ecken, g = new T.BufferGeometry(), nimm = (A, m) => { const a = new A(buf.slice(p, p + m * A.BYTES_PER_ELEMENT)); p += m * A.BYTES_PER_ELEMENT; return a; };
      g.setAttribute('position', new T.BufferAttribute(nimm(Float32Array, e * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(nimm(Int16Array, e * 3), 3, true));
      const f = nimm(Uint8Array, e * 3), lin = new Float32Array(e * 3), c = new T.Color(); p += (4 - (e * 9) % 4) % 4;
      for (let i = 0; i < e; i++) { c.setRGB(f[i * 3] / 255, f[i * 3 + 1] / 255, f[i * 3 + 2] / 255, T.SRGBColorSpace); lin.set([c.r, c.g, c.b], i * 3); }
      g.setAttribute('color', new T.BufferAttribute(lin, 3)); g.setIndex(new T.BufferAttribute(nimm(Uint32Array, k.index), 1)); o[k.name] = g;
    }
    return o;
  }

  function bauen(canvas, schilder, bereit) {
    const G = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    G.shadowMap.enabled = true; G.shadowMap.type = T.PCFSoftShadowMap; G.toneMapping = T.NoToneMapping;
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 16 / 9, .5, 160);
    sc.background = new T.Color('#03100c'); sc.fog = new T.Fog('#03100c', 34, 74);
    const himmel = new T.HemisphereLight('#a9d8c6', '#0c241c', .9), sonne = new T.DirectionalLight('#dff3e6', 1.15);
    sonne.castShadow = true; sonne.shadow.mapSize.set(1536, 1536); Object.assign(sonne.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 60 }); sonne.shadow.normalBias = .04; sonne.shadow.bias = -.0006;
    sc.add(himmel, sonne, sonne.target);
    const lampen = [0, 1, 2, 3].map(() => { const l = new T.PointLight('#ffd9a0', 0, 13, 1.5); sc.add(l); return l; }), alarm = [0, 1].map(() => { const l = new T.PointLight('#ff3a22', 0, 10, 1.5); sc.add(l); return l; });
    const umwelt = root.studio(T, G);
    const stoff = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .08, envMap: umwelt, envMapIntensity: .22 });
    const nass = new T.MeshStandardMaterial({ vertexColors: true, roughness: .2, envMap: umwelt, envMapIntensity: .5 });
    const mesh = (g, m, p = sc, s = true) => { const x = new T.Mesh(g, m); x.castShadow = s; x.receiveShadow = s; p.add(x); return x; };
    const M3 = root.Modelle3(T, sc, mesh), figuren = {};
    const LICHT = { bar: '#ffb45e', brut: '#b9e08a', kern: '#ffc0a0', kranken: '#e6fff6', kuehl: '#bfe4ff', aufzug: '#fff0c8', schleuse: '#dff3ff' };   // jeder Raum hat sein eigenes Licht
    let O = null, a = null, zeit = 0, fertig = false;

    // ---------- Schiff ----------
    const raeume = {}, anim = [];
    const laufe = (d, f) => anim.push({ t: 0, d, f });
    function schiff() {
      const lager = {}, setze = (name, x, y, z, w = 0, sx = 1) => (lager[name] = lager[name] || []).push(new T.Matrix4().compose(V(x, y, z).multiplyScalar(M), new T.Quaternion().setFromAxisAngle(YY, w), V(sx, 1, 1).multiplyScalar(M)));
      RAEUME.forEach(r => {
        const x0 = mx(r) / M, z0 = mz(r) / M, tuer = s => NACHBARN[r.id].some(n => { const q = R(n); return s === 'n' ? q.y < r.y : s === 's' ? q.y > r.y : s === 'w' ? q.x < r.x : q.x > r.x; });
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) setze((i * 5 + j * 3 + r.x + r.y * 2) % 7 === 2 ? 'gitter' : 'boden', x0 - 1.95 + i * 1.3, 0, z0 - 1.3 + j * 1.3);
        const reihe = (name, z, offen) => { setze(name, x0 - 1.95, 0, z); setze(name, x0 + 1.95, 0, z); offen ? [-.975, .975].forEach(d => setze(name, x0 + d, 0, z, 0, .5)) : [-.65, .65].forEach(d => setze(name, x0 + d, 0, z)); };
        reihe('wand', z0 - 2.02, tuer('n')); reihe('bruestung', z0 + 2.02, tuer('s')); setze('wandlampe', x0 - 1.95, 0, z0 - 2.02); setze('wandlampe', x0 + 1.95, 0, z0 - 2.02);
        [['w', -2.67], ['e', 2.67]].forEach(([s, d]) => [-1.3, 0, 1.3].forEach(z => { if (z || !tuer(s)) setze('bruestung', x0 + d, 0, z0 + z, Math.PI / 2); }));
        [[-2.7, -2.02], [2.7, -2.02], [-2.7, 2.02], [2.7, 2.02]].forEach(([x, z]) => setze('pfosten', x0 + x, 0, z0 + z));
        const g = new T.Group(); g.position.set(mx(r), 0, mz(r)); g.scale.setScalar(M); sc.add(g);
        const name = { kern: 'kernkammer' }[r.id] || r.id; if (O[name]) mesh(O[name], name === 'brut' ? nass : stoff, g);
        if (r.id === 'kern') { mesh(O.reaktor, stoff, g).position.z = -.75; g.children[g.children.length - 1].scale.setScalar(.95); }
        if (r.id === 'maschine') [-.5, 2.3].forEach((x, i) => mesh(O.hebel, stoff, g).position.set(x, 0, i ? .7 : -1.2));
        // Unentdeckte Räume tragen noch ihr Dach
        const d = new T.Group(); g.add(d); const k = mesh(new T.BoxGeometry(5.28, 1.62, 3.95), new T.MeshStandardMaterial({ color: '#0a211a', roughness: .8 }), d, false); k.position.y = .81; mesh(O.deckel, stoff, d).position.y = 1.62;
        raeume[r.id] = { r, g, dach: d, offen: false, defekt: null, ruettel: 0 };
      });
      KANTEN.forEach(([p, q]) => { const A = R(p), B = R(q); setze('steg', (mx(A) + mx(B)) / 2 / M, 0, (mz(A) + mz(B)) / 2 / M, A.y === B.y ? Math.PI / 2 : 0); });
      Object.entries(lager).forEach(([n, l]) => { const im = new T.InstancedMesh(O[n], stoff, l.length); l.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; sc.add(im); });
    }

    // ---------- Marines ----------
    const leute = new Map(), glasM = new T.MeshStandardMaterial({ color: '#cfeee2', transparent: true, opacity: .28, roughness: .05, envMap: umwelt, depthWrite: false }), bierM = new T.MeshStandardMaterial({ color: '#eda321', emissive: '#a35a00', emissiveIntensity: .55, roughness: .3 }), schaumM = new T.MeshStandardMaterial({ color: '#f6ecd6', roughness: .7 }), blechM = new T.MeshStandardMaterial({ color: '#8fa39a', roughness: .35, envMap: umwelt });
    function neuerMarine(m, i) {
      const f = figuren[m.rolle];
      const p = { i, f, x: 0, z: 0, y: 0, yaw: 0, zielYaw: 0, weg: [], alive: true, stun: 0, by: null, ground: true, step: i, punch: 0, side: 1, kipp: 0, b: [0, 1, 2].map(k => ({ x: 0, y: .66 + k * .42, z: 0, vx: 0, vy: 0, vz: 0 })), hands: [0, 1].map(k => ({ x: k ? .6 : -.6, y: .9, z: 0, vx: 0, vy: 0, vz: 0 })) };
      if (!f.tank) {                                       // Der Tank auf dem Rücken zeigt den Stand des Glases
        const t = f.tank = new T.Group(); t.matrixAutoUpdate = false; f.g.add(t); const h = new T.Group(); h.position.set(0, .1, -.46); t.add(h);
        const z = (r, y, l, s, q = 22) => { const x = mesh(new T.CylinderGeometry(r, r, l, q), s, h, s !== glasM); x.position.y = y; return x; };
        z(.2, 0, .62, glasM); z(.215, .33, .07, blechM); z(.215, -.33, .07, blechM); f.bier = new T.Group(); f.bier.position.y = -.29; h.add(f.bier); const b = mesh(new T.CylinderGeometry(.165, .165, .56, 22), bierM, f.bier); b.position.y = .28; f.schaum = z(.165, 0, .045, schaumM);
        f.krug = new T.Group(); sc.add(f.krug); const kz = (r, y, l, s) => { const x = mesh(new T.CylinderGeometry(r, r, l, 16), s, f.krug); x.position.y = y; }; kz(.15, .2, .34, bierM); kz(.165, .39, .08, schaumM); kz(.175, .2, .42, glasM);
      }
      const r = R(m.raum); p.x = mx(r); p.z = mz(r) + 1; p.b.forEach(b => { b.x = p.x; b.z = p.z; }); p.hands.forEach(h => { h.x += p.x; h.z = p.z; }); return p;
    }
    // Haltung aus drei Kugeln und zwei Händen, wie in der Figuren-Werkstatt von Party
    function pose(p, dt) {
      const [P, C, H] = p.b, tempo = 7.4; let geht = false;
      if (p.weg.length) { const z = p.weg[0], dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz), s = Math.min(d, tempo * dt); if (d < .05) p.weg.shift(); else { p.x += dx / d * s; p.z += dz / d * s; p.zielYaw = Math.atan2(dx, dz); geht = true; } }
      let w = p.zielYaw - p.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); p.yaw += w * Math.min(1, dt * 10);
      p.kipp += ((p.ko ? 1 : 0) - p.kipp) * Math.min(1, dt * 5); p.stun = p.ko ? 1 : Math.max(0, p.stun - dt); p.punch = Math.max(0, p.punch - dt); p.jubel = p.prost ? 1 : 0;
      const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), rx = fz, rz = -fx, kipp = p.kipp, oy = P.y;
      P.x = p.x; P.z = p.z; P.y = .68 - kipp * .3; P.vy = (P.y - oy) / dt; P.vx = geht ? fx * 4 : 0; P.vz = geht ? fz * 4 : 0; p.step += geht ? dt * 13 : 0;
      const wx = geht ? Math.sin(p.step) * .05 : 0, bebt = p.angst && !p.ko ? Math.sin(zeit * 38 + p.i) * .014 : 0;
      [[C, .42, 230], [H, .84, 150]].forEach(([b, h, k]) => { const z = { x: P.x - fx * kipp * h + rx * wx * h * 2 + fx * (geht ? .1 * h : 0) + bebt, y: P.y + h * (1 - kipp * .86) + (geht ? Math.abs(Math.cos(p.step)) * .05 : Math.sin(zeit * 1.8 + p.i) * .008), z: P.z - fz * kipp * h + rz * wx * h * 2 + fz * (geht ? .1 * h : 0) }; for (const q of ['x', 'y', 'z']) { const v = b === C || q !== 'y' ? P['v' + q] * 1.6 * (geht ? 1 : 0) : 0; b['v' + q] += ((z[q] - b[q]) * k - (b['v' + q] - v) * 14) * dt; b[q] += b['v' + q] * dt; } });
      p.hands.forEach((h, i) => { const s = i ? 1 : -1, hau = p.punch > 0 && (p.side > 0) === !!i, ho = p.prost && !i, f = hau ? 1.05 : ho ? .45 : .16, o = hau ? .12 : ho ? .3 : .55, u = p.ko ? .15 : hau ? .05 : ho ? .75 + Math.sin(zeit * 5 + p.i) * .05 : p.prost ? .1 : -.24, k = hau ? 900 : 170, z = { x: C.x + fx * f + rx * s * o, y: C.y + u, z: C.z + fz * f + rz * s * o }; for (const q of ['x', 'y', 'z']) { h['v' + q] += ((z[q] - h[q]) * k - (h['v' + q] - P['v' + q] * 1.6 * (geht ? 1 : 0)) * (hau ? 34 : 14)) * dt; h[q] += h['v' + q] * dt; } });
      const zuWeit = Math.hypot(H.x - P.x, H.z - P.z) > 2; if (zuWeit) p.b.forEach((b, k) => { b.x = p.x; b.z = p.z; b.y = .68 + k * .42; b.vx = b.vy = b.vz = 0; });
      p.geht = geht;
    }

    // ---------- Das Alien ----------
    const es = { g: new T.Group(), x: 0, z: 0, yaw: 0, sicht: 0, soll: 0, schlag: 0, durst: .25, voll: .25, beine: [] };
    function alienBauen() {
      es.g.visible = false; sc.add(es.g); es.koerper = new T.Group(); es.g.add(es.koerper); es.koerper.scale.setScalar(1.75);
      mesh(O.alien, nass, es.koerper); es.sack = mesh(new T.SphereGeometry(.44, 26, 18), new T.MeshStandardMaterial({ color: '#eda321', emissive: '#c96f00', emissiveIntensity: .7, transparent: true, opacity: .86, roughness: .12, envMap: umwelt }), es.koerper); es.sack.position.set(0, .2, -.25);
      for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, j = i >> 1, w = (.55 + j * .62) * s, r = [2.5, 2.35, 2.35, 2.6][j]; es.beine.push({ s, w, r, hueft: V(s * .95, 0, .85 - j * .62), fuss: V(), von: V(), nach: V(), t: 1, o: mesh(O.bein_oben, nass, es.g), u: mesh(O.bein_unten, nass, es.g) }); }
    }
    const q1 = new T.Quaternion(), k1 = V(), d1 = V(), h1 = V();
    const glied = (m, von, bis) => { d1.subVectors(bis, von); const l = d1.length(); m.position.copy(von); m.quaternion.setFromUnitVectors(YY, d1.normalize()); m.scale.set(1.35, l, 1.35); };
    function alienLauf(dt) {
      es.sicht += (es.soll - es.sicht) * Math.min(1, dt * 5); es.g.visible = es.sicht > .03; if (!es.g.visible) return;
      const dx = es.zx - es.x, dz = es.zz - es.z, d = Math.hypot(dx, dz), s = Math.min(d, 6.5 * dt); if (d > .02) { es.x += dx / d * s; es.z += dz / d * s; }
      let w = (d > .3 ? Math.atan2(dx, dz) : es.blick) - es.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); es.yaw += w * Math.min(1, dt * 6);
      es.schlag = Math.max(0, es.schlag - dt); const st = Math.sin(Math.min(1, es.schlag / .5) * Math.PI), hoch = 1.55 + Math.sin(zeit * 1.9) * .08 - st * .35 - (1 - es.sicht) * 1.2;
      es.voll += (es.durst - es.voll) * Math.min(1, dt * 1.5); es.sack.scale.set(.55 + es.voll * .6, .45 + es.voll * .8 + Math.sin(zeit * 3) * .02, .6 + es.voll * .65); es.sack.position.y = .17 + es.voll * .24;
      const fx = Math.sin(es.yaw), fz = Math.cos(es.yaw); es.koerper.position.set(es.x + fx * st * 1.3, hoch, es.z + fz * st * 1.3); es.koerper.rotation.set(st * .45 + Math.sin(zeit * 1.3) * .03, es.yaw, Math.sin(zeit * 1.7) * .04, 'YXZ');
      es.beine.forEach((b, i) => {
        const z = V(es.x + Math.sin(es.yaw + b.w) * b.r, 0, es.z + Math.cos(es.yaw + b.w) * b.r);
        if (b.t >= 1 && b.nach.distanceTo(z) > (es.neu ? 0 : .75) && (es.neu || es.beine.filter(q => q.t < 1).length < 4)) { b.von.copy(b.nach); b.nach.copy(z); b.t = es.neu ? 1 : 0; if (es.neu) b.fuss.copy(z); }
        if (b.t < 1) { b.t = Math.min(1, b.t + dt / .13); b.fuss.lerpVectors(b.von, b.nach, b.t); b.fuss.y = Math.sin(b.t * Math.PI) * .7; }
        h1.copy(b.hueft).applyEuler(es.koerper.rotation).add(es.koerper.position); k1.addVectors(h1, b.fuss).multiplyScalar(.5); k1.x += Math.sin(es.yaw + b.w) * .55; k1.z += Math.cos(es.yaw + b.w) * .55; k1.y = hoch + 1.05 + Math.sin(zeit * 2.3 + i) * .06;
        glied(b.o, h1, k1); glied(b.u, k1, b.fuss);
      }); es.neu = false;
    }

    // ---------- Kleinteile ----------
    let kern = null, kernGlanz = null; const ringe = [], funken = [];
    const funkeG = new T.SphereGeometry(.05, 6, 5), funkeM = { strom: new T.MeshBasicMaterial({ color: '#fff0a8' }), rohr: new T.MeshBasicMaterial({ color: '#eda321' }), riss: new T.MeshBasicMaterial({ color: '#cfe9ff' }), schuss: new T.MeshBasicMaterial({ color: '#ffe2a0' }) };
    function funke(art, x, y, z, vx, vy, vz, l) { if (funken.length > 90) return; const m = mesh(funkeG, funkeM[art], sc, false); m.position.set(x, y, z); funken.push({ m, v: V(vx, vy, vz), l, l0: l, g: art === 'riss' ? 0 : 9 }); }
    const zf = (n = 1) => (Math.random() - .5) * 2 * n;
    const schild = {}; const dasSchild = (id, klasse) => schild[id] || (schild[id] = (() => { const d = document.createElement('div'); d.className = 'schild ' + klasse; schilder.appendChild(d); return d; })());

    // ---------- Neuer Stand ----------
    function zeige(neu) {
      const war = a; a = neu; if (!fertig || a.phase === 'lobby') return;
      if (!war || war.phase === 'lobby' || a.runde < war.runde) { leute.clear(); Object.values(figuren).forEach(f => { f.g.visible = false; if (f.krug) f.krug.visible = false; }); Object.values(raeume).forEach(r => { r.offen = false; r.dach.visible = true; r.dach.scale.setScalar(1); r.dach.position.y = 0; }); es.durst = .25; kam.los = false; }
      a.entdeckt.forEach(id => { const r = raeume[id]; if (r.offen) return; r.offen = true; const schnell = !war || war.phase === 'lobby'; laufe(schnell ? .01 : 1.1, k => { const e = k * k; r.dach.position.y = e * 1.2; r.dach.scale.set(1, Math.max(.02, 1 - k * 1.02), 1); r.dach.rotation.z = k * .12; if (k >= 1) r.dach.visible = false; }); });
      a.marines.forEach((m, i) => { if (!leute.has(m.id)) leute.set(m.id, neuerMarine(m, i)); });
      a.marines.forEach(m => {
        const p = leute.get(m.id), im = a.marines.filter(x => x.raum === m.raum), n = im.length, j = im.indexOf(m), r = R(m.raum), ax = a.alien === m.raum;
        const sx = n === 1 ? (ax ? -1.6 : .2) : (j - (n - 1) / 2) * Math.min(1.75, 5.6 / n), sz = 1.35 + (n > 2 && j % 2 ? -.55 : 0), z = { x: mx(r) + sx, z: mz(r) + sz };
        if (p.raum && p.raum !== m.raum && !m.ko) { const v = R(p.raum), q = v.y === r.y; p.weg = [{ x: q ? mx(v) + Math.sign(r.x - v.x) * 3.2 : mx(v), z: q ? mz(v) : mz(v) + Math.sign(r.y - v.y) * 1.8 }, { x: (mx(v) + mx(r)) / 2, z: (mz(v) + mz(r)) / 2 }, { x: q ? mx(r) - Math.sign(r.x - v.x) * 3.2 : mx(r), z: q ? mz(r) : mz(r) - Math.sign(r.y - v.y) * 1.8 }, z]; p.sx = NaN; }
        else if (p.sx !== sx || p.sz !== sz) p.weg = p.raum ? [z] : (p.x = z.x, p.z = z.z, p.b.forEach(b => { b.x = z.x; b.z = z.z; }), []);
        p.sx = sx; p.sz = sz; p.raum = m.raum; p.ko = m.ko; p.angst = ax; p.dreh = [.35, -.4, .15, -.2][p.i];
        p.prost = !!(a.phase === 'prost' && a.prost && a.prost.ids.includes(m.id)) || (a.phase === 'ende' && a.ende === 'sieg');
      });
      // Alien: sichtbar im Raum eines Marines, als Schatten beim Kratzen in einem offenen Raum
      const wo = a.alien || (a.geraeusch && raeume[a.geraeusch].offen ? a.geraeusch : null);
      if (wo) { const r = R(wo), zx = mx(r) + (a.alien ? .6 : 0), zz = mz(r) - (a.alien ? .75 : 0); if (es.sicht < .05) { const v = R(NACHBARN[wo].find(n => !a.marines.some(m => m.raum === n)) || NACHBARN[wo][0]); es.x = zx + (mx(v) - zx) * .45; es.z = zz + (mz(v) - zz) * .45; es.neu = true; es.yaw = Math.atan2(zx - es.x, zz - es.z); } es.zx = zx; es.zz = zz; es.soll = a.alien ? 1 : .75; }
      else es.soll = 0;
      const opfer = a.treffer && leute.get(a.treffer.id); es.blick = opfer ? Math.atan2(opfer.x - es.x, opfer.z - es.z) : 0;
      if (a.treffer && !(war && war.treffer)) { es.schlag = .5; es.durst = Math.min(1, es.durst + .12 * a.treffer.n); wackel = .5; setTimeout(() => { const p = opfer; if (!p) return; p.f.blitz = 1; for (let i = 0; i < 16; i++) funke('rohr', p.x, 1.3, p.z, zf(3), 2 + Math.random() * 3, zf(3), .9); }, 250); }
      if (a.geraeusch && !raeume[a.geraeusch].offen && !(war && war.geraeusch === a.geraeusch)) raeume[a.geraeusch].ruettel = 1.1;
      // Schüsse und Schläge beim Wurf-Ergebnis
      if (a.wurf && /Treffer|Volltreffer|Daneben/.test(a.szene) && !(war && war.szene === a.szene)) { const p = leute.get(a.wurf.id), m = a.marines.find(x => x.id === a.wurf.id); if (p) { p.punch = .28; p.side = m.rolle === 'schuetze' || m.rolle === 'techniker' ? -1 : 1; for (let i = 0; i < 9; i++) funke('schuss', p.x + Math.sin(p.yaw) * 1.4, 1.3, p.z + Math.cos(p.yaw) * 1.4, Math.sin(p.yaw) * 9 + zf(2), zf(1.5) + 1, Math.cos(p.yaw) * 9 + zf(2), .35); if (!/Daneben/.test(a.szene)) wackel = .25; } }
      // Defekte
      RAEUME.forEach(r => { const q = raeume[r.id], d = q.offen && a.defekte[r.id] ? a.defekte[r.id].typ : null; if (q.typ === d) return; if (q.defekt) q.g.remove(q.defekt); q.typ = d; q.defekt = d ? mesh(O[{ riss: 'riss', rohr: 'rohr', strom: 'sicherung' }[d]], stoff, q.g) : null; if (d) { q.defekt.position.set(1.3, d === 'riss' ? -.15 : 0, -1.86); q.defekt.scale.setScalar(d === 'riss' ? 1.25 : 1); wackel = war ? .3 : 0; } });
      // Lärm als Ringe auf dem Boden
      RAEUME.forEach(r => { const l = a.phase === 'gegner' ? 0 : a.laerm[r.id] || 0; raeume[r.id].laerm = l; });
      const tr = a.marines.find(m => m.kern); kern.visible = !!(tr || a.kernRaum); kern.traeger = tr ? leute.get(tr.id) : null; kern.raum = a.kernRaum;
      beschrifte();
    }
    function beschrifte() {
      Object.values(schild).forEach(d => { d.da = false; });
      RAEUME.forEach(r => { const offen = raeume[r.id].offen; if (!offen && r.id !== 'aufzug' && r.id !== 'kern') return; const d = a.defekte[r.id], l = raeume[r.id].laerm, s = dasSchild('r' + r.id, 'ort'); s.da = true; s.ort = [mx(r) - 3.6, offen ? 2.1 : 2.8, mz(r) - 3]; const h = `<b class="${offen ? '' : 'zu'}">${r.name}</b>${d && offen ? `<i class="d">${DEFEKTE[d.typ]}${d.rest < 2 ? ', halb' : ''}</i>` : ''}${l ? `<i class="l">Lärm ${l}</i>` : ''}`; if (s._h !== h) s.innerHTML = s._h = h; });
      a.marines.forEach(m => { const s = dasSchild('m' + m.id, 'wer3'); s.da = true; s.p = leute.get(m.id); if (s._h !== m.name) { s._h = m.name; s.innerHTML = esc(m.name); } });
      Object.values(schild).forEach(d => { d.style.display = d.da ? '' : 'none'; });
    }

    // ---------- Kamera ----------
    let wackel = 0; const kam = { x: 0, z: 0, d: 24, los: false }, hf = Math.tan(FOV * Math.PI / 360);
    function kamera(dt) {
      let ziele = [], eng = 0; const da = a.marines.filter(m => !m.ko), raum = id => { const r = R(id); ziele.push([mx(r), mz(r)]); };
      const akt = a.wurf ? a.marines.find(m => m.id === a.wurf.id) : a.treffer ? a.marines.find(m => m.id === a.treffer.id) : null;
      if (a.phase === 'prost' && a.prost) { const m = a.marines.find(x => x.id === a.prost.ids[0]); raum(m.raum); eng = 1; }
      else if (akt) { raum(akt.raum); eng = 1; }
      else if (a.phase === 'gegner' && a.geraeusch) { raum(a.geraeusch); eng = .6; }
      else if (a.phase === 'planen') { da.forEach(m => { raum(m.raum); NACHBARN[m.raum].forEach(raum); }); }
      else { (da.length ? da : a.marines).forEach(m => raum(m.raum)); eng = .35; }
      if (!ziele.length) raum('schleuse');
      const xs = ziele.map(z => z[0]), zs = ziele.map(z => z[1]), l = Math.min(...xs) - 3.7, r = Math.max(...xs) + 3.7, o = Math.min(...zs) - 3, u = Math.max(...zs) + 3.2;
      const breit = (r - l) / 2 / (hf * 16 / 9 * .8), tief = ((u - o) / 2 * Math.sin(NEIG) + 1.3) / (hf * .7), zd = Math.max(breit, tief) * (1 - eng * .16) + (a.phase === 'planen' ? 2 : 1.5), k = kam.los ? 1 - Math.exp(-dt * (a.phase === 'planen' ? 1.9 : 2.8)) : 1; kam.los = true;
      kam.x += ((l + r) / 2 - (a.wurf || a.phase === 'prost' ? 2.6 : 0) - kam.x) * k;   // links steht dann Text
      kam.z += ((o + u) / 2 - kam.z) * k; kam.d += (zd - kam.d) * k; wackel *= Math.exp(-dt * 6);
      const y = .6, sx = Math.sin(zeit * .4) * .12, n = NEIG; cam.position.set(kam.x + sx + zf(wackel), y + Math.sin(n) * kam.d + zf(wackel), kam.z + Math.cos(n) * kam.d); cam.lookAt(kam.x, y, kam.z);
      sonne.target.position.set(kam.x, 0, kam.z); sonne.position.set(kam.x - 9, 22, kam.z + 9);
    }

    // ---------- Bild ----------
    const auf = V(); let bw = 0, guete = 1, bilder = 0, mess = 0;
    function groesse() {
      const b = canvas.getBoundingClientRect(), w = Math.round(Math.min(1920, b.width * Math.min(2, root.devicePixelRatio || 1)) * guete); if (!w || w === bw) return; bw = w;
      G.setPixelRatio(1); G.setSize(w, Math.round(w * 9 / 16), false); cam.setViewOffset(w, w * 9 / 16, w * .1, w * 9 / 16 * .075, w, w * 9 / 16);   // Platz für Fass und Gläser
    }
    function bild(dt) {
      zeit += dt; groesse();
      for (const x of [...anim]) { x.t += dt; const k = Math.min(1, x.t / x.d); x.f(k); if (k >= 1) anim.splice(anim.indexOf(x), 1); }
      const dunkel = a.dunkel, still = a.phase === 'gegner', nah = a.naehe <= 1;
      const hz = dunkel ? .14 : still ? .42 : .78; himmel.intensity += (hz - himmel.intensity) * Math.min(1, dt * 3); sonne.intensity += ((dunkel ? .1 : still ? .45 : .95) - sonne.intensity) * Math.min(1, dt * 3);
      const hell = [...new Set(a.marines.filter(m => !m.ko).map(m => m.raum))];
      lampen.forEach((l, i) => { const id = hell[i]; if (id) { l.position.set(mx(R(id)), 4.2, mz(R(id)) + .6); l.color.set(LICHT[id] || '#ffd9a0'); } const fl = nah && Math.sin(zeit * 23 + i) * Math.sin(zeit * 7.3) > .55 ? .25 : 1; l.intensity = id ? (dunkel ? 9 : 34) * fl : 0; });
      const kaputt = RAEUME.filter(r => raeume[r.id].typ); alarm.forEach((l, i) => { const r = kaputt[i]; l.intensity = r ? 14 + Math.sin(zeit * 5) * 13 : 0; if (r) l.position.set(mx(r) + 1.6, 2.6, mz(r) - 1.8); });
      kaputt.forEach(r => { const t = raeume[r.id].typ, x = mx(r) + 1.95, z = mz(r) - 2.6; if (Math.random() > dt * (t === 'strom' ? 7 : 16)) return; if (t === 'strom') for (let i = 0; i < 4; i++) funke('strom', x, 1.4, z, zf(2.5), 1 + Math.random() * 2, Math.random() * 3, .5); else if (t === 'rohr') funke('rohr', x + zf(.15), 1.35, z, zf(.4), .4, .7, .8); else funke('riss', x + zf(2), .5 + Math.random() * 2, z + 2 + Math.random() * 2, 0, 0, -4, .6); });
      for (const f of [...funken]) { f.l -= dt; f.v.y -= f.g * dt; f.m.position.addScaledVector(f.v, dt); if (f.m.position.y < .04) { f.m.position.y = .04; f.v.set(0, 0, 0); } f.m.scale.setScalar(Math.max(.01, f.l / f.l0)); if (f.l <= 0) { sc.remove(f.m); funken.splice(funken.indexOf(f), 1); } }
      RAEUME.forEach((r, i) => { const q = raeume[r.id], o = ringe[i]; o.visible = !!q.laerm; if (q.laerm) { const k = (zeit * .8) % 1; o.position.set(mx(r), .05, mz(r)); o.scale.setScalar(.6 + k * (1.2 + q.laerm * .45)); o.material.opacity = (1 - k) * .8; } if (q.ruettel > 0) { q.ruettel -= dt; q.dach.position.y = Math.abs(Math.sin(zeit * 41)) * .12 * Math.max(0, q.ruettel); q.dach.rotation.z = Math.sin(zeit * 37) * .014 * Math.max(0, q.ruettel); } });
      const st = Math.min(dt, .05) / 4;
      a.marines.forEach(m => {
        const p = leute.get(m.id); if (!p) return; if (!p.weg.length) p.zielYaw = p.angst && es.sicht > .4 && !p.prost ? Math.atan2(es.x - p.x, es.z - p.z) : p.dreh + Math.sin(zeit * .5 + p.i * 2) * .25;
        for (let i = 0; i < 4; i++) pose(p, st); p.gesicht = m.ko ? 'autsch' : p.prost ? 'lachen' : a.wurf && a.wurf.id === m.id ? 'wut' : p.angst || nah ? 'autsch' : 'normal'; if (!p.angst && nah && p.gesicht === 'autsch') p.blick = [Math.sin(zeit * 1.7 + p.i) * .8, 0]; else p.blick = null;
        const f = p.f; M3.zeichne(p, f, dt, zeit); f.tank.matrix.copy(f.kn.brust.matrixWorld); f.tank.matrixWorldNeedsUpdate = true; f.stand = (f.stand === undefined ? m.glas : f.stand) + (m.glas - (f.stand === undefined ? m.glas : f.stand)) * Math.min(1, dt * 2.5); const v = Math.max(.001, f.stand / 10); f.bier.scale.y = v; f.bier.visible = f.schaum.visible = f.stand > .15; f.schaum.position.y = -.29 + v * .56;
        f.krug.visible = p.prost; if (p.prost) f.krug.position.set(p.hands[0].x, p.hands[0].y, p.hands[0].z);
      });
      alienLauf(dt);
      if (kern.visible) { const p = kern.traeger, r = p ? null : R(kern.raum); kern.position.set(p ? p.x : mx(r) + (kern.raum === 'kern' ? 0 : 1.4), p ? 2.95 + Math.sin(zeit * 3) * .06 : (kern.raum === 'kern' ? 1.1 : .5) + Math.sin(zeit * 2) * .08, p ? p.z : mz(r) - (kern.raum === 'kern' ? 1.1 : 0)); kern.rotation.y = zeit * 1.4; kernGlanz.scale.setScalar(1 + Math.sin(zeit * 4) * .12); }
      kamera(dt); cam.updateMatrixWorld(); G.render(sc, cam);
      Object.values(schild).forEach(s => { if (!s.da) return; s.p ? auf.set(s.p.b[2].x, s.p.ko ? 1.2 : 2.75 + (s.p.i % 2) * .75, s.p.b[2].z) : auf.set(...s.ort); auf.project(cam); s.style.transform = `translate(${((auf.x + 1) * 640).toFixed(1)}px,${((1 - auf.y) * 360).toFixed(1)}px)${s.p ? ' translate(-50%,-100%)' : ''}`; });
      // Zu langsam? Erst Auflösung, dann Schatten
      bilder++; mess += dt; if (mess > 4) { const fps = bilder / mess; bilder = mess = 0; if (!document.hidden && fps < 28) { if (guete > .6) guete -= .2; else if (sonne.castShadow) sonne.castShadow = false; bw = 0; } }
    }
    let alt = 0; const takt = t => { requestAnimationFrame(takt); const dt = klemm((t - alt) / 1000, .002, .1); alt = t; if (a && fertig && a.phase !== 'lobby' && !document.hidden) bild(dt); };

    const hole = n => fetch('modelle/' + n).then(r => { if (!r.ok) throw Error(n); return r.arrayBuffer(); });
    Promise.all([hole('objekte.bin'), ...Object.keys(root.Spiel.ROLLEN).map(n => hole(n + '.fig').then(M3.lade).then(f => { figuren[n] = f; f.g.visible = false; f.g.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) { o.material.envMap = umwelt; o.material.envMapIntensity = .35; } }); }))]).then(([b]) => {
      O = liesObjekte(b); schiff(); alienBauen();
      kern = mesh(O.energiekern, stoff, sc); kern.scale.setScalar(1.7); kernGlanz = mesh(new T.SphereGeometry(.2, 16, 12), new T.MeshBasicMaterial({ color: '#ff6a4a', transparent: true, opacity: .35, depthWrite: false }), kern, false); kernGlanz.position.y = .25;
      RAEUME.forEach(() => { const o = mesh(new T.RingGeometry(1.35, 1.5, 48), new T.MeshBasicMaterial({ color: '#f6ecd6', transparent: true, depthWrite: false }), sc, false); o.rotation.x = -Math.PI / 2; o.visible = false; ringe.push(o); });
      fertig = true; const x = a; a = null; if (x) zeige(x); bereit(true); requestAnimationFrame(takt);
    }).catch(e => { console.error('3D-Modelle:', e); bereit(false); });
    return { zeige, zahlen: () => ({ aufrufe: G.info.render.calls, dreiecke: G.info.render.triangles }) };
  }
  root.Karte3D = { bauen, geht: () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (_) { return false; } } };
})(self);
