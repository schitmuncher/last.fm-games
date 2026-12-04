/* Scrobble Records: HOME MODE, your 90s bedroom
   A room "across town" (x 14 to 19.5, z -7.5 to -2.5) you reach from the shop. It has:
   - a record wall showing every record you've bought from the staff box (pick them up like in the shop)
   - your own record player (records play here just like in the listening room)
   - a CRT telly with a games console: Scrobble Showdown '96, a higher-or-lower game about your plays
   - poster frames you can change by tapping them
   - upgrades from the catalogue pinboard, paid for with wages and tips from work.js
   Visuals are simple boxes and canvas textures on purpose, ready to be restyled. */
import { C, save, money, addCash, listeners, hallOfFame, MILESTONES, sleep } from './work.js';
import * as PROPS from './props.js';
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
  { name: 'Sage pinstripe', price: 0 },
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
  // floor, ceiling, walls
  const carpet = A.canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#4a4466'; x.fillRect(0, 0, w, h); for (let k = 0; k < 14000; k++) { x.fillStyle = ['rgba(90,80,130,.5)', 'rgba(40,34,62,.5)', 'rgba(120,110,160,.35)', 'rgba(25,181,165,.12)'][k % 4]; x.fillRect(Math.random() * w, Math.random() * h, 2, 2) } }, [5, 5]);
  const fl = plane(X1 - X0, Z1 - Z0, std(0xffffff, { map: carpet, roughness: 1 }), (X0 + X1) / 2, 0, (Z0 + Z1) / 2, 0, -Math.PI / 2); fl.receiveShadow = true; fl.userData = { type: 'floor' }; A.pickables.push(fl);
  ceilMat = std(0xeeeae0); plane(X1 - X0, Z1 - Z0, ceilMat, (X0 + X1) / 2, HH, (Z0 + Z1) / 2, 0, Math.PI / 2);
  wallMat = std(0xffffff, { map: wallTex(C.room.wall || 0), roughness: .9 });
  const wl = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), m = plane(len, HH, wallMat, (x0 + x1) / 2, HH / 2, (z0 + z1) / 2, Math.atan2(x0 - x1, z0 - z1) + Math.PI / 2); return m };
  wl(X0, Z0, X1, Z0); wl(X1, Z0, X1, Z1); wl(X1, Z1, X0, Z1); wl(X0, Z1, X0, Z0);
  const skirt = std(0xf6f2ea);[[X0, Z0, X1, Z0], [X1, Z0, X1, Z1], [X1, Z1, X0, Z1], [X0, Z1, X0, Z0]].forEach(([a, b, c, d]) => { const len = Math.hypot(c - a, d - b), m = bx(len, .1, .03, skirt, (a + c) / 2, .05, (b + d) / 2); m.rotation.y = Math.atan2(a - c, b - d) + Math.PI / 2 });
  // ceiling light
  const lamp = new THREE.PointLight(0xffd9a8, 4, 9, 1.6); lamp.position.set(16.75, HH - .35, -5); S.add(lamp);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .2, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xf3e3c3, emissive: 0xffc98a, emissiveIntensity: .55, side: THREE.DoubleSide, roughness: 1 })); drum.position.set(16.75, HH - .32, -5); S.add(drum);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.04, 12, 8), glowM(0xfff1d6)); bulb.position.set(16.75, HH - .34, -5); S.add(bulb); bx(.006, .2, .006, std(0x333333), 16.75, HH - .1, -5); bx(.12, .02, .12, std(0xf6f2ea), 16.75, HH - .01, -5);
  const hemi = new THREE.HemisphereLight(0xffe8d0, 0x2a1d52, .25); hemi.position.set(16.75, 2, -5); S.add(hemi);
  const moon = new THREE.PointLight(0x8fb4ff, .8, 4, 2); moon.position.set(X1 - .5, 1.6, -4.0); S.add(moon);
  const cove = std(0xf6f2ea);[[X0, Z0, X1, Z0], [X1, Z0, X1, Z1], [X1, Z1, X0, Z1], [X0, Z1, X0, Z0]].forEach(([a, b, c, d]) => { const len = Math.hypot(c - a, d - b), m = bx(len, .07, .07, cove, (a + c) / 2, HH - .035, (b + d) / 2); m.rotation.y = Math.atan2(a - c, b - d) + Math.PI / 2 });
  const border = A.canvasTex(1024, 64, (x, w, h) => { x.fillStyle = '#2f5d62'; x.fillRect(0, 0, w, h); for (let k = 0; k < w; k += 64) { x.fillStyle = '#e8b04a'; x.beginPath(); x.moveTo(k, 52); x.lineTo(k + 32, 12); x.lineTo(k + 64, 52); x.closePath(); x.fill(); x.fillStyle = '#d96c75'; x.beginPath(); x.arc(k + 32, 40, 7, 0, 6.3); x.fill() } x.fillStyle = '#f6f2ea'; x.fillRect(0, 0, w, 5); x.fillRect(0, h - 5, w, 5) }, [6, 1]);
  const bm = new THREE.MeshStandardMaterial({ map: border, roughness: .9 });[[X0, Z0, X1, Z0], [X1, Z0, X1, Z1], [X1, Z1, X0, Z1], [X0, Z1, X0, Z0]].forEach(([a, b, c, d]) => { const len = Math.hypot(c - a, d - b); plane(len, .12, bm, (a + c) / 2 + (a === c ? (a === X0 ? .006 : -.006) : 0), 1.02, (b + d) / 2 + (b === d ? (b === Z0 ? .006 : -.006) : 0), Math.atan2(a - c, b - d) + Math.PI / 2) });
  // door (the way back to work)
  bx(.95, 2.05, .05, std(0x7a4b2a), 18.4, 1.025, Z1 - .03); bx(.06, .06, .08, std(0xd8a84e, { metalness: .8, roughness: .3 }), 18.05, 1, Z1 - .08);
  // window with a night street
  const night = A.canvasTex(512, 384, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a1030'); g.addColorStop(1, '#2a1838'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let k = 0; k < 80; k++) { x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(Math.random() * w, Math.random() * h * .5, 1.5, 1.5) } x.fillStyle = '#f5f0d0'; x.beginPath(); x.arc(400, 70, 26, 0, 6.3); x.fill();
    x.fillStyle = '#05060f'; for (let bxx = 0; bxx < w; bxx += 70) { const bh = 80 + Math.random() * 120; x.fillRect(bxx, h - bh, 64, bh); for (let wy = h - bh + 12; wy < h - 10; wy += 22)for (let wx = bxx + 8; wx < bxx + 56; wx += 16)if (Math.random() > .6) { x.fillStyle = 'rgba(255,200,110,.7)'; x.fillRect(wx, wy, 8, 11); x.fillStyle = '#05060f' } } });
  plane(1.1, .8, new THREE.MeshBasicMaterial({ map: night }), X1 - .01, 1.55, -4.0, -Math.PI / 2);
  const dayT = A.canvasTex(512, 384, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#78b4e8'); g.addColorStop(1, '#d6e8f4'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,250,220,.95)'; x.beginPath(); x.arc(90, 70, 30, 0, 6.3); x.fill();
    for (let k = 0; k < 4; k++) { x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.ellipse(160 + k * 110, 60 + (k % 2) * 30, 50, 14, 0, 0, 6.3); x.fill() } const cols = ['#b6876a', '#9c6f57', '#c9b29a', '#8f8a82']; for (let bxx = 0; bxx < w; bxx += 70) { const bh = 80 + ((bxx * 13) % 110); x.fillStyle = cols[(bxx / 70 | 0) % 4]; x.fillRect(bxx, h - bh, 64, bh) } });
  const dayWin = plane(1.1, .8, new THREE.MeshBasicMaterial({ map: dayT, transparent: true, opacity: 0 }), X1 - .012, 1.55, -4.0, -Math.PI / 2); dayWin.visible = false;
  A.EXT.daylight.push(k => { dayWin.material.opacity = k; dayWin.visible = k > .01; moon.intensity = .8 * (1 - k); moon.color.setRGB(.56 + k * .44, .7 + k * .28, 1) });
  const wf = std(0xf6f2ea);[[0, .43, 1.2, .05], [0, -.43, 1.2, .05], [.58, 0, .05, .9], [-.58, 0, .05, .9], [0, 0, .03, .86]].forEach(([dz, dy, w, h]) => bx(.06, h, w, wf, X1 - .03, 1.55 + dy, -4.0 + dz));
  // bed along the back-right corner
  PROPS.load('bed').then(o => { o.position.set(18.97, 0, -6.47); S.add(o) }).catch(() => { bx(1.05, .32, 2.05, std(0x5a3a22), 18.95, .16, -6.45); bx(.98, .16, 1.98, std(0xf2efe6), 18.95, .4, -6.45) });
  PROPS.load('cabinet_small', { scale: .46 }).then(o => { o.position.set(18.1, 0, -7.22); S.add(o) }).catch(() => {});
  PROPS.load('lamp_table', { scale: .36, light: false }).then(o => { o.position.set(18.0, .46, -7.25); S.add(o) }).catch(() => {});
  const bl = new THREE.PointLight(0xffb86b, 1.4, 3.2, 2); bl.position.set(18.0, .78, -7.15); S.add(bl);
  const clk = A.canvasTex(128, 64, (x, w, h) => { x.fillStyle = '#111'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff2a2a'; x.font = 'bold 44px "Courier New",monospace'; x.textAlign = 'center'; x.fillText('12:00', w / 2, 46) });
  bx(.13, .07, .06, std(0x222222), 18.2, .495, -7.1); plane(.1, .05, new THREE.MeshBasicMaterial({ map: clk }), 18.2, .497, -7.069);
  PROPS.load('armchair', { scale: .5 }).then(o => { o.position.set(18.95, 0, -3.35); o.rotation.y = -Math.PI / 2 - .5; S.add(o) }).catch(() => {});
  PROPS.load('cactus_small', { scale: .34 }).then(o => { o.position.set(X1 - .12, 1.15, -3.7); S.add(o) }).catch(() => {});
  // rainbow chevron duvet, like the concept art
  const duvet = A.canvasTex(256, 256, (x, w, h) => { const cols = ['#f25c54', '#f7b267', '#f4e285', '#7bc8a4', '#4f9dde', '#9b6fd6', '#ef7fb6']; for (let r = -1; r < 10; r++) { x.strokeStyle = cols[(r + 7) % 7]; x.lineWidth = 18; x.beginPath(); for (let k = 0; k <= 8; k++) x.lineTo(k * 32, r * 28 + (k % 2 ? 14 : -14)); x.stroke() } });
  const throwM = new THREE.Mesh(new RoundedBoxGeometry(.98, .04, .7, 2, .02), std(0xffffff, { map: duvet })); throwM.position.set(18.97, .43, -5.85); S.add(throwM); // rainbow throw over the end of the bed
  // curtains and a boombox
  [-1, 1].forEach(s2 => bx(.04, 1.15, .32, std(0x56693a, { roughness: 1 }), X1 - .06, 1.5, -4.0 + s2 * .72));
  PROPS.load('boombox').then(o => { o.position.set(X0 + .27, .75, -6.25); o.rotation.y = Math.PI / 2; S.add(o) }).catch(() => {});
  // TV unit, CRT telly, console
  const tvW = std(0x6b4628, { roughness: .6 }); const cab = new THREE.Mesh(new RoundedBoxGeometry(1.5, .8, .5, 2, .02), tvW); cab.position.set(16.35, .4, -7.22); S.add(cab);
  const cabF = A.canvasTex(512, 256, (x, w, h) => { x.fillStyle = '#4d311b'; x.fillRect(0, 0, w, h); x.fillStyle = '#1a1a1e'; x.fillRect(24, 22, 300, 70); x.fillStyle = '#7dff9a'; x.font = 'bold 30px "Courier New",monospace'; x.fillText('12:00', 210, 66); x.fillStyle = '#555'; x.fillRect(40, 44, 140, 8);
    ['#c0392b', '#2c3e50', '#27ae60', '#8e44ad', '#d35400', '#16a085', '#f39c12'].forEach((c, k) => { x.fillStyle = c; x.fillRect(30 + k * 40, 120, 34, 120); x.fillStyle = '#f6f2ea'; x.fillRect(33 + k * 40, 150, 28, 40) });
    x.strokeStyle = '#2a1a0e'; x.lineWidth = 6; x.strokeRect(350, 12, 150, 232); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(356, 18, 138, 220); x.fillStyle = '#c9a24a'; x.fillRect(362, 120, 8, 30) });
  plane(1.44, .72, new THREE.MeshStandardMaterial({ map: cabF, roughness: .7 }), 16.35, .4, -6.968);
  const tvBody = new THREE.Mesh(new RoundedBoxGeometry(.76, .6, .52, 3, .04), std(0x2b2b2b, { roughness: .45 })); tvBody.position.set(16.1, 1.1, -7.2); S.add(tvBody);
  bx(.54, .4, .16, std(0x1f1f1f), 16.1, 1.12, -7.48);
  bx(.08, .02, .04, std(0x888888, { metalness: .8 }), 16.42, 1.415, -7.2); bx(.008, .3, .008, std(0xaaaaaa, { metalness: .9 }), 16.4, 1.56, -7.25).rotation.z = .5; bx(.008, .3, .008, std(0xaaaaaa, { metalness: .9 }), 16.44, 1.56, -7.25).rotation.z = -.5;
  tvC = document.createElement('canvas'); tvC.width = 512; tvC.height = 384; tvT = new THREE.CanvasTexture(tvC); tvT.colorSpace = THREE.SRGBColorSpace;
  const scr = plane(.62, .46, new THREE.MeshBasicMaterial({ map: tvT }), 16.1, 1.1, -6.937); scr.userData = { type: 'tv' }; A.pickables.push(scr);
  tvLight = new THREE.PointLight(0x7fb0ff, 0, 3, 2); tvLight.position.set(16.1, 1.1, -6.5); S.add(tvLight);
  const con = bx(.3, .07, .22, std(0x8d8d92, { roughness: .5 }), 16.85, .835, -7.2); con.userData = { type: 'console' }; A.pickables.push(con);
  bx(.12, .015, .06, std(0x555555), 16.82, .875, -7.2);
  consoleLed = new THREE.Mesh(new THREE.SphereGeometry(.008, 8, 6), glowM(0x330000)); consoleLed.position.set(16.95, .85, -7.088); S.add(consoleLed);
  const pad = bx(.16, .03, .09, std(0x7a7a80), 16.6, .815, -7.02); pad.rotation.y = .4;
  // sideboard, record player, record wall on the left wall
  bx(.48, .75, 2.6, std(0x8a5a2b), X0 + .26, .375, -5.8);
  const deck = new THREE.Group(); deck.position.set(X0 + .3, .76, -5.0); deck.rotation.y = Math.PI / 2; S.add(deck);
  bx(.46, .08, .36, std(0x2a1a12, { roughness: .4 }), 0, .04, 0, deck);
  homePlatter = new THREE.Group(); homePlatter.position.set(-.05, .09, 0); deck.add(homePlatter);
  const pm = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .02, 40), std(0x888888, { metalness: .8, roughness: .3 })); homePlatter.add(pm);
  homeArm = new THREE.Group(); homeArm.position.set(.17, .1, -.12); deck.add(homeArm); bx(.012, .012, .23, std(0xcccccc, { metalness: .8, roughness: .3 }), 0, .02, .11, homeArm);
  const dh = new THREE.Mesh(new THREE.BoxGeometry(.6, .4, .5), new THREE.MeshBasicMaterial({ visible: false })); dh.position.y = .12; dh.userData = { type: 'deck', platter: homePlatter }; deck.add(dh); A.pickables.push(dh);
  A.EXT.decks.push(homePlatter);
  // record wall: 3 rows of 6, facing into the room
  const edge = A.M.edge, SLV = new THREE.BoxGeometry(.3, .3, .008);
  for (let k = 0; k < 18; k++) { const m = new THREE.Mesh(SLV, [edge, edge, edge, edge, new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }), edge]);
    m.position.set(X0 + .03, 1.95 - Math.floor(k / 6) * .36, -5.05 - (k % 6) * .34); m.rotation.y = Math.PI / 2; m.userData = { type: 'record', home: true, k }; S.add(m); A.pickables.push(m); A.EXT.slots.push(m); wallSlots.push(m) }
  [-1, 1].forEach(dir => { const t = A.canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(64, 64, 60, 0, 6.3); x.fill(); x.fillStyle = '#170707'; x.font = '96px "Archivo Black",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(dir < 0 ? '‹' : '›', 64, 70) });
    const b = new THREE.Mesh(new THREE.CircleGeometry(.08, 24), new THREE.MeshBasicMaterial({ map: t })); b.position.set(X0 + .02, 2.35, dir < 0 ? -5.05 : -6.75); b.rotation.y = Math.PI / 2; b.userData = { type: 'homepage', dir }; S.add(b); A.pickables.push(b) });
  const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 128; const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
  wallSign = { c: sc, t: st }; plane(1.4, .175, new THREE.MeshBasicMaterial({ map: st, transparent: true }), X0 + .02, 2.35, -5.9, Math.PI / 2);
  // poster frames (tap to change)
  [[15.0, 1.55, Z0 + .02, 0], [17.7, 1.6, Z0 + .02, 0], [15.3, 1.6, Z1 - .02, Math.PI], [X1 - .02, 1.55, -2.95, -Math.PI / 2]].forEach(([x, y, z, ry], i) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; S.add(g); bx(.66, .88, .03, std(0x111111), 0, 0, 0, g);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(.6, .8), new THREE.MeshBasicMaterial({ color: 0x333333 })); art.position.z = .017; art.userData = { type: 'homeframe', i }; g.add(art); A.pickables.push(art); frames.push(art) });
  // catalogue pinboard
  const cc = document.createElement('canvas'); cc.width = 1024; cc.height = 768; const ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace;
  bx(1.28, .98, .03, std(0x6b4a2a), 16.75, 1.5, Z1 - .02);
  const cm = plane(1.2, .9, new THREE.MeshBasicMaterial({ map: ct }), 16.75, 1.5, Z1 - .04, Math.PI); cm.userData = { type: 'catalogue' }; A.pickables.push(cm);
  cork = { c: cc, t: ct };
  // hall of fame on the front wall, by the door
  const hc = document.createElement('canvas'); hc.width = 768; hc.height = 640; const ht = new THREE.CanvasTexture(hc); ht.colorSpace = THREE.SRGBColorSpace; hof = { c: hc, t: ht };
  bx(.03, .82, .96, std(0xb08a2e, { metalness: .6, roughness: .35 }), X0 + .015, 1.78, -3.4); const hm = plane(.9, .75, new THREE.MeshBasicMaterial({ map: ht }), X0 + .035, 1.78, -3.4, Math.PI / 2); hm.userData = { type: 'halloffame' }; A.pickables.push(hm);
  A.addContactShadow(18.95, .003, -6.45, 1.3, 2.3); A.addContactShadow(16.35, .003, -7.2, 1.7, .7); A.addContactShadow(X0 + .3, .003, -5.8, .7, 2.8);
}

/* ---------------------------------------------------------------
   UPGRADES (built when bought)
   --------------------------------------------------------------- */
function buildUpgrades() {
  const S = A.scene;
  if (owned('stars') && !upg.stars) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xb8f5a0, transparent: true, opacity: .75 }); for (let k = 0; k < 70; k++) { const s = new THREE.Mesh(new THREE.CircleGeometry(.007 + Math.random() * .01, 5), m); s.position.set(X0 + .3 + Math.random() * (X1 - X0 - .6), HH - .005, Z0 + .3 + Math.random() * (Z1 - Z0 - .6)); s.rotation.x = Math.PI / 2; g.add(s) } S.add(g); upg.stars = g; ceilMat.color.set(0x1d1f4a) }
  if (owned('lava') && !upg.lava) { const g = new THREE.Group(); g.position.set(X0 + .28, .75, -6.85); S.add(g);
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
  if (owned('fish') && !upg.fish) { bx(.5, .7, .4, std(0x2a2a2e), 14.4, .35, -2.95); const tank = new THREE.Mesh(new THREE.BoxGeometry(.48, .34, .36), new THREE.MeshStandardMaterial({ color: 0x3fa9f5, transparent: true, opacity: .35, roughness: .1 })); tank.position.set(14.4, .88, -2.95); A.scene.add(tank);
    const l = new THREE.PointLight(0x3fa9f5, .8, 1.8, 2); l.position.set(14.4, 1.1, -2.95); S.add(l);
    for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(.018, .05, 6), glowM([0xff8c1a, 0xffd23f, 0xff4f9a][k % 3])); f.rotation.z = Math.PI / 2; S.add(f); fish.push({ f, r: .07 + Math.random() * .1, sp: .6 + Math.random(), ph: Math.random() * 6, y: .8 + Math.random() * .14 }) } upg.fish = tank }
  if (owned('hifi') && !upg.hifi) { [-7.25, -4.25].forEach(z => { bx(.36, 1.0, .34, std(0x161616, { roughness: .5 }), X0 + .25, .5, z);[.72, .35].forEach((y, k) => { const c = new THREE.Mesh(new THREE.CircleGeometry(k ? .12 : .07, 24), std(0x333333, { metalness: .4 })); c.position.set(X0 + .431, y, z); c.rotation.y = Math.PI / 2; A.scene.add(c); (cones = cones || []).push(c) }) }); upg.hifi = true }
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
function beepTV(f) { A.SFX && A.SFX.play('blip', { at: new THREE.Vector3(16.1, 1.1, -6.9), rate: f / 660, vol: .6 }) }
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
  C.room.wall = i; save(); if (wallMat.map) wallMat.map.dispose(); wallMat.map = wallTex(i); wallMat.needsUpdate = true; refresh();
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
  if (!(x > X0 + .62 && x < X1 - .35 && z > Z0 + .35 && z < Z1 - .35)) return false;
  if (x > 18.3 && z < -5.3) return false;            // bed
  if (x > 15.45 && x < 16.95 && z < -6.85) return false; // TV unit
  if (owned('fish') && x < 14.8 && z > -3.3) return false;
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
  E.goHome = goHome;
  E.walk.push(walk);
  E.pads.push(pad => { pad(1.7, -1.1, 'Go home', goHome); pad(17.6, -3.05, 'Back to work', A.goShop) });
  E.slotFor.push(al => A.areaOf(A.dolly.position.x) === 'home' ? wallSlots.find(m => m.userData.album === al) || null : null);
  E.rerender.push(al => { if (C.owned.includes(al.key)) renderWall() });
  E.pick.halloffame = () => { drawHof(); A.toast(`Hall of Fame: ${hallOfFame().done.length} of ${MILESTONES.length} milestones`) };
  E.pick.tv = (h, hit) => tvPress(hit.uv && hit.uv.x > .5 ? 1 : 0);
  E.pick.console = () => togglePower();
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
    if (upg.lava) upg.lava.blobs.forEach((b, i) => { b.position.set(Math.sin(t * .7 + i) * .012, .14 + ((t * .05 + i * .33) % 1) * .2, Math.cos(t * .5 + i) * .012) });
    if (upg.disco) { upg.disco.b.rotation.y += dt * .8; upg.disco.l.position.set(16.75 + Math.cos(t) * 1.4, 1.5, -5 + Math.sin(t) * 1.4); upg.disco.l.color.setHSL((t * .1) % 1, 1, .6) }
    if (upg.fairy && Math.floor(t * 2) !== fairyF) { fairyF = Math.floor(t * 2); const c = new THREE.Color(), cols = [0xff5a63, 0xffd23f, 0x5bd17a, 0x3a86ff, 0xff4f9a]; for (let k = 0; k < upg.fairy.count; k++) upg.fairy.setColorAt(k, c.set(cols[(k + fairyF) % 5]).multiplyScalar(Math.random() < .2 ? .35 : 1)); upg.fairy.instanceColor.needsUpdate = true }
    fish.forEach(f => { const a = t * f.sp + f.ph; f.f.position.set(14.4 + Math.cos(a) * f.r, f.y + Math.sin(a * 1.7) * .02, -2.95 + Math.sin(a) * f.r * .7); f.f.rotation.y = -a });
  });
  listeners.owned.push(() => renderWall());
  listeners.cash.push(() => drawCork());
  document.getElementById('hbody').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; const [k, v] = b.dataset.h.split(':'); if (k === 'i') buyItem(v); else chooseWall(+v) });
  setTimeout(setFrames, 3000);
  window.HOME = { goHome, G, tvPress, togglePower, buyItem, chooseWall, wallSlots, ITEMS, tvTexture: () => tvT };
}
