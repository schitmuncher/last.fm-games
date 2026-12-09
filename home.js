/* Scrobble Records: HOME MODE, your bedroom (rebuilt from photos of Sam’s old room)
   A room "across town" (x 14 to 19.5, z -7.5 to -2.5) you reach from the shop. It has:
   - a record wall showing every record you've bought from the staff box (pick them up like in the shop)
   - your own record player (records play here just like in the listening room)
   - a CRT telly with a games console: Scrobble Showdown '96, a higher-or-lower game about your plays
   - poster frames you can change by tapping them
   - upgrades from the catalogue pinboard, paid for with wages and tips from work.js
   Visuals are simple boxes and canvas textures on purpose, ready to be restyled. */
import { C, save, money, addCash, listeners, hallOfFame, MILESTONES, sleep } from './work.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let A, THREE, cones = null, hof = null, hofT = 0;
const X0 = 14, X1 = 19.5, Z0 = -7.5, Z1 = -2.5, HH = 2.6;
const ARRIVE = [16.75, -3.3];

/* ---------------------------------------------------------------
   CATALOGUE
   --------------------------------------------------------------- */
const CATS = ['Lighting & atmosphere', 'Furniture & comfort'];
const ITEMS = [
  { id: 'stars', name: 'Glow-in-the-dark stars', price: 15, cat: 0, ico: '✨', desc: 'Glowing stars all over the ceiling' },
  { id: 'lava', name: 'Lava lamp', price: 25, cat: 0, ico: '🫧', desc: 'A pink lava lamp on the sideboard' },
  { id: 'fairy', name: 'Fairy lights', price: 35, cat: 0, ico: '💡', desc: 'Warm string lights round the room' },
  { id: 'disco', name: 'Disco ball', price: 60, cat: 0, ico: '🪩', desc: 'A spinning mirror ball with coloured light' },
  { id: 'neon', name: 'Neon name sign', price: 90, cat: 0, ico: '🔆', desc: 'Your name in neon over the bed' },
  { id: 'rug', name: 'Retro rug', price: 30, cat: 1, ico: '🟣', desc: 'A big round retro rug' },
  { id: 'bean', name: 'Bean bag', price: 40, cat: 1, ico: '🛋', desc: 'A squashy bean bag by the telly' },
  { id: 'fish', name: 'Fish tank', price: 120, cat: 1, ico: '🐠', desc: 'A glowing fish tank in the corner' },
  { id: 'hifi', name: 'Big hi-fi speakers', price: 150, cat: 1, ico: '🔊', desc: 'Floor-standing speakers that pulse with your records' },
];
const WALLS = [
  { name: 'My old room (black & white)', price: 0 },
  { name: 'Sage pinstripe', price: 10 },
  { name: 'Bubblegum stripes', price: 20 },
  { name: 'Outer space', price: 20 },
  { name: 'Grunge flannel', price: 20 },
];
const owned = id => !!C.items[id];

/* ---------------------------------------------------------------
   HELPERS
   --------------------------------------------------------------- */
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .75, ...o });
const glowM = c => new THREE.MeshBasicMaterial({ color: c });
function bx(w, h, d, m, x, y, z, parent) { return A.box(w, h, d, m, x, y, z, parent || A.scene) }
function plane(w, h, m, x, y, z, ry = 0, rx = 0) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); A.scene.add(p); return p }
function rowsOf(x, t, w) { const out = []; let ln = ''; for (const wd of t.split(/\s+/)) { const tt = ln ? ln + ' ' + wd : wd; if (x.measureText(tt).width > w && ln) { out.push(ln); ln = wd } else ln = tt } out.push(ln); return out }

function wallTex(i) {
  i = Math.max(0, i - 1);
  return A.canvasTex(512, 512, (x, w, h) => {
    if (i === 0) { x.fillStyle = '#b9c4a8'; x.fillRect(0, 0, w, h); for (let k = 0; k < w; k += 32) { x.fillStyle = 'rgba(255,255,240,.22)'; x.fillRect(k, 0, 3, h); x.fillStyle = 'rgba(60,80,50,.10)'; x.fillRect(k + 14, 0, 1, h) }
      for (let k = 0; k < 1400; k++) { x.fillStyle = `rgba(${Math.random() < .5 ? '255,255,240' : '70,90,60'},${Math.random() * .07})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2) } }
    else if (i === 1) { for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? '#ffc8dd' : '#bde0fe'; x.fillRect(k * 32, 0, 32, h) } x.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 16; k++)x.fillRect(k * 32 + 13, 0, 6, h) }
    else if (i === 2) { x.fillStyle = '#0b0b2a'; x.fillRect(0, 0, w, h); for (let k = 0; k < 220; k++) { x.fillStyle = `rgba(255,255,255,${Math.random()})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2) }
      ['#ff6b6b', '#4ecdc4', '#ffd23f'].forEach((c, k) => { x.fillStyle = c; x.beginPath(); x.arc(90 + k * 170, 120 + k * 120, 26 + k * 10, 0, 6.3); x.fill() }); x.strokeStyle = '#ffd23f'; x.lineWidth = 4; x.beginPath(); x.ellipse(260, 240, 70, 18, -.3, 0, 6.3); x.stroke() }
    else { x.fillStyle = '#6b1f1f'; x.fillRect(0, 0, w, h); for (let k = 0; k < 8; k++) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(k * 64, 0, 22, h); x.fillRect(0, k * 64, w, 22); x.fillStyle = 'rgba(255,220,180,.12)'; x.fillRect(k * 64 + 40, 0, 6, h); x.fillRect(0, k * 64 + 40, w, 6) } }
  }, i === 0 ? [5, 1] : [3, 1.6]);
}

/* ---------------------------------------------------------------
   THE ROOM
   --------------------------------------------------------------- */
let ceilMat, wallMat, homePlatter, homeArm, tvC, tvT, tvLight, consoleLed, wallSlots = [], wallPage = 0, wallSign, frames = [], cork, corkRows = [], upg = {};
const fish = [];
function buildRoom() {
  const S = A.scene;
  /* Sam's old room, rebuilt from his photos: black window wall behind the bed (curtains, a shelf with a speaker), a white
     mandala tapestry with ivy over a black dado on the right, the black wall covered in pictures (here: your records) with a
     flat telly on pine drawers, and the white wall with the desk, studio monitors, record player, drum kit, cat tree and
     a big plant. And the three cats. */
  // floor: light oak laminate
  const oak = A.canvasTex(512, 512, (x, w, h) => { const pw = 64; for (let r = 0; r < 8; r++) for (let c = -1; c < 3; c++) { const off = (r % 2) * 128, x0 = c * 256 + off; const l = 50 + Math.random() * 9; x.fillStyle = `hsl(31,${46 + Math.random() * 12}%,${l}%)`; x.fillRect(x0, r * pw, 256, pw);
      for (let k = 0; k < 14; k++) { x.strokeStyle = `rgba(120,80,40,${.06 + Math.random() * .08})`; x.lineWidth = 1 + Math.random(); x.beginPath(); const yy = r * pw + Math.random() * pw; x.moveTo(x0, yy); x.bezierCurveTo(x0 + 80, yy + 4, x0 + 170, yy - 4, x0 + 256, yy + Math.random() * 3); x.stroke() }
      x.fillStyle = 'rgba(70,45,20,.35)'; x.fillRect(x0, r * pw, 2, pw); x.fillRect(x0, r * pw, 256, 1.5) } }, [3, 3]);
  const fl = plane(X1 - X0, Z1 - Z0, std(0xffffff, { map: oak, roughness: .45 }), (X0 + X1) / 2, 0, (Z0 + Z1) / 2, 0, -Math.PI / 2); fl.receiveShadow = true; fl.userData = { type: 'floor' }; A.pickables.push(fl);
  ceilMat = std(0xf4f4f2); plane(X1 - X0, Z1 - Z0, ceilMat, (X0 + X1) / 2, HH, (Z0 + Z1) / 2, 0, Math.PI / 2);
  // walls: black behind the bed and on the picture wall, white elsewhere, black dado under the tapestry
  const black = std(0x17171a, { roughness: .95 }), white = std(0xf1efea, { roughness: .95 }), dado = std(0xffffff, { map: A.canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#f1efea'; x.fillRect(0, 0, w, h); x.fillStyle = '#17171a'; x.fillRect(0, h * .62, w, h * .38) }), roughness: .95 });
  wallMat = std(0xffffff, { map: wallTex(Math.max(1, C.room.wall || 1)), roughness: .9 });
  const wl = (x0, z0, x1, z1, m) => { const len = Math.hypot(x1 - x0, z1 - z0), p = plane(len, HH, m, (x0 + x1) / 2, HH / 2, (z0 + z1) / 2, Math.atan2(x0 - x1, z0 - z1) + Math.PI / 2); p.userData.def = m; roomWalls.push(p); return p };
  wl(X0, Z0, X1, Z0, black); wl(X1, Z0, X1, Z1, dado); wl(X1, Z1, X0, Z1, black); wl(X0, Z1, X0, Z0, white);
  setWallTheme(C.room.wall || 0);
  const skirt = std(0xf6f2ea);[[X0, Z0, X1, Z0], [X1, Z0, X1, Z1], [X1, Z1, X0, Z1], [X0, Z1, X0, Z0]].forEach(([a, b, c, d]) => { const len = Math.hypot(c - a, d - b), m = bx(len, .08, .02, skirt, (a + c) / 2, .04, (b + d) / 2); m.rotation.y = Math.atan2(a - c, b - d) + Math.PI / 2; m.translateZ(.01) });
  // the big round ceiling light (bright white, like the photo)
  const lamp = new THREE.PointLight(0xfff6ec, 5.5, 10, 1.4); lamp.position.set(16.75, HH - .25, -5); S.add(lamp);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.24, .26, .07, 32), new THREE.MeshBasicMaterial({ color: 0xffffff })); disc.position.set(16.75, HH - .035, -5); S.add(disc);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x3a2e24, .35); hemi.position.set(16.75, 2, -5); S.add(hemi);
  const moon = new THREE.PointLight(0x8fb4ff, .8, 4, 2); moon.position.set(18.6, 1.6, Z0 + .6); S.add(moon);
  // door (the way back to work) with your jacket hanging on it
  // (the door is on the tapestry wall now, by the corner, and leads down the stairs to the shop)
  const DOORZ = -3.1; bx(.05, 2.05, .84, std(0xf3f0ea), X1 - .03, 1.025, DOORZ); bx(.08, .06, .06, std(0xc9c9cf, { metalness: .8, roughness: .3 }), X1 - .08, 1, DOORZ - .32);
  const dfm = std(0xe6e1d8, { roughness: .6 }); bx(.07, .07, .98, dfm, X1 - .035, 2.085, DOORZ); bx(.07, 2.08, .07, dfm, X1 - .035, 1.04, DOORZ - .455); bx(.07, 2.08, .07, dfm, X1 - .035, 1.04, DOORZ + .455);
  const jacket = new THREE.Mesh(new RoundedBoxGeometry(.42, .78, .12, 3, .05), std(0x4a4f36, { roughness: 1 })); jacket.position.set(X1 - .12, 1.42, DOORZ + .18); jacket.rotation.y = Math.PI / 2; S.add(jacket); const hood = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 8), std(0x4a4f36, { roughness: 1 })); hood.scale.set(1.1, .7, .6); hood.position.set(X1 - .11, 1.86, DOORZ + .18); hood.rotation.y = Math.PI / 2; S.add(hood);
  // window behind the bed: white frame, night/day view, striped curtains, a shelf below with a speaker and bits
  const WX0 = 18.62, WY = 1.62, night = A.canvasTex(512, 384, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a1030'); g.addColorStop(1, '#1d1a30'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let k = 0; k < 60; k++) { x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(Math.random() * w, Math.random() * h * .45, 1.4, 1.4) } x.fillStyle = '#0a0b12'; for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(40 + k * 90, h - 40, 70, 90, 0, 0, 7); x.fill() } x.fillStyle = '#e9e2b8'; x.beginPath(); x.arc(330, 120, 14, 0, 7); x.fill() });
  plane(1.2, .95, new THREE.MeshBasicMaterial({ map: night }), WX0, WY, Z0 + .01);
  const dayT = A.canvasTex(512, 384, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9cc4e8'); g.addColorStop(1, '#e8eef2'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#5d7a46'; for (let k = 0; k < 7; k++) { x.beginPath(); x.ellipse(30 + k * 80, h - 30, 60, 85, 0, 0, 7); x.fill() } x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.ellipse(150, 70, 70, 18, 0, 0, 7); x.fill() });
  const dayWin = plane(1.2, .95, new THREE.MeshBasicMaterial({ map: dayT, transparent: true, opacity: 0 }), WX0, WY, Z0 + .012); dayWin.visible = false;
  A.EXT.daylight.push(k => { dayWin.material.opacity = k; dayWin.visible = k > .01; moon.intensity = .8 * (1 - k); moon.color.setRGB(.56 + k * .44, .7 + k * .28, 1) });
  const wf = std(0xf6f6f4, { roughness: .4 });[[0, .5, 1.3, .06], [0, -.5, 1.3, .06], [.62, 0, .06, 1.06], [-.62, 0, .06, 1.06], [0, 0, .05, 1.0], [0, .2, 1.24, .04]].forEach(([dx, dy, w, h]) => bx(w, h, .07, wf, WX0 + dx, WY + dy, Z0 + .04));
  const stripes = A.canvasTex(256, 512, (x, w, h) => { const bands = [['#8c8379', 120], ['#c9b89a', 34], ['#efe6d4', 14], ['#a69580', 26], ['#f3ecdf', 10], ['#8c8379', 40], ['#d8cbb3', 20], ['#8c8379', 248]]; let y = 0; bands.forEach(([c, hh]) => { x.fillStyle = c; x.fillRect(0, y, w, hh); y += hh });
    for (let k = 0; k < w; k += 16) { x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(k, 0, 6, h); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(k + 9, 0, 4, h) } });
  [-1, 1].forEach(s2 => { const cur = new THREE.Mesh(new THREE.PlaneGeometry(.55, 2.05, 8, 1), std(0xffffff, { map: stripes, side: THREE.DoubleSide, roughness: 1 })); const pa = cur.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.sin(pa.getX(i) * 22) * .035); cur.geometry.computeVertexNormals();
    cur.position.set(WX0 + s2 * .92, 1.42, Z0 + .1); S.add(cur) });
  bx(2.4, .025, .025, std(0x444448, { metalness: .7, roughness: .3 }), WX0, 2.47, Z0 + .1);
  bx(1.5, .03, .22, std(0xf3f0ea), WX0, 1.08, Z0 + .11); const spk = bx(.24, .26, .2, std(0x2c2c30, { roughness: .5 }), WX0 + .32, 1.225, Z0 + .12); const cone = new THREE.Mesh(new THREE.CircleGeometry(.075, 20), std(0x111111, { metalness: .3 })); cone.position.set(WX0 + .32, 1.21, Z0 + .221); S.add(cone);
  const cand = new THREE.Mesh(new THREE.CylinderGeometry(.04, .035, .09, 12), std(0x8e1322, { roughness: .2, transparent: true, opacity: .85 })); cand.position.set(WX0 - .2, 1.14, Z0 + .12); S.add(cand); bx(.1, .12, .04, std(0xc79a52), WX0 + .62, 1.155, Z0 + .12);
  // subwoofer in the corner
  bx(.42, .46, .42, std(0x1b1b1e, { roughness: .6 }), 17.55, .23, Z0 + .26); const sw = new THREE.Mesh(new THREE.CircleGeometry(.14, 24), std(0x0d0d0d)); sw.position.set(17.55, .24, Z0 + .472); S.add(sw);
  // double bed against the back wall: dark frame, white/grey duvet, pillows
  const BX = 18.72, BZ = -6.42; bx(1.5, .26, 2.1, std(0x2a2a2e, { roughness: .6 }), BX, .13, BZ); bx(1.5, .7, .06, std(0x2a2a2e, { roughness: .6 }), BX, .35, Z0 + .04);
  const mat = new THREE.Mesh(new RoundedBoxGeometry(1.44, .2, 2.02, 3, .06), std(0xf2f2f2, { roughness: .95 })); mat.position.set(BX, .36, BZ); S.add(mat);
  const duv = new THREE.Mesh(new RoundedBoxGeometry(1.5, .1, 1.5, 4, .05), std(0xd8dade, { roughness: 1 })); duv.position.set(BX, .5, BZ + .27); duv.rotation.y = .02; S.add(duv);
  [-.36, .36].forEach(dx => { const p = new THREE.Mesh(new RoundedBoxGeometry(.6, .13, .36, 3, .06), std(0xeef0f2, { roughness: 1 })); p.position.set(BX + dx, .52, Z0 + .3); p.rotation.x = -.15; S.add(p) });
  const bedHit = new THREE.Mesh(new THREE.BoxGeometry(1.5, .6, 2.1), new THREE.MeshBasicMaterial({ visible: false })); bedHit.position.set(BX, .3, BZ); bedHit.userData = { type: 'bed' }; S.add(bedHit); A.pickables.push(bedHit);
  // right wall: the white mandala tapestry with ivy along the top; the door (down to the shop) is in the corner
  const mandala = A.canvasTex(1024, 640, (x, w, h) => { x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(120,128,140,.75)'; x.lineWidth = 2.6; const cx = w / 2, cy = h / 2;
    for (let r = 20; r < 300; r += 22) { x.beginPath(); for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2, rr = r + Math.sin(t * (8 + (r / 22 | 0) % 5 * 4)) * 7; x.lineTo(cx + Math.cos(t) * rr * 1.4, cy + Math.sin(t) * rr) } x.stroke() }
    for (let k = 0; k < 24; k++) { const t = k / 24 * Math.PI * 2; x.beginPath(); x.ellipse(cx + Math.cos(t) * 260, cy + Math.sin(t) * 190, 34, 12, t, 0, 7); x.stroke() }
    x.strokeStyle = 'rgba(120,128,140,.6)'; for (let k = 0; k < w; k += 18) { x.beginPath(); x.arc(k, 12, 7, 0, Math.PI); x.stroke(); x.beginPath(); x.arc(k, h - 12, 7, Math.PI, 0); x.stroke() } });
  const tap = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.45, 10, 1), std(0xffffff, { map: mandala, side: THREE.DoubleSide, roughness: 1 })); const tp = tap.geometry.attributes.position; for (let i = 0; i < tp.count; i++) tp.setZ(i, Math.sin(tp.getX(i) * 9) * .02); tap.geometry.computeVertexNormals();
  tap.position.set(X1 - .03, 1.8, -4.78); tap.rotation.y = -Math.PI / 2; S.add(tap);
  ivy([[X1 - .05, 2.55, -3.72], [X1 - .05, 2.55, -6.1]], 40, [[X1 - .05, -3.8, 1.15], [X1 - .05, -5.95, 1.0]]);
  const bass = new THREE.Group(); bass.position.set(18.4, 1.35, Z1 - .07); bass.rotation.set(0, Math.PI, .18); S.add(bass); const bm = std(0xd06a1e, { roughness: .3 });
  [[.13, -.12], [.1, .1]].forEach(([r, y]) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .045, 20), bm); c.rotation.x = Math.PI / 2; c.position.y = y; bass.add(c) }); bx(.045, .62, .025, std(0x5a3518), 0, .48, 0, bass); bx(.06, .1, .025, std(0x2a2a2a), 0, .82, 0, bass);
  // the picture wall (black) by the door: records collage above a flat telly on pine drawers, a keyboard leant up
  const pine = std(0xc8915a, { roughness: .55 }), pineD = std(0xb07c48, { roughness: .55 });
  const DX = 15.25, DZ = Z1 - .25; bx(1.0, .8, .45, pine, DX, .4, DZ); for (let k = 0; k < 3; k++) { bx(.92, .22, .02, pineD, DX, .14 + k * .24, DZ - .232); [-.22, .22].forEach(dx => bx(.06, .025, .03, std(0x8a6a40), DX + dx, .14 + k * .24, DZ - .25)) }
  bx(.18, .02, .12, std(0x1a1a1a), 15.1, .81, DZ); bx(.04, .1, .03, std(0x1a1a1a), 15.1, .87, DZ);
  const tvBody = bx(.78, .47, .04, std(0x151517, { roughness: .35 }), 15.1, 1.14, DZ + .02);
  tvC = document.createElement('canvas'); tvC.width = 512; tvC.height = 384; tvT = new THREE.CanvasTexture(tvC); tvT.colorSpace = THREE.SRGBColorSpace;
  const scr = plane(.72, .42, new THREE.MeshBasicMaterial({ map: tvT }), 15.1, 1.14, DZ - .001, Math.PI); scr.userData = { type: 'tv' }; A.pickables.push(scr);
  tvLight = new THREE.PointLight(0x7fb0ff, 0, 3, 2); tvLight.position.set(15.1, 1.1, DZ - .5); S.add(tvLight);
  const con = bx(.26, .06, .2, std(0x2b2b30, { roughness: .5 }), 15.6, .83, DZ - .02); con.userData = { type: 'console' }; A.pickables.push(con);
  consoleLed = new THREE.Mesh(new THREE.SphereGeometry(.008, 8, 6), glowM(0x330000)); consoleLed.position.set(15.5, .84, DZ - .123); S.add(consoleLed);
  const pad = bx(.16, .03, .09, std(0x333338), 15.62, .83, DZ - .3); pad.rotation.y = .4;
  const kb = new THREE.Group(); kb.position.set(16.45, .55, Z1 - .14); kb.rotation.set(-.1, Math.PI, 0); S.add(kb); bx(.25, 1.0, .08, std(0x1c1c20, { roughness: .4 }), 0, 0, 0, kb);
  for (let k = 0; k < 22; k++) bx(.16, .035, .01, std(0xf4f4f4), -.02, -.4 + k * .04, -.045, kb); for (let k = 0; k < 22; k++) if ([1, 2, 4, 5, 6].includes(k % 7)) bx(.09, .022, .012, std(0x111111), .02, -.38 + k * .04, -.052, kb);
  // record wall on the black wall: 3 rows of 6, facing into the room
  const edge = A.M.edge, SLV = new THREE.BoxGeometry(.3, .3, .008);
  for (let k = 0; k < 18; k++) { const m = new THREE.Mesh(SLV, [edge, edge, edge, edge, new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }), edge]);
    m.position.set(14.42 + (k % 6) * .34, 2.2 - Math.floor(k / 6) * .34, Z1 - .03); m.rotation.y = Math.PI; m.userData = { type: 'record', home: true, k }; S.add(m); A.pickables.push(m); A.EXT.slots.push(m); wallSlots.push(m) }
  [-1, 1].forEach(dir => { const t = A.canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(64, 64, 60, 0, 6.3); x.fill(); x.fillStyle = '#170707'; x.font = '96px "Archivo Black",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(dir < 0 ? '‹' : '›', 64, 70) });
    const b = new THREE.Mesh(new THREE.CircleGeometry(.07, 24), new THREE.MeshBasicMaterial({ map: t })); b.position.set(dir < 0 ? 16.4 : 14.12, 2.47, Z1 - .02); b.rotation.y = Math.PI; b.userData = { type: 'homepage', dir }; S.add(b); A.pickables.push(b) });
  const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 128; const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
  wallSign = { c: sc, t: st }; plane(1.6, .2, new THREE.MeshBasicMaterial({ map: st, transparent: true }), 15.27, 2.47, Z1 - .02, Math.PI);
  // the white wall: desk with studio monitors, your record player, a mirror; drum kit; office chair; cat tree; a big plant
  const DKZ = -5.4; bx(.6, .04, 1.45, pine, X0 + .3, .74, DKZ); [[-.68], [.68]].forEach(([dz]) => bx(.56, .72, .04, pineD, X0 + .3, .36, DKZ + dz)); bx(.56, .03, 1.4, pineD, X0 + .3, .3, DKZ); bx(.02, .3, 1.4, pineD, X0 + .02, .9, DKZ);
  [-.55, .55].forEach(dz => { const g = new THREE.Group(); g.position.set(X0 + .3, .76, DKZ + dz); g.rotation.y = Math.PI / 2 + (dz < 0 ? .25 : -.25); S.add(g); bx(.2, .3, .24, std(0x18181b, { roughness: .45 }), 0, .15, 0, g);
    [[.21, .07], [.09, .035]].forEach(([y, r]) => { const c = new THREE.Mesh(new THREE.CircleGeometry(r, 20), std(0x0c0c0c, { metalness: .3, roughness: .4 })); c.position.set(0, y, .121); g.add(c); const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + .008, 24), std(0x3a6ff2, { roughness: .4 })); ring.position.set(0, y, .122); if (r > .05) g.add(ring) }) });
  const mir = new THREE.Mesh(new THREE.CircleGeometry(.12, 24), std(0xdfe8ee, { metalness: 1, roughness: .05 })); mir.position.set(X0 + .1, 1.05, DKZ + .25); mir.rotation.y = Math.PI / 2 + .3; S.add(mir); bx(.02, .2, .02, std(0x9a9aa0, { metalness: .8 }), X0 + .1, .85, DKZ + .25);
  const deck = new THREE.Group(); deck.position.set(X0 + .3, .76, DKZ - .05); deck.rotation.y = Math.PI / 2; S.add(deck);
  bx(.46, .08, .36, std(0x1d1d20, { roughness: .4 }), 0, .04, 0, deck);
  homePlatter = new THREE.Group(); homePlatter.position.set(-.05, .09, 0); deck.add(homePlatter);
  const pm = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .02, 40), std(0x888888, { metalness: .8, roughness: .3 })); homePlatter.add(pm);
  homeArm = new THREE.Group(); homeArm.position.set(.17, .1, -.12); deck.add(homeArm); bx(.012, .012, .23, std(0xcccccc, { metalness: .8, roughness: .3 }), 0, .02, .11, homeArm);
  const dh = new THREE.Mesh(new THREE.BoxGeometry(.6, .4, .5), new THREE.MeshBasicMaterial({ visible: false })); dh.position.y = .12; dh.userData = { type: 'deck', platter: homePlatter }; deck.add(dh); A.pickables.push(dh);
  A.EXT.decks.push(homePlatter);
  // office chair
  const ch = new THREE.Group(); ch.position.set(X0 + 1.05, 0, DKZ - .05); ch.rotation.y = Math.PI / 2 + .3; S.add(ch); const cm2 = std(0x1f2124, { roughness: .8 });
  const seat = new THREE.Mesh(new RoundedBoxGeometry(.5, .1, .48, 3, .04), cm2); seat.position.y = .5; ch.add(seat); const back = new THREE.Mesh(new RoundedBoxGeometry(.48, .62, .1, 3, .05), cm2); back.position.set(0, .88, .23); back.rotation.x = .1; ch.add(back);
  bx(.05, .4, .05, std(0x333336, { metalness: .6 }), 0, .27, 0, ch); for (let k = 0; k < 5; k++) { const leg = bx(.3, .03, .04, std(0x333336, { metalness: .6 }), 0, .05, 0, ch); leg.rotation.y = k / 5 * Math.PI * 2; leg.translateX(.15) }
  // electronic drum kit in the back corner
  const dk = new THREE.Group(); dk.position.set(X0 + .75, 0, -6.75); dk.rotation.y = Math.PI / 2 + .5; S.add(dk); const rack = std(0x2a2a2e, { metalness: .7, roughness: .35 }), padM = std(0x101012, { roughness: .7 });
  bx(1.1, .04, .04, rack, 0, .72, 0, dk); [-.52, .52].forEach(x => bx(.04, .72, .04, rack, x, .36, 0, dk));
  [[-.35, .82, .12, .13], [0, .86, .1, .11], [.35, .82, .12, .13], [-.2, .62, .3, .14], [.3, .55, .32, .17]].forEach(([x, y, z, r]) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .05, 24), padM); p.position.set(x, y, z); p.rotation.x = .3; dk.add(p) });
  [[-.55, 1.15, -.05, .18], [.55, 1.2, -.05, .2], [.0, 1.25, -.12, .16]].forEach(([x, y, z, r]) => { const cy = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .2, .015, 24), padM); cy.position.set(x, y, z); cy.rotation.x = .25; dk.add(cy); bx(.015, y - .72, .015, rack, x, (y + .72) / 2, z, dk) });
  const kick = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .12, 20), padM); kick.rotation.x = Math.PI / 2; kick.position.set(0, .16, .25); dk.add(kick); bx(.3, .03, .3, std(0x18181a), 0, .5, .75, dk); bx(.03, .5, .03, rack, 0, .25, .75, dk);
  // WELCOME sign above the drums, framed t-shirt with ivy, and a second frame by the window
  const wel = A.canvasTex(512, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#5a4a3c'; x.font = '900 86px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('WELCOME', w / 2, h / 2 + 6); x.strokeStyle = '#5a4a3c'; x.lineWidth = 5; x.beginPath(); x.moveTo(20, 20); x.bezierCurveTo(140, 0, 370, 0, 492, 20); x.stroke() });
  plane(.9, .23, new THREE.MeshBasicMaterial({ map: wel, transparent: true }), X0 + .015, 1.42, -6.75, Math.PI / 2);
  const tee = A.canvasTex(256, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#2b2d30'; x.beginPath(); x.moveTo(70, 30); x.lineTo(100, 22); x.quadraticCurveTo(128, 46, 156, 22); x.lineTo(186, 30); x.lineTo(236, 70); x.lineTo(206, 104); x.lineTo(184, 92); x.lineTo(184, 236); x.lineTo(72, 236); x.lineTo(72, 92); x.lineTo(50, 104); x.lineTo(20, 70); x.closePath(); x.fill(); x.fillStyle = '#3d5fa8'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText('~~~', 128, 120) });
  plane(.62, .62, new THREE.MeshBasicMaterial({ map: tee, transparent: true }), X0 + .02, 1.82, -5.45, Math.PI / 2); ivy([[X0 + .04, 2.15, -5.85], [X0 + .04, 2.15, -5.05]], 18, [[X0 + .04, -5.8, .5], [X0 + .04, -5.1, .55]]);
  // cat tree with its little grey house, and a big leafy plant in the corner
  const ct = new THREE.Group(); ct.position.set(X0 + .42, 0, -3.9); S.add(ct); const plush = std(0xa7a9ad, { roughness: 1 }), sisal = std(0xd6c19a, { roughness: 1 });
  bx(.55, .05, .55, plush, 0, .025, 0, ct); const hut = bx(.42, .36, .42, plush, -.04, .23, .02, ct); const holeM = new THREE.Mesh(new THREE.CircleGeometry(.1, 20), std(0x1a1a1a)); holeM.position.set(-.04, .22, .232); ct.add(holeM);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .9, 12), sisal); post.position.set(.12, .85, -.08); ct.add(post); bx(.42, .05, .38, plush, .1, 1.32, -.06, ct); bx(.4, .04, .02, plush, .1, 1.37, -.24, ct);
  plant(X0 + .45, -2.85, 1.55);
  // poster frames you can change by tapping: above the desk on the white wall, and by the window on the black wall
  [[X0 + .02, 1.72, -4.55, Math.PI / 2], [X0 + .02, 1.72, -6.25, Math.PI / 2], [15.15, 1.62, Z0 + .02, 0], [16.5, 1.62, Z0 + .02, 0]].forEach(([x, y, z, ry], i) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; S.add(g); bx(.66, .88, .03, std(0x111111), 0, 0, 0, g);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(.6, .8), new THREE.MeshBasicMaterial({ color: 0x333333 })); art.position.z = .017; art.userData = { type: 'homeframe', i }; g.add(art); A.pickables.push(art); frames.push(art) });
  // wish list pinboard by the door
  const cc = document.createElement('canvas'); cc.width = 1024; cc.height = 768; const ctt = new THREE.CanvasTexture(cc); ctt.colorSpace = THREE.SRGBColorSpace;
  bx(1.02, .78, .03, std(0x6b4a2a), 17.25, 1.55, Z1 - .02);
  const cmm = plane(.96, .72, new THREE.MeshBasicMaterial({ map: ctt }), 17.25, 1.55, Z1 - .04, Math.PI); cmm.userData = { type: 'catalogue' }; A.pickables.push(cmm);
  cork = { c: cc, t: ctt };
  // hall of fame on the white wall, by the door
  const hc = document.createElement('canvas'); hc.width = 768; hc.height = 640; const ht = new THREE.CanvasTexture(hc); ht.colorSpace = THREE.SRGBColorSpace; hof = { c: hc, t: ht };
  bx(.03, .66, .78, std(0xb08a2e, { metalness: .6, roughness: .35 }), X0 + .015, 1.95, -3.25); const hm = plane(.72, .6, new THREE.MeshBasicMaterial({ map: ht }), X0 + .035, 1.95, -3.25, Math.PI / 2); hm.userData = { type: 'halloffame' }; A.pickables.push(hm);
  // your three cats: the black one curled on the bed, the tabby-and-white on the pillows, the ginger-and-white up the cat tree
  homeCats.push(curledCat(0x141414, null, BX - .25, .56, BZ + .45, .3), curledCat(0x6e5d4e, 0xf4f1ea, BX + .3, .6, Z0 + .42, 2.4), curledCat(0xd9853b, 0xf6f2ea, X0 + .52, 1.36, -3.96, -1.2));
  A.addContactShadow(BX, .003, BZ, 1.6, 2.2); A.addContactShadow(DX, .003, DZ, 1.1, .5); A.addContactShadow(X0 + .3, .003, DKZ, .7, 1.5); A.addContactShadow(X0 + .75, .003, -6.75, 1.0, 1.0);
}
const roomWalls = [], homeCats = [];
function setWallTheme(i) { roomWalls.forEach(w => { w.material = i ? wallMat : w.userData.def }) }
/* ivy: strands of leaves along the top of a wall, with a few hanging down */
function ivy(along, n, hangs) { const S = A.scene, leafT = A.canvasTex(64, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#3f7d2c'; x.beginPath(); x.moveTo(32, 4); x.bezierCurveTo(62, 14, 54, 50, 32, 60); x.bezierCurveTo(10, 50, 2, 14, 32, 4); x.fill(); x.strokeStyle = '#6fae4c'; x.lineWidth = 2; x.beginPath(); x.moveTo(32, 8); x.lineTo(32, 56); x.stroke() });
  const lm = new THREE.MeshStandardMaterial({ map: leafT, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .8 }), geo = new THREE.PlaneGeometry(.075, .075), pts = [];
  const [a, b] = along; for (let k = 0; k < n; k++) { const f = k / (n - 1); pts.push([a[0] + (b[0] - a[0]) * f, a[1] - Math.abs(Math.sin(f * 9)) * .1 - Math.random() * .05, a[2] + (b[2] - a[2]) * f]) }
  hangs.forEach(([x, z, len]) => { for (let y = 0; y < len; y += .06) pts.push([x, along[0][1] - y, z + Math.sin(y * 7) * .04]) });
  const im = new THREE.InstancedMesh(geo, lm, pts.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  pts.forEach(([x, y, z], i) => { e.set(Math.random() * .6 - .3, Math.random() * 6.3, Math.random() * 6.3); q.setFromEuler(e); m4.compose(new THREE.Vector3(x + (Math.random() - .5) * .03, y, z), q, new THREE.Vector3(1, 1, 1).multiplyScalar(.8 + Math.random() * .6)); im.setMatrixAt(i, m4) }); S.add(im) }
/* a big leafy rubber plant in a pot */
function plant(x, z, h) { const S = A.scene, g = new THREE.Group(); g.position.set(x, 0, z); S.add(g); const pot = new THREE.Mesh(new THREE.CylinderGeometry(.2, .16, .32, 16), std(0x2a2a2a, { roughness: .6 })); pot.position.y = .16; g.add(pot);
  bx(.03, h - .3, .03, std(0x5a4030), 0, .3 + (h - .3) / 2, 0, g); const lm = std(0x2f6b2a, { roughness: .6, side: THREE.DoubleSide }), lg = new THREE.SphereGeometry(.07, 8, 6);
  for (let k = 0; k < 60; k++) { const lf = new THREE.Mesh(lg, lm); const t = Math.random() * 6.3, r = .1 + Math.random() * .38, y = .55 + Math.random() * (h - .55); lf.scale.set(1.3, .2, .7); lf.position.set(Math.cos(t) * r * (1.2 - y / h * .5), y, Math.sin(t) * r * (1.2 - y / h * .5)); lf.rotation.set(Math.random(), t, Math.random() * .6); g.add(lf) } }
/* a curled-up sleeping cat (body, tucked head, wrapped tail), with optional white patches; tap one for a purr */
function curledCat(col, patch, x, y, z, ry) { const S = A.scene, g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; S.add(g); const fur = std(col, { roughness: 1 }), wht = patch ? std(patch, { roughness: 1 }) : fur;
  const body = new THREE.Mesh(new THREE.SphereGeometry(.16, 18, 12), fur); body.scale.set(1.25, .62, 1); body.position.y = .08; g.add(body);
  if (patch) { const p = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), wht); p.scale.set(1.1, .55, .8); p.position.set(.08, .07, .07); g.add(p) }
  const head = new THREE.Mesh(new THREE.SphereGeometry(.085, 14, 10), fur); head.position.set(.15, .1, .1); head.scale.set(1, .85, .95); g.add(head);
  if (patch) { const m = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), wht); m.position.set(.2, .08, .15); g.add(m) }
  [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.ConeGeometry(.03, .06, 4), fur); e.position.set(.15 + s * .04, .175, .07); e.rotation.set(-.3, 0, -s * .3); g.add(e) });
  const tail = new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 8, 20, 2.4), fur); tail.rotation.set(Math.PI / 2, 0, .9); tail.position.y = .03; g.add(tail);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(.45, .25, .4), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .1; hit.userData = { type: 'homecat' }; g.add(hit); A.pickables.push(hit);
  g.userData.body = body; g.userData.ph = Math.random() * 6; return g }

/* ---------------------------------------------------------------
   UPGRADES (built when bought)
   --------------------------------------------------------------- */
function buildUpgrades() {
  const S = A.scene;
  if (owned('stars') && !upg.stars) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xb8f5a0, transparent: true, opacity: .75 }); for (let k = 0; k < 70; k++) { const s = new THREE.Mesh(new THREE.CircleGeometry(.007 + Math.random() * .01, 5), m); s.position.set(X0 + .3 + Math.random() * (X1 - X0 - .6), HH - .005, Z0 + .3 + Math.random() * (Z1 - Z0 - .6)); s.rotation.x = Math.PI / 2; g.add(s) } S.add(g); upg.stars = g; ceilMat.color.set(0x1d1f4a) }
  if (owned('lava') && !upg.lava) { const g = new THREE.Group(); g.position.set(X0 + .2, .76, -6.0); S.add(g);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, .1, 16), std(0xb0b0b8, { metalness: .8, roughness: .3 })); base.position.y = .05; g.add(base);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(.035, .06, .28, 16), new THREE.MeshBasicMaterial({ color: 0xff3d7f, transparent: true, opacity: .75 })); glass.position.y = .24; g.add(glass);
    const blobs = [0, 1, 2].map(i => { const b = new THREE.Mesh(new THREE.SphereGeometry(.022, 10, 8), glowM(0xffd23f)); g.add(b); return b });
    const l = new THREE.PointLight(0xff3d7f, 1.5, 2.5, 2); l.position.y = .3; g.add(l); upg.lava = { g, blobs, l } }
  if (owned('rug') && !upg.rug) { const t = A.canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(256, 256, 250, 0, 6.3); x.fill();['#ff4f9a', '#19b5a5', '#6a4c93', '#fff'].forEach((c, k) => { x.strokeStyle = c; x.lineWidth = 24; x.beginPath(); x.arc(256, 256, 210 - k * 48, 0, 6.3); x.stroke() }) });
    const r = new THREE.Mesh(new THREE.CircleGeometry(1, 40), std(0xffffff, { map: t, transparent: true, roughness: 1 })); r.rotation.x = -Math.PI / 2; r.position.set(16.4, .006, -5.1); S.add(r); upg.rug = r }
  if (owned('fairy') && !upg.fairy) { const cols = [0xff5a63, 0xffd23f, 0x5bd17a, 0x3a86ff, 0xff4f9a], N = 64; const im = new THREE.InstancedMesh(new THREE.SphereGeometry(.018, 8, 6), new THREE.MeshBasicMaterial(), N); const m4 = new THREE.Matrix4(), c = new THREE.Color();
    for (let k = 0; k < N; k++) { const f = k / N; let x, z; if (f < .5) { x = X0 + .1 + f * 2 * (X1 - X0 - .2); z = Z0 + .03 } else { x = X1 - .03; z = Z0 + .1 + (f - .5) * 2 * (Z1 - Z0 - .2) } m4.makeTranslation(x, HH - .12 - Math.abs(Math.sin(k * 1.3)) * .07, z); im.setMatrixAt(k, m4); im.setColorAt(k, c.set(cols[k % 5])) }
    S.add(im); upg.fairy = im }
  if (owned('bean') && !upg.bean) { const b = new THREE.Mesh(new THREE.SphereGeometry(.45, 20, 14), std(0x4f6b34, { roughness: 1 })); b.scale.set(1, .55, 1); b.position.set(16.2, .24, -5.4); b.castShadow = true; S.add(b); upg.bean = b }
  if (owned('disco') && !upg.disco) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.16, 2), std(0xdddddd, { metalness: 1, roughness: .12, flatShading: true })); b.position.set(16.75, HH - .3, -5.8); S.add(b);
    const l = new THREE.PointLight(0xff4f9a, 2, 5, 2); S.add(l); bx(.005, .16, .005, std(0x999999), 16.75, HH - .1, -5.8); upg.disco = { b, l } }
  if (owned('neon') && !upg.neon) { const name = A.D && A.D.user ? (A.D.user === 'Samdiddysam' ? 'SAM' : A.D.user.toUpperCase().slice(0, 10)) : 'MY';
    const t = A.canvasTex(1024, 256, (x, w, h) => { x.font = '120px "Permanent Marker",cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#19e5d5'; x.shadowBlur = 40; x.fillStyle = '#19e5d5'; for (let k = 0; k < 3; k++)x.fillText(`${name}'S ROOM`, w / 2, h / 2, w * .9); x.shadowBlur = 10; x.fillStyle = '#e8fffd'; x.fillText(`${name}'S ROOM`, w / 2, h / 2, w * .9) });
    bx(1.56, .42, .02, std(0x14141a, { roughness: .4 }), 16.2, 2.15, Z0 + .015);
    const n = plane(1.5, .375, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), 16.2, 2.15, Z0 + .03); upg.neon = n }
  if (owned('fish') && !upg.fish) { bx(.5, .7, .4, std(0x2a2a2e), 17.3, .35, Z1 - .25); const tank = new THREE.Mesh(new THREE.BoxGeometry(.48, .34, .36), new THREE.MeshStandardMaterial({ color: 0x3fa9f5, transparent: true, opacity: .35, roughness: .1 })); tank.position.set(17.3, .88, -2.75); A.scene.add(tank);
    const l = new THREE.PointLight(0x3fa9f5, .8, 1.8, 2); l.position.set(17.3, 1.1, -2.75); S.add(l);
    for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(.018, .05, 6), glowM([0xff8c1a, 0xffd23f, 0xff4f9a][k % 3])); f.rotation.z = Math.PI / 2; S.add(f); fish.push({ f, r: .07 + Math.random() * .1, sp: .6 + Math.random(), ph: Math.random() * 6, y: .8 + Math.random() * .14 }) } upg.fish = tank }
  if (owned('hifi') && !upg.hifi) { [14.35, 16.0].forEach(x => { const z = Z1 - .22; bx(.34, 1.0, .34, std(0x161616, { roughness: .5 }), x, .5, z);[.72, .35].forEach((y, k) => { const c = new THREE.Mesh(new THREE.CircleGeometry(k ? .12 : .07, 24), std(0x333333, { metalness: .4 })); c.position.set(x, y, z - .171); c.rotation.y = Math.PI; A.scene.add(c); (cones = cones || []).push(c) }) }); upg.hifi = true }
}

/* ---------------------------------------------------------------
   RECORD WALL
   --------------------------------------------------------------- */
const ownedAlbums = () => C.owned.map(k => A.byKey.get(k)).filter(Boolean);
function renderWall() {
  const list = ownedAlbums(), pages = Math.max(1, Math.ceil(list.length / 18)); wallPage = Math.min(wallPage, pages - 1);
  wallSlots.forEach((m, k) => { const al = list[wallPage * 18 + k]; m.userData.album = al || null; m.visible = !!al && !A.isOut(al.key); if (al) { m.material[4].map = A.tex(al); m.material[4].needsUpdate = true; A.wantCover(al) } });
  const x = wallSign.c.getContext('2d'); x.clearRect(0, 0, 1024, 128); x.fillStyle = '#170707'; x.globalAlpha = .75; x.beginPath(); x.roundRect(0, 8, 1024, 112, 40); x.fill(); x.globalAlpha = 1;
  x.fillStyle = '#ffd23f'; x.textAlign = 'center'; x.font = '56px "Permanent Marker",cursive';
  x.fillText(list.length ? `MY RECORDS · ${list.length}${pages > 1 ? ` · page ${wallPage + 1}/${pages}` : ''}` : 'BUY RECORDS FROM THE STAFF BOX AT WORK', 512, 84, 980); wallSign.t.needsUpdate = true;
}

/* ---------------------------------------------------------------
   POSTERS
   --------------------------------------------------------------- */
function setFrame(i) {
  const pool = A.posterPool(), art = frames[i]; if (!pool.length) return; const k = ((C.frames[i] ?? i) % pool.length + pool.length) % pool.length;
  if (art.userData.src === pool[k]) return; art.userData.src = pool[k];
  if (art.material.map) art.material.map.dispose(); art.material.map = A.texFrom(pool[k], .6 / .8); art.material.color.set(0xffffff); art.material.needsUpdate = true;
}
const setFrames = () => frames.forEach((f, i) => setFrame(i));

/* ---------------------------------------------------------------
   SCROBBLE SHOWDOWN '96 (on the CRT)
   --------------------------------------------------------------- */
const G = { on: false, mode: 'off', score: 0, a: null, b: null, pick: -1, t: 0, blink: 0, newHi: false, streak: 0, tq: 8, tmax: 8, flash: '' };
function nextPair() {
  const arts = (A.D.arts || []).filter(a => a[1] > 0), span = Math.min(arts.length, 40 + G.score * 25);
  let a, b, n = 0; do { a = arts[Math.floor(Math.random() * span)]; b = arts[Math.floor(Math.random() * span)]; n++ } while ((a === b || a[1] === b[1]) && n < 50);
  G.a = a; G.b = b; G.pick = -1; G.mode = 'q'; G.tmax = Math.max(4, 8 - G.score * .15); G.tq = G.tmax;
}
function tvPress(side) {
  if (!G.on) return A.toast('Turn the console on first (tap the grey box next to the telly)');
  if (G.mode === 'title' || G.mode === 'over') { G.score = 0; G.streak = 0; G.newHi = false; nextPair(); drawTV(); return }
  if (G.mode !== 'q') return;
  G.pick = side; const right = (side === 0 ? G.a[1] > G.b[1] : G.b[1] > G.a[1]); G.mode = 'reveal'; G.t = 1.3; G.right = right;
  if (right) { G.streak++; const mult = 1 + Math.floor(G.streak / 5), close = Math.abs(G.a[1] - G.b[1]) <= Math.max(25, Math.max(G.a[1], G.b[1]) * .05);
    const pts = (close ? 2 : 1) * mult; G.score += pts; G.flash = close ? `CLOSE CALL! +${pts}` : mult > 1 ? `+${pts} (x${mult} STREAK)` : `+${pts}`; beepTV(close ? 1320 : 880) }
  else loseTV(false);
  drawTV();
}
function loseTV(slow) { G.mode = 'reveal'; G.right = false; G.t = 1.3; G.flash = slow ? 'TOO SLOW!' : 'WRONG!'; beepTV(140);
  if (G.score > C.tvHi) { const bonus = Math.min(8, (G.score - C.tvHi) * .5); C.tvHi = G.score; G.newHi = true; save(); addCash(bonus); A.toast(`New high score: ${G.score}! +${money(bonus)}`) } }
function beepTV(f) { A.SFX && A.SFX.play('blip', { at: new THREE.Vector3(15.1, 1.1, -2.8), rate: f / 660, vol: .6 }) }
function drawTV() {
  const x = tvC.getContext('2d'), W = 512, H = 384;
  if (!G.on) { const g = x.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 300); g.addColorStop(0, '#2a2f33'); g.addColorStop(1, '#0c0e10'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.06)'; x.beginPath(); x.ellipse(170, 110, 120, 50, -.4, 0, 6.3); x.fill(); tvT.needsUpdate = true; tvLight.intensity = 0; return }
  tvLight.intensity = 1.2; x.fillStyle = '#10106a'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; const px = s => `${s}px "Archivo Black",monospace`;
  if (G.mode === 'title') { x.fillStyle = '#ffd23f'; x.font = px(44); x.fillText('SCROBBLE', W / 2, 110); x.fillText('SHOWDOWN', W / 2, 160); x.fillStyle = '#ff4f9a'; x.font = px(52); x.fillText("'96", W / 2, 222);
    x.fillStyle = '#fff'; x.font = px(20); x.fillText(`HI-SCORE ${C.tvHi}`, W / 2, 268); if (G.blink % 2 === 0) { x.fillText('PRESS TO START', W / 2, 320) } }
  else if (G.mode === 'over') { x.fillStyle = '#ff5a63'; x.font = px(52); x.fillText('GAME OVER', W / 2, 140); x.fillStyle = '#fff'; x.font = px(26); x.fillText(`SCORE ${G.score}`, W / 2, 200); x.fillText(G.newHi ? 'NEW HIGH SCORE!' : `HI-SCORE ${C.tvHi}`, W / 2, 245); x.font = px(18); if (G.blink % 2 === 0) x.fillText('PRESS TO PLAY AGAIN', W / 2, 320) }
  else { x.fillStyle = '#fff'; x.font = px(20); x.fillText('WHO DID YOU PLAY MORE?', W / 2, 40); x.fillStyle = '#ffd23f'; x.fillText(`SCORE ${G.score}${G.streak >= 5 ? `  x${1 + Math.floor(G.streak / 5)}` : ''}`, W / 2, 370);
    if (G.mode === 'q') { x.fillStyle = '#333'; x.fillRect(40, 52, W - 80, 8); x.fillStyle = G.tq / G.tmax > .35 ? '#5bd17a' : '#ff5a63'; x.fillRect(40, 52, (W - 80) * Math.max(0, G.tq / G.tmax), 8) }
    if (G.mode === 'reveal' && G.flash) { x.fillStyle = G.right ? '#ffd23f' : '#ff5a63'; x.font = px(26); x.fillText(G.flash, W / 2, 340) }
    [G.a, G.b].forEach((ar, i) => { const cx = i ? 384 : 128; let col = '#2b2bb0'; if (G.mode === 'reveal') col = (i === 0 ? G.a[1] >= G.b[1] : G.b[1] >= G.a[1]) ? '#1f9d4f' : '#a3182a';
      x.fillStyle = col; x.fillRect(cx - 118, 70, 236, 250); x.strokeStyle = G.pick === i ? '#ffd23f' : '#fff'; x.lineWidth = G.pick === i ? 6 : 3; x.strokeRect(cx - 118, 70, 236, 250);
      x.fillStyle = '#fff'; let fs = 30; x.font = px(fs); let ls = rowsOf(x, ar[0].toUpperCase(), 210); while (ls.length > 4 && fs > 16) { fs -= 3; x.font = px(fs); ls = rowsOf(x, ar[0].toUpperCase(), 210) }
      ls.slice(0, 4).forEach((l, k) => x.fillText(l, cx, 130 + k * fs * 1.15));
      if (G.mode === 'reveal') { x.font = px(26); x.fillStyle = '#ffd23f'; x.fillText(`${A.fmt(ar[1])} plays`, cx, 300) } else { x.font = px(16); x.fillStyle = '#c8c8ff'; x.fillText(i ? 'TAP RIGHT' : 'TAP LEFT', cx, 300) } }) }
  for (let y = 0; y < H; y += 3) { x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, y, W, 1) }
  const v = x.createRadialGradient(W / 2, H / 2, 150, W / 2, H / 2, 330); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  tvT.needsUpdate = true;
}
function togglePower() { G.on = !G.on; G.mode = G.on ? 'title' : 'off'; consoleLed.material.color.set(G.on ? 0xff2020 : 0x330000); beepTV(G.on ? 660 : 220); drawTV() }

/* ---------------------------------------------------------------
   CATALOGUE (pinboard in VR, panel on screen)
   --------------------------------------------------------------- */
function buyItem(id) {
  const it = ITEMS.find(i => i.id === id); if (!it || owned(id)) return;
  if (C.cash < it.price) return A.toast(`${it.name} costs ${money(it.price)}. You've got ${money(C.cash)}.`);
  addCash(-it.price); C.items[id] = true; save(); buildUpgrades(); A.toast(`${it.name} added to your room!`); refresh();
}
function chooseWall(i) {
  const w = WALLS[i], key = 'wall' + i;
  if (w.price && !C.items[key]) { if (C.cash < w.price) return A.toast(`That wallpaper costs ${money(w.price)}.`); addCash(-w.price); C.items[key] = true }
  C.room.wall = i; save(); if (i) { if (wallMat.map) wallMat.map.dispose(); wallMat.map = wallTex(i); wallMat.needsUpdate = true } setWallTheme(i); refresh();
}
function drawCork() {
  const x = cork.c.getContext('2d'), W = 1024, H = 768; corkRows = [];
  x.fillStyle = '#b8864f'; x.fillRect(0, 0, W, H); for (let k = 0; k < 3000; k++) { x.fillStyle = `rgba(${90 + Math.random() * 60},${60 + Math.random() * 40},30,.35)`; x.fillRect(Math.random() * W, Math.random() * H, 3, 3) }
  x.fillStyle = '#fff6e0'; x.fillRect(30, 20, W - 60, 86); x.fillStyle = '#d0141b'; x.font = '50px "Permanent Marker",cursive'; x.textAlign = 'left'; x.fillText('WISH LIST', 50, 82); x.textAlign = 'right'; x.fillStyle = '#170707'; x.font = '40px "Archivo Black",sans-serif'; x.fillText(money(C.cash), W - 50, 80);
  const all = [...ITEMS.map(i => ({ ...i, kind: 'item' })), ...WALLS.map((w, i) => ({ id: 'wall' + i, name: 'Wallpaper: ' + w.name, price: w.price, kind: 'wall', i }))];
  all.forEach((it, k) => { const col = k % 2, row = k >> 1, x0 = 40 + col * 482, y0 = 124 + row * 90, have = it.kind === 'item' ? owned(it.id) : (it.price === 0 || C.items[it.id]), cur = it.kind === 'wall' && C.room.wall === it.i;
    x.save(); x.translate(x0 + 225, y0 + 40); x.rotate(((k * 37) % 7 - 3) * .006); x.fillStyle = cur ? '#ffd23f' : have ? '#d9f2df' : '#fffdf5'; x.fillRect(-225, -38, 450, 78);
    x.fillStyle = '#d0141b'; x.beginPath(); x.arc(0, -34, 7, 0, 6.3); x.fill(); x.fillStyle = '#170707'; x.textAlign = 'left'; x.font = '800 24px Archivo,sans-serif'; x.fillText((it.ico ? it.ico + ' ' : '') + it.name, -210, -2, 300); x.font = '700 15px Archivo,sans-serif'; x.fillStyle = ['#b5401f', '#1d6b5a', '#6a4c93'][it.kind === 'wall' ? 2 : it.cat]; x.fillText((it.kind === 'wall' ? 'WALLS & DECOR' : CATS[it.cat].toUpperCase()), -210, 26); x.fillStyle = '#170707';
    x.font = '22px "Archivo Black",sans-serif'; x.textAlign = 'right'; x.fillText(it.kind === 'wall' ? (cur ? 'ON' : have ? 'USE' : money(it.price)) : have ? 'OWNED ✓' : money(it.price), 212, 24); x.restore();
    corkRows.push([x0, y0, x0 + 450, y0 + 80, () => it.kind === 'item' ? (have ? A.toast(`You've already got the ${it.name.toLowerCase()}`) : buyItem(it.id)) : chooseWall(it.i)]) });
  cork.t.needsUpdate = true;
}
export function renderHomePanel() {
  const el = document.getElementById('hbody'); if (!el) return;
  let h = `<p class="hint">Wallet <b>${money(C.cash)}</b> · ${C.owned.length} records on your wall · TV high score ${C.tvHi}</p>`;
  ITEMS.forEach((it, i) => { if (i === 0 || ITEMS[i - 1].cat !== it.cat) h += `<h3>${CATS[it.cat]}</h3>`; h += `<div class="shelf"><div class="hd"><span>${it.ico} ${A.esc(it.name)}</span>${owned(it.id) ? '<span class="hint">Owned ✓</span>' : `<button class="b y" data-h="i:${it.id}">${money(it.price)}</button>`}</div></div>` });
  h += '<h3>Walls & decor</h3><div class="chips">' + WALLS.map((w, i) => `<button class="chip" data-h="w:${i}" style="${C.room.wall === i ? 'background:#ffd23f;color:#170707' : ''}">${A.esc(w.name)}${w.price && !C.items['wall' + i] ? ' · ' + money(w.price) : ''}</button>`).join('') + '</div>';
  const list = ownedAlbums(); h += `<h3>Your records</h3>` + (list.length ? '<div class="chips">' + list.map(al => `<span class="chip">${A.esc(al.t)} · ${A.esc(al.a)}</span>`).join('') + '</div>' : '<p class="hint">Pick up any record at work and tap <b>Buy for home</b>, or drop it in the staff box on the counter.</p>');
  h += `<h3>Around the room</h3><ul class="help"><li><b>Telly:</b> tap the grey console to switch on, then tap the screen to play Scrobble Showdown '96. Beat your high score for a bonus.</li><li><b>Record wall:</b> pick up any record you own and play it on your record player.</li><li><b>Posters:</b> tap a frame to change it. Hang your own pictures from the Posters panel.</li><li><b>Wish list:</b> the pinboard by the door. Buy upgrades with your wages and tips.</li></ul>`;
  el.innerHTML = h;
}
function drawHof() { if (!hof) return; const x = hof.c.getContext('2d'), W = 768, H = 640, f = hallOfFame();
  x.fillStyle = '#1b1430'; x.fillRect(0, 0, W, H); x.strokeStyle = '#ffd23f'; x.lineWidth = 6; x.strokeRect(14, 14, W - 28, H - 28);
  x.fillStyle = '#ffd23f'; x.font = '52px "Permanent Marker",cursive'; x.textAlign = 'center'; x.fillText('HALL OF FAME', W / 2, 74);
  x.fillStyle = '#9fd8c4'; x.font = '24px Archivo,sans-serif'; x.fillText(`${f.rank} · ${f.rep} · best shift ${money(f.best)}`, W / 2, 112, W - 60);
  x.textAlign = 'left'; let y = 160; const line = (t, col = '#f2efe6', sz = 24) => { x.fillStyle = col; x.font = `${sz}px Archivo,sans-serif`; x.fillText(t, 40, y, W - 80); y += sz + 10 };
  line(`VIP regulars: ${f.vips.length ? f.vips.join(', ') : 'none yet'}`, '#ffb3d1'); line(`Signed records: ${f.signed.length ? f.signed.slice(0, 3).join(' · ') + (f.signed.length > 3 ? ' …' : '') : 'none yet'}`, '#ffe08a');
  y += 6; x.fillStyle = '#ffd23f'; x.font = '30px "Permanent Marker",cursive'; x.fillText('Milestones', 40, y); y += 38;
  MILESTONES.forEach(([t, fn]) => { const [a, b] = fn(); line(`${a >= b ? '🏆' : '○'} ${t}  ${Math.min(a, b)}/${b}`, a >= b ? '#5bd17a' : '#c9c4b5', 21) });
  hof.t.needsUpdate = true }
function refresh() { drawCork(); renderHomePanel(); drawHof() }

/* ---------------------------------------------------------------
   MOVING AROUND
   --------------------------------------------------------------- */
function walk(x, z) {
  if (!(x > X0 + .35 && x < X1 - .3 && z > Z0 + .3 && z < Z1 - .3)) return false;
  if (x > 17.9 && z < -5.3) return false;                       // bed
  if (x > 17.3 && x < 17.8 && z < -7.0) return false;           // subwoofer
  if (x > 14.7 && x < 15.8 && z > -2.95) return false;          // drawers + telly
  if (x > 16.3 && x < 16.6 && z > -2.85) return false;          // keyboard
  if (x < 14.65 && z < -4.6 && z > -6.2) return false;          // desk
  if (x < 15.25 && z < -6.25) return false;                     // drum kit
  if (x < 14.75 && z > -4.25 && z < -3.55) return false;        // cat tree
  if (x < 14.8 && z > -3.15) return false;                      // plant
  if (owned('fish') && x > 17.0 && x < 17.6 && z > -3.0) return false;
  if (owned('hifi') && z > -2.95 && (x < 14.55 || (x > 15.8 && x < 16.2))) return false;
  return true;
}
export function goHome() { A.openPanel(null); A.teleport(ARRIVE[0], ARRIVE[1], 0); setFrames(); renderWall(); refresh() }

/* ---------------------------------------------------------------
   INIT + PER FRAME
   --------------------------------------------------------------- */
let tvBlinkT = 0, fairyF = -1;
export function init(api) {
  A = api; THREE = api.THREE;
  buildRoom(); buildUpgrades(); renderWall(); drawTV(); drawCork(); renderHomePanel(); drawHof();
  const E = A.EXT;
  if (E.wallSeg) E.wallSeg.push([X0, Z0, X1, Z0], [X1, Z0, X1, Z1], [X1, Z1, X0, Z1], [X0, Z1, X0, Z0]);
  E.goHome = goHome; E.arriveHome = () => { setFrames(); renderWall(); refresh() };
  E.walk.push(walk);
  E.pads.push(pad => { pad(17.6, -3.05, 'Back to work', A.goShop) });
  E.slotFor.push(al => A.areaOf(A.dolly.position.x) === 'home' ? wallSlots.find(m => m.userData.album === al) || null : null);
  E.rerender.push(al => { if (C.owned.includes(al.key)) renderWall() });
  E.pick.halloffame = () => { drawHof(); A.toast(`Hall of Fame: ${hallOfFame().done.length} of ${MILESTONES.length} milestones`) };
  E.pick.tv = (h, hit) => tvPress(hit.uv && hit.uv.x > .5 ? 1 : 0);
  E.pick.console = () => togglePower();
  E.pick.bed = () => sleep();
  E.pick.homecat = (h, hit) => { A.SFX && A.SFX.play('purr', { obj: hit.object, vol: .7 }); A.toast(['🐈‍⬛ Purrrr…', '🐈 One eye opens. Then closes again.', '🐈 A sleepy chirp.', '🐈 Stretches, and goes straight back to sleep.'][Math.floor(Math.random() * 4)]) };
  E.pick.homepage = (h, hit) => { const pages = Math.max(1, Math.ceil(ownedAlbums().length / 18)); wallPage = (wallPage + hit.object.userData.dir + pages) % pages; renderWall() };
  E.pick.homeframe = (h, hit) => { const i = hit.object.userData.i, n = A.posterPool().length; if (!n) return; C.frames[i] = ((C.frames[i] ?? i) + 1) % n; save(); setFrame(i) };
  E.pick.catalogue = (h, hit) => { if (!hit.uv) return; const px = hit.uv.x * 1024, py = (1 - hit.uv.y) * 768, r = corkRows.find(([a, b, c, d]) => px >= a && px <= c && py >= b && py <= d); if (r) r[4](); else { renderHomePanel(); A.openPanel('phome') } };
  E.acts.push((acts, area, held) => {
    if (area === 'home') { if (!held) { acts.unshift(['Wish list', 'y', () => { renderHomePanel(); A.openPanel('phome') }]); acts.push(['🛏 Sleep till morning', '', () => sleep()]) } }
    else if (!held && !(window.WORK && window.WORK.SH)) acts.push(['🏠 Go home', '', goHome]);
  });
  E.tick.push((dt, now) => {
    const t = now / 1000;
    if (A.playing && A.playing.platter === homePlatter) homeArm.rotation.y += (-.42 - homeArm.rotation.y) * Math.min(1, dt * 3); else homeArm.rotation.y += (0 - homeArm.rotation.y) * Math.min(1, dt * 3);
    if (A.playing && A.playing.platter === homePlatter && !A.playing.preview && C.owned.includes(A.playing.al.key) && !C.spun.includes(A.playing.al.key)) { C.spun.push(A.playing.al.key); save(); A.toast(`First spin of “${A.playing.al.t}” at home!`) }
    if (A.areaOf(A.dolly.position.x) !== 'home') return;
    hofT -= dt; if (hofT <= 0) { hofT = 5; drawHof() }
    if (cones) { const on = A.playing && A.playing.platter === homePlatter, k = on ? 1 + Math.max(0, Math.sin(t * 13.5)) * .12 : 1; cones.forEach(c => c.scale.setScalar(k)) }
    if (G.mode === 'reveal') { G.t -= dt; if (G.t <= 0) { if (G.right) nextPair(); else G.mode = 'over'; drawTV() } }
    if (G.mode === 'q' && G.on) { G.tq -= dt; if (G.tq <= 0) { loseTV(true); drawTV() } else { G.tqd = (G.tqd || 0) - dt; if (G.tqd <= 0) { G.tqd = .2; drawTV() } } }
    tvBlinkT -= dt; if (tvBlinkT <= 0) { tvBlinkT = .5; G.blink++; if (G.mode === 'title' || G.mode === 'over') drawTV() }
    homeCats.forEach(g => { const b = g.userData.body; b.scale.y = .62 + Math.sin(t * 1.6 + g.userData.ph) * .02 });
    if (upg.lava) upg.lava.blobs.forEach((b, i) => { b.position.set(Math.sin(t * .7 + i) * .012, .14 + ((t * .05 + i * .33) % 1) * .2, Math.cos(t * .5 + i) * .012) });
    if (upg.disco) { upg.disco.b.rotation.y += dt * .8; upg.disco.l.position.set(16.75 + Math.cos(t) * 1.4, 1.5, -5 + Math.sin(t) * 1.4); upg.disco.l.color.setHSL((t * .1) % 1, 1, .6) }
    if (upg.fairy && Math.floor(t * 2) !== fairyF) { fairyF = Math.floor(t * 2); const c = new THREE.Color(), cols = [0xff5a63, 0xffd23f, 0x5bd17a, 0x3a86ff, 0xff4f9a]; for (let k = 0; k < upg.fairy.count; k++) upg.fairy.setColorAt(k, c.set(cols[(k + fairyF) % 5]).multiplyScalar(Math.random() < .2 ? .35 : 1)); upg.fairy.instanceColor.needsUpdate = true }
    fish.forEach(f => { const a = t * f.sp + f.ph; f.f.position.set(17.3 + Math.cos(a) * f.r, f.y + Math.sin(a * 1.7) * .02, -2.75 + Math.sin(a) * f.r * .7); f.f.rotation.y = -a });
  });
  listeners.owned.push(() => renderWall());
  listeners.cash.push(() => drawCork());
  document.getElementById('hbody').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; const [k, v] = b.dataset.h.split(':'); if (k === 'i') buyItem(v); else chooseWall(+v) });
  setTimeout(setFrames, 3000);
  window.HOME = { goHome, G, tvPress, togglePower, buyItem, chooseWall, wallSlots, ITEMS, tvTexture: () => tvT };
}
