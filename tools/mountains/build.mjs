#!/usr/bin/env node
// Corley's Island: makes the mountains round the lake (js/mountains.js draws them): the worn-down land from erode.mjs,
// joined to the game's own ground (behind the town it rises out of terrain.js mainHeight; over each of the freight
// line's tunnels a spur comes down to the lake), packed as
//   models/mountains.bin: the heights on a ring grid (NA round by NR+1 out, R0 to R1, each 1/64 m over the lake + 16, two bytes),
//     then every other point's open sky and how high the ridges stand to the east, south and west (a byte each)
//   textures/mountain_n.jpg: the relief finer than that grid (4096 round by 512 out: 5 ft a point), a normal map
//   textures/mountain_m.jpg: red how steep, green hollows (dark) and ribs (light), blue how much water runs through
// Then node tools/ktx.mjs textures/mountain_n.jpg textures/mountain_m.jpg, and python3 tools/swfiles.py.
//   NODE_PATH=$(npm root -g) node tools/mountains/build.mjs     (about a minute and a half)
import fs from 'fs';import os from 'os';import path from 'path';import {execFileSync} from 'child_process';import {createRequire} from 'module';
import {erode,HALF,fbm} from './erode.mjs';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'../..'),sharp=createRequire(path.join(os.homedir(),'.cache/island-ktx/x.js'))('sharp');
const NA=1280,NR=120,R0=790,R1=1500,TW=4096,TH=512,ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// the game's ground on the ring grid, every other point round (it is smooth), over the lake
const dump=process.env.MTN_GROUND&&fs.existsSync(process.env.MTN_GROUND)?fs.readFileSync(process.env.MTN_GROUND,'utf8'):
  execFileSync('node',[path.join(root,'tools/play.js'),'--boot','4000','--eval',`const o=[];for(let ai=0;ai<${NA/2};ai++)for(let ri=0;ri<=${NR};ri++){const a=ai/${NA/2}*Math.PI*2,r=${R0}+${R1-R0}*ri/${NR};o.push(+(mainHeight(Math.cos(a)*r,Math.sin(a)*r)-WATER).toFixed(2),0)}return JSON.stringify({o,p:[trn.pw,trn.pe].map(i=>[trn.X[i],trn.Z[i]])})`],{maxBuffer:1e9}).toString();
if(process.env.MTN_GROUND)fs.writeFileSync(process.env.MTN_GROUND,dump);
const G=JSON.parse(JSON.parse(dump).results[0]);
const T=Date.now(),{H,N,dx,A}=erode({log:s=>console.log(s,((Date.now()-T)/1000).toFixed(0)+' s')});
const bil=(F,x,z)=>{const u=Math.max(0,Math.min(N-1.001,(x+HALF)/dx-0.5)),v=Math.max(0,Math.min(N-1.001,(z+HALF)/dx-0.5)),i=u|0,j=v|0,f=u-i,g=v-j,q=j*N+i;return (F[q]*(1-f)+F[q+1]*f)*(1-g)+(F[q+N]*(1-f)+F[q+N+1]*f)*g};
// behind the town the mountains are half as high again as the hill they stand on, not towering over it
const south=a=>1-0.42*(1-ss(0.75,1.25,Math.abs(Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2)))));
const town0=a=>790+210*(1-ss(0.3,0.6,Math.abs(Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2)))));
const B=new Float32Array(NA*(NR+1)),Y=new Float32Array(NA*(NR+1));
// the tunnels' mouths and the way the line goes on in (js/train.js: the arc at 800 m, its ends curving out by 90)
const RD=Math.PI/180,trk=a=>{const e=Math.min(a-188*RD,344*RD-a);const r=800+90*(1-ss(0,10*RD,e));return [Math.cos(a)*r,Math.sin(a)*r]};
const PT=G.p.map(([x,z],i)=>{let a=Math.atan2(z,x);if(a<0)a+=Math.PI*2;const q=trk(a+(i?2:-2)*RD),l=Math.hypot(q[0]-x,q[1]-z);return {x,z,tx:(q[0]-x)/l,tz:(q[1]-z)/l}});
const gr=(k,ai,ri)=>{const i=ai>>1,j=ai&1?(i+1)%(NA/2):i;return (G.o[(i*(NR+1)+ri)*2+k]+G.o[(j*(NR+1)+ri)*2+k])/2};
for(let ai=0;ai<NA;ai++)for(let ri=0;ri<=NR;ri++){const a=ai/NA*Math.PI*2,r=R0+(R1-R0)*ri/NR,x=Math.cos(a)*r,z=Math.sin(a)*r,q=ai*(NR+1)+ri;
  const b=bil(H,x,z)*south(a);B[q]=b;let y=b-6*Math.exp(-b/3);
  const L=Math.sin(a)>0.25?gr(0,ai,ri):-11,w=ss(-3,1.5,L);if(w>0){const t=ss(town0(a)+4,town0(a)+70,r);y=y*(1-w)+w*(L-12+32*t+b*t)}
  for(const p of PT){const s=(x-p.x)*p.tx+(z-p.z)*p.tz,u=(z-p.z)*p.tx-(x-p.x)*p.tz,au=Math.abs(u);if(s<-90||s>170||au>130)continue;
    // the way in is cut down under the track, then a spur of the mountain comes down over the mouth
    if(s<1)y+=(Math.min(y,-3)-y)*(1-ss(13,34,au))*ss(-90,-45,s);
    const nb=fbm(x/34+3,z/34,91,4),h=(21+16*ss(10,90,s)+15*nb)*ss(0,19,s+3*nb)*(1-ss(12,92,au+26*nb))*(1-ss(110,170,s))-3;y=Math.max(y,h)+2.5*Math.exp(-Math.abs(y-h)/5)*(h>2?1:0)}
  Y[q]=y}
const yAt=(x,z)=>{const r=Math.hypot(x,z),v=(r-R0)/(R1-R0)*NR;if(v<0||v>=NR)return v<0?0:0;let u=Math.atan2(z,x)/(Math.PI*2)*NA;if(u<0)u+=NA;const i=(u|0)%NA,k=(i+1)%NA,j=v|0,f=u-(u|0),g=v-j;
  return (Y[i*(NR+1)+j]*(1-f)+Y[k*(NR+1)+j]*f)*(1-g)+(Y[i*(NR+1)+j+1]*(1-f)+Y[k*(NR+1)+j+1]*f)*g};
// open sky, and the ridges' height to the east, south and west (the sine of the angle up to them)
const HA=NA/2,HR=NR/2,S=new Uint8Array(HA*(HR+1)*4),hz=(x,y,z,t)=>{const c=Math.cos(t),s=Math.sin(t);let m=0;for(let d=9;d<620;d*=1.09){const e=(yAt(x+c*d,z+s*d)-y)/d;if(e>m)m=e}return m/Math.sqrt(1+m*m)};
for(let i=0;i<HA;i++)for(let j=0;j<=HR;j++){const a=i/HA*Math.PI*2,r=R0+(R1-R0)*j/HR,x=Math.cos(a)*r,z=Math.sin(a)*r,y=Y[i*2*(NR+1)+j*2]+1.5,q=(i*(HR+1)+j)*4;
  let o=0;for(let k=0;k<12;k++){const h=hz(x,y,z,k*Math.PI/6);o+=1-h}S[q]=Math.round(255*Math.min(1,o/12));
  for(let k=0;k<3;k++){const t=k*Math.PI/2;S[q+1+k]=Math.round(255*Math.max(hz(x,y,z,t-0.12),hz(x,y,z,t+0.12)))}}
const head=new Uint16Array([0x4d54,1,NA,NR,R0,R1,64,16]),hh=new Uint16Array(Y.length);for(let q=0;q<Y.length;q++)hh[q]=Math.max(0,Math.min(65535,Math.round((Y[q]+16)*64)));
fs.writeFileSync(path.join(root,'models/mountains.bin'),Buffer.concat([Buffer.from(head.buffer),Buffer.from(hh.buffer),Buffer.from(S.buffer)]));
// the finer relief: what the land has that the grid has not, as slopes round (u) and out (v)
const P=new Float32Array(TW*TH),C=new Float32Array(TW*TH),FL=new Float32Array(TW*TH);
for(let i=0;i<TW;i++){const a=(i+0.5)/TW*Math.PI*2,k=south(a),ca=Math.cos(a),sa=Math.sin(a),u=(i+0.5)/TW*NA,i0=u|0,f=u-i0,i1=(i0+1)%NA;for(let j=0;j<TH;j++){const v=(j+0.5)/TH,r=R0+(R1-R0)*v,x=ca*r,z=sa*r,vv=v*NR,j0=vv|0,g=vv-j0,q=j*TW+i;
  P[q]=bil(H,x,z)*k;C[q]=(B[i0*(NR+1)+j0]*(1-f)+B[i1*(NR+1)+j0]*f)*(1-g)+(B[i0*(NR+1)+j0+1]*(1-f)+B[i1*(NR+1)+j0+1]*f)*g;FL[q]=bil(A,x,z)}}
const nb=Buffer.alloc(TW*TH*3),mb=Buffer.alloc(TW*TH*3),dr=(R1-R0)/TH,W=i=>(i+TW)%TW;
const mean=(F,i,j,n)=>{let s=0,c=0;for(let b=-n;b<=n;b+=n/2)for(let a=-n;a<=n;a+=n/2){const jj=Math.max(0,Math.min(TH-1,j+b));s+=F[jj*TW+W(i+a)];c++}return s/c};
for(let j=0;j<TH;j++)for(let i=0;i<TW;i++){const r=R0+(R1-R0)*(j+0.5)/TH,du=2*Math.PI*r/TW,j0=Math.max(0,j-1),j1=Math.min(TH-1,j+1),q=j*TW+i,o=(( TH-1-j)*TW+i)*3;   // (v up: the inner edge at the picture's foot)
  const gu=(P[j*TW+W(i+1)]-P[j*TW+W(i-1)])/(2*du),gv=(P[j1*TW+i]-P[j0*TW+i])/((j1-j0)*dr),cu=(C[j*TW+W(i+1)]-C[j*TW+W(i-1)])/(2*du),cv=(C[j1*TW+i]-C[j0*TW+i])/((j1-j0)*dr);
  let nx=-(gu-cu),ny=-(gv-cv);const l=Math.hypot(nx,ny,1);nb[o]=Math.round(127.5+127.5*nx/l);nb[o+1]=Math.round(127.5+127.5*ny/l);nb[o+2]=Math.round(127.5+127.5/l);
  const st=1-1/Math.sqrt(1+gu*gu+gv*gv),cc=(P[q]-mean(P,i,j,8))/7+(P[q]-mean(P,i,j,2))/2.5;
  mb[o]=Math.round(255*Math.min(1,st*1.6));mb[o+1]=Math.round(255*Math.max(0,Math.min(1,0.5+cc*0.5)));mb[o+2]=Math.round(255*ss(5.5,11.5,Math.log(FL[q]+1)))}
await sharp(nb,{raw:{width:TW,height:TH,channels:3}}).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toFile(path.join(root,'textures/mountain_n.jpg'));
await sharp(mb,{raw:{width:TW,height:TH,channels:3}}).jpeg({quality:90,chromaSubsampling:'4:4:4'}).toFile(path.join(root,'textures/mountain_m.jpg'));
let mx=0;for(const y of Y)if(y>mx)mx=y;console.log(`highest ${mx.toFixed(0)} m (${Math.round(mx*3.28)} ft) over the lake; done in ${((Date.now()-T)/1000).toFixed(0)} s`);
