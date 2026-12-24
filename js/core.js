// Corley's Island: shared helpers, renderer, scene, sky, camera, lights and the flat-shaded material maker M().
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const $=s=>document.querySelector(s);
// distances (Dec 24): a frame in town asks Math.hypot some 28,000 times, and the browser's own makes a call out and three
// small things to throw away each time. For two or three sides this is the square root itself, folded into the code that asks
{const h0=Math.hypot;Math.hypot=function(a,b,c){const n=arguments.length;return n===2?Math.sqrt(a*a+b*b):n===3?Math.sqrt(a*a+b*b+c*c):h0.apply(Math,arguments)}}
// the sound mixer (sound.js fills these in): declared here, first, so a check like snd&&snd.ready in a script that runs
// before sound.js has arrived reads null instead of failing with "snd is not defined" on the loading screen
let actx=null,snd=null;
// the start screen's loading cover (LOADP, start.js) counts every file a loading manager fetches, started and finished
function loadCount(m){const c=[0,0],s=m.itemStart,e=m.itemEnd;LOADP.mgr.push(c);m.itemStart=function(u){c[1]++;return s.call(this,u)};m.itemEnd=function(u){c[0]++;return e.call(this,u)}}
loadCount(THREE.DefaultLoadingManager);
// a shadow's depth material keeps its picture only where it cuts out (alphaTest, alphaHash): without either, the depth
// shader's output never reads it (three.js depth.glsl: the colour written is the depth and the opacity), but a picture
// set made it another shader, built for the sun's shadow pass of every kind of object (24 of the 62 shadow shaders of a
// load on High; each one built from scratch when the browser's shader store is empty, as after a crash or update)
Object.defineProperty(THREE.MeshDepthMaterial.prototype,'map',{configurable:true,get(){return this.alphaTest>0||this.alphaHash?this._shMap||null:null},set(v){this._shMap=v}});
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- renderer / scene ----------
const canvas=$('#view');
// (v625: timed, with a first answer from the card: on a reload the owner's PC stalls 3 to 10 s in this file while the
// old page is cleared, and this says whether making the graphics context is where it waits)
const rendererT0=performance.now();
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
try{const t1=performance.now();renderer.getContext().getParameter(renderer.getContext().VERSION);pfMark('Graphics context made',rendererT0,`created in ${Math.round(t1-rendererT0)} ms, first answer from the card ${Math.round(performance.now()-t1)} ms later · this file began at ${Math.round(rendererT0)} ms`)}catch(e){}
// (Dec 16) solid things are drawn grouped by shader, then by material: three.js sorts them by material alone, and on
// Main Street at night about 250 of the ~600 draws in the view switched shader, each switch sending the camera and every
// lamp's numbers again (about a third fewer switches; the picture is the same, as depth decides what shows). A
// material's shader is read once a drawing (renderer.info.render.frame)
{const pg=m=>{const f=renderer.info.render.frame;if(m._pgF!==f){m._pgF=f;const p=renderer.properties.get(m).currentProgram;m._pg=p?p.id:1e9}return m._pg};
  renderer.setOpaqueSort((a,b)=>a.groupOrder!==b.groupOrder?a.groupOrder-b.groupOrder:a.renderOrder!==b.renderOrder?a.renderOrder-b.renderOrder:
    a.material.id!==b.material.id?(pg(a.material)-pg(b.material)||a.material.id-b.material.id):a.materialVariant!==b.materialVariant?a.materialVariant-b.materialVariant:
    a.z!==b.z?a.z-b.z:a.id-b.id)}
// a skinned model's bone numbers (skinIndex) are kept as floats, not the whole bytes its file holds: on Windows the
// browser draws through Direct3D, where a shader fed whole-number vertex data is built a second time, there and then,
// the first time it draws such a model (it cannot be built ahead: only the draw tells it), a freeze of a second or
// more for each shader the worker, a pet or a townsperson is first drawn with. As floats the shader built while
// loading is the one used. (About 3 MB more memory; every loader sets attributes through here.)
// Dec 15: the same for Human Forge's fabric number on each vertex (hfCloth, whole bytes in its files, read by the
// close-up townsfolk's shader as a float): each close-up person's first draw waited 6 to 9 s on the card behind the
// loading cover, and seconds more in play when one loaded as you stood still
{const sa=THREE.BufferGeometry.prototype.setAttribute;THREE.BufferGeometry.prototype.setAttribute=function(n,a){
  try{if((n==='skinIndex'||n==='hfCloth')&&a&&!a.normalized&&a.gpuType!==THREE.IntType&&typeof a.getComponent==='function'){const arr=a.isInterleavedBufferAttribute?a.data.array:a.array;
    if(arr&&!(arr instanceof Float32Array)){let f=a.f32;if(!f){const k=a.itemSize,o=new Float32Array(a.count*k);for(let i=0;i<a.count;i++)for(let c=0;c<k;c++)o[i*k+c]=a.getComponent(i,c);f=a.f32=new THREE.BufferAttribute(o,k)}a=f}}}catch(e){}
  return sa.call(this,n,a)}}
// GPU memory: WebGL never says how much the GPU really uses, so this counts what the game asks it to hold: every
// texture level (and mip chain), vertex and index buffer and render buffer as it is made, resized or deleted, plus the
// screen's own buffers. The Graphics panel shows it (gfx.js) as an estimate
const gpuMem=(function(){const gl=renderer.getContext(),tex=new Map(),buf=new Map(),rb=new Map(),bound=new Map(),units=new Map();
  const tot={tex:0,buf:0,rb:0};let unit=gl.TEXTURE0,bBuf=new Map(),bRb=null;
  const CUBE=gl.TEXTURE_CUBE_MAP,bpp=(fmt,type)=>type===gl.FLOAT?16:type===gl.HALF_FLOAT||type===0x8D61?8:fmt===gl.DEPTH_COMPONENT||fmt===0x81A6||fmt===0x88F0?4:4;
  const tgt=t=>t>=gl.TEXTURE_CUBE_MAP_POSITIVE_X&&t<=gl.TEXTURE_CUBE_MAP_POSITIVE_X+5?CUBE:t;
  // (Dec 22: what is bound where is kept in plain lists, one a kind: these three run thousands of times a frame, and a
  // look-up in a Map with a new list of arguments each was near a millisecond of Main Street's frame. gpuMem.hi counts
  // what is put in the places drawfast.js keeps for the sun's shadow maps)
  const in2=[],inC=[],T2=gl.TEXTURE_2D,SH0=gl.TEXTURE0+28,AB=gl.ARRAY_BUFFER,EB=gl.ELEMENT_ARRAY_BUFFER;let bA=null,bE=null;
  const cur=t=>{t=tgt(t);const i=unit-gl.TEXTURE0;return t===T2?in2[i]:t===CUBE?inC[i]:(units.get(unit)||{})[t]};
  // (v679) what was sent to the card lately, in half seconds: [when, picture MB, mesh MB, how many]. The load report puts what came in the 4 s
  // before and during a long freeze beside it (upNear), for the ones with no shader and no code to blame
  const log=[],sent=(b,k)=>{const t=Math.floor(performance.now()/500)*500;let e=log[log.length-1];if(!e||e[0]!==t){log.push(e=[t,0,0,0]);if(log.length>900)log.shift()}e[k==='mesh'?2:1]+=b/1048576;e[3]++};
  const upNear=(t,ms)=>{const L=log.filter(e=>e[0]>=t-4000&&e[0]<=t+ms);const s=i=>Math.round(L.reduce((a,e)=>a+e[i],0)*10)/10;return [s(1),s(2),s(3)]};
  const setLevel=(t,key,b)=>{const o=cur(t);if(!o)return;sent(b,'picture');const e=tex.get(o)||{};tot.tex+=b-(e[key]||0);e[key]=b;tex.set(o,e)};
  const w=(name,f)=>{const g=gl[name];if(g)gl[name]=function(){f.apply(null,arguments);return g.apply(gl,arguments)}};
  {const g=gl.activeTexture;gl.activeTexture=function(u){unit=u;g.call(gl,u)}}
  {const g=gl.bindTexture;gl.bindTexture=function(t,o){if(unit>=SH0)api.hi++;if(t===T2)in2[unit-gl.TEXTURE0]=o;else if(t===CUBE)inC[unit-gl.TEXTURE0]=o;else{const u=units.get(unit)||{};u[t]=o;units.set(unit,u)}g.call(gl,t,o)}}
  w('texImage2D',function(t,l,ifmt){const a=arguments;let W,H,fmt,type;
    if(a.length>=8){W=a[3];H=a[4];fmt=a[6];type=a[7]}else{const src=a[5]||{};W=src.naturalWidth||src.videoWidth||src.width||0;H=src.naturalHeight||src.videoHeight||src.height||0;fmt=a[3];type=a[4]}
    setLevel(t,t+':'+l,W*H*bpp(fmt,type))});
  // (v679) by what each kind really takes: the packed pictures were counted at four bytes a pixel, four times what BC7 holds (eight times BC1), and
  // read 4.7 GB on the owner's PC. Half a byte: BC1, ETC2 RGB; one: the other packed ones and R8; two: RG8, R16F, 565, 4444, depth 16
  const BPP={0x881A:8,0x8814:16,0x8229:1,0x822B:2,0x822D:2,0x822F:4,0x822E:4,0x8230:8,0x81A5:2,0x8D62:2,0x8056:2,0x8057:2,0x83F0:.5,0x83F1:.5,0x8C4C:.5,0x8C4D:.5,0x9274:.5,0x9275:.5,0x9276:.5,0x9277:.5,0x8D64:.5,0x9270:.5,0x9271:.5,0x8E8E:1,0x8E8F:1},
    PACK=f=>f>=0x83F2&&f<=0x83F3||f>=0x8C4E&&f<=0x8C4F||f>=0x8DBB&&f<=0x8DBE||f>=0x8E8C&&f<=0x8E8F||f>=0x9272&&f<=0x9279||f===0x93B0||f===0x93D0,
    ifB=f=>BPP[f]??(PACK(f)?1:4),T3=gl.TEXTURE_3D;
  const chain=(levels,W,H,D,ifmt,deep)=>{let b=0;for(let l=0;l<levels;l++)b+=Math.max(1,W>>l)*Math.max(1,H>>l)*(deep?Math.max(1,D>>l):D);return b*ifB(ifmt)};
  w('texStorage2D',(t,levels,ifmt,W,H)=>setLevel(t,'store',chain(levels,W,H,t===CUBE?6:1,ifmt)));
  w('texStorage3D',(t,levels,ifmt,W,H,D)=>setLevel(t,'store',chain(levels,W,H,D,ifmt,t===T3)));
  w('compressedTexImage2D',function(t,l){const d=arguments[6];if(d&&d.byteLength)setLevel(t,t+':'+l,d.byteLength)});
  w('generateMipmap',t=>{const o=cur(t),e=o&&tex.get(o);if(!e)return;let b0=0;for(const k in e)if(/:0$/.test(k))b0+=e[k];setLevel(t,'mip',Math.round(b0/3))});
  w('deleteTexture',o=>{const e=tex.get(o);if(e){for(const k in e)tot.tex-=e[k];tex.delete(o)}});
  {const g=gl.bindBuffer;gl.bindBuffer=function(t,o){if(t===AB)bA=o;else if(t===EB)bE=o;else bBuf.set(t,o);g.call(gl,t,o)}}
  w('bufferData',(t,d)=>{const o=t===AB?bA:t===EB?bE:bBuf.get(t);if(!o)return;const b=typeof d==='number'?d:d?d.byteLength:0;sent(b,'mesh');tot.buf+=b-(buf.get(o)||0);buf.set(o,b)});
  w('deleteBuffer',o=>{tot.buf-=buf.get(o)||0;buf.delete(o)});
  w('bindRenderbuffer',(t,o)=>{bRb=o});
  w('renderbufferStorage',(t,f,W,H)=>{if(!bRb)return;const b=W*H*ifB(f);tot.rb+=b-(rb.get(bRb)||0);rb.set(bRb,b)});
  w('renderbufferStorageMultisample',(t,s,f,W,H)=>{if(!bRb)return;const b=W*H*ifB(f)*Math.max(1,s);tot.rb+=b-(rb.get(bRb)||0);rb.set(bRb,b)});
  w('deleteRenderbuffer',o=>{tot.rb-=rb.get(o)||0;rb.delete(o)});
  // the screen: front and back colour, depth, and with antialiasing a 4x multisampled colour and depth copy
  canvas.addEventListener('webglcontextlost',()=>{
    for(const table of [tex,buf,rb,bound,units,bBuf])table.clear();
    in2.length=inC.length=0;bA=bE=null;tot.tex=tot.buf=tot.rb=0;unit=gl.TEXTURE0;bRb=null;
  });
  const screen=()=>{const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,aa=gl.getContextAttributes()?.antialias;return W*H*(4+4+4+(aa?4*8:0))};
  const api=()=>({textures:tot.tex,geometry:tot.buf,targets:tot.rb,screen:screen(),texCount:tex.size,bufCount:buf.size});api.hi=0;api.tex=tex;api.ab=()=>bA;api.upNear=upNear;return api})();
// phones (touch-first, short side 1000 CSS px or less) are held back by pixels, not triangles (speed test, Oct 17: 43 fps
// at 1x scene load and still 39 at three times the triangles): cap them at 1.5x and give them cheaper shadows
const PHONE=matchMedia('(pointer: coarse)').matches&&Math.min(screen.width,screen.height)<=1000;
// gfx.js sets these from the Graphics setting (Low, Medium, High); these are the defaults until it loads
let maxPR=Math.min(devicePixelRatio||1,PHONE?1.5:2),gfxDetail=1,gfxBase=1,gfxFov=0,gfxFog=1,texOn=false;let pr=maxPR,lowN=0,hiN=0,prHold=0,viewDirty=false;
renderer.setPixelRatio(pr);
// resizing the canvas wipes it, so resolution changes and window resizes only set viewDirty; the frame loop applies them
// just before it draws (applying them after a draw left that frame black, which flashed on phones)
// a phone short on memory can reset the graphics, which shows black; say so, and keep a count for the speed test
let glResets=0;try{glResets=+localStorage.getItem('bhd_glresets')||0}catch(e){}
let pageGoing=false, islandGraphicsLost=false, islandRecoveryTimer;
canvas.addEventListener('webglcontextrestored',()=>{
  clearTimeout(islandRecoveryTimer);
  document.getElementById('graphicsRetry')?.remove();
  pr=Math.min(pr,1);viewDirty=true;renderer.shadowMap.needsUpdate=true;
  islandGraphicsLost=false;
});
canvas.addEventListener('webglcontextlost',e=>{if(pageGoing)return;e.preventDefault();islandGraphicsLost=true;
  clearTimeout(islandRecoveryTimer);
  islandRecoveryTimer=setTimeout(()=>{
    if(!islandGraphicsLost||pageGoing)return;
    const a=document.createElement('a');a.id='graphicsRetry';a.href='cedar.html';
    a.textContent='Graphics interrupted · Open lightweight Cedar Creek';
    a.style.cssText='position:fixed;z-index:2147483647;top:30%;left:10%;background:#173629;color:white;padding:16px;pointer-events:auto';
    document.body.append(a);
  },6000);
  glResets++;try{localStorage.setItem('bhd_glresets',glResets)}catch(e){}
  if(typeof toast==='function')toast(say('glReset'),'bad',4500)});
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap;
// lighting is done in linear space and tone mapped like a camera; colours stay written as the sRGB values they were
// picked as, and the patched chunks below turn them linear before lighting
renderer.outputColorSpace=THREE.SRGBColorSpace;THREE.ColorManagement.enabled=false;
// three.js lights are in physical units (since r155); LI turns the intensities the game was tuned with into them
const LI=Math.PI;
// an instanced mesh is culled and ray-picked by a sphere round all its copies, worked out once; work it out again
// whenever the copies move or their number changes (trees, boulders and things placed in the map editor)
Object.defineProperty(THREE.InstancedMesh.prototype,'boundingSphere',{configurable:true,
  get(){const k=this.instanceMatrix.version+'/'+this.count;if(this._bsK!==k){this._bsK=k;this._bs=null}return this._bs},
  set(v){this._bs=v;this._bsK=this.instanceMatrix?this.instanceMatrix.version+'/'+this.count:''}});
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=0.8;
// exAdapt: the eye adjusting outdoors (post.js aeRead), on top of the Graphics setting's exposure and the rooms' rmAdapt
let exAdapt=1;
// three.js's own shader pieces, before the game changes them below: the shader timing test (main.js shBenchTick) puts
// them back one at a time to see what each change costs to build
const SC0=Object.assign({},THREE.ShaderChunk);
(function(){
  const lin=c=>`${c}=mix(${c}/12.92,pow((${c}+0.055)/1.055,vec3(2.4)),step(vec3(0.04045),${c}));`;
  const C=THREE.ShaderChunk;
  C.color_fragment+='\n'+lin('diffuseColor.rgb');
  C.emissivemap_fragment+='\n'+lin('totalEmissiveRadiance');
  // a corner whose triangles cancel out (a fold or a sliver) has a zero normal, which normalize turns into NaN and
  // bloom smears into a black blot: face it at the camera instead
  // no sparkle on far shiny surfaces (idea 36): three.js widens the sheen by how fast the mesh's own normal turns across
  // a pixel, but not the normal map's, so far off wet paint, brushed steel and relief glittered pixel by pixel as you
  // moved. The normal map's turn across the pixel (its variance) widens the sheen too (Tokuyoshi and Kaplanyan's
  // specular anti-aliasing), which only shows where a pixel holds more bumps than it can draw: close up nothing changes
  C.lights_physical_fragment=C.lights_physical_fragment.replace('material.roughness += geometryRoughness;',
    'material.roughness += geometryRoughness;\n#ifdef USE_NORMALMAP\n{vec3 saX=dFdx(normal),saY=dFdy(normal);float saK=min(0.5*(dot(saX,saX)+dot(saY,saY)),0.18);material.roughness=sqrt(min(material.roughness*material.roughness+saK,1.0));}\n#endif');
  C.normal_fragment_begin=C.normal_fragment_begin.replace('vec3 normal = normalize( vNormal );',
    'vec3 normal = dot( vNormal, vNormal ) > 1e-12 ? normalize( vNormal ) : vec3( 0.0, 0.0, 1.0 );');
  // Phong reflections follow Fresnel: faint face-on, strong at grazing angles, as on paint, glass and water
  const ph=THREE.ShaderLib.phong;
  ph.fragmentShader=ph.fragmentShader.replace('#include <envmap_fragment>',C.envmap_fragment.replace(/specularStrength \* reflectivity/g,
    'specularStrength*reflectivity*(0.12+0.88*pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),5.0))'));
  // soft sun shadows (Ultra, gfx.js shSoft): a shadow radius of 1000 or more asks for contact-hardening shadows, sharp
  // where a thing meets the ground and softer the farther the shadow falls from it. The blockers round the point are found
  // at three heights above it (the map only answers nearer or farther, so each test asks "farther by this much?"), their
  // mean distance sets the blur, and an 8-tap spiral blurs by it. (radius-1000)/1e4 is the blur in map widths per unit of
  // shadow depth (post.js works it out from the shadow area and the Softness tuning); smaller radii draw as before
  const pf='float radius = shadowRadius * texelSize.x;';
  if(C.shadowmap_pars_fragment.includes(pf))C.shadowmap_pars_fragment=C.shadowmap_pars_fragment.replace(pf,pf+`
				if ( shadowRadius >= 1000.0 ) {
					float q = ( shadowRadius - 1000.0 ) * 1e-4, ph = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, oc = 0.0, dd = 0.0;
					for ( int i = 0; i < 6; i ++ ) {
						vec2 o = shadowCoord.xy + vogelDiskSample( i, 6, ph ) * q * 0.06;
						float a = 1.0 - texture( shadowMap, vec3( o, shadowCoord.z ) ), b = 1.0 - texture( shadowMap, vec3( o, shadowCoord.z - 0.008 ) ), c = 1.0 - texture( shadowMap, vec3( o, shadowCoord.z - 0.03 ) );
						oc += a; dd += ( a + b ) * 0.004 + ( b + c ) * 0.011 + c * 0.015;
					}
					if ( oc < 0.01 ) return 1.0;
					float rr = max( 1.25 * texelSize.x, q * dd / oc ), s = 0.0;
					for ( int i = 0; i < 8; i ++ ) s += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 8, ph + 1.3 ) * rr, shadowCoord.z ) );
					return mix( 1.0, s * 0.125, shadowIntensity );
				}`);
  // cascaded shadows: with the far sun on (sunFar, below), the sun's shadow is the near map's inside it and fades into
  // the far map's over the last 6% of the near map toward its edges; the far map fades out the same way at its own.
  // The far sun gives no light, so its own pass through the light loop skips its shadow
  C.shadowmap_pars_fragment+=`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
	float csmFar( float s0 ) {
		vec3 c0 = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w;
		vec2 e0 = min( c0.xy, 1.0 - c0.xy );
		float w0 = c0.z > 1.0 ? 0.0 : smoothstep( 0.0, 0.06, min( e0.x, e0.y ) );
		if ( w0 >= 1.0 ) return s0;
		DirectionalLightShadow f = directionalLightShadows[ 1 ];
		vec3 c1 = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
		vec2 e1 = min( c1.xy, 1.0 - c1.xy );
		float s1 = mix( 1.0, getShadow( directionalShadowMap[ 1 ], f.shadowMapSize, f.shadowIntensity, f.shadowBias, f.shadowRadius, vDirectionalShadowCoord[ 1 ] ), smoothstep( 0.0, 0.06, min( e1.x, e1.y ) ) );
		return mix( s1, s0, w0 );
	}
#else
	#define csmFar( s ) ( s )
#endif
`;
  const ds='directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
  if(C.lights_fragment_begin.includes(ds))C.lights_fragment_begin=C.lights_fragment_begin.replace(ds,
    '#if UNROLLED_LOOP_INDEX == 0\n\t\t'+ds.replace('? getShadow(','? csmFar( getShadow(').replace(' : 1.0;',' ) : 1.0;')+'\n\t\t#endif');
})();
// cloud shadows (storm.js): the sun's light dims under the clouds on every lit material. Their numbers are shared by all
// of them (CS_U): uCSMap the clouds' cover map, uCSA (its offset x and z in m, 1 / its size in m, the shadow's strength;
// 0 is no shadows), uCSB (the sun's slant in x and z per m of height, the clouds' middle height, where cover starts),
// uCSW how soft the edge of the cover is. Every material's own onBeforeCompile still runs; the shared numbers are added
// after it to any shader with lights
const CS_U={uCSMap:{value:null},uCSA:{value:new THREE.Vector4()},uCSB:{value:new THREE.Vector4()},uCSW:{value:0.1}};
// walls stop the buildings' lights (forgetown.js bfLmTick): three.js lights everything within a light's range, walls
// or not, so a lamp lit the room next door, the floor above and the yard. Each of the building lights' pool that is
// lit carries a mask: a square round it (uLmC: the light's place in the world, half the square's side in m) in which
// the walls of its floor throw black shadows from it (doorways let it through), drawn into one shared map uLmMap, four
// across and two down (uLmD: its cell, and the heights its light stops at, its floor and, with a floor above, its
// ceiling). Each point or spot light finds its mask by where it is (within 3 cm), so the order three.js keeps its
// lights in, the room's 360° picture and VR don't matter; a light with none (a headlight, a street lamp) lights as
// before, and with no masks (uLmN 0) nothing changes. Only the buildings' own materials take it (lmOn, forgetown.js:
// defined BF_LM): a sampler more on every material ran the ground's shader past the 16 texture units a GPU may have
const LM_U={uLmMap:{value:(()=>{const t=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);t.needsUpdate=true;return t})()},uLmC:{value:Array.from({length:8},()=>new THREE.Vector4())},uLmD:{value:Array.from({length:8},()=>new THREE.Vector4())},uLmN:{value:0},
  uGlA:{value:Array.from({length:16},()=>new THREE.Vector4())},uGlB:{value:Array.from({length:16},()=>new THREE.Vector4())},uGlC:{value:Array.from({length:16},()=>new THREE.Vector4())},uGlN:{value:0}};
// lit buildings glow (forgetown.js bfGlTick): up to 16 boxes (uGlA: middle x, z and the cos, sin of its turn; uGlB: half
// width, half length, bottom, top; uGlC: the light), each the inside of a building whose lights are on, its walls'
// middle lines inward. A building material (BF_LM) inside one takes its light as it takes an ambient light's: the warm
// light of a lit room, from the street as well as inside
// the haze (every Graphics level): it thickens with the true distance from the camera (not the depth along the view, which
// thinned it at the screen's sides and shifted it as the camera turned), lies thicker low over the lake than up high,
// and toward the sun takes the sun's light, the same glow the sky has round the sun (so far ground meets the sky behind
// it), and by day its colour changes round the horizon as the sky's does just above it (skyLut): warm and bright toward
// the sun, bluer away from it, so far ground meets the sky behind it at every hour. HZ_U, shared by every material with
// haze (post.js hazeTick): uHzSun the way to the sun, uHzSunC the sun's light in the haze (dark at night and under
// cloud), uHzLow the lake's height, 1 / the height in m over which the haze thins, and how much it thins, uHzRing the
// haze colour's multiplier at every 22.5° round from the sun's side (0) to the side away from it (8)
// uHzLow.w (Dec 22, mountains.js mtnTick; 0 without the mountains and in rain): how far land standing over the lake's own
// mist takes the mountains' thin blue haze (MTN_HAZE's numbers) in place of this one. The wooded hill behind the town
// went all but white 1,000 ft off with the dark mountains clear behind it, and its snow broke up into specks
// uHzWx (v611, the haze in rain and its drift; rain.js hzWxTick): x how far the haze has turned from a clear day's,
// which gathers far off, to wet air's, which starts close and builds steadily (0 to 1, with the rain), y how patchy it
// is (drifting thicker and thinner banks, 0 none), z w where the banks have drifted to (m)
const HZ_U={uHzSun:{value:new THREE.Vector4(0,1,0,1)},uHzSunC:{value:new THREE.Color(0)},uHzLow:{value:new THREE.Vector4(-7.3,1/60,0.6,0)},
  uHzRing:{value:Array.from({length:9},()=>new THREE.Vector3(1,1,1))},uHzWx:{value:new THREE.Vector4(0,0,0,0)}};
// Lamps that are dark cost nothing: three.js works every spot and point light out at every pixel, lit or not, and the
// game keeps its night lamps in the scene by day (dark, so no shader is rebuilt when they come on). Each one's work is
// skipped while its colour is black (one test of a uniform, the same answer for every pixel), and the shading itself
// where the light doesn't reach the pixel (out of its range or its cone). The picture is the same
(function(){const C=THREE.ShaderChunk,re='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';let s=C.lights_fragment_begin;
  for(const [k,nm] of [['pointLight = pointLights[ i ];','pointLight'],['spotLight = spotLights[ i ];','spotLight']]){const a=s.indexOf(k),b=a<0?-1:s.indexOf(re,a);if(b<0)continue;
    s=s.slice(0,a+k.length)+`\n\t\tif ( ${nm}.color.r + ${nm}.color.g + ${nm}.color.b > 0.0 ) {`+s.slice(a+k.length,b)+'if ( directLight.visible ) '+re+'\n\t\t}'+s.slice(b+re.length)}
  C.lights_fragment_begin=s})();
(function(){const C=THREE.ShaderChunk;
  C.fog_pars_vertex+='\n#ifdef USE_FOG\n\tvarying vec3 vFogPos;\n#endif';
  C.fog_vertex+='\n#ifdef USE_FOG\n\tvFogPos = mvPosition.xyz;\n#endif';
  C.fog_pars_fragment+='\n#ifdef USE_FOG\n\tvarying vec3 vFogPos;\n\tuniform vec4 uHzSun;\n\tuniform vec3 uHzSunC, uHzRing[ 9 ];\n\tuniform vec4 uHzWx, uHzLow;\n#endif';
  C.fog_fragment=`#ifdef USE_FOG
	vec3 hzW = transpose( mat3( viewMatrix ) ) * vFogPos;
	float hzD = length( hzW );
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * hzD * hzD );
	#else
		float hzT = max( hzD - fogNear, 0.0 ) / max( fogFar - fogNear, 1.0 );
		float hzY = cameraPosition.y + 0.5 * hzW.y - uHzLow.x;
		hzT *= mix( 1.0, exp( - max( hzY, 0.0 ) * uHzLow.y ), uHzLow.z );
		if ( uHzWx.y > 0.0 ) {
			vec2 hzP = ( cameraPosition.xz + hzW.xz * 0.85 + uHzWx.zw ) * 0.0075, hzF = fract( hzP ), hzQ = floor( hzP );
			hzF = hzF * hzF * ( 3.0 - 2.0 * hzF );
			vec4 hzH = fract( sin( vec4( dot( hzQ, vec2( 127.1, 311.7 ) ), dot( hzQ + vec2( 1.0, 0.0 ), vec2( 127.1, 311.7 ) ), dot( hzQ + vec2( 0.0, 1.0 ), vec2( 127.1, 311.7 ) ), dot( hzQ + 1.0, vec2( 127.1, 311.7 ) ) ) ) * 43758.5453 );
			float hzN = mix( mix( hzH.x, hzH.y, hzF.x ), mix( hzH.z, hzH.w, hzF.x ), hzF.y );
			hzT *= 1.0 + uHzWx.y * ( hzN - 0.5 ) * smoothstep( 0.0, 0.35, hzT ) * ( 1.0 - smoothstep( 0.7, 1.1, hzT ) );
		}
		float fogFactor = max( mix( 1.0 - exp( - 2.8 * hzT * hzT ), 1.0 - exp( - 2.6 * hzT ), uHzWx.x ), smoothstep( 0.8 * fogFar, fogFar, hzD ) );
		float hzM = uHzLow.w * smoothstep( 5.0, 30.0, cameraPosition.y + hzW.y - uHzLow.x );
		fogFactor = mix( fogFactor, max( min( fogFactor, 1.0 - exp( - max( hzD - 150.0, 0.0 ) / 2230.0 ) ), smoothstep( 0.85 * fogFar, fogFar, hzD ) ), hzM );
	#endif
	float hzS = max( dot( hzW / max( hzD, 1e-4 ), uHzSun.xyz ), 0.0 );
	float hzA = acos( clamp( dot( normalize( hzW.xz + 1e-5 ), normalize( uHzSun.xz + 1e-5 ) ), -1.0, 1.0 ) ) * 2.5464791;
	int hzI = int( min( hzA, 7.0 ) );
	vec3 hzColor = fogColor * mix( uHzRing[ hzI ], uHzRing[ hzI + 1 ], hzA - float( hzI ) ) + uHzSunC * 0.32 * pow( hzS, 10.0 );
	#ifndef FOG_EXP2
		hzColor *= mix( vec3( 1.0 ), vec3( 0.68, 0.87, 1.10 ), hzM );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, hzColor, fogFactor );
#endif`;
})();
(function(){const C=THREE.ShaderChunk,P=THREE.Material.prototype,base=P.onBeforeCompile,K=Symbol('obc');
  C.lights_pars_begin+='\nuniform sampler2D uCSMap;uniform vec4 uCSA,uCSB;uniform float uCSW;\n'+
    'float csShade(vec3 gp){if(uCSA.w<=0.0)return 1.0;vec3 w=transpose(mat3(viewMatrix))*(gp-viewMatrix[3].xyz);\n'+
    '  float c=texture(uCSMap,(w.xz+uCSB.xy*(uCSB.z-w.y)+uCSA.xy)*uCSA.z).r;return 1.0-uCSA.w*smoothstep(uCSB.w,uCSB.w+uCSW,c);}\n';
  C.lights_pars_begin+='#ifdef BF_LM\nuniform sampler2D uLmMap;uniform vec4 uLmC[8],uLmD[8];uniform int uLmN;\n'+
    'float lmShade(vec3 lp,vec3 gp){if(uLmN==0)return 1.0;mat3 iv=transpose(mat3(viewMatrix));vec3 lw=iv*(lp-viewMatrix[3].xyz);\n'+
    '  for(int k=0;k<8;k++){if(k>=uLmN)break;vec4 c=uLmC[k];if(distance(lw,c.xyz)>0.03)continue;vec4 d=uLmD[k];vec3 w=iv*(gp-viewMatrix[3].xyz);\n'+
    '    if(w.y<d.y||w.y>d.z)return 0.0;vec2 l=(w.xz-c.xz)/(2.0*c.w)+0.5;if(l.x<0.0||l.x>1.0||l.y<0.0||l.y>1.0)return 1.0;\n'+
    '    return texture(uLmMap,(vec2(mod(d.x,4.0),floor(d.x/4.0))+clamp(l,0.003,0.997))/vec2(4.0,2.0)).r;}\n  return 1.0;}\n'+
    'uniform vec4 uGlA[16],uGlB[16],uGlC[16];uniform int uGlN;\n'+
    'vec3 glShade(vec3 gp){vec3 s=vec3(0.0);if(uGlN==0)return s;vec3 w=transpose(mat3(viewMatrix))*(gp-viewMatrix[3].xyz);\n'+
    '  for(int k=0;k<16;k++){if(k>=uGlN)break;vec4 a=uGlA[k],b=uGlB[k];vec2 d=w.xz-a.xy;vec2 l=vec2(d.x*a.z-d.y*a.w,d.x*a.w+d.y*a.z);\n'+
    '    if(abs(l.x)<b.x&&abs(l.y)<b.y&&w.y>b.z&&w.y<b.w)s+=uGlC[k].rgb;}\n  return s;}\n#endif\n';
  C.lights_fragment_end='#if defined( RE_IndirectDiffuse ) && defined( BF_LM )\n\tirradiance += glShade( geometryPosition );\n#endif\n'+C.lights_fragment_end;
  for(const [a,b] of [['getPointLightInfo( pointLight, geometryPosition, directLight );','pointLight'],['getSpotLightInfo( spotLight, geometryPosition, directLight );','spotLight']])
    if(C.lights_fragment_begin.includes(a))C.lights_fragment_begin=C.lights_fragment_begin.replace(a,a+'\n\t\t#ifdef BF_LM\n\t\tdirectLight.color *= lmShade( '+b+'.position, geometryPosition );\n\t\t#endif');
  const dl='getDirectionalLightInfo( directionalLight, directLight );';
  if(C.lights_fragment_begin.includes(dl))C.lights_fragment_begin=C.lights_fragment_begin.replace(dl,dl+'\n\t\tdirectLight.color *= csShade( geometryPosition );');
  const use=sh=>{if(sh.fragmentShader.includes('lights_pars_begin'))Object.assign(sh.uniforms,CS_U);if(sh.fragmentShader.includes('fog_pars_fragment'))Object.assign(sh.uniforms,HZ_U)};
  const def=function(sh){use(sh)};def.toString=()=>base.toString();
  Object.defineProperty(P,'onBeforeCompile',{configurable:true,get(){return this[K]||def},
    set(f){if(!f){this[K]=null;return}const w=function(sh,r){f.call(this,sh,r);use(sh)};w.toString=()=>String(f);this[K]=w}});
})();
// the lamps' light loops as real loops (not written out once a lamp, as three.js does): with 13 lamps the shader's
// lighting is written 13 times over, and on the owner's Windows PC each shader took six times as long to build
// (?shaderbench). Only where no lamp of that kind casts a shadow or carries a picture (those need the written-out form,
// kept beside it). s: lights_fragment_begin as the game has it; returns it with both forms
function lightsLooped(s){if(s.includes('NUM_SPOT_LIGHT_MAPS == 0'))return s;
  const cut=(t,a,b)=>{const i=t.indexOf(a);if(i<0)return t;const j=t.indexOf(b,i);return j<0?t:t.slice(0,i)+t.slice(j+b.length)};
  for(const [n,cond,strip] of [['POINT','!( defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0 )',[['#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )','#endif']]],
      ['SPOT','!( defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0 ) && NUM_SPOT_LIGHT_MAPS == 0',[['#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )','#undef SPOT_LIGHT_MAP_INDEX'],['#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )','#endif']]]]){
    const st='#pragma unroll_loop_start\n\tfor ( int i = 0; i < NUM_'+n+'_LIGHTS; i ++ ) {',a=s.indexOf(st);if(a<0)continue;
    const en='#pragma unroll_loop_end',b=s.indexOf(en,a);if(b<0)continue;
    const orig=s.slice(a,b+en.length);let loop=s.slice(a+'#pragma unroll_loop_start\n'.length,b);for(const [x,y] of strip)loop=cut(loop,x,y);
    s=s.slice(0,a)+'#if '+cond+'\n'+loop+'\n\t#else\n\t'+orig+'\n\t#endif'+s.slice(b+en.length)}
  return s}
// (in use from v433: on the owner's PC a shader with the lamps then built in 176 ms against 339 written out; LFB_OUT
// keeps the written-out form for the shader timing test)
const LFB_OUT=THREE.ShaderChunk.lights_fragment_begin;THREE.ShaderChunk.lights_fragment_begin=lightsLooped(LFB_OUT);
const scene=new THREE.Scene();
// which game file put each top-level thing in the scene (for the Profiler's heaviest things, js/prof.js): read off the
// call stack, the first js/ file that isn't this one
{const add=scene.add;scene.add=function(...o){let f='';try{const m=String(new Error().stack).match(/js\/(?!core\.js)([\w-]+)\.js/);f=m?m[1]:''}catch(e){}
  for(const c of o)if(c&&c.userData&&!c.userData.pfSrc)c.userData.pfSrc=f||'core';return add.apply(this,o)}}
scene.background=new THREE.Color(0xbfd2dd);
scene.fog=new THREE.Fog(0xbfd2dd,90,760);
// gradient sky dome and a hazy mountain ring past the fog
// where the sun is (a unit vector toward it): set every frame from the clock by daynight.js, which also sets LIGHT_DIR,
// the way the shadow-casting light shines from (the sun by day, the moon at night, never quite flat along the ground)
const SUN_DIR=new THREE.Vector3(13,15,9).normalize(),LIGHT_DIR=SUN_DIR.clone();
// dayKU: how much sunlight there is (0 at night, 1 by day), for the light through leaves and grass blades
const dayKU={value:1};
// things that keep the rain off (roofs, cabs, buildings, bridges, props, blocks) are also on this layer: rain.js draws
// them from above into its shelter map
const RAIN_LAYER=3;
// skySunVis: how much of the sun disc shows (rain.js clouds it over)
const skySunVis={value:1};
// the sky's colours, sun, moon and stars (daynight.js sets them): uTop and uHor the gradient, uGlow the twilight glow on
// the sun's side of the horizon, uCel turns the view into the star sphere's frame, uMet a shooting star
const skyU={uSun:{value:SUN_DIR},uSunVis:skySunVis,uTop:{value:new THREE.Color(0x4f86bd)},uHor:{value:new THREE.Color(0xbfd2dd)},
  uGlow:{value:new THREE.Color(0)},uSunC:{value:new THREE.Color(1,0.86,0.62)},uMoon:{value:new THREE.Vector3(0,-1,0)},uMoonV:{value:0},
  uStars:{value:0},uCel:{value:new THREE.Matrix3()},uGNP:{value:new THREE.Vector3(0,0,1)},uSkyT:{value:0},
  uMetA:{value:new THREE.Vector3(0,1,0)},uMetB:{value:new THREE.Vector3(0,1,0)},uMetT:{value:-1}};
// the sky's colour worked out from sunlight scattered in the air: the blue overhead from the air itself (Rayleigh),
// the white haze round the sun from dust and droplets (Mie), and the sun's own light reddened by the long way through
// the air at dawn and dusk, with the earth's shadow at twilight and the ozone that keeps dusk blue rather than green. One sample of the light scattered once, with the view's
// own dimming eased to stand in for the light scattered many times (vx), so the horizon stays a pale blue. Worked out
// on the computer into skyLut (32 directions round from the sun by 16 heights, as the screen shows it) whenever the sun
// has moved; the dome reads it, by day, over the old colours (skyU.uPhysK, daynight.js), on every graphics level
const SKY_AT={R:6371e3,A:6471e3,HR:8e3,HM:1.2e3,bR:[5.8e-6,13.5e-6,33.1e-6],bM:5e-6,g:0.76,I:20,vx:0.45,oz:6,bO:[0.65e-6,1.881e-6,0.085e-6]};
function skyScatter(dx,dy,dz,sx,sy,sz,out){const R=SKY_AT.R,A=SKY_AT.A,oy=R+2,b=oy*dy,c=oy*oy-A*A,t1=-b+Math.sqrt(b*b-c),N=12,M=4,ds=t1/N;
  let odR=0,odM=0,sR0=0,sR1=0,sR2=0,sM0=0,sM1=0,sM2=0;
  for(let i=0;i<N;i++){const t=(i+0.5)*ds,px=dx*t,py=oy+dy*t,pz=dz*t,pp=px*px+py*py+pz*pz,h=Math.sqrt(pp)-R;if(h<0)break;
    const hr=Math.exp(-h/SKY_AT.HR)*ds,hm=Math.exp(-h/SKY_AT.HM)*ds;odR+=hr;odM+=hm;
    const lb=px*sx+py*sy+pz*sz,sh=lb*lb-(pp-R*R);if(lb<0&&sh>0)continue;
    const lt=-lb+Math.sqrt(lb*lb-(pp-A*A)),ls=lt/M;let lR=0,lM=0,ok=true;
    for(let j=0;j<M;j++){const u=(j+0.5)*ls,qx=px+sx*u,qy=py+sy*u,qz=pz+sz*u,h2=Math.sqrt(qx*qx+qy*qy+qz*qz)-R;if(h2<0){ok=false;break}lR+=Math.exp(-h2/SKY_AT.HR)*ls;lM+=Math.exp(-h2/SKY_AT.HM)*ls}
    if(!ok)continue;const m=SKY_AT.bM*1.1*(odM*SKY_AT.vx+lM),r=odR*SKY_AT.vx+lR;
    const o=r*SKY_AT.oz,a0=Math.exp(-(SKY_AT.bR[0]*r+m+SKY_AT.bO[0]*o)),a1=Math.exp(-(SKY_AT.bR[1]*r+m+SKY_AT.bO[1]*o)),a2=Math.exp(-(SKY_AT.bR[2]*r+m+SKY_AT.bO[2]*o));
    sR0+=a0*hr;sR1+=a1*hr;sR2+=a2*hr;sM0+=a0*hm;sM1+=a1*hm;sM2+=a2*hm}
  const mu=dx*sx+dy*sy+dz*sz,g=SKY_AT.g,pR=3/(16*Math.PI)*(1+mu*mu),pM=3/(8*Math.PI)*((1-g*g)*(1+mu*mu))/((2+g*g)*Math.pow(1+g*g-2*g*mu,1.5));
  out[0]=SKY_AT.I*(pR*SKY_AT.bR[0]*sR0+pM*SKY_AT.bM*sM0);out[1]=SKY_AT.I*(pR*SKY_AT.bR[1]*sR1+pM*SKY_AT.bM*sM1);out[2]=SKY_AT.I*(pR*SKY_AT.bR[2]*sR2+pM*SKY_AT.bM*sM2);return out}
const SKY_LW=32,SKY_LH=16,skyLutD=new Uint8Array(SKY_LW*SKY_LH*4),skyLut=new THREE.DataTexture(skyLutD,SKY_LW,SKY_LH);
skyLut.magFilter=skyLut.minFilter=THREE.LinearFilter;skyLut.needsUpdate=true;
skyU.uLut={value:skyLut};skyU.uPhysK={value:0};
// northern lights (item 215: uAur, their strength) and the town's glow low in the night sky (item 221: uTownG, the way to
// the town from the eye in x and z, and its strength), both set by daynight.js
skyU.uAur={value:0};skyU.uTownG={value:new THREE.Vector3(0,1,0)};
// zen, hor (side on to the sun), sunH (on the horizon under the sun): the colours the haze and the clouds' light take
const skyAtm={el:-999,zen:new THREE.Color(),hor:new THREE.Color(),sunH:new THREE.Color(),E:1.6};
// rows j0 to j1 of the table for the sun el degrees up; the colours are read off once the last row is done
function skyLutBuild(el,j0=0,j1=SKY_LH){const se=el*Math.PI/180,sx=Math.cos(se),sy=Math.sin(se),o=[0,0,0],E=skyAtm.E,d=skyLutD;
  for(let j=j0;j<j1;j++){const v=j/(SKY_LH-1),e=Math.max(0.05,v*v*Math.PI/2),ce=Math.cos(e),ye=Math.sin(e);
    for(let i=0;i<SKY_LW;i++){const az=i/(SKY_LW-1)*Math.PI;skyScatter(ce*Math.cos(az),ye,ce*Math.sin(az),sx,sy,0,o);const k=(j*SKY_LW+i)*4;
      for(let c=0;c<3;c++)d[k+c]=Math.round(255*Math.pow(1-Math.exp(-o[c]*E),1/2.2));d[k+3]=255}}
  if(j1<SKY_LH)return;skyAtm.el=el;
  const at=(i,j,c)=>{const k=(j*SKY_LW+i)*4;return c.setRGB(d[k]/255,d[k+1]/255,d[k+2]/255)};
  at(0,SKY_LH-1,skyAtm.zen);at(SKY_LW>>1,0,skyAtm.hor);at(0,0,skyAtm.sunH);skyLut.needsUpdate=true}
// a few rows a frame once the sun has moved a sixth of a degree, so working it out never holds a frame up
let skyLutJob=null;
function skyLutTick(el){if(skyAtm.el<-900){skyLutBuild(el);return}
  if(!skyLutJob){if(Math.abs(el-skyAtm.el)<0.15)return;skyLutJob={el,j:0}}
  const j=skyLutJob.j;skyLutBuild(skyLutJob.el,j,Math.min(SKY_LH,j+2));skyLutJob.j+=2;if(skyLutJob.j>=SKY_LH)skyLutJob=null}
const sky=(function(){
  const g=new THREE.SphereGeometry(1300,64,32);
  const mat=new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,depthWrite:false,toneMapped:false});
  // gradient, sun disc and glow, moon with its phase, stars and the Milky Way, drawn per pixel
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,skyU);
    sh.vertexShader='varying vec3 vDir;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDir=position;');
    sh.fragmentShader='uniform vec3 uSun,uTop,uHor,uGlow,uSunC,uMoon,uGNP,uMetA,uMetB;uniform float uSunVis,uMoonV,uStars,uSkyT,uMetT,uPhysK,uAur;uniform vec3 uTownG;uniform sampler2D uLut;uniform mat3 uCel;\nvarying vec3 vDir;\n'+
      'float skH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\n'+
      'float skN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(skH(i),skH(i+vec3(1,0,0)),f.x),mix(skH(i+vec3(0,1,0)),skH(i+vec3(1,1,0)),f.x),f.y),mix(mix(skH(i+vec3(0,0,1)),skH(i+vec3(1,0,1)),f.x),mix(skH(i+vec3(0,1,1)),skH(i+1.0),f.x),f.y),f.z);}\n'+
      sh.fragmentShader.replace('#include <color_fragment>',
      'vec3 sd=normalize(vDir);float cs=max(0.0,dot(sd,uSun));\n'+
      'float gt=clamp(sd.y*2.4,0.0,1.0);float az=0.5+0.5*dot(normalize(uSun.xz+1e-5),normalize(sd.xz+1e-5));\n'+
      'vec3 skc=mix(uHor,uTop,pow(gt,0.8))+uGlow*(0.25+0.75*az*az*az)*(1.0-smoothstep(0.0,0.5,sd.y));\n'+
      'if(uPhysK>0.001){float la=acos(clamp(2.0*az-1.0,-1.0,1.0))/3.14159265,lv=sqrt(asin(clamp(sd.y,0.0,1.0))/1.5707963);skc=mix(skc,texture2D(uLut,vec2(la,lv)).rgb,uPhysK);}\n'+
      'diffuseColor.rgb*=skc;\n'+
      '#include <color_fragment>\n'+
      'float up=smoothstep(-0.03,0.02,sd.y);\n'+
      'diffuseColor.rgb+=uSunVis*uSunC*(0.32*pow(cs,10.0)+0.5*pow(cs,180.0))*(0.6+0.4*smoothstep(0.0,0.3,sd.y))*up+uSunVis*uSunC*vec3(12.0,12.2,13.7)*smoothstep(0.99955,0.9997,cs)*up;\n'+
      // stars on the turning star sphere, more of them along the Milky Way, twinkling
      'if(uStars>0.001){vec3 cel=uCel*sd;float gb=dot(cel,uGNP),band=exp(-gb*gb*14.0);vec3 p=cel*130.0,id=floor(p),f=fract(p);float hh=skH(id);float s=0.0;\n'+
      '  if(hh>0.9-0.06*band){vec3 o=vec3(skH(id+1.7),skH(id+3.1),skH(id+5.3))*0.6+0.2;float b=pow((hh-0.84)/0.16,3.0);s=b*smoothstep(0.17,0.0,length(f-o))*(0.7+0.3*sin(uSkyT*(2.0+3.0*hh)+hh*90.0));}\n'+
      '  float mw=band*smoothstep(0.35,0.85,skN(cel*7.0)*0.6+skN(cel*19.0)*0.4)*0.05;\n'+
      '  diffuseColor.rgb+=(s*vec3(1.0,0.96,0.9)*1.6+mw*vec3(0.7,0.76,0.95))*uStars*uSunVis*smoothstep(0.0,0.12,sd.y);\n'+
      '  if(uMetT>0.0){vec3 ab=uMetB-uMetA;float q=clamp(dot(sd-uMetA,ab)/dot(ab,ab),0.0,uMetT),d=length(sd-uMetA-ab*q),tl=q/uMetT;\n'+
      '    diffuseColor.rgb+=vec3(1.0,0.95,0.85)*2.5*smoothstep(0.0016,0.0,d)*tl*tl*(1.0-smoothstep(0.75,1.0,uMetT))*uStars*uSunVis;}}\n'+
      // the moon: a disc lit on the side toward the sun, so it shows its real phase, with a faint glow round it
      'float cm=dot(sd,uMoon);if(uMoonV>0.001&&cm>0.99){const float R=0.0095;vec3 o=sd-uMoon*cm;float r=length(o)/R;\n'+
      '  diffuseColor.rgb+=vec3(0.55,0.6,0.7)*0.05*uMoonV*pow(max(0.0,(cm-0.99)/0.01),40.0)*uSunVis*up;\n'+
      '  if(r<1.0){vec3 n=o/R-uMoon*sqrt(1.0-r*r);float lit=smoothstep(-0.06,0.1,dot(n,uSun));float mare=0.82+0.18*skN(o/R*3.0+4.0);\n'+
      '    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.0,0.97,0.9)*(0.03+1.4*lit*mare)+diffuseColor.rgb*0.4,smoothstep(1.0,0.9,r)*uMoonV*uSunVis*up);}}\n'+
      // northern lights: green curtains low in the north (north is -z) that drift and ripple, violet toward their tops
      'if(uAur>0.001&&sd.y>0.04){float na=atan(sd.x,-sd.z),el=sd.y,t=uSkyT;\n'+
      '  float cu=skN(vec3(na*5.0+t*0.021,el*2.2-t*0.008,t*0.017))*0.62+skN(vec3(na*13.0-t*0.03,el*6.0,t*0.04+7.0))*0.38;\n'+
      '  float ray=0.55+0.45*skN(vec3(na*70.0+cu*6.0,el*3.0,t*0.23));\n'+
      '  float a=smoothstep(0.46,0.74,cu)*smoothstep(0.06,0.17,el)*smoothstep(0.66,0.22,el)*exp(-na*na*0.75)*ray;\n'+
      '  diffuseColor.rgb+=mix(vec3(0.12,1.0,0.42),vec3(0.5,0.22,0.85),smoothstep(0.22,0.55,el))*a*0.42*uAur*uSunVis;}\n'+
      // the town's lights in the air above it, seen from across the water
      'if(uTownG.z>0.0005){float ta=max(0.0,dot(normalize(sd.xz+1e-5),uTownG.xy));\n'+
      '  diffuseColor.rgb+=vec3(1.0,0.6,0.28)*(pow(ta,5.0)*0.8+0.2*ta)*exp(-max(sd.y,0.0)*8.0)*uTownG.z;}\n'+
      'diffuseColor.rgb*=1.0-0.25*smoothstep(0.0,-0.08,sd.y);')};
  const m=new THREE.Mesh(g,mat);
  m.renderOrder=-1;scene.add(m);return m;
})();

const camera=new THREE.PerspectiveCamera(60,1,0.05,2400);
// warm sun as the key, a cooler and much dimmer sky fill, so shade reads blue-grey and lit faces stand out
scene.add(new THREE.HemisphereLight(0xb8d0ea,0x5b5a3c,0.5*LI));
const sun=new THREE.DirectionalLight(0xfff0dc,1.6*LI);
sun.castShadow=true; sun.shadow.mapSize.set(PHONE?1024:2048,PHONE?1024:2048);
// the shadow box's half width is the Graphics setting shR (gfx.js); the sun sits SUN_D m back so tall things at its edges still cast
const SUN_D=80;Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:SUN_D+90});
sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.02;
scene.add(sun); scene.add(sun.target);
// far shadows (gfx.js csm, High and Ultra): a second sun that gives no light (intensity 0) and only casts, into a coarser
// map spread wide round you and ahead of the camera, so hills, cliffs, buildings and trees past the near map still throw
// shadows. Lit materials take the near map where it reaches and fade into this one past its edges (the cascade patch
// above, csmFar); it must come after the sun in the scene, so it is the second directional light the shaders see.
// sunFarTick moves it and draws its map again every few frames
const sunFar=new THREE.DirectionalLight(0xffffff,0);sunFar.castShadow=false;sunFar.visible=false;
Object.assign(sunFar.shadow.camera,{left:-160,right:160,top:160,bottom:-160,near:1,far:840});
sunFar.shadow.bias=-0.0005;sunFar.shadow.normalBias=0.15;sunFar.shadow.autoUpdate=false;
scene.add(sunFar);scene.add(sunFar.target);
// the near map: pushed ahead of the camera by a share of its width (TU.shAhead; what is behind the camera is never seen,
// so its texels go where you look) and held to its own texel grid, so shadow edges stand still as you move instead of
// crawling. sun.target is where the near map is meant to be (main.js, editor.js put it at you); this moves it each frame
const sunNearV=new THREE.Vector3(),sunNearX=new THREE.Vector3(),sunNearY=new THREE.Vector3();
function sunSnap(p,R,n,X,Y,D){D=D||LIGHT_DIR;X.set(0,1,0).cross(D).normalize();Y.copy(D).cross(X);
  const t=2*R/n,ax=p.dot(X),ay=p.dot(Y);p.addScaledVector(X,Math.round(ax/t)*t-ax).addScaledVector(Y,Math.round(ay/t)*t-ay)}
// held still for the kept shadow of the still world (shc, shadowproxy.js): the map stays where it was until where it is
// wanted has moved TU.shHold m (or the sun turned TU.shTurn degrees), and reaches that much wider so you never run out
// of it ahead; its picture of the buildings, trees and ground can then be kept from frame to frame. 0 follows every frame
const sunHold={p:new THREE.Vector3(),d:new THREE.Vector3(),on:false};
function sunNearTick(){if(!sun.castShadow)return;const p=sun.target.position,H=renderer.xr.isPresenting?0:TU.shHold||0,sc=sun.shadow.camera,R=gfxCur.shR+H;
  if(sc.right!==R){sc.left=sc.bottom=-R;sc.right=sc.top=R;sc.updateProjectionMatrix()}
  camera.getWorldDirection(sunNearV);sunNearV.y=0;if(sunNearV.lengthSq()>1e-6)sunNearV.normalize();
  p.addScaledVector(sunNearV,gfxCur.shR*TU.shAhead);let D=LIGHT_DIR;
  if(H>0){if(!sunHold.on||sunHold.p.distanceTo(p)>H||sunHold.d.angleTo(LIGHT_DIR)>TU.shTurn*Math.PI/180){sunHold.p.copy(p);sunHold.d.copy(LIGHT_DIR);sunHold.on=true}
    p.copy(sunHold.p);D=sunHold.d}else sunHold.on=false;
  sunSnap(p,R,sun.shadow.mapSize.x,sunNearX,sunNearY,D);
  sun.position.copy(p).addScaledVector(D,SUN_D);sun.updateMatrixWorld();sun.target.updateMatrixWorld()}
const sunFarC=new THREE.Vector3(),sunFarW=new THREE.Vector3(),sunFarH=new THREE.Vector3(1e9,0,1e9),sunFarV=new THREE.Vector3(),sunFarX=new THREE.Vector3(),sunFarY=new THREE.Vector3(),sunFarL=new THREE.Vector3();let sunFarN=0,sunFarScanT=0;
// small instanced things (grass, tufts, pebbles: under 6 ft across) cast into the near map only; in the far one they
// would be a few texels and cost as much as the rest of it. Looked for every 3 s, as scattering adds more
// (and a small part that is not instanced, v495: marked farSm, and shadowproxy.js's draw hook leaves it out of the far
// map. Not people or animals, skinned: their shadows are looked at)
function sunFarSmall(o){if(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o.castShadow&&o.userData.farSm===undefined&&o.geometry){const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();
    const e=o.matrixWorld.elements,s=Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10]));o.userData.farSm=g.boundingSphere.radius*s<1.2?1:0;return}
  if(o.userData.csmSm||!o.isInstancedMesh||!o.castShadow)return;const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();
  o.userData.csmSm=1;if(g.boundingSphere.radius>=1)return;const b=o.onBeforeShadow,a=o.onAfterShadow;
  o.onBeforeShadow=function(r,ob,c,sc,ge,dm,gr){if(sc===sunFar.shadow.camera){this.userData.csmN=this.count;this.count=0}else b.call(this,r,ob,c,sc,ge,dm,gr)};
  o.onAfterShadow=function(r,ob,c,sc,ge,dm,gr){if(sc===sunFar.shadow.camera)this.count=this.userData.csmN;else a.call(this,r,ob,c,sc,ge,dm,gr)}}
function sunFarTick(){if(!sunFar.visible)return;
  const now=performance.now();if(now>sunFarScanT){sunFarScanT=now+3000;scene.traverse(sunFarSmall)}
  // (the sun as the near map holds it, so the two maps' shadows fall the same way and the far one too is drawn again
  // for the sun only when the near one is: every TU.shTurn degrees, not each tenth of a degree, about every second)
  const D=sunHold.on?sunHold.d:LIGHT_DIR,fc=sunFar.shadow.camera,R=fc.right,turn=sunFarL.distanceToSquared(D)>4e-6;
  // the middle: where the near map is, pushed ahead along the camera's view, where most of what you see lies
  camera.getWorldDirection(sunFarV);sunFarV.y=0;if(sunFarV.lengthSq()>1e-6)sunFarV.normalize();
  sunFarW.copy(sun.target.position).addScaledVector(sunFarV,R*0.45);
  // (drawn again when that middle has moved an eighth of its reach from where the map sits, as on a turn or a long
  // walk, when the sun has turned, or every TU.csmEvery frames for what moves far off. It was every third frame
  // whatever happened, v495: in town 835 draws each time, more than the picture itself, and the every-third-frame
  // jolt that held Main Street to 44 FPS in the owner's v494 tour run)
  const drift=sunFarW.distanceToSquared(sunFarH)>R*R*0.0156;
  if(!turn&&!drift&&++sunFarN<TU.csmEvery)return;sunFarN=0;sunFarL.copy(D);sunFarH.copy(sunFarW);
  sunFarC.copy(sunFarW);
  // held to the map's own texel grid (the shadow camera's sideways and up axes), so its edges don't crawl as you move
  sunSnap(sunFarC,R,sunFar.shadow.mapSize.x,sunFarX,sunFarY,D);
  sunFar.target.position.copy(sunFarC);sunFar.position.copy(sunFarC).addScaledVector(D,fc.far/2);
  sunFar.updateMatrixWorld();sunFar.target.updateMatrixWorld();sunFar.shadow.needsUpdate=true}
// sky reflections: the dome over a dull ground, caught into a small cube map for glass, paint, chrome and water; daynight.js
// catches it again as the sky changes (skyEnvUpdate), from a scene of its own that holds only the dome and the ground
const skyEnvRT=new THREE.WebGLCubeRenderTarget(64,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),skyEnv=skyEnvRT.texture;
const skyEnvScene=new THREE.Scene(),skyEnvCam=new THREE.CubeCamera(1,2000,skyEnvRT),skyEnvGnd=new THREE.MeshBasicMaterial({color:0x4a4a32,fog:false,toneMapped:false});
{const gnd=new THREE.Mesh(new THREE.CircleGeometry(900,24).rotateX(-Math.PI/2),skyEnvGnd);gnd.position.y=-12;skyEnvScene.add(gnd,new THREE.Mesh(sky.geometry,sky.material))}
// k: how bright the ground under the sky is (1 by day)
// skyEnvTint: the light the ground under it takes from the sun (Ultra's sky lighting, post.js; white otherwise)
const skyEnvTint=new THREE.Color(1,1,1);let skyEnvK=1;
// three.js makes its blurred copy of the cube (PMREM) the first time a shiny material is drawn after the cube changes,
// in the middle of drawing the frame. In a headset that frame is drawn eye by eye, and the copy's own renders switch the
// render target and viewport between the eyes' draws, so the rest of that eye drew wrong for a frame: the screen
// flashed, whenever the sky had moved enough to be caught again (every few minutes, at no time you could see coming).
// skyEnvBake makes the copy at once instead, by drawing one shiny speck into a 1 px target with the headset off
const skyEnvBakeS=new THREE.Scene(),skyEnvBakeC=new THREE.PerspectiveCamera(),skyEnvBakeRT=new THREE.WebGLRenderTarget(1,1);
{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshStandardMaterial({envMap:skyEnv}));m.position.z=-2;skyEnvBakeS.add(m,skyEnvBakeC)}
function skyEnvBake(){const xr=renderer.xr.enabled,t=renderer.getRenderTarget(),f=renderer.getActiveCubeFace(),l=renderer.getActiveMipmapLevel();
  renderer.xr.enabled=false;renderer.setRenderTarget(skyEnvBakeRT);renderer.render(skyEnvBakeS,skyEnvBakeC);renderer.setRenderTarget(t,f,l);renderer.xr.enabled=xr}
function skyEnvUpdate(k){skyEnvK=k;if(!skyEnvPre.ok){skyEnvPre();return}
  skyEnvGnd.color.setHex(0x4a4a32).multiplyScalar(k).multiply(skyEnvTint);skyEnvScene.background=scene.background;skyEnvCam.update(renderer,skyEnvScene);skyEnv.needsPMREMUpdate=true;skyEnvBake()}
// (v626) the sky's first picture waits for its shaders, built in the background. Made here at once, as it was, the page
// sat in this file until the card had built the six shaders it takes (the sky, the ground under it, three.js's three
// for the blurred copy, the speck): nothing on a new window, where Chrome has them kept, but 8 to 13 s on every reload
// on the owner's PC, where it builds them again one at a time (the v625 test: the page idle in getProgramInfoLog for
// 8.3 s of an 8.8 s block). Now they are asked for without waiting (compileAsync, into the kinds of target they will
// draw to, so they are the same shaders), the other scripts run on meanwhile, and the picture is made when they are
// ready, or after 15 s whatever. three.js's own blur shaders are reached through a generator of our own, kept until
// the first picture is made so the shaders it asked for are not thrown away
function skyEnvPre(){if(skyEnvPre.on)return;skyEnvPre.on=1;const gen=skyEnvPre.gen=(skyEnvPre.gen||0)+1;const t0=performance.now(),n0=renderer.info.programs?renderer.info.programs.length:0;
  const t=renderer.getRenderTarget(),f=renderer.getActiveCubeFace(),l=renderer.getActiveMipmapLevel(),ps=[];let g=null,rt=null;
  try{skyEnvScene.background=scene.background;renderer.setRenderTarget(skyEnvRT,0);ps.push(renderer.compileAsync(skyEnvScene,skyEnvCam.children[0]));
    g=new THREE.PMREMGenerator(renderer);g._setSize(skyEnvRT.width);rt=skyEnvPre.rt=g._allocateTargets();renderer.setRenderTarget(rt);
    if(!g._cubemapMaterial)g.compileCubemapShader();const cam=new THREE.OrthographicCamera();
    // (v629) on three.js's own plane, with its position: an empty geometry made other shaders (no position attribute),
    // never used, and the real two were built at the first picture (the owner's v628 test, row 759: 1.7 to 4.2 s)
    const pg=g._lodMeshes&&g._lodMeshes[0]?g._lodMeshes[0].geometry:new THREE.PlaneGeometry(1,1);
    for(const m of [g._cubemapMaterial,g._blurMaterial,g._ggxMaterial])if(m)ps.push(renderer.compileAsync(new THREE.Mesh(pg,m),cam));
    // (v627) the speck is asked for with our own blurred target standing in for the sky's cube: the same kind and size,
    // so the same shader. Asked for with the cube itself, three.js made the blurred copy right then to learn its size,
    // drawing with the three blur shaders before they were built, and the page waited 5.5 to 8.3 s in this file on every
    // reload on the owner's PC (v626 tests, rows 732 and 740: getProgramInfoLog under this compileAsync)
    const sp=skyEnvBakeS.children[0].material;sp.envMap=rt.texture;
    try{renderer.setRenderTarget(skyEnvBakeRT);ps.push(renderer.compileAsync(skyEnvBakeS,skyEnvBakeC))}finally{sp.envMap=skyEnv}}
  catch(e){console.warn('sky shaders ahead:',e)}
  try{renderer.setRenderTarget(t,f,l)}catch(e){}
  let done=false;const go=how=>{if(done)return;done=true;if(gen!==skyEnvPre.gen){setTimeout(()=>{try{if(rt)rt.dispose();if(g)g.dispose()}catch(e){}},2000);return}const n1=renderer.info.programs?renderer.info.programs.length:0;skyEnvPre.ok=true;
    try{skyEnvUpdate(skyEnvK)}catch(e){console.warn(e)}
    try{pfMark('Sky shaders built ahead',t0,`${how} · shaders ${n0} to ${n1}, ${renderer.info.programs.length} once the sky's picture was made`)}catch(e){}
    setTimeout(()=>{try{if(rt&&!rt.lent)rt.dispose();if(g)g.dispose()}catch(e){}},2000)};
  Promise.all(ps.map(p=>p&&p.catch?p.catch(()=>{}):p)).then(()=>go('ready'));setTimeout(()=>go('time up'),15000)}
skyEnvUpdate(1);
// the map's size in pixels a side: 64, or 256 for Ultra's sky lighting (post.js), sharp enough to show the clouds in
// paint and glass. The cube keeps its texture object (every material holds it); its GPU copies are made again. three.js
// keeps the blurred copy it makes for physically based materials (PMREM) and fills it again when the cube is caught,
// whatever its size: one that no longer fits the cube is thrown away here and a new one made
{const P=THREE.PMREMGenerator.prototype,f=P._fromTexture;
// (v628) until the sky's first picture is made (skyEnvPre), a shiny material made ready before then (the townsfolk, as
// they load) is given skyEnvPre's own target of the right kind and size, still blank, as the sky's blurred copy: asked
// for the real one, three.js made it on the spot with blur shaders not yet built, 5.5 to 11 s idle in this function on
// every v627 reload on the owner's PC (rows 742-752). The first picture fills that same target, which three.js then keeps
  P._fromTexture=function(e,t){if(!t&&e===skyEnv&&!skyEnvPre.ok&&skyEnvPre.rt&&!skyEnvPre.rt.lent){const r=skyEnvPre.rt;r.lent=1;return r}
    if(t&&e.isCubeTexture&&e.image[0]&&t.height!==4*Math.pow(2,Math.floor(Math.log2(e.image[0].width)))){t.dispose();t=null}
    // (a target lent above is filled by a generator that never made its own: its working targets and blur meshes first)
    if(t&&e.isCubeTexture&&e.image[0]&&(!this._pingPongRenderTarget||this._pingPongRenderTarget.height!==t.height)){this._setSize(e.image[0].width);this._allocateTargets().dispose()}
    return f.call(this,e,t)}}
// (v627) a size changed while the first picture still waits for its shaders (Ultra's sky lighting chosen at the start)
// asks again for the new size's, so that picture is not made with shaders built on the spot
function skyEnvSize(n){if(skyEnvRT.width===n)return;skyEnv.image[0].width=skyEnv.image[0].height=n;skyEnvRT.width=skyEnvRT.height=n;
  skyEnvRT.viewport.set(0,0,n,n);skyEnvRT.scissor.set(0,0,n,n);skyEnvRT.dispose();skyEnv.dispose();if(skyEnvPre.on&&!skyEnvPre.ok)skyEnvPre.on=0;skyEnvUpdate(skyEnvK)}
// straight-up normals for flat-shaded ground: lighting takes its slope from the faces, but the shadow lookup needs a
// real normal (an all-zero one gives no shadow at all)
function upNormals(n){const a=new Float32Array(n);for(let i=1;i<n;i+=3)a[i]=1;return a}
const M=(c,o)=>new THREE.MeshPhongMaterial(Object.assign({color:c,flatShading:true,shininess:6,specular:0x111111},o||{}));

// ---------- reading a picture back from the graphics card without waiting for it ----------
// three's readRenderTargetPixelsAsync asks "done yet?" with clientWaitSync and its flush flag; on the owner's PC (Chrome
// through Direct3D) that call itself sat 0.6 to 6.9 s on Main Street at night (v592 tour, "probe (three.core.js)"): the
// flush hands the card everything queued and waits on it. This asks with getSyncParameter instead, which never flushes
// or waits (the frame's own end sends the work), and gives up after 4 s. Same arguments and promise as three's
// (the last argument names the read: the wait is a function of that name, so a tour's list of long scripts says which read it was)
function glReadAsync(rt,x,y,w,h,buf,tag){const gl=renderer.getContext(),nm='read_'+(tag||'picture');
  if(!gl.fenceSync)return renderer.readRenderTargetPixelsAsync(rt,x,y,w,h,buf);
  const was=renderer.getRenderTarget(),pb=gl.createBuffer(),fl=buf instanceof Float32Array;
  renderer.setRenderTarget(rt);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pb);gl.bufferData(gl.PIXEL_PACK_BUFFER,buf.byteLength,gl.STREAM_READ);
  gl.readPixels(x,y,w,h,gl.RGBA,fl?gl.FLOAT:gl.UNSIGNED_BYTE,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);renderer.setRenderTarget(was);
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),t0=performance.now();
  return new Promise((ok,no)=>{const end=e=>{gl.deleteSync(sync);if(e){gl.deleteBuffer(pb);no(e);return}
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pb);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,buf);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.deleteBuffer(pb);ok(buf)};
    const poll={[nm]:()=>{if(gl.isContextLost())return end(new Error('lost'));
      if(gl.getSyncParameter(sync,gl.SYNC_STATUS)===gl.SIGNALED)return end();
      if(performance.now()-t0>4000)return end(new Error('late'));setTimeout(poll,16)}}[nm];
    setTimeout(poll,16)})}

// still things cost nothing in the engine's every-frame walk (item 162): three.js recomposes each object's matrix from its
// position, turn and size and multiplies it into the world, for every object, at every draw of the scene (9,000 objects
// and more, nearly all of them never moving). Here an object is recomposed only when one of those numbers, or its matrix
// (set by hand), differs from what was last composed; the result is the same matrices. ?mw=0 gives three's own walk
const MW={on:!/[?&]mw=0/.test(location.search)},MW_OWN=THREE.Object3D.prototype.updateMatrixWorld;
// (the every-frame walk itself is sleep.js slpWorld, which stops at hidden things; it places each thing through mwLocal too.
// v601 patched only three's own walk, which the frame does not use: the saving was not in play until v602)
function mwLocal(o){if(!MW.on){o.updateMatrix();return}const p=o.position,q=o.quaternion,s=o.scale,e=o.matrix.elements;let c=o._mw;
  if(c===undefined)c=o._mw=[NaN,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
  if(c[0]!==p.x||c[1]!==p.y||c[2]!==p.z||c[3]!==q.x||c[4]!==q.y||c[5]!==q.z||c[6]!==q.w||c[7]!==s.x||c[8]!==s.y||c[9]!==s.z||
     c[10]!==e[0]||c[11]!==e[5]||c[12]!==e[10]||c[13]!==e[12]||c[14]!==e[13]||c[15]!==e[14]){
    o.updateMatrix();c[0]=p.x;c[1]=p.y;c[2]=p.z;c[3]=q.x;c[4]=q.y;c[5]=q.z;c[6]=q.w;c[7]=s.x;c[8]=s.y;c[9]=s.z;
    c[10]=e[0];c[11]=e[5];c[12]=e[10];c[13]=e[12];c[14]=e[13];c[15]=e[14]}}
THREE.Object3D.prototype.updateMatrixWorld=function(force){
  if(this.matrixAutoUpdate)mwLocal(this);
  if(this.matrixWorldNeedsUpdate||force){
    if(this.matrixWorldAutoUpdate===true){if(this.parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)}
    this.matrixWorldNeedsUpdate=false;force=true}
  const ch=this.children;for(let i=0,l=ch.length;i<l;i++)ch[i].updateMatrixWorld(force)};
