// node bal.js src hours tapsPerSec [presAtEra]
const {chromium}=require('playwright');
(async()=>{const [src,H,TP,PE]=process.argv.slice(2);
const b=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']});
let html=require('fs').readFileSync(src,'utf8').replace(/rafId=requestAnimationFrame\(frame\);lastFrameAt/,'lastFrameAt');
html=html.replace("/* ---------- entities ---------- */",`
window.__sim=function(hours,taps,presAt,budget){
 const R=[];let t=0,eraT=0,ko=0,hko=0,buttN=0,buttSum=0,buttFail=0,kills0=S.kills,sec=0,tp=0;const D=1/60;const t0=performance.now();
 let bt=0;const pk=spawnButt;let acc=0;
 const act=()=>{ // player: every 4 s
  const P=[];
  if(presAt&&S.era>=presAt&&presGain()>0){R.push({PRES:presGain(),h:+(t/3600).toFixed(2)});const p=S.pres||{n:0,med:0,best:0};const g=presGain();p.n++;p.med+=g;S=fresh();S.pres=p;for(let k=0;k<presCre();k++)S.cre.push(newCre());enterEra(false);eraT=0;return}
  const h=S.hero;while(h.sp>0){const o=ABIL.filter(a=>h.lvl>=a.req&&h.ab[a.k]<10&&h.ab[a.k]<h.lvl/6);if(o.length){h.ab[o[0].k]++;h.sp--;continue}const k=['str','vit','wis','agi'][h.lvl%4];h.at[k]++;h.sp--}
  if(S.ess>=evoCost()){const a=S.cre.map(c=>c.lvl).sort((a,b)=>a-b);
   R.push({era:S.era,min:+(eraT/60).toFixed(1),h:+(t/3600).toFixed(2),rate:fmt(S.rate),pop:S.cre.length,cl:a[a.length>>1],hl:S.hero.lvl,val:S.up.val,rain:S.up.rain,amu:S.hero.gear.amu,wpn:S.hero.gear.wpn,
    ko,hko,kills:S.kills-kills0,butt:buttN+'x '+(buttN?(buttSum/buttN).toFixed(0):'-')+'s',ttk:+(10*Math.pow(3.3,S.era-1)/hAtk()).toFixed(1)});
   ko=hko=buttN=buttSum=0;kills0=S.kills;eraT=0;S.ess-=evoCost();S.era++;enterEra(false);return}
  const cap=.12*evoCost();
  for(let g=0;g<30;g++){let best=null;const add=(c,f)=>{if(c<=S.ess&&c<=cap&&(!best||c<best.c))best={c,f}};
   for(const u of UPS)if(!u.cap||u.lv()<u.cap())add(u.cost(u.lv())*(u.k==='heal'||u.k==='train'?2:1),()=>{S.ess-=u.cost(u.lv());if(u.k==='cre'){const n=newCre();placeCre(n,true);S.cre.push(n)}else S.up[u.k]++});
   for(const u of BOLTUPS)if(!u.cap||S.bolt.up[u.k]<u.cap)add(u.cost(S.bolt.up[u.k])*(taps?1:3),()=>{S.ess-=u.cost(S.bolt.up[u.k]);S.bolt.up[u.k]++});
   for(const q of GEAR)add(gearCost(h.gear[q.k],q.k)*(q.k==='boot'?3:1),()=>{S.ess-=gearCost(h.gear[q.k],q.k);h.gear[q.k]++});
   if(!best)break;best.f()}};
 AU.sfx=false;
 while(t<hours*3600&&performance.now()-t0<budget){
  const g0=S.cre.map(c=>c.ghost>0),h0=hero.ko>0,bb=E.find(e=>e.butt);const ba=bb&&bb.age;
  step(D);t+=D;eraT+=D;acc+=D;sec+=D;tp+=D*taps;
  S.cre.forEach((c,i)=>{if(c.ghost>0&&!g0[i])ko++});if(hero.ko>0&&!h0)hko++;
  if(bb&&!E.includes(bb)){buttN++;buttSum+=ba}
  if(tp>=1){tp-=1;const f=E[(rnd()*E.length)|0];if(f)strike(f.x,f.y,groundAt(f.x,f.y),true);else{const[x,y]=randLand();strike(x,y,groundAt(x,y),true)}}
  if(sec>=1){sec-=1;rateHist.push(rateBucket);rateBucket=0;if(rateHist.length>60)rateHist.shift();S.rate=rateHist.reduce((a,b)=>a+b,0)/rateHist.length}
  if(acc>=4){acc=0;T=[];PT=[];act();S.log.length=0}}
 return {R,simH:+(t/3600).toFixed(2),ms:Math.round(performance.now()-t0),now:{era:S.era,min:eraT/60,E:E.length,O:O.length,ko,hko,rate:fmt(S.rate),cost:fmt(evoCost())}}};
/* ---------- entities ---------- */`);
const f='/home/claude/w/t/_bal'+process.pid+'.html';require('fs').writeFileSync(f,html);
const p=await b.newPage({viewport:{width:300,height:500}});p.on('pageerror',x=>console.log('ERR',x.message));
await p.goto('file://'+f);await p.waitForTimeout(1500);
const r=await p.evaluate(([h,t,pe])=>__sim(h,t,pe,480000),[+H,+TP,+(PE||0)]);
for(const x of r.R)console.log(Object.entries(x).map(([k,v])=>k+'='+v).join(' '));console.log(JSON.stringify({simH:r.simH,ms:r.ms,now:r.now}));
await b.close();require('fs').unlinkSync(f)})();
