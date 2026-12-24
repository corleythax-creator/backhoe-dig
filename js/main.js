// Corley's Island: the frame loop: inputs, machines, digging, spills, gas main, terrain, HUD and camera.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
// the machines catch their own shadows (cab under the boom, bed under the load); glass stays clear
for(const g of [machine,truck])g.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.receiveShadow=true});
// first person in a machine: the eye at (px,py,pz) in the machine's frame, looking along (dx,dy,dz) turned by fpl
function fpEye(o,px,py,pz,dx,dy,dz){o.localToWorld(camera.position.set(px,py,pz));
  const y=Math.atan2(dx,dz)+fpl.yaw,p=clamp(Math.atan2(dy,Math.hypot(dx,dz))+fpl.pitch,-1.45,1.45),c=Math.cos(p)*10;
  o.localToWorld(look.set(px+Math.sin(y)*c,py+Math.sin(p)*10,pz+Math.cos(y)*c))}
// the bucket (or blade) in use for the bucket gauge: its load, what it holds, how far it heaps over full, whether it is
// spilling over its rim; null on foot and in machines without one
function bucketNow(){
  if(mode==='dig'||mode==='drive')return {n:'Excavator bucket',l:Math.max(st.load,st.stuck||0),c:TU.exCap,h:TU.bkHeap,s:(st.spillT||0)>0};
  if(mode==='skid')return {n:'Skid steer bucket',l:sk.load,c:TU.skCap,h:0,s:false};
  if(mode==='heavy'){const h=hvCur();if(!h)return null;
    if(h.K.hoe)return h.hoe?{n:'Hoe bucket',l:h.hl.load,c:TU.bhCap,h:TU.bkHeap,s:(h.spillT||0)>0}:{n:'Loader bucket',l:h.load,c:TU.bhLdCap,h:0,s:false};
    if(h.k==='dozer')return {n:'Blade',l:h.load,c:TU.hvDzCap,h:0,s:false};if(h.k==='loader')return {n:'Loader bucket',l:h.load,c:TU.hvLdCap,h:0,s:false}}
  return null}
// the top bar's chip: what you are in (the machine's name, the excavator's Dig or Drive), the clock and rain; once a second
const NOW_MODE={dig:'Excavator · Dig',drive:'Excavator · Drive',truck:'Dump truck',mow:'Mower',skid:'Skid steer',walk:'On foot'};
function nowChip(){const w=wk.inside&&WK_RIDES[wk.inside]?WK_RIDES[wk.inside].n+(wk.inside==='ex'?(mode==='drive'?' · Drive':' · Dig'):''):NOW_MODE[mode]||'',
    t=dnTime(dn.t)+(weather.r>0.05?' · Rain':'');
  const a=$('#nowWhat'),b=$('#nowTime');if(a.textContent!==w)a.textContent=w;if(b.textContent!==t)b.textContent=t}
function bucketChip(){const b=bucketNow(),el=$('#bucketChip');if(el.hidden===!!b)el.hidden=!b;if(!b)return;
  const f=b.l/b.c,pct=Math.round(f*100),span=1+b.h,heaped=f>1.005;
  if($('#bucketChipName').textContent!==b.n)$('#bucketChipName').textContent=b.n;
  $('#bucketChipVal').textContent=`${(b.l*1.308).toFixed(2)} yd³ · ${pct}%`;$('#bucketChipBar').style.width=Math.min(100,f/span*100)+'%';$('#bucketChipFull').style.left=(100/span)+'%';
  $('#bucketChipSub').textContent=b.s?'Spilling over the rim':heaped?'Heaped over the rim':'';el.classList.toggle('heaped',heaped&&!b.s);el.classList.toggle('spill',b.s)}
// a heaped-full bucket still cutting: what it cuts and has no room for spills back over its sides, falling by the bucket
function exOver(v,dt){const a=Math.random()*6.283,x=mid.x+Math.cos(a)*0.5,z=mid.z+Math.sin(a)*0.5;
  if(inDig(x,z,0.5)){deposit(x,z,v,digC.slice(),digMix.slice(),0.9,mudAt(x,z),true);st.dirty=true;st.slumpT=2.5}
  st.spillT=0.5;for(let n=0;n<Math.min(3,Math.ceil(v*200));n++)spawn(mid,0.7)}
let memTick=0,memOver=false,prTry=null,prNoHelp=0;
// (Dec 15) a resolution the card just failed to hold (stepped down from, by its own time) is not climbed back to for 10 minutes
const prCap={pr:0,t:0};
const tabSeen={t:0};
// (v576) the graphics card's own time for a frame, in play (a WebGL timer query round the frame's drawing, read back a few
// frames later; ms is its running mean): the auto resolution steers by it. The frame rate alone can't tell a card with
// room to spare from one at its limit, both show 60: the owner's v573 tour sat at 2x with the card at 16 to 18 ms a frame
// (16.7 is all there is at 60 Hz), so every busy view dropped frames, 590 of them. The tour test (its own queries) and
// the Profiler's recording feed or replace it while they run: only one such query can be open at a time
const gpuT={ms:0,n:0,free:[],busy:[],hiN:0,on:false};   // on: the card can be timed here
function gpuTAdd(ms){gpuT.ms=gpuT.n?gpuT.ms+(ms-gpuT.ms)*0.06:ms;gpuT.n++}
{let gl=null,ext=null;try{gl=renderer.getContext();ext=gl.getExtension&&typeof gl.createQuery==='function'?gl.getExtension('EXT_disjoint_timer_query_webgl2'):null}catch(e){ext=null}
  if(ext){gpuT.on=true;const pr0=postRender;postRender=function(){const T=gpuT;let q=null;
    try{while(T.busy.length){const b=T.busy[0];if(!gl.getQueryParameter(b,gl.QUERY_RESULT_AVAILABLE))break;T.busy.shift();if(!gl.getParameter(ext.GPU_DISJOINT_EXT))gpuTAdd(gl.getQueryParameter(b,gl.QUERY_RESULT)/1e6);T.free.push(b)}
      const other=typeof tour!=='undefined'&&tour.on&&tour.gq||typeof PF!=='undefined'&&PF.on||renderer.xr.isPresenting;
      if(!other&&T.busy.length<4){q=T.free.pop()||gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q)}}catch(e){q=null}
    try{return pr0.apply(this,arguments)}finally{if(q){try{gl.endQuery(ext.TIME_ELAPSED_EXT);T.busy.push(q)}catch(e){}}}}}}
function frame(now){
  // frame cap (Graphics panel): skip this display refresh if the last frame was too recent
  if(gfxCur.fps&&!bench.on&&!vrOn()&&now-last<900/gfxCur.fps)return;
  if(fleetMeter)fleetMeter(now);
  gfxFrame(now-last);
  matPbrSync();
  // (the world all but stands still while a Graphics change gets ready behind the last picture, gfx.js gfxHold)
  const dt=gfxHold.ph?0.0005:Math.min(0.05,(now-last)/1000);last=now;crushT-=dt;
  // resolution changes and window resizes land here, before anything is drawn this frame
  if(viewDirty&&!renderer.xr.isPresenting){viewDirty=false;const want=bench.on?(bench.pr||maxPR):pr;if(renderer.getPixelRatio()!==want)renderer.setPixelRatio(want);resize()}
  // the map editor has the frame while it is open; the game stands still
  if(edOn){editorFrame(dt,now);return}
  // inputs (the island tour test pushes the left stick itself, tourtest.js)
  if(tour.on)tourStep(dt);
  keyAxes(dt);pollPad();vrPoll();
  const Lx=clamp(SL.x+KA.lx+PA.lx,-1,1),Ly=clamp(SL.y+KA.ly+PA.ly+(mode==='dig'||mode==='mow'||mode==='walk'?0:PA.thr),-1,1),Rx=clamp(SR.x+KA.rx+PA.rx,-1,1),Ry=clamp(SR.y+KA.ry+PA.ry,-1,1);
  let swingIn=0,stickIn=0,driveIn=0,turnIn=0,boomIn=-Ry,bucketIn=Rx;
  // Turn sensitivity (controls.js) scales every left / right
  const Ts=turnSens;
  if(mode==='dig'){swingIn=Lx*Ts;stickIn=Ly}else if(mode==='drive'){driveIn=Ly;turnIn=Lx*Ts}
  let tThr=0,tSteer=0,tBed=0;
  if(mode==='truck'){tThr=Ly;tSteer=clamp(Lx*Ts,-1,1);tBed=Ry;boomIn=0;bucketIn=0}
  // mower: one stick per lap bar; the left stick sideways spins it as well
  let mL=0,mR=0;
  if(mode==='mow'){mL=clamp(Ly+Lx*0.7*Ts,-1,1);mR=clamp(Ry-Lx*0.7*Ts,-1,1);boomIn=0;bucketIn=0}
  // on foot: the left stick walks, the right stick looks around
  if(mode==='walk'){boomIn=0;bucketIn=0}
  // skid steer: left stick drives, right stick runs the arms (up lowers them, as the boom) and the bucket (right dumps)
  let sDrive=0,sTurn=0,sArm=0,sCurl=0;
  if(mode==='skid'){sDrive=Ly;sTurn=Lx*Ts;sArm=-Ry;sCurl=-Rx;boomIn=0;bucketIn=0}
  // boat: the left stick is the throttle and the wheel; the right stick looks round
  let bThr=0,bSteer=0;
  if(mode==='boat'){bThr=Ly;bSteer=Lx*Ts;boomIn=0;bucketIn=0;if(camMode==='chase')orbitYaw-=Rx*1.6*dt}
  // dirt bike: the left stick is the throttle (back to brake) and the bars; the right stick looks round
  let kThr=0,kSteer=0;
  if(mode==='bike'){kThr=Ly;kSteer=Lx*Ts;boomIn=0;bucketIn=0;if(camMode==='chase')orbitYaw-=Rx*1.6*dt}
  // Dexter's heavy machines: the left stick drives; the right stick runs the dozer's blade or the loader's arms and bucket
  // (as the skid steer's), and looks round from the semi
  let hDrive=0,hTurn=0,hArm=0,hCurl=0;
  // run dry (fuel.js): the engine dies and the controls do nothing until you fill up
  if(fuelOut()){swingIn=stickIn=driveIn=turnIn=boomIn=bucketIn=0;tThr=tBed=0;mL=mR=0;sDrive=sTurn=sArm=sCurl=0}
  if(mode==='heavy'){hDrive=Ly;hTurn=Lx*Ts;boomIn=0;bucketIn=0;if(hvCur().K.trail||hvCur().K.car){if(camMode==='chase')orbitYaw-=Rx*1.6*dt}else{hArm=-Ry;hCurl=-Rx}}
  const res=st.res;
  st.swing-=swingIn*TU.exSwing*dt*res;
  st.a1=clamp(st.a1+boomIn*TU.exBoom*dt*res,...LIM.a1);
  st.a2=clamp(st.a2+stickIn*TU.exStick*dt*res,...LIM.a2);
  {const a3=st.a3;st.a3=clamp(st.a3+bucketIn*TU.exBucket*dt*res,...LIM.a3);st.a3v=dt>0?(st.a3-a3)/dt:0}
  if(bench.on){benchTick(dt);driveIn=0;turnIn=0;tThr=0;tSteer=0;tBed=0;mL=0;mR=0}
  updateTruck(dt,tThr,tSteer,tBed);updateMower(dt,mL,mR);if(bench.on){sDrive=sTurn=sArm=sCurl=0}updateSkid(dt,sDrive,sTurn,sArm,sCurl);
  siteTick();
  if(mode==='walk'&&!bench.on)updateWalker(dt,Lx,Ly,Rx*Ts,Ry);else updateWalker(dt,0,0,0,0);trimTick(dt);gunTick(dt);punchTick(dt);
  boatTick(dt,bThr,bSteer);lakeBoatsTick(dt);trainTick(dt);bikeTick(dt,kThr,kSteer);hvTick(dt,hDrive,hTurn,hArm,hCurl);crTick(dt);pbTick(dt);twinTick();
  statTick(dt);
  // what the mixer hears: hydraulic demand, a ram pushed against its stop (relief valve), tracks moving
  {const end=(v,l,i)=>(i>0.1&&v>=l[1]-1e-4)||(i<-0.1&&v<=l[0]+1e-4);
    sndIn.hyd=Math.abs(swingIn)+Math.abs(stickIn)+Math.abs(boomIn)+Math.abs(bucketIn)+Math.abs(driveIn)+Math.abs(turnIn);
    sndIn.relief=end(st.a1,LIM.a1,boomIn)||end(st.a2,LIM.a2,stickIn)||end(st.a3,LIM.a3,bucketIn);sndIn.track=Math.min(1,Math.abs(driveIn)+Math.abs(turnIn)*0.7);sndIn.pour=0}updateHeapClods();
  // drive
  // clay packed in the undercarriage (packTick, dirt.js) makes the tracks drag and turn slower
  const packK=1-Math.min(0.9,TU.packDrag*(st.pack||0)/PACK_CAP);
  st.yaw-=turnIn*TU.exTurn*dt*(1-0.5*(1-packK));
  // mud slows the tracks, and pushing on in it digs them in until they spin (bogTick, mud.js)
  const mudN=mudAt(st.x,st.z),mudK=packK**0.5*Math.max(0,1-0.5*mudN*TU.mudDrag)*bogTick(st,mudN,bench.on?0:driveIn,0.03,dt),ox=st.x,oz=st.z,w0=wallCount(st.x,st.z,st.yaw,EX_P,1.25);
  st.x+=Math.sin(st.yaw)*driveIn*TU.exTrack*mudK*dt;
  st.z+=Math.cos(st.yaw)*driveIn*TU.exTrack*mudK*dt;
  // stays on the mesa, the Family Island or a bridge deck
  [st.x,st.z]=landClamp(st.x,st.z,3.5,1.9);
  // the scarp face, ramp banks and stockpiles are too steep to climb: the tracks stop at their foot
  if(wallCount(st.x,st.z,st.yaw,EX_P,1.25)>w0){st.x=ox;st.z=oz}
  st.v=driveIn*TU.exTrack*mudK;blkPush(st,EX_C,EX_R,0.6,EX_P);hvPush(st,EX_C,EX_R);
  const sy=Math.sin(st.yaw),cy=Math.cos(st.yaw);
  // tracks rut loose fill and mud, crush clods, pick up mud and kick up a little dust (not off mud)
  if(!bench.on&&(Math.abs(driveIn)>0.05||Math.abs(turnIn)>0.05))for(const sd of [-1,1]){const tx=st.x+sd*1.1*cy,tz=st.z-sd*1.1*sy;
    const r=stampRut(tx,tz,st.yaw,0.26,1.6,dt*(1+2*st.spin));if(r){st.mud=Math.min(1,st.mud+dt*(r===2?0.2+0.6*st.spin:0.06));if(r===1)dustPuff(tx,hAt(tx,tz)+0.1,tz,dt*4)}
    // the front of each track splashes through puddles
    {const tv=driveIn*2.6*mudK,f=Math.sign(tv||1)*1.4;splashMud(tx+sy*f,tz+cy*f,st.yaw,tv,0.3,1,dt)}
    // spinning tracks throw mud off the back; driving through it flicks a little
    if(mudN>RUT_MUD){const bk=-Math.sign(driveIn||1)*1.7;flingMud(tx+sy*bk,hAt(tx,tz)+0.25,tz+cy*bk,st.yaw+(driveIn<0?Math.PI:0),2+5*st.spin,(st.spin*40+Math.abs(driveIn)*4)*mudN,dt)}}
  packTick(dt,bench.on?0:driveIn,bench.on?0:turnIn);
  if(crushT<=0)crushT=0.1;
  let gi=0;const sample=(lx,lz)=>mGround(st,gi++,st.x+lx*cy+lz*sy,st.z-lx*sy+lz*cy);
  const hf=(sample(-1.1,1.8)+sample(1.1,1.8))/2,hb=(sample(-1.1,-1.8)+sample(1.1,-1.8))/2;
  const hr=(sample(1.1,1.8)+sample(1.1,-1.8))/2,hl=(sample(-1.1,1.8)+sample(-1.1,-1.8))/2;
  const k=Math.min(1,dt*8);
  st.y+=((hf+hb)/2-0.18*st.sink-st.y)*k; st.pitch+=(-Math.atan2(hf-hb,3.6)-st.pitch)*k; st.roll+=(Math.atan2(hr-hl,2.2)-st.roll)*k;
  machine.position.set(st.x,st.y,st.z); machine.rotation.set(st.pitch,st.yaw,st.roll);
  house.rotation.y=st.swing;
  // the cab's joysticks lean the way the sticks are pushed while the arm is worked
  exJoyTick(dt,mode==='dig'?[Lx,Ly]:[0,0],mode==='dig'?[Rx,Ry]:[0,0]);
  boomP.rotation.x=-st.a1; stickP.rotation.x=-st.a2; bucketP.rotation.x=-st.a3;
  machine.updateMatrixWorld(true); updateLinkage(); jointJ.updateMatrixWorld(); updateRams(); updateHoses();
  tipMark.getWorldPosition(tip); midMark.getWorldPosition(mid); bucketP.getWorldQuaternion(q);
  updateBox(dt);cplTick(dt);blkTick(dt);

  // dig
  const g=hAt(tip.x,tip.z);
  st.below=tip.y<g&&!blkHit(tip.x,tip.y,tip.z);
  // soil at the teeth sets how hard the arm works; a full bucket pushing on barely moves
  {const ti=Math.max(0,Math.min(N,Math.round(gI(tip.x)))),tj=Math.max(0,Math.min(N,Math.round(gJ(tip.z))));
    st.soil=st.below?matAt(tj*V+ti,tip.y):-1;
    st.res=st.soil<0?1:soilRes(tj*V+ti,tip.y)*(st.load>=TU.exCap-0.002?0.5:1);
    // the hammer and the auger get through hard ground faster; a bare coupler or the thumb hardly goes in (coupler.js)
    if(st.soil>=0)st.res=cplRes(st.res);
    if(st.soil===2&&!st.seenSand){st.seenSand=true;toast(say('sand'),'',3200)}
    if(st.soil===3&&!st.seenRock){st.seenRock=true;toast(say('rock'),'',3000)}
    if(padUsed&&st.soil>=0&&(Math.abs(swingIn)+Math.abs(stickIn)+Math.abs(boomIn)+Math.abs(bucketIn))>0.1)rumbleDig(0.15+0.55*(1-SOIL[st.soil].h))}
  if(st.below&&(!bench.on||bench.kind==='load')){
    // another attachment on the coupler works the ground its own way (coupler.js)
    if(cpl.fit!=='bucket')cplWork(dt);
    // the bucket cuts as deep as its teeth only with them leading; dragged flat it skims (bkCut). It fills over the
    // stroke, as the backhoe's does: only teeth moving through the ground bring dirt in, at a rate that goes with how fast
    // they move (TU.exCutV) and how thick a cut they take (TU.exThick), so a good stroke in loam fills it in about
    // TU.exFillT; hard ground slows the arm and so the filling too
    // It heaps over its rim to TU.bkHeap past full; what it cuts beyond that spills back over the sides (exOver)
    else{
      const cp=bkCut(g,dt),tv=bkPrevOk&&dt>0?bkVel.length()/dt:0,rate=TU.exCap/TU.exFillT*clamp(tv/TU.exCutV,0,1.25)*ss(0,TU.exThick,g-cp.y);
      const hcap=TU.exCap*(1+TU.bkHeap),room=Math.max(0,hcap-st.load),want=rate*dt,cut=want>1e-6?dig(cp,want):0,got=Math.min(cut,room);
      if(cut>got+1e-7){exOver(cut-got,dt);if(!fullWarned){toast(say('bucketFull'));fullWarned=true}}
      if(got>0){const f=got/(st.load+got);for(let q=0;q<3;q++)st.loadC[q]+=(digC[q]-st.loadC[q])*f;for(let q=0;q<4;q++)st.loadMix[q]+=(digMix[q]-st.loadMix[q])*f;
        st.loadWet+=((underWater(tip)?1:mudAt(tip.x,tip.z))-st.loadWet)*f;
        st.load+=got;statDug(got);st.dirty=true;st.slumpT=2.5;if(Math.random()<0.5)spawn(tip.clone().setY(g+0.05),1.2)}
    }
  }
  if(st.load<TU.exCap)fullWarned=false;st.spillT=Math.max(0,(st.spillT||0)-dt);
  // spill: bucket interior points along local -y
  const up=tmp.set(0,-1,0).applyQuaternion(q).y;
  const f=clamp((0.25-up)/0.5,0,1);
  let pourA=0,pourY=0;
  // dirt leaving the bucket goes into the truck bed under it (what does not fit spills) or onto the ground
  const exDrop=(out,spr)=>{
    if(inBed(mid)&&tr.load<TU.trCap){const take=Math.min(out,TU.trCap-tr.load);if(take>0){const f=take/(tr.load+take);for(let q=0;q<3;q++)tr.loadC[q]+=(st.loadC[q]-tr.loadC[q])*f;for(let q=0;q<4;q++)tr.loadMix[q]+=(st.loadMix[q]-tr.loadMix[q])*f;tr.loadWet+=(st.loadWet-tr.loadWet)*f;if(padUsed)rumbleDig(Math.min(0.5,0.12+take*25))}tr.load+=take;
      if(out-take>0){deposit(mid.x,mid.z,out-take,st.loadC,st.loadMix,spr,st.loadWet);st.dirty=true;st.slumpT=2.5}
      if(!tr.loadedOnce){tr.loadedOnce=true;toast(say('truckFirst'),'good')}
      if(tr.load>=TU.trCap*0.99&&!tr.fullWarned){tr.fullWarned=true;toast(say('truckFull'),'',3500)}}
    else{deposit(mid.x,mid.z,out,st.loadC,st.loadMix,spr,st.loadWet);st.dirty=true;st.slumpT=2.5}};
  st.stuck=Math.min(st.stuck||0,st.load);
  // sticky clay: when it starts to pour, part of the load (stickFrac) clings to the bucket and stays in it, taking up
  // room, until it is shaken out with the curl
  if(f>0&&st.load-st.stuck>0.0005){
    if(!st.pouring){st.pouring=true;dirtThud(mid,0.3+st.load/TU.exCap);st.stuck=Math.min(st.load,TU.exCap*0.4,st.stuck+(st.load-st.stuck)*stickFrac(st.loadMix,st.loadWet))}
    const out=Math.min(st.load-st.stuck,f*(0.35+st.load*1.6)*TU.exPour*dt);
    st.load-=out;pourA=out/dt;sndIn.pour=out/dt;
    const bed=inBed(mid);pourY=bed?mid.y-(tl.y-heapTop()):hAt(mid.x,mid.z);
    exDrop(out,dropSpread(mid.y-pourY));
    for(let n=0;n<Math.ceil(out*80);n++)spawn(mid,0.8);
    if(st.load-st.stuck<0.0005){st.load=st.stuck;if(st.stuck>TU.exCap*0.06&&!st.seenStick){st.seenStick=true;toast(say('claySticks'),'',4200)}}
  }else st.pouring=false;
  {const fell=shakeOut(st,st.a3v||0,TU.exBucket*0.45,st.a3<=LIM.a3[0]+1e-4||st.a3>=LIM.a3[1]-1e-4,clamp((0.5-up)/0.75,0,1),dt);
    if(fell>0){st.stuck-=fell;st.load-=fell;exDrop(fell,1);if(st.stuck<0.0005){st.load=Math.max(0,st.load-st.stuck);st.stuck=0}
      if(st.jolt){dirtThud(mid,0.25+fell*3);if(!inBed(mid))shakeClods(mid.x,mid.z,fell);for(let n=0;n<Math.ceil(fell*120);n++)spawn(mid,0.7);rumble(120,0.4)}}}
  pourStream(streams[0],mid,pourY,pourA,st.loadC,now/1000);
  // a heaped bucket swung or lifted fast loses crumbs over the rim; what is heaped over full sheds faster, and slowly
  // even held still, unless the bucket is curled up tight
  {const armV=Math.abs(swingIn)*TU.exSwing+Math.abs(boomIn)*TU.exBoom+Math.abs(stickIn)*TU.exStick;
    if(f===0&&!st.below&&st.load>TU.exCap&&(!bench.on||bench.kind==='load')){const tuck=clamp((up-0.55)/0.4,0,1),out=Math.min(st.load-TU.exCap,(st.load-TU.exCap)*(0.08+0.9*armV)*(1-0.85*tuck)*TU.exSpill*dt);
      if(out>1e-6){st.load-=out;exDrop(out,1.2);if(out>0.02*TU.exCap*dt)st.spillT=0.4;if(Math.random()<dt*(4+armV*20))spawn(mid,0.5)}}
    if(f===0&&!st.below&&(!bench.on||bench.kind==='load')&&st.load>TU.exCap*0.7&&armV>0.2){const out=Math.min(st.load,(st.load/TU.exCap-0.7)/0.3*armV*0.006*TU.exSpill*dt);st.load-=out;
      if(inBed(mid))tr.load=Math.min(TU.trCap,tr.load+out);else{deposit(mid.x,mid.z,out,st.loadC,st.loadMix,1,st.loadWet);st.dirty=true}
      if(Math.random()<armV*dt*8)spawn(mid,0.4)}}
  // gas main
  st.strikeCd-=dt;
  if(Math.abs(tip.x)<12&&Math.hypot(tip.y-PIPE_Y,tip.z-PIPE_Z)<PIPE_R+0.07&&st.strikeCd<=0){
    st.strikes++;st.strikeCd=2.5;shake=reduceMotion?0:0.45;
    const fl=$('#flash');fl.style.opacity='0.45';setTimeout(()=>fl.style.opacity='0',180);
    toast(say('strike'),'bad',3000);rumble(600,1);
  }
  if(!bench.on)caveTick(dt);slopeTick(dt);
  // terrain
  // slump passes by the second (as many as 60 FPS took), so a phone settles a heap as a PC does
  if(st.slumpT>0){st.slumpT-=dt;st.slAcc=(st.slAcc||0)+dt*180*GRID_K;for(;st.slAcc>=1;st.slAcc--)if(slump())st.dirty=true}
  if(st.dirty){
    updateTufts(dI0-1,dI1+1,dJ0-1,dJ1+1);lawnTerrain();
    updateTerrain();st.dirty=false;site.dirty=true;mapDirty=true;blkTerrainMoved();
    winOn=false;
    if(!st.exposed&&inDig(-12,PIPE_Z+CELL)&&inDig(12,PIPE_Z-CELL)){
      const jz=Math.round(gJ(PIPE_Z));
      outer:for(let j=jz-1;j<=jz+1;j++)for(let i=Math.round(gI(-12));i<=Math.round(gI(12));i++)
        if(H[j*V+i]<PIPE_Y+PIPE_R+0.17){st.exposed=true;toast(say('exposed'),'good',2800);break outer}
    }
  }
  // HUD
  hudT-=dt;
  if(hudT<=0)mapsTick(0.1);
  if(hudT<=0){hudT=0.1;
    // the job gauges (#status) are hidden by the stylesheet unless a skin shows them: checked once a second, written only when seen
    // the job card shows the rows for what you are running (none: the card hides); the top bar's chip says what you are in
    {const dg=mode==='dig'||mode==='drive',rows=[['bucketPanel',dg||mode==='skid'],['trenchRow',dg],['truckRow',dg||mode==='truck'],['lawnRow',mode==='mow'||mode==='walk'&&trim.on]];let any=false;
      for(const [id,s] of rows){const el=$('#'+id);any=any||s;if(el.hidden===s){el.hidden=!s;stVisT=0}}const se=$('#status');if(se.hidden===any)se.hidden=!any}
    if((stVisT-=0.1)<=0){stVisT=1;stVis=$('#status').offsetParent!==null;nowChip()}
    // the action dock and the Use button (ctx.js); the box button's words
    ctxTick();{const bb=$('#boxBtn'),t=TB.hooked?'Drop box':'Hook box';if(bb.textContent!==t)bb.textContent=t}
    // in the skid steer the bucket line is its bucket
    const skm=mode==='skid',bl=skm?sk.load:st.load,pct=Math.round(bl/(skm?TU.skCap:TU.exCap)*100);
    if(stVis){$('#bucketVal').textContent=`${(bl*1.308).toFixed(2)} yd³ · ${pct}%`;
    $('#bucketBar').style.width=pct+'%';
    $('#bucketPanel').classList.toggle('full',pct>=99)}bucketChip();
    const dep=h0At(tip.x,tip.z)-tip.y;
    if(!stVis);else if(skm){const sd=h0At(skTip.x,skTip.z)-skTip.y;$('#tipVal').textContent=`${(Math.abs(sk.v)*2.237).toFixed(1)} mph · edge ${(Math.abs(sd)*3.281).toFixed(1)} ft ${sd>0?'below':'above'} grade`}else
    $('#tipVal').textContent=(dep>0?`Tip ${(dep*3.281).toFixed(1)} ft below grade`:`Tip ${(-dep*3.281).toFixed(1)} ft above grade`)+(st.soil>=0?` · ${SOIL[st.soil].n}`:'');
    let c=0;for(const kk of trenchK)if(H0[kk]-H[kk]>=0.85)c++;
    const tp=trenchK.length?(st.tpLast=Math.round(c/trenchK.length*100)):(st.tpLast||0);
    if(tp>=100&&!st.done){st.done=true;st.doneT=now;const s=Math.round((now-(st.startT||now))/1000);
      toast(say('trenchDone',{time:`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`,strikes:st.strikes?` · ${st.strikes} strike${st.strikes>1?'s':''}`:' · no strikes',caves:st.caves?` · ${st.caves} cave-in${st.caves>1?'s':''}`:''}),'good',6000)}
    const secs=st.startT?Math.round(((st.done?st.doneT:now)-st.startT)/1000):0;
    if(stVis){$('#trenchVal').textContent=`${tp}% · ${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')}`;
    $('#trenchBar i').style.width=tp+'%';
    $('#truckVal').textContent=`${(tr.load*1.308).toFixed(1)} / 12 yd³`;
    $('#truckBar').style.width=Math.round(tr.load/TU.trCap*100)+'%';
    $('#haulVal').textContent=(mode==='truck'?`${Math.round(Math.abs(tr.v)*2.237)} mph · ${tr.shiftT>0?'N':tr.gear>0?'D':'R'} · `:'')+`Hauled ${(tr.hauled*1.308).toFixed(1)} yd³`}
    // in Mow mode the lawn takes the bucket's place, so the card keeps its height
    lawnsTick(dt);
    {if(!$('#lawnRow').hidden&&stVis){const lp=Math.floor(lawnPct()*100),ls=lawn.startT?Math.round(((lawn.done?lawn.doneT:now)-lawn.startT)/1000):0;
        $('#lawnVal').textContent=`${lp}% · ${Math.floor(ls/60)}:${String(ls%60).padStart(2,'0')}`;$('#lawnBar i').style.width=lp+'%';
        $('#mowVal').textContent=mode==='mow'?`${(Math.abs(mw.v)*2.237).toFixed(1)} mph · blades ${mw.load>0.2?'cutting':'on'}`:`Trimmer line ${trimIn(trim.line)} in · spool ${Math.round(trim.spool/0.3048)} ft${trim.line<TU.trimMin?' · bump it':''}`}}
    const gv=$('#gasVal');if(stVis){
    gv.textContent=st.strikes?`Gas main: ${st.strikes} strike${st.strikes>1?'s':''}`:st.exposed?'Gas main: exposed ✓':'Gas main: buried';
    gv.style.color=st.strikes?'var(--danger)':st.exposed?'var(--ok)':''}
  }
  // flying dirt
  particlesTick(dt);dustTick(dt);grimeTick();pebTick(dt);mtnTick();mdlTick(dt);islandFleet.tick(dt);wkMdlPose();
  // groundwater, the tailgate stream and the dirt sounds
  digTilesTick(dt);if(!bench.on)waterTick(dt);mudTick(dt);rainTick(dt);if(typeof isleTick==="function")isleTick(dt);if(typeof seasonTick==="function")seasonTick(dt);if(typeof roomLightsTick==="function")roomLightsTick(dt);if(typeof windTick==="function")windTick(dt);if(typeof litterTick==="function")litterTick(dt);if(typeof sfTick==="function")sfTick(dt);if(typeof twTick==="function")twTick(dt);if(typeof sfPaperTick==="function")sfPaperTick(dt);if(typeof printsTick==="function")printsTick(dt);if(typeof washTick==="function")washTick(dt);if(typeof birdsTick==="function")birdsTick(dt);if(typeof smkTick==="function")smkTick(dt);if(typeof critTick==="function")critTick(dt);if(typeof leafTick==="function")leafTick(dt);lakeTick(dt);grassTick(dt);jesTick(dt);mainTick(dt);marinaTick(dt);tfTick(dt);if(typeof carLightsTick==="function")carLightsTick(dt);if(typeof dressTick==="function")dressTick(dt);stlTick(dt);talkTick(dt);townTick(dt);neighborhood.tick(dt);cedar.tick(dt);victorian.tick(dt);barTick(dt);if(typeof pubTick==="function")pubTick(dt);if(typeof rtTick==="function")rtTick(dt);petsTick(dt);if(typeof dogsTick==="function")dogsTick(dt);brTick(dt);treesTick(dt);plantTick();
  pourStream(streams[1],tr.pourP,hAt(tr.pourP.x,tr.pourP.z),tr.pourRate,tr.loadC,now/1000);
  dirtSndTick(dt);
  // bucket load visual
  const lv=Math.max(st.load,st.stuck);loadMesh.visible=lv>0.01;
  if(loadMesh.visible){ldMoundSet(loadMesh,lv/TU.exCap,TU.bkHeap);tintLoad(loadMesh.material,st.loadC)}
  // camera
  const hy=st.yaw+st.swing;
  if(camMode==='chase'){
    let cyaw,cd=camDist,op=orbitPitch;
    if(mode==='truck'){look.set(tr.x,tr.y+1.6,tr.z);cyaw=tr.yaw+Math.PI+orbitYaw;cd=camDist+3}
    else if(mode==='skid'){look.set(sk.x+Math.sin(sk.yaw)*1.2,sk.y+1.0,sk.z+Math.cos(sk.yaw)*1.2);cyaw=sk.yaw+Math.PI+orbitYaw;cd=camDist*0.7}
    else if(mode==='boat'){const b=btCur();look.set(b.x+Math.sin(b.yaw)*0.8,b.y+1.0,b.z+Math.cos(b.yaw)*0.8);cyaw=b.yaw+Math.PI+orbitYaw;cd=camDist*0.85}
    else if(mode==='heavy'){const h=hvCur(),f=h.K.hoe?h.camF:1;look.set(h.x+Math.sin(h.yaw)*f,h.y+1.6,h.z+Math.cos(h.yaw)*f);cyaw=h.yaw+Math.PI+orbitYaw+(h.K.hoe?h.camO:0);cd=camDist*h.K.cam}
    else if(mode==='bike'){look.set(bk.x+Math.sin(bk.yaw)*0.6,bk.y+1.0,bk.z+Math.cos(bk.yaw)*0.6);cyaw=bk.yaw+Math.PI+orbitYaw;cd=camDist*0.55}
    else if(mode==='mow'){look.set(mw.x+Math.sin(mw.yaw)*0.8,mw.y+0.7,mw.z+Math.cos(mw.yaw)*0.8);cyaw=mw.yaw+Math.PI+orbitYaw;cd=camDist*0.6}
    else if(mode==='walk'){look.set(wk.x,wk.y+1.35,wk.z);cyaw=wk.view+Math.PI+orbitYaw;cd=camDist*0.5;
      // inside Jessica's cottage the roof lifts off and the camera looks down from above the walls
      if(jesIn){cd=camDist*0.42;op=Math.max(op,1.05)}}
    else{const fx=Math.sin(hy),fz=Math.cos(hy);look.set(st.x+fx*4,st.y+0.8,st.z+fz*4);cyaw=hy+Math.PI+orbitYaw}
    // any turn of orbitYaw since the last frame is yours (mouse, drag, stick or pad)
    if(Math.abs(orbitYaw-camOY)>1e-5)camUserT=now;
    // the orbit camera keeps its bearing as the machine turns under it (on foot the view is yours to turn already)
    if(camFree&&mode!=='walk'){const base=cyaw-orbitYaw;if(camBase!==null){const d=Math.atan2(Math.sin(base-camBase),Math.cos(base-camBase));orbitYaw-=d;cyaw-=d}camBase=base}else camBase=null;
    // the chase camera drifts back behind a machine on the move a while after you last turned it (not on foot, where the
    // view steers you, nor at the excavator's controls, where it already follows the swing)
    const spd=firstCam?0:Math.hypot(look.x-camLkP.x,look.z-camLkP.z)/Math.max(dt,1e-3);camLkP.copy(look);
    if(!camFree&&mode!=='walk'&&mode!=='dig'&&TU.camBack>0&&now-camUserT>TU.camBack*1000&&spd>1){
      const o=Math.atan2(Math.sin(orbitYaw),Math.cos(orbitYaw)),n=o*Math.exp(-dt*1.4);cyaw+=n-orbitYaw;orbitYaw=n}
    camOY=orbitYaw;
    // the machine's own turn is eased so the camera swings round behind it rather than snapping with it; your own turn
    // (orbitYaw) goes straight through so the mouse feels direct. On foot the view is the steering, so it isn't eased
    const base=cyaw-orbitYaw;
    if(firstCam||mode==='walk')camBS=base;else camBS+=Math.atan2(Math.sin(base-camBS),Math.cos(base-camBS))*(1-Math.exp(-dt*6*TU.camFollow));
    const yw=camBS+orbitYaw;
    if(firstCam)camLk.copy(look);else camLk.lerp(look,1-Math.exp(-dt*14));
    camT.set(camLk.x+Math.sin(yw)*Math.cos(op)*cd,camLk.y+Math.sin(op)*cd,camLk.z+Math.cos(yw)*Math.cos(op)*cd);
    camT.y=Math.max(camT.y,surfAt(camT.x,camT.z,mode==='walk'?wk.y+1:undefined)+1.2,WATER+0.9);
    // on foot in a shop or a house the camera stays in the room (interiors.js)
    if(mode==='walk'){rmCamClip(camLk,camT);barCamClip(camT)}
    if(firstCam){camera.position.copy(camT);firstCam=false}else camera.position.lerp(camT,1-Math.exp(-dt*25));
    camera.lookAt(camLk);
  }else{
    // the seat's eye point and its straight-ahead look, turned by where you have turned your head (fpl)
    if(mode==='truck')fpEye(sprung,-0.55,1.6,1.72,0.25,-1.5,12.05);
    else if(mode==='skid')fpEye(skid,0,1.72,0.0,0,-0.9,4.5);
    else if(mode==='boat'){const b=btCur();fpEye(b.g,b.eye[0],b.eye[1],b.eye[2],0,-1.5,8)}
    else if(mode==='heavy')fpEye(hvCur().g,...(hvCur().eye||hvCur().K.eye));
    else if(mode==='bike')fpEye(bike,0,1.62-bk.comp,-0.12,0,-0.35,1);
    else if(mode==='mow')fpEye(mower,0,1.42,-0.12,0,-1.45,4.48);
    else if(mode==='walk'){const p=fpl.pitch,fx=Math.sin(wk.view),fz=Math.cos(wk.view);camera.position.set(wk.x+fx*0.1,wk.y+plyEye()-0.12+wkBody.position.y,wk.z+fz*0.1);
      look.set(camera.position.x+fx*Math.cos(p)*5,camera.position.y+Math.sin(p)*5,camera.position.z+fz*Math.cos(p)*5)}
    else fpEye(house,-0.72,2.15,0.3,0.45,-1.75,5.5);
    camera.lookAt(look); firstCam=true;
  }
  // the gun into his hands once the camera is where it will be drawn from: in first person it is held in the view, and
  // placed before the camera moved it trailed a frame behind (jittering, and swinging out of sight on a quick turn)
  gunPlace();barPlace();
  fpTick(dt);
  if(bench.on)benchCamera();
  if(viewPin)viewPinApply();
  if(photoOn)photoCam(dt);
  if(ply.on)plyCam(dt);
  // VR: the rig goes to the seat and the headset looks round from there (vr.js)
  if(vrOn())vrFrame(dt);
  updateSound(dt);
  if(shake>0){shake-=dt;camera.position.x+=(Math.random()-0.5)*0.25;camera.position.y+=(Math.random()-0.5)*0.25}
  gunCamFx(dt);
  sky.position.copy(camera.position);
  const fv=mode==='boat'?btCur():mode==='heavy'?hvCur():mode==='bike'?bk:mode==='truck'?tr:mode==='mow'?mw:mode==='skid'?sk:mode==='walk'?wk:st;sun.position.set(fv.x,fv.y,fv.z).addScaledVector(LIGHT_DIR,SUN_D); sun.target.position.set(fv.x,fv.y,fv.z);
  {const o=groundOcc.value;o[0].set(st.x,st.z,st.yaw,0);o[2].set(tr.x,tr.z,tr.yaw,0)}
  timeU.value=now/1000;
  if(shNoMap())renderer.shadowMap.needsUpdate=true;shadowProxyTick();if(typeof contactTick==='function')contactTick();slpTick();lawnLod();tuftLod();brushLod();turfLod();rainCover();if(vr.fake)vrFakeHead();shLogTick();stepT(warmAllTick);stepT(warmLaterTick);stepT(warmDrawTick);stepT(loadMadeTick);stepT(warmNearTick);stepT(warmFarTick);stepT(ltOtherTick);loadReportTick();repHudTick();shBenchTick();stepT(gpuWarmTick);if(gfxHold.ph!==1)stepT(shGateTick);gfxHold.tick();if(loadDraw()){if(typeof inRoomDraw==='function')stepT(inRoomDraw);if(typeof stProbeDraw==='function')stepT(stProbeDraw);if(typeof stBakeDraw==='function')stepT(stBakeDraw);const wm=warmPre(),d0=performance.now(),di=drawInfo();postRender();gfxHold.drawn();loadDrawn();drawNew.on=false;warmPost(wm);if(performance.now()-d0>80)drawSlow(d0,di);stepT(viewShotTick);photoAfter()}if(vrOn())vrAfter();
  // (Dec 15: and the whole frame, when it took a second or more while loading or just after: the owner's v615 loads still
  // had 5 to 10 s blocks no mark covered, each starting as a shader pass finished)
  if(!stepT.on&&stepT.on!==0)try{stepWrap()}catch(e){}else if(stepT.on&&LOADP.done&&performance.now()-(PF_BOOT.done||0)>60000)stepT.on=0;
  {const d=performance.now()-now;if(d>=1000&&d<120000&&(!LOADP.done||performance.now()-(PF_BOOT.done||0)<60000))try{pfMark('Slow frame, whole',now,`${stepT.ms|0} ms of it in named steps (${stepT.who||'none'}) · ${loadHold()?'held, nothing drawn':'drawn'} · ${renderer.info.programs.length} shaders`)}catch(e){}stepT.ms=0;stepT.who=''}
  if(bench.on)benchSample(dt);
  fpsFrames++;fpsTime+=dt;
  if(fpsTime>=0.5||now-fpsT0>=550){
    // the frame rate as the clock has it (dt is capped at 0.05 s, so counted in game time it never read under 20)
    const f=Math.round(fpsFrames/Math.max(fpsTime,(now-fpsT0)/1000));fpsT0=now;
    const fe=$('#fpsVal');fe.textContent=f;fe.style.color=f>=50?'var(--ok)':f>=30?'var(--gas)':'var(--danger)';
    // auto resolution: step down when slow (under 56 fps, continuing below 1x, to PR_MIN, a soft
    // picture being better than a slow one; twice as fast under 20); step back up only after a long steady run, and
    // never within 30 s of a step down. Only in play: the start card's warm-up frames don't count
    // (v574) not while the page is hidden or covered, nor for 6 s after it shows again: the browser then runs the frame about
    // once a second, which read as an unplayable 1 fps, and over a few hidden loads the Graphics guard below stepped the
    // owner's saved High down to Low (the PC runs of Dec 7, when Chrome put another tab in front)
    const play=!bench.on&&!vrOn()&&help.hidden&&!loadHold()&&!document.hidden&&now-tabSeen.t>6000;
    // (Dec 8) a step down that did not help is taken back. Fewer pixels only help when the graphics card is what the
    // frame waits on; in town the owner's PC waits on the game's own code (the tour's main thread time), and there the
    // steps down (1.69x to 1.19x within two minutes of loading, v536) cost sharpness for nothing. Three seconds after a
    // step the frame rate is set against what it was: under 8% better, the resolution goes back and stays for 90 s
    // (the Graphics guard below then counts it as at its floor, so a really slow picture still steps the level down)
    islandFleet.sample(f,play&&gfxCur.auto);
    if(prTry){if(!play)prTry=null;else if(++prTry.n>1){prTry.s+=f;if(prTry.n>=7){const a=prTry.s/6;
      if(a<prTry.f0*1.08){const p1=pr;pr=prTry.p0;viewDirty=true;prNoHelp=now+90000;lowN=0;if(LOADP.done)pfMark('Resolution put back',performance.now(),`${p1}x to ${pr}x: ${a.toFixed(0)} fps at the lower one against ${prTry.f0} before, so the graphics card is not what holds the frame`)}prTry=null}}}
    // (Dec 22) and where the card is timed, only when its own time is near the frame's (or under 30 fps): the owner's v654
    // tour walked Main Street at 0.75x, a soft picture, with the card at 12 ms and the game's own code at 17.
    // (v658) never before the card has been timed, nor for a few slow frames as the cover lifts (v657 went to 0.75x at
    // "8 fps" there and stayed for two minutes); and below the screen's own pixels only when the card is past 18 ms
    if(play&&gfxCur.auto&&!prTry&&now>prNoHelp&&pr>Math.min(PR_MIN,maxPR)&&f<56&&(!gpuT.on||gpuT.n>60&&gpuT.ms>(pr>1?14.5:18))){if(++lowN>=(f<20?2:3)){const p0=pr;pr=Math.max(Math.min(PR_MIN,maxPR),pr>1?1:0,pr-(f<20?0.5:0.25));viewDirty=true;lowN=0;prHold=now+30000;if(pr<p0)prTry={p0,f0:f,n:0,s:0};if(LOADP.done)pfMark('Resolution changed',performance.now(),`${p0}x to ${pr}x at ${f} fps`)}}else lowN=0;
    // and back to the screen's own pixels as soon as the card would manage them, whatever the frame rate: at 50 fps held
    // by the game's own code the way up below (58 and over) never came
    if(play&&gfxCur.auto&&!prTry&&pr<Math.min(1,maxPR)-0.01&&gpuT.n>60&&now>prHold&&gpuT.ms*Math.pow(Math.min(1,maxPR)/pr,1.2)<17){if(++gpuT.upN>=4){const p0=pr;pr=Math.min(1,maxPR);viewDirty=true;gpuT.upN=0;gpuT.n=0;hiN=0;prHold=now+30000;if(LOADP.done)pfMark('Resolution changed',performance.now(),`${p0}x to ${pr}x: the graphics card has room (${gpuT.ms.toFixed(1)} ms)`)}}else gpuT.upN=0;
    // (v576) by the card's time where it is measured: over 15.6 ms for 3 s above 1x, a step down (it has no room left at 60 Hz);
    // and a step up only when the card would still be under 13.5 ms with the extra pixels
    const gms=gpuT.n>60?gpuT.ms:0;
    if(play&&gfxCur.auto&&!prTry&&gms>15.6&&pr>1&&pr>Math.min(PR_MIN,maxPR)){if(++gpuT.hiN>=3){const p0=pr;prCap.pr=p0;prCap.t=now+600000;pr=Math.max(1,pr-0.25);viewDirty=true;gpuT.hiN=0;gpuT.n=0;hiN=0;prHold=now+30000;if(LOADP.done)pfMark('Resolution changed',performance.now(),`${p0}x to ${pr}x: the graphics card took ${gms.toFixed(1)} ms a frame`)}}else gpuT.hiN=0;
    if(!bench.on&&!vrOn()&&gfxCur.auto&&f>=58&&pr<maxPR&&now>prHold&&(now>prCap.t||Math.min(maxPR,pr+0.25)<prCap.pr-0.01)&&(!gms||gms*Math.pow(Math.min(maxPR,pr+0.25)/pr,2)<13.5)){if(++hiN>=8){const p0=pr;pr=Math.min(maxPR,pr+0.25);viewDirty=true;hiN=0;if(LOADP.done)pfMark('Resolution changed',performance.now(),`${p0}x to ${pr}x at ${f} fps`)}}else hiN=0;
    // (Dec 15) where the resolution settled is kept for the next load (gfx.js prKept), so it starts there
    // (and looked up once more as play starts: the v617 loads all began at 1.57x again, the start-up look not finding it)
    if(!prKeep.ap&&LOADP.done){prKeep.ap=1;heapMark('as play starts');const s=gfxCur.auto?prKept():0;if(s&&s<pr-0.01){pr=Math.max(Math.min(1,maxPR),s);viewDirty=true;prKeep.v=pr;pfMark('Resolution changed',performance.now(),'to '+pr.toFixed(2)+'x, where it settled last time')}}
    if(play&&gfxCur.auto&&LOADP.done&&pr!==prKeep.v&&now>prKeep.t){prKeep.v=pr;prKeep.t=now+5000;try{localStorage.setItem('bhd_prKeep',JSON.stringify({k:prKeep.k(),pr}))}catch(e){}}
    // graphics guard: still slow at the lowest resolution (under 40 fps on Ultra, under 26 on the others), or under 15
    // at any resolution, and the setting steps down one level (gfx.js): after about 15 s, about 8 s under 20 fps and
    // about 4 s under 15, so an unplayable picture never lasts
    if(play&&!edOn&&!navigator.webdriver&&GFX_DOWN[gfxKey]&&f<(gfxKey==='ultra'?40:26)&&(pr<=PR_MIN+0.01||f<15||now<prNoHelp||gpuT.on&&pr<=1.01&&gpuT.n>60&&gpuT.ms<=18)){ultraLowN+=f<15?4:f<20?2:1;if(ultraLowN>=30)ultraGuard(f)}else ultraLowN=0;
    {const re=$('#resVal'),low=gfxCur.auto&&pr<maxPR-0.01;re.textContent=pr.toFixed(2).replace(/0$/,'')+'x';re.style.color=low?'var(--gas)':'';re.title=low?`Resolution lowered from ${maxPR}x to hold the frame rate`:''}
    // (Dec 8) graphics memory on the meter, from what the game has asked the card to hold (core.js gpuMem): amber past
    // four fifths of the budget (Tuning memBudget, MB; 0 no budget), red over it, and once over, a line in the load report
    if((memTick=(memTick+1)%6)===0){const m=gpuMem(),mb=(m.textures+m.geometry+m.targets+m.screen)/1048576,bud=TU.memBudget||0;let e=$('#memVal');
      if(!e){e=document.createElement('b');e.id='memVal';$('#resVal').parentNode.append(' · ',e)}
      e.textContent=mb>=1000?(mb/1024).toFixed(2)+' GB':Math.round(mb)+' MB';e.style.color=bud&&mb>bud?'var(--danger)':bud&&mb>bud*0.8?'var(--gas)':'';
      e.title=`Graphics memory: pictures ${Math.round(m.textures/1048576)} MB, meshes ${Math.round(m.geometry/1048576)} MB, screen and depth ${Math.round((m.screen+m.targets)/1048576)} MB`+(bud?` (budget ${bud} MB)`:'');
      if(bud&&mb>bud&&!memOver&&LOADP.done){memOver=true;pfMark('Graphics memory over budget',performance.now(),`${Math.round(mb)} MB of ${bud} MB: pictures ${Math.round(m.textures/1048576)}, meshes ${Math.round(m.geometry/1048576)}`)}}
    const t=renderer.info.render.triangles;$('#triVal').textContent=t>=1e6?(t/1e6).toFixed(2)+'M':t>=1e3?Math.round(t/1e3)+'k':t;fpsFrames=0;fpsTime=0}
}
// first-use warm-up: what only shows while digging and dumping (the pour streams, flying dirt, clods, dust, packed clay,
// the loads in the buckets and the truck bed, mud and water films, the trench walls' shadow caster) is drawn in the first frames after the game opens,
// behind the start card, and again once the textures are in (they change those materials), so the browser builds
// their shaders and uploads their textures then, not with a freeze of a second or more the first time you dig or dump
// (the load tests' freeze check, bhtest.js, times it). warmN: frames still to warm
let warmN=3;
function warmList(){const l=[...streams.map(s=>s.m),loadMesh,heap,pInst,packMesh,dustPts,typeof mfInst!=='undefined'?mfInst:null,typeof rgInst!=='undefined'?rgInst:null,typeof wmMesh!=='undefined'?wmMesh:null];
  // the umbrellas (dress.js) and the smoke and road spray (smoke.js) first show when it rains or turns cold: drawn here
  // once behind the cover. On the PC's v581 tours the first rain on Main Street stalled the card 1.6 and 3.0 s in two runs of three
  if(typeof dressCanIM!=='undefined')l.push(dressCanIM);if(typeof smkPts!=='undefined')l.push(smkPts);
  // the train's night beam and lit windows (item 247) first show when a train passes after dark
  if(typeof trn==='object'&&trn.beam)l.push(trn.beam,trn.win);if(typeof dnMote==='object')l.push(dnFF,dnMote);
  // the prints (wet or in snow, prints.js) and the snow's piles and drifts (snow.js) first show in rain or snow too
  if(typeof prMesh==='function')l.push(PR.mesh||(PR.mesh=prMesh()));if(typeof snowPileIM!=='undefined')l.push(snowPileIM,snowDriftIM);if(typeof iceIM!=='undefined')l.push(iceIM);
  // the gutter's paper and weeds (shopfront.js) show only near town
  if(typeof SFP!=='undefined'&&SFP.im)l.push(SFP.im);if(typeof SF!=='undefined'&&SF.weeds)l.push(...SF.weeds);
  l.push(shMesh);for(const k of CLODS)l.push(k.mesh);for(const h of hvs){l.push(h.heap,h.hheap)}return l.filter(Boolean)}
function warmPre(){if(warmN<=0||bench.on)return null;warmN--;const keep=[];
  for(const o of warmList()){keep.push([o,o.visible,o.count,o.isPoints?o.geometry.drawRange.count:0]);o.visible=true;if(o.isInstancedMesh)o.count=Math.max(1,o.count);if(o.isPoints)o.geometry.setDrawRange(0,Math.max(1,o.geometry.drawRange.count))}
  // the pour stream takes the dirt texture when it first pours (pourStream, dirt.js): give it now
  for(const s of streams)if(pMat.map&&s.m.material.map!==pMat.map){s.m.material.map=pMat.map;s.m.material.needsUpdate=true}
  return keep}
function warmPost(keep){if(!keep)return;for(const [o,v,c,d] of keep){o.visible=v;if(o.isInstancedMesh)o.count=c;if(o.isPoints)o.geometry.setDrawRange(0,d)}}
// textures may finish loading before the later scripts arrive: apply them now if they are in, otherwise when they are
const texReady=()=>{applyTextures();warmN=Math.max(warmN,3);warmAll={t0:performance.now(),next:0,mats:0,pend:0,still:0};LOADP.warm=true};
// the rest of the world's first use. Shaders: every material in the scene, hidden or far away, has its shader built in
// the background (compileAsync, which waits on the browser's parallel compiling instead of stalling a frame), once the
// textures are in and again whenever new materials turn up (the detailed machines load later), checked every 4 s for
// the first 3 minutes; on Windows a shader built at first sight can stall a second or more. Textures: uploaded three a
// frame while the start card is up, where a hitch can't be felt. (The island tour test, tourtest.js, waits for this and
// times it; warmIdle says when nothing is left to do)
let warmAll=null;
// a drawn frame that took over 80 ms (150 until v468: the stutters went unnamed) goes in the Profiler's timeline with what was new on the graphics card in it
// the shaders made while the frame is drawn, exactly (three.js adds each new one to renderer.info.programs): counting
// the last ones made named the lamp set's, built in the background at the same moment (v440 report)
const drawNew={on:false,L:[],slow:-1e9,hooked:false};
const drawInfo=()=>{const P=renderer.info.programs;if(!drawNew.hooked){drawNew.hooked=true;const push=P.push;
    P.push=function(...a){if(drawNew.on)drawNew.L.push(...a);if(shGate.cap)shGate.cap.push(...a);return push.apply(this,a)}}
  drawNew.L.length=0;drawFirst.L.length=0;drawFirst.n=0;drawNew.on=true;return [P.length,renderer.info.memory.geometries,renderer.info.memory.textures]};
// (owner's v468 report: one 1.9 s frame as the cover lifted, 0 new shaders, and nothing to say what it drew. Every draw
// of a thing with a material, material version or lamp set it was not last drawn with is timed, and a slow frame names
// those that took 30 ms or more, or failing that the first few drawn so for the first time)
const drawFirst={L:[],n:0};
function drawNm(o,m,ms){let q=o,nm='',src='';while(q){if(!nm)nm=q.name;if(q.userData&&q.userData.pfSrc)src=q.userData.pfSrc;q=q.parent}if(src)nm=src+'.js:'+nm;const e=o.matrixWorld.elements,g=o.geometry,vc=g&&g.attributes&&g.attributes.position?g.attributes.position.count:0,rt=renderer.getRenderTarget();
  return `${nm||o.type}/${m.name||m.type} ${vc}v @${Math.round(e[12])},${Math.round(e[14])}${o.isInstancedMesh?' inst':''}${o.isSkinnedMesh?' skin':''}${rt?rt===sun.shadow.map?' shadow':typeof postRT!=='undefined'&&rt===postRT?'':' '+rt.width+'px':' screen'}${ms>=1?' '+Math.round(ms)+' ms':''}`}
{const rbd0=renderer.renderBufferDirect;renderer.renderBufferDirect=function(cam,sc,g,mt,o,gr){
    const mv=shVer(mt),nw=o.dwM!==mt||o.dwV!==mv||o.dwN!==ltSl.night;if(nw){o.dwM=mt;o.dwV=mv;o.dwN=ltSl.night}const t=performance.now();
    // (every draw is timed, v471: a thing drawn before can still need a new shader, as when the lights about it change)
    try{return rbd0.call(this,cam,sc,g,mt,o,gr)}finally{const ms=performance.now()-t,F=drawFirst;if(nw)F.n++;if(drawNew.on&&(ms>=30||nw&&F.L.length<6))try{F.L.push([ms,drawNm(o,mt,ms)])}catch(e){}}}}
// (owner's v439 report: two freezes of 3.3 and 1.6 s in play, each "1 shader", and no saying which: now the slow frame
// names the things whose shaders were new in it, and what was being built in the background then)
// (Dec 15: the owner's v613 loads had 5 to 14 s blocks of drawing behind the cover that no mark covered: each of the
// loading steps run from the frame is timed, and one that takes 0.4 s or more is named in the report's timeline)
// every game tick too, while loading and for the first minute of play (Dec 16, v620): the owner's v619 loads each had
// a held frame of about 3.3 s at 7 s in with nothing named in it. Each global function named ...Tick is timed where it
// stands (as the tour test's own timing does, bhtest.js) and one of 50 ms or more is named in the slow frame's entry;
// a tick called from inside another is counted in both
// (v622: and how full the page's memory is at the first frame and as play starts: a reload after a long session took
// 52 s on the owner's PC against 25 to 37, every step slower, and the old page's memory still being there is the suspect)
function heapMark(w){try{const m=performance.memory;if(m)pfMark('JS memory '+w,performance.now(),`${Math.round(m.usedJSHeapSize/1048576)} MB in use, ${Math.round(m.totalJSHeapSize/1048576)} MB held, limit ${Math.round(m.jsHeapSizeLimit/1048576)} MB · ${performance.getEntriesByType('navigation')[0]?.type||'?'}`)}catch(e){}}
function stepWrap(){stepT.on=true;heapMark('at the first frame');const skip=new Set(['warmAllTick','warmLaterTick','warmDrawTick','warmNearTick','warmFarTick','ltOtherTick','gpuWarmTick','shLogTick','shGateTick','viewShotTick']);
  for(const n of Object.keys(window)){if(!/Tick$/.test(n)||skip.has(n))continue;const f=window[n];if(typeof f!=='function'||Object.keys(f).length)continue;
    window[n]=function(){if(!stepT.on)return f.apply(this,arguments);const t=performance.now();try{return f.apply(this,arguments)}finally{const d=performance.now()-t;if(d>=50){stepT.ms=(stepT.ms||0)+d;const w=stepT.who||'';if(w.length<300)stepT.who=w+(w?', ':'')+n+' '+(d|0)}}}}}
function stepT(f){const t=performance.now();f();const d=performance.now()-t;if(d>=50){stepT.ms=(stepT.ms||0)+d;stepT.who=(stepT.who?stepT.who+', ':'')+f.name+' '+Math.round(d)}if(d>=400)try{const W=warmAll;pfMark('Slow step '+f.name,t,`${renderer.info.programs.length} shaders, ${renderer.info.memory.textures} pictures, ${renderer.info.memory.geometries} meshes${gpuQ.length?' · warming '+gpuQ.length:''}${W&&W.pend?' · shader pass':''}${LOADP.done?'':' · behind the cover'}`)}catch(e){}}
function drawSlow(t0,a){drawNew.slow=performance.now();const P=new Set(drawNew.L),b=[renderer.info.programs.length,renderer.info.memory.geometries,renderer.info.memory.textures],n=P.size;let who='';
  try{if(n>0){const seen=new Set(),L=[],hit=new Set();
    scene.traverse(o=>{if(L.length>=8||!o.material)return;for(const m of [].concat(o.material)){if(!m||seen.has(m))continue;seen.add(m);
      const pr=renderer.properties.get(m);let np=null;if(pr&&pr.programs)for(const x of pr.programs.values())if(P.has(x)){np=x;break}if(np){hit.add(np);let q=o,nm='';while(q&&!nm){nm=q.name;q=q.parent}
        const im=m.map&&m.map.image,tx=im&&(im.src||im.currentSrc||'').split('/').pop().slice(0,30),vc=o.geometry&&o.geometry.attributes.position?o.geometry.attributes.position.count:0,p=o.getWorldPosition(new THREE.Vector3());
        L.push(`${nm||o.type}/${m.name||m.type}${tx?' '+tx:''} ${vc}v @${Math.round(p.x)},${Math.round(p.z)}${o.isInstancedMesh?' inst':''}${o.isSkinnedMesh?' skin':''}${m.transparent?' see-through':''}`)}}});
    // (the rest belong to no material in the scene: three.js's own, the shadows' depth or the effects passes)
    for(const pr of P)if(!hit.has(pr))L.push('('+(pr.type||'')+(pr.name?' '+pr.name:'')+')');
    if(L.length)who=' · '+L.join(', ')}
  const bg=[];if(ltOther.busy)bg.push('lamp set');if(warmLater.busy)bg.push('island machine');if(warmAll&&warmAll.pend)bg.push('shader pass');if(gpuQ.length)bg.push('warming '+gpuQ.length);if(shGate.busy)bg.push('held back '+shGate.wait.size);
  if(bg.length)who=' · building then: '+bg.join(', ')+who}catch(e){}
  // (what else the frame was: for the slow frames that made nothing new, v445)
  try{const R=renderer.info.render,c=camera.position;who=` · ${mode} @${Math.round(c.x)},${Math.round(c.z)} · ${R.calls} draws${typeof shc==='object'&&shc.build?' · shadows rebuilt':''}${shGate.ms>20?' · gate '+Math.round(shGate.ms)+' ms':''}`+who}catch(e){}
  try{const F=drawFirst,S=F.L.filter(e=>e[0]>=30).sort((x,y)=>y[0]-x[0]).slice(0,5);if(F.n||S.length)who+=` · ${F.n} first drawn${S.length?', slow: ':': '}`+(S.length?S:F.L.slice(0,4)).map(e=>e[1]).join(', ')}catch(e){}
  pfMark('Slow frame drawn',t0,`new on the card: ${n} shaders, ${b[1]-a[1]} meshes, ${b[2]-a[2]} pictures${ltSl.night?' · lamps lit':''}${who}`.slice(0,900))}
// NEVER WAIT FOR A SHADER (owner, Nov 20: days of freezes, each a frame waiting for a shader the warm-ups missed; on
// Windows each takes 1 to 3 s to build). Every frame in play, anything about to be drawn whose material (with that kind
// of object: instanced, skinned, vertex colours...) has not been built yet is kept out of the picture (its layers off,
// for every camera and the shadows), its shaders built in the background (warmCompile, warmShadows), and shown when
// they are ready: a thing turns up a moment late instead of the whole game stopping. The lamps' other set is still
// built ahead (ltOtherTick); the effects passes are built with the shader pass
const shGate={ok:new WeakMap(),wait:new Map(),busy:0,seeded:false,n:0,ms:0,cap:null,checked:0,asked:0,
  // (goes up with each Graphics change in play, gfx.js gfxHold: its lamps, shadows and effects are part of every shader, so all is asked again)
  era:0};
// (Dec 16) a see-through two-sided material is drawn by three.js in two passes, back faces then front, and it flips the
// material's side and marks it changed for each (its version climbs by 2 every time it is drawn or built). Read by its
// version, such a thing never counted as checked: the shader gate built it again every frame (on Main Street at night
// about 70 boat parts, glass and signs: most of the gate's 2 ms), and every draw of it counted as a first draw. Its
// version is left out for these; any other change to it still shows in its picture slots and the lamp set
function shVer(m){return m.transparent&&m.side===THREE.DoubleSide&&!m.forceSinglePass?0:m.version}
function shKind(o,m){const a=o.geometry&&o.geometry.attributes||{};return (o.isInstancedMesh?'i':'')+(o.instanceColor?'c':'')+(o.isSkinnedMesh?'s':'')+(o.isBatchedMesh?'b':'')+
  (o.isPoints?'p':o.isLine?'l':o.isSprite?'S':'')+(a.color?'v':'')+(a.tangent?'t':'')+(o.morphTargetInfluences?'m':'')+(o.receiveShadow?'r':'')+(ltSl.night?'N':'D')+shGate.era+'.'+shVer(m)}
// the same as a number, for the every-frame check: a thing passed with this material and this number is passed again
// without building the text (2.4 ms a frame at the harbor, v461's Profiler)
function shSig(o,m){const a=o.geometry&&o.geometry.attributes;return ((o.instanceColor?1:0)|(a&&a.color?2:0)|(a&&a.tangent?4:0)|(o.morphTargetInfluences?8:0)|(o.receiveShadow?16:0)|(ltSl.night?32:0))+(shGate.era%1024)*64+shVer(m)*65536}
// a thing's pictures not yet on the graphics card (never sent, and not tried before: one sent before and changed since
// is left to the frame, as a screen or sign repainted every few seconds would otherwise blink): added to TX, and the
// thing to TH; true if any. Only the material's own picture slots are read (SH_TEX), not every field it has
const SH_TEX=['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','alphaMap','bumpMap','displacementMap','lightMap','specularMap',
  'clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap','sheenColorMap','sheenRoughnessMap','specularIntensityMap','specularColorMap',
  'transmissionMap','thicknessMap','iridescenceMap','iridescenceThicknessMap','anisotropyMap','gradientMap','matcap','envMap'];
const shTexTried=new WeakSet(),shTexOk=im=>im&&(im.width||im.data||Array.isArray(im));
function shTex(o,m,TX,TH){let hold=false;for(const k of SH_TEX){const t=m[k];if(!t||!t.isTexture||t.isRenderTargetTexture||t.isVideoTexture)continue;
    if(shTexOk(t.image)&&!shTexTried.has(t)&&!renderer.properties.get(t).__webglTexture){TX.add(t);hold=true}}
  if(hold&&TH[TH.length-1]!==o)TH.push(o);return hold}
function shOk(o,m,add){let s=shGate.ok.get(m);if(!s){if(!add)return false;shGate.ok.set(m,s=new Set())}const k=shKind(o,m);if(add){s.add(k);return true}return s.has(k)}
// Anything not checked yet for the lamp set and material version it is drawn with now is first built right here
// (warmCompile and warmShadows over just those things). A shader that already exists is simply reused, so most of the
// time nothing new is made and nothing is hidden (a refreshed material, the lamps' other set that the loading built).
// Only the things that got a NEW shader are kept out of the picture (their layers off, for every camera and the
// shadows) until it is ready. v443/v445 trusted the loading to have built both lamp sets for everything; the ground
// and the water had not been, and the dawn switch built theirs in the frame: the 8 and 5.6 s freezes
// what is shown and not yet passed with the material it has (item 171: a thing already passed is let by before anything else
// is asked of it): all the scene's shown things are walked each frame, so this only looks and writes down
const shNew=[];
function shLook(o){if(o.visible===false)return;const m=o.material;if(m&&!(o.shM===m&&o.shS===shSig(o,m)))shNew.push(o);
  const c=o.children;for(let i=0,n=c.length;i<n;i++)shLook(c[i])}
function shGateTick(){const G=shGate;if(!LOADP.done||bench.on||vrOn()||TU.shGate===0)return;const t0=performance.now(),era=G.era;G.asked=0;
  // (what the loading built for the lamps as they are now is trusted)
  if(!G.seeded){G.seeded=true;scene.traverse(o=>{if(!o.material)return;for(const m of [].concat(o.material)){if(!m)continue;const pr=renderer.properties.get(m);if(pr&&pr.programs&&pr.programs.size&&!warmPendM(m))shOk(o,m,true)}});return}
  const L=[],TX=new Set(),TH=[];shNew.length=0;shLook(scene);shNew.forEach(o=>{const m1=o.material;
    if(G.wait.has(o)||!(o.isMesh||o.isPoints||o.isLine||o.isSprite)||!o.layers.mask)return;
    if(!Array.isArray(m1)){const g=shSig(o,m1);if(m1.visible===false)return;if(shTex(o,m1,TX,TH))return;if(shOk(o,m1)){o.shM=m1;o.shS=g}else L.push(o);return}
    for(const m of m1)if(m&&shTex(o,m,TX,TH))return;
    for(const m of m1)if(m&&m.visible!==false&&!shOk(o,m)){L.push(o);break}});
  // (things whose pictures were never sent to the graphics card wait out of the picture while they go, a few a frame
  // (gpuUp, gpuWarmTick), and are looked at again after: the owner's v508 tour, a 100 ms frame on his first steps toward
  // the four-wheeler on Dexter's, where the first look south drew the lake boats, the furniture and the town's walls
  // that had come in since the loading cover, 10 to 55 pictures sent in that one frame in the headless runs)
  if(TH.length){G.n+=TH.length;G.busy++;for(const o of TH)G.wait.set(o,o.layers.mask),o.layers.mask=0;
    const end=()=>{G.busy--;for(const o of TH){o.layers.mask|=G.wait.get(o);G.wait.delete(o)}};for(const t of TX)shTexTried.add(t);gpuUp(TX).then(end,end)}
  if(!L.length){G.ms=performance.now()-t0;return}G.asked=L.length;
  G.checked+=L.length;const root={isObject3D:true,traverseVisible(){},traverse(cb){for(const o of L)cb(o)}};let p=null,q=null;
  if(typeof bnWarm==='function')try{bnWarm(L)}catch(e){}
  G.cap=[];try{p=warmCompile(root,scene)}catch(e){}try{q=warmShadows(root)}catch(e){}const nw=new Set(G.cap);G.cap=null;
  const ok=o=>{for(const m of [].concat(o.material))if(m)shOk(o,m,true)};
  // (which things the new shaders are for: their material's; a new shadow shader belongs to no material of theirs, so
  // then every one of them that casts a shadow waits too)
  let dep=false,H=[];for(const pr of nw)dep=dep||!!(pr.type&&/Depth|Distance/.test(pr.type));
  for(const o of L){let h=dep&&o.castShadow;if(!h)for(const m of [].concat(o.material)){const pr=m&&renderer.properties.get(m);if(pr&&pr.programs)for(const x of pr.programs.values())if(nw.has(x)||x.isReady&&!x.isReady()){h=true;break}if(h)break}
    if(h)H.push(o);else ok(o)}
  // (or a shader that exists but is still being built: one another warm-up began a moment before, as for a model that has
  // just loaded. Passed as "already there", the thing was drawn at once and the frame waited out the build: the 4.9 s
  // freeze half a second after the cover lifted in the owner's v465 report, 0 new shaders in it)
  if(H.length){G.n+=H.length;G.busy++;for(const o of H)G.wait.set(o,o.layers.mask),o.layers.mask=0;
    const end=()=>{G.busy--;for(const o of H){if(era===G.era)ok(o);o.layers.mask|=G.wait.get(o);G.wait.delete(o)}};
    Promise.all([p&&p.then?p.catch(()=>{}):null,q&&q.then?q.catch(()=>{}):null]).then(end,end)}
  G.ms=performance.now()-t0}
// the places a player gets to (where the island tour test goes): the rain cover's top-down pass draws what is there
// once, inside one call with nothing drawn on screen, so its depth shaders for what is only found there are built
// before you arrive. Only behind the start card or while the tour test gets ready
const WARM_AT=[[-190,248],[-200,205],[FAM_X,FAM_Z],[JES_X,JES_Z],[72,540],[0,600],[0,652],[0,-5],[40,-330]];
function warmAt(x,z){const pm0=performance.now(),c=camera.position.clone(),sp=sun.position.clone(),stp=sun.target.position.clone(),y=Math.max(WATER,baseHeight(x,z))+2;
  try{camera.position.set(x,y,z);camera.updateMatrixWorld();if(typeof rcRender==='function'&&typeof rcRT!=='undefined')rcRender();
    // (the sun's shadow pass was drawn here too, but called outside a frame it left WebGL failing every draw after it,
    // GL_INVALID_OPERATION, and the screen froze on its last picture; v240)
    }catch(e){}
  finally{camera.position.copy(c);camera.updateMatrixWorld();sun.position.copy(sp);sun.target.position.copy(stp);sun.updateMatrixWorld();sun.target.updateMatrixWorld();renderer.shadowMap.needsUpdate=true;pfMark('Place',pm0,Math.round(x*FT)+', '+Math.round(z*FT)+' ft')}}
const warmQuiet=()=>!help.hidden||typeof tour!=='undefined'&&tour.on&&tour.ph==='ready';
function warmIdle(){const W=warmAll;return !W||W.pend===0&&W.still>=1&&(!W.q||!W.q.length||help.hidden)&&(!W.at||!W.at.length||!warmQuiet())}
// for the loading cover (start.js): the same, but the shaders count as done once a pass has finished and WARM_SETTLE ms
// have gone by since, even if new materials keep turning up (the townsfolk and the town's buildings arrive for a while
// and each restarted the wait, so the cover sat till its 60 s cap); what turns up after is still warmed behind the start card
const WARM_SETTLE=6000;
function warmCover(){const W=warmAll;if(!W)return true;const sh=W.pend===0&&W.still>=1||W.c1&&performance.now()-W.c1>WARM_SETTLE;
  return sh&&(!W.q||!W.q.length||help.hidden)&&(!W.at||!W.at.length||!warmQuiet())}
// the textures still to upload: every one in the scene whose picture is in and that isn't uploaded or queued yet (the
// queue is topped up with the ones that arrive later at each 4 s check)
// (the scene's materials gathered first and each looked through once: walked per mesh, the town's 11,000 meshes sharing
// about 500 materials, every property of every mesh's material was read each 4 s check, a 30 to 100 ms frame each time;
// returns that set, which the check for new materials counts)
function warmTexQ(W){if(!W.q){W.q=[];W.up=new Set();W.q0=0}const inQ=new Set(W.q),ok=im=>im&&(im.width||im.data||Array.isArray(im)),ms=new Set();
  scene.traverse(o=>{const m=o.material;if(m){if(Array.isArray(m))for(const x of m)ms.add(x);else ms.add(m)}});
  for(const m of ms)for(const k in m){const t=m[k];if(t&&t.isTexture&&!W.up.has(t)&&!inQ.has(t)&&ok(t.image)){inQ.add(t);W.q.push(t)}}
  W.q0=Math.max(W.q0,W.up.size+W.q.length);return ms}
// how far the warming is, 0 to 1, for the loading cover (start.js): texture uploads, the places visited, the shaders
function warmFrac(){const W=warmAll;if(!W)return LOADP.warm?1:0;const q=W.q0?1-W.q.length/W.q0:0,a=W.at?1-W.at.length/WARM_AT.length:0,c=W.pend===0&&W.still>=1?1:W.mats?.5:0,F=warmFar.done?1:warmFar.n0?1-(warmFar.L?warmFar.L.length:0)/warmFar.n0:0;return (q+a+c+F)/4}
// (what the few shaders a late pass brought are for, by material, for the load report)
function warmNew(ms,n0){const P=new Set((renderer.info.programs||[]).slice(n0)),L=new Set();if(!P.size||P.size>12)return '';
  for(const m of ms){const g=m&&renderer.properties.get(m).programs;if(g)for(const p of g.values())if(P.has(p))L.add(m.name||m.type)}return L.size?' · new: '+[...L].slice(0,8).join(', '):''}
// (v676) the first pass asks for its 200 shaders a few at a time while loading. All at once is quick when the browser has them kept, but on
// the first load after an update its queue fills and the page stood still for 41.7 s while the graphics process read them one after another
// (row 1064): the town, the townsfolk and the pictures could not even be asked for meanwhile, and only began coming in after it. Now the next
// few go once the last have been read (a fence), and everything else loads alongside. A tab in the background asks for all, as before
const WARM_BIT=6;
function warmBits(root){const by=new Map(),gl=renderer.getContext(),P=()=>renderer.info.programs.length;
  root.traverse(o=>{if(o.material)for(const m of [].concat(o.material)){const l=by.get(m);if(l)l.push(o);else by.set(m,[o])}});
  const Q=[...by.values()],done=[];let i=0;
  const some=all=>{const n0=P(),t0=performance.now(),objs=[];
    // (materials are gone through ten at a time till WARM_BIT new shaders have been asked for, or 8 ms have gone by)
    do{objs.length=0;for(let k=0;k<10&&i<Q.length;k++)objs.push(...Q[i++]);const L=objs.slice(),p=warmCompile({isObject3D:true,traverseVisible(){},traverse(cb){for(const o of L)cb(o)}},scene);if(p&&p.then)done.push(p)}
    while(i<Q.length&&(all||P()-n0<WARM_BIT&&performance.now()-t0<8))};
  return new Promise((res,rej)=>{const end=()=>Promise.all(done).then(res,rej);let s=null,t=0;
    const go=()=>{try{const now=performance.now();
      if(s&&!gl.isContextLost()&&!document.hidden&&now-t<5000&&gl.getSyncParameter(s,gl.SYNC_STATUS)!==gl.SIGNALED){setTimeout(go,8);return}
      if(s){gl.deleteSync(s);s=null}some(document.hidden);if(i>=Q.length)return end();
      s=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();t=now;setTimeout(go,0)}catch(e){rej(e)}};go()})}
function warmAllTick(){const W=warmAll;if(!W||bench.on||vrOn())return;const now=performance.now();W.f=(W.f||0)+1;
  if(!W.at){W.at=WARM_AT.slice();rcWarm()}if(W.at.length&&W.f%8===0&&W.mats&&W.pend===0&&warmQuiet())warmAt(...W.at.pop());
  if(!W.q)warmTexQ(W);
  // behind the loading cover, cap uploads by both time and count so several expensive textures cannot monopolize one frame
  if(!help.hidden){const t0=performance.now();for(let i=0;W.q.length&&i<(LOADP.done?3:24)&&(i===0||performance.now()-t0<(LOADP.done?4:10));i++){const t=W.q.pop();W.up.add(t);try{renderer.initTexture(t)}catch(e){}}}
  // the check for new materials: each second while loading (so the cover lifts as soon as the shaders are done), then every 4 s
  if(now<W.next)return;W.next=now+(LOADP.done?4000:1000);const ms=warmTexQ(W);
  // while loading, the shaders wait for the pictures (start.js loadPicsIn): a material built before its picture arrives is
  // built again with it (a shader with a picture is another shader), which was nearly half of all the building. Nothing
  // is drawn behind the cover meanwhile (loadHold), so nothing needs them sooner
  // (the town's near buildings, not the whole town, v567: the first pass waited out its 20 s for the rest of the town in
  // the owner's v564 load, and the rest then added one shader to its 240)
  if(!LOADP.done&&typeof loadPicsIn==='function'&&!loadPicsIn(1)&&now-W.t0<20000)return;
  // new materials, or the structures' ones whose pictures arrived (that swaps their shaders: brVer, bridges.js)
  if(ms.size>W.mats||brVer!==W.ver){W.mats=Math.max(W.mats||0,ms.size);W.ver=brVer;W.still=0;W.pend++;
    const pm0=performance.now(),pg0=renderer.info.programs.length,pmN=()=>`${ms.size} materials, shaders ${pg0} to ${renderer.info.programs.length}`+warmNew(ms,pg0);
    try{warmVm()}catch(e){}try{if(!W.postW){W.postW=1;postWarm();bnWarmAll()}}catch(e){}
    const c1=()=>{W.pend--;if(!W.c1)W.c1=performance.now();pfMark('Shader pass',pm0,pmN())};
    if(!LOADP.done){W.pend++;const s1=()=>{W.pend--;pfMark('Shadow shaders',pm0)};try{const q=warmShadows(warmRoot());if(q&&q.then)q.then(s1,s1);else W.pend--}catch(e){W.pend--}}
    // (the lamps' other set is built later, a few materials at a time: ltOtherTick)
    // once loaded, only the meshes whose materials are new are built: the whole scene's 2,000 materials gone through for
    // the three that turned up was a 180 to 200 ms frame each time, in town on the owner's v514 tour (the shaders were all
    // there already). Before that, and when the structures' pictures change, the whole scene as before
    let root=null;const nw=W.seen&&LOADP.done&&brVer===W.vs?[...ms].filter(m=>!W.seen.has(m)):null;
    if(nw){const N=new Set(nw),R=new THREE.Object3D();scene.traverse(o=>{const m=o.material;if(m&&(Array.isArray(m)?m.some(x=>N.has(x)):N.has(m)))R.children.push(o)});root=R}
    W.seen=new Set(ms);W.vs=brVer;
    try{const p=!root&&!LOADP.done&&!document.hidden?warmBits(warmRoot()):warmCompile(root||warmRoot(),scene);if(root)root.children=[];if(p&&p.then)p.then(c1,c1);else c1()}catch(e){if(root)root.children=[];c1()}
    pfMark('Shader pass set-up',pm0,pmN())}
  else W.still++;
  if(now-W.t0>180000&&W.pend===0&&(!W.q.length||help.hidden)&&(!W.at.length||!warmQuiet()))warmAll=null}
// the lamps' other set (gfx.js ltSl: lamps lit, or dark by day), so dusk builds nothing: once you have been in 10 s and
// the far world is built (warmFar, or 3 minutes in), LT_SLICE materials at a time, each slice waited out before the
// next. Queued all at once (once per shader pass, over the whole scene: about 150 shaders) a frame that needed a new
// shader of its own waited behind every one of them: freezes of 5, 6 and 19 s in the owner's Windows play (v433)
const LT_SLICE=2,ltOther={busy:false,done:false,t:0,seen:new Set(),n:0,t0:0};
// (owner, Nov 19: behind the loading cover, which waits for it, once the far world is built: built in play it held up
// whatever else needed a shader then. There a slice is LT_SLICE_LOAD materials, in play LT_SLICE)
const LT_SLICE_LOAD=250;
function ltOtherTick(){const O=ltOther;if(O.busy||bench.on||vrOn()||!warmAll&&!LOADP.done)return;const now=performance.now();
  // (one set only, gfx.js ltOne: there is no other to build)
  if(gfxCur.ltOne){O.done=true;return}
  if(now<O.t||!warmFar.done||!LOADP.done&&loadHold())return;
  // (in play only while nothing else is being built and no frame has been slow for 10 s: four of the freezes in the
  // owner's v440 play were frames waiting while a slice of it was building)
  if(LOADP.done&&(warmAll&&warmAll.pend||gpuQ.length||warmLater.busy||now-drawNew.slow<10000)){O.t=now+1000;return}
  // (and in play not at all while the shader gate is on: what turns up later gets the lamps' other set from the gate when
  // the lamps change, held back a moment, rather than built ahead while you play, where frames waited behind it)
  if(LOADP.done&&TU.shGate!==0){O.t=now+5000;return}
  const by=new Map();warmRoot().traverse(o=>{if(!o.material)return;for(const m of [].concat(o.material)){if(O.seen.has(m))continue;
    let l=by.get(m);if(!l)by.set(m,l=[]);l.push(o)}});
  if(!by.size){if(O.n){pfMark('Shader pass, other lamp set',O.t0,O.n+' materials, shaders to '+renderer.info.programs.length);O.n=0}O.done=true;O.t=now+5000;return}
  if(!O.n)O.t0=now;const objs=[];for(const m of [...by.keys()].slice(0,LOADP.done?LT_SLICE:LT_SLICE_LOAD)){O.seen.add(m);O.n++;for(const o of by.get(m))objs.push(o)}
  const root={isObject3D:true,traverseVisible(){},traverse(cb){for(const o of objs)cb(o)}};
  O.busy=true;const end=()=>{O.busy=false;O.t=performance.now()+(LOADP.done?150:0)};
  try{const q=warmCompile(root,scene,true);if(q&&q.then)q.then(end,end);else end()}catch(e){end()}}
// behind the loading cover nothing is drawn while shaders are being built in the background: a frame drawn then has to
// wait for every shader in view to finish there and then, one after another (on Windows that froze the page for 10 to 25
// s at a time, the most of a minute's load), whereas left alone the browser builds them side by side. Each pass (and the
// passes for materials that turn up later) is waited out the same way until the cover lifts
// (and the lamps' other set: its pass behind the cover was left drawing, and a frame then waited for the whole slice, an
// 8.5 s freeze in the owner's v439 loading)
// (and while a far batch's shaders or the island machines' are being built, v567: the first whole frame behind the cover
// was drawn the moment the first far batch began building, and waited 10.6 s behind it in the owner's v564 load)
// (v629) behind the cover, while the card is still building shaders already asked for, nothing is drawn: a draw then
// waits for the ones it needs with the page held (getProgramInfoLog), 1.5 to 5.5 s at a time in the main draw, the warm
// draws and the rain's cover map on the owner's v627/v628 reloads (rows 742-759). At most SH_BLD_MAX held in all
function shBld(){const S=shBldS,now=performance.now();if(LOADP.done||S.ms>=(LOADP.cold?SH_BLD_COLD:SH_BLD_MAX))return false;if(now-S.last<100)return S.v;
  if(S.v)S.ms+=now-S.last;S.last=now;let v=false;for(const p of renderer.info.programs||[])if(p.isReady&&!p.isReady()){v=true;break}
  if(S.v&&!v&&now-S.t0>500)pfMark('Held while shaders built',S.t0,`${Math.round(S.ms)} ms held in all`);if(v&&!S.v)S.t0=now;S.v=v;return v}
const shBldS={v:false,last:0,ms:0,t0:0},SH_BLD_MAX=16000,SH_BLD_COLD=280000;
// (16 s: past the 14 s at which start.js calls it a rebuild, or frames were drawn in between, each waiting on its shaders)
// (v676: 90 s, now the whole loading, when the browser is making them all again. Holding costs nothing then, everything else goes on loading, while a frame drawn
// with some unmade stands still for each: row 1064's first picture came with the 12 s used up and took 93 s, single draws of 11 to 24 s)
// How long each shader took to be made while loading and in the first minute, for the load report (data.sh): looked at four times a second
const shLog={m:new Map(),t:0};
function shLogTick(){const S=shLog,now=performance.now();if(now-S.t<250||LOADP.done&&now-PF_BOOT.done>60000)return;S.t=now;
  for(const p of renderer.info.programs||[]){let e=S.m.get(p);if(!e)S.m.set(p,e={t0:now,ms:0});if(!e.ms&&(!p.isReady||p.isReady()))e.ms=Math.max(1,now-e.t0)}}
const shLeft=()=>(renderer.info.programs||[]).filter(p=>p.isReady&&!p.isReady()).length;
function shLogRep(){try{shLog.t=0;const own=new Map();scene.traverse(o=>{for(const m of [].concat(o.material||[])){const g=m&&renderer.properties.get(m).programs;if(g)for(const p of g.values())if(!own.has(p)){let q=o,nm='';while(q&&!nm){nm=q.name;q=q.parent}own.set(p,`${nm||o.type}/${m.name||m.type}${o.isInstancedMesh?' inst':''}${o.isSkinnedMesh?' skin':''}`)}}});
  const L=[...shLog.m].map(([p,e])=>[own.get(p)||'('+(p.type||'')+' '+(p.name||'')+')',Math.round(e.t0),Math.round(e.ms)]),B=[1000,3000,10000,30000];
  return {n:L.length,left:L.filter(e=>!e[2]).length,over:B.map(b=>[b,L.filter(e=>e[2]>=b).length]),slow:L.sort((a,b)=>b[2]-a[2]).slice(0,20),cores:navigator.hardwareConcurrency||0,seen:Math.round(tabSeen.t||0)}}catch(e){return null}}
function loadHold(){if(gfxHold.dark)return true;if(LOADP.done||bench.on||vrOn())return false;const W=warmAll;return !W||!W.mats||W.pend>0||ltOther.busy||warmFar.busy&&!warmFar.pre&&performance.now()-warmFar.b0<20000||warmNear.busy&&performance.now()-warmNear.b0<20000||shBld()}
// (v673) whole frames behind the cover come last, once everything else the cover waits for is done (LOADP.rest, start.js). The first
// one, some 400 things and 100 pictures new to the card, was drawn as soon as the first shader pass was through, and the card sat over it
// for about 12 s while every shader asked for after it stood in line: rows 1050, 1051 and 1053 (three times over there, 67 s). LOAD_FRAMES
// are drawn before the cover lifts, one at a time, each waited for (cardMark), so play starts with nothing in the card's hands. A load that
// has not got that far LOAD_DRAW ms after the scripts were in draws as before; a tab in the background draws none (start.js loadBg).
// (v676: 130 s, now nearly the whole loading, when the browser is making its shaders again: on row 1064 the 60 s ran out with 20 s still to go and that frame held the page 93 s)
const LOAD_FRAMES=3,LOAD_DRAW=60000,LOAD_DRAW_COLD=250000,loadF={n:0,t:0,ok:false};
function loadDraw(){if(loadHold())return false;if(LOADP.done||bench.on||vrOn()||edOn)return true;
  if(!LOADP.rest){const go=!!LOADP.gameT&&performance.now()-LOADP.gameT>(LOADP.cold?LOAD_DRAW_COLD:LOAD_DRAW);
    if(go&&!loadF.early){loadF.early=true;pfMark('Slow frame ahead: drawn before the loading was finished',performance.now(),shLeft()+' shaders still being made')}return go}
  return loadF.ok||cardDone()}
function loadDrawn(){if(LOADP.done||!LOADP.rest||loadF.ok||bench.on||vrOn())return;if(!loadF.n++)loadF.t=performance.now();cardMark()}
// what the cover waits for (start.js)
function loadFrames(){const F=loadF;if(F.ok||document.hidden||bench.on||vrOn()||edOn)return false;
  if(F.n>=LOAD_FRAMES&&cardDone()){F.ok=true;pfMark('First frames drawn',F.t,F.n+' behind the cover')}return !F.ok}
// the sun's shadow pass draws every caster with a depth material of three.js's own (WebGLShadowMap getDepthMaterial),
// whose shaders were only built at the first real frame, one after another (about 15 of them: most of the 9 s freeze
// at the end of loading on Windows). The same materials are made here, set as three.js would set them (picture, cut-out,
// side as the shadow side), swapped onto each caster just long enough to be built in the background into a plain
// target (no tone mapping, linear colours: as the shadow map) with the scene's lights. Points-light (distance) shadows
// are left: none cast while loading
const warmShRT=new THREE.WebGLRenderTarget(1,1),warmShSide={[THREE.FrontSide]:THREE.BackSide,[THREE.BackSide]:THREE.FrontSide,[THREE.DoubleSide]:THREE.DoubleSide};
function warmShadows(root){if(!renderer.shadowMap.enabled)return null;const swap=[],made=new Map(),dm=m=>{let d=made.get(m);if(d)return d;
    d=new THREE.MeshDepthMaterial();d.visible=m.visible;d.wireframe=m.wireframe;d.side=m.shadowSide!==null&&m.shadowSide!==undefined?m.shadowSide:warmShSide[m.side];
    d.alphaMap=m.alphaMap||null;d.alphaTest=m.alphaToCoverage===true?0.5:m.alphaTest||0;d.map=m.map||null;d.displacementMap=m.displacementMap||null;d.displacementScale=m.displacementScale??1;
    made.set(m,d);return d};
  // three.js gives a material a depth material of its own only for a cut-out or displacement (own: made exactly, above).
  // Everything else shares ONE, whose side and picture it sets for each caster without picking the shader again, so
  // which side and picture a kind of object (plain, instanced, skinned, by its vertex data) gets built with is whatever
  // was drawn before it. So for each kind, one of its objects is built with every side and with and without a picture
  // that the sharers have (these are small shaders): whichever the shadow pass lands on is ready
  const own=m=>m.displacementMap&&m.displacementScale!==0||m.alphaMap&&m.alphaTest>0||m.map&&m.alphaTest>0||m.alphaToCoverage===true;
  const kindOf=o=>(o.isInstancedMesh?'i':'')+(o.instanceColor?'c':'')+(o.morphTexture?'M':'')+(o.isSkinnedMesh?'s':'')+(o.isBatchedMesh?'b':'')+(o.isPoints?'p':o.isLine?'l':'')+
    Object.keys(o.geometry.attributes).sort().join()+'|'+Object.keys(o.geometry.morphAttributes||{}).join();
  const L=[],kinds=new Map(),sides=new Set(),pics=new Set();let pic=null;
  root.traverse(o=>{if(!(o.isMesh||o.isLine||o.isPoints)||!o.castShadow||!o.material||!o.geometry)return;
    // (a depth material of the object's own, the townsfolk crowds': the shadow pass sets its side, cut-out and picture
    // from the object's material before drawing, as it does its own. Built here as it came (front side, where the
    // crowd's is double), the pass's first draw wanted another shader: the 5.3 s freeze in the first frame of the
    // owner's v536 load. So it is set here the same way first)
    if(o.customDepthMaterial){const D=o.customDepthMaterial,m=[].concat(o.material)[0];
      if(m){D.visible=m.visible;D.wireframe=m.wireframe;D.side=m.shadowSide!==null&&m.shadowSide!==undefined?m.shadowSide:warmShSide[m.side];D.alphaMap=m.alphaMap||null;D.alphaTest=m.alphaToCoverage===true?0.5:m.alphaTest||0;D.map=m.map||null;
        D.displacementMap=m.displacementMap||null;D.displacementScale=m.displacementScale??1;D.displacementBias=m.displacementBias??0}
      swap.push([o,o.material]);o.material=D;L.push(o);return}
    const ex=[];let sh=false;for(const m of [].concat(o.material)){if(!m)continue;if(own(m))ex.push(dm(m));else{sh=true;sides.add(m.shadowSide!==null&&m.shadowSide!==undefined?m.shadowSide:warmShSide[m.side]);pics.add(!!m.map);if(m.map)pic=m.map}}
    let rep=false;if(sh){const k=kindOf(o);if(!kinds.has(k)){kinds.set(k,o);rep=true}}
    if(ex.length||rep){swap.push([o,o.material]);o.material=ex;L.push(o)}});
  const shared=[];for(const sd of sides)for(const p of pics){const d=new THREE.MeshDepthMaterial();d.side=sd;d.map=p?pic:null;shared.push(d);made.set(d,d)}
  for(const o of kinds.values())o.material=o.material.concat(shared);
  // (the shadow pass draws with no scene behind it, so no fog: part of the shader's key even for a depth material)
  if(!L.length)return null;const t=renderer.getRenderTarget(),fog=scene.fog;let p=null;
  // (both lamp sets, gfx.js ltSl: a shader's key counts the scene's lights, so the shadows' depth shaders differ with the
// lamps lit or dark; only the lit set was built, the rest at their first shadow in play: the 10 and 6 s freezes of
// the owner's v443 report, each "(MeshDepthMaterial)")
  try{renderer.setRenderTarget(warmShRT);scene.fog=null;const r={isObject3D:true,traverseVisible(){},traverse(cb){for(const o of L)cb(o)}},p1=shBusyOf(renderer.compileAsync(r,camera,scene));
    // (not where the lamps' set never changes, gfx.js ltOne, High and Ultra: every shadow shader was built twice there,
    // the second for a lamps-dark set those levels never draw with, v548)
    let p2=null;if(!(gfxCur.ltOne&&ltSl.night)){ltHide(true);try{p2=shBusyOf(renderer.compileAsync(r,camera,scene))}finally{ltShow()}}p=Promise.all([p1,p2])}
  finally{scene.fog=fog;renderer.setRenderTarget(t);for(const [o,m] of swap)o.material=m}
  // (kept a while: disposing them now would drop the very shaders built, before the shadow pass takes them up)
  // (kept: three.js shares a shader between materials alike, and these were thrown away 15 s on, which dropped the very
// shaders built if the shadow pass had not used them yet, the lamps' other set above all; it built them again at its
// first shadow in play: the depth shader freezes of the owner's v445 report)
  for(const d of made.values())warmShKeep.push(d);return p}
const warmShKeep=[];
// the islands' machines (gfxMachines standing on an island: about a third of the game's shaders) are not drawn from town,
// where every visit starts (controls.js START_AT, gfxAway): the warming passes leave them out (warmRoot, a stand-in root
// that walks the scene without them) and, once you are in, they are built one machine at a time in the background
// (warmLaterTick, gpuWarm), long before you can get to an island. Starting anywhere else warms the whole scene as before
const warmLater={list:null,i:0,t:0,busy:false,done:false};
function warmRoot(){const L=warmLater;if(L.done||typeof startAuto!=='function'||!startAuto()){if(warmFar.done)return scene;if(!L.list)L.list=[]}
  else if(!L.list)L.list=gfxMachines().filter(g=>gfxIsl(g.position.x,g.position.z,15));
  // (left out only while they really are kept out of the picture: the island machines while the camera is in town, as
  // gfxAway hides them, and the far world while it is over WARM_SHOW m from the camera. Behind the loading cover the
  // camera stands at the dig site, not in town where you start, and what was left out there was drawn all the same,
  // its shaders built there and then: a 21 s freeze in the owner's Windows loading, v427)
  const c=camera.position,away=c.z>=TU.townZ&&!gfxIsl(c.x,c.z,30),skip=new Set(away?L.list:[]);
  warmFarList();for(const e of warmFar.L||[])if(warmFarD(e,c)>WARM_SHOW)skip.add(e[0]);
  return {isObject3D:true,traverseVisible(){},traverse(cb){const t=o=>{if(skip.has(o))return;cb(o);for(const c of o.children)t(c)};t(scene)}}}
// the far world: what stands more than WARM_NEAR m from where the visit starts (START_AT, or the camera on a test page)
// is left out of the loading cover's shader pass (warmRoot), so the cover lifts once what is round you is ready (most
// of the island's materials are only out there: the minute's wait on Windows). Those things stay out of the picture
// (warmFarHide, from the frame's draw in gfx.js; never in the map editor, never within WARM_SHOW m of the camera)
// until their shaders are built in the background behind the start card and as you play, a batch at a time nearest
// you first (warmFarTick, gpuWarm). Without hiding, a far thing in view would build its shaders there and then, a frame
// frozen for every one. warmFar.L: [thing, its middle from its position (x, z), radius]
// (WARM_BATCH: 40 things a batch built up to 14 shaders at once, and a frame that needed one waited behind them: 2 to 3 s
// freezes in the owner's Windows play, v433; 10 keeps that wait under a second)
const WARM_NEAR=200,WARM_SHOW=150,WARM_BATCH=10;
const warmFar={L:null,busy:false,done:false,t:0};
function warmFarList(){const F=warmFar;if(F.L||F.done||typeof bfWant==='function'&&(bfWant('town')||bfWant('homes'))&&!(bf.ready&&bf.done)&&performance.now()<90000)return;// (once the town is all in, so it is listed too)
  F.L=[];const from=typeof startAuto==='function'&&startAuto()?START_AT:camera.position,
    skip=new Set(warmLater.list||[]),b=new THREE.Box3(),s=new THREE.Sphere();
  for(const o of scene.children){if(skip.has(o)||o.isLight||o.isCamera)continue;b.setFromObject(o);if(b.isEmpty())continue;b.getBoundingSphere(s);
    if(s.radius>400||Math.hypot(s.center.x-from.x,s.center.z-from.z)-s.radius<WARM_NEAR)continue;
    F.L.push([o,s.center.x-o.position.x,s.center.z-o.position.z,s.radius])}
  F.n0=F.L.length;pfMark('Far world held back',performance.now(),F.L.length+' things')}
const warmFarD=(e,c)=>Math.hypot(e[0].position.x+e[1]-c.x,e[0].position.z+e[2]-c.z)-e[3];
// (and out of the street's reflection, forgetown.js stProbeDraw: its six cameras drew all of it, each thing built in that frame)
function warmFarHide(cam){const F=warmFar,pr=!!cam.userData.stProbe;if(!F.L||!F.L.length||cam!==camera&&!pr||edOn||renderer.xr.isPresenting)return;const c=pr?cam.parent.position:cam.position;
  for(const e of F.L)if(e[0].visible&&warmFarD(e,c)>WARM_SHOW){e[0].visible=false;gfxHid.push(e[0])}}
// (owner, Nov 19: the loading cover waits for it, start.js; its batches start once the cover's own shader passes are done,
// loadHold. Built while you walked round town, every batch coming into view froze the game a second or two on Windows)
function warmFarTick(){const F=warmFar;if(!F.L&&!F.done&&warmAll)warmFarList();if(F.done||!F.L||F.pre||F.busy&&performance.now()-F.b0<20000||!LOADP.done&&!F.busy&&loadHold()||performance.now()<F.t)return;
  // (a batch whose building never reports back is let go after 20 s, and everything is shown 3 minutes after you are in)
  if(LOADP.done&&performance.now()-PF_BOOT.done>180000){pfMark('Far world shown (time up)',performance.now(),F.L.length+' things');F.done=true;F.L=null;return}
  F.L=F.L.filter(e=>e[0].parent);if(!F.L.length){F.done=true;F.L=null;pfMark('Far world all built',performance.now());return}
  const c=camera.position;F.L.sort((a,b)=>warmFarD(a,c)-warmFarD(b,c));const B=F.L.slice(0,WARM_BATCH);F.busy=true;F.b0=performance.now();
  const root={isObject3D:true,name:'far world, '+B.length+' things',traverseVisible(){},traverse(cb){for(const e of B)e[0].traverse(cb)}};
  // (once built, each thing of the batch is drawn once off the screen, one a frame, before the batch is shown: warmDrawTick)
  const end=()=>{if(!F.L){F.busy=false;return}F.pre=B.slice();F.preB=B};gpuWarm(root).then(end,end)}
// a thing drawn for the first time on Windows (ANGLE over Direct3D 11) still has its graphics-card set-up done there and
// then, its shaders built and pictures sent already or not: the 1 to 2 s freezes as a far batch came into view while
// walking round town (v434, the owner's play: 0 new shaders, meshes or pictures in those frames). Each thing of a built
// far batch is drawn once, alone, into the picture about to be drawn over (layer WARM_LAYER, with every light, nothing
// culled, the shadow map left as it is), one a frame, so that set-up comes a thing at a time; then the batch is shown
const WARM_LAYER=30,warmDrawCam=new THREE.PerspectiveCamera();
// (all: every part drawn, hidden ones too, then hidden again: a cat's close-up body and fur shells are hidden while it is
// far, as it is behind the loading cover, so they were first drawn when you walked up to it, a 4.6 s freeze in the
// owner's v472 report)
function warmDraw(o,all){const fc=[],ls=[],hid=[];o.traverse(m=>{if(gpuPend.has(m))return;m.layers.enable(WARM_LAYER);if(m.frustumCulled){fc.push(m);m.frustumCulled=false}if(all&&!m.visible){hid.push(m);m.visible=true}});
  scene.traverse(l=>{if(l.isLight&&!l.layers.isEnabled(WARM_LAYER)){l.layers.enable(WARM_LAYER);ls.push(l)}});
  warmDrawCam.copy(camera);warmDrawCam.layers.set(WARM_LAYER);const t=renderer.getRenderTarget(),au=renderer.shadowMap.autoUpdate,nu=renderer.shadowMap.needsUpdate;
  // First-use draws only need to exercise the actual shader and framebuffer format.
  // Limit their fill cost while the loading screen is opaque, including on software GL.
  const crop=!LOADP.done&&!bench.on&&!vrOn(),box=crop?renderer.getScissor(new THREE.Vector4()):null,
    test=crop&&renderer.getScissorTest();
  try{
    renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
    if(postOn()&&postRT)renderer.setRenderTarget(postRT);
    if(crop){renderer.setScissor(0,0,16,16);renderer.setScissorTest(true)}
    renderer.render(scene,warmDrawCam);
  }
  finally{
    if(crop){renderer.setScissor(box);renderer.setScissorTest(test)}
    renderer.setRenderTarget(t);renderer.shadowMap.autoUpdate=au;renderer.shadowMap.needsUpdate=nu;
    o.traverse(m=>m.layers.disable(WARM_LAYER));for(const m of fc)m.frustumCulled=true;for(const m of hid)m.visible=false;for(const l of ls)l.layers.disable(WARM_LAYER)}}
// everything near too, behind the loading cover (owner's v478 report: the Main Street salon, the pebbles and a
// person's skinned parts each froze 3 to 7 s the first time they were drawn in play, 0 new shaders: the far batches
// were drawn ahead, warmDrawTick, but what stands round where you start was only compiled). Once the cover's other
// waits are done, each thing in the scene is drawn once, alone, hidden parts too and an empty instance set as one
// instance, as many as fit in 12 ms a frame; the cover waits for it (warmNearDone, start.js). Things drawn are
// remembered (by mesh), so whatever arrives later is drawn the same way behind the cover and nothing twice
// (which thing a slow first draw was, v542: the owner's v536 load had two of 3.8 and 5.8 s named only "Group". Now
// the game file that added it, where it stands, how many meshes, the shaders made in that draw and its slowest
// draws by name, from the per-draw timing above)
function warmWho0(){drawFirst.L.length=0;const on=drawNew.on;drawNew.on=true;return [renderer.info.programs.length,on]}
function warmWho(o,ms,w0){let s=(o.userData&&o.userData.pfSrc?o.userData.pfSrc+'.js:':'')+(o.name||o.type)+' '+Math.round(ms)+' ms';
  try{drawNew.on=w0[1];let n=0;o.traverse(m=>{if(m.isMesh||m.isPoints||m.isLine)n++});const b=new THREE.Box3().setFromObject(o),c=b.getCenter(new THREE.Vector3()),np=renderer.info.programs.length-w0[0];
    s+=` @${Math.round(c.x)},${Math.round(c.z)} · ${n} meshes${np?' · '+np+' new shaders':''}`;
    const S=drawFirst.L.filter(e=>e[0]>=30).sort((x,y)=>y[0]-x[0]).slice(0,4);if(S.length)s+=' · slow: '+S.map(e=>e[1]).join(', ')}catch(e){}return s.slice(0,700)}
// what a gpuWarm still has in hand (Dec 16, v618): its shaders are being built in the background and its caller shows
// it when they are done, so the first draws behind the cover leave it alone. Drawn there while still building, a
// townsperson held the frame until its shaders were through: 3.9 and 7.3 s of the owner's v617 loads (rows 656, 657)
// (v621: a thing with any part still in a warm's hands is left whole. A close-up townsperson with four parts building
// and one not was drawn for that one, and the draw waited 15.6 s behind its own shaders: the owner's v620 load, row 681)
const gpuPend=new WeakSet();
const warmNear={done:false,seen:new WeakSet(),L:null,t0:0};
// (v491 ended it by drawing everything twice more in one go, with the sun's shadow pass and with the lamps' other set:
// the owner's v491 report showed two 5.8 s freezes straight after the cover lifted, the graphics card still at those two
// draws, and the lamps' switch froze as long as before. Taken out, v492)
// (v627) is a material's shader still to come: 2 while the card is building it, 1 if never asked for, 0 ready
function warmPendM(x){const pr=renderer.properties.get(x);if(!pr.programs||!pr.programs.size)return 1;for(const g of pr.programs.values())if(g.isReady&&!g.isReady())return 2;return 0}
function warmPend(o){let p=0;o.traverse(m=>{if(p===2||!(m.isMesh||m.isPoints||m.isLine))return;for(const x of [].concat(m.material))if(x)p=Math.max(p,warmPendM(x))});return p}
// how long a near thing behind the cover waits for its shaders before it is left to the play's shader check (shGateTick)
const WARM_HOLD=10000;
function warmNearOne(o){const zero=[];o.traverse(m=>{if(m.isInstancedMesh&&m.count===0){zero.push(m);m.count=1}});
  try{warmDraw(o,true)}finally{for(const m of zero)m.count=0}o.traverse(m=>{if((m.isMesh||m.isPoints||m.isLine)&&!gpuPend.has(m))warmNear.seen.add(m)})}
// Things made in play are drawn once out of sight before they show (cedar.js, victorian.js). The first time a shader draws,
// the graphics card's driver finishes building it, and every frame after waits for that: Cedar Creek's eleven one behind
// another held the owner's PC up for 0.9 to 2.5 s at a time, half a minute after each load (v658 rows 945-950). So one new shader at a
// time: a fence goes in behind it and nothing more of this, nor any picture (gpuWarmTick), is sent till the card has passed
// it, and it waits for a moment when the view stands still (AHEAD_WAIT ms at most, or not at all with A.now: you are
// nearly there). Shaders just built rest first (A.R, what warmSlow gave), AHEAD_REST ms, less when you are nearly there (?aheadrest=0
// in the address turns the rest off, to compare). A place nobody is waiting for asks for a longer one (A.rest, times AHEAD_REST: Cedar Creek
// after 5 s still froze 0.7 and 1.5 s on two first loads of a new version, v663-v665 rows 997 and 1010, and never in ten after 8 s, v661).
// A: { all: what is left, now, R, rest }; draw(q) draws one; mesh(q) its object. True once all are drawn
const AHEAD_REST=+(/[?&]aheadrest=(\d+)/.exec(location.search)||[0,5000])[1],AHEAD_REST_NEAR=Math.min(AHEAD_REST,2500);
const AHEAD_WAIT=25000,cardSeen=new WeakSet(),cardF={s:null,t:0,all:0},viewAt={p:new THREE.Vector3(),q:new THREE.Quaternion(),t:0};
function cardMark(){const gl=renderer.getContext();try{cardF.s=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}catch(e){cardF.s=null}cardF.t=performance.now()}
function cardDone(){if(!cardF.s)return true;const gl=renderer.getContext();
  try{if(performance.now()-cardF.t<5000&&!gl.isContextLost()&&gl.getSyncParameter(cardF.s,gl.SYNC_STATUS)!==gl.SIGNALED)return false;gl.deleteSync(cardF.s)}catch(e){}cardF.s=null;return true}
// (each frame: how long the view has stood still, and, as play starts, the shaders the loading has already drawn with)
function cardTick(){const now=performance.now();if(camera.position.distanceToSquared(viewAt.p)>4e-4||Math.abs(camera.quaternion.dot(viewAt.q))<0.999998)viewAt.t=now;viewAt.p.copy(camera.position);viewAt.q.copy(camera.quaternion);
  if(!cardF.all&&LOADP.done){cardF.all=1;for(const p of renderer.info.programs)cardSeen.add(p)}}
function aheadNew(o){const L=[];o.traverse(m=>{if(m.isMesh||m.isPoints||m.isLine||m.isSprite)for(const x of [].concat(m.material||[])){const P=renderer.properties.get(x).programs;if(P)for(const p of P.values())if(!cardSeen.has(p))L.push(p)}});return L}
function aheadStep(A,draw,mesh){const t0=performance.now();if(A.t===undefined)Object.assign(A,{t:t0,n:A.all.length,p:renderer.info.programs.length,max:0,wait:0,who:'',held:0});
  const rest=A.R&&A.R.last?A.R.last+(A.now?AHEAD_REST_NEAR:AHEAD_REST*(A.rest||1)):0;if(t0<rest)return false;
  if(A.f){if(!cardDone())return false;const w=t0-A.ft;A.f=0;if(w>A.wait){A.wait=w;A.who=A.fn}}
  do{const q=A.all[A.all.length-1];if(!q){if(A.R&&A.R.free)A.R.free();return true}const o=mesh(q),t=performance.now(),L=LOADP.done?aheadNew(o):[];
    if(L.length&&!A.now&&t-viewAt.t<600&&t-Math.max(A.t,rest)<AHEAD_WAIT)return false;
    A.all.pop();draw(q);A.max=Math.max(A.max,performance.now()-t);
    if(L.length){for(const p of L)cardSeen.add(p);for(const p of aheadNew(o))cardSeen.add(p);A.f=1;A.held++;A.fn=o.name||(o.material&&o.material.name)||o.type;cardMark();A.ft=cardF.t;return false}
  }while(performance.now()-t0<4);return false}
const aheadSay=A=>`${A.n} parts, the longest ${Math.round(A.max)} ms, ${renderer.info.programs.length-A.p} new shaders`+(A.held?` · ${A.held} drawn one at a time, the card's longest ${Math.round(A.wait)} ms (${A.who})`:'');
// (v671) what used to be made in play in the first minute, the Victorian house, Cedar Creek and the rink, each with shaders of its own: their first
// drawing froze the owner's PC 1.4 to 5.5 s after two of four loads, a 15 s rest before it or not (v668 rows 1028, 1030). They are made as
// soon as the game's scripts are in, their shaders built beside the rest, and drawn first with the near world behind the loading
// cover, which waits LOAD_MADE ms for them at most once everything else is ready; what is later than that comes in play as before.
// Not on a phone, where they stay out of the load
const LOAD_MADE=8000,loadMadeS={t:0,said:0};
function loadMadeTick(){if(LOADP.done||PHONE||!LOADP.gameT||bench.on||vrOn())return;
  if(document.hidden)try{victorian.tick(0);cedar.tick(0)}catch(e){}// (a tab in the background runs no frames: start.js loadBg)
  if(typeof wnLoad==='function'&&!loadMadeS.err)try{wnLoad()}catch(e){loadMadeS.err=1;wn.job=null;console.warn('The rink:',e)}}
function loadMade(){if(PHONE)return true;const L=[];if(typeof victorian==='object'&&victorian.making())L.push('the Victorian house');if(typeof cedar==='object'&&cedar.making())L.push('Cedar Creek');if(typeof wnMaking==='function'&&wnMaking())L.push('the rink');
  const M=loadMadeS,now=performance.now();if(!M.t)M.t=now;const ok=!L.length||now-M.t>LOAD_MADE;if(ok&&!M.said){M.said=1;pfMark('Waited for the places made ahead',M.t,L.length?'left to play: '+L.join(', '):'all in')}return ok}
// the near world's step has begun: what comes in now is drawn ahead in play
const loadLate=()=>LOADP.done||!!warmNear.L||warmNear.done;
function warmNearTick(){const N=warmNear;if(LOADP.done||N.done||vrOn()||edOn)return;
  // (started as soon as the first shader pass is through, while the town is still coming in, v576: after the far world
  // it was 4 to 5 s of the 35 s the owner's v573 and v575 loads took)
  {const L=warmLater,W=warmAll;if(!N.pre&&W&&W.c1&&(W.pend===0||warmCover())&&L.list&&!L.done){N.pre=1;const G=L.list.slice(L.i).filter(g=>g&&g.parent);
      if(G.length){N.busy=true;N.b0=performance.now();const root={isObject3D:true,name:'island machines, '+G.length,traverseVisible(){},traverse(cb){for(const g of G)g.traverse(cb)}},end=()=>{N.busy=false;L.done=true};gpuWarm(root).then(end,end)}
      else L.done=true}}
  if(!N.L){const W=warmAll;if(!W||!warmCover()||typeof warmFar==='object'&&!warmFar.done)return;
    // (the island machines first, warmLater: the shader passes leave them out, yet they were drawn here like the rest,
    // their shaders built in that draw one after another: the 8 and 3.3 s first draws of the parked twins and a heavy
    // machine in the owner's v564 load. Built in the background first, all together, then drawn)
    {const L=warmLater;if(!N.pre&&L.list&&!L.done)return}
    if(N.busy){if(performance.now()-N.b0<20000)return;N.busy=false}
    // (v625) not while a background warm is building shaders (6 s at most): a first draw made then waits behind it with
    // the page held, 11 s for one Main Street building on the owner's v624 load (row 719)
    if(!loadMade())return;
    if(gpuLine.n>0){N.w0=N.w0||performance.now();if(performance.now()-N.w0<6000)return}N.w0=0;
    N.L=[];N.t0=performance.now();
    for(const o of scene.children){if(o.isLight||o.isCamera)continue;let fresh=false,pend=false;o.traverse(m=>{if(m.isMesh||m.isPoints||m.isLine){if(gpuPend.has(m))pend=true;else if(!N.seen.has(m))fresh=true}});if(fresh&&!pend)N.L.push(o)}
    pfMark('Near world to draw',N.t0,N.L.length+' things')}
  // (v627) a thing whose shaders the card is still building (asked for by an earlier pass) waits on one side
  // instead of being drawn: drawn, the page held until Chrome reached them in its queue, 68 s for one town building on
  // the owner's v626 reload (row 737, 280 shaders asked for after a reload). Past WARM_HOLD it is left undrawn: in
  // play the shader check keeps it out of the picture until they are ready
  if(!N.L.length&&N.H&&N.H.length){const now=performance.now(),K=[];for(const o of N.H)if(!o.parent||now-o.wh>=WARM_HOLD||warmPend(o)<2)N.L.push(o);else K.push(o);N.H=K;if(!N.L.length)return}
  const T=performance.now();while(N.L.length&&performance.now()-T<12){const o=N.L.pop();if(!o.parent)continue;
    if(warmPend(o)===2){if(!o.wh){o.wh=performance.now();N.hn=(N.hn||0)+1}
      if(performance.now()-o.wh<WARM_HOLD){(N.H||(N.H=[])).push(o);continue}
      N.gn=(N.gn||0)+1;o.traverse(m=>{if(m.isMesh||m.isPoints||m.isLine)N.seen.add(m)});continue}
    try{const t0=performance.now(),w0=warmWho0();warmNearOne(o);const ms=performance.now()-t0;if(ms>150)pfMark('Near thing first drawn',t0,warmWho(o,ms,w0))}catch(e){}}
  // (then a look again for things added meanwhile; done when a look finds none)
  if(!N.L.length&&!(N.H&&N.H.length)){N.L=null;let more=false;for(const o of scene.children){if(o.isLight||o.isCamera)continue;let f=false,pd=false;o.traverse(m=>{if(m.isMesh||m.isPoints||m.isLine){if(gpuPend.has(m))pd=true;else if(!N.seen.has(m))f=true}});if(f&&!pd){more=true;break}}
    // (at most 4 looks or 30 s: things that keep turning up are drawn ahead in play, as before)
    N.n=(N.n||0)+1;if(!more||N.n>=4||performance.now()-N.t0>30000){N.done=true;pfMark('Near world all drawn',N.t0,N.n+' looks'+(N.hn?` · ${N.hn} waited for their shaders, ${N.gn||0} left to play`:''))}}}
const warmNearDone=()=>warmNear.done;
// (one a frame in play; behind the loading cover as many as fit in 12 ms. The next batch 200 ms later in play, at the
// next frame behind the cover: those pauses between 59 batches were about 12 s of the owner's 60 s load, v517)
function warmDrawTick(){const F=warmFar;if(!F.pre)return;const T=performance.now();
  do{const e=F.pre.pop();if(e&&e[0].parent&&!vrOn()&&!edOn)try{const t0=performance.now(),w0=warmWho0();warmDraw(e[0]);const ms=performance.now()-t0;if(ms>100)pfMark('Far thing first drawn',t0,warmWho(e[0],ms,w0))}catch(x){}}
  while(F.pre.length&&!LOADP.done&&performance.now()-T<12);
  if(F.pre.length)return;const done=new Set(F.preB);F.pre=F.preB=null;F.busy=false;F.t=performance.now()+(LOADP.done?200:0);if(F.L)F.L=F.L.filter(x=>!done.has(x))}

// the loading report: once a visit, a minute after the cover lifted (the loading and the first minute of play), how the getting
// ready went on this device goes to the shared board (island_tour_put, kind 'load'; the Vercel site only, as sync is):
// the graphics card, the steps' times, the long stalls, the shaders built and the slowest parts of the timeline. Only
// timings, nothing of the save. It shows how the loading really goes on the owner's PC, which the test machine can't
function loadMem(){try{const seen=new Set(),big=[];let raw=0,cmp=0,n=0;
  scene.traverse(o=>{for(const m of [].concat(o.material||[]))if(m)for(const k in m){const t=m[k];if(!t||!t.isTexture||seen.has(t.source||t))continue;seen.add(t.source||t);const im=t.image,w=im&&(im.width||im.videoWidth)||0,h=im&&(im.height||im.videoHeight)||0;if(!w||!h)continue;
    const c=!!t.isCompressedTexture,b=w*h*(c?1:4)*(c?(t.mipmaps&&t.mipmaps.length>1?1.33:1):(t.generateMipmaps?1.33:1));n++;if(c)cmp+=b;else{raw+=b;let q=o,src='';while(q&&!src){src=q.userData&&q.userData.pfSrc||'';q=q.parent}big.push([Math.round(b/1048576),w+'×'+h,(src?src+'.js:':'')+(m.name||o.name||m.type)+'.'+k])}}});
  const v=new THREE.Vector2();renderer.getDrawingBufferSize(v);
  return {pictures:n,packedMB:Math.round(cmp/1048576),plainMB:Math.round(raw/1048576),biggest:big.sort((a,b)=>b[0]-a[0]).slice(0,6),screenMB:Math.round(v.x*v.y*(8*4+8+8+4*5)/1048576),px:v.x+'×'+v.y,meshes:renderer.info.memory.geometries,cardPictures:renderer.info.memory.textures}}catch(e){return null}}
// what the graphics card holds for the game, MB (core.js gpuMem)
function loadCard(){const m=gpuMem(),r=x=>Math.round(x/1048576);return {pictures:r(m.textures),meshes:r(m.geometry),targets:r(m.targets),screen:r(m.screen)}}
// the page's own arrival, ms since the reload: the old page let go, sw.js woken, the page asked for and here, and the last of its first scripts here
function loadNav(){try{const n=performance.getEntriesByType('navigation')[0],core=(PF_BOOT.tl.find(r=>r[0]==='Graphics context made')||[])[1]||0,o={type:n.type};
  for(const k of ['unloadEventStart','unloadEventEnd','workerStart','fetchStart','requestStart','responseStart','responseEnd','domInteractive'])o[k]=Math.round(n[k]);
  let last=0,who='',slow=0,sw='';for(const e of performance.getEntriesByType('resource'))if(e.initiatorType==='script'&&(!core||e.startTime<core)&&e.responseEnd<=core){if(e.responseEnd>last){last=e.responseEnd;who=e.name}if(e.duration>slow){slow=e.duration;sw=e.name}}
  const f=u=>u.split('?')[0].split('/').pop();return Object.assign(o,{lastScript:[f(who),Math.round(last)],slowestScript:[f(sw),Math.round(slow)]})}catch(e){return null}}
let loadRep=false;
// (and again 5 minutes in, owner Nov 21: the first only covers a minute of play; same row kind, data.at says which)
function loadReportTick(){if(!LOADP.done||loadRep===2)return;const at=performance.now()-PF_BOOT.done;if(at<(loadRep?300000:60000))return;loadRep=loadRep?2:1;if(loadRep===2)repHud.st='sending';
  if(typeof sync==='undefined'||!sync.on||typeof syncRpc!=='function'){repHud.st='off';return}
  try{const E=window.EFFORT,v=E&&E.versions?+E.versions[E.versions.length-1].v||0:0,gl=renderer.getContext();
    const d={at:loadRep===2?300:60,cover:Math.round(PF_BOOT.done),steps:PF_BOOT.steps,shWait:Math.round(shBusy.max),cold:!!LOADP.cold,sum:repHud.sum||'',programs:renderer.info.programs.length,
      parallel:!!gl.getExtension('KHR_parallel_shader_compile'),long:PF_BOOT.long.filter(l=>l[1]>=200).slice(0,200).map(l=>[Math.round(l[0]),Math.round(l[1])]),
      tl:PF_BOOT.tl.filter(r=>r[2]>=200||/Far world|Near world|Shader pass|Slow frame|Street|Lamps|Resolution|JS memory|Graphics context|Sky shaders|Town (kind|near|all)|Shaders being|Graphics memory/.test(r[0])).slice(0,400),
      // (how much picture memory the game asks of the graphics card, v492: every texture in the scene, packed ones at a
      // byte a pixel, the rest at four, a third more with mipmaps, and the six biggest; and the off-screen pictures)
      mem:loadMem(),card:loadCard(),
      // (when the page itself came, v665 row 1013: the first script ran 11.5 s after a reload, 0.9 s as a rule, and nothing said why)
      nav:loadNav(),origin:Math.round(performance.timeOrigin),sh:shLogRep(),
      // (what the browser says held each freeze over 0.3 s: prof.js's long animation frames, script and function)
      loaf:typeof PF==='object'?PF.loaf.filter(l=>l.ms>=300).slice(0,150).map(l=>[Math.round(l.t),Math.round(l.ms),l.sc.join(' · ').slice(0,240)].concat(l.ms>=1000&&l.t>PF_BOOT.done?[gpuMem.upNear(l.t,l.ms)]:[])):[]};
    const dev=`${typeof gpuName==='function'?gpuName():''} · ${renderer.domElement.width}×${renderer.domElement.height} px · Graphics ${typeof gfxName==='function'?gfxName():''} · ${navigator.platform||''}`;
    syncRpc('island_tour_put',{p_v:v,p_device:dev,p_gfx:typeof gfxKey!=='undefined'?gfxKey:'',p_kind:'load',p_fps:null,p_data:d}).then(()=>{repHud.st='sent'},()=>{repHud.st='fail'})}catch(e){repHud.st='fail'}}
// the report's readout (owner, Nov 19: he wants to see it go): across the top for 5 minutes after the cover lifts, the
// time since, the freezes over 0.3 s so far and the longest, and the report counting down, then sent or failed
const repHud={el:null,st:'wait',t:0};
// how the load went, in a line, when the cover lifts (owner's plan, item 12): how long, against the last load on this
// Graphics level (kept in this browser, bhd_loadLast), and the longest wait: the stretch between one step finishing
// and the next that took longest, named by the step it was waiting for. Shown on the report's readout for its first
// minute and sent with the report (sum)
// The start screen's backdrop next time (start.js startLast): a small picture of the view, taken right after a frame
// is drawn (the only moment the canvas still holds it), on the first frame of play and every 90 s after. Kept in the
// device's cache store, not with the saves (their room is small). 640 px wide: scaled on the card, so nothing big is read back.
const viewShot={t:0,cv:null};
function viewShotTick(){const now=performance.now();if(viewShot.t&&now-viewShot.t<90000)return;
  if(!LOADP.done||!st.startT||edOn||!help.hidden||vrOn()||document.hidden||!self.caches)return;viewShot.t=now;
  try{const c=renderer.domElement,cv=viewShot.cv||(viewShot.cv=document.createElement('canvas')),w=640,h=Math.max(1,Math.round(w*c.height/c.width));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    cv.getContext('2d').drawImage(c,0,0,w,h);cv.toBlob(b=>{if(b)caches.open('bhd-view').then(k=>k.put('last-view',new Response(b,{headers:{'content-type':'image/jpeg'}}))).catch(()=>{})},'image/jpeg',0.72)}catch(e){}}
function loadSum(){const S=PF_BOOT.steps,T=PF_BOOT.tl,at=n=>{const e=T.find(r=>r[0]===n);return e?e[1]+e[2]:0},nm={code:'the game code',files:'pictures and models',tex:'pictures to the graphics card',folk:'the townsfolk',town:"the town's buildings",
    bridges:"the bridges' pictures",shaders:'shaders',places:'places looked over',street:'the street in the shop windows',far:'the far world',near:'the near world',end:'the last checks'};
  const P=Object.entries(S).map(([k,v])=>[k,v]);if(at('Far world all built'))P.push(['far',at('Far world all built')]);if(at('Near world all drawn'))P.push(['near',at('Near world all drawn')]);P.push(['end',PF_BOOT.done]);
  P.sort((a,b)=>a[1]-b[1]);let w=['',0],last=0;for(const [k,v] of P){if(v-last>w[1])w=[k,v-last];last=Math.max(last,v)}
  const s=Math.round(PF_BOOT.done/1000);let cmp='';try{const g=typeof gfxKey!=='undefined'?gfxKey:'',L=JSON.parse(localStorage.getItem('bhd_loadLast')||'null');
    if(L&&L.g===g&&L.s>0&&!document.hidden){const d=s-L.s;cmp=Math.abs(d)<2?', about the same as last time':`, ${Math.abs(d)} s ${d<0?'faster':'slower'} than last time`}
    localStorage.setItem('bhd_loadLast',JSON.stringify({s,g}))}catch(e){}
  return `Loaded in ${s} s${cmp} · longest wait: ${nm[w[0]]||w[0]} ${Math.round(w[1]/1000)} s${LOADP.cold?' · Chrome rebuilt its shaders this time':''}`}
function repHudTick(){const H=repHud;if(!LOADP.done||H.st==='gone')return;const now=performance.now();if(now<H.t)return;H.t=now+500;
  let e=H.el;if(!e){e=H.el=document.createElement('div');e.id='repHud';e.style.cssText='position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:60;background:rgba(0,0,0,.75);color:#fff;font:600 20px system-ui,sans-serif;padding:6px 16px;border-radius:8px;pointer-events:none;white-space:pre;text-align:center';document.body.appendChild(e)}
  const s=Math.round((now-PF_BOOT.done)/1000),F=PF_BOOT.long.filter(l=>l[0]>PF_BOOT.done&&l[1]>=300),mx=F.reduce((a,l)=>Math.max(a,l[1]),0);
  const st=H.st==='sent'&&loadRep===1?'✓ report 1 sent · report 2 in '+Math.max(0,300-s)+' s':H.st==='sent'?'✓ both reports sent':H.st==='sending'?'sending report 2':H.st==='fail'?'✗ report failed':H.st==='off'?'no report on this site':'report in '+Math.max(0,60-s)+' s';
  e.style.color=H.st==='sent'?'#8f8':H.st==='fail'?'#f88':'#fff';
  if(!H.sum)try{H.sum=loadSum()}catch(x){H.sum=' '}
  e.textContent=(s<60&&H.sum.length>1?H.sum+'\n':'')+`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')} since loading · freezes ${F.length}${F.length?' (longest '+(mx/1000).toFixed(1)+' s)':''} · ${st}`;
  if(s>320){e.remove();H.st='gone'}}
// the shader timing test (open the site with ?shaderbench): while loading, a few sample shaders are built here one at a
// time, each with a mark of its own so nothing is reused from before, and how long each took to build goes to the
// shared board (kind 'shaderbench'): plain, with the wet look, with all the lamps or just the sun, a heavy one with
// pictures. It shows what makes this computer's shaders slow to build (a second or more each on the owner's Windows PC)
let shBenchOn=/[?&]shaderbench\b/.test(location.search),shBenchN=0;
// (run first thing, before the loading's own shaders are built, so nothing else is building beside it: each sample is
// built twice with marks of its own and the faster time kept; then each of the game's changes to three.js's shader
// pieces (core.js, SC0) is taken out in turn, to find the one that is slow to build)
function shBenchTick(){if(!shBenchOn||++shBenchN<5||typeof wetPatch!=='function')return;shBenchOn=false;const T0=performance.now();
  const gl=renderer.getContext(),C=THREE.ShaderChunk,sun0=new THREE.Scene(),out=[];sun0.add(new THREE.HemisphereLight(0xffffff,0x444444,1));
  {const d=new THREE.DirectionalLight(0xffffff,1);d.castShadow=true;sun0.add(d,d.target)}
  const geo=new THREE.BoxGeometry(1,1,1),changed=Object.keys(SC0).filter(k=>C[k]!==SC0[k]);
  const std=wet=>()=>{const m=new THREE.MeshStandardMaterial();if(wet)wetPatch(m);return m};
  const time=(make,tg)=>{let best=1e9,src=0;for(let rep=0;rep<2;rep++){const m=make(),nonce='shb'+Math.random().toString(36).slice(2),ob=m.onBeforeCompile,ok=m.customProgramCacheKey;
      m.onBeforeCompile=function(sh,r){if(ob)ob.call(this,sh,r);sh.fragmentShader+='\n// '+nonce;sh.vertexShader+='\n// '+nonce};m.customProgramCacheKey=function(){return (ok?ok.call(this):'')+nonce};
      const t0=performance.now();try{renderer.compile(new THREE.Mesh(geo,m),camera,tg);const P=renderer.properties.get(m).currentProgram;
        if(P){if(!gl.getProgramParameter(P.program,gl.LINK_STATUS))src=-1;else src=0;if(src>=0)for(const x of gl.getAttachedShaders(P.program))src+=gl.getShaderSource(x).length}}catch(e){src=-2}
      best=Math.min(best,performance.now()-t0);m.dispose()}return [Math.round(best),src]};// (src -1: it failed to build)
  const swap=(keys,f)=>{const keep=keys.map(k=>C[k]);keys.forEach(k=>C[k]=SC0[k]);try{return f()}finally{keys.forEach((k,i)=>C[k]=keep[i])}};
  time(std(false),sun0);// (the first one built pays for setting things up)
  const add=(n,r)=>out.push([n,...r]);
  add('standard, sun only',time(std(false),sun0));add('standard, all lamps',time(std(false),scene));
  add('standard + wet, sun only',time(std(true),sun0));add('standard + wet, all lamps',time(std(true),scene));
  add('standard + wet, all lamps, none of the game changes',swap(changed,()=>time(std(true),scene)));
  const groups={fog:changed.filter(k=>/^fog_/.test(k)),'lamp skip and light shading':changed.filter(k=>/^lights_fragment/.test(k)),'cloud shadows and building lights':changed.filter(k=>k==='lights_pars_begin'),
    'colour fix':changed.filter(k=>/^(color_fragment|emissivemap_fragment)$/.test(k))};
  const other=changed.filter(k=>!Object.values(groups).some(g=>g.includes(k)));if(other.length)groups['other ('+other.join(' ')+')']=other;
  {const L0=C.lights_fragment_begin;C.lights_fragment_begin=LFB_OUT;try{add('standard + wet, all lamps, lamps written out',time(std(true),scene))}finally{C.lights_fragment_begin=L0}}
  for(const [n,keys] of Object.entries(groups))if(keys.length)add('standard + wet, all lamps, without '+n,swap(keys,()=>time(std(true),scene)));
  pfMark('Shader timing test',T0,out.map(r=>r[0]+' '+r[1]+' ms').join('; '));
  toast('Shader timing test done ('+Math.round((performance.now()-T0)/1000)+' s)','good',6000);
  if(typeof sync!=='undefined'&&sync.on)try{const E=window.EFFORT,v=E&&E.versions?+E.versions[E.versions.length-1].v||0:0;
    syncRpc('island_tour_put',{p_v:v,p_device:`${typeof gpuName==='function'?gpuName():''} · Graphics ${gfxName()} · ${navigator.platform||''}`,p_gfx:gfxKey,p_kind:'shaderbench',p_fps:null,
      p_data:{res:out,changed,boot:true,parallel:!!gl.getExtension('KHR_parallel_shader_compile')}},true).catch(()=>{})}catch(e){}}
function warmLaterTick(){const L=warmLater;if(L.done||!L.list||!LOADP.done||L.busy||performance.now()<L.t)return;
  const g=L.list[L.i++];if(!g){L.done=true;return}L.busy=true;const end=()=>{L.busy=false;L.t=performance.now()+400};gpuWarm(g).then(end,end)}
// in first person the gun and the worker's own body are drawn last, as see-through (gunVm, gunVmBody, pistol.js), which
// gives their materials other shaders than the opaque ones (three.js keys them on it): those are built here too, or the
// first steps on foot built a dozen of them at once, the stutter after dropping in
// (and drawn once, warmDraw: built was not enough on the owner's PC, where a thing's first draw does its graphics-card
// set-up there and then; taking the gun out in first person drew his whole body and the gun that way for the first
// time, the freeze of the owner's v480 report. Each gun's parts and the body are drawn once, as they are found: the
// pistol and the body behind the loading cover, a gun that loads later, the rifle, when it arrives)
const warmVmSeen=new WeakSet();
function warmVmNew(o){let n=false;o.traverse(m=>{if(m.isMesh&&!warmVmSeen.has(m)){warmVmSeen.add(m);n=true}});return n}
// (and drawn only when their shaders are ready: drawn straight after asking, as till v681, the draw waited for its twelve
// shaders behind everything else the card was building, with the page standing still 0.4 to 5.8 s in most of the owner's
// loads and the other 200 shaders not yet asked for, "Slow step warmAllTick". The loading cover waits for it, W.pend)
function warmVm(){if(typeof gunVm!=='function')return;gunMdl.traverse(gunVm);
  const gun=warmVmNew(gunMdl),g=wkMdl.g,body=!!g&&warmVmNew(g),W=warmAll,t0=performance.now();
  const ask=()=>{const L=[];if(gun)try{L.push(warmCompile(gunMdl,scene))}catch(e){}if(g)try{L.push(warmVmBody(()=>warmCompile(g,scene)))}catch(e){}return Promise.all(L).catch(()=>{})};
  const draw=()=>{const t1=performance.now();
    if(gun)try{warmDraw(gunMdl,true)}catch(e){}
    if(body&&wkMdl.g===g)try{warmVmBody(()=>{const hid=[];for(let p=g.parent;p&&p!==scene;p=p.parent)if(!p.visible){p.visible=true;hid.push(p)}
      try{warmDraw(g,true)}finally{for(const p of hid)p.visible=false}})}catch(e){}
    if(W)W.pend--;pfMark('Gun and body drawn ahead',t0,`waited ${Math.round(t1-t0)} ms for their shaders, drawn in ${Math.round(performance.now()-t1)} ms`)};
  // (and behind the loading cover once no shader at all is being made: the draw may still want one more, seen from behind or in another
  // light, which is then made alone in a moment and not behind the hundreds of a browser making them all again)
  const next=()=>{if(!LOADP.done&&shBld())setTimeout(next,60);else draw()};
  const p=ask();if(!gun&&!body)return;if(W)W.pend++;p.then(next)}
// the worker's materials see-through while f runs, as first person has them
function warmVmBody(f){const flip=[];wkMdl.g.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(!m.transparent){m.transparent=true;flip.push(m)}});
  try{return f()}finally{for(const m of flip)m.transparent=false}}
// warming one thing before it first shows (the town's cars, a townsperson's look or crowd, a close-up hero), at any
// time in the game: its shaders built in the background (compileAsync, hidden parts too) and its textures uploaded one
// a frame (gpuWarmTick), then the promise resolves and the caller shows it. Without it the frame it first appears in
// builds its shaders and uploads its pictures there and then: the stutter as cars and people come into town
const gpuQ=[];
function gpuUp(tx){return new Promise(r=>gpuQ.push({tx:[...tx],done:r}))}
function gpuWarm1(o){gpuLine.n++;const tx=new Set(),ok=im=>im&&(im.width||im.data||Array.isArray(im));
  o.traverse(m=>{for(const M of [].concat(m.material||[]))for(const k in M){const t=M[k];if(t&&t.isTexture&&ok(t.image))tx.add(t)}});
  // (and its shadow shaders, warmShadows: left out, a person or car coming into town had them built in the frame it
  // first cast a shadow, waiting behind every shader still being built: 4 to 5 s freezes on Windows, v436)
  const pm0=performance.now(),pg0=renderer.info.programs.length,build=()=>{let p=null,q=null;try{p=warmCompile(o,scene)}catch(e){}try{q=warmShadows(o)}catch(e){}
    return Promise.all([p&&p.then?p.catch(()=>{}):null,q&&q.then?q.catch(()=>{}):null])};
  const pd=[];if(o!==scene)o.traverse(m=>{if(m.isMesh||m.isPoints||m.isLine){gpuPend.add(m);pd.push(m)}});
  // (v658) in play the pictures go up first and the shaders are built after: a picture sent while shaders are building
  // waits behind them (2.75 s in gpuWarmTick in the owner's v657 report, a townsperson with ten new shaders). Behind the
  // loading cover both at once, as before: a wait shows nothing there
  return (LOADP.done&&o!==scene?gpuUp(tx).then(build):Promise.all([build(),gpuUp(tx)])).then(r=>{gpuLine.n--;for(const m of pd)gpuPend.delete(m);pfMark('Warmed '+(o.name||o.type||'scene'),pm0,`${tx.size} pictures, shaders ${pg0} to ${renderer.info.programs.length}`);return r})}
// (v624) in play one warm at a time, and each one's shaders finished off before its caller shows it. A shader that is
// built still has its list of uniforms read from the card the first time it draws, and that read waits behind
// whatever else the card is building: a marina boat drawn for the first time while the next boat's shaders were
// building froze the owner's PC 11.1 s (tour row 704, two 5 to 6 s draws of 52 and 56 vertices, no new shader in
// them; the dock leg's stalls of 0.6 to 2.8 s since v586 were the same). So the read is made as the warm ends, with
// nothing else of ours building. Behind the loading cover warms run side by side as before
const gpuTouched=new WeakMap(),gpuLine={p:Promise.resolve(),n:0,w:0,r:0};
function gpuTouch(){for(const p of renderer.info.programs||[]){if(gpuTouched.has(p))continue;try{if(typeof p.isReady==='function'&&!p.isReady())continue;p.getUniforms();p.getAttributes();gpuTouched.set(p,performance.now())}catch(e){}}}
// (v665) and what got a new shader in play rests before its caller shows it (AHEAD_REST, as aheadStep): shown the moment it was
// built, the rink and the winter things held the owner's PC 0.8 to 2.7 s, 80 to 190 ms after their warm ended, in five reloads
// (rows 967, 969, 986, 988, 1000). Not for what the player is waiting for (now: the player's own look, a gun)
function gpuWarm(o,now){if(!LOADP.done||o===scene)return gpuWarm1(o);const early=gfxHold.ph>0&&gfxHold.ph<3;
  // (its new shaders are listed before the wait for the card: a Graphics change ending in that wait counts every shader there is as drawn (gfxHold.end),
  // and a close-up townsperson then showed with no rest, 2.4 s before a 4.1 s freeze, row 1136)
  let L=[];const own=o instanceof THREE.Object3D;
  return gpuRun(()=>gpuWarm1(o).then(r=>{if(own)L=aheadNew(o);return r})).then(async r=>{if(now||!own||!AHEAD_REST)return r;const t=performance.now();
    // (a shadow's shader belongs to no material, so every one not drawn yet counts. Only those made since this warm was asked for did: a crowd that joined the
    // line while another's shadow shader was being made did not rest, and its first shadow held the owner's PC 3.7 s, v692 row 1147)
    let sh=false;o.traverse(m=>{if(m.castShadow)sh=true});if(sh)for(const p of renderer.info.programs||[])if(!cardSeen.has(p)&&/Depth|Distance/.test(p.type||''))L.push(p);
    let w=0;for(const p of L)w=Math.max(w,(gpuTouched.get(p)??t)+AHEAD_REST-t);
    if(w>0){if(early)gpuLine.r++;await new Promise(q=>setTimeout(q,w));if(early)gpuLine.r--;pfMark('Rested '+(o.name||o.type),t,`${new Set(L).size} new shaders`)}return r})}
// (v661: the read waits for whatever the card has in hand, with the page held: 0.76 and 0.87 s on the owner's reloads,
// rows 950 and 957, behind another thing's first draw. So it is made once the card has caught up)
// (what joins the line once a Graphics change has its shaders waits till the change is over, and the change waits for all that joined before, with its rest:
// a dog's four shaders began in the second's rest before the first frame behind the picture, and that frame stood 8.8 s behind them, v690 row 1138. v692 held back whatever came while the shaders were being made too, and the crowds the change had asked for made theirs in play, row 1147)
async function gpuHeld(late){for(const t=performance.now();late&&gfxHold.ph>2&&performance.now()-t<GFX_HOLD_MAX;)await new Promise(r=>setTimeout(r,100))}
function gpuRun(f){const late=gfxHold.ph>2,out=()=>{if(!late)gpuLine.w--};if(!late)gpuLine.w++;
  const run=()=>gpuHeld(late).then(()=>gpuRun1(f));const p=gpuLine.p.then(run,run);gpuLine.p=p.then(out,out);return p}
function gpuRun1(f){return Promise.race([f(),new Promise(r=>setTimeout(r,20000))]).then(async r=>{
    if((renderer.info.programs||[]).some(p=>!gpuTouched.has(p)))await cardCaught();try{gpuTouch()}catch(e){}return r})}
// resolved once the card has done all it was sent, and no first draw is in its hands (aheadStep), 4 s at most
async function cardCaught(){const gl=renderer.getContext(),t0=performance.now();let s=null;try{s=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}catch(e){}
  if(!s)return;do await new Promise(r=>setTimeout(r,16));while(performance.now()-t0<4000&&!gl.isContextLost()&&(cardF.s||gl.getSyncParameter(s,gl.SYNC_STATUS)!==gl.SIGNALED));
  try{gl.deleteSync(s)}catch(e){}}
// A whole place made in play (victorian.js, cedar.js), with shaders of its own, while the player is standing somewhere else:
// its pictures first, then its shaders one at a time with a breath between them, and one place at a time from its first shader to
// its last unseen draw. A shader the browser calls built is still being worked on by the card's driver, and drawing with it before that is
// over holds every frame up: 0.9 to 2.8 s on the owner's reloads when the draw came straight after (rows 934, 944, 957),
// 21 ms at most for the same shaders drawn 25 s later (row 960). So aheadStep also lets them rest (AHEAD_REST) before the first draw.
// near(): the player is nearly there, so less waiting. Resolves to { last: when the last shader was built, free: aheadStep calls it at the end }
const slowLine={p:Promise.resolve()};
// (all: every shader asked for in one go. One at a time, each waited its own turn behind whatever else Chrome was building, 5 to 9 s apiece after a
// reload in the owner's Chrome, and the house came 30 to 50 s in, v661 rows 967-972. They still rest before the first draw)
async function warmSlow(o,name,near=()=>false,all=false){if(!LOADP.done){await gpuWarm(o);return {last:0}}
  const nap=ms=>new Promise(r=>setTimeout(r,ms)),R={last:0,free:null},prev=slowLine.p;slowLine.p=new Promise(r=>R.free=r);
  {let mine=false;prev.then(()=>mine=true);for(const t=performance.now();!near()&&performance.now()-t<90000;){await nap(100);if(mine)break}}
  const t0=performance.now(),tx=new Set(),kinds=new Map(),pend=[],P=()=>renderer.info.programs.length,n0=P();let made=0,max=0,who='';
  o.traverse(m=>{if(!(m.isMesh||m.isPoints||m.isLine||m.isSprite))return;gpuPend.add(m);pend.push(m);
    const k=(m.isInstancedMesh?'i':'')+(m.instanceColor?'c':'')+(m.isSkinnedMesh?'s':'')+Object.keys(m.geometry.attributes).sort().join()+Object.keys(m.geometry.morphAttributes||{}).join();
    for(const M of [].concat(m.material||[])){kinds.set(M.uuid+k,m);for(const q in M){const t=M[q],im=t&&t.isTexture&&t.image;if(im&&(im.width||im.data||Array.isArray(im)))tx.add(t)}}});
  const step=async(f,n)=>{const a=P(),t=performance.now();await gpuRun(async()=>{try{await f()}catch(e){}});
    if(P()<=a)return;const w=performance.now()-t;R.last=performance.now();made++;if(w>max){max=w;who=n}await nap(near()?50:300)};
  try{await gpuUp(tx);
    if(all)await step(()=>warmCompile(o,scene),'all in one go');
    else for(const m of new Set(kinds.values()))await step(()=>warmCompile({isObject3D:true,traverseVisible(){},traverse(cb){cb(m)}},scene),m.name||[].concat(m.material)[0].name||m.type);
    await step(()=>warmShadows(o),'shadows')}
  finally{for(const m of pend)gpuPend.delete(m)}
  pfMark(name+' shaders built',t0,`${tx.size} pictures, shaders ${n0} to ${P()} in ${made} steps, the longest ${Math.round(max)} ms (${who})`);return R}
// (a few milliseconds' worth a frame, at least one)
function gpuWarmTick(){const t0=performance.now();cardTick();if(LOADP.done&&cardF.s&&!cardDone())return;while(gpuQ.length){const j=gpuQ[0],t=j.tx.pop();if(t)try{renderer.initTexture(t)}catch(e){}
  if(!j.tx.length){gpuQ.shift();j.done()}if(performance.now()-t0>(help.hidden&&!gfxHold.ph?3:14))break}}// more a frame behind the start card
if([texGrass,texDirt,texGrime].every(t=>t.image&&t.image.width))texReady();else texManager.onLoad=texReady;
// every lit material gets its wet look before anything is drawn, so nothing compiles twice (rain.js)
wetPatchAll();
// the renderer runs the loop: a WebXR headset only draws frames asked for through it (vr.js)
// (a frame of 0.2 s or more that put no mark of its own in the timeline is named here, v491: two freezes of 1.4 and
// 5.7 s in the owner's v490 report were in neither the drawing's mark nor the parts' (prof.js), so nothing said what
// they were. With what was up: the map editor, the start card, the mode, and the frame's slowest timed parts)
function frameNamed(now){if(islandGraphicsLost||renderer.getContext().isContextLost())return;const t=performance.now(),n=PF_BOOT.tl.length;try{frame(now)}finally{const ms=performance.now()-t;
  if(ms>=200&&PF_BOOT.tl.length===n&&LOADP.done)try{const A=typeof pfAlways==='object'?pfAlways.acc:{},top=Object.entries(A).filter(e=>e[1]>=5).sort((a,b)=>b[1]-a[1]).slice(0,5).map(e=>(typeof pfName==='function'?pfName(e[0]):e[0])+' '+Math.round(e[1])+' ms').join(', '),c=camera.position;
    pfMark('Slow frame, no part named',t,`${typeof edOn!=='undefined'&&edOn?'map editor open':help.hidden?mode:'start card up'} @${Math.round(c.x)},${Math.round(c.z)} · ${top||'no timed part over 5 ms'} · ${renderer.info.programs.length} shaders, ${renderer.info.memory.geometries} meshes, ${renderer.info.memory.textures} pictures`)}catch(e){}}}
document.addEventListener('visibilitychange',()=>{tabSeen.t=performance.now()});
// (item 208) leaving or reloading: once everything has saved (this is the last pagehide listener: main.js is the last
// script), the graphics card's memory is handed back at once and the engine's kept files let go, rather than waiting for
// the browser to clear the old page while the new one loads beside it (one reload on the owner's PC began with 4.2 GB
// held and a 10 s pause). Not when the page is only being set aside to come back to (persisted)
// (v623) and the page's mesh and model data handed back at once. Chrome keeps a page that was reloaded in memory for a
// while (15 to 70 s on the owner's PC, the v622 experiment: 2.2 to 2.7 GB still held at the new page's first frame, which
// then loaded against Chrome's 4.2 GB limit, every step slower: 38 to 60 s against 30). Nearly all of it is the
// vertex and model data behind the scene and the townsfolk, which is found by walking them and given up buffer by
// buffer (transfer(0) empties one there and then, whoever still holds the page). Nothing runs on this page afterwards
function pageDrop(){if(!ArrayBuffer.prototype.transfer)return 0;const t0=performance.now(),seen=new Set(),B=new Set(),st=[];
  for(const f of [()=>scene,()=>tf,()=>SOLIDS,()=>mdl,()=>TF_ROOMS,()=>bf])try{st.push(f())}catch(e){}
  let n=0;while(st.length){const v=st.pop();if(!v||typeof v!=='object'&&typeof v!=='function'||seen.has(v))continue;seen.add(v);
    if((++n&4095)===0&&performance.now()-t0>1500)break;
    if(v instanceof ArrayBuffer){B.add(v);continue}if(ArrayBuffer.isView(v)){if(v.buffer instanceof ArrayBuffer)B.add(v.buffer);continue}
    if(v===window||typeof Node==='function'&&v instanceof Node)continue;
    try{if(Array.isArray(v)){const L=v.length;if(L&&typeof v[0]!=='object'&&typeof v[L-1]!=='object')continue;for(let i=0;i<L;i++)st.push(v[i])}
      else if(v instanceof Map){for(const x of v.values())st.push(x)}else if(v instanceof Set){for(const x of v)st.push(x)}
      else for(const k in v)if(Object.prototype.hasOwnProperty.call(v,k))st.push(v[k])}catch(e){}}
  let mb=0;for(const b of B)try{mb+=b.byteLength;b.transfer(0)}catch(e){}return Math.round(mb/1048576)}
// (v627) ?keepctx leaves the graphics context to the browser on the way out: a test of whether dropping it here is why
// a reload on the owner's PC builds nearly every shader again while a new window gets them back at once (v626 rows 732-740)
const keepCtx=/[?&]keepctx\b/.test(location.search);
addEventListener('pagehide',e=>{try{if(typeof sync==='object'&&sync.bye)syncPush(true)}catch(x){}if(e.persisted)return;pageGoing=true;try{renderer.setAnimationLoop(null);if(THREE.Cache)THREE.Cache.clear();if(!keepCtx)renderer.forceContextLoss()}catch(x){}try{pageDrop()}catch(x){}});
renderer.setAnimationLoop(frameNamed);
