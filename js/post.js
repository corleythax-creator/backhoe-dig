// Corley's Island: the screen effects of the Ultra graphics (gfx.js): soft shade where things meet and in hollows
// (ambient occlusion, from the depth of what was drawn) with fine sun shadows where small things touch (contact
// shadows) and the colour of nearby things bounced onto each other (one bounce of light), a glow round bright light
// (bloom), and a camera-like look: sharpening, a far blur like a lens, a colour grade with warm light and cool shade,
// and a vignette. With any of them on, the scene draws as before into an off-screen picture with its depth and
// these work on that picture on the way to the screen; with all off, or in VR, it draws straight to the screen.
// Strengths are the Screen effects tunings in TUNE (TU). Only how things look, never what they do (CLAUDE.md).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const POST={ao:false,bloom:false,grade:false,aa:false};
let postCol=null,postRT=null,postAO=null,postAOB=null,postBl=[],postDf=[];
const postCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),postScene=new THREE.Scene(),postSz=new THREE.Vector2();
// one triangle over the whole screen
const postTri=(function(){const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2));
  const m=new THREE.Mesh(g);m.frustumCulled=false;postScene.add(m);return m})();
const POST_VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
const POST_MATS=[];// (every effect pass's material, for postWarm)
const postMat=(fs,u,add)=>{const m=new THREE.ShaderMaterial({uniforms:u,vertexShader:POST_VS,fragmentShader:fs,depthTest:false,depthWrite:false,
  blending:add?THREE.AdditiveBlending:THREE.NoBlending,transparent:!!add});POST_MATS.push(m);return m};
const POST_HASH='float pHash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\n';
// ambient occlusion at half size: each pixel's place is rebuilt from the depth, its facing from the depths beside it
// (the nearer side each way, so edges stay sharp), then 12 nearby points in a turning spiral each shade it by how
// far they rise above its surface within the radius; it fades out with distance into the haze. The same points give
// the bounced light: what each one shows, by how much it faces the pixel (rgb), with six more taps three times as far
// out for the light thrown off a wall or a sunlit patch of ground a few feet away. Then a short march toward the sun
// through the depth finds the small things the shadow map is too coarse for (a tyre on the ground, a blade of grass,
// a pin in its boss) and darkens the sunlit pixel by the sun's share; shade and those shadows go together in alpha
const postAOMat=postMat('#include <packing>\nuniform sampler2D tDepth,tScene;uniform vec2 uTexel,uTan;uniform vec3 uL;uniform float uNear,uFar,uR,uAo,uCon,uCL;varying vec2 vUv;\n'+POST_HASH+
  'float pZ(vec2 uv){return perspectiveDepthToViewZ(texture2D(tDepth,uv).x,uNear,uFar);}\n'+
  'vec3 pP(vec2 uv,float z){return vec3((uv*2.0-1.0)*uTan*-z,z);}\n'+
  'void main(){float d=texture2D(tDepth,vUv).x;if(d>=1.0){gl_FragColor=vec4(0.0,0.0,0.0,1.0);return;}\n'+
  ' float z=perspectiveDepthToViewZ(d,uNear,uFar);vec3 p=pP(vUv,z);\n'+
  ' vec2 dx=vec2(uTexel.x,0.0),dy=vec2(0.0,uTexel.y);\n'+
  ' vec3 x1=pP(vUv+dx,pZ(vUv+dx))-p,x0=p-pP(vUv-dx,pZ(vUv-dx)),y1=pP(vUv+dy,pZ(vUv+dy))-p,y0=p-pP(vUv-dy,pZ(vUv-dy));\n'+
  ' vec3 n=normalize(cross(abs(x1.z)<abs(x0.z)?x1:x0,abs(y1.z)<abs(y0.z)?y1:y0));if(dot(n,p)>0.0)n=-n;\n'+
  ' vec2 rs=min(0.5*uR/-z,0.12)/uTan;float a=pHash(gl_FragCoord.xy)*6.2832,o=0.0;vec3 b=vec3(0.0);\n'+
  ' for(int i=0;i<12;i++){float t=(float(i)+pHash(gl_FragCoord.yx+float(i)))/12.0;a+=2.39996;vec2 su=vUv+vec2(cos(a),sin(a))*t*rs;\n'+
  '  vec3 v=pP(su,pZ(su))-p;float l=length(v);float k=max(dot(v/max(l,1e-4),n)-0.15,0.0)*(1.0-smoothstep(0.5*uR,uR,l));o+=k;b+=texture2D(tScene,su).rgb*k;}\n'+
  '  float a2=a+1.1;for(int i=0;i<6;i++){float t=(float(i)+pHash(gl_FragCoord.xy+float(i)*3.1))/6.0;a2+=2.39996;vec2 su=vUv+vec2(cos(a2),sin(a2))*(0.35+0.65*t)*rs*3.0;\n'+
  '  vec3 v=pP(su,pZ(su))-p;float l=length(v);b+=texture2D(tScene,su).rgb*max(dot(v/max(l,1e-4),n),0.0)*(1.0-smoothstep(1.5*uR,3.0*uR,l))*0.6;}\n'+
  ' float f=(1.0-smoothstep(70.0,180.0,-z))/12.0;o*=f;b*=f*2.6;\n'+
  ' float sh=0.0;if(uCon>0.0&&dot(n,uL)>0.05&&-z<90.0){float st=uCL*(1.0+0.012*-z)/8.0,j=pHash(gl_FragCoord.xy+7.0);vec3 q=p+n*0.003*-z;\n'+
  '  for(int i=1;i<=8;i++){vec3 r=q+uL*st*(float(i)-j);vec2 ru=r.xy/(-r.z*uTan)*0.5+0.5;if(ru.x<0.0||ru.y<0.0||ru.x>1.0||ru.y>1.0)break;\n'+
  '   float dz=pZ(ru)-r.z;if(dz>0.004*-r.z&&dz<0.35+0.01*-r.z){sh=1.0-float(i-1)/8.0;break;}}\n'+
  '  sh*=1.0-smoothstep(45.0,90.0,-z);}\n'+
  ' gl_FragColor=vec4(b,max(1.0-min(o*2.6,1.0)*uAo,0.0)*(1.0-sh*uCon));}',
  {tDepth:{value:null},tScene:{value:null},uTexel:{value:new THREE.Vector2()},uTan:{value:new THREE.Vector2()},uL:{value:new THREE.Vector3()},
   uNear:{value:0.05},uFar:{value:2400},uR:{value:1},uAo:{value:1},uCon:{value:0},uCL:{value:0.5}});
// a 4 by 4 blur of the shade and bounce that keeps to one surface (taps much nearer or farther than the pixel count less)
const postAOBlur=postMat('#include <packing>\nuniform sampler2D tAO,tDepth;uniform vec2 uTexel;uniform float uNear,uFar;varying vec2 vUv;\n'+
  'void main(){float z=perspectiveDepthToViewZ(texture2D(tDepth,vUv).x,uNear,uFar),w=0.0;vec4 s=vec4(0.0);\n'+
  ' for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 uv=vUv+(vec2(i,j)-1.5)*uTexel;float zz=perspectiveDepthToViewZ(texture2D(tDepth,uv).x,uNear,uFar);\n'+
  '  float k=1.0/(1e-3+abs(zz-z)/(0.02*-z+0.05));k=min(k,1.0);s+=texture2D(tAO,uv)*k;w+=k;}\n'+
  ' gl_FragColor=s/max(w,1e-4);}',
  {tAO:{value:null},tDepth:{value:null},uTexel:{value:new THREE.Vector2()},uNear:{value:0.05},uFar:{value:2400}});
// bloom: the light above the threshold (set as shown on screen, worked in linear) at half size, then halved four more times and added back up (dual Kawase blur)
// (each of four taps a texel out, so a 4 x 4 patch, is cut at the threshold on its own and weighted 1 / (1 + its
// brightest channel) before they are averaged (Karis's average, as Forge Studio's glow.js): a lone hot pixel, a glint on a
// car roof or a bulb's middle, no longer blooms into a blot of its own, while a lit sign or the sun's disc still does)
const postBright=postMat('uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uThr;varying vec2 vUv;\n'+
  'vec3 pBr(vec2 o,inout float w){vec3 c=texture2D(tSrc,vUv+uTexel*o).rgb;float l=max(c.r,max(c.g,c.b));c*=max(l-uThr,0.0)/max(l*(1.0-uThr),1e-4);float k=1.0/(1.0+max(c.r,max(c.g,c.b)));w+=k;return c*k;}\n'+
  'void main(){float w=0.0;vec3 c=pBr(vec2(-1.0,-1.0),w)+pBr(vec2(1.0,-1.0),w)+pBr(vec2(-1.0,1.0),w)+pBr(vec2(1.0,1.0),w);\n'+
  ' gl_FragColor=vec4(c/max(w,1e-4),1.0);}',
  {tSrc:{value:null},uTexel:{value:new THREE.Vector2()},uThr:{value:0.8}});
const postDown=postMat('uniform sampler2D tSrc;uniform vec2 uTexel;varying vec2 vUv;\n'+
  'void main(){vec2 h=uTexel;gl_FragColor=vec4((4.0*texture2D(tSrc,vUv).rgb+texture2D(tSrc,vUv-h).rgb+texture2D(tSrc,vUv+h).rgb+texture2D(tSrc,vUv+vec2(h.x,-h.y)).rgb+texture2D(tSrc,vUv-vec2(h.x,-h.y)).rgb)/8.0,1.0);}',
  {tSrc:{value:null},uTexel:{value:new THREE.Vector2()}});
const postUp=postMat('uniform sampler2D tSrc;uniform vec2 uTexel;varying vec2 vUv;\n'+
  'void main(){vec2 h=uTexel;vec3 s=texture2D(tSrc,vUv+vec2(-2.0*h.x,0.0)).rgb+texture2D(tSrc,vUv+vec2(2.0*h.x,0.0)).rgb+texture2D(tSrc,vUv+vec2(0.0,-2.0*h.y)).rgb+texture2D(tSrc,vUv+vec2(0.0,2.0*h.y)).rgb\n'+
  ' +2.0*(texture2D(tSrc,vUv+h).rgb+texture2D(tSrc,vUv-h).rgb+texture2D(tSrc,vUv+vec2(h.x,-h.y)).rgb+texture2D(tSrc,vUv-vec2(h.x,-h.y)).rgb);gl_FragColor=vec4(s/12.0,1.0);}',
  {tSrc:{value:null},uTexel:{value:new THREE.Vector2()}},true);
// onto the screen: the picture sharpened (a pixel pushed away from the mean of its four neighbours, held to their
// range so edges don't ring), blurred where it lies well beyond what the camera looks at (the nearest of five depths
// round the middle of the screen; the half and quarter size copies), shaded and given its bounced light (the colour
// that falls on it times its own: its colour over a guess at how lit it already is, so the shade, where bounce shows, gets
// the most), its glow added, turned into screen colours, then the grade (a gentle S curve, warm
// light and cool shade, saturation, vignette) on the colours as shown, and a little dither against banding
const postOut=postMat('#include <packing>\nuniform sampler2D tScene,tAO,tBloom,tDepth,tDf0,tDf1;uniform vec2 uTexel;uniform float uBloom,uGI,uCon,uSat,uVig,uGrade,uSharp,uDof,uFoc,uWarm,uNear,uFar,uAA;uniform vec4 uFlare;uniform vec3 uFlareC;varying vec2 vUv;\n'+POST_HASH+
  'uniform mat4 uMPI,uMCW;uniform vec4 uMist;uniform vec3 uMistC,uMistS;\nfloat mH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat mN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mH(i),mH(i+vec2(1,0)),f.x),mix(mH(i+vec2(0,1)),mH(i+1.0),f.x),f.y);}\n'+
  'float aaL(vec3 c){return sqrt(max(dot(c,vec3(0.299,0.587,0.114)),0.0));}\n'+
  'float oZ(vec2 uv){return -perspectiveDepthToViewZ(texture2D(tDepth,uv).x,uNear,uFar);}\n'+
  'void main(){vec3 c=texture2D(tScene,vUv).rgb;\n'+
  // edge smoothing (gfx.js aa; FXAA): where the four diagonal neighbours differ enough in brightness, the pixel is
  // blended along the edge's direction (two taps near, two far; the far pair dropped if it reaches past the edge)
  ' float aaK=0.0;if(uAA>0.0){vec3 a=texture2D(tScene,vUv-uTexel).rgb,b=texture2D(tScene,vUv+vec2(uTexel.x,-uTexel.y)).rgb,d=texture2D(tScene,vUv+vec2(-uTexel.x,uTexel.y)).rgb,e=texture2D(tScene,vUv+uTexel).rgb;\n'+
  '  float lA=aaL(a),lB=aaL(b),lD=aaL(d),lE=aaL(e),lM=aaL(c),lo=min(lM,min(min(lA,lB),min(lD,lE))),hi=max(lM,max(max(lA,lB),max(lD,lE)));\n'+
  '  if(hi-lo>max(0.04,hi*0.125)){vec2 dir=vec2(-((lA+lB)-(lD+lE)),(lA+lD)-(lB+lE));\n'+
  '   float r=1.0/(min(abs(dir.x),abs(dir.y))+max((lA+lB+lD+lE)*0.03125,0.0078125));dir=clamp(dir*r,-8.0,8.0)*uTexel;\n'+
  '   vec3 p=0.5*(texture2D(tScene,vUv-dir/6.0).rgb+texture2D(tScene,vUv+dir/6.0).rgb),q=p*0.5+0.25*(texture2D(tScene,vUv-dir*0.5).rgb+texture2D(tScene,vUv+dir*0.5).rgb);\n'+
  '   float lQ=aaL(q);c=mix(c,(lQ<lo||lQ>hi)?p:q,uAA);aaK=uAA;}}\n'+
  ' if(uSharp>0.0){vec3 n0=texture2D(tScene,vUv+vec2(uTexel.x,0.0)).rgb,n1=texture2D(tScene,vUv-vec2(uTexel.x,0.0)).rgb,n2=texture2D(tScene,vUv+vec2(0.0,uTexel.y)).rgb,n3=texture2D(tScene,vUv-vec2(0.0,uTexel.y)).rgb;\n'+
  '  c=clamp(c+(c-0.25*(n0+n1+n2+n3))*uSharp*(1.0-aaK),min(min(n0,n1),min(n2,min(n3,c))),max(max(n0,n1),max(n2,max(n3,c))));}\n'+
  ' if(uDof>0.0){float f=min(min(oZ(vec2(0.5,0.5)),oZ(vec2(0.45,0.45))),min(min(oZ(vec2(0.55,0.45)),oZ(vec2(0.45,0.55))),oZ(vec2(0.55,0.55))));\n'+
  '  float s=clamp((oZ(vUv)-(3.0*f+30.0))/(4.0*f+120.0),0.0,1.0)*uDof;\n'+
  // (item 248) photo mode's own focus distance: sharp round uFoc metres, blurred well beyond it and well short of it
  '  if(uFoc>0.0){float z=oZ(vUv);s=max(clamp((z-(1.5*uFoc+2.0))/(2.5*uFoc+15.0),0.0,1.0),clamp((0.5*uFoc-z)/(0.4*uFoc),0.0,1.0))*uDof;}\n'+
  '  c=mix(c,mix(texture2D(tDf0,vUv).rgb,texture2D(tDf1,vUv).rgb,smoothstep(0.4,1.0,s)),smoothstep(0.0,0.4,s));}\n'+
  ' vec4 o=texture2D(tAO,vUv);c=c*o.a+o.rgb*uGI*c/(0.35+1.6*dot(c,vec3(0.2126,0.7152,0.0722)));c+=texture2D(tBloom,vUv).rgb*uBloom;c=clamp(c,0.0,1.0);\n'+
  // morning mist (idea 80, mistTick): a layer of mist thickest at the lake's level and thinning upward (uMist: the
  // water's height, how thick, how fast it thins in m, on), as much as the view's ray passes through it on its way to
  // what it meets (to 3 km for the sky), in drifting banks (noise where the ray comes down into it), lit by the low sun
  // brighter toward it (uMistS: the sun's way)
  ' if(uMist.w>0.0){float dd=texture2D(tDepth,vUv).x;vec4 vp=uMPI*vec4(vUv*2.0-1.0,dd*2.0-1.0,1.0);vp/=vp.w;vec3 cp=uMCW[3].xyz,rd=(uMCW*vec4(vp.xyz,1.0)).xyz-cp;float L=length(rd);\n'+
  '  if(dd>=1.0||L>3000.0){rd*=3000.0/L;L=3000.0;}float H=uMist.z,y0=cp.y-uMist.x,y1=y0+rd.y,e0=exp(-max(y0,-1.0)/H),e1=exp(-max(y1,-1.0)/H);\n'+
  '  float od=abs(y1-y0)>0.02?H*(e0-e1)/(y1-y0)*L:e0*L;float tt=clamp((y0-H)/max(0.001,y0-y1),0.0,1.0);vec2 np=(cp.xz+rd.xz*tt)*0.008+uMist.w*vec2(0.9,0.35);\n'+
  '  float n=0.25+0.75*smoothstep(0.3,0.75,0.65*mN(np)+0.35*mN(np*2.9+3.7));float T=exp(-od*uMist.y*n);vec3 dn=rd/L;\n'+
  '  c=mix(uMistC*(1.0+1.2*pow(max(dot(dn,uMistS),0.0),6.0)),c,T);}\n'+
  // glare toward a low sun (item 212; uFlare: the sun's place on the screen, its strength, the screen's width over its
  // height): a veil of its light over the picture, strongest round it, as far as the sun's disc shows past what stands
  // before it (five looks at the depth round its place: sky or not)
  ' if(uFlare.z>0.0){vec2 sp=uFlare.xy,o=vec2(0.012/uFlare.w,0.012);float vis=0.2*(step(0.99999,texture2D(tDepth,sp).x)+step(0.99999,texture2D(tDepth,sp+o).x)+step(0.99999,texture2D(tDepth,sp-o).x)+step(0.99999,texture2D(tDepth,sp+vec2(o.x,-o.y)).x)+step(0.99999,texture2D(tDepth,sp-vec2(o.x,-o.y)).x));\n'+
  '  vec2 dq=(vUv-sp)*vec2(uFlare.w,1.0);float d2=dot(dq,dq);c+=uFlareC*uFlare.z*vis*(0.1/(1.0+d2*26.0)+0.5*exp(-d2*420.0)+0.1*exp(-dq.y*dq.y*2600.0)/(1.0+dq.x*dq.x*14.0));}\n'+
  ' c=mix(c*12.92,1.055*pow(c,vec3(1.0/2.4))-0.055,step(vec3(0.0031308),c));\n'+
  ' if(uGrade>0.5){c=mix(c,c*c*(3.0-2.0*c),uCon);float l=dot(c,vec3(0.2126,0.7152,0.0722));\n'+
  '  c*=mix(vec3(1.0),mix(vec3(0.95,0.985,1.07),vec3(1.05,1.0,0.92),smoothstep(0.15,0.75,l)),uWarm);\n'+
  '  l=dot(c,vec3(0.2126,0.7152,0.0722));c=max(mix(vec3(l),c,uSat),0.0);\n'+
  '  vec2 q=vUv-0.5;c*=1.0-uVig*smoothstep(0.1,0.8,dot(q,q)*2.0);}\n'+
  ' gl_FragColor=vec4(c+(pHash(gl_FragCoord.xy)-0.5)/255.0,1.0);}',
  {uFlare:{value:new THREE.Vector4(0.5,0.5,0,1)},uFlareC:{value:new THREE.Color(1,0.86,0.62)},tScene:{value:null},tAO:{value:null},tBloom:{value:null},tDepth:{value:null},tDf0:{value:null},tDf1:{value:null},uTexel:{value:new THREE.Vector2()},
   uBloom:{value:0},uGI:{value:0},uCon:{value:0},uSat:{value:1},uVig:{value:0},uGrade:{value:0},uSharp:{value:0},uAA:{value:0},uDof:{value:0},uFoc:{value:0},uWarm:{value:0},uNear:{value:0.05},uFar:{value:2400},
   uMPI:{value:new THREE.Matrix4()},uMCW:{value:new THREE.Matrix4()},uMist:{value:new THREE.Vector4(0,0,8,0)},uMistC:{value:new THREE.Color()},uMistS:{value:new THREE.Vector3(0,1,0)}});
// a blank for the shade or glow when that effect is off
const postWhite=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1),postBlack=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);
postWhite.needsUpdate=postBlack.needsUpdate=true;
function postPass(mat,target){postTri.material=mat;renderer.setRenderTarget(target);renderer.render(postScene,postCam)}
// the off-screen pictures, made or remade at the drawing size; the scene's is multisampled like the screen and holds
// the tone-mapped colours still linear (postSize marks the target so three.js tone maps into it, as it does the screen), in half floats where the GPU can draw
// them so dark colours don't band; the last pass turns them into screen colours
function postSize(w,h){const up=TAA.on&&TAA.up<1?TAA.up:1,sw=Math.max(1,Math.round(w*up)),sh=Math.max(1,Math.round(h*up));
  if(postRT&&postRT.width===sw&&postRT.height===sh&&postFullW===w&&postFullH===h)return;postFullW=w;postFullH=h;
  for(const t of [postRT,postAO,postAOB,...postBl,...postDf])if(t)t.dispose();if(postRT)postRT.depthTexture.dispose();
  const ty=renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.UnsignedByteType;
  // (v557, TAA.up) the scene's own picture may be smaller than the screen's: Steady edges builds the full-size one from it
  postRT=new THREE.WebGLRenderTarget(sw,sh,{samples:4,type:ty});
  // the picture is tone mapped as it is drawn, as on screen (three.js does that only for the screen and the headset)
  postRT.isXRRenderTarget=true;postRT.texture.colorSpace=THREE.LinearSRGBColorSpace;
  postRT.depthTexture=new THREE.DepthTexture(sw,sh);
  const o={depthBuffer:false,type:ty};postAO=new THREE.WebGLRenderTarget(w>>1,h>>1,o);postAOB=new THREE.WebGLRenderTarget(w>>1,h>>1,o);
  postBl=[];for(let i=1;i<=5;i++)postBl.push(new THREE.WebGLRenderTarget(Math.max(1,w>>i),Math.max(1,h>>i),o));
  postDf=[new THREE.WebGLRenderTarget(Math.max(1,w>>1),Math.max(1,h>>1),o),new THREE.WebGLRenderTarget(Math.max(1,w>>2),Math.max(1,h>>2),o)]}
// steady edges (idea 29, Graphics taa, Ultra): the camera is nudged a fraction of a pixel each frame (8 Halton points)
// and each new picture blended into the last ones, reprojected through the depth so it stays put as the camera moves
// (beach-simulator's taa.js): leaves, wires, fences and far glints stop crawling. Anything that moved or came into view is
// held to the colours round it in the new picture (variance clipping). The history is kept as plain colour, so it is the
// picture every later pass reads (postCol); blending is done tone-compressed so one bright pixel can't trail
let postFullW=0,postFullH=0;
const TAA={on:false,up:1,sg:1,f:0,valid:false,h:[],prev:new THREE.Matrix4(),p0:new THREE.Matrix4(),pi0:new THREE.Matrix4(),jit:false};
const TAA_JIT=[];for(let i=1;i<=8;i++){const h=b=>{let f=1,r=0,n=i;while(n>0){f/=b;r+=f*(n%b);n=Math.floor(n/b)}return r};TAA_JIT.push([h(2)-0.5,h(3)-0.5])}
const taaMat=postMat('uniform sampler2D tCur,tDepth,tHist;uniform mat4 uInvCur,uPrev;uniform vec2 uTexel;uniform float uValid;varying vec2 vUv;\n'+
  'vec3 fx(vec3 c){return (any(isnan(c))||any(isinf(c)))?vec3(0.0):clamp(c,vec3(0.0),vec3(60000.0));}\n'+
  'vec3 tm(vec3 c){return c/(1.0+max(max(c.r,c.g),c.b));}\n'+
  'vec3 itm(vec3 c){return c/max(1.0-max(max(c.r,c.g),c.b),1.0/60000.0);}\n'+
  'vec3 ycc(vec3 c){return vec3(0.25*c.r+0.5*c.g+0.25*c.b,0.5*c.r-0.5*c.b,-0.25*c.r+0.5*c.g-0.25*c.b);}\n'+
  'vec3 rgb(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}\n'+
  'vec3 histAt(vec2 uv){vec2 sz=1.0/uTexel,sp=uv*sz,t1=floor(sp-0.5)+0.5,f=sp-t1;\n'+
  ' vec2 w0=f*(-0.5+f*(1.0-0.5*f)),w1=1.0+f*f*(-2.5+1.5*f),w2=f*(0.5+f*(2.0-1.5*f)),w3=f*f*(-0.5+0.5*f);\n'+
  ' vec2 w12=w1+w2,t0=(t1-1.0)*uTexel,t3=(t1+2.0)*uTexel,t12=(t1+w2/w12)*uTexel;\n'+
  ' vec3 r=texture2D(tHist,vec2(t12.x,t0.y)).rgb*(w12.x*w0.y)+texture2D(tHist,vec2(t0.x,t12.y)).rgb*(w0.x*w12.y)+texture2D(tHist,t12).rgb*(w12.x*w12.y)\n'+
  '  +texture2D(tHist,vec2(t3.x,t12.y)).rgb*(w3.x*w12.y)+texture2D(tHist,vec2(t12.x,t3.y)).rgb*(w12.x*w3.y);\n'+
  ' return tm(max(r/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y),vec3(0.0)));}\n'+
  'void main(){ivec2 p=ivec2(gl_FragCoord.xy),s=ivec2(1.0/uTexel+0.5)-1;vec3 c0=fx(texelFetch(tCur,p,0).rgb),c=tm(c0);\n'+
  ' vec3 m1=vec3(0.0),m2=vec3(0.0);float dn=1.0;\n'+
  ' for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 q=clamp(p+ivec2(i,j),ivec2(0),s);vec3 y=ycc(tm(fx(texelFetch(tCur,q,0).rgb)));m1+=y;m2+=y*y;\n'+
  '  if(abs(i)+abs(j)<=1)dn=min(dn,texelFetch(tDepth,q,0).r);}\n'+
  ' m1/=9.0;m2/=9.0;vec3 sg=sqrt(max(m2-m1*m1,vec3(0.0)));\n'+
  ' vec4 w=uInvCur*vec4(vUv*2.0-1.0,dn*2.0-1.0,1.0);w/=w.w;vec4 pp=uPrev*w;vec2 pu=pp.xy/pp.w*0.5+0.5;\n'+
  ' if(uValid<0.5||pp.w<=0.0||any(lessThan(pu,vec2(0.0)))||any(greaterThan(pu,vec2(1.0)))){gl_FragColor=vec4(c0,1.0);return;}\n'+
  ' vec3 h=ycc(histAt(pu)),lo=m1-1.25*sg,hi=m1+1.25*sg,ct=0.5*(lo+hi),ex=max(0.5*(hi-lo),vec3(1e-5)),d=h-ct,a=abs(d/ex);\n'+
  ' float mx=max(a.x,max(a.y,a.z));if(mx>1.0)h=ct+d/mx;\n'+
  ' float keep=mix(0.9,0.75,clamp(length((pu-vUv)/uTexel)/12.0,0.0,1.0));\n'+
  ' gl_FragColor=vec4(itm(clamp(mix(c,rgb(h),keep),vec3(0.0),vec3(0.996))),1.0);}',
  {tCur:{value:null},tDepth:{value:null},tHist:{value:null},uInvCur:{value:new THREE.Matrix4()},uPrev:{value:new THREE.Matrix4()},uTexel:{value:new THREE.Vector2(1,1)},uValid:{value:0}});
// Sharp at a lower resolution (v557, item 69 of the second list; Graphics up, off unless turned on): the scene is drawn
// with fewer pixels (TAA.up of the screen's each way: 0.75 is 56% of them, 0.67 is 45%) and Steady edges builds the
// screen-size picture: each frame's nudged samples land between the screen's pixels in a different place, so over a
// few frames every screen pixel gets samples of its own. A screen pixel takes the new frame's nearest sample, more of
// it the nearer that sample's centre lies to the pixel's own, and the history (kept at the screen's size) the rest
const taaUpMat=postMat('uniform sampler2D tCur,tDepth,tHist;uniform mat4 uInvCur,uPrev;uniform vec2 uTexel,uLo,uJit;uniform float uValid;varying vec2 vUv;\n'+
  taaMat.fragmentShader.slice(taaMat.fragmentShader.indexOf('vec3 fx('),taaMat.fragmentShader.indexOf('void main()'))+
  'void main(){vec2 pl=vUv*uLo-uJit;ivec2 s=ivec2(uLo+0.5)-1,p=clamp(ivec2(floor(pl)),ivec2(0),s);vec2 dc=pl-(vec2(p)+0.5);\n'+
  ' vec3 c0=fx(texelFetch(tCur,p,0).rgb),c=tm(c0),m1=vec3(0.0),m2=vec3(0.0);float dn=1.0;\n'+
  ' for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 q=clamp(p+ivec2(i,j),ivec2(0),s);vec3 y=ycc(tm(fx(texelFetch(tCur,q,0).rgb)));m1+=y;m2+=y*y;\n'+
  '  if(abs(i)+abs(j)<=1)dn=min(dn,texelFetch(tDepth,q,0).r);}\n'+
  ' m1/=9.0;m2/=9.0;vec3 sg=sqrt(max(m2-m1*m1,vec3(0.0)));\n'+
  ' vec4 w=uInvCur*vec4(vUv*2.0-1.0,dn*2.0-1.0,1.0);w/=w.w;vec4 pp=uPrev*w;vec2 pu=pp.xy/pp.w*0.5+0.5;\n'+
  ' if(uValid<0.5||pp.w<=0.0||any(lessThan(pu,vec2(0.0)))||any(greaterThan(pu,vec2(1.0)))){gl_FragColor=vec4(fx(texture2D(tCur,vUv-uJit/uLo).rgb),1.0);return;}\n'+
  ' vec3 h=ycc(histAt(pu)),lo=m1-1.25*sg,hi=m1+1.25*sg,ct=0.5*(lo+hi),ex=max(0.5*(hi-lo),vec3(1e-5)),d=h-ct,a=abs(d/ex);\n'+
  ' float mx=max(a.x,max(a.y,a.z));if(mx>1.0)h=ct+d/mx;\n'+
  ' float mv=clamp(length((pu-vUv)/uTexel)/12.0,0.0,1.0),take=mix(0.1,0.25,mv)*mix(0.3,1.4,exp(-4.0*dot(dc,dc)));\n'+
  ' gl_FragColor=vec4(itm(clamp(mix(rgb(h),c,take),vec3(0.0),vec3(0.996))),1.0);}',
  {tCur:{value:null},tDepth:{value:null},tHist:{value:null},uInvCur:{value:new THREE.Matrix4()},uPrev:{value:new THREE.Matrix4()},uTexel:{value:new THREE.Vector2(1,1)},uLo:{value:new THREE.Vector2(1,1)},uJit:{value:new THREE.Vector2()},uValid:{value:0}});
// gfx.js: on or off (the history let go when off); up, the scene's size against the screen's (1: the same)
function taaGfx(on,up){up=up>0&&up<1?up:1;if(up<1)on=true;if(TAA.up!==up){TAA.up=up;postFullW=0}TAA.on=!!on;TAA.valid=false;if(!on){for(const t of TAA.h)t.dispose();TAA.h=[]}}
// before the scene is drawn: shift the projection by this frame's sub-pixel offset
function taaJitter(W,H){if(!TAA.on)return;const [jx,jy]=TAA_JIT[TAA.f%8],P=camera.projectionMatrix;TAA.p0.copy(P);TAA.pi0.copy(camera.projectionMatrixInverse);
  P.elements[8]+=2*jx/W;P.elements[9]+=2*jy/H;TAA.jx=jx;TAA.jy=jy;camera.projectionMatrixInverse.copy(P).invert();TAA.jit=true}
// after: the new picture blended into the history; gives the texture the later passes read
function taaResolve(){if(!TAA.on)return postRT.texture;const upS=TAA.up<1,W=upS?postFullW:postRT.width,H=upS?postFullH:postRT.height,taaM=upS?taaUpMat:taaMat;
  if(!TAA.h.length||TAA.h[0].width!==W||TAA.h[0].height!==H){for(const t of TAA.h)t.dispose();
    TAA.h=[0,1].map(()=>{const t=new THREE.WebGLRenderTarget(W,H,{depthBuffer:false,type:postRT.texture.type});t.texture.colorSpace=THREE.LinearSRGBColorSpace;return t});TAA.valid=false}
  const src=TAA.h[TAA.f&1],dst=TAA.h[(TAA.f+1)&1],u=taaM.uniforms;if(upS){u.uLo.value.set(postRT.width,postRT.height);u.uJit.value.set((TAA.jx||0)*TAA.sg,(TAA.jy||0)*TAA.sg)}
  u.tCur.value=postRT.texture;u.tDepth.value=postRT.depthTexture;u.tHist.value=src.texture;u.uValid.value=TAA.valid?1:0;u.uTexel.value.set(1/W,1/H);
  u.uInvCur.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);u.uPrev.value.copy(TAA.prev);postPass(taaM,dst);
  if(TAA.jit){camera.projectionMatrix.copy(TAA.p0);camera.projectionMatrixInverse.copy(TAA.pi0);TAA.jit=false}
  TAA.prev.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);TAA.valid=true;TAA.f++;return dst.texture}
// light in the air (idea 32, Graphics shafts, Ultra): with the sun low and in view, light streaming past trees, roofs
// and cloud edges toward the eye. Each pixel looks back along the line to the sun on screen (32 steps over the picture
// at half size) and gathers the bright sky it passes (sky: nothing nearer than the far clip in the depth); what
// stands in the way leaves a dark gap, so beams fan out from the gaps. Added into the glow's first picture, so the last
// pass needs no new shader (Tuning fxShaft)
const POST_SH={on:false},postShV=new THREE.Vector3();
const postShaft=postMat('uniform sampler2D tScene,tDepth;uniform vec2 uSun;uniform vec3 uCol;uniform float uK,uAsp;varying vec2 vUv;\n'+POST_HASH+
  'void main(){vec2 d=(uSun-vUv);float j=pHash(gl_FragCoord.xy),a=0.0,w=1.0;\n'+
  ' for(int i=0;i<32;i++){vec2 uv=vUv+d*((float(i)+j)/32.0)*0.92;if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0){w*=0.94;continue;}\n'+
  '  float sk=step(0.99999,texture2D(tDepth,uv).r);vec3 c=texture2D(tScene,uv).rgb;a+=sk*smoothstep(0.55,1.0,max(c.r,max(c.g,c.b)))*w;w*=0.94;}\n'+
  ' float r=length(d*vec2(uAsp,1.0));gl_FragColor=vec4(uCol*uK*a/32.0*smoothstep(1.3,0.0,r),1.0);}',
  {tScene:{value:null},tDepth:{value:null},uSun:{value:new THREE.Vector2()},uCol:{value:new THREE.Color()},uK:{value:0},uAsp:{value:1}},true);
function shaftGfx(on){POST_SH.on=!!on}
// how strong now: a low sun (rising or setting) in front of the camera, by its light; 0 skips the pass
function shaftK(){if(!POST_SH.on||!POST.bloom)return 0;const el=Math.asin(Math.max(-1,Math.min(1,SUN_DIR.y)))*180/Math.PI,
    k=ss(-1.5,2.5,el)*(1-ss(14,32,el))*(TU.fxShaft??1)*(typeof skySunVis!=='undefined'?skySunVis.value:1);if(k<0.01)return 0;
  postShV.copy(SUN_DIR).multiplyScalar(camera.far*0.5).add(camera.position).project(camera);if(postShV.z>1||Math.abs(postShV.x)>2.2||Math.abs(postShV.y)>2.2)return 0;
  return k*(1-ss(1.2,2.2,Math.max(Math.abs(postShV.x),Math.abs(postShV.y))))}
// the puddles' reflection picture (half size: colour and distance), drawn after the scene while there are puddles
let pudSsrRT=null;
const pudSsrMat=postMat('#include <packing>\nuniform sampler2D tSrc,tDepth;uniform float uNear,uFar;varying vec2 vUv;\n'+
  'void main(){float d=texture2D(tDepth,vUv).x;gl_FragColor=vec4(texture2D(tSrc,vUv).rgb,d>=1.0?60000.0:-perspectiveDepthToViewZ(d,uNear,uFar));}',
  {tSrc:{value:null},tDepth:{value:null},uNear:{value:0.1},uFar:{value:1000}});
// (and the lake's reflections of its shores, lake.js lkTrace, while Graphics lkRef is on and the camera is within 2 km of the lake)
function pudSsrTick(){const pud=(pudLvl>0.001||wetAll>0.05&&(TU.wetRef??1)>0)&&gfxCur.wmFine,lk=lkRefOn&&lkMat.defines.LAKE_Q>1&&camera.position.y-WATER<600,on=pud||lk;pudSsrU.uSsr.value.x=pud&&pudSsrRT?1:0;pudSsrU.uSsr.value.y=lk&&pudSsrRT?1:0;pudSsrU.uSsr.value.z=TU.wetRef??1;
  if(!on){if(pudSsrRT){pudSsrRT.dispose();pudSsrRT=null}return}
  const w=postRT.width>>1,h=postRT.height>>1;if(!pudSsrRT||pudSsrRT.width!==w||pudSsrRT.height!==h){if(pudSsrRT)pudSsrRT.dispose();
    pudSsrRT=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,type:renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.FloatType})}
  const u=pudSsrMat.uniforms;u.tSrc.value=postCol||postRT.texture;u.tDepth.value=postRT.depthTexture;u.uNear.value=camera.near;u.uFar.value=camera.far;postPass(pudSsrMat,pudSsrRT);
  pudSsrU.uPrevVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)}
// the eye adjusting (aeOn) reads the picture off-screen too
function postOn(){return (POST.ao||POST.bloom||POST.grade||POST.aa||TAA.on||aeOn)&&!renderer.xr.isPresenting}
// shaders built ahead of time (main.js's warm-up) for the picture the frame is really drawn into: through the effects
// that is postRT, whose colour space differs from the screen's, and three.js builds a separate shader for each. Built
// for the screen instead, they were never used (a hundred or so on High) and the real ones still compiled the first
// time each thing showed, the stutter the warm-up is there to stop
// (the frame is drawn into postRT when the effects are on, so the shaders are built for it: made here if no frame has
// made it yet. Built for the screen instead, every material was built a second time at its first real frame, the
// output's colour space being part of the shader: about half of all the shader building at loading)
// (other: the lamps' other set of shaders, gfx.js ltSl: the night's by day, the day's by night)
// the effect passes' shaders, built with the loading's shader pass (main.js warmAllTick): left to the first frame drawn
// through the effects, all seven were built there and then, one after another (a freeze in the owner's Windows loading).
// Each is built for where it draws: the screen for the last one (postOut), a picture of its own for the rest (no tone
// mapping there, as when drawn: toneMapped off, or the warmed shader was another one)
function postWarm(){if(!postOn())return;if(!postRT){const v=new THREE.Vector2();renderer.getDrawingBufferSize(v);postSize(Math.max(1,v.x),Math.max(1,v.y))}
  const t=renderer.getRenderTarget(),m0=postTri.material;
  try{for(const m of POST_MATS){m.toneMapped=m===postOut;postTri.material=m;renderer.setRenderTarget(m===postOut?null:postRT);renderer.compileAsync(postScene,postCam)}}
  finally{postTri.material=m0;renderer.setRenderTarget(t)}}
function warmCompile(o,sc,other){if(postOn()&&!postRT){const v=new THREE.Vector2();renderer.getDrawingBufferSize(v);postSize(Math.max(1,v.x),Math.max(1,v.y))}
  const t=renderer.getRenderTarget(),pt=postOn()&&postRT;if(pt)renderer.setRenderTarget(postRT);
  ltHide(!!other===ltSl.night);
  try{return renderer.compileAsync?shBusyOf(renderer.compileAsync(o,camera,sc)):(renderer.compile(o,camera,sc),null)}finally{ltShow();if(pt)renderer.setRenderTarget(t)}}
// how long the graphics card's shader building has been going without a break (shBusy.t0, while n > 0) and the longest
// single wait so far: the loading cover says so when it runs long (start.js: Chrome building its kept shaders again
// after an update or a crash is the 2 to 3 minute load, not a new fault), and the load report carries it
const shBusy={n:0,t0:0,max:0};
function shBusyOf(p){if(!p||!p.then)return p;const t=performance.now(),S=shBusy;if(!S.n++)S.t0=t;const e=()=>{S.n--;S.max=Math.max(S.max,performance.now()-t)};p.then(e,e);return p}
// draws the frame: straight to the screen, or through the effects
// shadows drawn every shEvery frames (the Graphics setting; Low's 2 halves the shadow pass, a phone's second biggest
// cost after the scene itself); in between, the last shadow picture is used where it was drawn, so shadows stay put on
// the ground and a moving machine's lags by a frame
let shFrameN=0;
// a light's shadow map thrown away for a new size (gfx.js, daynight.js) is drawn again before anything reads it: with
// no map, three binds a plain picture to the shadow sampler and the graphics card skips those draws ("Mismatch between
// texture format and sampler type"), even in a capture made with shadows held still (found Dec 5, 2026)
function shNoMap(){if(!renderer.shadowMap.enabled)return false;for(const l of [sun,typeof sunFar!=='undefined'?sunFar:null,typeof dnHead!=='undefined'?dnHead:null])if(l&&l.castShadow&&!l.shadow.map)return true;return false}
function shadowCadence(){if(shNoMap())renderer.shadowMap.needsUpdate=true;const n=renderer.xr.isPresenting?1:gfxCur.shEvery||1;renderer.shadowMap.autoUpdate=n<=1;
  if(n>1&&++shFrameN>=n){shFrameN=0;renderer.shadowMap.needsUpdate=true}}
// the tour test's card timer (tourtest.js): where one screen effect ends and the next begins
function postCut(p){if(typeof tour!=='undefined'&&tour.gq&&tour.gq.fr)tourGpuCut(p)}
function postRender(){shadowCadence();ultraTick();hazeTick();bounceTick();clVolRender();if(!postOn()){pudSsrU.uSsr.value.x=pudSsrU.uSsr.value.y=0;renderer.render(scene,camera);aeTick();return}
  renderer.getDrawingBufferSize(postSz);postSize(postSz.x,postSz.y);
  // the puddles' reflections (rain.js) read the picture as it was last frame (they can't read the one being drawn)
  if(pudSsrRT)pudSsrU.tSsr.value=pudSsrRT.texture;
  taaJitter(postRT.width,postRT.height);renderer.setRenderTarget(postRT);renderer.render(scene,camera);
  // the effects' own few draws don't count toward the frame's triangles and draws (fps counter, speed test)
  const ar=renderer.info.autoReset;renderer.info.autoReset=false;
  postCol=taaResolve();postCut('reflections copy');pudSsrTick();
  const W=postFullW,H=postFullH,ty=Math.tan(camera.fov*Math.PI/360)/camera.zoom;
  postCut('soft shade');
  if(POST.ao){const u=postAOMat.uniforms;u.tDepth.value=postRT.depthTexture;u.uTexel.value.set(1/postRT.width,1/postRT.height);u.uTan.value.set(ty*camera.aspect,ty);
    u.uNear.value=camera.near;u.uFar.value=camera.far;u.uR.value=TU.fxAoR;u.tScene.value=postCol;u.uAo.value=TU.fxAo;
    // the contact shadows by the sun's share of the light (as ultraTick weighs it), toward it as the camera sees it
    const sk=Math.min(1,sun.intensity/(1.6*LI))*Math.min(1,Math.max(0,LIGHT_DIR.y*2.5));
    u.uCon.value=TU.fxContact*sk;u.uCL.value=TU.fxContactL;u.uL.value.copy(LIGHT_DIR).transformDirection(camera.matrixWorldInverse);
    postPass(postAOMat,postAO);
    const b=postAOBlur.uniforms;b.tAO.value=postAO.texture;b.tDepth.value=postRT.depthTexture;b.uTexel.value.set(1/postAO.width,1/postAO.height);
    b.uNear.value=camera.near;b.uFar.value=camera.far;postPass(postAOBlur,postAOB)}
  postCut('glow');
  if(POST.bloom){const br=postBright.uniforms;br.tSrc.value=postCol;br.uTexel.value.set(1/W,1/H);br.uThr.value=Math.pow(Math.min(TU.fxBloomThr,0.99),2.2);postPass(postBright,postBl[0]);
    for(let i=1;i<postBl.length;i++){const s=postBl[i-1];postDown.uniforms.tSrc.value=s.texture;postDown.uniforms.uTexel.value.set(1/s.width,1/s.height);postPass(postDown,postBl[i])}
    const ac=renderer.autoClear;renderer.autoClear=false;
    for(let i=postBl.length-1;i>0;i--){const s=postBl[i];postUp.uniforms.tSrc.value=s.texture;postUp.uniforms.uTexel.value.set(0.5/s.width,0.5/s.height);postPass(postUp,postBl[i-1])}
    const shk=shaftK();if(shk>0){const q=postShaft.uniforms;q.tScene.value=postCol;q.tDepth.value=postRT.depthTexture;q.uSun.value.set(postShV.x*0.5+0.5,postShV.y*0.5+0.5);
      q.uCol.value.copy(sun.color).multiplyScalar(0.55*shk);q.uK.value=1;q.uAsp.value=W/H;postPass(postShaft,postBl[0])}
    renderer.autoClear=ac}
  // the far blur's half and quarter size copies (with the grade)
  postCut('final picture');
  const dof=typeof photoOn!=='undefined'&&photoOn?PH.blur:POST.grade?TU.fxDof:0;
  if(dof>0){let s=postRT,sx=postCol;for(const t of postDf){postDown.uniforms.tSrc.value=sx;postDown.uniforms.uTexel.value.set(1/s.width,1/s.height);postPass(postDown,t);s=t;sx=t.texture}}
  const u=postOut.uniforms;u.tScene.value=postCol;u.tAO.value=POST.ao?postAOB.texture:postWhite;u.tBloom.value=POST.bloom?postBl[0].texture:postBlack;
  u.tDepth.value=postRT.depthTexture;mistTick(u);u.tDf0.value=postDf[0].texture;u.tDf1.value=postDf[1].texture;u.uTexel.value.set(1/W,1/H);u.uNear.value=camera.near;u.uFar.value=camera.far;
  u.uGI.value=POST.ao?TU.fxBounce:0;u.uBloom.value=POST.bloom?TU.fxBloom:0;u.uGrade.value=POST.grade?1:0;postTod();u.uCon.value=TU.fxCon*postTodK.con;u.uSat.value=1+(TU.fxSat-1)*postTodK.sat+postTodK.satAdd;u.uVig.value=TU.fxVig;
  u.uSharp.value=POST.grade?TU.fxSharp:0;u.uAA.value=POST.aa&&!TAA.on?TU.fxAA:0;u.uDof.value=dof;u.uFoc.value=typeof photoOn!=='undefined'&&photoOn?PH.focus:0;u.uWarm.value=TU.fxWarm*postTodK.warm;
  postFlare(u,W/H);
  aeMeasure();postPass(postOut,null);renderer.info.autoReset=ar;aeTick()}
// the sun's glare (item 212, Tuning fxGlare): where the sun is on the screen and how strong its veil is. Strongest with the
// sun low (under about 25 degrees up) and unclouded, none once it has set, fading as it leaves the edge of the screen
const postFlV=new THREE.Vector3();
function postFlare(u,asp){const F=u.uFlare.value,k=TU.fxGlare??1;F.z=0;if(!(k>0)||typeof dn==='undefined')return;
  const h=dn.el,sv=skySunVis.value;if(!(h>-1.5)||!(sv>0.05))return;
  camera.getWorldDirection(postFlV);if(postFlV.dot(SUN_DIR)<0.2)return;
  postFlV.copy(SUN_DIR).multiplyScalar(1000).add(camera.position).project(camera);const x=postFlV.x*0.5+0.5,y=postFlV.y*0.5+0.5,
    out=Math.max(0,Math.max(Math.abs(postFlV.x),Math.abs(postFlV.y))-1);if(out>0.35)return;
  F.set(Math.min(1,Math.max(0,x)),Math.min(1,Math.max(0,y)),0.36*k*sv*ss(-1.5,2.5,h)*(1-0.7*ss(12,45,h))*(1-out/0.35),asp);
  u.uFlareC.value.copy(skyU.uSunC.value)}
// the grade by the time of day (idea 38; Tuning fxTod, 0 one grade all day): as photographs of a lake town look. Morning
// light cooler and softer in contrast, noon neutral and a touch less saturated (the flat high sun), the golden hour
// warmest and richest, dusk and night cool, low in contrast and greyer (the eye losing colour in the dark). By the sun's
// height (degrees) and which side of noon it is (morning when the sun is east, SUN_DIR.x > 0)
const postTodK={warm:1,con:1,sat:1,satAdd:0};
function postTod(){const k=TU.fxTod??1,el=Math.asin(Math.max(-1,Math.min(1,SUN_DIR.y)))*180/Math.PI,am=SUN_DIR.x>0?1:0,
    gold=ss(-4,2,el)*(1-ss(8,18,el)),noon=ss(25,45,el),night=1-ss(-9,-2,el);
  let warm=1+0.6*gold-0.25*noon-0.85*night-0.3*am*(1-night)*(1-noon),con=1-0.15*am*(1-noon)*(1-night)+0.08*noon-0.2*night,sat=1,satAdd=0.06*gold-0.03*noon-0.12*night;
  postTodK.warm=1+(warm-1)*k;postTodK.con=1+(con-1)*k;postTodK.sat=sat;postTodK.satAdd=satAdd*k}
// gfx.js: which effects the Graphics setting has on; with none, the off-screen pictures are let go
function postGfx(ao,bloom,grade,aa){POST.ao=!!ao;POST.bloom=!!bloom;POST.grade=!!grade;POST.aa=!!aa;
  if(!(ao||bloom||grade||aa||aeOn)&&postRT){for(const t of [postRT,postAO,postAOB,...postBl,...postDf])t.dispose();postRT.depthTexture.dispose();postRT=postAO=postAOB=null;postBl=[];postDf=[]}}

// ---------- Ultra lighting (gfx.js skyLight, shSoft, wetDrops) ----------
// Sky lighting: the sky fill (the hemisphere light daynight.js sets each frame) takes the colour of the sky as it is
// against the clear noon sky it was tuned under (only its colour: how bright it is stays daynight.js's and rain.js's),
// and the ground's bounce takes the sun's colour and strength, in the light and in the reflections' ground (skyEnvTint,
// core.js), so the shade turns warm at sunset, blue at dusk and grey under rain. Soft sun shadows: the shadow radius
// asks the patched shadow chunk (core.js) for contact-hardening shadows, its blur per metre of fall worked out for the
// shadow area in use (shR). Rain on the machines: rain.js (wetDropsSet). Wet ground shine: groundWetU (terrain.js).
// Strengths are the Ultra tunings (TU)
const ULTRA={sky:false,pcss:false,drops:false,wetG:false};
const ulSky=new THREE.Color(),ulRef=new THREE.Color(),ulC=new THREE.Color(),ulG=new THREE.Color();
function ulMean(top,hor,glow,out){return out.copy(top).multiplyScalar(0.55).add(ulC.copy(hor).multiplyScalar(0.45)).add(ulG.copy(glow).multiplyScalar(0.12))}
// a colour's hue and saturation only (its mean channel 1)
function ulHue(c){const m=Math.max(1e-4,(c.r+c.g+c.b)/3);return c.multiplyScalar(1/m)}
ulHue(ulMean(new THREE.Color(0x4f86bd),new THREE.Color(0xbfd2dd),new THREE.Color(0),ulRef));
function ulMix(c,k,lo,hi){c.r=1+(Math.min(hi,Math.max(lo,c.r))-1)*k;c.g=1+(Math.min(hi,Math.max(lo,c.g))-1)*k;c.b=1+(Math.min(hi,Math.max(lo,c.b))-1)*k;return c}
function ultraGfx(sky,pcss,drops,wetG){ULTRA.sky=!!sky;ULTRA.pcss=!!pcss;ULTRA.drops=!!drops;ULTRA.wetG=!!wetG;if(!sky)skyEnvTint.setRGB(1,1,1);skyEnvSize(gfxShape&&gfxShape.env||(sky?256:64));wetDropsSet(drops)}
// every frame before the scene is drawn (postRender)
function ultraTick(){
  if(ULTRA.sky&&hemiL0){const k=TU.ultraSky;
    ulHue(ulMean(skyU.uTop.value,skyU.uHor.value,skyU.uGlow.value,ulSky).multiply(sky.material.color));
    ulSky.r/=ulRef.r;ulSky.g/=ulRef.g;ulSky.b/=ulRef.b;hemiL0.color.multiply(ulMix(ulSky,k,0.45,2.2));
    const sk=Math.min(1,sun.intensity/(1.6*LI))*Math.min(1,Math.max(0,LIGHT_DIR.y*2.5));
    ulHue(ulG.copy(sun.color));ulMix(ulG,0.6*k,0.5,1.8).multiplyScalar(1+(0.4*sk-0.15)*Math.min(k,1.5));
    hemiL0.groundColor.multiply(ulG);skyEnvTint.copy(ulG)}
  groundWetU.value=ULTRA.wetG?TU.ultraWetGround:0;
  if(ULTRA.pcss){const c=sun.shadow.camera,q=TU.ultraShSoft*(c.far-c.near)/(2*c.right);sun.shadow.radius=1000+Math.min(q,0.5)*1e4}}

// ---------- morning mist (idea 80) ----------
// On a cool, still morning mist lies over the lake and the low ground round it, thickest at the water and thinning
// within a few yards up, so the hills stand out of it and the town's low streets are softened; it comes as the sky
// lightens, is at its thickest round sunrise and burns off as the sun climbs past about 12 degrees. Whether a morning
// has it is rolled from the island's calendar day (isle.js isleR: likelier in spring and autumn, seldom in high
// summer), never in wind past a light breeze (wind.js windNow) or in rain. Drawn in the last screen pass (postOut) from
// the depth, so it costs one branch when there is none and adds no shader to anything else. Tuning mist (0 never)
const MIST={no:-1,day:0,k:0,col:new THREE.Color()};
function mistTick(u){let k=0;const c=typeof isleCal==='function'?isleCal():null;
  if(c&&(TU.mist??1)>0&&!edOn&&!bench.on){if(c.no!==MIST.no){MIST.no=c.no;const odds=[0.35,0.35,0.5,0.55,0.45,0.25,0.2,0.3,0.55,0.6,0.5,0.4][c.m-1];
      MIST.day=isleR(c.no,24)<odds?0.55+0.45*isleR(c.no,25):0}
    const el=dn.el,w=typeof windNow==='function'?windNow():2;
    k=MIST.day*(TU.mist??1)*ss(-7,-1,el)*(1-ss(5,13,el))*(dnMin(dn.t)<720?1:0)*(1-ss(1.8,4,w))*(1-ss(0.03,0.2,weather.r))}
  MIST.k+=(k-MIST.k)*0.02;const M=u.uMist.value;
  if(MIST.k<0.005){M.w=0;return}
  M.set(WATER,0.009*MIST.k,6+4*MIST.k,(M.w+0.00004)%100+0.0001);u.uMPI.value.copy(camera.projectionMatrixInverse);u.uMCW.value.copy(camera.matrixWorld);
  // its colour: the haze's, lifted, and warmed where the low sun lights it
  MIST.col.copy(scene.fog.color).multiplyScalar(1.08).lerp(sun.color,0.15*ss(-2,4,dn.el));u.uMistC.value.copy(MIST.col);
  u.uMistS.value.copy(SUN_DIR).multiplyScalar(ss(-3,3,dn.el));u.uMistS.value.y=Math.max(0,u.uMistS.value.y)}
// ---------- the haze's sun and the light thrown back up off the ground (every Graphics level) ----------
// the haze (core.js HZ_U) takes the sun's light toward the sun, as the sky's glow does round it, fading out as the sun
// goes down and under cloud (skySunVis). By day its colour round the horizon follows the sky's just above the horizon
// (the bottom row of skyLut, core.js), as a multiplier on the haze colour daynight.js sets from the same table, so rain
// greying it and the map editor's haze still work; read again whenever the table is
const hzRingR=Array.from({length:9},()=>new THREE.Color(1,1,1));let hzRingEl=-999;
function hzRingBuild(){hzRingEl=skyAtm.el;const d=skyLutD,h=skyAtm.hor,g=skyAtm.sunH,c=['r','g','b'];
  for(let k=0;k<9;k++){const x=k/8*(SKY_LW-1),i0=Math.floor(x),i1=Math.min(SKY_LW-1,i0+1),f=x-i0;
    for(let j=0;j<3;j++){const base=h[c[j]]+0.35*Math.max(0,g[c[j]]-h[c[j]]),v=(d[i0*4+j]*(1-f)+d[i1*4+j]*f)/255;
      hzRingR[k][c[j]]=Math.min(3,Math.max(0.3,v/Math.max(base,0.01)))}}}
function hazeTick(){const u=HZ_U,d=Math.min(1,Math.max(0,(SUN_DIR.y+0.1)/0.15));
  u.uHzSun.value.set(SUN_DIR.x,SUN_DIR.y,SUN_DIR.z,1);u.uHzSunC.value.copy(skyU.uSunC.value).multiplyScalar(0.62*skySunVis.value*d);
  u.uHzLow.value.set(WATER,1/60,TU.hazeLow,u.uHzLow.value.w);
  if(skyAtm.el>-900&&skyAtm.el!==hzRingEl)hzRingBuild();
  const k=skyU.uPhysK.value*TU.hazeSun*skySunVis.value;
  for(let i=0;i<9;i++){const r=hzRingR[i];u.uHzRing.value[i].set(1+(r.r-1)*k,1+(r.g-1)*k,1+(r.b-1)*k)}}
// the ground round you lit by the sun throws some of that light back up onto whatever faces down or sideways (the
// shady undersides of machines, eaves, the sides of a trench): added to the sky fill's ground colour (daynight.js sets
// it fresh each frame). On High and Ultra (gfx.js bounce) what the ground sends up is measured: the ground within 50 ft
// drawn from above every 1.5 s into a 4 by 4 picture, as it is lit (shadows, lamps, the lake), and read back without
// waiting. Otherwise it is an earth colour lit by the sun. Only how things look
const bnAlb=new THREE.Color(0.17,0.15,0.1),bnC=new THREE.Color(),bnT=new THREE.Color(),bnPr=new THREE.Color();
const bnCam=new THREE.OrthographicCamera(-15,15,15,-15,1,140);bnCam.up.set(0,0,-1);
let bnOn=false,bnHave=false,bnBusy=false,bnNext=0,bnRT=null,bnBuf=null;
// only the ground is drawn into it (layer BN_LAYER, which the main camera never looks at by itself): the ground meshes
// (groundMat, or the far ground's dirt attribute), the lake and the lights. Drawing the whole scene there built a
// second copy of nearly every shader (a picture off the screen has its own colour space) and drew every machine,
// tree and house again every 1.5 s. Re-tagged every 20 probes, so ground the map editor rebuilds joins in
const BN_LAYER=5;bnCam.layers.set(BN_LAYER);let bnTagN=0;
function bnLayers(){if(bnTagN--%20)return;bnTagN=19;
  scene.traverse(o=>{if(o.isLight){o.layers.enable(BN_LAYER);return}if(!o.isMesh||o.isInstancedMesh)return;const m=o.material,g=o.geometry;
    if(m===groundMat||g&&g.attributes&&g.attributes.dirt||m&&m.defines&&m.defines.LK_TOP!==undefined)o.layers.enable(BN_LAYER)})}
function bounceGfx(on){if(bnOn===!!on)return;bnOn=!!on;bnHave=false;if(!on&&bnRT){bnRT.dispose();bnRT=null}}
// The probe draws the ground with shaders of its own kind (its picture is not the screen's), which nothing built ahead:
// when the lamps went dark the ground's and the water's were built in the frame of the next probe, the 5.9 s freeze two
// minutes into the owner's v465 play. The shader check (shGateTick, main.js) hands what it is about to pass to bnWarm,
// which builds the probe's kind in the background; the probe waits meanwhile (the bounce holds its last colour)
let bnWait=0;
function bnWarm(L){if(!bnOn||!bnRT||!renderer.compileAsync)return;const B=L.filter(o=>o.layers.test(bnCam.layers));if(!B.length)return;
  const root={isObject3D:true,traverseVisible(){},traverse(cb){for(const o of B)cb(o)}},t=renderer.getRenderTarget(),lt=!ltSl.hid.length&&!ltSl.night;
  if(lt)ltHide(true);renderer.setRenderTarget(bnRT);bnWait++;const end=()=>{bnWait--};
  try{renderer.compileAsync(root,bnCam,scene).then(end,end)}catch(e){end()}finally{renderer.setRenderTarget(t);if(lt)ltShow()}}
function bnMake(){if(bnRT)return;const f=renderer.extensions.has('EXT_color_buffer_float');bnRT=new THREE.WebGLRenderTarget(4,4,{type:f?THREE.FloatType:THREE.UnsignedByteType});bnBuf=f?new Float32Array(64):new Uint8Array(64)}
// (and all it draws, with the loading's first shader pass, main.js warmAllTick: left to the first probe they were built there and then)
function bnWarmAll(){if(!bnOn)return;bnMake();bnLayers();const L=[];scene.traverse(o=>{if(o.isMesh&&o.layers.test(bnCam.layers))L.push(o)});bnWarm(L)}
// (never while a Graphics change is getting ready: Medium has no probe, so the first change to High drew the island and the lake with two shaders
// nothing had asked for, in the one second's rest before the first frame, and the owner's PC stood still 8.8 s, v690 row 1138. gfxHold asks for them now)
function bnProbe(){const now=performance.now();if(bnBusy||bnWait||now<bnNext||renderer.xr.isPresenting||gfxHold.dark||!LOADP.done&&shBld())return;bnNext=now+1500;
  bnMake();
  bnLayers();const c=sun.target.position;bnCam.position.set(c.x,c.y+70,c.z);bnCam.lookAt(c.x,c.y,c.z);bnCam.updateMatrixWorld();
  const rt=renderer.getRenderTarget(),au=renderer.shadowMap.autoUpdate,bg=scene.background;
  renderer.shadowMap.autoUpdate=false;scene.background=null;renderer.setRenderTarget(bnRT);
  try{renderer.render(scene,bnCam)}finally{renderer.setRenderTarget(rt);renderer.shadowMap.autoUpdate=au;scene.background=bg}
  bnBusy=true;const k=bnBuf instanceof Uint8Array?1/255:1;
  glReadAsync(bnRT,0,0,4,4,bnBuf,'ground_bounce').then(()=>{let r=0,g=0,b=0;
    for(let i=0;i<64;i+=4){r+=bnBuf[i];g+=bnBuf[i+1];b+=bnBuf[i+2]}
    if(isFinite(r+g+b)){bnPr.setRGB(r*k/16,g*k/16,b*k/16);bnHave=true}bnBusy=false}).catch(()=>{bnBusy=false;bnOn=false})}
function bounceTick(){if(!hemiL0||hemiL0.intensity<=1e-4)return;
  if(bnOn&&!edOn)bnProbe();
  // what the ground sends up, as irradiance on a face looking straight down: π × its brightness, or albedo × the sun on it
  if(bnOn&&bnHave)bnT.copy(bnPr).multiplyScalar(Math.PI);
  else bnT.copy(sun.color).multiply(bnAlb).multiplyScalar(sun.intensity*Math.max(0,LIGHT_DIR.y));
  bnC.lerp(bnT,0.05);hemiL0.groundColor.add(bnT.copy(bnC).multiplyScalar(0.5*TU.bounce/hemiL0.intensity))}

// ---------- the eye adjusting outdoors (gfx.js autoExp) ----------
// Five times a second the picture (drawn off-screen, as the screen effects draw it; with the eye adjusting on, it always
// is) is shrunk to 16 by 9 brightness readings and read back without waiting. Their mean on a log scale (so the sky
// can't swamp the rest, the middle counting double) sets where the exposure (exAdapt, core.js) eases to, so the picture
// comes toward TU.aeKey: up when you look into deep shade, under a bridge or into the woods, down over bright water or
// open sky, by TU.autoExp of the way. It opens up less as night falls (the night keeps its own look), rests at 1 in a
// room (rmAdapt has that), the map editor and the speed test, and never goes past TU.aeMax or TU.aeMin. Only how bright
// the picture is, never what anything does
let aeOn=false,aeBusy=false,aeNext=0,aeRT=null,aeT=1,aeRaw=1,aeLast=0,aeG=0;
const aeBuf=new Uint8Array(16*9*4);
const aeLumMat=postMat('uniform sampler2D tSrc;uniform vec2 uTexel;varying vec2 vUv;\n'+
  'void main(){vec3 s=vec3(0.0);for(int i=0;i<4;i++)for(int j=0;j<4;j++)s+=texture2D(tSrc,vUv+(vec2(i,j)-1.5)*uTexel).rgb;\n'+
  ' gl_FragColor=vec4(sqrt(dot(s/16.0,vec3(0.2126,0.7152,0.0722))),0.0,0.0,1.0);}',{tSrc:{value:null},uTexel:{value:new THREE.Vector2(1/64,1/36)}});
function autoExpGfx(on){aeOn=!!on;if(!aeOn){aeT=1;if(aeRT){aeRT.dispose();aeRT=null}}}
// every frame: ease toward the last reading's target
function aeTick(){const now=performance.now(),dt=Math.min(0.25,(now-(aeLast||now))/1000);aeLast=now;
  // (in a room the eye's own rise, rmAdapt, has the brightening; the reading may only bring it down: a white room in
  // daylight with its own light bounced round it, forgetown.js inRL, stood near white at the fixed rise, the café of
  // the owner's v604 tour. Tuning aeIn is how far down it may come, 100% = never)
  const ok=aeOn&&postOn()&&!edOn&&!(typeof bench!=='undefined'&&bench.on),tgt=!ok?1:rmAdapt===1?aeT:Math.min(1,Math.max(TU.aeIn??0.42,aeRaw));
  exAdapt+=(tgt-exAdapt)*(1-Math.exp(-dt/Math.max(0.05,TU.aeSpeed)));renderer.toneMappingExposure=rmExp0*rmAdapt*exAdapt}
// with the picture drawn off-screen: take a reading now and then
function aeMeasure(){const now=performance.now();if(!aeOn||aeBusy||now<aeNext)return;aeNext=now+200;
  if(!aeRT)aeRT=new THREE.WebGLRenderTarget(16,9,{depthBuffer:false});
  aeLumMat.uniforms.tSrc.value=postCol||postRT.texture;postPass(aeLumMat,aeRT);aeBusy=true;
  glReadAsync(aeRT,0,0,16,9,aeBuf,'exposure').then(()=>{let sum=0,wt=0;
    for(let y=0;y<9;y++)for(let x=0;x<16;x++){const v=aeBuf[(y*16+x)*4]/255,w=x>=4&&x<12&&y>=2&&y<7?2:1;sum+=w*Math.log(0.002+v*v);wt+=w}
    const G=aeG=Math.exp(sum/wt),up=1+(TU.aeMax-1)*Math.min(1,DAY.lum*1.2);
    aeRaw=exAdapt*Math.pow(TU.aeKey/G,TU.autoExp*0.5);aeT=Math.min(up,Math.max(TU.aeMin,aeRaw));aeBusy=false}).catch(()=>{aeBusy=false})}
