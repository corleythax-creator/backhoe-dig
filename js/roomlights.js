// Corley's Island: homes light up room by room. A Daylight home (a building with a bedroom or living room and no shop,
// café, pub or the like) no longer lights every room at dusk: each room keeps its own evening by the game's clock
// (townHour) and the day (isle.js): the kitchen at breakfast and from late afternoon through dinner, the living room
// through the evening, bedrooms late and some early mornings, halls with them, a bathroom now and then, the laundry,
// garage and closets seldom, and now and then a room left on all night. Its lights' share of the building's indoor glow
// (forgetown.js bfGlPick, one glow box per lit room in place of the whole building), its real lights from the pool and
// the room fill go by it, fading over half a second. Outdoor lights, porches and businesses keep dusk to dawn. Only how
// it looks: nothing is saved. Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const RL={t:0,day:-1};
const RL_BIZ=/shop|store|caf|pub|taproom|salon|laundromat|lobby|sanctuary|classroom|motel|restroom|cooler|bar\b/i,RL_HOME=/bedroom|living|den\b/i;
// what kind of room a name is, and its evening: [kind, [from, to, chance] ...] (game hours; r adds the room's own
// lateness, 0 to 1 hours as given)
const RL_KINDS=[
  [/kitchen|dining|nook|breakfast/i,'kitchen',[[6.0,7.5,0.65],[16.8,20.4,0.95]]],
  [/living|den\b|sun ?room|family/i,'living',[[17.6,22.4,0.9]]],
  [/bed|dexter's room/i,'bed',[[20.6,23.0,0.7],[5.9,6.9,0.35]]],
  [/bath|powder|toilet/i,'bath',null],
  [/hall|landing|stair|entry|foyer/i,'hall',[[17.9,22.3,0.6]]],
  [/laundry|garage|closet|store|utility|shed/i,'odd',[[18.6,19.6,0.3]]],
  [/office|study/i,'office',[[19.0,22.0,0.45]]]];
const rlHash=(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x)};
// a building's rooms, worked out once per building: null for a business, else [{id, kind, box}] (box as bfGlK's, from
// the room's outline, with its lights' strength over its floor)
function rlRooms(L,B){if(B.rl!==undefined)return B.rl;B.rl=null;const it=bf.lib[L.id];if(!it||!Array.isArray(it.rooms)||!it.rooms.length)return null;
  const names=it.rooms.map(r=>r.name||'');if(names.some(n=>RL_BIZ.test(n))||!names.some(n=>RL_HOME.test(n)))return null;
  const out=[],seed=Math.round(B.g.position.x*7+B.g.position.z*13);
  it.rooms.forEach((r,i)=>{const K=RL_KINDS.find(k=>k[0].test(r.name||''));const ls=B.K.lights.filter(l=>l.room===r.id&&!l.out);
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of r.outline||[]){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1])}
    let box=null;if(ls.length&&x1>x0+0.4&&z1>z0+0.4){let a=0;const col=new THREE.Color(0,0,0);
      for(const l of ls){const lm=l.k*l.k*800;a+=lm;col.r+=l.col.r*lm;col.g+=l.col.g*lm;col.b+=l.col.b*lm}col.multiplyScalar(1/a);
      const hx=(x1-x0)/2,hz=(z1-z0)/2,fy=+r.floorY||0,cy=r.ceilingY!=null?+r.ceilingY:fy+2.7;
      box={mx:(x0+x1)/2,mz:(z0+z1)/2,hx,hz,y0:fy-0.1,y1:cy+0.05,a:Math.min(3,a/(4*hx*hz*BF_GL_LUX)),o:0,col,room:r.id}}
    out.push({id:r.id,kind:K?K[1]:'hall',spans:K?K[2]:[[17.9,22.3,0.6]],seed:seed*31+i*7,box,k:0,want:0})});
  B.rl=out;B.rlBy=new Map(out.map(r=>[r.id,r]));return out}
// whether a room is lit at game hour h on day n
function rlWant(r,h,n){const s=r.seed;
  // a few rooms stay lit all night
  if((r.kind==='hall'||r.kind==='kitchen'||r.kind==='living')&&rlHash(s,n*3+1)<0.05&&(h>=17||h<7))return 1;
  if(r.kind==='bath'){const slot=Math.floor(h*3);return((h>=6&&h<7.6)||(h>=18&&h<23.6))&&rlHash(s+slot*0.37,n)<0.2?1:0}
  for(let j=0;j<r.spans.length;j++){const [a,b,p]=r.spans[j],u=rlHash(s+j*5,n),v=rlHash(s+j*11+3,n);
    if(u>p)continue;const a1=a+(v-0.5)*1.1,b1=b+(rlHash(s+j*17,n)-0.3)*1.6;if(h>=a1&&h<b1)return 1}
  return 0}
// how lit room id of building B is now (0 to 1); 1 for any room of a building that isn't a home
function bfRoomK(B,id){if(B&&!B.rlBy&&B.bizK!=null)return B.bizK;if(!B||!B.rlBy||id==null)return 1;const r=B.rlBy.get(id);return r?r.k:1}
// three times a second (bfGlPick): a home's lit rooms as glow boxes, true when B is a home
function bfRoomBoxes(L,B,d,G){if((TU.roomLights??1)<0.5){B.rlBy=null;return false}const R=rlRooms(L,B);if(!R)return false;if(!B.rlBy)B.rlBy=new Map(R.map(r=>[r.id,r]));
  for(const r of R)if(r.box&&(r.k>0.01||r.want))G.push({B,q:r.box,d});return true}
// every frame: what each home's rooms want now, and their fade
function roomLightsTick(dt){if(!bf.lots.length)return;rlBizTick(dt);if((TU.roomLights??1)<0.5){for(const L of bf.lots)if(L.b)L.b.rlBy=null;return}RL.t-=dt;const h=typeof townHour==='function'?townHour():12;
  let n=0;if(typeof isleCal==='function')n=isleCal().no;const step=Math.min(1,dt*2.2),again=RL.t<=0;if(again)RL.t=0.5;
  for(const L of bf.lots){const B=L.b;if(!B)continue;if(B.rl===undefined)rlRooms(L,B);if(!B.rl)continue;if(!B.rlBy)B.rlBy=new Map(B.rl.map(r=>[r.id,r]));for(const r of B.rl){if(again)r.want=rlWant(r,h,n);r.k+=(r.want-r.k)*step;if(Math.abs(r.want-r.k)<0.003)r.k=r.want}}}

// ---------- businesses keep their hours (idea 98) ----------
// A shop, café or pub with townsfolk of its own (forgetown.js B.gameR, its hours town.js townRoomOpen) is lit inside
// (its lights, its glow, its Open sign) from when the staff come in, half an hour before it opens, until they leave
// half an hour after it closes; closed, only a dim night light stays on. Café tables and patio tables near an eatery
// that is closed are taken in (props.js PROP_AWAY), and the square's are taken in from 11 PM to 6 AM. Only how it
// looks: nothing is saved, and the map editor always shows every table.
const RL_TABLES=new Set(['cafe','umbrella']),rlBiz={t:0,key:''};
function rlBizTick(dt){const h=typeof townHour==='function'?townHour():12,step=Math.min(1,dt*1.5);
  for(const L of bf.lots){const B=L.b;if(!B||!B.gameR||B.gameR.home||B.rl)continue;const R=B.gameR;
    if(B.bizW===undefined||(rlBiz.t<=0))B.bizW=(townRoomOpen(R,h+0.5)||townRoomOpen(R,h-0.5))?1:0.1;
    B.bizK=B.bizK==null?B.bizW:B.bizK+(B.bizW-B.bizK)*step}
  if((rlBiz.t-=dt)>0)return;rlBiz.t=2;
  const edit=typeof edOn!=='undefined'&&edOn,away=[];
  if(!edit&&typeof assets!=='undefined'){const shut=[];for(const L of bf.lots){const B=L.b;if(B&&B.gameR&&B.gameR.kind==='eat'&&B.bizW<0.5)shut.push([B.o.x,B.o.z,(B.rad||8)+6])}
    const late=h>=23||h<6;
    for(const a of assets){if(a.hd||!RL_TABLES.has(a.t))continue;let k=late;for(const [x,z,r] of shut)if((a.x-x)**2+(a.z-z)**2<r*r){k=true;break}if(k)away.push(a)}}
  if(!edit&&typeof sfAway==='function')sfAway(away);
  const key=away.length+':'+away.slice(0,40).map(a=>Math.round(a.x)+','+Math.round(a.z)).join(';');if(key===rlBiz.key)return;rlBiz.key=key;
  for(const a of assets)PROP_AWAY.delete(a);for(const a of away)PROP_AWAY.add(a);if(typeof propsBuild==='function')propsBuild()}
