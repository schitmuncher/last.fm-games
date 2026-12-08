/* Spotify for Scrobble Records: sign-in (Authorization Code with PKCE, no secret), album and track matching,
   and playback through the Web Playback SDK (this browser) or Spotify Connect (your phone, speaker or computer). */
const CID=(window.SPOTIFY_CLIENT_ID||'').trim();
const SCOPES='streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state user-read-currently-playing playlist-read-private playlist-read-collaborative user-read-recently-played';
const REDIRECT=location.origin+location.pathname;
const TK='ss-sp-tok',MK='ss-sp-match';
const norm=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/\(.*?\)|\[.*?\]/g,'').replace(/ - .*$/,'').replace(/[^a-z0-9]/g,'');
const ls={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let tok=ls.get(TK,null),MATCH=ls.get(MK,{});

export const enabled=()=>!!CID;
export const connected=()=>!!(tok&&tok.refresh);
const b64url=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');

export async function login(){
  const v=b64url(crypto.getRandomValues(new Uint8Array(64))),st=b64url(crypto.getRandomValues(new Uint8Array(16)));
  const ch=b64url(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
  ls.set('ss-sp-pkce',{v,st,hash:location.hash});
  location.href='https://accounts.spotify.com/authorize?'+new URLSearchParams({response_type:'code',client_id:CID,scope:SCOPES,redirect_uri:REDIRECT,code_challenge_method:'S256',code_challenge:ch,state:st});
}
/* finishes sign-in when Spotify sends us back with ?code=…; returns a message, or null if there was nothing to do */
export async function handleRedirect(){
  const q=new URLSearchParams(location.search);if(!q.has('code')&&!q.has('error'))return null;
  const p=ls.get('ss-sp-pkce',null);history.replaceState(null,'',location.pathname+((p&&p.hash)||''));
  if(q.get('error'))return q.get('error')==='access_denied'?'Spotify sign-in was cancelled.':'Spotify said: '+q.get('error');
  if(!p||p.st!==q.get('state'))return 'That Spotify sign-in had expired. Try Connect again.';
  const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({grant_type:'authorization_code',code:q.get('code'),redirect_uri:REDIRECT,client_id:CID,code_verifier:p.v})});
  const j=await r.json().catch(()=>({}));localStorage.removeItem('ss-sp-pkce');
  if(!r.ok)return 'Spotify sign-in failed: '+(j.error_description||j.error||r.status);
  save(j);return 'ok';
}
function save(j){tok={access:j.access_token,refresh:j.refresh_token||(tok&&tok.refresh),exp:Date.now()+((j.expires_in||3600)-60)*1000};ls.set(TK,tok)}
export function logout(){tok=null;localStorage.removeItem(TK);if(player){player.disconnect();player=null;sdkDevice=null}}
let refreshing=null;
export async function token(){
  if(!tok)throw new Error('Not connected to Spotify');
  if(Date.now()<tok.exp)return tok.access;
  refreshing=refreshing||fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:tok.refresh,client_id:CID})})
    .then(async r=>{const j=await r.json().catch(()=>({}));if(!r.ok){logout();throw new Error('Your Spotify sign-in expired. Connect again.')}save(j)}).finally(()=>{refreshing=null});
  await refreshing;return tok.access;
}
export async function api(path,opt={}){
  for(let t=0;t<3;t++){
    const r=await fetch('https://api.spotify.com/v1'+path,{...opt,headers:{Authorization:'Bearer '+await token(),'Content-Type':'application/json',...(opt.headers||{})}});
    if(r.status===401&&tok){tok.exp=0;continue}
    if(r.status===429){await new Promise(z=>setTimeout(z,Math.min(10,+r.headers.get('Retry-After')||2)*1000));continue}
    if(r.status===204||r.status===202)return null;
    const j=await r.json().catch(()=>null);
    if(!r.ok){const m=(j&&j.error&&(j.error.message||j.error))||('Spotify error '+r.status);const e=new Error(friendly(r.status,m));e.status=r.status;e.reason=j&&j.error&&j.error.reason;throw e}
    return j;
  }
  throw new Error('Spotify is busy. Try again in a moment.');
}
function friendly(s,m){
  if(s===403&&/premium/i.test(m))return 'Spotify playback needs a Premium account.';
  if(s===403&&/regist|allow|user/i.test(m))return 'This Spotify account isn’t on the app’s user list yet. Add it under User Management in the Spotify dashboard.';
  if(s===404&&/device/i.test(m))return 'No Spotify device is active. Open Spotify on your phone or speaker, or pick a device.';
  return m;
}

/* ---------- matching your scrobbled albums and songs to Spotify ---------- */
const score=(want,got)=>{const a=norm(want),b=norm(got);if(!a||!b)return 0;if(a===b)return 3;if(b.startsWith(a)||a.startsWith(b))return 2;if(b.includes(a)||a.includes(b))return 1;return 0};
export const cachedAlbum=(a,t)=>MATCH[a+'\u0001'+t]||null;
export async function matchAlbum(a,t){
  const k=a+'\u0001'+t;if(k in MATCH)return MATCH[k];
  let best=null,bs=0;
  for(const q of [`album:${t} artist:${a}`,`${t} ${a}`]){
    const j=await api('/search?type=album&limit=10&q='+encodeURIComponent(q));
    for(const it of (j&&j.albums&&j.albums.items)||[]){if(!it)continue;const ar=Math.max(0,...(it.artists||[]).map(x=>score(a,x.name)));if(!ar)continue;const s=ar*2+score(t,it.name);if(s>bs){bs=s;best=it}}
    if(bs>=7)break;
  }
  MATCH[k]=best&&bs>=5?{id:best.id,uri:best.uri,name:best.name,img:best.images&&best.images[0]&&best.images[0].url}:null;ls.set(MK,MATCH);return MATCH[k];
}
const TRACKS=new Map();
/* "order it in": search the whole Spotify catalogue for albums (and singles) */
export async function searchAlbums(q){const j=await api('/search?type=album&limit=10&q='+encodeURIComponent(q));
  return ((j&&j.albums&&j.albums.items)||[]).filter(Boolean).map(it=>({a:(it.artists||[]).map(x=>x.name).join(', ')||'Unknown',a1:(it.artists&&it.artists[0]&&it.artists[0].name)||'Unknown',t:it.name,y:(it.release_date||'').slice(0,4),img:it.images&&it.images[0]&&it.images[0].url,n:it.total_tracks,kind:it.album_type,sp:{id:it.id,uri:it.uri}}))}
/* what you've listened to lately (needs the user-read-recently-played permission: reconnect Spotify once to grant it) */
export async function recent(){const j=await api('/me/player/recently-played?limit=50');return ((j&&j.items)||[]).map(x=>x.track).filter(Boolean).map(t=>({a:(t.artists&&t.artists[0]&&t.artists[0].name)||'',t:t.album&&t.album.name,img:t.album&&t.album.images&&t.album.images[0]&&t.album.images[0].url,sp:t.album?{id:t.album.id,uri:t.album.uri}:null,song:t.name}))}
export function remember(a,t,m){MATCH[a+'\u0001'+t]=m;ls.set(MK,MATCH)}
export async function albumTracks(id){if(TRACKS.has(id))return TRACKS.get(id);const j=await api('/albums/'+id);const tr=((j&&j.tracks&&j.tracks.items)||[]).map(x=>({name:x.name,uri:x.uri}));TRACKS.set(id,tr);return tr}
export async function matchTrack(a,song){
  const k=a+'\u0001♪'+song;if(k in MATCH)return MATCH[k];
  let best=null,bs=0;
  for(const q of [`track:${song} artist:${a}`,`${song} ${a}`]){
    const j=await api('/search?type=track&limit=10&q='+encodeURIComponent(q));
    for(const it of (j&&j.tracks&&j.tracks.items)||[]){if(!it)continue;const ar=Math.max(0,...(it.artists||[]).map(x=>score(a,x.name)));if(!ar)continue;const s=ar*2+score(song,it.name);if(s>bs){bs=s;best=it}}
    if(bs>=7)break;
  }
  MATCH[k]=best&&bs>=5?{id:best.id,uri:best.uri,name:best.name,album:best.album&&best.album.uri}:null;ls.set(MK,MATCH);return MATCH[k];
}
const pickTrack=(tracks,song)=>{let best=null,bs=0;for(const t of tracks){const s=score(song,t.name);if(s>bs){bs=s;best=t}}return best};

/* ---------- devices and playback ---------- */
let player=null,sdkDevice=null,sdkError='';
export const sdkReady=()=>!!sdkDevice;
export const sdkProblem=()=>sdkError;
export async function devices(){const j=await api('/me/player/devices');return (j&&j.devices)||[]}
export function initPlayer(on={}){
  if(!connected()||player||window.__spLoading)return;
  window.__spLoading=true;
  window.onSpotifyWebPlaybackSDKReady=()=>{
    player=new window.Spotify.Player({name:'Scrobble Records turntable',getOAuthToken:cb=>{token().then(cb).catch(()=>{})},volume:.85});
    player.addListener('ready',({device_id})=>{sdkDevice=device_id;sdkError='';on.ready&&on.ready(device_id)});
    player.addListener('not_ready',()=>{sdkDevice=null;on.change&&on.change()});
    ['initialization_error','authentication_error','account_error','playback_error'].forEach(ev=>player.addListener(ev,({message})=>{sdkError=message||ev;if(ev!=='playback_error')sdkDevice=null;on.error&&on.error(ev,message)}));
    player.addListener('player_state_changed',st=>{on.state&&on.state(st)});
    player.connect();
  };
  const s=document.createElement('script');s.src='https://sdk.scdn.co/spotify-player.js';s.async=true;s.onerror=()=>{sdkError='Could not load Spotify’s player here';on.error&&on.error('load')};document.head.appendChild(s);
}
/* call inside a tap or trigger so browsers let the turntable make sound */
export function activate(){try{player&&player.activateElement&&player.activateElement()}catch(e){}}
/* plays an album from a chosen song (or a single track); returns {track, device} */
export async function play({artist,album,song,single,device}){
  let body,trackName=song;
  if(single){const m=await matchTrack(artist,song);if(!m)throw new Error(`Couldn’t find “${song}” on Spotify.`);body={uris:[m.uri]};trackName=m.name}
  else{const m=await matchAlbum(artist,album);if(!m)throw new Error(`Couldn’t find ${album} on Spotify.`);
    const tracks=await albumTracks(m.id),t=song?pickTrack(tracks,song):null;body={context_uri:m.uri,offset:t?{uri:t.uri}:{position:0}};trackName=t?t.name:(tracks[0]&&tracks[0].name)}
  let dev=device==='turntable'?sdkDevice:device;
  let list=null;
  if(!dev){list=await devices();const act=list.find(d=>d.is_active)||list[0];if(sdkDevice&&!act)dev=sdkDevice;else dev=act&&act.id}
  if(!dev)throw new Error('No Spotify device is active. Open Spotify on your phone or speaker, or pick a device.');
  await api('/me/player/play?device_id='+encodeURIComponent(dev),{method:'PUT',body:JSON.stringify(body)});
  let name=dev===sdkDevice?'the turntable':'';if(!name){list=list||await devices().catch(()=>[]);const d=list.find(x=>x.id===dev);name=d?d.name:'Spotify'}
  return {track:trackName,device:name};
}
export async function pause(){try{await api('/me/player/pause',{method:'PUT'})}catch(e){}}
export async function skip(dir){try{await api('/me/player/'+(dir>0?'next':'previous'),{method:'POST'});return true}catch(e){return false}}

/* DJ nights: your playlists, and playing one on whatever device is active (shuffled) */
export async function playlists(){const j=await api('/me/playlists?limit=50');return ((j&&j.items)||[]).filter(Boolean).map(p=>({id:p.id,name:p.name,uri:p.uri,n:((p.items||p.tracks)||{}).total||0,owner:p.owner&&p.owner.id,collab:!!p.collaborative,img:p.images&&p.images[0]&&p.images[0].url}))}
export async function me(){return api('/me')}
/* the songs in one of your playlists (only ones you own or collaborate on can be read): [[artist, album, track, uri]] */
export async function playlistTracks(id,max=300){const out=[];let path=`/playlists/${id}/items?limit=50&additional_types=track`,old=false;
  while(path&&out.length<max){let j;try{j=await api(path)}catch(e){if(!old&&(e.status===404||e.status===400)){old=true;path=`/playlists/${id}/tracks?limit=50`;continue}throw e}
    ((j&&j.items)||[]).forEach(it=>{const t=it&&(it.item||it.track);if(!t||t.type==='episode'||!t.artists)return;out.push([t.artists[0]&&t.artists[0].name||'',t.album&&t.album.name||'',t.name||'',t.uri||'',t.album&&t.album.images&&t.album.images[1]&&t.album.images[1].url||''])});
    path=j&&j.next?j.next.replace('https://api.spotify.com/v1',''):null}
  return out.slice(0,max)}
export async function playContext({uri,device,shuffle=true}){let dev=device==='turntable'?sdkDevice:device,list=null;
  if(!dev){list=await devices();const act=list.find(d=>d.is_active)||list[0];if(sdkDevice&&!act)dev=sdkDevice;else dev=act&&act.id}
  if(!dev)throw new Error('No Spotify device is active. Open Spotify on your phone or speaker, or pick a device.');
  await api('/me/player/play?device_id='+encodeURIComponent(dev),{method:'PUT',body:JSON.stringify({context_uri:uri})});
  if(shuffle){try{await api('/me/player/shuffle?state=true&device_id='+encodeURIComponent(dev),{method:'PUT'})}catch(e){}}return true}

/* DJ nights with full songs: play a list of tracks, read what's on now, dip the volume for a mix */
async function pickDev(device){let dev=device==='turntable'?sdkDevice:device;if(!dev){const list=await devices();const act=list.find(d=>d.is_active)||list[0];if(sdkDevice&&!act)dev=sdkDevice;else dev=act&&act.id}
  if(!dev)throw new Error('No Spotify device is active. Open Spotify on your phone or speaker, or pick a device.');return dev}
export async function playUris(uris,device){const dev=await pickDev(device);await api('/me/player/play?device_id='+encodeURIComponent(dev),{method:'PUT',body:JSON.stringify({uris})});
  try{await api('/me/player/shuffle?state=false&device_id='+encodeURIComponent(dev),{method:'PUT'})}catch(e){}return dev}
const TINFO=new Map();
export async function trackInfo(uris){const out={}; // one at a time: Spotify no longer lets new apps fetch several tracks in one go
  for(const u of uris){if(TINFO.has(u)){out[u]=TINFO.get(u);continue}try{const t=await api('/tracks/'+String(u).split(':').pop());if(t){const v={dur:t.duration_ms/1000,name:t.name};TINFO.set(u,v);out[u]=v}}catch(e){}}return out}
export async function nowPlaying(){const j=await api('/me/player/currently-playing');if(!j||!j.item)return null;
  return {uri:j.item.uri,name:j.item.name,artist:j.item.artists&&j.item.artists[0]&&j.item.artists[0].name,prog:(j.progress_ms||0)/1000,dur:(j.item.duration_ms||0)/1000,playing:!!j.is_playing}}
export async function volume(pc){try{await api('/me/player/volume?volume_percent='+Math.round(Math.max(0,Math.min(100,pc))),{method:'PUT'})}catch(e){}}
/* an artist's genres from Spotify (often empty for newer apps, but precise when there): ['madchester', 'britpop', …] */
const AGEN=new Map();
export async function artistGenres(name){const k=name.toLowerCase();if(AGEN.has(k))return AGEN.get(k);
  const j=await api('/search?type=artist&limit=5&q='+encodeURIComponent(name));const n=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const hit=((j&&j.artists&&j.artists.items)||[]).find(a=>n(a.name)===n(name));const g=hit&&hit.genres?hit.genres:[];AGEN.set(k,g);return g}
