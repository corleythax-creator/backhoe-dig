#!/usr/bin/env node
// Corley's Island: the townsfolk's pictures, packed for the graphics card.  node tools/ktx_people.mjs
// Each townsperson's file (models/people/island_*.glb, Human Forge's) holds a 1024 px colour picture that the crowds
// draw with, unpacked to full size in video memory: 5.6 MB each, 170 MB for the 32 of them (the relief picture is only
// used by the nearest people on Ultra, and is left as it is). This writes each as KTX2 (Basis Universal ETC1S at its
// best quality, mipmapped, not flipped) into models/people/tex/<file>_c.ktx2, with models/people/tex/index.json (island-people-tex/1: name -> [width, height, bytes,
// the source picture's fingerprint]). The .glb files are not touched; js/townfolk.js (tfPack) puts the packed picture
// in the crowd's material in place of the file's own before it is first drawn, and uses the file's own when one is
// not listed. Run after models/people changes (release.py does) and commit models/people/tex. Deterministic.
import fs from 'fs';import path from 'path';import os from 'os';import {execSync} from 'child_process';
import {createRequire} from 'module';import {pathToFileURL} from 'url';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..'),LIB=path.join(root,'models/people'),OUT=path.join(LIB,'tex'),VERSION=1;
let enc=null;
async function encoder(){if(enc)return enc;const DEPS=path.join(os.homedir(),'.cache/island-ktx');
  if(!fs.existsSync(path.join(DEPS,'node_modules/ktx2-encoder'))){fs.mkdirSync(DEPS,{recursive:true});
    execSync(`npm install --silent --no-audit --no-fund --prefix "${DEPS}" ktx2-encoder@0.6.0 sharp@0.34`,{stdio:'inherit'})}
  const req=createRequire(path.join(DEPS,'x.js')),sharp=req('sharp');
  const {encodeToKTX2}=await import(pathToFileURL(path.join(DEPS,'node_modules/ktx2-encoder/dist/node/index.js')).href);
  const decode=async b=>{const {data,info}=await sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {width:info.width,height:info.height,data}};
  return enc={encodeToKTX2,decode}}
const fp=b=>{let h=0x811c9dc5;for(let i=0;i<b.length;i++){h^=b[i];h=Math.imul(h,0x01000193)}return b.length.toString(36)+'_'+(h>>>0).toString(16).padStart(8,'0')};
fs.mkdirSync(OUT,{recursive:true});
const IDX=path.join(OUT,'index.json'),old=fs.existsSync(IDX)?JSON.parse(fs.readFileSync(IDX,'utf8')):{},same=old.version===VERSION&&old.tex||{},tex={},log=console.log;let n=0,kb=0;
for(const f of fs.readdirSync(LIB).filter(f=>/^island_.+\.glb$/.test(f)).sort()){const b=fs.readFileSync(path.join(LIB,f)),jl=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+jl).toString('utf8')),bin=20+jl+8,m=(j.materials||[])[0];if(!m)continue;
  const src=t=>{if(!t)return null;const T=j.textures[t.index],s=T.extensions&&T.extensions.EXT_texture_webp?T.extensions.EXT_texture_webp.source:T.source,v=j.bufferViews[j.images[s].bufferView],o=bin+(v.byteOffset||0);return b.subarray(o,o+v.byteLength)};
  for(const [suf,d,normal] of [['_c',src((m.pbrMetallicRoughness||{}).baseColorTexture),false]]){if(!d)continue;
    const name=f.slice(0,-4)+suf,out=path.join(OUT,name+'.ktx2'),k=fp(d);
    if(same[name]&&same[name][3]===k&&fs.existsSync(out)){tex[name]=same[name];continue}
    const {encodeToKTX2,decode}=await encoder(),im=await decode(d),o={isUASTC:false,generateMipmap:true,isYFlip:false,isSetKTX2SRGBTransferFunc:!normal,isPerceptual:!normal,imageDecoder:async()=>im,
      ...(normal?{isNormalMap:true,qualityLevel:255,compressionLevel:2}:{qualityLevel:255,compressionLevel:2})};
    console.log=()=>{};let r;try{r=await encodeToKTX2(d,o)}finally{console.log=log}
    fs.writeFileSync(out,r);tex[name]=[im.width,im.height,r.length,k];n++;kb+=r.length}}
for(const f of fs.readdirSync(OUT))if(f.endsWith('.ktx2')&&!tex[f.slice(0,-5)])fs.unlinkSync(path.join(OUT,f));
fs.writeFileSync(IDX,JSON.stringify({format:'island-people-tex/1',version:VERSION,tex}).replace(/("island_[^"]+":)/g,'\n$1')+'\n');
const all=Object.values(tex);
log(`ktx_people: ${all.length} pictures${n?`, ${n} packed now (${(kb/1048576).toFixed(1)} MB of KTX2)`:', all up to date'}; about ${Math.round(all.reduce((s,t)=>s+t[0]*t[1]*4*1.33,0)/1048576)} MB on the card unpacked, ${Math.round(all.reduce((s,t)=>s+t[0]*t[1]*1.33,0)/1048576)} MB packed`);
