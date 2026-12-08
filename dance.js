/* Scrobble Records: dance moves for the avatars. Each move is a little routine on the beat, built from a handful of
   joint angles (arms forward/out, elbows, legs, knees, spine, head) plus the body bouncing, swaying and spinning.
   The night's genre picks which moves are likely; every dancer has favourites and changes move every few bars.
   dance(c, beat, mood, amount)  beat: radians, 2π per beat. */
let THREE;
const TAU = Math.PI * 2;
export const MOVES = {};
const S = Math.sin, C = Math.cos, ab = Math.abs, pos = x => Math.max(0, x);
const step = (ph, n) => Math.floor(ph) % n; // which beat of an n-beat routine

/* joint helpers: angles in "human" terms, converted for the avatar (VRM 0 and 1 face opposite ways) */
function poser(c) {
  const av = c.av, rig = av.rig, f = av.f || -1, q = c._dq || (c._dq = new THREE.Quaternion()), t = c._dt || (c._dt = new THREE.Quaternion()), e = c._de || (c._de = new THREE.Euler());
  const set = (n, x, y, z) => { const r = rig[n]; if (!r) return; e.set(x, y, z, 'ZXY'); t.setFromEuler(e); q.copy(r.pW).invert().multiply(t).multiply(r.pW).multiply(r.rest); r.b.quaternion.copy(q) };
  const sd = s => s === 'l' ? 1 : -1;
  return {
    arm(s, fwd, out = 0, elbow = 0) { set(s === 'l' ? 'leftUpperArm' : 'rightUpperArm', -fwd * f, 0, out * sd(s) * f); set(s === 'l' ? 'leftLowerArm' : 'rightLowerArm', -elbow * f, 0, 0) },
    leg(s, fwd, out = 0, knee = 0) { set(s === 'l' ? 'leftUpperLeg' : 'rightUpperLeg', -fwd * f, 0, out * sd(s) * f); set(s === 'l' ? 'leftLowerLeg' : 'rightLowerLeg', knee * f, 0, 0) },
    spine(bow = 0, yaw = 0, lean = 0) { set('spine', bow * f, yaw, -lean * f) },
    hips(yaw = 0, lean = 0) { set('hips', 0, yaw, -lean * f) },
    head(nod = 0, yaw = 0, tilt = 0) { set('head', nod * f, yaw, -tilt * f) },
    body(y = 0, x = 0, spin = 0, lean = 0, z = 0) { const w = av.wrap; w.rotation.order = 'XYZ'; w.position.set(x, y, z); w.rotation.set(0, spin, lean) },
    // whole-body moves (on your back, upside down…): rotate round a point up the body (frac of height) and set it at `lift` above the floor
    pivot(x, y, z, frac, lift, dx = 0, dz = 0) { const w = av.wrap; w.rotation.order = 'YXZ'; w.rotation.set(x, y, z); const v = new THREE.Vector3(0, frac * (av.h || 1.7), 0).applyEuler(w.rotation); w.position.set(dx - v.x, lift - v.y, dz - v.z) },
  };
}
const M = (name, moods, fn) => { MOVES[name] = { moods, fn } };
// --- the moves ---
M('bounce', 'party hard hiphop electro', (P, b, a) => { const s = ab(S(b)); P.leg('l', .1, .05, .5 * s * a); P.leg('r', .1, .05, .5 * s * a); P.arm('l', .35 + .3 * s * a, .15, 1.3); P.arm('r', .35 + .3 * s * a, .15, 1.3); P.head(.12 * s); P.body(-.04 * s * a) });
M('fistPump', 'party hard electro', (P, b, a, ph) => { const s = pos(S(b)), up = step(ph, 2) === 0; P.arm('r', up ? 2.2 + .5 * s * a : 1.1, .2, up ? .2 : 1.6); P.arm('l', .4, .2, 1.5); P.leg('l', .05, .05, .3 * s); P.leg('r', .05, .05, .3 * s); P.head(.15 * s); P.body(.04 * s * a) });
M('handsUp', 'party disco electro', (P, b, a) => { const w = S(b / 2); P.arm('l', 2.75, .35 + .2 * w * a, .2); P.arm('r', 2.75, .35 - .2 * w * a, .2); P.spine(0, 0, .12 * w * a); P.leg('l', 0, .08, .25 * ab(S(b))); P.leg('r', 0, .08, .25 * ab(S(b))); P.body(-.02 * ab(S(b)), .04 * w * a) });
M('sway', 'chill folk reggae', (P, b, a) => { const w = S(b / 2); P.hips(.2 * w * a, .06 * w); P.spine(0, -.1 * w, .08 * w * a); P.arm('l', .25, .15, .6 + .2 * w); P.arm('r', .25, .15, .6 - .2 * w); P.head(.08 * S(b), 0, .12 * w); P.leg('l', 0, .05, .15 * pos(w)); P.leg('r', 0, .05, .15 * pos(-w)); P.body(0, .03 * w * a) });
M('twist', 'disco eighties', (P, b, a) => { const w = S(b); P.hips(.55 * w * a); P.spine(.1, -.45 * w * a); P.leg('l', .15, .12, .55); P.leg('r', .15, .12, .55); P.arm('l', .6, .5, 1.5); P.arm('r', .6, .5, 1.5); P.body(-.06 - .02 * ab(w)) });
M('discoPoint', 'disco eighties', (P, b, a, ph) => { const up = step(ph, 2) === 0; P.arm('r', up ? 2.5 : .6, up ? .9 : -.35, 0); P.arm('l', -.25, .7, 1.7); P.hips(0, (up ? .1 : -.1) * a); P.leg('r', 0, .15, up ? 0 : .3); P.leg('l', 0, .05, up ? .25 : 0); P.head(up ? -.25 : .15, up ? .3 : -.2); P.body(0, (up ? .04 : -.04) * a) });
M('robot', 'eighties electro', (P, b, a, ph) => { const k = step(ph, 4), A = [[1.57, 0, 1.57, 1.57, 0, 0], [1.57, .4, 0, 0, 0, 1.57], [0, 0, 1.57, 1.57, .4, 0], [1.57, 0, 1.57, 0, 0, 1.57]][k]; P.arm('l', A[0], A[1], A[2]); P.arm('r', A[3], A[4], A[5]); P.head(0, [.5, -.5, 0, .5][k]); P.spine(0, [.2, -.2, 0, 0][k]); P.leg('l', 0, .05, k % 2 ? .3 : 0); P.leg('r', 0, .05, k % 2 ? 0 : .3); P.body(0) });
M('runningMan', 'party electro', (P, b, a) => { const w = S(b), l = pos(w), r = pos(-w); P.leg('l', .9 * l * a - .3 * r, 0, 1.3 * l); P.leg('r', .9 * r * a - .3 * l, 0, 1.3 * r); P.arm('l', .9 * r, .15, 1.5); P.arm('r', .9 * l, .15, 1.5); P.spine(.15); P.body(.05 * ab(w) * a) });
M('headbang', 'hard pit', (P, b, a, ph) => { const s = S(b), horns = step(ph, 8) < 4; P.spine(.35 + .25 * s * a); P.head(.55 * s * a); P.arm('r', horns ? 2.4 : .5, .25, horns ? .3 : 1.4); P.arm('l', .5, .3, 1.4); P.leg('l', 0, .22, .35); P.leg('r', 0, .22, .35); P.body(-.05) });
M('pogo', 'hard pit', (P, b, a) => { const s = pos(S(b)), land = pos(-S(b)); P.leg('l', 0, .04, .4 * land); P.leg('r', 0, .04, .4 * land); P.arm('l', .2, .25 + .2 * s, .4); P.arm('r', .2, .25 + .2 * s, .4); P.head(.2 * S(b)); P.body(.14 * s * a) });
M('skank', 'reggae hard party', (P, b, a) => { const w = S(b), l = pos(w), r = pos(-w); P.leg('l', .9 * l * a, 0, 1.4 * l); P.leg('r', .9 * r * a, 0, 1.4 * r); P.arm('l', .8 * r * a - .2, .2, 1.2); P.arm('r', .8 * l * a - .2, .2, 1.2); P.spine(.25); P.body(.04 * ab(w)) });
M('sprinkler', 'party', (P, b, a, ph) => { const k = step(ph, 8), yaw = (k < 6 ? k / 5 - .5 : (7 - k) - .5) * 1.0; P.arm('l', 2.3, 1.2, 2.2); P.arm('r', 1.4, 1.2, 0); P.spine(0, yaw * a); P.leg('l', 0, .1, .2 * ab(S(b))); P.leg('r', 0, .1, .2 * ab(S(b))); P.body(-.02 * ab(S(b))) });
M('clapOverhead', 'party disco', (P, b, a) => { const s = ab(C(b / 2)); P.arm('l', 2.8, .1 + .45 * (1 - s) * a, .25); P.arm('r', 2.8, .1 + .45 * (1 - s) * a, .25); P.leg('l', 0, .06, .3 * ab(S(b))); P.leg('r', 0, .06, .3 * ab(S(b))); P.head(-.15); P.body(-.03 * ab(S(b))) });
M('vogue', 'disco electro', (P, b, a, ph) => { const k = step(ph, 4), A = [[2.9, .5, 2.2, 2.9, .5, 2.2], [1.57, 1.3, 2.4, 2.9, -.2, .3], [1.2, .2, 2.6, 1.2, .2, 2.6], [2.9, -.2, .3, 1.57, 1.3, 2.4]][k]; P.arm('l', A[0], A[1], A[2]); P.arm('r', A[3], A[4], A[5]); P.head([0, .3, -.1, -.3][k], [0, .4, 0, -.4][k]); P.hips([0, .2, 0, -.2][k] * a); P.leg('l', 0, .1, k === 2 ? .4 : 0); P.leg('r', 0, .1, k === 2 ? .4 : 0); P.body(k === 2 ? -.06 : 0) });
M('shuffle', 'electro party', (P, b, a) => { const w = S(b), l = pos(w), r = pos(-w); P.leg('l', .2 * l, .3 * l * a, .5 * l); P.leg('r', .2 * r, .3 * r * a, .5 * r); P.arm('l', .5, .15, 1.4 - .3 * w); P.arm('r', .5, .15, 1.4 + .3 * w); P.body(.03 * ab(w), .08 * w * a) });
M('lasso', 'party', (P, b, a) => { const w = b / 2; P.arm('r', 2.5 + .35 * S(w), .3 + .35 * C(w), .2); P.arm('l', -.2, .7, 1.7); P.leg('l', .1, .05, .3 * ab(S(b))); P.leg('r', .1, .05, .3 * ab(S(b))); P.head(-.1); P.body(-.03 * ab(S(b)), 0, .2 * S(w) * a) });
M('hipRoll', 'chill disco latin', (P, b, a) => { const w = b / 2; P.hips(.25 * C(w) * a, .12 * S(w) * a); P.spine(0, -.15 * C(w), -.1 * S(w)); P.arm('l', .6 + .2 * S(w), .35, .9); P.arm('r', .6 - .2 * S(w), .35, .9); P.leg('l', 0, .08, .25); P.leg('r', 0, .08, .25); P.body(-.03, .03 * S(w) * a) });
M('shoulderShimmy', 'chill disco latin hiphop', (P, b, a) => { const w = S(b * 2); P.spine(.15, .25 * w * a); P.arm('l', .45 + .1 * w, .4, 1.6); P.arm('r', .45 - .1 * w, .4, 1.6); P.leg('l', 0, .1, .35); P.leg('r', 0, .1, .35); P.head(.1 * S(b)); P.body(-.04) });
M('spin', 'party disco', (P, b, a, ph) => { const k = ph % 8, sp = k >= 6 ? (k - 6) / 2 * TAU : 0; P.arm('l', 1.3, 1.2, .3); P.arm('r', 1.3, 1.2, .3); P.leg('l', 0, .05, .2 * ab(S(b))); P.leg('r', 0, .05, .2 * ab(S(b))); P.body(-.02 * ab(S(b)), 0, sp) });
M('airGuitar', 'hard party eighties', (P, b, a) => { const s = S(b * 2); P.arm('l', 1.0, .8, .5); P.arm('r', .6 + .35 * s * a, .3, 1.5); P.spine(.2); P.head(.3 * ab(S(b))); P.leg('l', .2, .2, .5); P.leg('r', -.1, .2, .1); P.body(-.04) });
M('snakeArms', 'chill electro', (P, b, a) => { const w = b / 2; P.arm('l', 1.5, 1.2 + .3 * S(w) * a, .6 * S(w + 1) + .6); P.arm('r', 1.5, 1.2 - .3 * S(w) * a, .6 * S(w + 2) + .6); P.spine(0, 0, .15 * S(w) * a); P.head(0, 0, .2 * S(w)); P.leg('l', 0, .08, .2); P.leg('r', 0, .08, .2); P.body(0, .03 * S(w)) });
M('twoStep', 'hiphop chill reggae folk', (P, b, a) => { const w = S(b / 2), l = pos(w), r = pos(-w); P.leg('l', 0, .25 * l, .3 * l); P.leg('r', 0, .25 * r, .3 * r); P.arm('l', .3 + .3 * r, .2, 1.1); P.arm('r', .3 + .3 * l, .2, 1.1); P.head(.12 * ab(S(b)), .15 * w); P.body(-.02 * ab(S(b)), .07 * w * a) });
M('floss', 'party hiphop', (P, b, a) => { const w = S(b); P.arm('l', .3 * w, .45 * w, 0); P.arm('r', -.3 * w, -.45 * w, 0); P.hips(0, -.15 * w * a); P.body(0, -.06 * w * a) });
M('ymca', 'disco party', (P, b, a, ph) => { const k = step(ph, 4), A = [[2.7, .65, .1, 2.7, .65, .1], [2.5, 1.0, 2.3, 2.5, 1.0, 2.3], [2.3, .3, 1.0, 1.6, -.6, 1.2], [2.9, .12, .1, 2.9, .12, .1]][k]; P.arm('l', A[0], A[1], A[2]); P.arm('r', A[3], A[4], A[5]); P.spine(0, 0, k === 2 ? .25 : 0); P.leg('l', 0, .1, .2); P.leg('r', 0, .1, .2); P.head(-.15) });
M('bodyroll', 'chill hiphop', (P, b, a) => { const w = b / 2; P.spine(.3 * S(w) * a, 0, 0); P.head(.3 * S(w - .8) * a); P.hips(0, 0); P.arm('l', .3, .25, .8); P.arm('r', .3, .25, .8); P.leg('l', .1, .08, .35 + .15 * S(w)); P.leg('r', .1, .08, .35 + .15 * S(w)); P.body(-.03 + .02 * S(w)) });
M('stompClap', 'folk country', (P, b, a, ph) => { const k = step(ph, 2), s = pos(S(b)), clap = ab(C(b)); P.leg(k ? 'l' : 'r', .5 * s * a, 0, .8 * s); P.leg(k ? 'r' : 'l', 0, .05, .1); P.arm('l', 1.2, .15 + .25 * (1 - clap), 1.0); P.arm('r', 1.2, .15 + .25 * (1 - clap), 1.0); P.head(.15 * s); P.body(.02 * s) });
M('jumpPunch', 'hard electro party', (P, b, a) => { const s = S(b * 2), up = pos(S(b)); P.arm('l', s > 0 ? 2.8 : 1.2, .2, s > 0 ? .1 : 1.8); P.arm('r', s > 0 ? 1.2 : 2.8, .2, s > 0 ? 1.8 : .1); P.leg('l', 0, .06, .4 * (1 - up)); P.leg('r', 0, .06, .4 * (1 - up)); P.head(.2 * S(b)); P.body(.1 * up * a) });
M('waveAbove', 'party electro disco', (P, b, a) => { const w = S(b / 2); P.arm('l', 2.6, .5 + .5 * w * a, .3); P.arm('r', 2.6, .5 - .5 * w * a, .3); P.spine(0, 0, .2 * w * a); P.head(0, 0, .15 * w); P.leg('l', 0, .08, .2 * pos(w)); P.leg('r', 0, .08, .2 * pos(-w)); P.body(0, .05 * w * a) });

// --- the pit: hardcore dancing (windmills, spin kicks, picking up change, swatting flies…) ---
M('windmill', 'pit', (P, b, a) => { const w = b; P.arm('l', 1.5 + 1.4 * S(w), .4 + .3 * C(w), .1); P.arm('r', 1.5 - 1.4 * S(w), .4 - .3 * C(w), .1); P.spine(.35 + .15 * S(w * 2), .4 * S(w)); P.head(.3); P.leg('l', .2, .25, .5); P.leg('r', -.1, .25, .3); P.body(-.08, 0, .25 * S(w)) });
M('spinKick', 'pit', (P, b, a, ph) => { const k = ph % 4, spin = k >= 2 ? (k - 2) / 2 * TAU : 0, kick = k >= 2.6 && k < 3.6 ? 1 : 0; P.leg('r', kick * 1.6, .5 * kick, (1 - kick) * .6); P.leg('l', 0, .1, .4); P.arm('l', 1.2, 1.1, .5); P.arm('r', .9, 1.3, .3); P.spine(-.15 * kick, 0, .3 * kick); P.body(.05 * kick, 0, spin) });
M('flyingKick', 'pit', (P, b, a, ph) => { const k = ph % 4, air = k >= 1 && k < 2 ? S((k - 1) * Math.PI) : 0; P.leg('r', 1.5 * air, .1, (1 - air) * 1.2); P.leg('l', -.4 * air, .1, 1.4 * air); P.arm('l', 1.6, .9, .6); P.arm('r', .6, .8, 1.2); P.spine(-.35 * air); P.head(.2 * air); P.body(.35 * air, 0, 0) });
M('pickUpChange', 'pit', (P, b, a) => { const s = S(b * 2); P.spine(.95); P.head(.4); P.arm('l', .3 + .7 * pos(s), .15, .2 + .8 * pos(-s)); P.arm('r', .3 + .7 * pos(-s), .15, .2 + .8 * pos(s)); P.leg('l', .5, .35, 1.0); P.leg('r', .5, .35, 1.0); P.body(-.15) });
M('swatFlies', 'pit', (P, b, a) => { const s = S(b * 2); P.arm('l', 1.8 + .8 * s, 1.0 - .8 * s, .3); P.arm('r', 1.8 - .8 * s, 1.0 + .8 * s, .3); P.spine(.15, .35 * s); P.leg('l', .1, .2, .4); P.leg('r', .1, .2, .4); P.head(.2 * s); P.body(-.04) });
M('bikeFists', 'pit', (P, b, a) => { const s = S(b * 2), c = C(b * 2); P.arm('l', 1.2 + .7 * s, .2, 1.3 - 1.1 * pos(s)); P.arm('r', 1.2 - .7 * s, .2, 1.3 - 1.1 * pos(-s)); P.spine(.3, .25 * c); P.leg('l', .1, .2, .5); P.leg('r', .1, .2, .5); P.head(.25); P.body(-.06 + .03 * ab(c)) });
M('slamBarge', 'pit', (P, b, a, ph) => { const k = ph % 2, lunge = k < .6 ? S(k / .6 * Math.PI) : 0; P.spine(.3 + .3 * lunge, -.6 * lunge, .2 * lunge); P.arm('l', .5, .2, 1.8); P.arm('r', .9 + .5 * lunge, -.2, 1.6); P.leg('l', .6 * lunge, .1, .4); P.leg('r', -.4 * lunge, .1, .2); P.body(-.04, 0, 0) });
M('hcTwoStep', 'pit', (P, b, a) => { const w = S(b), l = pos(w), r = pos(-w); P.leg('l', .5 * l, .2, .9 * l); P.leg('r', .5 * r, .2, .9 * r); P.arm('l', .5 + .9 * r, .5, 1.2); P.arm('r', .5 + .9 * l, .5, 1.2); P.spine(.35, .3 * w); P.head(.3); P.body(.05 * ab(w), .06 * w) });
M('circleRun', 'x', (P, b, a) => { const w = S(b * 2), l = pos(w), r = pos(-w); P.leg('l', .9 * l - .3 * r, 0, 1.2 * l); P.leg('r', .9 * r - .3 * l, 0, 1.2 * r); P.arm('l', .9 * r, .2, 1.5); P.arm('r', .9 * l, .2, 1.5); P.spine(.3); P.body(.05 * ab(w), 0, 0) });
M('helpUp', 'x', (P, b, a) => { P.spine(.7); P.arm('r', 1.3, .1, .2); P.arm('l', .9, .1, .5); P.leg('l', .4, .1, .7); P.leg('r', .2, .1, .4); P.head(.4); P.body(-.08) });
M('flat', 'x', (P, b, a) => { P.arm('l', .2, 1.45, .3); P.arm('r', .2, 1.45, .3); P.leg('l', 0, .3, .1); P.leg('r', 0, .3, .1); P.head(-.2, .3 * S(b * .5), 0) });
// when a pit move lands: [move, beat window start, end] within its routine (beats); used to hit whoever's in front
const STRIKE = { windmill: [1, .2, .6], spinKick: [4, 2.7, 3.4], flyingKick: [4, 1.3, 1.8], swatFlies: [1, .1, .35], bikeFists: [.5, .1, .3], slamBarge: [2, .2, .5] };
export function striking(c) { const st = STRIKE[c._move]; if (!st || c._mStart == null) return false; const ph = ((c._beat || 0) - c._mStart) % st[0]; return ph >= st[1] && ph < st[2] }
export const isPitMove = n => !!STRIKE[n];
// --- breaking: toprock, footwork, power moves and freezes ---
const PI = Math.PI;
M('toprock', 'breakin hiphop party', (P, b, a) => { const w = S(b), l = pos(w), r = pos(-w); P.leg('l', .3 * l, -.25 * l + .05, .4 * l); P.leg('r', .3 * r, -.25 * r + .05, .4 * r); P.arm('l', .6, .3 + .8 * r, .8); P.arm('r', .6, .3 + .8 * l, .8); P.spine(.1, .3 * w); P.body(.02 * ab(w)) });
M('sixStep', 'breakin hiphop', (P, b, a, ph) => { const w = b / 2, k = step(ph, 6); P.leg('l', 1.4 - (k === 1 || k === 2 ? 1.1 : 0), (k === 1 ? .9 : .15), k === 1 || k === 2 ? .3 : 2.1); P.leg('r', 1.4 - (k === 4 || k === 5 ? 1.1 : 0), (k === 4 ? .9 : .15), k === 4 || k === 5 ? .3 : 2.1); P.arm('l', .5, .35, .2); P.arm('r', .5, .35, .2); P.spine(.6); P.body(-.62, 0, ph / 6 * TAU * .25) });
M('backspin', 'breakin hiphop electro party', (P, b, a, ph) => { P.pivot(-PI / 2, ph * TAU * .55, 0, .5, .14); P.leg('l', 1.5, .1, 2.0); P.leg('r', 1.5, .1, 2.0); P.arm('l', 1.1, .1, 1.6); P.arm('r', 1.1, .1, 1.6); P.head(.4) });
M('headspin', 'breakin hiphop electro party', (P, b, a, ph) => { P.pivot(PI, ph * TAU * .8, 0, .97, .03); P.leg('l', 0, .65 + .15 * S(b), .05); P.leg('r', 0, .65 - .15 * S(b), .05); P.arm('l', 2.9, .5, 1.5); P.arm('r', 2.9, .5, 1.5) });
M('bboyMill', 'breakin hiphop electro', (P, b, a, ph) => { P.pivot(-PI / 2, ph * TAU * .45, S(b) * .9, .5, .16); P.leg('l', .3 + .5 * S(b), .9, .1); P.leg('r', .3 - .5 * S(b), .9, .1); P.arm('l', 1.2, .6, 1.2); P.arm('r', 1.2, .6, 1.2) });
M('flare', 'breakin hiphop electro', (P, b, a, ph) => { P.pivot(-.85, ph * TAU * .5, 0, .5, .58); P.leg('l', .6 + .7 * S(b), 1.2 + .3 * C(b), .05); P.leg('r', .6 - .7 * S(b), 1.2 - .3 * C(b), .05); P.arm('l', .3, .15, 0); P.arm('r', .3, .15, 0); P.spine(-.2) });
M('worm', 'breakin party', (P, b, a, ph) => { const w = S(b); P.pivot(PI / 2, 0, 0, .5, .12 + .1 * pos(w), 0, ((ph % 8) / 8) * .6); P.spine(-.4 * w * a); P.head(-.5 * pos(w)); P.leg('l', -.3 * pos(-w), 0, .8 * pos(-w)); P.leg('r', -.3 * pos(-w), 0, .8 * pos(-w)); P.arm('l', 1.2, .4, 1.3); P.arm('r', 1.2, .4, 1.3) });
M('airFreeze', 'breakin hiphop electro', (P, b, a, ph) => { const k = step(ph, 8), hold = k < 6; P.pivot(hold ? 2.25 : 0, hold ? 0 : 0, hold ? .45 : 0, hold ? .78 : 0, hold ? .55 : 0); P.arm('r', 2.9, .2, .05); P.arm('l', 2.2, .8, 1.6); P.leg('l', 1.4, .3, 1.8); P.leg('r', .6, .4, .3); if (!hold) P.body(.05 * ab(S(b))) });
M('kipUp', 'breakin hiphop party', (P, b, a, ph) => { const k = ph % 4, up = k < 2.5 ? 0 : Math.min(1, (k - 2.5) / .5); P.pivot(-PI / 2 * (1 - up), 0, 0, .5, .14 + .5 * S(up * PI) * (up < 1 ? 1 : 0) + .72 * up); P.leg('l', 1.6 * (1 - up), .1, 1.5 * (1 - up)); P.leg('r', 1.6 * (1 - up), .1, 1.5 * (1 - up)); P.arm('l', 2.6 * (1 - up), .4, 1.2 * (1 - up)); P.arm('r', 2.6 * (1 - up), .4, 1.2 * (1 - up)) });
M('turtle', 'breakin hiphop', (P, b, a, ph) => { P.pivot(PI / 2 - .25, ph * TAU * .35, 0, .6, .46); P.arm('l', 1.7, .3, 1.6); P.arm('r', 1.7, .3, 1.6); P.leg('l', -.4, .2, 1.5); P.leg('r', -.4, .2, 1.5); P.head(-.6) });
M('moonwalk', 'breakin party disco', (P, b, a, ph) => { const w = S(b), l = pos(w), r = pos(-w), slide = -((ph % 8) / 8) * .9; P.leg('l', -.1 * r, 0, .7 * l); P.leg('r', -.1 * l, 0, .7 * r); P.arm('l', .2 * w, .1, .5); P.arm('r', -.2 * w, .1, .5); P.head(.05, .4); P.body(.02 * ab(w), 0, 0, 0, slide) });
M('punch', 'x', (P, b, a) => { const s = S(b), jab = pos(s); P.arm('r', 1.45, .05 + .1 * (1 - jab), 1.9 - 1.8 * jab); P.arm('l', 1.2, .25, 2.1); P.spine(.15, -.35 * jab); P.leg('l', .3, .15, .3); P.leg('r', -.2, .15, .1); P.head(.1) });
// not picked for dancing: used directly
M('stagger', 'x', (P, b, a) => { const w = S(b * 3); P.arm('l', .8 + .4 * w, 1.1, .4); P.arm('r', .8 - .4 * w, 1.1, .4); P.spine(-.15 * a, 0, .1 * w); P.head(-.25 * a, 0, .2 * w); P.leg('l', .25, .15, .3); P.leg('r', -.2, .15, .1) });
M('djing', 'x', (P, b, a, ph) => { const s = S(b), k = step(ph, 16); P.arm('l', 1.7, .95, 2.45); P.head(.18 * ab(s), 0, .25); P.arm('r', k < 12 ? 1.05 : 2.6, k < 12 ? .15 : .3, k < 12 ? 1.25 + .15 * s : .2); P.spine(.2); P.leg('l', 0, .08, .25 * ab(s)); P.leg('r', 0, .08, .25 * ab(s)); P.body(-.02 * ab(s)) });
/* which moods each night uses (club.js uses the coarse mood for lights; dancers get a finer one) */
const NIGHTMOOD = { 'band-metal': 'hard', 'band-punk': 'hard', 'band-indie': 'party', 'band-folk': 'party', 'band-jaz': 'party', indie: 'party', britpop: 'party', northern: 'disco', disco: 'disco', house: 'electro', dnb: 'electro', garage: 'electro', grime: 'hiphop', hiphop: 'hiphop', punk: 'hard', emo: 'hard', grunge: 'hard', metal: 'hard',
  shoegaze: 'chill', synth: 'eighties', sixties: 'disco', jazz: 'chill', folk: 'folk', country: 'folk', reggae: 'reggae', latin: 'latin', afro: 'latin', ambient: 'chill', eighties: 'eighties' };
export const moodFor = night => (night && NIGHTMOOD[night.id]) || 'party';
const LIST = Object.keys(MOVES).filter(k => MOVES[k].moods !== 'x');
export function movesFor(mood) { const l = LIST.filter(k => MOVES[k].moods.split(' ').includes(mood)); return l.length ? l : LIST.filter(k => MOVES[k].moods.includes('party')) }
/* pick a move for this dancer: their favourites count three times */
function choose(c, mood) { const l = movesFor(mood), fav = c._fav || (c._fav = [0, 1, 2].map(() => LIST[Math.floor(Math.random() * LIST.length)])); const pool = [...l, ...l.filter(k => fav.includes(k)), ...l.filter(k => fav.includes(k))]; return pool[Math.floor(Math.random() * pool.length)] }
export function init(three) { THREE = three }
export function dance(c, b, mood, amt = 1) {
  if (!c.av) return; const beat = b / TAU; rest(c);
  if (!c._move || c._mood !== mood || beat - c._mStart >= c._mLen || beat < c._mStart) { c._mood = mood; c._move = choose(c, mood); c._mStart = Math.floor(beat); c._mLen = [8, 8, 16, 16, 32][Math.floor(Math.random() * 5)] }
  c._beat = beat; MOVES[c._move].fn(poser(c), b, amt, beat - c._mStart);
}
function rest(c) { const R = c.av.rig; for (const k in R) R[k].b.quaternion.copy(R[k].rest); c.av.wrap.position.set(0, 0, 0); c.av.wrap.rotation.order = 'XYZ'; c.av.wrap.rotation.set(0, 0, 0) }
export function pose(c, name, b, amt = 1, ph = 0) { if (c.av && MOVES[name]) { rest(c); MOVES[name].fn(poser(c), b, amt, ph) } }
export function forceMove(c, name) { if (MOVES[name]) { c._move = name; c._mStart = -1e9; c._mLen = 1e12 } }
