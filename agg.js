/* Scrobble aggregation: turns a last.fm CSV export into the game's data. Shared by the page and the build script. */
const Agg=(()=>{
const MON={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
function cleanT(t){
  t=t.replace(/\s*-\s*(\d{4}\s*)?(Remaster(ed)?|Mono|Stereo|Single|Live|Edit|Version|Mix|Bonus).*$/i,'');
  t=t.replace(/\s*[\(\[][^\)\]]*(Remaster|Mono|Stereo|Version|Deluxe|Edit)[^\)\]]*[\)\]]/ig,'');
  return t.trim();
}
function cleanAl(t){return t.replace(/\s*[\(\[][^\)\]]*[\)\]]/g,'').trim()||t}
function toUts(raw){
  raw=String(raw||'').trim();if(!raw)return 0;
  if(/^\d{9,11}$/.test(raw))return +raw;if(/^\d{12,14}$/.test(raw))return Math.floor(+raw/1000);
  const m=raw.match(/(\d{1,2})\s+([A-Za-z]{3})\w*\s+(\d{4}),?\s+(\d{1,2}):(\d{2})/);
  if(m&&MON[m[2].toLowerCase()]!=null)return Date.UTC(+m[3],MON[m[2].toLowerCase()],+m[1],+m[4],+m[5])/1000;
  const p=Date.parse(raw);return isNaN(p)?0:p/1000;
}
/* streaming CSV parser: calls onRow(array) for each row */
function parseCSV(s,onRow,sep){
  if(s.charCodeAt(0)===0xFEFF)s=s.slice(1);
  if(sep==null){const nl=s.search(/\r|\n/),first=s.slice(0,nl<0?2000:nl),cnt=ch=>first.split(ch).length;sep=cnt('\t')>cnt(',')&&cnt('\t')>cnt(';')?9:cnt(';')>cnt(',')?59:44}
  let row=[],f='',q=false,st=0;
  for(let i=0;i<s.length;i++){
    const c=s.charCodeAt(i);
    if(q){if(c===34){if(s.charCodeAt(i+1)===34){f+=s.slice(st,i+1);i++;st=i+1}else{f+=s.slice(st,i);q=false;st=i+1}}continue}
    if(c===34){q=true;st=i+1}
    else if(c===sep){row.push(f+s.slice(st,i));f='';st=i+1}
    else if(c===10||c===13){row.push(f+s.slice(st,i));f='';st=i+1;if(c===13&&s.charCodeAt(i+1)===10){i++;st=i+1}if(row.length>1||row[0])onRow(row);row=[]}
  }
  if(st<s.length||row.length){row.push(f+s.slice(st));if(row.length>1||row[0])onRow(row)}
}
function inc(m,k,n=1){m.set(k,(m.get(k)||0)+n)}
function sub(m,k){let v=m.get(k);if(!v){v=new Map();m.set(k,v)}return v}
const top=(m,n)=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,n);
const mon=u=>new Date(u*1000).toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});

function builder(user){
  const A=new Map(),T=new Map(),AL=new Map(),ALM=new Map(),YAL=new Map(),first=new Map(),AY=new Map(),YA=new Map(),YN=new Map();
  const DAY=new Map(),HW=new Map(),MON=new Map(),MONN=new Map(),AM=new Map(),DT=new Map(),YT=new Map();
  let total=0,lo=Infinity,hi=0,firstRec=null;
  function add(a,t,al,u,mb){
    a=(a||'').trim();if(!a||!(u>=1000000000))return;
    const d=new Date(u*1000),y=d.getFullYear(),m=d.getMonth()+1,dk=y*10000+m*100+d.getDate(),mk=y*100+m;
    if(u<lo)firstRec=[a,(t||'').trim(),u];
    total++;lo=Math.min(lo,u);hi=Math.max(hi,u);
    const tk=a+'\u0001'+cleanT(t||'');
    inc(A,a);inc(T,tk);
    inc(DAY,dk);let hw=HW.get(y);if(!hw){hw=new Array(168).fill(0);HW.set(y,hw)}hw[((d.getDay()+6)%7)*24+d.getHours()]++;
    inc(sub(MON,mk),a);inc(MONN,mk);inc(sub(AM,a),mk);inc(sub(DT,dk),tk);inc(sub(YT,y),tk);
    al=(al||'').trim();if(al){const k=a+'\u0001'+cleanAl(al);inc(AL,k);inc(sub(YAL,y),k);if(mb&&!ALM.has(k))ALM.set(k,mb)}
    if(!first.has(a)||u<first.get(a))first.set(a,u);
    inc(sub(AY,a),y);inc(sub(YA,y),a);inc(YN,y);
  }
  function done(){
    if(!total)throw new Error('No scrobbles found.');
    const arts=top(A,300).map(([a,n])=>{const yc=Object.fromEntries(AY.get(a));const pk=+Object.keys(yc).sort((x,z)=>yc[z]-yc[x])[0];return [a,n,mon(first.get(a)),first.get(a),pk,yc]});
    const split=([k,n])=>{const i=k.indexOf('\u0001');return [k.slice(0,i),k.slice(i+1),n]};
    const trks=top(T,400).map(split),albm=e=>{const r=split(e);r.push(ALM.get(e[0])||'');return r},albs=top(AL,300).map(albm);
    const years={};[...YN.keys()].sort().forEach(y=>years[y]={n:YN.get(y),top:top(YA.get(y),30),albs:top(YAL.get(y)||new Map(),30).map(albm)});
    const deepSet=new Set(arts.slice(0,60).map(a=>a[0])),deep={};
    /* ---- extra stats ---- */
    const firstY=new Map();for(const [a,u] of first)firstY.set(a,new Date(u*1000).getFullYear());
    const topT=new Map(),artSet=new Set(arts.map(x=>x[0]));
    for(const [k,n] of T){const i=k.indexOf('\u0001'),a=k.slice(0,i);if(artSet.has(a)&&(!topT.has(a)||topT.get(a)[1]<n))topT.set(a,[k.slice(i+1),n])}
    arts.forEach(x=>x.push(topT.get(x[0])||['',0]));
    for(const y of Object.keys(years)){
      const disc=[];let nA=0;for(const [a,fy] of firstY)if(fy==y){nA++;disc.push([a,A.get(a)])}
      disc.sort((p,q)=>q[1]-p[1]);
      Object.assign(years[y],{newA:nA,disc:disc.slice(0,8),uA:YA.get(+y).size,uT:YT.get(+y).size,trks:top(YT.get(+y),25).map(split),hw:HW.get(+y)});
    }
    const dks=[...DAY.keys()].sort((p,q)=>p-q),dU=k=>Date.UTC(k/10000|0,(k/100|0)%100-1,k%100),d0=dU(dks[0]);
    const days=new Array(Math.round((dU(dks[dks.length-1])-d0)/864e5)+1).fill(0);for(const [k,n] of DAY)days[Math.round((dU(k)-d0)/864e5)]=n;
    const mks=[...MONN.keys()].sort((p,q)=>p-q),mons=[];
    for(let k=mks[0];k<=mks[mks.length-1];k=(k%100===12)?k+89:k+1)mons.push([k,MONN.get(k)||0,MON.has(k)?top(MON.get(k),5):[]]);
    const midx=new Map(mons.map((x,i)=>[x[0],i])),tl={};
    arts.slice(0,100).forEach(([a])=>{const arr=new Array(mons.length).fill(0);for(const [k,n] of AM.get(a))arr[midx.get(k)]=n;tl[a]=arr});
    const dayTop=[],obs=[];
    for(const [k,m] of DT){const tt=top(m,3).map(split);dayTop.push([k,DAY.get(k),tt]);obs.push([k,...tt[0]])}
    dayTop.sort((p,q)=>q[1]-p[1]);obs.sort((p,q)=>q[3]-p[3]);
    const seen=new Set(),obsU=[];for(const o of obs){const kk=o[1]+o[2];if(seen.has(kk))continue;seen.add(kk);obsU.push(o);if(obsU.length>=8)break}
    const extra={tz:(Intl.DateTimeFormat().resolvedOptions().timeZone||''),day0:dks[0],days,mons,tl,big:dayTop.slice(0,10),obs:obsU,firstRec};
    for(const e of T){const [a,t,n]=split(e);if(deepSet.has(a)&&t)(deep[a]=deep[a]||[]).push([t,n])}
    for(const a in deep){
      let l=deep[a].sort((x,z)=>z[1]-x[1]);
      if(l.length<6){delete deep[a];continue}
      if(l.length>60){const rest=l.slice(40),step=rest.length/20;l=l.slice(0,40).concat(Array.from({length:20},(_,i)=>rest[Math.floor(i*step)]))}
      deep[a]=l;
    }
    return Object.assign({user:user||'You',total,nArt:A.size,nTrk:T.size,lo,hi,arts,trks,albs,years,deep},extra);
  }
  return {add,done};
}
/* which column is which: header names from the common last.fm exporters (any case, spaces or underscores), or the
   headerless artist, album, track, date layout */
const COLS={a:['artist','artist name','artistname','artist_name','creator'],t:['track','track name','trackname','track_name','title','song','name','song title'],al:['album','album name','albumname','album_name','release'],
  m:['album_mbid','album mbid','albummbid'],u:['uts','unix','unix timestamp','timestamp unix','date_uts','date uts'],d:['utc_time','utc time','date','datetime','date time','time','timestamp','played at','played_at','scrobble time','date #text']};
function header(r){const h=r.map(x=>x.trim().toLowerCase().replace(/^"|"$/g,'').replace(/[_\s]+/g,' '));const find=k=>{for(const n of COLS[k]){const i=h.indexOf(n.replace(/_/g,' '));if(i>=0)return i}return -1};
  const a=find('a');if(a<0)return null;return {a,t:find('t'),al:find('al'),m:find('m'),u:find('u'),d:find('d')}}
function fromCSV(text,user){
  const run=fallback=>{const B=builder(user);let ix=null,dated=0,rows=0;const now=Math.floor(Date.now()/1000);
    parseCSV(text,r=>{
      if(!ix){ix=header(r);if(ix)return;ix={a:0,al:1,t:2,m:-1,u:-1,d:3}} // headerless export: artist, album, track, date
      let u=toUts((ix.u>=0&&r[ix.u])||(ix.d>=0&&r[ix.d])||'');if(u>=1000000000)dated++;else if(fallback)u=now-rows;rows++;
      B.add(r[ix.a],ix.t>=0?r[ix.t]:'',ix.al>=0?r[ix.al]:'',u,ix.m>=0?r[ix.m]:'');
    });return {B,dated,rows}};
  let {B,dated,rows}=run(false);
  if(!dated&&rows)({B}=run(true)); // a file with no dates at all still makes a library (every play counts as today)
  return B.done();
}
/* tracks from the last.fm API: user.getRecentTracks pages */
function fromAPI(pages,user){
  const B=builder(user);
  for(const tr of pages)for(const t of tr){if(t.date&&t.date.uts)B.add(t.artist&&(t.artist['#text']||t.artist.name),t.name,t.album&&t.album['#text'],+t.date.uts,t.album&&t.album.mbid)}
  return B.done();
}
/* every album (with its songs) and every album-less track, for the record shop */
function catalogue(text){
  const AB=new Map(),S=new Map();let ix=null;
  parseCSV(text,r=>{
    if(!ix){ix=header(r);if(ix)return;ix={a:0,al:1,t:2,m:-1}}
    const a=(r[ix.a]||'').trim();if(!a)return;const t=cleanT((ix.t>=0&&r[ix.t])||'')||'(untitled)',al=((ix.al>=0&&r[ix.al])||'').trim();
    if(al){const k=a+'\u0001'+cleanAl(al);let e=AB.get(k);if(!e){e={n:0,mb:'',s:new Map()};AB.set(k,e)}e.n++;e.s.set(t,(e.s.get(t)||0)+1);if(!e.mb&&ix.m>=0&&r[ix.m])e.mb=r[ix.m]}
    else{const k=a+'\u0001'+t;S.set(k,(S.get(k)||0)+1)}
  });
  const sp=k=>{const i=k.indexOf('\u0001');return [k.slice(0,i),k.slice(i+1)]};
  return {v:1,albums:[...AB].sort((p,q)=>q[1].n-p[1].n).map(([k,e])=>[...sp(k),e.n,e.mb,[...e.s].sort((p,q)=>q[1]-p[1])]),
    singles:[...S].sort((p,q)=>q[1]-p[1]).map(([k,n])=>[...sp(k),n])};
}
/* the loaded library, kept on this device (IndexedDB: big histories don't fit in ordinary page storage) so it's still
   there next time, in the quiz and in the record shop */
const lib=(()=>{const open=()=>new Promise((res,rej)=>{const r=indexedDB.open('scrobble-library',1);r.onupgradeneeded=()=>r.result.createObjectStore('lib');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
  const tx=(mode,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction('lib',mode),st=t.objectStore('lib'),q=fn(st);t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)}));
  return {save:o=>tx('readwrite',st=>st.put({...o,at:Date.now()},'cur')),load:()=>tx('readonly',st=>st.get('cur')).catch(()=>null),clear:()=>tx('readwrite',st=>st.delete('cur')).catch(()=>{})}})();
/* read a CSV file into a library: {D, CAT, user} */
function readFile(f,text){const m=f.name.match(/recenttracks-(.+?)-\d+\.csv$/i),user=m?m[1]:f.name.replace(/\.(csv|tsv|txt)$/i,'');return {D:fromCSV(text,user),CAT:catalogue(text),user}}
return {fromCSV,fromAPI,parseCSV,toUts,cleanT,cleanAl,catalogue,lib,readFile};
})();
if(typeof module!=='undefined')module.exports=Agg;
if(typeof window!=='undefined')window.Agg=Agg;
