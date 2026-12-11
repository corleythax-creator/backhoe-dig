// Corley's Island: rooms behind far windows (graphics idea 79). Past the distance where a Daylight building's furniture
// is drawn (BF_NEAR), its windows showed empty rooms, and past its insides' (TU.bfIn) straight through to nothing much. Now each pane of the town's
// glass shows a room behind it, worked out in the glass's own shader (no extra draw, no extra light): a box 12 ft wide,
// 10 ft high and 15 ft deep behind each stretch of wall, its floor, ceiling, side walls and back wall found where the
// view's ray meets them, each room its own wall colour and blind, darker toward the back. By day it takes the sky's light
// through the window; at night a share of the rooms is lit: half go by the share the town's homes have lit at this hour (roomlights.js,
// v541: kitchens at dinner, living rooms through the evening, bedrooms late), half are shops' and offices' lit dusk to dawn, warm, with the light strongest near the
// ceiling. It fades in between 150 and 200 ft from the eye (TU.frNear;
// furniture is drawn within 100 ft), so near buildings keep their real rooms, and the glass's own reflection stays on top of it by Fresnel. Graphics `farRooms` (off on Low), Tuning `frK`.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const FR_U={uFr:{value:new THREE.Vector4(80,100,1,0)},uFrAmb:{value:new THREE.Color(0.2,0.2,0.2)},uFrLit:{value:new THREE.Vector4(0,0,0,0)},uFrSun:{value:new THREE.Vector4(0,1,0,0)}};
const FR_MATS=new Set();let frOn=true;
const FR_VS='#include <project_vertex>\n#ifdef BF_ROOMS\n{vec4 fw=vec4(transformed,1.0);vec3 fn=objectNormal;\n#ifdef USE_INSTANCING\nfw=instanceMatrix*fw;fn=mat3(instanceMatrix)*fn;\n#endif\nvFrW=(modelMatrix*fw).xyz;vFrN=mat3(modelMatrix)*fn;}\n#endif\n';
// a room behind the glass: the view's ray from the pane into a box per cell of the wall (x along the wall, y up, z in)
const FR_FS=`#ifdef BF_ROOMS
{{
float frD=distance(vFrW,cameraPosition),frK=smoothstep(uFr.x,uFr.y,frD)*uFr.z;vec3 fn=vFrN;fn.y=0.0;

 if(frK>0.001&&dot(fn,fn)>0.25){fn=normalize(fn);vec3 rd=normalize(vFrW-cameraPosition);if(dot(fn,rd)>0.0)fn=-fn;
  vec3 ft=vec3(-fn.z,0.0,fn.x),cs=vec3(3.66,3.05,4.6),dd=vec3(dot(rd,ft),rd.y,max(-dot(rd,fn),0.05))/cs;
  vec3 p=vec3(dot(vFrW,ft),vFrW.y-0.15,0.0)/cs;vec2 cell=floor(p.xy);vec3 f=vec3(fract(p.xy),0.0);
  float tx=(dd.x>0.0?1.0-f.x:-f.x)/(abs(dd.x)<1e-5?1e-5:dd.x),ty=(dd.y>0.0?1.0-f.y:-f.y)/(abs(dd.y)<1e-5?1e-5:dd.y),tz=1.0/dd.z;
  float tm=min(tx,min(ty,tz));
vec3 h=f+dd*tm;float wd=floor(dot(vFrW,fn)*0.5+0.5);
  vec2 hs=cell+vec2(wd*7.31,wd*3.17+uFrLit.w);float r1=fract(sin(dot(hs,vec2(12.9898,78.233)))*43758.5453),r2=fract(sin(dot(hs,vec2(39.346,11.135)))*24634.6345),
   r3=fract(sin(dot(hs,vec2(73.156,52.235)))*12854.4183);
  vec3 wall=mix(mix(vec3(0.74,0.69,0.6),vec3(0.62,0.66,0.68),r1),vec3(0.7,0.6,0.5),r2*r2);vec3 c;
  if(tm==ty)c=dd.y>0.0?vec3(0.86,0.85,0.82):mix(vec3(0.36,0.25,0.17),vec3(0.5,0.47,0.43),r2);else if(tm==tx)c=wall*0.82;else c=wall*(0.9+0.1*sin(h.x*25.0)*step(0.7,r3));
  // something against the back wall (a sofa, a bed, a dresser): a darker band low across it, some rooms
  if(tm==tz&&h.y<0.32&&abs(h.x-0.5)<0.25+0.15*r1&&r3>0.3)c=mix(vec3(0.3,0.26,0.24),vec3(0.42,0.36,0.3),r2);
  float sh=1.0-0.55*h.z;bool lit=r2<uFrLit.x;
  vec3 room=c*sh*(uFrAmb+(lit?uFrLit.y*vec3(1.0,0.7,0.42)*(0.45+0.7*h.y):vec3(0.0)));
  // a blind pulled part way down, lit through from inside at night
  float bl=1.0-r3*0.7;if(r1>0.45&&f.y>bl){vec3 bc=mix(vec3(0.82,0.78,0.7),vec3(0.66,0.68,0.66),r2);room=bc*(uFrAmb*0.9+(lit?uFrLit.y*vec3(1.0,0.72,0.45)*0.5:vec3(0.0)));}
  

  float fr=0.04+0.96*pow(1.0-abs(dot(rd,fn)),5.0);
  // the glass as it showed (its light times its opacity) over the room, which takes the place of what was behind it
  float fa=mix(diffuseColor.a,1.0,frK);outgoingLight=(outgoingLight*diffuseColor.a+room*(1.0-fr)*frK)/fa;diffuseColor.a=fa;
  // (item 242) far windows flash gold as the sun goes down: a pane that throws the low sun roughly your way (a wide
  // lobe, as old glass is never flat) lights up, the way a far shore's windows do at sunset
  if(uFrSun.w>0.001)outgoingLight+=vec3(1.0,0.7,0.34)*(pow(max(dot(reflect(rd,fn),uFrSun.xyz),0.0),20.0)*uFrSun.w*frK);}}
 // (item 226) dust and old wipe marks on the glass catch a low sun: a warm veil, streaked where a cloth went, with
 // specks, on the side the sun strikes and fainter seen from behind it
 if(uFr.w>0.001){vec3 gn=vFrN;gn.y=0.0;if(dot(gn,gn)>0.25){gn=normalize(gn);float gs=dot(gn,uFrSun.xyz),gv=dot(gn,normalize(vFrW-cameraPosition));
  float gf=gs*gv<0.0?abs(gs):abs(gs)*0.55;vec2 gq=vec2(dot(vFrW,vec3(-gn.z,0.0,gn.x)),vFrW.y);
  float gd=0.5+0.5*sin(gq.x*7.0+sin(gq.y*1.3)*2.4)*sin(gq.x*2.31+gq.y*5.7),gg=fract(sin(dot(floor(gq*110.0),vec2(12.9898,78.233)))*43758.5453);
  float du=gf*uFr.w*(0.3+0.5*gd+0.2*gg*gg);outgoingLight+=vec3(1.0,0.86,0.66)*du;diffuseColor.a=min(1.0,diffuseColor.a+du*0.5);}}
}
#endif
`;
function frGlass(m){return m&&m.isMeshStandardMaterial&&(m.transmission>0||(m.transparent&&m.opacity<0.9)||/glass|window/i.test(m.name||''))}
function frPatch(m){if(!frGlass(m)||m.userData.frP)return;m.userData.frP=true;FR_MATS.add(m);const old=m.onBeforeCompile;m.defines=Object.assign({},m.defines);if(frOn)m.defines.BF_ROOMS='';
  m.onBeforeCompile=function(sh,r){if(old)old.call(this,sh,r);Object.assign(sh.uniforms,FR_U);
    sh.vertexShader=sh.vertexShader.replace('void main() {','#ifdef BF_ROOMS\nvarying vec3 vFrW,vFrN;\n#endif\nvoid main() {').replace('#include <project_vertex>',FR_VS);
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','#ifdef BF_ROOMS\nvarying vec3 vFrW,vFrN;uniform vec4 uFr,uFrLit;uniform vec4 uFrSun;uniform vec3 uFrAmb;\n#endif\nvoid main() {').replace('#include <opaque_fragment>',FR_FS+'#include <opaque_fragment>').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n#ifdef BF_ROOMS\nif(uFrLit.z>0.0001)normal=normalize(normal+uFrLit.z*vec3(sin(vFrW.x*2.3+vFrW.z*2.9+sin(vFrW.y*1.9)*1.7),sin(vFrW.y*3.1+(vFrW.x-vFrW.z)*1.3),0.0));\n#endif')};
  m.needsUpdate=true}
function frGfx(on){on=on!==false;if(on===frOn)return;frOn=on;for(const m of FR_MATS){if(on)m.defines.BF_ROOMS='';else delete m.defines.BF_ROOMS;m.needsUpdate=true}}
// twice a second: where they fade in, the light through the windows, and how many rooms are lit now (the town's homes')
const FR={t:0};
function frTick(dt,lamp){if(!frOn||!FR_MATS.size)return;FR.t-=dt;if(FR.t>0)return;FR.t=0.5;const U=FR_U,near=TU.frNear??45;
  {const el=typeof dn==='object'?dn.el:40,c=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)));U.uFr.value.set(near,near+15,TU.frK??1,0.11*(TU.winDust??1)*c(el,0,4)*(1-c(el,14,28))*(typeof rainSunI==='object'?rainSunI.value:1))}
  {const el=typeof dn==='object'?dn.el:40,k=(TU.winFlash??1)*Math.max(0,Math.min(1,(el+1)/3))*(1-Math.max(0,Math.min(1,(el-7)/8)))*(typeof rainSunI==='object'?rainSunI.value:1);U.uFrSun.value.set(SUN_DIR.x,SUN_DIR.y,SUN_DIR.z,1.6*k)}
  // daylight in a room: the sky's light (hemisphere) and a little of the sun's, a quarter as bright as outside
  const a=U.uFrAmb.value;a.setRGB(0,0,0);if(typeof hemiL0!=='undefined'&&hemiL0)a.copy(hemiL0.color).multiplyScalar(hemiL0.intensity*0.3);
  a.r+=sun.color.r*sun.intensity*0.05,a.g+=sun.color.g*sun.intensity*0.05,a.b+=sun.color.b*sun.intensity*0.05;
  let n=0,k=0;for(const L of bf.lots){const B=L.b;if(!B||!B.rl)continue;for(const r of B.rl)if(r.box){n++;k+=r.k}}
  // half the town's windows are homes' (their rooms' own evenings), half shops', offices' and the like (lit dusk to dawn
  // at about three windows in five)
  const l=Math.max(0,Math.min(1,lamp||0)),share=0.5*(n?k/n:0.45)+0.5*0.6*l;
  U.uFrLit.value.set(share,0.4*l*LI,0.018*(TU.winWave??1),typeof isleCal==='function'?(isleCal().no%97):0)}
