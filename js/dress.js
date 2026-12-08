// Corley's Island: the townsfolk dress for the day (idea 91). In rain most people walking about put an umbrella up (a
// canopy and shaft over the shoulder, its colour their own), fewer go out at all in a downpour or on a bitter day
// (dressOut, read by townfolk.js's walker count). The models'
// clothes are Human Forge's and are not changed here: no coats are swapped on. One instanced draw, hidden when dry.
// Only how it looks: nothing is saved. Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const DRESS_N=64,dress={umb:0,t:0};
// one draw: the canopy (white, tinted by each person's colour) and the shaft (near black) in one geometry
const dressCanIM=(()=>{const c=new THREE.ConeGeometry(0.56,0.26,10,1,true);c.translate(0,-0.13,0);const t=new THREE.CylinderGeometry(0.011,0.011,0.95,5,1,true);t.translate(0,-0.47,0);
  const g=new THREE.BufferGeometry(),A=[c.toNonIndexed(),t.toNonIndexed()],P=[],N=[],C=[];
  A.forEach((q,i)=>{P.push(...q.attributes.position.array);N.push(...q.attributes.normal.array);for(let j=0;j<q.attributes.position.count;j++)C.push(...(i?[0.12,0.12,0.12]:[1,1,1]))});
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
  const im=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:0.45,side:THREE.DoubleSide}),DRESS_N);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);im.setColorAt(0,new THREE.Color());im.count=0;im.visible=false;im.frustumCulled=false;scene.add(im);return im})();
// umbrella colours: mostly black and navy, some red, green, tartan-ish brown, a few bright
const DRESS_COLS=[0x15161a,0x15161a,0x1a2238,0x1a2238,0x5c1418,0x1f3a2a,0x4a3a2a,0x2a5a8a,0xb8902a,0x6a2a5a].map(h=>new THREE.Color(h));
// how many of the walkers are out, 0..1: fewer in heavy rain and in bitter cold (townfolk.js tfTick)
function dressOut(){if((TU.dress??1)<=0)return 1;const r=typeof weather==='object'?weather.r||0:0,T=typeof smo==='object'&&isFinite(smo.T)?smo.T:50;
  return (1-0.55*ss(0.15,0.7,r))*(1-0.35*ss(28,12,T))}
const dressO=new THREE.Object3D(),dressQ=new THREE.Quaternion(),dressE=new THREE.Euler();
// every frame (main.js), after the townsfolk have moved
function dressTick(dt){const im=dressCanIM,r=typeof weather==='object'?weather.r||0:0;
  dress.umb+=((r>0.12&&(TU.dress??1)>0?1:0)-dress.umb)*Math.min(1,dt*0.8);
  if(dress.umb<0.02||typeof tf!=='object'||!tf.on){if(im.visible){im.visible=false;im.count=0}return}
  const cx=camera.position.x,cz=camera.position.z,C=tf.chars;let n=0;
  for(const p of tf.people){if(n>=DRESS_N)break;if(p.car||p.room||p.inside||p.dead||p.hit||p.sit)continue;
    const d2=(p.x-cx)**2+(p.z-cz)**2;if(d2>130*130)continue;
    // who has one: a steady share by person, more of them the harder it rains; it opens as the rain comes on
    const h=((p.ci*7919+Math.round(p.ph*1000))%100)/100;if(h>0.35+0.6*ss(0.12,0.5,r))continue;
    const kid=C&&C[p.ci]&&C[p.ci].body==='k',H=(kid?1.32:1.74)*(p.sc||1),open=Math.min(1,dress.umb*1.4-h*0.3);if(open<=0.05)continue;
    // held in the right hand, the shaft leaning a little out over the shoulder and into the walk
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw),hx=p.x+c*0.2*(p.sc||1)+s*0.08,hz=p.z-s*0.2*(p.sc||1)+c*0.08,top=p.y+H+0.36;
    dressE.set(0.12*Math.min(1,(p.spd||0)/1.2),p.yaw,-0.18,'YXZ');dressQ.setFromEuler(dressE);
    dressO.position.set(hx,top,hz);dressO.quaternion.copy(dressQ);dressO.scale.set(open,1,open);dressO.updateMatrix();im.setMatrixAt(n,dressO.matrix);
    im.setColorAt(n,DRESS_COLS[(p.ci*3+Math.round(p.ph*10))%DRESS_COLS.length]);n++}
  im.count=n;im.visible=n>0;if(n){im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true}}
