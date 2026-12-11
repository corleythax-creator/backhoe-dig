// Corley's Island: the shop fronts of Main Street and the cross street, dressed (town detail items 109, 110, 117, 134).
// - 109 (and 137: photographs since Dec 11) a window display behind each shop's glass that fits the shop (flowers at the florist, cakes at the bakery,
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
const SF={shops:null,n:-1,map:null,atlas:null,blades:null,bladeN:0,relay:0,spill:[],t:0,U:{uSw:{value:new THREE.Vector4(30,45,MST.cz,1)},uSwMap:{value:null},uSwAtlas:{value:null},uSwShop:{value:null},uSwText:{value:null},uSw2:{value:new THREE.Vector4(0,0,0,0)}}};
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
    const slot=SF.shops.indexOf(f),R=f.kind+(slot<31?16*(slot+1):0);for(let t=Math.max(0,Math.floor(a0));t<=Math.min(W-1,Math.ceil(a1));t++){const o=(f.row*W+t)*4;D[o]=R;D[o+1]=f.y;D[o+2]=1;D[o+3]=hh;f.t0=f.t0??t;f.t1=t}}
  sfText();
  if(SF.map){SF.map.image.data.set(D);SF.map.needsUpdate=true;return}const T=new THREE.DataTexture(D,W,4,THREE.RGBAFormat,THREE.FloatType);T.magFilter=T.minFilter=THREE.NearestFilter;T.needsUpdate=true;SF.map=T;SF.U.uSwMap.value=T}
// ---------- 138 names, hours and an OPEN card on the glass ----------
// one picture, a 64 px row a shop (32 shops): its name in gold leaf or white across the window beside the door
// (640 px: 2.2 m), hours on the door's glass (256 px), and an OPEN and a CLOSED card (64 px each); and a table of where
// each shop's door is (SF.shopT: x, z, out x, out z / half width, side, open), both read by the glass shader
const SF_HOURS=['','Daily 8 – 6','7 AM – 3 PM','Tue – Sat 10 – 6','Mon – Sat 10 – 6','Mon – Sat 8 – 6','Daily 7 – 8','Mon – Sat 10 – 5','Daily 9 – 9'];
// (item 195) the lettering only shows within 45 m of its pane (uSw), so the sheet is kept at a quarter size (half a
// megabyte for 11) until the camera is within about 350 ft of a shop, and painted whole then (SF.textK, sfTick)
function sfText(){const L=SF.shops||[],cv=SF.textCv||(SF.textCv=document.createElement('canvas')),K=SF.textK||0.25;cv.width=1024*K;cv.height=2048*K;const g=cv.getContext('2d');g.setTransform(K,0,0,K,0,0);g.clearRect(0,0,1024,2048);
  const T=new Float32Array(64*2*4);
  L.forEach((f,k)=>{if(k>=31||!Number.isFinite(f.fx))return;const y=k*64,M=MAIN_SHOPS[f.i]||[f.name,'','#222','#e8d8a0',1];
    // the name: gold leaf with a dark keyline on most, plain white on the cafés and offices
    const gold=f.kind!==2&&f.kind!==0,face=M[4]?'Georgia,"Times New Roman",serif':'"Helvetica Neue",Arial,sans-serif';let fs=44;g.font=`700 ${fs}px ${face}`;
    while(g.measureText(f.name).width>600&&fs>20){fs-=2;g.font=`700 ${fs}px ${face}`}
    g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=5;g.strokeStyle=gold?'rgba(40,24,8,0.9)':'rgba(20,20,20,0.55)';g.strokeText(f.name,320,y+34);
    if(gold){const gr=g.createLinearGradient(0,y+12,0,y+56);gr.addColorStop(0,'#f6e3a0');gr.addColorStop(0.5,'#c8962e');gr.addColorStop(1,'#f0d488');g.fillStyle=gr}else g.fillStyle='#f4f2ec';
    g.fillText(f.name,320,y+34);
    // hours on the door
    g.fillStyle='#f4f2ec';g.font='600 18px "Helvetica Neue",Arial,sans-serif';g.fillText('HOURS',768,y+18);g.font='500 17px "Helvetica Neue",Arial,sans-serif';g.fillText(SF_HOURS[f.kind]||'Mon – Fri 9 – 5',768,y+44);
    // the cards: red OPEN, grey CLOSED
    for(const [x,t,c] of [[896,'OPEN','#c8202a'],[960,'CLOSED','#3a3c40']]){g.fillStyle='#f6f4ee';g.fillRect(x+4,y+14,56,36);g.fillStyle=c;g.fillRect(x+7,y+17,50,30);g.fillStyle='#fff';g.font=`800 ${t.length>4?11:15}px Arial,sans-serif`;g.fillText(t,x+32,y+33);
      g.strokeStyle='#888';g.lineWidth=1;g.beginPath();g.moveTo(x+18,y+14);g.lineTo(x+32,y+2);g.lineTo(x+46,y+14);g.stroke()}
    const o=k*4;T[o]=f.fx;T[o+1]=f.fz;T[o+2]=f.nx;T[o+3]=f.nz;const q=(64+k)*4;T[q]=f.hw;T[q+1]=f.side;T[q+2]=1});
  // row 31: the event weekend's poster for the windows
  {const y=31*64;g.fillStyle='#f4ecd8';g.fillRect(4,y+2,248,60);g.fillStyle='#b3192b';g.fillRect(10,y+8,236,48);g.fillStyle='#fff';g.textAlign='center';
   g.font='800 20px Arial,sans-serif';g.fillText('SIDEWALK SALE',128,y+26);g.font='600 13px Arial,sans-serif';g.fillText('LAKESIDE DAYS · THIS WEEKEND',128,y+46)}
  if(!SF.text){const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;SF.text=t;SF.U.uSwText.value=t}else{if(SF.textW!==cv.width)SF.text.dispose();SF.text.needsUpdate=true}SF.textW=cv.width;
  if(!SF.shopT){const D=new THREE.DataTexture(T,64,2,THREE.RGBAFormat,THREE.FloatType);D.magFilter=D.minFilter=THREE.NearestFilter;SF.shopT=D;SF.U.uSwShop.value=D}else SF.shopT.image.data.set(T);SF.shopT.needsUpdate=true}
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
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;SF.atlas=t;SF.U.uSwAtlas.value=t;
  // 137: the photographs (textures/shop_displays.jpg, GPT Image, Dec 11: the same eight in the same places, 640 x 480
  // each) take the painting's place once they are in; the painting is what shows until then, or if they never come
  const p=new THREE.Texture();p.colorSpace=THREE.SRGBColorSpace;p.anisotropy=4;p.generateMipmaps=true;p.minFilter=THREE.LinearMipmapLinearFilter;p.image={width:0};
  texInto(p,'textures/shop_displays.jpg',null,()=>{if(SF.U.uSwAtlas.value!==t)return;SF.U.uSwAtlas.value=SF.atlas=p;t.dispose()})}
// the display in the glass: the view's ray from the pane to a plane 45 cm behind it, along the ground floor of the
// two streets' fronts, fading out by 30 to 45 m (farrooms.js's rooms take over further off)
const SF_N='\nfloat sfH(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}\nfloat sfN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(sfH(i),sfH(i+vec2(1,0)),f.x),mix(sfH(i+vec2(0,1)),sfH(i+vec2(1,1)),f.x),f.y);}\n';
const SF_FS=`#ifdef BF_ROOMS
{vec3 sn=vFrN;sn.y=0.0;float sd=distance(vFrW,cameraPosition);
 if(uSw.w>0.5&&sd<uSw.y&&dot(sn,sn)>0.25){sn=normalize(sn);vec3 rd=normalize(vFrW-cameraPosition);if(dot(sn,rd)>0.0)sn=-sn;vec2 tc=vec2(-1.0);
  // (156) frost on cold mornings (season.js's frost, uSeason.z): feathery crystals over the panes, thicker where the
  // slow noise is high, gone as the frost lifts
  if(uSeason.z>0.02){vec2 p2=vec2(dot(vFrW.xz,vec2(sn.z,-sn.x)),vFrW.y);float fn=0.5*sfN(p2*3.0)+0.3*sfN(p2*9.0+3.1)+0.2*sfN(p2*31.0+7.7),
    cr=abs(fract(dot(p2,vec2(13.0,21.0))+sfN(p2*5.0)*2.0)-0.5),fc=smoothstep(0.62-0.3*uSeason.z,0.8-0.2*uSeason.z,fn+0.12*(1.0-cr*2.0))*uSeason.z;
   if(fc>0.01){vec3 fl=vec3(0.86,0.9,0.95)*(uFrAmb*2.2+vec3(0.18));float fa=mix(diffuseColor.a,1.0,fc*0.8);outgoingLight=(outgoingLight*diffuseColor.a+fl*fc*0.8)/fa;diffuseColor.a=fa;}}
  if(abs(sn.x)>0.85&&vFrW.z>556.0&&vFrW.z<724.5&&abs(vFrW.x)>5.0&&abs(vFrW.x)<11.0)tc=vec2((vFrW.z-556.0)/0.75+0.5,vFrW.x<0.0?0.5:1.5);
  else if(abs(sn.z)>0.85&&abs(vFrW.z-uSw.z)>5.0&&abs(vFrW.z-uSw.z)<13.0&&abs(vFrW.x)<140.0)tc=vec2((vFrW.x+140.0)/1.1+0.5,vFrW.z<uSw.z?2.5:3.5);
  if(tc.x>=0.0){vec4 sk=texture2D(uSwMap,tc/vec2(256.0,4.0));float rr=floor(sk.r+0.5),kind=mod(rr,16.0),slot=floor(rr/16.0)-1.0,ys=vFrW.y-sk.g;
   // (138) the shop's name across the windows either side of the door, its hours and an OPEN or CLOSED card on the door: painted
   // on the pane, read the right way from the walk (right = (nz, -nx)), mirrored from inside as real lettering is
   if(slot>=0.0&&ys>0.8&&ys<2.0){vec4 S0=texture2D(uSwShop,vec2((slot+0.5)/64.0,0.25)),S1=texture2D(uSwShop,vec2((slot+0.5)/64.0,0.75));
    float ud=dot(vFrW.xz-S0.xy,vec2(S0.w,-S0.z)),nc=S1.x+2.3,du=abs(ud)-nc,row=(slot+0.5)/32.0;vec2 lu=vec2(-1.0);
    if(abs(du)<1.1&&ys>1.62&&ys<1.84)lu=vec2((du/2.2+0.5)*0.625,(ys-1.62)/0.22);
    else if(abs(ud)<0.25&&ys>1.3&&ys<1.44)lu=vec2(0.625+(ud/0.5+0.5)*0.25,(ys-1.3)/0.14);
    else if(uSw2.x>0.5&&kind>0.5&&abs(du-0.55)<0.32&&ys>1.0&&ys<1.16){lu=vec2((du-0.55)/0.64+0.5,(ys-1.0)/0.16)*vec2(0.25,1.0);row=-1.0;}
    else if(abs(ud)<0.11&&ys>1.04&&ys<1.26)lu=vec2(0.875+(ud/0.22+0.5)*0.0625+(sk.b>0.5?0.0:0.0625),(ys-1.04)/0.22);
    if(lu.x>=0.0){vec4 tx=texture2D(uSwText,vec2(lu.x,1.0-((row<0.0?31.0:floor(slot))+1.0-lu.y)/32.0));float ta=tx.a*(1.0-smoothstep(uSw.x,uSw.y,sd));
     if(ta>0.02){vec3 lit=tx.rgb*(uFrAmb*2.4+vec3(0.12)+sk.b*min(uFrLit.y,1.0)*vec3(0.5,0.4,0.3));float fa=mix(diffuseColor.a,1.0,ta);outgoingLight=(outgoingLight*diffuseColor.a+lit*ta)/fa;diffuseColor.a=fa;}}}
   // (112) upstairs: blinds pulled down to a different height on each floor of each building, a few left up; drawn on
   // the pane itself (a blind hangs just inside the glass), slats and a bottom rail, lit by the room or the day
   if(sk.a>0.0&&ys>3.2){float k=floor((ys-3.2)/3.1),yy=ys-3.2-3.1*k,hb=fract(sk.a*17.31+k*0.618),drop=hb<0.22?0.0:0.25+1.05*fract(hb*7.3);
    // (143) on some sills, 30 cm in, a potted plant, and now and then a cat; seen in depth, under any blind
    {float cz2=max(-dot(rd,sn),0.1);vec3 hq=vFrW+rd*(0.3/cz2);float al=dot(hq.xz,vec2(sn.z,-sn.x)),ce=floor(al/2.9),lx=fract(al/2.9)*2.9-1.45,
      y2=hq.y-sk.g-3.2-3.1*k,h2=fract(sin(ce*12.9898+sk.a*78.233+k*3.17)*43758.5453),m=0.0;vec3 oc=vec3(0.0);
     if(h2<0.22){float pot=step(abs(lx),0.085-0.02*(y2-0.95)/0.15)*step(0.95,y2)*step(y2,1.1),
        lf=step(length(vec2(lx*1.0,(y2-1.26)*1.15))+0.03*sin(atan(y2-1.26,lx)*9.0+h2*40.0),0.2);
      if(pot>0.5){m=1.0;oc=vec3(0.55,0.3,0.2);}else if(lf>0.5){m=1.0;oc=vec3(0.16,0.3,0.14)*(0.8+0.4*fract(h2*91.0));}}
     else if(h2>0.94){float bd=step(length(vec2((lx-0.04)/0.18,(y2-1.06)/0.1)),1.0),hd=step(length(vec2(lx+0.15,y2-1.19)),0.07),
        ea=step(abs(lx+0.15+0.035*sign(lx+0.15)*0.0)-0.0,0.06)*step(1.22,y2)*step(y2,1.29-abs(abs(lx+0.15)-0.035)*1.6),tl=step(abs(y2-0.99-0.04*sin(lx*20.0)),0.02)*step(0.15,lx)*step(lx,0.36);
      if(bd+hd+ea+tl>0.5){m=1.0;oc=fract(h2*57.0)<0.5?vec3(0.06,0.06,0.07):vec3(0.42,0.3,0.18);}}
     if(m>0.5){float oa=0.95*(1.0-smoothstep(uSw.x,uSw.y,sd));vec3 lo=oc*(uFrAmb*2.0+vec3(0.04)+uFrLit.y*vec3(1.0,0.8,0.6)*0.3);float fa=mix(diffuseColor.a,1.0,oa);
      outgoingLight=(outgoingLight*diffuseColor.a+lo*oa)/fa;diffuseColor.a=fa;}}
    if(drop>0.0&&yy>2.15-drop){float sl=0.5+0.5*sin(yy*125.0),rail=smoothstep(0.035,0.0,abs(yy-(2.15-drop)-0.015));vec3 bc=fract(hb*3.7)<0.6?vec3(0.86,0.83,0.74):fract(hb*3.7)<0.85?vec3(0.9,0.9,0.88):vec3(0.32,0.4,0.34);
     bc*=(0.86+0.14*sl)*(1.0-0.5*rail);vec3 lit=bc*(uFrAmb*2.2+vec3(0.05)+uFrLit.y*vec3(1.0,0.8,0.6)*0.6);float ba=0.9*(1.0-smoothstep(uSw.x,uSw.y,sd)),fa=mix(diffuseColor.a,1.0,ba),fr=0.04+0.96*pow(1.0-abs(dot(rd,sn)),5.0);
     outgoingLight=(outgoingLight*diffuseColor.a+lit*(1.0-fr)*ba)/fa;diffuseColor.a=fa;}}
   if(kind>0.5){float cz=max(-dot(rd,sn),0.1);vec3 hp=vFrW+rd*(0.45/cz),st=vec3(sn.z,0.0,-sn.x);float u=dot(hp,st)/2.4,v=(hp.y-sk.g-0.3)/1.8;
    if(v>0.0&&v<1.0&&vFrW.y-sk.g<3.0){float col=mod(kind-1.0,4.0),row=floor((kind-1.0)/4.0);
     vec4 d=texture2D(uSwAtlas,vec2((col+fract(u))/4.0,1.0-(row+1.0-v)/2.0));float da=d.a*(1.0-smoothstep(uSw.x,uSw.y,sd));
     if(da>0.02){vec3 lit=d.rgb*(uFrAmb*2.6+vec3(0.05)+mix(0.12,1.0,sk.b)*min(uFrLit.y,1.0)*vec3(1.0,0.82,0.62)*1.25+sk.b*vec3(0.06,0.05,0.04));lit=lit/(1.0+0.45*max(lit.r,max(lit.g,lit.b)));
      float fr=0.04+0.96*pow(1.0-abs(dot(rd,sn)),5.0),fa=mix(diffuseColor.a,1.0,da);outgoingLight=(outgoingLight*diffuseColor.a+lit*(1.0-fr)*da)/fa;diffuseColor.a=fa;}}}}}}
#endif
`;
function swPatch(m){if(!m||m.userData.swP)return;m.userData.swP=true;const old=m.onBeforeCompile;
  m.onBeforeCompile=function(sh,r){if(old)old.call(this,sh,r);if(!sh.fragmentShader.includes('uniform vec4 uFr,uFrLit;'))return;Object.assign(sh.uniforms,SF.U);
    if(typeof SEASON_U!=='undefined')Object.assign(sh.uniforms,SEASON_U);
    sh.fragmentShader=sh.fragmentShader.replace('uniform vec4 uFr,uFrLit;','uniform vec4 uFr,uFrLit,uSw,uSw2;uniform sampler2D uSwMap,uSwAtlas,uSwShop,uSwText;'+(sh.fragmentShader.includes('uniform vec4 uSeason;')?'':'uniform vec4 uSeason;')+SF_N).replace('#include <opaque_fragment>',SF_FS+'#include <opaque_fragment>')};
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
    else if(f.kind===2)put('planter',...at(-f.side*(f.hw+0.9),0.3),face);
    // (141) a bike left on its stand by the cafés and the outfitters, March to November
    if(f.kind===2||f.name==='Bike & Paddle'||f.name==='Ridge Outfitters')put('bike',...at(-f.side*(f.hw+2.4),0.55),face+Math.PI/2,{band:'bike',c:(f.i*7)%6})
    // (140) a café's two sidewalk tables, spring to autumn, filling up at lunch (sfPatio: people sit at them)
    if(f.kind===2)for(const a of [3.6,5.2]){const [x,z]=at(-f.side*(f.hw+a),0.62);put('bistro',x,z,face+Math.PI/2,{band:'bike',patio:f})}}
  // (118) street-name signs on two corners of the crossroads, crossing signs at the mid-block crosswalks
  const X=MST.x+MST.curb+0.45,C0=MST.cz-MST.cw-MST.curb-0.45,C1=MST.cz+MST.cw+MST.curb+0.45;
  put('streetsign',X,C0,0);put('streetsign',-X,C1,Math.PI);
  for(const z of MST_XW.z){put('pedsign',X,z-2.4,Math.PI);put('pedsign',-X,z+2.4,0)}
  // (120) on Main Street's lamps (mainland.js: x ±4.42 at these z): a banner on the street side, and from May to
  // mid-October a hanging basket of flowers off the other side
  for(const s of [-1,1])for(const z of [584,606,628,672,694,716]){const x=s*4.42,y=baseHeight(x,z)+MST.top;
    put('lbanner',x,z,s>0?-Math.PI/2:Math.PI/2,{hy:y+2.75,band:'banner'});put('hbasket',x,z,(z%4<2)?0:Math.PI,{hy:y+2.85,band:'summer'})}
  // (141) and a few by the lamp posts, along the curb
  for(const [x,z] of [[-1,606],[1,628],[-1,694],[1,716]])put('bike',x*(4.42+0.45),z+0.9,0,{band:'bike',c:(z/2|0)%6});
  // (139) in December a garland with lights across the street between each pair of Main Street's lamps, 3.9 m up
  for(const z of [584,606,628,672,694,716])put('xgarland',0,z,0,{hy:baseHeight(0,z)+MST.top+3.9,band:'xmas'});
  // (144) on an event weekend, bunting across the street between the lamps (two runs a span, 4.2 m up)
  for(const z of [584,606,628,672,694,716])for(const x of [-2.2,2.2])put('bunting',x,z+0.3,0,{hy:baseHeight(x,z)+MST.top+4.2,band:'event',s:1});
  // (159) a flag on a bracket by the door of each office (the Post Office, the bank and the rest), 2.4 m up
  for(const f of SF.shops)if(!f.kind&&Number.isFinite(f.fx)&&Number.isFinite(f.y)){const ax=[-f.nz,f.nx],a=f.side*(f.hw+0.4);
    put('fbracket',f.fx+ax[0]*a+f.nx*0.04,f.fz+ax[1]*a+f.nz*0.04,Math.atan2(f.nx,f.nz),{hy:f.y+2.4,flag:1})}
  // (122) the notice board by the post office
  const po=SF.shops.find(f=>f.name==='Post Office');if(po){const ax=[-po.nz,po.nx];put('notice',po.fx+ax[0]*-po.side*(po.hw+2.4)+po.nx*0.5,po.fz+ax[1]*-po.side*(po.hw+2.4)+po.nz*0.5,Math.atan2(po.nx,po.nz))}
  // the houses' yards (suburbs.js SUB.yard: each house's middle, facing, size, driveway side and curb line)
  if(typeof SUB==='object'&&SUB.yard)for(const Y of SUB.yard){const {hx,hz,f,W,D,set,dsd,edge,u}=Y,P=(o,s)=>[hx+Math.sin(f)*o+Math.cos(f)*s,hz+Math.cos(f)*o-Math.sin(f)*s],sg=Math.sign(dsd)||1,
      r=k=>{const x=Math.sin(u*917.3+k*37.1)*43758.5453;return x-Math.floor(x)};
    // (152) trash day: the bins out at the curb beside the driveway from the evening before, half the streets on
    // Tuesday, the rest on Thursday
    {const day=r(1)<0.5?'trashA':'trashB';put('trashcan',...P(edge-0.45,dsd+sg*2.1),f,{band:day});put('recycle',...P(edge-0.45,dsd+sg*2.75),f,{band:day})}
    // (154) yard life: on the front lawn on the far side from the driveway, by the season: two Adirondack chairs,
    // a bird bath, a kid's bike left on the grass; a firewood stack by the side of the house in the cold months
    const lx=D/2+set*0.5,ls=-sg*(W/2-1.2);
    if(r(2)<0.3){const [ax,az]=P(lx,ls);put('adirondack',ax-Math.cos(f)*0.55,az+Math.sin(f)*0.55,f+0.35,{band:'summer',c:Math.floor(r(3)*4)});put('adirondack',ax+Math.cos(f)*0.55,az-Math.sin(f)*0.55,f-0.35,{band:'summer',c:Math.floor(r(3)*4)})}
    else if(r(2)<0.45)put('birdbath',...P(lx,ls),0);
    if(r(4)<0.18)put('bike',...P(lx+1.2,ls+sg*1.8),f+1.2,{band:'bike',c:Math.floor(r(5)*6)});
    if(r(6)<0.35)put('woodpile',...P(-D/2+1.2,-sg*(W/2+0.45)),f+Math.PI/2,{band:'cold'});
    // (155) after a snowfall, a snowman in about a third of the front yards
    if(r(7)<0.35)put('snowman',...P(lx-0.6,ls+sg*0.8),f+(r(8)-0.5),{band:'snow'})}
  for(const a of sfWorld())out.push(a);
  SF.spill=out;sfPatio(out);return out}
// ---------- out of town (147, 148, 150, 151, 153): laid once, from the ground as it is ----------
const sfHs=(x,z,k)=>{const v=Math.sin(x*12.9898+z*78.233+k*37.719)*43758.5453;return v-Math.floor(v)};
const sfVn=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(a,b)=>sfHs(a,b,9);return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v};
function sfWorld(){if(SF.world)return SF.world;const out=[],put=(t,x,z,yaw,o)=>{if(PROPS[t])out.push(Object.assign({t,x,z,yaw:yaw||0,s:1,c:0},o||{}))};
  const away=(x,z)=>!(x>30&&x<150&&z>470&&z<580)&&!(Math.abs(x)<60&&Math.abs(z)<60);
  // (148) the lake's shallow edges (ground from 18 in under the water to 4 in over it): reed beds with cattails in
  // patches, lily pads a little further out in the calm coves, gone from November to April (band 'lily')
  const RS=[],LS=[];
  for(let z=-600;z<=1000;z+=2.6)for(let x=-450;x<=450;x+=2.6){const jx=x+(sfHs(x,z,1)-0.5)*2,jz=z+(sfHs(x,z,2)-0.5)*2,g=baseHeight(jx,jz),dw=g-WATER;
    if(dw<-0.75||dw>0.12||!away(jx,jz))continue;const cl=sfVn(jx*0.045,jz*0.045);if(cl<0.62)continue;
    if(dw>-0.45&&sfHs(jx,jz,3)<0.75)RS.push([jx,jz]);else if(dw<-0.3&&cl>0.7&&sfHs(jx,jz,6)<0.6)LS.push([jx,jz])}
  // more places than copies: an even share of them, by a hash (so not all at one end of the lake)
  const pick=(A,n)=>A.length<=n?A:A.map(q=>[sfHs(q[0],q[1],18),q]).sort((a,b)=>a[0]-b[0]).slice(0,n).map(a=>a[1]);
  for(const [jx,jz] of pick(RS,PROPS.reeds.cap)){roadAt(jx,jz);if(RD_o>=2)put('reeds',jx,jz,sfHs(jx,jz,4)*6.28,{s:0.75+0.5*sfHs(jx,jz,5)})}
  for(const [jx,jz] of pick(LS,PROPS.lily.cap))put('lily',jx,jz,sfHs(jx,jz,7)*6.28,{hy:WATER+0.015,band:'lily',s:0.8+0.5*sfHs(jx,jz,8)});
  // (150) the lane along the hayfield and the trail into the woods: split-rail fence each side, 5 m off the middle,
  // in runs with gaps, a farm gate in some gaps, now and then a rail panel leaning
  const lanes=ISLAND_ROADS.filter(r=>r.mid&&r.pts.length>3&&r.pts[0][1]<-300);
  for(const r of lanes)for(let i=0;i<r.pts.length-1;i++){const [ax,az]=r.pts[i],[bx,bz]=r.pts[i+1],L=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/L,uz=(bz-az)/L,yaw=Math.atan2(ux,uz)+Math.PI/2,P=PROPS.splitrail.w;
    for(const sd of [-1,1]){let run=0;for(let t=P/2+4;t<L-P/2-4;t+=P){const x=ax+ux*t-uz*sd*5,z=az+uz*t+ux*sd*5,h=sfHs(x,z,11);run++;
      if(run>8&&h<0.18){run=0;if(h<0.07)put('gate',x,z,yaw,{});continue}
      if(baseHeight(x,z)<WATER+0.6||PROPS.splitrail.cap<=out.filter(a=>a.t==='splitrail').length)continue;
      put('splitrail',x,z,yaw+(h>0.95?(h-0.975)*2.4:0),{})}}}
  // (151) white reflector posts on the outside of the bends of the lanes, Overlook Road and the causeway, 1.5 m off
  // the edge, and a mile marker at the start of each lane
  for(const r of ISLAND_ROADS.concat(typeof ROADS!=='undefined'?ROADS:[])){if(r.w<3||r.pts.length<3)continue;
    for(let i=1;i<r.pts.length-1;i++){const [ax,az]=r.pts[i-1],[bx,bz]=r.pts[i],[cx,cz]=r.pts[i+1],d1=Math.atan2(bx-ax,bz-az),d2=Math.atan2(cx-bx,cz-bz);let tn=d2-d1;tn=Math.atan2(Math.sin(tn),Math.cos(tn));if(Math.abs(tn)<0.25)continue;
      const o=-Math.sign(tn),off=r.w/2+1.5;for(const [px,pz,dd] of [[ax,az,d1],[bx,bz,d1],[bx,bz,d2],[cx,cz,d2]].map(([qx,qz,d],k)=>k===0?[bx-(bx-ax)*0.35,bz-(bz-az)*0.35,d]:k===3?[bx+(cx-bx)*0.35,bz+(cz-bz)*0.35,d]:k===1?[bx-Math.sin(d1)*3,bz-Math.cos(d1)*3,d1]:[bx+Math.sin(d2)*3,bz+Math.cos(d2)*3,d2])){
        const x=px+Math.cos(dd)*o*off,z=pz-Math.sin(dd)*o*off;if(baseHeight(x,z)>WATER+0.3)put('refpost',x,z,dd,{})}}}
  for(const r of lanes){const [ax,az]=r.pts[0],[bx,bz]=r.pts[1],L=Math.hypot(bx-ax,bz-az),d=Math.atan2(bx-ax,bz-az);put('milepost',ax+(bx-ax)/L*12+Math.cos(d)*(r.w/2+1.4),az+(bz-az)/L*12-Math.sin(d)*(r.w/2+1.4),d+Math.PI,{})}
  // (153) cabins on the far shores: a few small cabins where the ground stands 3-8 ft over the lake a long way out
  // from town and the island, each with a floating dock in front
  {const C=[];for(let k=0;k<4000&&C.length<6;k++){const x=-440+sfHs(k,1,12)*880,z=-580+sfHs(k,2,13)*1560,g=baseHeight(x,z);
      if(g<WATER+1||g>WATER+2.6||Math.hypot(x,z-640)<260||Math.hypot(x,z)<180||Math.hypot(x,z+340)<120||C.some(c=>Math.hypot(c[0]-x,c[1]-z)<90))continue;
      // which way the water is: the lowest of eight points 14 m out
      let bw=null,bg=1e9;for(let a=0;a<8;a++){const an=a/8*6.2832,gg=baseHeight(x+Math.sin(an)*14,z+Math.cos(an)*14);if(gg<bg){bg=gg;bw=an}}if(bg>WATER-0.3)continue;
      roadAt(x,z);if(RD_o<6)continue;const ix=x-Math.sin(bw)*9,iz=z-Math.cos(bw)*9;if(baseHeight(ix,iz)<WATER+1.4)continue;
      C.push([x,z]);put(sfHs(x,z,14)<0.6?'shed':'house',ix,iz,bw,{c:Math.floor(sfHs(x,z,15)*4),s:sfHs(x,z,14)<0.6?1.6:0.75});
      for(let t=0;t<=24;t+=6){const dx=x+Math.sin(bw)*(t+2),dz=z+Math.cos(bw)*(t+2);if(baseHeight(dx,dz)<WATER-0.2){put('dockfloat',dx,dz,bw+Math.PI/2,{hy:WATER+0.2});break}}}}
  // (147) the marina's pier: a coil of line on most cleats (every 6 m along the pier, marina.js), a dock cart at the
  // gangway's foot and a bucket and tackle box out on two of the fingers
  if(typeof MAR==='object'){const X=MAR.x,Z0=MAR.z0,Y=MAR.y;for(let t=3;t<MAR.len-2;t+=6)for(const sd of [-1,1])if(sfHs(t,sd,16)<0.7)put('coil',X+sd*1.2,Z0-t+0.28,sfHs(t,sd,17)*6.28,{hy:Y+0.005});
    put('dockcart',X+0.7,Z0-9.6,0.3,{hy:Y});for(const t of [MAR.fingers[1],MAR.fingers[3]])put('tacklebox',X+1.5+MAR.fl-3.2,Z0-t+0.3,0.4,{hy:Y})}
  return SF.world=out}
// (140) the café tables' seats as an outdoor room of the townsfolk (townfolk.js TF_ROOMS, R.grp: they come off the walk,
// sit, stay a while and go), open over lunch, and only while the tables are out (R.off otherwise: everyone leaves)
function sfPatio(L){if(typeof TF_ROOMS==='undefined')return;SF.pat=SF.pat||new Map();
  for(const a of L){if(a.t!=='bistro'||!a.patio)continue;const k=a.patio.name+':'+a.x.toFixed(1);if(SF.pat.has(k))continue;
    const y=(typeof padAt==='function'&&padAt(a.x,a.z)>-1e8?padAt(a.x,a.z):baseHeight(a.x,a.z)),ex=Math.sin(a.yaw),ez=Math.cos(a.yaw),R={x:a.x,z:a.z,r:2,ground:1,grp:1,hrs:[11,14.5],spots:[],n:0,big:null,patio:1,off:1};
    for(const sg of [-1,1])R.spots.push({x:a.x+ex*sg*0.56,z:a.z+ez*sg*0.56,y,yaw:a.yaw+(sg>0?Math.PI:0),sit:1});
    SF.pat.set(k,R);TF_ROOMS.push(R);if(typeof tfEnt==='function'&&typeof tf==='object'&&tf.shopsOk)tfEnt(R)}}
function sfPatioTick(){if(!SF.pat)return;const on=sfBand().includes('w')&&!(typeof weather==='object'&&weather.r>0.15)&&(typeof airTemp!=='function'||airTemp()>45);
  for(const R of SF.pat.values())R.off=on?0:1}
// what is up today: baskets from May to mid-October, banners but while the Christmas wreaths are on the lamps
// (144) the town's event weekends: Lakeside Days (the second weekend of June and of August) and the Fall Festival (the
// first weekend of October), Friday to Sunday; Tuning shopEvent 1 shows one any day
function sfEvent(){if((TU.shopEvent??0)>0.5)return true;if(typeof isleCal!=='function')return false;const c=isleCal(),n=c.m===6||c.m===8?2:c.m===10?1:0;if(!n)return false;
  const dow1=((c.dow-(c.d-1))%7+7)%7,sat=1+(6-dow1+7)%7+7*(n-1);return c.d>=sat-1&&c.d<=sat+1}
function sfBand(){const d=typeof SEASON==='object'&&SEASON.d>=0?SEASON.d:180,h=typeof holNow==='function'?holNow():'',hr=typeof townHour==='function'?townHour():12,
    dw=typeof townDow==='function'?townDow():3,tr=k=>dw===k&&hr<17||dw===k-1&&hr>=18;
  return (d>=121&&d<=288?'s':'')+(h==='xmas'?'x':'b')+(sfEvent()?'e':'')+(d>70&&d<330?'w':'')+(tr(2)?'T':'')+(tr(4)?'U':'')+(d<105||d>285?'c':'')+(typeof snowPack==='function'&&snowPack()>0.25?'n':'')+(d>=125&&d<=300?'L':'')}
function sfKey(){return SF.spill.length+':'+sfBand()}
function sfSpill(){const b=sfBand();return SF.spill.filter(a=>!a.band||(a.band==='summer'?b.includes('s'):a.band==='xmas'?b.includes('x'):a.band==='event'?b.includes('e'):a.band==='bike'?b.includes('w'):a.band==='trashA'?b.includes('T'):a.band==='trashB'?b.includes('U'):a.band==='cold'?b.includes('c'):a.band==='snow'?b.includes('n'):a.band==='lily'?b.includes('L'):b.includes('b')))}

// twice a second: the open/shut flags in the table (the displays' light) and what is taken in
function sfTick(dt){sfFlagTick();if((SF.pt=(SF.pt||0)-dt)<=0){SF.pt=2;sfPatioTick()}if((SF.t-=dt)>0)return;SF.t=0.5;if(typeof bf!=='object'||!bf.lots)return;
  if(SF.text&&SF.shops){let d=1e9;for(const f of SF.shops)if(Number.isFinite(f.fx))d=Math.min(d,Math.hypot(camera.position.x-f.fx,camera.position.z-f.fz));
    const k=d<110?1:d>150?0.25:SF.textK||0.25;if(k!==(SF.textK||0.25)){SF.textK=k;sfText()}}
  if(!SF.atlas)sfAtlas();const n0=SF.n;sfShops();
  if(SF.n!==n0||!SF.map){sfMapBuild();sfBlades();SF.relay=2}
  // the sidewalk's things laid again a second after the town stops growing
  // (while the town is still coming in, at least every 6 s, so a long load doesn't keep it bare)
  SF.wait=(SF.wait||0)+0.5;if(SF.relay>0&&((SF.relay-=0.5)<=0||SF.wait>6)){SF.relay=0;SF.wait=0;sfSpillLay();if(typeof ISLE==='object')ISLE.built=null;if(typeof isleLay==='function')isleLay()}
  const D=SF.map.image.data,W=256;let ch=false;
  for(const f of SF.shops){if(!f.B){const L=bf.lots.find(L=>L.name===f.name&&L.b);if(L)f.B=L.b}if(f.t0==null)continue;const k=f.B&&f.B.bizK!=null?f.B.bizK:1;
    for(let t=f.t0;t<=f.t1;t++){const o=(f.row*W+t)*4+2;if(Math.abs(D[o]-k)>0.02){D[o]=k;ch=true}}}
  if(ch)SF.map.needsUpdate=true;
  SF.U.uSw.value.w=(TU.shopWin??1)>0?1:0;SF.U.uSw2.value.x=sfEvent()?1:0;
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
// ---------- 159 the flags' cloth ----------
// each bracket's flag streams the way the wind blows, with the square flag's own material and moving cloth (wind.js),
// so no new shader: one small draw a flag, made near the camera only (within 60 m: none from far off)
const SFF={m:[],key:''};
function sfFlagTick(){const F=typeof DWIND==='object'&&DWIND.flag;if(!F)return;const L=SF.spill.filter(a=>a.flag),key=L.length+':'+(L[0]?L[0].x:0);
  if(key!==SFF.key){SFF.key=key;for(const m of SFF.m)scene.remove(m);SFF.m=L.map(a=>{const m=new THREE.Mesh(F.geometry,F.material);m.scale.setScalar(0.4);m.frustumCulled=false;
      const th=0.61,o=a.yaw;m.position.set(a.x+Math.sin(o)*Math.cos(th)*1.18,a.hy+Math.sin(th)*1.18-0.22,a.z+Math.cos(o)*Math.cos(th)*1.18);m.userData.a=a;scene.add(m);return m})}
  const cx=camera.position.x,cz=camera.position.z;for(const m of SFF.m){m.visible=Math.hypot(m.position.x-cx,m.position.z-cz)<60&&!(m.userData.a.hd);m.rotation.y=F.rotation.y}}
