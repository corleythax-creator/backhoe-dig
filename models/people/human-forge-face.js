/* Human Forge face (runtime add-on, engine-free but for the THREE passed in): a face rig made at load time for a
 * close-up person (a runtime hero), so the built people blink, move their eyes and part their lips without being
 * rebuilt. The people carry no face bones; this finds the face on the mesh itself, in the rest pose:
 *   - the eyeballs: the small round pieces in front of the head bone, one or more each side (eyeball, cornea)
 *   - the lids: the skin round each eye, above it (upper lid) and below (lower), weighted to fall off with distance;
 *     lash cards go wholly with the nearest lid's share at their root
 *   - the jaw: the lips' seam (the dip between the two lips on the face's middle line) and a hinge in front of the
 *     ear, the skin below the line from one to the other turning with it (as the Scene's jaw does on the base mesh)
 * and gives them new bones under the head (lidU_l/r, lidL_l/r, eye_l/r, jaw), on a copy of each rigged level's
 * geometry (the shared one is left as it is: crowds bake from it). A dark mouth inside sits behind the lips.
 *
 *   const face = HumanForgeFace.rig(THREE, hero, { levels: ['ultra', 'hi'] })   // null when no face was found
 *   face.tick(dt, { talk, look, lids, blink })   // each frame after the clip: talk (bool or 0..1), look (a world
 *                                                // THREE.Vector3 to look at, or null to look about), lids 0..1 (sleepy)
 *   face.set({ blink, yaw, pitch, jaw })         // by hand (radians; blink 0..1); tick() overrides what it drives
 *   face.dispose()
 * Bone names and the API are a contract with the games: add, don't rename. Works on three r128 through r186.
 * With the runtime 1.12, hero() rigs the face itself when this file is loaded first (rig() again returns that face),
 * and the hero's update() drives it (eyes leading the head, blinks, h.talk(), h.react()); a game that calls tick() or
 * set() each frame keeps the face to itself (face.touched tells the hero so).
 */
(function (root) {
  'use strict';
  const VERSION = '1.0.0';
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const cache = new WeakMap();  // source geometry -> what was found on it (or null)

  // ---------- finding the face on one level's geometry (rest pose, the mesh's own space: x left, y up, z ahead) ----------
  function find(geo, head, tex) {
    if (cache.has(geo)) return cache.get(geo);
    const P = geo.attributes.position, n = P.count, A = P.array, ix = geo.index ? geo.index.array : null;
    if (!ix || !geo.attributes.skinIndex) { cache.set(geo, null); return null; }
    // welded by place (seams split a piece into several), then the pieces (connected parts)
    const wm = new Map(), wid = new Int32Array(n);
    for (let i = 0; i < n; i++) { const k = Math.round(A[i * 3] * 2e4) + ',' + Math.round(A[i * 3 + 1] * 2e4) + ',' + Math.round(A[i * 3 + 2] * 2e4); let w = wm.get(k); if (w === undefined) { w = wm.size; wm.set(k, w); } wid[i] = w; }
    const par = new Int32Array(wm.size); for (let i = 0; i < par.length; i++) par[i] = i;
    const f = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    for (let t = 0; t < ix.length; t += 3) { const a = f(wid[ix[t]]), b = f(wid[ix[t + 1]]), c = f(wid[ix[t + 2]]); if (b !== a) par[b] = a; const c2 = f(c); if (c2 !== a) par[c2] = a; }
    const comp = new Int32Array(n), C = new Map();
    for (let i = 0; i < n; i++) {
      const r = f(wid[i]); comp[i] = r; let c = C.get(r);
      if (!c) C.set(r, c = { id: r, n: 0, mn: [1e9, 1e9, 1e9], mx: [-1e9, -1e9, -1e9] });
      c.n++; for (let k = 0; k < 3; k++) { const v = A[i * 3 + k]; if (v < c.mn[k]) c.mn[k] = v; if (v > c.mx[k]) c.mx[k] = v; }
    }
    const comps = [...C.values()]; comps.forEach((c) => { c.c = [0, 1, 2].map((k) => (c.mn[k] + c.mx[k]) / 2); c.s = [0, 1, 2].map((k) => c.mx[k] - c.mn[k]); });
    // the eyeballs: round, about an inch across, in front of the head bone and a little above it, off the middle
    const round = comps.filter((c) => c.n >= 12 && c.s[0] > 0.014 && c.s[0] < 0.045 && c.s[1] > 0.014 && c.s[1] < 0.045 && c.s[2] > 0.008 && c.s[2] < 0.045 &&
      Math.abs(c.s[0] - c.s[1]) < 0.35 * c.s[0] && Math.abs(c.c[0]) > 0.012 && Math.abs(c.c[0]) < 0.06 &&
      c.c[1] > head.y - 0.03 && c.c[1] < head.y + 0.13 && c.c[2] > head.z + 0.02);
    const side = (s) => {
      const R = round.filter((c) => Math.sign(c.c[0]) === s); if (!R.length) return null;
      const big = R.reduce((a, b) => (b.s[0] > a.s[0] ? b : a));
      const parts = R.filter((c) => Math.hypot(c.c[0] - big.c[0], c.c[1] - big.c[1]) < 0.008);
      const r = (big.s[0] + big.s[1]) / 4, zf = Math.max(...parts.map((c) => c.mx[2]));
      return { c: [big.c[0], big.c[1], zf - r], r, parts: new Set(parts.map((c) => c.id)) };
    };
    const L = side(1), Rt = side(-1);
    if (!L || !Rt || Math.abs(L.c[0] + Rt.c[0]) > 0.012 || Math.abs(L.c[1] - Rt.c[1]) > 0.01) { cache.set(geo, null); return null; }
    const eyes = [L, Rt], eyeIds = new Set([...L.parts, ...Rt.parts]);
    // the pupil's place on the picture (the eye's frontmost point): the darkest spot there is, for the mouth's inside
    let pupil = null, pz = -1e9; const UV = geo.attributes.uv && geo.attributes.uv.array;
    if (UV) for (let i = 0; i < n; i++) if (L.parts.has(comp[i]) && A[i * 3 + 2] > pz) { pz = A[i * 3 + 2]; pupil = [UV[i * 2], UV[i * 2 + 1]]; }
    // the head's skin: the biggest piece reaching the eyes' height
    const skin = comps.filter((c) => !eyeIds.has(c.id) && c.mn[1] < L.c[1] && c.mx[1] > L.c[1] && c.mn[2] < L.c[2] && c.mx[2] > L.c[2]).reduce((a, b) => (!a || b.n > a.n ? b : a), null);
    if (!skin) { cache.set(geo, null); return null; }
    const ed = L.c[0] - Rt.c[0], k = ed / 0.062, ey = (L.c[1] + Rt.c[1]) / 2, ez = (L.c[2] + Rt.c[2]) / 2;
    // the lips' seam: down the face's middle line below the nose, the dip between the two lips' fronts
    const bins = new Map(), mid = 0.0035 * Math.max(1, Math.sqrt(30000 / n));
    for (let i = 0; i < n; i++) {
      if (comp[i] !== skin.id) continue; const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2];
      if (Math.abs(x) > mid || y > ey - 0.035 * k || y < ey - 0.11 * k || z < ez - 0.02 * k) continue;
      const b = Math.round((y - ey) / 0.0015); if (!bins.has(b) || bins.get(b) < z) bins.set(b, z);
    }
    let seam = null;
    // the lips' line is drawn darkest on the skin's picture: down the middle of the mouth, the darkest few millimetres
    const U = geo.attributes.uv && geo.attributes.uv.array;
    if (tex && U) {
      const lb = new Map(), wide = 0.004 * Math.max(1, Math.sqrt(30000 / n));
      for (let i = 0; i < n; i++) {
        if (comp[i] !== skin.id) continue; const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2];
        if (Math.abs(x) > wide || y > ey - 0.045 * k || y < ey - 0.092 * k || z < ez - 0.01 * k) continue;
        const c = tex(U[i * 2], U[i * 2 + 1]); if (!c) continue;
        const b = Math.round((y - ey) / 0.0015), B = lb.get(b) || (lb.set(b, { l: 0, n: 0, z: -1 }), lb.get(b)); B.l += c[0] + c[1] + c[2]; B.n++; if (z > B.z) B.z = z;
      }
      const ks = [...lb.keys()].filter((b) => lb.get(b).n).sort((a, b) => b - a), lum = ks.map((b) => lb.get(b).l / lb.get(b).n);
      let bi = -1;
      for (let i = 0; i < ks.length; i++) { const v = (lum[Math.max(0, i - 1)] + 2 * lum[i] + lum[Math.min(ks.length - 1, i + 1)]) / 4; if (bi < 0 || v < bi.v) bi = { i, v }; }
      if (bi && bi.i >= 0 && ks.length > 6) { const b = ks[bi.i]; seam = [0, ey + b * 0.0015, lb.get(b).z]; }
    }
    const keys = [...bins.keys()].sort((a, b) => b - a);  // top down
    if (!seam && keys.length > 8) {
      const zs = keys.map((b) => bins.get(b)), sm3 = zs.map((z, i) => (zs[Math.max(0, i - 1)] + z + zs[Math.min(zs.length - 1, i + 1)]) / 3);
      // each low point between two higher ones: the lips' seam is the one between the lips
      let best = null;
      for (let i = 2; i < sm3.length - 2; i++) {
        if (!(sm3[i] < sm3[i - 1] && sm3[i] <= sm3[i + 1])) continue;
        const up = Math.max(...sm3.slice(Math.max(0, i - 8), i)), dn = Math.max(...sm3.slice(i + 1, i + 9)), depth = Math.min(up, dn) - sm3[i];
        const y = ey + keys[i] * 0.0015;
        if (y > ey - 0.05 * k || y < ey - 0.095 * k) continue;
        // the uppermost clear dip (further down, the crease over the chin is often deeper)
        if (depth > 0.0008 && (!best || y > best.y)) best = { y, z: zs[i], depth };
      }
      if (best && best.depth > 0.0008) seam = [0, best.y, best.z];
    }
    // the weights, one new bone each (0 none): lidU_l 1, lidL_l 2, eye_l 3, lidU_r 4, lidL_r 5, eye_r 6, jaw 7
    const bone = new Uint8Array(n), wt = new Float32Array(n);
    const lidW = (i, e, up) => {
      const dx = A[i * 3] - e.c[0], dy = A[i * 3 + 1] - e.c[1], dz = A[i * 3 + 2] - e.c[2], d = Math.hypot(dx, dy, dz), r = e.r;
      return (1 - sm(1.12 * r, 1.65 * r, d)) * sm(0.02 * r, 0.42 * r, up ? dy : -dy) * sm(-0.35 * r, 0.25 * r, dz) * (up ? 1 : 0.8);
    };
    const HY = 0.03455 * k, HZ = -0.11965 * k, hl = Math.hypot(HY, HZ), ny = HZ / hl, nz = -HY / hl;
    // the small pieces round the eyes (lashes): wholly with the lid their root is in
    const cardW = new Map();
    for (let i = 0; i < n; i++) {
      const c = comp[i];
      if (eyeIds.has(c)) { const s = eyes[0].parts.has(c) ? 0 : 1; bone[i] = 3 + 3 * s; wt[i] = 1; continue; }
      const cc = C.get(c);
      if (c !== skin.id && cc.n < 600 && cc.s[0] < 0.07 && cc.s[1] < 0.03) {
        // a card: its root, the vertex nearest an eye's middle
        let w = cardW.get(c);
        if (w === undefined) {
          let bi = -1, bd = 1e9, be = 0;
          let cy = 0, cm = 0;
          for (let j = 0; j < n; j++) if (comp[j] === c) { cy += A[j * 3 + 1]; cm++; for (let s = 0; s < 2; s++) { const e = eyes[s], d = Math.hypot(A[j * 3] - e.c[0], A[j * 3 + 1] - e.c[1], A[j * 3 + 2] - e.c[2]); if (d < bd) { bd = d; bi = j; be = s; } } }
          const u = lidW(bi, eyes[be], true), l = lidW(bi, eyes[be], false);
          w = u >= l ? [1 + 3 * be, u] : [2 + 3 * be, l];
          // a brow (its middle well over the eye: 0.7 of the eye's radius, where lashes sit near 0.1) stays with the head
          if (cy / cm - eyes[be].c[1] > 0.45 * eyes[be].r) w = [0, 0];
          cardW.set(c, w);
        }
        if (w[1] > 0.02) { bone[i] = w[0]; wt[i] = w[1]; }
        continue;
      }
      if (c !== skin.id) continue;
      let best = 0, bw = 0;
      for (let s = 0; s < 2; s++) { const u = lidW(i, eyes[s], true), l = lidW(i, eyes[s], false); if (u > bw) { bw = u; best = 1 + 3 * s; } if (l > bw) { bw = l; best = 2 + 3 * s; } }
      if (seam && bw < 0.02) {
        // the jaw: below the line from the seam back to the hinge, ahead of the hinge, above the throat, fading at the cheeks
        const x = A[i * 3] / k, y = (A[i * 3 + 1] - seam[1]) / k, z = (A[i * 3 + 2] - seam[2]) / k, ax = Math.abs(x);
        let w = sm(-0.0003, 0.0009 + 0.3 * Math.max(0, ax - 0.012), y * ny + z * nz);  // sharp at the lips' line (the skin has no slit: only the line's own thin strip stretches, and it is drawn dark)
        w *= sm(HZ / k, HZ / k + 0.045, z) * sm(-0.075, -0.042, y + 0.25 * (z + 0.02)) * (1 - sm(0.055, 0.075, ax));
        w *= 1 - 0.75 * sm(0.012, 0.027, ax) * (1 - sm(0.004, 0.018, -y));  // the mouth's corners held back near the line (they barely move talking; moved, they fold)
        if (w > bw) { bw = w; best = 7; }
      }
      if (bw > 0.02) { bone[i] = best; wt[i] = Math.min(1, bw); }
    }
    const F = { eyes: eyes.map((e) => ({ c: e.c, r: e.r })), seam, pupil, hinge: seam ? [0, seam[1] + HY, seam[2] + HZ] : null, k, bone, wt };
    cache.set(geo, F); return F;
  }

  // the skin's picture, small, to read colours from (u, v as glTF lays them: v down from the top); null where it can't be read
  function sampler(mat) {
    const img = mat && mat.map && mat.map.image; if (!img || typeof document === 'undefined') return null;
    try {
      const W = 256, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, W);
      const D = g.getImageData(0, 0, W, W).data, fy = mat.map.flipY;
      return (u, v) => { const x = Math.min(W - 1, Math.max(0, Math.floor((u - Math.floor(u)) * W))), y0 = v - Math.floor(v), y = Math.min(W - 1, Math.max(0, Math.floor((fy ? 1 - y0 : y0) * W))), o = (y * W + x) * 4; return [D[o], D[o + 1], D[o + 2]]; };
    } catch (e) { return null; }
  }

  // ---------- rigging a hero ----------
  const NAMES = ['lidU_l', 'lidL_l', 'eye_l', 'lidU_r', 'lidL_r', 'eye_r', 'jaw'];
  function rig(THREE, h, o) {
    o = o || {};
    if (h.face && h.face.bones) return h.face;   // rigged already (the runtime rigs heroes itself since 1.12)
    const meshes = [];
    h.object.traverse((m) => { if (m.isSkinnedMesh) meshes.push(m); });
    if (!meshes.length) return null;
    const S0 = meshes[0].skeleton, hi = S0.bones.findIndex((b) => b.name === 'head');
    if (hi < 0 || meshes.some((m) => m.skeleton !== S0)) return null;
    const HM = new THREE.Matrix4().copy(S0.boneInverses[hi]).invert(), HMi = S0.boneInverses[hi], head = new THREE.Vector3().setFromMatrixPosition(HM);
    const levels = o.levels || ['ultra', 'hi'];
    const found = [];
    for (const m of meshes) { const lv = m.name.replace(/^body_/, ''); if (!levels.includes(lv)) continue; const F = find(m.geometry, head, sampler(m.material)); if (F) found.push([m, F]); }
    if (!found.length) return null;
    // the bones where the best level (the most points) found them
    const F0 = found.reduce((a, b) => (b[0].geometry.attributes.position.count > a[0].geometry.attributes.position.count ? b : a))[1];
    const at = [F0.eyes[0].c, F0.eyes[0].c, F0.eyes[0].c, F0.eyes[1].c, F0.eyes[1].c, F0.eyes[1].c, F0.hinge || F0.eyes[0].c];
    const hb = S0.bones[hi], q0 = [], bones = NAMES.map((nm, j) => {
      const b = new THREE.Bone(); b.name = nm;
      const M = new THREE.Matrix4().makeTranslation(at[j][0], at[j][1], at[j][2]), L = new THREE.Matrix4().multiplyMatrices(HMi, M);
      L.decompose(b.position, b.quaternion, b.scale); q0.push(b.quaternion.clone()); hb.add(b); return b;
    });
    const inv = bones.map((b, j) => new THREE.Matrix4().makeTranslation(-at[j][0], -at[j][1], -at[j][2]));
    const S = new THREE.Skeleton(S0.bones.concat(bones), S0.boneInverses.concat(inv)), base = S0.bones.length;
    // each level: its own copy of the geometry with the new weights (or the old geometry, on the new skeleton, unchanged)
    const own = [];
    for (const m of meshes) {
      const fd = found.find((x) => x[0] === m);
      if (fd) {
        const F = fd[1], g = m.geometry.clone(), SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, n = SI.count;
        if (SI.array instanceof Uint8Array && base + NAMES.length > 255) continue;
        for (let i = 0; i < n; i++) {
          const b = F.bone[i]; if (!b) continue; const w = F.wt[i];
          const ws = [SW.getX(i), SW.getY(i), SW.getZ(i), SW.getW(i)].map((x) => x * (1 - w)), is = [SI.getX(i), SI.getY(i), SI.getZ(i), SI.getW(i)];
          let lo = 0; for (let q = 1; q < 4; q++) if (ws[q] < ws[lo]) lo = q;
          is[lo] = base + b - 1; ws[lo] = w; const s = ws[0] + ws[1] + ws[2] + ws[3] || 1;
          SI.setXYZW(i, is[0], is[1], is[2], is[3]); SW.setXYZW(i, ws[0] / s, ws[1] / s, ws[2] / s, ws[3] / s);
        }
        SI.needsUpdate = SW.needsUpdate = true; m.geometry = g; own.push(g);
      }
      m.bind(S, m.bindMatrix);
    }
    // the mouth's inside: dark, behind the lips, seen only through them parted. Drawn with the skin's own material
    // (no new shader): a small skinned ball on the head, every point coloured from the pupil's spot on the picture
    let mouth = null;
    const big = found.reduce((a, b) => (b[0].geometry.attributes.position.count > a[0].geometry.attributes.position.count ? b : a))[0];
    if (F0.seam && F0.pupil) {
      const k = F0.k, sg = new THREE.SphereGeometry(1, 14, 8), P = sg.attributes.position, nv = P.count;
      for (let i = 0; i < nv; i++) P.setXYZ(i, P.getX(i) * 0.016 * k, F0.seam[1] - 0.003 * k + P.getY(i) * 0.01 * k, F0.seam[2] - 0.014 * k + P.getZ(i) * 0.01 * k);
      const uv = new Float32Array(nv * 2); for (let i = 0; i < nv; i++) { uv[i * 2] = F0.pupil[0]; uv[i * 2 + 1] = F0.pupil[1]; }
      sg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4); for (let i = 0; i < nv; i++) { si[i * 4] = hi; sw[i * 4] = 1; }
      sg.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); sg.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      sg.computeVertexNormals();
      // the skin's material may carry per-point extras (the ultra skin's detail): give the ball zeros for any it lacks
      for (const [nm, at] of Object.entries(big.geometry.attributes)) if (!sg.attributes[nm]) sg.setAttribute(nm, new THREE.BufferAttribute(new at.array.constructor(nv * at.itemSize), at.itemSize, at.normalized));
      mouth = new THREE.SkinnedMesh(sg, big.material); mouth.name = 'face_mouth'; mouth.frustumCulled = false; mouth.castShadow = false;
      big.parent.add(mouth); mouth.bind(S, new THREE.Matrix4());
    }
    const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3();
    const st = { blink: 0, yaw: 0, pitch: 0, jaw: 0, lids: 0, nextBlink: 1 + Math.random() * 3, bt: -1, sacT: 0, sy: 0, sp: 0, ey: 0, ep: 0, jt: 0, jv: 0, jaw0: 0 };
    const turn = (j, x, y) => { E.set(x, y, 0, 'YXZ'); bones[j].quaternion.copy(q0[j]).multiply(Q.setFromEuler(E)); };
    const face = {
      version: VERSION, bones, skeleton: S, mouth, found: { jaw: !!F0.seam, levels: found.map((x) => x[0].name), seam: F0.seam, eyes: F0.eyes },
      set(p) { Object.assign(st, p || {}); face.touched = true; face.apply(); return face; },
      apply() {
        // the upper lid down over the eye as it closes (and a little as the eye looks down), the lower lid up a little
        const shut = Math.min(1, st.blink + st.lids * 0.6), down = Math.max(0, st.pitch) * 0.55, up = Math.max(0, -st.pitch) * 0.35;
        const u = shut * 0.72 + down - up * (1 - shut), l = -(shut * 0.16 + up * 0.15) + down * 0.2;
        turn(0, u, 0); turn(3, u, 0); turn(1, l, 0); turn(4, l, 0);
        turn(2, st.pitch, st.yaw); turn(5, st.pitch, st.yaw); turn(6, st.jaw, 0);
        return face;
      },
      tick(dt, p) {
        p = p || {}; dt = Math.min(0.1, Math.max(0, dt || 0)); face.touched = true;
        // blinks: every two to six seconds (more often while talking), a fast close and a slower open
        if (p.blink !== undefined) st.blink = p.blink;
        else {
          st.nextBlink -= dt;
          if (st.bt < 0 && st.nextBlink <= 0) { st.bt = 0; st.nextBlink = (p.talk ? 1.6 : 2.2) + Math.random() * (p.talk ? 3 : 4.5); if (Math.random() < 0.12) st.nextBlink = 0.35; }
          if (st.bt >= 0) { st.bt += dt; const t = st.bt; st.blink = t < 0.07 ? t / 0.07 : t < 0.11 ? 1 : Math.max(0, 1 - (t - 0.11) / 0.12); if (t > 0.23) { st.bt = -1; st.blink = 0; } }
        }
        st.lids += ((p.lids || 0) - st.lids) * Math.min(1, dt * 3);
        // the eyes: on what they look at (fast, as eyes move), or looking about in small jumps
        let ty = st.sy, tp = st.sp;
        if (p.look && p.look.isVector3) {
          V.copy(p.look); bones[2].parent.worldToLocal(V); V.sub(bones[2].position).applyQuaternion(Q.copy(q0[2]).invert());
          ty = Math.atan2(V.x, V.z); tp = Math.atan2(-V.y, Math.hypot(V.x, V.z));
          st.sacT = 0.6;
        } else if ((st.sacT -= dt) <= 0) { st.sacT = 0.6 + Math.random() * 2.2; st.sy = (Math.random() - 0.5) * 0.3; st.sp = (Math.random() - 0.4) * 0.14; ty = st.sy; tp = st.sp; }
        ty = Math.max(-0.55, Math.min(0.55, ty)); tp = Math.max(-0.35, Math.min(0.4, tp));
        const e = Math.min(1, dt * 22); st.yaw += (ty - st.yaw) * e; st.pitch += (tp - st.pitch) * e;
        // the jaw: talking, a syllable every fifth of a second or so, open on the vowels; shut otherwise
        const talk = p.talk === true ? 1 : +p.talk || 0;
        if (talk > 0) { if ((st.jt -= dt) <= 0) { st.jt = 0.09 + Math.random() * 0.16; st.jv = Math.random() < 0.25 ? 0 : (0.025 + Math.random() * 0.06) * talk; } }
        else st.jv = p.jaw || 0;
        st.jaw += (st.jv - st.jaw) * Math.min(1, dt * 18);
        return face.apply();
      },
      dispose() { bones.forEach((b) => b.removeFromParent && b.removeFromParent()); if (mouth) { mouth.removeFromParent && mouth.removeFromParent(); mouth.geometry.dispose(); } own.forEach((g) => g.dispose()); }
    };
    h.face = face;
    return face.apply();
  }

  root.HumanForgeFace = { rig, find, version: VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
