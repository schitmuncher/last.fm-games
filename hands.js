/* Scrobble Records: real hands.
   Holding controllers, a skinned hand (the WebXR "generic-hand" model) wraps round each controller and its fingers follow
   what you're touching: the index curls on the trigger (and points when you lift it off), the other fingers squeeze with
   the grip, the thumb drops onto the buttons or stick when it's touching them. Put the controllers down and Quest's hand
   tracking drives the same hands, joint for joint.
   window.HANDS = { tone(i), tones, curls: [{index, grip, thumb}], visible } */
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';

const PATH = 'assets/hands/';
export const TONES = [['Light', 0xf1c7a5], ['Fair', 0xe0ac86], ['Medium', 0xc68a5f], ['Olive', 0xa8794e], ['Brown', 0x8a5a3b], ['Dark', 0x5e3b26], ['Gloves', 0x2a2a30]];
const FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const CHAIN = f => f === 'thumb' ? ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'] : [f + '-metacarpal', f + '-phalanx-proximal', f + '-phalanx-intermediate', f + '-phalanx-distal', f + '-tip'];
let A, THREE, tone = 0, mats = [];
const LSK = 'ss-hand-tone';

/* one controller hand: the model, its rest pose, and the per-joint curl axes worked out from the model itself */
function rig(scene, side) {
  const root = scene.children[0], bones = {};
  root.traverse(o => { if (o.isBone || /finger|thumb|wrist/.test(o.name)) bones[o.name] = o });
  const mesh = root.getObjectByProperty('type', 'SkinnedMesh'); if (mesh) { mesh.frustumCulled = false; mesh.castShadow = true; mesh.material = mesh.material.clone(); mats.push(mesh.material); paint(mesh.material) }
  const rest = {}; Object.values(bones).forEach(b => rest[b.name] = { p: b.position.clone(), q: b.quaternion.clone() });
  // curl axis per joint: the joint's own X axis (WebXR joints: -Z runs along the bone to the tip, +Y is the back of the hand),
  // signed so a positive curl swings the bone towards the palm
  const axes = {};
  FINGERS.forEach(f => { const ch = CHAIN(f); ch.forEach((n, k) => { if (!rest[n] || k === ch.length - 1) return;
    const q = rest[n].q, ax = new THREE.Vector3(1, 0, 0).applyQuaternion(q), palm = new THREE.Vector3(0, -1, 0).applyQuaternion(q);
    const next = rest[ch[k + 1]]; const d = next.p.clone().sub(rest[n].p); const d2 = d.clone().applyAxisAngle(ax, .2);
    axes[n] = d2.sub(d).dot(palm) >= 0 ? ax : ax.negate() }) });
  return { root, bones, rest, axes, side };
}
function paint(m) { const c = TONES[tone][1]; m.color.setHex(c); m.roughness = tone === 6 ? .8 : .55; m.metalness = 0; m.needsUpdate = true }
/* bend each finger: curls 0 (straight) .. 1 (fist). Forward kinematics along each finger chain (the model's joints are siblings) */
function bend(H, curls) {
  const Q = THREE.Quaternion, V = THREE.Vector3;
  FINGERS.forEach((f, fi) => { const ch = CHAIN(f), c = curls[fi]; let cum = new Q(), prevP = null, prevRest = null;
    ch.forEach((n, k) => { const b = H.bones[n], r = H.rest[n]; if (!b || !r) return;
      if (k === 0) { b.position.copy(r.p); b.quaternion.copy(r.q); prevP = r.p.clone(); prevRest = r.p;
        // the metacarpal itself barely moves, but the thumb's swings across the palm
        if (f === 'thumb' && H.axes[n]) { cum = new Q().setFromAxisAngle(H.axes[n], c * .35); b.quaternion.premultiply(cum) } else cum = new Q();
        return }
      const seg = r.p.clone().sub(prevRest).applyQuaternion(cum), p = prevP.clone().add(seg);
      const ang = f === 'thumb' ? [0, .55, .7][k] || 0 : [0, 1.35, 1.6, 1.1][k] || 0;
      if (H.axes[n] && k < ch.length - 1) { const ax = H.axes[n].clone().applyQuaternion(cum); cum = new Q().setFromAxisAngle(ax, c * ang).multiply(cum) }
      b.position.copy(p); b.quaternion.copy(r.q).premultiply(cum); prevP = p; prevRest = r.p });
  });
}
/* where the hand sits on the controller: the fist closes round the grip's Z axis, back of the hand outwards */
function mount(H, grip) {
  const g = new THREE.Group(); g.matrixAutoUpdate = false; g.add(H.root); grip.add(g);
  H.root.updateMatrixWorld(true); const wrist = H.bones['wrist'];
  const W = new THREE.Matrix4().compose(H.rest['wrist'].p, H.rest['wrist'].q, new THREE.Vector3(1, 1, 1));
  // WebXR grip space: Z runs along the handle (-Z towards the thumb), +X out of the back of a right hand (-X for a left).
  // Hand joints: -Z along the bone to the fingertips, +Y out of the back of the hand. So the open fingers point down round the handle.
  const dors = H.side === 'left' ? -1 : 1, X = new THREE.Vector3(0, 0, dors), Y = new THREE.Vector3(dors, 0, 0), Z = new THREE.Vector3(0, 1, 0);
  const T = new THREE.Matrix4().makeBasis(X, Y, Z); T.setPosition(dors * .028, .062, .012);
  g.matrix.multiplyMatrices(T, W.invert()); g.matrixWorldNeedsUpdate = true; H.mount = g; void wrist;
}
export function init(api) {
  A = api; THREE = api.THREE; tone = Math.max(0, Math.min(TONES.length - 1, +(localStorage.getItem(LSK) || 0)));
  const loader = new GLTFLoader().setPath(PATH), hands = [null, null], curls = [[.2, .25, .6, .65, .7], [.2, .25, .6, .65, .7]];
  // controller hands
  A.ctrls.forEach((st, i) => {
    const want = () => st.src && st.src.handedness;
    st.c.addEventListener('connected', e => {
      const side = e.data.handedness; if (e.data.hand) return; if (hands[i] && hands[i].side === side) { hands[i].mount.visible = true; return }
      if (hands[i]) { st.grip.remove(hands[i].mount); hands[i] = null }
      loader.load(side === 'left' ? 'left.glb' : 'right.glb', gltf => { if (want() !== side) return; const H = rig(gltf.scene, side); mount(H, st.grip); hands[i] = H; st.handModel = H; if (st.body) st.body.visible = false; if (st.cm) st.cm.visible = false; if (st.reach) st.reach.visible = false; bend(H, curls[i]) }, undefined, () => { });
    });
    st.c.addEventListener('disconnected', () => { if (hands[i]) hands[i].mount.visible = false });
  });
  // hand tracking: the same model, driven by the headset's joint poses
  const fac = new XRHandModelFactory(); fac.setPath(PATH);
  [0, 1].forEach(i => { const hand = A.renderer.xr.getHand(i); A.dolly.add(hand); const m = fac.createHandModel(hand, 'mesh'); hand.add(m);
    hand.addEventListener('connected', () => setTimeout(() => m.traverse(o => { if (o.isSkinnedMesh && !mats.includes(o.material)) { o.material = o.material.clone(); mats.push(o.material); paint(o.material) } }), 1500)) });
  // fingers follow the controls
  const ease = (a, b, dt, k = 14) => a + (b - a) * Math.min(1, dt * k);
  A.EXT.tick.push(dt => {
    if (!A.renderer.xr.isPresenting) return;
    A.ctrls.forEach((st, i) => { const H = hands[i]; if (!H || !st.src || st.src.hand) { if (H) H.mount.visible = false; return } H.mount.visible = true;
      const gp = st.src.gamepad, bt = gp ? gp.buttons : [], val = k => bt[k] ? (bt[k].value || (bt[k].pressed ? 1 : 0)) : 0, touch = k => !!(bt[k] && (bt[k].touched || bt[k].pressed));
      const trig = val(0), sq = val(1), thumbOn = touch(3) || touch(4) || touch(5) || (bt[6] && bt[6].touched) || (gp && gp.axes && Math.hypot(gp.axes[2] || 0, gp.axes[3] || 0) > .1);
      const holding = !!(st.h && st.h.held), c = curls[i];
      const tgt = window.HANDS && window.HANDS.force ? window.HANDS.force.slice() : [thumbOn ? .55 : .12, touch(0) ? .32 + trig * .68 : .02, .55 + sq * .45, .6 + sq * .4, .62 + sq * .38];
      if (holding) { tgt[1] = Math.max(tgt[1], .55); tgt[2] = Math.max(tgt[2], .85) }
      let moved = false; for (let k = 0; k < 5; k++) { const v = ease(c[k], tgt[k], dt); if (Math.abs(v - c[k]) > .002) moved = true; c[k] = v }
      if (moved || !H.posed) { bend(H, c); H.posed = true } });
  });
  window.HANDS = { force: null, get tones() { return TONES.map(t => t[0]) }, get tone() { return tone }, setTone(t) { tone = t; localStorage.setItem(LSK, t); mats.forEach(paint) }, curls, hands };
}
