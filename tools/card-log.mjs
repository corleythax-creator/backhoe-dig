// What the graphics card and the PC's memory are doing while the game is reloaded in the everyday Chrome (Windows, NVIDIA; Node 20+, no
// packages, nothing in Chrome is touched). Run it, reload the game as usual, and it stops by itself. Prints and saves every stretch where the
// card's memory was nearly full, had spilled into the PC's own memory, or jumped, with the clock time, to lay beside a load report's freezes
// (a report's data.origin + a freeze's time = the clock, ms).
//   node tools/card-log.mjs [--secs 600] [--out card-log.txt]
import {spawn} from 'node:child_process';import fs from 'node:fs';
const A=process.argv.slice(2),arg=(n,d)=>{const i=A.indexOf('--'+n);return i<0?d:A[i+1]},SECS=+arg('secs',600),OUT=arg('out','card-log.txt'),rows=[];
let card={},pc={};
const lines=(kid,f)=>{let b='';kid.stdout.on('data',d=>{b+=d;const L=b.split(/\r?\n/);b=L.pop();for(const l of L)try{f(l)}catch{}});kid.on('error',e=>console.log('not available: '+kid.spawnfile+' ('+e.message+')'));return kid};
const kids=[lines(spawn('nvidia-smi',['--query-gpu=memory.used,memory.total,utilization.gpu,clocks.sm,power.draw','--format=csv,noheader,nounits','-lms','250']),l=>{
    const [used,total,busy,mhz,watts]=l.split(',').map(Number);if(used>=0){card={used,total,busy,mhz,watts};rows.push({t:Date.now(),...card,...pc})}}),
  lines(spawn('powershell',['-NoProfile','-Command',`while($true){$c=(Get-Counter '\\GPU Adapter Memory(*)\\Shared Usage','\\Memory\\Available MBytes','\\Memory\\Pages Input/sec').CounterSamples;
    $s=($c|?{$_.Path -like '*shared usage'}|measure CookedValue -Sum).Sum/1MB;$a=($c|?{$_.Path -like '*available mbytes'}).CookedValue;$p=($c|?{$_.Path -like '*pages input*'}).CookedValue;Write-Output ("{0:F0};{1:F0};{2:F0}" -f $s,$a,$p)}`]),l=>{
    const [shared,free,pages]=l.split(';').map(Number);if(shared>=0)pc={shared,free,pages}})];
console.log(`recording ${SECS} s; reload the game now`);
setTimeout(()=>{for(const k of kids)k.kill();if(!rows.length){console.log('nothing recorded');process.exit(1)}
  const T=rows[0].total,out=[`card ${T} MB; ${rows.length} looks from ${new Date(rows[0].t).toISOString()}`,'clock (UTC) | card MB used | in the PC\'s memory MB | card busy % | MHz | W | PC free MB | pages read/s'];
  // a line each 2 s, and each look where the memory moved 200 MB or more since the last line
  let last=null;for(const r of rows)if(!last||r.t-last.t>=2000||Math.abs(r.used-last.used)>=200||Math.abs((r.shared||0)-(last.shared||0))>=200){
    out.push([new Date(r.t).toISOString().slice(11,23),r.used,r.shared??'?',r.busy,r.mhz,Math.round(r.watts),r.free??'?',r.pages??'?'].join(' | ')+(r.used>T*.93?'  FULL':''));last=r}
  const top=rows.reduce((a,r)=>r.used>a.used?r:a);out.push(`most used ${top.used} MB at ${new Date(top.t).toISOString()}; most in the PC's memory ${Math.max(...rows.map(r=>r.shared||0))} MB`);
  fs.writeFileSync(OUT,out.join('\n'));console.log(out[out.length-1]+'\nsaved '+OUT);process.exit(0)},SECS*1000);
