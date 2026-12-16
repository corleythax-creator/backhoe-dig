// Corley's Island: the town's week (Dec 16). The town already had its hours (town.js townBusy, townRoomOpen), the
// townsfolk's own days (lives.js, days.js) and the delivery van and bus (street.js); this gives the days of the week and
// the hours their routines, the way a real small town runs:
//   Weekends: families out together, the children running a few steps ahead of a parent, stopping to wait and look
//     back, then off again (rtFam); people stopping at the promenade's edge to look out over the lake, long on a
//     weekend afternoon, briefly on a weekday (rtLake); an easier pace on the walks.
//   Weekdays: children at school through the school day (rtScore keeps them out of town from about 8:15 to 3, but on
//     holidays: summer and Christmas), and the yellow school bus at the shelter at 7:35 and 3:20 taking the children on
//     and bringing them back (rtSchool: it is the town bus's run for those minutes, street.js does the stop); the
//     morning and evening rush (townBusy's weekday curve), people brisk on their way to work, a coffee in hand.
//   Shopkeepers: the first one in before opening stops at the door to unlock it, the last one out after closing locks
//     it behind them (rtDoor, from townfolk.js tfGoStep).
//   Rounds: the garbage truck (Tuesday and Friday mornings) down Main Street's west side and back up the east,
//     stopping by the street cans while the man on the back step empties each into the hopper; the mail carrier (Monday
//     to Saturday, late morning) parking on each side of each block and walking the mail to every shop door; a box truck
//     restocking the places that serve food and drink on weekday mornings, its driver wheeling the cases in.
// The trucks and the school bus are built here from boxes (merged by material through shopKit, a plain box far off),
// driven as townfolk.js cars (tfCarNew, tfPath: lanes, the four-way stop, yielding) with their stops through street.js
// stlArrive (rtArrive). Nothing is saved; how often is in Tuning, Town (rt*). rtLife 0 turns it all off.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const RT={t:0,famT:3,lakeT:2,fams:[],trash:null,mail:null,box:null,trashT:25,mailT:40,boxT:60,sb:null,sbDone:{},trashDone:{},mailDone:{},M:{}};
const rtOn=()=>(TU.rtLife??1)>0&&typeof tf==='object';
// a look's age by its id (models/peds: k8_girl, m15_skate, f45_mom, cal_k...)
function rtAge(id){const m=/^(cal_)?([mfk])(\d*)/.exec(id||'');if(!m)return 35;if(m[1])return id.slice(-1)==='k'?9:40;return m[3]?+m[3]:m[2]==='k'?8:35}
const rtKid=p=>rtAge(p.body)<13,rtYoung=id=>rtAge(id)<18;
// school days: weekdays, but summer (June to August) and Christmas to New Year (the real calendar when the island keeps it)
function rtSchoolDay(){if(townWeekend())return false;if(typeof isleCal==='function'&&isleOn()){const c=isleCal();if(c.m>=6&&c.m<=8||c.m===12&&c.d>=22||c.m===1&&c.d<=2)return false}return true}
// tfLook's lean (townfolk.js): the young are at school through the school day, out on their way to and from it, out
// more at weekends and on holidays, home by nine
function rtScore(id){if(!rtOn()||!rtYoung(id))return 0;const h=townHour(),sd=rtSchoolDay();
  if(h>=21||h<7)return 3;
  if(sd){if(h>=8.25&&h<15)return 6;if(h>=7.2&&h<8.25||h>=15&&h<16)return -0.6;return 0}
  return h>=9&&h<19?-0.5:0}
// a free walker: on the walks, doing nothing else
const rtFree=p=>p.w&&!p.off&&!p.room&&!p.go&&!p.goTo&&!p.bus&&!p.drv&&!p.car&&!p.cop&&!p.path&&!p.inside&&!p.dead&&!p.hurt&&!p.hit&&!(p.flee>0)&&!(p.cower>0)&&!p.tg&&!p.ord&&!p.dy&&!p.pu&&!p.rtF&&!p.rt&&!p.reg&&!p.goal;
const rtNear=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function rtLookAt(p,x,z){let a=Math.atan2(x-p.x,z-p.z)-p.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));if(Math.abs(a)<2&&typeof mnrLook==='function')mnrLook(p,a,0,0)}
// make someone one of the young (or any grown-up: kid false), the look least about (as townMake swaps a regular in)
function rtLookAs(p,kid){const C=tf.chars;let b=-1,bs=1e9;for(let i=0;i<C.length;i++){if(tfOff(i)||rtYoung(C[i].id)!==kid)continue;const s=tf.use[i]+Math.random()*0.9;if(s<bs){bs=s;b=i}}
  if(b<0||b===p.ci)return;tf.use[p.ci]--;p.ci=b;p.body=C[b].id;tf.use[b]++;p.ws=null;p.mnA=undefined;tfTwin(p)}

// ---------- families: the children running on ahead ----------
// a child out walking with a grown-up of theirs: beside them a while, then running on ahead along the way they are going,
// waiting there turned round to watch them come, and off again once the grown-up catches up
function rtFamWant(){const h=townHour();if(h<8.5||h>=20)return 0;const wkend=townWeekend()||!rtSchoolDay(),k=TU.rtFam??3;
  return Math.round(wkend?k:h>=15.25?k/3:0)}
function rtFamStart(){const kids=tf.people.filter(p=>rtKid(p)&&rtFree(p));if(!kids.length)return;const k=kids[(Math.random()*kids.length)|0],cam=camera.position;
  let par=null,bd=16;for(const q of tf.people){if(q===k||rtYoung(q.body)||!rtFree(q))continue;const d=rtNear(q,k);if(d<bd){bd=d;par=q}}
  if(!par){if(tfSeen(k.x,k.z,2)&&Math.hypot(k.x-cam.x,k.z-cam.z)<70)return;
    const s=Math.max(0,Math.min(k.w.len,k.s-k.dir*1.6)),[x,z]=tfAt(k.w,s);par=tfPerson({drv:1,w:k.w,s,dir:k.dir,x,z});par.drv=null;par.side=k.side}
  const F={k,p:par,st:'side',t:0,next:3+Math.random()*6,end:150+Math.random()*240,vt:par.vt};par.vt*=0.9;k.rtF=par.rtF=F;RT.fams.push(F)}
function rtFamEnd(F){const k=F.k,p=F.p;k.rtF=p.rtF=null;k.mnJog=false;p.vt=F.vt;if(tf.people.includes(k)&&k.off&&k.off.tag==='rt')roBack(k)}
// where the grown-up is headed: d m on along their way (their walk, round its end onto the next as best we can tell)
function rtAhead(p,d,side){if(p.w&&!p.off){const w=p.w,s=Math.max(0,Math.min(w.len,p.s+p.dir*d)),[x,z,dx,dz]=tfAt(w,s),sx=dx*p.dir,sz=dz*p.dir;return [x-sz*side,z+sx*side]}
  return [p.x+Math.sin(p.yaw)*d,p.z+Math.cos(p.yaw)*d]}
function rtFamStep(F,dt){const k=F.k,p=F.p;F.t+=dt;
  const gone=q=>!tf.people.includes(q)||q.dead||q.hurt||q.hit||q.flee>0||q.cower>0||q.room||q.go||q.goTo||q.bus||q.drv||q.ord;
  if(gone(k)||gone(p)||p.off&&p.off.tag!=='back'||k.off&&k.off.tag!=='rt'&&k.off.tag!=='back'||F.t>F.end&&F.st!=='run'){rtFamEnd(F);return false}
  const d=rtNear(k,p),side=-(p.side>0?1:-1)*0.55;if(d<1.4){k.ghost=Math.max(k.ghost||0,0.4);p.ghost=Math.max(p.ghost||0,0.4)}
  const go=(x,z,v)=>{const o=k.off;if(o&&o.tag==='rt'&&!o.pending&&Math.hypot(o.x-x,o.z-z)<0.7&&o.i<o.pts.length)return;roGo(k,x,z,{near:0.35,tag:'rt',v,max:40})};
  if(F.st==='side'){const [x,z]=rtAhead(p,0.2,side),dd=Math.hypot(x-k.x,z-k.z),v=Math.max(0.6,(p.spd||p.vt)*(dd>2.5?1.3:1));k.mnJog=dd>6;
    if(p.spd<0.2&&dd<1.3){if(k.off&&k.off.tag==='rt'){k.off.pts.length=0;k.off.i=0}k.wait=0.4;k.look=Math.atan2(p.x-k.x,p.z-k.z)}else go(x,z,dd>6?2.6:v);
    const left=p.w&&!p.off?(p.dir>0?p.w.len-p.s:p.s):99;
    if((F.next-=dt)<=0&&p.spd>0.4&&dd<2.5&&left>6.5){const ah=Math.min(left-0.5,5.5+Math.random()*4.5),[ax,az]=rtAhead(p,ah,side);F.st='run';F.wt=0;k.mnJog=true;roGo(k,ax,az,{near:0.4,tag:'rt',v:2.4+Math.random()*0.5,max:20})}}
  else if(F.st==='run'){const o=k.off;if(!o||o.tag!=='rt'||o.i>=o.pts.length&&!o.pending){F.st='wait';F.wt=0;k.mnJog=false}}
  else if(F.st==='wait'){F.wt+=dt;k.wait=0.4;k.look=Math.atan2(p.x-k.x,p.z-k.z);k.mnJog=false;
    // (the grown-up keeps an eye on them)
    if(d>3)rtLookAt(p,k.x,k.z);
    if(d<2.2||F.wt>14||d>16){F.st='side';F.next=(townWeekend()?5:8)+Math.random()*9}}
  return true}

// ---------- at the lake ----------
// someone on the promenade stopping at its edge to look out over the water: at weekends often and long, on weekdays now
// and then for a moment; more in summer, hardly in the dark or the rain, fewer and briefer in the cold
function rtLake(){if(!RT.prom)RT.prom=TF_WALK.filter(w=>!w.x&&w.p.every(q=>Math.abs(q[1]-560.5)<0.2)&&Math.min(w.p[0][0],w.p[w.p.length-1][0])>=9);
  const h=townHour(),wkend=townWeekend(),r=typeof weather==='object'?weather.r||0:0,T=typeof smo==='object'&&isFinite(smo.T)?smo.T:55,
    dark=typeof dn==='object'&&dn.el!=null?ss(-4,6,dn.el):1,se=typeof isleCal==='function'&&isleOn()?isleCal().season:'',
    want=Math.round((wkend?TU.rtLake??6:(TU.rtLake??6)/3)*dark*(1-ss(0.15,0.5,r))*(se==='summer'?1.4:se==='winter'?0.7:1)*(0.35+0.65*ss(15,35,T)));
  const here=tf.people.filter(p=>p.rtL);if(here.length>=want)return;
  const L=tf.people.filter(p=>rtFree(p)&&RT.prom.includes(p.w)&&!rtYoung(p.body));if(!L.length)return;const p=L[(Math.random()*L.length)|0];
  if(p.x<10||Math.abs(p.x-WF.px)<2.5)return;const x=p.x+(Math.random()-0.5)*1.5,z=WF.zN+0.75+Math.random()*0.25,stay=(wkend&&h>=10&&h<18?50+Math.random()*130:15+Math.random()*35)*(0.4+0.6*ss(20,40,T));
  p.rtL=1;if(!roGo(p,x,z,{near:0.3,tag:'lake',max:30,then:q=>{q.look=Math.PI+(Math.random()-0.5)*0.7;q.wait=stay;setTimeout(()=>{q.rtL=0},stay*1000+3000)},fail:q=>{q.rtL=0;roBack(q)}}))p.rtL=0}

// ---------- shopkeepers: unlocking in the morning, locking up at night ----------
// (townfolk.js tfGoStep, for a staff member going in or coming out while the shop is shut): the first in for the day
// stops at the door a few seconds to unlock it (the door stays shut till they do), the last out stops outside to lock it
function rtDoor(p,G,dt){if(!rtOn()||!G.sp||!G.sp.staff||!G.E||!G.E.d)return false;const E=G.E,R=G.R;
  if(G.lk===undefined){const day=fuelDayNo();G.lk=0;G.lt=0;G.lw=2.2+Math.random()*2.5;
    if(!townRoomOpen(R)){if(!G.out&&R.rtU!==day){R.rtU=day;G.lk=1}else if(G.out&&!tf.people.some(q=>q!==p&&q.room===R)){G.lk=1}}}
  if(G.lk!==1)return false;const ox=p.x-E.mx,oz=p.z-E.mz,f=ox*E.ux+oz*E.uz,d=Math.hypot(ox,oz);
  if(G.out?f>0.75&&d<2.2:f>0&&d<1.15){p.spd=0;p.amp+=(0-p.amp)*Math.min(1,dt*6);let a=Math.atan2(-E.ux,-E.uz)-p.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));p.yaw+=a*Math.min(1,dt*5);
    if((G.lt+=dt)>=G.lw){G.lk=2;if(typeof stlBell==='function'&&G.out)stlBell(E.mx,(E.d.y||p.y)+2,E.mz)}return true}
  return false}

// ---------- the school bus ----------
// a conventional yellow school bus: the hood out in front, the long body with its row of windows, black bands and
// bumpers, the stop arm, red and amber lamps on the roof's ends
function rtSchoolModel(){const L=10.4,W=2.45,root=new THREE.Group(),hi=new THREE.Group(),lo=new THREE.Group(),K=shopKit(),
    yel=shopStd(0xf2b21a,0.15,0.42),blk=shopStd(0x141517,0.1,0.6),glass=shopStd(0x1b232a,0.3,0.07,{envMapIntensity:1.5}),chrome=shopStd(0xb8bcc0,0.9,0.25),
    tyre=shopStd(0x151515,0,0.92),hub=shopStd(0x9a9ea2,0.85,0.3),red=shopStd(0xc21d16,0.1,0.4),
    head=Object.assign(new THREE.MeshBasicMaterial({color:0xfff4dc,toneMapped:false}),{userData:{ft:4}}),amb=Object.assign(new THREE.MeshBasicMaterial({color:0xffa42a,toneMapped:false}),{userData:{ft:4}}),
    tail=Object.assign(new THREE.MeshBasicMaterial({color:0xb81c16,toneMapped:false}),{userData:{ft:4}});
  const hood=1.45,zb=L/2-hood,ZA=[L/2-0.85,-L/2+2.3];
  // the hood and grille, the fenders
  K.box(yel,W-0.35,0.95,hood,0,1.05,L/2-hood/2);K.box(blk,W-0.5,0.6,0.04,0,1.0,L/2+0.01);K.box(chrome,W+0.05,0.22,0.16,0,0.45,L/2+0.05);
  // the body: skirt, the black rub rails, the windows with their posts, the roof
  K.box(yel,W,1.15,zb+L/2-0.1,0,1.12,(zb-L/2)/2-0.05);for(const y of [0.98,1.36])K.box(blk,W+0.02,0.06,zb+L/2-0.2,0,y,(zb-L/2)/2-0.05);
  K.box(glass,W-0.02,0.78,zb+L/2-0.4,0,2.08,(zb-L/2)/2);for(let z=zb-0.45;z>-L/2+0.2;z-=0.78)K.box(yel,W+0.016,0.78,0.11,0,2.08,z);
  K.box(yel,W,0.5,zb+L/2-0.1,0,2.72,(zb-L/2)/2-0.05);K.box(glass,W-0.25,0.85,0.04,0,2.15,zb+0.01);K.box(yel,W,0.45,0.12,0,1.47,zb);
  K.box(blk,W+0.04,0.28,0.2,0,0.5,-L/2);
  // the wheel arches' dark, the door (kerb side, -x) behind the hood, the stop arm (the driver's side, +x)
  for(const z of ZA)K.box(blk,W-0.04,0.55,1.25,0,0.62,z);
  K.box(glass,0.04,1.85,0.85,-W/2-0.005,1.55,zb-0.55);K.box(chrome,0.045,1.9,0.05,-W/2-0.01,1.55,zb-0.55);
  K.box(red,0.03,0.42,0.42,W/2+0.12,1.75,zb-0.6);
  for(const s of [-1,1]){K.box(head,0.3,0.16,0.04,s*0.78,0.9,L/2+0.02);K.box(amb,0.22,0.16,0.05,s*0.55,2.86,zb+0.02);K.box(red,0.22,0.16,0.05,s*0.85,2.86,zb+0.02);
    K.box(amb,0.22,0.16,0.05,s*0.55,2.86,-L/2-0.02);K.box(tail,0.22,0.3,0.05,s*0.95,1.05,-L/2-0.02);K.box(blk,0.08,0.34,0.18,s*(W/2+0.35),2.05,zb+0.2)}
  K.add(hi);rtWheels(hi,ZA,W,0.5,tyre,hub);
  const lb=new THREE.Mesh(new THREE.BoxGeometry(W,2.4,L-hood),yel),lh=new THREE.Mesh(new THREE.BoxGeometry(W-0.35,1.2,hood),yel);lb.position.set(0,1.7,-hood/2);lh.position.set(0,0.95,L/2-hood/2);lo.add(lb,lh);
  root.add(hi,lo);lo.visible=false;return {g:root,len:L,wid:W}}
function rtWheels(hi,ZA,W,r,tyre,hub){const tg=new THREE.CylinderGeometry(r,r,0.3,18).rotateZ(Math.PI/2),hg=new THREE.CylinderGeometry(r*0.56,r*0.56,0.31,12).rotateZ(Math.PI/2);
  for(const z of ZA)for(const s of [-1,1]){const w=new THREE.Group();w.position.set(s*(W/2-0.19),r,z);w.userData.q0=1;w.userData.r=r;const t=new THREE.Mesh(tg,tyre),h=new THREE.Mesh(hg,hub);t.castShadow=true;w.add(t,h);hi.add(w)}}
// the run: at 7:35 (taking the children) and 3:20 (bringing them home) on school days, if the town bus is not about;
// it is stl.bus for its run, so the shelter's waiting, boarding and getting off are street.js's (the people there made
// children by rtSchoolKids)
function rtSchoolTick(){const h=townHour(),day=fuelDayNo(),run=h>=7.4&&h<8.1?'am':h>=15.2&&h<15.9?'pm':null;
  if(RT.sb&&!tf.drive.includes(RT.sb))RT.sb=null;
  if(!run||!rtSchoolDay()||RT.sbDone[run]===day||RT.sb||!tf.carsOk||stl.bus)return;
  const [x,z]=TF_IN.E[0];if(tfSeen(x,z,6)&&Math.hypot(x-camera.position.x,z-camera.position.z)<110||tf.drive.some(c=>Math.hypot(c.x-x,c.z-z)<c.len+12))return;
  const M=RT.M.school||(RT.M.school=rtSchoolModel()),{bx,bz}=STL_STOP,S={k:'bus',school:run,out:[[bx,bz,W_],[16.4,650.25,W_,'s'],[-140,650.25,W_],[-146,650.25,W_]],car:null};
  const c=tfCarNew('school',M,tfPath([...TF_IN.E,[bx+16,650.25,W_],[bx,bz,W_]],true),S,null);c.fdO=3.2;c.offN=run==='pm'?3+((Math.random()*4)|0):0;stl.bus=c;stl.busT=Math.max(stl.busT,150);RT.sb=c;RT.sbDone[run]=day;
  // (the morning's children are already at the stop: those waiting there become them, more come along)
  if(run==='am')for(const p of stl.wait)if(!rtYoung(p.body)&&!tfSeen(p.x,p.z,1.2))rtLookAs(p,true)}
// those at the shelter while the school bus is due or there: children (the grown-ups waiting with them stay as they are)
function rtSchoolKids(){const c=RT.sb;if(!c||!tf.drive.includes(c))return;const am=c.S.school==='am';
  for(const p of tf.people){if(!p.bus||p.rtSb)continue;p.rtSb=1;if(rtYoung(p.body))continue;
    // getting off in the afternoon: the children home from school (a parent or two waiting for them stay grown-ups)
    if(p.bus.k==='off'&&!am){rtLookAs(p,true);p.vt*=1.15}
    else if(p.bus.k==='wait'&&am&&!tfSeen(p.x,p.z,1.2)&&Math.random()<0.8)rtLookAs(p,true)}}

// ---------- the trucks ----------
// a truck from boxes: the cab in front (forward is +z), its glass and a body behind of kind k: a packer (the garbage
// truck: the hopper at the back, the rear step and grab bars), a box (the delivery truck: a roll door), or the mail
// truck's short white body with its stripe
function rtTruckModel(k){const T={trash:{L:8.6,W:2.5,cab:2.2,ch:2.75,bh:3.05,c:0x2f5d3a,b:0x2f5d3a,r:0.52},box:{L:7.6,W:2.4,cab:2.0,ch:2.55,bh:3.25,c:0xeeeeea,b:0xe8e6df,r:0.45},
    mail:{L:4.9,W:2.0,cab:1.7,ch:2.25,bh:2.35,c:0xf1f1ee,b:0xf1f1ee,r:0.36}}[k];
  const {L,W,cab,ch,bh,r}=T,root=new THREE.Group(),hi=new THREE.Group(),lo=new THREE.Group(),K=shopKit(),
    cabM=shopStd(T.c,0.2,0.4),bodyM=shopStd(T.b,0.25,0.45),blk=shopStd(0x16171a,0.1,0.65),glass=shopStd(0x1b232a,0.3,0.07,{envMapIntensity:1.5}),
    chrome=shopStd(0xb8bcc0,0.85,0.28),tyre=shopStd(0x151515,0,0.92),hub=shopStd(0x9a9ea2,0.85,0.3),steel=shopStd(0x6c7075,0.7,0.45),
    head=Object.assign(new THREE.MeshBasicMaterial({color:0xfff4dc,toneMapped:false}),{userData:{ft:4}}),tail=Object.assign(new THREE.MeshBasicMaterial({color:0xb81c16,toneMapped:false}),{userData:{ft:4}}),
    amb=Object.assign(new THREE.MeshBasicMaterial({color:0xffa42a,toneMapped:false}),{userData:{ft:4}});
  const z1=L/2,z0=L/2-cab,ZA=k==='mail'?[L/2-0.85,-L/2+0.95]:[L/2-1.0,-L/2+(k==='trash'?2.4:1.7)];
  // the chassis rails under it all, the bumper
  K.box(blk,W-0.5,0.3,L-0.2,0,r+0.12,0);K.box(chrome,W,0.24,0.18,0,r+0.05,z1+0.02);
  // the cab: lower part, the windscreen and side glass, the roof
  K.box(cabM,W,ch*0.5,cab,0,r+0.2+ch*0.25,(z0+z1)/2);K.box(glass,W-0.1,ch*0.36,0.05,0,r+0.2+ch*0.7,z1-0.06,0,-0.12);
  K.box(glass,W+0.01,ch*0.34,cab*0.62,0,r+0.2+ch*0.69,(z0+z1)/2-cab*0.1);K.box(cabM,W,0.14,cab,0,r+0.27+ch,(z0+z1)/2);
  for(const s of [-1,1])K.box(cabM,0.06,ch*0.36,0.1,s*(W/2-0.03),r+0.2+ch*0.7,z1-0.08);
  for(const s of [-1,1]){K.box(head,0.28,0.16,0.04,s*(W/2-0.32),r+0.38,z1+0.03);K.box(blk,0.07,0.32,0.18,s*(W/2+0.3),r+ch*0.72,z1-0.25);K.box(tail,0.16,0.26,0.04,s*(W/2-0.15),r+0.35,-L/2-0.03)}
  K.box(amb,0.5,0.1,0.18,0,r+0.36+ch,z1-0.4);
  const bz0=-L/2,bz1=z0-0.1,bl=bz1-bz0;
  if(k==='trash'){// the packer body, ribbed; the tailgate and hopper sloping back; the rear step and grab bars
    K.box(bodyM,W,bh,bl-1.5,0,r+0.3+bh/2,bz0+1.5+(bl-1.5)/2);for(let z=bz0+1.9;z<bz1-0.2;z+=0.9)for(const s of [-1,1])K.box(bodyM,0.06,bh-0.1,0.12,s*(W/2+0.02),r+0.3+bh/2,z);
    K.box(steel,W-0.05,bh*0.86,1.5,0,r+0.3+bh*0.43+0.15,bz0+0.75,0,0.22);K.box(blk,W-0.4,0.55,0.08,0,r+0.95,bz0+0.12);
    K.box(steel,W-0.2,0.06,0.42,0,r+0.08,bz0-0.18);for(const s of [-1,1])K.box(chrome,0.04,1.2,0.04,s*(W/2-0.35),r+1.1,bz0-0.02)}
  else if(k==='box'){// the box, its roll door ribbed at the back, a ramp's end under it
    K.box(bodyM,W+0.1,bh,bl,0,r+0.3+bh/2,bz0+bl/2);for(let y=0.35;y<bh-0.1;y+=0.32)K.box(steel,W-0.2,0.035,0.03,0,r+0.3+y,bz0-0.02);
    K.box(steel,W-0.3,0.08,0.25,0,r+0.12,bz0-0.1);K.box(shopStd(0x2b5a8c,0.2,0.4),W+0.12,0.36,bl-0.6,0,r+0.75,bz0+bl/2)}
  else{// the mail truck: a short tall body, a red and blue stripe along it, sliding doors
    K.box(bodyM,W,bh,bl,0,r+0.25+bh/2,bz0+bl/2);for(const [c,y] of [[0xb3242a,0.95],[0x1f3d7a,1.1]])K.box(shopStd(c,0.2,0.4),W+0.02,0.1,L-0.25,0,r+y,-0.05);
    K.box(glass,0.03,0.9,0.6,-W/2-0.01,r+1.5,z0+0.35)}
  K.add(hi);rtWheels(hi,ZA,W,r,tyre,hub);
  const lb=new THREE.Mesh(new THREE.BoxGeometry(W,bh,bl),bodyM),lc=new THREE.Mesh(new THREE.BoxGeometry(W,ch,cab),cabM);lb.position.set(0,r+0.3+bh/2,bz0+bl/2);lc.position.set(0,r+0.2+ch/2,(z0+z1)/2);lo.add(lb,lc);
  root.add(hi,lo);lo.visible=false;return {g:root,len:L,wid:W}}
Object.assign(TF_SEAT,{trash:[3.05,0.95],box:[2.75,0.75],mail:[1.55,0.6],school:[3.15,0.9]});
// what the crews carry (townfolk.js tfCarryDraw): a black bag out of a street can, the mail carrier's satchel at the hip
Object.assign(TF_CARRY,{trash:{g:()=>new THREE.SphereGeometry(0.2,8,6).scale(1,1.35,0.9),c:0x15161a,y:-0.3},mail:{g:()=>new THREE.BoxGeometry(0.34,0.28,0.12),c:0x2d3e5c,y:-0.3}});
// a truck setting off along its first leg from an entry that is clear and out of sight
function rtTruckGo(k,R){const legs=R.legs,[x,z]=legs[0][0];if(tfSeen(x,z,4)&&Math.hypot(x-camera.position.x,z-camera.position.z)<110||tf.drive.some(c=>Math.hypot(c.x-x,c.z-z)<c.len+10))return null;
  const M=RT.M[k]||(RT.M[k]=rtTruckModel(k)),S={k,R,leg:0,out:R.out,car:null},c=tfCarNew(k,M,tfPath(legs[0],true),S,null);return c}
// the stops: the garbage truck down the west side's cans and back up the east (a turn in the General Store's lot), the
// mail truck by each side of each block; each leg ends at the curb (x ±2.95), the truck's back to the cans
const RT_TRASH={stops:[[-1,603],[-1,666.5],[-1,688.2],[1,688.2],[1,671.5],[1,603]],
  legs:[[...TF_IN.B,[-8,575.25,E_],[-2,581,S_],[-2,597,S_],[-2.95,608.1,S_]],[[-2.95,608.1,S_],[-2,616,S_],[-2,639.5,S_,'s'],[-2,661,S_],[-2.95,671.6,S_]],
    [[-2.95,671.6,S_],[-2,679,S_],[-2.95,693.2,S_]],[[-2.95,693.2,S_],[-2,705,S_],[-2,721,S_],[0,728.6,E_],[2,721,N_],[2,697,N_],[2.95,683.4,N_]],
    [[2.95,683.4,N_],[2,676.5,N_],[2.95,668.2,N_]],[[2.95,668.2,N_],[2,664.6,N_,'s'],[2,640,N_],[2,612,N_],[2.95,598.2,N_]]],
  out:[[2.95,598.2,N_],[2,590,N_],...TF_OUT_N.B]};
const RT_MAIL={stops:[[-1,580,645],[-1,657,726],[1,657,726],[1,580,645]],
  legs:[[...TF_IN.B,[-8,575.25,E_],[-2,581,S_],[-2.95,591,S_]],[[-2.95,591,S_],[-2,601,S_],[-2,639.5,S_,'s'],[-2,661,S_],[-2.95,671,S_]],
    [[-2.95,671,S_],[-2,683,S_],[-2,721,S_],[0,728.6,E_],[2,721,N_],[2.95,708,N_]],[[2.95,708,N_],[2,698,N_],[2,664.6,N_,'s'],[2,642,N_],[2.95,628,N_]]],
  out:[[2.95,628,N_],[2,618,N_],...TF_OUT_N.B]};
// at the end of a leg (street.js stlArrive, for c.S.k trash and mail): the crew to work; then on (rtNext)
function rtArrive(c){const S=c.S;if(S.k!=='trash'&&S.k!=='mail')return false;c.dbl=1;if(S.k==='trash')rtTrashStop(c);else rtMailStop(c);return true}
function rtNext(c){const S=c.S;S.leg++;c.dbl=0;c.boardT=0;
  if(S.leg<S.R.legs.length){c.path=tfPath(S.R.legs[S.leg],true);c.st='in'}else{c.path=tfPath(S.R.out,false);c.st='out'}c.s=0;c.i=0;c.si=0}
// the truck's frame: a point o ahead of its middle and r to its right (the kerb side)
function rtAt(c,o,r){const h=c.yaw,fx=Math.sin(h),fz=Math.cos(h);return [c.x+fx*o-fz*r,c.z+fz*o+fx*r]}
// a crew member's walk: a list of steps { x, z, then: 'in' (through a door, E) | 'pause' (s, facing a) | 'carry' k }
function rtCrewStep(p,dt){const R=p.rt;if(R.k==='ride'){const c=R.c,[x,z]=rtAt(c,-(c.len/2+0.32),0.55);p.x=x;p.z=z;p.y=c.g.position.y+0.4;p.yaw=c.yaw;p.spd=0;p.amp=0;return true}
  if(p.inside>0){p.inside-=dt;if(p.inside<=0){p.inside=0;const E=R.E;if(E&&E.d)E.d.hold=Math.max(E.d.hold||0,0.6)}return true}
  const st=R.q[R.i];if(!st){R.done=1;p.spd=0;p.amp+=(0-p.amp)*Math.min(1,dt*6);return true}
  if(st.t>0){st.t-=dt;p.spd=0;p.amp+=(0-p.amp)*Math.min(1,dt*6);if(st.a!=null){let a=st.a-p.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));p.yaw+=a*Math.min(1,dt*5)}if(st.t<=0){R.i++;if(st.fn)st.fn(p)}return true}
  const dx=st.x-p.x,dz=st.z-p.z,d=Math.hypot(dx,dz);
  if(st.E&&st.E.d&&d<2.4)st.E.d.hold=Math.max(st.E.d.hold||0,0.6);
  if(d<0.12){if(st.fn&&!st.t)st.fn(p);if(st.in){p.inside=st.in;R.E=st.E;R.i++}else if(st.w>0){st.t=st.w;st.fn=st.fn2||null}else R.i++;return true}
  const tk=tfTurn(p,Math.atan2(dx,dz)-p.yaw,dt);p.spd+=(p.vt*tk*(st.v||1)-p.spd)*Math.min(1,dt*3);const s=Math.min(d,p.spd*dt);p.x+=dx/d*s;p.z+=dz/d*s;
  const pa=padAt(p.x,p.z,p.y+0.4);p.y+=(Math.max(baseHeight(p.x,p.z)+tfLift(p.x,p.z),pa>-1e8?pa:-1e9)-p.y)*Math.min(1,dt*8);
  p.amp+=(Math.min(1,p.spd/1.2)*0.42-p.amp)*Math.min(1,dt*6);p.ph+=p.spd*dt*Math.PI*2/(1.5*p.sc);return true}
// the garbage truck at the cans: the man on the back steps off, takes the bag out of each can near the back, carries it
// to the hopper and slings it in (the packer runs), and steps back on; the driver waits at the wheel
function rtTrashStop(c){const S=c.S,[sd,cz]=S.R.stops[S.leg],cans=(typeof assets!=='undefined'?assets:[]).filter(a=>(a.t==='trashcan'||a.t==='recycle')&&a.x*sd>2.5&&Math.abs(a.x-sd*4.55)<3&&Math.abs(a.z-cz)<6);
  let p=S.crew;if(!p||!tf.people.includes(p)||p.dead||p.hurt){S.crew=null;rtNext(c);return}
  const [hx,hz]=rtAt(c,-(c.len/2+0.75),0),[ox,oz]=rtAt(c,-(c.len/2+0.3),0.9),back=Math.atan2(c.x-hx,c.z-hz),q=[{x:ox,z:oz}];
  for(const a of cans){const ax=a.x-sd*0.45;q.push({x:ax,z:a.z,w:1.2,a:Math.atan2(a.x-ax,0),fn2:r=>{r.carry='trash'}},{x:hx,z:hz,w:1.0,a:back,fn2:r=>{r.carry=null;rtPacker(c)}})}
  q.push({x:ox,z:oz});p.rt={k:'walk',q,i:0,c};p.vt=1.45}
// the mail carrier: out of the truck with the satchel, along the walk to each shop door on that side of the block (in
// through an open one a moment; a shut one's slot), and back
function rtMailStop(c){const S=c.S,[sd,z0,z1]=S.R.stops[S.leg],p=c.drv;if(!p||!tf.people.includes(p)){rtNext(c);return}if(!tf.shopsOk)tfShopsInit();
  const doors=[];for(const R of TF_ROOMS){if(R.si==null||R.home||R.grp)continue;const E=tfEnt(R);if(!E||!E.d||!E.w)continue;if(E.mx*sd<4||E.mz<z0||E.mz>z1)continue;doors.push(E)}
  const north=Math.cos(c.yaw)<0,[ax,az]=rtAt(c,0.6,c.wid/2+0.45);doors.sort((a,b)=>north?b.mz-a.mz:a.mz-b.mz);
  const q=[{x:ax,z:az},{x:sd*MSX,z:az}];
  for(const E of doors){const open=townRoomOpen(E.R);q.push({x:sd*MSX,z:E.wz},{x:E.mx+E.ux*(open?0.05:0.45),z:E.mz+E.uz*(open?0.05:0.45),E,in:open?2.5+Math.random()*2:0,w:open?0:2,a:Math.atan2(-E.ux,-E.uz)},{x:sd*MSX,z:E.wz})}
  const back=doors.length?doors[doors.length-1].wz:az;q.push({x:sd*MSX,z:az},{x:ax,z:az});void back;
  c.drv=null;Object.assign(p,{drv:null,sit:0,car:c,x:ax,z:az,yaw:c.yaw+Math.PI/2,spd:0,carry:'mail',rt:{k:'walk',q,i:0,c}});p.y=baseHeight(ax,az)+tfLift(ax,az);S.crew=p}
// the packer's whine and the thump of the blade (Web Audio, fading with distance)
function rtPacker(c){if(typeof snd==='undefined'||!snd||!snd.ready||!actx||!snd.noise)return;const d=Math.hypot(c.x-camera.position.x,c.z-camera.position.z),g=sndVol(sndCfg.fx)*(TU.rtSound??0.6)*0.55/(1+(d/12)**2);if(g<0.003)return;
  const O=stlOut(c.x,c.g.position.y+1.2,c.z,1),t=O.t+0.3,n=actx.createBufferSource();n.buffer=snd.noise;n.loop=true;const bp=sndFilter('bandpass',420,0.9,null),e=sndGain(0,O.out);n.connect(bp);bp.connect(e);
  e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g*0.7,t+0.25);e.gain.setValueAtTime(g*0.7,t+2.2);e.gain.linearRampToValueAtTime(0,t+2.8);n.start(t);n.stop(t+3);
  const o=actx.createOscillator(),oe=sndGain(0,O.out),lp=sndFilter('lowpass',600,0.7,oe);o.type='sawtooth';o.frequency.setValueAtTime(95,t);o.frequency.linearRampToValueAtTime(150,t+1.2);o.frequency.linearRampToValueAtTime(120,t+2.6);o.connect(lp);
  oe.gain.setValueAtTime(0,t);oe.gain.linearRampToValueAtTime(g*0.35,t+0.3);oe.gain.setValueAtTime(g*0.35,t+2.2);oe.gain.linearRampToValueAtTime(0,t+2.8);o.start(t);o.stop(t+3);o.onended=()=>{e.disconnect();oe.disconnect();bp.disconnect();lp.disconnect()}}
// each truck while it is about: the crew at work, the next leg once they are done, the delivery driver's case
function rtTruckTick(c){const S=c&&c.S;if(!c||!tf.drive.includes(c)){if(S&&S.crew&&S.crew.rt&&tf.people.includes(S.crew))tfDrop(S.crew);return null}
  if(S.k==='trash'){let p=S.crew;if(p&&(!tf.people.includes(p)||p.dead||p.hurt)){if(p.rt)p.rt=null;p=S.crew=null;S.made=1}
    if(!p&&!S.made){S.made=1;p=S.crew=tfPerson({drv:1,car:c});p.drv=null;p.rt={k:'ride',c}}
    if(c.st==='park'&&(!p||p.rt&&p.rt.done)){if(p)p.rt={k:'ride',c};rtNext(c)}}
  else if(S.k==='mail'){const p=S.crew;if(c.st==='park'&&p&&p.rt&&p.rt.done){p.rt=null;p.carry=null;p.car=c;c.drv=p;Object.assign(p,{drv:c,sit:1});tfDriverPlace(c);S.crew=null;rtNext(c)}
    else if(c.st==='park'&&(!p||!tf.people.includes(p))&&!c.drv)rtNext(c)}
  else if(S.k==='dlv'){const p=c.ped,E=S.E;if(p&&tf.people.includes(p)){if(p.inside>0||p.back)p.carry=null;else if(p.path&&p.s>S.boxS-0.2)p.carry='box';
      if(E.d&&(p.path||p.inside>0)&&Math.hypot(p.x-E.mx,p.z-E.mz)<2.4)E.d.hold=Math.max(E.d.hold||0,0.6)}}
  return c}
// the box truck: a weekday morning's restock at a place that serves food or drink (not where the van is)
function rtBoxGo(){const L=stlVanTargets().filter(T=>{tfShopW(T.R);return /^(am|meal|pm)$/.test(T.R.vk)&&!(stl.van&&stl.van.S.R===T.R)});if(!L.length)return null;
  const T=L[(Math.random()*L.length)|0],[x,z]=TF_IN[T.from][0];if(tfSeen(x,z,3)&&Math.hypot(x-camera.position.x,z-camera.position.z)<110||tf.drive.some(c=>Math.hypot(c.x-x,c.z-z)<c.len+10))return null;
  const M=RT.M.box||(RT.M.box=rtTruckModel('box')),S={k:'dlv',E:T.E,R:T.R,out:T.out,car:null};return tfCarNew('box',M,tfPath(T.in,true),S,null)}
// the rounds: which run today, and when
function rtRounds(dt){const h=townHour(),d=townDow(),day=fuelDayNo();
  RT.trash=rtTruckTick(RT.trash);RT.mail=rtTruckTick(RT.mail);RT.box=rtTruckTick(RT.box);
  if(!tf.carsOk)return;
  if(!RT.trash&&(d===2||d===5)&&h>=6.25&&h<10.5&&RT.trashDone.day!==day&&(RT.trashT-=dt)<=0){RT.trashT=8;const c=rtTruckGo('trash',RT_TRASH);if(c){RT.trash=c;RT.trashDone.day=day}}
  if(!RT.mail&&d!==0&&h>=10&&h<14.5&&RT.mailDone.day!==day&&(RT.mailT-=dt)<=0){RT.mailT=8;const c=rtTruckGo('mail',RT_MAIL);if(c){RT.mail=c;RT.mailDone.day=day}}
  if(!RT.box&&d!==0&&h>=6.5&&h<(d===6?10:11.5)&&(RT.boxT-=dt)<=0){const c=rtBoxGo();RT.boxT=c?(TU.rtBoxGap??420)*(d===6?2:1):10;RT.box=c}}

// ---------- the week in the walkers' step ----------
// once for each new walker: an easier pace on a weekend day, brisk in the weekday rush with a coffee in the morning
function rtPace(p){p.rtV=1;if(p.drv||p.room||p.car||p.bus)return;const h=townHour();
  if(townWeekend()){if(h>=9&&h<18)p.vt*=0.9}
  else if(h>=7&&h<9.25||h>=16.75&&h<18.5){p.vt*=1.1;if(h<9.25&&!p.carry&&!rtYoung(p.body)&&Math.random()<0.3)p.carry='cup'}}

// ---------- each frame ----------
function rtTick(dt){if(!rtOn()||!tf.on){if(RT.fams.length){for(const F of RT.fams)F.k.rtF=F.p.rtF=null;RT.fams.length=0}return}dt=Math.min(dt,0.1);
  rtSchoolKids();if((RT.t-=dt)>0)return;const st=0.25;RT.t=st;
  for(const p of tf.people)if(!p.rtV)rtPace(p);
  RT.fams=RT.fams.filter(F=>rtFamStep(F,st));
  if((RT.famT-=st)<=0){RT.famT=2+Math.random()*2;if(RT.fams.length<rtFamWant())rtFamStart()}
  if((RT.lakeT-=st)<=0){RT.lakeT=1.5+Math.random();rtLake()}
  rtSchoolTick();rtRounds(st)}
