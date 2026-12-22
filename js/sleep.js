// Corley's Island: things that stand still skip working out where they are. three.js works out every object's place
// (its matrix from position, turn and size, then times its parent's) every frame for all of them: some 11,500 in town,
// about 2 ms a frame of the game's code (the owner's v506 tour: Main Street held back by the main thread, 20 ms a frame
// against 11 on the graphics card). Here anything that has not moved for a few seconds is put to sleep (its matrix
// kept, matrixAutoUpdate off) and watched: any change to its position, turn or size, or a new parent, wakes it at once,
// so nothing has to know about this. It still follows its parent (three.js passes a moved parent's place down to
// sleeping children). Bones, cameras and lights are left alone. Tuning sleepStill (0 wakes everything).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const slp={list:[],i:0,t:0,snap:new WeakMap(),zz:new Set(),hooked:new WeakSet(),on:true};
function slpWake(o){if(!o.matrixAutoUpdate&&slp.zz.delete(o)){slp.woke=(slp.woke||0)+1;o.matrixAutoUpdate=true;o.matrixWorldNeedsUpdate=true}}
// watching: position and scale's x, y, z become accessors on that object's own vectors; turns through the quaternion's and
// the Euler's change callbacks (each keeps the other in step); a new parent through three.js's added/removed events
function slpHook(o){if(slp.hooked.has(o))return;slp.hooked.add(o);
  for(const v of [o.position,o.scale]){const s={x:v.x,y:v.y,z:v.z};
    for(const k of ['x','y','z'])Object.defineProperty(v,k,{configurable:true,enumerable:true,get(){return s[k]},set(a){if(a!==s[k]){s[k]=a;if(!o.matrixAutoUpdate)slpWake(o)}}})}
  // (a turn set again to what it was, as the machines' every frame, fires the callbacks too: only a real change wakes)
  const q=o.quaternion,r=o.rotation,qc=q._onChangeCallback,rc=r._onChangeCallback,S=slp.snap.get(o),
    turned=()=>!S||q.x!==S[3]||q.y!==S[4]||q.z!==S[5]||q.w!==S[6];
  q._onChange(()=>{qc();if(!o.matrixAutoUpdate&&turned())slpWake(o)});r._onChange(()=>{rc();if(!o.matrixAutoUpdate&&turned())slpWake(o)});
  const w=()=>slpWake(o);o.addEventListener('added',w);o.addEventListener('removed',w)}
const slpSkip=o=>o.isBone||o.isCamera||o.isLight||o.isScene||o.isSkinnedMesh;
// a slice of the scene a frame (all of it every 2 s or so): what has kept the same place two looks running sleeps
function slpTick(){const on=(TU.sleepStill??1)>0;
  if(!on){if(slp.on){slp.on=false;for(const o of [...slp.zz])slpWake(o)}return}slp.on=true;
  if(slp.i>=slp.list.length){const now=performance.now();if(now<slp.t)return;slp.t=now+2000;slp.list.length=0;slp.i=0;
    scene.traverse(o=>{if(!slpSkip(o))slp.list.push(o)});for(const o of slp.zz)if(!o.parent)slp.zz.delete(o)}
  const end=Math.min(slp.list.length,slp.i+3000);
  for(;slp.i<end;slp.i++){const o=slp.list[slp.i];if(!o.matrixAutoUpdate||!o.parent)continue;const p=o.position,q=o.quaternion,c=o.scale;
    let s=slp.snap.get(o);if(!s){s=new Float64Array(11);s[10]=-1;slp.snap.set(o,s)}
    if(s[10]>=0&&s[0]===p.x&&s[1]===p.y&&s[2]===p.z&&s[3]===q.x&&s[4]===q.y&&s[5]===q.z&&s[6]===q.w&&s[7]===c.x&&s[8]===c.y&&s[9]===c.z){
      if(++s[10]>=2){slpHook(o);o.updateMatrix();o.matrixAutoUpdate=false;o.matrixWorldNeedsUpdate=true;slp.zz.add(o);s[10]=-1}}
    else{s[0]=p.x;s[1]=p.y;s[2]=p.z;s[3]=q.x;s[4]=q.y;s[5]=q.z;s[6]=q.w;s[7]=c.x;s[8]=c.y;s[9]=c.z;s[10]=0}}}
// Hidden things skip it too. three.js's own pass (scene.updateMatrixWorld, at the start of every draw of the scene)
// walks every object, shown or not: in town about 13,500, of which some 10,000 sit in hidden groups (the game's own
// stand-ins for the Building Forge buildings, rooms' furniture out of reach, people and boats put away), 4 ms of the
// frame's 30 in a headless measure of Main Street. Here the walk stops at anything hidden and marks it to be worked out
// in full the first frame it shows again, so it is in its right place, after any move made while it was hidden, before
// it is drawn. The shadow stand-ins (shadowproxy.js), hidden except while the shadow map draws, and a LOD's levels
// (three.js picks the level to show after this pass, during the draw: the marina's boats) are still placed. Code
// asking where a hidden thing is goes through getWorldPosition or its own updateMatrixWorld, as before.
const slpU0=THREE.Object3D.prototype.updateMatrixWorld;
// (Dec 22) and three.js then walked all of it again, every group and every part switched off by its layers, to list what is
// in view, and twice more for the sun's shadows: on Main Street 2,700 things each time to find about 600 in view and 400
// casting. This walk visits them anyway, so for a draw of the scene it writes down as it goes what can be drawn at all
// (slpFl.L) and what casts a shadow (slpFl.S), and three.js is handed those two lists as the scene's children till the
// draw is done. The lists keep the scene's own order; a thing with children of its own, or a group with a drawing order,
// is handed over whole. What is only shown for the shadows (shadowproxy.js, forgetown.js bfShellSh) is added there.
// Tuning flatScene 0 gives three's own walks
const slpFl={L:[],S:[],own:null,arm:false};let slpA=null;
// what an object is to those lists: 1 only holds others · 2 the same, a group (its drawing order asked each time) · 3 drawn, or a lamp
function slpKind(o){return o._fk=o.isMesh||o.isLine||o.isPoints||o.isSprite||o.isLight||o.isLOD||o.isCamera||o.isClippingGroup||o.isLightProbeGrid?3:o.isGroup?2:1}
function slpWorld(o,force){const vis=o.visible;if(!vis&&!o.userData.shProxy&&!(o.parent&&o.parent.isLOD)){o.matrixWorldNeedsUpdate=true;return}
  // (an object with its own updateMatrixWorld, a camera, runs that for itself and what it holds)
  if(o.updateMatrixWorld!==slpU0&&o!==scene){if(slpA!==null&&vis){slpA.L.push(o);slpA.S.push(o)}const a=slpA;slpA=null;o.updateMatrixWorld(force);slpA=a;return}
  if(o.matrixAutoUpdate)mwLocal(o);   // (item 162: recomposed only if it moved, core.js)
  if(o.matrixWorldNeedsUpdate||force){if(o.matrixWorldAutoUpdate===true){if(o.parent===null)o.matrixWorld.copy(o.matrix);else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix)}
    o.matrixWorldNeedsUpdate=false;force=true}
  const c=o.children,n=c.length,A=slpA;
  if(A!==null&&o!==scene){const k=o._fk||slpKind(o);
    if(k===3||k===2&&o.renderOrder!==0||!vis){
      if(vis){if(n!==0){A.L.push(o);A.S.push(o)}else if(o.layers.mask!==0){A.L.push(o);if(o.castShadow)A.S.push(o)}}
      if(n!==0){slpA=null;for(let i=0;i<n;i++)slpWorld(c[i],force);slpA=A}
      return}}
  for(let i=0;i<n;i++)slpWorld(c[i],force)}
// (only three.js's own pass each draw: a call that forces it, as fixed.js's survey of the scene, places everything)
scene.updateMatrixWorld=function(force){if(force||!((TU.sleepStill??1)>0)){slpU0.call(this,force);return}
  const F=slpFl;if(!F.arm){slpWorld(this,false);return}
  F.arm=false;F.L.length=F.S.length=0;slpA=F;try{slpWorld(this,false)}finally{slpA=null}F.own=this.children;this.children=F.L};
{const r=renderer.render;renderer.render=function(s,cam){const F=slpFl;if(s!==scene||F.own||!((TU.flatScene??1)>0)||renderer.xr.isPresenting)return r.call(renderer,s,cam);
  F.arm=true;try{return r.call(renderer,s,cam)}finally{F.arm=false;if(F.own){scene.children=F.own;F.own=null}}}}
