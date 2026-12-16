// Corley's Island: key bindings: every keyboard action with its default keys, the player's own keys (saved on this device)
// and the Keys panel (☰ menu) that lists what each key does and lets any of them be changed.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
// ---------- actions ----------
// g: group in the panel, n: name, d: what it does in each mode, k: default keys (up to two), s: where it works ('walk' on
// foot, 'ride' in a machine, otherwise everywhere). One key can do one job on foot and another in a machine.
// b: the on-screen button that does it, can: whether it can be done now. Keys, buttons, the controller (PAD_MAP) and VR all
// run an action the same way, through act(id) in controls.js; a new action is one row here and one handler in KEY_RUN
const KEY_ACTIONS=[
  {id:'lUp',g:'Sticks',n:'Left stick up',d:'Stick out · drive forward · gas · mower straight ahead · walk forward',k:['KeyW','ArrowUp']},
  {id:'lDown',g:'Sticks',n:'Left stick down',d:'Stick in · drive back · brake and reverse · mower straight back · walk back',k:['KeyS','ArrowDown']},
  {id:'lLeft',g:'Sticks',n:'Left stick left',d:'Swing left · turn left · steer left · spin left · step left',k:['KeyA','ArrowLeft']},
  {id:'lRight',g:'Sticks',n:'Left stick right',d:'Swing right · turn right · steer right · spin right · step right',k:['KeyD','ArrowRight']},
  {id:'rUp',g:'Sticks',n:'Right stick up',d:'Boom down · bed up · look up',k:['KeyI']},
  {id:'rDown',g:'Sticks',n:'Right stick down',d:'Boom up · bed down · look down',k:['KeyK']},
  {id:'rLeft',g:'Sticks',n:'Right stick left',d:'Curl the bucket in (scoop) · turn left on foot',k:['KeyJ']},
  {id:'rRight',g:'Sticks',n:'Right stick right',d:'Dump the bucket · turn right on foot',k:['KeyL']},
  {id:'fine',g:'Sticks',n:'Fine control',d:'Hold for slow, careful moves in a machine',k:['ShiftLeft','ShiftRight'],s:'ride'},
  {id:'mwFwd',g:'Mower',n:'Straight ahead',d:'Both lap bars forward',k:['Numpad8'],s:'ride'},
  {id:'mwBack',g:'Mower',n:'Straight back',d:'Both lap bars back',k:['Numpad2'],s:'ride'},
  {id:'mwSpinL',g:'Mower',n:'Spin left',d:'Left bar back, right bar forward: turns in place',k:['Numpad4'],s:'ride'},
  {id:'mwSpinR',g:'Mower',n:'Spin right',d:'Left bar forward, right bar back: turns in place',k:['Numpad6'],s:'ride'},
  {id:'mwLF',g:'Mower',n:'Left lap bar forward',d:'Left wheel only: pivots right',k:['Numpad7'],s:'ride'},
  {id:'mwLB',g:'Mower',n:'Left lap bar back',d:'Left wheel only, in reverse',k:['Numpad1'],s:'ride'},
  {id:'mwRF',g:'Mower',n:'Right lap bar forward',d:'Right wheel only: pivots left',k:['Numpad9'],s:'ride'},
  {id:'mwRB',g:'Mower',n:'Right lap bar back',d:'Right wheel only, in reverse',k:['Numpad3'],s:'ride'},
  {id:'exSwap',g:'Machines',n:'Tracks / Arm',d:'In the excavator: switch between driving the tracks and running the arm; in the backhoe: swivel between the wheel and the hoe (Wheel / Hoe)',k:['Enter'],s:'ride'},
  {id:'bhOut',g:'Machines',n:'Outriggers',d:'In the backhoe: lower or raise the outriggers (they come down by themselves at the hoe)',k:['Semicolon'],s:'ride'},
  {id:'walk',g:'Machines',n:'Get out',d:'Climb out of the machine you are in and stand beside it. You are always on foot: to drive a machine, walk up to it and press Use',k:['Digit5']},
  {id:'enter',b:'#seatBtn',g:'On foot',n:'Use',d:'Does what the Use button over the left stick says: climbs into the machine you are next to or out of the one you are in, loads or unloads a pickup, buys, orders, talks, sits down at a game table',k:['KeyF']},
  {id:'jump',b:'#jumpBtn',g:'On foot',n:'Jump',d:'About 6 ft: onto blocks and up stacks',k:['Space'],s:'walk'},
  {id:'sprint',g:'On foot',n:'Sprint',d:'Hold to run flat out, about 12 mph',k:['ShiftLeft','ShiftRight'],s:'walk'},
  {id:'plant',b:'#plantBtn',g:'On foot',n:'Plant a tree',d:'A sapling of the chosen kind in front of you (next to one of yours: dig it up). Slide ☰ Time, Date ahead to see it grow',k:['Digit7'],s:'walk'},
  {id:'trim',b:'#trimBtn',g:'On foot',n:'String trimmer',d:'Take out or put away the string trimmer: it cuts the grass and weeds it swings over (a fresh spool each time you put it away)',k:['Digit9'],s:'walk'},
  {id:'punch',b:'#punchBtn',g:'On foot',n:'Fists: punch',d:'Puts your fists up (the gun away) and throws a punch at whoever is in front of you, within arm\'s reach: it knocks them down, and more punches kill. While your fists are up a click on the view punches too',k:['Digit1'],s:'walk'},
  {id:'gun',b:'#gunBtn',g:'On foot',n:'Gun',d:'Take out or put away your gun; while it is out, a click on the view fires it',k:['Digit2','KeyG'],s:'walk'},
  {id:'gunShoot',g:'On foot',n:'Fire',d:'Shoots the way you face (in first person, at the crosshair), like a click on the view while a gun is out; the carbine fires while held',k:[],s:'walk'},
  {id:'talk',g:'On foot',n:'Talk',d:'Says something to the townsperson nearest you, when Townsfolk talk is on (☰ menu): a box opens to type in',k:['Enter'],s:'walk'},
  {id:'gunReload',b:'#reloadBtn',g:'On foot',n:'Reload',d:'Loads the gun in your hands from the rounds you carry (more at Lakeside Guns on Main Street)',k:['KeyR'],s:'walk'},
  {id:'gunNext',b:'#gunHud',g:'On foot',n:'Next gun',d:'Switches to the next gun you own',k:['Backquote'],s:'walk'},
  {id:'trimBump',b:'#bumpBtn',g:'On foot',n:'Bump the trimmer line',d:'Taps the head on the ground to feed more line off the spool when it wears short',k:['Digit0'],s:'walk'},
  {id:'plantKind',b:'#plantKindBtn',g:'On foot',n:'Tree to plant',d:'Steps through spruce, red pine, oak, sugar maple and birch',k:['Digit8'],s:'walk'},
  {id:'carry',g:'On foot',n:'Carry: load and unload',d:'At the store, take what is stocked there (or put it back); at a pickup\'s tailgate, load what you carry or take out the top thing; anywhere else set it down, empty a bag of mulch on Corley\'s island, or pick a thing up',k:['KeyT'],s:'walk'},
  {id:'blocks',b:'#blkBtn',g:'Blocks',n:'Blocks on / off',d:'Show the block bar and the outline where one lands (the other block keys work only while it is on; changing mode puts it away)',k:['KeyB']},
  {id:'place',b:'#blkPlace',g:'Blocks',n:'Place block',d:'Under the bucket, in front of you on foot, or at the dot in first person',k:['KeyE']},
  {id:'lift',b:'#blkRemove',g:'Blocks',n:'Lift block',d:'The top block under the bucket, the one in front of you, or the one at the dot',k:['KeyX']},
  {id:'size',g:'Blocks',n:'Block size',d:'Steps through cubes, 1 to 10 ft (the block bar sets wide, long and tall one by one, down to 1 in)',k:['KeyV']},
  {id:'sizeDown',g:'Blocks',n:'Block size down',d:'Steps back through the cubes, 10 ft down to 1 ft',k:[]},
  {id:'blkTurn',b:'#blkTurn',g:'Blocks',n:'Turn block',d:'A quarter turn: wide and long swap',k:['KeyQ']},
  {id:'blkLock',b:'#blkLock',g:'Blocks',n:'Block snap',d:'Grid, grid plus flush against nearby blocks, nearby blocks only, or free (exactly where you aim)',k:['Backslash'],can:()=>blkOn},
  {id:'blkWhat',g:'Blocks',n:'Block or thing',d:'On foot, the next in the What list: a block, then the things to set down (lights, signs, garden and yard things…)',k:['KeyT'],s:'walk'},
  {id:'blkMat',g:'Blocks',n:'Block material',d:'Next material: plain concrete, then the library',k:['KeyY']},
  {id:'blkFar',g:'Blocks',n:'Reach farther',d:'In first person on foot, push the block out from you (the mouse wheel does too)',k:['BracketRight'],can:()=>blkOn},
  {id:'blkNear',g:'Blocks',n:'Reach nearer',d:'In first person on foot, pull the block back toward you',k:['BracketLeft'],can:()=>blkOn},
  {id:'box',b:'#boxBtn',g:'Site',n:'Trench box',d:'Hook it to the bucket, or set it down',k:['KeyT'],s:'ride'},
  {id:'coupler',b:'#cplBtn',g:'Site',n:'Quick coupler',d:'In Dig: set the attachment down, or pick up the one the coupler is lowered onto (bucket, thumb, hammer, auger)',k:['Period'],s:'ride'},
  {id:'grip',b:'#gripBtn',g:'Site',n:'Thumb grip',d:'With the thumb on: grip the block between its jaws, or let it go',k:['Comma'],s:'ride'},
  {id:'pump',b:'#pumpBtn',g:'Site',n:'Pump',d:'Dewater a flooded hole',k:['KeyP']},
  {id:'wipers',b:'#wipeBtn',g:'Site',n:'Wipers',d:'Turn the windscreen wipers on or off in the excavator and the truck',k:['Space'],s:'ride'},
  {id:'cam',b:'#camBtn',g:'View',n:'Camera',d:'Switch the camera: chase, then the cab (or your own eyes), then the free orbit camera',k:['KeyC']},
  {id:'lookAhead',g:'View',n:'Look ahead',d:'In cab view, turn your head back to straight ahead and zoom out',k:['KeyR'],s:'ride'},
  {id:'zoom',g:'View',n:'Zoom',d:'Hold to zoom in, in cab view (the mouse wheel or a pinch zooms too, but on foot with blocks on the wheel sets their reach)',k:['KeyZ']},
  {id:'map',b:'#mini',g:'View',n:'Big map',d:'Open or close the site map',k:['KeyM']},
  {id:'sound',g:'View',n:'Sound',d:'Sound on or off',k:['KeyN']},
  {id:'look',b:'#lookBtn',g:'View',n:'My character',d:'Change how you look and what you wear: body, face, skin, hair and clothes, each in its own colour (on foot)',k:['F4']},
  {id:'photo',b:'#photoBtn',g:'View',n:'Photo mode',d:'Clear the screen, hold the clock and fly the camera free for a picture; Save picture downloads it',k:['F2']},
  {id:'help',g:'View',n:'How to play',d:'Open or close the help card',k:['KeyH']},
  {id:'jobs',b:'#jobChip',g:'View',n:'Jobs',d:'Open or close the job board: take a job, see your stars and rank',k:['Digit6']},
  {id:'stats',b:'#statsTop',g:'View',n:'Stats',d:'Open or close your stats: grass mowed, distance walked and driven, dirt moved',k:['KeyO']},
  {id:'recFrames',g:'View',n:'Frame recorder',d:'Start or stop recording the last few seconds, frame by frame, to catch a glitch',k:['F8']},
  {id:'recSave',g:'View',n:'Save recording',d:'Download the last few seconds the frame recorder kept (a file to hand to Claude)',k:['F9']},
  {id:'heat',g:'View',n:'Lawn heatmap',d:'Show the lawn heatmap; press again to change what it shows, then to hide it',k:['KeyU']}];
const KEY_BY={};for(const a of KEY_ACTIONS)KEY_BY[a.id]=a;
// the player's keys: action id -> [key code or '', key code or '']
const keyBind={};
function keyDefaults(){for(const a of KEY_ACTIONS)keyBind[a.id]=[a.k[0]||'',a.k[1]||'']}
function keySave(){try{localStorage.setItem('bhd_keys',JSON.stringify(keyBind))}catch(e){}}
keyDefaults();
try{const s=JSON.parse(localStorage.getItem('bhd_keys')||'null');if(s)for(const id in s)if(KEY_BY[id]&&Array.isArray(s[id]))keyBind[id]=[s[id][0]||'',s[id][1]||'']}catch(e){}
// (owner, Nov 21: you are always on foot, so the keys that put you in a machine from anywhere are gone; 1 punches and
// 2 takes the gun out. A save holds every key, so saved keys are moved over once: 1 and 2 go to Punch and Gun unless
// the player gave them to something else that is still there)
try{if(localStorage.getItem('bhd_keys_v')!=='3'){
  // (v450: for sure, taking 1 and 2 from whatever else on foot held them)
  for(const [id,c] of [['punch','Digit1'],['gun','Digit2']]){for(const o in keyBind)if(o!==id&&KEY_BY[o].s!=='ride')keyBind[o]=keyBind[o].map(k=>k===c?'':k);
    if(!keyBind[id].includes(c))keyBind[id]=[c,keyBind[id][0]||keyBind[id][1]]}
  localStorage.setItem('bhd_keys_v','3');if(localStorage.getItem('bhd_keys'))keySave()}}catch(e){}
// actions a key code runs (a key belongs to one action at a time)
function keyActs(code){const out=[];for(const id in keyBind)if(keyBind[id].includes(code))out.push(id);return out}
function keyIs(code,id){return !!code&&keyBind[id].includes(code)}
// readable key names: KeyW -> W, ArrowUp -> ↑, ShiftLeft -> Left Shift
function keyName(c){if(!c)return '—';
  const n={Space:'Space',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',ShiftLeft:'Left Shift',ShiftRight:'Right Shift',ControlLeft:'Left Ctrl',ControlRight:'Right Ctrl',
    AltLeft:'Left Alt',AltRight:'Right Alt',Enter:'Enter',Tab:'Tab',Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Semicolon:';',Quote:"'",
    Comma:',',Period:'.',Slash:'/',CapsLock:'Caps Lock',Backspace:'Backspace',Delete:'Delete',Insert:'Insert',Home:'Home',End:'End',PageUp:'Page Up',PageDown:'Page Down'}[c];
  if(n)return n;if(/^Key[A-Z]$/.test(c))return c.slice(3);if(/^Digit\d$/.test(c))return c.slice(5);if(/^Numpad/.test(c))return 'Num '+c.slice(6);return c}
// the first key bound to an action, for captions and tips
function keyLabel(id){const b=keyBind[id];return keyName(b[0]||b[1])}
// pairs that share a key on purpose: their handlers (controls.js) split it, Carry with Blocks off, Block or thing with it on
const KEY_SHARE=[['carry','blkWhat']];
// two actions clash on a key unless one only works on foot and the other only in a machine, or they are a KEY_SHARE pair
function keyClash(a,b){if(KEY_SHARE.some(p=>p.includes(a)&&p.includes(b)))return false;const x=KEY_BY[a].s,y=KEY_BY[b].s;return !x||!y||x===y}
// give a key to an action (taking it from any other it would clash with); returns the name of the action it came from, if any
function keyAssign(id,slot,code){let from='';
  if(code)for(const o in keyBind){const i=keyBind[o].indexOf(code);if(i>=0&&!(o===id&&i===slot)&&keyClash(o,id)){keyBind[o][i]='';from=KEY_BY[o].n}}
  keyBind[id][slot]=code;keySave();return from}
// ---------- Keys panel ----------
const keysBox=$('#keysBox');let keyCap=null;
function keysDraw(){const L=$('#keysList');let h='',g='';
  for(const a of KEY_ACTIONS){if(a.g!==g){g=a.g;h+=`<h2>${g}</h2>`}
    h+=`<div class="krow"><div class="kname">${a.n}<small>${a.d}</small></div>`+[0,1].map(s=>{const c=keyBind[a.id][s],cap=keyCap&&keyCap.id===a.id&&keyCap.slot===s;
      return `<button class="kbtn${cap?' cap':''}${c?'':' none'}" data-id="${a.id}" data-s="${s}" aria-label="${a.n}, key ${s+1}: ${cap?'press a key':keyName(c)}">${cap?'Press a key':keyName(c)}</button>`}).join('')+'</div>'}
  L.innerHTML=h}
function showKeys(on){keysBox.hidden=!on;keyCap=null;if(on)keysDraw();setCaps()}
$('#keysList').addEventListener('click',e=>{const b=e.target.closest('.kbtn');if(!b)return;
  const id=b.dataset.id,s=+b.dataset.s;keyCap=keyCap&&keyCap.id===id&&keyCap.slot===s?null:{id,slot:s};keysDraw();
  $('#keysNote').textContent=keyCap?`Press the key for “${KEY_BY[id].n}”. Backspace clears it, Esc cancels.`:''});
// while a box waits for a key, that key goes to the panel and nowhere else
addEventListener('keydown',e=>{if(!keyCap||keysBox.hidden)return;e.preventDefault();e.stopImmediatePropagation();
  const c=e.code,{id,slot}=keyCap;keyCap=null;
  if(c==='Escape'){$('#keysNote').textContent='';keysDraw();return}
  const from=c==='Backspace'||c==='Delete'?keyAssign(id,slot,''):keyAssign(id,slot,c);
  $('#keysNote').textContent=c==='Backspace'||c==='Delete'?`Cleared a key from “${KEY_BY[id].n}”.`:from&&from!==KEY_BY[id].n?`${keyName(c)} now does “${KEY_BY[id].n}”. It was on “${from}”, which no longer has it.`:`${keyName(c)} now does “${KEY_BY[id].n}”.`;
  keysDraw()},{capture:true});
$('#keysDone').onclick=()=>showKeys(false);
$('#keysReset').onclick=()=>{keyDefaults();keySave();keyCap=null;$('#keysNote').textContent='Back to the standard keys.';keysDraw()};
keysBox.addEventListener('pointerdown',e=>{if(e.target===keysBox)showKeys(false)});
// ---------- Controls panel ----------
// every input at a glance: the keyboard tab lists the player's own keys (changed in the Keys panel), the others the
// mouse, touch and controller inputs, which are fixed (controls.js: the pointer handlers and padButton)
const CTRL_MOUSE=[['Mouse',[['Drag the scene','Turns the camera round the machine; in cab view, looks around'],
    ['Click the scene (cab view, PC)','Takes the mouse for mouse look; Esc lets it go'],
    ['Wheel','Camera nearer or farther; in cab view, zooms; on foot in first person with blocks on, pushes the block out or pulls it back'],
    ['Left click (blocks on)','Places a block (Dig or Walk mode)'],['Right click (mouse taken, blocks on)','Lifts the block the dot is on']]],
  ['Touch',[['Left stick','Drives, or walks on foot'],['Right stick','Works the boom, bed or blade; on foot, turns and looks'],
    ['Drag the scene','Turns the camera; in cab view, looks around'],['Pinch','Camera nearer or farther; in cab view, zooms'],
    ['Buttons','Every button on the screen does the same as its key: Blocks, Drive, Chase / Cab, Get in or out, Sprint, Jump and the rest']]]];
// the controller's buttons (standard mapping index -> action, on foot / in a machine); padButton (controls.js) runs them
// through act, and the Controls panel lists them from here, so the two can't drift apart
const PAD_MAP=[[0,'A','jump','place'],[1,'B','back','back'],[2,'X','place','box'],[3,'Y','cam','cam'],[4,'LB','punch','exSwap'],[5,'RB','gun','coupler'],
  [8,'View (Back)','map','map'],[9,'Menu (Start)','help','help'],[11,'Right stick click','lookAhead','lookAhead'],
  [12,'D-pad up','blocks','blocks'],[13,'D-pad down','lift','lift'],[14,'D-pad left','sizeDown','sizeDown'],[15,'D-pad right','size','size']];
// names for what only the controller does
const PAD_ONLY={back:'Back: closes the map, help or menu; otherwise Use (gets in or out, loads, buys, talks)'};
function padActName(id){return PAD_ONLY[id]||KEY_BY[id].n}
function ctrlPad(){return [['Sticks and triggers',[['Left stick','Drives, or walks on foot'],['Right stick','Works the boom, bed or blade; on foot, turns and looks'],
    ['Right trigger / left trigger','Gas / reverse (Drive, Truck, Skid)'],['Left stick click','Sprint on foot']]],
  ['Buttons',PAD_MAP.map(([,n,w,r])=>[n,w===r?padActName(w):`${padActName(w)} on foot; ${padActName(r)} in a machine`])]]}
let ctrlsTab='kb';
function ctrlsDraw(){let h='';
  const rows=(g,list)=>`<h2>${g}</h2>`+list.map(([k,d])=>`<div class="krow"><div class="kname">${k}<small>${d}</small></div></div>`).join('');
  if(ctrlsTab==='kb'){let g='';for(const a of KEY_ACTIONS){if(a.g!==g){g=a.g;h+=`<h2>${g}</h2>`}
      const k=keyBind[a.id].filter(Boolean).map(keyName).join(' or ')||'—';h+=`<div class="krow"><div class="kname">${a.n}<small>${a.d}</small></div><div class="kkey">${k}</div></div>`}}
  else for(const [g,list] of ctrlsTab==='pad'?ctrlPad():CTRL_MOUSE)h+=rows(g,list);
  $('#ctrlsList').innerHTML=h;document.querySelectorAll('#ctrlsTabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===ctrlsTab))}
function showCtrls(on){$('#ctrlsBox').hidden=!on;if(on)ctrlsDraw()}
$('#ctrlsTabs').onclick=e=>{const b=e.target.closest('button');if(b){ctrlsTab=b.dataset.t;ctrlsDraw()}};
$('#ctrlsDone').onclick=()=>showCtrls(false);
$('#ctrlsKeys').onclick=()=>{showCtrls(false);showKeys(true)};
$('#ctrlsBox').addEventListener('pointerdown',e=>{if(e.target===e.currentTarget)showCtrls(false)});
