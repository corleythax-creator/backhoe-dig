// Corley's Island. Offline model authoring in metres, +Z forward, +X driver's side.
// Run from the repository root. See docs/fleet.md for dependency versions.
import * as T from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder } from 'meshoptimizer';
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const pi=Math.PI,half=pi/2,S=[-1,1],V=a=>new T.Vector3(...a);
const trim=0x20262c,ink=0x10151b,alloy=0xc6cdd1,iron=0x515c63,rust=0x886344,
  red=0xde2821,amber=0xff9f19,led=0xf6ffff,blue=0x23547c,tan=0xc69864;
const labels=[
 ['HIGHBANK','4 × 4',ink,led],['MS  042','CORLEY',0xe6ece3,0x152b4a],
 ['!  CAUTION','KEEP CLEAR',0xffbd28,ink],['CI  17','SERVICE',0x21252a,led],
 ['07','RACING',0xf5f5ef,ink],['SUMMIT','700  EPS',ink,led],
 ['LAKESIDE','ELECTRIC',0x123937,0xf2cb87],['!  DANGER','PINCH POINT',red,led],
 ['C I','EQUIPMENT',ink,0xffb938],['4×4','OFF ROAD',0x92261e,led],
 ['SYSTEM','READY   •   FUEL',ink,0x7ae4df],['DIESEL','ULTRA LOW SULFUR',0x31422a,led]];
const hex=c=>'#'+c.toString(16).padStart(6,'0');
// Top half: paint, rubber, alloy, upholstery. Bottom: printed plates and decals.
// The companion map packs roughness in green, metallic in blue.
function atlas(){
 const a=createCanvas(1024,512),b=createCanvas(1024,512),ctx=a.getContext('2d'),p=b.getContext('2d');
 let seed=917;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 ctx.fillStyle='#fff';ctx.fillRect(0,0,1024,512);p.fillStyle='#009109';p.fillRect(0,0,1024,512);
 for(let i=0;i<4;i++){
  const x=i*256;
  p.fillStyle=['#005343','#00dc00','#005acf','#00bf00'][i];p.fillRect(x,0,256,256);
  for(let j=0;j<2500;j++){
   const u=x+random()*242,v=random()*255,len=j%32===0?random()*14:1;
   ctx.fillStyle='rgba(56,39,22,'+random()*(i===0?.068:.14)+')';ctx.fillRect(u,v,len,.8);
   if(len>1){p.fillStyle='#00b040';p.fillRect(u,v,len,1)}
  }
 }
 labels.forEach(([title,line,bg,fg],i)=>{
  const x=i%4*256,y=256+Math.floor(i/4)*84;
  ctx.fillStyle=hex(bg);ctx.fillRect(x,y,256,84);ctx.fillStyle=hex(fg);
  ctx.textAlign='center';ctx.font='bold 38px sans-serif';ctx.fillText(title,x+128,y+44,224);
  ctx.font='bold 18px sans-serif';ctx.fillText(line,x+128,y+68,216);
  ctx.fillRect(x+6,y+5,244,2);ctx.fillRect(x+6,y+77,244,2);
 });
 writeFileSync('textures/fleet.png',a.toBuffer('image/png'));
 writeFileSync('textures/fleet-rm.png',b.toBuffer('image/png'));
}
atlas();
let doc,buffer,scene,low,parts,glass,tires;
function batch(){return {p:[],n:[],c:[],uv:[],idx:[],seen:new Map()}}
function start(){parts=batch();glass=batch();tires=[]}
function put(g,c,x,y,z,rx=0,ry=0,rz=0,t=0){
 const bucket=t===4?glass:parts;
 const q=new T.Quaternion();
 if(rx instanceof T.Quaternion)q.copy(rx);else q.setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
 const color=new T.Color(c).convertLinearToSRGB(),v=new T.Vector3(),n=new T.Vector3();
 const a=g.attributes,indices=[];
 for(let i=0;i<a.position.count;i++){
  v.fromBufferAttribute(a.position,i).applyQuaternion(q);v.x+=x;v.y+=y;v.z+=z;
  n.fromBufferAttribute(a.normal,i).applyQuaternion(q);
  let u=a.uv?.getX(i)??.5,w=1-(a.uv?.getY(i)??.5);
  if(t>=5){u=((t-5)%4*256+3+u*250)/1024;w=(256+Math.floor((t-5)/4)*84+2+w*80)/512}
  else{u=((t%4)*256+8+u*240)/1024;w=(8+w*240)/512}
  // Baked road dust on lower panels, darker contact at the underside.
  const dust=t===0?Math.max(0,1-v.y/.85)*.18:0,ao=.94+.06*n.y;
  const xyz=v.toArray().map(f=>Math.round(f*10000)/10000),normal=n.toArray().map(f=>Math.round(f*1000)/1000);
  const rgb=color.toArray().map((f,j)=>Math.round(255*(f*ao*(1-dust)+[.47,.39,.29][j]*dust)));
  const uv=[u,w].map(f=>Math.round(f*65535));
  const key=[...xyz,...normal,...rgb,...uv].join(',');
  let k=bucket.seen.get(key);
  if(k===undefined){k=bucket.p.length/3;bucket.seen.set(key,k);bucket.p.push(...xyz);bucket.n.push(...normal);bucket.c.push(...rgb);bucket.uv.push(...uv)}
  indices.push(k);
 }
 if(g.index)for(const j of g.index.array)bucket.idx.push(indices[j]);else bucket.idx.push(...indices);
}
function node(name,b=parts){
 if(!b.idx.length)return;
 const acc=(type,array,norm=false)=>doc.createAccessor().setBuffer(buffer).setType(type).setArray(array).setNormalized(norm);
 const p=doc.createPrimitive().setAttribute('POSITION',acc('VEC3',new Float32Array(b.p)))
  .setAttribute('NORMAL',acc('VEC3',new Float32Array(b.n)))
  .setAttribute('TEXCOORD_0',acc('VEC2',new Uint16Array(b.uv),true))
  .setAttribute('COLOR_0',acc('VEC3',new Uint8Array(b.c),true))
  .setIndices(acc('SCALAR',b.p.length/3>65535?new Uint32Array(b.idx):new Uint16Array(b.idx)));
 const m=doc.createMesh(name).addPrimitive(p);
 scene.addChild(doc.createNode(name).setMesh(m));
 console.log(name,b.idx.length/3);
}
function box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0,t=0){put(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz,t)}
function bar(c,a,b,r,t=2,segments=low?5:8){
 const v=V(a),e=V(b).sub(v),m=v.addScaledVector(e,.5),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),e.clone().normalize());
 put(new T.CylinderGeometry(r,r,e.length(),segments),c,...m.toArray(),q,0,0,t);
}
function line(c,pts,r,t){for(let i=1;i<pts.length;i++)bar(c,pts[i-1],pts[i],r,t)}
function plate(i,x,y,z,w,h,ry=0,rx=0){put(new T.PlaneGeometry(w,h),0xffffff,x,y,z,rx,ry,0,5+i)}
// Loft a closed 8-sided cross section through stations [z,half width,bottom,top,corner inset,roof taper].
function hull(c,rows,x=0,t=0){
 const p=[],uv=[],ix=[];
 for(const [j,[z,w,b,h,r0,taper=0]] of rows.entries()){
  const r=Math.min(r0,w/2,(h-b)*.49),a=w-taper;
  for(const [i,[u,v]] of [[-w+r,b],[w-r,b],[w,b+r],[a,h-r],[a-r,h],[-a+r,h],[-a,h-r],[-w,b+r]].entries()){
   p.push(u,v,z);uv.push(i/8,j/(rows.length-1));
   if(j){const k=(j-1)*8+i,l=(j-1)*8+(i+1)%8;ix.push(k,l,k+8,l,l+8,k+8)}
  }
 }
 const end=p.length/3-8;
 for(let j=1;j<7;j++)ix.push(0,j+1,j,end,end+j,end+j+1);
 const g=new T.BufferGeometry().setIndex(ix);
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const flat=g.toNonIndexed();flat.computeVertexNormals();put(flat,c,x,0,0,0,0,0,t);
}
function pad(c,x,y,z,w,h,d,r,t=3){
 hull(c,[-1,-.85,.85,1].map(k=>{const f=Math.abs(k)===1?r*.46:0;return [z+k*d/2,w/2-f,y-h/2+f,y+h/2-f,r]}),x,t)
}
function bolt(x,y,z,s,r=.013){
 if(!low)bar(alloy,[x,y,z],[x+s*.012,y,z],r,2,6)
}
// Tires use a turned shoulder, raised rim lip, lug circle and staggered tread.
function wheels(x,z,r,w,type){
 const saved=parts;parts=batch();
 const n=low?14:26,hub=type==='quad'?.49:.585;
 const shoulder=type==='slick'?1:.965;
 const side=[[hub,-.5],[.85,-.52],[shoulder,-.39],[shoulder,.39],[.85,.52],[hub,.5],[hub,-.5]];
 put(new T.LatheGeometry(side.map(([a,b])=>new T.Vector2(a*r,b*w)),n),0x27292c,0,0,0,0,0,-half,1);
 const ax=(c,u,v,rad,t=2)=>bar(c,[u*w,0,0],[v*w,0,0],rad*r,t,n);
 ax(iron,-.48,.5,hub);ax(ink,.5,.518,hub-.052,1);ax(alloy,.51,.56,.19);
 for(let i=0;i<6;i++){
  const a=i*pi/3,sy=Math.sin(a),cz=Math.cos(a);
  box(alloy,w*.53,sy*r*.34,cz*r*.34,w*.07,r*.118,r*.38,-a,0,0,2);
  bolt(w*.56,sy*r*.132,cz*r*.132,1,r*.031);
 }
 if(!low)for(const f of [hub,.78,.825]){
  put(new T.TorusGeometry(r*f,r*(f===hub?.025:.008),4,n),f===hub?alloy:iron,w*.516,0,0,0,half,0,f===hub?2:1)
 }
 if(type!=='slick')for(let i=0;i<(low?14:26);i++){
  const a=i*2*pi/(low?14:26);
  for(const s of (low?[0]:S)){
   const ang=a+s*.033,d=type==='quad'?.968:.962;
   const q=new T.Quaternion().setFromEuler(new T.Euler(-ang,s*.29,0));
   put(new T.BoxGeometry(w*(low?.86:.5),r*(type==='quad'?.13:.095),r*(low?.25:.137)),0x33363a,s*w*.22,r*d*Math.sin(ang),r*d*Math.cos(ang),q,0,0,1)
  }
 }
 const wheel=parts;parts=saved;
 tires.push({x,z,r,wheel});
}
function finish(key){
 node(key);node(key+'_window',glass);
 for(const [i,a] of tires.entries())node(key+'_axle'+i,a.wheel);
}
// Sheet-metal strips span each wheel opening without filling the cutout.
function arch(s,x,z,y,r,w,c){
 const n=low?8:14;
 for(let i=0;i<n;i++){
  const a=pi*(i+.5)/n;
  box(c,x*s,y+r*Math.sin(a),z+r*Math.cos(a),w,.065,2*r*Math.tan(pi/(2*n))+.005,half-a);
  if(i%3===1)bolt(s*(x+w*.5),y+r*Math.sin(a),z+r*Math.cos(a),s,.01);
 }
}
function scuff(x,y,z,s,length){
 if(low)return;
 // Small exposed-metal streaks and oxidation at steps and latches.
 for(let i=0;i<7;i++){
  const dz=length*(Math.sin(i*2.74)*.34);
  box(i===2||i===5?rust:0x87898a,x+s*.001,y-.003*i,z+dz,.003,.0018,length*(.19+.06*Math.cos(i)),.05*Math.sin(i),0,0,2)
 }
}
function pickup(){
 start();wheels(.86,1.85,.41,.30,'truck');
 box(ink,0,.55,0,1.26,.29,5.68);
 for(const z of [1.85,-1.85]){
  bar(iron,[-.86,.41,z],[.86,.41,z],.064);
  bar(ink,[-.154,.41,z],[.154,.41,z],.148);
 }
 // Ridges stamped into the hood, cowl vents and wiper arms.
 for(const s of S){
  hull(blue,[[1.35,.052,1.403,1.458,.013],[1.66,.062,1.414,1.481,.022],[2.671,.038,1.33,1.372,.019]],s*.565);
  line(ink,[[s*.659,1.464,1.328],[s*.297,1.49,1.309],[s*.121,1.493,1.306]],.013,1);
  box(blue,s*.904,1.98,-.023,.11,.091,1.826);
  box(ink,s*.973,1.391,.194,.017,.025,2.219);
  box(iron,s*1.006,.811,.153,.014,.023,2.207,0,0,0,2);
  box(ink,s*1.012,.711,-.021,.019,.086,1.911);
  for(const z of [-.65,.22])scuff(s*1.004,1.242,z,s,.15);
  box(ink,s*.805,.739,-1.84,.243,.382,1.085);
  box(ink,s*.805,.739,1.84,.243,.382,1.085);
  for(const z of [-1.85,1.85]){
   for(const j of S){
    // Fill between the flare and the lower fender shoulder.
    const shape=new T.Shape();shape.moveTo(z+j*.48,.488);shape.lineTo(z+j*.48,.931);shape.lineTo(z,.931);
    for(let i=0;i<=8;i++){const a=i*pi/16;shape.lineTo(z+j*.462*Math.sin(a),.43+.462*Math.cos(a))}
    shape.closePath();const panel=new T.ExtrudeGeometry(shape,{depth:.077,bevelEnabled:false});
    panel.deleteAttribute('uv');put(panel,blue,s*.949+.038,0,0,0,-half,0)
   }
  }
 }
 box(ink,0,1.429,1.336,1.716,.042,.129);
 box(trim,0,1.902,1.009,.287,.098,.052);
 bar(ink,[0,1.913,1.026],[0,1.974,.936],.015);
 plate(10,-.02,1.405,.588,.249,.124,pi,-.19);
 hull(blue,[[-.94,.94,.56,1.39,.06],[-.85,.997,.54,1.43,.09],[1.28,.997,.54,1.43,.08],[1.39,.98,.61,1.39,.04]]);
 hull(blue,[[1.24,.99,.9,1.43,.06],[1.55,.99,.89,1.44,.07],[2.62,.987,.90,1.36,.065],[2.88,.92,.82,1.29,.064]]);
 hull(blue,[[-.96,.806,1.952,2.004,.024],[-.84,.891,1.957,2.069,.052],[.78,.87,1.95,2.063,.05],[.91,.839,1.945,2,.025]]);
 // Hollow cab and three independent panes. Sloped glass meets the two front pillars.
 box(0x9ecada,0,1.688,1.105,1.802,.735,.009,-.738,0,0,4);
 box(0x7196a5,0,1.694,-.893,1.72,.546,.01,.065,0,0,4);
 box(trim,0,1.31,.96,1.76,.25,.42);
 box(trim,0,1.0,.06,1.78,.055,1.86);
 box(iron,0,1.733,-.899,.025,.5,.032);
 pad(0x664630,0,1.16,-.57,1.57,.17,.45,.055);
 pad(0x79523d,0,1.375,-.77,1.6,.49,.1,.038);
 box(trim,0,1.17,.18,.24,.31,.95);
 for(const s of S){
  const X=s*.919;
  box(blue,X,1.685,1.094,.097,.79,.106,-.738);
  box(blue,X,1.69,-.889,.114,.55,.146,.065);
  box(trim,X,1.68,.001,.093,.59,.081);
  box(0x98becb,X,1.683,-.043,.012,.54,1.67,0,0,0,4);
  // Triangular quarter light, front of each door.
  const tri=new T.BufferGeometry();
  tri.setAttribute('position',new T.Float32BufferAttribute([X,1.42,.79,X,1.42,1.34,X,1.96,.79],3));
  tri.computeVertexNormals();put(tri,led,0,0,0,0,0,0,4);
  box(alloy,s*.957,1.427,.19,.04,.024,2.24,0,0,0,2);
  for(const z of [-.87,.005,1.267])box(ink,s*.998,.988,z,.006,.735,.012);
  for(const z of [-.65,.22]){
   box(trim,s*1.006,1.283,z,.023,.06,.21);
   box(alloy,s*1.021,1.296,z,.021,.028,.166,0,0,0,2)
  }
  pad(0x674335,s*.438,1.137,.246,.58,.155,.565,.06);
  pad(0x845b3f,s*.438,1.39,-.047,.56,.54,.124,.058);
  pad(0x71462f,s*.438,1.773,-.076,.32,.19,.126,.046);
  box(ink,s*.96,.563,.12,.135,.135,2.4);
  box(iron,s*1.025,.485,.12,.16,.06,2.38,0,0,0,2);
  bar(trim,[s*.94,1.41,1.12],[s*1.09,1.59,1.055],.035);
  pad(trim,s*1.095,1.61,1.059,.26,.176,.136,.035);
  box(alloy,s*1.095,1.61,.986,.207,.129,.012,0,0,0,2);
  box(amber,s*1.095,1.599,1.13,.18,.017,.008);
  for(const z of [1.85,-1.85]){
   arch(s,.938,z,.43,.477,.196,trim);
   for(const k of S)box(trim,s*.942,.514,z+k*.477,.193,.19,.065);
   box(ink,s*.836,.47,z-.502,.29,.34,.032);
  }
  box(blue,s*.829,.76,2.591,.304,.44,.588);
  box(blue,s*.875,.77,-2.563,.23,.493,.49);
  box(blue,s*.853,.773,-1.17,.27,.45,.374);
  hull(blue,[[-2.905,.079,.935,1.39,.025],[-2.802,.097,.89,1.427,.033],[-1.008,.097,.89,1.427,.032],[-.962,.085,.908,1.397,.024]],s*.895);
  box(trim,s*.899,1.44,-1.93,.196,.04,1.945);
  box(ink,s*.765,1.047,-1.85,.21,.10,.89);
  box(red,s*.89,1.126,-2.92,.178,.498,.064);
  box(led,s*.89,1.083,-2.955,.16,.078,.012);
  box(red,s*.89,.973,-2.956,.154,.073,.012);
  plate(9,s*.994,1.252,-2.455,.473,.133,s*half);
  box(ink,s*.775,1.065,2.877,.365,.363,.093);
  for(const y of [.986,1.133])box(led,s*.75,y,2.932,.236,.075,.028);
  box(amber,s*.918,1.06,2.932,.035,.284,.02);
  box(led,s*.76,1.219,2.932,.30,.024,.02);
  box(ink,s*.784,.654,2.966,.3,.113,.044);
  box(led,s*.784,.661,2.99,.167,.052,.01);
  bar(iron,[s*.59,.419,-2.52],[s*.59,.419,-2.948],.061);
  bar(ink,[s*.59,.419,-2.946],[s*.59,.419,-2.959],.046);
  box(trim,s*.9,1.38,-1.03,.049,.092,.05);
  scuff(s*1.108,.497,.712,s,.38);
 }
 box(ink,0,.972,-1.92,1.82,.063,1.922);
 for(let j=-7;j<=7;j++)box(trim,j*.1,1.008,-1.92,.046,.014,1.85);
 box(blue,0,1.2,-2.882,1.62,.463,.095);
 box(trim,0,1.355,-2.936,.38,.081,.018);
 plate(0,0,1.192,-2.936,.618,.167,pi);
 box(trim,0,1.18,-.966,1.77,.485,.053);
 box(alloy,0,.678,-2.906,1.995,.209,.187,0,0,0,2);
 plate(1,0,.682,-3.006,.327,.152,pi);
 box(ink,0,.466,-2.933,.13,.108,.152);
 box(red,0,1.979,-.976,.45,.049,.04);
 box(ink,0,1.023,2.88,1.241,.499,.094);
 for(let i=-3;i<=3;i++)box(i%3===0?alloy:iron,0,1.031+i*.066,2.933,1.199,i%3===0?.034:.015,.017,0,0,0,2);
 for(const s of S)box(alloy,s*.61,1.027,2.937,.031,.432,.017,0,0,0,2);
 plate(0,0,1.035,2.953,.366,.127);
 box(alloy,0,.66,2.866,1.994,.235,.193,0,0,0,2);
 box(trim,0,.536,2.83,1.811,.088,.195);
 box(ink,0,.684,2.968,1.059,.144,.017);
 plate(1,0,.665,2.982,.307,.145);
 finish('pickup')
}
function golf(){
 start();wheels(.50,.82,.23,.2,'road');const c=0x17594b;
 box(ink,0,.30,0,1,.114,2.26);
 hull(c,[[.453,.55,.39,.76,.052],[.649,.611,.375,.973,.074],[1.08,.608,.397,.788,.09],[1.23,.527,.427,.676,.08]]);
 hull(c,[[-1.207,.494,.36,.672,.06],[-.97,.587,.365,.776,.072],[-.22,.564,.366,.764,.054],[-.166,.545,.4,.717,.045]]);
 hull(0xe7dfc5,[[-1.196,.55,1.888,1.933,.022],[-1,.672,1.874,1.973,.04],[.53,.666,1.878,1.976,.04],[.834,.569,1.891,1.934,.02]]);
 for(const s of S){
  line(trim,[[s*.542,.764,.727],[s*.542,1.89,.507],[s*.542,1.89,-.671],[s*.542,.648,-.73]],.026);
  box(trim,s*.554,.378,.119,.131,.058,1.093);
  box(iron,s*.604,.322,.068,.14,.048,.839,0,0,0,2);
  for(const z of [-.82,.82])arch(s,.536,z,.232,.282,.163,trim);
  for(const z of [-.997,-.384]){
   pad(tan,s*.268,.838,z,.509,.143,.504,.054);
   pad(0xe5caa0,s*.268,1.12,z<-.6?-.784:-.615,.508,.416,.128,.051);
   line(trim,[[s*.55,.748,z-.155],[s*.55,1.012,z-.117],[s*.55,1.012,z+.105],[s*.55,.765,z+.171]],.017)
  }
  box(ink,s*.389,.629,1.226,.258,.116,.044);
  box(led,s*.39,.638,1.25,.21,.068,.015);
  box(amber,s*.492,.638,1.261,.032,.067,.012);
  box(red,s*.413,.57,-1.213,.117,.105,.029);
  box(trim,s*.615,1.413,.59,.131,.087,.045);
 }
 box(0xb2d9e1,0,1.421,.616,1.065,.927,.008,-.189,0,0,4);
 box(trim,0,1.365,.632,1.071,.018,.017);
 box(ink,0,.46,1.229,1.096,.094,.116);
 for(const s of S){
  line(0xd9bf86,[[s*.441,.737,1.14],[s*.501,.791,1.08],[s*.516,.947,.72]],.009);
  bar(trim,[s*.538,1.419,.599],[s*.645,1.458,.54],.013);
  box(iron,s*.631,1.46,.539,.128,.094,.023);
  box(trim,s*.515,1.901,-.066,.036,.056,1.584);
  for(const z of [-.99,-.379])for(let i=0;i<3;i++)box(0xcfa371,s*(.133+i*.138),.909,z,.004,.004,.383);
  scuff(s*.676,.337,.079,s,.39);
 }
 box(ink,0,1.754,.523,.219,.059,.062);
 box(trim,0,.369,-1.24,1.023,.068,.223);
 plate(6,0,.609,1.239,.402,.136);
 plate(2,0,1.786,.532,.259,.073,pi,.189);
 finish('golf')
}
function quad(){
 start();wheels(.47,.64,.312,.254,'quad');
 box(trim,0,.405,0,.458,.253,1.685);
 hull(red,[[-.79,.218,.565,.772,.055],[-.29,.184,.51,.8,.064],[.16,.199,.51,.848,.044],[.39,.242,.51,.989,.062],[.696,.291,.56,.901,.046],[.957,.245,.55,.75,.047]]);
 hull(ink,[[-.715,.136,.774,.84,.027],[-.57,.202,.731,.917,.06],[-.089,.174,.743,.883,.052],[.31,.142,.806,.956,.048]],0,1);
 for(const s of S){
  box(trim,s*.373,.321,0,.33,.064,.612);
  for(let j=-2;j<=2;j++)box(iron,s*.37,.358,j*.078,.268,.024,.025);
  bar(iron,[s*.227,.52,.008],[s*.316,.52,.008],.126,2,12);
  for(let i=0;i<6;i++)box(iron,s*.212,.534+i*.035,.14,.156,.017,.156);
  for(const k of S){
   const z=k*.64;
   bar(iron,[0,.313,z],[s*.481,.313,z],.039);
   for(const a of S)bar(trim,[s*.155,.269,z+a*.177],[s*.411,.271,z],.021);
   bar(alloy,[s*.405,.326,z],[s*.239,.673,z],.025);
   for(let j=0;j<(low?4:8);j++){
    const f=j/(low?4:8);
    bar(red,[s*(.399-.15*f),.349+.295*f,z],[s*(.39-.15*f),.368+.295*f,z],.048,0,7)
   }
   hull(red,[[z-.353,.13,.49,.605,.03],[z-.236,.183,.661,.727,.026],[z-.124,.196,.691,.777,.029],[z+.146,.19,.707,.758,.021],[z+.337,.155,.529,.632,.041]],s*.396);
   line(ink,[[s*.559,.549,z-.342],[s*.588,.717,z-.181],[s*.584,.721,z+.139],[s*.543,.568,z+.343]],.023,1);
   for(const dz of [-.111,.118])bar(iron,[s*.35,.715,z+dz],[s*.35,.913,z+dz],.017);
   line(trim,[[s*.44,.923,z-.19],[s*.476,.923,z-.146],[s*.476,.923,z+.147],[s*.44,.923,z+.19]],.016);
   for(const dz of [-.19,.19])bar(trim,[0,.923,z+dz],[s*.443,.923,z+dz],.016);
   for(const x of [.102,.222,.341])bar(trim,[s*x,.923,z-.19],[s*x,.923,z+.19],.012)
  }
  box(trim,s*.267,.639,.937,.205,.146,.077);
  bar(led,[s*.265,.644,.956],[s*.265,.644,.984],.055,2,12);
  box(red,s*.195,.62,-.84,.141,.079,.116);
  line(trim,[[s*.157,.277,.813],[s*.319,.394,1.023],[s*.345,.566,1.017],[s*.183,.668,.922]],.023);
  plate(5,s*.247,.74,.385,.232,.079,s*half)
 }
 for(let i=0;i<5;i++)box(ink,0,.491+i*.045,.966,.316,.026,.041);
 bar(trim,[-.33,.405,1.027],[.33,.405,1.027],.029);
 bar(iron,[.212,.558,-.695],[.212,.558,-1.008],.067);
 bar(ink,[.212,.558,-1.00],[.212,.558,-1.019],.041);
 bar(ink,[0,.867,.427],[0,1.108,.425],.049);
 for(const s of S){
  line(trim,[[s*.261,.428,-.38],[s*.324,.473,-.18],[s*.324,.477,.2],[s*.261,.46,.363]],.022);
  box(iron,s*.121,.56,1.002,.053,.047,.075);
  bar(amber,[s*.065,.479,1.006],[s*.065,.479,1.04],.026);
  scuff(s*.541,.334,-.032,s,.36);
  plate(5,s*.59,.727,-.644,.167,.059,s*half)
 }
 for(const s of S){
  bar(alloy,[s*.176,1.115,.423],[s*.349,1.144,.459],.013);
  bar(trim,[s*.164,1.108,.433],[s*.295,1.087,.544],.006,1);
  line(ink,[[s*.117,.544,-.808],[s*.257,.499,-.964],[s*.378,.528,-.962]],.019);
  bar(ink,[s*.267,.396,.08],[s*.269,.631,.052],.056);
  box(iron,s*.323,.567,.063,.037,.041,.036);
  plate(2,s*.271,.492,.04,.087,.029,s*half);
 }
 box(ink,0,.521,.996,.269,.139,.062);
 box(alloy,0,.52,1.033,.189,.059,.023);
 box(ink,0,.52,1.047,.134,.023,.012);
 plate(2,0,.708,-.828,.29,.089,pi);
 finish('atv')
}
function kart(){
 start();wheels(.52,.52,.14,.17,'slick');wheels(.52,-.53,.15,.24,'slick');
 box(iron,0,.094,-.059,.711,.035,1.42);
 for(const z of [.52,-.53])bar(iron,[-.543,.143,z],[.543,.143,z],.023);
 hull(0xed5617,[[.49,.198,.092,.268,.028],[.674,.361,.084,.311,.057],[.836,.497,.083,.246,.034],[.976,.441,.106,.21,.038]]);
 hull(led,[[.42,.137,.216,.369,.02],[.771,.181,.243,.28,.014],[.954,.202,.183,.227,.016]]);
 plate(4,0,.322,.735,.244,.147,0,-1.291);
 for(const s of S){
  line(ink,[[s*.246,.325,.663],[s*.273,.252,.846],[s*.28,.213,.962]],.019,1);
  bar(ink,[s*.297,.347,-.566],[s*.37,.328,-.652],.016);
  box(iron,s*.207,.291,-.437,.021,.193,.133,-.2);
  scuff(s*.598,.139,.073,s,.324)
 }
 bar(iron,[0,.211,.32],[0,.491,.124],.019);
 box(ink,0,.381,.357,.311,.126,.066,-.45);
 for(let i=0;i<8;i++)box(iron,.332,.319+i*.013,-.566,.176,.005,.043);
 box(ink,.336,.316,-.583,.151,.197,.05);
 for(let i=0;i<6;i++)box(alloy,.34,.272+i*.019,-.611,.116,.007,.009);
 pad(ink,0,.144,-.267,.406,.087,.437,.039);
 box(ink,0,.36,-.505,.399,.449,.07,-.257);
 for(const s of S){
  line(red,[[s*.132,.094,.782],[s*.282,.1,.47],[s*.32,.096,-.365],[s*.296,.142,-.648],[0,.143,-.704]],.023);
  box(trim,s*.19,.243,-.29,.059,.232,.343,-.208);
  hull(0xe54a16,[[-.339,.08,.118,.202,.022],[-.227,.121,.091,.306,.035],[.265,.124,.103,.274,.039],[.359,.08,.119,.206,.027]],s*.457);
  box(ink,s*.585,.178,.006,.018,.085,.471);
  plate(4,s*.596,.188,.006,.156,.068,s*half);
  line(trim,[[s*.329,.127,.567],[s*.531,.124,.786],[s*.471,.121,1.014],[0,.119,1.046]],.031);
  bar(iron,[s*.13,.131,.238],[s*.532,.158,.488],.009);
  box(iron,s*.157,.158,.426,.104,.108,.029,-.32);
  for(const z of [-.73,.64])bolt(s*.298,.139,z,s)
 }
 box(ink,0,.195,-.824,1.301,.148,.097);
 bar(iron,[-.477,.255,-.731],[.453,.255,-.731],.019);
 pad(iron,.337,.301,-.453,.228,.261,.267,.032,2);
 for(let i=0;i<5;i++)box(alloy,.459,.275+i*.028,-.451,.026,.012,.208,0,0,0,2);
 bar(ink,[.323,.331,-.658],[.323,.331,-.692],.052);
 for(let j=0;j<7;j++){
  const a=j*2*pi/7;
  box(iron,.33+.064*Math.cos(a),.326+.064*Math.sin(a),-.659,.034,.009,.012,0,0,a,2)
 }
 line(iron,[[.344,.436,-.518],[.396,.472,-.641],[.396,.428,-.718],[.166,.36,-.706]],.016);
 for(const s of S){
  box(0xf04e19,s*.526,.195,-.876,.164,.064,.012);
  bar(iron,[s*.415,.167,-.493],[s*.452,.182,-.817],.016);
  bar(ink,[s*.191,.151,-.328],[s*.226,.548,-.534],.026,1)
 }
 plate(4,0,.201,-.878,.235,.086,pi);
 for(let i=0;i<6;i++)box(alloy,.332,.349+i*.018,-.441,.191,.009,.169);
 pad(red,.337,.491,-.456,.242,.093,.221,.028);
 bar(trim,[.331,.541,-.469],[.331,.567,-.469],.037);
 bar(red,[.33,.326,-.59],[.33,.326,-.64],.092,0,14);
 bar(ink,[.33,.326,-.64],[.33,.326,-.653],.066);
 line(iron,[[.278,.374,-.53],[.148,.367,-.666],[-.176,.373,-.69]],.023);
 bar(iron,[-.075,.373,-.69],[-.382,.373,-.69],.055);
 plate(7,.33,.493,-.573,.138,.045,pi);
 finish('kart')
}
// Extras share one draw with their badges and use each rig's moving frame.
function equipment(){
 for(const [key,w,y,z,len] of [['dozer',.73,2.86,-.62,1.42],['loader',.75,3.3,-.15,1.4],['backhoe',.75,3.15,-.75,1.8]]){
  start();
  for(const s of S){
   // Unit number above the door, latch, rubber weather strip and fastened inspection plate.
   box(trim,s*(w+.012),y-.49,z-.39,.02,.96,.034);
   box(iron,s*(w+.026),y-.737,z-.325,.022,.024,.149);
   box(ink,s*(w+.069),y+.048,z,.024,.094,.425);
   plate(3,s*(w+.083),y+.048,z,.34,.085,s*half);
   plate(2,s*(w+.026),y-.89,z-.39,.128,.051,s*half);
   for(const j of [-.16,.16])bolt(s*(w+.083),y+.049,z+j,s,.009);
   box(ink,s*.408,y-.072,z+len/2-.075,.33,.112,.063);
   // Upholstered headrest and safety belt webbing.
   if(key!=='backhoe')box(0xda7625,s*.191,y-.61,z-.28,.043,.39,.033,-.13);
  }
  if(key!=='backhoe')pad(0x454b52,0,y-.286,z-.317,.344,.195,.146,.046);
  box(trim,0,y-.12,z+.23,.239,.108,.078);
  plate(10,0,y-.12,z+.185,.212,.078,pi);
  node(key+'_trim')
 }
 for(const [key,x,y,z] of [['semi',1,1.958,1.794],['truck',1.185,1.915,1.938]]){
  start();
  for(const s of S){
   box(trim,s*x,y,z,.024,.249,.541);
   plate(8,s*(x+.014),y,z,.515,.213,s*half);
   plate(3,s*(x+.005),y-.236,z,.272,.081,s*half);
   box(iron,s*(x+.003),y-.049,z+.37,.009,.675,.011);
   for(const k of S)bolt(s*(x+.014),y+.096,z+k*.243,s,.008);
   box(ink,s*.39,key==='truck'?2.734:3.191,key==='truck'?2.43:2.221,.54,.095,.082);
  }
  node(key+'_trim')
 }
 start();
 box(ink,0,.517,-2.773,.729,.224,.045);
 plate(8,0,.52,-2.798,.699,.2,pi);
 for(const s of S){
  const x=1.253*s;
  box(iron,x,.605,-.103,.015,.751,.49);
  box(0xbc5724,x+s*.01,.601,-.103,.019,.718,.454);
  plate(2,x+s*.021,.793,-.099,.273,.095,s*half);
  box(trim,x+s*.024,.58,-.174,.018,.048,.122);
  for(const z of [-.294,.084])for(const y of [.29,.91])bolt(x+s*.022,y,z,s);
  // Short stitch welds below the service door and chipped paint at its handle.
  for(let i=0;i<7;i++)bar(iron,[x,.228,-.327+.059*i],[x,.23,-.291+.059*i],.009,2,5);
  for(let i=0;i<6;i++)box(i%2?rust:alloy,x+s*.021,.539-.008*i,-.185+i*.016,.005,.004,.039,-.14)
 }
 node('excavator_trim');
 start();
 for(const s of S){
  for(let j=0;j<6;j++)box(ink,s*.617,1.671,-.276+.165*j,.016,.881,.021);
  plate(7,s*.631,1.212,.268,.197,.059,s*half);
 }
 node('skid_trim');
 start();box(ink,0,.494,-.725,.398,.164,.048);plate(8,0,.494,-.751,.389,.149,pi);
 plate(11,.776,.481,.112,.221,.075,half);node('mini_trim');
 start();for(const s of S)plate(7,s*.644,.23,.759,.272,.089,s*half);node('mower_trim')
}

for(low of [false,true]){
 doc=new Document();buffer=doc.createBuffer();scene=doc.createScene('fleet');
 pickup();quad();kart();golf();if(!low)equipment();
 doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
 await io.write('models/fleet'+(low?'-lite':'')+'.glb',doc)
}
