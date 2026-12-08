// Corley's Island: the day's wind, which you can see. Each real day (isle.js) has its own wind, rolled from the date: a
// way it blows from (mostly from the south and west, as on a Midwestern lake) and a strength from near calm to a stiff
// breeze, lighter at night and strongest in the afternoon. Before a stormy day's storm it builds through the late
// morning, and under the clouds and rain it blows harder still. It drives what already moved in the breeze: the rain's
// slant (rain.js rainWind), the trees' lean and flutter (trees.js), and now the field grass, the lawns and the tall grass
// (WIND_U: its way and how hard), and the flag on Harbor Square, which streams out from the pole the way the wind goes
// and flaps harder as it rises. TU.windDay scales it (0 calm). Only how it looks: nothing is saved.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const DWIND={x:0.8,z:0.6,s:2.2,want:2.2,day:-1,base:2.2,from:0,t:0,flag:null,fT:0};
const windSS=(x,a,b)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// the day's own wind: m/s and the way it blows toward (radians, 0 = toward +z)
function windDay(no){const r1=isleR(no,7),r2=isleR(no,8),r3=isleR(no,9);
  // from the south-west most days (blowing toward the north-east, -z +x), now and then from the north-west or east
  const from=r3<0.6?Math.PI*1.25+(r2-0.5)*1.2:r3<0.85?Math.PI*1.75+(r2-0.5)*0.9:Math.PI*0.5+(r2-0.5)*1.0;
  return{s:1.2+6.5*Math.pow(r1,1.6),to:from+Math.PI}}
// how hard it blows now (m/s, before gusts)
function windNow(){const c=isleCal(),h=typeof townHour==='function'?townHour():12;if(c.no!==DWIND.day){DWIND.day=c.no;const d=windDay(c.no);DWIND.base=d.s;DWIND.to=d.to}
  // lighter at night, strongest mid-afternoon
  let s=DWIND.base*(0.55+0.45*windSS(h,7,13)*(1-windSS(h,18,23)));
  // a stormy day: it builds from mid-morning until the storm comes in, and blows through it
  if(typeof isleStormy==='function'&&weather.mode==='auto'&&isleStormy()&&ISLE.st.storm!==c.no)s+=7*windSS(h,9.5,13);
  s+=6*windSS(weather.c,0.45,0.95)+4*windSS(weather.r,0.1,0.8);
  return s*(TU.windDay??1)}
// every frame: ease toward it, and set the shared numbers; the flag's cloth
function windTick(dt){if((DWIND.t-=dt)<=0){DWIND.t=1;DWIND.want=windNow()}
  DWIND.s+=(DWIND.want-DWIND.s)*Math.min(1,dt*0.2);DWIND.x=Math.sin(DWIND.to||0);DWIND.z=Math.cos(DWIND.to||0);
  // the grass: 1 at the old light breeze (2.2 m/s), up to about three times in a gale, a gentle stir in a calm
  WIND_U.uWS.value=Math.max(0.35,Math.min(3,0.35+0.3*DWIND.s));
  windFlagTick(dt)}
// ---------- the flag on Harbor Square ----------
// square.js builds it as a plane hung from the pole's top; here it is waved: each point back from the pole swings out
// in a travelling wave whose speed and size follow the wind, and the whole flag turns to stream away from the pole
const windFlagU={uT:{value:0},uS:{value:1}};
function windFlagFind(){if(DWIND.flag!==null)return DWIND.flag;DWIND.flag=false;
  scene.traverse(o=>{if(!DWIND.flag&&o.isMesh&&o.geometry&&o.geometry.type==='PlaneGeometry'&&o.material&&o.material.map&&o.material.map.isCanvasTexture&&o.geometry.parameters&&Math.abs(o.geometry.parameters.width-2.3)<1e-3&&Math.abs(o.geometry.parameters.height-1.2)<1e-3)DWIND.flag=o});
  const f=DWIND.flag;if(!f)return f;
  // turn it about the pole (its near edge, 1.2 m back from its middle)
  const g=new THREE.PlaneGeometry(2.3,1.2,16,6);g.translate(1.15,0,0);f.geometry.dispose();f.geometry=g;
  f.userData.pole=new THREE.Vector3(f.position.x-1.2+0.05,f.position.y,f.position.z);f.position.copy(f.userData.pole);
  const m=f.material;m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,windFlagU);
    sh.vertexShader='uniform float uT,uS;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  float fu=position.x/2.3,fa=0.05+0.28*min(uS,2.5)/2.5;
  transformed.z+=fu*fa*(sin(fu*7.0-uT*(3.0+1.6*uS))+0.35*sin(fu*13.0-uT*(5.0+2.0*uS)+position.y*2.0));
  transformed.y-=fu*fu*0.55*max(0.0,1.0-uS*0.6);transformed.x*=1.0-0.06*fa*fu;`).replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
  {float fu=position.x/2.3,fa=0.05+0.28*min(uS,2.5)/2.5;objectNormal=normalize(vec3(-fa*7.0/2.3*cos(fu*7.0-uT*(3.0+1.6*uS))*fu,0.0,1.0));}`)};
  m.customProgramCacheKey=()=>'windflag';m.needsUpdate=true;f.frustumCulled=false;return f}
function windFlagTick(dt){if((DWIND.fT-=dt)>0&&!DWIND.flag)return;if(!DWIND.flag){DWIND.fT=2;if(!windFlagFind())return}
  const f=DWIND.flag,s=DWIND.s/4;windFlagU.uS.value=s;windFlagU.uT.value=(windFlagU.uT.value+dt)%1000;
  // stream the way the wind blows: the flag's +x along it
  f.rotation.y=Math.atan2(-DWIND.z,DWIND.x)}
