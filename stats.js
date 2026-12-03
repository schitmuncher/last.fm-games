/* Interactive stats: period filter, charts, calendar, listening clock, artist race, records, compare, fan sites */
{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-GB');
const pct=(a,b)=>b?Math.round(a/b*100):0;
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DOW=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],DOWL=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
let D=null,P='all',tab='a',shown=10,cy=null,raceT=0,raceI=0,mSel=-1,overlay='';
const toast=t=>{const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2200)};
const hueOf=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h%360};

/* ---------- date helpers ---------- */
const d0=()=>Date.UTC(D.day0/10000|0,(D.day0/100|0)%100-1,D.day0%100);
const dayDate=i=>new Date(d0()+i*864e5);
const dayIdx=(y,m,d)=>Math.round((Date.UTC(y,m,d)-d0())/864e5);
const dstr=dt=>dt.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const dk2str=k=>dstr(new Date(Date.UTC(k/10000|0,(k/100|0)%100-1,k%100)));
const mk2str=k=>`${MONTHS[k%100-1]} ${k/100|0}`;
const years=()=>Object.keys(D.years).map(Number);
function yearDays(y){const a=Math.max(0,dayIdx(y,0,1)),b=Math.min(D.days.length-1,dayIdx(y,11,31));return D.days.slice(a,b+1)}

/* ---------- period chips + tiles ---------- */
function periodChips(){
  $('per').innerHTML=['all',...years()].map(v=>`<button data-v="${v}" aria-pressed="${String(v)===String(P)}">${v==='all'?'All time':v}</button>`).join('');
}
$('per').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;P=b.dataset.v==='all'?'all':+b.dataset.v;
  $('per').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));shown=10;
  if(P!=='all'){cy=P}renderPeriod()});
function tiles(){
  const Y=P==='all'?null:D.years[P],days=P==='all'?D.days:yearDays(P),on=days.filter(n=>n>0).length;
  const ms=D.mons.filter(m=>P==='all'||(m[0]/100|0)===P),bm=ms.reduce((a,b)=>b[1]>a[1]?b:a,[0,0]);
  const topA=P==='all'?D.arts[0]:Y.top[0];
  const T=[
    [fmt(Y?Y.n:D.total),'scrobbles'],
    [fmt(Y?Y.uA:D.nArt),'different artists'],
    [fmt(Y?Y.uT:D.nTrk),'different tracks'],
    [fmt(Y?Y.newA:D.nArt),P==='all'?'artists discovered':'new artists that year'],
    [fmt(Math.round((Y?Y.n:D.total)/Math.max(1,days.length))),'scrobbles a day on average'],
    [pct(on,days.length)+'%',`of days had music (${fmt(on)} of ${fmt(days.length)})`],
    [bm[0]?mk2str(bm[0]):'–',`busiest month, ${fmt(bm[1])} scrobbles`],
    [topA[0],`top artist, ${fmt(topA[1])} plays`,'a:'+topA[0]]];
  $('kpis').innerHTML=T.map(t=>`<${t[2]?'button':'div'} class="tile"${t[2]?` data-open="${esc(t[2])}"`:''}><b>${esc(t[0])}</b><span>${esc(t[1])}</span></${t[2]?'button':'div'}>`).join('');
}

/* ---------- top charts ---------- */
function chartRows(){
  const Y=P==='all'?null:D.years[P];
  if(tab==='a')return (Y?Y.top:D.arts).map(a=>({n:a[0],c:a[1],open:'a:'+a[0]}));
  if(tab==='t')return (Y?Y.trks:D.trks).map(t=>({n:t[1],s:t[0],c:t[2],open:'a:'+t[0]}));
  return (Y?(Y.albs||[]):D.albs).map(t=>({n:t[1],s:t[0],c:t[2],open:'a:'+t[0]}));
}
function chart(){
  const q=$('tq').value.trim().toLowerCase(),all=chartRows(),rows=all.map((r,i)=>({...r,i})).filter(r=>!q||(r.n+' '+(r.s||'')).toLowerCase().includes(q)),mx=all[0]?all[0].c:1;
  $('tlist').innerHTML=rows.slice(0,shown).map(r=>`<li><button data-open="${esc(r.open)}" style="--w:${(r.c/mx*100).toFixed(1)}%"><span class="r">${r.i+1}</span><span class="nm">${esc(r.n)}${r.s?`<small>${esc(r.s)}</small>`:''}</span><span class="c">${fmt(r.c)}</span></button></li>`).join('')||'<li class="hint">Nothing matches.</li>';
  $('tmore').hidden=rows.length<=shown;
}
$('ttab').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;tab=b.dataset.v;shown=10;$('ttab').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));chart()});
$('tq').addEventListener('input',chart);
$('tmore').addEventListener('click',()=>{shown+=15;chart()});

/* ---------- monthly chart ---------- */
const ms=$('msvg');
function drawMonths(){
  if(!D)return;const W=ms.clientWidth,H=ms.clientHeight,M=D.mons,n=M.length,mx=Math.max(...M.map(m=>m[1])),bw=W/n,pb=22;
  const ov=overlay&&D.tl[overlay];
  let s='';
  for(let i=0;i<n;i++){const m=M[i],h=(m[1]/mx)*(H-pb-6),inP=P==='all'||(m[0]/100|0)===P;
    s+=`<rect x="${(i*bw+bw*.12).toFixed(1)}" y="${(H-pb-h).toFixed(1)}" width="${Math.max(1,bw*.76).toFixed(1)}" height="${h.toFixed(1)}" fill="${i===mSel?'#ffd23f':'#fff6f2'}" opacity="${i===mSel?1:inP?.85:.3}"/>`}
  if(ov){const pts=ov.map((v,i)=>`${(i*bw+bw/2).toFixed(1)},${(H-pb-(v/mx)*(H-pb-6)).toFixed(1)}`).join(' ');s+=`<polyline points="${pts}" fill="none" stroke="#ffd23f" stroke-width="2.5" stroke-linejoin="round"/>`}
  const step=W<520?3:1;let lastY=0;
  M.forEach((m,i)=>{const y=m[0]/100|0;if(m[0]%100===1&&y!==lastY){lastY=y;if((y-years()[0])%step===0)s+=`<text x="${(i*bw).toFixed(1)}" y="${H-6}" fill="#fff6f2" font-size="11" font-weight="700">${W<520?"'"+String(y).slice(2):y}</text>`}});
  ms.innerHTML=s;
}
new ResizeObserver(drawMonths).observe(ms);
function monthInfo(i){
  const m=D.mons[i];mSel=i;drawMonths();
  const ov=overlay&&D.tl[overlay]?` · ${esc(overlay)}: <b>${fmt(D.tl[overlay][i])}</b>`:'';
  $('minfo').innerHTML=`<b>${mk2str(m[0])}</b>: ${fmt(m[1])} scrobbles${ov}<br>${m[2].slice(0,3).map(a=>`<button class="pill" data-open="a:${esc(a[0])}">${esc(a[0])} ${fmt(a[1])}</button>`).join(' ')}`;
}
const pick=e=>{const r=ms.getBoundingClientRect(),i=Math.max(0,Math.min(D.mons.length-1,Math.floor((e.clientX-r.left)/r.width*D.mons.length)));if(i!==mSel)monthInfo(i)};
ms.addEventListener('pointerdown',e=>{pick(e);ms.setPointerCapture(e.pointerId)});
ms.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType==='mouse')pick(e)});
$('mart').addEventListener('input',()=>{const v=$('mart').value.trim();overlay=D.tl[v]?v:'';drawMonths();if(mSel>=0)monthInfo(mSel);if(v&&!overlay&&D.arts.find(a=>a[0]===v))$('minfo').textContent=`${v} isn't in the top 100 artists, so there's no monthly line for them.`});

/* ---------- calendar ---------- */
const lvl=(n,q)=>n===0?'rgba(255,255,255,.08)':n<=q[0]?'rgba(255,210,63,.3)':n<=q[1]?'rgba(255,210,63,.55)':n<=q[2]?'rgba(255,210,63,.8)':'#ffd23f';
function quart(arr){const v=arr.filter(n=>n>0).sort((a,b)=>a-b);return v.length?[v[Math.floor(v.length*.25)],v[Math.floor(v.length*.5)],v[Math.floor(v.length*.8)]]:[1,2,3]}
function calendar(){
  const ys=years();if(cy==null)cy=ys[ys.length-1];
  $('cyear').textContent=cy;$('cprev').disabled=cy<=ys[0];$('cnext').disabled=cy>=ys[ys.length-1];
  const q=quart(yearDays(cy));let h='';
  for(let m=0;m<12;m++){
    const first=new Date(Date.UTC(cy,m,1)),lead=(first.getUTCDay()+6)%7,nd=new Date(Date.UTC(cy,m+1,0)).getUTCDate();
    let cells='';for(let i=0;i<lead;i++)cells+='<i class="x"></i>';
    for(let d=1;d<=nd;d++){const i=dayIdx(cy,m,d),n=i>=0&&i<D.days.length?D.days[i]:-1;cells+=n<0?'<i class="x"></i>':`<i data-d="${i}" style="background:${lvl(n,q)}" title="${d} ${MONTHS[m]}: ${n}"></i>`}
    h+=`<div class="calm"><b>${MONTHS[m]}</b><div class="calg">${cells}</div></div>`;
  }
  $('cal').innerHTML=h;
}
$('cal').addEventListener('click',e=>{const c=e.target.closest('i[data-d]');if(!c)return;$('cal').querySelectorAll('.on').forEach(x=>x.classList.remove('on'));c.classList.add('on');
  const i=+c.dataset.d,dt=dayDate(i),n=D.days[i],k=dt.getUTCFullYear()*10000+(dt.getUTCMonth()+1)*100+dt.getUTCDate(),big=D.big.find(b=>b[0]===k);
  $('cinfo').innerHTML=`<b>${dstr(dt)}</b>: ${n?fmt(n)+' scrobbles':'no music'}${big?`<br>One of your 10 biggest days ever. Top songs: ${big[2].map(t=>esc(t[1])+' ('+t[2]+')').join(', ')}`:''}`});
$('cprev').addEventListener('click',()=>{cy--;calendar()});$('cnext').addEventListener('click',()=>{cy++;calendar()});

/* ---------- listening clock ---------- */
function hwFor(){const out=new Array(168).fill(0);(P==='all'?years():[P]).forEach(y=>(D.years[y].hw||[]).forEach((v,i)=>out[i]+=v));return out}
function clock(){
  const hw=hwFor(),tot=hw.reduce((a,b)=>a+b,0)||1,q=quart(hw);
  $('hper').textContent=P==='all'?'All time':String(P);
  let h='<span></span>'+Array.from({length:24},(_,i)=>`<span>${i%6===0?i:''}</span>`).join('');
  for(let d=0;d<7;d++){h+=`<span>${DOW[d]}</span>`;for(let hr=0;hr<24;hr++){const v=hw[d*24+hr];h+=`<i data-c="${d*24+hr}" style="background:${lvl(v,q)}"></i>`}}
  $('hm').innerHTML=h;
  const hrs=new Array(24).fill(0),dws=new Array(7).fill(0);hw.forEach((v,i)=>{hrs[i%24]+=v;dws[i/24|0]+=v});
  const ph=hrs.indexOf(Math.max(...hrs)),pd=dws.indexOf(Math.max(...dws)),sum=(a,b)=>hrs.slice(a,b).reduce((x,y)=>x+y,0);
  $('hfacts').innerHTML=[[`${ph}:00`,'busiest hour'],[DOWL[pd]+'s','busiest day of the week'],[pct(sum(0,5),tot)+'%','after midnight, before 5am'],[pct(dws[5]+dws[6],tot)+'%','at weekends'],[pct(sum(5,12),tot)+'%','in the morning'],[pct(sum(18,24),tot)+'%','in the evening']]
    .map(t=>`<div class="tile"><b>${t[0]}</b><span>${t[1]}</span></div>`).join('');
  clock.hw=hw;clock.tot=tot;
}
$('hm').addEventListener('click',e=>{const c=e.target.closest('i[data-c]');if(!c)return;$('hm').querySelectorAll('.on').forEach(x=>x.classList.remove('on'));c.classList.add('on');
  const i=+c.dataset.c,d=i/24|0,hr=i%24,v=clock.hw[i];$('hinfo').innerHTML=`<b>${DOWL[d]}s, ${hr}:00 to ${(hr+1)%24}:00</b>: ${fmt(v)} scrobbles (${(v/clock.tot*100).toFixed(1)}% of ${P==='all'?'all time':P})`});

/* ---------- artist race ---------- */
let cum=null;
function raceSetup(){
  const names=Object.keys(D.tl),n=D.mons.length;cum=names.map(a=>{let s=0;return [a,D.tl[a].map(v=>s+=v)]});
  $('rpos').max=n-1;$('rpos').value=n-1;raceI=n-1;
  $('race').innerHTML=cum.slice(0,40).map(()=>'<div class="rb"><i></i><span></span><em></em></div>').join('');
  raceFrame(raceI);
}
function raceFrame(i){
  raceI=i;$('rpos').value=i;$('rmon').textContent=mk2str(D.mons[i][0]);
  const top=cum.map(([a,c])=>[a,c[i]]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,10),mx=top[0]?top[0][1]:1;
  const bars=[...$('race').children],used=new Map(top.map((t,r)=>[t[0],r]));
  bars.forEach(b=>{if(b.dataset.a&&!used.has(b.dataset.a)){b.style.opacity=0;b.dataset.a=''}});
  top.forEach(([a,v],r)=>{let b=bars.find(x=>x.dataset.a===a);if(!b){b=bars.find(x=>!x.dataset.a);b.dataset.a=a;b.style.transition='none';b.style.transform=`translateY(${10*34}px)`;void b.offsetWidth;b.style.transition=''}
    b.style.opacity=1;b.style.transform=`translateY(${r*34}px)`;const w=Math.max(4,v/mx*100);b.firstChild.style.width=w+'%';b.firstChild.style.background=`hsl(${hueOf(a)} 65% 55%)`;
    b.children[1].textContent=a;b.children[2].textContent=fmt(v)});
}
$('rpos').addEventListener('input',()=>{stopRace();raceFrame(+$('rpos').value)});
function stopRace(){clearInterval(raceT);raceT=0;$('rplay').textContent='Play'}
$('rplay').addEventListener('click',()=>{
  if(raceT)return stopRace();
  if(raceI>=D.mons.length-1)raceI=0;$('rplay').textContent='Pause';
  raceT=setInterval(()=>{if(raceI>=D.mons.length-1)return stopRace();raceFrame(raceI+1)},matchMedia('(prefers-reduced-motion:reduce)').matches?500:260);
});

/* ---------- records ---------- */
function records(){
  const days=D.days;let best=[0,0,0],cur=0,gap=[0,0,0],g=0;
  days.forEach((n,i)=>{if(n>0){cur++;if(cur>best[0])best=[cur,i-cur+1,i];g=0}else{g++;cur=0;if(g>gap[0])gap=[g,i-g+1,i]}});
  const ds=i=>dayDate(i).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const loyal=D.arts.slice(0,150).map(a=>[a,Object.keys(a[5]).length]).sort((x,y)=>y[1]-x[1]||y[0][1]-x[0][1])[0];
  const wonder=D.arts.filter(a=>a[1]>=40&&a[6]&&a[6][1]).map(a=>[a,a[6][1]/a[1]]).sort((x,y)=>y[1]-x[1])[0];
  const ys=years(),disc=ys.reduce((a,y)=>D.years[y].newA>D.years[a].newA?y:a,ys[0]),varied=ys.reduce((a,y)=>D.years[y].uA>D.years[a].uA?y:a,ys[0]);
  const bm=D.mons.reduce((a,b)=>b[1]>a[1]?b:a),big=D.big[0],ob=D.obs[0],fr=D.firstRec;
  const R=[
    ['Longest streak',`${fmt(best[0])} days in a row`,`${ds(best[1])} to ${ds(best[2])}`],
    ['Biggest day',`${fmt(big[1])} scrobbles`,`${dk2str(big[0])}. Top song: ${big[2][0][1]} by ${big[2][0][0]}`,'a:'+big[2][0][0]],
    ['Obsession',`${ob[2]} × ${ob[3]}`,`${ob[1]}, played ${ob[3]} times on ${dk2str(ob[0])}`,'a:'+ob[1]],
    ['Best month ever',mk2str(bm[0]),`${fmt(bm[1])} scrobbles. Top artist: ${bm[2][0][0]}`,'a:'+bm[2][0][0]],
    ['Most loyal artist',loyal[0][0],`played in ${loyal[1]} different years`,'a:'+loyal[0][0]],
    wonder&&['One-song wonder',wonder[0][0],`${Math.round(wonder[1]*100)}% of their ${fmt(wonder[0][1])} plays are “${wonder[0][6][0]}”`,'a:'+wonder[0][0]],
    ['Biggest year for discovery',String(disc),`${fmt(D.years[disc].newA)} new artists, led by ${D.years[disc].disc[0][0]}`,'a:'+D.years[disc].disc[0][0]],
    ['Most varied year',String(varied),`${fmt(D.years[varied].uA)} different artists`],
    ['Longest break',`${fmt(gap[0])} days`,gap[0]?`${ds(gap[1])} to ${ds(gap[2])} with no scrobbles`:'never missed a day'],
    fr&&['First ever scrobble',fr[1]||'(untitled)',`${fr[0]}, ${new Date(fr[2]*1000).toLocaleString('en-GB',{dateStyle:'long',timeStyle:'short'})}`,'a:'+fr[0]],
  ].filter(Boolean);
  $('recs').innerHTML=R.map(r=>`<${r[3]?'button':'div'} class="rec2"${r[3]?` data-open="${esc(r[3])}"`:''}><small>${esc(r[0])}</small><b>${esc(r[1])}</b><span>${esc(r[2])}</span></${r[3]?'button':'div'}>`).join('');
}

/* ---------- compare years ---------- */
function compareSetup(){const ys=years(),o=ys.map(y=>`<option>${y}</option>`).join('');$('cya').innerHTML=o;$('cyb').innerHTML=o;$('cya').value=ys[Math.max(0,ys.length-3)];$('cyb').value=ys[ys.length-1];compare()}
function compare(){
  const a=+$('cya').value,b=+$('cyb').value,A=D.years[a],B=D.years[b];
  const row=(l,x,y)=>`<div class="l">${x}</div><div class="m">${l}</div><div class="rr">${y}</div>`;
  const sa=new Set(A.top.map(t=>t[0])),sb=new Set(B.top.map(t=>t[0])),both=[...sa].filter(x=>sb.has(x)),uni=new Set([...sa,...sb]).size;
  const pills=arr=>arr.slice(0,8).map(x=>`<button class="pill" data-open="a:${esc(x)}">${esc(x)}</button>`).join('')||'<span class="hint">None</span>';
  $('cmp').innerHTML=`<div class="cmpg">${row('',`<span style="color:var(--acc)">${a}</span>`,`<span style="color:var(--acc)">${b}</span>`)}${row('scrobbles',fmt(A.n),fmt(B.n))}${row('artists',fmt(A.uA),fmt(B.uA))}${row('new artists',fmt(A.newA),fmt(B.newA))}${row('top artist',esc(A.top[0][0]),esc(B.top[0][0]))}${row('top song',esc((A.trks[0]||['',''])[1]),esc((B.trks[0]||['',''])[1]))}</div>
    <p style="margin:14px 0 4px"><b>${pct(both.length,uni)}% taste overlap</b> in the top 30 artists.</p>
    <div class="sgrp"><b>In both years</b><div class="pills">${pills(both)}</div></div>
    <div class="sgrp"><b>Only ${a}</b><div class="pills">${pills([...sa].filter(x=>!sb.has(x)))}</div></div>
    <div class="sgrp"><b>Only ${b}</b><div class="pills">${pills([...sb].filter(x=>!sa.has(x)))}</div></div>`;
}
$('cya').addEventListener('change',compare);$('cyb').addEventListener('change',compare);

/* ---------- artist detail sheet ---------- */
function openArtist(name){
  const a=D.arts.find(x=>x[0]===name),rank=D.arts.indexOf(a)+1;
  const tracks=(D.deep[name]||D.trks.filter(t=>t[0]===name).map(t=>[t[1],t[2]])).slice(0,10),albs=D.albs.filter(x=>x[0]===name).slice(0,6);
  const lf='https://www.last.fm/music/'+encodeURIComponent(name).replace(/%20/g,'+');
  let h=`<h2 id="shn" style="padding-right:50px">${esc(name)}</h2>`;
  if(!a){h+=`<p>Not in the top 300 artists, so there's no detail for them. <a href="${lf}" target="_blank" rel="noopener" style="color:var(--acc)">Open on last.fm</a></p>`;$('shb').innerHTML=h;$('sheet').showModal();return}
  const yc=a[5],ys=years(),mx=Math.max(...ys.map(y=>yc[y]||0));
  h+=`<div class="tiles">${[[fmt(a[1]),'plays'],['#'+rank,'all-time rank'],[a[2],'first heard'],[String(a[4]),'peak year'],[Object.keys(yc).length+' yrs','years played'],[(a[1]/D.total*100).toFixed(1)+'%','of all scrobbles']].map(t=>`<div class="tile"><b>${esc(t[0])}</b><span>${t[1]}</span></div>`).join('')}</div>`;
  h+=`<h3 style="margin:16px 0 8px">Plays by year</h3><div class="yrb">${ys.map(y=>`<div class="yr"><span>${y}</span><div><small>${fmt(yc[y]||0)}</small><i style="width:${((yc[y]||0)/mx*100).toFixed(1)}%;background:var(--acc)"></i></div></div>`).join('')}</div>`;
  if(D.tl[name]){const tl=D.tl[name],m=Math.max(...tl),pk=tl.indexOf(m);h+=`<p class="hint">Best month: <b>${mk2str(D.mons[pk][0])}</b> with ${fmt(m)} plays.</p>`}
  if(tracks.length)h+=`<h3 style="margin:16px 0 8px">Top songs</h3><ol class="tl">${tracks.map((t,i)=>`<li><button style="--w:${(t[1]/tracks[0][1]*100).toFixed(1)}%;cursor:default"><span class="r">${i+1}</span><span class="nm">${esc(t[0])}</span><span class="c">${fmt(t[1])}</span></button></li>`).join('')}</ol>`;
  if(albs.length)h+=`<h3 style="margin:16px 0 8px">Albums</h3><div class="pills">${albs.map(x=>`<span class="pill" style="cursor:default">${esc(x[1])} · ${fmt(x[2])}</span>`).join('')}</div>`;
  h+=`<div class="row" style="margin-top:18px"><a class="btn" href="${lf}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;text-decoration:none">Open on last.fm</a>${albs.length>=3?'<button class="btn ghost" id="shwall">Make a wallpaper</button>':''}<button class="btn ghost" id="shover">Show on month chart</button></div>`;
  $('shb').innerHTML=h;$('sheet').showModal();
  const w=$('shwall');if(w)w.onclick=()=>{$('sheet').close();location.hash='#wallpaper';setTimeout(()=>{const s=$('wsrc'),v='a'+name;if([...s.options].some(o=>o.value===v)){s.value=v;s.dispatchEvent(new Event('change'))}},250)};
  $('shover').onclick=()=>{$('sheet').close();$('mart').value=name;$('mart').dispatchEvent(new Event('input'));$('msvg').scrollIntoView({block:'center',behavior:'smooth'})};
}
$('shx').addEventListener('click',()=>$('sheet').close());
$('sheet').addEventListener('click',e=>{if(e.target===$('sheet'))$('sheet').close()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-open]');if(!b||!D||$('v-stats').hidden)return;const v=b.dataset.open;if(v.startsWith('a:'))openArtist(v.slice(2))});

/* ---------- other last.fm sites ---------- */
const LF='https://www.last.fm/user/';
const SITES=[
  ['On last.fm itself',[
    ['Your profile','Recent tracks, top charts and loved songs',u=>LF+u],
    ['Library','Every artist, album and track you have scrobbled',u=>LF+u+'/library'],
    ['Listening report','Year in review with your listening fingerprint',u=>LF+u+'/listening-report/year'],
    ['Bubbles (last.fm labs)','Top artists as bubbles, compare with friends','https://www.last.fm/labs/bubbles'],
  ]],
  ['Collages',[
    ['Tapmusic','The classic weekly 3×3 to 5×5 album grid','https://www.tapmusic.net/'],
    ['SongStitch','Fast, customisable collages of albums, artists or tracks','https://songstitch.art/'],
    ['Musicorum','Collages with themes, grid sizes and time periods','https://www.musicorumapp.com/generate'],
    ['Topsters 3','Make a chart grid up to 10×10','https://topsters.org/'],
    ['Riffology','Collages that find art from several sources','https://lastfm.riffology.co'],
  ]],
  ['Stats and charts',[
    ['Lastfmstats','Streaks, lists, charts and custom date ranges','https://lastfmstats.com/'],
    ['Nicholast.fm','Monthly and yearly top stats plus recommendations','https://nicholast.fm/'],
    ['ShikakaStats','Graphs, collages and listening games','https://stats.shikaka.net'],
    ['LastWave','Your history as a colourful wave graph','https://savas.ca/lastwave/'],
    ['Eras','Splits your history into album, artist and genre eras','https://eras.matranc.com/'],
    ['explr.fm','A world map of where your artists come from','https://mold.github.io/explr/'],
    ['Scatter.FM','Every scrobble on a scatter chart','https://scatterfm.markhansen.co.nz/'],
  ]],
  ['Taste',[
    ['Mainstream factor','How mainstream is your taste?','https://mainstream.ghan.nl/'],
    ['Iceberg chart','Your artists sorted from famous to obscure','https://lastfm-iceberg.dawdle.space/'],
    ['Taste overlap','Compare your taste with a friend','https://7x11x13.xyz/last-fm-overlap/'],
    ['Music Taste Atlas','Your artists mapped by country and genre','https://music-taste-atlas.vercel.app/'],
    ['Tag cloud','A word cloud of the genres you play','https://tagcloud.joshuarainbow.co.uk/'],
  ]],
  ['Handy',[
    ['Export your scrobbles','Get a CSV like the one this game uses','https://lastfm.ghan.nl/export/'],
    ['Descent Live!','A stylish now-playing screen','https://descent.live/now'],
  ]],
];
function sites(){
  const u=$('fsu').value.trim();
  $('sites').innerHTML=SITES.map(([g,list])=>`<div class="sgrp"><b>${g}</b>${list.map(([n,d,url],i)=>{const direct=typeof url==='function',href=direct?(u?url(encodeURIComponent(u)):'https://www.last.fm/'):url;
    return `<a class="site" href="${esc(href)}" target="_blank" rel="noopener" data-copy="${direct?'':'1'}"><div><b>${esc(n)}</b><span>${esc(d)}</span></div><em class="${direct?'':'cp'}">${direct?'Open':'Copy & open'}</em></a>`}).join('')}</div>`).join('');
}
$('fsu').addEventListener('input',()=>{sites();try{localStorage.setItem('ss-fsu',$('fsu').value.trim())}catch(e){}});
$('sites').addEventListener('click',e=>{const a=e.target.closest('a.site');if(!a||!a.dataset.copy)return;const u=$('fsu').value.trim();if(!u)return;
  try{navigator.clipboard.writeText(u).then(()=>toast(`Copied “${u}”. Paste it on the site.`),()=>{})}catch(err){}});

/* ---------- wiring ---------- */
function renderPeriod(){tiles();chart();clock();drawMonths();if(mSel>=0)monthInfo(mSel);calendar()}
function setup(d){
  D=d;P='all';cy=null;mSel=-1;overlay='';$('mart').value='';$('minfo').textContent='Tap a month to see what you were playing.';
  const span=new Date(D.hi*1000).getFullYear()-new Date(D.lo*1000).getFullYear()+1;
  $('sh').textContent=`${fmt(D.total)} scrobbles over ${span} year${span>1?'s':''}`;
  $('alist').innerHTML=Object.keys(D.tl).map(a=>`<option value="${esc(a)}">`).join('');
  let saved='';try{saved=localStorage.getItem('ss-fsu')||''}catch(e){}
  $('fsu').value=D.user!=='You'&&!/\s/.test(D.user)?D.user:saved;
  periodChips();renderPeriod();records();compareSetup();raceSetup();sites();
  const dd=u=>new Date(u*1000).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
  $('note').textContent=`From ${D.user}'s scrobbles, ${dd(D.lo)} to ${dd(D.hi)}, in ${D.tz||'local'} time. Remaster and version tags are trimmed so plays of the same song count together.`;
}
addEventListener('scrobbles',e=>setup(e.detail));
if(window.Scrobbles&&Scrobbles.get())setup(Scrobbles.get());
addEventListener('view',e=>{if(e.detail==='stats')requestAnimationFrame(drawMonths);else stopRace()});
}
