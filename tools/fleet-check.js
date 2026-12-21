// Browser integration check. Run in an isolated page with the game loaded,
// its frame loop stopped and the camera free. Never run on an active save.
async function checkFleet(){
 const rows=[],check=(condition,msg)=>{if(!condition)throw Error(msg)};
 const wait=()=>new Promise(r=>setTimeout(r,50));
 const previous=camera.position.clone();
 try{
  for(const h of hvs.filter(o=>['pickup','atv','golf','kart'].includes(o.k))){
   camera.position.copy(h.g.position);
   for(let i=0;i<160;i++){islandFleet.tick(.3);if(h.fleetBody)break;await wait()}
   check(h.fleetBody,h.k+' did not activate');
   const roots=h.g.children.filter(m=>m.visible&&m.name.startsWith('fleet_'));
   check(roots.length===1,'Expected one body');
   check(h.g.children.filter(m=>m.isMesh&&m.visible&&(m.material===hvGlassMat||m.material===famMat)).length===0,'Duplicate shell');
   const body=roots[0];let triangles=0,draws=0,count=0;
   body.traverse(m=>{
    if(!m.isMesh)return;
    const g=m.geometry;check(g.attributes.position&&g.attributes.color&&g.attributes.uv,'Missing vertex data');
    check(g.attributes.position.array.every(Number.isFinite),'Non-finite position');
    if(m.isInstancedMesh)count+=m.count;
    if(m.material.transparent)check(!m.material.depthWrite,'Glass occludes');
    triangles+=g.index.count/3*(m.isInstancedMesh?m.count:1);draws++;
   });
   check(count===4,h.k+' axle count');
   const lite=body.name.endsWith('lite');
   check(!PHONE||lite,'Phone loaded full geometry');
   check(triangles<=(lite?6000:14000)&&draws<=3,'Budget exceeded');
   const inst=body.children.find(o=>o.isInstancedMesh),prev=inst.instanceMatrix.version;
   const [v,steer]=[h.v,h.steer];h.v=2;h.steer=.13;islandFleet.tick(.016);
   check(inst.instanceMatrix.version>prev,'Wheel update');h.v=v;h.steer=steer;islandFleet.tick(.016);
   if(h.k==='pickup')check(pbFloor(h)===1.015,'Cargo floor');
   camera.position.set(2000,0,2000);islandFleet.tick(.3);
   check(!h.fleetBody&&!body.visible,'Distance fallback');
   if(h.k==='pickup')check(pbFloor(h)===1.075,'Restored cargo floor');
   camera.position.copy(h.g.position);islandFleet.tick(.3);check(body.visible,'Body reuse');
   rows.push([body.name,triangles,draws]);
  }
  check(rows.length===8,'Missing vehicle copy');
  if(!PHONE&&mdl.want){
   const h=hvs.find(o=>o.k==='pickup');
   camera.position.copy(h.g.position);islandFleet.tick(.3);
   for(let i=0;i<3;i++)islandFleet.sample(50,true);
   for(let i=0;i<160;i++){islandFleet.tick(.3);if(h.g.getObjectByName('fleet_pickup_lite')?.visible)break;await wait()}
   check(h.g.getObjectByName('fleet_pickup_lite')?.visible,'Pressure drop');
   for(let i=0;i<24;i++)islandFleet.sample(60,true);
   islandFleet.tick(.3);check(h.g.getObjectByName('fleet_pickup_full')?.visible,'Pressure recovery')
  }
 }finally{camera.position.copy(previous);islandFleet.tick(.3)}
 return rows
}
