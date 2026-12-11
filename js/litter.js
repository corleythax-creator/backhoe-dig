// Corley's Island: leaves and grit that gather. From mid-October the leaf trees drop a litter of leaves round their
// feet (patches under each leaf tree's crown, bright when fresh, matting brown through the winter, gone by late April:
// raked and rotted), and Main Street's and the cross street's gutters fill with them along the curbs, to be swept clean
// over the days after the fall's peak. After a storm (isle.js) the gutters carry a line of washed-down grit and
// twigs for three days, thinning as it's swept. Each patch has its own threshold, so the amount grows and shrinks a
// patch at a time from day to day (season.js's day, isle.js's storm day). Three instanced meshes (leaves, gutter leaves (101), grit), one draw
// each, laid out again only when the day changes. Only how it looks: nothing is saved.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const LIT={day:-2,storm:-2,leaf:null,grit:null,gut:null,L:[],G:[],U:[]};
// the two pictures, painted once: fallen leaves in autumn colours (alpha cut-out), and grit with twigs
function litTex(kind){const S=256,cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d');let seed=kind==='leaf'?7:13;
  const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  if(kind==='leaf'){const C=['#8a4a22','#a0622a','#b0823a','#6e3d1e','#94702e','#7a5230','#b25a2a','#c08a3a','#5e4128'];
    // a carpet thick in the middle and ragged at its edge, so it still covers at a distance (the coarse mip levels)
    for(let i=0;i<520;i++){const r=0.46*Math.sqrt(R())*(0.75+0.25*R()),an=R()*6.283,x=S*(0.5+Math.cos(an)*r),y=S*(0.5+Math.sin(an)*r),a=R()*6.283,l=8+R()*9,w=l*(0.45+R()*0.25);
      g.save();g.translate(x,y);g.rotate(a);g.fillStyle=C[(R()*C.length)|0];g.beginPath();g.ellipse(0,0,l,w,0,0,6.283);g.fill();
      g.strokeStyle='rgba(50,30,14,0.55)';g.lineWidth=0.8;g.beginPath();g.moveTo(-l,0);g.lineTo(l*1.25,0);g.stroke();g.restore()}}
  else if(kind==='gut'){// a strip of the gutter (128 px across it, 512 along it: 0.3 by 1.2 m): single leaves, banked
    // against the curb (the right edge, u = 1) and thinning out toward the road, each its own size, turn and colour,
    // so a run of strips reads as leaves blown into the gutter, not as a carpet
    const C=['#8a6a42','#9f7a48','#b08a52','#7e5e3a','#aa7244','#c09a5e','#76604a','#947c58','#b8844a','#d0a868'];
    cv.width=128;cv.height=512;for(let i=0;i<300;i++){const u=1-Math.pow(R(),1.5)*0.95,x=128*u,y=512*R(),a=R()*6.283,l=8+R()*7,w=l*(0.42+R()*0.3);
      if(u<0.55&&R()<0.5)continue;g.save();g.translate(x,y);g.rotate(a);g.fillStyle=C[(R()*C.length)|0];g.globalAlpha=1;g.beginPath();g.ellipse(0,0,l,w,0,0,6.283);g.fill();
      g.strokeStyle='rgba(60,40,20,0.45)';g.lineWidth=0.9;g.beginPath();g.moveTo(-l,0);g.lineTo(l*1.3,0);g.stroke();g.restore()}}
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
      if(Math.round(z/0.42)%2===0)LIT.U.push([s*(MST.x-0.17),zz,(s>0?0:Math.PI)+(hs(z,s+9)-0.5)*0.12,1.1+hs(s+2,z)*0.4,0.3+hs(z,s+4)*0.08,litDrift(z,s),1]);if(Math.round(z/0.42)%2)LIT.G.push([s*(MST.x-0.25),z,0,0.9,0.32,hs(z,s*3),1])}
    for(const zc of [C0+0.3,C1-0.3])for(let x=10.5;x<138;x+=0.42){const X=s*x;if(near(X,MST_XW.x,2))continue;
      if(Math.round(x/0.42)%2===0)LIT.U.push([X+(hs(zc,x)-0.5)*0.3,zc+(zc<MST.cz?-0.13:0.13),(zc<MST.cz?Math.PI/2:-Math.PI/2)+(hs(x,zc)-0.5)*0.12,1.1+hs(zc,x+2)*0.4,0.3+hs(X,4)*0.08,litDrift(X,zc),1]);if(Math.round(x/0.42)%2)LIT.G.push([X,zc+(zc<MST.cz?-0.05:0.05),Math.PI/2,0.9,0.32,hs(X,zc*3),1])}}
  LIT.leaf=litMesh('leaf',LIT.L.length);LIT.grit=litMesh('grit',LIT.G.length);LIT.gut=litMesh('gut',LIT.U.length)}
// a gutter strip's threshold: slow noise along the street, so the leaves lie in drifts and bare stretches as wind and
// sweeping leave them, with a little of each strip's own on top
function litDrift(a,b){const n=t=>Math.sin(t*0.11+b*1.7)*0.5+Math.sin(t*0.037+b)*0.35+Math.sin(t*0.29+b*3.1)*0.15,h=Math.sin(a*12.9898+b*78.233)*43758.5453;
  return Math.min(0.98,Math.max(0,0.5+0.42*n(a)+0.16*(h-Math.floor(h)-0.5)))}
const litO=new THREE.Object3D(),litN=new THREE.Vector3(),litUp=new THREE.Vector3(0,1,0);
// lay one mesh's patches whose threshold is under the amount (a gutter's own amount for gutter patches)
function litLay(im,P,amt,gut,col){let n=0;
  for(const p of P){const a=p[6]?gut:amt;if(!(p[5]<a))continue;const [x,z,yaw,l,w]=p,H=p[6]?baseHeight:hAt,y=p[6]?baseHeight(x,z)+MST.lift+0.006:hAt(x,z);
    // follow the ground's slope under it (a gutter's strip lies on the gutter's own sheet, by the undug ground: read
    // from the walked-on height it took the curb beside it for a slope and stood half buried, a dark saw edge, v604)
    const e=0.4,hx=H(x+e,z)-H(x-e,z),hz=H(x,z+e)-H(x,z-e);litN.set(-hx/(2*e),1,-hz/(2*e)).normalize();
    litO.position.set(x,y+0.015,z);litO.quaternion.setFromUnitVectors(litUp,litN);litO.rotateY(yaw);litO.scale.set(w,1,l);litO.updateMatrix();
    im.setMatrixAt(n,litO.matrix);im.instanceColor.setXYZ(n,col[0],col[1],col[2]);n++}
  im.count=n;im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true}
// twice a second (cheap): when the day or the last storm changes, lay them again
function litterTick(dt){if(typeof SEASON==='undefined'||SEASON.d<0||!Object.keys(treeGroups).length)return;
  const c=typeof isleCal==='function'?isleCal():{no:0},since=ISLE&&ISLE.st&&ISLE.st.storm>=0?c.no-ISLE.st.storm:99,d=SEASON.d;
  // (snow buries them: under a lying pack the leaves and grit go, a patch at a time; they lay on top of it as dark blots)
  const sn=Math.round((typeof SEASON_U==='object'?SEASON_U.uSeason.value.w:0)*10)/10,open=1-seasonSS(sn,0.1,0.5);
  if(d===LIT.day&&since===LIT.storm&&sn===LIT.sn)return;LIT.day=d;LIT.storm=since;LIT.sn=sn;if(!LIT.leaf)litSpots();
  const ss=seasonSS,k=TU.litter??1;
  // under the trees: falling from mid-October, a full litter by late November, matting through winter, cleared by late April
  const under=(d>200?ss(d,285,330):1-ss(d,85,118))*k*open;
  // the gutters: they fill as the leaves come down and are swept clean again from early December
  const gut=(d>200?ss(d,288,318)*(1-0.85*ss(d,338,360)):0.12*(1-ss(d,60,90)))*k*open;
  // fresh leaves keep their colours; by midwinter they are brown and dark, matted down
  const old=d>200?ss(d,318,355):1-0.4*ss(d,60,110),col=[1-0.42*old,1-0.5*old,1-0.45*old];
  litLay(LIT.leaf,LIT.L,under,gut,col);litLay(LIT.gut,LIT.U,0,gut,[1-0.22*old,1-0.25*old,1-0.2*old]);litLay(LIT.grit,LIT.G,0,since<3?(1-since/3)*k*open:0,[1,1,1])}
