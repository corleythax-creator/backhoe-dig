// The Victorian house on its own: just enough of the game (its sun, sky, colours and shader changes, core.js and
// daynight.js) for js/victorian.js to run without the rest, so a look at it takes seconds. See view.cjs
const PHONE=false,ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)},clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),LI=Math.PI;
const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('c'),antialias:true,preserveDrawingBuffer:true});renderer.setSize(1000,600);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;THREE.ColorManagement.enabled=false;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.8;
{const lin=c=>`${c}=mix(${c}/12.92,pow((${c}+0.055)/1.055,vec3(2.4)),step(vec3(0.04045),${c}));`,C=THREE.ShaderChunk;C.color_fragment+='\n'+lin('diffuseColor.rgb');C.emissivemap_fragment+='\n'+lin('totalEmissiveRadiance')}
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(66,1000/600,.05,900);scene.background=new THREE.Color();scene.fog=new THREE.Fog(0xb9cbd6,200,900);
const sun=new THREE.DirectionalLight(0xfff0dc,1.6*LI);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,near:1,far:170});sun.shadow.bias=-.0004;sun.shadow.normalBias=.02;scene.add(sun,sun.target);
const hemiL0=new THREE.HemisphereLight(0xb8d0ea,0x5b5a3c,.44*LI);scene.add(hemiL0);const jl=new THREE.PointLight(0xffe6c4,0,8,1.3);scene.add(jl);
const LIGHT_DIR=new THREE.Vector3(0,1,0),dn={el:30,t:Date.now()},SEASON_U={uSeason:{value:new THREE.Vector4(0,0,0,0)},uSnSp:{value:0}},RAIN_LAYER=3,LOADP={done:true};
const skyC=document.createElement('canvas');const skyEnvRT=new THREE.WebGLCubeRenderTarget(64,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),skyEnv=skyEnvRT.texture;
const skyS=new THREE.Scene(),skyM=new THREE.Mesh(new THREE.SphereGeometry(5,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{k:{value:1}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 v;uniform float k;void main(){float y=normalize(v).y;gl_FragColor=vec4(k*(y<0.?vec3(.12,.12,.08):mix(vec3(.62,.72,.8),vec3(.2,.38,.68),sqrt(y))),1.);}'}));skyS.add(skyM);const cc=new THREE.CubeCamera(.1,10,skyEnvRT);
const SOLIDS=[],PADS=[];const walkPad=(...a)=>PADS.push(a);function rmSolid(x,z,f,hs,ho,top){SOLIDS.push({x,z,hs,ho,top})}const IN_ROOMS=[];function rmRoom(x,z,f,hw,hd,y,top){const r={x,z,f,hw,hd,y,top};IN_ROOMS.push(r);return r}const fxDecl=()=>{};
const VIC_YARD={x:147.5,z:592,hx:12.7,hz:13.6,y:-2.8,ease:6};const vicYard=()=>true;const wk={x:0,y:0,z:0},ctxFoot=()=>true,wetAllU={value:0},gfxKey='high';let HOUR=13;const townHour=()=>HOUR,seasonDay=()=>356,snd=null,say=x=>x;let actx=null;
const shopStd=(c,metal,rough,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,metalness:metal,roughness:rough,envMap:skyEnv},o||{}));
const warmPend=()=>0,warmNearOne=()=>{},gpuWarm=()=>Promise.resolve();
function mdlLoaderReady(cb){if(THREE.GLTFLoader)return cb();Promise.all([import('three/addons/loaders/GLTFLoader.js'),import('three/addons/libs/meshopt_decoder.module.js')]).then(([m,d])=>{THREE.GLTFLoader=class extends m.GLTFLoader{constructor(a){super(a);this.setMeshoptDecoder(d.MeshoptDecoder)}};cb()})}
const tan=new THREE.Mesh(new THREE.PlaneGeometry(200,200).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:0x55663a,roughness:1,envMap:skyEnv}));tan.position.set(147,-2.8,592);tan.receiveShadow=true;scene.add(tan);
function pfMark(){}
var FT=0.3048;
