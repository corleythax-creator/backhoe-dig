// Corley's Island: the island tour test. Hands off: ☰ → Island tour test (or its first person run), or open the game with
// ?tourtest or ?tourfp (=low, medium, high or ultra for that Graphics setting). It plays a run the way a player does, through the left touch stick and Get in
// / Get out: starts on Dexter's Island on foot, walks to the four-wheeler and climbs on, drives it to the boat dock,
// climbs off, walks out along the dock into Dexter's boat and takes it right round the lake (under the Corley's–Family
// bridge, round Jessica's, along the town waterfront and marina, under the mainland bridge past the crane barge, round
// Dexter's and Corley's, up the north channel by the trestle and the hayfield) and back to Dexter's dock. At the town
// stop he walks the promenade, Main Street and the cross street, then to the bar and in at its door (tourBarPts).
// The results open with one summary line (cover, freezes, 1% low, average, the bar leg): the figure to compare versions by.
// Unlike the load tests the game runs just as in play (weather, sound, effects, auto resolution), so the numbers are what
// a player gets; only saving is held (syncHold) and the page reloads at the end to put the player's site back. For each
// leg it measures the frame rate, 1% low, worst frame, stutters (frames over 50 ms and over twice the leg's usual one),
// the main thread's time per frame (the game's code plus three.js handing the frame over: the CPU side) against the
// rest of each frame (the browser and graphics card), triangles and draw calls; over the run, long tasks, freezes with
// what was slow in them (bhtest.js's timing: bhtTimeOn, bhtNew), new shaders and textures, memory and script errors.
// The results show in the speed test's panel (digTestShow) with a text copy to paste.
// tourRun() plays it headless through the game's own frame without drawing, for the checks (the frame numbers mean
// nothing there):  NODE_PATH=$(npm root -g) node tools/play.js --eval "return tourRun()"
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

// stutter: a frame over this (s) and over twice the leg's median; freeze: a frame over BHT_HITCH (bhtest.js)
const TOUR_STUT=0.05;
// on Dexter's: the four-wheeler's road to the top of the bank by the dock, then on foot down to the dock and out along it
// (by the middle of the gap between the Jersey barriers' east end, -201, and the parked excavator twin, twins.js, at
// -195, 213: the straight line from -196, 228 ran its corner, and the owner's v508 run was stuck twice at -198, 216)
// Where the excavator twin stands comes from the player's save (the owner's v511 run found it across that gap), so the
// way is picked when the drive starts (east of the excavator first: the gap west of it is 11 ft): the first of these routes whose line stays 4 ft (1.2 m) clear of every solid and parked machine (the pickup stands at -186, 236)
const TOUR_ATVS=[[[-191.5,240],[-191.5,234.5],[-188,232],[-188,224],[-188,208],[-196,204],[-200,203]],[[-197,230],[-200,218],[-200,203]]];
function tourClear(pts,x,z,m,me){let px=x,pz=z;for(const [qx,qz] of pts){const n=Math.ceil(Math.hypot(qx-px,qz-pz)/0.5);
  for(let i=1;i<=n;i++){const sx=px+(qx-px)*i/n,sz=pz+(qz-pz)*i/n;
    for(const b of SOLIDS)if(!b.foot&&Math.abs(sx-b.x)<b.hx+m&&Math.abs(sz-b.z)<b.hz+m)return false
    for(const o of hvs){if(o===me)continue;const ex=sx-o.x,ez=sz-o.z,S=Math.sin(o.yaw||0),C=Math.cos(o.yaw||0);
      if(Math.abs(ex*S+ez*C)<o.K.len/2+m&&Math.abs(ex*C-ez*S)<o.K.wid/2+m)return false}}px=qx;pz=qz}return true}
function tourAtvRoute(h){return TOUR_ATVS.find(r=>tourClear(r,h.x,h.z,1.2,h))||TOUR_ATVS[0]}
let TOUR_ATV=TOUR_ATVS[0];const TOUR_DOCK=[[-200,193],[-200,186],[-200,178]];
// the town stop: the boat ties up beside the marina pier (clear of the town's own boat), and he walks ashore, along the
// boardwalk, up Main Street and back, along the cross street and down to the pier again
// (the berth: the pier's west side between the marina's own third and fourth boats, boats.js, 16 ft from each. Up to
// v495 it was the fourth boat's own berth: with a hull there no spot on the pier beside it was free, so he stepped out
// into the lake, 67, 539, and the run failed three checks from that one step: the climb out, the pier's first point
// out of reach, and "below the ground" while he waded under the deck. The promenade is walked down its
// middle, between the benches and the lamp posts: the old line to 6, 566 ran into the Salt & Line fish shack's wall at
// 21, 566, the "1 point out of reach")
const TOUR_MOOR=[[60,500],[64,526],[69.3,534.3]],TOUR_TOWN=[[72,550],[72,561],[40,560.5],[5,560.5],[0,580],[0,700],[0,652],[63,652],[63,600],[59,586],[58.5,561],[72,560],[72,556],[72,545],[71.6,536]];
// the bar leg (v493), walked from the start spot on Main Street before he goes back down to the pier: east to Harbor
// Light Brewing Co. (barlife.js BAR_ID), in at its street door, a few steps into the room and out again. It is where
// the owner's load reports froze 2 to 5 s in four versions, and the one building the tour goes into. Worked out from
// the building as it stands (its place comes from Building Forge): the door nearest the start spot, a point 16 ft
// outside it and one 11 ft inside. No leg where the building is not standing (a Graphics level without the Daylight town)
const TOUR_BARLEG='On foot: to the bar and inside',TOUR_TOWNLEG='On foot through town: Main Street';
// (v540) a night leg: the walk back up Main Street (from its far end, TOUR_TOWN's 6th point, to the cross street) is at
// 10 PM, the clock put back after, so every run measures the town's lamps (light per pixel) without a second run
const TOUR_NIGHTLEG='On foot through town: Main Street at night';
function tourBarPts(){try{const L=typeof bf!=='undefined'&&bf.lots.find(l=>l.id===BAR_ID&&l.b&&l.b.g.visible);if(!L)return [];
  const ds=(L.b.doors||[]).map(D=>D.d).filter(d=>d&&isFinite(d.x)&&isFinite(d.z));if(!ds.length)return [];
  const d=ds.reduce((a,b)=>Math.hypot(b.x-72,b.z-560)<Math.hypot(a.x-72,a.z-560)?b:a),cx=L.b.g.position.x,cz=L.b.g.position.z,l=Math.hypot(d.x-cx,d.z-cz)||1,ux=(d.x-cx)/l,uz=(d.z-cz)/l;
  const out=[d.x+ux*5,d.z+uz*5],inn=[d.x-ux*3.5,d.z-uz*3.5];return [out,[d.x,d.z],inn,[d.x,d.z],out]}catch(e){return []}}
// the town walk with the bar leg in it: after the loop is back at the start spot (TOUR_TOWN's 12th point)
function tourTownPts(){const bp=tourBarPts();if(!bp.length){tour.bar=null;return TOUR_TOWN}
  tour.bar={i0:12,i1:12+bp.length+1,p:bp};return TOUR_TOWN.slice(0,12).concat(bp,[TOUR_TOWN[11]],TOUR_TOWN.slice(12))}
// the boat's legs round the lake (x, z in m); the bridges are passed between their piers, never through a trestle
const TOUR_LEGS=[
  {n:"Out from Dexter's dock",p:[[-200,145],[-130,122]]},
  {n:"Under the Corley's–Family bridge",p:[[-40,120],[40,120]]},
  {n:"North of Jessica's Island",p:[[140,140],[300,170]]},
  {n:"East of Jessica's Island",p:[[320,320],[260,385]]},
  {n:'Town waterfront and marina',p:[[140,440],[105,470],[60,450]],town:1},
  {n:'Under the mainland bridge, past the crane barge',p:[[30,363],[-30,363],[-80,385]]},
  {n:"South and west of Dexter's",p:[[-200,410],[-330,330],[-330,170]]},
  {n:"West of Corley's",p:[[-300,20],[-160,-130]]},
  {n:'North channel: trestle and hayfield',p:[[-60,-200],[-150,-160]]},
  {n:"Back to Dexter's dock",p:[[-230,40],[-205,140]]}];
const tour={on:false,headless:false,ph:'',t:0,pt:0,checks:[],legs:{},leg:'',li:0,wi:0,atv:-1,moved:{x:0,z:0,t:0},stuck:0,stuckN:0,rec:0,
  prevNow:0,cpu:0,errs:[],lt:{n:0,ms:0,max:0},barT:0};
const tourFt=m=>Math.round(m/FT)+' ft',tourAng=a=>Math.atan2(Math.sin(a),Math.cos(a));
function tourCheck(name,ok,note){tour.checks.push({name,ok:!!ok,note:note||''})}
function tourGo(ph,leg){tour.ph=ph;tour.pt=0;tour.wi=0;tour.rec=0;tour.detour=null;tour.moved={x:1e9,z:1e9,t:tour.t};if(leg)tourLeg(leg)}
function tourLeg(n){tour.leg=n;if(!tour.legs[n])tour.legs[n]={name:n,ft:[],cpu:[],gpu:[],sys:{},tris:0,calls:0,k:0,t0:tour.t,t:0,stuck:0}}
// the left stick pushed the way (x, z) lies from the worker, turned into the camera's frame as a thumb would push it
// (walker.js moves along the camera's heading); returns the distance left
function tourWalkTo(x,z){tour.aim=[x,z];const dx=x-wk.x,dz=z-wk.z,d=Math.hypot(dx,dz);if(d<0.05)return d;
  const c=camMode==='cab'?wk.view:wk.view+orbitYaw,fx=Math.sin(c),fz=Math.cos(c),ux=dx/d,uz=dz/d,k=Math.min(1,0.35+d/1.5);
  SL.y=(ux*fx+uz*fz)*k;SL.x=(uz*fx-ux*fz)*k;return d}
// steers o (the four-wheeler or the boat: + steer turns right, so the yaw falls) at (x, z) and works the throttle: easing
// off for a sharp turn and in the last `slow` m. A machine that has made under 1.5 m in 3 s is stuck: it backs off for
// 2.5 s with the wheel over, and a leg counts its stucks
function tourDrive(o,x,z,slow,top){const dr=Math.hypot(x-o.x,z-o.z);
  // after backing off something, it goes round it: a point to one side first, then on to the target
  if(tour.detour){const [qx,qz]=tour.detour;if(Math.hypot(qx-o.x,qz-o.z)<6||dr<10)tour.detour=null;else{x=qx;z=qz}}
  tour.aim=[x,z];const dx=x-o.x,dz=z-o.z,d=Math.hypot(dx,dz),e=tourAng(Math.atan2(dx,dz)-o.yaw),Ts=turnSens||1;
  const m=tour.moved;if(Math.hypot(o.x-m.x,o.z-m.z)>1.5){m.x=o.x;m.z=o.z;m.t=tour.t}
  if(tour.rec>0){tour.rec-=tour.dt;SL.y=-0.8;SL.x=clamp(Math.sign(e||1)/Ts,-1,1);return dr}
  if(tour.t-m.t>3){tour.rec=2.5;m.t=tour.t;tour.stuckN++;const L=tour.legs[tour.leg];if(L)L.stuck++;(tour.stuckAt||(tour.stuckAt=[])).push([Math.round(o.x),Math.round(o.z),tour.leg]);
    if(dr>14){const b=Math.atan2(dx,dz),sd=tour.stuckN%2?1:-1;tour.detour=[o.x+Math.sin(b)*10+Math.cos(b)*18*sd,o.z+Math.cos(b)*10-Math.sin(b)*18*sd]}return dr}
  SL.x=clamp(-e*2.2/Ts,-1,1);SL.y=clamp((1-0.7*Math.min(1,Math.abs(e)/1.6))*Math.min(1,0.2+d/slow),0.2,1)*top;return dr}

// first person (tourStart(true)): the head looks round as a person's does. Most of the time the eyes are on the way
// ahead (where the thumb is taking him, a little down), and every few seconds they go to something worth a look nearby,
// a machine, a boat, a bridge, the crane barge, a house, the town, hold there a second or two and come back. A look is a
// quick turn that slows as it lands (a saccade and the head following), with a slight drift while it rests. It turns
// the head through fpTurn, as the mouse does, so the seat's limits hold; on foot the body turns with it (the stick is
// worked out from the view, so he still walks to where he's going). The picks come from a fixed seed so runs compare.
const TOUR_SEE=[["Corley's dig site",0,-5],['the family house',FAM_X,FAM_Z],["Jessica's cottage",JES_X,JES_Z],['the marina',72,530],
  ['the town',0,600],['the hayfield',40,-330]];
let tourSeed=1;const tourRnd=()=>(tourSeed=(tourSeed*1664525+1013904223)>>>0)/4294967296;
// what there is to look at: the places above, every bridge's middle, the machines, the boats on the lake and at the docks, the crane barge
function tourSights(){const S=TOUR_SEE.map(([n,x,z])=>({n,x,z,y:Math.max(WATER,baseHeight(x,z))+3}));
  for(const b of BRIDGES)if(!b.dock)S.push({n:'the bridge',x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,y:b.y+1});
  for(const h of hvs)S.push({n:'the '+h.K.n,x:h.x,z:h.z,y:h.y+1.3});
  for(const b of boats)if(b!==boats[3])S.push({n:b.n+' boat',x:b.x,z:b.z,y:b.y+1});
  for(const o of lakeBoats)if(!o.run||o.out)S.push({n:'a boat on the lake',x:o.x,z:o.z,y:WATER+1.5});
  const p=crnBarge.position;S.push({n:'the crane barge',x:p.x,z:p.z,y:p.y+8});return S}
// the eye: where it is, which way the seat faces (world yaw) and how far the seat's own view tips down
function tourEye(){if(mode==='walk')return {x:wk.x,y:wk.y+WK_H,z:wk.z,yaw:0,p0:0,walk:true};
  const o=mode==='boat'?btCur():hvCur(),E=mode==='boat'?[0,1.62,-0.47,0,-1.5,8]:(o.eye||o.K.eye);
  return {x:o.x,y:o.y+E[1],z:o.z,yaw:o.yaw+Math.atan2(E[3],E[5]),p0:Math.atan2(E[4],Math.hypot(E[3],E[5])),walk:false}}
function tourLook(dt){const L=tour.look,E=tourEye(),lim=E.walk?Math.PI:1.25;L.t-=dt;
  // climbing in or out sets the view straight (setMode): the head starts again from rest
  if(L.m!==mode){L.m=mode;L.vy=L.vp=0;L.ay=undefined}
  const head=E.walk?wk.view:E.yaw;
  if(L.t<=0){
    // after a glance always back to the way ahead; from ahead, now and then a glance if there is something worth it
    // within a comfortable turn of the head
    let pick=null;if(L.ahead){const near=tourSights().filter(s=>{const d=Math.hypot(s.x-E.x,s.z-E.z),r=E.walk?[5,80]:[25,260];
        return d>r[0]&&d<r[1]&&(L.seen[s.n+Math.round(s.x)]||-99)<tour.t-30&&Math.abs(tourAng(Math.atan2(s.x-E.x,s.z-E.z)-head))<(E.walk?1.6:1.2)});
      if(near.length&&tourRnd()<0.45)pick=near[Math.floor(tourRnd()*near.length)]}
    if(pick){L.sight=pick;L.ahead=false;L.t=2+tourRnd()*2;L.seen[pick.n+Math.round(pick.x)]=tour.t;L.n++;L.names.add(pick.n)}
    else{L.sight=null;L.ahead=true;L.t=4+tourRnd()*5;L.dn=-0.06-tourRnd()*0.06;L.side=(tourRnd()-0.5)*0.2}}
  // the way ahead, eased so it never jumps when the next waypoint comes up: on foot where he is walking to (held while
  // he is nearly there), in a seat the machine's heading leaning a little into the turn
  const a=tour.aim,ad=a?Math.hypot(a[0]-E.x,a[1]-E.z):0;let raw;
  if(E.walk)raw=a&&ad>2.5?Math.atan2(a[0]-E.x,a[1]-E.z):(L.ay!==undefined?L.ay:wk.view);
  else raw=E.yaw+(a&&ad>3?clamp(tourAng(Math.atan2(a[0]-E.x,a[1]-E.z)-E.yaw),-0.5,0.5)*0.5:0);
  if(L.ay===undefined)L.ay=raw;else L.ay+=tourAng(raw-L.ay)*(1-Math.exp(-dt*1.2));
  // where the eyes want to be (world yaw, pitch)
  let ty,tp;const S=L.sight;
  if(S){ty=Math.atan2(S.x-E.x,S.z-E.z);tp=clamp(Math.atan2(S.y-E.y,Math.hypot(S.x-E.x,S.z-E.z)),-0.4,0.35)}
  else{ty=L.ay+(L.side||0);tp=L.dn||-0.08}
  // a very slow drift while resting, so the view is never frozen still
  ty+=Math.sin(tour.t*0.31)*0.012;tp+=Math.sin(tour.t*0.23)*0.008;
  // the head as a critically damped spring with an acceleration and a speed limit: a look starts gently, peaks at about
  // 1 rad/s and settles without overshoot (a person's head with the eyes leading), never a snap
  const W=2.4,AM=2.2,VM=1.0;
  const sp=(err,v)=>{const acc=clamp(W*W*err-2*W*v,-AM,AM);return clamp(v+acc*dt,-VM,VM)};
  if(E.walk){L.vy=sp(tourAng(ty-wk.view),L.vy||0);L.vp=sp(clamp(tp,-0.9,0.7)-fpl.pitch,L.vp||0);
    fpTurn(-L.vy*dt,-L.vp*dt)}
  else{const want=clamp(tourAng(ty-E.yaw),-lim,lim);L.vy=sp(want-fpl.yaw,L.vy||0);L.vp=sp(clamp(tp-E.p0,-0.8,0.7)-fpl.pitch,L.vp||0);
    fpTurn(-L.vy*dt,-L.vp*dt);L.max=Math.max(L.max,Math.abs(fpl.yaw))}
  L.vmax=Math.max(L.vmax||0,Math.abs(L.vy))}

// the conditions a run can add (the start card's Tour row, saved on this device; or the address: &rain &night &laps=2)
const tourOpt={rain:false,night:false,laps:1};try{Object.assign(tourOpt,JSON.parse(localStorage.getItem('bhd_tourOpt')||'{}'))}catch(e){}
// more of the game's work timed for the tour's freeze and cost reports (bhtest.js times the rest; missing ones are skipped)
const TOUR_TIMED={propLampTick:'Street lamps',beamTick:'Lamp beams',stBakeTick:'Street in the shop windows (still)',stBakeDraw:'Street in the shop windows, made',bfLightTick:'Building lights',lndTick:'Light pools',dnLightsTick:'Machine lights',dnHeadPlace:'Headlights',dnUI:'Clock',dnSave:'Saving the time',mapsTick:'Minimap',mdlTick:'Detailed models',jesTick:"Jessica's Island",particlesTick:'Particles',dustTick:'Dust',lakeBoatsTick:'Boats on the lake',
  crnTick:'The crane',famTick:'Family Island',wkMdlPose:'The worker\'s pose',grimeTick:'Grime',plantTick:'Planted trees',daynightTick:'Time of day',stormTick:'Storms',ambienceTick:'Ambience',tfTick:'Townsfolk',dnTick:'Time of day',skyLutTick:'Sky colours',skyEnvUpdate:"The sky's reflection, caught again",clVolTick:'Clouds',lightning:'Lightning',rsTick:'Rain splashes',wsTick:'Rain on the windscreens',wetTick:'Wet surfaces and puddles',dripTick:'Drips off the roofs',rainSim:'Soil water',rainTexUpdate:'The wet ground map',rcRender:"The rain's shelter map, drawn",rcRead:"The rain's shelter map, read back",rcReadDone:'Roof edges found for the drips',seasonTick:'Seasons',isleTick:'The calendar and the fuel stop',roomLightsTick:'Room lights',windTick:'Wind',birdsTick:'Birds',leafTick:'Leaves',litterTick:'Litter',printsTick:'Footprints',smkTick:'Smoke',petsTick:'Pets',townTick:'The town',trainTick:'The train',marinaTick:'The marina',lakeTick:'The lake',lawnsTick:'Lawns',turfLod:'Lawn grass detail',brushLod:'Undergrowth detail',contactTick:'Contact shadows',critTick:'Wildlife',crTick:'Crashes',pbTick:'Things picked up',twinTick:'The twins',siteTick:'Saving',talkTick:'Townsfolk talk',barTick:'The bar',ltOtherTick:'Lamps',shGateTick:'The shader gate',gfxFrame:'Graphics housekeeping',mtnTick:'Mountains',pebTick:'Pebbles',trimTick:'The trimmer',washTick:'Washing',stlTick:'Street lights',slpTick:'Slopes',packTick:'Packs',ctxTick:'Hints',bogTick:'Bogging down',matPbrSync:'Material relief',punchTick:'Punches',gunTick:'The rifle',holTick:'Holidays',snowTick:'Snow',frostTick:'Frost',
  roTick:'Townsfolk finding ways',mnrTick:'Townsfolk manners',dogsTick:'Dogs',carLightsTick:'Car lights',bounceTick:'Light bounced off the ground',rtTick:'Town routines and rounds'};
// (v572) parts timed inside another timed part (child: parent): a frame's times are made each part's own (tourSample), so a
// freeze or a slow frame is named by the innermost part and the sum is not counted twice
const TOUR_IN={propLampTick:'dnTick',beamTick:'dnTick',stBakeTick:'dnTick',bfLightTick:'dnTick',lndTick:'dnTick',dnLightsTick:'dnTick',dnHeadPlace:'dnTick',dnUI:'dnTick',dnSave:'dnTick',skyLutTick:'dnTick',skyEnvUpdate:'dnTick',dnTick:'rainTick',clVolTick:'stormTick',lightning:'stormTick',stormTick:'rainTick',rsTick:'rainTick',wsTick:'rainTick',wetTick:'rainTick',dripTick:'rainTick',
  rainSim:'rainTick',rainTexUpdate:'rainTick',rcRender:'rainCover',rcRead:'rainCover',
  roTick:'talkTick',mnrTick:'tfTick',bounceTick:'postRender'};
// where the player is: on foot, in the boat or on the machine
const tourPos=()=>mode==='walk'?wk:mode==='boat'?btCur():mode==='heavy'?hvCur():wk;

function tourStart(fp,opt){
  if(tour.on||bench.on||edOn)return;opt=Object.assign({},tourOpt,opt||{});
  tour.fp=!!fp;tour.opt=opt;tourSeed=1;tour.look={t:0,sight:null,ahead:true,seen:{},n:0,names:new Set(),max:0};tour.aim=null;
  // the boat's legs, once round or twice (lap 2 shows whether the device slows as it warms up, and whether memory grows)
  tour.route=[];for(let l=0;l<Math.max(1,Math.min(3,opt.laps|0||1));l++)for(const L of (opt.part==='town'?TOUR_LEGS.filter(x=>x.town):TOUR_LEGS))tour.route.push(Object.assign({},L,{n:(l?`Lap ${l+1} · `:'')+L.n,lap:l,town:L.town&&!l&&opt.part!=='lake'}));
  // whatever the player did last is saved first; nothing is saved from here until the page reloads. The clock is the
  // one setting the conditions write straight to storage (night): kept here and put back on the way out
  siteSaveAll();window.syncHold=true;try{tour.keepClock=localStorage.getItem('bhd_clock')}catch(e){}
  help.hidden=true;showMenu(false);toggleMap(false);$('#bench').hidden=true;$('#benchBar').hidden=false;
  Object.assign(tour,{on:true,ph:'start',t:0,pt:0,dt:0,checks:[],legs:{},leg:'',li:0,wi:0,stuckN:0,rec:0,prevNow:0,errs:[],lt:{n:0,ms:0,max:0},barT:0,
    pr:[renderer.getPixelRatio(),renderer.getPixelRatio()],mem0:Object.assign({},renderer.info.memory),progs0:(renderer.info.programs||[]).length,
    heap:performance.memory?[performance.memory.usedJSHeapSize,performance.memory.usedJSHeapSize]:null,
    cnt:{n:0,under:0,fell:0,sank:0,mute:0,snd:0},path:[],pathT:0,slow:[],loaf:[],laps:[],bat:null,bat0:null,walkM:null,stuckAt:[],hidMs:0,hidAt:0,hidSkip:false,readyT:0,spot:null,nt:null,slowBy:{},slowN:0,heap0:0,triT:0});
  if(opt.rain)setWeather('rain');if(opt.night)dnSet(22*60);
  // the four-wheeler and Dexter's boat back where they live, whatever the player did with them
  tour.atv=hvs.findIndex(h=>h.k==='atv'&&Math.hypot(h.K.x-DEX_X,h.K.z-DEX_Z)<100);const h=hvs[tour.atv];
  if(h){Object.assign(h,{x:h.K.x,z:h.K.z,yaw:h.K.yaw,v:0,w:0,steer:0});hvGround(h,1);hvPose(h)}
  const b=boats[3];Object.assign(b,{x:b.home.x,z:b.home.z,yaw:b.home.yaw,v:0});
  Object.assign(BHT_TIMED,TOUR_TIMED);bhtTimeOn();bht.lastNow=0;
  // first the game gets everything ready that it can (warmIdle, main.js: shaders and textures, the detailed machines
  // loading in), so the run measures playing, not loading; how long that took is reported on its own
  tour.ph='ready';if(tour.headless)tourBegin();
  if(!tour.headless){
    tour.onErr=e=>tour.errs.push(String(e.message||e.reason||e.type).slice(0,200));addEventListener('error',tour.onErr);addEventListener('unhandledrejection',tour.onErr);
    try{tour.obs=new PerformanceObserver(l=>{for(const e of l.getEntries()){tour.lt.n++;tour.lt.ms+=e.duration;tour.lt.max=Math.max(tour.lt.max,e.duration)}});tour.obs.observe({type:'longtask'})}catch(e){tour.obs=null}
    // Chrome's long animation frame reports name the scripts that ran in a slow frame, even between the game's frames
    // (a model or texture finishing loading, a timer): the freeze report says what they were
    try{tour.lo=new PerformanceObserver(l=>{for(const e of l.getEntries()){if(e.duration<200||tour.loaf.length>=30||tour.ph==='ready'||tour.hidSkip||document.hidden)continue;
        tour.loaf.push({ms:Math.round(e.duration),leg:tour.leg,block:Math.round(e.blockingDuration||0),scripts:(e.scripts||[]).slice().sort((a,b)=>b.duration-a.duration).slice(0,3).map(sc=>({
          n:sc.sourceFunctionName||sc.invoker||sc.invokerType||'script',f:String(sc.sourceURL||'').split('/').pop().split('?')[0],ms:Math.round(sc.duration)}))})}});tour.lo.observe({type:'long-animation-frame'})}catch(e){tour.lo=null}
    // time with the window hidden (another tab or app in front) isn't play: the browser stops drawing, so it's left out
    document.addEventListener('visibilitychange',()=>{if(!tour.on)return;if(document.hidden)tour.hidAt=performance.now();else if(tour.hidAt){tour.hidMs+=performance.now()-tour.hidAt;tour.hidAt=0;tour.hidSkip=true}});
    try{if(navigator.getBattery)navigator.getBattery().then(B=>{tour.bat=B;tour.bat0=B.level}).catch(()=>{})}catch(e){}
    // the graphics card's own time for each frame (WebGL timer queries, where the browser offers them): read back a few
    // frames later and put down to the leg it was drawn in
    try{const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      // (v561) the frame's time on the card in its parts, one query after another (only one can run at a time): the
      // sun's shadows, the view, the screen effects (from Steady edges on) and the rest (clouds, the passes before)
      if(ext&&!tour.gq){tour.gq={gl,ext,free:[],busy:[],fr:null,q:null,part:''};const pr=postRender,sm=renderer.shadowMap,sr=sm.render,tr=taaResolve;
        postRender=function(){const G=tour.gq;G.fr=null;if(tour.on&&G.busy.length<24){G.fr={leg:tour.leg,n:0,got:0,sum:0,p:{},closed:false,bad:false};tourGpuCut('other')}
          try{return pr.apply(this,arguments)}finally{if(G.fr){tourGpuCut(null);G.fr.closed=true;G.fr=null}}};
        sm.render=function(lights){const G=tour.gq,on=!!(G&&G.fr&&lights&&lights.length&&(sm.autoUpdate||sm.needsUpdate)),was=on?G.part:'';if(on)tourGpuCut('shadows');
          try{return sr.apply(this,arguments)}finally{if(on)tourGpuCut(was==='other'||was==='shadows'?'view':was)}};
        taaResolve=function(){if(tour.gq&&tour.gq.fr)tourGpuCut('steady edges');return tr.apply(this,arguments)}}}catch(e){tour.gq=null}
    // the game's frame, timed: how long the main thread spends on it (frame() sets last to now when it runs)
    renderer.setAnimationLoop(now=>{const t=performance.now();frame(now);if(last===now){tour.cpu=performance.now()-t;tourSample(now)}})}}

// the run proper: on foot on Dexter's Island
// (what the report counts as made during the tour, and its long tasks, start here: a tour started as the cover lifts
// waited above while the world finished loading, and the owner's v590 to v592 evening runs counted that loading as the
// tour's: 5,000 meshes, 20 to 33 shaders and 100 long tasks that hands-off runs, started a minute later, never showed)
function tourBegin(){tour.readyT=tour.pt;tour.mem0=Object.assign({},renderer.info.memory);tour.progs0=(renderer.info.programs||[]).length;tour.lt={n:0,ms:0,max:0};
  // every shader made once the tour is under way, with its leg and second: one built in play can stall the PC's card
  // for seconds with no game code running (the v586 and v594 tours' stalls on the ride to the dock had nothing new drawn)
  tour.newP=[];{const P=renderer.info.programs;if(P&&!P.tourHook){P.tourHook=1;const push=P.push;
    // (whether a shader is built ahead is known by a flag set round the renderer's own compile calls: the call stack,
    // read before, is cut off at ten frames, so a thing deep in a group, a boat in its LOD, was told as first drawn)
    for(const k of ['compile','compileAsync']){const f=renderer[k];if(typeof f==='function')renderer[k]=function(){tour.inC=(tour.inC||0)+1;try{return f.apply(this,arguments)}finally{tour.inC--}}}
    P.push=function(...a){if(tour.on&&tour.newP)for(const q of a){const L=tour.newP,i=L.length,bg=tour.inC>0;L.push(`${tour.leg||'start'} @${Math.round(tour.t)} s: ${q.type||''} ${q.name||''}`.trim()+(bg?' (built ahead, in the background)':' (built as it was first drawn)'));setTimeout(()=>{if(tour.newP===L)L[i]+=tourProgWho(q)},1200)}return push.apply(this,a)}}}
  tourPlace();orbitYaw=0;orbitPitch=0.32;tour.t=0;tour.pt=0;const P=tour.opt.part;
  if(P==='town'){tourGo('tmoor','Tying up at the marina');return}
  if(P==='lake'){tourGo('boat',tour.route[0].n);return}
  tour.ph='start';tourLeg("Starting on Dexter's Island")}
// where the run starts: on foot on Dexter's, or (the quick tests) in Dexter's boat at its dock (lake) or off the marina (town)
const TOUR_PARTS={dexter:"Quick test: Dexter's Island",town:'Quick test: town',lake:'Quick test: the lake'};
function tourPlace(){startOn('dexter','foot');camSet(tour.fp?'cab':'chase');const P=tour.opt.part;if(P!=='town'&&P!=='lake')return;
  const b=boats[3];if(P==='town')Object.assign(b,{x:60,z:470,yaw:0,v:0});else Object.assign(b,{x:b.home.x,z:b.home.z,yaw:b.home.yaw,v:0});
  wk.x=b.x;wk.z=b.z;if(mode!=='boat')seatToggle()}
// walking to a point, giving it up if he makes no headway for 5 s (something in the way); true once there or given up
function tourWalkOn(x,z,near){const d=tourWalkTo(x,z),m=tour.walkM||(tour.walkM={x:wk.x,z:wk.z,t:tour.t});
  if(Math.hypot(wk.x-m.x,wk.z-m.z)>1){m.x=wk.x;m.z=wk.z;m.t=tour.t}
  if(d<(near||0.8)){tour.walkM=null;return true}
  if(tour.t-m.t>5){tour.walkM=null;tour.walkSkip=(tour.walkSkip||0)+1;(tour.walkMiss||(tour.walkMiss=[])).push(`${Math.round(x)}, ${Math.round(z)} (stopped at ${Math.round(wk.x)}, ${Math.round(wk.z)})`);return true}return false}

// each frame, before the inputs are read (main.js): what the thumb does now
function tourStep(dt){if(!tour.on)return;tour.t+=dt;tour.pt+=dt;tour.dt=dt;SL.x=SL.y=0;const ph=tour.ph;
  // (and for the loading cover to lift, v494, 4 minutes at most: started behind it, the run was timed while the game was
  // still loading, its freezes and new shaders the loading's own: 232 new shaders in the owner's v493 run)
  // (then, untimed, at the start on Dexter's: v508's run began the moment it got there, and its first steps were timed
  // while the detailed models round it (the lake boats, Dexter's machines, the placed things) came in and were first
  // drawn: a 100 ms frame on the walk to the four-wheeler. A player starting there has the start card's look round
  // (spotWarm, controls.js), so the run now waits for those models (mdlBusy), the pictures still to send and the shaders
  // being built, then looks round the same way)
  if(ph==='ready'){const S=tour.spot;
    if(!S){if(LOADP.done&&warmIdle()&&tour.pt>1||tour.pt>(LOADP.done?45:240)){if(!LOADP.done){tourBegin();return}
        tour.spot={t:tour.t,ok:0,still:0};tourPlace()}return}
    if(S.ok===2){tourBegin();return}
    if(S.ok===0){S.still=mdlBusy()||shGate.busy||gpuQ.length?0:S.still+dt;if(S.still>1.5||tour.t-S.t>25){S.ok=1;spotWarm(()=>{S.ok=2})}}
    return}
  if(ph==='start'){if(tour.pt>2.5){
      tourCheck("Started on Dexter's Island on foot",mode==='walk'&&!wk.inside&&Math.hypot(wk.x-DEX_X,wk.z-DEX_Z)<70,`at ${Math.round(wk.x)}, ${Math.round(wk.z)}`);
      tourCheck('The four-wheeler is on Dexter\'s Island',tour.atv>=0,tour.atv>=0?'hv'+tour.atv:'not found');
      if(tour.atv<0)tourGo('done');else tourGo('walk','On foot to the four-wheeler')}}
  else if(ph==='walk'){const h=hvs[tour.atv],k='hv'+tour.atv;tourWalkTo(h.x,h.z);
    if(wkNear()===k){seatToggle();tourCheck('Walked to the four-wheeler and got on',mode==='heavy'&&wk.inside===k,`${tour.pt.toFixed(1)} s on foot`);
      if(mode==='heavy'){TOUR_ATV=tourAtvRoute(h);tourGo('atv','Four-wheeler to the dock')}else tourGo('done')}
    else if(tour.pt>40){tourCheck('Walked to the four-wheeler and got on',false,`not in reach after 40 s, ${tourFt(Math.hypot(h.x-wk.x,h.z-wk.z))} away`);tourGo('done')}}
  else if(ph==='atv'){const h=hvs[tour.atv],[x,z]=TOUR_ATV[tour.wi],last=tour.wi===TOUR_ATV.length-1,d=tourDrive(h,x,z,last?8:4,0.8);
    if(d<(last?2.5:4)){if(last){tourCheck('Drove the four-wheeler to the dock',true,`${tour.pt.toFixed(1)} s`);tourGo('atvOff')}else tour.wi++}
    else if(tour.pt>60){tourCheck('Drove the four-wheeler to the dock',false,`${tourFt(d)} short after 60 s`);tourGo('atvOff')}}
  else if(ph==='atvOff'){const h=hvs[tour.atv];if(h.v>0.3)SL.y=-0.5;
    if(Math.abs(h.v)<0.2&&tour.pt>0.5||tour.pt>4){seatToggle();tourCheck('Climbed off the four-wheeler',mode==='walk'&&!wk.inside,`${tour.pt.toFixed(1)} s to stop`);
      if(mode==='walk'){
        // he steps round the parked four-wheeler first: to whichever side of it he is on, 2.8 m off the line from it to the dock
        const [tx,tz]=TOUR_DOCK[0],dx=tx-h.x,dz=tz-h.z,L=Math.hypot(dx,dz)||1,nx=-dz/L,nz=dx/L,sd=(wk.x-h.x)*nx+(wk.z-h.z)*nz<0?-1:1;
        tour.pre=[h.x+nx*2.8*sd+dx/L*1.5,h.z+nz*2.8*sd+dz/L*1.5];tourGo('dock','On foot along the dock')}else tourGo('done')}}
  else if(ph==='dock'){const b=boats[3];
    if(tour.pre){if(tourWalkTo(tour.pre[0],tour.pre[1])<0.8||tour.pt>8)tour.pre=null}else if(tour.wi<TOUR_DOCK.length){const [x,z]=TOUR_DOCK[tour.wi];if(tourWalkTo(x,z)<0.8)tour.wi++}else tourWalkTo(b.x,b.z);
    if(wkNear()==='boat3'){seatToggle();tourCheck("Walked out along the dock and got in Dexter's boat",mode==='boat'&&wk.inside==='boat3',`${tour.pt.toFixed(1)} s on foot`);
      if(mode==='boat'&&tour.opt.part!=='dexter')tourGo('boat',tour.route[0].n);else tourGo('done')}
    else if(tour.pt>45){tourCheck("Walked out along the dock and got in Dexter's boat",false,`not in reach after 45 s, at ${Math.round(wk.x)}, ${Math.round(wk.z)}`);tourGo('done')}}
  else if(ph==='boat'){const b=boats[3],L=tour.route[tour.li],[x,z]=L.p[tour.wi],end=tour.li===tour.route.length-1&&tour.wi===L.p.length-1;
    const d=tourDrive(b,x,z,end?30:12,1),Lg=tour.legs[L.n];
    // a waypoint the boat can't make in 70 s is passed over (a fail for that leg) so one snag doesn't end the run
    const skip=tour.pt>70;if(d<(end?8:16)||skip){if(skip)Lg.skip=(Lg.skip||0)+1;tour.pt=0;
      if(++tour.wi>=L.p.length){Lg.t=tour.t-Lg.t0;tourCheck(`Boat: ${L.n}`,!Lg.skip,`${Lg.t.toFixed(0)} s${Lg.stuck?`, stuck ${Lg.stuck}×`:''}${Lg.skip?`, ${Lg.skip} waypoint${Lg.skip>1?'s':''} missed`:''}`);
        const nx=tour.route[tour.li+1];if(nx&&nx.lap!==L.lap)tourLap();
        if(L.town){tourGo('tmoor','Tying up at the marina');return}
        if(++tour.li>=tour.route.length){tourGo('moor','Mooring');return}tour.wi=0;tourLeg(tour.route[tour.li].n)}}}
  // the town stop: up beside the marina pier slowly, out onto the pier, the walk, and back into the boat
  else if(ph==='tmoor'){const b=boats[3],[x,z]=TOUR_MOOR[tour.wi],last=tour.wi===TOUR_MOOR.length-1,d=tourDrive(b,x,z,last?14:10,last?0.6:0.8);
    if(d<(last?2:6)){if(!last)tour.wi++;else{tour.ph='tstop';tour.pt=0}}
    else if(tour.pt>60){tourCheck('Tied up at the marina',false,`${tourFt(d)} short after 60 s`);tour.ph='tstop';tour.pt=0}}
  else if(ph==='tstop'){const b=boats[3];if(b.v>0.2)SL.y=-0.5;
    if(Math.abs(b.v)<0.25&&tour.pt>0.5||tour.pt>5){seatToggle();tourCheck('Tied up at the marina and climbed out onto the pier',mode==='walk'&&!wk.inside&&wk.y>WATER+0.5,`at ${Math.round(wk.x)}, ${Math.round(wk.z)}`);
      tour.walkSkip=0;tour.walkMiss=[];tour.walkM=null;tour.townPts=tourTownPts();tourGo('town',TOUR_TOWNLEG);
      if(!tour.bar)tourCheck('The bar leg',true,'left out: Harbor Light Brewing Co. is not standing on this run (a Graphics level without the Daylight town, or it had not come in yet)')}}
  else if(ph==='town'){const b=boats[3],P=tour.townPts||TOUR_TOWN,B=tour.bar;
    // (the bar leg is timed as a leg of its own, and checked: he got to the point inside, and no point was out of reach)
    if(B&&tour.wi===B.i0&&tour.leg!==TOUR_BARLEG){B.sk=tour.walkSkip||0;B.t=tour.pt;tourLeg(TOUR_BARLEG)}
    if(B&&tour.wi===B.i0+3&&B.in===undefined)B.in=Math.hypot(wk.x-B.p[2][0],wk.z-B.p[2][1])<2.5;
    if(B&&tour.wi===B.i1&&tour.leg===TOUR_BARLEG){const sk=(tour.walkSkip||0)-B.sk;
      tourCheck('Walked to the bar, in at its door and out again',!!B.in&&!sk,`${(tour.pt-B.t).toFixed(0)} s${B.in?'':', did not get inside'}${sk?`, ${sk} point${sk>1?'s':''} out of reach`:''}`);tourLeg(TOUR_TOWNLEG)}
    if(!tour.opt.night){if(tour.wi===6&&!tour.nt){tour.nt={min:dnMin(dn.t)};dnSet(22*60);tour.hidSkip=true;tourLeg(TOUR_NIGHTLEG)}
      else if(tour.wi===7&&tour.nt&&!tour.nt.done){tour.nt.done=1;dnSet(tour.nt.min);tour.hidSkip=true;tourLeg(TOUR_TOWNLEG)}}
    if(tour.wi<P.length){const [x,z]=P[tour.wi];if(tourWalkOn(x,z,1.2))tour.wi++}else tourWalkTo(b.x,b.z);
    if(tour.wi>=P.length&&wkNear()==='boat3'){seatToggle();const sk=tour.walkSkip||0;
      tourCheck('Walked through town (promenade, Main Street, the cross street) and back into the boat',mode==='boat'&&!sk,`${tour.pt.toFixed(0)} s on foot${sk?`, ${sk} point${sk>1?'s':''} out of reach: ${(tour.walkMiss||[]).join('; ')}`:''}`);
      if(mode!=='boat'||tour.opt.part==='town'){tourGo('done');return}
      if(++tour.li>=tour.route.length){tourGo('moor','Mooring');return}
      // out the way it came in, clear of the pier and the town's boat, before the next leg
      const nx=tour.route[tour.li];tour.route[tour.li]=Object.assign({},nx,{p:[[64,528],[58,495],...nx.p]});tourGo('boat',nx.n);tour.rec=3.5}
    else if(tour.pt>240){tourCheck('Walked through town (promenade, Main Street, the cross street) and back into the boat',false,`still at ${Math.round(wk.x)}, ${Math.round(wk.z)} after 4 min`);tourGo('done')}}
  else if(ph==='moor'){const b=boats[3];if(b.v>0.3)SL.y=-0.6;
    if(Math.abs(b.v)<0.3||tour.pt>6){if(tour.fp){const L=tour.look;tourCheck('Looked round in first person',L.n>=6&&L.names.size>=4&&(L.vmax||0)<=1.01,`${L.n} glances at ${L.names.size} different things (${[...L.names].slice(0,8).join(', ')}), the head turned up to ${Math.round(L.max*180/Math.PI)}° from the seat, never faster than ${Math.round((L.vmax||0)*180/Math.PI)}°/s`)}
      const C=tour.cnt;
      tourCheck('The camera stayed out of the water',C.under<=Math.max(2,C.n*0.002),C.under?`under the surface in ${C.under} of ${C.n} frames`:'never under the surface');
      tourCheck('Nothing fell through the ground',!C.fell,C.fell?`below the ground in ${C.fell} frames`:'the worker and the four-wheeler stayed on top');
      tourCheck('The boat stayed afloat',!C.sank,C.sank?`under water in ${C.sank} frames`:'always on the surface');
      if(C.snd)tourCheck('The sound kept playing',C.mute<=Math.max(30,C.snd*0.005),C.mute?`the sound was stopped in ${C.mute} of ${C.snd} frames`:'running all the way');
      tourCheck("Back at Dexter's dock",Math.hypot(b.x-b.home.x,b.z-b.home.z)<60,`${tourFt(Math.hypot(b.x-b.home.x,b.z-b.home.z))} from where it was tied up`);tourLap();tourGo('done')}}
  else if(ph==='done'){if(!tour.headless&&tour.pt>0.2)tourEnd()}
  // what should never happen, counted each frame: the camera under the water, the worker or the machine below the ground,
  // the boat under, the sound stopped while it is switched on
  if(ph!=='start'&&ph!=='done'&&ph!=='ready'){const C=tour.cnt,c=camera.position;C.n++;
    if(c.y<lakeY(c.x,c.z)-0.05&&!(mode==='walk'&&wk.swim))C.under++;
    // (the ground within a step of his feet, as he stands on it: measured against the top surface, he was "below the
    // ground" for every frame under the brewery's upper floor, 23 ft up: 111 frames in the owner's v496 run)
    if(mode==='walk'&&!wk.inside&&!wk.swim&&wk.y<surfAt(wk.x,wk.z,wk.y+WK_STEP)-1)C.fell++;
    if(mode==='heavy'){const h=hvCur();if(h.y<surfAt(h.x,h.z)-1)C.fell++}
    if(mode==='boat'&&btCur().y<WATER-0.8)C.sank++;
    if(sndCfg.on&&actx&&!document.hidden){C.snd++;if(actx.state!=='running')C.mute++}}
  if(tour.fp&&tour.on&&ph!=='start'&&ph!=='done'&&camMode==='cab')tourLook(dt);
  // (v591, owner) the chase camera turns steadily all the way round the worker, machine or boat, a turn every
  // TOUR_SPIN s, so each leg is measured looking every way and runs compare fairly (one pointed down Main Street to the
  // lake at night drew 1,203 calls where others drew 700); &still keeps it fixed behind, as runs before v591 were
  if(!tour.fp&&!tour.opt.still&&tour.on&&ph!=='start'&&ph!=='done'&&ph!=='ready'&&camMode==='chase')orbitYaw=tourAng(tour.t*2*Math.PI/TOUR_SPIN)}
const TOUR_SPIN=40;
// the end of a lap: memory then, for the lap-to-lap check
function tourLap(){const m=renderer.info.memory;tour.laps.push({t:tour.t,heap:performance.memory?performance.memory.usedJSHeapSize:0,geo:m.geometries,tex:m.textures})}

// the graphics card's times that are back: each to its leg (none while the card's clock jumped: disjoint)
// (v576) the parts of a frame's time on the card, in the order shown: the screen effects each on their own (post.js postCut)
const TOUR_GP=['shadows','view','steady edges','reflections copy','soft shade','glow','final picture','other'];
function tourGpuCut(part){const G=tour.gq;if(!G||!G.fr)return;const {gl,ext}=G;if(G.q){gl.endQuery(ext.TIME_ELAPSED_EXT);G.busy.push({q:G.q,fr:G.fr,part:G.part});G.fr.n++;G.q=null}
  if(part){G.q=G.free.pop()||gl.createQuery();G.part=part;gl.beginQuery(ext.TIME_ELAPSED_EXT,G.q)}}
function tourGpuPoll(){const G=tour.gq;if(!G)return;const {gl,ext}=G;let dis=false;try{dis=gl.getParameter(ext.GPU_DISJOINT_EXT)}catch(e){}
  while(G.busy.length){const b=G.busy[0];if(!gl.getQueryParameter(b.q,gl.QUERY_RESULT_AVAILABLE))break;G.busy.shift();const F=b.fr;F.got++;
    if(dis)F.bad=true;else{const ms=gl.getQueryParameter(b.q,gl.QUERY_RESULT)/1e6;F.sum+=ms;F.p[b.part]=(F.p[b.part]||0)+ms}G.free.push(b.q);
    if(F.closed&&F.got===F.n&&!F.bad){if(typeof gpuTAdd==='function')gpuTAdd(F.sum);const L=tour.legs[F.leg];if(L){L.gpu.push(F.sum);const P=L.gp||(L.gp={n:0,p:{}});P.n++;for(const k in F.p)P.p[k]=(P.p[k]||0)+F.p[k]}}}}
// after each drawn frame (the timed loop in tourStart): the frame's time, the main thread's and the graphics card's
// share of it, what the main thread spent it on, and where the player was
// Where the triangles go (v556, item 64 of the second list): every 2 s of a leg one frame is drawn with each draw's
// triangles added up by the kind of thing drawn (the game file that put it in the scene, core.js's pfSrc; a Daylight
// building's shell, furniture, insides and doors apart) and by pass (the view, the sun's shadows), and the leg's
// average of those frames goes in the results: what decides far buildings, far trees and lighter far people
const TOUR_KINDS={forgetown:'Buildings: other',trees:'Trees',plant:'Trees',turf:'Grass',lawns:'Grass',townfolk:'People',walker:'People',pets:'People',models:'Models (cars, props, machines)',mower:'Mowers',
  excavator:'Machines',heavy:'Machines',backhoe:'Machines',truck:'Machines',trailer:'Machines',boats:'Boats',lakeboats:'Boats',marina:'Marina',lake:'Water',water:'Water',terrain:'Ground',mud:'Ground',dirt:'Ground',digtiles:'Ground',
  paving:'Paving',scenery:'Land (islands, shore, hills)',family:'Family Island',dexter:"Dexter's Island",jessica:"Jessica's Island",mainland:'Town streets and lots',square:'Town square',suburbs:'Suburbs',waterfront:'Waterfront',
  bridges:'Bridges',props:'Props',interiors:'Older rooms',street:'Street things',streets:'Street things',train:'Train',birds:'Birds',litter:'Litter and leaves',pebbles:'Pebbles',shadowproxy:'Shadow stand-ins'};
const TOUR_NAMEK=/^(Models|Buildings: (doors|insides|furniture)|People|Street things|Props)/;
const tourTri={on:false,orig:null,kind:new WeakMap(),lot:null,lotN:-1,v:null,s:null,fx:new Set(),fxN:-1};
function tourTriKind(o){const T=tourTri;let k=T.kind.get(o);if(k)return k;
  if(/^bfv?:/.test(o.name))k='Buildings: walls and roofs';else if(o.name==='bfdoors')k='Buildings: doors';else if(T.fx.has(o))k='Still things, merged (town pieces, docks, fences, signs)';
  else{let src='',role='';for(let q=o;q&&q!==scene;q=q.parent){if(!role&&T.lot.has(q))role=T.lot.get(q);if(q.userData&&q.userData.pfSrc)src=q.userData.pfSrc}k=role||TOUR_KINDS[src]||src||'Other'}
  T.kind.set(o,k);return k}
function tourTriBegin(){const T=tourTri,R=renderer;if(T.on)return;const lots=typeof bf==='object'&&bf.lots?bf.lots:[],n=lots.filter(L=>L.b).length;
  if(!T.lot||T.lotN!==n){T.lot=new Map();T.lotN=n;T.kind=new WeakMap();for(const L of lots)if(L.b){const B=L.b;T.lot.set(B.g,'Buildings: other');if(B.furn)T.lot.set(B.furn,'Buildings: furniture');if(B.ins)T.lot.set(B.ins,'Buildings: insides');
      for(const k of ['lvs','shE','shI'])if(B[k])T.lot.set(B[k],'Buildings: doors')}}
  if(typeof FX_MESH==='object'&&T.fxN!==FX_MESH.length){T.fxN=FX_MESH.length;T.fx=new Set(FX_MESH.map(F=>F.m));T.kind=new WeakMap()}
  T.on=true;T.v={};T.s={};T.vc={};T.nm={};const orig=T.orig=R.renderBufferDirect,I=R.info.render;
  R.renderBufferDirect=function(cam,sc,geo,mat,obj){const t0=I.triangles,r=orig.apply(this,arguments),d=I.triangles-t0;
    if(d>0&&obj){const k=tourTriKind(obj),M=mat&&(mat.isMeshDepthMaterial||mat.isMeshDistanceMaterial||mat.userData&&mat.userData.depth)?T.s:T.v;M[k]=(M[k]||0)+d;if(M===T.v){T.vc[k]=(T.vc[k]||0)+1;
      // (Dec 16) which things, by name, in the kinds that grow at night (the object's or its nearest named parent's, and its material's)
      if(TOUR_NAMEK.test(k)){let n=obj.name||'',src='';for(let q=obj.parent;q&&q!==scene;q=q.parent){if(!n)n=q.name||'';if(!src&&q.userData&&q.userData.pfSrc)src=q.userData.pfSrc}
        const nk=k.replace(/ \(.*$/,'')+' | '+(n||(src?src+'.js':'?')).slice(0,28)+(obj.isInstancedMesh?' [x'+obj.count+']':'')+' / '+((mat&&(mat.name||mat.type))||'').slice(0,22);T.nm[nk]=(T.nm[nk]||0)+1}}}return r}}
function tourTriEnd(L){const T=tourTri;if(!T.on)return false;T.on=false;renderer.renderBufferDirect=T.orig;T.orig=null;
  if(L){const A=L.tk||(L.tk={n:0,v:{},s:{},c:{}});A.c=A.c||{};A.n++;A.nm=A.nm||{};for(const k in T.nm)A.nm[k]=(A.nm[k]||0)+T.nm[k];for(const k in T.vc)A.c[k]=(A.c[k]||0)+T.vc[k];for(const k in T.v)A.v[k]=(A.v[k]||0)+T.v[k];for(const k in T.s)A.s[k]=(A.s[k]||0)+T.s[k]}return true}
// Every slow frame in play named (v556, item 67): a frame over 33 ms and over 1.5 times its leg's usual one, short of
// a freeze (those are named already), is put down to the first of these that holds: a new shader, pictures or meshes
// sent to the graphics card, memory clean-up (the page's memory fell by 4 MB or more), the timed part of the game's
// code that took most over its usual (when that explains 40% of the lost time), else the browser or graphics card
const TOUR_SLOW=1/30;
function tourSlowOne(ft,hi,L,skip){const hp=performance.memory?performance.memory.usedJSHeapSize:0,h0=tour.heap0;tour.heap0=hp;L.fs=(L.fs||0)+ft;const mean=L.fs/L.k;
  if(skip||!hi||ft<=TOUR_SLOW||ft<1.5*mean||ft>=BHT_HITCH||L.k<30)return;
  const sec=hi.sec||{},nw=hi.nw||{prog:[]},over=(ft-mean)*1000;let why='',note='';
  if(nw.prog&&nw.prog.length){why='A new shader';note=nw.prog[0]}
  else if(nw.tex){why='Pictures sent to the graphics card';note=nw.tex+' in one frame'}
  else if(nw.geo){why='New meshes sent to the graphics card';note=nw.geo+' in one frame'}
  else if(h0&&h0-hp>4e6){why='Memory clean-up';note=Math.round((h0-hp)/1048576)+' MB freed'}
  else{let bn='',bx=0;for(const n in sec){const x=sec[n]-((L.sys&&L.sys[n])||0)/L.k;if(x>bx){bx=x;bn=n}}
    // (v572) the frame's own code (tour.cpu, all of it) against its usual: long, it is a part of the game not timed by name; as usual, the time went between frames
    const cu=(L.cs||0)/Math.max(1,L.k),cx=(tour.cpuP||0)-cu;
    if(bn&&bx>=over*0.4){why=BHT_TIMED[bn]||bn;note=Math.round(bx)+' ms over its usual'}
    else if(cx>=over*0.4){why="The game's own code, a part not timed by name";note=Math.round(cx)+' ms over its usual'}
    else why="Between frames (the browser, the graphics card, or something else on the PC)"}
  const e=tour.slowBy[why]||(tour.slowBy[why]={n:0,ms:0,max:0,legs:{},ex:''});e.n++;e.ms+=over;e.max=Math.max(e.max,ft*1000);e.legs[L.name]=(e.legs[L.name]||0)+1;if(!e.ex&&note)e.ex=String(note).slice(0,90);tour.slowN++;L.slowN=(L.slowN||0)+1}
function tourSample(now){const ft=tour.prevNow?(now-tour.prevNow)/1000:0;tour.prevNow=now;tourGpuPoll();const triF=tourTriEnd(tour.legs[tour.leg]);
  if(tour.ph==='ready'||document.hidden||tour.hidSkip){tour.hidSkip=false;bht.sec={};tour.secPrev=null;bhtNew();if(tour.ph==='ready'){tour.barT-=ft;if(tour.barT<=0){tour.barT=0.25;$('#benchBar').innerHTML=`ISLAND TOUR TEST${tourSweepLbl()}<small>${LOADP.done?'Getting the game ready (shaders, textures, detailed machines)':'Waiting for the game to finish loading'}… ${Math.round(tour.pt)} s</small>`}}return}
  {const S=bht.sec,own=Object.assign({},S);for(const n in TOUR_IN)if(S[n]&&own[TOUR_IN[n]]!==undefined)own[TOUR_IN[n]]=Math.max(0,own[TOUR_IN[n]]-S[n]);Object.assign(S,own)}
  const L=tour.legs[tour.leg];if(L){if(!L.sys)L.sys={};for(const n in bht.sec)L.sys[n]=(L.sys[n]||0)+bht.sec[n]}
  // (ft is the time from the frame before this one to this one, so a freeze in it was in that frame's parts, timed and
  // handed over a sample ago: named with this frame's, the v495 run's 6.0 s in the rain's tick read as "6019 ms outside
  // the game's code" beside 10 ms of drawing, while the leg's own parts showed Rain at 5 ms a frame)
  {const cur=bht.sec;bht.sec=tour.secPrev||{};tour.secPrev=cur}
  const hi=bhtHitch(ft,tour.leg);if(!ft||!L||tour.ph==='start'&&tour.pt<1)return;
  L.ft.push(ft);L.cpu.push(tour.cpu);L.cs=(L.cs||0)+tour.cpu;L.tris+=renderer.info.render.triangles;L.calls+=renderer.info.render.calls;L.k++;
  tourSlowOne(ft,hi,L,triF);tour.cpuP=tour.cpu;tour.triT-=ft;if(tour.triT<=0&&tour.on&&tour.ph!=='done'){tour.triT=2;tourTriBegin()}
  const P=tourPos();tour.pathT-=ft;if(tour.pathT<=0){tour.pathT=0.5;tour.path.push([Math.round(P.x),Math.round(P.z)])}
  // the 40 slowest frames of the run and where they were
  const S=tour.slow;if(S.length<40||ft>S[S.length-1].ft){S.push({ft,x:P.x,z:P.z,leg:tour.leg});S.sort((a,b)=>b.ft-a.ft);if(S.length>40)S.pop()}
  const p=renderer.getPixelRatio();tour.pr[0]=Math.min(tour.pr[0],p);tour.pr[1]=Math.max(tour.pr[1],p);
  if(tour.heap)tour.heap[1]=Math.max(tour.heap[1],performance.memory.usedJSHeapSize);
  tour.barT-=ft;if(tour.barT<=0){tour.barT=0.25;const f=L.ft.slice(-30),fps=f.length/f.reduce((a,b)=>a+b,0);
    $('#benchBar').innerHTML=`ISLAND TOUR TEST${tour.fp?' · FIRST PERSON':''}${tourSweepLbl()} · ${Math.round(fps)} FPS<small>${tour.leg} · ${Math.floor(tour.t/60)}:${String(Math.floor(tour.t%60)).padStart(2,'0')} · tap here to stop</small>`}}

// the route on the site map with the slow frames on it (a dot sized by how long the frame took): a picture in the results
function tourMap(){try{const P=tour.path;if(P.length<4)return '';let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const [x,z] of P){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}
  const W=480,H=360,pad=30,mpp=Math.max((x1-x0+2*pad)/W,(z1-z0+2*pad)/H),cx=(x0+x1)/2,cz=(z0+z1)/2;
  const cv=document.createElement('canvas');cv.style.cssText=`position:fixed;left:-9999px;top:0;width:${W}px;height:${H}px`;document.body.appendChild(cv);
  drawMap(cv,cx,cz,mpp,false);const g=cv.getContext('2d'),k=cv.width/W,X=x=>((x-cx)/mpp+W/2)*k,Y=z=>((z-cz)/mpp+H/2)*k;
  g.lineWidth=2*k;g.strokeStyle='rgba(255,255,255,.85)';g.beginPath();P.forEach(([x,z],i)=>i?g.lineTo(X(x),Y(z)):g.moveTo(X(x),Y(z)));g.stroke();
  for(const s of tour.slow){const r=Math.min(14,3+s.ft*60)*k;g.fillStyle=s.ft>BHT_HITCH?'rgba(230,40,30,.9)':s.ft>TOUR_STUT?'rgba(255,150,30,.85)':'rgba(255,220,60,.7)';g.beginPath();g.arc(X(s.x),Y(s.z),r,0,6.3);g.fill()}
  const url=cv.toDataURL('image/jpeg',0.82);cv.remove();return url}catch(e){return ''}}
// earlier runs on this device (newest last), and the one this run is compared with: the last with the same view, graphics and conditions
const tourKind=()=>`tour${tour.opt.part?' '+tour.opt.part:''}${tour.fp?' first person':''}${tour.opt.rain?' rain':''}${tour.opt.night?' night':''}${tour.opt.laps>1?' '+tour.opt.laps+' laps':''}`;
function tourHist(){try{return JSON.parse(localStorage.getItem('bhd_tours')||'[]')}catch(e){return []}}

function tourResults(){
  const q=(a,f)=>a.length?a[Math.min(a.length-1,Math.floor(a.length*f))]:0,cls=f=>f>=55?'fps-good':f>=30?'fps-mid':'fps-bad',srt=a=>a.slice().sort((x,y)=>x-y);
  const rows=Object.values(tour.legs).filter(L=>L.k>0).map(L=>{const ft=srt(L.ft),tot=ft.reduce((a,b)=>a+b,0),med=q(ft,0.5),cpu=srt(L.cpu),gpu=srt(L.gpu||[]);
    const stut=L.ft.filter(f=>f>TOUR_STUT&&f>2*med).length,sys=Object.entries(L.sys||{}).map(([n,ms])=>[BHT_TIMED[n]||n,ms/L.k]).sort((a,b)=>b[1]-a[1]).slice(0,L.name===TOUR_TOWNLEG||L.name===TOUR_NIGHTLEG||L.name===TOUR_BARLEG?12:4);
    return {name:L.name,n:ft.length,avg:ft.length/tot,low:1/q(ft,0.99),worst:ft[ft.length-1]*1000,med:med*1000,stut,cpu:q(cpu,0.5),cpu95:q(cpu,0.95),gpu:gpu.length?q(gpu,0.5):null,gpu95:gpu.length?q(gpu,0.95):null,gp:L.gp&&L.gp.n?Object.fromEntries(TOUR_GP.filter(k=>L.gp.p[k]).map(k=>[k,L.gp.p[k]/L.gp.n])):null,
      tris:L.tris/L.k,calls:L.calls/L.k,stuck:L.stuck,sys,tk:L.tk&&L.tk.n?L.tk:null,slowN:L.slowN||0}});
  rows.forEach(r=>{r.busy=Math.max(r.cpu,r.gpu||0);r.use=r.med?r.busy/r.med:0});
  const all=[].concat(...Object.values(tour.legs).map(L=>L.ft)),tot=all.reduce((a,b)=>a+b,0),avg=all.length?all.length/tot:0,allS=srt(all);
  const stut=rows.reduce((a,r)=>a+r.stut,0),slow=rows.reduce((a,r)=>!a||r.avg<a.avg?r:a,null),busiest=rows.reduce((a,r)=>!a||r.busy>a.busy?r:a,null),bad=tour.checks.filter(c=>!c.ok),hs=bht.hitches||[];
  const m=renderer.info.memory,o=tour.mem0||m,mb=v=>(v/1048576).toFixed(0)+' MB',progs=(renderer.info.programs||[]).length-(tour.progs0||0);
  const w=renderer.domElement.width,h=renderer.domElement.height,gpuN=gpuName(),ver=window.EFFORT&&EFFORT.versions?EFFORT.versions[EFFORT.versions.length-1].v:'?';
  const device=`${gpuN} · ${w}×${h} px · Graphics ${gfxName()} · ${navigator.platform||''}`,fpsOk=!!slow&&slow.avg>=30,hasGpu=rows.some(r=>r.gpu!==null);
  const n=rows.reduce((a,r)=>a+r.n,0)||1,cpuMed=rows.reduce((a,r)=>a+r.cpu*r.n,0)/n,gpuMed=hasGpu?rows.reduce((a,r)=>a+(r.gpu||0)*r.n,0)/n:null,ftMed=q(allS,0.5)*1000;
  // capped: the frames come at the screen's own rate (60, 75, 90, 120, 144 Hz), so the frame rate can't show how hard it is working
  const hz=[60,75,90,120,144,165,240].find(f=>Math.abs(ftMed-1000/f)<1000/f*0.04),capped=!!hz&&avg>hz*0.97;
  const part=gpuMed!==null&&gpuMed>cpuMed?'graphics card':'main thread (the game\'s code and three.js)',busyMed=Math.max(cpuMed,gpuMed||0);
  const verdict=!rows.length?'':capped?`capped by the screen at ${hz} Hz: the frame rate can't go higher. The busiest part, the ${part}, uses ${Math.round(busyMed/ftMed*100)}% of each frame${busiest?`, most on ${busiest.name} (${busiest.busy.toFixed(1)} ms of ${busiest.med.toFixed(1)})`:''}`
    :gpuMed!==null?(gpuMed>cpuMed?`held back by the graphics card (${gpuMed.toFixed(1)} ms a frame against ${cpuMed.toFixed(1)} ms on the main thread): fewer pixels, shadows or effects help`:`held back by the main thread (${cpuMed.toFixed(1)} ms a frame against ${gpuMed.toFixed(1)} ms on the graphics card): the game's code is the limit`)
    :cpuMed>ftMed*0.75?`probably held back by the main thread (${cpuMed.toFixed(1)} of ${ftMed.toFixed(1)} ms a frame; this browser doesn't report the graphics card's time)`:`probably held back by the graphics card (the main thread needs only ${cpuMed.toFixed(1)} of ${ftMed.toFixed(1)} ms a frame; this browser doesn't report the graphics card's time)`;
  // the last run like this one on this device, to compare with
  const kind=tourKind(),prev=tourHist().filter(r=>r.kind===kind&&r.gfx===gfxKey&&r.gpu===gpuN).pop(),pl=prev?prev.legs:{};
  const dl=r=>{const p=pl[r.name];if(!p)return '';const d=r.avg-p.avg,db=r.busy-p.busy;
    return Math.abs(d)>=1?`<span class="${d<0?'fps-bad':'fps-good'}">${d>0?'+':''}${d.toFixed(1)}</span>`:Math.abs(db)>=0.5?`<span class="${db>0?'fps-bad':'fps-good'}">${db>0?'+':''}${db.toFixed(1)} ms</span>`:'same'};
  // lap 2 against lap 1: the same legs, so a slower second lap is the device slowing as it warms up
  let lapTxt='';const l2=rows.filter(r=>r.name.startsWith('Lap 2 · '));
  if(l2.length){const pair=l2.map(r=>[rows.find(x=>x.name===r.name.slice(8)),r]).filter(p=>p[0]),a1=pair.reduce((a,p)=>a+p[0].avg,0)/pair.length,a2=pair.reduce((a,p)=>a+p[1].avg,0)/pair.length,b1=pair.reduce((a,p)=>a+p[0].busy,0)/pair.length,b2=pair.reduce((a,p)=>a+p[1].busy,0)/pair.length;
    const L=tour.laps,grow=L.length>=2?L[L.length-1].geo-L[0].geo:0,hg=L.length>=2&&L[0].heap?(L[L.length-1].heap-L[0].heap)/1048576:0;
    lapTxt=`Lap 2 ran at ${a2.toFixed(1)} FPS against ${a1.toFixed(1)} on lap 1 (busiest part ${b2.toFixed(1)} ms against ${b1.toFixed(1)} ms a frame)${a2<a1*0.9||b2>b1*1.15?': it slowed down as it went on, most likely the device warming up and holding itself back':': no slowdown from heat'}. `+
      `Between laps the meshes went ${grow>=0?'up':'down'} by ${Math.abs(grow)}${hg?` and JS memory by ${hg.toFixed(0)} MB`:''}${grow>20||hg>40?': something may be piling up (a leak)':': no sign of a leak'}.`}
  const bat=tour.bat&&tour.bat0!==null?`${Math.round(tour.bat0*100)}% to ${Math.round(tour.bat.level*100)}%${tour.bat.charging?' (charging)':''}`:'not reported by this browser';
  // the summary line (v493): the run in one line, the same figures each time, so one version is set against another at
  // a glance. When the loading cover lifted on this page load, the freezes (frames over BHT_HITCH) and the longest, the
  // 1% low and the average frame rate over the whole run, and the bar leg's own. Kept with the run (rec.line, the
  // shared board's data.line) and shown with the earlier runs like this one on this device
  const low1=allS.length?1/q(allS,0.99):0,frzMax=hs.reduce((a,x)=>Math.max(a,x.ms||0),0),barR=rows.find(r=>r.name===TOUR_BARLEG),townR=rows.find(r=>r.name===TOUR_TOWNLEG),cover=typeof PF_BOOT==='object'&&PF_BOOT.done?PF_BOOT.done/1000:0;
  // (v556) the triangles by kind of thing, and the slow frames by what made them slow
  const gpTxt=r=>r.gp?Object.entries(r.gp).map(([k,v])=>`${k} ${v.toFixed(1)}`).join(', '):'';
  const triTxt=(A,sh)=>{const M=sh?A.s:A.v,tot=Object.values(M).reduce((x,y)=>x+y,0)/A.n;return fmtTris(tot)+': '+Object.entries(M).sort((x,y)=>y[1]-x[1]).slice(0,sh?5:10).map(([k,v])=>`${k} ${fmtTris(v/A.n)}`).join(', ')};
  // (v591) the view's draws by kind too: what to cut when a leg has too many
  const drawTxt=A=>{const M=A.c||{},tot=Object.values(M).reduce((x,y)=>x+y,0)/A.n;return Math.round(tot)+': '+Object.entries(M).sort((x,y)=>y[1]-x[1]).slice(0,10).map(([k,v])=>`${k} ${Math.round(v/A.n)}`).join(', ')};
  const triRows=rows.filter(r=>r.tk),triShow=triRows.filter(r=>r.name===TOUR_TOWNLEG||r.name===TOUR_NIGHTLEG||r.name===TOUR_BARLEG),
    slowL=Object.entries(tour.slowBy||{}).sort((x,y)=>y[1].ms-x[1].ms),slowTxt=([why,e])=>{const lg=Object.entries(e.legs).sort((x,y)=>y[1]-x[1])[0];
      return `${why} | ${e.n} frame${e.n===1?'':'s'} | ${Math.round(e.ms)} ms lost in all | worst ${Math.round(e.max)} ms | mostly ${lg[0]} (${lg[1]})${e.ex?' | e.g. '+e.ex:''}`},
    slowHead=`Slow frames in play (over 33 ms and 1.5 times the leg's usual, short of a freeze): ${tour.slowN||0}`;
  const line=`v${ver} · ${gfxName()} · ${w}×${h}${tour.pr&&tour.pr[0]<tour.pr[1]?' at the end (the window is '+innerWidth+'×'+innerHeight+', drawn at '+(+tour.pr[0].toFixed(2))+'× to '+(+tour.pr[1].toFixed(2))+'×)':''} · cover ${cover?'lifted at '+cover.toFixed(1)+' s':'not timed'} · ${hs.length} freeze${hs.length===1?'':'s'}${hs.length?' (longest '+(frzMax/1000).toFixed(1)+' s)':''} · 1% low ${low1.toFixed(0)} FPS · average ${avg.toFixed(1)} FPS · `+
    (barR?`bar leg 1% low ${barR.low.toFixed(0)} FPS, worst frame ${Math.round(barR.worst)} ms`:'no bar leg')+
    // (v540) where the time goes, in the line itself: the main thread's and the graphics card's milliseconds a frame
    // over the run, and Main Street's own with its draw calls (the busiest leg: the figures the frame-rate work is set against)
    ` · a frame: main thread ${cpuMed.toFixed(1)} ms${gpuMed!==null?', graphics card '+gpuMed.toFixed(1)+' ms':''}`+
    (townR?` · Main Street: ${townR.avg.toFixed(0)} FPS, main thread ${townR.cpu.toFixed(1)} ms${townR.gpu!==null?', graphics card '+townR.gpu.toFixed(1)+' ms'+(gpTxt(townR)?' ('+gpTxt(townR)+')':''):''}, ${Math.round(townR.calls)} draws`:'')+
    ` · slow frames ${tour.slowN||0}${slowL.length?' (most time lost to: '+slowL[0][0]+', '+slowL[0][1].n+')':''}`;
  const past=tourHist().filter(r=>r.kind===kind&&r.gfx===gfxKey&&r.gpu===gpuN).slice(-6).reverse().map(r=>r.line||`v${r.v} · average ${(+r.avg||0).toFixed(1)} FPS (an older run: freezes not kept)`);
  let sum=`<div class="lbl">Summary line</div><p id="tourLine"><b>${line}</b></p>`+(past.length?`<p id="tourLinePast"><small>Earlier runs like this one, newest first:<br>${past.join('<br>')}</small></p>`:'')+
    `<div class="lbl" style="margin-top:8px">Frame rate over the tour</div><div class="big ${slow?cls(slow.avg):''}">${avg?avg.toFixed(1)+' FPS':'Not measured'}</div>`;
  if(slow)sum+=`<p>Slowest leg: <b>${slow.name}</b>, ${slow.avg.toFixed(1)} FPS (1% low ${slow.low.toFixed(0)}).</p>`;
  if(rows.length)sum+=`<p>${stut} stutter${stut===1?'':'s'}, ${hs.length} freeze${hs.length===1?'':'s'} over ${BHT_HITCH} s. ${verdict.charAt(0).toUpperCase()+verdict.slice(1)}.</p>`;
  if(prev)sum+=`<p>Against your last run like this (version ${prev.v}, ${new Date(prev.t).toLocaleDateString()}): ${avg.toFixed(1)} FPS against ${prev.avg.toFixed(1)}, busiest part ${busyMed.toFixed(1)} ms against ${(prev.busy||0).toFixed(1)} ms a frame. The Vs last column has each leg.</p>`;
  if(lapTxt)sum+=`<p>${lapTxt}</p>`;
  sum+=`<div class="lbl" style="margin-top:8px">The run</div><div class="big ${bad.length||tour.errs.length?'fps-bad':'fps-good'}">${bad.length?bad.length+' of '+tour.checks.length+' failed':'All '+tour.checks.length+' passed'}</div>`;
  if(tour.errs.length)sum+=`<p class="fps-bad">${tour.errs.length} script error${tour.errs.length>1?'s':''}: see below.</p>`;
  const img=tourMap();if(img)sum+=`<div class="lbl" style="margin-top:8px">Where the slow frames were</div><img src="${img}" alt="The route on the map with the slowest frames marked" style="width:100%;border-radius:8px;margin-top:4px">`;
  let diag='<tr><th>Check</th><th>Result</th></tr>';
  for(const c of tour.checks)diag+=`<tr><td>${c.name}<br><small style="color:var(--muted)">${c.note}</small></td><td class="${c.ok?'fps-good':'fps-bad'}">${c.ok?'Pass':'Fail'}</td></tr>`;
  const cond=[TOUR_PARTS[tour.opt.part]||'',tour.fp?'first person, the head looking round':tour.opt.still?'chase camera, fixed behind':'chase camera turning all the way round every '+TOUR_SPIN+' s',tour.opt.rain?'rain':'',tour.opt.night?'night':'',tour.opt.laps>1?tour.opt.laps+' laps':''].filter(Boolean).join(', ');
  const sys=[['Conditions',cond],['Time',`${Math.floor(tour.t/60)} min ${Math.round(tour.t%60)} s, ${all.length} frames`],['Resolution',tour.pr?`${tour.pr[0]}× to ${tour.pr[1]}× (auto resolution ${tour.pr[0]<tour.pr[1]?'stepped':'held'})`:'–'],
    ['Graphics card time',hasGpu?`${gpuMed.toFixed(1)} ms a frame (median)`:'not reported by this browser'],
    ['Long tasks',tour.obs?`${tour.lt.n}, ${Math.round(tour.lt.ms)} ms in all, the longest ${Math.round(tour.lt.max)} ms`:'not reported by this browser'],
    ['JS memory',tour.heap?`${mb(tour.heap[0])} at the start, ${mb(tour.heap[1])} at the most, ${mb(performance.memory.usedJSHeapSize)} at the end`:'not reported by this browser'],
    ['Graphics memory',`${m.geometries} meshes (${m.geometries-o.geometries>=0?'+':''}${m.geometries-o.geometries}), ${m.textures} textures (${m.textures-o.textures>=0?'+':''}${m.textures-o.textures}), ${progs} new shaders`],
    ['Getting ready',`${tour.readyT.toFixed(1)} s before the run (shaders, textures and detailed machines got ready; not counted in the run)`],['Window hidden',tour.hidMs>500?`${(tour.hidMs/1000).toFixed(0)} s, left out`:'never'],
    ['Stuck at',tour.stuckAt.length?tour.stuckAt.map(([x,z,l])=>`${x}, ${z} m (${l})`).join('; '):'nowhere'],['Battery',bat],['Script errors',tour.errs.length?tour.errs.slice(0,5).join(' | '):'none']];
  for(const [k,v] of sys)diag+=`<tr><td>${k}</td><td>${v}</td></tr>`;
  const busyTd=r=>`${r.cpu.toFixed(1)}${r.gpu!==null?' · '+r.gpu.toFixed(1):''} ms <small>(${Math.round(r.use*100)}%)</small>`;
  let table=`<tr><th>Leg</th><th>Avg FPS</th><th>1% low</th><th>Worst</th><th>Stutters</th><th>${hasGpu?'Main · GPU':'Main thread'}</th><th>Tris · calls</th><th>Vs last</th></tr>`;
  for(const r of rows)table+=`<tr><td>${r.name}${r.stuck?` <small>(stuck ${r.stuck}×)</small>`:''}</td><td class="${cls(r.avg)}">${r.avg.toFixed(1)}</td><td class="${cls(r.low)}">${r.low.toFixed(0)}</td><td>${Math.round(r.worst)} ms</td><td>${r.stut}</td><td>${busyTd(r)}</td><td>${fmtTris(r.tris)} · ${Math.round(r.calls)}</td><td>${dl(r)||'–'}</td></tr>`;
  table+='<tr><th colspan="8">Where the main thread\'s time goes, per frame</th></tr>';
  for(const r of rows)if(r.sys.length)table+=`<tr><td>${r.name}</td><td colspan="7"><small>${r.sys.map(([k,ms])=>`${k} ${ms.toFixed(1)} ms`).join(' · ')}</small></td></tr>`;
  const spots=[];for(const s of tour.slow){if(spots.length>=8)break;if(spots.some(p=>Math.hypot(p.x-s.x,p.z-s.z)<25))continue;spots.push(s)}
  if(spots.length){table+='<tr><th colspan="8">Slowest spots (the dots on the map)</th></tr>';
    for(const s of spots)table+=`<tr><td colspan="8">${Math.round(s.ft*1000)} ms · ${mapPlace(s.x,s.z)} (${Math.round(s.x/FT)}, ${Math.round(s.z/FT)} ft) · ${s.leg}</td></tr>`}
  if((triShow.length?triShow:triRows).length){table+='<tr><th colspan="8">Where the triangles go (a frame every 2 s, averaged)</th></tr>';
    for(const r of (triShow.length?triShow:triRows.slice(0,4)))table+=`<tr><td>${r.name}</td><td colspan="7"><small>The view ${triTxt(r.tk)}<br>The sun's shadows ${triTxt(r.tk,1)}<br>Draws in the view ${drawTxt(r.tk)}</small></td></tr>`}
  if(slowL.length){table+=`<tr><th colspan="8">${slowHead}</th></tr>`;for(const x of slowL.slice(0,10))table+=`<tr><td colspan="8">${slowTxt(x).replace(/ \| /g,' · ')}</td></tr>`}
  const loafTxt=f=>`${(f.ms/1000).toFixed(1)} s, ${f.leg}: `+(f.scripts.length?f.scripts.map(sc=>`${sc.n}${sc.f?' ('+sc.f+')':''} ${sc.ms} ms`).join(', '):'no script ran: the browser or graphics card');
  if(hs.length||tour.loaf.length){table+='<tr><th colspan="8">Freezes (slow frames, with what was slow in them)</th></tr>';for(const x of hs.slice(0,12))table+=`<tr><td colspan="8">${bhtHitchTxt(x)}</td></tr>`;
    for(const f of tour.loaf.slice(0,12))table+=`<tr><td colspan="8">Scripts in a ${loafTxt(f)}</td></tr>`}
  const drNow=townR&&townR.tk&&townR.tk.c?Object.fromEntries(Object.entries(townR.tk.c).map(([k,v])=>[k,Math.round(v/townR.tk.n)])):null,
    drGain=(()=>{if(!drNow)return 'Draws in town against the last run: not counted';if(!prev||!prev.dr)return 'Draws in town against the last run: no earlier run like this kept its draws';
      const ks=new Set([...Object.keys(drNow),...Object.keys(prev.dr)]),D=[...ks].map(k=>[k,(drNow[k]||0)-(prev.dr[k]||0)]).filter(e=>Math.abs(e[1])>=3).sort((a,b)=>b[1]-a[1]),
        tot=Object.values(drNow).reduce((a,b)=>a+b,0)-Object.values(prev.dr).reduce((a,b)=>a+b,0);
      return `Draws in town against the last run like this (v${prev.v}): ${tot>0?'+':''}${tot} in all`+(D.length?' · '+D.slice(0,8).map(([k,d])=>`${k} ${d>0?'+':''}${d}`).join(' · '):' · no kind changed by 3 or more')})();
  const text=[`Corley's Island tour test (${cond}), game version ${ver}`,`SUMMARY: ${line}`,...(past.length?['Earlier runs like this one, newest first:',...past]:[]),`GPU: ${gpuN}`,`Graphics: ${gfxName()}${PHONE?' (phone)':''}`,`Resolution: ${w}x${h}`,
    `Frame rate: ${avg?avg.toFixed(1)+' FPS average':'not measured'}${slow?`, slowest leg ${slow.name} at ${slow.avg.toFixed(1)}`:''}`,
    `Stutters: ${stut} · freezes over ${BHT_HITCH} s: ${hs.length} · ${verdict}`,
    prev?`Vs last run like this (v${prev.v}): ${avg.toFixed(1)} FPS against ${prev.avg.toFixed(1)}, busiest ${busyMed.toFixed(1)} ms against ${(prev.busy||0).toFixed(1)} ms`:'Vs last run: none like this on this device yet',
    ...(lapTxt?[lapTxt]:[]),
    `Checks: ${bad.length?bad.length+' of '+tour.checks.length+' FAILED':'all '+tour.checks.length+' passed'}`,...tour.checks.map(c=>`${c.ok?'pass':'FAIL'} | ${c.name} | ${c.note}`),
    ...sys.map(([k,v])=>`${k}: ${v}`),'Legs:',
    ...rows.map(r=>`${r.name} | ${r.avg.toFixed(1)} avg FPS | ${r.low.toFixed(0)} 1% low | ${Math.round(r.worst)} ms worst | ${r.stut} stutters | main thread ${r.cpu.toFixed(1)} ms (95% ${r.cpu95.toFixed(1)})${r.gpu!==null?` | GPU ${r.gpu.toFixed(1)} ms (95% ${r.gpu95.toFixed(1)}${gpTxt(r)?'; '+gpTxt(r):''})`:''} | ${Math.round(r.use*100)}% of the frame busy | ${fmtTris(r.tris)} tris | ${Math.round(r.calls)} calls${r.stuck?' | stuck '+r.stuck+'x':''}${r.sys.length?' | '+r.sys.map(([k,ms])=>`${k} ${ms.toFixed(1)}`).join(', '):''}`),
    'Triangles by kind (a frame every 2 s, averaged):',...triRows.map(r=>`${r.name} | view ${triTxt(r.tk)} | shadows ${triTxt(r.tk,1)}`),
    'Draws in the view by kind (the same frames):',...triRows.map(r=>`${r.name} | ${drawTxt(r.tk)}`),
    'Draws by name in town (people, models, props, street things, doors, rooms and furniture; the same frames):',...triShow.filter(r=>r.name!==TOUR_BARLEG).map(r=>`${r.name} | `+Object.entries(r.tk.nm||{}).sort((x,y)=>y[1]-x[1]).slice(0,25).map(([k,v])=>`${k} ${(v/r.tk.n).toFixed(1)}`).join(', ')),
    // (item 253) the kinds that gained or lost draws in town since the last run like this one
    drGain,
    slowHead,...slowL.slice(0,14).map(slowTxt),
    'Slowest spots:',...spots.map(s=>`${Math.round(s.ft*1000)} ms | ${mapPlace(s.x,s.z)} | ${Math.round(s.x)}, ${Math.round(s.z)} m | ${s.leg}`),
    `New shaders in the tour: ${(tour.newP||[]).length?tour.newP.slice(0,30).join(' · '):'none'}`,
    `Freezes: ${hs.length?hs.length:'none'}`,...hs.slice(0,20).map(bhtHitchTxt),...tour.loaf.slice(0,20).map(f=>'Scripts in a '+loafTxt(f))].join('\n');
  const rec={t:Date.now(),v:ver,kind,gfx:gfxKey,gpu:gpuN,avg,busy:busyMed,line,dr:drNow,slow:Object.fromEntries(slowL.slice(0,10).map(([k,e])=>[k,[e.n,Math.round(e.ms)]])),tri:townR&&townR.tk?{v:Object.fromEntries(Object.entries(townR.tk.v).map(([k,v])=>[k,Math.round(v/townR.tk.n)])),s:Object.fromEntries(Object.entries(townR.tk.s).map(([k,v])=>[k,Math.round(v/townR.tk.n)]))}:null,cover:+cover.toFixed(1),frz:hs.length,frzMax,low:+low1.toFixed(0),bar:barR?{avg:+barR.avg.toFixed(1),low:+barR.low.toFixed(0),worst:Math.round(barR.worst)}:null,legs:Object.fromEntries(rows.map(r=>[r.name,{avg:+r.avg.toFixed(1),low:+r.low.toFixed(0),busy:+r.busy.toFixed(2),cpu:+r.cpu.toFixed(2),gpu:r.gpu===null?null:+r.gpu.toFixed(2),gp:r.gp?Object.fromEntries(Object.entries(r.gp).map(([k,v])=>[k,+v.toFixed(2)])):null,stut:r.stut,calls:Math.round(r.calls),tris:Math.round(r.tris)}]))};
  return {title:`Island tour test${tour.fp?', first person,':''} results`,sum,diag,table,device,text,fpsOk,checksOk:!bad.length&&!tour.errs.length,checks:tour.checks,rows,rec,tour:1}}

// done: the run joins this device's history and the shared board, the results are kept for the reload (digtest.js
// shows them), the clock goes back, and the page reloads to put the player's site back. In a graphics sweep the next
// level's run follows the reload instead (tourSweepNext)
function tourEnd(){tour.on=false;tourTriEnd();SL.x=SL.y=0;const r=tourResults();
  try{const H=tourHist();H.push(r.rec);localStorage.setItem('bhd_tours',JSON.stringify(H.slice(-30)))}catch(e){}
  tourPut(r);
  try{if(tour.keepClock===null)localStorage.removeItem('bhd_clock');else localStorage.setItem('bhd_clock',tour.keepClock)}catch(e){}
  const S=tourSweepGet();
  if(S){S.res.push({g:gfxKey,name:GFX[gfxKey].name,avg:r.rec.avg,busy:r.rec.busy,legs:r.rec.legs,fails:r.checks.filter(c=>!c.ok).length});try{sessionStorage.setItem('bhd_tsweep',JSON.stringify(S))}catch(e){}}
  else{try{sessionStorage.setItem(DIGT_RES,JSON.stringify(r));sessionStorage.setItem('bhd_tourShow','1')}catch(e){}}
  if(tour.obs)tour.obs.disconnect();if(tour.lo)tour.lo.disconnect();$('#benchBar').innerHTML='ISLAND TOUR TEST DONE<small>Putting your site back…</small>';
  // the realism check's ten pictures (realism.js) after a whole run, then the reload
  const go=()=>setTimeout(()=>location.reload(),400);if(!S&&typeof realTour==='function')realTour(go);else go()}
// stopped by the player (a tap on the banner): no results are kept, a sweep ends, the graphics level and the clock go back,
// and the page reloads to put the site back, as at the end
function tourQuit(){const S=tourSweepGet();if(!tour.on&&!S)return;tour.on=false;tourTriEnd();SL.x=SL.y=0;
  try{sessionStorage.removeItem('bhd_tsweep')}catch(e){}if(S)setGfx(S.orig);
  try{if(tour.keepClock===null)localStorage.removeItem('bhd_clock');else if(tour.keepClock!==undefined)localStorage.setItem('bhd_clock',tour.keepClock)}catch(e){}
  if(tour.obs)tour.obs.disconnect();if(tour.lo)tour.lo.disconnect();$('#benchBar').innerHTML='ISLAND TOUR TEST STOPPED<small>Putting your site back…</small>';setTimeout(()=>location.reload(),400)}
$('#benchBar').addEventListener('click',()=>{if(tour.on||tourSweepGet())tourQuit()});
// the shared board (Supabase, supabase/island_tour.sql; on the Vercel site only, as sync is): every finished run
// (the saved text is cut at 40,000 characters: the freezes, with what was slow in them and the scripts' long frames,
// are moved up ahead of the legs' tables, which grew in v591 and pushed them off the end of the v593 rows)
// whose shader a new one is (the tour's "New shaders" line): the first thing in the scene drawn with it, the file that
// added it and where it stands; nothing found means a pass's own material (a bake, a depth or post pass)
function tourProgWho(q){let who='';try{scene.traverse(o=>{if(who||!o.material)return;for(const m of [].concat(o.material)){const pp=renderer.properties.get(m).programs;if(!pp)continue;
    for(const p of pp.values())if(p===q){let s='';for(let a=o;a&&!s;a=a.parent)s=a.userData.pfSrc||'';const e=o.matrixWorld.elements;
      who=`: ${o.name||o.type}${o.isInstancedMesh?' (instanced)':''}${o.userData.sm?' (joined still things)':''}${s?', '+s:''} at ${Math.round(e[12])}, ${Math.round(e[14])}${m.transparent?', see-through':''}${m.map?'':', no picture'}`}}})}catch(e){}
  return who||': held by nothing in the scene (a pass of its own)'}
function tourPutText(t,max){const i=t.lastIndexOf('\nNew shaders in the tour: '),j=t.indexOf('\nLegs:');return (i>j&&j>0?t.slice(0,j)+t.slice(i)+t.slice(j,i):t).slice(0,max||40000)}
function tourPut(r){if(!sync.on)return;const d={line:r.rec.line,sum:{cover:r.rec.cover,frz:r.rec.frz,frzMax:r.rec.frzMax,low:r.rec.low,bar:r.rec.bar,px:renderer.domElement.width+'×'+renderer.domElement.height},legs:r.rec.legs,fails:r.checks.filter(c=>!c.ok).map(c=>c.name),busy:r.rec.busy,text:''};
  // (Dec 16) the table takes at most 40,000 characters of the whole record (text, legs and the rest, as stored): the text
  // is cut to what is left after the rest, with room for the escapes (a v634 tour's report was refused whole)
  {const rest=JSON.stringify(d).length;let t=tourPutText(r.text,Math.max(4000,39000-rest));while(t.length>4000&&JSON.stringify(t).length+rest>39000)t=t.slice(0,Math.floor(t.length*0.97));d.text=t}
  syncRpc('island_tour_put',{p_v:+r.rec.v||0,p_device:r.device,p_gfx:gfxKey,p_kind:r.rec.kind,p_fps:+r.rec.avg.toFixed(2),p_data:d},true).catch(e=>console.warn('tour report not saved',e))}

// the graphics sweep: the tour once at each level (Low, Medium, High, Ultra), a reload between, then one table of all
// four; the level the player had goes back at the end
function tourSweepGet(){try{return JSON.parse(sessionStorage.getItem('bhd_tsweep')||'null')}catch(e){return null}}
function tourSweepLbl(){const S=tourSweepGet();return S?` · SWEEP ${S.res.length+1} OF ${S.res.length+S.left.length+1}`:''}
function tourSweep(fp){if(tour.on||bench.on)return;const S={left:['low','med','high','ultra'],res:[],orig:gfxKey,fp:!!fp,opt:Object.assign({},tourOpt)};
  try{sessionStorage.setItem('bhd_tsweep',JSON.stringify(S))}catch(e){return}tourSweepNext()}
function tourSweepNext(){const S=tourSweepGet();if(!S)return;
  if(!S.left.length){try{sessionStorage.removeItem('bhd_tsweep')}catch(e){}setGfx(S.orig);tourSweepShow(S);return}
  const g=S.left.shift();try{sessionStorage.setItem('bhd_tsweep',JSON.stringify(S))}catch(e){}help.hidden=true;setGfx(g);
  $('#benchBar').hidden=false;$('#benchBar').innerHTML=`ISLAND TOUR TEST · SWEEP<small>Next: ${GFX[g].name}… · tap here to stop</small>`;setTimeout(()=>{if(tourSweepGet())tourStart(S.fp,S.opt)},4000)}
function tourSweepShow(S){const R=S.res,names=[...new Set([].concat(...R.map(x=>Object.keys(x.legs))))],cls=f=>f>=55?'fps-good':f>=30?'fps-mid':'fps-bad';
  let table='<tr><th>Leg</th>'+R.map(x=>`<th>${x.name}</th>`).join('')+'</tr>';
  table+='<tr><td><b>Whole tour</b></td>'+R.map(x=>`<td class="${cls(x.avg)}"><b>${x.avg.toFixed(1)}</b> <small>${x.busy.toFixed(1)} ms</small></td>`).join('')+'</tr>';
  for(const n of names)table+=`<tr><td>${n}</td>`+R.map(x=>{const l=x.legs[n];return l?`<td class="${cls(l.avg)}">${l.avg.toFixed(1)} <small>${l.busy.toFixed(1)} ms</small></td>`:'<td>–</td>'}).join('')+'</tr>';
  const best=R.filter(x=>x.avg>=30).pop(),text=['Corley\'s Island tour test, graphics sweep',`GPU: ${gpuName()}`,...R.map(x=>`${x.name}: ${x.avg.toFixed(1)} FPS, busiest part ${x.busy.toFixed(1)} ms a frame${x.fails?`, ${x.fails} checks failed`:''}`),
    'Legs (FPS per level):',...names.map(n=>`${n} | `+R.map(x=>x.legs[n]?x.legs[n].avg.toFixed(1):'-').join(' | '))].join('\n');
  digTestShow({title:'Island tour test: every graphics level',sum:`<div class="lbl">Highest level above 30 FPS</div><div class="big ${best?'fps-good':'fps-bad'}">${best?best.name:'None'}</div><p>Each level ran the whole tour; the numbers are FPS, with the busiest part's time a frame beside them.</p>`,
    diag:'',table,device:`${gpuName()} · ${navigator.platform||''}`,text})}

// headless: the game's own frame stepped 20 times a game second with the drawing left out, until the run is done (or a
// step limit). The page is left in the test's state (nothing saves), so use a throwaway page (tools/play.js)
function tourRun(fp,opt){tour.headless=true;tourStart(fp,opt);renderer.setAnimationLoop(null);const draw=postRender;postRender=()=>{};
  let t=last,n=0;try{while(n<24000&&tour.ph!=='done'){frame(t+=50);n++}}finally{postRender=draw}
  if(tour.ph!=='done')tourCheck('The run finished',false,`stuck at "${tour.ph}"${tour.ph==='boat'?' on '+tour.route[tour.li].n:''} at ${Math.round(tourPos().x)}, ${Math.round(tourPos().z)}`);
  const b=boats[3];return {ok:tour.checks.every(c=>c.ok),time:`${Math.floor(tour.t/60)} min ${Math.round(tour.t%60)} s`,stucks:tour.stuckN,stuckAt:tour.stuckAt,boat:[Math.round(b.x),Math.round(b.z)],
    checks:tour.checks.map(c=>`${c.ok?'pass':'FAIL'} | ${c.name} | ${c.note}`)}}

$('#tourTestBtn').onclick=()=>{showMenu(false);tourStart()};for(const k in TOUR_PARTS){const B=$('#tourQ_'+k);if(B)B.onclick=()=>{showMenu(false);tourStart(false,{part:k})}}$('#tourFpBtn').onclick=()=>{showMenu(false);tourStart(true)};
// the start card's Tests row: each runs its ☰ Tools test straight away; the Tour row sets the tour's conditions and runs
// the sweep
function tourOptShow(){for(const b of document.querySelectorAll('#startTourOpt [data-to]')){const k=b.dataset.to;b.setAttribute('aria-pressed',k==='laps'?tourOpt.laps>1:!!tourOpt[k])}}
for(const b of document.querySelectorAll('#startTourOpt [data-to]'))b.onclick=()=>{const k=b.dataset.to;if(k==='laps')tourOpt.laps=tourOpt.laps>1?1:2;else tourOpt[k]=!tourOpt[k];
  try{localStorage.setItem('bhd_tourOpt',JSON.stringify(tourOpt))}catch(e){}tourOptShow()};
tourOptShow();
$('#tourSweepBtn').onclick=()=>{help.hidden=true;showMenu(false);tourSweep(false)};
// after the reload: other devices' latest runs from the shared board under this run's results
if((()=>{try{const v=sessionStorage.getItem('bhd_tourShow');sessionStorage.removeItem('bhd_tourShow');return v}catch(e){return null}})()&&sync.on)
  syncRpc('island_tour_list',{p_n:50}).then(L=>{if(!Array.isArray(L))return;L=L.filter(x=>x.kind!=='load'&&x.kind!=='shaderbench').slice(0,12);if(!L.length)return;// (not the loading reports, main.js loadReportTick)
    let h='<tr><th colspan="8">Latest runs on every device (the shared board)</th></tr>';
    for(const x of L)h+=`<tr><td colspan="8">${new Date(x.t).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})} · v${x.v} · ${x.kind} · ${GFX[x.gfx]?GFX[x.gfx].name:x.gfx} · <b>${x.fps!==null?(+x.fps).toFixed(1):'–'} FPS</b> · <small>${String(x.device).replace(/</g,'&lt;')}</small></td></tr>`;
    $('#benchTable').insertAdjacentHTML('beforeend',h)}).catch(()=>{});
{const q=new URLSearchParams(location.search);
  // ?tourtest runs it in chase view, ?tourfp in first person (=low, medium, high or ultra for that Graphics setting);
  // &rain, &night and &laps=2 add conditions, &still keeps the chase camera fixed behind, &sweep runs it at every level
  const k=q.has('tourfp')?'tourfp':q.has('tourtest')?'tourtest':null;
  if(k){const g=(q.get(k)||'').toLowerCase(),G=g==='medium'?'med':g,opt={rain:q.has('rain'),night:q.has('night'),still:q.has('still'),laps:+q.get('laps')||1},sw=q.has('sweep');
    for(const d of [k,'rain','night','still','laps','sweep'])q.delete(d);const qs=q.toString();
    history.replaceState(null,'',location.pathname+(qs?'?'+qs:'')+location.hash);
    setTimeout(()=>{if(sw){Object.assign(tourOpt,opt);tourSweep(k==='tourfp');return}if(GFX[G])setGfx(G);tourStart(k==='tourfp',opt)},5000)}
  // a sweep under way carries on after each reload
  else if(tourSweepGet())setTimeout(tourSweepNext,5000)}
