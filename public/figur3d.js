// Bewegt die Figuren aus werkstatt/figuren.py: ein Netz mit Skelett, dessen Knochen hier je Bild gesetzt werden.
// Alles wird im Körpersystem gerechnet (Boden y=0, Blick +z) und am Ende mit der Lage im Schiff malgenommen.
(function (root) {
  'use strict';
  const T = root.THREE; if (!T) return;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), EINS = V(1, 1, 1), eul = new T.Euler();
  const dreh = (x, y, z, r = 'YXZ') => Q().setFromEuler(eul.set(x, y, z, r)), sanft = (d, t) => 1 - Math.exp(-d * t);

  function lies(buf) {
    const n = new DataView(buf).getUint32(0, true), k = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n;
    const nimm = (A, m) => { const a = new A(buf.slice(o, o + m * A.BYTES_PER_ELEMENT)); o += m * A.BYTES_PER_ELEMENT; return a; }, e = k.ecken, g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(nimm(Float32Array, e * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(nimm(Float32Array, e * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(nimm(Float32Array, e * 2), 2));
    g.setAttribute('skinWeight', new T.BufferAttribute(nimm(Uint16Array, e * 4), 4, true)); g.setAttribute('skinIndex', new T.BufferAttribute(nimm(Uint8Array, e * 4), 4)); g.setIndex(new T.BufferAttribute(nimm(Uint32Array, k.index), 1));
    k.netz = g; k.bild = k.bilder.map(l => new Blob([nimm(Uint8Array, l)], { type: 'image/webp' })); return k;
  }
  const textur = (blob, srgb) => new Promise((ok, nein) => { const i = new Image(); i.onload = () => { const t = new T.Texture(i); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; URL.revokeObjectURL(i.src); ok(t); }; i.onerror = nein; i.src = URL.createObjectURL(blob); });

  async function lade(buf, umwelt, glanz) {
    const k = lies(buf), [farbe, relief, orm] = await Promise.all(k.bild.map((b, i) => textur(b, !i)));
    const stoff = new T.MeshStandardMaterial({ map: farbe, normalMap: relief, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, envMap: umwelt, envMapIntensity: glanz });
    const f = { stoff, g: new T.Group(), kn: {}, ruhe: {}, lokal: {} };
    k.knochen.forEach(n => { const s = n.endsWith('R'), p = k.gelenke[n.replace(/[LR]$/, '')] || k.gelenke.becken; f.ruhe[n] = V(s ? -p[0] : p[0], p[1], p[2]); });
    const kn = k.knochen.map(n => { const b = new T.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; f.kn[n] = b; f.lokal[n] = { p: f.ruhe[n].clone(), q: Q() }; return b; });
    f.netz = new T.SkinnedMesh(k.netz, stoff); f.netz.bindMode = 'detached'; f.netz.bind(new T.Skeleton(kn, k.knochen.map(n => new T.Matrix4().makeTranslation(-f.ruhe[n].x, -f.ruhe[n].y, -f.ruhe[n].z))), new T.Matrix4()); f.netz.bindMatrixInverse.identity();
    f.netz.frustumCulled = false; f.netz.castShadow = f.netz.receiveShadow = true; f.g.add(f.netz); f.wurzel = new T.Matrix4(); return f;
  }
  const mL = new T.Matrix4();
  function setze(f) { for (const n in f.kn) { const l = f.lokal[n]; f.kn[n].matrixWorld.multiplyMatrices(f.wurzel, mL.compose(l.p, l.q, EINS)); } }
  // Kind an Elternknochen hängen: gleiche Drehung, Ort aus der Ruhelage
  function haenge(f, kind, eltern, q) { const e = f.lokal[eltern], k = f.lokal[kind]; k.p.copy(f.ruhe[kind]).sub(f.ruhe[eltern]).applyQuaternion(e.q).add(e.p); k.q.copy(e.q); if (q) k.q.multiply(q); return k; }
  const a1 = V(), a2 = V(), a3 = V(), a4 = V();
  // Zwei Glieder zum Ziel strecken; pol = Richtung, in die Ellbogen oder Knie zeigt
  function glieder(f, eins, zwei, ende, eltern, ziel, pol) {
    const A = haenge(f, eins, eltern).p, l1 = f.ruhe[eins].distanceTo(f.ruhe[zwei]), l2 = f.ruhe[zwei].distanceTo(f.ruhe[ende]), d = a1.subVectors(ziel, A), D = Math.min(l1 + l2 - .002, Math.max(Math.abs(l1 - l2) + .01, d.length())); d.normalize();
    const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = a2.copy(pol); p.addScaledVector(d, -p.dot(d)).normalize();
    const E = a3.copy(A).addScaledVector(d, x).addScaledVector(p, h), Z = a4.copy(A).addScaledVector(d, D), eq = f.lokal[eltern].q;
    const richte = (n, von, bis, r0, r1, basis) => { const s = V().subVectors(f.ruhe[r1], f.ruhe[r0]).normalize().applyQuaternion(basis), z = V().subVectors(bis, von).normalize(); f.lokal[n].p.copy(von); f.lokal[n].q.setFromUnitVectors(s, z).multiply(basis); };
    richte(eins, A.clone(), E, eins, zwei, eq); richte(zwei, E, Z, zwei, ende, f.lokal[eins].q); f.lokal[ende].p.copy(Z); f.lokal[ende].q.copy(f.lokal[zwei].q);
  }

  // ---------- Marine ----------
  // z: { geht 0..1, tempo, zielt 0..1, rueck, ko 0..1, prost, angst, blick (Kopfdrehung), i }
  function marine(f, z, dt, zeit) {
    const L = f.lokal, g = z.gang = (z.gang || 0) + (z.geht ? dt * 9.5 : 0), w = z.w = (z.w || 0) + ((z.geht ? 1 : 0) - (z.w || 0)) * sanft(dt, 9), atem = Math.sin(zeit * (z.angst ? 3.6 : 1.7) + z.i * 1.9), za = z.za = (z.za || 0) + ((z.zielt ? 1 : 0) - (z.za || 0)) * sanft(dt, 9), pr = z.pa = (z.pa || 0) + ((z.prost ? 1 : 0) - (z.pa || 0)) * sanft(dt, 7), ko = z.ka = (z.ka || 0) + ((z.ko ? 1 : 0) - (z.ka || 0)) * sanft(dt, 3.2);
    z.rueck = Math.max(0, (z.rueck || 0) - dt * 5); const r = z.rueck * z.rueck, duck = .035 + za * .05 + (z.angst ? .03 : 0);
    L.becken.p.set(Math.sin(g) * .012 * w, 1.0 - duck * (1 - ko) - .02 * w + Math.abs(Math.cos(g)) * .035 * w, -.02 * za); L.becken.q.copy(dreh(.05 + .1 * w, Math.sin(g) * .13 * w - .3 * za, Math.sin(g) * .03 * w));
    haenge(f, 'brust', 'becken', dreh(.08 + .1 * w + .06 * za + atem * .012 - r * .16, -Math.sin(g) * .2 * w + .08 * za, 0));
    z.kx = (z.kx || 0) + ((z.blick || 0) - (z.kx || 0)) * sanft(dt, 5); haenge(f, 'kopf', 'brust', dreh(.04 - .12 * w + (z.angst ? Math.sin(zeit * 21 + z.i) * .012 : 0) + ko * .3, z.kx + .15 * za + Math.sin(zeit * .43 + z.i * 2.1) * .22 * (1 - za) * (z.angst ? .3 : 1), Math.sin(zeit * .31 + z.i) * .05));
    // Waffe im Brustsystem: gesenkt, im Anschlag oder beim Anstoßen zur Seite
    const b = L.brust, wp = V(-.125, .03, .17).lerp(V(-.1, .2, .16), za).lerp(V(.02, -.06, .14), pr), wq = dreh(.55, .62, 0).slerp(dreh(-.03 - r * .2, .24, 0), za).slerp(dreh(1.0, .5, 0), pr); wp.z -= r * .07; wp.y += atem * .006;
    z.wp = wp.applyQuaternion(b.q).add(b.p); z.wq = b.q.clone().multiply(wq); const an = (x, y, t) => V(x, y, t).applyQuaternion(z.wq).add(z.wp);
    const hR = an(-.03, -.09, -.065), hL = an(.045, -.1, .2); if (pr > .01) hR.lerp(V(-.27, .4 + Math.sin(zeit * 4 + z.i) * .02, .3).applyQuaternion(b.q).add(b.p), pr);
    if (z.leer) { hR.copy(V(-.1, .16, .24).applyQuaternion(b.q).add(b.p)); hL.copy(V(.09, .2, .23).applyQuaternion(b.q).add(b.p)); }   // ohne Waffe, Hände vor der Brust
    if (ko > .01) { hR.lerp(V(-.5, .85, .02), ko); hL.lerp(V(.56, 1.05, .05), ko); }
    const pol = s => V(s * .75, -.75, -.35).applyQuaternion(b.q); glieder(f, 'armR', 'uarmR', 'handR', 'brust', hR, pol(-1)); glieder(f, 'armL', 'uarmL', 'handL', 'brust', hL, pol(1));
    for (const s of [1, -1]) {
      const S = s > 0 ? 'L' : 'R', p = g + (s > 0 ? 0 : Math.PI), hub = Math.max(0, Math.cos(p)), st = V(s * (.125 + .03 * za), .12, s * .05 * (1 + za) - .01).lerp(V(s * .1, .12 + hub * .2, Math.sin(p) * .36), w); if (ko > .01) st.lerp(V(s * .2, .14 + (s > 0 ? .16 : 0), s > 0 ? .3 : .02), ko);
      glieder(f, 'bein' + S, 'sch' + S, 'fuss' + S, 'becken', st, V(s * .16, .1, 1)); L['fuss' + S].q.copy(dreh((hub > 0 ? .1 : 0) - Math.sin(p) * .4 * w + ko * .5, s * .16, 0));
    }
    const kipp = ko * Math.PI / 2; f.wurzel.compose(V(z.x, .17 * ko, z.z), Q().setFromAxisAngle(V(0, 1, 0), z.yaw).multiply(dreh(-kipp, 0, 0)), EINS); setze(f);
  }

  // ---------- Alien ----------
  const FUESSE = [['L', 1, 0], ['R', 1, 1], ['L', 0, 1], ['R', 0, 0]];   // Seite, vorn?, Gangart
  function alien(f, z, dt, zeit) {
    const L = f.lokal, G = z.gross, yq = Q().setFromAxisAngle(V(0, 1, 0), z.yaw), inv = yq.clone().invert(); z.schlag = Math.max(0, z.schlag - dt); const s = z.schlag > 0 ? Math.sin((1 - z.schlag / .7) * Math.PI) : 0, hol = z.schlag > .45 ? (z.schlag - .45) / .25 : 0, eil = z.eil = (z.eil || 0) + ((z.laeuft ? 1 : 0) - (z.eil || 0)) * sanft(dt, 6);
    const zuck = Math.sin(zeit * 13) * Math.sin(zeit * 1.9) > .82 ? Math.sin(zeit * 60) * .06 : 0;
    L.becken.p.set(Math.sin(zeit * 1.1) * .03, 1.06 + Math.sin(zeit * 1.6) * .025 - s * .12, -.7 + s * .28); L.becken.q.copy(dreh(-.05 - s * .12 + hol * .1, Math.sin(zeit * 5) * .05 * eil, Math.sin(zeit * 1.1) * .04));
    haenge(f, 'brust', 'becken', dreh(-.04 + Math.sin(zeit * 1.6 + 1) * .035 + s * .34 - hol * .45, Math.sin(zeit * .9) * .08, 0)); haenge(f, 'kopf', 'brust', dreh(.32 + Math.sin(zeit * 1.3) * .1 - s * .25 + zuck, Math.sin(zeit * .7) * .3 * (1 - s) + zuck, Math.sin(zeit * 2.1) * .08));
    f.wurzel.compose(V(z.x, 0, z.z), yq, V(G, G, G)); z.tritt = z.tritt || FUESSE.map(() => ({ p: V(), von: V(), nach: V(), t: 1, neu: true })); if (z.neu) z.tritt.forEach(q => { q.neu = true; });
    FUESSE.forEach(([S, vorn, takt], i) => {
      const q = z.tritt[i], sg = S === 'L' ? 1 : -1, name = vorn ? 'hand' + S : 'fuss' + S, ruhe = f.ruhe[name], soll = V(ruhe.x, 0, ruhe.z + (z.laeuft ? .28 : 0)).multiplyScalar(G).applyQuaternion(yq).add(V(z.x, 0, z.z));
      if (q.neu) { q.p.copy(soll); q.nach.copy(soll); q.t = 1; q.neu = false; } const weit = q.nach.distanceTo(soll);
      if (q.t >= 1 && weit > (z.laeuft ? .42 : .16) * G && !z.tritt.some((o, j) => j !== i && o.t < 1 && FUESSE[j][2] !== takt)) { q.von.copy(q.nach); q.nach.copy(soll); q.t = 0; }
      if (q.t < 1) { q.t = Math.min(1, q.t + dt / (z.laeuft ? .16 : .3)); q.p.lerpVectors(q.von, q.nach, q.t * q.t * (3 - 2 * q.t)); q.p.y = Math.sin(q.t * Math.PI) * .32; }
      const l = q.p.clone().sub(V(z.x, 0, z.z)).applyQuaternion(inv).multiplyScalar(1 / G); l.y += ruhe.y; if (vorn && S === 'R' && s > 0) l.lerp(V(-.25, 1.15, 1.35), s); if (vorn && S === 'R' && hol > 0) l.lerp(V(-.75, 1.9, .3), hol);
      if (vorn) glieder(f, 'arm' + S, 'uarm' + S, 'hand' + S, 'brust', l, V(sg * 1, .45, -.7)); else glieder(f, 'bein' + S, 'sch' + S, 'fuss' + S, 'becken', l, V(sg * .8, .5, 1));
      if (!(vorn && S === 'R' && s > .1)) L[name].q.identity();
    }); z.neu = false; setze(f);
  }
  root.Figur3D = { lade, marine, alien };
})(self);
