// Run in a fresh disposable browser with node tools/play.js --steps tools/test-neighborhood.js
module.exports=async page=>page.evaluate(()=>{
  const tests=[];
  function check(ok,label){if(!ok)throw Error(label);tests.push(label)}
  const H=SUB.porches[0],N=SUB.porches[1],C=TF_ROOMS.find(r=>r.si===11);
  function go([x,z],y=H.y){Object.assign(wk,{x,z,y,inside:null});camera.position.set(x,y+1.65,z);neighborhood.tick(1)}
  $('#lifeHome').click();
  check(Math.hypot(wk.x-H.x,wk.z-H.z)<10,'Home shortcut');
  go(H.P(5.2,1.55));useAct();
  check(wk.sit&&bar.seat.sp.porch&&bar.seat.sp.who===bar.me,'Porch seat reserved');
  barStand();check(!H.porch.some(s=>s.who),'Seat released');
  go(H.lounge.rug);neighborhood.use().run();
  const saved=JSON.parse(JSON.stringify(townSave()));town.decor=0;townLoad(saved);
  check(town.decor===1,'Decor save round trip');
  go(H.lounge.bed);neighborhood.use().run();
  check(Math.abs(townHour()-7)<0.001,'Wake at seven');
  weather.r=0;
  check(neighborhood.places(N)[0].porch,'Morning porch');
  weather.r=1;check(!neighborhood.places(N)[0].porch,'Shelter in rain');
  $('#lifeCafe').click();
  check(Math.hypot(wk.x-C.x,wk.z-C.z)<8,'Coffee shortcut');
  C.live=1;
  const w=TOWN_REGS.find(g=>g.id==='walt');
  if(w.p)tfDrop(w.p);
  townRegsTick();check(w.p?.room===C&&w.p.sit,'Morning regular');
  const sp=C.spots.find(s=>s.staff),p=sp.who||tfRoomPut(C,sp);
  const cash=townCash();townOpen(C,p);$('#tsList button').click();
  check(bar.drink?.k==='coffee'&&townCash()<cash,'Paid coffee');
  const seat=C.spots.find(s=>s.sit&&!s.who&&!s.staff);
  go([seat.x,seat.z],seat.y);barSitDown();barPlace();
  check(bar.seat?.R===C&&bar.glass.userData.coffee,'Coffee at a table');
  barStand();
  TU.isleReal=0;dn.t+=((6-townDow())%7)*86400000+2*3600000;
  check(neighborhood.social()&&neighborhood.crowd()===5,'Saturday at nine');
  const balance=townCash();townOpen(C,p);$('#tsList [data-i="4"]').click();
  check(bar.drink.n==='Saturday community pot'&&townCash()===balance,'Community pot is free');
  dn.t+=3*3600000;check(!neighborhood.social()&&townMenu(C).length===4,'Ends at noon');
  dn.t+=7*3600000;TU.seasonDay=200;go(H.P(5.2,0));
  check(H.accents.screen.visible&&H.accents.season===2,'Summer evening');
  dn.t+=5*3600000;TU.seasonDay=355;neighborhood.tick(1);
  check(!H.accents.screen.visible&&H.accents.season===0,'Winter midnight');
  return tests;
});
