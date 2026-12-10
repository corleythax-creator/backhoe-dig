// Corley's Island: the shop fronts of Main Street and the cross street, dressed (town detail items 109, 110, 117, 134).
// - 109 a window display behind each shop's glass that fits the shop (flowers at the florist, cakes at the bakery,
//   books, clothes, tools, groceries, gifts, bottles), drawn in the town's glass shader as a picture standing 45 cm
//   behind the pane, seen in depth as you walk past (no extra draw: farrooms.js's glass, its vFrW/vFrN). Which display a
//   pane shows comes from a small table along each street front (SF.map: kind, the sidewalk's height, open), filled
//   from the shops' buildings as the town loads (bf.lots, by name and front door).
// - 134 a display is lit like the shop: bright while it is open (roomlights.js B.bizK), a dim night light when shut.
// - 110 a blade sign hung out over the walk at one end of most fronts, the shop's name painted down both faces, on an
//   iron bracket: every one in one mesh with the sign boards' own material (famSignMat), one draw.
// - 117 the shops set things out on the sidewalk while they are open (crates of produce, flower buckets, a clothes
//   rack, a book cart, a chalkboard, a wheelbarrow), laid through PROP_EXTRA by isle.js isleLay and taken in through
//   PROP_AWAY when the shop is shut, as the café tables are.
// Only how it looks: nothing is saved. Graphics: the displays need Rooms behind far windows on (farRooms, off on Low).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const SF={shops:null,n:-1,map:null,atlas:null,blades:null,bladeN:0,relay:0,spill:[],t:0,U:{uSw:{value:new THREE.Vector4(30,45,MST.cz,1)},uSwMap:{value:null},uSwAtlas:{value:null}}};
// a shop's name to what it shows and sets out: display 1 flowers, 2 bakery and café, 3 books, 4 clothes, 5 tools and
// outdoors, 6 groceries, 7 gifts, toys and sweets, 8 bottles; spill is PROPS kinds set out in front
const SF_KIND={'Wildflower':[1,['flowerbkt','flowerbkt']],'Lakeside Bakery':[2,['aframe']],'Pine & Anchor':[2,['aframe']],'Main St. Diner':[2,['aframe']],
  'Mountain Coffee':[2,['aframe']],'Lakeside Pizza':[2,['aframe']],'Village Deli':[2,['aframe']],'Harbor Books':[3,['bookcart']],'Ridge Outfitters':[4,['salerack']],
  'Quilt Barn':[4,['salerack']],'Hometown Hardware':[5,['barrow']],'Tackle & Trail':[5,['aframe']],'Bike & Paddle':[5,[]],'Lakeside Guns':[5,[]],
  'Corner Market':[6,['produce','produce']],'Ice House':[6,[]],'Toy Chest':[7,['aframe']],'The Sweet Shop':[7,['aframe']],'Antiques':[7,['bench']],
  'Gallery on Main':[7,['aframe']],'Shoreline Gifts':[4,['salerack']],'Lakeside Pharmacy':[8,[]],'Copper Kettle':[8,['aframe']],'The Rusty Anchor':[8,['aframe']],'Salt & Line':[2,['aframe']]};
// where each shop's front is: its building's front door (bf.lots, the doors forgetown.js lays: holiday.js holDoors
// and holFront), out (nx, nz) and along (ax) its front, the shop by the building's name. Worked out again as more of
// the town loads. The display table: rows 0 and 1 Main Street's west and east fronts by z (0.75 m a texel), rows 2 and 3
// the cross street's north and south fronts by x (1.1 m a texel), 8 m each side of the door
// (keyed by the town's lots and its outside doors together: a building's doors come in after its lot, and a list made
// between the two had the shop and no door, so nothing was laid at it)
function sfShops(){let n=typeof bf==='object'&&bf.lots?bf.lots.length:0;if(n&&typeof RM_DOORS!=='undefined'){let e=0;for(const d of RM_DOORS)if(d.ext&&d.lot)e++;n=n*1000+e}
  if(SF.shops&&SF.n===n)return SF.shops;SF.n=n;const out=[];
  if(!n||typeof holDoors!=='function')return SF.shops=out;const by=holDoors();
  for(const [L,ds] of by){const sh=MAIN_SHOPS.findIndex(m=>m[0]===L.name);if(sh<0||L.area==='homes')continue;const d=holFront(L,ds),nx=d.ox,nz=d.oz;
    const main=L.area==='main'&&Math.abs(nx)>0.7,cross=L.area==='cross'&&Math.abs(nz)>0.7,row=main?(d.x<0?0:1):cross?(d.z<MST.cz?2:3):-1;
    const k=SF_KIND[L.name]||[0,[]];out.push({i:sh,name:L.name,kind:k[0],spill:k[1],nx,nz,fx:d.x,fz:d.z,w:main?16:cross?18:8,row,main,B:L.b||null,y:d.y,hw:d.hw,side:(sh%2?1:-1)})}
  return SF.shops=out}
function sfMapBuild(){const W=256,D=new Float32Array(W*4*4);for(const f of sfShops()){if(f.row<0||!Number.isFinite(f.y))continue;f.t0=null;const hs=Math.sin(f.fx*12.9898+f.fz*78.233)*43758.5453,hh=0.02+0.98*(hs-Math.floor(hs));
    const c=f.main?f.fz:f.fx,a0=f.main?(c-f.w/2-556)/0.75:(c-f.w/2+140)/1.1,a1=f.main?(c+f.w/2-556)/0.75:(c+f.w/2+140)/1.1;
    for(let t=Math.max(0,Math.floor(a0));t<=Math.min(W-1,Math.ceil(a1));t++){const o=(f.row*W+t)*4;D[o]=f.kind;D[o+1]=f.y;D[o+2]=1;D[o+3]=hh;f.t0=f.t0??t;f.t1=t}}
  if(SF.map){SF.map.image.data.set(D);SF.map.needsUpdate=true;return}const T=new THREE.DataTexture(D,W,4,THREE.RGBAFormat,THREE.FloatType);T.magFilter=T.minFilter=THREE.NearestFilter;T.needsUpdate=true;SF.map=T;SF.U.uSwMap.value=T}
// the eight displays, painted once into one picture: 4 across, 2 down, each 2.4 m wide and 1.8 m tall behind the glass
function sfAtlas(){const TW=512,TH=384,cv=document.createElement('canvas');cv.width=TW*4;cv.height=TH*2;const g=cv.getContext('2d');let sd=11;
  const R=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},pick=a=>a[(R()*a.length)|0];
  const ell=(x,y,rx,ry,c,a)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,a||0,0,6.283);g.fill()},rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const bed=(x0,y0,c)=>{rect(x0,y0+TH-46,TW,46,c);rect(x0,y0+TH-46,TW,5,'rgba(255,255,255,0.18)')};
  const shelf=(x0,y,c)=>{rect(x0+20,y,TW-40,8,c);rect(x0+20,y+8,TW-40,4,'rgba(0,0,0,0.35)')};
  const paint=[
    // 1 flowers: buckets of blooms on two steps, a fern
    (x0,y0)=>{bed(x0,y0,'#5a4030');rect(x0+40,y0+TH-130,TW-80,84,'#6a4a32');for(let i=0;i<9;i++){const bx=x0+50+i*50+(i%2)*8,by=y0+TH-(i%2?132:52);
        rect(bx-18,by-46,36,46,'#9aa0a4');rect(bx-18,by-46,36,6,'#c0c6ca');for(let k=0;k<22;k++)ell(bx+(R()-0.5)*60,by-60-R()*70,9+R()*7,8+R()*6,pick(['#d8304a','#f2d040','#f4f0ea','#b04aa0','#f08a30','#e86a8a','#6a2a8a']))
        for(let k=0;k<10;k++)ell(bx+(R()-0.5)*56,by-50-R()*50,10,4,'#3f7a32',R()*3)}},
    // 2 bakery and café: cake stands, loaves in baskets, a tiered stand of cupcakes, a chalk menu
    (x0,y0)=>{bed(x0,y0,'#e8dcc4');for(const [cx,h] of [[100,150],[260,110],[410,170]]){const by=y0+TH-46;rect(x0+cx-6,by-h,12,h,'#d8d0c0');ell(x0+cx,by-h,60,10,'#f2ece0');
        ell(x0+cx,by-h-28,46,30,pick(['#f4e0e8','#7a4a2a','#f2e4c0','#e8b0b8']));rect(x0+cx-46,by-h-30,92,28,pick(['#f4e0e8','#6a3a22','#f6ead0']));ell(x0+cx,by-h-58,46,10,'#fff8f0');
        for(let k=0;k<5;k++)ell(x0+cx-30+k*15,by-h-66,6,6,'#c8202a')}
      for(let i=0;i<5;i++){const bx=x0+60+i*95,by=y0+TH-50;ell(bx,by-14,40,16,'#8a5a2a');ell(bx,by-24,32,14,'#c8904a');rect(bx-30,by-26,60,4,'#6a3a1a')}
      rect(x0+TW-130,y0+60,90,120,'#1e2622');rect(x0+TW-126,y0+64,82,112,'#26302a');g.fillStyle='#f0ece0';g.font='700 20px Georgia,serif';g.fillText('Today',x0+TW-118,y0+92);
      for(let k=0;k<4;k++)rect(x0+TW-118,y0+106+k*16,50+R()*20,3,'#d8d4c8')},
    // 3 books: a stepped riser of books face out, stacks, a little lamp
    (x0,y0)=>{bed(x0,y0,'#3a2a22');for(let r=0;r<3;r++){const y=y0+TH-46-r*80;shelf(x0,y,'#6a4a2c');let x=x0+30+r*14;
        while(x<x0+TW-60){const w=46+R()*18,h=62+R()*14;rect(x,y-h,w,h,pick(['#7a2a22','#1f3a5f','#2f4a3a','#b8922a','#5a2a4a','#d8d0b8','#e0a030','#2a5f9a']));
          rect(x+6,y-h+12,w-12,6,'rgba(255,255,255,0.6)');rect(x+6,y-h+24,w-20,4,'rgba(255,255,255,0.4)');x+=w+10+R()*12}}
      for(let i=0;i<9;i++)rect(x0+TW-110,y0+TH-56-i*12,70+R()*10,11,pick(['#7a2a22','#1f3a5f','#2f4a3a','#d8d0b8']))},
    // 4 clothes: two dress forms, a folded stack, a hat on a stand
    (x0,y0)=>{bed(x0,y0,'#d8d0c4');for(const [cx,c] of [[140,pick(['#2f4a6a','#8a2a3a','#3f6a4a'])],[340,pick(['#c8a060','#5a5a6a','#a04a2a'])]]){const by=y0+TH-46;
        rect(x0+cx-4,by-110,8,110,'#2a2a2a');ell(x0+cx,by-6,40,8,'#2a2a2a');g.fillStyle=c;g.beginPath();g.moveTo(x0+cx-44,by-290);g.lineTo(x0+cx+44,by-290);
        g.lineTo(x0+cx+60,by-120);g.lineTo(x0+cx-60,by-120);g.closePath();g.fill();ell(x0+cx,by-296,34,14,c);ell(x0+cx,by-318,10,14,'#d8c8b0');rect(x0+cx-46,by-210,92,10,'rgba(0,0,0,0.2)')}
      for(let k=0;k<6;k++)rect(x0+230,y0+TH-60-k*14,70,13,pick(['#e8e0d0','#4a6a8a','#8a3a3a','#3a5a3a']));ell(x0+460,y0+TH-210,40,14,'#6a4a2a');rect(x0+438,y0+TH-238,44,28,'#6a4a2a');rect(x0+457,y0+TH-196,6,150,'#2a2a2a')},
    // 5 tools and outdoors: a pyramid of paint cans, tools on a pegboard, a canoe paddle, a cooler
    (x0,y0)=>{bed(x0,y0,'#6a6660');rect(x0+40,y0+40,TW-80,170,'#b89a6a');for(let i=0;i<40;i++)ell(x0+50+(i%10)*42,y0+52+((i/10)|0)*40,2,2,'#6a5232');
      for(const [x,y,w,h,c] of [[80,60,14,110,'#c8202a'],[130,70,70,12,'#4a4a4a'],[230,60,12,90,'#e0a020'],[270,90,90,14,'#2a5f9a'],[390,60,10,130,'#8a5a2a']])rect(x0+x,y0+y,w,h,c);
      for(let r=0;r<4;r++)for(let i=0;i<4-r;i++){const cx=x0+80+i*58+r*29,cy=y0+TH-46-r*44;rect(cx-24,cy-42,48,42,pick(['#d8d4cc','#c8202a','#2a5f9a','#e0c040']));rect(cx-24,cy-42,48,6,'#9aa0a4');rect(cx-16,cy-30,32,14,'#f4f0e8')}
      rect(x0+340,y0+TH-110,130,64,'#c8302a');rect(x0+340,y0+TH-110,130,12,'#f0f0ea')},
    // 6 groceries: crates of fruit and vegetables, jars on a shelf
    (x0,y0)=>{bed(x0,y0,'#7a5a3a');shelf(x0,y0+120,'#8a6a44');for(let i=0;i<12;i++)rect(x0+40+i*36,y0+88,24,32,pick(['#c8402a','#e0a020','#6a8a2a','#8a2a4a']));
      for(let i=0;i<4;i++){const bx=x0+30+i*118,by=y0+TH-46,c=pick(['#c8302a','#3f8a2a','#e8a020','#d86a1e','#7a2a5a','#e0c840']);rect(bx,by-70,100,70,'#a8865a');rect(bx,by-74,100,6,'#c8a070');
        for(let k=0;k<16;k++)ell(bx+12+(k%6)*15+(R()-0.5)*5,by-80-((k/6)|0)*12,9,9,c)}},
    // 7 gifts, toys and sweets: wrapped boxes, a bear, jars of candy, a toy boat
    (x0,y0)=>{bed(x0,y0,'#8a2a3a');for(let i=0;i<7;i++){const w=50+R()*40,h=40+R()*50,x=x0+30+i*66,y=y0+TH-46-h;const c=pick(['#2a5f9a','#e0c040','#c8202a','#3f8a4a','#f0e8f0','#8a4aa0']);
        rect(x,y,w,h,c);rect(x+w/2-4,y,8,h,'#f4f0e8');rect(x,y+h/2-4,w,8,'#f4f0e8')}
      ell(x0+130,y0+130,40,46,'#9a6a3a');ell(x0+130,y0+70,30,28,'#9a6a3a');ell(x0+108,y0+48,10,10,'#9a6a3a');ell(x0+152,y0+48,10,10,'#9a6a3a');ell(x0+130,y0+80,10,7,'#d8b88a');
      for(let i=0;i<4;i++){const cx=x0+260+i*56,cy=y0+170;rect(cx-20,cy-60,40,60,'rgba(220,235,240,0.55)');for(let k=0;k<12;k++)ell(cx-12+(k%4)*8,cy-8-((k/4)|0)*14,5,5,pick(['#e8304a','#f2d040','#3fa04a','#f08ac0','#4a8ae0']));rect(cx-22,cy-66,44,8,'#c8a040')}},
    // 8 bottles: three shelves of bottles in a lit cabinet
    (x0,y0)=>{bed(x0,y0,'#2a2220');rect(x0+30,y0+30,TW-60,TH-80,'rgba(60,40,30,0.85)');for(let r=0;r<3;r++){const y=y0+120+r*86;shelf(x0,y,'#8a6a44');
        for(let i=0;i<14;i++){const x=x0+46+i*30,h=40+R()*28,c=pick(['#2a4a2a','#5a2a1a','#c8a040','#e8e0d0','#3a5a8a','#7a1a2a']);rect(x,y-h,16,h,c);rect(x+5,y-h-16,6,16,c);rect(x+2,y-h+12,12,14,'#f0e8d0')}}}];
  paint.forEach((f,k)=>f((k%4)*TW,((k/4)|0)*TH));
  // the finish, so the flat painting reads as things lit in a window and not as a drawing: edges softened and colours
  // calmed (blurred, less saturated copy laid back over), each object's lower half in its own shade, two warm pools from
  // the display lights above with the corners falling off, a fine grain
  const cp=document.createElement('canvas');cp.width=cv.width;cp.height=cv.height;const h=cp.getContext('2d');h.filter='blur(1.4px) saturate(0.78) contrast(0.92)';h.drawImage(cv,0,0);
  g.clearRect(0,0,cv.width,cv.height);g.drawImage(cp,0,0);
  for(let k=0;k<8;k++){const x0=(k%4)*TW,y0=((k/4)|0)*TH;g.save();g.beginPath();g.rect(x0,y0,TW,TH);g.clip();g.globalCompositeOperation='source-atop';
    const v=g.createLinearGradient(0,y0,0,y0+TH);v.addColorStop(0,'rgba(0,0,0,0.38)');v.addColorStop(0.35,'rgba(0,0,0,0.05)');v.addColorStop(0.85,'rgba(0,0,0,0.12)');v.addColorStop(1,'rgba(0,0,0,0.45)');g.fillStyle=v;g.fillRect(x0,y0,TW,TH);
    for(const cx of [0.3,0.72]){const r=g.createRadialGradient(x0+TW*cx,y0+TH*0.25,10,x0+TW*cx,y0+TH*0.45,TW*0.42);r.addColorStop(0,'rgba(255,226,180,0.22)');r.addColorStop(1,'rgba(255,226,180,0)');g.fillStyle=r;g.fillRect(x0,y0,TW,TH)}
    const e=g.createRadialGradient(x0+TW/2,y0+TH*0.55,TW*0.25,x0+TW/2,y0+TH*0.55,TW*0.7);e.addColorStop(0,'rgba(0,0,0,0)');e.addColorStop(1,'rgba(0,0,0,0.42)');g.fillStyle=e;g.fillRect(x0,y0,TW,TH);
    for(let i=0;i<5000;i++){g.fillStyle=R()<0.5?'rgba(0,0,0,0.07)':'rgba(255,255,255,0.05)';g.fillRect(x0+R()*TW,y0+R()*TH,1.5,1.5)}
    g.restore()}
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;SF.atlas=t;SF.U.uSwAtlas.value=t}
// the display in the glass: the view's ray from the pane to a plane 45 cm behind it, along the ground floor of the
// two streets' fronts, fading out by 30 to 45 m (farrooms.js's rooms take over further off)
const SF_FS=`#ifdef BF_ROOMS
{vec3 sn=vFrN;sn.y=0.0;float sd=distance(vFrW,cameraPosition);
 if(uSw.w>0.5&&sd<uSw.y&&dot(sn,sn)>0.25){sn=normalize(sn);vec3 rd=normalize(vFrW-cameraPosition);if(dot(sn,rd)>0.0)sn=-sn;vec2 tc=vec2(-1.0);
  if(abs(sn.x)>0.85&&vFrW.z>556.0&&vFrW.z<724.5&&abs(vFrW.x)>5.0&&abs(vFrW.x)<11.0)tc=vec2((vFrW.z-556.0)/0.75+0.5,vFrW.x<0.0?0.5:1.5);
  else if(abs(sn.z)>0.85&&abs(vFrW.z-uSw.z)>5.0&&abs(vFrW.z-uSw.z)<13.0&&abs(vFrW.x)<140.0)tc=vec2((vFrW.x+140.0)/1.1+0.5,vFrW.z<uSw.z?2.5:3.5);
  if(tc.x>=0.0){vec4 sk=texture2D(uSwMap,tc/vec2(256.0,4.0));float kind=floor(sk.r+0.5),ys=vFrW.y-sk.g;
   // (112) upstairs: blinds pulled down to a different height on each floor of each building, a few left up; drawn on
   // the pane itself (a blind hangs just inside the glass), slats and a bottom rail, lit by the room or the day
   if(sk.a>0.0&&ys>3.2){float k=floor((ys-3.2)/3.1),yy=ys-3.2-3.1*k,hb=fract(sk.a*17.31+k*0.618),drop=hb<0.22?0.0:0.25+1.05*fract(hb*7.3);
    if(drop>0.0&&yy>2.15-drop){float sl=0.5+0.5*sin(yy*125.0),rail=smoothstep(0.035,0.0,abs(yy-(2.15-drop)-0.015));vec3 bc=fract(hb*3.7)<0.6?vec3(0.86,0.83,0.74):fract(hb*3.7)<0.85?vec3(0.9,0.9,0.88):vec3(0.32,0.4,0.34);
     bc*=(0.86+0.14*sl)*(1.0-0.5*rail);vec3 lit=bc*(uFrAmb*2.2+vec3(0.05)+uFrLit.y*vec3(1.0,0.8,0.6)*0.6);float ba=0.9*(1.0-smoothstep(uSw.x,uSw.y,sd)),fa=mix(diffuseColor.a,1.0,ba),fr=0.04+0.96*pow(1.0-abs(dot(rd,sn)),5.0);
     outgoingLight=(outgoingLight*diffuseColor.a+lit*(1.0-fr)*ba)/fa;diffuseColor.a=fa;}}
   if(kind>0.5){float cz=max(-dot(rd,sn),0.1);vec3 hp=vFrW+rd*(0.45/cz),st=vec3(sn.z,0.0,-sn.x);float u=dot(hp,st)/2.4,v=(hp.y-sk.g-0.3)/1.8;
    if(v>0.0&&v<1.0&&vFrW.y-sk.g<3.0){float col=mod(kind-1.0,4.0),row=floor((kind-1.0)/4.0);
     vec4 d=texture2D(uSwAtlas,vec2((col+fract(u))/4.0,1.0-(row+1.0-v)/2.0));float da=d.a*(1.0-smoothstep(uSw.x,uSw.y,sd));
     if(da>0.02){vec3 lit=d.rgb*(uFrAmb*2.6+vec3(0.05)+mix(0.12,1.0,sk.b)*uFrLit.y*vec3(1.0,0.82,0.62)*2.0+sk.b*vec3(0.06,0.05,0.04));
      float fr=0.04+0.96*pow(1.0-abs(dot(rd,sn)),5.0),fa=mix(diffuseColor.a,1.0,da);outgoingLight=(outgoingLight*diffuseColor.a+lit*(1.0-fr)*da)/fa;diffuseColor.a=fa;}}}}}}
#endif
`;
function swPatch(m){if(!m||m.userData.swP)return;m.userData.swP=true;const old=m.onBeforeCompile;
  m.onBeforeCompile=function(sh,r){if(old)old.call(this,sh,r);if(!sh.fragmentShader.includes('uniform vec4 uFr,uFrLit;'))return;Object.assign(sh.uniforms,SF.U);
    sh.fragmentShader=sh.fragmentShader.replace('uniform vec4 uFr,uFrLit;','uniform vec4 uFr,uFrLit,uSw;uniform sampler2D uSwMap,uSwAtlas;').replace('#include <opaque_fragment>',SF_FS+'#include <opaque_fragment>')};
  m.needsUpdate=true}
// every glass farrooms.js takes (the town's buildings' panes as they load) takes the display too
{const fr0=frPatch;frPatch=function(m){fr0(m);if(m&&m.userData.frP)swPatch(m)}}
// ---------- 110 blade signs ----------
// at the end of the front away from its middle door, under the porch roof (its bottom 2.06 m up), 0.75 m out from
// the wall: a 0.66 by 0.48 m board with the name on both faces, hung from an iron arm by two short rods
function sfBlades(){if(typeof famSignMat!=='function')return;const L=sfShops().filter(f=>(f.kind||f.main)&&[f.fx,f.fz,f.y,f.hw].every(Number.isFinite));if(!L.length)return;
  if(SF.blades){if(SF.bladeN===L.length)return;scene.remove(SF.blades);SF.blades.geometry.dispose();SF.blades.material.map.dispose();SF.blades.material.dispose();SF.blades=null}SF.bladeN=L.length;
  const n=L.length,R=2**Math.ceil(Math.log2(Math.ceil(n/4)+1)),cv=document.createElement('canvas');cv.width=1024;cv.height=R*192;const g=cv.getContext('2d');
  L.forEach((f,k)=>{const [nm,sub,bg,fg,serif]=MAIN_SHOPS[f.i];const words=nm.replace(/^The /,'').split(' ');const a=words.length>1?[words.slice(0,Math.ceil(words.length/2)).join(' '),words.slice(Math.ceil(words.length/2)).join(' ')]:[nm];
    famSignPaint(g,(k%4)*256,((k/4)|0)*192,256,192,bg,fg,serif,a.length>1?[[a[0],0.24,0.36,700],[a[1],0.24,0.66,700]]:[[a[0],0.3,0.5,700]],f.i*31+3)});
  // the iron: the last row's corner, painted dark
  const ir=[0,(R-1)*192];g.fillStyle='#202224';g.fillRect(ir[0]+0,ir[1]+150,64,42);
  const tex=new THREE.CanvasTexture(cv);tex.anisotropy=8;tex.colorSpace=THREE.SRGBColorSpace;const P=[],U=[],N=[],ui=[8/1024,1-((R-1)*192+170)/(R*192)];
  const quad=(a,b,c,d,uv,nrm)=>{P.push(...a,...b,...c,...a,...c,...d);U.push(...uv[0],...uv[1],...uv[2],...uv[0],...uv[2],...uv[3]);for(let i=0;i<6;i++)N.push(...nrm)};
  const box=(cx,cy,cz,hx,hy,hz,ax,az)=>{// an axis box in the front's frame: x along the front (ax), z out (az)
    const p=(x,y,z)=>[cx+ax[0]*x+az[0]*z,cy+y,cz+ax[1]*x+az[1]*z],u=[ui,ui,ui,ui];
    for(const [s,n] of [[1,az],[-1,[-az[0],-az[1]]]]){quad(p(-hx,-hy,s*hz),p(hx,-hy,s*hz),p(hx,hy,s*hz),p(-hx,hy,s*hz),u,[n[0],0,n[1]])}
    for(const [s,n] of [[1,ax],[-1,[-ax[0],-ax[1]]]]){quad(p(s*hx,-hy,-hz),p(s*hx,-hy,hz),p(s*hx,hy,hz),p(s*hx,hy,-hz),u,[n[0],0,n[1]])}
    quad(p(-hx,hy,-hz),p(hx,hy,-hz),p(hx,hy,hz),p(-hx,hy,hz),u,[0,1,0]);quad(p(-hx,-hy,hz),p(hx,-hy,hz),p(hx,-hy,-hz),p(-hx,-hy,-hz),u,[0,-1,0])};
  L.forEach((f,k)=>{const ax=[-f.nz,f.nx],az=[f.nx,f.nz],end=-f.side*(f.hw+0.75),bx=f.fx+ax[0]*end-f.nx*0.05,bz=f.fz+ax[1]*end-f.nz*0.05,y=f.y+2.3;
    const u0=(k%4)*0.25,v1=1-((k/4)|0)/R,v0=v1-1/R,c=[bx+az[0]*0.75,y,bz+az[1]*0.75],hw=0.33,hh=0.24;
    // the board: both faces read the right way round (one face's picture flipped across)
    const pt=(s,h,o)=>[c[0]+az[0]*s+ax[0]*o,c[1]+h,c[2]+az[1]*s+ax[1]*o];
    quad(pt(-hw,-hh,0.025),pt(hw,-hh,0.025),pt(hw,hh,0.025),pt(-hw,hh,0.025),[[u0,v0],[u0+0.25,v0],[u0+0.25,v1],[u0,v1]],[ax[0],0,ax[1]]);
    quad(pt(hw,-hh,-0.025),pt(-hw,-hh,-0.025),pt(-hw,hh,-0.025),pt(hw,hh,-0.025),[[u0,v0],[u0+0.25,v0],[u0+0.25,v1],[u0,v1]],[-ax[0],0,-ax[1]]);
    // its frame: a rim round the board, thinner than the board so the pictures stay outside it
    box(c[0],y,c[2],0.018,hh+0.02,hw+0.02,ax,az);
    // the arm out from the wall over the board, a bracket brace and the two rods
    box(bx+az[0]*0.6,y+hh+0.14,bz+az[1]*0.6,0.022,0.022,0.6,ax,az);box(bx+az[0]*0.18,y+hh-0.05,bz+az[1]*0.18,0.018,0.2,0.018,ax,az);
    for(const s of [-0.28,0.28])box(c[0]+az[0]*s,y+hh+0.07,c[2]+az[1]*s,0.008,0.07,0.008,ax,az)});
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
  geo.computeBoundingSphere();if(!Number.isFinite(geo.boundingSphere.radius))console.warn('sfBlades: a sign with no place');
  const m=new THREE.Mesh(geo,famSignMat(tex,{side:THREE.DoubleSide}));m.castShadow=true;m.receiveShadow=true;m.userData.sign=1;scene.add(m);SF.blades=m}
// ---------- 117 the sidewalk ----------
// each shop's things, 0.75 m out from its front, toward the end away from the door; turned to face the walk
function sfSpillLay(){const out=[],put=(t,x,z,yaw,o)=>{if(PROPS[t])out.push(Object.assign({t,x,z,yaw:yaw||0,s:1,c:0},o||{}))};
  for(const f of sfShops()){if(![f.fx,f.fz,f.hw].every(Number.isFinite))continue;const ax=[-f.nz,f.nx],face=Math.atan2(f.nx,f.nz),at=(a,o)=>[f.fx+ax[0]*a+f.nx*o,f.fz+ax[1]*a+f.nz*o];
    // (115) a mat at every shop's front door
    put('doormat',...at(0,0.36),face);
    // (117) what the shop sets out, beside the door, taken in when it shuts
    f.spill.forEach((t,j)=>{if(!PROPS[t])return;const P=PROPS[t],[x,z]=at(f.side*(f.hw+0.5+P.w/2+j*(P.w+0.3)),0.3+P.d/2);put(t,x,z,face+(t==='aframe'?Math.PI/2:0),{sf:f})});
    // (126, 128) clipped boxwoods either side of an office's door, a planter of flowers by a café's
    if(!f.kind&&f.name!=='Laundromat')for(const t of [-1,1])put('boxwood',...at(t*(f.hw+0.65),0.55),0);
    else if(f.kind===2)put('planter',...at(-f.side*(f.hw+0.9),0.3),face)}
  // (118) street-name signs on two corners of the crossroads, crossing signs at the mid-block crosswalks
  const X=MST.x+MST.curb+0.45,C0=MST.cz-MST.cw-MST.curb-0.45,C1=MST.cz+MST.cw+MST.curb+0.45;
  put('streetsign',X,C0,0);put('streetsign',-X,C1,Math.PI);
  for(const z of MST_XW.z){put('pedsign',X,z-2.4,Math.PI);put('pedsign',-X,z+2.4,0)}
  // (120) on Main Street's lamps (mainland.js: x ±4.42 at these z): a banner on the street side, and from May to
  // mid-October a hanging basket of flowers off the other side
  for(const s of [-1,1])for(const z of [584,606,628,672,694,716]){const x=s*4.42,y=baseHeight(x,z)+MST.top;
    put('lbanner',x,z,s>0?-Math.PI/2:Math.PI/2,{hy:y+2.75,band:'banner'});put('hbasket',x,z,(z%4<2)?0:Math.PI,{hy:y+2.85,band:'summer'})}
  // (122) the notice board by the post office
  const po=SF.shops.find(f=>f.name==='Post Office');if(po){const ax=[-po.nz,po.nx];put('notice',po.fx+ax[0]*-po.side*(po.hw+2.4)+po.nx*0.5,po.fz+ax[1]*-po.side*(po.hw+2.4)+po.nz*0.5,Math.atan2(po.nx,po.nz))}
  SF.spill=out;return out}
// what is up today: baskets from May to mid-October, banners but while the Christmas wreaths are on the lamps
function sfBand(){const d=typeof SEASON==='object'&&SEASON.d>=0?SEASON.d:180,h=typeof holNow==='function'?holNow():'';return (d>=121&&d<=288?'s':'')+(h==='xmas'?'':'b')}
function sfKey(){return SF.spill.length+':'+sfBand()}
function sfSpill(){const b=sfBand();return SF.spill.filter(a=>!a.band||(a.band==='summer'?b.includes('s'):b.includes('b')))}

// twice a second: the open/shut flags in the table (the displays' light) and what is taken in
function sfTick(dt){if((SF.t-=dt)>0)return;SF.t=0.5;if(typeof bf!=='object'||!bf.lots)return;
  if(!SF.atlas)sfAtlas();const n0=SF.n;sfShops();
  if(SF.n!==n0||!SF.map){sfMapBuild();sfBlades();SF.relay=2}
  // the sidewalk's things laid again a second after the town stops growing
  // (while the town is still coming in, at least every 6 s, so a long load doesn't keep it bare)
  SF.wait=(SF.wait||0)+0.5;if(SF.relay>0&&((SF.relay-=0.5)<=0||SF.wait>6)){SF.relay=0;SF.wait=0;sfSpillLay();if(typeof ISLE==='object')ISLE.built=null;if(typeof isleLay==='function')isleLay()}
  const D=SF.map.image.data,W=256;let ch=false;
  for(const f of SF.shops){if(!f.B){const L=bf.lots.find(L=>L.name===f.name&&L.b);if(L)f.B=L.b}if(f.t0==null)continue;const k=f.B&&f.B.bizK!=null?f.B.bizK:1;
    for(let t=f.t0;t<=f.t1;t++){const o=(f.row*W+t)*4+2;if(Math.abs(D[o]-k)>0.02){D[o]=k;ch=true}}}
  if(ch)SF.map.needsUpdate=true;
  SF.U.uSw.value.w=(TU.shopWin??1)>0?1:0;
  // (134) after dark the hanging signs catch the light of the shop fronts (a warm emissive on the one material: no new shader)
  if(SF.blades&&typeof FR_U==='object'){const k=Math.min(1,FR_U.uFrLit.value.y);SF.blades.material.emissive.setRGB(0.16*k,0.12*k,0.07*k)}}
// shut shops' things taken in (roomlights.js rlBizTick asks; the map editor shows them all)
function sfAway(away){for(const a of SF.spill){const B=a.sf&&a.sf.B;if(B&&B.bizW!=null&&B.bizW<0.5)away.push(a)}}
// ---------- 129 weeds in the cracks ----------
// grass and a few flowering weeds where the walk meets the curb and the shop fronts, in clumps and bare stretches: the
// lawn's own tuft shapes and material (scenery.js), so they sway, go to straw in winter and trample like the lawn; one
// instanced mesh per shape for the whole street (2 draws; left out of tuftLod's squares: the shader thins each by its own distance)
function sfWeeds(){if(typeof tuftMats==='undefined'||typeof TUFT_GQ==='undefined'||!TUFT_GQ[tuftQ])return;
  const h=(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x)},n=t=>Math.sin(t*0.21)*0.5+Math.sin(t*0.077+1.3)*0.5,L=[[],[]];
  const near=(v,A,w)=>A.some(q=>Math.abs(v-q)<w),C0=MST.cz-MST.cw,C1=MST.cz+MST.cw;
  const line=(a0,a1,f,seed)=>{for(let t=a0;t<a1;t+=0.33){if(n(t+seed)<0.35||h(t,seed)<0.45)continue;const [x,z]=f(t+(h(seed,t)-0.5)*0.2);L[h(t,seed+3)<0.82?0:1].push([x,z,h(x,z)])}};
  for(const s of [-1,1]){const kerb=s*(MST.x+MST.curb+0.04),wall=s*(MST.x+MST.curb+MST.walk-0.06);
    for(const [a,b] of [[MST.z0+1,C0-MST.curb-0.3],[C1+MST.curb+0.3,MST.z1-1]]){
      line(a,b,t=>near(t,MST_XW.z,2.2)?[1e9,0]:[kerb,t],s*7);line(a,b,t=>[wall,t],s*13+2)}
    for(const zc of [C0-MST.curb-0.04,C1+MST.curb+0.04])line(MST.x+MST.curb+MST.walk,60,t=>near(s*t,MST_XW.x,2.2)?[1e9,0]:[s*t,zc],s*5+zc)}
  const o=new THREE.Object3D(),col=new THREE.Color(),GRN=[[0.36,0.5,0.24],[0.3,0.48,0.24]];
  L.forEach((P,k)=>{P=P.filter(p=>p[0]<1e8);if(!P.length)return;const G=TUFT_GQ[tuftQ][k],g=new THREE.BufferGeometry();
    for(const a of ['position','color','normal','aHead'])g.setAttribute(a,G.attributes[a]);g.setIndex(G.index);
    const A=new Float32Array(P.length*4);g.setAttribute('aTuft',new THREE.InstancedBufferAttribute(A,4));
    const im=new THREE.InstancedMesh(g,tuftMats[k],P.length);im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(P.length*3),3);im.receiveShadow=true;
    let sx=0,sz=0;P.forEach(([x,z,hh],i)=>{sx+=x;sz+=z;const s=0.35+0.35*hh;o.position.set(x,hAt(x,z)-0.01,z);o.rotation.set(0,hh*50,0);o.scale.set(s,s*(0.7+0.5*h(z,x)),s);o.updateMatrix();im.setMatrixAt(i,o.matrix);
      const c=GRN[k],v=0.8+0.3*h(x*2,z*2),dry=h(x*5,z*5)<0.4?0.55:0;col.setRGB((c[0]+(0.66-c[0])*dry)*v,(c[1]+(0.6-c[1])*dry)*v,(c[2]+(0.34-c[2])*dry)*v);im.setColorAt(i,col);
      const hd=k===1?[1,0.84,0.18]:null;A[i*4]=(i+0.5)/P.length;A[i*4+1]=hd?hd[0]:-1;A[i*4+2]=hd?hd[1]:0;A[i*4+3]=hd?hd[2]:0});
    im.geometry.computeBoundingSphere();Object.assign(im.userData,{cx:sx/P.length,cz:sz/P.length,n:P.length,k,weeds:1});
    (typeof tufts!=='undefined'?tufts:scene).add(im);SF.weeds=(SF.weeds||[]).concat(im)})}
document.addEventListener('DOMContentLoaded',sfWeeds);
// ---------- 123 a paper blown down the gutter ----------
// a few sheets (a flyer, a receipt, a paper bag) in Main Street's gutters that slide and tumble along with the day's
// wind (wind.js DWIND) when it blows, and lie still when it drops; litter.js's kind of material, one instanced draw
const SFP={im:null,P:[]};
function sfPaperMake(){const cv=document.createElement('canvas');cv.width=128;cv.height=64;const g=cv.getContext('2d');
  // three sheets side by side: a white flyer with print lines, a pale receipt, a brown bag folded flat
  g.fillStyle='#ecebe4';g.fillRect(4,6,36,52);g.fillStyle='#9a9890';for(let i=0;i<7;i++)g.fillRect(8,12+i*6,24+(i*7)%8,2);g.fillStyle='#c84a3a';g.fillRect(8,10,20,3);
  g.fillStyle='#f4f2ea';g.fillRect(50,4,22,56);g.fillStyle='#b0aea6';for(let i=0;i<10;i++)g.fillRect(53,9+i*5,14,1.5);
  g.fillStyle='#a8845a';g.fillRect(84,10,38,44);g.fillStyle='rgba(60,40,20,0.25)';g.fillRect(84,30,38,3);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  const m=new THREE.MeshLambertMaterial({map:t,alphaTest:0.5,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  const geo=new THREE.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);const uv=geo.attributes.uv;
  // every sheet shows the flyer (the picture's first third): one draw. Same material set-up as litter.js's patches
  // (instance colours too), so it shares their shader
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*0.33);
  const im=new THREE.InstancedMesh(geo,m,6);im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(18).fill(1),3);im.receiveShadow=true;im.frustumCulled=false;scene.add(im);SFP.im=im;
  for(let i=0;i<6;i++){const s=i%2?1:-1;SFP.P.push({s,z:MST.z0+10+i*27,y:0,a:i*1.3,r:0,sx:i%3===2?0.24:0.21,sz:i%3===2?0.28:0.3,v:0})}}
const sfpO=new THREE.Object3D();
function sfPaperTick(dt){if(typeof DWIND!=='object'||typeof MST!=='object')return;if(!SFP.im){if(typeof scene==='undefined')return;sfPaperMake()}
  const cz=camera.position.z,cx=camera.position.x;SFP.im.visible=Math.abs(cx)<60&&cz>MST.z0-60&&cz<MST.z1+60;if(!SFP.im.visible)return;
  const t=performance.now()/1000,w=DWIND.z*(DWIND.s||0),gust=0.5+0.5*Math.sin(t*0.7)*Math.sin(t*0.23+1);
  SFP.P.forEach((p,i)=>{const push=Math.abs(w)>1.2?Math.sign(w)*(Math.abs(w)-1.2)*0.55*gust:0;p.v+=(push-p.v)*Math.min(1,dt*1.5);p.z+=p.v*dt;
    const sp=Math.abs(p.v);p.a+=dt*sp*(3+i);p.y=Math.max(0,Math.sin(p.a*0.9))*Math.min(0.12,sp*0.05);p.r+=dt*p.v*0.8;
    if(p.z>MST.z1-1)p.z=MST.z0+1;if(p.z<MST.z0+1)p.z=MST.z1-1;
    const x=p.s*(MST.x-0.22-0.04*Math.sin(i+p.z*0.3));sfpO.position.set(x,hAt(x,p.z)+0.012+p.y,p.z);sfpO.rotation.set(Math.sin(p.a)*0.5*Math.min(1,sp),p.r+i,Math.cos(p.a*1.3)*0.3*Math.min(1,sp));
    sfpO.scale.set(p.sx,1,p.sz);sfpO.updateMatrix();SFP.im.setMatrixAt(i,sfpO.matrix)});SFP.im.instanceMatrix.needsUpdate=true}
document.addEventListener('DOMContentLoaded',()=>{if(!SFP.im)sfPaperMake()});
