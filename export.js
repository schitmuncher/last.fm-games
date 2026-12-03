/* Gemini pack: turns scrobbles into a small ZIP of Markdown + clean CSV tables that Gemini can read and analyse */
{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-GB');
const kb=b=>b>1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB';
const toast=t=>{const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2200)};
let D=null,src='loaded',full=null,files=[];

/* ---------- tiny ZIP writer (stored, no compression; Gemini reads ZIPs of up to 10 files) ---------- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zip(list){
  const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  const now=new Date(),dt=((now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1))&0xFFFF,dd=(((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate())&0xFFFF;
  for(const f of list){
    const name=enc.encode(f.name),data=f.bytes||enc.encode(f.text),crc=crc32(data);
    const h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);
    h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);h.setUint16(28,0,true);
    parts.push(new Uint8Array(h.buffer),name,data);
    const c=new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);
    c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,off,true);
    cen.push(new Uint8Array(c.buffer),name);
    off+=30+name.length+data.length;
  }
  const csize=cen.reduce((a,b)=>a+b.length,0),e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,list.length,true);e.setUint16(10,list.length,true);e.setUint32(12,csize,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cen,new Uint8Array(e.buffer)],{type:'application/zip'});
}

/* ---------- CSV helpers ---------- */
const cell=v=>{v=v==null?'':String(v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const csv=(head,rows)=>head.join(',')+'\n'+rows.map(r=>r.map(cell).join(',')).join('\n')+'\n';
const p2=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const ymdhm=d=>`${ymd(d)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
const dk2=k=>`${k/10000|0}-${p2((k/100|0)%100)}-${p2(k%100)}`;
const mk2=k=>`${k/100|0}-${p2(k%100)}`;

/* ---------- full pass over a CSV export ---------- */
function fullTables(text){
  const rows=[],A=new Map(),T=new Map(),B=new Map(),DY=new Map(),MA=new Map();
  let ix=null;
  Agg.parseCSV(text,r=>{
    if(!ix){const h=r.map(x=>x.trim().toLowerCase());
      if(h.includes('artist')){ix={a:h.indexOf('artist'),t:h.indexOf('track'),al:h.indexOf('album'),u:h.indexOf('uts'),d:Math.max(h.indexOf('utc_time'),h.indexOf('date'))};return}
      ix={a:0,al:1,t:2,u:-1,d:3}}
    const a=(r[ix.a]||'').trim();if(!a)return;
    const u=Agg.toUts(((ix.u>=0&&r[ix.u])||r[ix.d]||'').trim());if(u<1000000000)return;
    const t=Agg.cleanT(r[ix.t]||''),al=(r[ix.al]||'').trim(),d=new Date(u*1000),day=ymd(d),mon=day.slice(0,7),y=d.getFullYear();
    rows.push([u,ymdhm(d),a,(r[ix.t]||'').trim(),al]);
    const up=(m,k,init)=>{let v=m.get(k);if(!v){v=init();m.set(k,v)}return v};
    const ar=up(A,a,()=>({n:0,f:u,l:u,yr:{},tr:new Set()}));ar.n++;ar.f=Math.min(ar.f,u);ar.l=Math.max(ar.l,u);ar.yr[y]=(ar.yr[y]||0)+1;ar.tr.add(t);
    const tr=up(T,a+'\u0001'+t,()=>({n:0,f:u,l:u,al:{}}));tr.n++;tr.f=Math.min(tr.f,u);tr.l=Math.max(tr.l,u);if(al)tr.al[al]=(tr.al[al]||0)+1;
    if(al){const b=up(B,a+'\u0001'+Agg.cleanAl(al),()=>({n:0,f:u,l:u}));b.n++;b.f=Math.min(b.f,u);b.l=Math.max(b.l,u)}
    const dy=up(DY,day,()=>({n:0,a:new Map()}));dy.n++;dy.a.set(a,(dy.a.get(a)||0)+1);
    const ma=up(MA,mon,()=>new Map());ma.set(a,(ma.get(a)||0)+1);
  });
  if(!rows.length)throw new Error('No scrobbles found in that file.');
  rows.sort((p,q)=>p[0]-q[0]);
  const dd=u=>ymd(new Date(u*1000)),sp=k=>{const i=k.indexOf('\u0001');return [k.slice(0,i),k.slice(i+1)]};
  return {
    scrobbles:csv(['played_at','artist','track','album'],rows.map(r=>r.slice(1))),
    artists:csv(['artist','plays','unique_tracks','first_played','last_played','peak_year','peak_year_plays','years_active'],
      [...A].sort((p,q)=>q[1].n-p[1].n).map(([a,v])=>{const py=Object.keys(v.yr).sort((x,z)=>v.yr[z]-v.yr[x])[0];return [a,v.n,v.tr.size,dd(v.f),dd(v.l),py,v.yr[py],Object.keys(v.yr).length]})),
    tracks:csv(['artist','track','album','plays','first_played','last_played'],
      [...T].sort((p,q)=>q[1].n-p[1].n).map(([k,v])=>{const [a,t]=sp(k),al=Object.keys(v.al).sort((x,z)=>v.al[z]-v.al[x])[0]||'';return [a,t,al,v.n,dd(v.f),dd(v.l)]})),
    albums:csv(['artist','album','plays','first_played','last_played'],[...B].sort((p,q)=>q[1].n-p[1].n).map(([k,v])=>[...sp(k),v.n,dd(v.f),dd(v.l)])),
    daily:csv(['date','scrobbles','unique_artists','top_artist','top_artist_plays'],[...DY].sort((p,q)=>p[0]<q[0]?-1:1).map(([d,v])=>{const t=[...v.a].sort((x,z)=>z[1]-x[1])[0];return [d,v.n,v.a.size,t[0],t[1]]})),
    monthly:csv(['month','artist','plays'],[...MA].sort((p,q)=>p[0]<q[0]?-1:1).flatMap(([m,v])=>[...v].sort((x,z)=>z[1]-x[1]).map(([a,n])=>[m,a,n]))),
    count:rows.length,
  };
}
/* ---------- partial tables from the loaded summary (no raw rows) ---------- */
function summaryTables(){
  const d0=Date.UTC(D.day0/10000|0,(D.day0/100|0)%100-1,D.day0%100);
  const iso=i=>new Date(d0+i*864e5).toISOString().slice(0,10);
  return {
    artists:csv(['artist','plays','first_played','peak_year','peak_year_plays','years_active','top_track','top_track_plays'],D.arts.map(a=>[a[0],a[1],new Date(a[3]*1000).toISOString().slice(0,10),a[4],a[5][a[4]],Object.keys(a[5]).length,(a[6]||[])[0]||'',(a[6]||[])[1]||''])),
    tracks:csv(['artist','track','plays'],D.trks),
    albums:csv(['artist','album','plays'],D.albs.map(a=>a.slice(0,3))),
    daily:csv(['date','scrobbles'],D.days.map((n,i)=>[iso(i),n])),
    monthly:csv(['month','artist','plays'],D.mons.flatMap(m=>m[2].map(([a,n])=>[mk2(m[0]),a,n]))),
  };
}

/* ---------- the Markdown summary ---------- */
function summaryMd(d){
  const ys=Object.keys(d.years).map(Number),days=d.days,on=days.filter(n=>n>0).length;
  let best=[0,0],cur=0;days.forEach((n,i)=>{if(n>0){cur++;if(cur>best[0])best=[cur,i]}else cur=0});
  const d0=Date.UTC(d.day0/10000|0,(d.day0/100|0)%100-1,d.day0%100),ds=i=>new Date(d0+i*864e5).toISOString().slice(0,10);
  const tab=(head,rows)=>`| ${head.join(' | ')} |\n|${head.map(()=>' --- ').join('|')}|\n`+rows.map(r=>`| ${r.map(v=>String(v).replace(/\|/g,'/')).join(' | ')} |`).join('\n')+'\n';
  const hw=new Array(168).fill(0);ys.forEach(y=>(d.years[y].hw||[]).forEach((v,i)=>hw[i]+=v));
  const hrs=new Array(24).fill(0),dws=new Array(7).fill(0);hw.forEach((v,i)=>{hrs[i%24]+=v;dws[i/24|0]+=v});
  const bm=d.mons.reduce((a,b)=>b[1]>a[1]?b:a);
  let m=`# ${d.user}'s last.fm listening history\n\nMade with Scrobble Showdown on ${new Date().toISOString().slice(0,10)}. Times are in ${d.tz||'local'} time. Track names have remaster and version tags trimmed so plays of the same song count together.\n\n`;
  m+=`## Overview\n\n- Scrobbles: ${fmt(d.total)} from ${new Date(d.lo*1000).toISOString().slice(0,10)} to ${new Date(d.hi*1000).toISOString().slice(0,10)}\n- Different artists: ${fmt(d.nArt)}; different tracks: ${fmt(d.nTrk)}\n- Average ${Math.round(d.total/days.length)} scrobbles a day; music on ${fmt(on)} of ${fmt(days.length)} days\n- Longest daily streak: ${best[0]} days, ending ${ds(best[1])}\n- Biggest day: ${dk2(d.big[0][0])} with ${d.big[0][1]} scrobbles\n- Busiest month: ${mk2(bm[0])} with ${fmt(bm[1])} scrobbles\n`;
  if(d.firstRec)m+=`- First scrobble: "${d.firstRec[1]}" by ${d.firstRec[0]}\n`;
  if(d.obs&&d.obs[0])m+=`- Most plays of one song in a day: "${d.obs[0][2]}" by ${d.obs[0][1]}, ${d.obs[0][3]} times on ${dk2(d.obs[0][0])}\n`;
  m+=`\n## Top 50 artists (all time)\n\n`+tab(['#','Artist','Plays','First heard','Peak year','Most played song'],d.arts.slice(0,50).map((a,i)=>[i+1,a[0],a[1],a[2],a[4],(a[6]||[])[0]||'']));
  m+=`\n## Top 50 tracks (all time)\n\n`+tab(['#','Track','Artist','Plays'],d.trks.slice(0,50).map((t,i)=>[i+1,t[1],t[0],t[2]]));
  m+=`\n## Top 30 albums (all time)\n\n`+tab(['#','Album','Artist','Plays'],d.albs.slice(0,30).map((t,i)=>[i+1,t[1],t[0],t[2]]));
  m+=`\n## Year by year\n\n`+tab(['Year','Scrobbles','Artists','New artists','Top artist','Top track'],ys.map(y=>{const Y=d.years[y];return [y,Y.n,Y.uA,Y.newA,Y.top[0][0],Y.trks&&Y.trks[0]?Y.trks[0][1]+' ('+Y.trks[0][0]+')':'']}));
  ys.forEach(y=>{const Y=d.years[y];
    m+=`\n### ${y}\n\n- Top artists: ${Y.top.slice(0,10).map(t=>`${t[0]} (${t[1]})`).join(', ')}\n`;
    if(Y.trks)m+=`- Top tracks: ${Y.trks.slice(0,8).map(t=>`"${t[1]}" by ${t[0]} (${t[2]})`).join(', ')}\n`;
    if(Y.albs)m+=`- Top albums: ${Y.albs.slice(0,6).map(t=>`${t[1]} by ${t[0]} (${t[2]})`).join(', ')}\n`;
    if(Y.disc)m+=`- Biggest discoveries (first heard this year): ${Y.disc.slice(0,6).map(t=>`${t[0]} (${t[1]} plays all time)`).join(', ')}\n`;
  });
  m+=`\n## Every month\n\n`+tab(['Month','Scrobbles','Top artists'],d.mons.map(x=>[mk2(x[0]),x[1],x[2].slice(0,3).map(a=>`${a[0]} (${a[1]})`).join(', ')]));
  m+=`\n## When ${d.user} listens\n\n`+tab(['Hour','Scrobbles'],hrs.map((v,i)=>[`${p2(i)}:00`,v]))+'\n'+tab(['Day','Scrobbles'],['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((n,i)=>[n,dws[i]]));
  m+=`\n## Biggest days\n\n`+tab(['Date','Scrobbles','Most played that day'],d.big.map(b=>[dk2(b[0]),b[1],b[2].map(t=>`"${t[1]}" by ${t[0]} (${t[2]})`).join(', ')]));
  return m;
}
function readme(d,isFull,count){
  return `# README for Gemini: ${d.user}'s last.fm scrobbles

This pack holds one person's music listening history from last.fm. A "scrobble" is one play of one song.
Start with summary.md: it has the headline numbers, top charts, every year and every month.
Use the CSV files with code (pandas) for anything summary.md doesn't answer. All files are UTF-8 with a header row.
Times and dates are in ${d.tz||'the listener\'s local'} time. Track titles have remaster and version tags trimmed.

## Files
${isFull?`- scrobbles.csv: every play, oldest first (${fmt(count)} rows). Columns: played_at (YYYY-MM-DD HH:MM), artist, track (as scrobbled), album (can be empty).\n`:''}- artists.csv: ${isFull?'every artist':'top 300 artists'} with total plays${isFull?', unique tracks, first and last play':', first play'}, peak year and how many years they were played.
- tracks.csv: ${isFull?'every track':'top 400 tracks'} with plays${isFull?', most common album, first and last play':''}.
- albums.csv: ${isFull?'every album':'top 300 albums'} with plays.
- daily.csv: scrobbles on every day${isFull?', with the number of artists and the top artist that day':''} (${isFull?'days with no music are left out':'days with no music show 0'}).
- monthly_artists.csv: plays per artist per month (${isFull?'every artist':'top 5 artists each month'}), in long format: month, artist, plays.
${isFull?'':'\nThis is a summary pack: it doesn\'t include every single play. Ask for the full pack from Scrobble Showdown with the original CSV export for complete data.\n'}
## Tips
- Plays are a count of rows; "plays" columns are already counted.
- Artist names match exactly across files, so you can join on artist (and artist + track).
`;
}

/* ---------- UI ---------- */
const FILES=[['readme','README_FOR_GEMINI.md','Explains every file and column to Gemini',true],['summary','summary.md','Headline stats, top charts, every year and month',true],['scrobbles','scrobbles.csv','Every single play, oldest first',false,true],['artists','artists.csv','Artists with plays, first heard and peak year',true],['tracks','tracks.csv','Tracks with plays',true],['albums','albums.csv','Albums with plays',true],['daily','daily.csv','Scrobbles per day',true],['monthly','monthly_artists.csv','Plays per artist per month',true]];
function fileChecks(){
  $('xfiles').innerHTML=FILES.map(f=>`<label class="tog" ${f[4]&&src!=='file'?'hidden':''}><input type="checkbox" data-f="${f[0]}" ${f[3]||f[4]?'checked':''}> <span><b>${f[1]}</b><br><span class="hint" style="margin:0">${f[2]}</span></span></label>`).join('');
}
function srcHint(){
  const lc=window.lastCSV;
  $('xsrch').textContent=src==='file'
    ?(full?`Ready: ${fmt(full.count)} plays from ${full.user}'s CSV.`:lc?`Using the CSV you loaded for ${lc.user}, or choose another.`:'Choose your last.fm CSV export (a recenttracks file). It stays on this device.')
    :`A summary of ${D?D.user+"'s ":''}scrobbles: top 300 artists, 400 tracks, every day and month. Small and quick, but not every play.`;
  $('xfilew').hidden=src!=='file';
}
$('xsrc').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;src=b.dataset.v;$('xsrc').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));fileChecks();srcHint();$('xout').hidden=true});
$('xfile').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;$('xstat').textContent=`Reading ${f.name}…`;
  const m=f.name.match(/recenttracks-(.+?)-\d+\.csv$/i);f.text().then(t=>{window.lastCSV={text:t,user:m?m[1]:f.name.replace(/\.csv$/i,'')};full=null;srcHint();$('xstat').textContent='File ready. Tap Build Gemini pack.'})});
$('xbuild').addEventListener('click',()=>{
  const want=new Set([...$('xfiles').querySelectorAll('input:checked')].map(i=>i.dataset.f));
  if(src==='file'&&!window.lastCSV){$('xstat').textContent='Choose a CSV file first.';return}
  $('xstat').textContent=src==='file'?'Crunching every scrobble…':'Building…';$('xbuild').disabled=true;
  setTimeout(()=>{try{
    let d=D,tabs,isFull=src==='file';
    if(isFull){const lc=window.lastCSV;d=Agg.fromCSV(lc.text,lc.user);tabs=fullTables(lc.text);full={count:tabs.count,user:d.user}}else tabs=summaryTables();
    files=[];
    const add=(k,name,text)=>{if(want.has(k)&&text)files.push({name,text,size:new Blob([text]).size})};
    add('readme','README_FOR_GEMINI.md',readme(d,isFull,tabs.count));add('summary','summary.md',summaryMd(d));
    add('scrobbles','scrobbles.csv',tabs.scrobbles);add('artists','artists.csv',tabs.artists);add('tracks','tracks.csv',tabs.tracks);
    add('albums','albums.csv',tabs.albums);add('daily','daily.csv',tabs.daily);add('monthly','monthly_artists.csv',tabs.monthly);
    const tot=files.reduce((a,f)=>a+f.size,0),big=files.find(f=>f.size>95*1048576);
    $('xlist').innerHTML=files.map((f,i)=>`<li><div><b>${esc(f.name)}</b><span>${kb(f.size)}${f.name.endsWith('.md')?` · ${f.size<4000?'under 1,000 tokens':'about '+fmt(Math.round(f.size/4/1000)*1000)+' tokens'}`:''}</span></div><button data-i="${i}">Save</button></li>`).join('');
    $('xstat').textContent=`${files.length} files, ${kb(tot)} in total, for ${d.user}.`+(big?` ${big.name} is over Gemini's 100 MB limit per file, so attach the other files and leave that one out.`:'');
    $('xout').hidden=false;srcHint();
  }catch(err){$('xstat').textContent='Could not build the pack: '+err.message}finally{$('xbuild').disabled=false}},40);
});
function save(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
const zipName=()=>`gemini-pack-${(full&&src==='file'?full.user:D.user).replace(/[^\w-]+/g,'_')}.zip`;
$('xlist').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b)return;const f=files[+b.dataset.i];save(new Blob([f.text],{type:f.name.endsWith('.csv')?'text/csv':'text/markdown'}),f.name)});
$('xzip').addEventListener('click',()=>{save(zip(files),zipName());toast('ZIP saved. Attach it in Gemini.')});
$('xcopy').addEventListener('click',async()=>{const f=files.find(x=>x.name==='summary.md');if(!f)return toast('Include summary.md first.');
  try{await navigator.clipboard.writeText(f.text);toast('Summary copied. Paste it into Gemini.')}catch(e){toast('Copy was blocked by the browser.')}});
try{if(navigator.canShare&&navigator.canShare({files:[new File(['x'],'x.zip',{type:'application/zip'})]}))$('xshare').hidden=false}catch(e){}
$('xshare').addEventListener('click',async()=>{try{await navigator.share({files:[new File([zip(files)],zipName(),{type:'application/zip'})],title:'My last.fm scrobbles for Gemini'})}catch(e){if(e.name!=='AbortError')toast('Sharing didn’t work here. Use Download ZIP instead.')}});

/* ---------- prompt ideas ---------- */
const PROMPTS=[
  ['Music autobiography','Read summary.md and write my life story in music: 5 chapters named after my listening eras, with the albums and songs that defined each one.'],
  ['Era chart','Using monthly_artists.csv, make a chart of my top 10 artists’ plays per year, then tell me the 3 moments my taste changed the most and why.'],
  ['Interactive timeline app','Using the attached files, build me an interactive web page in Canvas: a scrollable timeline of my listening eras with my top artists and albums for each year, and a search box for any artist.'],
  ['Rediscover playlist','Using tracks.csv, find 25 songs I played a lot but haven’t played for over two years, and make them into a “forgotten favourites” playlist with a line about each.'],
  ['New music for me','Based on artists.csv, recommend 20 artists I’d probably love but have never played (not in the file), with one song to start on for each.'],
  ['Pub quiz','Write a 20-question pub quiz about my listening history from summary.md, with multiple choice answers and an answer sheet at the end.'],
  ['Festival line-up poster','Design a festival poster line-up from my top 30 artists: headliners, second stage and an early-afternoon slot, with a festival name that fits my taste.'],
  ['Roast me','Roast my music taste using summary.md. Be funny, specific and a bit brutal, then end with one genuine compliment.'],
];
$('xprompts').innerHTML=PROMPTS.map((p,i)=>`<div class="pr"><b>${esc(p[0])}</b><p>${esc(p[1])}</p><button class="btn ghost" data-p="${i}" style="min-height:40px">Copy prompt</button></div>`).join('');
$('xprompts').addEventListener('click',async e=>{const b=e.target.closest('button[data-p]');if(!b)return;try{await navigator.clipboard.writeText(PROMPTS[+b.dataset.p][1]);toast('Prompt copied')}catch(err){toast('Copy was blocked by the browser.')}});

function setup(d){D=d;files=[];$('xout').hidden=true;$('xstat').textContent='Nothing built yet.';fileChecks();srcHint()}
addEventListener('scrobbles',e=>setup(e.detail));
if(window.Scrobbles&&Scrobbles.get())setup(Scrobbles.get());
addEventListener('view',e=>{if(e.detail==='export')srcHint()});
fileChecks();
}
