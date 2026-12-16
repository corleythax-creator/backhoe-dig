// Corley's Island: the real season on the land. The island keeps the real calendar (isle.js), and from the date the
// leaf trees leaf out in April, turn in October (each to its own autumn colour, the editor's tint), brown and drop
// through November and stand bare all winter, the oaks holding a share of dry leaves (trees.js seasonLeaf); the grass,
// the field clumps, lawns and undergrowth go to straw from late October and green again in spring (materials.js
// seasonPatch, uSeason). Each tree keeps its own dates, so the woods turn over weeks, not all at once. TU.seasonDay
// shows another day of the year (1 to 365) to look at; 0 is today's. Nothing of it is saved.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md.
const SEASON={d:-1,t:0};
// the day of the year (1 to 365) the land shows: the tuning's, else the real date (Central time) when the island keeps
// the real calendar, else the game clock's own
function seasonDay(){const f=Math.round(TU.seasonDay||0);if(f>=1&&f<=366)return f;
  let y,m,d;if(typeof isleCal==='function'&&isleOn()){const c=isleCal();y=c.y;m=c.m;d=c.d}
  else{const D=new Date(typeof dn!=='undefined'&&dn.t?dn.t:Date.now());y=D.getFullYear();m=D.getMonth()+1;d=D.getDate()}
  return Math.round((Date.UTC(y,m-1,d)-Date.UTC(y,0,0))/86400000)}
const seasonSS=(x,a,b)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// the grass: dormant from late October to the end of November, greening from mid-March into late April; spring's
// fresh green from April into June
function seasonGrass(d){const brown=d>200?seasonSS(d,298,336):1-seasonSS(d,70,112),fresh=d<200?seasonSS(d,85,110)*(1-seasonSS(d,140,170)):0;
  return[brown*(TU.seasonGrass??0.72),fresh*0.6]}
// cold mornings, rolled per real day (the same all day, on every device): the chance of a white frost by the day of
// the year (most likely from late November to early March), and of a light snow (December to February); TU.seasonCold
// 1 shows a frost, 2 a snow day. Frost lies from the night until the sun is up a while and is gone by about 11; a
// dusting of snow lies all morning and melts through the early afternoon, faster in rain
function seasonColdDay(d,no){const f=Math.round(TU.seasonCold||0);if(f===1)return{frost:1,snow:0};if(f===2)return{frost:1,snow:1};
  const r=k=>{const x=Math.sin((no||d)*12.9898+k*78.233)*43758.5453;return x-Math.floor(x)};
  const winter=d>200?seasonSS(d,300,345):1-seasonSS(d,60,100),deep=d>200?seasonSS(d,330,352):1-seasonSS(d,45,70);
  const frost=r(1)<0.15+0.5*winter?1:0,snow=r(2)<0.16*deep?1:0;return{frost:frost||snow,snow}}
function seasonCold(){const d=seasonDay(),c=typeof isleCal==='function'?isleCal():null,day=seasonColdDay(d,TU.seasonDay?d:c&&c.no),h=typeof townHour==='function'?townHour():9;
  const wet=typeof weather==='object'?weather.r||0:0;
  const frost=day.frost*(h<6?1:1-seasonSS(h,8,11))*(h>20?seasonSS(h,20,23):h<6?1:1);
  // a fresh snow day's dusting melts through the afternoon; what has built up over the days before lies on (snow.js)
  const snow=Math.max(day.snow*(1-seasonSS(h,11,15.5))*(1-0.6*seasonSS(wet,0.2,0.7)),typeof snowPack==='function'?snowPack():0);return[frost,snow]}
// twice a second: the day, and the trees laid out again when it changes
function seasonTick(dt){SEASON.t-=dt;if(SEASON.t>0)return;SEASON.t=0.5;const d=seasonDay();
  {const [f,s]=seasonCold(),U=SEASON_U.uSeason.value;U.z=f;U.w=s;
    // snow sparkles (item 220): in sun under about 30 degrees up, none under cloud (Tuning snSpark)
    SEASON_U.uSnSp.value=s>0.02&&typeof dn==='object'?(TU.snSpark??1)*seasonSS(dn.el,1,5)*(1-seasonSS(dn.el,22,34))*(typeof rainSunI==='object'?rainSunI.value:1):0;if(typeof snowPiles==='function'){snowPiles(s);snowDrifts(s,0.5);if(typeof snowIcicles==='function')snowIcicles(s,0.5)}}
  if(d===SEASON.d)return;SEASON.d=d;
  const [b,f]=seasonGrass(d);SEASON_U.uSeason.value.x=b;SEASON_U.uSeason.value.y=f;
  SEASON_TREE.on=true;SEASON_TREE.d=d;treeLayout();if(typeof fwSeason==='function')fwSeason()}
