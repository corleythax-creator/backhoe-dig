// Corley's Island: the town keeps the calendar (idea 90). On the real dates (Central time, isle.js isleCal) the town
// puts its decorations up and takes them down again:
//   Halloween (October 1 to November 1): jack-o'-lanterns and corn shocks at the doors, corn tied round Harbor Square's
//     lamp posts, straw bales, pumpkins and a scarecrow at the green's corners.
//   Christmas (the day after Thanksgiving to January 6): a 30 ft tree on the green, lit in four colours, a wreath on
//     every outside door of the town's buildings and on the square's lamp posts, lights wound round Main Street's trees.
//   The Fourth of July (June 28 to July 6): flags on the square's lamp posts and beside the houses' doors, fans of
//     bunting over the shops' doors, pennants along the promenade rail.
// They are props.js kinds (xmastree, xmaslts, treelts, wreath, cornshock, bunting, flagfan, postflag, pumpkins, straw,
// scarecrow) laid through PROP_EXTRA beside Oasis Fuel's (isle.js isleLay), so they are drawn, lit after dark and
// solid like placed things without being the map's to save; what hangs on a post or a door carries its own height (hy).
// The doors are the Daylight buildings' outside ground-floor doors (forgetown.js marks them ext, with their lot), so
// the doors' decorations come with the town on High and Ultra and follow a building the map editor moves.
// Tuning holiday shows one whatever the date (1 Halloween, 2 Christmas, 3 the Fourth, 4 none).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const HOL={key:'',items:[],now:''};
// Thanksgiving: the fourth Thursday of November
function holThanks(y){const d1=new Date(Date.UTC(y,10,1)).getUTCDay();return 1+((4-d1+7)%7)+21}
// which holiday's decorations are up today ('' for none)
function holNow(){const f=Math.round(TU.holiday??0);if(f>0)return ['','halloween','xmas','july4',''][f]||'';
  const c=isleCal(),m=c.m,d=c.d;
  if(m===10||(m===11&&d<=1))return 'halloween';
  if((m===11&&d>holThanks(c.y))||m===12||(m===1&&d<=6))return 'xmas';
  if((m===6&&d>=28)||(m===7&&d<=6))return 'july4';return ''}
// the green's middle (the square's lamps face it) and where the tree stands on its east lawn
const HOL_SQ={x:-61,z:595},HOL_TREE={x:-45,z:590};
const holInTown=(x,z)=>x>TD_BOX[0]&&x<TD_BOX[1]&&z>TD_BOX[2]&&z<TD_BOX[3];
// the square's park lamps and the town's street lights (placed things), with the way to the green's middle
function holLamps(){const L=[];if(typeof assets==='undefined')return L;
  for(const a of assets)if(!a.hd&&(a.t==='lamp'||a.t==='streetlt')&&holInTown(a.x,a.z)){const dx=HOL_SQ.x-a.x,dz=HOL_SQ.z-a.z,n=Math.hypot(dx,dz)||1;
    L.push({a,y:surfAt(a.x,a.z),ux:dx/n,uz:dz/n,yaw:Math.atan2(dx,dz),sq:n<60})}
  return L}
// the town's outside doors, one list per building: the middle of the doorway at its floor, out and along
function holDoors(){const by=new Map();if(typeof RM_DOORS==='undefined')return by;
  for(const d of RM_DOORS){if(!d.ext||!d.lot||Math.abs(d.x)>5e4)continue;const hw=d.w/2,ax=Math.cos(d.f),az=-Math.sin(d.f),ox=Math.sin(d.f),oz=Math.cos(d.f);
    const D={x:d.x+ax*hw,z:d.z+az*hw,y:d.y,f:d.f,hw,ax,az,ox,oz,area:d.lot.area};if(!by.has(d.lot))by.set(d.lot,[]);by.get(d.lot).push(D)}
  return by}
// a building's front door: the one facing most nearly the way the building does
const holFront=(L,ds)=>{const f=(L.turn||0)*Math.PI/180;let best=ds[0],bk=-2;for(const d of ds){const k=Math.cos(d.f-f);if(k>bk){bk=k;best=d}}return best};
function holLay(h){const I=[],put=(t,x,z,yaw,o)=>I.push(Object.assign({t,x,z,yaw:yaw||0,s:1,c:0,hol:1},o||{}));
  const lamps=holLamps(),doors=holDoors();
  if(h==='xmas'){
    put('xmastree',HOL_TREE.x,HOL_TREE.z,0.3);[3,4,5,2].forEach((c,k)=>put('xmaslts',HOL_TREE.x,HOL_TREE.z,0.3+k*Math.PI/2+0.4,{c}));
    for(const l of lamps)put('wreath',l.a.x+l.ux*0.13,l.a.z+l.uz*0.13,l.yaw,{hy:l.y+(l.a.t==='streetlt'?2.2:1.9)});
    // (on the wall over each outside door, not on the door: the doors swing open and it hung in the air, PC test v644)
    for(const ds of doors.values())for(const d of ds)put('wreath',d.x+d.ox*0.1,d.z+d.oz*0.1,d.f,{hy:d.y+2.45});
    if(typeof FX!=='undefined')for(const it of FX)if(it.t==='fxtree'&&Math.abs(it.cx)<14&&it.cz>590&&it.cz<790)put('treelts',it.cx,it.cz,it.cz*1.7)}
  if(h==='halloween'){
    for(const l of lamps)if(l.sq)put('cornshock',l.a.x,l.a.z,l.yaw);
    for(const [L,ds] of doors){const d=holFront(L,ds),s=d.hw+0.5;
      put('pumpkins',d.x+d.ox*0.9+d.ax*s,d.z+d.oz*0.9+d.az*s,d.f);if(L.area==='homes')put('cornshock',d.x+d.ox*0.55-d.ax*s,d.z+d.oz*0.55-d.az*s,d.f)}
    // the green's west corners and either side of its axis by the road, just inside the paths (the stalls line the east side)
    for(const [x,z,sx,sz] of [[-95,583,1,1],[-95,608,1,-1],[-66,583,-1,1],[-56,583,1,1]]){const yaw=Math.atan2(HOL_SQ.x-x,HOL_SQ.z-z);
      put('straw',x+sx*1.2,z+sz*0.4,yaw);put('pumpkins',x+sx*1.3,z+sz*1.6,yaw);put('cornshock',x,z,yaw);put('cornshock',x+sx*2.6,z+sz*0.3,yaw);
      if(x<-90&&sz>0)put('scarecrow',x+sx*0.2,z+sz*2.4,yaw)}}
  if(h==='july4'){
    for(const l of lamps)put('postflag',l.a.x+l.ux*0.11,l.a.z+l.uz*0.11,l.yaw,{hy:l.y+2.6});
    for(const [L,ds] of doors){const d=holFront(L,ds);
      if(L.area==='homes'){const s=d.hw+0.4;put('postflag',d.x+d.ox*0.12+d.ax*s,d.z+d.oz*0.12+d.az*s,d.f,{hy:d.y+1.95})}
      else put('flagfan',d.x+d.ox*0.14,d.z+d.oz*0.14,d.f,{hy:d.y+2.75})}
    // along the promenade's rail (square.js: the seawall's face at z SQ.wall, the rail's top 1.12 m over the promenade)
    if(typeof SQ!=='undefined'){const y=-3.54+1.12-0.6,z=SQ.wall+0.3;
      for(const [a,b] of [[SQ.px0+0.3,SQ.ax-3.5],[SQ.ax+3.5,-19.3]]){const n=Math.floor((b-a)/6.1);for(let k=0;k<n;k++)put('bunting',a+3.05+k*6.1+(b-a-n*6.1)/2,z,0,{hy:y})}}}
  return I}
// the key isleLay lays PROP_EXTRA again by: today's holiday and how many of the town's doors are in
function holKey(){const h=holNow();if(!h){HOL.items=[];HOL.now='';return ''}
  let n=0;if(typeof RM_DOORS!=='undefined')for(const d of RM_DOORS)if(d.ext)n++;
  const nl=typeof assets!=='undefined'?assets.length:0,key=h+':'+n+':'+nl;
  if(key!==HOL.key||h!==HOL.now){HOL.key=key;HOL.now=h;HOL.items=holLay(h)}
  return key}
