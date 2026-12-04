/* Human Forge runtime: puts Forge people (rigged, animated GLBs from human-forge) into any three.js game, r128 to r186.
 * No GLTFLoader needed: it reads the Forge files itself. Two ways to draw people:
 *   hero  - one skinned person with an AnimationMixer: cross-fades, props in hand, three LODs (four with { ultra: true }
 *           for people built with the ultra tier: the whole mesh smoothed, 100-150k triangles). For the few near the camera.
 *   crowd - any number of one character as a single InstancedMesh, skinned on the GPU from a baked bone texture; each
 *           instance has its own clip, phase and speed. One draw call per character (plus one for its shadow).
 * Classic script: sets window.HumanForge. ES module: import './human-forge.js' then use window.HumanForge (or
 * globalThis.HumanForge).
 *
 *   const forge = await HumanForge.load(THREE, 'models/people/');        // reads library.json and anims.glb
 *   const bob = await forge.hero('fan_olemiss_03'); scene.add(bob.object); bob.play('walk');
 *   const fans = await forge.crowd('fan_olemiss_03', {max: 400, clips: ['sit', 'sit_clap', 'sit_cheer']});
 *   scene.add(fans.object); const h = fans.add({x, y, z, heading, clip: 'sit_clap'});
 *   every frame: forge.update(dt)   (heroes' mixers and every crowd's clock)
 * Coordinates: metres, y up, a person faces +z at heading 0 (heading in radians, turning left is +).
 * Clothes (1.5): heroes built with fabrics are shaded by them (weave, roughness, the fibres' sheen; fabric_a.webp and
 * fabric_b.webp beside library.json). load(THREE, base, { cloth: false }) leaves them plain; { clothRelief: false }
 * drops the weave's relief (phones). HumanForge.cloth(THREE, material, { fabric: 'denim', a, b, unit }) shades a
 * game's own garment the same way; HumanForge.fabrics lists them.
 * Peach fuzz (1.6): heroes packed since carry it (_FUZZ per vertex, extras.forge.fuzz): a sheen of light skimming or
 * behind the skin and a rim on every LOD, and on the ultra tier the fine hairs themselves close up.
 * load(THREE, base, { fuzz: false }) leaves it off; { fuzzStrands: false } keeps the sheen without the hairs.
 * Hair (1.6): lamps (point and spot lights) light it as the sun does, highlights and all, not only the directional and
 * hemisphere lights.
 * Clip packs (1.7): more clips beside anims.glb (the motion capture pack, mocap.glb): load(THREE, base, { packs:
 * ['mocap'] }) or await forge.pack('mocap'); forge.packs lists what library.json offers. Seated pack clips carry the
 * seat they were fitted to (forge.clips[name].seat, metres; origin on the floor under the seat's middle, as sit).
 * The body over the clips (1.9), heroes: hero.move(speed) blends idle, walk and run by speed (m/s), in step, leaning
 * into the turns the game makes; hero.look(point or Object3D) turns the head, neck and chest to it; hero.ground =
 * (x, z) => y stands the feet on uneven ground; breathing on every clip (hero(id, { breathe: false }) for none);
 * hero.onstep = (side, position) => {} as each foot lands. Crowds: anim() fades from the last clip (p.fade, 0.25 s).
 * Crowds (1.10), in the shader: crowd(id, { ground: (x, z) => y }) (or c.ground, or place()'s p.slope) stands each
 * person's feet on the slope under them; c.look(i, point or Object3D or null) turns their head, neck and chest to it.
 */
(function (root) {
  'use strict';
  const VERSION = '1.11.0';

  // ------------------------------------------------------------------ GLB reading
  const CT = { 5126: Float32Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5122: Int16Array, 5120: Int8Array };
  const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

  function parseGLB(buf) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB');
    let off = 12, json = null, bin = null;
    while (off < buf.byteLength) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
      else if (type === 0x004e4942) bin = buf.slice(off + 8, off + 8 + len);
      off += 8 + len;
    }
    const acc = (i) => {
      const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = CT[a.componentType], nc = NC[a.type];
      const base = (v.byteOffset || 0) + (a.byteOffset || 0), st = v.byteStride || 0;
      if (!st || st === nc * T.BYTES_PER_ELEMENT) return new T(bin, base, a.count * nc);
      // interleaved vertex data (byteStride, as glTF-Transform writes it): copy each element out into a packed array
      const out = new T(a.count * nc);
      for (let k = 0; k < a.count; k++) out.set(new T(bin, base + k * st, nc), k * nc);
      return out;
    };
    const view = (i) => { const v = json.bufferViews[i]; return new Uint8Array(bin, v.byteOffset || 0, v.byteLength); };
    return { json, acc, view };
  }

  async function fetchBuf(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('Human Forge: ' + url + ' ' + r.status);
    return r.arrayBuffer();
  }

  // decoded off the main thread as an ImageBitmap where the browser can, so uploading a close-up person's 2048 maps
  // doesn't also decode them in the frame; every texture made from one keeps flipY false, which is how glTF pictures
  // are laid out, and the tiling micro and weave maps don't care
  function loadImage(bytes, mime) {
    if (typeof createImageBitmap === 'function') return createImageBitmap(new Blob([bytes], { type: mime }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => loadImg(bytes, mime));
    return loadImg(bytes, mime);
  }
  function loadImg(bytes, mime) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => { URL.revokeObjectURL(url); res(im); };
      im.onerror = rej;
      im.src = url;
    });
  }

  // ------------------------------------------------------------------ hair
  /* Hair shaded as hair, not painted plastic: two highlights that run across the strands (Kajiya-Kay, as film and games
   * shade hair cards: a near-white one, and a broader one in the hair's own colour shifted down the strand), each strand
   * catching them a little differently, light through the hair when it is lit from behind, and alpha kept up in the
   * smaller mipmaps so thin hair does not wear away with distance. The strand direction comes from the texture: strands
   * run along v (axis 0) or u (axis 1).
   *   o.rect   the hair's part of the texture [u0, v0, u1, v1] (default: all of it)
   *   o.axis   0 or 1;  o.lum: the hair's mean linear brightness, its strands are told apart by it (default 0.1)
   *   o.size   the texture's size in pixels (the mipmap level is worked out from it)
   *   o.shine  0..2, how glossy (default 1)
   *   o.grey   the texture is grey (forge_morph.py's _g.webp, brightness over the mean, / 1.8): tint it with
   *            material.userData.hfHair.tint (a linear THREE.Color)
   * Works on a MeshStandardMaterial already patched or not; returns it. */
  const GLSL_HAIR_PARS = `
    uniform vec4 hfHairRect;
    uniform float hfHairAxis, hfHairLum, hfHairShine, hfHairGrey, hfHairSalt, hfTexSize, hfLightK, hfLegacy;
    // a lamp's light falling off with distance, as three has it (before r155 its own way)
    float hfAtt(float d, float cut, float decay) {
      if (hfLegacy > 0.5) return (cut > 0.0 && decay > 0.0) ? pow(clamp(1.0 - d / cut, 0.0, 1.0), decay) : 1.0;
      float a = 1.0 / max(pow(d, decay), 0.01);
      if (cut > 0.0) a *= pow2(clamp(1.0 - pow4(d / cut), 0.0, 1.0));
      return a;
    }
    uniform vec3 hfHairTint;
    float hfInHair() { vec2 u = HF_UV; return step(hfHairRect.x, u.x) * step(u.x, hfHairRect.z) * step(hfHairRect.y, u.y) * step(u.y, hfHairRect.w); }
    varying vec3 vHfStrand;
    float hfStrand(vec3 T, vec3 H, float e) { float th = dot(T, H); return pow(max(1.0 - th * th, 0.0), e); }
    vec3 hfHairLight(vec3 L, vec3 col, vec3 N, vec3 V, vec3 T1, vec3 T2, vec3 hc, float gl) {
      vec3 H = normalize(L + V);
      float wrap = clamp(dot(N, L) * 0.6 + 0.4, 0.0, 1.0);
      vec3 s = mix(vec3(1.0), hc / max(max(hc.r, max(hc.g, hc.b)), 1e-3), 0.45) * hfStrand(T1, H, 70.0) * 0.1 + hc * hfStrand(T2, H, 14.0) * gl;
      vec3 through = hc * pow(clamp(dot(-L, V), 0.0, 1.0), 6.0) * 0.5;
      return col * (s * wrap * hfHairShine + through) * hfLightK;
    }
  `;
  const GLSL_HAIR_TINT = `
    // salt and pepper's strands across the texture, and how many of them a pixel spans (out here: derivatives need the whole quad)
    float hfAc = (hfHairAxis < 0.5 ? HF_UV.x : HF_UV.y) * 1000.0, hfAl = hfHairAxis < 0.5 ? HF_UV.y : HF_UV.x;
    float hfSw = fwidth(hfAc);
    if (hfHairGrey > 0.5 && hfInHair() > 0.5) {
      // grey hair texture: brightness over the hair's mean; darker parts deeper and richer, lighter ones paler (hair's
      // own scattering), not one colour scaled
      float k = diffuseColor.r * 1.8;
      vec3 W = vec3(0.2126, 0.7152, 0.0722);
      float l = max(dot(hfHairTint, W), 1e-4);
      vec3 q = pow(max(hfHairTint / l, vec3(1e-4)), vec3(clamp(1.0 + 0.35 * (1.0 - k), 0.75, 1.4)));
      diffuseColor.rgb = q / max(dot(q, W), 1e-4) * l * k;
      if (hfHairSalt > 0.0) {
        // salt and pepper: a share of the strands white, the rest a little duller (forge_pack.py's salt(), the same sum)
        float h = fract(floor(hfAc + 3.0 * sin(hfAl * 23.0)) * 0.1031); h *= h + 33.33; h *= h + h; h = fract(h);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, W)), 0.15 * hfHairSalt);
        vec3 hfWh = vec3(0.3, 0.29, 0.275) * min(k, 1.5);  // unpigmented hair: silvery, its brightness the strand's own
        // a strand thinner than a pixel: the share of white, evenly (no shimmer as it moves)
        float hfW = mix(step(h, hfHairSalt), hfHairSalt, smoothstep(0.35, 0.9, hfSw));
        diffuseColor.rgb = mix(diffuseColor.rgb, hfWh, hfW);
      }
    }
  `;
  const GLSL_HAIR_ALPHA = `
    { vec2 t = HF_UV * hfTexSize; vec2 dx = dFdx(t), dy = dFdy(t);
      diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))) * 0.25; }
  `;
  const GLSL_HAIR_LIGHT = `
    vec3 hfP = -vViewPosition;
    vec3 dpx = dFdx(hfP), dpy = dFdy(hfP);
    vec2 dux = dFdx(HF_UV), duy = dFdy(HF_UV);  // outside the branch: derivatives need the whole pixel quad
    // scaled up to about 1 (the direction is the same): a pixel's steps are tiny, their products under mediump's range
    float hfSp = max(max(length(dpx), length(dpy)), 1e-20), hfSu = max(max(length(dux), length(duy)), 1e-20);
    dpx /= hfSp; dpy /= hfSp; dux /= hfSu; duy /= hfSu;
    if (hfInHair() > 0.5) {
      // the strand: smooth, from the mesh (strands()); else this triangle's own, from the UVs' screen-space steps
      vec3 hfT = dot(vHfStrand, vHfStrand) > 1e-8 ? vHfStrand : hfHairAxis < 0.5 ? dux.x * dpy - duy.x * dpx : duy.y * dpx - dux.y * dpy;
      vec3 hfN = normal;
      hfT = hfT - hfN * dot(hfT, hfN);
      if (dot(hfT, hfT) > 1e-6) {
        hfT = normalize(hfT);
        vec3 hfV = normalize(vViewPosition);
        vec3 hc = diffuseColor.rgb;
        float g = clamp(dot(hc, vec3(0.2126, 0.7152, 0.0722)) / max(hfHairLum, 1e-3), 0.0, 2.0);
        float j = (g - 1.0) * 0.25;
        vec3 T1 = normalize(hfT + hfN * (0.1 + j)), T2 = normalize(hfT + hfN * (-0.15 + j));
        vec3 hs = vec3(0.0);
        float gl = 0.4 + 0.6 * g;
        #if NUM_DIR_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
            hs += hfHairLight(directionalLights[ i ].direction, directionalLights[ i ].color, hfN, hfV, T1, T2, hc, gl);
          }
          #pragma unroll_loop_end
        #endif
        #if NUM_HEMI_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
            hs += 0.35 * hfHairLight(hemisphereLights[ i ].direction, hemisphereLights[ i ].skyColor, hfN, hfV, T1, T2, hc, gl);
          }
          #pragma unroll_loop_end
        #endif
        // lamps: point and spot lights (a room at night), each falling off as three's do
        #if NUM_POINT_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
            { vec3 lv = pointLights[ i ].position - hfP; float d = length(lv);
              hs += hfHairLight(lv / max(d, 1e-4), pointLights[ i ].color * hfAtt(d, pointLights[ i ].distance, pointLights[ i ].decay), hfN, hfV, T1, T2, hc, gl); }
          }
          #pragma unroll_loop_end
        #endif
        #if NUM_SPOT_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
            { vec3 lv = spotLights[ i ].position - hfP; float d = length(lv); vec3 L = lv / max(d, 1e-4);
              float cone = smoothstep(spotLights[ i ].coneCos, spotLights[ i ].penumbraCos, dot(L, spotLights[ i ].direction));
              hs += hfHairLight(L, spotLights[ i ].color * hfAtt(d, spotLights[ i ].distance, spotLights[ i ].decay) * cone, hfN, hfV, T1, T2, hc, gl); }
          }
          #pragma unroll_loop_end
        #endif
        reflectedLight.directSpecular += hs * diffuseColor.a;
      }
    }
  `;
  const GLSL_HAIR_VPARS = `
    attribute vec3 hfStrand;
    varying vec3 vHfStrand;
  `;
  const GLSL_HAIR_VERTEX = `
    {
      vec3 hfS = hfStrand;
      #ifdef HF_CROWD
        hfS = mat3(hfM) * hfS;
      #endif
      #ifdef USE_SKINNING
        hfS = (skinMatrix * vec4(hfS, 0.0)).xyz;
      #endif
      #ifdef USE_INSTANCING
        hfS = mat3(instanceMatrix) * hfS;
      #endif
      vHfStrand = mat3(modelViewMatrix) * hfS;
    }
  `;
  /* each vertex's strand direction (along the hair texture's v, or u with axis 1), smoothed over its triangles, as the
   * geometry's hfStrand attribute: the hair shader's highlights follow it. Only triangles inside o.rect count. */
  function strands(THREE, g, o) {
    o = o || {};
    const P = g.attributes.position.array, UV = g.attributes.uv.array, n = P.length / 3;
    const I = g.index ? g.index.array : null, nt = (I ? I.length : n) / 3;
    const r = o.rect || [0, 0, 1, 1], ax = o.axis || 0;
    let a = g.attributes.hfStrand;
    if (!a || a.count !== n) { a = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('hfStrand', a); }
    const S = a.array;
    S.fill(0);
    for (let t = 0; t < nt; t++) {
      const i0 = I ? I[t * 3] : t * 3, i1 = I ? I[t * 3 + 1] : t * 3 + 1, i2 = I ? I[t * 3 + 2] : t * 3 + 2;
      const u0 = UV[i0 * 2], v0 = UV[i0 * 2 + 1], du1 = UV[i1 * 2] - u0, dv1 = UV[i1 * 2 + 1] - v0, du2 = UV[i2 * 2] - u0, dv2 = UV[i2 * 2 + 1] - v0;
      const cu = u0 + (du1 + du2) / 3, cv = v0 + (dv1 + dv2) / 3;
      if (cu < r[0] || cu > r[2] || cv < r[1] || cv > r[3]) continue;
      const det = du1 * dv2 - du2 * dv1;
      if (!det) continue;
      // dp/du = (e1 dv2 - e2 dv1) / det, dp/dv = (e2 du1 - e1 du2) / det
      const ka = ax ? dv2 : -du2, kb = ax ? -dv1 : du1;
      let x = 0, y = 0, z = 0;
      for (let c = 0; c < 3; c++) {
        const e1 = P[i1 * 3 + c] - P[i0 * 3 + c], e2 = P[i2 * 3 + c] - P[i0 * 3 + c], d = (e1 * ka + e2 * kb) / det;
        if (c === 0) x = d; else if (c === 1) y = d; else z = d;
      }
      const l = Math.hypot(x, y, z);
      if (!l) continue;
      x /= l; y /= l; z /= l;
      for (const i of [i0, i1, i2]) { S[i * 3] += x; S[i * 3 + 1] += y; S[i * 3 + 2] += z; }
    }
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]);
      if (l) { S[i * 3] /= l; S[i * 3 + 1] /= l; S[i * 3 + 2] /= l; }
    }
    a.needsUpdate = true;
    return g;
  }
  function hair(THREE, mat, o) {
    o = o || {};
    const U = {
      hfHairRect: { value: new THREE.Vector4().fromArray(o.rect || [0, 0, 1, 1]) },
      hfHairAxis: { value: o.axis || 0 }, hfHairLum: { value: o.lum || 0.1 }, hfHairShine: { value: o.shine === undefined ? 1 : o.shine },
      hfHairGrey: { value: o.grey ? 1 : 0 }, hfHairSalt: { value: +o.salt || 0 }, hfHairTint: { value: new THREE.Color(1, 1, 1) },
      hfTexSize: { value: o.size || 1024 }, hfLightK: { value: 1 }, hfLegacy: { value: 0 }
    };
    mat.userData.hfHair = { uniforms: U, tint: U.hfHairTint.value };
    if (mat.extensions) mat.extensions.derivatives = true;  // WebGL 1 on three before r151
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      // the lights' units: before r155 (or with legacy lights) a light's colour is already times pi
      const legacy = 'useLegacyLights' in sh ? sh.useLegacyLights : 'physicallyCorrectLights' in sh ? !sh.physicallyCorrectLights : parseInt(THREE.REVISION, 10) < 155;
      U.hfLightK.value = legacy ? 1 : 1 / Math.PI; U.hfLegacy.value = legacy ? 1 : 0;
      Object.assign(sh.uniforms, U);
      // the map's UVs: vMapUv from r151, vUv before
      const uv = /vMapUv/.test(THREE.ShaderChunk.uv_pars_fragment) ? 'vMapUv' : 'vUv';
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n' + GLSL_HAIR_VPARS)
        .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n' + GLSL_HAIR_VERTEX);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\n#define HF_UV ' + uv + '\n' + GLSL_HAIR_PARS)
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + GLSL_HAIR_TINT)
        .replace('#include <alphatest_fragment>', GLSL_HAIR_ALPHA + '#include <alphatest_fragment>')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + GLSL_HAIR_LIGHT);
    };
    const key = mat.customProgramCacheKey;
    mat.customProgramCacheKey = function () { return 'hfHair' + (key ? key.call(this) : ''); };
    mat.needsUpdate = true;
    return mat;
  }

  /* the ultra tier's skin (from 1.4; people built since carry _SKIN per vertex: pores, ridges, creases, and 1 on skin):
     the fine relief from the library's micro map (skin_micro.webp, laid over the skin in the body's own space, so pores
     keep their size in mm and stay put as it moves), bumped through the screen's derivatives and faded out once a pixel
     is wider than about half a millimetre; and light through the skin, the diffuse light wrapped round past the
     terminator, further in red than in blue, off the normal without the fine relief, further where the skin curves
     sharply, and (1.8) light from behind glowing red through thin parts (ears, fingers), the curvature from the mesh's
     own normals. The designer's (designer.js) sums.
     o: { micro (texture, repeating), tileMm, smooth (0..1), age (years), matte (0..1, foundation), sss (0..1) } */
  const SKIN_PARS = `
uniform sampler2D hfSkMicro;
uniform vec4 hfSkSet;     // mm per unit, the micro map's square (mm), the light through the skin, the fine lines' depth
uniform vec2 hfSkSoft;    // smoothness, foundation
varying vec4 vHfSkin;
varying vec3 vHfSkP, vHfSkN;
vec3 hfDN;
float hfMicroH(vec3 p, vec3 w, vec4 amp) {
  vec3 q = p * hfSkSet.x / hfSkSet.y;
  vec4 a = texture2D(hfSkMicro, q.yz + vec2(0.31, 0.17)) * w.x + texture2D(hfSkMicro, q.xz + vec2(0.57, 0.83)) * w.y + texture2D(hfSkMicro, q.xy) * w.z;
  return dot(a * 2.0 - 1.0, amp);
}
vec3 hfBumpS(vec3 pos, vec3 n, vec2 dH, float fd) {
  vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  return normalize(abs(det) * n - sign(det) * (dH.x * r1 + dH.y * r2));
}
float hfCurv = 0.0;  // how sharply the skin curves (1/m, the mesh's own normals): ears, fingers most (1.8)
vec3 hfSkinNL(vec3 L, vec3 n) {
  if (vHfSkin.a < 0.5) return vec3(clamp(dot(n, L), 0.0, 1.0));
  float nl = dot(normalize(mix(hfDN, n, 0.35)), L);
  vec3 w = hfSkSet.z * vec3(0.5, 0.2, 0.12) * (0.75 + 0.65 * smoothstep(20.0, 200.0, hfCurv));
  return pow(clamp((nl + w) / (1.0 + w), 0.0, 1.0), vec3(1.0) + w);
}
// light from behind through thin skin (ears, fingers, the nostrils' wings), red; not at an outline (1.8)
vec3 hfSkinThrough(vec3 L, vec3 V) {
  if (vHfSkin.a < 0.5) return vec3(0.0);
  // (nor near the body's middle line: the lids, nostrils and lips curve sharply with the head behind them)
  float thin = smoothstep(110.0, 320.0, hfCurv) * smoothstep(0.15, 0.45, abs(dot(hfDN, V))) * smoothstep(52.0, 68.0, abs(vHfSkP.x) * hfSkSet.x);
  if (thin <= 0.0) return vec3(0.0);
  float t = pow(clamp(dot(V, -normalize(L + hfDN * 0.4)), 0.0, 1.0), 4.0);
  return hfSkSet.z * thin * t * vec3(0.75, 0.18, 0.08);
}
`;
  const SKIN_NORMAL = `
  hfDN = normal;
  if (vHfSkin.a > 0.5) {
    hfCurv = min(length(fwidth(normalize(vNormal))) / max(length(fwidth(vViewPosition)), 1e-6), 400.0);
    float fp = length(fwidth(vHfSkP)) * hfSkSet.x;
    float fade = 1.0 - smoothstep(0.35, 1.2, fp);
    float sm = hfSkSoft.x, keep = 1.0 - 0.55 * hfSkSoft.y * step(0.3, vHfSkin.r);
    vec4 amp = vec4(0.06 * vHfSkin.r * (1.0 - 0.35 * sm), 0.04 * smoothstep(0.3, 1.0, vHfSkin.b) * hfSkSet.w * (1.0 - 0.6 * sm) + 0.005 * hfSkSet.w,
      0.05 * vHfSkin.g, 0.1 * smoothstep(0.4, 1.0, vHfSkin.r) * (1.0 - 0.35 * sm)) * keep;
    if (fade > 0.0) {
      vec3 w = pow(abs(normalize(vHfSkN)), vec3(4.0)); w /= w.x + w.y + w.z;
      vec3 px = dFdx(vHfSkP), py = dFdy(vHfSkP);
      float h0 = hfMicroH(vHfSkP, w, amp);
      vec2 dH = vec2(hfMicroH(vHfSkP + px, w, amp) - h0, hfMicroH(vHfSkP + py, w, amp) - h0) * 0.001 * fade;
      normal = hfBumpS(-vViewPosition, normal, dH, gl_FrontFacing ? 1.0 : -1.0);
      float pit = clamp(-h0 / 0.04, 0.0, 1.0) * fade;
      diffuseColor.rgb *= 1.0 - 0.1 * pit;
      roughnessFactor = min(1.0, roughnessFactor + 0.18 * pit);
    }
  }
`;
  function skinLight(chunk) {
    return chunk
      .replace(/float dotNL = saturate\( dot\( ([\w.]+), directLight\.direction \) \);/, (m, n) => m + '\n\tvec3 hfIrrD = hfSkinNL( directLight.direction, ' + n + ' ) * directLight.color;')
      .replace(/irradiance \*= PI;/, 'irradiance *= PI; hfIrrD *= PI;')
      .replace(/reflectedLight\.directDiffuse \+= ([^;]*?)irradiance \* BRDF_([^;]*);/, 'reflectedLight.directDiffuse += $1hfIrrD * BRDF_$2;\n\treflectedLight.directDiffuse += directLight.color * hfSkinThrough( directLight.direction, normalize( vViewPosition ) ) * material.diffuseColor;');
  }
  function skin(THREE, mat, o) {
    o = o || {};
    const U = {
      hfSkMicro: { value: o.micro },
      hfSkSet: { value: new THREE.Vector4(1000 * (o.unit || 1), o.tileMm || 16, o.sss === undefined ? 1 : o.sss, 0.7 + Math.min(1.3, Math.max(0, ((o.age || 30) - 18) / 40))) },
      hfSkSoft: { value: new THREE.Vector2(o.smooth || 0, o.matte || 0) }
    };
    mat.userData.hfSkin = { uniforms: U };
    if (mat.extensions) mat.extensions.derivatives = true;  // WebGL 1 on three before r151
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'attribute vec4 hfSkin;\nvarying vec4 vHfSkin;\nvarying vec3 vHfSkP, vHfSkN;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvHfSkin = hfSkin; vHfSkP = position; vHfSkN = normal;');
      sh.fragmentShader = SKIN_PARS + sh.fragmentShader
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SKIN_NORMAL)
        .replace('#include <lights_physical_pars_fragment>', skinLight(THREE.ShaderChunk.lights_physical_pars_fragment));
    };
    mat.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|hfskin'; };
    mat.needsUpdate = true;
    return mat;
  }

  /* peach fuzz (from 1.6; people packed since carry _FUZZ per vertex: how much shows there, laid down by foundation, and
     the way the hairs lie, from tools/forge_skin.py's skin_fuzz.webp; extras.forge.fuzz gives how much on the whole and
     the hairs' colour): fine hairs standing off the skin catch light skimming it and light from behind (a sheen into
     three's direct light: Charlie, Estevez and Kulla 2017, with Neubelt and Pettineo's visibility) and brighten the
     ambient light where the skin turns away (a rim), on every LOD for a few instructions a light; with strands (the ultra
     tier) the hairs themselves once a pixel is under about a fifth of a millimetre: pale, about 25 microns thick, 0.6 to
     1.3 mm long, each in its own cell of the skin's surface at rest. The designer's (designer.js) sums.
     fuzz(THREE, mat, o): o { amount (0..1), color ([r, g, b] linear), strands (true: the hairs), unit (mm per unit of
     position; 1000 for metres) } */
  const FUZZ_PARS = `
uniform vec4 hfFzU;       // how much (spec.face.fuzz), the hairs' colour (linear)
varying vec4 vHfFz;       // how much shows here, the way the hairs lie (x, y, z as 0..1)
float hfFzAmt() { return vHfFz.x * hfFzU.x; }
vec3 hfFuzzSheen(vec3 L, vec3 n, vec3 V) {
  float a = hfFzAmt();
  if (a <= 0.0) return vec3(0.0);
  vec3 H = normalize(L + V);
  float nl = clamp(dot(n, L), 0.0, 1.0), nv = clamp(abs(dot(n, V)), 1e-3, 1.0), nh = clamp(dot(n, H), 0.0, 1.0);
  float D = 4.5 * pow(max(1.0 - nh * nh, 1e-4), 1.25) / 6.2831853;   // sheen roughness 0.4
  float vis = 1.0 / (4.0 * (nl + nv - nl * nv) + 1e-3);
  return hfFzU.yzw * (0.4 * a * D * vis);
}
#ifdef HF_FZ_STRANDS
uniform float hfFzUnit;
varying vec3 vHfFzP, vHfFzN;
// one fuzz hair's cover of this point (p in mm on the body at rest, n its normal, t the way the hairs lie, px mm a pixel)
float hfFzStrand(vec3 p, vec3 n, vec3 t, float dens, float px) {
  vec3 b = normalize(cross(n, t));
  vec2 q = vec2(dot(p, b) / 0.32, dot(p, t) / 1.4);
  vec2 ci = floor(q), f = fract(q);
  vec3 h = fract(sin(vec3(dot(ci, vec2(127.1, 311.7)), dot(ci, vec2(269.5, 183.3)), dot(ci, vec2(419.2, 371.9)))) * 43758.5453);
  if (h.z > dens) return 0.0;
  float len = 0.45 + 0.5 * h.y;
  float along = smoothstep(0.0, 0.06, f.y) * (1.0 - smoothstep(len - 0.2, len, f.y));
  float d = abs(f.x - 0.2 - 0.6 * h.x - (h.y - 0.5) * 0.6 * f.y) * 0.32;   // mm from the hair, a little slanted
  float r = 0.013 * (1.0 - 0.6 * f.y / len);                                // its radius, tapering to the tip
  float aa = max(r, 0.5 * px);
  return along * (1.0 - smoothstep(0.0, aa, d)) * min(1.0, r / aa * 1.5);
}
#endif
`;
  const FUZZ_STRANDS = `
#ifdef HF_FZ_STRANDS
  {
    float fzP = length(fwidth(vHfFzP)) * hfFzUnit;   // mm a pixel (outside the branch: derivatives need the whole quad)
    float fzFade = 1.0 - smoothstep(0.06, 0.2, fzP);
    if (fzFade > 0.0 && hfFzAmt() > 0.0) {
      vec3 fn = normalize(vHfFzN), ft = vHfFz.yzw * 2.0 - 1.0;
      ft = ft - fn * dot(ft, fn);
      if (dot(ft, ft) > 1e-4) {
        float cov = hfFzStrand(vHfFzP * hfFzUnit, fn, normalize(ft), vHfFz.x * min(1.0, hfFzU.x * 1.4), fzP) * fzFade;
        diffuseColor.rgb = mix(diffuseColor.rgb, hfFzU.yzw, 0.55 * cov);
        roughnessFactor = mix(roughnessFactor, 0.45, 0.5 * cov);
      }
    }
  }
#endif
`;
  // the rim: brighter ambient light where the skin turns away (the hairs stand off it against the view)
  const FUZZ_RIM = `
  {
    float hfFzR = hfFzAmt();
    if (hfFzR > 0.0) {
      float hfNvR = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
      reflectedLight.indirectDiffuse *= 1.0 + 0.55 * hfFzR * pow(1.0 - hfNvR, 4.0);
    }
  }
`;
  // the sheen into three's direct light, after its diffuse (r128 to r186 have these lines)
  function fuzzLight(s) {
    return s.replace(/(float dotNL = saturate\( dot\( ([\w.]+), directLight\.direction \) \);[\s\S]*?reflectedLight\.directDiffuse \+=[^;]*;)/,
      (m, all, n) => all + '\n\treflectedLight.directSpecular += irradiance * hfFuzzSheen( directLight.direction, ' + n + ', normalize( vViewPosition ) );');
  }
  function fuzz(THREE, mat, o) {
    o = o || {};
    const c = o.color || [0.45, 0.37, 0.27], st = !!o.strands;
    const U = { hfFzU: { value: new THREE.Vector4(o.amount === undefined ? 0.6 : o.amount, c[0], c[1], c[2]) }, hfFzUnit: { value: o.unit || 1000 } };
    mat.userData.hfFuzz = { uniforms: U };
    if (mat.extensions) mat.extensions.derivatives = true;  // WebGL 1 on three before r151
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    const def = st ? '#define HF_FZ_STRANDS\n' : '';
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'attribute vec4 hfFuzz;\nvarying vec4 vHfFz;\n' + (st ? 'varying vec3 vHfFzP, vHfFzN;\n' : '') +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvHfFz = hfFuzz;' + (st ? ' vHfFzP = position; vHfFzN = normal;' : ''));
      let f = sh.fragmentShader;
      if (f.indexOf('#include <lights_physical_pars_fragment>') >= 0) f = f.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment);
      sh.fragmentShader = def + FUZZ_PARS + fuzzLight(f)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FUZZ_STRANDS)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FUZZ_RIM);
    };
    mat.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|hffuzz' + (st ? 's' : ''); };
    mat.needsUpdate = true;
    return mat;
  }

  /* cloth (from 1.5): how each fabric takes the light (data/fabrics.json; the weaves baked by tools/forge_fabric.py into
     fabric_a.webp and fabric_b.webp, which repeat). The weave laid over the cloth in its own space (warp up the body, so
     threads keep their size in mm and stay put as it moves; three ways round, blended by the normal), bumped through the
     screen's derivatives and faded out once a thread is narrower than a pixel or so, the colour shaded by it (valleys
     darker, denim's white weft in them, slubs and dye streaks along the warp); roughness per fabric, peaks a little
     shinier; and the fibres' sheen: a soft highlight of light skimming the cloth (Charlie, Estevez and Kulla 2017, with
     Neubelt and Pettineo's visibility), from the cloth's own colour to white, plus brighter ambient light at grazing
     angles (velvety). The designer (designer.js), the private page's own layers and the built people (forge_pack.py's
     _CLOTH: the fabric's place in the table plus 1 on each garment's vertices, 0 on skin) all use this.
     cloth(THREE, mat, o): o { fabric (name), a, b (the two weave maps), unit (mm per unit of the cloth's positions; 1000
     for metres), at (the attribute that holds them, default position), relief (false: no weave bump, for phones),
     rough (false: leave the material's roughness), table (true: the fabric per vertex from hfCloth, for one material
     over skin and clothes) }. Returns { set(fabric) }. */
  const FAB = /* FABRICS */{"patterns":["plain","twill","jersey","rib","satin","grain","fuzz","basket"],"fabrics":{"cotton":{"label":"Cotton (woven)","pattern":"plain","tile":5,"relief":0.45,"rough":0.84,"sheen":0.45,"sheen_rough":0.5,"sheen_white":0.2,"rim":0.15,"tone":0.22,"fleck":0.0,"mottle":0.15,"nap":0.15},"jersey":{"label":"Cotton jersey","pattern":"jersey","tile":10,"relief":0.55,"rough":0.9,"sheen":0.6,"sheen_rough":0.45,"sheen_white":0.25,"rim":0.2,"tone":0.3,"fleck":0.0,"mottle":0.2,"nap":0.2},"rib":{"label":"Ribbed cotton","pattern":"rib","tile":16,"relief":0.9,"rough":0.9,"sheen":0.55,"sheen_rough":0.45,"sheen_white":0.25,"rim":0.2,"tone":0.4,"fleck":0.0,"mottle":0.15,"nap":0.15},"denim":{"label":"Denim","pattern":"twill","tile":13,"relief":0.8,"rough":0.88,"sheen":0.35,"sheen_rough":0.55,"sheen_white":0.15,"rim":0.1,"tone":0.45,"fleck":0.55,"mottle":0.55,"nap":0.1},"twill":{"label":"Cotton twill","pattern":"twill","tile":8,"relief":0.5,"rough":0.82,"sheen":0.35,"sheen_rough":0.5,"sheen_white":0.2,"rim":0.12,"tone":0.25,"fleck":0.12,"mottle":0.2,"nap":0.1},"wool":{"label":"Wool suiting","pattern":"twill","tile":5,"relief":0.35,"rough":0.76,"sheen":0.6,"sheen_rough":0.4,"sheen_white":0.3,"rim":0.25,"tone":0.18,"fleck":0.05,"mottle":0.15,"nap":0.3},"flannel":{"label":"Flannel","pattern":"plain","tile":7,"relief":0.25,"rough":0.95,"sheen":0.85,"sheen_rough":0.35,"sheen_white":0.3,"rim":0.4,"tone":0.12,"fleck":0.0,"mottle":0.25,"nap":0.7},"knit":{"label":"Knitted wool","pattern":"jersey","tile":64,"relief":1.0,"rough":0.95,"sheen":0.75,"sheen_rough":0.4,"sheen_white":0.3,"rim":0.4,"tone":0.5,"fleck":0.0,"mottle":0.2,"nap":0.45},"fleece":{"label":"Fleece","pattern":"fuzz","tile":20,"relief":0.4,"rough":0.96,"sheen":0.9,"sheen_rough":0.3,"sheen_white":0.25,"rim":0.5,"tone":0.15,"fleck":0.0,"mottle":0.15,"nap":0.6},"terry":{"label":"Terry towelling","pattern":"fuzz","tile":12,"relief":1.0,"rough":0.98,"sheen":0.7,"sheen_rough":0.35,"sheen_white":0.2,"rim":0.45,"tone":0.45,"fleck":0.0,"mottle":0.1,"nap":0.5},"satin":{"label":"Satin","pattern":"satin","tile":5,"relief":0.3,"rough":0.28,"sheen":0.35,"sheen_rough":0.6,"sheen_white":0.6,"rim":0.05,"tone":0.08,"fleck":0.0,"mottle":0.05,"nap":0.0},"silk":{"label":"Silk","pattern":"satin","tile":4,"relief":0.2,"rough":0.22,"sheen":0.45,"sheen_rough":0.55,"sheen_white":0.5,"rim":0.1,"tone":0.06,"fleck":0.0,"mottle":0.12,"nap":0.0},"lace":{"label":"Lace","pattern":"plain","tile":8,"relief":0.5,"rough":0.7,"sheen":0.45,"sheen_rough":0.5,"sheen_white":0.35,"rim":0.1,"tone":0.2,"fleck":0.0,"mottle":0.05,"nap":0.0},"sheer":{"label":"Sheer nylon","pattern":"jersey","tile":3,"relief":0.25,"rough":0.4,"sheen":0.6,"sheen_rough":0.5,"sheen_white":0.35,"rim":0.15,"tone":0.1,"fleck":0.0,"mottle":0.05,"nap":0.0},"spandex":{"label":"Spandex","pattern":"jersey","tile":4,"relief":0.25,"rough":0.44,"sheen":0.55,"sheen_rough":0.5,"sheen_white":0.35,"rim":0.1,"tone":0.12,"fleck":0.0,"mottle":0.05,"nap":0.0},"micro":{"label":"Microfibre","pattern":"jersey","tile":3,"relief":0.2,"rough":0.55,"sheen":0.5,"sheen_rough":0.45,"sheen_white":0.3,"rim":0.12,"tone":0.1,"fleck":0.0,"mottle":0.05,"nap":0.0},"nylon":{"label":"Nylon (ripstop)","pattern":"basket","tile":6,"relief":0.3,"rough":0.48,"sheen":0.2,"sheen_rough":0.5,"sheen_white":0.4,"rim":0.05,"tone":0.12,"fleck":0.0,"mottle":0.05,"nap":0.0},"canvas":{"label":"Canvas","pattern":"basket","tile":14,"relief":0.7,"rough":0.9,"sheen":0.3,"sheen_rough":0.55,"sheen_white":0.2,"rim":0.1,"tone":0.3,"fleck":0.1,"mottle":0.2,"nap":0.15},"leather":{"label":"Leather","pattern":"grain","tile":14,"relief":0.6,"rough":0.42,"sheen":0.1,"sheen_rough":0.6,"sheen_white":0.4,"rim":0.0,"tone":0.2,"fleck":0.0,"mottle":0.25,"nap":0.0},"suede":{"label":"Suede","pattern":"fuzz","tile":6,"relief":0.25,"rough":1.0,"sheen":1.0,"sheen_rough":0.3,"sheen_white":0.2,"rim":0.5,"tone":0.15,"fleck":0.0,"mottle":0.3,"nap":0.5},"felt":{"label":"Wool felt","pattern":"fuzz","tile":8,"relief":0.2,"rough":0.95,"sheen":0.7,"sheen_rough":0.35,"sheen_white":0.25,"rim":0.35,"tone":0.1,"fleck":0.0,"mottle":0.2,"nap":0.4},"latex":{"label":"Latex","pattern":"none","tile":8,"relief":0.0,"rough":0.1,"sheen":0.0,"sheen_rough":0.5,"sheen_white":0.5,"rim":0.0,"tone":0.0,"fleck":0.0,"mottle":0.0,"nap":0.0},"plastic":{"label":"Plastic","pattern":"none","tile":8,"relief":0.0,"rough":0.32,"sheen":0.0,"sheen_rough":0.5,"sheen_white":0.5,"rim":0.0,"tone":0.0,"fleck":0.0,"mottle":0.0,"nap":0.0}},"guess":[["sheer",["transparent_bra","pantyhose","stocking"]],["plastic",["glass","sunglass","helmet","visor","headset"]],["lace",["lace_panty","lace_thong"]],["satin",["camisole1","babydoll","french_lingerie","bow_front","bow_bottom","bandeau"]],["spandex",["sport_bra","sport_briefs"]],["jersey",["socks","t-shirt","tshirt","tee","tank","v_neck","camisole_top","bra","panties","panty","briefs","thong","bootyshorts","polo","sportsuit"]],["leather",["boots","oxford","shoes0","gloves"]],["canvas",["sneakers"]],["nylon",["running_shoes","tactical","swim"]],["denim",["jean"]],["twill",["cargo","coverall","worksuit","emt_","patrol_cap","newsboy","fishing_hat","casualsuit","girly_shorts"]],["knit",["sweater","beanie"]],["fleece",["hooded","sweat"]],["felt",["fedora"]],["cotton",["shirt","blouse","chef","dress"]],["wool",["suit","trouser","wool","skirt","pants"]]]}/* /FABRICS */;
  const FAB_NAMES = Object.keys(FAB.fabrics || {});
  // the fabric a garment is made of: its own, else from the words in its asset's name (data/fabrics.json guess)
  function fabricOf(asset, own) {
    if (own && FAB.fabrics[own]) return own;
    const n = String(asset || '').toLowerCase();
    for (const [f, words] of FAB.guess || []) if (words.some((w) => n.indexOf(w) >= 0)) return f;
    return 'cotton';
  }
  // a fabric as the shader's three vec4s: (weave, tile mm, relief, rough), (sheen, its roughness, its whiteness, rim),
  // (tone, fleck, mottle, nap); none: all 0
  function fabricVec(name) {
    const f = FAB.fabrics && FAB.fabrics[name];
    if (!f) return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    return [FAB.patterns.indexOf(f.pattern), f.tile, f.relief, f.rough, f.sheen, f.sheen_rough, f.sheen_white, f.rim, f.tone, f.fleck, f.mottle, f.nap];
  }
  const CLOTH_VPARS = `
#ifdef HF_FB_TABLE
attribute float hfCloth;
uniform vec4 hfFbT[HF_FB_N];
#else
uniform vec4 hfFb[3];
#endif
varying vec4 vHfFb0, vHfFb1, vHfFb2;
varying vec3 vHfFbP, vHfFbN;
`;
  const CLOTH_VERT = `
  vHfFbP = HF_FB_AT; vHfFbN = normal;
#ifdef HF_FB_TABLE
  {
    int k = int(hfCloth + 0.5) - 1;
    if (k < 0) { vHfFb0 = vec4(0.0); vHfFb1 = vec4(0.0); vHfFb2 = vec4(0.0); }
    else { vHfFb0 = hfFbT[k * 3]; vHfFb1 = hfFbT[k * 3 + 1]; vHfFb2 = hfFbT[k * 3 + 2]; }
  }
#else
  vHfFb0 = hfFb[0]; vHfFb1 = hfFb[1]; vHfFb2 = hfFb[2];
#endif
`;
  const CLOTH_PARS = `
uniform sampler2D hfFbA, hfFbB;
uniform float hfFbUnit;
varying vec4 vHfFb0, vHfFb1, vHfFb2;
varying vec3 vHfFbP, vHfFbN;
// the weave's height at q (in tiles): its own channel, and the nap (fuzz) over it
float hfFbS(vec2 q) {
  float p = vHfFb0.x, nap = vHfFb2.w;
  vec4 b = texture2D(hfFbB, q);
  float h = dot(b, vec4(equal(vec4(p), vec4(4.0, 5.0, 6.0, 7.0))));
  if (p < 3.5) h = dot(texture2D(hfFbA, q), vec4(equal(vec4(p), vec4(0.0, 1.0, 2.0, 3.0))));
  return mix(h, b.b, nap * 0.5);
}
// three ways round, warp (the maps' v) up the body: from the side (z, y), from the front (x, y), from above (x, z)
float hfFbH(vec3 q, vec3 w) { return hfFbS(q.zy) * w.x + hfFbS(q.xy) * w.z + hfFbS(q.xz) * w.y; }
vec3 hfFbBump(vec3 pos, vec3 n, vec2 dH, float fd) {
  vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  return normalize(abs(det) * n - sign(det) * (dH.x * r1 + dH.y * r2));
}
// the fibres' sheen for one light (times its irradiance, so n.l is in it)
vec3 hfFbSheen(vec3 L, vec3 n, vec3 base) {
  if (vHfFb0.y <= 0.0 || vHfFb1.x <= 0.0) return vec3(0.0);
  vec3 V = normalize(vViewPosition), H = normalize(L + V);
  float nl = clamp(dot(n, L), 0.0, 1.0), nv = clamp(abs(dot(n, V)), 1e-3, 1.0), nh = clamp(dot(n, H), 0.0, 1.0);
  float inv = 1.0 / max(vHfFb1.y, 0.07);
  float D = (2.0 + inv) * pow(max(1.0 - nh * nh, 1e-4), inv * 0.5) / (2.0 * PI);
  float vis = 1.0 / (4.0 * (nl + nv - nl * nv) + 1e-3);
  return mix(sqrt(max(base, vec3(0.0))), vec3(1.0), vHfFb1.z) * (0.6 * vHfFb1.x * D * vis);
}
`;
  const CLOTH_NORMAL = `
  if (vHfFb0.y > 0.0) {
    float tile = vHfFb0.y, relief = vHfFb0.z;
    vec3 q = vHfFbP * hfFbUnit / tile;
    vec3 w = pow(abs(normalize(vHfFbN)), vec3(6.0)); w /= w.x + w.y + w.z;
    // a thread is a 16th of the tile: the weave fades out between 5 and 1.7 pixels a thread (finer, it would sparkle)
    float fp = length(fwidth(vHfFbP)) * hfFbUnit * 16.0 / tile;
    float fade = 1.0 - smoothstep(0.2, 0.6, fp);
    float h = 0.5;
    if (vHfFb0.x > -0.5 && hfFbM > 0.5) {
      h = hfFbH(q, w);
#ifndef HF_FB_FLAT
      if (fade > 0.0 && relief > 0.0) {
        // a thread stands about a third of its width: the height in metres, across a pixel each way
        vec3 px = dFdx(q), py = dFdy(q);
        vec2 dH = vec2(hfFbH(q + px, w) - h, hfFbH(q + py, w) - h) * relief * tile * 0.02 * 0.001 * fade;
        normal = hfFbBump(-vViewPosition, normal, dH, gl_FrontFacing ? 1.0 : -1.0);
      }
#endif
      h = mix(0.5, h, fade);
    }
    vec3 c = diffuseColor.rgb;
    c *= mix(1.0, 0.55 + 0.9 * h, vHfFb2.x);
    // denim's white weft in the valleys; from further off, a little paler all over
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(c, vec3(lum * 0.6 + 0.45) * vec3(0.96, 0.97, 1.0), vHfFb2.y * mix(0.1, 0.55 * smoothstep(0.55, 0.15, h), fade));
    // slubs and dye streaks, long along the warp
    if (vHfFb2.z > 0.0 && hfFbM > 0.5) {
      vec3 m = q * vec3(0.07, 0.015, 0.07);
      float s = texture2D(hfFbB, m.zy).b * w.x + texture2D(hfFbB, m.xy).b * w.z + texture2D(hfFbB, m.xz).b * w.y;
      c *= 1.0 + vHfFb2.z * 0.45 * (s - 0.5);
    }
    diffuseColor.rgb = c;
#ifdef HF_FB_TABLE
    roughnessFactor = vHfFb0.w;
#endif
    roughnessFactor = clamp(roughnessFactor * (1.0 + 0.3 * relief * (0.5 - h)), 0.04, 1.0);
  }
`;
  // the rim: brighter ambient light where the cloth turns away (fibres standing off it catch the light)
  const CLOTH_RIM = `
  if (vHfFb0.y > 0.0 && vHfFb1.w > 0.0) {
    float nvR = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
    reflectedLight.indirectDiffuse *= 1.0 + vHfFb1.w * 2.0 * pow(1.0 - nvR, 3.0);
  }
`;
  // the sheen into three's direct light, after its diffuse (r128 to r186 have these lines)
  function clothLight(s) {
    return s.replace(/(float dotNL = saturate\( dot\( ([\w.]+), directLight\.direction \) \);[\s\S]*?reflectedLight\.directDiffuse \+=[^;]*;)/,
      (m, all, n) => all + '\n\treflectedLight.directSpecular += irradiance * hfFbSheen( directLight.direction, ' + n + ', material.diffuseColor );');
  }
  function cloth(THREE, mat, o) {
    o = o || {};
    const table = !!o.table, n = FAB_NAMES.length;
    const U = { hfFbA: { value: o.a || null }, hfFbB: { value: o.b || null }, hfFbUnit: { value: o.unit || 1000 }, hfFbM: { value: o.a && o.b ? 1 : 0 } };
    if (table) {
      const v = [];
      FAB_NAMES.forEach((f) => { const a = fabricVec(f); for (let i = 0; i < 3; i++) v.push(new THREE.Vector4(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3])); });
      U.hfFbT = { value: v };
    } else U.hfFb = { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] };
    const h = {
      uniforms: U, fabric: null,
      set(name) {
        h.fabric = FAB.fabrics[name] ? name : null;
        if (table) return h;
        const a = fabricVec(h.fabric);
        for (let i = 0; i < 3; i++) U.hfFb.value[i].set(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]);
        if (o.rough !== false && h.fabric) mat.roughness = FAB.fabrics[h.fabric].rough;
        return h;
      }
    };
    h.set(o.fabric);
    mat.userData.hfCloth = h;
    if (mat.extensions) mat.extensions.derivatives = true;  // WebGL 1 on three before r151
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    const defs = '#define HF_FB_AT ' + (o.at || 'position') + '\n' + (table ? '#define HF_FB_TABLE\n#define HF_FB_N ' + n * 3 + '\n' : '') +
      (o.relief === false ? '#define HF_FB_FLAT\n' : '');
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = defs + CLOTH_VPARS + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + CLOTH_VERT);
      let f = sh.fragmentShader;
      if (f.indexOf('#include <lights_physical_pars_fragment>') >= 0) f = f.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment);
      f = clothLight(f)
        .replace('#include <common>', '#include <common>\nuniform float hfFbM;\n' + CLOTH_PARS)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + CLOTH_NORMAL)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + CLOTH_RIM);
      sh.fragmentShader = defs + f;
    };
    mat.customProgramCacheKey = function () { return (key ? key.call(this) : '') + '|hfcloth' + (table ? 't' : '') + (o.relief === false ? 'f' : '') + (o.at || ''); };
    mat.needsUpdate = true;
    return h;
  }

  // ------------------------------------------------------------------ the forge
  async function load(THREE, base, opts) {
    opts = opts || {};
    base = base.endsWith('/') ? base : base + '/';
    const lr = await fetch(base + 'library.json');
    if (!lr.ok) throw new Error('Human Forge: ' + base + 'library.json ' + lr.status);
    const lib = await lr.json();
    const ag = parseGLB(await fetchBuf(base + (lib.anims && lib.anims.file || 'anims.glb')));
    const info = {};
    (lib.anims && lib.anims.clips || []).forEach((c) => { info[c.name] = c; });
    const refHip = lib.anims && (lib.anims.ref_pelvis || lib.anims.ref_hip) || 0.95;
    // the clips, by node name (bone names are the same in every Forge person); each keeps the pelvis height its pelvis
    // track was made for (a pack's own ref_pelvis)
    function rawOf(g, ref) {
      return (g.json.animations || []).map((an) => {
        const tracks = an.channels.map((ch) => {
          const s = an.samplers[ch.sampler], node = g.json.nodes[ch.target.node].name;
          const times = Array.from(g.acc(s.input)), oa = g.json.accessors[s.output];
          // packs store rotations as normalised integers (glTF core allows it for animation output): back to -1..1
          const unit = oa.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[oa.componentType] : 0;
          const vals = Array.from(g.acc(s.output), unit ? (x) => Math.max(x / unit, -1) : undefined);
          return { node, path: ch.target.path, times, vals };
        });
        return { name: an.name, tracks, ref, duration: Math.max(...tracks.map((t) => t.times[t.times.length - 1])) };
      });
    }
    const rawClips = rawOf(ag, refHip);
    const linear = 'colorSpace' in new THREE.Texture();
    const types = {}, heroes = new Set(), crowds = new Set(), loaded = [];

    function clipOf(c, hip) {
      const k = hip / c.ref;
      return new THREE.AnimationClip(c.name, c.duration, c.tracks.map((t) => {
        if (t.path === 'rotation') return new THREE.QuaternionKeyframeTrack(t.node + '.quaternion', t.times, t.vals);
        const v = t.node === 'pelvis' ? t.vals.map((x) => x * k) : t.vals;
        return new THREE.VectorKeyframeTrack(t.node + '.position', t.times, v);
      }));
    }
    function clipsFor(hip) { return rawClips.map((c) => clipOf(c, hip)); }

    // clip packs (1.7): more clips beside anims.glb, listed in library.json's packs ({ name: { file, clips, ... } },
    // tools/forge_mocap.py); opt-in, as they cost a download: load(THREE, base, { packs: ['mocap'] }) or later
    // await forge.pack('mocap'). A pack's clips join forge.clips and every person, hero and crowd made after; heroes
    // already out get them too, crowds keep the clips they were baked with. A name anims.glb already has stays its own.
    const packs = {};
    function pack(name) {
      if (packs[name]) return packs[name];
      const P = lib.packs && lib.packs[name];
      if (!P) return Promise.reject(new Error('Human Forge: no pack ' + name + ' in library.json'));
      packs[name] = fetchBuf(base + (P.file || name + '.glb')).then((buf) => {
        const raw = rawOf(parseGLB(buf), P.ref_pelvis || P.ref_hip || refHip).filter((c) => {
          if (info[c.name] && info[c.name].pack !== name) { console.warn('Human Forge: pack ' + name + ' clip ' + c.name + ' left out (taken)'); return false; }
          return true;
        });
        (P.clips || []).forEach((c) => { if (raw.some((r) => r.name === c.name)) info[c.name] = Object.assign({ pack: name }, c); });
        raw.forEach((c) => rawClips.push(c));
        loaded.forEach((t) => raw.forEach((c) => t.clips.push(clipOf(c, t.hip))));
        heroes.forEach((h) => h.type.clips.forEach((c) => { if (!h.actions[c.name]) h.actions[c.name] = h.mixer.clipAction(c); }));
        return raw.map((c) => c.name);
      });
      return packs[name];
    }

    async function texOf(g, i, data) {
      const img = g.json.images[i || 0];
      const tex = new THREE.Texture(await loadImage(g.view(img.bufferView), img.mimeType));
      tex.flipY = false;
      if (data) { if (linear) tex.colorSpace = ''; }  // normal and roughness maps: numbers, not colours
      else if (linear) tex.colorSpace = opts.linearTextures ? 'srgb-linear' : 'srgb';
      else if (!opts.linearTextures && THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    }

    function meshesOf(g) {
      const J = g.json, lods = {};
      J.nodes.filter((n) => n.mesh !== undefined).forEach((n) => {
        const pr = J.meshes[n.mesh].primitives[0], a = pr.attributes;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(g.acc(a.POSITION), 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(g.acc(a.NORMAL), 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(g.acc(a.TEXCOORD_0), 2));
        geo.setAttribute('skinIndex', new THREE.BufferAttribute(g.acc(a.JOINTS_0), 4));
        geo.setAttribute('skinWeight', new THREE.BufferAttribute(g.acc(a.WEIGHTS_0), 4, true));
        if (a._SKIN !== undefined) geo.setAttribute('hfSkin', new THREE.BufferAttribute(g.acc(a._SKIN), 4, true));  // the ultra tier's skin (1.4)
        if (a._CLOTH !== undefined) geo.setAttribute('hfCloth', new THREE.BufferAttribute(g.acc(a._CLOTH), 4));  // each garment's fabric (1.5)
        if (a._FUZZ !== undefined) geo.setAttribute('hfFuzz', new THREE.BufferAttribute(g.acc(a._FUZZ), 4, true));  // peach fuzz (1.6)
        geo.setIndex(new THREE.BufferAttribute(g.acc(pr.indices), 1));
        geo.computeBoundingSphere();
        lods[n.name.replace('body_', '')] = geo;
      });
      return lods;
    }

    // the skin's micro map (library.json's skin), shared by every ultra person
    let micro = null;
    function microOf() {
      if (!micro) micro = fetchBuf(base + lib.skin.micro).then((b) => loadImage(new Uint8Array(b), 'image/webp')).then((im) => {
        const t = new THREE.Texture(im); t.flipY = false;
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true;
        return t;
      });
      return micro;
    }

    // the weaves (library.json's fabric, tools/forge_fabric.py), shared by every person built with fabrics; null if the
    // library has none (the cloth is then shaded without its weave)
    let fabMaps = null;
    function fabricsOf() {
      if (!fabMaps) {
        const f = lib.fabric || { a: 'fabric_a.webp', b: 'fabric_b.webp' };
        const one = (file) => fetchBuf(base + file).then((b) => loadImage(new Uint8Array(b), 'image/webp')).then((im) => {
          const t = new THREE.Texture(im); t.flipY = false;
          t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true;
          return t;
        });
        fabMaps = Promise.all([one(f.a), one(f.b)]).catch(() => null);
      }
      return fabMaps;
    }

    /* the ultra tier (built with forge.py build --ultra): its own file, the whole mesh smoothed, a 2048 texture */
    function ultra(t) {
      const u = t.meta.ultra;
      if (!u) return Promise.resolve(null);
      // ultra files live in R2 (library.json's ultraBase, forge.py publish), not beside the library; a game's own copy wins
      const at = opts.ultraBase || (u.local ? base : lib.ultraBase || base);
      if (!t.ultra) t.ultra = fetchBuf(at + u.file).then(async (buf) => {
        const g = parseGLB(buf), M = g.json.materials[0], P = M.pbrMetallicRoughness || {};
        const img = (ref) => ref && g.json.textures[ref.index].extensions.EXT_texture_webp.source;
        const out = { geo: meshesOf(g).ultra, tex: await texOf(g, img(P.baseColorTexture)) };
        // its own hair: the ultra atlas is laid out for its own pieces
        const fx = (g.json.nodes.find((n) => n.extras && n.extras.forge) || {}).extras;
        out.hair = fx && fx.forge.hair;
        if (out.hair) strands(THREE, out.geo, out.hair);
        if (M.normalTexture) out.normal = await texOf(g, img(M.normalTexture), true);
        if (P.metallicRoughnessTexture) out.rough = await texOf(g, img(P.metallicRoughnessTexture), true);
        out.skin = fx && fx.forge.skin;  // smoothness, age, foundation (forge_pack.py)
        out.fuzz = fx && fx.forge.fuzz;  // peach fuzz: how much, its colour (1.6)
        if (out.geo.attributes.hfSkin && lib.skin && opts.skin !== false) out.micro = await microOf().catch(() => null);
        return out;
      });
      return t.ultra;
    }

    async function type(id) {
      if (types[id]) return types[id];
      const p = (async () => {
        const g = parseGLB(await fetchBuf(base + id + '.glb'));
        const J = g.json;
        const tex = await texOf(g);
        const skin = J.skins[0];
        const joints = skin.joints.map((n) => J.nodes[n]);
        const parent = {};
        J.nodes.forEach((n, i) => (n.children || []).forEach((c) => { parent[c] = i; }));
        const ibm = g.acc(skin.inverseBindMatrices);
        const lods = meshesOf(g);
        const forge = (J.nodes.find((n) => n.extras && n.extras.forge) || {}).extras;
        if (forge && forge.forge.hair) Object.keys(lods).forEach((k) => strands(THREE, lods[k], forge.forge.hair));
        const meta = lib.people.find((q) => q.id === id) || {};
        // the pelvis' rest height (world y of its head, from its inverse bind matrix): walk clips scale to it
        const pj = skin.joints.findIndex((n) => J.nodes[n].name === 'pelvis');
        const pm = pj >= 0 ? new THREE.Matrix4().fromArray(ibm, pj * 16).invert ? new THREE.Matrix4().fromArray(ibm, pj * 16).invert() : new THREE.Matrix4().getInverse(new THREE.Matrix4().fromArray(ibm, pj * 16)) : null;
        const t = { id, J, joints, jointIdx: skin.joints, parent, ibm, lods, tex, meta, height: (forge && forge.forge.height) || meta.height || 1.75,
          hair: forge && forge.forge.hair, fuzz: forge && forge.forge.fuzz };
        // clothes with their fabrics (people built since 1.5): the weaves, once
        t.cloth = Object.keys(lods).some((k) => lods[k].attributes.hfCloth);
        if (t.cloth && opts.cloth !== false) t.fab = await fabricsOf();
        t.hip = pm ? pm.elements[13] : refHip;
        t.clips = clipsFor(t.hip);
        loaded.push(t);
        return t;
      })();
      types[id] = p;
      return p;
    }

    function rig(t) {
      // bones from the GLB's nodes, the person's group holding them and the prop node
      const group = new THREE.Group();
      group.name = t.id;
      const byNode = {};
      t.jointIdx.forEach((ni) => {
        const n = t.J.nodes[ni], b = new THREE.Bone();
        b.name = n.name;
        if (n.translation) b.position.fromArray(n.translation);
        if (n.rotation) b.quaternion.fromArray(n.rotation);
        byNode[ni] = b;
      });
      t.jointIdx.forEach((ni) => { const p = t.parent[ni]; if (byNode[p]) byNode[p].add(byNode[ni]); else group.add(byNode[ni]); });
      const bones = t.jointIdx.map((ni) => byNode[ni]);
      const inv = bones.map((b, i) => new THREE.Matrix4().fromArray(t.ibm, i * 16));
      const prop = new THREE.Object3D();
      prop.name = 'prop';
      group.add(prop);
      return { group, bones, skeleton: new THREE.Skeleton(bones, inv), prop };
    }

    function material(t, extra, u) {
      const m = new THREE.MeshStandardMaterial(Object.assign({ map: t.tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, metalness: 0 }, extra || {}));
      // the hair's part of the texture and its strand direction (forge_pack.py, from 1.3): shaded as hair
      const h = u ? u.hair : t.hair;
      if (h && opts.hair !== false) hair(THREE, m, Object.assign({ size: (u ? u.tex : t.tex).image.width }, h));
      return m;
    }
    const OLD_SKINNING = 'skinning' in new THREE.MeshStandardMaterial(); // three before r129 wants skinning: true on the material
    // the ultra normal maps point green up the image (MakeHuman's, OpenGL style) and the atlas runs v down it: three
    // (r128 to r186 alike, tested) reads green along +v, so flip it
    const NORMAL_Y = -1;
    function heroMaterial(t, u) {
      const m = material(t, u ? Object.assign({ map: u.tex }, u.normal ? { normalMap: u.normal, normalScale: new THREE.Vector2(1, NORMAL_Y) } : {},
        u.rough ? { roughnessMap: u.rough, roughness: 1 } : {}) : null, u);
      if (OLD_SKINNING) m.skinning = true;
      if (u && u.micro) skin(THREE, m, Object.assign({ micro: u.micro, tileMm: lib.skin.tile_mm }, u.skin || {}));
      // peach fuzz (1.6): the sheen and rim on every LOD, the hairs themselves on the ultra tier
      const gf = u ? u.geo : t.lods.hi || t.lods[Object.keys(t.lods)[0]], fz = u ? u.fuzz : t.fuzz;
      if (gf && gf.attributes.hfFuzz && fz && opts.fuzz !== false) fuzz(THREE, m, Object.assign({ unit: 1000, strands: !!u && opts.fuzzStrands !== false }, fz));
      // the clothes by their fabrics (1.5): each garment's own, per vertex; opts.cloth false leaves them plain,
      // opts.clothRelief false keeps the sheen and roughness without the weave (phones)
      const g = u ? u.geo : t.lods.hi || t.lods[Object.keys(t.lods)[0]];
      if (g && g.attributes.hfCloth && opts.cloth !== false) {
        const f = t.fab || null;
        cloth(THREE, m, { table: true, a: f && f[0], b: f && f[1], unit: 1000, relief: opts.clothRelief !== false });
      }
      return m;
    }

    // ---------------------------------------------------------------- heroes
    async function hero(id, o) {
      o = o || {};
      const t = await type(id);
      const r = rig(t);
      const mat = o.material || heroMaterial(t);
      if (o.material && OLD_SKINNING) o.material.skinning = true;
      const meshes = {};
      const u = o.ultra ? await ultra(t) : null;
      const geos = Object.assign({}, t.lods, u ? { ultra: u.geo } : {});
      Object.keys(geos).forEach((k) => {
        const m = new THREE.SkinnedMesh(geos[k], k === 'ultra' && !o.material ? heroMaterial(t, u) : mat);
        m.name = 'body_' + k;
        m.castShadow = o.castShadow !== false;
        m.receiveShadow = !!o.receiveShadow;
        m.frustumCulled = false; // the bounds are the rest pose's; a seated person leaves them
        r.group.add(m);
        m.bind(r.skeleton, new THREE.Matrix4());
        meshes[k] = m;
      });
      const mixer = new THREE.AnimationMixer(r.group);
      const actions = {};
      t.clips.forEach((c) => { actions[c.name] = mixer.clipAction(c); });
      let cur = null, lod = null;
      const B = body(r, o);
      const h = {
        id, object: r.group, prop: r.prop, mixer, actions, type: t, clip: null,
        lod(k) {
          if (k === lod || !meshes[k]) return h;
          lod = k;
          Object.keys(meshes).forEach((q) => { meshes[q].visible = q === k; });
          return h;
        },
        play(name, p) {
          p = p || {};
          const a = actions[name];
          if (!a) throw new Error('Human Forge: no clip ' + name);
          const fade = p.fade === undefined ? 0.25 : p.fade;
          if (B.loco) {
            // leaving move(): the gait's clips fade out; one of them asked for by name keeps its place in the cycle
            const was = B.loco.list;
            B.loco = null;
            was.forEach((x) => { if (x !== a) { if (fade > 0) x.fadeOut(fade); else x.stop(); } });
            if (was.indexOf(a) >= 0 && !p.restart) {
              a.setEffectiveWeight(1).setEffectiveTimeScale(p.speed || 1);
              cur = a; h.clip = name; r.prop.visible = !!(info[name] && info[name].prop);
              return h;
            }
            cur = null;
            a.reset().setEffectiveWeight(1);
            a.setEffectiveTimeScale(p.speed || 1);
            if (p.time !== undefined) a.time = p.time; else if (p.phase !== undefined) a.time = p.phase * a.getClip().duration;
            a.play();
            if (fade > 0) a.fadeIn(fade);
            cur = a; h.clip = name; r.prop.visible = !!(info[name] && info[name].prop);
            return h;
          }
          if (cur === a && !p.restart) { if (p.speed) a.setEffectiveTimeScale(p.speed); return h; }
          a.reset();
          a.setEffectiveWeight(1);  // move() leaves its clips' weights where the gait had them
          a.setEffectiveTimeScale(p.speed || 1);
          if (p.time !== undefined) a.time = p.time; else if (p.phase !== undefined) a.time = p.phase * a.getClip().duration;
          a.play();
          if (cur && cur !== a && fade > 0) cur.crossFadeTo(a, fade, false);
          else if (cur && cur !== a) cur.stop();  // restarting the clip that plays must not stop it (before 1.7 it did)
          cur = a;
          h.clip = name;
          r.prop.visible = !!(info[name] && info[name].prop);
          return h;
        },
        /* walking speed (m/s) to the clip's own playback rate, so feet do not slide */
        pace(speed) {
          const c = info[h.clip];
          if (cur && c && c.speed && !B.loco) cur.setEffectiveTimeScale(speed / (c.speed * (t.hip / refHip) * h.object.scale.y));
          return h;
        },
        /* (1.9) going along at speed m/s (0 stands): idle, walk and run blended by speed, the two gaits kept in step,
           each played at the rate its feet need; it eases toward a new speed (p.ease, per second, default 4; p.now
           jumps). p.idle / p.walk / p.run name other clips (a pack's walk_sad, say). play() leaves it. Leans into
           turns as the game turns h.object, the head leading. */
        move(speed, p) {
          p = p || {};
          const names = [p.idle || 'idle', p.walk || 'walk', p.run || 'run'];
          names.forEach((n) => { if (!actions[n]) throw new Error('Human Forge: no clip ' + n); });
          const L = B.loco;
          if (!L || L.names.join() !== names.join()) {
            const list = names.map((n) => actions[n]);
            const keep = L ? L.list : cur ? [cur] : [];
            if (L) L.list.forEach((x) => { if (list.indexOf(x) < 0) x.fadeOut(0.25); });
            else if (cur && list.indexOf(cur) < 0) cur.fadeOut(p.fade === undefined ? 0.25 : p.fade);
            list.forEach((x) => { if (keep.indexOf(x) < 0) { x.reset(); x.setEffectiveWeight(0); x.play(); } });
            B.loco = { names, list, v: L ? L.v : cur === list[1] || cur === list[2] ? speed : 0, target: 0, ease: 4,
              // fading in over a quarter second unless what played is one of these (then it carries on)
              master: L || keep.some((x) => list.indexOf(x) >= 0) ? 1 : 0 };
            cur = null;
            r.prop.visible = false;
          }
          B.loco.target = Math.max(0, speed);
          B.loco.ease = p.ease || 4;
          if (p.now) B.loco.v = B.loco.target;
          return h;
        },
        /* (1.9) look at a point (a THREE.Vector3 in the world, or an Object3D to follow) with the head, neck and chest,
           turned at most p.max degrees (70) and eased; null looks ahead again. p.weight 0..1. */
        look(target, p) { B.lookAt(target, p); return h; },
        /* (1.9) the ground's height (world y) at world x, z, or null; set, the feet stand on it (heights other than the
           origin's taken up by the knees and hips, soles tilted to its slope). h.ground = null turns it off. */
        get ground() { return B.ground; },
        set ground(fn) { B.ground = fn || null; },
        /* (1.9) breathing laid over every clip (the chest and shoulders; faster and deeper after running): on unless
           hero(id, { breathe: false }) or h.breathe = false */
        get breathe() { return B.breathe; },
        set breathe(v) { B.breathe = !!v; },
        /* (1.9) h.onstep = (side, position) => {}: called as a foot lands, for clips that list their footfalls
           (forge.clips[name].steps: walk, run, carry, carry_plate and the packs' moving loops) */
        onstep: null,
        update(dt) {
          B.before(h, dt, actions, info, t, refHip, cur);
          mixer.update(dt);
          B.after(h, dt, info);
          return h;
        },
        dispose() { heroes.delete(h); r.group.removeFromParent && r.group.removeFromParent(); mixer.stopAllAction(); },
        auto: o.autoLod !== false,
        ultra: !!u
      };
      h.lod(o.lod || (u ? 'ultra' : 'hi'));
      h.play(o.clip || 'idle', { fade: 0, phase: o.phase !== undefined ? o.phase : Math.random() });
      heroes.add(h);
      return h;
    }

    // ---------------------------------------------------------------- the body over the clips (1.9)
    // What a hero does on top of its mixer: move() blends idle, walk and run by speed in step; then, after the mixer has
    // posed the bones each frame, breathing, a lean into turns, the head turned to look, the feet set on the ground
    // and footsteps. Every change is made to the mixer's fresh pose and undone before the next mixer update, so a bone a
    // clip leaves untouched never drifts. Nothing is done (and nothing costs) when none of it is on.
    const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _qd = new THREE.Quaternion();
    const _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vc = new THREE.Vector3(), _vd = new THREE.Vector3(), _ve = new THREE.Vector3();
    const _X = new THREE.Vector3(1, 0, 0), _Y = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1);
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
    const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
    const sstep = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

    function body(r, o) {
      const bone = {};
      r.bones.forEach((b) => { bone[b.name] = b; });
      const g = r.group;
      // the rest pose, in the person's own space (the group's): the head's facing, the ankle's height
      g.updateMatrixWorld(true);
      const gq = (b, out) => {   // a bone's rotation in the group's space, from the local rotations up to the group
        out.copy(b.quaternion);
        for (let p = b.parent; p && p !== g; p = p.parent) out.premultiply(p.quaternion);
        return out;
      };
      const restHead = bone.head ? gq(bone.head, new THREE.Quaternion()).conjugate() : null;
      const ankleRest = bone.foot_l ? bone.foot_l.getWorldPosition(new THREE.Vector3()).y : 0.08;
      const saved = [];   // [bone, quaternion, position or null] as the mixer left them
      const touch = (b, pos) => {
        for (let i = 0; i < saved.length; i++) if (saved[i][0] === b) { if (pos && !saved[i][2]) saved[i][2] = b.position.clone(); return; }
        saved.push([b, b.quaternion.clone(), pos ? b.position.clone() : null]);
      };
      const B = {
        loco: null, ground: o.ground || null, breathe: o.breathe !== false,
        look: null, lookW: 0, lookMax: 70, yaw: 0, pitch: 0, wYaw: 0, lead: 0,
        bt: Math.random() * 20, exert: 0, lean: 0, heading: null, turn: 0,
        drop: 0, off: { l: 0, r: 0 }, phase: {},
        lookAt(target, p) {
          p = p || {};
          B.look = target || null;
          B.lookW = target ? (p.weight === undefined ? 1 : p.weight) : 0;
          B.lookMax = p.max || 70;
        }
      };
      // a rotation about an axis of the group's space, given to a bone in its own
      function turnG(b, axis, ang) {
        if (!b || !ang) return;
        touch(b);
        gq(b, _qa);                                     // the bone in the group
        _qb.copy(_qa).multiply(_qc.copy(b.quaternion).conjugate()); // its parent in the group
        _qd.setFromAxisAngle(axis, ang);
        b.quaternion.copy(_qb.conjugate()).multiply(_qd).multiply(_qa);
      }

      B.before = function (h, dt, actions, info, t, refHip, cur) {
        // what the last frame changed goes back as the mixer left it
        for (let i = 0; i < saved.length; i++) { saved[i][0].quaternion.copy(saved[i][1]); if (saved[i][2]) saved[i][0].position.copy(saved[i][2]); }
        saved.length = 0;
        const L = B.loco;
        if (!L) return;
        L.master = Math.min(1, L.master + dt / 0.25);
        L.v += (L.target - L.v) * ease(dt, L.ease);
        const k = (t.hip / refHip) * h.object.scale.y;
        const [aI, aW, aR] = L.list, [nI, nW, nR] = L.names;
        const vw = ((info[nW] && info[nW].speed) || 1.3) * k, vr = Math.max(vw * 1.2, ((info[nR] && info[nR].speed) || 3.1) * k);
        const Tw = aW.getClip().duration, Tr = aR.getClip().duration;
        const v = L.v;
        let wI = 0, wW = 0, wR = 0, sW = 1, sR = 1;
        if (v <= vw * 0.5) { wW = v / (vw * 0.5); wI = 1 - wW; sW = Math.max(v / vw, 0.45); }
        else if (v <= vw) { wW = 1; sW = v / vw; }
        else if (v < vr) {
          // between the gaits: a stride between theirs, both clips through a cycle in the same time
          wR = (v - vw) / (vr - vw); wW = 1 - wR;
          const stride = vw * Tw + (vr * Tr - vw * Tw) * wR, rate = v / stride;
          sW = Tw * rate; sR = Tr * rate;
        } else { wR = 1; sR = v / vr; }
        // the one with less weight follows the other's footfalls (each clip's left foot lands at its own phase)
        const lp = (n) => { const s = info[n] && info[n].steps; const f = s && s.find((x) => x[1] === 'l'); return f ? f[0] : 0; };
        const lead = wW >= wR ? aW : aR, fol = lead === aW ? aR : aW;
        const fr = (((lead.time / lead.getClip().duration) - lp(lead === aW ? nW : nR) + lp(fol === aW ? nW : nR)) % 1 + 1) % 1;
        fol.time = fr * fol.getClip().duration;
        aI.setEffectiveWeight(wI * L.master); aW.setEffectiveWeight(wW * L.master); aR.setEffectiveWeight(wR * L.master);
        aW.setEffectiveTimeScale(sW); aR.setEffectiveTimeScale(sR); aI.setEffectiveTimeScale(1);
        h.clip = wI > wW && wI > wR ? nI : wW >= wR ? nW : nR;
        B.vNow = v; B.vRun = vr; B.vWalk = vw;
        B.lead = lead;
      };

      B.after = function (h, dt, info) {
        if (!dt) return;
        const L = B.loco;
        const moving = L ? L.v : 0;
        // the turn rate, from the heading the game gives h.object
        const turning = L || B.lean;
        if (turning) {
          h.object.getWorldDirection(_va);
          const hd = Math.atan2(_va.x, _va.z);
          const w = B.heading === null ? 0 : wrap(hd - B.heading) / dt;
          B.heading = hd;
          B.turn += (clamp(w, -4, 4) - B.turn) * ease(dt, 8);
        } else B.heading = null;
        const doLook = B.look || B.lookW > 0.001 || B.wYaw || (L && Math.abs(B.turn) > 0.01);
        if (!B.breathe && !turning && !doLook && !B.ground && !h.onstep) return;

        // breathing: the chest lifts and the shoulders with it, quicker and deeper for a while after running
        if (B.breathe) {
          const ex = L && B.vRun ? clamp((L.v - B.vWalk) / (B.vRun - B.vWalk), 0, 1) : 0;
          B.exert += (ex - B.exert) * ease(dt, ex > B.exert ? 0.5 : 0.08);
          B.bt += dt * (0.24 + 0.36 * B.exert);
          const s = Math.sin(2 * Math.PI * B.bt), amp = (0.8 + 1.4 * B.exert) * Math.PI / 180;
          turnG(bone.spine_02, _X, -0.5 * amp * s);
          turnG(bone.spine_03, _X, -0.5 * amp * s);
          turnG(bone.clavicle_l, _Z, 0.9 * amp * (s + 1) * 0.5);
          turnG(bone.clavicle_r, _Z, -0.9 * amp * (s + 1) * 0.5);
        }

        // the lean into a turn, the whole body about the feet: as a body leans to go round (tan = v w / g)
        if (turning) {
          const want = L ? clamp(-Math.atan(moving * B.turn / 9.81), -0.26, 0.26) : 0;
          B.lean += (want - B.lean) * ease(dt, 6);
          if (Math.abs(B.lean) < 1e-4 && !L) B.lean = 0;
          const p = bone.pelvis;
          if (p && B.lean) {
            touch(p, true);
            _qd.setFromAxisAngle(_Z, B.lean);
            if (p.parent === r.group) { p.position.applyQuaternion(_qd); p.quaternion.premultiply(_qd); }
            else turnG(p, _Z, B.lean);
          }
        }

        // looking: at the target, or (moving) a little into the turn
        if (doLook && bone.head && restHead) {
          let yawE = 0, pitchE = 0, w = 0, dirYaw = 0;
          g.updateMatrixWorld(true);
          const hp = bone.head.getWorldPosition(_vb);
          g.worldToLocal(hp);
          gq(bone.head, _qa).multiply(restHead);
          const f = _va.copy(_Z).applyQuaternion(_qa);
          const fy = Math.atan2(f.x, f.z), fp = Math.asin(clamp(f.y, -1, 1));
          if (B.look) {
            const tp = B.look.isObject3D ? B.look.getWorldPosition(_vc) : _vc.copy(B.look);
            g.worldToLocal(tp).sub(hp);
            dirYaw = Math.atan2(tp.x, tp.z);
            yawE = wrap(dirYaw - fy);
            pitchE = Math.atan2(tp.y, Math.hypot(tp.x, tp.z)) - fp;
            // behind the shoulder: let it go rather than wrench the neck round
            w = Math.abs(yawE) > 2.1 ? 0 : B.lookW;
            const mx = B.lookMax * Math.PI / 180;
            yawE = clamp(yawE, -mx, mx); pitchE = clamp(pitchE, -0.6, 0.5);
          } else if (L) { yawE = clamp(B.turn * 0.3, -0.45, 0.45); w = 1; dirYaw = fy + yawE; }
          B.wYaw += (yawE * w - B.wYaw) * ease(dt, 5);
          B.pitch += (pitchE * w - B.pitch) * ease(dt, 5);
          if (Math.abs(B.wYaw) < 1e-4 && Math.abs(B.pitch) < 1e-4 && !B.look) { B.wYaw = 0; B.pitch = 0; }
          const left = _vd.set(Math.cos(dirYaw), 0, -Math.sin(dirYaw));
          [['spine_01', 0.1, 0], ['spine_02', 0.15, 0], ['spine_03', 0.15, 0.15], ['neck_01', 0.25, 0.35], ['head', 0.35, 0.5]].forEach(([n, a, b]) => {
            turnG(bone[n], _Y, B.wYaw * a);
            turnG(bone[n], left, -B.pitch * b);
          });
        }

        // the feet on the ground
        if (B.ground && bone.thigh_l && bone.foot_l) feet(h, dt);

        // footsteps: the leading clip's footfalls crossed this frame
        if (h.onstep) {
          const a = L ? B.lead : h.actions[h.clip];
          const name = a && a.getClip().name, st = name && info[name] && info[name].steps;
          if (st && a.getEffectiveWeight() > 0.3) {
            const ph = a.time / a.getClip().duration, was = B.phase[name];
            B.phase[name] = ph;
            if (was !== undefined && was !== ph) st.forEach(([s, side]) => {
              const crossed = was <= ph ? was < s && s <= ph : was < s || s <= ph;
              if (crossed) {
                g.updateMatrixWorld(true);
                h.onstep(side, bone['foot_' + side] ? bone['foot_' + side].getWorldPosition(new THREE.Vector3()) : g.getWorldPosition(new THREE.Vector3()));
              }
            });
          }
        }
      };

      // two bones (thigh, calf) turned so the ankle reaches t (world), the knee bending in the plane it bent in
      // (D. Holden's two-joint solution); the foot keeps its world rotation
      function legIK(side, t, footQ) {
        const A = bone['thigh_' + side], Bn = bone['calf_' + side], C = bone['foot_' + side];
        touch(A); touch(Bn); touch(C);
        const a = A.getWorldPosition(new THREE.Vector3()), b = Bn.getWorldPosition(new THREE.Vector3()), c = C.getWorldPosition(new THREE.Vector3());
        const lab = b.distanceTo(a), lcb = c.distanceTo(b), lat = clamp(t.distanceTo(a), 0.01, lab + lcb - 0.002);
        const dot = (u, v) => clamp(u.dot(v), -1, 1);
        const ca = _va.copy(c).sub(a).normalize(), ba = _vb.copy(b).sub(a).normalize(), ab = _vc.copy(a).sub(b).normalize(), cb = _vd.copy(c).sub(b).normalize(), ta = _ve.copy(t).sub(a).normalize();
        const acab0 = Math.acos(dot(ca, ba)), babc0 = Math.acos(dot(ab, cb)), acat0 = Math.acos(dot(ca, ta));
        const acab1 = Math.acos(clamp((lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat), -1, 1));
        const babc1 = Math.acos(clamp((lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb), -1, 1));
        const ax0 = new THREE.Vector3().crossVectors(ca, ba);
        if (ax0.lengthSq() < 1e-8) ax0.set(1, 0, 0).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()));
        ax0.normalize();
        const ax1 = new THREE.Vector3().crossVectors(ca, ta);
        const qa = A.getWorldQuaternion(new THREE.Quaternion()), qb = Bn.getWorldQuaternion(new THREE.Quaternion());
        const pa = A.parent.getWorldQuaternion(new THREE.Quaternion());
        const r0 = new THREE.Quaternion().setFromAxisAngle(ax0, acab1 - acab0);
        const r1 = new THREE.Quaternion().setFromAxisAngle(ax0, babc1 - babc0);
        const r2 = ax1.lengthSq() > 1e-10 ? new THREE.Quaternion().setFromAxisAngle(ax1.normalize(), acat0) : new THREE.Quaternion();
        // the thigh: bent in its plane, then swung onto the target; the calf bent about the same knee axis
        const na = r2.clone().multiply(r0).multiply(qa);
        const nb = r2.clone().multiply(r0).multiply(r1).multiply(qb);
        A.quaternion.copy(pa.conjugate()).multiply(na);
        Bn.quaternion.copy(na.clone().conjugate()).multiply(nb);
        C.quaternion.copy(nb.conjugate()).multiply(footQ);
      }

      function feet(h, dt) {
        const gr = B.ground;
        g.updateMatrixWorld(true);
        const base = g.getWorldPosition(new THREE.Vector3()).y, sc = g.getWorldScale(new THREE.Vector3()).y;
        const sides = ['l', 'r'], at = {}, want = {};
        sides.forEach((s) => {
          const p = bone['foot_' + s].getWorldPosition(new THREE.Vector3());
          at[s] = p;
          const y = gr(p.x, p.z);
          want[s] = typeof y === 'number' && isFinite(y) ? clamp(y - base, -0.45 * sc, 0.45 * sc) : 0;
        });
        // each foot follows its ground quickly (a swinging foot passes over it), the hips more slowly
        const kf = ease(dt, 30), kp = ease(dt, 10);
        sides.forEach((s) => { B.off[s] += (want[s] - B.off[s]) * kf; });
        B.drop += (Math.min(B.off.l, B.off.r) - B.drop) * kp;
        // the hips down (or up) by the lower foot's ground
        const p = bone.pelvis;
        if (p && Math.abs(B.drop) > 1e-5) {
          touch(p, true);
          const w = p.getWorldPosition(new THREE.Vector3());
          w.y += B.drop;
          p.position.copy(p.parent.worldToLocal(w));
          g.updateMatrixWorld(true);
        }
        sides.forEach((s) => {
          const C = bone['foot_' + s];
          const footQ = C.getWorldQuaternion(new THREE.Quaternion());
          const ankle = at[s];   // where the clip had it
          const tgt = ankle.clone();
          tgt.y += B.off[s];
          // planted (low in the clip): the sole tilted to the ground's slope
          const plant = 1 - sstep(ankleRest + 0.03, ankleRest + 0.14, (ankle.y - base) / sc);
          if (plant > 0.01) {
            const fwd = bone['ball_' + s] ? bone['ball_' + s].getWorldPosition(new THREE.Vector3()).sub(ankle) : new THREE.Vector3(0, 0, 0.12);
            fwd.y = 0;
            if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, 0.12);
            fwd.setLength(0.12 * sc);
            const side = new THREE.Vector3(fwd.z, 0, -fwd.x).setLength(0.07 * sc);
            const hy = (x, z) => { const y = gr(x, z); return typeof y === 'number' && isFinite(y) ? y : base; };
            const yf = hy(ankle.x + fwd.x, ankle.z + fwd.z), yb = hy(ankle.x - fwd.x, ankle.z - fwd.z);
            const yl = hy(ankle.x + side.x, ankle.z + side.z), yr = hy(ankle.x - side.x, ankle.z - side.z);
            const df = fwd.clone().multiplyScalar(2); df.y = yf - yb;
            const ds = side.clone().multiplyScalar(2); ds.y = yl - yr;
            const n = new THREE.Vector3().crossVectors(df, ds).normalize();
            if (n.y < 0) n.negate();
            if (n.y > 0.5) {
              const tilt = new THREE.Quaternion().setFromUnitVectors(_Y, n);
              tilt.slerp(new THREE.Quaternion(), 1 - plant);
              footQ.premultiply(tilt);
            }
          }
          legIK(s, tgt, footQ);
          g.updateMatrixWorld(true);
        });
      }
      return B;
    }

    // ---------------------------------------------------------------- crowds
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

    function bake(t, names, fps) {
      // every clip's bone matrices, frame by frame, into one float texture: a row per frame, 4 texels per bone
      const r = rig(t);
      const m = new THREE.SkinnedMesh(t.lods.lo || t.lods.md, new THREE.MeshBasicMaterial());
      r.group.add(m);
      m.bind(r.skeleton, new THREE.Matrix4());
      const mixer = new THREE.AnimationMixer(r.group);
      // after the bones: 4 texels for the prop's matrix, then (1.10) 6 for the ground and look layers: each ankle
      // (xyz, how planted 0..1), and the pivots of spine_02, spine_03, neck_01 and head (xyz; spine_02's w: standing 0..1)
      const nb = r.bones.length, X = nb * 4 + 4, cols = X + 6;
      const byName = {};
      r.bones.forEach((b) => { byName[b.name] = b; });
      const CHAIN = ['spine_02', 'spine_03', 'neck_01', 'head'].map((n) => byName[n]);
      const ANK = [byName.foot_l, byName.foot_r];
      // each bone's part: 1-4 the look's chain (every bone takes the nearest of them it hangs from: the arms turn with the
      // chest, the jaw and eyes with the head), 5-7 the left thigh, calf and foot, 8-10 the right's
      const ROLE = { spine_02: 1, spine_03: 2, neck_01: 3, head: 4, thigh_l: 5, calf_l: 6, foot_l: 7, thigh_r: 8, calf_r: 9, foot_r: 10 };
      const role = new Float32Array(nb);
      r.bones.forEach((b, i) => { for (let o = b; o && o.isBone; o = o.parent) if (ROLE[o.name]) { role[i] = ROLE[o.name]; break; } });
      r.group.updateMatrixWorld(true);
      const wp = (b, v) => (b ? b.getWorldPosition(v) : v.set(0, 0, 0));
      const restAnk = Math.min(...ANK.map((b) => wp(b, _p).y)), restPel = byName.pelvis ? wp(byName.pelvis, _p).y : 1;
      const clips = names.map((n) => t.clips.find((c) => c.name === n)).filter(Boolean);
      const at = {};
      let rows = 0;
      clips.forEach((c) => { const n = Math.max(2, Math.round(c.duration * fps)); at[c.name] = { start: rows, frames: n, fps: n / c.duration, duration: c.duration }; rows += n; });
      const data = new Float32Array(cols * 4 * rows);
      const propM = new Float32Array(16 * rows);
      const ank = new Float32Array(5 * rows); // per row: the ankles' x, z (left, right) and standing, for propAt
      clips.forEach((c) => {
        const a = mixer.clipAction(c);
        mixer.stopAllAction();
        a.play();
        const A = at[c.name];
        for (let f = 0; f < A.frames; f++) {
          a.time = (f / A.frames) * c.duration;
          mixer.update(0);
          r.group.updateMatrixWorld(true);
          r.skeleton.update();
          data.set(r.skeleton.boneMatrices, (A.start + f) * cols * 4);
          r.prop.matrixWorld.toArray(propM, (A.start + f) * 16);
          data.set(r.prop.matrixWorld.elements, (A.start + f) * cols * 4 + nb * 16);
          const o = ((A.start + f) * cols + X) * 4;
          ANK.forEach((b, k) => {
            wp(b, _p);
            data.set([_p.x, _p.y, _p.z, 1 - sstep(restAnk + 0.03, restAnk + 0.14, _p.y)], o + k * 4);
            ank[(A.start + f) * 5 + k * 2] = _p.x; ank[(A.start + f) * 5 + k * 2 + 1] = _p.z;
          });
          // standing: the pelvis near its rest height (sitting, lying and driving clips keep off the ground layer)
          const st = sstep(0.62, 0.8, (byName.pelvis ? wp(byName.pelvis, _p).y : restPel) / restPel);
          ank[(A.start + f) * 5 + 4] = st;
          CHAIN.forEach((b, k) => { wp(b, _p); data.set([_p.x, _p.y, _p.z, k ? 1 : st], o + 8 + k * 4); });
        }
      });
      const tex = new THREE.DataTexture(data, cols, rows, THREE.RGBAFormat, THREE.FloatType);
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.flipY = false;
      tex.needsUpdate = true;
      return { tex, at, cols, rows, nb, X, role, propM, ank };
    }

    const GLSL_PARS = `
      #define HF_CROWD
      uniform sampler2D hfBones; uniform float hfTime;
      attribute vec4 hfAnim; // first row, frames, frames per second, time offset (s)
      attribute vec4 hfAnimB; // (1.9) the clip faded out of: as hfAnim
      attribute vec4 hfFade;  // its rate, when the fade began (hfTime), how long it lasts (s; 0: no fade); w: the rate now
      #define hfRate hfFade.w
      attribute vec4 hfPose;  // (1.10) look yaw, pitch (radians); the ground's rise per metre along the person's x, z
      uniform float hfRole[HF_NB];
      #ifndef USE_SKINNING
      attribute vec4 skinIndex; attribute vec4 skinWeight;
      #endif
      mat4 hfBone(int row, float j) {
        int c = int(j) * 4;
        return mat4(texelFetch(hfBones, ivec2(c, row), 0), texelFetch(hfBones, ivec2(c + 1, row), 0),
                    texelFetch(hfBones, ivec2(c + 2, row), 0), texelFetch(hfBones, ivec2(c + 3, row), 0));
      }
      // (1.10) the look and the ground, per bone on top of the baked pose (only for people given one: hfPose not zero)
      vec4 hfX(int row, int k) { return texelFetch(hfBones, ivec2(HF_X + k, row), 0); }
      mat4 hfAbout(vec3 p, mat3 R) { return mat4(vec4(R[0], 0.0), vec4(R[1], 0.0), vec4(R[2], 0.0), vec4(p - R * p, 1.0)); }
      mat3 hfYP(float y, float p) {
        float cy = cos(y), sy = sin(y), cp = cos(p), sp = sin(p);
        return mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(1.0, 0.0, 0.0, 0.0, cp, sp, 0.0, -sp, cp);
      }
      mat3 hfTiltOf(vec3 n, float w) {
        vec3 ax = vec3(n.z, 0.0, -n.x); float s = length(ax);
        if (s < 1e-4 || w < 0.01) return mat3(1.0);
        ax /= s; float a = asin(min(s, 1.0)) * w, c = cos(a), si = sin(a), t = 1.0 - c;
        return mat3(t * ax.x * ax.x + c, t * ax.x * ax.y + si * ax.z, t * ax.x * ax.z - si * ax.y,
                    t * ax.x * ax.y - si * ax.z, t * ax.y * ax.y + c, t * ax.y * ax.z + si * ax.x,
                    t * ax.x * ax.z + si * ax.y, t * ax.y * ax.z - si * ax.x, t * ax.z * ax.z + c);
      }
      const float HF_YAW[5] = float[5](0.0, 0.1, 0.25, 0.55, 1.0);
      const float HF_PIT[5] = float[5](0.0, 0.0, 0.1, 0.45, 1.0);
      mat4 hfAdj(int row, int r, float db, float dl, float dr, vec4 aL, vec4 aR, vec3 n, float st) {
        mat4 A = mat4(1.0);
        if (r >= 1 && r <= 4 && (hfPose.x != 0.0 || hfPose.y != 0.0)) {
          for (int k = 1; k <= 4; k++) {
            if (k > r) break;
            A = A * hfAbout(hfX(row, 1 + k).xyz, hfYP((HF_YAW[k] - HF_YAW[k - 1]) * hfPose.x, (HF_PIT[k] - HF_PIT[k - 1]) * hfPose.y));
          }
        }
        float dy = db;
        if (r >= 5) {
          bool L = r <= 7; int s = L ? r - 4 : r - 7;
          float d = (L ? dl : dr) - db;
          dy += d * (s == 1 ? 0.35 : s == 2 ? 0.85 : 1.0);
          if (s == 3) { vec4 a = L ? aL : aR; A = hfAbout(a.xyz, hfTiltOf(n, a.w * st)); }
        }
        A[3].y += dy;
        return A;
      }
      mat4 hfSkin(int row) {
        mat4 b0 = hfBone(row, skinIndex.x), b1 = hfBone(row, skinIndex.y), b2 = hfBone(row, skinIndex.z), b3 = hfBone(row, skinIndex.w);
        if (hfPose != vec4(0.0)) {
          vec4 aL = vec4(0.0), aR = vec4(0.0); vec3 n = vec3(0.0, 1.0, 0.0);
          float db = 0.0, dl = 0.0, dr = 0.0, st = 0.0;
          if (hfPose.z != 0.0 || hfPose.w != 0.0) {
            aL = hfX(row, 0); aR = hfX(row, 1); st = hfX(row, 2).w;
            dl = clamp(dot(hfPose.zw, aL.xz), -0.25, 0.25) * st; dr = clamp(dot(hfPose.zw, aR.xz), -0.25, 0.25) * st;
            db = min(dl, dr); n = normalize(vec3(-hfPose.z, 1.0, -hfPose.w));
          }
          b0 = hfAdj(row, int(hfRole[int(skinIndex.x)] + 0.5), db, dl, dr, aL, aR, n, st) * b0;
          b1 = hfAdj(row, int(hfRole[int(skinIndex.y)] + 0.5), db, dl, dr, aL, aR, n, st) * b1;
          b2 = hfAdj(row, int(hfRole[int(skinIndex.z)] + 0.5), db, dl, dr, aL, aR, n, st) * b2;
          b3 = hfAdj(row, int(hfRole[int(skinIndex.w)] + 0.5), db, dl, dr, aL, aR, n, st) * b3;
        }
        return skinWeight.x * b0 + skinWeight.y * b1 + skinWeight.z * b2 + skinWeight.w * b3;
      }
    `;
    // the skin matrix, blended between the two baked frames either side of now; worked out once at the top of main()
    const GLSL_SKIN = `
      mat4 hfM;
      mat4 hfMatOf(vec4 an, float rt) {
        float hfF = (hfTime * rt + an.w) * an.z;
        float hfI = floor(hfF);
        float hfK = hfF - hfI;
        int hfA = int(an.x + mod(hfI, an.y));
        int hfB = int(an.x + mod(hfI + 1.0, an.y));
        return hfSkin(hfA) * (1.0 - hfK) + hfSkin(hfB) * hfK;
      }
      mat4 hfMat() {
        mat4 m = hfMatOf(hfAnim, hfRate);
        // a change of clip eased over hfFade.z seconds (the same for every vertex of a person: no divergence)
        float k = hfFade.z > 0.0 ? clamp((hfTime - hfFade.y) / hfFade.z, 0.0, 1.0) : 1.0;
        if (k < 1.0) { k = k * k * (3.0 - 2.0 * k); m = hfMatOf(hfAnimB, hfFade.x) * (1.0 - k) + m * k; }
        return m;
      }
    `;

    function patch(mat, U) {
      const prev = mat.onBeforeCompile;
      mat.onBeforeCompile = function (sh, r) {
        if (prev) prev.call(this, sh, r);
        sh.uniforms.hfBones = U.hfBones;
        sh.uniforms.hfTime = U.hfTime;
        sh.uniforms.hfRole = U.hfRole;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\n#define HF_NB ' + U.nb + '\n#define HF_X ' + U.X + '\n' + GLSL_PARS + GLSL_SKIN)
          .replace(/void\s+main\s*\(\s*\)\s*\{/, 'void main() {\n  hfM = hfMat();')
          .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mat3(hfM) * objectNormal);')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = (hfM * vec4(transformed, 1.0)).xyz;');
      };
      const key = mat.customProgramCacheKey;
      mat.customProgramCacheKey = function () { return 'hf3_' + U.nb + (key ? key.call(this) : ''); };
      return mat;
    }

    async function crowd(id, o) {
      o = o || {};
      const t = await type(id);
      const names = o.clips || Object.keys(info);
      const fps = o.fps || 15;
      t.bakes = t.bakes || {};
      const bk = names.join(',') + '@' + fps;
      const B = t.bakes[bk] || (t.bakes[bk] = bake(t, names, fps));
      const max = o.max || 256;
      const geo = t.lods[o.lod || 'md'].clone();
      const anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      const animB = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      // (1.10) the playback rate rides in hfFade's w, as WebGL allows a mesh only 16 attributes (games add their own)
      const fadeA = new THREE.InstancedBufferAttribute(new Float32Array(max * 4).map((v, k) => (k % 4 === 3 ? 1 : 0)), 4);
      const rate = { getX: (i) => fadeA.getW(i), setX: (i, v) => fadeA.setW(i, v) };
      geo.setAttribute('hfAnim', anim);
      geo.setAttribute('hfAnimB', animB);
      geo.setAttribute('hfFade', fadeA);
      const pose = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      geo.setAttribute('hfPose', pose);
      const U = { hfBones: { value: B.tex }, hfTime: { value: 0 }, hfRole: { value: B.role }, nb: B.nb, X: B.X };
      const mat = patch(o.material || material(t), U);
      const mesh = new THREE.InstancedMesh(geo, mat, max);
      mesh.name = 'forge_crowd_' + id;
      mesh.frustumCulled = false;
      mesh.castShadow = !!o.castShadow;
      mesh.receiveShadow = !!o.receiveShadow;
      if (mesh.castShadow) mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t.tex, alphaTest: 0.5 }), U);
      mesh.count = 0;
      // every instance starts white, so tint() works whenever it is first called
      if (o.tint !== false) { mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); }
      const slots = [];
      const free = [];
      const scales = new Float32Array(max).fill(1);
      const _c = new THREE.Color();
      const heads = new Float32Array(max);   // each person's heading, for the ground's slope in their own frame
      const at3 = new Float32Array(max * 3); // and where they stand, for look() (NaN x: placed by a matrix or tilted)
      const looks = new Map();               // person -> { at, max, y, p } while they look at something or ease back
      const eye = (t.height || 1.75) * 0.93; // eye height at scale 1 (m)
      const _li = new THREE.Matrix4(), _lv = new THREE.Vector3();
      // the ground's rise per metre along person i's own x and z, from the crowd's ground(x, z) (or p.slope, world x, z)
      const slopeOf = (i, p) => {
        // a lean of a few degrees keeps it; lying or falling (over 20 degrees) does not
        if (p.ground === false || Math.abs(p.tilt || 0) > 0.35 || Math.abs(p.roll || 0) > 0.35 || p.matrix) return [0, 0];
        let gx, gz;
        if (p.slope) [gx, gz] = p.slope;
        else if (c.ground) {
          const x = p.x || 0, z = p.z || 0, d = 0.3 * (p.scale || 1);
          const h = (a, b) => { const y = c.ground(a, b); return typeof y === 'number' && isFinite(y) ? y : null; };
          const e = h(x + d, z), w = h(x - d, z), n = h(x, z + d), so = h(x, z - d);
          if (e === null || w === null || n === null || so === null) return [0, 0];
          gx = (e - w) / (2 * d); gz = (n - so) / (2 * d);
        } else return [0, 0];
        const ch = Math.cos(p.heading || 0), sh = Math.sin(p.heading || 0);
        const lim = (v) => Math.max(-0.6, Math.min(0.6, v));
        // under 1 in 100 counts as flat (the shader's extra work skipped)
        const lx = lim(gx * ch - gz * sh), lz = lim(gx * sh + gz * ch);
        return Math.abs(lx) + Math.abs(lz) < 0.01 ? [0, 0] : [lx, lz];
      };
      // playback rate: speed as given (0 stands still), or pace (m/s) over the clip's ground speed for this person's size
      // (1.11) o.variety (0.07): a clip that goes nowhere (idle, talk, clap, sit...) and is given no speed, pace or
      // offset plays a little faster or slower per person (1 +- variety), so a crowd doesn't move in step
      const vary = o.variety === undefined ? 0.07 : o.variety;
      const rateOf = (i, name, p) => {
        if (p.pace !== undefined && info[name] && info[name].speed) return p.pace / (info[name].speed * (t.hip / refHip) * scales[i]);
        if (p.speed !== undefined) return p.speed;
        if (vary && p.offset === undefined && !p.restart && !(info[name] && info[name].speed)) {
          const h = Math.sin((i + 1) * 12.9898 + (id.length || 0) * 78.233) * 43758.5453;
          return 1 + vary * (2 * (h - Math.floor(h)) - 1);
        }
        return 1;
      };
      const c = {
        id, object: mesh, type: t, max, clips: B.at,
        get count() { return mesh.count; },
        /* add a person; returns a handle (a number) or -1 when full */
        add(p) {
          let i = free.length ? free.pop() : mesh.count < max ? mesh.count++ : -1;
          if (i < 0) return -1;
          slots[i] = true;
          c.place(i, p || {});
          c.anim(i, (p && p.clip) || names[0], Object.assign({}, p, { fade: 0 }));
          return i;
        },
        remove(i) {
          slots[i] = false;
          looks.delete(i); pose.setXYZW(i, 0, 0, 0, 0); pose.needsUpdate = true;
          _m.makeScale(0, 0, 0);
          mesh.setMatrixAt(i, _m);
          mesh.instanceMatrix.needsUpdate = true;
          free.push(i);
          // trailing free slots leave the draw altogether
          while (mesh.count > 0 && !slots[mesh.count - 1]) { const k = free.indexOf(mesh.count - 1); if (k >= 0) free.splice(k, 1); mesh.count--; }
        },
        /* everyone out at once (for games that repack who is in view every frame: clear(), then add() each) */
        clear() { slots.length = 0; free.length = 0; mesh.count = 0; looks.clear(); pose.array.fill(0); pose.needsUpdate = true; },
        /* (1.10) the ground's height (y) at x, z, in place()'s own coordinates (or null): set, people standing on a slope
           get their feet on it (the downhill leg reaching, the uphill one bending, the planted sole tilted), as heroes'
           ground does but in the shader; sitting, lying and driving clips keep off it by themselves. place() samples it
           four times per call; a game that knows its slope passes p.slope = [rise per metre along x, along z] instead,
           and p.ground = false keeps one person off it */
        ground: o.ground || null,
        /* (1.10) person i turns head, neck and chest toward at (a world Vector3, an Object3D, or null to ease back):
           p.max radians round (70 degrees), let go beyond 120 degrees behind them; p.ease per second (4) */
        look(i, at, p) {
          p = p || {};
          const L = looks.get(i) || { y: pose.getX(i), p: pose.getY(i) };
          L.at = at || null; L.max = p.max || 1.22; L.ease = p.ease || 4;
          if (!at && !looks.has(i) && !pose.getX(i) && !pose.getY(i)) return;
          looks.set(i, L);
        },
        /* (1.10) person i's head, neck and chest turned now by yaw (radians, + to their left) and pitch (+ down), no
           easing: for games that ease it themselves or fill the crowd afresh every frame (look() keeps to the slot) */
        turn(i, yaw, pitch) {
          looks.delete(i);
          if (pose.getX(i) !== yaw || pose.getY(i) !== (pitch || 0)) { pose.setX(i, yaw); pose.setY(i, pitch || 0); pose.needsUpdate = true; }
        },
        /* p: x, y, z, heading (about +y), scale; tilt (radians about the person's own left-right axis: -PI/2 lays them
           on their back), roll (about their facing); or matrix (a Matrix4, used as is) */
        place(i, p) {
          if (p.matrix) { at3[i * 3] = NaN; mesh.setMatrixAt(i, p.matrix); scales[i] = p.scale || new THREE.Vector3().setFromMatrixScale(p.matrix).y; mesh.instanceMatrix.needsUpdate = true; return; }
          const sc = p.scale || 1;
          scales[i] = sc;
          _q.setFromAxisAngle(_up, p.heading || 0);
          if (p.tilt || p.roll) _q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(p.tilt || 0, 0, p.roll || 0, 'XYZ')));
          _p.set(p.x || 0, p.y || 0, p.z || 0);
          _s.set(sc, sc, sc);
          _m.compose(_p, _q, _s);
          mesh.setMatrixAt(i, _m);
          mesh.instanceMatrix.needsUpdate = true;
          heads[i] = p.heading || 0;
          at3[i * 3] = p.tilt || p.roll ? NaN : _p.x; at3[i * 3 + 1] = _p.y; at3[i * 3 + 2] = _p.z;
          const [gx, gz] = slopeOf(i, p);
          if (gx !== pose.getZ(i) || gz !== pose.getW(i)) { pose.setZ(i, gx); pose.setW(i, gz); pose.needsUpdate = true; }
        },
        /* a colour multiplied over person i (a THREE.Color, hex number or css string; white clears it) */
        tint(i, col) {
          if (!mesh.instanceColor) return;
          _c.set(col);
          mesh.setColorAt(i, _c);
          mesh.instanceColor.needsUpdate = true;
        },
        /* clip by name; p.phase 0..1 or p.offset seconds, p.speed playback rate (or p.pace in m/s for walk / run);
           (1.9) from another clip it fades over p.fade seconds (0.25; 0 cuts) */
        anim(i, name, p) {
          p = p || {};
          const A = B.at[name];
          if (!A) throw new Error('Human Forge: crowd ' + id + ' has no clip ' + name + ' (baked: ' + names.join(', ') + ')');
          const fd = p.fade === undefined ? 0.25 : p.fade;
          if (fd > 0 && anim.getY(i) > 0 && anim.getX(i) !== A.start) {
            animB.setXYZW(i, anim.getX(i), anim.getY(i), anim.getZ(i), anim.getW(i));
            fadeA.setXYZW(i, rate.getX(i), U.hfTime.value, fd, rate.getX(i));
          } else fadeA.setXYZW(i, 0, 0, 0, rate.getX(i));
          animB.needsUpdate = fadeA.needsUpdate = true;
          const sp = rateOf(i, name, p);
          // restart: the clip's first frame now; otherwise a phase (0..1) or an offset (s), random by default
          const off = p.restart ? -U.hfTime.value * sp : p.offset !== undefined ? p.offset : (p.phase !== undefined ? p.phase : Math.random()) * A.duration;
          anim.setXYZW(i, A.start, A.frames, A.fps, off);
          rate.setX(i, sp);
          anim.needsUpdate = fadeA.needsUpdate = true;
        },
        /* a new playback rate (or pace, m/s) for person i, keeping their place in the clip */
        rate(i, p) {
          const n = c.clipOf(i);
          const sp = rateOf(i, n, p);
          const old = rate.getX(i);
          if (Math.abs(old - sp) < 1e-3) return;
          anim.setW(i, anim.getW(i) + U.hfTime.value * (old - sp));
          rate.setX(i, sp);
          anim.needsUpdate = fadeA.needsUpdate = true;
        },
        /* the clip person i is playing */
        clipOf(i) { const s0 = anim.getX(i); for (const n in B.at) if (B.at[n].start === s0) return n; return null; },
        /* the prop's world matrix for person i (a shovel or bag the game draws), into out (a Matrix4) */
        propAt(i, out) {
          const row = Math.floor(anim.getX(i) + ((U.hfTime.value * rate.getX(i) + anim.getW(i)) * anim.getZ(i)) % anim.getY(i));
          out.fromArray(B.propM, row * 16);
          // on a slope the body is lowered by the lower foot's ground, the prop with it
          const gx = pose.getZ(i), gz = pose.getW(i), a = B.ank, k = row * 5;
          if (gx || gz) {
            const cl = (v) => Math.max(-0.25, Math.min(0.25, v)) * a[k + 4];
            out.elements[13] += Math.min(cl(gx * a[k] + gz * a[k + 1]), cl(gx * a[k + 2] + gz * a[k + 3]));
          }
          mesh.getMatrixAt(i, _m);
          return out.premultiply(_m).premultiply(mesh.matrixWorld);
        },
        time: 0,
        update(dt) {
          U.hfTime.value += dt;
          if (!looks.size) return;
          mesh.updateMatrixWorld();
          _li.copy(mesh.matrixWorld).invert();
          const tg = new Map(); // each target once a frame, in the crowd's own space
          looks.forEach((L, i) => {
            let y = 0, pt = 0;
            if (L.at) {
              let q = tg.get(L.at);
              if (!q) { q = (L.at.isObject3D ? L.at.getWorldPosition(new THREE.Vector3()) : L.at.clone()).applyMatrix4(_li); tg.set(L.at, q); }
              const k = i * 3;
              if (isNaN(at3[k])) { mesh.getMatrixAt(i, _m); _lv.copy(q).applyMatrix4(_m.invert()); }
              else {
                // into the person's own frame: less their place, turned back by their heading, over their scale
                const dx = q.x - at3[k], dz = q.z - at3[k + 2], ch = Math.cos(heads[i]), sh = Math.sin(heads[i]), sc = scales[i] || 1;
                _lv.set((dx * ch - dz * sh) / sc, (q.y - at3[k + 1]) / sc, (dx * sh + dz * ch) / sc);
              }
              const yaw = Math.atan2(_lv.x, _lv.z);
              if (Math.abs(yaw) < 2.1) {
                y = Math.max(-L.max, Math.min(L.max, yaw));
                pt = Math.max(-0.6, Math.min(0.6, Math.atan2(eye - _lv.y, Math.max(0.3, Math.hypot(_lv.x, _lv.z)))));
              }
            }
            const e = Math.min(1, dt * L.ease);
            L.y += (y - L.y) * e; L.p += (pt - L.p) * e;
            if (!L.at && Math.abs(L.y) < 0.004 && Math.abs(L.p) < 0.004) { L.y = L.p = 0; looks.delete(i); }
            pose.setX(i, L.y); pose.setY(i, L.p);
          });
          pose.needsUpdate = true;
        },
        dispose() { crowds.delete(c); geo.dispose(); mat.dispose(); mesh.removeFromParent && mesh.removeFromParent(); }
      };
      crowds.add(c);
      return c;
    }

    // the LOD for every hero, by distance from the camera (metres)
    const lodAt = Object.assign({ ultra: 6, hi: 12, md: 35 }, opts.lodAt);
    const _w = new THREE.Vector3();
    function update(dt, camera) {
      heroes.forEach((h) => {
        h.update(dt);
        if (camera && h.auto) {
          h.object.getWorldPosition(_w);
          const d = _w.distanceTo(camera.position);
          h.lod(h.ultra && d < lodAt.ultra ? 'ultra' : d < lodAt.hi ? 'hi' : d < lodAt.md ? 'md' : 'lo');
        }
      });
      crowds.forEach((c) => c.update(dt));
    }

    if (opts.packs) await Promise.all((opts.packs === true ? Object.keys(lib.packs || {}) : opts.packs).map(pack));

    return {
      version: VERSION, library: lib, base, clips: info, people: lib.people,
      ids(tag) { return lib.people.filter((p) => !tag || (p.tags || []).indexOf(tag) >= 0).map((p) => p.id); },
      preload: (ids) => Promise.all(ids.map(type)),
      /* a person's texture, for a game that builds its own material (pass it as { material } to hero or crowd) */
      texture: async (id) => (await type(id)).tex,
      hero, crowd, update,
      /* clip packs (1.7): the names library.json offers, and pack(name) to load one (resolves to its clip names) */
      packs: Object.keys(lib.packs || {}), pack,
      /* where the drive clip's hands are: the steering wheel's middle, radius and tilt from a seated person's origin */
      wheel: lib.anims && lib.anims.wheel, bars: lib.anims && lib.anims.bars, seat: lib.anims && lib.anims.seat,
      driveSeat: (lib.anims && lib.anims.drive_seat) || 0.36
    };
  }

  const HF = { load, parseGLB, hair, strands, skin, cloth, fuzz, fabricOf, fabrics: FAB, version: VERSION };
  root.HumanForge = HF;
  if (typeof module !== 'undefined' && module.exports) module.exports = HF;
})(typeof window !== 'undefined' ? window : globalThis);
