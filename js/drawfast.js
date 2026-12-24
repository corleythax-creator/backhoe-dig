// Corley's Island: the same picture with less said to the graphics card. On Main Street the frame waits on the game's
// own code, and two thirds of that is three.js handing each material its numbers and pictures (Dec 22: 310 changes of
// material a frame, about 9,800 numbers looked at, 6,000 calls, most of them saying again what the card already knew).
// Four savings, none of which changes what is drawn (Tuning drawFast 0 turns them all off):
//  - the numbers every material shares (the haze's ring, the street lamps, the sun's shadow matrix...) are read once a
//    drawing and sent to a shader only when they differ from what that shader was last sent. three.js sends every list
//    of numbers again at each change of material;
//  - the pictures nearly every material shares (the shadows, the sky's reflection, the snow and dirt patterns) stay in
//    places of their own on the card, past the 16 three.js hands out in turn, so they are not put back each time;
//  - see-through two-sided things (glass, signs) are drawn in two passes, back faces then front, and three.js worked out
//    which shader each pass needs from nothing, every time. Here each pass's shader is remembered.
//  - (Dec 24) a mesh's lists (where each copy stands, a townsperson's pose) are sent only when they differ from what was
//    last sent: of the 230 sent every frame on Main Street 130 were the same again, five or six for each kind of
//    townsperson in view. And a list with nothing in it sends nothing: three.js asks for 0 numbers, which WebGL takes to
//    mean all the rest of it (150 KB each time for the empty tree lists). Tuning sameSkip 0 sends them all.
// It works through three.js r186's own renderer objects (uniform lists and texture units): check it again when three.js
// is upgraded (dfOk stays false and three's own way is used if they are not where they are expected).
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const DF={ok:false,ep:1,recs:new WeakMap(),pins:new Array(12).fill(null),tex:new Set(),next:0};
const dfOn=()=>DF.ok&&(typeof TU==='undefined'||(TU.drawFast??1)>0);
// ---------- shared numbers: a copy of each list, and a count that goes up when it changes ----------
// (looked at once in each drawing, DF.ep: every renderer.render and every change of target starts another)
function dfFlat(v){                       // how many numbers it holds, or -1 for something not handled here
  if(ArrayBuffer.isView(v))return v.length;
  if(Array.isArray(v)){if(!v.length)return -1;const a=v[0];if(typeof a==='number')return v.length;const n=a?dfFlat1(a):-1;return n<0?-1:n*v.length}
  return v&&typeof v==='object'?dfFlat1(v):-1}
function dfFlat1(a){return a.isMatrix4?16:a.isMatrix3?9:a.isVector4?4:a.isVector3||a.isColor?3:a.isVector2?2:-1}
function dfOne(a,s,i){                    // one vector or matrix against the copy from i on: true if it changed
  let ch=false;const e=a.elements;
  if(e!==undefined){for(let k=0;k<e.length;k++)if(s[i+k]!==e[k]){s[i+k]=e[k];ch=true}return ch}
  if(a.isColor===true){if(s[i]!==a.r||s[i+1]!==a.g||s[i+2]!==a.b){s[i]=a.r;s[i+1]=a.g;s[i+2]=a.b;ch=true}return ch}
  if(s[i]!==a.x||s[i+1]!==a.y){s[i]=a.x;s[i+1]=a.y;ch=true}
  if(a.z!==undefined&&s[i+2]!==a.z){s[i+2]=a.z;ch=true}
  if(a.w!==undefined&&s[i+3]!==a.w){s[i+3]=a.w;ch=true}
  return ch}
function dfRec(v){let r=DF.recs.get(v);if(r)return r;const n=dfFlat(v);if(n<0)return null;
  r={v,n,s:new Float64Array(n).fill(NaN),ver:0,ep:0,arr:Array.isArray(v)&&typeof v[0]!=='number'};DF.recs.set(v,r);return r}
function dfLook(r){r.ep=DF.ep;const v=r.v,s=r.s;let ch=false;
  if(r.arr){if(v.length&&r.n%v.length===0){const k=r.n/v.length;for(let i=0;i<v.length;i++)if(dfOne(v[i],s,i*k))ch=true}else ch=true}
  else if(v.length!==undefined){if(v.length!==r.n)ch=true;else for(let i=0;i<r.n;i++)if(s[i]!==v[i]){s[i]=v[i];ch=true}}
  else ch=dfOne(v,s,0);
  if(ch)r.ver++}
// ---------- shared pictures: a place each on the card, for the 12 put there most ----------
const DF_U0=16,DF_UN=12,DF_SH=28;         // units 16 to 27; the sun's shadow maps in 28 and on
function dfPins(){                        // looked at again every few hundred drawings: the busiest pictures keep or get one
  const L=[...DF.tex].filter(t=>t._dfN>=60).sort((a,b)=>b._dfN-a._dfN).slice(0,DF_UN),keep=new Set(L);
  for(let i=0;i<DF_UN;i++){const t=DF.pins[i];if(t&&!keep.has(t)){t._dfU=0;DF.pins[i]=null}}
  for(const t of L)if(!t._dfU){const i=DF.pins.findIndex(x=>!x);t._dfU=DF_U0+i;DF.pins[i]=t}
  for(const t of DF.tex)t._dfN=0;DF.tex.clear()}
// the sun's shadow maps are set at every single draw: kept in their own places and checked only if something else went there
function dfShadow(gl,v,textures){const n=v.length;let ok=dfOn()&&n<=4;for(let i=0;ok&&i<n;i++)if(!v[i])ok=false;
  if(!ok)return this._set0.call(this,gl,v,textures);
  const c=this.cache;let same=c.length>=n;for(let i=0;same&&i<n;i++)if(c[i]!==DF_SH+i)same=false;
  if(!same){const u=new Int32Array(n);for(let i=0;i<n;i++)u[i]=DF_SH+i;gl.uniform1iv(this.addr,u);for(let i=0;i<n;i++)c[i]=DF_SH+i}
  if(DF.shV===v&&DF.shE===DF.ep&&DF.shB===gpuMem.hi)return;
  for(let i=0;i<n;i++)textures.setTexture2D(v[i],DF_SH+i);
  DF.shV=v;DF.shE=DF.ep;DF.shB=gpuMem.hi}
// ---------- a material's list, sorted into kinds the first time it is sent ----------
// 0 three.js's own way · 1 one number · 2 shared numbers (a record) · 3 a flat picture · 4 a cube
function dfPlan(seq,values){const P=[],lib=DF.lib||(DF.lib=new Set(Object.values(THREE.ShaderLib).flatMap(s=>Object.keys(s.uniforms))));
  for(let i=0;i<seq.length;i++){const u=seq[i],c=values[u.id],v=c.value;let k=0;
    if(c.needsUpdate===undefined){
      if(u.type===0x8b5e&&u.size===undefined)k=3;
      else if(u.type===0x8b60&&u.size===undefined)k=4;
      else if(u.seq===undefined&&typeof v==='number'&&u.type===0x1406&&u.size===undefined)k=1;
      else if(u.seq===undefined&&v&&typeof v==='object'&&(u.size!==undefined||!lib.has(u.id))&&!(v.isTexture||Array.isArray(v)&&v[0]&&v[0].isTexture)&&dfFlat(v)>0)k=2}
    P.push({u,c,k,v:null,r:null})}
  P.values=values;return P}
function dfUpload(gl,seq,values,textures){
  if(!dfOn())return DF.up0.call(this,gl,seq,values,textures);
  let P=seq._df;if(P===undefined||P.values!==values)P=seq._df=dfPlan(seq,values);
  for(let i=0,n=P.length;i!==n;i++){const e=P[i],c=e.c,u=e.u,v=c.value;
    switch(e.k){
      case 1:if(u.cache[0]!==v)u.setValue(gl,v,textures);break;
      case 2:{if(e.v!==v){e.v=v;e.r=v&&typeof v==='object'?dfRec(v):null}const r=e.r;if(r===null){u._dfR=null;u.setValue(gl,v,textures);break}
        // (a single colour or point is looked at each time: a townsperson's eyes are placed as each part of them is drawn)
        if(r.ep!==DF.ep||r.n<=4)dfLook(r);if(u._dfR===r&&u._dfV===r.ver)break;u.setValue(gl,v,textures);u._dfR=r;u._dfV=r.ver;break}
      case 3:case 4:{if(!v||!v.isTexture||v.isVideoTexture){u.setValue(gl,v,textures);break}
        if(!v._dfN){DF.tex.add(v);v._dfN=1}else v._dfN++;
        const unit=v._dfU||textures.allocateTextureUnit(),h=u.cache;if(h[0]!==unit){gl.uniform1i(u.addr,unit);h[0]=unit}
        if(e.k===3)textures.setTexture2D(v,unit);else textures.setTextureCube(v,unit);break}
      default:if(c.needsUpdate!==false){if(u._dfR)u._dfR=null;u.setValue(gl,v,textures)}}}}
// hooked in once three.js has made its first shader (its list class is reached through one)
function dfHook(){DF.tried=true;try{const gl=renderer.getContext(),p=renderer.info.programs.find(p=>p.usedTimes>0&&(!p.isReady||p.isReady()));if(!p){DF.tried=false;return}
    const U=p.getUniforms().constructor;if(typeof U.upload!=='function'||typeof U.seqWithValue!=='function'||gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)<32)return;
    DF.up0=U.upload;U.upload=dfUpload;
    // (each shader's shadow list is found as its uniforms are first read)
    const sv=U.prototype.setValue;U.prototype.setValue=function(gl,name,value,textures){const u=this.map[name];if(u===undefined)return;
      if(u._set0===undefined&&name==='directionalShadowMap'){u._set0=u.setValue;if(u.size!==undefined&&u.type===gl.SAMPLER_2D_SHADOW)u.setValue=dfShadow}
      u.setValue(gl,value,textures)};
    DF.sv0=sv;DF.ok=true}catch(e){console.warn('drawfast: left off',e)}}
{const r0=renderer.render;renderer.render=function(s,c){DF.ep++;if(!DF.tried&&renderer.info.programs&&renderer.info.programs.length)dfHook();if(++DF.next>=600){DF.next=0;dfPins()}return r0.call(renderer,s,c)};
  const t0=renderer.setRenderTarget;renderer.setRenderTarget=function(t,f,l){DF.ep++;return t0.call(renderer,t,f,l)}}
// ---------- see-through two-sided things ----------
// three.js asks a material whether it is to be drawn in one pass just after this hook of its own: such a material answers
// yes, and its two passes are made here, each with the shader and list it had last time. Anything that calls for another
// shader (other lights, another kind of object, the material changed) goes the long way round once, as before
DF.two=null;
THREE.Material.prototype.onBeforeRender=function(){if(this.transparent===true&&this.side===THREE.DoubleSide&&this.forceSinglePass===false&&dfOn()){if(DF.two)DF.two.forceSinglePass=false;DF.two=this;this.forceSinglePass=true}};
{const rbd=renderer.renderBufferDirect.bind(renderer),props=renderer.properties;
  renderer.renderBufferDirect=function(cam,sc,g,m,o,gr){
    if(DF.two!==m)return rbd(cam,sc,g,m,o,gr);
    DF.two=null;const R=m._dfTwo||(m._dfTwo=[{},{}]);let force=false;
    try{for(let i=0;i<2;i++){m.side=i===0?THREE.BackSide:THREE.FrontSide;const p=props.get(m),e=R[i];
        const hit=!force&&e.p!==undefined&&e.ver===m.version&&p.__version===m.version&&e.lv===p.lightsStateVersion&&e.un===p.uniforms;
        if(hit){p.currentProgram=e.p;p.uniformsList=e.l}else p.__version=-1;
        rbd(cam,sc,g,m,o,gr);
        if(!hit||p.currentProgram!==e.p)force=i===0;
        e.p=p.currentProgram;e.l=p.uniformsList;e.ver=m.version;e.lv=p.lightsStateVersion;e.un=p.uniforms}}
    finally{m.side=THREE.DoubleSide;m.forceSinglePass=false}}}
// ---------- lists sent again unchanged ----------
// one record a buffer: the last piece sent to it and a copy. A list that keeps changing is let by for a while rather than
// compared and copied each time; anything over 64 KB always is
const DF_S={recs:new WeakMap(),skip:0,sent:0,max:65536};
{const gl=renderer.getContext(),AB=gl.ARRAY_BUFFER,sub=gl.bufferSubData,data=gl.bufferData;
  gl.bufferData=function(t){if(t===AB){const b=gpuMem.ab();if(b)DF_S.recs.delete(b)}return data.apply(gl,arguments)};
  gl.bufferSubData=function(t,off,a,from,len){const S=DF_S;
    if(t!==AB||from===undefined&&arguments.length>3||!ArrayBuffer.isView(a)||typeof TU!=='undefined'&&(TU.sameSkip??1)<=0){
      if(t===AB){const b=gpuMem.ab();if(b)S.recs.delete(b)}return sub.apply(gl,arguments)}
    if(len===0&&arguments.length===5)return;
    const b=gpuMem.ab(),u=a.BYTES_PER_ELEMENT,f=from||0,bytes=(len||a.length-f)*u,p=a.byteOffset+f*u;
    if(!b||bytes>S.max||(bytes|p)&3){if(b)S.recs.delete(b);S.sent++;return sub.apply(gl,arguments)}
    let r=S.recs.get(b);if(r===undefined)S.recs.set(b,r={src:null,v:null,c:null,off:-1,p:-1,n:0,miss:0,rest:0});
    if(r.rest>0){r.rest--;r.off=-1;S.sent++;return sub.apply(gl,arguments)}
    const n=bytes>>2;if(r.src!==a.buffer){r.src=a.buffer;r.v=new Int32Array(a.buffer,0,a.buffer.byteLength>>2);r.off=-1}
    const v=r.v,q=p>>2;
    if(r.off===off&&r.n===n){const c=r.c;let i=0;while(i<n&&c[i]===v[q+i])i++;
      if(i===n){r.miss=0;S.skip++;return}
      if(++r.miss>=8){r.miss=0;r.rest=40;r.off=-1;S.sent++;return sub.apply(gl,arguments)}
      for(;i<n;i++)c[i]=v[q+i]}
    else{if(r.c===null||r.c.length<n)r.c=new Int32Array(n);const c=r.c;for(let i=0;i<n;i++)c[i]=v[q+i];r.off=off;r.n=n}
    S.sent++;return sub.apply(gl,arguments)}}
