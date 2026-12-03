/* Scrobble Records: a walk-in (and VR) record shop stocked only with your albums */
import * as THREE from 'three';
import {VRButton} from './lib/VRButton.js';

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
let D=null,ALB=[],byKey=new Map();
async function loadData(){
  try{const s=sessionStorage.getItem('ss-D');if(s)return JSON.parse(s)}catch(e){}
  const r=await fetch('data.json');return r.json();
}

/* ---------- genres: MusicBrainz tags, falling back to iTunes, cached on the device ---------- */
const BUCKETS=[
  ['Punk & Post-Punk',['punk','hardcore','riot grrrl','oi!','ska']],
  ['Metal & Heavy',['metal','grindcore','sludge','doom','industrial']],
  ['Hip-Hop',['hip hop','hip-hop','rap','grime','trap','boom bap']],
  ['Electronic',['electronic','techno','house','ambient','downtempo','trip hop','trip-hop','idm','drum and bass','dubstep','electro','synthwave','dance','edm','breakbeat','chillout','nu jazz']],
  ['Soul, R&B & Funk',['soul','r&b','rhythm and blues','funk','motown','disco','gospel','doo-wop','doo wop']],
  ['Jazz & Blues',['jazz','blues','swing','bebop','crooner','big band','easy listening','vocal']],
  ['Latin & World',['mpb','bossa','samba','latin','reggae','afrobeat','flamenco','world','brazil','tropic','cumbia','dub','gypsy','rumba','forró','fado']],
  ['Folk & Country',['folk','country','americana','singer-songwriter','singer/songwriter','bluegrass','acoustic','anti-folk']],
  ['Indie & Alternative',['indie','alternative','lo-fi','shoegaze','dream pop','slowcore','noise pop','emo','math rock','post-rock']],
  ['Rock',['rock','psychedelic','garage','britpop','progressive','grunge','surf','beat','merseybeat','mod']],
  ['Pop',['pop','new wave','soundtrack','musical','chanson','schlager']],
];
function bucketOf(tags){for(const t of tags){const tl=t.toLowerCase();for(const [b,kw] of BUCKETS)if(kw.some(k=>tl.includes(k)))return b}return tags.length?'Everything else':null}
const GKEY='ss-genres-v1';let GEN=LS.get(GKEY,{}),mbDead=false,gDone=0,gTotal=0;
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
async function sortGenres(){
  const now=Date.now(),arts=[...new Set(ALB.map(a=>a.a))].filter(a=>!(a in GEN)||(GEN[a]==='?'&&now-(GEN['?'+a]||0)>7*864e5));gTotal=arts.length;gDone=0;let fails=0;
  for(const a of arts){
    let tags=[];
    if(!mbDead){try{tags=await mbTags(a)}catch(e){mbDead=true}}
    if(!tags.length){const it=await itGenre(a);await sleep(2600);if(it===null){if(++fails>=3&&mbDead){gTotal=0;status();relayout();return}gDone++;continue}tags=it}else await sleep(1100);
    fails=0;const b=bucketOf(tags);GEN[a]=b||'?';if(!b)GEN['?'+a]=Date.now();LS.set(GKEY,GEN);gDone++;
    if(gDone%6===0||gDone===gTotal)relayout();
    status();
  }
}
const genreOf=al=>{const g=GEN[al.a];return g==='?'?'Everything else':g||null};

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
let itq=Promise.resolve();
function itunesArt(a,t){const run=itq.then(async()=>{try{const r=await fetch(`https://itunes.apple.com/search?media=music&entity=album&limit=10&term=${encodeURIComponent(a+' '+t)}`);if(!r.ok)return null;const j=await r.json(),na=norm(a),nt=norm(t);
  const hits=(j.results||[]).filter(x=>{const xa=norm(x.artistName||'');return xa&&(xa.includes(na)||na.includes(xa))});const hit=hits.find(x=>norm(x.collectionName||'').startsWith(nt.slice(0,12)))||hits[0];
  return hit&&hit.artworkUrl100?await blobOf(hit.artworkUrl100.replace(/\/\d+x\d+bb\./,'/600x600bb.')):null}catch(e){return null}finally{await sleep(3000)}});itq=run.catch(()=>{});return run}
function sleeveArt(ctx,al,S){
  const h=hueOf(al.t+al.a);ctx.fillStyle=`hsl(${h} 50% 34%)`;ctx.fillRect(0,0,S,S);
  ctx.fillStyle=`hsl(${(h+40)%360} 70% 60%)`;ctx.beginPath();ctx.arc(S*.78,S*.22,S*.13,0,TAU);ctx.fill();
  ctx.fillStyle='#fff';const fs=S*.1;ctx.font=`${fs}px "Archivo Black",sans-serif`;ctx.textBaseline='top';
  const lines=[];let ln='';for(const w of al.t.split(/\s+/)){const t=ln?ln+' '+w:w;if(ctx.measureText(t).width>S*.84&&ln){lines.push(ln);ln=w}else ln=t}lines.push(ln);
  lines.slice(0,4).forEach((l,i)=>ctx.fillText(l,S*.08,S*.42+i*fs*1.1,S*.84));
  ctx.font=`600 ${S*.07}px Archivo,sans-serif`;ctx.globalAlpha=.85;ctx.fillText(al.a,S*.08,S*.86,S*.84);ctx.globalAlpha=1;
}
function tex(al){
  let e=TEX.get(al.key);if(e)return e.tex;
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');sleeveArt(x,al,256);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  e={tex:t,canvas:c,img:null,state:0};TEX.set(al.key,e);return t;
}
function wantCover(al){
  tex(al);const e=TEX.get(al.key);if(e.state)return;e.state=1;
  (async()=>{await slot();try{
    let b=al.mb?await blobOf(`https://coverartarchive.org/release/${al.mb}/front-250`):null;
    if(!b)b=await itunesArt(al.a,al.t);
    if(b){const bm=await createImageBitmap(b).catch(()=>null);if(bm){e.img=bm;const x=e.canvas.getContext('2d');x.drawImage(bm,0,0,256,256);e.tex.needsUpdate=true;e.state=2;posterRefresh()}}
  }finally{free();coversDone++;status()}})();
}

/* =========================================================
   SCENE
   ========================================================= */
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x120d0c);scene.fog=new THREE.Fog(0x120d0c,18,34);
const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,0.05,60);camera.rotation.order='YXZ';
const dolly=new THREE.Group();dolly.add(camera);scene.add(dolly);camera.position.y=1.6;dolly.position.set(0,0,-4.6);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});

scene.add(new THREE.HemisphereLight(0xfff0dc,0x5a3a28,1.9));
const sun=new THREE.DirectionalLight(0xffe2c0,.55);sun.position.set(-3,6,2);scene.add(sun);
[[-3,2.9,-3],[3,2.9,-6],[8.5,2.6,-4.5]].forEach(([x,y,z],i)=>{const l=new THREE.PointLight(i===2?0xffb070:0xffd6a0,i===2?12:11,11,1.4);l.position.set(x,y,z);scene.add(l)});

/* ---------- procedural textures ---------- */
function canvasTex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t}
const noise=(x,w,h,a)=>{const id=x.getImageData(0,0,w,h),d=id.data;for(let i=0;i<d.length;i+=4){const n=(Math.random()-.5)*a;d[i]+=n;d[i+1]+=n;d[i+2]+=n}x.putImageData(id,0,0)};
const woodFloor=canvasTex(1024,1024,(x,w,h)=>{const ph=h/8;for(let i=0;i<8;i++){const l=34+Math.random()*12;x.fillStyle=`hsl(${24+Math.random()*8} 45% ${l}%)`;x.fillRect(0,i*ph,w,ph);
  for(let k=0;k<26;k++){x.strokeStyle=`rgba(40,20,10,${.08+Math.random()*.1})`;x.lineWidth=1+Math.random()*2;x.beginPath();const y=i*ph+Math.random()*ph;x.moveTo(0,y);x.bezierCurveTo(w*.3,y+Math.random()*8-4,w*.6,y+Math.random()*8-4,w,y);x.stroke()}
  x.fillStyle='rgba(0,0,0,.45)';x.fillRect(0,i*ph,w,3);const off=Math.random()*w;x.fillRect(off,i*ph,3,ph)}noise(x,w,h,16)},[3,3]);
const wallPaint=(hue,sat,l)=>canvasTex(512,512,(x,w,h)=>{x.fillStyle=`hsl(${hue} ${sat}% ${l}%)`;x.fillRect(0,0,w,h);noise(x,w,h,10)},[4,2]);
const brick=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#3b2420';x.fillRect(0,0,w,h);const bh=32,bw=96;for(let r=0;r<h/bh;r++)for(let c=-1;c<w/bw+1;c++){const ox=(r%2)*bw/2;x.fillStyle=`hsl(${8+Math.random()*10} ${35+Math.random()*15}% ${24+Math.random()*10}%)`;x.fillRect(c*bw+ox+3,r*bh+3,bw-6,bh-6)}noise(x,w,h,18)},[6,2]);
const rugTex=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#7a1d1a';x.fillRect(0,0,w,h);x.strokeStyle='#e8b04a';x.lineWidth=10;x.strokeRect(24,24,w-48,h-48);x.lineWidth=4;x.strokeRect(48,48,w-96,h-96);
  for(let i=0;i<6;i++){x.save();x.translate(w/2,h/2);x.rotate(i*TAU/6);x.fillStyle=i%2?'#1f3b5a':'#e8b04a';x.beginPath();x.ellipse(0,90,30,70,0,0,TAU);x.fill();x.restore()}noise(x,w,h,14)});

const M={
  wood:new THREE.MeshLambertMaterial({color:0x6b4428}),woodDark:new THREE.MeshLambertMaterial({color:0x3a2416}),
  black:new THREE.MeshLambertMaterial({color:0x151212}),edge:new THREE.MeshLambertMaterial({color:0xe9e2d6}),
  shopWall:new THREE.MeshLambertMaterial({map:wallPaint(160,28,20)}),roomWall:new THREE.MeshLambertMaterial({map:wallPaint(18,40,30)}),
  brick:new THREE.MeshLambertMaterial({map:brick}),floor:new THREE.MeshLambertMaterial({map:woodFloor}),ceil:new THREE.MeshLambertMaterial({color:0x1c1614}),
  glow:new THREE.MeshBasicMaterial({color:0xfff2d8}),red:new THREE.MeshLambertMaterial({color:0xb3161c}),metal:new THREE.MeshPhongMaterial({color:0xc8c8cc,shininess:90}),
  vinyl:new THREE.MeshPhongMaterial({color:0x0e0e0e,shininess:110,specular:0x444444}),
};
const pickables=[];
function box(w,h,d,mat,x,y,z,parent=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m}

/* ---------- rooms ---------- */
const SHOP={x0:-6,x1:6,z0:-9,z1:0},ROOM={x0:6,x1:11,z0:-7,z1:-2},DOOR={z0:-5.3,z1:-3.7},H=3.2;
function floor(x0,x1,z0,z1,mat){const f=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,z1-z0),mat);f.rotation.x=-Math.PI/2;f.position.set((x0+x1)/2,0,(z0+z1)/2);f.userData={type:'floor'};scene.add(f);pickables.push(f);return f}
floor(SHOP.x0,SHOP.x1,SHOP.z0,SHOP.z1,M.floor);floor(ROOM.x0,ROOM.x1,ROOM.z0,ROOM.z1,M.floor);floor(5.8,6.2,DOOR.z0,DOOR.z1,M.floor);
const ceil=new THREE.Mesh(new THREE.PlaneGeometry(17,9),M.ceil);ceil.rotation.x=Math.PI/2;ceil.position.set(2.5,H,-4.5);scene.add(ceil);
function wall(x0,z0,x1,z1,mat,y0=0,y1=H){const len=Math.hypot(x1-x0,z1-z0),w=new THREE.Mesh(new THREE.PlaneGeometry(len,y1-y0),mat);w.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);w.rotation.y=Math.atan2(x0-x1,z0-z1)+Math.PI/2;scene.add(w);return w}
// shop: back, left, front (with entrance), right (with door)
wall(-6,-9,6,-9,M.shopWall);wall(-6,0,-6,-9,M.brick);wall(6,-9,6,DOOR.z0,M.shopWall);wall(6,DOOR.z1,6,0,M.shopWall);wall(6,DOOR.z0,6,DOOR.z1,M.shopWall,2.3,H);
wall(-6,0,-1.2,0,M.brick);wall(1.2,0,6,0,M.brick);wall(-1.2,0,1.2,0,M.brick,2.5,H);
// listening room: back, right, front, left (shared with shop at x=6)
wall(6,-7,11,-7,M.roomWall);wall(11,-7,11,-2,M.roomWall);wall(11,-2,6,-2,M.roomWall);wall(6,-2,6,DOOR.z1,M.roomWall);wall(6,DOOR.z0,6,-7,M.roomWall);
const room2Ceil=new THREE.Mesh(new THREE.PlaneGeometry(5,5),M.ceil);room2Ceil.rotation.x=Math.PI/2;room2Ceil.position.set(8.5,H,-4.5);scene.add(room2Ceil);
// shop front window: a night street seen through glass
const street=canvasTex(512,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0b1730');g.addColorStop(1,'#2a1630');x.fillStyle=g;x.fillRect(0,0,w,h);
  for(let i=0;i<40;i++){x.fillStyle=`rgba(255,${180+Math.random()*60},${100+Math.random()*80},${.3+Math.random()*.6})`;x.beginPath();x.arc(Math.random()*w,h*.45+Math.random()*h*.4,1+Math.random()*3,0,TAU);x.fill()}
  x.fillStyle='rgba(255,255,255,.08)';x.fillRect(0,0,w*.3,h)});
const door=new THREE.Mesh(new THREE.PlaneGeometry(2.4,2.5),new THREE.MeshBasicMaterial({map:street}));door.position.set(0,1.25,-0.01);door.rotation.y=Math.PI;scene.add(door);
box(2.5,.08,.1,M.woodDark,0,2.5,-.05);
// ceiling light strips
[-6.5,-2.5].forEach(z=>[-3,0,3].forEach(x=>box(1.6,.05,.18,M.glow,x,H-.03,z)));box(1.2,.05,.18,M.glow,8.5,H-.03,-4.5);

/* ---------- neon sign ---------- */
function neon(text,w,h){const t=canvasTex(1024,256,(x,W,Hh)=>{x.font='120px "Archivo Black",sans-serif';x.textAlign='center';x.textBaseline='middle';x.shadowColor='#ff2a3a';x.shadowBlur=40;x.fillStyle='#ff5a63';for(let i=0;i<3;i++)x.fillText(text,W/2,Hh/2);x.shadowBlur=0;x.fillStyle='#ffe0e0';x.fillText(text,W/2,Hh/2)});
  return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}))}

/* =========================================================
   RACKS
   ========================================================= */
const COLS=6,ROWS=3,PER=COLS*ROWS,CS=0.3,ROWY=[1.56,1.18,0.80],COLX=[-0.85,-0.51,-0.17,0.17,0.51,0.85];
const SLEEVE=new THREE.BoxGeometry(CS,CS,0.006);
const racks=[];
function signTex(){const c=document.createElement('canvas');c.width=1024;c.height=200;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return [c,t]}
function btnTex(ch){return canvasTex(128,128,(x,w,h)=>{x.fillStyle='#ffd23f';x.beginPath();x.arc(64,64,60,0,TAU);x.fill();x.fillStyle='#170707';x.font='96px "Archivo Black",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(ch,64,70)})}
const BTN_L=btnTex('‹'),BTN_R=btnTex('›');
function makeRack(x,z,ry){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  const base=box(2.2,.6,.5,M.woodDark,0,.3,.05,g);base.userData={type:'solid'};pickables.push(base);
  for(let i=0;i<3;i++)box(.6,.02,.01,M.metal,-0.7+i*.7,.42,.305,g);
  const board=box(2.2,1.65,.04,M.wood,0,1.38,-.18,g);board.userData={type:'solid'};pickables.push(board);
  ROWY.forEach(y=>{box(2.12,.025,.13,M.wood,0,y-CS/2-.01,-.1,g);box(2.12,.04,.01,M.woodDark,0,y-CS/2+.015,-.035,g)});
  const [sc,st]=signTex();const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.31),new THREE.MeshBasicMaterial({map:st}));sign.position.set(0,1.98,-.15);g.add(sign);
  const mk=(t,dx,dir)=>{const b=new THREE.Mesh(new THREE.CircleGeometry(.1,24),new THREE.MeshBasicMaterial({map:t}));b.position.set(dx,1.98,-.145);b.userData={type:'page',dir};g.add(b);pickables.push(b);return b};
  const r={g,sc,st,slots:[],list:[],name:'',page:0,sub:''};
  r.prev=mk(BTN_L,-0.95,-1);r.next=mk(BTN_R,.95,1);r.prev.userData.rack=r;r.next.userData.rack=r;
  for(let k=0;k<PER;k++){const mats=[M.edge,M.edge,M.edge,M.edge,new THREE.MeshBasicMaterial({color:0xf2f2f2}),M.edge];
    const m=new THREE.Mesh(SLEEVE,mats);m.position.set(COLX[k%COLS],ROWY[k/COLS|0],-.11);m.rotation.x=-.13;m.userData={type:'record',rack:r,k};g.add(m);pickables.push(m);r.slots.push(m)}
  racks.push(r);return r;
}
// placement: island faces first (custom shelves), then the back wall from the middle outwards, then the side and front walls
const RACKSPOTS=[[-2.68,-4.6,Math.PI/2],[-2.92,-4.6,-Math.PI/2],[0,-8.72,0],[-2.2,-8.72,0],[2.2,-8.72,0],[-4.4,-8.72,0],[4.4,-8.72,0],
  [-5.72,-7.4,Math.PI/2],[-5.72,-5.0,Math.PI/2],[-5.72,-2.6,Math.PI/2],[5.72,-7.7,-Math.PI/2],[5.72,-1.6,-Math.PI/2],[2.2,-.28,Math.PI],[4.4,-.28,Math.PI]];
RACKSPOTS.forEach(p=>makeRack(...p));
box(.3,1.65,.3,M.woodDark,-2.8,1.38,-4.6);

function drawSign(r){
  const c=r.sc,x=c.getContext('2d'),pages=Math.max(1,Math.ceil(r.list.length/PER));
  x.fillStyle='#b3161c';x.fillRect(0,0,1024,200);x.fillStyle='#8a0f14';x.fillRect(0,184,1024,16);
  x.fillStyle='#fff6f2';x.textBaseline='middle';x.font='68px "Archivo Black",sans-serif';x.textAlign='center';x.fillText(r.name,512,82,860);
  x.font='800 34px Archivo,sans-serif';x.fillStyle='#ffd23f';x.fillText(`${r.sub?r.sub+' · ':''}${r.list.length} records${pages>1?` · page ${r.page+1} of ${pages}`:''}`,512,148,860);
  r.st.needsUpdate=true;r.prev.visible=r.next.visible=pages>1;
}
const OUT=new Set(); // album keys currently out of their racks
function renderRack(r){
  const pages=Math.max(1,Math.ceil(r.list.length/PER));r.page=Math.min(r.page,pages-1);
  r.slots.forEach((m,k)=>{const al=r.list[r.page*PER+k];m.userData.album=al||null;m.visible=!!al&&!OUT.has(al.key);if(al){m.material[4].map=tex(al);m.material[4].needsUpdate=true;wantCover(al)}});
  drawSign(r);
}
function relayout(){
  const lists=[];
  SHELVES.slice(0,2).forEach(s=>lists.push({name:s.name,sub:'your shelf',list:s.keys.map(k=>byKey.get(k)).filter(Boolean)}));
  while(lists.length<2)lists.push({name:'Your next shelf',sub:'make one in Shelves',list:[]});
  lists.push({name:'Your top 18',sub:'staff picks',list:ALB.slice(0,18)});
  const g=new Map(),unk=[];ALB.forEach(al=>{const b=genreOf(al);if(!b)unk.push(al);else{if(!g.has(b))g.set(b,[]);g.get(b).push(al)}});
  let gl=[...g].sort((a,b)=>(a[0]==='Everything else')-(b[0]==='Everything else')||b[1].length-a[1].length);
  const maxY=Math.max(...Object.keys(D.years).map(Number));
  const old=ALB.filter(al=>{const ar=D.arts.find(x=>x[0]===al.a);return ar&&ar[4]<=maxY-4}).slice(0,36);
  const free=racks.length-lists.length-(old.length?1:0)-SHELVES.slice(2).length;
  while(gl.length>Math.max(0,free-(unk.length?1:0))&&gl.length>1){const s=gl.pop();const e=gl.find(x=>x[0]==='Everything else');if(e)e[1].push(...s[1]);else gl.push(['Everything else',s[1]])}
  gl.forEach(([n,l])=>lists.push({name:n,sub:'genre',list:l}));
  SHELVES.slice(2).forEach(s=>lists.push({name:s.name,sub:'your shelf',list:s.keys.map(k=>byKey.get(k)).filter(Boolean)}));
  if(old.length)lists.push({name:'Old flames',sub:'artists you loved years ago',list:old});
  if(unk.length){const left=Math.max(1,racks.length-lists.length),sorted=unk.slice().sort((a,b)=>a.a.localeCompare(b.a)),per=Math.ceil(sorted.length/left);
    for(let i=0;i<left&&i*per<sorted.length;i++){const ch=sorted.slice(i*per,(i+1)*per);lists.push({name:`New in: ${ch[0].a[0].toUpperCase()}–${ch[ch.length-1].a[0].toUpperCase()}`,sub:'still sorting',list:ch})}}
  racks.forEach((r,i)=>{const L=lists[i]||{name:'Coming soon',sub:'',list:[]};const same=r.name===L.name;r.name=L.name;r.sub=L.sub;r.list=L.list;if(!same)r.page=0;renderRack(r)});
}

/* =========================================================
   LISTENING ROOM: turntable, speakers, sofa
   ========================================================= */
const rug=new THREE.Mesh(new THREE.PlaneGeometry(3,2.2),new THREE.MeshLambertMaterial({map:rugTex}));rug.rotation.x=-Math.PI/2;rug.position.set(8.5,.005,-4.6);scene.add(rug);
box(1.6,.9,.5,M.woodDark,8.5,.45,-6.6);box(1.62,.03,.52,M.wood,8.5,.915,-6.6);
const deck=new THREE.Group();deck.position.set(8.5,.93,-6.55);scene.add(deck);
box(.52,.08,.4,new THREE.MeshPhongMaterial({color:0x2a1a12,shininess:60}),0,.04,0,deck);
const platter=new THREE.Group();platter.position.set(-.06,.09,0);deck.add(platter);
const pm=new THREE.Mesh(new THREE.CylinderGeometry(.155,.155,.02,48),M.metal);platter.add(pm);
const mat=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.004,48),new THREE.MeshLambertMaterial({color:0x222222}));mat.position.y=.012;platter.add(mat);
box(.006,.03,.006,M.metal,0,.02,0,platter);
const arm=new THREE.Group();arm.position.set(.19,.1,-.13);deck.add(arm);
const armBar=box(.012,.012,.25,M.metal,0,.02,.12,arm);box(.03,.012,.04,M.black,0,.015,.25,arm);
const pivot=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.04,16),M.metal);pivot.position.y=.01;arm.add(pivot);
const deckHit=new THREE.Mesh(new THREE.BoxGeometry(.7,.45,.6),new THREE.MeshBasicMaterial({visible:false}));deckHit.position.set(0,.15,.05);deckHit.userData={type:'deck'};deck.add(deckHit);pickables.push(deckHit);
function speaker(x){const s=new THREE.Group();s.position.set(x,0,-6.6);scene.add(s);box(.42,1.05,.36,M.black,0,.525,0,s);
  [[.75,.12],[.38,.07]].forEach(([y,r])=>{const c=new THREE.Mesh(new THREE.CircleGeometry(r,32),new THREE.MeshPhongMaterial({color:0x2b2b2b,shininess:30}));c.position.set(0,y,.181);s.add(c)})}
speaker(7.2);speaker(9.8);
box(2.2,.45,.9,M.red,8.5,.225,-2.5);box(2.2,.5,.2,M.red,8.5,.55,-2.1);box(.2,.35,.9,M.red,7.45,.45,-2.5);box(.2,.35,.9,M.red,9.55,.45,-2.5);
const lamp=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,.3,24,1,true),new THREE.MeshBasicMaterial({color:0xffc477,side:THREE.DoubleSide}));lamp.position.set(10.5,1.55,-2.4);scene.add(lamp);box(.03,1.4,.03,M.metal,10.5,.7,-2.4);
// now playing board above the deck
const npC=document.createElement('canvas');npC.width=1024;npC.height=420;const npT=new THREE.CanvasTexture(npC);npT.colorSpace=THREE.SRGBColorSpace;
const npBoard=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.66),new THREE.MeshBasicMaterial({map:npT}));npBoard.position.set(8.5,1.75,-6.97);scene.add(npBoard);
function chipMesh(label,w,col){const t=canvasTex(512,128,(x,W,Hh)=>{x.fillStyle=col;x.beginPath();x.roundRect(4,4,W-8,Hh-8,56);x.fill();x.fillStyle=col==='#1db954'?'#fff':'#170707';x.font='800 54px Archivo,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(label,W/2,Hh/2+3)});
  return new THREE.Mesh(new THREE.PlaneGeometry(w,w/4),new THREE.MeshBasicMaterial({map:t,transparent:true}))}
const spBtn=chipMesh('Open in Spotify',.6,'#1db954');spBtn.position.set(8.2,1.32,-6.96);spBtn.userData={type:'spotify'};scene.add(spBtn);pickables.push(spBtn);
const stopBtn=chipMesh('Stop',.36,'#ffd23f');stopBtn.position.set(8.85,1.32,-6.96);stopBtn.userData={type:'stop'};scene.add(stopBtn);pickables.push(stopBtn);
function drawNowPlaying(al,line){
  const x=npC.getContext('2d');x.fillStyle='#141010';x.fillRect(0,0,1024,420);x.strokeStyle='#ffd23f';x.lineWidth=6;x.strokeRect(6,6,1012,408);
  if(!al){x.fillStyle='#fff6f2';x.font='56px "Archivo Black",sans-serif';x.fillText('Listening room',40,110);x.font='600 34px Archivo,sans-serif';x.fillStyle='#e8d9d0';
    ['Bring a record over from the shop,','slide the vinyl out and put it on','the turntable.'].forEach((l,i)=>x.fillText(l,40,190+i*50));npT.needsUpdate=true;spBtn.visible=stopBtn.visible=false;return}
  const e=TEX.get(al.key);x.drawImage(e?e.canvas:document.createElement('canvas'),30,30,360,360);
  x.fillStyle='#ffd23f';x.font='800 32px Archivo,sans-serif';x.fillText('NOW PLAYING',420,80);
  x.fillStyle='#fff6f2';x.font='54px "Archivo Black",sans-serif';wrap(x,al.t,420,150,570,60,2);
  x.font='600 36px Archivo,sans-serif';x.fillStyle='#e8d9d0';x.fillText(al.a,420,290,570);x.font='600 28px Archivo,sans-serif';x.fillText(line||`${fmt(al.n)} plays · #${al.i+1} of your albums`,420,350,570);
  npT.needsUpdate=true;spBtn.visible=stopBtn.visible=true;
}
function wrap(x,t,X,Y,w,lh,max){const words=t.split(/\s+/),lines=[];let ln='';for(const wd of words){const s=ln?ln+' '+wd:wd;if(x.measureText(s).width>w&&ln){lines.push(ln);ln=wd}else ln=s}lines.push(ln);lines.slice(0,max).forEach((l,i)=>x.fillText(i===max-1&&lines.length>max?l+'…':l,X,Y+i*lh,w))}

/* =========================================================
   POSTERS
   ========================================================= */
const FRAMES=[];
function frame(x,y,z,ry,w,h){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;scene.add(g);box(w+.06,h+.06,.03,M.black,0,0,0,g);
  const art=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:0x222222}));art.position.z=.017;g.add(art);FRAMES.push({art,w,h});return g}
// above every wall rack, plus the listening room walls
RACKSPOTS.slice(2).forEach(([x,z,ry])=>{if(Math.abs(x)<.1&&z<-8)return;const dz=Math.cos(ry)*-.2,dx=Math.sin(ry)*-.2;frame(x+dx,2.68,z+dz,ry,.5,.66)});
frame(-3.6,1.6,-.04,Math.PI,.9,1.2);frame(-5.96,1.7,-1,Math.PI/2,.7,.95);
frame(7.1,1.7,-6.97,0,.6,.8);frame(9.9,1.7,-6.97,0,.6,.8);frame(10.97,1.6,-5.5,-Math.PI/2,.9,1.2);frame(10.97,1.6,-3.5,-Math.PI/2,.9,1.2);frame(7.6,1.6,-2.03,Math.PI,.8,1.05);frame(9.4,1.6,-2.03,Math.PI,.8,1.05);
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
function texFrom(src){let c=src;if(!(src instanceof HTMLCanvasElement)){const k=Math.min(1,1024/Math.max(src.width,src.height));c=document.createElement('canvas');c.width=Math.round(src.width*k);c.height=Math.round(src.height*k);c.getContext('2d').drawImage(src,0,0,c.width,c.height)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
function assignPosters(){
  const g=dataPosters.find(c=>c.isGrid);if(g)drawGrid(g);
  const pool=[...userPosters,...artPosters,...dataPosters];if(!pool.length)return;
  FRAMES.forEach((f,i)=>{const src=pool[i%pool.length];if(f.src===src&&!(src.isGrid)){return}f.src=src;if(f.art.material.map)f.art.material.map.dispose();f.art.material.map=texFrom(src);f.art.material.color.set(0xffffff);f.art.material.needsUpdate=true});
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
  const local=await Promise.all([1,2,3,4,5,6].map(async i=>{const b=await blobOf(`posters/poster-${i}.jpg`);return b?createImageBitmap(b).catch(()=>null):null}));
  artPosters=local.filter(Boolean);
  if(!artPosters.length){const rem=await Promise.all(ART.map(async n=>{const b=await blobOf(`https://d8j0ntlcm91z4.cloudfront.net/user_3Mqphe3NMeABiwbTkHKKUbYDiLL/${n}.png`);return b?createImageBitmap(b).catch(()=>null):null}));artPosters=rem.filter(Boolean)}
  assignPosters();
}

/* =========================================================
   RECORDS IN HAND
   ========================================================= */
const DISC=new THREE.CylinderGeometry(.147,.147,.0025,48),LABEL=new THREE.CircleGeometry(.05,32);
function backTex(al){return canvasTex(256,256,(x,w,h)=>{x.fillStyle='#f1ebe2';x.fillRect(0,0,w,h);x.fillStyle='#170707';x.font='22px "Archivo Black",sans-serif';wrap(x,al.t,16,40,224,26,2);
  x.font='600 16px Archivo,sans-serif';x.fillText(al.a,16,100,224);x.fillText(`${fmt(al.n)} plays`,16,128);x.fillText(`#${al.i+1} of your albums`,16,150);const gnr=genreOf(al);if(gnr)x.fillText(gnr,16,172,224);
  x.fillStyle='#d0141b';x.fillRect(16,214,224,22);x.fillStyle='#fff';x.font='800 13px Archivo,sans-serif';x.fillText('SCROBBLE RECORDS',24,230)})}
function makeRecord(al){
  const g=new THREE.Group();g.userData.album=al;
  const sleeve=new THREE.Mesh(SLEEVE,[M.edge,M.edge,M.edge,M.edge,new THREE.MeshBasicMaterial({map:tex(al)}),new THREE.MeshLambertMaterial({map:backTex(al)})]);g.add(sleeve);
  const disc=new THREE.Group();const dm=new THREE.Mesh(DISC,M.vinyl);dm.rotation.x=Math.PI/2;disc.add(dm);
  [1,-1].forEach(s=>{const l=new THREE.Mesh(LABEL,new THREE.MeshBasicMaterial({map:tex(al)}));l.position.z=s*.0014;if(s<0)l.rotation.y=Math.PI;disc.add(l)});
  disc.userData={album:al};g.add(disc);g.userData.sleeve=sleeve;g.userData.disc=disc;return g;
}
/* ---------- tweens in world space ---------- */
const tweens=[];const _p=new THREE.Vector3(),_q=new THREE.Quaternion(),_s=new THREE.Vector3();
function fly(obj,target,dur,done){scene.attach(obj);const t={obj,p0:obj.position.clone(),q0:obj.quaternion.clone(),target,t:0,dur,done};tweens.push(t);return t}
function stepTweens(dt){for(let i=tweens.length-1;i>=0;i--){const t=tweens[i];t.t+=dt;const k=Math.min(1,t.t/t.dur),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;const [tp,tq]=t.target();
  t.obj.position.lerpVectors(t.p0,tp,e);t.obj.quaternion.slerpQuaternions(t.q0,tq,e);if(k>=1){tweens.splice(i,1);t.done&&t.done()}}}
const worldOf=(o,off,rot)=>()=>{o.updateMatrixWorld();const p=off?o.localToWorld(off.clone()):o.getWorldPosition(new THREE.Vector3());const q=o.getWorldQuaternion(new THREE.Quaternion());if(rot)q.multiply(rot);return [p,q]};
function slotFor(al){for(const r of racks){const m=r.slots.find(s=>s.userData.album===al);if(m)return m}return null}

/* ---------- hands: the screen, and up to two VR controllers ---------- */
const hands=[];
function makeHand(id,anchorParent,anchorPos,anchorRot){const anchor=new THREE.Object3D();anchor.position.copy(anchorPos);anchor.rotation.copy(anchorRot);anchorParent.add(anchor);const h={id,anchor,held:null,home:null};hands.push(h);return h}
const screenHand=makeHand('screen',camera,new THREE.Vector3(.17,-.2,-.5),new THREE.Euler(.25,-.35,0));
let playing=null,audio=null;

function grab(h,slotMesh){
  const al=slotMesh.userData.album;if(!al||h.held)return;
  const rec=makeRecord(al);slotMesh.updateMatrixWorld();rec.position.copy(slotMesh.getWorldPosition(_p));rec.quaternion.copy(slotMesh.getWorldQuaternion(_q));scene.add(rec);
  OUT.add(al.key);slotMesh.visible=false;h.home=slotMesh.getWorldPosition(new THREE.Vector3());h.homeQ=slotMesh.getWorldQuaternion(new THREE.Quaternion());
  h.held={kind:'sleeve',al,obj:rec};buzz(h,.3,40);
  fly(rec,worldOf(h.anchor),.35,()=>{h.anchor.attach(rec);rec.position.set(0,0,0);rec.quaternion.identity()});ui();
}
function takeOut(h){
  if(!h.held||h.held.kind!=='sleeve'||h.held.busy)return;const rec=h.held.obj,disc=rec.userData.disc,al=h.held.al;
  h.held.busy=true;let t=0;const slide=()=>{t+=1/30;disc.position.x=Math.min(.33,t*.9);if(t*.9<.33)requestAnimationFrame(slide);else{
    h.anchor.attach(disc);fly(disc,worldOf(h.anchor,null,new THREE.Quaternion()),.2,()=>{h.anchor.attach(disc);disc.position.set(0,0,0);disc.quaternion.identity()});
    returnHome(rec,h.home,h.homeQ,()=>{});h.held={kind:'disc',al,obj:disc,home:h.home,homeQ:h.homeQ};buzz(h,.2,30);ui()}};slide();
}
function returnHome(obj,home,homeQ,done){const al=obj.userData.album;fly(obj,()=>{const m=slotFor(al);if(m){m.updateMatrixWorld();return [m.getWorldPosition(new THREE.Vector3()),m.getWorldQuaternion(new THREE.Quaternion())]}return [home,homeQ]},.6,()=>{obj.removeFromParent();
  if(![...hands].some(x=>x.held&&x.held.al===al)&&!(playing&&playing.al===al)){OUT.delete(al.key);racks.forEach(r=>{if(r.list.includes(al))renderRack(r)})}done&&done()})}
function putBack(h){if(!h.held)return;const {obj}=h.held,home=h.home||h.held.home,hq=h.homeQ||h.held.homeQ;h.held=null;returnHome(obj,home,hq);ui()}
function place(h){
  if(!h.held||h.held.kind!=='disc')return;
  if(!renderer.xr.isPresenting&&LS.get('ss-autospotify',true))openSpotify(h.held.al); // still inside the tap, so pop-up blockers allow it
  const {obj,al}=h.held;h.held=null;
  if(playing)stop(true);
  playing={al,obj,home:h.home,homeQ:h.homeQ};
  const flat=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,0));
  fly(obj,worldOf(platter,new THREE.Vector3(0,.017,0),flat),.6,()=>{platter.attach(obj);armTarget=-.42;startMusic(al)});
  drawNowPlaying(al,'Dropping the needle…');ui();
}
function stop(keepBoard){if(!playing)return;const p=playing;playing=null;armTarget=0;if(audio){audio.pause();audio=null}returnHome(p.obj,p.home,p.homeQ);if(!keepBoard)drawNowPlaying(null);ui()}
let armTarget=0;
const spotifyURL=al=>`https://open.spotify.com/search/${encodeURIComponent(al.a+' '+al.t)}`;
function openSpotify(al){const w=window.open(spotifyURL(al),'_blank');if(!w)toast('Your browser blocked the pop-up. Tap Open in Spotify.')}
async function startMusic(al){
  try{const r=await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=15&term=${encodeURIComponent(al.a+' '+al.t)}`);const j=await r.json(),na=norm(al.a),nt=norm(al.t);
    const songs=(j.results||[]).filter(x=>x.previewUrl&&norm(x.artistName||'').includes(na.slice(0,8)));
    const s=songs.find(x=>norm(x.collectionName||'').startsWith(nt.slice(0,10)))||songs[0];
    if(!s||!playing||playing.al!==al){if(playing&&playing.al===al)drawNowPlaying(al,'No preview found. Play it in Spotify.');return}
    audio=new Audio(s.previewUrl);audio.loop=true;audio.volume=.85;await audio.play();drawNowPlaying(al,`Preview: “${s.trackName}”`);
  }catch(e){if(playing&&playing.al===al)drawNowPlaying(al,'Preview unavailable here. Play it in Spotify.')}
}
function addToShelf(al,idx=0){const s=SHELVES[idx];if(!s)return;if(!s.keys.includes(al.key)){s.keys.push(al.key);saveShelves();toast(`Added to ${s.name}`)}else toast(`Already on ${s.name}`)}
function buzz(h,i,ms){try{const gp=h.src&&h.src.gamepad;gp&&gp.hapticActuators&&gp.hapticActuators[0]&&gp.hapticActuators[0].pulse(i,ms)}catch(e){}}

/* ---------- one action handler for every hand ---------- */
function act(h,hit,point){
  const u=hit?hit.object.userData:{};
  if(u.type==='page'){const r=u.rack,p=Math.max(1,Math.ceil(r.list.length/PER));r.page=(r.page+u.dir+p)%p;renderRack(r);return}
  if(u.type==='spotify'&&playing)return openSpotify(playing.al);
  if(u.type==='stop')return stop();
  if(h.held){
    if(h.held.kind==='disc'&&(u.type==='deck'||nearDeck(h)))return place(h);
    if(h.held.kind==='sleeve'&&(u.type==='record'||u.type==='solid'||!hit))return takeOut(h);
    if(u.type==='floor')return go(point);
    if(h.held.kind==='disc')toast('Take the vinyl to the turntable in the listening room');
    return;
  }
  if(u.type==='record'&&hit.object.visible)return grab(h,hit.object);
  if(u.type==='deck'&&playing)return stop();
  if(u.type==='floor')return go(point);
}
const _dp=new THREE.Vector3();
function nearDeck(h){h.anchor.getWorldPosition(_p);platter.getWorldPosition(_dp);return _p.distanceTo(_dp)<.55}

/* =========================================================
   MOVEMENT
   ========================================================= */
const BLOCK=[[-3.45,-2.15,-5.95,-3.25],[7.25,9.75,-2.95,-2],[7.55,9.45,-7,-6.2],[6.85,7.55,-7,-6.25],[9.45,10.15,-7,-6.25]];
function walkable(x,z){
  if(BLOCK.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d))return false;
  if(x>SHOP.x0+.8&&x<SHOP.x1-.8&&z>SHOP.z0+.8&&z<SHOP.z1-.45)return true;
  if(x>ROOM.x0+.35&&x<ROOM.x1-.35&&z>ROOM.z0+.35&&z<ROOM.z1-.35)return true;
  return x>=SHOP.x1-1.1&&x<=ROOM.x0+.9&&z>DOOR.z0+.25&&z<DOOR.z1-.25;
}
const inRoom=()=>dolly.position.x>6;
let path=[],yaw=0,pitch=0;
function go(p){if(!p)return;const tgt=new THREE.Vector3(p.x,0,p.z);if(!walkable(tgt.x,tgt.z))return;
  if(renderer.xr.isPresenting){dolly.position.set(tgt.x,0,tgt.z);return}
  path=[];if((tgt.x>6)!==inRoom())path.push(new THREE.Vector3(inRoom()?6.6:5.4,0,-4.5),new THREE.Vector3(inRoom()?5.4:6.6,0,-4.5));path.push(tgt)}
function goRoom(){go(new THREE.Vector3(8.5,0,-4.9));faceTo=0;pitch=-.32}
function goShop(){go(new THREE.Vector3(0,0,-4.6));faceTo=0;pitch=0}
let faceTo=null;
function stepWalk(dt){
  if(!path.length){if(faceTo!=null){yaw+=(faceTo-yaw)*Math.min(1,dt*4);if(Math.abs(faceTo-yaw)<.01)faceTo=null}return}
  const t=path[0],d=_p.subVectors(t,dolly.position);d.y=0;const L=d.length(),sp=2.6*dt;
  if(L<=sp){dolly.position.copy(t);path.shift();return}d.multiplyScalar(sp/L);dolly.position.add(d);
  if(faceTo==null||path.length>1){const want=Math.atan2(-d.x,-d.z);let df=want-yaw;df=Math.atan2(Math.sin(df),Math.cos(df));yaw+=df*Math.min(1,dt*5)}
}
const keys=new Set();addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;keys.add(e.key.toLowerCase())});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function stepKeys(dt){let f=0,s=0;if(keys.has('w')||keys.has('arrowup'))f++;if(keys.has('s')||keys.has('arrowdown'))f--;if(keys.has('a'))s--;if(keys.has('d'))s++;if(keys.has('arrowleft'))yaw+=dt*1.8;if(keys.has('arrowright'))yaw-=dt*1.8;
  if(f||s){path=[];move(f,s,2.4*dt,yaw)}}
function move(f,s,dist,dir){const fx=-Math.sin(dir),fz=-Math.cos(dir),nx=dolly.position.x+(fx*f+Math.cos(dir)*s)*dist,nz=dolly.position.z+(fz*f-Math.sin(dir)*s)*dist;
  if(walkable(nx,nz))dolly.position.set(nx,0,nz);else if(walkable(nx,dolly.position.z))dolly.position.x=nx;else if(walkable(dolly.position.x,nz))dolly.position.z=nz}

/* ---------- touch / mouse ---------- */
const ray=new THREE.Raycaster();ray.far=12;const ndc=new THREE.Vector2();
let down=null,hover=null;
function screenHit(cx,cy){ndc.set(cx/innerWidth*2-1,-(cy/innerHeight)*2+1);ray.setFromCamera(ndc,camera);return ray.intersectObjects(pickables,false).find(h=>h.object.visible)||null}
canvas.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,yaw,pitch,moved:false,id:e.pointerId};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{
  if(down&&e.pointerId===down.id){const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.hypot(dx,dy)>7)down.moved=true;if(down.moved){yaw=down.yaw+dx*.005;pitch=Math.max(-1.2,Math.min(1.2,down.pitch+dy*.004));faceTo=null}}
  else if(e.pointerType==='mouse'){const h=screenHit(e.clientX,e.clientY);setHover(h&&h.object.userData.type==='record'?h.object:null)}
});
canvas.addEventListener('pointerup',e=>{if(down&&!down.moved){const h=screenHit(e.clientX,e.clientY);act(screenHand,h,h&&h.point)}down=null});
function setHover(m){if(hover===m)return;if(hover)hover.scale.set(1,1,1);hover=m;if(m)m.scale.set(1.07,1.07,1.07)}

/* =========================================================
   VR
   ========================================================= */
const vrBtn=VRButton.createButton(renderer);$('vrslot').appendChild(vrBtn);
if(!navigator.xr)$('vrslot').hidden=true;else navigator.xr.isSessionSupported('immersive-vr').then(ok=>{if(!ok)$('vrslot').hidden=true}).catch(()=>{$('vrslot').hidden=true});
const rayGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(0,0,-1)]);
const ctrls=[0,1].map(i=>{
  const c=renderer.xr.getController(i);dolly.add(c);
  const line=new THREE.Line(rayGeo,new THREE.LineBasicMaterial({color:0xffd23f,transparent:true,opacity:.8}));line.scale.z=5;c.add(line);
  const dot=new THREE.Mesh(new THREE.SphereGeometry(.012,12,8),new THREE.MeshBasicMaterial({color:0xffd23f}));scene.add(dot);dot.visible=false;
  const grip=renderer.xr.getControllerGrip(i);dolly.add(grip);
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.018,.024,.12,12),new THREE.MeshPhongMaterial({color:0x222222}));body.rotation.x=Math.PI/2;body.position.z=.03;grip.add(body);
  const h=makeHand('vr'+i,grip,new THREE.Vector3(0,.04,-.16),new THREE.Euler(-1.05,0,0));
  const st={c,line,dot,grip,h,src:null,lastTurn:0,btn:false};
  c.addEventListener('connected',e=>{st.src=e.data;h.src=e.data;line.visible=true});
  c.addEventListener('disconnected',()=>{st.src=null;line.visible=false;dot.visible=false});
  c.addEventListener('selectstart',()=>{const hit=ctrlHit(st);act(h,hit,hit&&hit.point)});
  c.addEventListener('squeezestart',()=>{if(h.held)putBack(h)});
  return st;
});
const _m=new THREE.Matrix4();
function ctrlHit(st){_m.identity().extractRotation(st.c.matrixWorld);ray.ray.origin.setFromMatrixPosition(st.c.matrixWorld);ray.ray.direction.set(0,0,-1).applyMatrix4(_m);return ray.intersectObjects(pickables,false).find(h=>h.object.visible)||null}
const _hd=new THREE.Vector3();
function stepVR(dt,now){
  let hov=null;
  ctrls.forEach(st=>{if(!st.src)return;const hit=ctrlHit(st);st.line.scale.z=hit?hit.distance:5;st.dot.visible=!!hit;if(hit){st.dot.position.copy(hit.point);if(hit.object.userData.type==='record')hov=hit.object}
    const gp=st.src.gamepad;if(!gp)return;const ax=gp.axes,x=ax[2]||0,y=ax[3]||0;
    if(st.src.handedness==='left'){if(Math.hypot(x,y)>.15){camera.getWorldDirection(_hd);const dir=Math.atan2(-_hd.x,-_hd.z);move(-y,x,2*dt,dir)}}
    else{if(Math.abs(x)>.6&&now-st.lastTurn>350){st.lastTurn=now;const ang=-Math.sign(x)*Math.PI/6;camera.getWorldPosition(_p);dolly.position.sub(_p).applyAxisAngle(new THREE.Vector3(0,1,0),ang).add(_p);dolly.rotation.y+=ang;dolly.position.y=0}}
    const b=gp.buttons[4]&&gp.buttons[4].pressed;if(b&&!st.btn&&st.h.held)addToShelf(st.h.held.al);st.btn=b;
  });
  setHover(hov);
}
renderer.xr.addEventListener('sessionstart',()=>{camera.position.set(0,0,0);camera.rotation.set(0,0,0);dolly.rotation.y=yaw;screenHand.anchor.visible=false;$('st').textContent='In VR: trigger picks up and slides the vinyl out, grip puts back, left stick walks.'});
renderer.xr.addEventListener('sessionend',()=>{camera.position.set(0,1.6,0);yaw=dolly.rotation.y;dolly.rotation.y=0;screenHand.anchor.visible=true;ui()});

/* =========================================================
   UI
   ========================================================= */
function ui(){
  const h=screenHand.held,acts=[];
  if(h){const al=h.al;$('held').innerHTML=`<div><b>${esc(al.t)}</b><br><span>${esc(al.a)} · ${fmt(al.n)} plays · #${al.i+1}${genreOf(al)?' · '+esc(genreOf(al)):''}</span></div>`;
    if(h.kind==='sleeve')acts.push(['Take the vinyl out','y',()=>takeOut(screenHand)]);
    else acts.push([inRoom()?'Play':'Play in the listening room','y',playHeld]);
    acts.push(['Put back','',()=>putBack(screenHand)]);
    SHELVES.slice(0,3).forEach((s,i)=>acts.push([`+ ${s.name}`,'',()=>addToShelf(al,i)]));
  }else{$('held').innerHTML=playing?`<div><span>Now playing</span><br><b>${esc(playing.al.t)}</b> <span>${esc(playing.al.a)}</span></div>`:'';
    acts.push(inRoom()?['Back to the shop','',goShop]:['Listening room','y',goRoom]);
    if(playing){acts.push(['Open in Spotify','',()=>openSpotify(playing.al)]);acts.push(['Stop','',()=>stop()])}
  }
  $('acts').innerHTML='';acts.forEach(([l,c,f])=>{const b=document.createElement('button');b.className='b'+(c?' '+c:'');b.textContent=l;b.onclick=f;$('acts').appendChild(b)});
}
function playHeld(){
  if(!inRoom()){goRoom();toast('Walking to the listening room. Tap Play when you get there.');return}
  playNow();
}
function playNow(){const h=screenHand;if(!h.held||h.held.kind!=='disc')return;place(h)}
function status(){
  const parts=[];if(gTotal&&gDone<gTotal)parts.push(`Sorting records into genres: ${gDone} of ${gTotal} artists${mbDead?' (iTunes)':''}`);
  const vis=TEX.size;if(coversDone<vis)parts.push(`Covers ${coversDone} of ${vis}`);
  if(!renderer.xr.isPresenting)$('st').textContent=parts.join(' · ')||'Drag to look · tap the floor to walk · tap a record to pick it up';
}
// panels
const panels=['pfind','pshelves','pposters','phelp'];
const openPanel=id=>panels.forEach(p=>$(p).classList.toggle('on',p===id));
$('bfind').onclick=()=>{openPanel('pfind');setTimeout(()=>$('fq').focus(),250)};$('bshelves').onclick=()=>{openPanel('pshelves');renderShelves()};$('bposters').onclick=()=>openPanel('pposters');$('bhelp').onclick=()=>openPanel('phelp');
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>openPanel(null));
$('fq').addEventListener('input',()=>{const q=norm($('fq').value);if(!q){$('fres').innerHTML='';return}
  const res=ALB.filter(al=>norm(al.t+al.a).includes(q)).slice(0,25);
  $('fres').innerHTML=res.map(al=>`<button class="b" data-k="${esc(al.key)}" style="width:100%;justify-content:space-between;margin-bottom:6px;white-space:normal;text-align:left;min-height:52px"><span><b>${esc(al.t)}</b><br><span class="hint">${esc(al.a)} · ${fmt(al.n)} plays</span></span><span>Go</span></button>`).join('')||'<p class="hint">Not in your top 300 albums.</p>'});
$('fres').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;findAlbum(byKey.get(b.dataset.k));openPanel(null)});
function findAlbum(al){
  const r=racks.find(r=>r.list.includes(al));if(!r)return toast('That record is out right now');
  r.page=Math.floor(r.list.indexOf(al)/PER);renderRack(r);
  const fwd=new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),r.g.rotation.y),pos=r.g.position.clone().addScaledVector(fwd,1.3);
  if(renderer.xr.isPresenting)dolly.position.set(pos.x,0,pos.z);else{go(pos);faceTo=Math.atan2(fwd.x,fwd.z)}
  const m=slotFor(al);if(m){let n=0;const pulse=setInterval(()=>{m.scale.setScalar(n%2?1:1.15);if(++n>9){clearInterval(pulse);m.scale.setScalar(1)}},260)}
  toast(`${al.t} is on the ${r.name} rack`);
}
function renderShelves(){
  $('slist').innerHTML=SHELVES.map((s,i)=>`<div class="shelf"><div class="hd"><span>${esc(s.name)} <span class="hint">(${s.keys.length})${i<2?' · on the island':''}</span></span><button class="chip" data-del="${i}">Delete shelf</button></div>
    <div class="chips">${s.keys.map(k=>byKey.get(k)).filter(Boolean).map(al=>`<button class="chip" data-rm="${i}" data-k="${esc(al.key)}">${esc(al.t)} ✕</button>`).join('')||'<span class="hint">Empty: pick up a record and add it.</span>'}</div></div>`).join('')+
    `<label class="hint" style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="autosp" ${LS.get('ss-autospotify',true)?'checked':''}> Open Spotify automatically when a record starts</label>`;
  $('autosp').onchange=e=>LS.set('ss-autospotify',e.target.checked);
}
$('slist').addEventListener('click',e=>{const d=e.target.closest('[data-del]'),r=e.target.closest('[data-rm]');
  if(d){SHELVES.splice(+d.dataset.del,1);if(!SHELVES.length)SHELVES.push({name:'My picks',keys:[]});saveShelves()}
  if(r){const s=SHELVES[+r.dataset.rm];s.keys=s.keys.filter(k=>k!==r.dataset.k);saveShelves()}});
$('nsb').onclick=()=>{const n=$('nsn').value.trim();if(!n)return;SHELVES.push({name:n,keys:[]});$('nsn').value='';saveShelves();ui()};
$('pfile').addEventListener('change',async e=>{for(const f of e.target.files)await idbAdd(f);e.target.value='';await loadUserPosters();toast('Hung on the walls')});
$('pclear').onclick=async()=>{await idbClear();await loadUserPosters();FRAMES.forEach(f=>f.src=null);assignPosters();toast('Walls cleared')};

/* =========================================================
   START
   ========================================================= */
const clock=new THREE.Clock();
renderer.setAnimationLoop((now)=>{
  const dt=Math.min(.05,clock.getDelta());
  if(renderer.xr.isPresenting)stepVR(dt,now);else{stepWalk(dt);stepKeys(dt);camera.rotation.set(pitch,yaw,0)}
  stepTweens(dt);
  if(playing)platter.rotation.y-=dt*3.49;
  arm.rotation.y+=(armTarget-arm.rotation.y)*Math.min(1,dt*3);
  const was=start.inRoom;if(was!==inRoom()){start.inRoom=inRoom();ui()}
  renderer.render(scene,camera);
});
function start(){}
window.SHOP={racks,camera,THREE,dolly};
(async()=>{
  try{await Promise.all([document.fonts.load('68px "Archivo Black"'),document.fonts.load('800 30px Archivo'),document.fonts.load('40px "Permanent Marker"')])}catch(e){}
  try{D=await loadData()}catch(e){$('lmsg').textContent='Could not load your scrobbles.';return}
  ALB=D.albs.map((a,i)=>({i,a:a[0],t:a[1],n:a[2],mb:a[3]||'',key:a[0]+'\u0001'+a[1]}));ALB.forEach(al=>byKey.set(al.key,al));
  SHELVES.forEach(s=>s.keys=s.keys.filter(k=>byKey.has(k)));
  relayout();drawNowPlaying(null);makeDataPosters();assignPosters();loadUserPosters();loadArt();ui();status();
  $('load').style.opacity=0;setTimeout(()=>$('load').remove(),450);
  sortGenres();
})();
