// Corley's Island: soft dark patches on the ground under the machines and the town's cars (idea 37), for the Graphics
// levels without Contact shade (Medium and Work: gfx.js contact), so nothing there looks pasted on the ground. One
// instanced draw of soft-edged squares, each under a machine (its parts' box, measured once in its own frame) or a
// parked or passing car (its model's length and width), turned with it and laid on the ground beneath; patches fade
// out past CT_FAR and under a machine lifted off the ground. Only how it looks.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const CT_N=160,CT_FAR=120;
const ct={on:false,n:0,box:new Map()};
const ctMesh=(function(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),im=g.createImageData(64,64);
  // a rounded square, darkest in the middle, fading to nothing at the edge
  for(let j=0;j<64;j++)for(let i=0;i<64;i++){const x=Math.abs(i-31.5)/32,y=Math.abs(j-31.5)/32,d=Math.pow(Math.pow(x,4)+Math.pow(y,4),0.25),a=Math.max(0,1-d),v=Math.round(255*0.42*Math.pow(a,1.4)),o=(j*64+i)*4;im.data[o]=im.data[o+1]=im.data[o+2]=v;im.data[o+3]=255}
  g.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);
  // drawn as a darkening (what is there times 1 - the patch, by the blending itself: no light, haze or tone of its own),
  // each patch's strength its instance colour
  const m=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,fog:false,toneMapped:false,
    blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.OneMinusSrcColorFactor,blendEquation:THREE.AddEquation,
    // (the picture's own see-through left alone: taken to 0 under a patch, a copy of the view, photo or kept, had black squares there)
    blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
  m.userData.noWet=true;
  const im2=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),m,CT_N);im2.count=0;im2.frustumCulled=false;im2.renderOrder=-0.5;im2.visible=false;
  im2.castShadow=im2.receiveShadow=false;im2.userData.keep=true;scene.add(im2);return im2})();
const ctO=new THREE.Object3D(),ctB=new THREE.Box3(),ctB2=new THREE.Box3(),ctInv=new THREE.Matrix4(),ctM=new THREE.Matrix4();
// gfx.js: on for the levels without contact shade
function contactGfx(on){ct.on=!!on;ctMesh.visible=ct.on;if(!ct.on)ctMesh.count=0}
// a machine's parts' box in its own frame: [middle x, middle z, width, length, bottom]; measured once (its simple shapes
// and its model are about the same size)
function ctBoxOf(g){let b=ct.box.get(g);if(b)return b;g.updateMatrixWorld(true);ctInv.copy(g.matrixWorld).invert();ctB.makeEmpty();
  g.traverse(o=>{if(!o.isMesh||!o.geometry)return;const G=o.geometry;if(!G.boundingBox)G.computeBoundingBox();ctB2.copy(G.boundingBox).applyMatrix4(ctM.multiplyMatrices(ctInv,o.matrixWorld));if(ctB2.max.y-ctB2.min.y<8)ctB.union(ctB2)});
  b=ctB.isEmpty()?null:[(ctB.min.x+ctB.max.x)/2,(ctB.min.z+ctB.max.z)/2,Math.min(12,ctB.max.x-ctB.min.x),Math.min(20,ctB.max.z-ctB.min.z),ctB.min.y];ct.box.set(g,b);return b}
function ctAdd(x,z,y,yaw,w,l,k){if(ct.n>=CT_N)return;const c=camera.position,d=Math.hypot(x-c.x,z-c.z);if(d>CT_FAR)return;
  const f=k*(1-ss(CT_FAR*0.7,CT_FAR,d));if(f<=0.02)return;
  ctO.position.set(x,y+0.04,z);ctO.rotation.set(0,yaw,0);ctO.scale.set(w*1.25,1,l*1.2);ctO.updateMatrix();ctMesh.setMatrixAt(ct.n,ctO.matrix);
  ctMesh.setColorAt(ct.n,ctC.setScalar(f));ct.n++}
const ctC=new THREE.Color();
// every frame, before the draw
function contactTick(){if(!ct.on||edOn)return;ct.n=0;
  for(const g of gfxMachines()){if(!g||!g.visible||!g.parent)continue;const b=ctBoxOf(g);if(!b||b[2]<0.4||b[3]<0.4)continue;
    const s=Math.sin(g.rotation.y),co=Math.cos(g.rotation.y),x=g.position.x+co*b[0]+s*b[1],z=g.position.z-s*b[0]+co*b[1],gy=surfAt(x,z),lift=g.position.y+b[4]-gy;
    ctAdd(x,z,gy,g.rotation.y,b[2],b[3],1-ss(0.3,2,lift))}
  if(typeof tf!=='undefined'&&tf.on){for(const p of tf.parked){const M=tf.cars[p.k];if(M&&p.g&&p.g.visible!==false)ctAdd(p.x,p.z,p.y??surfAt(p.x,p.z),p.yaw,M.wid,M.len,1)}
    for(const c of tf.drive)if(c.g&&c.g.visible)ctAdd(c.x,c.z,surfAt(c.x,c.z),c.yaw,c.wid,c.len,1)}
  ctMesh.count=ct.n;if(ct.n){ctMesh.instanceMatrix.needsUpdate=true;if(ctMesh.instanceColor)ctMesh.instanceColor.needsUpdate=true}}
contactGfx(typeof gfxCur!=='undefined'&&gfxCur.contact);
