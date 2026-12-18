// Cedar Creek, on the eastern spur of Lookout Trail. Static parts are batched
// by material. Animated scenery only advances while the camera is nearby.
const cedar=(()=>{
  const T=THREE,G=baseHeight,root=new T.Group(),kit=shopKit(),seats=[];
  // Scene warm-up traverses hidden objects too. Keep the woodland group out
  // until the first approach, while the terrain and collisions stay available.
  let seed=113;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const wood=shopLib('planks'),stone=shopLib('flagstone'),roof=shopLib('shingles'),
    soil=shopLib('dirt2'),dark=shopStd(0x302b26,0,0.8),red=shopStd(0x934535,0,0.85),
    brass=shopStd(0xd6ad60,0.45,0.46),rock=shopStd(0x68655c,0,1);
  const box=(m,x,y,z,w,h,d,ry=0,rx=0)=>kit.box(m,w,h,d,x,y,z,ry,rx);
  const wall=(x,z,w,d)=>SOLIDS.push({x,z,hx:w/2,hz:d/2});
  const seat=(x,y,z,yaw,kind)=>seats.push({x,y,z,yaw,kind,sit:1});
  const mesh=(g,m,x,y,z,parent=root)=>{
    const a=new T.Mesh(g,m);a.position.set(x,y,z);parent.add(a);return a;
  };
  const pebble=(x,y,z,r)=>kit.put(rock,new T.IcosahedronGeometry(r,1).scale(.74+rand()*.45,.49+rand()*.38,.62+rand()*.47),x,y,z,rand()*6);
  // Cabin on a stone plinth, with an open porch facing the trail.
  box(stone,116,2.84,789.5,6.4,0.44,7.8);
  box(wood,116,3.09,789.5,6.5,0.12,7.9);
  walkPad(116,789.5,3.25,3.95,0,3.15);
  for(const s of [-1,1]){
    const x=116+s*3;
    box(wood,x,4.55,790.5,0.2,2.8,5.4);wall(x,790.5,0.2,5.4);
    box(wood,x,4.55,785.8,0.2,2.8,0.2);wall(x,785.8,0.2,0.2);
    // A window on either side of the door.
    const a=116+s*1.86;
    wall(a,787.8,2.38,0.19);
    for(const [y,h] of [[3.6,0.9],[5.6,0.7]])box(wood,a,y,787.8,2.4,h,0.18);
    for(const k of [-1,1])box(wood,a+k*0.95,4.65,787.8,0.5,1.2,0.18);
    box(dark,a,4.65,787.8,0.045,1.2,0.07);
    box(dark,a,4.65,787.8,1.4,0.045,0.07);
    box(wood,a,4.04,787.78,1.62,0.09,0.34);
    box(roof,116+s*1.77,6.69,789.5,8.8,0.2,4.02,Math.PI/2,s*0.47);
    for(let i=0;i<13;i++)box(dark,x+s*0.105,3.28+i*0.21,790.5,0.02,0.026,5.4);
    for(let i=0;i<6;i++)box(wood,x,3.59,786+i*0.31,0.055,0.84,0.055);
    box(wood,x,4.04,786.8,0.13,0.1,1.92);
  }
  for(let i=0;i<12;i++)for(const z of [785.7,793.2])
    box(wood,116,6+i*0.13,z,6.2-i*0.51,0.14,0.15);
  box(wood,116,5.68,787.8,1.4,0.54,0.2);
  box(wood,116,4.55,793.2,6.1,2.8,0.2);wall(116,793.2,6.1,0.2);
  box(wood,116,5.89,785.8,6.3,0.2,0.2);
  // Forest green shutters, cream trim, lanterns and stacked split wood.
  const green=shopStd(0x254533,0,0.85),trim=shopStd(0xd9c69d,0,0.84);
  const lamp=new T.MeshBasicMaterial({color:0xffd079});lamp.userData.ft=1;
  for(const s of [-1,1]){
    const x=116+s*1.86;
    for(const k of [-1,1]){
      box(green,x+k*0.93,4.65,787.67,0.39,1.31,0.08);
      box(trim,x+k*0.69,4.65,787.66,0.065,1.3,0.08);
      box(trim,x,4.65+k*0.63,787.65,1.45,0.08,0.1);
    }
    box(trim,116+s*0.68,4.31,787.67,0.11,2.31,0.11);
    box(dark,116+s*2.75,5.41,785.8,0.05,0.98,0.05);
    mesh(new T.CylinderGeometry(0.088,0.102,0.23,8),lamp,116+s*2.75,4.94,785.8);
    for(const a of [-1,1])kit.cyl(dark,0.13,0.055,116+s*2.75,4.94+a*0.13,785.8);
    if(s===-1)for(let i=0;i<4;i++)for(let j=0;j<5-i;j++)
      kit.put(wood,new T.CylinderGeometry(0.1,0.104,0.62,10),112.4,3.1+0.17*i,788+j*0.21+i*0.105,Math.PI/2,Math.PI/2);
  }
  box(stone,116,5.57,792.86,1,4.9,0.64);
  box(stone,116,3.91,792.6,1.9,1.52,0.8);wall(116,792.55,2,1.12);
  box(dark,116,3.77,792.18,1.37,1.04,0.08);
  box(stone,116,3.24,792,1.92,0.16,0.76);
  box(wood,116,4.68,792.46,2.1,0.14,1);
  box(red,116,3.167,790.1,2.35,0.02,2.5);
  for(const x of [115,117])box(brass,x,3.18,790.1,0.05,0.012,2.33);
  box(wood,113.91,3.4,791.56,1.26,0.5,2.33);wall(113.91,791.56,1.26,2.33);
  box(red,113.91,3.7,791.28,1.32,0.16,1.84);
  box(wood,113.91,3.73,792.4,0.95,0.19,0.43);
  function bench(x,y,z){
    box(wood,x,y+0.43,z,1.65,0.1,0.51);
    for(const s of [-1,1]){
      box(dark,x+0.66*s,y+0.46,z+0.18,0.085,0.91,0.085);
      box(dark,x+0.66*s,y+0.21,z-0.18,0.085,0.42,0.085);
    }
    box(wood,x,y+0.79,z+0.24,1.65,0.29,0.07);
    wall(x,z,1.65,0.5);seat(x,y,z,Math.PI,'bench');
  }
  bench(117.8,3.15,787.15);bench(117.8,3.15,791.8);
  // The pond's jetty and its fishing stool.
  box(wood,137.3,2.61,790,6.6,0.14,1.85);walkPad(137.3,790,3.3,0.925,0,2.68);
  for(const x of [135,137.8,140.4])for(const z of [789.12,790.88])kit.cyl(wood,0.1,1.65,x,2.23,z);
  kit.cyl(wood,0.26,0.45,140,2.9,790);seat(140,2.68,790,Math.PI/2,'dock');
  const water=shopStd(0x306561,0.08,0.17,{transparent:true,opacity:0.88,side:T.DoubleSide});
  // Reuse one tiled wave field for pond specular highlights and stream flow.
  const waves=document.createElement('canvas');waves.width=waves.height=128;
  const ink=waves.getContext('2d');ink.fillStyle='#808080';ink.fillRect(0,0,128,128);
  for(let j=0;j<140;j++){
    const x=rand()*128,y=rand()*128;
    ink.strokeStyle=j%2?'#ffffff70':'#00000070';ink.lineWidth=.45+rand();
    for(const dx of [-128,0]){ink.beginPath();ink.moveTo(x+dx,y);ink.bezierCurveTo(x+dx+7,y-1,x+dx+15,y+1,x+dx+20,y);ink.stroke()}
  }
  const wave=new T.CanvasTexture(waves);wave.wrapS=wave.wrapT=T.RepeatWrapping;wave.repeat.set(.46,.94);
  water.userData.cedarWater=true;water.bumpMap=wave;water.bumpScale=.042;water.opacity=.69;water.depthWrite=false;
  const pond=new T.CircleGeometry(1,96).scale(9.5,6.35,1),edge=pond.attributes.position;
  for(let i=1;i<edge.count;i++){
    const a=(i-1)*Math.PI/48,r=.99+.045*Math.sin(5*a)+.025*Math.sin(13*a);
    edge.setXY(i,edge.getX(i)*r,edge.getY(i)*r);
  }
  // Keep the pond separate from the stream so depth colors survive material batching.
  const rings=14,segments=edge.count-1,vertices=[],tones=[],texCoords=[],faces=[];
  const deep=new T.Color(0x174442),shallows=new T.Color(0x72957a),tint=new T.Color();
  for(let row=0;row<=rings;row++)for(let i=0;i<segments;i++){
    const f=row/rings,x=edge.getX(i+1)*f,z=-edge.getY(i+1)*f;
    const y=G(146+x,790+z),depth=T.MathUtils.clamp((2.43-y)/.65,0,1);
    tint.copy(shallows).lerp(deep,depth);
    vertices.push(x,0,z);tones.push(tint.r,tint.g,tint.b);texCoords.push(x*.72,z*.89);
    if(row){
      const a=row*segments+i,b=row*segments+(i+1)%segments;
      faces.push(a-segments,a,b);if(row>1)faces.push(a-segments,b,b-segments);
    }
  }
  pond.dispose();
  const basin=new T.BufferGeometry();
  for(const [name,values,n] of [['position',vertices,3],['color',tones,3],['uv',texCoords,2]])
    basin.setAttribute(name,new T.Float32BufferAttribute(values,n));
  basin.setIndex(faces);basin.computeVertexNormals();
  const lake=water.clone();lake.vertexColors=true;lake.color.set(0xffffff);lake.side=T.FrontSide;
  lake.opacity=.63;lake.roughness=.14;lake.userData.cedarWater=true;
  mesh(basin,lake,146,2.43,790);
  water.userData.cedarWater=false;
  for(let j=0;j<100;j++){
    const a=j*2.4,r=rand()*.81,x=146+8.2*r*Math.cos(a),z=790+5.5*r*Math.sin(a);
    pebble(x,G(x,z),z,.04+rand()*.155);
  }
  const pad=shopStd(0x527445,0,.6);
  for(let j=0;j<26;j++){
    const a=j*2.4,r=rand()*1.1;
    kit.put(pad,new T.CircleGeometry(.09+rand()*.12,11,0,5.94),148+r*Math.cos(a),2.442+(j%3)*.003,786.35+r*.62*Math.sin(a),a,-Math.PI/2);
  }
  for(let i=0;i<85;i++){
    const a=rand()*6.28,x=146+8.12*Math.cos(a),z=790+5.4*Math.sin(a);
    if(Math.abs(z-790)>1.18&&Math.abs(x-146)>1.2)pebble(x,G(x,z),z,0.1+rand()*0.43);
  }
  // Cattails and sedges grow in clumps, leaving gaps to cast through.
  const sedge=shopStd(0x687038,0,0.92);
  for(let j=0;j<20;j++){
    const a=rand()*6.28;
    if(Math.cos(a)<-0.82||Math.abs(Math.cos(a))<0.21)continue;
    for(let i=0;i<9;i++){
      const b=a+rand()*0.19,x=146+(7.3+rand())*Math.cos(b),z=790+(5+rand()*0.7)*Math.sin(b);
      const h=0.45+rand()*0.68,y=G(x,z)-0.06;
      kit.put(sedge,new T.ConeGeometry(0.035,h,4),x,y+h/2,z,b,rand()*0.46);
      if(i%4===0){kit.cyl(sedge,0.013,h,x,y+h/2,z);kit.cyl(dark,0.031,0.19,x,y+h,z)}
    }
  }
  const stream=[];
  for(let i=0;i<88;i++){
    const z=794+i/4,a=cedarX(z),b=cedarX(z+0.25),h=cedarLevel(z),k=cedarLevel(z+0.25);
    const A=[a-1.22,h,z],B=[a+1.22,h,z],C=[b-1.22,k,z+0.25],D=[b+1.22,k,z+0.25];
    stream.push(...A,...C,...B,...B,...C,...D);
    if(i%2===0)for(const s of [-1,1])pebble(a+s*(1.1+rand()*0.3),h+0.03,z,0.25+rand()*0.47);
  }
  const ribbon=new T.BufferGeometry();ribbon.setAttribute('position',new T.Float32BufferAttribute(stream,3));kit.put(water,ribbon);
  // Keep the trail clear at the cabin and make the campsite a short spur.
  const path=fhDense(CEDAR_PATH,0.45);
  fhStrip(kit,soil,path,-0.68,0.68,0.045);
  fhStrip(kit,soil,fhDense([[128,782],[127,785]],0.45),-0.6,0.6,0.04);
  for(let i=10;i<path.length;i+=26){
    const [a,b]=path[i-1],[u,v]=path[i+1],len=Math.hypot(u-a,v-b)||1;
    const x=path[i][0]+(v-b)/len,z=path[i][1]-(u-a)/len,y=G(x,z);kit.cyl(wood,0.061,1,x,y+0.5,z);
    kit.cyl(brass,0.065,0.12,x,y+0.89,z);
    kit.cyl(lamp,0.066,0.045,x,y+0.98,z);
  }
  function sign(x,z,name,sub){
    const y=G(x,z);box(wood,x,y+0.76,z,0.12,1.52,0.12);
    famSign([name,sub],2.1,0.69,x,y+1.48,z-0.08,Math.PI,'#264438','#ffe6af');
  }
  sign(32,770,'CEDAR CREEK','Cabin & pond  →');
  sign(119.6,783.2,'CEDAR CREEK','Camp · Pond · Falls  →');
  sign(133.5,791.7,'RIDGE TRAIL','Falls  ↑   ·   Follow the gold');
  // A tucked-away lookout and a second perch over the cascade.
  for(const [x,z] of [[97,833],[138,805]]){
    const y=G(x,z);pebble(x,y-0.36,z,1.16);seat(x,y,z,x===97&&typeof beginRetreat==='function'?Math.PI-.43:Math.PI,'rock');
  }
  // The old surveyor's hearth lies at the end of the unmarked spur.
  for(let row=0;row<6;row++)for(let j=0;j<4;j++){
    const x=94.8+j*0.52+(row%2)*0.13;
    if(row>=3&&(j===0||j===3))continue;
    box(stone,x,G(x,834.7)+0.11+row*0.24,834.7,0.51,0.235,0.62);
  }
  wall(95.6,834.7,2.3,0.6);
  const camp=[125,2.35,784],hearth=[116,3.33,791.99];
  for(let i=0;i<13;i++)pebble(125+Math.cos(i*0.483)*0.68,2.41,784+Math.sin(i*0.483)*0.68,0.18);
  for(const [x,y,z] of [camp,hearth])for(const a of [-0.65,0.65])box(dark,x,y+0.1,z,0.9,0.16,0.15,a);
  kit.put(wood,new T.CylinderGeometry(0.22,0.23,2.3,12).rotateZ(Math.PI/2),125,2.58,785.9);
  seat(125,2.35,785.9,Math.PI,'log');
  // Joinery and weathering. Preserve the existing central walking lane.
  const linen=shopStd(0xe6d8b9,0,.98),iron=shopStd(0x373b37,.4,.64);
  const oval=(m,x,y,z,w,h,d)=>kit.put(m,new T.SphereGeometry(1,14,9).scale(w,h,d),x,y,z);
  for(const s of [-1,1]){
    const x=116+s*1.86;
    box(dark,116+s*3.53,5.79,789.5,.16,.23,8.82);
    for(const z of [785.12,793.88])box(trim,116+s*1.77,6.68,z,.14,.23,4.03,Math.PI/2,s*.47);
    for(let z=785.8;z<794;z+=1.04)box(wood,116+s*1.53,6.34,z,.14,.22,3.5,Math.PI/2,s*.47);
    for(let j=0;j<4;j++)box(wood,116+s*2.84,4.55,788.12+j*1.6,.14,2.8,.14);
    for(const k of [-1,1]){
      for(let j=0;j<9;j++)box(green,x+k*.93,4.12+j*.134,787.613,.37,.065,.05,0,-.3);
      for(let j=0;j<4;j++)box(linen,x+k*(.57+j*.047),4.61,787.97+j%2*.035,.064,1.38,.04);
      kit.cyl(brass,.024,1.33,x+k*.68,4.64,787.96);
    }
    box(wood,x,4.02,787.94,1.63,.07,.26);
    for(let i=0;i<7;i++)box(rock,x+s*.5,2.83,786+i*1.08,.46,.33,.99);
    for(let i=0;i<15;i++)box(dark,116+s*3.105,3.25+i*.18,790.5,.022,.012,5.32);
    box(dark,116+s*2.998,3.24,785.8,.24,.16,.24);
  }
  box(iron,116,7.595,789.5,.23,.12,8.86);
  box(wood,116,7.28,789.5,.2,.26,8.6);
  for(const z of [788.1,790.5,792.9])box(wood,116,5.89,z,5.94,.23,.16);
  for(let j=0;j<30;j++)box(dark,116,3.151,785.7+j*.26,6.45,.003,.009);
  for(let i=0;i<5;i++)box(rock,116,7.43+i*.142,792.86,1.045,.035,.681);
  box(iron,116,8.04,792.86,1.2,.1,.82);
  box(dark,116,8.096,792.86,.76,.02,.44);
  const glass=shopStd(0xb6d7da,.28,.16,{transparent:true,opacity:.23,depthWrite:false});
  for(const x of [114.14,117.86])box(glass,x,4.65,787.84,1.37,1.18,.015);
  // Automatic swing door opens toward the porch and stays out of the path.
  const hinge=new T.Group();root.add(hinge);hinge.position.set(115.39,3.15,787.7);
  mesh(new T.BoxGeometry(1.22,2.25,.075),green,.61,1.125,0,hinge);
  for(const s of [-1,1]){
    mesh(new T.SphereGeometry(.049,10,6),brass,1.1,1.04,s*.095,hinge);
    for(const h of [.56,1.68])mesh(new T.BoxGeometry(.95,.84,.046),wood,.61,h,s*.042,hinge);
  }
  // Woven blankets, bedside reading and a brass lamp.
  oval(linen,113.91,3.87,792.37,.52,.125,.31);
  for(let j=0;j<9;j++)box(j%2?green:linen,113.91,3.808,790.45+j*.046,1.343,.063,.047);
  for(const x of [115.04,116.96])for(let j=0;j<21;j++)box(linen,x,3.182,789+j*.109,.083,.009,.038);
  box(wood,113.64,3.51,789.62,.72,.72,.68);wall(113.64,789.62,.72,.68);
  kit.cyl(brass,.068,.34,113.64,4.04,789.62);
  kit.put(lamp,new T.CylinderGeometry(.13,.21,.245,16),113.64,4.24,789.62);
  for(let j=0;j<3;j++)box(j===1?red:green,113.86,3.899+j*.048,789.8,.28,.045,.2,j*.16);
  // Galley with inset sink, tap, hob, kettle, crockery and a small table.
  box(green,118.46,3.59,789.64,.73,.88,2.43);wall(118.46,789.64,.74,2.45);
  box(wood,118.46,4.06,789.64,.81,.08,2.54);
  for(let i=0;i<4;i++){
    const z=788.75+i*.59;box(wood,118.075,3.62,z,.045,.73,.54);box(brass,118.04,3.89,z,.055,.033,.21);
    kit.cyl(i%2?green:linen,.054,.14,118.64,4.92,z);
  }
  box(wood,118.64,4.81,789.64,.43,.08,2.38);
  box(iron,118.42,4.109,789.03,.52,.02,.6);box(dark,118.42,4.122,789.03,.45,.009,.53);
  kit.cyl(brass,.018,.29,118.735,4.25,789.03);box(brass,118.64,4.39,789.03,.2,.034,.034);
  box(iron,118.42,4.13,790.33,.61,.06,.7);
  oval(red,118.42,4.29,790.33,.17,.15,.17);kit.cyl(iron,.08,.05,118.42,4.44,790.33);
  kit.put(iron,new T.TorusGeometry(.133,.016,6,16),118.42,4.45,790.33);
  kit.cyl(wood,.38,.084,117.36,3.87,790.62);kit.cyl(dark,.09,.69,117.36,3.5,790.62);wall(117.36,790.62,.6,.6);
  kit.cyl(linen,.049,.107,117.32,3.967,790.69);
  kit.put(linen,new T.TorusGeometry(.036,.009,6,12),117.375,3.967,790.69);
  box(red,117.45,3.936,790.5,.23,.04,.17,.27);
  for(const x of [116.9,117.1]){box(dark,x,3.23,788.29,.145,.16,.33);kit.cyl(rock,.079,.32,x,3.36,788.37)}
  for(let j=0;j<7;j++)box(wood,137.36+j*.48,2.679,790,.467,.025,1.86);
  for(let j=0;j<9;j++){
    const x=99+rand()*10,z=828+rand()*5;
    kit.put(wood,new T.CylinderGeometry(.098,.15,1.73,9).rotateZ(1.54),x,G(x,z)+.09,z,rand()*3);
  }
  for(let j=0;j<350;j++){
    const x=102+rand()*37,z=773+rand()*36;
    if((x>111&&x<131&&z>782&&z<795)||G(x,z)<2.49)continue;
    const y=G(x,z);
    kit.put(j%3?soil:wood,new T.CircleGeometry(.052+rand()*.05,5).scale(1,.43,1),x,y+.046,z,rand()*6,-1.52);
    if(j%5===0)for(let k=0;k<5;k++)kit.put(green,new T.ConeGeometry(.051,.53,4),x+.1*Math.sin(k*1.26),y+.12,z+.1*Math.cos(k*1.26),k*1.26,.75);
  }
  kit.add(root);
  const tent=new T.Group();root.add(tent);tent.position.set(128,2.35,785);
  const canvas=new T.MeshStandardMaterial({color:0xc38b3b,roughness:0.85,side:T.DoubleSide});
  for(const s of [-1,1]){
    const panel=mesh(new T.BoxGeometry(0.04,1.74,2.68),canvas,s*0.53,0.69,0,tent);
    panel.rotation.z=s*0.655;
    mesh(new T.CylinderGeometry(0.025,0.025,1.42,8),dark,0,0.71,s*1.27,tent);
    mesh(new T.BoxGeometry(0.55,0.12,1.87),red,0.36*s,0.09,0,tent);
  }
  const roll=new T.Group();root.add(roll);
  roll.position.set(128,2.54,784.6);
  mesh(new T.CylinderGeometry(0.19,0.19,1.05,14),canvas,0,0,0,roll).rotation.z=Math.PI/2;
  for(const s of [-1,1])mesh(new T.CylinderGeometry(0.2,0.2,0.06,14),dark,s*0.3,0,0,roll).rotation.z=Math.PI/2;
  const back=new T.BufferGeometry();
  back.setAttribute('position',new T.Float32BufferAttribute([-1.06,0,0,1.06,0,0,0,1.39,0],3));
  back.computeVertexNormals();mesh(back,canvas,0,0,1.3,tent);
  mesh(new T.BoxGeometry(2.1,0.04,2.6),dark,0,0.02,0,tent);
  // Feathered sprites for firelight, morning mist and drifting seed.
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'white');grad.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  const soft=new T.CanvasTexture(c);
  function glow(x,y,z,color,opacity,w,h,add=false){
    const m=new T.SpriteMaterial({color,map:soft,opacity,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending});
    const s=new T.Sprite(m);s.scale.set(w,h,1);s.position.set(x,y,z);root.add(s);return s;
  }
  for(const [x,y,z,w,d] of [[113.91,3.155,791.56,2.25,3.35],[117.8,3.155,787.15,2.4,1.15],[117.36,3.155,790.62,1.3,1.2],[118.28,3.155,789.64,1.65,3.4],[125,2.367,785.9,3,1.2]]){
    const shadow=mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:soft,color:0x1c110a,transparent:true,opacity:.61,depthWrite:false}),x,y,z);
    shadow.rotation.x=-Math.PI/2;
  }
  const fires=[camp,hearth].map(([x,y,z])=>{
    const group=new T.Group();root.add(group);group.position.set(x,y+0.13,z);
    for(let i=0;i<5;i++){
      const flame=mesh(new T.ConeGeometry(0.11,0.5,7).translate(0,0.25,0),new T.MeshBasicMaterial({color:i%2?0xffd866:0xff6b18}),0.125*(i-2),0,0.07*Math.sin(i),group);
      flame.rotation.z=(i-2)*0.16;
    }
    return {x,z,lit:false,group,halo:glow(x,y+0.45,z,0xff8a24,0.6,2.5,2.1,true)};
  });
  for(const s of [-1,1])glow(116+s*2.75,4.94,785.72,0xffb44a,0.48,1.1,1.35,true);
  const shoal=new T.InstancedMesh(new T.SphereGeometry(1,10,6).scale(.078,.092,.24),shopStd(0x656344,.15,.54),8);
  const pose=new T.Object3D();shoal.frustumCulled=false;root.add(shoal);
  const spray=Array.from({length:4},()=>glow(146,3.2,798.8,0xd9f1ee,.24,1,1));
  const ember=new T.InstancedMesh(new T.SphereGeometry(.014,4,3),lamp,20);
  ember.frustumCulled=false;root.add(ember);
  const heat=fires.map(f=>{
    const light=new T.PointLight(0xff963e,0,5.2,2);
    light.position.copy(f.group.position);light.position.y+=.48;light.position.z-=.34;
    // Keep global island shader permutations unchanged.
    if(typeof beginRetreat==='function')root.add(light);
    const pool=mesh(new T.PlaneGeometry(3.1,3.1),new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:0xff8025}),f.x,f.group.position.y-.121,f.z-.4);
    pool.rotation.x=-Math.PI/2;
    return {light,pool};
  });
  function detail(t){
    wave.offset.set(.028*t+.02*Math.sin(t*.37),-.095*t);
    lake.bumpScale=.036+.011*Math.sin(t*.52);
    const pondNear=Math.hypot(camera.position.x-146,camera.position.z-790)<34;
    shoal.visible=pondNear;
    if(pondNear){
      for(let j=0;j<8;j++){
        const a=t*(.19+.021*j)+j*2.4,r=1+j*.42;
        pose.position.set(146+r*Math.sin(a),2.08+.121*Math.sin(2*a),790+.66*r*Math.cos(a));
        pose.rotation.set(0,Math.atan2(Math.cos(a),-.66*Math.sin(a))+.15*Math.sin(t*8+j),0);
        pose.updateMatrix();shoal.setMatrixAt(j,pose.matrix);
      }
      shoal.instanceMatrix.needsUpdate=true;
    }
    spray.forEach((s,j)=>{
      s.visible=pondNear;if(!pondNear)return;
      const u=(t*.76+j*.25)%1;s.position.set(cedarX(799)+Math.sin(j*4)*.66,cedarLevel(799)+u*.81,799-u*.58);
      s.scale.setScalar(.44+u*1.25);s.material.opacity=.42*(1-u);
    });
    let n=0;
    fires.forEach((f,j)=>{
      const {light,pool}=heat[j];pool.visible=f.lit;light.intensity=f.lit?4.6+.68*Math.sin(t*9):0;
      if(!f.lit)return;
      pool.material.opacity=.32+.05*Math.sin(t*9);
      for(let i=0;i<10;i++){
        const u=(t*(.54+i*.024)+i*.37)%1;
        pose.position.copy(f.group.position);pose.position.x+=Math.sin(i*3+t)*(.14+u*.08);
        pose.position.y+=u*.94;pose.position.z+=.1*Math.cos(i+t);
        pose.scale.setScalar(1-u);pose.updateMatrix();ember.setMatrixAt(n++,pose.matrix);
      }
    });
    pose.scale.setScalar(1);ember.visible=n>0;ember.count=n;if(n)ember.instanceMatrix.needsUpdate=true;
  }
  const smoke=Array.from({length:6},()=>glow(116,8,792.86,0x999993,0,1,1));
  const mist=Array.from({length:7},(_,i)=>glow(142+rand()*10,2.85+rand()*0.4,786+rand()*8,0xcddbd6,0,10,1.9));
  const dust=new T.BufferGeometry(),pts=new Float32Array(180*3);
  for(let i=0;i<pts.length;i+=3){pts[i]=105+rand()*49;pts[i+2]=780+rand()*32;pts[i+1]=G(pts[i],pts[i+2])+rand()*4}
  dust.setAttribute('position',new T.BufferAttribute(pts,3));
  const pollen=new T.Points(dust,new T.PointsMaterial({size:0.072,map:soft,transparent:true,depthWrite:false,color:0xffebaf}));root.add(pollen);
  const foam=new T.InstancedMesh(new T.SphereGeometry(1,5,3),new T.MeshBasicMaterial({color:0xc3dcd9,transparent:true,opacity:0.46,depthWrite:false}),76);
  root.add(foam);foam.frustumCulled=false;
  const matrix=new T.Matrix4(),streak=new T.Vector3();
  function flow(t){
    for(let i=0;i<foam.count;i++){
      const fall=i>37,z=fall?800-(i*0.31+t*1.75)%1.2:815-(i*1.51+t*1.25)%20;
      const x=cedarX(z)+Math.sin(i*56)*0.77;
      matrix.makeRotationX(fall?-1.05:-0.18);
      matrix.scale(streak.set(0.025,0.016,fall?0.24:0.14));
      matrix.setPosition(x,cedarLevel(z)+0.025,z);foam.setMatrixAt(i,matrix);
    }
    foam.instanceMatrix.needsUpdate=true;
  }
  // A pair of cottontails. Pause and listen before hopping away in short bounds.
  function rabbit(x,z){
    const g=new T.Group();root.add(g);g.position.set(x,G(x,z),z);
    const fur=new T.MeshStandardMaterial({color:0x80624a,roughness:1});
    const part=(a,b,d,w,h,l,m=fur)=>mesh(new T.SphereGeometry(1,10,8).scale(w,h,l),m,a,b,d,g);
    part(0,0.19,0,0.145,0.175,0.24);part(0,0.34,0.19,0.12,0.123,0.13);
    part(0,0.2,-0.23,0.061,0.06,0.072,new T.MeshStandardMaterial({color:0xe8ddc9}));
    for(const s of [-1,1]){
      part(s*0.061,0.528,0.14,0.034,0.16,0.047).rotation.set(-0.25,0,-0.19*s);
      part(s*0.096,0.363,0.25,0.016,0.018,0.016,dark);
      part(s*0.104,0.116,-0.083,0.075,0.108,0.13);
      part(s*0.068,0.06,0.14,0.033,0.066,0.081);
    }
    let phase=0,wait=0;
    return dt=>{
      const p=g.position,d=Math.hypot(wk.x-p.x,wk.z-p.z);g.visible=camera.position.distanceTo(p)<32;
      if(!g.visible)return;g.children[1].rotation.x=.1*Math.sin(time*3);
      if(!phase){
        if((wait-=dt)>0&&d>3)return;
        if(d<4)g.rotation.y=Math.atan2(p.x-wk.x,p.z-wk.z);
        else if(Math.hypot(x-p.x,z-p.z)>5)g.rotation.y=Math.atan2(x-p.x,z-p.z);
        else g.rotation.y+=rand()*3-1.5;
        phase=0.001;
      }
      const step=Math.min(1-phase,dt*2.9);
      phase+=step;p.x+=Math.sin(g.rotation.y)*step*0.78;p.z+=Math.cos(g.rotation.y)*step*0.78;
      p.y=G(p.x,p.z)+0.21*Math.sin(Math.PI*phase);
      if(phase>=1){phase=0;wait=d<4?0.03:1+rand()*5}
    };
  }
  const hares=[rabbit(111,783),rabbit(132,797)];
  // The line has no timer to beat. A fish stays until you reel it in.
  const tackle=new T.Group();root.add(tackle);tackle.position.set(140,2.68,790);
  const rod=mesh(new T.CylinderGeometry(0.006,0.021,2.6,8),dark,1.33,1.49,0.24,tackle);
  rod.rotation.z=-1.07;
  const float=mesh(new T.SphereGeometry(0.074,12,8),red,5,-0.22,0.24,tackle);
  const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(2.47,2.11,0.24),new T.Vector3(5,-0.22,0.24)]),new T.LineBasicMaterial({color:0xd0d8c7,transparent:true,opacity:0.58}));
  tackle.add(line);
  const ripple=mesh(new T.RingGeometry(0.95,1,36),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0xd9efed}),5,-0.23,0.24,tackle);
  ripple.rotation.x=-Math.PI/2;
  let cast=null,time=0,soundT=0,callT=0;
  const docked=()=>bar.seat?.sp.kind==='dock'&&wk.sit;
  function seated(){
    if(!docked())return null;
    if(!cast)return {lbl:'Cast line',run(){cast={start:time,bite:time+6+rand()*12};toast('Watch the float. Walk to stand up.')}};
    return {lbl:time>=cast.bite?'Reel & release':'Reel in',run(){
      if(time>=cast.bite)toast('You released a '+['bluegill','yellow perch','smallmouth bass'][Math.floor(rand()*3)]+'.','good');
      cast=null;
    }};
  }
  function fish(){
    if(!docked())cast=null;
    tackle.visible=!!cast;if(!cast)return;
    const bite=time>=cast.bite,e=(time*(bite?1.8:0.6))%1;
    const u=Math.min(1,(time-cast.start)*1.6);
    float.position.x=2.47+2.53*u;
    ripple.visible=u===1;
    rod.rotation.z=-1.07+.12*Math.sin(u*Math.PI)+(bite?.04*Math.sin(time*13):0);
    float.position.y=2.33*(1-u)+1.08*Math.sin(Math.PI*u)-0.22+Math.sin(time*3)*0.024-(bite?0.13*Math.sin(e*Math.PI):0);
    const a=line.geometry.attributes.position;a.setXYZ(0,1.33-1.3*Math.sin(rod.rotation.z),1.49+1.3*Math.cos(rod.rotation.z),.24);a.setXYZ(1,float.position.x,float.position.y,.24);a.needsUpdate=true;
    ripple.scale.setScalar(0.08+e*(bite?0.56:0.29));ripple.material.opacity=0.7*(1-e);
  }
  function sleep(){
    const mins=(420-dnMin(dn.t)+1440)%1440;
    dn.t+=(mins||1440)*60000;dnSave();dn.uiT=0;
    for(const f of fires)f.lit=false;
    toast('Morning at Cedar Creek · 7 AM');
  }
  function pitch(){town.tent=!town.tent;tent.visible=town.tent;roll.visible=!town.tent;town.sig++;toast(town.tent?'Tent up. Sleep at the open end.':'Tent packed.')}
  function sit(sp){barSitDown({sp,R:null})}
  function use(){
    if(wk.x<90||wk.x>160||wk.z<775||wk.z>840||wk.swim)return null;
    const near=(x,z,d)=>Math.hypot(wk.x-x,wk.z-z)<d;
    if(near(113.91,791.56,1.65))return {lbl:'Sleep to 7 AM',run:sleep};
    if(town.tent&&near(128,783.8,1.21))return {lbl:'Sleep to 7 AM',run:sleep};
    if(near(128,785,2.1))return {lbl:town.tent?'Pack tent':'Pitch tent',run:pitch};
    for(const f of fires)if(near(f.x,f.z,1.55))return {lbl:f.lit?'Put out fire':'Light fire',run(){f.lit=!f.lit}};
    for(const sp of seats)if(near(sp.x,sp.z,1.32)&&Math.abs(wk.y-sp.y)<1.1)
      return {lbl:sp.kind==='dock'?'Sit & fish':'Sit on '+sp.kind,run:()=>sit(sp)};
    return null;
  }
  $('#cedarGo').onclick=()=>{
    showMenu(false);if(bench.on||pbS.hold)return;
    if(wk.sit)barStand();tpSet({x:116,z:781});tpGo('foot',true);wk.yaw=wk.view=0;
    toast('Cedar Creek · Cabin ahead. Follow the gold markers right for camp and fishing.','',6000);
  };
  $('#cedarSit').onclick=()=>{
    showMenu(false);
    if(wk.sit){barStand();return}
    if(!ctxFoot()||wk.swim||!wk.ground||pbS.hold)return toast('Stand on dry ground with empty hands.');
    const sp=seats.find(s=>Math.hypot(s.x-wk.x,s.z-wk.z)<1.2);
    sit(sp||{x:wk.x,y:wk.y-0.42,z:wk.z,yaw:wk.yaw,sit:1,kind:'ground'});
  };
  function audio(dt){
    if(!snd?.ready||!snd.amb||!snd.noise||!actx||actx.state!=='running')return;
    callT-=dt;
    if((soundT-=dt)>0)return;
    soundT=0.42;
    const dist=(x,z)=>Math.hypot(camera.position.x-x,camera.position.z-z);
    if(dist(146,799)<45){
      const {out,t}=plsIceOut(146,799,0.36/(1+dist(146,799)*0.22));
      plsNoise(out,t,'bandpass',1400+rand()*260,1100,0.47,2,0.66);
      plsNoise(out,t,'lowpass',440,360,0.6,1.6,0.43);
    }
    for(const f of fires)if(f.lit&&dist(f.x,f.z)<12){
      const {out,t}=plsIceOut(f.x,f.z,0.24/(1+dist(f.x,f.z)*0.48));
      plsNoise(out,t,'lowpass',720,220,0.6,1.3,0.7);
      for(let i=0;i<3;i++)plsNoise(out,t+rand()*0.4,'highpass',1500,3600,1,0.026+rand()*0.07,rand()*0.65);
    }
    if(callT<=0&&dist(122,799)<47){
      callT=14+rand()*24;
      const night=townHour()<5||townHour()>=19;
      const {out,t}=plsIceOut(113+rand()*26,803+rand()*11,0.027);
      for(const k of [0,1,2]){
        const at=t+k*(night?0.5:0.16),len=night?0.39:0.11;
        const o=actx.createOscillator(),gain=sndGain(0,out);o.connect(gain);
        o.frequency.setValueAtTime(night?435:2700+k*140,at);
        o.frequency.exponentialRampToValueAtTime(night?336:2120,at+len);
        gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(0.6,at+len*0.21);
        gain.gain.exponentialRampToValueAtTime(0.001,at+len);o.start(at);o.stop(at+len);
      }
    }
  }
  function tick(dt){
    const inWoods=ctxFoot()&&wk.x>88&&wk.x<165&&wk.z>769&&wk.z<843;
    if(document.body.classList.contains('cedar-woods')!==inWoods)document.body.classList.toggle('cedar-woods',inWoods);
    if(!docked())cast=null;
    const p=camera.position;
    root.visible=Math.hypot(p.x-102,p.z-803)<165;
    if(!root.visible)return;
    if(!root.parent)scene.add(root);
    time+=dt;detail(time);
    const open=Math.hypot(wk.x-116,wk.z-787.7)<2.85;
    hinge.rotation.y=T.MathUtils.damp(hinge.rotation.y,open?1.58:0,9,dt);
    if(Math.abs(wk.z-787.7)<.9&&Math.abs(wk.x-116)<1)hinge.rotation.y=1.58;
    tent.visible=town.tent;roll.visible=!town.tent;fish();
    smoke.forEach((s,i)=>{
      s.visible=fires[1].lit;if(!s.visible)return;
      const u=(time*0.19+i/6)%1;
      s.position.set(116+u*u*2,8.1+u*3.4,792.86+0.25*Math.sin(time+u));
      s.scale.setScalar(0.52+u*2.1);s.material.opacity=(1-u)*0.35;
    });
    foam.visible=Math.hypot(p.x-146,p.z-799)<65;
    if(foam.visible)flow(time);
    for(const f of fires){
      f.group.visible=f.halo.visible=f.lit;
      if(f.lit){
        f.group.children.forEach((o,i)=>o.scale.y=0.82+0.26*Math.sin(time*9+i*4)+0.13*Math.cos(time*17+i));
        f.halo.material.opacity=0.52+0.08*Math.sin(9*time);
      }
    }
    const h=townHour(),fog=0.04+0.24*Math.max(0,1-Math.abs(h-6)/3)+weather.r*0.09;
    mist.forEach((s,i)=>{s.position.x=146+Math.sin(time*0.057+i)*5;s.material.opacity=fog});
    pollen.visible=weather.r<0.2&&h>6&&h<19&&seasonDay()>82&&seasonDay()<285;
    pollen.position.set(Math.sin(time*0.17)*1.6,Math.sin(time*0.29)*0.31,Math.cos(time*0.14)*1.3);
    for(const step of hares)step(Math.min(dt,0.1));
    audio(dt);
  }
  return {tick,use,seated};
})();
