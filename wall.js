/* Album art wallpaper maker: draws your top albums onto a canvas at wallpaper size */
{
const $=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('en-GB');
const cv=$('wc'),ctx=cv.getContext('2d');
let D=null,opened=false,lay='grid',seed=1,captionEdited=false,drawQ=0;

/* ---------- sizes and sources ---------- */
const dpr=Math.min(window.devicePixelRatio||1,3);
const phone=[Math.round(screen.width*dpr),Math.round(screen.height*dpr)];
const SIZES=[
  ['phone',`This screen (${phone[0]} × ${phone[1]})`,phone],
  ['1080x2400','Phone 1080 × 2400',[1080,2400]],
  ['1440x3200','Phone, large 1440 × 3200',[1440,3200]],
  ['1920x1080','Desktop 1920 × 1080',[1920,1080]],
  ['2560x1440','Desktop 2560 × 1440',[2560,1440]],
  ['2048x2048','Square 2048 × 2048',[2048,2048]]];
$('wsize').innerHTML=SIZES.map(s=>`<option value="${s[0]}">${s[1]}</option>`).join('');
const size=()=>{let [w,h]=SIZES.find(s=>s[0]===$('wsize').value)[2];const k=Math.min(1,3200/Math.max(w,h));return [Math.round(w*k),Math.round(h*k)]};

function sources(){
  const o=[['all','Top albums of all time']];
  Object.keys(D.years).forEach(y=>{if((D.years[y].albs||[]).length>=4)o.push(['y'+y,`Top albums of ${y}`])});
  const by={};D.albs.forEach(a=>by[a[0]]=(by[a[0]]||0)+1);
  Object.keys(by).filter(a=>by[a]>=3).sort((a,b)=>by[b]-by[a]).slice(0,25).forEach(a=>o.push(['a'+a,`Albums by ${a}`]));
  $('wsrc').innerHTML=o.map(([v,l])=>{const op=document.createElement('option');op.value=v;op.textContent=l;return op.outerHTML}).join('');
}
function albums(){
  const v=$('wsrc').value;
  if(v==='all')return D.albs.slice(0,80);
  if(v[0]==='y')return D.years[v.slice(1)].albs||[];
  if(v[0]==='a')return D.albs.filter(a=>a[0]===v.slice(1));
  return D.albs.slice(0,80);
}
function defCaption(){
  const v=$('wsrc').value,who=D.user==='Samdiddysam'?'My':D.user+"'s";
  return v==='all'?`${who} most played albums`:v[0]==='y'?`${who} top albums of ${v.slice(1)}`:v[0]==='a'?`${who} ${v.slice(1)}`:`${who} most played albums`;
}

/* ---------- covers: Cover Art Archive by album ID, then iTunes search ---------- */
const cache=new Map();
const norm=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
async function blob(url,ms=12000){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);
  try{const r=await fetch(url,{signal:c.signal});return r.ok?await r.blob():null}catch(e){return null}finally{clearTimeout(t)}
}
let itq=Promise.resolve();
function itunes(a,t){ // one request at a time, politely spaced
  const run=itq.then(async()=>{
    try{
      const r=await fetch(`https://itunes.apple.com/search?media=music&entity=album&limit=10&term=${encodeURIComponent(a+' '+t)}`);
      if(!r.ok)return null;const j=await r.json();const na=norm(a),nt=norm(t);
      const hits=(j.results||[]).filter(x=>{const xa=norm(x.artistName||'');return xa&&(xa.includes(na)||na.includes(xa))});
      const hit=hits.find(x=>norm(x.collectionName||'').startsWith(nt.slice(0,12)))||hits[0];
      return hit&&hit.artworkUrl100?await blob(hit.artworkUrl100.replace(/\/\d+x\d+bb\./,'/600x600bb.')):null;
    }catch(e){return null}finally{await new Promise(r=>setTimeout(r,350))}
  });
  itq=run.catch(()=>{});return run;
}
let active=0;const waiting=[];
const slot=()=>active<6?(active++,Promise.resolve()):new Promise(r=>waiting.push(r));
const free=()=>{const n=waiting.shift();n?n():active--};
function cover(al){
  const k=al[0]+'\u0001'+al[1];
  if(!cache.has(k))cache.set(k,(async()=>{
    await slot();
    try{
      let b=al[3]?await blob(`https://coverartarchive.org/release/${al[3]}/front-500`):null;
      if(!b)b=await itunes(al[0],al[1]);
      return b?await createImageBitmap(b).catch(()=>null):null;
    }finally{free()}
  })());
  return cache.get(k);
}

/* ---------- drawing ---------- */
function rng(s){return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
function rr(x,y,w,h,r){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h)}
function sleeve(al,x,y,s){ // printed sleeve for albums with no cover found
  let h=0;for(const c of al[1]+al[0])h=(h*31+c.charCodeAt(0))>>>0;
  ctx.fillStyle=`hsl(${h%360} 55% 38%)`;ctx.fillRect(x,y,s,s);
  ctx.fillStyle=`hsl(${(h+40)%360} 70% 62%)`;ctx.beginPath();ctx.arc(x+s*.78,y+s*.22,s*.14,0,7);ctx.fill();
  ctx.fillStyle='#fff';const fs=Math.max(10,s*.11);ctx.font=`${fs}px "Archivo Black",sans-serif`;ctx.textBaseline='top';
  const words=al[1].split(/\s+/),lines=[];let ln='';
  for(const w of words){const t=ln?ln+' '+w:w;if(ctx.measureText(t).width>s*.84&&ln){lines.push(ln);ln=w}else ln=t}lines.push(ln);
  lines.slice(0,4).forEach((l,i)=>ctx.fillText(l,x+s*.08,y+s*.42+i*fs*1.1,s*.84));
  ctx.font=`600 ${Math.max(9,s*.075)}px Archivo,sans-serif`;ctx.globalAlpha=.85;ctx.fillText(al[0],x+s*.08,y+s*.86,s*.84);ctx.globalAlpha=1;
}
function tile(al,img,x,y,s,r){
  ctx.save();rr(x,y,s,s,r);ctx.clip();
  if(img)ctx.drawImage(img,x,y,s,s);else sleeve(al,x,y,s);
  ctx.restore();
}
function cap(W,H,text){
  if(!$('wlabel').checked||!text)return;
  const fs=Math.round(Math.min(W,H)*.055),pad=fs*1.3,band=fs*3.2;
  const g=ctx.createLinearGradient(0,H-band-pad*1.5,0,H);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.75)');
  ctx.fillStyle=g;ctx.fillRect(0,H-band-pad*1.5,W,band+pad*1.5);
  ctx.fillStyle='#fff';ctx.textBaseline='alphabetic';ctx.font=`${fs}px "Archivo Black",sans-serif`;
  ctx.fillText(text,pad,H-pad-fs*.9,W-pad*2);
  ctx.font=`800 ${Math.round(fs*.42)}px Archivo,sans-serif`;ctx.fillStyle='#ffd23f';
  ctx.fillText(`${fmt(D.total)} scrobbles · Scrobble Showdown`,pad,H-pad,W-pad*2);
}
async function draw(){
  const my=++drawQ;
  const [W,H]=size();if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  const list=albums();if(!list.length){$('wstat').textContent='No albums for this choice.';return}
  const k=Math.min(W,H)/1080,g=+$('wgap').value*k,cols=+$('wcols').value,R=$('wround').checked;
  const R0=rng(seed);
  const order=seed===1?list.slice():list.slice().sort(()=>R0()-.5);
  const slots=[]; // [albumIndex,x,y,s]
  if(lay==='grid'){
    const s=(W-g*(cols+1))/cols,rows=Math.ceil((H-g)/(s+g)),y0=(H-(rows*s+(rows-1)*g))/2;
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)slots.push([slots.length,g+c*(s+g),y0+r*(s+g),s]);
  }else if(lay==='mosaic'){
    const c=Math.max(3,cols),u=(W-g*(c+1))/c,rows=Math.ceil((H-g)/(u+g)),y0=(H-(rows*u+(rows-1)*g))/2,occ=[];
    const R1=rng(seed*7+3);
    for(let r=0;r<rows;r++)for(let q=0;q<c;q++){
      if(occ[r*c+q])continue;
      const big=q+1<c&&r+1<rows&&!occ[r*c+q+1]&&R1()<.3;
      const n=big?2:1;for(let a=0;a<n;a++)for(let b=0;b<n;b++)occ[(r+a)*c+q+b]=1;
      slots.push([slots.length,g+q*(u+g),y0+r*(u+g),u*n+g*(n-1),big]);
    }
    slots.sort((a,b)=>(b[4]?1:0)-(a[4]?1:0)).forEach((s,i)=>s[0]=i); // top albums get the big squares
  }
  const need=lay==='hero'?Math.min(6,order.length):Math.min(order.length,slots.length,80);
  const imgs=new Array(need).fill(null);let got=0;
  const paint=()=>{
    if(my!==drawQ)return;
    ctx.fillStyle='#141010';ctx.fillRect(0,0,W,H);
    if(lay==='hero')hero(W,H,order,imgs,k,R);
    else slots.forEach(([i,x,y,s])=>{const j=i%need;tile(order[j],imgs[j],x,y,s,R?s*.06:0)});
    cap(W,H,$('wtext').value.trim());
  };
  try{await document.fonts.load('64px "Archivo Black"');await document.fonts.load('800 20px Archivo')}catch(e){}
  paint();
  $('wstat').textContent=`Finding covers 0 of ${need}…`;
  let pending=false;
  await Promise.all(order.slice(0,need).map((al,i)=>cover(al).then(b=>{
    imgs[i]=b;got++;if(my!==drawQ)return;
    $('wstat').textContent=got<need?`Finding covers ${got} of ${need}…`:'';
    if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;paint()})}
  })));
  if(my===drawQ){paint();const miss=imgs.filter(x=>!x).length;$('wstat').textContent=miss?`${need-miss} of ${need} covers found. The rest are printed sleeves.`:`${W} × ${H}`}
}
function hero(W,H,list,imgs,k,R){
  const land=W>H,main=imgs[0];
  if(main){ctx.save();ctx.filter='blur(50px) brightness(.5)';const s=Math.max(W,H)*1.15;ctx.drawImage(main,(W-s)/2,(H-s)/2,s,s);ctx.restore()}
  else{ctx.fillStyle='#2a0709';ctx.fillRect(0,0,W,H)}
  const S=land?H*.62:W*.72,x=land?W*.08:(W-S)/2,y=land?(H-S)/2-H*.04:H*.17;
  ctx.save();ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=60*k;ctx.shadowOffsetY=24*k;ctx.fillStyle='#000';rr(x,y,S,S,R?S*.04:0);ctx.fill();ctx.restore();
  tile(list[0],main,x,y,S,R?S*.04:0);
  const tx=land?x+S+W*.05:x,ty=land?y:y+S+60*k,tw=land?W-tx-W*.06:S;
  ctx.fillStyle='#fff';ctx.textBaseline='top';
  ctx.font=`${Math.round(54*k)}px "Archivo Black",sans-serif`;ctx.fillText(list[0][1],tx,ty,tw);
  ctx.font=`600 ${Math.round(34*k)}px Archivo,sans-serif`;ctx.globalAlpha=.85;ctx.fillText(`${list[0][0]} · ${fmt(list[0][2])} plays`,tx,ty+70*k,tw);ctx.globalAlpha=1;
  const th=96*k;
  list.slice(1,imgs.length).forEach((al,i)=>{
    const yy=ty+150*k+i*(th+22*k);if(yy+th>H*.86)return;
    tile(al,imgs[i+1],tx,yy,th,R?th*.08:0);
    ctx.fillStyle='#fff';ctx.font=`800 ${Math.round(32*k)}px Archivo,sans-serif`;ctx.fillText(`${i+2}. ${al[1]}`,tx+th+24*k,yy+14*k,tw-th-24*k);
    ctx.font=`600 ${Math.round(26*k)}px Archivo,sans-serif`;ctx.globalAlpha=.8;ctx.fillText(`${al[0]} · ${fmt(al[2])} plays`,tx+th+24*k,yy+56*k,tw-th-24*k);ctx.globalAlpha=1;
  });
}

/* ---------- controls ---------- */
let t=0;const redraw=()=>{clearTimeout(t);t=setTimeout(draw,120)};
$('wsrc').addEventListener('change',()=>{if(!captionEdited)$('wtext').value=defCaption();seed=1;redraw()});
['wsize','wround','wlabel'].forEach(id=>$(id).addEventListener('change',redraw));
$('wcols').addEventListener('input',()=>{$('wcolsO').textContent=$('wcols').value;redraw()});
$('wgap').addEventListener('input',()=>{$('wgapO').textContent=$('wgap').value;redraw()});
$('wtext').addEventListener('input',()=>{captionEdited=true;redraw()});
$('wlay').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;lay=b.dataset.v;
  $('wlay').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));$('wcolsF').hidden=lay==='hero';redraw()});
$('wshuf').addEventListener('click',()=>{seed=(Math.random()*1e9)|0;redraw()});
const png=()=>new Promise(r=>cv.toBlob(r,'image/png'));
const fname=()=>`scrobble-wallpaper-${cv.width}x${cv.height}.png`;
$('wsave').addEventListener('click',async()=>{
  try{const b=await png();const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=fname();document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);$('wstat').textContent='Saved. Check your Downloads.'}
  catch(e){$('wstat').textContent='Could not save the picture on this browser.'}
});
try{if(navigator.canShare&&navigator.canShare({files:[new File([''],'x.png',{type:'image/png'})]}))$('wshare').hidden=false}catch(e){}
$('wshare').addEventListener('click',async()=>{
  try{const b=await png();await navigator.share({files:[new File([b],fname(),{type:'image/png'})],title:'My album wallpaper'})}catch(e){}
});

function setup(){if(!D)return;sources();captionEdited=false;$('wtext').value=defCaption();seed=1;if(opened)draw()}
addEventListener('scrobbles',e=>{D=e.detail;setup()});
addEventListener('view',e=>{if(e.detail==='wallpaper'&&!opened){opened=true;if(D)draw()}});
if(window.Scrobbles&&Scrobbles.get()){D=Scrobbles.get();setup()}
if(location.hash==='#wallpaper'){opened=true;if(D)draw()}
}
