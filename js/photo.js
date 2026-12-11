// Corley's Island: photo mode (idea 83; ☰ Photo mode, or [photo]). The game holds still for a picture: the clock stops
// (the bar's hour slider moves it, and it goes back to the time and running clock it had when you leave), the screen
// clears of everything but a thin bar, and the camera flies free from where it was: drag to look round, the left stick
// keys ([lUp] [lDown] [lLeft] [lRight]) to fly, the right stick's up and down ([rUp] [rDown]) to rise and sink, the
// wheel to fly forward and back, Fine control ([fine]) slower. Nothing in the game takes those keys meanwhile (controls.js
// keyAxes). Focus blur is the screen effects' far blur (post.js, focused on what is in the middle of the picture) set
// from the bar, with its own focus distance (Focus: Auto is whatever is in the middle), a tilt of the horizon and three
// film looks (item 248: a filter over the view, laid into the saved picture too); Save picture draws one frame at the screen's full resolution and downloads it as a PNG. Only how it looks:
// nothing is saved but the picture.
let photoOn=false;
const PH_LOOKS={'':'',warm:'sepia(0.24) saturate(1.18) contrast(1.06) brightness(1.02)',cool:'saturate(0.82) contrast(1.1) hue-rotate(-10deg) brightness(0.98)',bw:'grayscale(1) contrast(1.2)'};
const PH={x:0,y:0,z:0,yaw:0,pitch:0,run:true,t:0,blur:0.5,focus:0,roll:0,look:'',want:false,drag:null,v:new THREE.Vector3(),bar:null,prev:0};
function photoBar(){if(PH.bar)return PH.bar;const b=document.createElement('div');b.id='photoBar';b.hidden=true;
  b.innerHTML='<span class="phT">Photo</span><label>Hour <input id="phHour" type="range" min="0" max="1439" step="5"></label>'+
    '<label>Focus blur <input id="phBlur" type="range" min="0" max="100" step="5"></label><label>Focus <input id="phFocus" type="range" min="0" max="100" step="2" value="0"><span id="phFocusV">Auto</span></label>'+
    '<label>Tilt <input id="phTilt" type="range" min="-30" max="30" step="1" value="0"></label><label>Look <select id="phLook"><option value="">Plain</option><option value="warm">Warm film</option><option value="cool">Cool film</option><option value="bw">Black and white</option></select></label><button id="phSave">Save picture</button><button id="phHide">Hide bar</button><button id="phDone">Done</button>';
  // (the bar's added controls bring their own few style rules, so the screen's style sheet and its editor stay as they are)
  {const st=document.createElement('style');st.textContent='#photoBar{flex-wrap:wrap;justify-content:center;width:max-content;max-width:calc(100vw - 24px);row-gap:8px}#photoBar input[type=range]{width:110px}#phFocusV{min-width:52px;font-variant-numeric:tabular-nums}'+
    '#photoBar select{height:34px;padding:0 8px;border:1px solid rgba(255,255,255,0.25);background:#1c1f22;color:inherit;border-radius:var(--r);font:inherit}';document.head.appendChild(st)}
  document.body.appendChild(b);PH.bar=b;
  b.querySelector('#phHour').oninput=e=>{dnSet(+e.target.value)};
  b.querySelector('#phBlur').oninput=e=>{PH.blur=+e.target.value/100};
  // focus distance: Auto at the left, then 5 ft to about 1,300 ft (shown in feet); tilt in degrees; the look a filter over the view
  b.querySelector('#phFocus').oninput=e=>{const v=+e.target.value;PH.focus=v>0?1.5*Math.pow(400/1.5,(v-2)/98):0;const ft=PH.focus/FT;b.querySelector('#phFocusV').textContent=PH.focus?(ft>50?Math.round(ft/10)*10:Math.round(ft))+' ft':'Auto'};
  b.querySelector('#phTilt').oninput=e=>{PH.roll=+e.target.value*Math.PI/180};b.querySelector('#phTilt').ondblclick=e=>{e.target.value=0;PH.roll=0};
  b.querySelector('#phLook').onchange=e=>{PH.look=e.target.value;renderer.domElement.style.filter=PH_LOOKS[PH.look]||''};
  b.querySelector('#phSave').onclick=()=>{PH.want=true};
  b.querySelector('#phHide').onclick=()=>{b.classList.add('gone');toast(say('photoBarBack'),'tip',2600)};
  b.querySelector('#phDone').onclick=()=>photoSet(false);
  // the bar comes back with a tap anywhere once hidden
  addEventListener('pointerdown',()=>{if(photoOn&&b.classList.contains('gone')&&!PH.drag)b.classList.remove('gone')},true);
  return b}
function photoSet(on){on=!!on;if(on===photoOn||(on&&(edOn||vrOn())))return;const b=photoBar();photoOn=on;
  if(on){camera.updateMatrixWorld();PH.x=camera.position.x;PH.y=camera.position.y;PH.z=camera.position.z;camera.getWorldDirection(PH.v);
    PH.yaw=Math.atan2(PH.v.x,PH.v.z);PH.pitch=Math.asin(Math.max(-1,Math.min(1,PH.v.y)));PH.run=dn.run;PH.t=dn.t;dn.run=false;
    PH.prev=pr;pr=maxPR;viewDirty=true;b.querySelector('#phHour').value=Math.round(dnMin(dn.t));b.querySelector('#phBlur').value=Math.round(PH.blur*100);renderer.domElement.style.filter=PH_LOOKS[PH.look]||'';
    if(typeof clearKeys==='function')clearKeys();document.body.classList.add('photo');b.classList.remove('gone');b.hidden=false;if(document.pointerLockElement)document.exitPointerLock();
    $('#menu').hidden=true;toast(say('photoOn'),'tip',4200)}
  else{dn.t=PH.t;dn.run=PH.run;renderer.domElement.style.filter='';document.body.classList.remove('photo');b.hidden=true;firstCam=true}}
// the free camera: from main.js after the game's own camera is placed
function photoCam(dt){const f=held('fine')?0.25:1,s=8*f*dt,c=Math.cos(PH.yaw),n=Math.sin(PH.yaw),ax=kv('lRight','lLeft'),ay=kv('lUp','lDown'),az=kv('rUp','rDown');
  PH.x+=(n*ay-c*ax)*s;PH.z+=(c*ay+n*ax)*s;PH.y+=az*s*0.6;
  const g=hAt(PH.x,PH.z)+0.3;if(PH.y<g)PH.y=g;
  camera.position.set(PH.x,PH.y,PH.z);camera.lookAt(PH.x+n*Math.cos(PH.pitch),PH.y+Math.sin(PH.pitch),PH.z+c*Math.cos(PH.pitch));if(PH.roll)camera.rotateZ(PH.roll);camera.updateMatrixWorld()}
// after the frame is drawn: the picture, read from the canvas before the browser clears it
function photoAfter(){if(!photoOn||!PH.want)return;PH.want=false;
  // read the picture now, in the frame just drawn (the canvas keeps no copy after it is shown)
  const cv=renderer.domElement,a=document.createElement('a'),d=new Date(dn.t);let url='';
  // a film look is a filter over the view: the saved picture gets the same one, drawn through a plain canvas
  if(PH.look&&PH_LOOKS[PH.look])try{const c2=document.createElement('canvas');c2.width=cv.width;c2.height=cv.height;const x=c2.getContext('2d');x.filter=PH_LOOKS[PH.look];x.drawImage(cv,0,0);url=c2.toDataURL('image/png')}catch(e){url=''}
  a.href=url||cv.toDataURL('image/png');
  a.download='corleys-island-'+d.toISOString().slice(0,16).replace(/[:T]/g,'-')+'.png';document.body.appendChild(a);a.click();a.remove();
  toast(say('photoSaved',{w:cv.width,h:cv.height}),'good',3000)}
// drag to look, the wheel to fly forward and back (only while in photo mode, on the game's view)
{const cv=renderer.domElement;
  cv.addEventListener('pointerdown',e=>{if(photoOn)PH.drag={x:e.clientX,y:e.clientY}});
  addEventListener('pointermove',e=>{if(!photoOn||!PH.drag)return;const dx=e.clientX-PH.drag.x,dy=e.clientY-PH.drag.y;PH.drag.x=e.clientX;PH.drag.y=e.clientY;
    PH.yaw-=dx*0.004;PH.pitch=Math.max(-1.45,Math.min(1.45,PH.pitch-dy*0.004))});
  addEventListener('pointerup',()=>{PH.drag=null});
  cv.addEventListener('wheel',e=>{if(!photoOn)return;const s=-e.deltaY*0.01*(held('fine')?0.25:1);PH.x+=Math.sin(PH.yaw)*Math.cos(PH.pitch)*s;PH.z+=Math.cos(PH.yaw)*Math.cos(PH.pitch)*s;PH.y+=Math.sin(PH.pitch)*s},{passive:true})}
