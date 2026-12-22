// house.js: the building. Metres; x to the right, y up, the front of the house faces +z.
// Floors: ground 0.9, second 4.5, attic 7.8. Corner turret centred at (5.6, 5.1).
import * as THREE from 'three';
import { at, tilt, place, poly, box, cbox, cyl, ball, lathe, rod, bar, flat, geo, solid, line, into, world } from './kitbash.js';
export const F1 = .9, F2 = 4.5, F3 = 7.8, TX = 5.6, TZ = 5.1, TR = 2.3;
const IV = '#efe6d0', SAGE = '#8fa08a', PLUM = '#6e2c37', OCH = '#c2b08a', W1 = '#8f5d3b', W2 = '#a87650', GOLD = '#d9b25f', TEAL = '#35575a';
export const lamps = [], doors = [], fires = [], uses = [], flames = [];
const lamp = (x, y, z, k = 1, c = '#ffdfba') => { const p = world(x, y, z); lamps.push({ x: p.x, y: p.y, z: p.z, k, c }); };
export const roofY = (x, z) => 7.6 + 1.1 * Math.min(6.5 - Math.abs(x), 6 - Math.abs(z));
const gabY = x => 10.35 - 1.25 * Math.abs(x + 3.5);
export const inTurret = (x, z, r = TR) => (x - TX) ** 2 + (z - TZ) ** 2 < r * r;

// Room boxes for the corner shading (inside faces of the walls)
const X = [-5.85, -1.88, -1.72, 1.12, 1.28, 5.85];
const storey = (y0, y1, zl) => [[X[0], y0, zl + .08, X[1], y1, 5.35], [X[0], y0, -5.35, X[1], y1, zl - .08], [X[2], y0, -5.35, X[3], y1, 5.35], [X[4], y0, .08, X[5], y1, 5.35], [X[4], y0, -5.35, X[5], y1, -.08]];
export const roomBoxes = [...storey(F1, 4.2, .5), ...storey(F2, 7.5, .5)];
export const roomName = (x, y, z) => {
  const f = y < 3.6 ? 0 : y < 7.2 ? 1 : 2;
  if (f == 2) return inTurret(x, z) ? 'Turret lookout' : 'Attic';
  const inb = Math.abs(x) < 6 && Math.abs(z) < 5.5;
  if (inTurret(x, z)) return f ? 'Main bedroom' : 'Parlor';
  if (!f && x > -4.9 && x < -2.1 && z >= 5.5 && z < 6.45) return 'Library';
  if (!inb) return z > 5.4 && z < 8 && x > -1.8 && x < 3.4 && y > .5 ? 'Front porch' : z < 0 ? 'Back garden' : 'Front garden';
  return [['Library', 'Kitchen', 'Front hall', 'Parlor', 'Dining room'], ['Nursery', 'Bathroom', 'Upstairs hall', 'Main bedroom', 'Guest bedroom']][f][x < -1.8 ? (z > .5 ? 0 : 1) : x < 1.2 ? 2 : z > 0 ? 3 : 4];
};

// ---- walls with openings. The wall runs a -> b; its local +z side is indoors, -z is outdoors.
function wall(a, b, y0, y1, t, mOut, mIn, cOut, cIn, ops = [], o = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, h = t / 2, cy = o.cy ?? y1;
  const list = ops.map(q => { const c = q.c === undefined ? L / 2 : (Math.abs(ux) > .5 ? (q.c - a[0]) / ux : (q.c - a[1]) / uz); return { ...q, u0: c - q.w / 2, u1: c + q.w / 2 }; }).sort((p, q) => p.u0 - q.u0);
  at(a[0], 0, a[1], Math.atan2(-uz, ux) * 180 / Math.PI, () => {
    const pane = (u0, u1, v0, v1) => { if (v1 - v0 < .01 || u1 - u0 < .01) return; poly(mIn, [[u0, v0, h], [u1, v0, h], [u1, v1, h], [u0, v1, h]], [0, 0, 1], cIn); poly(mOut, [[u0, v0, -h], [u1, v0, -h], [u1, v1, -h], [u0, v1, -h]], [0, 0, -1], cOut); };
    const trims = (u0, u1, side, base) => { const z0 = side * h, z = s => side > 0 ? [z0, z0 + s] : [z0 - s, z0]; const T = (y, hh, d, c = IV, m = 'paint') => { const [p, q] = z(d); box(m, u0, y, p, u1, y + hh, q, c); };
      if (base) { T(y0, .2, .03); T(y0 + .2, .03, .045); if (o.wains) { T(y0 + .23, .72, .012, o.wains, 'wood'); T(y0 + .95, .06, .045, o.wains, 'wood'); for (let u = u0 + .12; u + .4 < u1; u += .55) { const w = Math.min(.43, u1 - u - .1), [p, q] = z(.028); box('wood', u, y0 + .32, p, u + w, y0 + .84, q, o.wains); } } } };
    const crown = side => { const z = s => side > 0 ? [h, h + s] : [-h - s, -h]; for (const [y, hh, d] of [[.09, .09, .1], [.17, .08, .06], [.2, .03, .03]]) { const [p, q] = z(d); box('paint', 0, cy - y, p, L, cy - y + hh, q, IV); } };
    let u = 0; const sides = o.two ? [1, -1] : [1];
    const wd = (p, q) => { const A = world(p, 0, 0), B = world(q, 0, 0); return line(A.x, A.z, B.x, B.z, o.c0 ?? y0, y1, h); };
    for (const q of [...list, null]) {
      const e = q ? q.u0 : L; pane(u, e, y0, y1); if (!o.bare && e - u > .02) sides.forEach(s => trims(u, e, s, true)); if (e - u > .02) wd(u, e);
      if (!q) break; pane(q.u0, q.u1, y0, q.y0); pane(q.u0, q.u1, q.y1, y1);
      if (q.y0 > y0 + .3) { if (!o.bare) box('paint', q.u0, y0, h, q.u1, y0 + .2, h + .03, IV); wd(q.u0, q.u1); }
      for (const [x, n] of [[q.u0, 1], [q.u1, -1]]) poly('paint', [[x, q.y0, -h], [x, q.y0, h], [x, q.y1, h], [x, q.y1, -h]], [n, 0, 0], IV);
      poly('paint', [[q.u0, q.y1, -h], [q.u1, q.y1, -h], [q.u1, q.y1, h], [q.u0, q.y1, h]], [0, -1, 0], IV); poly('paint', [[q.u0, q.y0, -h], [q.u1, q.y0, -h], [q.u1, q.y0, h], [q.u0, q.y0, h]], [0, 1, 0], IV);
      const c = (q.u0 + q.u1) / 2, w = q.w; at(c, 0, 0, 0, () => { if (q.k == 'win') windowUnit(w, q.y0, q.y1, h, q); else { casing(w, q.y0, q.y1, h, o.two ? -1 : 0, q.k == 'open'); if (q.k == 'door') door(w, q.y0, q.y1, q); } });
      u = q.u1;
    }
    if (!o.bare) sides.forEach(crown);
  });
}
function casing(w, y0, y1, h, both, wide) { const c = .11, s = w / 2; for (const d of both ? [1, -1] : [1]) { const z = (a, b) => d > 0 ? [h + a, h + b] : [-h - b, -h - a], B = (x0, ya, x1, yb, dp) => { const [p, q] = z(0, dp); box('wood', x0, ya, p, x1, yb, q, W1); }; B(-s - c, y0, -s, y1, .04); B(s, y0, s + c, y1, .04); B(-s - c, y1, s + c, y1 + c + .03, .045); B(-s - c - .04, y1 + c + .03, s + c + .04, y1 + c + .08, .08); for (const e of [-1, 1]) B(e * (s + c / 2) - .065, y1 - .01, e * (s + c / 2) + .065, y1 + .13, .055); } }
function windowUnit(w, y0, y1, h, q) {
  const s = w / 2, H = y1 - y0, m = y0 + H * .5, st = q.st, B = (a, b, c, d, z0, z1, col = IV, mt = 'paint') => box(mt, a, b, z0, c, d, z1, col), f = .055;
  for (const [ya, yb, z] of [[y0, m + .03, .02], [m - .03, y1, -.03]]) { B(-s, ya, -s + f, yb, z - .02, z + .02, PLUM); B(s - f, ya, s, yb, z - .02, z + .02, PLUM); B(-s, ya, s, ya + f, z - .02, z + .02, PLUM); B(-s, yb - f, s, yb, z - .02, z + .02, PLUM); }
  if (w > .8) B(-.012, y0, .012, m, .008, .03, PLUM);
  const g = (mt, ya, yb, z, n) => poly(mt, [[-s, ya, z], [s, ya, z], [s, yb, z], [-s, yb, z]], [0, 0, n], 0xffffff, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  if (st == 2) g('stained', y0, y1, -.01, 1); else { g('glass', y0, m, .02, 1); if (st) { g('glass', m, y1 - .5, -.03, 1); g('stained', y1 - .5, y1, -.03, 1); B(-s, y1 - .52, s, y1 - .48, -.05, -.01, PLUM); } else g('glass', m, y1, -.03, 1); }
  g('glow', y0 + .02, y1 - .02, -.06, -1);
  const O = (a, b, c, d, dp, col = IV) => box('paint', a, b, -h - dp, c, d, -h, col); // outside trim and hood
  O(-s - .12, y0, -s, y1, .05); O(s, y0, s + .12, y1, .05); O(-s - .17, y0 - .09, s + .17, y0, .11); O(-s - .12, y1, s + .12, y1 + .16, .06); O(-s - .2, y1 + .16, s + .2, y1 + .22, .15); O(-s - .06, y0 - .24, s + .06, y0 - .09, .035, PLUM);
  if (!q.plain) at(0, y1 + .22, -h - .03, 180, () => { flat('paint', [[-s - .16, 0], [s + .16, 0], [0, .24]], .02, 1, IV); flat('paint', [[-s * .5, .03], [s * .5, .03], [0, .16]], .035, 1, PLUM); });
  casing(w, y0, y1, h, 0); box('wood', -s - .16, y0 - .05, h, s + .16, y0, h + .11, W1); box('wood', -s - .1, y0 - .16, h, s + .1, y0 - .05, h + .035, W1);
  if (q.cur) { const rodY = y1 + .2, z = h + .13; rod('brass', [-s - .3, rodY, z], [s + .3, rodY, z], .018, GOLD); for (const e of [-1, 1]) { ball('brass', e * (s + .32), rodY, z, .035, .035, .035, GOLD, 8); drape(e * (s + .24), e * (s * .52), rodY - .02, q.floor ?? y0 - .3, z, q.cur, e); }
    const n = 28; for (let i = 0; i < n; i++) { const P = k => { const t = k / n; return [-s - .26 + t * (w + .52), .24 + .14 * Math.abs(Math.sin(t * Math.PI * 3)), z + .035 + .012 * Math.sin(k * 1.9)]; }; const a = P(i), b = P(i + 1); poly('velvet', [[a[0], rodY - a[1], a[2]], [b[0], rodY - b[1], b[2]], [b[0], rodY + .04, b[2]], [a[0], rodY + .04, a[2]]], [0, 0, 1], q.cur); poly('velvet', [[a[0], rodY - a[1] - .035, a[2] + .002], [b[0], rodY - b[1] - .035, b[2] + .002], [b[0], rodY - b[1], b[2] + .002], [a[0], rodY - a[1], a[2] + .002]], [0, 0, 1], GOLD); } }
}
function drape(xo, xi, yt, yb, z, col, e) { // a curtain gathered by a tie-back
  const n = 22, rows = [0, .25, .45, .6, .68, .76, .88, 1], base = new THREE.Color(col); const P = (i, r) => { const t = i / n, f = rows[r], open = f < .68 ? 1 - .62 * Math.pow(f / .68, 1.6) : .38 + .22 * (f - .68) / .32; return [xo + (xi - xo) * t * open, yt + (yb - yt) * f, z + .032 * Math.sin(t * 34)]; };
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) { const k = .74 + .26 * Math.sin((i + .5) / n * 34); poly('velvet', [P(i, r + 1), P(i + 1, r + 1), P(i + 1, r), P(i, r)], [Math.cos((i + .5) / n * 34) * -.7, 0, 1], base.clone().multiplyScalar(k)); }
  const a = P(0, 4), b = P(n, 4); box('brass', Math.min(a[0], b[0]) - .01, a[1] - .03, z - .04, Math.max(a[0], b[0]) + .01, a[1] + .03, z + .045, GOLD);
}
function door(w, y0, y1, q) { const p = world(-w / 2, 0, 0), d = world(w / 2, 0, 0).sub(p); doors.push({ x: p.x, z: p.z, y: y0, w, h: y1 - y0, yaw: Math.atan2(-d.z, d.x), front: q.front, dir: q.dir || 1, open: q.shut ? 0 : 1, a: q.shut ? 0 : 1, name: q.name }); }
export function doorLeaf(w, h, front) { return into({}, () => { const c = front ? PLUM : W2, m = front ? 'paint' : 'wood', t = .022;
  const st = .12; box(m, 0, .01, -t, st, h, t, c); box(m, w - st, .01, -t, w, h, t, c); for (const [a, b] of [[.01, .24], [.92, 1.06], [h - .14, h]]) box(m, st, a, -t, w - st, b, t, c); if (!front) box(m, w / 2 - .05, .24, -t, w / 2 + .05, h - .14, t, c); box(m, st, .24, -.008, w - st, front ? .92 : h - .14, .008, c);
  const pan = (a, b, y, z) => { for (const e of [-1, 1]) box(m, a, y, e > 0 ? .008 : -.017, b, z, e > 0 ? .017 : -.008, c); }; const cx = w / 2; for (const [a, b] of [[st + .05, cx - .1], [cx + .1, w - st - .05]]) { pan(a, b, .3, .86); if (!front) pan(a, b, 1.12, h - .2); }
  if (front) poly('stained', [[st, 1.06, 0], [w - st, 1.06, 0], [w - st, h - .14, 0], [st, h - .14, 0]], [0, 0, 1], 0xffffff, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  for (const e of [-1, 1]) { ball('brass', w - .06, 1, e * .07, .032, .032, .032, GOLD, 10); rod('brass', [w - .06, 1, 0], [w - .06, 1, e * .06], .01, GOLD); box('brass', w - .09, .9, e > 0 ? t : -t - .004, w - .03, 1.12, e > 0 ? t + .004 : -t, GOLD); } }); }

// ---- the shell
const W = (c, cur, o = {}) => ({ k: 'win', c, w: o.w || 1, y0: o.f + (o.lo ?? .65), y1: o.f + (o.hi ?? 2.65), cur, ...o });
const turPts = []; for (let i = 0; i <= 10; i++) { const a = (-80 + 25 * i) * Math.PI / 180; turPts.push([TX + TR * Math.cos(a), TZ + TR * Math.sin(a)]); } for (let i = 1; i <= 4; i++) { const a = (170 + 27.5 * i) * Math.PI / 180; turPts.push([TX + TR * Math.cos(a), TZ + TR * Math.sin(a)]); }
const A = turPts[10], Bp = turPts[0]; // where the turret meets the front and right walls
export function buildHouse() {
  const G = '#8f2b36', DB = '#3a5877', GR = '#476650';
  const run = (f, top, mo, cO, cy, o) => {
    const e = (a, b, mi, ops, x) => wall(a, b, f, top, .3, mo, mi, cO, 0xffffff, ops, { cy, c0: f == F1 ? 0 : f, wains: o.w, ...x });
    // back, right, front, left: counter-clockwise so outdoors stays on the outer side
    e([-6, -5.5], [-1.8, -5.5], o.bl, o.wBL, o.xBL); e([-1.8, -5.5], [1.2, -5.5], o.h, o.wBH, o.xH); e([1.2, -5.5], [6, -5.5], o.br, o.wBR, o.xBR);
    e([6, -5.5], [6, 0], o.br, o.wR1, o.xBR); e([6, 0], Bp, o.fr, [], o.xFR);
    e([A[0], 5.5], [1.2, 5.5], o.fr, o.wF1, o.xFR); e([1.2, 5.5], [-1.8, 5.5], o.h, o.wFH, o.xH); e([-1.8, 5.5], [-6, 5.5], o.fl, o.wFL, o.xFL);
    e([-6, 5.5], [-6, .5], o.fl, o.wL1, o.xFL); e([-6, .5], [-6, -5.5], o.bl, o.wL2, o.xBL);
    const i = (a, b, mI, mO, ops, x) => wall(a, b, f, cy + .02, .16, mI, mO, 0xffffff, 0xffffff, ops, { cy, two: 1, wains: o.w, ...x });
    i([-1.8, 5.5], [-1.8, .5], o.fl, o.h, o.iFL); i([-1.8, .5], [-1.8, -5.5], o.bl, o.h, o.iBL); i([1.2, 0], [1.2, 5.5], o.fr, o.h, o.iFR); i([1.2, -5.5], [1.2, 0], o.br, o.h, o.iBR);
    i([-6, .5], [-1.8, .5], o.bl, o.fl, []); i([1.2, 0], [6, 0], o.br, o.fr, o.iP || []);
    for (let k = 0; k < 10; k++) wall(turPts[k], turPts[k + 1], f, Math.min(top, F3), .24, mo, o.fr, cO, 0xffffff, k % 2 ? [W(undefined, k == 9 ? null : o.tc, { w: .68, f, st: 1, plain: 1, floor: f + .06 })] : [], { cy, c0: f == F1 ? 0 : f, wains: o.w });
  };
  const D = (c, f, name, o = {}) => ({ k: 'door', c, w: .95, y0: f, y1: f + 2.2, name, ...o });
  run(F1, F2, 'clap', SAGE, 4.2, { bl: 'wKitchen', h: 'wHall', br: 'wDining', fr: 'wParlor', fl: 'wLibrary', tc: G,
    wBL: [W(-3.9, null, { f: F1, w: 1.3, lo: 1.15 })], wBH: [D(.25, F1, 'back door', { shut: 1, front: 1, w: 1 })], wBR: [W(2.6, DB, { f: F1, st: 1, floor: F1 + .06 }), W(4.7, DB, { f: F1, st: 1, floor: F1 + .06 })],
    wR1: [W(-4.3, DB, { f: F1, floor: F1 + .06 }), W(-1.3, DB, { f: F1, floor: F1 + .06 })], wF1: [W(2.25, G, { f: F1, w: 1.1, st: 1, floor: F1 + .06 })], wFH: [D(-.3, F1, 'front door', { shut: 1, front: 1, w: 1.1, dir: -1 })],
    wFL: [{ k: 'open', c: -3.5, w: 2.7, y0: F1, y1: 3.9 }], wL1: [W(1.45, GR, { f: F1, w: .9 }), W(4.5, GR, { f: F1, w: .9 })], wL2: [W(-3.6, null, { f: F1, w: 1.1, lo: 1.15 })],
    iFL: [D(4.1, F1, 'library door', { dir: -1 })], iBL: [D(-3.8, F1, 'kitchen door')], iFR: [{ k: 'open', c: 2.6, w: 1.9, y0: F1, y1: F1 + 2.5 }], iBR: [D(-2.7, F1, 'dining room door', { w: 1.1 })], iP: [{ k: 'open', c: 3.1, w: 1.8, y0: F1, y1: F1 + 2.5 }],
    w: W1 });
  run(F2, 8.1, 'scale', OCH, 7.5, { bl: 'wBath', h: 'wHall', br: 'wGuest', fr: 'wMaster', fl: 'wNursery', tc: '#8f6d86',
    wBL: [W(-3.9, '#e9e2d2', { f: F2, w: .9, lo: 1 })], wBH: [W(-.3, null, { f: F2, w: 1.7, hi: 2.75, st: 2 })], wBR: [W(2.6, '#6f93a8', { f: F2 }), W(4.7, '#6f93a8', { f: F2 })],
    wR1: [W(-2.8, '#6f93a8', { f: F2 })], wF1: [W(2.25, '#8f6d86', { f: F2 })], wFH: [W(-.3, '#c9b27c', { f: F2, st: 1 })], wFL: [W(-2.8, '#d98d62', { f: F2, w: .9 }), W(-4.2, '#d98d62', { f: F2, w: .9 })],
    wL1: [W(1.45, '#d98d62', { f: F2, w: .9 }), W(4.5, '#d98d62', { f: F2, w: .9 })], wL2: [W(-3.6, '#e9e2d2', { f: F2, w: .8, lo: 1 })],
    iFL: [D(4.1, F2, 'nursery door', { dir: -1 })], iBL: [D(-3.8, F2, 'bathroom door')], iFR: [D(3.9, F2, 'bedroom door')], iBR: [D(-3.3, F2, 'guest room door', { dir: -1 })] });
  // library bay window
  const bay = [[-2.1, 5.5], [-2.75, 6.4], [-4.25, 6.4], [-4.9, 5.5]];
  bay.slice(0, 3).forEach((p, i) => wall(p, bay[i + 1], F1, 4.15, .2, 'clap', 'wLibrary', SAGE, 0xffffff, [W(undefined, i == 1 ? null : GR, { w: i == 1 ? 1.1 : .62, f: F1, st: 1, plain: 1 })], { cy: 3.9, c0: 0, wains: W1 }));
  const up = [0, 1, 0], dn = [0, -1, 0], P3 = (l, y) => l.map(p => [p[0], y, p[1]]);
  poly('parquet', P3(bay, F1 - .004), up); poly('plaster', P3(bay, 3.9), dn, '#e9dfc8');
  const bo = [[-1.85, 5.6], [-2.6, 6.65], [-4.4, 6.65], [-5.15, 5.6]], bi = [[-2.4, 5.6], [-2.9, 5.95], [-4.1, 5.95], [-4.6, 5.6]];
  for (let i = 0; i < 3; i++) { const a = bo[i], b = bo[i + 1], c = bi[i + 1], d = bi[i]; poly('slate', [[a[0], 4.15, a[1]], [b[0], 4.15, b[1]], [c[0], 4.95, c[1]], [d[0], 4.95, d[1]]], null, 0xffffff, [[0, 0], [1.6, 0], [1.2, 1.2], [.4, 1.2]]); bar('paint', [a[0], 4.1, a[1]], [b[0], 4.1, b[1]], .1, .14, IV); bar('stone', [bay[i][0], .45, bay[i][1]], [bay[i + 1][0], .45, bay[i + 1][1]], .26, .9); }
  poly('slate', P3(bi, 4.95), up); poly('paint', P3(bo, 4.12), dn, IV);

  // foundation, belts, corner boards, cornice with brackets
  box('stone', -6.2, 0, -5.7, 6.2, .86, 5.68); box('paint', -6.24, .84, -5.74, 6.24, .92, -5.6, IV); box('paint', -6.24, .84, -5.7, -6.1, .92, 5.7, IV);
  cyl('stone', TX, 0, TZ, TR + .2, TR + .2, .86, 0xffffff, 28); cyl('paint', TX, .82, TZ, TR + .24, TR + .24, .075, IV, 28);
  const belt = (y, hh, d, col) => { box('paint', -6.15 - d, y, -5.65 - d, 6.15 + d, y + hh, -5.65, col); box('paint', -6.15 - d, y, -5.65, -6.15, y + hh, 5.65, col); box('paint', -6.15 - d, y, 5.65, 3.4, y + hh, 5.65 + d, col); box('paint', 6.15, y, -5.65, 6.15 + d, y + hh, 2.9, col); };
  belt(4.32, .1, .05, PLUM); belt(4.42, .16, .07, IV); belt(4.58, .04, .12, IV); belt(7.12, .32, .04, IV);
  for (const [x, z] of [[-6.15, 5.65], [-6.15, -5.65], [6.15, -5.65]]) cbox('paint', x, .9, z, .2, 6.6, .2, IV);
  const ring = (y, r, h, col, all) => { const R = Math.PI / 180, L = (all ? 360 : 250) * R, n = all ? 48 : 36; geo('paint', new THREE.CylinderGeometry(r, r, h, n, 1, true, -80 * R, L).translate(TX, y + h / 2, TZ), col); geo('paint', new THREE.RingGeometry(TR - .05, r, n, 1, -170 * R, L).rotateX(-Math.PI / 2).translate(TX, y + h, TZ), col); geo('paint', new THREE.RingGeometry(TR - .05, r, n, 1, -80 * R, L).rotateX(Math.PI / 2).translate(TX, y, TZ), col); };
  const T2 = TR + .16; ring(4.32, T2 + .03, .1, PLUM); ring(4.42, T2 + .06, .2, IV); ring(7.6, T2 + .03, .12, PLUM); ring(7.72, T2 + .07, .18, IV); ring(10.15, T2 + .02, .14, PLUM, 1); ring(10.29, T2 + .1, .2, IV, 1);
  turPts.slice(0, 11).forEach(p => cyl('paint', p[0] + (p[0] - TX) * .045, .9, p[1] + (p[1] - TZ) * .045, .075, .075, 9.4, IV, 8)); turPts.slice(11).forEach(p => cyl('paint', p[0], F3, p[1], .1, .1, 2.6, IV, 8));
  for (const p of [A, Bp]) { cyl('paint', p[0], F1, p[1], .2, .2, 7.0, IV, 18); cyl('paint', p[0], F1, p[1], .23, .23, .3, IV, 18); cyl('paint', p[0], F2, p[1], .23, .23, .3, IV, 18); line(p[0], p[1], p[0], p[1] + .01, 0, F3, .2); }
  // soffit and brackets under the eaves
  box('paint', -6.5, 7.44, 5.65, 3.4, 7.62, 6.0, IV); box('paint', -6.5, 7.44, -6, 6.5, 7.62, -5.65, IV); box('paint', -6.5, 7.44, -5.65, -6.15, 7.62, 5.65, IV); box('paint', 6.15, 7.44, -5.65, 6.5, 7.62, 2.9, IV);
  const brk = (x, z, r) => at(x, 7.44, z, r, () => { box('paint', -.05, -.1, 0, .05, 0, .33, PLUM); box('paint', -.045, -.24, 0, .045, -.1, .2, IV); box('paint', -.04, -.38, 0, .04, -.24, .09, PLUM); });
  for (let x = -5.9; x <= 3.1; x += .6) brk(x, 5.65, 0); for (let x = -5.9; x <= 6; x += .59) brk(x, -5.65, 180); for (let z = -5.4; z <= 2.7; z += .6) brk(6.15, z, 90); for (let z = -5.4; z <= 5.5; z += .6) brk(-6.15, z, -90);

  // floors and ceilings
  const slab = (r, y, m, mc, yc, cc = '#eee6d3') => { const q = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]; if (m) poly(m, P3(q, y), up); if (mc) poly(mc, P3(q, yc), dn, cc); };
  const L = [-6, .5, -1.8, 5.5], K = [-6, -5.5, -1.8, .5], FR = [1.2, 0, 6, 5.5], BR = [1.2, -5.5, 6, 0], H1 = [-1.8, -5.5, 1.2, 5.5], HH = [[-.7, -5.5, 1.2, 5.5], [-1.8, -5.5, -.7, -2.2], [-1.8, 2.8, -.7, 5.5]];
  slab(L, F1, 'parquet', 'plaster', 4.2); slab(K, F1, 'checker', 'plaster', 4.2); slab(FR, F1, 'parquet', 'plaster', 4.2); slab(BR, F1, 'parquet', 'plaster', 4.2); slab(H1, F1, 'parquet');
  slab(L, F2, 'oak', 'plaster', 7.5); slab(K, F2, 'hexa', 'plaster', 7.5); slab(FR, F2, 'oak', 'plaster', 7.5); slab(BR, F2, 'oak', 'plaster', 7.5);
  HH.forEach(h => { slab(h, F2, 'oak', 'plaster', 4.2); slab(h, F3, 'deck', 'plaster', 7.5); }); [L, K, FR, BR].forEach(r => slab(r, F3, 'deck'));
  for (const [y0, y1] of [[4.18, 4.5], [7.48, 7.8]]) { box('paint', -.74, y0, -2.24, -.7, y1 - .003, 2.84, IV); box('paint', -1.8, y0, -2.24, -.7, y1 - .003, -2.2, IV); box('paint', -1.8, y0, 2.8, -.7, y1 - .003, 2.84, IV); box('paint', -1.87, y0, -2.24, -1.74, y1 + .02, 2.84, IV); }
  const disc = (y, m, n, col) => geo(m, new THREE.CircleGeometry(TR, 28).rotateX(n > 0 ? -Math.PI / 2 : Math.PI / 2).translate(TX, y, TZ), col, 4.6, 4.6);
  disc(F1 - .004, 'parquet', 1); disc(4.204, 'plaster', -1, '#eee6d3'); disc(F2 - .004, 'oak', 1); disc(7.504, 'plaster', -1, '#eee6d3'); disc(F3 + .006, 'oak', 1); disc(10.45, 'plaster', -1, '#2d4a5e');
  // ceiling medallions
  for (const [x, y, z] of [[3.5, 4.2, 2.6], [3.6, 4.2, -2.75], [-3.9, 4.2, 3], [.25, 4.2, 4], [3.5, 7.5, 2.6]]) for (const [r, d] of [[.55, .025], [.42, .045], [.2, .07]]) cyl('plaster', x, y - d, z, r, r, d, '#f4eddc', 32);

  stairs(); roof(); attic(); porch();
}
function stairs() {
  const fl = (y0, n, H, solidDown) => { const rs = H / n, rn = 5 / n; for (let i = 0; i < n; i++) { const y = y0 + (i + 1) * rs, z1 = 2.8 - i * rn, z0 = z1 - rn; box('wood', -1.72, y - .035, z0, -.64, y, z1 + .025, W2); box('paint', -1.72, y - rs, z1 - .02, -.7, y - .035, z1, IV);
      box('velvet', -1.55, y, z0, -.87, y + .008, z1 + .027, '#7a1f27'); box('velvet', -1.55, y - rs, z1 + .001, -.87, y, z1 + .012, '#7a1f27'); rod('brass', [-1.58, y - rs + .02, z1 + .018], [-.84, y - rs + .02, z1 + .018], .008, GOLD, 6);
      box('paint', -.76, solidDown ? y0 : y - rs - .28, z0, -.7, y - .035, z1, IV); if (solidDown && y - y0 > .7 && i % 3 == 1) box('wood', -.7, y0 + .3, z0 - rn, -.685, y - rs - .25, z1, W2); if (!solidDown) poly('plaster', [[-1.72, y - rs - .28, z1], [-.72, y - rs - .28, z1], [-.72, y - .28, z0], [-1.72, y - .28, z0]], [0, -1, -1], '#eee6d3');
      for (const k of [.25, .75]) baluster(-.73, y, z1 - k * rn, .84 + k * rs - rs * .5); }
    bar('wood', [-.73, y0 + rs + .86, 2.8], [-.73, y0 + H + .86, -2.2], .07, .06, W1); newel(-.73, y0, 2.86, 1.25); };
  fl(F1, 20, 3.6, true); fl(F2, 18, 3.3, false);
  box('paint', -1.74, F1, -2.24, -.7, 4.2, -2.2, IV); line(-1.8, -2.24, -.7, -2.24, F1, 4, .06); line(-.72, -2.2, -.72, 2.8, F1, 8.8, .05);
  const rail = (x0, z0, x1, z1, y) => { bar('wood', [x0, y + .92, z0], [x1, y + .92, z1], .07, .06, W1); const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / .14); for (let i = 1; i < n; i++) baluster(x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n, .9); };
  newel(-.73, F2, -2.24, 1.2); newel(-.73, F3, -2.24, 1.2); newel(-.73, F3, 2.86, 1.2); rail(-.73, -2.2, -.73, 2.8, F3); rail(-1.78, 2.86, -.73, 2.86, F3); line(-1.8, 2.86, -.7, 2.86, F3, 8.8, .05); newel(-1.72, F3, 2.86, 1.2);
}
export function baluster(x, y, z, h, col = IV) { lathe('paint', x, y, z, [[.016, 0], [.016, h * .1], [.022, h * .12], [.013, h * .2], [.024, h * .42], [.012, h * .72], [.02, h * .78], [.013, h * .84], [.013, h]], col, 7); }
function newel(x, y, z, h) { cbox('wood', x, y, z, .13, h - .12, .13, W1); cbox('wood', x, y + h - .12, z, .17, .05, .17, W1); cbox('wood', x, y, z, .17, .18, .17, W1); ball('wood', x, y + h + .02, z, .075, .085, .075, W1, 12); }

function roof() {
  // each slope is a grid; triangles that would run through the turret or the front gable are left out
  const slope = (f, len, nu, nv, cut) => { const P = (i, j) => { const d = 6 * j / nv, hw = len / 2 - d, u = -hw + 2 * hw * i / nu; return [...f(u, d), u, d]; };
    const gone = p => { const [x, , z] = p; return inTurret(x, z, TR - .06) || (z > 0 && gabY(x) > p[1] + .1 && Math.abs(x + 3.5) < 2.2); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; for (const t of [[0, 1, 2], [0, 2, 3]]) { const p = t.map(k => q[k]); if (cut && p.some(gone)) continue; if (Math.abs(p[1][3] - p[0][3]) + Math.abs(p[2][3] - p[0][3]) < 1e-6) continue; const n = f.n; poly('slate', p.map(a => a.slice(0, 3)), n, 0xffffff, p.map(a => [a[3], a[4] * 1.487])); poly('rafter', p.map(a => [a[0], a[1] - .16, a[2]]), n.map(c => -c), '#e6cba4', p.map(a => [a[3], a[4] * 1.487])); } } };
  const mk = (f, n) => { f.n = n; return f; };
  slope(mk((u, d) => [u, 7.6 + 1.1 * d, 6 - d], [0, 1, 1.1]), 13, 110, 60, true); slope(mk((u, d) => [6.5 - d, 7.6 + 1.1 * d, u], [1.1, 1, 0]), 12, 100, 60, true);
  slope(mk((u, d) => [u, 7.6 + 1.1 * d, d - 6], [0, 1, -1.1]), 13, 1, 1); slope(mk((u, d) => [d - 6.5, 7.6 + 1.1 * d, u], [-1.1, 1, 0]), 12, 1, 1);
  // gutters, hip caps, iron cresting on the ridge
  bar('paint', [-6.55, 7.58, 6.04], [3.5, 7.58, 6.04], .1, .12, PLUM); bar('paint', [-6.55, 7.58, -6.04], [6.55, 7.58, -6.04], .1, .12, PLUM); bar('paint', [-6.54, 7.58, 6], [-6.54, 7.58, -6], .1, .12, PLUM); bar('paint', [6.54, 7.58, 3], [6.54, 7.58, -6], .1, .12, PLUM);
  for (const [x, z] of [[-1, 1], [-1, -1], [1, -1]]) bar('iron', [x * 6.5, 7.64, z * 6], [x * .5, 14.24, 0], .13, .07, '#4c5663'); bar('iron', [3.35, 11.1, 2.85], [.5, 14.24, 0], .13, .07, '#4c5663');
  bar('iron', [-.6, 14.24, 0], [.6, 14.24, 0], .1, .1, '#4c5663'); for (let i = 0; i < 7; i++) { const x = -.54 + i * .18; rod('iron', [x, 14.24, 0], [x, 14.62, 0], .013, '#2f3338', 5); ball('iron', x, 14.64, 0, .03, .045, .03, '#2f3338', 6); geo('iron', new THREE.TorusGeometry(.075, .01, 4, 10).translate(x + .09, 14.4, 0), '#2f3338'); } bar('iron', [-.6, 14.52, 0], [.6, 14.52, 0], .015, .015, '#2f3338');
  // turret cone with a flared skirt
  const pr = [[2.98, 10.38], [2.72, 10.62], [2.42, 11.05], [1.95, 12.0], [1.35, 13.4], [.72, 15.0], [.12, 16.6]]; lathe('slate', TX, 0, TZ, pr, 0xffffff, 40, 13.2, 7.2);
  geo('paint', new THREE.RingGeometry(TR, 2.98, 40).rotateX(Math.PI / 2).translate(TX, 10.4, TZ), IV); for (let i = 0; i < 26; i++) { const a = i / 26 * 360; at(TX + (TR + .2) * Math.sin(a * Math.PI / 180), 10.4, TZ + (TR + .2) * Math.cos(a * Math.PI / 180), a, () => { box('paint', -.045, -.1, 0, .045, 0, .4, PLUM); box('paint', -.04, -.26, 0, .04, -.1, .2, IV); }); }
  lathe('brass', TX, 16.5, TZ, [[.17, 0], [.2, .1], [.07, .2], [.16, .36], [.16, .46], [.05, .58], [.035, .9], [.075, .98], [.02, 1.08], [.012, 1.7], [0, 1.75]], GOLD, 14); rod('brass', [TX - .4, 17.75, TZ], [TX + .4, 17.75, TZ], .012, GOLD); at(TX, 17.75, TZ, 0, () => { flat('brass', [[.3, -.1], [.52, 0], [.3, .1]], 0, 1, GOLD); flat('brass', [[.3, -.1], [.52, 0], [.3, .1]], -.004, -1, GOLD); });
  // front gable
  const s = (x, y, z) => [x, y, z];
  for (const e of [-1, 1]) { const ex = -3.5 + e * 2.25, y0 = 10.35 - 1.25 * 2.25, uv = [[0, 0], [2.65, 0], [2.65, 3.6], [0, 3.6]]; poly('slate', [s(ex, y0, 6.2), s(ex, y0, 6), s(-3.5, 10.35, 3.5), s(-3.5, 10.35, 6.2)], [e * 1.25, 1, 0], 0xffffff, [[0, 0], [.2, 0], [2.7, 3.6], [0, 3.6]]); poly('rafter', [s(ex, y0 - .1, 6.18), s(ex, y0 - .1, 5.9), s(-3.5, 10.22, 3.3), s(-3.5, 10.22, 6.18)], [-e * 1.25, -1, 0], '#d8c7a4', uv);
    bar('paint', [ex, y0 - .08, 6.2], [-3.5 + e * .02, 10.27, 6.2], .07, .26, IV); bar('paint', [ex, y0 + .03, 6.24], [-3.5, 10.38, 6.24], .06, .06, PLUM);
    for (let i = 1; i < 12; i++) { const t = i / 12, x = ex + (-3.5 - ex) * t, y = y0 - .24 + (10.35 - y0) * t; geo('paint', new THREE.CylinderGeometry(.095, .095, .03, 12).rotateX(Math.PI / 2).translate(x, y, 6.19), IV); geo('paint', new THREE.CylinderGeometry(.04, .04, .045, 8).rotateX(Math.PI / 2).translate(x, y, 6.19), PLUM); } }
  bar('iron', [-3.5, 10.37, 6.22], [-3.5, 10.37, 3.4], .12, .07, '#4c5663'); lathe('paint', -3.5, 10.35, 6.2, [[.05, 0], [.09, .08], [.04, .16], [.08, .3], [.03, .42], [.012, .75], [0, .78]], PLUM, 10);
  const wx = .42, wh = [[-3.5 - wx, 8.45], [-3.5 - wx, 9.5], [-3.5 + wx, 9.5], [-3.5 + wx, 8.45]]; flat('scale', [[-5.75, 7.5], [-1.25, 7.5], [-3.5, 10.3]], 5.65, 1, PLUM, [wh]); flat('plaster', [[-5.6, 7.5], [-1.4, 7.5], [-3.5, 10.2]], 5.35, -1, '#e6dcc4', [wh]);
  at(-3.5, 0, 5.5, 180, () => { for (const e of [-1, 1]) poly('paint', [[e * wx, 8.45, -.15], [e * wx, 8.45, .15], [e * wx, 9.5, .15], [e * wx, 9.5, -.15]], [-e, 0, 0], IV); poly('paint', [[-wx, 9.5, -.15], [wx, 9.5, -.15], [wx, 9.5, .15], [-wx, 9.5, .15]], [0, -1, 0], IV); windowUnit(wx * 2, 8.45, 9.5, .15, { st: 1, plain: 1 }); });
  for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; bar('paint', [-3.5, 9.78, 6.12], [-3.5 + Math.cos(a) * .36, 9.78 + Math.sin(a) * .36, 6.12], .03, .035, IV); } bar('paint', [-3.98, 9.74, 6.12], [-3.02, 9.74, 6.12], .06, .07, IV);
  // chimneys
  for (const [x, z] of [[6.42, 1.4], [-6.42, 3]]) { cbox('brick', x, 0, z, .62, 7.4, 1.7); for (let i = 0; i < 5; i++) cbox('brick', x, 7.4 + i * .1, z, .62, .1, 1.6 - i * .12); cbox('brick', x, 7.9, z, .62, 6.9, 1); cbox('brick', x, 14.5, z, .76, .12, 1.14); cbox('brick', x, 14.62, z, .88, .16, 1.26); cbox('stone', x, 14.78, z, .8, .08, 1.18); for (const d of [-.25, .25]) lathe('brick', x, 14.86, z + d, [[.13, 0], [.1, .1], [.1, .42], [.14, .46], [.14, .52], [.08, .52]], '#d08a62', 12); solid(x - .4, z - .9, x + .4, z + .9, 0, 7); }
}
function attic() {
  // knee walls, gable nook, turret top room
  const k = (x0, z0, x1, z1) => { at(0, 0, 0, 0, () => { const n = z0 == z1 ? [0, 0, -Math.sign(z0)] : [-Math.sign(x0), 0, 0]; poly('beadb', [[x0, F3, z0], [x1, F3, z1], [x1, 9.12, z1], [x0, 9.12, z0]], n, '#d9c9a4'); }); line(x0, z0, x1, z1, F3, 9.3, .05); };
  k(-5, -4.5, 5, -4.5); k(-5, -4.5, -5, 4.5); k(5, -4.5, 5, 2.85); k(-5, 4.5, -4.4, 4.5); k(-2.6, 4.5, 3.35, 4.5); line(-4.4, 4.5, -4.4, 5.4, F3, 9.4, .03); line(-2.6, 4.5, -2.6, 5.4, F3, 9.4, .03); line(-4.4, 5.35, -2.6, 5.35, F3, 9.4, .05);
  for (const e of [-1, 1]) poly('beadb', [[-3.5 + e * .9, F3, 4.5], [-3.5 + e * .9, F3, 5.4], [-3.5 + e * .9, 9.1, 5.4], [-3.5 + e * .9, 9.1, 4.5]], [-e, 0, 0], '#d9c9a4');
  for (const x of [-3, -1, 1, 3]) for (const e of [-1, 1]) { const z = Math.max(.05, Math.abs(x) - .5), Y = q => 7.6 + 1.1 * (6 - q) - .27; if (!(e > 0 && x != -1 && x != 1)) bar('wood', [x, Y(4.45), e * 4.45], [x, Y(z), e * z], .1, .16, W2); }
  for (const z of [-2.6, .4, 2]) bar('wood', [-6.5 + (10.9 - 7.6) / 1.1, 10.75, z], [6.5 - (10.9 - 7.6) / 1.1, 10.75, z], .14, .2, W2);
  for (let i = 0; i < 14; i++) { const inn = i >= 10, open = i == 11 || i == 12; wall(turPts[i], turPts[(i + 1) % 14], F3, 10.45, .24, inn ? 'beadb' : 'scale', 'beadb', inn ? '#d9c9a4' : PLUM, '#d8e0d2', open ? [{ k: 'open', w: Math.hypot(turPts[i + 1 > 13 ? 0 : i + 1][0] - turPts[i][0], turPts[(i + 1) % 14][1] - turPts[i][1]) - .02, y0: F3, y1: 10.05 }] : i % 2 && !inn ? [W(undefined, null, { w: .66, f: F3, lo: .75, hi: 2.1, st: 1, plain: 1 })] : [], { cy: 10.45, bare: open }); }
}
function porch() {
  const x0 = -1.75, x1 = 3.4; box('deck', x0, .7, 5.6, x1, .82, 8.05); box('paint', x0, .55, 7.98, x1, .72, 8.02, IV); box('paint', x0, .55, 5.6, x0 + .04, .72, 8, IV);
  for (let x = x0 + .02; x < x1; x += .16) if (x < -1.5 || x > .9) { bar('paint', [x, 0, 7.96], [x + .5 > x1 ? x1 : x + .5, x + .5 > x1 ? .55 * (x1 - x) / .5 : .55, 7.96], .02, .03, IV); bar('paint', [x + .5 > x1 ? x1 : x + .5, 0, 7.93], [x, .55, 7.93], .02, .03, IV); } box('iron', x0 + .06, 0, 5.7, x1, .55, 7.9, '#1d1f1f');
  for (let i = 0; i < 5; i++) { const y = .82 - (i + 1) * .164 + .02, z = 8.05 + i * .29; box('deck', -1.5, y - .04, z - .03, .9, y, z + .31, 0xffffff); box('paint', -1.45, 0, z, .85, y - .04, z + .26, IV); }
  const post = (x, z, h = 2.98, y = .82) => { cbox('paint', x, y, z, .17, .95, .17, IV); cbox('paint', x, y, z, .21, .14, .21, PLUM); lathe('paint', x, y + .95, z, [[.08, 0], [.095, .04], [.05, .1], [.085, .3], [.055, .75], [.05, 1.05], [.085, 1.12], [.05, 1.2]], IV, 14); cbox('paint', x, y + 2.1, z, .15, h - 2.1, .15, IV); cbox('paint', x, y + 2.05, z, .19, .07, .19, PLUM); solidPost(x, z); };
  const xs = [-1.5, .9, 2.1, 3.25]; xs.forEach(x => post(x, 7.85)); post(-1.62, 5.82); post(3.2, 6.55);
  const rail = (a, b, y = .82, m = .8) => { for (const h of [.12, m]) bar('paint', [a[0], y + h, a[1]], [b[0], y + h, b[1]], .07, .06, h > .5 ? PLUM : IV); const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .125); for (let i = 1; i < n; i++) at(0, .12, 0, 0, () => baluster(a[0] + (b[0] - a[0]) * i / n, y, a[1] + (b[1] - a[1]) * i / n, m - .12)); line(a[0], a[1], b[0], b[1], 0, y + 1, .05); };
  rail([.9, 7.85], [2.1, 7.85]); rail([2.1, 7.85], [3.25, 7.85]); rail([-1.62, 5.82], [-1.56, 7.85]); rail([3.22, 6.55], [3.25, 7.85]);
  // spindle frieze and brackets
  const fr = (a, b) => { const y = 3.8; for (const h of [-.06, -.38]) bar('paint', [a[0], y + h, a[1]], [b[0], y + h, b[1]], .06, .05, h > -.1 ? IV : PLUM); const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / .09); for (let i = 1; i < n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; lathe('paint', x, y - .36, z, [[.01, 0], [.01, .06], [.022, .15], [.01, .24], [.01, .3]], IV, 6); }
    for (const [p, q] of [[a, b], [b, a]]) { const d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; let o = null; for (let i = 0; i <= 8; i++) { const t = i / 8 * Math.PI / 2, u = .5 * (1 - Math.cos(t)), v = .5 * Math.sin(t), c = [p[0] + d[0] * u, 2.92 + v, p[1] + d[1] * u]; if (o) bar('paint', o, c, .045, .05, IV); o = c; } bar('paint', [p[0], 3.4, p[1]], [p[0] + d[0] * .15, 3.27, p[1] + d[1] * .15], .03, .03, PLUM); } };
  fr([-1.5, 7.85], [.9, 7.85]); fr([.9, 7.85], [2.1, 7.85]); fr([2.1, 7.85], [3.25, 7.85]); fr([-1.62, 5.82], [-1.5, 7.85]); fr([3.2, 6.55], [3.25, 7.85]);
  box('paint', x0 - .1, 3.8, 7.7, x1 + .05, 4.0, 8.0, IV); box('paint', x0 - .1, 3.8, 5.6, x0 + .15, 4.0, 7.8, IV); box('paint', x1 - .2, 3.8, 6.4, x1 + .05, 4.0, 7.8, IV);
  poly('beadb', [[x0, 3.84, 5.6], [x1, 3.84, 5.6], [x1, 3.84, 7.8], [x0, 3.84, 7.8]], [0, -1, 0], '#a9cdd6');
  poly('slate', [[x0 - .3, 3.98, 8.3], [x1 + .2, 3.98, 8.3], [x1 + .2, 4.72, 5.6], [x0 - .3, 4.72, 5.6]], [0, 1, .3], 0xffffff, [[0, 0], [5.6, 0], [5.6, 2.8], [0, 2.8]]); poly('paint', [[x0 - .3, 3.97, 8.28], [x1 + .2, 3.97, 8.28], [x1 + .2, 3.97, 5.6], [x0 - .3, 3.97, 5.6]], [0, -1, 0], IV); for (const x of [x0 - .28, x1 + .18]) poly('paint', [[x, 3.97, 8.28], [x, 3.97, 5.6], [x, 4.7, 5.6]], [Math.sign(x), 0, 0], IV); bar('paint', [x0 - .32, 3.98, 8.31], [x1 + .22, 3.98, 8.31], .06, .1, PLUM);
  // little pediment over the steps
  flat('scale', [[-1.6, 4.0], [1, 4.0], [-.3, 5.02]], 8.2, 1, PLUM); for (const e of [-1, 1]) { poly('slate', [[-.3 + e * 1.5, 3.95, 8.42], [-.3, 5.12, 8.42], [-.3, 5.12, 5.6], [-.3 + e * 1.5, 3.95, 5.6]], [e, 1.2, 0], 0xffffff, [[0, 0], [0, 1.9], [2.8, 1.9], [2.8, 0]]); bar('paint', [-.3 + e * 1.5, 3.92, 8.4], [-.3, 5.07, 8.4], .06, .14, IV); } geo('paint', new THREE.CylinderGeometry(.24, .24, .05, 20).rotateX(Math.PI / 2).translate(-.3, 4.38, 8.22), IV); for (let i = 0; i < 8; i++) { const a = i * .785; ball('paint', -.3 + Math.cos(a) * .14, 4.38 + Math.sin(a) * .14, 8.25, .05, .05, .02, PLUM, 6); }
  // porch lantern, swing, mat, chairs
  rod('iron', [-.3, 3.84, 6.8], [-.3, 3.45, 6.8], .008, '#222'); lantern(-.3, 3.12, 6.8); lamp(-.3, 3.2, 6.8, .8); cbox('velvet', -.3, .82, 6.05, 1, .02, .55, '#6b4a2c');
  at(2.3, .82, 6.4, 0, () => { for (const [x, z, r] of [[-.6, 0, 12], [.4, .1, -16]]) at(x, 0, z, r, () => { place('Rockingchair_01', 0, -.1, 0, 0, 1); solid(-.35, -.35, .35, .48, 0, 1); }); });
  // back stoop
  box('deck', -.6, .7, -7, 1.1, .82, -5.6); box('stone', -.55, 0, -6.95, 1.05, .7, -5.6); for (let i = 0; i < 4; i++) box('stone', -.5, 0, -7.3 - i * .3, 1, .64 - i * .17, -6.95 - i * .3);
}
function solidPost(x, z) { solid(x - .1, z - .1, x + .1, z + .1, 0, 3); }
function lantern(x, y, z) { cbox('iron', x, y + .27, z, .2, .03, .2, '#222'); lathe('iron', x, y + .3, z, [[.13, 0], [.02, .1]], '#222', 4); cbox('iron', x, y, z, .16, .02, .16, '#222'); cbox('bulb', x, y + .05, z, .06, .14, .06, '#ffd79a'); for (const a of [-1, 1]) for (const b of [-1, 1]) rod('iron', [x + a * .07, y, z + b * .07], [x + a * .09, y + .28, z + b * .09], .007, '#222', 4); }
function rocker(x, z, r) { at(x, 0, z, r, () => { for (const e of [-1, 1]) { let o; for (let i = 0; i <= 8; i++) { const t = (i / 8 - .45) * 1.1, c = [e * .27, .04 + t * t * .3, t]; if (o) bar('paint', o, c, .035, .035, IV); o = c; } rod('paint', [e * .27, .06, .22], [e * .27, .66, .24], .02, IV); rod('paint', [e * .25, .08, -.2], [e * .23, 1.2, -.38], .02, IV); box('paint', e * .27 - .035, .64, -.26, e * .27 + .035, .67, .28, IV); } box('wood', -.27, .4, -.24, .27, .44, .27, W2); for (let i = 0; i < 6; i++) rod('paint', [-.18 + i * .072, .44, -.24], [-.17 + i * .068, 1.12, -.37], .012, IV, 5); bar('paint', [-.27, 1.16, -.375], [.27, 1.16, -.375], .04, .14, IV); solid(-.32, -.4, .32, .4, 0, 1); }); }
export { IV, PLUM, W1, W2, GOLD, SAGE, OCH, TEAL, lamp, lantern };
