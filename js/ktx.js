// Corley's Island: textures kept compressed on the graphics card (KTX2, Basis Universal ETC1S). A JPEG is unpacked to
// full size in video memory (a 2048 px ground map with its mipmaps is about 22 MB); its .ktx2 twin (tools/ktx.mjs,
// beside each textures/**/*.jpg) is transcoded to whatever the GPU reads natively (BC on a PC, ETC2/ASTC on a phone)
// and stays that size there: about a sixth to an eighth of the memory, nothing to unpack on the main thread, and
// mipmaps made ahead. Every textures/*.jpg the game asks THREE.TextureLoader for comes from its .ktx2 when there is
// one (the loader is patched here, so callers keep using it as before: the texture they get back fills in when it
// arrives); a missing .ktx2, or any failure, falls back to the JPEG. texInto fills an existing texture the same way
// (the ground pack's size swaps, terrain.js). Pictures read on the CPU (the material library's paint layers,
// materials.js) stay JPEG. Off with ?ktx=0 in the address, or localStorage bhd_ktx = 0, to compare.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const KTX_ON=(()=>{try{const q=new URLSearchParams(location.search).get('ktx');if(q!==null)return q!=='0';return localStorage.getItem('bhd_ktx')!=='0'}catch(e){return true}})();
const KTX_RE=/^textures\/.+\.jpg$/,ktxMgr=new THREE.LoadingManager();
let ktxL=null;
// the KTX2 loader (an ES module from the import map's three) and its Basis transcoder (from the same three release)
function ktxReady(){if(!ktxL)ktxL=import('three/addons/loaders/KTX2Loader.js').then(m=>{
  const im=JSON.parse(document.querySelector('script[type=importmap]').textContent).imports['three/addons/'];
  return new m.KTX2Loader(ktxMgr).setTranscoderPath(im+'libs/basis/').detectSupport(renderer)});return ktxL}
function ktxFill(t,k){t.isCompressedTexture=true;t.image=k.image;t.mipmaps=k.mipmaps;t.format=k.format;t.type=k.type;
  // the colour space stays what the caller set (sRGB for a colour map), as with the JPEG, so shaders read the same values
  t.flipY=false;t.generateMipmaps=false;t.minFilter=k.mipmaps.length>1?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;t.needsUpdate=true}
// fills texture t from url (a .jpg path): its .ktx2 when KTX is on, else (or if that fails) the JPEG. mgr counts it as
// loading (the start's progress); pre(), if given, runs just before t changes and can return false to drop it (stale)
function texInto(t,url,mgr,ok,bad,pre){mgr=mgr||THREE.DefaultLoadingManager;mgr.itemStart(url);
  const set=f=>{if(!pre||pre()!==false){f();if(ok)try{ok(t)}catch(e){console.error(e)}}mgr.itemEnd(url)};
  const jpg=()=>new THREE.ImageLoader(ktxMgr).load(url,im=>set(()=>{if(t.isCompressedTexture){t.isCompressedTexture=false;t.mipmaps=[];t.flipY=true;t.generateMipmaps=true}
    t.image=im;t.needsUpdate=true}),undefined,e=>{if(bad)bad(e);mgr.itemError(url);mgr.itemEnd(url)});
  if(!KTX_ON||!KTX_RE.test(url)){jpg();return t}
  ktxReady().then(L=>L.loadAsync(url.slice(0,-4)+'.ktx2')).then(k=>set(()=>ktxFill(t,k)),jpg);return t}
// the pictures inside model files (tools/ktx_models.mjs: models/tex/<key>.ktx2 and models/tex/index.json, for the
// models that tool names: the train's cars). A model's own picture was unpacked to full size on the graphics card (a
// train car's 2048 x 1024 one is 11 MB there, ten of them); one the index lists is taken from models/tex in its place,
// packed, and anything else, or any failure, is the file's own as before. ktxKey says which picture it is from its
// bytes in the file (the length in base 36, "_", FNV-1a 32 in hex: the same sum in the tool). ktxGlbPlug is handed
// to the game's glTF loader (models.js mdlLoaderReady), which asks it for each picture before reading it itself
function ktxKey(buf){const u=new Uint8Array(buf);let h=0x811c9dc5;for(let i=0;i<u.length;i++){h^=u[i];h=Math.imul(h,0x01000193)}return u.length.toString(36)+'_'+(h>>>0).toString(16).padStart(8,'0')}
const ktxGlb={idx:null,got:new Map(),n:0};
function ktxGlbIndex(){return ktxGlb.idx||(ktxGlb.idx=fetch('models/tex/index.json').then(r=>r.ok?r.json():null).then(j=>j&&j.format==='island-model-tex/1'&&j.tex||{}).catch(()=>({})))}
function ktxGlbPlug(parser){return {name:'island_packed',loadTexture(i){const d=parser.json.textures[i];if(!KTX_ON||d.extensions||d.source===undefined)return null;
  const src=parser.json.images[d.source];if(!src||src.bufferView===undefined)return null;const own=()=>parser.loadTextureImage(i,d.source,parser.textureLoader);
  return Promise.all([ktxGlbIndex(),parser.getDependency('bufferView',src.bufferView)]).then(([T,buf])=>{const k=ktxKey(buf);if(!T[k])return own();
    return parser.loadTextureImage(i,d.source,{load(url,ok,pr,no){let p=ktxGlb.got.get(k);if(!p){p=ktxReady().then(L=>L.loadAsync('models/tex/'+k+'.ktx2'));ktxGlb.got.set(k,p)}
      p.then(t=>{ktxGlb.n++;ok(t.clone())},()=>parser.textureLoader.load(url,bm=>{const t=new THREE.Texture(bm);t.needsUpdate=true;ok(t)},undefined,no))}})},own)}}}
if(KTX_ON){const load0=THREE.TextureLoader.prototype.load;
  THREE.TextureLoader.prototype.load=function(url,onLoad,onProgress,onError){
    if(typeof url!=='string'||!KTX_RE.test(url))return load0.apply(this,arguments);
    return texInto(new THREE.Texture(),url,this.manager,onLoad,onError)}}
