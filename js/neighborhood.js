// Small, local additions to Lakeside. Use the same seat ownership, calendar,
// clock, audio mixer, town saves and movement controls as the rest of town.
const neighborhood=(()=>{
  const home=SUB.porches[0],cafe=()=>TF_ROOMS.find(r=>r.si===11&&!r.off);
  const morning=()=>townHour()>=7&&townHour()<10;
  const social=()=>townDow()===6&&townHour()>=9&&townHour()<12;
  const crowd=()=>social()?5:morning()?2:0;
  const near=(p,d)=>Math.hypot(p.x-wk.x,p.z-wk.z)<d;
  function regular(G){
    const R=cafe();
    if(!R||!R.live||!tfShopLeft()||!near(R,55)||!townRoomOpen(R))return;
    if(tf.people.filter(p=>p.room||p.goTo||p.go&&!p.go.out).length>=Math.min(TF_ROOM_CAP,tfShopLeft()))return;
    const sp=R.spots.find(s=>s.sit&&!s.staff&&!s.path&&!s.who&&!s.up);
    if(!sp)return;
    const p=tfRoomPut(R,sp);
    if(!townMake(p,G)){tfDrop(p);return}
    p.carry='cup';
  }
  function places(R){
    if(!R.porch)return R.spots;
    const h=townHour(),out=weather.r<0.25&&(morning()||h>=17&&h<20.5);
    // Change seats between visits, never move somebody in front of the player.
    if(!out)return R.spots;
    const chairs=R.porch.filter(s=>!s.who);
    return chairs.length?chairs:R.spots;
  }
  function visit(R,d){
    showMenu(false);
    if(!R||R.off||bench.on){toast('That stop is unavailable right now.');return}
    if(pbS.hold){toast('Finish what you’re carrying first.');return}
    const [x,z]=R.P(d,0);
    if(!tpSpot('foot',x,z)){toast(say('tpNoRoom'),'bad');return}
    if(wk.sit)barStand();
    tpSet({x,z});tpGo('foot',true);
    wk.view=wk.yaw=Math.atan2(R.x-wk.x,R.z-wk.z);
    toast(R===home?'Home · Sit on the porch, change the rug or sleep by the bed.':
      social()?'Saturday coffee social · The community pot is free.':'Mountain Coffee · 6 AM to 4 PM · Saturday social 9 to noon','',4900);
  }
  $('#lifeHome').onclick=()=>visit(home,8);
  $('#lifeCafe').onclick=()=>visit(cafe(),4.1);
  const rugs=[0x315764,0x873e2d,0x566743],names=['Lake blue','Red clay','Pine green'];
  function use(){
    if(!home||home.off||!near(home,7)||Math.abs(wk.y-home.y)>0.7)return null;
    const close=([x,z],r)=>Math.hypot(wk.x-x,wk.z-z)<r;
    if(close(home.lounge.bed,1.85))return {lbl:'Sleep to 7 AM',run(){
      const left=(420-dnMin(dn.t)+1440)%1440;
      dn.t+=(left||1440)*60000;dnSave();dn.uiT=0;toast('Good morning · 7 AM','good');
    }};
    if(close(home.lounge.rug,1.7))return {lbl:'Change rug',run(){
      town.decor=(town.decor+1)%rugs.length;town.sig++;toast(names[town.decor]);timer=0;
    }};
    return null;
  }
  // Lightweight accents only on the four porches. One shared flower geometry
  // per planter. No lights or shadow passes.
  function furnish(R){
    const g=new THREE.Group();g.position.set(R.x,R.y,R.z);g.rotation.y=R.f;scene.add(g);
    const box=(w,h,d,color,[x,z],y)=>{
      const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color}));
      m.position.set((x-R.x)*Math.cos(R.f)-(z-R.z)*Math.sin(R.f),y,(x-R.x)*Math.sin(R.f)+(z-R.z)*Math.cos(R.f));
      g.add(m);return m;
    };
    const screen=box(1.15,0.65,0.006,0x354452,R.lounge.tv,0.97);
    const rug=R.residence?box(2.48,0.006,1.88,rugs[town.decor],R.lounge.rug,0.045):null;
    const blooms=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial(),24);
    for(let i=0;i<24;i++){
      const a=i*2.4,r=0.21*Math.sqrt(i/24),leaf=i<12;
      const mat=new THREE.Matrix4().makeScale(0.068,leaf?0.16:0.045,0.068);
      mat.setPosition(-3.55+Math.cos(a)*r,leaf?0.47:0.62+Math.sin(i)*0.055,5.2+Math.sin(a)*r);
      blooms.setMatrixAt(i,mat);blooms.setColorAt(i,new THREE.Color(leaf?0x355627:0xffffff));
    }
    g.add(blooms);return {g,screen,rug,blooms};
  }
  function accents(R,i,h,day){
    const show=!R.off&&!R.bfOn&&Math.hypot(camera.position.x-R.x,camera.position.z-R.z)<42;
    if(!show){if(R.accents)R.accents.g.visible=false;return}
    const A=R.accents||(R.accents=furnish(R));
    A.g.visible=true;
    const season=day<78||day>330?0:day<151?1:day<253?2:3;
    if(A.season!==season){
      A.season=season;
      for(let j=12;j<24;j++)A.blooms.setColorAt(j,new THREE.Color([0x9c2022,0xe797ad,0xffcd46,0xce6422][season]));
      A.blooms.instanceColor.needsUpdate=true;
    }
    if(A.rug)A.rug.material.color.setHex(rugs[town.decor]);
    A.screen.visible=h>=18+i*0.42&&h<21.5+i*0.35;
    if(A.screen.visible)A.screen.material.color.setHex([0x667e91,0x718999,0x7a848b,0x506475][(Math.floor(performance.now()/1700)+i)%4]);
  }
  function chime(R){
    if(typeof snd==='undefined'||!snd?.ready||!snd.amb||!actx||actx.state!=='running')return;
    const [x,z]=R.P(5.3,-3.5),D=Math.hypot(x-camera.position.x,z-camera.position.z);
    if(D>20)return;
    const {out,t}=plsIceOut(x,z,0.045/(1+D*0.3));
    for(const [i,f] of [880,1318.51,987.77].entries()){
      const at=t+i*0.21+Math.random()*0.08,o=actx.createOscillator(),g=sndGain(0,out);
      o.frequency.value=f;o.connect(g);g.gain.setValueAtTime(0,at);
      g.gain.linearRampToValueAtTime(0.7,at+0.009);g.gain.exponentialRampToValueAtTime(0.0001,at+2.6);
      o.start(at);o.stop(at+2.7);
    }
  }
  const lines=[
    ['Did you see the heron by the dock?','Still there when I came past.'],
    ['I left a jar of jam on your step.','Blackberry? I’ll bring the jar back.'],
    ['Hear that train last night?','All the way across the lake.'],
    ['You walking back along the shore?','If you wait for me, I will.']
  ];
  let timer=0,breeze=6,quiet=5,index=0,reply=null;
  function sayNear(p,line){
    p.tkSay=performance.now()/1000+2.6;
    toast(say('say',{who:fmWho(p,'Neighbor'),line}),'',3600);
    town.gT=6;
  }
  function listen(){
    const people=tf.people.filter(p=>!p.dead&&!p.hurt&&!p.inside&&!p.drv&&!p.cop&&!p.flee&&!p.cower&&
      Math.abs(p.y-wk.y)<1.6&&near(p,5)&&!(p.tkSay>performance.now()/1000||p.tkHear>performance.now()/1000));
    if(reply){
      const {p,line}=reply;reply=null;
      if(people.includes(p)&&p.sit&&p.room)sayNear(p,line);
      quiet=28;return;
    }
    if(town.gT>0)return;
    for(const p of people){
      const G=p.reg,n=G?town.met[G.id]:p.spot?.porch&&fmKnown(p)?2:0;
      if(n&&!p.hello&&near(p,3.3)){
        p.hello=true;
        sayNear(p,n>=5?'There’s a face I was hoping to see.':n>=2?'Good to see you again.':'Hey, I remember you!');
        quiet=18;return;
      }
    }
    const seated=people.filter(p=>p.room&&p.sit&&!p.trip&&!p.spot.staff);
    for(const a of seated){
      const b=seated.find(q=>q!==a&&q.room===a.room&&!!q.spot.porch===!!a.spot.porch&&Math.hypot(q.x-a.x,q.z-a.z)<(a.spot.porch?4.5:2.4));
      if(!b)continue;
      const pair=social()&&a.room.si===11&&index%2===0?['Did you bring your own cup?','Marisol saved me the blue one.']:lines[index%lines.length];
      index++;sayNear(a,pair[0]);reply={p:b,line:pair[1]};quiet=4.2;return;
    }
  }
  function tick(dt){
    if((timer-=dt)>0)return;timer=0.5;
    const h=townHour(),day=seasonDay();
    SUB.porches.forEach((R,i)=>accents(R,i,h,day));
    if(!ctxFoot()||bench.on||!$('#help').hidden||town.shop||document.body.classList.contains('photo')){reply=null;return}
    if((breeze-=0.5)<=0){
      const R=SUB.porches.find(r=>near(r,18));
      if(R)chime(R);
      breeze=R?25+Math.random()*35:3;
    }
    if(tf.on&&tf.load===2&&(quiet-=0.5)<=0){quiet=2;listen()}
  }
  return {tick,use,places,morning,social,crowd,regular};
})();
