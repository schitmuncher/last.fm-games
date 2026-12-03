/* Album art wallpaper maker: ten styles drawn onto a canvas at full wallpaper size */
{
const $=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('en-GB');
const cv=$('wc'),ctx=cv.getContext('2d');
let D=null,opened=false,lay='grid',ord='plays',cpos='bot',seed=1,captionEdited=false,drawQ=0;
const TAU=Math.PI*2;

/* ---------- sizes and sources ---------- */
const dpr=Math.min(window.devicePixelRatio||1,3);
const phone=[Math.round(screen.width*dpr),Math.round(screen.height*dpr)];
const SIZES=[
  ['phone',`This screen (${phone[0]} × ${phone[1]})`,phone],
  ['1080x2400','Phone 1080 × 2400',[1080,2400]],
  ['1440x3200','Phone, large 1440 × 3200',[1440,3200]],
  ['1920x1080','Desktop 1920 × 1080',[1920,1080]],
  ['2560x1440','Desktop 2560 × 1440',[2560,1440]],
  ['3840x2160','Desktop 4K 3840 × 2160',[3840,2160]],
  ['2048x2048','Square 2048 × 2048',[2048,2048]]];
$('wsize').innerHTML=SIZES.map(s=>`<option value="${s[0]}">${s[1]}</option>`).join('');
const size=()=>{const [w,h]=SIZES.find(s=>s[0]===$('wsize').value)[2];const k=Math.min(1,3840/Math.max(w,h));return [Math.round(w*k),Math.round(h*k)]};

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
  return v==='all'?`${who} most played albums`:v[0]==='y'?`${who} top albums of ${v.slice(1)}`:`${who} ${v.slice(1)}`;
}

/* ---------- covers: Cover Art Archive by album ID, then iTunes search ---------- */
const cache=new Map();
const norm=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
async function blob(url,ms=15000){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);
  try{const r=await fetch(url,{signal:c.signal});return r.ok?await r.blob():null}catch(e){return null}finally{clearTimeout(t)}
}
let itq=Promise.resolve();
function itunes(a,t,res){ // one request at a time, politely spaced
  const run=itq.then(async()=>{
    try{
      const r=await fetch(`https://itunes.apple.com/search?media=music&entity=album&limit=10&term=${encodeURIComponent(a+' '+t)}`);
      if(!r.ok)return null;const j=await r.json();const na=norm(a),nt=norm(t);
      const hits=(j.results||[]).filter(x=>{const xa=norm(x.artistName||'');return xa&&(xa.includes(na)||na.includes(xa))});
      const hit=hits.find(x=>norm(x.collectionName||'').startsWith(nt.slice(0,12)))||hits[0];
      return hit&&hit.artworkUrl100?await blob(hit.artworkUrl100.replace(/\/\d+x\d+bb\./,`/${res}x${res}bb.`)):null;
    }catch(e){return null}finally{await new Promise(r=>setTimeout(r,350))}
  });
  itq=run.catch(()=>{});return run;
}
let active=0;const waiting=[];
const slot=()=>active<6?(active++,Promise.resolve()):new Promise(r=>waiting.push(r));
const free=()=>{const n=waiting.shift();n?n():active--};
function cover(al,res){ // res 500 or 1200; a sharp copy also serves small tiles
  const k=al[0]+'\u0001'+al[1];
  if(res===500&&cache.has(k+'@1200'))return cache.get(k+'@1200');
  const key=k+'@'+res;
  if(!cache.has(key))cache.set(key,(async()=>{
    await slot();
    try{
      let b=null;
      if(al[3]){b=await blob(`https://coverartarchive.org/release/${al[3]}/front-${res}`);if(!b&&res===1200)b=await blob(`https://coverartarchive.org/release/${al[3]}/front-500`)}
      if(!b)b=await itunes(al[0],al[1],res===1200?1200:600);
      return b?await createImageBitmap(b).catch(()=>null):null;
    }finally{free()}
  })());
  return cache.get(key);
}

/* ---------- colour helpers ---------- */
const avgs=new WeakMap(),duos=new WeakMap();
const hue=al=>{let h=0;for(const c of al[1]+al[0])h=(h*31+c.charCodeAt(0))>>>0;return h%360};
function hsl2rgb(h,s,l){s/=100;l/=100;const f=n=>{const k=(n+h/30)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))))};return [f(0),f(8),f(4)]}
function avg(img,al){
  if(!img)return hsl2rgb(hue(al),55,38);
  if(avgs.has(img))return avgs.get(img);
  const c=document.createElement('canvas');c.width=c.height=12;const x=c.getContext('2d');x.drawImage(img,0,0,12,12);
  const d=x.getImageData(0,0,12,12).data;let r=0,g=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2]}
  const v=[r/144|0,g/144|0,b/144|0];avgs.set(img,v);return v;
}
const css=(c,a=1)=>`rgba(${c[0]},${c[1]},${c[2]},${a})`;
const lum=c=>(0.299*c[0]+0.587*c[1]+0.114*c[2])/255;
const hueOf=([r,g,b])=>{const L=lum([r,g,b]);r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;if(d<.06)return 400+L*100;const h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;return (h*60+360)%360};
const DUO={'duo-red':['#2a0709','#ff6b5e'],'duo-ocean':['#06162e','#5ee7df'],'duo-sunset':['#3a0ca3','#ffb703'],'duo-lime':['#0e2410','#c6f432'],'duo-pink':['#1b1b1b','#ff8fab']};
const FIL={pop:'saturate(1.6) contrast(1.15)',fade:'saturate(.55) contrast(.88) brightness(1.08)',mono:'grayscale(1) contrast(1.12)',sepia:'sepia(.85) contrast(1.05)'};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function duotone(img,name){
  let m=duos.get(img);if(!m){m={};duos.set(img,m)}
  if(m[name])return m[name];
  const s=Math.min(800,img.width),c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d');x.drawImage(img,0,0,s,s);
  const id=x.getImageData(0,0,s,s),d=id.data,[a,b]=DUO[name].map(hex);
  for(let i=0;i<d.length;i+=4){const l=(0.299*d[i]+0.587*d[i+1]+0.114*d[i+2])/255;d[i]=a[0]+(b[0]-a[0])*l;d[i+1]=a[1]+(b[1]-a[1])*l;d[i+2]=a[2]+(b[2]-a[2])*l}
  x.putImageData(id,0,0);return m[name]=c;
}

/* ---------- drawing primitives ---------- */
let E=null; // current draw environment
function rng(s){s=s>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
function rr(x,y,w,h,r){ctx.beginPath();if(ctx.roundRect&&r>0)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h)}
function sleeve(al,x,y,s){
  const h=hue(al);ctx.fillStyle=`hsl(${h} 55% 38%)`;ctx.fillRect(x,y,s,s);
  ctx.fillStyle=`hsl(${(h+40)%360} 70% 62%)`;ctx.beginPath();ctx.arc(x+s*.78,y+s*.22,s*.14,0,TAU);ctx.fill();
  ctx.fillStyle='#fff';const fs=Math.max(8,s*.11);ctx.font=`${fs}px "Archivo Black",sans-serif`;ctx.textBaseline='top';
  const lines=[];let ln='';for(const w of al[1].split(/\s+/)){const t=ln?ln+' '+w:w;if(ctx.measureText(t).width>s*.84&&ln){lines.push(ln);ln=w}else ln=t}lines.push(ln);
  lines.slice(0,4).forEach((l,i)=>ctx.fillText(l,x+s*.08,y+s*.42+i*fs*1.1,s*.84));
  ctx.font=`600 ${Math.max(7,s*.075)}px Archivo,sans-serif`;ctx.globalAlpha=.85;ctx.fillText(al[0],x+s*.08,y+s*.86,s*.84);ctx.globalAlpha=1;
}
function art(i,x,y,s){ // album i's cover (filtered) or its sleeve, in a square
  const al=E.list[i],img=E.imgs[i],f=E.o.filter;
  if(f.startsWith('duo-')&&img){ctx.drawImage(duotone(img,f),x,y,s,s);return}
  if(FIL[f])ctx.filter=FIL[f];
  if(img)ctx.drawImage(img,x,y,s,s);else sleeve(al,x,y,s);
  ctx.filter='none';
}
function tile(i,x,y,s,r){ctx.save();rr(x,y,s,s,r);ctx.clip();art(i,x,y,s);ctx.restore()}
function shadow(b,oy){ctx.shadowColor='rgba(0,0,0,.5)';ctx.shadowBlur=b;ctx.shadowOffsetY=oy}
function badge(i,x,y,s){
  const al=E.list[i],fs=Math.max(10,s*.085),t=`#${i+1} · ${fmt(al[2])}`;
  ctx.font=`800 ${fs}px Archivo,sans-serif`;const w=ctx.measureText(t).width+fs;
  ctx.fillStyle='rgba(0,0,0,.72)';rr(x+fs*.5,y+s-fs*2.1,w,fs*1.6,fs*.8);ctx.fill();
  ctx.fillStyle='#fff';ctx.textBaseline='middle';ctx.fillText(t,x+fs,y+s-fs*1.3);
}
function bgColour(){const o=E.o;return o.bg==='light'?[244,239,233]:o.bg==='red'?[208,20,27]:o.bg==='custom'?hex(o.bgc):o.bg==='auto'?avg(E.imgs[0],E.list[0]).map(v=>v*.35|0):[20,16,16]}
function background(){
  const {W,H,o}=E;
  if(o.bg==='cover'&&E.imgs[0]){ctx.fillStyle='#141010';ctx.fillRect(0,0,W,H);ctx.save();ctx.filter='blur(60px) brightness(.5) saturate(1.2)';const s=Math.max(W,H)*1.2;ctx.drawImage(E.imgs[0],(W-s)/2,(H-s)/2,s,s);ctx.restore();return}
  if(o.bg==='auto'){const a=avg(E.imgs[0],E.list[0]),b=avg(E.imgs[1]||E.imgs[0],E.list[1]||E.list[0]);const g=ctx.createLinearGradient(0,0,W*.4,H);g.addColorStop(0,css(a.map(v=>v*.45|0)));g.addColorStop(1,css(b.map(v=>v*.25|0)));ctx.fillStyle=g;ctx.fillRect(0,0,W,H);return}
  ctx.fillStyle=css(bgColour());ctx.fillRect(0,0,W,H);
}
function finish(){
  const {W,H,o,k}=E;
  if(o.vig){const g=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.3,W/2,H/2,Math.hypot(W,H)*.6);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.6)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}
  if(o.grain){const p=document.createElement('canvas');p.width=p.height=160;const x=p.getContext('2d'),id=x.createImageData(160,160),R=rng(7);
    for(let i=0;i<id.data.length;i+=4){const v=R()*255;id.data[i]=id.data[i+1]=id.data[i+2]=v;id.data[i+3]=26}x.putImageData(id,0,0);
    ctx.save();const sc=Math.max(1,k*1.4);ctx.scale(sc,sc);ctx.fillStyle=ctx.createPattern(p,'repeat');ctx.fillRect(0,0,W/sc,H/sc);ctx.restore()}
  if(o.clock){const c=bgColour(),h=H*(H>W?.3:.34),g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,css(c,.96));g.addColorStop(.65,css(c,.8));g.addColorStop(1,css(c,0));ctx.fillStyle=g;ctx.fillRect(0,0,W,h)}
  caption();
}
function caption(){
  const {W,H,o}=E;if(!o.cap||!o.text)return;
  const fs=Math.round(Math.min(W,H)*(cpos==='mid'?.075:.055)),pad=fs*1.2,sub=o.sub?`${fmt(D.total)} scrobbles · ${D.user}`:'';
  ctx.textBaseline='alphabetic';
  if(cpos==='mid'){
    const bh=fs*(sub?2.6:1.9),y=(H-bh)/2;ctx.fillStyle='rgba(0,0,0,.62)';ctx.fillRect(0,y,W,bh);
    ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font=`${fs}px "Archivo Black",sans-serif`;ctx.fillText(o.text,W/2,y+fs*1.25,W-pad*2);
    if(sub){ctx.font=`800 ${Math.round(fs*.36)}px Archivo,sans-serif`;ctx.fillStyle='#ffd23f';ctx.fillText(sub,W/2,y+fs*2.05,W-pad*2)}
    ctx.textAlign='left';return;
  }
  const band=fs*3.4,top=cpos==='top',y0=top?(o.clock?H*(H>W?.27:.3):0):H-band-pad;
  if(!(top&&o.clock)){const g=ctx.createLinearGradient(0,top?0:y0-pad,0,top?band+pad*2:H);
    g.addColorStop(top?1:0,'rgba(0,0,0,0)');g.addColorStop(top?0:1,'rgba(0,0,0,.72)');ctx.fillStyle=g;ctx.fillRect(0,top?0:y0-pad,W,band+pad*2)}
  const base=top?y0+pad+fs:H-pad-(sub?fs*.9:0);
  ctx.fillStyle='#fff';ctx.font=`${fs}px "Archivo Black",sans-serif`;ctx.fillText(o.text,pad,base,W-pad*2);
  if(sub){ctx.font=`800 ${Math.round(fs*.42)}px Archivo,sans-serif`;ctx.fillStyle='#ffd23f';ctx.fillText(sub,pad,base+fs*.9,W-pad*2)}
}
function withTilt(f){
  const {W,H,o}=E;
  if(!o.tilt)return f();
  ctx.save();ctx.translate(W/2,H/2);ctx.rotate(o.tilt*Math.PI/180);f();ctx.restore();
}
const near=(a,b)=>Math.hypot(a[1]+a[3]/2,a[2]+a[3]/2)-Math.hypot(b[1]+b[3]/2,b[2]+b[3]/2);
function area(){const {W,H,o}=E;if(!o.tilt)return [W,H,0,0];const d=Math.hypot(W,H);return [d,d,-d/2,-d/2]}

/* ---------- layouts: plan() decides positions and how many covers; paint() draws ---------- */
const BIG=460; // tiles larger than this get 1200px covers
const L={
grid:{plan(){const {W,k,o}=E,g=o.gap*k,c=o.cols,s=(W-g*(c+1))/c,sl=[],[tw,th,ox,oy]=area();
    const cols=Math.ceil((tw-g)/(s+g)),rows=Math.ceil((th-g)/(s+g)),x0=ox+(tw-(cols*s+(cols-1)*g))/2,y0=oy+(th-(rows*s+(rows-1)*g))/2;
    for(let r=0;r<rows;r++)for(let q=0;q<cols;q++)sl.push([0,x0+q*(s+g),y0+r*(s+g),s]);
    if(o.tilt)sl.sort(near);sl.forEach((v,i)=>v[0]=i);
    return {sl,need:Math.min(o.count,sl.length),res:()=>s>BIG?1200:500}},
  paint(p){withTilt(()=>p.sl.forEach(([i,x,y,s])=>{const j=E.ix(i%p.need);tile(j,x,y,s,E.o.round?s*.06:0);if(E.o.badge)badge(j,x,y,s)}))}},
mosaic:{plan(){const {W,k,o}=E,g=o.gap*k,c=Math.max(3,o.cols),u=(W-g*(c+1))/c,R=rng(seed*7+3),sl=[],occ=[],[tw,th,ox,oy]=area();
    const cols=Math.ceil((tw-g)/(u+g)),rows=Math.ceil((th-g)/(u+g)),x0=ox+(tw-(cols*u+(cols-1)*g))/2,y0=oy+(th-(rows*u+(rows-1)*g))/2;
    const fits=(q,r,m)=>{for(let a=0;a<m;a++)for(let b=0;b<m;b++)if(q+b>=cols||r+a>=rows||occ[(r+a)*cols+q+b])return false;return true};
    for(let r=0;r<rows;r++)for(let q=0;q<cols;q++){
      if(occ[r*cols+q])continue;
      let n=1;const x=R();if(x<.08&&fits(q,r,3))n=3;else if(x<.32&&fits(q,r,2))n=2;
      for(let a=0;a<n;a++)for(let b=0;b<n;b++)occ[(r+a)*cols+q+b]=1;
      sl.push([0,x0+q*(u+g),y0+r*(u+g),u*n+g*(n-1),n]);
    }
    sl.sort((a,b)=>b[4]-a[4]||near(a,b));sl.forEach((v,i)=>v[0]=i);
    return {sl,need:Math.min(o.count,sl.length),res:i=>(sl[i]&&sl[i][3]>BIG)?1200:500}},
  paint(p){withTilt(()=>p.sl.forEach(([i,x,y,s])=>{const j=E.ix(i%p.need);tile(j,x,y,s,E.o.round?s*.05:0);if(E.o.badge)badge(j,x,y,s)}))}},
photo:{plan(){const {W,H,o}=E,across=8+o.cols*5,cell=W/across,down=Math.ceil(H/cell);
    return {across,down,cell,need:Math.min(Math.max(o.count,12),E.list.length),res:i=>i===0?1200:500}},
  paint(p){const {W,H,o}=E,t=E.imgs[0];
    if(!t){background();ctx.fillStyle='#fff';ctx.font=`800 ${W*.04}px Archivo,sans-serif`;ctx.textAlign='center';ctx.fillText('Waiting for your #1 cover…',W/2,H/2);ctx.textAlign='left';return}
    const c=document.createElement('canvas');c.width=p.across;c.height=p.down;const x=c.getContext('2d'),sc=Math.max(p.across,p.down);
    x.drawImage(t,(p.across-sc)/2,(p.down-sc)/2,sc,sc);const px=x.getImageData(0,0,p.across,p.down).data;
    const pool=[];for(let i=0;i<p.need;i++)if(E.imgs[i]||pool.length<6)pool.push([i,avg(E.imgs[i],E.list[i])]);
    const R=rng(seed*13+5),tint=o.tint/100;
    for(let r=0;r<p.down;r++)for(let q=0;q<p.across;q++){
      const k=(r*p.across+q)*4,col=[px[k],px[k+1],px[k+2]];
      const best=pool.map(([i,a])=>[i,(a[0]-col[0])**2+(a[1]-col[1])**2+(a[2]-col[2])**2]).sort((a,b)=>a[1]-b[1]);
      const pick=best[Math.floor(R()*Math.min(3,best.length))][0],xx=q*p.cell,yy=r*p.cell;
      art(pick,xx,yy,p.cell+.5);ctx.fillStyle=css(col,tint);ctx.fillRect(xx,yy,p.cell+.5,p.cell+.5);
    }}},
galaxy:{plan(){const {W,H,o}=E,n=Math.min(o.count,E.list.length),maxR=Math.hypot(W,H)*.5,c=maxR/Math.sqrt(n+2),s0=c*3.1,pts=[];
    for(let i=0;i<n;i++){const th=i*2.39996+seed%7,r=i?c*Math.sqrt(i+.6)+s0*.3:0,s=i?c*1.75*(1-.5*i/n):s0;pts.push([i,W/2+r*Math.cos(th),H/2+r*Math.sin(th),s,th])}
    return {pts,need:n,res:i=>pts[i]&&pts[i][3]>BIG?1200:500}},
  paint(p){const k=E.k;
    for(let j=p.pts.length-1;j>=0;j--){const [i,x,y,s,th]=p.pts[j],r=E.o.round?s*.05:0;
      ctx.save();ctx.translate(x,y);ctx.rotate(i?th+Math.PI/2:0);shadow(30*k,12*k);ctx.fillStyle='#000';rr(-s/2,-s/2,s,s,r);ctx.fill();ctx.shadowColor='transparent';
      tile(E.ix(i),-s/2,-s/2,s,r);ctx.restore()}}},
pile:{plan(){const {W,H,o}=E,n=Math.min(o.count,E.list.length),pc=Math.max(1,Math.round(Math.sqrt(n*W/H))),rows=Math.ceil(n/pc),cw=W/pc,ch=H/rows,P=Math.min(cw,ch)*1.3,R=rng(seed*3+1);
    const cells=[];for(let r=0;r<rows;r++)for(let q=0;q<pc;q++)cells.push([q,r]);
    const sh=cells.map(c=>[R(),c]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]);
    const pts=Array.from({length:n},(_,i)=>{const [q,r]=sh[i%sh.length];return [i,(q+.5+(R()-.5)*.5)*cw,(r+.5+(R()-.5)*.5)*ch,(R()-.5)*.45]});
    return {pts,P,need:n,res:()=>P*.88>BIG?1200:500}},
  paint(p){const {k}=E,P=p.P,b=P*.06,fh=P*1.2;
    for(let j=p.pts.length-1;j>=0;j--){const [i,x,y,rot]=p.pts[j],al=E.list[E.ix(i)];
      ctx.save();ctx.translate(x,y);ctx.rotate(rot);shadow(24*k,10*k);ctx.fillStyle='#fbf8f2';ctx.fillRect(-P/2,-fh/2,P,fh);ctx.shadowColor='transparent';
      art(E.ix(i),-P/2+b,-fh/2+b,P-b*2);
      ctx.fillStyle='#222';ctx.font=`${P*.075}px "Permanent Marker",cursive`;ctx.textBaseline='middle';ctx.textAlign='center';
      ctx.fillText(al[1],0,fh/2-(fh-P)/2-b*.2,P-b*2);ctx.textAlign='left';ctx.restore()}}},
crate:{plan(){const {W,H,o}=E,c=Math.max(2,Math.min(6,o.cols)),pad=W*.05,s=(W-pad*2)/(c+.45)*.98,gapx=c>1?(W-pad*2-s*1.4)/(c-1):0,rowH=s*1.18,rows=Math.ceil(H/rowH)+1,y0=(H-rows*rowH)/2,sl=[];
    for(let r=0;r<rows;r++)for(let q=0;q<c;q++)sl.push([sl.length,pad+q*gapx,y0+r*rowH+s*.06,s]);
    return {sl,rowH,y0,rows,need:Math.min(o.count,sl.length),res:()=>s>BIG?1200:500}},
  paint(p){const {W,k}=E;
    for(let r=0;r<p.rows;r++){const y=p.y0+(r+1)*p.rowH-p.rowH*.06;const g=ctx.createLinearGradient(0,y,0,y+p.rowH*.07);g.addColorStop(0,'#8a5a34');g.addColorStop(1,'#4a2c16');ctx.fillStyle=g;ctx.fillRect(0,y,W,p.rowH*.07)}
    p.sl.forEach(([i,x,y,s])=>{const j=E.ix(i%p.need),c=avg(E.imgs[j],E.list[j]),cx=x+s*.5+s*.38,cy=y+s/2,R=s*.48;
      ctx.save();shadow(20*k,8*k);ctx.fillStyle='#111';ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.fill();ctx.restore();
      ctx.strokeStyle='rgba(255,255,255,.07)';ctx.lineWidth=Math.max(1,s*.004);for(let q=.45;q<.98;q+=.07){ctx.beginPath();ctx.arc(cx,cy,R*q,0,TAU);ctx.stroke()}
      ctx.fillStyle=css(c);ctx.beginPath();ctx.arc(cx,cy,R*.33,0,TAU);ctx.fill();ctx.fillStyle='#111';ctx.beginPath();ctx.arc(cx,cy,R*.04,0,TAU);ctx.fill();
      ctx.save();shadow(26*k,10*k);ctx.fillStyle='#000';rr(x,y,s,s,E.o.round?s*.03:0);ctx.fill();ctx.restore();
      tile(j,x,y,s,E.o.round?s*.03:0)})}},
disc:{plan(){const {W,H,o}=E,n=Math.min(o.count,E.list.length),cx=W/2,cy=H>W?H*.42:H/2,R=Math.min(W,H)*.36,pts=[],far=Math.hypot(W,H);let i=1,ring=0;
    while(i<n){const rr2=R*1.22+ring*R*.42,ts=R*.36*Math.pow(.93,ring),m=Math.floor(TAU*rr2/(ts*1.12));if(rr2-ts>far*.6)break;
      for(let q=0;q<m&&i<n;q++,i++){const a=q/m*TAU+ring*.37-Math.PI/2;pts.push([i,cx+rr2*Math.cos(a),cy+rr2*Math.sin(a),ts,a])}ring++}
    return {cx,cy,R,pts,need:Math.min(n,pts.length+1),res:j=>j===0?1200:(R*.36>BIG?1200:500)}},
  paint(p){const {k}=E,{cx,cy,R}=p;
    for(let j=p.pts.length-1;j>=0;j--){const [i,x,y,s,a]=p.pts[j],r=E.o.round?s*.06:0;ctx.save();ctx.translate(x,y);ctx.rotate(a+Math.PI/2);shadow(18*k,6*k);ctx.fillStyle='#000';rr(-s/2,-s/2,s,s,r);ctx.fill();ctx.shadowColor='transparent';tile(E.ix(i),-s/2,-s/2,s,r);ctx.restore()}
    ctx.save();shadow(60*k,24*k);ctx.fillStyle='#1c1c1e';rr(cx-R*1.08,cy-R*1.08,R*2.16,R*2.16,R*.08);ctx.fill();ctx.restore();
    ctx.fillStyle='#0d0d0d';ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.06)';ctx.lineWidth=Math.max(1,R*.003);for(let q=.46;q<.99;q+=.022){ctx.beginPath();ctx.arc(cx,cy,R*q,0,TAU);ctx.stroke()}
    if(ctx.createConicGradient){const sh=ctx.createConicGradient(-.6,cx,cy);[[0,0],[.08,.13],[.16,0],[.5,0],[.58,.1],[.66,0],[1,0]].forEach(([s,a])=>sh.addColorStop(s,`rgba(255,255,255,${a})`));ctx.fillStyle=sh;ctx.beginPath();ctx.arc(cx,cy,R,0,TAU);ctx.fill()}
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,R*.42,0,TAU);ctx.clip();art(E.ix(0),cx-R*.42,cy-R*.42,R*.84);ctx.restore();
    ctx.fillStyle='#ddd';ctx.beginPath();ctx.arc(cx,cy,R*.025,0,TAU);ctx.fill();
    const ax=cx+R*.98,ay=cy-R*.92;ctx.save();shadow(20*k,8*k);ctx.strokeStyle='#cfcfd4';ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=R*.035;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(cx+R*.62,cy+R*.25);ctx.lineTo(cx+R*.5,cy+R*.33);ctx.stroke();
    ctx.fillStyle='#9a9aa0';ctx.beginPath();ctx.arc(ax,ay,R*.08,0,TAU);ctx.fill();ctx.restore()}},
shelf:{plan(){const {W,H,o}=E,n=Math.min(o.count,E.list.length),mx=E.list[0][2],pad=W*.05,u=E.list.slice(0,n).map(a=>.6+.8*Math.sqrt(a[2]/mx)),sum=u.reduce((a,b)=>a+b,0);
    let best=null;for(let R=2;R<=14;R++){const base=(W-pad*2)*R/sum/1.04,rowH=H*.9/R,sc=Math.abs(rowH*.85/base-6.5);if(!best||sc<best.sc)best={base,rowH,sc}}
    const Rn=rng(seed*5+2),sp=[];let x=pad,row=0;
    for(let i=0;i<n;i++){const w=u[i]*best.base;if(x+w>W-pad+1){row++;x=pad}sp.push([i,x,row,w,.78+Rn()*.18]);x+=w*1.04}
    const rowH=Math.min(best.rowH,H*.9/(row+1));return {sp,rows:row+1,rowH,top:(H-(row+1)*rowH)/2,need:n,res:()=>500}},
  paint(p){const {W,k}=E;
    for(let r=0;r<p.rows;r++){const y=p.top+(r+1)*p.rowH;ctx.fillStyle='#5b3a21';ctx.fillRect(0,y-p.rowH*.05,W,p.rowH*.05);ctx.fillStyle='rgba(0,0,0,.25)';ctx.fillRect(0,y,W,p.rowH*.02)}
    p.sp.forEach(([i,x,row,w,hf])=>{const j=E.ix(i),al=E.list[j],c=avg(E.imgs[j],al),h=p.rowH*.85*hf,y=p.top+(row+1)*p.rowH-p.rowH*.05-h;
      ctx.save();shadow(10*k,2*k);ctx.fillStyle=css(c);ctx.fillRect(x,y,w,h);ctx.restore();
      const g=ctx.createLinearGradient(x,0,x+w,0);g.addColorStop(0,'rgba(255,255,255,.18)');g.addColorStop(.3,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,0,.28)');ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
      tile(j,x+w*.1,y+w*.1,w*.8,0);
      ctx.save();ctx.translate(x+w/2,y+h-w*.2);ctx.rotate(-Math.PI/2);ctx.fillStyle=lum(c)>.55?'#141010':'#fff';ctx.textBaseline='middle';
      const fs=Math.min(w*.4,p.rowH*.07);ctx.font=`${fs}px "Archivo Black",sans-serif`;ctx.fillText(al[1],0,-fs*.15,h-w*1.3);
      ctx.globalAlpha=.75;ctx.font=`700 ${fs*.55}px Archivo,sans-serif`;ctx.fillText(al[0],0,fs*.62,h-w*1.3);ctx.restore()})}},
hero:{plan(){return {need:Math.min(6,E.list.length),res:i=>i===0?1200:500}},
  paint(p){const {W,H,k,o}=E,land=W>H,S=land?H*.62:W*.72,x=land?W*.08:(W-S)/2,y=land?(H-S)/2-H*.04:H*.17,R=o.round?S*.04:0;
    ctx.save();shadow(60*k,24*k);ctx.fillStyle='#000';rr(x,y,S,S,R);ctx.fill();ctx.restore();tile(E.ix(0),x,y,S,R);
    const tx=land?x+S+W*.05:x,ty=land?y:y+S+60*k,tw=land?W-tx-W*.06:S,a0=E.list[E.ix(0)];
    ctx.fillStyle='#fff';ctx.textBaseline='top';ctx.font=`${Math.round(54*k)}px "Archivo Black",sans-serif`;ctx.fillText(a0[1],tx,ty,tw);
    ctx.font=`600 ${Math.round(34*k)}px Archivo,sans-serif`;ctx.globalAlpha=.85;ctx.fillText(`${a0[0]} · ${fmt(a0[2])} plays`,tx,ty+70*k,tw);ctx.globalAlpha=1;
    const th=96*k;for(let i=1;i<p.need;i++){const yy=ty+150*k+(i-1)*(th+22*k);if(yy+th>H*.86)break;const j=E.ix(i),al=E.list[j];
      tile(j,tx,yy,th,o.round?th*.08:0);ctx.fillStyle='#fff';ctx.font=`800 ${Math.round(32*k)}px Archivo,sans-serif`;ctx.fillText(`${i+1}. ${al[1]}`,tx+th+24*k,yy+14*k,tw-th-24*k);
      ctx.font=`600 ${Math.round(26*k)}px Archivo,sans-serif`;ctx.globalAlpha=.8;ctx.fillText(`${al[0]} · ${fmt(al[2])} plays`,tx+th+24*k,yy+56*k,tw-th-24*k);ctx.globalAlpha=1}}},
code:{plan(){return {need:Math.min(E.o.count,E.list.length),res:()=>500}},
  paint(p){const {W,H}=E,tot=E.list.slice(0,p.need).reduce((a,b)=>a+b[2],0);let x=0;
    for(let i=0;i<p.need;i++){const j=E.ix(i),w=E.list[j][2]/tot*W;ctx.fillStyle=css(avg(E.imgs[j],E.list[j]));ctx.fillRect(x,0,w+1,H);x+=w}
    const s=Math.min(W,H)*.2,y=H*.5-s/2;ctx.fillStyle='rgba(0,0,0,.25)';ctx.fillRect(0,y-s*.15,W,s*1.3);
    const n=Math.min(p.need,Math.floor(W/(s*1.08)));for(let i=0;i<n;i++)tile(E.ix(i),(W-n*s*1.08+s*.08)/2+i*s*1.08,y,s,0)}},
};

/* ---------- the draw loop ---------- */
function opts(){return {count:+$('wcount').value,filter:$('wfilt').value,bg:$('wbg').value,bgc:$('wbgc').value,cols:+$('wcols').value,gap:+$('wgap').value,tilt:+$('wtilt').value,tint:+$('wtint').value,
  round:$('wround').checked,badge:$('wbadge').checked,clock:$('wclock').checked,vig:$('wvig').checked,grain:$('wgrain').checked,cap:$('wlabel').checked,text:$('wtext').value.trim(),sub:$('wsubl').checked}}
async function draw(){
  const my=++drawQ;
  const [W,H]=size();if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  let list=albums();if(!list.length){$('wstat').textContent='No albums for this choice.';return}
  if(ord==='shuffle'){const R=rng(seed*11+9);list=list.map(a=>[R(),a]).sort((a,b)=>a[0]-b[0]).map(a=>a[1])}
  const env={W,H,k:Math.min(W,H)/1080,o:opts(),list,imgs:[],ix:i=>i};E=env;
  const L0=L[lay],plan=L0.plan(),need=Math.min(plan.need,list.length);plan.need=need;
  env.imgs=new Array(need).fill(null);
  const paint=()=>{if(my!==drawQ)return;E=env;
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    if(ord==='colour'){const h=env.imgs.map((m,i)=>[i,hueOf(avg(m,env.list[i]))]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);env.ix=i=>h[i]??i}else env.ix=i=>i;
    background();L0.paint(plan);finish()};
  try{await Promise.all([document.fonts.load('64px "Archivo Black"'),document.fonts.load('800 20px Archivo'),document.fonts.load('40px "Permanent Marker"')])}catch(e){}
  paint();
  let got=0,last=0,timerP=0;
  $('wstat').textContent=`Finding covers 0 of ${need}…`;
  await Promise.all(list.slice(0,need).map((al,i)=>cover(al,plan.res(i)).then(b=>{
    env.imgs[i]=b;got++;if(my!==drawQ)return;
    $('wstat').textContent=got<need?`Finding covers ${got} of ${need}…`:'';
    const now=performance.now(),gapMs=lay==='photo'?900:220;
    if(now-last>gapMs){last=now;requestAnimationFrame(paint)}else if(!timerP)timerP=setTimeout(()=>{timerP=0;last=performance.now();paint()},gapMs);
  })));
  clearTimeout(timerP);
  if(my===drawQ){paint();const miss=env.imgs.filter(x=>!x).length;$('wstat').textContent=(miss?`${need-miss} of ${need} covers found, the rest are printed sleeves. `:'')+`${W} × ${H}`}
}

/* ---------- controls ---------- */
let t=0;const redraw=()=>{clearTimeout(t);t=setTimeout(draw,150)};
function showFor(){document.querySelectorAll('[data-for]').forEach(el=>el.hidden=!el.dataset.for.split(' ').includes(lay));
  $('wcolsL').firstChild.textContent=lay==='photo'?'Detail: ':'Columns: '}
function seg(id,set){$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$(id).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));set(b.dataset.v);redraw()})}
seg('wlay',v=>{lay=v;showFor()});seg('word',v=>{ord=v;seed=(Math.random()*1e9)|0});seg('wcpos',v=>cpos=v);
$('wsrc').addEventListener('change',()=>{if(!captionEdited)$('wtext').value=defCaption();redraw()});
['wsize','wround','wlabel','wbadge','wclock','wvig','wgrain','wsubl','wfilt','wbgc'].forEach(id=>$(id).addEventListener('change',redraw));
$('wbg').addEventListener('change',()=>{$('wbgc').hidden=$('wbg').value!=='custom';redraw()});
[['wcols',v=>v],['wgap',v=>v],['wtilt',v=>v+'°'],['wtint',v=>v+'%'],['wcount',v=>v]].forEach(([id,f])=>$(id).addEventListener('input',()=>{$(id+'O').textContent=f($(id).value);redraw()}));
$('wtext').addEventListener('input',()=>{captionEdited=true;redraw()});
$('wshuf').addEventListener('click',()=>{seed=(Math.random()*1e9)|0;redraw()});
const pickBtn=(id,v)=>{$(id).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===v))};
const setR=(id,v,f=x=>x)=>{$(id).value=v;$(id+'O').textContent=f(v)};
$('wrand').addEventListener('click',()=>{
  const R=Math.random,any=a=>a[Math.floor(R()*a.length)];
  lay=any(Object.keys(L));pickBtn('wlay',lay);showFor();
  $('wlay').querySelector(`[data-v="${lay}"]`).scrollIntoView({inline:'nearest',block:'nearest'});
  $('wfilt').value=R()<.45?'none':any(['pop','fade','mono','sepia','duo-red','duo-ocean','duo-sunset','duo-lime','duo-pink']);
  $('wbg').value=any(['dark','auto','cover','red','dark']);$('wbgc').hidden=true;
  setR('wcols',2+Math.floor(R()*5));setR('wgap',any([0,6,12,24]));setR('wtilt',R()<.3?any([-20,-12,12,20]):0,v=>v+'°');
  ord=R()<.25?'colour':R()<.3?'shuffle':'plays';pickBtn('word',ord);
  $('wvig').checked=R()<.4;$('wgrain').checked=R()<.3;$('wround').checked=R()<.7;
  seed=(R()*1e9)|0;draw();
});
const png=()=>new Promise(r=>cv.toBlob(r,'image/png'));
const fname=()=>`scrobble-wallpaper-${lay}-${cv.width}x${cv.height}.png`;
$('wsave').addEventListener('click',async()=>{
  try{const b=await png();const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=fname();document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);$('wstat').textContent='Saved. Check your Downloads.'}
  catch(e){$('wstat').textContent='Could not save the picture on this browser.'}
});
try{if(navigator.canShare&&navigator.canShare({files:[new File([''],'x.png',{type:'image/png'})]}))$('wshare').hidden=false}catch(e){}
$('wshop').addEventListener('click',async()=>{
  try{const b=await new Promise(r=>cv.toBlob(r,'image/jpeg',.88));const db=await new Promise((res,rej)=>{const q=indexedDB.open('scrobble-showdown',1);q.onupgradeneeded=()=>q.result.createObjectStore('posters',{autoIncrement:true});q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
    await new Promise(r=>{const t=db.transaction('posters','readwrite');t.objectStore('posters').add(b);t.oncomplete=r});$('wstat').textContent='Hung on the record shop wall. Open the Shop tab to see it.'}
  catch(e){$('wstat').textContent='Could not save it for the shop on this browser.'}
});
$('wshare').addEventListener('click',async()=>{try{const b=await png();await navigator.share({files:[new File([b],fname(),{type:'image/png'})],title:'My album wallpaper'})}catch(e){}});

showFor();
function setup(){if(!D)return;sources();captionEdited=false;$('wtext').value=defCaption();if(opened)draw()}
addEventListener('scrobbles',e=>{D=e.detail;setup()});
addEventListener('view',e=>{if(e.detail==='wallpaper'&&!opened){opened=true;if(D)draw()}});
if(window.Scrobbles&&Scrobbles.get()){D=Scrobbles.get();setup()}
if(location.hash==='#wallpaper'){opened=true;if(D)draw()}
}
