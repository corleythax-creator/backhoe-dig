// Corley's Island: the town from Building Forge (Graphics: High and Ultra; bfMain the shops, hall, hotel, library,
// brewery, store, marina and waterfront, bfHomes the neighbourhoods' houses). Each building the game draws in town is
// taken out of the world as the map editor hides one (fixed.js: its triangles, walls, floors, rooms, doors, lamps and
// people's spots; a shop's sign board stays) and Building Forge's building for it stands in its place: the owner's own
// designs from Daylight House Studio, from forge-studio's live site. Where each stands is forge-studio's
// building/library/corleys_island.json (map/tools/town_places.mjs works it out from this game's own code: re-run it
// there when the town's layout changes). They change in Daylight: its Buildings, Send to games, forge-studio rebuilds.
// From each building's library entry, floor by floor: its walls (solids that stand from their floor to the next, so the
// worker upstairs and down each keeps to his own floor's), its floors (walk pads; the upper ones `up`, stood on only from
// within a step: terrain.js padAt), its stairs (a pad rising from one floor to the next), its rooms (the camera stays in
// them), the furniture (solids as tall as they stand) and its doors (RM_DOORS of kind 'bf', opened as the worker or a
// townsperson comes through: interiors.js rmDoorsTick; their leaves in the model swing with them).
// Its townsfolk: the game's own room for the building (TF_ROOMS: a shop's, a home's, the brewery's, the store's) is kept,
// so whoever works or lives there still does (lives.js holds rooms by identity), and given the building's spots while it
// is swapped (bfRoomSet: its own put back after): staff at the counters and desk, people on the dining chairs (where
// Daylight sets them round a table) and before the shelves, machines and kitchen, and a shop's door in the front wall,
// which its customers walk in and out of round the walls and furniture (R.sol), as in the game's own shops.
// The model is packed for drawing once per kind (merged by material; furniture apart, drawn only within BF_NEAR).
// Moving, turning or hiding a building in the map editor carries it (bfAfter, called at the end of fxApply).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const BF_SITE='https://corley-forge-studio.vercel.app/building/library/',BF_PLACES='corleys_island.json';
// every Building Forge building is brought in (owner, Nov 12), nearest the player first: those within BF_FIRST metres
// before the loading cover lifts, the rest one at a time behind the game with BF_GAP ms between them for frames to be
// drawn (bfSync1). BF_ONLY, a set of building ids, brings in only those (the loading-speed test of Nov 10 had the
// brewery alone); the rest then keep the game's own stand-ins
const BF_ONLY=null,BF_FIRST=70,BF_GAP=250;
// behind the loading cover no frame is drawn between buildings, so the gap there is BF_GAP_LOAD (the 72 gaps were 18 of
// the 24 s the rest of the town took in the owner's v564 load); and it is not left to a timer in a hidden or covered
// window, where the browser fires timers once a second (his v566 load: a building a second, the town in at 75 s)
const BF_GAP_LOAD=20;
function bfGap(){const ms=LOADP.done?BF_GAP:BF_GAP_LOAD;return new Promise(r=>{if(!document.hidden||LOADP.done){setTimeout(r,ms);return}
  const c=new MessageChannel(),t=performance.now();c.port1.onmessage=()=>{if(performance.now()-t>=ms)r();else c.port2.postMessage(0)};c.port2.postMessage(0)})}
const BF_NEAR=30,BF_OPEN=1.35,BF_STAFF=new Set(['counter','desk','island']),BF_SHOP=new Set(['counter','washer','dryer','desk','island','fridge','range','vanity']);
const bf={lib:null,places:null,kinds:{},inst:{},lots:[],gen:0,qa:new THREE.Quaternion(),ay:new THREE.Vector3(0,1,0)};
// which setting draws an area's buildings
const bfWant=area=>!!(gfxCur&&(area==='homes'?gfxCur.bfHomes:gfxCur.bfMain));
// the doors drawn by the building's model (nothing of their own here)
RM_DOOR_KIND.bf=K=>{};RM_DK.bf=RM_DK.bf||[];
function bfImport(){if(bf.mods)return bf.mods;
  return bf.mods=Promise.all([import('three/addons/loaders/GLTFLoader.js'),import('three/addons/libs/meshopt_decoder.module.js'),import('three/addons/utils/BufferGeometryUtils.js')])
    .then(([G,M,U])=>({loader:new G.GLTFLoader().setMeshoptDecoder(M.MeshoptDecoder).register(bfTxPlug),merge:U.mergeGeometries}))}
// the buildings' pictures, packed for the graphics card (v543). Each building's GLB carries its pictures as WebP, which
// open to full size in video memory: about 390 MB for the library's 295 different ones, most of the plain pictures in
// the owner's v536 load report (1,263 MB plain against 201 MB packed). Forge Studio keeps each different picture once
// as KTX2 beside the library (its building/tools/building_tex.mjs: tex/<key>.ktx2 and tex/index.json, the key worked
// out from the picture's bytes in the GLB: bfTxKey, the same sum there). A picture the index lists is taken from
// there in place of the GLB's own, once for every building that has it, and stays packed on the card (about an eighth
// of the memory, nothing to unpack); one it doesn't list, or any failure, is the GLB's own as before. So a building
// rebuilt in Forge Studio is never wrong, only unpacked until its pictures are packed there again. The GLTF loader
// asks this in place of its own WebP reader (the same name takes its place). Off with ?bftex=0 (or ?ktx=0, or localStorage bhd_bftex = 0), to compare
const BF_TX_ON=KTX_ON&&!/[?&]bftex=0/.test(location.search)&&(()=>{try{return localStorage.getItem('bhd_bftex')!=='0'}catch(e){return true}})(),bfTx={idx:null,got:new Map(),n:0,plain:0};
function bfTxKey(buf){const u=new Uint8Array(buf);let h=0x811c9dc5;for(let i=0;i<u.length;i++){h^=u[i];h=Math.imul(h,0x01000193)}return u.length.toString(36)+'_'+(h>>>0).toString(16).padStart(8,'0')}
function bfTxIndex(){return bfTx.idx||(bfTx.idx=!BF_TX_ON?Promise.resolve({}):fetch(BF_SITE+'tex/index.json').then(r=>r.ok?r.json():null).then(j=>j&&j.format==='forge-building-tex/1'&&j.tex||{}).catch(()=>({})))}
function bfTxGet(k){let p=bfTx.got.get(k);if(!p){p=ktxReady().then(L=>L.loadAsync(BF_SITE+'tex/'+k+'.ktx2'));bfTx.got.set(k,p)}return p}
function bfTxPlug(parser){return {name:'EXT_texture_webp',loadTexture(i){const d=parser.json.textures[i],x=d.extensions&&d.extensions.EXT_texture_webp;if(!x)return null;
  const src=parser.json.images[x.source],own=()=>{bfTx.plain++;return parser.loadTextureImage(i,x.source,parser.textureLoader)};if(!BF_TX_ON||src.bufferView===undefined)return own();
  return Promise.all([bfTxIndex(),parser.getDependency('bufferView',src.bufferView)]).then(([T,buf])=>{const k=bfTxKey(buf);if(!T[k])return own();
    // (the loader's own steps for a picture, its sampler and the copies it makes, with the packed picture handed in: a
    // copy of the shared one, as each building sets its own tiling on its own; copies share the one picture on the card)
    return parser.loadTextureImage(i,x.source,{load(url,ok,pr,no){bfTxGet(k).then(t=>{const c=t.clone();c.userData.bfKey=k;bfTx.n++;ok(c)},
      ()=>{bfTx.plain++;parser.textureLoader.load(url,bm=>{const t=new THREE.Texture(bm);t.needsUpdate=true;ok(t)},undefined,no)})}})},own)}}}
// where people stand or sit at a piece of furniture, by its kind (Daylight's Commercial pieces: a counter's staff
// behind it, at its back, its customers before it): [x, z (the piece's own feet, its front +z), the way they face (0: to
// its front), 's' sit / 'f' staff / ''], for a piece w by d feet
const BF_KSPOT={
  checkout:(w,d)=>[[0,-d/2-1.4,0,'f'],[0,d/2+1.4,Math.PI,'']],
  svcounter:(w,d)=>(w>=9?[-w/4,w/4]:[0]).flatMap(x=>[[x,-d/2-1.4,0,'f'],[x,d/2+1.4,Math.PI,'']]),
  reception:(w,d)=>[[0,-d/2-1.3,0,'f'],[0,d/2+1.4,Math.PI,'']],
  bar:(w,d)=>[...(w>=9?[-w/4,w/4]:[0]).map(x=>[x,-d/2-1.3,0,'f']),...Array.from({length:Math.max(1,Math.floor((w-1)/2.6))},(_,i)=>[-w/2+1.5+i*2.6,d/2+1.4,Math.PI,''])],
  dispcase:(w,d)=>[[0,d/2+1.4,Math.PI,'']],shelving:(w,d)=>[[0,d/2+1.4,Math.PI,'']],cooler:(w,d)=>[[0,d/2+1.4,Math.PI,'']],rack:(w,d)=>[[0,d/2+1.4,Math.PI,''],[0,-d/2-1.4,0,'']],
  gondola:(w,d)=>[[-w/4,d/2+1.3,Math.PI,''],[w/4,-d/2-1.3,0,'']],
  booth:(w,d)=>[-w/4,w/4].flatMap(x=>[[x,-(d/2-0.85),0,'s'],[x,d/2-0.85,Math.PI,'s']]),
  cafetable:(w,d)=>[[0,-1.75,0,'s'],[0,1.75,Math.PI,'s']],
  salonst:(w,d)=>[[0,d/2-1.5,Math.PI,'s'],[0,d/2+0.8,Math.PI,'f']],
  wchairs:(w,d)=>{const n=Math.max(1,Math.round(w/2));return Array.from({length:n},(_,i)=>[-w/2+(i+.5)*w/n,0.1,0,'s'])},
  pew:(w,d)=>Array.from({length:Math.max(1,Math.floor(w/2.2))},(_,i)=>[-w/2+1.1+i*2.2,0.15,0,'s'])};
// a lone chair or stool (Daylight's dchair and stool, round a table or along a bar): one seat on it, turned to face the
// table or bar it stands at (bfSeatAim)
BF_KSPOT.dchair=BF_KSPOT.stool=BF_KSPOT.pchair=(w,d)=>[[0,0,0,'s']];
const BF_SEATS=new Set(['dchair','stool','pchair']),BF_ROUND=new Set(['round','cafetable','ptable']);
// each lone seat turned to the table or bar beside it (a piece with a top 2 to 4 ft up, within 3 ft): facing the middle
// of a round table, else the nearest point of its edge. The seat spot gets [x, z, facing, 's', dy (a bar stool's seat
// above the 18 in a chair's is, lifting the sitter), [f, h] (where their glass and plate go: f ahead of the seat, h
// over the floor; townfolk.js tfTableDraw)]
function bfSeatAim(items){for(const P of items){if(!BF_SEATS.has(P.kind)||!P.spots||!P.spots[0])continue;const q=P.spots[0],x=q[0],z=q[1];let best=null,bd=0.95;
    for(const T of items){if(T===P||T.lvl!==P.lvl||BF_SEATS.has(T.kind))continue;const [cx,cz,hx,hz,y0,y1]=T.box,h=y1-y0;if(h<0.6||h>1.25)continue;
      const nx=Math.max(cx-hx,Math.min(cx+hx,x)),nz=Math.max(cz-hz,Math.min(cz+hz,z)),d=Math.hypot(nx-x,nz-z);if(d<bd){bd=d;best={T,nx,nz}}}
    const sh=P.box[5]-P.box[4],dy=P.kind==='stool'&&sh>0.55?Math.min(0.5,sh-0.46):0;if(!best){q[4]=dy;continue}
    const [cx,cz,hx,hz,y0,y1]=best.T.box,rd=BF_ROUND.has(best.T.kind);let tx,tz;
    if(rd){const r=Math.min(hx,hz),ux=x-cx,uz=z-cz,L=Math.hypot(ux,uz)||1,k=Math.max(0.1,r-0.2);tx=cx+ux/L*k;tz=cz+uz/L*k}
    else{const ux=best.nx-x,uz=best.nz-z,L=Math.hypot(ux,uz)||1;tx=best.nx+ux/L*0.2;tz=best.nz+uz/L*0.2}
    q[2]=Math.atan2(tx-x,tz-z);q[4]=dy;q[5]=[Math.hypot(tx-x,tz-z),y1-y0]}}
// a floor of the building's drawn in one of the game's own photo-scanned materials in place of Daylight's, by building
// (lib: textures/<lib>.jpg with _n and _r from tools/cc0.py, ft the feet one tile covers): the brewery's taproom in worn
// pine planks. Its relief and sheen show with Material relief (gfxCur.pbr: bfFloorPbr)
const BF_FLOOR={lakeside_brewery:{lib:'wood_floor',ft:3.7}},bfFloorMats=new Map();
function bfFloorMat(d,upm){const key=d.lib+'@'+upm.toFixed(3);let m=bfFloorMats.get(key);if(m)return m;
  const rep=1/(d.ft*0.3048*upm),L=k=>{const t=new THREE.TextureLoader().load(`textures/${d.lib}${k}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;return t};
  m=new THREE.MeshStandardMaterial({map:L(''),roughness:1,metalness:0,envMap:skyEnv,envMapIntensity:0.25});m.name='bfFloor';m.userData={n:L('_n'),r:L('_r')};lmOn(m);bfFloorPbr1(m);bfFloorMats.set(key,m);return m}
function bfFloorPbr1(m){const on=!!(gfxCur&&gfxCur.pbr);m.normalMap=on?m.userData.n:null;m.roughnessMap=on?m.userData.r:null;m.roughness=on?1:0.6;m.needsUpdate=true}
function bfFloorPbr(){for(const m of bfFloorMats.values())bfFloorPbr1(m)}
// a floor mesh's UVs per metre (Daylight lays them in feet)
function bfUvPerM(o){const P=o.geometry.attributes.position,U=o.geometry.attributes.uv;if(!P||!U||P.count<3)return 3.2808;let best=0;
  const v0=new THREE.Vector3().fromBufferAttribute(P,0).applyMatrix4(o.matrixWorld),v=new THREE.Vector3();
  for(let i=1;i<Math.min(P.count,64);i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);const d=Math.hypot(v.x-v0.x,v.z-v0.z);if(d>0.5){const u=Math.hypot(U.getX(i)-U.getX(0),U.getY(i)-U.getY(0));best=u/d;break}}
  return best>0.01?best:3.2808}
// a piece's spots in the building's space: [x, z, the way they face, flags]
function bfKSpots(c,kind){const f=BF_KSPOT[kind];if(!f)return null;const inv=new THREE.Matrix4().copy(c.matrixWorld).invert(),m=new THREE.Matrix4(),b=new THREE.Box3();
  c.traverse(o=>{if(o.isMesh){o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv,o.matrixWorld)))}});if(b.isEmpty())return null;
  const v=new THREE.Vector3(),u=new THREE.Vector3();
  return f(b.max.x-b.min.x,b.max.z-b.min.z).map(([x,z,yl,fl])=>{v.set(x,0,z).applyMatrix4(c.matrixWorld);u.set(Math.sin(yl),0,Math.cos(yl)).transformDirection(c.matrixWorld);return [v.x,v.z,Math.atan2(u.x,u.z),fl]})}
// a building kind, loaded and packed once: meshes merged by material (furniture apart), each door leaf's parts merged
// in its own frame, the furniture's pieces, all in the building's space
function bfKind(id){if(bf.kinds[id])return bf.kinds[id];
  // (how long each kind took to arrive and to be made ready goes in the loading timeline, v543: the town is the last
  // thing in on the owner's PC, 33 to 40 s into every load, and nothing said where that time went)
  const t0=performance.now();return bf.kinds[id]=bfImport().then(({loader,merge})=>new Promise((ok,no)=>loader.load(BF_SITE+id+'.glb',g=>{const t1=performance.now(),K=bfPack(g.scene,merge,bf.lib[id]);
    if(!LOADP.done)pfMark('Town kind '+id,t0,`arrived and read ${Math.round(t1-t0)} ms, packed ${Math.round(performance.now()-t1)} ms`);ok(K)},undefined,no))).then(K=>(bf.kinds[id].K=K))}
// a Daylight dining table's chairs (its 'dining' piece: n a side, one per 2.3 ft of table, 0.45 ft out from its edge,
// one at each end of a table 6 ft or longer), found from the table top (the piece's thinnest mesh), in the item's own feet:
// [x, z, the way the sitter faces] in the building's space
function bfChairs(c){const inv=new THREE.Matrix4().copy(c.matrixWorld).invert(),m=new THREE.Matrix4();let top=null,th=1e9;
  c.traverse(o=>{if(!o.isMesh)return;o.geometry.computeBoundingBox();const b=o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv,o.matrixWorld));if(b.max.y-b.min.y<th){th=b.max.y-b.min.y;top=b}});
  if(!top)return [];const w=top.max.x-top.min.x,d=top.max.z-top.min.z,cx=(top.min.x+top.max.x)/2,cz=(top.min.z+top.max.z)/2,n=Math.max(1,Math.floor(w/2.3)),S=[];
  for(let i=0;i<n;i++){const x=cx-w/2+(i+0.5)*w/n;S.push([x,cz-(d/2+0.45)],[x,cz+(d/2+0.45)])}if(w>=6)S.push([cx-(w/2+0.45),cz],[cx+w/2+0.45,cz]);
  const v=new THREE.Vector3(),C=new THREE.Vector3(cx,0,cz).applyMatrix4(c.matrixWorld);
  return S.map(([x,z])=>{v.set(x,0,z).applyMatrix4(c.matrixWorld);return [v.x,v.z,Math.atan2(C.x-v.x,C.z-v.z)]})}
// the building's materials as the game's own (Phong, core.js M): the GLB comes with PBR ones, which the game's sun and sky
// light far darker (no environment light), so a Forge building stood darker than the game's; its textures, colours and
// glass kept, shine from the roughness, metal from the metalness. Its ceiling lights (Daylight's 'light' pieces) glow
// as the game's lamps do (K.lit's colour)
const BF_GLOW=new THREE.MeshBasicMaterial({color:0xffe2a8}),bfMats=new Map();
// ---------- the buildings' own lights ----------
// Each building's lamps and fixtures that give light come with it from Daylight House Studio (its GAMES.md, "lights" and
// "lighting"): the library entry's `lights` ({id, kind, type 'point'|'spot', position (the bulb), color, lumens, dim,
// range, switch 'auto'|'on'|'off', outdoor, direction and beam for a spot}, in the building's own space, metres) and
// `lighting` ({mode 'auto'|'on'|'off', dim}). A light's switch, or the building's when its own is 'auto': on, off, or
// auto, lit from dusk to dawn by the game's clock with the street lamps (daynight.js `lamp`). A building with no list
// has none. What is lit:
// - its fixture glows in the light's colour (bfLtGlow: a material of its own, dimmer by day when auto), on every level;
// - an outdoor one has a halo after dark, as the placed lamps do (props.js propHaloMat), on every level;
// - the few nearest the camera (within TU.bfLtFar) each hold a real light from a small pool: how many is the Tuning
//   for the Graphics level (TU.bfLtMed, bfLtHigh, bfLtUltra; none on Low or with Graphics, Building lights off), a
//   third of them spotlights (up to 2). A spot with no spotlight left shines as a point light; a point light in a
//   spare spotlight shines down in a wide cone. No shadow maps from them (`shadows` is not read); the walls of its
//   floor stop each one all the same (bfLmTick, below), and an indoor one stops at its floor and, with a floor above,
//   its ceiling. The pool is in the scene only while a building with lights is shown: adding or taking a light makes three.js build its shaders again, so its size changes only with the setting.
// Only what is drawn: nothing here is saved or touches the ground. The map editor carries them: each is placed from
// its building's own place every third of a second (and bfAfter asks for it at once).
const BF_LT_KEY={low:'bfLtMed',med:'bfLtMed',high:'bfLtHigh',ultra:'bfLtUltra',quest:'bfLtMed'},BF_LT_I=1.2,BF_LT_DECAY=1.3;
const bfLt={gl:[],inB:null,pts:[],spots:[],all:[],n:0,t:0,dirty:1,on:0,real:0,glow:new Map(),cam:new THREE.Vector3(),v:new THREE.Vector3(),halos:null,fill:0,fillK:0};
// inside a building whose lights are on, a warm fill (TU.bfLtFill) lights the room as its many fixtures would, beyond
// the few the pool can hold: an ambient light always in the scene (ambient light adds no shader work), up while the
// camera is within a lit building's walls and under its roof, down again outside
const BF_FILL=new THREE.AmbientLight(0xffd6a8,0),BF_FILL_I=0.55;scene.add(BF_FILL);
const bfLtBudget=()=>gfxCur&&gfxCur.bfLt?Math.max(0,Math.min(8,Math.round(TU[BF_LT_KEY[gfxShape?gfxShape.key:gfxKey]||'bfLtMed']||0))):0;
const bfLtState=(l,G)=>{const s=l.switch==='on'||l.switch==='off'?l.switch:G&&G.mode;return s==='on'||s==='off'?s:'auto'};
// a fixture's glowing material, by colour and whether it follows the dusk (shared by every building)
function bfLtMat(col,auto){const c=new THREE.Color(col||'#ffe2a8'),k=c.getHex()+(auto?'a':'o');let e=bfLt.glow.get(k);
  if(!e){e={m:new THREE.MeshBasicMaterial({color:c.clone()}),c,auto};e.m.name='bfGlow';bfLt.glow.set(k,e)}return e.m}
// which meshes of a model glow: the fixture's node carries its light's id; a ceiling light glows whole, any other the
// part round its bulb (the mesh nearest the light's position, if it is no bigger than a shade: under 3 ft)
function bfLtGlow(root,LS,LG){const by=new Map(LS.map(l=>[l.id,l])),out=new Map(),bx=new THREE.Box3(),v=new THREE.Vector3(),sz=new THREE.Vector3();
  root.traverse(q=>{const u=q.userData,l=u&&u.id!=null&&u.type==='item'?by.get(u.id):null;if(!l)return;const st=bfLtState(l,LG);if(st==='off')return;
    const ms=[];q.traverse(o=>{if(o.isMesh)ms.push(o)});if(!ms.length)return;const mat=bfLtMat(l.color,st==='auto');
    if(u.kind==='light'){for(const o of ms)out.set(o,mat);return}
    if(!Array.isArray(l.position))return;v.fromArray(l.position);let best=null,bd=1e9;
    for(const o of ms){bx.setFromObject(o);bx.getSize(sz);if(Math.max(sz.x,sz.y,sz.z)>0.9)continue;const d=bx.distanceToPoint(v)+sz.length()*0.01;if(d<bd){bd=d;best=o}}
    if(best&&bd<0.6)out.set(best,mat)});
  return out}
// a building kind's lights that are not switched off, ready for the pool: place and aim in its own space, colour,
// strength (the root of its lumens over an 800 lumen bulb's, as Daylight draws it, times its dimmer and the building's;
// an 800 lumen bulb shines BF_LT_I, falling off with distance as the game's room light does, BF_LT_DECAY)
function bfLtPack(LS,LG){const out=[],gd=LG&&LG.dim!=null?Math.max(0,Math.min(2,+LG.dim)):1;
  for(const l of LS||[]){const st=bfLtState(l,LG),p=l.position,k=Math.sqrt((+l.lumens>0?+l.lumens:800)/800)*(l.dim!=null?Math.max(0,Math.min(1,+l.dim)):1)*gd;
    if(st==='off'||!Array.isArray(p)||p.length<3||!(k>0))continue;const dir=l.type==='spot'&&Array.isArray(l.direction)?new THREE.Vector3().fromArray(l.direction):null;
    out.push({id:l.id,p:new THREE.Vector3(+p[0],+p[1],+p[2]),d:dir&&dir.lengthSq()>1e-6?dir.normalize():null,col:new THREE.Color(l.color||'#ffe2a8'),k,
      lvl:+l.level||0,kind:l.kind||'',room:l.room||null,r:+l.range>0?+l.range:6,ang:Math.min(1.45,Math.max(0.1,(+l.beam||90)*Math.PI/360)),auto:st==='auto',out:!!l.outdoor})}
  return out}
// the pool: n real lights in the scene (dark until held), a third of them spotlights. Its size goes by the Graphics
// setting only, made on the first frame whether the town has come in yet or not: three.js rebuilds every shader when
// the number of lights changes, which, made only once the town arrived, built all of them twice (the long freezes at
// loading and just after)
function bfLtPool(n){if(n===bfLt.n)return;bfLt.n=n;const ns=Math.min(2,Math.floor(n/3)),fit=(A,m,make)=>{
    while(A.length<m){const o=make();o.castShadow=false;scene.add(o);if(o.target)scene.add(o.target);A.push({o,l:null,B:null,k:0,e:0})}
    while(A.length>m){const s=A.pop();scene.remove(s.o);if(s.o.target)scene.remove(s.o.target);s.o.dispose()}};
  fit(bfLt.pts,n-ns,()=>new THREE.PointLight(0xffffff,0,10,BF_LT_DECAY));fit(bfLt.spots,ns,()=>new THREE.SpotLight(0xffffff,0,10,0.6,0.5,BF_LT_DECAY));bfLt.all=bfLt.pts.concat(bfLt.spots);inLtShSet()}
// the halos of the outdoor lights of the buildings shown (after one is laid, moved or hidden)
function bfLtHalos(){const P=[],C=[],S=[],F=[],v=bfLt.v;
  for(const L of bf.lots){const B=L.b;if(!B||!B.g.visible)continue;B.g.updateMatrixWorld();
    for(const l of B.K.lights)if(l.out){v.copy(l.p).applyMatrix4(B.g.matrixWorld);P.push(v.x,v.y,v.z);C.push(l.col.r,l.col.g,l.col.b);S.push(Math.max(0.5,Math.min(1.6,0.9*l.k)));F.push(0)}}
  if(!bfLt.halos){if(!P.length)return;bfLt.halos=new THREE.Points(new THREE.BufferGeometry(),propHaloMat);bfLt.halos.frustumCulled=false;bfLt.halos.visible=false;scene.add(bfLt.halos)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('col',new THREE.Float32BufferAttribute(C,3));
  g.setAttribute('sz',new THREE.Float32BufferAttribute(S,1));g.setAttribute('fx',new THREE.Float32BufferAttribute(F,1));bfLt.halos.geometry.dispose();bfLt.halos.geometry=g}
// each frame from daynight.js: lamp is how dark it is (0 by day, 1 at night), ll the Lamp light tuning
function bfLightTick(lamp,ll,dt){bfEnvTick();
  for(const e of bfLt.glow.values())e.m.color.copy(e.c).multiplyScalar(e.auto?0.45+0.55*lamp:1);
  if(bfLt.dirty&&bf.lots.length){bfLt.dirty=0;bfLtHalos()}
  if(bfLt.halos)bfLt.halos.visible=lamp>0.01&&bfLt.halos.geometry.attributes.position.count>0;
  // every third of a second: the lit lights nearest the camera take the pool's lights (one that had a light keeps it)
  if((bfLt.t-=dt)<=0){bfLt.t=0.33;const far=TU.bfLtFar,cam=camera.getWorldPosition(bfLt.cam),C=[],v=bfLt.v;let any=false,fill=0;
    for(const L of bf.lots){const B=L.b;if(!B||!B.g.visible||!B.K.lights.length)continue;any=true;
      if(Math.hypot(cam.x-B.g.position.x,cam.z-B.g.position.z)>far+B.rad)continue;B.g.updateMatrixWorld();
      const it=bf.lib[L.id];if(it&&it.width){v.copy(cam);B.g.worldToLocal(v);if(Math.abs(v.x)<it.width/2&&Math.abs(v.z)<it.length/2&&v.y>-0.5&&v.y<8)
        for(const l of B.K.lights){const k=l.auto?lamp*bfRoomK(B,l.room):1;if(k>fill){fill=k;bfLt.inB=B}}}
      for(const l of B.K.lights){if(l.auto&&(lamp<=0.01||bfRoomK(B,l.room)<0.05))continue;v.copy(l.p).applyMatrix4(B.g.matrixWorld);const d=v.distanceTo(cam);if(d<far)C.push({l,B,L,d,x:v.x,y:v.y,z:v.z})}}
    if(!fill)bfLt.inB=null;bfGlPick(cam);bfLt.fill=fill;C.sort((a,b)=>a.d-b.d);bfLt.on=C.length;bfLtPool(bfLtBudget());
    const A=bfLt.all,pick=C.slice(0,A.length),free=[];
    for(const s of A){const i=pick.findIndex(c=>c&&c.l===s.l&&c.B===s.B);if(i<0){s.l=null;free.push(s)}else{s.c=pick[i];pick[i]=null}}
    for(const c of pick){if(!c)continue;const want=!!c.l.d,i=Math.max(0,free.findIndex(s=>!!s.o.isSpotLight===want)),s=free.splice(i,1)[0];s.l=c.l;s.B=c.B;s.c=c;s.k=0}
    bfLt.real=0;
    for(const s of A){const l=s.l,c=s.c,o=s.o;if(!l){o.intensity=0;if(o.castShadow)o.position.set(0,-2000,0);continue}bfLt.real++;
      o.position.set(c.x,c.y,c.z);o.color.copy(l.col);s.e=Math.max(0,Math.min(1,(far-c.d)/5));o.distance=l.r;
      if(o.isSpotLight){if(l.d){v.copy(l.d).transformDirection(s.B.g.matrixWorld);o.angle=l.ang;o.penumbra=0.5;o.distance=l.r*1.35}else{v.set(0,-1,0);o.angle=1.45;o.penumbra=1}
        o.target.position.set(c.x+v.x*5,c.y+v.y*5,c.z+v.z*5)}}
    bfLmTick(A)}
  // a light comes up over a quarter of a second when it takes one of the pool's, and fades toward the edge of the range
  bfLt.fillK+=(bfLt.fill-bfLt.fillK)*Math.min(1,dt*3);BF_FILL.intensity=bfLt.fillK*(TU.bfLtFill??1)*BF_FILL_I*LI*(1-0.7*inRL.k);
  const g=ll*TU.bfLight*BF_LT_I*LI,f=Math.min(1,dt*4);
  for(const s of bfLt.all){const l=s.l;if(!l)continue;s.k=Math.min(1,s.k+f);s.o.intensity=g*l.k*(l.auto?lamp*bfRoomK(s.B,l.room):1)*s.k*s.e*(s.o.isSpotLight&&l.d?1.5:1)}
  bfGlTick(lamp);inRoomTick(dt);if(typeof frTick==='function')frTick(dt,lamp)}
// ---------- lit buildings glow (Medium graphics and up: GFX bfLt) ----------
// The pool's few real lights go to the fixtures nearest the camera, so from the street a shop's room stood dark however
// many lamps it has. Each building whose lights are on now glows inside (core.js glShade): its floors, inside walls and
// furniture take a warm light as from an ambient light, as strong as its lumens over its floor area (BF_GL_LUX lumens a
// square metre is a shop's full glow) times the Tuning bfGlow, in its lights' colour; auto lights only after dusk.
// The box is its walls' middle lines inward, so the outside faces of the walls, the windows and the roof stay as they
// were. Up to 16 buildings within TU.bfGlowFar, nearest first; in the one you are in, the room's own fill takes over.
// Only how it looks: nothing is saved. Daylight's materials are untouched (it adds light, as a lamp does)
const BF_GL_N=16,BF_GL_LUX=40;
// a home's rooms light up one by one (roomlights.js): how lit room r of building B is now (1 where none is kept), and
// its rooms' glow boxes in place of the whole building's (false when it isn't a home)
if(typeof bfRoomK==='undefined')var bfRoomK=()=>1,bfRoomBoxes=()=>false;
// a building kind's glow box and light (building space), kept on the kind; null with no walls or no indoor lights
function bfGlK(L,B){const K=B.K;if(K.gl!==undefined)return K.gl;K.gl=null;const it=bf.lib[L.id];if(!it||!Array.isArray(it.walls)||!it.walls.length)return null;
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const w of it.walls){x0=Math.min(x0,w[0],w[2]);x1=Math.max(x1,w[0],w[2]);z0=Math.min(z0,w[1],w[3]);z1=Math.max(z1,w[1],w[3])}
  const hx=(x1-x0)/2-0.02,hz=(z1-z0)/2-0.02,lv=it.levels||[];if(!(hx>0.5&&hz>0.5))return null;
  const f0=lv.length?+lv[0].floorY||0:0;let top=-1e9;for(const r of it.rooms||[])if(r.ceilingY!=null)top=Math.max(top,+r.ceilingY);
  if(!(top>f0)){const l=lv[lv.length-1];top=l?(+l.floorY||0)+(+l.height||3):(+it.height||3)}
  let a=0,o=0;const col=new THREE.Color(0,0,0);
  for(const l of K.lights){if(l.out)continue;const lm=l.k*l.k*800;if(l.auto)a+=lm;else o+=lm;col.r+=l.col.r*lm;col.g+=l.col.g*lm;col.b+=l.col.b*lm}
  if(!(a+o>0))return null;col.multiplyScalar(1/(a+o));const ar=4*hx*hz*Math.max(1,lv.length)*BF_GL_LUX;
  return K.gl={mx:(x0+x1)/2,mz:(z0+z1)/2,hx,hz,y0:f0-0.1,y1:top+0.05,a:a/ar,o:o/ar,col}}
// every third of a second: the lit buildings nearest the camera
function bfGlPick(cam){const G=[],far=TU.bfGlowFar??55;bfLt.gl=G;if(!(gfxCur&&gfxCur.bfLt)||!((TU.bfGlow??1)>0))return;
  for(const L of bf.lots){const B=L.b;if(!B||!B.g.visible||!B.K.lights.length)continue;const d=Math.hypot(cam.x-B.g.position.x,cam.z-B.g.position.z)-B.rad;
    if(d>far)continue;if(bfRoomBoxes(L,B,d,G))continue;const q=bfGlK(L,B);if(q)G.push({B,q,d})}
  G.sort((a,b)=>a.d-b.d);G.length=Math.min(G.length,BF_GL_N)}
// each frame: their boxes and light, fading out toward the edge of the range
function bfGlTick(lamp){const U=LM_U,far=TU.bfGlowFar??55,gk=(TU.bfGlow??1)*BF_FILL_I*LI;let n=0;
  for(const e of bfLt.gl){const q=e.q,B=e.B,p=B.g.position;
    const s=Math.min(2,q.a*lamp*(q.room||B.bizK!=null?bfRoomK(B,q.room):1)+q.o)*gk*(B===bfLt.inB?1-bfLt.fillK:1)*Math.max(0,Math.min(1,(far-e.d)/10));if(!(s>1e-3))continue;
    const f=B.g.rotation.y,c=Math.cos(f),sn=Math.sin(f);U.uGlA.value[n].set(p.x+q.mx*c+q.mz*sn,p.z-q.mx*sn+q.mz*c,c,sn);
    U.uGlB.value[n].set(q.hx,q.hz,p.y+q.y0,p.y+q.y1);U.uGlC.value[n].set(q.col.r*s,q.col.g*s,q.col.b*s,0);n++}
  U.uGlN.value=n}
// walls stop the lights (core.js LM_U): each light the pool holds gets a mask in its cell of the shared map, a square
// round it as far as it reaches, white where it can see and black in the shadow of every wall of its floor (the
// library's walls, whose doorways are gaps; drawn on the plan, through the building's own turn). Drawn again only when
// the cell's light or its place changes. An indoor light also stops at its room's floor and, with a floor above, its
// ceiling; one outside (on no room's floor) only at the walls
const BF_LM_PX=256,bfLm={cv:null,g:null,key:[]};
// a building material takes the masks (core.js lmShade, under BF_LM), its own onBeforeCompile kept
function lmOn(m){if(!m||m.userData.lm)return m;m.userData.lm=1;m.defines=Object.assign({},m.defines,{BF_LM:''});const old=m.onBeforeCompile,fu={value:1};
  Object.defineProperty(m.userData,'fadeU',{value:fu,enumerable:false,configurable:true,writable:true});
  m.onBeforeCompile=function(sh,r){if(old)old.call(this,sh,r);Object.assign(sh.uniforms,LM_U);sh.uniforms.uBfFade=fu;
    sh.fragmentShader=sh.fragmentShader.replace('void main() {',BF_FADE_FS)};m.needsUpdate=true;return m}
// ---------- fading in (idea 81) ----------
// A building's furniture (within BF_NEAR) and its insides (TU.bfIn) came on all at once as you walked up: they fade in
// over BF_FADE s, each pixel shown or not by a fixed dither pattern against how far in it is (no see-through sorting,
// so it costs nothing once in). A mesh fading carries onBeforeRender/onAfterRender hooks that set its material's
// uBfFade for its own draw (uniformsNeedUpdate) and put it back to 1 for whatever draws with it next; they go when done
const BF_FADE=0.5,BF_FADE_FS='uniform float uBfFade;\nvoid main() {\nif(uBfFade<0.999&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))>uBfFade)discard;\n';
const bfNoHook=THREE.Object3D.prototype.onBeforeRender;
function bfFadeBR(r,s,c,g,m){const u=m&&m.userData.fadeU;if(!u)return;const k=(performance.now()-this.userData.fd)/(BF_FADE*1000);
  if(k>=1){this.onBeforeRender=this.onAfterRender=bfNoHook;delete this.userData.fd;return}u.value=Math.max(0.02,k);m.uniformsNeedUpdate=true}
function bfFadeAR(r,s,c,g,m){const u=m&&m.userData.fadeU;if(u&&u.value!==1){u.value=1;m.uniformsNeedUpdate=true}}
function bfFadeIn(o){if(TU.bfFade===0||renderer.xr.isPresenting)return;const t=performance.now();
  o.traverse(x=>{if(x.isMesh&&!x.isInstancedMesh&&!Array.isArray(x.material)&&x.material&&x.material.userData.fadeU){x.userData.fd=t;x.onBeforeRender=bfFadeBR;x.onAfterRender=bfFadeAR}})}
function bfLmTick(A){const U=LM_U;let n=0;
  if(!bfLm.cv){const cv=document.createElement('canvas');cv.width=4*BF_LM_PX;cv.height=2*BF_LM_PX;bfLm.cv=cv;bfLm.g=cv.getContext('2d');
    const t=new THREE.CanvasTexture(cv);t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=THREE.LinearFilter;U.uLmMap.value=t}
  A.forEach((s,slot)=>{const l=s.l,c=s.c;if(!l||!c||slot>7)return;const it=c.L&&bf.lib[c.L.id];if(!it||!Array.isArray(it.walls))return;
    const M=c.B.g.matrixWorld,h=Math.min(30,Math.max(1,s.o.isSpotLight&&l.d?l.r*1.35:l.r)),lv=l.lvl||0,lvs=it.levels||[];
    const room=(it.rooms||[]).find(r=>(r.level||0)===lv&&bfInPoly(l.p.x,l.p.z,r.outline)),top=lv>=lvs.length-1;
    const wy=y=>new THREE.Vector3(0,y,0).applyMatrix4(M).y,y0=room?wy(room.floorY)-0.1:-1e5,y1=room&&!top?wy(room.ceilingY)+0.2:1e5;
    U.uLmC.value[n].set(c.x,c.y,c.z,h);U.uLmD.value[n].set(slot,y0,y1,0);n++;
    const key=[c.L.id,l.id,c.x.toFixed(2),c.z.toFixed(2),h.toFixed(2)].join('|');if(bfLm.key[slot]===key)return;bfLm.key[slot]=key;
    const g=bfLm.g,ox=(slot%4)*BF_LM_PX,oy=Math.floor(slot/4)*BF_LM_PX,sc=BF_LM_PX/(2*h),v=new THREE.Vector3(),P=(x,z)=>{v.set(x,0,z).applyMatrix4(M);return [v.x,v.z]};
    const tp=q=>[ox+(q[0]-c.x+h)*sc,oy+(q[1]-c.z+h)*sc];
    g.save();g.beginPath();g.rect(ox,oy,BF_LM_PX,BF_LM_PX);g.clip();g.fillStyle='#fff';g.fillRect(ox,oy,BF_LM_PX,BF_LM_PX);g.fillStyle='#000';g.beginPath();
    for(const w of it.walls){if((w[5]||0)!==lv)continue;const a=P(w[0],w[1]),b=P(w[2],w[3]),ux=b[0]-a[0],uz=b[1]-a[1],L2=ux*ux+uz*uz;if(L2<1e-4)continue;
      const k=Math.max(0,Math.min(1,((c.x-a[0])*ux+(c.z-a[1])*uz)/L2)),d=Math.hypot(c.x-a[0]-ux*k,c.z-a[1]-uz*k);if(d<0.03||d>h*1.5)continue;
      const far=q=>{const dx=q[0]-c.x,dz=q[1]-c.z,m=Math.hypot(dx,dz)||1;return [q[0]+dx/m*h*4,q[1]+dz/m*h*4]},Q=[a,b,far(b),far(a)].map(tp);
      g.moveTo(Q[0][0],Q[0][1]);for(let i=1;i<4;i++)g.lineTo(Q[i][0],Q[i][1]);g.closePath()}
    g.fill();g.restore();U.uLmMap.value.needsUpdate=true});
  U.uLmN.value=n}
const bfInPoly=(x,z,P)=>{let r=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])r=!r}return r};
// ---------- the room's own light (High and Ultra: GFX inLight; Ultra adds inSh) ----------
// Inside one of the buildings the room lights itself the way a real one does. A 360° picture is taken from the middle
// of the room the camera is in (a cube camera that sees only that building, its kind's shells, the lights and the sky
// through its windows: layer IN_LAYER), made into an environment (PMREM) and given to the building's inside and
// furniture materials in place of the sky (skyEnv): they are lit by the light bounced round that room (warm under the
// lamps at night, bright from the windows by day) and show it in their steel, glass and polished tops, each as Daylight
// made it (its roughness and metalness), as strongly as TU.bfEnv times TU.inBounce; the flat warm fill (BF_FILL) eases
// back. While you are in it the building's inside also takes shadows, so daylight comes in only through its windows and
// doors and lies on the floor in patches, and on Ultra the pool's spotlights and its first lamp cast shadows (walls stop
// them; an idle one is parked far below the world so its shadow pass draws nothing). Taken twice on the way in (the
// second sees the first's bounce) and every TU.inEvery s, into two environments in turn (one is drawn with while the
// other is made). Out of the room the materials take the sky again. Only how it looks: nothing is saved.
const IN_LAYER=6,inRL={on:false,sh:false,B:null,R:null,rt:null,pm:null,pms:[null,null],i:0,cam:null,k:0,t:0,n:0,mats:new Set()};
function inLightGfx(on,sh){inRL.on=!!on;if(!on)inRoomOut();if(inRL.sh!==!!sh){inRL.sh=!!sh;inLtShSet()}}
function inLtShSet(){const set=(o,v)=>{o.castShadow=v;if(v){o.shadow.mapSize.set(512,512);o.shadow.bias=-0.002;o.shadow.normalBias=0.03;o.shadow.camera.near=0.1}};
  bfLt.spots.forEach(s=>set(s.o,inRL.sh));bfLt.pts.forEach((s,i)=>set(s.o,inRL.sh&&i===0))}
// the building's inside takes shadows (sun, lamps) while you are in it, and stands lit as before when you are not.
// Its insides and furniture cast them only then too: under a roof and onto floors that take none, their shadows were
// never seen from outside, yet every building within 100 ft was drawn again into the sun's shadow map each frame
// (about 650,000 triangles in 845 draws on Main Street)
function inRecv(B,on){B.g.traverse(o=>{if(o.isMesh&&o.userData.inside){o.receiveShadow=on;o.castShadow=on}})}
// its inside and furniture materials take the room (tex) or the sky again (null)
function inMats(B,tex){if(!tex){for(const m of inRL.mats){m.envMap=m.userData.env0||skyEnv;m.envMapIntensity=m.userData.envI0??TU.bfEnv}inRL.mats.clear();return}
  B.g.traverse(o=>{if(!o.isMesh||!(o.userData.inside||o.userData.furn))return;
    for(const m of [].concat(o.material)){if(!m||!m.isMeshStandardMaterial)continue;
      if(!inRL.mats.has(m)){m.userData.env0=m.envMap;m.userData.envI0=m.envMapIntensity;inRL.mats.add(m)}
      m.envMap=tex;m.envMapIntensity=(m.userData.envI0??TU.bfEnv)*(TU.inBounce??1)}})}
function inRoomOut(){if(inRL.B)inRecv(inRL.B,false);inMats(null);inRL.B=inRL.R=null;inRL.n=0;inRL.k=0;inRL.due=false}
function inRoomTick(dt){let R=null,B=null;
  if(inRL.on&&!renderer.xr.isPresenting){const c=camera.position,r=rmRoomAt(c.x,c.z,c.y);if(r&&r.bf&&r.bfL&&r.bfL.b&&r.bfL.b.g.visible){R=r;B=r.bfL.b}}
  if(B!==inRL.B){if(inRL.B)inRecv(inRL.B,false);inMats(null);inRL.B=B;inRL.n=0;inRL.t=0;if(B)inRecv(B,true)}
  if(R!==inRL.R){inRL.R=R;inRL.t=0}
  inRL.k+=((B&&inRL.n?1:0)-inRL.k)*Math.min(1,dt*3);if(inRL.k<0.002)inRL.k=0;
  if(!R)inRL.due=false;else if(!inRL.due&&(inRL.t-=dt)<=0)inRL.due=true}
// the room's picture is taken from the frame, beside the drawing and after the shader gate (main.js), never from the
// tick above: that runs inside the rain's tick, ahead of the gate, so the first picture of a room just walked into
// drew its inside and furniture from six sides before any of it had a shader, and the frame waited out the building of
// them all (the owner's v495 tour: 6.0 s walking into Harbor Light Brewing Co., 1.8 s in v494, all of it in "Rain").
// The gate has kept back what has no shader yet; while it is still building some (3 s at most) the picture waits, so
// the room is caught whole, and the room stands in the sky's light until then, as it did before its first picture
// Its own shaders first: drawn into a cube (a picture, not the screen) the building's materials take another set of
// shaders than the screen's whenever the effects are off, and the gate (main.js) builds only the screen's. So before a
// building's first picture they are built in the background (inWarm) and the room waits in the sky's light, up to 60 s (15 of them for Harbor Light, 20 s to build in the test browser).
// And whatever the gate is still holding back (layers off) stays out of the picture (inLayers): the v505 tour's 4.2 s
// freeze at Harbor Light's door was the picture giving up its 3 s wait for the gate and switching its own layer on for
// every part of the building, held-back ones too, which were then drawn with no shader built
function inRoomDraw(){if(!inRL.due)return;const R=inRL.R,B=inRL.B;if(!R||!B){inRL.due=false;return}
  const now=performance.now();if(inRL.wB!==B){inRL.wB=B;inRL.wOk=false;inRL.wT=now;inWarm(R,B)}if(!inRL.wOk&&now-inRL.wT<60000)return;
  if(typeof shGate==='object'&&shGate.busy){if(!inRL.w0)inRL.w0=now;if(now-inRL.w0<3000)return}
  inRL.due=false;inRL.w0=0;inRL.t=inRL.n<2?0.15:Math.max(1,TU.inEvery||4);try{inCapture(R,B)}catch(e){console.warn('room light',e);inRL.t=5}}
// the building's parts (and its instanced pieces) and every light on the picture's layer, but for what the gate holds back
function inLayers(R,B){const W=typeof shGate==='object'?shGate.wait:null,on=o=>{if(o.layers.mask&&!(W&&W.has(o)))o.layers.enable(IN_LAYER)};
  B.g.traverse(on);const L=R&&R.bfL,I=L&&bf.inst[L.id];if(I)for(const m of I.ms)on(m);
  scene.traverse(o=>{if(o.isLight)o.layers.enable(IN_LAYER)})}
function inWarm(R,B){const t=renderer.getRenderTarget();let p=null;
  try{inRL.rt=envCubeRT(inRL.rt);if(!inRL.cam){inRL.cam=new THREE.CubeCamera(0.05,80,inRL.rt);inRL.cam.layers.set(IN_LAYER);inRL.pm=new THREE.PMREMGenerator(renderer)}
    inLayers(R,B);const L=R&&R.bfL,I=L&&bf.inst[L.id],ms=I?I.ms:[],
      root={isObject3D:true,traverseVisible(cb){B.g.traverseVisible(cb);for(const m of ms)m.traverseVisible(cb)},traverse(cb){B.g.traverse(cb);for(const m of ms)m.traverse(cb)}};
    renderer.setRenderTarget(inRL.rt);if(typeof ltHide==='function')ltHide(ltSl.night===false);p=renderer.compileAsync?renderer.compileAsync(root,inRL.cam.children[0],scene):null}
  catch(e){console.warn('room light warm',e)}finally{if(typeof ltShow==='function')ltShow();renderer.setRenderTarget(t)}
  const done=()=>{if(inRL.wB===B)inRL.wOk=true};if(p&&p.then)p.then(done,done);else done()}
function inCapture(R,B){
  // (its cube the sky's size, envCubeRT below: at 128 px every material of a room was built again as you first walked in)
  inRL.rt=envCubeRT(inRL.rt);
  if(!inRL.cam){inRL.cam=new THREE.CubeCamera(0.05,80,inRL.rt);inRL.cam.layers.set(IN_LAYER);inRL.pm=new THREE.PMREMGenerator(renderer)}inRL.cam.renderTarget=inRL.rt;
  inLayers(R,B);
  inRL.cam.position.set(R.x,Math.min(R.y+1.6,R.top-0.3),R.z);inRL.cam.updateMatrixWorld();
  const au=renderer.shadowMap.autoUpdate,fi=BF_FILL.intensity;renderer.shadowMap.autoUpdate=false;BF_FILL.intensity=0;
  try{inRL.cam.update(renderer,scene)}finally{renderer.shadowMap.autoUpdate=au;BF_FILL.intensity=fi}
  const i=inRL.i;inRL.pms[i]=inRL.pm.fromCubemap(inRL.rt.texture,inRL.pms[i]);inMats(B,inRL.pms[i].texture);inRL.i^=1;inRL.n++}
// the building's materials kept as Daylight House Studio made them (PBR: colour, roughness, metalness, normal and AO maps),
// lit by the game's sky (skyEnv) as well as its sun, so they read as they do in Daylight; without the sky they stood far
// darker than the game's own buildings. How much sky they take is the Tuning bfEnv (read live: bfEnvTick)
// one material for every building's copy of the same one (v517: the town's 1,143 materials were about 200 different
// ones, each building's GLB carrying its own; every material is a switch and a set of uniforms for three.js each frame,
// the main thread's biggest cost on Main Street). Same settings, same pictures (bfTexFp: a picture's size and an 8 x 8
// sample of it, with its tiling) and the same place in the building: inside, furniture and outside kept apart, as a
// room's light (inMats) is laid on the inside ones. Only how many there are changes, not how anything looks
const bfCanonM=new Map(),bfCanonT=new Map(),BF_TX=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','bumpMap','lightMap'];
let bfFpC=null;
function bfTexFp(t){if(t.userData.fp)return t.userData.fp;const im=t.image;let px=t.userData.bfKey||'';// (a packed picture can't be sampled: its key says which it is)
  try{if(!px&&im&&im.width){if(!bfFpC){bfFpC=document.createElement('canvas');bfFpC.width=bfFpC.height=8}const c=bfFpC.getContext('2d',{willReadFrequently:true});
    c.clearRect(0,0,8,8);c.drawImage(im,0,0,8,8);px=Array.from(c.getImageData(0,0,8,8).data).join('.')}}catch(e){}
  if(!px)return t.userData.fp=t.uuid;
  return t.userData.fp=[im.width,im.height,px,t.wrapS,t.wrapT,t.repeat.x,t.repeat.y,t.offset.x,t.offset.y,t.rotation,t.flipY,t.colorSpace,t.channel,t.minFilter,t.magFilter].join('|')}
function bfCanon(m,tag){if(!m||!m.isMeshStandardMaterial||TU.bfShare===0)return m;
  for(const k of BF_TX){const t=m[k];if(t&&t.isTexture){const f=bfTexFp(t);const c=bfCanonT.get(f);if(c)m[k]=c;else bfCanonT.set(f,t)}}
  const n=x=>typeof x==='number'?+x.toFixed(4):x,col=c=>c?c.getHex():'';
  const k=JSON.stringify([tag,m.type,m.name,col(m.color),n(m.roughness),n(m.metalness),col(m.emissive),n(m.emissiveIntensity),n(m.opacity),m.transparent,m.side,
    n(m.transmission||0),n(m.thickness||0),n(m.ior||0),col(m.sheenColor),n(m.clearcoat||0),n(m.alphaTest),m.vertexColors,m.flatShading,m.depthWrite,m.depthTest,m.blending,
    m.normalScale?[n(m.normalScale.x),n(m.normalScale.y)]:0,n(m.aoMapIntensity),n(m.envMapIntensity),m.envMap&&m.envMap.uuid,JSON.stringify(m.defines||{}),
    JSON.stringify(m.userData),BF_TX.map(q=>m[q]?m[q].uuid:'')]);
  const c=bfCanonM.get(k);if(c)return c;bfCanonM.set(k,m);return m}
function bfPhong(m){if(!m||!m.isMeshStandardMaterial)return m;if(bfMats.has(m))return bfMats.get(m);lmOn(m);if(typeof cdPatch==='function'&&!(m.metalness>0.5)&&m.roughness>0.35)cdPatch(m);if(typeof frPatch==='function')frPatch(m);if(typeof snPatch==='function')snPatch(m,0);
  m.envMap=skyEnv;m.envMapIntensity=TU.bfEnv;m.needsUpdate=true;bfMats.set(m,m);if(m.name==='shingle')bfRoofs.set(m,{r:m.roughness,c:m.color.clone()});return m}
// the street in the town's glass (gfx.js stProbe, High and Ultra): near the town a 360° picture of the street is taken
// where you are (at most 6 m up), one of its six sides a frame at 128 px with the grass and undergrowth left out, every
// TU.stEvery s or after you move 15 m, made into an environment (PMREM) and given to the buildings' glass and polished
// metal (bfShiny) and the town's paving with its puddles in place of the sky, so shop windows and steel show the buildings, cars and lamps across the street,
// lit as they are now (night too). Away from the town (130 m from any building) they take the sky again. Looks only
const stPr={on:false,rt:null,cam:null,pm:null,pms:[null,null],i:0,face:-1,t:0,x:1e9,z:1e9,live:false,mats:new Set()};
const bfShiny=m=>m&&m.isMeshStandardMaterial&&(m.userData.bfSh!==undefined?!!m.userData.bfSh:m.transmission>0||(m.transparent&&m.opacity<0.9)||m.metalness>0.5||m.roughness<0.3||/glass|window|mirror|chrome/i.test(m.name||''));
function stProbeGfx(on){stPr.on=!!on;if(!on)stProbeOff()}
function stProbeOff(){for(const m of stPr.mats)if(!inRL.mats.has(m))m.envMap=skyEnv;stPr.mats.clear();stPr.pud=null;stPr.live=false;stPr.face=-1}
// a reflection's cube (the street's here, a room's above) is the size of the sky's own (core.js skyEnvRT): three.js
// builds a material's shader for the size of the environment it holds, so a picture of another size (128 px against the
// sky's 256 on High since v486) was another shader for every material that took it, built in the frame that first drew it
function envCubeRT(rt){const n=skyEnvRT.width;if(rt&&rt.width===n)return rt;if(rt)rt.dispose();return new THREE.WebGLCubeRenderTarget(n,{type:THREE.HalfFloatType,generateMipmaps:false})}
const stProbeCan=()=>stPr.on&&!renderer.xr.isPresenting&&!(typeof edOn!=='undefined'&&edOn)&&!!bf.lots&&bf.lots.length>0;
function stProbeNear(){const c=camera.position;let d=1e9;for(const L of bf.lots)d=Math.min(d,(L.x-c.x)**2+(L.z-c.z)**2);return Math.sqrt(d)}
// for the loading cover (start.js): you start near the town and its first picture is still to take
function stProbeWait(){return stProbeCan()&&!stPr.live&&!document.hidden&&(stPr.face>=0||stProbeNear()<=90)}
// Drawn with the frame (main.js, straight before the picture itself), never from the lights' tick as v486 to v488 did.
// There it drew behind the loading cover from the moment the first building arrived, whatever was being built: each
// side waited for every shader in its view, one after another (the 13 s and 7 s freezes at 7 s into the owner's v488
// loading and the 11 s one at 48 s, 40 and 56 s on a first visit), built about 180 shaders for materials whose pictures
// had not arrived (never used again), kept landing in the lamps' other set (19 s grown to 27) and held up the town's
// buildings behind it all. In play it drew ahead of the shader gate (main.js shGateTick) and drew the far world still
// held back: the 12 and 16 s "Rain" freezes of the same report. Now: behind the cover it takes its first picture as
// the last step, once everything else is built (LOADP.rest; the cover waits for it, stProbeWait); a frame that is
// not drawn (loadHold) draws no side either; the gate has already kept back what has no shader yet; and the far
// world not built yet is left out of it as it is of the frame (main.js warmFarHide)
function stProbeDraw(){if(!stProbeCan()||!LOADP.done&&!LOADP.rest)return;
  const c=camera.position,now=performance.now();
  if(stPr.face<0){if(now<stPr.t&&Math.hypot(c.x-stPr.x,c.z-stPr.z)<15)return;
    if(stProbeNear()>(stPr.live?130:90)){if(stPr.live)stProbeOff();stPr.t=now+2000;return}
    if(stPr.rt&&stPr.rt.width!==skyEnvRT.width)stProbeOff();stPr.rt=envCubeRT(stPr.rt);
    if(!stPr.cam){stPr.cam=new THREE.CubeCamera(0.3,400,stPr.rt);stPr.cam.children.forEach(k=>k.userData.stProbe=1);stPr.pm=new THREE.PMREMGenerator(renderer)}
    const g=surfAt(c.x,c.z);stPr.cam.position.set(c.x,Math.min(c.y,g+6),c.z);stPr.cam.updateMatrixWorld();stPr.x=c.x;stPr.z=c.z;stPr.face=0}
  const cc=stPr.cam;if(cc.coordinateSystem!==renderer.coordinateSystem){cc.coordinateSystem=renderer.coordinateSystem;cc.updateCoordinateSystem()}
  const hide=[tufts,turfGroup,...brushIMs].filter(o=>o.visible),rt0=renderer.getRenderTarget(),au=renderer.shadowMap.autoUpdate,xr=renderer.xr.enabled,f=stPr.face;
  hide.forEach(o=>o.visible=false);renderer.shadowMap.autoUpdate=false;renderer.xr.enabled=false;
  try{renderer.setRenderTarget(stPr.rt,f);renderer.render(scene,cc.children[f])}
  finally{renderer.setRenderTarget(rt0);renderer.shadowMap.autoUpdate=au;renderer.xr.enabled=xr;hide.forEach(o=>o.visible=true)}
  if(++stPr.face<6){if(performance.now()-now>80)pfMark('Street reflection drawn',now,'side '+(f+1));return}
  stPr.face=-1;stPr.t=performance.now()+1000*Math.max(1,TU.stEvery??6);
  const i=stPr.i;stPr.pms[i]=stPr.pm.fromCubemap(stPr.rt.texture,stPr.pms[i]);stPr.i^=1;stPr.live=true;const tex=stPr.pms[i].texture;
  for(const m of bfMats.values())if(bfShiny(m)&&!inRL.mats.has(m)){m.envMap=tex;stPr.mats.add(m)}
  // the paving that takes puddles (rain.js pudPatch): its puddles and wet sheen show the street too where the
  // on-screen reflection runs out (looked for again every fifth picture, as the town's paving can change)
  if(!stPr.pud||(stPr.n=(stPr.n||0)+1)%5===0){const S=new Set();scene.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(m&&m.userData&&m.userData.pudP&&(m.envMap===skyEnv||stPr.mats.has(m)))S.add(m)});stPr.pud=S}
  for(const m of stPr.pud){m.envMap=tex;stPr.mats.add(m)}
  if(performance.now()-now>80)pfMark('Street reflection drawn',now,'side 6 and the picture made')}
stProbeGfx(gfxCur.stProbe);

// the street baked into the town's glass (idea 28, gfx.js stBake, High and Ultra): with the live street (stProbe) off, the
// shop windows and polished metal within 170 m of Main Street's middle take a 360° picture of the street taken ahead of
// time (tools/bake_street.js: textures/street_env_day.jpg and _night.jpg, the scale each was stored at in
// street_env.json), turned into a cube the sky's size once it has loaded (envCubeRT: the same shaders as the sky gives
// them), the night one after dark. Nothing draws the scene for it. Away from there they take the sky again
const stBk={on:false,info:null,tex:[null,null],rt:[null,null],busy:false,cur:-1,t:0,mats:new Set()};
function stBakeGfx(on){stBk.on=!!on;if(!on)stBakeOff()}
function stBakeOff(){for(const m of stBk.mats){if(!inRL.mats.has(m)&&!stPr.mats.has(m))m.envMap=skyEnv;m.envMapIntensity=TU.bfEnv}stBk.mats.clear();stBk.cur=-1}
// the pictures come in as plain images (their jpg, not the packed twin: stBakeCube reads their pixels)
function stBakeLoad(){stBk.busy=true;fetch('textures/street_env.json').then(r=>r.json()).then(j=>{stBk.info=j;
  ['day','night'].forEach((n,i)=>{const im=new Image();im.onload=()=>{stBk.tex[i]={image:im}};im.src='textures/street_env_'+n+'.jpg'})}).catch(()=>{stBk.info=false})}
// A 360° picture turned into a cube n across in plain code, no shader and no draw (Dec 16, v617). three.js's own way
// (fromEquirectangularTexture) builds a new shader each call and draws with it at once: behind the cover on the owner's
// PC that took 2.3 to 9 s a cube with the card idle (v616 load reports, rows 650 to 655), 5 to 18 s of the load.
// The faces are laid out as three.js reads a plain cube texture (x mirrored), so the cube shows what the old one did
function stBakeCube(im,n){const W=512,H=256,c=document.createElement('canvas');c.width=W;c.height=H;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,W,H);const S=g.getImageData(0,0,W,H).data,faces=[];
  for(let f=0;f<6;f++){const fc=document.createElement('canvas');fc.width=fc.height=n;const fg=fc.getContext('2d'),D=fg.createImageData(n,n),o=D.data;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){let r=0,gg=0,bl=0;
      for(let k=0;k<4;k++){const a=2*(x+0.25+0.5*(k&1))/n-1,b=2*(y+0.25+0.5*(k>>1))/n-1;let gx,gy,gz;
        if(f===0){gx=1;gy=-b;gz=-a}else if(f===1){gx=-1;gy=-b;gz=a}else if(f===2){gx=a;gy=1;gz=b}else if(f===3){gx=a;gy=-1;gz=-b}else if(f===4){gx=a;gy=-b;gz=1}else{gx=-a;gy=-b;gz=-1}
        const dx=-gx,l=Math.hypot(gx,gy,gz),u=Math.atan2(gz,dx)/(2*Math.PI)+0.5,v=Math.asin(gy/l)/Math.PI+0.5;
        const px=Math.min(W-1,Math.max(0,u*W|0)),py=Math.min(H-1,Math.max(0,(1-v)*H|0)),q=(py*W+px)*4;r+=S[q];gg+=S[q+1];bl+=S[q+2]}
      const q=(y*n+x)*4;o[q]=r/4;o[q+1]=gg/4;o[q+2]=bl/4;o[q+3]=255}
    fg.putImageData(D,0,0);faces.push(fc)}
  const t=new THREE.CubeTexture(faces);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;
  return{texture:t,width:n,dispose(){t.dispose()}}}
function stBakeTick(dt){if(!stBk.on||stPr.live||!bf.lots||!bf.lots.length||renderer.xr.isPresenting||(stBk.t-=dt)>0)return;stBk.t=1;
  if(!stBk.busy&&(LOADP.rest||LOADP.done||!loadHold()))stBakeLoad();const I=stBk.info;if(!I)return;
  const c=camera.position;if(Math.hypot(c.x-I.x,c.z-I.z)>170){if(stBk.cur>=0)stBakeOff();return}
  const i=dayKU.value<0.35?1:0,tex=stBk.tex[i];if(!tex||!tex.image)return;
  const rt=stBk.rt[i];if(!rt||rt.width!==skyEnvRT.width)return;
  // day: the picture's own light times how much of the day's light there is now (it was taken at 2 PM)
  const k=(i?I.k.night:I.k.day*(0.25+0.75*dayKU.value))*(TU.stBake??1);
  for(const m of bfMats.values())if(bfShiny(m)&&!inRL.mats.has(m)){if(m.envMap!==rt.texture){m.envMap=rt.texture;stBk.mats.add(m)}m.envMapIntensity=TU.bfEnv*k}
  stBk.cur=i}
// The two cubes are made from the frame (main.js, beside stProbeDraw), one a frame, as soon as their pictures are in, and
// behind the loading cover (stBakeWait, start.js): never from the tick and never when you first walk up to the street.
// Made there (v579 and before, on coming within 170 m, and the night one at dusk) the PC's tour froze 4.1 s inside the
// time-of-day tick. Each cube's blurred copy is made at once too (core.js skyEnvBake's speck, lent the cube)
function stBakeDraw(){if(!stBk.on||!stBk.info||renderer.xr.isPresenting)return;
  for(let i=0;i<2;i++){const tex=stBk.tex[i];if(!tex||!tex.image)continue;let rt=stBk.rt[i];if(rt&&rt.width===skyEnvRT.width)continue;
    if(rt)rt.dispose();rt=stBk.rt[i]=stBakeCube(tex.image,skyEnvRT.width);if(stBk.cur===i)stBk.cur=-1;
    const m=skyEnvBakeS.children[0].material;m.envMap=rt.texture;skyEnvBake();m.envMap=skyEnv;return}}
function stBakeWait(){if(stBk.on&&!stBk.busy&&bf.lots&&bf.lots.length)stBakeLoad();return stBk.on&&stBk.info!==false&&!document.hidden&&!renderer.xr.isPresenting&&!!bf.lots&&bf.lots.length>0&&!(stBk.rt[0]&&stBk.rt[1]&&stBk.rt[0].width===skyEnvRT.width&&stBk.rt[1].width===skyEnvRT.width)}
stBakeGfx(gfxCur.stBake);
// (item 219, Tuning roofWet) the town's shingle roofs in rain: as everything gets wet (rain.js wetAll, which lingers and
// dries after the rain) they darken, with only a little sheen (v605: at 42% less roughness the PC showed the sky's cloud
// as a grey splotch across a house roof), by their own colour and roughness; no shader changes
const bfRoofs=new Map();let bfRoofK=-1;
function bfRoofTick(){const k=Math.round((typeof wetAllU==='object'?wetAllU.value:0)*Math.min(2,TU.roofWet??1)*50)/50;if(k===bfRoofK)return;bfRoofK=k;
  for(const [m,b] of bfRoofs){m.roughness=b.r*(1-0.1*Math.min(1,k));m.color.copy(b.c).multiplyScalar(1-0.26*Math.min(1,k))}}
let bfEnvK=-1;function bfEnvTick(){bfRoofTick();if(TU.bfEnv===bfEnvK)return;bfEnvK=TU.bfEnv;for(const m of bfMats.values()){m.envMapIntensity=bfEnvK;m.userData.envI0=bfEnvK}}
// Plain parts joined (v540, TU.bfJoin). Three in four of a building's materials carry no picture at all: a colour, a
// roughness and a metalness (a chair's legs, a shelf, a door's paint, the trim). Each was a draw of its own: a pub's
// furniture alone was 98. Those of one kind (the same place in the building, side, shine class and every other setting)
// become one mesh with one material shared by the whole town, each part's colour, roughness and metalness carried per
// vertex (the colour as three.js's vertex colours; the other two in the attribute bfRM, multiplied in where the
// material's own are read), so every pixel is shaded with the same numbers as before. Left as they were: anything with
// a picture, glass and other see-through parts, glowing ones, and special materials (clearcoat, transmission).
const bfMgM=new Map();
function bfMgKey(m,tag){if(!m||Array.isArray(m)||m.type!=='MeshStandardMaterial'||m.transparent||m.opacity<1||m.alphaTest>0||m.wireframe||!m.depthWrite||!m.depthTest||m.blending!==THREE.NormalBlending||
    (m.emissive&&m.emissive.getHex()&&m.emissiveIntensity>0)||m.envMap!==skyEnv)return null;for(const k of BF_TX)if(m[k])return null;
  const u=Object.assign({},m.userData);delete u.lm;delete u.envI0;delete u.env0;delete u.vk;
  return JSON.stringify([tag,m.side,m.shadowSide,m.flatShading,+(m.envMapIntensity||0).toFixed(4),bfShiny(m)?1:0,m.fog,m.dithering,m.polygonOffset,JSON.stringify(u)])}
function bfMgMat(m0,key){let m=bfMgM.get(key);if(m)return m;const sh=bfShiny(m0)?1:0;m=m0.clone();m.name='bfJoined';m.color.set(0xffffff);m.roughness=1;m.metalness=1;m.vertexColors=true;
  delete m.userData.lm;delete m.userData.env0;delete m.userData.envI0;delete m.userData.vk;delete m.userData.snP;m.userData.bfSh=sh;m.defines=Object.assign({},m.defines,{BF_MG:''});
  m.onBeforeCompile=function(s){s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 bfRM;varying vec2 vBfRM;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBfRM=bfRM;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vBfRM;').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=vBfRM.x;').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=vBfRM.y;')};
  bfMgM.set(key,m);return bfPhong(m)}
function bfJoin(L,tag,merge){if(TU.bfJoin===0)return L;const by=new Map(),out=[];
  for(const x of L){const k=bfMgKey(x.mat,tag+(x.inside?'i':'o'));if(!k||!x.geo.attributes.position){out.push(x);continue}if(!by.has(k))by.set(k,[]);by.get(k).push(x)}
  for(const [k,A] of by){if(A.length<2){out.push(A[0]);continue}const G=[];
    for(const x of A){const g=x.geo,P=g.attributes.position,n=P.count,h=new THREE.BufferGeometry();if(!g.attributes.normal)g.computeVertexNormals();
      h.setAttribute('position',P);h.setAttribute('normal',g.attributes.normal);const C=new Float32Array(n*3),R=new Float32Array(n*2),c=x.mat.color,V=x.mat.vertexColors?g.attributes.color:null;
      // (a part that already had colours per vertex keeps them, times its material's colour as three.js does)
      for(let i=0;i<n;i++){C[i*3]=c.r*(V?V.getX(i):1);C[i*3+1]=c.g*(V?V.getY(i):1);C[i*3+2]=c.b*(V?V.getZ(i):1);R[i*2]=x.mat.roughness;R[i*2+1]=x.mat.metalness}
      h.setAttribute('color',new THREE.BufferAttribute(C,3));h.setAttribute('bfRM',new THREE.BufferAttribute(R,2));
      if(g.index)h.setIndex(g.index);else{const I=new Uint32Array(n);for(let i=0;i<n;i++)I[i]=i;h.setIndex(new THREE.BufferAttribute(I,1))}G.push(h)}
    const geo=merge(G);if(!geo){out.push(...A);continue}out.push({mat:bfMgMat(A[0].mat,k),geo,inside:A[0].inside})}
  return out}
function bfPack(root,merge,it){const col=root.getObjectByName('Collision');if(col)col.removeFromParent();root.updateMatrixWorld(true);
  // its lights (the library entry's, or the same list in the model's own extras.forge.game): with a list, each fixture
  // that is not switched off glows in its light's colour (bfLtGlow); with none, every ceiling light glows as before
  let gm=null;root.traverse(o=>{if(!gm&&o.userData&&o.userData.forge&&o.userData.forge.game)gm=o.userData.forge.game});
  const LS=it&&Array.isArray(it.lights)?it.lights:gm&&Array.isArray(gm.lights)?gm.lights:null,LG=it&&it.lighting||gm&&gm.lighting||null,glow=LS?bfLtGlow(root,LS,LG):null;
  root.traverse(o=>{if(!o.isMesh)return;let lit=false;if(!LS)for(let q=o;q&&q!==root;q=q.parent)if(q.userData&&q.userData.kind==='light')lit=true;
    const fl=it&&BF_FLOOR[it.id]&&/_floor$/i.test(o.name)&&!Array.isArray(o.material)?BF_FLOOR[it.id]:null;
    o.material=fl?bfFloorMat(fl,bfUvPerM(o)):glow&&glow.has(o)?glow.get(o):lit?BF_GLOW:Array.isArray(o.material)?o.material.map(bfPhong):bfPhong(o.material)});
  const plain=g=>{const h=new THREE.BufferGeometry();for(const [n,at] of Object.entries(g.attributes)){const f=new Float32Array(at.count*at.itemSize);
      for(let i=0;i<at.count;i++)for(let k=0;k<at.itemSize;k++)f[i*at.itemSize+k]=at.getComponent(i,k);h.setAttribute(n,new THREE.BufferAttribute(f,at.itemSize))}
    if(g.index)h.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.index.array),1));return h};
  const group=(list,inv)=>{const G=new Map();for(const o of list){const g=o.geometry,k=o.material.uuid+Object.keys(g.attributes).sort().join(',')+(g.index?'+i':'');
      if(!G.has(k))G.set(k,{mat:o.material,list:[]});G.get(k).list.push(plain(g).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld)))}
    return [...G.values()].map(x=>({mat:x.mat,geo:x.list.length>1?merge(x.list):x.list[0]})).filter(x=>x.geo).map(x=>Object.assign(x,{inside:inside(x.geo)}))};
  // what is all inside the walls and under the roof (floors, inside paint, furniture) takes no shadows: the game's own
  // buildings' rooms stand lit, where the building's own walls and roof would leave a Forge building dark inside
  const BB=new THREE.Box3().setFromObject(root),inside=g=>{const P=g.attributes.position;if(!P)return false;
    for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);if(x<BB.min.x+0.12||x>BB.max.x-0.12||z<BB.min.z+0.12||z>BB.max.z-0.12||y>BB.max.y-0.3)return false}return true};
  const I=new THREE.Matrix4(),stat=[],furn=[],leaves=[],items=[];let F=null;
  // (the shingle roofs as triangles in building space, for the icicles along their eaves: snow.js iceEaves)
  const roofs=[];
  root.traverse(o=>{if(o.name==='Furniture'&&!F)F=o;if(o.userData&&o.userData.type==='doorLeaf')leaves.push(o)});
  root.traverse(o=>{if(!o.isMesh)return;let leaf=false,fu=false;for(let q=o;q&&q!==root;q=q.parent){if(q.userData&&q.userData.type==='doorLeaf')leaf=true;if(q===F)fu=true}if(!leaf)(fu?furn:stat).push(o);
    if(!leaf&&!fu&&!Array.isArray(o.material)&&o.material&&o.material.name==='shingle'){const g0=plain(o.geometry),g=g0.index?g0.toNonIndexed():g0;g.applyMatrix4(o.matrixWorld);const P=g.attributes.position;roofs.push(Float32Array.from({length:P.count*3},(_,i)=>P.getComponent(i/3|0,i%3)));g.dispose()}});
  // each piece of furniture: its kind, floor, box ([x, z, half x, half z, bottom, top], building space) and a dining
  // table's chairs
  if(F)for(const c of F.children){const u=c.userData||{},b=new THREE.Box3().setFromObject(c);if(b.isEmpty())continue;
    items.push({kind:u.kind||'',lvl:u.level||0,box:[(b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2,(b.max.x-b.min.x)/2,(b.max.z-b.min.z)/2,b.min.y,b.max.y],chairs:u.kind==='dining'?bfChairs(c):null,spots:bfKSpots(c,u.kind)})}
  bfSeatAim(items);
  // its windows and outside doors (the model's nodes tagged window or door; a door the library calls exterior), each as
  // its box in building space: the openings the town outside is seen through from inside (bfEnc)
  const ext=new Set((it&&it.doors||[]).filter(d=>d.exterior).map(d=>d.id)),ports=[];
  root.traverse(o=>{const u=o.userData||{};if(u.type!=='window'&&!(u.type==='door'&&ext.has(u.id)))return;const b=new THREE.Box3().setFromObject(o);if(!b.isEmpty())ports.push([b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z])});
  // the door leaves as they stand shut, merged by material, the outside doors' apart from the inside ones' (bfTick: a
  // building draws these while all its doors are shut, its leaves one by one only while one swings; in town the leaves
  // one by one were some 400 of the 1,100 draws and 570 shadow draws a frame, owner's v508 tour)
  const shut=x=>{const P=[];for(const L of leaves)if(ext.has(L.userData.door)===x)L.traverse(o=>{if(o.isMesh)P.push(o)});return group(P,I)};
  // (the shell's materials take lying snow on what faces up, snow.js snPatch: roofs, sills, porch roofs; furniture never)
  const canon=(L,t)=>{for(const x of L)x.mat=Array.isArray(x.mat)?x.mat:bfCanon(x.mat,t+(x.inside?'i':'o'));const J=bfJoin(L,t,merge);
    if(t==='s'&&typeof snPatch==='function')for(const x of J)if(!Array.isArray(x.mat))snPatch(x.mat,1);return J};
  return {roofs,stat:canon(group(stat,I),'s'),furn:canon(group(furn,I),'f'),items,ports,lights:bfLtPack(LS,LG),shutE:bfJoin(shut(true),'e',merge),shutI:bfJoin(shut(false),'d',merge),
    leaves:leaves.map(L=>{const m=L.matrixWorld.clone(),p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3();m.decompose(p,q,s);
      const li=m.clone().invert(),parts=[];L.traverse(o=>{if(o.isMesh)parts.push(o)});return {p,q,s,door:L.userData.door,ext:ext.has(L.userData.door),swing:L.userData.swing||1,parts:group(parts,li)}})}}
// every frame (mainTick): each door's leaves follow its door (opened by rmDoorsTick), and furniture shows only near
// (and its insides within TU.bfIn, its door leaves within TU.bfDoor)
// Seen from outside (v540, TU.bfSee): a building's furniture and insides are drawn only while one of its windows or
// outside doors is in view (the openings bfPack lists: K.ports), since nothing else shows them; walking a street, the
// buildings beside and behind you drew their rooms all the same. Always drawn: from within the building's own reach
// (you may be in it), a building with a roof deck (its furniture stands under the sky) or with no openings listed, and
// whatever furniture is not wholly inside the walls (a porch's). The view is this frame's camera, a yard wider all round.
const bfVw={fr:new THREE.Frustum(),m:new THREE.Matrix4(),s:new THREE.Sphere(),f:-1};
function bfSeen(B,L,d2){const P=B.K.ports;if(TU.bfSee===0||!P||!P.length||renderer.xr.isPresenting||(typeof edOn!=='undefined'&&edOn)||d2<(B.rad+2)*(B.rad+2))return true;
  if(B.deck===undefined){const it=bf.lib[L.id];B.deck=!!(it&&(it.rooms||[]).some(r=>r.open))}if(B.deck)return true;
  const e=B.g.matrixWorld.elements,k=e[12]+e[13]*7+e[14]*13+e[0]*17+e[2]*19;
  if(B.pwK!==k){B.pwK=k;const v=new THREE.Vector3();B.pw=P.map(p=>{v.set((p[0]+p[3])/2,(p[1]+p[4])/2,(p[2]+p[5])/2).applyMatrix4(B.g.matrixWorld);return [v.x,v.y,v.z,Math.hypot(p[3]-p[0],p[4]-p[1],p[5]-p[2])/2+1]})}
  const S=bfVw.s;for(const q of B.pw){S.center.set(q[0],q[1],q[2]);S.radius=q[3];if(bfVw.fr.intersectsSphere(S))return true}return false}
function bfTick(dt){const ri=TU.bfIn||0,rd=TU.bfDoor||0;camera.updateMatrixWorld();bfVw.fr.setFromProjectionMatrix(bfVw.m.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix),camera.coordinateSystem,camera.reversedDepth);
  for(const L of bf.lots){const B=L.b;if(!B||!B.g.visible)continue;const dx=camera.position.x-B.g.position.x,dz=camera.position.z-B.g.position.z,d2=dx*dx+dz*dz;
    const fu=B.cut||d2<BF_NEAR*BF_NEAR,in0=B.cut||!ri||d2<(ri+B.rad)*(ri+B.rad),seen=B.cut||!(fu||in0)||bfSeen(B,L,d2),ins=in0&&seen,lv=!rd||d2<(rd+B.rad)*(rd+B.rad);if(fu&&!B.furn.visible)bfFadeIn(B.furn);if(ins&&!B.ins.visible)bfFadeIn(B.ins);B.furn.visible=fu;B.ins.visible=ins;let open=false;
    if(B.fSeen!==seen){B.fSeen=seen;for(const o of B.furn.children)if(o.userData.inside){if(seen&&!o.visible&&fu)bfFadeIn(o);o.visible=seen}}
    for(const D of B.doors){const a=D.d.a;if(a)open=true;if(a===D.a)continue;D.a=a;for(const l of D.leaves)l.o.quaternion.copy(l.q).multiply(bf.qa.setFromAxisAngle(bf.ay,l.swing*BF_OPEN*a))}
    // the leaves: shut, the building's merged (bfPack shutE, shutI); while a door swings, each leaf by itself. An inside
    // door's leaf shows with the insides (TU.bfIn), an outside door's within TU.bfDoor
    B.lvs.visible=open&&lv;B.shE.visible=!open&&lv;B.shI.visible=!open&&ins;B.djOn=!open&&lv;if(open&&B.lvIn!==ins){B.lvIn=ins;for(const o of B.lvI)o.visible=ins}}
  bfDoorJoinFill()}
// The town's shut outside doors joined (Dec 10). Each building drew its shut doors by itself, a mesh a material: on the
// PC's v596 tour they were the largest group of draws on Main Street at night (121 of 813), where the main thread, not
// the card, sets the frame rate (16 to 18 ms). A shut door stands still and the buildings' door parts look alike (the
// joined vertex-colour part, the frames, the handles), so every building's parts of one look (bfDjKey: the same
// material, or one equal in every number that draws it) are one mesh for the whole town, in the world's space, as the
// far parked cars are (townfolk.js tfParkJoin): which buildings a mesh shows is its index list, written again only
// when a building's doors start or stop being drawn shut (B.djOn above: a door swinging, the doors' distance) or it
// is hidden. The glass stays each building's own (see-through things are sorted a mesh at a time). Built again when a
// building arrives, moves or goes, once that has stood for half a second; until then each building draws its own.
// TU.bfDoorJoin 0: off
function bfDjKey(m){const M=m.material,g=m.geometry;if(Array.isArray(M)||M.transparent||!g.index||!g.attributes.position)return '';
  return Object.keys(g.attributes).sort().join(',')+'|'+[M.type,M.color?M.color.getHex():0,M.roughness,M.metalness,M.side,M.map?M.map.uuid:0,M.normalMap?M.normalMap.uuid:0,M.roughnessMap?M.roughnessMap.uuid:0,M.metalnessMap?M.metalnessMap.uuid:0,M.aoMap?M.aoMap.uuid:0,M.vertexColors?1:0,
    M.emissive?M.emissive.getHex():0,M.emissiveMap?M.emissiveMap.uuid:0,M.emissiveIntensity,M.alphaTest,M.opacity,M.envMapIntensity,M.flatShading?1:0,M.customProgramCacheKey?M.customProgramCacheKey():''].join('/')}
function bfDoorJoinOff(){const J=bf.dj;if(!J)return;for(const m of J.own)m.visible=true;for(const E of J.E){scene.remove(E.m);E.m.geometry.dispose()}bf.dj=null}
function bfDoorJoin(sig){bfDoorJoinOff();const J=bf.dj={sig,ls:-1,E:[],own:[],up:0,upT:0},by=new Map(),v=new THREE.Vector3(),nm=new THREE.Matrix3();
  for(const L of bf.lots){const B=L.b;if(!B||!B.shE)continue;B.g.updateMatrixWorld(true);
    for(const m of B.shE.children){const k=bfDjKey(m);if(!k)continue;let E=by.get(k);if(!E){E={mat:m.material,L:[],nv:0,ni:0};by.set(k,E)}E.L.push({B,m});E.nv+=m.geometry.attributes.position.count;E.ni+=m.geometry.index.count}}
  for(const E of by.values()){if(E.L.length<2)continue;J.E.push(E);const g0=E.L[0].m.geometry,A={};for(const k in g0.attributes)A[k]=new Float32Array(E.nv*g0.attributes[k].itemSize);
    const I=E.full=new Uint32Array(E.ni);let o=0,q=0;
    for(const e of E.L){const g=e.m.geometry,n=g.attributes.position.count,ix=g.index,M=e.m.matrixWorld;nm.getNormalMatrix(M);
      for(const k in A){const S=g.attributes[k],z=S.itemSize,D=A[k];
        for(let i=0;i<n;i++){const a=(o+i)*z;
          if(k==='position'){v.fromBufferAttribute(S,i).applyMatrix4(M);D[a]=v.x;D[a+1]=v.y;D[a+2]=v.z}
          else if(k==='normal'){v.fromBufferAttribute(S,i).applyMatrix3(nm).normalize();D[a]=v.x;D[a+1]=v.y;D[a+2]=v.z}
          else{D[a]=S.getX(i);if(z>1)D[a+1]=S.getY(i);if(z>2)D[a+2]=S.getZ(i);if(z>3)D[a+3]=S.getW(i)}}}
      e.i0=q;e.n=ix.count;for(let i=0;i<ix.count;i++)I[q++]=ix.getX(i)+o;o+=n;J.own.push(e.m)}
    const g=new THREE.BufferGeometry();for(const k in A)g.setAttribute(k,new THREE.BufferAttribute(A[k],g0.attributes[k].itemSize));
    const ix=new THREE.BufferAttribute(new Uint32Array(E.ni),1);ix.setUsage(THREE.DynamicDrawUsage);g.setIndex(ix);g.setDrawRange(0,0);g.computeBoundingSphere();
    const m=E.m=new THREE.Mesh(g,E.mat);m.name='bfdoors';m.castShadow=m.receiveShadow=true;m.visible=false;m.matrixAutoUpdate=false;scene.add(m)}
  return J}
// once a frame, from bfTick
function bfDoorJoinFill(){if(TU.bfDoorJoin===0){if(bf.dj)bfDoorJoinOff();return}let sig=0,ls=0,i=0;
  for(const L of bf.lots){const B=L.b;if(!B||!B.shE)continue;i++;const g=B.g,p=g.position;sig+=(p.x*3.1+p.z*1.7+p.y*0.9+g.rotation.y*5.3+1)*i;if(g.visible&&B.djOn)ls+=i*(i+7)+1e6}
  let J=bf.dj;
  // (a new town, or one changed: built once it has stood 30 frames, so the buildings arriving one by one behind the
  // loading cover do not each build it again)
  if(!J||J.sig!==sig){if(J){bfDoorJoinOff();J=null}if(bf.djSig!==sig){bf.djSig=sig;bf.djN=0}if(++bf.djN<30||!i)return;J=bfDoorJoin(sig)}
  // (each mesh first drawn by itself, one every third frame: many new buffers in one frame can stall the PC's card)
  if(J.up<J.E.length&&++J.upT>=3){J.upT=0;const E=J.E[J.up++];E.up=true;E.m.visible=E.k>0;for(const e of E.L)e.m.visible=false}
  if(J.ls===ls)return;J.ls=ls;
  for(const E of J.E){const ix=E.m.geometry.index,A=ix.array;let k=0;for(const e of E.L)if(e.B.g.visible&&e.B.djOn&&e.B.g.parent){A.set(E.full.subarray(e.i0,e.i0+e.n),k);k+=e.n}
    E.k=k;E.m.geometry.setDrawRange(0,k);E.m.visible=k>0&&!!E.up;if(k){ix.clearUpdateRanges();ix.addUpdateRange(0,k);ix.needsUpdate=true}}}
// Each kind's shell, one draw per material for every building of that kind standing (not hidden in the map editor):
// an instanced mesh per material, its instances the buildings' places, laid again when one is built, moved or hidden
function bfInstSync(id){const K=bf.kinds[id]&&bf.kinds[id].K;if(!K)return;let I=bf.inst[id];
  const on=bf.lots.filter(L=>L.id===id&&L.b&&L.b.g.visible),cap=Math.max(on.length,bf.lots.filter(L=>L.id===id).length,1);
  if(I&&I.cap<cap){for(const m of I.ms.concat(I.vs)){scene.remove(m);m.dispose()}I=null}
  if(!I){I=bf.inst[id]={cap,ms:K.stat.filter(x=>!x.inside).map(x=>{const m=new THREE.InstancedMesh(x.geo,x.mat,cap);m.castShadow=m.receiveShadow=true;m.name='bf:'+id;m.count=0;if(!x.mat.transparent)m.layers.enable(RAIN_LAYER);scene.add(m);return m})};
    // (Dec 8, bfShellView below) and the same shells again for the game's own view, holding only the buildings in view
    I.vs=I.ms.map(f=>{const m=new THREE.InstancedMesh(f.geometry,f.material,cap);m.castShadow=false;m.receiveShadow=true;m.frustumCulled=false;m.name='bfv:'+id;m.count=0;m.visible=false;scene.add(m);return m});
    I.r=0;for(const x of K.stat)if(!x.inside){if(!x.geo.boundingSphere)x.geo.computeBoundingSphere();const b=x.geo.boundingSphere;I.r=Math.max(I.r,b.center.length()+b.radius)}}
  I.on=on;I.sig='';
  for(const m of I.ms){on.forEach((L,i)=>{L.b.g.updateMatrixWorld();m.setMatrixAt(i,L.b.g.matrixWorld)});m.count=on.length;m.visible=on.length>0;m.instanceMatrix.needsUpdate=true;if(on.length)m.computeBoundingSphere()}}
// Only the buildings in view (Dec 8, TU.bfCull). An instanced mesh is drawn whole or not at all, so one house of a kind
// in view drew all of them: from Main Street the suburbs' 17 Cape Cods and 14 colonials behind you, about 550,000
// triangles of shells a frame, and every material of a kind with none of its buildings in view. For the game's own
// camera (gfx.js's render: not the editor, VR, reflections, the rain's cover or a room's picture, which draw the full
// set as before) each kind is drawn from a second set of instanced meshes holding only the buildings whose shell is
// in the view, not hidden by the far-detail and haze rules (gfxSees), written again only when that set changes.
// Shadows are untouched: the shadow pass draws the full set (bfShellSh puts it back before three.js walks the scene
// for shadows; the view's own list is already made by then), so nothing a hidden building casts is lost.
const bfSv={act:false,off:[],fr:new THREE.Frustum(),m:new THREE.Matrix4(),s:new THREE.Sphere()};
function bfShellView(sc,cam){if(sc!==scene||cam!==camera||TU.bfCull===0||!LOADP.done||edOn||renderer.xr.isPresenting||bfSv.act)return;
  cam.updateMatrixWorld();bfSv.fr.setFromProjectionMatrix(bfSv.m.copy(cam.matrixWorld).invert().premultiply(cam.projectionMatrix),cam.coordinateSystem,cam.reversedDepth);bfSv.act=true;
  const S=bfSv.s;for(const id in bf.inst){const I=bf.inst[id];if(!I.vs||!I.on||!I.on.length||!I.ms[0].visible)continue;let sig='',n=0;
    for(const L of I.on){const p=L.b.g.position;S.center.copy(p);S.radius=I.r;const v=bfSv.fr.intersectsSphere(S)&&gfxSees(p.x,p.y,p.z,I.r);sig+=v?'1':'0';if(v)n++}
    if(sig!==I.sig){I.sig=sig;for(const m of I.vs){let k=0;I.on.forEach((L,i)=>{if(sig[i]==='1')m.setMatrixAt(k++,L.b.g.matrixWorld)});m.count=k;m.instanceMatrix.needsUpdate=true}}
    // a shell held back (the shader gate waiting on its pictures, the far-detail rule: no layers) is held back here too
    I.ms.forEach((m,i)=>{if(!m.visible)return;m.visible=false;gfxHid.push(m);const w=I.vs[i];if(n&&m.layers.mask){w.layers.mask=m.layers.mask;w.visible=true;bfSv.off.push(w)}})}}
function bfShellSh(){if(!bfSv.act)return;for(const id in bf.inst){const I=bf.inst[id];if(!I.vs)continue;for(const m of I.ms)if(gfxHid.includes(m)){m.visible=true;if(slpFl.own&&m.castShadow&&m.layers.mask)slpFl.S.push(m)}}for(const m of bfSv.off)m.visible=false}
function bfShellDone(){if(!bfSv.act)return;bfSv.act=false;for(const m of bfSv.off)m.visible=false;bfSv.off.length=0}
{const draw=renderer.shadowMap.render;renderer.shadowMap.render=function(){bfShellSh();return draw.apply(this,arguments)}}
// the fixed thing (fixed.js) a place's building is: the smallest building, structure, large thing or site office round its middle
const BF_FX=new Set(['fxbuilding','fxstruct','fxbig','fxoffice']);
function bfItem(L){let best=null;for(const it of FX)if(BF_FX.has(it.t)&&L.x>=it.x0&&L.x<=it.x1&&L.z>=it.z0&&L.z<=it.z1&&(!best||(it.x1-it.x0)*(it.z1-it.z0)<(best.x1-best.x0)*(best.z1-best.z0)))best=it;return best}
// in a box round a ground floor room's outline (inset by m)
const bfIn=(r,x,z,m)=>{const a=r.outline.map(q=>q[0]),b=r.outline.map(q=>q[1]);return x>Math.min(...a)+m&&x<Math.max(...a)-m&&z>Math.min(...b)+m&&z<Math.max(...b)-m};
// where people can stand in the building (its space, floor lvl): in one of the floor's rooms, clear of its walls, the
// stairs and every piece of furniture (but skip)
function bfClear(it,K,lvl,x,z,skip){
  if(!it.rooms.some(r=>r.level===lvl&&bfIn(r,x,z,0.3)))return false;
  for(const [x0,z0,x1,z1,t,l] of it.walls){if((l||0)!==lvl)continue;const ux=x1-x0,uz=z1-z0,L2=ux*ux+uz*uz||1,k=Math.max(0,Math.min(1,((x-x0)*ux+(z-z0)*uz)/L2));if(Math.hypot(x-x0-ux*k,z-z0-uz*k)<t/2+0.32)return false}
  for(const st of it.stairs||[])if(st.level===lvl){const [fx,fz]=st.foot,[hx,hz]=st.head,ux=hx-fx,uz=hz-fz,L2=ux*ux+uz*uz||1,k=Math.max(0,Math.min(1,((x-fx)*ux+(z-fz)*uz)/L2));if(Math.hypot(x-fx-ux*k,z-fz-uz*k)<st.width/2+0.35)return false}
  for(const P of K.items){if(P===skip||P.lvl!==lvl||P.kind==='rug'||P.kind==='porch'||P.kind==='stairs')continue;const [cx,cz,hx,hz]=P.box;if(Math.abs(x-cx)<hx+0.28&&Math.abs(z-cz)<hz+0.28)return false}
  return true}
// the building's spots for its room's people (building space: [x, z, the way they face], sit, staff), as many as the
// game's room had (nStaff of them staff): staff at the counters and desks (on their open side farthest from the door),
// people on the dining chairs and before the shelves, machines and kitchen (nearest the door first), then anywhere clear
function bfSpots(it,K,door,nStaff,nAll){const out=[],used=new Set(),dd=(x,z)=>Math.hypot(x-door[0],z-door[1]),G=K.items.filter(P=>!P.lvl);
  // the pieces that say where people go (Daylight's Commercial ones: counters, the bar, booths, salon stations...):
  // staff first (nearest the front door first), then seats, then places to stand, each clear of the walls and furniture
  // (a seat in its own piece)
  const inRm=(x,z)=>it.rooms.some(r=>!r.level&&bfIn(r,x,z,0.2)),KS=[];
  for(const P of G)if(P.spots)for(const q of P.spots)if(inRm(q[0],q[1])&&(q[3]==='s'||bfClear(it,K,0,q[0],q[1],P)))KS.push(q);
  const near=(a,b)=>dd(a[0],a[1])-dd(b[0],b[1]),fs=KS.filter(q=>q[3]==='f').sort(near);
  let staff=0;for(const q of fs){if(staff>=nStaff)break;out.push({p:q.slice(0,3),staff:1});staff++}
  for(const q of KS.filter(q=>q[3]==='s').concat(KS.filter(q=>!q[3]).sort(near))){if(out.length>=nAll)break;out.push(q[3]==='s'?{p:q.slice(0,3),sit:1,dy:q[4]||0,tb:q[5]||null}:{p:q.slice(0,3)})}
  if(staff>=nStaff&&out.length>=nAll)return out;
  if(staff)for(const P of G)if(P.spots)used.add(P);
  const sides=P=>{const [cx,cz,hx,hz]=P.box,g=0.45;return [[cx,cz+hz+g,Math.PI],[cx,cz-hz-g,0],[cx+hx+g,cz,-Math.PI/2],[cx-hx-g,cz,Math.PI/2]].filter(([x,z])=>bfClear(it,K,0,x,z,P))};
  // then (a building with no such pieces, or not enough) the counters and desks, chairs and the rest
  for(const P of G.filter(P=>BF_STAFF.has(P.kind)).sort((a,b)=>dd(a.box[0],a.box[1])-dd(b.box[0],b.box[1]))){if(staff>=nStaff)break;
    const S=sides(P).sort((a,b)=>dd(b[0],b[1])-dd(a[0],a[1]));if(!S.length)continue;out.push({p:S[0],staff:1});staff++;used.add(P);
    if(S.length>1)out.push({p:S[S.length-1]})}
  for(const P of G)if(P.chairs)for(const c of P.chairs)if(it.rooms.some(r=>!r.level&&bfIn(r,c[0],c[1],0)))out.push({p:c,sit:1});
  for(const P of G.filter(P=>BF_SHOP.has(P.kind)&&!used.has(P)).sort((a,b)=>dd(a.box[0],a.box[1])-dd(b.box[0],b.box[1]))){if(out.length>=nAll)break;const S=sides(P).sort((a,b)=>dd(a[0],a[1])-dd(b[0],b[1]));if(S.length)out.push({p:S[0]})}
  // anywhere clear in the ground floor's rooms, a metre apart, facing the room's middle (staff first if still short)
  for(const r of it.rooms.filter(r=>!r.level)){const a=r.outline.map(q=>q[0]),b=r.outline.map(q=>q[1]);
    for(let x=Math.min(...a)+0.8;x<Math.max(...a)-0.5;x+=1.1)for(let z=Math.min(...b)+0.8;z<Math.max(...b)-0.5;z+=1.1){if(out.length>=nAll)break;
      if(!bfClear(it,K,0,x,z)||out.some(q=>Math.hypot(q.p[0]-x,q.p[1]-z)<0.9))continue;out.push({p:[x,z,Math.atan2(r.center[0]-x,r.center[2]-z)],staff:staff<nStaff?(staff++,1):0})}}
  return out.slice(0,Math.max(nAll,staff))}
// a place's building: drawn, and its walls, floors, stairs, rooms, furniture and doors made in the world, laid where the
// place says, each handed to the fixed thing (its pieces lists, flagged bf) so the map editor carries it; and the spots,
// door frame and furniture its room for townsfolk takes while it is swapped (B.rs)
// how a Building Forge room is closed in (rmEnc, interiors.js): the whole building's box (anything touching it draws)
// and its windows and outside doors as openings, each the inside face of its box. From inside, the town outside draws
// only where an opening lets it be seen (gfxCull), as in the game's own shops: the brewery's 3,500 draws a frame were
// mostly the town behind its walls. The room's frame is the building's with o along z and s along x (rmRoom with
// face); a building whose openings aren't flat to its walls, or that has none, draws everything as before
function bfEnc(R,it,K,cx,cz,fy){const P=K.ports;if(!P||!P.length)return;const W=it.walls,xs=W.flatMap(w=>[w[0],w[2]]),zs=W.flatMap(w=>[w[1],w[3]]);
  const x0=Math.min(...xs)-0.3,x1=Math.max(...xs)+0.3,z0=Math.min(...zs)-0.3,z1=Math.max(...zs)+0.3,mx=(x0+x1)/2,mz=(z0+z1)/2,ports=[];
  for(const [ax,ay,az,bx,by,bz] of P){const dx=bx-ax,dz=bz-az;if(Math.min(dx,dz)>0.8)return;
    if(dx<dz){const x=Math.abs(ax-mx)<Math.abs(bx-mx)?ax:bx;ports.push({a:[az-0.05,x],b:[bz+0.05,x],y0:ay-fy-0.05,y1:by-fy+0.05})}
    else{const z=Math.abs(az-mz)<Math.abs(bz-mz)?az:bz;ports.push({a:[z,ax-0.05],b:[z,bx+0.05],y0:ay-fy-0.05,y1:by-fy+0.05})}}
  rmEnc(R,cz,cx,{o0:z0,o1:z1,s0:x0,s1:x1,y0:-fy-0.5,y1:(it.height||10)-fy+0.5},ports)}
function bfBuild(L,K,item){const it=bf.lib[L.id],face=L.turn*Math.PI/180,c=Math.cos(face),s=Math.sin(face),ox=L.x,oz=L.z;
  const X=(x,z)=>ox+x*c+z*s,Z=(x,z)=>oz-x*s+z*c,G=fxGather(item),f0=it.levels[0].floorY;
  // its height: on the ground, or on the floor the game's own building stood on (a deck, a raised lot)
  let pt=-1e9;for(const {p} of G.pads){const dx=ox-p.x,dz=oz-p.z,u=dx*p.c-dz*p.s,v=dx*p.s+dz*p.c;if(Math.abs(u)<=p.hx&&Math.abs(v)<=p.hz)pt=Math.max(pt,p.t)}
  const y0=Math.max(rmGroundMax(ox,oz,face,it.width,it.length-1.4)+0.03,pt-f0),fy=i=>y0+(it.levels[i]||it.levels[0]).floorY,nl=it.levels.length;
  // where smoke and steam come out (smoke.js): its chimneys' tops, and over its roof a little back of the middle
  {L.chim=K.items.filter(P=>P.kind==='chimney').map(P=>[X(P.box[0],P.box[1]),Z(P.box[0],P.box[1]),y0+P.box[5]]);
    const bb=it.bind_box,cx=bb?(bb.min[0]+bb.max[0])/2:0,cz=bb?(bb.min[2]+bb.max[2])/2-(bb.max[2]-bb.min[2])*0.08:0;
    L.roof=[X(cx,cz),Z(cx,cz),y0+(bb?bb.max[1]:it.height||6)]
    // a view inside, from just in from the front door looking to the back (realism.js's indoor view)
    if(bb){const mx=(bb.min[0]+bb.max[0])/2,z1=bb.max[2]-1.6,z0=bb.min[2]+1;L.inV=[X(mx,z1),Z(mx,z1),X(mx,z0),Z(mx,z0),fy(0)]}}
  // its shell (walls, roof, windows) is drawn with every other building of its kind (bfInstSync); its insides, door
  // leaves and furniture are its own, each shown only near (bfTick)
  const g=new THREE.Group();g.position.set(ox,y0,oz);g.rotation.y=face;const furn=new THREE.Group(),ins=new THREE.Group(),lvs=new THREE.Group(),shE=new THREE.Group(),shI=new THREE.Group();g.add(furn,ins,lvs,shE,shI);
  // (an inside door's leaf casts no shadow: under the roof, which shades all it could)
  for(const [S,e] of [[shE,1],[shI,0]])for(const x of K[e?'shutE':'shutI']){const m=new THREE.Mesh(x.geo,x.mat);m.castShadow=!!e;m.receiveShadow=true;S.add(m)}lvs.visible=shI.visible=false;
  for(const x of K.stat)if(x.inside){const m=new THREE.Mesh(x.geo,x.mat);m.castShadow=false;m.receiveShadow=false;m.userData.inside=1;ins.add(m)}
  for(const x of K.furn){const m=new THREE.Mesh(x.geo,x.mat);m.castShadow=!x.inside;m.receiveShadow=!x.inside;m.userData.inside=x.inside;m.userData.furn=1;furn.add(m)}
  const leaves=new Map(),lvI=[];for(const l of K.leaves){const o=new THREE.Object3D();o.position.copy(l.p);o.quaternion.copy(l.q);o.scale.copy(l.s);if(!l.ext)lvI.push(o);
    for(const x of l.parts){const m=new THREE.Mesh(x.geo,x.mat);m.castShadow=!!l.ext;m.receiveShadow=true;o.add(m)}lvs.add(o);
    if(!leaves.has(l.door))leaves.set(l.door,[]);leaves.get(l.door).push({o,q:l.q.clone(),swing:l.swing})}
  g.visible=false;scene.add(g);
  const mine={solids:[]},yr=(S,a,b)=>{S.by0=a;S.by1=b;S.y0=a;S.y1=b};
  const solid=(x,z,f,hs,ho,lo,hi,top)=>{rmSolid(X(x,z),Z(x,z),f,hs,ho,top);const S=SOLIDS[SOLIDS.length-1];S.bf=1;yr(S,lo,hi);
    G.solids.push({s:S,o:{x:S.x,z:S.z,hx:S.hx,hz:S.hz,f:Math.atan2(S.sn,S.cs),lx:S.lx,lz:S.lz}});mine.solids.push(S)};
  const pad=(x,z,hx,hz,yaw,t,o)=>{const p=walkPad(X(x,z),Z(x,z),hx,hz,yaw,t,o);p.bf=1;if(o&&o.up)p.up=1;G.pads.push({p,o:{x:p.x,z:p.z,f:yaw,t:p.t}});return p};
  // the stairs: a floor rising from one level to the next, foot to head (and a hole in the floor it comes up through)
  const wells=[];for(const st of it.stairs||[]){const a=fy(st.level),b=fy(st.up);
    // a flight with landings (st.runs: Daylight's stairs, each run and landing going up): a pad a run, stood on only
    // from within a step (so the floor under an upper flight is still the floor), a rail's solid along each side and
    // round a landing's open edges, and the whole of it the hole in the floor above
    if(st.runs){const ends=[];for(const q of st.runs)ends.push([q,q.a],[q,q.b]);
      const near=(q,px,pz,qx,qz)=>ends.some(([o,e])=>{if(o===q)return false;const vx=qx-px,vz=qz-pz,L2=vx*vx+vz*vz||1,k=Math.max(0,Math.min(1,((e[0]-px)*vx+(e[1]-pz)*vz)/L2));return Math.hypot(e[0]-px-vx*k,e[1]-pz-vz*k)<0.15});
      const rail=(px,pz,qx,qz,lo,hi,ya,yb)=>{const vx=qx-px,vz=qz-pz,L=Math.hypot(vx,vz);if(L<0.05)return;const wx=vx*c+vz*s,wz=-vx*s+vz*c;solid((px+qx)/2,(pz+qz)/2,Math.atan2(-wz,wx),L/2,0.04,lo,hi);
        // for shots (pistol.js gunRay): the rail's top rises with the flight, ya at p and yb at q, kept over the solid's
        // foot as they run along its length (local x), so it follows the building when it is moved
        const S=SOLIDS[SOLIDS.length-1];if(ya!==undefined){const k=((X(qx,qz)-S.x)*S.cs-(Z(qx,qz)-S.z)*S.sn)>0;S.ry=k?[ya-lo,yb-lo]:[yb-lo,ya-lo]}};
      for(const q of st.runs){const [ax,az]=q.a,[bx,bz]=q.b,ux=bx-ax,uz=bz-az,len=Math.hypot(ux,uz)||1,wx=ux*c+uz*s,wz=-ux*s+uz*c,nx=-uz/len*q.width/2,nz=ux/len*q.width/2,lo=a+Math.min(q.y0,q.y1)-0.05,hi=a+Math.max(q.y0,q.y1)+1.1;
        // (a landing reaches 2 in back under the flight that comes onto it, so there is no seam to step into)
        const e=q.land?0.05:0;pad((ax+bx)/2-ux/len*e/2,(az+bz)/2-uz/len*e/2,q.width/2+e,len/2+e/2,Math.atan2(wx,wz),a+q.y0,{up:1,rise:q.y1-q.y0});
        for(const [px,pz,qx,qz] of [[ax+nx,az+nz,bx+nx,bz+nz],[ax-nx,az-nz,bx-nx,bz-nz]].concat(q.land?[[bx+nx,bz+nz,bx-nx,bz-nz],[ax+nx,az+nz,ax-nx,az-nz]]:[]))if(!q.land||!near(q,px,pz,qx,qz)){const along=Math.abs((qx-px)*ux+(qz-pz)*uz)>0.5*Math.hypot(qx-px,qz-pz)*len,ta=a+q.y0+1.0,tb=a+q.y1+1.0,fa=((px-ax)*ux+(pz-az)*uz)/(len*len)<0.5;rail(px,pz,qx,qz,lo,hi,along?(fa?ta:tb):ta+(tb-ta)*(((px+qx)/2-ax)*ux+((pz+qz)/2-az)*uz)/(len*len),along?(fa?tb:ta):ta+(tb-ta)*(((px+qx)/2-ax)*ux+((pz+qz)/2-az)*uz)/(len*len))}}
      const B=bfStBox(st);
      // and round the hole in the floor above, a rail on each edge but where the last run steps off (a roof deck's opening
      // is railed, not walled, since v509: where the walls still stand the two are one)
      {const L=st.runs.filter(q=>!q.land).pop(),hw=L.width/2+0.03,C=[[B[0]-B[2],B[1]-B[3]],[B[0]+B[2],B[1]-B[3]],[B[0]+B[2],B[1]+B[3]],[B[0]-B[2],B[1]+B[3]]];
        for(let i=0;i<4;i++){const P=C[i],Q=C[(i+1)%4],E=Math.hypot(Q[0]-P[0],Q[1]-P[1]),ux=(Q[0]-P[0])/E,uz=(Q[1]-P[1])/E,t=(L.b[0]-P[0])*ux+(L.b[1]-P[1])*uz,off=Math.abs((L.b[0]-P[0])*uz-(L.b[1]-P[1])*ux);
          const cut=off<0.5?[t-hw,t+hw]:[E+1,E+1],at=k=>[P[0]+ux*k,P[1]+uz*k];
          for(const [k0,k1] of [[0,Math.min(E,cut[0])],[Math.max(0,cut[1]),E]])if(k1-k0>0.1){const [px,pz]=at(k0),[qx,qz]=at(k1);rail(px,pz,qx,qz,b-0.05,b+1.1,b+1.0,b+1.0)}}}
      wells.push({up:st.up,p:pad(B[0],B[1],B[2],B[3],face,-1e5)});continue}
    const [fx,fz]=st.foot,[hx,hz]=st.head,ux=hx-fx,uz=hz-fz,len=Math.hypot(ux,uz),wx=ux*c+uz*s,wz=-ux*s+uz*c;
    wells.push({up:st.up,p:pad((fx+hx)/2,(fz+hz)/2,st.width/2,len/2,Math.atan2(wx,wz),a,{rise:b-a})})}
  for(let lv=0;lv<nl;lv++){const W=it.walls.filter(w=>(w[5]||0)===lv);if(!W.length)continue;
    // the floor's walls, standing from it to the next (the ground floor's from below the ground)
    const lo=lv?fy(lv):y0-2,hi=lv+1<nl?fy(lv+1):fy(lv)+it.levels[lv].height+0.3;
    // (the top floor's walls stop walkers a foot over their tops; a shot only at the wall itself, gh over the solid's foot:
    // a roof deck's guard is as high as it is drawn)
    for(const [x0,z0,x1,z1,t] of W){const ux=x1-x0,uz=z1-z0,len=Math.hypot(ux,uz);if(len<0.05)continue;const wx=ux*c+uz*s,wz=-ux*s+uz*c;solid((x0+x1)/2,(z0+z1)/2,Math.atan2(-wz,wx),len/2,t/2+0.04,lo,hi);if(lv+1>=nl)SOLIDS[SOLIDS.length-1].gh=hi-0.3-lo}
    // its floor (the upper ones stood on only from within a step) and rooms
    const xs=W.flatMap(w=>[w[0],w[2]]),zs=W.flatMap(w=>[w[1],w[3]]),ax=(Math.min(...xs)+Math.max(...xs))/2,az=(Math.min(...zs)+Math.max(...zs))/2;
    pad(ax,az,(Math.max(...xs)-Math.min(...xs))/2,(Math.max(...zs)-Math.min(...zs))/2,face,fy(lv),lv?{up:1,holes:wells.filter(w=>w.up===lv).map(w=>w.p)}:null);
    // (a room open to the sky, a roof deck, is no room to the camera: nothing over it to stay under)
    for(const r of it.rooms)if(r.level===lv&&!r.open){const a=r.outline.map(q=>q[0]),b=r.outline.map(q=>q[1]),cx=(Math.min(...a)+Math.max(...a))/2,cz=(Math.min(...b)+Math.max(...b))/2;
      const R=rmRoom(X(cx,cz),Z(cx,cz),face,(Math.max(...a)-Math.min(...a))/2,(Math.max(...b)-Math.min(...b))/2,y0+r.floorY,y0+r.ceilingY);R.bf=1;R.bfL=L;bfEnc(R,it,K,cx,cz,r.floorY);R.clad=it.clad||((it.tags||[]).includes('brick')?'brick':(it.tags||[]).includes('steel')?'steel':'siding');G.rooms.push({r:R,o:{x:R.x,z:R.z,f:R.f,y:R.y,top:R.top}})}
    // its furniture (a porch a floor to stand on, a step below it too; rugs and stairs left to the floor)
    for(const P of K.items){if(P.lvl!==lv)continue;const [x,z,hx,hz,b0,b1]=P.box;
      if(P.kind==='porch'||P.kind==='deck'){if(!lv)pad(x,z,hx,hz,face,fy(0));continue}
      if(P.kind==='platform'&&!lv&&b1<it.levels[0].floorY+0.05){pad(x,z,hx,hz,face,y0+b1);continue}   // a step up to the porch: stood on at its own height
      if(P.kind==='stairs'||P.kind==='rug'||b1-b0<0.3||hx>3||hz>3)continue;
      // overhead pieces (BF_OVER: an umbrella, a pergola) only stand on their pole or posts: their box is the canopy, and
      // under it is open to walk and to shoot through (the rooftop bar's umbrellas were an invisible wall)
      if(P.kind==='umbrella'){solid(x,z,face,0.06,0.06,y0+b0-0.05,y0+b1,y0+b1);continue}
      if(P.kind==='pergola'){for(const [sx,sz] of [[1,1],[1,-1],[-1,1],[-1,-1]]){const px=x+sx*Math.max(0,hx-0.1),pz=z+sz*Math.max(0,hz-0.1);solid(px,pz,face,0.1,0.1,y0+b0-0.05,y0+b1,y0+b1)}continue}
      solid(x,z,face,hx,hz,y0+b0-0.05,y0+b1,y0+b1)}}
  // the doors with leaves: each one of RM_DOORS (kind bf: its hinge's foot and the way it faces out), its leaves following
  const doors=[];for(const d of it.doors){const ls=leaves.get(d.id);if(!ls)continue;const n=d.normal,fo=face+Math.atan2(n[0],n[2]),hw=d.width/2;
    const mx=X(d.center[0],d.center[2]),mz=Z(d.center[0],d.center[2]),D=rmDoor('bf',mx-Math.cos(fo)*hw,fy(d.level||0),mz+Math.sin(fo)*hw,fo,d.width);D.bf=1;if(d.exterior&&!d.level){D.ext=1;D.lot=L}
    G.doors.push({d:D,o:{x:D.x,z:D.z,f:D.f,y:D.y}});doors.push({d:D,a:0,leaves:ls,id:d.id})}
  // the game's own room for townsfolk in this building (not an outdoor one), the one with the most spots
  const W0=it.walls.filter(w=>!w[5]),inBox=(x,z)=>x>=item.x0-1&&x<=item.x1+1&&z>=item.z0-1&&z<=item.z1+1;
  const gameR=TF_ROOMS.filter(R=>!R.grp&&!R.ground&&R.spots&&R.spots.length&&inBox(R.x,R.z)).sort((a,b)=>b.spots.length-a.spots.length)[0]||null;
  let rs=null;if(gameR){const fdoors=it.doors.filter(d=>!d.level&&d.exterior&&leaves.has(d.id)),fd=fdoors.find(d=>d.normal[2]>0.7)||fdoors[0];
    const door=fd?[fd.center[0],fd.center[2]]:[0,0],nStaff=gameR.spots.filter(q=>q.staff).length,nAll=gameR.spots.length;
    rs={spots:[],y:fy(0)};
    for(const q of bfSpots(it,K,door,nStaff,nAll)){const [x,z,yl]=q.p,sp={x:X(x,z),z:Z(x,z),y:fy(0)+(q.dy||0),yaw:face+yl};if(q.sit)sp.sit=1;if(q.dy)sp.dy=q.dy;if(q.tb){sp.tf=q.tb[0];sp.th=q.tb[1]}if(q.staff)sp.staff=1;sp.bf=1;rs.spots.push(sp);G.spots.push({sp,o:{x:sp.x,z:sp.z,y:sp.y,yaw:sp.yaw}})}
    // a shop's: its frame looks out through the front door (rmKit: o out, s across) with its middle dO behind it, deep
    // enough to reach the back wall; R.sol the walls, stairs and furniture in that frame
    if((gameR.dO!=null||gameR.via)&&fd&&fd.normal[2]>0.7){const dx0=fd.center[0],dz0=fd.center[2],back=Math.min(...W0.flatMap(w=>[w[1],w[3]])),dO=(dz0-back)/2+0.3,K0=rmKit(null,X(dx0,dz0-dO),Z(dx0,dz0-dO),fy(0),face),sol=[];
      const box=(cx,cz,hx,hz)=>sol.push([cz-(dz0-dO),cx-dx0,hx,hz]);
      for(const [x0,z0,x1,z1,t] of W0)box((x0+x1)/2,(z0+z1)/2,Math.abs(x1-x0)/2+t/2,Math.abs(z1-z0)/2+t/2);
      let stBox=null;for(const st of it.stairs||[])if(!st.level){box(...bfStBox(st,st.width/2));if(st.up===1&&!stBox)stBox=sol[sol.length-1]}
      // (not what hangs overhead: ceiling lights, signs and a canopy stood in the way like tables, and no way in reached the
      // Rusty Anchor's seats, v645)
      const fl0=Math.min(...K.items.filter(P=>!P.lvl).map(P=>P.box[4]));
      for(const P of K.items)if(!P.lvl&&P.kind!=='rug'&&P.kind!=='porch'&&P.kind!=='stairs'&&P.box[4]<fl0+1.7)box(P.box[0],P.box[1],P.box[2],P.box[3]);
      Object.assign(rs,{x:K0.x,z:K0.z,f:face,P:K0.P,dO,W:it.width/2+Math.abs(dx0),sol,at0:{x:K0.x,z:K0.z}});
      // upstairs too (a rooftop bar): the seats of the floor a flight from the ground floor comes up to, each a spot
      // walked to by that flight (townfolk.js tfInPath: R.up, the flight's foot and head and that floor's walls and
      // furniture in the room's frame)
      const st=(it.stairs||[]).find(t=>!t.level&&t.up===1&&nl>1);
      if(st){const fr=(x,z)=>[z-(dz0-dO),x-dx0],sol1=[],b1=(cx,cz,hx,hz)=>sol1.push([cz-(dz0-dO),cx-dx0,hx,hz]);
        for(const [x0,z0,x1,z1,t,l] of it.walls)if(l===1)b1((x0+x1)/2,(z0+z1)/2,Math.abs(x1-x0)/2+t/2,Math.abs(z1-z0)/2+t/2);
        let n=0;for(const P of K.items){if(P.lvl!==1)continue;if(!BF_OVER.has(P.kind)&&P.kind!=='rug')b1(P.box[0],P.box[1],P.box[2],P.box[3]);
          for(const q of P.spots||[]){if(q[3]!=='s'||n>=BF_UPMAX)continue;n++;const sp={x:X(q[0],q[1]),z:Z(q[0],q[1]),y:fy(1)+(q[4]||0),yaw:face+q[2],sit:1,up:1,bf:1};if(q[4])sp.dy=q[4];if(q[5]){sp.tf=q[5][0];sp.th=q[5][1]}
            rs.spots.push(sp);G.spots.push({sp,o:{x:sp.x,z:sp.z,y:sp.y,yaw:sp.yaw}})}}
        // the way up: the middle of each run going up (a landing by its middle), come to from 0.6 m before its foot and
        // left 0.6 m past its head (on the way to the foot the flight is its own size, not R.sol's box with half its
        // width added all round)
        if(n){const V=st.runs?st.runs.flatMap(q=>q.land?[[(q.a[0]+q.b[0])/2,(q.a[1]+q.b[1])/2]]:[q.a,q.b]):[st.foot,st.head],m=V.length,
            dir=(p,q)=>{const L=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return [(q[0]-p[0])/L,(q[1]-p[1])/L]},d0=dir(V[0],V[1]),d1=dir(V[m-2],V[m-1]),
            [ao,as]=fr(V[0][0]-d0[0]*0.6,V[0][1]-d0[1]*0.6),[bo,bs]=fr(V[m-1][0]+d1[0]*0.6,V[m-1][1]+d1[1]*0.6),sol0=sol.filter(b=>b!==stBox),B=bfStBox(st);
          sol0.push([B[1]-(dz0-dO),B[0]-dx0,B[2],B[3]]);rs.up={via:V.map(q=>fr(q[0],q[1])),ao,as,bo,bs,sol:sol1,sol0}}}}}
  L.b={g,furn,ins,lvs,shE,shI,lvI,lvIn:true,doors,gameR,rs,o:{x:ox,z:oz,y:y0,f:face},mine,K,rad:Math.hypot(it.width,it.length)/2};item.bf=L;bfLt.dirty=1
  // its shadow in a draw or two: the furniture's parts (merged by material, 20 to 45 meshes a building) and each door
  // leaf's parts become one shadow-only mesh apiece (shadowproxy.js, as the machines'); a part that ever moves on its own
  // casts by itself again. The groups show and hide whole (bfTick), so the merged shadow shows and hides with them.
  // In town the near shadow map drew some 520 parts a frame, most of them these
  if(typeof shpProxies==='function')shpProxies(g)}
// the box round a flight in the building's space [cx, cz, hx, hz]: its runs' and landings' own, or a straight flight's
// foot to head (pad: that much added all round a straight one)
function bfStBox(st,pad){if(st.runs){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of st.runs){const ux=q.b[0]-q.a[0],uz=q.b[1]-q.a[1],L=Math.hypot(ux,uz)||1,nx=-uz/L*q.width/2,nz=ux/L*q.width/2;
      for(const [x,z] of [[q.a[0]+nx,q.a[1]+nz],[q.a[0]-nx,q.a[1]-nz],[q.b[0]+nx,q.b[1]+nz],[q.b[0]-nx,q.b[1]-nz]]){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}}
    return [(x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2]}
  const [fx,fz]=st.foot,[hx,hz]=st.head,w=st.width/2,p=pad||0,ax=Math.abs(hx-fx)>Math.abs(hz-fz);return [(fx+hx)/2,(fz+hz)/2,Math.abs(hx-fx)/2+(pad?p:ax?0:w),Math.abs(hz-fz)/2+(pad?p:ax?w:0)]}
// a game room given the building's spots and door frame while it is swapped (on), its own put back after; whoever was
// in it or on the way leaves first
const BF_RKEYS=['spots','dO','W','sol','P','x','z','f','y','up'];
// pieces overhead that nobody walks into (a pergola's and an umbrella's boxes cover what stands under them), and how
// many upstairs seats the townsfolk get
const BF_OVER=new Set(['pergola','umbrella','porch','deck']),BF_UPMAX=16;
function bfRoomSet(B,on){const R=B.gameR;if(!R||!B.rs||!!R.bfOn===on)return;
  if(typeof tf!=='undefined')for(const p of tf.people.slice())if(p.room===R||(p.go||p.goTo)&&(p.go||p.goTo).R===R)tfDrop(p);
  if(on){R.bfOrig={};for(const k of BF_RKEYS)R.bfOrig[k]=R[k];for(const k of BF_RKEYS)if(k in B.rs)R[k]=B.rs[k]}
  else{for(const k of BF_RKEYS)R[k]=R.bfOrig[k];delete R.bfOrig}
  for(const sp of R.spots)sp.who=null;R.n=0;R.cInc=0;R.live=0;delete R.ent;R.bfOn=on?1:0}
// after fxApply has laid a fixed thing (moved, turned, hidden or home): on a swapped one, the game's own pieces taken
// out (all but its sign) and the building laid with it; on one swapped back, the building's pieces taken out instead
function bfAfter(it,a){const L=it.bf;if(!L||!L.b)return;const B=L.b,gone=!a||!!a.hd,on=bfWant(L.area),show=on&&!gone,G=fxGather(it),away=e=>e.bf;
  const r=gone?0:a.yaw,c=Math.cos(r),s=Math.sin(r),dx=gone?0:a.x-it.cx,dz=gone?0:a.z-it.cz,dy=gone?0:baseHeight(a.x,a.z)-baseHeight(it.cx,it.cz),
    at=(x,z)=>[it.cx+(x-it.cx)*c+(z-it.cz)*s+dx,it.cz-(x-it.cx)*s+(z-it.cz)*c+dz];
  B.g.visible=show;bfRoomSet(B,show);bfLt.dirty=1;bfLt.t=0;
  if(show){const [x,z]=at(B.o.x,B.o.z);B.g.position.set(x,B.o.y+dy,z);B.g.rotation.y=B.o.f+r;for(const S of B.mine.solids){S.y0=S.by0+dy;S.y1=S.by1+dy}}
  bfInstSync(L.id);
  if(show){
    if(B.rs&&B.rs.at0){const [rx,rz]=at(B.rs.at0.x,B.rs.at0.z),R=B.gameR,f=B.o.f+r,sf=Math.sin(f),cf=Math.cos(f);R.x=rx;R.z=rz;R.f=f;R.y=B.rs.y+dy;R.P=(o,q)=>[rx+sf*o+cf*q,rz+cf*o-sf*q]}}
  if(gone)return;
  // which side is out of the world: the game's (swapped) or the building's (not)
  const out=e=>on?!away(e):away(e);
  for(const {s:S} of G.solids)if(out(S)){S.x+=1e5}
  for(const {p} of G.pads)if(out(p))fxPadPut(p,p.x+1e5,p.z,Math.atan2(p.s,p.c),p.t);
  for(const {r:R} of G.rooms)if(out(R))R.x+=1e5;
  for(const {d} of G.doors)if(out(d)){d.x+=1e5;if(d.i>=0)rmDoorPut(d)}
  for(const {sp} of G.spots)if(out(sp)){sp.x+=1e5;if(sp.who&&typeof tfDrop==='function')tfDrop(sp.who)}
  if(!on)return;
  for(const T of G.tris){if(T.F.m.userData.sign)continue;const PA=T.F.m.geometry.attributes.position.array;
    for(const i of T.list)for(let v=0;v<9;v+=3){PA[i+v]+=1e5;PA[i+v+1]-=500}T.F.m.geometry.attributes.position.needsUpdate=true;T.F.bfDirty=1}
  for(const {l} of G.lamps)l[1]=-600;if(G.lamps.length){bf.lamps=1;fxApply.lamps=1}
  for(const {O} of G.objs)if(!O.o.userData.sign)O.o.visible=false}
function bfFlush(){for(const F of FX_MESH)if(F.bfDirty){F.bfDirty=0;fxSphere(F.m.geometry);F.m.geometry.computeBoundingBox()}if(bf.lamps){bf.lamps=0;fxLampsSync()}}
// bf.ready: the first of these done (built, not wanted, or failed); the loading cover (start.js) waits for it, so the
// town's buildings are in, and their shaders built, before you are let in rather than landing in view 10 s later and
// building them there frame by frame (the lag of the first 45 s)
// on or off by area (gfxApply, and once at load): the library and the places the first time, each kind when first
// wanted, then every building laid again whose setting changed. bf.done: every wanted building is in
async function bfSync(){try{await bfSync1()}finally{bf.ready=true}}
async function bfSync1(){if(typeof FX==='undefined'||!FX.length)return;const gen=++bf.gen;
  if(!bfWant('town')&&!bfWant('homes')&&!bf.lots.length){bf.done=true;return}
  try{if(!bf.lib){const get=async u=>{const r=await fetch(BF_SITE+u);if(!r.ok)throw new Error(u+' '+r.status);return r.json()};
      const [lib,pl]=await Promise.all([get('library.json'),get(BF_PLACES)]);bf.lib=Object.fromEntries(lib.buildings.map(b=>[b.id,b]));bf.places=pl.places.filter(p=>bf.lib[p.id])}
    // nearest the player first (as the game opens, nearest where it will put him: controls.js START_AT); the buildings round him (the nearest at least) all at once, then the cover can lift
    const me=!bf.ready&&typeof startAuto==='function'&&startAuto()?START_AT:typeof wk!=='undefined'&&isFinite(wk.x)?wk:camera.position,d2=p=>(p.x-me.x)**2+(p.z-me.z)**2,
      todo=bf.places.filter(p=>bfWant(p.area)&&!SUB.porches.some(r=>Math.hypot(r.x-p.x,r.z-p.z)<4)&&!p.built&&(!BF_ONLY||BF_ONLY.has(p.id))).sort((a,b)=>d2(a)-d2(b));
    const put=async ps=>{const K=await Promise.all(ps.map(p=>bfKind(p.id)));if(gen!==bf.gen)return false;
      ps.forEach((p,i)=>{if(p.built)return;p.built=1;const L=Object.assign({},p),item=bfItem(L);if(!item||item.bf)return;bfBuild(L,K[i],item);bf.lots.push(L)});bfLay();return true};
    bf.done=false;const first=todo.filter((p,i)=>!i||d2(p)<BF_FIRST*BF_FIRST);
    bfAhead(todo.slice(first.length));
    // (one that does not download is left out and the rest go in: it used to end the whole town there, and with bf.done never set the loading
    // cover stayed to its limit, 200 to 300 s)
    try{if(first.length&&!await put(first))return}catch(e){console.warn('Building Forge: a near building not loaded',e);
      for(const p of first)try{if(!await put([p]))return}catch(x){console.warn('Building Forge: '+p.id+' not loaded',x)}}
    bfLay();bf.ready=true;if(!LOADP.done)pfMark('Town near buildings in',performance.now(),first.length+' of '+todo.length);
    for(const p of todo.slice(first.length)){await bfGap();if(gen!==bf.gen)return;
      try{if(!await put([p]))return}catch(e){console.warn('Building Forge: '+p.id+' not loaded',e)}}
    bf.done=true;if(!LOADP.done)pfMark('Town all in',performance.now(),`${bf.lots.length} buildings, ${bfTx.n} pictures packed, ${bfTx.plain} plain`)}
  catch(e){console.warn('Building Forge: the town not loaded',e);if(gen===bf.gen)bf.done=true;bfLay();return}}
// A first visit (most of the game's files downloaded, not from the device: loadFiles) asks for the rest of the town's
// files ahead, two at a time, while the nearest buildings are read and built: they were fetched one by one, each only
// once the one before was built, so the network stood idle most of the load. Only the download: the browser keeps each
// file and the building is still read and built in its turn, nearest first, with the same gaps (v549). A device that
// has the game kept (the owner's PC) is left exactly as it was.
function bfAhead(ps){if(bfAhead.on||typeof loadFiles!=='function')return;const F=loadFiles();if(!(F.net>F.dev))return;bfAhead.on=1;
  const ids=[...new Set(ps.map(p=>p.id))];let i=0,n=0;const t0=performance.now();
  const one=async()=>{while(i<ids.length){const id=ids[i++];if(bf.kinds[id])continue;try{await(await fetch(BF_SITE+id+'.glb')).arrayBuffer();n++}catch(e){}}};
  Promise.all([one(),one()]).then(()=>{if(!LOADP.done)pfMark('Town files asked for ahead',t0,n+' of '+ids.length)})}
// each building laid whose setting changed (and the game's own taken out or put back under it)
function bfLay(){const as=new Map();for(const a of assets)if(FX_KN[a.t])as.set(a.c,a);
  for(const L of bf.lots){const item=FX.find(x=>x.bf===L),on=bfWant(L.area);if(!item||L.on===on)continue;L.on=on;fxApply(item,as.get(item.id)||null)}
  bfClutter();for(const F of FX_MESH)if(F.dirty){F.dirty=0;F.bfDirty=1}bfFlush()}
// the game's small fixed things (pallets, crates and dumpsters behind the old shops, posts) left standing inside a
// building from Building Forge, whose rooms reach further back than the game's own did: taken out while it stands
// there and put back where the asset list says when it is gone or moved off them (they stood on its stairs, and their
// boxes stopped you halfway up)
const BF_CLUTTER=new Set(['fxsmall','fxbig','fxpost']);
function bfClutter(){const as=new Map();for(const a of assets)if(FX_KN[a.t])as.set(a.c,a);const box=[];
  for(const L of bf.lots){const B=L.b,it=bf.lib&&bf.lib[L.id];if(!B||!B.g.visible||!it||!it.width||!it.length)continue;
    box.push({x:B.g.position.x,z:B.g.position.z,c:Math.cos(B.g.rotation.y),s:Math.sin(B.g.rotation.y),hx:it.width/2-0.2,hz:it.length/2-0.2})}
  for(const x of FX){if(!BF_CLUTTER.has(x.t)||x.tree)continue;const a=as.get(x.id);if(a&&a.hd&&!x.bfHid)continue;
    const px=a?a.x:x.cx,pz=a?a.z:x.cz,inn=box.some(b=>{const dx=px-b.x,dz=pz-b.z;return Math.abs(dx*b.c-dz*b.s)<b.hx&&Math.abs(dx*b.s+dz*b.c)<b.hz});
    if(inn&&!x.bfHid){x.bfHid=1;fxApply(x,null)}else if(!inn&&x.bfHid){x.bfHid=0;fxApply(x,a||null)}}}
bfSync();
// Daylight House Studio's See it in game (#daylight=ID&at=X,Z, the game's metres; Daylight's js/forge.js): the map
// editor opened at that spot once the island has loaded, the game's own building there picked, then, on High and Ultra
// once the town from Building Forge is built (up to 2 minutes, while nothing else has been picked), the Building Forge
// building standing nearest X, Z. The other way is the editor's Edit in Daylight (editor.js, #forge=ID&at=X,Z).
function bfFromDaylight(){const m=location.hash.match(/^#daylight=([a-z0-9_]+)&at=(-?[\d.]+),(-?[\d.]+)/);if(!m)return;
  history.replaceState(null,'',location.pathname+location.search);const id=m[1],x=+m[2],z=+m[3],t0=performance.now(),gen=bfFromDaylight.gen=(bfFromDaylight.gen||0)+1;
  const near=f=>{let best=null,bd=1e9;for(const a of assets){const it=fxOf(a);if(!it||a.hd||!f(it))continue;const d=Math.hypot(a.x-x,a.z-z);if(d<bd){bd=d;best=a}}return best&&{a:best,d:bd}};
  const forge=()=>near(it=>it.bf&&it.bf.id===id),name=L=>L.name||bf.lib&&bf.lib[id]&&bf.lib[id].name||id;
  const pick=a=>{edAllGo({a});return a};
  const go=()=>{if(gen!==bfFromDaylight.gen)return;if(!LOADP.done||bench.on){if(performance.now()-t0<120000)setTimeout(go,400);return}
    if(edOn)edSelSet([]);else editorOpen();if(!edOn)return;
    const hit=forge();if(hit){pick(hit.a);toast(say('edFromDaylight',{name:name(fxOf(hit.a).bf)}),'',4000);return}
    const own=near(it=>BF_FX.has(it.t)),mine=own&&own.d<15?pick(own.a):null;if(!mine){edFlyTo(x,z);ed.dist=60}
    if(!bfWant('town')&&!bfWant('homes')){toast(say('edFromDaylightNear'),'',4000);return}
    // the town from Building Forge still being built: its building picked when it is, unless something else was
    const later=()=>{if(gen!==bfFromDaylight.gen||!edOn)return;const s=ed.sel;if(s.length>1||s.length===1&&s[0].a!==mine)return;
      const h=forge();if(h){pick(h.a);toast(say('edFromDaylight',{name:name(fxOf(h.a).bf)}),'',4000);return}
      if(performance.now()-t0<120000)setTimeout(later,500)};
    later()};
  go()}
bfFromDaylight();
// Daylight opens its See it in game in the same tab each time (named corleys-island): a new #daylight= goes there too
window.addEventListener('hashchange',()=>{if(/^#daylight=/.test(location.hash))bfFromDaylight()});
