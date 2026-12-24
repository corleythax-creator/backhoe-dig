/* Human Forge face (runtime add-on, engine-free but for the THREE passed in): a face rig made at load time for a
 * close-up person (a runtime hero), so the built people blink, move their eyes and part their lips without being
 * rebuilt. The people carry no face bones; this finds the face on the mesh itself, in the rest pose:
 *   - the eyeballs: the small round pieces in front of the head bone, one or more each side (eyeball, cornea)
 *   - the lids: the skin round each eye, above it (upper lid) and below (lower), weighted to fall off with distance;
 *     lash cards go wholly with the nearest lid's share at their root, brow cards with the brow
 *   - the jaw: the lips' seam (the dip between the two lips on the face's middle line) and a hinge in front of the
 *     ear, the skin below the line from one to the other turning with it (as the Scene's jaw does on the base mesh)
 *   - (1.1) the lips: the upper and lower lip's middles and the mouth's corners; the brows and the skin over them
 * and gives them new bones under the head (lidU_l/r, lidL_l/r, eye_l/r, jaw; 1.1: lipU, lipL (under jaw),
 * lipCorner_l/r, brow_l/r), on a copy of each rigged level's geometry (the shared one is left as it is: crowds bake
 * from it).
 *
 * 1.1 (runtime 1.14), faces up close; each on by default, each with an option to turn it off:
 *   - teeth: a mouth inside, made at rig time from the seam, the hinge and the face's size: upper and lower teeth
 *     (off-white, the edges greyer as enamel is, darker toward the back), gums, a tongue and a throat that darkens
 *     with depth, one small skinned mesh (the lower teeth, tongue and the throat's floor on the jaw) drawn in one call.
 *     The hi skin has no slit between the lips (they meet in one welded row), so the copy is unzipped at rig time:
 *     each triangle from the upper lip's edge to the lower lip takes doubles of its upper points on the jaw (and one
 *     from the lining behind the upper lip doubles its lower points onto the head); the ultra skin is open between
 *     the lips already, so only the skin it stretches across the mouth behind them is let go. The lining behind the
 *     lips is drawn in its own shadow; closed lips cover everything. The face's bones take their weight from the
 *     head's share only, so the face at rest is where it was in any pose.
 *   - visemes: talking moves the lips, not only the jaw: each syllable takes a mouth shape (open ah, oh, rounded oo
 *     with the lips pushed forward and narrowed, wide ee, eh, closed m/b/p, f with the lower lip up to the teeth)
 *     on the lip bones, picked at random at the syllables' rhythm (4-5 a second, phrases with pauses); reactions
 *     shape the mouth too (a smile's corners up and back, a frown's down), and the brows rise now and then on a
 *     phrase. `brows: false` keeps the brows still.
 *   - wrinkles: forehead creases as the brows lift (surprise), crow's feet as the eyes smile (happy), the frown's
 *     lines between the brows (angry, wince), the smile's fold: grooves bent into the skin's normal and shaded in the
 *     skin's shader (onBeforeCompile on the rigged copy's own clone of the material: crowds are untouched), a few
 *     tenths of a millimetre deep; older faces keep a little of them at rest.
 *   - wet: the eyes wet: a sharp catchlight and gloss on the eyeball, a wet line along the lower lid, the inner
 *     corners a little pink; pupils that open in the dark and close in bright light (the scene's lights read every
 *     two seconds, or `light` 0 dark .. 1 bright) by stretching the iris on the eye's picture.
 *   - saccades: the eyes jump, never glide: 30-90 ms moves, held 0.2-1.5 s with tiny 1-3 degree jumps about what
 *     they look at, the gaze held still in the world while the head turns (as eyes do), now and then a glance away
 *     (larger when idle), a blink with some big jumps.
 *
 * 1.4.2 (2026-12-22): a blink with a jump of the eyes no longer stays shut till the next one (tick() fed it back to itself);
 * 1.4.1 (2026-12-22): the lids' colour is half the cheek's, half the forehead's (the cheek alone came out orange in low sun);
 *   tick()'s `real`: the seconds since the last tick by the clock, so a blink is as short when a game's own time runs slow
 * 1.4 (2026-12-22): the mouth's shadow is drawn on the mouth's lining alone (found on the picture), never on the lips'
 *   corners, the chin or the jaw's underside, where it left black smears on a third of the people.
 * 1.3 (2026-12-08): the eyeball takes the upper lid's shade (its top darker, from the head's up and the eye's size,
 *   `hfEU`), in the wet-eye block; nothing to set. r128 to r186.
 * 1.2 (2026-12-05), from the realism review:
 *   - the mouth's shadow on the skin stops 5-7 cm behind the lips' line: it had no far side and drew a dark square on
 *     the nape of every face with teeth, level with the mouth.
 *   - the eyeballs are the round pieces with a mirror on the other side: a scrap of hair or a visor's edge that passed
 *     for one left a person with no face at all.
 *   - a face that falls back to 1.0's mouth (lips' corners open at rest) keeps its brows and its mouth corners' bones:
 *     a reaction still lifts or knits the brows and turns the corners up or down (they were off with the teeth).
 *   - a smile is half as wide again and the teeth take the light as the lips draw back; the jaw opens to 0.09 rad
 *     talking (0.07: an open ah was cut off). Wider shows the hi meshes' leftover flaps across the lips' line.
 *   - 1.2.1: under a full upper lip the lips' line was found too high (inside, behind the lip) and the jaw tore the
 *     lip in a zigzag: its height now from where the lips' fronts meet. A face falls back at corners 8 mm apart (3 mm
 *     before the library's lips were rebuilt whole): 127 of the 130 take the full mouth.
 *
 *   const face = HumanForgeFace.rig(THREE, hero, { levels: ['ultra', 'hi'], teeth, visemes, wrinkles, wet, saccades,
 *                                                  brows, light, jawMax, fallback })   // null when no face was found
 *     jawMax: how far the jaw opens with teeth or mouth shapes on (0.09 rad; 0.07 before 1.2); fallback: false keeps
 *     the new mouth on a mesh whose lips' corners are open at rest (else 1.0's mouth there, under 1.2's brows and
 *     corners: face.found.fellBack names the level)
 *   face.tick(dt, { talk, look, lids, blink, react })   // each frame after the clip: talk (bool or 0..1), look (a world
 *                                                // THREE.Vector3 to look at, or null to look about), lids 0..1 (sleepy),
 *                                                // react ('happy', 'surprise', 'angry', 'wince', 'sad' or null)
 *   face.set({ blink, yaw, pitch, jaw, viseme, react, reactW })   // by hand (radians; blink 0..1)
 *   face.options({ wet: false, light: 0.3 })     // later; HumanForgeFace.defaults for every face rigged after
 *   face.dispose()
 * Bone names and the API are a contract with the games: add, don't rename. Works on three r128 through r186.
 * With the runtime 1.12, hero() rigs the face itself when this file is loaded first (rig() again returns that face),
 * and the hero's update() drives it (eyes leading the head, blinks, h.talk(), h.react()); a game that calls tick() or
 * set() each frame keeps the face to itself (face.touched tells the hero so). Driven by the hero, set() is called
 * inside h.update(): the face then lays its living layer (saccades, visemes, wrinkles, pupils) over what the hero
 * gives, knowing dt, talking, the reaction and the look from set()'s own { dt, talk, react, reactW, looking } (runtime
 * 1.14 passes them, and rig() gets { hooks: true }), or on an older runtime from h.update, h.talk, h.react and h.look,
 * wrapped. The mouth's inside (out of sight from ahead at rest) and what still spans the lips' line is drawn in shadow.
 */
(function (root) {
  'use strict';
  const VERSION = '1.4.2';
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const cache = new WeakMap();  // source geometry -> what was found on it (or null)
  const DEFAULTS = { teeth: true, visemes: true, wrinkles: true, wet: true, saccades: true, brows: true, light: null, jawMax: 0.09, fallback: true };

  // ---------- finding the face on one level's geometry (rest pose, the mesh's own space: x left, y up, z ahead) ----------
  // the face's bones, 1-based codes in F.fb: lidU_l 1, lidL_l 2, eye_l 3, lidU_r 4, lidL_r 5, eye_r 6, jaw 7,
  // lipU 8, lipL 9, lipCorner_l 10, lipCorner_r 11, brow_l 12, brow_r 13
  // (a generator, so a close-up made in play can be worked out a few milliseconds a frame: the runtime's slowly(); rig()
  // runs it straight through)
  function* findG(geo, head, tex, v11, lip11, open) {
    v11 = v11 !== false;   // (1.1) the lips, brows and the lips' line moved to where they meet; false: 1.0's weights
    lip11 = v11 && lip11 !== false;   // (1.2) false: 1.0's mouth under 1.1's brows and mouth corners (rig()'s fallback)
    const key = v11 ? (lip11 ? 'true' : 'brows') : 'false';
    let byV = cache.get(geo); if (!byV) cache.set(geo, byV = {});
    if (byV[key] !== undefined) return byV[key];
    const done = (F) => { byV[key] = F; return F; };
    const P = geo.attributes.position, n = P.count, A = P.array, ix = geo.index ? geo.index.array : null, NR = geo.attributes.normal || null;
    if (!ix || !geo.attributes.skinIndex) return done(null);
    // welded by place (seams split a piece into several), then the pieces (connected parts)
    const wm = new Map(), wid = new Int32Array(n);
    for (let i = 0; i < n; i++) { const k = Math.round(A[i * 3] * 2e4) + ',' + Math.round(A[i * 3 + 1] * 2e4) + ',' + Math.round(A[i * 3 + 2] * 2e4); let w = wm.get(k); if (w === undefined) { w = wm.size; wm.set(k, w); } wid[i] = w; if ((i & 2047) === 2047) yield; }
    const par = new Int32Array(wm.size); for (let i = 0; i < par.length; i++) par[i] = i;
    const f = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    for (let t = 0; t < ix.length; t += 3) { const a = f(wid[ix[t]]), b = f(wid[ix[t + 1]]), c = f(wid[ix[t + 2]]); if (b !== a) par[b] = a; const c2 = f(c); if (c2 !== a) par[c2] = a; if (t % 24576 === 0) yield; }
    const comp = new Int32Array(n), C = new Map();
    for (let i = 0; i < n; i++) {
      const r = f(wid[i]); comp[i] = r; let c = C.get(r);
      if (!c) C.set(r, c = { id: r, n: 0, mn: [1e9, 1e9, 1e9], mx: [-1e9, -1e9, -1e9] });
      c.n++; for (let k = 0; k < 3; k++) { const v = A[i * 3 + k]; if (v < c.mn[k]) c.mn[k] = v; if (v > c.mx[k]) c.mx[k] = v; }
      if ((i & 8191) === 8191) yield;
    }
    const comps = [...C.values()]; comps.forEach((c) => { c.c = [0, 1, 2].map((k) => (c.mn[k] + c.mx[k]) / 2); c.s = [0, 1, 2].map((k) => c.mx[k] - c.mn[k]); });
    // the eyeballs: round, about an inch across, in front of the head bone and a little above it, off the middle
    const round = comps.filter((c) => c.n >= 12 && c.s[0] > 0.014 && c.s[0] < 0.045 && c.s[1] > 0.014 && c.s[1] < 0.045 && c.s[2] > 0.008 && c.s[2] < 0.045 &&
      Math.abs(c.s[0] - c.s[1]) < 0.35 * c.s[0] && Math.abs(c.c[0]) > 0.012 && Math.abs(c.c[0]) < 0.06 &&
      c.c[1] > head.y - 0.03 && c.c[1] < head.y + 0.13 && c.c[2] > head.z + 0.02);
    const side = (s) => {
      const R = round.filter((c) => Math.sign(c.c[0]) === s); if (!R.length) return null;
      // (1.2) of several round pieces a side (a scrap of hair or of a visor can pass for one), those with their mirror
      // on the other side: the face went unfound when a scrap was the widest
      const twin = (c) => round.some((d) => Math.sign(d.c[0]) === -s && Math.abs(d.c[0] + c.c[0]) < 0.006 && Math.abs(d.c[1] - c.c[1]) < 0.005 && Math.abs(d.s[0] - c.s[0]) < 0.25 * c.s[0]);
      const Rm = R.filter(twin), Rb = Rm.length ? Rm : R;
      const big = Rb.reduce((a, b) => (b.s[0] > a.s[0] ? b : a));
      const parts = R.filter((c) => Math.hypot(c.c[0] - big.c[0], c.c[1] - big.c[1]) < 0.008);
      const r = (big.s[0] + big.s[1]) / 4, zf = Math.max(...parts.map((c) => c.mx[2]));
      return { c: [big.c[0], big.c[1], zf - r], r, parts: new Set(parts.map((c) => c.id)) };
    };
    const L = side(1), Rt = side(-1);
    if (!L || !Rt || Math.abs(L.c[0] + Rt.c[0]) > 0.012 || Math.abs(L.c[1] - Rt.c[1]) > 0.01) return done(null);
    const eyes = [L, Rt], eyeIds = new Set([...L.parts, ...Rt.parts]);
    // the pupil's place on the picture (each eye's frontmost point): the darkest spot there is, for the mouth's inside
    let pupil = null, pz = -1e9; const UV = geo.attributes.uv && geo.attributes.uv.array;
    if (UV) for (let i = 0; i < n; i++) if (L.parts.has(comp[i]) && A[i * 3 + 2] > pz) { pz = A[i * 3 + 2]; pupil = [UV[i * 2], UV[i * 2 + 1]]; }
    // (1.1) each eye's pupil on the picture: of its pieces' front points, the darkest (the cornea's is clear, elsewhere)
    const pupils = [null, null];
    if (UV) for (let s = 0; s < 2; s++) {
      const front = new Map();
      for (let i = 0; i < n; i++) if (eyes[s].parts.has(comp[i])) { const f0 = front.get(comp[i]); if (f0 === undefined || A[i * 3 + 2] > A[f0 * 3 + 2]) front.set(comp[i], i); }
      let bl = 1e9;
      for (const i of front.values()) { const c = tex ? tex(UV[i * 2], UV[i * 2 + 1]) : null, l = c ? c[0] + c[1] + c[2] : 0; if (!pupils[s] || l < bl) { bl = l; pupils[s] = [UV[i * 2], UV[i * 2 + 1]]; } }
    }
    yield;
    // the head's skin: the biggest piece reaching the eyes' height
    const skin = comps.filter((c) => !eyeIds.has(c.id) && c.mn[1] < L.c[1] && c.mx[1] > L.c[1] && c.mn[2] < L.c[2] && c.mx[2] > L.c[2]).reduce((a, b) => (!a || b.n > a.n ? b : a), null);
    if (!skin) return done(null);
    const ed = L.c[0] - Rt.c[0], k = ed / 0.062, ey = (L.c[1] + Rt.c[1]) / 2, ez = (L.c[2] + Rt.c[2]) / 2;
    // the lips' seam: down the face's middle line below the nose, the dip between the two lips' fronts
    const bins = new Map(), mid = 0.0035 * Math.max(1, Math.sqrt(30000 / n));
    for (let i = 0; i < n; i++) {
      if (comp[i] !== skin.id) continue; const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2];
      if (Math.abs(x) > mid || y > ey - 0.035 * k || y < ey - 0.11 * k || z < ez - 0.02 * k) continue;
      const b = Math.round((y - ey) / 0.0015); if (!bins.has(b) || bins.get(b) < z) bins.set(b, z);
    }
    // the dip between the lips' fronts down the middle line (the lips' seam when the picture can't be read)
    const keys = [...bins.keys()].sort((a, b) => b - a);  // top down
    let dip = null;
    if (keys.length > 8) {
      const zs = keys.map((b) => bins.get(b)), sm3 = zs.map((z, i) => (zs[Math.max(0, i - 1)] + z + zs[Math.min(zs.length - 1, i + 1)]) / 3);
      // each low point between two higher ones: the lips' seam is the one between the lips
      for (let i = 2; i < sm3.length - 2; i++) {
        if (!(sm3[i] < sm3[i - 1] && sm3[i] <= sm3[i + 1])) continue;
        const up = Math.max(...sm3.slice(Math.max(0, i - 8), i)), dn = Math.max(...sm3.slice(i + 1, i + 9)), depth = Math.min(up, dn) - sm3[i];
        const y = ey + keys[i] * 0.0015;
        if (y > ey - 0.05 * k || y < ey - 0.095 * k) continue;
        // the uppermost clear dip (further down, the crease over the chin is often deeper)
        if (depth > 0.0008 && (!dip || y > dip.y)) dip = { y, z: zs[i], depth };
      }
    }
    let seam = null; yield;
    // (1.1) where the lips meet down the middle line: the one point there where the face's picture, the upper and the
    // lower lip's insides all meet (its place cut three ways on the picture: three or more copies), the frontmost
    if (lip11 && UV) {
      const G = new Map();
      for (let i = 0; i < n; i++) {
        const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2];
        if (Math.abs(x) > mid || y > ey - 0.04 * k || y < ey - 0.1 * k || z < ez - 0.03 * k) continue;
        let g = G.get(wid[i]); if (!g) G.set(wid[i], g = { i, uv: new Set() });
        g.uv.add(Math.round(UV[i * 2] * 100) + ',' + Math.round(UV[i * 2 + 1] * 100));
      }
      let bz = -1e9;
      for (const g of G.values()) if (g.uv.size >= 3 && A[g.i * 3 + 2] > bz) { bz = A[g.i * 3 + 2]; seam = [0, A[g.i * 3 + 1], bz]; }
      // (1.2.1) under a full upper lip that point (inside, behind the lip) is some millimetres above where the lips'
      // fronts meet, and the jaw's line then cut the upper lip in a zigzag: the seam's height from the frontmost point
      // ahead of it on the middle line that the picture cuts two ways (the face's and a lining's), when it is lower
      if (seam) {
        let fz = seam[2] + 0.002 * k, fy = null;
        for (const g of G.values()) {
          const y = A[g.i * 3 + 1], z = A[g.i * 3 + 2];
          if (g.uv.size >= 2 && Math.abs(A[g.i * 3]) < 0.0015 * k && Math.abs(y - seam[1]) < 0.006 * k && z > fz) { fz = z; fy = y; }
        }
        if (fy !== null && fy < seam[1] - 0.0015 * k) { seam.push(seam[1]); seam[1] = fy; }
      }
    }
    // the lips' line is drawn darkest on the skin's picture: down the middle of the mouth, the darkest few millimetres
    const U = UV;
    if (tex && U && !seam) {
      const lb = new Map(), wide = 0.004 * Math.max(1, Math.sqrt(30000 / n));
      for (let i = 0; i < n; i++) {
        if (comp[i] !== skin.id) continue; const x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2];
        if (Math.abs(x) > wide || y > ey - 0.045 * k || y < ey - 0.092 * k || z < ez - 0.01 * k) continue;
        const c = tex(U[i * 2], U[i * 2 + 1]); if (!c) continue;
        const b = Math.round((y - ey) / 0.0015), B = lb.get(b) || (lb.set(b, { l: 0, n: 0, z: -1 }), lb.get(b)); B.l += c[0] + c[1] + c[2]; B.n++; if (z > B.z) B.z = z;
      }
      const ks = [...lb.keys()].filter((b) => lb.get(b).n).sort((a, b) => b - a), lum = ks.map((b) => lb.get(b).l / lb.get(b).n);
      // (1.1) only near the dip between the lips' fronts where there is one (a dark crease over the chin, or the nose's
      // shadow, can be darker): within 4 mm of it
      let i0 = 0, i1 = ks.length - 1;
      if (lip11 && dip) { const d = ks.map((b) => Math.abs(ey + b * 0.0015 - dip.y)), near = ks.map((b, i) => i).filter((i) => d[i] < 0.0042 * k); if (near.length) { i0 = near[0]; i1 = near[near.length - 1]; } }
      let bi = -1;
      for (let i = i0; i <= i1; i++) { const v = (lum[Math.max(0, i - 1)] + 2 * lum[i] + lum[Math.min(ks.length - 1, i + 1)]) / 4; if (bi < 0 || v < bi.v) bi = { i, v }; }
      if (bi && bi.i >= 0 && ks.length > 6) { const b = ks[bi.i]; seam = [0, ey + b * 0.0015, lb.get(b).z]; }
    }
    if (!seam && dip && dip.depth > 0.0008) seam = [0, dip.y, dip.z];
    yield;
    // the weights: up to three new bones a point (fb codes as above, 0 none), and (1.1) what the skin's shader is told
    // of each point: fa = [wrinkles (the face's skin), the mouth's strip, the lips' side (0 upper, 1 lower), the lower
    // lid's wet line], fe = [eyeball, inner corner (pink), the pupil's u, v on the picture]
    const fb = new Uint8Array(n * 3), fw = new Float32Array(n * 3), fa = new Float32Array(n * 4), fe = new Float32Array(n * 4);
    const put = (i, b, w, B, W) => { if (w <= 0.02) return; B = B || fb; W = W || fw; for (let q = 0; q < 3; q++) if (!B[i * 3 + q]) { B[i * 3 + q] = b; W[i * 3 + q] = Math.min(1, w); return; } };
    const dup = new Uint8Array(n), fbD = new Uint8Array(n * 3), fwD = new Float32Array(n * 3);
    const lidW = (i, e, up) => {
      const dx = A[i * 3] - e.c[0], dy = A[i * 3 + 1] - e.c[1], dz = A[i * 3 + 2] - e.c[2], d = Math.hypot(dx, dy, dz), r = e.r;
      return (1 - sm(1.12 * r, 1.65 * r, d)) * sm(0.02 * r, 0.42 * r, up ? dy : -dy) * sm(-0.35 * r, 0.25 * r, dz) * (up ? 1 : 0.8);
    };
    // the brow: the skin over each eye, from just above the lid to well up the forehead, and the brow's cards
    const browW = (x, y, z, e) => { const r = e.r, dy = y - e.c[1], dx = Math.abs(x - e.c[0]); return sm(0.55 * r, 1.05 * r, dy) * (1 - sm(2.3 * r, 3.8 * r, dy)) * (1 - sm(1.3 * r, 2.3 * r, dx)) * sm(-1.2 * r, -0.4 * r, z - e.c[2]); };
    const HY = 0.03455 * k, HZ = -0.11965 * k, hl = Math.hypot(HY, HZ), ny = HZ / hl, nz = -HY / hl;
    const cw = 0.0245 * k;   // the mouth's half width
    // (1.4) which of the skin's points are the mouth's lining: the face's own skin (lips, chin, cheeks) is one piece of the
    // picture, the lining another. The mouth's shadow is the lining's alone: told by place only, it fell on the corners
    // of the lips and under the chin of anyone whose chin is short (every child) or whose mouth sits aslant
    const lin = new Uint8Array(n);
    if (lip11 && seam && UV) {
      const up = new Int32Array(n); for (let i = 0; i < n; i++) up[i] = i;
      const g = (x) => { while (up[x] !== x) { up[x] = up[up[x]]; x = up[x]; } return x; };
      for (let t = 0; t < ix.length; t += 3) { if (comp[ix[t]] === skin.id) { up[g(ix[t + 1])] = g(ix[t]); up[g(ix[t + 2])] = g(ix[t]); } if (t % 24576 === 0) yield; }
      const near = (i) => comp[i] === skin.id && Math.abs(A[i * 3]) < 2 * cw && Math.abs(A[i * 3 + 1] - seam[1]) < 0.03 * k && A[i * 3 + 2] > seam[2] - 0.08 * k;
      // the face's piece: of those with a good many points round the mouth, the one reaching furthest ahead
      const G = new Map();
      for (let i = 0; i < n; i++) { if (!near(i)) continue; const q = g(i); let e = G.get(q); if (!e) G.set(q, e = { n: 0, z: -1e9, b: [1e9, 1e9, -1e9, -1e9] }); e.n++; e.z = Math.max(e.z, A[i * 3 + 2]); const u = UV[i * 2], v = UV[i * 2 + 1], b = e.b; b[0] = Math.min(b[0], u); b[1] = Math.min(b[1], v); b[2] = Math.max(b[2], u); b[3] = Math.max(b[3], v); }
      let most = 0; for (const e of G.values()) most = Math.max(most, e.n);
      let face = null; for (const e of G.values()) if (e.n > 0.15 * most && (!face || e.z > face.z)) face = e;
      // (scraps of lip cut loose on the picture still lie inside the face's piece of it)
      if (face) for (let i = 0; i < n; i++) if (near(i)) { const u = UV[i * 2], v = UV[i * 2 + 1], b = face.b; if (u < b[0] || u > b[2] || v < b[1] || v > b[3]) lin[i] = 1; }
      yield;
    }
    // (1.4) the fine mesh is open between the lips: which lip each point near the mouth is on is told along the skin (the
    // shorter way round to the upper lip's middle or the lower's), not by its height: a full lip's inside hangs past the
    // line, and a mouth set aslant has its corners off it; there the jaw took part of the upper lip along and stretched
    // it over the teeth. And the mouth's corners as made (left, right): the ends of the lips' inside edges
    let lipOf = null; const corner = [[cw, seam ? seam[1] : 0], [-cw, seam ? seam[1] : 0]];
    if (open && lip11 && seam && UV) {
      const kind = new Map(), box = (i) => comp[i] === skin.id && Math.abs(A[i * 3]) < 1.9 * cw && Math.abs(A[i * 3 + 1] - seam[1]) < 0.022 * k && A[i * 3 + 2] > seam[2] - 0.03 * k;
      for (let i = 0; i < n; i++) if (box(i)) kind.set(wid[i], (kind.get(wid[i]) || 0) | (lin[i] ? 2 : 1));
      for (const s of [0, 1]) {
        let bx = 0;
        for (let i = 0; i < n; i++) if (box(i) && kind.get(wid[i]) === 3) { const x = A[i * 3] * (s ? -1 : 1); if (x > bx) { bx = x; corner[s] = [A[i * 3], A[i * 3 + 1]]; } }
        if (bx < 0.5 * cw || bx > 1.4 * cw) corner[s] = [s ? -cw : cw, seam[1]];
      }
      yield;
      // the skin's edges there, and the distances from each lip's middle along them
      // (where closed lips touch, a point of each may share a place: told apart by the way they face)
      const nd = (i) => wid[i] * 2 + (NR && NR.getY(i) > 0 ? 1 : 0);
      const at = new Map(), nb = new Map(), link = (a, b) => { const l = nb.get(a); if (l) l.push(b); else nb.set(a, [b]); };
      for (let i = 0; i < n; i++) if (box(i) && !at.has(nd(i))) at.set(nd(i), i);
      for (let t = 0; t < ix.length; t += 3) {
        const a = nd(ix[t]), b = nd(ix[t + 1]), c = nd(ix[t + 2]);
        if (at.has(a) && at.has(b) && at.has(c)) { link(a, b); link(b, a); link(b, c); link(c, b); link(c, a); link(a, c); }
        if (t % 24576 === 0) yield;
      }
      const far = (up) => {
        // seeds: the skin's front down the middle, clear of the line; then outward by the nearest first (a bucket a 0.25 mm)
        const D = new Map(), Q = [];
        const add = (w, d) => { const o = D.get(w); if (o !== undefined && o <= d) return; D.set(w, d); const b = Math.floor(d / 0.00025); (Q[b] || (Q[b] = [])).push(w); };
        for (const [w, i] of at) { const dy = A[i * 3 + 1] - seam[1]; if (!lin[i] && Math.abs(A[i * 3]) < 0.004 * k && (up ? dy > 0.007 * k : dy < -0.007 * k) && NR && NR.getZ(i) > 0.2) add(w, Math.abs(dy) - 0.007 * k); }
        for (let b = 0; b < Q.length; b++) { const L = Q[b]; if (!L) continue; for (let q = 0; q < L.length; q++) {
          const w = L[q], d = D.get(w), i = at.get(w); if (Math.floor(d / 0.00025) < b) continue;
          for (const v of nb.get(w) || []) { const j = at.get(v); add(v, d + Math.hypot(A[i * 3] - A[j * 3], A[i * 3 + 1] - A[j * 3 + 1], A[i * 3 + 2] - A[j * 3 + 2])); }
        } }
        return D;
      };
      const DU = far(true); yield; const DL = far(false); yield;
      if (DU.size && DL.size) { lipOf = new Uint8Array(n); for (let i = 0; i < n; i++) if (box(i)) { const u = DU.get(nd(i)), l = DL.get(nd(i)); if (u !== undefined || l !== undefined) lipOf[i] = (l === undefined ? 1e9 : l) < (u === undefined ? 1e9 : u) ? 2 : 1; } }
    }
    // (1.1) how far apart the lips' inside edges are at the corners at rest (the picture's seams there: the face's,
    // the upper and lower linings'): a mesh made with its corners open parts there in flaps, and rig() falls back
    let cgap = 0;
    if (lip11 && seam && UV) {
      const G = new Map();
      for (let i = 0; i < n; i++) {
        const x = Math.abs(A[i * 3]), dy = A[i * 3 + 1] - seam[1];
        if (x < 0.7 * cw || x > 1.3 * cw || Math.abs(dy) > 0.012 * k || A[i * 3 + 2] < seam[2] - 0.03 * k) continue;
        let g = G.get(wid[i]); if (!g) G.set(wid[i], g = { dy, uv: new Set() });
        g.uv.add(Math.round(UV[i * 2] * 300) + ',' + Math.round(UV[i * 2 + 1] * 300));
      }
      let lo = 1, hi = -1; for (const g of G.values()) if (g.uv.size >= 2) { lo = Math.min(lo, g.dy); hi = Math.max(hi, g.dy); }
      if (hi >= lo) cgap = hi - lo;
    }
    // the small pieces round the eyes (lashes): wholly with the lid their root is in
    const cardW = new Map();
    for (let i = 0; i < n; i++) {
      const c = comp[i], x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2];
      if ((i & 1023) === 1023) yield;
      if (eyeIds.has(c)) {
        const s = eyes[0].parts.has(c) ? 0 : 1, e = eyes[s]; put(i, 3 + 3 * s, 1);
        fe[i * 4] = 1; if (pupils[s]) { fe[i * 4 + 2] = pupils[s][0]; fe[i * 4 + 3] = pupils[s][1]; }
        // the inner corner of the eye's white (toward the nose): a little pink
        fe[i * 4 + 1] = (1 - sm(0.15 * e.r, 0.42 * e.r, Math.hypot(x - (e.c[0] - Math.sign(e.c[0]) * 0.95 * e.r), y - e.c[1]))) * 0.6;
        continue;
      }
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
          // a brow (its middle well over the eye: 0.7 of the eye's radius, where lashes sit near 0.1) goes with the brow
          if (cy / cm - eyes[be].c[1] > 0.45 * eyes[be].r) w = v11 && bd < 6 * eyes[be].r ? [12 + be, 1] : [0, 0];
          cardW.set(c, w);
        }
        if (w[1] > 0.02) put(i, w[0], w[1]);
        continue;
      }
      if (c !== skin.id) continue;
      let best = 0, bw = 0;
      for (let s = 0; s < 2; s++) { const u = lidW(i, eyes[s], true), l = lidW(i, eyes[s], false); if (u > bw) { bw = u; best = 1 + 3 * s; } if (l > bw) { bw = l; best = 2 + 3 * s; } }
      // the face's skin, for the wrinkles: the front of the head from the mouth to the hairline
      fa[i * 4] = (1 - sm(0.06 * k, 0.08 * k, Math.abs(x))) * sm(ey - 0.1 * k, ey - 0.08 * k, y) * (1 - sm(ey + 0.09 * k, ey + 0.11 * k, y)) * sm(ez - 0.05 * k, ez - 0.03 * k, z);
      // the lower lid's rim, wet; the inner corner's skin, pink
      for (let s = 0; s < 2; s++) {
        const e = eyes[s], dx = x - e.c[0], dy = y - e.c[1], d = Math.hypot(dx, dy, z - e.c[2]);
        const wl = sm(0.98 * e.r, 1.04 * e.r, d) * (1 - sm(1.09 * e.r, 1.18 * e.r, d)) * sm(0.05 * e.r, 0.35 * e.r, -dy) * (1 - sm(0.75 * e.r, 1.0 * e.r, Math.abs(dx))) * sm(-0.2 * e.r, 0.2 * e.r, z - e.c[2]);
        if (wl > fa[i * 4 + 3]) fa[i * 4 + 3] = wl;
        const pk = (1 - sm(0.15 * e.r, 0.4 * e.r, Math.hypot(x - (e.c[0] - Math.sign(e.c[0]) * 1.05 * e.r), dy + 0.08 * e.r))) * 0.3;
        if (pk > fe[i * 4 + 1]) fe[i * 4 + 1] = pk;
      }
      // the brows: the skin over the eyes (beside the upper lids')
      let bwb = 0, bb = 0;
      if (v11) for (let s = 0; s < 2; s++) { const w = browW(x, y, z, eyes[s]); if (w > bwb) { bwb = w; bb = 12 + s; } }
      if (bwb > 0.02 && bw > 0.02 && bwb + bw > 1) { const q = 1 / (bwb + bw); bwb *= q; bw *= q; }
      if (bw > 0.02) put(i, best, bw);
      if (bwb > 0.02) { put(i, bb, bwb); continue; }
      if (seam && bw < 0.02) {
        // the jaw: below the line from the seam back to the hinge, ahead of the hinge, above the throat, fading at the cheeks
        const xk = x / k, yk = (y - seam[1]) / k, zk = (z - seam[2]) / k, ax = Math.abs(xk);
        // (1.1) the line just under where the lips meet, level ahead of the seam (the lips
        // stand forward of it: tilted there, it left the lower lip's top with the head)
        const line = lip11 ? (yk + 0.0005) * ny + Math.min(0, zk) * nz : yk * ny + zk * nz;
        // (1.1) behind the lips, inside the mouth, softer (a fine mesh's lining would part along a zigzag in spikes)
        const soft = lip11 ? sm(0.003, 0.009, -zk) : 0;
        let w = sm(-0.0003 - 0.005 * soft, 0.0009 + 0.3 * Math.max(0, ax - 0.012) + 0.007 * soft, line);  // sharp at the lips' line (the skin has no slit: only the line's own thin strip stretches, and it is drawn dark)
        w *= sm(HZ / k, HZ / k + 0.045, zk) * sm(-0.075, -0.042, yk + 0.25 * (zk + 0.02)) * (1 - sm(0.055, 0.075, ax));
        w *= 1 - 0.75 * sm(0.012, 0.027, ax) * (1 - sm(0.004, 0.018, -yk));  // the mouth's corners held back near the line (they barely move talking; moved, they fold)
        // (1.1) the lips (the middles and corners, for the mouth shapes); the lips' strip: the triangles from the upper
        // lip's edge to the lower lip, unzipped at rig time along the edge (its points doubled, the lower lip's on the jaw)
        const dyS = y - seam[1], adx = Math.abs(x);
        // (1.1) behind where the lips meet, the lower lip's lining (it looks up) goes with the jaw: on a fine mesh it
        // reaches above the line there and would stand up in flaps as the mouth opens
        if (lip11 && NR && z < seam[2] - 0.001 * k && dyS < 0.002 * k && dyS > -0.013 * k && adx < cw && NR.getY(i) > 0.3) w = Math.max(w, 1 - sm(0.7 * cw, cw, adx));
        // (1.4) the fine mesh: each lip wholly its own to near the mouth's corner, by the way along the skin
        const cs = corner[x > 0 ? 0 : 1], ca = Math.abs(cs[0]);
        if (lipOf && lipOf[i]) {
          const m = (1 - sm(0.8 * ca, 1.02 * ca, adx)) * (1 - sm(0.009 * k, 0.014 * k, Math.abs(dyS))) * sm(-0.03 * k, -0.022 * k, z - seam[2]);
          w += ((lipOf[i] === 2 ? 1 : 0) - w) * m;
        }
        const low = w > 0.5 ? 1 : 0;
        fa[i * 4 + 2] = low;
        const strip = lip11 && adx < cw * 1.12 && Math.abs(dyS) < 0.013 * k && z > seam[2] - 0.012 * k;
        if (strip) fa[i * 4 + 1] = 1;
        const lips = (wj, lo, B, W) => {
          let wc = 0, wm = 0;
          if (v11 && adx < 1.7 * cw && dyS < 0.02 * k && dyS > -0.022 * k && z > seam[2] - 0.016 * k) {
            wc = 1 - sm(0.3, 1, Math.hypot((adx - cw) / (0.55 * cw), dyS / (0.012 * k)));
            wm = !lip11 ? 0 : (1 - sm(0.3 * cw, 1.0 * cw, adx)) * (lo ? 1 - sm(0.008 * k, 0.017 * k, -dyS) : 1 - sm(0.007 * k, 0.016 * k, dyS));
            wm *= 1 - wc;
          }
          const r = 1 - wc;
          put(i, x > 0 ? 10 : 11, wc, B, W);
          if (lo) { put(i, 7, wj * r * (1 - wm), B, W); put(i, 9, wj * r * wm, B, W); }
          else { put(i, 7, wj * r, B, W); put(i, 8, Math.min(r * wm, 1 - wj * r), B, W); }
        };
        // an upper point on the lips' edge stays with the head in the middle (its double goes with the jaw)
        // (1.1) the mouth's corners: each point there half on the jaw, the more the nearer the corner (within 1 cm, by
        // the distance to it), so the lips part as a lens closed at the corners, not split into flaps
        const cn = lip11 && z > seam[2] - 0.014 * k ? (1 - sm(0.002 * k, 0.011 * k, Math.hypot(adx - ca, lipOf ? y - cs[1] : dyS))) : 0;
        const half = (v) => v + (0.5 - v) * cn;
        lips(half(strip && !low ? w * sm(0.6 * cw, 0.9 * cw, adx) : w), low, fb, fw);
        // the double of an upper point on the lips' edge: on the jaw in the mouth's middle, as the point itself at its ends
        if (strip && !low) { dup[i] = 1; lips(half(Math.max(w, 1 - sm(0.6 * cw, 0.9 * cw, adx))), 1, fbD, fwD); }
        // and (the lining behind the upper lip may reach down to the lips' line) the head's double of a lower point there
        else if (strip && low && adx < 0.6 * cw) { dup[i] = 2; lips(0, 0, fbD, fwD); }
      }
    }
    // (1.1) the inside of the lips and the mouth (out of sight from ahead at rest: behind the skin's front there by over
    // 2 mm) drawn in the mouth's shadow as they part: their picture is a red lining. The front's depth from the
    // triangles, on a 1 mm grid; kept in the eye's pupil slot, free on the skin
    if (lip11 && seam && ix) {
      const gx = Math.ceil(1.5 * cw / 0.001), gy = Math.ceil(0.05 * k / 0.001), GW = 2 * gx + 1, D = new Float32Array(GW * (2 * gy + 1)).fill(-1e9);
      const zone = (v) => Math.abs(A[v * 3]) < 1.5 * cw && Math.abs(A[v * 3 + 1] - seam[1]) < 0.05 * k && A[v * 3 + 2] > seam[2] - 0.12 * k;
      for (let t = 0; t < ix.length; t += 3) {
        const a = ix[t], b = ix[t + 1], c = ix[t + 2];
        if (t % 6144 === 0) yield;
        if (comp[a] !== skin.id || !zone(a) || !zone(b) || !zone(c)) continue;
        for (let u = 0; u <= 8; u++) for (let w = 0; w <= 8 - u; w++) {
          const p = u / 8, q = w / 8, r = 1 - p - q;
          const x = A[a * 3] * p + A[b * 3] * q + A[c * 3] * r, y = A[a * 3 + 1] * p + A[b * 3 + 1] * q + A[c * 3 + 1] * r, z = A[a * 3 + 2] * p + A[b * 3 + 2] * q + A[c * 3 + 2] * r;
          const cx = Math.round(x / 0.001) + gx, cy = Math.round((y - seam[1]) / 0.001) + gy;
          if (cx >= 0 && cx < GW && cy >= 0 && cy <= 2 * gy && z > D[cy * GW + cx]) D[cy * GW + cx] = z;
        }
      }
      yield;
      for (let i = 0; i < n; i++) {
        if (!zone(i) || fe[i * 4] === 1) continue;
        const x = A[i * 3], dy = A[i * 3 + 1] - seam[1], cx = Math.round(x / 0.001) + gx, cy = Math.round(dy / 0.001) + gy;
        let f = -1e9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const X = cx + a, Y = cy + b; if (X >= 0 && X < GW && Y >= 0 && Y <= 2 * gy && D[Y * GW + X] > f) f = D[Y * GW + X]; }
        // (above the lips, only far in: the nose's underside is behind its tip too)
        const th = 0.002 * k + 0.02 * k * sm(0.01 * k, 0.018 * k, dy);
        fe[i * 4 + 2] = sm(th, th + 0.002 * k, f - A[i * 3 + 2]) * (1 - sm(1.25 * cw, 1.45 * cw, Math.abs(x))) * (1 - sm(0.04 * k, 0.048 * k, -dy));
      }
    }
    // (1.4) how far each upper lid has to turn to meet the lower one, from the lids' edges at the eye's middle (heavy lids
    // hang low, where little of the turn reaches them: at one turn for everyone some eyes never shut); and the skin's
    // colour round the eyes, for the lids as they close (shade())
    const skinPt = new Uint8Array(n); for (let i = 0; i < n; i++) if (comp[i] === skin.id) skinPt[i] = 1;
    const close = eyes.map((e, s) => {
      // (in seven strips across the eye: the turn at which the first of the lid's points gets to the lower lid's edge,
      // that edge a little raised as it is on a shut eye; the strip that needs the most)
      const N = 7, W = 0.6 * e.r, low = new Array(N).fill(-9), up = [];
      for (let i = 0; i < n; i++) {
        const dx = A[i * 3] - e.c[0]; if (comp[i] !== skin.id || Math.abs(dx) > W) continue;
        const dy = A[i * 3 + 1] - e.c[1], dz = A[i * 3 + 2] - e.c[2], d = Math.hypot(dx, dy, dz);
        if (dz < 0.3 * e.r || d < 0.97 * e.r || d > 1.3 * e.r) continue;
        const a = Math.atan2(dy, dz), c = fb[i * 3], q = Math.min(N - 1, Math.floor((dx + W) / (2 * W) * N));
        if (c === 1 + 3 * s && fw[i * 3] > 0.3) up.push([q, a, fw[i * 3]]);
        else if (c === 2 + 3 * s) low[q] = Math.max(low[q], a + 0.16 * fw[i * 3]);
      }
      const t = new Array(N).fill(9); for (const [q, a, w] of up) if (low[q] > -9) t[q] = Math.min(t[q], (a - low[q]) / w);
      const T = t.filter((v) => v < 9);
      return T.length ? clamp(Math.max(...T) + 0.03, 0.4, 0.95) : 0.72;
    });
    close.fill(Math.max(...close));   // (a heavy lid's fold can pass for its edge on one side: both turn as far as the further)
    let under = null;
    if (tex && UV) {
      const q = [[0, 0, 0], [0, 0, 0]], m = [0, 0];
      for (let i = 0; i < n; i++) {
        if (comp[i] !== skin.id || A[i * 3 + 2] < ez) continue;
        const e = eyes[A[i * 3] > 0 ? 0 : 1], dy = e.c[1] - A[i * 3 + 1];
        // (half the skin under the eye, half the forehead over the nose: the cheek alone is rosy, and in the game's low winter
        // sun came out as an orange lid; the forehead alone is a pale patch)
        const g = dy > 1.5 * e.r && dy < 2.3 * e.r && Math.abs(A[i * 3] - e.c[0]) < 0.8 * e.r ? 0 : dy < -2.2 * e.r && dy > -4 * e.r && Math.abs(A[i * 3]) < 1.2 * e.r ? 1 : -1;
        if (g < 0) continue;
        const c = tex(UV[i * 2], UV[i * 2 + 1]); if (!c) continue;
        for (let j = 0; j < 3; j++) q[g][j] += Math.pow(c[j] / 255, 2.2); m[g]++;
      }
      if (m[0] && m[1]) under = q[0].map((v, j) => 0.5 * (v / m[0] + q[1][j] / m[1]));
    }
    yield;
    // the iris and pupil on the picture (from the left eye's): how big, for the pupils to open and close
    const F = { eyes: eyes.map((e) => ({ c: e.c, r: e.r })), seam, pupil, pupils, hinge: seam ? [0, seam[1] + HY, seam[2] + HZ] : null, k, cw, cgap, fb, fw, fa, fe, dup, fbD, fwD, lin, skinPt, close, under, v11, lips: lip11 };
    return done(F);
  }

  // the skin's picture, small, to read colours from (u, v as glTF lays them: v down from the top); null where it can't be read
  function sampler(mat) {
    const img = mat && mat.map && mat.map.image; if (!img || typeof document === 'undefined') return null;
    try {
      // (willReadFrequently: read back from memory. A canvas kept on the graphics card made the page wait for whatever else
      // the card had in hand: 5.2 and 8.0 s in the owner's play, 2026-12-23)
      const W = 256, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, W);
      const D = g.getImageData(0, 0, W, W).data, fy = mat.map.flipY;
      return (u, v) => { const x = Math.min(W - 1, Math.max(0, Math.floor((u - Math.floor(u)) * W))), y0 = v - Math.floor(v), y = Math.min(W - 1, Math.max(0, Math.floor((fy ? 1 - y0 : y0) * W))), o = (y * W + x) * 4; return [D[o], D[o + 1], D[o + 2]]; };
    } catch (e) { return null; }
  }
  // (1.1) the iris on the picture round a pupil's place: its radius (uv) and the pupil's share of it, and the pupil's
  // middle (the darkest spot near the eye's front); read at full size from a small window of the picture
  const irisCache = new WeakMap();
  function iris(mat, uv) {
    const img = mat && mat.map && mat.map.image;
    const def = { r: 0.0064 * (img && img.width ? 1024 / img.width : 1) * (img && img.width ? img.width / 1024 : 1), p0: 0.32, c: uv };
    if (!img || !uv || typeof document === 'undefined') return def;
    let byImg = irisCache.get(img); if (!byImg) irisCache.set(img, byImg = new Map());
    const key = uv[0].toFixed(4) + ',' + uv[1].toFixed(4); if (byImg.has(key)) return byImg.get(key);
    let out = def;
    try {
      const Wi = img.width, Hi = img.height, N = Math.max(16, Math.min(96, Math.round(0.028 * Wi))), fy = mat.map.flipY;
      const cx = uv[0] * Wi, cy = (fy ? 1 - uv[1] : uv[1]) * Hi, c = document.createElement('canvas'); c.width = c.height = N;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, cx - N / 2, cy - N / 2, N, N, 0, 0, N, N);
      const D = g.getImageData(0, 0, N, N).data, lum = (x, y) => { const o = (y * N + x) * 4; return D[o] * 0.3 + D[o + 1] * 0.59 + D[o + 2] * 0.11; };
      // the pupil: the darkest 3x3 near the middle
      let bx = N >> 1, by = N >> 1, bl = 1e9;
      for (let y = Math.floor(N * 0.3); y < N * 0.7; y++) for (let x = Math.floor(N * 0.3); x < N * 0.7; x++) { let s = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) s += lum(clamp(x + p, 0, N - 1), clamp(y + q, 0, N - 1)); if (s < bl) { bl = s; bx = x; by = y; } }
      // the rings' brightness outward
      const R = N >> 1, ring = new Float32Array(R), cnt = new Float32Array(R);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = Math.round(Math.hypot(x - bx, y - by)); if (d < R) { ring[d] += lum(x, y); cnt[d]++; } }
      for (let d = 0; d < R; d++) ring[d] /= cnt[d] || 1;
      const mx = Math.max(...ring.slice(2)), l0 = ring[0];
      let ri = 0; for (let d = 1; d < R; d++) if (ring[d] > (l0 + mx) / 2) { ri = d; break; }
      if (ri >= 2) {
        let li = 0, m = 0; for (let d = Math.max(1, Math.round(ri * 0.55)); d < ri; d++) { li += ring[d]; m++; } li /= m || 1;
        let rp = 1; for (let d = 1; d < ri; d++) if (ring[d] > l0 + (li - l0) * 0.5) { rp = d; break; }
        const pu = (cx - N / 2 + bx + 0.5) / Wi, pv0 = (cy - N / 2 + by + 0.5) / Hi;
        out = { r: (ri + 0.5) / Wi, p0: clamp((rp + 0.3) / (ri + 0.5), 0.15, 0.55), c: [pu, fy ? 1 - pv0 : pv0] };
      }
    } catch (e) { out = def; }
    byImg.set(key, out); return out;
  }

  // ---------- the mouth inside (1.1): teeth, gums, tongue and throat, in the mesh's space, skinned to head and jaw ----------
  const lin = (c) => Math.pow(c, 2.2);
  function mouthGeo(THREE, F, hi, ji, age) {
    const k = F.k, S = F.seam, pos = [], col = [], si = [], sw = [], idx = [];
    const yel = clamp((age - 30) / 50, 0, 1);
    const vtx = (x, y, z, c, wj) => { pos.push(x, y, z); col.push(lin(c[0]), lin(c[1]), lin(c[2])); si.push(hi, ji, 0, 0); sw.push(1 - wj, wj, 0, 0); return pos.length / 3 - 1; };
    // an arch: a quarter ellipse each side, a wide in x, b deep (back from z0), its length laid out by arc
    const arch = (a, b, z0) => {
      const T = [], m = 64; let s = 0, px = 0, pz = z0;
      for (let q = 0; q <= m; q++) { const u = (q / m) * Math.PI / 2, x = a * Math.sin(u), z = z0 - b * (1 - Math.cos(u)); if (q) s += Math.hypot(x - px, z - pz); T.push([s, x, z, u]); px = x; pz = z; }
      return (sd) => {
        let q = 1; while (q < T.length - 1 && T[q][0] < sd) q++;
        const A0 = T[q - 1], B0 = T[q], t = clamp((sd - A0[0]) / ((B0[0] - A0[0]) || 1), 0, 1.5);
        const x = A0[1] + (B0[1] - A0[1]) * t, z = A0[2] + (B0[2] - A0[2]) * t, tx = B0[1] - A0[1], tz = B0[2] - A0[2], tl = Math.hypot(tx, tz) || 1;
        return { x, z, tx: tx / tl, tz: tz / tl, len: T[T.length - 1][0] };
      };
    };
    // teeth: [width, crown height, thickness at the gum] (mm), middle to back
    const UP = [[8.6, 10.2, 7], [6.6, 8.8, 6.2], [7.6, 9.8, 8], [7, 8.2, 9], [6.6, 7.8, 9], [10, 7.2, 10.5], [9, 6.8, 10]];
    const LO = [[5.3, 8.8, 5.8], [5.9, 9.2, 6.2], [6.8, 10.4, 7.4], [7, 8.2, 7.6], [7, 7.8, 8], [11, 7.4, 10.4], [10.5, 7, 10]];
    const e = 4;   // the cross-section's squareness
    const sq = (c) => Math.sign(c) * Math.pow(Math.abs(c), 2 / e);
    const mm = 0.001 * k;
    // a crown: rings from the gum to the edge (squared-off ovals, thinning to the edge), the edge capped. p: its middle
    // on the arch (x, z), along the arch (tx, tz), outward (ox, oz); w, th mm, hgt metres
    const tooth = (p, w, hgt, th, up, edgeY, wj, tint) => {
      const M = 12, lv = [0, 0.35, 0.7, 0.9, 1], ring0 = pos.length / 3, dir = up ? 1 : -1;
      const back = clamp(p.sd / p.len, 0, 1), ao = (1 - 0.72 * Math.pow(back, 0.6)) * tint, thin = w < 8.7 && th < 8.5;
      for (let L = 0; L < lv.length; L++) {
        const hh = lv[L], y = edgeY + dir * (1 - hh) * hgt;   // hh 0 at the gum, 1 at the edge
        const hw = w * 0.5 * (hh > 0.85 ? 0.94 - (hh - 0.85) * 0.7 : 0.86 + 0.12 * Math.sin(Math.PI * Math.min(1, hh * 1.25)));
        const ht = th * 0.5 * (1 - 0.72 * Math.pow(hh, 1.4) * (thin ? 1 : 0.35));
        const lean = (1 - hh) * 0.1 * hgt / mm * (up ? 1 : 0.5);   // the crown leans in from the edge toward the gum
        // enamel, greyer and clearer toward the edge, gum-pink at the root, darker toward the back, each a little its own
        // shade; (1.1) less bright, and in the lip's shadow toward the gum (the upper lip's most)
        let c = [0.8 - 0.06 * yel, 0.76 - 0.07 * yel, 0.67 - 0.11 * yel];
        if (hh > 0.78) { const t = (hh - 0.78) / 0.22; c = [c[0] * (1 - t) + 0.68 * t, c[1] * (1 - t) + 0.69 * t, c[2] * (1 - t) + 0.7 * t]; }
        if (hh < 0.1) { const t = 1 - hh / 0.1; c = [c[0] * (1 - t) + 0.72 * t, c[1] * (1 - t) + 0.42 * t, c[2] * (1 - t) + 0.43 * t]; }
        const lip = up ? 0.58 + 0.42 * sm(0.05, 0.6, hh) : 0.78 + 0.22 * sm(0.05, 0.5, hh);
        c = c.map((v) => v * ao * lip);
        for (let q = 0; q < M; q++) {
          const a = (q / M) * Math.PI * 2, cx = sq(Math.cos(a)) * hw * mm, cz = (sq(Math.sin(a)) * ht - lean) * mm;
          vtx(p.x + p.tx * cx + p.ox * cz, y, p.z + p.tz * cx + p.oz * cz, c, wj);
        }
      }
      for (let L = 0; L < lv.length - 1; L++) for (let q = 0; q < M; q++) {
        const a = ring0 + L * M + q, b = ring0 + L * M + (q + 1) % M;
        idx.push(a, a + M, b, b, a + M, b + M);
      }
      const last = ring0 + (lv.length - 1) * M, mid = pos.length / 3;
      let mx = 0, my = 0, mz = 0; for (let q = 0; q < M; q++) { mx += pos[(last + q) * 3]; my += pos[(last + q) * 3 + 1]; mz += pos[(last + q) * 3 + 2]; }
      vtx(mx / M, my / M - dir * 0.3 * mm, mz / M, [0.6 * ao, 0.61 * ao, 0.63 * ao], wj);
      for (let q = 0; q < M; q++) idx.push(last + q, last + (q + 1) % M, mid);
    };
    const z0u = S[2] - 4.2 * mm, edgeU = S[1] - 1.4 * mm, z0l = z0u - 2.6 * mm, edgeL = edgeU + 1.9 * mm;
    const AU = arch(25.5 * mm, 37 * mm, z0u), AL = arch(23 * mm, 35 * mm, z0l);
    // a point on an arch, either side: along it and outward (the lips' and cheeks' way)
    const onArch = (AR, sd, sgn) => { const p = AR(sd); return { x: sgn * p.x, z: p.z, tx: sgn * p.tx, tz: p.tz, ox: -sgn * p.tz, oz: p.tx, sd, len: p.len }; };
    const row = (AR, T, up, edge, wj) => {
      for (const sgn of [1, -1]) {
        let s = 0;
        for (let q = 0; q < T.length; q++) {
          const [w, hgt, th] = T[q], sd = s + w * 0.5 * mm * 0.96, p = onArch(AR, sd, sgn);
          s += w * mm * 0.96;
          const spee = 1.6 * mm * Math.pow(sd / p.len, 2) * (up ? 1 : -1);   // the back teeth's edges curve up (the curve of Spee)
          p.x -= p.ox * th * 0.42 * mm; p.z -= p.oz * th * 0.42 * mm;   // the arch is the teeth's front: their middles inside it
          tooth(p, w, hgt * mm, th, up, edge + spee, wj, 1 + 0.045 * Math.sin(q * 2.3 + sgn * 1.7 + (up ? 0.5 : 0)));
        }
      }
    };
    row(AU, UP, true, edgeU, 0);
    row(AL, LO, false, edgeL, 1);
    // the gums: a band along each arch over the teeth's roots, a little outside them, pinker at the teeth
    const gum = (AR, up, edge, hgt, wj) => {
      const m = 18, b0 = pos.length / 3, len = AR(0).len, dir = up ? 1 : -1;
      for (let q = -m; q <= m; q++) {
        const sd = (Math.abs(q) / m) * len * 0.98, p = onArch(AR, sd, q < 0 ? -1 : 1), ao = 1 - 0.6 * (sd / len), root = edge + dir * hgt * (1 - 0.2 * (sd / len));
        for (let j = 0; j < 3; j++) {
          const yy = root + dir * (j - 0.8) * 3.2 * mm, out = (j === 0 ? 0.3 : j === 1 ? 0.5 : -1.2) * mm + (sd < 12 * mm ? 0 : 1.2 * mm);
          const c = j === 0 ? [0.74, 0.42, 0.44] : [0.62, 0.3, 0.32];
          vtx(p.x + p.ox * out, yy, p.z + p.oz * out, c.map((v) => v * ao), wj);
        }
      }
      for (let q = 0; q < 2 * m; q++) for (let j = 0; j < 2; j++) { const a = b0 + q * 3 + j; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
    };
    gum(AU, true, edgeU, 9.4 * mm, 0);
    gum(AL, false, edgeL, 8.6 * mm, 1);
    // the tongue: a low dome on the jaw inside the lower teeth, its tip behind the front ones, darker toward the back
    {
      const cx = 0, cy = edgeL - 10.5 * mm, cz = z0l - 27 * mm, ra = 20 * mm, rb = 7.5 * mm, rc = 26 * mm, nu = 14, nv = 7, b0 = pos.length / 3;
      for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
        const th = (u / nu) * Math.PI, ph = (v / nv) * Math.PI / 2;  // th across, ph from the back up over the dome to the tip
        const x = cx + Math.cos(th) * ra * Math.sin(Math.PI / 2 + ph * 0) * (0.55 + 0.45 * Math.sin(Math.PI * v / nv + 0.4)), yy = cy + Math.sin(th) * rb * (0.7 + 0.3 * Math.sin(ph * 2)) - (v === nv ? 0 : 0);
        const zz = cz - rc * 0.4 + (v / nv) * rc * 1.25 - Math.pow(Math.abs(Math.cos(th)), 3) * 3 * mm;
        const groove = Math.exp(-Math.pow(Math.cos(th) / 0.12, 2)) * 1.1 * mm;   // the middle line
        const ao = 0.35 + 0.65 * Math.pow(v / nv, 1.3);
        vtx(x, yy - groove, zz, [0.68 * ao, 0.34 * ao, 0.35 * ao], 1);
      }
      for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = b0 + v * (nu + 1) + u, b = a + 1, c2 = a + nu + 1, d = c2 + 1; idx.push(a, c2, b, b, c2, d); }
    }
    // the throat: the back half of an ellipsoid seen from inside, dark red at its rim, black deep in; its floor on the jaw
    {
      const cy = S[1] - 2 * mm, cz = S[2] - 17 * mm, ra = 22 * mm, rb = 13 * mm, rc = 32 * mm, nu = 16, nv = 8, b0 = pos.length / 3;
      for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
        const th = (u / nu) * Math.PI * 2, ph = (v / nv) * Math.PI / 2;  // ph 0 at the rim, pi/2 deepest
        const x = Math.cos(th) * ra * Math.cos(ph), y = cy + Math.sin(th) * rb * Math.cos(ph), z = cz - rc * Math.sin(ph);
        const d = v / nv, c = [0.2 * (1 - d) + 0.012 * d, 0.06 * (1 - d) + 0.004 * d, 0.06 * (1 - d) + 0.004 * d];
        vtx(x, y, z, c, sm(3 * mm, -8 * mm, y - cy));
      }
      for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = b0 + v * (nu + 1) + u, b = a + 1, c2 = a + nu + 1, d = c2 + 1; idx.push(a, b, c2, b, d, c2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(si), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // ---------- the skin's shader (1.1): the mouth's strip let go, wrinkles, wet eyes and pupils ----------
  const FACE_VERT = 'attribute vec4 hfFaceA;\nattribute vec4 hfFaceB;\nvarying vec4 vHfFA;\nvarying vec4 vHfFB;\nvarying vec3 vHfFP;\n';
  const FACE_PARS = `
uniform vec4 hfFE;   // the eyes: x (either side), y, z, radius (the mesh's space, metres)
uniform vec4 hfFS;   // the mouth: the seam's y, z, the face's scale k, the mouth's half width
uniform vec4 hfFW;   // wrinkles: forehead, crow's feet, frown, the smile's fold (0..1)
uniform vec4 hfFO;   // the lips apart (0..1), the pupil's share of the iris, wet (0..1), the catchlight
uniform vec4 hfFI;   // the iris's radius (uv), the picture's own pupil share
uniform vec3 hfEL;   // the eyes' middles (the world's space): the catchlight is the eyeball's, round, not the mesh's
uniform vec3 hfER;
uniform vec4 hfLC;   // (1.4) the skin's colour round the eyes (linear) and how far the upper lids are down (0..1)
uniform vec4 hfEU;   // (1.3) the head's up (the world's space) and the eyeball's radius there: the upper lid's shade on the eyeball
varying vec4 vHfFA;
varying vec4 vHfFB;
varying vec3 vHfFP;
float hfGroove(float t, float w) { float f = fract(t) - 0.5; return -exp(-f * f / (2.0 * w * w)); }
// the wrinkles' height (metres, creases below zero) at a point of the face at rest
float hfWrinkle(vec3 p) {
  float k = hfFS.z, ax = abs(p.x), ey = hfFE.y, r = hfFE.w, h = 0.0;
#ifdef HF_WRINKLES
  // the forehead: creases across, bowed down at the sides a little, broken here and there
  float fy = (p.y - ey - 0.03 * k) / (0.048 * k);
  float wf = smoothstep(0.0, 0.2, fy) * (1.0 - smoothstep(0.75, 1.0, fy)) * (1.0 - smoothstep(0.6, 1.0, ax / (0.056 * k)));
  float yy = p.y + 2.2 * p.x * p.x / k + 0.0006 * k * sin(p.x * 140.0 / k);
  float brk = smoothstep(-0.3, 0.6, sin(p.x * 120.0 / k + 3.0 * sin(p.y * 260.0 / k)));
  h += hfFW.x * wf * (0.45 + 0.55 * brk) * hfGroove(yy / (0.0092 * k), 0.11);
  // the frown: two short upright lines between the brows, a softer one across the nose's root
  float gy = (p.y - ey - 0.002 * k) / (0.03 * k);
  float wg = smoothstep(0.0, 0.25, gy) * (1.0 - smoothstep(0.65, 1.0, gy));
  float gx = (ax - 0.0052 * k - 0.0012 * k * gy) / (0.0013 * k);
  h -= hfFW.z * wg * exp(-gx * gx) * 1.1;
  float nb = (p.y - ey + 0.001 * k) / (0.0016 * k);
  h -= hfFW.z * 0.5 * exp(-nb * nb) * (1.0 - smoothstep(0.004 * k, 0.009 * k, ax));
  // crow's feet: lines fanning out from each eye's outer corner
  vec2 d = vec2(ax - hfFE.x - 1.08 * r, p.y - ey + 0.12 * r);
  float rho = length(d) / r, th = atan(d.y, max(d.x, 1e-5) + 0.35 * r);
  float wc = smoothstep(0.12, 0.45, rho) * (1.0 - smoothstep(1.1, 1.9, rho)) * (1.0 - smoothstep(0.8, 1.25, abs(th))) * smoothstep(-0.25 * r, 0.1 * r, d.x) * step(p.z, hfFE.z + 0.2 * r);
  h += 0.5 * hfFW.y * wc * hfGroove(th / 0.3 + 0.35 * rho, 0.15) * (1.0 - 0.5 * rho);
  // the smile's fold: from the nose's wing down past the mouth's corner
  vec2 a = vec2(0.0165 * k, hfFS.x + 0.024 * k), b = vec2(hfFS.w + 0.009 * k, hfFS.x - 0.012 * k), q = vec2(ax, p.y) - a, ab = b - a;
  float t = clamp(dot(q, ab) / dot(ab, ab), 0.0, 1.0), dl = length(q - ab * t) / (0.0024 * k);
  h -= hfFW.w * exp(-dl * dl) * (1.0 - smoothstep(0.75, 1.0, t)) * smoothstep(0.0, 0.15, t) * step(hfFS.y - 0.03 * k, p.z);
#endif
  return h * 0.00034 * k;
}
vec3 hfBump(vec3 p, vec3 n, vec2 dH) {
  vec3 sx = dFdx(p), sy = dFdy(p), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 g = sign(det) * (dH.x * r1 + dH.y * r2);
  return normalize(abs(det) * n - g);
}
vec2 hfEyeUv(vec2 uv) {
#ifdef HF_WET
  if (vHfFB.x > 0.5 && vHfFB.z + vHfFB.w > 0.0) {
    vec2 d = uv - vHfFB.zw; float rho = length(d) / hfFI.x, p = hfFO.y, p0 = hfFI.y;
    if (rho < 1.0 && rho > 1e-5) { float rs = rho < p ? rho * p0 / p : p0 + (rho - p) * (1.0 - p0) / (1.0 - p); uv = vHfFB.zw + d * (rs / rho); }
  }
#endif
  return uv;
}
`;
  function faceShader(THREE, mat, U, fl) {
    if (mat.extensions) mat.extensions.derivatives = true;  // WebGL 1 on three before r151
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      const legacy = 'useLegacyLights' in sh ? sh.useLegacyLights : 'physicallyCorrectLights' in sh ? !sh.physicallyCorrectLights : parseInt(THREE.REVISION, 10) < 155;
      U.hfLegacyK = legacy ? 0.6 : 1 / Math.PI;
      Object.assign(sh.uniforms, { hfFE: U.hfFE, hfFS: U.hfFS, hfFW: U.hfFW, hfFO: U.hfFO, hfFI: U.hfFI, hfEL: U.hfEL, hfER: U.hfER, hfEU: U.hfEU, hfLC: U.hfLC });
      const def = (fl.wrinkles ? '#define HF_WRINKLES\n' : '') + (fl.wet ? '#define HF_WET\n' : '') + (fl.teeth ? '#define HF_MOUTH\n' : '');
      sh.vertexShader = FACE_VERT + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvHfFA = hfFaceA; vHfFB = hfFaceB; vHfFP = position;');
      let fs = sh.fragmentShader;
      const uvN = /vMapUv/.test(THREE.ShaderChunk.map_fragment) ? 'vMapUv' : 'vUv';
      const mapChunk = THREE.ShaderChunk.map_fragment.replace(/texture2D\(\s*map\s*,\s*(vMapUv|vUv)\s*\)/, 'texture2D( map, hfEyeUv( $1 ) )');
      fs = fs.replace('#include <map_fragment>', mapChunk +
        // (1.1) the mouth's lining behind the lips in its own shadow (a dark mouth, not a lit pink cave); (1.2) only as
        // far back as the mouth goes (5-7 cm: with no far side it drew a dark square on the nape, level with the mouth)
        '\n#ifdef HF_MOUTH\n\t{ float hfK = hfFS.z, hfD = smoothstep( 0.001 * hfK, 0.007 * hfK, hfFS.y - vHfFP.z ) * ( 1.0 - smoothstep( 0.05 * hfK, 0.07 * hfK, hfFS.y - vHfFP.z ) ) * ( 1.0 - smoothstep( 0.6 * hfFS.w, 0.95 * hfFS.w, abs( vHfFP.x ) ) ) * ( 1.0 - smoothstep( 0.012 * hfK, 0.022 * hfK, abs( vHfFP.y - hfFS.x ) ) );' +
        ' hfD = max( hfD, ( 1.0 - step( 0.01, vHfFB.x ) ) * max( vHfFB.z, vHfFB.w * hfFO.x ) );' +
        // the picture's red lining (far redder than lips or skin: in linear light, red over green above 4.5) where it shows past the lips' line as they part
        ' hfD = max( hfD, smoothstep( 4.5, 7.5, diffuseColor.r / max( diffuseColor.g, 0.004 ) ) * ( 1.0 - smoothstep( 1.15 * hfFS.w, 1.4 * hfFS.w, abs( vHfFP.x ) ) ) * ( 1.0 - smoothstep( 0.014 * hfK, 0.022 * hfK, abs( vHfFP.y - hfFS.x ) ) ) );' +
        ' diffuseColor.rgb *= 1.0 - 0.9 * hfD * smoothstep( 0.4, 0.6, vHfFA.z ); }\n#endif\n' +
        // (1.4) the upper lids coming down: what covers the eye is the crease's few texels drawn out, a flat brown patch
        // with no lid to it; toward the skin's own colour as they close, a little warmer
        '\n\t{ float hfL = 0.72 * hfLC.w * vHfFA.y; if ( hfL > 0.0 ) diffuseColor.rgb = mix( diffuseColor.rgb, hfLC.rgb * vec3( 1.0, 0.96, 0.95 ), hfL ); }\n' +
        // the eyes' inner corners pink
        '\n#ifdef HF_WET\n\tdiffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.22, 0.78, 0.78 ), vHfFB.y * hfFO.z );' +
        // the iris under a glossy cornea loses the rough sheen that greyed it: its colour as much greyer, not redder
        '\n\tif ( vHfFB.x > 0.5 && vHfFB.z + vHfFB.w > 0.0 ) { float hfI = 1.0 - smoothstep( 0.85, 1.05, length( ' + uvN + ' - vHfFB.zw ) / hfFI.x );' +
        ' diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) * vec3( 1.25, 1.0, 0.8 ), 0.45 * hfI * hfFO.z ); }\n#endif\n');
      fs = fs.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n#ifdef HF_WET\n\troughnessFactor = mix( roughnessFactor, 0.07, vHfFB.x * hfFO.z );\n\troughnessFactor = mix( roughnessFactor, 0.18, vHfFA.w * hfFO.z );\n#endif\n');
      fs = fs.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' +
        // (1.4) a closing lid is as round as the eye under it (the crease drawn out faces into the fold, and was dark)
        '#ifdef HF_WET\n\t{ float hfL = 0.85 * hfLC.w * vHfFA.y; if ( hfL > 0.0 ) { vec3 hfA = - vViewPosition - ( viewMatrix * vec4( hfEL, 1.0 ) ).xyz, hfB = - vViewPosition - ( viewMatrix * vec4( hfER, 1.0 ) ).xyz;' +
        ' normal = normalize( mix( normal, normalize( dot( hfA, hfA ) < dot( hfB, hfB ) ? hfA : hfB ), hfL ) ); } }\n#endif\n#ifdef HF_WRINKLES\n\t{ float hfH = hfWrinkle( vHfFP ) * vHfFA.x; vec2 hfdH = vec2( dFdx( hfH ), dFdy( hfH ) ); normal = hfBump( - vViewPosition, normal, hfdH );' +
        ' diffuseColor.rgb *= 1.0 + 520.0 / hfFS.z * min( hfH, 0.0 ); }\n#endif\n');
      fs = fs.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#ifdef HF_WET\n\t{ vec3 hfV = normalize( vViewPosition ), hfP = - vViewPosition, hfL = ( viewMatrix * vec4( hfEL, 1.0 ) ).xyz, hfQ = ( viewMatrix * vec4( hfER, 1.0 ) ).xyz;' +
        ' vec3 hfN = normalize( mix( normal, normalize( hfP - ( distance( hfP, hfL ) < distance( hfP, hfQ ) ? hfL : hfQ ) ), vHfFB.x ) ), hfR = reflect( - hfV, hfN );' +
        // (1.3) the upper lid's shade on the eyeball: deepest under the lid's edge, gone by the eye's middle; the eye's corners a little too
        ' if ( hfEU.w > 0.0 && vHfFB.x > 0.01 ) { vec3 hfD = hfP - ( distance( hfP, hfL ) < distance( hfP, hfQ ) ? hfL : hfQ ); float hfY = dot( hfD, ( viewMatrix * vec4( hfEU.xyz, 0.0 ) ).xyz ) / hfEU.w;' +
        ' float hfS = smoothstep( -0.12, 0.34, hfY ), hfO = 1.0 - vHfFB.x * ( 0.5 * hfS * hfS + 0.12 * ( 1.0 - smoothstep( -0.5, -0.25, hfY ) ) ); reflectedLight.directDiffuse *= hfO; reflectedLight.indirectDiffuse *= hfO; }' +
        ' float hfC = pow( max( dot( hfR, normalize( vec3( -0.3, 0.12, 1.0 ) ) ), 0.0 ), 120.0 * vHfFB.x + 90.0 ); reflectedLight.directSpecular += vec3( hfC * hfFO.w * ( 2.5 * vHfFB.x + 0.12 * vHfFA.w ) ); }\n#endif\n');
      sh.fragmentShader = def + FACE_PARS + fs;
    };
    mat.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|hfface' + (fl.wrinkles ? 'w' : '') + (fl.wet ? 'e' : '') + (fl.teeth ? 't' : ''); };
    mat.needsUpdate = true;
    return mat;
  }

  // the scene's light, roughly (ambient, sky, sun, lamps near): for the pupils; each scene's lights listed every 10 s
  const lightLists = new WeakMap();
  function lightAt(THREE, obj, now) {
    let rt = obj; while (rt.parent) rt = rt.parent;
    let e = lightLists.get(rt);
    if (!e || now - e.t > 10 || now < e.t) { const ls = []; rt.traverse((o) => { if (o.isLight) ls.push(o); }); e = { t: now, ls }; lightLists.set(rt, e); }
    const P = obj.matrixWorld.elements; let L = 0;
    for (let i = 0; i < e.ls.length; i++) {
      const l = e.ls[i]; if (!l.visible) continue;
      const c = l.color ? (l.color.r * 0.3 + l.color.g * 0.59 + l.color.b * 0.11) : 1;
      if (l.isAmbientLight) L += l.intensity * c;
      else if (l.isHemisphereLight) L += l.intensity * (c + (l.groundColor ? l.groundColor.r * 0.3 + l.groundColor.g * 0.59 + l.groundColor.b * 0.11 : 0)) * 0.5;
      else if (l.isDirectionalLight) L += l.intensity * c * 0.7;
      else if (l.isPointLight || l.isSpotLight || l.isRectAreaLight) {
        const W = l.matrixWorld.elements, d2 = (W[12] - P[12]) ** 2 + (W[13] - P[13]) ** 2 + (W[14] - P[14]) ** 2;
        if (l.distance && d2 > l.distance * l.distance) continue;
        L += l.intensity * c / Math.max(1, d2) * (parseInt(THREE.REVISION, 10) >= 155 ? 0.25 : 1);
      }
    }
    return parseInt(THREE.REVISION, 10) >= 155 ? L / Math.PI * 1.6 : L;   // r155 on: lights in physical units
  }

  // ---------- the mouth's shapes (1.1): [jaw (times the syllable's), corner out, up, ahead, upper lip up, ahead, lower lip up, ahead] (mm) ----------
  const VIS = {
    ah: [1.35, -0.6, -0.6, 0, 0.7, 0, 0, 0],
    eh: [0.95, 1.4, 0.1, -0.5, 0.4, 0, 0, 0],
    ee: [0.55, 2.8, 0.6, -1.3, 0.5, -0.3, 0, -0.3],
    oh: [1.05, -2.6, -0.3, 1.4, 0.1, 1.5, 0, 1.3],
    oo: [0.5, -4.2, 0.1, 2.3, -0.2, 2.4, 0.5, 2.3],
    m: [0.04, 0.3, 0, -0.3, -0.5, 0.3, 1.1, 0.4],
    f: [0.4, 0.8, 0, -0.3, 0.9, 0.3, 2.6, -2.8]
  };
  const VNAMES = Object.keys(VIS), VODDS = [0.2, 0.2, 0.15, 0.12, 0.09, 0.13, 0.11];
  // a reaction's mouth, brows and wrinkles: [corner out, up, ahead, upper lip up, ahead, lower lip up, ahead], brows [up, in],
  // wrinkles [forehead, crow's feet, frown, fold]; the runtime's own lids for each (to read how far the reaction is on)
  const EXPR = {
    happy: { lip: [4.8, 5.2, -2.6, 1.1, 0, -0.4, 0], brow: [0.3, 0], wr: [0, 1, 0, 0.7], lids: 0.25, jaw: 0.02 },   // (1.2) the corners half as far again (3 mm read as no smile at a talking distance)
    surprise: { lip: [-0.45, -0.2, 0.3, 0.3, 0.3, 0, 0.2], brow: [2.8, -0.3], wr: [1, 0, 0, 0], lids: -0.25, jaw: 0.08 },
    wince: { lip: [2.2, 0.6, -1.6, 1.4, 0, -0.6, 0], brow: [-1.3, 0.9], wr: [0, 0.8, 1, 0.6], lids: 0.8, jaw: 0.015 },
    sad: { lip: [-0.3, -1.8, 0, 0, 0, 0.4, 0.6], brow: [0.7, 0.4], wr: [0.45, 0, 0.35, 0], lids: 0.45, jaw: 0 },
    angry: { lip: [-0.5, -1.2, 0, -0.4, 0, 0.7, 0.3], brow: [-1.7, 1.0], wr: [0, 0.15, 1, 0], lids: 0.3, jaw: 0 }
  };

  // ---------- rigging a hero ----------
  const NAMES = ['lidU_l', 'lidL_l', 'eye_l', 'lidU_r', 'lidL_r', 'eye_r', 'jaw', 'lipU', 'lipL', 'lipCorner_l', 'lipCorner_r', 'brow_l', 'brow_r'];
  function rig(THREE, h, o) { const g = rigG(THREE, h, o); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  function* rigG(THREE, h, o) {
    o = o || {};
    if (h.face && h.face.bones) return h.face;   // rigged already (the runtime rigs heroes itself since 1.12)
    const fl = Object.assign({}, DEFAULTS, root.HumanForgeFace && root.HumanForgeFace.defaults, o);
    const meshes = [];
    h.object.traverse((m) => { if (m.isSkinnedMesh) meshes.push(m); });
    if (!meshes.length) return null;
    const S0 = meshes[0].skeleton, hi = S0.bones.findIndex((b) => b.name === 'head');
    if (hi < 0 || meshes.some((m) => m.skeleton !== S0)) return null;
    const HM = new THREE.Matrix4().copy(S0.boneInverses[hi]).invert(), HMi = S0.boneInverses[hi], head = new THREE.Vector3().setFromMatrixPosition(HM);
    const levels = o.levels || ['ultra', 'hi'];
    const found = [];
    for (const m of meshes) { const lv = m.name.replace(/^body_/, ''); if (!levels.includes(lv)) continue; yield; const F = yield* findG(m.geometry, head, sampler(m.material), !!(fl.teeth || fl.visemes || fl.brows), !o.fellBack, lv === 'ultra'); if (F) found.push([m, F]); }
    if (!found.length) return null;
    // (1.1) a level whose lips' corners are open at rest (over 8 mm; 3 mm before 1.2.1, when the library's lips were
    // cut down unevenly and the seam sat too high under full lips: they would part in flaps) takes 1.0's mouth: the
    // face is rigged again without teeth and mouth shapes (all levels: the teeth are one for the head); (1.2) the brows
    // stay, and the mouth's corners keep their bones, so a reaction still lifts the brows and turns the corners up
    if (fl.fallback !== false && (fl.teeth || fl.visemes) && !o.fellBack) {
      const bad = found.filter(([m, F]) => m.name !== 'body_ultra' && F.v11 && F.cgap > 0.008 * F.k).map(([m]) => m.name);
      if (bad.length) return yield* rigG(THREE, h, Object.assign({}, o, { teeth: false, visemes: false, fellBack: bad }));
    }
    // each eye's pupil where the picture has it (the darkest spot near the eye's front point), for the pupils' stretch
    for (const [m, F] of found) {
      if (F.refined || !F.pupils[0] || !F.pupils[1]) continue; F.refined = true;
      yield; const c = F.pupils.map((p) => iris(m.material, p).c), fe = F.fe;
      for (let i = 0; i < fe.length; i += 4) if (fe[i] === 1) for (let s = 0; s < 2; s++) if (fe[i + 2] === Math.fround(F.pupils[s][0]) && fe[i + 3] === Math.fround(F.pupils[s][1])) { fe[i + 2] = c[s][0]; fe[i + 3] = c[s][1]; break; }
    }
    // the bones where the best level (the most points) found them
    // (1.1) the hi level's when it has one (the ultra's fuller lips put the found seam a little ahead of the teeth's place)
    const fHi = found.find((x) => x[0].name === 'body_hi' && x[1].seam && x[1].lips);
    const F0 = fHi ? fHi[1] : found.reduce((a, b) => (b[0].geometry.attributes.position.count > a[0].geometry.attributes.position.count ? b : a))[1];
    const k = F0.k, sm0 = F0.seam || [0, F0.eyes[0].c[1] - 0.065 * k, F0.eyes[0].c[2] + 0.02 * k], E0 = F0.eyes[0], E1 = F0.eyes[1];
    const at = [E0.c, E0.c, E0.c, E1.c, E1.c, E1.c, F0.hinge || E0.c,
      [0, sm0[1] + 0.006 * k, sm0[2] + 0.006 * k], [0, sm0[1] - 0.006 * k, sm0[2] + 0.005 * k],
      [F0.cw, sm0[1], sm0[2] - 0.004 * k], [-F0.cw, sm0[1], sm0[2] - 0.004 * k],
      [E0.c[0], E0.c[1] + 1.3 * E0.r, E0.c[2] + 0.6 * E0.r], [E1.c[0], E1.c[1] + 1.3 * E1.r, E1.c[2] + 0.6 * E1.r]];
    const hb = S0.bones[hi], q0 = [], p0 = [], bones = NAMES.map((nm, j) => {
      const b = new THREE.Bone(); b.name = nm;
      const M = new THREE.Matrix4().makeTranslation(at[j][0], at[j][1], at[j][2]);
      if (nm === 'lipL') { b.position.set(at[j][0] - at[6][0], at[j][1] - at[6][1], at[j][2] - at[6][2]); }   // under the jaw (its rest frame the mesh's)
      else { const L = new THREE.Matrix4().multiplyMatrices(HMi, M); L.decompose(b.position, b.quaternion, b.scale); }
      q0.push(b.quaternion.clone()); p0.push(b.position.clone()); return b;
    });
    bones.forEach((b) => (b.name === 'lipL' ? bones[6] : hb).add(b));
    const inv = bones.map((b, j) => new THREE.Matrix4().makeTranslation(-at[j][0], -at[j][1], -at[j][2]));
    const S = new THREE.Skeleton(S0.bones.concat(bones), S0.boneInverses.concat(inv)), base = S0.bones.length;
    // the head's frame for moving the lip and brow bones along the mesh's axes
    const qH = new THREE.Quaternion(); { const t = new THREE.Vector3(), s = new THREE.Vector3(); HMi.decompose(t, qH, s); }
    // each level: its own copy of the geometry with the new weights (or the old geometry, on the new skeleton, unchanged)
    const own = [], ws = [0, 0, 0, 0, 0, 0, 0, 0], is = [0, 0, 0, 0, 0, 0, 0, 0];
    const rigged = [];
    for (const m of meshes) {
      const fd = found.find((x) => x[0] === m);
      if (fd) {
        yield; const F = fd[1], g = m.geometry.clone(), n0 = g.attributes.position.count;
        if (g.attributes.skinIndex.array instanceof Uint8Array && base + NAMES.length > 255) continue;
        yield;
        // (1.1) the lips unzipped: each triangle from the upper lip's edge to the lower lip takes doubles of its upper points
        const src = [], srcD = [], srcS = [];   // the doubles' sources, whether with the double's weights (else the point's), in shadow
        const fa = F.fa, fe = F.fe;
        if (fl.teeth && F.seam && !Object.values(g.attributes).some((a) => a.isInterleavedBufferAttribute)) {
          const I = g.index.array, map = new Map(), PZ = g.attributes.position.array;
          // the ultra level's lips already part (its mesh is open between them): only the skin it stretches across the
          // mouth behind them is let go there (closed, out of sight; open, a curtain in front of the teeth)
          const open = m.name === "body_ultra", bz = F.seam[2] + 0.004 * F.k;
          const jawOf = (v) => { let w = 0; for (let q = 0; q < 3; q++) { const c = F.fb[v * 3 + q]; if (c === 7 || c === 9) w += F.fw[v * 3 + q]; } return w; };
          // ((1.4) and only the lining's: by place alone it cut holes in the skin at the corners of a small or slanting mouth)
          const inside = (v) => PZ[v * 3 + 2] < bz - 40 * PZ[v * 3] * PZ[v * 3] / F.k && Math.abs(PZ[v * 3]) < 0.8 * F.cw && Math.abs(PZ[v * 3 + 1] - F.seam[1]) < 0.013 * F.k;
          for (let t = 0; t < I.length; t += 3) {
            if (open) {
              const a0 = I[t], a1 = I[t + 1], a2 = I[t + 2];
              const j0 = jawOf(a0), j1 = jawOf(a1), j2 = jawOf(a2);
              const hid = (v) => inside(v) || (fe[v * 4 + 2] > 0.5 && Math.abs(PZ[v * 3]) < 0.35 * F.cw);   // (or in the middle, out of sight from ahead at rest)
              if (F.lin[a0] && F.lin[a1] && F.lin[a2] && hid(a0) && hid(a1) && hid(a2) && Math.max(j0, j1, j2) - Math.min(j0, j1, j2) > 0.15) I[t + 1] = I[t + 2] = a0;
              continue;
            }
            // up: the upper lip's edge points (doubled onto the jaw); hu: other points with the head; lo: the jaw's
            let up = 0, hu = 0, lo = 0, l2 = 0;
            for (let q = 0; q < 3; q++) { const v = I[t + q]; if (fa[v * 4 + 2]) { lo++; if (F.dup[v] === 2) l2++; } else if (F.dup[v] === 1) up++; else hu++; }
            if (!lo || !(up + hu)) continue;
            // a triangle from the edge to the lower lip goes with the jaw; one from the head's side (the lining) stays
            const want = hu ? 2 : 1;
            if (want === 2 && l2 < lo) continue;
            for (let q = 0; q < 3; q++) { const v = I[t + q]; if (F.dup[v] !== want) continue; let d = map.get(v); if (d === undefined) { d = n0 + src.length; src.push(v); srcD.push(1); map.set(v, d); } I[t + q] = d; }
          }
          yield;
          // the ultra level: what still spans the lips' line on their strip (the corners, flaps of the lining standing in
          // front of the teeth) takes doubles of its own, drawn in the mouth's shadow as the lips part
          if (open) {
            const NZ = g.attributes.normal ? g.attributes.normal.array : null, mapS = new Map();
            const jw = (v) => { let w = 0, wc = 0; for (let q = 0; q < 3; q++) { const c = F.fb[v * 3 + q]; if (c === 7 || c === 9) w += F.fw[v * 3 + q]; else if (c === 10 || c === 11) wc += F.fw[v * 3 + q]; } return w / Math.max(0.05, 1 - wc); };
            for (let t = 0; t < I.length; t += 3) {
              const a0 = I[t], a1 = I[t + 1], a2 = I[t + 2];
              if (a1 === a2 && a0 === a1) continue;
              if (!fa[a0 * 4 + 1] || !fa[a1 * 4 + 1] || !fa[a2 * 4 + 1]) continue;
              if (NZ && NZ[a0 * 3 + 2] + NZ[a1 * 3 + 2] + NZ[a2 * 3 + 2] > 1.8) continue;   // the lips' front: it stretches smoothly
              const j0 = jw(a0), j1 = jw(a1), j2 = jw(a2);
              if (Math.max(j0, j1, j2) - Math.min(j0, j1, j2) < 0.2) continue;
              for (let q = 0; q < 3; q++) { const v = I[t + q]; let d = mapS.get(v); if (d === undefined) { d = n0 + src.length; src.push(v); srcD.push(0); srcS[d - n0] = 1; mapS.set(v, d); } I[t + q] = d; }
            }
          }
          yield;
          if (src.length) {
            const nn = n0 + src.length;
            for (const nm of Object.keys(g.attributes)) {
              const a = g.attributes[nm], sz = a.itemSize, arr = new a.array.constructor(nn * sz); arr.set(a.array);
              for (let j = 0; j < src.length; j++) for (let q = 0; q < sz; q++) arr[(n0 + j) * sz + q] = a.array[src[j] * sz + q];
              g.setAttribute(nm, new THREE.BufferAttribute(arr, sz, a.normalized)); yield;
            }
            if (nn > 65535 && !(I instanceof Uint32Array)) g.setIndex(new THREE.BufferAttribute(Uint32Array.from(I), 1)); else g.index.needsUpdate = true;
          }
        }
        const SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, n = SI.count;
        const QW = SW.normalized && SW.array instanceof Uint8Array ? 255 : SW.normalized && SW.array instanceof Uint16Array ? 65535 : 0;
        for (let i = 0; i < n; i++) {
          if ((i & 4095) === 4095) yield;
          const o = i < n0 ? i : src[i - n0], FB = i < n0 || !srcD[i - n0] ? F.fb : F.fbD, FW = i < n0 || !srcD[i - n0] ? F.fw : F.fwD;
          let fsum = 0, nf = 0;
          for (let q = 0; q < 3; q++) { const b = FB[o * 3 + q]; if (!b) break; fsum += FW[o * 3 + q]; nf++; }
          if (!nf) continue;
          const os = [SI.getX(i), SI.getY(i), SI.getZ(i), SI.getW(i)], ow = [SW.getX(i), SW.getY(i), SW.getZ(i), SW.getW(i)];
          let c = 0;
          if (!F.v11) {
            // 1.0: the face's bone in the old lightest slot, the old ones scaled down
            const w = FW[o * 3];
            for (let q = 0; q < 4; q++) { is[q] = os[q]; ws[q] = ow[q] * (1 - w); }
            let lo = 0; for (let q = 1; q < 4; q++) if (ws[q] < ws[lo]) lo = q;
            is[lo] = base + FB[o * 3] - 1; ws[lo] = w; c = 4;
          } else {
            // (1.1) the face's bones take their shares of the head's weight only (they move with the head: what the neck
            // or chest held of a point stays theirs, so the face at rest is where it was in every pose)
            let hw = 0; for (let q = 0; q < 4; q++) if (os[q] === hi) hw += ow[q];
            if (hw <= 0) continue;
            const sc = (fsum > 1 ? 1 / fsum : 1) * hw;
            for (let q = 0; q < nf; q++) { is[c] = base + FB[o * 3 + q] - 1; ws[c++] = FW[o * 3 + q] * sc; }
            for (let q = 0; q < 4; q++) { is[c] = os[q]; ws[c++] = os[q] === hi ? ow[q] * (1 - Math.min(1, fsum)) : ow[q]; }
          }
          // the four heaviest kept
          for (let a = 0; a < 4; a++) { let bi = a; for (let b = a + 1; b < c; b++) if (ws[b] > ws[bi]) bi = b; const tw = ws[a], ti = is[a]; ws[a] = ws[bi]; is[a] = is[bi]; ws[bi] = tw; is[bi] = ti; }
          const s = ws[0] + ws[1] + ws[2] + ws[3] || 1;
          SI.setXYZW(i, is[0], is[1], is[2], is[3]);
          if (QW) {
            // stored as whole steps: rounded so they still add to one (else the point shrinks toward the feet's origin)
            let t = 0; for (let q = 0; q < 4; q++) { ws[q] = Math.round(ws[q] / s * QW); t += ws[q]; }
            ws[0] += QW - t; const A = SW.array; for (let q = 0; q < 4; q++) A[i * 4 + q] = ws[q];
          } else SW.setXYZW(i, ws[0] / s, ws[1] / s, ws[2] / s, ws[3] / s);
        }
        SI.needsUpdate = SW.needsUpdate = true; yield;
        // (1.1) what the skin's shader is told of each point (a double: the lower lip's)
        const A2 = new Float32Array(n * 4); A2.set(fa); let B2 = fe;
        if (src.length) {
          B2 = new Float32Array(n * 4); B2.set(fe);
          for (let j = 0; j < src.length; j++) for (let q = 0; q < 4; q++) { A2[(n0 + j) * 4 + q] = fa[src[j] * 4 + q]; B2[(n0 + j) * 4 + q] = fe[src[j] * 4 + q]; }
          for (let j = 0; j < src.length; j++) if (srcS[j]) B2[(n0 + j) * 4 + 3] = 1;
        }
        // (1.4) the third: the mouth's lining (which lip a point is on was only needed for the unzipping above)
        for (let i = 0; i < n; i++) A2[i * 4 + 2] = F.lin[i < n0 ? i : src[i - n0]];
        // and the second: the upper lids (it was the lips' strip, needed above only); the skin's, not the lashes'
        for (let i = 0; i < n; i++) { const o = i < n0 ? i : src[i - n0]; let w = 0; if (F.skinPt[o]) for (let q = 0; q < 3; q++) { const b = F.fb[o * 3 + q]; if (b === 1 || b === 4) w = F.fw[o * 3 + q]; } A2[i * 4 + 1] = Math.min(1, 1.6 * w); }
        g.setAttribute('hfFaceA', new THREE.BufferAttribute(A2, 4));
        g.setAttribute('hfFaceB', new THREE.BufferAttribute(B2, 4));
        g.userData.hfUnzipped = src.length;
        m.geometry = g; own.push(g); rigged.push([m, F]);
      }
      m.bind(S, m.bindMatrix);
    }
    // (1.1) the skin's shader on a clone of each rigged level's material (the hero's own, a game's shared one, crowds'
    // all left as they are): one set of uniforms for the face
    const age = (h.type && h.type.meta && +h.type.meta.age) || 35;
    const big = found.reduce((a, b) => (b[0].geometry.attributes.position.count > a[0].geometry.attributes.position.count ? b : a))[0];
    const FB = found.reduce((a, b) => (b[0].geometry.attributes.position.count > a[0].geometry.attributes.position.count ? b : a))[1];   // the finest level's lids
    const eyeI = iris(big.material, F0.pupils && F0.pupils[0]);
    const U = {
      hfFE: { value: new THREE.Vector4((E0.c[0] - E1.c[0]) / 2, (E0.c[1] + E1.c[1]) / 2, (E0.c[2] + E1.c[2]) / 2, (E0.r + E1.r) / 2) },
      hfFS: { value: new THREE.Vector4(sm0[1], sm0[2], k, F0.cw) },
      hfFW: { value: new THREE.Vector4() },
      hfFO: { value: new THREE.Vector4(0, eyeI.p0, 0, 0) },
      hfFI: { value: new THREE.Vector4(eyeI.r, eyeI.p0, 0, 0) },
      hfEL: { value: new THREE.Vector3() }, hfER: { value: new THREE.Vector3() }, hfEU: { value: new THREE.Vector4(0, 1, 0, 0) },
      hfLC: { value: new THREE.Vector4(...(FB.under || [0, 0, 0]), 0) },
      hfLegacyK: 1
    };
    const shaded = fl.teeth || fl.wrinkles || fl.wet;
    const mats = new Map(), orig = [];
    if (shaded) for (const [m] of rigged) {
      let c = mats.get(m.material);
      if (!c) {
        const src = m.material, ud = src.userData; src.userData = {};
        try { c = src.clone(); } finally { src.userData = ud; }
        c.userData = ud; c.onBeforeCompile = src.onBeforeCompile; c.customProgramCacheKey = src.customProgramCacheKey;
        if ('skinning' in src) c.skinning = src.skinning;
        faceShader(THREE, c, U, fl);
        mats.set(src, c);
      }
      orig.push([m, m.material, m.onBeforeRender]); m.material = c;
      // the eyes' middles for the catchlight, from the bones as they are drawn (the world's matrices are fresh then)
      const ob = m.onBeforeRender;
      m.onBeforeRender = function (r, sc, cam, geo, mt, gr) {
        if (fl.wet) { U.hfEL.value.setFromMatrixPosition(bones[2].matrixWorld); U.hfER.value.setFromMatrixPosition(bones[5].matrixWorld);
          // (1.3) the head's up and the eyeball's size as drawn, for the lid's shade
          const hp = bones[2].parent, e = hp && hp.matrixWorld.elements;
          if (e) { const l = Math.hypot(e[4], e[5], e[6]) || 1; U.hfEU.value.set(e[4] / l, e[5] / l, e[6] / l, U.hfFE.value.w * l); } }
        if (ob) ob.call(this, r, sc, cam, geo, mt, gr);
      };
    }
    yield;
    // the mouth's inside: (1.1) teeth, gums, tongue and throat in their own small mesh and material; without teeth the
    // 1.0 dark ball, drawn with the skin's own material, coloured from the pupil's spot
    let mouth = null, mouthMat = null;
    if (F0.seam && fl.teeth) {
      const g = mouthGeo(THREE, F0, hi, base + 6, age);
      mouthMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, side: THREE.DoubleSide });
      if ('skinning' in mouthMat) mouthMat.skinning = true;
      // the throat and the dark of the mouth matte, the teeth and tongue wet (no glossy black ball at the back)
      mouthMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = mix( 1.0, roughnessFactor, smoothstep( 0.01, 0.12, dot( vColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) );'); };
      mouthMat.customProgramCacheKey = () => 'hfmouth';
      mouth = new THREE.SkinnedMesh(g, mouthMat); mouth.name = 'face_mouth'; mouth.frustumCulled = false; mouth.castShadow = false;
      big.parent.add(mouth); mouth.bind(S, new THREE.Matrix4());
    } else if (F0.seam && F0.pupil) {
      const sg = new THREE.SphereGeometry(1, 14, 8), P = sg.attributes.position, nv = P.count;
      for (let i = 0; i < nv; i++) P.setXYZ(i, P.getX(i) * 0.016 * k, F0.seam[1] - 0.003 * k + P.getY(i) * 0.01 * k, F0.seam[2] - 0.014 * k + P.getZ(i) * 0.01 * k);
      const pc = (eyeI && eyeI.c) || F0.pupil;  // the pupil's darkest middle (the eye's front point can fall on a blue or green iris)
      const uv = new Float32Array(nv * 2); for (let i = 0; i < nv; i++) { uv[i * 2] = pc[0]; uv[i * 2 + 1] = pc[1]; }
      sg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4); for (let i = 0; i < nv; i++) { si[i * 4] = hi; sw[i * 4] = 1; }
      sg.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); sg.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      sg.computeVertexNormals();
      // the skin's material may carry per-point extras (the ultra skin's detail): give the ball zeros for any it lacks
      for (const [nm, at2] of Object.entries(big.geometry.attributes)) if (!sg.attributes[nm]) sg.setAttribute(nm, new THREE.BufferAttribute(new at2.array.constructor(nv * at2.itemSize), at2.itemSize, at2.normalized));
      mouth = new THREE.SkinnedMesh(sg, big.material); mouth.name = 'face_mouth'; mouth.frustumCulled = false; mouth.castShadow = false;
      big.parent.add(mouth); mouth.bind(S, new THREE.Matrix4());
    }
    const E = new THREE.Euler(), Q = new THREE.Quaternion(), Qh = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
    const st = { blink: 0, own: 0, yaw: 0, pitch: 0, jaw: 0, lids: 0, nextBlink: 1 + Math.random() * 3, bt: -1, sacT: 0, sy: 0, sp: 0, ey: 0, ep: 0, jt: 0, jv: 0, jaw0: 0, viseme: null, vw: 1, react: null, reactW: 0 };
    const turn = (j, x, y) => { E.set(x, y, 0, 'YXZ'); bones[j].quaternion.copy(q0[j]).multiply(Q.setFromEuler(E)); };
    // the living layer's state (1.1)
    const LV = {
      t: 0, inUpdate: false, dt: 0, talkSet: null, look: false, react: null, reactT: 0, reactD: 0,
      // saccades: the gaze in the world (yaw, pitch), a move's start, end and time, the hold, the small offset, a glance
      gy: 0, gp: 0, fy: 0, fp: 0, ty: 0, tp: 0, sT: 1, sD: 0, hold: 0.5, oy: 0, op: 0, wait: -1, glT: 4 + Math.random() * 5, gl: 0, gly: 0, glp: 0,
      iy: null, ip: 0, vy: 0, vp: 0, first: true, blT: -1, blE: 0, blink: 0,
      // mouth shapes: weights now, the syllable, talk rhythm of our own (tick), the brows' flash
      vw: new Float32Array(VNAMES.length), vCur: -1, jPrev: 0, rising: false, quiet: 1, act: 0, ownSylT: 0, ownSyl: 0.2, ownA: 0, ownPhr: 0, ownPause: 0,
      flash: 0, flashT: 0, wasQuiet: true,
      lips: new Float32Array(9), brow: new Float32Array(2), wr: new Float32Array(4), pupil: eyeI.p0, light: 1, lightT: 0, open: 0
    };
    const lipBase = new Float32Array(9);
    const setOff = (j, x, y, z, inJaw) => {   // move a lip or brow bone from its rest by (x, y, z) metres in the mesh's axes
      V.set(x, y, z); if (!inJaw) V.applyQuaternion(qH);
      bones[j].position.copy(p0[j]).add(V);
    };
    const reactW = (kind, lids) => {   // how far a reaction is on, from the lids the runtime gives it (or by hand)
      const R = EXPR[kind]; if (!R) return 0;
      return clamp(lids / R.lids, 0, 1);
    };
    // the living layer: from what the hero (or tick) gives, the eyes' jumps, the mouth's shapes, the brows, wrinkles, pupils
    function live(dt, inp) {
      LV.t += dt;
      const mm = 0.001 * k;
      // --- the reaction now: its kind and how far on
      let kind = inp.react !== undefined ? inp.react : LV.react, rw = 0;
      if (kind && EXPR[kind]) rw = inp.reactW !== undefined ? clamp(inp.reactW, 0, 1) : reactW(kind, inp.lids || 0);
      if (kind && rw < 0.01 && LV.t - LV.reactT > 0.6) { if (inp.react === undefined) LV.react = null; kind = null; }
      const R = kind ? EXPR[kind] : null;
      // --- talking: the syllables in the jaw the hero gives (its reaction's share taken off), a mouth shape each
      const talk = inp.talk || 0, rj = R ? R.jaw * rw : 0;
      let jt = Math.max(0, (inp.jaw || 0) - rj), jaw = inp.jaw || 0;
      if (fl.visemes && talk > 0) {
        if (jt > LV.jPrev + 2e-4 && !LV.rising) {
          LV.rising = true;
          // a new syllable: its shape at random (a small one is likelier a closing consonant)
          let r = Math.random(), v = 0; for (; v < VODDS.length - 1; v++) { r -= VODDS[v]; if (r < 0) break; }
          if (jt < 0.012 && Math.random() < 0.5) v = Math.random() < 0.6 ? 5 : 6;
          if (inp.vis && VIS[inp.vis]) v = VNAMES.indexOf(inp.vis);   // (1.1.1) a voice's own shape (the runtime's h.voice)
          LV.vCur = v;
          if (LV.wasQuiet && fl.brows && Math.random() < 0.3) { LV.flashT = 0.35 + Math.random() * 0.4; }   // a phrase's start: the brows up a moment
          LV.wasQuiet = false;
        } else if (jt < LV.jPrev - 2e-4) LV.rising = false;
        else if (inp.vis && VIS[inp.vis] && LV.vCur >= 0) LV.vCur = VNAMES.indexOf(inp.vis);
        LV.quiet = jt < 0.004 ? LV.quiet + dt : 0;
        if (LV.quiet > 0.16) { LV.vCur = -1; LV.wasQuiet = true; }
      } else { LV.vCur = -1; LV.quiet = 1; LV.wasQuiet = true; }
      LV.jPrev = jt;
      const ke = Math.min(1, dt * 16), kv = Math.min(1, dt * 22);
      let jm = 0, ws = 0;
      for (let v = 0; v < VNAMES.length; v++) { LV.vw[v] += ((v === LV.vCur ? 1 : 0) - LV.vw[v]) * kv; jm += LV.vw[v] * VIS[VNAMES[v]][0]; ws += LV.vw[v]; }
      if (fl.visemes && talk > 0) jaw = rj + jt * (jm + (1 - Math.min(1, ws)));
      // --- the lips: the shapes' sum, the reaction's
      const env = clamp(jt / 0.03, 0.35, 1);
      for (let q = 0; q < 7; q++) {
        let v = 0;
        for (let s = 0; s < VNAMES.length; s++) if (LV.vw[s] > 1e-3) v += LV.vw[s] * VIS[VNAMES[s]][q + 1] * (VNAMES[s] === 'm' || VNAMES[s] === 'f' ? 1 : env);
        if (R && (fl.visemes || (q < 3 && o.fellBack && fl.brows))) v += R.lip[q] * rw;   // (1.2) a fallen-back face: the corners alone
        lipBase[q] = v;
      }
      for (let q = 0; q < 7; q++) LV.lips[q] += (lipBase[q] - LV.lips[q]) * ke;
      // --- the brows: the reaction's, a phrase's flash
      LV.flashT -= dt; const fT = LV.flashT > 0 ? 1 : 0; LV.flash += (fT - LV.flash) * Math.min(1, dt * (fT ? 14 : 6));
      const bu = (R ? R.brow[0] * rw : 0) + LV.flash * 1.4, bi = R ? R.brow[1] * rw : 0;
      LV.brow[0] += ((fl.brows ? bu : 0) - LV.brow[0]) * ke; LV.brow[1] += ((fl.brows ? bi : 0) - LV.brow[1]) * ke;
      // --- wrinkles: the reaction's, the brows' lift, a little at rest with age
      const aw = clamp((age - 32) / 40, 0, 0.55);
      for (let q = 0; q < 4; q++) {
        let w = (R ? R.wr[q] * rw : 0);
        if (q === 0) w = Math.max(w, clamp(LV.brow[0] / (2.8 * 1), 0, 1) * 0.85);
        w = Math.max(w, aw * (q === 0 ? 0.55 : q === 1 ? 0.3 : q === 2 ? 0.3 : 0.25));
        LV.wr[q] += (w - LV.wr[q]) * Math.min(1, dt * 10);
      }
      // --- eyes: saccades in the world's frame, held still as the head turns
      let ey = inp.yaw || 0, ep = inp.pitch || 0, blink = inp.blink || 0;
      if (fl.saccades && dt > 0) {
        hb.updateWorldMatrix(true, false); hb.getWorldQuaternion(Qh).multiply(q0[2]);
        V2.set(0, 0, 1).applyQuaternion(Qh); const hy = Math.atan2(V2.x, V2.z), hp = Math.atan2(-V2.y, Math.hypot(V2.x, V2.z));
        const iy = hy + ey, ip = hp + ep;   // where the eyes are asked to look, in the world
        if (LV.first) { LV.first = false; LV.gy = LV.ty = iy; LV.gp = LV.tp = ip; LV.iy = iy; LV.ip = ip; }
        const vy = wrap(iy - LV.iy) / dt, vp = (ip - LV.ip) / dt, acc = Math.hypot(vy - LV.vy, vp - LV.vp) / dt;
        LV.iy = iy; LV.ip = ip; LV.vy = vy; LV.vp = vp;
        // glances: now and then away and back (larger and more often with nothing to look at)
        if (LV.gl > 0) { if ((LV.gl -= dt) <= 0) { LV.gly = LV.glp = 0; LV.glT = (LV.look ? 7 : 3) + Math.random() * (LV.look ? 9 : 6); } }
        else if ((LV.glT -= dt) <= 0) {
          const big = !LV.look, a = (big ? 0.14 + Math.random() * 0.16 : 0.07 + Math.random() * 0.07) * (Math.random() < 0.5 ? -1 : 1);
          LV.gly = a; LV.glp = (Math.random() - 0.55) * (big ? 0.16 : 0.08); LV.gl = big ? 0.6 + Math.random() * 1.2 : 0.35 + Math.random() * 0.5;
        }
        // where to: the asked place (ahead of where it is easing to, for the hero's eased one), the small offset, a glance
        const sp = Math.hypot(vy, vp), pred = inp.eased && sp > 0.05 && acc > 1.5 ? 1 / 15 : 0;
        const Ty = iy + vy * pred + LV.oy + LV.gly, Tp = ip + vp * pred + LV.op + LV.glp;
        if (LV.sT < LV.sD) {
          LV.sT += dt; const u = Math.min(1, LV.sT / LV.sD), e = u * u * u * (10 - 15 * u + 6 * u * u);
          LV.gy = LV.fy + wrap(LV.ty - LV.fy) * e; LV.gp = LV.fp + (LV.tp - LV.fp) * e;
          if (u >= 1) LV.hold = 0.2 + 1.3 * Math.pow(Math.random(), 1.7) * (talk > 0 ? 0.7 : 1);
        } else {
          // smooth pursuit of a steadily moving target; otherwise still
          if (sp > 0.03 && sp < 0.7 && acc < 2) { LV.gy += vy * dt; LV.gp += vp * dt; }
          const err = Math.hypot(wrap(Ty - LV.gy), Tp - LV.gp);
          LV.hold -= dt;
          let go = false;
          if (err > 0.045) { if (LV.wait < 0) LV.wait = inp.eased ? 0.03 + Math.random() * 0.04 : 0.12 + Math.random() * 0.08; else if ((LV.wait -= dt) <= 0) go = true; }
          else if (LV.hold <= 0) {
            // a tiny jump about the place: a new offset, 0.3-1.4 degrees off it (1-3 degree jumps)
            const a = Math.random() * Math.PI * 2, r = (0.3 + Math.random() * 1.1) * Math.PI / 180;
            LV.oy = Math.cos(a) * r; LV.op = Math.sin(a) * r * 0.7; go = true;
          }
          if (go) {
            LV.wait = -1;
            const ty = iy + vy * pred + LV.oy + LV.gly, tp = ip + vp * pred + LV.op + LV.glp, amp = Math.hypot(wrap(ty - LV.gy), tp - LV.gp);
            LV.fy = LV.gy; LV.fp = LV.gp; LV.ty = ty; LV.tp = tp; LV.sT = 0;
            LV.sD = clamp(0.022 + 2.2 * amp * 180 / Math.PI / 1000, 0.03, amp > 0.35 ? 0.09 : 0.06);
            if (amp > 0.2 && LV.blT < 0 && LV.t - LV.blE > 1.5 && Math.random() < 0.45) LV.blT = 0;   // a blink with a big jump
          }
        }
        // the eyes in the head, as far as they turn
        let oy = wrap(LV.gy - hy), op = LV.gp - hp;
        const cy = clamp(oy, -0.52, 0.52), cp = clamp(op, -0.35, 0.38);
        if (cy !== oy || cp !== op) { LV.gy = hy + cy; LV.gp = hp + cp; }
        ey = cy; ep = cp;
      }
      // own blinks (with the jumps), laid over the hero's
      if (LV.blT >= 0) { const t = (LV.blT += dt); LV.blink = t < 0.05 ? t / 0.05 : t < 0.075 ? 1 : Math.max(0, 1 - (t - 0.075) / 0.08); if (t > 0.155) { LV.blT = -1; LV.blink = 0; LV.blE = LV.t; } }
      blink = Math.max(blink, LV.blink);
      // --- pupils and the eyes' shine: the light every two seconds (or the option), eased (opening slower than closing)
      if (fl.wet) {
        if ((LV.lightT -= dt) <= 0) { LV.lightT = 2; LV.light = typeof fl.light === 'number' ? 0.15 + 3 * clamp(fl.light, 0, 1) : lightAt(THREE, h.object, LV.t); }
        const p = typeof fl.light === 'number' ? 0.62 - 0.36 * clamp(fl.light, 0, 1) : clamp(0.45 - 0.13 * Math.log(Math.max(0.01, LV.light)), 0.22, 0.64);
        LV.pupil += (p - LV.pupil) * Math.min(1, dt * (p > LV.pupil ? 1.1 : 3.5));
      }
      LV.open = jaw;
      st.blink = blink; st.yaw = ey; st.pitch = ep; st.jaw = Math.max(0, jaw); st.lids = inp.lids || 0;
      st.ready = true;
    }
    // the uniforms from the state
    function shade() {
      const W = U.hfFW.value, O = U.hfFO.value;
      if (fl.wrinkles) W.set(LV.wr[0], LV.wr[1], LV.wr[2], LV.wr[3]); else W.set(0, 0, 0, 0);
      // the lips' gap (m), about: the jaw's turn at the seam, the lips' own moves; the strip let go in proportion
      const gap = Math.min(st.jaw, fl.teeth || fl.visemes ? fl.jawMax : 9) * 0.124 * k * 0.92 + (LV.lips[3] - LV.lips[5]) * 0.001 * k;
      // the light into the mouth: little through closed lips, more as they part
      // (1.2) a smile draws the lips back off the teeth: they take the light then too (they were grey in a smile)
      if (mouthMat) { const l = 0.1 + 0.72 * Math.max(sm(0.0005 * k, 0.008 * k, gap), 0.55 * clamp(LV.lips[0] / 4, 0, 1)); mouthMat.color.setRGB(l, l, l); }
      O.x = fl.teeth ? sm(0.0002 * k, 0.002 * k, gap) : 0;   // how far the lips' line is open (for its stretched triangles)
      O.y = fl.wet ? clamp(LV.pupil, 0.15, 0.7) : U.hfFI.value.y;
      O.z = fl.wet ? 1 : 0;
      O.w = fl.wet ? clamp(LV.light * 1.2, 0.8, 3) * U.hfLegacyK * (1 - st.blink) : 0;
    }
    const face = {
      version: VERSION, bones, skeleton: S, mouth, uniforms: U, state: st, flags: fl,
      found: { jaw: !!F0.seam, levels: found.map((x) => x[0].name), seam: F0.seam, eyes: F0.eyes, mouth: !!(mouth && mouthMat), corner: F0.cw, iris: eyeI, pupils: F0.pupils, cornerGap: F0.cgap, fellBack: o.fellBack || null },
      set(p) {
        p = p || {};
        if (LV.inUpdate || p.dt !== undefined) {
          // driven by the hero: the living layer over what it gives
          const dt = p.dt !== undefined ? +p.dt || 0 : LV.dt;
          const talk = p.talk !== undefined ? +p.talk || 0 : LV.talkSet !== null ? LV.talkSet : /talk|chat/.test(h.clip || '') ? 0.8 : 0;
          if (p.looking !== undefined) LV.look = !!p.looking;
          live(Math.min(0.1, Math.max(0, dt)), { blink: p.blink, yaw: p.yaw, pitch: p.pitch, jaw: p.jaw, lids: p.lids, talk, react: p.react, reactW: p.reactW, vis: p.vis, eased: true });
        } else {
          Object.assign(st, p);
          if (p.react !== undefined) { LV.react = p.react; LV.reactT = LV.t; }
          if (p.viseme !== undefined || p.react !== undefined || p.reactW !== undefined) handShape(p);
        }
        face.touched = true; face.apply(); return face;
      },
      apply() {
        // the upper lid down over the eye as it closes (and a little as the eye looks down), the lower lid up a little
        const shut = Math.min(1, st.blink + st.lids * 0.6), down = Math.max(0, st.pitch) * 0.4, up = Math.max(0, -st.pitch) * 0.35;
        const ug = down * (1 - 0.6 * shut) - up * (1 - shut), uL = shut * FB.close[0] + ug, uR = shut * FB.close[1] + ug, l = -(shut * 0.16 + up * 0.15) + down * 0.2;
        turn(0, uL, 0); turn(3, uR, 0); U.hfLC.value.w = FB.under ? clamp(Math.max(uL / FB.close[0], uR / FB.close[1]), 0, 1) : 0; turn(1, l, 0); turn(4, l, 0);
        turn(2, st.pitch, st.yaw); turn(5, st.pitch, st.yaw); turn(6, Math.min(st.jaw, fl.teeth || fl.visemes ? fl.jawMax : 9), 0);
        // (1.1) the lips (the corners go a third of the jaw's way: they hang between the lips) and brows
        const mm = 0.001 * k, Lp = LV.lips, ja = Math.min(st.jaw, fl.teeth || fl.visemes ? fl.jawMax : 9);   // (1.1) the jaw opens so far (jawMax)
        const cvy = at[9][1] - at[6][1], cvz = at[9][2] - at[6][2], ca = Math.cos(ja), sa = Math.sin(ja);
        const jy = 0.33 * (cvy * ca - cvz * sa - cvy), jz = 0.33 * (cvy * sa + cvz * ca - cvz);
        setOff(9, Lp[0] * mm, Lp[1] * mm + jy, Lp[2] * mm + jz); setOff(10, -Lp[0] * mm, Lp[1] * mm + jy, Lp[2] * mm + jz);
        setOff(7, 0, Lp[3] * mm, Lp[4] * mm); setOff(8, 0, Lp[5] * mm, Lp[6] * mm, true);
        setOff(11, -LV.brow[1] * mm, LV.brow[0] * mm, 0.25 * LV.brow[0] * mm); setOff(12, LV.brow[1] * mm, LV.brow[0] * mm, 0.25 * LV.brow[0] * mm);
        shade();
        return face;
      },
      tick(dt, p) {
        p = p || {}; dt = Math.min(0.1, Math.max(0, dt || 0)); face.touched = true;
        // (1.4.1) p.real: the seconds since the last tick by the clock, when they may be more than dt (a game slows its own
        // time on a slow machine or in a window left behind, and a blink of a quarter second stayed shut for three)
        const bdt = Math.max(dt, +p.real || 0);
        // blinks: every two to six seconds (more often while talking), a fast close and a slower open. Kept apart from
        // st.blink, which live() writes with its own blinks in it: fed back in, a blink with an eye jump stayed shut (up to 5 s)
        if (p.blink !== undefined) st.own = p.blink;
        else {
          st.nextBlink -= dt;
          if (st.bt < 0 && st.nextBlink <= 0) { st.bt = 0; st.nextBlink = (p.talk ? 1.6 : 2.2) + Math.random() * (p.talk ? 3 : 4.5); if (Math.random() < 0.12) st.nextBlink = 0.35; }
          if (st.bt >= 0) { st.bt += bdt; const t = st.bt; st.own = t < 0.07 ? t / 0.07 : t < 0.11 ? 1 : Math.max(0, 1 - (t - 0.11) / 0.12); if (t > 0.23) { st.bt = -1; st.own = 0; } }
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
        if (fl.saccades) { st.ey = ty; st.ep = tp; } else { const e = Math.min(1, dt * 22); st.yaw += (ty - st.yaw) * e; st.pitch += (tp - st.pitch) * e; }
        // the jaw: talking, a syllable every fifth of a second or so (4-5 a second, in phrases with pauses), open on the vowels
        const talk = p.talk === true ? 1 : +p.talk || 0;
        let jv;
        if (talk > 0) {
          if (LV.ownPause > 0) { LV.ownPause -= dt; jv = 0; }
          else {
            if (LV.ownPhr <= 0) LV.ownPhr = 0.8 + Math.random() * 1.8;
            LV.ownSylT += dt;
            if (LV.ownSylT >= LV.ownSyl) { LV.ownSylT = 0; LV.ownSyl = 1 / (4 + Math.random() * 1.2); LV.ownA = (Math.random() < 0.18 ? 0.25 : 1) * (0.035 + 0.045 * Math.random()); }
            jv = LV.ownA * Math.sin(Math.PI * LV.ownSylT / LV.ownSyl) * talk;
            if ((LV.ownPhr -= dt) <= 0) { LV.ownPause = 0.25 + Math.random() * 0.6; LV.ownSylT = 0; }
          }
        } else jv = p.jaw || 0;
        if (p.react !== undefined && p.react !== LV.react) { LV.react = p.react; LV.reactT = LV.t; LV.rT = 0; }
        // a reaction by tick: on over a fifth of a second, held while given
        LV.rT = (LV.rT || 0) + dt; const rw = LV.react ? Math.min(1, LV.rT / 0.2) : 0;
        if (LV.react && EXPR[LV.react]) jv += EXPR[LV.react].jaw * rw;
        st.jaw += (jv - st.jaw) * Math.min(1, dt * 18);
        LV.look = !!(p.look && p.look.isVector3);
        live(dt, { blink: st.own, yaw: fl.saccades ? st.ey : st.yaw, pitch: fl.saccades ? st.ep : st.pitch, jaw: st.jaw, lids: st.lids, talk, react: LV.react || null, reactW: rw, eased: false });
        return face.apply();
      },
      /* (1.1) turn the new things on or off later ({ teeth, visemes, wrinkles, wet, saccades, brows, light }); the
         shader's ones need the face rigged with them on (a clone of the material) to come back */
      options(p) {
        p = p || {};
        const was = [fl.teeth, fl.wrinkles, fl.wet].join();
        Object.assign(fl, p);
        if (mouth && mouthMat) mouth.visible = !!fl.teeth;
        if ([fl.teeth, fl.wrinkles, fl.wet].join() !== was) mats.forEach((c) => { c.needsUpdate = true; });
        if (p.light !== undefined) LV.lightT = 0;
        return face.apply();
      },
      dispose() {
        bones.forEach((b) => b.removeFromParent && b.removeFromParent());
        if (mouth) { mouth.removeFromParent && mouth.removeFromParent(); mouth.geometry.dispose(); if (mouthMat) mouthMat.dispose(); }
        own.forEach((g) => g.dispose());
        orig.forEach(([m, mt, ob]) => { m.material = mt; m.onBeforeRender = ob; }); mats.forEach((c) => c.dispose());
        unwrap.forEach((f) => f());
      }
    };
    // by hand: a mouth shape and a reaction held as given
    function handShape(p) {
      if (p.viseme !== undefined) { LV.vCur = VNAMES.indexOf(p.viseme); for (let v = 0; v < VNAMES.length; v++) LV.vw[v] = v === LV.vCur ? (p.vw === undefined ? 1 : p.vw) : 0; }
      const R = EXPR[LV.react], rw = p.reactW !== undefined ? p.reactW : R ? 1 : 0;
      for (let q = 0; q < 7; q++) { let v = 0; for (let s = 0; s < VNAMES.length; s++) v += LV.vw[s] * VIS[VNAMES[s]][q + 1]; if (R && fl.visemes) v += R.lip[q] * rw; LV.lips[q] = v; }
      LV.brow[0] = R && fl.brows ? R.brow[0] * rw : 0; LV.brow[1] = R && fl.brows ? R.brow[1] * rw : 0;
      for (let q = 0; q < 4; q++) LV.wr[q] = R ? R.wr[q] * rw : 0;
    }
    // the hero's update, talk, react and look, wrapped: set() inside update() is the hero driving (its dt), and what
    // the game asked of the hero tells the face whether it talks, its reaction and whether it looks at something
    const unwrap = [];
    // a runtime from 1.14 hands all of it to set() itself ({ hooks: true }): nothing to wrap then
    const wrapM = (name, fn) => {
      const f0 = h[name]; if (o.hooks || typeof f0 !== 'function') return;
      h[name] = function () { return fn.call(this, f0, arguments); };
      unwrap.push(() => { h[name] = f0; });
    };
    wrapM('update', function (f0, a) { LV.inUpdate = true; LV.dt = +a[0] || 0; try { return f0.apply(this, a); } finally { LV.inUpdate = false; } });
    wrapM('talk', function (f0, a) { const on = a[0]; LV.talkSet = on === undefined || on === true ? 1 : on === null ? null : on === false ? 0 : clamp(+on || 0, 0, 1); return f0.apply(this, a); });
    wrapM('react', function (f0, a) { if (a[0] && EXPR[a[0]]) { LV.react = a[0]; LV.reactT = LV.t; } else if (!a[0]) LV.reactT = LV.t; return f0.apply(this, a); });
    wrapM('look', function (f0, a) { LV.look = !!a[0]; return f0.apply(this, a); });
    h.face = face;
    return face.apply();
  }

  const find = (...a) => { const g = findG(...a); for (;;) { const r = g.next(); if (r.done) return r.value; } };
  root.HumanForgeFace = { rig, rigG, find, version: VERSION, defaults: {} };
})(typeof window !== 'undefined' ? window : globalThis);
