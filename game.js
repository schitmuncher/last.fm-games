/* Scrobble Showdown: game modes, stats, loading and app shell */
{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-GB');
const rnd=a=>a[Math.floor(Math.random()*a.length)];
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const S=Object.assign({speed:1,sound:true,buzz:true,hlA:true,hlT:true,hlB:true,rounds:5},(()=>{try{return JSON.parse(localStorage.getItem('ss-settings')||'{}')}catch(e){return {}}})());
const saveS=()=>{try{localStorage.setItem('ss-settings',JSON.stringify(S))}catch(e){}};
const buzz=p=>{if(S.buzz)try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
let AC=null;
function tone(kind){ // tiny synth blips, no sound files
  if(!S.sound)return;
  try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();
    const seq={ok:[[660,.07],[990,.11]],bad:[[180,.22]],zero:[[523,.07],[659,.07],[784,.07],[1047,.16]],end:[[392,.12],[330,.12],[262,.24]]}[kind];
    let t=AC.currentTime;for(const [f,d] of seq){const o=AC.createOscillator(),v=AC.createGain();o.type=kind==='bad'?'sawtooth':'triangle';o.frequency.value=f;
      v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.18,t+.01);v.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(v).connect(AC.destination);o.start(t);o.stop(t+d+.02);t+=d*.9}
  }catch(e){}
}
const NAMES={hl:'Higher or lower',time:'Time attack',pointless:'Pointless',quiz:'Year detective',first:'First contact'};
let D=null,BASE=null,YEARS=[],pool=[],mode='hl',streak=0,cur=null,timer=0,share='',pr=null,ta=null,taTick=0;
const key=k=>'ss-'+(D?D.user:'')+'-'+k;
const store={get(k){try{const v=localStorage.getItem(key(k));return v==null?null:+v}catch(e){return null}},set(k,v){try{localStorage.setItem(key(k),v)}catch(e){}}};
const mine=()=>D.user==='Samdiddysam';

function setData(d){
  D=d;YEARS=Object.keys(D.years).map(Number);
  buildPool();
  $('sub').textContent=`How well do you know ${mine()?'your own':D.user+"'s"} last.fm? Every question comes from ${fmt(D.total)} real scrobbles.`;
  stats();restart();
  window.dispatchEvent(new CustomEvent('scrobbles',{detail:D}));
}
window.Scrobbles={get:()=>D};
function buildPool(){
  const A=D.arts.map(a=>({kind:'Artist',t:a[0],a:'',n:a[1]})),T=D.trks.map(t=>({kind:'Track',t:t[1],a:t[0],n:t[2]})),B=D.albs.slice(0,150).map(t=>({kind:'Album',t:t[1],a:t[0],n:t[2]}));
  pool=[...(S.hlA?A:[]),...(S.hlT?T:[]),...(S.hlB?B:[])];if(pool.length<10)pool=[...A,...T,...B];
}

/* ---------- question builders ---------- */
function pairHL(){
  const lvl=mode==='time'&&ta?ta.score:streak,maxR=Math.max(1.15,3-lvl*.15);
  for(let i=0;i<400;i++){const x=rnd(pool),y=rnd(pool);if(x===y||x.n===y.n||x.t===y.t)continue;const r=Math.max(x.n,y.n)/Math.min(x.n,y.n);if(r<=maxR&&r>1.03)return [x,y]}
  return [pool[0],pool[5]];
}
const card=(o,i,rev)=>`<button class="opt" data-i="${i}"><span class="k">${esc(o.kind)}</span><span class="t">${esc(o.t)}</span>${o.a?`<span class="a">${esc(o.a)}</span>`:''}<span class="n">${esc(rev)}</span></button>`;
function newHL(){
  const [x,y]=pairHL();cur={ans:x.n>y.n?0:1};
  $('q').textContent='Which has more scrobbles?';
  $('board').innerHTML=`<div class="duel">${card(x,0,fmt(x.n)+' plays')}<div class="vs">VS</div>${card(y,1,fmt(y.n)+' plays')}</div>`;
}
function newFirst(){
  let x,y;for(let i=0;i<300;i++){x=rnd(D.arts);y=rnd(D.arts);if(x!==y&&Math.abs(x[3]-y[3])>86400*45)break}
  cur={ans:x[3]<y[3]?0:1};
  $('q').textContent='Which artist was scrobbled first?';
  const c=(a,i)=>card({kind:fmt(a[1])+' plays all time',t:a[0]},i,'First: '+a[2]);
  $('board').innerHTML=`<div class="duel">${c(x,0)}<div class="vs">VS</div>${c(y,1)}</div>`;
}
function newQuiz(){
  const types=['top','top','peak'];if(Object.keys(D.deep).length)types.push('song');
  const type=rnd(types);let q,opts,ans,reveal;
  if(type==='top'){
    const y=rnd(YEARS.filter(v=>D.years[v].top.length>=4)),top=D.years[y].top,right=top[0][0];
    opts=shuf([right,...shuf(top.slice(1,8).map(t=>t[0])).slice(0,3)]);ans=opts.indexOf(right);
    q=`Who was the number one artist of ${y}?`;reveal=`${y}: `+top.slice(0,3).map((t,i)=>`${i+1}. ${t[0]} (${fmt(t[1])})`).join(', ');
  }else if(type==='peak'){
    const a=rnd(D.arts.slice(0,150));opts=shuf([a[4],...shuf(YEARS.filter(v=>v!==a[4])).slice(0,3)]).map(String);ans=opts.indexOf(String(a[4]));
    q=`In which year was ${a[0]} played the most?`;reveal=`${a[0]} peaked in ${a[4]} with ${fmt(a[5][a[4]])} plays.`;
  }else{
    const art=rnd(Object.keys(D.deep)),list=D.deep[art],right=list[0][0];
    opts=shuf([right,...shuf(list.slice(1,8).map(t=>t[0])).slice(0,3)]);ans=opts.indexOf(right);
    q=`What's the most played ${art} song?`;reveal=list.slice(0,3).map((t,i)=>`${i+1}. ${t[0]} (${fmt(t[1])})`).join(', ');
  }
  cur={ans,reveal};$('q').textContent=q;
  $('board').innerHTML=`<div class="grid4">${opts.map((o,i)=>`<button class="opt" data-i="${i}"><span class="t">${esc(o)}</span></button>`).join('')}</div>`;
}
/* Pointless: pick a correct answer with as few plays as possible; 100 = most played, the trap = 100 */
const spread=l=>{const n=l.length,seg=[[0,Math.min(3,n)],[3,Math.ceil(n/3)],[Math.ceil(n/3),Math.ceil(2*n/3)],[Math.ceil(2*n/3),n]];const out=new Set();
  for(const [a,b] of seg){for(let k=0;k<20;k++){const i=a+Math.floor(Math.random()*Math.max(1,b-a));if(i<n&&!out.has(i)){out.add(i);break}}}
  for(let i=0;out.size<4&&i<n;i++)out.add(i);return [...out].map(i=>l[i])};
function newPointless(){
  const cats=[];
  if(Object.keys(D.deep).length)cats.push('track','track');
  const yrs=YEARS.filter(y=>D.years[y].top.length>=12);if(yrs.length)cats.push('year','year');
  const byFirst={};D.arts.forEach(a=>{const y=new Date(a[3]*1000).getUTCFullYear();(byFirst[y]=byFirst[y]||[]).push(a)});
  const fy=Object.keys(byFirst).filter(y=>byFirst[y].length>=6);if(fy.length)cats.push('first');
  const c=rnd(cats);let title,opts,decoy=null;
  if(c==='track'){
    const art=rnd(Object.keys(D.deep)),l=D.deep[art],max=l[0][1],names=new Set(l.map(t=>t[0]));
    title=`${art} songs played`;opts=spread(l).map(t=>({t:t[0],n:t[1],s:Math.round(t[1]/max*100)}));
    const d=rnd(D.trks.filter(t=>t[0]!==art&&!names.has(t[1])));if(d)decoy={t:d[1],why:`by ${d[0]}`};
  }else if(c==='year'){
    const y=rnd(yrs),top=D.years[y].top,max=top[0][1];
    title=`Artists played in ${y}`;opts=spread(top).map(t=>({t:t[0],n:t[1],s:Math.round(t[1]/max*100)}));
    const d=rnd(D.arts.filter(a=>!a[5][y]));if(d)decoy={t:d[0],why:`no plays in ${y}`};
  }else{
    const y=rnd(fy),g=byFirst[y].slice().sort((a,b)=>b[1]-a[1]),max=g[0][1];
    title=`Artists first heard in ${y}`;opts=spread(g).map(a=>({t:a[0],n:a[1],s:Math.round(a[1]/max*100)}));
    const d=rnd(D.arts.filter(a=>new Date(a[3]*1000).getUTCFullYear()!=y));if(d)decoy={t:d[0],why:`first heard ${d[2]}`};
  }
  if(decoy)opts.push({t:decoy.t,decoy:true,why:decoy.why,s:100});
  opts=shuf(opts);cur={opts,title};
  $('q').innerHTML=`Round ${pr.round+1} of ${S.rounds}: <span style="color:var(--acc)">${esc(title)}</span>. Pick one with as few plays as you dare.`;
  $('board').innerHTML=`<div class="plist">${opts.map((o,i)=>`<button class="pt" data-i="${i}"><span>${esc(o.t)}</span><em>${o.decoy?'✕ 100':o.s}</em></button>`).join('')}</div>`;
}

/* ---------- flow ---------- */
function label(){
  const p=mode==='pointless',tm=mode==='time',v=String(p?pr.total:tm?(ta?ta.score:0):streak);
  $('labk').textContent=p?'points':tm?'score':'streak';$('streak').textContent=v;$('streak').style.fontSize=v.length>2?'clamp(15px,4vw,30px)':'';
  const b=store.get(mode);
  $('best').textContent=p?(b==null?`Lowest ${S.rounds}-round total so far: none yet. Lower is better.`:`Lowest total so far: ${b}. Lower is better.`):tm?`Best time attack score: ${b||0}. Wrong answers cost 5 seconds.`:`Best streak in ${NAMES[mode]}: ${b||0}`;
}
function keepInView(){ // on phones, bring the new question back into view
  const r=$('q').getBoundingClientRect();
  if(r.top<0||r.top>innerHeight*.45)$('q').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
}
function next(){
  clearTimeout(timer);timer=0;$('timer').classList.remove('on');$('msg').textContent='';$('over').innerHTML='';
  ({hl:newHL,time:newHL,quiz:newQuiz,first:newFirst,pointless:newPointless})[mode]();
  if(mode==='time')$('q').innerHTML=`Which has more scrobbles? <span class="clockp" id="tclock">${Math.max(0,Math.ceil((ta.end-Date.now())/1000))}s</span>`;
  label();
  if(!$('v-play').hidden)keepInView();
}
function restart(){
  streak=0;pr={round:0,total:0,log:[]};clearInterval(taTick);ta=null;
  if(mode==='time'){ta={end:Date.now()+60000,score:0};taTick=setInterval(()=>{
    const s=Math.max(0,Math.ceil((ta.end-Date.now())/1000)),c=$('tclock');if(c){c.textContent=s+'s';c.classList.toggle('low',s<=10)}
    if(s<=0)timeUp()},200)}
  next();
}
function timeUp(){
  clearInterval(taTick);clearTimeout(timer);timer=0;$('timer').classList.remove('on');
  $('board').querySelectorAll('.opt').forEach(b=>b.disabled=true);
  const sc=ta.score,b=store.get('time')||0;if(sc>b)store.set('time',sc);tone('end');buzz([80,60,80]);label();
  gameOver(`Time's up: ${sc} right${sc>b&&sc>0?' (new best)':''}`,`I got ${sc} right in 60 seconds of Time attack on Scrobble Showdown (${D.user}'s ${fmt(D.total)} scrobbles).`);
}
function auto(ms){
  if(mode!=='time'){
    if(!S.speed){cur.skip=false;$('over').innerHTML='<div class="row" style="margin-top:12px"><button class="btn" id="nextq">Next</button></div>';$('nextq').onclick=next;return}
    ms=Math.round(ms*S.speed);
  }
  const t=$('timer');t.classList.remove('on');void t.offsetWidth;t.style.setProperty('--d',ms+'ms');t.classList.add('on');
  timer=setTimeout(next,ms);cur.skip=true;
}
function gameOver(title,line){
  share=line;
  $('over').innerHTML=`<div class="over"><b>${esc(title)}</b><div class="row"><button class="btn" id="again">Play again</button><button class="btn ghost" id="copy">Share score</button></div></div>`;
  $('again').onclick=restart;
  $('copy').onclick=async()=>{
    try{if(navigator.share){await navigator.share({text:share,url:location.origin+location.pathname});return}}catch(e){if(e.name==='AbortError')return}
    try{await navigator.clipboard.writeText(share);$('copy').textContent='Copied'}catch(e){$('copy').textContent='Copy blocked'}
  };
  $('over').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function pick(i){
  if(mode==='pointless')return pickP(i);
  const btns=[...$('board').querySelectorAll('.opt')];btns.forEach(b=>{b.disabled=true;b.classList.add('show')});
  const ok=i===cur.ans;btns[cur.ans].classList.add('right');if(!ok)btns[i].classList.add('wrong');
  if(mode==='time'){
    if(ok){ta.score++;tone('ok');buzz(20);$('msg').textContent='+1';auto(450)}
    else{ta.end-=5000;tone('bad');buzz([60,50,60]);$('msg').textContent='−5 seconds';auto(900)}
    label();return;
  }
  if(ok){tone('ok');streak++;buzz(25);if(streak>(store.get(mode)||0))store.set(mode,streak);
    $('msg').textContent=cur.reveal||rnd(['Spot on.','Nailed it.','Correct.','Your ears don’t lie.']);label();auto(cur.reveal?2600:1300);
  }else{const s=streak;streak=0;buzz([60,50,60]);tone('bad');label();$('msg').textContent=cur.reveal||'';
    gameOver(`Game over: streak of ${s}`,`I got a streak of ${s} in ${NAMES[mode]} on Scrobble Showdown (${D.user}'s ${fmt(D.total)} scrobbles).`);}
}
function pickP(i){
  const btns=[...$('board').querySelectorAll('.pt')];
  btns.forEach((b,j)=>{const o=cur.opts[j];b.disabled=true;b.classList.add('show');if(o.decoy)b.classList.add('decoy');b.style.setProperty('--w',(o.decoy?100:Math.max(o.s,1))+'%')});
  btns[i].classList.add('mine');
  const o=cur.opts[i];pr.total+=o.s;pr.round++;pr.log.push(o.s);tone(o.decoy?'bad':o.s===0?'zero':'ok');buzz(o.decoy?[60,50,60]:o.s===0?[20,40,20,40,20]:25);
  const d=cur.opts.find(x=>x.decoy);
  $('msg').innerHTML=(o.decoy?`Wrong answer: ${esc(o.t)} isn't on the list (${esc(o.why)}). 100 points.`
    :o.s===0?`<span class="stick">Pointless!</span> ${esc(o.t)}: just ${fmt(o.n)} play${o.n===1?'':'s'}.`
    :`${esc(o.t)}: ${fmt(o.n)} play${o.n===1?'':'s'}, ${o.s} point${o.s===1?'':'s'}.`)+(d&&!o.decoy?` The trap was ${esc(d.t)} (${esc(d.why)}).`:'');
  label();
  if(pr.round<S.rounds)return auto(3200);
  const b=store.get('pointless'),rec=S.rounds===5&&(b==null||pr.total<b);if(rec)store.set('pointless',pr.total);label();
  tone('end');gameOver(`Final score: ${pr.total}${rec?' (new best)':''}`,`I scored ${pr.total} on Pointless in Scrobble Showdown (${pr.log.join(' + ')}). Lower is better. Built from ${D.user}'s ${fmt(D.total)} scrobbles.`);
}
$('board').addEventListener('click',e=>{
  const b=e.target.closest('.opt,.pt');
  if(b&&!b.disabled)return pick(+b.dataset.i);
  if(cur&&cur.skip&&timer)next();
});
document.querySelectorAll('.chips button').forEach(b=>b.addEventListener('click',()=>{
  mode=b.dataset.m;document.querySelectorAll('.chips button').forEach(x=>x.setAttribute('aria-pressed',x===b));
  b.scrollIntoView({inline:'nearest',block:'nearest'});restart();
}));
document.addEventListener('keydown',e=>{
  if($('v-play').hidden||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
  const n=parseInt(e.key,10);const bs=$('board').querySelectorAll('.opt,.pt');
  if(n>=1&&n<=bs.length&&!bs[n-1].disabled){pick(n-1);return}
  if((e.key===' '||e.key==='Enter')&&cur&&cur.skip&&timer){e.preventDefault();next()}
});

/* ---------- stats ---------- */
function stats(){
  const span=new Date(D.hi*1000).getUTCFullYear()-new Date(D.lo*1000).getUTCFullYear()+1;
  $('sh').textContent=`${fmt(D.total)} scrobbles over ${span} year${span>1?'s':''}`;
  $('kpis').innerHTML=[[fmt(D.nArt),'different artists'],[fmt(D.nTrk),'different tracks'],[D.arts[0][0],`most played artist, ${fmt(D.arts[0][1])} plays`]].map(k=>`<div class="kpi"><b>${esc(k[0])}</b><span>${esc(k[1])}</span></div>`).join('');
  const mx=Math.max(...YEARS.map(y=>D.years[y].n));
  $('yrs').innerHTML=YEARS.map(y=>{const v=D.years[y];return `<div class="yr"><span>${y}</span><div><small>${esc(fmt(v.n)+' · '+v.top[0][0])}</small><i style="width:${(v.n/mx*100).toFixed(1)}%"></i></div></div>`}).join('');
  const d=u=>new Date(u*1000).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  $('note').textContent=`Plays per year and that year's top artist, from ${D.user}'s scrobbles, ${d(D.lo)} to ${d(D.hi)}. Remaster and version tags are trimmed so plays of the same song count together.`;
}

/* ---------- loading another library ---------- */
const loaded=d=>{setData(d);$('reset').hidden=false;location.hash='#play'};
$('file').addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;
  $('lstat').textContent=`Reading ${f.name}…`;
  const m=f.name.match(/recenttracks-(.+?)-\d+\.csv$/i);const user=m?m[1]:f.name.replace(/\.csv$/i,'');
  f.text().then(txt=>{$('lstat').textContent=`Crunching ${fmt(Math.round(f.size/1024))} KB…`;
    setTimeout(()=>{try{const d=Agg.fromCSV(txt,user);$('lstat').textContent=`Loaded ${fmt(d.total)} scrobbles for ${d.user}.`;loaded(d)}
      catch(err){$('lstat').textContent='Could not read that file: '+err.message}},30)});
});
$('reset').addEventListener('click',()=>{setData(BASE);$('reset').hidden=true;$('lstat').textContent='';$('file').value='';try{$('ustat').textContent=''}catch(e){}});

/* live last.fm lookup: only offered when a key is set in config.js (last.fm keys now need a Pro account) */
const KEY=(window.LASTFM_API_KEY||'').trim();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const arr=x=>Array.isArray(x)?x:(x?[x]:[]);
if(KEY)$('uform').hidden=false;
async function loadUser(name,maxPages){
  const base=`https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&format=json&limit=200&user=${encodeURIComponent(name)}&api_key=${encodeURIComponent(KEY)}&page=`;
  const get=async p=>{
    for(let t=0;t<4;t++){
      let r;try{r=await fetch(base+p)}catch(e){throw new Error('Could not reach last.fm.')}
      const j=await r.json().catch(()=>({}));
      if(r.ok&&!j.error)return j.recenttracks;
      if(r.status===429||r.status>=500||j.error===29||j.error===8){await sleep(1500*(t+1));continue}
      throw new Error(j.message||('last.fm said '+r.status));
    }
    throw new Error('last.fm is busy. Try again in a minute.');
  };
  $('ustat').textContent='Asking last.fm…';
  const f=await get(1),at=f['@attr']||{};
  const total=Math.min(+at.totalPages||1,maxPages),pages=[arr(f.track)];let done=1,nextP=2;
  const tick=()=>$('ustat').textContent=`Fetched ${fmt(Math.min(done*200,+at.total||0))} scrobbles…`;tick();
  const worker=async()=>{while(nextP<=total){const p=nextP++;pages[p-1]=arr((await get(p)).track);done++;tick()}};
  await Promise.all([worker(),worker(),worker(),worker()]);
  return Agg.fromAPI(pages,at.user||name);
}
$('uform').addEventListener('submit',async e=>{
  e.preventDefault();const name=$('uname').value.trim();if(!name)return;
  try{const d=await loadUser(name,+$('ulim').value);$('ustat').textContent=`Loaded ${fmt(d.total)} scrobbles for ${d.user}.`;loaded(d)}
  catch(err){$('ustat').textContent=err.message}
});

/* ---------- settings ---------- */
function settingsUI(){
  const set=(id,v)=>$(id).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v==String(v)));
  set('sspeed',S.speed);set('srounds',S.rounds);
  $('ssound').checked=S.sound;$('sbuzz').checked=S.buzz;$('shlA').checked=S.hlA;$('shlT').checked=S.hlT;$('shlB').checked=S.hlB;
}
['sspeed','srounds'].forEach(id=>$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S[id==='sspeed'?'speed':'rounds']=+b.dataset.v;saveS();settingsUI();if(id==='srounds'&&mode==='pointless')restart()}));
[['ssound','sound'],['sbuzz','buzz'],['shlA','hlA'],['shlT','hlT'],['shlB','hlB']].forEach(([id,k])=>$(id).addEventListener('change',()=>{S[k]=$(id).checked;saveS();if(k.startsWith('hl')&&D){buildPool();if(mode==='hl'||mode==='time')restart()}if(k==='sound'&&S.sound)tone('ok')}));
settingsUI();

/* ---------- views (bottom tab bar) ---------- */
const VIEWS=['play','wallpaper','stats'];
function route(){
  const v=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'play';
  VIEWS.forEach(n=>$('v-'+n).hidden=n!==v);
  document.querySelectorAll('.nav a').forEach(a=>a.dataset.v===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  window.scrollTo(0,0);
  window.dispatchEvent(new CustomEvent('view',{detail:v}));
}
addEventListener('hashchange',route);

/* ---------- install as an app ---------- */
let deferred=null;
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
if(standalone)$('appcard').hidden=true;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e});
addEventListener('appinstalled',()=>{$('appcard').hidden=true});
$('install').addEventListener('click',async()=>{
  if(deferred){deferred.prompt();try{await deferred.userChoice}catch(e){}deferred=null}
  else $('ihelp').hidden=!$('ihelp').hidden;
});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});

route();
const qUser=new URLSearchParams(location.search).get('user');
fetch('data.json').then(r=>r.json()).then(d=>{BASE=d;setData(d);if(qUser&&KEY){$('uname').value=qUser;$('uform').requestSubmit()}})
  .catch(()=>{$('sub').textContent='Could not load the scrobble data. Try reloading the page.'});
}
