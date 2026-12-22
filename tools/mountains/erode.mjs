// Corley's Island: the mountains round the lake, as land that has been worn down (tools/mountains/build.mjs runs it and
// packs what comes out). A ring of country is pushed up slowly while rivers cut it: each step every spot drains to its
// lowest neighbour, and the more land drains through a spot the faster it is cut (the stream-power law, solved
// implicitly from the outlets up), slopes steeper than rock will stand at slide, and the grid is refined four times.
// What is left has what real ranges have and a noise never does: ridges that join into one crest, spurs coming down off
// them, valleys that branch upward and widen down to the water. Deterministic: the same numbers every time.
// The world's space: metres, x east, z south, the lake's middle at 0, heights over the lake.
export const HALF=1700,OUT=1640;   // the square worked on is 2 HALF across; past OUT is the outer lowland
const ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const hsh=(i,j,s)=>{let h=(Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(s,1274126177))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
export function noise(x,y,s){const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*f*(f*(f*6-15)+10),v=g*g*g*(g*(g*6-15)+10);
  return (hsh(i,j,s)*(1-u)+hsh(i+1,j,s)*u)*(1-v)+(hsh(i,j+1,s)*(1-u)+hsh(i+1,j+1,s)*u)*v}
export function fbm(x,y,s,o){let a=0.5,t=0,n=0;for(let k=0;k<o;k++){t+=a*noise(x,y,s+k*17);n+=a;x=x*2.03+3.1;y=y*2.03+1.7;a*=0.5}return t/n}
// where the shore is, r out at angle a: outside the freight line's causeway (800 m, its ends to 890), wandering a
// little, and behind the town back past the foothills (terrain.js mtnR0)
export function shoreR(a){const d=Math.abs(Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2)));
  return 842+170*(1-ss(0.35,0.75,d))+34*fbm(Math.cos(a)*5+9,Math.sin(a)*5+9,5,3)}
// how fast the land rises: low hills behind the shore, the high crest further back, in massifs with passes between
function uplift(x,z){const r0=Math.hypot(x,z),a=Math.atan2(z,x),r=r0+90*(fbm(x/330+7,z/330+3,11,3)-0.5)*2,s=shoreR(a);
  const m=fbm(x/420+20,z/420+31,23,2),mass=0.42+0.95*ss(0.28,0.72,m),south=1-ss(0.4,1.0,Math.abs(Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2))));
  return (0.30*ss(s,s+90,r)+mass*ss(s+110,1230,r)*(1-0.25*south))*(1-ss(1400,OUT,r))}
export function erode({log=()=>{}}={}){let N=256,H=null;const K=0.0075,DT=40,UP=0.27;
  const plan=[[256,220],[512,90],[1024,45],[2048,16]];
  for(const [n,its] of plan){const dx=2*HALF/n,P=new Float32Array(n*n);
    if(!H)for(let j=0;j<n;j++)for(let i=0;i<n;i++)P[j*n+i]=2+6*hsh(i,j,1);
    else for(let j=0;j<n;j++)for(let i=0;i<n;i++){// the coarser land, smoothly between its points, roughened at the new size
        const u=(i+0.5)/2-0.5,v=(j+0.5)/2-0.5,iu=Math.max(0,Math.min(N-2,Math.floor(u))),iv=Math.max(0,Math.min(N-2,Math.floor(v))),f=u-iu,g=v-iv,q=iv*N+iu;
        P[j*n+i]=(H[q]*(1-f)+H[q+1]*f)*(1-g)+(H[q+N]*(1-f)+H[q+N+1]*f)*g+dx*0.5*(hsh(i,j,n)-0.5)}
    H=P;N=n;fill(H,n);step(H,n,dx,its,K,DT,UP,log)}
  return finish(H,N,2*HALF/N,step.A,log)}
function step(H,n,dx,its,K,dt,up,log){const NN=n*n,U=new Float32Array(NN),base=new Uint8Array(NN),R=new Int32Array(NN),DL=new Float32Array(NN),A=new Float32Array(NN),cnt=new Int32Array(NN+1),don=new Int32Array(NN),st=new Int32Array(NN),kk=new Float32Array(NN),tj=new Float32Array(NN);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i+0.5)*dx-HALF,z=(j+0.5)*dx-HALF,r=Math.hypot(x,z),q=j*n+i;
    if(r<shoreR(Math.atan2(z,x))||r>OUT||i===0||j===0||i===n-1||j===n-1){base[q]=1;H[q]=0}else U[q]=up*uplift(x,z);
    kk[q]=K*(0.7+0.6*fbm(x/140,z/140,41,3));tj[q]=0.62+0.76*fbm(x/46,z/46,57,3)}   // harder and softer rock
  const D=[-1,1,-n,n,-n-1,-n+1,n-1,n+1],L=[dx,dx,dx,dx,dx*1.41421,dx*1.41421,dx*1.41421,dx*1.41421];
  for(let it=0;it<its;it++){
    for(let q=0;q<NN;q++){R[q]=q;if(base[q])continue;let b=0;const h=H[q];for(let k=0;k<8;k++){const s=(h-H[q+D[k]])/L[k];if(s>b){b=s;R[q]=q+D[k];DL[q]=L[k]}}}
    cnt.fill(0);for(let q=0;q<NN;q++)cnt[R[q]+1]++;for(let q=0;q<NN;q++)cnt[q+1]+=cnt[q];
    {const w=new Int32Array(NN);for(let q=0;q<NN;q++)don[cnt[R[q]]+w[R[q]]++]=q}
    let m=0;for(let q=0;q<NN;q++)if(R[q]===q){st[m]=q;let head=m++;while(head<m){const c=st[head++];for(let e=cnt[c];e<cnt[c+1];e++)if(don[e]!==c)st[m++]=don[e]}}
    A.fill(dx*dx);for(let k=NN-1;k>=0;k--){const q=st[k];if(R[q]!==q)A[R[q]]+=A[q]}
    for(let k=0;k<NN;k++){const q=st[k];if(base[q])continue;const h=H[q]+U[q]*dt;if(R[q]===q){H[q]=h;continue}
      const f=kk[q]*dt*Math.sqrt(Math.max(0,A[q]-260))/DL[q],hr=H[R[q]];let v=(h+f*hr)/(1+f);
      // no steeper than rock stands: about 45 degrees, steeper high up
      const T=(0.62+0.42*ss(40,150,v))*tj[q]*DL[q];if(v>hr+T)v=hr+T;H[q]=v}
    if(n<=512&&it%10===9)fill(H,n);
    // soil creep rounds the low ground, hardly touching the high rock
    if(it%2===0){const C=H.slice();for(let q=n+1;q<NN-n-1;q++)if(!base[q]){const c=0.10-0.075*ss(90,230,C[q]);H[q]=C[q]+c*(C[q-1]+C[q+1]+C[q-n]+C[q+n]-4*C[q])}}}
  step.A=A;let mx=0;for(const h of H)if(h>mx)mx=h;log(`${n}: ${its} steps, highest ${mx.toFixed(0)} m`)}
// hollows with no way out filled up to their rim (and a hair more, so they drain): Barnes' priority flood from the edges in
function fill(H,n){const NN=n*n,done=new Uint8Array(NN),hp=new Int32Array(NN+1),D=[-1,1,-n,n,-n-1,-n+1,n-1,n+1];let m=0;
  const up=q=>{let i=++m;while(i>1){const p=i>>1;if(H[hp[p]]<=H[q])break;hp[i]=hp[p];i=p}hp[i]=q},
    pop=()=>{const t=hp[1],q=hp[m--];let i=1;for(;;){let c=i*2;if(c>m)break;if(c<m&&H[hp[c+1]]<H[hp[c]])c++;if(H[hp[c]]>=H[q])break;hp[i]=hp[c];i=c}hp[i]=q;return t};
  const dx=2*HALF/n;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i+0.5)*dx-HALF,z=(j+0.5)*dx-HALF,r=Math.hypot(x,z),q=j*n+i;
    if(r<shoreR(Math.atan2(z,x))||r>OUT||!i||!j||i===n-1||j===n-1){H[q]=0;done[q]=1;if(r>700&&r<OUT+20)up(q)}}
  while(m){const q=pop();for(let k=0;k<8;k++){const w=q+D[k];if(w<0||w>=NN||done[w])continue;done[w]=1;if(H[w]<=H[q])H[w]=H[q]+0.002*dx;up(w)}}}
const blur=(H,n,r)=>{let S=H,T=new Float32Array(H.length);for(let pass=0;pass<2;pass++){const O=new Float32Array(H.length),w=1/(2*r+1);
    for(let j=0;j<n;j++){let s=0;for(let i=-r;i<=r;i++)s+=S[j*n+Math.min(n-1,Math.max(0,i))];for(let i=0;i<n;i++){T[j*n+i]=s*w;s+=S[j*n+Math.min(n-1,i+r+1)]-S[j*n+Math.max(0,i-r)]}}
    for(let i=0;i<n;i++){let s=0;for(let j=-r;j<=r;j++)s+=T[Math.min(n-1,Math.max(0,j))*n+i];for(let j=0;j<n;j++){O[j*n+i]=s*w;s+=T[Math.min(n-1,j+r+1)*n+i]-T[Math.max(0,j-r)*n+i]}}S=O}return S};
// the worn land made the size wanted: bent a little so no slope runs along the grid, stretched up, its low hills rounded
// under their soil, its high rock broken into ribs and ledges
export const STRETCH=1.6;
// which mountains stand highest: [angle out from the middle (degrees, 0 east, 90 south), r, how much higher, how wide]
const PEAKS=[[262,1255,0.62,120],[281,1290,0.34,95],[246,1270,0.3,90],[222,1265,0.55,125],[203,1240,0.25,90],[304,1260,0.5,120],[325,1245,0.3,95],[347,1260,0.55,125],[13,1250,0.3,100],[34,1240,0.42,110],[178,1262,0.42,115],[156,1240,0.36,105],[62,1260,0.2,100],[128,1250,0.25,110]];
function lift(x,z){let k=0.80+0.34*fbm(x/260+40,z/260+12,61,2);for(const [a,r,h,w] of PEAKS){const t=a*Math.PI/180,d=Math.hypot(x-Math.cos(t)*r,z-Math.sin(t)*r)/w;if(d<3)k+=h*Math.exp(-d*d*0.9)*(0.8+0.2*Math.max(0,1-d*2.5))}return k}
function finish(H,n,dx,A,log){const NN=n*n,B=blur(H,n,4),B1=blur(H,n,1),O=new Float32Array(NN),F=new Float32Array(NN);
  const at=(G,u,v)=>{const i=Math.max(0,Math.min(n-2,Math.floor(u))),j=Math.max(0,Math.min(n-2,Math.floor(v))),f=u-i,g=v-j,q=j*n+i;return (G[q]*(1-f)+G[q+1]*f)*(1-g)+(G[q+n]*(1-f)+G[q+n+1]*f)*g};
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i+0.5)*dx-HALF,z=(j+0.5)*dx-HALF,r=Math.hypot(x,z),q=j*n+i;if(r<780||r>OUT)continue;
    const u=i+(30*(fbm(x/85,z/85,71,2)-0.5)+9*(fbm(x/19,z/19,73,2)-0.5))/dx,v=j+(30*(fbm(x/85+9,z/85,79,2)-0.5)+9*(fbm(x/19+9,z/19,83,2)-0.5))/dx;
    const b=at(B,u,v),h=at(B1,u,v),hi=ss(35,110,b);let y=(b+(h-b)*(0.12+0.88*hi))*STRETCH;
    // ribs of harder rock and the ledges between, on what is steep and high
    const rk=ss(110,230,y);if(rk>0){const w=1-Math.abs(2*noise(x/34+y/60,z/34-y/70,91)-1),w2=1-Math.abs(2*noise(x/13,z/13+y/40,93)-1);y+=rk*(9*(w*w-0.33)+3.6*(w2*w2-0.33))}
    O[q]=Math.max(0,y*lift(x,z));F[q]=at(A,u,v)}
  let mx=0;for(const h of O)if(h>mx)mx=h;log('finished, highest '+mx.toFixed(0)+' m');return {H:O,N:n,dx,A:F}}
