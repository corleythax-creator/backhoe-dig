// Corley's Island: the realism check (realism item 50). At the end of every island tour test the game shoots the same
// fourteen views (REAL_VIEWS: the dig, the truck, Main Street, the marina, the beach, a woods road, the bridge, the hayfield,
// Oasis Fuel, a house at night; since idea 100 also Main Street at night and in the rain, a snowy morning and inside the
// café) at fixed hours, in dry weather but for the rain view with the screen hidden, from the frame as drawn (post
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
  ['night','A house at night',21.5,()=>[-34+14,1.8,212+14,-34,2.5,212]],
  // round two (idea 100): night, rain, winter and indoors; the fifth entry sets the moment up and gives back an undo
  ['mainnight','Main Street at night',21.5,()=>[MST.x-1.5,1.7,MST.z0+8,0,2.2,MST.cz]],
  ['rain','Main Street in the rain',14,()=>[MST.x-1.5,1.7,MST.z0+8,0,2.2,MST.cz],()=>{setWeather('rain');weather.r=weather.amt=0.8;return ()=>{setWeather('dry');weather.r=weather.amt=0}}],
  ['winter','A snowy morning',9.5,()=>[-34+16,1.8,212+12,-34,2.5,212],()=>{const d=TU.seasonDay,c=TU.seasonCold;TU.seasonDay=20;TU.seasonCold=2;return ()=>{TU.seasonDay=d;TU.seasonCold=c}}],
  ['indoor','Inside the café',12,()=>{const L=realLot(/cafe/i);return L?[L.inV[0],null,L.inV[1],L.inV[2],null,L.inV[3],L.inV[4]]:null}]];
const REAL={on:false,shots:{}};
// a Daylight building by its id, the nearest Main Street one first (for the indoor view: its floor and a view inside)
function realLot(re){if(typeof bf!=='object'||!bf.lots)return null;let best=null,bd=1e18;
  for(const L of bf.lots){if(!L.inV||!re.test(L.id))continue;const d=Math.hypot(L.x-MST.x,L.z-MST.cz);if(d<bd){bd=d;best=L}}return best}
// the shoreline at x south of Corley's island (where the ground dips under the lake), for the beach and the bridge
function realShore(x){for(let z=40;z<90;z+=0.5)if(baseHeight(x,z)<WATER+0.15)return z;return 64}
const realWait=ms=>new Promise(r=>setTimeout(r,ms));
// (a view's 4 s fallback only gives up on its own picture: one left over from the view before cleared the next view's
// wait and the tour never reloaded, PC tours on v639)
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
    for(const [id,,hr,cam,set] of REAL_VIEWS){let undo=null;try{dnSet(hr*60);const v=cam();if(!v)continue;undo=set?set():null;
        // an indoor view gives its floor's height (v[6]) and no ground heights
        const g=v[6]!=null?()=>v[6]:(x,z)=>hAt(x,z);if(v[6]!=null){v[1]=1.6;v[4]=1.3}
        viewPin={};viewPinApply=()=>{walker.visible=false;camera.position.set(v[0],g(v[0],v[2])+v[1],v[2]);camera.lookAt(v[3],g(v[3],v[5])+v[4],v[5])};firstCam=true;
        await realWait(wait||3500);out[id]=await new Promise(res=>{want=res;setTimeout(()=>{if(want===res){want=null;res(null)}},4000)})}
      catch(e){console.warn('realism view',id,e)}finally{if(undo)undo()}}}
  finally{window.postRender=pr;viewPin=null;viewPinApply=null;walker.visible=true;for(const e of hid)e.style.display='';REAL.on=false;
    // dnSet saved the clock at each view's hour: the player's own goes back
    try{if(clk===null)localStorage.removeItem('bhd_clock');else localStorage.setItem('bhd_clock',clk)}catch(e){}}
  REAL.shots=out;return out}
// to the shared board (Vercel site only, as sync is)
function realPut(shots,kind){if(typeof sync!=='object'||!sync.on||!shots||!Object.keys(shots).length)return Promise.resolve();
  // (not keepalive: a keepalive request holds 64 KB at most, and fourteen pictures are about 560 KB)
  return syncRpc('island_realism_put',{p_v:+GAME_V||0,p_gfx:typeof gfxKey==='string'?gfxKey:'',p_device:(typeof gpuName==='function'?gpuName():'').slice(0,200),p_shots:shots},false).catch(e=>console.warn('realism put',e))}
// the tour's end (tourtest.js tourEnd): shoot, send, then go on
function realTour(done){if((TU.realShots??1)<=0||typeof tour==='object'&&tour.headless){done();return}
  const bar=document.getElementById('benchBar');if(bar)bar.innerHTML='ISLAND TOUR TEST DONE<small>Fourteen pictures for the realism check…</small>';
  // (whatever happens, the tour goes on to its reload within three minutes)
  let fin=false;const go=()=>{if(!fin){fin=true;done()}};setTimeout(go,180000);
  realShoot().then(s=>realPut(s)).catch(e=>console.warn('realism',e)).finally(go)}
