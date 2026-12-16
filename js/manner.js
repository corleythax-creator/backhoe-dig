// Corley's Island: how the townsfolk carry themselves on the walks (Dec 16). The walkers on the town's sidewalks
// (townfolk.js tfWalkStep) are steered here a little, the way people on a real street behave:
//   Where they look: at a crosswalk they stop at the curb a moment and look left, right and left again before stepping
//     off; they follow a car going by with their eyes, glance at someone coming the other way and look off before
//     they pass, look in at the shop windows they walk by, and now and then glance about (head and neck only, through
//     Human Forge's turn on the crowd copy and talk.js talkBend on a close-up; no new shader or draw).
//   Passing: someone coming the other way is seen a few steps off and both ease aside (each away from the other), and
//     someone slower ahead is followed at their pace until there is room, then passed on the left; townfolk.js's
//     blocked check (tfBlocked) is still there for a real knot.
//   The weather and the hour in their step: brisker and hunched in the rain without an umbrella (a few young ones jog
//     in a downpour), brisk in the cold, slower on a hot afternoon, a little quicker late at night and on the way to
//     work in the morning; and in a hard rain someone without an umbrella stops under a shop's front till it eases.
//   Friends who meet on the walk sometimes stop and talk a while (bonds.js bdTick, mnrChat).
// Only how they move: nothing here is saved, nothing new is drawn. Tuning: Town `tfManner` (0 turns it all off).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const MNR={sc:0};
const mnrOn=()=>(TU.tfManner??1)>0;
// a person's age by their look's id (models/peds: m35_office, f80_jacket, cal_f...); children 8
function mnrAge(p){if(p.mnA!==undefined)return p.mnA;const id=p.body||'',m=/^(cal_)?([mfk])(\d*)/.exec(id),sx=m?m[1]?id.slice(-1):m[2]:'m';
  return p.mnA=m&&m[3]?+m[3]:sx==='k'?8:35}
// the umbrella share (dress.js): steady per person, so the same people have one all through a shower
const mnrShare=p=>p.dsh??(p.dsh=Math.random());
function mnrUmb(p,r){if(typeof dress!=='object'||dress.umb<0.5||(TU.dress??1)<=0)return false;return mnrShare(p)<=0.35+0.6*ss(0.12,0.5,r)}
// how brisk they walk now (a multiple of their own pace) and how hunched (forward lean, radians), from the rain, the
// cold and heat (smoke.js's air temperature, F) and the hour; worked out once a second
function mnrPace(p){const r=typeof weather==='object'?weather.r||0:0,T=typeof smo==='object'&&isFinite(smo.T)?smo.T:60,h=typeof townHour==='function'?townHour():12,
    age=mnrAge(p),umb=r>0.1&&mnrUmb(p,r),wet=ss(0.08,0.5,r);
  let k=1+(umb?0.07:0.28)*wet;
  k*=1+0.12*ss(42,20,T);k*=1-0.13*ss(82,96,T)*ss(11,14,h)*(1-ss(17,19,h));
  if(h>=22||h<5)k*=1.05;else if(h>=7&&h<9)k*=1.07;else if(h>=13&&h<17&&!wet)k*=0.95;
  if(age>=70)k=1+(k-1)*0.5;
  p.mnU=umb;
  // a downpour without an umbrella: a few of the young and fit run for it
  const jog=!umb&&r>0.62&&age>=12&&age<45&&mnrShare(p)>0.72;p.mnJog=jog;
  p.mnK=jog?Math.max(k,2.6/Math.max(0.5,p.vt)):k;
  p.mnHt=(umb?0.015:0.075)*wet+0.035*ss(38,14,T)}
// someone else on the walks, near p, in front: where they are across and ahead of p (f ahead, l to p's right) and
// whether they come the other way or go p's way
function mnrNear(p){const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw),rx=-fz,rz=fx;let on=null,od=1e9,ah=null,ad=1e9;
  for(const q of tf.people){if(q===p||q.inside||q.drv||q.room||q.car||q.dead||q.hurt||q.go)continue;const ox=q.x-p.x,oz=q.z-p.z;if(Math.abs(ox)>9||Math.abs(oz)>9)continue;
    const f=ox*fx+oz*fz;if(f<0.4||f>7)continue;const l=ox*rx+oz*rz;if(Math.abs(l)>1.3)continue;if(p.tg&&p.tg.lead===q||q.tg&&q.tg.lead===p)continue;
    const c=Math.sin(q.yaw)*fx+Math.cos(q.yaw)*fz;
    if(c<-0.4&&(q.spd||0)>0.2){if(f<od){od=f;on={q,f,l}}}else if(c>0.4&&f<3.2&&f<ad){ad=f;ah={q,f,l}}}
  // you on foot, in their way (coming or standing): stepped round in good time as well
  if(mode==='walk'&&walker.visible&&!wk.inside){const ox=wk.x-p.x,oz=wk.z-p.z,f=ox*fx+oz*fz,l=ox*rx+oz*rz;if(f>0.4&&f<6&&Math.abs(l)<1.3&&f<od){od=f;on={q:wk,f,l}}}
  return [on,ah]}
// a few times a second: how far aside to step (p.mnSt, added to their place across the walk) and the pace to keep
// behind someone slower (p.mnCap)
function mnrPass(p){const [on,ah]=mnrNear(p);let st=0,cap=9;
  if(on&&Math.abs(on.l)<0.85){const s=on.l>0.05?-1:on.l<-0.05?1:(p.side>=0?1:-1);st=s*Math.min(0.45,(0.95-Math.abs(on.l))*0.6)*ss(7,3,on.f)}
  else if(ah&&Math.abs(ah.l)<0.7){const q=ah.q,qv=q.spd||0;
    if(qv<p.vt*(p.mnK||1)*0.85){const s=ah.l>0.05?-1:ah.l<-0.05?1:-1;st=s*Math.min(0.5,(0.9-Math.abs(ah.l))*0.7);
      // too close to slip by yet: walk at their pace
      if(Math.abs(ah.l)<0.45&&ah.f<1.8)cap=Math.max(0,qv*0.95)}}
  const tot=p.side+st;if(Math.abs(tot)>0.85)st=Math.sign(tot)*0.85-p.side;p.mnSt=st;p.mnCap=cap;p.mnOn=on}
// where the eyes go (yaw + to their left, pitch + down, both from the body's facing), with the moment it was set
function mnrLook(p,y,pt,n){p.mnGO=1;p.mnGY=clamp(y,-1.15,1.15);p.mnGP=clamp(pt||0,-0.35,0.35);p.mnGt=performance.now()/1000+0.35}
const mnrRel=(p,x,z)=>{const a=Math.atan2(x-p.x,z-p.z)-p.yaw;return Math.atan2(Math.sin(a),Math.cos(a))};
function mnrGaze(p,dt,n){const G=p.mnG||(p.mnG={k:'',e:0,q:null,c:null,next:n+1+Math.random()*3,seen:null});
  // at a crosswalk's curb or just stepping off: left, right, left (traffic in the near lane comes from the left)
  {const u=n-(p.mnXs??-9);if(u<1.7&&(p.mnXl>0||p.w&&p.w.x)){const y=u<0.55?1.05:u<1.25?-1.05:0.85;mnrLook(p,y,0.05,n);return}}
  // a look already going on, till it is done
  if(G.e>n){if(G.k==='car'&&G.c&&tf.drive.includes(G.c)){const a=mnrRel(p,G.c.x,G.c.z);if(Math.abs(a)<2){mnrLook(p,a,0.04,n);return}}
    else if(G.k==='who'&&G.q){const a=mnrRel(p,G.q.x,G.q.z),d=Math.hypot(G.q.x-p.x,G.q.z-p.z);if(Math.abs(a)<1.6&&d>1.6){mnrLook(p,a,0.02,n);return}G.e=0}
    else if(G.k==='win'||G.k==='about'){mnrLook(p,G.y,G.p,n);return}else G.e=0}
  G.k='';p.mnGO=0;if(n<G.next)return;G.next=n+0.3;
  // a car going by within 16 m, in front or to the side: followed with the eyes a few seconds (once per car)
  for(const c of tf.drive){if(c===G.seen||(c.v||0)<2)continue;const dx=c.x-p.x,dz=c.z-p.z;if(dx*dx+dz*dz>256)continue;const a=mnrRel(p,c.x,c.z);
    if(Math.abs(a)<1.7&&Math.random()<0.55){G.seen=c;G.k='car';G.c=c;G.e=n+1.2+Math.random()*1.8;return}G.seen=c}
  // someone coming the other way, a few steps off: a short glance, then away before passing
  const on=p.mnOn;if(on&&on.q!==G.q&&on.f>3&&on.f<9){G.q=on.q;if(Math.random()<0.5){G.k='who';G.e=n+0.5+Math.random()*0.7;return}}
  // shop windows along Main Street and the cross street, on the shop side of the walk; else now and then a look about
  const x=p.x,z=p.z,sf=!p.w.x&&(Math.abs(x)>MSX-0.8&&Math.abs(x)<MSX+0.9&&z<724||Math.abs(Math.abs(z-MST.cz)-5.15)<0.9);
  if(sf&&Math.random()<0.04){const sh=Math.abs(z-MST.cz)<6&&Math.abs(x)>MSX+1?(z<MST.cz?N_:S_):(x<0?W_:E_);let a=sh-p.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));
    if(Math.abs(a)<1.7){G.k='win';G.y=a*0.9;G.p=0.06;G.e=n+1+Math.random()*1.4;return}}
  if(Math.random()<0.03){G.k='about';G.y=(Math.random()*2-1)*0.75;G.p=-0.08+Math.random()*0.18;G.e=n+0.8+Math.random()*1.3}}
// every frame for a walker on the walks (townfolk.js tfWalkStep, before they move)
function mnrTick(p,dt){if(!mnrOn()||!p.w||p.path){p.mnK=1;p.mnSt=0;p.mnCap=9;p.mnHt=0;p.mnJog=false;p.mnGO=0;p.mnXl=0;p.shel=0;return}
  // (the town's own clock, tf.t: game seconds as townfolk.js steps them)
  const n=tf.t;
  if(!(n<p.mnPT)){p.mnPT=n+0.9+Math.random()*0.2;mnrPace(p)}
  if(!(n<p.mnQT)){p.mnQT=n+0.22+Math.random()*0.08;mnrPass(p)}
  p.mnS=(p.mnS||0)+((p.mnSt||0)-(p.mnS||0))*Math.min(1,dt*1.6);p.mnH=(p.mnH||0)+((p.mnHt||0)-(p.mnH||0))*Math.min(1,dt*1.5);
  // under a shop's front out of the rain: stays while it pours (two and a half minutes at most)
  if(p.shel){const r=typeof weather==='object'?weather.r||0:0;p.shel+=dt;if(r>0.3&&p.shel<150&&p.wait>0)p.wait=Math.max(p.wait,0.5);else if(r<=0.3&&p.wait>2)p.wait=0.5+Math.random()*2;if(p.wait<=0){p.shel=0;p.shelNo=tf.t+150}}
  if(n>(p.mnGT||0)){p.mnGT=n+0.05;mnrGaze(p,dt,n)}}
// at a crosswalk's curb before stepping off: true while they stand and look both ways (most people, once a crossing)
function mnrCurb(p,dt){if(!mnrOn())return false;if(p.mnXd)return false;
  if(!(p.mnXl>0)){if(p.mnXr===undefined)p.mnXr=Math.random();const age=mnrAge(p);if(p.mnJog||age<14&&p.mnXr<0.6||p.mnXr<0.15){p.mnXd=1;p.mnXs=tf.t;return false}
    p.mnXl=1.6+Math.random()*0.6;p.mnXs=tf.t}
  p.mnXl-=dt;if(p.mnXl>0)return true;p.mnXl=0;p.mnXd=1;return false}
// a new walk taken (townfolk.js tfPick): ready to look again at the next curb
function mnrNewWalk(p){p.mnXd=0;p.mnXl=0;p.mnXr=undefined}
// in a hard rain with no umbrella, by a shop front (a, the way to it): how far toward it to step to be under a roof
// (an awning, a porch: rain.js's shelter map, rcOver, which covers the ground round the camera), or -1 for no shelter
// there; townfolk.js tfWalkStep steps them in, sets the wait and turns them to face the street
function mnrShel(p,dt,a){if(!mnrOn()||p.shel||p.tg||p.goal||p.mnJog||tf.t<(p.shelNo||0)||typeof rcOver!=='function')return -1;const r=typeof weather==='object'?weather.r||0:0;
  if(!(r>0.5)||mnrUmb(p,r)||!(Math.random()<dt*0.3*ss(0.5,0.8,r)))return -1;
  for(const d of [0,0.5,1,1.5]){const x=p.x+Math.sin(a)*d,z=p.z+Math.cos(a)*d,h=rcOver(x,z)-p.y;if(h>2&&h<7&&(d===0||!SOLIDS.some(s=>!s.foot&&solidOut(s,x,z,0.3))))return d}return -1}
// two friends meeting on the walk (bonds.js bdTick): now and then they stop and talk a while, not just say hello
function mnrChat(a,b){if(!mnrOn()||!a.w||!b.w||a.tg||b.tg||a.goal||b.goal||a.shel||b.shel||Math.random()>0.45)return 2.5;
  const s=8+Math.random()*16,n=performance.now()/1000;a.mnChat=b.mnChat=n+s;return s}
