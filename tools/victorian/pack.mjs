// pack.mjs: the traced light as the bytes the game reads. Each source is a grid of points, 6 bytes a point: the light's
// colour as (value / peak) ^ 1/4, then the way it mostly comes from as 128 + 127 d. open.bin: how much open sky a point
// outdoors has round it (0 to 255), and how much of the lamps' light. Points just across a wall are filled from this side,
// so a surface never picks up the light of the other. Peaks and names go in light.json.
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { GRID, SUNS } from './sun.js';
export function packLight(TMP, OUT, mask) {
  const [X, Y, Z] = GRID.n, n = X * Y * Z, NS = SUNS.length + 2, rd = f => { const b = fs.readFileSync(path.join(TMP, f)); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); }, P = rd('probes.f32'), O = rd('open.f32');
  const nb = [1, -1, X, -X, X * Y, -X * Y], spread = (get, w, own, times) => { // own: 1 where the value is good; grown outward a point at a time
    const ok = Uint8Array.from(own); for (let it = 0; it < times; it++) { const todo = []; for (let i = 0; i < n; i++) if (!ok[i]) { const s = new Float32Array(w); let c = 0; for (const d of nb) { const j = i + d; if (j < 0 || j >= n || !ok[j]) continue; c++; for (let k = 0; k < w; k++) s[k] += get[j * w + k]; } if (c) todo.push([i, s.map(x => x / c)]); } for (const [i, s] of todo) { get.set(s, i * w); ok[i] = 1; } } return ok; };
  const info = { format: 'island-victorian-light/1', n: GRID.n, src: [] }, ids = ['sky', ...SUNS.map(s => s.id), 'lamps']; let tot = 0; const write = (f, b) => { const z = zlib.gzipSync(b, { level: 9 }); fs.writeFileSync(path.join(OUT, f), z); tot += z.length; };
  let r = 1; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  const lampOut = new Float32Array(n); for (let i = 0; i < n; i++) if (!mask[i]) lampOut[i] = P[(i * NS + NS - 1) * 6] * .5 + P[(i * NS + NS - 1) * 6 + 1] * .5;
  for (let s = 0; s < NS; s++) { const a = new Float32Array(n * 6); for (let i = 0; i < n; i++) if (mask[i]) for (let k = 0; k < 6; k++) a[i * 6 + k] = P[(i * NS + s) * 6 + k]; const ok = spread(a, 6, mask, 2);
    const l = []; for (let i = 0; i < n; i++) if (ok[i]) l.push(Math.max(a[i * 6], a[i * 6 + 1], a[i * 6 + 2])); l.sort((x, y) => x - y); const m = l[Math.floor(l.length * .9995)] || 1, b = Buffer.alloc(n * 6); // planes: r, g, b, x, y, z one after another
    for (let i = 0; i < n; i++) if (ok[i]) { const y = a[i * 6] * .3 + a[i * 6 + 1] * .6 + a[i * 6 + 2] * .1 + 1e-9; for (let k = 0; k < 3; k++) { b[k * n + i] = Math.min(255, Math.max(0, a[i * 6 + k] / m)) ** .25 * 255 + rnd() > 255 ? 255 : Math.min(1, Math.max(0, a[i * 6 + k] / m)) ** .25 * 255 + rnd() * .99; b[(3 + k) * n + i] = Math.max(0, Math.min(255, Math.round((Math.max(-1, Math.min(1, a[i * 6 + 3 + k] / y)) * 127 + 128) / 4) * 4)); } } else for (let k = 3; k < 6; k++) b[k * n + i] = 128;
    write(`light_${ids[s]}.bin.gz`, b); info.src.push({ id: ids[s], peak: +m.toPrecision(4) }); }
  const o = new Float32Array(n * 2); for (let i = 0; i < n; i++) if (!mask[i]) { o[i * 2] = O[i]; o[i * 2 + 1] = lampOut[i]; } spread(o, 2, Uint8Array.from(mask, (x, i) => !x && O[i] > .03 ? 1 : 0), 3); // (not from inside a wall or a roof)
  let lm = 0; const L = []; for (let i = 0; i < n; i++) if (o[i * 2 + 1] > 0) L.push(o[i * 2 + 1]); L.sort((a, b) => a - b); lm = L[Math.floor(L.length * .999)] || 1;
  const b = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) { b[i] = Math.min(255, o[i * 2] * 255); b[n + i] = Math.min(1, Math.max(0, o[i * 2 + 1] / lm)) ** .5 * 255; } write('light_open.bin.gz', b); info.lampOut = +lm.toPrecision(4);
  fs.writeFileSync(path.join(OUT, 'light.json'), JSON.stringify(info)); console.log('light:', (tot / 1048576).toFixed(1), 'MB', JSON.stringify(info.src)); }
