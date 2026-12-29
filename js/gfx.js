// Corley's Island: the Graphics setting (☰ menu, then Graphics): Low for phones, Medium for laptops, High for desktop PCs, Ultra for strong ones,
// and under them every setting on its own to play with. Each device keeps its own choice. The first time, it picks from
// the device: phones get Low, Intel graphics Medium, anything else High. Changing one setting makes it Custom: the preset
// with those changes on top (bhd_gfxc); picking a preset again clears them.
// Low is from the iPhone speed test (Oct 17): shadows, filmic lighting and ground detail each cost it 9-16 FPS.
// Only how things are drawn changes here, never what the ground does (CLAUDE.md).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
// shEvery draw the shadows every so many frames (post.js, 1 when left out), pr resolution cap, auto lower it when slow, fps frame cap (0 none), fov degrees added, sh shadow map (0 off), shR how far
// shadows reach either side of you in m (the same map spread wider, so softer), soft
// shadow edges, filmic lighting, exp brightness, tex texture size, base ground texture, detail cut faces, painted
// materials and machine grime, macro large-scale variation, pbr relief and wet sheen on materials that have those maps, aniso, tuftQ how finely the grass and weeds are shaped (0 Simple to 3 Best, scenery.js), tuft grass blades [amount, full-detail distance m,
// fade-out distance m, share kept far off], lawnFar lawn full detail within m, fog haze distance, wmFine fine puddle
// water, lakeQ the lake's ripples (0 two layers, 1 and rain rings, 2 and a fine close-up layer, lake.js), cloudQ the clouds (0 a flat layer without its fine billows; 1 to 3 heaps in 3D with their shadows, drawn finer each step, storm.js), treeR full-detail tree distance m, cull the tiny far detail left undrawn (CSS pixels across, 0 off; gfxCullOn), rainN raindrops, rainSp splashes where they land, splashN drops in a puddle splash, town the townsfolk (0 off to 3 busy, townfolk.js), wakeN boat wake marks drawn, dirt the Dirt detail it sets when picked,
// ao bloom grade the screen effects (post.js), model the detailed machine models (models.js), brush the share of undergrowth
// drawn (brush.js), wild the share of the wild growth drawn (tall grass and bushes, scenery.js), turf and turfR the share of the town's lawn grass, weeds and leaves drawn and how far out in m (turf.js), skyLight shade and reflections coloured by the sky as it is (and a sharper reflection map), shSoft
// contact-hardening sun shadows, wetDrops beads and runs of rain on the machines and their cab glass, wetGround soaked ground mirroring the sky (all four Ultra, post.js),
// csm and csmSh how far either side the far shadows reach (m, 0 off) and their map's size (core.js sunFar), bounce the light
// thrown up off the ground measured from the ground itself (post.js; an earth colour without it)
const GFX={
  low:{name:'Low',shEvery:2,trimClips:1,pr:1.5,auto:true,fps:0,fov:0,sh:1024,shR:22,soft:false,filmic:false,exp:1,tex:'low',detail:0,base:1,macro:false,pbr:false,aniso:4,dirt:1,lawnFar:0,fog:1,wmFine:false,cloudQ:0,rainN:600,rainSp:160,splashN:250,wakeN:140,brush:0.35,model:false,ao:false,bloom:false,grade:false,skyLight:false,shSoft:false,wetDrops:false,wetGround:false,lakeQ:0,treeR:45,tuftQ:0,tuft:[0.6,12,40,0.2]},
  med:{name:'Medium',trimClips:2,pr:1.5,auto:true,fps:0,fov:0,sh:2048,shR:32,soft:false,filmic:true,exp:1,tex:'med',detail:1,base:1,macro:false,pbr:false,aniso:8,dirt:2,lawnFar:15,fog:1,wmFine:true,cloudQ:1,rainN:1500,rainSp:400,splashN:600,wakeN:300,brush:0.7,model:true,ao:false,bloom:false,grade:false,skyLight:false,shSoft:false,wetDrops:false,wetGround:false,lakeQ:1,treeR:90,tuftQ:0,tuft:[0.85,18,60,0.3]},
  high:{name:'High',trimClips:4,pr:2,auto:true,fps:0,fov:0,sh:4096,shR:45,soft:true,filmic:true,exp:1,tex:'high',detail:1,base:1,macro:true,pbr:true,aniso:16,dirt:4,lawnFar:1e9,fog:1,wmFine:true,cloudQ:2,rainN:3000,rainSp:900,splashN:1200,wakeN:640,brush:1,model:true,ao:false,bloom:false,grade:false,skyLight:false,shSoft:false,wetDrops:false,wetGround:false,lakeQ:2,treeR:160,tuftQ:2,tuft:[1,25,80,0.35]}};
// Ultra: High with the screen effects (post.js) and trees in full detail farther out; for strong PC graphics only, never
// picked by itself
// the extra lamps: the warm light in Jessica's library and the boom's work light (Low keeps the glowing lamps only)
GFX.low.town=1;GFX.med.town=2;GFX.high.town=3;
// tiny far detail (gfxCullOn below): a part smaller than this many screen pixels across its middle is not drawn
GFX.low.cull=5;GFX.med.cull=4;GFX.high.cull=3;
// the town from Building Forge (forgetown.js): the town's buildings are the designs in Daylight House Studio, on every
// level: the shops and the rest (bfMain) and the houses (bfHomes); the game's older stand-ins only with them switched off
GFX.low.bfMain=GFX.med.bfMain=GFX.high.bfMain=true;GFX.low.bfHomes=GFX.med.bfHomes=GFX.high.bfHomes=true;
// a room's own light (forgetown.js inRoomTick): bounced light and reflections measured in the room you are in, its inside
// taking the sun's shadows; Ultra also has the building lamps cast shadows (inSh)
GFX.low.inLight=GFX.med.inLight=false;GFX.high.inLight=true;GFX.low.inSh=GFX.med.inSh=GFX.high.inSh=false;
// the town's weathering: rain streaks, damp wall feet, oil stains, cracks and patches (mainland.js, mainGrimeGfx)
GFX.low.grime=false;GFX.med.grime=GFX.high.grime=true;
// mtnQ the mountains lit and shaded per pixel with haze toward the sun (scenery.js; Low keeps the simple ones), peb the
// share of pebbles, stones and sticks drawn round the camera (pebbles.js)
GFX.low.mtnQ=0;GFX.med.mtnQ=GFX.high.mtnQ=1;
// fwood the far shores' woods (farwoods.js, item 241): the share of the trees drawn, 0 none
GFX.low.fwood=0;GFX.med.fwood=0.5;GFX.high.fwood=1;GFX.low.peb=0;GFX.med.peb=0.5;GFX.high.peb=1;
GFX.low.wild=0.35;GFX.med.wild=0.65;GFX.high.wild=0.85;
// the town's lawn clumps, weeds and fallen leaves (turf.js): the share drawn and how far out (m)
// brushR how far out the undergrowth is drawn (m, brush.js brushLod)
// tuftD past this far (m) a square of grass and weeds is drawn a Grass quality step simpler, and two past 2.5 times it
// (scenery.js tuftLod; 0 the full quality everywhere)
GFX.low.tuftD=GFX.med.tuftD=GFX.high.tuftD=12;
GFX.low.brushR=60;GFX.med.brushR=100;GFX.high.brushR=150;
GFX.low.turf=0.35;GFX.med.turf=0.65;GFX.high.turf=1;GFX.low.turfR=22;GFX.med.turfR=40;GFX.high.turfR=60;
// street life at night (street.js): the coloured glow of the neon signs on the walk and the van's hazard halos (the
// shop light on the walk and the signs themselves are on every level)
GFX.low.stlGlow=false;GFX.med.stlGlow=GFX.high.stlGlow=true;
// how far from a shop's or house's room its furniture is drawn (m; interiors.js rmPartsTick)
GFX.low.rmNear=25;GFX.med.rmNear=35;GFX.high.rmNear=45;
GFX.low.extraLt=false;GFX.med.extraLt=GFX.high.extraLt=true;
// four real spotlights from the lit lamps nearest the camera, placed ones and the street lamps alike (props.js); the glow and the pools of light are on every level
GFX.low.propLt=GFX.med.propLt=false;GFX.high.propLt=true;
// ltOne: one set of shaders for the lamps, the lamps-lit one, day and night (ltTick below). High and Ultra, and Medium on a
// computer (the owner's v681 row 1110: Medium's first load made 466 shaders, about 100 of them the lamps-dark set, which the
// loading cover waited for; phones and the headset keep two, their days are lighter without the lamps)
GFX.low.ltOne=false;GFX.med.ltOne=!PHONE;GFX.high.ltOne=true;
// propLtN how many of them (up to 8), propLtSh how many of the nearest cast shadows (people, cars, posts in the pool;
// idea 88: High's starts off until a PC load report shows the extra light kind costs no stall, Graphics Street lamp shadows)
GFX.low.propLtN=GFX.med.propLtN=GFX.high.propLtN=4;GFX.low.propLtSh=GFX.med.propLtSh=GFX.high.propLtSh=0;
// the headlights' shadows (daynight.js dnHeadGfx): the side of their shadow map in pixels, 0 for none
GFX.low.headSh=GFX.med.headSh=GFX.high.headSh=0;
// real light from the lamps and ceiling lights of the Building Forge buildings nearest the camera (forgetown.js
// bfLightTick): how many is the Tuning for the level (TU.bfLtMed, bfLtHigh, bfLtUltra); Low draws none, and the
// fixtures glow on every level (set again after Ultra and Quest are made, below)
GFX.low.bfLt=false;GFX.med.bfLt=GFX.high.bfLt=true;
// the townsfolk from Human Forge (townfolk.js), at that level of detail: the phone keeps the old ones
GFX.low.forge=GFX.med.forge='';GFX.high.forge='md';
// (Medium: the detailed one of the game's own meshes within this many metres, the light one past it, as Work below;
// a phone and the Quest keep to the light one)
GFX.med.folkHi=PHONE?0:20;
// far shadows (core.js sunFar): how far either side they reach (m, 0 off) and their map's size
GFX.low.csm=GFX.med.csm=0;GFX.high.csm=170;GFX.high.csmSh=2048;
GFX.low.bounce=GFX.med.bounce=false;GFX.high.bounce=true;
GFX.low.autoExp=GFX.med.autoExp=false;GFX.high.autoExp=true;
// aa edge smoothing on the finished picture (post.js, FXAA), on top of the 4x multisampling every level has: it catches
// what that misses (leaf and fence cut-outs, glints, shader edges). High and Ultra, which draw off-screen already
GFX.low.aa=GFX.med.aa=false;GFX.high.aa=true;GFX.high.shR=36;
// High has Ultra's lighting too (post.js): contact shade (and its bounced colour), sky lighting and soft sun shadows,
// what sets buildings, machines and people down on the ground; Ultra keeps the glow, the grade and the rain looks
GFX.high.ao=GFX.high.skyLight=GFX.high.shSoft=true;
// the mown lawn (mower.js lawnLod) in full detail within 120 m on High (it was everywhere: 234,000 triangles from town)
GFX.high.lawnFar=120;
// stProbe the street reflected in the town's glass and polished metal (forgetown.js stProbeDraw)
// (off on every level since v490, a row in Graphics turns it on: on the owner's Windows PC each side's first draw froze
// the game 19 to 45 s, v489's load report id 258, which the test machine does not show. Not to be switched back on by
// default until a load report from his PC shows it drawing without a freeze)
GFX.low.stProbe=GFX.med.stProbe=GFX.high.stProbe=false;GFX.low.stBake=GFX.med.stBake=false;GFX.high.stBake=true;
// lkRef the cliffs, islands and town mirrored in the lake from last frame's picture (lake.js lkTrace; no second draw)
GFX.low.lkRef=GFX.med.lkRef=false;GFX.high.lkRef=true;
// contact soft dark patches under machines and cars where contact shade is off (contact.js; Medium, and Work below)
GFX.low.contact=GFX.high.contact=false;GFX.med.contact=true;
// pools light laid on the ground and walls by the town's lamps, lit shop fronts, signs and headlights (pools.js)
GFX.low.pools=false;GFX.med.pools=GFX.high.pools=true;
// closeDet a fine grain on the town's walls and paving within 5 ft of the eye (materials.js cdPatch)
GFX.low.closeDet=false;GFX.med.closeDet=GFX.high.closeDet=true;
// farRooms a room behind each far window, lit at night as the town's homes are (farrooms.js frPatch)
GFX.low.farRooms=false;GFX.med.farRooms=GFX.high.farRooms=true;
// Ultra: the few townsfolk nearest the camera (at most fgUltra, within TU.tfUltraR) swap to their ultra mesh (townfolk.js tfUh)
GFX.ultra=Object.assign({},GFX.high,{csm:240,csmSh:4096,name:'Ultra',forge:'hi',fgUltra:3,wild:1,turfR:75,brushR:220,tuftD:14,lawnFar:200,propLtN:8,propLtSh:2,tuftQ:3,ao:true,bloom:true,grade:true,treeR:220,skyLight:true,shSoft:true,wetDrops:true,wetGround:true,cloudQ:3,inSh:true});
GFX.low.taa=GFX.med.taa=GFX.high.taa=false;GFX.ultra.taa=true;for(const k in GFX)GFX[k].up=1;GFX.low.shafts=GFX.med.shafts=GFX.high.shafts=false;GFX.ultra.shafts=true;GFX.ultra.cull=2;GFX.ultra.headSh=1024;
// High (owner, Dec 8): the two nearest townsfolk in full detail (item 84), and drawn at 75% and built up to full size from
// the last frames (item 69, "Sharp at lower resolution"; Steady edges comes on with it)
GFX.high.fgUltra=2;// High draws at full resolution again (owner, Dec 10: 75% looked blurry)
// (their full-detail meshes and pictures are loaded only while you stand still by someone, not as you walk: townfolk.js tfUhPick)
GFX.high.fgCalm=1;
// VR through a PC: the eye buffer drawn larger than the headset's own and scaled down (supersampling), for sharper edges
// and fine detail; only the levels for strong graphics do it
GFX.low.vrSS=GFX.med.vrSS=1;GFX.high.vrSS=1.25;GFX.ultra.vrSS=1.4;
// Quest: made for VR in the Meta Quest's own browser, where the headset's chip draws every frame twice at 72 Hz. Sharp
// shadows close round you (a small shadow area), the detailed machines, ground detail and filmic light kept, and what
// costs the most cut back: grass blades, undergrowth and full-detail trees only near you, a shorter haze so less is
// drawn far off, the plain puddle surface and fewer raindrops. Picked for you in the headset, never on a screen
GFX.quest=Object.assign({},GFX.med,{name:'Quest',fwood:0,pr:1,auto:false,sh:2048,shR:16,tex:'med',aniso:4,dirt:2,lawnFar:8,fog:0.7,wmFine:false,lakeQ:0,cloudQ:0,
  rainN:700,rainSp:180,splashN:260,wakeN:160,brush:0.3,brushR:60,wild:0.35,turf:0.35,turfR:22,model:true,treeR:50,tuft:[0.5,10,30,0.15],vrSS:0.9});
GFX.quest.town=1;GFX.quest.ltOne=false;
GFX.quest.folkHi=0;GFX.quest.extraLt=false;GFX.quest.bfLt=false;GFX.quest.contact=false;
// Work: for a weaker PC (an office laptop or desktop with built-in graphics), the High look where it is cheap: the
// detailed machines, the material relief and sheen, filmic light, the weathering, the bridges' detail, and the same
// town, buildings, roads and trees as every level (the layout never changes with the Graphics setting). What costs the
// most is cut back: 1x resolution, one smaller shadow map drawn every other frame, no far shadows, bounced light or
// lamps that cast light, grass blades and undergrowth like Low, full-detail trees only near you, the medium texture
// pack, a slightly shorter haze, fewer, simpler townsfolk (the light one past 25 m, not 40) and paint without its clear coat. Picked for you on Intel graphics
GFX.work=Object.assign({},GFX.high,{name:'Work',contact:true,aa:false,stProbe:false,ao:false,skyLight:false,shSoft:false,shEvery:2,pr:1,sh:2048,shR:28,soft:false,csm:0,bounce:false,autoExp:false,inLight:false,
  tex:'med',aniso:4,dirt:2,lawnFar:10,fog:0.75,cloudQ:1,lakeQ:1,rainN:900,rainSp:240,splashN:350,wakeN:200,brush:0.15,wild:0.35,
  turf:0.35,turfR:22,brushR:60,peb:0,treeR:45,tuftQ:0,tuft:[0.6,12,40,0.2],town:1,forge:'',cull:6,rmNear:25,extraLt:false,headSh:0,propLt:false,bfLt:false,vrSS:1,coat:false,folkHi:25});
// the bridges' detail parts: gusset and cover plates, lacing and lattice, braces, lamp trim, the covered bridge's
// lattice and rafters, batter piles (bridges.js); Low and Work leave them out
GFX.low.brDet=false;GFX.med.brDet=GFX.high.brDet=GFX.ultra.brDet=GFX.quest.brDet=true;GFX.work.brDet=false;
// Tiny far detail: three.js draws everything in view, however far, and from town that is the machines and yards on the
// islands, a hundred parts each, most a pixel or two across: about 1,000 of the 1,400 draws a frame. The camera's own
// check (Frustum.intersectsObject) also skips a mesh whose width on screen is under gfxCur.cull CSS pixels, or that is
// wholly past the haze (fogged materials). Only while the game's own camera draws (not the editor, VR or other views);
// a mesh with userData.keep always draws. Indoors (the camera in a shop's or house's room that knows its openings:
// interiors.js rmSeeFrom) a part outside the building that no window, door or storefront lets the camera see is skipped
// too (rmSeen); whatever an opening shows, however small or far, draws in full. Only the camera's own pass (mainF, the
// first frustum asked each frame, as three.js culls the view before the shadows): the shadows are drawn as ever.
const gfxCull={on:false,x:0,y:0,z:0,k:0,fog:0,see:null,mainF:null},gfxSph=new THREE.Sphere();
(function(){const P=THREE.Frustum.prototype;
  P.intersectsObject=function(o){const b=o.boundingSphere!==undefined?(o.boundingSphere||(o.computeBoundingSphere(),o.boundingSphere)):(o.geometry.boundingSphere||(o.geometry.computeBoundingSphere(),o.geometry.boundingSphere));
    if(gfxCull.on&&!gfxCull.mainF)gfxCull.mainF=this;
    const s=gfxSph.copy(b).applyMatrix4(o.matrixWorld);if(!this.intersectsSphere(s))return false;
    if(!gfxCull.on||o.userData.keep)return true;
    if(gfxCull.see&&this===gfxCull.mainF&&!rmSeen(gfxCull.see,s))return false;
    const c=s.center,d=Math.hypot(c.x-gfxCull.x,c.y-gfxCull.y,c.z-gfxCull.z);if(d<=s.radius)return true;
    if(s.radius*gfxCull.k<d)return false;
    const m=o.material;return !(gfxCull.fog&&d-s.radius>gfxCull.fog&&m&&m.fog&&!Array.isArray(m))}})();
// the same test for things the game packs into its own instanced meshes (townsfolk, parked cars, MDL_SPOTS): a sphere
// at x, y, z of radius r against the last game-camera frame's tiny far detail, haze and rooms (true: draw it)
function gfxSees(x,y,z,r){if(!(gfxCur.cull>0)||edOn||renderer.xr.isPresenting||!gfxCull.k)return true;const d=Math.hypot(x-gfxCull.x,y-gfxCull.y,z-gfxCull.z);if(d<=r)return true;
  if(r*gfxCull.k<d||gfxCull.fog&&d-r>gfxCull.fog)return false;if(gfxCull.see){gfxSph.center.set(x,y,z);gfxSph.radius=r;if(!rmSeen(gfxCull.see,gfxSph))return false}return true}
function gfxCullOn(cam){const px=gfxCur.cull||0;gfxCull.on=px>0&&cam===camera&&!edOn&&!renderer.xr.isPresenting;if(!gfxCull.on)return;
  const h=renderer.domElement.clientHeight||innerHeight;gfxCull.x=cam.position.x;gfxCull.y=cam.position.y;gfxCull.z=cam.position.z;
  // radius r at distance d is r/d/tan(fov/2)*zoom*(h/2) pixels from its middle; under px/2 is culled
  gfxCull.k=h*cam.zoom/(Math.tan(cam.fov*Math.PI/360)*px);gfxCull.fog=scene.fog?scene.fog.far:0;
  gfxCull.mainF=null;gfxCull.see=rmSeeFrom(cam.position)}
// The machines on the islands from town: with the camera on the mainland (south of TU.townZ and on none of the
// islands), every machine standing on one of the islands (Corley's, the Family Island, Jessica's, Dexter's) is left out
// of the frame, its parts and shadows: the excavator, dump truck, mower, skid steer, bike, trench box, the attachments
// parked on the ground and Dexter's heavy machines and trailers. Boats on the lake, and a machine brought into town,
// still draw. Only how it is drawn: the machines go on working and are back the moment you leave town.
const gfxIsl=(x,z,m)=>mesaR(x,z)<EDGE+m||famR(x,z)<FAM_R+m||jesR(x,z)<JES_R+m||dexR(x,z)<DEX_R+m;
// (read when a frame is drawn, after every script has loaded)
function gfxMachines(){const L=[machine,truck,mower,skid,bike,tbox];
  if(typeof cpl!=='undefined'&&cpl.g)for(const k in cpl.g)if(cpl.g[k].parent===scene)L.push(cpl.g[k]);
  if(typeof hvs!=='undefined')for(const h of hvs)if(h.g)L.push(h.g);
  // and the parked twins of the machines (twins.js): about 350 parts that drew from town too
  if(typeof TWINS!=='undefined')for(const t of TWINS)if(t.g)L.push(t.g);return L}
const gfxHid=[];
function gfxAway(cam){if(cam!==camera||edOn||renderer.xr.isPresenting)return;const c=cam.position;
  if(c.z<TU.townZ||gfxIsl(c.x,c.z,30))return;
  for(const g of gfxMachines())if(g.visible&&gfxIsl(g.position.x,g.position.z,15)){g.visible=false;gfxHid.push(g)}}
// Dark lamps: every spot and point light in the scene is worked out at every pixel of every lit thing, lit or not, and
// the night's lamps (headlights, the boom light, street lamp spots, room lights, the muzzle flash) were kept in the
// scene by day at no brightness, so no shader was rebuilt when they came on: about a third of a day frame's drawing.
// While none of them is lit they are now left out of the frame (hidden for the draw, ltHide, and put back), which is
// a second set of shaders: the set for the hour it is is built at loading and the other one after it in the
// background (main.js warmAllTick), so dusk, a room's lights or a shot by day swap sets without building anything.
// ltSl.night holds for 20 s after the last lamp goes dark, so it doesn't flicker between the sets.
// On every Graphics level (v426 to v431 had High and up keep the dark lamps in every shader, one set: the owner's
// shader timing test, ?shaderbench, showed each shader then took about six times as long to build on his Windows PC,
// 334 ms against 52, so the loading got no quicker). The other set is built once you are in (main.js warmAllTick)
// (a light marked userData.flash, the gun's muzzle flash, never lights the lamps by itself: one shot by day swapped
// the whole scene to the lamps-lit shaders, each drawn for the first time there and then, the 15 s freeze of the owner's
// v484 report; it shows only while some real lamp is lit)
const ltSl={L:[],t:0,night:false,hold:0,hid:[]};
// (where the lamps' set never changes, High and Ultra, the list of lamps is only read by the warm-ups: every 4 s in play)
function ltTick(now){if(now>=ltSl.t){ltSl.t=now+(gfxCur.ltOne&&typeof LOADP==='object'&&LOADP.done?4000:1000);ltSl.L.length=0;scene.traverse(o=>{if(o.isSpotLight||o.isPointLight)ltSl.L.push(o)})}
  let lit=false;for(const l of ltSl.L)if(l.visible&&l.intensity>0&&!l.userData.flash){lit=true;break}
  // (High and Ultra keep the lamps-lit set the whole visit, gfxCur.ltOne, v492: every switch of set froze the owner's PC
  // for 11 to 15 s with no game code running, v490 and v491 reports, and drawing the other set ahead behind the loading
  // cover, v491, did not stop it. Unlit lamps then cost about a third of a day frame away from town; in town the
  // buildings' fixtures keep the set lit anyway. The other set is not built either: about 19 s less loading)
  const was=ltSl.night;if(lit||gfxCur.ltOne){ltSl.night=true;ltSl.hold=now+20000}else if(now>ltSl.hold)ltSl.night=false;
  // (each switch in play goes in the timeline with the lamp that lit, v491: a switch draws everything in view with the
  // other set, and the load reports could not say when one happened or what lit)
  if(ltSl.night!==was&&typeof LOADP==='object'&&LOADP.done&&typeof pfMark==='function')try{let nm='';if(ltSl.night)for(const l of ltSl.L)if(l.visible&&l.intensity>0&&!l.userData.flash){let q=l;while(q&&!nm){nm=q.name||(q.userData&&q.userData.pfSrc)||'';q=q.parent}
      const p=l.getWorldPosition(new THREE.Vector3());nm=(nm||l.type)+' @'+Math.round(p.x)+','+Math.round(p.z);break}
    pfMark("Lamps' shader set changed",performance.now(),ltSl.night?'to lamps lit: '+nm:'to lamps out')}catch(e){}}
// hide the lamps for a draw or a shader pass (dark: true for the day set, false for none hidden); ltShow puts them back
function ltHide(dark){if(dark)for(const l of ltSl.L)if(l.visible){l.visible=false;ltSl.hid.push(l)}}
function ltShow(){while(ltSl.hid.length)ltSl.hid.pop().visible=true}
{const r=renderer.render.bind(renderer);renderer.render=function(sc,cam){gfxCullOn(cam);gfxAway(cam);if(typeof bfShellView==='function')bfShellView(sc,cam);if(typeof warmFarHide==='function')warmFarHide(cam);if(sc===scene&&typeof mdlSpotCull==='function')mdlSpotCull(cam);if(sc===scene&&typeof propPkCull==='function')propPkCull(cam);const lt=!ltSl.hid.length&&!ltSl.night;if(lt)ltHide(true);try{r(sc,cam)}finally{if(lt)ltShow();gfxCull.on=false;while(gfxHid.length)gfxHid.pop().visible=true;if(typeof bfShellDone==='function')bfShellDone()}}}
let gfxKey='high',gfxOver={},gfxCur=Object.assign({},GFX.high);
function gfxName(){return GFX[gfxKey].name+(Object.keys(gfxOver).length?' (custom)':'')}
function gfxGuess(){if(PHONE||IS_QUEST)return 'low';
  try{const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),r=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';if(/intel/i.test(r))return 'work'}catch(e){}
  return 'high'}
// the Meta Quest's own browser draws VR on the headset's chip: it has its own level (bhd_vrq, Quest unless picked) that
// replaces the setting while in the headset; through a PC the player's setting stays
const IS_QUEST=/OculusBrowser|Quest/.test(navigator.userAgent);
function vrGfxKey(){let k=null;try{k=localStorage.getItem('bhd_vrq')}catch(e){}return k==='low'||k==='med'||k==='high'?k:'quest'}
function vrGfxPick(k){try{localStorage.setItem('bhd_vrq',k)}catch(e){}vrGfxSync()}
function vrGfxSync(){$('#vrGfxRow').hidden=!IS_QUEST;document.querySelectorAll('[data-vq]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.vq===vrGfxKey());b.onclick=()=>vrGfxPick(b.dataset.vq)})}
// the preset with the panel's changes on top, put into effect
const prKeep={v:0,t:0,k:()=>gfxKey+'|'+maxPR};
function prKept(){try{const o=JSON.parse(localStorage.getItem('bhd_prKeep')||'null');return o&&o.k===prKeep.k()&&o.pr>0?o.pr:0}catch(e){return 0}}
// (v671) The number of lamps and shadows and drawing by way of the effects' picture are part of every shader. Changed in play, High to
// Medium was 510 new shaders and a 118 s wait on the owner's PC, Medium to Low the whole 120 s (v668). So a level picked in play keeps
// those as the game loaded with, and has them all from the next load; everything else changes at once.
// gfxShape: what the load had of them, null while loading. One of them picked by itself in the panel still changes there and then
const GFX_SHAPE=['csm','extraLt','propLt','propLtN','propLtSh','headSh','bfLt','inSh','ltOne','filmic'],GFX_POST=['autoExp','aa','ao','bloom','grade','taa'];
let gfxShape=null;
function gfxShapeKeep(){const s={};for(const k of GFX_SHAPE)s[k]=gfxCur[k];if(GFX_POST.some(k=>gfxCur[k]))s.autoExp=true;else for(const k of GFX_POST)s[k]=false;s.shOn=gfxCur.sh>0;s.key=gfxKey;s.gun=!!gfxCur.pbr;s.env=skyEnvRT.width;return s}
function gfxApply(){const g=gfxCur=Object.assign({},GFX[gfxKey],gfxOver);
  if(gfxShape){for(const k in gfxShape)if(k in g&&!(k in gfxOver))g[k]=gfxShape[k];if(gfxShape.shOn&&!(g.sh>0)&&!('sh' in gfxOver))g.sh=512}
  // resolution cap (the auto resolution works under it); a preset stops at the screen's own, a picked one may go past it
  maxPR='pr' in gfxOver?g.pr:Math.min(devicePixelRatio||1,g.pr);pr=maxPR;viewDirty=true;
  // (Dec 15) the automatic resolution starts where it settled last time on this screen and setting, not at the top:
  // on the owner's PC it stepped down three times in the first 20 s of every load (33 to 41 fps meanwhile), each step
  // remaking every screen-sized buffer on a card already busy; it still goes up by itself when there is room
  if(g.auto){const s=prKept();if(s)pr=Math.min(maxPR,Math.max(Math.min(1,maxPR),s))}prKeep.v=pr;
  // shadows: off, or the map size and filter
  sun.castShadow=g.sh>0;
  if(g.sh>0&&sun.shadow.mapSize.x!==g.sh){sun.shadow.mapSize.set(g.sh,g.sh);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
  const sc=sun.shadow.camera;if(sc.right!==g.shR){sc.left=sc.bottom=-g.shR;sc.right=sc.top=g.shR;sc.updateProjectionMatrix()}
  const st=THREE.PCFShadowMap;sun.shadow.radius=g.soft?1.5:1;
  // far shadows: a wider, coarser map past the near one, csm m either side (0 off; core.js sunFar), only with the near one
  const fr=g.sh>0?g.csm||0:0,fn=g.csmSh||2048,fc=sunFar.shadow.camera;sunFar.visible=sunFar.castShadow=fr>0;
  if(fr>0){if(sunFar.shadow.mapSize.x!==fn){sunFar.shadow.mapSize.set(fn,fn);if(sunFar.shadow.map){sunFar.shadow.map.dispose();sunFar.shadow.map=null}}
    if(fc.right!==fr){fc.left=fc.bottom=-fr;fc.right=fc.top=fr;fc.far=3*fr+360;fc.updateProjectionMatrix()}
    sunFar.shadow.radius=g.soft?1.5:1;sunFarL.set(0,0,0)}
  else if(sunFar.shadow.map){sunFar.shadow.map.dispose();sunFar.shadow.map=null}
  // lighting: filmic, or a plain exposure that keeps about the same brightness for much less work per pixel
  const tm=g.filmic?THREE.ACESFilmicToneMapping:THREE.LinearToneMapping,te=(g.filmic?0.8:0.75)*g.exp;
  if(renderer.shadowMap.type!==st||renderer.toneMapping!==tm){renderer.shadowMap.type=st;renderer.toneMapping=tm;
    scene.traverse(o=>{if(o.material)for(const m of [].concat(o.material))m.needsUpdate=true})}
  rmExp0=te;renderer.toneMappingExposure=te*rmAdapt*exAdapt;
  // ground detail: the cut-face detail, material library and machine grime (detail), and the grass and dirt textures (base)
  gfxDetail=g.detail;gfxBase=g.base;matU.texPbr.value=g.pbr?1:0;treePbr(g.pbr);shopPbr(g.pbr);if(typeof bfFloorPbr==='function')bfFloorPbr();
  // trees drawn with the full model out to this distance, the light one beyond (trees.js)
  if(treeNearR!==g.treeR){treeNearR=g.treeR;treeLodDirty=true}if(texOn){texMixU.value=gfxDetail;texBaseU.value=gfxBase;matTexUpdate()}
  // the ground pack's size, its filtering and the large-scale variation map (terrain.js)
  texTierSet(g.tex);texAnisoSet(g.aniso);macroSet(g.macro);
  // puddles: a finer water surface with sky reflections, or a 1 ft one without (water.js); the water itself is the same
  if(WM_K!==(g.wmFine?1:GRID_K))wmSet(g.wmFine);
  mudGfx(g.wmFine);
  // the lake: close-up ripples and rain rings (lake.js)
  lakeGfx(g.lakeQ);lakeRefGfx(g.lkRef);if(typeof contactGfx==='function')contactGfx(g.contact);
  // the screen effects: shade where things meet, glow, colour grade (post.js)
  // the eye adjusting to the light outdoors (post.js; before postGfx, which keeps the off-screen picture for it)
  autoExpGfx(g.autoExp);
  taaGfx(g.taa,g.up);shaftGfx(g.shafts);if(typeof beamGfx==='function')beamGfx(g.shafts);postGfx(g.ao,g.bloom,g.grade,g.aa);
  // the warm light in Jessica's library (jessica.js) and the boom's work light (daynight.js)
  jesLightGfx(g.extraLt);dnBoomGfx(g.extraLt);dnHeadGfx(g.extraLt,g.headSh);if(typeof propLampGfx==='function')propLampGfx(g.propLt,g.propLtN,g.propLtSh);
  // sky lighting, soft sun shadows and rain on the machines (post.js)
  ultraGfx(g.skyLight,g.shSoft&&g.sh>0,g.wetDrops,g.wetGround);
  // the light thrown up off the ground measured from the ground itself, or an earth colour (post.js)
  bounceGfx(g.bounce);
  // a room's own bounced light, reflections and shadows (forgetown.js)
  if(typeof inLightGfx==='function')inLightGfx(g.inLight,g.inSh&&g.sh>0);
  if(typeof stProbeGfx==='function')stProbeGfx(g.stProbe);if(typeof stBakeGfx==='function')stBakeGfx(g.stBake);if(typeof lndGfx==='function')lndGfx(g.pools);if(typeof cdGfx==='function')cdGfx(g.closeDet);if(typeof frGfx==='function')frGfx(g.farRooms);
  // machine models: the detailed one from its file, or the simple shapes (models.js)
  mdlGfx(g.model);
  // the mountains and the pebbles (scenery.js, pebbles.js)
  mtnGfx(g.mtnQ);if(typeof farWoodsGfx==='function')farWoodsGfx(g.fwood);if(typeof pebGfx==='function')pebGfx(g.peb);
  // wear, dust, caked mud and clear-coated paint on the detailed machines, with the relief setting (models.js)
  wearGfx(g.pbr&&g.model,g.coat);
  // the bridges: their detail parts, pictures (not on Low) and relief (bridges.js)
  brGfx(g);
  // the boats' gelcoat scuffs (family.js)
  famGelGfx(g);
  // the town's weathering decals (mainland.js)
  mainGrimeGfx(g.grime);
  // the neon's glow on the walk (street.js)
  if(typeof stlGfx==='function')stlGfx(g);
  // undergrowth round the trees (brush.js)
  brushGfx(g.brush,g.brushR);
  // how finely the grass and weeds are shaped (scenery.js)
  tuftQuality(g.tuftQ);
  // raindrops drawn (rain.js); the rain itself is the same
  rainGfx(g.rainN,g.rainSp);
  // drops in the splash when something goes through a puddle (mud.js); the puddle itself is the same
  splashGfx(g.splashN);
  // boat wake marks drawn (boats.js); the wakes themselves are the same
  if(typeof wakeGfx==='function')wakeGfx(g.wakeN);
  // people and cars in town (townfolk.js): how many; each device's own, never saved
  if(typeof tfGfx==='function')tfGfx(g.town);
  // field of view and haze (effects.js, rain.js)
  gfxFov=g.fov;gfxFog=g.fog;scene.fog.far=760*g.fog;if(typeof resize==='function')resize();
  if(typeof bfSync==='function')bfSync();
  if(typeof gfxPanelSync==='function')gfxPanelSync()}
// When a device can't hold its Graphics setting (main.js counts the slow seconds at the lowest resolution), it steps
// down one level and says so: Ultra to High, High to Medium, Medium to Work, Work to Low. Picking a level yourself keeps it: the guard
// then rests until the page reloads
const GFX_DOWN={ultra:'high',high:'med',med:'work',work:'low'};
let ultraLowN=0,ultraGuardOff=false,gfxStepping=false;
function ultraGuard(f){ultraLowN=0;if(ultraGuardOff)return;const from=gfxKey,to=GFX_DOWN[from];if(!to)return;
  gfxStepping=true;setGfx(to,true);gfxStepping=false;
  toast(say(from==='ultra'?'ultraSlow':'gfxSlow',{fps:f,from:GFX[from].name,name:GFX[to].name}),'bad')}
// A Graphics change while playing (v668). A level has its own number of lamps, shadows and effects, and those are part of every
// shader: High to Medium asked for about 280 new ones and Medium to Low 200 more, and the next frame drew with them before they
// were built, the game locked up for 8 to 68 s at a time on the owner's PC (v667). So the last picture stays up with a line saying what is
// going on, the world stands still behind it with nothing drawn, every shader is asked for in one go and waited out, the first frames are
// drawn behind the picture, and then it lifts. If that takes over GFX_HOLD_MAX the picture lifts anyway, and the shader gate
// (main.js shGateTick) keeps back what is not ready.
// ph: 0 off, 1 the change settling (models, pictures), 2 shaders being built, 3 resting, 4 first frames behind the picture
const GFX_HOLD_MAX=120000,GFX_SETTLE=3000,gfxHold={ph:0,t:0,t0:0,f:0,n:0,job:0,pend:0,p0:0,unmade:false,cv:null,el:null,said:'',
  can:()=>typeof LOADP==='object'&&LOADP.done&&!edOn&&!bench.on&&!vrOn(),
  // (called before anything changes: the picture of the world as it is)
  grab(){if(this.ph||!this.can())return;try{postRender();const c=renderer.domElement,v=this.cv||(this.cv=document.createElement('canvas'));
      if(!v.id){v.id='gfxHoldPic';v.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity .25s';c.after(v)}
      v.width=c.width;v.height=c.height;v.getContext('2d').drawImage(c,0,0);v.hidden=false;v.style.opacity=1}catch(e){}},
  go(){if(!this.can())return;const now=performance.now();if(!this.ph){this.t0=now;this.p0=renderer.info.programs.length}
    this.ph=1;this.t=now;this.f=0;this.n=0;this.job++;this.pend=0;shGate.era++;
    // (the lamps are counted again at once: the last level's lit set was kept 20 s more, and then every shader was built a second time)
    ltSl.t=ltSl.hold=0;
    if(!this.el){const e=this.el=document.createElement('div');e.id='gfxHoldSay';e.setAttribute('role','status');
      e.style.cssText='position:fixed;left:50%;top:34%;transform:translateX(-50%);z-index:9;pointer-events:none;padding:10px 16px;border-left:3px solid var(--machine);border-radius:var(--r);background:rgba(12,15,18,.86);color:#fff;font:600 var(--t2)/1.3 var(--f-display);text-align:center;max-width:80vw';document.body.appendChild(e)}
    this.el.hidden=true},
  // (true while nothing is to be drawn: main.js loadHold)
  get dark(){return this.ph>0&&(this.ph<4||!!cardF.s||this.unmade)},
  tick(){if(!this.ph)return;const now=performance.now(),d=now-this.t;this.f++;
    // (nor in the first frames behind the picture while any shader is being made: a draw stands behind it with the page held, as behind the loading cover, main.js shBld)
    this.unmade=this.ph===4&&renderer.info.programs.some(p=>p.isReady&&!p.isReady());
    if(this.el.hidden&&now-this.t0>500)this.el.hidden=false;
    if(!this.el.hidden){const s=say('gfxHold',{name:GFX[gfxKey].name,s:Math.round((now-this.t0)/1000)});if(s!==this.said)this.el.textContent=this.said=s}
    if(!this.can()||now-this.t0>GFX_HOLD_MAX){this.end(true);return}
    if(this.ph===1){if(this.f<5||(mdlBusy()||gpuQ.length)&&d<6000)return;
      this.ph=2;this.t=now;this.f=0;const J=this.job,root=warmRoot(),W=p=>{if(!p||!p.then)return;this.pend++;const e=()=>{if(J===this.job)this.pend--};p.then(e,e)},t=f=>{try{W(f())}catch(e){}};
      t(()=>warmCompile(root,scene));t(()=>warmShadows(root));t(rcWarm);t(postWarm);t(()=>clWarm());t(bnWarmAll);
      // (and with the lamps the other way, lit or dark, where a level changes sets: or dusk would do all this again)
      if(!gfxCur.ltOne)t(()=>warmCompile(root,scene,true));return}
    // (each frame meanwhile the gate goes over what is in view and asks for whatever the pass above left out)
    if(this.ph===2){this.n=this.pend||gpuLine.w||shGate.busy||shGate.asked||gpuQ.length||renderer.info.programs.some(p=>p.isReady&&!p.isReady())?0:this.n+1;
      if(this.n>2){this.ph=3;this.t=now}return}
    // (a shader just built can still hold up a first draw: main.js aheadStep. Here that is hidden, but shorter after a rest)
    if(this.ph===3){if(d>1000){this.ph=4;this.t=this.q=now;this.f=this.n=this.ft=0}return}
    if(cardF.s&&!cardDone())return;if(this.ft){this.n=now-this.ft<150?this.n+1:0;this.ft=0}
    // (where new shaders were built the picture stays till the card has kept up for GFX_SETTLE ms with nothing left in hand: lifted after three
    // quick frames, the next thing to be drawn held Medium for 9.9 s, 1.9 s after the lift, v671 row 1054)
    if(!this.n||this.busy())this.q=now;const made=renderer.info.programs.length>this.p0;
    if(this.n>2&&(!made||now-this.q>GFX_SETTLE)||d>25000)this.end()},
  busy(){return !!(shGate.busy||gpuQ.length||gpuLine.n||gpuLine.r||warmAll&&warmAll.pend||renderer.info.programs.some(p=>p.isReady&&!p.isReady()))},
  // (after each frame drawn behind the picture: a fence tells when the card is through it, and the picture lifts after three that
  // took it under 0.15 s: lifted after the first few, the next froze for 8 to 11 s, v668)
  drawn(){if(this.ph!==4||cardF.s)return;cardMark();this.ft=performance.now()},
  end(cut){const now=performance.now();pfMark('Graphics changed',this.t0,`to ${gfxName()} · ${this.p0} to ${renderer.info.programs.length} shaders${cut?' · not waited out':''}`);
    this.ph=0;this.job++;this.el.hidden=true;tabSeen.t=viewShot.t=now;for(const p of renderer.info.programs)cardSeen.add(p);
    if(this.cv){const v=this.cv;v.style.opacity=0;setTimeout(()=>{if(!this.ph){v.hidden=true;v.width=v.height=1}},300)}}};
// (one setting: only the ones a shader can depend on. The sliders and the resolution change no shader, the far shadows aside)
const gfxHoldFor=id=>{const r=GFX_ROWS.find(r=>r.id===id);return id==='csm'||!!(r&&r.opts&&!/^(pr|auto|fps)$/.test(id))};
// A change picked while the game is still loading (Dec 24): as one in play, it keeps the lamps, shadows and effects the load began with, whose
// shaders are being made already; the few it does need are asked for by one more shader pass, which the loading cover waits for. Before, the new
// level's whole set was met as things were first drawn (the owner's v688 row 1135: Medium picked 5.8 s into a load, 48.6 s)
const gfxLoading=()=>typeof LOADP==='object'&&!LOADP.done&&!!LOADP.gameT&&!bench.on&&!vrOn();
function gfxLoadPass(){const W=warmAll;if(W){W.mats=0;W.postW=0;W.still=0;W.next=0}try{rcWarm()}catch(e){}}
function setGfx(k,picked){gfxHold.grab();const ld=!!picked&&gfxLoading();if((gfxHold.can()||ld)&&!gfxShape)gfxShape=gfxShapeKeep();gfxKey=GFX[k]?k:gfxGuess();if(picked&&typeof ultraLowN!=='undefined'){ultraLowN=0;if(!gfxStepping)ultraGuardOff=true}
  if(picked){gfxOver={};try{localStorage.removeItem('bhd_gfxc')}catch(e){}}
  gfxApply();gfxHold.go();if(ld)gfxLoadPass();
  // dirt detail follows the setting when picked (or the first time), and stays its own setting after that
  let saved=null;try{saved=localStorage.getItem('bhd_dirt')}catch(e){}
  if(picked||saved===null)setDirtLevel(GFX[gfxKey].dirt,picked);
  if(picked){try{localStorage.setItem('bhd_gfx',gfxKey)}catch(e){}toast(say('gfx',{name:GFX[gfxKey].name}),'good')}}
// one setting changed in the panel (back to the preset's own value drops it from the changes)
function gfxSet(id,v){const hold=gfxHoldFor(id),ld=hold&&gfxLoading();if(hold)gfxHold.grab();if(ld&&!gfxShape)gfxShape=gfxShapeKeep();
  if(gfxShape){if(id in gfxShape||GFX_POST.includes(id))gfxShape[id]=v;if(id==='sh')gfxShape.shOn=v>0;if(id==='skyLight')gfxShape.env=0}
  if(JSON.stringify(v)===JSON.stringify(GFX[gfxKey][id]))delete gfxOver[id];else gfxOver[id]=v;
  try{if(Object.keys(gfxOver).length)localStorage.setItem('bhd_gfxc',JSON.stringify(gfxOver));else localStorage.removeItem('bhd_gfxc')}catch(e){}
  gfxApply();if(hold)gfxHold.go();if(ld)gfxLoadPass()}

// ---------- the panel ----------
// each row: id, label, a hint, and either choices [value, label] or a slider (min, max, step, how the value reads)
const FT_M=3.28084,onOff=[[true,'On'],[false,'Off']];
const GFX_ROWS=[
  ['Screen'],
  {id:'pr',label:'Resolution',hint:'Pixels drawn per screen dot. The biggest cost on phones.',opts:[[0.5,'0.5x'],[0.75,'0.75x'],[1,'1x'],[1.5,'1.5x'],[2,'2x'],[3,'3x']]},
  {id:'auto',label:'Auto resolution',hint:'Lowers the resolution by itself when the game slows down.',opts:onOff},
  {id:'fps',label:'Frame cap',hint:'30 saves battery and heat.',opts:[[30,'30'],[60,'60'],[0,'None']]},
  {id:'fov',label:'Field of view',hint:'How wide the camera sees.',min:-15,max:40,step:1,fmt:v=>`${Math.round(camFovBase()+v)}°`},
  ['Light and shadows'],
  {id:'sh',label:'Shadows',hint:'Shadow sharpness. Off is the biggest saving after resolution.',opts:[[0,'Off'],[512,'512'],[1024,'1024'],[2048,'2048'],[4096,'4096']]},
  {id:'shR',label:'Shadow distance',hint:'How far around you things cast shadows. Farther spreads the same shadow map wider, so edges get softer.',min:14,max:80,step:2,fmt:v=>`${Math.round(v*FT_M)} ft`},
  {id:'csm',label:'Far shadows',hint:'Hills, buildings and trees out past the near shadows still cast theirs, from a coarser second shadow map. Costs a good graphics card.',min:0,max:400,step:10,fmt:v=>v?`${(v*FT_M/5280).toFixed(2)} mi`:'Off'},
  {id:'soft',label:'Soft shadow edges',opts:onOff},
  {id:'shSoft',label:'Soft sun shadows',hint:'Shadows sharp where things touch the ground and softer the farther they fall, like real sunlight. Costs a strong graphics card. Adjust on the screen editor\'s Tuning tab (Ultra).',opts:onOff},
  {id:'skyLight',label:'Sky lighting',hint:'Shade and reflections take their colour from the sky as it is: warm at sunrise and sunset, blue at dusk, grey in the rain.',opts:onOff},
  {id:'filmic',label:'Filmic lighting',hint:'Camera-like light and colour. Off is plainer and faster.',opts:onOff},
  {id:'exp',label:'Brightness',min:0.6,max:1.4,step:0.05,fmt:v=>`${Math.round(v*100)}%`},
  {id:'fog',label:'Haze distance',hint:'How far you see before the air turns hazy.',min:0.4,max:2,step:0.1,fmt:v=>`${(760*v*FT_M/5280).toFixed(1)} mi`},
  ['Screen effects'],
  {id:'autoExp',label:'Eye adjusts to light',hint:'The picture brightens as you look into shade, under a bridge or into the woods, and darkens over bright water or open sky, as your eyes would. Draws the picture off-screen first, which costs a little.',opts:onOff},
  {id:'bounce',label:'Measured ground bounce',hint:'The light thrown up off the ground onto the undersides of things takes the colour and brightness of the ground round you (grass, dirt, the lake, shade), measured every second and a half.',opts:onOff},
  {id:'stBake',label:'Street in shop windows (still)',hint:'Main Street\'s glass and polished metal reflect a picture of the street taken ahead of time, by day and by night. Costs nothing while you play.',opts:onOff},
  {id:'stProbe',label:'Street in shop windows',hint:'The town\'s glass and polished metal reflect the street round you (buildings, cars, lamps), taken again every few seconds, instead of only the sky. Off unless you turn it on: on some Windows PCs its first pictures freeze the game for many seconds near town.',opts:onOff},
  {id:'shafts',label:'Light in the air',hint:'Sunbeams through trees and past roofs when the sun is low, and beams of light under street lamps on damp nights (Ultra).',opts:onOff},
  {id:'taa',label:'Steady edges',hint:'Keeps edges, leaves, wires and far glints from crawling and flickering as you move, by blending each picture with the last few (Ultra). Moving things can look a touch soft.',opts:onOff},
  {id:'up',label:'Sharp at lower resolution',hint:'Draws the world with fewer pixels and builds the full-size picture from the last few frames (Steady edges comes on with it). The biggest saving on the graphics card: 75% draws about half the pixels. Fine detail can shimmer or smear a little as things move.',opts:[[1,'Off'],[0.75,'75%'],[0.67,'67%']]},
  {id:'aa',label:'Edge smoothing',hint:'Smooths the stair-steps and shimmer left on leaves, fences, wires and bright glints (anti-aliasing on the finished picture, on top of the 4x every level has). Costs little; strength is on the screen editor\'s Tuning tab (Screen effects).',opts:onOff},
  {id:'ao',label:'Contact shade',hint:'Soft shade where things meet the ground and in hollows (ambient occlusion), fine sun shadows where small things touch, and light bounced off nearby things in their colour. Costs a strong graphics card.',opts:onOff},
  {id:'bloom',label:'Glow',hint:'A soft glow round the sun, lamps and bright glints.',opts:onOff},
  {id:'grade',label:'Colour grade',hint:'Camera-like contrast and colour with warm light and cool shade, sharpening, a soft blur far off, and slightly darker corners. Adjust them on the screen editor\'s Tuning tab (Screen effects).',opts:onOff},
  ['Textures'],
  {id:'tex',label:'Texture size',hint:'Ground and machine textures. Bigger is sharper and uses more memory.',opts:[['low','512'],['med','1024'],['high','2048']]},
  {id:'base',label:'Ground texture',hint:'Grass and dirt detail on the ground.',opts:[[1,'On'],[0,'Off']]},
  {id:'detail',label:'Extra detail',hint:'Cut dirt faces, painted materials and grime on the machines.',opts:[[1,'On'],[0,'Off']]},
  {id:'pbr',label:'Material relief',hint:'Painted gravel, brick, concrete and other materials show bumps and glints in the sun and in the rain. Adjust them on the screen editor\'s Tuning tab (Ground look).',opts:onOff},
  {id:'macro',label:'Ground variation',hint:'Large soft light and dark patches that hide the texture repeating.',opts:onOff},
  {id:'aniso',label:'Sharpness at an angle',hint:'Keeps far-off ground crisp (anisotropic filtering).',opts:[[1,'1x'],[2,'2x'],[4,'4x'],[8,'8x'],[16,'16x']]},
  ['Grass and scenery'],
  {id:'brush',label:'Undergrowth',hint:'Leafy shrubs round the trees.',opts:[[0,'Off'],[0.35,'Few'],[0.7,'Some'],[1,'Full']]},
  {id:'wild',label:'Wild growth',hint:'Tall grass gone to seed and bushes in the rough ground. Thicker costs triangles.',opts:[[0,'Off'],[0.35,'Sparse'],[0.65,'Some'],[0.85,'Thick'],[1,'Full']]},
  {id:'bfMain',label:'Town from Building Forge',hint:'The town\'s shops, Town Hall, hotel, library, brewery, store and waterfront as designed in Daylight House Studio, with their rooms, furniture and stairs. Off shows the game\'s older stand-ins (lighter for a slow phone).',opts:onOff},
  {id:'bfHomes',label:'Town houses from Building Forge',hint:'The neighbourhoods\' houses as designed in Daylight House Studio. The heaviest part of the town; off shows the game\'s older stand-ins.',opts:onOff},
  {id:'inLight',label:'Room lighting',hint:'Inside a building, light bounces round the room off its walls, floor and ceiling, its steel, glass and polished tops reflect it, and daylight comes in only through its windows and doors. For strong graphics cards.',opts:onOff},
  {id:'propLtSh',label:'Street lamp shadows',hint:'The street lamp nearest you (or the two nearest) casts real shadows: you, people, cars and railings across the sidewalk. Ultra has two. Switching it on or off makes the graphics card rebuild its shaders once, which can take a minute.',opts:[[0,'Off'],[1,'Nearest'],[2,'Two nearest']]},
  {id:'inSh',label:'Lamp shadows',hint:'The lamps and ceiling lights nearest you cast shadows, so walls and furniture block their light. For strong graphics cards.',opts:onOff},
  {id:'bfLt',label:'Building lights',hint:'After dark, real light from the lamps and ceiling lights of the Building Forge buildings nearest you (2 on Medium, 4 on High, 6 on Ultra unless the Tuning says otherwise; each costs every pixel a little). Off leaves the fixtures glowing only.',opts:onOff},
  {id:'turf',label:'Town lawns',hint:'Grass blades, clover, weeds and fallen leaves on the town\'s lawns. Thicker costs triangles.',opts:[[0,'Off'],[0.35,'Sparse'],[0.65,'Some'],[1,'Full']]},
  {id:'tuftD',label:'Grass detail distance',hint:'Grass and weeds farther than this are drawn with simpler blades (a Grass quality step down, and two steps past two and a half times as far). Farther costs triangles; 0 keeps the full quality everywhere.',min:0,max:80,step:2,fmt:v=>v?`${Math.round(v*FT_M)} ft`:'Everywhere'},
  {id:'brushR',label:'Undergrowth distance',hint:'How far out the shrubs round the trees are drawn. Farther costs triangles.',min:40,max:400,step:10,fmt:v=>`${Math.round(v*FT_M)} ft`},
  {id:'turfR',label:'Town lawn distance',hint:'How far out the town\'s lawn grass and leaves are drawn.',min:10,max:120,step:5,fmt:v=>`${Math.round(v*FT_M)} ft`},
  {id:'model',label:'Machine models',hint:'Detailed models (every machine and boat, the excavator with a full cab inside, the trench box and attachments, and the yards\' and towns\' cones, light towers, barriers, lamps, benches and tables) or the simple ones. Detailed downloads about 17 MB once.',opts:[[true,'Detailed'],[false,'Simple']]},
  {id:'cull',label:'Tiny far detail',hint:'Skips drawing parts too small to see: far machines\' bolts, hoses and handles, signs and lamps a few pixels across. Lower keeps more; Off draws everything.',min:0,max:8,step:0.5,fmt:v=>v?`Under ${v} px`:'Off'},
  {id:'treeR',label:'Tree detail distance',hint:'How far trees keep their full model of branches and leaves.',min:20,max:400,step:5,fmt:v=>`${Math.round(v*FT_M)} ft`},
  {id:'tuftQ',label:'Grass quality',hint:'How finely the grass and weeds are shaped: more blades, bent in more steps, finer leaves, petals and seed heads. Costs triangles.',opts:[[0,'Simple'],[1,'Good'],[2,'Fine'],[3,'Best']]},
  {id:'tuftA',label:'Grass blades',hint:'How many blades are drawn. The main triangle cost.',min:0,max:1,step:0.05,fmt:v=>`${Math.round(v*100)}%`},
  {id:'tuftR',label:'Grass distance',hint:'How far the blades reach before they thin out.',min:5,max:60,step:1,fmt:v=>`${Math.round(v*FT_M)} ft`},
  {id:'lawnFar',label:'Lawn full detail',hint:'The tall lawn is drawn simpler past this distance.',opts:[[0,'On it only'],[6,'20 ft'],[15,'50 ft'],[30,'100 ft'],[1e9,'All']]},
  ['Effects'],
  {id:'dirt',label:'Dirt detail',hint:'Clods, flying dirt and lumpy loads. 16x is for screenshots.',opts:[[1,'1x'],[2,'2x'],[4,'4x'],[16,'16x']]},
  {id:'lakeQ',label:'Lake water',hint:'Fine ripples close up and rain rings on the lake, or plainer water.',opts:[[0,'Simple'],[1,'Good'],[2,'Fine']]},
  {id:'fwood',label:'Far-shore woods',hint:'Trees standing on the lower slopes of the mountains across the lake, turning with the seasons. One draw for all of them. Not drawn on Low.',opts:[[0,'Off'],[0.5,'Thin'],[1,'Full']]},
  {id:'farRooms',label:'Rooms behind far windows',hint:'Far buildings\' windows show a room behind the glass, lit in the evening, instead of looking hollow.',opts:onOff},
  {id:'closeDet',label:'Close-up detail',hint:'A fine grain on walls and paving when you stand right up to them, so they don\'t go soft and flat.',opts:onOff},
  {id:'pools',label:'Light on the ground',hint:'Every lit lamp, shop front, neon sign and car headlight in town lays its light on the sidewalk, road and walls at night, without adding real lights.',opts:onOff},
  {id:'contact',label:'Ground patches',hint:'A soft dark patch on the ground under each machine and car, for when Contact shade is off.',opts:onOff},
  {id:'lkRef',label:'Shores in the lake',hint:'The lake mirrors the cliffs, islands, town and boats round it, as well as the sky (from the picture already drawn: nothing is drawn twice). Needs Contact shade or another screen effect on.',opts:onOff},
  {id:'wmFine',label:'Puddle water',hint:'Fine water with sky reflections, or simple.',opts:[[true,'Fine'],[false,'Simple']]},
  {id:'rainN',label:'Raindrops',opts:[[0,'Off'],[600,'600'],[1500,'1500'],[3000,'3000'],[6000,'6000']]},
  {id:'rainSp',label:'Rain splashes',hint:'Spray and spreading rings where the drops land near you.',opts:[[0,'Off'],[160,'160'],[400,'400'],[900,'900'],[1800,'1800']]},
  {id:'wetDrops',label:'Rain on machines',hint:'Beads of water on the machines\' paint and glass, running down the sides while it rains.',opts:onOff},
  {id:'wetGround',label:'Wet ground shine',hint:'Soaked dirt and mud shine with a film of water that mirrors the sky, most at a slant.',opts:onOff},
  {id:'splashN',label:'Puddle splash',opts:[[0,'Off'],[250,'250'],[600,'600'],[1200,'1200'],[2400,'2400']]},
  {id:'wakeN',label:'Boat wakes',opts:[[0,'Off'],[140,'140'],[300,'300'],[640,'640']]},
  {id:'town',label:'Townsfolk',hint:'People walking the town and cars driving its streets. Fewer cost less on phones.',opts:[[0,'Off'],[1,'Few'],[2,'Some'],[3,'Busy']]}];
function camFovBase(){return innerWidth<innerHeight?68:58}
// grass blades are one array in GFX; the panel shows its amount and distance, the fade-out distance follows
function gfxGet(id){const g=gfxCur;if(id==='tuftA')return g.tuft[0];if(id==='tuftR')return g.tuft[1];if(id==='dirt')return DIRT;return g[id]}
// (item 259) what a setting costs on this device, measured: when you change a row, the graphics card's time for a frame
// (main.js gpuT, where the browser has the timer) is noted just before and again six seconds after, as long as you
// stood still meanwhile and the resolution did not step by itself; the difference is kept on this device (bhd_gfxCost,
// the last three changes a row) and shown under the row. Nothing is switched to measure it: only your own changes count
let gfxCost={};try{gfxCost=JSON.parse(localStorage.getItem('bhd_gfxCost')||'{}')||{}}catch(e){}
const gfxCostLab=(r,v)=>{if(r.opts){const o=r.opts.find(o=>JSON.stringify(o[0])===JSON.stringify(v));return o?o[1]:String(v)}return r.fmt?r.fmt(v):String(v)};
function gfxCostNote(id,v0,v1){const r=GFX_ROWS.find(r=>r.id===id);if(!r||typeof gpuT!=='object'||gpuT.n<=60||JSON.stringify(v0)===JSON.stringify(v1))return;
  const ms0=gpuT.ms,pr0=typeof pr==='number'?pr:0,x=camera.position.x,z=camera.position.z,m0=mode,k=gfxKey;
  setTimeout(()=>{if(document.hidden||gpuT.n<=60||(typeof pr==='number'?pr:0)!==pr0&&id!=='pr'||mode!==m0||gfxKey!==k||Math.hypot(camera.position.x-x,camera.position.z-z)>3||JSON.stringify(gfxGet(id))!==JSON.stringify(v1))return;
    const a=gfxCostLab(r,v0),b=gfxCostLab(r,v1),L=(gfxCost[id]||[]).filter(e=>!(e[0]===a&&e[1]===b||e[0]===b&&e[1]===a));L.unshift([a,b,+(gpuT.ms-ms0).toFixed(1),+gpuT.ms.toFixed(1)]);gfxCost[id]=L.slice(0,3);
    try{localStorage.setItem('bhd_gfxCost',JSON.stringify(gfxCost))}catch(e){}gfxCostShow(id)},6000)}
function gfxCostShow(id){const row=gfxList.querySelector(`[data-id="${id}"]`),L=gfxCost[id];if(!row)return;let el=row.querySelector('.gcost');
  if(!L||!L.length){if(el)el.remove();return}
  if(!el){el=document.createElement('small');el.className='gcost';el.style.cssText='display:block;margin-top:3px;font-weight:600;opacity:.95';row.querySelector('.gl').appendChild(el)}
  el.textContent='Measured here: '+L.map(e=>`${e[0]} to ${e[1]} ${Math.abs(e[2])<0.15?'made no difference':(e[2]<0?'saved ':'cost ')+Math.abs(e[2]).toFixed(1)+' ms a frame'}`).join(' · ')+` (of the card's ${L[0][3].toFixed(1)} ms)`}
function gfxPut(id,v){{const v0=gfxGet(id);if(typeof setTimeout==='function')gfxCostNote(id,v0,v)}if(id==='dirt'){setDirtLevel(v,true);gfxPanelSync();return}
  if(id==='tuftA'||id==='tuftR'){const t=gfxCur.tuft.slice(),p=GFX[gfxKey].tuft;if(id==='tuftA')t[0]=v;else{t[1]=v;t[2]=Math.round(v*p[2]/p[1])}gfxSet('tuft',t);return}
  gfxSet(id,v)}
const gfxBox=$('#gfxBox'),gfxList=$('#gfxList');
for(const r of GFX_ROWS){
  if(Array.isArray(r)){const h=document.createElement('h2');h.textContent=r[0];gfxList.appendChild(h);continue}
  const row=document.createElement('div');row.className='grow';row.dataset.id=r.id;
  row.innerHTML=`<div class="gl"><b>${r.label}</b><output></output>${r.hint?`<small>${r.hint}</small>`:''}</div>`;
  if(r.opts){const seg=document.createElement('div');seg.className='gseg';
    for(const [v,l] of r.opts){const b=document.createElement('button');b.textContent=l;b.onclick=()=>gfxPut(r.id,v);b.dataset.v=JSON.stringify(v);seg.appendChild(b)}
    row.appendChild(seg)}
  else{const s=document.createElement('input');s.type='range';s.min=r.min;s.max=r.max;s.step=r.step;s.setAttribute('aria-label',r.label);
    s.oninput=()=>{row.querySelector('output').textContent=r.fmt(+s.value)};s.onchange=()=>gfxPut(r.id,+s.value);row.appendChild(s)}
  gfxList.appendChild(row)}
for(const id in gfxCost)gfxCostShow(id);
// the panel shows the settings in effect, marks the ones changed from the preset, and the preset (or Custom)
function gfxPanelSync(){
  document.querySelectorAll('[data-g]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.g===gfxKey&&!Object.keys(gfxOver).length));
  $('#gfxMenuBtn').textContent=`Graphics: ${gfxName()}`;vrGfxSync();
  $('#gfxCustom').hidden=!Object.keys(gfxOver).length;
  for(const r of GFX_ROWS){if(Array.isArray(r))continue;const row=gfxList.querySelector(`[data-id="${r.id}"]`),v=gfxGet(r.id);
    const ti=r.id==='tuftA'?0:r.id==='tuftR'?1:-1,ch=r.id==='dirt'?false:ti>=0?!!gfxOver.tuft&&gfxOver.tuft[ti]!==GFX[gfxKey].tuft[ti]:r.id in gfxOver;row.classList.toggle('changed',ch);
    if(r.opts){let lab='';row.querySelectorAll('button').forEach(b=>{const on=b.dataset.v===JSON.stringify(v);b.setAttribute('aria-pressed',on);if(on)lab=b.textContent});
      row.querySelector('output').textContent=r.id==='aniso'&&v>texAnisoN?`${texAnisoN}x (GPU max)`:''}
    else{const s=row.querySelector('input');if(document.activeElement!==s)s.value=v;row.querySelector('output').textContent=r.fmt(v)}}}
// live numbers while the panel is open, from the frame loop's own counters
let gfxStatT=0;
function gfxStats(){if(gfxBox.hidden)return;const i=renderer.info,t=i.render.triangles,f=$('#fpsVal').textContent;
  $('#gfxStats').innerHTML=`<b>${f}</b> fps · <b>${fmtNum(t)}</b> tris · <b>${i.render.calls}</b> draws · <b>${pr.toFixed(2).replace(/0$/,'')}x</b> res · <b>${i.memory.textures}</b> textures`+
    // (item 257) say so when the game itself has lowered the resolution to hold the frame rate, and by how much
    (gfxCur.auto&&typeof maxPR==='number'&&pr<maxPR-0.01?`<br>Resolution lowered from <b>${maxPR.toFixed(2).replace(/0$/,'')}x</b> to <b>${pr.toFixed(2).replace(/0$/,'')}x</b> to hold the frame rate (${Math.round(100*pr*pr/(maxPR*maxPR))}% of the pixels). It goes back up by itself when there is room.`:'');
  // GPU memory, counted from what the game asked the GPU to hold (core.js); the real figure is a little higher
  const m=gpuMem(),mb=b=>(b/1048576).toFixed(b<10485760?1:0),all=m.textures+m.geometry+m.targets+m.screen;
  $('#gfxMem').innerHTML=`GPU memory about <b>${mb(all)} MB</b>: textures <b>${mb(m.textures)}</b> · geometry <b>${mb(m.geometry)}</b> · screen <b>${mb(m.screen)}</b>`+(m.targets?` · depth buffers <b>${mb(m.targets)}</b>`:'')+` MB`}
function fmtNum(t){return t>=1e6?(t/1e6).toFixed(2)+'M':t>=1e3?Math.round(t/1e3)+'k':String(t)}
// frame rate graph: every frame's time goes in a ring (main.js), and while the panel is open the last 10 s are drawn as
// frames per second over time, with lines at 30 and 60, coloured green, yellow or red like the fps counter
const GFX_FT=new Float32Array(1200);let gfxFTi=0,gfxFTn=0;
function gfxFrame(ms){ltTick(performance.now());GFX_FT[gfxFTi]=ms;gfxFTi=(gfxFTi+1)%GFX_FT.length;if(gfxFTn<GFX_FT.length)gfxFTn++}
const gfxGraph=$('#gfxGraph'),GRAPH_S=10,GRAPH_MAX=120;
function gfxDraw(){const cv=gfxGraph,dpr=devicePixelRatio||1,w=cv.clientWidth,h=cv.clientHeight;if(!w)return;
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
  const g=cv.getContext('2d'),css=getComputedStyle(document.documentElement),col=f=>css.getPropertyValue(f>=50?'--ok':f>=30?'--gas':'--danger').trim();
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  const y=f=>h-Math.min(f,GRAPH_MAX)/GRAPH_MAX*h;
  // newest frame at the right edge, back GRAPH_S seconds
  let t=0,n=0,sum=0;const fps=[];
  for(let k=1;k<=gfxFTn&&t<GRAPH_S*1000;k++){const ms=GFX_FT[(gfxFTi-k+GFX_FT.length)%GFX_FT.length];if(ms<=0)continue;t+=ms;const f=1000/ms;fps.push([t,f]);sum+=ms;n++}
  for(const [ft,f] of fps){const x=w-ft/(GRAPH_S*1000)*w,bw=Math.max(1,w*(1000/f)/(GRAPH_S*1000));g.fillStyle=col(f);g.fillRect(Math.floor(x),y(f),Math.ceil(bw)+1,h-y(f))}
  g.font='600 13px Barlow, sans-serif';g.textBaseline='bottom';
  for(const L of [30,60]){g.strokeStyle='rgba(243,245,239,.55)';g.setLineDash([4,4]);g.lineWidth=1;g.beginPath();g.moveTo(0,y(L)+0.5);g.lineTo(w,y(L)+0.5);g.stroke();
    g.fillStyle='rgba(243,245,239,.8)';g.fillText(String(L),4,y(L)-2)}
  g.setLineDash([]);
  // the summary: average over the window, and the slowest 1% of frames (the stutters you feel)
  const ms=fps.map(p=>1000/p[1]).sort((a,b)=>b-a),low=ms.length?1000/ms[Math.floor(ms.length*0.01)]:0;
  $('#gfxGraphCap').innerHTML=n?`Last ${GRAPH_S} s: <b>${(1000*n/sum).toFixed(0)}</b> fps average · <b>${low.toFixed(0)}</b> fps 1% low · slowest frame <b>${ms[0].toFixed(0)}</b> ms`:''}
function gfxTick(){gfxStats();gfxDraw()}
function showGfx(on){gfxBox.hidden=!on;if(on){gfxPanelSync();gfxTick();clearInterval(gfxStatT);gfxStatT=setInterval(gfxTick,250)}else clearInterval(gfxStatT)}
document.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>setGfx(b.dataset.g,true));
$('#gfxMenuBtn').onclick=()=>{showGfx(true);showMenu(false)};
$('#gfxDone').onclick=()=>showGfx(false);
$('#gfxReset').onclick=()=>setGfx(gfxKey,true);
gfxBox.addEventListener('pointerdown',e=>{if(e.target===gfxBox)showGfx(false)});
// the saved setting (or the device's guess) and any changes made to it
{let k=null;try{k=localStorage.getItem('bhd_gfx');gfxOver=JSON.parse(localStorage.getItem('bhd_gfxc')||'{}')||{}}catch(e){gfxOver={}}
  setGfx(k||gfxGuess(),false)}
// ---------- the Look panel (look-kit.js, the same panel as the owner's other games) ----------
// Each switch shows and flips a row of the Graphics panel above, back to the level's own value where it has one. Motion
// blur is the only new effect, off until asked for: off, a frame is drawn exactly as before.
const LOOK_ROWS={noise:['macro',true],normal:['pbr',true],rough:['wetGround',true],ao:['ao',true],hdri:['skyLight',true],soft:['shSoft',true],planar:['lkRef',true],rays:['shafts',true],clouds:['cloudQ',2],eye:['autoExp',true],grade:['grade',true]};
const LOOK=typeof lookKit==='function'?lookKit(THREE,renderer,{id:'island',materials:false,button:false,key:false,clouds:0,still:9,ao:false,rays:false,eye:false,grade:false,def:{blur:false},k:{blur:.8},sun:()=>sun,
  words:{noise:'Soft light and dark patches, so no field is one flat color',normal:'Bumps on gravel, brick and concrete that catch the light',rough:'Soaked dirt and mud shine, dry ground stays dull',hdri:'Shade and reflections take their color from the sky',soft:'Shadows are sharp at the foot and softer further off',
    planar:'The lake mirrors the shore, the town and the boats',rays:'Sunbeams through the trees when the sun is low',clouds:'Real 3D clouds. Off, painted ones',blur:'The land smears as you drive past. Works on High and Ultra',eye:'The picture brightens in shade, as your eyes would'},
  does:Object.fromEntries(Object.entries(LOOK_ROWS).map(([k,[id,dv]])=>[k,{get:()=>!!gfxGet(id),set:v=>{gfxSet(id,v?GFX[gfxKey][id]||dv:typeof dv==='number'?0:false);gfxPanelSync()}}]))}):null;
function lookRender(){if(LOOK&&LOOK.on.blur&&postOn())LOOK.compose(scene,camera,postRender,()=>postRT.depthTexture);else postRender()}
if(LOOK){const b=document.createElement('button');b.id='lookBtn';b.className='ghost';b.textContent='Look';b.title='What makes the picture, as switches';b.onclick=()=>{showGfx(false);LOOK.show(true)};$('#gfxDone').parentNode.appendChild(b)}
