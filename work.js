/* Scrobble Records: WORK MODE
   Clock in at the chalkboard, serve customers who ask for records from your own library,
   earn wages and tips, then spend them on records and stuff for your 90s bedroom (home.js).

   How it plugs in: shop.js calls init(api) once the records are loaded. Everything here talks to
   the shop through that api object and the api.EXT hooks (pick, tick, acts, release, find, board).
   Visuals are deliberately simple (boxes and canvases) so they can be restyled later. */

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AVATARS, AV_BASE } from './avatars.js';

let A, THREE;

/* ---------------------------------------------------------------
   CAREER SAVE (shared with home.js)
   --------------------------------------------------------------- */
const KEY = 'ss-work-v1';
export const C = {
  cash: 0, earned: 0, shifts: 0, served: 0, perfect: 0, best: 0,
  rep: [],            // last 30 star ratings (1-5)
  owned: [],          // album keys in your home collection
  items: {},          // home upgrades you've bought
  frames: {},         // home poster choices
  room: { wall: 0 },  // home wallpaper choice
  regulars: [],       // customers who'll come back
  tvHi: 0,
};
export function load() { try { Object.assign(C, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch (e) {} }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(C)) } catch (e) {} }
export const money = n => '£' + (Math.round(n * 100) / 100).toFixed(2);
export const stars = () => C.rep.length ? C.rep.reduce((a, b) => a + b, 0) / C.rep.length : 0;
export const listeners = { owned: [], cash: [] };
export function addCash(n) { C.cash = Math.max(0, Math.round((C.cash + n) * 100) / 100); if (n > 0) C.earned += n; save(); listeners.cash.forEach(f => f()); }

/* ---------------------------------------------------------------
   SHIFTS
   --------------------------------------------------------------- */
const SHIFTS = [
  { id: 'sat', name: 'Saturday morning', from: 10, to: 13, n: 6, queue: 1, patience: 100, wage: 20, tipX: 1, need: 0, wide: 0,
    mix: { album: 4, artist: 3, song: 2, genre: 1 }, blurb: 'Easy-going browsers. A good first shift.' },
  { id: 'wkd', name: 'Weekday afternoon', from: 13, to: 17, n: 8, queue: 2, patience: 90, wage: 30, tipX: 1.15, need: 1, wide: .3,
    mix: { album: 2, artist: 2, song: 3, genre: 2, like: 2, vague: 2, single: 1, regular: 2 }, blurb: 'Students and crate diggers. Expect vague clues.' },
  { id: 'fri', name: 'Rainy Friday night', from: 18, to: 22, n: 10, queue: 3, patience: 80, wage: 45, tipX: 1.4, need: 3, wide: .5,
    mix: { album: 1, song: 3, genre: 2, like: 3, vague: 3, single: 2, deep: 2, regular: 2 }, blurb: 'Busy, wet and picky. Tips are better.' },
  { id: 'rsd', name: 'Record Store Day', from: 8, to: 18, n: 14, queue: 3, patience: 72, wage: 80, tipX: 2, need: 6, wide: .6,
    mix: { album: 2, artist: 1, song: 3, genre: 2, like: 3, vague: 4, single: 2, deep: 3, regular: 2 }, blurb: 'The big one. Queues out the door, double tips.' },
];

/* ---------------------------------------------------------------
   PEOPLE
   --------------------------------------------------------------- */
const NAMES = ['Dave', 'Shaz', 'Kev', 'Priya', 'Gaz', 'Jade', 'Tom', 'Niamh', 'Barry', 'Stacey', 'Ollie', 'Mo', 'Bex', 'Dean', 'Lou', 'Raj', 'Carl', 'Fern', 'Sid', 'Bev', 'Yaz', 'Ian', 'Chloe', 'Mags', 'Wes', 'Tash', 'Ade', 'Rhi'];
/* outfits follow the customer concept art line-up */
const KINDS = [
  { k: 'Regular browser', pat: 1, tip: 1, style: { shirt: 0x8d8d92, inner: 0x2a2a2e, legs: 0x5b7aa0, cardigan: true } },
  { k: 'Crate digger', pat: 1.2, tip: 1.2, style: { shirt: 0xd9822b, legs: 0x4a5130, hat: true, hatC: 0x2f3340, beard: true, backpack: 0x3f6f9c, hood: 0xc9b89a } },
  { k: 'Indie kid', pat: .9, tip: .9, style: { stripes: [0xf1e6cc, 0x8f2a2a], legs: 0x1a1a1a } },
  { k: 'Dad on a mission', pat: .75, tip: 1.3, style: { shirt: 0x8e8e8e, legs: 0x6b4a32, glasses: true, hair: 0xb8b8b0, beard: true } },
  { k: 'Goth', pat: 1.1, tip: 1, style: { shirt: 0x161616, legs: 0x3a3a3a, hair: 0x0d0d0d, hood: 0x161616, long: true, skin: 0xf2e6e2 } },
  { k: 'DJ', pat: .8, tip: 1.4, style: { shirt: 0x6f93c0, inner: 0x1c1c1c, legs: 0x6d6a4f, headphones: true, beard: true } },
  { k: 'Student', pat: 1, tip: .7, style: { shirt: 0x5f8a4e, legs: 0x2f4058, glasses: true, tote: true, hood: 0x5f8a4e } },
  { k: 'Gift shopper', pat: .85, tip: 1.2, style: { shirt: 0xc2272d, legs: 0x1d2a44, scarf: 0x8e2a2a, gift: true, hair: 0xd9d4c8 } },
];
const SKIN = [0xf1c9a5, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0x6b4226];
const HAIR = [0x1a1a1a, 0x4a2c17, 0x8a5a2b, 0xd9b26a, 0xb5401f, 0x777777, 0x2d1b4e, 0xe8e0d0];
const SHIRT = [0xd0141b, 0x1d3857, 0x2e7d4f, 0xffd23f, 0x6a4c93, 0x222222, 0xe87ea1, 0x3a86ff, 0xf4a261, 0xeeeeee];
const pick = a => a[Math.floor(Math.random() * a.length)];
function wpick(mix) { const e = Object.entries(mix); let t = e.reduce((a, [, w]) => a + w, 0) * Math.random(); for (const [k, w] of e) { if ((t -= w) <= 0) return k } return e[0][0] }

/* ---------------------------------------------------------------
   REQUESTS: what customers ask for, built from your own library
   accept(album) returns 0 (wrong), something in between (they'll take it) or 1 (perfect)
   --------------------------------------------------------------- */
function colourName(rgb) {
  if (!rgb) return null; const [r, g, b] = rgb.map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (l < .16) return 'really dark, nearly black'; if (l > .84) return 'mostly white'; const s = d / (1 - Math.abs(2 * l - 1)); if (s < .16) return 'kind of grey';
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
  return h < 15 || h >= 340 ? 'red' : h < 40 ? 'orange' : h < 65 ? 'yellow' : h < 160 ? 'green' : h < 195 ? 'teal' : h < 255 ? 'blue' : h < 290 ? 'purple' : 'pink';
}
const hasSong = (al, s) => (al.songs || []).some(([t]) => A.norm(t) === A.norm(s)) || (al.single && A.norm(al.t) === A.norm(s));

function genreMap(pool) { const m = new Map(); pool.forEach(al => { const g = A.genreOf(al); if (!g || g === 'Everything else') return; if (!m.has(g)) m.set(g, []); m.get(g).push(al) }); return m }

function makeRequest(type, def, cust) {
  const albums = A.ALL.filter(a => !a.single), singles = A.ALL.filter(a => a.single);
  const pool = Math.random() < def.wide ? albums.filter(a => a.n >= 3) : A.ALB;
  const al = pick(pool.length ? pool : albums);
  const gm = genreMap(A.ALB), genres = [...gm].filter(([, l]) => l.length >= 4).map(([g]) => g);
  if ((type === 'genre' || type === 'like' || type === 'deep') && !genres.length) type = 'artist';
  if (type === 'single' && !singles.length) type = 'song';
  if (type === 'regular') { const r = cust.regular; if (!r) type = 'like'; else {
    const g = r.g && gm.get(r.g) ? r.g : null;
    return { type, base: 4, short: `More like ${r.t}`, text: `Hiya, me again! That “${r.t}” you sold me was ace. Got anything else like it?`,
      accept: x => x.key === r.key ? 0 : (g && A.genreOf(x) === g) ? 1 : x.a === r.a ? .8 : .25, answer: g ? pick(gm.get(g).filter(x => x.key !== r.key)) : null } } }
  if (type === 'album') return { type, base: 2, short: `${al.t} · ${al.a}`, answer: al,
    text: pick([`Have you got “${al.t}” by ${al.a}?`, `I'm after “${al.t}”. ${al.a}. Any chance?`, `Do you have ${al.a}, “${al.t}”, on vinyl?`]),
    accept: x => x.key === al.key ? 1 : x.a === al.a ? .3 : 0 };
  if (type === 'artist') { const kind = cust.kind.k === 'Gift shopper';
    return { type, base: 1.5, short: `Anything by ${al.a}`, answer: al,
      text: kind ? `It's my ${pick(['mum', 'brother', 'nan', 'mate', 'girlfriend', 'boyfriend'])}'s birthday. They love ${al.a}. Got anything?` : pick([`Got anything by ${al.a}?`, `Where's your ${al.a} section?`, `I need some ${al.a} in my life.`]),
      accept: x => x.a === al.a ? 1 : 0 } }
  if (type === 'song') { const songs = (al.songs || []).filter(([t]) => A.norm(t) !== A.norm(al.t)); const sg = songs.length ? pick(songs.slice(0, 6))[0] : (al.songs && al.songs[0] ? al.songs[0][0] : al.t);
    return { type, base: 3, short: `The one with “${sg}”`, answer: al,
      text: pick([`There's this song, “${sg}” by ${al.a}. Which record's it on?`, `Can't get “${sg}” out of my head. ${al.a}. Have you got the album?`]),
      accept: x => hasSong(x, sg) && x.a === al.a ? 1 : x.a === al.a ? .3 : 0 } }
  if (type === 'genre') { const g = pick(genres), top = new Set(A.ALB.slice(0, 80).map(x => x.key));
    return { type, base: 3, short: `Some ${g}`, answer: pick(gm.get(g)),
      text: pick([`I'm in the mood for some ${g}. What would you recommend?`, `Surprise me. Something ${g}.`, `What's your best ${g} record?`]),
      accept: x => A.genreOf(x) === g ? (top.has(x.key) ? 1 : .85) : 0 } }
  if (type === 'like') { const g = pick(genres), arts = [...new Set(gm.get(g).map(x => x.a))], a = pick(arts);
    const others = gm.get(g).filter(x => x.a !== a);
    if (!others.length) return makeRequest('artist', def, cust);
    return { type, base: 4, short: `Like ${a}, but not them`, answer: pick(others),
      text: pick([`I can't stop playing ${a}. Who else would I like?`, `Got anything that sounds a bit like ${a}? I've got all theirs.`]),
      accept: x => x.a === a ? .35 : A.genreOf(x) === g ? 1 : 0 } }
  if (type === 'single') { const s = pick(singles);
    return { type, base: 3, short: `7" of “${s.t}”`, answer: s,
      text: `Do you do 7-inch singles? I need “${s.t}” by ${s.a}. Check The Stacks?`,
      accept: x => x.key === s.key ? 1 : hasSong(x, s.t) && x.a === s.a ? .6 : 0 } }
  if (type === 'deep') { const g = pick(genres);
    return { type, base: 4, short: `Obscure ${g}`, answer: gm.get(g).slice().sort((p, q) => p.n - q.n)[0],
      text: `What's the most obscure ${g} record you've got? Something nobody else has heard.`,
      accept: x => A.genreOf(x) !== g ? 0 : x.n <= 8 ? 1 : x.n <= 25 ? .8 : x.n <= 80 ? .55 : .3 } }
  // vague: Wax Heads-style half-remembered records
  const v = pick(A.ALB.slice(0, 200)), clues = [];
  clues.push(`The band's name starts with “${v.a.replace(/^the\s+/i, '')[0].toUpperCase()}”.`);
  const w = v.t.split(/\s+/).length; clues.push(w === 1 ? 'The title is just one word.' : `The title's ${w} words long.`);
  const cn = colourName(A.COLOURS[v.key]); if (cn) clues.push(`I think the cover's ${cn}.`);
  const g = A.genreOf(v); if (g && g !== 'Everything else') clues.push(`It's ${g}.`);
  clues.push(`The title starts with “${v.t[0].toUpperCase()}”.`);
  const sg = (v.songs || []).find(([t]) => A.norm(t) !== A.norm(v.t)); if (sg) clues.push(`There's a song on it called “${sg[0]}”.`);
  return { type: 'vague', base: 6, short: 'Can’t remember the name…', answer: v, clues, shown: 2,
    text: `I can't remember what it's called…`, accept: x => x.key === v.key ? 1 : x.a === v.a ? .4 : 0 };
}

/* ---------------------------------------------------------------
   SOUND (tiny synth, no files)
   --------------------------------------------------------------- */
let ac = null;
function beep(notes) {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const t0 = ac.currentTime;
    notes.forEach(([f, t, d, type = 'square', v = .06]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t0 + t); g.gain.exponentialRampToValueAtTime(.0001, t0 + t + d); o.connect(g).connect(ac.destination); o.start(t0 + t); o.stop(t0 + t + d + .02) });
  } catch (e) {}
}
const SND = {
  bell: () => beep([[1320, 0, .5, 'sine', .08], [1760, .12, .6, 'sine', .06]]),
  till: () => beep([[880, 0, .08], [1320, .07, .08], [1760, .14, .35, 'triangle', .08]]),
  no: () => beep([[220, 0, .18, 'sawtooth', .05], [180, .16, .25, 'sawtooth', .05]]),
  huff: () => beep([[300, 0, .15, 'triangle', .06], [200, .12, .3, 'triangle', .06]]),
};

/* ---------------------------------------------------------------
   CUSTOMER FIGURES
   --------------------------------------------------------------- */
// customers come in the door, walk round the end of the island and queue in front of the counter (staff stand behind it)
const DOOR = [0, -0.25], PATH_IN = [[0, -0.25], [-1.5, -1.3], [-1.85, -4.2], [-3.9, -4.15]], SPOTS = [[-4.6, -2.9], [-4.9, -3.6], [-4.3, -4.3]];
const people = [];
function figure(look) {
  const g = new THREE.Group(), mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .8 });
  const h = look.h, skin = mat(look.skin), legs = mat(look.legs), hair = mat(look.hair);
  let shirt = mat(look.shirt);
  if (look.stripes) { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = '#' + look.stripes[i % 2].toString(16).padStart(6, '0'); x.fillRect(0, i * 8, 64, 8) } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; shirt = new THREE.MeshStandardMaterial({ map: t, roughness: .8 }) }
  const cyl = (rt, rb, ht, m, x, y, z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, ht, 12), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o };
  const legL = cyl(.065, .06, h * .47, legs, -.08, h * .235, 0), legR = cyl(.065, .06, h * .47, legs, .08, h * .235, 0);
  cyl(.17, .15, h * .33, shirt, 0, h * .63, 0);
  const armL = cyl(.045, .04, h * .3, shirt, -.21, h * .63, 0), armR = cyl(.045, .04, h * .3, shirt, .21, h * .63, 0);
  armL.rotation.z = .12; armR.rotation.z = -.12;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.11, 16, 12), skin); head.position.set(0, h * .87, 0); head.castShadow = true; g.add(head);
  const hairM = new THREE.Mesh(new THREE.SphereGeometry(.118, 16, 10, 0, Math.PI * 2, 0, look.long ? Math.PI * .75 : Math.PI * .5), hair); hairM.position.copy(head.position); hairM.position.y += .01; g.add(hairM);
  if (look.hat) { const hat = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, .09, 14), mat(look.hatC)); hat.position.set(0, h * .87 + .09, 0); g.add(hat) }
  [-1, 1].forEach(sx => { const e = new THREE.Mesh(new THREE.SphereGeometry(.014, 8, 6), mat(0x111111)); e.position.set(sx * .04, h * .885, .1); g.add(e) });
  const hy = h * .87, ty = h * .63, add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o };
  if (look.inner) add(new THREE.BoxGeometry(.14, h * .3, .02), mat(look.inner), 0, ty, .16);
  if (look.cardigan) { add(new THREE.BoxGeometry(.06, h * .31, .02), shirt, -.1, ty, .155); add(new THREE.BoxGeometry(.06, h * .31, .02), shirt, .1, ty, .155) }
  if (look.glasses) { const gm = mat(0x111111); [-1, 1].forEach(sx => add(new THREE.TorusGeometry(.024, .005, 6, 14), gm, sx * .042, hy + .015, .105)); add(new THREE.BoxGeometry(.03, .005, .005), gm, 0, hy + .017, .107) }
  if (look.beard) { const b = add(new THREE.SphereGeometry(.1, 14, 10, 0, Math.PI * 2, Math.PI * .55, Math.PI * .45), hair, 0, hy + .005, .012); b.scale.set(1, 1.05, 1) }
  if (look.hood) { const hd = add(new THREE.TorusGeometry(.11, .04, 8, 16), mat(look.hood), 0, h * .8, -.03, Math.PI / 2 - .3) }
  if (look.headphones) { const hm = mat(0xdedede); const t = add(new THREE.TorusGeometry(.1, .016, 8, 18), hm, 0, h * .79, .01, Math.PI / 2 - .2);[-1, 1].forEach(sx => add(new THREE.CylinderGeometry(.035, .035, .025, 14), hm, sx * .1, h * .79, .02).rotation.z = Math.PI / 2) }
  if (look.scarf) add(new THREE.TorusGeometry(.09, .035, 8, 16), mat(look.scarf), 0, h * .8, 0, Math.PI / 2);
  if (look.backpack) add(new THREE.BoxGeometry(.28, h * .26, .14), mat(look.backpack), 0, ty + .02, -.22);
  if (look.tote) { add(new THREE.BoxGeometry(.04, h * .26, .26), mat(0xe9dfc8), -.26, ty - .2, .02) }
  if (look.gift) { add(new THREE.BoxGeometry(.16, .12, .14), mat(0xe8dcc0), .14, ty - .05, .2); add(new THREE.BoxGeometry(.165, .125, .03), mat(0xc2272d), .14, ty - .05, .2) }
  if (!look.gift && !look.tote && Math.random() < .5) { const r = add(new THREE.CylinderGeometry(.15, .15, .006, 28), mat(0x111111), -.17, ty - .04, .14, Math.PI / 2); r.rotation.z = .3 }
  const hit = new THREE.Mesh(new THREE.BoxGeometry(.55, h, .45), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = h / 2; g.add(hit);
  // speech bubble
  const bc = document.createElement('canvas'); bc.width = 640; bc.height = 400; const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace;
  const bubble = new THREE.Mesh(new THREE.PlaneGeometry(.8, .5), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false })); bubble.position.y = h + .38; bubble.renderOrder = 5; g.add(bubble);
  return { g, hit, bubble, bc, bt, legL, legR, armL, armR, head };
}
function newLook(kind) {
  const base = { h: 1.6 + Math.random() * .28, shirt: pick(SHIRT), skin: pick(SKIN), hair: pick(HAIR), legs: pick([0x1d2733, 0x222222, 0x4a3b2a, 0x2f4f6f]), long: Math.random() < .4, hat: false, hatC: pick(SHIRT) };
  Object.assign(base, kind && kind.style || {}); base.av = kind ? avatarFor(kind) : null; return base;
}

/* ---------------------------------------------------------------
   REAL AVATARS (VRM from the Open Source Avatars registry, loaded as glTF)
   The blocky figure shows straight away; the avatar swaps in once it has loaded.
   If a model can't load (offline, blocked), the blocky figure simply stays.
   --------------------------------------------------------------- */
const AVBUF = new Map(); // url -> Promise<ArrayBuffer>
function avatarFor(kind) { const pool = Math.random() < .12 ? AVATARS.wild : (AVATARS[kind.k] || AVATARS['Regular browser']); return pool && pool.length ? pick(pool)[1] : null }
function fetchAvatar(id) {
  const url = AV_BASE + id;
  if (!AVBUF.has(url)) AVBUF.set(url, (async () => { const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
    try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.arrayBuffer() } finally { clearTimeout(t) } })().catch(e => { AVBUF.delete(url); throw e }));
  return AVBUF.get(url);
}
const HB = ['hips', 'spine', 'head', 'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm'];
async function loadAvatar(id, height) {
  const buf = await fetchAvatar(id);
  const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf.slice(0), '', res, rej));
  const json = gltf.parser.json, ext = json.extensions || {}, vrm0 = ext.VRM, vrm1 = ext.VRMC_vrm;
  const nodeObj = {}; gltf.scene.traverse(o => { const a = gltf.parser.associations.get(o); if (a && a.nodes !== undefined) nodeObj[a.nodes] = o });
  const bones = {};
  if (vrm0 && vrm0.humanoid) vrm0.humanoid.humanBones.forEach(b => { if (HB.includes(b.bone) && nodeObj[b.node]) bones[b.bone] = nodeObj[b.node] });
  else if (vrm1 && vrm1.humanoid) Object.entries(vrm1.humanoid.humanBones).forEach(([k, v]) => { if (HB.includes(k) && nodeObj[v.node]) bones[k] = nodeObj[v.node] });
  const root = gltf.scene;
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { if (m.map) m.map.colorSpace = THREE.SRGBColorSpace }) } });
  // rest pose: arms down from the T-pose (worked out in model space, before scaling or placing)
  root.updateMatrixWorld(true);
  const Q = () => new THREE.Quaternion(), V3 = () => new THREE.Vector3();
  ['left', 'right'].forEach(sd => { const u = bones[sd + 'UpperArm'], l = bones[sd + 'LowerArm']; if (!u || !l) return;
    const d = l.getWorldPosition(V3()).sub(u.getWorldPosition(V3())); if (d.lengthSq() < 1e-8) return; d.normalize();
    if (d.y < -.6) return; // already down
    const tgt = new THREE.Vector3(Math.sign(d.x) * .22, -1, 0).normalize(), rot = Q().setFromUnitVectors(d, tgt);
    const wq = u.getWorldQuaternion(Q()), pq = u.parent.getWorldQuaternion(Q()).invert(); u.quaternion.copy(pq.multiply(rot.multiply(wq))); u.updateMatrixWorld(true) });
  root.updateMatrixWorld(true);
  const rig = {}; Object.entries(bones).forEach(([k, b]) => { rig[k] = { b, rest: b.quaternion.clone(), pW: b.parent.getWorldQuaternion(Q()) } });
  // size and place: feet on the floor, the requested height, facing +z like the blocky figures
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(V3()), k = height / Math.max(.3, size.y);
  const wrap = new THREE.Group(); root.scale.setScalar(k); root.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
  const turn = new THREE.Group(); turn.add(root); if (vrm0 || !vrm1) turn.rotation.y = Math.PI; wrap.add(turn);
  return { wrap, rig, h: size.y * k };
}
function poseAvatar(c, swing) {
  const rig = c.av.rig, X = c._axis || (c._axis = new THREE.Vector3(1, 0, 0)), q = c._q || (c._q = new THREE.Quaternion()), t = c._t || (c._t = new THREE.Quaternion());
  const set = (n, ang) => { const r = rig[n]; if (!r) return; t.setFromAxisAngle(X, ang); q.copy(r.pW).invert().multiply(t).multiply(r.pW).multiply(r.rest); r.b.quaternion.copy(q) };
  set('leftUpperLeg', swing * .5); set('rightUpperLeg', -swing * .5); set('leftUpperArm', -swing * .35); set('rightUpperArm', swing * .35);
  set('leftLowerLeg', -Math.max(0, swing) * .4); set('rightLowerLeg', Math.min(0, swing) * .4);
}
function attachAvatar(c) {
  const id = c.look.av; if (!id) return;
  loadAvatar(id, c.look.h).then(av => {
    if (!c.g.parent) return; // already gone
    c.g.children.forEach(o => { if (o !== c.bubble && o !== c.hit) o.visible = false });
    c.av = av; c.g.add(av.wrap); c.bubble.position.y = Math.max(av.h, 1.2) + .38;
  }).catch(() => { /* keep the blocky figure */ });
}
function disposeAvatar(c) { if (!c.av) return; c.av.wrap.traverse(o => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.map && m.map.dispose(); m.dispose() }) } }) }

/* ---------------------------------------------------------------
   SHIFT STATE
   --------------------------------------------------------------- */
let SH = null; // the shift in progress
const front = () => SH && SH.queue.find(c => c.state === 'wait' && c.slot === 0);

function startShift(def) {
  if (SH) return;
  if (C.shifts < def.need) return A.toast(`Unlocks after ${def.need} shifts`);
  SH = { def, t0: performance.now(), spawned: 0, queue: [], log: [], tips: 0, comm: 0, streak: 0, next: 1.5, ended: false };
  A.openPanel(null);
  A.teleport(-4.6, -0.95, 0);
  A.toast(`Clocked in: ${def.name}. You're behind the counter; customers queue in front.`); drawBoard(); A.ui(); hud();
}
function spawn() {
  const def = SH.def; let reg = null;
  if (C.regulars.length && Math.random() < (def.mix.regular ? .3 : 0)) reg = pick(C.regulars);
  const kind = reg ? (KINDS.find(k => k.k === reg.kind) || KINDS[0]) : pick(KINDS), look = reg ? reg.look : newLook(kind), name = reg ? reg.name : pick(NAMES.filter(n => !SH.queue.some(c => c.name === n)));
  const f = figure(look); A.scene.add(f.g);
  const c = { ...f, look, kind, name, regular: reg, state: 'walkin', p: 1, strikes: 0, slot: SH.queue.length, path: [...PATH_IN.slice(1), SPOTS[SH.queue.length]].map(([x, z]) => new THREE.Vector3(x, 0, z)), say: null, sayT: 0, clues: 0, help: 0 };
  let type = wpick(def.mix); if (type === 'regular' && !reg) type = wpick({ ...def.mix, regular: 0 });
  c.req = makeRequest(reg ? 'regular' : type, def, c);
  c.patMax = def.patience * kind.pat * (c.req.type === 'vague' ? 1.35 : 1);
  f.hit.userData = { type: 'customer', cust: c }; A.pickables.push(f.hit);
  f.g.position.set(DOOR[0], 0, DOOR[1]); f.g.rotation.y = Math.PI;
  SH.queue.push(c); SH.spawned++; people.push(c); SND.bell(); drawBubble(c); drawBoard(); attachAvatar(c);
}
function leave(c) {
  c.state = 'leaving'; const back = [...PATH_IN].reverse().map(([x, z]) => new THREE.Vector3(x, 0, z)); back.push(new THREE.Vector3(0, 0, .6));
  c.path = back;
  const i = A.pickables.indexOf(c.hit); if (i >= 0) A.pickables.splice(i, 1);
  SH.queue = SH.queue.filter(x => x !== c); SH.queue.forEach((x, k) => { if (x.slot !== k) { x.slot = k; x.path = [new THREE.Vector3(SPOTS[k][0], 0, SPOTS[k][1])]; if (x.state === 'wait') x.state = 'walkin' } });
  drawBubble(c); drawBoard(); hud(); A.ui();
}
function finishCustomer(c, score, tip) {
  const fast = c.p, help = c.help;
  const st = score <= 0 ? 1 : score >= .95 ? (fast > .55 && !help ? 5 : 4) : score >= .6 ? 3 : 2;
  C.rep.push(st); if (C.rep.length > 30) C.rep.shift();
  if (score > 0) { C.served++; if (st === 5) C.perfect++ }
  SH.log.push({ name: c.name, short: c.req.short, score, tip, stars: st });
  save();
}

/* ---------------------------------------------------------------
   SERVING
   --------------------------------------------------------------- */
const pos = c => c.g.position.clone().add(new THREE.Vector3(0, c.look.h * .62, 0));
function talk(c, text, sec = 3.2) { c.say = text; c.sayT = sec; drawBubble(c) }
function give(h, c) {
  if (!SH || !c || c.state !== 'wait') return;
  if (c.slot !== 0) return talk(c, `I'm in the queue! Serve ${front() ? front().name : 'them'} first.`, 2.2);
  if (!h.held) return talk(c, c.req.type === 'vague' ? c.req.clues.slice(0, c.req.shown).join(' ') : c.req.text, 4);
  const al = h.held.al, sc = c.req.accept(al);
  if (sc <= 0) {
    c.strikes++; c.p = Math.max(0, c.p - .2); SH.streak = 0; SND.no(); A.putBack(h);
    talk(c, c.strikes >= 3 ? 'Forget it. I’ll try Spillers.' : pick(['That’s not it, sorry!', 'Hmm, no. Not that one.', 'Nah, that’s not it.', 'Close… but no.']));
    if (c.strikes >= 3) { finishCustomer(c, 0, 0); SND.huff(); setTimeout(() => leave(c), 1400) }
    hud(); return;
  }
  A.takeFromHand(h, pos(c));
  if (sc >= .95) SH.streak++; else SH.streak = 0;
  const speed = c.p > .7 ? 1.5 : c.p > .35 ? 1 : .6, helpX = Math.pow(.5, c.help) * Math.pow(.85, c.clues);
  const tip = Math.round(c.req.base * sc * speed * helpX * SH.def.tipX * c.kind.tip * (1 + Math.min(.5, SH.streak * .1)) * 100) / 100;
  const comm = 1 + (al.single ? 0 : .5);
  SH.tips += tip; SH.comm += comm; addCash(tip + comm); SND.till();
  if (c.regular) c.regular.n = (c.regular.n || 1) + 1;
  else if (sc >= .8 && Math.random() < .5) { C.regulars.push({ name: c.name, kind: c.kind.k, look: c.look, key: al.key, a: al.a, t: al.t, g: A.genreOf(al) }); if (C.regulars.length > 12) C.regulars.shift() }
  if (c.regular && sc >= .8) Object.assign(c.regular, { key: al.key, a: al.a, t: al.t, g: A.genreOf(al) });
  const line = sc >= .95 ? pick(['Perfect! Cheers!', 'That’s the one!', 'You’re a legend.', 'Spot on, ta!', 'Oh I love this one!']) : pick(['Close enough, I’ll take it.', 'Not quite, but go on then.', 'Hmm, I’ll give it a go.']);
  talk(c, `${line}  +${money(tip + comm)}${SH.streak > 1 ? `  🔥×${SH.streak}` : ''}`, 2.4);
  finishCustomer(c, sc, tip); c.state = 'paid'; setTimeout(() => leave(c), 1500); hud(); A.ui();
}
function clue(c) { if (!c || c.req.type !== 'vague') return; if (c.req.shown >= c.req.clues.length) return talk(c, 'That’s all I can remember!'); c.req.shown++; c.clues++; drawBubble(c); drawBoard(); hud() }
function askTill(c) {
  if (!c) return; const ans = c.req.answer; if (!ans) return A.toast('The till’s got nothing. Use your ears!');
  c.help++; A.findAlbum(ans); A.toast(`The till suggests “${ans.t}” by ${ans.a} (halves the tip)`); hud();
}
function endShift(early) {
  if (!SH || SH.ended) return; SH.ended = true;
  SH.queue.slice().forEach(c => { if (c.state === 'wait' || c.state === 'walkin') { talk(c, 'Shop’s shutting? Fine…', 2); setTimeout(() => leave(c), 600) } });
  const done = SH.log.filter(l => l.score > 0).length, wage = early ? Math.round(SH.def.wage * (SH.spawned / SH.def.n) * 0.6) : SH.def.wage;
  addCash(wage); if (!early || done >= SH.def.n / 2) C.shifts++;
  const total = SH.tips + SH.comm + wage; C.best = Math.max(C.best, total); save();
  const avg = SH.log.length ? SH.log.reduce((a, l) => a + l.stars, 0) / SH.log.length : 0;
  const unlocked = SHIFTS.find(s => s.need === C.shifts);
  REPORT = { def: SH.def, log: SH.log, tips: SH.tips, comm: SH.comm, wage, total, avg, unlocked: unlocked && unlocked.need > 0 ? unlocked.name : null };
  setTimeout(() => { SH = null; drawBoard(); hud(); A.ui(); renderPanel(); A.openPanel('pwork') }, 900);
}
let REPORT = null;

/* ---------------------------------------------------------------
   STAFF BOX: buy records to take home (staff discount)
   --------------------------------------------------------------- */
export function priceOf(al) { if (al.single) return 2.99; let h = 0; for (const ch of al.key) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 7.99 + (h % 9) + (al.n > 500 ? 3 : 0) }
let boxPos = null;
function buy(h) {
  if (!h.held) return A.toast('Bring a record here to buy it for your bedroom (staff discount!)');
  const al = h.held.al, pr = priceOf(al);
  if (C.owned.includes(al.key)) return A.toast(`You already own “${al.t}”`);
  if (C.cash < pr) return A.toast(`That's ${money(pr)}. You've got ${money(C.cash)}. Work a shift!`);
  A.takeFromHand(h, boxPos); addCash(-pr); C.owned.push(al.key); save(); SND.till();
  A.toast(`Bought “${al.t}” for ${money(pr)}. It's on your record wall at home.`); listeners.owned.forEach(f => f(al)); A.ui();
}

/* ---------------------------------------------------------------
   CHALKBOARD (rota when off shift, orders when on shift)
   --------------------------------------------------------------- */
let boardRows = [];
function drawBoard() {
  const x = A.chalkCanvas.getContext('2d'), W = 1024, H = 640; boardRows = [];
  x.fillStyle = '#1d2420'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(255,255,255,${.012 + Math.random() * .025})`; x.beginPath(); x.ellipse(Math.random() * W, Math.random() * H, 80 + Math.random() * 160, 20 + Math.random() * 50, Math.random() * 6, 0, 6.3); x.fill() }
  const chalk = (t, px, py, size, col = '#f2efe6', al = 'left', max = 940) => { x.textAlign = al; x.font = `${size}px "Permanent Marker",cursive`; x.fillStyle = col; x.fillText(t, px, py, max) };
  if (!SH) {
    chalk('STAFF ROTA', W / 2, 78, 60, '#ffd23f', 'center');
    chalk(`wallet ${money(C.cash)}  ·  ${'★'.repeat(Math.round(stars()))}${'☆'.repeat(5 - Math.round(stars()))}  ·  ${C.shifts} shifts`, W / 2, 124, 30, '#9fd8c4', 'center');
    SHIFTS.forEach((s, i) => { const y = 150 + i * 98, locked = C.shifts < s.need;
      x.strokeStyle = 'rgba(242,239,230,.35)'; x.lineWidth = 3; x.strokeRect(40, y + 6, W - 80, 86);
      chalk(s.name, 64, y + 52, 40, locked ? '#8a8a80' : '#f2efe6');
      chalk(locked ? `🔒 after ${s.need} shifts` : `${s.from}:00–${s.to}:00 · ${s.n} customers · £${s.wage} + tips`, 64, y + 84, 24, locked ? '#777' : '#9fd8c4');
      chalk(locked ? '' : 'CLOCK IN ›', W - 64, y + 60, 34, '#ffd23f', 'right');
      boardRows.push([y + 6, y + 92, () => startShift(s)]) });
    chalk('🏠  Go home', W / 2, 618, 32, '#ff9a9a', 'center'); boardRows.push([585, 640, () => A.EXT.goHome && A.EXT.goHome()]);
  } else {
    const t = clockOf();
    chalk(`ON SHIFT · ${SH.def.name}`, 50, 70, 40, '#ffd23f');
    chalk(t, W - 50, 70, 40, '#ffd23f', 'right');
    chalk(`served ${SH.log.filter(l => l.score > 0).length} of ${SH.def.n} · takings ${money(SH.tips + SH.comm)}${SH.streak > 1 ? ` · streak ×${SH.streak}` : ''}`, 50, 116, 28, '#9fd8c4');
    SH.queue.forEach((c, i) => { const y = 180 + i * 120;
      chalk(`${i === 0 ? '▶ ' : ''}${c.name} (${c.kind.k})`, 60, y, 34, i === 0 ? '#f2efe6' : '#bdbab0');
      const txt = c.req.type === 'vague' ? c.req.clues.slice(0, c.req.shown).join(' ') : c.req.short;
      x.font = '26px "Permanent Marker",cursive'; const lines = []; let ln = ''; for (const w of txt.split(' ')) { const tt = ln ? ln + ' ' + w : w; if (x.measureText(tt).width > 880 && ln) { lines.push(ln); ln = w } else ln = tt } lines.push(ln);
      lines.slice(0, 2).forEach((l, k) => chalk(l, 80, y + 36 + k * 30, 26, '#9fd8c4'));
      x.fillStyle = c.p > .5 ? '#5bd17a' : c.p > .25 ? '#ffd23f' : '#ff5a63'; x.fillRect(W - 250, y - 24, 190 * Math.max(0, c.p), 14) });
    if (!SH.queue.length) chalk('Waiting for the next customer…', W / 2, 300, 34, '#bdbab0', 'center');
    chalk('End shift', W / 2, 618, 30, '#ff9a9a', 'center'); boardRows.push([585, 640, () => endShift(true)]);
  }
  A.chalkTex.needsUpdate = true;
}
function clockOf() { if (!SH) return ''; const d = SH.def, k = Math.min(1, (performance.now() - SH.t0) / 1000 / (d.n * 32)), m = Math.round((d.from + (d.to - d.from) * k) * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }

/* ---------------------------------------------------------------
   SPEECH BUBBLES, HUD, VR WRIST TICKET, PANEL
   --------------------------------------------------------------- */
function wrapLines(x, t, w) { const out = []; let ln = ''; for (const wd of t.split(/\s+/)) { const tt = ln ? ln + ' ' + wd : wd; if (x.measureText(tt).width > w && ln) { out.push(ln); ln = wd } else ln = tt } out.push(ln); return out }
function drawBubble(c) {
  const x = c.bc.getContext('2d'), W = 640, H = 400; x.clearRect(0, 0, W, H);
  if (c.state === 'leaving' && !c.say) { c.bubble.visible = false; c.bt.needsUpdate = true; return } c.bubble.visible = true;
  const queued = c.slot > 0 && !c.say;
  x.fillStyle = 'rgba(255,250,240,.96)'; x.beginPath(); x.roundRect(10, 10, W - 20, queued ? 120 : H - 70, 28); x.fill();
  x.beginPath(); x.moveTo(W / 2 - 24, queued ? 128 : H - 62); x.lineTo(W / 2, queued ? 170 : H - 14); x.lineTo(W / 2 + 24, queued ? 128 : H - 62); x.fill();
  x.fillStyle = '#d0141b'; x.font = '800 26px Archivo,sans-serif'; x.textAlign = 'left'; x.fillText(`${c.name}${c.regular ? ' · regular' : ''} · ${c.kind.k}`, 34, 48);
  x.fillStyle = '#170707';
  if (queued) { x.font = '30px "Archivo Black",sans-serif'; x.fillText('Waiting… (I’m next-ish)', 34, 100) }
  else {
    const text = c.say || (c.req.type === 'vague' ? c.req.text + ' ' + c.req.clues.slice(0, c.req.shown).join(' ') : c.req.text);
    let fs = 34; x.font = `${fs}px "Archivo Black",sans-serif`; let lines = wrapLines(x, text, W - 68);
    while (lines.length > 6 && fs > 22) { fs -= 3; x.font = `${fs}px "Archivo Black",sans-serif`; lines = wrapLines(x, text, W - 68) }
    lines.slice(0, 7).forEach((l, i) => x.fillText(l, 34, 92 + i * fs * 1.2));
    if (c.state === 'wait' && !c.say) { x.fillStyle = '#ddd'; x.fillRect(34, H - 100, W - 68, 14); x.fillStyle = c.p > .5 ? '#2e9d4f' : c.p > .25 ? '#e0a800' : '#d0141b'; x.fillRect(34, H - 100, (W - 68) * Math.max(0, c.p), 14) }
  }
  c.bt.needsUpdate = true;
}
let hudEl = null, ticket = null, ticketC = null, ticketKey = '';
function hud() {
  if (!hudEl) return; const c = front();
  if (!SH) { hudEl.hidden = true; return } hudEl.hidden = false;
  const served = SH.log.filter(l => l.score > 0).length;
  hudEl.innerHTML = `<b>${clockOf()}</b> · ${A.esc(SH.def.name)} · ${served}/${SH.def.n} served · ${money(SH.tips + SH.comm)}${SH.streak > 1 ? ` · 🔥×${SH.streak}` : ''}` +
    (c ? `<br><span><b>${A.esc(c.name)}:</b> ${A.esc(c.req.type === 'vague' ? c.req.clues.slice(0, c.req.shown).join(' ') : c.req.text)}</span>` : '<br><span>Waiting for customers…</span>');
}
function drawTicket() {
  if (!ticket) return; const c = front(), k = SH ? (c ? c.name + c.req.short + c.req.shown + Math.round(c.p * 10) : 'wait') + clockOf() : '';
  ticket.visible = !!SH; if (k === ticketKey) return; ticketKey = k; const x = ticketC.getContext('2d');
  x.fillStyle = '#fff6e0'; x.fillRect(0, 0, 512, 300); x.fillStyle = '#d0141b'; x.fillRect(0, 0, 512, 46); x.fillStyle = '#fff'; x.font = '800 26px Archivo,sans-serif'; x.fillText(`ORDER · ${clockOf()}`, 16, 32);
  x.fillStyle = '#170707'; if (!c) { x.font = '30px "Archivo Black",sans-serif'; x.fillText('No one waiting', 16, 110) }
  else { x.font = '800 24px Archivo,sans-serif'; x.fillText(c.name, 16, 78); x.font = '26px "Archivo Black",sans-serif';
    const t = c.req.type === 'vague' ? c.req.clues.slice(0, c.req.shown).join(' ') : c.req.text; wrapLines(x, t, 480).slice(0, 6).forEach((l, i) => x.fillText(l, 16, 112 + i * 31)) }
  ticket.material.map.needsUpdate = true;
}
export function renderPanel() {
  const el = document.getElementById('wbody'); if (!el) return;
  const s = stars(), st = '★'.repeat(Math.round(s)) + '☆'.repeat(5 - Math.round(s));
  let h = `<p class="hint">Wallet <b>${money(C.cash)}</b> · rating <b>${st}</b> · ${C.shifts} shifts · ${C.served} customers served · ${C.owned.length} records at home</p>`;
  if (REPORT) { const r = REPORT;
    h += `<div class="shelf"><div class="hd"><span>Shift report: ${A.esc(r.def.name)}</span><span>${'★'.repeat(Math.round(r.avg))}</span></div>` +
      r.log.map(l => `<div class="hint">${l.score > 0 ? '✓' : '✗'} ${A.esc(l.name)}: ${A.esc(l.short)} ${l.score > 0 ? '· tip ' + money(l.tip) : '· walked out'}</div>`).join('') +
      `<p><b>Wage ${money(r.wage)} · Commission ${money(r.comm)} · Tips ${money(r.tips)} · Total ${money(r.total)}</b></p>${r.unlocked ? `<p>🔓 New shift unlocked: <b>${A.esc(r.unlocked)}</b></p>` : ''}</div>` }
  if (SH) h += `<p><b>On shift: ${A.esc(SH.def.name)}</b></p><div class="row"><button class="b r" data-w="end">End shift early</button></div>`;
  else { h += '<h3>Staff rota</h3>'; SHIFTS.forEach((sf, i) => { const lock = C.shifts < sf.need;
    h += `<div class="shelf"><div class="hd"><span>${A.esc(sf.name)}</span>${lock ? `<span class="hint">🔒 after ${sf.need} shifts</span>` : `<button class="b y" data-w="s${i}">Clock in</button>`}</div><div class="hint">${sf.from}:00–${sf.to}:00 · ${sf.n} customers · £${sf.wage} wage + tips · ${A.esc(sf.blurb)}</div></div>` }) }
  h += `<div class="row" style="margin-top:10px"><button class="b" data-w="home">🏠 Go home</button></div>
  <h3>How shifts work</h3><ul class="help">
  <li>Clocking in puts you behind the counter. Customers queue in front of it and say what they want in a speech bubble (it's on the chalkboard and at the top of the screen too).</li>
  <li>Find the record on the racks or in The Stacks, pick it up and hand it over: tap the customer (or <b>Give</b>). In VR, point and pull the trigger at them, or let go of the record next to them.</li>
  <li>Quick, exact answers earn the best tips and build a streak. Wrong records cost patience; three strikes and they walk out.</li>
  <li>Stuck? <b>Another clue</b> (vague requests) or <b>Ask the till</b>, which halves the tip. Using Find also counts as asking the till.</li>
  <li>Recommendations (“something like…”) take any record in the right genre. Happy customers may come back as regulars.</li>
  <li>Spend your money on records in the <b>staff box</b> on the counter (staff discount) and on stuff for your bedroom.</li></ul>`;
  el.innerHTML = h;
}

/* ---------------------------------------------------------------
   PER-FRAME
   --------------------------------------------------------------- */
let boardT = 0, hudT = 0, speed = 1;
function tick(dt) {
  dt *= speed;
  if (SH && !SH.ended) {
    SH.next -= dt;
    const active = SH.queue.length;
    if (SH.spawned < SH.def.n && active < SH.def.queue && SH.next <= 0) { spawn(); SH.next = 6 + Math.random() * 8 }
    if (SH.spawned >= SH.def.n && !SH.queue.length) endShift(false);
    SH.queue.forEach(c => { if (c.state !== 'wait') return; const drain = (c.slot === 0 ? 1 : .45) / c.patMax; const before = c.p; c.p -= drain * dt;
      if (Math.floor(before * 10) !== Math.floor(c.p * 10)) drawBubble(c);
      if (c.p <= .25 && before > .25) talk(c, pick(['Is anyone serving?', 'I haven’t got all day…', '*taps foot*', 'Hellooo?']), 2.2);
      if (c.p <= 0) { talk(c, 'I’m off. Rubbish service.', 2); SH.streak = 0; SND.huff(); finishCustomer(c, 0, 0); leave(c) } });
    boardT -= dt; if (boardT <= 0) { boardT = 1; drawBoard() }
    hudT -= dt; if (hudT <= 0) { hudT = .5; hud() }
  }
  // move and animate the people
  A.camera.getWorldPosition(camP);
  for (let i = people.length - 1; i >= 0; i--) { const c = people[i];
    if (c.sayT > 0) { c.sayT -= dt; if (c.sayT <= 0) { c.say = null; drawBubble(c) } }
    const tgt = c.path[0];
    if (tgt) { const d = tgt.clone().sub(c.g.position); d.y = 0; const L = d.length(), sp = 1.25 * dt;
      if (L <= sp) { c.g.position.copy(tgt); c.path.shift() } else { d.multiplyScalar(sp / L); c.g.position.add(d); c.g.rotation.y = Math.atan2(d.x, d.z) }
      c.walk = (c.walk || 0) + dt * 9; const s = Math.sin(c.walk) * .45; c.legL.rotation.x = s; c.legR.rotation.x = -s; c.armL.rotation.x = -s * .6; c.armR.rotation.x = s * .6; if (c.av) poseAvatar(c, s * 1.4);
    } else {
      c.legL.rotation.x = c.legR.rotation.x = c.armL.rotation.x = c.armR.rotation.x = 0; if (c.av && c.walk) { poseAvatar(c, 0); c.walk = 0 }
      if (c.state === 'walkin') { c.state = 'wait'; drawBubble(c); if (c.slot === 0) talk(c, pick(['Hiya!', 'Alright?', 'Morning!', 'Hey there.']) + ' ' + (c.req.type === 'vague' ? c.req.text + ' ' + c.req.clues.slice(0, c.req.shown).join(' ') : c.req.text), 5) }
      if (c.state === 'leaving') { A.scene.remove(c.g); disposeAvatar(c); people.splice(i, 1); continue }
      // face the player
      const want = Math.atan2(camP.x - c.g.position.x, camP.z - c.g.position.z); let df = want - c.g.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); c.g.rotation.y += df * Math.min(1, dt * 3);
      c.head.position.y = c.look.h * .87 + Math.sin(performance.now() / 600 + i) * .004;
    }
    c.bubble.lookAt(camP);
  }
  // VR wrist ticket follows the left hand
  if (ticket && A.xr()) { const left = A.ctrls.find(s => s.src && s.src.handedness === 'left') || A.ctrls[1]; if (left && ticket.parent !== left.grip) left.grip.add(ticket); drawTicket() }
  else if (ticket) ticket.visible = false;
}
let camP = null;

/* ---------------------------------------------------------------
   INIT
   --------------------------------------------------------------- */
export function init(api) {
  A = api; THREE = api.THREE; load();
  camP = new THREE.Vector3();

  // staff box on the counter
  const bg = new THREE.Group(); bg.position.set(-5.15, 1.03, -1.95); A.scene.add(bg);
  const wood = A.M.crateWood || A.M.wood;
  [[.42, .02, .32, 0, 0, 0], [.42, .16, .02, 0, .08, .15], [.42, .16, .02, 0, .08, -.15], [.02, .16, .32, .2, .08, 0], [.02, .16, .32, -.2, .08, 0]].forEach(([w, h, d, x, y, z]) => A.box(w, h, d, wood, x, y, z, bg));
  const lab = A.canvasTex(512, 160, (x, w, h) => { x.fillStyle = '#ffd23f'; x.fillRect(0, 0, w, h); x.fillStyle = '#170707'; x.textAlign = 'center'; x.font = '54px "Archivo Black",sans-serif'; x.fillText('STAFF BOX', w / 2, 70); x.font = '800 30px Archivo,sans-serif'; x.fillText('drop a record in: take it home', w / 2, 120) });
  const lm = new THREE.Mesh(new THREE.PlaneGeometry(.4, .125), new THREE.MeshBasicMaterial({ map: lab })); lm.position.set(0, .09, .162); bg.add(lm);
  const bhit = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, .42), new THREE.MeshBasicMaterial({ visible: false })); bhit.position.y = .12; bhit.userData = { type: 'staffbox' }; bg.add(bhit); A.pickables.push(bhit);
  boxPos = new THREE.Vector3(-5.15, 1.1, -1.95);

  // VR wrist ticket
  ticketC = document.createElement('canvas'); ticketC.width = 512; ticketC.height = 300; const tt = new THREE.CanvasTexture(ticketC); tt.colorSpace = THREE.SRGBColorSpace;
  ticket = new THREE.Mesh(new THREE.PlaneGeometry(.17, .1), new THREE.MeshBasicMaterial({ map: tt })); ticket.position.set(0, .06, .05); ticket.rotation.set(-1.1, 0, 0); ticket.visible = false;

  // desktop HUD
  hudEl = document.getElementById('whud');

  // hooks
  const E = A.EXT;
  E.board = drawBoard;
  E.pick.customer = (h, hit) => give(h, hit.object.userData.cust);
  E.pick.staffbox = h => buy(h);
  E.pick.shiftboard = (h, hit) => { if (!hit.uv) return; const y = (1 - hit.uv.y) * 640, r = boardRows.find(([a, b]) => y >= a && y <= b); if (r) r[2](); else if (!SH) { renderPanel(); A.openPanel('pwork') } };
  E.release.push(h => { if (!h.held) return false; const hp = h.anchor.getWorldPosition(new THREE.Vector3());
    if (hp.distanceTo(boxPos) < .35) { buy(h); return true }
    const c = front(); if (c && hp.distanceTo(pos(c)) < .75) { give(h, c); return true } return false });
  E.find.push(() => { const c = front(); if (c && c.help === 0) { c.help = 1; A.toast('Looked it up: this customer’s tip is halved') } });
  E.tick.push(tick);
  E.acts.push((acts, area, held) => {
    const c = front();
    if (SH && c && area !== 'home') {
      if (held) acts.unshift([`Give to ${c.name}`, 'y', () => give(A.screenHand, c)]);
      if (c.req.type === 'vague') acts.push(['Another clue', '', () => clue(c)]);
      acts.push(['Ask the till', '', () => askTill(c)]);
    }
    if (held && area === 'shop' && !C.owned.includes(held.al.key)) acts.push([`Buy for home ${money(priceOf(held.al))}`, '', () => buy(A.screenHand)]);
  });
  document.getElementById('bwork').onclick = () => { renderPanel(); A.openPanel('pwork') };
  document.getElementById('wbody').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; const w = b.dataset.w;
    if (w === 'end') endShift(true); else if (w === 'home') { A.openPanel(null); A.EXT.goHome && A.EXT.goHome() } else if (w[0] === 's') { REPORT = null; startShift(SHIFTS[+w.slice(1)]) } });
  renderPanel(); drawBoard();
  // test hook
  window.WORK = { set speed(v) { speed = v }, C, get SH() { return SH }, startShift: i => startShift(SHIFTS[i]), give, front, clue, askTill, endShift, buy, SHIFTS, makeRequest };
}
