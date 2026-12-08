// Corley's Island: machines wash clean (realism item 49). Dirt builds up as you work (dirt.js grimeTick: the bucket's
// st.grime from digging, the tracks' st.mud from ruts, the truck tyres' tr.mud from mud); here it comes off again:
// slowly in rain (heavier rain, faster), quickly once the machine stands in the lake, and with the hose when you stand
// beside a dirty machine on foot and press Use (WORDS washUse). Rates are TUNE washRain and washHose.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const WASH={k:null,t:0,acc:0};
const WASH_SPOT={ex:()=>[st,['grime','mud']],truck:()=>[tr,['mud']]};
function washDirt(k){const [o,f]=WASH_SPOT[k]();return Math.max(...f.map(n=>o[n]||0))}
function washBy(k,f){const [o,ks]=WASH_SPOT[k]();for(const n of ks)if(o[n])o[n]=o[n]*f<0.003?0:o[n]*f}
// how deep the lake is round a machine (0 out of it)
function washDeep(o){if(typeof lakeY!=='function'||typeof WATER==='undefined')return 0;return Math.max(0,lakeY(o.x,o.z)-hAt(o.x,o.z))}
// Use: on foot within a few steps of a dirty machine (closer than 1.3 m is Get in)
function washUse(){if(mode!=='walk'||wk.inside||WASH.k)return null;let best=null,bd=4.5;
  for(const k in WASH_SPOT){const R=WK_RIDES[k];if(!R||washDirt(k)<0.12)continue;const d=Math.hypot(wk.x-R.o.x,wk.z-R.o.z)-R.r;if(d<bd){bd=d;best=k}}
  return best?{lbl:say('washUse',{what:WK_RIDES[best].n}),run:()=>washStart(best)}:null}
function washStart(k){WASH.k=k;WASH.t=TU.washHose??6;WASH.acc=0}
function washTick(dt){if(typeof st==='undefined'||typeof tr==='undefined')return;
  // rain: an hour of heavy rain takes off about nine tenths
  const r=typeof weather==='object'?weather.r||0:0,rain=r>0.1?(TU.washRain??1)*r*0.0007:0;
  for(const k in WASH_SPOT){const o=WASH_SPOT[k]()[0],deep=washDeep(o),lake=deep>0.25?0.35*Math.min(1,deep/0.8):0;
    if(rain+lake>0)washBy(k,Math.exp(-dt*(rain+lake)))}
  if(!WASH.k)return;
  const k=WASH.k,R=WK_RIDES[k],o=R.o;
  // walked off, climbed in or done: stop
  if(mode!=='walk'||wk.inside||Math.hypot(wk.x-o.x,wk.z-o.z)-R.r>5.5||(WASH.t-=dt)<=0){
    if(WASH.t<=0)toast(say('washDone',{what:R.n}),'good',2600);WASH.k=null;return}
  washBy(k,Math.exp(-dt*0.55));
  // the hose's spray: drops from his hands toward the machine, falling off it
  if(typeof spDrop==='function'){WASH.acc+=dt*160;const dx=o.x-wk.x,dz=o.z-wk.z,d=Math.hypot(dx,dz)||1,y=hAt(wk.x,wk.z)+1.1;
    while(WASH.acc>=1){WASH.acc--;const s=2.2+Math.random()*2.5,sp=(Math.random()-0.5)*0.5;
      spDrop(wk.x+dx/d*0.4,y,wk.z+dz/d*0.4,dx/d*s+dz/d*sp*s,1.2+Math.random()*1.6,dz/d*s-dx/d*sp*s,0.035+Math.random()*0.04)}}}
