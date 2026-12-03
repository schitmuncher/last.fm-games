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
  if(/^\d{9,11}$/.test(raw))return +raw;
  const m=raw.match(/(\d{1,2})\s+([A-Za-z]{3})\w*\s+(\d{4}),?\s+(\d{1,2}):(\d{2})/);
  if(m&&MON[m[2].toLowerCase()]!=null)return Date.UTC(+m[3],MON[m[2].toLowerCase()],+m[1],+m[4],+m[5])/1000;
  const p=Date.parse(raw);return isNaN(p)?0:p/1000;
}
/* streaming CSV parser: calls onRow(array) for each row */
function parseCSV(s,onRow){
  let row=[],f='',q=false,st=0;
  for(let i=0;i<s.length;i++){
    const c=s.charCodeAt(i);
    if(q){if(c===34){if(s.charCodeAt(i+1)===34){f+=s.slice(st,i+1);i++;st=i+1}else{f+=s.slice(st,i);q=false;st=i+1}}continue}
    if(c===34){q=true;st=i+1}
    else if(c===44){row.push(f+s.slice(st,i));f='';st=i+1}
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
  let total=0,lo=Infinity,hi=0;
  function add(a,t,al,u,mb){
    a=(a||'').trim();if(!a||!(u>=1000000000))return;
    const y=new Date(u*1000).getUTCFullYear();
    total++;lo=Math.min(lo,u);hi=Math.max(hi,u);
    inc(A,a);inc(T,a+'\u0001'+cleanT(t||''));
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
    for(const e of T){const [a,t,n]=split(e);if(deepSet.has(a)&&t)(deep[a]=deep[a]||[]).push([t,n])}
    for(const a in deep){
      let l=deep[a].sort((x,z)=>z[1]-x[1]);
      if(l.length<6){delete deep[a];continue}
      if(l.length>60){const rest=l.slice(40),step=rest.length/20;l=l.slice(0,40).concat(Array.from({length:20},(_,i)=>rest[Math.floor(i*step)]))}
      deep[a]=l;
    }
    return {user:user||'You',total,nArt:A.size,nTrk:T.size,lo,hi,arts,trks,albs,years,deep};
  }
  return {add,done};
}
function fromCSV(text,user){
  const B=builder(user);let ix=null;
  parseCSV(text,r=>{
    if(!ix){
      const h=r.map(x=>x.trim().toLowerCase());
      if(h.includes('artist')){ix={a:h.indexOf('artist'),t:h.indexOf('track'),al:h.indexOf('album'),m:h.indexOf('album_mbid'),u:h.indexOf('uts'),d:Math.max(h.indexOf('utc_time'),h.indexOf('date'))};return}
      ix={a:0,al:1,t:2,m:-1,u:-1,d:3}; // headerless export: artist, album, track, date
    }
    B.add(r[ix.a],r[ix.t],r[ix.al],toUts(((ix.u>=0&&r[ix.u])||r[ix.d]||'').trim()),ix.m>=0?r[ix.m]:'');
  });
  return B.done();
}
/* tracks from the last.fm API: user.getRecentTracks pages */
function fromAPI(pages,user){
  const B=builder(user);
  for(const tr of pages)for(const t of tr){if(t.date&&t.date.uts)B.add(t.artist&&(t.artist['#text']||t.artist.name),t.name,t.album&&t.album['#text'],+t.date.uts,t.album&&t.album.mbid)}
  return B.done();
}
return {fromCSV,fromAPI};
})();
if(typeof module!=='undefined')module.exports=Agg;
