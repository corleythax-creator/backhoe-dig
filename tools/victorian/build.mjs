#!/usr/bin/env node
// The Victorian house by the brewery (js/victorian.js): everything the game loads for it, made from the design here
// (kitbash.js the kit, house.js the building, rooms.js what stands in it, yard.js the yard) and from its scans.
//   cd tools/victorian && npm install && node build.mjs --from DIR [--spp 256] [--no-light] [--only-light]
// DIR: the folder of Poly Haven scans and pictures the design came with (its house/a; CC0). It writes
//   models/victorian/house.glb    the building: one mesh a material a part (out: outside; f0 f1 f2: a floor's insides;
//                                 cast: what throws its shadow; leaf_*: the door leaves), meshopt-packed
//   models/victorian/things.glb   the scanned furniture, one mesh a material
//   js/victorianplan.js          where everything stands: solids, doors, lamps, fires, scans, materials
//   models/victorian/light_*.bin.gz   the light indoors (sun.js, bake.c), a grid of points as bytes
//   textures/victorian/*          the pictures (tools/ktx.mjs packs the .jpg ones)
// Everything is in the house's own space: metres, y 0 the yard's ground, +z the front. A quarter turn puts it in the
// game (sun.js PLACE); nothing is ever mirrored. The same plans give the same files (but the light's fine grain).
import fs from 'fs'; import path from 'path'; import os from 'os'; import zlib from 'zlib'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
import * as THREE from 'three'; import sharp from 'sharp';
import { NodeIO, Document, Logger } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, meshopt, prune } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { batches, solids, placed } from './kitbash.js'; import { buildHouse, doorLeaf, doors, lamps, flames, uses, roomBoxes, F1, F2, F3, TX, TZ, TR } from './house.js';
import { furnish } from './rooms.js'; import { yard, YARD } from './yard.js'; import { GRID, BOOST, SUNS, PLACE } from './sun.js';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; }, has = k => process.argv.includes(k);
const FROM = arg('--from'), OUT = path.join(root, 'models/victorian'), TEX = path.join(root, 'textures/victorian'), TMP = path.join(os.tmpdir(), 'victorian-bake');
if (!FROM) { console.log('node build.mjs --from DIR (see the top of this file)'); process.exit(1); }
for (const d of [OUT, TEX, TMP]) fs.mkdirSync(d, { recursive: true });
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
MeshoptSimplifier.useExperimentalFeatures = true;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const srgb = x => x <= .0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - .055, r3 = x => Math.round(x * 1000) / 1000;
// ---------- materials ----------
// d, n, r: its colour, relief and roughness pictures; s: metres a picture covers; k: relief's strength; c: tint (linear)
const M = (d, s, o = {}) => ({ d, n: d, r: d, s, k: 1, rough: 1, ...o }), wp = d => ({ d, n: 'damask', r: d, s: .56, k: .35, rough: 1 }), st = d => ({ d, n: 'plaster', s: .62, k: .3, rough: .88 });
const rug = d => ({ d, n: 'rug', nr: 1 / .14, s: 1, k: 1.4, rough: 1 });
const MATS = {
  clap: M('clap', 1.35, { vary: .05 }), scale: M('scale', 1.5, { vary: .06 }), slate: M('slate', 6.4, { c: [.46, .52, .62], k: 2, two: 1 }), brick: M('brick', 1.15, { vary: .25 }), stone: M('stone', 2.2), path: M('path', 1.5, { c: [.72, .74, .8], vary: .3 }),
  parquet: M('parquet', 1.7, { c: [.95, .8, .68] }), oak: M('floor', 1.9, { c: [1, .88, .76], rough: .8 }), deck: M('deck', 1.1), rafter: M('rafter', 2, { two: 1 }), wood: M('wood', .9, { sy: 1.4, rough: .8 }), plaster: M('plaster', 2.5),
  beadb: { d: 'clap', n: 'plaster', s: 1, k: .2, rough: .6 }, checker: M('checker', 1.6), hexa: M('hexa', 1), velvet: M('velvet', .8, { two: 1 }), linen: M('linen', .5, { two: 1 }), rugR: rug('rugR'), rugB: rug('rugB'), rugG: rug('rugG'),
  wLibrary: wp('wLibrary'), wParlor: wp('wParlor'), wDining: wp('wDining'), wMaster: wp('wMaster'), wHall: wp('wHall'), wBath: wp('wBath'), wGuest: st('wGuest'), wNursery: st('wNursery'), wKitchen: st('wKitchen'),
  // paint, polish, brass, iron, leather, earth, looking-glass and lit bulbs: one material, how each shines per corner
  plain: { n: 'plaster', s: 1.3, k: .3, rough: 1, two: 1 },
  foliage: { cut: 'foliage', s: 1, two: 1, rough: .75 }, petal: { cut: 'petal', s: 1, two: 1, rough: .8 }, mirror: { s: 1 }, glass: { s: 1, two: 1 }, glow: { s: 1 }, stained: { s: 1, two: 1 },
};
const PLAIN = { paint: [.5, 0, 0], gloss: [.14, 0, 0], brass: [.3, 1, 0], iron: [.52, .6, 0], leather: [.5, 0, 0], soil: [1, 0, 0, '#2a1d13'], bulb: [.6, 0, 1] };
// ---------- the scans ----------
const SCAN = {}, FLIP = /leaves/, SHADE = /^(basecolor_classic_chandelier_1|Chandelier_02|vintage_oil_lamp|lantern_chandelier_01)$/;
const TRIS = { default: 4200, chess_set: 7000, book_encyclopedia_set_01: 4500, potted_plant_01: 2600, treasure_chest: 6000, GothicBed_01: 7000, Rockingchair_01: 5000, vintage_cabinet_01: 7000, marble_bust_01: 6000, food_apple_01: 700, croissant: 900, wicker_basket_01: 4000, side_table_tall_01: 2500, ceramic_vase_01: 1600, antique_ceramic_vase_01: 2200, brass_pan_01: 1200, wooden_bowl_01: 1200, mantel_clock_01: 2600, vintage_oil_lamp: 2400, fancy_picture_frame_02: 3600 };
const SMALL = /croissant|apple|bowl|pan_|pot_01|chess|tea|vase|candle|horse|encyc|suitcase|side_table|wicker|oil_lamp|mantel/;
async function scan(name) {
  if (SCAN[name]) return SCAN[name]; const S = SCAN[name] = [], doc = await io.read(path.join(FROM, name + '.glb')), all = {};
  for (const node of doc.getRoot().listNodes()) { const mesh = node.getMesh(); if (!mesh) continue; const W = new THREE.Matrix4().fromArray(node.getWorldMatrix()), N = new THREE.Matrix3().getNormalMatrix(W), v = new THREE.Vector3(), e = [];
    for (const p of mesh.listPrimitives()) { const mt = p.getMaterial(), id = mt.getName(), P = p.getAttribute('POSITION'), Q = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), o = all[id] ||= { id, mt, p: [], n: [], u: [], i: [] }, k = o.p.length / 3;
      for (let i = 0; i < P.getCount(); i++) { v.fromArray(P.getElement(i, e)).applyMatrix4(W); o.p.push(v.x, v.y, v.z); v.fromArray(Q.getElement(i, e)).applyMatrix3(N).normalize(); o.n.push(v.x, v.y, v.z); if (U) { U.getElement(i, e); o.u.push(e[0], 1 - e[1]); } else o.u.push(0, 0); }
      for (const j of p.getIndices().getArray()) o.i.push(k + j); } }
  const tot = Object.values(all).reduce((s, o) => s + o.i.length / 3, 0), want = TRIS[name] || TRIS.default;
  for (const o of Object.values(all)) { const tex = o.mt.getBaseColorTexture(), glass = /glass/i.test(o.id);
    if (!glass && !FLIP.test(o.id) && o.i.length > 900) { const r = Math.min(1, want / tot), pos = new Float32Array(o.p), a = new Float32Array(o.p.length / 3 * 5); for (let i = 0; i < o.p.length / 3; i++) { a.set(o.n.slice(i * 3, i * 3 + 3), i * 5); a[i * 5 + 3] = o.u[i * 2]; a[i * 5 + 4] = o.u[i * 2 + 1]; }
      const [ix] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(o.i), pos, 3, a, 5, [.3, .3, .3, .6, .6], null, Math.floor(o.i.length * r / 3) * 3, .02); o.i = [...ix]; }
    // plain parts (bulbs, flames) and glass are laid into the building's own meshes; the rest are drawn from the scan
    if (glass) o.into = 'glass'; else if (!tex) o.into = 'plain'; S.push(o); }
  return S; }
const compact = o => { const map = new Map(), p = [], n = [], u = [], i = o.i.map(j => { let k = map.get(j); if (k === undefined) { k = map.size; map.set(j, k); p.push(o.p[j * 3], o.p[j * 3 + 1], o.p[j * 3 + 2]); n.push(o.n[j * 3], o.n[j * 3 + 1], o.n[j * 3 + 2]); u.push(o.u[j * 2], o.u[j * 2 + 1]); } return k; }); return { ...o, p, n, u, i }; };
// ---------- draw it all ----------
buildHouse(); furnish(); const indoorN = placed.length; yard();
const leaves = {}; for (const d of doors) { d.key = d.name === 'back door' ? 'back' : d.front ? 'front' : 'in' + Math.round(d.w * 100); leaves[d.key] ||= { b: doorLeaf(d.w - .01, d.h - .015, d.front), d }; }
const scans = {}, bake = []; for (const n of [...new Set(placed.map(p => p.name))].sort()) scans[n] = await scan(n);
const push = (k, o, mat, c) => { const b = batches[k] ||= { p: [], n: [], u: [], c: [], i: [] }, v = new THREE.Vector3(), N = new THREE.Matrix3().getNormalMatrix(mat), at = b.p.length / 3; for (let i = 0; i < o.p.length; i += 3) { v.fromArray(o.p, i).applyMatrix4(mat); b.p.push(v.x, v.y, v.z); v.fromArray(o.n, i).applyMatrix3(N).normalize(); b.n.push(v.x, v.y, v.z); b.u.push(0, 0); b.c.push(...c); } for (const j of o.i) b.i.push(at + j); };
placed.forEach((q, i) => { q.out = i >= indoorN; q.f = q.out ? 'out' : q.m[13] < 4.3 ? 'f0' : q.m[13] < 7.6 ? 'f1' : 'f2'; const T = new THREE.Matrix4().fromArray(q.m);
  for (const o of scans[q.name]) if (o.into) { const c = compact(o); if (/flame/.test(o.id)) { // a small teardrop where the flame's picture was
        const parts = {}; let k = 0; const cen = []; const g = new THREE.Box3().setFromArray(c.p), sz = g.getSize(new THREE.Vector3()); if (sz.x > .1) { const seen = []; for (let j = 0; j < c.p.length; j += 3) { const s = seen.find(s => Math.hypot(s[0] / s[3] - c.p[j], s[2] / s[3] - c.p[j + 2]) < .05); if (s) { s[0] += c.p[j]; s[1] += c.p[j + 1]; s[2] += c.p[j + 2]; s[3]++; } else seen.push([c.p[j], c.p[j + 1], c.p[j + 2], 1]); } for (const s of seen) cen.push([s[0] / s[3], s[1] / s[3], s[2] / s[3]]); } else cen.push(g.getCenter(new THREE.Vector3()).toArray());
        for (const p of cen) { const s = new THREE.SphereGeometry(1, 8, 6).scale(.007, .02, .007).translate(...p); push('bulb', { p: [...s.attributes.position.array], n: [...s.attributes.normal.array], i: [...s.index.array] }, T, [1, .72, .36]); } }
      else push(o.into === 'glass' ? 'glass' : 'bulb', c, T, o.into === 'glass' ? [1, 1, 1] : [1, .78, .5]); } });
// ---------- indoors or out ----------
// the house's skin as small cells: what the open air can't reach is indoors
const VX = { min: [-9.5, -.5, -10], s: .1, n: [195, 175, 210] }, vox = new Uint8Array(VX.n[0] * VX.n[1] * VX.n[2]), vi = (x, y, z) => { const a = Math.floor((x - VX.min[0]) / VX.s), b = Math.floor((y - VX.min[1]) / VX.s), c = Math.floor((z - VX.min[2]) / VX.s); return a < 0 || b < 0 || c < 0 || a >= VX.n[0] || b >= VX.n[1] || c >= VX.n[2] ? -1 : a + VX.n[0] * (b + VX.n[1] * c); };
const fill = b => { const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); for (let i = 0; i < b.i.length; i += 3) { A.fromArray(b.p, b.i[i] * 3); B.fromArray(b.p, b.i[i + 1] * 3).sub(A); C.fromArray(b.p, b.i[i + 2] * 3).sub(A); const n = Math.ceil(Math.max(B.length(), C.length(), B.distanceTo(C)) / .045) || 1; for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const k = vi(A.x + (B.x * u + C.x * v) / n, A.y + (B.y * u + C.y * v) / n, A.z + (B.z * u + C.z * v) / n); if (k >= 0) vox[k] = 1; } } };
for (const k of ['clap', 'scale', 'slate', 'brick', 'stone', 'plaster', 'glass', 'stained', 'rafter', 'parquet', 'oak', 'checker', 'hexa', 'paint', 'wood', 'deck', ...Object.keys(MATS).filter(k => /^w[A-Z]/.test(k))]) if (batches[k]) fill(batches[k]);
const turnTo = (b, d, a) => { const T = new THREE.Matrix4().makeRotationY(d.yaw + d.dir * a * 1.72).setPosition(d.x, d.y, d.z), N = new THREE.Matrix3().getNormalMatrix(T), v = new THREE.Vector3(), o = { p: [], n: [], i: b.i, c: b.c }; for (let i = 0; i < b.p.length; i += 3) { o.p.push(...v.fromArray(b.p, i).applyMatrix4(T)); o.n.push(...v.fromArray(b.n, i).applyMatrix3(N)); } return o; };
for (const d of doors) if (d.key === 'front' || d.key === 'back') for (const b of Object.values(leaves[d.key].b)) fill(turnTo(b, d, 0));
// (the air gets through no gap narrower than two cells or so: it is let in with the walls a cell thicker, then grown back)
{ const [X, Y, Z] = VX.n, n = X * Y * Z, st = [1, -1, X, -X, X * Y, -X * Y], GAP = 2; let fat = Uint8Array.from(vox); for (let a = 0; a < 6.3; a += .02) for (let y = F3; y < 10.5; y += .08) fat[vi(TX + TR * Math.cos(a), y, TZ + TR * Math.sin(a))] = 1; // (the turret opens into the attic: shut there while the air goes round)
  for (let t = 0; t < GAP; t++) { const o = Uint8Array.from(fat); for (let i = 0; i < n; i++) if (fat[i]) for (const d of st) if (i + d >= 0 && i + d < n) o[i + d] = 1; fat = o; }
  const air = new Uint8Array(n), q = [0], from = new Int32Array(n); fat[0] = 0; air[0] = 1; for (let h = 0; h < q.length; h++) { const k = q[h], x = k % X; for (const d of st) { const m = k + d; if (m < 0 || m >= n || air[m] || fat[m] || (d === 1 && x === X - 1) || (d === -1 && !x)) continue; air[m] = 1; from[m] = k; q.push(m); } }
  let k = vi(...[-3, 9, -2]); if (air[k]) { const way = []; while (k && way.length < 3000) { way.push([k % X, Math.floor(k / X) % Y, Math.floor(k / X / Y)].map((v, e) => +(VX.min[e] + v * VX.s).toFixed(1)).join(',')); k = from[k]; } console.log('THE AIR GETS IN:', way.slice(0, 160).filter((w, i) => i % 3 === 0).join(' ')); }
  for (let t = 0; t < GAP + 1; t++) { const add = []; for (let i = 0; i < n; i++) if (air[i]) for (const d of st) { const m = i + d; if (m >= 0 && m < n && !air[m] && !vox[m]) add.push(m); } for (const m of add) air[m] = 1; }
  for (let i = 0; i < n; i++) if (air[i] && !vox[i]) vox[i] = 2;
  // (what neither the air nor the rooms reach, the hollows of walls, chimneys and the bay's roof, is neither: 3)
  const room = new Uint8Array(n), w = [[-4, 2.4, 3], [4, 2.4, 3], [0, 2.4, 1], [-4, 6, 3], [4, 6, 3], [0, 6, 4], [0, 9, 3], [TX, 9, TZ]].map(p => vi(...p)); for (const k of w) room[k] = 1; while (w.length) { const k = w.pop(); for (const d of st) { const m = k + d; if (m >= 0 && m < n && !room[m] && !vox[m]) { room[m] = 1; w.push(m); } } }
  for (let i = 0; i < n; i++) if (!vox[i] && !room[i]) vox[i] = 3; }
// (a face looks out on the first open cell in front of it: what most of a cone of short steps along its normal reach first)
const inside = (p, n) => { const k0 = vi(...p); if (k0 >= 0 && (vox[k0] === 0 || vox[k0] === 2)) return vox[k0] === 0 ? 1 : 0; const l = Math.hypot(...n) || 1, m = n.map(v => v / l), up = Math.abs(m[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u = [m[1] * up[2] - m[2] * up[1], m[2] * up[0] - m[0] * up[2], m[0] * up[1] - m[1] * up[0]], ul = Math.hypot(...u); u.forEach((v, i) => u[i] = v / ul); const w = [m[1] * u[2] - m[2] * u[1], m[2] * u[0] - m[0] * u[2], m[0] * u[1] - m[1] * u[0]];
  for (const d of [.05, .09, .13, .18, .24, .32, .42]) { let a = 0, o = 0; for (let i = 0; i < 9; i++) { const c = i ? .8 : 0, x = c * Math.cos(i * .785), y = c * Math.sin(i * .785), k = vi(...p.map((v, e) => v + d * (m[e] + u[e] * x + w[e] * y))); if (k < 0 || vox[k] === 2) a++; else if (vox[k] === 0) o++; } if (a || o) return o > a ? 1 : 0; } return 0; };
{ const [X, Y, Z] = VX.n; for (const [nm, y] of [['f0', 2.3], ['f1', 5.9], ['f2', 9]]) { const j = Math.floor((y - VX.min[1]) / VX.s), im = Buffer.alloc(X * Z); for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) im[z * X + x] = [255, 0, 120, 60][vox[x + X * (j + Y * z)]]; await sharp(im, { raw: { width: X, height: Z, channels: 1 } }).resize(X * 3, null, { kernel: 'nearest' }).png().toFile(path.join(TMP, `inside_${nm}.png`)); } }
// the looking-glasses: the middle, the way it faces, and the room it stands in (js/victorian.js shows its own picture of it)
const mirrors = []; { const b = batches.mirror; for (let q = 0; q < b.p.length / 3; q += 4) { const at = [0, 1, 2].map(e => (b.p[q * 3 + e] + b.p[q * 3 + 3 + e] + b.p[q * 3 + 6 + e] + b.p[q * 3 + 9 + e]) / 4), n = b.n.slice(q * 3, q * 3 + 3), eye = at.map((v, e) => v + n[e] * .6), room = roomBoxes.find(r => eye[0] > r[0] && eye[0] < r[3] && eye[1] > r[1] && eye[1] < r[4] && eye[2] > r[2] && eye[2] < r[5]); for (let i = q; i < q + 4; i++) { b.u[i * 2] = mirrors.length; b.u[i * 2 + 1] = 0; } mirrors.push({ at: at.map(r3), n: n.map(r3), room: room?.map(r3) || null }); } }
// ---------- the meshes ----------
const parts = {}; // part -> material -> arrays with a: [indoors, roughness, metal, glow]
const lay = (part, k, b, tri, flagOf, uvs) => { const pl = PLAIN[k], mk = pl ? 'plain' : k, m = MATS[mk]; if (!m) throw new Error('no material ' + k); const sx = 1 / m.s, sy = 1 / (m.sy || m.s), o = (parts[part] ||= {})[mk] ||= { p: [], n: [], u: [], c: [], a: [], i: [], map: new Map() }, tint = pl?.[3] ? new THREE.Color(pl[3]) : null;
  for (const j of tri) { const f = flagOf(j), id = k + j + '/' + f; let q = o.map.get(id); if (q === undefined) { q = o.p.length / 3; o.map.set(id, q); for (let e = 0; e < 3; e++) { o.p.push(b.p[j * 3 + e]); o.n.push(b.n[j * 3 + e]); o.c.push(Math.round(255 * srgb(Math.min(1, Math.max(0, tint ? [tint.r, tint.g, tint.b][e] : b.c[j * 3 + e]))))); } const w = b.u || uvs; o.u.push(w[j * 2] * (k === 'stained' ? 1 : sx), w[j * 2 + 1] * (k === 'stained' ? 1 : sy)); o.a.push(f * 255, ...(pl ? pl.slice(0, 3).map(x => Math.round(x * 255)) : [255, 0, 0])); } o.i.push(q); } };
const casts = { p: [], i: [] }, CAST = /^(clap|scale|slate|brick|stone|plaster|parquet|oak|checker|hexa|deck|path|velvet|paint|wood|w[A-Z].*)$/;
const cen = [0, 0, 0], q3 = [0, 0, 0]; let over = 0;
for (const k in batches) { const b = batches[k]; for (const x of b.c) if (x > 1.001) over++; const leafy = k === 'foliage' || k === 'petal';
  for (let i = 0; i < b.i.length; i += 3) { const t = [b.i[i], b.i[i + 1], b.i[i + 2]]; for (let e = 0; e < 3; e++) cen[e] = (b.p[t[0] * 3 + e] + b.p[t[1] * 3 + e] + b.p[t[2] * 3 + e]) / 3;
    // (a triangle is indoors or out as a whole, by most of a few places on it: its corners are often inside another wall)
    let s = 0; if (!leafy && k !== 'clap' && k !== 'scale' && k !== 'slate') { const nn = [0, 0, 0]; for (const j of t) for (let e = 0; e < 3; e++) nn[e] += b.n[j * 3 + e] / 3; for (const w of [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [3, 3, .5], [.5, 3, 3], [3, .5, 3]]) { const W = w[0] + w[1] + w[2]; for (let e = 0; e < 3; e++) q3[e] = t.reduce((v, j, i) => v + b.p[j * 3 + e] * w[i], 0) / W; s += inside(q3, nn); } } const f1 = s > 3 ? 1 : 0;
    const two = MATS[PLAIN[k] ? 'plain' : k]?.two, part = k === 'glass' || k === 'stained' || k === 'glow' || k === 'slate' ? (k === 'glass' && inside(cen, [0, 0, 0]) ? (cen[1] < 4.3 ? 'f0' : cen[1] < 7.6 ? 'f1' : 'f2') : 'out') : !f1 ? 'out' : cen[1] < 4.35 ? 'f0' : cen[1] < 7.65 ? 'f1' : 'f2';
    lay(part, k, b, t, () => f1);
    if (CAST.test(k) && !(part !== 'out' && (k === 'paint' || k === 'wood')) && !(k === 'path')) { const at = casts.p.length / 3; for (const j of t) casts.p.push(b.p[j * 3], b.p[j * 3 + 1], b.p[j * 3 + 2]); casts.i.push(at, at + 1, at + 2); } } }
for (const [key, L] of Object.entries(leaves)) for (const k in L.b) { const b = L.b[k], w = turnTo(b, L.d, 0), ext = key === 'front' || key === 'back'; lay('leaf_' + key, k, b, b.i, j => ext ? inside(w.p.slice(j * 3, j * 3 + 3), w.n.slice(j * 3, j * 3 + 3)) : 1); }
if (over) console.log('colours over 1:', over);
// ---------- writing ----------
async function glb(file, meshes) { const doc = new Document().setLogger(new Logger(Logger.Verbosity.ERROR)), buf = doc.createBuffer(), sc = doc.createScene(); let tris = 0;
  for (const [name, prims] of meshes) { const mesh = doc.createMesh(name); sc.addChild(doc.createNode(name).setMesh(mesh));
    for (const [mk, o] of prims) { const A = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), p = doc.createPrimitive().setMaterial(doc.createMaterial(mk)).setIndices(A('SCALAR', new Uint32Array(o.i))).setAttribute('POSITION', A('VEC3', new Float32Array(o.p))); tris += o.i.length / 3;
      if (o.n) p.setAttribute('NORMAL', A('VEC3', new Float32Array(o.n))); if (o.u) p.setAttribute('TEXCOORD_0', A('VEC2', new Float32Array(o.u))); if (o.c) p.setAttribute('COLOR_0', A('VEC3', new Uint8Array(o.c)).setNormalized(true)); if (o.a) p.setAttribute('_VHA', A('VEC4', new Uint8Array(o.a)).setNormalized(true)); mesh.addPrimitive(p); } }
  await doc.transform(weld(), prune({ keepAttributes: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 10, quantizeGeneric: 8 })); await io.write(path.join(OUT, file), doc); console.log(file, tris | 0, 'triangles', (fs.statSync(path.join(OUT, file)).size / 1048576).toFixed(2), 'MB'); }
const used = {}, need = new Set();
if (!has('--only-light')) {
  const { mergeVertices } = await import('three/addons/utils/BufferGeometryUtils.js'); // (the shadow's own mesh: positions only, joined up)
  { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(casts.p, 3)); g.setIndex(casts.i); const m = mergeVertices(g, .002); casts.p = [...m.attributes.position.array]; casts.i = [...m.index.array]; }
  const list = Object.entries(parts).map(([k, v]) => [k, Object.entries(v).sort((a, b) => a[0] < b[0] ? -1 : 1)]); list.push(['cast', [['cast', casts]]]); await glb('house.glb', list);
  for (const [part, v] of Object.entries(parts)) console.log(' ', part, Object.entries(v).map(([k, o]) => k + ' ' + o.i.length / 3).join(', '));
  const S = [], jpg = async (img, f, size, o = {}) => { const im = sharp(img).removeAlpha().resize(size, size, { fit: 'fill', withoutEnlargement: true }); await im.jpeg({ quality: o.q || 88, chromaSubsampling: '4:4:4' }).toFile(path.join(TEX, f + '.jpg')); };
  for (const n in scans) { const pr = []; for (const o0 of scans[n]) { if (o0.into) continue; const o = compact(o0), id = 's_' + o.id.replace(/_0?1?$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '_') + (used[o.id] ? '' : ''), mt = o.mt, sm = SMALL.test(n), T = [mt.getBaseColorTexture(), mt.getNormalTexture(), mt.getMetallicRoughnessTexture()], leaf = FLIP.test(o.id);
      if (used[id]) throw new Error('twice ' + id); used[id] = 1; const m = MATS[id] = { scan: 1, d: id, n: T[1] ? id : null, r: T[2] ? id : null, k: 1, rough: mt.getRoughnessFactor(), metal: mt.getMetallicFactor(), s: 1 }; if (SHADE.test(o.id)) m.shade = 1;
      if (leaf) { m.cut = id; m.c = [1.75, 2, 1.15]; m.two = 1; delete m.d; delete m.n; delete m.r; await sharp(Buffer.from(T[0].getImage())).resize(512, 512).webp({ quality: 84 }).toFile(path.join(TEX, id + '.webp')); }
      else { await jpg(Buffer.from(T[0].getImage()), id + '_d', sm ? 512 : 1024); if (T[1]) await jpg(Buffer.from(T[1].getImage()), id + '_n', sm ? 256 : 512, { q: 92 }); if (T[2]) await jpg(Buffer.from(T[2].getImage()), id + '_r', 256); }
      pr.push([id, { p: o.p, n: o.n, u: o.u, i: o.i }]); } S.push([n, pr]); }
  await glb('things.glb', S);
  for (const k in MATS) if (!MATS[k].scan) for (const e of ['d', 'n', 'r']) if (MATS[k][e]) need.add(MATS[k][e] + '_' + e);
  for (const f of need) { const src = path.join(FROM, f + '.webp'); if (!fs.existsSync(src)) { console.log('no picture', f); for (const k in MATS) if (MATS[k][f.slice(-1)] + '_' + f.slice(-1) === f && !MATS[k].scan) delete MATS[k][f.slice(-1)]; continue; } await jpg(src, f, /_r$/.test(f) ? 512 : 1024, { q: /_n$/.test(f) ? 92 : 88 }); }
  // the plan
  const used2 = new Set(Object.values(parts).flatMap(v => Object.keys(v))), mats = {}; for (const k in MATS) if (MATS[k].scan || used2.has(k)) { const m = { ...MATS[k] }; const b = BOOST[k]; if (b) m.c = (m.c || [1, 1, 1]).map(x => x * b); if (m.c) m.c = m.c.map(x => r3(srgb(x))); delete m.s; delete m.sy; for (const e in m) if (m[e] == null) delete m[e]; mats[k] = m; }
  const by = {}; for (const q of placed) (by[q.name] ||= {}), (by[q.name][q.f] ||= []).push(q.m.map(r3));
  const plan = { format: 'island-victorian/1', about: 'tools/victorian/build.mjs writes this; do not edit by hand', place: PLACE, yard: YARD, floors: [F1, F2, F3], turret: [TX, TZ, TR], grid: GRID, suns: SUNS.map(s => ({ id: s.id, season: s.season, az: r3(s.az) })),
    solids: solids.map(s => s.t === 'b' ? ['b', ...[s.x0, s.x1, s.z0, s.z1, s.y0, s.y1].map(r3)] : ['s', ...[s.ax, s.az, s.bx, s.bz, s.y0, s.y1, s.r].map(r3)]), doors: doors.map(d => ({ name: d.name, leaf: d.key, x: r3(d.x), y: r3(d.y), z: r3(d.z), w: r3(d.w), h: r3(d.h), yaw: r3(d.yaw), dir: d.dir })),
    flames: flames.map(f => [f.x, f.y, f.z, f.r].map(r3)), uses: uses.map(u => ({ ...u, x: r3(u.x), y: r3(u.y), z: r3(u.z) })), rooms: roomBoxes.map(b => b.map(r3)), mirrors, things: by, mats };
  const pj = path.join(root, 'js/victorianplan.js'); fs.writeFileSync(pj, '// The Victorian house: where its walls, doors, rooms, lamps and furniture stand (tools/victorian/build.mjs writes this\n// file; js/victorian.js reads it). House space: metres, y 0 the yard, +z the front. Do not edit it by hand.\nconst VIC_PLAN=' + JSON.stringify(plan).replace(/,"(yard|floors|solids|doors|flames|rooms|things|mats)":/g, ',\n"$1":').replace(/\]\],"/g, ']],\n"') + ';\n'); console.log('js/victorianplan.js', (fs.statSync(pj).size / 1024 | 0), 'KB,', solids.length, 'solids,', placed.length, 'things');
}
// ---------- the light ----------
if (!has('--no-light')) {
  const P = [], C = [], avg = async f => { const s = await sharp(f).removeAlpha().stats(); return s.channels.slice(0, 3).map(c => (c.mean / 255) ** 2.2); };
  const add = (p, ix, col, flag) => { for (let k = 0; k < ix.length; k += 3) { for (let j = 0; j < 3; j++) P.push(p[ix[k + j] * 3], p[ix[k + j] * 3 + 1], p[ix[k + j] * 3 + 2]); const c = col(ix[k]); C.push(c[0], c[1], c[2], flag); } };
  const flat = { brass: [.55, .38, .16], mirror: [.5, .5, .5], soil: [.08, .05, .03] }, tex = { oak: 'floor' }, skip = new Set(['glass', 'glow', 'bulb', 'stained', 'petal']), mean = {};
  const house = async b => { for (const k in b) { if (skip.has(k)) continue; const f = path.join(FROM, (tex[k] || k) + '_d.webp'), m = (flat[k] || (PLAIN[k] || k === 'beadb' || k === 'foliage' ? [1, 1, 1] : mean[k] ||= await avg(f))).map(x => x * (BOOST[k] || 1)), q = b[k]; add(q.p, q.i, i => [q.c[i * 3] * m[0], q.c[i * 3 + 1] * m[1], q.c[i * 3 + 2] * m[2]], k === 'foliage' ? 1 : 0); } };
  await house(batches); for (const d of doors) { const w = {}; for (const k in leaves[d.key].b) w[k] = turnTo(leaves[d.key].b[k], d, d.front || d.key === 'back' ? 0 : .5); await house(w); }
  for (const q of placed) { if (/handelier|oil_lamp/.test(q.name)) continue; const T = new THREE.Matrix4().fromArray(q.m), v = new THREE.Vector3(); for (const o of scans[q.name]) { if (o.into) continue; o.avg ||= await avg(Buffer.from(o.mt.getBaseColorTexture().getImage())); const w = new Float32Array(o.p.length); for (let i = 0; i < w.length; i += 3) v.fromArray(o.p, i).applyMatrix4(T).toArray(w, i); add(w, o.i, () => FLIP.test(o.id) ? [.1, .16, .05] : o.avg, FLIP.test(o.id) ? 1 : 0); } }
  add([-80, 0, -80, 80, 0, -80, 80, 0, 80, -80, 0, 80], [0, 1, 2, 0, 2, 3], () => [.12, .14, .07], 0);
  const [X, Y, Z] = GRID.n, n = X * Y * Z, mask = new Uint8Array(n), c = [0, 0, 0]; let nin = 0; for (let i = 0; i < n; i++) { c[0] = GRID.min[0] + GRID.step * (i % X); c[1] = GRID.min[1] + GRID.step * (Math.floor(i / X) % Y); c[2] = GRID.min[2] + GRID.step * Math.floor(i / X / Y); let k = vi(...c), a = 0; if (k >= 0) { if (vox[k] === 1) { for (const d of [[.12, 0, 0], [-.12, 0, 0], [0, .12, 0], [0, -.12, 0], [0, 0, .12], [0, 0, -.12]]) { const m = vi(c[0] + d[0], c[1] + d[1], c[2] + d[2]); if (m >= 0 && vox[m] === 0) a = 1; } } else a = vox[k] === 0 ? 1 : 0; } nin += mask[i] = a; }
  fs.writeFileSync(path.join(TMP, 'tri.bin'), Buffer.from(new Float32Array(P).buffer)); fs.writeFileSync(path.join(TMP, 'col.bin'), Buffer.from(new Float32Array(C).buffer)); fs.writeFileSync(path.join(TMP, 'mask.bin'), mask);
  let t = `${P.length / 9} ${GRID.n.join(' ')} ${GRID.min.join(' ')} ${GRID.step}\n${SUNS.length + 1}\n0 1 0 0\n`; for (const s of SUNS) t += s.house.join(' ') + ' 1\n';
  t += lamps.length + '\n'; for (const l of lamps) { const q = new THREE.Color(l.c); t += `${l.x} ${l.y} ${l.z} ${q.r * l.k} ${q.g * l.k} ${q.b * l.k}\n`; } fs.writeFileSync(path.join(TMP, 'scene.txt'), t);
  console.log('light:', P.length / 9, 'triangles,', nin, 'points indoors,', lamps.length, 'lamps'); execFileSync('cc', ['-O3', '-march=native', '-ffast-math', '-o', path.join(TMP, 'bake'), path.join(here, 'bake.c'), '-lm', '-lpthread'], { stdio: ['ignore', 'ignore', 'ignore'] });
  console.time('traced'); execFileSync(path.join(TMP, 'bake'), [TMP, arg('--spp') || '256', String(os.cpus().length)], { stdio: 'inherit' }); console.timeEnd('traced');
  await import('./pack.mjs').then(m => m.packLight(TMP, OUT, mask));
}
