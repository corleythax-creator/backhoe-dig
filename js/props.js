// Corley's Island: things to place in the map editor (Add tool) or on foot (the block bar's What list): buildings,
// fencing, site gear, lights that glow after dark (street lights, lamp posts, floodlights, spotlights, path lights,
// string lights, lanterns), road and traffic gear, farm and garden things and the yard's play things. They are entries in the
// editor's asset list (scenery.js), {t: kind, x, z, yaw, s: size, c: colour}, saved with the map (bhd_map) like the
// trees, so they sync between devices. Each kind is one low-poly, flat-shaded model drawn as one InstancedMesh, so a
// hundred fence sections cost one draw. They stand on surfAt() ground (blocks count), follow the editor's ground edits
// (edRefresh rebuilds the assets), and the solid ones are turned boxes in SOLIDS (terrain.js) that stop the machines
// and the worker. The front of each is its +z side; Turn spins it about its middle.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
// n: name; w, d: footprint in metres (x across, z front to back) at size 100%; cap: most of that kind; solid: blocks
// machines and the worker (with the solid box's half sizes, if not the footprint); deep: a footing below the ground, so
// it sits on the highest ground under it and a slope never shows a gap; (machines roll over the low ones: their
// solid's lo, the model's height, blkPush); soft: light enough that the bigger machines push through it (blkPush); tint: takes the house colours; cat: its group in the
// editor's Things library (ED_KIND_CATS below); run: laid end to end along a line (the editor's Line); sit: where
// townsfolk sit or stand by it, [x, z, turn from its own, 1 staff or 2 standing] on the model (Harbor Square's people use them: sqSpots)
const PROPS={
  house:{n:'House',cat:1,w:8,d:6.5,cap:40,solid:1,deep:1,tint:1},
  shed:{n:'Shed',cat:1,w:3,d:2.4,cap:60,solid:1,deep:1,tint:1},
  garage:{n:'Garage',cat:1,w:6.6,d:6.6,cap:40,solid:1,deep:1,tint:1},
  fence:{n:'Fence (8 ft)',cat:2,run:1,w:2.44,d:0.15,cap:600,solid:[1.22,0.07],deep:1},
  gate:{n:'Farm gate',cat:2,run:1,w:3.66,d:0.15,cap:120,solid:[1.83,0.07],deep:1},
  light:{n:'Light tower',cat:5,w:1.6,d:2.8,cap:40,solid:1,lamp:['tower',[[-0.55,7.55,-0.27],[-0.18,7.55,-0.27],[0.18,7.55,-0.27],[0.55,7.55,-0.27]]]},
  cone:{n:'Cone',cat:3,w:0.36,d:0.36,cap:400},
  barrel:{n:'Barrel',cat:3,w:0.6,d:0.6,cap:300,solid:[0.3,0.3]},
  pallet:{n:'Pallet',cat:3,w:1.22,d:1.02,cap:300,pad:[0.11,0.61,0.51]},
  potty:{n:'Porta-potty',cat:3,w:1.12,d:1.12,cap:40,solid:1},
  sign:{n:'Sign',cat:3,w:0.9,d:0.12,soft:1,cap:200,solid:[0.08,0.08]},
  bench:{n:'Bench',cat:4,w:1.8,d:0.6,cap:120,solid:1,sit:[[-0.45,0,0],[0.45,0,0]]},
  cafe:{n:'Café table',cat:4,w:2.0,d:2.0,cap:80,solid:[0.45,0.45],sit:[0,1,2].map(i=>{const a=i*2.09+0.4,x=Math.cos(a)*0.75,z=Math.sin(a)*0.75;return [x,z,Math.atan2(-x,-z)]})},
  stall:{n:'Market stall',cat:4,w:2.8,d:2.8,cap:40,solid:[1.4,1.3],sit:[[0,-0.3,0,1],[0.5,2.2,Math.PI,2],[-0.6,2.3,Math.PI,2]]},
  picnic:{n:'Picnic table (6 ft)',cat:4,w:1.8,d:1.6,cap:80,solid:1},
  picniclong:{n:'Picnic table (8 ft)',cat:4,w:2.44,d:1.6,cap:80,solid:1},
  dumpster:{n:'Dumpster',cat:3,w:2.0,d:1.8,cap:60,solid:1,deep:1},
  // lights (lamp: its kind in LAMP_K and where its lamps are on the model)
  streetlt:{n:'Street light',cat:5,w:0.6,d:0.6,cap:120,solid:[0.15,0.15],lamp:['street',[[0,7.66,1.76]]]},
  lamp:{n:'Park lamp',cat:5,w:0.5,d:0.5,cap:150,solid:[0.12,0.12],lamp:['post',[[0,4.77,0]]]},
  lamppost:{n:'Lamp post',cat:5,w:0.5,d:0.5,cap:150,solid:[0.12,0.12],lamp:['post',[[0,3.82,0]]]},
  flood:{n:'Floodlight',cat:5,w:0.9,d:0.6,cap:80,solid:[0.12,0.12],lamp:['flood',[[-0.25,4.31,0.2],[0.25,4.31,0.2]]]},
  uplight:{n:'Ground spotlight',cat:5,w:0.3,d:0.3,cap:200,lamp:['up',[[0,0.32,0.06]]]},
  // (its id was 'bollard' at first, the same as Harbor Square's bollard below, which as the later key replaced it)
  pathlight:{n:'Path light',cat:5,w:0.3,d:0.3,cap:300,lamp:['path',[[0,0.8,0]]]},
  stringlts:{n:'String lights (20 ft)',cat:5,run:1,w:6.1,d:0.2,cap:120,lamp:['bulb',null]},
  lantern:{n:'Lantern hook',cat:5,w:0.6,d:0.3,cap:150,lamp:['lantern',[[0.35,1.55,0]]]},
  // road and traffic
  barricade:{n:'Barricade',cat:6,run:1,w:2.4,d:0.5,soft:1,cap:200,solid:[1.2,0.1]},
  jersey:{n:'Jersey barrier (10 ft)',cat:6,run:1,w:3.05,d:0.6,cap:400,solid:[1.52,0.3],deep:1},
  drum:{n:'Traffic drum',cat:6,w:0.75,d:0.75,soft:1,cap:400,solid:[0.3,0.3]},
  arrowbd:{n:'Arrow board',cat:6,w:2.2,d:2.8,cap:30,solid:1,lamp:['arrow',[[-0.75,2.9,-0.43],[-0.45,2.9,-0.43],[-0.15,2.9,-0.43],[0.15,2.9,-0.43],[0.45,2.9,-0.43],[0.75,2.9,-0.43],[0.5,3.12,-0.43],[0.5,2.68,-0.43],[0.27,3.3,-0.43],[0.27,2.5,-0.43]]]},
  stopsign:{n:'Stop sign',cat:6,w:0.8,d:0.1,soft:1,cap:100,solid:[0.05,0.05]},
  speedsign:{n:'Speed limit sign',cat:6,w:0.65,d:0.1,soft:1,cap:100,solid:[0.05,0.05]},
  hydrant:{n:'Fire hydrant',cat:6,w:0.4,d:0.4,cap:80,solid:[0.15,0.15]},
  mailbox:{n:'Mailbox',cat:6,w:0.3,d:0.5,soft:1,cap:80,solid:[0.08,0.08]},
  trashcan:{n:'Trash can',cat:6,w:0.6,d:0.6,soft:1,cap:150,solid:[0.28,0.28]},
  recycle:{n:'Recycling bin',cat:6,w:0.6,d:0.6,soft:1,cap:150,solid:[0.28,0.28]},
  newsbox:{n:'Newspaper boxes',cat:6,w:1.05,d:0.5,cap:60,solid:[0.52,0.24]},
  aframe:{n:'Chalkboard sign',cat:6,w:0.62,d:0.56,soft:1,cap:80,solid:[0.3,0.27]},
  bikerack:{n:'Bike rack with bikes',cat:6,w:2.4,d:1.8,cap:40,solid:[1.2,0.85]},
  utilbox:{n:'Utility box',cat:6,w:0.55,d:0.45,cap:80,solid:[0.27,0.22]},
  windsock:{n:'Windsock',cat:6,w:0.3,d:0.3,soft:1,cap:20,solid:[0.06,0.06]},
  // site gear
  pipes:{n:'Culvert pipes',cat:3,w:1.9,d:2.4,cap:60,solid:1,deep:1},
  lumber:{n:'Lumber stack',cat:3,w:1.25,d:3.6,cap:80,solid:1,deep:1},
  sandbags:{n:'Sandbag wall',cat:3,run:1,w:1.8,d:0.5,cap:300,solid:[0.9,0.22]},
  jobbox:{n:'Job box',cat:3,w:1.25,d:0.7,cap:60,solid:1},
  genset:{n:'Generator',cat:3,w:1.4,d:0.8,cap:40,solid:1},
  container:{n:'Shipping container',cat:3,w:2.44,d:6.06,cap:30,solid:1,deep:1},
  scaffold:{n:'Scaffold tower',cat:3,w:2.1,d:1.5,cap:40,solid:1,deep:1},
  silt:{n:'Silt fence (10 ft)',cat:3,run:1,w:3.05,d:0.1,cap:400},
  tires:{n:'Tire stack',cat:3,w:1.0,d:1.0,cap:100,solid:[0.5,0.5]},
  barrow:{n:'Wheelbarrow',cat:3,w:0.7,d:1.5,cap:60},
  fuelstand:{n:'Fuel tank',cat:3,w:5.9,d:2.7,cap:20,solid:1,deep:1},
  office:{n:'Site office trailer',cat:3,w:12,d:3.4,cap:10,solid:1,deep:1},
  // farm and garden
  haybale:{n:'Round hay bale',cat:7,w:1.55,d:1.87,cap:120,solid:1},
  straw:{n:'Straw bales',cat:7,w:1.1,d:1.06,cap:200,solid:1},
  planter:{n:'Flower planter',cat:7,w:1.2,d:0.45,cap:200,solid:1},
  raisedbed:{n:'Raised garden bed',cat:7,w:2.4,d:1.2,cap:80,pad:[0.3,1.2,0.6]},
  birdbath:{n:'Bird bath',cat:7,w:0.65,d:0.65,soft:1,cap:60,solid:[0.2,0.2]},
  birdhouse:{n:'Birdhouse',cat:7,w:0.3,d:0.3,soft:1,cap:60,solid:[0.05,0.05]},
  arbor:{n:'Garden arbor',cat:7,w:1.5,d:0.7,cap:40},
  shrub:{n:'Shrub',cat:7,w:1.2,d:1.2,cap:400},
  hedge:{n:'Hedge (8 ft)',cat:7,run:1,w:2.44,d:0.8,cap:400,solid:[1.22,0.4]},
  flowers:{n:'Flower bed',cat:7,w:1.9,d:1.9,cap:200,pad:[0.06,0.67,0.67]},
  pumpkins:{n:'Jack-o\'-lanterns',cat:7,w:1.0,d:0.8,cap:200,lamp:['jack',[[0,0.24,0.18]]]},
  scarecrow:{n:'Scarecrow',cat:7,w:1.4,d:0.3,soft:1,cap:40,solid:[0.06,0.06]},
  gnome:{n:'Garden gnome',cat:7,w:0.25,d:0.25,cap:200},
  beehive:{n:'Beehives',cat:7,w:1.4,d:0.6,cap:40,solid:1},
  well:{n:'Wishing well',cat:7,w:1.6,d:1.6,cap:20,solid:[0.75,0.75],deep:1},
  bookbox:{n:'Little free library',cat:7,w:0.65,d:0.45,soft:1,cap:40,solid:[0.06,0.06]},
  // set out on the sidewalk in front of the shops while they are open (shopfront.js, item 117); the editor can place them too
  produce:{n:'Produce stand',cat:6,w:1.5,d:0.7,cap:40,solid:[0.75,0.35]},
  flowerbkt:{n:'Flower buckets',cat:7,w:1.1,d:0.5,cap:40,solid:[0.55,0.25]},
  bookcart:{n:'Book cart',cat:6,w:1.0,d:0.5,cap:40,solid:[0.5,0.25]},
  coop:{n:'Chicken coop',cat:7,w:1.4,d:2.2,cap:10,solid:[0.7,0.5],deep:1},
  // the yard and play
  firepit:{n:'Fire pit',cat:4,w:1.3,d:1.3,cap:40,lamp:['fire',[[0,0.45,0]]]},
  grill:{n:'Grill',cat:4,w:1.3,d:0.55,cap:40,solid:1},
  adirondack:{n:'Adirondack chair',cat:4,w:0.8,d:0.9,cap:80,tint:1},
  hammock:{n:'Hammock',cat:4,w:3.6,d:1.0,cap:30},
  umbrella:{n:'Patio table',cat:4,w:2.6,d:2.6,cap:40,solid:[0.5,0.5]},
  gazebo:{n:'Gazebo',cat:4,w:3.6,d:3.6,cap:10,tint:1,deep:1,pad:[0.2,1.7,1.7]},
  woodpile:{n:'Firewood stack',cat:4,w:1.6,d:0.5,cap:40,solid:1},
  // what a storm leaves down (isle.js): a broken-off limb with its leaves, and roofing and boards blown about
  limb:{n:'Fallen limb',cat:7,w:3.4,d:1.6,cap:60},
  debris:{n:'Storm debris',cat:3,w:2.2,d:1.6,cap:60},
  bollard:{n:'Bollard',cat:6,w:0.26,d:0.26,cap:300,solid:[0.12,0.12]},
  flagpole:{n:'Flag pole',cat:4,w:0.3,d:0.3,cap:40,solid:[0.06,0.06]},
  doghouse:{n:'Dog house',cat:4,w:1.0,d:1.2,cap:20,solid:1,tint:1},
  tent:{n:'Camping tent',cat:8,w:1.8,d:2.2,cap:20,solid:1},
  swing:{n:'Swing set',cat:8,w:3.2,d:1.6,cap:20},
  trampoline:{n:'Trampoline',cat:8,w:3.7,d:3.7,cap:10,pad:[0.9,1.17,1.17]},
  sandbox:{n:'Sandbox',cat:8,w:2.4,d:2.4,cap:20,pad:[0.18,1.15,1.15]},
  hoop:{n:'Basketball hoop',cat:8,w:1.8,d:1.4,cap:20,solid:[0.5,0.3]},
  goal:{n:'Soccer goal',cat:8,w:3.8,d:1.3,cap:10},
  cornhole:{n:'Cornhole board',cat:8,w:0.61,d:1.22,cap:40},
  // the holidays' (holiday.js puts them up round town on the real dates; the editor can place them any time; noEd: ones
  // that only make sense hung on something, which holiday.js does)
  xmastree:{n:'Christmas tree (30 ft)',cat:7,w:5.2,d:5.2,cap:12,solid:[0.7,0.7],lamp:['star',[[0,9.42,0]]]},
  xmaslts:{n:'Lights for the 30 ft tree',cat:5,w:5.2,d:5.2,cap:48,lamp:['bulb',null]},
  treelts:{n:'Lights round a tree trunk',cat:5,w:0.7,d:0.7,cap:160,lamp:['bulb',null]},
  cornshock:{n:'Corn shock',cat:7,w:0.9,d:0.9,cap:120},
  bunting:{n:'Bunting (20 ft)',cat:4,w:6.1,d:0.1,cap:120},
  wreath:{n:'Wreath',cat:7,w:0.75,d:0.2,cap:320,noEd:1,pk:45},
  flagfan:{n:'Flag fan bunting',cat:4,w:1.3,d:0.1,cap:240,noEd:1},
  postflag:{n:'Flag on a bracket',cat:4,w:0.3,d:1.2,cap:240,noEd:1},
  // the town's own dressing (shopfront.js: town detail items 115, 120, 122): hung on Main Street's lamps and set by doors
  hbasket:{n:'Hanging flower basket',cat:7,w:0.5,d:0.9,cap:60,noEd:1},
  lbanner:{n:'Lamp post banner',cat:4,w:0.1,d:0.7,cap:60,noEd:1},
  doormat:{n:'Door mat',cat:7,w:0.9,d:0.6,cap:120},
  notice:{n:'Community notice board',cat:6,w:1.3,d:0.3,cap:20,solid:[0.65,0.12]},
  // (159) a flag pole on a wall bracket, its cloth drawn by shopfront.js with the square flag's moving cloth
  fbracket:{n:'Flag bracket and pole',cat:4,w:0.3,d:1.2,cap:40,noEd:1},
  reeds:{n:'Reeds and cattails',cat:7,w:1.2,d:1.2,cap:320,noEd:1},
  lily:{n:'Lily pads',cat:7,w:1.6,d:1.6,cap:220,noEd:1},
  refpost:{n:'Reflector post',cat:6,w:0.1,d:0.1,cap:160,noEd:1},
  milepost:{n:'Mile marker',cat:6,w:0.2,d:0.1,cap:8,noEd:1},
  coil:{n:'Coil of line',cat:9,w:0.5,d:0.5,cap:40,noEd:1},
  dockcart:{n:'Dock cart',cat:9,w:0.8,d:1.3,cap:4,noEd:1,solid:[0.4,0.6]},
  tacklebox:{n:'Bucket and tackle box',cat:9,w:0.8,d:0.4,cap:6,noEd:1},
  snowman:{n:'Snowman',cat:7,w:0.8,d:0.8,cap:120,noEd:1,solid:[0.3,0.3]},
  bistro:{n:'Café table and two chairs',cat:4,w:0.6,d:1.5,cap:40,noEd:1,solid:[0.32,0.7]},
  // (141) a bike on its kickstand (along z), left by a lamp post, the café or the marina; noEd: shopfront.js sets them
  bike:{n:'Bike',cat:6,w:0.6,d:1.75,cap:40,noEd:1},
  // (139) December: an evergreen garland with lights strung across Main Street between a pair of lamp posts (its middle at the origin)
  xgarland:{n:'Garland across the street',cat:5,w:8.8,d:0.4,cap:24,noEd:1,lamp:['bulb',null]}};
// the Things library's groups (the editor's drawer and the block bar's What list)
const ED_KIND_CATS=['Trees and rocks','Buildings','Fencing','Site gear','Yard','Lights','Road and traffic','Farm and garden','Play','Dock and water'];
// the string lights' bulbs, hung on a sagging wire between the two poles
const STR_PTS=[...Array(11)].map((_,k)=>{const x=-2.7+k*0.54;return [x,2.82-0.55*(1-(x/2.95)**2),0]});
PROPS.stringlts.lamp[1]=STR_PTS;
// the 30 ft tree's garland: a spiral of bulbs from its foot to its top, laid four times round (one colour each, holiday.js)
const XMAS_R=y=>0.12+2.45*Math.max(0,1-(y-0.8)/8.4);
const XMAS_PTS=[...Array(54)].map((_,k)=>{const t=(k+0.5)/54,y=1.05+7.5*t,a=t*Math.PI*2*7;return [Math.cos(a)*(XMAS_R(y)+0.08),y,Math.sin(a)*(XMAS_R(y)+0.08)]});
PROPS.xmaslts.lamp[1]=XMAS_PTS;
// lights wound round a town tree's trunk from knee height to where it branches
const TREELT_PTS=[...Array(30)].map((_,k)=>{const t=k/29,a=t*Math.PI*2*6.5;return [Math.cos(a)*0.26,0.45+2.4*t,Math.sin(a)*0.26]});
PROPS.treelts.lamp[1]=TREELT_PTS;
// the street garland's curve: 8.8 m between the posts, sagging 0.75 m, and its bulbs along it
const GAR_Y=x=>-0.75*(1-(x/4.4)**2),GAR_PTS=[...Array(19)].map((_,k)=>{const x=-4.05+k*0.45;return [x,GAR_Y(x)-0.09,0.06*(k%2?1:-1)]});
PROPS.xgarland.lamp[1]=GAR_PTS;
// house colours (the walls take them; everything else on the model is tinted slightly with them)
const PROP_TINT=[[1,1,1],[1,0.93,0.8],[0.82,0.9,1],[0.86,0.96,0.82],[1,0.84,0.78],[0.9,0.88,0.86]];
const propIMs={};
// ---------- the models ----------
// a model from parts: boxes, cylinders and gable roofs, each one colour, merged into one geometry with vertex colours
function propModel(fn){const parts=[],c3=h=>new THREE.Color(h);
  const put=(g,col,x,y,z,rx,ry,rz)=>{g=g.index?g.toNonIndexed():g;g.rotateX(rx||0);g.rotateZ(rz||0);g.rotateY(ry||0);g.translate(x,y,z);
    const c=c3(col),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}
    g.setAttribute('color',new THREE.BufferAttribute(a,3));parts.push(g)};
  const B={geo:(g,col,x,y,z,rx,ry,rz)=>put(g,col,x,y,z,rx,ry,rz),
    box:(w,h,d,col,x,y,z,rx,ry,rz)=>put(new THREE.BoxGeometry(w,h,d),col,x,y,z,rx,ry,rz),
    cyl:(rt,rb,h,seg,col,x,y,z,rx,ry,rz)=>put(new THREE.CylinderGeometry(rt,rb,h,seg),col,x,y,z,rx,ry,rz),
    // a ball r across, stretched by sx, sy, sz; a ring of radius r and tube t, lying flat unless turned
    ball:(r,col,x,y,z,sx,sy,sz)=>put(new THREE.SphereGeometry(r,10,7).scale(sx||1,sy||1,sz||1),col,x,y,z),
    tor:(r,t,col,x,y,z,rx,ry,rz)=>put(new THREE.TorusGeometry(r,t,6,18),col,x,y,z,rx==null?Math.PI/2:rx,ry,rz),
    // a gable roof along x: len long, w across, h from eaves to ridge, its eaves at y
    gable:(len,w,h,col,x,y,z,ry)=>{const L=len/2,W=w/2,v=[[-L,0,-W],[L,0,-W],[L,h,0],[-L,0,-W],[L,h,0],[-L,h,0],[-L,0,W],[-L,h,0],[L,h,0],[-L,0,W],[L,h,0],[L,0,W],
        [-L,0,-W],[-L,h,0],[-L,0,W],[L,0,-W],[L,0,W],[L,h,0],[-L,0,-W],[-L,0,W],[L,0,W],[-L,0,-W],[L,0,W],[L,0,-W]],g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(v.map((q,i)=>v[i-i%3+[0,2,1][i%3]]).flat()),3));g.computeVertexNormals();put(g,col,x,y,z,0,ry||0,0)}};
  fn(B);let n=0;for(const g of parts)n+=g.attributes.position.count;
  const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3);let o=0;
  for(const g of parts){P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);C.set(g.attributes.color.array,o*3);o+=g.attributes.position.count}
  const m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.BufferAttribute(P,3));m.setAttribute('normal',new THREE.BufferAttribute(N,3));m.setAttribute('color',new THREE.BufferAttribute(C,3));
  return m}
// flower colours for the garden things
const FLW=[0xd8344a,0xf2c12e,0x8a4fc8,0xf28ab8,0xf4f4f4,0xf07a2a];
const PROP_MODELS={
  house:B=>{B.box(8.2,0.9,6.7,0x8d8a84,0,-0.15,0);B.box(8,2.8,6.5,0xece6da,0,1.7,0);B.gable(8.8,7.4,2.1,0x5a4a44,0,3.1,0);
    B.box(0.6,1.6,0.6,0x9a5a44,2.4,4.1,-1.2);B.box(1,2.1,0.08,0x7a4a2c,-1.2,1.35,3.26);B.box(1.5,0.12,1.2,0x8d8a84,-1.2,0.32,3.8);
    for(const x of [1,2.8])B.box(1.2,1.1,0.08,0x9ec4d8,x,1.95,3.26);for(const x of [-2.6,0,2.6])B.box(1.2,1.1,0.08,0x9ec4d8,x,1.95,-3.26);
    for(const z of [-1.5,1.5]){B.box(0.08,1.1,1.2,0x9ec4d8,4.01,1.95,z);B.box(0.08,1.1,1.2,0x9ec4d8,-4.01,1.95,z)}},
  shed:B=>{B.box(3.1,0.6,2.5,0x8d8a84,0,-0.2,0);B.box(3,2.1,2.4,0xc9a27a,0,1.15,0);B.gable(3.4,2.9,0.9,0x6a3a2c,0,2.2,0);
    B.box(1.4,1.8,0.06,0x8a6a4a,0,1.0,1.22);B.box(0.05,1.8,0.08,0x5a4030,0,1.0,1.26);B.box(0.6,0.5,0.06,0x9ec4d8,0,1.7,-1.22)},
  garage:B=>{B.box(6.8,0.8,6.8,0x8d8a84,0,-0.2,0);B.box(6.6,2.7,6.6,0xe4ddd0,0,1.55,0);B.gable(7.2,7.2,1.6,0x4a4a4e,0,2.9,0,Math.PI/2);
    B.box(4.8,2.2,0.08,0xf4f4f0,0,1.3,3.31);for(let k=1;k<4;k++)B.box(4.8,0.04,0.1,0xc8c8c4,0,0.2+k*0.55,3.33);B.box(0.9,2.0,0.08,0x7a4a2c,-3.31,1.2,1.6,0,Math.PI/2,0)},
  fence:B=>{for(const x of [-1.17,1.17])B.box(0.1,1.6,0.1,0xf2efe8,x,0.5,0);for(const y of [0.35,0.85])B.box(2.44,0.08,0.05,0xf2efe8,0,y,-0.03);
    for(let k=0;k<10;k++)B.box(0.09,1.0-0.02*(k%2),0.025,0xf6f3ec,-1.02+k*0.227,0.55,0.02)},
  gate:B=>{for(const x of [-1.86,1.86])B.box(0.14,1.9,0.14,0x6a5a4a,x,0.55,0);for(let k=0;k<5;k++)B.box(3.5,0.05,0.05,0xa8b0b4,0,0.2+k*0.24,0);
    for(const x of [-1.75,1.75])B.box(0.05,1.05,0.05,0xa8b0b4,x,0.66,0);B.box(3.65,0.05,0.05,0xa8b0b4,0,0.66,0,0,0,0.29)},
  light:B=>{B.box(1.0,0.5,2.2,0xe8b51a,0,0.75,0);B.box(0.7,0.08,0.7,0x3a3a3a,0,0.5,-1.5);for(const x of [-0.62,0.62])B.cyl(0.3,0.3,0.2,10,0x222222,x,0.3,0.2,0,0,Math.PI/2);
    B.box(0.1,0.1,1.2,0x5a5a5a,0,0.55,1.5);for(const x of [-0.75,0.75])for(const z of [-0.9,0.9]){B.box(0.7,0.08,0.08,0xe8b51a,x*0.6,0.6,z);B.box(0.12,0.62,0.12,0x5a5a5a,x,0.31,z)}
    B.cyl(0.07,0.1,6.4,6,0xc8c8c8,0,4.2,-0.4);B.box(1.5,0.12,0.12,0xc8c8c8,0,7.3,-0.4);
    for(const x of [-0.55,-0.18,0.18,0.55]){B.box(0.32,0.32,0.18,0x3a3a3a,x,7.55,-0.38);B.box(0.26,0.26,0.03,0xfff6c8,x,7.55,-0.28)}},
  cone:B=>{B.box(0.36,0.04,0.36,0x222222,0,0.02,0);B.cyl(0.035,0.16,0.66,8,0xf26a1b,0,0.37,0);B.cyl(0.085,0.11,0.1,8,0xf4f4f4,0,0.42,0)},
  barrel:B=>{B.cyl(0.29,0.29,0.88,10,0x2d5aa0,0,0.44,0);for(const y of [0.3,0.6])B.cyl(0.3,0.3,0.03,10,0x23477e,0,y,0);B.cyl(0.27,0.27,0.02,10,0x3a6ab0,0,0.885,0)},
  pallet:B=>{for(const x of [-0.56,0,0.56])B.box(0.1,0.09,1.02,0xa98a5e,x,0.045,0);for(let k=0;k<7;k++)B.box(1.22,0.02,0.1,0xc4a272,0,0.1,-0.46+k*0.153)},
  potty:B=>{B.box(1.1,2.1,1.1,0x2f6fb8,0,1.05,0);B.box(1.16,0.12,1.16,0xf0f0f0,0,2.16,0);B.box(0.9,0.14,0.9,0xf0f0f0,0,2.28,0);B.box(0.8,1.85,0.04,0x285f9e,0,1.0,0.56);
    B.box(0.06,0.25,0.05,0xdddddd,0.3,1.0,0.59);B.box(1.12,0.08,1.12,0x2a2a2a,0,0.04,0)},
  sign:B=>{B.box(0.08,2.1,0.08,0x9a9a9a,0,1.05,0);B.box(0.82,0.82,0.04,0xf26a1b,0,1.75,0.06,0,0,Math.PI/4);B.box(0.55,0.08,0.042,0x1a1a1a,0,1.78,0.07);B.box(0.4,0.08,0.042,0x1a1a1a,0,1.63,0.07)},
  bench:B=>{for(const z of [-0.12,0,0.12])B.box(1.8,0.04,0.1,0x9a6a3c,0,0.45,z+0.05);for(const y of [0.65,0.8])B.box(1.8,0.1,0.03,0x9a6a3c,0,y,-0.15);
    for(const x of [-0.75,0.75]){B.box(0.06,0.45,0.4,0x3a3a3a,x,0.22,0.05);B.box(0.06,0.5,0.05,0x3a3a3a,x,0.65,-0.17)}},
  picnic:B=>{B.box(1.8,0.05,0.75,0xa6743e,0,0.76,0);for(const z of [-0.6,0.6])B.box(1.8,0.05,0.28,0xa6743e,0,0.45,z);
    for(const x of [-0.7,0.7]){for(const s of [-1,1])B.box(0.07,0.95,0.09,0x8a5e30,x,0.38,s*0.28,s*0.62,0,0);B.box(0.07,0.07,1.5,0x8a5e30,x,0.42,0)}},
  picniclong:B=>{B.box(2.44,0.05,0.75,0xa6743e,0,0.76,0);for(const z of [-0.6,0.6])B.box(2.44,0.05,0.28,0xa6743e,0,0.45,z);
    for(const x of [-1.0,1.0]){for(const s of [-1,1])B.box(0.07,0.95,0.09,0x8a5e30,x,0.38,s*0.28,s*0.62,0,0);B.box(0.07,0.07,1.5,0x8a5e30,x,0.42,0)}},
  dumpster:B=>{B.box(2.0,1.25,1.6,0x2f6a3a,0,0.78,0);B.box(2.06,0.1,1.66,0x285a32,0,1.4,0);B.box(2.0,0.06,0.9,0x1e1e1e,0,1.5,-0.38,-0.12,0,0);B.box(2.0,0.06,0.9,0x1e1e1e,0,1.47,0.42,0.12,0,0);
    for(const x of [-0.7,0.7])B.box(0.3,0.18,1.7,0x285a32,x,0.5,0);for(const x of [-0.85,0.85])for(const z of [-0.65,0.65])B.cyl(0.06,0.06,0.15,6,0x222222,x,0.08,z)},
  // ---------- lights ----------
  streetlt:B=>{B.cyl(0.22,0.26,0.5,10,0x9a978f,0,0.25,0);B.cyl(0.07,0.11,7.3,10,0x8c9094,0,4.1,0);B.box(0.08,0.08,1.6,0x8c9094,0,7.82,0.75,-0.06,0,0);
    B.box(0.38,0.16,0.75,0x7d8186,0,7.78,1.76);B.box(0.3,0.03,0.56,0xfff4d8,0,7.68,1.76)},
  // Harbor Square's: the park lamp, the café table under its umbrella, the market stall (its counter at the front), the bollard
  lamp:B=>{B.cyl(0.07,0.1,4.85,8,0x2f3236,0,2.42,0);B.box(0.45,0.18,0.45,0x2f3236,0,4.9,0);B.box(0.36,0.05,0.36,0xfff1c8,0,4.77,0)},
  cafe:B=>{const D=0x2b2d2f;B.cyl(0.4,0.4,0.04,16,D,0,0.74,0);B.cyl(0.04,0.04,0.74,8,D,0,0.37,0);B.cyl(0.03,0.03,2.4,6,0xe9e4d6,0,1.2,0);B.cyl(0.04,1.35,0.45,12,0x2f6b4f,0,2.3,0);
    for(const [x,z,yl] of PROPS.cafe.sit){B.box(0.42,0.05,0.42,D,x,0.45,z,0,yl,0);B.box(0.42,0.45,0.04,D,x-Math.sin(yl)*0.2,0.68,z-Math.cos(yl)*0.2,0,yl,0);B.cyl(0.02,0.02,0.45,6,D,x,0.22,z)}},
  stall:B=>{for(const x of [-1.3,1.3])for(const z of [-1.3,1.3])B.box(0.07,2.4,0.07,0xe9e4d6,x,1.2,z);B.cyl(0,2.05,0.8,4,0xf2efe6,0,2.8,0,0,Math.PI/4,0);
    B.box(2.6,0.78,0.8,0xa6743e,0,0.39,0.9);[0xc0392b,0xe6a23c,0x6a8f3a,0x8e5a9b,0xd9c27a].forEach((c,i)=>B.box(0.4,0.2,0.36,c,-1.05+i*0.52,0.88,0.95))},
  bollard:B=>{B.cyl(0.11,0.12,0.9,10,0x1f2a24,0,0.45,0);B.cyl(0.13,0.13,0.06,10,0xb08d3a,0,0.93,0)},
  lamppost:B=>{B.cyl(0.18,0.22,0.35,10,0x1f2326,0,0.18,0);B.cyl(0.05,0.07,3.2,8,0x1f2326,0,1.95,0);B.cyl(0.09,0.09,0.08,8,0x1f2326,0,3.58,0);
    B.cyl(0.16,0.11,0.42,8,0xfff0c8,0,3.83,0);B.cyl(0.02,0.25,0.2,8,0x1f2326,0,4.13,0);B.cyl(0.02,0.03,0.18,6,0x1f2326,0,4.3,0)},
  flood:B=>{B.box(0.5,0.1,0.5,0x8d8a84,0,0.05,0);B.cyl(0.06,0.08,4.2,8,0x9a9ea2,0,2.2,0);B.box(0.72,0.06,0.06,0x5a5a5a,0,4.25,0);
    for(const x of [-0.25,0.25]){B.box(0.42,0.32,0.16,0x2b2d30,x,4.35,0.1,0.45,0,0);B.box(0.36,0.26,0.02,0xfffbe8,x,4.31,0.18,0.45,0,0)}},
  uplight:B=>{B.box(0.04,0.2,0.04,0x2d3a2a,0,0.1,0);B.cyl(0.07,0.07,0.16,10,0x2d3a2a,0,0.24,0,0.35,0,0);B.cyl(0.06,0.06,0.01,10,0xfff6dc,0,0.32,0.03,0.35,0,0)},
  pathlight:B=>{B.cyl(0.09,0.1,0.75,10,0x2a2c2e,0,0.375,0);B.cyl(0.085,0.085,0.1,10,0xfff2cc,0,0.8,0);B.cyl(0.13,0.13,0.04,10,0x2a2c2e,0,0.87,0)},
  stringlts:B=>{for(const x of [-2.95,2.95])B.cyl(0.05,0.06,3.0,6,0x7a5a3a,x,1.5,0);
    const P=[[-2.95,2.95],...STR_PTS.map(p=>[p[0],p[1]+0.07]),[2.95,2.95]];
    for(let k=1;k<P.length;k++){const [x0,y0]=P[k-1],[x1,y1]=P[k];B.box(Math.hypot(x1-x0,y1-y0),0.012,0.012,0x222222,(x0+x1)/2,(y0+y1)/2,0,0,0,Math.atan2(y1-y0,x1-x0))}
    for(const p of STR_PTS){B.ball(0.045,0xfff0c0,p[0],p[1],0,1,1.3,1);B.box(0.025,0.05,0.025,0x222222,p[0],p[1]+0.06,0)}},
  lantern:B=>{B.cyl(0.015,0.015,1.8,6,0x1f2326,0,0.9,0);B.box(0.4,0.025,0.025,0x1f2326,0.18,1.8,0);B.box(0.012,0.12,0.012,0x1f2326,0.35,1.74,0);
    B.box(0.16,0.22,0.16,0xffe2a0,0.35,1.55,0);for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]])B.box(0.02,0.22,0.02,0x1f2326,0.35+x*0.08,1.55,z*0.08);
    B.cyl(0.01,0.13,0.1,4,0x1f2326,0.35,1.71,0,0,Math.PI/4,0);B.box(0.18,0.03,0.18,0x1f2326,0.35,1.43,0)},
  // ---------- road and traffic ----------
  barricade:B=>{for(const x of [-1.0,1.0])for(const s of [-1,1])B.box(0.08,1.5,0.08,0xd8d8d8,x,0.72,s*0.14,s*0.2,0,0);
    for(const y of [0.6,0.95,1.3])for(let k=0;k<6;k++)B.box(0.4,0.2,0.03,k%2?0xf4f4f4:0xf26a1b,-1.0+k*0.4,y,0.05)},
  jersey:B=>{B.box(3.0,0.08,0.6,0xb8b4ab,0,0.04,0);B.box(3.0,0.26,0.44,0xb8b4ab,0,0.21,0);B.box(3.0,0.5,0.2,0xbcb8af,0,0.58,0);B.box(2.9,0.04,0.21,0xa8a49b,0,0.4,0)},
  drum:B=>{B.box(0.75,0.08,0.75,0x1a1a1a,0,0.04,0);B.cyl(0.25,0.3,1.0,12,0xf26a1b,0,0.55,0);for(const y of [0.45,0.75])B.cyl(0.29,0.29,0.1,12,0xf4f4f4,0,y,0);B.cyl(0.08,0.12,0.06,10,0xf26a1b,0,1.08,0)},
  arrowbd:B=>{B.box(1.3,0.25,1.7,0xf2a900,0,0.55,0);for(const x of [-0.72,0.72])B.cyl(0.28,0.28,0.18,12,0x1c1c1c,x,0.28,0,0,0,Math.PI/2);
    B.box(0.08,0.08,1.0,0x5a5a5a,0,0.5,1.3);B.box(0.12,2.2,0.12,0xf2a900,0,1.7,-0.5);B.box(2.2,1.1,0.1,0x111111,0,2.9,-0.5);
    for(const p of PROPS.arrowbd.lamp[1])B.box(0.1,0.1,0.03,0x8a6a20,p[0],p[1],p[2]-0.02)},
  stopsign:B=>{B.box(0.06,2.2,0.06,0x9a9a9a,0,1.1,0);B.cyl(0.4,0.4,0.02,8,0xf4f4f4,0,2.05,0.04,Math.PI/2,0,Math.PI/8);B.cyl(0.37,0.37,0.03,8,0xc8102e,0,2.05,0.05,Math.PI/2,0,Math.PI/8);
    B.box(0.42,0.11,0.035,0xf4f4f4,0,2.05,0.06)},
  speedsign:B=>{B.box(0.06,2.3,0.06,0x9a9a9a,0,1.15,0);B.box(0.6,0.76,0.03,0x1a1a1a,0,1.95,0.04);B.box(0.56,0.72,0.035,0xf4f4f4,0,1.95,0.045);
    for(const y of [2.18,2.07])B.box(0.38,0.05,0.04,0x1a1a1a,0,y,0.05);for(const x of [-0.1,0.1])B.box(0.13,0.24,0.04,0x1a1a1a,x,1.8,0.05)},
  hydrant:B=>{B.cyl(0.18,0.18,0.06,10,0xb81c1c,0,0.03,0);B.cyl(0.12,0.13,0.55,10,0xc81e1e,0,0.33,0);B.cyl(0.06,0.13,0.13,10,0xc81e1e,0,0.66,0);
    B.cyl(0.05,0.05,0.34,8,0xc81e1e,0,0.44,0,0,0,Math.PI/2);B.cyl(0.065,0.065,0.12,8,0xc81e1e,0,0.42,0.12,Math.PI/2,0,0);B.cyl(0.02,0.02,0.05,6,0xd4af37,0,0.75,0)},
  trashcan:B=>{B.cyl(0.26,0.24,0.86,14,0x8e9296,0,0.43,0);for(const y of [0.2,0.5,0.8])B.cyl(0.265,0.265,0.025,14,0x7a7e82,0,y,0);B.cyl(0.24,0.24,0.01,14,0x1e1f20,0,0.86,0)},
  recycle:B=>{B.cyl(0.26,0.24,0.86,14,0x1f5aa8,0,0.43,0);for(const y of [0.2,0.5])B.cyl(0.265,0.265,0.025,14,0x1a4c8e,0,y,0);B.cyl(0.27,0.27,0.05,14,0x1a4c8e,0,0.87,0);
    B.box(0.2,0.02,0.06,0x0d0d0d,0,0.9,0);B.box(0.2,0.2,0.01,0xf2f2f2,0,0.62,0.255)},
  // two coin-op newspaper boxes on a shared foot: red and blue, a window over the paper, the coin slot
  newsbox:B=>{B.box(1.04,0.06,0.46,0x3a3c3e,0,0.03,0);for(const [x,c] of [[-0.26,0xb0262a],[0.26,0x1f4f8f]]){B.box(0.46,0.42,0.42,c,x,0.33,0);B.box(0.48,0.5,0.44,c,x,0.8,0);
      B.box(0.36,0.26,0.01,0x9eb8c4,x,0.86,0.225);B.box(0.3,0.16,0.005,0xe8e2d0,x,0.82,0.226);B.box(0.08,0.03,0.02,0xc8c8c8,x+0.12,1.0,0.225);B.box(0.5,0.04,0.46,0x2a2a2a,x,1.07,0)}},
  // a sidewalk chalkboard: two framed boards leaning together, the menu chalked on both faces
  aframe:B=>{for(const s of [-1,1]){B.box(0.6,0.9,0.04,0x6a4a2c,0,0.46,s*0.13,s*-0.27);B.box(0.5,0.72,0.01,0x1c2420,0,0.48,s*(0.152-0.267*0.02),s*-0.27);
      for(let k=0;k<5;k++){const y=0.7-k*0.1;B.box(0.28+((k*37)%3)*0.06,0.025,0.004,k===0?0xf2d27a:0xe8e8e2,0,y,s*(0.164-0.267*(y-0.46)),s*-0.27)}}},
  // a row of three galvanized hoops in the paving with two bikes locked to them, front wheels to the rack
  bikerack:B=>{for(const x of [-0.8,0,0.8]){for(const z of [-0.3,0.3])B.cyl(0.024,0.024,0.8,6,0x9aa0a4,x,0.4,z);B.cyl(0.024,0.024,0.64,6,0x9aa0a4,x,0.8,0,Math.PI/2,0,0)}
    B.box(1.7,0.03,0.08,0x9aa0a4,0,0.015,-0.3);B.box(1.7,0.03,0.08,0x9aa0a4,0,0.015,0.3);
    // (each bike along z beside a hoop: wheels with hubs, the frame's tubes, saddle and bars; s which way it faces)
    for(const [x,s,c] of [[-0.4,1,0x2a5f9a],[0.4,-1,0x8e2a26]]){for(const z of [-0.52,0.52]){B.tor(0.33,0.02,0x161616,x,0.34,z,0,Math.PI/2,0);B.tor(0.04,0.014,0x8a8a8a,x,0.34,z,0,Math.PI/2,0)}
      B.box(0.03,0.03,0.6,c,x,0.66,s*0.03);B.box(0.03,0.03,0.66,c,x,0.5,s*0.1,s*-0.6);B.box(0.03,0.48,0.03,c,x,0.52,s*-0.2,s*0.3);
      B.box(0.03,0.03,0.36,c,x,0.36,s*-0.36);B.box(0.03,0.4,0.03,c,x,0.5,s*0.48,s*-0.3);B.box(0.03,0.36,0.03,c,x,0.5,s*-0.42,s*0.6);
      B.box(0.1,0.04,0.22,0x111111,x,0.8,s*-0.26);B.box(0.46,0.025,0.025,0x222222,x,0.86,s*0.42)}},
  utilbox:B=>{B.box(0.52,1.1,0.42,0x9aa5ad,0,0.56,0);B.box(0.56,0.04,0.46,0x8a949b,0,1.12,0);B.box(0.3,0.16,0.01,0xf2c84b,0,0.85,0.215)},
  mailbox:B=>{B.box(0.1,1.0,0.1,0x7a5a3a,0,0.5,0);B.box(0.16,0.04,0.4,0x7a5a3a,0,0.98,0);B.box(0.24,0.12,0.48,0x2a2a2a,0,1.06,0);
    B.cyl(0.12,0.12,0.48,12,0x2a2a2a,0,1.12,0,Math.PI/2,0,0);B.box(0.02,0.2,0.05,0xc8202a,0.14,1.18,-0.1)},
  windsock:B=>{B.cyl(0.03,0.04,4.5,6,0xd8d8d8,0,2.25,0);B.tor(0.2,0.012,0x888888,0.08,4.35,0,0,0,Math.PI/2);
    for(let k=0;k<5;k++){const r0=0.2-k*0.025,r1=r0-0.025;B.cyl(r1,r0,0.3,10,k%2?0xf4f4f4:0xf26a1b,0.24+k*0.3,4.3-k*0.02,0,0,0,Math.PI/2)}},
  // ---------- site gear ----------
  pipes:B=>{for(const [x,y] of [[-0.46,0.45],[0.46,0.45],[0,1.24]]){B.cyl(0.45,0.45,2.4,14,0xa9a59c,x,y,0,Math.PI/2,0,0);B.cyl(0.36,0.36,2.42,14,0x3a3835,x,y,0,Math.PI/2,0,0)}
    for(const z of [-0.9,0.9])B.box(1.6,0.1,0.15,0x8a6a48,0,0.05,z)},
  lumber:B=>{for(const z of [-1.2,0,1.2])B.box(1.3,0.1,0.1,0x7a5a3a,0,0.05,z);B.box(1.2,0.32,3.6,0xd2b07a,0,0.26,0);B.box(1.24,0.04,3.62,0xb89a66,0,0.44,0);
    B.box(1.2,0.32,3.6,0xd8b884,0,0.62,0);for(const z of [-1.0,1.0])B.box(1.23,0.7,0.03,0x2f60a8,0,0.45,z)},
  sandbags:B=>{for(let r=0;r<3;r++)for(let k=0;k<3;k++){const x=-0.6+k*0.6+(r%2?0.3:0);if(x>0.85)continue;B.box(0.56,0.15,0.36,r%2?0xb8a476:0xc2ae80,x,0.08+r*0.15,0)}},
  jobbox:B=>{B.box(1.2,0.66,0.65,0x1d4f91,0,0.38,0);B.box(1.24,0.08,0.69,0x1a4580,0,0.74,0);for(const x of [-0.5,0.5])B.box(0.08,0.06,0.7,0x222222,x,0.03,0);
    for(const x of [-0.63,0.63])B.box(0.03,0.04,0.25,0x888888,x,0.5,0);B.box(0.14,0.1,0.03,0xb0b0b0,0,0.62,0.34)},
  genset:B=>{B.box(1.4,0.1,0.8,0x1a1a1a,0,0.12,0);B.box(1.3,0.85,0.75,0xe8b51a,0,0.6,0);B.box(0.6,0.4,0.02,0x2a2a2a,0.2,0.6,0.38);
    B.box(0.3,0.3,0.02,0x8a8a8a,-0.4,0.65,0.38);B.cyl(0.04,0.04,0.25,6,0x3a3a3a,0.45,1.15,-0.15);for(const x of [-0.55,0.55])B.cyl(0.11,0.11,0.08,10,0x1c1c1c,x,0.11,0.42,Math.PI/2,0,0)},
  container:B=>{B.box(2.44,2.59,6.06,0xa8432a,0,1.295,0);for(let k=0;k<14;k++)for(const x of [-1.23,1.23])B.box(0.03,2.4,0.14,0x963a24,x,1.3,-2.6+k*0.4);
    B.box(2.3,2.4,0.03,0x9a3b25,0,1.3,-3.04);for(const x of [-0.9,-0.3,0.3,0.9])B.box(0.04,2.35,0.05,0x7a7a7a,x,1.3,-3.07);B.box(2.44,0.12,6.06,0x6a2a1c,0,0.06,0)},
  scaffold:B=>{for(const x of [-1.0,1.0])for(const z of [-0.7,0.7]){B.box(0.05,3.7,0.05,0x9aa0a6,x,1.85,z);B.box(0.16,0.02,0.16,0x6a6a6a,x,0.01,z)}
    for(const y of [0.9,1.8,2.7,3.6])for(const z of [-0.7,0.7])B.box(2.0,0.04,0.04,0x9aa0a6,0,y,z);
    for(const z of [-0.7,0.7])B.box(0.04,2.3,0.04,0xb4b8bc,0,1.35,z,0,0,1.0);for(const y of [1.8,3.6])for(const z of [-0.35,0.35])B.box(2.05,0.05,0.6,0xc49a5a,0,y+0.04,z)},
  silt:B=>{B.box(3.05,0.75,0.02,0x1d1d1d,0,0.38,0);for(const x of [-1.45,0,1.45])B.box(0.05,1.0,0.05,0x8a6a48,x,0.45,0.04)},
  tires:B=>{for(let k=0;k<4;k++){B.tor(0.36,0.13,0x1c1c1c,(k%2)*0.04,0.14+k*0.27,0);B.cyl(0.25,0.25,0.12,12,0x2a2a2a,(k%2)*0.04,0.14+k*0.27,0)}},
  barrow:B=>{B.box(0.62,0.26,0.85,0x2d6a3a,0,0.58,0.1,0.08,0,0);B.box(0.5,0.04,0.6,0x245a30,0,0.45,0.12);B.cyl(0.18,0.18,0.08,12,0x1c1c1c,0,0.18,0.62,0,0,Math.PI/2);
    for(const x of [-0.24,0.24]){B.box(0.04,0.04,1.3,0x7a5a3a,x,0.5,-0.15,-0.12,0,0);B.box(0.04,0.38,0.04,0x3a3a3a,x,0.19,-0.3)}},
  // the yard's diesel tank (the detailed one is site.glb's fueltank, PROP_MDL below): 14 ft long and 7 ft round on two
  // saddles, its pump at the front right; the middle of the whole thing, pump and all, is the model's middle
  fuelstand:B=>{const X=-0.37,Z=-0.28;for(const dx of [-1.4,1.4])B.box(0.4,0.9,2.0,0x9a978f,X+dx,0.45,Z);
    B.cyl(1.05,1.05,4.2,14,0xd8d8d4,X,1.9,Z,0,0,Math.PI/2);B.cyl(1.07,1.07,0.4,14,0xc8a218,X,1.9,Z,0,0,Math.PI/2);B.cyl(0.1,0.1,0.14,8,0x3a3a3a,X+0.9,3.0,Z);
    B.box(0.6,1.4,0.4,0xc0392b,X+2.8,0.7,Z+1.0);B.box(0.4,0.3,0.02,0x1e1e1e,X+2.8,1.1,Z+1.21);B.box(0.05,0.6,0.05,0x2a2a2a,X+3.05,0.9,Z+1.22)},
  // the site office trailer (site.glb's office): 40 by 11 ft on block piers, its door at the front with steps and a
  // landing, which stand in front of its footprint
  office:B=>{for(const x of [-5,-1.7,1.7,5])B.box(0.4,0.6,3,0x9a978f,x,0.3,0);B.box(12,2.8,3.4,0xecebe6,0,2,0);B.box(12.1,0.15,3.5,0xb9b9b4,0,3.45,0);
    for(const x of [-4.2,-1.6,3.6])B.box(1.4,0.9,0.06,0x3c4a52,x,2.3,1.72);B.box(0.95,2.0,0.06,0x8a9198,1.2,1.65,1.72);
    for(let i=0;i<3;i++)B.box(1.2,0.18,0.35,0x8f9396,1.2,0.3+i*0.3,2.6-i*0.3);B.box(1.6,0.08,1.0,0x8f9396,1.2,0.92,2.2)},
  // ---------- farm and garden ----------
  haybale:B=>{B.cyl(0.92,0.92,1.52,16,0xc9a85a,0,0.9,0,0,0,Math.PI/2);for(const x of [-0.77,0.77])B.cyl(0.86,0.86,0.02,16,0xb8964a,x,0.9,0,0,0,Math.PI/2)},
  straw:B=>{for(const [y,z] of [[0.21,-0.27],[0.21,0.27],[0.63,0]]){B.box(1.1,0.42,0.52,0xd9c27a,0,y,z);for(const x of [-0.3,0.3])B.box(0.02,0.43,0.53,0x8a7a4a,x,y,z)}},
  planter:B=>{B.box(1.2,0.45,0.45,0x8a5a3a,0,0.225,0);B.box(1.12,0.04,0.38,0x3d2b1f,0,0.44,0);
    for(let k=0;k<10;k++){const x=-0.48+k*0.107,z=(k%2?0.08:-0.08);B.ball(0.08,0x3f7a35,x,0.5,z);B.ball(0.05,FLW[k%FLW.length],x,0.6,z)}},
  raisedbed:B=>{for(const z of [-0.58,0.58])B.box(2.4,0.3,0.05,0x9a6a42,0,0.15,z);for(const x of [-1.18,1.18])B.box(0.05,0.3,1.2,0x9a6a42,x,0.15,0);
    B.box(2.3,0.24,1.1,0x3a2a1e,0,0.12,0);for(const z of [-0.32,0,0.32])for(let k=0;k<6;k++)B.ball(0.11,z?0x4a8a3a:0x5a9a3a,-0.9+k*0.36,0.3,z,1,0.7,1);
    for(const x of [-0.7,0.2,0.9])B.ball(0.04,0xd23a2a,x,0.36,0.33)},
  birdbath:B=>{B.cyl(0.13,0.18,0.08,10,0xb5b0a6,0,0.04,0);B.cyl(0.07,0.1,0.65,10,0xb5b0a6,0,0.4,0);B.cyl(0.32,0.12,0.12,14,0xbdb8ae,0,0.78,0);B.cyl(0.28,0.28,0.01,14,0x7fb2c8,0,0.835,0)},
  birdhouse:B=>{B.box(0.08,1.6,0.08,0x7a5a3a,0,0.8,0);B.box(0.25,0.28,0.25,0xb55a3a,0,1.74,0);B.gable(0.32,0.34,0.13,0x5a4a3a,0,1.88,0,Math.PI/2);
    B.cyl(0.035,0.035,0.01,8,0x111111,0,1.78,0.126,Math.PI/2,0,0);B.cyl(0.008,0.008,0.07,4,0x7a5a3a,0,1.7,0.15,Math.PI/2,0,0)},
  arbor:B=>{for(const x of [-0.65,0.65])for(const z of [-0.3,0.3])B.box(0.1,2.3,0.1,0xf2efe8,x,1.15,z);for(const z of [-0.3,0.3])B.box(1.7,0.12,0.06,0xf2efe8,0,2.3,z);
    for(let k=0;k<7;k++)B.box(0.05,0.06,0.9,0xf2efe8,-0.75+k*0.25,2.39,0);for(const x of [-0.65,0.65])for(const y of [0.6,1.1,1.6])B.box(0.03,0.03,0.6,0xf2efe8,x,y,0);
    for(let k=0;k<14;k++){const x=k<7?-0.65:0.65,y=0.4+(k%7)*0.3;B.ball(0.12,0x3f6e32,x+(k%2?0.05:-0.05),y,(k%3-1)*0.15);if(k%2)B.ball(0.05,0xe06a8a,x+0.08,y+0.05,0.1)}
    for(let k=0;k<6;k++)B.ball(0.14,0x44743a,-0.6+k*0.24,2.45,(k%2-0.5)*0.3,1,0.6,1)},
  shrub:B=>{B.ball(0.5,0x3f6e32,0,0.42,0,1.1,0.85,1.1);B.ball(0.32,0x4a7a3a,0.32,0.36,0.2);B.ball(0.3,0x355e2b,-0.3,0.32,-0.18);B.ball(0.28,0x44743a,0.05,0.7,-0.1)},
  hedge:B=>{B.box(2.44,1.1,0.76,0x3d6a30,0,0.55,0);for(let k=0;k<4;k++){const x=-0.92+k*0.61;B.ball(0.36,k%2?0x44743a:0x3a6630,x,1.1,0,1,0.6,1.05);
    for(const s of [-1,1])B.ball(0.3,0x40702f,x+0.3,0.6,s*0.32,1,1.4,0.5)}},
  flowers:B=>{B.cyl(0.9,0.95,0.06,14,0x5a3a28,0,0.03,0);
    for(let k=0;k<18;k++){const a=k*2.4,r=0.15+0.65*((k*37)%10)/10,x=Math.cos(a)*r,z=Math.sin(a)*r;B.ball(0.12,0x3f7a35,x,0.12,z,1,0.8,1);B.ball(0.07,FLW[k%FLW.length],x,0.24,z)}},
  pumpkins:B=>{B.ball(0.28,0xe8761c,0,0.22,0,1,0.78,1);B.cyl(0.02,0.03,0.09,5,0x4a5a2a,0,0.47,0);
    for(const x of [-0.09,0.09])B.box(0.06,0.06,0.03,0x2a1406,x,0.28,0.265,0,0,Math.PI/4);B.box(0.18,0.05,0.03,0x2a1406,0,0.15,0.26);
    B.ball(0.18,0xf08a2a,0.4,0.14,0.15,1,0.75,1);B.cyl(0.015,0.02,0.06,5,0x4a5a2a,0.4,0.3,0.15);B.ball(0.15,0xd8681a,-0.32,0.12,0.22,1,0.8,1);B.cyl(0.015,0.02,0.05,5,0x4a5a2a,-0.32,0.25,0.22)},
  // ---------- the holidays ----------
  // a 30 ft spruce: a trunk, nine tiers of drooping boughs, red and gold baubles, a gold star
  xmastree:B=>{B.cyl(0.9,0.95,0.12,16,0x7a1a1a,0,0.06,0);B.cyl(0.16,0.24,1.4,10,0x4a3424,0,0.7,0);
    for(let t=0;t<15;t++){const y=0.95+t*0.57,r=XMAS_R(y)*(0.92+0.08*((t*7)%3)),n=Math.max(6,Math.round(r*8));
      for(let k=0;k<n;k++){const a=(k+(t%3)*0.33+((k*13)%5)*0.06)*Math.PI*2/n,c=Math.cos(a),s=Math.sin(a),col=[0x1d3a22,0x23452a,0x18331e][(k+t)%3],j=0.85+((k*7+t*3)%5)*0.075,yj=y+((k*5)%3-1)*0.09;
        B.geo(new THREE.SphereGeometry(0.5,8,5).scale(r*1.05*j,0.55,0.9),col,c*r*0.55*j,yj+0.06,s*r*0.55*j,0,-a,-0.25);B.geo(new THREE.ConeGeometry(0.38,r*1.05*j,6),col,c*r*0.5*j,yj-0.08,s*r*0.5*j,0,-a,-Math.PI/2-0.4)}
      B.cyl(0.08,r*0.88,0.85,14,0x1a3620,0,y+0.25,0)}
    for(let k=0;k<44;k++){const t=((k*0.618)%1),y=1.2+7.0*t,a=k*2.4,r=XMAS_R(y)*0.95+0.04;B.ball(0.085,k%3?0xb3141c:0xd8b040,Math.cos(a)*r,y-0.12,Math.sin(a)*r)}
    for(let k=0;k<5;k++)B.box(0.09,0.62,0.06,0xf0c850,0,9.42,0,0,0,k*Math.PI/5);B.cyl(0.04,0.06,0.4,6,0x1a3620,0,9.0,0)},
  xmaslts:B=>{for(let k=1;k<XMAS_PTS.length;k++){const p=XMAS_PTS[k-1],q=XMAS_PTS[k],l=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);
      B.box(0.012,0.012,l,0x1a2a1a,(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,-Math.asin((q[1]-p[1])/l),Math.atan2(q[0]-p[0],q[2]-p[2]),0)}
    for(const p of XMAS_PTS)B.ball(0.035,0xfff0c8,p[0],p[1],p[2],1,1.4,1)},
  treelts:B=>{for(let k=1;k<TREELT_PTS.length;k++){const p=TREELT_PTS[k-1],q=TREELT_PTS[k],l=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);
      B.box(0.01,0.01,l,0x1a1a1a,(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,-Math.asin((q[1]-p[1])/l),Math.atan2(q[0]-p[0],q[2]-p[2]),0)}
    for(const p of TREELT_PTS)B.ball(0.03,0xfff0c8,p[0],p[1],p[2],1,1.4,1)},
  // stalks bound in a bundle at waist height, splayed at the foot and the tassels
  cornshock:B=>{for(let k=0;k<16;k++){const a=k*Math.PI*2/16+(k%3)*0.2,c=Math.cos(a),s=Math.sin(a),col=[0xc8a96a,0xb8955a,0xd4b97a][k%3];
      B.box(0.035,1.0,0.035,col,c*0.27,0.48,s*0.27,s*0.36,0,-c*0.36);B.box(0.03,1.05,0.03,col,c*0.16,1.42,s*0.16,-s*0.22,0,c*0.22);
      B.box(0.16,0.012,0.05,col,c*0.24,1.25+(k%4)*0.16,s*0.24,0,-a,0.5)}
    B.cyl(0.13,0.13,0.08,10,0x8a6a3a,0,0.95,0)},
  // red, white and blue pennants on a sagging cord, hung 2 ft below its ends
  bunting:B=>{const P=[];for(let k=0;k<=15;k++){const x=-3+k*0.4;P.push([x,0.6-0.32*(1-(x/3)**2)])}
    for(let k=1;k<P.length;k++){const [x0,y0]=P[k-1],[x1,y1]=P[k];B.box(Math.hypot(x1-x0,y1-y0),0.01,0.01,0xe8e4da,(x0+x1)/2,(y0+y1)/2,0,0,0,Math.atan2(y1-y0,x1-x0))
      const g=new THREE.BufferGeometry(),mx=(x0+x1)/2,my=(y0+y1)/2-0.3,v=[x0+0.03,y0,0,mx,my,0,x1-0.03,y1,0,x0+0.03,y0,0,x1-0.03,y1,0,mx,my,0];
      g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();B.geo(g,[0xb3192b,0xf2efe6,0x23336e][k%3],0,0,0)}},
  // a pleated half-round of stars and stripes, hung by its straight edge (its middle at the origin)
  flagfan:B=>{for(const side of [1,-1]){const z=side*0.006,ry=side>0?0:Math.PI;
      B.geo(new THREE.RingGeometry(0.001,0.2,10,1,Math.PI,Math.PI),0x23336e,0,0,z,0,ry,0);
      for(let k=0;k<9;k++)B.geo(new THREE.RingGeometry(0.2,0.62,2,1,Math.PI+k*Math.PI/9,Math.PI/9),k%2?0xf2efe6:0xb3192b,0,0,z+(k%2?0.012:0)*side,0,ry,0);
      for(let k=0;k<5;k++){const a=Math.PI+(k+0.5)*Math.PI/5;B.box(0.03,0.03,0.004,0xf2efe6,Math.cos(a)*0.12,Math.sin(a)*0.12,z*1.6)}}
    B.box(1.26,0.03,0.03,0xb3192b,0,0,0)},
  // a flag on a pole angled 35 degrees up and out from a bracket (the bracket at the origin, the flag out along +z)
  postflag:B=>{const th=0.61,c=Math.cos(th),s=Math.sin(th);B.box(0.08,0.16,0.04,0x2a2a2a,0,0,0.02);
    B.cyl(0.012,0.012,1.25,6,0xe8e8e8,0,s*0.62,c*0.62,Math.PI/2-th,0,0);B.ball(0.025,0xd4af37,0,s*1.25,c*1.25);
    const at=(sc,tc)=>[-sc*c+tc*s,sc*s+tc*c];
    for(let k=0;k<7;k++){const sc=(k+0.5)*0.0786,[y,z]=at(sc,0.75);B.box(0.006,0.0786,0.9,k%2?0xf2efe6:0xb3192b,0,y,z,-th,0,0)}
    {const [y,z]=at(0.157,0.48);B.box(0.009,0.314,0.36,0x23336e,0,y,z,-th,0,0)}
    for(let r=0;r<3;r++)for(let q=0;q<4;q++){const [y,z]=at(0.05+r*0.1,0.34+q*0.09);B.box(0.012,0.018,0.018,0xf2efe6,0,y,z,-th,0,0)}},
  // fir and boughs in a ring, berries and a red bow at its foot (its middle 16 in up)
  // a coco-lined wire basket of trailing flowers on an iron arm from the post (the arm along +z)
  hbasket:B=>{B.box(0.04,0.04,0.62,0x26282a,0,0.42,0.3);B.box(0.02,0.3,0.02,0x26282a,0,0.27,0.58);B.geo(new THREE.SphereGeometry(0.22,10,6,0,6.283,Math.PI/2,Math.PI/2),0x6a4a2c,0,0.1,0.58);
    B.geo(new THREE.SphereGeometry(0.26,10,6).scale(1,0.55,1),0x3f7a32,0,0.12,0.58);const F=[0xd8304a,0xf0f0ea,0xb04aa0,0xf08a30,0xe86a8a,0x4a6ad8];
    for(let k=0;k<16;k++){const a=k*0.79,r=0.18+(k%3)*0.04;B.geo(new THREE.SphereGeometry(0.045,6,4),F[k%6],Math.cos(a)*r,0.16-(k%4)*0.07,0.58+Math.sin(a)*r)}
    for(let k=0;k<7;k++){const a=k*0.9;B.box(0.03,0.32,0.03,0x3f7a32,Math.cos(a)*0.22,-0.08,0.58+Math.sin(a)*0.22)}},
  // a fabric banner on two short arms off the post, the town's colours with a lake and pine (both faces painted alike)
  lbanner:B=>{for(const y of [0.5,-0.5])B.box(0.03,0.03,0.42,0x26282a,0,y,0.21);B.box(0.015,1.0,0.36,0x1f3a5f,0,0,0.25);B.box(0.017,0.16,0.36,0xe0c27a,0,0.34,0.25);
    B.box(0.017,0.22,0.24,0x2f6a8a,0,-0.18,0.25);B.box(0.018,0.3,0.06,0x2f4a3a,0,0.02,0.25);B.box(0.017,0.06,0.36,0xe0c27a,0,-0.44,0.25)},
  xgarland:B=>{for(let k=0;k<34;k++){const x=-4.15+k*0.25,y=GAR_Y(x);B.geo(new THREE.DodecahedronGeometry(0.13,0).scale(1.3,0.9,1),k%3?0x24452a:0x2e5634,x,y,(k%2-0.5)*0.03,k*0.7,k*1.3,0)}
    B.box(0.22,0.2,0.08,0xb3141c,0,GAR_Y(0)-0.05,0.08);for(const s of [-1,1])B.box(0.06,0.32,0.02,0xb3141c,s*0.08,GAR_Y(0)-0.26,0.09,0,0,s*0.3);
    for(const p of GAR_PTS)B.ball(0.04,[0xfff0c8,0xe8303a,0x3a9a4a,0x4a6ad8,0xf2c040][(Math.round(p[0]*9)%5+5)%5],p[0],p[1],p[2],1,1.4,1)},
  // a café's sidewalk table: a round marble-look top on a cast pedestal, a bentwood-ish chair each side (along z)
  // a clump of reeds: tall thin blades leaning out from the root, three cattails with brown heads
  reeds:B=>{for(let k=0;k<12;k++){const a=k*2.4,r=0.05+0.25*((k*0.618)%1),h=1.1+0.7*((k*0.37)%1),x=Math.sin(a)*r,z=Math.cos(a)*r;B.box(0.018,h,0.006,k%3?0x5f7a3a:0x8a8a52,x,h/2,z,Math.cos(a)*0.18,a,-Math.sin(a)*0.18)}
    for(let k=0;k<3;k++){const a=k*2.1+0.5,x=Math.sin(a)*0.15,z=Math.cos(a)*0.15,h=1.5+0.2*k;B.cyl(0.006,0.008,h,4,0x6a7a42,x,h/2,z);B.cyl(0.022,0.022,0.2,6,0x5a3a22,x,h-0.12,z)}},
  // lily pads on the water: round leaves with a notch (a wedge left out), a white flower on one
  lily:B=>{for(let k=0;k<6;k++){const a=k*2.3,r=0.1+0.55*((k*0.618)%1),x=Math.sin(a)*r,z=Math.cos(a)*r,s=0.11+0.07*((k*0.41)%1);B.geo(new THREE.CircleGeometry(s,12,0.4,5.6),k%2?0x3f6a2a:0x4f7a32,x,0.0,z,-Math.PI/2,a,0)}
    B.ball(0.04,0xf4f2ec,0.1,0.03,0.1,1,0.6,1);B.ball(0.018,0xe8c840,0.1,0.05,0.1)},
  // a white post with a reflector near its top
  refpost:B=>{B.box(0.08,1.15,0.04,0xf2f2ee,0,0.575,0);B.box(0.06,0.14,0.006,0xd89020,0,0.95,0.023);B.box(0.08,0.12,0.04,0x1a1a1a,0,1.08,0)},
  // a green mile marker on a post
  milepost:B=>{B.box(0.05,1.2,0.05,0x8a8f94,0,0.6,0);B.box(0.2,0.42,0.02,0x1f6a3a,0,1.25,0.03);B.box(0.16,0.06,0.022,0xf2f2ee,0,1.36,0.03);B.box(0.08,0.14,0.022,0xf2f2ee,0,1.18,0.03)},
  // a coil of dock line lying on the boards
  coil:B=>{for(let k=0;k<3;k++)B.tor(0.13+k*0.035,0.014,0xe8e2cc,0,0.015+k*0.004,0);B.box(0.3,0.02,0.03,0xe8e2cc,0.25,0.012,0.05,0,0.4,0)},
  // a marina dock cart: a grey tub on two big wheels, a handle
  dockcart:B=>{B.box(0.7,0.45,1.0,0x9a9fa4,0,0.55,0);for(const x of [-0.4,0.4])B.tor(0.25,0.04,0x1a1a1a,x,0.25,0.1,0,Math.PI/2,0);B.box(0.6,0.03,0.03,0xc8ccd0,0,0.95,-0.75);for(const x of [-0.28,0.28])B.box(0.03,0.03,0.3,0xc8ccd0,x,0.85,-0.6,0.5,0,0)},
  // a white bucket and a green tackle box
  tacklebox:B=>{B.cyl(0.15,0.12,0.32,12,0xf2f2ee,-0.2,0.16,0);B.tor(0.13,0.006,0x8a8f94,-0.2,0.34,0,0,0,0);B.box(0.4,0.2,0.22,0x2f6a3a,0.2,0.1,0);B.box(0.42,0.04,0.24,0x245a2e,0.2,0.21,0)},
  // three rolled balls of snow, a carrot, coal eyes and buttons, stick arms, a knitted hat and scarf
  snowman:B=>{const W=0xf4f6f8;B.ball(0.36,W,0,0.32,0,1,0.88,1);B.ball(0.27,W,0,0.8,0,1,0.92,1);B.ball(0.19,W,0,1.18,0);
    B.cyl(0.0,0.03,0.16,6,0xe8761c,0,1.19,0.25,Math.PI/2,0,0);for(const x of [-0.07,0.07])B.ball(0.022,0x161616,x,1.25,0.17);for(const y of [0.72,0.84,0.95])B.ball(0.025,0x161616,0,y,0.255);
    for(const s of [-1,1])B.box(0.025,0.025,0.55,0x5a4030,s*0.42,0.92,0,0,Math.PI/2+s*0.2,s*0.5);B.tor(0.17,0.05,0xb3192b,0,1.03,0);B.box(0.08,0.3,0.03,0xb3192b,0.1,0.9,0.15,0,0,0.15);
    B.cyl(0.15,0.17,0.16,12,0x1f4a8a,0,1.38,0);B.ball(0.05,0xf0ece4,0,1.48,0)},
  bistro:B=>{const ir=0x1c1d1f;B.cyl(0.3,0.3,0.025,20,0xe6e2da,0,0.735,0);B.cyl(0.302,0.302,0.008,20,0x9a9690,0,0.718,0);B.cyl(0.028,0.03,0.7,8,ir,0,0.36,0);B.cyl(0.05,0.22,0.03,14,ir,0,0.015,0);
    for(const sz of [-1,1]){const z=sz*0.56;B.box(0.4,0.035,0.4,0x6a4a30,0,0.45,z);for(const lx of [-0.17,0.17])for(const lz of [-0.17,0.17])B.box(0.025,0.45,0.025,ir,lx,0.225,z+lz);
      B.box(0.025,0.42,0.025,ir,-0.17,0.66,z+sz*0.18);B.box(0.025,0.42,0.025,ir,0.17,0.66,z+sz*0.18);B.box(0.38,0.05,0.025,0x6a4a30,0,0.84,z+sz*0.19);B.box(0.36,0.03,0.02,0x6a4a30,0,0.66,z+sz*0.19)}},
  fbracket:B=>{const th=0.61,c=Math.cos(th),s=Math.sin(th);B.box(0.08,0.16,0.04,0x2a2a2a,0,0,0.02);
    B.cyl(0.012,0.012,1.25,6,0xe8e8e8,0,s*0.62,c*0.62,Math.PI/2-th,0,0);B.ball(0.025,0xd4af37,0,s*1.25,c*1.25)},
  bike:B=>{const c=B.col!=null?B.col:0x2a5f9a,s=1;for(const z of [-0.52,0.52]){B.tor(0.33,0.02,0x161616,0,0.34,z,0,Math.PI/2,0);B.tor(0.04,0.014,0x8a8a8a,0,0.34,z,0,Math.PI/2,0)}
    B.box(0.03,0.03,0.6,c,0,0.66,s*0.03);B.box(0.03,0.03,0.66,c,0,0.5,s*0.1,s*-0.6);B.box(0.03,0.48,0.03,c,0,0.52,s*-0.2,s*0.3);
    B.box(0.03,0.03,0.36,c,0,0.36,s*-0.36);B.box(0.03,0.4,0.03,c,0,0.5,s*0.48,s*-0.3);B.box(0.03,0.36,0.03,c,0,0.5,s*-0.42,s*0.6);
    B.box(0.1,0.04,0.22,0x111111,0,0.8,s*-0.26);B.box(0.46,0.025,0.025,0x222222,0,0.86,s*0.42);B.box(0.015,0.3,0.015,0x555555,0.1,0.17,-0.05,0,0,0.4)},
  doormat:B=>{B.box(0.9,0.015,0.6,0x3a2e24,0,0.008,0);B.box(0.78,0.017,0.48,0x5a4a38,0,0.009,0)},
  // a roofed board on two posts with notices pinned up: lost cat, a bake sale, guitar lessons, the fishing derby
  notice:B=>{for(const x of [-0.6,0.6])B.box(0.09,1.9,0.09,0x5a3a22,x,0.95,0);B.box(1.12,0.8,0.05,0x8a6a44,0,1.4,0);B.box(1.0,0.7,0.02,0xb8925a,0,1.4,0.03);
    B.gable(1.4,0.36,0.22,0x3a3a3c,0,1.92,0);const P=[0xf4f0e6,0xf2e27a,0xa8d8f0,0xf4c8d8,0xe8e8e0,0xc8f0c0];
    for(let k=0;k<9;k++)B.box(0.18+(k%3)*0.03,0.22+(k%2)*0.05,0.005,P[k%6],-0.34+(k%3)*0.33+(k%2?0.04:0),1.6-((k/3)|0)*0.22,0.045)},
  wreath:B=>{B.tor(0.3,0.085,0x1f3d24,0,0.4,0,0);for(let k=0;k<18;k++){const a=k*Math.PI/9,c=Math.cos(a),s=Math.sin(a);
      B.ball(0.075,k%2?0x2a4f2e:0x1a3620,c*0.3,0.4+s*0.3,0.04,1.3,0.9,0.7);if(k%3===1)B.ball(0.024,0xc01a20,c*0.36,0.4+s*0.36,0.08)}
    for(const sx of [-1,1]){B.box(0.16,0.09,0.04,0xb3141c,sx*0.08,0.12,0.1,0,0,sx*0.35);B.box(0.045,0.2,0.02,0xb3141c,sx*0.05,0.0,0.09,0,0,sx*0.25)}
    B.ball(0.04,0x9a1018,0,0.12,0.11)},
  scarecrow:B=>{B.box(0.08,1.9,0.08,0x7a5a3a,0,0.95,0);B.box(1.4,0.06,0.06,0x7a5a3a,0,1.45,0);B.box(0.48,0.6,0.24,0xa03a2a,0,1.22,0);
    for(const s of [-1,1]){B.box(0.6,0.16,0.16,0xa03a2a,s*0.42,1.45,0);B.box(0.08,0.1,0.1,0xe0c060,s*0.74,1.45,0);B.box(0.16,0.5,0.18,0x3a4a6a,s*0.1,0.7,0);B.box(0.1,0.08,0.1,0xe0c060,s*0.1,0.42,0)}
    B.ball(0.16,0xd2b48c,0,1.7,0);B.cyl(0.3,0.3,0.02,12,0x6a5a3a,0,1.83,0);B.cyl(0.1,0.13,0.2,10,0x6a5a3a,0,1.93,0)},
  gnome:B=>{B.cyl(0.08,0.11,0.2,10,0x2f5fa8,0,0.12,0);B.cyl(0.02,0.08,0.13,8,0xf4f4f4,0,0.26,0.03);B.ball(0.055,0xf2c6a0,0,0.33,0.01);B.cyl(0.003,0.075,0.22,10,0xc8202a,0,0.47,0);
    for(const x of [-0.05,0.05])B.box(0.05,0.03,0.08,0x3a2a1a,x,0.015,0.02)},
  beehive:B=>{for(const x of [-0.38,0.38]){B.box(0.6,0.3,0.6,0x5a4a3a,x,0.15,0);for(let k=0;k<3;k++)B.box(0.5,0.23,0.42,k%2?0xf2e6b0:0xf8f0d0,x,0.42+k*0.24,0);B.box(0.56,0.06,0.48,0xa8a8a8,x,1.05,0);B.box(0.2,0.02,0.04,0x2a1a0a,x,0.32,0.21)}},
  well:B=>{for(let k=0;k<12;k++){const a=k*Math.PI/6;B.box(0.38,0.7,0.2,k%2?0x8a8580:0x7a7570,Math.cos(a)*0.66,0.35,Math.sin(a)*0.66,0,-a+Math.PI/2,0)}
    B.cyl(0.6,0.6,0.02,12,0x24404a,0,0.4,0);for(const x of [-0.75,0.75])B.box(0.1,1.5,0.1,0x7a5a3a,x,1.1,0);B.gable(1.3,1.3,0.5,0x6a3a2a,0,1.82,0,Math.PI/2);
    B.cyl(0.03,0.03,1.6,6,0x5a4030,0,1.4,0,0,0,Math.PI/2);B.box(0.012,0.35,0.012,0x8a7a5a,0,1.22,0);B.cyl(0.1,0.08,0.15,8,0x7a5a3a,0,0.98,0)},
  // crates of fruit and vegetables on a stepped wooden stand, tipped toward the walk
  produce:B=>{for(const x of [-0.68,0.68])for(const z of [-0.3,0.3])B.box(0.05,0.62,0.05,0x7a5a3a,x,0.31,z);B.box(1.45,0.03,0.66,0x8a6a44,0,0.62,0);
    const C=[0xc8302a,0x3f8a2a,0xe8a020,0xd86a1e,0x7a2a5a,0xe0c840];for(let i=0;i<6;i++){const x=-0.48+(i%3)*0.48,z=i<3?-0.14:0.17,y=i<3?0.72:0.86;
      B.box(0.44,0.16,0.3,0xa8865a,x,y,z,i<3?0.25:0.18,0,0);for(let k=0;k<6;k++)B.geo(new THREE.SphereGeometry(0.045,6,4),C[i%6],x-0.14+(k%3)*0.14,y+0.1,z-0.05+((k/3)|0)*0.1)}
    B.box(1.45,0.025,0.25,0x6a4a2c,0,0.45,0.05)},
  // galvanised buckets of cut flowers in two rows, the back row on an upturned crate
  flowerbkt:B=>{B.box(1.0,0.3,0.24,0x8a6a44,0,0.15,-0.12);const F=[0xd8304a,0xf2d040,0xf0f0ea,0xb04aa0,0xf08a30,0xe86a8a];
    for(let i=0;i<6;i++){const x=-0.36+(i%3)*0.36,z=i<3?-0.12:0.14,y=i<3?0.3:0;B.cyl(0.13,0.1,0.3,10,0x9aa0a4,x,y+0.15,z);
      B.cyl(0.006,0.006,0.32,4,0x3f6a2a,x,y+0.42,z);B.geo(new THREE.SphereGeometry(0.16,8,6).scale(1,0.7,1),0x3f7a32,x,y+0.48,z);
      for(let k=0;k<5;k++){const a=k*1.26+i;B.geo(new THREE.SphereGeometry(0.05,6,4),F[(i+k)%6],x+Math.cos(a)*0.1,y+0.56+(k%2)*0.04,z+Math.sin(a)*0.1)}}},
  // a low wooden cart of second-hand books, spines up, a price card on a stick
  bookcart:B=>{for(const x of [-0.42,0.42])for(const z of [-0.18,0.18])B.box(0.04,0.55,0.04,0x5a3a22,x,0.275,z);B.box(0.95,0.18,0.45,0x6a4a2c,0,0.62,0,0.12,0,0);
    const C=[0x7a2a22,0x1f3a5f,0x2f4a3a,0xb8922a,0x5a2a4a,0xd8d0b8,0x3a2a20];for(let i=0;i<14;i++)B.box(0.05,0.2,0.15,C[i%7],-0.39+i*0.06,0.76,-0.02,0.12,0,0);
    B.box(0.85,0.03,0.4,0x6a4a2c,0,0.18,0);for(let i=0;i<10;i++)B.box(0.07,0.16,0.18,C[(i*3)%7],-0.36+i*0.08,0.28,0);
    B.box(0.012,0.3,0.012,0x5a3a22,0.4,0.85,-0.15);B.box(0.16,0.11,0.01,0xf1ead8,0.4,1.02,-0.15)},
  bookbox:B=>{B.box(0.1,1.1,0.1,0x7a5a3a,0,0.55,0);B.box(0.55,0.5,0.4,0xb84a3a,0,1.35,0);B.gable(0.65,0.5,0.2,0x4a4a4e,0,1.6,0);
    B.box(0.45,0.38,0.02,0x9ec4d8,0,1.35,0.2);for(let k=0;k<6;k++)B.box(0.06,0.14,0.12,[0x2f5fa8,0xd8b030,0x3a7a3a,0xc8402a,0x6a4a8a,0xe8e0d0][k],-0.17+k*0.068,1.42,0.12);
    B.box(0.42,0.02,0.3,0x8a5a3a,0,1.34,0.05);B.box(0.36,0.06,0.02,0xf4f0e0,0,1.62,0.2)},
  coop:B=>{for(const x of [-0.6,0.6])for(const z of [-0.85,-0.15])B.box(0.1,0.65,0.1,0x8a6a48,x,0.32,z);B.box(1.4,0.8,0.9,0xb03a2e,0,1.05,-0.5);
    B.gable(1.6,1.2,0.45,0x5a4a44,0,1.45,-0.5);B.box(0.3,0.36,0.02,0x2a1a10,0.3,0.95,-0.04);B.box(0.3,0.02,0.85,0x8a6a48,0.3,0.36,0.32,0.75,0,0);
    for(const x of [-0.6,0.6])B.box(0.04,0.6,1.1,0xd8d8d8,x,0.3,0.55);B.box(1.2,0.6,0.02,0xd8d8d8,0,0.3,1.1);
    for(const [x,z] of [[-0.3,0.4],[0.1,0.75],[-0.15,0.95]]){B.ball(0.1,0xf4efe4,x,0.16,z,0.9,0.85,1.2);B.ball(0.05,0xf4efe4,x,0.29,z+0.1);B.box(0.02,0.04,0.05,0xd02a2a,x,0.35,z+0.1)}},
  // ---------- the yard and play ----------
  firepit:B=>{for(let k=0;k<12;k++){const a=k*Math.PI/6;B.box(0.3,0.26,0.2,k%2?0x8a8580:0x6e6a66,Math.cos(a)*0.55,0.13,Math.sin(a)*0.55,0,-a+Math.PI/2,0)}
    for(let k=0;k<3;k++)B.box(0.08,0.08,0.7,0x5a3a22,0,0.1+k*0.03,0,0.2,k*1.05,0);B.cyl(0.38,0.38,0.05,12,0xff6a1a,0,0.06,0);B.cyl(0.002,0.18,0.5,6,0xffa030,0,0.35,0)},
  grill:B=>{B.box(0.7,0.75,0.5,0x2a2c2e,0,0.45,0);B.box(0.7,0.3,0.5,0xb8bcc0,0,0.97,0);B.box(0.7,0.24,0.45,0xc4c8cc,0,1.23,-0.02);
    for(const x of [-0.5,0.5])B.box(0.3,0.03,0.45,0xb8bcc0,x,1.02,0);B.cyl(0.015,0.015,0.6,6,0xd8dcdf,0,1.3,0.26,0,0,Math.PI/2);
    for(const x of [-0.2,0,0.2])B.cyl(0.025,0.025,0.03,8,0x111111,x,0.95,0.26,Math.PI/2,0,0);for(const x of [-0.3,0.3])B.cyl(0.06,0.06,0.04,8,0x111111,x,0.06,0.2,0,0,Math.PI/2)},
  adirondack:B=>{for(let k=0;k<5;k++)B.box(0.09,0.9,0.02,0xf0ece4,-0.24+k*0.12,0.78,-0.3,-0.35,0,0);B.box(0.6,0.03,0.55,0xf0ece4,0,0.38,0,0.15,0,0);
    for(const s of [-1,1]){B.box(0.14,0.03,0.7,0xf0ece4,s*0.34,0.6,0.02);B.box(0.05,0.6,0.05,0xe6e2da,s*0.34,0.3,0.32);B.box(0.05,0.4,0.05,0xe6e2da,s*0.3,0.2,-0.2);B.box(0.05,0.05,0.8,0xe6e2da,s*0.3,0.32,0.05,0.2,0,0)}},
  hammock:B=>{B.box(3.4,0.08,0.1,0x6a4a2a,0,0.04,0);for(const s of [-1,1])B.box(0.08,1.4,0.08,0x6a4a2a,s*1.45,0.65,0,0,0,s*0.4);
    for(let k=0;k<8;k++){const x0=-1.4+k*0.35,x1=x0+0.35,y=u=>0.55+0.5*(u/1.4)**2,ya=y(x0),yb=y(x1);B.box(Math.hypot(0.35,yb-ya),0.02,0.8,k%2?0xf2e0b0:0xd84a4a,(x0+x1)/2,(ya+yb)/2,0,0,0,Math.atan2(yb-ya,0.35))}},
  umbrella:B=>{B.cyl(0.5,0.5,0.04,14,0xf0f0f0,0,0.72,0);B.cyl(0.03,0.03,0.7,6,0x3a3a3a,0,0.36,0);B.cyl(0.25,0.25,0.04,10,0x3a3a3a,0,0.02,0);
    B.cyl(0.02,0.02,2.3,6,0xd8d8d8,0,1.15,0);B.cyl(0.03,1.3,0.38,8,0x2a6a8a,0,2.2,0);
    for(const a of [0,Math.PI*0.66,Math.PI*1.33]){const x=Math.sin(a)*0.85,z=Math.cos(a)*0.85;B.box(0.42,0.04,0.42,0x3a3a3a,x,0.45,z,0,a,0);B.box(0.42,0.42,0.04,0x3a3a3a,x+Math.sin(a)*0.2,0.66,z+Math.cos(a)*0.2,0,a,0);
      for(const s of [-1,1])B.box(0.03,0.45,0.03,0x3a3a3a,x+Math.cos(a)*s*0.18,0.22,z-Math.sin(a)*s*0.18)}},
  gazebo:B=>{B.cyl(1.8,1.85,0.2,8,0xa98a6a,0,0.1,0,0,Math.PI/8,0);for(let k=0;k<8;k++){const a=k*Math.PI/4;B.box(0.12,2.4,0.12,0xf2efe8,Math.sin(a)*1.6,1.4,Math.cos(a)*1.6);
      if(k){const b=a+Math.PI/8;B.box(1.2,0.08,0.06,0xf2efe8,Math.sin(b)*1.5,0.9,Math.cos(b)*1.5,0,b+Math.PI/2,0)}}
    B.cyl(0.08,2.15,1.0,8,0x5a4a44,0,3.1,0,0,Math.PI/8,0);B.cyl(0.1,0.1,0.3,6,0x5a4a44,0,3.7,0)},
  limb:B=>{B.cyl(0.06,0.1,3.3,7,0x4e3c2c,0,0.09,0,0,0,Math.PI/2);B.cyl(0.1,0.1,0.05,7,0xc9a77c,-1.66,0.09,0,0,0,Math.PI/2);
    for(const [x,z,l,r,a] of [[0.5,0.42,1.3,0.04,-0.9],[-0.55,-0.38,1.1,0.035,0.8],[1.15,-0.28,0.85,0.025,0.6],[0.95,0.3,0.7,0.02,-0.4],[-0.1,0.3,0.6,0.02,-1.2],[1.45,0.05,0.6,0.018,0.1]])
      B.cyl(r*0.6,r,l,5,0x4e3c2c,x,0.1,z,0,a,Math.PI/2);
    for(const [x,z,r,c] of [[0.95,0.8,0.22,0x3f5a26],[1.3,0.55,0.2,0x4c6a2c],[1.6,0.15,0.26,0x3f5a26],[1.55,-0.4,0.2,0x56702e],[1.2,-0.55,0.18,0x4c6a2c],
      [-0.9,-0.7,0.22,0x3f5a26],[-1.1,-0.45,0.17,0x56702e],[0.1,0.6,0.16,0x4c6a2c],[0.6,0.95,0.17,0x56702e],[1.85,-0.1,0.18,0x3f5a26]])B.ball(r,c,x,0.12+r*0.35,z,1.5,0.6,1.2)},
  debris:B=>{B.box(2.0,0.04,0.2,0x9a8a74,0.1,0.05,0.2,0,0.25,0.04);B.box(1.2,0.05,0.14,0x8a7a64,-0.2,0.04,-0.45,0,-0.7,0);
    for(const [x,z,r] of [[-0.7,0.4,0.3],[0.6,-0.5,1.2],[-0.3,-0.1,2.4],[0.9,0.55,0.7],[-0.85,-0.55,1.9],[0.2,0.25,2.9]])B.box(0.9,0.015,0.32,0x3c3f44,x,0.03,z,0.05,r,0.03);
    B.cyl(0.26,0.24,0.86,10,0x8e9296,-0.2,0.26,0.62,Math.PI/2,0.4,0)},
  woodpile:B=>{for(const x of [-0.78,0.78])B.box(0.06,1.1,0.06,0x5a4030,x,0.55,0);B.box(1.6,0.05,0.4,0x5a4030,0,0.03,0);
    for(let r=0;r<5;r++)for(let k=0;k<9;k++)B.cyl(0.075,0.075,0.42,6,[0x8a6a48,0x9c7a52,0x7a5a3a][(r+k)%3],-0.66+k*0.165+(r%2?0.04:0),0.13+r*0.15,0,Math.PI/2,0,0)},
  flagpole:B=>{B.cyl(0.04,0.06,7.6,8,0xeeeeee,0,3.8,0);B.ball(0.08,0xd4af37,0,7.66,0);
    for(let k=0;k<7;k++)B.box(1.5,0.114,0.02,k%2?0xf4f4f4:0xb22234,0.79,7.42-k*0.114,0);B.box(0.62,0.46,0.025,0x3c3b6e,0.35,7.25,0)},
  doghouse:B=>{B.box(0.9,0.7,1.1,0xe6d7c0,0,0.38,0);B.gable(1.25,1.1,0.4,0x8a3a2a,0,0.73,0,Math.PI/2);B.box(0.35,0.42,0.02,0x111111,0,0.28,0.56);
    B.cyl(0.175,0.175,0.02,10,0x111111,0,0.49,0.56,Math.PI/2,0,0);B.box(0.25,0.06,0.02,0x2f5fa8,0,0.66,0.565);B.cyl(0.1,0.08,0.06,10,0xc8202a,0.38,0.03,0.75)},
  tent:B=>{B.gable(2.2,1.8,1.3,0x2f7a4a,0,0,0,Math.PI/2);B.box(0.02,0.95,0.6,0x1a3a26,0,0.42,1.04,0,Math.PI/2,0);B.box(2.3,0.02,1.9,0x2a2a2a,0,0.01,0);
    for(const z of [-1.1,1.1])B.box(0.025,1.4,0.025,0x8a8a8a,0,0.7,z);for(const z of [-1.1,1.1])B.box(0.01,0.01,0.9,0xd8d8d8,0,0.7,z*1.35,0.9*Math.sign(z),0,0)},
  swing:B=>{for(const x of [-1.5,1.5])for(const s of [-1,1])B.box(0.08,2.6,0.08,0x8a6a42,x,1.24,s*0.38,s*0.3,0,0);B.cyl(0.06,0.06,3.2,8,0x8a6a42,0,2.48,0,0,0,Math.PI/2);
    for(const c of [-0.6,0.6]){for(const s of [-1,1])B.box(0.015,1.85,0.015,0x666666,c+s*0.22,1.53,0);B.box(0.48,0.04,0.18,0x2a2a2a,c,0.58,0)}},
  trampoline:B=>{B.tor(1.75,0.12,0x2a5aa8,0,0.9,0);B.cyl(1.65,1.65,0.02,24,0x1a1a1a,0,0.89,0);for(let k=0;k<6;k++){const a=k*Math.PI/3;B.box(0.05,0.9,0.05,0x666666,Math.sin(a)*1.75,0.45,Math.cos(a)*1.75)}
    for(let k=0;k<8;k++){const a=k*Math.PI/4;B.cyl(0.02,0.02,1.8,5,0x2a2a2a,Math.sin(a)*1.8,1.8,Math.cos(a)*1.8)}B.tor(1.8,0.03,0x2a2a2a,0,2.7,0)},
  sandbox:B=>{for(const s of [-1,1]){B.box(2.4,0.25,0.1,0x9a6a42,0,0.125,s*1.15);B.box(0.1,0.25,2.4,0x9a6a42,s*1.15,0.125,0)}B.box(2.3,0.18,2.3,0xe8d6a6,0,0.09,0);
    B.cyl(0.1,0.08,0.15,10,0xd8302a,0.6,0.25,0.4);B.box(0.08,0.02,0.4,0x2f5fa8,-0.5,0.19,-0.3,0,0.6,0);B.ball(0.25,0xe8d6a6,-0.3,0.15,0.5,1.4,0.6,1)},
  hoop:B=>{B.box(1.0,0.25,0.6,0x1a1a1a,0,0.12,-0.4);B.cyl(0.06,0.06,3.0,8,0x8a8f94,0,1.6,-0.4);B.box(0.06,0.06,0.6,0x8a8f94,0,3.05,-0.1);
    B.box(1.8,1.05,0.04,0xf4f4f4,0,3.3,0.2);B.box(0.6,0.45,0.045,0xd8302a,0,3.25,0.2);B.box(0.52,0.37,0.05,0xf4f4f4,0,3.25,0.2);B.tor(0.23,0.012,0xe85a1a,0,3.05,0.45);
    for(let k=0;k<8;k++){const a=k*Math.PI/4;B.box(0.008,0.38,0.008,0xf0f0f0,Math.sin(a)*0.19,2.87,0.45+Math.cos(a)*0.19)}},
  goal:B=>{for(const x of [-1.83,1.83]){B.cyl(0.05,0.05,1.83,8,0xf4f4f4,x,0.92,0.6);B.box(0.05,0.05,1.25,0xdddddd,x,0.03,0);B.box(0.04,1.95,0.04,0xdddddd,x,0.95,0,-0.55,0,0)}
    B.cyl(0.05,0.05,3.71,8,0xf4f4f4,0,1.83,0.6,0,0,Math.PI/2);B.box(3.66,0.04,0.04,0xdddddd,0,0.03,-0.6);
    for(let k=1;k<9;k++)B.box(0.01,1.95,0.01,0xe8e8e8,-1.83+k*0.407,0.95,0,-0.55,0,0);for(let k=1;k<5;k++)B.box(3.66,0.01,0.01,0xe8e8e8,0,k*0.366,0.6-k*0.24)},
  cornhole:B=>{B.box(0.61,0.04,1.22,0xd8b27a,0,0.2,0,-0.25,0,0);B.box(0.12,0.045,1.22,0x2f5fa8,-0.2,0.21,0,-0.25,0,0);B.cyl(0.076,0.076,0.05,12,0x111111,0,0.33,-0.4,-0.25,0,0);
    for(const x of [-0.27,0.27])B.box(0.04,0.33,0.04,0x9a7a4a,x,0.17,-0.52);for(const [x,c] of [[-0.12,0xc8202a],[0.1,0x2f5fa8],[0.02,0xc8202a]])B.box(0.15,0.03,0.15,c,x,0.08+(x>0?0.05:0),0.9+x)}};
// ---------- things from Forge Studio's prop library ----------
// PROP_FF[kind]: f the model's id there (drawn from <FF_SITE><f>.glb with Machine models on Detailed, fetched the first
// time one of that kind stands on the map: ffNeed below); w, d, h its size in metres and solid its collide boxes' reach
// (library.json's width, length, height and collide; r: the model is turned a quarter, so w and d are too); the rest
// are PROPS fields. A kind already in PROPS above keeps its other fields and its box-built model, fitted to the new
// size; a new kind gets a stand-in from its shape (sh) and colour (col), which is what Low graphics shows, and
// Medium and High too until the model is in or when the site can't be reached. float: it floats, its underside that
// far under the water (or on the bed where that is shallower; a piling stands 2 m down). Ids are 2 to 16 lower-case
// letters (mapDecode). Made from library.json by hand-picked ids; sizes are the library's own
const FF_SITE='https://corley-forge-studio.vercel.app/prop/library/';
const PROP_FF={
  potty:{f:'ff_portable_toilet',w:1.15,d:1.28,h:2.31,solid:[0.56,0.64]},
  dumpster:{f:'ff_dumpster_rolloff',n:'Roll-off dumpster (20 yd)',w:7.18,d:2.64,h:1.52,solid:[3.59,1.32],cap:30},
  container:{f:'ff_container_20ft_red',n:'Shipping container (red)',w:2.44,d:6.12,h:2.59,r:1,solid:[1.22,3.06]},
  scaffold:{f:'ff_scaffold_bay',w:2.47,d:1.67,h:3.23,solid:1},
  lumber:{f:'ff_lumber_stack',w:1.26,d:3.66,h:0.76,r:1,solid:[0.59,1.83]},
  jobbox:{f:'ff_job_box',w:1.34,d:0.8,h:0.87,solid:[0.65,0.4]},
  barrow:{f:'ff_wheelbarrow',w:0.68,d:1.84,h:0.63,r:1,solid:0},
  pipes:{f:'ff_pipe_rack',n:'Pipe rack',w:1.64,d:6.18,h:1.21,r:1,solid:[0.52,3.09]},
  bikerack:{f:'ff_bike_rack',n:'Bike rack',w:2.58,d:0.59,h:0.94,solid:[1.16,0.27]},
  newsbox:{f:'ff_newspaper_box',n:'Newspaper box',w:0.51,d:0.46,h:1.31,solid:[0.26,0.23]},
  speedsign:{f:'ff_sign_speed_limit',w:0.61,d:0.07,h:2.96,solid:[0.05,0.05]},
  doghouse:{f:'ff_doghouse',w:1.06,d:1.4,h:1.05,solid:[0.53,0.7]},
  coop:{f:'ff_chicken_coop',w:1.48,d:4.1,h:1.92,r:1,solid:[0.74,2.05]},
  grill:{f:'ff_gas_grill_black',n:'Gas grill (black)',w:1.37,d:0.58,h:1.16,solid:[0.68,0.29]},
  bollard:{f:'ff_bollard_steel',n:'Bollard (steel pipe)',w:0.4,d:0.4,h:1.07,solid:[0.09,0.09]},
  pathlight:{f:'ff_bollard_light',w:0.22,d:0.22,h:1.07,solid:0,lamp:['path',[[0,0.88,0]]]},
  birdbath:{f:'ff_birdbath_stone',w:0.61,d:0.61,h:0.92,solid:[0.3,0.3]},
  raisedbed:{f:'ff_raised_bed_cedar',n:'Raised garden bed (cedar)',w:2.44,d:1.23,h:0.45,solid:0,pad:[0.45,1.22,0.61]},
  signal:{f:'ff_traffic_signal',n:'Traffic signal',cat:6,sh:'post',col:0x2a2c2e,w:0.88,d:0.67,h:4.37,solid:[0.12,0.12],cap:60},
  streetsign:{f:'ff_street_name_sign',n:'Street-name sign',cat:6,sh:'post',col:0x1f6a3a,w:0.91,d:0.91,h:3.59,solid:[0.05,0.05],cap:150},
  pedsign:{f:'ff_sign_ped_crossing',n:'Pedestrian crossing sign',cat:6,sh:'post',col:0xf2c12e,w:1.08,d:0.07,h:3.55,solid:[0.05,0.05],cap:150},
  bussign:{f:'ff_sign_bus_stop',n:'Bus stop sign',cat:6,sh:'post',col:0x2f5fa8,w:0.46,d:0.09,h:2.91,solid:[0.05,0.05],cap:150},
  parkmeter:{f:'ff_parking_meter',n:'Parking meter',cat:6,sh:'cyl',col:0x4a4d50,w:0.17,d:0.15,h:1.45,solid:[0.09,0.06],cap:150},
  guardrail:{f:'ff_guardrail',n:'Guardrail (12 ft 6 in)',cat:6,sh:'fence',col:0x9a9ea1,w:3.81,d:0.45,h:0.81,solid:[1.9,0.22],run:1,cap:400},
  chainlink:{f:'ff_fence_chainlink',n:'Chain-link fence (10 ft)',cat:2,sh:'fence',col:0x9a9ea1,w:3.12,d:0.07,h:1.91,solid:[1.56,0.04],run:1,cap:400},
  tempfence:{f:'ff_fence_temporary',n:'Temporary fence panel',cat:2,sh:'fence',col:0xb0b4b8,w:3.87,d:0.79,h:1.99,solid:[1.94,0.39],run:1,cap:400},
  manhole:{f:'ff_manhole_cover',n:'Manhole cover',cat:6,sh:'cyl',col:0x3a3a3a,w:1.07,d:1.07,h:0.03,solid:0,cap:150},
  boxwood:{f:'ff_boxwood_globe',n:'Boxwood (clipped)',cat:7,sh:'box',col:0x2f5a2a,w:0.91,d:0.91,h:0.91,solid:[0.4,0.4],cap:120},
  salerack:{f:'ff_clothes_rack',n:'Clothes rack',cat:6,sh:'box',col:0x8a8f94,w:1.22,d:0.61,h:1.52,solid:[0.6,0.27],cap:40},
  storminlet:{f:'ff_storm_inlet',n:'Storm drain inlet',cat:6,sh:'box',col:0x8a8a86,w:1.52,d:1.26,h:0.16,solid:0,cap:150},
  trashslat:{f:'ff_trash_receptacle',n:'Trash receptacle (steel slat)',cat:6,sh:'cyl',col:0x2f3a34,w:0.72,d:0.72,h:1.09,solid:[0.33,0.33],cap:150},
  drinkfount:{f:'ff_drinking_fountain',n:'Drinking fountain',cat:6,sh:'cyl',col:0x5a6268,w:0.59,d:0.78,h:1,solid:[0.28,0.36],cap:150},
  workzone:{f:'ff_sign_work_zone',n:'Work-zone sign',cat:6,sh:'post',col:0xf07a1a,w:1.77,d:1.05,h:2.6,solid:[0.79,0.39],cap:150},
  palletcmu:{f:'ff_pallet_cmu',n:'Pallet of concrete block',cat:3,sh:'box',col:0x9a978f,w:1.22,d:1.02,h:1.09,solid:[0.61,0.51],cap:150},
  palletcement:{f:'ff_pallet_cement',n:'Pallet of bagged cement',cat:3,sh:'box',col:0xb9b4a6,w:1.22,d:1.02,h:0.88,solid:[0.61,0.51],cap:150},
  rebar:{f:'ff_rebar_bundle',n:'Rebar bundles',cat:3,sh:'box',col:0x6a4a3a,w:6.15,d:0.8,h:0.19,solid:[3.08,0.27],cap:150},
  trenchplate:{f:'ff_trench_plate',n:'Steel road plate (8 × 10 ft)',cat:3,sh:'box',col:0x4a4642,w:3.05,d:2.44,h:0.04,solid:0,pad:[0.043,1.52,1.22],cap:150},
  compressor:{f:'ff_air_compressor',n:'Air compressor (tow-behind)',cat:3,sh:'box',col:0xe8b020,w:3.35,d:1.76,h:1.77,solid:[1.64,0.88],cap:150},
  sawhorses:{f:'ff_sawhorses_plank',n:'Sawhorses with a plank',cat:3,sh:'frame',col:0xc9a56a,w:2.54,d:0.95,h:0.81,solid:[1.24,0.47],cap:150},
  containerblue:{f:'ff_container_20ft_blue',n:'Shipping container (blue)',cat:3,sh:'box',col:0x2f5fa8,w:2.44,d:6.12,h:2.59,r:1,solid:[1.22,3.06],deep:1,cap:30},
  containergreen:{f:'ff_container_20ft_green',n:'Shipping container (green)',cat:3,sh:'box',col:0x2f6a3a,w:2.44,d:6.12,h:2.59,r:1,solid:[1.22,3.06],deep:1,cap:30},
  dockfloat:{f:'ff_dock_floating',n:'Floating dock (6 × 20 ft)',cat:9,sh:'box',col:0x8a6f4a,w:6.23,d:1.93,h:0.7,solid:0,run:1,pad:[0.704,3.05,0.96],float:0.2,cap:120},
  piling:{f:'ff_piling_timber',n:'Dock piling',cat:9,sh:'cyl',col:0x5a4632,w:0.41,d:0.34,h:3.23,solid:[0.2,0.17],float:2,cap:200},
  cleat:{f:'ff_dock_cleat',n:'Dock cleat',cat:9,sh:'box',col:0x9a9ea1,w:0.3,d:0.08,h:0.1,solid:0,cap:200},
  moorbuoy:{f:'ff_mooring_buoy',n:'Mooring buoy',cat:9,sh:'cyl',col:0xf0f0ec,w:0.6,d:0.6,h:0.99,solid:[0.27,0.27],float:0.3,cap:150},
  nunbuoy:{f:'ff_buoy_nun_red',n:'Channel buoy (red nun)',cat:9,sh:'cyl',col:0xc8202a,w:0.92,d:0.91,h:1.69,solid:[0.44,0.46],float:0.5,cap:150},
  canbuoy:{f:'ff_buoy_can_green',n:'Channel buoy (green can)',cat:9,sh:'cyl',col:0x1f7a3a,w:0.92,d:0.91,h:1.59,solid:[0.44,0.46],float:0.5,cap:150},
  lifering:{f:'ff_life_ring_station',n:'Life ring station',cat:9,sh:'post',col:0xf07a1a,w:0.86,d:0.35,h:1.94,solid:[0.08,0.08],cap:150},
  dockbox:{f:'ff_dock_box',n:'Dock box',cat:9,sh:'box',col:0xecebe6,w:1.2,d:0.61,h:0.61,solid:[0.6,0.31],cap:150},
  kayakrack:{f:'ff_kayak_rack',n:'Kayak rack',cat:9,sh:'frame',col:0xe85a1a,w:3.15,d:1.1,h:1.67,solid:[1.51,0.52],cap:150},
  fuelpump:{f:'ff_fuel_dock_pump',n:'Fuel dock pump',cat:9,sh:'box',col:0xc0392b,w:1.31,d:0.6,h:1.97,solid:[0.51,0.3],cap:150},
  fishtable:{f:'ff_fish_cleaning_table',n:'Fish-cleaning table',cat:9,sh:'frame',col:0xb0b4b8,w:2.18,d:0.61,h:1.2,solid:[1.01,0.31],cap:150},
  propane:{f:'ff_propane_tank_500',n:'Propane tank (500 gal)',cat:4,sh:'tank',col:0xe8e8e4,w:3.02,d:1,h:1.33,solid:[1.45,0.5],cap:40},
  clothesline:{f:'ff_clothesline',n:'Clothesline',cat:4,sh:'frame',col:0xe8e8e4,w:6.5,d:1.22,h:1.98,solid:0,cap:40},
  satdish:{f:'ff_satellite_dish',n:'Satellite dish',cat:4,sh:'post',col:0x9a9ea1,w:0.62,d:0.93,h:1.83,solid:[0.06,0.06],cap:150},
  heater:{f:'ff_patio_heater',n:'Patio heater',cat:4,sh:'post',col:0x8a8f94,w:0.85,d:0.85,h:2.25,solid:[0.2,0.2],lamp:['heater',[[0,1.95,0]]],cap:150},
  parasolsand:{f:'ff_patio_umbrella_sand',n:'Patio umbrella (sand)',cat:4,sh:'umb',col:0xd8c8a0,w:2.43,d:2.43,h:2.29,solid:[0.1,0.1],cap:40},
  parasolnavy:{f:'ff_patio_umbrella_navy',n:'Patio umbrella (navy)',cat:4,sh:'umb',col:0x23355a,w:2.43,d:2.43,h:2.29,solid:[0.1,0.1],cap:40},
  parasolred:{f:'ff_patio_umbrella_red',n:'Patio umbrella (terracotta)',cat:4,sh:'umb',col:0xb5553a,w:2.43,d:2.43,h:2.29,solid:[0.1,0.1],cap:40},
  parasolgreen:{f:'ff_patio_umbrella_green',n:'Patio umbrella (green)',cat:4,sh:'umb',col:0x2f6a3a,w:2.43,d:2.43,h:2.29,solid:[0.1,0.1],cap:40},
  pergolacedar:{f:'ff_pergola_cedar',n:'Pergola (cedar)',cat:4,sh:'frame',col:0xb5733c,w:3.66,d:3.66,h:2.74,solid:0,cap:20},
  pergolawhite:{f:'ff_pergola_white',n:'Pergola (white)',cat:4,sh:'frame',col:0xf0f0ec,w:3.66,d:3.66,h:2.74,solid:0,cap:20},
  pergolabrown:{f:'ff_pergola_brown',n:'Pergola (brown)',cat:4,sh:'frame',col:0x5a3a22,w:3.66,d:3.66,h:2.74,solid:0,cap:20},
  gardenshedgreige:{f:'ff_garden_shed_greige',n:'Garden shed (greige)',cat:1,sh:'box',col:0xb9b0a0,w:3.05,d:2.45,h:2.75,solid:[1.52,1.22],deep:1,cap:30},
  gardenshedred:{f:'ff_garden_shed_red',n:'Garden shed (barn red)',cat:1,sh:'box',col:0x8a2a22,w:3.05,d:2.45,h:2.75,solid:[1.52,1.22],deep:1,cap:30},
  gardenshedsage:{f:'ff_garden_shed_sage',n:'Garden shed (sage)',cat:1,sh:'box',col:0x8a9a7a,w:3.05,d:2.45,h:2.75,solid:[1.52,1.22],deep:1,cap:30},
  privacycedar:{f:'ff_fence_privacy_cedar',n:'Privacy fence, cedar (16 ft)',cat:2,sh:'fence',col:0xb5733c,w:4.91,d:0.13,h:1.83,solid:[2.45,0.06],run:1,deep:1,cap:400},
  privacygrey:{f:'ff_fence_privacy_grey',n:'Privacy fence, weathered (16 ft)',cat:2,sh:'fence',col:0x8a8880,w:4.91,d:0.13,h:1.83,solid:[2.45,0.06],run:1,deep:1,cap:400},
  picketfence:{f:'ff_fence_picket_white',n:'Picket fence (16 ft)',cat:2,sh:'fence',col:0xf0f0ec,w:4.89,d:0.13,h:1.22,solid:[2.44,0.07],run:1,deep:1,cap:400},
  splitrail:{f:'ff_fence_split_rail',n:'Split-rail fence (16 ft)',cat:2,sh:'fence',col:0x8a6f4a,w:4.87,d:0.19,h:1.22,solid:[2.43,0.09],run:1,deep:1,cap:400},
  raisedpine:{f:'ff_raised_bed_pine',n:'Raised garden bed (pine)',cat:7,sh:'box',col:0xd8b27a,w:2.44,d:1.23,h:0.45,solid:0,pad:[0.45,1.22,0.61],cap:80},
  yardlamp:{f:'ff_lamp_post_black',n:'Yard lamp post (black)',cat:5,sh:'post',col:0x2a2c2e,w:0.32,d:0.28,h:2.13,solid:[0.1,0.1],lamp:['lantern',[[0,1.77,0]]],cap:150},
  yardlampgreen:{f:'ff_lamp_post_verdigris',n:'Yard lamp post (verdigris)',cat:5,sh:'post',col:0x4f8a7a,w:0.32,d:0.28,h:2.13,solid:[0.1,0.1],lamp:['lantern',[[0,1.77,0]]],cap:150},
  firering:{f:'ff_fire_pit_stone',n:'Fire pit (stone ring)',cat:4,sh:'cyl',col:0x8a8880,w:1.22,d:1.2,h:0.43,solid:[0.53,0.54],cap:40,lamp:['fire',[[0,0.4,0]]]},
  gardenbenchteak:{f:'ff_garden_bench_teak',n:'Garden bench (teak)',cat:4,sh:'box',col:0xb5733c,w:1.54,d:0.64,h:0.91,solid:[0.75,0.3],sit:[[-0.4,0,0],[0.4,0,0]],cap:80},
  gardenbenchwhite:{f:'ff_garden_bench_white',n:'Garden bench (white)',cat:4,sh:'box',col:0xf0f0ec,w:1.54,d:0.64,h:0.91,solid:[0.75,0.3],sit:[[-0.4,0,0],[0.4,0,0]],cap:80},
  gardenbenchgreen:{f:'ff_garden_bench_green',n:'Garden bench (oak and green)',cat:4,sh:'box',col:0x2f6a3a,w:1.54,d:0.64,h:0.91,solid:[0.75,0.3],sit:[[-0.4,0,0],[0.4,0,0]],cap:80},
  grillred:{f:'ff_gas_grill_red',n:'Gas grill (red)',cat:4,sh:'box',col:0xb5332a,w:1.37,d:0.58,h:1.16,solid:[0.68,0.29],cap:40},
  granite:{f:'ff_boulder_granite',n:'Boulder, granite (3 ft)',cat:7,sh:'box',col:0x9a9a98,w:0.91,d:0.73,h:0.61,solid:[0.43,0.35],cap:300},
  fieldstone:{f:'ff_boulder_fieldstone',n:'Boulder, fieldstone (3 ft)',cat:7,sh:'box',col:0x8a8272,w:0.91,d:0.73,h:0.61,solid:[0.46,0.34],cap:300},
  // the fuel stop (Forge Studio's desert fuel stop pieces): Oasis Fuel on the beach road (isle.js) is built of these, and
  // they are in the Things library too; cull: the simple model is left out of the frame when no copy of it is in view. rails: the canopy's four columns, its roof overhead stopping nothing
  fuelpad:{cull:1,f:'ff_fuel_pad',n:'Fuel stop apron (58 × 36 ft)',cat:6,sh:'box',col:0xc9c6bd,w:17.68,d:10.97,h:0.065,solid:0,pad:[0.065,8.84,5.48],cap:8},
  fuelcanopy:{cull:1,f:'ff_fuel_canopy',n:'Fuel canopy',cat:6,sh:'frame',col:0xe8e8e4,w:13.53,d:7.46,h:5.55,solid:0,rails:[[-3.66,-1.68,0.25,0.62],[3.66,-1.68,0.25,0.62],[-3.66,1.68,0.25,0.62],[3.66,1.68,0.25,0.62]],
    lamp:['post',[[-3.4,5.0,0],[3.4,5.0,0]]],cap:8},
  gaspump:{cull:1,f:'gas_dispenser',n:'Gas pump',cat:6,sh:'box',col:0xd8d8d4,w:1.37,d:0.79,h:2.24,solid:[0.68,0.4],cap:24},
  pumpbin:{cull:1,f:'ff_island_bin',n:'Pump island trash bin',cat:6,sh:'box',col:0x3a4a42,w:0.76,d:0.59,h:1.42,solid:[0.36,0.25],cap:24},
  polesign:{cull:1,f:'ff_pole_sign_gas_cafe',n:'Gas and café pole sign',cat:6,sh:'post',col:0xc8402a,w:2.96,d:0.42,h:8,solid:[0.82,0.2],cap:8},
  pricesign:{cull:1,f:'ff_price_sign_monument',n:'Fuel price sign',cat:6,sh:'box',col:0x5a5650,w:1.8,d:0.66,h:2.36,solid:[0.9,0.33],cap:8},
  ustank:{cull:1,f:'site_fueltank',n:'Fuel tank (to bury)',cat:3,sh:'tank',col:0xd8d8d4,w:5.89,d:2.68,h:3.58,solid:[2.9,1.3],cap:8},
  lotlight:{cull:1,f:'ff_lot_light',n:'Parking lot light (25 ft)',cat:5,sh:'post',col:0x4a4d50,w:0.64,d:1.65,h:7.62,solid:[0.27,0.27],lamp:['street',[[0,7.4,0.46]]],cap:40},
  airmachine:{cull:1,f:'ff_air_machine',n:'Air machine',cat:6,sh:'box',col:0xc8402a,w:0.64,d:0.5,h:1.7,solid:[0.32,0.25],cap:8},
  propanecage:{cull:1,f:'ff_propane_cage',n:'Propane exchange cage',cat:6,sh:'box',col:0xd8d8d4,w:1.56,d:0.82,h:2.05,solid:[0.75,0.4],cap:8},
  kiosk:{cull:1,f:'ff_patio_shack',n:'Pay kiosk',cat:1,sh:'box',col:0xd8c8a0,w:3.1,d:3.05,h:2.98,solid:[1.4,1.23],deep:1,cap:8},
  sodamachine:{cull:1,f:'ff_vending_soda',n:'Soda machine',cat:6,sh:'box',col:0xb5332a,w:1,d:0.84,h:1.83,solid:[0.5,0.42],cap:20}};
// a stand-in by shape, w by d by h: a box, an upright cylinder, a tank lying along x, a sign or lamp on a post, an
// umbrella, a fence panel between two posts, or a frame of four posts with a top
const FF_KIT={
  box:(B,F)=>B.box(F.w,F.h,F.d,F.col,0,F.h/2,0),
  cyl:(B,F)=>B.cyl(F.w/2,F.w/2,F.h,12,F.col,0,F.h/2,0),
  tank:(B,F)=>{const r=Math.min(F.h,F.d)/2;B.cyl(r,r,F.w,12,F.col,0,F.h-r,0,0,0,Math.PI/2);for(const x of [-F.w/3,F.w/3])B.box(0.12,F.h-r,F.d*0.6,0x6a6a6a,x,(F.h-r)/2,0)},
  post:(B,F)=>{const t=Math.min(0.8,F.h*0.25);B.cyl(0.04,0.05,F.h-t,6,0x8c9094,0,(F.h-t)/2,0);B.box(F.w,t,Math.min(F.d,0.3),F.col,0,F.h-t/2,0)},
  umb:(B,F)=>{B.cyl(0.03,0.03,F.h,6,0x8c9094,0,F.h/2,0);B.cyl(0.05,F.w/2,0.45,10,F.col,0,F.h-0.22,0);B.cyl(0.25,0.25,0.08,10,0x3a3a3a,0,0.04,0)},
  fence:(B,F)=>{for(const x of [-1,1])B.box(0.08,F.h,Math.max(0.08,F.d),0x8c9094,x*(F.w/2-0.04),F.h/2,0);B.box(F.w-0.16,F.h*0.8,0.04,F.col,0,F.h*0.55,0)},
  frame:(B,F)=>{for(const x of [-1,1])for(const z of [-1,1])B.box(0.1,F.h,0.1,F.col,x*(F.w/2-0.05),F.h/2,z*(F.d/2-0.05));B.box(F.w,0.1,F.d,F.col,0,F.h-0.05,0)}};
for(const k in PROP_FF){const F=PROP_FF[k];if(!PROPS[k])PROP_MODELS[k]=B=>FF_KIT[F.sh](B,F);PROPS[k]=Object.assign(PROPS[k]||{},F)}
// ---------- boardwalk pieces ----------
// Timber decks to lay anywhere (Dock and water): each kind is drawn in real planks, one InstancedMesh a wood
// (BOARD_WOODS, mainland.js; a piece's c picks its wood: the editor's Wood swatches, the block bar's Colour list).
// wood: 1 marks them; rails: extra solids [x, z, half length along x, half depth] on the model for the railings;
// a pad's fourth number is how much higher its far (+z) end is (steps, a ramp).
const BW_L=6.1,BW_W=3.66,BW_H=1.0;
Object.assign(PROPS,{
  bwalk:{n:'Boardwalk (12 × 20 ft)',cat:9,w:BW_L,d:BW_W,cap:300,run:1,deep:1,wood:1,pad:[0.15,BW_L/2,BW_W/2]},
  bwalk6:{n:'Boardwalk, narrow (6 × 20 ft)',cat:9,w:BW_L,d:1.83,cap:300,run:1,deep:1,wood:1,pad:[0.15,BW_L/2,0.915]},
  bwalk16:{n:'Boardwalk, wide (16 × 20 ft)',cat:9,w:BW_L,d:4.88,cap:200,run:1,deep:1,wood:1,pad:[0.15,BW_L/2,2.44]},
  bwrail:{n:'Boardwalk with a rail (12 × 20 ft)',cat:9,w:BW_L,d:BW_W,cap:300,run:1,deep:1,wood:1,pad:[0.15,BW_L/2,BW_W/2],rails:[[0,-1.75,BW_L/2,0.07]]},
  bwrail2:{n:'Boardwalk with two rails (12 × 20 ft)',cat:9,w:BW_L,d:BW_W,cap:300,run:1,deep:1,wood:1,pad:[0.15,BW_L/2,BW_W/2],rails:[[0,-1.75,BW_L/2,0.07],[0,1.75,BW_L/2,0.07]]},
  bwsq:{n:'Boardwalk square (12 × 12 ft)',cat:9,w:BW_W,d:BW_W,cap:200,deep:1,wood:1,pad:[0.15,BW_W/2,BW_W/2]},
  bwcorner:{n:'Boardwalk corner with rails (12 × 12 ft)',cat:9,w:BW_W,d:BW_W,cap:200,deep:1,wood:1,pad:[0.15,BW_W/2,BW_W/2],rails:[[0,-1.75,BW_W/2,0.07],[-1.75,0,0.07,BW_W/2]]},
  bwpier:{n:'Raised boardwalk on piles (12 × 20 ft)',cat:9,w:BW_L,d:BW_W,cap:200,run:1,float:0.001,wood:1,pad:[BW_H,BW_L/2,BW_W/2]},
  bwpierr:{n:'Raised boardwalk on piles, railed (12 × 20 ft)',cat:9,w:BW_L,d:BW_W,cap:200,run:1,float:0.001,wood:1,pad:[BW_H,BW_L/2,BW_W/2],rails:[[0,-1.75,BW_L/2,0.07],[0,1.75,BW_L/2,0.07]]},
  bwsteps:{n:'Boardwalk steps (12 ft wide, up 3 ft 3 in)',cat:9,w:BW_W,d:1.8,cap:100,wood:1,pad:[0.05,BW_W/2,0.9,BW_H-0.05]},
  bwramp:{n:'Boardwalk ramp (12 × 20 ft, up 3 ft 3 in)',cat:9,w:BW_W,d:BW_L,cap:100,wood:1,pad:[0.02,BW_W/2,BW_L/2,BW_H-0.02]}});
// a timber model: boxes and round piles with uvs in metres, the grain (the planks' length) along the axis given
function bwModel(fn){const parts=[],a=new THREE.Vector3(),b=new THREE.Vector3(),n=new THREE.Vector3();
  const put=(g,x,y,z,gr,rx)=>{g=g.toNonIndexed();if(rx)g.rotateX(rx);g.translate(x,y,z);const P=g.attributes.position.array,uv=new Float32Array(P.length/3*2),G='xyz'.indexOf(gr);
    for(let i=0;i<P.length;i+=9){a.set(P[i+3]-P[i],P[i+4]-P[i+1],P[i+5]-P[i+2]);b.set(P[i+6]-P[i],P[i+7]-P[i+1],P[i+8]-P[i+2]);n.crossVectors(a,b);
      const m=[Math.abs(n.x),Math.abs(n.y),Math.abs(n.z)],N=m.indexOf(Math.max(...m)),ax=[0,1,2].filter(k=>k!==N),V=ax.includes(G)?G:ax[1],U=ax.find(k=>k!==V);
      for(let k=0;k<3;k++){uv[(i/3+k)*2]=P[i+k*3+U];uv[(i/3+k)*2+1]=P[i+k*3+V]}}
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));parts.push(g)};
  fn({box:(w,h,d,x,y,z,gr,rx)=>put(new THREE.BoxGeometry(w,h,d),x,y,z,gr,rx),pile:(r,h,x,y,z)=>put(new THREE.CylinderGeometry(r,r*1.08,h,10),x,y,z,'y')});
  let c=0;for(const g of parts)c+=g.attributes.position.count;const P=new Float32Array(c*3),N=new Float32Array(c*3),U=new Float32Array(c*2);let o=0;
  for(const g of parts){g.computeVertexNormals();P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);U.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count;g.dispose()}
  const m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.BufferAttribute(P,3));m.setAttribute('normal',new THREE.BufferAttribute(N,3));m.setAttribute('uv',new THREE.BufferAttribute(U,2));return m}
// a deck L long (x) and W across at height y (its top), on stringers; legs down into the ground under it
const bwDeck=(B,L,W,y,legs)=>{B.box(L,0.16,W,0,y-0.08,0,'z');for(const z of W>2?[-(W/2-0.25),0,W/2-0.25]:[-(W/2-0.2),W/2-0.2])B.box(L-0.1,0.24,0.1,0,y-0.28,z,'x');
    if(legs)for(const x of L>4?[-(L/2-0.3),0,L/2-0.3]:[-(L/2-0.3),L/2-0.3])for(const z of [-(W/2-0.25),W/2-0.25])B.box(0.16,1.6,0.16,x,y-0.96,z,'y')},
  // a post-and-rail railing L long at z (along x) or at x (along z, turn 1), standing on a deck at y
  bwRail=(B,L,q,y,turn)=>{const n=Math.max(2,Math.round(L/1.9)+1);for(let i=0;i<n;i++){const u=-(L/2-0.07)+(L-0.14)*i/(n-1);B.box(0.1,1.1,0.1,turn?q:u,y+0.55,turn?u:q,'y')}
    for(const [h,t,w] of [[1.13,0.05,0.14],[0.62,0.09,0.04],[0.2,0.09,0.04]])B.box(turn?w:L,t,turn?L:w,turn?q:0,y+h,turn?0:q,turn?'z':'x')},
  bwPier=(B,rail)=>{bwDeck(B,BW_L,BW_W,BW_H);for(const x of [-2.3,2.3]){B.box(0.2,0.26,BW_W+0.3,x,BW_H-0.53,0,'z');for(const z of [-(BW_W/2-0.05),BW_W/2-0.05])B.pile(0.14,4.4,x,BW_H-2.0,z)}
    if(rail)for(const z of [-1.75,1.75])bwRail(B,BW_L,z,BW_H)};
const BW_MODELS={
  bwalk:B=>bwDeck(B,BW_L,BW_W,0.15,1),bwalk6:B=>bwDeck(B,BW_L,1.83,0.15,1),bwalk16:B=>bwDeck(B,BW_L,4.88,0.15,1),
  bwrail:B=>{bwDeck(B,BW_L,BW_W,0.15,1);bwRail(B,BW_L,-1.75,0.15)},bwrail2:B=>{bwDeck(B,BW_L,BW_W,0.15,1);for(const z of [-1.75,1.75])bwRail(B,BW_L,z,0.15)},
  bwsq:B=>bwDeck(B,BW_W,BW_W,0.15,1),bwcorner:B=>{bwDeck(B,BW_W,BW_W,0.15,1);bwRail(B,BW_W,-1.75,0.15);bwRail(B,BW_W-0.2,-1.75,0.15,1)},
  bwpier:B=>bwPier(B),bwpierr:B=>bwPier(B,1),
  // six steps climbing to the far (+z) side, closed risers, a post under each end
  bwsteps:B=>{for(let i=0;i<6;i++){const t=(i+1)*BW_H/6,z=-0.75+i*0.3;B.box(BW_W,0.05,0.34,0,t-0.025,z,'x');B.box(BW_W-0.1,t+0.4,0.04,0,(t-0.4)/2-0.03,z-0.15,'x')}
    for(const x of [-(BW_W/2-0.05),BW_W/2-0.05])B.box(0.08,BW_H+0.6,1.8,x,BW_H/2-0.33,0,'z')},
  // a deck sloping up to the far (+z) side on bents of posts
  bwramp:B=>{const th=-Math.atan2(BW_H,BW_L);B.box(BW_W,0.16,Math.hypot(BW_L,BW_H),0,BW_H/2-0.08,0,'x',th);for(const x of [-(BW_W/2-0.2),BW_W/2-0.2])B.box(0.1,0.24,Math.hypot(BW_L,BW_H)-0.1,x,BW_H/2-0.28,0,'z',th);
    for(const z of [-2.6,-0.9,0.9,2.6])for(const x of [-(BW_W/2-0.2),BW_W/2-0.2]){const h=BW_H/2+z*BW_H/BW_L+1.1;B.box(0.16,h,0.16,x,h/2-1.4,z,'y')}}};
const PROP_WIM={};
// a kind's box-built model; a Forge kind's is fitted to the Forge model's size, standing on the ground about its middle
function propGeo(k){const g=propModel(PROP_MODELS[k]),F=PROP_FF[k];if(!F)return g;g.computeBoundingBox();const b=g.boundingBox,c=b.getCenter(new THREE.Vector3());
  g.translate(-c.x,-b.min.y,-c.z);g.scale(F.w/Math.max(0.01,b.max.x-b.min.x),F.h/Math.max(0.01,b.max.y-b.min.y),F.d/Math.max(0.01,b.max.z-b.min.z));g.computeVertexNormals();return g}
{const mt=M(0xffffff,{vertexColors:true});
  const one=(k,geo,mat)=>{const im=new THREE.InstancedMesh(geo,mat,PROPS[k].cap);
    im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(PROPS[k].cap*3),3);
    im.castShadow=im.receiveShadow=true;im.frustumCulled=false;im.count=0;im.visible=false;im.layers.enable(RAIN_LAYER);scene.add(im);return im};
  // (a boardwalk piece: one mesh a wood, the first standing for the kind where one is asked for)
  for(const k in PROPS)if(PROPS[k].wood){const g=bwModel(BW_MODELS[k]);PROP_WIM[k]=BOARD_WOODS.map((_,i)=>one(k,g,boardMat(i)));propIMs[k]=PROP_WIM[k][0]}else propIMs[k]=one(k,propGeo(k),mt)}
// (v561) a kind with many small copies (PROPS[k].pk, metres: the Christmas wreaths, 173 of them at 3,264 triangles each,
// were 565,000 triangles in the view and as many in the sun's shadows on every Graphics level, wherever you stood): at
// each render only the copies in view and big enough on screen are packed in and drawn (as models.js does the detailed
// models, mdlPropCull), and those past pk metres as a lighter shape of the same colours (PROP_FAR). The kind's own list
// (propIMs) stays what everything else reads; it is only left out of the frame while its packed copies stand in
const PROP_FAR={wreath:B=>{B.tor(0.3,0.105,0x213f26,0,0.4,0,0);
  for(const sx of [-1,1]){B.box(0.16,0.09,0.04,0xb3141c,sx*0.08,0.12,0.1,0,0,sx*0.35);B.box(0.045,0.2,0.02,0xb3141c,sx*0.05,0.0,0.09,0,0,sx*0.25)}}};
const propPk={},PK_FR=new THREE.Frustum(),PK_PV=new THREE.Matrix4(),PK_SP=new THREE.Sphere();
for(const k in PROP_FAR){const src=propIMs[k],cap=PROPS[k].cap,mk=g=>{const im=new THREE.InstancedMesh(g,src.material,cap);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3),3);im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.castShadow=im.receiveShadow=true;im.frustumCulled=false;im.count=0;im.visible=false;scene.add(im);return im};
  const g=src.geometry;g.computeBoundingSphere();propPk[k]={src,near:mk(g),far:mk(propModel(PROP_FAR[k])),cy:g.boundingSphere.center.y,r:g.boundingSphere.radius,d:PROPS[k].pk||45}}
function propPkCull(cam){if(!cam)return;const persp=!!cam.isPerspectiveCamera,all=renderer.xr.isPresenting||!persp;
  let fr=false;const cx=cam.position.x,cy=cam.position.y,cz=cam.position.z;
  for(const k in propPk){const K=propPk[k],src=K.src,N=K.near,F=K.far;N.visible=F.visible=false;if(!src.visible||!src.count)continue;
    if(!all&&!fr){fr=true;cam.updateMatrixWorld();PK_FR.setFromProjectionMatrix(PK_PV.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))}
    const A=src.instanceMatrix.array,C=src.instanceColor.array,d2=K.d*K.d;let n=0,f=0;
    for(let i=0;i<src.count;i++){const b=i*16,s=Math.hypot(A[b],A[b+1],A[b+2]);if(!s)continue;const x=A[b+12],y=A[b+13]+K.cy*s,z=A[b+14],r=K.r*s;
      if(!all){PK_SP.center.set(x,y,z);PK_SP.radius=r+4;if(!PK_FR.intersectsSphere(PK_SP))continue}
      if(gfxCull.on&&!gfxSees(x,y,z,r))continue;
      const nr=persp&&(x-cx)*(x-cx)+(y-cy)*(y-cy)+(z-cz)*(z-cz)<d2,T=nr?N:F,j=nr?n++:f++;
      T.instanceMatrix.array.set(A.subarray(b,b+16),j*16);T.instanceColor.array.set(C.subarray(i*3,i*3+3),j*3)}
    for(const [T,c] of [[N,n],[F,f]]){T.count=c;T.layers.mask=src.layers.mask;T.visible=c>0&&src.layers.mask!==0;if(!c)continue;
      T.instanceMatrix.clearUpdateRanges();T.instanceMatrix.addUpdateRange(0,c*16);T.instanceMatrix.needsUpdate=true;
      T.instanceColor.clearUpdateRanges();T.instanceColor.addUpdateRange(0,c*3);T.instanceColor.needsUpdate=true}
    src.visible=false;gfxHid.push(src)}}
// how tall each model is (the outline when placing on foot)
const PROP_H={};for(const k in PROPS){const g=propIMs[k].geometry;g.computeBoundingBox();PROP_H[k]=g.boundingBox.max.y}
// (a kind's id is 2 to 16 lower-case letters, or the map leaves it out on loading: mapDecode, terrain.js)
// kinds whose detailed model (models.js, mdlPropParts) is a node of another name: [node, copies], each copy
// [x, y, z, yaw, scale] on this kind's own model (none: the node as it is). The simple model above is what Low shows
// and what the footprint, solid and lamps are set by, so the copies are laid to match it
const PROP_MDL={
  fuelstand:['fueltank',[[-0.37,0,-0.28,0,1]]],
  haybale:['roundbale'],
  picniclong:['picnic8'],
  straw:['bale',[[0,0,-0.27,Math.PI/2,1],[0,0,0.27,Math.PI/2,1],[0,0.42,0,Math.PI/2,1]]],
  // the bridges' 19 ft davit lamp, scaled up to this kind's 25 ft: its lens lands on the lamp above (5.93 m and 1.36 m out, x 1.292)
  streetlt:['lampArm',[[0,0,0,0,7.66/5.93]]]};
// ---------- placing ----------
// a thing's footprint corners and middle, turned and sized, as [x, z] points
function propPts(a){const p=PROPS[a.t],hw=p.w/2*a.s,hd=p.d/2*a.s,c=Math.cos(a.yaw),s=Math.sin(a.yaw),out=[[a.x,a.z]];
  for(const [u,v] of [[-hw,-hd],[hw,-hd],[-hw,hd],[hw,hd]])out.push([a.x+u*c+v*s,a.z-u*s+v*c]);return out}
// the ground it stands on: the highest under its footprint for ones with a footing, else under its middle
// (a.hy: a height of its own, for what holiday.js hangs on posts and doors)
function propY(a){if(a.hy!=null)return a.hy;const P=PROPS[a.t];if(P.float)return Math.max(surfAt(a.x,a.z),WATER-P.float*a.s);if(!P.deep)return surfAt(a.x,a.z);let y=-1e9;for(const [x,z] of propPts(a))y=Math.max(y,surfAt(x,z));return y}
// each laid-out asset's instance and the height it stands at ({im, i, py}), for knocking it over (crash.js); kept off
// the asset itself, which the editor copies as JSON
const propInst=new WeakMap();
// things the game lays itself, drawn and solid like placed ones but not the map's to save or edit: Oasis Fuel's
// pieces and a storm's debris (isle.js fills it and calls propsBuild)
const PROP_EXTRA=[];
// placed things put away for now, not drawn or solid (roomlights.js: café tables taken in while the place is closed)
const PROP_AWAY=new WeakSet();
// the instances and the solid boxes from the asset list; assetsBuild (scenery.js) calls it after every change
function propsBuild(){const o=new THREE.Object3D(),col=new THREE.Color(),n={};
  for(let i=SOLIDS.length-1;i>=0;i--)if(SOLIDS[i].prop)SOLIDS.splice(i,1);walkPadsDrop('prop');if(typeof crReset==='function')crReset();
  for(const k in PROPS)n[k]=0;for(const k in PROP_WIM)for(const im of PROP_WIM[k])im.userData.n=0;
  for(const a of PROP_EXTRA.length?assets.concat(PROP_EXTRA):assets){const P=PROPS[a.t];if(a.hd||!P||n[a.t]>=P.cap||PROP_AWAY.has(a))continue;const wd=P.wood?boardIx(a.c):-1,im=wd<0?propIMs[a.t]:PROP_WIM[a.t][wd],i=wd<0?n[a.t]++:(n[a.t]++,im.userData.n++);if(wd>=0)boardNeed(wd);
    const py=propY(a);o.position.set(a.x,py,a.z);o.rotation.set(0,a.yaw,0);
    // what you can stand on (a pallet, the gazebo's floor, the sandbox): its top (pad: [height, half width, half depth])
    if(P.pad)walkPad(a.x,a.z,P.pad[1]*a.s,P.pad[2]*a.s,a.yaw,py+P.pad[0]*a.s,{tag:'prop',rise:(P.pad[3]||0)*a.s});o.scale.setScalar(a.s);o.updateMatrix();im.setMatrixAt(i,o.matrix);
    const t=P.tint?PROP_TINT[(a.c|0)%PROP_TINT.length]:[1,1,1];im.setColorAt(i,col.setRGB(t[0],t[1],t[2]));
    if(P.solid){const [lx,lz]=Array.isArray(P.solid)?P.solid:[P.w/2,P.d/2],c=Math.cos(a.yaw),s=Math.sin(a.yaw),L=lx*a.s,Z=lz*a.s;
      SOLIDS.push({x:a.x,z:a.z,lx:L,lz:Z,cs:c,sn:s,hx:Math.abs(c)*L+Math.abs(s)*Z,hz:Math.abs(s)*L+Math.abs(c)*Z,prop:1,lo:PROP_H[a.t]*a.s,soft:P.soft,a})}
    propInst.set(a,{im,i,py});
    // (a railing: a turned box of its own off the middle)
    if(P.rails)for(const [u,v,lx,lz] of P.rails){const c=Math.cos(a.yaw),s=Math.sin(a.yaw),L=lx*a.s,Z=lz*a.s;
      SOLIDS.push({x:a.x+(u*c+v*s)*a.s,z:a.z+(-u*s+v*c)*a.s,lx:L,lz:Z,cs:c,sn:s,hx:Math.abs(c)*L+Math.abs(s)*Z,hz:Math.abs(s)*L+Math.abs(c)*Z,prop:1})}}
  for(const k in PROPS)for(const im of PROP_WIM[k]||[propIMs[k]]){const c=PROP_WIM[k]?im.userData.n:n[k];im.count=c;im.visible=c>0;im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true;
    // (cull: a kind that mostly stands in one place, Oasis Fuel's, is left out of the frame when none of it is in view)
    if(PROPS[k].cull){im.frustumCulled=true;im.boundingSphere=null}}
  propLampsBuild();if(typeof sqSpots==='function')sqSpots();ffNeed()}
// the Forge models of the kinds standing on the map, each fetched once (forgetown.js's loader: meshopt glTF), with
// Machine models on Detailed: one mesh and one material of its own (colour, normal and roughness pictures, kept as
// they are) under the game's sky (mdlScanMat), drawn in place of the box-built one through the same instance list
// (mdl.propIM: mdlPropsSync shows one or the other). A fetch that fails is tried again after half a minute
const ff={req:{},n:0};
function ffNeed(){if(typeof mdl==='undefined'||!mdl.want||typeof bfImport!=='function')return;
  for(const k in PROP_FF){const im=propIMs[k];if(!im.count||mdl.propIM[k]||ff.req[k]>performance.now())continue;ff.req[k]=Infinity;
    bfImport().then(({loader})=>new Promise((ok,no)=>loader.load(FF_SITE+PROP_FF[k].f+'.glb',ok,undefined,no))).then(g=>{
      g.scene.updateMatrixWorld(true);const parts=[];
      g.scene.traverse(o=>{if(!o.isMesh)return;const q=o.geometry.clone();
        // the library's models are packed (whole-number positions and normals, scaled by the mesh's own matrix): as plain numbers first
        for(const n of ['position','normal']){const A=q.attributes[n];if(!A)continue;const F=new Float32Array(A.count*3);for(let i=0;i<A.count;i++){F[i*3]=A.getX(i);F[i*3+1]=A.getY(i);F[i*3+2]=A.getZ(i)}q.setAttribute(n,new THREE.BufferAttribute(F,3))}
        q.applyMatrix4(o.matrixWorld);q.normalizeNormals();if(PROP_FF[k].r)q.rotateY(Math.PI/2);q.computeBoundingSphere();parts.push([q,mdlScanMat(o.material)])});
      if(!parts.length)throw new Error('no mesh');const ims=mdl.propIM[k]=mdlInst(null,PROPS[k].cap,parts);
      for(const m of ims){m.instanceMatrix=im.instanceMatrix;m.instanceColor=im.instanceColor;m.frustumCulled=false}ff.n++;mdlPropsSync()})
      .catch(e=>{ff.req[k]=performance.now()+30000;console.warn('Forge thing not loaded: '+k,e&&e.message||e)})}}
// for the editor: how near a ground point is to a thing (under 1 is on it), its ring's radius and its name
function propHit(a,x,z){const P=PROPS[a.t],c=Math.cos(a.yaw),s=Math.sin(a.yaw),dx=x-a.x,dz=z-a.z,u=dx*c-dz*s,v=dx*s+dz*c;
  return Math.max(Math.abs(u)/(P.w/2*a.s+0.4),Math.abs(v)/(P.d/2*a.s+0.4))}
const propR=a=>Math.hypot(PROPS[a.t].w,PROPS[a.t].d)/2*a.s;
const propName=a=>{const P=PROPS[a.t];return `${P.n}, ${(P.w*a.s/FT).toFixed(0)} × ${(P.d*a.s/FT).toFixed(P.d*a.s<1?1:0)} ft`};

// ---------- lamps: the lights among the things glow after dark ----------
// Every lamp head gets a halo and, for the ones that light the ground, a pool of light laid over the ground under it
// (both one draw for every lamp, so the phone can have hundreds). On High graphics the four lit lamps nearest the camera (placed ones and the game's own street lamps, light towers and lanterns)
// also get a real spotlight that lights the machines, the worker and the things round them.
// A light's colour (c on its asset) is one of LAMP_COLS, picked in the editor's swatches; fire and the arrow board keep their own.
const LAMP_COLS=[0xffd9a0,0xf2f4ff,0xffb347,0xff4a3a,0x5cff7a,0x5a8cff,0xc070ff];
const LAMP_COL_N=['Warm white','Cool white','Amber','Red','Green','Blue','Purple'];
// h: the halo across (m); r: the pool's radius (0 for none), f: how far ahead of the lamp its middle is, a: how much longer
// than wide; col: a colour of its own; fx: 1 flickers like a flame, 2 flashes; ang, aim, dist, i: its real spotlight's
// cone (radians), direction on the model, reach (m) and strength (none without ang); pb: the pool's brightness
const LAMP_K={
  street:{h:2.4,r:7,f:1.6,a:1,ang:1.05,aim:[0,-1,0.2],dist:24,i:1.2},
  post:{h:1.7,r:4.2,f:0,a:1,ang:1.25,aim:[0,-1,0],dist:14,i:0.8,pb:0.85},
  flood:{h:1.6,r:5.5,f:10,a:2.2,ang:0.5,aim:[0,-0.38,1],dist:40,i:1.6},
  up:{h:0.8,r:1.2,f:0.5,a:1,ang:0.45,aim:[0,1,0.3],dist:12,i:1.2,pb:0.6},
  path:{h:0.7,r:1.5,f:0,a:1,ang:1.3,aim:[0,-1,0],dist:5,i:0.35,pb:0.6},
  bulb:{h:0.5,r:0},
  lantern:{h:1.0,r:2.2,f:0,a:1,ang:1.3,aim:[0,-1,0],dist:7,i:0.45,pb:0.7},
  heater:{h:0.9,r:1.8,f:0,a:1,col:0xffb070,pb:0.6},
  tower:{h:1.6,r:9,f:8,a:1.5,col:0xfff2d8,ang:0.75,aim:[0,-0.5,1],dist:40,i:1.6},
  fire:{h:1.5,r:3.2,f:0,a:1,col:0xff8a2a,fx:1,ang:1.5,aim:[0,-1,0],dist:9,i:0.9,pb:0.8},
  star:{h:2.2,r:0,col:0xffe6a0},
  jack:{h:0.6,r:1.0,f:0.3,a:1,col:0xff9a30,fx:1,pb:0.5},
  arrow:{h:0.45,r:0,col:0xffb020,fx:2}};
// a kind whose light colour can be picked
const propGlow=t=>!!(PROPS[t]&&PROPS[t].lamp&&!LAMP_K[PROPS[t].lamp[0]].col);
const propLampU={uK:{value:0},uT:{value:0},uH:{value:500}};
// how bright a lamp is now: steady, a flame's flicker or a flash
const LAMP_GLSL_K=`float lampK(float fx,vec3 p){return fx<0.5?1.0:fx<1.5?0.82+0.18*sin(uT*11.0+p.x*3.1)*sin(uT*6.7+p.z*5.3):fx<2.5?step(0.45,fract(uT*0.9)):(fract(uT/9.0)<0.28&&fract(sin(floor(uT*17.0)*91.7)*43758.5453)<0.45?0.12:1.0);}`;
// (item 228) one street lamp in the town is failing (fx 3): every nine seconds it stutters for two or three. Which one
// is settled by the lamps' places (the lowest hash), so it is the same lamp every visit until the lamps are moved
const lampFail=t=>t/9%1<0.28&&Math.abs(Math.sin(Math.floor(t*17)*91.7)*43758.5453)%1<0.45?0.12:1;
const propHaloMat=new THREE.ShaderMaterial({uniforms:Object.assign({map:{value:dnHaloTex}},propLampU),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`attribute float sz;attribute float fx;attribute vec3 col;uniform float uK,uT,uH;varying vec3 vC;${LAMP_GLSL_K}
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);float k=lampK(fx,position),d=-mv.z;vC=col*uK*k*clamp(1.6-d/250.0,0.0,1.0);
      gl_PointSize=sz*(fx>0.5&&fx<1.5?0.85+0.15*k:1.0)*uH/max(0.2,d);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform sampler2D map;varying vec3 vC;void main(){gl_FragColor=vec4(vC*texture2D(map,gl_PointCoord).a,1.0);}`});
const propPoolMat=new THREE.ShaderMaterial({uniforms:Object.assign({map:{value:dnPoolTex}},propLampU),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,
  vertexShader:`attribute float fx;attribute vec3 col;uniform float uK,uT;varying vec3 vC;varying vec2 vUv;${LAMP_GLSL_K}
    void main(){vC=col*uK*0.45*lampK(fx,position);vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`uniform sampler2D map;varying vec3 vC;varying vec2 vUv;void main(){gl_FragColor=vec4(vC*texture2D(map,vUv).a,1.0);}`});
const propHalos=new THREE.Points(new THREE.BufferGeometry(),propHaloMat),propPools=new THREE.Mesh(new THREE.BufferGeometry(),propPoolMat);
propHalos.frustumCulled=propPools.frustumCulled=false;propHalos.visible=propPools.visible=false;propPools.renderOrder=1;scene.add(propHalos,propPools);
// the lit lamps, one a thing: middle of its heads, aim, colour and kind (for the real spotlights)
const propLamps=[];
// the real spotlights; always in the scene on High (dark by day), so nothing compiles again when one comes on: four on
// High, eight on Ultra (gfx.js propLtN), the nearest propLtSh of them casting shadows (an idle one parked far below the
// world, so its shadow pass draws nothing)
const propSpots=[0,1,2,3,4,5,6,7].map(()=>{const l=new THREE.SpotLight(0xffffff,0,20,1,0.5,0);l.castShadow=false;l.visible=false;
  l.shadow.mapSize.set(512,512);l.shadow.bias=-0.0015;l.shadow.normalBias=0.04;l.shadow.camera.near=0.3;scene.add(l,l.target);return l});
function propLampGfx(on,n,sh){n=n||4;propSpots.forEach((l,i)=>{l.visible=!!on&&i<n;l.castShadow=l.visible&&i<(sh||0)})}
propLampGfx(gfxCur.propLt,gfxCur.propLtN,gfxCur.propLtSh);
function propLampsBuild(){const H={p:[],c:[],s:[],f:[]},Q={p:[],c:[],f:[],u:[],i:[]},col=new THREE.Color(),v=new THREE.Vector3(),o=new THREE.Object3D();propLamps.length=0;
  let bad=null,badH=2;if((TU.lampFail??1)>0.5)for(const a of PROP_EXTRA.length?assets.concat(PROP_EXTRA):assets){const P=PROPS[a.t];if(a.hd||!P||!P.lamp||P.lamp[0]!=='street'&&P.lamp[0]!=='post'||a.z<TU.townZ)continue;const h=Math.abs(Math.sin(a.x*12.9898+a.z*78.233)*43758.5453)%1;if(h<badH){badH=h;bad=a}}
  for(const a of PROP_EXTRA.length?assets.concat(PROP_EXTRA):assets){const P=PROPS[a.t];if(a.hd||!P||!P.lamp)continue;const K=LAMP_K[P.lamp[0]],fx=a===bad?3:K.fx||0;
    col.setHex(K.col||LAMP_COLS[(a.c|0)%LAMP_COLS.length]);o.position.set(a.x,propY(a),a.z);o.rotation.set(0,a.yaw,0);o.scale.setScalar(a.s);o.updateMatrix();
    let mx=0,my=0,mz=0;const hs=P.lamp[1];
    for(const h of hs){v.set(h[0],h[1],h[2]).applyMatrix4(o.matrix);H.p.push(v.x,v.y,v.z);H.c.push(col.r,col.g,col.b);H.s.push(K.h*a.s);H.f.push(fx);mx+=v.x/hs.length;my+=v.y/hs.length;mz+=v.z/hs.length}
    const c=Math.cos(a.yaw),s=Math.sin(a.yaw);
    if(K.ang){const d=v.set(K.aim[0],K.aim[1],K.aim[2]).normalize();propLamps.push({x:mx,y:my,z:mz,dx:d.x*c+d.z*s,dy:d.y,dz:-d.x*s+d.z*c,col:col.getHex(),K,fx})}
    if(!K.r)continue;
    // the pool: a 5 × 5 grid of points laid on the ground (blocks too) round a spot ahead of the lamp
    const rx=K.r*a.s,rz=K.r*K.a*a.s,cx=mx+s*K.f*a.s,cz=mz+c*K.f*a.s,o0=Q.p.length/3,pb=K.pb||1;
    for(let j=0;j<5;j++)for(let i=0;i<5;i++){const u=(i/2-1)*rx,w=(j/2-1)*rz,x=cx+u*c+w*s,z=cz-u*s+w*c;
      Q.p.push(x,surfAt(x,z)+0.06,z);Q.u.push(i/4,j/4);Q.c.push(col.r*pb,col.g*pb,col.b*pb);Q.f.push(fx)}
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){const q=o0+j*5+i;Q.i.push(q,q+5,q+1,q+1,q+5,q+6)}}
  const hg=new THREE.BufferGeometry();hg.setAttribute('position',new THREE.Float32BufferAttribute(H.p,3));hg.setAttribute('col',new THREE.Float32BufferAttribute(H.c,3));
  hg.setAttribute('sz',new THREE.Float32BufferAttribute(H.s,1));hg.setAttribute('fx',new THREE.Float32BufferAttribute(H.f,1));propHalos.geometry.dispose();propHalos.geometry=hg;
  const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(Q.p,3));pg.setAttribute('uv',new THREE.Float32BufferAttribute(Q.u,2));
  pg.setAttribute('col',new THREE.Float32BufferAttribute(Q.c,3));pg.setAttribute('fx',new THREE.Float32BufferAttribute(Q.f,1));pg.setIndex(Q.i);propPools.geometry.dispose();propPools.geometry=pg;
  propSpotT=0}
// each frame from daynight.js: lamp is how dark it is (0 by day, 1 at night), ll the Lamp light tuning
let propSpotT=0;const propCamP=new THREE.Vector3();
// the game's own lamps (FAM_LAMPS: street lamps, light towers, lanterns) as the spotlights see them
const FAM_SPOT_K={1:{ang:1.2,dist:17,i:1.0,col:0xffe2a8,aim:[0,-1,0]},2:{ang:0.75,dist:40,i:1.6,col:0xfff2d8,aim:[0,-0.5,1]},3:{ang:1.3,dist:7,i:0.45,col:0xffc866,aim:[0,-1,0]}};
for(const k in FAM_SPOT_K){const K=FAM_SPOT_K[k],a=K.aim,n=Math.hypot(a[0],a[1],a[2]);K.d=[a[0]/n,a[1]/n,a[2]/n]}
function propLampTick(lamp,ll,dt){const dark=lamp>0.01,on=dark&&propHalos.geometry.attributes.position&&propHalos.geometry.attributes.position.count>0;
  propHalos.visible=!!on;propPools.visible=!!on&&propPools.geometry.index&&propPools.geometry.index.count>0;
  propLampU.uK.value=lamp*Math.min(1.5,ll);propLampU.uT.value=timeU.value%1000;propLampU.uH.value=renderer.domElement.height*0.5;
  if(!propSpots[0].visible)return;
  if(!dark){for(const l of propSpots)l.intensity=0;return}
  // every third of a second, the four nearest lit lamps get the spotlights: the placed ones and the game's own
  propSpotT-=dt;camera.getWorldPosition(propCamP);
  if(propSpotT<=0){propSpotT=0.33;const near=[];
    for(const L of propLamps){const d=(L.x-propCamP.x)**2+(L.z-propCamP.z)**2;if(d<6400)near.push([d,L])}
    for(const l of FAM_LAMPS){const d=(l[0]-propCamP.x)**2+(l[2]-propCamP.z)**2,K=FAM_SPOT_K[l[3]];if(d<6400&&K)near.push([d,l.sp&&l.sp.x===l[0]&&l.sp.z===l[2]?l.sp:(l.sp={x:l[0],y:l[1]-0.15,z:l[2],dx:K.d[0],dy:K.d[1],dz:K.d[2],col:K.col,K})])}
    near.sort((a,b)=>a[0]-b[0]);
    propSpots.forEach((l,i)=>{const L=l.visible&&near[i]&&near[i][1];l.userData.L=L;if(!L){if(l.castShadow){l.position.set(0,-2000,0);l.target.position.set(0,-2010,0)}return}
      l.position.set(L.x,L.y,L.z);l.target.position.set(L.x+L.dx*5,L.y+L.dy*5,L.z+L.dz*5);l.color.setHex(L.col);l.angle=L.K.ang;l.distance=L.K.dist})}
  const t=timeU.value;
  for(const l of propSpots){const L=l.userData.L;if(!L){l.intensity=0;continue}
    const f=L.fx===3?lampFail(t):L.K.fx===1?0.82+0.18*Math.sin(t*11+L.x*3.1)*Math.sin(t*6.7+L.z*5.3):1;l.intensity=L.K.i*2.4*lamp*ll*LI*f}}

// ---------- light in the air under lamps (idea 32, Graphics shafts, Ultra) ----------
// On a damp night (more in rain, Tuning lampBeam) each lamp near the camera shows the cone of its light in the air: one
// instanced open cone a lamp (the nearest BEAM_N within 150 m, chosen twice a second), brightest by the head and where
// the eye looks through the most of it, fading to nothing before the ground so no hard line shows where it meets it
const BEAM_N=40,beamU={uK:{value:0},uCam:{value:new THREE.Vector3()}};
const beamMesh=(function(){const g=new THREE.CylinderGeometry(0.04,1,1,20,6,true);g.translate(0,-0.5,0);
  const m=new THREE.ShaderMaterial({uniforms:beamU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
    vertexShader:'uniform vec3 uCam;varying vec3 vN,vW;varying float vH;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0);vW=w.xyz;vH=-position.y;\n'+
      ' vN=normalize(mat3(modelMatrix*instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:'uniform float uK;uniform vec3 uCam;varying vec3 vN,vW;varying float vH;\n'+
      'void main(){vec3 v=normalize(uCam-vW);float e=pow(abs(dot(normalize(vN),v)),1.6),f=pow(1.0-vH,1.8)*smoothstep(0.0,0.12,vH),d=length(uCam-vW);\n'+
      ' gl_FragColor=vec4(vec3(1.0,0.86,0.66)*uK*e*f*smoothstep(150.0,60.0,d)*smoothstep(0.5,3.0,d),1.0);}'});
  const im=new THREE.InstancedMesh(g,m,BEAM_N);im.count=0;im.frustumCulled=false;im.visible=false;im.renderOrder=2;scene.add(im);return im})();
let beamOn=false,beamT=0;const beamQ=new THREE.Quaternion(),beamD=new THREE.Vector3(),beamDn=new THREE.Vector3(0,-1,0),beamM=new THREE.Matrix4(),beamS=new THREE.Vector3(),beamP=new THREE.Vector3();
function beamGfx(on){beamOn=!!on;if(!on)beamMesh.visible=false}
beamGfx(gfxCur.shafts);
function beamTick(lamp,ll,dt){
  const mist=0.3+0.7*ss(0.02,0.4,weather.r),k=lamp*mist*Math.min(1.5,ll)*(TU.lampBeam??1)*0.3;
  beamMesh.visible=beamOn&&k>0.002&&!renderer.xr.isPresenting;if(!beamMesh.visible)return;
  camera.getWorldPosition(beamU.uCam.value);beamU.uK.value=k;
  if((beamT-=dt)>0)return;beamT=0.5;const c=beamU.uCam.value,near=[];
  for(const L of propLamps){const d=(L.x-c.x)**2+(L.z-c.z)**2;if(d<22500&&L.dy<-0.3)near.push([d,L])}
  for(const l of FAM_LAMPS){const K=FAM_SPOT_K[l[3]],d=(l[0]-c.x)**2+(l[2]-c.z)**2;if(K&&d<22500&&K.d[1]<-0.3)near.push([d,{x:l[0],y:l[1]-0.15,z:l[2],dx:K.d[0],dy:K.d[1],dz:K.d[2],K}])}
  near.sort((a,b)=>a[0]-b[0]);let n=0;
  for(const [,L] of near){if(n>=BEAM_N)break;const gy=surfAt(L.x,L.z),up=L.y-gy;if(up<1.2)continue;
    beamD.set(L.dx,L.dy,L.dz).normalize();const h=Math.min(L.K.dist*0.8,up/Math.max(0.3,-beamD.y)*1.02),r=h*Math.tan(Math.min(1.2,L.K.ang)*0.42);
    beamQ.setFromUnitVectors(beamDn,beamD);beamM.compose(beamP.set(L.x,L.y,L.z),beamQ,beamS.set(r,h,r));beamMesh.setMatrixAt(n++,beamM)}
  beamMesh.count=n;beamMesh.instanceMatrix.needsUpdate=true}

// ---------- placing on foot: the block bar's What list sets these in front of you, like a block (blocks.js) ----------
// The thing faces you (Turn spins it an eighth of a turn), snaps to the block grid when the block snap does, and goes
// into the map's asset list (saved and synced as the editor's are), so the map editor can move it later. Lift picks up
// the nearest placed thing in front of you (not trees, and not what the editor locked).
let thTurn=0,thCol=0;const thP={x:0,z:0,y:0,yaw:0,ok:false,why:''};
const thGhostMat=new THREE.MeshBasicMaterial({color:0xf5c518,transparent:true,opacity:0.4,depthWrite:false,toneMapped:false});
const thGhost=new THREE.Mesh(propIMs.cone.geometry,thGhostMat);thGhost.visible=false;scene.add(thGhost);
// the spot just in front: under the bucket, in front of the worker, or where the dot meets the ground in first person
function thSpot(t){const P=PROPS[t];
  if(mode!=='walk')return [tip.x,tip.z];
  if(blkFP()){const r=blkRay();return [r.x,r.z]}
  const k=WK_R+Math.max(P.w,P.d)/2+0.3;return [wk.x+Math.sin(wk.yaw)*k,wk.z+Math.cos(wk.yaw)*k]}
function thAim(){const t=blkThing,P=PROPS[t];camera.getWorldDirection(blkV);
  let [x,z]=thSpot(t);const yaw=Math.round((Math.atan2(-blkV.x,-blkV.z)+thTurn)/(Math.PI/12))*Math.PI/12;
  if(blkLock==='grid'||blkLock==='gridblocks'){const g=blkGrid*IN;x=Math.round(x/g)*g;z=Math.round(z/g)*g}
  const p=thP,a={t,x,z,yaw,s:1};p.x=x;p.z=z;p.yaw=yaw;p.y=propY(a);p.ok=false;
  if(assets.filter(q=>q.t===t).length>=P.cap)p.why=say('thCap',{n:P.cap,what:P.n});
  else if(surfAt(x,z)<WATER+0.05)p.why=say('thWater');
  else if(P.solid&&mode==='walk'&&propHit(a,wk.x,wk.z)<1)p.why=say('thStand');
  else if(EX_C.some(lz=>blkCircleD(st,lz,{x,z,w:P.w,d:P.d})<EX_R+0.05))p.why='Too close to the excavator. Reach out farther.';
  else{p.ok=true;p.why=''}
  return p}
function thChanged(){assetsBuild();shpTreesRefresh();edSave()}
function thPlace(){if(mode!=='dig'&&mode!=='walk'){toast(say('blkWrongMode'));return}
  const p=thAim();if(!p.ok){toast(p.why);return}
  assets.push({t:blkThing,x:+p.x.toFixed(2),z:+p.z.toFixed(2),yaw:p.yaw,s:1,c:thCol});thChanged();started();
  toast(say('thSet',{what:PROPS[blkThing].n}),'good',1800)}
function thLift(){if(mode!=='dig'&&mode!=='walk'){toast(say('blkLiftMode'));return}
  const [fx,fz]=blkFP()?(r=>[r.x,r.z])(blkRay(TU.blkReach/FT)):mode==='walk'?[wk.x+Math.sin(wk.yaw)*(WK_R+0.6),wk.z+Math.cos(wk.yaw)*(WK_R+0.6)]:[tip.x,tip.z];
  let best=null,bd=1.6;for(const a of assets)if(PROPS[a.t]&&!a.hd){const d=propHit(a,fx,fz);if(d<bd){bd=d;best=a}}
  if(!best){toast(say('thNone'));return}
  if(best.lk){toast(say('thLocked'));return}
  assets.splice(assets.indexOf(best),1);thChanged();toast(say('thLifted',{what:PROPS[best.t].n}),'good',1600)}
function thTurnBy(){thTurn=(thTurn+Math.PI/4)%(Math.PI*2)}
// the outline of the thing where it will go, yellow, or red when it can't
function thTick(){const show=blkOn&&!!blkThing&&(mode==='dig'||mode==='walk')&&!bench.on;thGhost.visible=show;if(!show)return;
  const p=thAim();if(thGhost.geometry!==propIMs[blkThing].geometry)thGhost.geometry=propIMs[blkThing].geometry;
  thGhost.position.set(p.x,p.y+0.01,p.z);thGhost.rotation.y=p.yaw;thGhostMat.color.setHex(p.ok?0xf5c518:0xff5143)}
propsBuild();
