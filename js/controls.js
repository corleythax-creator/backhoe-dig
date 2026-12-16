// Corley's Island: game state, reset, touch sticks, keyboard, game controller, mode switch and menu.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
// ---------- state ----------
const START={x:0.42,z:0,yaw:Math.PI,swing:0,a1:0.5,a2:-1.8,a3:-1.2};
const st={};
function resetState(){
  Object.assign(st,START,{y:0,pitch:0,roll:0,load:0,strikes:0,exposed:false,done:false,startT:0,doneT:0,below:false,strikeCd:0,slumpT:0,dirty:true,res:1,soil:-1,seenSand:false,seenRock:false,rumT:0,loadC:[...SOIL[SPOIL].c],loadMix:[...CRUMB_MIX],stuck:0,grime:0,mud:0,pack:0,packC:[...MUD_C],loadWet:0,pouring:false,caves:0,caveRisk:0,caveScanT:0,cave:null,sink:0,spin:0});
  cI0=N+1;cI1=-1;cJ0=N+1;cJ1=-1;
  H.set(H0);dI0=0;dI1=N;dJ0=0;dJ1=N;winOn=true;Object.assign(tr,TR_START);tr.loadC=[...SOIL[SPOIL].c];tr.loadMix=[...CRUMB_MIX];tr.stuck=0;tr.mud=0;tr.sink=0;tr.spin=0;tr.loadWet=0;tr.pourRate=0;tr.pourP=new THREE.Vector3();
  for(let k=0;k<V*V;k++)spoilC.set(SOIL[SPOIL].c,k*3);
  clearClods();wetT.fill(-1e4);comp.fill(0);clearDust();waterClear();mudReset();rainReset();
  blkReset();mowReset();skidReset();walkReset();if(typeof twReset==='function')twReset();Object.assign(TB,TB_START,{hooked:false,seated:false});TB.y=TB.ty=boxRest();prot.fill(0);chain.visible=false;
  if(typeof cplReset==='function')cplReset();
}
resetState();
const LIM={a1:[-0.55,1.3],a2:[-2.65,-0.45],a3:[-2.85,0.35]};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// ---------- input ----------
let mode='dig',camMode='chase',edOn=false;
function makeStick(el){
  const s={x:0,y:0,id:null},knob=el.querySelector('.knob');
  const move=e=>{const r=el.getBoundingClientRect(),R=r.width/2;
    let dx=e.clientX-(r.left+R),dy=e.clientY-(r.top+R);const d=Math.hypot(dx,dy),max=R-20;
    if(d>max){dx*=max/d;dy*=max/d}
    knob.style.transform=`translate(${dx}px,${dy}px)`;
    const dz=v=>Math.abs(v)<0.12?0:(v-Math.sign(v)*0.12)/0.88;
    s.x=dz(dx/max);s.y=dz(-dy/max);};
  el.addEventListener('pointerdown',e=>{e.preventDefault();if(s.id!==null)return;s.id=e.pointerId;el.setPointerCapture(e.pointerId);move(e);started()});
  el.addEventListener('pointermove',e=>{if(e.pointerId===s.id)move(e)});
  const end=e=>{if(e.pointerId!==s.id)return;s.id=null;s.x=s.y=0;knob.style.transform=''};
  // a second finger on a held stick is ignored; losing the capture lets go too, so a lost pointerup can't lock the stick
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);el.addEventListener('lostpointercapture',end);
  return s;
}
const SL=makeStick($('#stickL')),SR=makeStick($('#stickR'));
const keys={};
// keyboard: every key runs the action it is bound to in keys.js (standard: WASD/arrows the left stick, IJKL the right stick);
// the sticks' captions show the keys once one is pressed
let kbUsed=false;
const KEY_RUN={photo:()=>photoSet(!photoOn),look:()=>plySet(!ply.on),exSwap:()=>exSwap(),bhOut:()=>bhOut(),walk:()=>getOut(),punch:()=>punch(),
  recFrames:()=>frecToggle(),recSave:()=>frecSave(),stats:()=>showStats(statBox.hidden),jobs:()=>showJobs(jobBox.hidden),heat:()=>{if(!heat.on)setHeat(true);else if(heat.mode!==HEAT_MODES[HEAT_MODES.length-1][0])heatNext();else setHeat(false)},
  enter:()=>useAct(),jump:()=>walkJump(),plant:()=>plantHere(),trim:()=>trimSet(!trim.on),trimBump:()=>trimBump(),gun:()=>{fist.on=false;gunEquip(!gun.eq)},gunShoot:()=>gunFire(),gunReload:()=>gunReload(),talk:()=>talkOpen(),gunNext:()=>gunNext(),plantKind:()=>plantNext(),carry:e=>{if(blkOn&&e&&keyBind.blkWhat.includes(e.code))return;pbAct()},blocks:()=>setBlocks(!blkOn),place:()=>placeBlock(),lift:()=>removeBlock(),size:()=>blkCube(1),blkTurn:()=>blkTurn(),blkLock:()=>toast(say('blkSnap',{snap:blkLockNext()}),'',1400),blkFar:()=>blkReachBy(2),blkNear:()=>blkReachBy(-2),sizeDown:()=>blkCube(-1),
  blkWhat:e=>{if(!blkOn){if(!(e&&keyBind.carry.includes(e.code)))toast(say('blkIsOff'),'tip',1800);return}const ks=['',...Object.keys(PROPS)];setBlkThing(ks[(ks.indexOf(blkThing)+1)%ks.length]);toast(say('blkWhat',{what:blkThing?PROPS[blkThing].n:'Block'}),'',1200)},
  blkMat:()=>{let m=blkMat;do m=(m+1)%MAT_MAX;while(m&&!MAT_LIST[m-1]);setBlkMat(m);toast(say('blkMat',{mat:blkMatName(blkMat)}),'',1400)},
  box:()=>hookBox(),coupler:()=>cplAct(),grip:()=>cplGrip(),lookAhead:()=>{if(camMode==='cab')fpl.home=true;fpl.zt=1},pump:()=>setPump(!pumpOn),wipers:()=>setWipers(!wipeOn),cam:()=>{if(camMode==='cab')camSet('chase',true);else if(camFree)camSet('chase',false);else camSet('cab')},
  map:()=>toggleMap(),sound:()=>setSound(!sndCfg.on),help:()=>{help.hidden=!help.hidden},
  back:()=>{if(!goBack())useAct()}};
// run an action: every key, on-screen button, controller button and VR button comes through here (keys.js KEY_ACTIONS)
function act(id,e){const a=KEY_BY[id],f=KEY_RUN[id];if(!f||a&&a.can&&!a.can())return false;f(e);return true}
// close whatever is open over the game (help, the map, the menu, the machine list, Sync); true if something was
// (the panels go first, top one only: panels.js)
function goBack(){if(panelBack())return true;const open=!help.hidden||!$('#menu').hidden||!$('#ctlMenu').hidden;
  help.hidden=true;showMenu(false);showCtl(false);return open}
// each action's button (b in KEY_ACTIONS): the ones over the right stick and the gun card act on the press, the rest on a click
for(const a of KEY_ACTIONS)if(a.b){const el=$(a.b);if(el.closest('#actDock,#gunHud'))el.addEventListener('pointerdown',e=>{e.preventDefault();act(a.id,e)});else el.addEventListener('click',e=>act(a.id,e))}
addEventListener('keydown',e=>{const c=e.code;
  if((e.ctrlKey||e.metaKey||e.altKey)&&!/^(Control|Alt|Meta)/.test(c))return;
  if(c==='Escape'){goBack();return}
  // typing in a search or text box (How to play's search) drives nothing
  if(e.target&&e.target.tagName==='INPUT'&&/^(search|text)$/.test(e.target.type))return;
  if(!keysBox.hidden)return;
  const acts=keyActs(c);keys[c]=true;
  if(acts.length||c.startsWith('Arrow')||c==='Space'||c==='Tab')e.preventDefault();
  if(edOn)return;
  // photo mode (photo.js) takes the stick keys for its camera: only its own key, and Esc, do anything else
  if(typeof photoOn!=='undefined'&&photoOn){if(!e.repeat&&(acts.includes('photo')||c==='Escape'))photoSet(false);return}
  // so does the character creator (look.js): its key keeps the look, Esc puts back the old one
  if(ply.on){if(!e.repeat&&acts.includes('look'))plyDone();else if(!e.repeat&&c==='Escape')plyCancel();return}
  if(!kbUsed){kbUsed=true;padUsed=false;document.body.classList.add('kb');setCaps()}
  // a key shared by an on-foot action and a machine one (s:'walk', s:'ride', keys.js) runs only the one for where you are
  if(!e.repeat)for(const id of acts){const sc=KEY_BY[id].s;if(sc&&(sc==='walk')!==(mode==='walk'))continue;act(id,e)}
  started()});
// macOS sends no keyup for keys let go while Cmd is down, so Cmd's own keyup lets go of everything
addEventListener('keyup',e=>{keys[e.code]=false;if(e.key==='Meta')clearKeys()});
const clearKeys=()=>{for(const k in keys)keys[k]=false};
addEventListener('blur',clearKeys);document.addEventListener('visibilitychange',clearKeys);
const held=id=>keyBind[id].some(c=>c&&keys[c]),kv=(a,b)=>(held(a)?1:0)-(held(b)?1:0);
// keys ease in over ~0.2 s and out over ~0.1 s so a tap nudges and a hold runs smooth; Fine control (Shift) is a slow gear
const KA={lx:0,ly:0,rx:0,ry:0};
function keyAxes(dt){const f=mode!=='walk'&&held('fine')?0.3:1;
  const t=typeof photoOn!=='undefined'&&photoOn||ply.on?{lx:0,ly:0,rx:0,ry:0}:{lx:kv('lRight','lLeft'),ly:kv('lUp','lDown'),rx:kv('rRight','rLeft'),ry:kv('rUp','rDown')};
  // mower: ly / ry are the left / right lap bars. Up and down drive both (A / D still spin, as the left stick does), and the
  // numpad has both bars together (8 2), a spin in place (4 6) and each bar on its own (7 1 left, 9 3 right)
  if(mode==='mow'){const go=t.ly+kv('mwFwd','mwBack'),sp=kv('mwSpinR','mwSpinL')*turnSens;
    t.ly=go+sp+kv('mwLF','mwLB');t.ry=go-sp+kv('mwRF','mwRB');t.rx=0}
  for(const k in t){const g=clamp(t[k],-1,1)*f,r=(g===0?10:5)*dt;KA[k]+=clamp(g-KA[k],-r,r)}}
// game controller (standard mapping): sticks = the two on-screen sticks, triggers = gas / reverse when driving,
// LB/RB switch machine, Y cab view, View map, Menu help, B closes (or gets in and out of machines), A sets a block,
// D-pad runs blocks (in Walk mode A jumps and X sets a block); a line strike rumbles
const PA={lx:0,ly:0,rx:0,ry:0,thr:0,sprint:false},padPrev=[];let padIdx=-1,padUsed=false,padBackT=0;
addEventListener('gamepadconnected',e=>{if(padIdx<0||e.gamepad.mapping==='standard')padIdx=e.gamepad.index;padPrev.length=0;toast(say('padReady'),'good',3500)});
addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index!==padIdx)return;padIdx=-1;for(const k in PA)PA[k]=0;padPrev.length=0;if(padUsed)toast(say('padLost'),'',3500)});
// the pad in use: the one last pressed, else the first connected (standard mapping first: Bluetooth can add a ghost pad)
function getPad(){if(!navigator.getGamepads)return null;const all=[...navigator.getGamepads()].filter(g=>g&&g.connected);
  for(const g of all)if(g.index!==padIdx&&g.buttons.some(b=>b.pressed)){padIdx=g.index;padPrev.length=0}
  let gp=all.find(g=>g.index===padIdx);if(!gp){gp=all.find(g=>g.mapping==='standard')||all[0];padIdx=gp?gp.index:-1}
  return gp?padStd(gp):null}
// a pad the browser leaves unmapped (an Xbox pad over Bluetooth in Firefox on Linux) reads in the Linux layout: axes LX LY LT
// RX RY RT, D-pad X Y; buttons A B X Y LB RB View Menu Xbox LS RS. Triggers rest at -1 but read 0 until first touched
const padTrigSeen=[];
function padStd(gp){if(gp.mapping==='standard'||gp.axes.length<6||gp.buttons.length<11)return gp;
  const a=gp.axes,btn=(on,v)=>({pressed:on,value:v}),trig=i=>{if(a[i]<-0.5)padTrigSeen[i]=true;return padTrigSeen[i]?clamp((a[i]+1)/2,0,1):0},
    B=gp.buttons,b=i=>B[i]||btn(false,0),lt=trig(2),rt=trig(5),dx=a[6]||0,dy=a[7]||0;
  return {index:gp.index,id:gp.id,mapping:'standard',vibrationActuator:gp.vibrationActuator,axes:[a[0],a[1],a[3],a[4]],
    buttons:[b(0),b(1),b(2),b(3),b(4),b(5),btn(lt>0.3,lt),btn(rt>0.3,rt),b(6),b(7),b(9),b(10),btn(dy<-0.5,+(dy<-0.5)),btn(dy>0.5,+(dy>0.5)),btn(dx<-0.5,+(dx<-0.5)),btn(dx>0.5,+(dx>0.5)),b(8)]}}
// Android turns some pad buttons into keys as well (A Enter, the D-pad arrows, B Back): drop those echoes so they neither
// drive nor press a focused button, and keep one page of history so B never leaves the game
const PAD_ECHO={Enter:0,NumpadEnter:0,Space:0,Escape:1,BrowserBack:1,ArrowUp:12,ArrowDown:13,ArrowLeft:14,ArrowRight:15};
addEventListener('keydown',e=>{const i=PAD_ECHO[e.code];if(i===undefined||padIdx<0)return;const gp=getPad(),b=gp&&gp.buttons[i];
  if(b&&b.pressed){e.preventDefault();e.stopImmediatePropagation()}},true);
addEventListener('popstate',()=>{const gp=padIdx<0?null:getPad();if(gp&&gp.buttons[1].pressed||performance.now()-padBackT<800)history.pushState({pad:1},'')});
function usePad(){if(!padUsed){padUsed=true;kbUsed=false;document.body.classList.remove('kb');setCaps();if(!(history.state&&history.state.pad))history.pushState({pad:1},'')}started()}
function padButton(i){usePad();inT=performance.now();if(i===1)padBackT=performance.now();
  const p=PAD_MAP.find(m=>m[0]===i);if(p)act(mode==='walk'?p[2]:p[3])}
function pollPad(){for(const k in PA)PA[k]=0;PA.sprint=false;rumbleWatch();const gp=getPad();if(!gp)return;
  const dz=v=>Math.abs(v)<0.15?0:(v-Math.sign(v)*0.15)/0.85,ax=gp.axes,b=gp.buttons,bv=i=>b[i]?b[i].value:0;
  PA.lx=dz(ax[0]||0);PA.ly=-dz(ax[1]||0);PA.rx=dz(ax[2]||0);PA.ry=-dz(ax[3]||0);PA.thr=bv(7)-bv(6);PA.sprint=!!(b[10]&&b[10].pressed);
  for(let i=0;i<b.length;i++){const on=b[i].pressed;if(on&&!padPrev[i])padButton(i);padPrev[i]=on}
  if(PA.lx||PA.ly||PA.rx||PA.ry||Math.abs(PA.thr)>0.05)usePad()}
let rumEnd=0;
function rumble(ms,mag){mag=Math.min(1,mag*TU.rumble);if(mag<=0)return;const gp=getPad(),va=gp&&gp.vibrationActuator;
  if(va&&va.playEffect)va.playEffect('dual-rumble',{duration:ms,strongMagnitude:mag,weakMagnitude:mag*0.6}).catch(()=>{});vrRumble(ms,mag);
  rumEnd=Math.max(rumEnd,performance.now()+ms)}
// some pads (Xbox on Chrome/Edge) keep buzzing after a run of overlapping pulses, or when the tab loses focus mid-pulse:
// once the last pulse is over, or the game is left, the motors are told to stop outright
function rumbleStop(){rumEnd=0;const gp=getPad(),va=gp&&gp.vibrationActuator;if(va&&va.reset)try{va.reset().catch(()=>{})}catch(e){}}
function rumbleWatch(){if(rumEnd&&performance.now()>rumEnd+60)rumbleStop()}
addEventListener('blur',rumbleStop);addEventListener('pagehide',rumbleStop);document.addEventListener('visibilitychange',()=>{if(document.hidden)rumbleStop()});
// the steady buzz of work through the hands (teeth in the ground, a load pouring out, blades in grass), from whichever
// machine is at it: one pulse each 0.12 s at most, so two at once never stack
let digRumT=0;
function rumbleDig(mag){const t=performance.now();if(t-digRumT<120)return;digRumT=t;rumble(140,mag)}
// orbit drag on the scene; in cab view the same drag turns your head instead (see fpTurn)
let orbitYaw=0,orbitPitch=0.42,camDist=9.5,drag=null;
// the orbit camera (camFree, in chase view): it holds its bearing as the machine turns, swings right over the top and zooms
// from close in to high overhead; the chase camera's limits come back when you leave it
let camFree=false,camBase=null;
const camPitchMax=()=>camFree?1.52:1.3,camPitchMin=()=>camFree?0.02:0.08,camDistMin=()=>camFree?2.5:5,camDistMax=()=>camFree?70:22;
const camPtrs=new Map();let pinch=0;
// (with the mouse taken for mouse look the browser refuses pointer capture; the click still has to go through)
canvas.addEventListener('pointerdown',e=>{if(edOn)return;camPtrs.set(e.pointerId,{x:e.clientX,y:e.clientY});try{canvas.setPointerCapture(e.pointerId)}catch(err){}
  if(camPtrs.size===2){const [a,b]=camPtrs.values();pinch=Math.hypot(a.x-b.x,a.y-b.y);drag=null;return}
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t0:performance.now(),btn:e.button,mouse:e.pointerType==='mouse',locked:document.pointerLockElement===canvas};
  // with the pistol out on foot, a click with the mouse taken fires it (pistol.js)
  if(document.pointerLockElement===canvas&&e.button===0&&gunReady()){gun.trig=true;gunFire();return}
  if(document.pointerLockElement===canvas&&e.button===0&&fistUp()){punch();return}
  if(document.pointerLockElement===canvas&&e.button===0)handsTip();
  // with the mouse taken on foot and blocks on, a click sets a block where the dot is and a right click lifts one
  if(document.pointerLockElement===canvas&&blkOn&&blkFP()){if(e.button===0)placeBlock();else if(e.button===2)removeBlock();return}
  // with a mouse, a click on the scene takes it for mouse look in any view (Esc lets it go); with blocks on in chase
  // view the pointer stays free, since a click there sets a block where it points
  if(e.pointerType==='mouse'&&e.button===0&&!PHONE&&!(blkOn&&!blkFP()))fpMouseLock(true)});
canvas.addEventListener('contextmenu',e=>{if(document.pointerLockElement===canvas)e.preventDefault()});
canvas.addEventListener('pointermove',e=>{const p=camPtrs.get(e.pointerId);if(p){p.x=e.clientX;p.y=e.clientY}
  // two fingers in cab view pinch to zoom
  if(camPtrs.size===2&&pinch>0){const [a,b]=camPtrs.values(),d=Math.hypot(a.x-b.x,a.y-b.y);if(camMode!=='cab'&&d>0)camDist=clamp(camDist*pinch/d,camDistMin(),camDistMax());if(camMode==='cab')fpl.zt=clamp(fpl.zt*d/pinch,1,FP_ZOOM);pinch=d;return}
  if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  if(camMode==='cab'){if(document.pointerLockElement!==canvas)fpTurn(dx*0.006,dy*0.005)}
  else{orbitYaw-=dx*0.006;orbitPitch=clamp(orbitPitch+dy*0.005,camPitchMin(),camPitchMax())}});
const dend=e=>{if(e.button===0||e.type==='pointercancel')gun.trig=false;camPtrs.delete(e.pointerId);if(camPtrs.size<2)pinch=0;if(drag&&e.pointerId===drag.id)drag=null};
// with blocks on, a left click on the scene (not a drag) sets a block, in Dig or Walk mode and either view (the click
// that takes the mouse in cab view sets one too; once it is taken, pointerdown above does it)
canvas.addEventListener('pointerup',e=>{const d=drag;if(!d||e.pointerId!==d.id||!d.mouse||d.btn!==0||d.locked||edOn)return;
  if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<6&&performance.now()-d.t0<400){if(gunReady())gunFire();else if(fistUp())punch();else if(mode==='walk'&&!blkOn)handsTip();else if(blkOn&&(mode==='dig'||mode==='walk'))placeBlock()}});
canvas.addEventListener('pointerup',dend);canvas.addEventListener('pointercancel',dend);
canvas.addEventListener('wheel',e=>{if(edOn)return;e.preventDefault();
  // in first person on foot with blocks on, the wheel pushes the block out and pulls it back instead of zooming
  if(blkOn&&blkFP()){blkReachBy(-e.deltaY*(e.deltaMode?0.67:0.02));return}
  if(camMode==='cab')fpl.zt=clamp(fpl.zt*Math.exp(-e.deltaY*0.0015),1,FP_ZOOM);else camDist=clamp(camDist*Math.exp(e.deltaY*(camFree?0.0012:0.001)),camDistMin(),camDistMax())},{passive:false});
// first person (cab view): where the eyes look. On foot the body turns with the view (wk.view) and fpl.pitch tilts the
// head; in a machine fpl.yaw and fpl.pitch turn the head in the seat. Drag the scene to look (on a PC, a click takes the
// mouse for mouse look until Esc); the wheel, a pinch or a held Z zooms; R looks straight ahead again
const FP_YAW=2.6,FP_UP=1.35,FP_DOWN=1.4,FP_ZOOM=4;
const fpl={yaw:0,pitch:0,zoom:1,zt:1,home:false,want:false};
function fpTurn(dx,dy){const k=1/fpl.zoom;fpl.home=false;
  if(mode==='walk')wk.view-=dx*k;else fpl.yaw=clamp(fpl.yaw-dx*k,-FP_YAW,FP_YAW);
  fpl.pitch=clamp(fpl.pitch-dy*k,-FP_DOWN,FP_UP)}
function fpReset(){fpl.yaw=fpl.pitch=0;fpl.zt=1;fpl.home=false}
function fpMouseLock(on){
  if(on){if(document.pointerLockElement===canvas||!canvas.requestPointerLock||typeof photoOn!=='undefined'&&photoOn||ply.on)return;
    try{const r=canvas.requestPointerLock();if(r&&r.catch)r.catch(()=>{})}catch(e){}}
  else if(document.pointerLockElement===canvas)document.exitPointerLock()}
// staying in first person: once the mouse has been taken for mouse look (fpl.want), losing it (Esc, a panel, the window
// losing focus) doesn't leave you clicking back in: the next game key in cab view takes it again (a key press counts as
// the gesture the browser wants; right after Esc it may refuse for a second, and the next key tries again). A click on
// a button or panel never takes it, so the mouse stays free for the screen until you play on
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===canvas)fpl.want=true});
addEventListener('keydown',e=>{if(PHONE||edOn||document.pointerLockElement===canvas||e.repeat)return;
  if(!(fpl.want&&camMode==='cab'||mode==='walk'&&!vrOn()&&/^(Key[WASD]|Arrow)/.test(e.code)))return;
  if(e.code==='Escape'||/^(Shift|Control|Alt|Meta|Tab)/.test(e.code)||e.target&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
  if(!help.hidden||!bigEl.hidden||!menuEl.hidden||blkOn&&!blkFP()||document.querySelector('#townShop:not([hidden]),#gunShop:not([hidden]),#keysBox:not([hidden]),#ctrlsBox:not([hidden]),#howBox:not([hidden])'))return;fpMouseLock(true)});
// while the mouse is taken a small line under the top bar says how to let it go
const lockHint=$('#lockHint');
document.addEventListener('pointerlockchange',()=>{const on=document.pointerLockElement===canvas;if(on)lockHint.textContent=say('lockHint');lockHint.hidden=!on});
// mouse look: in cab view it turns your head (or you, on foot); in chase view it circles the camera round, as a drag does
// (some browsers send a wild jump as the mouse is taken: skip any single move that large)
document.addEventListener('mousemove',e=>{if(document.pointerLockElement!==canvas||edOn)return;
  const mx=e.movementX,my=e.movementY,k=0.0025*TU.mouseLook;if(Math.abs(mx)>=300||Math.abs(my)>=300)return;
  if(camMode==='cab')fpTurn(mx*k,my*k);else{orbitYaw-=mx*k;orbitPitch=clamp(orbitPitch+my*k*0.85,camPitchMin(),camPitchMax())}});
// eases the head back to straight ahead after R; ends at once if you look somewhere
function fpTick(dt){if(fpl.home){const k=Math.min(1,dt*8);fpl.yaw-=fpl.yaw*k;fpl.pitch-=fpl.pitch*k;if(Math.abs(fpl.yaw)+Math.abs(fpl.pitch)<0.003){fpl.yaw=fpl.pitch=0;fpl.home=false}}
  const zt=camMode!=='cab'?1:held('zoom')?Math.max(fpl.zt,3):fpl.zt;fpl.zoom+=(zt-fpl.zoom)*Math.min(1,dt*10);
  const f=camFov/fpl.zoom;if(Math.abs(camera.fov-f)>0.01){camera.fov=f;camera.updateProjectionMatrix()}
  if(edOn||!help.hidden||!bigEl.hidden||!menuEl.hidden||blkOn&&!blkFP())fpMouseLock(false);
  const aim=camMode==='cab'&&mode==='walk'&&!bench.on;if(aimEl.hidden===aim)aimEl.hidden=!aim;
  // on foot with the mouse taken the HUD steps aside (css .immersed); before it is first taken, "Click to look around"
  const lk=document.pointerLockElement===canvas,imm=lk&&mode==='walk'&&!edOn&&!vrOn();if(htmlEl.classList.contains('immersed')!==imm)htmlEl.classList.toggle('immersed',imm);
  const lp=!PHONE&&!fpl.want&&!lk&&mode==='walk'&&!edOn&&!bench.on&&!vrOn()&&help.hidden&&bigEl.hidden&&menuEl.hidden&&!(blkOn&&!blkFP());
  if(lookPr.hidden===lp){lookPr.hidden=!lp;if(lp)lookPr.textContent=say('lookPrompt')}}
const aimEl=$('#aim'),bigEl=$('#bigmap'),menuEl=$('#menu'),lookPr=$('#lookPrompt'),htmlEl=document.documentElement;

function setCaps(){const m=mode,two=(a,b)=>`${keyLabel(a)} ${keyLabel(b)}`,lh=kbUsed?two('lLeft','lRight'):'◀ ▶',lv=kbUsed?two('lUp','lDown'):'▲ ▼',rh=kbUsed?two('rLeft','rRight'):'◀ ▶',rv=kbUsed?two('rUp','rDown'):'▲ ▼';
  const sv={lh,lv,rh,rv},cap=id=>{const h=say(id,sv,true);return h.includes('<br>')?h:h+'<br>&nbsp;'},kb=m==='mow'&&kbUsed?'Kb':'';
  if(m==='heavy'){const k=hvCur().k+(hvCur().hoe?'Hoe':'');$('#capL').innerHTML=cap('capL_'+k);$('#capR').innerHTML=cap('capR_'+k);return}
  $('#capL').innerHTML=cap('capL_'+(m==='dig'||m==='drive'||m==='mow'||m==='walk'||m==='skid'||m==='boat'||m==='bike'?m+kb:'truck'));
  $('#capR').innerHTML=cap('capR_'+(m==='truck'||m==='mow'||m==='walk'||m==='skid'||m==='boat'||m==='bike'?m+kb:'dig'));}
// the excavator's Drive / Dig switch (over the right stick while you are in it): flips between driving the tracks and
// running the arm; exLast is the one you were last in, which the excavator's Tracks / Arm switch starts from
let exLast='dig';
// (in the backhoe it swivels the seat between the wheel and the hoe, backhoe.js)
const bhIn=()=>mode==='heavy'&&!!hvCur().K.hoe;
function exSwap(){if(bhIn()){bhSwap();return}if(mode!=='dig'&&mode!=='drive')return;setMode(mode==='dig'?'drive':'dig');toast(say(mode==='drive'?'exDriving':'exDigging'),'tip',2200)}
function setMode(m){if(m===mode)return;
  // no room to climb out: stay in the machine, as Get out does (seatToggle), rather than turn up where you got in
  if(m==='walk'&&wk.inside&&!wkPlaceOut(wk.inside)){toast(say('noRoomOut'));return}
  mode=m;setTurnSens();if(blkOn)setBlocks(false);const ex=m==='dig'||m==='drive';if(ex)exLast=m;$('#exSwitch').hidden=!ex&&!bhIn();
  $('#exDrive').setAttribute('aria-pressed',m==='drive');$('#exDig').setAttribute('aria-pressed',m==='dig');
  {const bh=!ex&&bhIn();$('#exDrive').textContent=bh?'Wheel':'Tracks';$('#exDig').textContent=bh?'Hoe':'Arm'}bhSwitch();
  if(m!=='walk'){setSprint(false);trimSet(false)}
  // switching to Walk from a machine you climbed into sets you down beside it
  if(m==='walk'){wk.inside=null;wk.view=wk.yaw}
  setCaps();firstCam=true;fpReset();tipCardHide();
  // the machine's tip: as a card the first time (tipCard), after that as a tip message (Messages: All)
  const tip=(k,name,id,ms)=>{const t=say(id);if(!tipCard(k,name,t))toast(t,'tip',ms)};
  if(m==='dig'||m==='drive')tip('ex','Excavator',padUsed?'exCardPad':kbUsed?'exCardKb':'exCardTouch',4200);
  if(m==='truck')tip('truck','Dump truck',padUsed?'truckCardPad':kbUsed?'truckCardKb':'truckCardTouch',4200);
  if(m==='mow'&&!lawn.startT&&!lawn.done)tip('mow','Mower',kbUsed?'mowKb':'mowTouch',3800);
  if(m==='skid')tip('skid','Skid steer',kbUsed?'skidKb':'skidTouch',4200);
  if(m==='boat')tip('boat','Boat','boatTip',4200);
  if(m==='bike')tip('bike','Dirt bike','bikeTip',4200);
  if(m==='heavy'){const h=hvCur(),n=h.K&&h.K.n||h.k;tip(h.k,n.charAt(0).toUpperCase()+n.slice(1),h.k+'Tip',5200)}
  if(m==='walk')tip('walk','On foot',padUsed?'walkPad':kbUsed?'walkKb':'walkTouch',3800)}
$('#exDrive').onclick=()=>{if(mode==='dig'||bhIn()&&hvCur().hoe)exSwap()};$('#exDig').onclick=()=>{if(mode==='drive'||bhIn()&&!hvCur().hoe)exSwap()};
// Chase, then Cab, then Orbit, then back to Chase
function camSet(m,free){camMode=m;camFree=!!free&&m==='chase';camBase=null;fpReset();
  if(!camFree){camDist=clamp(camDist,5,22);orbitPitch=clamp(orbitPitch,0.08,1.3)}$('#camBtn').dataset.cam=camMode==='cab'?'cab':camFree?'orbit':'chase';
  if(camFree&&!camSet.told){camSet.told=true;toast(say('orbitTip'),'tip',4200)}}
// Machines (top right) drops the list of every machine you can climb into, nearest first, with how far off and which
// way each one is. You are always on foot (owner, Nov 21): nothing here puts you in a seat from a distance. Picking a
// machine you are standing next to climbs in, as Use does; any other says where it is, to walk to. In a machine the
// first row climbs out. Picking one, or tapping the scene, closes it
// where you are: the machine you sit in, or you on foot
function machFrom(){const R=wk.inside&&WK_RIDES[wk.inside];return R?R.o:wk}
function machFt(m){const f=m/FT;return f<1000?Math.round(f/10)*10+' ft':(f/5280).toFixed(1)+' mi'}
// which way from you: north is -z
const machDir=(dx,dz)=>['north','north-east','east','south-east','south','south-west','west','north-west'][Math.round(Math.atan2(dx,-dz)/(Math.PI/4)+8)%8];
const MACH_DIR={north:'N','north-east':'NE',east:'E','south-east':'SE',south:'S','south-west':'SW',west:'W','north-west':'NW'};
// every machine, nearest first: [ride key, its name, metres away, which way]
function machList(){const o=machFrom();return Object.keys(WK_RIDES).map(k=>{const R=WK_RIDES[k];try{const p=R.o;return [k,R.n,Math.hypot(p.x-o.x,p.z-o.z),machDir(p.x-o.x,p.z-o.z)]}catch(e){return [k,R.n,NaN,'']}}).filter(r=>isFinite(r[2])).sort((a,b)=>a[2]-b[2])}
// each row leads with its icon from the owner's HUD icon sheet (shots/hud-icons.png, Prompt Forge, Dec 11: nine in a
// row, 96 px each: excavator, dump truck, mower, shovel, gas main, stake, tape, cone, hard hat); a ride with none keeps the gap
const MACH_IC={walk:8,ex:0,truck:1,mow:2};
const machIc=k=>`<i class="mi"${MACH_IC[k]!=null?` style="background-position:${MACH_IC[k]*12.5}% 0"`:' data-none'}></i>`;
function machDraw(){const cap=t=>t.charAt(0).toUpperCase()+t.slice(1),cur=wk.inside||(mode==='walk'?'walk':''),at=cur==='walk'?wkNear():null;
  let h=cur==='walk'?`<button data-r="walk" aria-pressed="true">${machIc('walk')}<span>On foot</span><small>Walk up to a machine</small></button>`
    :`<button data-r="walk" data-k="${keyLabel('enter')}" aria-pressed="false">${machIc('walk')}<span>Get out</span></button>`;
  for(const [k,n,d,w] of machList())h+=`<button data-r="${k}"${at===k?` data-k="${keyLabel('enter')}"`:''} aria-pressed="${cur===k}">${machIc(k)}<span>${cap(n)}</span><small>${cur===k?'You are in it':at===k?'Get in':machFt(d)+' '+MACH_DIR[w]}</small></button>`;
  $('#ctlMenu').innerHTML=h}
// climb out of the machine you are in, to stand beside it
function getOut(){if(wk.inside)seatToggle();else if(mode!=='walk')setMode('walk')}
// a row of the list: Get out, the machine at hand (climb in), or where a machine is
function machPick(k){if(k==='walk'){getOut();return}const R=WK_RIDES[k];if(!R||wk.inside===k)return;
  if(mode==='walk'&&wkNear()===k){seatToggle();return}
  const o=machFrom(),p=R.o;toast(say(wk.inside?'machOut':'machWalk',{machine:R.n,ft:machFt(Math.hypot(p.x-o.x,p.z-o.z)),way:machDir(p.x-o.x,p.z-o.z),key:kbUsed?keyLabel('enter'):padUsed?'B':say('useIn')}),'tip',4200)}
function showCtl(on){if(on)machDraw();$('#ctlMenu').hidden=!on;$('#ctlBtn').setAttribute('aria-expanded',on)}
$('#ctlBtn').onclick=()=>{showCtl($('#ctlMenu').hidden);showMenu(false)};
$('#ctlMenu').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;showCtl(false);machPick(b.dataset.r)});
$('#ctrlsBtn').onclick=()=>{showCtrls(true);showCtl(false);showMenu(false)};
let resetArm=0;
$('#resetBtn').onclick=()=>{const b=$('#resetBtn');
  if(resetArm&&performance.now()-resetArm<2500){tileReset();resetState();siteSaveAll();resetArm=0;b.textContent='Reset';b.classList.remove('arm');toast(say('reset'),'good');return}
  resetArm=performance.now();b.textContent='Tap again';b.classList.add('arm');
  setTimeout(()=>{if(resetArm&&performance.now()-resetArm>=2400){resetArm=0;b.textContent='Reset';b.classList.remove('arm')}},2500);};
const help=$('#help');
$('#helpBtn').onclick=()=>{help.hidden=false;showMenu(false)};
$('#soundBtn').onclick=()=>{showSound(true);showMenu(false)};

function showMenu(on){const m=$('#menu');if(!on&&!m.hidden)menuShutT=performance.now();m.hidden=!on;$('#menuBtn').setAttribute('aria-expanded',on);if(on)menuFit()}
let menuShutT=-1e9;
// the menu's tabs: one tab's buttons at a time, the last one picked remembered on this device
function setMenuTab(t){if(!document.querySelector(`#menu .mtab[data-mt="${t}"]`))t='play';
  document.querySelectorAll('#menu .mtab').forEach(d=>d.hidden=d.dataset.mt!==t);document.querySelectorAll('#menu .mtabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.mt===t));
  try{localStorage.setItem('bhd_mtab',t)}catch(e){}menuFit()}
$('#menu .mtabs').onclick=e=>{const b=e.target.closest('button');if(b)setMenuTab(b.dataset.mt)};
try{setMenuTab(localStorage.getItem('bhd_mtab')||'play')}catch(e){setMenuTab('play')}
// the menu's top in its own (zoomed) pixels, so its height limit (game.css) keeps it inside the window at any UI size
function menuFit(){const m=$('#menu');if(m.hidden)return;const r=m.getBoundingClientRect(),z=r.height/(m.offsetHeight||1)||1;m.style.setProperty('--mtop',Math.ceil(r.top/z)+'px');m.style.setProperty('--mbot',Math.floor(m.parentNode.getBoundingClientRect().top/z)+'px')}
addEventListener('resize',menuFit);
$('#menuBtn').onclick=()=>{showMenu($('#menu').hidden);showCtl(false)};
$('#view').addEventListener('pointerdown',()=>{showMenu(false);showCtl(false)});
let uiScale=1;
function setUiScale(v){uiScale=+v||1;$('#hud').style.setProperty('--ui',uiScale);menuFit();
  document.querySelectorAll('.sizes button[data-s]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.s===uiScale));try{localStorage.setItem('bhd_ui',uiScale)}catch(e){}}
document.querySelectorAll('.sizes button[data-s]').forEach(b=>b.onclick=()=>setUiScale(b.dataset.s));
try{setUiScale(localStorage.getItem('bhd_ui')||1)}catch(e){setUiScale(1)}
// Graphics: the frame rate line at the bottom of the screen, off unless asked for (saved on this device)
function setFpsShow(on){document.body.classList.toggle('fps',!!on);const b=$('#fpsShow');b.setAttribute('aria-pressed',!!on);b.textContent='Frame rate on screen: '+(on?'on':'off');try{localStorage.setItem('bhd_fps',on?'1':'0')}catch(e){}}
$('#fpsShow').onclick=()=>setFpsShow(!document.body.classList.contains('fps'));
try{setFpsShow(localStorage.getItem('bhd_fps')==='1')}catch(e){setFpsShow(false)}
// minimap size (☰ Minimap, saved on this device): off, or small to extra large; a bigger one also shows more ground (maps.js)
const MINI_PX=[0,96,130,190,260];let miniSz=2;
function setMiniSz(v){miniSz=clamp(Math.round(+v),0,4);if(!(miniSz>=0))miniSz=2;const m=$('#mini');m.hidden=!miniSz;if(miniSz)m.style.setProperty('--mm',MINI_PX[miniSz]+'px');
  for(const b of document.querySelectorAll('[data-mm]'))b.setAttribute('aria-pressed',+b.dataset.mm===miniSz);try{localStorage.setItem('bhd_mini',miniSz)}catch(e){}}
document.querySelectorAll('[data-mm]').forEach(b=>b.onclick=()=>setMiniSz(b.dataset.mm));
{let v=2;try{const t=localStorage.getItem('bhd_mini');if(t!==null)v=+t}catch(e){}setMiniSz(v)}
// the on-screen sticks (☰ Sticks, saved on this device): Auto shows them on a touch screen, or once the screen is touched,
// and leaves a mouse and keyboard without them (the keys and mouse do their work); On and Off force it
let stkPref='auto',stkTouch=matchMedia('(pointer: coarse)').matches;try{const v=localStorage.getItem('bhd_stk');if(v==='on'||v==='off')stkPref=v}catch(e){}
function stickShow(){document.body.classList.toggle('nostk',!(stkPref==='on'||stkPref==='auto'&&stkTouch));
  for(const b of document.querySelectorAll('[data-stk]'))b.setAttribute('aria-pressed',b.dataset.stk===stkPref)}
function setStk(v){stkPref=v;try{localStorage.setItem('bhd_stk',v)}catch(e){}stickShow()}
document.querySelectorAll('[data-stk]').forEach(b=>b.onclick=()=>setStk(b.dataset.stk));
addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!stkTouch){stkTouch=true;stickShow()}},true);
stickShow();
// turn sensitivity (above the left stick): scales the left / right input of the mode you are in, swing, tracks, steering,
// the mower's spin and looking round on foot, from 25% to 200%. Each mode keeps its own (the mower starts at 60%, the
// rest at 100%), saved on this device once moved. The slider sits in the Controls panel
const TURN_DEF={mow:60},TURN_NAME={dig:'Dig',drive:'Drive',truck:'Truck',mow:'Mow',skid:'Skid',walk:'Walk',boat:'Boat',bike:'Bike',heavy:'Heavy'},turnPct={};let turnSens=1;const turnSl=$('#turnSl'),turnBtn=$('#turnBtn');
try{Object.assign(turnPct,JSON.parse(localStorage.getItem('bhd_turnM')||'{}'))}catch(e){}
// shows the current mode's setting; with v, sets it
function setTurnSens(v){if(v!==undefined)turnPct[mode]=clamp(Math.round(+v/5)*5||100,25,200);
  const p=turnPct[mode]||TURN_DEF[mode]||100;turnSens=p/100;turnSl.value=p;turnBtn.textContent=`${p}% · ${TURN_NAME[mode]||mode}`}
setTurnSens();
turnSl.oninput=()=>{setTurnSens(turnSl.value);try{localStorage.setItem('bhd_turnM',JSON.stringify(turnPct))}catch(e){}};
// let go of the slider so the arrow keys drive again
turnSl.onchange=()=>turnSl.blur();
const statusEl=$('#status');try{statusEl.classList.toggle('min',localStorage.getItem('bhd_hudmin')==='1')}catch(e){}
statusEl.onclick=()=>{const m=statusEl.classList.toggle('min');try{localStorage.setItem('bhd_hudmin',m?'1':'0')}catch(e){}};
// the start screen (#help): the map of the islands and the town, drawn live; tap anywhere on land to start there on
// foot (tpGo, maps.js: the nearest spot with room), or Carry on where I was. The machines stay where they were parked
// (walk up to one and Get in). The tests are in ☰ Tools only, so a stray tap can't start one
// on foot you start in first person, and on a PC with the mouse taken for mouse look (the tap that starts counts)
function startIn(m){setMode(m);if(m==='walk'){if(camMode!=='cab')camSet('cab');if(!PHONE)fpMouseLock(true)}try{localStorage.setItem('bhd_seen','1')}catch(e){}startReveal()}
// the first time in, the start card stays up a moment longer while the world runs behind it at the spot you start (up
// to 3 s): what is only made once you are near it (the boats, the props and lawns round you, your own body and gun in
// first person) is made there, and its shaders built and pictures sent to the graphics card (gpuWarm, main.js), so the
// first seconds of looking round don't stutter while that happens in view. Later visits to the card close at once
let startWarmed=false;
function startReveal(){if(help.hidden)return;if(startWarmed||typeof gpuWarm!=='function'){help.hidden=true;return}startWarmed=true;
  const hint=$('#startMapHint');hint.textContent='Getting your spot ready…';spotWarm(()=>{help.hidden=true;hint.textContent='Tap the map to zoom in'})}
// (the look round itself, then end(): also the island tour test's, at its start on Dexter's before the timing starts)
function spotWarm(end){const f0=renderer.info.render.frame,t0=performance.now();let done=false;
  const v0=wk.view,fin=()=>{if(done)return;done=true;wk.view=v0;fpl.yaw=0;fpl.pitch=spotWarm.pt||0;firstCam=true;end()};setTimeout(fin,8000);
  // a few frames there first, so the things made on arrival exist; then, still behind the card, a look all the way round
  // (eight ways level, four looking down), each drawn for real: the first time a way is faced its meshes and pictures go
  // to the graphics card, which on Windows was the stutter of the first look round and first steps; then everything warmed
  const LOOK=[...[1,2,3,4,5,6,7,0].map(i=>[i*Math.PI/4,0]),...[0,1,2,3].map(i=>[i*Math.PI/2,-0.5])];let li=0;
  const raf=n=>new Promise(r=>{const f=()=>--n<=0?r():requestAnimationFrame(f);requestAnimationFrame(f)});
  const look=async()=>{while(li<LOOK.length&&!done&&performance.now()-t0<6500){const [a,p]=LOOK[li++];wk.view=v0+a;fpl.pitch=p;firstCam=true;await raf(2)}
    if(done)return;wk.view=v0;fpl.yaw=0;fpl.pitch=spotWarm.pt||0;firstCam=true;await raf(1);gpuWarm(typeof warmRoot==='function'?warmRoot():scene).then(fin,fin)};
  const wait=()=>{if(done)return;if(renderer.info.render.frame-f0<6&&performance.now()-t0<1500){setTimeout(wait,50);return}look()};wait()}
// the map, its names and a tap on it are js/start.js's (SPICK); its loading cover (LOADP) keeps taps off the map until
// the world is loaded and its shaders built, then a tap starts you there at once
const startReady=()=>LOADP.done&&typeof tpGo==='function'&&typeof warmIdle==='function';
SPICK.go=()=>{const p=SPICK.pick;if(!p)return;if(!startReady()){$('#startMapHint').textContent='Starting there as soon as the island has loaded…';return}
  SPICK.pick=null;startLay();if(!landIn(p.x,p.z,0,0,true)&&!tpSpot('foot',p.x,p.z)){toast(say('tpLake'),'bad');return}
  tpPick={x:p.x,z:p.z};tpGo('foot',true);tpSet(null);startIn('walk');toast(say('startIsl',{island:mapPlace(p.x,p.z),how:'on foot'}),'good',2600)};
// the first time the game opens on a device (no saved worker: after that startBack, below, opens it where you left
// off) it starts you on foot down by the boat dock at the town marina, at the head of the pier's
// gangway looking out along it (owner, Nov 21; before that the brewery's front door, Nov 10: no spot to pick every
// time); the map comes back with ☰ → the start card for going somewhere else. Not for the tests opened from the address
// (?digtest, ?speedtest…) or the headless checks (play.test). START_AT: metres, on the boardwalk about 14 ft back from
// where the pier starts (MAR, marina.js: x 72, z0 about 556.3), yaw π facing -z, north, out over the lake
const START_AT={x:72,z:560.5,yaw:Math.PI};
const startAuto=()=>!PAGE_TEST&&!/^(localhost|127\.|play\.test)/.test(location.hostname)&&!SPICK.pick;
function startAt(){if(bench.on||typeof tour==='object'&&tour.on)return;// (never under a test that is running)
  tpPick={x:START_AT.x,z:START_AT.z};wk.yaw=START_AT.yaw;tpGo('foot',true);tpSet(null);wk.yaw=START_AT.yaw;startIn('walk');toast(say('startBrew'),'good',2600)}
// (on the site, you are put at the start spot as soon as the game can move you, behind the loading cover: what is made
// only near the camera (models, props, puddles, townsfolk; mdlTick, MDL_NEAR) is then made there while loading, and its
// shaders built with the rest. Left at the dig site till the cover lifted, all of it arrived in the first frame there:
// a 15 s freeze in the owner's Windows loading, v428. startAt below then only finishes the job)
// Where you left off (owner, Dec 7: "when I log in stuff is where it was"): a device with a saved worker (site.back,
// save.js: the spot and floor he stood on or the machine he sat in, which way he looked, the camera) opens there
// instead of at the marina, which is now only the first visit's start. startBackPut moves him (behind the loading
// cover, as startEarly does, so what is made only near the camera is made there while loading, and again once the
// world is in: the floors of a building only exist then); startBack lifts the card. ?resume does it on a test address
const startBackOk=()=>typeof site==='object'&&!!site.back&&(startAuto()||/[?&]resume\b/.test(location.search)&&!SPICK.pick);
function startBackPut(){const b=site.back,R=b.in&&WK_RIDES[b.in];
  if(R){wk.inside=b.in;if(R.pick)R.pick();walker.visible=false;const m=b.md&&rideOf(b.md)===b.in?b.md:R.m;if(m!==mode)setMode(m)}
  else{wk.inside=null;Object.assign(wk,{x:b.x,z:b.z,yaw:b.yaw,vy:0,ground:true,airT:0,jumpQ:0,landT:0,spd:0});
    let f=isFinite(b.y)?wkFloor(b.x,b.z,b.y,b.y+WK_STEP):-1e9;if(f<-1e8)f=wkFloor(b.x,b.z,0,1e9);wk.y=f;
    if(mode!=='walk')setMode('walk')}
  const cm=['chase','cab'].includes(b.cm)?b.cm:R?'chase':'cab';if(camMode!==cm||!!b.cf!==camFree)camSet(cm,!!b.cf);
  wk.view=isFinite(b.vw)?b.vw:wk.yaw;spotWarm.pt=fpl.pitch=isFinite(b.pt)?clamp(b.pt,-1.4,1.4):0;firstCam=true}
function startBack(){if(bench.on||typeof tour==='object'&&tour.on)return;const b=site.back;startBackPut();
  // an upper floor that was not built yet when he was put there (a building still arriving): back up onto it while he
  // has not walked off
  if(!b.in&&isFinite(b.y)&&b.y-wk.y>0.5){let n=0;const up=setInterval(()=>{if(++n>40||mode!=='walk'||Math.hypot(wk.x-b.x,wk.z-b.z)>1){clearInterval(up);return}
    const f=wkFloor(b.x,b.z,b.y,b.y+WK_STEP);if(f>-1e8&&Math.abs(f-b.y)<0.3){wk.y=f;wk.vy=0;clearInterval(up)}},500)}
  if(!b.in&&!PHONE&&camMode==='cab')fpMouseLock(true);try{localStorage.setItem('bhd_seen','1')}catch(e){}startReveal();
  toast(say('startBack',{place:b.in&&WK_RIDES[b.in]?'in the '+WK_RIDES[b.in].n:mapPlace(b.x,b.z)}),'good',2600)}
let startEarly=false;
function startWait(){if(!startEarly&&startBackOk()&&typeof tpGo==='function'&&typeof warmIdle==='function'){startEarly=true;try{startBackPut()}catch(e){}}
  if(startBackOk()){if(!startReady()){setTimeout(startWait,200);return}$('#startMap').classList.add('ready');startBack();return}
  if(!startEarly&&startAuto()&&typeof tpGo==='function'&&typeof tpSet==='function'&&typeof warmIdle==='function'){startEarly=true;
    try{tpPick={x:START_AT.x,z:START_AT.z};wk.yaw=START_AT.yaw;tpGo('foot',true);tpSet(null);wk.yaw=START_AT.yaw}catch(e){}}
  if(!startReady()){setTimeout(startWait,200);return}$('#startMap').classList.add('ready');
  if(startAuto()){startAt();return}
  if(SPICK.pick)SPICK.go();else $('#startMapHint').textContent=SPICK.zoom?'Tap again where you want to start':'Tap the map to zoom in'}
startWait();
$('#startResume').onclick=()=>startIn(mode);
$('#helpBtn').addEventListener('click',()=>requestAnimationFrame(()=>{startUnzoom();$('#startMapHint').textContent='Tap the map to zoom in'}));
help.addEventListener('click',e=>{if(e.target===help)startIn(mode)});
// How to play (☰ Play, or the start card's How to play): a list of topics, each a line that opens; words typed in the
// search show only the topics holding all of them, opened. Done, Esc or controller B close it (a panel, panels.js)
const howTopics=[...document.querySelectorAll('#howList dt')].map(dt=>{const dd=dt.nextElementSibling;dt.tabIndex=0;dt.setAttribute('role','button');
  const flip=()=>{dt.classList.toggle('open');howFilter()};dt.onclick=flip;dt.onkeydown=e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();flip()}};return {dt,dd}});
function howFilter(){const ws=$('#howFind').value.trim().toLowerCase().split(/\s+/).filter(Boolean),has=el=>{const t=el.textContent.toLowerCase();return ws.every(w=>t.includes(w))};let n=0;
  for(const {dt,dd} of howTopics){const hit=!ws.length||has(dt)||has(dd)||ws.every(w=>(dt.textContent+' '+dd.textContent).toLowerCase().includes(w)),open=hit&&(ws.length>0||dt.classList.contains('open'));
    dt.hidden=!hit;dd.hidden=!open;dt.setAttribute('aria-expanded',open);if(hit)n++}
  const sc=$('#hScoop');sc.hidden=ws.length>0&&!has(sc);$('#howNone').hidden=n>0||!sc.hidden}
function showHow(on){$('#howBox').hidden=!on;if(!on)return;$('#howFind').value='';for(const t of howTopics)t.dt.classList.remove('open');howFilter();howCardsDraw();
  if(!PHONE&&!padUsed)requestAnimationFrame(()=>$('#howFind').focus({preventScroll:true}))}
$('#howFind').oninput=howFilter;$('#howDone').onclick=()=>showHow(false);
$('#helpBtn').onclick=()=>{showMenu(false);showHow(true)};
$('#ctrlBtn').onclick=()=>showHow(true);
// machine tips: the first time you get into each machine (or first set off on foot) a card says what it is and its main
// keys, until you tap Got it (or it has been up 14 s). Seen ones are remembered on this device; No more tips (or How
// to play's switch) turns them off. While a card is up, the same words don't also come as a message
var tipCards={off:false,seen:{}};try{const v=JSON.parse(localStorage.getItem('bhd_tipcards')||'null');if(v)tipCards={off:!!v.off,seen:v.seen||{}}}catch(e){}
let tipCardT=0;
function tipCardsSave(){try{localStorage.setItem('bhd_tipcards',JSON.stringify(tipCards))}catch(e){}}
function howCardsDraw(){const b=$('#howCards');b.setAttribute('aria-pressed',!tipCards.off);b.textContent='Machine tips: '+(tipCards.off?'Off':'On');$('#howAgain').disabled=!Object.keys(tipCards.seen).length}
function tipCardHide(){$('#tipCard').hidden=true;clearTimeout(tipCardT)}
// k: the machine (its tip and name); true if the card came up
function tipCard(k,name,text){if(tipCards.off||tipCards.seen[k]||edOn||!help.hidden)return false;tipCards.seen[k]=1;tipCardsSave();
  $('#tipCardName').textContent=name;$('#tipCardText').textContent=text;$('#tipCard').hidden=false;clearTimeout(tipCardT);tipCardT=setTimeout(tipCardHide,14000);return true}
$('#tipCardOk').onclick=tipCardHide;
$('#tipCardOff').onclick=()=>{tipCards.off=true;tipCardsSave();tipCardHide();toast(say('tipCardsOff'),'good',3600)};
$('#howCards').onclick=()=>{tipCards.off=!tipCards.off;tipCardsSave();howCardsDraw();if(tipCards.off)tipCardHide()};
$('#howAgain').onclick=()=>{tipCards.seen={};tipCards.off=false;tipCardsSave();howCardsDraw();toast(say('tipCardsAgain'),'good',3000)};
function started(){if(!st.startT)st.startT=performance.now()}
// the version in the menu and on the help card is the last entry in data/effort.js (the build log), so it is never stale
{const E=window.EFFORT,v=E&&E.versions&&E.versions[E.versions.length-1];
  if(v){const d=new Date(v.live).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/Chicago'});
    $('#verMenu').textContent=`Version ${v.v}`;$('#verHelp').textContent=`Version ${v.v}`}}
// updates: a Home Screen app can stay open for days without reloading, so the game re-reads the build log when it comes
// back to the front, when it is restored from the back-forward cache, and every 10 minutes while it is open. The site and
// lawn are saved on the way out (save.js, mower.js), so a newer version reloads at once when the game comes back from the
// background or nothing is under way yet; one that lands mid-play waits behind a tap-to-update button instead of
// reloading under the player's thumbs
const GAME_V=(()=>{const E=window.EFFORT,v=E&&E.versions&&E.versions[E.versions.length-1];return v?v.v:0})();
let verBusy=false;
function verReload(){try{siteSaveAll()}catch(e){}try{lawnSave()}catch(e){}location.reload()}
function verCheck(back){if(verBusy||!GAME_V||!window.fetch)return;verBusy=true;
  fetch('data/effort.js?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.text():'').then(t=>{let n=0;for(const m of t.matchAll(/"v":\s*(\d+)/g))n=Math.max(n,+m[1]);
    if(n<=GAME_V)return;
    if(!bench.on&&(back||!help.hidden||!st.startT))verReload();
    else{const b=$('#updBtn');b.textContent=`Version ${n} is out · tap to update`;b.hidden=false;verAhead(n)}}).catch(()=>{}).finally(()=>{verBusy=false})}
// (a version that lands mid-play: its files are fetched behind the game by sw.js, so the update opens from the device
// instead of downloading at its start, and the button says when it is ready; v557)
let verAheadV=0;
function verAhead(n){try{const sw=navigator.serviceWorker;if(!sw||!sw.controller||verAheadV===n)return;verAheadV=n;sw.controller.postMessage({t:'ahead'})}catch(e){}}
try{if(navigator.serviceWorker)navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.t==='ahead'&&verAheadV){const b=$('#updBtn');if(!b.hidden)b.textContent=`Version ${verAheadV} is ready · tap to update`}})}catch(e){}
$('#updBtn').onclick=verReload;
document.addEventListener('visibilitychange',()=>{if(!document.hidden)verCheck(true)});
addEventListener('pageshow',e=>{if(e.persisted)verCheck(true)});
setInterval(()=>{if(!document.hidden)verCheck(false)},600000);

// messages (☰ Messages, saved on this device): All shows every one; Few, the default, only answers to what you just did
// (a key, click, tap or pad button in the last second) and warnings; Off shows none. Tips ('tip') show on All only
// (var: a script before this one may show a message while the game loads)
var toastTimer=0,msgLvl='few',inT=0;try{const v=localStorage.getItem('bhd_msg');if(v==='all'||v==='off')msgLvl=v}catch(e){}
addEventListener('pointerdown',()=>{inT=performance.now()},true);addEventListener('keydown',()=>{inT=performance.now()},true);
function setMsgLvl(v){msgLvl=v;for(const b of document.querySelectorAll('[data-msg]'))b.setAttribute('aria-pressed',b.dataset.msg===v);try{localStorage.setItem('bhd_msg',v)}catch(e){}}
document.querySelectorAll('[data-msg]').forEach(b=>b.onclick=()=>setMsgLvl(b.dataset.msg));setMsgLvl(msgLvl);
// the messages queue up in the Notices zone: at most 2 at once, newest on top; a warning ('bad') outranks a message,
// which outranks a tip, and a third pushes out the lowest (the oldest of those). The same message again, or a new one
// from the same say() id (a block size, a count), takes over its line instead of adding one; the very same words count up (×2)
var toastQ=[];
function toast(t,kind,ms){kind=kind||'';
  if(msgLvl==='off'||kind==='tip'&&msgLvl!=='all'||msgLvl==='few'&&kind!=='bad'&&performance.now()-inT>1000)return;
  const pri=kind==='bad'?2:kind==='tip'?0:1;if(kind==='tip')kind='';t=String(t);
  const key=typeof sayLast!=='undefined'&&sayLast.t===t?sayLast.id:t,now=performance.now(),until=now+(ms||2200);
  const q=toastQ.find(q=>q.key===key||q.t===t);
  if(q){q.n=q.t===t&&q.show?q.n+1:1;Object.assign(q,{t,kind,pri,until,key,show:true});toastQ.splice(toastQ.indexOf(q),1);toastQ.unshift(q)}
  else{toastQ.unshift({t,kind,pri,until,key,n:1,show:true});
    while(toastQ.length>2){let o=-1;for(let i=toastQ.length-1;i>0;i--)if(o<0||toastQ[i].pri<toastQ[o].pri)o=i;toastQ.splice(o,1)}}
  toastDraw()}
function toastDraw(){const els=[$('#toastText'),$('#toastText2')],now=performance.now();clearTimeout(toastTimer);
  els.forEach((el,i)=>{const q=toastQ[i];if(!q){el.textContent='';el.className='';return}
    el.textContent=q.t+(q.n>1?' ×'+q.n:'');el.className=(q.show?'show ':'')+q.kind});
  let next=Infinity;for(const q of toastQ)next=Math.min(next,q.show?q.until:q.until+260);
  if(next<Infinity)toastTimer=setTimeout(()=>{const n=performance.now();
    toastQ=toastQ.filter(q=>q.show||n<q.until+250);for(const q of toastQ)if(q.show&&n>=q.until-5)q.show=false;toastDraw()},Math.max(16,next-now))}
