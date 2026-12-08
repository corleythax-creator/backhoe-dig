// Corley's Island: the town's cars act the part (idea 99). The cars driving through town (townfolk.js tf.drive: the
// townsfolk's cars, the bus and the delivery van) show headlights from dusk to dawn and in rain, with a pool of
// light on the road ahead (that pool is pools.js's lndFrame); tail lights glow red behind them at night and brighten when they brake or stand at a stop;
// and on wet streets their tyres throw up spray (smoke.js's puffs, kind spray). No real lights: the halos are one
// Points draw and the pools one instanced draw (the number of real lights stays fixed, CLAUDE.md), both hidden by day.
// Wipers and drivers' habits are not modelled. Only how it looks: nothing is saved.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const CAR_LT_N=48,carLt={on:0,P:new Float32Array(CAR_LT_N*4*3),S:new Float32Array(CAR_LT_N*4),C:new Float32Array(CAR_LT_N*4*3),sprayT:0};
const carLtGeo=new THREE.BufferGeometry();
carLtGeo.setAttribute('position',new THREE.BufferAttribute(carLt.P,3).setUsage(THREE.DynamicDrawUsage));
carLtGeo.setAttribute('aS',new THREE.BufferAttribute(carLt.S,1).setUsage(THREE.DynamicDrawUsage));
carLtGeo.setAttribute('aC',new THREE.BufferAttribute(carLt.C,3).setUsage(THREE.DynamicDrawUsage));
const carLtMat=new THREE.ShaderMaterial({uniforms:{map:{value:dnHaloTex},uH:{value:500}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`attribute float aS;attribute vec3 aC;uniform float uH;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);float d=-mv.z;
    vC=aC*clamp(1.6-d/260.0,0.0,1.0);gl_PointSize=aS>0.0?aS*uH/max(0.3,d):0.0;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform sampler2D map;varying vec3 vC;void main(){gl_FragColor=vec4(vC*texture2D(map,gl_PointCoord).a,1.0);}`});
const carLtPts=new THREE.Points(carLtGeo,carLtMat);carLtPts.frustumCulled=false;carLtPts.visible=false;carLtPts.renderOrder=4;scene.add(carLtPts);
// every frame (main.js)
function carLightsTick(dt){if(typeof tf!=='object'||!tf.drive)return;
  const lum=typeof DAY==='object'?DAY.lum:1,r=typeof weather==='object'?weather.r||0:0,
    on=Math.max(1-ss(0.18,0.45,lum),ss(0.15,0.5,r)*0.8),night=1-ss(0.12,0.4,lum);
  carLt.on+=(on-carLt.on)*Math.min(1,dt*2);const k=carLt.on*(TU.carLights??1),cx=camera.position.x,cz=camera.position.z,wet=ss(0.05,0.4,r);
  let n=0;const P=carLt.P,S=carLt.S,C=carLt.C;
  const put=(x,y,z,s,cr,cg,cb)=>{if(n>=CAR_LT_N*4)return;P[n*3]=x;P[n*3+1]=y;P[n*3+2]=z;S[n]=s;C[n*3]=cr;C[n*3+1]=cg;C[n*3+2]=cb;n++};
  const spray=wet>0.05&&(carLt.sprayT-=dt)<=0;if(spray)carLt.sprayT=0.12;
  for(const c of tf.drive){const d2=(c.x-cx)**2+(c.z-cz)**2;if(d2>300*300||!c.g||!c.g.visible)continue;
    const h=c.yaw,fx=Math.sin(h),fz=Math.cos(h),lx=Math.cos(h),lz=-Math.sin(h),L=(c.len||4.4)/2,W=(c.wid||1.8)*0.36,y=c.g.position.y,v=c.v||0;
    // braking: slowing down, or standing (at a stop, waiting to turn)
    const pv=c.ltV??v;c.ltV=v;const dec=(pv-v)/Math.max(dt,1e-3);c.brk=Math.max((c.brk||0)-dt*2,dec>1.2||v<0.4?1:0);
    if(k>0.02){for(const s of [-1,1]){put(c.x+fx*(L-0.05)+lx*W*s,y+0.68,c.z+fz*(L-0.05)+lz*W*s,0.8*k,0.95*k,0.9*k,0.8*k);
        const b=0.35*night+0.6*c.brk*Math.max(night,0.35*k);put(c.x-fx*(L-0.05)+lx*W*s,y+0.82,c.z-fz*(L-0.05)+lz*W*s,0.55+0.25*c.brk,b,0.04*b,0.03*b)}
}
    // spray off the tyres on a wet street
    if(spray&&v>4&&d2<120*120&&typeof smkPuff==='function')for(const s of [-1,1]){const bx=c.x-fx*L*0.6+lx*W*1.15*s,bz=c.z-fz*L*0.6+lz*W*1.15*s;
      smkPuff('spray',bx,y+0.25,bz,-fx*v*0.25+lx*s*0.6,-fz*v*0.25+lz*s*0.6,wet*Math.min(1,v/12))}}
  carLtPts.visible=n>0;if(n){carLtGeo.setDrawRange(0,n);for(const a of ['position','aS','aC'])carLtGeo.attributes[a].needsUpdate=true;
    carLtMat.uniforms.uH.value=renderer.domElement.height*0.5*camera.projectionMatrix.elements[5]}
}
