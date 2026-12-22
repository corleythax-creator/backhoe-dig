// node tools/test-retreat.cjs [path to three.cjs] — logic and geometry only
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const three=require(process.argv[2]||'three'),events={},nodes={},storage={};
let frame,draws=0,loss=false;
const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
const el=()=>({style:{},getContext:()=>ctx,addEventListener:(n,f)=>events[n]=f,click(){this.onclick()},classList:{contains:()=>true,add(){},toggle(){}}});
class Renderer {
 shadowMap={};info={render:{}};
 getContext(){return {isContextLost:()=>loss}}
 setPixelRatio(){}setSize(){}setAnimationLoop(f){frame=f}compileAsync(){return {then:f=>f()}}render(scene,camera){draws++;scene.updateMatrixWorld();camera.updateMatrixWorld()}
}
// (no pictures here: a texture is an empty one)
class TextureLoader {load(){return new three.Texture()}}
const env=vm.createContext({THREE:{...three,WebGLRenderer:Renderer,TextureLoader},document:{createElement:el,body:el(),querySelector:s=>nodes[s]??=el(),addEventListener(){}},innerWidth:844,innerHeight:390,devicePixelRatio:3,addEventListener:(n,f)=>events[n]=f,localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},setTimeout(){},clearTimeout(){},console});
const run=s=>vm.runInContext(s,env);
for(const f of ['cedarland','retreat','cedarart','cedar'])run(fs.readFileSync('js/'+f+'.js','utf8'));
run('beginRetreat()');let t=1;
function step(n=1){while(n--)frame(t+=1000/60)}
const click=id=>{nodes['#'+id].click();step()};
function use(s){assert.equal(run('(wk.sit?cedar.seated():cedar.use())?.lbl'),s);click('use')}
step();click('cedarGo');events.keydown({code:'KeyW'});step(228);events.keyup({code:'KeyW'});
assert.ok(run('wk.z>790.8&&wk.y===3.15'));use('Light fire');step(45);use('Put out fire');
// the Camp button lands within reach of the fire, facing it
click('camp');use('Light fire');use('Put out fire');
assert.ok(run('(camera.position.x-125)*Math.sin(wk.yaw)+(camera.position.z-784)*Math.cos(wk.yaw)<-1'),'camp faces the fire');
run('wk.x=127;wk.z=784.7');step();use('Pitch tent');assert.equal(storage['cedar-tent'],'yes');
run('wk.x=128;wk.z=783');step();use('Sleep to 7 AM');assert.equal(run('townHour()'),7);
click('dock');use('Sit & fish');use('Cast line');step(1200);use('Reel & release');click('cedarSit');
click('ridge');use('Sit on rock');click('clock');click('cedarGo');step();
const count=draws;loss=true;events.webglcontextlost({preventDefault(){}});step();assert.equal(count,draws);
loss=false;events.webglcontextrestored();step();assert.equal(count+1,draws);
let meshes=0;run('scene').traverse(o=>{if(!o.geometry)return;meshes++;for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite),'invalid '+a.name)});
console.log('OK walkthrough, tent save, sleep, fishing, ridge, recovery callbacks and',meshes,'geometry nodes');
// Count visible mesh submissions, excluding shadow passes, sprites and points.
for(const id of ['cedarGo','camp','dock','ridge']){
 click(id);step(2);
 const camera=run('camera'),scene=run('scene'),frustum=new three.Frustum().setFromProjectionMatrix(new three.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 let triangles=0,calls=0;
 scene.traverseVisible(o=>{
  if(!o.isMesh||(o.frustumCulled&&!frustum.intersectsObject(o)))return;
  const g=o.geometry;
  triangles+=(g.index?.count||g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);calls++
 });
 console.log(id,Math.round(triangles),'triangles',calls,'meshes');
 if(id==='ridge'){
  const ray=new three.Raycaster(),v=new three.Vector3(116,5,789);
  ray.camera=camera;ray.set(camera.position,v.clone().sub(camera.position).normalize());
  const hit=ray.intersectObjects(scene.children,true).find(h=>h.object.isMesh);
  assert.ok(hit&&hit.distance>42&&hit.distance<50,'cabin obstructed from ridge');
  assert.ok(Math.abs(v.project(camera).x)<.1,'cabin outside center of frame');
 }
}
const pond=run('scene').getObjectsByProperty('isMesh',true).find(m=>m.material.userData.cedarWater);
assert.ok(pond.geometry.attributes.normal.getY(100)>.99);
assert.ok(run("fhDense(CEDAR_PATH,.3).every(([x,z])=>!SOLIDS.some(s=>Math.abs(x-s.x)<s.hx+.21&&Math.abs(z-s.z)<s.hz+.21))"));
click('cedarGo');
const ratios=[];
run('renderer').setPixelRatio=r=>ratios.push(r);
frame(t+=1000);frame(t+=1000);
assert.ok(ratios.at(-1)<=.6,'emergency downshift');
step(550);assert.ok(ratios.at(-1)>.6,'slow quality restoration');
events.keydown({code:'KeyW'});frame(t+=200);events.keyup({code:'KeyW'});
assert.ok(Math.abs(run('wk.z')-780.96)<.001,'movement over 200ms');
console.log('OK ridge, water normals, trail, adaptive resolution and movement');
// Exercise the island loading draw in isolation, including the error path.
const main=fs.readFileSync('js/main.js','utf8');
const warmSource=main.slice(main.indexOf('function warmDraw(o,all)'),main.indexOf('// everything near too,',main.indexOf('function warmDraw(o,all)')));
const islandCamera=new three.PerspectiveCamera(),world=new three.Scene(),obj=new three.Mesh();
world.add(obj);
for(const failed of [false,true]){
 const box=new three.Vector4(17,21,900,540);
 const gpu={shadowMap:{autoUpdate:true,needsUpdate:true},target:null,scissor:box.clone(),enabled:false,
  getRenderTarget(){return this.target},setRenderTarget(t){this.target=t},
  getScissor(v){return v.copy(this.scissor)},getScissorTest(){return this.enabled},
  setScissorTest(v){this.enabled=v},setScissor(...x){if(x.length===1)this.scissor.copy(x[0]);else this.scissor.set(...x)},
  render(){assert.equal(this.scissor.z,16);assert.ok(this.enabled);if(failed)throw Error('interrupted')}
 };
 const draw=()=>vm.runInNewContext(warmSource+';warmDraw(obj,true)',{THREE:three,renderer:gpu,scene:world,obj,camera:islandCamera,warmDrawCam:islandCamera.clone(),bench:{on:false},vrOn:()=>false,LOADP:{done:false},WARM_LAYER:30,gpuPend:new WeakSet(),postOn:()=>true,postRT:{}});
 if(failed)assert.throws(draw,/interrupted/);else draw();
 assert.ok(gpu.scissor.equals(box)&&!gpu.enabled&&gpu.shadowMap.autoUpdate&&gpu.shadowMap.needsUpdate&&gpu.target===null&&obj.frustumCulled&&!obj.layers.isEnabled(30));
}
console.log('OK warm-up state restored after normal and interrupted draws');
