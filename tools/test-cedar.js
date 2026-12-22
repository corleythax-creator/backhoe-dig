// Use in a disposable browser with tools/play.js --steps tools/test-cedar.js
module.exports=async page=>page.evaluate(()=>{
  const checks=[],check=(ok,label)=>{if(!ok)throw Error(label);checks.push(label)};
  function go(x,z){
    if(wk.sit)barStand();
    Object.assign(wk,{x,z,y:wkFloor(x,z,0,100),ground:true,swim:false});
    camera.position.set(x,wk.y+1.6,z);cedar.tick(0.1);
  }
  function use(label){const c=useCtx();check(c?.lbl===label,label+' at '+wk.x+', '+wk.z+' (got '+c?.lbl+')');c.run()}
  $('#cedarGo').click();
  check(mode==='walk'&&Math.abs(wk.x-116)<0.2,'Cabin shortcut');
  for(let z=781.08;z<791;z+=0.08){
    const f=wkFloor(116,z,wk.y,wk.y+WK_STEP);
    if(f<-10||f>wk.y+WK_STEP+0.001)throw Error('Porch step at '+z+' from '+wk.y+' to '+f);
    wk.z=z;wk.y=f;wkPushBlocks();
    if(Math.abs(wk.z-z)>0.05)throw Error('Blocked door at '+z);
  }
  check(wk.y>3,'Walked through door');
  go(116,791.1);use('Light fire');use('Put out fire');
  go(117.8,786.45);use('Sit on bench');check(wk.sit,'Seated on porch');barStand();
  go(127,784.7);use('Pitch tent');
  rigSave();town.tent=false;townLoad(JSON.parse(localStorage.getItem(RIG_KEY)).tn);
  check(town.tent,'Tent restored from rig save');
  go(125,783);use('Light fire');
  go(128,783);use('Sleep to 7 AM');check(townHour()===7,'Woke at seven');
  go(125,783);check(useCtx()?.lbl==='Light fire','Fire out after sleep');
  go(126.5,785);use('Pack tent');
  go(125,786.6);use('Sit on log');
  go(139.5,790);use('Sit & fish');use('Cast line');
  for(let i=0;i<190;i++)cedar.tick(0.1);
  use('Reel & release');use('Cast line');barStand();cedar.tick(0.1);
  use('Sit & fish');check(useCtx()?.lbl==='Cast line','Walk away clears line');
  go(CEDAR_LOOK.x,CEDAR_LOOK.z-0.5);use('Sit on rock');barStand();
  go(120,781);$('#cedarSit').click();check(wk.sit&&bar.seat.sp.kind==='ground','Sit on ground');barStand();
  const blocked=[];
  for(const [x,z] of fhDense(CEDAR_PATH,0.3)){
    go(x,z);wkPushBlocks();if(Math.hypot(wk.x-x,wk.z-z)>0.1)blocked.push([x,z,wkSolidsNear().filter(s=>solidOut(s,x,z,WK_R)).map(s=>[s.x,s.z,s.dw,s.rk,s.hx])]);
  }
  // nothing grows in the view up to the porch or on the way
  const inWay=[];for(const g in treeGroups)for(const a of treeGroups[g])if(cedarClear(a.x,a.z,0))inWay.push([a.x,a.z]);
  check(!inWay.length,'Views kept clear '+JSON.stringify(inWay.slice(0,4)));
  check(!blocked.length,'Clear trail '+JSON.stringify(blocked.slice(0,4)));
  return checks;
});
