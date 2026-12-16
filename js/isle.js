// Corley's Island: island time. The island keeps the real calendar (Central time, TU.isleReal): the day of the week and
// the season are today's, whatever the game's own clock says the hour is. town.js's townDow and townWeekend read it, so a
// real Friday or Saturday evening is when the band plays on the brewery roof and the bar fills (barlife.js, townBusy), and
// a real weekend morning sends fishing boats out of the marina from its fuel dock (lakeboats.js, run). Each day has its
// own weather, rolled from the date: storms come most in spring, least in winter (TU.isleStorm). On a stormy day, the
// first afternoon (game clock) while the weather is on Auto brings one hard storm; once it passes it leaves branches and
// roofing down along the roads of Corley's Island and the town (TU.isleDebris), each cleared for pay with Use
// (TU.islePay), kept until cleared or three days old.
// Oasis Fuel: a gas station going up on the open lot at the west end of the beach road, one stage for each day you
// come back to the island (GS_STAGES: staked out, the tanks, the apron, the canopy, the pumps, the kiosk, the signs and
// lights and open, then a little more each day). Its pieces are Forge Studio's fuel stop models (props.js PROP_FF),
// laid through PROP_EXTRA so they are drawn, solid and lit like placed things without being the map's to save.
// The site board (Use by the lot) says how far it has got; once open, the kiosk sells a coffee.
// A note at the top of the screen says once a day what today brings (#isleNote). All of it saves in bhd_isle and syncs.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const ISLE={st:{v:1,days:0,last:-1,storm:-1,deb:[]},cal:null,calT:-1e9,dirty:false,saveT:0,noteT:0,noted:false,storm:false,t:0,useT:0,built:''};
try{const v=JSON.parse(localStorage.getItem('bhd_isle')||'null');if(v&&v.v===1)Object.assign(ISLE.st,v)}catch(e){}
function isleSave(){if(!ISLE.dirty||window.syncHold)return;ISLE.dirty=false;try{localStorage.setItem('bhd_isle',JSON.stringify(ISLE.st))}catch(e){}}
// a number 0..1 that only depends on the day and what it is for
const isleR=(n,k)=>{const x=Math.sin(n*12.9898+k*78.233)*43758.5453;return x-Math.floor(x)};

// ---------- the real calendar, in Central time ----------
const ISLE_DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],ISLE_DAY=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const ISLE_MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const ISLE_SEASON=['winter','winter','spring','spring','spring','summer','summer','summer','fall','fall','fall','winter'];
let isleF=null;try{isleF=new Intl.DateTimeFormat('en-US',{timeZone:DN_TZ,year:'numeric',month:'numeric',day:'numeric',weekday:'short'})}catch(e){}
// {y, m (1-12), d, dow (0 Sunday), no (days since 1970), season}; worked out again at most every half minute
function isleCal(){const t=Date.now();if(ISLE.cal&&t-ISLE.calT<30000)return ISLE.cal;ISLE.calT=t;let y,m,d,dow;
  if(isleF){const P={};for(const p of isleF.formatToParts(t))P[p.type]=p.value;y=+P.year;m=+P.month;d=+P.day;dow=ISLE_DOW.indexOf(P.weekday)}
  else{const D=new Date(t);y=D.getFullYear();m=D.getMonth()+1;d=D.getDate();dow=D.getDay()}
  return ISLE.cal={y,m,d,dow,no:Math.round(Date.UTC(y,m-1,d)/86400000),season:ISLE_SEASON[m-1]}}
const isleOn=()=>(TU.isleReal??1)>0.5;
function isleDow(){return isleCal().dow}
// today's storm: rolled from the date, likelier in spring and summer
const ISLE_STORMS={spring:0.33,summer:0.26,fall:0.17,winter:0.12};
function isleStormy(){const c=isleCal();return isleR(c.no,1)<ISLE_STORMS[c.season]*(TU.isleStorm??1)}
// the fishing run: weekend mornings (and early on a spring or summer weekday, one boat), not in a hard shower
function isleRun(b){if(!isleOn()||(typeof lkSheet==='object'&&lkSheet.s>0.5))return false;const h=townHour(),c=isleCal(),we=c.dow===0||c.dow===6,n=Math.round(TU.isleFish??2);
  if(b.run>n||weather.r>0.5)return false;
  return we?h>=5&&h<11:b.run===1&&(c.season==='spring'||c.season==='summer')&&h>=5&&h<8}

// ---------- Oasis Fuel ----------
// the lot: its middle, the front (+z) toward the beach road at z 576
const GS_X=-192,GS_Z=567.7;
// [kind, x, z (from the lot's middle), turn, first stage, last stage (none: stays), size]
const GS_FENCE=[];{for(const u of [-14.1,-10.3,-6.4,6.4,10.3,14.1])GS_FENCE.push(['tempfence',u,6.0,0,0,5]);
  for(const s of [-1,1])for(const v of [-4.2,-0.3,3.6])GS_FENCE.push(['tempfence',s*16.2,v,Math.PI/2,0,5]);
  for(const u of [-14.1,-10.3,-6.4,-2.5,1.4,5.3,9.2,13.1])GS_FENCE.push(['tempfence',u,-6.2,0,0,5])}
const GS_ITEMS=[...GS_FENCE,
  ['workzone',-17.8,5.6,0,0,5],['sign',3.6,5.2,0,0,5],['cone',-2.4,6.0,0,0,5],['cone',2.4,6.0,0,0,1],['jobbox',-12,-4.4,0,0,5],['potty',13.4,-4.6,0,0,5],
  ['ustank',-10.6,-1.8,0,1,2],['palletcement',10.8,-3.6,0.2,1,2],['palletcement',12.3,-3.5,-0.1,1,2],['rebar',9.4,-1,0,1,2],['barrow',5.5,3.2,0.6,1,5],
  ['fuelpad',0,0,0,2],
  ['fuelcanopy',0,0,0,3],['scaffold',8.2,-4.4,0,3,3],
  ['gaspump',-4.4,0,0,4],['gaspump',0,0,0,4],['gaspump',4.4,0,0,4],['pumpbin',-3.3,0.05,0,4],['pumpbin',1.1,0.05,0,4],['pumpbin',5.5,0.05,0,4],
  ['kiosk',-13.4,-2.4,0,5],['sodamachine',-11.1,-1.3,0,5],['propanecage',-13.4,-5.3,0,5],['airmachine',11.6,2.6,-Math.PI/2,5],
  ['polesign',13,5.6,0,6],['pricesign',-11.2,5.4,0,6],['lotlight',-10,-6.6,0,6],['lotlight',10,-6.6,0,6],
  ['bench',-13.6,0.9,0,7],['planter',-16.1,0.9,0,7],['trashcan',-10.9,0.9,0,7],
  ['picnic',-19.6,-2.4,Math.PI/2,8],['bikerack',-18.4,3.6,0,8],
  ['flowers',-17.8,-5.6,0,9],['newsbox',-9.7,3.4,0,9],['planter',16.4,1.5,Math.PI/2,9],
  ['stringlts',-19.6,-2.4,Math.PI/2,10]];
// what each stage was (and so what the next one will be), in the site board's words
const GS_STAGES=['the lot is staked out and fenced off','the tank pit is dug and the fuel tanks are here','the concrete apron is poured',
  'the canopy is up over the pump islands','the three pumps are in','the pay kiosk, the soda machine and the propane cage are in',
  'the signs are up and the lights are on: Oasis Fuel is open','benches and planters out front of the kiosk','a picnic table and a bike rack',
  'flowers and the newspaper box','string lights over the picnic table'];
const gsStage=()=>Math.min(GS_STAGES.length-1,Math.max(0,ISLE.st.days-1)),gsOpen=()=>gsStage()>=6;

// ---------- the storm's leavings ----------
// a spot along a road on dry land, off the road and clear of anything solid
// (Corley's Island, the Family Island and the town: not the woods' trails or the hills)
const isleNear=p=>Math.abs(p[0])<250&&(p[1]>-30&&p[1]<330||p[1]>480&&p[1]<785);
function isleSpot(i){const S=[];let L=0;
  for(const r of ROADS.concat(ISLAND_ROADS))if(r.pts.length>1&&r.pts.every(p=>p.length<3&&isleNear(p)))for(let j=0;j<r.pts.length-1;j++){const a=r.pts[j],b=r.pts[j+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>1){S.push([a,b,r.w,L]);L+=l}}
  if(!S.length)return null;
  // a point picked along all of them by length, so a long road gets its share
  for(let k=0;k<30;k++){const q=isleR(i,k*3+11)*L;let m=S.length-1;while(m>0&&S[m][3]>q)m--;const [a,b,w,l0]=S[m],r={w};
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),t=Math.min(1,(q-l0)/l);const sd=isleR(i,k+40)<0.5?-1:1,off=r.w/2+2.5+isleR(i,k+41)*3;
    const x=a[0]+dx*t-dz/l*off*sd,z=a[1]+dz*t+dx/l*off*sd;if(baseHeight(x,z)<WATER+0.4)continue;
    roadAt(x,z);if(RD_o<1)continue;
    if(SOLIDS.some(s=>Math.abs(x-s.x)<s.hx+1.5&&Math.abs(z-s.z)<s.hz+1.5))continue;
    if(Math.abs(x-GS_X)<20&&Math.abs(z-GS_Z)<9)continue;
    return [x,z]}
  return null}
function isleLitter(){const c=isleCal(),n=Math.round(TU.isleDebris??10),D=[];
  for(let i=0;D.length<n&&i<n*3;i++){const p=isleSpot(c.no*97+i);if(!p)continue;D.push([isleR(c.no,i+70)<0.72?'limb':'debris',+p[0].toFixed(2),+p[1].toFixed(2),+(isleR(c.no,i+90)*6.28).toFixed(2),+(0.85+isleR(c.no,i+110)*0.4).toFixed(2),c.no])}
  ISLE.st.deb=D;ISLE.dirty=true;return D.length}

// ---------- laying it out ----------
function isleLay(){const s=gsStage(),hk=typeof holKey==='function'?holKey():'',key=s+':'+ISLE.st.deb.length+':'+hk+':'+(typeof sfKey==='function'?sfKey():'');if(key===ISLE.built)return;ISLE.built=key;PROP_EXTRA.length=0;
  for(const [t,u,v,yaw,a,b,sc] of GS_ITEMS)if(PROPS[t]&&s>=a&&(b==null||s<=b))PROP_EXTRA.push({t,x:GS_X+u,z:GS_Z+v,yaw:yaw||0,s:sc||1,c:0,gs:1});
  for(const [t,x,z,yaw,sc] of ISLE.st.deb)PROP_EXTRA.push({t,x,z,yaw,s:sc,c:0,deb:1});
  // the holiday's decorations (holiday.js)
  if(hk)for(const a of HOL.items)PROP_EXTRA.push(a);
  // what the shops set out on the sidewalk (shopfront.js)
  if(typeof sfSpill==='function')for(const a of sfSpill())PROP_EXTRA.push(a);
  propsBuild()}

// ---------- each day ----------
function isleDay(){const c=isleCal();if(ISLE.st.last===c.no)return;
  ISLE.st.last=c.no;ISLE.st.days=Math.min(999,(ISLE.st.days|0)+1);
  // debris three days old has been seen to by someone else
  ISLE.st.deb=ISLE.st.deb.filter(d=>c.no-(d[5]|0)<3);ISLE.dirty=true;ISLE.noted=false}
isleDay();

// what today brings, for the note
function isleToday(){const c=isleCal(),L=[];
  if(isleOn()){if(c.dow===6||c.dow===5&&Math.round(TU.barBand??2)>=2)L.push(say('isleBand'));else if(c.dow===5)L.push(say('isleBusy'));
    if((c.dow===0||c.dow===6)&&Math.round(TU.isleFish??2)>0)L.push(say('isleFishing'))}
  if(isleStormy()&&weather.mode==='auto'&&ISLE.st.storm!==c.no)L.push(say('isleStormy'));
  if(!L.length)L.push(say('isleCalm'));
  const s=gsStage();L.push(s>=GS_STAGES.length-1?say('isleGasDone'):say('isleGas',{n:ISLE.st.days,now:GS_STAGES[s]}));
  return {head:say('isleToday',{day:`${ISLE_DAY[c.dow]}, ${ISLE_MON[c.m-1]} ${c.d}`,season:c.season}),L}}
function isleNote(){const el=document.getElementById('isleNote');if(!el)return;const T=isleToday();
  el.innerHTML='';const h=document.createElement('b');h.textContent=T.head;el.appendChild(h);for(const t of T.L){const p=document.createElement('span');p.textContent=t;el.appendChild(p)}
  el.hidden=false;ISLE.noteT=14}
document.getElementById('isleNote')?.addEventListener('pointerdown',e=>{e.currentTarget.hidden=true;ISLE.noteT=0});

// ---------- Use ----------
// the nearest storm piece within reach, or the site board / kiosk: {lbl, run}
function isleUse(){if(mode!=='walk'||wk.inside)return null;const x=wk.x,z=wk.z,pay=TU.islePay??25;
  let best=-1,bd=2.6;ISLE.st.deb.forEach((d,i)=>{const r=Math.hypot(d[1]-x,d[2]-z);if(r<bd){bd=r;best=i}});
  if(best>=0){const d=ISLE.st.deb[best];return {lbl:say('isleUseClear',{what:d[0]==='limb'?'branch':'debris',pay:usd(pay)}),run:()=>isleClear(best)}}
  if(Math.abs(x-GS_X)>22||Math.abs(z-GS_Z)>10)return null;
  if(gsOpen()&&Math.hypot(x-(GS_X-13.4),z-(GS_Z-0.4))<2.6)return {lbl:say('isleUseCoffee',{pay:usd(2.5)}),run:isleCoffee};
  if(Math.hypot(x-(GS_X+3.6),z-(GS_Z+5.2))<3||Math.hypot(x-(GS_X-11.2),z-(GS_Z+5.4))<3)return {lbl:say('isleUseBoard'),run:isleBoard};
  return null}
function isleClear(i){const d=ISLE.st.deb[i];if(!d)return;ISLE.st.deb.splice(i,1);ISLE.dirty=true;const pay=TU.islePay??25;payAdd(pay);
  toast(ISLE.st.deb.length?say('isleClear',{pay:usd(pay),n:ISLE.st.deb.length}):say('isleClearAll',{pay:usd(pay)}),'good',3200);isleLay()}
function isleBoard(){const s=gsStage();toast(say('isleGas',{n:ISLE.st.days,now:GS_STAGES[s]})+(s<GS_STAGES.length-1?' '+say('isleGasNext',{next:GS_STAGES[s+1]}):''),'good',6500)}
function isleCoffee(){if(!townPay(2.5,'coffee'))return;town.pep=Math.max(town.pep,TU.pepTime||180);toast(say('isleCoffee',{pay:usd(2.5)}),'good',3200)}

// ---------- every frame (main.js) ----------
function isleTick(dt){if(!ISLE.built)isleLay();
  // ISLE.t: seconds of play since the loading cover lifted and the start card went
  // (wall-clock seconds: the frame's dt is capped, so a slow frame would stretch them)
  const now=performance.now(),rd=ISLE.now?Math.min(2,(now-ISLE.now)/1000):0;ISLE.now=now;
  if((typeof LOADP!=='object'||LOADP.done)&&(typeof help!=='object'||help.hidden))ISLE.t+=rd;
  // a new day while playing: the next stage, the note again
  if((ISLE.saveT-=dt)<=0){ISLE.saveT=5;isleDay();isleLay();isleSave()}
  if(!ISLE.noted&&ISLE.t>6&&!bench.on&&!edOn){ISLE.noted=true;isleNote()}
  if(ISLE.noteT>0&&(ISLE.noteT-=rd)<=0){const el=document.getElementById('isleNote');if(el)el.hidden=true}
  // today's storm: the first afternoon of a stormy day, on Auto weather
  if(bench.on||edOn)return;const c=isleCal(),h=townHour();
  if(!ISLE.storm&&weather.mode==='auto'&&ISLE.st.storm!==c.no&&isleStormy()&&h>=13&&h<18&&ISLE.t>40){
    ISLE.storm=true;ISLE.st.storm=c.no;ISLE.dirty=true;weather.want=1;weather.next=Math.max(160,(TU.rainLen??75)*2.6);toast(say('isleStormIn'),'bad',4200)}
  if(ISLE.storm){if(weather.mode!=='auto'){ISLE.storm=false;return}
    if(weather.want>0&&weather.r>0.5)ISLE.stormHit=true;
    if(ISLE.stormHit&&weather.want===0&&weather.r<0.05){ISLE.storm=false;ISLE.stormHit=false;const n=isleLitter();isleLay();
      if(n)toast(say('isleStormOut',{n,pay:usd(TU.islePay??25)}),'bad',7000)}}}
addEventListener('pagehide',()=>{ISLE.dirty=true;isleSave()});
