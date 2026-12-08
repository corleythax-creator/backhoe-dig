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
// twice a second: the day, and the trees laid out again when it changes
function seasonTick(dt){SEASON.t-=dt;if(SEASON.t>0)return;SEASON.t=0.5;const d=seasonDay();if(d===SEASON.d)return;SEASON.d=d;
  const [b,f]=seasonGrass(d);SEASON_U.uSeason.value.x=b;SEASON_U.uSeason.value.y=f;
  SEASON_TREE.on=true;SEASON_TREE.d=d;treeLayout()}
