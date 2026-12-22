// sun.js: what the light is worked out for. The bake (bake.c) and the game (js/victorian.js, by victorian.json) share it.
// The light on every point of a grid through the house: from an even white sky, from a white sun at each of these places,
// and from the lamps. The game adds them up by the sky's and the sun's colour at the time, so one bake serves every
// hour, season and weather.
export const LAT = 34.57;
// the house as it stands in the game: world x = X0 - hz, world z = Z0 + hx (a quarter turn, never mirrored)
export const PLACE = { x: 148.7, z: 591.5, yaw: -Math.PI / 2 };
export const GRID = { min: [-8.5, -.2, -8.5], step: .25, n: [72, 64, 74] };
export const BOOST = { clap: 1.25, scale: 1.25, wood: 1.5, plaster: 1.1, deck: 1.1, velvet: 1.38, linen: 1.17 };
// the sun over the island at hours h from its noon with declination d: world x east, y up, z south
const sun = (d, h) => { const r = Math.PI / 180, la = LAT * r, de = d * r, H = h * 15 * r; return [-Math.cos(de) * Math.sin(H), Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H), Math.sin(la) * Math.cos(de) * Math.cos(H) - Math.cos(la) * Math.sin(de)]; };
export const SUNS = [];
for (const [season, d, hs] of [['winter', -18, [-4.3, -2.3, 0, 2.3, 4.3]], ['summer', 16, [-5.8, -3, 0, 3, 5.8]]])
  hs.forEach((h, i) => { const w = sun(d, h), l = Math.hypot(...w); w.forEach((v, k) => w[k] = v / l); SUNS.push({ id: season[0] + i, season, az: Math.atan2(w[0], w[2]), world: w, house: [w[2], w[1], -w[0]] }); });
