#!/usr/bin/env node
// Corley's Island: the pictures inside model files, packed for the graphics card.  node tools/ktx_models.mjs
// tools/ktx.mjs packs the loose textures/**/*.jpg; a model's own pictures are inside its .glb and were unpacked to
// full size in video memory (each train car's 2048 x 1024 one is 11 MB there, ten of them). This writes every
// different picture of the models named in MODELS once as KTX2 (Basis Universal ETC1S, mipmapped, not flipped: as a
// glTF picture) into models/tex/<key>.ktx2, with models/tex/index.json (island-model-tex/1: key -> [width, height,
// role, bytes]). The .glb files are not touched. The game's model loader (js/models.js mdlTxPlug) works out each
// picture's key from its bytes in the file (js/ktx.js ktxKey: the length in base 36, "_", FNV-1a 32 in hex; the same
// sum here) and takes models/tex/<key>.ktx2 in its place when the index lists it; a picture not listed is used as it
// comes. Run it after adding or rebuilding one of those models and commit models/tex. To pack another model's pictures
// add it to MODELS (look at it in the game after: ETC1S softens fine relief maps). Deterministic.
// Needs ktx2-encoder and sharp, as tools/ktx.mjs (~/.cache/island-ktx), fetched only when there is a picture to pack.
import fs from 'fs';import path from 'path';import os from 'os';import {execSync} from 'child_process';
import {createRequire} from 'module';import {pathToFileURL} from 'url';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..'),LIB=path.join(root,'models'),OUT=path.join(LIB,'tex'),VERSION=1;
const MODELS=/^(tr_.+|cars|scans|worker)\.glb$/;
// in these files only the materials the game keeps as they are have their pictures packed (the rest are swapped for
// the game's own materials by name, and their pictures never reach the card: models.js mdlMatOf, townfolk.js tfCarModel)
const KEEP={'cars.glb':/^own:/,'scans.glb':/^scan:/};
let enc=null;
async function encoder(){if(enc)return enc;const DEPS=path.join(os.homedir(),'.cache/island-ktx');
  if(!fs.existsSync(path.join(DEPS,'node_modules/ktx2-encoder'))){fs.mkdirSync(DEPS,{recursive:true});
    execSync(`npm install --silent --no-audit --no-fund --prefix "${DEPS}" ktx2-encoder@0.6.0 sharp@0.34`,{stdio:'inherit'})}
  const req=createRequire(path.join(DEPS,'x.js')),sharp=req('sharp');
  const {encodeToKTX2}=await import(pathToFileURL(path.join(DEPS,'node_modules/ktx2-encoder/dist/node/index.js')).href);
  const decode=async b=>{const {data,info}=await sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data}};
  return enc={encodeToKTX2,decode}}
const keyOf=b=>{let h=0x811c9dc5;for(let i=0;i<b.length;i++){h^=b[i];h=Math.imul(h,0x01000193)}return b.length.toString(36)+'_'+(h>>>0).toString(16).padStart(8,'0')};
const pics=new Map();
for(const f of fs.readdirSync(LIB).filter(f=>MODELS.test(f)).sort()){const b=fs.readFileSync(path.join(LIB,f)),jl=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+jl).toString('utf8')),bin=20+jl+8;
  const use=(t,role)=>{if(!t)return;const T=j.textures[t.index];if(T.extensions||T.source===undefined||j.images[T.source].bufferView===undefined)return;
    const v=j.bufferViews[j.images[T.source].bufferView],o=bin+(v.byteOffset||0),d=b.subarray(o,o+v.byteLength),k=keyOf(d),p=pics.get(k)||{d,roles:new Set()};p.roles.add(role);pics.set(k,p)};
  for(const m of j.materials||[]){if(KEEP[f]&&!KEEP[f].test(m.name||''))continue;const p=m.pbrMetallicRoughness||{};use(p.baseColorTexture,'colour');use(m.emissiveTexture,'colour');use(p.metallicRoughnessTexture,'data');use(m.occlusionTexture,'data');use(m.normalTexture,'normal')}}
fs.mkdirSync(OUT,{recursive:true});
const IDX=path.join(OUT,'index.json'),old=fs.existsSync(IDX)?JSON.parse(fs.readFileSync(IDX,'utf8')):{},same=old.version===VERSION&&old.tex||{},tex={},log=console.log;let n=0,wb=0,kb=0;
for(const k of [...pics.keys()].sort()){const p=pics.get(k),role=p.roles.has('normal')?'normal':p.roles.has('colour')?'colour':'data',out=path.join(OUT,k+'.ktx2');
  if(same[k]&&same[k][2]===role&&fs.existsSync(out)){tex[k]=same[k];continue}
  const {encodeToKTX2,decode}=await encoder(),im=await decode(p.d),lin=role!=='colour',o={isUASTC:false,generateMipmap:true,isYFlip:false,isSetKTX2SRGBTransferFunc:!lin,isPerceptual:!lin,imageDecoder:async()=>im,
    ...(role==='normal'?{isNormalMap:true}:{qualityLevel:255,compressionLevel:2})};
  console.log=()=>{};let r;try{r=await encodeToKTX2(p.d,o)}finally{console.log=log}
  fs.writeFileSync(out,r);tex[k]=[im.width,im.height,role,r.length];n++;wb+=p.d.length;kb+=r.length}
for(const f of fs.readdirSync(OUT))if(f.endsWith('.ktx2')&&!tex[f.slice(0,-5)])fs.unlinkSync(path.join(OUT,f));
fs.writeFileSync(IDX,JSON.stringify({format:'island-model-tex/1',version:VERSION,tex}).replace(/("[0-9a-z]+_[0-9a-f]{8}":)/g,'\n$1')+'\n');
const all=Object.values(tex),mb=x=>(x/1048576).toFixed(1);
log(`ktx_models: ${all.length} pictures${n?`, ${n} packed now (${mb(wb)} MB in the models -> ${mb(kb)} MB of KTX2)`:', all up to date'}; about ${Math.round(all.reduce((s,t)=>s+t[0]*t[1]*4*1.33,0)/1048576)} MB on the card unpacked, ${Math.round(all.reduce((s,t)=>s+t[0]*t[1]*0.5*1.33,0)/1048576)} MB packed`);
