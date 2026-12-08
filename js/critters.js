// Corley's Island: small life by the season (idea 95), round the camera only. By the real day of the year (season.js)
// and the game's hour:
//   Fireflies: June to August, from dusk to near midnight, blinking low over the grass (never over water).
//   Moths: April to mid-October, after dark, circling the nearest lit lamps (props.js propHalos: the lamps' heads).
//   Dragonflies: June to mid-September, on dry days from mid-morning to late afternoon, darting and hovering along the
//     shore just over the water.
//   Fish rising: April to October at dawn and dusk, rings spreading on the lake near you.
// Two Points draws (glows added to the picture, dark specks over it) and one instanced draw of rings on the water,
// each hidden when it has nothing to show; half as many on Low. Nothing of it is saved.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const CRIT_N=160,crit={t:0,want:{ff:0,moth:0,drag:0,fish:0},lamps:[],lampT:0,
  ff:[],moth:[],drag:[],rings:[],v:new THREE.Vector3()};
const critSS=(x,a,b)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const critBand=(d,a,b,e)=>critSS(d,a-e,a+e)*(1-critSS(d,b-e,b+e));
function critPts(add,tex){const g=new THREE.BufferGeometry(),P=new Float32Array(CRIT_N*3),S=new Float32Array(CRIT_N),C=new Float32Array(CRIT_N*3);
  g.setAttribute('position',new THREE.BufferAttribute(P,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('aS',new THREE.BufferAttribute(S,1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aC',new THREE.BufferAttribute(C,3).setUsage(THREE.DynamicDrawUsage));
  const m=new THREE.ShaderMaterial({uniforms:{map:{value:tex},uH:{value:500}},transparent:true,depthWrite:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending,
    vertexShader:`attribute float aS;attribute vec3 aC;uniform float uH;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vC=aC;
      gl_PointSize=aS>0.0?max(1.5,aS*uH/max(0.2,-mv.z)):0.0;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:add?`uniform sampler2D map;varying vec3 vC;void main(){gl_FragColor=vec4(vC*texture2D(map,gl_PointCoord).a,1.0);}`
      :`uniform sampler2D map;varying vec3 vC;void main(){float a=texture2D(map,gl_PointCoord).a;if(a<0.05)discard;gl_FragColor=vec4(vC,min(1.0,a*1.6));}`});
  const o=new THREE.Points(g,m);o.frustumCulled=false;o.visible=false;o.renderOrder=4;scene.add(o);return {o,P,S,C,g,m}}
const critGlow=critPts(true,dnHaloTex),critDark=critPts(false,typeof smkTex!=='undefined'?smkTex:dnHaloTex);
// the rings where fish rise: flat on the water, added faintly, fading as they spread
const critRingIM=(()=>{const g=new THREE.RingGeometry(0.9,1.0,28,1);g.rotateX(-Math.PI/2);
  const im=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),12);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);im.setColorAt(0,new THREE.Color());im.frustumCulled=false;im.visible=false;im.count=0;scene.add(im);return im})();
const critO=new THREE.Object3D(),critCol=new THREE.Color();
// how many of each there should be now
function critWant(){const d=typeof seasonDay==='function'?seasonDay():180,h=typeof townHour==='function'?townHour():12,
    dark=typeof DAY==='object'?1-critSS(DAY.lum,0.08,0.3):0,wet=typeof weather==='object'?weather.r||0:0,dry=1-critSS(wet,0.05,0.3),
    cold=typeof smo==='object'?critSS(smo.T,50,40):0,k=(gfxKey==='low'?0.5:1)*(TU.critters??1);
  const W=crit.want;
  W.ff=Math.round(60*k*critBand(d,158,232,10)*dark*(h>18||h<0.5?1:0)*(1-critSS(h,22.5,23.9))*dry*(1-cold));
  W.moth=Math.round(30*k*critBand(d,100,288,12)*dark*dry*(1-cold));
  W.drag=Math.round(10*k*critBand(d,160,255,12)*critSS(h,9.5,11)*(1-critSS(h,17,18.5))*dry*(1-cold));
  W.fish=Math.round(10*k*critBand(d,95,300,15)*(critBand(h,5.5,8,0.6)+critBand(h,18.5,21,0.6))*(1-cold))}
const critWater=(x,z)=>hAt(x,z)<WATER-0.4,critShore=(x,z)=>{const y=hAt(x,z);return y<WATER-0.2&&y>WATER-2.5};
function critSpot(test,r0,r1){const c=camera.position;for(let i=0;i<12;i++){const a=Math.random()*6.283,r=r0+Math.random()*(r1-r0),x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;if(test(x,z))return [x,z]}return null}
// every frame (main.js)
function critTick(dt){if(typeof bench==='object'&&bench.on)return;crit.t+=dt;
  if((crit.lampT-=dt)<=0){crit.lampT=1.5;critWant();
    // the nearest lit lamps' heads for the moths
    crit.lamps.length=0;const a=typeof propHalos!=='undefined'&&propHalos.visible&&propHalos.geometry.attributes.position;
    if(a&&crit.want.moth){const c=camera.position,L=[];for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),d=(x-c.x)**2+(z-c.z)**2;if(d<1600&&y-hAt(x,z)>1.5)L.push([d,x,y,z])}
      L.sort((p,q)=>p[0]-q[0]);for(const l of L.slice(0,6))crit.lamps.push(l.slice(1))}}
  const W=crit.want,c=camera.position;
  // fireflies: born and gone round you, drifting, a flash every few seconds
  while(crit.ff.length<W.ff){const s=critSpot((x,z)=>!critWater(x,z),3,26);if(!s)break;crit.ff.push({x:s[0],z:s[1],h:0.4+Math.random()*1.8,vx:0,vz:0,ph:Math.random()*5,per:2.5+Math.random()*3})}
  if(crit.ff.length>W.ff)crit.ff.length=W.ff;
  for(let i=crit.ff.length-1;i>=0;i--){const f=crit.ff[i];if((f.x-c.x)**2+(f.z-c.z)**2>900){crit.ff.splice(i,1);continue}
    f.vx+=(Math.random()-0.5)*dt*1.2;f.vz+=(Math.random()-0.5)*dt*1.2;f.vx*=0.98;f.vz*=0.98;f.x+=f.vx*dt;f.z+=f.vz*dt;f.ph+=dt}
  // moths round the lamps
  const nm=crit.lamps.length?W.moth:0;while(crit.moth.length<nm){crit.moth.push({l:crit.moth.length%crit.lamps.length,a:Math.random()*6.28,r:0.25+Math.random()*0.5,w:(Math.random()<0.5?-1:1)*(3+Math.random()*4),y:(Math.random()-0.5)*0.6})}
  if(crit.moth.length>nm)crit.moth.length=nm;
  // dragonflies: dart, then hover, over the shallows
  while(crit.drag.length<W.drag){const s=critSpot(critShore,4,30);if(!s)break;crit.drag.push({x:s[0],z:s[1],tx:s[0],tz:s[1],h:0.4+Math.random()*0.8,wait:0})}
  if(crit.drag.length>W.drag)crit.drag.length=W.drag;
  for(let i=crit.drag.length-1;i>=0;i--){const g=crit.drag[i];if((g.x-c.x)**2+(g.z-c.z)**2>1600){crit.drag.splice(i,1);continue}
    if((g.wait-=dt)<=0){const a=Math.random()*6.28,r=1+Math.random()*5,x=g.x+Math.cos(a)*r,z=g.z+Math.sin(a)*r;if(critShore(x,z)){g.tx=x;g.tz=z}g.wait=0.6+Math.random()*2.2}
    const e=Math.min(1,dt*6);g.x+=(g.tx-g.x)*e;g.z+=(g.tz-g.z)*e}
  // fish: a ring now and then, spreading for 3 s
  if(W.fish&&Math.random()<dt*W.fish*0.12){const s=critSpot(critWater,6,45);if(s)crit.rings.push({x:s[0],z:s[1],t:0})}
  for(let i=crit.rings.length-1;i>=0;i--)if((crit.rings[i].t+=dt)>3)crit.rings.splice(i,1);
  // drawing
  const G=critGlow,D=critDark;let ng=0,nd=0;
  const glow=(x,y,z,s,r,gg,b)=>{if(ng>=CRIT_N)return;G.P[ng*3]=x;G.P[ng*3+1]=y;G.P[ng*3+2]=z;G.S[ng]=s;G.C[ng*3]=r;G.C[ng*3+1]=gg;G.C[ng*3+2]=b;ng++};
  const dark=(x,y,z,s,r,gg,b)=>{if(nd>=CRIT_N)return;D.P[nd*3]=x;D.P[nd*3+1]=y;D.P[nd*3+2]=z;D.S[nd]=s;D.C[nd*3]=r;D.C[nd*3+1]=gg;D.C[nd*3+2]=b;nd++};
  for(const f of crit.ff){const u=(f.ph%f.per)/f.per,k=u<0.12?Math.sin(u/0.12*Math.PI):0;if(k>0.02){const y=hAt(f.x,f.z)+f.h;glow(f.x,y,f.z,0.35*k+0.05,0.75*k,1.0*k,0.25*k)}}
  for(const m of crit.moth){const l=crit.lamps[m.l%crit.lamps.length];if(!l)break;m.a+=m.w*dt;const r=m.r*(1+0.3*Math.sin(crit.t*2.3+m.a));
    glow(l[0]+Math.cos(m.a)*r,l[1]+m.y+0.15*Math.sin(crit.t*5+m.a*2),l[2]+Math.sin(m.a)*r,0.06,0.55,0.5,0.42)}
  for(const g of crit.drag){const y=WATER+g.h+0.05*Math.sin(crit.t*9+g.x);dark(g.x,y,g.z,0.09,0.12,0.24,0.28);dark(g.x+0.04,y,g.z+0.03,0.05,0.2,0.4,0.45)}
  for(const [O,n] of [[G,ng],[D,nd]]){O.o.visible=n>0;if(!n)continue;O.g.setDrawRange(0,n);for(const k of ['position','aS','aC'])O.g.attributes[k].needsUpdate=true;
    O.m.uniforms.uH.value=renderer.domElement.height*0.5*camera.projectionMatrix.elements[5]}
  const R=critRingIM;let nr=0;for(const r of crit.rings){if(nr>=12)break;const s=0.15+r.t*0.55;critO.position.set(r.x,(typeof lakeY==='function'?lakeY(r.x,r.z):WATER)+0.04,r.z);critO.scale.set(s,1,s);critO.updateMatrix();
    R.setMatrixAt(nr,critO.matrix);const k=0.35*(1-r.t/3)*(typeof DAY==='object'?0.3+0.7*DAY.lum:1);R.setColorAt(nr,critCol.setRGB(k,k,k));nr++}
  R.count=nr;R.visible=nr>0;if(nr){R.instanceMatrix.needsUpdate=true;R.instanceColor.needsUpdate=true}}
