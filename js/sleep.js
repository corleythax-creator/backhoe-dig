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
