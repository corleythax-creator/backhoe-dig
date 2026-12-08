// Corley's Island: the realism check (realism item 50). At the end of every island tour test the game shoots the same
// ten views (REAL_VIEWS: the dig, the truck, Main Street, the marina, the beach, a woods road, the bridge, the hayfield,
// Oasis Fuel and a house at night) at fixed hours in dry weather with the screen hidden, from the frame as drawn (post
// effects and all), and sends them with the version and graphics level to the shared board (Supabase,
// supabase/island_realism.sql). docs/realism.html shows the latest set beside a real photograph of the same kind of
// place (Wikimedia Commons, linked and credited there), and the set before it, so each release can be judged against
// the real thing. Tuning: Island time `realShots` (0 to skip). Nothing of it is saved in the game.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
// [id, name, hour, camera(): [x, y, z, look x, y, z] (y above the ground under each)]
const REAL_VIEWS=[
  ['dig','The dig',10.5,()=>[st.x+9,4.2,st.z+8,st.x,1.2,st.z]],
  ['truck','The dump truck',10.5,()=>[tr.x-7,2.6,tr.z+6.5,tr.x,1.3,tr.z]],
  ['main','Main Street',11,()=>[MST.x-1.5,1.7,MST.z0+8,0,2.2,MST.cz]],
  ['marina','The marina',15,()=>[MAR.x+14,3.2,MAR.z0+2,MAR.x,0.4,MAR.z0-32]],
  ['beach','The beach',16,()=>{const z=realShore(14);return [18,1.7,z+5,-6,0.6,z-4]}],
  ['woods','The north trail through the woods',13,()=>[0,1.7,-290,-2,1.2,-350]],
  ['bridge','The bridge',17,()=>[16,2.5,realShore(16)-2,0,1.5,120]],
  ['hay','The hayfield',14.5,()=>[22,1.8,-305,48,0.6,-345]],
  ['gas','Oasis Fuel',12,()=>[GS_X+20,1.8,GS_Z+16,GS_X,2.5,GS_Z]],
  ['night','A house at night',21.5,()=>[-34+14,1.8,212+14,-34,2.5,212]]];
const REAL={on:false,shots:{}};
// the shoreline at x south of Corley's island (where the ground dips under the lake), for the beach and the bridge
function realShore(x){for(let z=40;z<90;z+=0.5)if(baseHeight(x,z)<WATER+0.15)return z;return 64}
const realWait=ms=>new Promise(r=>setTimeout(r,ms));
// shoots every view; resolves to { id: data URL } (640 x 360 JPEG). Leaves the game as it found it but for the clock,
// the weather and the screen, which the tour's reload puts back
async function realShoot(wait){if(REAL.on)return REAL.shots;REAL.on=true;const out={};let clk=null;try{clk=localStorage.getItem('bhd_clock')}catch(e){}
  const hid=[];document.querySelectorAll('body>*').forEach(e=>{if(e!==renderer.domElement&&e.style.display!=='none'){hid.push(e);e.style.display='none'}});
  const C=document.createElement('canvas');C.width=640;C.height=360;const X=C.getContext('2d');
  const pr=window.postRender;let want=null;
  window.postRender=function(){const r=pr.apply(this,arguments);if(want){const W=renderer.domElement,s=Math.max(640/W.width,360/W.height),w=W.width*s,h=W.height*s;
      X.drawImage(W,(640-w)/2,(360-h)/2,w,h);want(C.toDataURL('image/jpeg',0.72));want=null}return r};
  try{if(typeof setWeather==='function')setWeather('dry');if(typeof weather==='object'){weather.amt=0;weather.r=0}
    if(mode!=='walk'&&typeof setMode==='function'){wk.inside=null;setMode('walk')}
    for(const [id,,hr,cam] of REAL_VIEWS){try{dnSet(hr*60);const v=cam(),g=(x,z)=>hAt(x,z);
        viewPin={};viewPinApply=()=>{walker.visible=false;camera.position.set(v[0],g(v[0],v[2])+v[1],v[2]);camera.lookAt(v[3],g(v[3],v[5])+v[4],v[5])};firstCam=true;
        await realWait(wait||3500);out[id]=await new Promise(res=>{want=res;setTimeout(()=>{if(want){want=null;res(null)}},4000)})}
      catch(e){console.warn('realism view',id,e)}}}
  finally{window.postRender=pr;viewPin=null;viewPinApply=null;walker.visible=true;for(const e of hid)e.style.display='';REAL.on=false;
    // dnSet saved the clock at each view's hour: the player's own goes back
    try{if(clk===null)localStorage.removeItem('bhd_clock');else localStorage.setItem('bhd_clock',clk)}catch(e){}}
  REAL.shots=out;return out}
// to the shared board (Vercel site only, as sync is)
function realPut(shots,kind){if(typeof sync!=='object'||!sync.on||!shots||!Object.keys(shots).length)return Promise.resolve();
  // (not keepalive: a keepalive request holds 64 KB at most, and ten pictures are about 400 KB)
  return syncRpc('island_realism_put',{p_v:+GAME_V||0,p_gfx:typeof gfxKey==='string'?gfxKey:'',p_device:(typeof gpuName==='function'?gpuName():'').slice(0,200),p_shots:shots},false).catch(e=>console.warn('realism put',e))}
// the tour's end (tourtest.js tourEnd): shoot, send, then go on
function realTour(done){if((TU.realShots??1)<=0||typeof tour==='object'&&tour.headless){done();return}
  const bar=document.getElementById('benchBar');if(bar)bar.innerHTML='ISLAND TOUR TEST DONE<small>Ten pictures for the realism check…</small>';
  realShoot().then(s=>realPut(s)).catch(e=>console.warn('realism',e)).finally(done)}
