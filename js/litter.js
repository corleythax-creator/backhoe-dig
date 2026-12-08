// Corley's Island: leaves and grit that gather. From mid-October the leaf trees drop a litter of leaves round their
// feet (patches under each leaf tree's crown, bright when fresh, matting brown through the winter, gone by late April:
// raked and rotted), and Main Street's and the cross street's gutters fill with them along the curbs, to be swept clean
// over the days after the fall's peak. After a storm (isle.js) the gutters carry a line of washed-down grit and
// twigs for three days, thinning as it's swept. Each patch has its own threshold, so the amount grows and shrinks a
// patch at a time from day to day (season.js's day, isle.js's storm day). Two instanced meshes (leaves, grit), one draw
// each, laid out again only when the day changes. Only how it looks: nothing is saved.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const LIT={day:-2,storm:-2,leaf:null,grit:null,L:[],G:[]};
// the two pictures, painted once: fallen leaves in autumn colours (alpha cut-out), and grit with twigs
function litTex(kind){const S=256,cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d');let seed=kind==='leaf'?7:13;
  const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  if(kind==='leaf'){const C=['#8a4a22','#a0622a','#b0823a','#6e3d1e','#94702e','#7a5230','#b25a2a','#c08a3a','#5e4128'];
    // a carpet thick in the middle and ragged at its edge, so it still covers at a distance (the coarse mip levels)
    for(let i=0;i<520;i++){const r=0.46*Math.sqrt(R())*(0.75+0.25*R()),an=R()*6.283,x=S*(0.5+Math.cos(an)*r),y=S*(0.5+Math.sin(an)*r),a=R()*6.283,l=8+R()*9,w=l*(0.45+R()*0.25);
      g.save();g.translate(x,y);g.rotate(a);g.fillStyle=C[(R()*C.length)|0];g.beginPath();g.ellipse(0,0,l,w,0,0,6.283);g.fill();
      g.strokeStyle='rgba(50,30,14,0.55)';g.lineWidth=0.8;g.beginPath();g.moveTo(-l,0);g.lineTo(l*1.25,0);g.stroke();g.restore()}}
  else{// a line of washed-down silt along the middle, ragged at its edges, with grit and twigs in it
    for(let i=0;i<900;i++){const x=S*R(),y=S*(0.5+(R()-0.5)*0.42*(0.6+0.4*Math.sin(x*0.07)))+Math.sin(x*0.05)*6,r=3+R()*7;g.fillStyle=`rgba(${88+R()*20|0},${74+R()*16|0},${56+R()*12|0},0.9)`;g.beginPath();g.arc(x,y,r,0,6.283);g.fill()}
    for(let i=0;i<1600;i++){const x=S*R(),y=S*(0.32+0.36*R())+Math.sin(x*0.05)*6,s=0.8+R()*2,v=60+R()*90|0;g.fillStyle=`rgb(${v+18},${v+8},${v-10})`;g.fillRect(x,y,s,s)}
    g.strokeStyle='rgba(60,40,22,0.95)';for(let i=0;i<14;i++){const x=S*R(),y=S*(0.35+0.3*R()),a=R()*0.8-0.4,l=10+R()*26;g.lineWidth=1.5+R()*1.5;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}}
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
function litMesh(kind,n){const m=new THREE.MeshLambertMaterial({map:litTex(kind),alphaTest:0.5,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  const g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);const im=new THREE.InstancedMesh(g,m,n);im.count=0;im.receiveShadow=true;im.castShadow=false;
  im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);im.userData.noWet=true;scene.add(im);return im}
// where the patches can go, worked out once: [x, z, yaw, length, width, threshold]
function litSpots(){const hs=(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x)};
  // under the leaf trees
  for(const gname in treeGroups)for(const a of treeGroups[gname]){const k=treeSpecies(a.t,a.x,a.z);if(TREE_SP[k].t!=='leafy')continue;
    for(let j=0;j<3;j++){const r=hs(a.x+j,a.z)*3.2*(a.s||1),an=hs(a.z+j*3,a.x)*6.283,x=a.x+Math.cos(an)*r,z=a.z+Math.sin(an)*r;
      if(baseHeight(x,z)<WATER+0.3)continue;roadAt(x,z);if(RD_o<0.8)continue;
      LIT.L.push([x,z,hs(x,z)*6.283,1.3+hs(z,x)*0.9,1.1+hs(x+1,z)*0.7,hs(x*1.7,z*0.3),0])}}
  // the gutters of Main Street and the cross street, clear of the crossing and the crosswalks
  const C0=MST.cz-MST.cw,C1=MST.cz+MST.cw,near=(v,L,w)=>L.some(q=>Math.abs(v-q)<w);
  for(const s of [-1,1]){for(let z=MST.z0+1;z<MST.z1-1;z+=0.42){if(z>C0-6&&z<C1+6||near(z,MST_XW.z,2))continue;const x=s*(MST.x-0.3+hs(z,7)*0.12),zz=z+(hs(s,z)-0.5)*0.3;
      LIT.L.push([x,zz,hs(z,s)*6.283,0.55,0.55,hs(z*0.7,s+5)*0.9,1]);if(Math.round(z/0.42)%2)LIT.G.push([s*(MST.x-0.25),z,0,0.9,0.32,hs(z,s*3),1])}
    for(const zc of [C0+0.3,C1-0.3])for(let x=10.5;x<138;x+=0.42){const X=s*x;if(near(X,MST_XW.x,2))continue;
      LIT.L.push([X+(hs(zc,x)-0.5)*0.3,zc+(zc<MST.cz?1:-1)*(hs(x,7)*0.12),hs(X,zc)*6.283,0.55,0.55,hs(X*0.7,zc)*0.9,1]);if(Math.round(x/0.42)%2)LIT.G.push([X,zc+(zc<MST.cz?-0.05:0.05),Math.PI/2,0.9,0.32,hs(X,zc*3),1])}}
  LIT.leaf=litMesh('leaf',LIT.L.length);LIT.grit=litMesh('grit',LIT.G.length)}
const litO=new THREE.Object3D(),litN=new THREE.Vector3(),litUp=new THREE.Vector3(0,1,0);
// lay one mesh's patches whose threshold is under the amount (a gutter's own amount for gutter patches)
function litLay(im,P,amt,gut,col){let n=0;
  for(const p of P){const a=p[6]?gut:amt;if(!(p[5]<a))continue;const [x,z,yaw,l,w]=p,y=hAt(x,z);
    // follow the ground's slope under it
    const e=0.4,hx=hAt(x+e,z)-hAt(x-e,z),hz=hAt(x,z+e)-hAt(x,z-e);litN.set(-hx/(2*e),1,-hz/(2*e)).normalize();
    litO.position.set(x,y+0.015,z);litO.quaternion.setFromUnitVectors(litUp,litN);litO.rotateY(yaw);litO.scale.set(w,1,l);litO.updateMatrix();
    im.setMatrixAt(n,litO.matrix);im.instanceColor.setXYZ(n,col[0],col[1],col[2]);n++}
  im.count=n;im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true}
// twice a second (cheap): when the day or the last storm changes, lay them again
function litterTick(dt){if(typeof SEASON==='undefined'||SEASON.d<0||!Object.keys(treeGroups).length)return;
  const c=typeof isleCal==='function'?isleCal():{no:0},since=ISLE&&ISLE.st&&ISLE.st.storm>=0?c.no-ISLE.st.storm:99,d=SEASON.d;
  if(d===LIT.day&&since===LIT.storm)return;LIT.day=d;LIT.storm=since;if(!LIT.leaf)litSpots();
  const ss=seasonSS,k=TU.litter??1;
  // under the trees: falling from mid-October, a full litter by late November, matting through winter, cleared by late April
  const under=(d>200?ss(d,285,330):1-ss(d,85,118))*k;
  // the gutters: they fill as the leaves come down and are swept clean again from early December
  const gut=(d>200?ss(d,288,318)*(1-0.85*ss(d,338,360)):0.12*(1-ss(d,60,90)))*k;
  // fresh leaves keep their colours; by midwinter they are brown and dark, matted down
  const old=d>200?ss(d,318,355):1-0.4*ss(d,60,110),col=[1-0.42*old,1-0.5*old,1-0.45*old];
  litLay(LIT.leaf,LIT.L,under,gut,col);litLay(LIT.grit,LIT.G,0,since<3?(1-since/3)*k:0,[1,1,1])}
