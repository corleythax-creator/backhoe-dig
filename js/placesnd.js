// Corley's Island: sounds that fit the place (on top of ambience.js's beds, street.js's Main Street and marina, and
// barlife.js's Harbor Light). Everything here is made on the sound card: no files, nothing loaded, no pictures.
// - Indoors (the camera in a room, interiors.js rmRoomAt): the weather and the birds go dull and quiet behind the walls
//   (plsInK, read by ambience.js and street.js), the room has its own tone (air handling, a cooler's hum in a store),
//   and a room with people in it murmurs by how many (the same voices barlife.js makes for Harbor Light, plsMurmur), with
//   what that kind of place does: glasses in a pub, cups on saucers in a café, cutlery where they eat, the till in a store.
// - The frozen lake (lake.js lkSheet): no lapping or gulls over ice (ambience.js amb.ice), and the ice itself: creaks,
//   deep booms and the long falling "pew" of a sheet singing as it cracks, more of them at dawn and dusk and in hard cold.
// - Footsteps (ambience.js ambStep asks plsStep first): boards indoors, crunching snow, ice, and a splash on wet pavement.
// - Town traffic (townfolk.js tf.drive): the three nearest cars each heard as its engine (the pickup's recordings, pitched
//   by its speed) and its tyres on the road.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const pls={inK:0,r:null,R:null,rT:0,tone:null,mur:null,murJob:null,murBuf:null,evT:2,ice:null,iceT:6,cars:null,carT:0};
let plsInK=0;
// ---------- indoors ----------
// the game room (townfolk.js TF_ROOMS) of a room you stand in: a Daylight building's own, else the nearest one
function plsRoomOf(r){if(r.plsR!==undefined)return r.plsR;let R=r.bfL&&r.bfL.b&&r.bfL.b.gameR||null;
  if(!R&&typeof TF_ROOMS==='object'){let bd=Math.max(r.hw,r.hd)+3;for(const Q of TF_ROOMS){if(Q.grp||Q.ground||!Q.spots)continue;const d=Math.hypot(Q.x-r.x,Q.z-r.z);if(d<bd){bd=d;R=Q}}}
  return r.plsR=R}
// what kind of place: pub, café, eat, store (townfolk.js tfShopW names it R.vk), or a home
function plsKind(R){if(!R)return 'home';if(!R.vk&&typeof tfShopW==='function')tfShopW(R);return R.vk==='pm'?'pub':R.vk==='am'||R.vk==='treat'?'cafe':R.vk==='meal'?'eat':'store'}
function plsToneBuild(){const c=actx,T={out:sndGain(0,snd.amb)},src=c.createBufferSource();src.buffer=snd.noise;src.loop=true;src.playbackRate.value=0.5;
  // air moving through the ducts (a low hush) and, in a store, a cooler's compressor (a low hum with its harmonic)
  T.air=sndGain(0.5,T.out);src.connect(sndFilter('lowpass',220,0.6,T.air));src.start(0,Math.random()*2);
  T.hum=sndGain(0,T.out);for(const [f,a] of [[58,1],[117,0.45],[176,0.15]]){const o=c.createOscillator(),g=sndGain(a*0.12,T.hum);o.frequency.value=f+Math.random()*0.6;o.connect(g);o.start()}
  return T}
// the room's murmur: barlife.js's voices (barVoice), a few at a time each frame, into a loop of their own
function plsMurRender(){if(pls.murBuf||typeof barVoice!=='function')return;const sr=actx.sampleRate/2;let J=pls.murJob;if(!J)J=pls.murJob={a:new Float32Array(Math.round(sr*9)),i:0,n:14};
  const t0=performance.now();while(J.i<J.n&&performance.now()-t0<2){barVoice(J.a,sr);J.i++}
  if(J.i>=J.n){pls.murBuf=barBuf(J.a,sr,0.11);pls.murJob=null}}
// a small struck thing indoors: partials (ratio, gain, decay s) of f, at gain a, into the room's murmur channel
function plsTink(t,f,a,P){const g=sndGain(0,pls.mur.f);g.gain.setValueAtTime(a,t);let end=0;
  for(const [m,k,d] of P){const o=actx.createOscillator(),gg=sndGain(0,g);o.frequency.value=f*m;gg.gain.setValueAtTime(k,t);gg.gain.exponentialRampToValueAtTime(0.0005,t+d);o.connect(gg);o.start(t);o.stop(t+d+0.02);end=Math.max(end,d);o.onended=()=>gg.disconnect()}
  setTimeout(()=>g.disconnect(),(end+0.5)*1000)}
// the till in a store: two beeps, now and then the drawer
function plsTill(t,a){for(let i=0;i<2;i++){const o=actx.createOscillator(),g=sndGain(0,pls.mur.f);o.type='square';o.frequency.value=2050;g.gain.setValueAtTime(0,t+i*0.14);g.gain.linearRampToValueAtTime(a*0.25,t+i*0.14+0.004);g.gain.setValueAtTime(a*0.25,t+i*0.14+0.07);g.gain.linearRampToValueAtTime(0,t+i*0.14+0.075);o.connect(g);o.start(t+i*0.14);o.stop(t+i*0.14+0.08);o.onended=()=>g.disconnect()}
  if(Math.random()<0.4)plsNoise(pls.mur.f,t+0.5,'bandpass',900,300,1.2,0.25,a*0.5)}
// a burst of the shared noise through a filter (from f0 to f1 Hz) with a quick attack and a decay, into dest
function plsNoise(dest,t,type,f0,f1,q,len,gain){const s=actx.createBufferSource(),b=sndFilter(type,f0,q),g=sndGain(0,dest);s.buffer=snd.noise;s.connect(b);b.connect(g);
  if(f1)b.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+0.005);g.gain.exponentialRampToValueAtTime(0.0008,t+len);
  s.start(t,Math.random()*1.5,len+0.03);s.onended=()=>{b.disconnect();g.disconnect()}}
function plsIndoors(dt,t,quiet){
  if((pls.rT-=dt)<=0){pls.rT=0.25;const c=camera.position;pls.r=typeof rmRoomAt==='function'&&!(typeof edOn!=='undefined'&&edOn)?rmRoomAt(c.x,c.z,c.y):null;pls.R=pls.r?plsRoomOf(pls.r):null}
  const r=pls.r;pls.inK+=((r?1:0)-pls.inK)*Math.min(1,dt*3);if(pls.inK<0.003)pls.inK=0;plsInK=pls.inK;
  if(!pls.inK){if(pls.tone)pls.tone.out.gain.setTargetAtTime(0,t,0.3);if(pls.mur&&pls.mur.src){pls.mur.g.gain.setTargetAtTime(0,t,0.3);if(!r){try{pls.mur.src.stop(t+1)}catch(e){}pls.mur.src=null}}return}
  const R=pls.R,kind=plsKind(R),vol=quiet*(TU.plsRoom??0.6);
  if(!pls.tone)pls.tone=plsToneBuild();pls.tone.out.gain.setTargetAtTime(vol*pls.inK*0.5,t,0.4);pls.tone.hum.gain.setTargetAtTime(kind==='store'||kind==='cafe'?1:0.15,t,0.5);
  // Harbor Light makes its own crowd (barlife.js); every other room with people in murmurs by how many
  const own=typeof bar==='object'&&bar.R&&bar.R===R,n=R&&!own?R.n||0:0;
  if(n>0)plsMurRender();
  if(!pls.mur){pls.mur={f:sndFilter('lowpass',3800,0.5),g:sndGain(0),src:null};pls.mur.f.connect(pls.mur.g);pls.mur.g.connect(snd.amb);pls.mur.g.connect(snd.ambSend)}
  const M=pls.mur,loud=kind==='pub'?1.3:kind==='eat'?1:kind==='cafe'?0.8:0.55,mv=vol*pls.inK*loud*Math.pow(Math.min(1,n/10),0.7);
  if(pls.murBuf&&n>1&&!M.src){const s=actx.createBufferSource();s.buffer=pls.murBuf;s.loop=true;s.playbackRate.value=0.94+Math.random()*0.12;s.connect(M.f);s.start(t,Math.random()*8);M.src=s}
  M.g.gain.setTargetAtTime(n>1?mv*1.4:0,t,0.4);
  // what the place does, now and then, more often the fuller it is
  if(n>0&&(pls.evT-=dt*(0.4+Math.min(1,n/8)))<=0){const a=vol*pls.inK,tt=t+0.02;
    if(kind==='pub'){pls.evT=1.5+Math.random()*5;plsTink(tt,1900+Math.random()*900,a*0.09*(0.5+Math.random()*0.5),[[1,1,0.3],[1.52,0.6,0.22],[2.31,0.4,0.16]]);if(Math.random()<0.3)plsTink(tt+0.09,2100+Math.random()*700,a*0.07,[[1,1,0.25],[1.52,0.5,0.2]])}
    else if(kind==='cafe'){pls.evT=2+Math.random()*6;if(Math.random()<0.12)plsNoise(M.f,tt,'bandpass',4200,2600,1.5,2.4,a*0.05);else plsTink(tt,1350+Math.random()*500,a*0.08,[[1,1,0.12],[2.7,0.5,0.06]])}
    else if(kind==='eat'){pls.evT=0.8+Math.random()*3;plsTink(tt,3200+Math.random()*1800,a*0.05,[[1,1,0.08],[1.9,0.6,0.05]]);if(Math.random()<0.25)plsTink(tt+0.12,2600+Math.random()*900,a*0.05,[[1,1,0.1]])}
    else if(kind==='store'){pls.evT=6+Math.random()*12;plsTill(tt,a)}
    else pls.evT=10}}
// ---------- the frozen lake ----------
// one sound out on the ice at (x, z): duller and later with distance, from its side; returns where to plug it in
function plsIceOut(x,z,g){const c=actx,dx=x-camera.position.x,dz=z-camera.position.z,d=Math.hypot(dx,dz)||1,air=sndFilter('lowpass',Math.max(900,14000/(1+d/40)),0.5,snd.amb),out=sndGain(g);
  out.connect(snd.ambSend);if(c.createStereoPanner){sndR.setFromMatrixColumn(camera.matrixWorld,0);const pn=c.createStereoPanner();pn.pan.value=clamp((dx*sndR.x+dz*sndR.z)/d*0.85,-0.85,0.85);out.connect(pn);pn.connect(air)}else out.connect(air);
  setTimeout(()=>{out.disconnect();air.disconnect()},6000);return {out,t:c.currentTime+0.02+d/1200,d}}
// the "pew" of a sheet singing as it cracks: the crack's high end arrives first and falls away (dispersion through the
// ice), ringing a few times off the far shore
function plsIcePew(O,a){const t0=O.t,f0=2200+Math.random()*1800,f1=160+Math.random()*180,len=0.35+Math.random()*0.5;
  for(let e=0;e<3;e++){const t=t0+e*(0.18+Math.random()*0.12),k=a*Math.pow(0.45,e),o=actx.createOscillator(),g=sndGain(0,O.out);o.type='sine';
    o.frequency.setValueAtTime(f0*(1-0.06*e),t);o.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(k,t+0.008);g.gain.exponentialRampToValueAtTime(0.0008,t+len+0.1);
    o.connect(g);o.start(t);o.stop(t+len+0.15);o.onended=()=>g.disconnect()}
  plsNoise(O.out,t0,'highpass',3000,0,0.7,0.05,a*0.6)}
// a deep boom as a long crack runs: a falling low tone and a rumble
function plsIceBoom(O,a){const t=O.t,o=actx.createOscillator(),g=sndGain(0,O.out),f=48+Math.random()*25;o.frequency.setValueAtTime(f*1.6,t);o.frequency.exponentialRampToValueAtTime(f,t+0.25);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(a,t+0.02);g.gain.exponentialRampToValueAtTime(0.0008,t+1.8);o.connect(g);o.start(t);o.stop(t+1.9);o.onended=()=>g.disconnect();
  plsNoise(O.out,t,'lowpass',380,90,0.7,2.2,a*0.8);plsNoise(O.out,t,'bandpass',1400,500,1,0.12,a*0.3)}
// a creak or a groan: a rough low tone wavering in pitch through a moving band, as the sheet shifts
function plsIceCreak(O,a){const t=O.t,len=0.5+Math.random()*1.2,o=actx.createOscillator(),b=sndFilter('bandpass',500+Math.random()*500,4),g=sndGain(0,O.out),f=35+Math.random()*50;o.type='sawtooth';
  o.frequency.setValueAtTime(f,t);for(let i=1;i<=6;i++)o.frequency.linearRampToValueAtTime(f*(0.75+Math.random()*0.6),t+len*i/6);b.frequency.linearRampToValueAtTime(300+Math.random()*900,t+len);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(a*0.5,t+len*0.2);g.gain.linearRampToValueAtTime(a*0.35,t+len*0.7);g.gain.linearRampToValueAtTime(0,t+len);
  o.connect(b);b.connect(g);o.start(t);o.stop(t+len+0.05);o.onended=()=>{b.disconnect();g.disconnect()}}
function plsLakeIce(dt,t,quiet){if(typeof lkSheet!=='object'||lkSheet.s<=0.05||typeof amb!=='object'||!amb||!amb.ice)return;
  const near=amb.lake*amb.ice;if(near<0.05||!quiet||(TU.plsIce??0.7)<=0)return;
  // the ice talks most as the air warms or cools fast (an hour round dawn and dusk) and in hard cold
  const h=typeof townHour==='function'?townHour():12,T=typeof smo==='object'?smo.T:25,turn=Math.max(Math.exp(-(((h-7.5)/1.4)**2)),Math.exp(-(((h-17.5)/1.6)**2))),cold=ss(30,5,T);
  if((pls.iceT-=dt*(0.35+1.2*turn+0.5*cold)*near)>0)return;pls.iceT=3+Math.random()*9;
  // somewhere out on the sheet round you
  const a0=Math.random()*Math.PI*2;let x=0,z=0,ok=false;for(let k=0;k<6&&!ok;k++){const ang=a0+k*1.05,r=25+Math.random()*150;x=camera.position.x+Math.cos(ang)*r;z=camera.position.z+Math.sin(ang)*r;ok=lkSheetAt(x,z)>0.9}
  if(!ok)return;const v=quiet*(TU.plsIce??0.7),O=plsIceOut(x,z,1),k=v/(1+(O.d/90)**2),p=Math.random();
  if(p<0.45)plsIcePew(O,k*0.5);else if(p<0.7)plsIceBoom(O,k*0.9);else plsIceCreak(O,k*2.5)}
// ---------- footsteps (ambience.js ambStep asks here first; true when it played the step) ----------
function plsStep(t,k,fx,x,z){
  // indoors: boards under a boot, a heel and the floor's knock
  if(typeof rmRoomAt==='function'&&rmRoomAt(x,z,wk.y+0.3)){plsNoise(amb.stepG,t,'bandpass',1500+500*Math.random(),900,2.2,0.05,0.35*k*fx);
    const o=actx.createOscillator(),g=sndGain(0,amb.stepG),f=120+30*Math.random();o.frequency.setValueAtTime(f*1.4,t);o.frequency.exponentialRampToValueAtTime(f,t+0.04);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.3*k*fx,t+0.004);g.gain.exponentialRampToValueAtTime(0.001,t+0.12);o.connect(g);o.start(t);o.stop(t+0.14);o.onended=()=>g.disconnect();return true}
  // on the lake ice: a crisp tick and the faint knock of the sheet under you
  if(typeof lkIceTop==='function'&&Math.abs(wk.y-lkIceTop(x,z))<0.15){plsNoise(amb.stepG,t,'highpass',2500,0,0.8,0.04,0.3*k*fx);plsNoise(amb.stepG,t,'bandpass',700,400,3,0.12,0.18*k*fx);
    if(Math.random()<0.08){const O=plsIceOut(x+2,z+2,1);plsIceCreak(O,0.3*fx)}return true}
  // snow lying: the crunch of it packing under the boot (a run of tiny ticks)
  const snow=typeof snowPack==='function'?snowPack():0;if(snow>0.3&&!(wk.y>hAt(x,z)+0.3)){const n=7+(Math.random()*6|0),len=0.13+0.05*Math.random(),a=0.22*k*fx*Math.min(1,snow*1.4);
    for(let i=0;i<n;i++)plsNoise(amb.stepG,t+len*i/n*(0.7+0.6*Math.random()),'bandpass',1400+2600*Math.random(),0,2,0.025,a*(0.5+0.5*Math.random()));
    plsNoise(amb.stepG,t,'lowpass',500,0,0.7,0.08,a*0.8);return true}
  // a wet road or sidewalk in the rain: the step as it would be, and a small splash with it
  const r=typeof weather==='object'?weather.r||0:0;if(r>0.15&&typeof roadAmt==='function'&&roadAmt(x,z)>0.5)plsNoise(amb.stepG,t+0.01,'bandpass',1800+800*Math.random(),700,1.4,0.11,0.18*k*fx*ss(0.15,0.6,r));
  return false}
// ---------- town traffic ----------
function plsCarsBuild(){pls.cars=[];for(let i=0;i<3;i++){const v=sndVoice(),e=sndEngine('p_idle','p_run',700,2600,v.eng),tg=sndGain(0,v.fx),tf_=sndFilter('lowpass',500,0.6,tg),s=actx.createBufferSource();
    s.buffer=snd.noise;s.loop=true;s.playbackRate.value=0.6;s.connect(tf_);s.start(0,Math.random()*2);e.rpm=700;pls.cars.push({v,e,tg,tf:tf_,c:null});snd.voices.push(v)}sndApply()}
function plsTraffic(dt,t,quiet){if(typeof tf!=='object'||!tf.drive)return;const cx=camera.position.x,cz=camera.position.z,vol=TU.plsCars??0.6;
  // the cars near enough to hear (engines run whatever the car is doing but parked), nearest first
  const near=[];if(vol>0)for(const c of tf.drive){if(c.st==='park'&&c.v<0.05||c.wreck)continue;const d=Math.hypot(c.x-cx,c.z-cz);if(d<80)near.push([d,c])}
  if(!near.length&&!pls.cars)return;if(!pls.cars){if(!snd.buf.p_idle)return;plsCarsBuild()}
  near.sort((a,b)=>a[0]-b[0]);const want=near.slice(0,3).map(q=>q[1]);
  for(const V of pls.cars)if(V.c&&want.indexOf(V.c)<0)V.c=null;
  for(const c of want)if(!pls.cars.some(V=>V.c===c)){const V=pls.cars.find(V=>!V.c);if(V){V.c=c;V.e.rpm=700+c.v*120}}
  const lift=typeof plsInK==='number'?1-0.75*plsInK:1;
  for(const V of pls.cars){const c=V.c;if(!c){V.v.g.gain.setTargetAtTime(0,t,0.2);sndEngineTo(V.e,V.e.rpm,0,0,t);V.tg.gain.setTargetAtTime(0,t,0.2);continue}
    sndPlace(V.v,c.x,0.6+(c.y||baseHeight(c.x,c.z)),c.z,t);const sp=Math.max(0,c.v),acc=sp-(V.sp??sp);V.sp=sp;
    const rT=Math.min(2400,720+sp*125+Math.max(0,acc/dt)*60);V.e.rpm+=(rT-V.e.rpm)*Math.min(1,dt*3);
    sndEngineTo(V.e,V.e.rpm,Math.min(1,Math.max(0,acc/dt)*0.4+0.15),quiet*vol*0.45*lift,t);
    V.tf.frequency.setTargetAtTime(250+sp*45,t,0.2);V.tg.gain.setTargetAtTime(quiet*vol*lift*Math.min(1,sp/10)*0.55,t,0.2)}}
// ---------- each frame, from sound.js updateSound ----------
function plsTick(dt,t,quiet){if(!snd||!snd.ready||!actx||!amb||!snd.noise)return;
  plsIndoors(dt,t,quiet);plsLakeIce(dt,t,quiet);plsTraffic(dt,t,quiet)}
