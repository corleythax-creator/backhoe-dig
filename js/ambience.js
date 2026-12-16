// Corley's Island: the sound of the place, on sound.js's mixer and the Nature slider: wind (stronger up high and in a
// storm, in slow gusts), birds by day, crickets by night and frogs near the water, waves lapping whichever shore is near
// (from the side it is on), gulls over the lake, rain in two strengths (muffled on the roof from the cab view), and
// footsteps on foot by surface: gravel and dirt, grass, mud (a squelch), bridge decks (a hollow knock), or wading. All recordings (sounds/, tools/sounds.py).
// Each bed plays its loop twice from different points, panned apart, so it is wide rather than one point in the middle.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
let ambNight=0,amb=null;
// daynight.js tells it how far into the night it is (0 day to 1 night), every frame
function dnSndTick(dt,k){ambNight=k}
function ambBed(n,lp){const g=sndGain(0,snd.amb),f=sndFilter('lowpass',lp||16000,0.5,g);
  for(const p of [-0.55,0.55]){const pn=actx.createStereoPanner?actx.createStereoPanner():null;if(pn){pn.pan.value=p;pn.connect(f);sndLoopSrc(n,pn)}else sndLoopSrc(n,f)}
  return {g,f}}
function ambBuild(){
  amb={wind:ambBed('wind',2500),birds:ambBed('birds'),crickets:ambBed('crickets'),frogs:ambBed('frogs'),rain:ambBed('rain'),rainH:ambBed('rain_h'),gust:0.5,gustV:0,
    lapG:sndGain(0,snd.amb),lake:0,lakePan:0,lakeT:0,gullT:8,phase:0,landT:0};
  amb.lapP=actx.createStereoPanner?actx.createStereoPanner():null;amb.lapF=sndFilter('lowpass',9000,0.5,amb.lapG);
  if(amb.lapP){amb.lapP.connect(amb.lapF);sndLoopSrc('lap',amb.lapP)}else sndLoopSrc('lap',amb.lapF);
  amb.lapG.connect(snd.ambSend);
  amb.stepG=sndGain(1,snd.dry);
}
// how near the lake is (0 to 1) and which side it is on, from the ground round the camera: a few rings of samples
// and how much of that water is frozen over (amb.ice, 0 to 1: lake.js lkSheetAt), which stills the lapping and the gulls
const AMB_RING=[[8,1],[20,0.65],[40,0.35],[70,0.15]];
function ambLake(){const cx=camera.position.x,cz=camera.position.z,iced=typeof lkSheetAt==='function'&&lkSheet.s>0;let near=hAt(cx,cz)<WATER?1:0,px=0,pz=0,wa=0,wi=0;
  for(const [r,w] of AMB_RING)for(let k=0;k<8;k++){const a=k*Math.PI/4,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;
    if(hAt(x,z)<WATER-0.2){near=Math.max(near,w);px+=Math.cos(a)*w;pz+=Math.sin(a)*w;wa+=w;if(iced)wi+=w*lkSheetAt(x,z)}}
  amb.ice=wa>0?wi/wa:iced&&near>0.5?lkSheetAt(cx,cz):0;
  sndR.setFromMatrixColumn(camera.matrixWorld,0);const l=Math.hypot(px,pz);
  amb.lake=near;amb.lakePan=l>0.01&&near<1?clamp((px*sndR.x+pz*sndR.z)/l*0.7,-0.7,0.7):0}
// one footstep at the walker's feet, by what is under them
function ambStep(t,k){const x=wk.x,z=wk.z,g=hAt(x,z),fx=sndVol(sndCfg.fx);
  if(lakeY(x,z)>wk.y+0.08&&!(typeof lkIceTop==='function'&&lkIceTop(x,z)>wk.y-0.15)){sndShot('slap',amb.stepG,t,1.1+0.3*Math.random(),0.5*k*fx);return}
  // indoors, on the ice, in snow (placesnd.js): their own steps
  if(typeof plsStep==='function'&&plsStep(t,k,fx,x,z))return;
  // on a bridge deck, a dock or the covered footbridge: a hollow knock off the boards
  if(Math.abs(wk.y-deckAt(x,z))<0.15){ambKnock(t,k,fx);return}
  const hard=wk.y>g+0.3;// on a block
  // in mud (the soil water, water.js and mud.js, not the paint): a squelch, the boot sucking out after it
  if(!hard&&mudAt(x,z)>TU.stepMud){ambSquelch(t,k,fx);return}
  const m=paintAt(x,z),id=m?MAT_LIST[m-1].id:'',soft=!m&&Math.abs(g-h0At(x,z))<0.04&&roadAmt(x,z)<0.5||/grass|sod|lawn|moss|clover|meadow/.test(id);
  sndShot(soft&&!hard?'step_s':'step_g',amb.stepG,t,(hard?0.85:1)*(0.92+0.16*Math.random()),(soft?0.55:0.45)*k*fx)}
// a short burst of the shared noise through a filter, with a quick attack and a decay (from f0 to f1 Hz if f1 is given)
function ambNoise(t,type,f0,f1,q,len,gain){const s=actx.createBufferSource(),b=sndFilter(type,f0,q),g=sndGain(0,amb.stepG);s.buffer=snd.noise;s.connect(b);b.connect(g);
  if(f1)b.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+0.006);g.gain.exponentialRampToValueAtTime(0.001,t+len);
  s.start(t,Math.random()*1.5,len+0.02);s.onended=()=>{b.disconnect();g.disconnect()}}
// a boot on a deck: the thump of the boards (a falling low tone), their hollow ring and the scuff of the sole
function ambKnock(t,k,fx){const o=actx.createOscillator(),g=sndGain(0,amb.stepG),f=88+30*Math.random();o.type='sine';
  o.frequency.setValueAtTime(f*1.7,t);o.frequency.exponentialRampToValueAtTime(f,t+0.05);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.55*k*fx,t+0.004);
  g.gain.exponentialRampToValueAtTime(0.001,t+0.24);o.connect(g);o.start(t);o.stop(t+0.26);o.onended=()=>g.disconnect();
  ambNoise(t,'bandpass',330+90*Math.random(),0,7,0.16,0.5*k*fx);sndShot('step_g',amb.stepG,t,0.8+0.1*Math.random(),0.16*k*fx)}
// a boot in mud: a wet slap going down, then the suck as it pulls free
function ambSquelch(t,k,fx){sndShot('slap',amb.stepG,t,0.55+0.15*Math.random(),0.42*k*fx);
  ambNoise(t,'lowpass',700,0,0.7,0.09,0.3*k*fx);ambNoise(t+0.07+0.05*Math.random(),'bandpass',1900+400*Math.random(),380,4,0.16,0.35*k*fx)}
// how loud each bed is for the season (the real day, season.js), the hour, the air (smoke.js airTemp) and snow lying
function ambSeason(){const d=typeof seasonDay==='function'?seasonDay():180,h=typeof townHour==='function'?townHour():12,
    T=typeof smo==='object'?smo.T:65,band=(a,b,e)=>ss(a-e,a+e,d)*(1-ss(b-e,b+e,d)),snow=typeof seasonCold==='function'?seasonCold()[1]:0;
  const spring=band(75,170,12),chorus=spring*ss(4.3,5.2,h)*(1-ss(7,8.5,h));
  amb.seas={birds:(0.35+0.65*band(70,290,18))*(1+1.3*chorus),crickets:band(165,275,14)*ss(52,64,T),
    frogs:(0.25+0.75*spring+0.35*band(170,230,10))*ss(42,55,T),bare:1-band(105,315,10),hush:1-0.55*ss(0.1,0.6,snow)}}
function ambTick(dt,t,quiet){
  if(!amb){if(!snd.buf.wind)return;ambBuild()}
  // indoors (placesnd.js plsInK) the outside is quieter and duller through the walls
  const r=weather.r,dry=1-ss(0.05,0.4,r),cab=camMode==='cab'&&mode!=='walk',walls=typeof plsInK==='number'?plsInK:0,inside=(cab?0.45:1)*(1-0.8*walls),dull=1-0.85*walls;
  amb.birds.f.frequency.setTargetAtTime(16000*dull,t,0.4);amb.crickets.f.frequency.setTargetAtTime(16000*dull,t,0.4);amb.frogs.f.frequency.setTargetAtTime(16000*dull,t,0.4);amb.lapF.frequency.setTargetAtTime(9000*dull,t,0.4);
  const day=ss(-4,8,dn.el)*(edOn?0.6:1),lift=ss(-5,25,camera.position.y);
  // the season and the weather (ambSeason, every 2 s): birds fewer in winter, a dawn chorus in spring; crickets on
  // warm summer nights, frogs loudest in spring; wind brighter through bare branches; snow on the ground hushes it all
  if((amb.seasT=(amb.seasT||0)-dt)<=0){amb.seasT=2;ambSeason()}const S=amb.seas;
  if((amb.lakeT-=dt)<=0){amb.lakeT=0.5;ambLake()}
  // wind: a slow random walk of gusts, stronger up on the mesa and in a storm
  amb.gustV+=((Math.random()-0.5)*1.2-amb.gustV*0.6)*dt;amb.gust=clamp(amb.gust+amb.gustV*dt,0,1);
  const wv=(0.25+0.35*lift+0.5*ss(0.2,1,r))*(0.6+0.6*amb.gust);
  amb.wind.g.gain.setTargetAtTime(quiet*inside*wv*0.55*S.hush*(1+0.25*S.bare),t,0.4);amb.wind.f.frequency.setTargetAtTime(cab?900:(1200+2400*amb.gust)*(1+0.6*S.bare)*(0.6+0.4*S.hush)*(1-0.7*walls),t,0.4);
  amb.birds.g.gain.setTargetAtTime(quiet*inside*day*dry*(1-0.5*amb.lake)*0.45*S.birds*S.hush,t,0.8);
  amb.crickets.g.gain.setTargetAtTime(quiet*inside*ambNight*dry*0.35*S.crickets,t,0.8);
  amb.frogs.g.gain.setTargetAtTime(quiet*inside*ambNight*dry*(0.12+0.5*amb.lake)*S.frogs,t,0.8);
  // the lake lapping the shore nearest you, from its side; livelier when the wind is up
  amb.lapG.gain.setTargetAtTime(quiet*inside*amb.lake*(1-(amb.ice||0))*(0.5+0.3*ss(0.2,1,r))*0.8,t,0.6);if(amb.lapP)amb.lapP.pan.setTargetAtTime(amb.lakePan,t,0.6);
  // rain: light rain comes in first, the heavy layer with the downpour; on the cab roof it is duller and closer
  // on foot under a roof (rain.js finds it in the shelter map) the rain is on the roof over you: a duller, nearer drum
  // with drops pattering on the boards and dripping off the eaves, deeper the lower the roof
  const roof=!cab&&rcRoof>0&&r>0.03,rk=roof?ss(9,2.5,rcRoof):0;amb.roof=(amb.roof||0)+((roof?1:0)-(amb.roof||0))*Math.min(1,dt*2);const ro=amb.roof;
  amb.rain.g.gain.setTargetAtTime(quiet*ss(0,0.5,r)*0.6*(cab?0.8:1+0.25*ro),t,0.5);amb.rainH.g.gain.setTargetAtTime(quiet*ss(0.35,1,r)*0.75*(cab?1.2:1+0.3*ro),t,0.5);
  amb.rain.f.frequency.setTargetAtTime(cab?1600:roof?2600-900*rk:16000,t,0.2);amb.rainH.f.frequency.setTargetAtTime(cab?1100:roof?1900-700*rk:16000,t,0.2);
  if(ro>0.2&&quiet){amb.patT=(amb.patT||0)-dt*(6+30*r)*ro;while(amb.patT<0){amb.patT+=0.4+Math.random()*0.8;const fx=sndVol(sndCfg.amb),tt=t+Math.random()*0.05;
      if(Math.random()<0.8)ambNoise(tt,'bandpass',900+1800*Math.random()-500*rk,0,6,0.03+0.03*Math.random(),(0.05+0.08*Math.random())*ro*fx);
      else ambNoise(tt,'bandpass',2400+1200*Math.random(),1400,9,0.09,0.06*ro*fx)}}
  // a gull now and then over the lake by day
  if((amb.gullT-=dt)<=0){amb.gullT=7+Math.random()*18;if(amb.lake*(1-(amb.ice||0))>0.25&&day>0.5&&dry>0.5&&quiet&&walls<0.5){const pn=actx.createStereoPanner?actx.createStereoPanner():null,d=0.25+0.75*Math.random();
    let o=snd.amb;if(pn){pn.pan.value=Math.random()*1.6-0.8;pn.connect(snd.amb);o=pn;setTimeout(()=>pn.disconnect(),4000)}sndShot('gull',o,t+0.02,0.9+0.2*Math.random(),0.35*d*amb.lake)}}
  // footsteps: one each time a foot comes down, louder running; a heavier one landing a jump; strokes swimming
  const walking=mode==='walk'&&!wk.inside&&!bench.on,ph=Math.floor(wk.phase/Math.PI);
  if(walking&&ph!==amb.phase){const k=wk.swim?0.5:Math.min(1,0.45+wk.spd/8);if(wk.swim)sndShot('slap',amb.stepG,t,0.9+0.2*Math.random(),0.35*sndVol(sndCfg.fx));else if(wk.ground&&wk.spd>0.25)ambStep(t,k)}
  amb.phase=ph;if(walking&&wk.landT>0.15&&amb.landT<=0.15){ambStep(t,1);ambStep(t+0.05,0.8)}amb.landT=wk.landT;
}
// (town detail 158) a shop door's bell: a small brass bell on a spring over the door, struck two or three times as the
// door swings (townfolk.js tfGoIn/tfExit, timed to when the customer reaches the door), heard within about 80 ft,
// panned to where it is. Two bright partials and a clapper's tick, made here: no recording
function ambBell(x,z,delay){if(!snd||!snd.ready||!sndCfg.on||!amb||actx.state!=='running')return;const cx=camera.position.x,cz=camera.position.z,d=Math.hypot(x-cx,z-cz);if(d>25)return;
  const k=Math.pow(1-d/25,1.6)*sndVol(sndCfg.fx)*0.22,t0=actx.currentTime+Math.max(0,delay||0),out=sndGain(1,snd.dry);let pn=null;
  if(actx.createStereoPanner){pn=actx.createStereoPanner();const yaw=Math.atan2(x-cx,z-cz),fw=camera.getWorldDirection(ambBellV),fy=Math.atan2(fw.x,fw.z);pn.pan.value=Math.max(-0.9,Math.min(0.9,-Math.sin(yaw-fy)));pn.connect(out)}
  const dst=pn||out,n=2+(Math.random()<0.5?1:0),f0=2350+Math.random()*300;
  for(let i=0;i<n;i++){const t=t0+i*(0.11+0.05*Math.random()),a=k*(i?0.55:1);
    for(const [m,g,dk] of [[1,1,0.9],[2.76,0.45,0.35],[5.4,0.2,0.15]]){const o=actx.createOscillator(),gg=sndGain(0,dst);o.type='sine';o.frequency.value=f0*m;
      gg.gain.setValueAtTime(0,t);gg.gain.linearRampToValueAtTime(a*g,t+0.003);gg.gain.exponentialRampToValueAtTime(0.0005,t+dk);o.connect(gg);o.start(t);o.stop(t+dk+0.05);o.onended=()=>gg.disconnect()}}
  setTimeout(()=>{out.disconnect();if(pn)pn.disconnect()},(Math.max(0,delay||0)+2)*1000)}
const ambBellV=new THREE.Vector3();
