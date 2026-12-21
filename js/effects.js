// Corley's Island: shared per-frame vectors and resize.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
// ---------- loop ----------
const tip=new THREE.Vector3(),mid=new THREE.Vector3(),q=new THREE.Quaternion(),tmp=new THREE.Vector3(),camT=new THREE.Vector3(),look=new THREE.Vector3();
let camFov=60,fpsFrames=0,fpsTime=0,fpsT0=0;
// auto resolution's floor (main.js): below 1x during sustained misses of the 60 Hz frame budget
const PR_MIN=0.75;
let last=performance.now(),hudT=0,stVis=false,stVisT=0,shake=0,firstCam=true,fullWarned=false;
// the chase camera's smoothed state (main.js): the machine's own heading eased (camBS), the eased look point and the one
// before it, orbitYaw as last frame left it and when you last turned it yourself
let camBS=0,camOY=0,camUserT=0;const camLk=new THREE.Vector3(),camLkP=new THREE.Vector3();
// the trench's centre line in the grid (empty while the grid is elsewhere)
const trenchK=[];
function trenchKeys(){trenchK.length=0;if(inDig(0,TRENCH_Z0)&&inDig(0,TRENCH_Z1))for(let j=Math.round(gJ(TRENCH_Z0));j<=Math.round(gJ(TRENCH_Z1));j++)trenchK.push(j*V+Math.round(gI(0)))}
trenchKeys();
function resize(){if(renderer.xr.isPresenting)return;const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camFov=(w<h?68:58)+gfxFov;camera.fov=camFov;camera.updateProjectionMatrix()}
addEventListener('resize',()=>{viewDirty=true});resize();
