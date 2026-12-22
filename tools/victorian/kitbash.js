// kitbash.js: the small geometry toolkit. Everything static is appended to one big mesh per material,
// so the whole house is a couple of dozen draw calls. A "current transform" lets furniture be built around 0,0,0.
import * as THREE from 'three';
export const batches = {};      // material name -> arrays
export const placed = [];      // scanned models: name + where they stand
let grainAt = 0;
export const solids = [];       // things you bump into: {t:'s'} a thick line (walls) or {t:'b'} a box (furniture)
let M = new THREE.Matrix4(); const stack = [];
const v = new THREE.Vector3(), nn = new THREE.Vector3(), C = new THREE.Color(), N3 = new THREE.Matrix3();
export function at(x, y, z, rot, fn) { stack.push(M.clone()); M.multiply(new THREE.Matrix4().makeRotationY((rot || 0) * Math.PI / 180).setPosition(x, y, z)); fn(); M = stack.pop(); }
export function tilt(x, y, z, axis, deg, fn) { stack.push(M.clone()); M.multiply(new THREE.Matrix4()['makeRotation' + axis](deg * Math.PI / 180).setPosition(x, y, z)); fn(); M = stack.pop(); }
export const world = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(M);
let target = batches;
export function into(obj, fn) { const o = target, m = M; target = obj; M = new THREE.Matrix4(); fn(); target = o; M = m; return obj; }
const bat = m => target[m] || (target[m] = { p: [], n: [], u: [], c: [], i: [] });
// polygon (3 or 4+ points, convex) with a wanted normal; uv in metres unless given
export function poly(mat, pts, n, col = 0xffffff, uvs) {
  const b = bat(mat), k = b.p.length / 3; C.set(col); N3.getNormalMatrix(M);
  const a = pts[0], e1 = new THREE.Vector3(...pts[1]).sub(v.set(...a)), e2 = new THREE.Vector3(...pts[2]).sub(v.set(...a));
  const cr = new THREE.Vector3().crossVectors(e1, e2), N = n ? new THREE.Vector3(...n) : cr.clone().normalize();
  const flip = cr.dot(N) < 0; N.normalize();
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const GR = !uvs && (mat == 'wood' || mat == 'paint'), g0 = GR ? (grainAt = (grainAt + .377) % 7) : 0; if (GR) for (const q of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i]); hi[i] = Math.max(hi[i], q[i]); }
  const ax = Math.abs(N.x), ay = Math.abs(N.y), az = Math.abs(N.z);
  pts.forEach((q, i) => {
    v.set(...q).applyMatrix4(M); b.p.push(v.x, v.y, v.z); nn.copy(N).applyMatrix3(N3).normalize(); b.n.push(nn.x, nn.y, nn.z);
    if (uvs) b.u.push(...uvs[i]); else if (ay > ax && ay > az) b.u.push(q[0], q[2]); else if (ax > az) b.u.push(q[2], q[1]); else b.u.push(q[0], q[1]);
    if (GR) { const L = b.u.length, d = ay > ax && ay > az ? [0, 2] : ax > az ? [2, 1] : [0, 1]; if (hi[d[0]] - lo[d[0]] > hi[d[1]] - lo[d[1]]) { const t = b.u[L - 1]; b.u[L - 1] = b.u[L - 2]; b.u[L - 2] = t; } b.u[L - 1] += g0; b.u[L - 2] += g0 * 1.7; } // grain runs along the board
    b.c.push(C.r, C.g, C.b);
  });
  for (let i = 1; i < pts.length - 1; i++) flip ? b.i.push(k, k + i + 1, k + i) : b.i.push(k, k + i, k + i + 1);
}
export function box(mat, x0, y0, z0, x1, y1, z1, col) {
  poly(mat, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], col); poly(mat, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], col);
  poly(mat, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], col); poly(mat, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], col);
  poly(mat, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], col); poly(mat, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], col);
}
export const cbox = (mat, x, y, z, w, h, d, col) => box(mat, x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, col); // centred in x,z; sits on y
export function geo(mat, g, col = 0xffffff, su = 1, sv = 1) {
  const b = bat(mat), k = b.p.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; C.set(col); N3.getNormalMatrix(M);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(M); b.p.push(v.x, v.y, v.z); nn.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); b.n.push(nn.x, nn.y, nn.z);
    b.u.push(U ? U.getX(i) * su : 0, U ? U.getY(i) * sv : 0); b.c.push(C.r, C.g, C.b);
  }
  if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(k + g.index.getX(i)); else for (let i = 0; i < P.count; i++) b.i.push(k + i);
}
export function cyl(mat, x, y, z, r0, r1, h, col, seg = 14) { geo(mat, new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z), col, 2 * Math.PI * Math.max(r0, r1), h); }
export function ball(mat, x, y, z, rx, ry, rz, col, s = 14) { geo(mat, new THREE.SphereGeometry(1, s, Math.ceil(s * .7)).scale(rx, ry ?? rx, rz ?? rx).translate(x, y, z), col); }
export function lathe(mat, x, y, z, prof, col, seg = 12, su = 1, sv = 1) { geo(mat, new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), seg).translate(x, y, z), col, su, sv); }
export function rod(mat, a, b, r, col, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  geo(mat, new THREE.CylinderGeometry(r, r, L, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), col);
}
// a square bar between two points (handrails, rafters, bargeboards)
export function bar(mat, a, b, w, h, col) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), g = new THREE.BoxGeometry(w, h, L);
  g.applyMatrix4(new THREE.Matrix4().lookAt(B, A, new THREE.Vector3(0, 1, 0))).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); geo(mat, g, col, L > 1 ? L : 1, 1);
}
export function flat(mat, pts2, z, n, col, holes = []) { // polygon with holes in the local x,y plane at z
  const s = new THREE.Shape(pts2.map(p => new THREE.Vector2(...p))); holes.forEach(h => s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p)))));
  const g = new THREE.ShapeGeometry(s); if (n < 0) { const N = g.attributes.normal, I = g.index.array; for (let i = 0; i < N.count; i++) N.setZ(i, -1); for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } }
  g.translate(0, 0, z); geo(mat, g, col);
}
export function place(name, x, y, z, rot = 0, s = 1) { at(x, y, z, rot, () => placed.push({ name, m: M.clone().scale(new THREE.Vector3(s, s, s)).elements.slice() })); }
export function solid(x0, z0, x1, z1, y0 = 0, y1 = 1.8) { // furniture footprint in local coordinates
  const a = world(x0, y0, z0), b = world(x1, y1, z1); solids.push({ t: 'b', x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), y0: a.y, y1: b.y });
}
export const line = (ax, az, bx, bz, y0, y1, r = .08) => { const s = { t: 's', ax, az, bx, bz, y0, y1, r }; solids.push(s); return s; };
export function meshOf(b, mat) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); return new THREE.Mesh(g, mat);
}
