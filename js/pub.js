// Corley's Island: how people behave in a bar (both breweries, and any pub or bar room: a room whose hours are the
// evening's, tfShopW's 'pm'). Built on acts.js (what hands are doing) and townfolk.js (rooms, doors, the way in):
// - Ordering: a customer coming in for a seat goes to the bar first and waits at it; the bartender nearest turns to them
//   and pours (pour), and they carry the pint (TF_CARRY pint) on to their seat or their place standing.
// - The glass: a seated customer's pint (the one on the table before them, townfolk.js tfTableDraw) goes down as they
//   drink it (p.pint, by the time spent in sit_drink); once it is empty they go back up to the bar for another (round
//   the furniture, acts.js's trip with T.bar) or go home.
// - Talking at a table: those sat at one table (or stood together) take turns: one talks (sit_chat / talk) to one of the
//   others, turning from one to the next, the rest listen (sit_listen / stand_listen) with their heads turned to the one
//   talking, now and then taking a sip; a turn ends now and then in the whole table laughing (a close-up's face, h.react
//   'happy', and the head back). Someone sitting down or getting up is looked at by the rest.
// - You: walking in, the bartender waves and a few heads turn to the door; at the bar the bartender turns to you, and pours
//   what you order (barDrink, barlife.js); sat at a table with people, or stood by a group, they turn to you too, and now
//   and then all listen to you.
// - The band: when a song ends (barlife.js bar.clapAt, with the claps you hear) everyone in the brewery claps.
// All of it is where people look and which clip they play, worked out four times a second: no new draws or shaders.
// Tuning Town pubLife (0 off). Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const pub={t:0,me:{x:0,y:0,z:0,sc:1,me:1}};
const pubOn=()=>(TU.pubLife??1)>0;
const pubNow=()=>performance.now()/1000;
function pubBar(R){if(!R||R.home||R.grp)return false;tfShopW(R);return R.vk==='pm'}
// where p's (or anyone's) head is
const pubHeadY=q=>q.me?(mode==='walk'?wk.y+(bar.seat?1.15:1.6):camera.position.y):q.y+(q.sit?1.18:1.55)*(q.sc||1);
// p's head (and their eyes, on a close-up) turned to q for s seconds: manner.js's own look (tfFgLook, talkBend), kept
// while it is asked for; past where a neck turns it is let be
function pubLook(p,q,s){if(!q||p===q||q.dead)return;const a0=Math.atan2(q.x-p.x,q.z-p.z)-p.yaw,a=Math.atan2(Math.sin(a0),Math.cos(a0));if(Math.abs(a)>2)return;
  const d=Math.max(0.5,Math.hypot(q.x-p.x,q.z-p.z));p.mnGO=1;p.mnGY=clamp(a,-1.15,1.15);p.mnGP=clamp(Math.atan2(pubHeadY(p)-pubHeadY(q),d),-0.35,0.35)-(p.pubLaugh>pubNow()?0.22:0);
  p.mnGt=pubNow()+Math.max(1,s||0);p.pubTo=q;p.pubLt=p.mnGt}
// the act (acts.js) p plays while this has them; '' hands it back to acts.js
function pubAct(p,k,hold){if(k){p.act=k;p.actT=hold||1e9;p.pubAct=1}else if(p.pubAct){p.pubAct=0;p.actT=0}}
// a close-up's face (tfReact: 'happy')
function pubFace(p,k,s){if(typeof tfReact==='function')tfReact(p,k,s)}

// ---------- the room's tables and the bar ----------
// the seats and places to stand by table: seats whose table point (sp.tf ahead) is within 1 m of a group's first one,
// places standing within 1.4 m; a bar's stools come in twos and threes along it. Worked out again when the spots change
function pubGroups(R){if(R.pubG&&R.pubGk===R.spots)return R.pubG;R.pubGk=R.spots;const G=[];
  for(const sp of R.spots){if(sp.staff||sp.path||sp.band)continue;const s=!!sp.sit,f=s&&sp.tf?sp.tf:0,x=sp.x+Math.sin(sp.yaw)*f,z=sp.z+Math.cos(sp.yaw)*f;
    // (stools along a bar, a metre or so apart, go in twos: those beside each other)
    const st=(sp.dy||0)>0.1,r=st?1.35:s?1:1.4,cap=st?2:6;
    let g=G.find(g=>g.sit===s&&g.st===st&&!!g.up===!!sp.up&&Math.abs(g.y-sp.y)<1&&Math.hypot(g.x-x,g.z-z)<r&&g.sp.length<cap);
    if(!g)G.push(g={x,z,y:sp.y,sit:s,st,up:sp.up,sp:[],c:null,seen:new Set()});g.sp.push(sp)}
  return R.pubG=G}
// the door's frame (townfolk.js tfInPath): [out, across] of a world point
function pubFr(R,E,x,z){const D=R.dO+0.03,vx=E.uz,vz=-E.ux;return [D+(x-E.mx)*E.ux+(z-E.mz)*E.uz,(x-E.mx)*vx+(z-E.mz)*vz]}
function pubFree(R,E,x,z,pad){const [o,s]=pubFr(R,E,x,z);if(Math.abs(s)>R.W-0.2||o<0.3-R.dO||o>R.dO)return false;for(const [bo,bs,hs,ho] of R.sol)if(Math.abs(o-bo)<ho+pad&&Math.abs(s-bs)<hs+pad)return false;return true}
function pubClear(R,E,a,b){const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/0.15));for(let j=1;j<n;j++)if(!pubFree(R,E,a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n,0.22))return false;return true}
// where a customer stands to order: beside a bar stool the bartenders can reach (a stool's own place, a foot back
// from the bar: the way in, tfInPath, reaches it as it reaches the stool), else out from a bartender's place across the
// counter to the first clear floor. R.pubB: [{x, z, yaw (facing the bar), s (the stool, if one), q (who is there)}];
// none without a door frame. Free while nobody waits there and nobody sits on its stool
function pubBars(R,E){if(R.pubB&&R.pubBk===R.spots)return R.pubB;R.pubBk=R.spots;R.pubB=[];if(R.dO==null||!R.sol||!E||!E.d)return R.pubB;
  const S=R.spots.filter(s=>s.staff&&!s.up);if(!S.length)return R.pubB;
  for(const t of R.spots){if(!t.sit||t.up||t.staff||!((t.dy||0)>0.1)||!S.some(s=>Math.hypot(s.x-t.x,s.z-t.z)<3.2))continue;
    const ux=Math.sin(t.yaw),uz=Math.cos(t.yaw);R.pubB.push({x:t.x-ux*0.3,z:t.z-uz*0.3,y:t.y-(t.dy||0),yaw:t.yaw,s:t,q:null})}
  if(R.pubB.length)return R.pubB;
  for(const s of S){const ux=Math.sin(s.yaw),uz=Math.cos(s.yaw),vx=uz,vz=-ux;let inb=false,at=null;
    for(let d=0.2;d<3.2;d+=0.1){const x=s.x+ux*d,z=s.z+uz*d,fr=pubFree(R,E,x,z,0);if(!fr)inb=true;else if(inb){at=d;break}}
    if(at==null)continue;let got=null;
    for(const w of [0,0.35,-0.35,0.7,-0.7,1])for(const k of [0.4,0.55]){const x=s.x+ux*(at+k)+vx*w,z=s.z+uz*(at+k)+vz*w;if(pubFree(R,E,x,z,0.12)){got=[x,z];break}}
    if(got&&!R.pubB.some(b=>Math.hypot(b.x-got[0],b.z-got[1])<0.6))R.pubB.push({x:got[0],z:got[1],y:s.y,yaw:Math.atan2(-ux,-uz),s:null,q:null})}
  return R.pubB}
function pubBarFree(b){return !b.q&&!(b.s&&b.s.who)}
// the way from a to b through the room (each from the door, tfInPath, the shared part cut out where the floor between
// is clear): ground floor only
function pubWay(R,E,A,B){const P=A.slice().reverse().concat(B.slice(1)),out=[P[0]];
  for(let i=0;i<P.length-1;){let j=P.length-1;while(j>i+1&&!pubClear(R,E,P[i],P[j]))j--;out.push(P[j]);i=j}return out}
// the staff of R in, and free
const pubStaff=R=>R.spots.filter(s=>s.staff&&s.who&&s.who.room===R&&!s.who.dead&&!s.who.hurt).map(s=>s.who);

// ---------- ordering ----------
// coming in (tfGoIn): a customer of a bar goes to the bar first, if there is a free place at it ({x, z} to walk to)
function pubOrderGo(p,G){if(!pubOn()||!pubBar(G.R)||G.sp.staff||G.sp.band||!G.E||!G.E.d||!pubStaff(G.R).length)return null;
  const B=pubBars(G.R,G.E).filter(pubBarFree);if(!B.length)return null;const b=B[(Math.random()*B.length)|0];b.q=p;return b}
// the way on from the bar to their own spot, once served
function pubBarToSeat(R,E,b,sp){const A=tfInPath(R,E,b),S=tfInPath(R,E,sp);if(!A||!S)return null;if(sp.up)return A.slice().reverse().concat(S.slice(1));return pubWay(R,E,A,S)}
// stood at the bar (tfGoStep while p.go.bar): still, facing it, until the bartender has poured; then on to the seat
function pubAtBar(p,G,dt){const b=G.bar;p.spd=0;p.amp+=(0-p.amp)*Math.min(1,dt*6);let a=b.yaw-p.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));p.yaw+=a*Math.min(1,dt*4);
  const W=G.wait||(G.wait={t:0,srv:null});W.t+=dt;
  if(W.srv?W.srv.done:W.t>12)W.done=1;
  if(W.t>25)W.done=1;   // (nobody came: they take it themselves and go on)
  if(!W.done)return;b.q=null;const P=pubBarToSeat(G.R,G.E,b,G.sp);G.bar=null;G.wait=null;p.carry='pint';p.pint=1;
  if(!P){G.s=G.path.len;return}P[0]=[p.x,p.z];G.path=tfLine(P);G.s=0}
// the bartender nearest a customer waiting at the bar (or you) turns to them and pours: W {t, srv}
function pubServe(R,who,W,b){if(W.srv||W.done)return;const S=pubStaff(R).filter(s=>!s.pubSrv);if(!S.length)return;
  const s=S.sort((x,y)=>Math.hypot(x.x-b.x,x.z-b.z)-Math.hypot(y.x-b.x,y.z-b.z))[0];W.srv={s,who,t:0,done:0};s.pubSrv=W.srv}
// a bartender's turn at serving: a look up and a nod (a second), pouring (four), handing it over with a smile
function pubSrvStep(s,dt){const V=s.pubSrv,w=V.who;V.t+=dt;if(!w||w.dead||(w!==pub.me&&!w.go&&!(w.trip&&w.trip.ph==='order'))){V.done=1}
  if(!V.done){pubStaffFace(s,w);pubLook(s,w,0.5);if(V.t<1)pubAct(s,'stand_listen');else if(V.t<5)pubAct(s,'pour');else{V.done=1;pubFace(s,'happy',1.5);if(w.uh)pubFace(w,'happy',1.5)}}
  if(V.done){s.pubSrv=null;pubAct(s,'');s.look=0}}
// a bartender turned to someone (their spot's facing kept, their p.look, which tfRoomStep eases them to)
function pubStaffFace(s,q){let a=Math.atan2(q.x-s.x,q.z-s.z)-s.spot.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));s.look=clamp(a,-1.3,1.3);s.t=Math.max(s.t,2)}
// sat down or come to their place standing (tfGoStep): the pint goes on the table before them, or stays in hand
function pubSettle(p){if(!pubBar(p.room))return;if(p.spot.staff||p.spot.band){p.carry=null;return}
  if(p.carry==='pint'){p.pint=1;if(p.sit)p.carry=null}else if(p.pint==null){p.pint=0.3+Math.random()*0.7;if(!p.sit&&!p.spot.staff)p.carry='pint'}}
// another round: up from the seat, round the tables to the bar, served, and back (acts.js acTrip with T.bar)
function pubAgain(p){const R=p.room,sp=p.spot,E=R&&tfEnt(R);if(!E||!E.d||sp.up||!pubStaff(R).length)return false;const B=pubBars(R,E).filter(pubBarFree);if(!B.length)return false;
  const b=B[(Math.random()*B.length)|0],mine=tfInPath(R,E,sp),there=tfInPath(R,E,b);if(!mine||!there)return false;const pts=pubWay(R,E,mine,there);pts[0]=[p.x,p.z];
  b.q=p;p.rounds=(p.rounds||0)+1;p.trip={pts,i:0,ph:p.sit?'up':'go',t:1.3,back:pts.slice().reverse(),bar:b,W:{t:0,srv:null}};pubAct(p,'');if(p.sit){p.act='stand_up';p.actT=1.3}return true}
// at the bar on such a trip (acts.js acTripStep, T.ph 'order')
function pubTripOrder(p,T,dt){const b=T.bar;p.spd=0;p.amp+=(0-p.amp)*Math.min(1,dt*6);let a=b.yaw-p.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));p.yaw+=a*Math.min(1,dt*4);
  const W=T.W;W.t+=dt;if(W.srv?W.srv.done:W.t>12)W.done=1;if(W.t>25)W.done=1;if(!W.done)return;
  b.q=null;p.pint=1;p.carry='pint';T.ph='back';T.pts=T.back;T.pts[T.pts.length-1]=[p.spot.x,p.spot.z];T.i=0}

// ---------- each quarter second ----------
function pubTick(dt){if(!pubOn()||typeof tf==='undefined'||!tf.on)return;if((pub.t-=dt)>0)return;const st=0.25;pub.t=st;const n=pubNow();
  const M=pub.me;M.x=wk.x;M.z=wk.z;M.y=wk.y;M.sit=!!bar.seat;const onFoot=mode==='walk'&&!wk.inside&&walker.visible;
  const clap=bar.clapAt&&bar.clapAt>n-0.3&&bar.clapAt!==pub.clapDone&&bar.L&&bar.L.b?(pub.clapDone=bar.clapAt):0,BG=clap&&bar.L.b.g.position;
  for(const R of TF_ROOMS){if(!R.live||!(R.n>0)||!pubBar(R))continue;const E=R.ent&&tfEnt(R);
    // the bartenders: serving whoever waits at the bar, and you
    for(const s of pubStaff(R))if(s.pubSrv)pubSrvStep(s,st);
    if(E&&E.d)for(const b of pubBars(R,E)){const q=b.q;if(!q)continue;const W=q.go&&q.go.bar===b?q.go.wait:q.trip&&q.trip.bar===b&&q.trip.ph==='order'?q.trip.W:null;
      if(!q.room&&!q.go||q.dead||tf.people.indexOf(q)<0)b.q=null;else if(W)pubServe(R,q,W,b)}
    pubYou(R,E,onFoot,n,st);
    // the people in it
    for(const sp of R.spots){const p=sp.who;if(!p||p.room!==R||p.dead||p.hurt||sp.staff||sp.band)continue;
      if(p.pint==null)pubSettle(p);
      // drinking: the glass goes down while they sip from it (sit_drink, 5 s a sip)
      if(p.act==='sit_drink'&&p.sit&&!p.trip)p.pint=Math.max(0,(p.pint??1)-0.012*st);else if(!p.sit&&p.carry==='pint')p.pint=Math.max(0,(p.pint??1)-0.0035*st);
      // empty: another, or home (tfRoomStep sends them out once p.t runs down)
      if(p.pint<=0.02&&!p.trip&&!p.pubDone){p.pubDone=1;if(!((p.rounds||0)<2&&Math.random()<0.5&&pubAgain(p))){p.t=Math.min(p.t,1+Math.random()*4);p.pubGo=1}}
      if(p.pint>0.02)p.pubDone=p.pubGo=p.pubGoT=0;
      else{if(p.act==='sit_drink'&&!(p.pubSip>n))p.act='';
        // (a seat the way out can't reach, packed in round the tables: gone while nobody is looking)
        if(p.pubGo&&(p.pubGoT=(p.pubGoT||0)+st)>20&&!tfSeen(p.x,p.z,1.5)){tfDrop(p);continue}}
      if(clap&&!p.trip&&Math.hypot(R.x-BG.x,R.z-BG.z)<45){pubAct(p,p.sit?'sit_clap':'clap',1.8+Math.random()*1.4);p.pubAct=0}}
    for(const g of pubGroups(R))pubTalk(R,g,n,st)}}
// a table (or a group stood together) talking, one at a time
function pubTalk(R,g,n,st){const ps=[];for(const sp of g.sp){const p=sp.who;if(p&&p!==bar.me&&p.room===R&&!p.trip&&!p.dead&&!p.hurt&&!(p.act&&/clap/.test(p.act)&&!p.pubAct))ps.push(p)}
  let me=null;if(bar.seat&&g.sp.includes(bar.seat.sp))me=pub.me;
  else if(!g.sit&&mode==='walk'&&!wk.inside&&!bar.seat&&Math.hypot(wk.x-g.x,wk.z-g.z)<1.8&&Math.abs(wk.y-g.y)<1)me=pub.me;
  // newcomers looked at as they sit down; those gone forgotten
  for(const p of ps)if(!g.seen.has(p)){g.seen.add(p);if(g.seen.size>1)for(const q of ps)if(q!==p){q.pubNew=n+1.6+Math.random();q.pubNewTo=p}}
  for(const p of g.seen)if(!ps.includes(p)){g.seen.delete(p);if(p.room===R&&p.trip)for(const q of ps){q.pubNew=n+1.2;q.pubNewTo=p}}
  // on their own: no talking to the air (acts.js picks chatting for anyone seated): a drink, the phone, or just sitting
  if(ps.length+(me?1:0)<2){for(const p of ps){if(p.pubAct)pubAct(p,'');p.pubSay=0;if(/chat|listen|^talk$/.test(p.act||'')){const r=Math.random();p.act=r<0.45?(p.sit?'sit_drink':''):r<0.65?'phone':'';p.actT=8+Math.random()*16}}g.c=null;return}
  let C=g.c;
  if(!C||C.t<=0||C.sp!==me&&!ps.includes(C.sp)){
    // the turn over: now and then the table laughs
    if(C&&C.t<=0&&Math.random()<0.3)for(const p of ps){p.pubLaugh=n+1.3;pubFace(p,'happy',1.6)}
    const cand=ps.filter(p=>p!==(C&&C.sp));let nx=cand.length?cand[(Math.random()*cand.length)|0]:ps[0];if(me&&Math.random()<0.22)nx=me;
    C=g.c={sp:nx,t:nx===me?2.5+Math.random()*2:3+Math.random()*6,to:null,toT:0}}
  C.t-=st;if((C.toT-=st)<=0||!C.to||C.to!==me&&!ps.includes(C.to)){const L=ps.filter(p=>p!==C.sp);if(me&&C.sp!==me)L.push(me,me);C.to=L.length?L[(Math.random()*L.length)|0]:null;C.toT=1.8+Math.random()*2.2}
  for(const p of ps){if(p.pubSrv)continue;const at=p.pubNew>n&&p.pubNewTo&&!p.pubNewTo.dead?p.pubNewTo:null;
    if(p===C.sp){pubAct(p,p.sit?'sit_chat':'talk');p.pubSay=n+0.5;pubLook(p,at||C.to,0.5);continue}
    p.pubSay=0;
    // a sip now and then while listening (seated, with something left in the glass)
    if(p.pubSip>n){pubLook(p,at||C.sp,0.5);continue}
    if(p.sit&&p.pint>0.02&&Math.random()<st*0.05){p.pubSip=n+5;pubAct(p,'sit_drink');pubLook(p,at||C.sp,0.5);continue}
    pubAct(p,p.sit?'sit_listen':'stand_listen');pubLook(p,at||C.sp,0.5)}}
// you in a bar: walking in (the bartender waves, a few look up), standing at the bar (the bartender turns to you)
function pubYou(R,E,onFoot,n,st){let inR=false;
  if(onFoot&&E&&E.d&&R.dO!=null){const [o,s]=pubFr(R,E,wk.x,wk.z),fy=R.spots[0]?R.spots[0].y-(R.spots[0].dy||0):wk.y;inR=o>0.3-R.dO&&o<R.dO+0.2&&Math.abs(s)<R.W&&Math.abs(wk.y-fy)<1.2}
  if(inR&&!R.pubIn&&n>(R.pubInAt||0)){R.pubInAt=n+30;const S=pubStaff(R).filter(s=>!s.pubSrv).sort((a,b)=>Math.hypot(a.x-wk.x,a.z-wk.z)-Math.hypot(b.x-wk.x,b.z-wk.z))[0];
    if(S&&Math.hypot(S.x-wk.x,S.z-wk.z)<14){pubAct(S,'wave',1.7);S.pubAct=0;pubStaffFace(S,pub.me);S.pubWave=n+2.5;pubFace(S,'happy',2)}
    for(const sp of R.spots){const p=sp.who;if(!p||p.room!==R||sp.staff||p.trip||Math.hypot(p.x-wk.x,p.z-wk.z)>9||Math.random()>0.45)continue;p.pubMe=n+1+Math.random()*1.8}}
  R.pubIn=inR;
  for(const sp of R.spots){const p=sp.who;if(!p||p.room!==R)continue;if(p.pubMe>n)pubLook(p,pub.me,0.5);if(sp.staff&&p.pubWave>n&&!p.pubSrv)pubLook(p,pub.me,0.5)}
  // at the bar: the nearest bartender turns to you while you stand there
  if(!inR||!E||!E.d)return;let near=null;for(const b of pubBars(R,E))if(Math.hypot(b.x-wk.x,b.z-wk.z)<1.3)near=b;
  if(!near)for(const b of pubBars(R,E))if(b.s&&Math.hypot(b.s.x-wk.x,b.s.z-wk.z)<2.6)near=b;
  if(!near){pub.at=null;return}pub.at={R,b:near};
  const S=pubStaff(R).filter(s=>!s.pubSrv||s.pubSrv.who===pub.me).sort((a,b)=>Math.hypot(a.x-wk.x,a.z-wk.z)-Math.hypot(b.x-wk.x,b.z-wk.z))[0];
  if(S&&!S.pubSrv){pubStaffFace(S,pub.me);pubLook(S,pub.me,0.5);if(!(S.pubWave>n))pubAct(S,'stand_listen',1)}}
// you ordered (barDrink): the bartender by you pours it
function pubServeMe(){const A=pub.at;if(!A||!pubOn())return;const S=pubStaff(A.R).filter(s=>!s.pubSrv).sort((a,b)=>Math.hypot(a.x-wk.x,a.z-wk.z)-Math.hypot(b.x-wk.x,b.z-wk.z))[0];
  if(S)S.pubSrv={s:S,who:pub.me,t:0.6,done:0}}
