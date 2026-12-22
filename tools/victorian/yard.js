// yard.js: the front path, the iron fence, shrubs and flower beds, laid out for the house's place in Corley's Island
// (the yard is 26 m across by 24 m deep there; the first design's garden was a good deal bigger). House space.
import * as THREE from 'three';
import { batches, poly, box, cbox, lathe, bar, solid, line, place } from './kitbash.js';
import { TX, TZ } from './house.js';
import { clump } from './rooms.js';
import { rnd } from './rnd.js';
export const YARD = { x0: -12.2, x1: 13.2, z0: -10.4, z1: 12.8, gate: [-1.5, .9] };
const Y = YARD, DARK = '#24282b';
function fence(x0, z0, x1, z1) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .2);
  for (const y of [.18, .92]) bar('iron', [x0, y, z0], [x1, y, z1], .03, .035, DARK);
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; cbox('iron', x, -.05, z, .018, 1.13, .018, DARK); lathe('iron', x, 1.08, z, [[.024, 0], [0, .11]], DARK, 4); }
  line(x0, z0, x1, z1, 0, 1.5, .05);
}
function petal(x, y, z, s, rx, ry, col) {
  const b = batches.petal || (batches.petal = { p: [], n: [], u: [], c: [], i: [] }), e = new THREE.Euler(rx, ry, 0, 'YXZ'), q = new THREE.Vector3(), o = b.p.length / 3;
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { q.set((u - .5) * s, (v - .5) * s, 0).applyEuler(e); b.p.push(x + q.x, y + q.y, z + q.z); b.n.push(0, 1, 0); b.u.push(u, v); b.c.push(col.r, col.g, col.b); }
  b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
}
function bed(x0, z0, x1, z1, n) {
  box('soil', x0, -.03, z0, x1, .05, z1, 0xffffff);
  const cs = ['#b23a4c', '#d98f98', '#efe6d4', '#d9a440', '#7a4f98'];
  for (let i = 0; i < n; i++) { const x = rnd(x0 + .1, x1 - .1), z = rnd(z0 + .1, z1 - .1), h = rnd(.2, .4), c = cs[Math.floor(rnd(0, 5))];
    clump(x, h * .5, z, .11, h * .5, 7, .17, '#4f6b34');
    for (let k = 0; k < 3; k++) petal(x + rnd(-.08, .08), h + rnd(0, .08), z + rnd(-.08, .08), rnd(.06, .11), -1.57 + rnd(-.7, .7), rnd(0, 6.3), new THREE.Color(c).multiplyScalar(rnd(.8, 1.15))); }
}
export function yard() {
  const flat = (x0, z0, x1, z1) => poly('path', [[x0, .035, z0], [x1, .035, z0], [x1, .035, z1], [x0, .035, z1]], [0, 1, 0]);
  flat(-1.3, 9.3, .7, 13.6); flat(-.6, -10, 1.1, -8.1);
  fence(Y.x0, Y.z1, Y.gate[0], Y.z1); fence(Y.gate[1], Y.z1, Y.x1, Y.z1); fence(Y.x0, Y.z1, Y.x0, Y.z0); fence(Y.x1, Y.z1, Y.x1, Y.z0); fence(Y.x0, Y.z0, Y.x1, Y.z0);
  for (const x of [-1.6, 1]) { cbox('brick', x, -.1, Y.z1, .42, 1.35, .42); cbox('stone', x, 1.25, Y.z1, .52, .1, .52); cbox('stone', x, 1.35, Y.z1, .38, .09, .38); solid(x - .2, Y.z1 - .2, x + .2, Y.z1 + .2, 0, 1.45); }
  const shrub = (x, z, r, c, n = 260) => { clump(x, r * .75, z, r, r * .85, n, r * .42, c); solid(x - r * .6, z - r * .6, x + r * .6, z + r * .6, 0, r * 1.4); };
  for (let i = 0; i < 8; i++) shrub(-6.9 - (i % 2) * .2, -5 + i * 1.3, .6, '#4c6b38');
  for (const x of [-5.6, -4.6, -2.4]) shrub(x, 7.3, .42, '#55773c', 170);
  for (let i = 0; i < 6; i++) shrub(8.6 + (i % 2) * .3, -4.8 + i * 1.3, .6, '#4c6b38');
  for (let i = 0; i < 6; i++) shrub(TX + 3.1 * Math.cos(-.4 + i * .42), TZ + 3.1 * Math.sin(-.4 + i * .42), .42, '#55773c', 170);
  bed(-2.1, 9.8, -1.4, 12.4, 62); bed(.8, 9.8, 1.5, 12.4, 62); bed(-6.4, 7.8, -2.2, 8.4, 80);
  for (const x of [-1.75, 1.15]) { place('potted_plant_01', x, 0, 9.35, x * 50, 1); solid(x - .25, 9.1, x + .25, 9.6, 0, 1.2); }
}
