// Corley's Island: the trees, and the fallen logs and stumps of the woods. Five species built from bark tubes
// and photo foliage cards (the leaf sprays, pine sprigs, spruce branch and bark from CC0 ambientCG and Poly Haven
// scans, made by tools/trees_scan.py): a spruce and a red pine (the map editor's "pine"), and an oak, a sugar maple and a
// birch clump (its "leafy"). Which species a tree is comes from where it stands (treeSpecies), so saves and maps keep
// their {t:'pine'|'leafy'} shape. Every island hands its trees in as a group (treeGroup) and they all share one set of
// instance meshes: each species has a full-detail model (about 2,500 to 4,500 triangles) for the trees within the
// Graphics setting's tree distance (treeNearR), a light one (a few hundred) beyond, and a far one (a few dozen) past
// treeFarR; none past the haze. Re-sorted as the camera moves.
// Shadows come from a solid hull per species (the meshes in treeIMs, never drawn; shadowproxy.js casts the near ones),
// which maps.js also reads for the minimap. The leaves are grey in the texture and take each tree's tint (TREE_LT, by species).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const treeIMs=[];
// the editor trees' tints: pines (near white, slight shifts) and leaf trees (autumn golds and oranges to greens), by c
const ASSET_PT=[[1,1,1],[0.85,0.95,1.06],[1.08,1.04,0.82],[0.92,0.98,0.9]],ASSET_LT=[[0.98,0.78,0.26],[0.93,0.52,0.2],[0.56,0.64,0.3],[0.78,0.32,0.18],[0.46,0.6,0.28],[0.95,0.85,0.4]];
// what each leaf tree's tint c (0 to 5, as ASSET_LT picks it in the editor) is in its own species' autumn: the greens
// stay at 2 and 4 (a tree still in full summer leaf), the others turn as that species does: the oak bronze, orange-brown,
// rust and tan, the sugar maple orange-red, scarlet, deep red and amber, the birch yellow, gold and yellow-green
const TREE_LT={oak:[[0.86,0.56,0.24],[0.86,0.44,0.16],[0.4,0.52,0.2],[0.66,0.3,0.13],[0.33,0.5,0.19],[0.88,0.66,0.34]],
  maple:[[1.0,0.42,0.13],[0.92,0.2,0.09],[0.38,0.55,0.18],[0.66,0.1,0.07],[0.31,0.5,0.18],[1.0,0.62,0.16]],
  birch:[[1.02,0.86,0.26],[1.0,0.72,0.18],[0.72,0.78,0.28],[0.94,0.64,0.16],[0.46,0.62,0.22],[1.04,0.94,0.42]]};
// a leaf tree's tint: species index k, tint c, brightness v
function treeLeafTint(k,c,v){const p=TREE_LT[TREE_SP[k].id][(c|0)%6];return[p[0]*v,p[1]*v,p[2]*v]}
// the atlas boxes of textures/tree_leaves.jpg as [u0, v0, u1, v1] (v up); tools/trees_tex.py BOX has them in pixels
// (leaves is the maple spray, which the undergrowth uses too; a broadleaf's o.fol picks its spray)
const FOL_UV={spruce:[0,0,0.15625,1],leaves:[0.15625,0.5,0.40625,1],needles:[0.15625,0,0.40625,0.5],oak:[0.5,0.5,0.75,1],birch:[0.5,0,0.75,0.5]};
// full-detail distance (m), set by the Graphics setting (gfx.js); the breeze clock for the sway
let treeNearR=PHONE?40:140,treeLodX=1e9,treeLodZ=1e9,treeLodDirty=true;
const treeWindU={value:0},treeSwayU={value:1};
const treeTex=(()=>{const L=new THREE.TextureLoader(),T=(n,wrap)=>{const t=L.load(`textures/${n}.jpg`);if(wrap)t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t};
  // read as they are, like the game's other textures (no sRGB decode), so they sit with the rest of the scene
  return{bark:T('tree_bark',1),birch:T('tree_birch',1),pbark:T('tree_pbark',1),end:T('tree_end'),fol:T('tree_leaves'),folA:T('tree_leaves_a'),barkN:null,birchN:null,pbarkN:null}})();
// the breeze: the whole plant leans downwind and the leaf cards flutter, more the higher above base (m) they are (the
// wood leans with them). treeGustU (1 calm, up to 3 in a storm) and treeWDU, the wind's way (x, z), follow the
// weather's wind (rain.js) in treesTick; lean scales the lean and fl the flutter
const treeGlowU={value:1},treeGustU={value:1},treeWDU={value:new THREE.Vector2(0.8,0.6)},treeSunV={value:new THREE.Vector3(0,1,0)};
// the grass and the field clumps follow the same wind (scenery.js, turf.js, mower.js): uWD its way, uWS how hard (1 a
// light breeze; wind.js sets it from the day's wind)
const WIND_U={uWD:treeWDU,uWS:{value:1}};
function windPatch(sh){Object.assign(sh.uniforms,WIND_U);sh.vertexShader='uniform vec2 uWD;\nuniform float uWS;\n'+sh.vertexShader}
const TREE_A2C=true; // WebGL 2 only (since r163)
function treeSwayShader(mat,flutter,base,lean,fl){base=base===undefined?1:base;lean=lean||1;fl=fl||0.03;
  mat.customProgramCacheKey=()=>`sway${flutter?1:0}|${base}|${lean}|${fl}`;
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uWind:treeWindU,uDayK:dayKU,uSway:treeSwayU,uGust:treeGustU,uWD:treeWDU,uSunV:treeSunV,uSunVis:skySunVis,uGlow:treeGlowU});
  const f=n=>n.toFixed(4);
  sh.vertexShader='uniform float uWind;\nuniform float uSway;\nuniform float uGust;\nuniform vec2 uWD;\nvarying vec3 vLfV;\n'+(flutter?'attribute float iBare;\nvarying float vBare;\n':'')+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>${flutter?'\nvBare=iBare;':''}
#ifdef USE_INSTANCING
  // the wind's way in the plant's own (turned) frame, so every plant leans the same way on the ground
  vec3 twW=vec3(uWD.x,0.0,uWD.y),twL=normalize(vec3(dot(instanceMatrix[0].xyz,twW),dot(instanceMatrix[1].xyz,twW),dot(instanceMatrix[2].xyz,twW))+1e-5);
  float twPh=uWind+dot(instanceMatrix[3].xz,vec2(0.37,0.23)),twH=max(transformed.y-${f(base)},0.0)*uSway;
  float twG=uGust*(0.75+0.25*sin(twPh*0.31+1.7)),twA=(sin(twPh*1.3)+0.4*sin(twPh*2.9)+0.5*twG)*0.0028*${f(lean)}*twH*twH*twG;
  transformed.x+=twA*twL.x+cos(twPh*1.1)*0.002*${f(lean)}*twH*twH*twL.z;transformed.z+=twA*twL.z-cos(twPh*1.1)*0.002*${f(lean)}*twH*twH*twL.x;
  ${flutter?`transformed.xyz+=uSway*${f(fl)}*twG*min(twH,1.0)*vec3(sin(twPh*4.3+position.x*2.1+position.y*1.3),0.5*sin(twPh*5.1+position.y*1.9),sin(twPh*3.9+position.z*2.3));`:''}
#endif`).replace('#include <project_vertex>','#include <project_vertex>\nvLfV=-mvPosition.xyz;');
  if(!flutter)return;
  // light through the leaves: a little of their own colour always glows, so a crown against the sky isn't a black
  // cut-out, and much more where the sun is behind them (looking toward it through the leaves)
  sh.fragmentShader='uniform float uDayK;\nuniform float uGlow;\nuniform vec3 uSunV;\nuniform float uSunVis;\nvarying vec3 vLfV;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  totalEmissiveRadiance+=diffuseColor.rgb*uDayK*(0.18+0.75*uGlow*uSunVis*pow(max(dot(normalize(-vLfV),uSunV),0.0),4.0));`);
  // soft leaf edges: with antialiasing the edge's alpha becomes coverage, sharpened to about a pixel so it neither
  // shimmers nor smears (WebGL 2; elsewhere the plain cut-out)
  // the season (season.js, iBare per tree, 0 in full leaf): the leaves fall away in patches and what is left goes
  // grey-brown, till a bare tree is only its wood (the light and far models keep a thin twiggy haze instead, as bare
  // crowns read from a distance)
  sh.fragmentShader='varying float vBare;\nfloat tbH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n'+sh.fragmentShader.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
#ifdef USE_MAP
  if(vBare>0.001){vec2 bq=vMapUv*vec2(46.0,23.0),bi=floor(bq),bf=fract(bq);bf=bf*bf*(3.0-2.0*bf);
    float bn=mix(mix(tbH(bi),tbH(bi+vec2(1.0,0.0)),bf.x),mix(tbH(bi+vec2(0.0,1.0)),tbH(bi+1.0),bf.x),bf.y);
    diffuseColor.a*=clamp((bn-vBare)*6.0+0.5,0.0,1.0);
    float bg=dot(diffuseColor.rgb,vec3(0.3,0.59,0.11));
    // (close by, what still hangs on is dry tan leaves, not twigs: grey they were near black in full sun)
    float nr=1.0-smoothstep(10.0,40.0,length(vLfV));diffuseColor.rgb=mix(diffuseColor.rgb,bg*mix(vec3(0.98,0.86,0.74),vec3(2.7,1.95,1.25),nr),smoothstep(0.35,0.9,vBare));}
#endif`);
  // and the leaves right at the eye fade out (gone within 3 ft, whole from 8 ft): walking under a low street
  // tree they filled the view as big black shapes
  const near='diffuseColor.a*=smoothstep(1.0,2.4,length(vLfV));\n';
  sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>',(TREE_A2C?'diffuseColor.a=clamp((diffuseColor.a-0.45)/max(fwidth(diffuseColor.a)*1.4,1e-4)+0.5,0.0,1.0);\n':'')+near+'#include <alphatest_fragment>')}}
// the leaf material: the photo cards, cut out on the sharpened edge (real alpha to coverage, which three.js has applied
// since r163, leaves the crowns see-through); base, lean and flutter as
// treeSwayShader takes them (the undergrowth has its own, brush.js)
function treeFolMat(base,lean,fl){const m=new THREE.MeshLambertMaterial({map:treeTex.fol,alphaMap:treeTex.folA,alphaTest:TREE_A2C?0.02:0.45,
  vertexColors:true});treeSwayShader(m,true,base,lean,fl);return m}
const treeMats=(()=>{
  const wood=map=>{const m=new THREE.MeshPhongMaterial({map,shininess:4,specular:0x080808});treeSwayShader(m,false);return m};
  const fol=treeFolMat(1,1,0.03);
  return{bark:wood(treeTex.bark),birch:wood(treeTex.birch),pbark:wood(treeTex.pbark),fol}})();
// bark relief on High graphics (the pbr setting), its normal map fetched the first time; the deadwood's shadows and
// the boulders' relief (scenery.js) too
function treePbr(on){dwShadows(on);if(typeof rockPbr==='function')rockPbr(on);for(const [k,n] of [['bark','tree_bark_n'],['birch','tree_birch_n'],['pbark','tree_pbark_n']]){const m=treeMats[k];
  if(on&&!treeTex[k+'N']){const t=new THREE.TextureLoader().load(`textures/${n}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;treeTex[k+'N']=t}
  const want=on?treeTex[k+'N']:null;if(m.normalMap!==want){m.normalMap=want;m.normalScale.set(1.2,1.2);m.needsUpdate=true}}}

// ---------- building a model ----------
// a model is two parts: wood (bark tubes) and foliage (double-faced cards with their own normals and shade)
function treeKit(seed){let sd=seed;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
  const W={p:[],n:[],u:[],i:[]},F={p:[],n:[],u:[],c:[],i:[]},V=THREE.Vector3;
  // a bark tube through pts (Vector3s) with radii rs; bark repeats about every 0.55 m
  function tube(pts,rs,seg,uRep){const b=W.p.length/3,up=new V(0,1,0);let N=null,len=0;uRep=uRep||Math.max(1,Math.round(rs[0]*2*Math.PI/0.55));
    for(let k=0;k<pts.length;k++){const T=(k<pts.length-1?pts[k+1].clone().sub(pts[k]):pts[k].clone().sub(pts[k-1])).normalize();
      if(!N){N=Math.abs(T.y)>0.9?new V(1,0,0):up.clone();N.sub(T.clone().multiplyScalar(N.dot(T))).normalize()}else{N.sub(T.clone().multiplyScalar(N.dot(T))).normalize()}
      const B=new V().crossVectors(T,N);if(k)len+=pts[k].distanceTo(pts[k-1]);
      for(let j=0;j<=seg;j++){const a=j/seg*Math.PI*2,d=N.clone().multiplyScalar(Math.cos(a)).add(B.clone().multiplyScalar(Math.sin(a)));
        W.p.push(pts[k].x+d.x*rs[k],pts[k].y+d.y*rs[k],pts[k].z+d.z*rs[k]);W.n.push(d.x,d.y,d.z);W.u.push(j/seg*uRep,len/0.55)}}
    for(let k=0;k<pts.length-1;k++)for(let j=0;j<seg;j++){const a=b+k*(seg+1)+j,c=a+seg+1;W.i.push(a,c,a+1,a+1,c,c+1)}}
  // a foliage card: from base point o along ay (length h, drooping by droop at its tip) and across ax (width w), in
  // segs steps; uv box bx, normal nrm, shade k0 at the base to k1 at the tip; both faces share the vertices
  function card(o,ax,ay,w,h,bx,nrm,k0,k1,segs,droop,tint){const b=F.p.length/3;tint=tint||[1,1,1];
    for(let s=0;s<=segs;s++){const t=s/segs,dy=droop*t*t,k=k0+(k1-k0)*t;
      for(let e=0;e<2;e++){const x=o.x+ay.x*h*t+ax.x*w*(e-0.5),y=o.y+ay.y*h*t-dy+ax.y*w*(e-0.5),z=o.z+ay.z*h*t+ax.z*w*(e-0.5);
        F.p.push(x,y,z);F.n.push(nrm.x,nrm.y,nrm.z);F.u.push(bx[0]+(bx[2]-bx[0])*e,bx[1]+(bx[3]-bx[1])*t);F.c.push(k*tint[0],k*tint[1],k*tint[2])}}
    for(let s=0;s<segs;s++){const a=b+s*2;F.i.push(a,a+1,a+2,a+1,a+3,a+2, a,a+2,a+1,a+1,a+2,a+3)}}
  // a card centred on c, turned by random angles (a leaf clump or needle tuft)
  function clump(c,size,bx,nrm,k,tint){const ay=new V(rnd()-0.5,rnd()*0.8-0.2,rnd()-0.5).normalize(),ax=new V().crossVectors(ay,new V(rnd()-0.5,rnd()-0.5,rnd()-0.5)).normalize();
    if(!isFinite(ax.x)||ax.lengthSq()<0.5)ax.set(1,0,0);
    card(c.clone().sub(ay.clone().multiplyScalar(size/2)),ax,ay,size,size,bx,nrm,k*0.9,k,1,0,tint)}
  function geo(P){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(P.n,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(P.u,2));if(P.c)g.setAttribute('color',new THREE.Float32BufferAttribute(P.c,3));g.setIndex(P.i);g.computeBoundingSphere();return g}
  return{rnd,tube,card,clump,V,done:()=>({wood:geo(W),fol:geo(F)})}}
// a bent line from a toward a + dir*len in n steps, curling by bend (a vector added along the way, growing with t^2)
function treeLine(K,a,dir,len,n,bend,wob){const P=[];for(let k=0;k<=n;k++){const t=k/n;
  P.push(a.clone().add(dir.clone().multiplyScalar(len*t)).add(bend.clone().multiplyScalar(t*t)).add(new K.V((K.rnd()-0.5)*wob,(K.rnd()-0.5)*wob*0.5,(K.rnd()-0.5)*wob).multiplyScalar(k&&k<n?1:0)))}return P}
// spruce: a straight trunk and whorls of drooping branch cards all the way down, narrowing to a leader. o (plant.js's
// growth stages): H height, R branch reach at the bottom, tr trunk radius, y0 lowest whorl, dy whorl spacing, seed
function treeSpruce(hi,o){o=o||{};const K=treeKit((hi?101:102)+(o.seed||0)),V=K.V,up=new V(0,1,0),H=o.H||8.4,g=H/8.4,R=o.R||2.0,Y0=o.y0===undefined?0.55:o.y0;
  const tp=[],tr=[];for(let k=0,n=hi?9:3;k<=n;k++){const t=k/n;tp.push(new V((K.rnd()-0.5)*0.04*t*g,H*t,(K.rnd()-0.5)*0.04*t*g));tr.push((o.tr||0.21)*(1-t)+0.025*g)}
  K.tube(tp,tr,hi?12:6);
  const dy=(hi?0.27:0.6)*(o.dy||1);
  for(let y=Y0;y<H-0.45*g;y+=dy*(0.85+0.3*K.rnd())){const f=(y-Y0)/(H-0.45*g-Y0),L=R*Math.pow(1-f,0.92)*(0.85+0.3*K.rnd())+0.3*g,nb=hi?5+Math.floor(K.rnd()*3):4,y0=K.rnd()*6.28;
    for(let b=0;b<nb;b++){const a=y0+b*6.283/nb+(K.rnd()-0.5)*0.7,d=new V(Math.cos(a),0,Math.sin(a)),p=-0.32+0.62*f+(K.rnd()-0.5)*0.15;
      const ay=d.clone().multiplyScalar(Math.cos(p)).add(up.clone().multiplyScalar(Math.sin(p))),ax=new V().crossVectors(ay,up).normalize(),au=new V().crossVectors(ax,ay);
      const nrm=d.clone().multiplyScalar(0.75).add(up.clone().multiplyScalar(0.7)).normalize(),dk=0.62+0.38*f,c=new V(d.x*0.06*g,y,d.z*0.06*g),w=L*(hi?0.44:0.62);
      K.card(c,ax,ay,w,L,FOL_UV.spruce,nrm,0.45*dk,1.0*dk,hi?3:1,L*0.2*(1-f));
      const a2=hi?1.1:1.3,ax2=ax.clone().multiplyScalar(Math.cos(a2)).add(au.clone().multiplyScalar(Math.sin(a2)));
      K.card(c,ax2,ay,w*0.85,L*0.95,FOL_UV.spruce,nrm,0.4*dk,0.92*dk,hi?3:1,L*0.2*(1-f))}}
  const lg=Math.max(g,0.3);for(let k=0;k<2;k++){const a=k*Math.PI/2,ax=new V(Math.cos(a),0,Math.sin(a));K.card(new V(0,H-0.75*lg,0),ax,up,0.42*lg,1.1*lg,FOL_UV.spruce,up,0.9,1.05,hi?2:1,0)}
  return K.done()}
// red pine: a tall clean trunk, a few dead stubs, and an open crown of upswept limbs ending in needle tufts. o (plant.js's
// growth stages): H height, cf where the crown starts (share of H), tr trunk radius, nl limbs, seed; young ones have no stubs
function treeRedPine(hi,o){o=o||{};const K=treeKit((hi?201:202)+(o.seed||0)),V=K.V,up=new V(0,1,0),H=o.H||10.2,g=H/10.2,gs=Math.pow(g,0.6),C0=H*(o.cf||0.5),lean=new V(0.25*g,0,0.1*g);
  const tp=[],tr=[];for(let k=0,n=hi?10:4;k<=n;k++){const t=k/n;tp.push(new V(lean.x*t*t+(K.rnd()-0.5)*0.05*t*g,H*t,lean.z*t*t+(K.rnd()-0.5)*0.05*t*g));tr.push((o.tr||0.25)*(1-t)*(1-0.3*t)+0.03*g)}
  K.tube(tp,tr,hi?12:6);
  const at=y=>{const t=y/H;return new V(lean.x*t*t,y,lean.z*t*t)};
  if(hi&&!o.H)for(let k=0;k<7;k++){const y=1.8+K.rnd()*(C0-2.2),a=K.rnd()*6.28,d=new V(Math.cos(a),-0.1,Math.sin(a)).normalize();K.tube(treeLine(K,at(y),d,0.25+K.rnd()*0.3,1,new V(0,0,0),0),[0.035,0.012],4,1)}
  const tuft=(c,s,n)=>{const out=c.clone().sub(at(c.y)).setY(0),nrm=out.normalize().multiplyScalar(0.7).add(up.clone().multiplyScalar(0.75)).normalize(),k=0.52+0.33*(c.y-C0)/(H-C0);
    for(let j=0;j<n;j++)K.clump(c.clone().add(new V((K.rnd()-0.5)*0.3*gs,(K.rnd()-0.5)*0.2*gs,(K.rnd()-0.5)*0.3*gs)),s*gs*(0.85+0.3*K.rnd()),FOL_UV.needles,nrm,k)};
  const nl=o.nl?(hi?o.nl:Math.ceil(o.nl*0.6)):hi?11:7;
  for(let b=0;b<nl;b++){const f=b/(nl-1),y=C0+f*(H-1.3*g-C0),a=b*2.4+K.rnd()*0.5,d=new V(Math.cos(a),0.45+0.6*f+K.rnd()*0.25,Math.sin(a)).normalize(),L=(2.3-1.3*f)*(0.85+0.3*K.rnd())*g;
    const pts=treeLine(K,at(y),d,L,hi?3:2,new V(0,0.35*g,0),0.08*g);K.tube(pts,pts.map((p,k)=>(0.075*(1-k/pts.length)+0.015)*g),hi?6:4,1);
    const tip=pts[pts.length-1];tuft(tip,1.25,hi?5:2);
    if(hi){tuft(pts[1].clone().lerp(tip,0.5),1.0,3);
      for(let s=0;s<3;s++){const sa=a+(s-1)*0.9+0.3,sd=new V(Math.cos(sa),0.5,Math.sin(sa)).normalize(),sp=pts[1].clone().lerp(tip,0.4),st=treeLine(K,sp,sd,L*0.45,2,new V(0,0.15*g,0),0.04*g);
        K.tube(st,[0.035*g,0.025*g,0.012*g],4,1);tuft(st[2],1.05,3);tuft(st[1],0.9,2)}}
    else tuft(pts[1].clone().lerp(tip,0.5),1.4,1)}
  tuft(at(H-0.3*g),1.1,hi?4:2);
  return K.done()}
// broadleaf: a trunk splitting into limbs, then branches and twigs, with leaf clumps at the twig ends and over the
// crown's shell, shaded darker inside and underneath. o: trunk height, rad base radius, crown centre cy and radii
// rx, ry, limb count and spread, fol its leaf spray (FOL_UV, the maple's by default), wob how crooked, clumps (full detail) and clump size, stems for a clump of trunks; and
// for plant.js's small growth stages: so how far apart the stems stand, tw how crooked the trunk, rmin the thinnest limb
function treeBroad(hi,o){const K=treeKit(hi?o.seed:o.seed+1),V=K.V,up=new V(0,1,0),C=new V(0,o.cy,0),ends=[];
  // the light model leaves out the twigs (their ends still place the clumps)
  const limb=(a,d,len,r0,depth)=>{if(!hi&&depth<=0){ends.push(a.clone().add(d.clone().multiplyScalar(len)));return}
    const n=hi&&r0>0.06?4:2,pts=treeLine(K,a,d,len,n,new V(d.x*0.15*len,o.lift*len,d.z*0.15*len),o.wob*len*0.15);
    K.tube(pts,pts.map((p,k)=>r0*(1-0.6*k/n)),r0>0.1?(hi?10:5):r0>0.05?(hi?6:4):(hi?4:3),1);
    const e=pts[n];if(depth<=0||r0<(o.rmin||0.03)){ends.push(e);return}
    const nc=depth>1?o.limbs-1:2+(K.rnd()<0.5?1:0);
    for(let c=0;c<nc;c++){const a=K.rnd()*6.28,s=new V(Math.cos(a),0,Math.sin(a)),nd=d.clone().add(s.multiplyScalar(o.spread)).add(up.clone().multiplyScalar(0.25)).normalize();
      limb(c===0&&depth>1?pts[n-1].clone().lerp(e,0.5):e,nd,len*(0.55+0.15*K.rnd()),r0*0.58,depth-1)}};
  for(let s=0;s<o.stems;s++){const so=o.so||0.18,sa=s*2.4+0.5,sl=o.stems>1?new V(Math.cos(sa)*0.18,1,Math.sin(sa)*0.18).normalize():up,base=new V(o.stems>1?Math.cos(sa)*so:0,0,o.stems>1?Math.sin(sa)*so:0);
    const tp=treeLine(K,base,sl,o.trunk,hi?6:2,new V(0,0,0),o.wob*0.25*(o.tw||1));K.tube(tp,tp.map((p,k)=>o.rad*(1-0.3*k/tp.length)),hi?12:6);
    const top=tp[tp.length-1];
    for(let l=0;l<o.limbs;l++){const a=l*6.283/o.limbs+s*1.1+K.rnd()*0.6,d=new V(Math.cos(a)*o.out,1,Math.sin(a)*o.out).normalize();
      limb(tp[Math.max(1,tp.length-1-(l%2))].clone().lerp(top,0.5),d,o.limbLen*(0.85+0.3*K.rnd()),o.rad*0.62,hi?3:2)}
    if(o.leader)limb(top,sl,o.limbLen*1.1,o.rad*0.5,hi?3:2)}
  const pts=ends.slice();
  for(let k=0,n=(hi?o.clumps:Math.round(o.clumps*0.22))-ends.length;k<n;k++){let x,y,z,r;do{x=K.rnd()*2-1;y=K.rnd()*2-1;z=K.rnd()*2-1;r=x*x+y*y+z*z}while(r>1||r<0.35);
    pts.push(new V(x*o.rx,o.cy+y*o.ry,z*o.rx))}
  const step=hi?1:Math.max(1,Math.round(pts.length/(o.clumps*0.22))),bx=FOL_UV[o.fol||'leaves'];
  // a shell clump mostly faces out of the crown (turned a little at random), so from outside the crown reads full; the
  // shade (vertex colour) is darker deeper in and underneath, softly, so the crown shades itself without going black
  const shade=(q,outer)=>(0.6+0.32*outer)*(0.84+0.2*Math.max(-1,Math.min(1,q.y/o.ry)));
  for(let k=0;k<pts.length;k+=step){const p=pts[k],q=p.clone().sub(C),nrm=new V(q.x/o.rx,q.y/o.ry*0.8+0.25,q.z/o.rx);const outer=Math.min(1,nrm.length());nrm.normalize();
    const kk=shade(q,outer),v=0.94+0.12*K.rnd(),tint=[v,v*(0.97+0.06*K.rnd()),v*(0.9+0.15*K.rnd())];
    for(let j=0,n=hi?4:3;j<n;j++){const c=p.clone().add(new V((K.rnd()-0.5)*0.55,(K.rnd()-0.5)*0.4,(K.rnd()-0.5)*0.55)),sz=o.size*(hi?1.15:1.8)*(0.8+0.4*K.rnd());
      if(j&1)K.clump(c,sz,bx,nrm,kk,tint);
      else{const f=nrm.clone().add(new V(K.rnd()-0.5,K.rnd()-0.5,K.rnd()-0.5).multiplyScalar(0.9)).normalize(),r=new V(K.rnd()-0.5,K.rnd()-0.5,K.rnd()-0.5),
        ax=new V().crossVectors(f,r).normalize(),ay=new V().crossVectors(ax,f).normalize();if(ay.y<0)ay.negate();
        K.card(c.clone().sub(ay.clone().multiplyScalar(sz/2)),ax,ay,sz,sz,bx,nrm,kk*0.9,kk,1,0,tint)}}}
  // the core (full model only): big darker clumps inside the crown, so no sky shows through its middle
  for(let k=0,n=hi?Math.round(o.clumps*0.16):0;k<n;k++){let x,y,z,r;do{x=K.rnd()*2-1;y=K.rnd()*2-1;z=K.rnd()*2-1;r=x*x+y*y+z*z}while(r>1);
    const q=new V(x*o.rx*0.6,y*o.ry*0.6,z*o.rx*0.6),nrm=new V(x,y*0.8+0.3,z).normalize();
    for(let j=0;j<2;j++)K.clump(C.clone().add(q),o.size*1.7,bx,nrm,shade(q,0.3)*0.85)}
  return K.done()}
const TREE_BROAD={
  oak:{fol:'oak',seed:301,trunk:2.3,rad:0.27,limbs:4,limbLen:2.6,out:1.35,spread:0.9,lift:0.05,wob:0.9,cy:4.7,rx:3.5,ry:2.3,clumps:150,size:1.35,stems:1,leader:false},
  maple:{seed:401,trunk:2.8,rad:0.22,limbs:4,limbLen:2.7,out:0.7,spread:0.6,lift:0.2,wob:0.5,cy:5.2,rx:2.8,ry:2.9,clumps:180,size:1.35,stems:1,leader:true},
  birch:{fol:'birch',seed:501,trunk:4.2,rad:0.12,limbs:3,limbLen:2.0,out:0.55,spread:0.55,lift:0.12,wob:0.35,cy:5.9,rx:1.9,ry:2.7,clumps:160,size:1.1,stems:2,leader:true}};
// the species: name, which editor kind it stands for, its wood, and its shadow hull (cone or ellipsoid, a little inside
// the foliage so the sunny side of the crown stays lit)
const TREE_SP=[
  {id:'spruce',name:'spruce',t:'pine',wood:'pbark',build:treeSpruce,hull:['cone',1.55,0.8,8.2],h:8.4},
  {id:'redpine',name:'red pine',t:'pine',wood:'pbark',build:treeRedPine,hull:['ball',1.6,1.6,7.6],h:10.2},
  {id:'oak',name:'oak',t:'leafy',wood:'bark',build:hi=>treeBroad(hi,TREE_BROAD.oak),hull:['ball',2.7,1.8,4.7],h:7.0},
  {id:'maple',name:'sugar maple',t:'leafy',wood:'bark',build:hi=>treeBroad(hi,TREE_BROAD.maple),hull:['ball',2.2,2.3,5.2],h:8.1},
  {id:'birch',name:'birch',t:'leafy',wood:'birch',build:hi=>treeBroad(hi,TREE_BROAD.birch),hull:['ball',1.4,2.1,5.9],h:8.5}];
// which species a tree at x, z is: pines are 60% spruce, leafy trees a third each
function treeSpecies(t,x,z){const w=hash(x*0.731+5.1,z*0.917-2.3);return t==='pine'?(w<0.6?0:1):w<0.36?2:w<0.7?3:4}
function treeHeight(t,x,z){return TREE_SP[treeSpecies(t,x,z)].h}
// ---------- how old and how big a tree really is ----------
// Each game species stands for a real one of the north-eastern woods, and its drawn height is a real height (the model's
// metres times the tree's size). Age comes from the species' height-for-age curve, a Chapman-Richards growth curve
// H = hmax(1 - e^(-k age))^p of the kind foresters fit to measured trees (medium ground, trees growing in the open or
// the edge of a stand); the numbers are tuned to published site-index figures (white spruce about 14 m at 50 yr,
// red pine 19 m, red oak 17 m, sugar maple 15 m, paper birch 17 m). hmax: tallest the species gets (m); life: the age
// it can reach (yr); dmax: trunk diameter at breast height (1.3 m) when that tall (cm); crown: crown spread (m) per
// cm of trunk; form: how much of a cylinder the stem fills; dens: green wood density (kg/m³)
const TREE_BIO={
  spruce:{real:'white spruce',lat:'Picea glauca',hmax:34,k:0.0150,p:1.40,life:250,dmax:60,crown:0.15,form:0.42,dens:420},
  redpine:{real:'red pine',lat:'Pinus resinosa',hmax:36,k:0.0175,p:1.30,life:300,dmax:70,crown:0.13,form:0.42,dens:450},
  oak:{real:'northern red oak',lat:'Quercus rubra',hmax:34,k:0.0140,p:1.20,life:300,dmax:85,crown:0.24,form:0.40,dens:700},
  maple:{real:'sugar maple',lat:'Acer saccharum',hmax:33,k:0.0120,p:1.25,life:350,dmax:80,crown:0.21,form:0.40,dens:650},
  birch:{real:'paper birch',lat:'Betula papyrifera',hmax:28,k:0.0300,p:1.20,life:110,dmax:50,crown:0.17,form:0.38,dens:610}};
const TREE_STAGES=['Sapling','Young','Mature','Old','Veteran'],TREE_STAGE_AT=[0.08,0.25,0.55,0.85];
const treeHeightAt=(b,age)=>b.hmax*Math.pow(1-Math.exp(-b.k*age),b.p);
const treeAgeF=(b,H)=>-Math.log(1-Math.pow(Math.min(0.985,Math.max(0.001,H/b.hmax)),1/b.p))/b.k,treeAgeAt=(b,H)=>Math.max(1,Math.round(treeAgeF(b,H)));
// the island's trees grow with the game's date: they are their drawn size on the real date, and treeAheadNow years on
// (how far ☰ Time's Date is ahead, never back; set by treeRegrow) each is as tall as its species' curve says, all of it
// scaled up together. treeGrowK: how many times taller species k, H0 metres tall today, is yr years on
const TREE_YR=365.25*86400000;let treeAheadNow=0;
function treeGrowK(k,H0,yr){if(yr<=0)return 1;const b=TREE_BIO[TREE_SP[k].id],a0=treeAgeF(b,H0);return treeHeightAt(b,a0+yr)/treeHeightAt(b,a0)}
// everything worked out for species index k at H metres tall: age (yr, also its growth rings), trunk diameter at breast
// height (cm), crown spread (m), stem wood (m³), carbon dioxide held in the whole tree (kg), growth now (cm of height a
// year), and how far through its life it is (0 to 1, and stage: an index into TREE_STAGES)
function treeVitals(k,H){const b=TREE_BIO[TREE_SP[k].id],age=treeAgeAt(b,H),D=H<1.3?0:b.dmax*Math.pow((H-1.3)/(b.hmax-1.3),0.85),
  vol=b.form*Math.PI/4*Math.pow(D/100,2)*H,life=age/b.life,st=life<TREE_STAGE_AT[0]?0:life<TREE_STAGE_AT[1]?1:life<TREE_STAGE_AT[2]?2:life<TREE_STAGE_AT[3]?3:4;
  return{age,D,H,crown:Math.max(0.4,b.crown*D),vol,co2:vol*b.dens*1.6*0.5*3.667,grow:(treeHeightAt(b,age+1)-treeHeightAt(b,age))*100,life,st}}
// a standing tree of a group (as treeEntry makes them) or an editor asset: its species index and vitals
function treeHeight0(a,k){return TREE_SP[k].h*a.s*(a.sy===undefined?treeSy(a.t,a.x,a.z):(a.sy||1))}
function treeHeightOf(a,k){const H0=treeHeight0(a,k);return H0*treeGrowK(k,H0,treeAheadNow)}
function treeSy(t,x,z){const w=hash(x*1.3+0.7,z*2.1+0.3);return t==='pine'?0.92+0.25*w:0.95+0.12*w}
function treeVitalsOf(a){const k=treeSpecies(a.t,a.x,a.z);return Object.assign({k},treeVitals(k,treeHeightOf(a,k)))}
// all the standing trees (only one group if named), added up by species: n, ages (sum, oldest, youngest), heights (sum,
// tallest), thickest trunk, crown area (m²), stem wood (m³), CO₂ (kg), and how many are at each life stage and age
// bracket (TREE_AGE_BRACKETS); T.places has each group's count and age sum, T.felled the ones lying down
const TREE_AGE_BRACKETS=[10,25,50,100];
function treeCensus(only){const sp=TREE_SP.map(()=>({n:0,age:0,old:0,young:1e9,H:0,tall:0,thick:0,area:0,vol:0,co2:0,st:[0,0,0,0,0],br:[0,0,0,0,0]})),
  T={sp,n:0,age:0,H:0,area:0,vol:0,co2:0,felled:0,places:{},st:[0,0,0,0,0],br:[0,0,0,0,0],old:null,tall:null,thick:null};
  const add=(v,P)=>{const S=sp[v.k],br=TREE_AGE_BRACKETS.findIndex(m=>v.age<m),bi=br<0?TREE_AGE_BRACKETS.length:br,ar=Math.PI*v.crown*v.crown/4;
    S.n++;S.age+=v.age;S.H+=v.H;S.area+=ar;S.vol+=v.vol;S.co2+=v.co2;S.st[v.st]++;S.br[bi]++;
    if(v.age>S.old)S.old=v.age;if(v.age<S.young)S.young=v.age;if(v.H>S.tall)S.tall=v.H;if(v.D>S.thick)S.thick=v.D;
    T.n++;T.age+=v.age;T.H+=v.H;T.area+=ar;T.vol+=v.vol;T.co2+=v.co2;T.st[v.st]++;T.br[bi]++;P.n++;P.age+=v.age;
    if(!T.old||v.age>T.old.age)T.old=v;if(!T.tall||v.H>T.tall.H)T.tall=v;if(!T.thick||v.D>T.thick.D)T.thick=v};
  for(const g in treeGroups){if(only&&g!==only)continue;const P=T.places[g]={n:0,age:0};
    for(const a of treeGroups[g]){if(treeFallen.has(treeKey(a.x,a.z))){T.felled++;continue}add(treeVitalsOf(a),P)}}
  // the ones you planted (plant.js), as tall as they are on the game's date
  if(typeof plant!=='undefined'&&(!only||only==='planted')&&plant.list.length){const P=T.places.planted={n:0,age:0};
    for(const a of plant.list){const G=plantGrowth(a,dn.t);if(G)add(Object.assign({k:a.k},treeVitals(a.k,G.H)),P)}}
  return T}
function treeHull(h){const g=new THREE.BufferGeometry(),P=[],add=s=>{const n=s.index?s.toNonIndexed():s;P.push(...n.attributes.position.array)};
  const tr=new THREE.CylinderGeometry(0.12,0.2,h[3]*0.6,6);tr.translate(0,h[3]*0.3,0);add(tr);
  if(h[0]==='cone'){const c=new THREE.ConeGeometry(h[1],h[3]-h[2],10);c.translate(0,h[2]+(h[3]-h[2])/2,0);add(c)}
  else{const s=new THREE.IcosahedronGeometry(1,1);s.scale(h[1],h[2],h[1]);s.translate(0,h[3],0);add(s)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeBoundingSphere();return g}
// the instance meshes: per species, full and light wood and foliage (drawn) and the hull (all of that species' trees)
const TREE_CAP=2400,treeGroups={},treeDraw=[];
// the far model (past treeFarR): every third leaf card of the light model, each half again as big so the crown still
// reads full, and no wood (a trunk that far off is under a pixel); about a third of the light model's triangles.
// The light model's cards are all one segment: four corners and twelve indices each, in order
function treeFarGeo(g){const P=g.attributes.position.array,N=g.attributes.normal.array,U=g.attributes.uv.array,C=g.attributes.color.array,nc=P.length/12;
  const p=[],n=[],u=[],c=[],ix=[];let k=0;
  for(let q=0;q<nc;q+=3){const cx=(P[q*12]+P[q*12+3]+P[q*12+6]+P[q*12+9])/4,cy=(P[q*12+1]+P[q*12+4]+P[q*12+7]+P[q*12+10])/4,cz=(P[q*12+2]+P[q*12+5]+P[q*12+8]+P[q*12+11])/4;
    for(let v=0;v<4;v++){const i=q*4+v;p.push(cx+(P[i*3]-cx)*1.6,cy+(P[i*3+1]-cy)*1.6,cz+(P[i*3+2]-cz)*1.6);n.push(N[i*3],N[i*3+1],N[i*3+2]);u.push(U[i*2],U[i*2+1]);c.push(C[i*3],C[i*3+1],C[i*3+2])}
    const b=k*4;ix.push(b,b+1,b+2,b+1,b+3,b+2, b,b+2,b+1,b+1,b+2,b+3);k++}
  const f=new THREE.BufferGeometry();f.setAttribute('position',new THREE.Float32BufferAttribute(p,3));f.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
  f.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));f.setAttribute('color',new THREE.Float32BufferAttribute(c,3));f.setIndex(ix);f.computeBoundingSphere();return f}
// the middle model's foliage (treeMid): the full model's leaf cards, about half of them kept (by a hash of each card,
// so the crown thins evenly) and each kept card grown about its middle so the crown keeps its fullness. The same bark.
// Drawn from TU.treeMidK of the full model's distance out to that distance (treesTick)
function treeThin(g,keep,grow){const I=g.index.array,P=g.attributes.position.array,nv=P.length/3,par=new Int32Array(nv).map((v,i)=>i);
  const f=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};
  for(let t=0;t<I.length;t+=3){const a=f(I[t]),b=f(I[t+1]),c=f(I[t+2]);par[b]=a;par[f(c)]=a}
  const cen=new Map();for(let v=0;v<nv;v++){const r=f(v);let e=cen.get(r);if(!e)cen.set(r,e=[0,0,0,0]);e[0]+=P[v*3];e[1]+=P[v*3+1];e[2]+=P[v*3+2];e[3]++}
  const o=g.clone(),Q=o.attributes.position.array,ix=[];let n=0;
  for(let t=0;t<I.length;t+=3){const r=f(I[t]);if(hash(r*0.731+0.17,r*0.377+0.61)<keep)ix.push(I[t],I[t+1],I[t+2])}
  for(let v=0;v<nv;v++){const e=cen.get(f(v));for(let k=0;k<3;k++)Q[v*3+k]=e[k]/e[3]+(P[v*3+k]-e[k]/e[3])*grow}
  o.setIndex(ix);o.computeBoundingSphere();return o}
// where the far model starts: half again the full model's distance, and never nearer than 120 m
const treeFarR=()=>Math.max(120,treeNearR*1.5);
// trees knocked over by digging (digtiles.js), by treeKey: left out of the groups, drawn lying down
const treeFallen=new Map(),treeKey=(x,z)=>Math.round(x*100)+','+Math.round(z*100);
(function(){const hullMat=new THREE.MeshBasicMaterial();
  for(const sp of TREE_SP){const H=sp.build(true),L=sp.build(false),mk=(g,m,col)=>{const im=new THREE.InstancedMesh(g,m,TREE_CAP);im.count=0;im.frustumCulled=false;
      im.receiveShadow=true;im.castShadow=false;if(col){im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(TREE_CAP*3),3);g.setAttribute('iBare',new THREE.InstancedBufferAttribute(new Float32Array(TREE_CAP),1))}scene.add(im);treeDraw.push(im);return im};
    sp.hi=[mk(H.wood,treeMats[sp.wood],false),mk(H.fol,treeMats.fol,true)];sp.mid=[mk(H.wood,treeMats[sp.wood],false),mk(treeThin(H.fol,0.5,1.32),treeMats.fol,true)];sp.lo=[mk(L.wood,treeMats[sp.wood],false),mk(L.fol,treeMats.fol,true)];
    sp.far=[mk(treeFarGeo(L.fol),treeMats.fol,true)];
    sp.all=new THREE.InstancedMesh(treeHull(sp.hull),hullMat,TREE_CAP);sp.all.count=0;sp.all.castShadow=true;sp.col=new Float32Array(TREE_CAP*3);sp.bare=new Float32Array(TREE_CAP);sp.hull0=sp.all.geometry;treeIMs.push(sp.all);
    sp.tris=[H.wood,H.fol,L.wood,L.fol].map(g=>g.index.count/3)}})();
// the season (season.js): SEASON_TREE.on once it knows the date; d the day of the year (1 to 365). How bare each model
// may go (full, light, far, middle: TREE_BARE_CAP): the full and middle ones show their bare wood, the others keep a
// thin haze of twigs
const SEASON_TREE={on:false,d:180},TREE_BARE_CAP=[1,0.78,0.6,1];
// a leaf tree's colour and how bare it is today: [r, g, b, bare]. Each tree keeps its own dates (w, w2: its hashes):
// leaves out in April (the oak a little later), turning from late September to its colour (its tint c, the editor's
// autumn palette), browning and falling through November, bare all winter but the oak, which holds a share of dry
// brown leaves till spring, as real oaks do
const TREE_GREEN={oak:[0.36,0.5,0.2],maple:[0.33,0.52,0.19],birch:[0.44,0.6,0.22]},TREE_SEASON={oak:[6,6,0.85],maple:[0,0,1],birch:[-4,-6,1]};
function seasonLeaf(k,a,w,w2){const id=TREE_SP[k].id,S=TREE_SEASON[id],G=TREE_GREEN[id],v=0.88+0.24*w2,o=(w-0.5)*18,d=SEASON_TREE.d;
  const ss=(x,a0,a1)=>{const t=Math.min(1,Math.max(0,(x-a0)/(a1-a0)));return t*t*(3-2*t)};
  // autumn: turning (t), browning (br) and falling (dr); spring: leafing out (up) and the fresh green (fr)
  const t=ss(d,268+o+S[1],296+o+S[1]),br=ss(d,300+o+S[1],328+o+S[1]),dr=ss(d,298+o+S[1],330+o+S[1])*S[2],
    up=ss(d,96+o+S[0],126+o+S[0]),fr=1-ss(d,128+o,165+o);
  const c=a.c,B=[0.6,0.42,0.23],F=[0.6,0.74,0.27];let r,g,b,bare;
  if(d<200){bare=S[2]*(1-up);
    const f=fr*0.7;r=(G[0]*(1-f)+F[0]*f)*v;g=(G[1]*(1-f)+F[1]*f)*v;b=(G[2]*(1-f)+F[2]*f)*v;
    // the oak's winter leaves, still on as it buds
    if(S[2]<1){const m=1-up;r=r*(1-m)+B[0]*m*v;g=g*(1-m)+B[1]*m*v;b=b*(1-m)+B[2]*m*v}}
  else{bare=dr;r=(G[0]*v)*(1-t)+c[0]*t;g=(G[1]*v)*(1-t)+c[1]*t;b=(G[2]*v)*(1-t)+c[2]*t;
    r=r*(1-br)+B[0]*v*br;g=g*(1-br)+B[1]*v*br;b=b*(1-br)+B[2]*v*br}
  return[r,g,b,bare]}
// a crown that is mostly bare (the species' average) casts the shadow of its wood: the hull's crown shrunk, the trunk kept
function treeBareHulls(){for(const sp of TREE_SP){if(sp.t!=='leafy')continue;let s=0;for(let i=0;i<sp.all.count;i++)s+=sp.bare[i];
  const bare=sp.all.count?s/sp.all.count:0,want=bare>0.6?(sp.hullB||(sp.hullB=treeHull([sp.hull[0],sp.hull[1]*0.5,sp.hull[2]*0.55,sp.hull[3]]))):sp.hull0;
  if(sp.all.geometry===want)continue;sp.all.geometry=want;if(typeof shpTrees!=='undefined')for(const T of shpTrees)if(T.im===sp.all){T.near.geometry=want;T.far.geometry=want}}}
// the trunks standing within d of x, z that whoever is on foot goes round (walker.js): [{x, z, y, r}], r how thick at the
// knee for each species (the birch's two stems together). Not in SOLIDS: they come and go with the trees (felled, moved in the map editor), and what is
// placed or routed by SOLIDS stays as it was
const TREE_TRUNK={spruce:0.23,redpine:0.27,oak:0.27,maple:0.22,birch:0.28};
function treeTrunks(x,z,d,out){out.length=0;for(const g in treeGroups)for(const a of treeGroups[g]){if(Math.abs(a.x-x)>d||Math.abs(a.z-z)>d||treeFallen.size&&treeFallen.has(treeKey(a.x,a.z)))continue;
    out.push({x:a.x,z:a.z,y:a.y,r:Math.max(0.1,TREE_TRUNK[TREE_SP[treeSpecies(a.t,a.x,a.z)].id]*a.s)})}
  return out}
// one island's trees: [{t:'pine'|'leafy', x, z, y (ground), yaw, s, sy (height scale), c:[r,g,b] foliage tint}]
function treeGroup(name,list){treeGroups[name]=list;treeLayout()}
// all the groups' trees into the species' hull meshes (which treesTick shares out to the drawn ones), grown to the date
function treeLayout(){const o=new THREE.Object3D(),n=TREE_SP.map(()=>0);
  for(const sp of TREE_SP)sp.all.count=0;
  for(const g in treeGroups)for(const a of treeGroups[g]){if(treeFallen.size&&treeFallen.has(treeKey(a.x,a.z)))continue;const k=treeSpecies(a.t,a.x,a.z),sp=TREE_SP[k];if(n[k]>=TREE_CAP)continue;
    const w=hash(a.x*1.3+0.7,a.z*2.1+0.3),w2=hash(a.z*1.7,a.x*0.9);
    const g=treeAheadNow>0?treeGrowK(k,sp.h*a.s*(a.sy||1),treeAheadNow):1;
    o.position.set(a.x,a.y-0.05,a.z);o.rotation.set((w-0.5)*0.06,a.yaw,(w2-0.5)*0.06);o.scale.set(a.s*g,a.s*(a.sy||1)*g,a.s*g);o.updateMatrix();
    sp.all.setMatrixAt(n[k],o.matrix);
    if(SEASON_TREE.on&&sp.t==='leafy'){const q=seasonLeaf(k,a,w,w2);sp.col.set(q,n[k]*3);sp.bare[n[k]]=q[3]}else{sp.col.set(a.c,n[k]*3);sp.bare[n[k]]=0}n[k]++}
  TREE_SP.forEach((sp,k)=>{sp.all.count=n[k];sp.all.instanceMatrix.needsUpdate=true});treeLodDirty=true;treeBareHulls();
  // the undergrowth round them (brush.js, loaded next)
  if(typeof brushLayout==='function')brushLayout();dwLayout()}
// lay the trees out again when the date has moved a month or more from what they were grown to (or back to today);
// true if it did. dn (daynight.js) and shpTreesRefresh (shadowproxy.js) load later and are only read here
function treeRegrow(){const y=Math.max(0,(dn.t-Date.now())/TREE_YR);if(Math.abs(y-treeAheadNow)<1/12&&!(y===0&&treeAheadNow>0))return false;
  treeAheadNow=y;treeLayout();if(typeof shpTreesRefresh==='function')shpTreesRefresh();return true}
// the tint and height of a tree from the old per-island colour schemes
function treeEntry(t,x,z,yaw,s,c,sy){const w=hash(x*1.3+0.7,z*2.1+0.3),w2=hash(z*1.7,x*0.9),k=treeSpecies(t,x,z);let col;
  if(t==='pine'){const p=ASSET_PT[(c|0)%4],v=0.9+0.2*w2;col=[p[0]*v,p[1]*v,p[2]*v]}
  else col=treeLeafTint(k,c,0.9+0.2*w2);
  return{t,x,z,y:baseHeight(x,z),yaw,s,sy:sy||treeSy(t,x,z),c:col}}
// trees out of view are left out of the drawn meshes: the camera's view widened by about 15 degrees all round (TREE_CULL)
// so it can turn a little before the next sort, which comes when it has turned about 10 degrees. In a headset, which
// looks every way, they all draw. The shadows come from the hulls (shadowproxy.js), so they stay
const treeFr=new THREE.Frustum(),treeFrM=new THREE.Matrix4(),treeSph=new THREE.Sphere(),treeLodF=new THREE.Vector3(),treeCamF=new THREE.Vector3(),TREE_CULL=0.27;
// (Dec 24: the haze's far edge creeps the whole time the weather or the hour is changing it, and each step of it sorted and
// sent every tree again, every frame. They are drawn 30 m past that edge, so it may move this many metres first)
const TREE_FOG=12;let treeLodV=0,treeLodFog=0;
// every frame: the breeze, and when the camera has moved a few metres or turned, which trees are drawn and which get the
// full model
function treesTick(dt){const sw=TU.treeSway===undefined?1:TU.treeSway;
  // the weather's wind (rain.js, m/s with its gusts) sets how hard and which way; the clock runs faster in a blow
  if(typeof rainWind!=='undefined'){const w=rainWind.length();treeGustU.value=Math.min(3,1+0.3*w);if(w>0.05)treeWDU.value.set(rainWind.x/w,rainWind.y/w)}
  treeWindU.value+=dt*(0.6+0.4*Math.min(2,sw))*(0.8+0.2*treeGustU.value);treeSwayU.value=sw;treeGlowU.value=TU.treeGlow;
  treeSunV.value.copy(SUN_DIR).transformDirection(camera.matrixWorldInverse);
  const cx=camera.position.x,cz=camera.position.z,cull=!vrOn(),fv=cull?camera.fov*camera.aspect:0;camera.getWorldDirection(treeCamF);
  if(!treeLodDirty&&Math.hypot(cx-treeLodX,cz-treeLodZ)<Math.max(4,treeNearR*0.06)&&(!cull||treeCamF.dot(treeLodF)>0.985)&&fv===treeLodV&&Math.abs(scene.fog.far-treeLodFog)<TREE_FOG)return;
  treeLodDirty=false;treeLodX=cx;treeLodZ=cz;treeLodF.copy(treeCamF);treeLodV=fv;treeLodFog=scene.fog.far;const R2=treeNearR*treeNearR,FR=treeFarR(),F2=FR*FR,mk=TU.treeMidK==null?0.45:TU.treeMidK,M2=R2*mk*mk;
  // past the haze's far edge a tree is all haze colour: not drawn (its shadow hull stays)
  const H2=(scene.fog.far+30)*(scene.fog.far+30);
  if(cull){camera.updateMatrixWorld();treeFrM.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);treeFr.setFromProjectionMatrix(treeFrM)}
  for(const sp of TREE_SP){const A=sp.all.instanceMatrix.array,C=sp.col,parts=[[sp.hi,0],[sp.lo,0],[sp.far,0],[sp.mid,0]];
    for(let i=0;i<sp.all.count;i++){const dx=A[i*16+12]-cx,dz=A[i*16+14]-cz,d2=dx*dx+dz*dz;if(d2>H2)continue;
      if(cull){const s=Math.hypot(A[i*16+4],A[i*16+5],A[i*16+6]);treeSph.center.set(A[i*16+12],A[i*16+13]+sp.h*0.5*s,A[i*16+14]);
        treeSph.radius=sp.h*0.6*s+Math.sqrt(d2)*TREE_CULL;if(!treeFr.intersectsSphere(treeSph))continue}
      const pi=d2<M2?0:d2<R2?3:d2<F2?1:2,P=parts[pi],j=P[1]++,fo=P[0][P[0].length-1];
      for(const im of P[0])im.instanceMatrix.array.set(A.subarray(i*16,i*16+16),j*16);fo.instanceColor.array.set(C.subarray(i*3,i*3+3),j*3);const cap=TREE_BARE_CAP[pi],br=sp.bare[i];fo.geometry.attributes.iBare.array[j]=Math.min(br,cap);
      // what a light or far model keeps past its cap stands for twigs, not leaves: grey-brown, or a bare wood showed
      // from far off as a stand of trees still in their autumn leaves under the snow (the owner's v604 tour)
      if(br>cap){const k=Math.min(1,(br-cap)/(1-cap)*1.25),a=fo.instanceColor.array,o=j*3;a[o]+=(0.2-a[o])*k;a[o+1]+=(0.175-a[o+1])*k;a[o+2]+=(0.16-a[o+2])*k}}
    for(const [ims,n] of parts)for(const im of ims){im.count=n;im.instanceMatrix.clearUpdateRanges();im.instanceMatrix.addUpdateRange(0,n*16);im.instanceMatrix.needsUpdate=true;
      if(im.instanceColor){im.instanceColor.clearUpdateRanges();im.instanceColor.addUpdateRange(0,n*3);im.instanceColor.needsUpdate=true;
        const b=im.geometry.attributes.iBare;b.clearUpdateRanges();b.addUpdateRange(0,n);b.needsUpdate=true}}}}

// ---------- deadwood: fallen logs and stumps in the woods ----------
// Where trees stand thick (five or more within 10 m) in the wild groups (DW_GROUPS: not the town, its square or the
// islands' own yards), a few trees have a log lying or a stump standing near them, placed by a hash of the tree's spot
// so every device has the same ones, and laid out with the trees (treeLayout), so the map editor's tree edits move them
// too. Not on painted ground, roads, water, other solids or against a trunk. The bark is the nearby tree's kind (pine or
// leaf tree), the cut ends a photo scan (tree_end). They are solids (SOLIDS, dw:1): you walk and drive round them. A
// couple of hundred triangles each, drawn on every Graphics setting; their shadows only on High (treePbr)
const DW_GROUPS=new Set(['foothills','suburbs','mainland']),DW_CAP=400;
// a cut end: a disc at c facing along ax (a unit vector), radius r, into E
function dwCap(E,c,ax,r,seg){const V=THREE.Vector3,b=E.p.length/3,u=new V().crossVectors(ax,Math.abs(ax.y)>0.9?new V(1,0,0):new V(0,1,0)).normalize(),v=new V().crossVectors(ax,u);
  E.p.push(c.x,c.y,c.z);E.n.push(ax.x,ax.y,ax.z);E.u.push(0.5,0.5);
  for(let j=0;j<=seg;j++){const a=j/seg*Math.PI*2,x=Math.cos(a),y=Math.sin(a);
    E.p.push(c.x+(u.x*x+v.x*y)*r,c.y+(u.y*x+v.y*y)*r,c.z+(u.z*x+v.z*y)*r);E.n.push(ax.x,ax.y,ax.z);E.u.push(0.5+0.42*x,0.5+0.42*y)}
  for(let j=0;j<seg;j++)E.i.push(b,b+1+j,b+2+j)}
function dwGeo(E){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(E.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(E.n,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(E.u,2));g.setIndex(E.i);g.computeBoundingSphere();return g}
// a fallen log along x, len long, radius r at its butt (it tapers), lying on the ground at y 0, with broken branch stubs
function dwLog(seed,len,r,stubs){const K=treeKit(seed),V=K.V,E={p:[],n:[],u:[],i:[]},n=6,pts=[],rs=[];
  for(let k=0;k<=n;k++){const t=k/n,m=k&&k<n?1:0;pts.push(new V(-len/2+len*t,0,Math.sin(t*Math.PI)*0.1+(K.rnd()-0.5)*0.08*m));rs.push(r*(1.06-0.24*t)*(0.95+0.1*K.rnd()))}
  pts.forEach((p,k)=>p.y=rs[k]*0.88);K.tube(pts,rs,10);
  for(let s=0;s<stubs;s++){const t=0.2+0.65*K.rnd(),a=0.3+K.rnd()*(Math.PI-0.6),k=Math.floor(t*n),p=pts[k].clone().lerp(pts[k+1],t*n-k),rr=0.045+0.03*K.rnd();
    const d=new V(0.4*(K.rnd()-0.3),Math.sin(a),Math.cos(a)).normalize(),tip=p.clone().add(d.clone().multiplyScalar(rs[k]+0.2+0.35*K.rnd()));
    K.tube([p,tip],[rr,rr*0.65],5,1);dwCap(E,tip,d,rr*0.65,6)}
  dwCap(E,pts[n],pts[n].clone().sub(pts[n-1]).normalize(),rs[n],10);dwCap(E,pts[0],pts[0].clone().sub(pts[1]).normalize(),rs[0],10);
  return{wood:K.done().wood,end:dwGeo(E),log:1,len,r}}
// a stump h tall and r round, flaring into roots that run out and down into the ground, its top sawn flat
function dwStump(seed,r,h){const K=treeKit(seed),V=K.V,E={p:[],n:[],u:[],i:[]},ys=[-0.15,0.05,0.18,h*0.55,h],rf=[1.7,1.32,1.1,1.02,1];
  K.tube(ys.map(y=>new V(0,y,0)),rf.map(f=>f*r),12);
  for(let k=0,nr=4+Math.floor(K.rnd()*2);k<nr;k++){const a=k/nr*6.283+K.rnd()*0.6,d=new V(Math.cos(a),0,Math.sin(a)),f=0.8+0.4*K.rnd();
    K.tube([new V(d.x*r*0.75,0.22,d.z*r*0.75),new V(d.x*r*1.55*f,0.05,d.z*r*1.55*f),new V(d.x*r*2.3*f,-0.12,d.z*r*2.3*f)],[r*0.34,r*0.2,r*0.07],5,1)}
  dwCap(E,new V(0,h,0),new V(0,1,0),r,12);
  return{wood:K.done().wood,end:dwGeo(E),log:0,r,h}}
// the shapes: two logs and two stumps; per shape a mesh for each bark (leaf-tree bark, pine bark) and one for the ends
const dwShapes=[dwLog(601,6.4,0.24,3),dwLog(602,3.6,0.18,2),dwStump(603,0.27,0.55),dwStump(604,0.2,0.38)];
const dwIMs=(function(){const endMat=new THREE.MeshLambertMaterial({map:treeTex.end}),mk=(g,m,col)=>{const im=new THREE.InstancedMesh(g,m,DW_CAP);im.count=0;
    im.frustumCulled=false;im.receiveShadow=true;if(col)im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(DW_CAP*3),3);scene.add(im);return im};
  return dwShapes.map(sh=>({wood:[mk(sh.wood,treeMats.bark,1),mk(sh.wood,treeMats.pbark,1)],end:mk(sh.end,endMat,0)}))})();
function dwShadows(on){for(const d of dwIMs)for(const im of [...d.wood,d.end])im.castShadow=!!on}
function dwLayout(){for(let i=SOLIDS.length-1;i>=0;i--)if(SOLIDS[i].dw)SOLIDS.splice(i,1);
  // the standing trees by 10 m square, to find where they grow thick and keep the deadwood off their trunks
  const G=new Map(),key=(i,j)=>i*100003+j;
  for(const g in treeGroups)for(const a of treeGroups[g]){if(treeFallen.size&&treeFallen.has(treeKey(a.x,a.z)))continue;
    const k=key(Math.floor(a.x/10),Math.floor(a.z/10));if(!G.has(k))G.set(k,[]);G.get(k).push(a)}
  // how many trees stand within R of x, z, and how far the nearest is
  const near=(x,z,R)=>{let n=0,c=1e9;for(let i=Math.floor((x-R)/10);i<=Math.floor((x+R)/10);i++)for(let j=Math.floor((z-R)/10);j<=Math.floor((z+R)/10);j++){const L=G.get(key(i,j));
    if(L)for(const b of L){const d=Math.hypot(b.x-x,b.z-z);if(d<R)n++;if(d<c)c=d}}return[n,c]};
  // a spot the deadwood may take: natural ground, off the roads and out of the water
  const free=(x,z)=>{if(typeof cedarClear==='function'&&cedarClear(x,z))return false;if(paintAt(x,z))return false;roadAt(x,z);if(RD_o<1.5||RD_gd<RD_gw/2+1.5)return false;return typeof WATER==='undefined'||baseHeight(x,z)>WATER+0.4};
  const o=new THREE.Object3D(),col=new THREE.Color(),nw=dwShapes.map(()=>[0,0]),ne=dwShapes.map(()=>0),others=SOLIDS.filter(s=>!s.foot);
  for(const g in treeGroups){if(!DW_GROUPS.has(g))continue;for(const a of treeGroups[g]){if(treeFallen.size&&treeFallen.has(treeKey(a.x,a.z)))continue;
    const h=hash(a.x*5.3+2.1,a.z*3.7-1.3);if(h>0.085)continue;const k=h<0.03?0:h<0.05?1:h<0.07?2:3,sh=dwShapes[k];
    if(near(a.x,a.z,10)[0]<5)continue;
    const h2=hash(a.z*2.9-0.7,a.x*4.3+1.9),h3=hash(a.x*1.1+7.7,a.z*0.7-3.1),an=h2*Math.PI*2,d=2.4+2.8*h3,x=a.x+Math.cos(an)*d,z=a.z+Math.sin(an)*d,s=0.8+0.45*h3;
    if(!free(x,z))continue;
    let y=baseHeight(x,z),yaw=h3*Math.PI*2,pitch=0,L=sh.r*s*1.7,sol;
    if(sh.log){L=sh.len*s/2;const c=Math.cos(yaw),sn=Math.sin(yaw),x1=x+c*L,z1=z-sn*L,x2=x-c*L,z2=z+sn*L;
      if(!free(x1,z1)||!free(x2,z2))continue;const y1=baseHeight(x1,z1),y2=baseHeight(x2,z2);if(Math.abs(y1-y2)>1.2)continue;
      let hit=false;for(let t=0;t<=4&&!hit;t++)hit=near(x2+(x1-x2)*t/4,z2+(z1-z2)*t/4,1.2)[1]<0.9;if(hit)continue;
      pitch=Math.atan2(y1-y2,2*L);y=(y1+y2)/2;const lz=sh.r*s+0.05;sol={x,z,lx:L,lz,cs:c,sn,hx:Math.abs(c)*L+Math.abs(sn)*lz,hz:Math.abs(sn)*L+Math.abs(c)*lz,dw:1,lo:2*sh.r*s}}
    else{if(near(x,z,2)[1]<1.2)continue;yaw=h2*40;sol={x,z,hx:sh.r*s*1.2,hz:sh.r*s*1.2,dw:1,lo:sh.h*s}}
    if(others.some(q=>solidOut(q,x,z,L+0.5)))continue;
    const w=a.t==='pine'?1:0;if(nw[k][w]>=DW_CAP||ne[k]>=DW_CAP)continue;
    o.position.set(x,y-0.06,z);o.rotation.set(0,yaw,pitch,'YZX');o.scale.set(s,s,s);o.updateMatrix();
    // weathered: greyer and a little mossy on the old ones
    const v=0.72+0.3*h2,m=h3<0.4?0.06:0;col.setRGB(v*(0.95-m),v,v*(0.9-m));
    dwIMs[k].wood[w].setMatrixAt(nw[k][w],o.matrix);dwIMs[k].wood[w].setColorAt(nw[k][w],col);nw[k][w]++;dwIMs[k].end.setMatrixAt(ne[k]++,o.matrix);SOLIDS.push(sol)}}
  dwIMs.forEach((d,k)=>{for(let w=0;w<2;w++){const im=d.wood[w];im.count=nw[k][w];im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true}
    d.end.count=ne[k];d.end.instanceMatrix.needsUpdate=true})}
