// Corley's Island: the lie of the land at Cedar Creek (cedar.js), shared by the game (terrain.js fhGround) and the quick
// start (retreat.js), so both walk the same ground. The pond, two level clearings and the brook share their heights with
// the water drawn on them; the trail is benched into the hillside and ends on a level lookout, set back from the
// switchback road's bank. Needs ss and baseHeight when called, nothing when loaded.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const CEDAR_LOOK={x:102.5,z:833,r:2.7};
const CEDAR_PATH=[[30,770],[46,775],[57,770],[74,777],[88,774],[100,781],[109,779],[116,783],[122,781],[128,782],[134,785],[135,790],[133,797],[138,804],[131,810],[119,813],[127,820],[121,824],[112,829.5],[107,829.5],[102.5,832]];
function cedarX(z){return 146+1.1*Math.sin((z-794)*0.44)}
function cedarLevel(z){return 2.55+(z-794)*0.12+1.45*ss(799,800,z)+Math.max(0,z-802)*0.17}
// kept clear of trees, undergrowth and deadwood; pad widens it (a shrub's or a crown's reach)
// (and the Victorian house's yard, terrain.js: every scatter of trees and brush already asks here)
function cedarClear(x,z,pad){const p=pad||0;if(typeof vicYard==='function'&&vicYard(x,z,p+.5))return true;return x>26-p&&x<160+p&&z>766-p&&z<840+p&&(
    cedarPathD(x,z)<2+p||Math.hypot(x-116,z-790)<6.5+p||Math.hypot(x-126,z-785)<5+p||
    Math.hypot((x-146)/(11+p),(z-790)/(8+p))<1||(z>794-p&&z<818+p&&Math.abs(x-cedarX(z))<3.5+p)||
    Math.hypot(x-CEDAR_LOOK.x,z-CEDAR_LOOK.z)<4+p||cedarView(x,z,p))}
// the views worth keeping: up to the porch from where you arrive, and from the lookout out over the
// valley and down to the cabin
function cedarView(x,z,p){const d=CEDAR_LOOK.z-z;return Math.abs(x-116)<3.2+p*0.5&&z>775&&z<790||d>0&&d<15&&Math.abs(x-CEDAR_LOOK.x)<2.5+d*0.42+p*0.5||d>0&&d<40&&Math.abs(x-CEDAR_LOOK.x-d*0.32)<3+p*0.5}
function cedarPathD(x,z){let m=1e9;for(let i=0;i<CEDAR_PATH.length-1;i++){const a=CEDAR_PATH[i],b=CEDAR_PATH[i+1],dx=b[0]-a[0],dz=b[1]-a[1];
    let t=((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz);t=t<0?0:t>1?1:t;m=Math.min(m,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t))}return m}
// the trail's bench: its line every half metre from the camp up, each with the hill's height there smoothed along the
// way, in 4 m buckets; worked out once, the first time the ground is asked for
const CEDAR_TR={at:null,busy:false,look:0};
function cedarBench(){const T=CEDAR_TR;T.busy=true;const P=[];
  for(let i=7;i<CEDAR_PATH.length-1;i++){const [a,b]=CEDAR_PATH[i],[c,d]=CEDAR_PATH[i+1],n=Math.ceil(Math.hypot(c-a,d-b)*2);for(let k=0;k<n;k++)P.push([a+(c-a)*k/n,b+(d-b)*k/n])}
  P.push(CEDAR_PATH[CEDAR_PATH.length-1]);let h=P.map(([x,z])=>baseHeight(x,z));T.look=h[h.length-1]=baseHeight(CEDAR_LOOK.x,CEDAR_LOOK.z);
  for(let it=0;it<14;it++){const g=h.slice();for(let i=1;i<h.length-1;i++)g[i]=(h[i-1]+2*h[i]+h[i+1])/4;h=g}
  const at=new Map();P.forEach(([x,z],i)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const k=(Math.floor(x/4)+a)*1024+Math.floor(z/4)+b;if(!at.has(k))at.set(k,[]);at.get(k).push([x,z,h[i]])}});
  T.at=at;T.busy=false}
function cedarGround(x,z,y){
  if(z<780||z>840||x<94||x>162)return y;
  if(!CEDAR_TR.busy){if(!CEDAR_TR.at)cedarBench();
    // (the line's points close by, the nearest counting most: level across the tread, eased into the hill either side)
    const L=CEDAR_TR.at.get(Math.floor(x/4)*1024+Math.floor(z/4));
    if(L){let d=1e9,s=0,w=0;for(const p of L){const e=Math.hypot(x-p[0],z-p[1]);if(e<d)d=e;const q=1/(0.05+e*e*e*e);s+=p[2]*q;w+=q}
      const k=(1-ss(1,3,d))*ss(780,783,z);if(k>0)y+=(s/w-y)*k}
    const d=Math.hypot(x-CEDAR_LOOK.x,z-CEDAR_LOOK.z);if(d<7)y=CEDAR_TR.look+(y-CEDAR_TR.look)*ss(CEDAR_LOOK.r,7,d)}
  if(z>823||x<110)return y;
  const flat=(cx,cz,w,d,h)=>{const r=Math.max(Math.abs(x-cx)-w,Math.abs(z-cz)-d);if(r<2)y=h+(y-h)*ss(0,2,r)};
  flat(116,790,3.9,4.6,3);flat(126,785,3.4,2.9,2.35);
  flat(133.5,790,2,1.6,2.55);
  const r=Math.hypot((x-146)/9,(z-790)/6);
  if(r<1.55)y=1.77+0.93*ss(0.56,1.09,r)+(y-2.7)*ss(1.09,1.55,r);
  if(z>=794&&z<818){
    const u=Math.abs(x-cedarX(z)),k=ss(794,796,z)*(1-ss(815,818,z));
    if(u<3.4)y+=(cedarLevel(z)-0.26+0.65*ss(0.55,1.55,u)-y)*k*(1-ss(1.55,3.4,u));
  }
  return y;
}
