/* Human Forge sequences: a timeline of tracks, played in any game (three.js, Babylon.js, anything: no engine code here).
 * Made in Human Forge's timeline editor (the Scene tab's Timeline, or sequencer.html for any game), saved as .json.
 * Classic script: sets window.HFSequence. ES module: import './human-forge-sequence.js' then use globalThis.HFSequence.
 *
 * A sequence:
 *   { format: 'hf-sequence', version: 1, name, length (s), fps, markers: [{ t, name }],
 *     actors: [{ id, name, kind, mute?, tracks: [
 *       { id, type: 'keys',   prop: 'position.x', keys:  [{ t, v, ease }], angle?, base? },   // values over time
 *       { id, type: 'clips',  prop: 'task',       items: [{ t, d, name, args? }] },            // something done from t for d seconds
 *       { id, type: 'events', prop: 'cue',        items: [{ t, name, args? }] } ] }] }        // something that happens at t
 *   A key's v is a number, an array of numbers (a point, a colour), or a string / true / false (those hold until the
 *   next key). A key's ease is how it goes on to the next key: 'linear' (the default), 'smooth', 'in', 'out', 'step'.
 *   angle: true on a track turns the short way round (degrees). base: the value before the first key (else the first key's).
 *
 * Playing it in a game:
 *   const player = HFSequence.player(seq, {
 *     actor: (id, actor) => scene.getObjectByName(id),         // what each actor drives (default: nothing)
 *     set: (obj, prop, v, actor) => {},                        // optional: a keyed value (default: obj's own dotted
 *                                                              //   path, so 'position.x' or 'intensity' just works)
 *     clip: (obj, item, local, actor, track) => {},            // each frame a clip covers (local: seconds into it)
 *     clipStart: (obj, item, actor) => {}, clipEnd: (obj, item, actor) => {},
 *     cues: { spawn: (args, obj, actor, item) => {}, roar: () => {} },   // events by name ...
 *     event: (obj, item, actor) => {},                         // ... or all of them here
 *     marker: (m) => {}, end: () => {},
 *   });
 *   player.play(); every frame: player.update(dt); player.seek(12.5); player.pause(); player.t; player.loop = true;
 *   HFSequence.state(seq, t) is every actor's values and clips at t, for a game that would rather read than be driven.
 *
 * Previewing in the editor: a game that calls HFSequence.remote(player) (or remote(handlers)) is driven live by
 * sequencer.html when the editor opens it in its preview frame, and may answer with its schema (what actors, values
 * and cues it has) through remote(player, { schema }).
 */
(function (root) {
  'use strict';
  const VERSION = '1.0.0';

  const EASE = {
    linear: (k) => k,
    step: () => 0,
    smooth: (k) => k * k * (3 - 2 * k),
    in: (k) => k * k * k,
    out: (k) => 1 - Math.pow(1 - k, 3),
  };
  const isNum = (v) => typeof v === 'number';
  const isVec = (v) => Array.isArray(v) && v.every(isNum);
  const wrap = (d) => ((d % 360) + 540) % 360 - 180;

  function lerp(a, b, k, angle) {
    if (isNum(a) && isNum(b)) return angle ? a + wrap(b - a) * k : a + (b - a) * k;
    if (isVec(a) && isVec(b) && a.length === b.length) return a.map((x, i) => (angle ? x + wrap(b[i] - x) * k : x + (b[i] - x) * k));
    return k >= 1 ? b : a;  // strings, true/false and anything else hold until the next key
  }
  const clone = (v) => (Array.isArray(v) ? v.slice() : v);
  const byT = (a, b) => a.t - b.t;

  // a keys track's value at t
  function sample(track, t) {
    const K = track.keys || [];
    if (!K.length) return track.base;
    if (t < K[0].t) return clone(track.base !== undefined ? track.base : K[0].v);
    // the last key at or before t (keys are kept in time order; a binary search for long tracks)
    let lo = 0, hi = K.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (K[m].t <= t) lo = m; else hi = m - 1; }
    const a = K[lo], b = K[lo + 1];
    if (!b) return clone(a.v);
    const span = b.t - a.t; if (span <= 0) return clone(b.v);
    const k = (EASE[a.ease] || EASE.linear)((t - a.t) / span);
    return lerp(a.v, b.v, k, track.angle);
  }
  // the clip a clips track is in at t (the latest one started, if they overlap), and how far into it
  function clipAt(track, t) {
    let on = null;
    for (const it of track.items || []) if (it.t <= t && t < it.t + (it.d || 0) && (!on || it.t >= on.t)) on = it;
    return on ? { item: on, local: t - on.t, k: on.d ? (t - on.t) / on.d : 0 } : null;
  }
  // a keys track's speed at t (per second), for things that walk when their place changes
  function rate(track, t, h) {
    h = h || 1 / 30;
    const a = sample(track, t - h), b = sample(track, t + h);
    if (isNum(a) && isNum(b)) return (b - a) / (2 * h);
    if (isVec(a) && isVec(b)) return a.map((x, i) => (b[i] - x) / (2 * h));
    return 0;
  }

  // every actor's values and clips at t: { [actor id]: { values: { prop: v }, clips: { prop: { item, local, k } } } }
  function state(seq, t) {
    const out = {};
    for (const a of seq.actors || []) {
      if (a.mute) continue;
      const s = (out[a.id] = { values: {}, clips: {} });
      for (const tr of a.tracks || []) {
        if (tr.mute) continue;
        if (tr.type === 'keys' && tr.keys && (tr.keys.length || tr.base !== undefined)) s.values[tr.prop] = sample(tr, t);
        else if (tr.type === 'clips') { const c = clipAt(tr, t); if (c) s.clips[tr.prop] = c; }
      }
    }
    return out;
  }
  // the events from t0 (included) up to t1 (not), in time order: [{ actor, track, item }]
  function events(seq, t0, t1) {
    const out = [];
    for (const a of seq.actors || []) {
      if (a.mute) continue;
      for (const tr of a.tracks || []) {
        if (tr.mute || tr.type !== 'events') continue;
        for (const it of tr.items || []) if (it.t >= t0 && it.t < t1) out.push({ actor: a, track: tr, item: it });
      }
    }
    return out.sort((x, y) => x.item.t - y.item.t);
  }
  // the events a clips track starts and ends between t0 and t1
  function edges(seq, t0, t1) {
    const out = [];
    for (const a of seq.actors || []) {
      if (a.mute) continue;
      for (const tr of a.tracks || []) {
        if (tr.mute || tr.type !== 'clips') continue;
        for (const it of tr.items || []) {
          if (it.t >= t0 && it.t < t1) out.push({ at: it.t, start: true, actor: a, track: tr, item: it });
          const e = it.t + (it.d || 0);
          if (e >= t0 && e < t1) out.push({ at: e, start: false, actor: a, track: tr, item: it });
        }
      }
    }
    return out.sort((x, y) => x.at - y.at || (x.start ? 1 : -1));
  }

  // the length: as set, else to the last thing in it (at least a second)
  function length(seq) {
    if (seq.length > 0) return seq.length;
    let L = 1;
    for (const a of seq.actors || []) for (const tr of a.tracks || []) {
      for (const k of tr.keys || []) L = Math.max(L, k.t);
      for (const it of tr.items || []) L = Math.max(L, it.t + (it.d || 0));
    }
    for (const m of seq.markers || []) L = Math.max(L, m.t);
    return L;
  }

  // set obj's dotted path ('position.x', 'material.color', 'rotation') to v: arrays go into .set() or .fromArray()
  function setPath(obj, path, v) {
    if (!obj) return;
    const P = String(path).split('.'), last = P.pop();
    let o = obj;
    for (const k of P) { if (o == null) return; o = o[k]; }
    if (o == null) return;
    const cur = o[last];
    if (Array.isArray(v) && cur && typeof cur === 'object' && !Array.isArray(cur)) {
      if (typeof cur.fromArray === 'function') cur.fromArray(v);
      else if (typeof cur.set === 'function') cur.set.apply(cur, v);
      else if (typeof cur.copyFromFloats === 'function') cur.copyFromFloats.apply(cur, v);  // Babylon
      else v.forEach((x, i) => { cur['xyzw'[i]] = x; });
    } else o[last] = v;
  }

  // a new, empty sequence
  function create(o) {
    return Object.assign({ format: 'hf-sequence', version: 1, name: 'Sequence', length: 10, fps: 30, markers: [], actors: [] }, o || {});
  }
  // tidies a sequence read from a file: times in order, ids on every track
  let uid = 0;
  const id = () => 't' + Date.now().toString(36) + (uid++).toString(36);
  function normalize(seq) {
    seq = Object.assign(create(), seq || {});
    seq.markers = (seq.markers || []).slice().sort(byT);
    for (const a of seq.actors) {
      a.tracks = a.tracks || [];
      for (const tr of a.tracks) {
        tr.id = tr.id || id();
        if (tr.type === 'keys') (tr.keys = tr.keys || []).sort(byT);
        else (tr.items = tr.items || []).sort(byT);
      }
    }
    return seq;
  }

  // ---- playing a sequence in a game
  function player(seq, h) {
    h = h || {};
    const P = { seq, t: 0, playing: false, loop: false, speed: 1 };
    const targets = new Map(), open = new Map();
    const target = (a) => {
      if (!targets.has(a.id)) targets.set(a.id, h.actor ? h.actor(a.id, a) : null);
      return targets.get(a.id);
    };
    const put = (a, prop, v) => {
      const o = target(a);
      if (h.set) h.set(o, prop, v, a); else setPath(o, prop, v);
    };
    // the values and clips at P.t
    function apply() {
      for (const a of P.seq.actors || []) {
        if (a.mute) continue;
        for (const tr of a.tracks || []) {
          if (tr.mute) continue;
          if (tr.type === 'keys' && tr.keys && (tr.keys.length || tr.base !== undefined)) put(a, tr.prop, sample(tr, P.t));
          else if (tr.type === 'clips') {
            const c = clipAt(tr, P.t), was = open.get(tr);
            if (was && (!c || c.item !== was)) { open.delete(tr); if (h.clipEnd) h.clipEnd(target(a), was, a, tr); }
            if (c) {
              if (c.item !== was) { open.set(tr, c.item); if (h.clipStart) h.clipStart(target(a), c.item, a, tr); }
              if (h.clip) h.clip(target(a), c.item, c.local, a, tr);
            }
          }
        }
      }
    }
    function fire(t0, t1) {
      for (const e of events(P.seq, t0, t1)) {
        const o = target(e.actor), f = h.cues && h.cues[e.item.name];
        if (f) f(e.item.args, o, e.actor, e.item);
        if (h.event) h.event(o, e.item, e.actor, e.track);
      }
      if (h.marker) for (const m of P.seq.markers || []) if (m.t >= t0 && m.t < t1) h.marker(m);
    }
    P.length = () => length(P.seq);
    P.play = (from) => { if (from != null) P.seek(from); if (P.t >= P.length()) P.seek(0); P.playing = true; fire(P.t, P.t + 1e-6); P._fired = P.t + 1e-6; return P; };
    P.pause = () => { P.playing = false; return P; };
    P.stop = () => { P.playing = false; P.seek(0); return P; };
    // a seek does not fire the events it skips over
    P.seek = (t) => { P.t = Math.max(0, Math.min(P.length(), t)); P._fired = null; apply(); return P; };
    P.update = (dt) => {
      if (!P.playing) return P;
      const L = P.length();
      let t0 = P._fired != null ? P._fired : P.t, t1 = P.t + dt * P.speed;
      if (t1 >= L) {
        fire(t0, L + 1e-6);
        if (P.loop) { t1 -= L; P.t = 0; fire(0, t1); P.t = t1; P._fired = t1; apply(); return P; }
        P.t = L; P._fired = null; P.playing = false; apply(); if (h.end) h.end(); return P;
      }
      fire(t0, t1); P.t = t1; P._fired = t1; apply();
      return P;
    };
    P.load = (s) => { P.seq = normalize(s); targets.clear(); open.clear(); P.seek(0); return P; };
    P.state = () => state(P.seq, P.t);
    P.seek(0);
    return P;
  }

  // ---- live preview from the editor (sequencer.html puts the game in a frame and sends it the sequence and the time)
  function remote(p, o) {
    o = o || {};
    if (typeof window === 'undefined' || !window.addEventListener) return null;
    const P = p && p.update ? p : player(create(), p);
    const say = (m) => { try { (window.parent !== window ? window.parent : window.opener || window).postMessage(m, '*'); } catch (e) { /* nobody listening */ } };
    window.addEventListener('message', (e) => {
      const m = e.data; if (!m || m.hf !== 'seq') return;
      if (m.seq) P.load(m.seq);
      if (m.op === 'seek') { P.pause(); P.seek(m.t); }
      else if (m.op === 'play') { P.seek(m.t || 0); P.play(); }
      else if (m.op === 'pause') P.pause();
      else if (m.op === 'hello') say({ hf: 'seq', op: 'here', schema: o.schema || null, name: o.name || document.title });
    });
    say({ hf: 'seq', op: 'here', schema: o.schema || null, name: o.name || document.title });
    return P;
  }

  const HS = { version: VERSION, create, normalize, sample, clipAt, rate, state, events, edges, length, setPath, player, remote, EASE: Object.keys(EASE) };
  root.HFSequence = HS;
  if (typeof module !== 'undefined' && module.exports) module.exports = HS;
})(typeof window !== 'undefined' ? window : globalThis);
