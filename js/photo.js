// Corley's Island: photo mode (idea 83; ☰ Photo mode, or [photo]). The game holds still for a picture: the clock stops
// (the bar's hour slider moves it, and it goes back to the time and running clock it had when you leave), the screen
// clears of everything but a thin bar, and the camera flies free from where it was: drag to look round, the left stick
// keys ([lUp] [lDown] [lLeft] [lRight]) to fly, the right stick's up and down ([rUp] [rDown]) to rise and sink, the
// wheel to fly forward and back, Fine control ([fine]) slower. Nothing in the game takes those keys meanwhile (controls.js
// keyAxes). Focus blur is the screen effects' far blur (post.js, focused on what is in the middle of the picture) set
// from the bar; Save picture draws one frame at the screen's full resolution and downloads it as a PNG. Only how it looks:
// nothing is saved but the picture.
let photoOn=false;
const PH={x:0,y:0,z:0,yaw:0,pitch:0,run:true,t:0,blur:0.5,want:false,drag:null,v:new THREE.Vector3(),bar:null,prev:0};
function photoBar(){if(PH.bar)return PH.bar;const b=document.createElement('div');b.id='photoBar';b.hidden=true;
  b.innerHTML='<span class="phT">Photo</span><label>Hour <input id="phHour" type="range" min="0" max="1439" step="5"></label>'+
    '<label>Focus blur <input id="phBlur" type="range" min="0" max="100" step="5"></label><button id="phSave">Save picture</button><button id="phHide">Hide bar</button><button id="phDone">Done</button>';
  document.body.appendChild(b);PH.bar=b;
  b.querySelector('#phHour').oninput=e=>{dnSet(+e.target.value)};
  b.querySelector('#phBlur').oninput=e=>{PH.blur=+e.target.value/100};
  b.querySelector('#phSave').onclick=()=>{PH.want=true};
  b.querySelector('#phHide').onclick=()=>{b.classList.add('gone');toast(say('photoBarBack'),'tip',2600)};
  b.querySelector('#phDone').onclick=()=>photoSet(false);
  // the bar comes back with a tap anywhere once hidden
  addEventListener('pointerdown',()=>{if(photoOn&&b.classList.contains('gone')&&!PH.drag)b.classList.remove('gone')},true);
  return b}
function photoSet(on){on=!!on;if(on===photoOn||(on&&(edOn||vrOn())))return;const b=photoBar();photoOn=on;
  if(on){camera.updateMatrixWorld();PH.x=camera.position.x;PH.y=camera.position.y;PH.z=camera.position.z;camera.getWorldDirection(PH.v);
    PH.yaw=Math.atan2(PH.v.x,PH.v.z);PH.pitch=Math.asin(Math.max(-1,Math.min(1,PH.v.y)));PH.run=dn.run;PH.t=dn.t;dn.run=false;
    PH.prev=pr;pr=maxPR;viewDirty=true;b.querySelector('#phHour').value=Math.round(dnMin(dn.t));b.querySelector('#phBlur').value=Math.round(PH.blur*100);
    if(typeof clearKeys==='function')clearKeys();document.body.classList.add('photo');b.classList.remove('gone');b.hidden=false;if(document.pointerLockElement)document.exitPointerLock();
    $('#menu').hidden=true;toast(say('photoOn'),'tip',4200)}
  else{dn.t=PH.t;dn.run=PH.run;document.body.classList.remove('photo');b.hidden=true;firstCam=true}}
// the free camera: from main.js after the game's own camera is placed
function photoCam(dt){const f=held('fine')?0.25:1,s=8*f*dt,c=Math.cos(PH.yaw),n=Math.sin(PH.yaw),ax=kv('lRight','lLeft'),ay=kv('lUp','lDown'),az=kv('rUp','rDown');
  PH.x+=(n*ay-c*ax)*s;PH.z+=(c*ay+n*ax)*s;PH.y+=az*s*0.6;
  const g=hAt(PH.x,PH.z)+0.3;if(PH.y<g)PH.y=g;
  camera.position.set(PH.x,PH.y,PH.z);camera.lookAt(PH.x+n*Math.cos(PH.pitch),PH.y+Math.sin(PH.pitch),PH.z+c*Math.cos(PH.pitch));camera.updateMatrixWorld()}
// after the frame is drawn: the picture, read from the canvas before the browser clears it
function photoAfter(){if(!photoOn||!PH.want)return;PH.want=false;
  // read the picture now, in the frame just drawn (the canvas keeps no copy after it is shown)
  const cv=renderer.domElement,url=cv.toDataURL('image/png'),a=document.createElement('a'),d=new Date(dn.t);a.href=url;
  a.download='corleys-island-'+d.toISOString().slice(0,16).replace(/[:T]/g,'-')+'.png';document.body.appendChild(a);a.click();a.remove();
  toast(say('photoSaved',{w:cv.width,h:cv.height}),'good',3000)}
// drag to look, the wheel to fly forward and back (only while in photo mode, on the game's view)
{const cv=renderer.domElement;
  cv.addEventListener('pointerdown',e=>{if(photoOn)PH.drag={x:e.clientX,y:e.clientY}});
  addEventListener('pointermove',e=>{if(!photoOn||!PH.drag)return;const dx=e.clientX-PH.drag.x,dy=e.clientY-PH.drag.y;PH.drag.x=e.clientX;PH.drag.y=e.clientY;
    PH.yaw-=dx*0.004;PH.pitch=Math.max(-1.45,Math.min(1.45,PH.pitch-dy*0.004))});
  addEventListener('pointerup',()=>{PH.drag=null});
  cv.addEventListener('wheel',e=>{if(!photoOn)return;const s=-e.deltaY*0.01*(held('fine')?0.25:1);PH.x+=Math.sin(PH.yaw)*Math.cos(PH.pitch)*s;PH.z+=Math.cos(PH.yaw)*Math.cos(PH.pitch)*s;PH.y+=Math.sin(PH.pitch)*s},{passive:true})}
