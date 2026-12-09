/* Scrobble Records: a walk-in (and VR) record shop stocked only with your albums */
import * as THREE from 'three';
import {VRButton} from './lib/VRButton.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as SP from './spotify.js';
import * as YT from './youtube.js';
import * as WORK from './work.js';
import * as HOME from './home.js';
import * as SFX from './sound.js';
import * as STACKS from './stacks.js';
import * as PROPS from './props.js';
import * as MR from './mr.js';
import * as ARCADE from './arcade.js';
import * as CLUB from './club.js';
import * as HANDS from './hands.js';
import {XRControllerModelFactory} from 'three/addons/webxr/XRControllerModelFactory.js';
PROPS.init(THREE);
/* hooks for the add-on modes (work.js: running the shop, home.js: your bedroom) */
const EXT={hoverRect:{},daylight:[],speakers:[],pick:{},tick:[],acts:[],release:[],find:[],walk:[],slotFor:[],decks:[],slots:[],rerender:[],pads:[],block:[],wallSeg:[]};

const $=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('en-GB');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const hueOf=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h%360};
const toast=t=>{const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2600)};
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const TAU=Math.PI*2;

/* =========================================================
   DATA
   ========================================================= */
let D=null,ALB=[],ALL=[],byKey=new Map(),SONGPICK=new Map();
async function loadData(){
  try{const l=window.Agg&&await window.Agg.lib.load();if(l&&l.D){window.__LIBUSER=l.D.user;return [l.D,l.CAT||null]}}catch(e){}
  try{const s=sessionStorage.getItem('ss-D');if(s){let cat=null;try{cat=JSON.parse(sessionStorage.getItem('ss-CAT')||'null')}catch(e){}return [JSON.parse(s),cat]}}catch(e){}
  const [d,c]=await Promise.all([fetch('data.json').then(r=>r.json()),fetch('catalog.json').then(r=>r.ok?r.json():null).catch(()=>null)]);return [d,c];
}

/* ---------- genres: MusicBrainz tags, falling back to iTunes, cached on the device ---------- */
/* ~40 specific genres in 11 families. Every tag an artist has is scored (whole words; the longest, most specific
   keyword wins a tag, so "indie pop" beats "pop"), weighted by how many people used it. Tags that aren't genres are ignored. */
const TAX=[
 ['Punk & Hardcore','Punk & Metal',['punk','punk rock','hardcore punk','hardcore','pop punk','riot grrrl','oi','skate punk','street punk','anarcho-punk','crust punk']],
 ['Metal','Punk & Metal',['metal','heavy metal','thrash metal','death metal','black metal','doom metal','sludge metal','metalcore','nu metal','grindcore','stoner rock','stoner metal','power metal','progressive metal']],
 ['Emo & Post-Hardcore','Punk & Metal',['emo','midwest emo','screamo','post-hardcore','math rock','emocore']],
 ['Post-Punk & New Wave','Indie & Alternative',['post-punk','new wave','no wave','coldwave','darkwave','gothic rock','goth','gothic','minimal wave','new romantic']],
 ['Indie Rock','Indie & Alternative',['indie rock','indie','garage rock revival','post-punk revival','lo-fi','slacker rock','indie rock revival','dance-punk','landfill indie']],
 ['Indie Pop & Twee','Indie & Alternative',['indie pop','twee pop','twee','jangle pop','c86','chamber pop','baroque pop','sophisti-pop']],
 ['Shoegaze & Dream Pop','Indie & Alternative',['shoegaze','dream pop','noise pop','ethereal wave','nu gaze']],
 ['Post-Rock & Slowcore','Indie & Alternative',['post-rock','slowcore','sadcore','instrumental rock']],
 ['Britpop & Madchester','Indie & Alternative',['britpop','madchester','baggy','brit pop']],
 ['Alternative & Grunge','Indie & Alternative',['alternative rock','alternative','alt-rock','grunge','post-grunge','noise rock','college rock','art punk']],
 ['Classic Rock','Rock',['classic rock','hard rock','blues rock','arena rock','glam rock','southern rock','rock and roll','rock & roll','rock n roll','rockabilly','rock','heartland rock','soft rock','aor']],
 ['Psych & Prog','Rock',['psychedelic rock','psychedelic','psych','neo-psychedelia','progressive rock','prog rock','prog','krautrock','space rock','art rock','acid rock']],
 ['Garage & 60s Beat','Rock',['garage rock','garage punk','beat','merseybeat','british invasion','surf rock','surf','mod','freakbeat','sixties','60s']],
 ['Singer-Songwriter','Folk & Country',['singer-songwriter','singer/songwriter','singer songwriter','acoustic','chamber folk']],
 ['Folk','Folk & Country',['folk','indie folk','folk rock','freak folk','anti-folk','contemporary folk','traditional folk','british folk','celtic','folk punk','neofolk']],
 ['Country & Americana','Folk & Country',['country','americana','alt-country','alternative country','bluegrass','outlaw country','honky tonk','country rock','roots rock']],
 ['Soul & Motown','Soul, R&B & Funk',['soul','motown','northern soul','neo soul','neo-soul','southern soul','classic soul','psychedelic soul','blue-eyed soul','philly soul']],
 ['Funk & Disco','Soul, R&B & Funk',['funk','disco','boogie','p-funk','nu-disco','nu disco','post-disco','go-go']],
 ['R&B','Soul, R&B & Funk',['r&b','rnb','contemporary r&b','rhythm and blues','new jack swing','alternative r&b']],
 ['Hip-Hop','Hip-Hop',['hip hop','hip-hop','rap','boom bap','conscious hip hop','trap','gangsta rap','abstract hip hop','alternative hip hop','east coast hip hop','west coast hip hop','jazz rap','southern hip hop']],
 ['Grime & UK Rap','Hip-Hop',['grime','uk hip hop','british hip hop','uk drill','drill','road rap']],
 ['Jazz','Jazz & Blues',['jazz','bebop','hard bop','cool jazz','free jazz','jazz fusion','fusion','modal jazz','spiritual jazz','swing','big band','vocal jazz','nu jazz','acid jazz','post-bop','soul jazz']],
 ['Blues','Jazz & Blues',['blues','delta blues','chicago blues','electric blues','country blues']],
 ['House & Techno','Electronic',['house','techno','deep house','tech house','acid house','minimal techno','electro house','french house','detroit techno','progressive house','chicago house']],
 ['Ambient & Downtempo','Electronic',['ambient','downtempo','chillout','chill-out','trip hop','trip-hop','lounge','chillwave','new age','dark ambient']],
 ['IDM & Electronica','Electronic',['idm','glitch','electronica','experimental electronic','intelligent dance music','electronic','folktronica','wonky']],
 ['Drum & Bass, Garage & Dubstep','Electronic',['drum and bass','drum & bass','dnb','jungle','dubstep','uk garage','2-step','breakbeat','bass music','future garage','big beat','breaks']],
 ['Synth-pop & Electropop','Electronic',['synth-pop','synthpop','electropop','electroclash','synthwave','italo disco','electro-pop','minimal synth']],
 ['Dance & Trance','Electronic',['edm','dance','eurodance','trance','hardstyle','electro','dance-pop','eurobeat']],
 ['Pop','Pop',['pop','teen pop','art pop','power pop','k-pop','j-pop','bubblegum pop','pop rock','europop','adult contemporary','electropop']],
 ['Reggae, Ska & Dub','World & Reggae',['reggae','ska','dub','rocksteady','dancehall','two tone','2 tone','roots reggae','lovers rock','ska punk']],
 ['Latin & Brazilian','World & Reggae',['latin','bossa nova','mpb','samba','tropicalia','tropicália','salsa','cumbia','reggaeton','latin pop','brazilian']],
 ['African & World','World & Reggae',['afrobeat','afrobeats','highlife','world','world music','african','desert blues','fado','flamenco','gypsy','klezmer','afro-funk','ethio-jazz']],
 ['Classical & Soundtracks','Classical & Other',['classical','soundtrack','score','film score','opera','baroque','minimalism','modern classical','contemporary classical','neoclassical','video game music','musical','showtunes']],
 ['Experimental & Noise','Classical & Other',['experimental','noise','avant-garde','drone','industrial','sound art','musique concrete','power electronics']],
 ['Easy Listening & Crooners','Classical & Other',['easy listening','crooner','traditional pop','exotica','vocal pop','lounge pop','chanson']],
 ['Comedy & Spoken Word','Classical & Other',['comedy','spoken word','stand-up comedy']],
];
const FAMILY=new Map(TAX.map(([g,f])=>[g,f]));
const KW=[];TAX.forEach(([g,,ks])=>ks.forEach(k=>KW.push([k,g,new RegExp('(^|[^a-z0-9&])'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[^a-z0-9&])')])));KW.sort((a,b)=>b[0].length-a[0].length);
const NOTGENRE=/^(seen live|british|english|uk|usa|american|irish|scottish|welsh|canadian|australian|female vocalists?|male vocalists?|vocalists?|favou?rites?|awesome|beautiful|love|cool|\d0s|\d{4}s?|under 2000 listeners|all|spotify|my|good|chill|mellow|catchy)$/;
function classify(tags){const sc=new Map();for(const [t0,c0] of tags){const t=String(t0).toLowerCase().trim();if(!t||NOTGENRE.test(t))continue;const hit=KW.find(([k,,re])=>t===k||re.test(t));if(!hit)continue;sc.set(hit[1],(sc.get(hit[1])||0)+Math.max(1,+c0||1)*(1+hit[0].length/18))}
  let best=null,bs=0;sc.forEach((v,g)=>{if(v>bs){bs=v;best=g}});return best}
/* the old 11 groups, used while the new tags load */
const OLDMAP={'Punk & Post-Punk':'Punk & Metal','Metal & Heavy':'Punk & Metal','Hip-Hop':'Hip-Hop','Electronic':'Electronic','Soul, R&B & Funk':'Soul, R&B & Funk','Jazz & Blues':'Jazz & Blues','Latin & World':'World & Reggae','Folk & Country':'Folk & Country','Indie & Alternative':'Indie & Alternative','Rock':'Rock','Pop':'Pop'};
function bucketOf(tags){return classify(tags.map(t=>[t,1]))||(tags.length?'Everything else':null)}
const GKEY='ss-genres-v1';let GEN=LS.get(GKEY,{}),mbDead=false,gDone=0,gTotal=0;
/* tags per artist, kept on the device so the genres can be re-sorted without asking again: {artist: [[tag,count],…]} */
const TKEY='ss-tags-v1';let TAGS=LS.get(TKEY,{}),FINE={},spGenreOK=true;
function refine(a){const t=TAGS[a];if(!t||!t.length){delete FINE[a];return}FINE[a]=classify(t)||'Everything else'}
Object.keys(TAGS).forEach(refine);
let tagSaveT=0;function saveTags(){clearTimeout(tagSaveT);tagSaveT=setTimeout(()=>{try{LS.set(TKEY,TAGS)}catch(e){const ks=Object.keys(TAGS);ks.slice(0,ks.length/3).forEach(k=>delete TAGS[k]);LS.set(TKEY,TAGS)}},800)}
/* ---------- your Spotify playlists: synced once a day; they get a rack, and their names hint at genres ---------- */
let PL=LS.get('ss-sp-pl',null),PLGEN={},plSyncing=false;
function plGenres(){PLGEN={};if(!PL)return;const votes={};PL.lists.forEach(l=>{const b=classify([[l.name,1]]);if(!b)return;l.tracks.forEach(([a])=>{(votes[a]=votes[a]||{})[b]=(votes[a][b]||0)+1})});
  for(const a in votes)PLGEN[a]=Object.entries(votes[a]).sort((p,q)=>q[1]-p[1])[0][0]}
plGenres();
async function syncPlaylists(force){
  if(plSyncing||!SP.connected())return;if(!force&&PL&&Date.now()-PL.at<864e5)return;plSyncing=true;
  try{const me=await SP.me().catch(()=>null),all=await SP.playlists(),mine=all.filter(p=>p.n>0&&(!me||p.owner===me.id||p.collab)).slice(0,16),lists=[];
    for(const p of mine){try{const tr=await SP.playlistTracks(p.id,300);if(tr.length)lists.push({id:p.id,name:p.name,uri:p.uri,n:p.n,tracks:tr})}catch(e){}await sleep(250)}
    PL={at:Date.now(),lists};LS.set('ss-sp-pl',PL);plGenres();relayout();try{plStatus()}catch(e){}if(force)toast(`Synced ${lists.length} playlist${lists.length===1?'':'s'} from Spotify`)}
  catch(e){if(force)toast(e.message)}finally{plSyncing=false}
}
/* a playlist's records: albums from your library where they match, otherwise a guest record for that album */
const NK=new Map();let NKn=0;
function plAlbums(l){if(NKn!==ALL.length){NK.clear();ALL.forEach(al=>{if(!al.single)NK.set(norm(al.a)+'|'+norm(al.t),al)});NKn=ALL.length}
  const seen=new Map();l.tracks.forEach(([a,al,t,uri,img])=>{if(!a||!al)return;const k=norm(a)+'|'+norm(window.Agg?Agg.cleanAl(al):al);let e=seen.get(k);
    if(!e){let rec=NK.get(k);if(!rec){const key='pl\u0001'+a+'\u0001'+al;rec=byKey.get(key);if(!rec){rec={i:-1,a,t:al,n:0,mb:'',songs:[],key,guest:true};byKey.set(key,rec)}}e={rec,c:0};seen.set(k,e)}
    e.c++;if(e.rec.guest&&t&&!e.rec.songs.some(x=>x[0]===t))e.rec.songs.push([t,0])});
  return [...seen.values()].sort((p,q)=>q.c-p.c).slice(0,PER).map(e=>e.rec)}
async function mbTags(a){
  const r=await fetch(`https://musicbrainz.org/ws/2/artist/?query=${encodeURIComponent('artist:"'+a.replace(/"/g,'')+'"')}&limit=3&fmt=json`);
  if(r.status===503){await sleep(2000);return mbTags(a)}
  if(!r.ok)return [];
  const j=await r.json(),hit=(j.artists||[]).find(x=>norm(x.name)===norm(a))||(j.artists||[])[0];
  return hit&&hit.tags?hit.tags.sort((p,q)=>q.count-p.count).map(t=>t.name):[];
}
async function itGenre(a){
  try{const r=await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(a)}&entity=musicArtist&limit=3`);if(!r.ok)return null;
    const j=await r.json(),hit=(j.results||[]).find(x=>norm(x.artistName||'')===norm(a))||(j.results||[])[0];return hit&&hit.primaryGenreName?[hit.primaryGenreName]:[]}catch(e){return null}
}
/* MusicBrainz lets one search ask for many artists at once: ~12 per request, one request a second */
async function mbBatch(names){
  const q=names.map(a=>'artist:"'+a.replace(/["\\]/g,'')+'"').join(' OR ');
  const r=await fetch(`https://musicbrainz.org/ws/2/artist/?query=${encodeURIComponent(q)}&limit=100&fmt=json`);
  if(r.status===503){await sleep(2500);return mbBatch(names)}
  if(!r.ok)throw new Error('MusicBrainz '+r.status);
  const j=await r.json(),out={};
  for(const a of names){const na=norm(a),hits=(j.artists||[]).filter(x=>norm(x.name)===na);
    const hit=hits.sort((p,q)=>((q.tags||[]).reduce((s,t)=>s+t.count,0))-((p.tags||[]).reduce((s,t)=>s+t.count,0)))[0];
    out[a]=hit&&hit.tags?hit.tags.slice().sort((p,q)=>q.count-p.count).map(t=>[t.name,t.count]):[]}
  return out;
}
/* the albums the genre racks are built from: your top 1,200 (the Stacks still hold everything) */
let GALB=[];const GN=1200;
async function sortGenres(){
  GALB=ALL.filter(a=>!a.single).slice(0,GN);
  const now=Date.now(),arts=[...new Set(GALB.map(a=>a.a))].filter(a=>!TAGS[a]||(!TAGS[a].length&&now-(TAGS['?'+a]||0)>7*864e5));gTotal=arts.length;gDone=0;
  const put=(a,tags)=>{const prev=TAGS[a]&&TAGS[a].length?TAGS[a]:[];TAGS[a]=[...prev,...tags].slice(0,24);if(!TAGS[a].length)TAGS['?'+a]=Date.now();refine(a);saveTags()};
  // Spotify's micro-genres, when it gives them (a few a second, alongside MusicBrainz)
  const spLoop=(async()=>{if(!SP.connected())return;let empty=0,done=0;for(const a of arts){if(!spGenreOK)return;try{const g=await SP.artistGenres(a);done++;if(g.length){const prev=TAGS[a]||[];TAGS[a]=[...prev,...g.slice(0,6).map((x,k)=>[x,8-k])];refine(a);saveTags()}else if(++empty>=40&&empty/done>.9){spGenreOK=false;return}}catch(e){if(e.status===429){await sleep(5000);continue}if(e.status===401||e.status===403){spGenreOK=false;return}}await sleep(260)}})();
  const miss=[];
  for(let i=0;i<arts.length&&!mbDead;i+=12){const batch=arts.slice(i,i+12);let res=null;
    try{res=await mbBatch(batch)}catch(e){mbDead=true;miss.push(...arts.slice(i));break}
    batch.forEach(a=>{const t=res[a]||[];if(t.length&&classify(t)){put(a,t);gDone++}else miss.push(a)});relayout();status();await sleep(1100)}
  await spLoop.catch(()=>{});
  // iTunes for what's left (slow), only for your top albums
  const top=new Set(ALB.map(a=>a.a));let fails=0;
  for(const a of miss){if(FINE[a]&&FINE[a]!=='Everything else'){gDone++;continue}if(!top.has(a)){if(!TAGS[a])put(a,[]);gDone++;continue}
    const it=await itGenre(a);await sleep(2600);if(it===null){if(++fails>=3){gTotal=0;status();relayout();return}gDone++;continue}fails=0;
    put(a,it.map(x=>[x,3]));gDone++;if(gDone%6===0)relayout();status()}
  gTotal=0;status();relayout();
}
const genreOf=al=>{const f=FINE[al.a];if(f&&f!=='Everything else')return f;if(PLGEN[al.a])return PLGEN[al.a];if(f)return f;const g=GEN[al.a];return g&&g!=='?'?OLDMAP[g]||g:null};
const familyOf=g=>FAMILY.get(g)||g;

/* ---------- custom shelves ---------- */
let SHELVES=LS.get('ss-shelves',[{name:'My picks',keys:[]}]);
const saveShelves=()=>{LS.set('ss-shelves',SHELVES);relayout();renderShelves()};

/* =========================================================
   COVERS (Cover Art Archive by album ID, then iTunes)
   ========================================================= */
const TEX=new Map();let coversDone=0;
let active=0;const waitQ=[];
const slot=()=>active<6?(active++,Promise.resolve()):new Promise(r=>waitQ.push(r));
const free=()=>{const n=waitQ.shift();n?n():active--};
async function blobOf(url){const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);try{const r=await fetch(url,{signal:c.signal});return r.ok?await r.blob():null}catch(e){return null}finally{clearTimeout(t)}}
const itHi=[],itLo=[];let itBusy=false;
function itunesArt(a,t,low){return new Promise(res=>{(low?itLo:itHi).push({a,t,res});itPump()})}
async function itPump(){if(itBusy)return;itBusy=true;
  while(itHi.length||itLo.length){const {a,t,res}=itHi.shift()||itLo.shift();let out=null;
    try{const r=await fetch(`https://itunes.apple.com/search?media=music&entity=album&limit=10&term=${encodeURIComponent(a+' '+t)}`);if(r.ok){const j=await r.json(),na=norm(a),nt=norm(t);
      const hits=(j.results||[]).filter(x=>{const xa=norm(x.artistName||'');return xa&&(xa.includes(na)||na.includes(xa))});const hit=hits.find(x=>norm(x.collectionName||'').startsWith(nt.slice(0,12)))||hits[0];
      out=hit&&hit.artworkUrl100?await blobOf(hit.artworkUrl100.replace(/\/\d+x\d+bb\./,'/600x600bb.')):null;out=out||'none'}else if(r.status===403||r.status===429)await sleep(20000)}catch(e){}
    res(out);await sleep(3100)}
  itBusy=false}
/* covers saved on this device: small JPEGs in IndexedDB, plus each cover's main colour */
const CDB=(()=>{let p=null;const open=()=>p=p||new Promise((res,rej)=>{const r=indexedDB.open('scrobble-covers',1);r.onupgradeneeded=()=>r.result.createObjectStore('c');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
  const tx=(mode,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction('c',mode),st=t.objectStore('c');const q=fn(st);t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)}));
  return {get:k=>tx('readonly',st=>st.get(k)),put:(k,v)=>tx('readwrite',st=>st.put(v,k)),keys:()=>tx('readonly',st=>st.getAllKeys()),clear:()=>tx('readwrite',st=>st.clear())}})();
let SAVED=new Set(),NONE=LS.get('ss-cover-none',{}),COLOURS=LS.get('ss-cover-col',{});let colSaveT=0;
const saveCol=(k,c)=>{COLOURS[k]=c;clearTimeout(colSaveT);colSaveT=setTimeout(()=>LS.set('ss-cover-col',COLOURS),1500)};
const markNone=k=>{NONE[k]=Date.now();LS.set('ss-cover-none',NONE)};
const noneRecently=k=>NONE[k]&&Date.now()-NONE[k]<30*864e5;
const shrinkC=document.createElement('canvas');shrinkC.width=shrinkC.height=256;
async function saveCover(al,bm){
  const x=shrinkC.getContext('2d');x.drawImage(bm,0,0,256,256);
  const d=x.getImageData(0,0,256,256).data;let r=0,g=0,b=0,n=0;for(let i=0;i<d.length;i+=4096){r+=d[i];g+=d[i+1];b+=d[i+2];n++}saveCol(al.key,[r/n|0,g/n|0,b/n|0]);
  const blob=await new Promise(z=>shrinkC.toBlob(z,'image/jpeg',.82));if(blob){try{await CDB.put(al.key,blob);SAVED.add(al.key)}catch(e){}}
}
/* fetch a cover from the web: Cover Art Archive by album ID, then iTunes */
async function fetchCover(al,low){
  let b=al.img?await blobOf(al.img):null;if(!b&&al.mb)b=await blobOf(`https://coverartarchive.org/release/${al.mb}/front-250`);
  if(!b){const it=await itunesArt(al.a,al.t,low);if(it==='none'){if(!al.mb||true)markNone(al.key);return null}b=it}
  return b?await createImageBitmap(b).catch(()=>null):null;
}
function sleeveArt(ctx,al,S){
  const h=hueOf(al.t+al.a);ctx.fillStyle=`hsl(${h} 50% 34%)`;ctx.fillRect(0,0,S,S);
  ctx.fillStyle=`hsl(${(h+40)%360} 70% 60%)`;ctx.beginPath();ctx.arc(S*.78,S*.22,S*.13,0,TAU);ctx.fill();
  ctx.fillStyle='#fff';const fs=S*.1;ctx.font=`${fs}px "Archivo Black",sans-serif`;ctx.textBaseline='top';
  const lines=[];let ln='';for(const w of al.t.split(/\s+/)){const t=ln?ln+' '+w:w;if(ctx.measureText(t).width>S*.84&&ln){lines.push(ln);ln=w}else ln=t}lines.push(ln);
  lines.slice(0,4).forEach((l,i)=>ctx.fillText(l,S*.08,S*.42+i*fs*1.1,S*.84));
  ctx.font=`600 ${S*.07}px Archivo,sans-serif`;ctx.globalAlpha=.85;ctx.fillText(al.a,S*.08,S*.86,S*.84);ctx.globalAlpha=1;
}
function singleArt(x,al,S){
  const h=hueOf(al.a+al.t);x.fillStyle=`hsl(${h} 30% 82%)`;x.fillRect(0,0,S,S);x.fillStyle=`hsl(${h} 30% 70%)`;for(let i=0;i<S;i+=16)x.fillRect(0,i,S,6);
  x.fillStyle=`hsl(${(h+180)%360} 55% 42%)`;x.beginPath();x.arc(S/2,S/2,S*.3,0,TAU);x.fill();x.fillStyle='#111';x.beginPath();x.arc(S/2,S/2,S*.04,0,TAU);x.fill();
  x.fillStyle='#fff';x.textAlign='center';x.font=`${S*.075}px "Archivo Black",sans-serif`;wrap(x,al.t,S/2,S*.36,S*.5,S*.085,2);x.font=`600 ${S*.055}px Archivo,sans-serif`;x.fillText(al.a,S/2,S*.68,S*.5);x.textAlign='left';
  x.fillStyle='#170707';x.font=`800 ${S*.06}px Archivo,sans-serif`;x.fillText('7" SINGLE',S*.06,S*.1);
}
let texMade=0;
function tex(al){
  let e=TEX.get(al.key);if(e){TEX.delete(al.key);TEX.set(al.key,e);return e.tex}
  if(++texMade%40===0)texGC();
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');if(al.single)singleArt(x,al,256);else sleeveArt(x,al,256);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  e={tex:t,canvas:c,img:null,state:0};TEX.set(al.key,e);return t;
}
function liveKeys(){const live=new Set(OUT);racks.forEach(r=>r.slots.forEach(m=>{if(m.userData.album)live.add(m.userData.album.key)}));crates.forEach(c=>{if(c.near&&c.f>=0)live.add(c.list[c.f].key)});hands.forEach(h=>{if(h.held)live.add(h.held.al.key)});if(playing)live.add(playing.al.key);return live}
function texGC(){if(TEX.size<460)return;const live=liveKeys();for(const [k,e] of TEX){if(TEX.size<380)break;if(live.has(k)||e.state===1)continue;e.tex.dispose();if(e.img&&e.img.close)e.img.close();TEX.delete(k)}}
function wantCover(al){
  tex(al);const e=TEX.get(al.key);if(e.state||al.single)return;e.state=1;
  (async()=>{
    if(SAVED.has(al.key)){try{const blob=await CDB.get(al.key);const bm=blob&&await createImageBitmap(blob);if(bm){show(bm);return}}catch(e){}}
    if(noneRecently(al.key)){e.state=3;return}
    await slot();try{const bm=await fetchCover(al,false);if(bm){show(bm);saveCover(al,bm)}}finally{free();coversDone++;status()}
  })();
  function show(bm){if(!TEX.has(al.key))return;e.img=bm;const x=e.canvas.getContext('2d');x.drawImage(bm,0,0,256,256);e.tex.needsUpdate=true;e.state=2;posterRefresh();sliceColour(al,bm)}
}

/* =========================================================
   SCENE & PROCEDURAL PBR TEXTURES
   ========================================================= */
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.06;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');

const scene=new THREE.Scene();scene.background=new THREE.Color(0x0c0908);scene.fog=new THREE.FogExp2(0x0d0908,0.032);
const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,0.05,60);camera.rotation.order='YXZ';
const dolly=new THREE.Group();dolly.add(camera);scene.add(dolly);camera.position.y=1.6;dolly.position.set(0,0,-4.6);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});

SFX.init(THREE,camera,scene);
const pmrem=new THREE.PMREMGenerator(renderer);
const envRT=pmrem.fromScene(new RoomEnvironment(renderer),0.04);
scene.environment=envRT.texture;
pmrem.dispose();

/* ---------- warm lamp-lit lighting (at most 2 shadow-casting lights) ---------- */
const hemiMain=new THREE.HemisphereLight(0xffe4c4,0x241612,0.42);scene.add(hemiMain);
const streetSpill=new THREE.DirectionalLight(0x7aa4e6,0.28);streetSpill.position.set(-0.5,3.2,5.5);scene.add(streetSpill);

// 2 shadow-casting SpotLights: shop hero center & listening room turntable/sofa
const shopSpot=new THREE.SpotLight(0xffcf8b,15,10,Math.PI/3,0.75,1.5);
shopSpot.position.set(-0.6,3.05,-4.4);shopSpot.target.position.set(-1.5,0.4,-3.8);
shopSpot.castShadow=true;shopSpot.shadow.mapSize.set(512,512);shopSpot.shadow.bias=-0.0018;shopSpot.shadow.camera.near=0.5;shopSpot.shadow.camera.far=9;
scene.add(shopSpot,shopSpot.target);

const roomSpot=new THREE.SpotLight(0xffa95c,16,8,Math.PI/2.8,0.8,1.5);
roomSpot.position.set(8.5,2.95,-5.1);roomSpot.target.position.set(8.5,0.8,-6.3);
roomSpot.castShadow=true;roomSpot.shadow.mapSize.set(512,512);roomSpot.shadow.bias=-0.0018;roomSpot.shadow.camera.near=0.4;roomSpot.shadow.camera.far=7.5;
scene.add(roomSpot,roomSpot.target);

// Warm non-shadow pools under ceiling & floor lamps (dimmed for DJ nights: POOLS)
const POOLS=[shopSpot];shopSpot.userData.base=shopSpot.intensity;
[[-2.8,2.78,-6.7,0xffc97d,8.5,8.5],[2.8,2.78,-6.7,0xffc97d,8.5,8.5],[2.4,2.78,-2.2,0xffc97d,7.0,7.5],[10.3,1.62,-2.55,0xff9644,7.5,6.5]].forEach(([x,y,z,col,int,dist])=>{
  const l=new THREE.PointLight(col,int,dist,1.6);l.position.set(x,y,z);scene.add(l);l.userData.base=int;POOLS.push(l);
});

/* ---------- procedural textures & normal maps (<= 1024 px) ---------- */
/* canvas signs drawn before the web fonts arrive get redrawn once they do (otherwise the bargain bin and friends stay in a fallback serif) */
let FONTS_OK=false;const LATE=[];
try{document.fonts.addEventListener('loadingdone',()=>{LATE.splice(0).forEach(([c,draw,t])=>{try{const x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);draw(x,c.width,c.height);t.needsUpdate=true}catch(e){}});if(document.fonts.check('20px "Permanent Marker"')&&document.fonts.check('20px "Archivo Black"'))FONTS_OK=true})}catch(e){}
function canvasTex(w,h,draw,rep,linear=false){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);if(!FONTS_OK&&performance.now()<60000)LATE.push([c,draw,t]);t.colorSpace=linear?THREE.NoColorSpace:THREE.SRGBColorSpace;t.anisotropy=4;
  if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t;
}
function heightToNormal(hc,strength=2.0,rep){
  const w=hc.width,h=hc.height,src=hc.getContext('2d').getImageData(0,0,w,h).data;
  const nc=document.createElement('canvas');nc.width=w;nc.height=h;const nx=nc.getContext('2d'),out=nx.createImageData(w,h),d=out.data;
  const lum=(x,y)=>{const xx=(x+w)%w,yy=(y+h)%h;return src[(yy*w+xx)*4]/255};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=(lum(x+1,y)-lum(x-1,y))*strength,dy=(lum(x,y+1)-lum(x,y-1))*strength;
    const len=Math.hypot(dx,dy,1),i=(y*w+x)*4;
    d[i]=((-dx/len)*0.5+0.5)*255;d[i+1]=((-dy/len)*0.5+0.5)*255;d[i+2]=((1/len)*0.5+0.5)*255;d[i+3]=255;
  }
  nx.putImageData(out,0,0);
  const t=new THREE.CanvasTexture(nc);t.colorSpace=THREE.NoColorSpace;t.anisotropy=4;
  if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t;
}
const noise=(x,w,h,a)=>{const id=x.getImageData(0,0,w,h),d=id.data;for(let i=0;i<d.length;i+=4){const n=(Math.random()-.5)*a;d[i]+=n;d[i+1]+=n;d[i+2]+=n}x.putImageData(id,0,0)};

// Wood floor (albedo + normal + roughness)
const woodFloorH=document.createElement('canvas');woodFloorH.width=woodFloorH.height=512;
const woodFloor=canvasTex(1024,1024,(x,w,h)=>{
  const hx=woodFloorH.getContext('2d');hx.fillStyle='#909090';hx.fillRect(0,0,512,512);
  const ph=h/8,hph=512/8;
  for(let i=0;i<8;i++){
    const l=26+Math.random()*11;x.fillStyle=`hsl(${23+Math.random()*7} 46% ${l}%)`;x.fillRect(0,i*ph,w,ph);
    hx.fillStyle=`rgb(${128+((i%3)-1)*14},${128+((i%3)-1)*14},${128+((i%3)-1)*14})`;hx.fillRect(0,i*hph,512,hph);
    for(let k=0;k<30;k++){
      const y=i*ph+Math.random()*ph,hy=y*0.5,c1=y+Math.random()*8-4,c2=y+Math.random()*8-4;
      x.strokeStyle=`rgba(28,14,7,${.1+Math.random()*.14})`;x.lineWidth=1+Math.random()*2;
      x.beginPath();x.moveTo(0,y);x.bezierCurveTo(w*.3,c1,w*.6,c2,w,y);x.stroke();
      hx.strokeStyle=`rgba(80,80,80,.22)`;hx.lineWidth=1;hx.beginPath();hx.moveTo(0,hy);hx.bezierCurveTo(153,c1*.5,307,c2*.5,512,hy);hx.stroke();
    }
    x.fillStyle='rgba(8,4,2,.65)';x.fillRect(0,i*ph,w,4);
    hx.fillStyle='#101010';hx.fillRect(0,i*hph,512,3);
    const off=Math.floor(Math.random()*w);x.fillRect(off,i*ph,4,ph);hx.fillRect(off*.5,i*hph,3,hph);
  }
  noise(x,w,h,16);noise(hx,512,512,18);
},[3,3]);
const woodFloorNorm=heightToNormal(woodFloorH,1.9,[3,3]);
const woodFloorRough=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#969696';x.fillRect(0,0,w,h);for(let i=0;i<8;i++){x.fillStyle=`rgb(${125+Math.random()*45},${125+Math.random()*45},${125+Math.random()*45})`;x.fillRect(0,i*h/8,w,h/8);x.fillStyle='#e5e5e5';x.fillRect(0,i*h/8,w,3)}noise(x,w,h,18)},[3,3],true);

// Polished concrete floor for The Stacks
const concH=document.createElement('canvas');concH.width=concH.height=512;
const concreteFloor=canvasTex(512,512,(x,w,h)=>{
  const hx=concH.getContext('2d');x.fillStyle='#3b3735';x.fillRect(0,0,w,h);hx.fillStyle='#888';x.fillRect(0,0,w,h);
  for(let i=0;i<90;i++){const rx=Math.random()*w,ry=Math.random()*h,rr=20+Math.random()*70;const g=x.createRadialGradient(rx,ry,0,rx,ry,rr);g.addColorStop(0,`rgba(${50+Math.random()*25},${46+Math.random()*22},${44+Math.random()*20},.25)`);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,w,h)}
  x.strokeStyle='rgba(16,14,13,.65)';x.lineWidth=3;x.strokeRect(1.5,1.5,w-3,h-3);x.beginPath();x.moveTo(w/2,0);x.lineTo(w/2,h);x.moveTo(0,h/2);x.lineTo(w,h/2);x.stroke();
  hx.strokeStyle='#222';hx.lineWidth=3;hx.strokeRect(1.5,1.5,w-3,h-3);hx.beginPath();hx.moveTo(w/2,0);hx.lineTo(w/2,h);hx.moveTo(0,h/2);hx.lineTo(w,h/2);hx.stroke();
  noise(x,w,h,20);noise(hx,w,h,20);
},[5,5]);
const concreteNorm=heightToNormal(concH,1.4,[5,5]);
const concreteRough=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#727272';x.fillRect(0,0,w,h);for(let i=0;i<60;i++){x.fillStyle=`rgba(${80+Math.random()*90},${80+Math.random()*90},${80+Math.random()*90},.22)`;x.beginPath();x.arc(Math.random()*w,Math.random()*h,15+Math.random()*55,0,TAU);x.fill()}noise(x,w,h,20)},[5,5],true);

// Worn painted plaster walls + normal map
const plasterH=document.createElement('canvas');plasterH.width=plasterH.height=512;
(()=>{const hx=plasterH.getContext('2d');hx.fillStyle='#808080';hx.fillRect(0,0,512,512);for(let i=0;i<160;i++){hx.fillStyle=`rgba(${100+Math.random()*60},${100+Math.random()*60},${100+Math.random()*60},.14)`;hx.beginPath();hx.arc(Math.random()*512,Math.random()*512,12+Math.random()*40,0,TAU);hx.fill()}noise(hx,512,512,24)})();
const plasterNorm=heightToNormal(plasterH,1.25,[4,2]);
const wallPaint=(hue,sat,l)=>canvasTex(512,512,(x,w,h)=>{
  x.fillStyle=`hsl(${hue} ${sat}% ${l}%)`;x.fillRect(0,0,w,h);
  for(let i=0;i<70;i++){x.fillStyle=`hsla(${hue+Math.random()*6-3} ${sat}% ${l+(Math.random()-.5)*6}% / .18)`;x.beginPath();x.arc(Math.random()*w,Math.random()*h,18+Math.random()*50,0,TAU);x.fill()}
  noise(x,w,h,12);
},[4,2]);

// Exposed brick + normal map
const brickH=document.createElement('canvas');brickH.width=brickH.height=512;
const brick=canvasTex(512,512,(x,w,h)=>{
  const hx=brickH.getContext('2d');x.fillStyle='#2b1d19';x.fillRect(0,0,w,h);hx.fillStyle='#242424';x.fillRect(0,0,w,h);
  const bh=32,bw=96;
  for(let r=0;r<h/bh;r++)for(let c=-1;c<w/bw+1;c++){
    const ox=(r%2)*bw/2,lt=21+Math.random()*12;
    x.fillStyle=`hsl(${8+Math.random()*11} ${34+Math.random()*18}% ${lt}%)`;x.fillRect(c*bw+ox+3,r*bh+3,bw-6,bh-6);
    x.fillStyle=`rgba(0,0,0,${Math.random()*.15})`;x.fillRect(c*bw+ox+3,r*bh+3,bw-6,bh-6);
    const hv=150+Math.random()*55;hx.fillStyle=`rgb(${hv},${hv},${hv})`;hx.fillRect(c*bw+ox+4,r*bh+4,bw-8,bh-8);
  }
  noise(x,w,h,18);noise(hx,w,h,26);
},[6,2]);
const brickNorm=heightToNormal(brickH,3.0,[6,2]);

// Furniture wood grain + normal map
const woodH=document.createElement('canvas');woodH.width=woodH.height=512;
const makeWoodTex=(h0,s0,l0)=>canvasTex(512,512,(x,w,h)=>{
  const hx=woodH.getContext('2d');x.fillStyle=`hsl(${h0} ${s0}% ${l0}%)`;x.fillRect(0,0,w,h);hx.fillStyle='#808080';hx.fillRect(0,0,w,h);
  for(let i=0;i<90;i++){const y=Math.random()*h,dy=Math.random()*12-6;x.strokeStyle=`hsla(${h0-3} ${s0}% ${Math.max(6,l0-10)}% / ${.12+Math.random()*.16})`;x.lineWidth=1+Math.random()*2.5;
    x.beginPath();x.moveTo(0,y);x.bezierCurveTo(w*.33,y+dy,w*.66,y-dy,w,y);x.stroke();
    hx.strokeStyle=`rgba(95,95,95,.25)`;hx.lineWidth=1+Math.random()*2;hx.beginPath();hx.moveTo(0,y);hx.bezierCurveTo(w*.33,y+dy,w*.66,y-dy,w,y);hx.stroke()}
  noise(x,w,h,10);noise(hx,w,h,14);
},[1,1]);
const woodLightTex=makeWoodTex(26,44,34);
const woodDarkTex=makeWoodTex(22,42,18);
const woodCrateTex=makeWoodTex(32,38,44);
const woodNorm=heightToNormal(woodH,1.6,[1,1]);

// Velvet, brushed metal, vinyl grooves, sleeve cardboard edge, rug, strobe dots, AO & glow sprites
const velvetH=document.createElement('canvas');velvetH.width=velvetH.height=256;
const velvetTex=canvasTex(256,256,(x,w,h)=>{
  const hx=velvetH.getContext('2d');x.fillStyle='#8f1820';x.fillRect(0,0,w,h);hx.fillStyle='#808080';x.fillRect(0,0,w,h);
  for(let i=0;i<120;i++){x.fillStyle=`rgba(${110+Math.random()*70},18,26,.16)`;x.beginPath();x.arc(Math.random()*w,Math.random()*h,8+Math.random()*24,0,TAU);x.fill()}
  noise(x,w,h,16);noise(hx,w,h,36);
},[2,2]);
const velvetNorm=heightToNormal(velvetH,1.3,[2,2]);

const metalH=document.createElement('canvas');metalH.width=metalH.height=256;
const brushedMetalTex=canvasTex(256,256,(x,w,h)=>{
  const hx=metalH.getContext('2d');x.fillStyle='#c4c6cc';x.fillRect(0,0,w,h);hx.fillStyle='#808080';x.fillRect(0,0,w,h);
  for(let y=0;y<h;y++){const d=(Math.random()-.5)*22;x.fillStyle=`rgba(${200+d},${202+d},${208+d},.4)`;x.fillRect(0,y,w,1);hx.fillStyle=`rgb(${128+d*1.5},${128+d*1.5},${128+d*1.5})`;hx.fillRect(0,y,w,1)}
},[1,1]);
const brushedMetalNorm=heightToNormal(metalH,1.1,[1,1]);

const vinylH=document.createElement('canvas');vinylH.width=vinylH.height=512;
(()=>{const hx=vinylH.getContext('2d');hx.fillStyle='#808080';hx.fillRect(0,0,512,512);
  for(let r=96;r<252;r+=2){hx.strokeStyle=r%4===0?'#b8b8b8':'#484848';hx.lineWidth=1;hx.beginPath();hx.arc(256,256,r,0,TAU);hx.stroke()}
  hx.strokeStyle='#303030';hx.lineWidth=2;[148,195].forEach(r=>{hx.beginPath();hx.arc(256,256,r,0,TAU);hx.stroke()})})();
const vinylGrooveNorm=heightToNormal(vinylH,2.4);

const edgeTex=canvasTex(128,128,(x,w,h)=>{x.fillStyle='#e5ded1';x.fillRect(0,0,w,h);for(let i=0;i<w;i+=4){x.fillStyle=`rgba(120,100,80,${Math.random()*.12})`;x.fillRect(i,0,2,h)}noise(x,w,h,10)});
const rugH=document.createElement('canvas');rugH.width=rugH.height=256;
const rugTex=canvasTex(512,512,(x,w,h)=>{
  const hx=rugH.getContext('2d');hx.fillStyle='#808080';hx.fillRect(0,0,256,256);
  x.fillStyle='#6c1917';x.fillRect(0,0,w,h);x.strokeStyle='#dda342';x.lineWidth=10;x.strokeRect(24,24,w-48,h-48);x.lineWidth=4;x.strokeRect(48,48,w-96,h-96);
  for(let i=0;i<6;i++){x.save();x.translate(w/2,h/2);x.rotate(i*TAU/6);x.fillStyle=i%2?'#1d3857':'#dda342';x.beginPath();x.ellipse(0,90,30,70,0,0,TAU);x.fill();x.restore()}
  x.fillStyle='rgba(255,255,255,.04)';for(let y=0;y<h;y+=4)x.fillRect(0,y,w,1);
  noise(x,w,h,16);noise(hx,256,256,34);
});
const rugNorm=heightToNormal(rugH,1.2);

const strobeTex=canvasTex(512,64,(x,w,h)=>{
  x.fillStyle='#24262a';x.fillRect(0,0,w,h);
  x.fillStyle='#d5d8de';
  for(let i=0;i<64;i++){const xx=i*(w/64);x.beginPath();x.arc(xx+4,20,2.5,0,TAU);x.fill();x.beginPath();x.arc(xx+4,34,1.6,0,TAU);x.fill();x.beginPath();x.arc(xx+4,46,2.1,0,TAU);x.fill()}
});

// Soft contact shadow, perimeter AO gradient, and radial glow textures
const aoRectTex=canvasTex(256,256,(x,w,h)=>{
  const g=x.createRadialGradient(w/2,h/2,w*.12,w/2,h/2,w*.5);
  g.addColorStop(0,'rgba(6,4,3,.68)');g.addColorStop(0.55,'rgba(6,4,3,.36)');g.addColorStop(1,'rgba(6,4,3,0)');
  x.fillStyle=g;x.fillRect(0,0,w,h);
});
const aoStripTex=canvasTex(128,128,(x,w,h)=>{
  const g=x.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'rgba(5,3,2,.62)');g.addColorStop(0.4,'rgba(5,3,2,.24)');g.addColorStop(1,'rgba(5,3,2,0)');
  x.fillStyle=g;x.fillRect(0,0,w,h);
});
const glowTex=canvasTex(256,256,(x,w,h)=>{
  const g=x.createRadialGradient(w/2,h/2,2,w/2,h/2,w/2);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.28,'rgba(255,255,255,.48)');g.addColorStop(0.65,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g;x.fillRect(0,0,w,h);
});

const M={
  wood:new THREE.MeshStandardMaterial({map:woodLightTex,normalMap:woodNorm,roughness:0.62,metalness:0.04,envMapIntensity:0.35}),
  woodDark:new THREE.MeshStandardMaterial({map:woodDarkTex,normalMap:woodNorm,roughness:0.56,metalness:0.06,envMapIntensity:0.4}),
  crateWood:new THREE.MeshStandardMaterial({map:woodCrateTex,normalMap:woodNorm,roughness:0.74,metalness:0.02,envMapIntensity:0.3}),
  black:new THREE.MeshStandardMaterial({color:0x171414,roughness:0.58,metalness:0.15,envMapIntensity:0.45}),
  edge:new THREE.MeshStandardMaterial({map:edgeTex,roughness:0.84,metalness:0.0,envMapIntensity:0.25}),
  shopWall:new THREE.MeshStandardMaterial({map:wallPaint(164,26,18),normalMap:plasterNorm,roughness:0.88,metalness:0.02,envMapIntensity:0.22}),
  roomWall:new THREE.MeshStandardMaterial({map:wallPaint(16,42,26),normalMap:plasterNorm,roughness:0.86,metalness:0.02,envMapIntensity:0.24}),
  brick:new THREE.MeshStandardMaterial({map:brick,normalMap:brickNorm,roughness:0.9,metalness:0.02,envMapIntensity:0.18,side:THREE.DoubleSide}),
  floor:new THREE.MeshStandardMaterial({map:woodFloor,normalMap:woodFloorNorm,roughnessMap:woodFloorRough,roughness:0.72,metalness:0.04,envMapIntensity:0.45}),
  concrete:new THREE.MeshStandardMaterial({map:concreteFloor,normalMap:concreteNorm,roughnessMap:concreteRough,roughness:0.55,metalness:0.08,envMapIntensity:0.58}),
  ceil:new THREE.MeshStandardMaterial({color:0x161210,roughness:0.92,metalness:0.0,envMapIntensity:0.15}),
  glow:new THREE.MeshBasicMaterial({color:0xfff0d0}),
  red:new THREE.MeshPhysicalMaterial({map:velvetTex,normalMap:velvetNorm,roughness:0.9,metalness:0.0,sheen:0.85,sheenRoughness:0.55,sheenColor:new THREE.Color(0xff7777),envMapIntensity:0.22}),
  metal:new THREE.MeshStandardMaterial({map:brushedMetalTex,normalMap:brushedMetalNorm,roughness:0.28,metalness:0.88,envMapIntensity:0.95}),
  brass:new THREE.MeshStandardMaterial({color:0xd8a84e,roughness:0.32,metalness:0.86,envMapIntensity:0.95}),
  vinyl:new THREE.MeshStandardMaterial({color:0x0b0b0d,normalMap:vinylGrooveNorm,roughness:0.24,metalness:0.16,envMapIntensity:0.92}),
  hit:new THREE.MeshBasicMaterial({visible:false}),
  aoRect:new THREE.MeshBasicMaterial({map:aoRectTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),
  aoStrip:new THREE.MeshBasicMaterial({map:aoStripTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:THREE.DoubleSide}),
};
/* photo textures made with Gemini (textures/): swapped in when they load; the procedural ones above stay as a fallback */
const TXL=new THREE.TextureLoader();
function useTex(mat,name,rep,o={}){
  const prep=(t,srgb)=>{t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t};
  TXL.load(`textures/${name}.jpg`,t=>{const old=mat.map;mat.map=prep(t,true);if(o.color!=null)mat.color.set(o.color);if(o.noRough){mat.roughnessMap=null;mat.roughness=o.noRough}mat.needsUpdate=true;if(old&&old.isTexture)old.dispose()});
  if(o.normal!==false)TXL.load(`textures/${name}-n.jpg`,n=>{const old=mat.normalMap;mat.normalMap=prep(n,false);mat.normalScale&&mat.normalScale.set(o.ns||1,o.ns||1);mat.needsUpdate=true;if(old&&old!==n)old.dispose()});
}
useTex(M.floor,'shop-floor',[3,3],{noRough:.62,ns:.9});
useTex(M.brick,'shop-brick',[6,2],{ns:1.1});
useTex(M.shopWall,'shop-plaster',[4,2],{ns:.7});
useTex(M.wood,'rack-wood',[1,1],{ns:.5,color:0xb98a66});
useTex(M.concrete,'stacks-concrete',[5,5],{noRough:.5,ns:.5,color:0x9a948e});
useTex(M.red,'velvet-red',[2,2],{ns:.6});
const pickables=[];
function box(w,h,d,mat,x,y,z,parent=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m}

/* ---------- geometry merge & contact-shadow helpers ---------- */
function prepGeo(g,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
  const c=g.index?g.toNonIndexed():g.clone();
  c.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),new THREE.Vector3(sx,sy,sz)));
  if(!c.attributes.uv)c.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(c.attributes.position.count*2),2));
  for(const k of Object.keys(c.attributes))if(k!=='position'&&k!=='normal'&&k!=='uv')c.deleteAttribute(k);
  return c;
}
function mergeList(geos,mat,cast=false,recv=false,parent=scene){
  if(!geos.length)return null;
  const g=mergeGeometries(geos,false);geos.forEach(x=>x.dispose());
  const m=new THREE.Mesh(g,mat);m.castShadow=cast;m.receiveShadow=recv;parent.add(m);return m;
}
const shadowList=[]; // queued [x, y, z, w, d, ry]
function addContactShadow(x,y,z,w,d,ry=0){shadowList.push([x,y,z,w,d,ry])}
const wallAOGeos=[];
function addWallAO(x0,z0,x1,z1,y=0.003,w=0.45,flipY=false){
  const len=Math.hypot(x1-x0,z1-z0),ang=Math.atan2(x0-x1,z0-z1)+Math.PI/2;
  const dirX=-Math.sin(ang),dirZ=-Math.cos(ang),cx=(x0+x1)/2+dirX*(w*0.5),cz=(z0+z1)/2+dirZ*(w*0.5);
  wallAOGeos.push(prepGeo(new THREE.PlaneGeometry(len,w),cx,y,cz,flipY?Math.PI/2:-Math.PI/2,ang,0));
}

/* =========================================================
   ROOMS & ARCHITECTURE
   ========================================================= */
const SHOP={x0:-6,x1:6,z0:-9,z1:0},ROOM={x0:6,x1:11,z0:-7,z1:-2},DOOR={z0:-5.3,z1:-3.7},H=3.2;
function floor(x0,x1,z0,z1,mat){const f=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,z1-z0),mat);f.rotation.x=-Math.PI/2;f.position.set((x0+x1)/2,0,(z0+z1)/2);f.receiveShadow=true;f.userData={type:'floor'};scene.add(f);pickables.push(f);return f}
floor(SHOP.x0,SHOP.x1,SHOP.z0,SHOP.z1,M.floor);floor(ROOM.x0,ROOM.x1,ROOM.z0,ROOM.z1,M.floor);floor(5.8,6.2,DOOR.z0,DOOR.z1,M.floor);
const ceil=new THREE.Mesh(new THREE.PlaneGeometry(17,9),M.ceil);ceil.rotation.x=Math.PI/2;ceil.position.set(2.5,H,-4.5);scene.add(ceil);
/* walls have real thickness: the flat face you see (and point at) is unchanged, and a thin box behind it gives solid
   edges at doorways, wall ends and under door lintels, so walls read as walls rather than sheets of paper */
const WALL_T=.22,jambM=new THREE.MeshStandardMaterial({color:0xd6ccbc,roughness:.92}),noM=new THREE.MeshBasicMaterial({visible:false});
function wall(x0,z0,x1,z1,mat,y0=0,y1=H){const len=Math.hypot(x1-x0,z1-z0),w=new THREE.Mesh(new THREE.PlaneGeometry(len,y1-y0),mat);w.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);w.rotation.y=Math.atan2(x0-x1,z0-z1)+Math.PI/2;w.receiveShadow=true;scene.add(w);w.userData={type:'wall'};pickables.push(w);if(y0<=0)EXT.wallSeg.push([x0,z0,x1,z1]);
  {const e=new THREE.Mesh(new THREE.BoxGeometry(len+.002,y1-y0+.002,WALL_T),[jambM,jambM,jambM,jambM,noM,noM]);e.position.copy(w.position);e.rotation.copy(w.rotation);e.translateZ(-WALL_T/2-.001);e.receiveShadow=true;scene.add(e);w.userData.edge=e}return w}
// shop: back, left, front (with entrance), right (with door)
wall(-6,-9,6,-9,M.shopWall);wall(-6,0,-6,-4,M.brick);wall(-6,-6,-6,-9,M.brick);wall(-6,-4,-6,-6,M.brick,2.6,H);box(.12,.12,2.1,M.woodDark,-6,2.6,-5);
wall(6,-9,6,DOOR.z0,M.shopWall);wall(6,DOOR.z1,6,0,M.shopWall);wall(6,DOOR.z0,6,DOOR.z1,M.shopWall,2.3,H);
wall(-6,0,-1.2,0,M.brick);wall(1.2,0,6,0,M.brick);wall(-1.2,0,1.2,0,M.brick,2.5,H);
// listening room: back, right, front, left (shared with shop at x=6)
wall(6,-7,11,-7,M.roomWall);wall(11,-7,11,-2,M.roomWall);wall(11,-2,6,-2,M.roomWall);wall(6,-2,6,DOOR.z1,M.roomWall);wall(6,DOOR.z0,6,-7,M.roomWall);
const room2Ceil=new THREE.Mesh(new THREE.PlaneGeometry(5,5),M.ceil);room2Ceil.rotation.x=Math.PI/2;room2Ceil.position.set(8.5,H,-4.5);scene.add(room2Ceil);

// Skirting boards, door trim & ceiling beams (merged)
(()=>{
  const trim=[];
  const sk=(x0,z0,x1,z1)=>{const len=Math.hypot(x1-x0,z1-z0),ang=Math.atan2(x0-x1,z0-z1)+Math.PI/2;
    trim.push(prepGeo(new THREE.BoxGeometry(len,0.11,0.035),(x0+x1)/2,0.055,(z0+z1)/2,0,ang,0))};
  sk(-6,-9,6,-9);sk(-6,0,-6,-4);sk(-6,-6,-6,-9);sk(6,-9,6,DOOR.z0);sk(6,DOOR.z1,6,0);sk(-6,0,-1.2,0);sk(1.2,0,6,0);
  sk(6,-7,11,-7);sk(11,-7,11,-2);sk(11,-2,6,-2);sk(6,-2,6,DOOR.z1);sk(6,DOOR.z0,6,-7);
  trim.push(prepGeo(new THREE.BoxGeometry(0.14,2.3,0.08),6,1.15,DOOR.z0));
  trim.push(prepGeo(new THREE.BoxGeometry(0.14,2.3,0.08),6,1.15,DOOR.z1));
  trim.push(prepGeo(new THREE.BoxGeometry(0.16,0.1,1.76),6,2.33,-4.5));
  [-1.5,-4.5,-7.5].forEach(z=>trim.push(prepGeo(new THREE.BoxGeometry(12,0.12,0.16),0,H-0.06,z)));
  mergeList(trim,M.woodDark,true,true);
})();

// Perimeter wall-floor & wall-ceiling AO
addWallAO(-6,-9,6,-9);addWallAO(-6,0,-6,-4);addWallAO(-6,-6,-6,-9);addWallAO(6,-9,6,DOOR.z0);addWallAO(6,DOOR.z1,6,0);addWallAO(-6,0,-1.2,0);addWallAO(1.2,0,6,0);
addWallAO(6,-7,11,-7);addWallAO(11,-7,11,-2);addWallAO(11,-2,6,-2);addWallAO(6,-2,6,DOOR.z1);addWallAO(6,DOOR.z0,6,-7);
addWallAO(-6,-9,6,-9,H-0.004,0.35,true);addWallAO(6,-7,11,-7,H-0.004,0.35,true);

// Shop front window: late-night rainy street + framed glass mullions
const street=canvasTex(1024,512,(x,w,h)=>{
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#060d1f');g.addColorStop(0.55,'#151428');g.addColorStop(0.62,'#0c0a12');g.addColorStop(1,'#181020');
  x.fillStyle=g;x.fillRect(0,0,w,h);
  x.fillStyle='#0a0c18';for(let bx=0;bx<w;bx+=88){const bh=110+Math.random()*130;x.fillRect(bx,h*0.62-bh,82,bh);
    for(let wy=h*0.62-bh+18;wy<h*0.58;wy+=26)for(let wx=bx+12;wx<bx+70;wx+=20)if(Math.random()>0.62){x.fillStyle=Math.random()>0.3?'rgba(255,205,120,.55)':'rgba(130,190,255,.4)';x.fillRect(wx,wy,10,14);x.fillStyle='#0a0c18'}}
  for(let i=0;i<55;i++){const rx=Math.random()*w,ry=h*.42+Math.random()*h*.2,r=1.5+Math.random()*3.5,col=i%4===0?'255,90,95':i%3===0?'140,210,255':'255,195,105';
    const rg=x.createRadialGradient(rx,ry,0,rx,ry,r*5);rg.addColorStop(0,`rgba(${col},.85)`);rg.addColorStop(1,`rgba(${col},0)`);x.fillStyle=rg;x.fillRect(rx-r*5,ry-r*5,r*10,r*10);
    x.fillStyle=`rgba(${col},.16)`;x.fillRect(rx-r,h*.63,r*2,h*.37)}
  x.fillStyle='rgba(255,255,255,.06)';x.beginPath();x.moveTo(w*.08,0);x.lineTo(w*.26,0);x.lineTo(w*.14,h);x.lineTo(0,h);x.closePath();x.fill();
});
const door=new THREE.Mesh(new THREE.PlaneGeometry(2.4,2.5),new THREE.MeshBasicMaterial({map:street}));door.position.set(0,1.25,-0.01);door.rotation.y=Math.PI;scene.add(door);
/* daytime: the same street in daylight, faded in over the night view as the clock moves */
const dayStreet=canvasTex(1024,512,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#7fb6e8');g.addColorStop(.6,'#cfe3f2');g.addColorStop(1,'#d9d2c4');x.fillStyle=g;x.fillRect(0,0,w,h);
  x.fillStyle='rgba(255,250,220,.9)';x.beginPath();x.arc(820,80,46,0,6.3);x.fill();for(let k=0;k<5;k++){x.fillStyle='rgba(255,255,255,.75)';x.beginPath();x.ellipse(120+k*190,70+(k%2)*30,70,18,0,0,6.3);x.fill()}
  const cols=['#b6876a','#9c6f57','#c9b29a','#8f8a82','#a85c48','#d8c7a8'];for(let bx=0;bx<w;bx+=110){const bh=170+((bx*37)%120);x.fillStyle=cols[(bx/110|0)%cols.length];x.fillRect(bx,h-bh-60,104,bh);x.fillStyle='rgba(60,80,110,.55)';for(let wy=h-bh-40;wy<h-80;wy+=36)for(let wx=bx+12;wx<bx+92;wx+=26)x.fillRect(wx,wy,16,22)}
  x.fillStyle='#8b8b86';x.fillRect(0,h-60,w,60);x.fillStyle='#a7a7a1';x.fillRect(0,h-60,w,8)});
const dayWin=new THREE.Mesh(new THREE.PlaneGeometry(2.4,2.5),new THREE.MeshBasicMaterial({map:dayStreet,transparent:true,opacity:0}));dayWin.position.set(0,1.25,-0.011);dayWin.rotation.y=Math.PI;dayWin.visible=false;scene.add(dayWin);
let dayK=-1,clubK=0,UNLIT=null,unlitT=0;
/* events: unlit surfaces (cover art, signs, posters) are dimmed too, or they'd glow in the dark; light fixtures and screens are left alone */
function dimUnlit(k){const now=performance.now();if(!UNLIT||now-unlitT>4000){unlitT=now;const seen=new Set(UNLIT||[]);UNLIT=UNLIT||[];scene.traverse(o=>{if((!o.isMesh&&!o.isInstancedMesh)||o.userData.type==='bubble'||o.renderOrder>=20)return;(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(!m||seen.has(m)||!m.isMeshBasicMaterial||m.toneMapped===false||m.blending===THREE.AdditiveBlending)return;seen.add(m);m.userData.baseCol=m.color.clone();UNLIT.push(m)})})}
  const f=1-.68*k;UNLIT.forEach(m=>{if(m.userData.baseCol)m.color.copy(m.userData.baseCol).multiplyScalar(f)})}
function setClub(k){k=Math.max(0,Math.min(1,k));if(Math.abs(k-clubK)<.005)return;clubK=k;dimUnlit(k);const f=1-.88*k;POOLS.forEach(l=>l.intensity=l.userData.base*f);const d=dayK;dayK=-1;setDaylight(d<0?0:d)}
function setDaylight(k){if(Math.abs(k-dayK)<.01)return;dayK=k;const cf=1-.82*clubK;dayWin.material.opacity=k;dayWin.visible=k>.01;hemiMain.intensity=(.42+k*.45)*cf;if(typeof streetSpill!=='undefined'){streetSpill.intensity=(.28+k*1.0)*cf;streetSpill.color.setRGB(.48+k*.52,.64+k*.32,.9-k*.06)}EXT.daylight.forEach(f=>{try{f(k)}catch(e){}})}
box(2.5,.08,.1,M.woodDark,0,2.5,-.05);
box(.06,2.5,.08,M.woodDark,-1.2,1.25,-.04);box(.06,2.5,.08,M.woodDark,1.2,1.25,-.04);box(.04,2.5,.06,M.woodDark,0,1.25,-.03);
box(.65,.025,.04,M.brass,-0.6,1.02,-.06);

// Ceiling pendant light fixtures + warm glowing bulbs + subtle volumetric light cones
const fixtureShades=[],fixtureBulbs=[],fixtureCones=[];
function addPendant(x,yTop,drop,z,coneH=2.1,coneR=1.15){
  const by=yTop-drop;
  fixtureShades.push({x,y:by+0.05,z,cordY:yTop-drop*0.5,cordH:drop});
  fixtureBulbs.push([x,by,z]);
  fixtureCones.push([x,by-coneH*0.5+0.02,z,coneR,coneH]);
}
[-6.5,-2.5].forEach(z=>[-3,0,3].forEach(x=>addPendant(x,H,0.34,z,2.15,1.25)));
addPendant(8.5,H,0.34,-4.5,2.0,1.1);
(()=>{
  const mGeos=[];
  fixtureShades.forEach(f=>{
    mGeos.push(prepGeo(new THREE.CylinderGeometry(0.06,0.06,0.03,12),f.x,f.y+f.cordH*0.5-0.05,f.z));
    mGeos.push(prepGeo(new THREE.CylinderGeometry(0.008,0.008,f.cordH,6),f.x,f.cordY,f.z));
    mGeos.push(prepGeo(new THREE.CylinderGeometry(0.05,0.22,0.14,16,1,false),f.x,f.y,f.z));
  });
  mergeList(mGeos,M.black,false,false);
  const bulbMesh=new THREE.InstancedMesh(new THREE.SphereGeometry(0.042,10,8),new THREE.MeshBasicMaterial({color:0xffefc8}),fixtureBulbs.length);
  const coneMesh=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,20,1,true),new THREE.MeshBasicMaterial({color:0xffcf88,transparent:true,opacity:0.022,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}),fixtureCones.length);
  const m4=new THREE.Matrix4(),q0=new THREE.Quaternion();
  fixtureBulbs.forEach(([x,y,z],i)=>{m4.compose(new THREE.Vector3(x,y,z),q0,new THREE.Vector3(1,1,1));bulbMesh.setMatrixAt(i,m4)});
  fixtureCones.forEach(([x,y,z,r,h],i)=>{m4.compose(new THREE.Vector3(x,y,z),q0,new THREE.Vector3(r,h,r));coneMesh.setMatrixAt(i,m4)});
  bulbMesh.instanceMatrix.needsUpdate=true;coneMesh.instanceMatrix.needsUpdate=true;
  coneMesh.name='cones';scene.add(bulbMesh,coneMesh);
})();

/* ---------- festoon string lights (from the concept art) ---------- */
(()=>{const bulbs=[],pts=[];
  [[-5.7,-1.1,5.7,-1.1],[-5.7,-4.5,5.7,-4.5],[-5.7,-7.9,5.7,-7.9],[-5.6,-1.4,-1.2,-8.6],[5.6,-1.4,1.2,-8.6]].forEach(([x0,z0,x1,z1])=>{
    const N=26,line=[];for(let i=0;i<=N;i++){const t=i/N,y=H-.08-Math.sin(Math.PI*t)*.32;const p=new THREE.Vector3(x0+(x1-x0)*t,y,z0+(z1-z0)*t);line.push(p);if(i%2===1)bulbs.push(p.clone().add(new THREE.Vector3(0,-.05,0)))}
    const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(line),new THREE.LineBasicMaterial({color:0x1a1410}));scene.add(l)});
  const im=new THREE.InstancedMesh(new THREE.SphereGeometry(.032,10,8),new THREE.MeshBasicMaterial({color:0xffe0a0}),bulbs.length);const m4=new THREE.Matrix4();
  bulbs.forEach((p,i)=>{m4.makeTranslation(p.x,p.y,p.z);im.setMatrixAt(i,m4)});im.instanceMatrix.needsUpdate=true;scene.add(im);
  const halo=new THREE.InstancedMesh(new THREE.PlaneGeometry(.22,.22),new THREE.MeshBasicMaterial({map:glowTex,color:0xffc070,transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending}),bulbs.length);
  bulbs.forEach((p,i)=>{m4.makeRotationX(-Math.PI/2).setPosition(p.x,p.y-.01,p.z);halo.setMatrixAt(i,m4)});halo.instanceMatrix.needsUpdate=true;halo.name='cones2';scene.add(halo);
})();

/* ---------- neon sign + wall glow ---------- */
function neon(text,w,h,col='#ff2a3a',core='#ffe6e6'){
  const t=canvasTex(1024,256,(x,W,Hh)=>{
    x.font='116px "Archivo Black",sans-serif';x.textAlign='center';x.textBaseline='middle';
    x.shadowColor=col;x.shadowBlur=42;x.fillStyle=col;for(let i=0;i<3;i++)x.fillText(text,W/2,Hh/2,W*.86);
    x.shadowBlur=12;x.fillStyle=core;x.fillText(text,W/2,Hh/2,W*.86);
  });
  const g=new THREE.Group();
  const front=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(w*1.32,h*1.8),new THREE.MeshBasicMaterial({map:glowTex,color:col,transparent:true,opacity:0.42,depthWrite:false,blending:THREE.AdditiveBlending}));
  halo.position.z=-0.015;g.add(halo,front);return g;
}

/* =========================================================
   RACKS (shared instanced bevelled carpentry)
   ========================================================= */
const COLS=6,ROWS=3,PER=COLS*ROWS,CS=0.3,ROWY=[1.56,1.18,0.80],COLX=[-0.85,-0.51,-0.17,0.17,0.51,0.85];
const SLEEVE=new THREE.BoxGeometry(CS,CS,0.008);
/* green outline = in your collection (plays in full), red = not yours yet (30-second preview) */
let OUTLINES=true;const OWN_M=new THREE.MeshBasicMaterial({color:0x2ee06b}),NOT_M=new THREE.MeshBasicMaterial({color:0xe5303a});
const FRAMEG=new THREE.PlaneGeometry(CS+.026,CS+.026),FRAMEG7=new THREE.PlaneGeometry(.206,.206);
const ownedAl=al=>!!al&&(!EXT.canPlay||EXT.canPlay(al));
function addFrame(m,single){const f=new THREE.Mesh(single?FRAMEG7:FRAMEG,NOT_M);f.position.z=-(single?.0024:.0046);f.visible=false;m.add(f);m.userData.fr=f;return f}
function setFrame(m,al){const f=m&&m.userData.fr;if(!f)return;f.visible=OUTLINES&&!!al;if(al)f.material=ownedAl(al)?OWN_M:NOT_M}
function refreshOwned(){racks.forEach(r=>renderRack(r));if(typeof collRack!=='undefined')renderCollection();crates.forEach(c=>renderCrate(c));EXT.rerender.forEach(f=>{try{f()}catch(e){}})}
const racks=[];
function signTex(){const c=document.createElement('canvas');c.width=1024;c.height=200;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return [c,t]}
function btnTex(ch){return canvasTex(128,128,(x,w,h)=>{x.fillStyle='#ffd23f';x.beginPath();x.arc(64,64,60,0,TAU);x.fill();x.fillStyle='#170707';x.font='96px "Archivo Black",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(ch,64,70)})}
const BTN_L=btnTex('‹'),BTN_R=btnTex('›');

const rackDarkGeo=(()=>{const a=[
  prepGeo(new THREE.BoxGeometry(2.12,0.08,0.44),0,0.04,0.04),
  prepGeo(new THREE.BoxGeometry(2.22,0.5,0.5),0,0.33,0.05),
  prepGeo(new THREE.BoxGeometry(2.26,0.04,0.54),0,0.6,0.05),
  prepGeo(new THREE.BoxGeometry(2.26,0.05,0.07),0,2.21,-0.17),
];
  [-0.72,0,0.72].forEach(x=>a.push(prepGeo(new THREE.BoxGeometry(0.66,0.42,0.016),x,0.34,0.302)));
  ROWY.forEach(y=>a.push(prepGeo(new THREE.BoxGeometry(2.14,0.042,0.014),0,y-CS/2+0.014,-0.032)));
  return mergeGeometries(a,false);
})();
const rackWoodGeo=(()=>{const a=[
  prepGeo(new THREE.BoxGeometry(2.2,1.64,0.04),0,1.38,-0.18),
  prepGeo(new THREE.BoxGeometry(0.045,1.62,0.22),-1.1,1.39,-0.09),
  prepGeo(new THREE.BoxGeometry(0.045,1.62,0.22),1.1,1.39,-0.09),
];
  ROWY.forEach(y=>a.push(prepGeo(new THREE.BoxGeometry(2.14,0.026,0.14),0,y-CS/2-0.01,-0.1)));
  return mergeGeometries(a,false);
})();
const rackBrassGeo=(()=>{const a=[];
  for(let i=0;i<3;i++)a.push(prepGeo(new THREE.BoxGeometry(0.18,0.018,0.022),-0.72+i*0.72,0.44,0.32));
  ROWY.forEach(y=>a.push(prepGeo(new THREE.BoxGeometry(2.14,0.008,0.006),0,y-CS/2+0.036,-0.024)));
  return mergeGeometries(a,false);
})();

function makeRack(x,z,ry){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  const base=box(2.2,.6,.5,M.hit,0,.3,.05,g);base.userData={type:'solid'};pickables.push(base);
  const board=box(2.2,1.65,.04,M.hit,0,1.38,-.18,g);board.userData={type:'solid'};pickables.push(board);
  addContactShadow(x-Math.sin(ry)*0.05,0.003,z+Math.cos(ry)*0.05,2.45,0.75,ry);
  const [sc,st]=signTex();const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.31),new THREE.MeshBasicMaterial({map:st}));sign.position.set(0,1.98,-.15);g.add(sign);
  const mk=(t,dx,dir)=>{const b=new THREE.Mesh(new THREE.CircleGeometry(.1,24),new THREE.MeshBasicMaterial({map:t}));b.position.set(dx,1.98,-.145);b.userData={type:'page',dir};g.add(b);pickables.push(b);return b};
  const r={g,sc,st,slots:[],list:[],name:'',page:0,sub:''};
  r.prev=mk(BTN_L,-0.95,-1);r.next=mk(BTN_R,.95,1);r.prev.userData.rack=r;r.next.userData.rack=r;
  for(let k=0;k<PER;k++){const mats=[M.edge,M.edge,M.edge,M.edge,new THREE.MeshBasicMaterial({color:0xf2f2f2}),M.edge];
    const m=new THREE.Mesh(SLEEVE,mats);m.position.set(COLX[k%COLS],ROWY[k/COLS|0],-.11);m.rotation.x=-.13;m.castShadow=true;m.userData={type:'record',rack:r,k};addFrame(m);g.add(m);pickables.push(m);r.slots.push(m)}
  racks.push(r);return r;
}
// placement: the back wall from the middle outwards, then the side and front walls
const RACKSPOTS=[[0,-8.72,0],[-2.2,-8.72,0],[2.2,-8.72,0],[-4.4,-8.72,0],[4.4,-8.72,0],
  [-5.72,-7.4,Math.PI/2],[5.72,-7.7,-Math.PI/2],[5.72,-1.6,-Math.PI/2],[2.2,-.28,Math.PI],[4.4,-.28,Math.PI],
  [1.6,-3.8,0],[1.6,-4.2,Math.PI],[1.6,-6.2,0],[1.6,-6.6,Math.PI]];
RACKSPOTS.forEach(p=>makeRack(...p));
/* your own records, on the far wall of the listening room (not part of the shop's genre layout) */
const collRack=makeRack(10.72,-4.5,-Math.PI/2);racks.splice(racks.indexOf(collRack),1);
function renderCollection(){const W=window.WORK,keys=W?W.C.owned:[];const l=keys.map(k=>byKey.get(k)).filter(Boolean).sort((a,b)=>sortKey(a.a).localeCompare(sortKey(b.a))||a.t.localeCompare(b.t));
  collRack.list=l;collRack.name='My collection';collRack.sub=l.length?`${l.length} record${l.length===1?'':'s'} you own · plays in full`:'empty: buy records at work to fill it';renderRack(collRack)}
EXT.slotFor.push(al=>areaOf(dolly.position.x)==='room'?collRack.slots.find(m=>m.userData.album===al)||null:null);
EXT.rerender.push(()=>renderCollection());
(()=>{
  const all=[...racks,collRack];
  const dM=new THREE.InstancedMesh(rackDarkGeo,M.woodDark,all.length);
  const wM=new THREE.InstancedMesh(rackWoodGeo,M.wood,all.length);
  const bM=new THREE.InstancedMesh(rackBrassGeo,M.brass,all.length);
  dM.castShadow=dM.receiveShadow=wM.castShadow=wM.receiveShadow=true;
  all.forEach((r,i)=>{r.g.updateMatrixWorld();dM.setMatrixAt(i,r.g.matrixWorld);wM.setMatrixAt(i,r.g.matrixWorld);bM.setMatrixAt(i,r.g.matrixWorld)});
  dM.instanceMatrix.needsUpdate=wM.instanceMatrix.needsUpdate=bM.instanceMatrix.needsUpdate=true;
  scene.add(dM,wM,bM);
})();

function drawSign(r){
  const c=r.sc,x=c.getContext('2d'),pages=Math.max(1,Math.ceil(r.list.length/PER));
  x.fillStyle='#9c1419';x.fillRect(0,0,1024,200);x.fillStyle='#730b0f';x.fillRect(0,182,1024,18);
  x.strokeStyle='rgba(255,210,63,.35)';x.lineWidth=4;x.strokeRect(8,8,1008,184);
  x.fillStyle='#fff6f2';x.textBaseline='middle';x.font='68px "Archivo Black",sans-serif';x.textAlign='center';x.fillText(r.name,512,80,860);
  x.font='800 34px Archivo,sans-serif';x.fillStyle='#ffd23f';x.fillText(`${r.sub?r.sub+' · ':''}${r.plPages&&r.plPages[r.page]?r.plPages[r.page].list.length:r.list.length} records${pages>1?` · page ${r.page+1} of ${pages}`:''}`,512,146,860);
  r.st.needsUpdate=true;r.prev.visible=r.next.visible=pages>1;
}
const OUT=new Set(); // album keys currently out of their racks
function renderRack(r){
  const pages=Math.max(1,Math.ceil(r.list.length/PER));r.page=Math.min(r.page,pages-1);
  if(r.plPages){const pg=r.plPages[r.page];if(pg){r.name='🟢 '+pg.name;r.sub="your Spotify playlist"}}
  r.slots.forEach((m,k)=>{const al=r.list[r.page*PER+k];m.userData.album=al||null;m.visible=!!al&&!OUT.has(al.key);if(al){m.material[4].map=tex(al);m.material[4].needsUpdate=true;wantCover(al)}setFrame(m,al)});
  drawSign(r);
}
function relayout(){
  const lists=[];
  SHELVES.slice(0,2).filter(s=>s.keys.length).forEach(s=>lists.push({name:s.name,sub:'your shelf',list:s.keys.map(k=>byKey.get(k)).filter(Boolean)}));
  lists.push({name:'Your top 18',sub:'staff picks',list:ALB.slice(0,18)});
  lists.push({name:'Recently played',sub:recentSub(),list:recentList()});
  const ord=ORDERS.map(o=>byKey.get(o.key)).filter(Boolean).reverse();if(ord.length)lists.push({name:'Special orders',sub:'ordered in for you',list:ord});
  if(WEEK&&WEEK.keys){const wl=WEEK.keys.map(k=>byKey.get(k)).filter(Boolean);if(wl.length)lists.unshift({name:'New this week',sub:`what you've played lately (${WEEK.src})`,list:wl})}
  (EXT.rackLists||[]).forEach(f=>{try{f(lists)}catch(e){console.warn(e)}});
  if(PL&&PL.lists.length){const pages=PL.lists.map(l=>({name:l.name,list:plAlbums(l)})).filter(p=>p.list.length),flat=[];pages.forEach(p=>{flat.push(...p.list);while(flat.length%PER)flat.push(null)});
    if(pages.length)lists.push({name:'Your playlists',sub:'from Spotify',list:flat,plPages:pages})}
  const g=new Map(),unk=[];(GALB.length?GALB:ALB).forEach(al=>{const b=genreOf(al);if(!b){if(al.i<300||ALB.includes(al))unk.push(al)}else{if(!g.has(b))g.set(b,[]);g.get(b).push(al)}});
  let gl=[...g].sort((a,b)=>(a[0]==='Everything else')-(b[0]==='Everything else')||b[1].length-a[1].length);
  const maxY=Math.max(...Object.keys(D.years).map(Number));
  const old=ALB.filter(al=>{const ar=D.arts.find(x=>x[0]===al.a);return ar&&ar[4]<=maxY-4}).slice(0,36);
  const free=racks.length-lists.length-(old.length?1:0)-SHELVES.slice(2).length;
  const room=Math.max(1,free-(unk.length?1:0));
  // too many genres for the racks: fold the smallest into their family (Shoegaze → Indie & Alternative), then families into each other
  const isFam=n=>[...FAMILY.values()].includes(n);
  const fold=()=>{let k=-1,min=Infinity;gl.forEach((x,i)=>{const v=x[1].length*(isFam(x[0])?2.2:1);if(x[0]!=='Everything else'&&v<min){min=v;k=i}});if(k<0)return false;const [nm,l]=gl.splice(k,1)[0],fam=familyOf(nm);
    let tgt=gl.find(x=>x[0]===fam)||gl.find(x=>x[0]!==nm&&familyOf(x[0])===fam&&x[0]!=='Everything else');
    if(tgt&&tgt[0]!==fam&&familyOf(tgt[0])===fam&&tgt[0]!==fam){tgt[0]=fam}
    if(!tgt){if(fam!==nm){gl.push([fam,l]);return true}tgt=gl.find(x=>x[0]==='Everything else');if(!tgt){tgt=['Everything else',[]];gl.push(tgt)}}
    tgt[1].push(...l);return true};
  gl.forEach(x=>{if(x[1].length<6&&x[0]!=='Everything else'&&familyOf(x[0])!==x[0])x.small=true});
  for(const x of gl.filter(x=>x.small)){const i=gl.indexOf(x),fam=familyOf(x[0]),t=gl.find(y=>y!==x&&(y[0]===fam||familyOf(y[0])===fam));if(t){if(t[0]!==fam&&t[1].length<12)t[0]=fam;t[1].push(...x[1]);gl.splice(i,1)}}
  let guard=60;while(gl.length>room&&guard--&&fold());
  gl.forEach(x=>{x[1].sort((p,q)=>q.n-p.n);if(isFam(x[0])&&gl.some(y=>y!==x&&familyOf(y[0])===x[0]&&y[0]!==x[0]))x[0]='More '+x[0]});gl.sort((a,b)=>(a[0]==='Everything else')-(b[0]==='Everything else')||b[1].length-a[1].length);
  gl.forEach(([n,l])=>lists.push({name:n,sub:n.startsWith('More ')?'the rest of the family':familyOf(n)!==n?familyOf(n):'genre',list:l}));
  SHELVES.slice(2).forEach(s=>lists.push({name:s.name,sub:'your shelf',list:s.keys.map(k=>byKey.get(k)).filter(Boolean)}));
  if(old.length)lists.push({name:'Old flames',sub:'artists you loved years ago',list:old});
  if(unk.length){const left=Math.max(1,racks.length-lists.length),sorted=unk.slice().sort((a,b)=>a.a.localeCompare(b.a)),per=Math.ceil(sorted.length/left);
    for(let i=0;i<left&&i*per<sorted.length;i++){const ch=sorted.slice(i*per,(i+1)*per);lists.push({name:`New in: ${ch[0].a[0].toUpperCase()}–${ch[ch.length-1].a[0].toUpperCase()}`,sub:'still sorting',list:ch})}}
  racks.forEach((r,i)=>{const L=lists[i]||{name:'Coming soon',sub:'',list:[]};const same=(r.plPages?'Your playlists':r.name)===L.name;r.name=L.name;r.sub=L.sub;r.list=L.list;r.plPages=L.plPages||null;if(!same)r.page=0;renderRack(r)});
}
/* =========================================================
   LISTENING ROOM: turntable, speakers, sofa
   ========================================================= */
const rug=new THREE.Mesh(new THREE.PlaneGeometry(2.6,2.6),new THREE.MeshLambertMaterial({map:rugTex}));rug.rotation.x=-Math.PI/2;rug.position.set(8.5,.005,-4.6);scene.add(rug);
TXL.load('textures/room-rug.jpg',t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;rug.material.map=t;rug.material.needsUpdate=true});
box(1.6,.9,.5,M.woodDark,8.5,.45,-6.6);box(1.62,.03,.52,M.wood,8.5,.915,-6.6);
const ampC=document.createElement('canvas');ampC.width=256;ampC.height=96;const ampT=new THREE.CanvasTexture(ampC);ampT.colorSpace=THREE.SRGBColorSpace;
{const g=new THREE.Group();g.position.set(7.92,.93,-6.55);scene.add(g);box(.36,.1,.28,M.black,0,.05,0,g);const d=new THREE.Mesh(new THREE.PlaneGeometry(.2,.075),new THREE.MeshBasicMaterial({map:ampT}));d.position.set(0,.05,.141);g.add(d);
  [-1,1].forEach(dir=>{const b=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.02,20),new THREE.MeshStandardMaterial({color:dir<0?0x9aa0a6:0xffd23f,metalness:.6,roughness:.3}));b.rotation.x=Math.PI/2;b.position.set(dir*.14,.05,.15);b.userData={type:'vol',dir};g.add(b);pickables.push(b);
    const lt=canvasTex(64,64,(x,w,h)=>{x.fillStyle='#170707';x.font='bold 54px Archivo,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(dir<0?'−':'+',w/2,h/2+2)});const lm=new THREE.Mesh(new THREE.CircleGeometry(.024,16),new THREE.MeshBasicMaterial({map:lt,transparent:true}));lm.position.set(dir*.14,.05,.161);g.add(lm)})}
function drawAmp(){const x=ampC.getContext('2d');x.fillStyle='#0d120d';x.fillRect(0,0,256,96);x.fillStyle='#7dff9a';x.font='bold 30px "Courier New",monospace';x.fillText(`VOL ${String(Math.round(QS.vol*100)).padStart(3,' ')}%`,14,40);
  for(let k=0;k<10;k++){x.fillStyle=k<Math.round(QS.vol*10)?(k>7?'#ff5a63':'#7dff9a'):'#1f2a1f';x.fillRect(14+k*23,56,18,26)}ampT.needsUpdate=true}
let duckT=0;
function setVol(v,quiet){QS.vol=Math.max(0,Math.min(1,Math.round(v*20)/20));if(audio)audio.volume=QS.vol*(duckT>0?.2:1);YT.setVolume(QS.vol);saveQS();drawAmp();if(!quiet)toast(`Volume ${Math.round(QS.vol*100)}%${playing&&playing.sp?' (Spotify: use your phone or speaker volume)':''}`);ui()}
function duck(sec){duckT=Math.max(duckT,sec);if(audio)audio.volume=QS.vol*.2}
EXT.pick.vol=(h,hit)=>{setVol(QS.vol+hit.object.userData.dir*.1);buzz(h,.25,20);SFX.play('blip',{vol:.3,rate:hit.object.userData.dir<0?.8:1.3})};
const QUEUE=[],qSleeves=[];
const deck=new THREE.Group();deck.position.set(8.5,.93,-6.55);scene.add(deck);
box(.52,.08,.4,new THREE.MeshPhongMaterial({color:0x2a1a12,shininess:60}),0,.04,0,deck);
const platter=new THREE.Group();platter.position.set(-.06,.09,0);deck.add(platter);
const pm=new THREE.Mesh(new THREE.CylinderGeometry(.155,.155,.02,48),M.metal);platter.add(pm);
const mat=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.004,48),new THREE.MeshLambertMaterial({color:0x222222}));mat.position.y=.012;platter.add(mat);
box(.006,.03,.006,M.metal,0,.02,0,platter);
const arm=new THREE.Group();arm.position.set(.19,.1,-.13);deck.add(arm);
const armBar=box(.012,.012,.25,M.metal,0,.02,.12,arm);box(.03,.012,.04,M.black,0,.015,.25,arm);
const pivot=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.04,16),M.metal);pivot.position.y=.01;arm.add(pivot);
[0,1,2].forEach(i=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(.26,.26),new THREE.MeshBasicMaterial({color:0xffffff}));m.position.set(9.05,1.08+i*.004,-6.72+i*.05);m.rotation.x=-.18;m.visible=false;scene.add(m);qSleeves.push(m)});
const deckHit=new THREE.Mesh(new THREE.BoxGeometry(.7,.45,.6),new THREE.MeshBasicMaterial({visible:false}));deckHit.position.set(0,.15,.05);deckHit.userData={type:'deck'};deck.add(deckHit);pickables.push(deckHit);
function speaker(x){const s=new THREE.Group();s.position.set(x,0,-6.6);scene.add(s);box(.42,1.05,.36,M.black,0,.525,0,s);
  [[.75,.12],[.38,.07]].forEach(([y,r])=>{const c=new THREE.Mesh(new THREE.CircleGeometry(r,32),new THREE.MeshPhongMaterial({color:0x2b2b2b,shininess:30}));c.position.set(0,y,.181);s.add(c)})}
speaker(7.2);speaker(9.8);
box(2.2,.45,.9,M.red,8.5,.225,-2.5);box(2.2,.5,.2,M.red,8.5,.55,-2.1);box(.2,.35,.9,M.red,7.45,.45,-2.5);box(.2,.35,.9,M.red,9.55,.45,-2.5);
const lamp=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,.3,24,1,true),new THREE.MeshBasicMaterial({color:0xffc477,side:THREE.DoubleSide}));lamp.position.set(10.5,1.55,-2.4);scene.add(lamp);box(.03,1.4,.03,M.metal,10.5,.7,-2.4);
// now playing board above the deck
const npC=document.createElement('canvas');npC.width=1024;npC.height=640;const npT=new THREE.CanvasTexture(npC);npT.colorSpace=THREE.SRGBColorSpace;
const npBoard=new THREE.Mesh(new THREE.PlaneGeometry(1.6,1),new THREE.MeshBasicMaterial({map:npT}));npBoard.position.set(8.5,1.9,-6.97);npBoard.userData={type:'np'};pickables.push(npBoard);scene.add(npBoard);
function chipMesh(label,w,col){const t=canvasTex(512,128,(x,W,Hh)=>{x.fillStyle=col;x.beginPath();x.roundRect(4,4,W-8,Hh-8,56);x.fill();x.fillStyle=col==='#1db954'?'#fff':'#170707';x.font='800 54px Archivo,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(label,W/2,Hh/2+3)});
  return new THREE.Mesh(new THREE.PlaneGeometry(w,w/4),new THREE.MeshBasicMaterial({map:t,transparent:true}))}
const spBtn=chipMesh('Open in Spotify',.6,'#1db954');spBtn.position.set(8.2,1.27,-6.96);spBtn.userData={type:'spotify'};scene.add(spBtn);pickables.push(spBtn);
const stopBtn=chipMesh('Stop',.36,'#ffd23f');stopBtn.position.set(8.85,1.27,-6.96);stopBtn.userData={type:'stop'};scene.add(stopBtn);pickables.push(stopBtn);
const NP_ROW0=372,NP_ROWH=44;
function drawNowPlaying(al,line){
  const x=npC.getContext('2d');x.fillStyle='#141010';x.fillRect(0,0,1024,640);x.strokeStyle='#ffd23f';x.lineWidth=6;x.strokeRect(6,6,1012,628);
  if(!al){x.fillStyle='#fff6f2';x.font='60px "Archivo Black",sans-serif';x.fillText('Listening room',40,120);x.font='600 36px Archivo,sans-serif';x.fillStyle='#e8d9d0';
    ['Bring a record over from the shop or The Stacks,','slide the vinyl out and put it on the turntable.','Then tap a song on this board to hear it.'].forEach((l,i)=>x.fillText(l,40,210+i*56));npT.needsUpdate=true;spBtn.visible=stopBtn.visible=false;return}
  const e=TEX.get(al.key);if(e)x.drawImage(e.canvas,30,30,300,300);
  x.fillStyle='#ffd23f';x.font='800 30px Archivo,sans-serif';x.fillText('NOW PLAYING',360,72);
  x.fillStyle='#fff6f2';x.font='50px "Archivo Black",sans-serif';wrap(x,al.t,360,135,630,56,2);
  x.font='600 34px Archivo,sans-serif';x.fillStyle='#e8d9d0';x.fillText(al.a,360,262,630);x.font='600 26px Archivo,sans-serif';x.fillText(line||`${fmt(al.n)} plays`,360,312,630);
  const songs=(al.songs||[]).slice(0,6),cur=playing&&playing.song;
  x.font='800 22px Archivo,sans-serif';x.fillStyle='#ffd23f';x.fillText(songs.length>1?'TAP A SONG':'SONG',30,NP_ROW0-12);
  songs.forEach(([t,n],i)=>{const y=NP_ROW0+i*NP_ROWH;if(t===cur){x.fillStyle='rgba(255,210,63,.22)';x.fillRect(20,y,984,NP_ROWH-4)}
    x.fillStyle=t===cur?'#ffd23f':'#fff6f2';x.font='700 28px Archivo,sans-serif';x.fillText(`${t===cur?'▶ ':''}${t}`,34,y+31,820);x.fillStyle='#bfa9a0';x.textAlign='right';x.fillText(`${fmt(n)} plays`,990,y+31);x.textAlign='left'});
  npT.needsUpdate=true;spBtn.visible=stopBtn.visible=true;
}
function wrap(x,t,X,Y,w,lh,max){const words=t.split(/\s+/),lines=[];let ln='';for(const wd of words){const s=ln?ln+' '+wd:wd;if(x.measureText(s).width>w&&ln){lines.push(ln);ln=wd}else ln=s}lines.push(ln);lines.slice(0,max).forEach((l,i)=>x.fillText(i===max-1&&lines.length>max?l+'…':l,X,Y+i*lh,w))}

/* =========================================================
   THE STACKS: a hall of crate tables holding every album and single, A to Z
   ========================================================= */
const BARGAIN=new Set();const HALL={ok:false,x0:-21.6,z0:-14,z1:4,gaps:[-5]};const crates=[],crateOf=new Map(),BLOCKH=[];
const sortKey=a=>a.toLowerCase().replace(/^the\s+/,'').normalize('NFKD').replace(/[^a-z0-9 ]/g,'').trim()||'#';
const TL=2.9,TD=.9,COLP=3.6,ROWP=4.3,PERSIDE=8,HH=3.6;
let sliceMesh=null;const _m4=new THREE.Matrix4(),_lm=new THREE.Matrix4(),_e=new THREE.Euler(),_col=new THREE.Color();
const short=a=>{const k=sortKey(a);return k==='#'?'#':k.slice(0,2).replace(/^./,c=>c.toUpperCase())};
function buildStacks(){
  const albums=ALL.filter(a=>!a.single).sort((p,q)=>sortKey(p.a).localeCompare(sortKey(q.a))||q.n-p.n);
  const singles=ALL.filter(a=>a.single).sort((p,q)=>sortKey(p.a).localeCompare(sortKey(q.a))||q.n-p.n);
  let per=60,sc=Math.ceil(singles.length/per),need=Math.ceil(albums.length/per)+sc,tables=Math.ceil(need/(PERSIDE*2));
  if(tables>32){per=Math.ceil(albums.length/(32*PERSIDE*2-sc-1));sc=Math.ceil(singles.length/per);tables=32}
  let rows=Math.max(2,Math.ceil(tables/4));if(rows%2)rows++;rows=Math.min(rows,8);
  const cols=Math.min(4,Math.ceil(tables/rows))||1;
  const zc=r=>-5+(r-(rows-1)/2)*ROWP,xc=c=>-6-2.25-c*COLP;
  HALL.z0=zc(0)-ROWP/2-.6;HALL.z1=zc(rows-1)+ROWP/2+.6;HALL.x0=xc(cols-1)-TD/2-2.15;HALL.gaps=[];for(let k=0;k<=rows;k++)HALL.gaps.push(zc(0)-ROWP/2+k*ROWP);HALL.ok=true;
  // the hall itself
  const W=-6-HALL.x0,L=HALL.z1-HALL.z0,cx=(HALL.x0-6)/2,cz=(HALL.z0+HALL.z1)/2;
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(W,L),M.concrete);fl.receiveShadow=true;fl.rotation.x=-Math.PI/2;fl.position.set(cx,0,cz);fl.userData={type:'floor'};scene.add(fl);pickables.push(fl);
  const ce=new THREE.Mesh(new THREE.PlaneGeometry(W,L),M.ceil);ce.rotation.x=Math.PI/2;ce.position.set(cx,HH,cz);scene.add(ce);
  wall(HALL.x0,HALL.z0,HALL.x0,HALL.z1,M.brick,0,HH);wall(HALL.x0,HALL.z0,-6,HALL.z0,M.brick,0,HH);wall(HALL.x0,HALL.z1,-6,HALL.z1,M.brick,0,HH);
  wall(-6,-9,-6,HALL.z0,M.brick,0,HH);wall(-6,0,-6,HALL.z1,M.brick,0,HH);wall(-6,-9,-6,0,M.brick,H,HH);
  for(let c=0;c<=cols;c++){const ax=c===0?-6.9:xc(c-1)-1.8;for(let z=HALL.z0+2;z<HALL.z1-1;z+=4)box(.18,.05,1.6,M.glow,ax,HH-.03,z)}
  [[cx,HH-.4,cz-L/4],[cx,HH-.4,cz+L/4]].forEach(p=>{const l=new THREE.PointLight(0xffd6a0,10,14,1.4);l.position.set(...p);scene.add(l)});
  const ns=neon('THE STACKS · EVERY RECORD A–Z',3.6,.5);ns.position.set(HALL.x0+.02,2.9,cz);ns.rotation.y=Math.PI/2;scene.add(ns);
  const ns2=neon('THE STACKS →',1.6,.4);ns2.position.set(-5.97,2.9,-5);ns2.rotation.y=Math.PI/2;scene.add(ns2);
  [[HALL.x0+.03,1.7,cz-L/3,Math.PI/2],[HALL.x0+.03,1.7,cz+L/3,Math.PI/2],[cx-W/4,1.8,HALL.z0+.03,0],[cx+W/4,1.8,HALL.z0+.03,0],[cx-W/4,1.8,HALL.z1-.03,Math.PI],[cx+W/4,1.8,HALL.z1-.03,Math.PI]].forEach(([x,y,z,r])=>frame(x,y,z,r,.9,1.2));
  // crates, in reading order: each table's east side front to back, then its west side back to front
  const spots=[];
  for(let c=0;c<cols;c++)for(let r=0;r<rows;r++){const tx=xc(c),tz=zc(r);if(spots.length>=need)break;
    const tbl=box(TD,.06,TL,M.wood,tx,.75,tz);[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>box(.06,.72,.06,M.woodDark,tx+a*(TD/2-.05),.36,tz+b*(TL/2-.05)));box(TD-.1,.04,TL-.1,M.woodDark,tx,.22,tz);
    BLOCKH.push([tx-TD/2-.35,tx+TD/2+.35,tz-TL/2-.3,tz+TL/2+.3]);
    const T={tx,tz,crates:[]};
    for(let k=0;k<PERSIDE;k++)spots.push({x:tx+.22,z:tz-TL/2+.18+k*.36,ry:Math.PI/2,T});
    for(let k=PERSIDE-1;k>=0;k--)spots.push({x:tx-.22,z:tz-TL/2+.18+k*.36,ry:-Math.PI/2,T});
  }
  const lists=[];for(let i=0;i<albums.length;i+=per)lists.push(albums.slice(i,i+per));for(let i=0;i<singles.length;i+=per)lists.push(singles.slice(i,i+per));
  // the bargain bin: your least-played albums, £2.99 each, in a crate by the shop's front window
  const low=albums.filter(a=>a.n>0).sort((p,q)=>p.n-q.n||hueOf(p.t)-hueOf(q.t));const bin=low.slice(0,Math.min(48,Math.max(12,Math.floor(low.length*.04))));
  if(bin.length>=6){bin.forEach(a=>BARGAIN.add(a.key));const BT={tx:3.6,tz:-2.5,crates:[],bargain:true};spots.splice(lists.length,0,{x:3.6,z:-2.5,ry:-Math.PI/2,T:BT});lists.push(bin.slice().sort((p,q)=>sortKey(p.a).localeCompare(sortKey(q.a))));
    box(.5,.74,.5,M.woodDark,3.6,.37,-2.5);EXT.block.push([3.25,3.95,-2.8,-2.2]);
    const bt=canvasTex(512,256,(x,w,h)=>{x.fillStyle='#ffd23f';x.fillRect(0,0,w,h);x.strokeStyle='#b3161c';x.lineWidth=14;x.strokeRect(10,10,w-20,h-20);x.fillStyle='#b3161c';x.textAlign='center';x.font='96px "Permanent Marker",cursive';x.fillText('BARGAIN BIN',w/2,112,w-40);x.font='900 64px Archivo,sans-serif';x.fillText('£2.99 each',w/2,200)});
    box(.012,.37,.72,M.woodDark,3.6,1.55,-2.5);[-1,1].forEach(sd=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(.7,.35),new THREE.MeshBasicMaterial({map:bt}));m.position.set(3.6+sd*.0075,1.55,-2.5);m.rotation.y=sd*Math.PI/2;scene.add(m)});box(.02,.55,.02,M.metal,3.6,1.1,-2.5)}
  const total=lists.reduce((a,l)=>a+l.length,0);
  sliceMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:0xffffff}),total);sliceMesh.frustumCulled=false;scene.add(sliceMesh);
  const parts=[[.34,.02,.42,0,.01,0],[.34,.14,.016,0,.07,.205],[.34,.27,.016,0,.135,-.205],[.016,.2,.42,-.17,.1,0],[.016,.2,.42,.17,.1,0]];
  const crateMesh=parts.map(()=>{const m=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),M.wood,lists.length);scene.add(m);return m});
  let start=0;
  lists.forEach((list,ci)=>{const sp=spots[ci];if(!sp)return;
    const g=new THREE.Group();g.position.set(sp.x,.78,sp.z);g.rotation.y=sp.ry;scene.add(g);g.updateMatrixWorld();
    parts.forEach((p,pi)=>{_lm.compose(new THREE.Vector3(p[3],p[4],p[5]),new THREE.Quaternion(),new THREE.Vector3(p[0],p[1],p[2]));_m4.multiplyMatrices(g.matrixWorld,_lm);crateMesh[pi].setMatrixAt(ci,_m4)});
    const single=!!list[0].single,hgt=single?.18:.31;
    const front=new THREE.Mesh(single?SLEEVE7:SLEEVE,[M.edge,M.edge,M.edge,M.edge,new THREE.MeshBasicMaterial({color:0xffffff}),M.edge]);addFrame(front,single);g.add(front);
    const flipBox=new THREE.Mesh(new THREE.BoxGeometry(.34,.42,.3),new THREE.MeshBasicMaterial({visible:false}));flipBox.position.set(0,.22,-.07);g.add(flipBox);
    const c={g,list,start,front,flipBox,idx:0,f:0,single,h:hgt,sp:Math.min(.012,.36/list.length),anim:0,dir:1,near:false,T:sp.T};
    front.userData={type:'record',crate:c};flipBox.userData={type:'crate',crate:c};pickables.push(front,flipBox);
    list.forEach((al,i)=>{crateOf.set(al.key,{crate:c,i});const sc=COLOURS[al.key];if(sc)_col.setRGB(sc[0]/255,sc[1]/255,sc[2]/255,THREE.SRGBColorSpace);else _col.setHSL(hueOf(al.t+al.a)/360,single?.25:.4,single?.72:.32);sliceMesh.setColorAt(start+i,_col)});
    start+=list.length;crates.push(c);sp.T.crates.push(c);renderCrate(c);
  });
  crateMesh.forEach(m=>{m.instanceMatrix.needsUpdate=true});sliceMesh.instanceColor.needsUpdate=true;
  // a hanging sign over every table with its A to Z range
  const seenT=new Set();crates.forEach(c=>{const T=c.T;if(seenT.has(T)||T.bargain)return;seenT.add(T);const a=T.crates[0].list[0],z=T.crates[T.crates.length-1],lst=z.list[z.list.length-1];
    const label=T.crates.some(x=>x.single)&&T.crates.every(x=>x.single)?'7" SINGLES':`${short(a.a)} – ${short(lst.a)}`;
    const t=canvasTex(512,160,(x,w,h)=>{x.fillStyle='#b3161c';x.fillRect(0,0,w,h);x.fillStyle='#fff6f2';x.font='86px "Archivo Black",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(label,w/2,h/2+4,w-30)});
    [0,Math.PI].forEach(r=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.47),new THREE.MeshBasicMaterial({map:t}));m.position.set(T.tx,2.6,T.tz);m.rotation.y=Math.PI/2+r;scene.add(m)});
    box(.01,.5,.01,M.metal,T.tx,3.1,T.tz-.6);box(.01,.5,.01,M.metal,T.tx,3.1,T.tz+.6)});
  STACK_INFO=`${fmt(albums.length)} albums${singles.length?` and ${fmt(singles.length)} singles`:''} in The Stacks`;
}
let STACK_INFO='';
const TILT=-.22,FWD=.42;
function renderCrate(c){
  const L=c.list;let f=Math.min(c.idx,L.length-1);while(f<L.length&&OUT.has(L[f].key))f++;if(f>=L.length){f=Math.min(c.idx,L.length-1);while(f>=0&&OUT.has(L[f].key))f--}c.f=f;
  const w=c.single?.18:.31;
  for(let i=0;i<L.length;i++){
    let z,rx,sc=1;if(OUT.has(L[i].key)||i===f)sc=0;
    if(i<c.idx){z=.185-(c.idx-1-i)*.003;rx=FWD}else{z=.17-(i-c.idx)*c.sp;rx=TILT}
    _e.set(rx,0,0);_lm.compose(new THREE.Vector3(0,.02+c.h/2,z),new THREE.Quaternion().setFromEuler(_e),new THREE.Vector3(w*sc,c.h*sc,.004*sc));_m4.multiplyMatrices(c.g.matrixWorld,_lm);sliceMesh.setMatrixAt(c.start+i,_m4);
  }
  sliceMesh.instanceMatrix.needsUpdate=true;
  if(f<0){c.front.visible=false;return}
  const al=L[f];c.front.visible=true;c.front.userData.album=al;setFrame(c.front,al);c.front.position.set(0,.02+c.h/2,.17-(f-c.idx)*c.sp);c.front.rotation.set(TILT,0,0);
  setFront(c);
}
function setFront(c){const m=c.front.material[4];if(c.f<0)return;const al=c.list[c.f];
  if(c.near||al.single){m.map=tex(al);m.color.set(0xffffff);wantCover(al)}else{m.map=null;_col.setHSL(hueOf(al.t+al.a)/360,.4,.38);m.color.copy(_col)}m.needsUpdate=true}
function flip(c,dir){SFX.play('flip',{obj:c.front,vol:.5,rate:.9+Math.random()*.3});hands.forEach(h=>buzz(h,.18,14));const L=c.list.length;let i=c.idx+dir;if(i<0||i>=L){toast(dir>0?'That’s the back of the crate':'That’s the front of the crate');return}
  c.idx=i;c.anim=.16;c.dir=dir;renderCrate(c);const nx=c.list[c.f+1];if(nx&&c.near)wantCover(nx);if(focusCrate===c)ui()}
function sliceColour(al,bm){const c=crateOf.get(al.key);if(!c)return;if(COLOURS[al.key]){const v=COLOURS[al.key];_col.setRGB(v[0]/255,v[1]/255,v[2]/255,THREE.SRGBColorSpace);sliceMesh.setColorAt(c.crate.start+c.i,_col);sliceMesh.instanceColor.needsUpdate=true;return}const k=document.createElement('canvas');k.width=k.height=4;const x=k.getContext('2d');x.drawImage(bm,0,0,4,4);const d=x.getImageData(0,0,4,4).data;let r=0,g=0,b=0;for(let i=0;i<64;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2]}
  _col.setRGB(r/16/255,g/16/255,b/16/255,THREE.SRGBColorSpace);sliceMesh.setColorAt(c.crate.start+c.i,_col);sliceMesh.instanceColor.needsUpdate=true}
/* covers only for crates near you; far crates show plain coloured fronts */
let focusCrate=null;const _cp=new THREE.Vector3(),_hd2=new THREE.Vector3();
function proximity(){
  if(!crates.length)return;const p=renderer.xr.isPresenting?camera.getWorldPosition(_hd2):dolly.position;
  crates.forEach(c=>{c.g.getWorldPosition(_cp);const d=Math.hypot(_cp.x-p.x,_cp.z-p.z);const near=d<(c.f>=0&&SAVED.has(c.list[c.f].key)?11:7.5);c.front.visible=c.f>=0&&d<20;if(near!==c.near){c.near=near;setFront(c)}c.dist=d});
  if(!renderer.xr.isPresenting){let best=null,bd=2.1;const fx=-Math.sin(yaw),fz=-Math.cos(yaw);
    crates.forEach(c=>{if(c.dist>bd)return;c.g.getWorldPosition(_cp);const dx=_cp.x-p.x,dz=_cp.z-p.z,facing=(dx*fx+dz*fz)/Math.max(.01,Math.hypot(dx,dz));if(facing<.35)return;
      const cf=new THREE.Vector3(0,0,1).applyQuaternion(c.g.quaternion);if(cf.x*dx+cf.z*dz>0)return;bd=c.dist;best=c});
    if(best!==focusCrate){focusCrate=best;ui()}}
}
setInterval(proximity,400);
function crateStand(c){const fwd=new THREE.Vector3(0,0,1).applyQuaternion(c.g.quaternion);const p=c.g.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd,1.0);return [p,Math.atan2(fwd.x,fwd.z)]}

/* =========================================================
   POSTERS
   ========================================================= */
const FRAMES=[];
function frame(x,y,z,ry,w,h){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;scene.add(g);box(w+.06,h+.06,.03,M.black,0,0,0,g);
  const art=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:0x222222}));art.position.z=.017;g.add(art);FRAMES.push({art,w,h});return g}
// above every wall rack, plus the listening room walls
RACKSPOTS.slice(2).forEach(([x,z,ry])=>{if(Math.abs(x)<.1&&z<-8)return;const dz=Math.cos(ry)*-.2,dx=Math.sin(ry)*-.2;frame(x+dx,2.68,z+dz,ry,.5,.66)});
frame(-2.3,1.75,-.04,Math.PI,.75,1.0);
frame(7.1,1.7,-6.97,0,.6,.8);frame(9.9,1.7,-6.97,0,.6,.8);frame(6.03,1.7,-6.35,Math.PI/2,.6,.8);frame(6.03,1.7,-2.65,Math.PI/2,.6,.8);frame(7.6,1.6,-2.03,Math.PI,.8,1.05);frame(9.4,1.6,-2.03,Math.PI,.8,1.05);
const sign=neon('SCROBBLE RECORDS',3.4,.85);sign.position.set(0,2.72,-8.97);scene.add(sign);
const sign2=neon('LISTENING ROOM',1.6,.4);sign2.position.set(5.98,2.72,-4.5);sign2.rotation.y=-Math.PI/2;scene.add(sign2);

function posterCanvas(draw){const c=document.createElement('canvas');c.width=768;c.height=1024;draw(c.getContext('2d'),768,1024);return c}
let dataPosters=[];
function makeDataPosters(){
  const top=D.arts.slice(0,30).map(a=>a[0]),user=D.user==='Samdiddysam'?'Sam':D.user;
  const fest=posterCanvas((x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#2a0f4a');g.addColorStop(1,'#d0141b');x.fillStyle=g;x.fillRect(0,0,w,h);
    x.fillStyle='#ffd23f';x.beginPath();x.arc(w/2,300,190,0,TAU);x.fill();x.textAlign='center';x.fillStyle='#fff';x.font='88px "Permanent Marker",cursive';x.fillText(`${user.toUpperCase()}FEST`,w/2,130);
    x.font='800 26px Archivo,sans-serif';x.fillText('THREE DAYS · ONE LISTENER · NO SLEEP',w/2,175);
    let y=560;[[0,3,52],[3,9,34],[9,18,26],[18,30,20]].forEach(([a,b,fs])=>{x.font=`${fs}px "Archivo Black",sans-serif`;const line=top.slice(a,b).join(' · ');wrap(x,line,w/2,y,w-80,fs*1.25,3);y+=fs*1.25*Math.ceil(x.measureText(line).width/(w-80))+24})});
  const span=new Date(D.hi*1000).getFullYear()-new Date(D.lo*1000).getFullYear()+1;
  let best=0,cur=0;D.days.forEach(n=>{cur=n>0?cur+1:0;best=Math.max(best,cur)});
  const nums=posterCanvas((x,w,h)=>{x.fillStyle='#ffd23f';x.fillRect(0,0,w,h);x.fillStyle='#170707';x.font='150px "Archivo Black",sans-serif';x.textAlign='left';
    [[fmt(D.total),'scrobbles'],[fmt(D.nArt),'artists'],[best+' days','longest streak'],[span+' years','of listening']].forEach(([n,l],i)=>{const y=180+i*220;x.font=`${n.length>7?96:120}px "Archivo Black",sans-serif`;x.fillText(n,50,y);x.font='800 40px Archivo,sans-serif';x.fillText(l.toUpperCase(),56,y+56)})});
  const ob=D.obs&&D.obs[0];
  const obs=posterCanvas((x,w,h)=>{x.fillStyle='#141010';x.fillRect(0,0,w,h);x.fillStyle='#d0141b';for(let r=420;r>40;r-=24){x.beginPath();x.arc(w/2,h/2-60,r,0,TAU);x.strokeStyle=r%48?'#2a1a1a':'#3a2222';x.lineWidth=12;x.stroke()}
    x.textAlign='center';x.fillStyle='#ffd23f';x.font='800 34px Archivo,sans-serif';x.fillText('ON REPEAT',w/2,90);if(!ob)return;
    x.fillStyle='#fff';x.font='70px "Archivo Black",sans-serif';wrap(x,ob[2],w/2,h/2-110,w-100,78,3);x.font='190px "Archivo Black",sans-serif';x.fillStyle='#ff5a63';x.fillText('×'+ob[3],w/2,h-220);
    x.font='600 32px Archivo,sans-serif';x.fillStyle='#e8d9d0';x.fillText(`${ob[1]} · in one day`,w/2,h-120)});
  const grid=posterCanvas(()=>{});grid.isGrid=true;
  dataPosters=[fest,nums,obs,grid];
}
function drawGrid(c){const x=c.getContext('2d');x.fillStyle='#fff6f2';x.fillRect(0,0,768,1024);x.fillStyle='#170707';x.font='64px "Archivo Black",sans-serif';x.fillText('TOP 9',40,100);x.font='800 26px Archivo,sans-serif';x.fillText('MOST PLAYED ALBUMS',44,140);
  ALB.slice(0,9).forEach((al,i)=>{const e=TEX.get(al.key);const s=224,xx=40+(i%3)*(s+12),yy=180+(i/3|0)*(s+12);if(e)x.drawImage(e.canvas,xx,yy,s,s);else{x.fillStyle='#ccc';x.fillRect(xx,yy,s,s)}})}
let artPosters=[],userPosters=[],posterTO=0;
function posterRefresh(){clearTimeout(posterTO);posterTO=setTimeout(assignPosters,800)}
function texFrom(src,aspect){let c=src;
  if(!(src instanceof HTMLCanvasElement)||aspect){let sx=0,sy=0,sw=src.width,sh=src.height;
    if(aspect){const a=sw/sh;if(a>aspect*1.02){sw=sh*aspect;sx=(src.width-sw)/2}else if(a<aspect/1.02){sh=sw/aspect;sy=(src.height-sh)/2}}
    const k=Math.min(1,1024/Math.max(sw,sh));c=document.createElement('canvas');c.width=Math.round(sw*k);c.height=Math.round(sh*k);c.getContext('2d').drawImage(src,sx,sy,sw,sh,0,0,c.width,c.height)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
function assignPosters(){
  const g=dataPosters.find(c=>c.isGrid);if(g)drawGrid(g);
  const pool=[...userPosters,...artPosters,...dataPosters];if(!pool.length)return;
  FRAMES.forEach((f,i)=>{const src=pool[i%pool.length];if(f.src===src&&!(src.isGrid)){return}f.src=src;if(f.art.material.map)f.art.material.map.dispose();f.art.material.map=texFrom(src,f.w/f.h);f.art.material.color.set(0xffffff);f.art.material.needsUpdate=true});
}
/* posters people hang themselves live in IndexedDB on this device */
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('scrobble-showdown',1);r.onupgradeneeded=()=>r.result.createObjectStore('posters',{autoIncrement:true});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function idbAll(){try{const db=await idb();return await new Promise(r=>{const q=db.transaction('posters').objectStore('posters').getAll();q.onsuccess=()=>r(q.result||[]);q.onerror=()=>r([])})}catch(e){return []}}
async function idbAdd(b){const db=await idb();return new Promise(r=>{const t=db.transaction('posters','readwrite');t.objectStore('posters').add(b);t.oncomplete=r})}
async function idbClear(){const db=await idb();return new Promise(r=>{const t=db.transaction('posters','readwrite');t.objectStore('posters').clear();t.oncomplete=r})}
async function loadUserPosters(){const blobs=await idbAll();userPosters=(await Promise.all(blobs.map(b=>createImageBitmap(b).catch(()=>null)))).filter(Boolean);$('plist').textContent=userPosters.length?`${userPosters.length} picture${userPosters.length>1?'s':''} hanging`:'';assignPosters()}
// art posters made with Higgsfield: loaded if their host allows it, otherwise skipped
const ART=['hf_20261203_022203_2e2354b1-0269-4818-909f-d12e4110695a','hf_20261203_022203_bff3a793-b852-46a3-bfd5-3c49bb51c50c','hf_20261203_022203_d7d21aae-ef7e-40a7-9637-4cb6a8741153','hf_20261203_022334_4714bae4-b6c6-4e9a-946f-8cfb6fd6a2aa'];
async function loadArt(){
  const local=await Promise.all([1,2,3,4].map(async i=>{const b=await blobOf(`posters/poster-${i}.jpg`);return b?createImageBitmap(b).catch(()=>null):null}));
  artPosters=local.filter(Boolean);
  {const rem=await Promise.all(ART.map(async n=>{const b=await blobOf(`https://d8j0ntlcm91z4.cloudfront.net/user_3Mqphe3NMeABiwbTkHKKUbYDiLL/${n}.png`);return b?createImageBitmap(b).catch(()=>null):null}));artPosters.push(...rem.filter(Boolean))}
  assignPosters();
}

/* =========================================================
   RECORDS IN HAND
   ========================================================= */
const DISC=new THREE.CylinderGeometry(.147,.147,.0025,48),LABEL=new THREE.CircleGeometry(.05,32),DISC7=new THREE.CylinderGeometry(.088,.088,.0022,40),LABEL7=new THREE.CircleGeometry(.042,28),SLEEVE7=new THREE.BoxGeometry(.18,.18,.004);
/* the back of the sleeve: tracklist split into sides with your plays, when they came into your life, a barcode */
function backTex(al){const ar=D&&D.arts?D.arts.find(x=>x[0]===al.a):null;let hh=0;for(const ch of al.key)hh=(hh*31+ch.charCodeAt(0))>>>0;
  return canvasTex(512,512,(x,w,h)=>{const hue=hueOf(al.t+al.a);x.fillStyle='#f3ede3';x.fillRect(0,0,w,h);x.fillStyle=`hsl(${hue},45%,30%)`;x.fillRect(0,0,w,92);
    x.fillStyle='#fff';x.font='34px "Archivo Black",sans-serif';wrap(x,al.t,22,44,468,36,1);x.font='700 22px Archivo,sans-serif';x.fillStyle='rgba(255,255,255,.85)';x.fillText(al.a,22,80,468);
    x.fillStyle='#5a4a3a';x.font='700 17px Archivo,sans-serif';x.fillText(`${fmt(al.n)} plays${al.single?' · 7" single':' · #'+(al.i+1)+' in your library'}${genreOf(al)?' · '+genreOf(al):''}`,22,120,468);
    const S=(al.songs||[]).slice(0,16),half=Math.ceil(S.length/2),max=Math.max(1,...S.map(t=>t[1]));
    [[S.slice(0,half),'SIDE A',22],[S.slice(half),'SIDE B',264]].forEach(([L,lab,X])=>{if(!L.length)return;x.fillStyle=`hsl(${hue},45%,35%)`;x.font='800 16px Archivo,sans-serif';x.fillText(lab,X,152);
      L.forEach(([t,n],i)=>{const y=178+i*30;x.fillStyle='#170707';x.font='600 15px Archivo,sans-serif';x.fillText(`${i+1}. ${t}`,X,y,170);x.textAlign='right';x.fillStyle='#7a6a5a';x.font='700 13px Archivo,sans-serif';x.fillText(fmt(n),X+226,y);x.textAlign='left';
        x.fillStyle=`hsla(${hue},50%,45%,.35)`;x.fillRect(X,y+5,Math.max(3,200*n/max),3)})});
    if(!S.length){x.fillStyle='#7a6a5a';x.font='italic 600 18px Archivo,sans-serif';x.fillText('No song plays recorded for this one.',22,190)}
    if((al.songs||[]).length>16){x.fillStyle='#7a6a5a';x.font='600 14px Archivo,sans-serif';x.fillText(`+ ${al.songs.length-16} more songs you’ve played`,22,428)}
    x.fillStyle='#5a4a3a';x.font='600 15px Archivo,sans-serif';if(ar)x.fillText(`In your life since ${ar[2]} · ${fmt(ar[1])} ${al.a} plays · peak ${ar[4]}`,22,456,330);
    x.fillText(`SCR-${1000+hh%9000} · Scrobble Records, Nantwich`,22,484,330);
    for(let i=0;i<46;i++){const bw=(hh>>(i%24))&1?3:1.5;x.fillStyle='#170707';x.fillRect(372+i*2.6,440,bw,46)}x.font='600 11px "Courier New",monospace';x.fillText(String(5000000000000+hh%999999999999).slice(0,13),376,500)})}
/* free a record object's own GPU bits when it leaves the world: its back-cover texture and per-record materials.
   Shared things (cover textures from tex(), the sleeve and disc geometry, edge/vinyl/outline materials) stay. */
function disposeRecord(obj){if(!obj||(playing&&playing.obj===obj)||[...hands].some(h=>h.held&&h.held.obj===obj))return;obj.traverse(o=>{if(!o.isMesh)return;if(obj.userData.virtual)o.geometry.dispose();
  [].concat(o.material).forEach(m=>{if(!m||m===M.edge||m===M.vinyl||m===OWN_M||m===NOT_M)return;if(m.userData.ownMap&&m.map)m.map.dispose();m.dispose()})})}
function makeRecord(al){
  const g=new THREE.Group();g.userData.album=al;
  const sg=al.single?SLEEVE7:SLEEVE,sleeve=new THREE.Mesh(sg,[M.edge,M.edge,M.edge,M.edge,new THREE.MeshBasicMaterial({map:tex(al)}),new THREE.MeshLambertMaterial({map:backTex(al)})]);sleeve.material[5].userData.ownMap=true;g.add(sleeve);
  const disc=new THREE.Group();const dm=new THREE.Mesh(al.single?DISC7:DISC,M.vinyl);dm.rotation.x=Math.PI/2;disc.add(dm);
  [1,-1].forEach(s=>{const l=new THREE.Mesh(al.single?LABEL7:LABEL,new THREE.MeshBasicMaterial({map:tex(al)}));l.position.z=s*.0014;if(s<0)l.rotation.y=Math.PI;disc.add(l)});
  disc.userData={album:al};g.add(disc);g.userData.sleeve=sleeve;g.userData.disc=disc;return g;
}
/* ---------- tweens in world space ---------- */
const tweens=[],tasks=[],deckRings=new Map(); /* tasks: per-frame functions that return true when finished */const _p=new THREE.Vector3(),_q=new THREE.Quaternion(),_s=new THREE.Vector3();
function fly(obj,target,dur,done){scene.attach(obj);const t={obj,p0:obj.position.clone(),q0:obj.quaternion.clone(),target,t:0,dur,done};tweens.push(t);return t}
function stepTweens(dt){for(let i=tweens.length-1;i>=0;i--){const t=tweens[i];t.t+=dt;const k=Math.min(1,t.t/t.dur),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;const [tp,tq]=t.target();
  t.obj.position.lerpVectors(t.p0,tp,e);t.obj.quaternion.slerpQuaternions(t.q0,tq,e);if(k>=1){tweens.splice(i,1);t.done&&t.done()}}}
const worldOf=(o,off,rot)=>()=>{o.updateMatrixWorld();const p=off?o.localToWorld(off.clone()):o.getWorldPosition(new THREE.Vector3());const q=o.getWorldQuaternion(new THREE.Quaternion());if(rot)q.multiply(rot);return [p,q]};
function slotFor(al){for(const f of EXT.slotFor){const m=f(al);if(m)return m}for(const r of racks){const m=r.slots.find(s=>s.userData.album===al);if(m)return m}const c=crateOf.get(al.key);return c?c.crate.front:null}
function rerenderFor(al){EXT.rerender.forEach(f=>{try{f(al)}catch(e){}});racks.forEach(r=>{if(r.list.includes(al))renderRack(r)});const c=crateOf.get(al.key);if(c)renderCrate(c.crate)}

/* ---------- hands: the screen, and up to two VR controllers ---------- */
const hands=[];
function makeHand(id,anchorParent,anchorPos,anchorRot){const anchor=new THREE.Object3D();anchor.position.copy(anchorPos);anchor.rotation.copy(anchorRot);anchorParent.add(anchor);const h={id,anchor,held:null,home:null};hands.push(h);return h}
const screenHand=makeHand('screen',camera,new THREE.Vector3(.17,-.2,-.5),new THREE.Euler(.25,-.35,0));
let playing=null,audio=null;

function grab(h,slotMesh,opts={}){
  const al=slotMesh.userData.album;if(!al||h.held)return;
  const rec=makeRecord(al);addFrame(rec.userData.sleeve,al.single);setFrame(rec.userData.sleeve,al);if(al===arrowFor)clearArrow(true);slotMesh.updateMatrixWorld();rec.position.copy(slotMesh.getWorldPosition(_p));rec.quaternion.copy(slotMesh.getWorldQuaternion(_q));scene.add(rec);
  OUT.add(al.key);slotMesh.visible=false;rerenderFor(al);h.home=slotMesh.getWorldPosition(new THREE.Vector3());h.homeQ=slotMesh.getWorldQuaternion(new THREE.Quaternion());
  h.held={kind:'sleeve',al,obj:rec,song:SONGPICK.get(al.key),sticky:opts.sticky!==false};SFX.play('flip',{obj:h.anchor,vol:.6});if(SP.connected()&&!al.single)SP.matchAlbum(al.a,al.t).catch(()=>{});buzz(h,.3,40);
  fly(rec,worldOf(h.anchor),opts.near?.12:.3,()=>{h.anchor.attach(rec);rec.position.set(0,0,0);rec.quaternion.identity()});ui();
}
/* taking the vinyl out, in two pulls: the first slides it halfway out, the second pulls it free.
   The state changes at once; the movement is only for show, so nothing can get stuck. */
function slideTo(disc,x,sec){const x0=disc.position.x;let t=0;tasks.push(dt=>{t+=dt;const k=Math.min(1,t/sec);disc.position.x=x0+(x-x0)*k;return k>=1})}
function flipHeld(h){const H=h&&h.held;if(!H||H.kind!=='sleeve')return toast('Hold a record in its sleeve to flip it over');H.flipped=!H.flipped;const rec=H.obj,r0=rec.rotation.y,r1=H.flipped?Math.PI:0,big=h===screenHand,p0=rec.position.clone(),p1=H.flipped&&big?new THREE.Vector3(-.17,.17,.2):new THREE.Vector3();let t=0;
  SFX.play('sleeve',{obj:h.anchor,vol:.45,rate:1.6});buzz(h,.25,30);tasks.push(dt=>{t+=dt;const k=Math.min(1,t/.35),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;rec.rotation.y=r0+(r1-r0)*e;rec.position.lerpVectors(p0,p1,e);return k>=1});ui()}
function takeOut(h,to,opts={}){
  if(!h.held||h.held.kind!=='sleeve'||h.held.empty)return;to=to||h;if(to!==h&&to.held)return;
  const H=h.held,rec=H.obj,disc=rec.userData.disc,al=H.al,out=al.single?.2:.33;if(!disc)return;if(H.flipped){H.flipped=false;rec.rotation.y=0;rec.position.set(0,0,0)}
  if(to===h&&!opts.full&&H.stage!=='half'){H.stage='half';slideTo(disc,out*.55,.25);buzz(h,.35,40);SFX.play('sleeve',{obj:h.anchor,vol:.5,rate:1.3});ui();return}
  // pull it free
  H.stage='out';buzz(to,.5,50);SFX.play('sleeve',{obj:to.anchor,vol:.6});
  to.anchor.attach(disc);fly(disc,worldOf(to.anchor),.18,()=>{to.anchor.attach(disc);disc.position.set(0,0,0);disc.quaternion.identity()});
  if(to===h){returnHome(rec,h.home,h.homeQ);h.held={kind:'disc',al,obj:disc,home:h.home,homeQ:h.homeQ,song:H.song,sticky:H.sticky}}
  else{H.empty=true;H.stage=null;rec.userData.disc=null;to.held={kind:'disc',al,obj:disc,home:h.home,homeQ:h.homeQ,song:H.song,sticky:false};to.home=h.home;to.homeQ=h.homeQ}
  ui();
}

/* =========================================================
   SHOP COUNTER, CHALKBOARD & DUST MOTES
   ========================================================= */
// counter by the entrance (matches the BLOCK entries) + till
(()=>{
  // the counter stands out from the wall: staff stand behind it (z -1.4 to -0.5), customers queue in front
  const CZ=-1.95;
  const top=box(1.75,.06,.9,M.woodDark,-4.6,1.0,CZ);top.castShadow=top.receiveShadow=true;
  const body=box(1.65,.97,.8,M.wood,-4.6,.485,CZ);body.castShadow=body.receiveShadow=true;
  box(1.67,.08,.02,M.brass,-4.6,.9,CZ-.405);
  const till=box(.42,.2,.36,M.black,-3.95,1.13,CZ);till.castShadow=true;
  const scr=box(.3,.16,.02,M.black,-3.95,1.33,CZ+.1);scr.rotation.x=.35;
  const glow=new THREE.Mesh(new THREE.PlaneGeometry(.26,.12),new THREE.MeshBasicMaterial({color:0x2bd47a}));glow.position.set(-3.95,1.33,CZ+.112);glow.rotation.set(-.35,0,0);scene.add(glow);
  box(1.3,.04,.3,M.woodDark,-4.6,.45,CZ+.25); // shelf on the staff side
  addContactShadow(-4.6,.003,CZ,2.0,1.15,0);
  [-4.75,-4.4].forEach((x,i)=>{const s=box(.3,.02,.3,M.edge,x,1.04+i*.012,CZ+.05);s.rotation.y=.2*i-.1});
})();

// chalkboard above the counter, filled in from your scrobbles
const chalkCanvas=document.createElement('canvas');chalkCanvas.width=1024;chalkCanvas.height=640;
const chalkTex=new THREE.CanvasTexture(chalkCanvas);chalkTex.colorSpace=THREE.SRGBColorSpace;chalkTex.anisotropy=4;
(()=>{
  const g=new THREE.Group();g.position.set(-4.65,2.05,-.04);g.rotation.y=Math.PI;scene.add(g);
  const frame=box(1.66,1.06,.04,M.woodDark,0,0,-.01,g);frame.castShadow=true;
  const b=new THREE.Mesh(new THREE.PlaneGeometry(1.56,.975),new THREE.MeshStandardMaterial({map:chalkTex,roughness:.95,metalness:0,envMapIntensity:.15}));b.position.z=.012;g.add(b);b.userData={type:'shiftboard'};pickables.push(b);
})();
function updateChalkboard(){
  if(EXT.board)return EXT.board();
  const x=chalkCanvas.getContext('2d'),W=1024,Hh=640;
  x.fillStyle='#1d2420';x.fillRect(0,0,W,Hh);
  for(let i=0;i<40;i++){x.fillStyle=`rgba(255,255,255,${.015+Math.random()*.03})`;x.beginPath();x.ellipse(Math.random()*W,Math.random()*Hh,60+Math.random()*160,20+Math.random()*50,Math.random()*TAU,0,TAU);x.fill()}
  const chalk=(t,px,py,size,col='#f2efe6',max=900)=>{x.font=`${size}px "Permanent Marker",cursive`;x.fillStyle=col;x.globalAlpha=.92;x.fillText(t,px,py,max);x.globalAlpha=1};
  x.textBaseline='alphabetic';x.textAlign='center';
  chalk("TODAY'S SPECIALS",W/2,92,66,'#ffd23f');
  x.strokeStyle='rgba(242,239,230,.6)';x.lineWidth=3;x.beginPath();x.moveTo(200,116);x.bezierCurveTo(400,108,620,124,824,112);x.stroke();
  x.textAlign='left';
  const user=D&&D.user?(D.user==='Samdiddysam'?'Sam':D.user):'you';
  const rows=[];
  if(D&&D.arts&&D.arts[0])rows.push(['Artist of the house',D.arts[0][0]]);
  if(ALB[0])rows.push(['Most played record',ALB[0].t]);
  const lastY=D&&D.years?Math.max(...Object.keys(D.years).map(Number)):0;
  const ty=lastY&&D.years[lastY]&&D.years[lastY].top;if(ty)rows.push([`Big in ${lastY}`,Array.isArray(ty)?(Array.isArray(ty[0])?ty[0][0]:ty[0]):String(ty)]);
  rows.push(['In stock',`${fmt(ALL.filter(a=>!a.single).length)} LPs · ${fmt(ALL.filter(a=>a.single).length)} singles`]);
  rows.slice(0,4).forEach(([k,v],i)=>{const y=196+i*104;chalk(k.toUpperCase()+':',70,y,34,'#9fd8c4');chalk(v,90,y+50,46)});
  x.textAlign='right';chalk(`curated for ${user} ♥`,W-60,Hh-34,36,'#ff9a9a');
  chalkTex.needsUpdate=true;
}

// slow dust motes drifting in the lamp light
const MOTE_COUNT=140,motes=[];
for(let i=0;i<MOTE_COUNT;i++){const inRoom=i<30;
  motes.push({x:inRoom?6.4+Math.random()*4.4:-5.5+Math.random()*11,y:.5+Math.random()*2.4,z:inRoom?-6.8+Math.random()*4.6:-8.6+Math.random()*8.2,sp:.15+Math.random()*.35,ph:Math.random()*TAU,sc:.6+Math.random()*.8})}
const moteMesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.005,0),new THREE.MeshBasicMaterial({color:0xffe2b0,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending}),MOTE_COUNT);
moteMesh.frustumCulled=false;scene.add(moteMesh);
function returnHome(obj,home,homeQ,done){const al=obj.userData.album;fly(obj,()=>{const m=slotFor(al);if(m){m.updateMatrixWorld();return [m.getWorldPosition(new THREE.Vector3()),m.getWorldQuaternion(new THREE.Quaternion())]}return [home,homeQ]},.6,()=>{obj.removeFromParent();disposeRecord(obj);
  if(![...hands].some(x=>x.held&&x.held.al===al)&&!(playing&&playing.al===al)){OUT.delete(al.key);rerenderFor(al)}done&&done()})}
/* a customer (or your staff box) takes the record out of your hands */
function takeFromHand(h,to){const H=h.held;if(!H)return null;h.held=null;const objs=[H.obj];
  hands.forEach(o=>{if(o!==h&&o.held&&o.held.al===H.al){objs.push(o.held.obj);o.held=null}});
  objs.forEach(obj=>fly(obj,()=>[to.clone(),obj.getWorldQuaternion(new THREE.Quaternion())],.45,()=>{obj.removeFromParent();disposeRecord(obj)}));
  setTimeout(()=>{if(!(playing&&playing.al===H.al)&&!hands.some(x=>x.held&&x.held.al===H.al)){OUT.delete(H.al.key);rerenderFor(H.al)}},520);ui();return H.al}
function putBack(h){if(!h.held)return;const H=h.held;h.held=null;
  if(H.kind==='disc'){const sh=hands.find(o=>o!==h&&o.held&&o.held.kind==='sleeve'&&o.held.empty&&o.held.al===H.al);
    if(sh){const rec=sh.held.obj;fly(H.obj,worldOf(rec),.22,()=>{rec.attach(H.obj);H.obj.position.set(0,0,0);H.obj.quaternion.identity()});rec.userData.disc=H.obj;sh.held.empty=false;sh.held.stage=null;buzz(sh,.35,35);ui();return}}
  returnHome(H.obj,h.home||H.home,h.homeQ||H.homeQ);ui()}
function deckFor(h,P){if(P)return P;let best=platter,bd=deckDist(h,platter);EXT.decks.forEach(p=>{const d=deckDist(h,p);if(d<bd){bd=d;best=p}});
  if(bd>.42&&areaOf(dolly.position.x)==='home'&&EXT.decks[0])return EXT.decks[0];return best}
/* records you own (or the shop shuffle at work, or free play) play in full; anything else gets a 30-second listening-post preview */
let shuffleNext=false;
let RECENT=LS.get('ss-recent',[]);
function recentList(){const l=RECENT.map(k=>byKey.get(k)).filter(Boolean),seen=new Set(l.map(a=>a.key)),ys=Object.keys(D.years||{}).map(Number).sort((a,b)=>b-a);
  for(const y of ys){for(const [ar,t] of (D.years[y].albs||[])){if(l.length>=36)break;const al=ALB.find(a=>a.a===ar&&a.t===t);if(al&&!seen.has(al.key)){seen.add(al.key);l.push(al)}}if(l.length>=36)break}return l}
function addRecent(al){RECENT=[al.key,...RECENT.filter(k=>k!==al.key)].slice(0,36);LS.set('ss-recent',RECENT);const r=racks.find(r=>r.name==='Recently played');if(r){r.list=recentList();r.sub=recentSub();renderRack(r)}}
const recentSub=()=>RECENT.length?`your last ${Math.min(RECENT.length,36)} spins here, then your latest scrobbles`:'your latest scrobbles';
function place(h,P){
  if(!h.held||h.held.kind!=='disc')return;P=deckFor(h,P);
  if(EXT.deckPlace&&EXT.deckPlace(h,P))return;
  const {obj,al}=h.held,song=h.held.song||null; // null = start the album from track 1
  const full=QS.free||shuffleNext||!EXT.canPlay||EXT.canPlay(al)||!!(EXT.freeDeck&&EXT.freeDeck(P));const viaShuffle=shuffleNext;shuffleNext=false;
  if(full){if(SP.connected())SP.activate();else if(!renderer.xr.isPresenting&&LS.get('ss-autospotify',true))openSpotify(al,song)} // still inside the tap, so pop-up blockers allow it
  h.held=null;addRecent(al);
  if(playing)stop(true);
  playing={al,obj,home:h.home,homeQ:h.homeQ,song,platter:P,preview:!full,shuffle:viaShuffle};
  const flat=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,0));
  fly(obj,worldOf(P,new THREE.Vector3(0,.017,0),flat),.6,()=>{P.attach(obj);if(P===platter)armTarget=-.42;SFX.play('needle',{obj:P,vol:.8});if(playing&&playing.obj===obj){playing.crackle=SFX.play('crackle',{obj:P,vol:.25,loop:true});crackleFade(playing.crackle)}startMusic(al,song)});
  drawNowPlaying(al,full?'Dropping the needle…':'Listening post: 30-second preview');if(!full)toast(`Listening post: a 30-second taste. Buy it from the staff box to hear the whole record${EXT.price?' ('+EXT.price(al)+')':''}.`);ui();
}
/* throw a record: it flies (spinning), bounces off walls, hits people, then finds its way back to its shelf */
const PROJ=[];
function throwHeld(h,v){const H=h.held;if(!H)return;h.held=null;const obj=H.obj;for(let k=tweens.length-1;k>=0;k--)if(tweens[k].obj===obj)tweens.splice(k,1);scene.attach(obj);const home=h.home||H.home,homeQ=h.homeQ||H.homeQ;
  PROJ.push({obj,v:v.clone(),spin:new THREE.Vector3((Math.random()-.5)*6,8+Math.random()*10,(Math.random()-.5)*4),H,home,homeQ,t:0,landed:0,hit:new Set()});SFX.play('whoosh',{obj,vol:.5});buzz(h,.4,40);ui()}
tasks.push(dt=>{for(let i=PROJ.length-1;i>=0;i--){const P=PROJ[i],o=P.obj;P.t+=dt;
  if(!P.landed){P.v.y-=9.8*dt;o.position.addScaledVector(P.v,dt);o.rotation.x+=P.spin.x*dt;o.rotation.y+=P.spin.y*dt;o.rotation.z+=P.spin.z*dt;
    const x=o.position.x,z=o.position.z;if(x<-5.9||x>10.7){P.v.x*=-.4;o.position.x=Math.max(-5.9,Math.min(10.7,x))}if(z<-8.9||z>-.1){P.v.z*=-.4;o.position.z=Math.max(-8.9,Math.min(-.1,z))}if(o.position.y>3.1){P.v.y*=-.3;o.position.y=3.1}
    if(EXT.projectile&&EXT.projectile(o.position,P.v,P.hit)){P.v.multiplyScalar(-.25);P.v.y=Math.abs(P.v.y)*.3}
    if(o.position.y<.02){o.position.y=.02;if(Math.abs(P.v.y)>2){P.v.y*=-.3;P.v.x*=.6;P.v.z*=.6;SFX.play('thud',{obj:o,vol:.3})}else{P.landed=P.t;o.rotation.set(-Math.PI/2,0,Math.random()*6)}}
    if(P.t>4)P.landed=P.t}
  else if(P.t-P.landed>2.2){PROJ.splice(i,1);returnHome(o,P.home,P.homeQ)}}return false});
/* the DJ's records (and quick picks): a vinyl appears on the deck and plays through the same player as the listening room */
function vinylFor(al){const g=new THREE.Group(),v=new THREE.Mesh(new THREE.CylinderGeometry(.135,.135,.004,40),new THREE.MeshStandardMaterial({color:0x0a0a0a,roughness:.35,metalness:.2}));
  const lab=new THREE.Mesh(new THREE.CircleGeometry(.048,28),new THREE.MeshBasicMaterial({map:tex(al)}));lab.rotation.x=-Math.PI/2;lab.position.y=.0025;g.add(v,lab);wantCover(al);g.userData={album:al,virtual:true};return g}
function playVirtual(P,al,song,opts={}){SP.activate();if(playing&&!opts.keep)stop(true);const obj=vinylFor(al);P.add(obj);obj.position.set(0,.012,0);
  playing={al,obj,home:null,homeQ:null,song:song||null,platter:P,preview:false,virtual:true};if(!opts.quiet)SFX.play('needle',{obj:P,vol:.6});startMusic(al,song||null);drawNowPlaying(al,'Dropping the needle…');ui();return playing}
function playDisc(P,rec,opts={}){SP.activate();if(playing)stop(true);const full=QS.free||!EXT.canPlay||EXT.canPlay(rec.al)||!!(EXT.freeDeck&&EXT.freeDeck(P));
  playing={al:rec.al,obj:rec.obj,home:rec.home,homeQ:rec.homeQ,song:rec.song||null,platter:P,preview:!full};addRecent(rec.al);if(!opts.quiet)SFX.play('needle',{obj:P,vol:.8});startMusic(rec.al,rec.song||null);drawNowPlaying(rec.al,'Dropping the needle…');ui()}
/* pick a record up off the shelf and put it on a deck: takes the vinyl out first if it's still in its sleeve */
function playOnDeck(h,P){if(!h.held)return;SP.activate();if(h.held.kind==='sleeve'){takeOut(h,h,{full:true});setTimeout(()=>place(h,P),350)}else place(h,P)}
/* tap the spinning record: outer edge = track 1, towards the label = later tracks, the label itself stops it */
async function needleDrop(P,point){if(!playing)return;if(!point||playing.platter!==P)return stop();const c=P.getWorldPosition(new THREE.Vector3()),r=Math.hypot(point.x-c.x,point.z-c.z);
  if(r>.16||r<.05)return stop();if(playing.sp&&!playing.yt){toast('Needle drops work on previews; Spotify plays the whole album');return}
  const tr=playing.tracks||await albumOrder(playing.al);if(!playing)return;playing.tracks=tr;const ok=tr.filter(x=>x.previewUrl);if(!ok.length)return toast('No track list for this one');
  const k=Math.min(ok.length-1,Math.floor((.16-r)/.11*ok.length));SFX.play('needle',{obj:P,vol:.7});hands.forEach(h=>buzz(h,.3,30));toast(`Needle drop: track ${k+1}, “${ok[k].trackName}”`);playSong(ok[k].trackName)}
function stop(keepBoard){if(!playing)return;const p=playing;playing=null;armTarget=0;if(p.crackle)p.crackle.stop();if(audio){audio.pause();audio=null}if(p.sp)SP.pause();if(p.yt)YT.pause();if(p.virtual){if(p.obj.parent)p.obj.parent.remove(p.obj);disposeRecord(p.obj)}else returnHome(p.obj,p.home,p.homeQ);if(!keepBoard)drawNowPlaying(null);ui()}
let armTarget=0;
/* the needle-drop crackle: just the first few seconds, then it fades away under the music */
function crackleFade(cr){if(!cr||!cr.a)return;try{const g=cr.a.gain.gain,t=cr.a.context.currentTime;g.setValueAtTime(g.value,t+2.5);g.linearRampToValueAtTime(0,t+4)}catch(e){}setTimeout(()=>cr.stop(),4200)}
const firstSong=al=>al.songs&&al.songs[0]?al.songs[0][0]:al.t;
const spotifyURL=(al,song)=>`https://open.spotify.com/search/${encodeURIComponent(al.a+' '+(song&&!al.single?song:al.t))}`;
function openSpotify(al,song){const m=!al.single&&SP.cachedAlbum(al.a,al.t);const w=window.open(m?`https://open.spotify.com/album/${m.id}`:spotifyURL(al,song),'_blank');if(!w)toast('Your browser blocked the pop-up. Tap Open in Spotify.')}
function playSong(song){if(!playing)return;SP.activate();playing.song=song;if(audio){audio.pause();audio=null}drawNowPlaying(playing.al,song?`Finding “${song}”…`:'From the top…');startMusic(playing.al,song);ui()}
/* an album's tracks in their real order (iTunes lookup), cached for the session */
const ORDER=new Map();
async function albumOrder(al){if(ORDER.has(al.key))return ORDER.get(al.key);let out=[];
  try{const na=norm(al.a),nt=norm(al.t);const r=await fetch(`https://itunes.apple.com/search?media=music&entity=album&limit=10&term=${encodeURIComponent(al.a+' '+al.t)}`);const j=await r.json();
    const hit=(j.results||[]).find(x=>norm(x.artistName||'').includes(na.slice(0,8))&&norm(x.collectionName||'').startsWith(nt.slice(0,8)))||(j.results||[]).find(x=>norm(x.artistName||'').includes(na.slice(0,8)));
    if(hit){const r2=await fetch(`https://itunes.apple.com/lookup?id=${hit.collectionId}&entity=song`);const j2=await r2.json();out=(j2.results||[]).filter(x=>x.wrapperType==='track').sort((p,q)=>(p.discNumber-q.discNumber)||(p.trackNumber-q.trackNumber))}}catch(e){}
  ORDER.set(al.key,out);return out}
/* SCROBBLE TV: a screen on the shop's left wall. Whatever YouTube plays shows here: on phones and computers the real video
   is laid over the screen; in VR (where web pages can't show inside the headset) it shows the video's picture and title. */
let tv=null;
function buildTV(){
  const c=document.createElement('canvas');c.width=640;c.height=360;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const g=new THREE.Group();g.position.set(-1.3,2.4,-3.0);scene.add(g);const dark=new THREE.MeshStandardMaterial({color:0x0c0c0e,roughness:.5});
  box(1.72,1.0,.07,dark,0,0,0,g);[-.6,.6].forEach(x=>box(.012,.42,.012,dark,x,.71,0,g));
  const mat=new THREE.MeshBasicMaterial({map:t,toneMapped:false}),scrs=[0,Math.PI].map(r=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.9),mat);m.rotation.y=r;m.position.z=r?-.037:.037;m.userData={type:'tv'};g.add(m);return m});
  tv={c,t,scrs,scr:scrs[0],g,id:'x',img:null,k:0};drawTV();
}
function drawTV(){
  const x=tv.c.getContext('2d'),W=640,H=360,cur=YT.current(),id=cur&&cur.id;x.fillStyle='#07070b';x.fillRect(0,0,W,H);
  if(id&&tv.img&&tv.img.complete&&tv.img.naturalWidth&&tv.img.ok){const z=1.08+.06*Math.sin(tv.k*.15),w=W*z,h=w*9/16;x.drawImage(tv.img,(W-w)/2+Math.sin(tv.k*.1)*12,(H-h)/2,w,h)}
  if(id){x.fillStyle='rgba(0,0,0,.6)';x.fillRect(0,H-56,W,56);x.fillStyle='#ff3d3d';x.fillRect(16,H-40,34,24);x.fillStyle='#fff';x.beginPath();x.moveTo(29,H-35);x.lineTo(40,H-28);x.lineTo(29,H-21);x.fill();
    x.font='700 22px Archivo,sans-serif';x.textAlign='left';x.fillText((cur.title||'Loading…').slice(0,60),62,H-20,W-80);const n=YT.now();if(n&&n.dur){x.fillStyle='#ff3d3d';x.fillRect(0,H-4,W*n.prog/n.dur,4)}}
  else{x.textAlign='center';x.fillStyle='#ff3d3d';x.font='900 54px Archivo,sans-serif';x.fillText('SCROBBLE TV',W/2,H/2-8);x.fillStyle='#b8b0c8';x.font='700 20px Archivo,sans-serif';x.fillText(YT.enabled()?'Music videos play here: YouTube plays your owned records':'Set up YouTube in Music settings for music videos',W/2,H/2+34,W-40)}
  tv.t.needsUpdate=true;
}
const _tvc=[0,1,2,3].map(()=>new THREE.Vector3());
function tvTick(dt){
  if(!tv)return;const cur=YT.current(),id=cur&&cur.id;tv.k+=dt;
  if(id!==tv.id){tv.id=id;tv.img=null;if(id){const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{im.ok=true;drawTV()};im.onerror=()=>{im.ok=false};im.src=YT.thumb(id);tv.img=im}drawTV()}
  tv.tT=(tv.tT||0)-dt;if(tv.tT<=0){tv.tT=id?.25:2;drawTV()}
  // lay the real video over the screen on flat displays when it's in view
  if(!id||renderer.xr.isPresenting||!YT.wantWall()){YT.toWall(null);return}
  const hw=.8,hh=.45,pts=[[-hw,hh],[hw,hh],[hw,-hh],[-hw,-hh]];let ok=true;const out=[];camera.getWorldPosition(_hd);
  tv.scr=tv.scrs.find(m=>{m.updateWorldMatrix(true,false);return new THREE.Vector3(0,0,1).transformDirection(m.matrixWorld).dot(_hd.clone().sub(m.getWorldPosition(new THREE.Vector3())))>0})||tv.scrs[0];
  const to=_hd.clone().sub(tv.scr.getWorldPosition(new THREE.Vector3()));if(to.length()>11)ok=false;
  if(ok)pts.forEach(([px,py],i)=>{const v=_tvc[i].set(px,py,0).applyMatrix4(tv.scr.matrixWorld).project(camera);if(v.z>1||v.z<-1)ok=false;out.push([(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight])});
  if(ok){const xs=out.map(p=>p[0]),ys=out.map(p=>p[1]);if(Math.max(...xs)<0||Math.min(...xs)>innerWidth||Math.max(...ys)<0||Math.min(...ys)>innerHeight)ok=false}
  if(ok){YT.show(true);YT.toWall(out)}else{YT.toWall(null);YT.show(false)}
}
/* which service plays full songs: your choice in Music settings, else whichever is set up */
function musicSrc(){const pref=LS.get('ss-src','auto');if(pref==='youtube'&&YT.enabled())return 'yt';if(SP.connected())return 'sp';if(YT.enabled())return 'yt';return null}
async function ytNext(al){if(!playing||playing.al!==al)return;if(QUEUE.length&&playQueued())return;if(al.single)return stop();
  const tr=playing.tracks||await albumOrder(al);if(!playing||playing.al!==al)return;playing.tracks=tr;const names=tr.map(x=>x.trackName),i=names.findIndex(n=>norm(n)===norm(playing.song||names[0]));
  if(i>=0&&i<names.length-1)playSong(names[i+1]);else{toast(`That's the end of “${al.t}”.`);stop()}}
async function startMusic(al,song){
  const preview=playing&&playing.preview;
  if(!preview&&musicSrc()==='yt'){
    drawNowPlaying(al,'Finding it on YouTube…');
    try{let name=song;if(!name){if(al.single)name=al.t;else{const tr=await albumOrder(al);if(playing&&playing.al===al)playing.tracks=tr;name=(tr[0]&&tr[0].trackName)||firstSong(al)}}
      const v=await YT.findSong(al.a,name);if(!v)throw new Error(`Couldn’t find “${name}” on YouTube.`);if(!playing||playing.al!==al||playing.song!==song)return;
      if(audio){audio.pause();audio=null}if(!song)playing.song=null;await YT.play(v.id,err=>{if(err)toast(YT.problem());ytNext(al)});YT.setVolume(QS.vol);playing.yt=v;playing.ytSong=name;drawNowPlaying(al,`On YouTube: “${v.title}”`);ui();return}
    catch(e){if(!playing||playing.al!==al)return;toast(e.message);drawNowPlaying(al,e.message.slice(0,60))}
  }
  if(SP.connected()&&!preview&&!(playing&&playing.yt)&&musicSrc()!=='yt'){
    drawNowPlaying(al,'Finding it on Spotify…');
    try{const r=await SP.play({artist:al.a,album:al.t,song,single:al.single,device:LS.get('ss-sp-dev','')});
      if(!playing||playing.al!==al||playing.song!==song)return;playing.sp=true;drawNowPlaying(al,`On Spotify: “${r.track}” on ${r.device}`);spStatus();return}
    catch(e){if(!playing||playing.al!==al)return;toast(e.message);drawNowPlaying(al,e.message.slice(0,60))}
  }
  try{const na=norm(al.a),nt=norm(al.t);let s2=null;
    if(!song&&!al.single){ // no song picked: the album's real track 1, from its iTunes track list
      const tr=await albumOrder(al);if(playing&&playing.al===al)playing.tracks=tr;s2=tr.find(x=>x.previewUrl)||null}
    if(!s2){const q=song||al.t,ns=norm(q);const r=await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=20&term=${encodeURIComponent(al.a+' '+q)}`);const j=await r.json();
      const songs=(j.results||[]).filter(x=>x.previewUrl&&norm(x.artistName||'').includes(na.slice(0,8)));
      s2=songs.find(x=>norm(x.trackName||'').startsWith(ns.slice(0,12))&&norm(x.collectionName||'').startsWith(nt.slice(0,8)))||songs.find(x=>norm(x.trackName||'').startsWith(ns.slice(0,12)))||songs[0]}
    if(!playing||playing.al!==al||(song&&playing.song!==song))return;
    if(!s2){drawNowPlaying(al,'No preview found. Play it in Spotify.');return}
    if(audio)audio.pause();
    const dj=playing&&playing.shuffle&&EXT.autoDJ&&EXT.autoDJ();const mk=cors=>{const a=new Audio();if(cors)a.crossOrigin='anonymous';a.src=s2.previewUrl;a.preservesPitch=false;a.loop=!preview&&!dj&&!QUEUE.length;a.volume=QS.vol;a.addEventListener('ended',()=>{if(a._xf)return;if(QUEUE.length&&playQueued())return;if(dj&&playing&&playing.shuffle&&EXT.trackEnd)EXT.trackEnd()});return a};
    audio=mk(QS.spatial);try{await audio.play()}catch(e){audio=mk(false);await audio.play()}
    if(playing&&preview)playing.pvStart=performance.now();
    if(playing&&playing.platter)SFX.musicFrom(audio,playing.platter,playing.platter===platter||areaOf(dolly.position.x)!=='home'?EXT.speakers.flatMap(f=>f()):[]);
    const p0=playing,tok=(p0.pvTok=(p0.pvTok||0)+1);if(preview)setTimeout(()=>{if(playing===p0&&p0.pvTok===tok){if(QUEUE.length&&playQueued())return;stop();toast(`That was the 30-second listening post. Own “${al.t}” to hear all of it.`)}},30000);
    drawNowPlaying(al,preview?`Listening post (30s): “${s2.trackName}”`:`Preview: “${s2.trackName}”`);
  }catch(e){if(playing&&playing.al===al)drawNowPlaying(al,'Preview unavailable here. Play it in Spotify.')}
}
function onSpState(st){
  if(!st||!playing||!playing.sp)return;const t=st.track_window&&st.track_window.current_track;if(!t)return;
  const n=x=>norm(x).replace(/remaster.*$/,''),sg=(playing.al.songs||[]).find(([x])=>n(x)===n(t.name));
  if(sg&&sg[0]!==playing.song){playing.song=sg[0];drawNowPlaying(playing.al,`On Spotify: “${t.name}” on the turntable`);ui()}
}
async function spStatus(){
  const on=SP.connected();$('spgo').hidden=on;$('spout').hidden=!on;$('spdevw').hidden=!on;$('bsp').textContent=on||YT.enabled()?'Music ✓':'Music';ytStatus();
  if(!SP.enabled()){$('spst').textContent='Add a Spotify Client ID to config.js to turn this on.';$('spgo').hidden=true;return}
  if(!on){$('spst').textContent='Connect Spotify and the turntable plays the real album, from the song you choose.';return}
  $('spst').textContent=SP.sdkReady()?'Connected. The turntable can play right here in this browser.':SP.sdkProblem()?`Connected. This browser can’t play Spotify itself (${SP.sdkProblem()}), so pick your phone, speaker or computer below.`:'Connected. Getting the turntable ready…';
  let list=[];try{list=await SP.devices()}catch(e){$('spst').textContent=e.message}
  const pref=LS.get('ss-sp-dev','');const opts=[['','Whatever is playing Spotify now']];if(SP.sdkReady())opts.unshift(['turntable','The turntable (this browser)']);
  list.filter(d=>d.name!=='Scrobble Records turntable').forEach(d=>opts.push([d.id,`${d.name} (${d.type.toLowerCase()})${d.is_active?' · active':''}`]));
  $('spdev').innerHTML='';opts.forEach(([v,l])=>{const o=document.createElement('option');o.value=v;o.textContent=l;if(v===pref)o.selected=true;$('spdev').appendChild(o)});
}
function addToShelf(al,idx=0){const s=SHELVES[idx];if(!s)return;if(!s.keys.includes(al.key)){s.keys.push(al.key);saveShelves();toast(`Added to ${s.name}`)}else toast(`Already on ${s.name}`)}
function buzz(h,i,ms){try{const gp=h.src&&h.src.gamepad;gp&&gp.hapticActuators&&gp.hapticActuators[0]&&gp.hapticActuators[0].pulse(i,ms)}catch(e){}}

/* ---------- one action handler for every hand ---------- */
function act(h,hit,point){
  const u=hit?hit.object.userData:{};
  if(EXT.pick[u.type])return EXT.pick[u.type](h,hit,point);
  if(u.type==='page'){const r=u.rack,p=Math.max(1,Math.ceil(r.list.length/PER));r.page=(r.page+u.dir+p)%p;renderRack(r);return}
  if(u.type==='spotify'&&playing)return openSpotify(playing.al,playing.song);
  if(u.type==='np'&&playing&&hit.uv){const row=Math.floor(((1-hit.uv.y)*640-NP_ROW0)/NP_ROWH),sg=(playing.al.songs||[])[row];if(row>=0&&row<6&&sg)return playSong(sg[0]);return}
  if(u.type==='stop')return stop();
  if(u.type==='pad')return u.go();
  if(h.held){
    if(h.held.kind==='disc'&&(u.type==='deck'||nearDeck(h)))return place(h,u.platter);
    if(h.held.kind==='sleeve'&&(u.type==='record'||u.type==='solid'||!hit))return takeOut(h);
    if(u.type==='floor')return go(point);
    if(h.held.kind==='disc')toast(areaOf(dolly.position.x)==='home'?'Tap your record player to play it':'Take the vinyl to the turntable in the listening room');
    return;
  }
  if(u.type==='crate')return flip(u.crate,1);
  if(u.type==='record'&&hit.object.visible)return grab(h,hit.object);
  if(u.type==='deck'&&playing)return needleDrop(u.platter||platter,point);
  if(u.type==='floor')return go(point);
}
const _dp=new THREE.Vector3();
function deckDist(h,P){h.anchor.getWorldPosition(_p);if(P){P.getWorldPosition(_dp);return _p.distanceTo(_dp)}let d=_p.distanceTo(platter.getWorldPosition(_dp));EXT.decks.forEach(q=>{d=Math.min(d,_p.distanceTo(q.getWorldPosition(_dp)))});return d}
function nearDeck(h){return deckDist(h)<.42}

/* =========================================================
   MOVEMENT
   ========================================================= */
const BLOCK=[[.45,2.75,-4.5,-3.5],[.45,2.75,-6.9,-5.9],[7.25,9.75,-2.95,-2],[7.55,9.45,-7,-6.2],[6.85,7.55,-7,-6.25],[9.45,10.15,-7,-6.25],[-5.55,-3.65,-2.45,-1.45]];
function walkable(x,z){
  if(EXT.block.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d))return false;
  if(EXT.walk.some(f=>f(x,z)))return true;
  if(BLOCK.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d))return false;
  if(x>SHOP.x0+.8&&x<SHOP.x1-.8&&z>SHOP.z0+.8&&z<SHOP.z1-.45)return true;
  if(x>ROOM.x0+.35&&x<ROOM.x1-.35&&z>ROOM.z0+.35&&z<ROOM.z1-.35)return true;
  if(x>=SHOP.x1-1.1&&x<=ROOM.x0+.9&&z>DOOR.z0+.25&&z<DOOR.z1-.25)return true;
  if(x>=-7.1&&x<=-5&&z>-5.75&&z<-4.25)return true;
  if(HALL.ok&&x>HALL.x0+.5&&x<-6.5&&z>HALL.z0+.5&&z<HALL.z1-.5)return !BLOCKH.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d);
  return false;
}
/* where a BODY (an NPC being carried, thrown or shoved) can be: much closer to walls than you're allowed to walk, but never
   inside a rack/counter/the stairs, never outside the rooms, and never across a wall line */
const inSolid=(x,z)=>BLOCK.some(([a,b,c,d])=>x>a-.1&&x<b+.1&&z>c-.1&&z<d+.1)||EXT.block.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d)||BLOCKH.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d)||(x>9.9&&x<11&&z>-6.25&&z<-3.3);
const inRooms=(x,z)=>(x>SHOP.x0+.22&&x<SHOP.x1-.22&&z>SHOP.z0+.22&&z<SHOP.z1-.22)||(x>ROOM.x0+.2&&x<ROOM.x1-.2&&z>ROOM.z0+.2&&z<ROOM.z1-.2)||(x>=SHOP.x1-.5&&x<=ROOM.x0+.5&&z>DOOR.z0+.15&&z<DOOR.z1-.15)||(x>=-7.1&&x<=-5.6&&z>-5.85&&z<-4.15)||(HALL.ok&&x>HALL.x0+.3&&x<-6.2&&z>HALL.z0+.3&&z<HALL.z1-.3)||(x>14.2&&x<19.3&&z>-7.3&&z<-2.7);
function bodyOk(x0,z0,x1,z1){return inRooms(x1,z1)&&!inSolid(x1,z1)&&!wallCross(x0,z0,x1,z1)}
const ceilAt=x=>x>12.5?2.55:H-.06;
const areaOf=x=>x>12.5?'home':x<-6?'hall':x>6?'room':'shop';
const inRoom=()=>dolly.position.x>6;
let path=[],yaw=0,pitch=0;
function go(p){if(!p)return;const tgt=new THREE.Vector3(p.x,0,p.z);if(!walkable(tgt.x,tgt.z))return;
  if(renderer.xr.isPresenting){dolly.position.set(tgt.x,0,tgt.z);return}
  if((areaOf(tgt.x)==='home')!==(areaOf(dolly.position.x)==='home')){path=[];dolly.position.copy(tgt);return} // home is across town
  path=route(dolly.position.clone(),tgt)}
const V=(x,z)=>new THREE.Vector3(x,0,z);
function hallRoute(a,b){
  if(Math.abs(a.x-b.x)<.7)return [b];
  const g=HALL.gaps.reduce((best,z)=>Math.abs(a.z-z)+Math.abs(b.z-z)<Math.abs(a.z-best)+Math.abs(b.z-best)?z:best,HALL.gaps[0]);
  return [V(a.x,g),V(b.x,g),b];
}
function route(from,to){
  const pts=[];let a=areaOf(from.x);const b=areaOf(to.x);let cur=from;
  if(a==='hall'&&b!=='hall'){pts.push(...hallRoute(cur,V(-6.9,-5)),V(-5.4,-5));cur=V(-5.4,-5);a='shop'}
  if(a==='room'&&b!=='room'){pts.push(V(6.6,-4.5),V(5.4,-4.5));cur=V(5.4,-4.5);a='shop'}
  if(a==='shop'&&b==='room')pts.push(V(5.4,-4.5),V(6.6,-4.5));
  if(a==='shop'&&b==='hall'){pts.push(V(-5.4,-5),V(-6.9,-5));cur=V(-6.9,-5);a='hall'}
  if(a==='hall'&&b==='hall'){pts.push(...hallRoute(cur,to));return pts}
  pts.push(to);return pts;
}
function goStacks(){if(renderer.xr.isPresenting){teleportTo(V(-7.6,-5));return}go(V(-6.9,-5));faceTo=Math.PI/2;pitch=-.1}
function goRoom(){if(renderer.xr.isPresenting){teleportTo(V3(8.5,0,-5.4));return}go(new THREE.Vector3(8.5,0,-4.3));faceTo=0;pitch=-.16}
function goShop(){if(renderer.xr.isPresenting){teleportTo(V3(0,0,-4.6));return}go(new THREE.Vector3(0,0,-4.6));faceTo=0;pitch=0}
let faceTo=null;
function stepWalk(dt){
  if(!path.length){if(faceTo!=null){yaw+=(faceTo-yaw)*Math.min(1,dt*4);if(Math.abs(faceTo-yaw)<.01)faceTo=null}return}
  const t=path[0],d=_p.subVectors(t,dolly.position);d.y=0;const L=d.length(),left=path.reduce((a,q,i)=>a+(i?q.distanceTo(path[i-1]):0),L),sp=Math.min(7,2.6+left*.35)*dt;
  if(L<=sp){dolly.position.copy(t);path.shift();return}d.multiplyScalar(sp/L);dolly.position.add(d);
  if(faceTo==null||path.length>1){const want=Math.atan2(-d.x,-d.z);let df=want-yaw;df=Math.atan2(Math.sin(df),Math.cos(df));yaw+=df*Math.min(1,dt*5)}
}
const keys=new Set();addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;keys.add(e.key.toLowerCase())});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function stepKeys(dt){let f=0,s=0;if(keys.has('w')||keys.has('arrowup'))f++;if(keys.has('s')||keys.has('arrowdown'))f--;if(keys.has('a'))s--;if(keys.has('d'))s++;if(keys.has('arrowleft'))yaw+=dt*1.8;if(keys.has('arrowright'))yaw-=dt*1.8;
  if(f||s){path=[];move(f,s,2.4*dt*moveX(),yaw)}}
const moveX=()=>(EXT.moveX?EXT.moveX():1)*(areaOf(dolly.position.x)==='hall'?1.3:1);
/* collision is checked where your HEAD is (in VR you can lean or step away from the rig's centre), and if you're already
   somewhere you shouldn't be (squeezed behind the booth, leaning into a rack) any step is allowed so you can never get jammed */
const _mh=new THREE.Vector3();
function move(f,s,dist,dir){const fx=-Math.sin(dir),fz=-Math.cos(dir),dx=(fx*f+Math.cos(dir)*s)*dist,dz=(fz*f-Math.sin(dir)*s)*dist;
  camera.getWorldPosition(_mh);let ox=_mh.x-dolly.position.x,oz=_mh.z-dolly.position.z;if(Math.hypot(ox,oz)>.8){ox=0;oz=0}
  const bx=dolly.position.x,bz=dolly.position.z,hx=bx+ox,hz=bz+oz,ok=(x,z)=>walkable(x,z);
  // a step is never allowed to cross a wall line, whatever else is going on (this is what stopped "walking through walls")
  const clear=(sx,sz)=>!wallCross(hx,hz,hx+sx,hz+sz)&&!wallCross(bx,bz,bx+sx,bz+sz),step=(sx,sz)=>{dolly.position.x+=sx;dolly.position.z+=sz};
  if(!ok(hx,hz)){ // leaning into something: judge by where you're standing instead, and only let you out the way you came
    if(ok(bx,bz)){if(ok(bx+dx,bz+dz)&&clear(dx,dz))step(dx,dz);else if(ok(bx+dx,bz)&&clear(dx,0))step(dx,0);else if(ok(bx,bz+dz)&&clear(0,dz))step(0,dz)}
    else if(clear(dx,dz))step(dx,dz);return}
  if(ok(hx+dx,hz+dz)&&clear(dx,dz))step(dx,dz);else if(ok(hx+dx,hz)&&clear(dx,0))step(dx,0);else if(ok(hx,hz+dz)&&clear(0,dz))step(0,dz)}
function segHit(ax,az,bx,bz,cx,cz,dx,dz){const d=(bx-ax)*(dz-cz)-(bz-az)*(dx-cx);if(Math.abs(d)<1e-9)return false;const t=((cx-ax)*(dz-cz)-(cz-az)*(dx-cx))/d,u=((cx-ax)*(bz-az)-(cz-az)*(bx-ax))/d;return t>=0&&t<=1&&u>=0&&u<=1}
function wallCross(ax,az,bx,bz){if(ax===bx&&az===bz)return false;for(const w of EXT.wallSeg)if(segHit(ax,az,bx,bz,w[0],w[1],w[2],w[3]))return true;return false}

/* ---------- touch / mouse ---------- */
const ray=new THREE.Raycaster();ray.far=12;const ndc=new THREE.Vector2();
let down=null,hover=null;
function screenHit(cx,cy){ndc.set(cx/innerWidth*2-1,-(cy/innerHeight)*2+1);ray.setFromCamera(ndc,camera);return ray.intersectObjects(pickables,false).find(h=>h.object.visible&&(!EXT.pickOk||EXT.pickOk(h.object)))||null}
canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,yaw,pitch,moved:false,id:e.pointerId};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{
  if(down&&e.pointerId===down.id){const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.hypot(dx,dy)>7)down.moved=true;if(down.moved){yaw=down.yaw+dx*.005;pitch=Math.max(-1.2,Math.min(1.2,down.pitch+dy*.004));faceTo=null}}
  else if(e.pointerType==='mouse'){const h=screenHit(e.clientX,e.clientY);setHover(h&&h.object.userData.type==='record'?h.object:null);placeHL('screen',h,0);canvas.style.cursor=clickable(h)?'pointer':''}
});
canvas.addEventListener('pointerup',e=>{if(down&&!down.moved){const h=screenHit(e.clientX,e.clientY);const ft=performance.now()+260;if(placeHL('screen',h,ft).on){const m=HLS.screen;setTimeout(()=>{if(m.userData.flashT===ft){m.material.uniforms.fill.value=.14;m.material.uniforms.col.value.copy(PT_ON);if(e.pointerType!=='mouse'){m.visible=false;m.userData.key=null}}},260);m.userData.flashT=ft}act(screenHand,h,h&&h.point)}down=null});
function setHover(m){if(hover===m)return;if(hover)hover.scale.set(1,1,1);hover=m;if(m)m.scale.set(1.07,1.07,1.07)}

/* =========================================================
   VR
   ========================================================= */
const vrBtn=VRButton.createButton(renderer);$('vrslot').appendChild(vrBtn);
{const ab=document.createElement('button');ab.className='b';ab.id='bmr';ab.textContent='🏠 Your room (passthrough)';ab.hidden=true;ab.onclick=()=>MR.start();$('vrslot').after(ab);
  if(navigator.xr)Promise.all([navigator.xr.isSessionSupported('immersive-ar'),navigator.xr.isSessionSupported('immersive-vr')]).then(([ar,vr])=>{ab.hidden=!(ar&&vr)}).catch(()=>{})} // headsets only (phones get camera AR, which this isn't built for)
if(!navigator.xr)$('vrslot').hidden=true;else navigator.xr.isSessionSupported('immersive-vr').then(ok=>{if(!ok)$('vrslot').hidden=true}).catch(()=>{$('vrslot').hidden=true});
const rayGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(0,0,-1)]);
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
/* floating label over the record you're pointing at or reaching for */
const lblC=document.createElement('canvas');lblC.width=640;lblC.height=170;const lblT=new THREE.CanvasTexture(lblC);lblT.colorSpace=THREE.SRGBColorSpace;
const lbl=new THREE.Mesh(new THREE.PlaneGeometry(.44,.117),new THREE.MeshBasicMaterial({map:lblT,transparent:true,depthTest:false}));lbl.renderOrder=20;lbl.visible=false;lbl.userData.mrKeep=true;scene.add(lbl);let lblFor=null;
function showLabel(m){
  if(!m||!m.userData.album){lbl.visible=false;lblFor=null;return}const al=m.userData.album;
  if(lblFor!==al){lblFor=al;const x=lblC.getContext('2d');x.clearRect(0,0,640,170);x.fillStyle='rgba(20,16,16,.92)';x.beginPath();x.roundRect(4,4,632,162,26);x.fill();
    x.fillStyle='#fff6f2';x.font='44px "Archivo Black",sans-serif';x.fillText(al.t,26,66,590);x.font='700 30px Archivo,sans-serif';x.fillStyle='#ffd23f';x.fillText(`${al.a} · ${fmt(al.n)} plays`,26,118,400);const ow=ownedAl(al);x.fillStyle=ow?'#2ee06b':'#ff5a63';x.beginPath();x.roundRect(436,90,180,44,22);x.fill();x.fillStyle='#170707';x.textAlign='center';x.font='800 24px Archivo,sans-serif';x.fillText(ow?'✓ YOURS':'✗ NOT YOURS',526,121);x.textAlign='left';lblT.needsUpdate=true}
  m.getWorldPosition(_p);lbl.position.copy(_p).add(V3(0,.25,0));camera.getWorldPosition(_hd);lbl.lookAt(_hd);lbl.visible=true;
}
/* a glowing ring on the platter when the vinyl is close enough to drop */
const ghost=new THREE.Mesh(new THREE.RingGeometry(.05,.152,48),new THREE.MeshBasicMaterial({color:0x1db954,transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false}));ghost.rotation.x=-Math.PI/2;ghost.position.y=.03;platter.add(ghost);ghost.visible=false;
/* teleport arc for the right stick */
const ARC=40,arcGeo=new THREE.BufferGeometry();arcGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(ARC*3),3));
const arcMat=new THREE.LineBasicMaterial({color:0x1db954}),arc=new THREE.Line(arcGeo,arcMat);arc.frustumCulled=false;arc.visible=false;scene.add(arc);
const tring=new THREE.Mesh(new THREE.RingGeometry(.2,.28,40),new THREE.MeshBasicMaterial({color:0x1db954,side:THREE.DoubleSide,transparent:true,opacity:.85}));tring.rotation.x=-Math.PI/2;tring.visible=false;scene.add(tring);
const _o=new THREE.Vector3(),_dv=new THREE.Vector3(),_np=new THREE.Vector3(),_gp=new THREE.Vector3(),_sp=new THREE.Vector3();
function aimArc(st){
  st.c.getWorldPosition(_o);_m.identity().extractRotation(st.c.matrixWorld);_dv.set(0,0,-1).applyMatrix4(_m).multiplyScalar(7);
  const pos=arcGeo.attributes.position,p=_o.clone();let land=null;
  for(let i=0;i<ARC;i++){pos.setXYZ(i,p.x,p.y,p.z);if(land)continue;_np.copy(p).addScaledVector(_dv,.045);_dv.y-=9.8*.045;
    if(_np.y<=0){const k=p.y/(p.y-_np.y);land=p.clone().lerp(_np,k);land.y=.01;p.copy(land)}else p.copy(_np)}
  pos.needsUpdate=true;arc.visible=true;const ok=land&&walkable(land.x,land.z);arcMat.color.set(ok?0x1db954:0xd0141b);
  tring.visible=!!land;if(land){tring.position.copy(land);tring.material.color.set(ok?0x1db954:0xd0141b)}return ok?land:null;
}
function teleportTo(p){camera.getWorldPosition(_hd);dolly.position.x+=p.x-_hd.x;dolly.position.z+=p.z-_hd.z;dolly.position.y=0}
/* a little guide on each controller saying what the buttons do right now */
function makeHint(grip){const c=document.createElement('canvas');c.width=512;c.height=220;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(.15,.0645),new THREE.MeshBasicMaterial({map:t,transparent:true,depthTest:false}));m.renderOrder=21;m.position.set(0,.075,.06);m.rotation.x=-.85;grip.add(m);return {c,t,m,key:''}}
function drawHint(st,lines){const k=lines.join('|');if(st.hint.key===k)return;st.hint.key=k;const x=st.hint.c.getContext('2d');x.clearRect(0,0,512,220);if(!lines.length){st.hint.t.needsUpdate=true;return}
  x.fillStyle='rgba(20,16,16,.88)';x.beginPath();x.roundRect(2,2,508,216,22);x.fill();lines.slice(0,3).forEach((l,i)=>{x.fillStyle=i===0?'#ffd23f':'#fff6f2';x.font=(i===0?'800 34px':'600 30px')+' Archivo,sans-serif';x.fillText(l,20,54+i*64,472)});st.hint.t.needsUpdate=true}
function say(st,text){st.sayT=performance.now()+2600;st.sayText=text;buzz(st.h,.2,30)}
/* ---------- POINTER: a clear beam, a reticle that sits flat on what you aim at, and a glowing box around the button you'd press ---------- */
const BEAM_VS=`varying float vT;void main(){vT=-position.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const BEAM_FS=`uniform vec3 col;uniform float dim;varying float vT;void main(){gl_FragColor=vec4(col,(.95-vT*.5)*dim);}`;
const beamGeo=new THREE.CylinderGeometry(.0034,.0014,1,10,1,true);beamGeo.rotateX(-Math.PI/2);beamGeo.translate(0,0,-.5);
const HL_VS=`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const HL_FS=`uniform vec2 sz;uniform vec3 col;uniform float fill;varying vec2 vUv;
float sdb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){vec2 p=(vUv-.5)*sz;float r=min(.016,min(sz.x,sz.y)*.35);float d=sdb(p,sz*.5-.0045,r);float aa=max(fwidth(d),1e-5);
float edge=1.-smoothstep(.0028-aa,.0028+aa,abs(d));float glow=(1.-smoothstep(0.,.0045,d))*step(0.,d)*.35;float inside=1.-smoothstep(-aa,aa,d);
float a=max(max(edge,glow),inside*fill);if(a<.01)discard;gl_FragColor=vec4(col,a);}`;
const PT_IDLE=new THREE.Color(0xffd23f),PT_ON=new THREE.Color(0x5bf08a),PT_FLASH=new THREE.Color(0xffffff);
const NOCLICK=new Set(['wall','floor','ceiling']);
const clickable=hit=>!!(hit&&hit.object.userData.type&&!NOCLICK.has(hit.object.userData.type));
function makeReticle(){const g=new THREE.Group(),mat=new THREE.MeshBasicMaterial({color:0xffd23f,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  const ring=new THREE.Mesh(new THREE.RingGeometry(.0105,.0155,40),mat),core=new THREE.Mesh(new THREE.CircleGeometry(.0042,20),mat),back=new THREE.Mesh(new THREE.RingGeometry(.0155,.019,40),new THREE.MeshBasicMaterial({color:0x111111,transparent:true,opacity:.55,depthTest:false,depthWrite:false}));
  [ring,core,back].forEach(m=>{m.renderOrder=31;m.raycast=()=>{};g.add(m)});g.userData={mrKeep:true,mat,ring};g.visible=false;scene.add(g);return g}
const _rn=new THREE.Vector3(),_rq=new THREE.Vector3();
function placeReticle(r,hit,flashT){if(!hit){r.visible=false;return}r.visible=true;r.position.copy(hit.point);
  if(hit.face){_rn.copy(hit.face.normal).transformDirection(hit.object.matrixWorld)}else{camera.getWorldPosition(_rn);_rn.sub(hit.point).normalize()}
  r.position.addScaledVector(_rn,.003);r.lookAt(_rq.copy(r.position).add(_rn));
  const now=performance.now(),fl=flashT>now?(flashT-now)/450:0,s=Math.max(.7,Math.min(3.2,hit.distance*.62))*(1+fl*.7);r.scale.setScalar(s);
  r.userData.mat.color.copy(fl>0?PT_FLASH:clickable(hit)?PT_ON:PT_IDLE)}
const HLS={};
function hlFor(k){if(HLS[k])return HLS[k];const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({vertexShader:HL_VS,fragmentShader:HL_FS,
  uniforms:{sz:{value:new THREE.Vector2(1,1)},col:{value:new THREE.Color(0x5bf08a)},fill:{value:.14}},transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));
  m.renderOrder=30;m.visible=false;m.userData={mrKeep:true,key:null};m.raycast=()=>{};return HLS[k]=m}
/* EXT.hoverRect[type](hit) -> [x0,y0,x1,y1,canvasW,canvasH] for the button under the pointer on a canvas board */
function rectOf(hit){if(!hit||!hit.uv)return null;const o=hit.object,f=EXT.hoverRect[o.userData.type];if(!f)return null;const gp=o.geometry&&o.geometry.parameters;if(!gp||gp.width==null)return null;
  let r=null;try{r=f(hit)}catch(e){}return r?{o,r,w:gp.width,h:gp.height}:null}
function placeHL(k,hit,flashT){const m=hlFor(k),R=rectOf(hit);if(!R){m.visible=false;const ch=m.userData.key!==null;m.userData.key=null;return {on:false,changed:ch}}
  const [x0,y0,x1,y1,W,H]=R.r,pad=.007,w=(x1-x0)/W*R.w+pad*2,h=(y1-y0)/H*R.h+pad*2;
  if(m.parent!==R.o)R.o.add(m);m.position.set(((x0+x1)/2/W-.5)*R.w,(.5-(y0+y1)/2/H)*R.h,.002);m.scale.set(w,h,1);m.material.uniforms.sz.value.set(w,h);
  const now=performance.now(),fl=flashT>now;m.material.uniforms.fill.value=fl?.5:.14;m.material.uniforms.col.value.copy(fl?PT_FLASH:PT_ON);m.visible=true;
  const key=R.o.uuid+':'+x0+','+y0,ch=m.userData.key!==key;m.userData.key=key;return {on:true,changed:ch}}
const cmf=new XRControllerModelFactory();
const ctrls=[0,1].map(i=>{
  const c=renderer.xr.getController(i);dolly.add(c);
  const line=new THREE.Mesh(beamGeo,new THREE.ShaderMaterial({vertexShader:BEAM_VS,fragmentShader:BEAM_FS,uniforms:{col:{value:PT_IDLE.clone()},dim:{value:1}},transparent:true,depthWrite:false,toneMapped:false}));line.raycast=()=>{};line.renderOrder=29;line.scale.z=5;c.add(line);
  const dot=makeReticle();
  const grip=renderer.xr.getControllerGrip(i);dolly.add(grip);
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.018,.024,.12,12),M.black);body.rotation.x=Math.PI/2;body.position.z=.03;grip.add(body);
  const cm=cmf.createControllerModel(grip);grip.add(cm);
  const reach=new THREE.Mesh(new THREE.SphereGeometry(.02,12,8),new THREE.MeshBasicMaterial({color:0xffd23f,transparent:true,opacity:.6}));reach.position.set(0,0,-.06);grip.add(reach);
  const h=makeHand('vr'+i,grip,new THREE.Vector3(0,.02,-.19),new THREE.Euler(-.45,0,0));
  const st={i,c,line,dot,grip,reach,h,cm,body,src:null,lastTurn:0,b4:false,b5:false,aim:false,land:null,hover:null,hint:makeHint(grip),sayT:0,sayText:'',nearPrev:false};
  c.addEventListener('connected',e=>{st.src=e.data;h.src=e.data;line.visible=true});
  c.addEventListener('disconnected',()=>{st.src=null;line.visible=false;dot.visible=false});
  c.addEventListener('selectstart',()=>onTrigger(st));
  c.addEventListener('squeezestart',()=>onGripDown(st));
  c.addEventListener('squeezeend',()=>onGripUp(st));
  return st;
});
const other=st=>ctrls[1-st.i];
tasks.push(dt=>{if(!renderer.xr.isPresenting)return false;ctrls.forEach(st=>{const p=st.grip.getWorldPosition(new THREE.Vector3());if(st.lastP&&dt>0){const v=p.clone().sub(st.lastP).divideScalar(dt);st.vel=st.vel?st.vel.lerp(v,.5):v}st.lastP=p});return false});
const _m=new THREE.Matrix4();
function ctrlHit(st){_m.identity().extractRotation(st.c.matrixWorld);ray.ray.origin.setFromMatrixPosition(st.c.matrixWorld);ray.ray.direction.set(0,0,-1).applyMatrix4(_m);return ray.intersectObjects(pickables,false).find(h=>h.object.visible&&(!EXT.pickOk||EXT.pickOk(h.object)))||null}
/* the record your hand is touching, if any */
function nearRecord(st){
  if(mrLock())return EXT.mrNear?EXT.mrNear(st):null;
  st.reach.getWorldPosition(_gp);let best=null,bd=.17;const ar=areaOf(_gp.x),same=m=>areaOf(m.getWorldPosition(_sp).x)===ar; // never through a wall
  for(const r of [...racks,collRack]){r.g.getWorldPosition(_sp);if(_sp.distanceTo(_gp)>1.9)continue;for(const m of r.slots){if(!m.visible||!m.userData.album||!same(m))continue;m.getWorldPosition(_sp);const d=_sp.distanceTo(_gp);if(d<bd){bd=d;best=m}}}
  for(const m of EXT.slots){if(!m.visible||!m.userData.album||!same(m))continue;m.getWorldPosition(_sp);const d=_sp.distanceTo(_gp);if(d<bd){bd=d;best=m}}
  for(const c of crates){if(!(c.dist<3)||!c.front.visible||!same(c.front))continue;c.front.getWorldPosition(_sp);const d=_sp.distanceTo(_gp);if(d<bd+.04){bd=d;best=c.front}}
  return best;
}
function onTrigger(st){
  st.flashT=performance.now()+450;if(EXT.trigger&&EXT.trigger(st))return;
  const h=st.h,hit=ctrlHit(st),u=hit?hit.object.userData:{};
  if(EXT.pick[u.type])return EXT.pick[u.type](h,hit,hit.point);
  if(['page','np','spotify','stop','pad'].includes(u.type))return act(h,hit,hit.point);
  if(h.held){const H=h.held;
    if(H.kind==='sleeve'&&!H.empty)return takeOut(h);
    if(H.kind==='disc'){if(nearDeck(h)||u.type==='deck')return place(h,u.platter);return say(st,'Take it to the turntable')}
    return;
  }
  if(u.type==='crate')return flip(u.crate,1);
  const nr=nearRecord(st);if(nr)return grab(h,nr,{sticky:true,near:true});
  if(u.type==='record'&&hit.object.visible)return grab(h,hit.object,{sticky:true});
  if(u.type==='deck'&&playing)return needleDrop(u.platter||platter,hit&&hit.point);
  if(u.type==='floor')return say(st,'Push the right stick forward to jump');
}
function onGripDown(st){
  const h=st.h,o=other(st);
  if(!h.held&&EXT.grab){const hit=ctrlHit(st);if(hit&&EXT.grab(st,hit))return}
  if(!h.held){const hit=ctrlHit(st),R=hit&&hit.object.userData.dragRoot;if(R){st.dragObj=R;st.dragPar=R.parent;st.c.attach(R);buzz(h,.3,30);say(st,'Moving the screen: let go of grip to drop it');return}}
  if(!h.held&&lkWin.visible){const hit=ctrlHit(st);if(hit&&hit.object===lkWin){st.dragWin=true;st.c.attach(lkWin);buzz(h,.3,30);say(st,'Moving the window: let go of grip to drop it');return}}
  if(h.held){if(h.held.sticky)putBack(h);return}
  const oh=o&&o.h.held;
  if(oh&&oh.kind==='sleeve'&&!oh.empty){o.h.anchor.getWorldPosition(_p);st.reach.getWorldPosition(_gp);if(_p.distanceTo(_gp)<.38)return takeOut(o.h,h)}
  if(oh&&oh.kind==='disc'&&!h.held){o.h.anchor.getWorldPosition(_p);st.reach.getWorldPosition(_gp);if(_p.distanceTo(_gp)<.2){const H=oh;o.h.held=null;h.held={...H,sticky:false};h.home=o.h.home;h.homeQ=o.h.homeQ;h.anchor.attach(H.obj);fly(H.obj,worldOf(h.anchor),.12,()=>{h.anchor.attach(H.obj);H.obj.position.set(0,0,0);H.obj.quaternion.identity()});buzz(h,.3,30);return}}
  const nr=nearRecord(st);if(nr)return grab(h,nr,{sticky:false,near:true});
  const hit=ctrlHit(st),u=hit?hit.object.userData:{};
  if(playing&&audio&&!h.held){const P=playing.platter;h.anchor.getWorldPosition(_p);const pp=P.getWorldPosition(new THREE.Vector3());if(_p.distanceTo(pp)<.3||(u.type==='deck'&&(u.platter||platter)===P)){st.scratch={P,last:Math.atan2(_p.x-pp.x,_p.z-pp.z),t:0};say(st,'Scratch! Move your hand round the record');return}}
  if(u.type==='record'&&hit.object.visible)return grab(h,hit.object,{sticky:false});
  if(u.type==='crate')return flip(u.crate,-1);
}
function onGripUp(st){const h=st.h;if(st.grabbed&&EXT.ungrab){EXT.ungrab(st);return}if(h.held&&!h.held.sticky&&st.vel&&st.vel.length()>2.1&&renderer.xr.isPresenting){throwHeld(h,st.vel.clone().multiplyScalar(1.15));return}if(st.dragObj){const R=st.dragObj;st.dragPar.attach(R);st.dragObj=null;buzz(h,.3,30);if(R.userData.onDrop)R.userData.onDrop();return}if(st.dragWin){st.dragWin=false;scene.attach(lkWin);camera.getWorldPosition(_hd);lkWin.lookAt(_hd);buzz(h,.3,30);return}if(st.scratch){st.scratch=null;if(audio)audio.playbackRate=1;return}if(!h.held||h.held.sticky)return;if(EXT.release.some(f=>f(h)))return;if(h.held.kind==='disc'&&nearDeck(h))return place(h);putBack(h)}
function hintFor(st){if(mrLock()&&EXT.mrHint&&!st.h.held)return EXT.mrHint(st);
  if(st.sayT>performance.now())return [st.sayText];
  if(!st.h.held&&st.flashT>performance.now())return ['Trigger ✓'];
  const h=st.h,H=h.held,o=other(st),left=st.src&&st.src.handedness==='left';
  const fl=st.flashT>performance.now()?'Trigger ✓  ':'';
  if(H&&H.kind==='sleeve'&&!H.empty&&H.stage==='half')return [fl+'Trigger again: pull it out','(or A/X, or grip with other hand)',H.sticky?'Grip: put it back':'Let go: put it back'];
  if(H&&H.kind==='sleeve'&&!H.empty)return [fl+'Trigger: slide the vinyl out',H.flipped?'B/Y: flip it back':'B/Y: flip it, read the back',H.sticky?'Grip: put it back':'Let go: put it back'];
  if(H&&H.kind==='sleeve')return ['Empty sleeve',H.sticky?'Grip: put it back':'Let go: put it back'];
  if(H&&H.kind==='disc')return nearDeck(h)?[(st.flashT>performance.now()?'Trigger ✓  ':'')+'Let go or trigger','to drop the needle ▶']:['Take it to the turntable',areaOf(dolly.position.x)==='room'?'it’s on the cabinet ahead':'Listening room: right-hand door',H.sticky?'Grip: put it back':'Let go: put it back'];
  if(o&&o.h.held&&o.h.held.kind==='sleeve'&&!o.h.held.empty)return ['Grip near the sleeve','to pull the vinyl out'];
  if(st.hover)return ['Grip: hold it','Trigger: pick it up'];
  return left?['Stick: walk','Grip or trigger: pick up','B/Y on a crate: flip back']:['Stick ↑: jump · ←→: turn','Grip or trigger: pick up','Trigger on a crate: flip'];
}
const _hd=new THREE.Vector3();
function stepVR(dt,now){
  let hov=null,anyDisc=false,closest=9;
  turning=0;moving=0;
  ctrls.forEach(st=>{if(!st.src){drawHint(st,[]);return}
    if(st.cm.motionController&&st.body.visible)st.body.visible=false;
    const hit=ctrlHit(st);st.line.scale.z=hit?hit.distance:5;placeReticle(st.dot,st.aim?null:hit,st.flashT||0);
    { const ok=clickable(hit),fl=(st.flashT||0)>performance.now(),U=st.line.material.uniforms;U.col.value.copy(fl?PT_FLASH:ok?PT_ON:PT_IDLE);U.dim.value=hit?(ok?1:.6):.35;
      const hl=placeHL('c'+st.i,st.aim?null:hit,st.flashT||0),hk=hl.on?HLS['c'+st.i].userData.key:ok?hit.object.uuid:null;
      if(hk!==st.hk){st.hk=hk;if(hk&&!st.h.held)buzz(st.h,.07,10)} }
    if(st.scratch&&audio){const pp=st.scratch.P.getWorldPosition(_dp);st.h.anchor.getWorldPosition(_p);const a=Math.atan2(_p.x-pp.x,_p.z-pp.z);let d=a-st.scratch.last;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;st.scratch.last=a;
      const rate=Math.max(.25,Math.min(2.6,1-d/Math.max(dt,.001)*.35));audio.playbackRate+=(rate-audio.playbackRate)*.5;st.scratch.t-=dt;if(Math.abs(d)>.05&&st.scratch.t<=0){st.scratch.t=.09;SFX.play('flip',{obj:st.scratch.P,vol:.35,rate:.5+Math.abs(d)*4});buzz(st.h,.4,15)}}
    st.line.visible=!st.aim;
    // what this hand is pointing at or touching
    let cand=null;if(!st.h.held){cand=nearRecord(st)||(hit&&hit.object.userData.type==='record'&&hit.object.visible?hit.object:null)}
    if(cand!==st.hover){st.hover=cand;if(cand)buzz(st.h,.08,12)}if(cand&&!hov)hov=cand;
    st.reach.material.color.set(cand?0x1db954:0xffd23f);
    if(st.h.held&&st.h.held.kind==='disc'){anyDisc=true;const d=deckDist(st.h);closest=Math.min(closest,d);const n=d<.42;if(n&&!st.nearPrev)buzz(st.h,.5,60);st.nearPrev=n}else st.nearPrev=false;
    const gp=st.src.gamepad;if(gp){
      const ax=gp.axes,x=ax[2]||0,y=ax[3]||0;
      if(st.src.handedness==='left'){if(!mrLock()&&Math.hypot(x,y)>.15){camera.getWorldDirection(_hd);const dir=Math.atan2(-_hd.x,-_hd.z);move(-y,x,2.2*dt*moveX(),dir);moving=Math.min(1,Math.hypot(x,y))}}
      else{
        if(mrLock()){}
        else if(y<-.65){st.aim=true;st.land=aimArc(st)}
        else if(st.aim&&y>-.35){st.aim=false;arc.visible=false;tring.visible=false;if(st.land){teleportTo(st.land);buzz(st.h,.3,30)}}
        if(mrLock()){}
        else if(!st.aim&&QS.smooth&&Math.abs(x)>.15){const k=(Math.abs(x)-.15)/.85;turnBy(-Math.sign(x)*(QS.tspeed*Math.PI/180)*(.3+.7*k*k)*dt);turning=Math.max(turning,.4+.6*k)}
        else if(!st.aim&&!QS.smooth&&Math.abs(x)>.65&&now-st.lastTurn>320){st.lastTurn=now;turnBy(-Math.sign(x)*QS.snap*Math.PI/180)}
      }
      const b4=!!(gp.buttons[4]&&gp.buttons[4].pressed),b5=!!(gp.buttons[5]&&gp.buttons[5].pressed),H=st.h.held;
      if(b4&&!st.b4){if(H&&H.kind==='sleeve')takeOut(st.h);else if(H&&H.kind==='disc'){if(nearDeck(st.h))place(st.h);else putBack(st.h)}}
      if(b5&&!st.b5){if(H&&H.kind==='sleeve'&&!H.empty)flipHeld(st.h);else if(H)addToShelf(H.al);else if(hit&&hit.object.userData.type==='crate')flip(hit.object.userData.crate,-1);else if(hit&&hit.object.userData.crate)flip(hit.object.userData.crate,-1)}
      st.b4=b4;st.b5=b5;
      // quick menu: the left menu button (if the browser passes it on) or a left thumbstick click
      if(st.src.handedness==='left'){const pro=(st.src.profiles||[]).some(p=>p.includes('pro'));const mb=!!(gp.buttons[3]&&gp.buttons[3].pressed)||(!pro&&Array.from(gp.buttons).slice(6).some(b=>b&&b.pressed));if(mb&&!st.mb)toggleQuick(st);st.mb=mb}
    }
    st.hint.m.visible=st.sayT>performance.now()&&!(qMenu.visible&&qMenu.parent===st.grip);
    drawHint(st,hintFor(st));
  });
  setHover(hov);showLabel(hov);
  ghost.visible=anyDisc&&closest<.9;if(ghost.visible){ghost.material.opacity=closest<.42?.6+.25*Math.sin(now/120):.22}
  dolly.position.y=mrLock()?0:(QS.seated?.5:0)+QS.h+floorY; // floorY lifts you up the stairs
  vig.material.opacity+=((QS.vignette?Math.max(turning*.85,moving*.6):0)-vig.material.opacity)*Math.min(1,dt*8);vig.visible=vig.material.opacity>.02;
  if(qMenu.visible&&now-qMenu.userData.drawn>1000)drawQuick();
}

/* =========================================================
   VR QUICK MENU: left menu button or left thumbstick click.
   Point the right controller at a tile and pull the trigger.
   ========================================================= */
const QS=Object.assign({tspeed:110,vignette:true,outlines:true,snap:30,smooth:false,hints:true,seated:false,q:'balanced',h:0,vol:.85,bright:1.06,spatial:true,sfx:true,free:false},LS.get('ss-vrq',{}));
if(QS.perf===true){QS.q='fast';delete QS.perf}
const QUALITY=['high','balanced','fast','potato'],QNAME={high:'High',balanced:'Balanced',fast:'Fast',potato:'Potato'};
const saveQS=()=>LS.set('ss-vrq',QS);
let turning=0,moving=0;const mrLock=()=>!!(EXT.mrActive&&EXT.mrActive());
/* comfort vignette: the edges of your view darken while smooth-turning or gliding */
const vig=new THREE.Mesh(new THREE.PlaneGeometry(.62,.62),new THREE.MeshBasicMaterial({map:canvasTex(256,256,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,w*.2,w/2,h/2,w*.5);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.6,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,1)');x.fillStyle=g;x.fillRect(0,0,w,h)}),transparent:true,opacity:0,depthTest:false,depthWrite:false}));vig.position.z=-.12;vig.renderOrder=40;vig.visible=false;camera.add(vig);
const TURNS=['snap30','snap45','snap90','smooth-slow','smooth-medium','smooth-fast'],TSP={slow:60,medium:110,fast:170};
const turnKey=()=>QS.smooth?'smooth-'+(QS.tspeed<=60?'slow':QS.tspeed<=110?'medium':'fast'):'snap'+QS.snap;
const turnName=()=>QS.smooth?`Smooth · ${turnKey().slice(7)}`:`Snap ${QS.snap}°`;
function setTurn(k){if(k.startsWith('snap')){QS.smooth=false;QS.snap=+k.slice(4)}else{QS.smooth=true;QS.tspeed=TSP[k.slice(7)]||110}saveQS()}
function turnBy(ang){camera.getWorldPosition(_p);dolly.position.sub(_p).applyAxisAngle(new THREE.Vector3(0,1,0),ang).add(_p);dolly.rotation.y+=ang;dolly.position.y=0}
function turnToward(pt){if(!renderer.xr.isPresenting)return;camera.getWorldDirection(_dv);camera.getWorldPosition(_p);const want=Math.atan2(-(pt.x-_p.x),-(pt.z-_p.z)),have=Math.atan2(-_dv.x,-_dv.z);let d=want-have;d=Math.atan2(Math.sin(d),Math.cos(d));turnBy(d)}
/* quality levels: High (sharper shadows), Balanced (default), Fast (no shadows or glow effects), Potato (also lower resolution and fewer lights) */
let envKeep=null;const extraLights=[];
function applyPerf(){
  const q=QS.q,lvl=QUALITY.indexOf(q);
  [shopSpot,roomSpot].forEach(l=>{const sz=q==='high'?1024:512;if(l.shadow.mapSize.x!==sz){l.shadow.mapSize.set(sz,sz);if(l.shadow.map){l.shadow.map.dispose();l.shadow.map=null}}l.castShadow=lvl<2});
  moteMesh.visible=lvl<2;['cones','cones2'].forEach(n=>{const c=scene.getObjectByName(n);if(c)c.visible=lvl<2});
  if(!extraLights.length)scene.traverse(o=>{if(o.isPointLight&&o.distance>0&&o.distance<=9&&o.parent===scene)extraLights.push(o)});
  extraLights.forEach(l=>l.visible=lvl<3);
  if(envKeep===null)envKeep=scene.environment;scene.environment=lvl<3?envKeep:null;
  if(!renderer.xr.isPresenting){renderer.setPixelRatio([Math.min(devicePixelRatio,2),Math.min(devicePixelRatio,1.5),1,.75][lvl]);renderer.setSize(innerWidth,innerHeight)}
  try{renderer.xr.setFramebufferScaleFactor([1.2,1,.85,.7][lvl])}catch(e){}
  try{renderer.xr.setFoveation([0,.5,1,1][lvl])}catch(e){}
  renderer.toneMappingExposure=QS.bright;SFX.S.spatial=QS.spatial;SFX.S.sfx=QS.sfx;
  if(!renderer.xr.isPresenting)camera.position.y=1.6+QS.h;
  OUTLINES=QS.outlines;const sel=$('sq');if(sel){sel.value=q;if($('sturn')){$('sturn').value=turnKey();$('sgore').checked=LS.get('ss-gore',true);if(window.HANDS)$('shand').value=String(window.HANDS.tone);$('svig').checked=QS.vignette;$('sout').checked=QS.outlines}$('ssp').checked=QS.spatial;$('ssf').checked=QS.sfx;$('sfp').checked=QS.free;$('sh').value=Math.round(QS.h*100);$('shv').textContent=(QS.h>=0?'+':'')+Math.round(QS.h*100)+' cm'}
}
const qC=document.createElement('canvas');qC.width=768;qC.height=1024;const qT=new THREE.CanvasTexture(qC);qT.colorSpace=THREE.SRGBColorSpace;
const qMenu=new THREE.Mesh(new THREE.PlaneGeometry(.26,.3467),new THREE.MeshBasicMaterial({map:qT,transparent:true,depthTest:false}));
qMenu.renderOrder=22;qMenu.visible=false;qMenu.position.set(0,.2,-.01);qMenu.rotation.x=-.6;qMenu.userData={type:'qmenu',drawn:0};pickables.push(qMenu);
const QTABS=['Go','Music','Work & home','Comfort','Settings'];let qTab=0,qCells=[];
const freeHand=()=>{const r=ctrls.find(s=>s.src&&s.src.handedness==='right');return r&&!r.h.held?r.h:hands.find(h=>!h.held&&h.id!=='screen')||screenHand};
function spinRandom(){const pool=ALB.slice(0,120),al=pool[Math.floor(Math.random()*pool.length)];const h=freeHand();if(!al||h.held)return toast('Free up a hand first');
  grab(h,{userData:{album:al},visible:true,updateMatrixWorld(){},getWorldPosition:v=>h.anchor.getWorldPosition(v||new THREE.Vector3()),getWorldQuaternion:q=>(q||new THREE.Quaternion()).identity()},{sticky:true,near:true});
  takeOut(h,h,{full:true});const P=areaOf(dolly.position.x)==='home'&&EXT.decks[0]?EXT.decks[0]:platter;setTimeout(()=>place(h,P),350);toast(`Spinning “${al.t}” by ${al.a}`)}
function grabAlbum(h,al){if(!al||!h||h.held)return false;grab(h,{userData:{album:al},visible:true,updateMatrixWorld(){},getWorldPosition:v=>h.anchor.getWorldPosition(v||new THREE.Vector3()),getWorldQuaternion:q=>(q||new THREE.Quaternion()).identity()},{sticky:true,near:true});return true}
/* records queued up next to the turntable: when one ends, the next one crossfades in */
function drawQueue(){qSleeves.forEach((m,i)=>{const al=QUEUE[i];m.visible=!!al;if(al){m.material.map=tex(al);m.material.needsUpdate=true;wantCover(al)}})}
function queueNext(h){if(!h||!h.held)return toast('Hold a record to queue it up next');if(QUEUE.length>=3)return toast('The queue is full (3 records)');const al=h.held.al;QUEUE.push(al);putBack(h);drawQueue();
  if(audio&&!playing?.preview)audio.loop=false;SFX.play('flip',{obj:platter,vol:.5});toast(`Queued “${al.t}” (${QUEUE.length} of 3). It crossfades in when the current record ends.`);ui()}
function fadeOut(a,sec){const v0=a.volume;let t=0;tasks.push(dt=>{t+=dt;a.volume=Math.max(0,v0*(1-t/sec));if(t>=sec){a.pause();return true}return false})}
function playQueued(){if(!QUEUE.length)return false;const h=freeHand();if(h.held)return false;const al=QUEUE.shift();drawQueue();
  const P=playing?playing.platter:platter;if(audio){const old=audio;audio=null;fadeOut(old,2.5)}
  grabAlbum(h,al);takeOut(h,h,{full:true});setTimeout(()=>place(h,P),350);toast(`Up next: “${al.t}” by ${al.a}`);return true}
tasks.push(()=>{[platter,...EXT.decks].forEach(P=>{let r=deckRings.get(P);if(!r){r=new THREE.Mesh(new THREE.RingGeometry(.158,.19,48),new THREE.MeshBasicMaterial({color:0x5bd17a,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));r.rotation.x=-Math.PI/2;r.position.y=.006;P.add(r);deckRings.set(P,r)}
  const pp=P.getWorldPosition(_dp),near=hands.some(h=>h.held&&h.held.kind==='disc'&&h.anchor.getWorldPosition(_p).distanceTo(pp)<.45);r.material.opacity+=((near?.55+.3*Math.sin(performance.now()/110):0)-r.material.opacity)*.25});return false});
/* ---- PREVIEW or FULL ALBUM: a sign over the turntable, and a badge on the phone ---- */
const pvC=document.createElement('canvas');pvC.width=640;pvC.height=200;const pvT=new THREE.CanvasTexture(pvC);pvT.colorSpace=THREE.SRGBColorSpace;
const pvSign=new THREE.Mesh(new THREE.PlaneGeometry(.5,.156),new THREE.MeshBasicMaterial({map:pvT,transparent:true,depthWrite:false}));pvSign.renderOrder=19;pvSign.visible=false;pvSign.userData.mrKeep=true;scene.add(pvSign);let pvKey='';
const pvB=document.createElement('div');pvB.id='pvb';pvB.hidden=true;pvB.style.cssText='position:fixed;left:50%;top:'+(innerWidth<=700?182:132)+'px;transform:translateX(-50%);z-index:30;padding:8px 16px;border-radius:999px;font:800 15px Archivo,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.4);pointer-events:none;text-align:center;max-width:92vw';document.body.appendChild(pvB);
function drawPv(left){const x=pvC.getContext('2d'),pv=playing.preview,al=playing.al;x.clearRect(0,0,640,200);x.fillStyle=pv?'rgba(120,10,16,.94)':'rgba(10,70,32,.94)';x.beginPath();x.roundRect(4,4,632,192,30);x.fill();x.lineWidth=6;x.strokeStyle=pv?'#ff5a63':'#2ee06b';x.stroke();
  x.fillStyle='#fff';x.textAlign='left';x.font='54px "Archivo Black",sans-serif';x.fillText(pv?'PREVIEW':'♪ FULL ALBUM',30,74);
  if(pv){x.textAlign='right';x.fillStyle='#ffd23f';x.fillText(left==null?'…':`0:${String(Math.ceil(left)).padStart(2,'0')}`,606,74);x.textAlign='left'}
  x.font='700 28px Archivo,sans-serif';x.fillStyle='#fff6f2';x.fillText(pv?'Not yours yet: 30 seconds only.':playing.shuffle&&!ownedAl(al)?'Shop shuffle: plays in full at work.':ownedAl(al)?'In your collection: the whole record.':'Free play is on.',30,124,580);
  x.font='600 24px Archivo,sans-serif';x.fillStyle=pv?'#ffb3b8':'#b8f5cc';x.fillText(pv?`Buy it from the staff box${EXT.price?' ('+EXT.price(al)+')':''} to hear all of it.`:al.t,30,166,580);pvT.needsUpdate=true;
  pvB.hidden=false;pvB.style.background=pv?'#d0141b':'#1d8a45';pvB.style.color='#fff';pvB.textContent=pv?`PREVIEW ${left==null?'':'0:'+String(Math.ceil(left)).padStart(2,'0')} · not yours yet: buy it to hear the whole record`:`♪ FULL ALBUM · ${playing.shuffle&&!ownedAl(al)?'shop shuffle':ownedAl(al)?'in your collection':'free play'}`}
let pvPosT=0;
tasks.push(()=>{if(!pvB.hidden&&performance.now()>pvPosT){pvPosT=performance.now()+400;const w=document.getElementById('whud');pvB.style.top=w&&!w.hidden?(w.getBoundingClientRect().bottom+6)+'px':(innerWidth<=700?182:132)+'px'}return false});
tasks.push(()=>{if(!playing){if(pvSign.visible||!pvB.hidden){pvSign.visible=false;pvB.hidden=true;pvKey=''}return false}
  playing.platter.getWorldPosition(_dp);pvSign.position.set(_dp.x,_dp.y+.42,_dp.z);camera.getWorldPosition(_hd);pvSign.lookAt(_hd.x,pvSign.position.y,_hd.z);pvSign.visible=true;
  const left=playing.preview&&playing.pvStart?Math.max(0,30-(performance.now()-playing.pvStart)/1000):null,key=playing.preview?'p'+(left==null?'x':Math.ceil(left)):'f'+playing.al.key;if(key!==pvKey){pvKey=key;drawPv(left)}return false});

/* ---- RECORD LOOKUP: a 90s shop computer. Pick a record and a green arrow points right at it ---- */
const arrow=new THREE.Group();{const am=new THREE.MeshBasicMaterial({color:0x2ee06b});const hd=new THREE.Mesh(new THREE.ConeGeometry(.08,.17,20),am);hd.rotation.x=Math.PI;hd.position.y=.085;arrow.add(hd);
  const sh=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.2,14),am);sh.position.y=.27;arrow.add(sh);
  const bm=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,2.4,12,1,true),new THREE.MeshBasicMaterial({color:0x2ee06b,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));bm.position.y=1.55;arrow.add(bm);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.22,.3,36),new THREE.MeshBasicMaterial({color:0x2ee06b,transparent:true,opacity:.5,depthWrite:false}));ring.rotation.x=-Math.PI/2;arrow.userData.ring=ring;scene.add(ring);ring.visible=false}
const arC=document.createElement('canvas');arC.width=256;arC.height=96;const arT=new THREE.CanvasTexture(arC);const arL=new THREE.Sprite(new THREE.SpriteMaterial({map:arT,depthTest:false,transparent:true}));arL.scale.set(.32,.12,1);arL.position.y=.5;arL.renderOrder=25;arrow.add(arL);
arrow.visible=false;scene.add(arrow);let arrowFor=null,arrowD=-1,arrowT=0;
function clearArrow(got){if(!arrowFor)return;arrowFor=null;arrow.visible=false;arrow.userData.ring.visible=false;if(got){toast('Got it!');buzz(screenHand,.3,30)}}
function whereIs(al){if(OUT.has(al.key))return 'out of its sleeve right now';const r=!al.single&&racks.find(r=>r.list.includes(al));if(r)return `Shop floor · ${r.name} rack`;const c=crateOf.get(al.key);if(!c)return 'not stocked';const L=c.crate.list;return `The Stacks · ${al.single?'singles ':''}crate ${short(L[0].a)}–${short(L[L.length-1].a)}`}
function pointAt(al,goThere){if(OUT.has(al.key))return toast('That record is out of its crate right now');
  const r=!al.single&&racks.find(r=>r.list.includes(al));if(r){r.page=Math.floor(r.list.indexOf(al)/PER);renderRack(r)}else{const c=crateOf.get(al.key);if(!c)return toast('Not stocked');c.crate.idx=c.i;c.crate.near=true;renderCrate(c.crate)}
  EXT.find.forEach(f=>f());arrowFor=al;arrowD=-1;arrowT=180;arrow.visible=true;arrow.userData.ring.visible=true;SFX.play('blip',{vol:.6,rate:1.4});
  if(goThere)findAlbum(al);toast(`Green arrow on “${al.t}”: ${whereIs(al)}`)}
tasks.push(dt=>{if(!arrowFor)return false;arrowT-=dt;if(arrowT<=0){clearArrow();return false}const m=slotFor(arrowFor);if(!m||!m.visible){if(OUT.has(arrowFor.key))clearArrow();return false}
  m.updateMatrixWorld();m.getWorldPosition(_p);const t=performance.now()/1000;arrow.position.set(_p.x,_p.y+.24+Math.sin(t*4)*.035,_p.z);arrow.rotation.y=t*2;arrow.userData.ring.position.set(_p.x,.012,_p.z);
  camera.getWorldPosition(_hd);const d=Math.round(Math.hypot(_hd.x-_p.x,_hd.z-_p.z));if(d!==arrowD){arrowD=d;const x=arC.getContext('2d');x.clearRect(0,0,256,96);x.fillStyle='rgba(10,60,28,.9)';x.beginPath();x.roundRect(4,4,248,88,40);x.fill();x.fillStyle='#fff';x.font='52px "Archivo Black",sans-serif';x.textAlign='center';x.fillText(d<=1?'HERE':d+' m',128,68);arT.needsUpdate=true}return false});
/* ---------- ORDER IT IN: anything not on the shelves can be ordered from Spotify's catalogue (or iTunes if Spotify isn't connected).
   It arrives on the Special orders rack straight away, is searchable like everything else, and stays stocked between visits. ---------- */
let ORDERS=LS.get('ss-orders',[]);
function orderRec(o){const al={i:ALL.length,a:o.a,t:o.t,n:0,mb:'',songs:(o.songs||[]).map(t=>[t,0]),key:o.key,ordered:true,img:o.img||'',year:o.y||''};ALL.push(al);byKey.set(al.key,al);
  SEARCH.push({s:norm(al.t+' '+al.a),al});al.songs.forEach(([t])=>SEARCH.push({s:norm(t+' '+al.a),al,song:t,n:0}));if(o.sp&&SP.remember)SP.remember(o.a,o.t,{id:o.sp.id,uri:o.sp.uri,name:o.t,img:o.img});return al}
async function orderSearch(q){q=q.trim();if(q.length<2)return [];
  if(SP.connected())try{return await SP.searchAlbums(q)}catch(e){console.warn('spotify search',e)}
  const r=await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=album&limit=12`);const j=await r.json();
  return (j.results||[]).map(x=>({a:x.artistName,a1:x.artistName,t:(window.Agg&&Agg.cleanAl?Agg.cleanAl(x.collectionName):x.collectionName)||x.collectionName,y:(x.releaseDate||'').slice(0,4),img:(x.artworkUrl100||'').replace('100x100','600x600'),n:x.trackCount,kind:/ - single$/i.test(x.collectionName)?'single':'album',it:x.collectionId}))}
const orderSrc=()=>SP.connected()?'Spotify':'iTunes';
function existingFor(r){const k=norm(r.a1||r.a)+'|'+norm(r.t);return ALL.find(al=>!al.single&&(norm(al.a)+'|'+norm(al.t))===k||(norm(al.a)===norm(r.a)&&norm(al.t)===norm(r.t)))||null}
async function orderIn(r){
  const ex=existingFor(r);if(ex){toast(ex.ordered?`“${ex.t}” is already on the Special orders rack`:`“${ex.t}” is already in stock`);return ex}
  const a=r.a1||r.a,key='order\u0001'+a+'\u0001'+r.t;let songs=[];
  try{if(r.sp)songs=(await SP.albumTracks(r.sp.id)).map(x=>x.name);else if(r.it){const j=await (await fetch(`https://itunes.apple.com/lookup?id=${r.it}&entity=song`)).json();songs=(j.results||[]).filter(x=>x.wrapperType==='track').sort((p,q)=>(p.discNumber-q.discNumber)||(p.trackNumber-q.trackNumber)).map(x=>x.trackName)}}catch(e){}
  const o={key,a,t:r.t,y:r.y,img:r.img,sp:r.sp||null,songs:songs.slice(0,40)};ORDERS=ORDERS.filter(x=>x.key!==key);ORDERS.push(o);if(ORDERS.length>120)ORDERS=ORDERS.slice(-120);LS.set('ss-orders',ORDERS);
  const al=orderRec(o);relayout();SFX.play('flip',{vol:.6});EXT.order&&EXT.order.forEach(f=>{try{f(al)}catch(e){}});
  toast(`📦 Ordered in: “${al.t}”. It’s on the Special orders rack.`);return al}
function unorder(al){ORDERS=ORDERS.filter(o=>o.key!==al.key);LS.set('ss-orders',ORDERS);relayout();toast(`Sent “${al.t}” back to the supplier`)}
/* ---------- NEW THIS WEEK: what you've actually been listening to lately, from last.fm (your own API key) or Spotify ---------- */
let WEEK=LS.get('ss-week',null);
function weekRecs(){if(!WEEK||!WEEK.fresh)return;WEEK.fresh.forEach(o=>{if(!byKey.has(o.key))orderRec(o)})}
async function fetchWeek(manual){
  const u=(LS.get('ss-lfm-user','')||'').trim(),k=(LS.get('ss-lfm-key','')||'').trim(),got=[];let src='';const st=$('lfmst');if(st&&manual)st.textContent='Fetching…';
  try{if(u&&k){const r=await fetch(`https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user=${encodeURIComponent(u)}&api_key=${encodeURIComponent(k)}&format=json&limit=200&from=${Math.floor(Date.now()/1000)-7*86400}`),j=await r.json();if(j.error)throw new Error(j.message||('last.fm error '+j.error));
      ((j.recenttracks&&j.recenttracks.track)||[]).forEach(t=>{const al=t.album&&t.album['#text'],a=t.artist&&(t.artist['#text']||t.artist.name);if(al&&a){const im=(t.image||[]).slice(-1)[0];got.push({a,t:al,img:im&&im['#text']})}});src='last.fm'}
    else if(SP.connected()&&SP.recent){(await SP.recent()).forEach(x=>{if(x.t&&x.a)got.push(x)});src='Spotify'}
    else{if(manual){toast('Add your last.fm username and API key, or connect Spotify, first');st&&(st.textContent='')}return}}
  catch(e){if(manual){toast('Couldn’t fetch your listening: '+e.message);st&&(st.textContent=e.message)}return}
  const tally=new Map();got.forEach(x=>{const id=norm(x.a)+'|'+norm(Agg.cleanAl?Agg.cleanAl(x.t):x.t);const e=tally.get(id)||{...x,n:0};e.n++;if(!e.img&&x.img)e.img=x.img;if(!e.sp&&x.sp)e.sp=x.sp;tally.set(id,e)});
  const top=[...tally.values()].sort((p,q)=>q.n-p.n).slice(0,24),idx=new Map(ALL.filter(a=>!a.single).map(a=>[norm(a.a)+'|'+norm(a.t),a])),keys=[],fresh=[];
  top.forEach(x=>{const t=Agg.cleanAl?Agg.cleanAl(x.t):x.t,ex=idx.get(norm(x.a)+'|'+norm(t));if(ex){keys.push(ex.key);return}const o={key:'week\u0001'+x.a+'\u0001'+t,a:x.a,t,img:x.img||'',sp:x.sp||null,songs:[]};fresh.push(o);if(!byKey.has(o.key))orderRec(o);keys.push(o.key)});
  WEEK={at:Date.now(),src,keys,fresh};LS.set('ss-week',WEEK);relayout();const nw=fresh.length;toast(`📻 New this week: ${keys.length} records from your ${src}${nw?`, ${nw} you'd never scrobbled before`:''}. They're on the rack at the front.`);if(st)st.textContent=`Updated: ${keys.length} records from ${src}`}
const LK={q:'',res:[],page:0,cells:[],mode:'',sp:[],busy:false};
function lookupSearch(q){q=norm(q);if(q.length<2)return [];const al=[],so=[],seen=new Set();for(const e of SEARCH){if(e.s.includes(q)){if(e.song){if(so.length<20)so.push(e)}else if(al.length<30&&!seen.has(e.al.key)){seen.add(e.al.key);al.push(e)}}if(al.length>=30&&so.length>=20)break}return [...al,...so]}
const lkC=document.createElement('canvas');lkC.width=1024;lkC.height=768;const lkT=new THREE.CanvasTexture(lkC);lkT.colorSpace=THREE.SRGBColorSpace;
const lkWin=new THREE.Mesh(new THREE.PlaneGeometry(1.0,.75),new THREE.MeshBasicMaterial({map:lkT}));lkWin.userData={type:'lookup',mrKeep:true};lkWin.visible=false;scene.add(lkWin);pickables.push(lkWin);
/* a chunky beige 90s CRT bezel round the lookup window (textures/lookup-bezel.webp, made with Gemini) */
TXL.load('textures/lookup-bezel.webp',t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;const bz=new THREE.Mesh(new THREE.PlaneGeometry(1.284,1.055),new THREE.MeshBasicMaterial({map:t,transparent:true,alphaTest:.05,toneMapped:false}));
  bz.position.set(0,-.004,-.004);bz.raycast=()=>{};bz.userData.mrKeep=true;lkWin.add(bz)});
const KEYS=['1234567890','QWERTYUIOP','ASDFGHJKL\'','ZXCVBNM-&.'];
function drawLookup(){const x=lkC.getContext('2d'),W=1024,H=768,cells=[];LK.cells=cells;const bev=(a,b,w,h,inset)=>{x.fillStyle='#c0c0c0';x.fillRect(a,b,w,h);x.fillStyle=inset?'#808080':'#fff';x.fillRect(a,b,w,3);x.fillRect(a,b,3,h);x.fillStyle=inset?'#fff':'#404040';x.fillRect(a,b+h-3,w,3);x.fillRect(a+w-3,b,3,h)};
  x.fillStyle='#c0c0c0';x.fillRect(0,0,W,H);const g=x.createLinearGradient(0,0,W,0);g.addColorStop(0,'#000080');g.addColorStop(1,'#1084d0');x.fillStyle=g;x.fillRect(6,6,W-12,52);
  x.fillStyle='#fff';x.font='bold 30px "Archivo",sans-serif';x.textAlign='left';x.fillText('💿 RecordFinder 95 — Scrobble Records',20,42);bev(W-62,12,44,40);x.fillStyle='#000';x.font='bold 30px Archivo,sans-serif';x.fillText('✕',W-52,44);cells.push([W-62,12,W-18,52,()=>closeLookup()]);
  x.fillStyle='#000';x.font='bold 26px Archivo,sans-serif';x.fillText('Search:',20,104);x.fillStyle='#fff';x.fillRect(130,72,W-150,46);x.fillStyle='#808080';x.fillRect(130,72,W-150,3);x.fillRect(130,72,3,46);
  x.fillStyle='#000';x.font='28px "Courier New",monospace';x.fillText((LK.q||'')+(Math.floor(performance.now()/500)%2?'_':' '),142,105,W-180);
  if(LK.mode==='order'){drawOrders(x,W,cells,bev);return}
  const per=6,pages=Math.max(1,Math.ceil(LK.res.length/per));LK.page=Math.min(LK.page,pages-1);
  x.fillStyle='#fff';x.fillRect(16,130,W-32,336);
  if(LK.q.length<2){x.fillStyle='#404040';x.font='24px Archivo,sans-serif';x.fillText('Type an album, artist or song. Pick a result and a green arrow appears on the record.',30,180,W-60);x.fillText('▶ GO also takes you there. Grip the window to move it.',30,220)}
  else if(!LK.res.length){x.fillStyle='#404040';x.font='24px Archivo,sans-serif';x.fillText('Not on the shelves. Press 🛒 ORDER IT IN to get it from '+orderSrc()+'.',30,180,W-60)}
  LK.res.slice(LK.page*per,LK.page*per+per).forEach((e,i)=>{const y=134+i*55,al=e.al;x.fillStyle=i%2?'#f2f2f2':'#fff';x.fillRect(18,y,W-36,53);x.fillStyle=ownedAl(al)?'#1d8a45':'#b0101a';x.fillRect(18,y,8,53);
    x.fillStyle='#000';x.font='bold 22px Archivo,sans-serif';x.fillText(e.song?`♪ ${e.song}`:al.t,36,y+23,560);x.font='18px Archivo,sans-serif';x.fillStyle='#333';x.fillText(`${al.a}${e.song?' · on '+(al.single?'a 7" single':al.t):''} · ${fmt(e.song?e.n:al.n)} plays${ownedAl(al)?' · ✓ yours':''}`,36,y+46,560);
    x.fillStyle='#000080';x.font='bold 17px Archivo,sans-serif';x.fillText(whereIs(al),610,y+32,280);bev(W-110,y+7,88,40);x.fillStyle='#000';x.font='bold 20px Archivo,sans-serif';x.fillText('▶ GO',W-96,y+34);
    cells.push([W-110,y+7,W-22,y+47,()=>{lkPick(e,true)}]);cells.push([18,y,W-115,y+53,()=>{lkPick(e,false)}])});
  x.fillStyle='#000';x.font='20px Archivo,sans-serif';x.fillText(`${LK.res.length} match${LK.res.length===1?'':'es'} · page ${LK.page+1}/${pages}${EXT.onShift&&EXT.onShift()?' · lookups halve tips':''}`,20,494,W-430);
  if(LK.q.length>=2){bev(W-420,472,230,34);x.fillStyle='#000';x.font='bold 19px Archivo,sans-serif';x.fillText('🛒 ORDER IT IN',W-400,496);cells.push([W-420,472,W-190,506,()=>lkOrderSearch()])}
  bev(W-180,472,74,34);bev(W-96,472,74,34);x.fillText('▲',W-150,497);x.fillText('▼',W-66,497);cells.push([W-180,472,W-106,506,()=>{LK.page=Math.max(0,LK.page-1)}]);cells.push([W-96,472,W-22,506,()=>{LK.page++}]);
  const kw=94,kh=48;KEYS.forEach((row,ri)=>{const ox=(W-row.length*(kw+6))/2;[...row].forEach((k,ki)=>{const a=ox+ki*(kw+6),b=516+ri*(kh+6);bev(a,b,kw,kh);x.fillStyle='#000';x.font='bold 26px Archivo,sans-serif';x.textAlign='center';x.fillText(k,a+kw/2,b+33);x.textAlign='left';cells.push([a,b,a+kw,b+kh,()=>lkType(k.toLowerCase())])})});
  const b=516+4*(kh+6);[['SPACE',150,420,' '],['⌫ BACK',580,170,'\b'],['CLEAR',760,150,'\x00']].forEach(([t,a,w,k])=>{bev(a,b,w,kh);x.fillStyle='#000';x.font='bold 24px Archivo,sans-serif';x.textAlign='center';x.fillText(t,a+w/2,b+33);x.textAlign='left';cells.push([a,b,a+w,b+kh,()=>lkType(k)])});
  lkT.needsUpdate=true}
function drawOrders(x,W,cells,bev){x.fillStyle='#fff';x.fillRect(16,130,W-32,336);const per=6,res=LK.sp,pages=Math.max(1,Math.ceil(res.length/per));LK.page=Math.min(LK.page,pages-1);
  x.fillStyle='#404040';x.font='22px Archivo,sans-serif';
  if(LK.busy)x.fillText(`Phoning the ${orderSrc()} warehouse…`,30,180);else if(!res.length)x.fillText(`${orderSrc()} has nothing for “${LK.q}”. Try fewer words.`,30,180,W-60);
  res.slice(LK.page*per,LK.page*per+per).forEach((r,i)=>{const y=134+i*55,ex=existingFor(r);x.fillStyle=i%2?'#f2f2f2':'#fff';x.fillRect(18,y,W-36,53);x.fillStyle='#1db954';x.fillRect(18,y,8,53);
    x.fillStyle='#000';x.font='bold 22px Archivo,sans-serif';x.fillText(r.t,36,y+23,700);x.font='18px Archivo,sans-serif';x.fillStyle='#333';x.fillText(`${r.a}${r.y?' · '+r.y:''}${r.n?` · ${r.n} track${r.n===1?'':'s'}`:''}${r.kind&&r.kind!=='album'?' · '+r.kind:''}${ex?' · already in stock':''}`,36,y+46,700);
    bev(W-170,y+7,148,40);x.fillStyle='#000';x.font='bold 19px Archivo,sans-serif';x.fillText(ex?'▶ FIND':'📦 ORDER',W-154,y+34);
    cells.push([W-170,y+7,W-22,y+47,async()=>{const al=ex||await orderIn(r);if(al){LK.mode='';closeLookup();pointAt(al,false)}}])});
  x.fillStyle='#000';x.font='20px Archivo,sans-serif';x.fillText(`Ordering from ${orderSrc()} · page ${LK.page+1}/${pages}`,20,494,W-430);
  bev(W-420,472,230,34);x.font='bold 19px Archivo,sans-serif';x.fillText('◀ BACK TO SHOP',W-404,496);cells.push([W-420,472,W-190,506,()=>{LK.mode='';LK.page=0}]);
  bev(W-180,472,74,34);bev(W-96,472,74,34);x.fillStyle='#000';x.fillText('▲',W-150,497);x.fillText('▼',W-66,497);cells.push([W-180,472,W-106,506,()=>{LK.page=Math.max(0,LK.page-1)}]);cells.push([W-96,472,W-22,506,()=>{LK.page++}]);
  const kw=94,kh=48;KEYS.forEach((row,ri)=>{const ox=(W-row.length*(kw+6))/2;[...row].forEach((k,ki)=>{const a=ox+ki*(kw+6),b=516+ri*(kh+6);bev(a,b,kw,kh);x.fillStyle='#000';x.font='bold 26px Archivo,sans-serif';x.textAlign='center';x.fillText(k,a+kw/2,b+33);x.textAlign='left';cells.push([a,b,a+kw,b+kh,()=>lkType(k.toLowerCase())])})});
  const b=516+4*(kh+6);[['SPACE',150,300,' '],['⌫ BACK',460,150,'\b'],['CLEAR',620,130,'\x00'],['🔎 SEARCH',760,150,'\r']].forEach(([t,a,w,k])=>{bev(a,b,w,kh);x.fillStyle='#000';x.font='bold 22px Archivo,sans-serif';x.textAlign='center';x.fillText(t,a+w/2,b+33);x.textAlign='left';cells.push([a,b,a+w,b+kh,()=>k==='\r'?lkOrderSearch():lkType(k)])});
  lkT.needsUpdate=true}
async function lkOrderSearch(){if(LK.q.length<2)return;LK.mode='order';LK.busy=true;LK.sp=[];LK.page=0;drawLookup();try{LK.sp=await orderSearch(LK.q)}catch(e){toast('Couldn’t reach '+orderSrc()+': '+e.message)}LK.busy=false;if(lkWin.visible)drawLookup()}
function lkType(k){if(k==='\b')LK.q=LK.q.slice(0,-1);else if(k==='\x00')LK.q='';else if(LK.q.length<40)LK.q+=k;LK.res=lookupSearch(LK.q);if(LK.mode!=='order')LK.page=0;SFX.play('blip',{vol:.25,rate:2});drawLookup()}
function lkPick(e,go){if(e.song)SONGPICK.set(e.al.key,e.song);closeLookup();pointAt(e.al,go)}
const lkRay=new THREE.Raycaster();
function openLookup(){if(!renderer.xr.isPresenting){openPanel('pfind');setTimeout(()=>$('fq').focus(),250);return}
  camera.getWorldPosition(_hd);camera.getWorldDirection(_p);_p.y=0;_p.normalize();
  lkRay.set(_hd.clone().setY(_hd.y-.18),_p);lkRay.far=1.2;lkRay.camera=camera;let hs=[];try{hs=lkRay.intersectObjects(scene.children,true)}catch(e){}hs=hs.filter(h=>h.object.visible&&h.object!==lkWin&&!h.object.isSprite&&!(h.object.material&&h.object.material.transparent&&h.object.material.opacity<.5)&&h.object.type!=='Line'&&h.object.type!=='Points');
  const dd=Math.max(.42,Math.min(.85,(hs.length?hs[0].distance:9)-.12));lkWin.position.set(_hd.x+_p.x*dd,_hd.y-.18,_hd.z+_p.z*dd);lkWin.lookAt(_hd.x,_hd.y-.18,_hd.z);lkWin.visible=true;drawLookup();if(qMenu)qMenu.visible=false}
function closeLookup(){lkWin.visible=false;if(lkWin.parent!==scene)scene.attach(lkWin);ctrls.forEach(s=>s.dragWin=false)}
tasks.push(dt=>{if(duckT>0){duckT-=dt;if(duckT<=0&&audio)audio.volume=QS.vol}return false});
tasks.push(()=>{if(lkWin.visible&&Math.floor(performance.now()/500)!==LK.blink){LK.blink=Math.floor(performance.now()/500);drawLookup()}return false});
EXT.hoverRect.lookup=hit=>{const px=hit.uv.x*1024,py=(1-hit.uv.y)*768,c=LK.cells.find(([a,b,cc,d])=>px>=a&&px<=cc&&py>=b&&py<=d);return c?[c[0],c[1],c[2],c[3],1024,768]:null};
EXT.pick.lookup=(h,hit)=>{if(!hit.uv)return;const px=hit.uv.x*1024,py=(1-hit.uv.y)*768,c=LK.cells.find(([a,b,cc,d])=>px>=a&&px<=cc&&py>=b&&py<=d);if(c){buzz(h,.25,20);c[4]();if(lkWin.visible)drawLookup()}};
EXT.pick.pc=()=>openLookup();
// the shop computer, on a little desk against the left wall behind the counter
{const g=new THREE.Group();g.position.set(-5.68,0,-.3);g.rotation.y=Math.PI/2;scene.add(g);const beige=new THREE.MeshStandardMaterial({color:0xd9d0b8,roughness:.6});
  box(.5,.06,.6,M.woodDark,0,.88,0,g);[[-.22,-.25],[.22,-.25],[-.22,.25],[.22,.25]].forEach(([a,b])=>box(.04,.85,.04,M.woodDark,b,.425,a,g));
  box(.36,.3,.32,beige,0,1.07,-.06,g);box(.26,.2,.12,beige,0,1.06,-.26,g);box(.4,.04,.16,beige,0,.93,.16,g);
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(.3,.225),new THREE.MeshBasicMaterial({map:lkT}));scr.position.set(0,1.08,.102);scr.userData={type:'pc'};g.add(scr);pickables.push(scr);
  const tag=canvasTex(512,96,(x,w,h)=>{x.fillStyle='#000080';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.font='bold 46px Archivo,sans-serif';x.textAlign='center';x.fillText('RECORD LOOKUP',w/2,64)});const tm=new THREE.Mesh(new THREE.PlaneGeometry(.36,.068),new THREE.MeshBasicMaterial({map:tag}));tm.position.set(0,1.27,.06);g.add(tm);
  drawLookup()}
BLOCK.push([-5.98,-5.35,-.6,0]);
{const g=new THREE.Group();g.position.set(-7.25,0,-5.75);g.rotation.y=Math.PI/2+.25;scene.add(g);const beige=new THREE.MeshStandardMaterial({color:0xd9d0b8,roughness:.6});
  box(.42,.95,.36,M.woodDark,0,.475,0,g);box(.36,.3,.32,beige,0,1.12,-.04,g);box(.26,.2,.12,beige,0,1.11,-.24,g);box(.4,.04,.16,beige,0,.97,.15,g);
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(.3,.225),new THREE.MeshBasicMaterial({map:lkT}));scr.position.set(0,1.13,.122);scr.userData={type:'pc'};g.add(scr);pickables.push(scr);
  const tag=canvasTex(512,96,(x,w,h)=>{x.fillStyle='#000080';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.font='bold 46px Archivo,sans-serif';x.textAlign='center';x.fillText('RECORD LOOKUP',w/2,64)});const tm=new THREE.Mesh(new THREE.PlaneGeometry(.36,.068),new THREE.MeshBasicMaterial({map:tag}));tm.position.set(0,1.32,.08);g.add(tm)}
EXT.block.push([-7.55,-6.95,-6.1,-5.4]);
// crossfade: start the next queued record 2.5s before the current preview ends
tasks.push(()=>{if(QUEUE.length&&audio&&playing&&!playing.sp&&audio.duration&&audio.currentTime>audio.duration-2.5&&!audio._xf){audio._xf=true;playQueued()}return false});
function shopShuffle(auto){
  if(EXT.onShift&&!EXT.onShift()&&!QS.free)return auto?null:toast('The shop shuffle is for when you’re on shift. At home, play records you own.');
  const pool=ALL.filter(a=>!a.single&&a.n>=3),al=pool[Math.floor(Math.random()*pool.length)];const h=freeHand();if(!al||h.held)return auto?null:toast('Free up a hand first');
  grab(h,{userData:{album:al},visible:true,updateMatrixWorld(){},getWorldPosition:v=>h.anchor.getWorldPosition(v||new THREE.Vector3()),getWorldQuaternion:q=>(q||new THREE.Quaternion()).identity()},{sticky:true,near:true});
  takeOut(h,h,{full:true});setTimeout(()=>{shuffleNext=true;place(h,platter)},350);toast(`${auto?'Auto DJ':'Shop shuffle'}: “${al.t}” by ${al.a}`)}
async function songStep(d){if(!playing)return toast('Nothing playing');
  if(playing.sp){SP.skip(d);return}
  const tr=playing.tracks||await albumOrder(playing.al);playing.tracks=tr;const ok=tr.filter(x=>x.previewUrl);if(ok.length<2)return toast('No other tracks to skip to');
  const cur=ok.findIndex(x=>audio&&audio.src===x.previewUrl),nx=ok[((cur<0?0:cur)+d+ok.length)%ok.length];playSong(nx.trackName)}
function luckyDip(){const ok=crates.filter(c=>c.list&&c.list.length);if(!ok.length)return toast('The Stacks are still being built');const c=ok[Math.floor(Math.random()*ok.length)];const [p]=crateStand(c);
  if(renderer.xr.isPresenting){teleportTo(p);c.g.updateMatrixWorld();turnToward(c.g.getWorldPosition(new THREE.Vector3()))}else go(p);toast(`Lucky dip: crate ${short(c.list[0].a)}–${short(c.list[c.list.length-1].a)}`)}
function quickItems(){
  const W=window.WORK,Hm=window.HOME,area=areaOf(dolly.position.x),on=v=>v?'ON':'OFF';
  if(qTab===0&&mrLock()&&EXT.mrQuick)return EXT.mrQuick();
  if(qTab===0)return [
    ['Record lookup','green arrow to any record',()=>openLookup()],['Shop floor',area==='shop'?'you are here':'',()=>goShop()],['Listening room',area==='room'?'you are here':'',()=>goRoom()],
    ['The Stacks','every album, A to Z',()=>goStacks()],['Home','your bedroom',()=>EXT.goHome&&EXT.goHome()],
    ['Behind the counter','serve customers',()=>{if(renderer.xr.isPresenting){teleportTo(V(-4.6,-.95));turnToward(V3(-4.6,1.4,-3))}else{go(V(-4.6,-.95));faceTo=0}}],
    ['Stacks computer','find any artist',()=>STACKS.goToBoard()],['Lucky dip','random crate',luckyDip],['Turn around','180°',()=>turnBy(Math.PI),1],
    ['Face the room','middle of the room',()=>{const a=area;turnToward(a==='home'?V3(16.75,1,-5):a==='room'?V3(8.5,1,-5):a==='hall'?V3(-14,1,-5):V3(0,1,-5))},1]];
  if(qTab===1){const np=playing?`${playing.song||playing.al.t}`:'nothing playing';return [
    ['Stop',np,()=>stop(),1],['Next song',playing?'skip':'',()=>songStep(1),1],['Previous song','',()=>songStep(-1),1],
    ['Shop shuffle','random record (at work)',shopShuffle],['Volume down',Math.round(QS.vol*100)+'%',()=>setVol(QS.vol-.1,1),1],['Volume up',Math.round(QS.vol*100)+'%',()=>setVol(QS.vol+.1,1),1],
    ['Put it all back','empty both hands',()=>{hands.forEach(h=>h.held&&putBack(h))},1],
    ['Queue next',`${QUEUE.length}/3 · record in hand`,()=>queueNext(hands.find(x=>x.held)),1],['Price tag','record in hand',()=>{const h=hands.find(x=>x.held);if(h&&window.WORK)window.WORK.tagHeld(h);else toast('Hold a record first')},1],
    ['Add to My picks',hands.some(h=>h.held)?'record in hand':'hold a record',()=>{const h=hands.find(x=>x.held);if(h)addToShelf(h.held.al);else toast('Hold a record first')},1],
    ['Spotify',SP.connected()?'connected':'not connected',()=>toast(SP.connected()?'Playing through Spotify':'Connect Spotify on the page, outside VR'),1]]}
  if(qTab===2){const it=[];
    if(W){const SH=W.SH,c=W.front&&W.front();
      if(!SH){const ok=W.SHIFTS.map((s,i)=>[s,i]).filter(([s])=>W.C.shifts>=s.need).map(([s,i])=>{const sl=W.nextSlot(s);return [s,i,sl.day*1440+sl.t]}).sort((a,b)=>a[2]-b[2]);ok.slice(0,3).forEach(([s,i])=>it.push([s.name,'clock in · '+W.slotLabel(s),()=>W.startShift(i)]))}
      else{it.push(['Say that again',c?c.name:'no one waiting',()=>c&&W.give({held:null},c),1],['Another clue',c&&c.req.type==='vague'?`${c.req.clues.length-c.req.shown} left`:'vague ones only',()=>c&&W.clue(c),1],
        ['Ask the till','halves the tip',()=>c&&W.askTill(c),1],['End shift','',()=>W.endShift(true)])}}
    if(W&&W.sandbox&&W.sandbox()&&!(W.SH)){const nl=W.nightList().filter(n=>!n.spotify),pk=a=>a[Math.floor(Math.random()*a.length)];it.push(['🧪 DJ night now','free play: a random hosted night',()=>W.sandboxAction('sb:host:'+pk(nl.filter(n=>!n.band)).id)]);it.push(['🧪 Band now','free play: a random band',()=>W.sandboxAction('sb:host:'+pk(nl.filter(n=>n.band)).id)]);it.push(['🧪 Be the DJ now','free play: your own set, right now',()=>W.sandboxAction('sb:gig:'+pk(nl.filter(n=>!n.band)).id)]);it.push(['🧪 Record Store Day','free play: start it now',()=>W.sandboxAction('sb:rsd')])}
    if(W&&W.sandbox&&W.sandbox()&&W.SH)it.push(['🧪 Speed','free play: 1× / 3× / 8×',()=>W.sandboxAction('sb:speed')]);
    if(W&&W.DJ&&W.DJ.on){if(W.pitMode==='wall')it.push(['💥 GO!','send the wall of death charging',()=>W.wallGo()]);else it.push(['📣 Wall of death','split the floor, you choose when they charge',()=>W.callPit('wall')]);it.push(['📣 Circle pit','everyone runs in a circle',()=>W.callPit('circle')])}
    if(W&&W.DJ&&W.DJ.on&&window.CLUB&&window.CLUB.L){const CL=window.CLUB,ids=Object.keys(CL.PRESETS).filter(k=>k!=='strobe'),cur=ids.indexOf(CL.L.preset);it.push(['💡 Lights: '+(CL.PRESETS[CL.L.preset]?CL.PRESETS[CL.L.preset].name:'custom'),'next preset',()=>{CL.preset(ids[(cur+1)%ids.length]);toast('Lights: '+CL.PRESETS[CL.L.preset].name)}])}
    if(W&&!W.SH&&W.C.gig){const g=W.C.gig;it.push(['🎤 '+g.name,g.day===W.C.cal.day?'your night: start it':'your night is booked',()=>{if(g.day===W.C.cal.day)W.startGig();else{W.setBoard('dj');toast('Your night is on the chalkboard')}}])}
    if(W&&!W.SH){it.push(['DJ nights','host one, or be the DJ',()=>{W.setBoard('dj');toast('Pick a night on the chalkboard behind the counter')}]);it.push(['Sleep till morning',W.calStr()+' '+W.hhmm(W.C.cal.t),()=>W.sleep()])}
    if(Hm){it.push(['Telly',Hm.G.on?'on':'off',()=>Hm.togglePower(),1]);
      it.push(['Wallpaper','next one you own',()=>{const C=W.C;const own=[0,1,2,3].filter(i=>i===0||C.items['wall'+i]);Hm.chooseWall(own[(own.indexOf(C.room.wall||0)+1)%own.length])},1])}
    return it}
  if(qTab===3)return [['Turning',turnName(),()=>setTurn(TURNS[(TURNS.indexOf(turnKey())+1)%TURNS.length]),1],['Smooth turn speed',QS.smooth?turnKey().slice(7):'snap turning is on',()=>{if(!QS.smooth)setTurn('smooth-slow');else{const o=['slow','medium','fast'];setTurn('smooth-'+o[(o.indexOf(turnKey().slice(7))+1)%3])}},1],
    ['Comfort vignette',on(QS.vignette),()=>{QS.vignette=!QS.vignette;saveQS()},1],['Seated mode',on(QS.seated),()=>{QS.seated=!QS.seated;saveQS()},1],
    ['Taller','height '+(QS.h>=0?'+':'')+Math.round(QS.h*100)+' cm',()=>{QS.h=Math.min(.6,Math.round((QS.h+.05)*100)/100);applyPerf();saveQS()},1],
    ['Shorter','height '+(QS.h>=0?'+':'')+Math.round(QS.h*100)+' cm',()=>{QS.h=Math.max(-.6,Math.round((QS.h-.05)*100)/100);applyPerf();saveQS()},1],
    ['Recentre','face forward',()=>{dolly.rotation.y=0;toast('Recentred')},1],['Turn around','180°',()=>turnBy(Math.PI),1],
    ['Controller guides',on(QS.hints),()=>{QS.hints=!QS.hints;saveQS()},1],['Record outlines',QS.outlines?'green = yours, red = not':'OFF',()=>{QS.outlines=!QS.outlines;OUTLINES=QS.outlines;refreshOwned();saveQS()},1]];
  return [
    ['Quality',QNAME[QS.q]+(QS.q==='fast'||QS.q==='potato'?' (smoother)':''),()=>{QS.q=QUALITY[(QUALITY.indexOf(QS.q)+1)%4];applyPerf();saveQS();toast(`Quality: ${QNAME[QS.q]}. Resolution changes apply next time you enter VR.`)},1],
    ['3D sound',on(QS.spatial),()=>{QS.spatial=!QS.spatial;applyPerf();saveQS()},1],['Sound effects',on(QS.sfx),()=>{QS.sfx=!QS.sfx;applyPerf();saveQS()},1],
    ['Free play',QS.free?'ON: play anything':'OFF: own it to play it',()=>{QS.free=!QS.free;saveQS()},1],
    ['Brightness',QS.bright<1?'dim':QS.bright>1.1?'bright':'normal',()=>{QS.bright=QS.bright<1?1.06:QS.bright>1.1?.9:1.3;applyPerf();saveQS()},1],
    ['Your room','passthrough mixed reality',()=>{if(mrLock())return toast('You’re already in your room');MR.requestFromVR()}],
    ['Exit VR','back to the page',()=>{const s=renderer.xr.getSession();s&&s.end()}]]}
function drawQuick(){
  const x=qC.getContext('2d'),W=768,H=1024;qMenu.userData.drawn=performance.now();qCells=[];
  x.clearRect(0,0,W,H);x.fillStyle='rgba(20,16,16,.94)';x.beginPath();x.roundRect(4,4,W-8,H-8,40);x.fill();x.strokeStyle='#ffd23f';x.lineWidth=5;x.stroke();
  const Wk=window.WORK,cash=Wk?'£'+Wk.C.cash.toFixed(2):'';
  x.fillStyle='#ffd23f';x.font='52px "Archivo Black",sans-serif';x.textAlign='left';x.fillText('Quick menu',36,82);
  x.fillStyle='#fff6f2';x.font='800 30px Archivo,sans-serif';x.textAlign='right';x.fillText(cash+(Wk&&Wk.SH?' · on shift':''),W-36,80);
  QTABS.forEach((t0,i)=>{const t=i===0&&mrLock()?'Room':t0,w=(W-72)/QTABS.length,x0=36+i*w;x.fillStyle=i===qTab?'#ffd23f':'rgba(255,255,255,.1)';x.beginPath();x.roundRect(x0+4,112,w-8,74,20);x.fill();
    x.fillStyle=i===qTab?'#170707':'#fff6f2';x.textAlign='center';x.font=`800 ${t.length>8?20:t.length>5?24:28}px Archivo,sans-serif`;x.fillText(t,x0+w/2,160,w-12);qCells.push([x0,112,x0+w,186,()=>{qTab=i},1])});
  const it=quickItems();it.slice(0,12).forEach(([l,sub,f,keep],k)=>{const col=k%2,row=k>>1,cw=(W-84)/2,x0=36+col*(cw+12),y0=208+row*132;
    x.fillStyle='rgba(255,255,255,.1)';x.beginPath();x.roundRect(x0,y0,cw,118,22);x.fill();x.textAlign='left';x.fillStyle='#fff6f2';x.font='36px "Archivo Black",sans-serif';x.fillText(l,x0+20,y0+54,cw-36);
    x.fillStyle='#ffd23f';x.font='700 26px Archivo,sans-serif';x.fillText(sub||'',x0+20,y0+94,cw-36);qCells.push([x0,y0,x0+cw,y0+118,f,keep])});
  if(!it.length){x.fillStyle='#fff6f2';x.textAlign='center';x.font='700 30px Archivo,sans-serif';x.fillText('Nothing here yet',W/2,400)}
  x.fillStyle='rgba(255,246,242,.6)';x.textAlign='center';x.font='600 24px Archivo,sans-serif';x.fillText('Point with your right hand and pull the trigger · stick click closes',W/2,H-30,W-60);
  qT.needsUpdate=true}
function toggleQuick(st){if(qMenu.visible&&qMenu.parent===st.grip){qMenu.visible=false;buzz(st.h,.2,20);return}st.grip.add(qMenu);qMenu.visible=true;drawQuick();buzz(st.h,.35,30)}
EXT.hoverRect.qmenu=hit=>{const px=hit.uv.x*768,py=(1-hit.uv.y)*1024,c=qCells.find(([a,b,cc,d])=>px>=a&&px<=cc&&py>=b&&py<=d);return c?[c[0],c[1],c[2],c[3],768,1024]:null};
EXT.pick.qmenu=(h,hit)=>{if(!hit.uv)return;const px=hit.uv.x*768,py=(1-hit.uv.y)*1024,c=qCells.find(([a,b,cc,d])=>px>=a&&px<=cc&&py>=b&&py<=d);if(!c)return;buzz(h,.3,25);c[4]();if(c[5])drawQuick();else{qMenu.visible=false;ui()}};
applyPerf();drawAmp();
/* ---------- STAIRS up to your room: seven steps up the listening room's far wall to a landing and a door. Walk through
   the door (or tap it) and you're in your bedroom, coming in by the door where the bass used to hang; that door brings
   you back out at the top of the stairs. The bedroom isn't really above the shop, so the door is where the trick happens. */
const STAIR={x0:9.95,x1:10.95,zb:-3.35,zt:-5.45,zl:-6.2,n:7,top:1.05};
const stairY=(x,z)=>{if(x<STAIR.x0-.05||x>STAIR.x1+.05||z>STAIR.zb||z<STAIR.zl-.05)return 0;if(z<=STAIR.zt)return STAIR.top;return Math.min(1,(STAIR.zb-z)/(STAIR.zb-STAIR.zt))*STAIR.top};
(()=>{const run=(STAIR.zb-STAIR.zt)/STAIR.n,rise=STAIR.top/STAIR.n,w=STAIR.x1-STAIR.x0,cx=(STAIR.x0+STAIR.x1)/2,tread=M.woodDark||M.wood,riser=M.wood||M.woodDark;
  const tm=new THREE.MeshStandardMaterial({color:0x3a2a1e,roughness:.8});
  for(let k=0;k<STAIR.n;k++){const h=(k+1)*rise,z=STAIR.zb-run*(k+.5);const b=box(w,h,run,riser,cx,h/2,z);b.userData={type:'floor'};pickables.push(b);
    box(w+.02,.025,run+.02,tread,cx,h+.0125,z);box(w+.02,.03,.04,tm,cx,h-.01,z+run/2)} // tread top + dark nosing
  const lz=(STAIR.zt+STAIR.zl)/2,ld=STAIR.zt-STAIR.zl,land=box(w,STAIR.top,ld,riser,cx,STAIR.top/2,lz);land.userData={type:'floor'};pickables.push(land);box(w+.02,.025,ld+.02,tread,cx,STAIR.top+.0125,lz);
  // handrail on the open side: posts and a rail that follows the slope, then runs along the landing
  const rm=new THREE.MeshStandardMaterial({color:0x2a1d14,roughness:.6}),rx=STAIR.x0+.04;
  for(let k=0;k<=STAIR.n;k+=2){const z=STAIR.zb-run*k-run*.5,y=stairY(cx,z);box(.05,.9,.05,rm,rx,y+.45,z)}
  box(.05,.9,.05,rm,rx,STAIR.top+.45,STAIR.zl+.05);
  {const L=Math.hypot(STAIR.zb-STAIR.zt,STAIR.top),r=box(.06,.05,L,rm,rx,STAIR.top/2+.9,(STAIR.zb+STAIR.zt)/2-run*.5);r.rotation.x=Math.atan2(STAIR.top,STAIR.zb-STAIR.zt)}
  box(.06,.05,ld,rm,rx,STAIR.top+.9,lz);
  // the door at the top, with a hand-made "my room" sign
  const DZ=lz,dw=.74,dh=1.95,y0=STAIR.top;box(.05,dh,dw,new THREE.MeshStandardMaterial({color:0xf3f0ea,roughness:.55}),STAIR.x1-.03,y0+dh/2,DZ);
  box(.07,.06,dw+.14,tm,STAIR.x1-.035,y0+dh+.03,DZ);box(.07,dh,.06,tm,STAIR.x1-.035,y0+dh/2,DZ-dw/2-.04);box(.07,dh,.06,tm,STAIR.x1-.035,y0+dh/2,DZ+dw/2+.04);
  box(.06,.05,.05,M.metal||tm,STAIR.x1-.07,y0+1,DZ+dw/2-.1);
  const sign=canvasTex(512,256,(c,w2,h2)=>{c.fillStyle='#f6e7b0';c.fillRect(0,0,w2,h2);c.strokeStyle='#5b3a1e';c.lineWidth=10;c.strokeRect(8,8,w2-16,h2-16);c.fillStyle='#2a1a10';c.textAlign='center';c.font='72px "Permanent Marker",cursive';c.fillText('MY ROOM',w2/2,112);c.fillStyle='#d0141b';c.font='44px "Permanent Marker",cursive';c.fillText('knock first!',w2/2,192)});
  const sm=new THREE.Mesh(new THREE.PlaneGeometry(.42,.21),new THREE.MeshStandardMaterial({map:sign,roughness:.9}));sm.position.set(STAIR.x1-.06,y0+1.5,DZ);sm.rotation.y=-Math.PI/2;scene.add(sm);
  const dp=new THREE.Mesh(new THREE.PlaneGeometry(dw,dh),new THREE.MeshBasicMaterial({visible:false}));dp.position.set(STAIR.x1-.07,y0+dh/2,DZ);dp.rotation.y=-Math.PI/2;dp.userData={type:'stairdoor'};scene.add(dp);pickables.push(dp);
  // you can't step off the side of the high part (that's what the rail is for)
  EXT.block.push([9.7,STAIR.x0+.02,STAIR.zl,STAIR.zb-.9]);
  EXT.walk.push((x,z)=>x>STAIR.x0+.08&&x<STAIR.x1-.12&&z<STAIR.zb+.35&&z>STAIR.zl+.12);
})();
const BED_DOOR={x:19.5,z0:-3.52,z1:-2.68},LAND={x:10.32,z:(STAIR.zt+STAIR.zl)/2};
let doorCool=0,floorY=0;
function jumpTo(x,z,yw){path=[];if(renderer.xr.isPresenting){teleportTo(V(x,z));}else{dolly.position.set(x,0,z);yaw=yw;pitch=-.05;faceTo=null}doorCool=1.2;ui()}
function upToRoom(){jumpTo(BED_DOOR.x-.62,(BED_DOOR.z0+BED_DOOR.z1)/2,Math.PI/2);if(EXT.goHome&&EXT.arriveHome)EXT.arriveHome();toast('🏠 Up to your room')}
function downToShop(){jumpTo(LAND.x,LAND.z,Math.PI/2);toast('Down the stairs to the shop')}
EXT.pick.stairdoor=()=>upToRoom();
tasks.push(dt=>{const d=dolly.position;camera.getWorldPosition(_hd);const hx=_hd.x,hz=_hd.z;
  // your floor height comes from where your HEAD is (in VR the dolly origin is the middle of your play space, not you)
  const fy=areaOf(hx)==='room'?stairY(hx,hz):0;floorY+=(fy-floorY)*Math.min(1,dt*10);if(Math.abs(fy-floorY)<.002)floorY=fy;
  if(!renderer.xr.isPresenting)d.y=floorY; // in VR stepVR adds it on top of your height setting
  if(doorCool>0){doorCool-=dt;return false}
  if(floorY>.8&&hx>STAIR.x1-.36&&hz<STAIR.zt-.05&&hz>STAIR.zl+.05)upToRoom();
  else if(hx>BED_DOOR.x-.42&&hz>BED_DOOR.z0&&hz<BED_DOOR.z1)downToShop();
  return false});
/* floor pads that take you straight to each room */
function makePads(){
  const pad=(x,z,text,go)=>{const t=canvasTex(512,512,(c,w,h)=>{c.fillStyle='rgba(29,185,84,.9)';c.beginPath();c.arc(w/2,h/2,w/2-8,0,TAU);c.fill();c.strokeStyle='#fff';c.lineWidth=14;c.stroke();c.fillStyle='#fff';c.textAlign='center';c.font='72px "Archivo Black",sans-serif';c.fillText('GO',w/2,h/2-20);c.font='800 52px Archivo,sans-serif';wrap(c,text,w/2,h/2+50,w-90,58,2)});
    const m=new THREE.Mesh(new THREE.CircleGeometry(.42,40),new THREE.MeshBasicMaterial({map:t,transparent:true}));m.rotation.x=-Math.PI/2;m.position.set(x,.012,z);m.userData={type:'pad',go};scene.add(m);pickables.push(m)};
  EXT.pads.forEach(f=>f(pad));
  pad(2.6,-5.6,'Listening room',goRoom);pad(-4.4,-5.8,'The Stacks',goStacks);pad(7.6,-3,'Back to the shop',goShop);if(HALL.ok)pad(-7,-6.6,'Back to the shop',goShop);
}
renderer.xr.addEventListener('sessionstart',()=>{SFX.unlock();camera.position.set(0,0,0);camera.rotation.set(0,0,0);dolly.rotation.y=yaw;screenHand.anchor.visible=false;$('st').textContent='In VR: follow the guide on each controller.'});
renderer.xr.addEventListener('sessionend',()=>{camera.position.set(0,1.6+QS.h,0);applyPerf();yaw=dolly.rotation.y;dolly.rotation.y=0;screenHand.anchor.visible=true;ui()});

/* =========================================================
   UI
   ========================================================= */
function ui(){
  const h=screenHand.held,acts=[];const area=areaOf(dolly.position.x);
  if(h){const al=h.al;$('held').innerHTML=`<div><b>${esc(al.t)}</b><br><span>${esc(al.a)} · ${fmt(al.n)} plays · ${al.single?'7" single':'#'+(al.i+1)}${genreOf(al)?' · '+esc(genreOf(al)):''}</span><br>${ownedAl(al)?'<b style="color:#2ee06b">✓ In your collection: plays in full</b>':QS.free?'<b style="color:#ffd23f">Free play is on: plays in full</b>':'<b style="color:#ff5a63">✗ Not yours yet: 30-second preview only</b>'}</div>`;
    if(h.kind==='sleeve')acts.push(['Take the vinyl out','y',()=>takeOut(screenHand,screenHand,{full:true})]);
    if(h.kind==='sleeve'&&!h.empty)acts.push([h.flipped?'🔄 Flip to the front':'🔄 Flip it over','',()=>flipHeld(screenHand)]);
    else acts.push([area==='room'||area==='home'?'Play':'Play in the listening room','y',playHeld]);
    acts.push(['Put back','',()=>putBack(screenHand)]);
    acts.push(['🥏 Throw it','',()=>{const f=new THREE.Vector3(0,0,-1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));throwHeld(screenHand,f.multiplyScalar(7).add(new THREE.Vector3(0,2.2,0)))}]);
    if(area==='room'||area==='shop')acts.push([`⏭ Queue next (${QUEUE.length}/3)`,'',()=>queueNext(screenHand)]);
    SHELVES.slice(0,3).forEach((s2,i)=>acts.push([`+ ${s2.name}`,'',()=>addToShelf(al,i)]));
    if((al.songs||[]).length>1)acts.push(['sel',h.song||'',sg=>{h.song=sg;if(sg)SONGPICK.set(al.key,sg);else SONGPICK.delete(al.key)},al]);
  }else{
    if(focusCrate&&area==='hall'&&focusCrate.f>=0){const c=focusCrate,al=c.list[c.f];
      $('held').innerHTML=`<div><span>Crate ${esc(short(c.list[0].a))}–${esc(short(c.list[c.list.length-1].a))} · record ${c.f+1} of ${c.list.length}</span><br><b>${esc(al.t)}</b> <span>${esc(al.a)} · ${fmt(al.n)} plays</span></div>`;
      acts.push(['‹ Flip back','',()=>flip(c,-1)],['Flip ›','y',()=>flip(c,1)],['Pick it up','',()=>grab(screenHand,c.front)]);
    }else $('held').innerHTML=playing?`<div><span>Now playing</span><br><b>${esc(playing.song||playing.al.t)}</b> <span>${esc(playing.al.a)} · ${esc(playing.al.t)}</span></div>`:'';
    if(area!=='shop')acts.push(['Back to the shop','',goShop]);
    if(area!=='hall')acts.push(['The Stacks',area==='shop'?'y':'',goStacks]);else acts.push(['Stacks computer','',()=>STACKS.goToBoard()]);
    if(area!=='room')acts.push(['Listening room',area==='shop'?'y':'',goRoom]);
    if(playing){acts.push(['Open in Spotify','',()=>openSpotify(playing.al,playing.song)]);acts.push(['Stop','',()=>stop()]);acts.push(['🔉','',()=>setVol(QS.vol-.1)]);acts.push([`🔊 ${Math.round(QS.vol*100)}%`,'',()=>setVol(QS.vol+.1)]);if((playing.al.songs||[]).length>1)acts.push(['sel',playing.song,playSong,playing.al])}
  }
  EXT.acts.forEach(f=>f(acts,area,h));
  $('acts').innerHTML='';acts.forEach(([l,c,f,al])=>{
    if(l==='sel'){const sel=document.createElement('select');sel.setAttribute('aria-label','Song');sel.style.cssText='width:auto;max-width:100%;min-height:44px;flex:1 1 200px';
      {const o=document.createElement('option');o.value='';o.textContent='▶ Play from track 1';if(!c)o.selected=true;sel.appendChild(o)}
      al.songs.forEach(([t,n])=>{const o=document.createElement('option');o.value=t;o.textContent=`${t} · ${fmt(n)} plays`;if(t===c)o.selected=true;sel.appendChild(o)});sel.onchange=()=>f(sel.value||null);$('acts').appendChild(sel);return}
    const b=document.createElement('button');b.className='b'+(c?' '+c:'');b.textContent=l;b.onclick=f;$('acts').appendChild(b)});
}
function playHeld(){
  const ar=areaOf(dolly.position.x);if(ar!=='room'&&ar!=='home'){goRoom();toast('Walking to the listening room. Tap Play when you get there.');return}
  playNow();
}
function playNow(){const h=screenHand;if(!h.held||h.held.kind!=='disc')return;place(h)}
/* quietly fetches every cover you haven't got yet: racks first, then The Stacks by plays */
let bgDone=0,bgRunning=false;
async function collectCovers(){
  if(bgRunning)return;bgRunning=true;
  const order=[...new Set([...ALB,...ALL.filter(a=>!a.single)])];
  for(const al of order){
    if(SAVED.has(al.key)||noneRecently(al.key))continue;
    while(document.hidden||active>=3)await sleep(800);
    active++;try{const bm=await fetchCover(al,true);if(bm){await saveCover(al,bm);sliceColour(al,bm);const e=TEX.get(al.key);if(e&&e.state!==2){e.img=bm;e.canvas.getContext('2d').drawImage(bm,0,0,256,256);e.tex.needsUpdate=true;e.state=2}else if(bm.close&&!e)bm.close()}}
    finally{free()}bgDone++;if(bgDone%10===0)status();
    await sleep(al.mb?250:0);
  }
  bgRunning=false;status();
}
function coverStats(){const albums=ALL.filter(a=>!a.single);return {saved:albums.filter(a=>SAVED.has(a.key)).length,none:albums.filter(a=>noneRecently(a.key)&&!SAVED.has(a.key)).length,total:albums.length}}
function status(){try{libStatus()}catch(e){}
  const parts=[];if(gTotal&&gDone<gTotal)parts.push(`Sorting records into genres: ${gDone} of ${gTotal} artists${mbDead?' (iTunes)':''}`);
  if(STACK_INFO)parts.push(STACK_INFO);
  if(ALL.length){const cs=coverStats();if(cs.saved+cs.none<cs.total)parts.push(`Covers saved: ${fmt(cs.saved)} of ${fmt(cs.total)}`);renderCoverPanel(cs)}
  if(!renderer.xr.isPresenting)$('st').textContent=parts.join(' · ')||'Drag to look · tap the floor to walk · tap a record to pick it up';
}
// panels
const panels=['pfind','pshelves','pposters','phelp','pspotify','pwork','phome'];
const openPanel=id=>panels.forEach(p=>$(p).classList.toggle('on',p===id));
$('bfind').onclick=()=>{openPanel('pfind');setTimeout(()=>$('fq').focus(),250)};$('bshelves').onclick=()=>{openPanel('pshelves');renderShelves()};$('bposters').onclick=()=>openPanel('pposters');$('bhelp').onclick=()=>openPanel('phelp');
$('bsp').onclick=()=>{openPanel('pspotify');spStatus()};
/* your own scrobbles: load a CSV, keep it on this device, reload into it */
function libStatus(){if(!D)return;$('libst').textContent=window.__LIBUSER?`The shop is stocked from ${D.user}'s library: ${fmt(D.total)} scrobbles, ${fmt(ALB.length)} albums.`:`The shop is stocked from the built-in library (${D.user}, ${fmt(D.total)} scrobbles). Load your own last.fm CSV to fill it with your music.`;$('libreset').hidden=!window.__LIBUSER}
if($('lfmgo')){$('lfmuser').value=LS.get('ss-lfm-user','');$('lfmkey').value=LS.get('ss-lfm-key','');$('lfmuser').onchange=e=>LS.set('ss-lfm-user',e.target.value.trim());$('lfmkey').onchange=e=>LS.set('ss-lfm-key',e.target.value.trim());$('lfmgo').onclick=()=>{LS.set('ss-lfm-user',$('lfmuser').value.trim());LS.set('ss-lfm-key',$('lfmkey').value.trim());fetchWeek(true)}}
$('libfile').onchange=async e=>{const f=e.target.files[0];if(!f)return;$('libst').textContent=`Reading ${f.name}…`;
  try{const txt=await f.text();$('libst').textContent=`Sorting ${fmt(Math.round(f.size/1024))} KB of scrobbles…`;await new Promise(r=>setTimeout(r,30));
    const lib=Agg.readFile(f,txt);await Agg.lib.save(lib);$('libst').textContent=`Loaded ${fmt(lib.D.total)} scrobbles for ${lib.D.user}. Restocking the shop…`;setTimeout(()=>location.reload(),600)}
  catch(err){$('libst').textContent='Couldn’t read that file: '+err.message+' It needs artist, album and track columns (and ideally a date).'}};
$('libreset').onclick=async()=>{await Agg.lib.clear();location.reload()};
function plStatus(){const el=$('plst');if(!el)return;el.textContent=!SP.connected()?'Connect Spotify and your own playlists turn up on a rack in the shop (and help sort genres).':PL?`${PL.lists.length} playlist${PL.lists.length===1?'':'s'} on the “Your playlists” rack · synced ${new Date(PL.at).toLocaleString('en-GB',{weekday:'short',hour:'2-digit',minute:'2-digit'})}`:'Your playlists will appear on a rack in the shop after the first sync.'}
function ytStatus(){plStatus();const k=YT.enabled();$('ytst').textContent=k?'YouTube is set up: owned records and DJ nights can play full songs and music videos.':'Add your own YouTube API key to find songs on YouTube (a playlist link works without one).';
  $('ytkey').value=YT.key()?'••••••••'+YT.key().slice(-4):'';$('ytpl').value=YT.playlistUrl();$('ssrc').value=LS.get('ss-src','auto');$('ytwall').checked=YT.wantWall()}
$('plsync').onclick=()=>{if(!SP.connected())return toast('Connect Spotify first');toast('Syncing your playlists…');syncPlaylists(true)};
$('ytsave').onclick=()=>{const v=$('ytkey').value.trim();if(v&&!v.startsWith('••'))YT.setKey(v);const pl=$('ytpl').value.trim();if(pl&&!YT.listId(pl))return toast('That doesn’t look like a YouTube playlist link (it needs “list=” in it).');YT.setPlaylist(pl);spStatus();toast(YT.enabled()?'YouTube saved.':'Saved.')};
$('ytclear').onclick=()=>{YT.setKey('');spStatus();toast('YouTube key removed from this device.')};
$('ssrc').onchange=e=>{LS.set('ss-src',e.target.value);toast(e.target.value==='youtube'?'Full songs from YouTube':e.target.value==='spotify'?'Full songs from Spotify':'Full songs from whichever is set up')};
$('ytwall').onchange=e=>{if(YT.wantWall()!==e.target.checked)document.getElementById('ytbig')?document.getElementById('ytbig').click():LS.set('ss-yt-wall',e.target.checked)};
$('shand').onchange=e=>{window.HANDS&&window.HANDS.setTone(+e.target.value)};$('sgore').onchange=e=>LS.set('ss-gore',e.target.checked);$('sq').onchange=e=>{QS.q=e.target.value;applyPerf();saveQS()};$('sturn').onchange=e=>setTurn(e.target.value);$('svig').onchange=e=>{QS.vignette=e.target.checked;saveQS()};$('sout').onchange=e=>{QS.outlines=e.target.checked;OUTLINES=QS.outlines;refreshOwned();saveQS()};$('ssp').onchange=e=>{QS.spatial=e.target.checked;applyPerf();saveQS()};$('ssf').onchange=e=>{QS.sfx=e.target.checked;applyPerf();saveQS()};$('sfp').onchange=e=>{QS.free=e.target.checked;saveQS()};$('sh').oninput=e=>{QS.h=+e.target.value/100;applyPerf();saveQS()};applyPerf();
$('spgo').onclick=()=>SP.login();$('spout').onclick=()=>{SP.logout();LS.set('ss-sp-dev','');spStatus();toast('Spotify disconnected')};
$('sprf').onclick=()=>spStatus();$('spdev').onchange=e=>{LS.set('ss-sp-dev',e.target.value);if(e.target.value==='turntable')SP.activate();toast('Records will play on '+e.target.selectedOptions[0].textContent)};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>openPanel(null));
let SEARCH=[],fqT=0;
$('fq').addEventListener('input',()=>{clearTimeout(fqT);fqT=setTimeout(findRun,140)});
function findRun(){const q=norm($('fq').value);if(q.length<2){$('fres').innerHTML=`<p class="hint">Type at least two letters. Every album and song you’ve played is here, and anything else can be ordered in from ${orderSrc()}.</p>`;return}
  const al=[],so=[];for(const e of SEARCH){if(e.s.includes(q)){if(e.song){if(so.length<15)so.push(e)}else if(al.length<15)al.push(e)}if(al.length>=15&&so.length>=15)break}
  const row=(e,i)=>`<div class="rf-row" style="border-left:6px solid ${ownedAl(e.al)?'#1d8a45':'#b0101a'}"><div class="rf-t"><b>${esc(e.song?'♪ '+e.song:e.al.t)}</b><br><span>${e.song?`on ${esc(e.al.single?'a 7" single':e.al.t)} · `:''}${esc(e.al.a)} · ${fmt(e.song?e.n:e.al.n)} plays${ownedAl(e.al)?' · ✓ yours':''}</span><br><span class="rf-w">📍 ${esc(whereIs(e.al))}</span></div><div class="rf-b"><button class="rf-btn" data-i="${i}" data-m="arrow">🟢 Arrow</button><button class="rf-btn" data-i="${i}" data-m="go">🚶 Take me</button></div></div>`;
  findRun.res=[...al,...so];
  const ord=`<div class="rf-row" style="border-left:6px solid #1db954"><div class="rf-t"><b>🛒 Not what you want?</b><br><span>Order any album in from ${orderSrc()}. It goes on the Special orders rack.</span></div><div class="rf-b"><button class="rf-btn" data-m="osearch" style="background:#1db954;color:#fff">Order it in</button></div></div><div id="ores"></div>`;
  $('fres').innerHTML=(al.length?'<h3>Albums</h3>'+al.map((e,i)=>row(e,i)).join(''):'')+(so.length?'<h3>Songs</h3>'+so.map((e,i)=>row(e,al.length+i)).join(''):'')+(!al.length&&!so.length?'<p class="hint">Nothing on the shelves matches that.</p>':'')+ord;
  $('fres').querySelectorAll('[data-m=arrow]').forEach(b=>{const r=findRun.res[+b.dataset.i];if(r&&r.al.ordered)b.insertAdjacentHTML('afterend',`<button class="rf-btn" data-i="${b.dataset.i}" data-m="unorder" style="background:#5a2a2a;color:#fff">Return</button>`)})}
async function phoneOrderSearch(){const q=$('fq').value,el=$('ores');if(!el)return;el.innerHTML=`<p class="hint">Phoning the ${orderSrc()} warehouse…</p>`;let res=[];try{res=await orderSearch(q)}catch(e){el.innerHTML=`<p class="hint">Couldn’t reach ${orderSrc()}: ${esc(e.message)}</p>`;return}
  phoneOrderSearch.res=res;el.innerHTML=res.length?'<h3>From '+orderSrc()+'</h3>'+res.map((r,i)=>{const ex=existingFor(r);return `<div class="rf-row" style="border-left:6px solid #1db954">${r.img?`<img src="${esc(r.img)}" style="width:48px;height:48px;border-radius:4px;object-fit:cover" alt="">`:''}<div class="rf-t" style="flex:1"><b>${esc(r.t)}</b><br><span>${esc(r.a)}${r.y?' · '+r.y:''}${r.n?` · ${r.n} tracks`:''}${ex?' · already in stock':''}</span></div><div class="rf-b"><button class="rf-btn" data-o="${i}">${ex?'🟢 Find':'📦 Order'}</button></div></div>`}).join(''):`<p class="hint">${orderSrc()} has nothing for that. Try fewer words.</p>`}
$('fres').addEventListener('click',async e=>{const ob=e.target.closest('[data-o]');if(ob){const r=phoneOrderSearch.res[+ob.dataset.o];ob.disabled=true;ob.textContent='Ordering…';const al=existingFor(r)||await orderIn(r);if(al){openPanel(null);pointAt(al,false)}return}
  const m=e.target.closest('[data-m]');if(m&&m.dataset.m==='osearch')return phoneOrderSearch();if(m&&m.dataset.m==='unorder'){const r=findRun.res[+m.dataset.i];unorder(r.al);findRun();return}
  const b=e.target.closest('[data-i]');if(!b)return;const r=findRun.res[+b.dataset.i];if(r.song)SONGPICK.set(r.al.key,r.song);openPanel(null);pointAt(r.al,b.dataset.m==='go')});
function pulse(m){if(!m)return;let n=0;const t=setInterval(()=>{m.scale.setScalar(n%2?1:1.15);if(++n>9){clearInterval(t);m.scale.setScalar(1)}},260)}
function findAlbum(al){
  if(OUT.has(al.key))return toast('That record is out of its crate right now');
  const r=!al.single&&racks.find(r=>r.list.includes(al));
  if(r){r.page=Math.floor(r.list.indexOf(al)/PER);renderRack(r);
    const fwd=new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),r.g.rotation.y),pos=r.g.position.clone().addScaledVector(fwd,1.3);
    if(renderer.xr.isPresenting)dolly.position.set(pos.x,0,pos.z);else{go(pos);faceTo=Math.atan2(fwd.x,fwd.z);pitch=-.1}
    pulse(slotFor(al));return toast(`${al.t} is on the ${r.name} rack`)}
  const c=crateOf.get(al.key);if(!c)return toast('Not stocked');
  const vague=EXT.findVague&&EXT.findVague();if(!vague)c.crate.idx=c.i;c.crate.near=true;renderCrate(c.crate);const [pos,y]=crateStand(c.crate);
  if(renderer.xr.isPresenting)dolly.position.set(pos.x,0,pos.z);else{go(pos);faceTo=y;pitch=-.5}
  pulse(c.crate.front);toast(`${al.t} is in The Stacks, crate ${short(c.crate.list[0].a)}–${short(c.crate.list[c.crate.list.length-1].a)}${vague?'. Busy shift: you’ll have to flip through and find it yourself':''}`);
}
function renderShelves(){
  $('slist').innerHTML=SHELVES.map((s,i)=>`<div class="shelf"><div class="hd"><span>${esc(s.name)} <span class="hint">(${s.keys.length})${i<2?' · on the shop floor':''}</span></span><button class="chip" data-del="${i}">Delete shelf</button></div>
    <div class="chips">${s.keys.map(k=>byKey.get(k)).filter(Boolean).map(al=>`<button class="chip" data-rm="${i}" data-k="${esc(al.key)}">${esc(al.t)} ✕</button>`).join('')||'<span class="hint">Empty: pick up a record and add it.</span>'}</div></div>`).join('')+
    `<label class="hint" style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="autosp" ${LS.get('ss-autospotify',true)?'checked':''}> Open Spotify automatically when a record starts</label>`;
  $('autosp').onchange=e=>LS.set('ss-autospotify',e.target.checked);
}
$('slist').addEventListener('click',e=>{const d=e.target.closest('[data-del]'),r=e.target.closest('[data-rm]');
  if(d){SHELVES.splice(+d.dataset.del,1);if(!SHELVES.length)SHELVES.push({name:'My picks',keys:[]});saveShelves()}
  if(r){const s=SHELVES[+r.dataset.rm];s.keys=s.keys.filter(k=>k!==r.dataset.k);saveShelves()}});
$('nsb').onclick=()=>{const n=$('nsn').value.trim();if(!n)return;SHELVES.push({name:n,keys:[]});$('nsn').value='';saveShelves();ui()};
$('pfile').addEventListener('change',async e=>{for(const f of e.target.files)await idbAdd(f);e.target.value='';await loadUserPosters();toast('Hung on the walls')});
function renderCoverPanel(cs){const el=$('cvst');if(!el)return;const est=Math.round(cs.saved*20/1024);el.textContent=`${fmt(cs.saved)} of ${fmt(cs.total)} album covers saved on this device (${est<1?'under 1':'about '+fmt(est)} MB)${cs.none?`, ${fmt(cs.none)} have no cover to find`:''}.${bgRunning?' Collecting the rest while you browse.':''}`}
$('cvclear').onclick=async()=>{await CDB.clear();SAVED=new Set();NONE={};COLOURS={};LS.set('ss-cover-none',{});LS.set('ss-cover-col',{});status();toast('Saved covers cleared')};
$('pclear').onclick=async()=>{await idbClear();await loadUserPosters();FRAMES.forEach(f=>f.src=null);assignPosters();toast('Walls cleared')};

/* =========================================================
   START
   ========================================================= */
function flushAOAndShadows(){
  if(wallAOGeos.length){mergeList(wallAOGeos,M.aoStrip);wallAOGeos.length=0}
  if(shadowList.length){
    const sm=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),M.aoRect,shadowList.length);
    const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),s=new THREE.Vector3();
    shadowList.forEach(([x,y,z,w,d,ry],i)=>{
      e.set(-Math.PI/2,ry,0,'YXZ');q.setFromEuler(e);v.set(x,y,z);s.set(w,d,1);
      m4.compose(v,q,s);sm.setMatrixAt(i,m4);
    });
    sm.instanceMatrix.needsUpdate=true;scene.add(sm);shadowList.length=0;
  }
}

const clock=new THREE.Clock(),_mm4=new THREE.Matrix4(),_mq=new THREE.Quaternion(),_mv=new THREE.Vector3(),_ms=new THREE.Vector3();
renderer.setAnimationLoop((now)=>{
  const dt=Math.min(.05,clock.getDelta()),tSec=now*0.001;
  if(renderer.xr.isPresenting)stepVR(dt,now);else{stepWalk(dt);stepKeys(dt);camera.rotation.set(pitch,yaw,0)}
  stepTweens(dt);
  for(let i=tasks.length-1;i>=0;i--){if(tasks[i](dt))tasks.splice(i,1)}
  crates.forEach(c=>{if(c.anim>0){c.anim=Math.max(0,c.anim-dt);c.front.rotation.x=TILT+(c.anim/.16)*.55*c.dir}});
  if(playing)(playing.platter||platter).rotation.y-=dt*3.49;
  for(const f of EXT.tick)f(dt,now);tvTick(dt);
  arm.rotation.y+=(armTarget-arm.rotation.y)*Math.min(1,dt*3);
  arm.position.y=0.10-0.007*Math.min(1,Math.max(0,(-arm.rotation.y-0.15)/0.25));
  for(let i=0;i<MOTE_COUNT;i++){
    const m=motes[i];
    _mv.set(m.x+Math.sin(tSec*m.sp+m.ph)*0.08,m.y+Math.sin(tSec*m.sp*0.7+m.ph)*0.12,m.z+Math.cos(tSec*m.sp+m.ph)*0.08);
    _ms.set(m.sc,m.sc,m.sc);_mm4.compose(_mv,_mq,_ms);moteMesh.setMatrixAt(i,_mm4);
  }
  moteMesh.instanceMatrix.needsUpdate=true;
  const ar=areaOf(dolly.position.x);if(start.area!==ar){start.area=ar;ui()}
  renderer.render(scene,camera);
});
function start(){}
window.SHOP={orderSearch,orderIn,unorder,get ORDERS(){return ORDERS},yt:YT,renderer,scene,throwAt:v=>throwHeld(screenHand,v),BARGAIN,get playingNow(){return playing},PROJ,collRack,flipHeld:()=>flipHeld(screenHand),get RECENT(){return RECENT},setVol,duck,get QS(){return QS},refreshOwned,pointAt,openLookup,lookupSearch,get arrowFor(){return arrowFor},LK,lkWin,drawLookup,lkType,vig,setTurn,turnKey,get playingAl(){return playing&&playing.al},get playing(){return playing},hold:al=>grab(screenHand,{userData:{album:al},visible:true,updateMatrixWorld(){},getWorldPosition:v=>(v||new THREE.Vector3()).set(dolly.position.x,1.2,dolly.position.z-.6),getWorldQuaternion:q=>(q||new THREE.Quaternion()).identity()}),area:()=>areaOf(dolly.position.x),racks,crates,camera,THREE,dolly,vr:{quick:{toggle:i=>toggleQuick(ctrls[i]),menu:qMenu,items:quickItems,tab:t=>{qTab=t;drawQuick()},cells:()=>qCells,QS},ctrls,onTrigger,onGripDown,onGripUp,stepVR,platter,state:()=>({playing:playing&&playing.al.t,hands:hands.map(h=>h.held?h.held.kind+(h.held.empty?'(empty)':'')+':'+h.held.al.t:'-')})}};
function loadFail(e){const m=$('lmsg');if(m&&$('load'))m.innerHTML=`Something went wrong opening the shop: ${esc(e&&e.message||e)}<br><button class="b y" onclick="location.reload()" style="margin-top:12px">Try again</button>`}
addEventListener('error',e=>loadFail(e.error||e.message));addEventListener('unhandledrejection',e=>loadFail(e.reason));
(async()=>{
  try{await Promise.all([document.fonts.load('68px "Archivo Black"'),document.fonts.load('800 30px Archivo'),document.fonts.load('40px "Permanent Marker"')])}catch(e){}
  $('lmsg').textContent='Stocking the shelves…';
  let CAT=null;try{[D,CAT]=await loadData()}catch(e){$('lmsg').textContent='Could not load your scrobbles.';return}
  if(CAT&&CAT.albums){ALL=CAT.albums.map((a,i)=>({i,a:a[0],t:a[1],n:a[2],mb:a[3]||'',songs:a[4]||[],key:a[0]+'\u0001'+a[1]}));
    CAT.singles.forEach((s2,i)=>ALL.push({i,a:s2[0],t:s2[1],n:s2[2],mb:'',songs:[[s2[1],s2[2]]],single:true,key:s2[0]+'\u0001single\u0001'+s2[1]}))}
  else ALL=D.albs.map((a,i)=>({i,a:a[0],t:a[1],n:a[2],mb:a[3]||'',songs:(D.deep[a[0]]||[]).slice(0,8),key:a[0]+'\u0001'+a[1]}));
  ALL.forEach(al=>byKey.set(al.key,al));ALB=ALL.filter(a=>!a.single).slice(0,300);if(PL)PL.lists.forEach(l=>plAlbums(l));
  SEARCH=[];ALL.forEach(al=>{if(al.single)return;SEARCH.push({s:norm(al.t+' '+al.a),al});(al.songs||[]).forEach(([t,n])=>SEARCH.push({s:norm(t+' '+al.a),al,song:t,n}))});
  ALL.filter(a=>a.single).forEach(al=>SEARCH.push({s:norm(al.t+' '+al.a),al,song:al.t,n:al.n}));
  ORDERS=ORDERS.filter(o=>o&&o.key&&!byKey.has(o.key));ORDERS.forEach(o=>orderRec(o));weekRecs();
  if((LS.get('ss-lfm-key','')&&LS.get('ss-lfm-user',''))||SP.connected())if(!WEEK||Date.now()-WEEK.at>6*3600e3)setTimeout(()=>fetchWeek(false),9000);
  const API={THREE,scene,camera,dolly,renderer,M,box,canvasTex,glowTex,pickables,tex,wantCover,EXT,hands,screenHand,ctrls,toast,ui,status,LS,esc,fmt,norm,hueOf,wrap,TAU,
    get D(){return D},get ALL(){return ALL},get ALB(){return ALB},byKey,genreOf,get COLOURS(){return COLOURS},get playing(){return playing},
    areaOf,openPanel,findAlbum,takeFromHand,putBack,stop,buzz,say,addContactShadow,texFrom,chalkCanvas,chalkTex,updateChalkboard,frame,
    isOut:k=>OUT.has(k),setDaylight,setClub,duck,setVol,renderCollection,refreshOwned,openLookup,pointAt,PROPS,qMenu,lkWin,platter,place:(h,P)=>place(h,P),get audio(){return audio},grabAlbum,queueNext,get QUEUE(){return QUEUE},posterPool:()=>[...userPosters,...artPosters,...dataPosters],
    xr:()=>renderer.xr.isPresenting,
    teleport(x,z,yw=0){path=[];if(renderer.xr.isPresenting){teleportTo(V(x,z));return}dolly.position.set(x,0,z);yaw=yw;pitch=-.05;faceTo=null;ui()},
    goShop,makePad:null,SFX,SP,YT,musicSrc,walkable,bodyOk,ceilAt,playDisc,playVirtual,vinylFor,playOnDeck,returnHome,fly,playSong:s=>playSong(s),throwHeld:(h,v)=>throwHeld(h,v),isBargain:al=>BARGAIN.has(al.key),get BARGAIN(){return BARGAIN},albumOrder:al=>albumOrder(al),shopShuffle,QS,crateOf,crates,crateStand,renderCrate,short,sortKey,pulse:m=>pulse(m),HALL,go:p=>go(p),setFace:y=>{faceTo=y},teleportTo:p=>teleportTo(p),turnToward:p=>turnToward(p)};
  window.SHOP.teleport=API.teleport;API.familyOf=g=>FAMILY.get(g)||(TAX.some(([,f])=>f===g)?g:null);API.relayout=relayout;API.racks=racks;WORK.init(API);HOME.init(API);MR.init(API);ARCADE.init(API);CLUB.init(API);try{HANDS.init(API)}catch(e){console.warn('hands',e)}buildTV();renderCollection();
  buildStacks();STACKS.build(API);flushAOAndShadows();makePads();
  SHELVES.forEach(s=>s.keys=s.keys.filter(k=>byKey.has(k)));
  relayout();updateChalkboard();drawNowPlaying(null);
  makeDataPosters();assignPosters();loadUserPosters();loadArt();ui();status();
  $('load').style.opacity=0;setTimeout(()=>$('load').remove(),450);
  sortGenres();
  try{SAVED=new Set(await CDB.keys())}catch(e){}
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
  crates.forEach(c=>{if(c.f>=0)renderCrate(c)});status();
  setTimeout(collectCovers,4000);
  if(SP.enabled()){const m=await SP.handleRedirect().catch(e=>e.message);if(m==='ok'){toast('Spotify connected');openPanel('pspotify')}else if(m)toast(m);
    if(SP.connected()){setTimeout(()=>syncPlaylists(false),6000);if(!LS.get('ss-sp-dev',null))LS.set('ss-sp-dev','');SP.initPlayer({ready:()=>{if(LS.get('ss-sp-dev','')==='')LS.set('ss-sp-dev','turntable');spStatus()},error:()=>spStatus(),change:()=>spStatus(),state:onSpState})}
    spStatus()}else $('bsp').hidden=true;
})();