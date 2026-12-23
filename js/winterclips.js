// Corley's Island: what the townsfolk's bodies do in winter (winter.js puts them there). Movements made here, from each
// person's own bones, and baked with their crowd's other clips (townfolk.js tfForgeCrowd), so they need no download and no
// shader of their own: skating strokes (skate), a child's short ones with the arms out (skate_kid), gliding on both feet
// (skate_glide), gliding with the hands clasped behind (skate_easy), sitting on a sled (sledsit), and sat over a hole in
// the ice jigging a short rod (icefish). Only those who do such things get them (WN_CAST), and only in winter (wnSeason).
// A pose is turns of the bones from the standing clip's stance about the body's own axes (x its left, y up, z ahead; a
// right-side bone's mirrored, as TF_DIE, townfolk.js). The hips are then set so that the lower foot stands on the ice
// (or by the seat's height), frame by frame, so nobody's blades sink in or float.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.

// (dressed for it: those with a coat, a jacket or a thick sweater)
const WN_CAST={
  skate:['cal_k','k7_boy','k9_girl','m14_pack','m15_skate','m17_hoops','m30_run','m30_tee','m40_cargo','f15_pack','f16_teen','f25_pink','f30_jog','f45_mom','cal_f','f19_braid','m22_shag','k11_girl','k6_boy','f27_waves','m33_plaid'],
  sled:['cal_k','k7_boy','k8_girl','k9_girl','m14_pack','m15_skate','f15_pack','f16_teen','k6_boy','k11_girl'],
  fish:['cal_m','m40_cargo','m30_tee','m30_run','f45_mom'],
  watch:['f80_jacket','f50_scrubs','f45_mom','cal_m','m40_yard','m35_vest','f60_sherpa','m68_fisher','m29_coat'],
  shovel:['cal_m','m35_vest','m40_cargo','m40_yard','m30_tee','m30_run','f45_mom','f50_scrubs']};
const WN_KID=/^(cal_k|k\d)/;
// the cold months, when any of it can happen (the crowds are built once, at the load)
function wnSeason(){const d=seasonDay();return d>=335||d<=85||(TU.lakeSheet??1)>=1.5||(TU.seasonCold||0)>=1.5}
function wnClipNames(id){if(typeof wnSeason!=='function'||(TU.winterLife??1)<=0||!wnSeason())return [];const L=[],S=k=>WN_CAST[k].includes(id);
  if(S('skate'))L.push(...(WN_KID.test(id)?['skate_kid','skate_glide']:['skate','skate_glide','skate_easy']));
  if(S('sled'))L.push('sledsit');if(S('fish'))L.push('icefish');if(S('shovel'))L.push('shovel');return L}

// keys [when 0..1, numbers...] round a loop, eased through (Catmull-Rom)
function wnKeys(K,u){u-=Math.floor(u);const n=K.length;let i=n-1;for(let j=0;j<n;j++)if(K[j][0]<=u)i=j;const a=K[i],b=K[(i+1)%n],z=K[(i+n-1)%n],c=K[(i+2)%n],
    ta=a[0],tb=b[0]+(i+1>=n?1:0),t=(u-ta)/(tb-ta||1),o=[];
  for(let k=1;k<a.length;k++){const m0=(b[k]-z[k])*0.5,m1=(c[k]-a[k])*0.5,t2=t*t,t3=t2*t;o.push((2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b[k]+(t3-t2)*m1)}return o}
// one leg's round of a skating stroke: down under the body and gliding on a bent knee, then pushing out to the side and
// back to a straight leg, the toe turned out, and swung home low over the ice. [when, thigh, out, knee, ankle, toe out]
const WN_LEG=[[0,-0.6,0.02,0.82,-0.2,0.06],[0.3,-0.74,-0.05,1.06,-0.32,0.06],[0.46,-0.62,0.12,0.98,-0.38,0.3],[0.61,0.02,0.44,0.3,-0.28,0.5],[0.73,0.24,0.28,0.74,0.12,0.4],[0.87,-0.22,0.08,1.16,-0.02,0.16]];
function wnStroke(u,k){const P={},T=Math.PI*2,A=k.a,cr=Math.cos(T*(u-0.12)),cl=-cr;
  for(const [s,q] of [['l',u],['r',u+0.5]]){const [a,b,c,d,y]=wnKeys(WN_LEG,q),m=k.leg;P['thigh_'+s]=[-0.3*(1-m)+a*m,y*0.5*m,b*m+0.03];P['calf_'+s]=[0.5*(1-m)+c*m,0,0];P['foot_'+s]=[-0.2*(1-m)+d*m,y*0.5*m,0]}
  P.pelvis=[0.1,0.05*cr,-0.05*Math.sin(T*u)*A];P.spine_01=[0.16*k.lean,-0.05*cr,0.03*Math.sin(T*u)];P.spine_02=[0.16*k.lean,-0.07*cr*A,0.03*Math.sin(T*u)];P.spine_03=[0.1*k.lean,-0.05*cr*A,0];P.neck_01=[-0.2*k.lean,0.03*cr,0];P.head=[-0.12*k.lean,0.03*cr,0];
  for(const [s,c] of [['l',cl],['r',cr]]){P['upperarm_'+s]=[k.up-0.05-0.52*A*c,0,k.out];P['lowerarm_'+s]=[-0.5-0.28*A*c,0,0]}
  P.x=0.055*Math.sin(T*u)*A;return P}
const WN_POSE={
  skate:{s:1.9,n:26,f:u=>wnStroke(u,{a:1,leg:1,lean:0.8,out:0.2,up:0})},
  skate_kid:{s:1.15,n:16,f:u=>wnStroke(u,{a:0.45,leg:0.55,lean:0.75,out:0.75,up:-0.3})},
  // both feet down, one a little ahead, the knees soft and giving, the arms low and a little out
  skate_glide:{s:3.2,n:14,f:u=>{const b=Math.sin(u*6.2832),c=Math.cos(u*6.2832);return {thigh_l:[-0.62-0.04*b,0,0.06],calf_l:[0.78+0.08*b,0,0],foot_l:[-0.24-0.04*b,0,0],thigh_r:[-0.32-0.04*b,0.06,0.07],calf_r:[0.72+0.08*b,0,0],foot_r:[-0.48-0.04*b,0,0],
    pelvis:[0.06,0,0.012*c],spine_01:[0.12,0,0],spine_02:[0.12,0.02*c,0],neck_01:[-0.13,0,0],head:[-0.06,0.05*c,0],upperarm:[-0.1,0,0.34+0.03*c],lowerarm:[-0.42+0.04*b,0,0],x:0.012*c}}},
  // an easy, practised glide: hands clasped behind the back, the weight going slowly from foot to foot
  skate_easy:{s:2.8,n:20,f:u=>{const P=wnStroke(u,{a:0.4,leg:0.6,lean:0.8,out:0.1,up:0});Object.assign(P,{upperarm:[0.62,0,0.16],lowerarm:[-0.75,-1.15,0]});for(const s of ['upperarm_l','upperarm_r','lowerarm_l','lowerarm_r'])delete P[s];return P}},
  // sat on a sled, the feet forward on its bar, leaning back a little, the hands on the rope
  sledsit:{s:1.2,n:6,seat:0.3,f:u=>{const b=Math.sin(u*6.2832)*0.03;return {thigh:[-1.42,0,0.16],calf:[0.72,0,0],foot:[-0.1,0,0],pelvis:[-0.16,0,0],spine_01:[0.12+b,0,0],spine_02:[0.2+b,0,0],spine_03:[0.1,0,0],neck_01:[-0.06-b,0,0],head:[-0.08,0,0],upperarm:[-0.72+b,0,0.1],lowerarm:[-0.62,0.25,0]}}},
  // sat on a bucket bent over the hole, forearms on the knees, the rod hand lifting the jig now and then
  icefish:{s:4.4,n:26,seat:0.53,f:u=>{const j=Math.pow(Math.max(0,Math.sin(u*6.2832*3)),3)*(u<0.7?1:0.15),b=Math.sin(u*6.2832)*0.02;return {thigh_l:[-1.36,0,0.24],calf_l:[1.36,0,0],thigh_r:[-1.42,0,0.2],calf_r:[1.2,0,0],foot_r:[0.2,0,0],pelvis:[0,0,0],spine_01:[0.2+b,0,0],spine_02:[0.2+b,0,0],spine_03:[0.12,0,0],neck_01:[0.02-b,0,0],head:[0.06,0.05*Math.sin(u*6.2832),0],
    upperarm_r:[-0.62-0.1*j,0,0.08],lowerarm_r:[-0.72-0.34*j,0.1,0],upperarm_l:[-0.5,0,0.12],lowerarm_l:[-0.86,0.45,0]}}}};
// the clips a person needs, made and added to their own (t: Human Forge's loaded person)
function wnClips(t,id){const want=wnClipNames(id).filter(n=>WN_POSE[n]&&!t.clips.some(c=>c.name===n));if(!want.length)return;const idle=t.clips.find(c=>c.name==='idle');if(!idle)return;
  const by={},g=new THREE.Group(),bones=t.jointIdx.map(ni=>{const n=t.J.nodes[ni],b=new THREE.Bone();b.name=n.name;if(n.translation)b.position.fromArray(n.translation);if(n.rotation)b.quaternion.fromArray(n.rotation);by[ni]=b;return b});
  t.jointIdx.forEach(ni=>{const q=t.parent[ni];(by[q]||g).add(by[ni])});
  const mx=new THREE.AnimationMixer(g),a=mx.clipAction(idle);a.play();a.time=0.3;mx.update(0);g.updateMatrixWorld(true);
  const N={};for(const b of bones)N[b.name]={b,q0:b.quaternion.clone(),P:b.parent.getWorldQuaternion(new THREE.Quaternion()),p0:b.position.clone()};
  const X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1),q=new THREE.Quaternion(),D=new THREE.Quaternion(),Pi=new THREE.Quaternion(),v=new THREE.Vector3();
  const pel=N.pelvis,hip=pel.b.getWorldPosition(new THREE.Vector3()),low=['foot_l','foot_r','ball_l','ball_r'].filter(n=>N[n]).map(n=>[N[n].b,N[n].b.getWorldPosition(new THREE.Vector3()).y]),size=t.hip?t.hip/0.97:1;
  // (the stance's own feet stand on the floor, their soles so far under these joints)
  for(const name of want){const C=WN_POSE[name],times=[],V={},pos=[];for(const n in N)V[n]=[];
    for(let i=0;i<=C.n;i++){times.push(C.s*i/C.n);const P=C.f((i%C.n)/C.n);
      for(const n in N){const B=N[n],s=/_l$/.test(n)?1:/_r$/.test(n)?-1:1,r=P[n]||P[n.replace(/_[lr]$/,'')];q.copy(B.q0);
        if(r){D.setFromAxisAngle(X,r[0]).multiply(q.clone().setFromAxisAngle(Y,r[1]*s)).multiply(q.clone().setFromAxisAngle(Z,r[2]*s));Pi.copy(B.P).invert();q.copy(Pi).multiply(D).multiply(B.P).multiply(B.q0)}
        B.b.quaternion.copy(q);V[n].push(q.x,q.y,q.z,q.w)}
      pel.b.position.copy(pel.p0);g.updateMatrixWorld(true);let dy=0;
      if(C.seat)dy=C.seat*size-pel.b.getWorldPosition(v).y;else{let m=1e9;for(const [b,y0] of low)m=Math.min(m,b.getWorldPosition(v).y-y0);dy=-m}
      // the hips' new place, back into their parent's frame
      v.set(hip.x+(P.x||0)*size,pel.b.getWorldPosition(v).y+dy,hip.z);pel.b.parent.worldToLocal(v);pos.push(v.x,v.y,v.z)}
    const tracks=[new THREE.VectorKeyframeTrack('pelvis.position',times,pos)];for(const n in N)tracks.push(new THREE.QuaternionKeyframeTrack(n+'.quaternion',times,V[n]));
    t.clips.push(new THREE.AnimationClip(name,C.s,tracks))}}
