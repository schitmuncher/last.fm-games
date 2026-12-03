/* Scrobble Records: YOUR ROOM (passthrough mixed reality).
   On Quest the shop disappears and you see your real room. Add a turntable, a shelf of the records
   you own, posters, a telly, lamps and furniture (KayKit, CC0), then move them around or remove them.
   - Left menu button → Room tab: add things, move or remove them, undo, put the whole layout where you stand.
   - Moving: point at a thing and pull the trigger to pick it up; it follows your pointer (snapping to real
     surfaces when the headset can see them). Right stick left/right turns it, up/down raises or pushes it.
     Pull the trigger again to put it down.
   - The layout is saved on this device. If the headset supports anchors it stays put between visits;
     otherwise it's placed relative to where you start, and "Room here" lines it back up. */
import * as PROPS from './props.js';

let A, THREE, root = null, EXT = null;
export let active = false;
let wantMR = false, editing = false, tool = 'move', carry = null, page = 'main', addPage = 0, undo = [];
const items = [], hitSrc = new Map(), hiddenList = [];
let saved = null, anchor = null, needAnchor = false, lastSave = 0;
const LSK = 'ss-mr-v1', ANK = 'ss-mr-anchor';
const env = {};

const GAME = {
  deck: { name: 'Turntable', place: 'surface' }, records: { name: 'Record shelf', place: 'floor' }, tv: { name: 'CRT telly + console', place: 'surface' },
  poster: { name: 'Poster', place: 'wall' }, neon: { name: 'Neon name sign', place: 'wall' }, lava: { name: 'Lava lamp', place: 'surface' },
  disco: { name: 'Disco ball', place: 'ceiling' }, speaker: { name: 'Speaker', place: 'floor' },
};
const defOf = t => GAME[t] || PROPS.CATALOGUE[t] || { name: t, place: 'floor' };
const ALLT = () => [...Object.keys(GAME), ...Object.keys(PROPS.CATALOGUE)];

/* ---------------------------------------------------------------- building things */
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...o });
function bx(w, h, d, m, x, y, z, p) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b }
function pick(o, item, ud) { o.userData = { ...ud, mrItem: item }; A.pickables.push(o); item.userData.picks.push(o); return o }
function ownedList() { const W = window.WORK, keys = W ? W.C.owned : []; let l = keys.map(k => A.byKey.get(k)).filter(Boolean); if (!l.length && A.QS.free) l = A.ALB.slice(0, 24); return l }

async function build(t, data = {}) {
  const g = new THREE.Group(); g.userData = { mr: true, t, picks: [], data, decks: [], speakers: [], slots: [], anim: null };
  if (t === 'deck') {
    bx(.46, .08, .36, std(0x2a1a12, { roughness: .4 }), 0, .04, 0, g);
    const P = new THREE.Group(); P.position.set(-.05, .09, 0); g.add(P); P.add(new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .02, 40), std(0x888888, { metalness: .8, roughness: .3 })));
    const arm = new THREE.Group(); arm.position.set(.17, .1, -.12); g.add(arm); bx(.012, .012, .23, std(0xcccccc, { metalness: .8, roughness: .3 }), 0, .02, .11, arm);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(.5, .25, .4), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .1; g.add(hit); pick(hit, g, { type: 'deck', platter: P });
    g.userData.decks.push(P); g.userData.anim = dt => { if (A.playing && A.playing.platter === P) P.rotation.y -= dt * 3.5 };
  } else if (t === 'records') {
    const wood = std(0x8a5a2b); bx(1.1, .95, .32, wood, 0, .475, 0, g); bx(1.04, .02, .3, std(0x5a3a22), 0, .5, .01, g);
    const edge = A.M.edge, SLV = new THREE.BoxGeometry(.3, .3, .008);
    for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(SLV, [edge, edge, edge, edge, new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }), edge]); m.position.set(-.34 + (k % 3) * .34, k < 3 ? .74 : .27, .168); m.rotation.x = -.12; g.add(m); pick(m, g, { type: 'record', mr: true, k }); g.userData.slots.push(m) }
    const sc = A.canvasTex(512, 64, (x, w, h) => { x.fillStyle = '#ffd23f'; x.fillRect(0, 0, w, h); x.fillStyle = '#170707'; x.font = '40px "Archivo Black",sans-serif'; x.textAlign = 'center'; x.fillText('MY RECORDS', w / 2, 46) });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(.6, .075), new THREE.MeshBasicMaterial({ map: sc })); sm.position.set(0, .985, .14); g.add(sm);
    [-1, 1].forEach(dir => { const b = new THREE.Mesh(new THREE.CircleGeometry(.05, 20), new THREE.MeshBasicMaterial({ map: A.canvasTex(128, 128, (x) => { x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(64, 64, 60, 0, 6.3); x.fill(); x.fillStyle = '#170707'; x.font = '90px "Archivo Black",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(dir < 0 ? '‹' : '›', 64, 70) }) })); b.position.set(dir * .48, .985, .165); g.add(b); pick(b, g, { type: 'mrpage', dir }) });
    g.userData.page = 0; renderShelf(g);
  } else if (t === 'tv') {
    bx(.74, .58, .5, std(0x2b2b2b, { roughness: .5 }), 0, .29, 0, g); bx(.54, .4, .18, std(0x1f1f1f), 0, .31, -.32, g);
    const tt = window.HOME && window.HOME.tvTexture ? window.HOME.tvTexture() : null;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(.6, .44), new THREE.MeshBasicMaterial(tt ? { map: tt } : { color: 0x111111 })); scr.position.set(0, .3, .252); g.add(scr); pick(scr, g, { type: 'tv' });
    const con = bx(.3, .07, .22, std(0x8d8d92, { roughness: .5 }), .58, .035, .05, g); pick(con, g, { type: 'console' });
  } else if (t === 'poster') {
    bx(.66, .88, .03, std(0x111111), 0, 0, 0, g); const art = new THREE.Mesh(new THREE.PlaneGeometry(.6, .8), new THREE.MeshBasicMaterial({ color: 0x333333 })); art.position.z = .017; g.add(art); pick(art, g, { type: 'mrposter' }); g.userData.art = art; setPoster(g, data.a || 0);
  } else if (t === 'neon') {
    const name = A.D && A.D.user ? (A.D.user === 'Samdiddysam' ? 'SAM' : A.D.user.toUpperCase().slice(0, 10)) : 'MY';
    const tx = A.canvasTex(1024, 256, (x, w, h) => { x.font = '120px "Permanent Marker",cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff3d7f'; x.shadowBlur = 40; x.fillStyle = '#ff3d7f'; for (let k = 0; k < 3; k++)x.fillText(`${name}'S ROOM`, w / 2, h / 2, w * .9); x.shadowBlur = 10; x.fillStyle = '#ffe6f0'; x.fillText(`${name}'S ROOM`, w / 2, h / 2, w * .9) });
    bx(1.0, .27, .02, std(0x14141a, { roughness: .4 }), 0, 0, 0, g); const n = new THREE.Mesh(new THREE.PlaneGeometry(.96, .24), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false })); n.position.z = .012; g.add(n);
    const l = new THREE.PointLight(0xff3d7f, 1, 2.5, 2); l.position.z = .3; g.add(l);
  } else if (t === 'lava') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, .1, 16), std(0xb0b0b8, { metalness: .8, roughness: .3 })); base.position.y = .05; g.add(base);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(.035, .06, .28, 16), new THREE.MeshBasicMaterial({ color: 0xff3d7f, transparent: true, opacity: .75 })); glass.position.y = .24; g.add(glass);
    const blobs = [0, 1, 2].map(() => { const b = new THREE.Mesh(new THREE.SphereGeometry(.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd23f })); g.add(b); return b });
    const l = new THREE.PointLight(0xff3d7f, 1.2, 2.5, 2); l.position.y = .3; g.add(l);
    let tt = Math.random() * 9; g.userData.anim = dt => { tt += dt; blobs.forEach((b, i) => b.position.set(Math.sin(tt * .7 + i) * .012, .14 + (Math.sin(tt * .45 + i * 2.1) * .5 + .5) * .18, Math.cos(tt * .6 + i) * .012)) };
  } else if (t === 'disco') {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.14, 2), std(0xdddddd, { metalness: 1, roughness: .12, flatShading: true })); g.add(b); bx(.005, .4, .005, std(0x999999), 0, .27, 0, g);
    const l = new THREE.PointLight(0xff4f9a, 1.5, 4, 2); g.add(l); let tt = 0; g.userData.anim = dt => { tt += dt; b.rotation.y += dt * .8; l.position.set(Math.cos(tt) * .4, -.3, Math.sin(tt) * .4); l.color.setHSL((tt * .1) % 1, .8, .6) };
  } else if (t === 'speaker') {
    bx(.3, .9, .3, std(0x161616, { roughness: .5 }), 0, .45, 0, g); const cones = [];
    [[.68, .07], [.33, .11]].forEach(([y, r]) => { const c = new THREE.Mesh(new THREE.CircleGeometry(r, 24), std(0x333333, { metalness: .4 })); c.position.set(0, y, .152); g.add(c); cones.push(c) });
    const src = new THREE.Object3D(); src.position.set(0, .6, .2); g.add(src); g.userData.speakers.push(src);
    g.userData.anim = () => { const on = !!A.playing, k = on ? 1 + Math.max(0, Math.sin(performance.now() / 74)) * .1 : 1; cones.forEach(c => c.scale.setScalar(k)) };
  } else {
    const o = await PROPS.load(t, { shadow: false }); g.add(o);
    // a big invisible box so the whole prop is easy to point at
    const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(.1, sz.x), Math.max(.06, sz.y), Math.max(.1, sz.z)), new THREE.MeshBasicMaterial({ visible: false })); hit.position.copy(c); g.add(hit); pick(hit, g, { type: 'mrprop' });
  }
  // every item can be pointed at for moving: a loose box around everything that has no pick of its own
  if (!g.userData.picks.length || t === 'neon' || t === 'lava' || t === 'disco' || t === 'speaker') {
    const b = new THREE.Box3().setFromObject(g), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(.12, sz.x), Math.max(.12, sz.y), Math.max(.12, sz.z)), new THREE.MeshBasicMaterial({ visible: false })); hit.position.copy(c).sub(g.position); g.add(hit); pick(hit, g, { type: 'mrprop' });
  }
  return g;
}
function renderShelf(g) {
  const list = ownedList(), per = 6, pages = Math.max(1, Math.ceil(list.length / per)); g.userData.page = ((g.userData.page % pages) + pages) % pages;
  g.userData.slots.forEach((m, k) => { const al = list[g.userData.page * per + k] || null; m.userData.album = al; m.visible = !!al && !A.isOut(al.key); if (al) { m.material[4].map = A.tex(al); m.material[4].needsUpdate = true; A.wantCover(al) } });
}
function setPoster(g, a) { const pool = A.posterPool(); if (!pool.length) return; const k = ((a % pool.length) + pool.length) % pool.length; g.userData.data.a = k; const art = g.userData.art; if (art.material.map) art.material.map.dispose(); art.material.map = A.texFrom(pool[k], .6 / .8); art.material.color.set(0xffffff); art.material.needsUpdate = true }

/* ---------------------------------------------------------------- adding, moving, removing */
async function add(t, pos, ry = 0, data = {}, fromSave) {
  const g = await build(t, data); g.position.copy(pos); g.rotation.y = ry; root.add(g); items.push(g);
  if (active) g.userData.decks.forEach(P => { if (!EXT.decks.includes(P)) EXT.decks.push(P) });
  if (!fromSave) save(); return g;
}
function removeItem(g, noUndo) {
  const i = items.indexOf(g); if (i < 0) return; items.splice(i, 1); root.remove(g);
  g.userData.picks.forEach(o => { const k = A.pickables.indexOf(o); if (k >= 0) A.pickables.splice(k, 1) });
  g.userData.decks.forEach(P => { if (A.playing && A.playing.platter === P) A.stop(); const k = EXT.decks.indexOf(P); if (k >= 0) EXT.decks.splice(k, 1) });
  if (!noUndo) { undo.push({ t: g.userData.t, p: g.position.clone(), r: g.rotation.y, d: { ...g.userData.data } }); if (undo.length > 10) undo.shift() }
  save();
}
function save() {
  saved = items.map(g => ({ t: g.userData.t, p: [g.position.x, g.position.y, g.position.z].map(v => Math.round(v * 1000) / 1000), r: Math.round(g.rotation.y * 1000) / 1000, d: g.userData.data }));
  A.LS.set(LSK, { items: saved, root: [root.position.x, root.position.z, root.rotation.y] }); lastSave = performance.now(); if (!anchor) needAnchor = true;
}
function itemOf(o) { while (o) { if (o.userData && o.userData.mrItem) return o.userData.mrItem; if (o.userData && o.userData.mr) return o; o = o.parent } return null }
const inMR = o => { while (o) { if (o === root) return true; o = o.parent } return false };
function stOf(h) { return A.ctrls.find(s => s.h === h) }
function rayOf(st) { const m = st.c.matrixWorld, o = new THREE.Vector3().setFromMatrixPosition(m), d = new THREE.Vector3(0, 0, -1).applyMatrix4(new THREE.Matrix4().extractRotation(m)); return [o, d] }
function startCarry(g, st) {
  if (carry) drop(); const [o] = rayOf(st); const wp = g.getWorldPosition(new THREE.Vector3());
  carry = { g, st, dist: Math.max(.5, o.distanceTo(wp)), lift: g.position.y, place: defOf(g.userData.t).place, spin: 0 };
  A.buzz(st.h, .4, 40); A.SFX.play('blip', { vol: .4, rate: 1.4 });
}
function drop() { if (!carry) return; A.buzz(carry.st.h, .5, 50); A.SFX.play('flip', { vol: .5 }); carry = null; save() }
function spawnInFront(t) {
  const st = A.ctrls.find(s => s.src && s.src.handedness === 'right') || A.ctrls.find(s => s.src); const cam = A.camera, p = new THREE.Vector3(), d = new THREE.Vector3();
  cam.getWorldPosition(p); cam.getWorldDirection(d); d.y = 0; d.normalize(); const pl = defOf(t).place;
  const at = p.clone().addScaledVector(d, 1.3); at.y = pl === 'wall' ? 1.5 : pl === 'ceiling' ? 2.2 : pl === 'surface' ? .75 : 0;
  root.worldToLocal(at); const ry = Math.atan2(-d.x, -d.z) - root.rotation.y;
  add(t, at, ry, t === 'poster' ? { a: Math.floor(Math.random() * 99) } : {}).then(g => { editing = true; tool = 'move'; if (st) startCarry(g, st); A.toast(`${defOf(t).name}: point where it goes and pull the trigger to put it down. Right stick turns it, or raises and pushes it.`) });
}
async function starter() {
  const cam = A.camera, p = new THREE.Vector3(), d = new THREE.Vector3(); cam.getWorldPosition(p); cam.getWorldDirection(d); d.y = 0; d.normalize();
  const side = new THREE.Vector3(-d.z, 0, d.x), ry = Math.atan2(-d.x, -d.z), P = (f, s, y) => { const v = p.clone().addScaledVector(d, f).addScaledVector(side, s); v.y = y; root.worldToLocal(v); return v };
  const r = ry - root.rotation.y;
  await add('cabinet', P(1.5, 0, 0), r, {}, true); await add('deck', P(1.5, 0, .5), r, {}, true); await add('records', P(1.5, -1.0, 0), r, {}, true);
  await add('speaker', P(1.5, .85, 0), r, {}, true); await add('speaker', P(1.5, -1.85, 0), r, {}, true); await add('poster', P(1.9, 0, 1.55), r, { a: 0 }, true); await add('lava', P(1.4, .4, .5), r, {}, true);
  save(); A.toast('Starter set added. Open the Room tab to move things around, add more or remove them.');
}

/* ---------------------------------------------------------------- session */
export async function start() {
  if (!navigator.xr) return A.toast('This browser has no WebXR');
  try {
    const s = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor'], optionalFeatures: ['hit-test', 'anchors', 'hand-tracking', 'plane-detection'] });
    wantMR = true; await A.renderer.xr.setSession(s);
  } catch (e) { wantMR = false; A.toast('Passthrough isn’t available here' + (e && e.message ? ': ' + e.message : '')) }
}
export function requestFromVR() {
  const s = A.renderer.xr.getSession(); A.LS.set('ss-mr-ask', 1); if (s) s.end();
  setTimeout(() => { const b = document.getElementById('bmr'); if (b) { b.hidden = false; b.classList.add('y'); b.scrollIntoView({ block: 'center' }) } A.toast('Tap “Your room (passthrough)” to switch: the headset needs a tap on the page to start passthrough.') }, 400);
}
function enter() {
  active = true; wantMR = false; editing = false; carry = null; page = 'main';
  const S = A.scene; hiddenList.length = 0;
  S.children.forEach(o => { if (o === root || o === A.dolly || o.userData.mrKeep) return; hiddenList.push([o, o.visible]); o.visible = false });
  env.bg = S.background; env.fog = S.fog; S.background = null; S.fog = null; env.cc = A.renderer.getClearAlpha(); A.renderer.setClearAlpha(0);
  A.dolly.position.set(0, 0, 0); A.dolly.rotation.set(0, 0, 0); root.visible = true;
  items.forEach(g => g.userData.decks.forEach(P => { if (!EXT.decks.includes(P)) EXT.decks.push(P) }));
  if (window.WORK && window.WORK.SH) window.WORK.endShift(true);
  const s = A.renderer.xr.getSession();
  if (s) {
  const addSrc = src => { if (s.requestHitTestSource && src.targetRaySpace) s.requestHitTestSource({ space: src.targetRaySpace }).then(hs => hitSrc.set(src, hs)).catch(() => {}) };
  try { [...s.inputSources].forEach(addSrc); s.addEventListener('inputsourceschange', e => { e.added.forEach(addSrc); e.removed.forEach(src => { const h = hitSrc.get(src); if (h) { try { h.cancel() } catch (er) {} hitSrc.delete(src) } }) }) } catch (e) {}
  const uuid = A.LS.get(ANK, ''); if (uuid && s.restorePersistentAnchor) s.restorePersistentAnchor(uuid).then(a => { anchor = a }).catch(() => { A.LS.set(ANK, '') });
  }
  if (!items.length) starter();
  A.toast('Your room! Left menu button → Room tab to add, move and remove things.');
}
function exit() {
  active = false; editing = false; carry = null; hitSrc.clear(); anchor = null;
  hiddenList.forEach(([o, v]) => { o.visible = v }); hiddenList.length = 0;
  const S = A.scene; S.background = env.bg; S.fog = env.fog; A.renderer.setClearAlpha(env.cc ?? 1); root.visible = false;
  items.forEach(g => g.userData.decks.forEach(P => { if (A.playing && A.playing.platter === P) A.stop(); const k = EXT.decks.indexOf(P); if (k >= 0) EXT.decks.splice(k, 1) }));
  if (A.goShop) setTimeout(() => A.goShop(), 50);
}

/* ---------------------------------------------------------------- per frame */
function tick(dt) {
  if (!active) return;
  const xr = A.renderer.xr, frame = xr.getFrame && xr.getFrame(), ref = xr.getReferenceSpace && xr.getReferenceSpace();
  if (frame && ref) {
    try {
      if (anchor && frame.trackedAnchors && frame.trackedAnchors.has(anchor)) { const pose = frame.getPose(anchor.anchorSpace, ref); if (pose) { const p = pose.transform.position, o = pose.transform.orientation; root.position.set(p.x, p.y, p.z); root.quaternion.set(o.x, o.y, o.z, o.w) } }
      if (needAnchor && frame.createAnchor && performance.now() - lastSave > 1500) { needAnchor = false; const sess = xr.getSession();
        frame.createAnchor(new XRRigidTransform({ x: root.position.x, y: root.position.y, z: root.position.z }, { x: root.quaternion.x, y: root.quaternion.y, z: root.quaternion.z, w: root.quaternion.w }), ref).then(a => { anchor = a; if (a.requestPersistentHandle) a.requestPersistentHandle().then(h => A.LS.set(ANK, h)).catch(() => {}) }).catch(() => {}) }
    } catch (e) { needAnchor = false }
  }
  if (carry) {
    const st = carry.st, g = carry.g, [o, d] = rayOf(st), gp = st.src && st.src.gamepad, ax = gp ? gp.axes : [], sx = ax[2] || 0, sy = ax[3] || 0;
    let hp = null, hn = null;
    const hs = st.src && hitSrc.get(st.src); if (hs && frame && ref) { try { const r = frame.getHitTestResults(hs); if (r.length) { const pose = r[0].getPose(ref); if (pose) { const m = new THREE.Matrix4().fromArray(pose.transform.matrix); hp = new THREE.Vector3().setFromMatrixPosition(m); hn = new THREE.Vector3(0, 1, 0).transformDirection(m) } } } catch (e) {} }
    const wp = new THREE.Vector3(); let ry = null;
    if (Math.abs(sx) > .25) carry.spin += -Math.sign(sx) * (Math.abs(sx) - .25) * dt * 3;
    if (carry.place === 'floor' || carry.place === 'surface') {
      if (Math.abs(sy) > .3) carry.lift = Math.max(0, Math.min(1.6, carry.lift - Math.sign(sy) * dt * .5));
      if (hp && hn && hn.y > .7) { wp.copy(hp); carry.lift = hp.y }
      else { const y0 = carry.place === 'floor' ? 0 : carry.lift, t = d.y < -.05 ? (y0 - o.y) / d.y : -1; if (t > 0 && t < 8) wp.copy(o).addScaledVector(d, t); else wp.copy(o).addScaledVector(d, 2).setY(y0) }
      if (carry.place === 'floor' && !(hp && hn && hn.y > .7)) wp.y = 0;
    } else {
      if (Math.abs(sy) > .3) carry.dist = Math.max(.4, Math.min(6, carry.dist - Math.sign(sy) * dt * 1.2));
      if (hp && hn && carry.place === 'wall' && Math.abs(hn.y) < .4) { wp.copy(hp).addScaledVector(hn, .02); ry = Math.atan2(hn.x, hn.z) }
      else { wp.copy(o).addScaledVector(d, carry.dist); const cp = new THREE.Vector3(); A.camera.getWorldPosition(cp); ry = Math.atan2(cp.x - wp.x, cp.z - wp.z) }
    }
    root.worldToLocal(wp); g.position.copy(wp);
    const rootYaw = new THREE.Euler().setFromQuaternion(root.quaternion, 'YXZ').y;
    if (ry != null) g.rotation.y = ry - rootYaw + carry.spin; else if (carry.spin) { g.rotation.y += carry.spin; carry.spin = 0 }
    if (ry != null) carry.spin *= .9;
  }
  items.forEach(g => { g.userData.anim && g.userData.anim(dt); if (g.userData.t === 'poster' && !g.userData.art.material.map && A.posterPool().length) setPoster(g, g.userData.data.a || 0) });
}

/* ---------------------------------------------------------------- the Room tab in the quick menu */
function quick() {
  const on = v => v ? 'ON' : 'OFF';
  if (page === 'add') {
    const all = ALLT(), per = 10, pages = Math.ceil(all.length / per); addPage = ((addPage % pages) + pages) % pages;
    return [...all.slice(addPage * per, addPage * per + per).map(t => [defOf(t).name, GAME[t] ? 'game item' : 'furniture (KayKit)', () => { page = 'main'; spawnInFront(t) }]),
      ['◀ Back', 'room menu', () => { page = 'main' }, 1], [`More ▶`, `page ${addPage + 1} of ${pages}`, () => { addPage++ }, 1]];
  }
  return [
    ['Add something', 'decks, records, posters, furniture', () => { page = 'add'; addPage = 0 }, 1],
    ['Move things', editing && tool === 'move' ? 'ON: point + trigger' : 'point + trigger to pick up', () => { editing = true; tool = 'move'; A.toast('Move mode: point at something and pull the trigger to pick it up. Trigger again to put it down.') }],
    ['Remove things', editing && tool === 'remove' ? 'ON: trigger removes' : 'point + trigger to remove', () => { editing = true; tool = 'remove'; A.toast('Remove mode: point at something and pull the trigger to remove it. Undo is in this menu.') }],
    ['Done editing', editing ? 'back to playing' : 'not editing', () => { editing = false; if (carry) drop() }],
    ['Undo remove', undo.length ? `${undo.length} to undo` : 'nothing to undo', () => { const u = undo.pop(); if (u) add(u.t, u.p, u.r, u.d) }, 1],
    ['Room here', 'line the layout up with you', () => roomHere()],
    ['Starter set', 'turntable, records, speakers…', () => starter()],
    ['Clear room', `${items.length} things`, () => { [...items].forEach(g => removeItem(g)); A.toast('Room cleared. Undo brings things back one at a time.') }],
    ['Back to the shop', 'leave passthrough', () => { const s = A.renderer.xr.getSession(); if (s) s.end() }],
  ];
}
function roomHere() {
  const p = new THREE.Vector3(), d = new THREE.Vector3(); A.camera.getWorldPosition(p); A.camera.getWorldDirection(d); d.y = 0; d.normalize();
  const uuid = A.LS.get(ANK, ''), s = A.renderer.xr.getSession(); if (uuid && s && s.deletePersistentAnchor) s.deletePersistentAnchor(uuid).catch(() => {}); A.LS.set(ANK, ''); anchor = null;
  root.position.set(p.x, 0, p.z); root.rotation.set(0, Math.atan2(-d.x, -d.z), 0); save(); A.toast('Layout moved to where you’re standing, facing the way you face.');
}

/* ---------------------------------------------------------------- hooks */
function onTrigger(st) {
  if (!active) return false;
  if (carry) { if (carry.st === st) { drop(); return true } return false }
  const [o, d] = rayOf(st), ray = new THREE.Raycaster(o, d, 0, 12);
  if (A.qMenu && A.qMenu.visible && ray.intersectObject(A.qMenu, false).length) return false;
  if (A.lkWin && A.lkWin.visible && ray.intersectObject(A.lkWin, false).length) return false;
  if (!editing) return false;
  const hits = ray.intersectObjects(items, true); const g = hits.length ? itemOf(hits[0].object) : null; if (!g) return false;
  if (tool === 'remove') { removeItem(g); A.buzz(st.h, .6, 60); A.SFX.play('huff', { vol: .4 }); A.toast(`Removed: ${defOf(g.userData.t).name}. Undo is in the Room menu.`); return true }
  startCarry(g, st); return true;
}
function near(st) {
  const p = st.reach.getWorldPosition(new THREE.Vector3()); let best = null, bd = .17;
  items.forEach(g => g.userData.slots.forEach(m => { if (!m.visible || !m.userData.album) return; const d = m.getWorldPosition(new THREE.Vector3()).distanceTo(p); if (d < bd) { bd = d; best = m } })); return best;
}

export function init(api) {
  A = api; THREE = A.THREE; EXT = A.EXT;
  root = new THREE.Group(); root.name = 'mr-room'; root.visible = false; A.scene.add(root);
  root.add(new THREE.HemisphereLight(0xffffff, 0x666655, 1.4)); const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(1, 3, 2); root.add(dl);
  const L = A.LS.get(LSK, null);
  if (L && L.root) { root.position.set(L.root[0], 0, L.root[1]); root.rotation.y = L.root[2] || 0 }
  if (L && L.items) L.items.forEach(it => add(it.t, new THREE.Vector3(...it.p), it.r, it.d || {}, true).catch(() => {}));
  EXT.mrHint = st => { const right = st.src && st.src.handedness === 'right';
    if (carry && carry.st === st) return ['Moving: trigger puts it down', 'Stick ←→: turn it', carry.place === 'wall' || carry.place === 'ceiling' ? 'Stick ↑↓: push away / pull in' : 'Stick ↑↓: raise / lower'];
    if (editing) return [tool === 'remove' ? 'Remove mode' : 'Move mode', tool === 'remove' ? 'Trigger: remove a thing' : 'Trigger: pick a thing up', 'Menu → Room → Done editing'];
    return right ? ['Your room', 'Trigger or grip: records, decks, telly', 'Walk around for real'] : ['Your room', 'Menu button: Room tab', 'Add, move or remove things'] };
  EXT.mrActive = () => active; EXT.mrQuick = quick; EXT.trigger = onTrigger; EXT.mrNear = near;
  EXT.pickOk = o => active ? (inMR(o) || !!o.userData.mrKeep || o.userData.type === 'qmenu' || o.userData.type === 'lookup') : !inMR(o);
  EXT.slotFor.unshift(al => active ? (items.flatMap(g => g.userData.slots).find(m => m.userData.album === al) || null) : null);
  EXT.rerender.push(() => items.forEach(g => g.userData.t === 'records' && renderShelf(g)));
  EXT.speakers.push(() => active ? items.flatMap(g => g.userData.speakers) : []);
  EXT.tick.push(tick);
  EXT.pick.mrpage = (h, hit) => { const g = itemOf(hit.object); if (!g) return; g.userData.page += hit.object.userData.dir; renderShelf(g); A.SFX.play('flip', { vol: .5 }) };
  EXT.pick.mrposter = (h, hit) => { const g = itemOf(hit.object); if (!g) return; setPoster(g, (g.userData.data.a || 0) + 1); save() };
  EXT.pick.mrprop = (h, hit) => { if (!editing) A.toast('Open the Room tab (left menu button) and pick Move things to move this.') };
  A.renderer.xr.addEventListener('sessionstart', () => { if (wantMR) setTimeout(enter, 0) });
  A.renderer.xr.addEventListener('sessionend', () => { if (active) exit() });
  window.MR = { get active() { return active }, items, add, removeItem, quick, start, enter, exit, starter, get editing() { return editing }, setTool: t => { editing = true; tool = t }, startCarry, drop, get carry() { return carry }, tick, onTrigger, roomHere, ALLT, save };
}
