// Corley's Island: woods on the far shores (item 241). The front mountain range across the lake (scenery.js, the first
// of MTN_MESH) is painted forest on its gentler lower slopes; this stands real tree shapes on them, thousands of flat
// cards that always turn to face you, too far off for anyone to see they are flat: spruce and fir higher up, maples,
// oaks and birches lower down, turning, browning and going bare with the season as the island's own trees do
// (seasonLeaf, trees.js), in stands with clearings between. All of it one draw (an InstancedMesh, no shadow), lit by the
// sun and sky and hazed with distance exactly as the mountain under it (MTN_U). Built once at load from the mountain's
// own triangles. Graphics' Far-shore woods (gfx.js fwood: 0 off, else the share of the trees drawn); only with the
// lit mountains (mtnQ), since the plain ones on Low have no haze of their own to share.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

const FW_MAX=24000,FW_PER=1/34;   // the most cards; trees per square metre of forest at full density (about 1 per 34 m2)
const FW_TOP=190;   // the tree line, m over the lake (the lit mountains' forest stops about there, scenery.js)
const fw={im:null,n:0,want:1,d:-1,lf:null};
// the cards' picture: four silhouettes side by side (spruce, fir, round crown, tall crown), grey shaded light at the top
// and edges dark, alpha ragged at the rim; a crown's alpha also runs from solid at its heart to thin at its edge, so a
// card going bare (fwBare) loses its outer leaves first and keeps its trunk and limbs
function fwTex(){const W=256,H=128,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d'),im=x.createImageData(W,H),D=im.data;
  let s=91;const R=()=>{s=(s*16807)%2147483647;return s/2147483647};
  const blobs=[[],[],[],[]];
  // conifers: tiers of boughs, wider below; broadleaf: clusters of round masses over a short trunk
  for(let k=0;k<2;k++){const nT=k?9:12;for(let t=0;t<nT;t++){const f=t/(nT-1),y=8+f*100,w=(k?0.36:0.44)*(0.12+0.88*f)*64;
      for(let b=0;b<14;b++)blobs[k].push([32+(R()*2-1)*w*0.9,y+(R()*2-1)*5,3+R()*4*(0.4+f)])}}
  for(let k=2;k<4;k++){const cy=k===2?52:46,rx=k===2?27:20,ry=k===2?40:46;
    for(let b=0;b<70;b++){const a=R()*6.283,r=Math.sqrt(R());blobs[k].push([32+Math.cos(a)*r*rx*0.85,cy+Math.sin(a)*r*ry*0.85,5+R()*7])}}
  // each mass stamped over its own square (not every mass tried at every pixel: a tenth of the time)
  const A=new Float32Array(64*H*4),HX=new Float32Array(64*H*4);
  for(let k=0;k<4;k++)for(const [bx,by,br] of blobs[k]){for(let py=Math.max(0,Math.floor(by-br));py<Math.min(H,Math.ceil(by+br));py++)for(let px=Math.max(0,Math.floor(bx-br));px<Math.min(64,Math.ceil(bx+br));px++){
      const X=px+0.5,Y=py+0.5,d=Math.hypot(X-bx,Y-by)/br;if(d>=1)continue;const q=k*64*H+py*64+px;A[q]=Math.max(A[q],1-d);HX[q]=Math.max(HX[q],(1-d)*(1-(by-Y)/br*0.3))}}
  for(let k=0;k<4;k++)for(let py=0;py<H;py++)for(let px=0;px<64;px++){const q=k*64*H+py*64+px,a=A[q],hx=HX[q],X=px+0.5,Y=py+0.5;
    const tr=k<2?(Y>104&&Math.abs(X-32)<2.2):(Y>70&&Math.abs(X-32)<2.6+(Y-70)*0.02)||(k>=2&&Y>58&&Y<92&&Math.abs(X-32-(Y-75)*(k===2?0.35:-0.25))<1.3);
    const o=(py*W+k*64+px)*4;
    // shade: lighter toward the top and the sunny side of each mass, darker in the gaps
    let l=0.55+0.35*hx-0.25*Y/H+0.12*(hash(px*0.7,py*0.9)-0.5);
    if(tr&&a<0.25){D[o]=D[o+1]=D[o+2]=Math.round(255*0.55);D[o+3]=255;continue}
    D[o]=D[o+1]=D[o+2]=Math.round(255*Math.max(0.15,Math.min(1,l)));
    // alpha: 1 inside, falling to 0 at the rim; the noise makes the edge ragged
    const al=a>0?Math.min(1,a*2.2+0.25*(hash(px*1.3+k,py*1.7)-0.5)):0;D[o+3]=Math.round(255*Math.max(0,al))}
  x.putImageData(im,0,0);const t=new THREE.CanvasTexture(cv);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=1;return t}
// where they stand: every triangle of the front range low enough (6 ft to the tree line, about 620 ft over the lake), gentle enough
// and not under the near ground (the mainland, foothills and town: baseHeight above it there), nor on the freight line's
// causeway at the range's foot (train.js: r about 800 m on its arc, its ends curving out to about 890 m into the
// tunnels); scattered by area with a deterministic seed, thicker in stands and thin in clearings (a slow value noise)
function fwPlace(){const M=MTN_MESH[0];if(!M)return [];const g=M.geometry,P=g.attributes.position.array,I=g.index.array,out=[];
  let s=4021;const R=()=>{s=(s*16807)%2147483647;return s/2147483647};
  const vn=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),fx=x-i,fz=z-j,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
    return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v};
  const TA0=typeof TRN_A0==='number'?TRN_A0:3.28,TA1=typeof TRN_A1==='number'?TRN_A1:6.0,TR=typeof TRN_RAMP==='number'?TRN_RAMP:0.17,A0=TA0-0.12,A1=TA1+0.12,ta=new THREE.Vector3(),tb=new THREE.Vector3(),tc=new THREE.Vector3(),e1=new THREE.Vector3(),e2=new THREE.Vector3(),n=new THREE.Vector3();
  for(let t=0;t<I.length;t+=3){ta.fromArray(P,I[t]*3);tb.fromArray(P,I[t+1]*3);tc.fromArray(P,I[t+2]*3);
    e1.subVectors(tb,ta);e2.subVectors(tc,ta);n.crossVectors(e1,e2);const L=n.length();if(L<1e-6)continue;const ny=Math.abs(n.y)/L;
    if(ny<0.45)continue;const yl=Math.min(ta.y,tb.y,tc.y)-WATER,yh=Math.max(ta.y,tb.y,tc.y)-WATER;if(yh<1.8||yl>FW_TOP)continue;
    const area=Math.abs(n.y)/2,mx=(ta.x+tb.x+tc.x)/3,mz=(ta.z+tb.z+tc.z)/3;
    const stand=ss(0.32,0.62,vn(mx/55,mz/55)*0.75+vn(mx/17,mz/17)*0.25);if(stand<=0)continue;
    let k=area*FW_PER*stand*ss(0.45,0.75,ny)*(1-ss(FW_TOP*0.6,FW_TOP,yl));const c=Math.floor(k)+(R()<k-Math.floor(k)?1:0);
    for(let q=0;q<c;q++){let a=R(),b=R();if(a+b>1){a=1-a;b=1-b}
      const x=ta.x+e1.x*a+e2.x*b,y=ta.y+e1.y*a+e2.y*b,z=ta.z+e1.z*a+e2.z*b,h=y-WATER;if(h<1.8||h>FW_TOP)continue;
      const r=Math.hypot(x,z);let an=Math.atan2(z,x);if(an<0)an+=Math.PI*2;
      if(an>A0&&an<A1&&r<(an<TA0+TR||an>TA1-TR?905:832))continue;
      if(typeof baseHeight==='function'&&baseHeight(x,z)>y-1.5)continue;
      // conifers take over going up the slope; low by the shore mostly broadleaf
      const w=R(),con=R()<0.25+0.65*ss(8,70,h),sh=con?(R()<0.55?0:1):(R()<0.5?2:3);
      out.push({x,y,z,sh,con,w,w2:R(),H:(con?14+R()*12:11+R()*9)*(0.85+0.3*stand)})}}
  // shuffled, so any first part of the list is an even thinning of the whole (fw.want)
  for(let i=out.length-1;i>0;i--){const j=Math.floor(R()*(i+1)),t=out[i];out[i]=out[j];out[j]=t}
  return out.slice(0,FW_MAX)}
function fwBuild(){if(fw.im||typeof MTN_MESH==='undefined'||!MTN_MESH[0])return;const L=fwPlace();fw.lf=L;
  const g=new THREE.PlaneGeometry(1,1);g.translate(0,0.5,0);
  // which of the four pictures (u offset) and how bare: per card
  const sh=new Float32Array(FW_MAX),bare=new Float32Array(FW_MAX);
  g.setAttribute('fwSh',new THREE.InstancedBufferAttribute(sh,1));g.setAttribute('fwBare',new THREE.InstancedBufferAttribute(bare,1));
  const mat=new THREE.MeshLambertMaterial({map:fwTex(),alphaTest:0.5,fog:false,side:THREE.DoubleSide});
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,MTN_U);
    s.vertexShader='attribute float fwSh,fwBare;varying float vFwBare;varying vec3 vMtnP;\n'+s.vertexShader
      .replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=vec2((fwSh+uv.x)*0.25,uv.y);vFwBare=fwBare;')
      // turned to face the camera about the upright: the card's middle and size from its matrix, its width along the
      // view's right (flattened), its height straight up
      .replace('#include <project_vertex>',`vec4 fwC=modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0);
        vec2 fwR=normalize(vec2(viewMatrix[0][0],viewMatrix[2][0])+vec2(1e-5,0.0));
        vec3 fwW=fwC.xyz+vec3(fwR.x,0.0,fwR.y)*position.x*length(instanceMatrix[0].xyz)+vec3(0.0,position.y*length(instanceMatrix[1].xyz),0.0);
        vMtnP=fwW;vec4 mvPosition=viewMatrix*vec4(fwW,1.0);gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader='uniform vec3 uSun,uSunC,uHaze;uniform float uHzD,uGlow;varying float vFwBare;varying vec3 vMtnP;\n'+s.fragmentShader
      // (a far card's picture is its small copy, where the crown's edge averages toward clear: its alpha is raised a
      // step for each halving, so the crowns keep their size far off). Bare: the outer leaves go first (the picture's
      // alpha falls toward the rim), and what is left turns the grey of bare twigs, which far off reads as the grey-brown haze of a winter wood
      .replace('#include <alphatest_fragment>','{vec2 fwT=vMapUv*vec2(256.0,128.0);float fwL=max(0.0,log2(max(length(dFdx(fwT)),length(dFdy(fwT)))));\ndiffuseColor.a=diffuseColor.a>0.995?1.0:diffuseColor.a*(1.0-0.6*vFwBare)*(1.0+0.3*fwL);}\n\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.075,0.068,0.064)*(0.6+0.4*texture2D(map,vMapUv).r),vFwBare);\n#include <alphatest_fragment>')
      // lit as a crown is: mostly from above, a little from the side you see
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz*0.75+vec3(0.0,0.0,0.55));')
      // the mountain's haze (scenery.js mtnMat), so the woods sink into the air as the slope under them does
      .replace('#include <fog_fragment>',`{vec3 mv=vMtnP-cameraPosition;float md=length(mv),mz=max(vMtnP.y-(${WATER.toFixed(2)}),0.0);
        float hz=1.0-exp(-max(md-150.0,0.0)/uHzD*mix(1.25,0.45,smoothstep(0.0,350.0,mz)));float sg=max(dot(mv/md,uSun),0.0);
        hz=max(hz,0.9*exp(-mz/65.0)*smoothstep(450.0,820.0,md));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze+uSunC*(0.3*pow(sg,6.0)+0.45*pow(sg,40.0))*uGlow,clamp(hz,0.0,1.0));}`)};
  mat.customProgramCacheKey=()=>'fwoods5';
  const im=new THREE.InstancedMesh(g,mat,FW_MAX);im.name='farwoods';im.frustumCulled=false;im.castShadow=false;im.receiveShadow=false;
  im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(FW_MAX*3),3);im.renderOrder=-0.4;
  const o=new THREE.Object3D();
  for(let i=0;i<L.length;i++){const t=L[i];sh[i]=t.sh;
    // a conifer's card is about two-fifths as wide as tall, a broadleaf's three-quarters; sunk a little into the slope
    o.position.set(t.x,t.y-0.6,t.z);o.scale.set(t.H*(t.con?0.42:0.74),t.H,1);o.updateMatrix();im.setMatrixAt(i,o.matrix)}
  im.count=0;fw.im=im;scene.add(im);fwSeason();fwShow()}
// the colours and bareness for the date: conifers a dark blue-green; the broadleaf ones as the island's own maples,
// oaks and birches go (seasonLeaf: an oak keeps its dry brown leaves through the winter), each with its own dates and
// autumn colour from its hashes, a shade darker than near ones as a crown is in the mass
function fwSeason(){const im=fw.im;if(!im)return;const d=typeof SEASON_TREE==='object'?SEASON_TREE.d:180;if(d===fw.d)return;fw.d=d;
  const C=im.instanceColor.array,B=im.geometry.attributes.fwBare.array,L=fw.lf,sp=[2,3,4];
  for(let i=0;i<L.length;i++){const t=L[i];
    if(t.con){const v=0.75+0.35*t.w2;C[i*3]=0.16*v;C[i*3+1]=0.27*v;C[i*3+2]=0.2*v;B[i]=0;continue}
    let k=sp[Math.floor(t.w*3)%3];if(!TREE_SP[k]||!TREE_GREEN[TREE_SP[k].id])k=TREE_SP.findIndex(s=>TREE_GREEN[s.id]);
    const c=seasonLeaf(k,{c:treeLeafTint(k,Math.floor(t.w2*6),0.95)},t.w,t.w2);
    C[i*3]=c[0]*0.62;C[i*3+1]=c[1]*0.62;C[i*3+2]=c[2]*0.62;B[i]=c[3]}
  im.instanceColor.needsUpdate=true;im.geometry.attributes.fwBare.needsUpdate=true}
// Graphics: how many are drawn (fwood, 0 none) and only with the lit mountains
function fwShow(){const im=fw.im;if(!im)return;im.count=typeof mtnOn!=='undefined'&&mtnOn?Math.round(Math.min(fw.lf.length,FW_MAX)*Math.max(0,Math.min(1,fw.want))):0;im.visible=im.count>0}
function farWoodsGfx(v){fw.want=v==null?1:+v;if(!fw.im&&fw.want>0)fwBuild();fwShow()}
