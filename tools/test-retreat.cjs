// node tools/test-retreat.cjs [path to three.cjs] — logic and geometry only
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const three=require(process.argv[2]||'three'),events={},nodes={},storage={};
let frame,draws=0,loss=false;
const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
const el=()=>({style:{},getContext:()=>ctx,addEventListener:(n,f)=>events[n]=f,click(){this.onclick()},classList:{contains:()=>true,toggle(){}}});
class Renderer {
 shadowMap={};info={render:{}};
 getContext(){return {isContextLost:()=>loss}}
 setPixelRatio(){}setSize(){}setAnimationLoop(f){frame=f}render(scene,camera){draws++;scene.updateMatrixWorld();camera.updateMatrixWorld()}
}
const env=vm.createContext({THREE:{...three,WebGLRenderer:Renderer},document:{createElement:el,body:el(),querySelector:s=>nodes[s]??=el(),addEventListener(){}},innerWidth:844,innerHeight:390,devicePixelRatio:3,addEventListener:(n,f)=>events[n]=f,localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},setTimeout(){},clearTimeout(){},console});
const run=s=>vm.runInContext(s,env);
for(const f of ['retreat','cedar'])run(fs.readFileSync('js/'+f+'.js','utf8'));
run('beginRetreat()');let t=1;
function step(n=1){while(n--)frame(t+=1000/60)}
const click=id=>{nodes['#'+id].click();step()};
function use(s){assert.equal(run('(wk.sit?cedar.seated():cedar.use())?.lbl'),s);click('use')}
step();click('cedarGo');events.keydown({code:'KeyW'});step(215);events.keyup({code:'KeyW'});
assert.ok(run('wk.z>790.8&&wk.y===3.15'));use('Light fire');step(45);use('Put out fire');
click('camp');run('wk.x=127;wk.z=784.7');step();use('Pitch tent');assert.equal(storage['cedar-tent'],'yes');
run('wk.x=128;wk.z=783');step();use('Sleep to 7 AM');assert.equal(run('townHour()'),7);
click('dock');use('Sit & fish');use('Cast line');step(1200);use('Reel & release');click('cedarSit');
click('ridge');use('Sit on rock');click('clock');click('cedarGo');step();
const count=draws;loss=true;events.webglcontextlost({preventDefault(){}});step();assert.equal(count,draws);
loss=false;events.webglcontextrestored();step();assert.equal(count+1,draws);
let meshes=0;run('scene').traverse(o=>{if(!o.geometry)return;meshes++;for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite),'invalid '+a.name)});
console.log('OK walkthrough, tent save, sleep, fishing, ridge, recovery callbacks and',meshes,'geometry nodes');
