// look-kit.js: the train game's Look panel for every game (Corley's game kit, Dec 2026). Classic script, no imports, three r128 to r186.
// The same file is copied into each game; the newest copy is in the Games project files (speed-kit/look-kit.js).
//
//   const LK = lookKit(THREE, renderer, { id: 'my-game', ... })   once, BEFORE any material is drawn or compiled
//   LK.frame(scene, camera)                in place of renderer.render(scene, camera), in a game without post-processing
//   LK.frame(scene, camera, () => {...})   the same, when the game draws more than one thing into the picture
//   LK.compose(scene, camera, () => composer.render(), depthTex)   in a game with its own post-processing
// Options (all but id may be left out):
//   metre      world units in a metre (1)            clouds   size of the cloud shadows in metres (430), 0 for none
//   k          strengths, 1 each: { noise, bump, sss, clouds, rays, blur, grade, eye, ao }
//   sun        () => the DirectionalLight that is the sun; found by itself when left out     sunK  () => 0..1, 0 at night
//   skyZ       how far off counts as sky for the sun rays (0.9 of the camera's far)          rays   false: no sun rays
//   hdri       true in a game whose scene.environment is made from its sky
//   still      metres round the eye that motion blur leaves alone, the car you follow (14)   aoR    reach of the corner shading, metres
//   blur, eye, ao, soft, grade: false to leave one out                                       logDepth: true for logarithmicDepthBuffer
//   does       more switches, or a hook on one of the kit's: { hdri: v => {}, parts: v => {}, planar: { off: 'why not here', set: v => {} } }
//   does.x     { get: () => on or off, set: v => {} }: a switch the game keeps itself (its own Graphics panel); the kit only shows and flips it
//   materials  false: leave the game's materials alone (a game with its own relief, noise and shine)      def  { blur: false } off until asked for
//   aoOwn      () => true while the game's own corner shading is running (then the kit does not add its own)
//   cloudsOwn  () => true while the game's own cloud shadows are running
//   words      other words for a switch: { parts: 'Dust and sparks' }      place  CSS for the button ('right:0;top:58%')
//   button     false for none (call LK.show() from the game's own menu)    key    'KeyK', or false
// Everything in the materials reads one shared array of numbers, so flipping a switch builds no shader.
(function () {
  if (window.lookKit) return;
  const LIST = [
    ['noise', 'Procedural noise', 'Patches and grain, so no wall or field is one flat color'],
    ['normal', 'Normal maps', 'Bumps and grain that catch the light'],
    ['rough', 'Roughness', 'What is shiny and what is dull. Off, everything shines the same'],
    ['ao', 'Ambient occlusion', 'Soft shading in corners and under things'],
    ['hdri', 'HDRI sky', 'The sky lights the land. Off, a plain light'],
    ['soft', 'Soft shadows', 'Edges blur with distance. Off, hard and jagged'],
    ['planar', 'Planar reflection', 'Water mirrors what stands round it'],
    ['sss', 'Subsurface scattering', 'Sunlight glowing through leaves'],
    ['parts', 'Particles', 'Smoke, dust and spray'],
    ['rays', 'Volumetric light', 'Sun rays past whatever stands against the sky'],
    ['blur', 'Motion blur', 'The land smears as it rushes by'],
    ['clouds', 'Drifting clouds', 'Cloud shadows slide over the land'],
    ['eye', 'Eyes adjusting', 'Bright for a moment out of the shade, then your eyes catch up'],
    ['mist', 'Mist', 'Mist lying in the low ground'],
    ['birds', 'Birds', 'Birds overhead'],
    ['grade', 'Color grade', 'The last touch of color and contrast, as in a film'],
  ];
  const POST = ['ao', 'rays', 'blur', 'eye', 'grade'];

  // ---------- the materials ----------
  function patchChunks(THREE, U, o, rev) {
    const C = THREE.ShaderChunk, PI1 = rev < 155 ? '1.0' : 'RECIPROCAL_PI', taps = o.phone ? 6 : 12, look = o.phone ? 4 : 5;
    const HEAD = `#include <common>
#define LK_ON
uniform highp float uLk[16]; varying highp vec4 vLkP;
float lkH(vec3 p){ p = fract(p * vec3(0.1031, 0.1137, 0.1379)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float lkN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(lkH(i), lkH(i + vec3(1,0,0)), f.x), mix(lkH(i + vec3(0,1,0)), lkH(i + vec3(1,1,0)), f.x), f.y), mix(mix(lkH(i + vec3(0,0,1)), lkH(i + vec3(1,0,1)), f.x), mix(lkH(i + vec3(0,1,1)), lkH(i + vec3(1,1,1)), f.x), f.y), f.z); }
float lkQ(vec2 p){ p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract(p.x * p.y * 17.0 + p.x); }
float lkM(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lkQ(i), lkQ(i + vec2(1,0)), f.x), mix(lkQ(i + vec2(0,1)), lkQ(i + vec2(1,1)), f.x), f.y); }
float lkRough = 0.0, lkHt = 0.0;`;
    const COLOR = dull => `#include <color_fragment>
{ vec3 q = vLkP.xyz; vec3 fw = fwidth(q); float w = max(fw.x, max(fw.y, fw.z)), am = uLk[0] * vLkP.w * step(0.99, opacity) * ${dull};
  #ifdef USE_MAP
  am *= 0.55;
  #endif
  if (am > 0.01) { float a = (lkN(q * 0.55) - 0.5) * (1.0 - smoothstep(0.3, 1.0, w * 0.55)), b = (lkN(q * 2.1 + 7.0) - 0.5) * (1.0 - smoothstep(0.3, 1.0, w * 2.1)), k9 = 1.0 - smoothstep(0.25, 0.9, w * 9.0), k38 = 1.0 - smoothstep(0.25, 0.9, w * 38.0), c = k9 > 0.0 ? (lkN(q * 9.0 + 3.0) - 0.5) * k9 : 0.0, f = k38 > 0.0 ? (lkN(q * 38.0) - 0.5) * k38 : 0.0;
    float v = a * 0.42 + b * 0.3 + c * 0.2 + f * 0.2; diffuseColor.rgb *= 1.0 + v * am * 0.62; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.93, 0.88, 0.8), am * 0.5 * smoothstep(0.1, 0.4, a + b * 0.5)); lkRough = v * am * 0.3; lkHt = (c * 0.006 + f * 0.0018) * am; } }`;
    const N0 = '#include <normal_fragment_begin>\nvec3 lkN0 = normal;';
    const N1 = `#include <normal_fragment_maps>
normal = normalize(mix(lkN0, normal, uLk[1]));
#if !defined(USE_NORMALMAP) && !defined(USE_BUMPMAP) && !defined(USE_NORMALMAP_TANGENTSPACE)
{ vec2 dh = vec2(dFdx(lkHt), dFdy(lkHt)) * uLk[11] * uLk[1] / uLk[8]; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), lkA = cross(sy, normal), lkB = cross(normal, sx); float dt = dot(sx, lkA); if (abs(dt) > 1e-12 && (dh.x != 0.0 || dh.y != 0.0)) normal = normalize(abs(dt) * normal - sign(dt) * (dh.x * lkA + dh.y * lkB)); }
#endif`;
    const VH = '#include <common>\nvarying highp vec4 vLkP;', VB = `#include <begin_vertex>
{ vec3 lkS = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  #ifdef USE_INSTANCING
  lkS *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  #endif
  vLkP = vec4(position * lkS * LK_M, 1.0);
  #ifdef USE_SKINNING
  vLkP.w = 0.0;
  #endif
}`.replace('LK_M', (1 / o.metre).toFixed(6));
    const no = [];
    for (const n of ['physical', 'standard', 'phong', 'lambert', 'toon']) {
      const S = THREE.ShaderLib[n]; if (!S) continue; if (!/#include <normal_fragment_maps>/.test(S.fragmentShader) || !/#include <begin_vertex>/.test(S.vertexShader)) { no.push(n); continue; }
      const std = n === 'physical' || n === 'standard'; S.uniforms.uLk = { value: U };
      S.vertexShader = S.vertexShader.replace('#include <common>', VH).replace('#include <begin_vertex>', VB);
      S.fragmentShader = S.fragmentShader.replace('#include <common>', HEAD).replace('#include <color_fragment>', COLOR(std ? '(smoothstep(0.12, 0.5, roughness) * (1.0 - 0.6 * metalness))' : '0.8')).replace('#include <normal_fragment_begin>', N0).replace('#include <normal_fragment_maps>', N1)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(mix(0.6, roughnessFactor, uLk[2]) + lkRough, 0.03, 1.0);')
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined( USE_ENVMAP ) && defined( STANDARD )
if (uLk[13] < 0.5) { iblIrradiance = vec3(dot(iblIrradiance, vec3(0.33))); radiance = iblIrradiance * ${rev < 150 ? '1.0' : '0.318'}; }
#endif`);
    }
    if (rev < 144) { // these versions light this kind at the corners only: it gets the patches and the soft shadows, no bumps
      const S = THREE.ShaderLib.lambert; S.uniforms.uLk = { value: U }; S.vertexShader = S.vertexShader.replace('#include <common>', VH).replace('#include <begin_vertex>', VB); S.fragmentShader = S.fragmentShader.replace('#include <common>', HEAD).replace('#include <color_fragment>', COLOR('0.8')); no.splice(no.indexOf('lambert'), 1);
      C.shadowmask_pars_fragment = C.shadowmask_pars_fragment.replace('directionalLight = directionalLightShadows[ i ];', '$&\n#ifdef LK_ON\nlkDir = 1.0;\n#endif\n');
    }
    // clouds going over dim the sun; the same line tells the shadow code that the sun, not a lamp, is asking
    C.lights_fragment_begin = `float lkSun = 1.0;
#ifdef LK_ON
if (uLk[5] > 0.0) { vec3 cw = (cameraPosition - vViewPosition * mat3(viewMatrix)) * uLk[8]; vec2 cp = cw.xz + vec2(uLk[6], uLk[7]); lkSun = 1.0 - uLk[5] * smoothstep(0.5, 0.63, lkM(cp / uLk[12]) * 0.72 + lkM(cp / (uLk[12] * 0.32) + 11.3) * 0.28); }
#endif
` + C.lights_fragment_begin.replace(/getDirectional(?:Direct)?Light(?:Info|Irradiance)\([^;]*directLight\s*\);/g, '$&\n#ifdef LK_ON\ndirectLight.color *= lkSun; lkDir = 1.0;\n#endif\n');
    C.lights_fragment_end += `
#if defined( LK_ON ) && defined( DOUBLE_SIDED ) && ( NUM_DIR_LIGHTS > 0 )
if (uLk[4] > 0.0) { float gr = smoothstep(0.05, 0.4, (diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) / (diffuseColor.g + 0.01)), th = pow(max(0.0, dot(normalize(vViewPosition), -directionalLights[0].direction)), 3.0); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.15, 1.2, 0.45) * directionalLights[0].color * (lkSun * gr * (0.08 + 0.75 * th) * uLk[4] * ${PI1}); }
#endif`;
    // shadows: sharp where a thing touches the ground, wider the further it stands off (r128 to r181)
    const P = C.shadowmap_pars_fragment, i = P.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), j = P.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )');
    let soft = false; if (o.soft !== false && rev < 182 && i > 0 && j > i && P.indexOf('texture2DCompare') > 0) { soft = true;
      C.shadowmap_pars_fragment = '\n#ifdef LK_ON\nfloat lkDir = 0.0;\n#endif\n' + P.slice(0, i) + `#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT )
      { vec2 tx = 1.0 / shadowMapSize; float an = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, wide = 1.7, slope = 0.0;
      #ifdef LK_ON
      if (uLk[3] < 0.5) wide = 0.0; else if (lkDir > 0.5) { float per = max(uLk[9], 1.0), tm = max(uLk[10], 0.001), zb = 0.0, nb = 0.0; slope = tm / per; for (int i = 0; i < ${look}; i++) { float f = sqrt((float(i) + 0.5) / float(${look})) * 9.0, t = an + float(i) * 2.3999632; float z = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + vec2(cos(t), sin(t)) * f * tx)); if (z < shadowCoord.z - f * slope) { zb += z; nb += 1.0; } }
        wide = nb > 0.0 ? clamp((shadowCoord.z - zb / nb) * per * 0.022 / tm, 1.3, 7.0) : 1.3; }
      #endif
      if (wide <= 0.0) shadow = texture2DCompare(shadowMap, shadowCoord.xy, shadowCoord.z); else { shadow = 0.0; for (int i = 0; i < ${taps}; i++) { float f = sqrt((float(i) + 0.5) / float(${taps})) * wide, t = an + float(i) * 2.3999632; shadow += texture2DCompare(shadowMap, shadowCoord.xy + vec2(cos(t), sin(t)) * f * tx, shadowCoord.z - max(0.0, f - 1.0) * slope * 0.8); } shadow /= float(${taps}); } }
    ` + P.slice(j);
    } else C.shadowmap_pars_fragment = '\n#ifdef LK_ON\nfloat lkDir = 0.0;\n#endif\n' + P;
    return { soft, no };
  }

  // ---------- the finish ----------
  const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const DEPTH = `uniform sampler2D d; uniform mat4 ip; uniform vec4 lg; varying vec2 v;
    float raw(vec2 u){ return texture2D(d, u).r; }
    vec3 at(vec2 u, float z){ if (lg.x > 0.5) { float w = exp2(z * lg.y) - 1.0; vec4 a = ip * vec4(u * 2.0 - 1.0, 0.0, 1.0); vec3 r = a.xyz / a.w; return r / -r.z * w; } vec4 p = ip * vec4(vec3(u, z) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
    float ign(){ return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }`;
  class Finish {
    constructor(THREE, r, o, rev) {
      this.T3 = THREE; this.r = r; this.o = o; this.rev = rev; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc.add(this.quad);
      const V2 = () => ({ value: new THREE.Vector2() }), M4 = () => ({ value: new THREE.Matrix4() }), V4 = () => ({ value: new THREE.Vector4() }), T = () => ({ value: null });
      const mk = (u, f, x) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'precision highp float;\n' + f, depthTest: false, depthWrite: false, toneMapped: false, fog: false, ...x });
      this.ao = mk({ d: T(), ip: M4(), lg: V4(), px: V2(), k: { value: 1 }, R0: V4() }, DEPTH + `uniform vec2 px; uniform float k; uniform vec4 R0;
        vec3 P(vec2 u){ return at(u, raw(u)); }
        void main(){ float z = raw(v); vec3 p = at(v, z); if (z >= 1.0 || -p.z > R0.z) { gl_FragColor = vec4(1.0, 9e3, 0.0, 1.0); return; }
          vec3 l = p - P(v - vec2(px.x, 0.0)), r = P(v + vec2(px.x, 0.0)) - p, b = p - P(v - vec2(0.0, px.y)), t = P(v + vec2(0.0, px.y)) - p, n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
          float R = clamp(-p.z * 0.035, R0.x, R0.y), s = min(k * R / -p.z, 0.25), o = 0.0, a = ign() * 6.283;
          for (int i = 0; i < 10; i++) { float f = (float(i) + 0.5) / 10.0; a += 2.4; vec3 q = P(v + vec2(cos(a) * px.x / px.y, sin(a)) * f * s) - p; float L = length(q) + 1e-5; o += max(0.0, dot(q / L, n) - 0.14) * smoothstep(R * 1.6, 0.0, L); }
          float g = clamp(1.0 - o * 0.19, 0.0, 1.0); if (!(g >= 0.0)) g = 1.0; gl_FragColor = vec4(mix(g, 1.0, smoothstep(R0.z * 0.5, R0.z, -p.z)), -p.z, 0.0, 1.0); }`);
      this.aob = mk({ t: T(), px: V2() }, `uniform sampler2D t; uniform vec2 px; varying vec2 v; void main(){ vec2 c = texture2D(t, v).rg; float s = c.r, w = 1.0; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(t, v + px * float(i)).rg; float k = exp(-abs(q.g - c.g) / (0.02 * c.g + 0.05)) * (1.0 - abs(float(i)) / 4.5); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`);
      this.rays = mk({ d: T(), ip: M4(), lg: V4(), t: T(), sun: V2(), asp: { value: 1 }, far: { value: 1e9 } }, DEPTH + `uniform sampler2D t; uniform vec2 sun; uniform float asp, far;
        void main(){ vec2 s = (sun - v) / 24.0, p = v + s * ign(); float o = 0.0, k = 1.0, w = 0.0; for (int i = 0; i < 24; i++) { vec2 e = abs(p - 0.5); float sky = 0.6; if (e.x < 0.5 && e.y < 0.5) { float z = raw(p); sky = z >= 1.0 || -at(p, z).z > far ? mix(0.9, smoothstep(0.25, 0.8, dot(texture2D(t, p).rgb, vec3(0.33))), texture2D(t, p).a) : 0.0; } float r = length((p - sun) * vec2(asp, 1.0)); o += sky * k * exp(-r * r * 9.0); w += k; k *= 0.965; p += s; } gl_FragColor = vec4(vec3(o / w), 1.0); }`);
      this.box = mk({ t: T(), px: V2() }, 'uniform sampler2D t; uniform vec2 px; varying vec2 v; void main(){ vec3 c = texture2D(t, v).rgb * 4.0; c += (texture2D(t, v + vec2(px.x, 0.0)).rgb + texture2D(t, v - vec2(px.x, 0.0)).rgb + texture2D(t, v + vec2(0.0, px.y)).rgb + texture2D(t, v - vec2(0.0, px.y)).rgb) * 2.0; c += texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 16.0, 1.0); }');
      // the eye, all on the graphics card: one dot holds how bright the view is and how bright the eye thinks it is
      this.eye = mk({ t: T(), was: T(), dt: { value: 0 }, first: { value: 1 } }, `uniform sampler2D t, was; uniform float dt, first; void main(){ float s = 0.0, w = 0.0; for (int j = 0; j < 6; j++) for (int i = 0; i < 10; i++) { vec2 u = (vec2(float(i), float(j)) + 0.5) / vec2(10.0, 6.0), q = u - 0.5; vec3 c = clamp(texture2D(t, u).rgb, 0.0, 1.0); float k = 1.0 - 1.6 * dot(q, q); s += log2(max(pow(dot(c, vec3(0.2126, 0.7152, 0.0722)), 2.2), 0.002)) * k; w += k; }
          float l = s / w; vec2 e = texture2D(was, vec2(0.5)).rg; if (first > 0.5 || !(abs(e.x) < 50.0)) e = vec2(l); e.y += (l - e.y) * (1.0 - exp(-dt / 0.12)); float g = e.y - e.x; e.x += g * (1.0 - exp(-dt / (g > 0.0 ? 0.7 : 1.7))); gl_FragColor = vec4(e, 0.0, 1.0); }`);
      this.fin = mk({ d: T(), ip: M4(), lg: V4(), t: T(), a: T(), ry: T(), ey: T(), use: V4(), rayC: { value: new THREE.Color() }, rep: M4(), blur: { value: 0 }, still: V2(), px: V2(), time: { value: 0 }, opaque: { value: 1 } }, DEPTH + `uniform sampler2D t, a, ry, ey; uniform vec4 use; uniform vec3 rayC; uniform mat4 rep; uniform float blur, time, opaque; uniform vec2 still, px;
        void main(){ vec4 c4 = texture2D(t, v); vec3 c = c4.rgb;
          if (blur > 0.0) { float z = raw(v); vec3 p = at(v, z); float k = blur * smoothstep(still.x, still.y, length(p)) * step(z, 0.999999); if (k > 0.0) { vec4 q = rep * vec4(p, 1.0); vec2 m = (v - (q.xy / q.w * 0.5 + 0.5)) * k; float l = length(m / px); if (l > 1.2 && q.w > 0.0) { m *= min(1.0, 0.03 / length(m)); float w = 1.0, j = ign() - 0.5; for (int i = -4; i <= 4; i++) { if (i == 0) continue; vec2 u = clamp(v + m * (float(i) + j) / 8.0, 0.001, 0.999); float e = smoothstep(still.x * 0.8, still.x, length(at(u, raw(u)))); c += texture2D(t, u).rgb * e; w += e; } c /= w; } } }
          if (use.x > 0.0) { float o = texture2D(a, v).r; c *= mix(1.0, o, use.x * (1.0 - 0.5 * smoothstep(0.7, 1.0, dot(c, vec3(0.33))))); }
          if (use.y > 0.0) { vec3 y = clamp(texture2D(ry, v).r * rayC, 0.0, 1.0); c = 1.0 - (1.0 - c) * (1.0 - y); c4.a = 1.0 - (1.0 - c4.a) * (1.0 - max(y.r, max(y.g, y.b))); }
          if (use.z > 0.0) { vec2 e = texture2D(ey, vec2(0.5)).rg; c *= clamp(exp2((e.y - e.x) * 0.2 * use.z), 0.85, 1.22); }
          if (use.w > 0.0) { float L = dot(c, vec3(0.2126, 0.7152, 0.0722)); vec3 g = mix(vec3(L), c, 1.07); g *= mix(vec3(0.975, 1.0, 1.03), vec3(1.02, 1.0, 0.975), smoothstep(0.15, 0.8, L)); g = clamp(g, 0.0, 1.0); g = mix(g, g * g * (3.0 - 2.0 * g), 0.2); vec2 q = v - 0.5; g *= 1.0 - dot(q, q) * 0.26; c = mix(c, g, use.w); }
          c += (fract(sin(dot(gl_FragCoord.xy + fract(time) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; gl_FragColor = vec4(max(c, 0.0), opaque > 0.5 ? 1.0 : c4.a); }`);
      this.pos = new THREE.Vector3(1e9, 0, 0); this.now = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.q = new THREE.Vector3(); this.first = 1; this.n = 0; this.last = 0;
      const e = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }; this.e = [new THREE.WebGLRenderTarget(1, 1, e), new THREE.WebGLRenderTarget(1, 1, e)];
    }
    target(w, h, x) { const T = this.T3; return new T.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false, ...x }); }
    /** the picture the game draws into: the same colors it would have put on the screen, with its depth kept */
    main(w, h) {
      if (this.pic && this.pic.width === w && this.pic.height === h) return this.pic; const T = this.T3, at = this.r.getContext().getContextAttributes(), n = at.antialias ? 4 : 0; if (this.pic) { this.pic.depthTexture.dispose(); this.pic.dispose(); }
      const o = { type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, stencilBuffer: !!at.stencil, samples: n }; /* eight bits, like the screen itself: in a float target the edge of a point sprite can be not-a-number, and those flashed as squares on a Direct3D PC */ const D = new T.DepthTexture(w, h, at.stencil ? T.UnsignedInt248Type : this.rev < 150 ? T.FloatType : T.UnsignedIntType); if (at.stencil) D.format = T.DepthStencilFormat;
      if (this.rev < 138) { this.pic = n && T.WebGLMultisampleRenderTarget ? new T.WebGLMultisampleRenderTarget(w, h, o) : new T.WebGLRenderTarget(w, h, o); if (this.pic.samples !== undefined) this.pic.samples = n; this.pic.depthTexture = D; } else this.pic = new T.WebGLRenderTarget(w, h, { ...o, depthTexture: D });
      if (this.rev < 152) this.pic.texture.encoding = this.r.outputEncoding; else { this.pic.texture.internalFormat = 'RGBA8'; this.pic.texture.colorSpace = this.r.outputColorSpace; this.pic.isXRRenderTarget = true; /* three.js then tone maps and encodes as it does for the screen */ } return this.pic;
    }
    /** the same without depth, for a game whose own post-processing hands over a finished picture */
    flat(w, h) { if (this.fl && this.fl.width === w && this.fl.height === h) return this.fl; if (this.fl) this.fl.dispose(); this.fl = this.target(w, h, { type: this.T3.UnsignedByteType }); if (this.rev < 152) this.fl.texture.encoding = this.r.outputEncoding; else { this.fl.texture.internalFormat = 'RGBA8'; this.fl.texture.colorSpace = this.r.outputColorSpace; this.fl.isXRRenderTarget = true; } return this.fl; }
    size(w, h) { if (this.w === w && this.h === h) return; this.w = w; this.h = h; for (const k of ['a1', 'a2', 'r1', 'r2']) if (this[k]) { this[k].dispose(); this[k] = null; } }
    draw(m, rt) { this.quad.material = m; this.r.setRenderTarget(rt); this.r.render(this.sc, this.cam); }
    run(tex, depth, cam, on, K, sun, sunK) {
      const o = this.o, k = o.k, F = this.fin.uniforms, W = this.w, H = this.h, m = o.metre, now = performance.now(), dt = Math.min(0.1, Math.max(0.001, (now - this.last) / 1000)); this.last = now; cam.updateMatrixWorld();
      const ip = cam.projectionMatrixInverse, persp = cam.isPerspectiveCamera, base = u => { u.d.value = depth; u.ip.value.copy(ip); u.lg.value.set(o.logDepth ? 1 : 0, Math.log2((cam.far || 1) + 1), 0, 0); };
      base(F); F.t.value = tex; F.px.value.set(1 / W, 1 / H); F.time.value = (now / 1000) % 100; F.use.value.set(0, 0, 0, on.grade ? k.grade : 0); F.blur.value = 0; F.opaque.value = this.r.getContext().getContextAttributes().alpha ? 0 : 1;
      if (on.ao && depth && persp) { if (!this.a1) { const s = Math.min(0.5, Math.sqrt(0.9e6 / (W * H))); this.a1 = this.target(W * s, H * s); this.a2 = this.target(W * s, H * s); } const u = this.ao.uniforms, a = this.a1; base(u); u.px.value.set(1 / a.width, 1 / a.height); u.k.value = cam.projectionMatrix.elements[5] * 0.5; u.R0.value.set(o.aoR * 0.45 * m, o.aoR * 2 * m, 240 * o.aoR * m, 0); this.draw(this.ao, a); const b = this.aob.uniforms; b.t.value = a.texture; b.px.value.set(1 / a.width, 0); this.draw(this.aob, this.a2); b.t.value = this.a2.texture; b.px.value.set(0, 1 / a.height); this.draw(this.aob, a); F.a.value = a.texture; F.use.value.x = k.ao; }
      if (on.rays && depth && persp && sun && sunK > 0.01) { const S = this.q.setFromMatrixPosition(sun.matrixWorld), t = new this.T3.Vector3().setFromMatrixPosition(sun.target.matrixWorld); S.sub(t).normalize(); const up = S.y; S.transformDirection(cam.matrixWorldInverse); const z = -S.z; if (z > 0.12 && up > 0) { if (!this.r1) { const s = Math.min(0.25, Math.sqrt(0.2e6 / (W * H))); this.r1 = this.target(W * s, H * s); this.r2 = this.target(W * s, H * s); } const u = this.rays.uniforms, p = cam.projectionMatrix.elements; base(u); u.t.value = tex; u.asp.value = W / H; u.far.value = o.skyZ || cam.far * 0.9; u.sun.value.set((S.x / z * p[0] - p[8]) * 0.5 + 0.5, (S.y / z * p[5] - p[9]) * 0.5 + 0.5); this.draw(this.rays, this.r1); const b = this.box.uniforms; b.t.value = this.r1.texture; b.px.value.set(1.6 / this.r1.width, 1.6 / this.r1.height); this.draw(this.box, this.r2); F.ry.value = this.r2.texture; F.use.value.y = 1; const c = sun.color, mx = Math.max(c.r, c.g, c.b, 0.001); F.rayC.value.setRGB(c.r / mx, c.g / mx, c.b / mx).multiplyScalar(0.36 * k.rays * sunK * Math.min(1, (z - 0.12) / 0.45) * (1.25 - 0.6 * Math.min(1, up))); } }
      if (on.blur && depth && persp) { const at = this.now.setFromMatrixPosition(cam.matrixWorld), d = at.distanceTo(this.pos); if (d > 1e-4 && d < 14 * m) { // only the eye's travel smears, never a turn of the head
          const v = this.q.copy(this.pos).sub(at).transformDirection(cam.matrixWorldInverse).multiplyScalar(d); F.rep.value.copy(cam.projectionMatrix).multiply(this.m.makeTranslation(-v.x, -v.y, -v.z)); F.blur.value = Math.min(1, 0.011 / dt) * k.blur; F.still.value.set(o.still * m, o.still * 1.7 * m); } this.pos.copy(at); }
      if (on.eye) { const a = this.e[this.n & 1], b = this.e[++this.n & 1], u = this.eye.uniforms; u.t.value = tex; u.was.value = a.texture; u.dt.value = dt; u.first.value = this.first; this.first = 0; this.draw(this.eye, b); F.ey.value = b.texture; F.use.value.z = k.eye; } else this.first = 1;
      this.draw(this.fin, null);
    }
  }

  // ---------- the panel ----------
  const CSS = `#lkBtn{position:fixed;z-index:60;padding:5px 10px;font:500 12px/1.2 system-ui,sans-serif;color:#e9e4d8;background:rgba(18,20,22,.72);border:1px solid rgba(233,228,216,.22);border-radius:3px 0 0 3px;margin:0;width:auto;height:auto;min-width:0;min-height:0;box-shadow:none;text-transform:none;letter-spacing:0;cursor:pointer}#lkBtn:hover{border-color:#c9a45c}
#lkPanel{position:fixed;z-index:2147483000;right:12px;top:50%;transform:translateY(-50%);width:min(620px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;padding:14px;font:13px/1.35 system-ui,sans-serif;color:#e9e4d8;background:rgb(20,22,24);border:1px solid rgba(233,228,216,.2);border-radius:4px;text-align:left;cursor:default;pointer-events:auto;user-select:none}
#lkPanel[hidden]{display:none}#lkPanel .lkH{display:flex;align-items:center;gap:8px;margin:0 0 10px}#lkPanel .lkT{flex:1;margin:0;font:600 16px/1.2 system-ui,sans-serif;color:#e9e4d8;letter-spacing:0;text-transform:none}
#lkPanel button{font:inherit;color:inherit;background:none;border:1px solid rgba(233,228,216,.2);border-radius:3px;padding:5px 9px;margin:0;cursor:pointer;text-align:left;box-shadow:none;text-transform:none;letter-spacing:0;min-width:0;width:auto;height:auto}#lkPanel button:hover{border-color:#c9a45c}#lkPanel button:focus-visible{outline:2px solid #c9a45c;outline-offset:1px}
#lkPanel .lkG{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px}#lkPanel [role=switch]{display:grid;grid-template-columns:30px 1fr;column-gap:9px;padding:8px 9px;align-items:center}#lkPanel [role=switch] i{grid-row:1/3;width:28px;height:14px;box-sizing:border-box;border:1px solid rgba(233,228,216,.45);border-radius:2px;position:relative}
#lkPanel [role=switch] i::after{content:"";position:absolute;left:1px;top:1px;width:10px;height:10px;background:rgba(233,228,216,.5);border-radius:1px}#lkPanel [aria-checked=true] i{border-color:#c9a45c}#lkPanel [aria-checked=true] i::after{left:15px;background:#c9a45c}#lkPanel b{font-weight:600}#lkPanel small{font-size:11.5px;color:#b3ada0}#lkPanel [disabled]{opacity:.5;cursor:default}
#lkNote{position:fixed;left:6px;bottom:18px;z-index:99998;font:11px/1.2 system-ui,sans-serif;color:#fff;opacity:.65;text-shadow:0 1px 2px #000;pointer-events:none}`;

  window.lookKit = function (THREE, renderer, o) {
    const rev = parseInt(THREE.REVISION, 10), qs = new URLSearchParams(location.search), touch = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
    o = { metre: 1, clouds: 430, still: 14, aoR: 1, key: 'KeyK', place: 'right:0;top:' + (touch ? 50 : 58) + '%', does: {}, words: {}, phone: touch, ...o }; o.k = { noise: 1, bump: 1, sss: 1, clouds: 0.6, rays: 1, blur: 1, grade: 1, eye: 1, ao: 1, ...o.k };
    const U = new Float32Array(16), off = qs.get('look') === '0', has = o.materials === false ? { soft: false } : patchChunks(THREE, U, o, rev), store = 'look-' + o.id; let kept = {}; try { kept = JSON.parse(localStorage.getItem(store)) || {}; } catch (e) { /* all on */ }
    const post = !o.phone, why = {}, own = k => o.does[k] !== undefined, list = LIST.filter(([k]) => {
      if (k === 'clouds') return !!o.clouds || own(k); if (k === 'soft') return has.soft || own(k); if (POST.includes(k)) return o[k] !== false || own(k); if (k === 'hdri') return !!o.hdri || own(k); return ['noise', 'normal', 'rough', 'sss'].includes(k) ? (o.materials === false ? own(k) : o[k] !== false) : own(k); });
    for (const [k] of list) { const d = o.does[k]; if (d && d.off) why[k] = d.off; else if (!post && POST.includes(k) && o[k] !== false) why[k] = 'Too heavy for a phone. It works on your PC'; }
    const late = [], on = {}; for (const [k] of list) { const d = o.does[k]; on[k] = why[k] ? false : d && d.get ? !!d.get() : off ? false : kept[k] === undefined ? !(o.def && o.def[k] === false) : kept[k] !== false; }
    const LK = { on, U, version: 1, shedded: [], has };
    const put = (k, first) => { const v = on[k] ? 1 : 0, b = panel && panel.querySelector(`[data-k="${k}"]`); if (b) b.setAttribute('aria-checked', String(!!v)); const i = { normal: 1, rough: 2, soft: 3, hdri: 13 }[k]; if (i) U[i] = v; if (k === 'noise') U[0] = v * o.k.noise; if (k === 'sss') U[4] = v * o.k.sss; const d = o.does[k], f = typeof d === 'function' ? d : d && d.set; if (f && first && !v) { if (!(d && d.get)) late.push(() => f(on[k] ? 1 : 0)); } else if (f && !first) try { f(v); } catch (e) { console.warn('look', k, e && e.message); } };
    U[0] = o.k.noise; U[1] = U[2] = U[3] = U[13] = 1; U[4] = o.k.sss; U[8] = 1 / o.metre; U[9] = 500; U[10] = 0.06; U[11] = o.k.bump; U[12] = o.clouds || 430;
    let panel = null, btn = null; const keep = () => { try { localStorage.setItem(store, JSON.stringify(on)); } catch (e) { /* private window */ } };
    LK.set = (k, v, many) => { if (why[k] || !(k in on) || on[k] === !!v) return; on[k] = !!v; LK.shedded = LK.shedded.filter(x => x !== k); put(k); note(); if (!many) keep(); };
    function build() {
      const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); panel = document.createElement('div'); panel.id = 'lkPanel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Look');
      panel.innerHTML = `<div class="lkH"><div class="lkT">Look</div><button data-all="1">All on</button><button data-all="0">All off</button><button data-x>Close</button></div><div class="lkG">${list.map(([k, n, d]) => `<button role="switch" data-k="${k}"${why[k] ? ' disabled' : ''}><i></i><b>${n}</b><small>${why[k] || o.words[k] || d}</small></button>`).join('')}</div>`;
      for (const e of ['pointerdown', 'mousedown', 'mouseup', 'pointerup', 'touchstart', 'touchmove', 'wheel', 'click']) panel.addEventListener(e, x => x.stopPropagation(), { passive: true });
      for (const b of panel.querySelectorAll('[data-k]')) b.onclick = () => { LK.set(b.dataset.k, !on[b.dataset.k]); b.blur(); }; for (const b of panel.querySelectorAll('[data-all]')) b.onclick = () => { for (const [k] of list) LK.set(k, b.dataset.all === '1', 1); keep(); b.blur(); }; panel.querySelector('[data-x]').onclick = () => LK.show(false); document.body.appendChild(panel);
      if (o.button !== false) { btn = document.createElement('button'); btn.id = 'lkBtn'; btn.type = 'button'; btn.textContent = 'Look'; btn.title = 'What makes the picture: switches' + (o.key ? ' (' + o.key.replace('Key', '') + ')' : ''); btn.style.cssText = o.place; for (const e of ['pointerdown', 'mousedown', 'touchstart']) btn.addEventListener(e, x => x.stopPropagation(), { passive: true }); btn.onclick = x => { x.stopPropagation(); LK.show(); btn.blur(); }; (o.parent || document.body).appendChild(btn); }
      for (const [k] of list) put(k, 1);
    }
    const sync = () => { for (const [k] of list) { const d = o.does[k]; if (d && d.get && !why[k]) { on[k] = !!d.get(); const b = panel.querySelector(`[data-k="${k}"]`); if (b) b.setAttribute('aria-checked', String(on[k])); } } };
    LK.show = v => { if (!panel) return; sync(); panel.hidden = v === undefined ? !panel.hidden : !v; if (!panel.hidden && document.pointerLockElement) document.exitPointerLock(); if (o.shown) o.shown(!panel.hidden); };
    if (o.key) addEventListener('keydown', e => { if (e.code !== o.key || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return; LK.show(); });
    if (document.body) build(); else addEventListener('DOMContentLoaded', build);

    // ---------- each frame ----------
    let sun = null, tick0 = 0, fin = null, scan = 0; const findSun = scene => { if (o.sun) return o.sun(); if (sun && sun.parent && sun.visible && scan++ % 300) return sun; sun = null; scene.traverse(l => { if (l.isDirectionalLight && l.visible && (!sun || (l.castShadow && !sun.castShadow) || (l.castShadow === sun.castShadow && l.intensity > sun.intensity))) sun = l; }); return sun; };
    /** once a frame before the scene is drawn: the clouds drift, the shadows learn their size. frame() and compose() call it */
    LK.tick = scene => {
      while (late.length) { const f = late.pop(); try { f(); } catch (e) { console.warn('look', e && e.message); } } const now = performance.now(), dt = Math.min(0.1, (now - tick0) / 1000); tick0 = now; const s = findSun(scene), sk = o.sunK ? o.sunK() : 1; U[6] = (U[6] - 8.5 * dt * U[12] / 430) % 1e5; U[7] = (U[7] - 4.8 * dt * U[12] / 430) % 1e5; U[5] = on.clouds && o.clouds && !(o.cloudsOwn && o.cloudsOwn()) ? o.k.clouds * sk : 0; if (s && s.castShadow && s.shadow && s.shadow.camera.isOrthographicCamera) { const c = s.shadow.camera; U[9] = c.far - c.near; U[10] = (c.right - c.left) / (c.zoom || 1) / s.shadow.mapSize.x; } if (on.noise !== undefined) U[0] = on.noise && !(renderer.xr && renderer.xr.isPresenting) ? o.k.noise : 0; /* a headset has no pixels to spare for it */ LK.sun = s; LK.sunK = sk; watch(now);
    };
    const mine = () => !!(o.aoOwn && o.aoOwn()); // the game is shading corners itself just now
    const run = k => on[k] && o[k] !== false; // rays:false with a does.rays: the game draws its own
    const active = () => post && !off && !(renderer.xr && renderer.xr.isPresenting) && (run('rays') || run('blur') || run('eye') || run('grade') || (run('ao') && !mine()));
    const flags = () => ({ ao: run('ao') && !mine(), rays: run('rays'), blur: run('blur'), eye: run('eye'), grade: run('grade') });
    if (rev >= 152 && rev < 163) { const get = THREE.Color.prototype.getRGB; THREE.Color.prototype.getRGB = function (t, cs) { return arguments.length > 1 && LK.target && renderer.getRenderTarget() === LK.target ? get.call(this, t, renderer.outputColorSpace) : get.apply(this, arguments); }; } // these versions gave the haze and a plain sky the wrong colors in a target that stands in for the screen
    const v2 = new THREE.Vector2(), finish = (tex, depth, camera) => { const i = renderer.info.render, a = i.calls, b = i.triangles, x = renderer.xr && renderer.xr.enabled, ac = renderer.autoClear, sm = renderer.shadowMap.autoUpdate; if (renderer.xr) renderer.xr.enabled = false; renderer.autoClear = true; renderer.shadowMap.autoUpdate = false; try { fin.run(tex, depth, camera, flags(), 0, LK.sun, LK.sunK); } finally { if (renderer.xr) renderer.xr.enabled = x; renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sm; i.calls = a; i.triangles = b; } };
    LK.frame = (scene, camera, draw) => {
      LK.tick(scene); const go = draw || (() => renderer.render(scene, camera)); if (!active()) return go(); fin = fin || new Finish(THREE, renderer, o, rev); renderer.getDrawingBufferSize(v2); fin.size(v2.x, v2.y); const pic = fin.main(v2.x, v2.y); LK.target = pic; renderer.setRenderTarget(pic); if (renderer.autoClear === false) renderer.clear(); try { go(); } finally { renderer.setRenderTarget(null); } finish(pic.texture, pic.depthTexture, camera);
    };
    /** draw: the game's own composer.render(); what it puts on the screen is caught on the way. depth: a depth texture of this view
     *  (or a function giving one, asked after drawing), or three's EffectComposer itself, null for none */
    const comp = c => { // three's EffectComposer: give both its pictures a depth texture; the one the scene is drawn into this frame is readBuffer
      for (const t of [c.renderTarget1, c.renderTarget2]) if (!t.depthTexture) { t.dispose(); t.depthTexture = new THREE.DepthTexture(t.width, t.height); t.depthTexture.type = THREE.UnsignedIntType; }
      return c.readBuffer.depthTexture; };
    LK.compose = (scene, camera, draw, depth) => {
      const isC = depth && depth.renderTarget1; if (isC && active()) { depth = comp(depth); }
      LK.tick(scene); if (!active()) return draw(); fin = fin || new Finish(THREE, renderer, o, rev); renderer.getDrawingBufferSize(v2); fin.size(v2.x, v2.y); const pic = fin.flat(v2.x, v2.y), set = renderer.setRenderTarget, own1 = Object.prototype.hasOwnProperty.call(renderer, 'setRenderTarget');
      renderer.setRenderTarget = function (t, a, b) { return set.call(renderer, t || pic, a, b); }; try { draw(); } finally { if (own1) renderer.setRenderTarget = set; else { delete renderer.setRenderTarget; if (renderer.setRenderTarget !== set) renderer.setRenderTarget = set; } renderer.setRenderTarget(null); } finish(pic.texture, typeof depth === 'function' ? depth() : depth, camera);
    };
    /** behind the loading screen, after everything else is warm: the finishing shaders */
    LK.warm = (scene, camera) => { try { const s = { ...on }; LK.frame(scene, camera, () => {}); Object.assign(on, s); } catch (e) { console.warn('look warm', e && e.message); } };
    LK.reset = () => { if (fin) { fin.first = 1; fin.pos.x = 1e9; } };
    // ---------- never unplayable: when the resolution is already as low as it goes, the extras go one at a time ----------
    let noteEl = null, low = 0, seen = 0; const NAMES = Object.fromEntries(LIST.map(([k, n]) => [k, n.toLowerCase()]));
    function note() { if (!LK.shedded.length && !noteEl) return; if (!noteEl) { noteEl = document.createElement('div'); noteEl.id = 'lkNote'; document.body.appendChild(noteEl); } noteEl.textContent = LK.shedded.length ? 'auto: ' + LK.shedded.map(k => NAMES[k]).join(', ') + ' off' : ''; }
    LK.shed = only => { const k = (only || ['ao', 'rays', 'blur', 'eye']).find(k => run(k) && !(k === 'ao' && mine())); if (!k) return null; on[k] = false; LK.shedded.push(k); put(k); note(); return NAMES[k]; };
    LK.unshed = () => { const k = LK.shedded.pop(); if (!k) return null; on[k] = true; put(k); note(); return NAMES[k]; };
    function watch(now) { const A = renderer.__autoRes; if (!A || now - seen < 1000) return; seen = now; if (A.scale <= (o.floor || 0.705)) { if (++low >= 6) { low = 0; LK.shed(); } } else low = 0; }
    window.__look = LK; return LK;
  };
})();
