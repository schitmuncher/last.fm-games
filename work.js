/* Scrobble Records: WORK MODE
   Clock in behind the counter and run the shop. Customers ask for records from your own library,
   badly, like real people (Wax Heads-style clues), and you dig them out. Also: chat and questions,
   upselling, trade-in sellers to haggle with, a shoplifter to spot, shop music that sets the mood,
   daily goals, wages and tips to spend on records and your 90s bedroom (home.js).

   How it plugs in: shop.js calls init(api) once the records are loaded. Everything goes through
   that api object and the api.EXT hooks (pick, tick, acts, release, find, board, canPlay). */
import * as DANCE from './dance.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AVATARS, AV_BASE } from './avatars.js';

let A, THREE;

/* ---------------------------------------------------------------
   CAREER SAVE (shared with home.js)
   --------------------------------------------------------------- */
const KEY0 = 'ss-work-v1'; let KEY = KEY0; // each loaded library keeps its own progress (the built-in one uses the original key)
export const C = { cash: 0, earned: 0, shifts: 0, served: 0, perfect: 0, best: 0, rep: [], owned: [], items: {}, frames: {}, room: { wall: 0 }, regulars: [], tvHi: 0, caught: 0, bought: 0, xp: 0, signed: [], picks: [], shop: {}, tidied: 0, tags: {}, vault: {}, orders: [], week: null, types: [], spun: [], vips: 0, cal: null, start: 0, pop: 5, buzz: -1, nights: 0, nightLog: [] };
export function load() { try { Object.assign(C, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch (e) {} if (!Number.isFinite(C.cash)) C.cash = 0; if (!Number.isFinite(C.best)) C.best = 0 }
export function save() { if (!Number.isFinite(C.cash)) C.cash = 0; if (!Number.isFinite(C.best)) C.best = 0; try { localStorage.setItem(KEY, JSON.stringify(C)) } catch (e) {} }
export const money = n => '£' + (Math.round(n * 100) / 100).toFixed(2);
export const stars = () => C.rep.length ? C.rep.reduce((a, b) => a + b, 0) / C.rep.length : 0;
export const listeners = { owned: [], cash: [] };
export function addCash(n) { C.cash = Math.max(0, Math.round((C.cash + n) * 100) / 100); if (n > 0) C.earned += n; save(); listeners.cash.forEach(f => f()); }
const own = al => C.owned.includes(al.key);
const SHOP_UPS = [
  { id: 'dj', name: 'Auto DJ', price: 60, desc: 'Shop shuffle keeps going: the next random record drops when one ends' },
  { id: 'bargain', name: 'Bargain bin', price: 120, desc: 'Browsers buy from it: +£1.50 each' },
  { id: 'booth', name: 'Listening booth', price: 150, desc: 'Every customer waits 15% longer' },
  { id: 'coffee', name: 'Coffee machine', price: 200, desc: 'Free coffee: people at the back of the queue barely mind waiting' },
  { id: 'neon', name: 'Window neon', price: 250, desc: 'Tips +5% and one extra customer every shift' },
  { id: 'spk1', name: 'Shop speakers', price: 90, desc: 'Two speakers by the window: music fills the shop, and the whole queue enjoys it' },
  { id: 'spk2', name: 'More speakers', price: 120, desc: 'Two more at the back of the shop, for proper 3D sound', req: 'spk1' },
  { id: 'spk3', name: 'Stacks speakers', price: 150, desc: 'Speakers in The Stacks, so you hear the music while you dig', req: 'spk2' },
  { id: 'lounge', name: 'Listening room refit', price: 180, desc: 'Armchair, warm lamp, better sound: music puts customers in an even better mood' },
  { id: 'sound', name: 'Pro sound system', price: 300, desc: 'Proper PA for DJ nights and gigs: crowds 15% bigger, better reviews' },
  { id: 'floor', name: 'Bigger dance floor', price: 350, desc: 'Room for more dancers: crowds 12% bigger, more space to spread out' },
  { id: 'booth2', name: 'Second listening booth', price: 220, desc: 'Headphone booth: customers can try records even while music’s playing' },
  { id: 'neon2', name: 'Neon signs', price: 180, desc: 'Neon on the walls: tips +3%, and it looks the part' },
  { id: 'catbed', name: 'Cat bed', price: 40, desc: 'A bed for Side B by the counter. She naps there and customers are 3% more patient' },
  { id: 'annex', name: 'Backroom annex', price: 400, desc: 'Collectors visit for rare deep cuts from The Stacks, with big tips', rep: 2 },
];
const has = id => !!C.shop[id];
const REPS = [[0, 'Scruffy Corner Shop'], [25, 'Local Word-of-Mouth'], [55, 'Cult Favourite'], [85, 'Nantwich Institution']];
const repTier = () => { let r = 0; REPS.forEach(([x], i) => { if ((C.pop || 0) >= x) r = i }); return r };
/* ---------------------------------------------------------------
   TIME: a calendar, a clock and popularity
   The clock runs slowly while you wander (15 game minutes a real minute), jumps to a shift's start
   when you clock in, and moves on a day when you sleep. Popularity (5–100) decides how busy the
   shop is: it starts as a quiet backstreet shop and grows as you serve people well and host DJ nights.
   --------------------------------------------------------------- */
const DAYN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], DAYL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function calInit() { if (!C.start) { const d = new Date(); d.setHours(0, 0, 0, 0); C.start = d.getTime() } if (!C.cal) C.cal = { day: 0, t: 9 * 60 }; if (C.pop == null) C.pop = 5 }
const dateOf = day => new Date(C.start + day * 864e5), weekday = day => dateOf(day).getDay();
const calStr = (day = C.cal.day) => { const d = dateOf(day); return `${DAYN[d.getDay()]} ${d.getDate()} ${MONN[d.getMonth()]}` };
const hhmm = t => `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function newDay() { C.cal.day++; C.pop = Math.max(5, C.pop - .6); if (C.gig && C.cal.day > C.gig.day && !(DJ && DJ.self)) { const g = C.gig; C.gig = null; C.pop = Math.max(5, C.pop - 4); setTimeout(() => { A.toast(`You never turned up to your own ${g.name}! People came and found the shutters down. Popularity −4.`); drawGigPosters() }, 600) } save(); drawCal() }
function advance(min) { C.cal.t += min; while (C.cal.t >= 1440) { C.cal.t -= 1440; newDay() } }
function jumpTo(day, t) { while (C.cal.day < day) { C.cal.t = 0; newDay() } C.cal.t = Math.max(C.cal.t, t); save(); drawCal() }
export function popAdd(x) { C.pop = Math.max(5, Math.min(100, C.pop + (x > 0 ? x * (1 - C.pop / 125) : x))); save() }
const buzzX = () => C.buzz >= C.cal.day ? 1.3 : 1;
const daylight = t => { const h = t / 60; return h < 5.5 || h > 21 ? 0 : h < 8 ? (h - 5.5) / 2.5 : h > 18.5 ? (21 - h) / 2.5 : 1 };
function nextSlot(def) {
  if (def.rsd) return rsdSlot(def);
  if (!def.days) return C.cal.t < def.to * 60 - 60 ? { day: C.cal.day, t: Math.max(C.cal.t, def.from * 60), now: C.cal.t > def.from * 60 } : { day: C.cal.day + 1, t: def.from * 60 };
  for (let k = 0; k < 8; k++) { const d = C.cal.day + k; if (!def.days.includes(weekday(d))) continue;
    if (k === 0) { if (C.cal.t <= def.from * 60) return { day: d, t: def.from * 60 }; if (C.cal.t < def.to * 60 - 60) return { day: d, t: C.cal.t, now: true }; continue }
    return { day: d, t: def.from * 60 } }
  return { day: C.cal.day + 1, t: def.from * 60 };
}
/* your own booked night always comes first: a shift that would happen after it (or run into its 8pm start) can't be clocked into,
   so you can never skip past your gig by accident */
function shiftBlock(def) { if ((def.id === 'sat' || def.id === 'bigsat') && isRSD((def.slot || nextSlot(def)).day)) return 'Record Store Day instead'; if (!C.gig || def.dj || def.self) return ''; const sl = def.slot || nextSlot(def);
  if (sl.day > C.gig.day || (sl.day === C.gig.day && def.to > 20)) return `after your night (${gigWhen(C.gig)} 8pm)`; return '' }
const rotaOrder = () => SHIFTS.map((s, i) => ({ s, i, sl: nextSlot(s), lock: C.shifts < s.need })).sort((a, b) => (a.lock - b.lock) || (a.sl.day - b.sl.day) || (a.sl.t - b.sl.t));
function slotLabel(def) { const s = nextSlot(def), k = s.day - C.cal.day; return s.now ? 'open now' : k === 0 ? `today ${hhmm(s.t)}` : k === 1 ? `tomorrow ${hhmm(s.t)}` : `${calStr(s.day)} ${hhmm(s.t)}` }
const popN = def => def.dj ? def.n : Math.max(3, Math.min(def.n + 4, Math.round(def.n * (.45 + C.pop / 100 * .85) * buzzX())));
export function sleep() { if (SH) return A.toast('Finish your shift first'); if (C.gig && C.gig.day === C.cal.day && C.cal.t < 23 * 60) return A.toast(`Not yet! Your 🎤 ${C.gig.name} is tonight at 8pm. Start it from the board in the shop (or cancel it).`); const late = C.cal.t > 6 * 60; jumpTo(C.cal.day + (late ? 1 : 0), 8 * 60); C.cal.t = 8 * 60; save(); drawCal(); hud(); drawBoard();
  A.toast(`Morning! It's ${DAYL[weekday(C.cal.day)]} ${dateOf(C.cal.day).getDate()} ${MONN[dateOf(C.cal.day).getMonth()]}, day ${C.cal.day + 1}. Popularity ${Math.round(C.pop)}%.${C.gig && C.gig.day === C.cal.day ? ` 🎤 Tonight: your ${C.gig.name} at 8pm!` : C.gig && C.gig.day === C.cal.day + 1 ? ` 🎤 Tomorrow: your ${C.gig.name}.` : ''}${C.mess && C.mess.spots && C.mess.spots.length ? ' 🧹 The floor is still a mess from last night: grab the mop!' : ''} ${wxStr()} today.${C.newReview && C.reviews && C.reviews[0] ? ` 📰 ${PAPER}: ${starStr(C.reviews[0].stars)} “${C.reviews[0].head}”` : ''}`); C.newReview = false; drawWeather() }
let calC = null, calT = null, calKey = '';
function drawCal() { if (!calC) return; const d0 = dateOf(C.cal.day), key = C.cal.day + ':' + Math.floor(C.cal.t / 60) + ':' + C.nights; if (key === calKey) return; calKey = key;
  const x = calC.getContext('2d'), W = 512, H = 640; x.fillStyle = '#fbf7ef'; x.fillRect(0, 0, W, H); x.fillStyle = '#d0141b'; x.fillRect(0, 0, W, 96);
  x.fillStyle = '#fff'; x.font = '44px "Archivo Black",sans-serif'; x.textAlign = 'center'; x.fillText(`${MONN[d0.getMonth()].toUpperCase()} ${d0.getFullYear()}`, W / 2, 62);
  x.fillStyle = '#170707'; x.font = '800 22px Archivo,sans-serif'; ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((n, i) => x.fillText(n, 46 + i * 70, 130));
  const first = new Date(d0.getFullYear(), d0.getMonth(), 1), off = (first.getDay() + 6) % 7, dim = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
  for (let dd = 1; dd <= dim; dd++) { const k = off + dd - 1, cx = 46 + (k % 7) * 70, cy = 176 + Math.floor(k / 7) * 62, isToday = dd === d0.getDate(), dayIdx = C.cal.day + (dd - d0.getDate());
    const night = (C.nightLog || []).find(n => n.day === dayIdx);
    if (isToday) { x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(cx, cy - 8, 27, 0, 6.3); x.fill() } if (dayIdx < C.cal.day && dayIdx >= 0) { x.strokeStyle = 'rgba(208,20,27,.45)'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 16, cy - 20); x.lineTo(cx + 16, cy + 4); x.stroke() }
    x.fillStyle = (k % 7) > 4 ? '#b5401f' : '#170707'; x.font = `${isToday ? 800 : 600} 24px Archivo,sans-serif`; x.fillText(dd, cx, cy); if (night) { x.fillStyle = '#ff3d7f'; x.font = '20px sans-serif'; x.fillText('♪', cx + 22, cy - 14) } }
  x.fillStyle = '#5a4a3a'; x.font = '700 22px Archivo,sans-serif'; x.fillText(`Day ${C.cal.day + 1} · ${DAYL[d0.getDay()]} · ${hhmm(C.cal.t)}`, W / 2, H - 52); x.fillText(`Popularity ${Math.round(C.pop)}% · ${REPS[repTier()][1]}`, W / 2, H - 20, W - 30); calT.needsUpdate = true }
function buyUpgrade(id) { const u = SHOP_UPS.find(x => x.id === id); if (!u || has(id)) return;
  if (sandbox()) { C.ups = C.ups || {}; if (u.req && !has(u.req)) buyUpgrade(u.req); C.cash += u.price } 
  if (u.rep && repTier() < u.rep && !sandbox()) return A.toast(`${u.name} needs the shop to be a ${REPS[u.rep][1]} first`);
  if (u.req && !has(u.req)) return A.toast(`Buy ${SHOP_UPS.find(x => x.id === u.req).name} first`);
  if (C.cash < u.price) return A.toast(`${u.name} costs ${money(u.price)}. You've got ${money(C.cash)}.`);
  addCash(-u.price); C.shop[id] = true; save(); buildUpgradeProps(); snd('fanfare', { vol: .6 }); A.toast(`${u.name} installed! ${u.desc}.`); drawUps(); renderPanel() }
/* staff ranks: earn XP from customers, each rank adds a perk */
const RANKS = [[0, 'Saturday Kid', 'Just starting out'], [40, 'Shop Assistant', 'Customers wait 10% longer'], [120, 'Crate Digger', 'Vague customers remember one more clue'], [280, 'Vinyl Whisperer', 'Tips up 10%'], [600, 'Record Shop Legend', 'Staff discount up to 20%']];
const rank = () => { let r = 0; RANKS.forEach(([x], i) => { if (C.xp >= x) r = i }); return r };
function addXP(n, at) { const before = rank(); C.xp += n; save(); const r = rank(); if (r > before) { const [, name, perk] = RANKS[r]; snd('fanfare', { vol: .8 }); confetti(at || A.camera.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, .3, -1))); A.toast(`Promoted to ${name}! Perk: ${perk}`) } }
function addOwned(al) { if (own(al)) return; C.owned.push(al.key); save(); listeners.owned.forEach(f => f(al)) }

/* ---------------------------------------------------------------
   SHIFTS
   --------------------------------------------------------------- */
const SHIFTS = [
  { id: 'sat', name: 'Saturday morning', days: [6], from: 10, to: 13, n: 6, queue: 1, patience: 100, wage: 8, tipX: 1, need: 0, wide: 0, browse: 1, thief: 0, seller: 0,
    mix: { album: 4, artist: 3, song: 2, genre: 1, hum: 1, fav: 1 }, blurb: 'Easy-going browsers. A good first shift.' },
  { id: 'wkd', name: 'Weekday afternoon', days: [1, 2, 3, 4, 5], from: 13, to: 17, n: 8, queue: 2, patience: 90, wage: 11, tipX: 1.15, need: 1, wide: .3, browse: 2, thief: .5, seller: 1, celeb: .35, rush: .5,
    mix: { album: 2, artist: 2, song: 2, genre: 2, like: 2, vague: 2, single: 1, regular: 2, hum: 2, fav: 1 }, blurb: 'Students, crate diggers and the odd seller. Vague clues.' },
  { id: 'tbk', name: 'Throwback Night', days: [3, 4], from: 19, to: 23, n: 8, queue: 2, patience: 88, wage: 14, tipX: 1.3, need: 2, wide: 0, browse: 2, thief: .5, seller: 1, celeb: .4, rush: .4, throwback: true,
    mix: { album: 3, artist: 2, song: 3, hum: 3, vague: 1 }, blurb: 'One year of your listening, picked at random. Everyone wants that year’s records.' },
  { id: 'fri', name: 'Rainy Friday night', days: [5], from: 18, to: 22, n: 10, queue: 3, patience: 80, wage: 16, tipX: 1.4, need: 3, wide: .5, browse: 3, thief: 1, seller: 1, rain: true, celeb: .5, rush: .8,
    mix: { album: 1, song: 2, genre: 2, like: 3, vague: 3, single: 2, deep: 2, regular: 2, hum: 3, fav: 1 }, blurb: 'Busy, wet and picky. Watch for light fingers. Better tips.' },
  { id: 'rsd', name: '📀 Record Store Day', rsd: true, from: 8, to: 14, n: 15, queue: 5, patience: 74, wage: 25, tipX: 2, need: 2, wide: 0, browse: 3, thief: 1.2, seller: 0, celeb: .6,
    mix: { album: 3, artist: 1, song: 1, genre: 1, like: 1, vague: 1, single: 1, hum: 1, fav: 1 }, blurb: 'Third Saturday of the month. A queue round the block, limited exclusives, double tips and scraps over the last copy.' },
  { id: 'era', name: 'Era Wars', days: [6], from: 18, to: 22, n: 9, queue: 3, patience: 82, wage: 16, tipX: 1.4, need: 4, wide: 0, browse: 2, thief: .6, seller: 1, celeb: .3, rush: .5, era: true,
    mix: { album: 3, artist: 2, song: 3, hum: 2, vague: 1 }, blurb: 'Two years of your listening go head to head. Play one side’s era and the other side moans.' },
  { id: 'obs', name: 'Obsession Night', days: [0], from: 20, to: 23, n: 9, queue: 2, patience: 85, wage: 17, tipX: 1.5, need: 5, wide: 0, browse: 2, thief: .5, seller: 1, celeb: .5, rush: .4, obsess: true,
    mix: { album: 3, artist: 3, song: 3, hum: 2, fav: 2 }, blurb: 'Everyone wants the records you’ve played to death, and they can’t believe your play counts.' },
  { id: 'bigsat', name: 'Big Saturday', days: [6], from: 8, to: 18, n: 14, queue: 3, patience: 72, wage: 28, tipX: 2, need: 6, wide: .6, browse: 4, thief: 1, seller: 2, celeb: 1, rush: 1,
    mix: { album: 2, artist: 1, song: 2, genre: 2, like: 3, vague: 4, single: 2, deep: 3, regular: 2, hum: 3, fav: 2 }, blurb: 'Queues out the door, double tips, chaos.' },
];

/* ---------------------------------------------------------------
   PEOPLE
   --------------------------------------------------------------- */
const NAMES = ['Shaz', 'Kev', 'Pete', 'Gaz', 'Jade', 'Tom', 'Niamh', 'Barry', 'Stacey', 'Ollie', 'Mo', 'Bex', 'Dean', 'Lou', 'Raj', 'Carl', 'Fern', 'Sid', 'Bev', 'Yaz', 'Ian', 'Chloe', 'Mags', 'Wes', 'Tash', 'Ade', 'Rhi'];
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
  { k: 'Raver', pat: .9, tip: 1.1, style: { shirt: 0x19e5d5, inner: 0xff3d7f, legs: 0x2a2a3a, glasses: true, hair: 0xff7bd5 } },
  { k: 'Metalhead', pat: 1, tip: 1.1, style: { shirt: 0x111111, legs: 0x2b3440, hair: 0x1a1a1a, long: true, beard: true } },
  { k: 'Punk', pat: .8, tip: .9, style: { shirt: 0x2a2a2a, inner: 0xd0141b, legs: 0x5a2a6a, hair: 0x2ee86a } },
  { k: 'Pensioner', pat: 1.4, tip: 1.3, style: { shirt: 0x7a6a5a, cardigan: true, legs: 0x5a5a5a, glasses: true, hair: 0xe8e0d0 } },
];
const SKIN = [0xf1c9a5, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0x6b4226];
const HAIR = [0x1a1a1a, 0x4a2c17, 0x8a5a2b, 0xd9b26a, 0xb5401f, 0x777777, 0x2d1b4e, 0xe8e0d0];
const SHIRT = [0xd0141b, 0x1d3857, 0x2e7d4f, 0xffd23f, 0x6a4c93, 0x222222, 0xe87ea1, 0x3a86ff, 0xf4a261, 0xeeeeee];
const pick = a => a[Math.floor(Math.random() * a.length)];
function wpick(mix) { const e = Object.entries(mix); let t = e.reduce((a, [, w]) => a + w, 0) * Math.random(); for (const [k, w] of e) { if ((t -= w) <= 0) return k } return e[0][0] }
const CHAT = ['I used to work in a record shop in Crewe. Best job I ever had.', 'Saw them play the Bowling Green years ago. Proper sweaty.', 'My dad had this on cassette in the car. Wore it out.', 'I only buy vinyl now. Streaming feels like renting.', 'Is that the new carpet? Smells new.', 'My cat sleeps on my turntable. It’s a problem.', 'I’m making a mixtape for someone. Don’t ask.', 'Honestly, I just like the smell of old sleeves.', 'Rain’s chucking it down out there.', 'Do you lot still do the loyalty card?'];

/* ---------------------------------------------------------------
   MATCHING: forgiving about editions, "The", collaborations and unknown genres
   --------------------------------------------------------------- */
const baseT = t => A.norm(String(t).toLowerCase().replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/\s[-–:]\s.*(remaster|edition|version|deluxe|mono|stereo|live|mix).*$/, ' ').replace(/\b(deluxe|expanded|remaster(ed)?|anniversary|edition|bonus tracks?|special|super)\b.*$/, ' '));
const artN = a => A.norm(String(a).toLowerCase().replace(/^the\s+/, '').replace(/\s+(&|and|feat\.?|ft\.?|featuring|with|x|vs\.?)\s.*$/, ''));
const sameArtist = (a, b) => { const p = artN(a), q = artN(b); return !!p && !!q && (p === q || (p.length > 3 && q.length > 3 && (p.startsWith(q) || q.startsWith(p)))) };
const sameAlbum = (x, al) => x.key === al.key || (sameArtist(x.a, al.a) && baseT(x.t) === baseT(al.t));
const hasSong = (al, s) => { const n = baseT(s); return (al.songs || []).some(([t]) => baseT(t) === n) || (al.single && baseT(al.t) === n) };
const NEAR = { 'Indie & Alternative': ['Rock', 'Punk & Metal', 'Pop', 'Folk & Country'], 'Rock': ['Indie & Alternative', 'Punk & Metal', 'Pop', 'Folk & Country'], 'Punk & Metal': ['Rock', 'Indie & Alternative'],
  'Pop': ['Indie & Alternative', 'Rock', 'Soul, R&B & Funk', 'Electronic'], 'Electronic': ['Pop', 'Hip-Hop', 'Indie & Alternative'], 'Hip-Hop': ['Soul, R&B & Funk', 'Electronic'],
  'Soul, R&B & Funk': ['Jazz & Blues', 'Hip-Hop', 'Pop'], 'Jazz & Blues': ['Soul, R&B & Funk', 'Folk & Country', 'Classical & Other'], 'Folk & Country': ['Indie & Alternative', 'Jazz & Blues', 'Rock'],
  'World & Reggae': ['Jazz & Blues', 'Soul, R&B & Funk', 'Hip-Hop'], 'Classical & Other': ['Jazz & Blues'] };
/* genres are fine-grained now ('heavy metal', 'dream pop'); 'close enough' compares their families */
const famOf = g => (A.familyOf ? A.familyOf(g) : null) || g;
const gOf = al => { const g = A.genreOf(al); return g && g !== 'Everything else' ? g : null };
/* genre verdict: [score, reason] */
function genreScore(x, g, full = 1) { const xg = gOf(x); if (!xg) return [.6, 'never heard of them, but I’ll give it a go']; if (xg === g) return [full, '']; { const fg = famOf(g), fx = famOf(xg); if (fg === fx || (NEAR[fg] || []).includes(fx)) return [.5, `that’s more ${xg}, but close enough`] } return [0, `that’s ${xg}. I’m after ${g}`] }
function colourName(rgb) {
  if (!rgb) return null; const [r, g, b] = rgb.map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (l < .16) return 'really dark, nearly black'; if (l > .84) return 'mostly white'; const s = d / (1 - Math.abs(2 * l - 1)); if (s < .16) return 'kind of grey';
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
  return h < 15 || h >= 340 ? 'red' : h < 40 ? 'orange' : h < 65 ? 'yellow' : h < 160 ? 'green' : h < 195 ? 'teal' : h < 255 ? 'blue' : h < 290 ? 'purple' : 'pink';
}
function genreMap(pool) { const m = new Map(); pool.forEach(al => { const g = gOf(al); if (!g) return; if (!m.has(g)) m.set(g, []); m.get(g).push(al) }); return m }
const where = al => { const r = !al.single && A.ALB.includes(al); const k = A.sortKey(al.a)[0] || '#'; return r ? 'on one of the racks in the shop' : `in The Stacks, under “${/[a-z]/.test(k) ? k.toUpperCase() : '#'}”` };

/* ---------------------------------------------------------------
   REQUESTS. accept(album) returns [score, reason]: 0 wrong, in between "I'll take it", 1 perfect
   --------------------------------------------------------------- */
function makeRequest(type, def, cust) {
  const albums = A.ALL.filter(a => !a.single), singles = A.ALL.filter(a => a.single);
  const yp = cust && cust.pool ? cust.pool : SH && SH.yearPool && SH.yearPool.length ? SH.yearPool : null;
  const pool = def.obsess ? A.ALB.slice().sort((p, q) => q.n - p.n).slice(0, 30) : yp && Math.random() < .85 ? yp : Math.random() < def.wide ? albums.filter(a => a.n >= 3) : A.ALB;
  const al = pick(pool.length ? pool : albums);
  const ago = yp && yp.includes(al) ? ` Takes me back to ${cust && cust.era || SH.year}.` : al.n >= 500 || def.obsess ? pick([` ${al.n} plays?! You're obsessed with it!`, ' Heard you’re a bit obsessed with it.', ' Someone said the staff here play it constantly.']) : al.n <= 3 ? ' Nobody else ever asks for this one.' : '';
  const gm = genreMap(A.ALB), genres = [...gm].filter(([, l]) => l.length >= 4).map(([g]) => g);
  if ((type === 'genre' || type === 'like' || type === 'deep') && !genres.length) type = 'artist';
  if (type === 'single' && !singles.length) type = 'song';
  const wrongArtist = (x, a) => [0, `that’s ${x.a}. I wanted ${a}`];
  if (type === 'djtrack') { const t = DJ && DJ.cur; const al = t && t.al ? t.al : DJ && DJ.own.length ? pick(DJ.own) : null;
    if (al) return { type, base: 4, short: `DJ track: ${al.t}`, answer: al, g: gOf(al), text: t && t.al === al ? `The DJ just played “${t.title}” by ${al.a}. Have you got the record? I need it!` : `The DJ played something by ${al.a} earlier. “${al.t}”, I think? Got it?`,
      accept: x => sameAlbum(x, al) ? [1, ''] : sameArtist(x.a, al.a) ? [.6, 'right artist, wrong record'] : [0, `no, the one the DJ played: “${al.t}”`] }; type = 'album' }
  if (type === 'mystery') return { type, base: 3, short: 'A mystery crate lucky dip', text: pick(['I fancy a lucky dip. One from your mystery crate, no peeking!', 'Surprise me: something from that mystery crate on the counter.']),
    accept: x => MYST.has(x.key) ? [.85 + Math.random() * .15, ''] : [0, 'I wanted one from the mystery crate, no labels'] };
  if (type === 'mixtape') { const g = genres.length ? pick(genres) : null, gift = Math.random() < .4;
    return { type, base: 7, short: `Mixtape: 3 × ${g || 'anything good'}`, g, mix: [], scores: [], text: gift ? `Can you put a mixtape together for my ${pick(['sister', 'mate', 'dad', 'flatmate'])}? Three records${g ? `, all ${g}` : ''}. Hand them over one at a time.` : `Make me a mixtape! Three records for a ${g || 'proper good'} night in. One at a time.`,
      accept: x => g ? genreScore(x, g) : [.85, ''] } }
  if (type === 'collect' && cust.order) { const o = A.byKey.get(cust.order.key); if (o) return { type, base: 5, short: `Collecting: ${o.t}`, answer: o, g: gOf(o), text: `Hiya! I'm here to pick up the copy of “${o.t}” by ${o.a} you ordered in for me.`,
    accept: x => sameAlbum(x, o) ? [1, ''] : [0, `that's not my order. It was “${o.t}”`] }; type = 'album' }
  if (type === 'pick') { const picks = C.picks.map(k => A.byKey.get(k)).filter(Boolean); if (picks.length) { const pk = pick(picks);
    return { type, base: 3, short: `Staff pick: ${pk.t}`, answer: pk, g: gOf(pk), text: pick([`I saw “${pk.t}” in your Staff Picks. Is it any good? I'll take one.`, `That ${pk.a} record on the staff picks stand. Can I get a copy?`]),
      accept: x => sameAlbum(x, pk) ? [1, ''] : sameArtist(x.a, pk.a) ? [.5, 'not the one on the stand, but fine'] : [0, `no, the one on the stand: “${pk.t}”`] } } type = 'album' }
  if (type === 'collector') { const deep = albums.filter(a => a.n >= 1 && a.n <= 6 && !A.ALB.includes(a)); const d = pick(deep.length ? deep : albums);
    return { type, base: 9, short: `Rare: ${d.t}`, answer: d, g: gOf(d), text: `I collect rare pressings. Word is you've got “${d.t}” by ${d.a} out the back. Nobody else ever asks for it.`,
      accept: x => sameAlbum(x, d) ? [1, ''] : sameArtist(x.a, d.a) ? [.4, 'right artist, not the rare one'] : [0, `that's not it. “${d.t}”, ${d.a}`] } }
  if (type === 'regular' && cust.regular && cust.regular.stage === 1 && cust.regular.g) { const r = cust.regular, gm2 = genreMap(albums), list = (gm2.get(r.g) || []).slice().sort((p, q) => p.n - q.n);
    if (list.length) return { type: 'regular', base: 6, short: `Deeper ${r.g}`, answer: list[0], g: r.g, text: `Me again! I'm properly into ${r.g} now thanks to you. Give me something deeper: something nobody's heard.`,
      accept: x => { const [sc0, why] = genreScore(x, r.g); if (!sc0) return [0, why]; return [x.n <= 20 ? 1 : x.n <= 80 ? .75 : .5, x.n > 80 ? 'that one’s a bit obvious' : ''] } } }
  if (type === 'regular') { const r = cust.regular; if (!r || !r.key) type = 'like'; else {
    const g = r.g && gm.get(r.g) ? r.g : null, ans = g ? gm.get(g).filter(x => x.key !== r.key) : [];
    return { type, base: r.stage >= 2 ? 8 : 4, short: `More like ${r.t}`, text: r.stage >= 2 ? `${r.sig || 'Your favourite VIP is back!'} “${r.t}” is on repeat at mine. Surprise me with something like it.` : `Hiya, me again! That “${r.t}” you sold me was ace. Got anything else like it?`, answer: ans.length ? pick(ans) : null, g,
      accept: x => x.key === r.key ? [0, 'I’ve already got that one, you sold it me!'] : sameArtist(x.a, r.a) ? [.9, ''] : g ? genreScore(x, g) : [.6, ''] } } }
  if (type === 'album') return { type, base: 2, short: `${al.t} · ${al.a}`, answer: al, g: gOf(al), vaulted: C.vault[al.key] > C.shifts,
    text: pick([`Have you got “${al.t}” by ${al.a}?`, `I'm after “${al.t}”. ${al.a}. Any chance?`, `Do you have ${al.a}, “${al.t}”, on vinyl?`]) + (C.vault[al.key] > C.shifts ? ' Someone said you sold your last copy…' : ago),
    accept: x => sameAlbum(x, al) ? [1, ''] : sameArtist(x.a, al.a) ? [.3, `right band, wrong album. I wanted “${al.t}”`] : wrongArtist(x, al.a) };
  if (type === 'artist') { const gift = cust.kind.k === 'Gift shopper';
    return { type, base: 1.5, short: `Anything by ${al.a}`, answer: al, g: gOf(al),
      text: gift ? `It's my ${pick(['mum', 'brother', 'nan', 'mate', 'girlfriend', 'boyfriend'])}'s birthday. They love ${al.a}. Got anything?` : pick([`Got anything by ${al.a}?`, `Where's your ${al.a} section?`, `I need some ${al.a} in my life.`]),
      accept: x => sameArtist(x.a, al.a) ? [1, ''] : wrongArtist(x, al.a) } }
  if (type === 'song') { const songs = (al.songs || []).filter(([t]) => baseT(t) !== baseT(al.t)); const sg = songs.length ? pick(songs.slice(0, 6))[0] : (al.songs && al.songs[0] ? al.songs[0][0] : al.t);
    return { type, base: 3, short: `The one with “${sg}”`, answer: al, g: gOf(al),
      text: pick([`There's this song, “${sg}” by ${al.a}. Which record's it on?`, `Can't get “${sg}” out of my head. ${al.a}. Have you got the album?`]),
      accept: x => sameArtist(x.a, al.a) ? (hasSong(x, sg) || sameAlbum(x, al) ? [1, ''] : [.3, `that hasn’t got “${sg}” on it, but go on`]) : wrongArtist(x, al.a) } }
  if (type === 'genre') { const pg = C.picks.map(k => A.byKey.get(k)).filter(Boolean).map(gOf).filter(x => x && genres.includes(x)), g = pg.length && Math.random() < .35 ? pick(pg) : pick(genres), top = new Set(A.ALB.slice(0, 80).map(x => x.key));
    return { type, base: 3, short: `Some ${g}`, answer: pick(gm.get(g)), g,
      text: pick([`I'm in the mood for some ${g}. What would you recommend?`, `Surprise me. Something ${g}.`, `What's your best ${g} record?`]),
      accept: x => { const [s, r] = genreScore(x, g, top.has(x.key) ? 1 : .85); return [s, r] } } }
  if (type === 'like') { const g = pick(genres), arts = [...new Set(gm.get(g).map(x => x.a))], a = pick(arts), others = gm.get(g).filter(x => !sameArtist(x.a, a));
    if (!others.length) return makeRequest('artist', def, cust);
    return { type, base: 4, short: `Like ${a}, but not them`, answer: pick(others), g,
      text: pick([`I can't stop playing ${a}. Who else would I like?`, `Got anything that sounds a bit like ${a}? I've got all theirs.`]),
      accept: x => sameArtist(x.a, a) ? [.35, `I’ve got all their stuff already!`] : genreScore(x, g) } }
  if (type === 'single') { const s = pick(singles);
    return { type, base: 3, short: `7" of “${s.t}”`, answer: s, g: gOf(s),
      text: `Do you do 7-inch singles? I need “${s.t}” by ${s.a}. Check The Stacks?`,
      accept: x => !sameArtist(x.a, s.a) ? wrongArtist(x, s.a) : (x.single && baseT(x.t) === baseT(s.t)) ? [1, ''] : hasSong(x, s.t) ? [.7, 'not the single, but it’s on there'] : [.3, `wrong song. I wanted “${s.t}”`] } }
  if (type === 'deep') { const g = pick(genres);
    return { type, base: 4, short: `Obscure ${g}`, answer: gm.get(g).slice().sort((p, q) => p.n - q.n)[0], g,
      text: `What's the most obscure ${g} record you've got? Something nobody else has heard.`,
      accept: x => { const [s, r] = genreScore(x, g); if (!s) return [0, r]; const o = x.n <= 8 ? 1 : x.n <= 25 ? .8 : x.n <= 80 ? .55 : .3; return [s * o, o < .5 ? 'everyone’s heard that one' : ''] } } }
  if (type === 'hum') { const cand = A.ALB.filter(x => (x.songs || []).length); const h = pick(cand.length ? cand : [al]); const sg = h.songs && h.songs.length ? pick(h.songs.slice(0, 4))[0] : h.t;
    const g = gOf(h), clues = [`It's by someone beginning with “${h.a.replace(/^the\s+/i, '')[0].toUpperCase()}”.`, g ? `It's ${g}, I think.` : `I think it's on an album called something like “${h.t.split(' ')[0]}…”.`, `The song's called “${sg}”! It just came back to me.`];
    return { type: 'hum', base: 6, short: 'Name that tune ♪', answer: h, sg, g, clues, shown: 0, url: null,
      text: pick(['I don’t know what it’s called but it goes like this… ♪', 'Can you name this? It goes… ♪ da da daaa…', 'It’s been stuck in my head all week. It goes like… ♪']),
      accept: x => sameArtist(x.a, h.a) ? (hasSong(x, sg) || sameAlbum(x, h) ? [1, ''] : [.4, 'right band, but that song’s not on this one']) : [0, `no, that’s ${x.a}. Listen again!`] } }
  if (type === 'fav') { const top = new Set(A.ALB.slice(0, 25).map(x => x.key));
    return { type: 'fav', base: 4, short: 'Your favourite record', answer: A.ALB[0],
      text: pick(['What’s YOUR favourite record? Sell me on it.', 'Go on, what would you take to a desert island?', 'What do the staff love? I’ll buy whatever you’re obsessed with.']),
      accept: x => top.has(x.key) ? [1, `you've played this ${A.fmt(x.n)} times?! Sold`] : x.n >= 50 ? [.7, `${A.fmt(x.n)} plays, fair enough`] : [.4, `you've only played it ${x.n} time${x.n === 1 ? '' : 's'}… bit suspicious`] } }
  if (type === 'celeb') { const tops = (A.D.arts || []).slice(0, 40).map(a => a[0]).filter(a => albums.some(x => sameArtist(x.a, a))); const a = tops.length ? pick(tops) : al.a; const ans = albums.find(x => sameArtist(x.a, a));
    return { type: 'celeb', base: 15, short: `Signing for ${a}`, answer: ans, artist: a,
      text: `Hiya! I play in ${a}. Got any of our records in? Find me one and I'll sign it for you.`,
      accept: x => sameArtist(x.a, a) ? [1, ''] : [0, `that's not us! We're ${a}`] } }
  // vague: half-remembered records
  const v = pick(A.ALB.slice(0, 200)), clues = [];
  clues.push(`The band's name starts with “${v.a.replace(/^the\s+/i, '')[0].toUpperCase()}”.`);
  const w = v.t.split(/\s+/).length; clues.push(w === 1 ? 'The title is just one word.' : `The title's ${w} words long.`);
  const cn = colourName(A.COLOURS[v.key]); if (cn) clues.push(`I think the cover's ${cn}.`);
  const g = gOf(v); if (g) clues.push(`It's ${g}.`);
  clues.push(`The title starts with “${v.t[0].toUpperCase()}”.`);
  const sg = (v.songs || []).find(([t]) => baseT(t) !== baseT(v.t)); if (sg) clues.push(`There's a song on it called “${sg[0]}”.`);
  return { type: 'vague', base: 6, short: 'Can’t remember the name…', answer: v, clues, shown: 2, g,
    text: `I can't remember what it's called…`, accept: x => sameAlbum(x, v) ? [1, ''] : sameArtist(x.a, v.a) ? [.4, 'right band! Wrong album though'] : [0, `no, that’s not it. ${pick(clues.slice(0, 2))}`] };
}

/* ---------------------------------------------------------------
   SOUND (3D, from sound.js through the api)
   --------------------------------------------------------------- */
const DOORP = () => new THREE.Vector3(0, 2.2, -.2), TILLP = () => new THREE.Vector3(-3.95, 1.2, -1.95);
const snd = (n, o) => A.SFX && A.SFX.play(n, o);

/* ---------------------------------------------------------------
   AVATARS (VRM from the Open Source Avatars registry). Planned and preloaded when you clock in,
   cached on the device, and a customer only walks in once their avatar is ready (or after 8s).
   --------------------------------------------------------------- */
const AVBUF = new Map(), AVREADY = new Set(), AVCACHE = 'ss-avatars-v1';
function avatarFor(kind) { const m = new Date().getMonth(), season = m === 11 ? AVATARS.xmas : m === 9 ? AVATARS.halloween : null, s0 = season ? .15 : 0, r = Math.random();
  const pool = r < s0 ? season : r < s0 + .1 ? AVATARS.wild : r < s0 + .25 && AVATARS.crowd ? AVATARS.crowd : (AVATARS[kind.k] || AVATARS['Regular browser']); return pool && pool.length ? pick(pool)[1] : null }
function fetchAvatar(id) {
  const url = AV_BASE + id;
  if (!AVBUF.has(url)) AVBUF.set(url, (async () => {
    let cache = null; try { cache = await caches.open(AVCACHE); const hit = await cache.match(url); if (hit) return await hit.arrayBuffer() } catch (e) {}
    const c = new AbortController(), t = setTimeout(() => c.abort(), 30000);
    try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(r.status); if (cache) try { await cache.put(url, r.clone()) } catch (e) {} return await r.arrayBuffer() } finally { clearTimeout(t) }
  })().then(b => { AVREADY.add(url); return b }).catch(e => { AVBUF.delete(url); throw e }));
  return AVBUF.get(url);
}
const avReady = id => !id || AVREADY.has(AV_BASE + id);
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
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.colorSpace = THREE.SRGBColorSpace }) } });
  root.updateMatrixWorld(true);
  const Q = () => new THREE.Quaternion(), V3 = () => new THREE.Vector3();
  ['left', 'right'].forEach(sd => { const u = bones[sd + 'UpperArm'], l = bones[sd + 'LowerArm']; if (!u || !l) return;
    const d = l.getWorldPosition(V3()).sub(u.getWorldPosition(V3())); if (d.lengthSq() < 1e-8) return; d.normalize(); if (d.y < -.6) return;
    const tgt = new THREE.Vector3(Math.sign(d.x) * .22, -1, 0).normalize(), rot = Q().setFromUnitVectors(d, tgt);
    const wq = u.getWorldQuaternion(Q()), pq = u.parent.getWorldQuaternion(Q()).invert(); u.quaternion.copy(pq.multiply(rot.multiply(wq))); u.updateMatrixWorld(true) });
  root.updateMatrixWorld(true);
  const rig = {}; Object.entries(bones).forEach(([k, b]) => { rig[k] = { b, rest: b.quaternion.clone(), pW: b.parent.getWorldQuaternion(Q()) } });
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(V3()), k = height / Math.max(.3, size.y);
  const wrap = new THREE.Group(); root.scale.setScalar(k); root.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
  const turn = new THREE.Group(); turn.add(root); if (vrm0 || !vrm1) turn.rotation.y = Math.PI; wrap.add(turn);
  return { wrap, rig, h: size.y * k, f: (vrm0 || !vrm1) ? -1 : 1 };
}
function poseAvatar(c, swing, look = 0, dance = 0, b = 0) {
  const rig = c.av.rig, X = c._axis || (c._axis = new THREE.Vector3(1, 0, 0)), Y = c._ay || (c._ay = new THREE.Vector3(0, 1, 0)), q = c._q || (c._q = new THREE.Quaternion()), t = c._t || (c._t = new THREE.Quaternion());
  const set = (n, ang, ax = X) => { const r = rig[n]; if (!r) return; t.setFromAxisAngle(ax, ang); q.copy(r.pW).invert().multiply(t).multiply(r.pW).multiply(r.rest); r.b.quaternion.copy(q) };
  set('leftUpperLeg', swing * .5); set('rightUpperLeg', -swing * .5); set('leftUpperArm', -swing * .35); set('rightUpperArm', swing * .35);
  set('leftLowerLeg', -Math.max(0, swing) * .4); set('rightLowerLeg', Math.min(0, swing) * .4); set('head', look, Y);
  if (dance === 2) { const s1 = Math.sin(b), s2 = Math.sin(b * .5); set('leftUpperArm', -2.2 + s1 * .45); set('rightUpperArm', -2.2 - s1 * .45); set('leftLowerArm', -.6 - Math.abs(s1) * .4); set('rightLowerArm', -.6 - Math.abs(s1) * .4);
    set('leftUpperLeg', .15 + Math.max(0, s1) * .25); set('rightUpperLeg', .15 + Math.max(0, -s1) * .25); set('leftLowerLeg', -.3 - Math.max(0, s1) * .3); set('rightLowerLeg', -.3 - Math.max(0, -s1) * .3); set('head', s2 * .35, Y) }
  else if (dance === 1) set('neck', Math.sin(b) * .14);
  else if (dance === -1) set('head', Math.sin(b * 1.3) * .35, Y);
}
const danceMood = () => DJ && DJ.night ? DANCE.moodFor(DJ.night) : 'party';
/* ---------------------------------------------------------------
   PUSHING: everyone has a bit of momentum. Walk into people, shove them with your hands in VR, or use the Push button:
   they stagger, grumble and walk back to where they were. On hard nights (punk, metal, grunge, emo) with the energy up,
   the middle of the floor turns into a mosh pit: moshers bounce off each other (and off you).
   --------------------------------------------------------------- */
const PIT = [-1.2, -5.4, 1.45]; let pitMode = 'mosh', pitModeT = 0, pitWas = false, lastCam = null, camV = { x: 0, z: 0 }, handPrev = [null, null];
function pitOn() { if (DJ && DJ.on && DJ.forcePit > performance.now()) return true; return !!(DJ && DJ.on && DANCE.moodFor(DJ.night) === 'hard' && (DJ.self ? DJ.energy > .5 && DJ.cur : true) && window.CLUB && window.CLUB.energy > .5) }
function canStand(x0, z0, x1, z1) { if (A.bodyOk) return A.bodyOk(x0, z0, x1, z1) || (!A.bodyOk(x0, z0, x0, z0) && A.walkable(x1, z1)); if (A.walkable(x1, z1)) return true; return !A.walkable(x0, z0) && x1 > -5.75 && x1 < 10.6 && z1 > -8.85 && z1 < -.3 }
const headRoom = (c, x) => (A.ceilAt ? A.ceilAt(x) : 3.14) - (((c.av ? c.av.h : c.look.h) || 1.7) + .05);
function shove(c, vx, vz, by = 'you', src = null) {
  if (!c || !c.g || c.state === 'leaving') return; if (by === 'you' || by === 'thrown') src = 'player';
  if (src === 'player' && c.clubber && nightOn()) { const pw = Math.hypot(vx, vz); if (c.bully) { if (bullyHit(c, pw > 4.5 ? 2 : 1)) return } else if (!c.ko) angerAdd(c, 14 + drunkLvl(c) * 6, pick(['Oi! Watch it!', 'You want some?!'])) }
  if (c.ko) { c.vx = (c.vx || 0) + vx * .3; c.vz = (c.vz || 0) + vz * .3; return }
  maybeFight(c, by, src);
  if (!(c.pushed > 0) && !c.mosher) c.anchor = c.path.length ? null : c.g.position.clone();
  const mass = c.mass || (c.mass = Math.max(.75, Math.min(1.3, ((c.av ? c.av.h : c.look.h) || 1.7) / 1.7 + (Math.random() - .5) * .2))); vx /= mass; vz /= mass;
  if (c.thief && !c.caught && (by === 'you' || by === 'thrown' || by === 'strike')) tackleThief(c);
  c.vx = (c.vx || 0) + vx; c.vz = (c.vz || 0) + vz; const sp = Math.hypot(c.vx, c.vz); if (sp > 3.6) { c.vx *= 3.6 / sp; c.vz *= 3.6 / sp }
  if ((by === 'strike' || by === 'you') && sp > 3 && !c.air && c.av && Math.random() < .45) { c.air = true; c.vy = 1.2 + Math.random() * 1.4; c.homeSpot = c.homeSpot || c.g.position.clone() }
  if (by === 'strike' || by === 'thrown' || (by === 'you' && sp > 2.4)) gore(c, vx, vz, sp);
  c.pushed = Math.max(c.pushed || 0, c.mosher ? .45 : .9 + Math.min(1, sp * .3));
  if (!c.fallen && !c.air && c.av && sp > (c.mosher ? 2.1 : 2.6) && Math.random() < (by === 'strike' || by === 'thrown' ? .55 : c.mosher ? .35 : .25)) knockDown(c, vx, vz);
  if (by !== 'you') return;
  if (c.djNPC && DJ && DJ.on && !DJ.self && !c.ousted && !DJ.band) return takeover();
  if (c.mosher && pitOn()) { if (Math.random() < .4) floatText(c, pick(['YEAH!', 'WOO!', 'COME ON!', '🤘']), '#ff7bd5'); return }
  if (!c.say || Math.random() < .5) talk(c, pick(['Oi!', 'Watch it!', 'Steady on!', 'Do you mind?!', 'Easy, tiger!', 'Who pushed me?!']), 1.8);
  if (c.state === 'wait' || c.state === 'upsell') { c.shoved = (c.shoved || 0) + 1; if (c.shoved >= 2 && SH) { talk(c, 'Right, I’m off. Rude!', 2.5); popAdd(-.8); leave(c) } }
  snd('huff', { obj: c.g, vol: .35 });
}
/* flat on their back: down for a couple of seconds, then up again (pit etiquette: the people nearby stop and help) */
/* about a third of people are feisty: shove, throw at or hit them and they square up, shove back, then go back to what they were doing */
/* getting hit: you're knocked back (smoothly, never through walls), the view shakes, a POW pops up, you might drop what you're
   holding, and three quick hits put you on the floor seeing stars for a couple of seconds */
let KICK = { vx: 0, vz: 0, shake: 0, hits: [], dazed: 0 };
function playerHit(c, nx, nz, k = 1) {
  const xr = A.xr(), f = (xr ? 1.6 : 3.4) * k; KICK.vx += nx * f; KICK.vz += nz * f; KICK.shake = .35; snd('smack', { at: camP, vol: .9 }); snd('huff', { at: camP, vol: .6, rate: .8 }); hitFlash();
  if (xr) A.ctrls.forEach(st => A.buzz(st.h, 1, 220)); pow(camP.clone().add(new THREE.Vector3(-nx * .5, -.1, -nz * .5)));
  const held = A.ctrls.map(st => st.h).concat(A.screenHand ? [A.screenHand] : []).find(h => h && h.held); if (held && Math.random() < .35) { A.putBack(held); A.toast(`💥 ${c.name} knocked the record out of your hand!`) }
  const now = performance.now(); KICK.hits = KICK.hits.filter(t => now - t < 6000); KICK.hits.push(now);
  if (KICK.hits.length >= 3) { KICK.hits = []; KICK.dazed = 2.6; A.toast(`💫 ${c.name} floored you! Seeing stars…`); snd('thud', { at: camP, vol: .9 }); if (xr) A.ctrls.forEach(st => A.buzz(st.h, 1, 600)); dazeFX(true) }
}
let powTex = null;
function pow(at) { powTex = powTex || A.canvasTex(256, 160, (x, w, h) => { x.translate(w / 2, h / 2); x.fillStyle = '#ffd23f'; x.beginPath(); for (let i = 0; i < 18; i++) { const r = i % 2 ? 46 : 76, a = i / 18 * Math.PI * 2; x.lineTo(Math.cos(a) * r * 1.5, Math.sin(a) * r) } x.fill(); x.strokeStyle = '#170707'; x.lineWidth = 6; x.stroke(); x.fillStyle = '#d0141b'; x.font = '900 64px Archivo,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.rotate(-.12); x.fillText('POW!', 0, 4) });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: powTex, depthTest: false, transparent: true })); sp.position.copy(at); sp.scale.set(.42, .26, 1); sp.renderOrder = 30; A.scene.add(sp); let t = 0;
  const f = dt => { t += dt; sp.scale.set(.42 * (1 + t * 1.5), .26 * (1 + t * 1.5), 1); sp.material.opacity = Math.max(0, 1 - t * 2.2); if (t > .45) { A.scene.remove(sp); sp.material.dispose(); return true } return false }; KICK.fx = (KICK.fx || []).concat([f]) }
function dazeFX(on) { let el = document.getElementById('dazed'); if (!el) { el = document.createElement('div'); el.id = 'dazed'; el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:41;display:flex;align-items:center;justify-content:center;font-size:64px;letter-spacing:18px;opacity:0;transition:opacity .4s;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 30%,rgba(40,0,60,.55) 100%)'; el.textContent = '💫⭐💫'; document.body.appendChild(el) } el.style.opacity = on ? '1' : '0'; el.style.animation = on ? 'spinStars 1s linear infinite' : '';
  if (!document.getElementById('dazedcss')) { const st = document.createElement('style'); st.id = 'dazedcss'; st.textContent = '@keyframes spinStars{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}'; document.head.appendChild(st) } }
function kickTick(dt) {
  if (KICK.fx) KICK.fx = KICK.fx.filter(f => !f(dt));
  const sp = Math.hypot(KICK.vx, KICK.vz); if (sp > .02) { const d = A.dolly.position, nx = d.x + KICK.vx * dt, nz = d.z + KICK.vz * dt; if (!A.walkable || A.walkable(nx, nz)) { d.x = nx; d.z = nz } else { KICK.vx *= -.3; KICK.vz *= -.3; snd('thud', { at: camP, vol: .5 }) } const k = Math.exp(-7 * dt); KICK.vx *= k; KICK.vz *= k } else KICK.vx = KICK.vz = 0;
  if (KICK.shake > 0) { KICK.shake -= dt; const a = KICK.shake * .06; A.dolly.position.x += (Math.random() - .5) * a; A.dolly.position.z += (Math.random() - .5) * a }
  if (KICK.dazed > 0) { KICK.dazed -= dt; A.dolly.rotation.z = Math.sin(performance.now() / 260) * .05 * Math.min(1, KICK.dazed); if (KICK.dazed <= 0) { A.dolly.rotation.z = 0; dazeFX(false) } }
}
const dazed = () => KICK.dazed > 0;
function hitFlash() { let el = document.getElementById('hitflash'); if (!el) { el = document.createElement('div'); el.id = 'hitflash'; el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;background:radial-gradient(ellipse at center,rgba(255,0,0,0) 40%,rgba(200,0,0,.55) 100%);opacity:0;transition:opacity .35s'; document.body.appendChild(el) } el.style.transition = 'none'; el.style.opacity = '1'; requestAnimationFrame(() => { el.style.transition = 'opacity .5s'; el.style.opacity = '0' }) }
function maybeFight(c, by, src) {
  if (!src || c.grudge || c.djNPC || c.carried || (c.mosher && pitOn() && src !== 'player')) return;
  if (c.feisty == null) c.feisty = Math.random() < (/Goth|Crate|Dad/.test(c.kind && c.kind.k || '') ? .5 : .3);
  if (!c.feisty || (by === 'bump' && Math.random() < .5)) return;
  setTimeout(() => { if (!people.includes(c) || c.state === 'leaving' || c.carried) return; c.grudge = { who: src, hits: 1 + (Math.random() < .4 ? 1 : 0), t: 8, cd: .4 + Math.random() * .5 };
    talk(c, pick(['Right, that’s it!', 'You want some?!', 'Oh, it’s ON.', 'Come here, you!', 'Who do you think you are?!']), 2.2) }, 700 + Math.random() * 500);
}
function fightTick(c, dt) {
  const g = c.grudge; g.t -= dt; g.cd -= dt; const tp = g.who === 'player' ? camP : (g.who && g.who.g && people.includes(g.who) && g.who.state !== 'leaving' ? g.who.g.position : null);
  if (!tp || g.t <= 0 || g.hits <= 0 || c.fallen > 0 || c.carried) { c.grudge = null; if (c.fightHome && !c.clubber && c.state !== 'leaving') c.path = [c.fightHome.clone()]; c.fightHome = null; if (c.av) c.av.wrap.rotation.set(0, 0, 0); return false }
  if (!c.fightHome) c.fightHome = c.g.position.clone();
  const p = c.g.position, dx = tp.x - p.x, dz = tp.z - p.z, d = Math.hypot(dx, dz) || 1; c.g.rotation.y = Math.atan2(dx, dz);
  if (d > .72 && !(g.stuck > 1.2 && d < 2.6)) { const sp = 1.8 * dt, nx = p.x + dx / d * sp, nz = p.z + dz / d * sp; if (canStand(p.x, p.z, nx, nz)) { p.x = nx; p.z = nz; g.stuck = 0 } else if ((g.stuck = (g.stuck || 0) + dt) > 4) { g.t = 0; talk(c, pick(['Come out from behind there!', 'Hiding behind the counter, eh?', 'I’ll be back!']), 2) } c.walk = (c.walk || 0) + dt * 9; if (c.av) poseAvatar(c, Math.sin(c.walk) * 1.4); return true }
  if (c.av) { DANCE.pose(c, 'punch', performance.now() / 180, 1, 0); c.av.wrap.rotation.x = g.cd < .35 ? .45 : g.cd < .6 ? -.25 : (d > .9 ? .35 : 0) }
  if (g.cd < .3 && g.cd > 0 && d > .5) { p.x += dx / d * dt * 2.4; p.z += dz / d * dt * 2.4 } // the lunge
  if (g.cd <= 0) { g.cd = 1.1; g.hits--; const nx = dx / d, nz = dz / d;
    if (g.who === 'player') { playerHit(c, nx, nz, (c.drunk || 0) > 3 ? 1.3 : 1);
      talk(c, pick(['Have some of that!', 'Not so funny now, eh?', 'Push me again, I dare you!', 'And STAY back!']), 2); if (Math.random() < .5) A.toast(`${c.name} shoved you back!`) }
    else { shove(g.who, nx * 4.4, nz * 4.4, 'strike', c); pow(g.who.g.position.clone().add(new THREE.Vector3(0, (g.who.look.h || 1.7) * .8, 0))); snd('smack', { obj: g.who.g, vol: .5 }); talk(c, pick(['Watch it, pal!', 'You started it!', 'Back off!']), 1.8);
      people.filter(o => o !== c && o !== g.who && !o.grudge && !o.mosher && o.g.position.distanceTo(c.g.position) < 3.5).slice(0, 3).forEach((o, k) => { if (!o.say && Math.random() < .5) setTimeout(() => talk(o, pick(['FIGHT! FIGHT! FIGHT!', 'Ooooh!', 'Take it outside!', 'Get him!']), 1.6), k * 300) }) } }
  return true;
}
function knockDown(c, hx = 0, hz = 0) {
  if (hx || hz) c.g.rotation.y = Math.atan2(-hx, -hz); // face whoever hit them, so they go over backwards
  c.injuries = (c.injuries || 0) + 1; injuryLook(c); if (GORE()) splat(c.g.position.x - Math.sin(c.g.rotation.y) * .7, c.g.position.z - Math.cos(c.g.rotation.y) * .7, .35 + Math.random() * .25);
  c.fallen = 2.2 + Math.random() * 1.4; c.fallT = 0; dizzy(c); c.pushed = c.fallen; snd('thud', { obj: c.g, vol: .5 }); floatText(c, pick(['💥', 'OOF!', 'WHOA!', 'DOWN!']), '#ffb347');
  if (c.mosher && pitOn()) people.filter(o => o !== c && o.mosher && o.g.position.distanceTo(c.g.position) < 1.6).slice(0, 2).forEach(o => { o.helping = c; o.helpT = c.fallen; if (!o.say && Math.random() < .5) talk(o, pick(['You alright, mate?', 'Up you get!', 'Pit rules: pick ’em up!']), 2) });
  else if (!c.say) talk(c, pick(['Ow! My back!', 'Who did that?!', 'I’m alright… I’m alright…']), 2.2);
}
/* cartoon blood and bruises (Settings can turn them off): splats on the floor, dizzy stars, then plasters and a black eye */
const GORE = () => !A.LS || A.LS.get('ss-gore', true);
let SPLATS = [], splatTex = null, dropMesh = null, DROPS = [];
function splatTexture() { return splatTex || (splatTex = A.canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#b3061a'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(64 + (Math.random() - .5) * 50 * (i ? 1 : 0), 64 + (Math.random() - .5) * 50 * (i ? 1 : 0), i ? 4 + Math.random() * 9 : 26 + Math.random() * 8, 0, Math.PI * 2); x.fill() } x.fillStyle = 'rgba(255,90,90,.35)'; x.beginPath(); x.arc(56, 56, 10, 0, Math.PI * 2); x.fill() })) }
function splat(x, z, size) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: splatTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.3); m.position.set(x, .004 + Math.random() * .002, z); A.scene.add(m); SPLATS.push({ m, t: 0 }); if (SPLATS.length > 45) { const o = SPLATS.shift(); A.scene.remove(o.m); o.m.material.dispose(); o.m.geometry.dispose() }
}
function gore(c, vx, vz, sp) { if (!GORE()) return; const h = ((c.av ? c.av.h : c.look.h) || 1.7) * .9, p = c.g.position;
  if (!dropMesh) { dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xc0081c }), 80); dropMesh.frustumCulled = false; A.scene.add(dropMesh); for (let i = 0; i < 80; i++) DROPS.push({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), live: false }) }
  const n = Math.min(14, Math.round(sp * 3)); let k = 0; for (const d of DROPS) { if (d.live) continue; d.live = true; d.p.set(p.x, h, p.z); d.v.set(vx * .35 + (Math.random() - .5) * 1.4, .6 + Math.random() * 1.6, vz * .35 + (Math.random() - .5) * 1.4); if (++k >= n) break }
  c.hits = (c.hits || 0) + 1; if (c.hits === 3 || c.hits === 6) { c.injuries = (c.injuries || 0) + 1; injuryLook(c) } }
function goreTick(dt) {
  if (dropMesh) { const m4 = new THREE.Matrix4(); DROPS.forEach((d, i) => { if (d.live) { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y <= .005) { d.live = false; if (Math.random() < .35) splat(d.p.x, d.p.z, .06 + Math.random() * .08); d.p.y = -9 } } m4.makeTranslation(d.p.x, d.p.y, d.p.z); dropMesh.setMatrixAt(i, m4) }); dropMesh.instanceMatrix.needsUpdate = true }
  for (let i = SPLATS.length - 1; i >= 0; i--) { const o = SPLATS[i]; o.t += dt; if (o.t > 50) { o.m.material.opacity = Math.max(0, 1 - (o.t - 50) / 8); if (o.t > 58) { A.scene.remove(o.m); o.m.material.dispose(); o.m.geometry.dispose(); SPLATS.splice(i, 1) } } }
  people.forEach(c => { if (c.stars) { c.starsT -= dt; c.stars.rotation.y += dt * 5; if (c.starsT <= 0) { c.g.remove(c.stars); c.stars = null } } });
}
let starTex = null;
function dizzy(c) { if (c.stars) { c.starsT = 3.5; return } starTex = starTex || A.canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#ffd23f'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 30, a = i / 10 * Math.PI * 2 - Math.PI / 2; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r) } x.fill() });
  const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, depthTest: false })); sp.scale.setScalar(.11); const a = i / 4 * Math.PI * 2; sp.position.set(Math.cos(a) * .2, 0, Math.sin(a) * .2); g.add(sp) }
  const hh = (c.av ? c.av.h : c.look.h) || 1.7; g.position.set(0, c.fallen ? .28 : hh + .12, c.fallen ? -hh * .88 : 0); c.g.add(g); c.stars = g; c.starsT = 3.5 }
/* plasters and a shiner: stuck to the head after a few knocks */
let plasterTex = null, eyeTex = null;
function injuryLook(c) { if (!GORE() || !c.av || !c.av.rig.head) return; const hb = c.av.rig.head.b, ws = hb.getWorldScale(new THREE.Vector3()).x || 1, fw = c.av.f || -1;
  plasterTex = plasterTex || A.canvasTex(96, 96, (x, w, h) => { x.translate(48, 48); [.7, -.7].forEach(r => { x.save(); x.rotate(r); x.fillStyle = '#e8c39a'; x.fillRect(-40, -11, 80, 22); x.fillStyle = '#d9a97a'; x.fillRect(-12, -9, 24, 18); x.fillStyle = 'rgba(120,70,40,.4)'; for (let i = -30; i < 34; i += 8) { x.fillRect(i, -8, 2, 2); x.fillRect(i, 6, 2, 2) } x.restore() }) });
  eyeTex = eyeTex || A.canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(70,20,90,.95)'); g.addColorStop(.6, 'rgba(110,40,120,.6)'); g.addColorStop(1, 'rgba(110,40,120,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h) });
  const add = (map, size, ox, oy) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: true })); sp.scale.setScalar(size / ws); const v = c.av.rig.head.b.worldToLocal(c.av.rig.head.b.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(ox, oy, .11 * fw * -1).applyQuaternion(c.g.quaternion))); sp.position.copy(v); hb.add(sp); return sp };
  if (c.injuries === 1 && !c.shiner) c.shiner = add(eyeTex, .07, .035, .04); else if (c.injuries >= 2 && !c.plaster) c.plaster = add(plasterTex, .085, -.03, .09) }
const STRIKERS = new Set(['windmill', 'spinKick', 'flyingKick', 'swatFlies', 'bikeFists', 'slamBarge']);
function strike(c) { // a pit move landing on whoever's in front (including you)
  const p = c.g.position, fy = c.g.rotation.y + (c.av ? c.av.wrap.rotation.y : 0), fx = Math.sin(fy), fz = Math.cos(fy), kick = c._move === 'spinKick' || c._move === 'flyingKick';
  const reach = kick ? 1.0 : .8; let best = null, bd = reach;
  for (const o of people) { if (o === c || o.state === 'leaving' || o.fallen || o.djNPC) continue; const dx = o.g.position.x - p.x, dz = o.g.position.z - p.z, d = Math.hypot(dx, dz); if (d < bd && (kick || (dx * fx + dz * fz) / (d || 1) > .3)) { bd = d; best = o } }
  if (best) { const dx = best.g.position.x - p.x, dz = best.g.position.z - p.z, d = Math.hypot(dx, dz) || 1, f = kick ? 3.2 : 2.3; shove(best, dx / d * f, dz / d * f, 'strike', c); snd('smack', { obj: best.g, vol: .5 }); if (Math.random() < .5) floatText(best, pick(['POW!', 'THWACK!', 'OOF!', '💥']), '#ff5a63'); c.strikeCD = 1 + Math.random(); return }
  const dx = camP.x - p.x, dz = camP.z - p.z, d = Math.hypot(dx, dz);
  if (d < reach && (kick || (dx * fx + dz * fz) / (d || 1) > .3)) { c.strikeCD = 1.6; snd('smack', { at: camP, vol: .7 });
    if (A.xr()) A.ctrls.forEach(st => A.buzz(st.h, 1, 140)); else { A.dolly.position.x += dx / d * .22; A.dolly.position.z += dz / d * .22 } hitFlash();
    if (Math.random() < .35) A.toast(pick([`${c.name} caught you with a ${kick ? 'flying kick' : 'windmill'}!`, 'Ouch! Welcome to the pit.', 'You took one to the chest!'])) }
}
/* picking people up: grip someone in VR (from a distance too) and move them; let go mid-swing to throw them.
   On a phone, "Pick up" carries them in front of you, then put them down or throw them. */
function grabPerson(c, by) {
  if (c && c.thief && !c.caught) tackleThief(c);
  if (!c || c.carried || c.state === 'leaving') return false;
  if (c.djNPC && DJ && DJ.on && !DJ.self && !c.ousted && !DJ.band) takeover();
  c.carried = by; c.wasCarried = true; c.homeSpot = c.g.position.clone(); c.path = []; c.vx = c.vz = c.vy = 0; c.air = false; c.pushed = 0; c.fallen = 0; if (c.av) c.av.wrap.rotation.set(c.ko ? -1.2 : 0, 0, 0);
  if (c.ko) { talk(c, '💫 zzz…', 2); A.ui(); c.cPrev = c.g.getWorldPosition(new THREE.Vector3()); c.cv = new THREE.Vector3(); if (by === 'screen') { A.camera.add(c.g); c.g.position.set(0, -1.15, -1.25); c.g.rotation.set(0, Math.PI, 0) } else by.c.attach(c.g); return true }
  if (by === 'screen') { A.camera.add(c.g); c.g.position.set(0, -1.15, -1.25); c.g.rotation.set(0, Math.PI, 0) } else by.c.attach(c.g);
  c.cPrev = c.g.getWorldPosition(new THREE.Vector3()); c.cv = new THREE.Vector3();
  talk(c, pick(['Whoa! Put me down!', 'AAAH!', 'Hey! I’m not a record!', 'Wheee!', 'Oi oi oi!']), 2.2); snd('huff', { obj: c.g, vol: .4 }); A.ui(); return true;
}
/* a carried person can't pass through walls, racks or the counter: if your hand goes somewhere they can't be, they stay at
   the last place they fit (and bump into it). They swing with your movement, and knock over anyone they're swung into */
function carryCollide(c, wp, dt) {
  const last = c.cOk || (c.cOk = c.cPrev.clone()); let blocked = !canStand(last.x, last.z, wp.x, wp.z) || wp.y < -.02;
  if (blocked) { const tgt = new THREE.Vector3(canStand(last.x, last.z, wp.x, last.z) ? wp.x : last.x, Math.max(0, wp.y), canStand(last.x, last.z, last.x, wp.z) ? wp.z : last.z);
    c.g.parent.worldToLocal(c.g.position.copy(tgt)); wp.copy(tgt); const sp = c.cv ? c.cv.length() : 0; if (sp > 2.2 && !(c.bumpT > 0)) { c.bumpT = .5; snd('thud', { obj: c.g, vol: Math.min(.9, .3 + sp * .1) }); talk(c, pick(['OW!', 'My head!', 'Watch the wall!', 'OOF!']), 1.4); if (sp > 3.5 && GORE()) splat(wp.x, wp.z, .25) } }
  { const top = headRoom(c, wp.x); if (wp.y > top) { wp.y = top; c.g.parent.worldToLocal(c.g.position.copy(wp)); if (!(c.bumpT > 0) && c.cv && c.cv.y > 1.5) { c.bumpT = .6; snd('thud', { obj: c.g, vol: .6 }); talk(c, pick(['My head!', 'Mind the ceiling!']), 1.2) } } }
  c.cOk.copy(wp); if (c.bumpT > 0) c.bumpT -= dt;
  if (c.av && c.cv) { const w = c.av.wrap, lx = THREE.MathUtils.clamp(-c.cv.z * .18, -.8, .8), lz = THREE.MathUtils.clamp(c.cv.x * .18, -.8, .8); w.rotation.x += (lx - w.rotation.x) * Math.min(1, dt * 6); w.rotation.z += (lz - w.rotation.z) * Math.min(1, dt * 6) }
  const sp = c.cv ? Math.hypot(c.cv.x, c.cv.z) : 0; if (sp > 1.8) people.forEach(o => { if (o === c || o.carried || o.state === 'leaving' || o.fallen > 0) return; const op = o.g.position; if (Math.hypot(op.x - wp.x, op.z - wp.z) < .5 && Math.abs(wp.y - .8) < 1.2) { shove(o, c.cv.x * .9, c.cv.z * .9, 'thrown', c); talk(c, 'SORRY!', 1); snd('smack', { obj: o.g, vol: .5 }) } });
}
function dropPerson(c, throwV) {
  if (!c || !c.carried) return; const by = c.carried; c.carried = null; c.cOk = null; if (by !== 'screen') by.grabbed = null;
  A.scene.attach(c.g); const e = new THREE.Euler().setFromQuaternion(c.g.quaternion, 'YXZ'); c.g.rotation.set(0, e.y, 0);
  const v = throwV || c.cv || new THREE.Vector3(); c.vx = v.x; c.vz = v.z; c.vy = v.y; c.air = c.g.position.y > .05 || v.length() > 1.2; if (c.g.position.y < 0) c.g.position.y = 0;
  if (c.clubber && c.danceSpot) c.danceSpot = [c.g.position.x, c.g.position.z]; // happy to dance where you put them
  else if (c.state === 'wait' || c.state === 'upsell' || c.state === 'walkin') c.anchor = c.homeSpot; else c.anchor = null;
  if (v.length() > 2.5) talk(c, pick(['AAAAAAH!', 'Not again!', 'I can fly!', 'Worst. Shop. Ever!', 'Wheeeee!']), 1.8); A.ui();
}
/* pit calls: "Wall of death!", "Circle pit!", "Open the pit!" (from the console, the Work panel or the VR quick menu).
   Works on any DJ night: it starts a pit for a while even if the music isn't heavy. */
/* wall of death: the crowd splits and waits; GO sends both sides charging into each other */
function wallGo() { if (!DJ || !DJ.on || pitMode !== 'wall') return A.toast('Call a wall of death first'); DJ.wallHold = false; pitModeT = 0;
  DJ.forcePit = Math.max(DJ.forcePit || 0, performance.now() + 30000); A.SFX && A.SFX.shout && A.SFX.shout(HYPE_CLIP, { vol: 1 }); window.CLUB && window.CLUB.kick();
  if (djFig && !djFig.ousted && !DJ.self) talk(djFig, '3… 2… 1… GOOOOO!', 2); A.toast('💥 GO! GO! GO!'); drawConsole(); renderPanel() }
const wallReady = () => !!(DJ && DJ.on && pitMode === 'wall');
function callPit(mode) {
  if (!DJ || !DJ.on) return A.toast('Pit calls are for DJ nights');
  DJ.forcePit = performance.now() + (mode === 'wall' ? 90000 : 40000); pitModeT = 0;
  if (!pitWas) { pitWas = true; people.forEach(c => { c.mosher = c.clubber && c.danceSpot && Math.random() < .85 }) }
  const line = { wall: 'WALL OF DEATH! Split it down the middle… and WAIT for it!', circle: 'CIRCLE PIT! Run, run, RUN!', mosh: 'OPEN UP THE PIT!' }[mode];
  pitMode = mode === 'mosh' ? 'mosh' : mode; pitModeT = mode === 'wall' ? 75 : mode === 'circle' ? 18 : 30; DJ.wallHold = mode === 'wall';
  if (mode === 'wall') setTimeout(() => A.toast('⚔️ The pit is splitting. Hit 💥 GO! when you want them to charge.'), 1400);
  A.SFX && A.SFX.shout && A.SFX.shout(HYPE_CLIP, { vol: 1, rate: mode === 'wall' ? .9 : 1 }); window.CLUB && window.CLUB.kick();
  A.toast(`📣 “${line}”`); if (djFig && !djFig.ousted && !DJ.self) talk(djFig, line, 3);
  crowd(5).forEach((c, k) => setTimeout(() => floatText(c, pick(['🤘', 'YEAAAH!', 'LET’S GO!', mode === 'wall' ? '⚔️' : '🌀']), '#ff7bd5'), 200 + k * 150));
  if (DJ.self) DJ.energy = clamp01(DJ.energy + .05); drawConsole(); renderPanel();
}
function physics(c, dt, i) {
  const p = c.g.position;
  if (c.air) { c.vy -= 9.8 * dt; const nx = p.x + c.vx * dt, nz = p.z + c.vz * dt; if (canStand(p.x, p.z, nx, nz)) { p.x = nx; p.z = nz } else { const sp = Math.hypot(c.vx, c.vz); if (sp > 2.5) { snd('thud', { obj: c.g, vol: Math.min(.9, .3 + sp * .1) }); talk(c, pick(['OOF!', 'OW!', 'The WALL!']), 1.2); if (GORE() && sp > 4) splat(p.x, p.z, .25) } c.vx *= -.4; c.vz *= -.4 } p.y += c.vy * dt; { const top = headRoom(c, p.x); if (p.y > top) { p.y = top; if (c.vy > 2.5) { snd('thud', { obj: c.g, vol: .6 }); talk(c, pick(['My head!', 'OW, the ceiling!']), 1.2) } c.vy = -Math.abs(c.vy) * .3 } }
    if (c.av) c.av.wrap.rotation.x += dt * Math.hypot(c.vx, c.vz) * .9;
    if (p.y <= 0) { const imp = Math.abs(c.vy) + Math.hypot(c.vx, c.vz) * .5; p.y = 0; c.air = false; c.vy = 0; if (c.av) c.av.wrap.rotation.set(0, 0, 0); snd('thud', { obj: c.g, vol: Math.min(.8, .2 + imp * .1) });
      if (imp > 4.5 && !c.bounced) { c.bounced = true; c.air = true; c.vy = imp * .22; c.vx *= .5; c.vz *= .5; return } c.bounced = false;
      if (imp > 2.4 && c.av) { knockDown(c, c.vx, c.vz); if (imp > 4 && GORE()) splat(p.x, p.z, .3) } else if (imp > 2 && GORE()) splat(p.x, p.z, .2); else { c.pushed = Math.max(c.pushed || 0, .6); if (!c.anchor && !c.clubber) c.anchor = c.homeSpot || null } } return }
  if (c.vx || c.vz) {
    const nx = p.x + c.vx * dt, nz = p.z + c.vz * dt;
    if (canStand(p.x, p.z, nx, nz)) { p.x = nx; p.z = nz } else { c.vx *= -.35; c.vz *= -.35 }
    const k = Math.exp(-(c.mosher ? 2.4 : 4.5) * dt); c.vx *= k; c.vz *= k; if (Math.hypot(c.vx, c.vz) < .03) c.vx = c.vz = 0;
  }
  if (c.mosher && c.danceSpot && pitOn() && !c.fallen) { // springy pit: drift back to your spot, get kicked off it; circle pits and walls of death too
    let tx = c.danceSpot[0], tz = c.danceSpot[1], k = 1.6;
    if (pitMode === 'circle') { const a0 = c._ang == null ? (c._ang = Math.atan2(p.z - PIT[1], p.x - PIT[0])) : (c._ang += dt * 1.25); tx = PIT[0] + Math.cos(a0) * 1.15; tz = PIT[1] + Math.sin(a0) * 1.15; k = 3; c.g.rotation.y = Math.atan2(-Math.sin(a0), Math.cos(a0)) } else c._ang = null;
    if (pitMode === 'wall' || pitMode === 'charge') { const side = c._side || (c._side = p.x < PIT[0] ? -1 : 1), s2 = pitMode === 'charge' ? -side : side; tx = PIT[0] + s2 * 1.35; tz = c.danceSpot[1]; k = pitMode === 'charge' ? 6 : 2.5; c.g.rotation.y = s2 > 0 ? -Math.PI / 2 : Math.PI / 2 } else c._side = null;
    if (c.helping && c.helpT > 0) { c.helpT -= dt; const q = c.helping.g.position; tx = q.x + .5; tz = q.z; k = 2.5; DANCE.forceMove(c, 'helpUp'); if (c.helpT <= 0) { c.helping = null; c._move = null } }
    c.vx = (c.vx || 0) + (tx - p.x) * k * dt; c.vz = (c.vz || 0) + (tz - p.z) * k * dt;
    c.strikeCD = Math.max(0, (c.strikeCD || 0) - dt); if (pitMode === 'mosh' && !c.helping && c.strikeCD <= 0 && STRIKERS.has(c._move) && DANCE.striking(c)) strike(c);
    c.kickT = (c.kickT == null ? Math.random() : c.kickT) - dt;
    if (c.kickT <= 0 && pitMode === 'mosh' && !c.helping) { c.kickT = .5 + Math.random() * 1.1; const others = people.filter(o => o !== c && o.mosher && o.g.position.distanceTo(p) < 1.6), o = others.length ? pick(others) : null;
      const dx = o ? o.g.position.x - p.x : Math.random() - .5, dz = o ? o.g.position.z - p.z : Math.random() - .5, L = Math.hypot(dx, dz) || 1, sp = 1.3 + Math.random() * 1.2; shove(c, dx / L * sp, dz / L * sp, 'pit') }
  }
}
function collide(dt) { // people bump each other; momentum passes on, so a shove can ripple through a crowd
  for (let i = 0; i < people.length; i++) { const a = people[i]; if (a.state === 'leaving') continue; const pa = a.g.position, va = Math.hypot(a.vx || 0, a.vz || 0);
    for (let j = i + 1; j < people.length; j++) { const b = people[j]; if (b.state === 'leaving') continue; const pb = b.g.position, dx = pb.x - pa.x, dz = pb.z - pa.z, d = Math.hypot(dx, dz);
      if (d > .46 || d < 1e-4) continue; const vb = Math.hypot(b.vx || 0, b.vz || 0); if (va < .25 && vb < .25 && !(a.mosher && b.mosher)) continue;
      const nx = dx / d, nz = dz / d, push = (.46 - d) / 2; if (canStand(pa.x, pa.z, pa.x - nx * push, pa.z - nz * push)) { pa.x -= nx * push; pa.z -= nz * push } if (canStand(pb.x, pb.z, pb.x + nx * push, pb.z + nz * push)) { pb.x += nx * push; pb.z += nz * push }
      const rel = ((a.vx || 0) - (b.vx || 0)) * nx + ((a.vz || 0) - (b.vz || 0)) * nz; if (rel > 0) { const imp = rel * .8; shove(b, nx * imp, nz * imp, 'bump', a); a.vx -= nx * imp; a.vz -= nz * imp } } }
}
function playerPush(dt) {
  // your body: walking into someone moves them
  const cp = camP; if (!lastCam) lastCam = cp.clone(); const vx = (cp.x - lastCam.x) / Math.max(dt, 1e-3), vz = (cp.z - lastCam.z) / Math.max(dt, 1e-3); lastCam.copy(cp);
  const jump = Math.hypot(vx, vz) > 6; if (!jump) { camV.x = vx; camV.z = vz }
  for (const c of people) { if (c.state === 'leaving') continue; const p = c.g.position, dx = p.x - cp.x, dz = p.z - cp.z, d = Math.hypot(dx, dz); if (d > .42 || d < 1e-4 || jump) continue;
    const nx = dx / d, nz = dz / d, sp = camV.x * nx + camV.z * nz;
    if (sp > .35) shove(c, nx * (.7 + sp * .9), nz * (.7 + sp * .9), (c.pushed > 0 || c.mosher) && !c.djNPC ? 'bump' : 'you');
    else if (!(c.pushed > 0)) { if (canStand(p.x, p.z, p.x + nx * .4 * dt, p.z + nz * .4 * dt)) { p.x += nx * .4 * dt; p.z += nz * .4 * dt } }
    if (c.mosher && pitOn() && Math.hypot(c.vx || 0, c.vz || 0) > .8) { if (A.xr()) A.ctrls.forEach(st => A.buzz(st.h, .35, 60)); else if (Math.random() < .3) { A.dolly.position.x -= nx * .05; A.dolly.position.z -= nz * .05 } } }
  // your hands (VR): a quick shove pushes people
  if (!A.xr()) return;
  A.ctrls.forEach((st, k) => { if (!st.src) return; const hp = st.grip.getWorldPosition(new THREE.Vector3()), prev = handPrev[k]; handPrev[k] = hp; if (!prev) return;
    const hv = hp.clone().sub(prev).divideScalar(Math.max(dt, 1e-3)), hs = Math.hypot(hv.x, hv.z); if (hs < 1.1 || hs > 12) return;
    for (const c of people) { if (c.state === 'leaving' || c.pushed > .5) continue; const p = c.g.position, h = (c.av ? c.av.h : c.look.h) || 1.7, ty = Math.max(.9, Math.min(h * .72, 1.5));
      const d = Math.hypot(hp.x - p.x, hp.z - p.z), dy = hp.y - ty; if (d > .32 || Math.abs(dy) > .45) continue;
      const dirx = p.x - hp.x, dirz = p.z - hp.z; if (dirx * hv.x + dirz * hv.z < 0 && d > .12) continue;
      shove(c, hv.x * .85, hv.z * .85, 'you'); A.buzz(st.h, .6, 70); break } });
}
function stagger(c, dt) {
  if (c.fallen > 0 && c.av) { c.fallen -= dt; c.fallT += dt; const down = Math.min(1, c.fallT / .35), up = c.fallen < .7 ? Math.max(0, c.fallen / .7) : 1, k = Math.min(down, up);
    DANCE.pose(c, k > .5 ? 'flat' : 'stagger', performance.now() / 300, 1, 0); c.av.wrap.rotation.set(-Math.PI / 2 * k, 0, 0); c.av.wrap.position.set(0, .12 * k, 0); c.vx = (c.vx || 0) * .9; c.vz = (c.vz || 0) * .9;
    if (c.fallen <= 0) { c.fallen = 0; c.pushed = 0; c.av.wrap.rotation.set(0, 0, 0); c.av.wrap.position.set(0, 0, 0); if (Math.random() < .4 && !c.say) talk(c, pick(['Again!', 'Ha! Brilliant!', 'That was mental!', '🤘']), 1.8) } return }
  const ry = c.g.rotation.y, lx = (c.vx || 0) * Math.cos(ry) - (c.vz || 0) * Math.sin(ry), lz = (c.vx || 0) * Math.sin(ry) + (c.vz || 0) * Math.cos(ry);
  if (c.av) { DANCE.pose(c, 'stagger', performance.now() / 160, Math.min(1, Math.hypot(lx, lz)), 0); c.av.wrap.rotation.set(Math.max(-.5, Math.min(.5, lz * .28)), 0, Math.max(-.5, Math.min(.5, -lx * .28))) }
  else { c.armL.rotation.x = -1.2; c.armR.rotation.x = -1.2 }
}
/* 2 = dancing, 1 = nodding along, -1 = not having it, 0 = nothing on */
function groove(c, lvl, t, i) {
  const CL = window.CLUB, b = (CL && CL.k > .1 ? CL.phase * Math.PI * 2 : t * Math.PI * 4) + i * 1.7; // on the club's beat, else two a second
  if (c.av) { if (c.djNPC && DJ && DJ.on && !DJ.self && !c.ousted) DANCE.pose(c, 'djing', b, 1, b / (Math.PI * 2)); else if (lvl === 2) DANCE.dance(c, b, c.mosher && pitOn() ? (pitMode === 'circle' ? 'circle' : 'pit') : danceMood(), 1); else { poseAvatar(c, 0, 0, lvl, b); c.av.wrap.position.set(0, 0, 0); c.av.wrap.rotation.set(0, 0, 0) } }
  else { c.armL.rotation.x = lvl === 2 ? -2.5 + Math.sin(b) * .5 : 0; c.armR.rotation.x = lvl === 2 ? -2.5 - Math.sin(b) * .5 : 0; c.head.rotation.x = lvl === 1 ? Math.sin(b) * .15 : 0; if (lvl === -1) c.head.rotation.y = Math.sin(b * 1.3) * .35; c.g.children[0] && (c.g.children[0].position.y = lvl === 2 ? Math.abs(Math.sin(b)) * .04 : 0) }
  if (lvl === 2 && !c.danced) { c.danced = true; floatText(c, pick(['♪ ♫', 'TUNE!', '♫ ♪ ♫']), '#ffd23f'); if (Math.random() < .5 && !c.say) talk(c, pick(['Ooh, I love this one!', 'Tune!', 'Turn it up!', 'This takes me back!']), 2.2) }
  if (lvl !== 2) c.danced = c.danced && lvl > 0;
}
const onAir = () => (!!DJ && DJ.on) || !!A.playing && (A.playing.platter === A.platter || A.areaOf(A.dolly.position.x) !== 'home') && !(A.EXT.mrActive && A.EXT.mrActive());
function attachAvatar(c) {
  const id = c.look.av; if (!id) return;
  loadAvatar(id, c.look.h).then(av => {
    if (!c.g.parent) return;
    c.g.children.forEach(o => { if (o !== c.bubble && o !== c.hit) o.visible = false });
    c.av = av; c.g.add(av.wrap); c.bubble.position.y = Math.max(av.h, 1.2) + .38;
  }).catch(() => { });
}
function disposePerson(c) { // everything a departing person owned: stand-in figure, bubble texture, hitbox, held record
  if (c.recProp) { c.g.remove(c.recProp); c.recProp.geometry.dispose(); c.recProp.material.dispose(); c.recProp = null } // keep the shared cover texture
  if (c.glass) { c.g.remove(c.glass); c.glass = null }
  disposeAvatar(c);
  c.g.traverse(o => { if (!o.isMesh) return; o.geometry && o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (!m) return; if (m.map && m.map !== c.bt && ![plasterTex, eyeTex, starTex, splatTex].includes(m.map)) m.map.dispose(); m.dispose() }) });
  c.bt && c.bt.dispose() }
function disposeAvatar(c) { if (!c.av) return; c.av.wrap.traverse(o => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.map && m.map.dispose(); m.dispose() }) } }) }

/* ---------------------------------------------------------------
   FIGURES (blocky stand-ins, also used while an avatar loads)
   --------------------------------------------------------------- */
const DOOR = [0, -0.25], PATH_IN = [[0, -0.25], [-1.5, -1.3], [-1.85, -4.2], [-3.9, -4.15]], SPOTS = [[-4.6, -2.9], [-4.9, -3.6], [-4.3, -4.3], [-5.1, -5.0], [-3.9, -5.0]];
const BROWSE_SPOTS = [[0, -7.6], [-2.2, -7.6], [2.2, -7.6], [-1.5, -2.6], [4.5, -1.3], [-4.6, -7.4], [4.5, -7.0], [2.0, -1.3]];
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
  const bubble = new THREE.Mesh(new THREE.PlaneGeometry(.96, .6), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false })); bubble.position.y = h + .38; bubble.renderOrder = 5; g.add(bubble);
  return { g, hit, bubble, bc, bt, legL, legR, armL, armR, head };
}
function newLook(kind) {
  const base = { h: 1.6 + Math.random() * .28, shirt: pick(SHIRT), skin: pick(SKIN), hair: pick(HAIR), legs: pick([0x1d2733, 0x222222, 0x4a3b2a, 0x2f4f6f]), long: Math.random() < .4, hat: false, hatC: pick(SHIRT) };
  Object.assign(base, kind && kind.style || {}); base.av = kind ? avatarFor(kind) : null; base.pitch = .8 + Math.random() * .7; return base;
}

/* ---------------------------------------------------------------
   SHIFT STATE
   --------------------------------------------------------------- */
let SH = null;
const front = () => SH && SH.queue.find(c => (c.state === 'wait' || c.state === 'upsell') && c.slot === 0);
const GOALS = [
  { id: 'clean', t: 'Serve 3 customers with no help', need: 3, bonus: 6 },
  { id: 'streak', t: 'Get a streak of 3', need: 3, bonus: 6 },
  { id: 'upsell', t: 'Sell an extra record (upsell)', need: 1, bonus: 5 },
  { id: 'chat', t: 'Have a chat with 2 customers', need: 2, bonus: 3 },
  { id: 'genre', t: 'Nail 2 genre or “sounds like” requests', need: 2, bonus: 6 },
  { id: 'thief', t: 'Stop the shoplifter', need: 1, bonus: 8, needs: 'thief' },
  { id: 'buy', t: 'Buy a record from a seller', need: 1, bonus: 4, needs: 'seller' },
  { id: 'tidy', t: 'Tidy 2 returns back onto the shelves', need: 2, bonus: 4 },
  { id: 'dust', t: 'Dust off 2 dusty records', need: 2, bonus: 4 },
  { id: 'refile', t: 'Re-file a misfiled record in The Stacks', need: 1, bonus: 4 },
];
const goalHit = id => { if (!SH) return; const g = SH.goals.find(x => x.id === id && !x.done); if (!g) return; g.n++; if (g.n >= g.need) { g.done = true; A.toast(`Goal done: ${g.t} (+${money(g.bonus)} at the end)`); snd('coin', { vol: .6 }) } };

function planShift(def) {
  const plan = []; let sellers = def.seller;
  for (let i = 0; i < def.n; i++) {
    let reg = C.regulars.length && def.mix.regular && Math.random() < .3 ? pick(C.regulars) : null;
    const kind = reg ? (KINDS.find(k => k.k === reg.kind) || KINDS[0]) : pick(KINDS);
    const seller = !reg && sellers > 0 && i > 0 && Math.random() < .35; if (seller) sellers--;
    plan.push({ reg, kind, look: reg ? reg.look : newLook(kind), seller });
  }
  { const sid = storyNext(def); if (sid) { const [look, kind] = storyLook(sid); plan.splice(Math.min(plan.length, 1 + Math.floor(Math.random() * 3)), 0, { kind, look, story: sid }) } }
  if (!def.dj && !def.rsd && def.seller && Math.random() < .4) { const kind = KINDS.find(k => k.k === 'Crate digger') || pick(KINDS); plan.splice(Math.min(plan.length, 2 + Math.floor(Math.random() * 3)), 0, { kind, look: newLook(kind), collector: true }) }
  if (def.celeb && Math.random() < def.celeb) plan.splice(2 + Math.floor(Math.random() * Math.max(1, def.n - 3)), 0, { kind: CELEB, look: Object.assign(newLook(CELEB), { av: pick(AVATARS.wild || AVATARS.DJ)[1] }), celeb: true });
  return plan;
}
const CELEB = { k: 'Musician', pat: 1.5, tip: 1, style: { shirt: 0x141414, legs: 0x141414, hat: true, hatC: 0x141414, glasses: true } };
function pickYear() {
  const ys = Object.keys(A.D.years || {}).map(Number).filter(y => { const a = A.D.years[y].albs || []; return a.length >= 8 });
  if (!ys.length) return null; const y = pick(ys); const albums = A.ALL.filter(a => !a.single);
  const pool = (A.D.years[y].albs || []).map(([ar, t]) => albums.find(x => x.a === ar && x.t === t) || albums.find(x => sameArtist(x.a, ar) && baseT(x.t) === baseT(t))).filter(Boolean);
  return pool.length >= 5 ? { y, pool } : null;
}
/* real shops are lumpy: quiet spells, a few people at once, a mate tagging along, then nothing for a bit */
const WAVES = [[.6, 1, 1.8, 1.2, .5, 1], [1.4, 1, .45, .5, 1.6, 2, .8], [.8, 1.6, .5, 1.3, .6, 1.5], [1, .5, .5, 1.9, 1.9, .7, 1]];
function makeWave(n) { const w = pick(WAVES), out = []; for (let i = 0; i < n; i++) { const k = i / Math.max(1, n - 1) * (w.length - 1), a = w[Math.floor(k)], b = w[Math.min(w.length - 1, Math.ceil(k))]; out.push((a + (b - a) * (k % 1)) * (.75 + Math.random() * .5)) } return out }
function nextGap() {
  if (!SH) return 10; const i = Math.min(SH.spawned, SH.wave.length - 1), mult = SH.wave[i] || 1, base = 13;
  if (Math.random() < .17 && SH.spawned < SH.plan.length) { SH.groupNext = true; return 1.4 + Math.random() * 1.8 } // came in together
  let g = -Math.log(1 - Math.random() * .97) * base * (1.45 - C.pop / 100 * .6) / buzzX() / mult; if (Math.random() < .12) g += 12 + Math.random() * 14; // a proper lull
  if (!SH.queue.length) g = Math.min(g, 16); return Math.max(2.5, Math.min(42, g));
}
function pickTwoYears() { const a = pickYear(); if (!a) return null; for (let k = 0; k < 8; k++) { const b = pickYear(); if (b && b.y !== a.y) return [a, b] } return null }
const eraOf = al => SH && SH.eraMap ? SH.eraMap.get(al.key) || null : null;
function startShift(def0) {
  if (SH) return;
  if (C.shifts < def0.need && !sandbox()) return A.toast(`Unlocks after ${def0.need} shifts`);
  { const bl = sandbox() ? '' : shiftBlock(def0); if (bl) return A.toast(C.gig && !/Record Store Day/.test(bl) ? `That shift is ${bl}. Play your 🎤 ${C.gig.name} first, or cancel it on the DJ board.` : `That shift is ${bl}. Pick the Record Store Day shift on the board.`) }
  const slot = def0.slot || nextSlot(def0), skipped = slot.day - C.cal.day; jumpTo(slot.day, slot.t);
  const def = { ...def0, n: def0.self ? 0 : popN(def0) }; if (!def.dj) wxApply(def); const tillOpen = !def.dj && !def.rsd; if (def.rsd) setTimeout(() => { rsdSetup(); A.toast('📀 Record Store Day! There’s a queue round the block. Ring the bell to open the doors.') }, 600);
  if (messN() && !def.dj) { def.patience *= .82; popAdd(-1.5); setTimeout(() => A.toast(`🤢 ${messN()} mess${messN() === 1 ? '' : 'es'} still on the floor from the DJ night. Customers are tutting: less patience, popularity −1.5. Grab the mop!`), 3200) }
  const plan = planShift(def), extras = [];
  const nightKinds = def.dj && DJ && DJ.night ? (DANCE.moodFor(DJ.night) === 'hard' ? ['Metalhead', 'Punk', 'Goth', 'Metalhead'] : ['Raver', 'Indie kid', 'Student', 'Raver']) : null, kindFor = () => nightKinds && Math.random() < .6 ? (KINDS.find(k => k.k === pick(nightKinds)) || pick(KINDS)) : pick(KINDS);
  for (let i = 0; i < def.browse; i++) extras.push(def.dj ? { kind: kindFor(), at: 2 + i * (def.len ? def.len * .6 / Math.max(1, def.browse) * (.5 + Math.random()) : 4 + Math.random() * 5), dance: true } : { kind: pick(KINDS), at: 8 + i * (20 + Math.random() * 25) });
  if (def.thief && Math.random() < def.thief) extras.push({ kind: KINDS.find(k => k.k === 'Goth') || KINDS[0], at: 25 + Math.random() * 60, thief: true });
  extras.forEach(e => { e.look = newLook(e.kind); if (e.thief) e.look.hood = 0x161616 });
  const goals = def.self ? [] : GOALS.filter(g => !g.needs || (g.needs === 'thief' ? extras.some(e => e.thief) : def.seller)).sort(() => Math.random() - .5).slice(0, 2).map(g => ({ ...g, n: 0, done: false }));
  const yr = def.throwback ? pickYear() : null, eras = def.era ? pickTwoYears() : null;
  C.orders.splice(0, 2).forEach(o => plan.splice(Math.min(plan.length, 1 + Math.floor(Math.random() * plan.length)), 0, { kind: KINDS.find(k => k.k === o.kind) || pick(KINDS), look: o.look, order: o })); save();
  SH = { serving: tillOpen, tStart: slot.t, door: 0, limit: def.len || (def.dj ? Math.max(240, plan.length * 30 + 60) : plan.length * 40 + 30), closing: false, warned60: false, wave: makeWave(plan.length + 4), arriving: null, year: yr && yr.y, yearPool: yr && yr.pool, era: eras, eraMap: eras ? new Map(eras.flatMap(e => e.pool.map(a => [a.key, e.y]))) : null, misT: 40, till: 0, def, rushAt: def.rush && Math.random() < def.rush ? def.n * 40 * (.3 + Math.random() * .3) : 1e9, cap: def.queue, t0: performance.now(), el: 0, spawned: 0, queue: [], extras, plan, log: [], tips: 0, comm: 0, streak: 0, next: 2, waited: 0, ended: false, goals, stolen: 0 };
  // preload: first three right away, the rest in the background
  [...plan.map(p => p.look.av), ...extras.map(e => e.look.av)].filter(Boolean).forEach((id, i) => setTimeout(() => fetchAvatar(id).catch(() => {}), i < 3 ? 0 : i * 700));
  if (def.rain) SH.rain = snd('rain', { at: new THREE.Vector3(0, 1.4, -.1), vol: .55, loop: true, ref: 3, roll: .6 });
  A.openPanel(null); if (def.self) A.teleport(-1.6, -8.55, Math.PI); else A.teleport(-4.6, -0.95, 0);
  jarReset(); SH.next = 3 + Math.random() * 6; if (def.dj) djStart(def);
  if (skipped > 0 && !def.dj) setTimeout(() => A.toast(`${skipped === 1 ? 'Next day' : skipped + ' days later'}: ${DAYL[weekday(C.cal.day)]} ${hhmm(C.cal.t)}. ${C.pop < 25 ? 'Quiet backstreet shop for now: serve people well and host DJ nights to bring the crowds in.' : ''}`), 2600);
  A.toast(def.self ? `${def.name} with ${djName()}! You're behind the decks: put a record on, then MIX.` : def.dj ? `${def.name}! The till’s shut so you can enjoy it: ring the bell on the counter to start serving.  The DJ's on at 8pm. People pay £1.50 on the door, dance, and ask what's playing.` : SH.era ? `Era Wars: ${eras[0].y} vs ${eras[1].y}! Play one side's era and the other side moans.` : SH.year ? `Throwback Night: it's ${SH.year}! Everyone wants what you were playing back then.` : `Clocked in: ${def.name}. You're behind the counter; customers queue in front.`);
  if (has('neon')) SH.plan.push(...planShift({ ...def, n: 1, celeb: 0, seller: 0 })); drawBoard(); A.ui(); hud();
}
function makeCustomer(look, kind, name, extra = {}) {
  const f = figure(look); A.scene.add(f.g);
  const c = { ...f, dancer: Math.random() < .4, look, kind, name, state: 'walkin', p: 1, strikes: 0, slot: -1, path: [], say: null, sayT: 0, clues: 0, help: 0, chatted: false, asked: false, ...extra };
  f.hit.userData = { type: 'customer', cust: c }; f.bubble.userData = { type: 'bubble', cust: c }; A.pickables.push(f.hit, f.bubble);
  f.g.position.set(DOOR[0], 0, DOOR[1]); f.g.rotation.y = Math.PI; people.push(c); attachAvatar(c);
  return c;
}
function spawn(p) {
  const def = SH.def, reg = p.reg, name = p.story ? STORY_CAST[p.story].name : reg ? reg.name : p.order ? p.order.name : pick(NAMES.filter(n => !people.some(c => c.name === n)));
  const c = makeCustomer(p.look, p.kind, name, { regular: reg, slot: SH.queue.length, order: p.order });
  if (SH.era) { const sd = pick(SH.era); c.era = sd.y; c.pool = sd.pool }
  c.path = [...PATH_IN.slice(1), SPOTS[c.slot]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  if (p.seller) { const vl = A.ALL.filter(a => C.vault[a.key] > C.shifts), pool = A.ALL.filter(a => !a.single && !own(a) && a.n >= 2), r = vl.length && Math.random() < .5 ? pick(vl) : pick(pool); const value = Math.max(2, Math.round(priceOf(r) * .5)); c.req = { type: 'sell', base: 0, short: `Selling “${r.t}”`, rec: r, value, ask: Math.round(value * 1.4), text: `Alright? I'm clearing out. Want to buy “${r.t}” by ${r.a} off me? I'm after ${money(Math.round(value * 1.4))}.`, accept: () => [0, ''] } }
  else if (p.story) c.req = storyReq(c, p.story, def);
  else if (p.collector) c.req = crateReq(c);
  else if (def.rsd && !p.celeb && !p.rush && Math.random() < .7) c.req = rsdReq(c, def);
  else if (p.order) c.req = makeRequest('collect', def, c);
  else if (p.celeb) c.req = makeRequest('celeb', def, c);
  else if (p.rush) c.req = makeRequest(Math.random() < .5 ? 'album' : 'artist', def, c);
  else { let type = wpick(def.mix); if (type === 'regular' && !reg) type = wpick({ ...def.mix, regular: 0 }); if (!reg && C.picks.length && Math.random() < .15) type = 'pick'; if (!reg && has('annex') && Math.random() < .12) type = 'collector'; if (!reg && Math.random() < .07) type = 'mystery'; if (!reg && Math.random() < .08) type = 'mixtape'; c.req = makeRequest(reg ? 'regular' : type, def, c) }
  if (p.celeb) c.name = `Someone from ${c.req.artist}`; c.rush = !!p.rush;
  if (c.req.type === 'hum') findClip(c);
  if (wxNow() === 'rain' && !c.npc && Math.random() < .6) umbrella(c);
  if (WX_LINES[wxNow()] && Math.random() < .3) setTimeout(() => { if (people.includes(c) && !c.say) talk(c, pick(WX_LINES[wxNow()]), 2.4) }, 2500);
  c.patMax = def.patience * c.kind.pat * (c.req.type === 'vague' || c.req.type === 'hum' ? 1.35 : 1) * (rank() >= 1 ? 1.1 : 1) * (has('booth') ? 1.15 : 1) * (has('catbed') ? 1.03 : 1) * (c.rush ? .7 : 1);
  if (c.req.type === 'vague' && rank() >= 2) c.req.shown = Math.min(c.req.clues.length, c.req.shown + 1);
  if (SH.groupNext) { SH.groupNext = false; const prev = SH.queue[SH.queue.length - 1]; if (prev) setTimeout(() => { if (c.state !== 'leaving') talk(c, pick([`I'm with ${prev.name}.`, 'We came in together!', `Waiting for ${prev.name}, then me!`]), 2.4) }, 1800) }
  const rival = SH.queue.find(x => x.req.g && c.req.g && x.req.g !== c.req.g);
  if (rival && Math.random() < .35) { c.hates = rival.req.g; setTimeout(() => { if (c.state === 'leaving' || rival.state === 'leaving') return; talk(c, pick([`Ugh, a ${rival.req.g} fan. Don't play any of that while I'm waiting.`, `${rival.req.g}? Really? Some of us have taste.`]), 3.5); setTimeout(() => rival.state !== 'leaving' && talk(rival, pick([`Charming. At least it's not ${c.req.g}.`, `Oi! ${c.req.g} is worse and you know it.`]), 3), 2600) }, 7000) }
  SH.queue.push(c); SH.spawned++; if (SH.def.dj) doorFee(c); snd('bell', { at: DOORP(), vol: .7 }); drawBubble(c); drawBoard();
}
function doorFee(c) { if (!SH) return; SH.door = (SH.door || 0) + 1.5; addCash(1.5); setTimeout(() => floatText(c, '+£1.50 door', '#ff7bd5'), 1200) }
/* dance floor spots: a loose grid so nobody stands inside anyone else; overflow spills round the edge */
const DSPOTS = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) DSPOTS.push([-2.55 + i * .68 + (j % 2) * .2, -4.45 - j * .66]);
[[-3.3, -4.6], [-3.3, -5.4], [-3.3, -6.2], [.75, -4.5], [.75, -5.3], [-.6, -3.85], [-2, -3.85], [-3.1, -3.9]].forEach(p => DSPOTS.push(p));
function danceSpot() {
  const taken = people.filter(c => c.danceSpot && c.state !== 'leaving').map(c => c.danceSpot), free = DSPOTS.filter(p => !taken.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < (has('floor') ? .52 : .4)));
  const base = free.length ? free[Math.floor(Math.random() * Math.min(free.length, 20))] : null;
  if (base) return [base[0] + (Math.random() - .5) * .12, base[1] + (Math.random() - .5) * .12];
  for (let k = 0; k < 80; k++) { const w = k < 40 ? 1 : 1.6, p = [-1.2 + (Math.random() - .5) * 5.2 * w, -5.3 + (Math.random() - .5) * 3.4 * w]; if (p[0] > -2.6 && p[0] < -.6 && p[1] < -6.85) continue; if (!taken.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .55)) return p }
  return [-3.4 + Math.random() * 4.3, -3.8 - Math.random() * 2.9];
}
function spawnExtra(e) {
  const c = makeCustomer(e.look, e.kind, pick(NAMES.filter(n => !people.some(x => x.name === n))), { browser: true, thief: !!e.thief, state: 'browse', req: { type: 'browse', short: 'Just browsing', text: '' } });
  const spot = e.dance ? danceSpot() : pick(BROWSE_SPOTS); if (e.dance) c.danceSpot = spot; c.path = [new THREE.Vector3(-1.2, 0, -1.6), new THREE.Vector3(spot[0], 0, spot[1])];
  if (!e.dance && !e.thief && SH && !SH.def.dj) { c.stops = browsePlan(); const f = c.stops.shift(); if (f) { c.path = [new THREE.Vector3(-1.2, 0, -1.6), ...route(new THREE.Vector3(-1.2, 0, -1.6), f.p)]; c.lastArea = f.w } }
  c.browseT = e.dance ? 9999 : 14 + Math.random() * 14; if (e.dance) { c.dancer = true; c.clubber = true; doorFee(c) } snd('bell', { at: DOORP(), vol: .6 });
}
function exitPath(c) { const back = [...PATH_IN].reverse().map(([x, z]) => new THREE.Vector3(x, 0, z)); back.push(new THREE.Vector3(0, 0, .6)); return c.browser ? [new THREE.Vector3(-1.2, 0, -1.6), new THREE.Vector3(0, 0, -.25), new THREE.Vector3(0, 0, .6)] : back }
function leave(c) {
  c.state = 'leaving'; c.path = exitPath(c);
  [c.hit, c.bubble].forEach(o => { const i = A.pickables.indexOf(o); if (i >= 0) A.pickables.splice(i, 1) });
  if (!c.browser && SH) { SH.queue = SH.queue.filter(x => x !== c); SH.queue.forEach((x, k) => { if (x.slot !== k) { x.slot = k; x.path = [new THREE.Vector3(SPOTS[k][0], 0, SPOTS[k][1])]; if (x.state === 'wait') x.state = 'walkin' } }) }
  drawBubble(c); drawBoard(); hud(); A.ui();
}
function finishCustomer(c, score, tip, extra) {
  const sc = score;
  if (sc >= .8 && c.story && c.req && !['story', 'crate'].includes(c.req.type)) { const S = story()[c.story]; S.st = Math.max(S.st, c.storySt + 1); save(); A.toast(`📖 ${c.name}’s story moves on…`) }
  if (sc >= .8 && c.req && c.req.rsd) rsdSold(c);
  const st = score <= 0 ? 1 : score >= .95 ? (c.p > .5 && !c.help ? 5 : 4) : score >= .6 ? 3 : 2;
  C.rep.push(st); if (C.rep.length > 30) C.rep.shift();
  if (score > 0) { C.served++; if (st === 5) C.perfect++ } popAdd(score > 0 ? .25 + .45 * score : extra === 'ordered' ? .2 : -1);
  if (SH) SH.log.push({ name: c.name, short: c.req.short, score, tip, stars: st, extra });
  save();
}

/* ---------------------------------------------------------------
   TALKING AND SERVING
   --------------------------------------------------------------- */
const pos = c => c.g.position.clone().add(new THREE.Vector3(0, c.look.h * .62, 0));
function talk(c, text, sec = 3.4) { c.say = text; c.sayT = sec; drawBubble(c); A.SFX && A.SFX.babble(c.g, text, c.look.pitch || 1, c.look.h * .9) }
const reqText = c => (c.req.type === 'vague' || c.req.type === 'hum') ? c.req.text + ' ' + c.req.clues.slice(0, c.req.shown).join(' ') : c.req.text;
/* Name that tune: find a 30s iTunes preview of the song, then the customer "hums" a few seconds of it */
async function findClip(c) { const r = c.req;
  try { const res = await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=15&term=${encodeURIComponent(r.answer.a + ' ' + r.sg)}`); const j = await res.json();
    const hit = (j.results || []).find(x => x.previewUrl && sameArtist(x.artistName || '', r.answer.a) && baseT(x.trackName || '') === baseT(r.sg)) || (j.results || []).find(x => x.previewUrl && sameArtist(x.artistName || '', r.answer.a));
    if (hit) { r.url = hit.previewUrl; return } } catch (e) {}
  r.type = 'song'; r.text = `There's this song, “${r.sg}” by ${r.answer.a}. Which record's it on?`; r.short = `The one with “${r.sg}”`; drawBubble(c) }
function hum(c) { if (!c || !c.req.url) return c && talk(c, '♪ hmm hmm hmmm… sorry, I can’t remember how it goes.', 2.5); c.p = Math.min(1, c.p + .05); talk(c, '♪ ♫ ♪ (it goes like this…)', 6.5); A.duck && A.duck(7); A.SFX && A.SFX.clip(c.req.url, c.g, 4 + Math.random() * 14, 6, c.look.h * .9) }
/* confetti burst */
const BURSTS = [];
function confetti(at) { const N = 70, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.035, .02), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N), col = new THREE.Color(), cols = [0xffd23f, 0xd0141b, 0x19b5a5, 0xff4f9a, 0x3a86ff, 0xffffff];
  const parts = []; for (let i = 0; i < N; i++) { parts.push({ p: at.clone(), v: new THREE.Vector3((Math.random() - .5) * 2.2, 1.6 + Math.random() * 1.8, (Math.random() - .5) * 2.2), r: Math.random() * 6, s: (Math.random() - .5) * 12 }); m.setColorAt(i, col.set(pick(cols))) }
  m.frustumCulled = false; A.scene.add(m); BURSTS.push({ m, parts, t: 0 }) }
function give(h, c) {
  if (!SH || !c) return;
  if (c.browser) return confront(c);
  if (c.state !== 'wait' && c.state !== 'upsell') return;
  if (c.slot !== 0) return talk(c, `I'm in the queue! Serve ${front() ? front().name : 'them'} first.`, 2.2);
  if (c.req.type === 'buy') { if (h.held) A.putBack(h); return ringUp(c) }
  if (c.req.type === 'crate' || c.req.type === 'story') return talk(c, c.req.text, 3);
  if (c.req.type === 'booth') { const al = h.held && h.held.al; if (h.held) A.putBack(h); return allowBooth(c, al) }
  if (!h.held) { if (c.state === 'upsell') return talk(c, 'Go on then, what else would you recommend?', 2.5); return talk(c, reqText(c), 4) }
  const al = h.held.al;
  if (c.req.type === 'sell') return talk(c, 'I’m selling, not buying! Make me an offer.', 2.5);
  if (c.state === 'upsell') { // a second record on top of the sale
    const ok = sameArtist(al.a, c.upsell.a) && al.key !== c.upsell.key || (c.upsell.g && gOf(al) === c.upsell.g) || (!gOf(al) && Math.random() < .5);
    if (!ok) { snd('no', { obj: c.g, y: 1.5, vol: .5 }); talk(c, 'Nah, not for me. I’m good with the one, cheers.'); c.state = 'paid'; A.putBack(h); setTimeout(() => leave(c), 1600); return }
    A.takeFromHand(h, pos(c)); const tip = Math.round(2.5 * SH.def.tipX * 100) / 100; SH.tips += tip; SH.comm += 1.5; addCash(tip + 1.5); snd('till', { at: TILLP(), vol: .7 });
    goalHit('upsell'); talk(c, `Oh go on then! You're good at this. +${money(tip + 1.5)}`, 2.4); c.state = 'paid'; SH.log[SH.log.length - 1].extra = 'upsell'; setTimeout(() => leave(c), 1600); hud(); return;
  }
  let [sc, why] = c.req.accept(al); const tag = C.tags[al.key];
  if (sc <= 0 && tag === 'bargain' && c.req.g && gOf(al) && (gOf(al) === c.req.g || (NEAR[c.req.g] || []).includes(gOf(al)))) { sc = .5; why = 'that’s from the bargain bin? Go on then' }
  if (sc > 0 && sc < .95 && tag === 'collector') { sc *= .6; why = (why ? why + '. And ' : '') + 'that’s pricey for not quite right' }
  if (c.req.type === 'mixtape' && sc > 0) {
    if (c.req.mix.includes(al.key)) { A.putBack(h); return talk(c, 'You already gave me that one!', 2) }
    if (c.req.mix.length < 2) { A.takeFromHand(h, pos(c)); c.req.mix.push(al.key); c.req.scores.push(sc); SH.comm += 1.5; addCash(1.5); c.p = Math.min(1, c.p + .15); snd('till', { at: TILLP(), vol: .5 }); coinsToJar(1);
      talk(c, `${why ? why[0].toUpperCase() + why.slice(1) + '. ' : 'Ooh, nice one. '}That's ${c.req.mix.length} of 3!`, 2.8); floatText(c, `${c.req.mix.length}/3`, '#ffd23f'); drawBoard(); hud(); A.ui(); return }
    c.req.scores.push(sc); sc = c.req.scores.reduce((a, b) => a + b, 0) / 3; why = '' }
  if (sc <= 0) {
    c.strikes++; c.p = Math.max(0, c.p - .18); SH.streak = 0; snd('no', { obj: c.g, y: 1.5, vol: .5 }); A.putBack(h);
    talk(c, c.strikes >= 3 ? 'Forget it. I’ll try the shop in Crewe.' : `Hmm, ${why || 'that’s not it'}.`, 3.6);
    if (c.strikes >= 3) { c.state = 'paid'; finishCustomer(c, 0, 0); snd('huff', { obj: c.g, y: 1.4 }); setTimeout(() => leave(c), 1600) }
    hud(); return;
  }
  A.takeFromHand(h, pos(c)); settle(c, al, sc, why);
}
function settle(c, al, sc, why, how) {
  if (sc >= .95) SH.streak++; else SH.streak = 0;
  if (SH.streak >= 3) goalHit('streak');
  if (sc >= .95 && !c.help && !c.clues) goalHit('clean');
  if (sc >= .8 && ['genre', 'like', 'deep', 'regular'].includes(c.req.type)) goalHit('genre');
  const rankX = (rank() >= 3 ? 1.1 : 1) * (has('neon') ? 1.05 : 1) * (has('neon2') ? 1.03 : 1) * (c.regular && c.regular.stage >= 2 ? 2 : 1) * (pickMatch(c) ? 1.15 : 1), rushX = c.rush ? 2 : 1;
  const speed = c.p > .7 ? 1.5 : c.p > .35 ? 1 : .6, helpX = Math.pow(.5, c.help) * Math.pow(.85, c.clues) * (c.asked ? .85 : 1), mood = c.mood ? (has('lounge') ? 1.4 : 1.25) : 1;
  const extraX = (STAMPED.has(al.key) ? 1.05 : 1) * (CLEANED.has(al.key) ? 1.1 : DUSTY.has(al.key) ? .9 : 1) * (C.tags[al.key] === 'fav' ? 1.1 : 1) * (how === 'deck' ? 1.2 : 1) * (c.era && eraOf(al) === c.era ? 1.2 : 1);
  const tip = Math.round(.18 * extraX * c.req.base * sc * speed * helpX * mood * rankX * rushX * SH.def.tipX * c.kind.tip * (1 + Math.min(.5, SH.streak * .1)) * 100) / 100;
  const tg = C.tags[al.key], comm = Math.round(.4 * (1 + (al.single ? 0 : .5)) * (tg === 'bargain' ? .5 : tg === 'collector' ? 2.5 : 1) * (lastCopy(al) ? 2 : 1) * 100) / 100;
  SH.tips += tip; SH.comm += comm; addCash(tip + comm); snd('till', { at: TILLP(), vol: .8 }); coinsToJar(tip); openDrawer(); floatText(c, `+${money(tip + comm)}`, '#5bd17a');
  if (!C.types.includes(c.req.type)) { C.types.push(c.req.type); save() }
  if (c.regular && sc >= .8) { const r = c.regular; const was = r.stage || 0; Object.assign(r, { key: al.key, a: al.a, t: al.t, g: gOf(al) || r.g, stage: Math.min(2, was + 1) });
    if (r.stage === 2 && was < 2) { r.sig = pick(SIGS); C.vips++; A.toast(`${r.name} is now a VIP regular: double tips from now on!`); confetti(pos(c)) } else if (r.stage === 1 && was === 0) A.toast(`${r.name} is getting into ${r.g || 'this stuff'}. They'll be back for more.`); save() }
  else if (sc >= .8 && Math.random() < .5) { C.regulars.push({ name: c.name, kind: c.kind.k, look: c.look, key: al.key, a: al.a, t: al.t, g: gOf(al), stage: 0 }); if (C.regulars.length > 12) C.regulars.shift() }
  let line = sc >= .95 ? pick(['Perfect! Cheers!', 'That’s the one!', 'You’re a legend.', 'Spot on, ta!', 'Oh I love this one!']) : `${why ? why[0].toUpperCase() + why.slice(1) : 'Close enough'}. I’ll take it.`;
  if (c.req.type === 'fav' && why) line = why[0].toUpperCase() + why.slice(1) + '!';
  if (c.req.type === 'hum' && sc >= .95) line = `YES! “${c.req.sg}”! How did you know?!`;
  if (c.req.type === 'celeb') { addOwned(al); if (!C.signed.includes(al.key)) C.signed.push(al.key); save(); line = `Here you go, signed! To my favourite record shop.`; confetti(pos(c)); snd('cheer', { obj: c.g, y: 1.5, vol: .7 }); A.toast(`Signed copy of “${al.t}” added to your collection!`) }
  const bits = []; if (STAMPED.has(al.key)) bits.push('Love the stamp!'); if (CLEANED.has(al.key)) bits.push('Gleaming, too!'); else if (DUSTY.has(al.key)) bits.push('Bit dusty, mind.'); if (how === 'deck') bits.push('Heard it playing and had to have it.');
  if (lastCopy(al)) { bits.push('Your last copy? Score!'); C.vault[al.key] = C.shifts + 2; A.toast(`That was your last copy of “${al.t}” (a collector's press: double commission). It's sold out for 2 shifts.`) }
  if (c.req.type === 'collect') bits.push('Worth the wait!'); if (bits.length) line += ' ' + bits.join(' '); STAMPED.delete(al.key); CLEANED.delete(al.key); DUSTY.delete(al.key);
  addXP(Math.round((sc >= .95 ? 4 : 2) + (c.req.base >= 4 ? 2 : 0)), pos(c));
  if (SH.streak === 3 || SH.streak === 5 || SH.streak === 8) { confetti(pos(c)); snd('cheer', { obj: c.g, y: 1.5, vol: .6 }) }
  finishCustomer(c, sc, tip);
  if (Math.random() < .35) setTimeout(addReturn, 2500);
  if (sc >= .95 && Math.random() < .4) { c.state = 'upsell'; c.upsell = { a: al.a, key: al.key, g: gOf(al) }; c.upT = 18; talk(c, `${line} +${money(tip + comm)}. Anything else you'd recommend? Something like that?`, 5) }
  else { talk(c, `${line}  +${money(tip + comm)}${SH.streak > 1 ? `  🔥×${SH.streak}` : ''}`, 2.4); c.state = 'paid'; setTimeout(() => leave(c), 1700) }
  hud(); A.ui();
}
function chat(c) {
  if (!c || c.chatted) return c && talk(c, 'Anyway… did you find it?', 2); c.chatted = true; c.p = Math.min(1, c.p + .25); goalHit('chat');
  let extra = '';
  if (c.req.type === 'vague' && c.req.shown < c.req.clues.length) { c.req.shown++; extra = ' Oh! ' + c.req.clues[c.req.shown - 1] }
  else if (c.req.type === 'sell') extra = ' Honestly I just need the cash for a gig ticket.';
  talk(c, pick(CHAT) + extra, 5); floatText(c, '+25% patience', '#9fd8c4'); drawBoard(); hud();
}
function askMore(c) {
  if (!c || (c.asked && c.req.type !== 'hum')) return c && talk(c, 'That’s all I’ve got, sorry!', 2); if (c.req.type === 'hum' && c.req.shown >= c.req.clues.length) return talk(c, 'That’s all I’ve got!', 2); c.asked = true;
  const r = c.req, ans = r.answer;
  let t = 'No idea, sorry!';
  if ((r.type === 'vague' || r.type === 'hum') && r.shown < r.clues.length) { r.shown++; t = r.clues[r.shown - 1] }
  else if (r.type === 'fav') t = 'Something YOU love. Something you play all the time.';
  else if (r.type === 'sell') t = `It's in good nick. Plays fine. ${money(r.value)} would be fair, honestly.`;
  else if (r.type === 'upsell') t = 'Something in the same vein, you know?';
  else if (r.g && (r.type === 'genre' || r.type === 'like' || r.type === 'deep' || r.type === 'regular')) { const sample = A.ALB.filter(x => gOf(x) === r.g).slice(0, 3).map(x => x.a); t = `Stuff like ${[...new Set(sample)].slice(0, 2).join(' or ')}. It's ${r.g}.` }
  else if (ans) t = `I think it'd be ${where(ans)}.${r.g ? ` It's ${r.g}, if that helps.` : ''}`;
  talk(c, t, 5); drawBoard(); hud();
}
function sorry(c) { if (!c || c.state !== 'wait' || !SH) return; c.state = 'paid'; popAdd(-.3); SH.streak = 0; C.rep.push(3); if (C.rep.length > 30) C.rep.shift();
  SH.log.push({ name: c.name, short: c.req.short, score: 0, tip: 0, stars: 3, extra: 'skipped' }); save();
  talk(c, pick(['No worries. I’ll try the shop in Crewe.', 'Ah well, worth a go. Cheers anyway!', 'Fair enough. Thanks for being honest!']), 2.4); setTimeout(() => leave(c), 1500); hud(); drawBoard() }
function clue(c) { if (!c || c.req.type !== 'vague') return; if (c.req.shown >= c.req.clues.length) return talk(c, 'That’s all I can remember!'); c.req.shown++; c.clues++; drawBubble(c); drawBoard(); hud() }
const tillCap = () => C.shifts === 0 ? 99 : SH && SH.def.id === 'sat' ? 3 : 2;
const pickMatch = c => { const a = c.req && c.req.answer; if (!a || !C.picks.length) return false; return C.picks.some(k => { const p = A.byKey.get(k); return p && (sameArtist(p.a, a.a) || (gOf(p) && gOf(p) === gOf(a))) }) };
function askTill(c) {
  if (!c) return; if (SH && SH.till >= tillCap()) return A.toast(`The till’s frozen (${tillCap()} lookups a shift). Time to dig!`); if (SH) SH.till++; const ans = c.req.answer; if (!ans) return A.toast('The till’s got nothing. Use your ears!');
  c.help++; A.findAlbum(ans); A.toast(`The till suggests “${ans.t}” by ${ans.a} (halves the tip)`); hud();
}
function offer(c, level) {
  const r = c.req; if (!r || r.type !== 'sell' || c.state !== 'wait') return;
  if (level === 'no') { talk(c, 'Fair enough. Someone in Crewe will have it.', 2); finishCustomer(c, .5, 0, 'declined'); c.state = 'paid'; setTimeout(() => leave(c), 1500); return }
  const price = level === 'low' ? Math.max(1, Math.round(r.value * .6)) : level === 'fair' ? r.value : r.ask, chance = level === 'low' ? .35 : level === 'fair' ? .75 : 1;
  if (C.cash < price) return A.toast(`You need ${money(price)} for that (wallet ${money(C.cash)})`);
  if (Math.random() > chance) { c.p -= .15; if (level === 'low') { talk(c, `Cheeky. I'll do ${money(r.value)}, no less.`, 3); r.ask = r.value } else talk(c, 'Nah, I can get more than that.', 3); snd('no', { obj: c.g, y: 1.5, vol: .4 }); return }
  addCash(-price); addOwned(r.rec); C.bought++; if (C.vault[r.rec.key]) { delete C.vault[r.rec.key]; A.toast('Restocked! That sold-out record is back on sale.') } save(); goalHit('buy'); snd('coin', { at: TILLP(), vol: .7 });
  talk(c, `Deal! Enjoy it. It's yours: “${r.rec.t}” is going home with you.`, 3); finishCustomer(c, 1, 0, 'bought'); c.state = 'paid'; setTimeout(() => leave(c), 1600); A.ui();
}
function confront(c) {
  if (c.state === 'leaving' && !c.thief) return;
  if (c.thief && !c.caught) { c.caught = true; C.caught++; save(); goalHit('thief'); addCash(5); snd('coin', { vol: .7 }); talk(c, 'What? I was… just looking. Here, have it back.', 3); A.toast('Shoplifter stopped! The manager gives you £5.'); c.state = 'leaving'; setTimeout(() => leave(c), 1200); return }
  if (c.thief) return;
  talk(c, pick(['Just looking, thanks!', 'I’m fine, ta. Just browsing.', 'Er, I’m just having a look?']), 2.4);
  if (SH && !SH.warned) { SH.warned = true; A.toast('Careful: they were innocent. Another wrong accusation this shift costs a star.') } else { C.rep.push(2); save(); A.toast('Another innocent customer accused. That cost you a star.') }
}
function endShift(early) {
  if (!SH || SH.ended) return; SH.ended = true;
  people.forEach(c => { if (c.state === 'wait' || c.state === 'walkin' || c.state === 'browse' || c.state === 'upsell') { talk(c, 'Shop’s shutting? Fine…', 2); setTimeout(() => leave(c), 600) } });
  if (SH.rain) SH.rain.stop();
  const done = SH.log.filter(l => l.score > 0).length, wage = early ? Math.round(SH.def.wage * (SH.plan.length ? SH.spawned / SH.plan.length : 0) * 0.6) : SH.def.wage;
  const goalBonus = SH.goals.filter(g => g.done).reduce((a, g) => a + g.bonus, 0) * .5;
  const opening = C.shifts === 0 && !early ? 5 : 0; if (!C.week) C.week = { earned: C.earned, served: C.served, owned: C.owned.length, vips: C.vips, signed: C.signed.length };
  addCash(wage + goalBonus + opening); const counted = !SH.def.dj && (!early || done >= SH.plan.length / 2); if (counted) C.shifts++;
  advance(Math.max(0, SH.def.to * 60 - C.cal.t)); const dj = SH.def.dj ? djFinish(done) : null;
  const total = SH.tips + SH.comm + wage + goalBonus + opening + (SH.door || 0) + (SH.bar || 0) - (dj && dj.bar ? dj.bar.staff : 0) - SH.stolen - (dj ? dj.cost : 0); C.best = Math.max(C.best, total); save();
  const avg = SH.log.length ? SH.log.reduce((a, l) => a + l.stars, 0) / SH.log.length : 0;
  const unlocked = SHIFTS.find(s => s.need === C.shifts && s.need > 0);
  let week = null; if (counted && C.shifts % 7 === 0) { const w = C.week; week = { earned: C.earned - w.earned, served: C.served - w.served, owned: C.owned.length - w.owned, vips: C.regulars.filter(r => r.stage >= 2).map(r => r.name), newVips: C.vips - w.vips, signed: C.signed.length - w.signed, rep: REPS[repTier()][1] }; C.week = null; save() }
  REPORT = { dj, week, opening, def: SH.def, log: SH.log, tips: SH.tips, comm: SH.comm, wage, total, avg, goals: SH.goals, goalBonus, stolen: SH.stolen, unlocked: unlocked ? unlocked.name : null };
  setTimeout(() => { SH = null; drawBoard(); hud(); A.ui(); renderPanel(); A.openPanel('pwork') }, 900);
}
let REPORT = null, calHudT = 0;

/* ---------------------------------------------------------------
   DJ NIGHTS: pick a night, pay the DJ (free in free play), and the shop becomes a club.
   The DJ builds a set from your own records that fit the night plus classics from the genre
   (30-second previews, crossfaded), or plays one of your Spotify playlists. People pay on the door,
   dance, and come to the counter asking for what the DJ just played. Popularity jumps and the
   shop stays busier for three days.
   --------------------------------------------------------------- */
const NIGHTS = [
  { id: 'indie', name: 'Indie Disco', ico: '🕺', match: ['indie', 'alternative'], seeds: ['Arctic Monkeys', 'The Strokes', 'Franz Ferdinand', 'Bloc Party', 'The Libertines', 'Yeah Yeah Yeahs', 'Kaiser Chiefs', 'The Killers'] },
  { id: 'britpop', name: 'Britpop Bonanza', ico: '🇬🇧', match: ['britpop'], seeds: ['Oasis', 'Blur', 'Pulp', 'Suede', 'Supergrass', 'Elastica', 'Ocean Colour Scene', 'The Verve'] },
  { id: 'northern', name: 'Northern Soul All-Nighter', ico: '💫', match: ['soul', 'motown', 'r&b'], seeds: ['Frank Wilson', 'Gloria Jones', 'The Tams', 'Dobie Gray', 'Edwin Starr', 'Jackie Wilson', 'The Velvelettes', 'Tony Clarke'] },
  { id: 'disco', name: 'Disco & Funk', ico: '🪩', match: ['disco', 'funk'], seeds: ['Chic', 'Donna Summer', 'Sister Sledge', 'Earth, Wind & Fire', 'Parliament', 'Bee Gees', 'Sylvester', 'Kool & The Gang'] },
  { id: 'house', name: 'House & Techno', ico: '🏠', match: ['house', 'techno', 'electronic', 'dance'], seeds: ['Daft Punk', 'Frankie Knuckles', 'Disclosure', 'Fatboy Slim', 'Basement Jaxx', 'Underworld', 'Orbital', 'Jeff Mills'] },
  { id: 'dnb', name: 'Drum & Bass', ico: '🥁', match: ['drum and bass', 'jungle', 'dnb'], seeds: ['Goldie', 'Roni Size', 'LTJ Bukem', 'Chase & Status', 'Pendulum', 'Andy C', 'Sub Focus', 'Netsky'] },
  { id: 'garage', name: 'UK Garage', ico: '📟', match: ['garage', '2-step'], seeds: ['Craig David', 'Artful Dodger', 'So Solid Crew', 'MJ Cole', 'The Streets', 'Sweet Female Attitude', 'Shanks & Bigfoot', 'DJ Luck & MC Neat'] },
  { id: 'grime', name: 'Grime & UK Rap', ico: '🎤', match: ['grime', 'uk hip hop'], seeds: ['Dizzee Rascal', 'Skepta', 'Wiley', 'Kano', 'Stormzy', 'Ghetts', 'JME', 'Little Simz'] },
  { id: 'hiphop', name: 'Golden Era Hip-Hop', ico: '📻', match: ['hip hop', 'hip-hop', 'rap'], seeds: ['A Tribe Called Quest', 'De La Soul', 'Nas', 'Wu-Tang Clan', 'OutKast', 'Missy Elliott', 'MF DOOM', 'Kendrick Lamar'] },
  { id: 'punk', name: 'Punk Rock Riot', ico: '🧷', match: ['punk', 'post-punk'], seeds: ['The Clash', 'Ramones', 'Sex Pistols', 'Buzzcocks', 'The Damned', 'X-Ray Spex', 'Dead Kennedys', 'IDLES'] },
  { id: 'emo', name: 'Emo Night', ico: '🖤', match: ['emo', 'pop punk'], seeds: ['My Chemical Romance', 'Fall Out Boy', 'Jimmy Eat World', 'Paramore', 'Brand New', 'Taking Back Sunday', 'The Get Up Kids', 'Sunny Day Real Estate'] },
  { id: 'grunge', name: '90s Alternative', ico: '🎸', match: ['grunge', 'alternative rock'], seeds: ['Nirvana', 'Pearl Jam', 'Soundgarden', 'The Smashing Pumpkins', 'Pixies', 'Hole', 'Alice In Chains', 'Weezer'] },
  { id: 'metal', name: 'Metal Mayhem', ico: '🤘', match: ['metal'], seeds: ['Black Sabbath', 'Iron Maiden', 'Metallica', 'Judas Priest', 'Slayer', 'Motörhead', 'Megadeth', 'Gojira'] },
  { id: 'shoegaze', name: 'Shoegaze & Dream Pop', ico: '🌫', match: ['shoegaze', 'dream pop'], seeds: ['My Bloody Valentine', 'Slowdive', 'Ride', 'Cocteau Twins', 'Beach House', 'Lush', 'Mazzy Star', 'Chapterhouse'] },
  { id: 'synth', name: 'Synth-pop & New Wave', ico: '🎹', match: ['synth', 'new wave'], seeds: ['Depeche Mode', 'New Order', 'Pet Shop Boys', 'The Human League', 'OMD', 'Eurythmics', 'Soft Cell', 'Tears For Fears'] },
  { id: 'sixties', name: '60s Mod & Psych', ico: '🛵', match: ['psychedelic', '60s', 'mod'], seeds: ['The Kinks', 'The Who', 'Small Faces', 'The Zombies', 'The Beatles', 'The Yardbirds', 'Love', 'The Byrds'] },
  { id: 'jazz', name: 'Late-Night Jazz', ico: '🎷', match: ['jazz'], seeds: ['Miles Davis', 'John Coltrane', 'Thelonious Monk', 'Herbie Hancock', 'Nina Simone', 'Grant Green', 'Art Blakey', 'Kamasi Washington'] },
  { id: 'folk', name: 'Folk Club', ico: '🪕', match: ['folk', 'singer-songwriter'], seeds: ['Nick Drake', 'Joni Mitchell', 'Fairport Convention', 'Bob Dylan', 'Vashti Bunyan', 'John Martyn', 'Sandy Denny', 'Laura Marling'] },
  { id: 'country', name: 'Country & Americana', ico: '🤠', match: ['country', 'americana'], seeds: ['Johnny Cash', 'Dolly Parton', 'Willie Nelson', 'Gram Parsons', 'Emmylou Harris', 'Townes Van Zandt', 'Wilco', 'Kacey Musgraves'] },
  { id: 'reggae', name: 'Reggae & Dub', ico: '🌴', match: ['reggae', 'dub', 'ska'], seeds: ['Bob Marley & The Wailers', 'Lee Scratch Perry', 'King Tubby', 'Toots & The Maytals', 'Burning Spear', 'Steel Pulse', 'Augustus Pablo', 'Gregory Isaacs'] },
  { id: 'latin', name: 'Latin Fiesta', ico: '💃', match: ['latin', 'salsa', 'bossa'], seeds: ['Buena Vista Social Club', 'Celia Cruz', 'Tito Puente', 'Jorge Ben Jor', 'Os Mutantes', 'Astrud Gilberto', 'Gilberto Gil', 'Bad Bunny'] },
  { id: 'afro', name: 'Afrobeat & Beyond', ico: '🌍', match: ['afrobeat', 'african'], seeds: ['Fela Kuti', 'Tony Allen', 'Ebo Taylor', 'William Onyeabor', 'Burna Boy', 'Ali Farka Touré', 'Mulatu Astatke', 'Tinariwen'] },
  { id: 'ambient', name: 'Ambient Chill-Out', ico: '🌙', match: ['ambient', 'chillout', 'downtempo'], seeds: ['Brian Eno', 'Boards of Canada', 'Aphex Twin', 'Harold Budd', 'Massive Attack', 'Bonobo', 'Air', 'Hiroshi Yoshimura'] },
  { id: 'eighties', name: '80s Pop Party', ico: '📼', match: ['80s', 'pop'], seeds: ['Madonna', 'Prince', 'Whitney Houston', 'A-ha', 'Duran Duran', 'Cyndi Lauper', 'Wham!', 'Kate Bush'] },
];
let DJ = null, booth = null, djAudio = null, djFig = null;
/* who the resident DJ is: pick from every avatar in the shop (or leave it random) */
const DJCHOICES = (() => { const seen = new Set(), out = []; ['DJ', 'Raver', 'Metalhead', 'Punk', 'wild', 'Goth', 'Indie kid', 'Crate digger', 'Student', 'Regular browser', 'Dad on a mission', 'Gift shopper', 'Pensioner', 'crowd'].forEach(k => (AVATARS[k] || []).forEach(([nm, id]) => { if (!seen.has(id)) { seen.add(id); out.push({ name: 'DJ ' + nm, id }) } })); return out })();
const djChoice = () => C.djLook != null && DJCHOICES[C.djLook] ? DJCHOICES[C.djLook] : null;
function cycleDJ(dir = 1) { const n = DJCHOICES.length; C.djLook = C.djLook == null ? (dir > 0 ? 0 : n - 1) : C.djLook + dir; if (C.djLook >= n || C.djLook < 0) C.djLook = null; save();
  const ch = djChoice(); if (djFig && !djFig.ousted) { disposeAvatar(djFig); if (djFig.av) { djFig.g.remove(djFig.av.wrap); djFig.av = null } djFig.g.children.forEach(o => { if (o !== djFig.bubble && o !== djFig.hit) o.visible = true }); djFig.look.av = ch ? ch.id : djFig.look.av; djFig.name = ch ? ch.name : djFig.name; attachAvatar(djFig); talk(djFig, `${djFig.name} in the house!`, 2.5) }
  A.toast(ch ? `Your resident DJ: ${ch.name}` : 'Resident DJ: a different one every night'); drawBoard(); renderPanel() }
function nightList() {
  const gm = new Map(); A.ALB.forEach(a => { const g = A.genreOf(a); if (g && g !== 'Everything else') gm.set(g, (gm.get(g) || 0) + 1) });
  const mine = [...gm].sort((p, q) => q[1] - p[1]).slice(0, 4).map(([g]) => ({ id: 'g:' + g, name: `${g} Night`, ico: '🎧', match: [g.toLowerCase()], seeds: [] }));
  const sp = A.SP && A.SP.connected() ? [{ id: 'spotify', name: 'Your Spotify playlist', ico: '🟢', spotify: true, match: [], seeds: [] }] : [];
  if (A.YT && A.YT.listId(A.YT.playlistUrl())) sp.push({ id: 'ytpl', name: 'Your YouTube playlist', ico: '🔴', ytpl: true, match: [], seeds: [] });
  const bands = [...BANDS, ...(story().jaz.gigReady ? [JAZBAND] : [])];
  return [...bands, { id: 'free', name: 'Freestyle Night (play anything)', ico: '🎛', free: true, fav: true, match: [], seeds: [] }, { id: 'fav', name: 'House Favourites (your top records)', ico: '⭐', fav: true, match: [], seeds: [] }, ...sp, ...mine, ...NIGHTS];
}
function ownFor(n) { if (n.fav) return A.ALB.slice(0, 40); const m = n.match.map(s => s.toLowerCase()), seen = new Set(), out = [];
  A.ALB.forEach(a => { const g = (A.genreOf(a) || '').toLowerCase(); if ((g && g !== 'everything else' && m.some(k => g.includes(k) || k.includes(g))) || n.seeds.some(s2 => sameArtist(a.a, s2))) { if (!seen.has(a.key)) { seen.add(a.key); out.push(a) } } }); return out }
const nightCost = () => A.QS && A.QS.free || sandbox() ? 0 : 25 + Math.round(C.pop / 4);
/* tempo and lighting mood for each night */
const VIBE = { indie: [126, 'party'], britpop: [118, 'party'], northern: [116, 'disco'], disco: [118, 'disco'], house: [124, 'party'], dnb: [174, 'hard'], garage: [132, 'party'], grime: [140, 'hard'], hiphop: [92, 'party'], punk: [168, 'hard'], emo: [150, 'hard'], grunge: [120, 'hard'], metal: [150, 'hard'],
  shoegaze: [100, 'chill'], synth: [120, 'party'], sixties: [124, 'disco'], jazz: [96, 'chill'], folk: [90, 'chill'], country: [104, 'chill'], reggae: [80, 'chill'], latin: [110, 'disco'], afro: [112, 'disco'], ambient: [80, 'chill'], eighties: [122, 'party'] };
const vibeOf = n => (n.band ? ({ 'band-metal': [168, 'hard'], 'band-punk': [176, 'hard'], 'band-folk': [96, 'chill'] }[n.id] || [128, 'party']) : null) || VIBE[n.id] || (n.free ? [124, 'party'] : [122, 'party']);
/* full songs need Spotify (Premium); without it the DJ mixes 30-second previews */
const spOK = () => !!(A.SP && A.SP.connected && A.SP.connected());
const ytOK = () => !!(A.YT && A.YT.enabled());
const srcFull = () => { const pref = A.LS ? A.LS.get('ss-src', 'auto') : 'auto'; if (pref === 'youtube' && ytOK()) return 'yt'; if (spOK()) return 'sp'; if (ytOK()) return 'yt'; return null };
const srcName = s => s === 'yt' ? 'YouTube' : 'Spotify';
const fullOK = () => !!srcFull() && C.djFull !== false;
const spDev = () => A.LS ? A.LS.get('ss-sp-dev', '') : '';
const djName = () => 'DJ ' + ((A.D && A.D.user) || 'You');
const clamp01 = v => Math.max(0, Math.min(1, v));
function hostNight(n, playlist) {
  if (SH) return A.toast('Finish your shift first'); if (C.gig && C.gig.day === C.cal.day) return A.toast(`You're DJing ${C.gig.name} tonight! Start it from the board.`); A.SP && A.SP.activate && A.SP.activate(); const cost = nightCost() + (A.QS && A.QS.free || sandbox() ? 0 : n.band ? n.band.fee : djHire().fee); if (C.cash < cost + staffCost()) return A.toast(`${djHire().name}${staffCost() ? ' and your staff' : ''} cost ${money(cost + staffCost())} tonight. You've got ${money(C.cash)}.`);
  if (n.spotify && !playlist) { boardMode = 'playlists'; drawBoard(); return }
  addCash(-cost); const own = ownFor(n), fit = Math.min(.6, own.length / 25), crowd = Math.round((3 + C.pop / 100 * 9) * (1 + fit) * (n.fav ? 1.2 : 1) * (n.band ? 1.3 : djHire().draw) * (has('sound') ? 1.15 : 1) * (has('floor') ? 1.12 : 1) * revX());
  const full = !!n.spotify || !!n.ytpl || fullOK(), len = full ? (n.spotify || n.ytpl ? 1260 : 1080) : 0;
  DJ = { night: n, own, playlist, cost, set: [], i: -1, on: false, cur: null, full, src: n.ytpl ? 'yt' : n.spotify ? 'sp' : srcFull() };
  boardMode = 'rota';
  startShift({ id: 'dj', name: `${n.ico} ${n.name}`, from: 20, to: 24, days: null, n: crowd, queue: 3, patience: 95, wage: 0, tipX: 1.3, need: 0, browse: Math.min(26, Math.round((Math.round(crowd * .8) + 2) * (len ? 1.5 : 1))), thief: .15, seller: 0, celeb: .25, rush: 0, dj: true, wide: 0, mix: { djtrack: 5, artist: 1, album: 1, genre: 1 }, blurb: '', len });
}
async function itunesTrack(artist, q) {
  try { const r = await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=8&term=${encodeURIComponent(q)}`); const j = await r.json();
    const hits = (j.results || []).filter(x => x.previewUrl && (x.artistName || '').toLowerCase().includes(artist.toLowerCase().slice(0, 6))); const h = hits.length ? pick(hits.slice(0, 4)) : null;
    return h ? { artist, url: h.previewUrl, title: h.trackName } : null } catch (e) { return null }
}
async function buildSet(n, ownList, count = 10) {
  const ownAll = ownList || (DJ ? DJ.own : []), own = shuffle(ownAll).slice(0, Math.round(count * (n.fav ? .7 : .5))).map(al => ({ artist: al.a, al, q: al.a + ' ' + al.t }));
  const seeds = shuffle(n.seeds).slice(0, count - own.length).map(a => ({ artist: a, q: a })); const list = shuffle([...own, ...seeds]);
  const res = await Promise.all(list.map(async t => { const h = await itunesTrack(t.artist, t.q); return h ? { ...t, url: h.url, title: h.title } : null }));
  const seen = new Set(); return res.filter(t => t && !seen.has(t.title + t.artist) && seen.add(t.title + t.artist)).slice(0, count);
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }
function buildBooth() {
  if (booth) { booth.visible = true; if (booth.userData.block && !A.EXT.block.includes(booth.userData.block)) A.EXT.block.push(booth.userData.block); else if (!booth.userData.block) A.EXT.block.push(booth.userData.block = [-2.4, -.8, -7.6, -6.9]); return } booth = new THREE.Group(); booth.position.set(-1.6, 0, -7.25); A.scene.add(booth);
  A.box(1.5, .95, .55, A.M.black, 0, .475, 0, booth); A.box(1.56, .04, .6, A.M.metal, 0, .97, 0, booth);
  const front = A.canvasTex(1024, 256, (x, w, h) => { x.fillStyle = '#120a24'; x.fillRect(0, 0, w, h); x.font = '120px "Permanent Marker",cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff3d7f'; x.shadowBlur = 30; x.fillStyle = '#19e5d5'; x.fillText('DJ NIGHT', w / 2, h / 2) });
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .35), new THREE.MeshBasicMaterial({ map: front })); fm.position.set(0, .6, .278); booth.add(fm);
  [-.4, .4].forEach(dx => { A.box(.4, .05, .34, new THREE.MeshStandardMaterial({ color: 0x222222 }), dx, 1.0, -.03, booth); const p = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .015, 32), new THREE.MeshStandardMaterial({ color: 0x111111, metalness: .5 })); p.position.set(dx, 1.03, -.03); booth.add(p); booth.userData['p' + dx] = p });
  A.box(.22, .05, .3, new THREE.MeshStandardMaterial({ color: 0x333344 }), 0, 1.0, -.03, booth);
  booth.userData.src = new THREE.Object3D(); booth.userData.src.position.set(0, 1.4, 0); booth.add(booth.userData.src);
  booth.userData.lights = [0xff3d7f, 0x19e5d5, 0xffd23f].map((c, i) => { const l = new THREE.PointLight(c, 2.2, 6, 2); l.position.set(-1.5 + i * 1.5, 2.6, 1.6); booth.add(l); return l });
  A.EXT.block.push(booth.userData.block = [-2.4, -.8, -7.6, -6.9]);
  // the space behind the decks: wide enough to stand in and walk along (the racks against the back wall start at about z -8.5)
  if (!buildBooth.walk) A.EXT.walk.push(buildBooth.walk = (x, z) => booth && booth.visible && x > -2.55 && x < -.65 && z > -8.42 && z <= -7.6);
  booth.userData.pl = [booth.userData['p-0.4'], booth.userData['p0.4']].filter(Boolean); booth.userData.pl.forEach(P => { if (!A.EXT.decks.includes(P)) A.EXT.decks.push(P) });
}
const boothP = P => !!(booth && booth.userData.pl && booth.userData.pl.includes(P));
/* ---------- MY DJ CRATE: a record box beside the booth. Fill it any time (drop a record in it, or "Add to DJ crate"),
   then on DJ nights tap a record in it (or pick it on the console) to load it on the free deck. Copies only: the shop's records stay on the shelves. ---------- */
let CRATE = [], crateG = null, crateI = 0;
const crateAls = () => CRATE.map(k => A.byKey.get(k)).filter(Boolean);
function crateSave() { A.LS.set('ss-djcrate', CRATE); drawCrate(); if (DJ && DJ.on) drawConsole() }
function crateAdd(al) { if (!al) return; if (CRATE.includes(al.key)) return A.toast(`“${al.t}” is already in your DJ crate`); if (CRATE.length >= 60) return A.toast('Your DJ crate is full (60 records)');
  CRATE.push(al.key); crateI = CRATE.length - 1; crateSave(); snd('flip', { at: new THREE.Vector3(-3.4, .9, -6.95), vol: .6 }); A.toast(`📦 Added “${al.t}” to your DJ crate (${CRATE.length})`) }
function crateRemove(al) { CRATE = CRATE.filter(k => k !== al.key); crateI = Math.max(0, Math.min(crateI, CRATE.length - 1)); crateSave(); A.toast(`Took “${al.t}” out of your DJ crate`) }
function crateLoad(al) {
  if (!DJ || !DJ.on || !booth || !booth.userData.pl) return A.toast('Your crate records go on the decks on DJ nights. Fill it up before then!');
  if (!DJ.self) return A.toast(`${djFig ? djFig.name : 'The DJ'} is on the decks. Push them off first!`);
  A.SP && A.SP.activate && A.SP.activate(); const live = liveDeck(), d = live === 0 ? 1 : 0, P = booth.userData.pl[live < 0 ? 0 : d];
  if (live < 0) { stopGigAudio(); DJ.mode = 'shop'; DJ.mixFlag = false; A.playVirtual(P, al, null); DJ.msg = { text: `💿 “${al.t}” is on: pick a track on the deck view`, col: '#9fd8c4', t: 4 }; DJ.view = 0; DJ.vpage = 0; return drawConsole() }
  if (DJ.cue[d]) { if (DJ.cue[d].virtual) { if (DJ.cue[d].obj.parent) DJ.cue[d].obj.parent.remove(DJ.cue[d].obj) } else A.returnHome(DJ.cue[d].obj, DJ.cue[d].home, DJ.cue[d].homeQ) }
  const obj = A.vinylFor(al); P.add(obj); obj.position.set(0, .012, 0); const cue = DJ.cue[d] = { al, song: null, virtual: true, obj, tracks: null };
  A.albumOrder(al).then(tr => { if (DJ && DJ.cue[d] === cue) { cue.tracks = tr.length ? tr.map(x => x.trackName) : (al.songs || []).map(x => x[0]); drawConsole() } });
  snd('needle', { obj: P, vol: .4 }); DJ.view = d; DJ.tab = 'crate'; DJ.vpage = 0; DJ.msg = { text: `💿 “${al.t}” cued on deck ${'AB'[d]}: pick a track, then MIX`, col: '#9fd8c4', t: 5 }; drawConsole() }
function buildCrate() {
  CRATE = A.LS.get('ss-djcrate', []); const g = crateG = new THREE.Group(); g.position.set(-3.4, 0, -6.95); g.rotation.y = .45; A.scene.add(g);
  const wood = A.M.woodDark || A.M.black; A.box(.5, .6, .44, wood, 0, .3, 0, g);
  [[0, .73, .21, .5, .26, .02], [0, .66, -.21, .5, .12, .02], [-.24, .7, 0, .02, .2, .44], [.24, .7, 0, .02, .2, .44]].forEach(([x, y, z, w, h, d]) => A.box(w, h, d, A.M.wood || wood, x, y, z, g));
  for (let k = 0; k < 5; k++) A.box(.42, .3, .008, A.M.edge || A.M.black, 0, .75, -.14 + k * .05, g).rotation.x = -.15;
  const fm = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), front = new THREE.Mesh(new THREE.PlaneGeometry(.31, .31), fm); front.position.set(0, .8, .14); front.rotation.x = -.35; front.userData = { type: 'djcrate', act: 'load' }; g.add(front); A.pickables.push(front);
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 160; const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(.5, .156), new THREE.MeshBasicMaterial({ map: st, toneMapped: false })); sign.position.set(0, 1.1, .02); sign.userData = { type: 'djcrate', act: 'sign' }; g.add(sign); A.pickables.push(sign); A.box(.015, .2, .015, A.M.metal || wood, 0, .93, .02, g);
  const btnTex = (t, c) => A.canvasTex(64, 64, (x, w, h) => { x.fillStyle = c; x.beginPath(); x.arc(32, 32, 30, 0, Math.PI * 2); x.fill(); x.fillStyle = '#170707'; x.font = 'bold 34px Archivo,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 32, 34) });
  [['◀', -.3, 'prev', '#ffd23f'], ['▶', .3, 'next', '#ffd23f'], ['✕', .3, 'remove', '#ff9a9a']].forEach(([t, x, act, c], i) => { const b = new THREE.Mesh(new THREE.CircleGeometry(.045, 24), new THREE.MeshBasicMaterial({ map: btnTex(t, c), toneMapped: false })); b.position.set(x, i === 2 ? .98 : .82, i === 2 ? .02 : .2); b.userData = { type: 'djcrate', act }; g.add(b); A.pickables.push(b) });
  g.userData = { front, sc, st }; A.EXT.block.push([-3.72, -3.08, -7.27, -6.63]); drawCrate() }
function drawCrate() { if (!crateG) return; const { front, sc, st } = crateG.userData, L = crateAls(); crateI = L.length ? ((crateI % L.length) + L.length) % L.length : 0; const al = L[crateI];
  if (al) { front.material.map = A.tex(al); front.material.color.set(0xffffff); A.wantCover && A.wantCover(al) } else { front.material.map = null; front.material.color.set(0x2a2018) } front.material.needsUpdate = true;
  const x = sc.getContext('2d'); x.fillStyle = '#120a24'; x.fillRect(0, 0, 512, 160); x.strokeStyle = '#19e5d5'; x.lineWidth = 6; x.strokeRect(5, 5, 502, 150);
  x.textAlign = 'center'; x.fillStyle = '#19e5d5'; x.font = '44px "Permanent Marker",cursive'; x.fillText('MY DJ CRATE', 256, 56, 480); x.fillStyle = '#fff'; x.font = '800 24px Archivo,sans-serif';
  x.fillText(al ? `${crateI + 1}/${L.length} · ${al.t}` : 'Empty: drop records in here', 256, 98, 480); x.fillStyle = '#ffd23f'; x.font = '700 20px Archivo,sans-serif'; x.fillText(al ? `${al.a} · tap the record to load it` : 'or hold one and choose “Add to DJ crate”', 256, 132, 480); st.needsUpdate = true }
function cratePick(h, hit) { const act = hit.object.userData.act, L = crateAls();
  if (h.held && h.held.al) { const al = h.held.al; crateAdd(al); A.putBack(h); A.buzz && A.buzz(h, .4, 40); return }
  if (act === 'prev' || act === 'next') { crateI += act === 'next' ? 1 : -1; snd('flip', { obj: crateG, vol: .4, rate: 1.2 }); drawCrate(); return }
  const al = L[crateI]; if (!al) return A.toast('Your DJ crate is empty. Drop records in it from anywhere in the shop.');
  if (act === 'remove') return crateRemove(al); if (act === 'load') { A.buzz && A.buzz(h, .4, 40); return crateLoad(al) } }
const liveDeck = () => { const P = A.playing; return P && boothP(P.platter) ? booth.userData.pl.indexOf(P.platter) : -1 };
function stopGigAudio() { if (djAudio) { djAudio.pause(); djAudio = null } if (DJ && DJ.sp && A.SP) { A.SP.pause(); DJ.sp = false } if (DJ && DJ.yt && A.YT) { A.YT.pause(); DJ.yt = false } }
/* a record put on a booth deck: plays straight away if nothing's on, otherwise it's cued for the MIX */
function boothPlace(h, P) {
  if (!boothP(P) || !DJ || !DJ.on) return false;
  if (!DJ.self) { A.toast(`${djFig ? djFig.name : 'The DJ'} is on the decks. Push them off first!`); return true }
  const d = booth.userData.pl.indexOf(P), live = liveDeck(), H = h.held;
  if (live >= 0 && live !== d) {
    if (DJ.cue[d]) { if (DJ.cue[d].virtual) { if (DJ.cue[d].obj.parent) DJ.cue[d].obj.parent.remove(DJ.cue[d].obj) } else A.returnHome(DJ.cue[d].obj, DJ.cue[d].home, DJ.cue[d].homeQ) }
    h.held = null; const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), wp = P.localToWorld(new THREE.Vector3(0, .017, 0)), wq = P.getWorldQuaternion(new THREE.Quaternion()).multiply(flat);
    A.fly(H.obj, () => [P.localToWorld(new THREE.Vector3(0, .017, 0)), P.getWorldQuaternion(new THREE.Quaternion()).multiply(flat)], .5, () => P.attach(H.obj)); snd('needle', { obj: P, vol: .4 });
    const cue = DJ.cue[d] = { al: H.al, obj: H.obj, home: h.home || H.home, homeQ: h.homeQ || H.homeQ, song: H.song || null, tracks: null }; DJ.view = d; DJ.tab = 'crate'; DJ.vpage = 0;
    A.albumOrder(H.al).then(tr => { cue.tracks = tr.map(x => x.trackName) ; if (!cue.tracks.length) cue.tracks = (H.al.songs || []).map(x => x[0]); drawConsole() });
    DJ.msg = { text: `💿 “${H.al.t}” cued on deck ${'AB'[d]}: pick a track if you like, then MIX`, col: '#9fd8c4', t: 5 }; drawConsole(); A.ui(); return true }
  stopGigAudio(); DJ.mode = 'shop'; DJ.mixFlag = live >= 0; return false;
}
/* the sound when you hit MIX: a scratch from a set of seven, or a turntable brake, never the same one twice running */
const MIXFX = ['random', 'baby', 'chirp', 'transformer', 'flare', 'tear', 'spinback', 'brake', 'off'];
const mixFxName = () => A.LS ? A.LS.get('ss-mixfx', 'random') : 'random';
let lastFx = '';
function mixFX(P) { const m = mixFxName(); if (m === 'off' || !A.SFX) return;
  let n = m; if (m === 'random') { const pool = MIXFX.slice(1, -1).filter(x => x !== lastFx); n = pool[Math.floor(Math.random() * pool.length)] } lastFx = n;
  A.SFX.play('scr-' + n, { obj: P, vol: .75, rate: .94 + Math.random() * .12, ref: 2.2 }); A.duck && A.duck(.6) }
function cycleMixFX() { const i = MIXFX.indexOf(mixFxName()), n = MIXFX[(i + 1) % MIXFX.length]; A.LS.set('ss-mixfx', n); if (n !== 'off' && n !== 'random') A.SFX.play('scr-' + n, { vol: .7 }); A.toast(`MIX sound: ${n}`); drawConsole() }
function boothMix() { // drop the cued record in
  const live = liveDeck(), d = [0, 1].find(k => k !== live && DJ.cue[k]); if (d == null) return false;
  A.SP && A.SP.activate && A.SP.activate(); stopGigAudio(); const cue = DJ.cue[d]; DJ.cue[d] = null; DJ.mode = 'shop'; DJ.mixFlag = true; DJ.view = null;
  mixFX(booth.userData.pl[d]);
  if (cue.virtual) { if (cue.obj.parent) cue.obj.parent.remove(cue.obj); A.playVirtual(booth.userData.pl[d], cue.al, cue.song, { quiet: true }) } else A.playDisc(booth.userData.pl[d], cue, { quiet: true }); drawConsole(); return true;
}
function boothTick() { // follow what the shop's record player is doing on the booth decks
  const live = liveDeck(), P = A.playing;
  if (live >= 0) { DJ.mode = 'shop'; DJ.live = live; const key = P.al.key + '|' + (P.song || '');
    if (key !== DJ.lastKey) { DJ.lastKey = key; const t = { title: P.song || (P.tracks && P.tracks[0] && P.tracks[0].trackName) || P.al.t, artist: P.al.a, al: P.al, fit: recFits(P.al), rec: true }; DJ.cur = t; DJ.decks[live] = t; DJ.decks[1 - live] = null; gigScore(t, !!DJ.mixFlag); DJ.mixFlag = false } }
  else if (DJ.mode === 'shop' && DJ.cur) { DJ.cur = null; DJ.lastKey = null; DJ.decks = [null, null]; if (!boothMix()) drawConsole() }
}
async function djStart(def) {
  buildBooth(); A.stop && A.stop(); const n = DJ ? DJ.night : NIGHTS[0], [bpm, mood] = vibeOf(n);
  if (window.CLUB) window.CLUB.on({ bpm, mood: mood === 'disco' ? 'party' : mood, palette: mood, energy: DJ.self ? DJ.energy : .8, id: n.id });
  openBar(n);
  if (DJ.self) return gigStart();
  const look = newLook(KINDS[5]); const ch = djChoice(); if (ch) look.av = ch.id; djFig = makeCustomer(look, { ...KINDS[5], k: 'resident DJ' }, ch ? ch.name : djHire().name, { slot: -1, npc: { vibe: 2, intro: '', spec: 'dj' }, djNPC: true });
  djFig.state = 'npc'; djFig.req = { type: 'npc', text: `Tonight: ${n.name}!`, short: 'DJ', accept: () => [0, ''] }; djFig.g.position.set(-1.6, 0, -7.75); djFig.path = []; djFig.g.rotation.y = 0;
  DJ.on = true; snd('cheer', { vol: .5 });
  if (n.spotify && DJ.playlist && A.SP) { try { await A.SP.playContext({ uri: DJ.playlist.uri, device: spDev() }); DJ.sp = true; talk(djFig, `Playing your playlist “${DJ.playlist.name}”, shuffled, full songs!`, 5) } catch (e) { A.toast(e.message); DJ.sp = false } return }
  if (n.ytpl) { try { await A.YT.playList(A.YT.listId(A.YT.playlistUrl()), null, true); A.YT.setVolume(A.QS ? A.QS.vol : .85); DJ.yt = true; talk(djFig, 'Playing your YouTube playlist, shuffled, music videos on the big screen!', 5) } catch (e) { A.toast(e.message) } return }
  if (n.band) { setupBand(n); await soundcheck(n); if (!DJ || !DJ.on) return } else talk(djFig, `Evening, Nantwich! Tonight it's ${n.name}!`, 4);
  DJ.queue = await djRecords(n, 14); if (!DJ || !DJ.on) return; DJ.set = DJ.queue.map(q => ({ title: q.song || q.al.t, artist: q.al.a, al: q.al, fit: true }));
  if (DJ.queue.length) { DJ.i = -1; djPlayNext(); return }
  DJ.set = await buildSet(n, null, DJ.full ? 6 : 10); if (!DJ || !DJ.on) return;
  if (!DJ.set.length) { A.toast('The DJ couldn’t reach the music (no connection?). The crowd dances to the crackle anyway.'); return }
  if (DJ.full) { try { if (DJ.src === 'yt') await djYouTubeSet(); else await djSpotifySet(); return } catch (e) { A.toast(`${e.message} The DJ is mixing 30-second previews instead.`); DJ.full = false; DJ.sp = false; if (SH) SH.limit = Math.max(SH.el + 240, 240) } }
  djNext();
}
/* the NPC's set as full songs on Spotify: one queue of tracks, the night lasts as long as the set */
async function djSpotifySet() {
  const got = []; for (const t of DJ.set) { try { const m = await A.SP.matchTrack(t.artist, t.title); if (m) got.push({ ...t, uri: m.uri }) } catch (e) { if (e.status === 401 || e.status === 403) throw e } if (!DJ || !DJ.on) return }
  if (!got.length) throw new Error('Couldn’t find the set on Spotify.');
  const info = await A.SP.trackInfo(got.map(t => t.uri)).catch(() => ({})); got.forEach(t => t.dur = (info[t.uri] || {}).dur || 210);
  await A.SP.playUris(got.map(t => t.uri), spDev()); if (!DJ || !DJ.on) { A.SP.pause(); return }
  DJ.set = got; DJ.sp = true; DJ.i = 0; DJ.cur = got[0]; djAnnounce();
  if (SH) SH.limit = Math.max(SH.el + 60, SH.el + got.reduce((a, t) => a + t.dur, 0) + 10);
}
/* the NPC's set as YouTube videos: one playlist, music videos on SCROBBLE TV */
async function djYouTubeSet() {
  const got = []; for (const t of DJ.set) { try { const v = await A.YT.findSong(t.artist, t.title); if (v) got.push({ ...t, yt: v.id }) } catch (e) { if (!got.length) throw e; break } if (!DJ || !DJ.on) return }
  if (!got.length) throw new Error('Couldn’t find the set on YouTube.');
  await A.YT.playList(got.map(t => t.yt), null); A.YT.setVolume(A.QS ? A.QS.vol : .85); if (!DJ || !DJ.on) { A.YT.pause(); return }
  DJ.set = got; DJ.yt = true; DJ.i = 0; DJ.cur = got[0]; djAnnounce(); if (SH) SH.limit = Math.max(SH.el + 60, SH.el + got.length * 215);
}
function ytPoll(dt) {
  DJ.ytT = (DJ.ytT || 0) - dt; if (DJ.ytT > 0) return; DJ.ytT = .5; const np = A.YT.now(); if (!np) return; DJ.ytNp = np;
  if (DJ.self) { const t = DJ.cur; if (!t || !t.yt || DJ.src !== 'yt') return; if (np.id !== t.yt) return; const nx = DJ.live === 0 ? 1 : 0; if (np.ended || (np.dur && np.prog > np.dur - (DJ.decks[nx] ? 3 : .6))) gigEnded(); return }
  if (DJ.night && DJ.night.ytpl) { if (np.title && (!DJ.cur || DJ.cur.title !== np.title)) { DJ.cur = { title: np.title, artist: np.author || '' }; djAnnounce() } return }
  const i = DJ.set.findIndex(t => t.yt === np.id); if (i >= 0 && i !== DJ.i) { DJ.i = i; DJ.cur = DJ.set[i]; djAnnounce() }
  if (np.ended && i === DJ.set.length - 1 && SH && !SH.closing) SH.el = Math.max(SH.el, SH.limit - 20);
}
const DJHYPE = ['Hands up, Nantwich!', 'Who’s having a good night?', 'Make some noise!', 'Keep it locked!', 'Big one coming…', 'Can I get a WOOO?', 'You lot are on fire tonight!', 'Ask me if you want to know what this is!'];
/* the DJ only tells you what's playing if you ask */
function askDJ() {
  if (!djFig || !DJ) return; if (DJ.self || djFig.ousted) return talk(djFig, pick(['Don’t ask me, you’re the DJ now!', 'Your decks, your problem.', 'Mate, I’m just here for a dance now.']), 3);
  const t = DJ.cur; talk(djFig, t ? pick([`This? “${t.title}” by ${t.artist}${t.al && t.al.t ? `, off ${t.al.t}` : ''}. Tune, eh?`, `It’s ${t.artist}, “${t.title}”. Proper banger.`, `“${t.title}”, ${t.artist}. You’re welcome.`]) : pick(['Just warming the decks up!', 'Hang on, finding the next one…']), 4.5);
  snd('blip', { obj: djFig.g, y: 1.8, vol: .4 });
}
/* the resident DJ's records: your own albums that fit the night (your most-played song off each), plus the night's classics */
function guestAlbum(a, t) { const key = 'dj\u0001' + a + '\u0001' + t; let al = A.byKey.get(key); if (!al) { al = { i: -1, a, t, n: 0, mb: '', songs: [[t, 0]], key, single: true, guest: true }; A.byKey.set(key, al) } return al }
const alFor = t => t.al || guestAlbum(t.artist, t.title);
async function djRecords(n, count) {
  const own = shuffle(DJ.own).slice(0, Math.round(count * (n.fav || n.free ? 1 : .6))).map(al => ({ al, song: al.single ? al.t : al.songs && al.songs.length ? pick(al.songs.slice(0, 3))[0] : null }));
  const seeds = await Promise.all(shuffle(n.seeds || []).slice(0, Math.max(0, count - own.length)).map(async a => { const t = await itunesTrack(a, a); return t ? { al: guestAlbum(a, t.title), song: t.title } : null }));
  return shuffle([...own, ...seeds.filter(Boolean)]);
}
function djPlayNext() {
  if (!DJ || !DJ.on || DJ.self || !booth || !booth.userData.pl || !DJ.queue || !DJ.queue.length) return;
  DJ.i = (DJ.i + 1) % DJ.queue.length; const it = DJ.queue[DJ.i], P = booth.userData.pl[DJ.i % 2];
  A.playVirtual(P, it.al, it.song); DJ.cur = { title: it.song || it.al.t, artist: it.al.a, al: it.al }; DJ.trackT = 0; DJ.songLen = 150 + Math.random() * 70; djAnnounce();
}
function djAnnounce() {
  const t = DJ && DJ.cur; if (!t) return; window.CLUB && window.CLUB.kick();
  if (djFig && !djFig.ousted && Math.random() < .5) { djFig.req.text = pick(DJHYPE); drawBubble(djFig) }
  people.filter(c => c.clubber && c.state === 'browse').slice(0, 3).forEach((c, k) => setTimeout(() => floatText(c, pick(['♪ ♫', 'TUNE!', '🙌']), '#ffd23f'), 400 + k * 500));
}
function playPreview(url) {
  const a = new Audio(); a.crossOrigin = 'anonymous'; a.src = url; a.volume = A.QS ? A.QS.vol : .85; a._xf = false;
  const old = djAudio; djAudio = a; a.play().then(() => { try { A.SFX.musicFrom(a, booth.userData.src, A.EXT.speakers.flatMap(f => f())) } catch (e) { } }).catch(() => { });
  if (old) { let v = old.volume; const fade = setInterval(() => { v -= .08; if (v <= 0) { old.pause(); clearInterval(fade) } else old.volume = v }, 120) }
  return a;
}
function djNext() {
  if (!DJ || !DJ.on) return; DJ.i++; if (DJ.i >= DJ.set.length) { DJ.cur = null; if (SH && !SH.closing) { SH.el = Math.max(SH.el, SH.limit - 25); A.toast('Last song! The night is winding down.') } if (DJ.i > DJ.set.length + 1) return; DJ.i = 0 }
  const t = DJ.set[DJ.i]; DJ.cur = t; playPreview(t.url); djAnnounce();
}
function djPoll(dt) {
  DJ.pollT = (DJ.pollT || 0) - dt; if (DJ.pollT > 0 || DJ.polling) return; DJ.pollT = DJ.self ? 2 : 3.5; DJ.polling = true;
  A.SP.nowPlaying().then(np => { if (!DJ) return; DJ.np = np; DJ.npAt = performance.now(); if (!np) return; if (DJ.self) return gigPoll(np);
    const i = DJ.set.findIndex(t => t.uri === np.uri);
    if (i >= 0 && i !== DJ.i) { DJ.i = i; DJ.cur = DJ.set[i]; djAnnounce() }
    else if (i < 0 && DJ.playlist && (!DJ.cur || DJ.cur.title !== np.name)) { DJ.cur = { title: np.name, artist: np.artist || '' }; djAnnounce() } }).catch(() => { }).finally(() => { if (DJ) DJ.polling = false });
}
function djTick(dt) {
  if (!DJ || !DJ.on) return;
  if (DJ.sp) djPoll(dt); if (DJ.yt) ytPoll(dt);
  if (DJ.self) { if (booth && booth.userData.pl) boothTick(); gigTick(dt) }
  else { if (djAudio && djAudio.duration && !djAudio._xf && djAudio.currentTime > djAudio.duration - 2.5) { djAudio._xf = true; djNext() }
    if (DJ.queue && DJ.queue.length) { DJ.trackT = (DJ.trackT || 0) + dt; const P = A.playing, on = P && boothP(P.platter), full = on && (P.sp || P.yt), len = full ? DJ.songLen : 29.5;
      if ((!on && DJ.trackT > 4) || DJ.trackT > len) djPlayNext() }
    DJ.hypeT = (DJ.hypeT == null ? 25 + Math.random() * 35 : DJ.hypeT) - dt; if (DJ.hypeT <= 0 && djFig && !djFig.ousted && people.some(c => c.clubber)) { DJ.hypeT = 85 + Math.random() * 120; hypeFX(djFig) }
    if (window.CLUB) window.CLUB.energy = .6 + .35 * Math.min(1, people.filter(c => c.clubber).length / 10) }
  if (booth) { const t = performance.now() / 1000, B = window.CLUB ? window.CLUB.beat : 0; const cols = window.CLUB && window.CLUB.cols; booth.userData.lights.forEach((l, i) => { l.position.x = -1.5 + i * 1.5 + Math.sin(t * 1.3 + i) * 1.2; l.intensity = (1.4 + B * 2.6) * (1 + 2.2 * (window.CLUB ? window.CLUB.k : 0)); if (cols && cols[i]) l.color.setHex(cols[i]) }); [-.4, .4].forEach(dx => { const p = booth.userData['p' + dx]; if (p) p.rotation.y -= dt * 3.5 }) }
}
function djFinish(done) {
  if (A.playing && boothP(A.playing.platter)) A.stop(); stopGigAudio();
  const d = DJ || { cost: 0 }; const heads = SH ? SH.plan.length + SH.extras.length : 0;
  let gain = Math.min(14, 3 + heads * .35 + (SH && SH.plan.length ? done / SH.plan.length * 4 : 0)), self = null;
  if (d.self) { const avg = d.eN ? d.eSum / d.eN : 0; gain = Math.max(0, Math.min(18, 1 + avg * 11 + heads * .3 + d.promo)); if (avg < .25) gain = Math.max(0, gain - 4);
    self = { avg, played: d.played.length, fit: d.played.filter(p => p.fit).length, reqs: d.reqsDone || 0, tips: d.tips, left: d.left || 0, mixes: d.mixes, best: d.played.slice().sort((a, b) => b.d - a.d)[0], taken: !!d.taken }; if (!d.taken) C.gig = null; C.djNights = (C.djNights || 0) + 1 }
  popAdd(gain); C.buzz = C.cal.day + 3; C.nights++; (C.nightLog = C.nightLog || []).push({ day: C.cal.day, name: d.night ? d.night.name : 'DJ night' }); if (C.nightLog.length > 60) C.nightLog.shift(); save();
  if (djAudio) { djAudio.pause(); djAudio = null } if (d.sp && A.SP) A.SP.pause(); if (d.yt && A.YT) A.YT.pause(); window.CLUB && window.CLUB.off();
  if (booth && booth.userData.pl) booth.userData.pl.forEach(P => { const k = A.EXT.decks.indexOf(P); if (k >= 0) A.EXT.decks.splice(k, 1) });
  deckDisc(0, null); deckDisc(1, null); if (d.cue) d.cue.forEach(c => { if (!c) return; if (c.virtual) { if (c.obj.parent) c.obj.parent.remove(c.obj) } else A.returnHome(c.obj, c.home, c.homeQ) }); if (liveDeck() >= 0) A.stop(); if (booth && booth.userData.pl) booth.userData.pl.forEach(P => { const k = A.EXT.decks.indexOf(P); if (k >= 0) A.EXT.decks.splice(k, 1) });
  if (booth) { booth.visible = false; const k = A.EXT.block.indexOf(booth.userData.block); if (k >= 0) A.EXT.block.splice(k, 1); booth.userData.block = null; if (booth.userData.console) { const m = booth.userData.console.userData.screen; const pi = A.pickables.indexOf(m); if (pi >= 0) A.pickables.splice(pi, 1); const cg = booth.userData.console; booth.remove(cg); booth.userData.console = null; cg.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => { m.map && m.map.dispose(); m.dispose() }) } }) } booth.removeFromParent(); booth.traverse(o => { if (!o.isMesh) return; o.geometry && o.geometry.dispose(); [].concat(o.material).forEach(m => { if (!m || Object.values(A.M).includes(m)) return; m.map && m.map.dispose(); m.dispose() }) }); booth = null }
  if (djFig) { djFig.state = 'leaving'; djFig.path = [new THREE.Vector3(DOOR[0], 0, DOOR[1])]; djFig = null } const bar = { take: BAR.take || 0, served: BAR.served, fights: BAR.fights, ejected: BAR.ejected, refused: BAR.refused, staff: BAR.staffFee || 0, bouncer: staffOn('bouncer'), barman: staffOn('bar') };
  if (BAR.fights > 2 && !staffOn('bouncer')) { const pen = Math.min(4, (BAR.fights - 2) * .6); gain = Math.max(0, gain - pen); bar.pen = pen; C.pop = Math.max(5, C.pop - pen) }
  closeBar(); makeMess(heads); teardownBand(); if (d.night && d.night.id === 'band-jaz') { const S = story(); S.jaz.st = 4; S.jaz.gigReady = false; save() }
  const out = { door: SH ? SH.door : 0, heads, cost: d.cost || 0, gain, self, bar, name: d.night && d.night.name }; out.review = reviewNight(out, d.night); DJ = null; drawCal(); drawGigPosters(); return out;
}

/* ---------------------------------------------------------------
   BE THE DJ: book your own night, advertise it, then play it yourself.
   Pick a genre and how hard to promote it. Posters go up (in the shop and facing the street), customers talk
   about it, and on the night you're behind the decks with a crate: tracks that fit the night, a few wildcards from
   your own top records, and shouted requests. Keep the floor full: on-genre tracks and requests lift the energy,
   off-genre tracks, repeats and dead air kill it. Energy drives the dancing, the lights, tips and how much
   popularity you get.
   --------------------------------------------------------------- */
/* push the NPC DJ off the decks and they're yours: the music keeps going, the set becomes your crate */
function takeover() {
  if (!DJ || DJ.self || !DJ.on) return; const n = DJ.night, f = djFig;
  Object.assign(DJ, { self: true, cue: [null, null], taken: true, energy: .62, eSum: 0, eN: 0, lvl: 2, played: DJ.cur ? [{ title: DJ.cur.title, artist: DJ.cur.artist, fit: true, d: 0 }] : [], reqs: [], hypeCD: 0, page: 0, tips: 0, mixes: 0, reqT: 22, tipT: 20, promo: 0, recs: [null, null], view: null, tab: 'crate',
    decks: [DJ.cur || null, null], live: DJ.cur ? 0 : -1, crate: (DJ.set || []).map(t => ({ ...t, fit: true, g: n.name })), lastKey: null, mode: liveDeck() >= 0 ? 'shop' : 'gig', goAt: performance.now(), loading: false, msg: { text: 'They’re your decks now! Drop a record on a deck (or tap one in the crate), pick a track, then MIX.', col: '#ff7bd5', t: 7 } });
  if (djAudio) djAudio._xf = false; addWildcards();
  if (SH) { SH.def.self = true; SH.spawned = SH.plan.length; people.filter(c => !c.clubber && !c.npc && !c.djNPC && (c.state === 'wait' || c.state === 'walkin' || c.state === 'upsell')).forEach(c => { talk(c, pick(['Guess the till’s shut, then!', 'Fine, I’ll come back tomorrow.']), 2.5); leave(c) }) }
  if (f) { f.ousted = true; f.req.text = 'Ex-DJ'; drawBubble(f); talk(f, pick(['OI! Fine, they’re your decks then!', 'Whoa! Alright, alright, show us what you’ve got!', 'Rude! Go on then, hotshot.']), 4); f.path = [new THREE.Vector3(-3.3, 0, -7.6)]; f.state = 'npc'; f.npc = { ...f.npc, vibe: 2 } }
  buildConsole(); drawConsole(); snd('cheer', { vol: .6 }); A.toast(`You pushed ${f ? f.name : 'the DJ'} off the decks! The crowd is yours.`);
  if (camP.distanceTo(new THREE.Vector3(-1.6, camP.y, -8.3)) > 1.1) A.teleport(-1.6, -8.55, Math.PI);
  A.ui();
}
async function addWildcards() {
  const ownKeys = new Set(DJ.own.map(a => a.key)), off = shuffle(A.ALB.slice(0, 60).filter(a => !ownKeys.has(a.key))).slice(0, 4);
  const offT = (await Promise.all(off.map(async al => { const t = await itunesTrack(al.a, al.a + ' ' + al.t); return t && { ...t, al, fit: false, g: A.genreOf(al) || 'something else' } }))).filter(Boolean);
  if (DJ && DJ.self) { DJ.crate = shuffle([...DJ.crate, ...offT]); drawConsole() }
}
/* real records on the decks: drop one on a platter (VR), point it at the DJ booth, or use the buttons; then pick the track */
const recFits = al => !!DJ && (DJ.night.free || DJ.night.fav || DJ.own.some(x => x.key === al.key) || (DJ.night.seeds || []).some(a => sameArtist(a, al.a)));
async function deckRecord(al, d) { if (booth && booth.userData.pl && A.screenHand.held && A.screenHand.held.al === al) { if (!DJ || !DJ.self) return A.toast(`${djFig ? djFig.name : 'The DJ'} is on the decks. Push them off first!`); return A.playOnDeck(A.screenHand, booth.userData.pl[d == null ? (liveDeck() === 0 ? 1 : 0) : d]) }
  return deckRecordOld(al, d) }
async function deckRecordOld(al, d) {
  if (!DJ || !DJ.on || !booth) return A.toast('Records go on the decks on DJ nights'); if (!DJ.self) return A.toast(`${djFig ? djFig.name : 'The DJ'} is on the decks. Push them off first!`);
  if (d == null) d = DJ.live === 0 ? 1 : 0; if (d === DJ.live && DJ.cur) { d = 1 - d } if (d === DJ.live && DJ.cur) return A.toast('Both decks are busy');
  DJ.recs[d] = { al, tracks: null }; DJ.decks[d] = null; DJ.view = d; DJ.tab = 'crate'; DJ.vpage = 0; deckDisc(d, al); snd('needle', { vol: .4, at: new THREE.Vector3(-1.6, 1, -7.3) }); drawConsole();
  const tr = await A.albumOrder(al); if (!DJ || !DJ.recs[d] || DJ.recs[d].al !== al) return; DJ.recs[d].tracks = tr.filter(x => x.previewUrl || DJ.full).map(x => ({ title: x.trackName, artist: x.artistName || al.a, url: x.previewUrl, al, fit: recFits(al), rec: true }));
  if (!DJ.recs[d].tracks.length) DJ.recs[d].tracks = (al.songs || []).slice(0, 12).map(([t]) => ({ title: t, artist: al.a, url: null, al, fit: recFits(al), rec: true }));
  DJ.msg = { text: `💿 “${al.t}” on deck ${'AB'[d]}: pick a track to cue`, col: '#9fd8c4', t: 5 }; drawConsole(); A.ui();
}
async function cueTrack(d, t) {
  if (!t.url && !DJ.full) { const h = await itunesTrack(t.artist, t.artist + ' ' + t.title); if (h) t.url = h.url; else return A.toast('Can’t find a sample of that one') }
  DJ.decks[d] = t; DJ.view = null; DJ.msg = { text: `Cued “${t.title}” on deck ${'AB'[d]}${DJ.cur ? ': hit MIX when you’re ready' : ''}`, col: '#9fd8c4', t: 4 };
  if (!DJ.cur || DJ.live < 0) gigGo(d, false); else drawConsole(); A.ui();
}
function deckDisc(d, al) {
  if (!booth) return; const key = 'disc' + d; if (booth.userData[key]) { booth.remove(booth.userData[key]); booth.userData[key] = null } if (!al) return;
  const g = new THREE.Group(), vinyl = new THREE.Mesh(new THREE.CylinderGeometry(.135, .135, .004, 40), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: .35, metalness: .2 }));
  const lab = new THREE.Mesh(new THREE.CircleGeometry(.048, 28), new THREE.MeshBasicMaterial({ map: A.tex(al) })); lab.rotation.x = -Math.PI / 2; lab.position.y = .0025; g.add(vinyl, lab); A.wantCover && A.wantCover(al);
  g.position.set(d ? .4 : -.4, 1.045, -.03); booth.add(g); booth.userData[key] = g;
}
const PROMOS = [
  { name: 'Word of mouth', ico: '🗣', cost: 0, x: 1, days: 0, when: 'tonight, no posters' },
  { name: 'Flyers on the counter', ico: '📄', cost: 6, x: 1.35, days: 1, when: 'tomorrow night' },
  { name: 'Posters round town', ico: '🖼', cost: 15, x: 1.7, days: 1, when: 'tomorrow night' },
  { name: 'Posters and a local radio advert', ico: '📻', cost: 30, x: 2.2, days: 2, when: 'in two days' } ];
let gigPick = null, gigPage = 0, posters = [];
const gigNight = g => nightList().find(n => n.id === g.id) || NIGHTS.find(n => n.id === g.id) || NIGHTS[0];
const gigWhen = g => g.day === C.cal.day ? 'tonight' : g.day === C.cal.day + 1 ? 'tomorrow' : `${DAYL[weekday(g.day)]} ${dateOf(g.day).getDate()} ${MONN[dateOf(g.day).getMonth()]}`;
const gigDate = g => `${DAYN[weekday(g.day)]} ${dateOf(g.day).getDate()} ${MONN[dateOf(g.day).getMonth()]}`;
function gigCrowd(g, promo) { const n = gigNight(g), fit = Math.min(.5, ownFor(n).length / 20), p = PROMOS[promo != null ? promo : g.promo]; return Math.max(3, Math.min(28, Math.round((4 + C.pop / 100 * 10) * p.x * (1 + fit) + (g.hype || 0) * .6))) }
function bookGig(n, pi) {
  if (SH) return A.toast('Finish your shift first'); if (C.gig) return A.toast(`You've already got ${C.gig.name} booked for ${gigWhen(C.gig)}.`);
  const p = PROMOS[pi], cost = A.QS && A.QS.free ? 0 : p.cost; if (C.cash < cost) return A.toast(`${p.name} costs ${money(cost)}. You've got ${money(C.cash)}.`);
  let day = C.cal.day + p.days; if (day === C.cal.day && C.cal.t >= 22 * 60) day++;
  addCash(-cost); C.gig = { id: n.id, name: n.name, ico: n.ico, promo: pi, day, hype: 0 }; save();
  boardMode = 'rota'; gigPick = null; drawGigPosters(); drawBoard(); renderPanel(); snd('cheer', { vol: .35 });
  A.toast(`Booked: ${n.name} with ${djName()}, ${gigWhen(C.gig)} at 8pm.${pi ? ' The posters are up: customers will start talking about it.' : ' Tell your customers!'}`);
}
function cancelGig() { if (!C.gig) return; const g = C.gig; C.gig = null; save(); drawGigPosters(); drawBoard(); renderPanel(); A.toast(`Cancelled ${g.name}. The posters come down (no refund).`) }
function gigChat(c) {
  if (!C.gig || !people.includes(c) || c.state === 'leaving') return; const g = C.gig, w = gigWhen(g);
  talk(c, pick([`Saw your poster! ${g.name} ${w}? I'll be there.`, `Is it you DJing ${w}? ${g.name}! Count me in.`, `My mate won't shut up about your ${g.name} night.`, `${g.name} ${w}… are you playing any proper classics?`, `Me and the lads are coming to ${g.name}!`]), 4);
  g.hype = Math.min(10, (g.hype || 0) + 1); save(); floatText(c, '🎤 +hype', '#ff7bd5');
}
function startGig() {
  const g = C.gig; if (!g) return; A.SP && A.SP.activate && A.SP.activate(); if (SH) return A.toast('Finish your shift first'); if (g.day < C.cal.day) return;
  const n = gigNight(g), crowd = gigCrowd(g), full = fullOK();
  DJ = { self: true, cue: [null, null], mode: 'gig', night: n, own: ownFor(n), cost: 0, full, src: srcFull(), set: [], crate: [], decks: [null, null], live: -1, cur: null, energy: .4, eSum: 0, eN: 0, lvl: 1, played: [], reqs: [], hypeCD: 0, page: 0, tips: 0, mixes: 0, on: false, crowd, promo: g.promo, loading: true, reqT: 25, tipT: 20, msg: null };
  boardMode = 'rota'; const t0 = g.day === C.cal.day ? Math.min(23 * 60, Math.max(C.cal.t, 20 * 60)) : 20 * 60;
  startShift({ id: 'gig', name: `🎤 ${n.name}`, from: 20, to: 24, days: null, slot: { day: g.day, t: t0 }, n: 0, self: true, queue: 1, patience: 95, wage: 0, tipX: 1, need: 0, browse: crowd, thief: 0, seller: 0, celeb: 0, rush: 0, dj: true, wide: 0, mix: { djtrack: 1 }, blurb: '', len: full ? 1200 : 540 });
}
async function gigStart() {
  DJ.on = true; buildConsole(); drawConsole();
  const n = DJ.night, fit = (await buildSet(n, null, 14)).map(t => ({ ...t, fit: true, g: n.name }));
  const ownKeys = new Set(DJ.own.map(a => a.key)), off = shuffle(A.ALB.slice(0, 60).filter(a => !ownKeys.has(a.key))).slice(0, 4);
  const offT = (await Promise.all(off.map(async al => { const t = await itunesTrack(al.a, al.a + ' ' + al.t); return t && { ...t, al, fit: false, g: A.genreOf(al) || 'something else' } }))).filter(Boolean);
  if (!DJ || !DJ.self) return; DJ.crate = shuffle([...fit, ...offT]); DJ.loading = false;
  if (!DJ.crate.length) A.toast('Your crate came up empty: no connection to the music. End the night from the console.');
  drawConsole();
}
const gigReq = t => DJ.reqs.find(r => sameArtist(r.artist, t.artist));
function gigLoad(t) {
  if (!DJ || !DJ.self || !t) return; A.SP && A.SP.activate && A.SP.activate();
  if (booth && booth.userData.pl) { const al = alFor(t), live = liveDeck(), d = live === 0 ? 1 : 0, P = booth.userData.pl[live < 0 ? 0 : d];
    if (live < 0) { stopGigAudio(); DJ.mode = 'shop'; DJ.mixFlag = false; A.playVirtual(P, al, t.title); return drawConsole() }
    if (DJ.cue[d]) { if (DJ.cue[d].virtual) { if (DJ.cue[d].obj.parent) DJ.cue[d].obj.parent.remove(DJ.cue[d].obj) } else A.returnHome(DJ.cue[d].obj, DJ.cue[d].home, DJ.cue[d].homeQ) }
    const obj = A.vinylFor(al); P.add(obj); obj.position.set(0, .012, 0); DJ.cue[d] = { al, song: t.title, virtual: true, obj, tracks: null };
    A.albumOrder(al).then(tr => { if (DJ && DJ.cue[d] && DJ.cue[d].al === al) { DJ.cue[d].tracks = tr.length ? tr.map(x => x.trackName) : [t.title]; drawConsole() } });
    snd('needle', { obj: P, vol: .4 }); DJ.msg = { text: `Cued “${t.title}” on deck ${'AB'[d]}: hit MIX when you’re ready`, col: '#9fd8c4', t: 4 }; return drawConsole() } const d = DJ.live === 0 ? 1 : 0;
  if (DJ.live >= 0 && DJ.decks[DJ.live] === t) return A.toast('That one’s already playing');
  DJ.decks[d] = t; snd('needle', { vol: .45, at: new THREE.Vector3(-1.6, 1, -7.3) });
  if (DJ.live < 0 || !DJ.cur) return gigGo(d, false);
  DJ.msg = { text: `Loaded on deck ${'AB'[d]}: hit MIX when you're ready`, col: '#9fd8c4', t: 4 }; drawConsole();
}
function gigMix() { if (!DJ || !DJ.self) return; A.SP && A.SP.activate && A.SP.activate(); if (boothMix()) return; const d = DJ.live === 0 ? 1 : 0; if (!DJ.decks[d]) return A.toast('Load the next track first: tap one in your crate'); gigGo(d, true) }
function gigGo(d, manual) {
  if (liveDeck() >= 0) A.stop(); DJ.mode = 'gig';
  const t = DJ.decks[d]; if (!t) return; const prev = DJ.live, wasPlaying = !!DJ.cur; if (prev >= 0 && prev !== d) DJ.decks[prev] = null;
  DJ.live = d; DJ.cur = t; DJ.dead = 0; DJ.deadSaid = false; gigPlay(t); gigScore(t, manual && wasPlaying); drawConsole();
}
async function gigPlay(t) {
  if (DJ.full && DJ.src === 'yt') { try { if (!t.yt) { const v = await A.YT.findSong(t.artist, t.title); if (!v) throw new Error(`“${t.title}” isn’t on YouTube.`); t.yt = v.id }
      if (!DJ || DJ.cur !== t) return; if (djAudio) { djAudio.pause(); djAudio = null } await A.YT.play(t.yt, err => { if (err && DJ && DJ.cur === t) { A.toast(A.YT.problem() + ' Playing the preview.'); playPreview(t.url) } }); A.YT.setVolume(A.QS ? A.QS.vol : .85); DJ.yt = true; DJ.ytT = 1.5; return }
    catch (e) { if (!DJ) return; A.toast(`YouTube: ${e.message} (playing the preview of this one)`) } }
  if (DJ.full && DJ.src !== 'yt') { try { if (!t.uri) { const m = await A.SP.matchTrack(t.artist, t.title); if (!m) throw new Error(`“${t.title}” isn’t on Spotify.`); t.uri = m.uri }
      if (!t.dur) { const info = await A.SP.trackInfo([t.uri]).catch(() => ({})); t.dur = (info[t.uri] || {}).dur || 210 }
      if (!DJ || DJ.cur !== t) return; await A.SP.playUris([t.uri], spDev()); DJ.sp = true; DJ.np = { uri: t.uri, prog: 0, dur: t.dur, playing: true }; DJ.npAt = performance.now(); DJ.pollT = 3; if (djAudio) { djAudio.pause(); djAudio = null } return }
    catch (e) { if (!DJ) return; A.toast(`Spotify: ${e.message} (playing the 30-second preview of this one; the next track will try Spotify again)`) } }
  if (!DJ || DJ.cur !== t) return; if (DJ.sp && A.SP) { A.SP.pause(); DJ.sp = false } if (DJ.yt && A.YT) { A.YT.pause(); DJ.yt = false } const a = playPreview(t.url); a.addEventListener('ended', () => { if (DJ && DJ.cur === t) gigEnded() });
}
function gigEnded() { if (!DJ || !DJ.self) return; const nx = DJ.live === 0 ? 1 : 0; if (DJ.decks[nx]) { DJ.msg = { text: 'Auto-mixed: the record ran out, so the next one dropped in', col: '#ffd23f', t: 4 }; gigGo(nx, false) } else { DJ.cur = null; if (DJ.live >= 0) DJ.decks[DJ.live] = null; DJ.dead = 0; drawConsole() } }
function gigPoll(np) {
  const t = DJ.cur; if (!t || !t.uri || !DJ.full || DJ.src === 'yt') return;
  if (np.uri !== t.uri) { if ((performance.now() - (DJ.goAt || 0)) > 6000) { A.SP.pause(); gigEnded() } return }
  const nx = DJ.live === 0 ? 1 : 0; if (np.dur && np.prog > np.dur - (DJ.decks[nx] ? 3 : 1.2)) gigEnded(); else if (!np.playing && np.prog > 5) gigEnded();
}
function crowd(n = 3) { return shuffle(people.filter(c => c.clubber && c.state === 'browse')).slice(0, n) }
function gigScore(t, manual) {
  DJ.goAt = performance.now(); const req = gigReq(t), last = DJ.played[DJ.played.length - 1]; let d = 0, msg = '', col = '#5bd17a';
  const again = DJ.played.some(p => p.title === t.title && p.artist === t.artist);
  if (req) { d += .2; msg = `★ ${req.c.name}'s request! +£2 tip`; DJ.reqs.splice(DJ.reqs.indexOf(req), 1); DJ.reqsDone = (DJ.reqsDone || 0) + 1; addCash(2); DJ.tips += 2;
    if (people.includes(req.c)) { talk(req.c, pick(['YESSS! That’s my song!', 'You absolute legend!', 'I asked for this one! Thank you!']), 3); floatText(req.c, '+£2 tip', '#ffd23f') } }
  else if (DJ.night.free) { const n = (t.al && t.al.n) || 0; d += n > 200 ? .14 : n > 30 ? .1 : .06; msg = n > 200 ? pick(['Everyone knows this one!', 'Massive tune!', 'Singalong!']) : n > 30 ? pick(['Nice pick', 'The floor’s into it']) : pick(['Deep cut! A few heads nod', 'Brave choice…']) }
  else if (t.fit) { d += .12; msg = pick(['The floor loves it', 'Right on the money', 'Big tune!', 'Hands in the air']) }
  else { d -= .16; msg = `That's not ${DJ.night.name}: they came for what was on the posters`; col = '#ff5a63' }
  if (again) { d -= .14; msg = 'You already played that one!'; col = '#ff5a63' } else if (last && sameArtist(last.artist, t.artist)) { d -= .05; if (!req) { msg = 'Same artist twice in a row: a bit samey'; col = '#ffb347' } }
  if (manual) { d += .04; DJ.mixes++; if (d > 0 && !req) msg = 'Smooth mix! ' + msg }
  DJ.energy = clamp01(DJ.energy + d); DJ.played.push({ title: t.title, artist: t.artist, fit: !!t.fit || !!req, d }); DJ.msg = { text: msg, col, t: 5 };
  const at = new THREE.Vector3(-1.2, 1.4, -5.4);
  if (d > .05) { snd('cheer', { at, vol: .55 }); crowd(3).forEach((c, k) => setTimeout(() => { floatText(c, pick(['🙌', 'TUNE!', '♫ ♪ ♫', 'WOOO!']), '#ffd23f'); if (k === 0 && Math.random() < .5 && !c.say) talk(c, pick(['Ohhh I love this one!', 'TUNE!', 'Get in!']), 2) }, k * 350)) }
  else if (d < 0) { snd('huff', { at, vol: .5 }); crowd(2).forEach((c, k) => setTimeout(() => { floatText(c, '👎', '#ff5a63'); if (!c.say) talk(c, pick(['What is this?', 'Boo! Play some ' + (DJ.night.seeds[0] || 'proper music') + '!', 'Not this…', 'Wrong night, mate!']), 2.4) }, k * 400)) }
}
const HYPE_CLIP = 'assets/sfx/ok-lets-go.mp3';
function hypeFX(by) { // the shout through the PA, fog cannons, confetti, a roar from the floor
  A.SFX && A.SFX.shout && A.SFX.shout(HYPE_CLIP, { vol: 1 }); window.CLUB && window.CLUB.hype && window.CLUB.hype();
  setTimeout(() => { snd('cheer', { at: new THREE.Vector3(-1.2, 1.4, -5.4), vol: .9 }); crowd(6).forEach((c, k) => setTimeout(() => floatText(c, pick(['LET’S GOOO!', 'WOOOO!', '🙌', '🔥', 'YEAAAH!']), '#ff7bd5'), k * 140)) }, 450);
  if (by) talk(by, 'OK LET’S GO!!', 2.4);
}
function gigHype() {
  if (!DJ || !DJ.self) return; if (DJ.hypeCD > 0) return A.toast(`Save your voice: ${Math.ceil(DJ.hypeCD)}s`); DJ.hypeCD = 25;
  if (!DJ.cur) { DJ.msg = { text: 'Shouting into silence… put a record on first!', col: '#ff5a63', t: 4 }; drawConsole(); return }
  const line = pick([`Make some noise, Nantwich!`, `Is everybody having a good time?!`, `This one's for the ${DJ.night.name} crew!`, `Hands up if you love ${DJ.night.name}!`]);
  if (DJ.energy > .3) { DJ.energy = clamp01(DJ.energy + .09); hypeFX(); DJ.msg = { text: `📣 “${line}” The crowd roars back!`, col: '#ff7bd5', t: 4 } }
  else { A.SFX && A.SFX.shout && A.SFX.shout(HYPE_CLIP, { vol: .9 }); DJ.energy = clamp01(DJ.energy - .03); const c = crowd(1)[0]; if (c) talk(c, 'Er… woo?', 2); DJ.msg = { text: `📣 “${line}” …tumbleweed. Win them back with a better track.`, col: '#ffb347', t: 4 } }
  drawConsole();
}
function gigTick(dt) {
  if (!DJ.cur) { DJ.dead = (DJ.dead || 0) + dt; if (DJ.crate.length) DJ.energy = clamp01(DJ.energy - .03 * dt); if (DJ.dead > 4 && !DJ.deadSaid && DJ.played.length) { DJ.deadSaid = true; const c = crowd(1)[0]; if (c) talk(c, pick(['Oi! Put a record on!', 'Hello?! Music?!', 'Did the DJ fall asleep?']), 3) } }
  else { const last = DJ.played[DJ.played.length - 1]; DJ.energy = clamp01(DJ.energy + (last && last.fit ? .004 : -.006) * dt) }
  DJ.eSum += DJ.energy * dt; DJ.eN += dt; DJ.lvl = !DJ.cur ? -1 : DJ.energy > .55 ? 2 : DJ.energy > .28 ? 1 : -1;
  if (window.CLUB) window.CLUB.energy = DJ.cur ? .25 + DJ.energy * .75 : .12; DJ.hypeCD = Math.max(0, DJ.hypeCD - dt); if (DJ.msg) { DJ.msg.t -= dt; if (DJ.msg.t <= 0) DJ.msg = null }
  // shouted requests
  DJ.reqT -= dt; if (DJ.reqT <= 0 && DJ.crate.length) { DJ.reqT = 35 + Math.random() * 35; const c = crowd(1)[0];
    if (c && DJ.reqs.length < 3) { const left = DJ.crate.filter(t => !DJ.played.some(p => p.title === t.title)), art = left.length && Math.random() < .75 ? pick(left).artist : pick(DJ.night.seeds.length ? DJ.night.seeds : left.map(t => t.artist));
      if (art && !DJ.reqs.some(r => r.artist === art)) { DJ.reqs.push({ artist: art, c, t: 55 }); talk(c, pick([`Any ${art}?!`, `Play some ${art}!`, `DJ! ${art}, please!`]), 4); floatText(c, '★ request', '#ffd23f') } } }
  DJ.reqs.forEach(r => r.t -= dt); DJ.reqs.filter(r => r.t <= 0).forEach(r => { if (people.includes(r.c) && !r.c.say) talk(r.c, 'Never mind then…', 2) }); DJ.reqs = DJ.reqs.filter(r => r.t > 0 && people.includes(r.c));
  // empty floor when it's dead, tips when it's rammed
  if (DJ.energy < .2 && DJ.played.length) { DJ.leaveT = (DJ.leaveT == null ? 8 : DJ.leaveT) - dt; if (DJ.leaveT <= 0) { DJ.leaveT = 9; const c = crowd(1)[0]; if (c) { c.bored = true; talk(c, pick(['This is dead. I’m off.', 'Boring! Night.', 'Is this a funeral?']), 2.5); c.browseT = 0; DJ.left = (DJ.left || 0) + 1 } } } else DJ.leaveT = null;
  if (DJ.energy > .72 && DJ.cur) { DJ.tipT -= dt; if (DJ.tipT <= 0) { DJ.tipT = 22 + Math.random() * 20; const c = crowd(1)[0]; if (c) { floatText(c, '+£1 for the DJ', '#ffd23f'); addCash(1); DJ.tips += 1 } } }
  // a preview that's nearly over with the next record waiting
  if (!DJ.full && djAudio && DJ.cur && djAudio.ended && !djAudio._done) { djAudio._done = true; gigEnded() }
  if ((!DJ.full || !DJ.yt) && !DJ.sp && djAudio && DJ.cur && djAudio.duration && !djAudio._xf && djAudio.currentTime > djAudio.duration - 2) { const nx = DJ.live === 0 ? 1 : 0; if (DJ.decks[nx]) { djAudio._xf = true; gigEnded() } }
  DJ.conT = (DJ.conT || 0) - dt; if (DJ.conT <= 0) { DJ.conT = .25; drawConsole() }
}
/* the DJ console: a screen on the booth facing you */
let conC = null, conCells = [];
function buildConsole() {
  if (!booth || booth.userData.console) return; conC = document.createElement('canvas'); conC.width = 1024; conC.height = 640;
  const tex = new THREE.CanvasTexture(conC); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const g = new THREE.Group(); g.position.set(0, 1.34, -.16); g.rotation.y = Math.PI; booth.add(g);
  const saved = (() => { try { return JSON.parse(localStorage.getItem('ss-djscreen') || 'null') } catch (e) { return null } })();
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.92, .575), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.rotation.x = -.5; g.add(scr);
  const back = new THREE.Mesh(new THREE.BoxGeometry(.95, .6, .02), new THREE.MeshStandardMaterial({ color: 0x111116 })); back.rotation.x = -.5; back.position.z = -.012; g.add(back);
  scr.userData = { type: 'djdesk', dragRoot: g }; back.userData = { dragRoot: g }; A.pickables.push(scr); g.userData = { screen: scr, back, tex, onDrop: saveConsole }; booth.userData.console = g;
  if (saved) { g.position.fromArray(saved.p); g.quaternion.fromArray(saved.q); scr.rotation.x = back.rotation.x = saved.tilt }
}
/* the console screen can be moved: grab it with grip in VR, or nudge it with the arrows on it. Remembered next time. */
function saveConsole() { const g = booth && booth.userData.console; if (!g) return; try { localStorage.setItem('ss-djscreen', JSON.stringify({ p: g.position.toArray(), q: g.quaternion.toArray(), tilt: g.userData.screen.rotation.x })) } catch (e) { } }
function conAdj(dy, dt) { const g = booth && booth.userData.console; if (!g) return; if (dy === 'reset') { g.position.set(0, 1.34, -.16); g.quaternion.setFromEuler(new THREE.Euler(0, Math.PI, 0)); g.userData.screen.rotation.x = g.userData.back.rotation.x = -.5; localStorage.removeItem('ss-djscreen'); return }
  g.position.y = Math.max(1.05, Math.min(1.95, g.position.y + dy)); const r = Math.max(-1.25, Math.min(.3, g.userData.screen.rotation.x + dt)); g.userData.screen.rotation.x = g.userData.back.rotation.x = r; saveConsole() }
function drawConsole() {
  if (!conC || !DJ || !DJ.self) return; const x = conC.getContext('2d'), W = 1024, H = 640; conCells = [];
  const T = (t, px, py, sz, col = '#f2efe6', al = 'left', max = 900, wt = 700) => { x.textAlign = al; x.font = `${wt} ${sz}px Archivo,sans-serif`; x.fillStyle = col; x.fillText(t, px, py, max) };
  const btn = (bx, by, bw, bh, label, col, fn, on = true) => { x.fillStyle = on ? col : '#2a2a33'; x.fillRect(bx, by, bw, bh); const dark = /^#[0-4]/.test(col); T(label, bx + bw / 2, by + bh / 2 + Math.min(12, bh * .3), Math.min(32, bh * .62), !on ? '#666' : dark ? '#f2efe6' : '#111', 'center', bw - 10, 900); if (on) conCells.push([bx, by, bx + bw, by + bh, fn]) };
  x.fillStyle = '#0b0b12'; x.fillRect(0, 0, W, H);
  T(`🎤 ${djName()} · ${DJ.night.ico} ${DJ.night.name}`, 24, 44, 30, '#ff7bd5', 'left', 640, 900);
  const clubbers = people.filter(c => c.clubber && c.state !== 'leaving').length; T(`⏱ ${SH ? mmss(leftOf()) : '0:00'} · 👥 ${clubbers} · tips ${money(DJ.tips)}`, W - 24, 44, 26, '#9fd8c4', 'right');
  // energy
  const e = DJ.energy, lab = !DJ.cur ? 'DEAD AIR!' : e > .8 ? 'RAMMED!' : e > .55 ? 'Bouncing' : e > .28 ? 'Warming up' : 'Dying on its feet';
  x.fillStyle = '#22222c'; x.fillRect(24, 62, 976, 26); x.fillStyle = e > .55 ? '#5bd17a' : e > .28 ? '#ffd23f' : '#ff5a63'; x.fillRect(24, 62, 976 * e, 26); T(`ENERGY · ${lab}`, 34, 83, 20, '#111', 'left', 600, 900);
  // now playing
  const t = DJ.cur; let prog = 0;
  if (t) { if (DJ.yt && DJ.ytNp && t.yt === DJ.ytNp.id) prog = DJ.ytNp.dur ? DJ.ytNp.prog / DJ.ytNp.dur : 0; else if (DJ.full && DJ.np && DJ.np.uri === t.uri) { const el = DJ.np.prog + (DJ.np.playing ? (performance.now() - DJ.npAt) / 1000 : 0); prog = DJ.np.dur ? Math.min(1, el / DJ.np.dur) : 0 } else if (djAudio && djAudio.duration) prog = djAudio.currentTime / djAudio.duration }
  T(t ? `▶ ${t.title} — ${t.artist}` : DJ.loading ? 'Digging through the crate…' : 'Nothing playing: pick a track!', 24, 130, 30, t ? '#fff' : '#ff9a9a', 'left', 976);
  x.fillStyle = '#22222c'; x.fillRect(24, 142, 976, 8); x.fillStyle = '#ff7bd5'; x.fillRect(24, 142, 976 * prog, 8);
  // decks and mix (tap a deck to see the record on it)
  [0, 1].forEach(d => { const bx = d ? 640 : 24, live = DJ.live === d && DJ.cur, tr = DJ.decks[d], cue = DJ.cue && DJ.cue[d], rec = (DJ.recs && DJ.recs[d]) || (cue ? { al: cue.al } : null) || (liveDeck() === d && A.playing ? { al: A.playing.al } : null); x.strokeStyle = live ? '#5bd17a' : DJ.view === d ? '#ffd23f' : '#444'; x.lineWidth = 4; x.strokeRect(bx, 162, 360, 74);
    T(`DECK ${'AB'[d]}${live ? ' · LIVE' : cue ? ' · cued' + (cue.song ? '' : ' (side A from the top)') : tr ? ' · cued' : rec ? ' · pick a track' : ''}`, bx + 14, 190, 20, live ? '#5bd17a' : rec && !tr ? '#ffd23f' : '#9fd8c4', 'left', 330, 900);
    T(cue ? '💿 ' + (cue.song || cue.al.t) : tr ? (rec ? '💿 ' : '') + tr.title : rec ? '💿 ' + rec.al.t : 'put a record on', bx + 14, 222, 24, tr || rec || cue ? '#f2efe6' : '#666', 'left', 330);
    if (rec || cue) conCells.push([bx, 162, bx + 360, 236, () => { DJ.view = DJ.view === d ? null : d; DJ.tab = 'crate'; DJ.vpage = 0; drawConsole() }]) });
  const nx = DJ.live === 0 ? 1 : 0, anyCue = DJ.cue && DJ.cue.some(Boolean); btn(402, 162, 220, 74, DJ.cur ? 'MIX ▶' : 'PLAY ▶', '#5bd17a', gigMix, !!DJ.decks[nx] || anyCue);
  // tabs
  const tab = DJ.tab || 'crate'; btn(24, 246, 200, 32, '🎵 Crate', tab === 'crate' ? '#ffd23f' : '#3a3a48', () => { DJ.tab = 'crate'; DJ.view = null; drawConsole() }); btn(232, 246, 200, 32, '💡 Lights', tab === 'lights' ? '#ffd23f' : '#3a3a48', () => { DJ.tab = 'lights'; drawConsole() });
  [['▲', () => conAdj(.06, 0)], ['▼', () => conAdj(-.06, 0)], ['⟲', () => conAdj(0, -.15)], ['⟳', () => conAdj(0, .15)], ['↺', () => conAdj('reset')]].forEach(([l, f], i) => btn(760 + i * 48, 246, 42, 32, l, '#3a3a48', f));
  if (tab === 'lights') drawLightsDesk(x, T, btn, 24, 286, 976, 272);
  else if (DJ.view != null && ((DJ.cue && DJ.cue[DJ.view]) || liveDeck() === DJ.view)) { const d = DJ.view, cue = DJ.cue[d], P = A.playing, al = cue ? cue.al : P.al;
    let list = cue ? cue.tracks : (P.tracks ? P.tracks.map(x => x.trackName) : DJ.liveTracks && DJ.liveTracks.key === al.key ? DJ.liveTracks.list : null);
    if (!cue && !list && !DJ.ltLoading) { DJ.ltLoading = true; A.albumOrder(al).then(tr => { DJ.ltLoading = false; DJ.liveTracks = { key: al.key, list: tr.map(x => x.trackName) }; drawConsole() }) }
    list = list || []; const per = 6, pages = Math.max(1, Math.ceil(list.length / per)); DJ.vpage = ((DJ.vpage || 0) % pages + pages) % pages;
    T(`💿 ${'AB'[d]} ${cue ? 'cued' : 'LIVE'}: “${al.t}” ${recFits(al) ? '✓' : '✗'}`, 444, 270, 18, recFits(al) ? '#5bd17a' : '#ffb3a8', 'left', 306, 800);
    if (!list.length) T('Reading the track list…', 36, 330, 24, '#9fd8c4');
    list.slice(DJ.vpage * per, DJ.vpage * per + per).forEach((name, i) => { const y = 290 + i * 40, chosen = cue ? cue.song === name : P && P.song === name; x.fillStyle = chosen ? '#1f3326' : i % 2 ? '#14141c' : '#191922'; x.fillRect(24, y, 880, 37);
      T(`${DJ.vpage * per + i + 1}. ${name}`, 36, y + 27, 22, chosen ? '#5bd17a' : '#f2efe6', 'left', 700); T(cue ? (chosen ? 'cued ✓' : 'cue ›') : (chosen ? 'playing' : 'play now ›'), 892, y + 27, 20, '#5bd17a', 'right');
      conCells.push([24, y, 904, y + 37, () => { if (cue) { cue.song = name; DJ.msg = { text: `Cued “${name}”: hit MIX`, col: '#9fd8c4', t: 4 } } else { A.SP && A.SP.activate && A.SP.activate(); A.playSong(name) } drawConsole() }]) });
    btn(916, 290, 84, 118, '▲', '#9fd8c4', () => { DJ.vpage--; drawConsole() }, pages > 1); btn(916, 414, 84, 116, '▼', '#9fd8c4', () => { DJ.vpage++; drawConsole() }, pages > 1);
    if (cue) btn(24, 532, 200, 30, '⏏ Eject', '#ff9a9a', () => { if (cue.virtual) { if (cue.obj.parent) cue.obj.parent.remove(cue.obj) } else A.returnHome(cue.obj, cue.home, cue.homeQ); DJ.cue[d] = null; DJ.view = null; drawConsole() }) }
  else if (DJ.view != null && DJ.recs && DJ.recs[DJ.view]) { const d = DJ.view, rec = DJ.recs[d], list = rec.tracks || [], per = 6, pages = Math.max(1, Math.ceil(list.length / per)); DJ.vpage = ((DJ.vpage || 0) % pages + pages) % pages;
    T(`💿 ${'AB'[d]}: “${rec.al.t}” ${recFits(rec.al) ? '✓' : '✗'}`, 444, 270, 18, recFits(rec.al) ? '#5bd17a' : '#ffb3a8', 'left', 306, 800);
    if (!rec.tracks) T('Reading the track list…', 36, 330, 24, '#9fd8c4');
    list.slice(DJ.vpage * per, DJ.vpage * per + per).forEach((tr, i) => { const y = 290 + i * 40, req = gigReq(tr); x.fillStyle = i % 2 ? '#14141c' : '#191922'; x.fillRect(24, y, 880, 37);
      T(`${req ? '★ ' : ''}${DJ.vpage * per + i + 1}. ${tr.title}`, 36, y + 27, 22, req ? '#ffd23f' : '#f2efe6', 'left', 700); T('cue ›', 892, y + 27, 20, '#5bd17a', 'right'); conCells.push([24, y, 904, y + 37, () => cueTrack(d, tr)]) });
    btn(916, 290, 84, 118, '▲', '#9fd8c4', () => { DJ.vpage--; drawConsole() }, pages > 1); btn(916, 414, 84, 116, '▼', '#9fd8c4', () => { DJ.vpage++; drawConsole() }, pages > 1);
    btn(24, 532, 200, 30, '⏏ Eject', '#ff9a9a', () => { DJ.recs[d] = null; if (DJ.decks[d] && DJ.decks[d].rec && d !== DJ.live) DJ.decks[d] = null; DJ.view = null; deckDisc(d, null); drawConsole() }) }
  else if ((DJ.src || (CRATE.length ? 'mine' : 'picks')) === 'mine') { const per = 6, list = crateAls(), pages = Math.max(1, Math.ceil(list.length / per)); DJ.page = ((DJ.page % pages) + pages) % pages;
    btn(444, 250, 270, 28, '📦 My crate (' + list.length + ')', '#ffd23f', () => {}); btn(720, 250, 34, 28, '✨', '#3a3a48', () => { DJ.src = 'picks'; DJ.page = 0; drawConsole() });
    if (!list.length) T('Your crate is empty. Drop records into the crate beside the booth.', 36, 330, 22, '#9fd8c4', 'left', 860);
    list.slice(DJ.page * per, DJ.page * per + per).forEach((al, i) => { const y = 290 + i * 40, onDeck = DJ.cue.some(c => c && c.al === al) || (A.playing && A.playing.al === al), fit = recFits(al);
      x.fillStyle = onDeck ? '#1f3326' : i % 2 ? '#14141c' : '#191922'; x.fillRect(24, y, 880, 37);
      T(`${fit ? '✓' : '✗'} ${al.t} — ${al.a}`, 36, y + 27, 22, onDeck ? '#5bd17a' : fit ? '#f2efe6' : '#ffb3a8', 'left', 700); T(onDeck ? 'on a deck' : 'load ›', 892, y + 27, 20, '#5bd17a', 'right'); conCells.push([24, y, 904, y + 37, () => crateLoad(al)]) });
    btn(916, 290, 84, 118, '▲', '#9fd8c4', () => { DJ.page--; drawConsole() }, pages > 1); btn(916, 414, 84, 116, '▼', '#9fd8c4', () => { DJ.page++; drawConsole() }, pages > 1) }
  else { const per = 6, list = DJ.crate, pages = Math.max(1, Math.ceil(list.length / per)); DJ.page = ((DJ.page % pages) + pages) % pages; btn(720, 250, 34, 28, '📦', '#3a3a48', () => { DJ.src = 'mine'; DJ.page = 0; drawConsole() });
    T(`Quick picks ${DJ.page + 1}/${pages} · or grab any record in the shop`, 444, 270, 16, '#9fd8c4', 'left', 270, 700);
    list.slice(DJ.page * per, DJ.page * per + per).forEach((tr, i) => { const y = 290 + i * 40, req = gigReq(tr), played = DJ.played.some(p => p.title === tr.title && p.artist === tr.artist), onDeck = DJ.decks.includes(tr);
      x.fillStyle = onDeck ? '#1f3326' : i % 2 ? '#14141c' : '#191922'; x.fillRect(24, y, 880, 37);
      T(`${req ? '★' : ' '} ${tr.fit ? '✓' : '✗'} ${played ? '↺ ' : ''}${tr.title} — ${tr.artist}`, 36, y + 27, 22, req ? '#ffd23f' : played ? '#777' : tr.fit ? '#f2efe6' : '#ffb3a8', 'left', 640);
      T(tr.fit ? DJ.night.name : tr.g, 892, y + 27, 18, tr.fit ? '#5bd17a' : '#ff8a7a', 'right', 230, 600); conCells.push([24, y, 904, y + 37, () => gigLoad(tr)]) });
    btn(916, 290, 84, 118, '▲', '#9fd8c4', () => { DJ.page--; drawConsole() }, pages > 1); btn(916, 414, 84, 116, '▼', '#9fd8c4', () => { DJ.page++; drawConsole() }, pages > 1) }
  // requests, message and buttons
  if (DJ.msg) T(DJ.msg.text, 24, 586, 20, DJ.msg.col, 'left', 286); else if (DJ.reqs.length) T(`Requests: ${DJ.reqs.map(r => `${r.artist} (${r.c.name})`).join(' · ')}`, 24, 586, 20, '#ffd23f', 'left', 286);
  btn(318, 566, 100, 62, '🎚 ' + mixFxName(), '#9ad1ff', cycleMixFX);
  if (wallReady()) btn(424, 566, 100, 62, '💥 GO!', '#ff3d3d', wallGo); else btn(424, 566, 100, 62, '⚔️ Wall', '#ff9a3d', () => callPit('wall')); btn(530, 566, 100, 62, '🌀 Circle', '#ffd23f', () => callPit('circle'));
  btn(640, 566, 170, 62, DJ.hypeCD > 0 ? `📣 ${Math.ceil(DJ.hypeCD)}s` : '📣 Hype', '#ff7bd5', gigHype, DJ.hypeCD <= 0);
  btn(824, 566, 176, 62, 'End night', '#ff9a9a', () => endShift(true));
  if (booth && booth.userData.console) booth.userData.console.userData.tex.needsUpdate = true;
}
/* the lighting desk (console tab, also on the Work panel): presets, colours, fixtures, speed, brightness, house lights */
const PALHEX = { party: '#ff2fa0', hard: '#ff2020', chill: '#3d6bff', disco: '#ffc23d', uv: '#7a3dff', ice: '#9fe8ff', fire: '#ff7a00', forest: '#3dff6a', mono: '#ffffff', rainbow: 'linear' };
function drawLightsDesk(x, T, btn, X0, Y0, W0) {
  const CL = window.CLUB; if (!CL || !CL.L) return T('Lights warming up…', X0 + 12, Y0 + 40, 24, '#9fd8c4'); const L = CL.L, P = CL.PRESETS, ids = Object.keys(P);
  T(`LIGHTS for ${DJ.night.name} · ${L.preset === 'custom' ? 'custom' : P[L.preset] ? P[L.preset].name : ''} · saved for this genre`, X0, Y0 + 4, 18, '#9fd8c4', 'left', W0);
  ids.forEach((id, i) => { const bw = (W0 - 36) / 5, bx = X0 + (i % 5) * (bw + 9), by = Y0 + 14 + Math.floor(i / 5) * 44; btn(bx, by, bw, 38, P[id].name, L.preset === id ? '#ffd23f' : '#3a3a48', () => { CL.preset(id); drawConsole() }) });
  CL.PALNAMES.forEach((p, i) => { const bx = X0 + i * 62, by = Y0 + 112; x.fillStyle = p === 'rainbow' ? (() => { const g = x.createLinearGradient(bx, 0, bx + 54, 0); ['#f33', '#fd3', '#3f6', '#3cf', '#a3f'].forEach((c, k) => g.addColorStop(k / 4, c)); return g })() : PALHEX[p]; x.fillRect(bx, by, 54, 38);
    if (L.palette === p) { x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(bx - 2, by - 2, 58, 42) } conCells.push([bx, by, bx + 54, by + 38, () => { CL.palette(p); drawConsole() }]) });
  const tog = (k, label, i) => { const bx = X0 + i * 128, by = Y0 + 160, on = !!L[k]; btn(bx, by, 120, 38, `${on ? '●' : '○'} ${label}`, on ? '#5bd17a' : '#3a3a48', () => { CL.set({ [k]: k === 'lasers' ? (L.lasers ? 0 : 2) : on ? 0 : 1 }); drawConsole() }) };
  [['ball', 'Mirror ball'], ['heads', 'Beams'], ['lasers', 'Lasers'], ['floor', 'LED floor'], ['strobe', 'Strobe ⚠']].forEach(([k, l], i) => tog(k, l, i));
  const knob = (k, label, i, lo, hi, st) => { const bx = X0 + i * 244, by = Y0 + 206; T(`${label} ${Math.round(L[k] * 100)}%`, bx, by + 26, 20, '#f2efe6', 'left', 130); btn(bx + 134, by, 46, 38, '−', '#9fd8c4', () => { CL.set({ [k]: Math.max(lo, +(L[k] - st).toFixed(2)) }); drawConsole() }); btn(bx + 186, by, 46, 38, '+', '#9fd8c4', () => { CL.set({ [k]: Math.min(hi, +(L[k] + st).toFixed(2)) }); drawConsole() }) };
  knob('speed', 'Speed', 0, .2, 2.5, .2); knob('bright', 'Bright', 1, .2, 1.6, .15); knob('house', 'Dark', 2, 0, 1, .2);
}
function lightsPanelHTML() {
  const CL = window.CLUB; if (!CL || !CL.L || !DJ || !DJ.on) return ''; const L = CL.L, P = CL.PRESETS;
  return `<h3>📣 Pit calls</h3><div class="row">${wallReady() ? '<button class="b r" data-w="pit:go">💥 GO! (charge)</button>' : '<button class="b y" data-w="pit:wall">⚔️ Wall of death (split)</button>'}<button class="b" data-w="pit:circle">🌀 Circle pit</button><button class="b" data-w="pit:mosh">🤘 Open the pit</button></div>`+`<h3>💡 Lights for ${A.esc(DJ.night.name)}</h3><p class="hint">Saved for this genre. Strobe flashes quickly: leave it off if flashing lights bother you.</p><div class="row" style="flex-wrap:wrap">${Object.keys(P).map(id => `<button class="b${L.preset === id ? ' y' : ''}" data-w="lt:${id}">${A.esc(P[id].name)}</button>`).join('')}</div>
    <div class="row" style="flex-wrap:wrap">${CL.PALNAMES.map(p => `<button class="b${L.palette === p ? ' y' : ''}" data-w="lp:${p}">${p}</button>`).join('')}</div>
    <div class="row" style="flex-wrap:wrap">${[['ball', 'Mirror ball'], ['heads', 'Beams'], ['lasers', 'Lasers'], ['floor', 'LED floor'], ['strobe', 'Strobe ⚠']].map(([k, l]) => `<button class="b${L[k] ? ' y' : ''}" data-w="lf:${k}">${L[k] ? '●' : '○'} ${l}</button>`).join('')}</div>
    <div class="row" style="flex-wrap:wrap">${[['speed', 'Speed', .2], ['bright', 'Brightness', .15], ['house', 'Darkness', .2]].map(([k, l, st]) => `<button class="b" data-w="lk:${k}:-${st}">${l} −</button><button class="b" data-w="lk:${k}:${st}">+ (${Math.round(L[k] * 100)}%)</button>`).join('')}</div>`;
}
/* posters: one inside by the door, one facing the street */
function posterCanvas(g) {
  const n = gigNight(g); return A.canvasTex(512, 720, (x, w, h) => {
    const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1a0633'); gr.addColorStop(1, '#3a0a3a'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { x.strokeStyle = `hsla(${(i * 37) % 360},90%,60%,.35)`; x.lineWidth = 6; x.beginPath(); x.arc(w / 2, 300, 40 + i * 22, 0, Math.PI * 2); x.stroke() }
    x.textAlign = 'center'; x.fillStyle = '#19e5d5'; x.font = '900 30px Archivo,sans-serif'; x.fillText('SCROBBLE RECORDS PRESENTS', w / 2, 60, w - 40);
    x.font = '130px serif'; x.fillText(n.ico, w / 2, 330);
    x.fillStyle = '#ffd23f'; x.font = '62px "Permanent Marker",cursive'; const words = n.name.toUpperCase().split(' '); let ln = '', ly = 430; const lines = [];
    words.forEach(wd => { const tt = ln ? ln + ' ' + wd : wd; if (x.measureText(tt).width > w - 50 && ln) { lines.push(ln); ln = wd } else ln = tt }); lines.push(ln); lines.slice(0, 3).forEach((l, i) => x.fillText(l, w / 2, ly + i * 64, w - 30));
    x.fillStyle = '#ff7bd5'; x.font = '900 40px Archivo,sans-serif'; x.fillText(`with ${djName()}`, w / 2, 470 + lines.length * 64 - 30, w - 40);
    x.fillStyle = '#fff'; x.font = '900 36px Archivo,sans-serif'; x.fillText(`${gigDate(g).toUpperCase()} · 8PM`, w / 2, 640, w - 40); x.font = '700 24px Archivo,sans-serif'; x.fillStyle = '#c9b8ff'; x.fillText('£1.50 on the door · requests welcome', w / 2, 684, w - 40) });
}
function drawGigPosters() {
  if (!A || !THREE) return; posters.forEach(m => { A.scene.remove(m); m.material.map && m.material.map.dispose() }); posters = [];
  const g = C.gig; if (!g || g.promo === 0) return; const tex = posterCanvas(g), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .7 });
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(.6, .84), mat); inside.position.set(2.4, 1.55, -.035); inside.rotation.y = Math.PI; A.scene.add(inside);
  const out = new THREE.Mesh(new THREE.PlaneGeometry(.6, .84), mat); out.position.set(2.4, 1.55, .035); A.scene.add(out); posters.push(inside, out);
  if (g.promo >= 2) { const s = new THREE.Mesh(new THREE.PlaneGeometry(.45, .63), mat); s.position.set(-5.94, 1.6, -1.6); s.rotation.y = Math.PI / 2; A.scene.add(s); posters.push(s) }
}
function drawDJBoard(x, chalk, W, H) {
  if (boardMode === 'playlists') { chalk('PICK A PLAYLIST', W / 2, 70, 48, '#ff7bd5', 'center');
    if (!djLists) { chalk('Loading your Spotify playlists…', W / 2, 200, 30, '#f2efe6', 'center'); A.SP.playlists().then(l => { djLists = l; drawBoard() }).catch(() => { djLists = []; drawBoard() }) }
    else if (!djLists.length) chalk('No playlists found. Reconnect Spotify (the DJ needs permission to read them).', W / 2, 200, 24, '#f2efe6', 'center');
    else djLists.slice(0, 8).forEach((pl, i) => { const y = 110 + i * 54; chalk(`🟢 ${pl.name}`, 64, y + 36, 30, '#f2efe6', 'left', 700); chalk(`${pl.n} tracks ›`, W - 64, y + 36, 24, '#9fd8c4', 'right'); boardRows.push([y, y + 52, () => hostNight(nightList().find(n => n.spotify), pl)]) });
    chalk('‹ Back', 120, 610, 32, '#ffd23f', 'center'); boardRows.push([575, 640, () => { boardMode = 'dj'; djLists = null; drawBoard() }]); return }
  if (boardMode === 'promo' && gigPick) { const n = gigPick; chalk(`🎤 ${n.ico} ${n.name}`, W / 2, 66, 46, '#ff7bd5', 'center'); chalk(`with ${djName()} · how hard do you want to promote it?`, W / 2, 106, 24, '#9fd8c4', 'center');
    PROMOS.forEach((p, i) => { const y = 130 + i * 102, cost = A.QS && A.QS.free ? 0 : p.cost; x.strokeStyle = 'rgba(242,239,230,.35)'; x.lineWidth = 3; x.strokeRect(40, y, W - 80, 94);
      chalk(`${p.ico} ${p.name}`, 64, y + 42, 34, '#f2efe6', 'left', 640); chalk(`${p.when} · ~${gigCrowd({ id: n.id, hype: 0 }, i)} people expected`, 64, y + 78, 22, '#9fd8c4', 'left', 640);
      chalk(cost ? money(cost) : 'free', W - 64, y + 58, 34, '#ffd23f', 'right'); boardRows.push([y, y + 94, () => bookGig(n, i)]) });
    chalk('‹ Back', 120, 610, 32, '#ffd23f', 'center'); boardRows.push([575, 640, () => { boardMode = 'gig'; drawBoard() }]); return }
  if (boardMode === 'gig') { const list = nightList().filter(n => !n.spotify && !n.band), per = 7, pages = Math.ceil(list.length / per); gigPage = ((gigPage % pages) + pages) % pages;
    chalk('🎤 BE THE DJ', W / 2, 62, 50, '#ff7bd5', 'center'); chalk('Pick the night you’ll play. You play it yourself: keep it on-genre and keep the floor full.', W / 2, 100, 22, '#9fd8c4', 'center');
    list.slice(gigPage * per, gigPage * per + per).forEach((n, i) => { const y = 116 + i * 62, own = ownFor(n).length; x.strokeStyle = 'rgba(242,239,230,.3)'; x.lineWidth = 2; x.strokeRect(40, y + 2, W - 80, 58);
      chalk(`${n.ico} ${n.name}`, 60, y + 42, 32, '#f2efe6', 'left', 620); chalk(n.fav ? 'your top records ›' : `${own} of your records fit ›`, W - 60, y + 42, 22, own ? '#ffd23f' : '#9fd8c4', 'right'); boardRows.push([y + 2, y + 60, () => { gigPick = n; boardMode = 'promo'; drawBoard() }]) });
    chalk('‹ DJ nights', 130, 610, 30, '#ffd23f', 'center'); boardRows.push([578, 640, () => { boardMode = 'dj'; drawBoard() }]);
    chalk(`page ${gigPage + 1}/${pages}  ›`, W - 130, 610, 30, '#ffd23f', 'center'); boardRows.push([578, 640, () => { gigPage++; drawBoard() }]); return }
  const list = nightList(), per = 6, pages = Math.ceil(list.length / per); djPage = ((djPage % pages) + pages) % pages; const cost = nightCost();
  chalk('🎧 DJ NIGHTS', W / 2, 58, 48, '#ff7bd5', 'center');
  chalk(`${djHire().name}: ${cost + djHire().fee ? money(cost + djHire().fee) : 'free (free play)'}${staffCost() ? ` + staff ${money(staffCost())}` : ''} · £1.50 a head on the door · bar takings · busier for 3 days`, W / 2, 94, 22, '#9fd8c4', 'center');
  x.strokeStyle = '#ff7bd5'; x.lineWidth = 3; x.strokeRect(40, 108, W - 80, 54);
  if (C.gig) { chalk(`🎤 Your night: ${C.gig.name}, ${gigWhen(C.gig)} 8pm`, 60, 146, 28, '#ff7bd5', 'left', 700); chalk(C.gig.day === C.cal.day ? 'START ›' : 'cancel ✕', W - 60, 146, 26, '#ffd23f', 'right'); boardRows.push([108, 162, () => C.gig.day === C.cal.day ? startGig() : cancelGig()]) }
  else { chalk('🎤 Be the DJ yourself: pick a genre, advertise it, play it', 60, 146, 28, '#ff7bd5', 'left', 780); chalk('›', W - 60, 146, 30, '#ffd23f', 'right'); boardRows.push([108, 162, () => { boardMode = 'gig'; gigPage = 0; drawBoard() }]) }
  const fs = srcFull(), songs = fs ? (C.djFull !== false ? `Full songs on ${srcName(fs)} (tap for 30-second previews)` : `30-second previews (tap for full songs on ${srcName(fs)})`) : 'Songs: 30-second previews · set up Spotify or YouTube in Music for full songs';
  chalk(songs, W / 2, 186, 20, fs ? '#ffd23f' : '#8a8a80', 'center'); if (fs) boardRows.push([168, 198, () => { C.djFull = C.djFull === false; save(); drawBoard() }]);
  { const ch = djChoice(); chalk(`🎧 Resident DJ: ${ch ? ch.name : 'a different one every night'}   ‹ change ›`, W / 2, 212, 20, '#ff7bd5', 'center'); boardRows.push([199, 220, () => cycleDJ(1)]) }
  list.slice(djPage * per, djPage * per + per).forEach((n, i) => { const y = 222 + i * 57, own = n.spotify ? null : ownFor(n).length;
    x.strokeStyle = 'rgba(242,239,230,.3)'; x.lineWidth = 2; x.strokeRect(40, y + 2, W - 80, 54); chalk(`${n.ico} ${n.name}`, 60, y + 40, 30, '#f2efe6', 'left', 620);
    chalk(n.spotify ? 'your playlists ›' : n.fav ? 'your top records ›' : `${own} of your records fit ›`, W - 60, y + 40, 22, own ? '#ffd23f' : '#9fd8c4', 'right'); boardRows.push([y + 2, y + 56, () => hostNight(n)]) });
  chalk('‹ Rota', 110, 610, 30, '#ffd23f', 'center'); boardRows.push([578, 640, () => { boardMode = 'rota'; drawBoard() }]);
  chalk(`page ${djPage + 1}/${pages}  ›`, W - 130, 610, 30, '#ffd23f', 'center'); boardRows.push([578, 640, () => { djPage++; drawBoard() }]);
}

/* ---------------------------------------------------------------
   EXTRA JOBS & TOYS: dust, stamp, tip jar, till drawer, mystery crate, misfiles, price tags,
   orders, selling off the deck, floating feedback, milestones
   --------------------------------------------------------------- */
const DUSTY = new Set(), CLEANED = new Set(), STAMPED = new Set(), MYST = new Set(), MIS = [], COINS = [], FLOATS = [];
const SIGS = ['The legend returns!', 'Guess who’s back, back again!', 'My favourite shop in Cheshire!', 'Don’t tell the shop in Crewe I’m here.', 'Put the kettle on, I’m staying a while!'];
const TAGS = [null, 'bargain', 'collector', 'fav'], TAGN = { bargain: 'Bargain bin price', collector: 'Collector’s press', fav: 'Staff favourite' };
const lastCopy = al => !al.single && al.n <= 3;
let dustT = null, jar = null, drawer = null, drawerT = 0, stampObj = null;
function dustTex() { if (dustT) return dustT; dustT = A.canvasTex(256, 256, (x, w, h) => { x.fillStyle = 'rgba(170,160,140,.55)'; x.fillRect(0, 0, w, h); for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${200 + Math.random() * 40},${190 + Math.random() * 40},170,${Math.random() * .6})`; x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3) } }); return dustT }
function floatText(c, txt, col = '#fff') { const t = A.canvasTex(512, 128, (x, w, h) => { x.font = '64px "Archivo Black",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = 'rgba(0,0,0,.7)'; x.strokeText(txt, w / 2, h / 2); x.fillStyle = col; x.fillText(txt, w / 2, h / 2) });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.scale.set(.5, .125, 1); sp.position.copy(pos(c)).add(new THREE.Vector3(0, .45, 0)); sp.renderOrder = 20; A.scene.add(sp); FLOATS.push({ sp, t: 0 }) }
function coinsToJar(tip) { if (!jar) return; const n = Math.max(1, Math.min(6, Math.round(tip))); for (let k = 0; k < n; k++) setTimeout(() => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .003, 14), new THREE.MeshStandardMaterial({ color: k % 3 ? 0xd9b44a : 0xc0c0c8, metalness: .9, roughness: .3 }));
  m.position.copy(jar.position).add(new THREE.Vector3((Math.random() - .5) * .03, .35, (Math.random() - .5) * .03)); m.rotation.set(Math.random() * 3, 0, Math.random() * 3); A.scene.add(m); COINS.push({ m, v: 0, floor: jar.position.y + .01 + Math.min(.13, jar.userData.n * .0025) }); jar.userData.n++ }, k * 110) }
function jarReset() { if (!jar) return; COINS.forEach(c => A.scene.remove(c.m)); COINS.length = 0; A.scene.children.filter(o => o.userData.coin).forEach(o => A.scene.remove(o)); jar.userData.n = 0 }
function openDrawer() { drawerT = 1.3 }
function stampHeld(h) { if (!h.held) return A.toast('Hold a record and tap the stamp: customers love a stamped sleeve (+5% tip)');
  if (h.held.kind !== 'sleeve') return A.toast('Stamp the sleeve, not the vinyl'); const al = h.held.al; if (STAMPED.has(al.key)) return A.toast('Already stamped!');
  STAMPED.add(al.key); const t = A.canvasTex(128, 128, (x, w) => { x.strokeStyle = '#d0141b'; x.fillStyle = '#d0141b'; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 54, 0, 6.3); x.stroke(); x.font = '34px "Archivo Black",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SOLD', 64, 58); x.font = '16px Archivo,sans-serif'; x.fillText('SCROBBLE', 64, 88) });
  const d = new THREE.Mesh(new THREE.PlaneGeometry(.1, .1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); d.position.set(.08, -.08, .0065); d.rotation.z = .35; h.held.obj.add(d);
  snd('needle', { rate: .45, vol: .8 }); A.buzz(h, .9, 70); if (stampObj) { stampObj.position.y -= .03; setTimeout(() => stampObj.position.y += .03, 160) } A.toast(`Stamped “${al.t}”. Customers tip 5% more for a stamped sleeve.`) }
function cleanHeld(h) { if (!h.held || !DUSTY.has(h.held.al.key)) return; const al = h.held.al; DUSTY.delete(al.key); CLEANED.add(al.key);
  const d = h.held.obj.userData.dustM; if (d) { d.parent && d.parent.remove(d); h.held.obj.userData.dustM = null } C.tidied++; addCash(.15); addXP(1); goalHit('dust'); snd('sleeve', { vol: .6, rate: 1.4 }); A.buzz(h, .5, 60); A.toast('Dusted off: it gleams! +£0.15, and customers tip 10% more for a clean record.') }
function tagHeld(h) { if (!h.held) return; const al = h.held.al, cur = C.tags[al.key] || null, nx = TAGS[(TAGS.indexOf(cur) + 1) % TAGS.length];
  if (nx) C.tags[al.key] = nx; else delete C.tags[al.key]; save(); snd('blip', { vol: .5, rate: 1.6 });
  A.toast(nx === 'bargain' ? `“${al.t}”: bargain price. Half commission, but customers take it as a near miss.` : nx === 'collector' ? `“${al.t}”: collector's press. 2.5× commission, but "nearly right" won't cut it.` : nx === 'fav' ? `“${al.t}”: staff favourite sticker. +10% tip.` : `Price tag removed from “${al.t}”`) }
function orderIn(c) { if (!c || c.ordered) return; c.ordered = true; C.orders.push({ key: c.req.answer.key, name: c.name, kind: c.kind.k, look: c.look }); save(); addCash(2); SH.comm += 2; coinsToJar(2); snd('till', { at: TILLP(), vol: .6 });
  talk(c, 'Brilliant, I’ll pop back for it next shift. Here’s a couple of quid deposit.', 3); finishCustomer(c, .8, 2, 'ordered'); c.state = 'paid'; setTimeout(() => leave(c), 1800); hud() }
function sellPlaying(c) { const np = A.playing; if (!np || !c || c.state !== 'wait') return; const al = np.al; const [sc, why] = c.req.accept(al); if (sc <= 0) return talk(c, 'Hmm, actually, not that one.', 2); A.stop(); settle(c, al, sc, why, 'deck'); goalHit('genre') }
function addMisfile() { if (MIS.length >= 2) return; const cs = A.crates.filter(c => c.list && c.list.length > 2 && c.front); if (!cs.length) return; const c = pick(cs); c.front.updateMatrixWorld();
  const p = c.front.getWorldPosition(new THREE.Vector3()), stray = pick(A.ALL.filter(a => !a.single)), m = new THREE.Group(); m.position.copy(p).add(new THREE.Vector3(0, .24, 0));
  const tab = new THREE.Mesh(new THREE.BoxGeometry(.12, .09, .012), new THREE.MeshBasicMaterial({ color: 0xff2d3d })); m.add(tab);
  const t = A.canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#ff2d3d'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '34px "Archivo Black",sans-serif'; x.textAlign = 'center'; x.fillText('MISFILED!', w / 2, 46) });
  const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true })); lab.scale.set(.32, .08, 1); lab.position.y = .1; m.add(lab);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(.4, .4, .3), new THREE.MeshBasicMaterial({ visible: false })); hit.userData = { type: 'misfile', m, stray }; m.add(hit); A.pickables.push(hit); m.userData.hit = hit; A.scene.add(m); MIS.push(m) }
function refile(hit) { const m = hit.userData.m, i = MIS.indexOf(m); if (i < 0) return; MIS.splice(i, 1); A.scene.remove(m); const k = A.pickables.indexOf(hit); if (k >= 0) A.pickables.splice(k, 1);
  addCash(.2); addXP(1); goalHit('refile'); snd('flip', { vol: .7 }); A.toast(`Re-filed a stray ${hit.userData.stray.a} record that was in the wrong crate. +£0.20`) }
/* people walking past the shop window (silhouettes on the glass); some stop to look, some come in */
const PEDS = [], PEDTEX = [];
function pedTex(v, f) { return A.canvasTex(128, 400, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#6b5f7a'); gr.addColorStop(.5, '#3d3550'); gr.addColorStop(1, '#22202e'); x.fillStyle = gr; x.shadowColor = 'rgba(255,190,120,.55)'; x.shadowBlur = 10; const cx = w / 2;
  x.beginPath(); x.arc(cx, 48, 22, 0, 6.3); x.fill(); x.beginPath(); x.moveTo(cx - 30, 80); x.lineTo(cx + 30, 80); x.lineTo(cx + 34 + (v === 2 ? 10 : 0), 230); x.lineTo(cx - 34 - (v === 2 ? 10 : 0), 230); x.fill();
  const lg = f ? 18 : 4; x.fillRect(cx - 18 - lg / 2, 228, 14, 160); x.fillRect(cx + 4 + lg / 2, 228, 14, 160);
  if (v === 1) { x.beginPath(); x.arc(cx + 8, 20, 62, Math.PI, 0); x.fill(); x.fillRect(cx + 6, 20, 4, 80) } // umbrella
  if (v === 3) { x.fillRect(cx + 26, 120, 26, 34) } // shopping bag
  if (v === 4) { x.fillRect(cx - 30, 24, 60, 10); x.fillRect(cx - 18, 4, 36, 24) } }) } // hat
function addPed(opts = {}) { if (PEDS.length >= 4) return; if (!PEDTEX.length) for (let v = 0; v < 5; v++) PEDTEX.push([pedTex(v, 0), pedTex(v, 1)]);
  const v = SH && SH.def.rain && Math.random() < .6 ? 1 : Math.floor(Math.random() * 5), dir = Math.random() < .5 ? 1 : -1, ht = 1.55 + Math.random() * .3;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ht * .32, ht), new THREE.MeshBasicMaterial({ map: PEDTEX[v][0], transparent: true, opacity: 0, depthWrite: false })); m.rotation.y = Math.PI; m.scale.x = -dir;
  m.position.set(-1.35 * dir, ht / 2, -.016); A.scene.add(m); PEDS.push({ m, v, dir, sp: .9 + Math.random() * .5, t: 0, stop: opts.toDoor ? null : Math.random() < .25 ? -.6 + Math.random() * 1.2 : null, wait: 0, toDoor: !!opts.toDoor, frame: 0 }) }
let pedT = 2;
function pedsTick(dt) {
  pedT -= dt; if (pedT <= 0) { pedT = (SH ? 3 : 6) + Math.random() * (SH ? 7 : 12); if (A.areaOf(A.dolly.position.x) === 'shop') addPed() }
  if (SH && !SH.arriving && SH.next < 2.4 && SH.next > 0 && SH.spawned < SH.plan.length && SH.queue.length < SH.cap && !SH.plan[SH.spawned].rush) { SH.arriving = true; addPed({ toDoor: true }) }
  for (let i = PEDS.length - 1; i >= 0; i--) { const p = PEDS[i], m = p.m; p.t += dt;
    if (p.stop != null && Math.abs(m.position.x - p.stop) < .05 && p.wait < 2.2) { p.wait += dt; if (p.wait >= 2.2) p.stop = null } // having a look in the window
    else { const tx = p.toDoor ? 0 : null; m.position.x += p.dir * p.sp * dt * (p.toDoor && Math.abs(m.position.x) < .3 ? .5 : 1); p.frame += dt * p.sp * 3.2; m.material.map = PEDTEX[p.v][Math.floor(p.frame) % 2]; m.position.y = m.geometry.parameters.height / 2 + Math.abs(Math.sin(p.frame * Math.PI)) * .015 }
    const edge = 1.35 - Math.abs(m.position.x); let op = Math.max(0, Math.min(1, edge / .3)) * .9;
    if (p.toDoor && p.dir * m.position.x >= 0) { op *= Math.max(0, 1 - p.dir * m.position.x / .35); if (p.dir * m.position.x > .35) op = 0 }
    m.material.opacity = op; if (Math.abs(m.position.x) > 1.4 || (p.toDoor && p.dir * m.position.x > .36)) { A.scene.remove(m); PEDS.splice(i, 1) } }
}
const NPCS = [];
const NPC_DEFS = [
  { name: 'Dave', kind: 1, label: 'crate digger', at: [0.2, -7.55], spec: 'gem', intro: 'Alright? Dave. I’ve been digging here since the 80s. Ask me about hidden gems in your own collection.' },
  { name: 'Priya', kind: 5, label: 'DJ', at: [7.9, -4.1], spec: 'rec', intro: 'Hey! Priya, I DJ at the Bowling Green. Want a recommendation? I know your taste better than you do.' },
  { name: 'Marge', kind: 7, label: 'retired music teacher', at: [4.4, -6.85], spec: 'old', intro: 'Hello love. Marge. I remember everything you used to play. Shall I remind you of some old flames?' },
];
function npcPick(kind) {
  const albums = A.ALL.filter(a => !a.single), arts = (A.D.arts || []).slice(0, 40).map(a => a[0]), seen = NPC_SEEN;
  const fresh = l => { const f = l.filter(a => !seen.has(a.key)); return f.length ? f : l };
  if (kind === 'gem') { const l = fresh(albums.filter(a => arts.includes(a.a) && a.n >= 1 && a.n <= 6)); if (!l.length) return npcPick('rec'); const al = pick(l); return [al, `You love ${al.a}, but you’ve only played “${al.t}” ${al.n} time${al.n === 1 ? '' : 's'}. Proper hidden gem, that one.`] }
  if (kind === 'rec') { const gm = new Map(); A.ALB.slice(0, 60).forEach(a => { const g = A.genreOf(a); if (g && g !== 'Everything else') gm.set(g, (gm.get(g) || 0) + 1) }); const g = [...gm].sort((p, q) => q[1] - p[1]).slice(0, 4).map(x => x[0]);
    const gg = g.length ? pick(g) : null, l = fresh(albums.filter(a => (!gg || A.genreOf(a) === gg) && a.n >= 2 && a.n <= 40 && !arts.slice(0, 15).includes(a.a))); if (!l.length) return npcPick('gem'); const al = pick(l);
    return [al, `${gg ? `You’re clearly into ${gg}. ` : ''}Try “${al.t}” by ${al.a}. You’ve barely touched it, and it’s right up your street.`] }
  if (kind === 'old') { const maxY = Math.max(...Object.keys(A.D.years || { 0: 1 }).map(Number)); const old = (A.D.arts || []).slice(0, 80).filter(a => a[4] && a[4] <= maxY - 3).map(a => a[0]);
    const l = fresh(A.ALB.filter(a => old.includes(a.a))); if (!l.length) return npcPick('deep'); const al = pick(l.slice(0, 20)), ar = (A.D.arts || []).find(x => x[0] === al.a);
    return [al, `Remember ${al.a}? You haven’t really played them since ${ar ? ar[4] : 'years ago'}. Give “${al.t}” another spin, for old times’ sake.`] }
  if (kind === 'deep') { const l = fresh(A.ALB.slice(0, 40).filter(a => a.songs && a.songs.length > 3)); if (!l.length) return npcPick('gem'); const al = pick(l), sg = al.songs.slice().sort((p, q) => p[1] - q[1])[0];
    return [al, `On “${al.t}”, you’ve only played “${sg[0]}” ${sg[1]} time${sg[1] === 1 ? '' : 's'}. That’s the deep cut. Go and find it.`] }
}
const NPC_SEEN = new Set();
function npcSay(c, kind) { const r = npcPick(kind); if (!r) return; const [al, line] = r; NPC_SEEN.add(al.key); c.npc.last = al; talk(c, line, 7); snd('blip', { obj: c.g, vol: .3 }); A.ui && A.ui() }
function npcOptions(c) { const o = []; if (c.npc.last) o.push(['📍 Show me', () => { A.pointAt(c.npc.last, false); talk(c, 'There, the green arrow. Go on!', 2.5) }]);
  o.push([c.npc.spec === 'gem' ? 'Hidden gem' : c.npc.spec === 'rec' ? 'Recommend me' : 'Old flame', () => npcSay(c, c.npc.spec)], ['Deep cut', () => npcSay(c, 'deep')], [c.npc.spec === 'rec' ? 'Hidden gem' : 'Recommend me', () => npcSay(c, c.npc.spec === 'rec' ? 'gem' : 'rec')]); return o }
function spawnNPCs() { if (SH || NPCS.length || !A.D || !A.ALL) return;
  NPC_DEFS.forEach(d => { const kind = { ...KINDS[d.kind], k: d.label }, c = makeCustomer(newLook(KINDS[d.kind]), kind, d.name, { npc: { ...d, vibe: Math.random() < .7 ? 2 : 1, last: null }, slot: -1 });
    c.state = 'npc'; c.req = { type: 'npc', text: d.intro, short: d.label, accept: () => [0, ''] }; c.g.position.set(d.at[0], 0, d.at[1]); c.path = []; c.bubble.visible = false; NPCS.push(c) }) }
function clearNPCs() { NPCS.forEach(c => { c.state = 'leaving'; c.path = [new THREE.Vector3(DOOR[0], 0, DOOR[1])] }); NPCS.length = 0 }
function npcTick() {
  if (SH) { if (NPCS.length) clearNPCs(); return } if (!NPCS.length) { spawnNPCs(); return }
  NPCS.forEach(c => { const d = Math.hypot(camP.x - c.g.position.x, camP.z - c.g.position.z), near = d < 3.6; if (near !== c.npcNear) { c.npcNear = near; drawBubble(c); A.ui && A.ui() } c.bubble.visible = near || !!c.say }) }
function extrasTick(dt) {
  npcTick();
  pedsTick(dt);
  if (SPK.length) { const on = !!A.playing && A.areaOf(A.dolly.position.x) !== 'home'; SPK.forEach(({ g }) => { const k = on ? 1 + Math.max(0, Math.sin(performance.now() / 74)) * .12 : 1; g.userData.cones.forEach(c => c.scale.setScalar(k)) }) }
  for (let i = FLOATS.length - 1; i >= 0; i--) { const f = FLOATS[i]; f.t += dt; f.sp.position.y += dt * .25; f.sp.material.opacity = Math.max(0, 1 - f.t / 1.6); if (f.t > 1.6) { A.scene.remove(f.sp); if (f.sp.material.map) f.sp.material.map.dispose(); f.sp.material.dispose(); FLOATS.splice(i, 1) } }
  for (let i = COINS.length - 1; i >= 0; i--) { const c = COINS[i]; c.v += 9.8 * dt; c.m.position.y -= c.v * dt; if (c.m.position.y <= c.floor) { c.m.position.y = c.floor; c.m.rotation.set(0, Math.random() * 3, 0); c.m.userData.coin = true; snd('coin', { at: c.m.position, vol: .22, rate: 1.2 + Math.random() * .4 }); COINS.splice(i, 1) } }
  if (drawer) { drawerT -= dt; const tz = drawerT > 0 ? drawer.userData.z0 + .16 : drawer.userData.z0; drawer.position.z += (tz - drawer.position.z) * Math.min(1, dt * 10) }
  // dusty records in your hands: rub with the other hand (VR), or Wipe (desktop)
  A.hands.forEach(h => { const H = h.held; h._pp = h._pp || new THREE.Vector3(); const hp = h.anchor.getWorldPosition(new THREE.Vector3()); h._v = dt > 0 ? hp.distanceTo(h._pp) / dt : 0; h._pp.copy(hp);
    if (!H || !DUSTY.has(H.al.key)) return;
    if (!H.obj.userData.dustM && H.kind === 'sleeve') { const d = new THREE.Mesh(new THREE.PlaneGeometry(.31, .31), new THREE.MeshBasicMaterial({ map: dustTex(), transparent: true, depthWrite: false })); d.position.z = .0062; H.obj.add(d); H.obj.userData.dustM = d }
    const o = A.hands.find(x => x !== h && x.src && x.anchor); if (!o || !h.src) return; const op = o.anchor.getWorldPosition(new THREE.Vector3());
    if (op.distanceTo(hp) < .24 && o._v > .35) { H.dust = (H.dust || 0) + dt; if (H.obj.userData.dustM) H.obj.userData.dustM.material.opacity = Math.max(0, 1 - H.dust / 1.1); if (Math.random() < .2) A.buzz(o, .25, 12); if (H.dust >= 1.1) cleanHeld(h) } });
}
const ALLTYPES = ['album', 'artist', 'song', 'genre', 'like', 'single', 'deep', 'vague', 'regular', 'hum', 'fav', 'celeb', 'pick', 'collector', 'mystery', 'mixtape', 'collect'];
export const MILESTONES = [
  ['Serve every kind of request', () => [ALLTYPES.filter(t => C.types.includes(t)).length, ALLTYPES.length]],
  ['Serve 100 customers', () => [C.served, 100]], ['Make 5 VIP regulars', () => [C.vips, 5]], ['Own 25 records', () => [C.owned.length, 25]],
  ['Spin every record on your bedroom wall', () => [C.owned.filter(k => C.spun.includes(k)).length, Math.max(1, C.owned.length)]],
  ['Collect 3 signed records', () => [C.signed.length, 3]], ['Stop 5 shoplifters', () => [C.caught, 5]], ['Install every shop upgrade', () => [SHOP_UPS.filter(u => has(u.id)).length, SHOP_UPS.length]],
  ['Become a Nantwich Institution', () => [repTier(), 3]], ['Work a full week (7 shifts)', () => [C.shifts, 7]],
];
export function hallOfFame() { return { best: C.best, rank: RANKS[rank()][1], rep: REPS[repTier()][1], vips: C.regulars.filter(r => r.stage >= 2).map(r => r.name), signed: C.signed.map(k => (A.byKey.get(k) || {}).t).filter(Boolean), done: MILESTONES.filter(([, f]) => { const [a, b] = f(); return a >= b }).map(([t]) => t), served: C.served, shifts: C.shifts } }

/* ---------------------------------------------------------------
   STAFF BOX: buy records to take home (staff discount)
   --------------------------------------------------------------- */
export function priceOf(al) { const d = C.xp >= 600 ? .8 : 1; return Math.round(basePrice(al) * d * 100) / 100 }
function basePrice(al) { if (A.isBargain && A.isBargain(al)) return 2.99; if (al.single) return 5.99; let h = 0; for (const ch of al.key) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 15.99 + (h % 12) + (al.n > 300 ? 5 : 0) + (al.n > 1000 ? 5 : 0) }
let boxPos = null, bellObj = null, mark = null, picksSlots = [], upsBoard = null, upsRows = [], props = {};
const RETURNS = [], RET_SPOTS = [[-4.95, -1.72, .3], [-4.45, -1.78, -.4], [-4.35, -2.3, .1]];
function addReturn() { if (RETURNS.length >= 3) return; const free = RET_SPOTS.filter(([x, z]) => !RETURNS.some(r => Math.abs(r.position.x - x) < .1 && Math.abs(r.position.z - z) < .1)); if (!free.length) return;
  const al = pick(A.ALB.filter(a => !A.isOut(a.key))); if (!al) return; const [x, z, rz] = pick(free), e = A.M.edge;
  const m = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, .008), [e, e, e, e, new THREE.MeshBasicMaterial({ map: A.tex(al) }), e]); A.wantCover(al);
  m.position.set(x, 1.035, z); m.rotation.set(-Math.PI / 2, 0, rz); m.userData = { type: 'record', album: al, ret: true }; A.scene.add(m); A.pickables.push(m); A.EXT.slots.push(m); RETURNS.push(m);
  if (Math.random() < .45) { DUSTY.add(al.key); const d = new THREE.Mesh(new THREE.PlaneGeometry(.3, .3), new THREE.MeshBasicMaterial({ map: dustTex(), transparent: true, depthWrite: false })); d.position.z = .0045; m.add(d) } }
function setPick(h) { if (!h.held) return drawPicks(), A.toast(C.picks.length ? 'Staff Picks: ' + C.picks.map(k => (A.byKey.get(k) || {}).t).join(' · ') + '. Hold a record and tap to swap one in.' : 'Hold a record and tap the stand to make it a Staff Pick'); const al = h.held.al;
  const i = C.picks.indexOf(al.key); if (i >= 0) { C.picks.splice(i, 1); A.toast(`Took “${al.t}” off the Staff Picks`) } else { C.picks.push(al.key); if (C.picks.length > 3) C.picks.shift(); A.toast(`“${al.t}” is a Staff Pick. Customers who like it tip more, and some will ask for it.`) }
  save(); A.putBack(h); drawPicks(); snd('flip', { vol: .6 }) }
function drawPicks() { picksSlots.forEach((m, i) => { const al = A.byKey.get(C.picks[i]); m.visible = !!al; if (al) { m.material.map = A.tex(al); m.material.needsUpdate = true; A.wantCover(al) } }) }
function drawUps() { if (!upsBoard) return; const x = upsBoard.c.getContext('2d'), W = 1024, H = 768; upsRows = [];
  const art = BOARD_IMG['board-upgrades'], top0 = art ? 168 : 112;
  if (art) { // gold-leaf header band at its own shape, then the plain paint below stretched to fill the 4:3 board
    const iw = art.naturalWidth, ih = art.naturalHeight, band = ih * .26, bh = band * W / iw; x.drawImage(art, 0, 0, iw, band, 0, 0, W, bh); x.drawImage(art, 0, band, iw, ih - band, 0, bh, W, H - bh) }
  else { x.fillStyle = '#20302a'; x.fillRect(0, 0, W, H); x.fillStyle = '#ffd23f'; x.font = '56px "Permanent Marker",cursive'; x.textAlign = 'center'; x.fillText('SHOP UPGRADES', W / 2, 70) }
  x.textAlign = 'center'; x.fillStyle = '#9fd8c4'; x.font = '28px "Permanent Marker",cursive'; x.fillText(`${REPS[repTier()][1]} · ${C.served} served · wallet ${money(C.cash)}`, W / 2, top0);
  // two columns: there are too many upgrades for one list now
  const cols = SHOP_UPS.length > 9 ? 2 : 1, per = Math.ceil(SHOP_UPS.length / cols), rh = Math.floor((art ? 572 : 616) / per), cw = (W - 60 - (cols - 1) * 16) / cols;
  SHOP_UPS.forEach((u, i) => { const col = Math.floor(i / per), y = top0 + 24 + (i % per) * rh, x0 = 30 + col * (cw + 16), own2 = has(u.id), lock = u.rep && repTier() < u.rep; x.strokeStyle = 'rgba(242,239,230,.35)'; x.lineWidth = 2; x.strokeRect(x0, y, cw, rh - 6);
    x.textAlign = 'left'; x.fillStyle = own2 ? '#5bd17a' : lock ? '#888' : '#f2efe6'; x.font = `${cols > 1 ? 24 : rh < 70 ? 28 : 34}px "Permanent Marker",cursive`; x.fillText(u.name, x0 + 12, y + rh * .42, cw * .6);
    x.fillStyle = '#c9c4b5'; x.font = `${cols > 1 ? 13 : rh < 70 ? 16 : 20}px Archivo,sans-serif`; x.fillText(u.desc, x0 + 12, y + rh * .8, cw - 24);
    x.textAlign = 'right'; x.fillStyle = own2 ? '#5bd17a' : '#ffd23f'; x.font = `${cols > 1 ? 22 : 32}px "Permanent Marker",cursive`; x.fillText(own2 ? 'INSTALLED' : lock ? `🔒 ${REPS[u.rep][1]}` : u.req && !has(u.req) ? '🔒 needs the one before' : money(u.price), x0 + cw - 12, y + rh * .42, cw * .38);
    upsRows.push([y, y + rh - 6, () => buyUpgrade(u.id), x0, x0 + cw]) });
  upsBoard.t.needsUpdate = true }
const SPK_AT = { spk1: [[-2.0, 2.45, -.16, 0], [2.0, 2.45, -.16, 0]], spk2: [[-3.4, 2.55, -8.85, Math.PI], [3.4, 2.55, -8.85, Math.PI]], spk3: [[-10.5, 2.6, -13.85, Math.PI], [-17.5, 2.6, -13.85, Math.PI], [-14, 2.6, 3.85, 0]] }, SPK = [];
function buildSpeakers() { Object.entries(SPK_AT).forEach(([id, list]) => { if (!has(id) || props[id]) return; props[id] = true;
  list.forEach(([x, y, z, ry]) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry + Math.PI; A.scene.add(g); A.box(.28, .42, .22, A.M.black, 0, 0, 0, g); A.box(.04, .04, .14, A.M.metal, 0, .1, -.16, g);
    [[.08, .07], [-.08, .1]].forEach(([yy, r]) => { const c = new THREE.Mesh(new THREE.CircleGeometry(r, 22), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: .4 })); c.position.set(0, yy, .112); g.add(c); (g.userData.cones = g.userData.cones || []).push(c) });
    const src = new THREE.Object3D(); src.position.z = .2; g.add(src); SPK.push({ g, src }) }) }) }
function buildUpgradeProps() {
  buildSpeakers();
  if (has('lounge') && !props.lounge) { const g = new THREE.Group(); g.position.set(10.35, 0, -2.75); g.rotation.y = -2.69; A.scene.add(g); const leather = new THREE.MeshStandardMaterial({ color: 0x6b3a1f, roughness: .55 });
    [[.85, .42, .8, 0, .21, 0], [.85, .55, .16, 0, .6, -.32], [.16, .32, .8, .42, .48, 0], [.16, .32, .8, -.42, .48, 0]].forEach(([a, b, c2, x, y, z]) => A.box(a, b, c2, leather, x, y, z, g));
    A.box(.03, 1.5, .03, A.M.metal, 10.75, .75, -2.25); const sh3 = new THREE.Mesh(new THREE.ConeGeometry(.2, .25, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb35c, side: THREE.DoubleSide })); sh3.position.set(10.75, 1.55, -2.25); A.scene.add(sh3);
    const pl = new THREE.PointLight(0xffa64d, 2.5, 5, 1.8); pl.position.set(10.75, 1.4, -2.25); A.scene.add(pl); A.EXT.block.push([9.9, 10.95, -3.25, -2.05]); props.lounge = g }
  if (has('coffee') && !props.coffee) { const g = new THREE.Group(); g.position.set(-5.35, 1.03, -1.62); A.scene.add(g); A.box(.2, .3, .2, A.M.black, 0, .15, 0, g); A.box(.22, .05, .22, A.M.metal, 0, .32, 0, g); const cup = new THREE.Mesh(new THREE.CylinderGeometry(.03, .025, .07, 12), new THREE.MeshStandardMaterial({ color: 0xf2efe6 })); cup.position.set(.17, .035, .05); g.add(cup); props.coffee = g }
  if (has('bargain') && !props.bargain) { const g = new THREE.Group(); g.position.set(1.9, 0, -2.4); A.scene.add(g); const w = A.M.crateWood || A.M.wood;[[.9, .06, .6, 0, .45, 0], [.9, .45, .04, 0, .22, .28], [.9, .45, .04, 0, .22, -.28], [.04, .45, .6, .43, .22, 0], [.04, .45, .6, -.43, .22, 0]].forEach(([a, b, c2, x, y, z]) => A.box(a, b, c2, w, x, y, z, g));
    const lab = A.canvasTex(512, 128, (x, w2, h2) => { x.fillStyle = '#d0141b'; x.fillRect(0, 0, w2, h2); x.fillStyle = '#fff'; x.font = '64px "Archivo Black",sans-serif'; x.textAlign = 'center'; x.fillText('BARGAIN BIN', w2 / 2, 86) }); const lm = new THREE.Mesh(new THREE.PlaneGeometry(.8, .2), new THREE.MeshBasicMaterial({ map: lab })); lm.position.set(0, .3, -.305); lm.rotation.y = Math.PI; g.add(lm); A.EXT.block.push([1.35, 2.45, -2.8, -2.0]); props.bargain = g }
  if (has('neon') && !props.neon) { const t = A.canvasTex(1024, 256, (x, w2, h2) => { x.font = '120px "Permanent Marker",cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff3d7f'; x.shadowBlur = 40; x.fillStyle = '#ff3d7f'; for (let k = 0; k < 3; k++)x.fillText('OPEN · VINYL', w2 / 2, h2 / 2); x.shadowBlur = 8; x.fillStyle = '#ffe6f0'; x.fillText('OPEN · VINYL', w2 / 2, h2 / 2) });
    const n = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .4), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); n.position.set(0, 2.15, -.06); n.rotation.y = Math.PI; A.scene.add(n); props.neon = n }
}
/* the counter bell opens and closes the till: closed, nobody new queues and the queue's patience holds (handy on busy DJ nights) */
function ringBell() { snd('ding', { obj: bellObj, vol: .8 }); if (bellObj) { bellObj.scale.y = .8; setTimeout(() => bellObj.scale.y = 1, 120) }
  if (!SH) return A.toast('Clock in at the chalkboard first'); if (SH.def.self) return A.toast('You’re on the decks tonight: the till stays shut');
  SH.serving = !SH.serving; if (SH.serving && SH.def.rsd && !SH.rsdOpen) { SH.rsdOpen = true; rsdStreet(false); SH.burst = 4; snd('cheer', { at: DOORP(), vol: .9 }); A.toast('📀 DOORS OPEN! Here they come…'); window.CLUB && window.CLUB.kick && window.CLUB.kick() }
  if (SH.serving) { SH.next = 0; A.toast(SH.spawned >= SH.plan.length && !SH.queue.length ? 'Till’s open (but that’s everyone for this shift)' : 'Ding! Till’s open: next customer, please!') }
  else A.toast('Ding ding! Till closed: nobody new will queue, and whoever’s waiting will hang on. Ring again to open.');
  hud(); A.ui(); drawBoard() }
function buy(h) {
  if (!h.held) return A.toast('Bring a record here to buy it for your bedroom (staff discount!)');
  const al = h.held.al, pr = priceOf(al);
  if (own(al)) return A.toast(`You already own “${al.t}”`);
  if (C.cash < pr) return A.toast(`That's ${money(pr)}. You've got ${money(C.cash)}. Work a shift!`);
  A.takeFromHand(h, boxPos); addCash(-pr); addOwned(al); snd('till', { at: boxPos, vol: .7 });
  A.toast(`Bought “${al.t}” for ${money(pr)}. It's yours: play it any time, and it's on your record wall at home.`); A.ui();
}

/* ---------------------------------------------------------------
   CHALKBOARD (rota when off shift, orders and goals when on shift)
   --------------------------------------------------------------- */
let boardRows = [];
/* painted board art made with Gemini (textures/): the code still writes the live text on top. Falls back to plain colour until they load. */
const BOARD_IMG = {};
['board-chalk', 'chalk-doodles', 'board-upgrades'].forEach(n => { const im = new Image(); im.onload = () => { BOARD_IMG[n] = im; try { drawBoard(); drawUps() } catch (e) { } }; im.src = `textures/${n}.jpg` });
let boardMode = 'rota', djPage = 0, djLists = null;
function drawBoard() {
  const x = A.chalkCanvas.getContext('2d'), W = 1024, H = 640; boardRows = [];
  if (BOARD_IMG['board-chalk']) x.drawImage(BOARD_IMG['board-chalk'], 0, 0, W, H);
  else { x.fillStyle = '#1d2420'; x.fillRect(0, 0, W, H); for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(255,255,255,${.012 + Math.random() * .025})`; x.beginPath(); x.ellipse(Math.random() * W, Math.random() * H, 80 + Math.random() * 160, 20 + Math.random() * 50, Math.random() * 6, 0, 6.3); x.fill() } }
  if (BOARD_IMG['chalk-doodles']) { x.save(); x.globalCompositeOperation = 'screen'; x.globalAlpha = .2; x.drawImage(BOARD_IMG['chalk-doodles'], 0, 0, W, H); x.restore() }
  x.fillStyle = 'rgba(16,22,20,.18)'; x.fillRect(0, 0, W, H); // a touch darker so the chalk text reads
  const chalk = (t, px, py, size, col = '#f2efe6', al = 'left', max = 940) => { x.textAlign = al; x.font = `${size}px "Permanent Marker",cursive`; x.fillStyle = col; x.fillText(t, px, py, max) };
  if (!SH) {
    if (boardMode !== 'rota') { drawDJBoard(x, chalk, W, H); A.chalkTex.needsUpdate = true; return }
    chalk('STAFF ROTA', W / 2, 62, 52, '#ffd23f', 'center');
    chalk(`${calStr()} · ${hhmm(C.cal.t)}  ·  popularity ${Math.round(C.pop)}% (${REPS[repTier()][1]})  ·  wallet ${money(C.cash)}  ·  ${'★'.repeat(Math.round(stars()))}${'☆'.repeat(5 - Math.round(stars()))}`, W / 2, 104, 24, '#9fd8c4', 'center');
    if (C.gig) { chalk(`🎤 Your night: ${C.gig.name}, ${gigWhen(C.gig)} 8pm · ~${gigCrowd(C.gig)} expected${C.gig.day === C.cal.day ? ' · START ›' : ''}`, W / 2, 138, 24, '#ff7bd5', 'center'); boardRows.push([114, 148, () => C.gig.day === C.cal.day ? startGig() : (boardMode = 'dj', drawBoard())]) }
    if (messN() && !C.gig) chalk(`🧹 ${messN()} mess${messN() === 1 ? '' : 'es'} on the floor from the DJ night: mop up before you open (mop by the left wall)`, W / 2, 138, 22, '#ffb347', 'center');
    const rh = Math.min(98, (C.gig ? 390 : 400) / SHIFTS.length), sm = rh < 90;
    rotaOrder().forEach(({ s }, i) => { const y = (C.gig ? 152 : 150) + i * rh, locked = C.shifts < s.need, bl = !locked && shiftBlock(s), dim = locked || bl;
      x.strokeStyle = 'rgba(242,239,230,.35)'; x.lineWidth = 3; x.strokeRect(40, y + 4, W - 80, rh - 6);
      chalk(s.name, 64, y + rh * (sm ? .5 : .55), sm ? 30 : 40, dim ? '#8a8a80' : '#f2efe6', 'left', 560);
      chalk(locked ? `🔒 after ${s.need} shift${s.need === 1 ? '' : 's'}` : `${slotLabel(s)} · ${s.from}:00–${s.to}:00 · ~${popN(s)} customers · £${s.wage} + tips${bl ? ' · ⛔ ' + bl : ''}`, 64, y + rh * .88, sm ? 18 : 24, dim ? '#777' : '#9fd8c4', 'left', 760);
      chalk(dim ? '' : 'CLOCK IN ›', W - 64, y + rh * .62, sm ? 28 : 34, '#ffd23f', 'right');
      boardRows.push([y + 4, y + rh - 2, () => startShift(s)]) });
    chalk('🎧 Host a DJ night ›', W / 4, 590, 32, '#ff7bd5', 'center'); boardRows.push([555, 600, () => { boardMode = 'dj'; djPage = 0; drawBoard() }, 60, 460]);
    chalk('🏠  Go home', W * .75, 590, 32, '#ff9a9a', 'center'); boardRows.push([555, 640, () => A.EXT.goHome && A.EXT.goHome(), 564, 964]);
  } else {
    chalk(SH.era ? `ERA WARS · ${SH.era[0].y} vs ${SH.era[1].y}` : SH.def.obsess ? 'OBSESSION NIGHT' : SH.year ? `THROWBACK NIGHT · ${SH.year}` : `ON SHIFT · ${SH.def.name}`, 50, 64, 38, '#ffd23f'); chalk(`${clockOf()} · ${SH.closing ? 'CLOSING' : mmss(leftOf()) + ' left'}`, W - 50, 64, 34, SH.closing || leftOf() < 60 ? '#ff7b6b' : '#ffd23f', 'right');
    chalk(`served ${SH.log.filter(l => l.score > 0).length} of ${SH.plan.length} · takings ${money(SH.tips + SH.comm)}${SH.streak > 1 ? ` · streak ×${SH.streak}` : ''}`, 50, 104, 26, '#9fd8c4');
    SH.goals.forEach((g, i) => chalk(`${g.done ? '✓' : '○'} ${g.t} (${Math.min(g.n, g.need)}/${g.need}) +${money(g.bonus * .5)}`, 50, 140 + i * 30, 24, g.done ? '#5bd17a' : '#e6d7a8'));
    SH.queue.forEach((c, i) => { const y = 230 + i * 112;
      chalk(`${i === 0 ? '▶ ' : ''}${c.name} (${c.kind.k})`, 60, y, 32, i === 0 ? '#f2efe6' : '#bdbab0');
      const txt = c.req.type === 'vague' ? c.req.clues.slice(0, c.req.shown).join(' ') : c.req.short;
      x.font = '25px "Permanent Marker",cursive'; const lines = []; let ln = ''; for (const w of txt.split(' ')) { const tt = ln ? ln + ' ' + w : w; if (x.measureText(tt).width > 880 && ln) { lines.push(ln); ln = w } else ln = tt } lines.push(ln);
      lines.slice(0, 2).forEach((l, k) => chalk(l, 80, y + 34 + k * 28, 25, '#9fd8c4'));
      x.fillStyle = c.p > .5 ? '#5bd17a' : c.p > .25 ? '#ffd23f' : '#ff5a63'; x.fillRect(W - 250, y - 22, 190 * Math.max(0, c.p), 12) });
    if (!SH.queue.length) chalk('Waiting for the next customer…', W / 2, 340, 32, '#bdbab0', 'center');
    chalk('End shift', W / 2, 620, 30, '#ff9a9a', 'center'); boardRows.push([590, 640, () => endShift(true)]);
  }
  A.chalkTex.needsUpdate = true;
}
const leftOf = () => SH ? Math.max(0, SH.limit - SH.el) : 0, mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function clockOf() { if (!SH) return hhmm(C.cal.t); const d = SH.def, k = Math.min(1, SH.el / SH.limit), m = Math.round(SH.tStart + (d.to * 60 - SH.tStart) * k); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }

/* ---------------------------------------------------------------
   SPEECH BUBBLES (with tappable options), HUD, VR WRIST TICKET, PANEL
   --------------------------------------------------------------- */
function wrapLines(x, t, w) { const out = []; let ln = ''; for (const wd of String(t).split(/\s+/)) { const tt = ln ? ln + ' ' + wd : wd; if (x.measureText(tt).width > w && ln) { out.push(ln); ln = wd } else ln = tt } out.push(ln); return out }
function optionsFor(c) {
  if (c.npc) return c.npcNear ? npcOptions(c) : [];
  if (!SH || c.slot !== 0) return [];
  if (c.state === 'upsell') return [['That’s all, cheers', () => { talk(c, 'Cheers! See you next time.', 2); c.state = 'paid'; setTimeout(() => leave(c), 1500) }]];
  if (c.state !== 'wait') return [];
  if (c.req.type === 'sell') return [[`Offer ${money(Math.max(1, Math.round(c.req.value * .6)))}`, () => offer(c, 'low')], [`Offer ${money(c.req.value)}`, () => offer(c, 'fair')], [`Pay ${money(c.req.ask)}`, () => offer(c, 'ask')], ['No thanks', () => offer(c, 'no')]];
  if (c.req.type === 'crate') return [[`📦 Buy the crate (${money(c.req.deal.ask)})`, () => buyCrate(c)], ...(c.req.haggled ? [] : [[`Haggle: ${money(Math.round(c.req.deal.ask * .75))}`, () => buyCrate(c, true)]]), ['No thanks', () => { talk(c, 'Your loss!', 2); if (c.story) finishCustomer(c, .6, 0, 'story'); else finishCustomer(c, .5, 0, 'declined'); c.state = 'paid'; setTimeout(() => leave(c), 1500) }]];
  if (c.story) { const sa = storyActs(c); if (sa) return sa }
  if (c.req.type === 'buy') return [[`💷 Ring it up (${money(priceOf(c.req.answer))})`, () => ringUp(c)], ['Chat', () => chat(c)]];
  if (c.req.type === 'booth') return [['🎧 Go ahead, use the booth', () => allowBooth(c)], ['Sorry, not right now', () => { talk(c, 'Oh. Okay then.', 2); unqueue(c); c.decided = true; c.browser = true; c.state = 'browse'; c.browseT = 0; c.stops = []; drawBoard(); hud(); A.ui() }]];
  const o = []; if (c.req.type === 'hum') o.push(['♪ Hum it again', () => hum(c)]); if (!c.chatted) o.push(['Chat', () => chat(c)]); if (!c.asked) o.push(['Tell me more', () => askMore(c)]);  if (SH.till < tillCap()) o.push([tillCap() > 9 ? 'Ask the till' : `Ask the till (${tillCap() - SH.till})`, () => askTill(c)]); if (c.req.vaulted && !c.ordered) o.push(['Order it in (£2)', () => orderIn(c)]); if (c.hooked && A.playing && A.playing.al === c.hooked) o.unshift(['Sell what’s playing', () => sellPlaying(c)]); o.push(['Sorry, can’t help', () => sorry(c)]); return o;
}
function drawBubble(c) {
  const x = c.bc.getContext('2d'), W = 640, H = 400; x.clearRect(0, 0, W, H); c.bRows = [];
  if ((c.state === 'leaving' || c.state === 'browse' || c.djNPC || c.staff === 'band' || (c.clubber && !c.bar)) && !c.say) { c.bubble.visible = false; c.bt.needsUpdate = true; return } c.bubble.visible = true;
  const queued = c.slot > 0 && !c.say && !c.browser, opts = c.say ? [] : optionsFor(c), bh = H - 70;
  c.bubble.scale.setScalar(queued ? .55 : c.slot === 0 ? 1.1 : 1);
  if (queued) { // compact pill until they reach the front
    x.fillStyle = 'rgba(255,250,240,.92)'; x.beginPath(); x.roundRect(10, 150, W - 20, 100, 50); x.fill();
    x.fillStyle = '#170707'; x.font = '800 34px Archivo,sans-serif'; x.textAlign = 'center'; x.fillText(`${c.name} · ${c.kind.k}`, W / 2 - 50, 212, W - 220);
    x.fillStyle = c.p > .5 ? '#2e9d4f' : c.p > .25 ? '#e0a800' : '#d0141b'; x.font = '36px "Archivo Black",sans-serif'; x.fillText(`${Math.round(Math.max(0, c.p) * 100)}%`, W - 90, 214); x.textAlign = 'left'; c.bt.needsUpdate = true; return }
  x.fillStyle = 'rgba(255,250,240,.96)'; x.beginPath(); x.roundRect(10, 10, W - 20, bh, 28); x.fill();
  if (c.slot === 0 && !c.browser) { x.strokeStyle = '#ffd23f'; x.lineWidth = 8; x.stroke() }
  x.beginPath(); x.moveTo(W / 2 - 24, bh + 8); x.lineTo(W / 2, bh + 50); x.lineTo(W / 2 + 24, bh + 8); x.fill();
  x.fillStyle = '#d0141b'; x.font = '800 26px Archivo,sans-serif'; x.textAlign = 'left'; x.fillText(`${c.name}${c.regular ? (c.regular.stage >= 2 ? ' · VIP ★' : ' · regular') : ''} · ${c.req && c.req.type === 'sell' ? 'Selling' : c.req && c.req.type === 'collector' ? 'Collector' : c.kind.k}`, 34, 48);
  x.fillStyle = '#170707';
  {
    const text = c.say || reqText(c), room = opts.length ? 4 : 6;
    let fs = 34; x.font = `${fs}px "Archivo Black",sans-serif`; let lines = wrapLines(x, text, W - 68);
    while (lines.length > room && fs > 20) { fs -= 3; x.font = `${fs}px "Archivo Black",sans-serif`; lines = wrapLines(x, text, W - 68) }
    lines.slice(0, room + 1).forEach((l, i) => x.fillText(l, 34, 90 + i * fs * 1.18));
    if ((c.state === 'wait' || c.state === 'upsell') && !c.say) { x.fillStyle = '#ddd'; x.fillRect(34, H - 92, W - 68, 10); x.fillStyle = c.p > .5 ? '#2e9d4f' : c.p > .25 ? '#e0a800' : '#d0141b'; x.fillRect(34, H - 92, (W - 68) * Math.max(0, c.p), 10) }
    if (opts.length) { const bw = (W - 68 - (opts.length - 1) * 8) / opts.length;
      opts.forEach(([t, f], i) => { const x0 = 34 + i * (bw + 8), y0 = H - 166; x.fillStyle = '#ffd23f'; x.beginPath(); x.roundRect(x0, y0, bw, 60, 14); x.fill(); x.fillStyle = '#170707'; x.textAlign = 'center'; x.font = `800 ${opts.length > 3 ? 22 : 28}px Archivo,sans-serif`; x.fillText(t, x0 + bw / 2, y0 + 38, bw - 10); x.textAlign = 'left'; c.bRows.push([x0, y0, x0 + bw, y0 + 60, f]) }) }
  }
  c.bt.needsUpdate = true;
}
let hudEl = null, ticket = null, ticketC = null, ticketKey = '';
function hud() {
  if (!hudEl) return; const c = front();
  if (!SH) { hudEl.hidden = false; hudEl.innerHTML = `${sandbox() ? '🧪 FREE PLAY · ' : ''}📅 Day ${C.cal.day + 1} · ${calStr()} · <b>${hhmm(C.cal.t)}</b> · ${wxStr()}${isRSD(C.cal.day) ? ' · 📀 Record Store Day!' : ''} · popularity ${Math.round(C.pop)}%${buzzX() > 1 ? ' · 🔥 busy week' : ''}${messN() ? ` · 🧹 ${messN()} mess${messN() === 1 ? '' : 'es'} to mop` : ''}${C.gig && C.gig.day === C.cal.day ? ` · 🎤 ${A.esc(C.gig.name)} tonight 8pm` : ''}`; return } hudEl.hidden = false;
  const served = SH.log.filter(l => l.score > 0).length;
  if (SH.def.self && DJ) { hudEl.innerHTML = `<b>${clockOf()}</b> · <b style="color:${leftOf() < 60 ? '#ffb347' : '#5bd17a'}">⏱ ${SH.closing ? 'closing' : mmss(leftOf()) + ' left'}</b> · ${A.esc(SH.def.name)} · 👥 ${people.filter(c => c.clubber && c.state !== 'leaving').length} on the floor · energy ${Math.round(DJ.energy * 100)}%<br><span>${DJ.cur ? '▶ ' + A.esc(DJ.cur.title) : 'Nothing playing!'}</span>`; return }
  hudEl.innerHTML = `<b>${clockOf()}</b> · <b style="color:${SH.closing ? '#ff5a63' : leftOf() < 60 ? '#ffb347' : '#5bd17a'}">⏱ ${SH.closing ? 'closing' : mmss(leftOf()) + ' left'}</b> · ${A.esc(SH.def.name)} · ${served}/${SH.plan.length} served · ${money(SH.tips + SH.comm)}${SH.streak > 1 ? ` · 🔥×${SH.streak}` : ''}` +
    (c ? `<br><span><b>${A.esc(c.name)}${c.era ? ' (' + c.era + ')' : ''}:</b> ${A.esc(c.state === 'upsell' ? 'Anything else you’d recommend?' : reqText(c))}</span>` : SH.next < 5 && SH.spawned < SH.plan.length && SH.queue.length < SH.cap ? '<br><span>👀 Someone’s heading for the door…</span>' : '<br><span>Waiting for customers…</span>');
  if (SH && !SH.def.self) hudEl.innerHTML = hudEl.innerHTML.replace(/^(<b>[^<]*<\/b>)/, `$1 · ${SH.def.rsd && !SH.rsdOpen ? '🚪 doors shut, the queue’s waiting: ring the bell to open' : SH.serving ? '🔔 till open' : '🔕 till closed (ring the bell)'}`);
  if (BAR.on) { const w = BAR.taken.filter(x => x && x.bar && x.bar.st === 'wait').length; hudEl.innerHTML += `<br><span>🍺 Bar ${money(BAR.take || 0)}${w ? ` · <b style="color:#ffd27a">${w} waiting${staffOn('bar') ? '' : ': tap them to serve'}</b>` : ''}${BAR.fights ? ` · 😡 ${BAR.fights} scuffle${BAR.fights === 1 ? '' : 's'}` : ''}</span>` }
}
function drawTicket() {
  if (!ticket) return; const c = front(), k = SH ? (c ? c.name + c.req.short + (c.req.shown || 0) + c.state + Math.round(c.p * 10) : 'wait') + clockOf() + Math.floor(leftOf()) + SH.goals.map(g => g.n).join() : '';
  ticket.visible = !!SH; if (!SH || k === ticketKey) return; ticketKey = k; const x = ticketC.getContext('2d');
  x.fillStyle = '#fff6e0'; x.fillRect(0, 0, 512, 360); x.fillStyle = '#d0141b'; x.fillRect(0, 0, 512, 46); x.fillStyle = '#fff'; x.font = '800 26px Archivo,sans-serif'; x.fillText(`ORDER · ${clockOf()}`, 16, 32); x.textAlign = 'right'; x.fillText(SH.closing ? 'CLOSING' : `⏱ ${mmss(leftOf())}`, 496, 32); x.textAlign = 'left';
  x.fillStyle = '#170707'; if (!c) { x.font = '30px "Archivo Black",sans-serif'; x.fillText('No one waiting', 16, 110) }
  else { x.font = '800 24px Archivo,sans-serif'; x.fillText(c.name, 16, 78); x.font = '25px "Archivo Black",sans-serif'; wrapLines(x, c.state === 'upsell' ? 'Wants another recommendation like the last one' : reqText(c), 480).slice(0, 6).forEach((l, i) => x.fillText(l, 16, 110 + i * 30)) }
  x.font = '700 19px Archivo,sans-serif'; SH.goals.forEach((g, i) => { x.fillStyle = g.done ? '#2e9d4f' : '#6b5a3a'; x.fillText(`${g.done ? '✓' : '○'} ${g.t}`, 16, 316 + i * 22, 480) });
  ticket.material.map.needsUpdate = true;
}
export function renderPanel() {
  const el = document.getElementById('wbody'); if (!el) return;
  const s = stars(), st = '★'.repeat(Math.round(s)) + '☆'.repeat(5 - Math.round(s));
  const r = rank(), nx = RANKS[r + 1];
  let h = `<p><b>${RANKS[r][1]}</b> · ${C.xp} XP${nx ? ` · ${nx[0] - C.xp} to ${nx[1]} (${nx[2]})` : ' · top rank!'}</p><p class="hint">Wallet <b>${money(C.cash)}</b> · rating <b>${st}</b> · ${C.shifts} shifts · ${C.served} customers served · ${C.owned.length} records owned · ${C.caught} shoplifters stopped</p>`;
  if (REPORT) { const r = REPORT;
    h += `<div class="shelf"><div class="hd"><span>Shift report: ${A.esc(r.def.name)}</span><span>${'★'.repeat(Math.round(r.avg))}</span></div>` +
      r.log.map(l => `<div class="hint">${l.score > 0 ? '✓' : '✗'} ${A.esc(l.name)}: ${A.esc(l.short)} ${l.extra === 'bought' ? '· you bought it' : l.extra === 'declined' ? '· no deal' : l.extra === 'skipped' ? '· sent on their way' : l.extra === 'ordered' ? '· ordered it in' : l.score > 0 ? '· tip ' + money(l.tip) + (l.extra === 'upsell' ? ' + upsell' : '') : '· walked out'}</div>`).join('') +
      r.goals.map(g => `<div class="hint">${g.done ? '✓' : '○'} Goal: ${A.esc(g.t)} ${g.done ? '+' + money(g.bonus) : ''}</div>`).join('') +
      `<p><b>Wage ${money(r.wage)} · Commission ${money(r.comm)} · Tips ${money(r.tips)} · Goals ${money(r.goalBonus)}${r.stolen ? ` · Stolen −${money(r.stolen)}` : ''} · Total ${money(r.total)}</b></p>${r.dj ? `<p>🎧 Door ${money(r.dj.door)} from ${r.dj.heads} people · DJ fee ${money(r.dj.cost)} · popularity +${r.dj.gain.toFixed(1)}% · the shop will be busier for the next 3 days</p>${r.dj.bar ? `<p>🍺 Bar ${money(r.dj.bar.take)} from ${r.dj.bar.served} drinks${r.dj.bar.staff ? ` · staff wages −${money(r.dj.bar.staff)}` : ''} · ${r.dj.bar.fights} drunken scuffle${r.dj.bar.fights === 1 ? '' : 's'}${r.dj.bar.ejected ? ` · ${r.dj.bar.ejected} thrown out` : ''}${r.dj.bar.refused ? ` · ${r.dj.bar.refused} refused` : ''}${r.dj.bar.pen ? ` · no bouncer, so the trouble cost you ${r.dj.bar.pen.toFixed(1)}% popularity` : ''}</p><p class="hint">🧹 Tomorrow morning: mop the floor before you open (the mop’s by the counter).</p>` : ''}${r.dj.review ? `<p>📰 <b>${PAPER}</b> ${starStr(r.dj.review.stars)}: “${A.esc(r.dj.review.head)}”<br><span class="hint">${A.esc(r.dj.review.body)}</span></p>` : ''}${r.dj.self ? `<p>🎤 Your set: ${r.dj.self.played} tracks (${r.dj.self.fit} on-genre) · average energy ${Math.round(r.dj.self.avg * 100)}% · ${r.dj.self.reqs} request${r.dj.self.reqs === 1 ? '' : 's'} played · ${r.dj.self.mixes} smooth mixes · DJ tips ${money(r.dj.self.tips)}${r.dj.self.left ? ` · ${r.dj.self.left} walked out` : ''}${r.dj.self.best ? ` · best moment: “${A.esc(r.dj.self.best.title)}”` : ''}</p>` : ''}` : ''}${r.opening ? `<p>🎉 Opening day bonus: ${money(r.opening)}</p>` : ''}${r.unlocked ? `<p>🔓 New shift unlocked: <b>${A.esc(r.unlocked)}</b></p>` : ''}</div>`;
    if (r.week) { const w = r.week; h += `<div class="shelf"><div class="hd"><span>📅 Week ${C.shifts / 7} recap</span><span>${A.esc(w.rep)}</span></div><div class="hint">Earned ${money(w.earned)} · ${w.served} customers served · ${w.owned} records added to your wall · ${w.signed} signed · ${w.newVips} new VIPs</div><div class="hint">Favourite regulars: ${w.vips.length ? w.vips.map(A.esc).join(', ') : 'none yet'}</div></div>` } }
  if (SH) h += `<p><b>On shift: ${A.esc(SH.def.name)}</b></p><div class="row"><button class="b r" data-w="end">End shift early</button></div>` + lightsPanelHTML();
  else { h += '<h3>Staff rota (soonest first)</h3>'; rotaOrder().forEach(({ s: sf, i }) => { const lock = C.shifts < sf.need, bl = !lock && shiftBlock(sf);
    h += `<div class="shelf"${bl ? ' style="opacity:.55"' : ''}><div class="hd"><span>${A.esc(sf.name)}</span>${lock ? `<span class="hint">🔒 after ${sf.need} shift${sf.need === 1 ? '' : 's'}</span>` : bl ? `<span class="hint">⛔ ${A.esc(bl)}</span>` : `<button class="b y" data-w="s${i}">Clock in</button>`}</div><div class="hint">${lock ? '' : `<b>${slotLabel(sf)}</b> · `}${sf.days ? sf.days.map(d => DAYN[d]).join('/') + ' · ' : ''}${sf.from}:00–${sf.to}:00 · ~${popN(sf)} customers at ${Math.round(C.pop)}% popularity · £${sf.wage} wage + tips · ${A.esc(sf.blurb)}</div></div>` }) }
  h += `<h3>Calendar</h3><p class="hint">📅 Day ${C.cal.day + 1}: ${DAYL[weekday(C.cal.day)]} ${dateOf(C.cal.day).getDate()} ${MONN[dateOf(C.cal.day).getMonth()]}, ${hhmm(C.cal.t)} · popularity <b>${Math.round(C.pop)}%</b>${buzzX() > 1 ? ' · 🔥 busy after your DJ night' : ''}. Shifts happen on set days, soonest first: clocking in skips ahead to that one. Shifts after a night you've booked are locked until you've played it. Sleep at home to move to the morning.</p>`;
  { const gl = nightList().filter(x => !x.spotify && !x.band), fr = A.QS && A.QS.free;
    h += sandboxHTML() + `<div id="usedstock"></div>` + usedPanelHTML() + (C.reviews && C.reviews.length ? `<h3>📰 ${PAPER} reviews</h3>` + C.reviews.slice(0, 4).map(r => `<div class="shelf"><div class="hd"><span>${starStr(r.stars)} “${A.esc(r.head)}”</span><span class="hint">${A.esc(r.night)} · ${calStr(r.day)}</span></div><div class="hint">${A.esc(r.body)}</div></div>`).join('') + (revX() !== 1 ? `<p class="hint">${revX() > 1 ? '📈' : '📉'} Crowds ${revX() > 1 ? 'up' : 'down'} ${Math.round(Math.abs(revX() - 1) * 100)}% until ${calStr(C.revBuzz.until)} because of the last review.</p>` : '') : '')
      + `<h3>📖 Regulars</h3>` + Object.entries(STORY_CAST).map(([k, v]) => { const st = story()[k].st, lines = { dave: ['Hasn’t been in yet', 'Hunting his grail. Watch the collectors’ crates', 'Found his grail!', 'Best of mates'], maggie: ['Hasn’t been in yet', 'Brought in one crate of Ron’s records', 'Brought in two crates', 'Ron’s photo is on the wall'], jaz: ['Hasn’t been in yet', 'Starting a band', 'Writing songs', 'Wants to play a gig here: book them on the DJ board!', 'Played the shop! Off to Crewe Lyceum'], okafor: ['Hasn’t been in yet', 'Found their wedding song', 'Danced in the shop'] }[k]; return `<div class="hint">${v.name}: ${lines[Math.min(st, lines.length - 1)]}</div>` }).join('')
      + `<h3>🍺 Staff for DJ nights</h3><p class="hint">Paid each DJ night (yours or a hired DJ's). The bar always opens; without bar staff you serve the drinks yourself.</p>` + Object.entries(STAFF).map(([k, st]) => `<div class="shelf"><div class="hd"><span>${st.ico} ${st.n} · ${money(st.fee)} a night</span><button class="b ${staffOn(k) ? 'y' : ''}" data-w="staff:${k}">${staffOn(k) ? '✓ Hired' : 'Hire'}</button></div><div class="hint">${st.desc}</div></div>`).join('')
      + `<h3>🎧 Hire a DJ</h3><div class="row">${DJ_ROSTER.map((d, i) => `<button class="b ${(C.djHire || 0) === i ? 'y' : ''}" data-w="djhire:${i}" title="${A.esc(d.blurb)}">${A.esc(d.name)}${d.fee ? ' +' + money(d.fee) : ''}${d.draw > 1 ? ` · ${Math.round((d.draw - 1) * 100)}% bigger crowd` : ''}${d.pop && C.pop < d.pop ? ' 🔒' : ''}</button>`).join('')}</div><p class="hint">${A.esc(djHire().name)}: ${A.esc(djHire().blurb)} Their fee is added to the cost of a hosted night.</p>`
      + `<h3>🎤 Be the DJ</h3>` + (C.gig ? `<p class="hint">Booked: <b>${A.esc(C.gig.ico + ' ' + C.gig.name)}</b> with ${A.esc(djName())}, ${gigWhen(C.gig)} at 8pm · ${PROMOS[C.gig.promo].name} · ~${gigCrowd(C.gig)} people expected${C.gig.hype ? ` · ${C.gig.hype} customers talking about it` : ''}.</p><div class="row">${C.gig.day === C.cal.day ? '<button class="b y" data-w="gigstart">Start your night</button>' : '<button class="b y" data-w="gigstart">Skip ahead and start</button>'}<button class="b" data-w="gigcancel">Cancel it</button></div>`
      : `<p class="hint">Play a night yourself. Pick the genre and how hard to promote it: posters go up and customers talk about it. On the night you're behind the decks: on-genre tracks and requests lift the energy, off-genre tracks, repeats and silence kill it.</p><select id="gigsel" aria-label="Genre for your night" style="width:100%;margin:4px 0 8px">${gl.map((n, i) => `<option value="${i}">${n.ico} ${A.esc(n.name)}</option>`).join('')}</select><div class="row" style="flex-wrap:wrap">${PROMOS.map((p, i) => `<button class="b${i ? '' : ' y'}" data-w="gig:${i}">${p.ico} ${A.esc(p.name)} · ${fr || !p.cost ? 'free' : money(p.cost)} · ${p.when}</button>`).join('')}</div>`) }
  { const ch = djChoice(); h += `<h3>DJ nights</h3><div class="row"><button class="b" data-w="djprev">‹</button><span style="flex:1;text-align:center;font-weight:800">🎧 Resident DJ: ${A.esc(ch ? ch.name : 'random each night')}</span><button class="b" data-w="djnext">›</button></div>` }
  h += `${srcFull() ? `<div class="row"><button class="b" data-w="djfull">Songs: ${C.djFull !== false ? 'full songs on ' + srcName(srcFull()) : '30-second previews'} (switch)</button></div>` : '<p class="hint">Set up Spotify or YouTube (Music button) for full songs; otherwise DJs mix 30-second previews.</p>'}<p class="hint">Costs ${nightCost() ? money(nightCost()) : 'nothing in free play'}. People pay £1.50 on the door, dance, and ask for what the DJ plays. Popularity goes up and the shop is busier for 3 days.</p><div class="chips">${nightList().map((n, i) => `<button class="chip" data-w="dj:${i}">${n.ico} ${A.esc(n.name)}</button>`).join('')}</div>`;
  h += '<h3>Shop upgrades</h3><p class="hint">Reputation: <b>' + REPS[repTier()][1] + '</b> (' + C.served + ' customers served). Also on the board by the counter.</p>' + SHOP_UPS.map(u => `<div class="shelf"><div class="hd"><span>${A.esc(u.name)}</span>${has(u.id) ? '<span class="hint">Installed ✓</span>' : u.req && !has(u.req) ? '<span class="hint">🔒 buy the one above first</span>' : u.rep && repTier() < u.rep ? `<span class="hint">🔒 ${REPS[u.rep][1]}</span>` : `<button class="b y" data-w="u:${u.id}">${money(u.price)}</button>`}</div><div class="hint">${A.esc(u.desc)}</div></div>`).join('');
  h += '<h3>Milestones</h3>' + MILESTONES.map(([t, f]) => { const [a, b] = f(); return `<div class="hint">${a >= b ? '🏆' : '○'} ${A.esc(t)} (${Math.min(a, b)}/${b})</div>` }).join('');
  h += `<p class="hint">Staff Picks: ${C.picks.length ? C.picks.map(k => A.esc((A.byKey.get(k) || {}).t || '')).join(' · ') : 'none yet. Hold a record and tap the stand by the door.'}</p>`;
  h += `<div class="row" style="margin-top:10px"><button class="b" data-w="home">🏠 Go home</button></div>
  <h3>How shifts work</h3><ul class="help">
  <li>Clocking in puts you behind the counter. Customers queue in front and say what they want, usually badly.</li>
  <li>Find the record, pick it up and hand it over: tap the customer (or <b>Give</b>). In VR, point and pull the trigger at them, or let go of the record next to them. They'll tell you why if it's wrong.</li>
  <li>Tap the buttons on their speech bubble: <b>Chat</b> (calms them down, sometimes lets slip a clue), <b>Tell me more</b> (a hint, costs a little tip) and <b>Ask the till</b> (takes you there, halves the tip). Find counts as asking the till.</li>
  <li>Happy customers may ask for a recommendation: hand them something similar for an extra sale.</li>
  <li><b>Sellers</b> bring records in: haggle and they go straight into your collection.</li>
  <li>Keep an eye on browsers. If someone's acting shifty, tap them before they reach the door.</li>
  <li>Music on the shop turntable sets the mood: play the genre a customer likes and they'll wait longer and tip more. Use <b>Shop shuffle</b> on shift.</li>
  <li><b>Name that tune</b>: some customers hum a few seconds of the song (it really plays). <b>Musicians</b> from your top artists sometimes drop in and sign their record for you. Some customers want <b>your favourite</b>: pick something you really play.</li>
  <li>Between customers: tidy <b>returns</b> left on the counter (+£0.50 each), and set your <b>Staff Picks</b> (hold a record, tap the stand by the door): customers who share that taste tip 15% more, and some come in asking for them.</li>
  <li>The till only helps twice a shift (three times on Saturdays), and Find counts. Regulars who keep coming back go deeper, then become VIPs who tip double.</li>
  <li>Spend big on <b>shop upgrades</b> (board by the counter): Auto DJ, bargain bin, listening booth, coffee machine, window neon and a backroom annex. Serve more customers to raise the shop's reputation.</li>
  <li>New jobs: dust off dusty returns (rub with your other hand in VR), re-file misfiled records in The Stacks (red tabs), stamp sleeves before handing them over, and price-tag records as bargain, collector's press or staff favourite. Queue up to 3 records next to the turntable and they crossfade one into the next.</li>
  <li>When a customer hears the right record playing, you can <b>sell what's playing</b> straight off the deck. Low-play records are your last copy: double commission, then they sell out, so customers have to <b>order it in</b> and come back.</li>
  <li>Every shift has a <b>countdown</b> (top of the screen, the chalkboard and your wrist ticket). At closing time the door locks: serve whoever's left and the shift ends.</li>
  <li><b>Time and popularity</b>: there's a calendar on the wall by the counter. Shifts happen on set days of the week and clocking in skips ahead to the next one; sleep at home to start a new morning. The shop starts quiet; serving people well and hosting <b>DJ nights</b> (chalkboard or this panel) raises popularity, which brings more customers.</li>
  <li>Waiting? Ring the <b>bell</b> on the counter to call the next customer. Watch out for coach parties.</li>
  <li>Earn XP to climb the ranks: each rank adds a perk.</li>
  <li>Two daily goals per shift pay a bonus. Records you <b>own</b> play in full; anything else gets a 30-second listening-post preview.</li></ul>`;
  el.innerHTML = h;
}

/* ---------------------------------------------------------------
   PER-FRAME
   --------------------------------------------------------------- */
let boardT = 0, hudT = 0, speed = 1, camP = null;
function tick(dt) {
  dt *= speed;
  if (SH && !SH.ended) {
    SH.el += dt; SH.next -= dt;
    if (!SH.warned60 && SH.limit - SH.el < 60) { SH.warned60 = true; snd('ding', { vol: .6 }); A.toast('One minute until closing time!') }
    if (!SH.closing && SH.el >= SH.limit) { SH.closing = true; snd('bell', { vol: .7 }); A.toast(SH.queue.length ? 'Closing time! The door’s locked: serve whoever’s still here.' : 'Closing time!'); SH.rushAt = 1e9 }
    if (!SH.queue.length && SH.spawned < SH.plan.length) { SH.idleT = (SH.idleT || 0) + dt; if (SH.idleT > 7 && SH.next > 7) SH.next = 3 + Math.random() * 4 } else SH.idleT = 0; // no dead air with an empty shop
    // spawn the next planned customer once their avatar is ready (or we've waited 8s)
    if (SH.el > SH.rushAt) { SH.rushAt = 1e9; SH.cap = Math.min(5, SH.def.queue + 2); for (let k = 0; k < 3; k++) { const kind = pick(KINDS); SH.plan.splice(SH.spawned + k, 0, { kind, look: newLook(kind), rush: true }) } SH.next = 0; snd('cheer', { at: new THREE.Vector3(0, 1.5, -.5), vol: .6 }); A.toast('Coach party! Three quick customers, double tips. Go go go!') }
    if (SH.serving && !SH.closing && SH.spawned < SH.plan.length && SH.queue.length < SH.cap && SH.next <= 0) { const p = SH.plan[SH.spawned]; if (SH.burst > 0) { SH.burst--; setTimeout(() => { if (SH) SH.next = Math.min(SH.next, .4) }, 50) }
      if (avReady(p.look.av) || SH.waited > 8) { spawn(p); SH.next = p.rush ? 2 : nextGap(); SH.waited = 0; SH.arriving = null } else { SH.waited += dt; if (p.look.av) fetchAvatar(p.look.av).catch(() => { SH && (SH.waited = 99) }) } }
    SH.extras.forEach(e => { if (!e.done && SH.el > e.at && (avReady(e.look.av) || SH.el > e.at + 8)) { e.done = true; spawnExtra(e) } });
    if (SH.closing) people.forEach(c => { if (c.clubber && c.state === 'browse') { c.browseT = 0 } });
    if ((SH.spawned >= SH.plan.length || SH.closing) && !SH.queue.length && (!SH.def.dj || SH.closing)) endShift(false);
    const np = A.playing;
    SH.queue.forEach(c => { if (c.state !== 'wait' && c.state !== 'upsell') return;
      if (c.state === 'upsell') { c.upT -= dt; if (c.upT <= 0) { talk(c, 'No worries, cheers!', 2); c.state = 'paid'; setTimeout(() => leave(c), 1200) } return }
      // shop music mood
      const ea = np && eraOf(np.al), liked0 = np && ((c.req.g && (gOf(np.al) === c.req.g || (c.req.answer && sameArtist(np.al.a, c.req.answer.a)))) || (c.era && ea === c.era));
      const liked = liked0; c.vibe = liked ? 1 : 0;
      const hated = np && !liked && ((c.hates && gOf(np.al) === c.hates) || (c.era && ea && ea !== c.era));
      if (hated && !c.grumbled) { c.grumbled = true; talk(c, c.era ? `Turn that off! ${ea} was a terrible year. ${c.era} forever!` : `Ugh, ${c.hates}. Turn it off!`, 2.8); floatText(c, '😤', '#ff5a63') } if (!hated) c.grumbled = false; if (hated) c.vibe = -1;
      if (np && c.slot === 0 && c.state === 'wait' && c.hookChecked !== np.al && !['sell', 'mixtape', 'collect', 'mystery'].includes(c.req.type)) { c.hookChecked = np.al; const [hs] = c.req.accept(np.al);
        if (hs >= .75) { c.hooked = np.al; talk(c, pick(['Ooh, what’s this playing? That’s exactly what I’m after!', 'Wait, this record! Can I buy this one?', 'This is it! Is the one on the turntable for sale?']), 3.2); floatText(c, '♪ Hooked!', '#5bd17a'); drawBubble(c); A.ui() } }
      if (liked && !c.mood && (c.slot === 0 || has('spk1'))) { c.mood = true; floatText(c, '♪ loving this', '#9fd8c4'); talk(c, pick(['Ooh, I love this one!', 'Great choice of music, by the way.', 'Is this what’s playing? Brilliant.']), 2.6) }
      if (!liked) c.mood = false;
      const drain = (c.slot === 0 ? 1 : has('coffee') ? .12 : .45) / c.patMax * (c.mood ? .5 : 1) * (hated ? 1.6 : 1); const before = c.p; c.p -= (SH.serving ? 1 : .15) * drain * dt;
      if (Math.floor(before * 10) !== Math.floor(c.p * 10)) drawBubble(c);
      if (c.p <= .25 && before > .25) talk(c, pick(['Is anyone serving?', 'I haven’t got all day…', '*taps foot*', 'Hellooo?']), 2.2);
      if (c.p <= 0) { talk(c, 'I’m off. Rubbish service.', 2); SH.streak = 0; snd('huff', { obj: c.g, y: 1.4 }); finishCustomer(c, 0, 0); leave(c) } });
    const fc = front(); mark.visible = true;
    if (fc) { const cp = pos(fc); const near = A.hands.some(h => h.held && h.anchor.getWorldPosition(new THREE.Vector3()).distanceTo(cp) < .9); mark.material.color.set(near ? 0x5bd17a : 0xffd23f); mark.material.opacity = near ? .6 + .3 * Math.sin(performance.now() / 120) : .45; mark.scale.setScalar(near ? 1.15 : 1) }
    SH.misT -= dt; if (SH.misT <= 0) { SH.misT = 70 + Math.random() * 50; addMisfile() }
    boardT -= dt; if (boardT <= 0) { boardT = 1; drawBoard() }
    hudT -= dt; if (hudT <= 0) { hudT = .5; hud() }
  }
  if (!SH && !(A.EXT.mrActive && A.EXT.mrActive())) { advance(dt * .25); calHudT -= dt; if (calHudT <= 0) { calHudT = 2; hud(); drawCal() } } else if (SH) { const m = SH.tStart + (SH.def.to * 60 - SH.tStart) * Math.min(1, SH.el / SH.limit); C.cal.t = Math.min(1439, m) }
  A.setDaylight && A.setDaylight(daylight(C.cal.t)); djTick(dt);
  extrasTick(dt);
  for (let i = RETURNS.length - 1; i >= 0; i--) { const m = RETURNS[i]; if (!m.visible) { RETURNS.splice(i, 1); A.scene.remove(m); [A.pickables, A.EXT.slots].forEach(L => { const k = L.indexOf(m); if (k >= 0) L.splice(k, 1) });
    C.tidied++; addCash(.2); goalHit('tidy'); addXP(1); snd('coin', { vol: .4 }); A.toast('Tidied a return: +£0.20. Put it back on its shelf.') } }
  if (!SH && mark) mark.visible = false;
  for (let b = BURSTS.length - 1; b >= 0; b--) { const B = BURSTS[b]; B.t += dt; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    B.parts.forEach((p, i) => { p.v.y -= 4.5 * dt; p.v.multiplyScalar(.985); p.p.addScaledVector(p.v, dt); if (p.p.y < .01) { p.p.y = .01; p.v.set(0, 0, 0) } p.r += p.s * dt; q.setFromEuler(e.set(p.r, p.r * .7, 0)); m4.compose(p.p, q, one); B.m.setMatrixAt(i, m4) });
    B.m.instanceMatrix.needsUpdate = true; if (B.t > 4) { A.scene.remove(B.m); B.m.geometry.dispose(); B.m.material.dispose(); BURSTS.splice(b, 1) } }
  A.camera.getWorldPosition(camP);
  const pit = pitOn();
  if (pit) { pitModeT -= dt; if (pitModeT <= 0) { const E = window.CLUB ? window.CLUB.energy : .6, roll = Math.random();
      if (pitMode === 'wall') { DJ.wallHold = false; pitMode = 'charge'; pitModeT = 2.6; snd('cheer', { at: new THREE.Vector3(PIT[0], 1.4, PIT[1]), vol: .9 }); window.CLUB && window.CLUB.hype && window.CLUB.hype(); const m = people.find(c => c.mosher); if (m) talk(m, 'GOOOOO!', 1.5) }
      else if (pitMode === 'charge' || pitMode === 'circle') { pitMode = 'mosh'; pitModeT = 25 + Math.random() * 20 }
      else if (E > .7 && roll < .5) { pitMode = 'circle'; pitModeT = 14 + Math.random() * 8; A.toast('🌀 Circle pit!'); const m = people.find(c => c.mosher); if (m) talk(m, 'CIRCLE PIT! ☝️🌀', 2.5) }
      else if (E > .75 && roll < .75 && people.filter(c => c.mosher).length >= 6) { pitMode = 'wall'; pitModeT = 6; A.toast('⚔️ Wall of death! The pit splits in two…'); const m = people.find(c => c.mosher); if (m) talk(m, 'Open it up! WALL OF DEATH!', 3) }
      else pitModeT = 15 + Math.random() * 15 } }
  else { pitMode = 'mosh'; pitModeT = 20 }
  if (pit !== pitWas) { pitWas = pit; people.forEach(c => { c.mosher = pit && c.clubber && c.danceSpot && Math.hypot(c.danceSpot[0] - PIT[0], c.danceSpot[1] - PIT[1]) < PIT[2] && Math.random() < .8 }); if (pit) { A.toast('🤘 The middle of the floor has turned into a mosh pit!'); snd('cheer', { at: new THREE.Vector3(PIT[0], 1.4, PIT[1]), vol: .6 }) } }
  else if (pit) people.forEach(c => { if (c.mosher === undefined && c.clubber && c.danceSpot) c.mosher = Math.hypot(c.danceSpot[0] - PIT[0], c.danceSpot[1] - PIT[1]) < PIT[2] && Math.random() < .8 });
  playerPush(dt); collide(dt); goreTick(dt); statusTick(dt);
  for (let i = people.length - 1; i >= 0; i--) { const c = people[i];
    if (c.sayT > 0) { c.sayT -= dt; if (c.sayT <= 0) { c.say = null; drawBubble(c) } }
    if (c.carried) { const wp = c.g.getWorldPosition(new THREE.Vector3()); carryCollide(c, wp, dt); c.cv.copy(wp).sub(c.cPrev).divideScalar(Math.max(dt, 1e-3)); c.cPrev.copy(wp); if (c.av) DANCE.pose(c, 'stagger', performance.now() / 120, 1, 0); if (c.carried === 'screen') { c.bubble.visible = false; c._bh = true } else c.bubble.lookAt(camP); continue }
    if (c._bh) { c._bh = false; drawBubble(c) }
    physics(c, dt, i); moodTick(c, dt); doorCheck(c);
    if (c.pushed > 0) { c.pushed -= dt; stagger(c, dt);
      if (c.pushed <= 0) { if (c.av) c.av.wrap.rotation.set(0, 0, 0); if (c.anchor && !c.mosher && c.state !== 'leaving' && c.g.position.distanceTo(c.anchor) > .25) c.path = [c.anchor.clone()]; c.anchor = null }
      c.bubble.lookAt(camP); continue }
    if (c.grudge && fightTick(c, dt)) { c.bubble.lookAt(camP); continue }
    if ((BAR.on || c.staff) && barTick(c, dt, i)) { c.bubble.lookAt(camP); continue }
    if (c.state === 'booth' && npcExtraTick(c, dt, i)) { c.bubble.lookAt(camP); continue }
    if (c.storyDance > 0) { c.storyDance -= dt; groove(c, 2, performance.now() / 1000, i); if (c.storyDance <= 0) leave(c); c.bubble.lookAt(camP); continue }
    const tgt = c.path[0];
    if (tgt) { const d = tgt.clone().sub(c.g.position); d.y = 0; const L = d.length(), sp = (c.thief && c.state === 'leaving' ? (c.running ? 2.5 : 1.4) : c.ejected ? 1.9 : 1) * dt; if (c.thief && c.state === 'leaving' && !c.caught && !c.running) thiefRun(c);
      if (L <= sp) { c.g.position.copy(tgt); c.path.shift() } else { d.multiplyScalar(sp / L); c.g.position.add(d); c.g.rotation.y = Math.atan2(d.x, d.z) }
      const was = Math.sin(c.walk || 0); c.walk = (c.walk || 0) + dt * 6.2; const s = Math.sin(c.walk) * .45; if ((was < 0) !== (s < 0) && A.SFX) snd('step', { obj: c.g, vol: .18, rate: .9 + Math.random() * .2 });
      c.legL.rotation.x = s; c.legR.rotation.x = -s; c.armL.rotation.x = -s * .6; c.armR.rotation.x = s * .6; if (c.av) poseAvatar(c, s * 1.4);
    } else {
      c.legL.rotation.x = c.legR.rotation.x = c.armL.rotation.x = c.armR.rotation.x = 0;
      if (c.state === 'walkin') { c.state = 'wait'; drawBubble(c); A.ui(); if (c.slot === 0) { talk(c, pick(['Hiya!', 'Alright?', 'Morning!', 'Hey there.']) + ' ' + reqText(c), 5); if (C.gig && SH && !SH.def.dj && Math.random() < .2 + C.gig.promo * .12) setTimeout(() => gigChat(c), 7000); if (c.req.type === 'hum') setTimeout(() => hum(c), 1800) } }
      if (c.state === 'leaving') { if (c.thief && !c.caught && SH) { SH.stolen += 8; addCash(-Math.min(8, C.cash)); A.toast('Someone walked out with a record! £8 off your takings.'); snd('no', { vol: .5 }) } [c.hit, c.bubble].forEach(o => { const k = A.pickables.indexOf(o); if (k >= 0) A.pickables.splice(k, 1) }); A.scene.remove(c.g); disposePerson(c); people.splice(i, 1); continue }
      const lvl = onAir() ? (c.clubber && DJ && DJ.self ? DJ.lvl : c.npc ? c.npc.vibe : c.state === 'wait' || c.state === 'upsell' ? (c.vibe === -1 ? -1 : c.vibe === 1 || c.dancer ? 2 : 1) : c.dancer ? 2 : 1) : 0;
      if (c.state === 'browse') { c.browseT -= dt; const look = Math.sin(performance.now() / (c.thief ? 300 : 900) + i) * (c.thief ? .8 : .3); if (lvl) groove(c, lvl, performance.now() / 1000, i); else { if (c.av) { poseAvatar(c, 0, look); c.av.wrap.position.y = 0; c.av.wrap.rotation.y = 0 } else c.head.rotation.y = look }
        if (c.browseT <= 0 && browseNext(c)) { }
        else if (c.browseT <= 0) { if (!c.thief && !c.bored) { if (has('bargain') && SH) { addCash(1.5); SH.comm += 1.5; snd('till', { at: TILLP(), vol: .5 }); talk(c, 'Grabbed one from the bargain bin! +£1.50', 2) } else talk(c, pick(['Cheers!', 'Might come back for that.', 'Nice shop!']), 2); if (Math.random() < .5) addReturn() } c.state = 'leaving'; c.path = areaAt(c.g.position.x) !== 'shop' ? [...route(c.g.position, new THREE.Vector3(-1.2, 0, -1.6)), ...exitPath(c).slice(1)] : exitPath(c); const k = A.pickables.indexOf(c.hit); if (k >= 0 && !c.thief) A.pickables.splice(k, 1) } }
      else { const fa = c.state === 'browse' && c.faceAt && camP.distanceTo(c.g.position) > 2.2 ? c.faceAt : camP, want = Math.atan2(fa.x - c.g.position.x, fa.z - c.g.position.z); let df = want - c.g.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); c.g.rotation.y += df * Math.min(1, dt * 3);
        if (c.av && c.walk) { poseAvatar(c, 0); c.walk = 0 } c.head.position.y = c.look.h * .87 + Math.sin(performance.now() / 600 + i) * .004;
        if (lvl) { groove(c, lvl, performance.now() / 1000, i); c.grooving = true } else if (c.grooving) { c.grooving = false; groove(c, 0, 0, i); if (c.av) poseAvatar(c, 0) } }
      if (c.drunk) drunkFX(c, i);
    }
    c.bubble.lookAt(camP);
  }
  if (ticket && A.xr()) { const left = A.ctrls.find(s => s.src && s.src.handedness === 'left') || A.ctrls[1]; if (left && ticket.parent !== left.grip) left.grip.add(ticket); drawTicket() }
  else if (ticket) ticket.visible = false;
}

/* ---------------------------------------------------------------
   BROWSERS USE THE WHOLE SHOP: some wander into The Stacks or the listening room, some just pick a record off the
   shelf and bring it to the till, and some ask to use the listening booth and play something themselves.
   --------------------------------------------------------------- */
const areaAt = x => x < -6 ? 'hall' : x > 6 ? 'room' : 'shop';
function route(from, to) { const V = (x, z) => new THREE.Vector3(x, 0, z), a = areaAt(from.x), b = areaAt(to.x), pts = [];
  if (a !== b) { if (a === 'hall') pts.push(V(-6.7, -5), V(-5.2, -5)); if (a === 'room') pts.push(V(6.8, -4.5), V(5.2, -4.5)); if (b === 'hall') pts.push(V(-5.2, -5), V(-6.7, -5)); if (b === 'room') pts.push(V(5.2, -4.5), V(6.8, -4.5)) }
  pts.push(to.clone ? to.clone() : V(to[0], to[1])); return pts }
function stacksSpot() { const cs = (A.crates || []).filter(c => c.g && c.list && c.list.length); if (!cs.length || !A.HALL || !A.HALL.ok) return null; for (let k = 0; k < 12; k++) { const c = pick(cs), cp = c.g.getWorldPosition(new THREE.Vector3()), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(c.g.getWorldQuaternion(new THREE.Quaternion())), p = cp.clone().addScaledVector(fwd, .85); p.y = 0; if (p.x < -6.6 && (!A.walkable || A.walkable(p.x, p.z))) { p.look = cp; return p } } return null }
function roomSpot() { const P = A.platter, base = P ? P.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(9, 0, -4.5), c = new THREE.Vector3(8.5, 0, -4.5), d = c.clone().sub(base.setY(0)); d.y = 0; if (d.length() < .01) d.set(-1, 0, 0); const p = base.clone().add(d.normalize().multiplyScalar(.75)); p.y = 0; return p }
function browsePlan() { const n = 1 + Math.floor(Math.random() * 3), out = [];
  for (let i = 0; i < n; i++) { const w = wpick({ shop: 3, stacks: A.HALL && A.HALL.ok ? 2.2 : 0, room: 1.2, bargain: .7 }); const p = w === 'stacks' ? stacksSpot() : w === 'room' ? roomSpot().add(new THREE.Vector3((Math.random() - .5) * .8, 0, (Math.random() - .5) * 1.2)) : w === 'bargain' ? new THREE.Vector3(3.6, 0, -1.9) : (() => { const s = pick(BROWSE_SPOTS); return new THREE.Vector3(s[0], 0, s[1]) })(); if (p) out.push({ p, w }) }
  return out }
function browseNext(c) { // called when a browser finishes looking at one spot. true = it's handled
  if (c.thief || c.clubber || !SH || SH.def.dj) return false;
  if (c.stops && c.stops.length) { const s = c.stops.shift(); c.path = route(c.g.position, s.p); c.browseT = 10 + Math.random() * 14; c.lastArea = s.w;
    c.faceAt = s.w === 'room' ? (A.platter ? A.platter.getWorldPosition(new THREE.Vector3()) : null) : s.w === 'stacks' ? s.p.look || null : null;
    if (s.w === 'stacks' && Math.random() < .3) setTimeout(() => talk(c, pick(['Ooh, The Stacks!', 'Time for a proper dig.', 'Let’s see what’s back here…']), 2), 600); return true }
  if (c.decided) return false; c.decided = true;
  const r = Math.random(), boothOK = (!A.playing || has('booth2')) && !(DJ && DJ.on) && SH.serving;
  if (boothOK && r < (c.lastArea === 'room' ? .45 : .16) && joinQueue(c, 'booth')) return true;
  const u = (C.stock || []).length && Math.random() < .45 ? usedChoice() : null;
  if (u && SH.serving) { const al = stockAl(u.s); if (Math.random() < u.ok) { if (joinQueue(c, 'buy', al, u.s)) return true } else { talk(c, pick([`${money(u.s.p)} for “${al.t}”? You’re having a laugh.`, `Bit steep, that one.`, `${money(u.s.p)}?! It’s only ${u.s.g}!`]), 2.4); return false } }
  if (r < .55 && SH.serving && joinQueue(c, 'buy')) return true;
  if (c.path && c.path.length === 0 && areaAt(c.g.position.x) !== 'shop') { c.path = route(c.g.position, new THREE.Vector3(-1.2, 0, -1.6)); c.browseT = .1; c.stops = []; return true }
  return false }
function shelfRecord(c) { const pool = A.ALL.filter(a => !a.single && a.n >= 2 && !(A.isOut && A.isOut(a.key))); return pool.length ? pick(pool.slice(0, 1500)) : null }
function holdRecord(c, al) { if (c.recProp) c.g.remove(c.recProp); if (!al) { c.recProp = null; return } const m = new THREE.Mesh(new THREE.PlaneGeometry(.27, .27), new THREE.MeshBasicMaterial({ map: A.tex(al), side: THREE.DoubleSide })); A.wantCover && A.wantCover(al); const h = (c.av ? c.av.h : c.look.h) || 1.7; m.position.set(0, h * .55, .2); c.g.add(m); c.recProp = m }
function joinQueue(c, type, al0, used) {
  if (!SH || SH.def.dj || !SH.serving || SH.queue.length >= SPOTS.length) return false;
  const al = type === 'buy' ? (al0 || shelfRecord(c)) : null; if (type === 'buy' && !al) return false;
  c.browser = false; c.state = 'walkin'; c.slot = SH.queue.length; SH.queue.push(c); c.p = 1; c.patMax = SH.def.patience * (c.kind.pat || 1) * 1.25; c.help = 0; c.clues = 0; c.chatted = c.asked = false;
  c.req = type === 'buy' ? { type: 'buy', base: 3, short: `Buying: ${al.t}`, answer: al, g: gOf(al), text: `${pick(['Just this one, please!', 'I’ll take this, cheers.', 'Found it! How much is it?', 'Can I get this one?'])} “${al.t}” by ${al.a}.`, accept: () => [1, ''] }
    : { type: 'booth', base: 2, short: 'Listening booth?', text: pick(['Mind if I have a listen in the booth first?', 'Can I try something in the listening booth?', 'Is the listening booth free? I want to hear something.']), accept: () => [0, ''] };
  if (type === 'buy') { holdRecord(c, al); c.req.used = used || null; if (used) { c.req.short = `Used: ${al.t} (${money(used.p)})`; c.req.text = `I’ll take this one from the used crate: “${al.t}”, ${used.g}, ${money(used.p)}.` } talk(c, pick(['Right, this one.', 'Sold!', 'Got to have it.']), 1.6) }
  const pts = route(c.g.position, new THREE.Vector3(-1.85, 0, -4.2)); pts.push(new THREE.Vector3(-3.9, 0, -4.15), new THREE.Vector3(SPOTS[c.slot][0], 0, SPOTS[c.slot][1])); c.path = pts;
  drawBubble(c); drawBoard(); hud(); A.ui(); return true }
function unqueue(c) { SH.queue = SH.queue.filter(x => x !== c); SH.queue.forEach((x, k) => { if (x.slot !== k) { x.slot = k; x.path = [new THREE.Vector3(SPOTS[k][0], 0, SPOTS[k][1])]; if (x.state === 'wait') x.state = 'walkin' } }) }
function ringUp(c) { if (!c || c.req.type !== 'buy' || c.state !== 'wait') return; const al = c.req.answer, U = c.req.used, pr = U ? U.p : priceOf(al), comm = U ? pr : Math.round(pr * .1 * 100) / 100, tip = Math.round((.3 + Math.random() * 1.2) * SH.def.tipX * 100) / 100;
  if (U) { C.stock = (C.stock || []).filter(s => s !== U); drawUsed(); save() }
  SH.comm += comm; SH.tips += tip; addCash(comm + tip); snd('till', { at: TILLP(), vol: .7 }); floatText(c, `+${money(comm + tip)}`, '#5bd17a'); finishCustomer(c, 1, tip, 'shelf'); addXP(2, pos(c));
  talk(c, U && U.gem ? `A ${U.g} rare pressing for ${money(pr)}? You’ve made my year!` : `${money(pr)}? Bargain. Cheers!`, 2); holdRecord(c, null); c.state = 'paid'; setTimeout(() => leave(c), 1500); hud() }
function allowBooth(c, al) { if (!c || c.req.type !== 'booth' || c.state !== 'wait') return; unqueue(c); c.state = 'booth'; c.browser = true; c.booth = { al: al || shelfRecord(c), t: 0, played: false };
  talk(c, al ? `Ooh, “${al.t}”? Go on then!` : pick(['Cheers! Won’t be long.', 'Ta! Back in a bit.', 'Brilliant, thanks!']), 2); c.path = route(c.g.position, roomSpot()); drawBubble(c); drawBoard(); hud(); A.ui() }
function npcExtraTick(c, dt, i) { // the listening booth visit
  if (c.state !== 'booth' || c.path.length) return false; const b = c.booth; if (!b) return false;
  if (!b.played) { b.played = true; if (A.playing && has('booth2')) { b.phones = true; talk(c, `Headphones on: “${b.al ? b.al.t : 'something'}”…`, 2.5) } else if (!A.playing && A.platter && A.playVirtual && b.al) { A.playVirtual(A.platter, b.al, null); b.mine = true; talk(c, `Let’s hear “${b.al.t}”…`, 2.5) } else talk(c, 'Oh, something’s already on. I’ll listen to this.', 2.4) }
  b.t += dt; const P = A.platter ? A.platter.getWorldPosition(new THREE.Vector3()) : null; if (P) c.g.rotation.y = Math.atan2(P.x - c.g.position.x, P.z - c.g.position.z);
  groove(c, 1, performance.now() / 1000, i); if (b.t > 8 && !b.said) { b.said = true; talk(c, pick(['Ooh, this is good.', 'Hmm, not sure about this bit.', 'What a tune!', 'Bit of alright, this.']), 2.2) }
  if (b.t > 34 + (i % 5) * 4) { const buy = Math.random() < .55; if (b.mine && A.playing && A.playing.al === b.al) A.stop(); c.booth = null; c.state = 'browse'; c.decided = true;
    if (buy && joinQueue(c, 'buy', b.al)) talk(c, 'Sold! I’m having it.', 2); else { talk(c, pick(['Not for me. Thanks though!', 'Nah, I’ll leave it.']), 2); c.state = 'browse'; c.browseT = 0; c.stops = [] } }
  return true }

/* ===============================================================
   WEATHER: every day has its own weather (seasonal). Rain brings in browsers who linger, sunny Saturdays are rammed,
   snow keeps people home but the ones who come tip well. You can see it through the shop window.
   =============================================================== */
const WX = { sun: { ico: '☀️', n: 'Sunny' }, cloud: { ico: '☁️', n: 'Cloudy' }, rain: { ico: '🌧', n: 'Rain' }, snow: { ico: '❄️', n: 'Snow' } };
function wxFor(day) { const d = dateOf(day), m = d.getMonth(); let h = Math.sin((day + 1) * 12.9898 + ((C.start || 0) % 997) * .013) * 43758.5453; h -= Math.floor(h);
  const t = (m === 11 || m <= 1) ? { snow: .18, rain: .38, cloud: .3, sun: .14 } : (m >= 5 && m <= 7) ? { sun: .5, cloud: .25, rain: .25 } : { sun: .25, cloud: .35, rain: .4 };
  let acc = 0; for (const [k, p] of Object.entries(t)) { acc += p; if (h < acc) return k } return 'cloud' }
const wxNow = () => sandbox() && C.wxForce ? C.wxForce : wxFor(C.cal.day), wxStr = () => `${WX[wxNow()].ico} ${WX[wxNow()].n}`;
function wxApply(def) { const w = wxNow(), sat = weekday(C.cal.day) === 6;
  if (w === 'rain') { def.browse = (def.browse || 0) + 1; def.patience *= 1.12; def.n = Math.max(3, def.n - 1) }
  else if (w === 'sun' && sat) { def.n += 2; def.queue = Math.min(5, (def.queue || 1) + 1); def.tipX *= 1.05 }
  else if (w === 'snow') { def.n = Math.max(3, def.n - 2); def.tipX *= 1.15 } }
let wxMesh = null, wxTex = null, wxKind = '', rainSnd = null;
function drawWeather() { const w = wxNow(); if (w === wxKind && wxMesh) return; wxKind = w;
  if (!wxMesh) { const c = document.createElement('canvas'); c.width = 256; c.height = 256; wxTex = new THREE.CanvasTexture(c); wxTex.wrapS = wxTex.wrapT = THREE.RepeatWrapping;
    wxMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.5), new THREE.MeshBasicMaterial({ map: wxTex, transparent: true, depthWrite: false, toneMapped: false })); wxMesh.position.set(0, 1.25, -.015); wxMesh.rotation.y = Math.PI; A.scene.add(wxMesh) }
  const x = wxTex.image.getContext('2d'); x.clearRect(0, 0, 256, 256);
  if (w === 'rain') { x.strokeStyle = 'rgba(200,220,255,.55)'; x.lineWidth = 1.4; for (let i = 0; i < 90; i++) { const a = Math.random() * 256, b = Math.random() * 256; x.beginPath(); x.moveTo(a, b); x.lineTo(a - 4, b + 22); x.stroke() } }
  else if (w === 'snow') { x.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 70; i++) { x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.4, 0, 7); x.fill() } }
  else if (w === 'sun') { const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, 'rgba(255,240,180,.22)'); g.addColorStop(1, 'rgba(255,240,180,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256) }
  wxTex.needsUpdate = true; wxMesh.visible = w !== 'cloud';
  if (rainSnd) { try { rainSnd.stop() } catch (e) {} rainSnd = null } if (w === 'rain' && A.SFX) rainSnd = A.SFX.play('rainloop', { at: new THREE.Vector3(0, 1.4, .2), vol: .25, loop: true }) }
function umbrella(c) { const g = new THREE.Group(), col = pick([0x1d3857, 0xb3122a, 0x2e7d4f, 0x111111, 0xffd23f, 0x7a3fb0]);
  const can = new THREE.Mesh(new THREE.ConeGeometry(.5, .22, 10, 1, true), new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: .5 })); can.position.y = .7; g.add(can);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .85, 6), new THREE.MeshStandardMaterial({ color: 0x333333 })); sh.position.y = .3; g.add(sh);
  const h = (c.av ? c.av.h : c.look.h) || 1.7; g.position.set(.12, h * .62, .05); c.g.add(g); c.umb = g;
  setTimeout(() => { if (c.umb) { c.g.remove(c.umb); c.umb = null; if (Math.random() < .5) talk(c, pick(['Phew, dry at last.', '*shakes umbrella*', 'Sorry, I’m dripping everywhere!']), 1.8) } }, 3500) }
function wxTick(dt) { people.forEach(c => { if (c.umb) c.umb.visible = true }); if (!wxMesh || !wxMesh.visible) return; const sp = wxKind === 'rain' ? 1.6 : wxKind === 'snow' ? .12 : 0; wxTex.offset.y += dt * sp; if (wxKind === 'snow') wxTex.offset.x = Math.sin(performance.now() / 2000) * .05 }
const WX_LINES = { rain: ['Absolutely chucking it down out there.', 'I’m drenched! Mind if I dry off in here?', 'Perfect weather for digging through records.'], snow: ['It’s snowing! Proper snow!', 'Brr. Worth the trek for records though.'], sun: ['Gorgeous out today!', 'Too nice to be indoors. But… records.'] };

/* ===============================================================
   THE SHOP CAT: Side B. Sleeps on the counter (or her bed), wanders about, says hello to customers, and now and then
   knocks a record off a rack. Tap her for a fuss. Tap a fallen record to put it back.
   =============================================================== */
const CAT = { g: null, st: 'sleep', t: 8, to: null, legs: [], tail: null, head: null, purr: 0, fallen: [] };
function buildCat() {
  const g = CAT.g = new THREE.Group(), fur = new THREE.MeshStandardMaterial({ color: 0x2b2420, roughness: .95 }), white = new THREE.MeshStandardMaterial({ color: 0xf2ece2, roughness: .95 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), fur); body.scale.set(1, .85, 1.75); body.position.y = .2; g.add(body);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), white); chest.position.set(0, .18, .15); g.add(chest);
  const head = CAT.head = new THREE.Group(); head.position.set(0, .3, .2); g.add(head);
  const sk = new THREE.Mesh(new THREE.SphereGeometry(.085, 14, 10), fur); sk.scale.set(1.05, .92, .95); head.add(sk);
  const muz = new THREE.Mesh(new THREE.SphereGeometry(.04, 10, 8), white); muz.position.set(0, -.025, .065); head.add(muz);
  [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.ConeGeometry(.032, .07, 4), fur); e.position.set(s * .05, .08, 0); e.rotation.z = -s * .25; head.add(e);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.013, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc8e04a })); eye.position.set(s * .033, .015, .075); head.add(eye); (CAT.eyes = CAT.eyes || []).push(eye) });
  for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.018, .016, .16, 6), i < 2 ? white : fur); l.geometry.translate(0, -.08, 0); l.position.set(i % 2 ? .06 : -.06, .17, i < 2 ? .12 : -.12); g.add(l); CAT.legs.push(l) }
  const tail = CAT.tail = new THREE.Group(); tail.position.set(0, .24, -.2); g.add(tail); const tm = new THREE.Mesh(new THREE.CylinderGeometry(.016, .012, .26, 6), fur); tm.geometry.translate(0, .13, 0); tail.add(tm); tail.rotation.x = -.6;
  const hit = new THREE.Mesh(new THREE.BoxGeometry(.3, .35, .5), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .2; hit.userData = { type: 'cat' }; g.add(hit); A.pickables.push(hit);
  A.scene.add(g); catSleepSpot(); CAT.st = 'sleep'; CAT.t = 20 }
function catBed() { if (!has('catbed')) return null; if (!CAT.bed) { const b = CAT.bed = new THREE.Group(); const r = new THREE.Mesh(new THREE.TorusGeometry(.2, .07, 8, 18), new THREE.MeshStandardMaterial({ color: 0x8e2a3a, roughness: .9 })); r.rotation.x = -Math.PI / 2; r.position.y = .07; b.add(r); const c = new THREE.Mesh(new THREE.CircleGeometry(.2, 18), new THREE.MeshStandardMaterial({ color: 0xe8d8c0 })); c.rotation.x = -Math.PI / 2; c.position.y = .04; b.add(c); b.position.set(-3.05, 0, -3.0); A.scene.add(b) } return CAT.bed.position }
function catSleepSpot() { const bed = catBed(); const p = bed && Math.random() < .7 ? bed.clone().setY(.02) : new THREE.Vector3(-5.25, 1.03, -1.85); CAT.g.position.copy(p); CAT.g.rotation.y = Math.random() * 6.3 }
function catFloorSpot() { for (let k = 0; k < 10; k++) { const p = new THREE.Vector3(-4.8 + Math.random() * 9.6, 0, -7.6 + Math.random() * 6.4); if (!A.walkable || A.walkable(p.x, p.z)) return p } return new THREE.Vector3(0, 0, -4) }
function catTick(dt) {
  if (!CAT.g) return; const g = CAT.g, p = g.position, t = performance.now() / 1000; CAT.t -= dt; if (CAT.purr > 0) CAT.purr -= dt;
  CAT.tail.rotation.z = Math.sin(t * (CAT.st === 'sleep' ? .6 : 2.2)) * (CAT.st === 'sleep' ? .15 : .5);
  const walk = (tgt, sp) => { const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz); if (d < .1) return true; if (p.y > .05) { p.y = 0; p.x += dx / d * .4; p.z += dz / d * .4 } p.x += dx / d * sp * dt; p.z += dz / d * sp * dt; g.rotation.y = Math.atan2(dx, dz); CAT.legs.forEach((l, i) => l.rotation.x = Math.sin(t * 12 + (i === 0 || i === 3 ? 0 : Math.PI)) * .5); return false };
  const sit = () => { CAT.legs.forEach(l => l.rotation.x = 0) };
  if ((DJ && DJ.on || SH && SH.def.rsd && SH.rsdOpen) && CAT.st !== 'sleep') { CAT.st = 'sleep'; CAT.t = 60; catSleepSpot(); CAT.g.position.set(-5.25, 1.03, -1.85) }
  if (CAT.st === 'sleep') { if ((DJ && DJ.on || SH && SH.def.rsd) && CAT.t < 5) CAT.t = 30; g.scale.y = .78 + Math.sin(t * 1.4) * .02; CAT.head.rotation.x = .5; CAT.eyes && CAT.eyes.forEach(e => e.scale.y = .15); sit();
    if (CAT.t <= 0) { g.scale.y = 1; CAT.head.rotation.x = 0; CAT.eyes.forEach(e => e.scale.y = 1); const r = Math.random(); const cust = people.filter(c => !c.clubber && c.state !== 'leaving' && areaAt(c.g.position.x) === 'shop');
      if (r < .2 && A.racks && A.racks.length && !(DJ && DJ.on)) { const rk = pick(A.racks.filter(r => r.g && r.g.visible)); if (rk) { const rp = rk.g.getWorldPosition(new THREE.Vector3()), f = new THREE.Vector3(0, 0, 1).applyQuaternion(rk.g.getWorldQuaternion(new THREE.Quaternion())); CAT.to = rp.addScaledVector(f, .55).setY(0); CAT.rack = rk; CAT.st = 'mischief'; CAT.t = 25 } }
      else if (r < .5 && cust.length) { CAT.cust = pick(cust); CAT.st = 'visit'; CAT.t = 25 } else { CAT.to = catFloorSpot(); CAT.st = 'wander'; CAT.t = 20 } } return }
  if (CAT.st === 'wander') { if (walk(CAT.to, .45) || CAT.t <= 0) { sit(); CAT.st = 'sit'; CAT.t = 4 + Math.random() * 8 } return }
  if (CAT.st === 'sit') { sit(); CAT.head.rotation.y = Math.sin(t * .5) * .6; if (CAT.t <= 0) { if (Math.random() < .4) { CAT.st = 'sleep'; CAT.t = 25 + Math.random() * 40; catSleepSpot() } else { CAT.to = catFloorSpot(); CAT.st = 'wander'; CAT.t = 20 } } return }
  if (CAT.st === 'visit') { const c = CAT.cust; if (!c || !people.includes(c) || c.state === 'leaving' || CAT.t <= 0) { CAT.st = 'sit'; CAT.t = 2; return } const cp = c.g.position.clone(); cp.x += .35;
    if (walk(cp, .55)) { sit(); if (!CAT.said) { CAT.said = true; talk(c, pick(['Aww, a cat!', 'Hello, gorgeous!', 'Is she yours? She’s lovely!', 'Who’s a good kitty?']), 2); snd('meow', { obj: g, vol: .45 }); if (c.p != null) c.p = Math.min(1, c.p + .08) } if (CAT.t < 18) { CAT.said = false; CAT.st = 'sit'; CAT.t = 5 } } return }
  if (CAT.st === 'mischief') { if (walk(CAT.to, .5) || CAT.t <= 0) { sit(); CAT.st = 'sit'; CAT.t = 6; catKnock(CAT.rack) } return }
}
function catKnock(rk) { if (!rk || !rk.list || !rk.list.length) return; const al = pick(rk.list), m = new THREE.Mesh(new THREE.PlaneGeometry(.31, .31), new THREE.MeshStandardMaterial({ map: A.tex(al), side: THREE.DoubleSide, roughness: .6 }));
  const p = CAT.g.position.clone(); m.position.set(p.x + (Math.random() - .5) * .4, .006 + CAT.fallen.length * .001, p.z + .25); m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.3); m.userData = { type: 'fallen', al }; A.scene.add(m); A.pickables.push(m); CAT.fallen.push(m);
  snd('flip', { obj: m, vol: .6, rate: .8 }); snd('meow', { obj: CAT.g, vol: .35, rate: 1.2 }); const w = people.find(c => c.state !== 'leaving' && c.g.position.distanceTo(p) < 4); if (w) talk(w, pick(['Ha! The cat knocked a record off!', 'Oops, kitty!', 'She did that on purpose.']), 2.2);
  A.toast(`🐈 Side B knocked “${al.t}” off the rack. Tap it to put it back.`) }
function fallenPick(h, hit) { const m = hit.object, i = CAT.fallen.indexOf(m); if (i >= 0) CAT.fallen.splice(i, 1); const k = A.pickables.indexOf(m); if (k >= 0) A.pickables.splice(k, 1); A.scene.remove(m); m.material.dispose(); m.geometry.dispose(); snd('flip', { vol: .5 }); popAdd(.1); A.toast('Back on the rack. Tidy!') }
function catPick() { CAT.purr = 3; snd('purr', { obj: CAT.g, vol: .7 }); for (let k = 0; k < 3; k++) setTimeout(() => heart(CAT.g.position.clone().add(new THREE.Vector3((Math.random() - .5) * .2, .45 + k * .05, 0))), k * 250);
  if (CAT.st === 'sleep') { CAT.head.rotation.x = .2 } A.toast(pick(['🐈 Purrrrr…', '🐈 Side B headbutts your hand.', '🐈 She rolls over for a belly rub. It’s a trap.', '🐈 Mrrp!'])); C.pets = (C.pets || 0) + 1 }
let heartTex = null;
function heart(at) { heartTex = heartTex || A.canvasTex(64, 64, x => { x.fillStyle = '#ff5f8f'; x.font = '52px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('♥', 32, 36) }); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, transparent: true, depthTest: false })); sp.scale.setScalar(.1); sp.position.copy(at); A.scene.add(sp); let t = 0;
  KICK.fx = (KICK.fx || []).concat([dt => { t += dt; sp.position.y += dt * .25; sp.material.opacity = Math.max(0, 1 - t); if (t > 1) { A.scene.remove(sp); sp.material.dispose(); return true } return false }]) }

/* ===============================================================
   REVIEWS: The Nantwich Needle reviews every DJ night and gig. Good reviews bring bigger crowds for a week.
   =============================================================== */
const PAPER = 'The Nantwich Needle';
function reviewNight(out, night) {
  const energy = DJ && DJ.self ? (DJ.energy || .5) : .5 + Math.random() * .25 + (has('sound') ? .1 : 0) + (night && night.band ? .08 : 0);
  const b = out.bar || {}, crowd = Math.min(1, (out.heads || 0) / 18);
  let sc = 1 + energy * 2.2 + crowd * 1.2 + (b.served ? Math.min(.6, b.served / 25) : 0) - (b.fights || 0) * .22 - (b.refused > 4 ? .2 : 0) + (b.bouncer ? .15 : 0) + (has('floor') ? .15 : 0);
  const stars = Math.max(1, Math.min(5, Math.round(sc))), name = (night && night.name) || 'last night';
  const H = { 5: ['Nantwich has a new favourite night out', 'Unmissable. Just go.', 'The best night in Cheshire, in a record shop'], 4: ['A proper night out', 'Sweaty, loud and brilliant', 'Get your tickets early'], 3: ['Decent tunes, room to grow', 'A fun night with a few wobbles', 'Worth a look'], 2: ['Not quite there yet', 'Patchy, with flashes of promise'], 1: ['Avoid', 'A night to forget'] }[stars];
  const bits = [energy > .75 ? 'The floor was packed and bouncing all night.' : energy > .5 ? 'The crowd got going after a slow start.' : 'The dancefloor never really caught fire.',
    (b.fights || 0) > 2 ? `There was a bit too much trouble: ${b.fights} scuffles${b.bouncer ? ', though the bouncer kept a lid on it' : ' and nobody on the door to sort it'}.` : (b.fights ? 'One or two pushing matches, nothing serious.' : 'Friendly crowd, not a hint of trouble.'),
    b.served ? `The bar did a roaring trade (${b.served} drinks)${b.barman ? ' and the staff were quick' : ', though the queue for a pint could be long'}.` : 'Shame about the bar: we barely saw a drink served.',
    night && night.band ? `${night.band.name} were tight and loud.` : DJ && DJ.self ? 'The owner on the decks knew exactly what this crowd wanted.' : `${djHire().name} played a smart set.`];
  const r = { day: C.cal.day, stars, head: pick(H), body: bits.join(' '), night: name }; C.reviews = [r, ...(C.reviews || [])].slice(0, 12); C.revBuzz = { stars, until: C.cal.day + 7 }; C.newReview = true; save(); drawPaper(); return r }
let paperM = null;
function drawPaper() { const r = C.reviews && C.reviews[0]; if (!r) { if (paperM) paperM.visible = false; return }
  if (!paperM) { const c = document.createElement('canvas'); c.width = 384; c.height = 512; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; paperM = new THREE.Mesh(new THREE.PlaneGeometry(.26, .346), new THREE.MeshStandardMaterial({ map: t, roughness: .9 })); paperM.rotation.set(-Math.PI / 2, 0, .2); paperM.position.set(-5.05, 1.036, -1.5); paperM.userData = { type: 'paper' }; A.scene.add(paperM); A.pickables.push(paperM) }
  const x = paperM.material.map.image.getContext('2d'), W = 384, H = 512; x.fillStyle = '#efe9dc'; x.fillRect(0, 0, W, H); x.fillStyle = '#111'; x.textAlign = 'center'; x.font = '900 34px Georgia,serif'; x.fillText(PAPER.replace('The ', 'THE '), W / 2, 50, 360); x.fillRect(16, 62, W - 32, 3); x.font = '13px Georgia,serif'; x.fillText(`${calStr(r.day)} · LIVE MUSIC & CLUB NIGHTS`, W / 2, 82);
  x.fillStyle = '#b3122a'; x.font = '40px serif'; x.fillText(starStr(r.stars), W / 2, 132); x.fillStyle = '#111'; x.font = 'bold 30px Georgia,serif';
  const wrap = (txt, y, size, lh, maxL) => { x.font = size; const words = txt.split(' '); let line = '', n = 0; for (const w of words) { if (x.measureText(line + w).width > W - 48) { x.fillText(line, W / 2, y + n * lh); line = ''; if (++n >= maxL) return y + n * lh } line += w + ' ' } x.fillText(line, W / 2, y + n * lh); return y + (n + 1) * lh };
  let y = wrap(`“${r.head}”`, 178, 'bold 28px Georgia,serif', 32, 3); x.font = 'italic 16px Georgia,serif'; x.fillText(`${r.night} at Scrobble Records`, W / 2, y + 6); x.textAlign = 'left'; x.font = '15px Georgia,serif';
  const words = r.body.split(' '); let line = '', yy = y + 40; for (const w of words) { if (x.measureText(line + w).width > W - 48) { x.fillText(line, 24, yy); line = ''; yy += 20; if (yy > H - 20) break } line += w + ' ' } if (yy <= H - 20) x.fillText(line, 24, yy);
  paperM.material.map.needsUpdate = true; paperM.visible = true }
const revX = () => C.revBuzz && C.cal.day <= C.revBuzz.until ? 1 + (C.revBuzz.stars - 3) * .1 : 1;
const starStr = n => '★'.repeat(n) + '☆'.repeat(5 - n);

/* ===============================================================
   LIVE BANDS: book a local band instead of a DJ. They set up a stage where the booth is, soundcheck, then play.
   =============================================================== */
const BANDS = [
  { id: 'band-indie', name: 'Live: The Weaver Kids', ico: '🎸', band: { name: 'The Weaver Kids', fee: 45 }, match: ['indie', 'alternative', 'indie rock'], seeds: ['Arctic Monkeys', 'The Strokes', 'The Libertines', 'Kaiser Chiefs', 'Bloc Party', 'The Coral'] },
  { id: 'band-metal', name: 'Live: Crewe Death Council', ico: '🤘', band: { name: 'Crewe Death Council', fee: 55 }, match: ['metal', 'thrash metal', 'death metal', 'heavy metal'], seeds: ['Metallica', 'Slayer', 'Pantera', 'Megadeth', 'Sepultura', 'Lamb of God'] },
  { id: 'band-punk', name: 'Live: The Nantwich Rejects', ico: '🧷', band: { name: 'The Nantwich Rejects', fee: 40 }, match: ['punk', 'punk rock', 'hardcore punk'], seeds: ['The Clash', 'Sex Pistols', 'Buzzcocks', 'The Damned', 'Ramones', 'Stiff Little Fingers'] },
  { id: 'band-folk', name: 'Live: The Cheshire Set', ico: '🪕', band: { name: 'The Cheshire Set', fee: 35 }, match: ['folk', 'indie folk', 'folk rock', 'acoustic'], seeds: ['Fleet Foxes', 'Laura Marling', 'Nick Drake', 'The Waterboys', 'Mumford & Sons', 'Bon Iver'] } ];
const JAZBAND = { id: 'band-jaz', name: 'Live: Static Cul-de-sac', ico: '🎤', band: { name: 'Static Cul-de-sac', fee: 0, story: true }, match: ['indie', 'alternative', 'punk'], seeds: ['Wet Leg', 'Sports Team', 'Fontaines D.C.', 'IDLES', 'The Cribs'] };
let STAGE = null, bandNPCs = [];
function buildStage() {
  if (STAGE) { STAGE.visible = true; return } const g = STAGE = new THREE.Group(); A.scene.add(g); const dark = A.M.black || A.M.woodDark, metal = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: .8, roughness: .3 });
  A.box(2.2, .3, 1.5, A.M.woodDark || dark, -1.6, .15, -7.55, g);
  // drum kit
  const drum = (r, h, x, y, z, rx = 0) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), new THREE.MeshStandardMaterial({ color: 0xb3122a, roughness: .4 })); d.position.set(x, y, z); d.rotation.x = rx; g.add(d); const s = new THREE.Mesh(new THREE.CircleGeometry(r * .98, 20), new THREE.MeshStandardMaterial({ color: 0xf2efe6 })); s.position.set(x, y + h / 2 + .001, z); s.rotation.x = -Math.PI / 2 + rx; g.add(s) };
  drum(.26, .4, -1.6, .55, -8.0, Math.PI / 2); drum(.14, .14, -1.85, .85, -7.75); drum(.13, .12, -1.38, .88, -7.8); drum(.16, .2, -1.15, .65, -7.6);
  [[-2.0, -7.95], [-1.15, -8.0]].forEach(([x, z]) => { const cy = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .01, 20), new THREE.MeshStandardMaterial({ color: 0xd4a72c, metalness: .9, roughness: .25 })); cy.position.set(x, 1.15, z); g.add(cy); const st = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .85, 6), metal); st.position.set(x, .72, z); g.add(st) });
  // amps
  [-2.55, -.65].forEach(x => { A.box(.5, .55, .32, dark, x, .575, -8.05, g); const gr = new THREE.Mesh(new THREE.PlaneGeometry(.42, .4), new THREE.MeshStandardMaterial({ color: 0x222226, roughness: 1 })); gr.position.set(x, .6, -7.889); g.add(gr) });
  // mic stand
  const ms = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1.45, 6), metal); ms.position.set(-1.6, 1.02, -6.95); g.add(ms); const mic = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: .6 })); mic.position.set(-1.6, 1.75, -6.95); g.add(mic);
  const banner = A.canvasTex(1024, 192, (x, w, h) => { x.fillStyle = '#0d0a14'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd23f'; x.font = '110px "Permanent Marker",cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('LIVE TONIGHT', w / 2, h / 2) });
  const bn = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .41), new THREE.MeshBasicMaterial({ map: banner, toneMapped: false })); bn.position.set(-1.6, 2.35, -8.3); g.add(bn); g.userData.banner = bn }
function guitarFor(c, col) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, roughness: .3, metalness: .1 }), wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: .6 });
  const lo = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .055, 20), m); lo.rotation.x = Math.PI / 2; lo.position.y = -.06; g.add(lo); const up = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .055, 20), m); up.rotation.x = Math.PI / 2; up.position.y = .13; g.add(up);
  const pg = new THREE.Mesh(new THREE.BoxGeometry(.12, .2, .06), new THREE.MeshStandardMaterial({ color: 0xf2efe6 })); pg.position.set(.03, 0, .002); g.add(pg);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(.05, .5, .03), wood); neck.position.y = .45; g.add(neck); const hd = new THREE.Mesh(new THREE.BoxGeometry(.07, .12, .03), wood); hd.position.y = .75; g.add(hd);
  for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(.003, .78, .003), new THREE.MeshBasicMaterial({ color: 0xdddddd })); st.position.set(-.015 + i * .01, .32, .032); g.add(st) }
  const h = (c.av ? c.av.h : c.look.h) || 1.7; g.position.set(.04, h * .52, .2); g.rotation.z = -1.0; c.g.add(g); return g }
function setupBand(n) { buildStage(); if (booth) booth.visible = false; const bn = n.band;
  if (STAGE.userData.banner) { const x = STAGE.userData.banner.material.map.image.getContext('2d'), w = 1024, h = 192; x.fillStyle = '#0d0a14'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd23f'; x.font = '96px "Permanent Marker",cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(bn.name.toUpperCase(), w / 2, h / 2, 980); STAGE.userData.banner.material.map.needsUpdate = true }
  const kind = KINDS.find(k => k.k === (n.id === 'band-metal' ? 'Metalhead' : n.id === 'band-punk' ? 'Punk' : n.id === 'band-folk' ? 'Indie kid' : 'Student')) || KINDS[0];
  const roles = [['guitar', -2.25, -7.3], ['bass', -.95, -7.3], ['drums', -1.6, -8.25]];
  bandNPCs = roles.map(([role, x, z]) => { const c = makeCustomer(newLook(kind), { ...kind, k: role === 'drums' ? `drums · ${bn.name}` : role === 'bass' ? `bass · ${bn.name}` : `guitar · ${bn.name}` }, pick(NAMES.filter(nm => !people.some(o => o.name === nm))), { npc: { vibe: 1, intro: '', spec: 'band' }, staff: 'band' });
    c.state = 'npc'; c.staff = 'band'; c.bandRole = role; c.req = { type: 'npc', text: bn.name, short: 'BAND', accept: () => [0, ''] }; c.g.position.set(x, .3, z); c.g.rotation.y = 0; c.path = []; c.feisty = false; c.mass = 1.4;
    c.instrCol = role === 'guitar' ? 0xd0141b : role === 'bass' ? 0x1d3857 : 0; drawBubble(c); return c });
  if (djFig) { djFig.kind = { ...djFig.kind, k: `vocals · ${bn.name}` }; djFig.bandRole = 'vocals'; djFig.staff = 'band'; djFig.name = bn.name.split(' ').slice(-1)[0] === 'Kids' ? 'Mikey' : pick(['Ruby', 'Fin', 'Kez', 'Danny', 'Mo']); djFig.g.position.set(-1.6, .3, -7.2); djFig.g.rotation.y = 0; bandNPCs.push(djFig) }
  if (djFig) drawBubble(djFig); DJ.band = bn; }
function bandTick(c, dt) { if (c.carried || c.air) return false; const b = DJ && DJ.on ? (window.CLUB ? window.CLUB.phase || 0 : performance.now() / 500) : performance.now() / 500, t = performance.now() / 1000;
  if (c.g.position.y < .29 && !c.air && STAGE && STAGE.visible && Math.abs(c.g.position.x + 1.6) < 1.1 && c.g.position.z < -6.8) c.g.position.y = .3;
  c.g.rotation.y = 0; if (c.instrCol && !c.instr) c.instr = guitarFor(c, c.instrCol); if (c.instr) { if (c.instr.parent !== c.g) c.g.add(c.instr); c.instr.visible = true; c.instr.position.y = ((c.av ? c.av.h : c.look.h) || 1.7) * .52 }
  if (!c.av) return true; const hard = DJ && DANCE.moodFor(DJ.night) === 'hard', check = DJ && DJ.soundcheck > 0;
  if (check) { DANCE.pose(c, c.bandRole === 'vocals' ? 'sway' : 'stagger', t * 2, .4, 0); return true }
  if (c.bandRole === 'guitar' || c.bandRole === 'bass') { DANCE.pose(c, hard ? 'headbang' : 'airGuitar', b * (c.bandRole === 'bass' ? .5 : 1), 1, 0); if (c.instr) c.instr.rotation.z = -1.0 + Math.sin(t * 3) * .08 }
  else if (c.bandRole === 'drums') DANCE.pose(c, 'bikeFists', b * 2, 1, 0);
  else DANCE.pose(c, hard ? 'headbang' : pick ? (Math.floor(t / 8) % 2 ? 'fistPump' : 'sway') : 'sway', b, 1, 0);
  return true }
function teardownBand() { bandNPCs.forEach(c => { if (c !== djFig && people.includes(c)) { if (c.instr) c.g.remove(c.instr); c.staff = null; c.state = 'browse'; c.g.position.y = 0; leave(c) } }); bandNPCs = []; if (STAGE) STAGE.visible = false }
async function soundcheck(n) { DJ.soundcheck = 1; const bn = n.band; A.toast(`🎸 ${bn.name} are soundchecking…`); snd('feedback', { at: new THREE.Vector3(-1.6, 1.5, -7.5), vol: .6 });
  const g = bandNPCs.find(c => c.bandRole === 'guitar'), v = djFig; v && talk(v, 'One, two. One, two…', 2); await new Promise(r => setTimeout(r, 2600)); g && talk(g, 'Can I get more guitar in the monitor?', 2.2); await new Promise(r => setTimeout(r, 2600));
  snd('feedback', { at: new THREE.Vector3(-1.6, 1.5, -7.5), vol: .4, rate: 1.3 }); await new Promise(r => setTimeout(r, 1800)); if (!DJ || !DJ.on) return; DJ.soundcheck = 0;
  v && talk(v, `Evening, Nantwich! We’re ${bn.name}! This one’s a banger!`, 4); window.CLUB && window.CLUB.hype && window.CLUB.hype(); snd('cheer', { vol: .7 }) }

/* ===============================================================
   SHOPLIFTERS RUN: a thief who makes it to the door with a record sets off the tag alarm and legs it. Shove, tackle
   or grab them before they're out of the door to get the record back.
   =============================================================== */
function thiefRun(c) { if (c.running || c.caught) return; c.running = true; snd('alarm', { at: DOORP(), vol: .7 }); A.toast(`🚨 The tag alarm’s gone off! ${c.name} is legging it with a record. Tackle them before the door!`); talk(c, pick(['Leg it!', 'Not today!', 'Catch me if you can!']), 1.6) }
function tackleThief(c) { if (!c.thief || c.caught) return false; c.caught = true; c.running = false; C.caught++; save(); goalHit('thief'); addCash(10); snd('cheer', { at: c.g.position.clone(), vol: .6 }); snd('coin', { vol: .6 });
  if (!c.fallen && c.av) knockDown(c, 0, 0); talk(c, pick(['Alright, alright! Here, have it!', 'OOF. Fine. Take it.', 'I was going to pay, honest!']), 2.6); A.toast(`🏈 Tackled! Record recovered, +${money(10)} reward. Shoplifters stopped: ${C.caught}`); confetti(pos(c)); return true }

/* ===============================================================
   USED STOCK: collectors bring in whole crates. Buy them, then price the records yourself (Work panel) and sell them from
   the USED crate by the window. Every record has a condition grade; now and then there's a rare gem.
   =============================================================== */
const GRADES = [['Mint', 1.6], ['VG+', 1.2], ['VG', 1], ['Good', .65], ['Poor', .35]];
const stockAl = s => A.byKey.get(s.key);
function crateDeal(special) { const pool = A.ALL.filter(a => !a.single && a.n >= 1), n = 6 + Math.floor(Math.random() * 5), recs = [];
  for (let i = 0; i < n && pool.length; i++) { const al = pick(pool), g = special && special.gem && i === 0 ? GRADES[0] : GRADES[Math.min(4, Math.floor(Math.random() * Math.random() * 5.5))], base = priceOf(al), gem = (special && special.gem && i === 0) || Math.random() < .08;
    recs.push({ key: al.key, g: g[0], v: Math.max(1, Math.round(base * g[1] * (gem ? 4.5 : 1))), gem }) }
  const st = C.story && C.story.dave; if (st && st.st === 1 && st.grail && !C.stock.some(s => s.grail) && Math.random() < .4 + (special && special.maggie ? .4 : 0)) recs.push({ key: st.grail, g: 'VG+', v: 45, gem: true, grail: true });
  const worth = recs.reduce((a, r) => a + r.v, 0); return { recs, ask: Math.max(8, Math.round(worth * (special && special.discount ? special.discount : .45))), worth } }
function crateReq(c, special) { const d = crateDeal(special), peek = d.recs.slice(0, 3).map(r => `“${A.byKey.get(r.key).t}”`).join(', ');
  return { type: 'crate', base: 0, short: `Crate of ${d.recs.length}: ${money(d.ask)}`, deal: d, text: special && special.text ? special.text + ` (${d.recs.length} records: ${peek} and more, ${money(d.ask)} the lot.)` : `I’ve got a crate of ${d.recs.length} records here: ${peek} and ${d.recs.length - 3} more. Mixed condition. ${money(d.ask)} the lot?`, accept: () => [0, ''] } }
function buyCrate(c, haggle) { const r = c.req; if (!r || r.type !== 'crate' || c.state !== 'wait') return; const price = haggle ? Math.round(r.deal.ask * .75) : r.deal.ask;
  if (haggle && Math.random() < .45) { talk(c, `${money(price)}? Cheeky. ${money(r.deal.ask)}, final offer.`, 2.6); r.haggled = true; c.p -= .12; A.ui(); return }
  if (C.cash < price) return A.toast(`You need ${money(price)} (wallet ${money(C.cash)})`);
  addCash(-price); C.stock = (C.stock || []).concat(r.deal.recs.map(x => ({ ...x, p: Math.max(1, Math.round(x.v * 1.25)) }))).slice(-60); save(); snd('coin', { at: TILLP(), vol: .7 }); drawUsed();
  const gems = r.deal.recs.filter(x => x.gem).length, grail = r.deal.recs.some(x => x.grail);
  talk(c, 'Pleasure doing business!', 2); A.toast(`📦 Bought ${r.deal.recs.length} records for ${money(price)} (worth about ${money(r.deal.worth)}).${gems ? ` ${gems} rare gem${gems === 1 ? '' : 's'} in there!` : ''}${grail ? ' 😱 Wait… is that Dave’s grail?!' : ''} Price them in the Work panel.`);
  if (c.story) storyDone(c, true); finishCustomer(c, 1, 0, 'bought'); c.state = 'paid'; setTimeout(() => leave(c), 1500); A.ui() }
let usedG = null;
function drawUsed() { if (!usedG) { const g = usedG = new THREE.Group(); g.position.set(2.2, 0, -2.5); A.scene.add(g); const w = A.M.wood || A.M.woodDark; A.box(.62, .5, .45, w, 0, .25, 0, g);
    const sign = A.canvasTex(512, 160, (x, W, H) => { x.fillStyle = '#f2efe6'; x.fillRect(0, 0, W, H); x.fillStyle = '#170707'; x.font = '900 60px Archivo,sans-serif'; x.textAlign = 'center'; x.fillText('USED VINYL', W / 2, 70); x.font = '700 32px Archivo,sans-serif'; x.fillStyle = '#b3122a'; x.fillText('graded · priced by hand', W / 2, 125) });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(.6, .19), new THREE.MeshBasicMaterial({ map: sign })); sm.position.set(0, .4, .228); g.add(sm);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(.3, .3), new THREE.MeshBasicMaterial({ color: 0x333333 })); front.position.set(0, .62, .02); front.rotation.x = -.3; g.add(front); g.userData.front = front;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(.65, .9, .5), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .45; hit.userData = { type: 'usedcrate' }; g.add(hit); A.pickables.push(hit); A.EXT.block.push([1.85, 2.55, -2.77, -2.23]) }
  if (!usedG.userData.sign) { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(.6, .113), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(0, .92, 0); usedG.add(m); usedG.userData.sign = m }
  { const S = (C.stock || []).filter(stockAl), x = usedG.userData.sign.material.map.image.getContext('2d'); x.fillStyle = '#170707'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#ffd23f'; x.font = '800 40px Archivo,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(S.length ? `${S.length} record${S.length === 1 ? '' : 's'} · from ${money(Math.min(...S.map(s => s.p)))}${S.some(s => s.gem) ? ' · 💎' : ''}` : 'sold out · buy a collector’s crate', 256, 50, 490); usedG.userData.sign.material.map.needsUpdate = true; usedG.userData.sign.visible = true }
  const s = (C.stock || [])[0], f = usedG.userData.front, al = s && stockAl(s); usedG.visible = true; if (al) { f.material.map = A.tex(al); f.material.color.set(0xffffff); A.wantCover && A.wantCover(al) } else { f.material.map = null; f.material.color.set(0x2a2018) } f.material.needsUpdate = true }
function usedChoice() { const S = (C.stock || []).filter(s => stockAl(s)); if (!S.length) return null; const s = pick(S), ratio = s.p / Math.max(1, s.v), ok = ratio <= 1.15 ? 1 : ratio < 2 ? 1 - (ratio - 1.15) / .85 : 0; return { s, ok } }
function usedPanelHTML() { const S = C.stock || []; if (!S.length) return `<h3>📦 Used stock</h3><p class="hint">Empty. Collectors sometimes come in with a whole crate to sell: buy it, then price the records here.</p>`;
  return `<h3>📦 Used stock (${S.length})</h3><p class="hint">Sold from the USED VINYL crate by the window, at your price. Price near the value and they fly out; overprice and browsers walk away. You keep the whole price.</p>` + S.map((s, i) => { const al = stockAl(s); if (!al) return ''; const r = s.p / Math.max(1, s.v);
    return `<div class="shelf"><div class="hd"><span>${s.grail ? '🏆 ' : s.gem ? '💎 ' : ''}${A.esc(al.t)} <span class="hint">${A.esc(al.a)} · ${s.g} · worth ~${money(s.v)}</span></span><span><button class="b" data-w="sp:${i}:-1">−</button> <b style="color:${r > 1.6 ? '#ff7b6b' : r < .9 ? '#9fd8c4' : '#ffd23f'}">${money(s.p)}</b> <button class="b" data-w="sp:${i}:1">+</button> <button class="b" data-w="sp:${i}:f">Fair</button></span></div></div>` }).join('') }

/* ===============================================================
   REGULARS WITH STORIES: four characters who come back over the weeks.
   Dave hunts a grail record · Maggie brings in her late husband's collection · Jaz starts a band and wants to play here ·
   Mr Okafor is looking for his wedding song.
   =============================================================== */
const STORY_CAST = { dave: { name: 'Dave', kind: 'Crate digger' }, maggie: { name: 'Maggie', kind: 'Pensioner' }, jaz: { name: 'Jaz', kind: 'Raver' }, okafor: { name: 'Mr Okafor', kind: 'Dad on a mission' } };
function story() { C.story = C.story || {}; for (const k in STORY_CAST) C.story[k] = C.story[k] || { st: 0 }; return C.story }
function storyNext(def) { if (def.dj || def.rsd) return null; const S = story(), want = [];
  if (S.dave.st < 3) want.push(['dave', S.dave.st === 1 && C.stock && C.stock.some(s => s.grail) ? 6 : S.dave.st === 2 ? 1.5 : 1]);
  if (S.maggie.st < 3 && C.shifts >= 2) want.push(['maggie', 1]); if (S.jaz.st < 3 || S.jaz.st === 4) want.push(['jaz', S.jaz.st === 4 ? 2 : 1]); if (S.okafor.st < 2 && C.shifts >= 1) want.push(['okafor', 1]);
  if (!want.length) return null; const hot = want.find(w => w[1] >= 6); if (!hot && Math.random() > .42) return null; return hot ? hot[0] : wpick(Object.fromEntries(want)) }
function storyLook(id) { const S = story()[id], kind = KINDS.find(k => k.k === STORY_CAST[id].kind) || KINDS[0]; if (!S.look) { S.look = newLook(kind); save() } return [S.look, kind] }
function storyReq(c, id, def) { const r = storyReq0(c, id, def); if (r && r.short && !String(r.short).startsWith('📖')) r.short = '📖 ' + r.short; return r }
function storyReq0(c, id, def) { const S = story()[id], al0 = () => { const pool = A.ALB.filter(a => a.n >= 3 && a.n <= 40); return pick(pool.length ? pool : A.ALB) };
  c.story = id; c.storySt = S.st;
  if (id === 'dave') { if (S.st === 0) { const g = al0(); S.grail = g.key; save(); return { type: 'story', base: 0, short: 'Dave’s grail', text: `Alright! I’m Dave. I’ve been hunting one record for twenty years: a first pressing of “${g.t}” by ${g.a}. If one ever turns up in a collector’s crate, you save it for me, yeah?`, accept: () => [0, ''] } }
    if (S.st === 1) { const g = A.byKey.get(S.grail), has1 = (C.stock || []).some(s => s.grail); return { type: 'story', base: 0, short: has1 ? 'Dave: the grail!' : 'Dave: any luck?', grail: has1, text: has1 ? `Hang on… is that… THE first pressing of “${g ? g.t : 'it'}”?! You found it! Name your price!` : `Any sign of that first pressing of “${g ? g.t : 'my grail'}”? Keep digging through those collectors’ crates for me!`, accept: () => [0, ''] } }
    return { type: 'story', base: 0, short: 'Dave says thanks', text: 'I still can’t believe you found it. I play it every night. Here, I brought you something.', accept: () => [0, ''] } }
  if (id === 'maggie') { const txt = ['My late husband Ron collected records for fifty years. I can’t keep them all. Would you take a crate? He’d want them played.', 'I brought more of Ron’s. These were his favourites. He’d be chuffed they’re going to a proper shop.', 'This is the last box. And… I wanted you to have this photo of Ron behind the counter of his old stall.'][S.st];
    if (S.st < 2) { const r = crateReq(c, { discount: .3, gem: S.st === 1, maggie: true, text: txt }); r.short = `Maggie: Ron’s records`; return r } return { type: 'story', base: 0, short: 'Maggie: the last box', text: txt, accept: () => [0, ''] } }
  if (id === 'jaz') { if (S.st === 0 || S.st === 1) { const r = makeRequest(S.st === 0 ? 'genre' : 'like', def, c); r.text = S.st === 0 ? `Hiya, I’m Jaz! I’ve just started a band, Static Cul-de-sac. We need inspiration. ${r.text}` : `Static Cul-de-sac have written three songs! We need more energy. ${r.text}`; r.short = 'Jaz’s band: ' + (r.short || ''); return r }
    if (S.st === 2) return { type: 'story', base: 0, short: 'Jaz: a gig?', text: 'Could Static Cul-de-sac play a gig here? We’d bring all our mates. We’d do it for free!', accept: () => [0, ''] };
    return { type: 'story', base: 0, short: 'Jaz says thanks', text: 'That gig was the best night of my LIFE. We’ve been asked to play Crewe Lyceum! It’s all because of you.', accept: () => [0, ''] } }
  if (id === 'okafor') { if (S.st === 0) { const r = makeRequest('song', def, c); S.song = r.answer ? r.answer.key : null; S.songT = (String(r.short || '').match(/“(.+)”/) || [])[1] || ''; save(); r.text = `It’s our 30th anniversary next week. We first danced to a song I can’t remember the album for… ${r.text}`; r.short = 'Mr Okafor’s wedding song'; return r }
    return { type: 'story', base: 0, short: 'The Okafors', text: 'We came back! Would you put our song on, so we can have a dance? Just one.', accept: () => [0, ''] } }
  return makeRequest('like', def, c) }
function storyActs(c) { const S = story()[c.story];
  if (c.story === 'dave') { if (c.storySt === 0) return [['I’ll keep an eye out', () => storyDone(c, true)], ['Chat', () => chat(c)]];
    if (c.storySt === 1) return c.req.grail ? [[`Sell it to him (${money(80)})`, () => { C.stock = C.stock.filter(s => !s.grail); addCash(80); drawUsed(); confetti(pos(c)); snd('fanfare', { vol: .6 }); talk(c, 'TWENTY YEARS! I could cry. Thank you!', 3); storyDone(c, true, 15) }], ['Not for sale (sorry, Dave)', () => { talk(c, 'You’re a cruel, cruel person.', 2.5); finishCustomer(c, .3, 0, 'story'); c.state = 'paid'; setTimeout(() => leave(c), 1500) }]] : [['Not yet, sorry', () => storyDone(c, false)]];
    return [['Aw, Dave!', () => { const al = A.byKey.get(S.grail); if (al) { C.signed = C.signed || []; if (!C.signed.includes(al.key)) C.signed.push(al.key) } A.toast('🎁 Dave gave you a signed copy of his favourite record for the shop wall!'); storyDone(c, true, 5) }]] }
  if (c.story === 'maggie' && c.storySt === 2) return [['Thank you, Maggie', () => { C.items = C.items || {}; C.items.ronPhoto = true; A.toast('🖼 Maggie gave you a photo of Ron at his record stall. It’s going on the wall behind the counter.'); placeRon(); storyDone(c, true, 0) }]];
  if (c.story === 'jaz' && c.storySt === 2) return [['Yes! Book them in', () => { talk(c, 'NO WAY! Thank you!! We’ll tell EVERYONE!', 3); A.toast('🎤 Static Cul-de-sac can now play a free gig: book them on the DJ board.'); storyDone(c, true, 2) }], ['Maybe another time', () => { talk(c, 'Aw. Okay! Next time?', 2); finishCustomer(c, .6, 0, 'story'); c.state = 'paid'; setTimeout(() => leave(c), 1500) }]];
  if (c.story === 'jaz' && c.storySt === 4) return [['Go get ’em, Jaz!', () => storyDone(c, true, 3)]];
  if (c.story === 'okafor' && c.storySt === 1) return [['Put it on for them', () => { const al = A.byKey.get(S.song); if (al && A.playVirtual && A.platter) A.playVirtual(A.platter, al, S.songT || null); talk(c, 'Oh, that’s it! Come here, love!', 3); c.danceT = 40; storyDone(c, true, 15, true);
      const kind = KINDS.find(k => k.k === 'Gift shopper') || KINDS[0], w = makeCustomer(newLook(kind), { ...kind, k: 'Mrs Okafor' }, 'Mrs Okafor', { slot: -1, npc: { vibe: 1, intro: '', spec: 'wife' } }); w.state = 'paid'; w.req = { type: 'npc', text: '', short: '💃', accept: () => [0, ''] }; w.g.position.copy(c.g.position).add(new THREE.Vector3(.55, 0, 0)); w.path = []; w.storyDance = 40; drawBubble(w); setTimeout(() => talk(w, 'Thirty years, and he still can’t dance!', 3), 2500); for (let k = 0; k < 3; k++) setTimeout(() => heart(c.g.position.clone().add(new THREE.Vector3(.25, 2, 0))), 600 + k * 500) }]];
  return null }
function storyDone(c, ok, tip = 0, stay) { const id = c.story, S = story()[id]; if (!id) return; if (ok) { S.st = Math.max(S.st, c.storySt) + 1; if (id === 'jaz' && S.st === 3) S.gigReady = true; save() }
  if (tip) { addCash(tip); SH && (SH.tips += tip); floatText(c, `+${money(tip)}`, '#5bd17a') } if (c.req && c.req.type !== 'crate') { finishCustomer(c, ok ? 1 : .8, tip, 'story'); if (!stay) { c.state = 'paid'; setTimeout(() => leave(c), 1600) } else { c.state = 'paid'; c.storyDance = 40 } } A.ui() }
function placeRon() { if (!C.items || !C.items.ronPhoto || placeRon.done) return; placeRon.done = true; const t = A.canvasTex(256, 320, (x, w, h) => { x.fillStyle = '#3a2a1a'; x.fillRect(0, 0, w, h); x.fillStyle = '#d8c8a8'; x.fillRect(18, 18, w - 36, h - 36); x.fillStyle = '#7a6a52'; x.fillRect(30, 30, w - 60, h - 110); x.fillStyle = '#4a3a2a'; x.beginPath(); x.arc(w / 2, 120, 38, 0, 7); x.fill(); x.fillRect(w / 2 - 50, 160, 100, 70); x.fillStyle = '#2a1a10'; x.font = 'italic 26px Georgia,serif'; x.textAlign = 'center'; x.fillText('Ron’s Records', w / 2, h - 50); x.font = '18px Georgia,serif'; x.fillText('Crewe Market, 1979', w / 2, h - 26) });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.34, .42), new THREE.MeshStandardMaterial({ map: t, roughness: .5 })); m.position.set(-5.97, 1.7, -2.1); m.rotation.y = Math.PI / 2; A.scene.add(m) }

/* ===============================================================
   RECORD STORE DAY: the third Saturday of every month in the shop's calendar. A queue round the block before opening,
   limited exclusives (one to three copies each), double tips, and scraps over the last copy. Ring the bell to open the doors.
   =============================================================== */
let neonDone = false;
function placeNeon() { if (neonDone || !has('neon2')) return; neonDone = true;
  [['SPIN IT', '#ff3d7f', -5.97, 2.25, -6.6, Math.PI / 2], ['VINYL ♥ LOVE', '#19e5d5', 5.97, 2.25, -2.7, -Math.PI / 2], ['B-SIDES', '#ffd23f', 3.4, 2.5, -8.97, 0]].forEach(([t, col, x, y, z, ry]) => {
    const tex = A.canvasTex(512, 160, (c, w, h) => { c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '92px "Permanent Marker",cursive'; c.shadowColor = col; c.shadowBlur = 26; c.fillStyle = col; c.fillText(t, w / 2, h / 2); c.shadowBlur = 0; c.fillStyle = '#fff'; c.globalAlpha = .6; c.fillText(t, w / 2, h / 2) });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .375), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false })); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 21; A.scene.add(m) }) }
const isRSD = day => { const d = dateOf(day); return d.getDay() === 6 && d.getDate() >= 15 && d.getDate() <= 21 };
function rsdSlot(def) { for (let k = 0; k < 40; k++) { const d = C.cal.day + k; if (!isRSD(d)) continue; if (k === 0) { if (C.cal.t <= def.from * 60) return { day: d, t: def.from * 60 }; if (C.cal.t < def.to * 60 - 60) return { day: d, t: C.cal.t, now: true }; continue } return { day: d, t: def.from * 60 } } return { day: C.cal.day + 28, t: def.from * 60 } }
function rsdSetup() { const pool = A.ALB.slice(0, 80).filter(a => !a.single), keys = []; while (keys.length < 8 && pool.length) { const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; keys.push(a.key) }
  C.rsd = { day: C.cal.day, keys, stock: Object.fromEntries(keys.map(k => [k, 1 + Math.floor(Math.random() * 3)])) }; save(); A.relayout && A.relayout(); rsdStreet(true) }
let rsdQ = null;
function rsdStreet(on) { if (!rsdQ) { const t = A.canvasTex(1024, 512, (x, w, h) => { x.clearRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const px = 30 + i * 38 + Math.sin(i) * 8, py = 330 + (i % 3) * 14, s = .8 + (i % 4) * .08; x.fillStyle = `hsl(${(i * 47) % 360},35%,${22 + (i % 3) * 6}%)`; x.beginPath(); x.arc(px, py - 70 * s, 16 * s, 0, 7); x.fill(); x.fillRect(px - 18 * s, py - 52 * s, 36 * s, 90 * s) }
      x.fillStyle = '#ffd23f'; x.fillRect(0, 40, w, 70); x.fillStyle = '#170707'; x.font = '900 52px Archivo,sans-serif'; x.textAlign = 'center'; x.fillText('★ RECORD STORE DAY ★ QUEUE STARTS HERE ★', w / 2, 92) });
    rsdQ = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); rsdQ.position.set(0, 1.25, -.013); rsdQ.rotation.y = Math.PI; A.scene.add(rsdQ) } rsdQ.visible = !!on }
const rsdLeft = k => C.rsd && C.rsd.stock ? (C.rsd.stock[k] || 0) : 0;
function rsdReq(c, def) { const keys = (C.rsd && C.rsd.keys) || [], k = pick(keys), al = k && A.byKey.get(k); if (!al) return makeRequest('album', def, c);
  const r = makeRequest('album', def, c); r.answer = al; r.rsd = k; r.g = gOf(al); r.vaulted = false; r.short = `RSD: ${al.t}`; r.accept = x => sameAlbum(x, al) ? [1, ''] : sameArtist(x.a, al.a) ? [.3, `right band, wrong album. I wanted “${al.t}”`] : [0, `that’s ${x.a}. I wanted ${al.a}`]; r.text = rsdLeft(k) > 0 ? pick([`I’ve been queuing since 5am for the Record Store Day exclusive of “${al.t}”! Please tell me you’ve got one!`, `The RSD coloured vinyl of “${al.t}” by ${al.a}. I NEED it.`, `Is there any “${al.t}” RSD exclusive left?!`]) : `Please say there’s a “${al.t}” RSD exclusive left… anywhere?`; return r }
function rsdSold(c) { const k = c.req && c.req.rsd; if (!k || !C.rsd) return; C.rsd.stock[k] = Math.max(0, rsdLeft(k) - 1); save(); A.relayout && A.relayout();
  if (!rsdLeft(k)) { const al = A.byKey.get(k); A.toast(`📀 That was the last “${al ? al.t : 'copy'}”!`); const rival = SH && SH.queue.find(o => o !== c && o.req && o.req.rsd === k); if (rival) { talk(rival, pick(['WHAT?! That was MINE!', 'I’ve been here since FIVE AM!', 'Give it here!']), 2.4); setTimeout(() => { if (people.includes(rival) && people.includes(c)) startDrunkFight(rival, c) }, 900) } } }

/* ===============================================================
   FREE PLAY MODE (for testing): everything unlocked, unlimited money, no waiting for days. Any shift, DJ night, band,
   your own DJ set or Record Store Day starts right now, plus a test panel to spawn customers, fights, mess and so on.
   Your real progress is put aside when you switch it on and comes back, untouched, when you switch it off.
   =============================================================== */
const SANDBOX_KEY = 'ss-sandbox';
const sandbox = () => { try { return !!JSON.parse(localStorage.getItem(SANDBOX_KEY) || 'false') } catch (e) { return false } };
function setSandbox(on) {
  if (SH) return A.toast('Finish your shift (or night) first');
  if (on && !sandbox()) { localStorage.setItem(KEY + '-backup', JSON.stringify(C)); if (A.QS) localStorage.setItem(KEY + '-free-backup', JSON.stringify(!!A.QS.free)); localStorage.setItem(SANDBOX_KEY, 'true'); sandboxBoost(); save(); A.toast('🧪 Free play mode ON. Your real progress is safely put aside.'); }
  else if (!on && sandbox()) { const b = localStorage.getItem(KEY + '-backup'), fb = localStorage.getItem(KEY + '-free-backup'); localStorage.setItem(SANDBOX_KEY, 'false'); if (fb != null && A.QS) { A.QS.free = JSON.parse(fb); A.LS.set('ss-vrq', A.QS); localStorage.removeItem(KEY + '-free-backup') } if (b) { localStorage.setItem(KEY, b); localStorage.removeItem(KEY + '-backup') } A.toast('Free play mode OFF. Restoring your real progress…'); setTimeout(() => location.reload(), 900); return }
  drawBoard(); drawUps(); renderPanel(); hud() }
function sandboxBoost() { C.cash = Math.max(C.cash, 99999); C.pop = Math.max(C.pop, 85); C.shifts = Math.max(C.shifts, 99); C.served = Math.max(C.served || 0, 2000); if (A.QS) A.QS.free = true }
function sbStartShift(i) { const d = SHIFTS[i]; if (!d) return; if (SH) return A.toast('Finish your shift first'); C.cal.t = d.from * 60; startShift({ ...d, slot: { day: C.cal.day, t: d.from * 60 } }) }
function sbHost(id) { if (SH) return A.toast('Finish your shift first'); const n = nightList().find(x => x.id === id) || [...BANDS, JAZBAND].find(x => x.id === id); if (!n) return; C.cal.t = Math.min(C.cal.t, 19 * 60); hostNight(n) }
function sbGig(id) { if (SH) return A.toast('Finish your shift first'); const n = nightList().find(x => x.id === id && !x.band && !x.spotify); if (!n) return; C.gig = { id: n.id, name: n.name, ico: n.ico, promo: 2, day: C.cal.day, hype: 8 }; C.cal.t = Math.min(C.cal.t, 19 * 60); save(); startGig() }
function sbRSD() { if (SH) return A.toast('Finish your shift first'); for (let k = 0; k < 40; k++) if (isRSD(C.cal.day + k)) { const i = SHIFTS.findIndex(s => s.rsd); C.cal.day = C.cal.day + k; C.cal.t = 7 * 60; save(); drawCal(); drawWeather(); return sbStartShift(i) } }
function sbSpawn(what) {
  if (!SH) return A.toast('Start a shift first'); const def = SH.def, kind = pick(KINDS), look = newLook(kind);
  const p = what === 'story' ? (() => { const sid = pick(Object.keys(STORY_CAST)), [lk, kd] = storyLook(sid); return { kind: kd, look: lk, story: sid } })() : { kind, look, collector: what === 'crate', seller: what === 'seller', celeb: what === 'celeb', thief: what === 'thief' };
  if (what === 'thief') { { const tk = KINDS.find(k => k.k === 'Goth') || kind; spawnExtra({ kind: tk, look: newLook(tk), thief: true }) } const c = people[people.length - 1]; if (c) c.browseT = 5; return A.toast('🧪 A shoplifter is in. They’ll make a run for the door shortly.') }
  SH.plan.splice(SH.spawned, 0, p); SH.next = 0; SH.serving = true; A.toast(`🧪 Next customer: ${what}`) }
function sbDrunk() { const L = people.filter(c => c.clubber); L.forEach(c => c.drunk = 4 + Math.random() * 3); A.toast(`🧪 ${L.length} clubbers are now properly drunk`) }
function sbFight() { const L = people.filter(c => c.clubber || c.browser); if (L.length < 2) return A.toast('Need at least two people in'); const a = pick(L), b = pick(L.filter(x => x !== a)); if (nightOn() && a.clubber) { a.drunk = Math.max(a.drunk || 0, 4); makeBully(a) } else startDrunkFight(a, b) }
function sbWeather() { const order = ['sun', 'cloud', 'rain', 'snow'], cur = wxNow(); C.wxForce = order[(order.indexOf(cur) + 1) % 4]; save(); drawWeather(); hud(); A.toast(`🧪 Weather: ${wxStr()}`) }
function sbMess() { BAR.spills = []; makeMess(20); A.toast(`🧪 ${messN()} messes on the floor`) }
function sbReview() { reviewNight({ heads: 10 + Math.random() * 15, bar: { served: Math.random() * 30, fights: Math.floor(Math.random() * 4), bouncer: Math.random() < .5 } }, pick(BANDS)); A.toast(`📰 ${starStr(C.reviews[0].stars)} “${C.reviews[0].head}”`) }
function sbCat() { CAT.t = 0; CAT.st = 'sleep'; const r = A.racks && A.racks.find(r => r.g && r.list && r.list.length); if (r) catKnock(r) }
function sandboxHTML() {
  if (!sandbox()) return `<h3>🧪 Free play mode</h3><p class="hint">For testing: everything unlocked, unlimited money, and any shift, night or event starts right now. Your real progress is put aside and comes back when you switch it off.</p><div class="row"><button class="b" data-w="sb:on">Switch on free play mode</button></div>`;
  const nights = nightList().filter(n => !n.spotify), B = (w, t, cls = '') => `<button class="b ${cls}" data-w="${w}">${t}</button>`;
  return `<h3>🧪 Free play mode <span class="hint">· unlimited money, everything unlocked</span></h3>`
    + `<div class="hint">Start right now:</div><div class="row">${SHIFTS.map((s, i) => B('sb:shift:' + i, s.name.replace(/^📀 /, '📀 '))).join('')}${B('sb:rsd', '📀 Record Store Day', 'y')}</div>`
    + `<div class="hint">Host a night (DJ or band):</div><div class="row">${nights.map(n => B('sb:host:' + n.id, `${n.ico || '🎧'} ${n.name.replace(/^Live: /, '')}`)).join('')}${B('sb:host:band-jaz', '🎤 Static Cul-de-sac')}</div>`
    + `<div class="hint">Be the DJ right now:</div><div class="row">${nights.filter(n => !n.band).map(n => B('sb:gig:' + n.id, `🎤 ${n.name}`)).join('')}</div>`
    + `<div class="hint">During a shift or night:</div><div class="row">${[['story', '📖 Story regular'], ['crate', '📦 Collector'], ['seller', '💿 Seller'], ['celeb', '⭐ Celebrity'], ['thief', '🏃 Shoplifter']].map(([k, t]) => B('sb:spawn:' + k, t)).join('')}${B('sb:drunk', '🍺 Everyone drunk')}${B('sb:fight', '😡 Start a fight')}${B('pit:wall', '⚔️ Wall of death')}${B('pit:go', '💥 GO')}${B('pit:circle', '🌀 Circle pit')}</div>`
    + `<div class="hint">Anytime:</div><div class="row">${B('sb:speed', `⏩ Speed ×${speed}`)}${B('sb:weather', `${wxStr()} → next`)}${B('sb:mess', '🧹 Make a mess')}${B('sb:review', '📰 Random review')}${B('sb:cat', '🐈 Cat mischief')}${B('sb:morning', '🌅 Skip to morning')}${B('sb:cash', '💷 +£10,000')}</div>`
    + `<div class="row" style="margin-top:6px">${B('sb:off', 'Switch off free play (restore real progress)', 'r')}</div>` }
function sandboxAction(w) {
  const a = w.split(':'); A.openPanel(null);
  if (a[1] === 'on') return setSandbox(true); if (a[1] === 'off') return setSandbox(false);
  if (a[1] === 'shift') return sbStartShift(+a[2]); if (a[1] === 'rsd') return sbRSD(); if (a[1] === 'host') return sbHost(a.slice(2).join(':')); if (a[1] === 'gig') return sbGig(a.slice(2).join(':'));
  if (a[1] === 'spawn') return sbSpawn(a[2]); if (a[1] === 'drunk') return sbDrunk(); if (a[1] === 'fight') return sbFight(); if (a[1] === 'weather') return sbWeather(); if (a[1] === 'mess') return sbMess();
  if (a[1] === 'review') return sbReview(); if (a[1] === 'cat') return sbCat(); if (a[1] === 'cash') { addCash(10000); return hud() }
  if (a[1] === 'speed') { speed = speed >= 8 ? 1 : speed >= 3 ? 8 : 3; A.toast(`⏩ Game speed ×${speed}`); return }
  if (a[1] === 'morning') { if (SH) return A.toast('Finish your shift first'); return sleep() } }

/* ---------------------------------------------------------------
   THE BAR, STAFF AND THE MORNING AFTER
   On DJ nights a pop-up bar opens at the back right of the shop. Clubbers get thirsty, queue at the bar and
   order: serve them yourself (tap them) or hire bar staff. Every drink makes them louder, wobblier and, past a
   point, likely to start on someone. A hired bouncer walks troublemakers out; without one it's down to you.
   Hire a better DJ to pull a bigger crowd. Next morning the floor is sticky: grab the mop by the counter.
   --------------------------------------------------------------- */
const DRINKS = { pint: { n: '🍺 Pint', p: 5, d: 1 }, cider: { n: '🍏 Cider', p: 5, d: 1 }, cocktail: { n: '🍸 Cocktail', p: 8, d: 1.4 }, shots: { n: '🥃 Shots', p: 6, d: 2.2 }, water: { n: '💧 Water', p: 0, d: -1.6 } };
const STAFF = { bar: { n: 'Bar staff', fee: 25, ico: '🍺', desc: 'Serves drinks for you and cuts people off when they’ve had enough' }, bouncer: { n: 'Bouncer', fee: 30, ico: '🕴', desc: 'Breaks up fights and walks troublemakers out' } };
const DJ_ROSTER = [
  { name: 'DJ Crewe Cut', fee: 0, draw: 1, blurb: 'Local lad. Cheap and cheerful.' },
  { name: 'DJ Vinyl Vic', fee: 15, draw: 1.25, blurb: 'Knows a crowd. Brings a few mates.' },
  { name: 'DJ Nightingale', fee: 35, draw: 1.5, blurb: 'Proper following round Cheshire.' },
  { name: 'MC Big Sal', fee: 70, draw: 1.9, pop: 40, blurb: 'Sells out everywhere. Needs a 40% popular shop.' } ];
const djHire = () => DJ_ROSTER[Math.min(DJ_ROSTER.length - 1, C.djHire || 0)];
const staffOn = k => !!(C.staff && C.staff[k]);
const staffCost = () => Object.keys(STAFF).reduce((a, k) => a + (staffOn(k) ? STAFF[k].fee : 0), 0) * (A.QS && A.QS.free || sandbox() ? 0 : 1);
const BAR = { on: false, g: null, spots: [[3.15, -6.78], [3.65, -6.78], [4.15, -6.78], [4.65, -6.78]], taken: [null, null, null, null], barman: null, bouncer: null, served: 0, fights: 0, ejected: 0, refused: 0, cutT: 0 };
const barWay = () => new THREE.Vector3(1.75, 0, -5.2); // the gap between the middle racks, on the way to the bar
function buildBar() {
  if (BAR.g) { BAR.g.visible = true; if (!A.EXT.block.includes(BAR.block)) A.EXT.block.push(BAR.block); return }
  const g = BAR.g = new THREE.Group(); g.position.set(3.9, 0, -7.45); A.scene.add(g);
  const top = A.M.wood || A.M.woodDark, dark = A.M.woodDark || A.M.black;
  A.box(1.9, 1.02, .48, dark, 0, .51, 0, g); A.box(2.0, .05, .6, top, 0, 1.045, .02, g); A.box(1.9, .06, .05, A.M.metal || dark, 0, .2, .26, g);
  const front = A.canvasTex(1024, 256, (x, w, h) => { x.fillStyle = '#16100a'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '130px "Permanent Marker",cursive'; x.shadowColor = '#ffb347'; x.shadowBlur = 28; x.fillStyle = '#ffd27a'; x.fillText('THE BAR', w / 2, h / 2 + 6) });
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .42), new THREE.MeshBasicMaterial({ map: front, toneMapped: false })); fm.position.set(0, .62, .245); g.add(fm);
  // taps and bottles
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd9d9e0, metalness: .9, roughness: .2 });
  [-.35, -.15, .05].forEach((x, i) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .22, 10), chrome); t.position.set(x, 1.18, -.08); g.add(t); const hd = new THREE.Mesh(new THREE.BoxGeometry(.04, .07, .02), new THREE.MeshBasicMaterial({ color: [0xffb347, 0x5bd17a, 0x3a86ff][i], toneMapped: false })); hd.position.set(x, 1.33, -.08); g.add(hd) });
  const bcol = [0x2e7d4f, 0x8a3b12, 0xd8d0c0, 0x1d3857, 0x6a1b2a, 0xc9a227];
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.03, .035, .26, 10), new THREE.MeshStandardMaterial({ color: bcol[i % bcol.length], roughness: .15, metalness: .1, transparent: true, opacity: .85 })); b.position.set(.35 + (i % 3) * .2, 1.2 + Math.floor(i / 3) * 0, -.12 + Math.floor(i / 3) * .08); g.add(b) }
  // neon sign above, with a warm light
  const neon = A.canvasTex(512, 160, (x, w, h) => { x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '96px "Permanent Marker",cursive'; x.shadowColor = '#ff3d7f'; x.shadowBlur = 24; x.fillStyle = '#ff7bd5'; x.fillText('BAR ★', w / 2, h / 2) });
  const nm = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .31), new THREE.MeshBasicMaterial({ map: neon, transparent: true, toneMapped: false, depthWrite: false })); nm.position.set(0, 2.2, -.1); g.add(nm);
  const pl = new THREE.PointLight(0xffb36b, 3, 4.5, 1.6); pl.position.set(0, 2.1, .4); g.add(pl); BAR.light = pl;
  const hit = new THREE.Mesh(new THREE.BoxGeometry(2, 1.1, .6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = .55; hit.userData = { type: 'bar' }; g.add(hit); A.pickables.push(hit);
  A.EXT.block.push(BAR.block = [2.9, 4.9, -7.72, -7.18]);
  A.EXT.walk.push((x, z) => BAR.g && BAR.g.visible && x > 2.95 && x < 4.85 && z > -8.42 && z <= -7.72);
}
function hideBar() { if (!BAR.g) return; BAR.g.visible = false; const k = A.EXT.block.indexOf(BAR.block); if (k >= 0) A.EXT.block.splice(k, 1) }
function staffLook(kind, shirt) { const L = newLook(kind); L.shirt = shirt; return L }
function openBar(night) {
  buildBar(); Object.assign(BAR, { on: true, taken: [null, null, null, null], served: 0, fights: 0, ejected: 0, refused: 0, take: 0, staffFee: staffCost(), cutT: 0 });
  if (BAR.staffFee) { addCash(-BAR.staffFee); }
  if (staffOn('bar')) { const c = BAR.barman = makeCustomer(staffLook(KINDS[0], 0x111111), { ...KINDS[0], k: 'bar staff' }, pick(['Jo', 'Kaz', 'Lee', 'Tasha', 'Mike']), { npc: { vibe: 1, intro: '', spec: 'bar' }, staff: 'bar' });
    c.state = 'npc'; c.req = { type: 'npc', text: 'Bar staff', short: 'BAR', accept: () => [0, ''] }; c.g.position.set(3.9, 0, -8.05); c.g.rotation.y = 0; c.path = []; c.feisty = false; drawBubble(c) }
  if (staffOn('bouncer')) { const c = BAR.bouncer = makeCustomer(staffLook(KINDS[3], 0x0b0b0b), { ...KINDS[3], k: 'bouncer' }, pick(['Big Tony', 'Dez', 'Mo', 'Karl']), { npc: { vibe: 0, intro: '', spec: 'bouncer' }, staff: 'bouncer' });
    c.state = 'npc'; c.req = { type: 'npc', text: 'Bouncer', short: 'DOOR', accept: () => [0, ''] }; c.g.position.set(1.45, 0, -.95); c.g.rotation.y = Math.PI; c.path = []; c.feisty = false; c.look.h = Math.max(c.look.h, 1.85); c.mass = 1.6; drawBubble(c) }
}
function closeBar() {
  if (!BAR.on) return; BAR.on = false; hideBar();
  [BAR.barman, BAR.bouncer].forEach(c => { if (c && people.includes(c)) { c.state = 'browse'; leave(c) } }); BAR.barman = BAR.bouncer = null;
  people.forEach(c => { if (c.glass) { c.g.remove(c.glass); c.glass = null } c.bar = null });
}
function glassFor(kind) { const g = new THREE.Group();
  if (kind === 'cocktail') { const cup = new THREE.Mesh(new THREE.ConeGeometry(.045, .07, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xff5fa2, transparent: true, opacity: .8 })); cup.rotation.x = Math.PI; cup.position.y = .1; const st = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, .07, 6), new THREE.MeshStandardMaterial({ color: 0xffffff })); st.position.y = .035; g.add(cup, st) }
  else if (kind === 'shots') { for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.016, .014, .045, 8), new THREE.MeshStandardMaterial({ color: 0xc98a2b, transparent: true, opacity: .85 })); s.position.set(i * .035 - .017, .02, 0); g.add(s) } }
  else { const col = kind === 'water' ? 0xbfe6ff : kind === 'cider' ? 0xe6c35a : 0xd28a1e; const b = new THREE.Mesh(new THREE.CylinderGeometry(.034, .028, .13, 12), new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: .8, roughness: .1 })); b.position.y = .065; g.add(b);
    if (kind !== 'water') { const f = new THREE.Mesh(new THREE.CylinderGeometry(.035, .034, .025, 12), new THREE.MeshStandardMaterial({ color: 0xfff6e0 })); f.position.y = .14; g.add(f) } }
  return g }
function holdGlass(c, kind) { if (c.glass) c.g.remove(c.glass); const g = c.glass = glassFor(kind), h = (c.av ? c.av.h : c.look.h) || 1.7; g.position.set(.2, h * .56, .16); c.g.add(g) }
const drunkLvl = c => (c.drunk || 0) >= 5.5 ? 3 : (c.drunk || 0) >= 3.5 ? 2 : (c.drunk || 0) >= 1.8 ? 1 : 0;
function wantFor(c) { const d = c.drunk || 0; if (d > 6 && Math.random() < .25) return 'water'; return wpick(d > 3 ? { pint: 3, shots: 3, cocktail: 1, cider: 1 } : { pint: 4, cider: 2, cocktail: 2, shots: 1, water: .4 }) }
const ORDER_LINES = { pint: ['Pint of lager, please!', 'Pint, mate!', 'Whatever’s on tap!'], cider: ['Cider please!', 'Pint of cider!'], cocktail: ['Something pink with an umbrella!', 'A cocktail, please!', 'Espresso martini?'], shots: ['SHOTS! SHOTS! SHOTS!', 'Two tequilas!', 'Jäger bombs!'], water: ['Just a water…', 'Water please. I’m dying.'] };
function goBar(c) {
  const k = BAR.taken.findIndex(x => !x || !people.includes(x) || x.bar == null);
  if (k < 0) { c.thirst = 8 + Math.random() * 10; return }
  BAR.taken[k] = c; c.bar = { st: 'to', spot: k, want: wantFor(c), t: 0 };
  const [sx, sz] = BAR.spots[k]; c.path = [barWay(), new THREE.Vector3(sx, 0, sz)];
  if (Math.random() < .4) talk(c, pick(['Drink!', 'Bar run!', 'Anyone want anything?', 'My round!']), 1.6);
}
function leaveBar(c) { if (!c.bar) return; BAR.taken[c.bar.spot] = null; c.bar = null; c.thirst = 70 + Math.random() * 90 + (c.drunk || 0) * 8;
  const ds = c.danceSpot; c.path = [barWay(), ds ? new THREE.Vector3(ds[0], 0, ds[1]) : new THREE.Vector3(-1.2 + (Math.random() - .5) * 3, 0, -5)]; hud(); A.ui() }
function serveDrink(c, kind, by) {
  if (!c.bar || c.bar.st !== 'wait') return; kind = kind || c.bar.want; const D = DRINKS[kind];
  if (kind !== 'water' && (c.drunk || 0) >= 6.5 && by !== 'force') { // over the limit: refuse
    BAR.refused++; talk(by === 'staff' ? BAR.barman : c, by === 'staff' ? 'You’ve had enough, mate. Here’s a water.' : 'Aww, c’mon!', 2.2);
    if (by === 'staff') kind = 'water'; else return refuseDrink(c) }
  const d2 = DRINKS[kind]; if (d2.p) { addCash(d2.p); if (SH) SH.bar = (SH.bar || 0) + d2.p; BAR.take = (BAR.take || 0) + d2.p; snd('till', { at: new THREE.Vector3(3.9, 1.1, -7.4), vol: .45 }); floatText(c, `+${money(d2.p)} ${d2.n.split(' ')[0]}`, '#ffd27a') }
  else floatText(c, '💧', '#bfe6ff');
  c.drunk = Math.max(0, (c.drunk || 0) + d2.d); BAR.served++; holdGlass(c, kind); c.drinkT = 22 + Math.random() * 18; c.drinkK = kind;
  if (by !== 'staff') snd('pour', { at: new THREE.Vector3(3.9, 1.1, -7.4), vol: .5 });
  talk(c, kind === 'water' ? pick(['Cheers…', 'Ta.']) : pick(['Cheers!', 'Lovely!', 'Get IN!', 'You’re a legend!', 'Ta very much!']), 1.6);
  leaveBar(c);
}
function refuseDrink(c) { if (!c.bar) return; BAR.refused++; const lvl = drunkLvl(c);
  talk(c, pick(['You what?!', 'I’m FINE!', 'I’m not even drunk!', 'Unbelievable.']), 2); floatText(c, '🚫', '#ff7b6b');
  leaveBar(c); angerAdd(c, lvl >= 2 ? 45 : 25); if ((c.anger || 0) >= 100) setTimeout(() => makeBully(c), 900) }
function startDrunkFight(c, who) {
  if (!people.includes(c) || c.state === 'leaving' || c.grudge || c.carried || c.staff) return;
  let tgt = who; if (!tgt) { const me = c.g.position, near = people.filter(o => o !== c && !o.staff && !o.djNPC && o.state !== 'leaving' && o.clubber && o.g.position.distanceTo(me) < 2.6); tgt = near.length ? pick(near) : camP.distanceTo(me) < 3.5 ? 'player' : null }
  if (!tgt) return; c.aggro = true; c.anger = Math.max(c.anger || 0, 85); c.grudge = { who: tgt, hits: 2 + Math.floor(Math.random() * 3), t: 14, cd: .5 + Math.random() * .4 };
  if (BAR.on) BAR.fights++; talk(c, pick(['You lookin’ at me?!', 'Thash MY spot!', 'Oi! You spilled my drink!', 'Say that again!', 'Come on then!']), 2.2); floatText(c, '😡', '#ff5a3d');
  if (tgt !== 'player' && tgt.feisty !== false && Math.random() < .55) setTimeout(() => { if (people.includes(tgt) && !tgt.grudge) tgt.grudge = { who: c, hits: 2, t: 10, cd: .6 } }, 800);
}
function dropGlass(c) { if (!c.glass) return; c.g.remove(c.glass); c.glass = null; const p = c.g.position;
  if (c.drinkK !== 'water' && Math.random() < .35 + drunkLvl(c) * .15) { (BAR.spills = BAR.spills || []).push([p.x + (Math.random() - .5) * .4, p.z + (Math.random() - .5) * .4, Math.random() < .4 ? 'glass' : 'beer']); if (Math.random() < .5) snd('smash', { obj: c.g, vol: .4 }) }
  else (BAR.spills = BAR.spills || []).push([p.x, p.z, 'cup']) }
const SLUR = ['I LOVE thish song!', 'You’re my BEST mate, you are!', 'Wheresh the toilets?', 'Thish DJ is a GENIUS!', 'Wooooo!', 'ONE MORE TUNE!', 'I can’t feel my faysh!', 'Shtop spinning…', 'I’m not drunk, YOU’RE drunk!'];
/* ---------- DRINK & ANGER: every clubber has a drink level and an anger meter. Anger climbs while they're drunk, when
   they're refused or pushed, and when they wait ages at the bar. At 100 they kick off and turn into a BULLY: a red ring
   on the floor and a 😡 over their head, and they keep picking fights until you KO them (a few punches/pushes) or a
   bouncer deals with them. A KO'd bully lies there seeing stars; pick them up and carry or throw them out the front door. */
const nightOn = () => !!(BAR.on || (DJ && DJ.on));
const angerOf = c => Math.round(Math.max(0, Math.min(100, c.anger || 0)));
const DRUNK_W = ['Sober', 'Tipsy', 'Drunk', 'Wasted'], moodWord = c => c.ko ? 'Knocked out' : c.bully ? 'BULLY: fighting' : angerOf(c) >= 70 ? 'Angry: about to kick off' : angerOf(c) >= 40 ? 'Grumpy' : 'Calm';
function angerAdd(c, n, why) { if (!c || !c.clubber || c.staff || c.djNPC || c.ko) return; c.anger = Math.max(0, Math.min(100, (c.anger || 0) + n)); if (why && n > 12 && !c.say && Math.random() < .5) talk(c, why, 1.8) }
function ringMat(col) { return new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }) }
let tagTexCache = new Map();
function tagTex(key) { if (tagTexCache.has(key)) return tagTexCache.get(key); const t = A.canvasTex(256, 96, (x, w, h) => { x.clearRect(0, 0, w, h); x.font = '64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(key, w / 2, h / 2 + 4) }); t.userData = t.userData || {}; tagTexCache.set(key, t); return t }
/* the little sign over someone's head: 🍺 per drink level, 💢 when they're getting angry, 😡 for a bully, 💫 when KO'd */
function moodSign(c) {
  const lvl = drunkLvl(c), a = angerOf(c), key = c.ko ? '💫' : c.bully ? '😡' : (lvl >= 3 ? '🥴' : '🍺'.repeat(lvl)) + (a >= 70 ? '💢' : '');
  if (key !== c.tagKey) { c.tagKey = key;
    if (!key) { if (c.tag) c.tag.visible = false } else { if (!c.tag) { c.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex(key), transparent: true, depthWrite: false })); c.tag.scale.set(.42, .16, 1); c.tag.renderOrder = 24; c.g.add(c.tag) } c.tag.material.map = tagTex(key); c.tag.visible = true } }
  if (c.tag && c.tag.visible) { const h = (c.av ? c.av.h : c.look.h) || 1.7; c.tag.position.set(0, h + .16 + (a >= 70 || c.bully ? Math.abs(Math.sin(performance.now() / 180)) * .05 : 0), 0) }
  const want = c.bully ? 0xff2a2a : a >= 70 ? 0xff9a2a : 0;
  if (want) { if (!c.ring) { c.ring = new THREE.Mesh(new THREE.RingGeometry(.36, .46, 36), ringMat(want)); c.ring.rotation.x = -Math.PI / 2; c.ring.position.y = .03; c.ring.renderOrder = 6; c.g.add(c.ring) }
    c.ring.material.color.setHex(want); c.ring.visible = true; const p = .7 + Math.abs(Math.sin(performance.now() / (c.bully ? 160 : 320))) * .3; c.ring.material.opacity = p * .85; c.ring.scale.setScalar(.9 + p * .2) }
  else if (c.ring) c.ring.visible = false }
function moodTick(c, dt) {
  if (!c.clubber || c.staff || c.djNPC || c.state === 'leaving') { if (c.tag) c.tag.visible = false; if (c.ring) c.ring.visible = false; return }
  if (!nightOn()) { c.anger = 0; c.bully = false; if (c.tag) c.tag.visible = false; if (c.ring) c.ring.visible = false; c.tagKey = null; return }
  if (c.ko) { c.koT -= dt; if (!c.carried) { if (c.fallen < 1 && c.koT > 1) { c.fallen = Math.min(c.koT, 30); c.pushed = c.fallen; c.fallT = 1 } }
    if (c.koT <= 0) { c.ko = false; c.bully = false; c.aggro = false; c.grudge = null; c.anger = 35; c.hp = null; c.drunk = Math.max(0, (c.drunk || 0) - 1.5); talk(c, pick(['Wha… where am I?', 'Ugh. My head.', 'Alright, alright. I’ll behave.']), 2.4) } }
  else { const lvl = drunkLvl(c); if (lvl >= 2) c.anger = Math.min(100, (c.anger || 0) + dt * (lvl - 1) * 1.1 * (c.pushed > 0 ? 2 : 1)); else c.anger = Math.max(0, (c.anger || 0) - dt * 1.2);
    if (c.bully) { c.anger = Math.max(c.anger, 80); if (!c.grudge && !(c.fallen > 0) && !c.carried) { c.bullyT = (c.bullyT == null ? 6 : c.bullyT) - dt; if (c.bullyT <= 0) { c.bullyT = 7 + Math.random() * 6; startDrunkFight(c) } } }
    else if (c.anger >= 100 && !c.grudge && !(c.fallen > 0)) makeBully(c) }
  moodSign(c);
  if (STATUS.c === c) drawStatus() }
function makeBully(c) { if (c.bully || c.ko) return; c.bully = true; c.hp = 3 + (drunkLvl(c) >= 3 ? 1 : 0); c.anger = 100; c.bullyT = 0; startDrunkFight(c);
  if (!c.bullyWarned) { c.bullyWarned = true; A.toast(`😡 ${c.name} is drunk and looking for trouble! Punch or push them to KO them, then throw them out the front door.`); snd('alarm', { obj: c.g, vol: .25 }) } }
/* your hits on a bully wear them down; enough and they're out cold */
function bullyHit(c, power = 1) { if (!c.bully || c.ko) return false; c.hp = (c.hp == null ? 3 : c.hp) - power; floatText(c, c.hp <= 0 ? 'K.O.!' : pick(['POW!', 'WHACK!', 'BIFF!']), '#ffd23f');
  if (c.hp <= 0) { knockOut(c); return true } if (!c.say) talk(c, pick(['Is that all you got?!', 'Ow! You’ll pay for that!', 'Right, you’re next!']), 1.6); c.grudge = { who: 'player', hits: 2, t: 10, cd: .9 }; return false }
function knockOut(c) { c.ko = true; c.koT = 30; c.grudge = null; c.aggro = false; if (c.glass) dropGlass(c); c.bar && leaveBar(c); knockDown(c); c.fallen = 30; c.pushed = 30; c.starsT = 30;
  snd('thud', { obj: c.g, vol: .9 }); if (A.xr()) A.ctrls.forEach(st => A.buzz(st.h, 1, 200)); A.toast(`💫 ${c.name} is out cold! Pick them up and carry them out the front door (or throw them through it).`);
  people.filter(o => o.clubber && o !== c && !o.say && o.g.position.distanceTo(c.g.position) < 4).slice(0, 3).forEach((o, k) => setTimeout(() => talk(o, pick(['YESSS!', 'Get him out!', 'Sorted!', 'Nice one!', 'Good riddance!']), 1.6), 300 + k * 350)); if (DJ && DJ.self) DJ.energy = clamp01(DJ.energy + .04) }
/* out the front door: carried there, thrown through it, or the "Throw out" button when you're carrying them by it */
const nearDoor = (x, z, r = 1.6) => Math.abs(x) < 1.35 && z > -r && z < 1.5;
function throwOut(c) { if (!c || c.state === 'leaving') return; if (c.carried) dropPerson(c, new THREE.Vector3(0, 0, 0));
  const wasBully = c.bully || c.ko; c.ko = false; c.bully = false; c.aggro = false; c.grudge = null; c.fallen = 0; c.pushed = 0; c.anger = 0; if (c.av) { c.av.wrap.rotation.set(0, 0, 0); c.av.wrap.position.set(0, 0, 0) }
  if (c.glass) dropGlass(c); c.bar && leaveBar(c); leave(c); c.g.position.set(0, 0, -.35); c.path = [new THREE.Vector3(0, 0, .8), new THREE.Vector3(.4, 0, 2.6)]; c.ejected = true;
  BAR.ejected = (BAR.ejected || 0) + 1; snd('thud', { at: new THREE.Vector3(0, 1, 0), vol: .7 }); snd('cheer', { at: new THREE.Vector3(0, 1.4, -2), vol: .45 });
  talk(c, pick(['And STAY out!', 'I’ll be back!', 'This is an outrage!', 'Fine! Your music’s rubbish anyway!']), 2);
  A.toast(wasBully ? `🚪 ${c.name} has been thrown out. The crowd loves it!` : `🚪 You threw ${c.name} out. Harsh, but it's your night.`); if (DJ && DJ.self) DJ.energy = clamp01(DJ.energy + (wasBully ? .06 : -.03)); hud(); A.ui() }
/* tapping someone on a night shows a card: their drink level, their anger, and what you can do about it */
const STATUS = { c: null, card: null, t: 0, tex: null };
function showStatus(c) { if (!STATUS.card) { STATUS.tex = A.canvasTex(512, 300, () => { }); STATUS.card = new THREE.Sprite(new THREE.SpriteMaterial({ map: STATUS.tex, transparent: true, depthTest: false, depthWrite: false })); STATUS.card.scale.set(.9, .53, 1); STATUS.card.renderOrder = 40 }
  STATUS.c = c; STATUS.t = 6; c.g.add(STATUS.card); const h = (c.av ? c.av.h : c.look.h) || 1.7; STATUS.card.position.set(0, h + .62, 0); if (c.bubble) c.bubble.visible = false; c.sayT = Math.min(c.sayT || 0, .01); STATUS.card.visible = true; drawStatus(); snd('blip', { obj: c.g, vol: .4 });
  A.toast(`${c.name}: ${DRUNK_W[drunkLvl(c)]} · anger ${angerOf(c)}% · ${moodWord(c)}`) }
function drawStatus() { const c = STATUS.c; if (!c || !STATUS.tex) return; const cv = STATUS.tex.image, x = cv.getContext('2d'), w = cv.width, h = cv.height, key = [drunkLvl(c), angerOf(c), c.ko, c.bully, c.hp].join();
  if (key === STATUS.key) return; STATUS.key = key; x.clearRect(0, 0, w, h);
  x.fillStyle = 'rgba(14,12,16,.92)'; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 26); x.fill(); x.lineWidth = 5; x.strokeStyle = c.bully ? '#ff3a3a' : angerOf(c) >= 70 ? '#ff9a2a' : '#ffd23f'; x.stroke();
  x.fillStyle = '#fff'; x.font = '700 38px Archivo,sans-serif'; x.textAlign = 'left'; x.fillText(c.name, 30, 56);
  const bar = (y, lab, v, col, txt) => { x.fillStyle = '#cfc7d6'; x.font = '600 26px Archivo,sans-serif'; x.fillText(lab, 30, y); x.fillStyle = '#2c2833'; x.beginPath(); x.roundRect(170, y - 24, 300, 30, 10); x.fill(); x.fillStyle = col; x.beginPath(); x.roundRect(170, y - 24, Math.max(8, 300 * v), 30, 10); x.fill(); x.fillStyle = '#fff'; x.font = '600 22px Archivo,sans-serif'; x.fillText(txt, 180, y - 2) };
  bar(116, '🍺 Drink', Math.min(1, (c.drunk || 0) / 8), '#e8a33a', DRUNK_W[drunkLvl(c)]); bar(170, '😠 Anger', angerOf(c) / 100, c.bully ? '#ff2a2a' : angerOf(c) >= 70 ? '#ff7a2a' : '#7ccf6a', c.ko ? 'out cold' : `${angerOf(c)}%`);
  x.fillStyle = c.bully ? '#ff8a8a' : '#cfc7d6'; x.font = '600 24px Archivo,sans-serif';
  x.fillText(c.ko ? 'KO’d: pick up, carry out the front door' : c.bully ? `BULLY · ${Math.max(0, c.hp)} more hit${c.hp === 1 ? '' : 's'} to KO` : angerOf(c) >= 70 ? 'About to kick off. Cut them off, or calm down…' : drunkLvl(c) >= 2 ? 'Getting messy. Keep an eye on them' : 'Having a nice time', 30, 230);
  x.fillStyle = '#8f879a'; x.font = '500 20px Archivo,sans-serif'; x.fillText(nightOn() ? 'Punch/push to KO bullies · throw them out the door' : '', 30, 268); STATUS.tex.needsUpdate = true }
function statusTick(dt) { if (!STATUS.card || !STATUS.card.visible) return; STATUS.t -= dt; if (STATUS.t <= 0 || !STATUS.c || STATUS.c.state === 'leaving') { STATUS.card.visible = false; STATUS.c = null; STATUS.key = null } }
/* a person thrown through the front door, or dropped by it, is out */
function doorCheck(c) { if (!nightOn() || !c.clubber || c.state === 'leaving' || c.carried || !c.wasCarried) return; const p = c.g.position, moving = c.air || Math.hypot(c.vx || 0, c.vz || 0) > .05;
  if ((moving || c.ko) && nearDoor(p.x, p.z, .9)) { c.wasCarried = false; return throwOut(c) } if (!moving) c.wasCarried = false }
function barTick(c, dt, i) {
  if (c.staff) return staffTick(c, dt);
  if (!BAR.on || !c.clubber || c.state === 'leaving' || c.carried) return false;
  if (c.drinkT > 0) { c.drinkT -= dt; if (c.drinkT <= 0) dropGlass(c) }
  const lvl = drunkLvl(c);
  if (lvl && !c.grudge) { c.slurT = (c.slurT == null ? 8 + Math.random() * 20 : c.slurT) - dt; if (c.slurT <= 0) { c.slurT = 14 + Math.random() * 26; if (!c.say) talk(c, pick(SLUR), 2) }
    if (lvl >= 3 && !c.fallen && !c.bar && Math.random() < dt * .012) { if (Math.random() < .5) { knockDown(c); talk(c, 'Whoopsh…', 1.6) } else { talk(c, '🤢', 1.6); (BAR.spills = BAR.spills || []).push([c.g.position.x + .3, c.g.position.z + .3, 'puke']) } } }
  if (!c.bar) { if (c.grudge || c.fallen > 0 || c.path.length || c.state !== 'browse' || c.drinkT > 0 || (c.mosher && pitOn())) return false; c.thirst = (c.thirst == null ? 12 + Math.random() * 45 : c.thirst) - dt; if (c.thirst <= 0) goBar(c); return false }
  if (c.grudge) { BAR.taken[c.bar.spot] = null; c.bar = null; return false }
  if (c.bar.st === 'to') { if (!c.path.length) { c.bar.st = 'wait'; c.bar.t = 0; talk(c, pick(ORDER_LINES[c.bar.want]), 3); floatText(c, DRINKS[c.bar.want].n.split(' ')[0] + '?', '#ffd27a'); drawBubble(c); hud(); A.ui() } return false }
  if (c.bar.st === 'wait') { const [bx, bz] = BAR.spots[c.bar.spot]; if (Math.hypot(c.g.position.x - bx, c.g.position.z - bz) > .35) { c.path = [new THREE.Vector3(bx, 0, bz)]; return false }
    c.bar.t += dt; c.g.rotation.y = Math.PI; if (c.av) poseAvatar(c, 0, Math.sin(performance.now() / 700 + i) * .3); c.legL.rotation.x = c.legR.rotation.x = 0;
    if (c.bar.t > 12 && !c.bar.moaned) { c.bar.moaned = true; angerAdd(c, 15); talk(c, pick(['Any chance of a drink?!', 'HELLO? Bar staff?', 'I’ve been waiting AGES', `${ORDER_LINES[c.bar.want][0]} Please!`]), 2.6) }
    if (c.bar.t > 45) { talk(c, 'Forget it. I’ll go thirsty.', 2); if (DJ && DJ.self) DJ.energy = clamp01(DJ.energy - .01); leaveBar(c) }
    return true }
  return false;
}
function drunkFX(c, i) { if (!c.av || !(c.drunk > 1.8) || c.grudge || c.fallen > 0) return; const k = Math.min(1, (c.drunk - 1.8) / 4), t = performance.now() / 1000;
  c.av.wrap.rotation.z = Math.sin(t * 1.3 + i) * .09 * k; c.av.wrap.rotation.x = (c.av.wrap.rotation.x || 0) * .5 + Math.sin(t * .9 + i * 2) * .05 * k; c.g.position.x += Math.sin(t * 1.1 + i) * .0015 * k }
/* staff behaviour: the barman walks along behind the bar and serves; the bouncer stands by the door and deals with trouble */
function staffTick(c, dt) {
  if (c.staff === 'band') return bandTick(c, dt);
  if (c.state === 'leaving' || c.carried) return false; const p = c.g.position;
  const walkTo = (x, z, sp) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < .06) return true; const s = Math.min(d, sp * dt); p.x += dx / d * s; p.z += dz / d * s; c.g.rotation.y = Math.atan2(dx, dz); c.walk = (c.walk || 0) + dt * 7; if (c.av) poseAvatar(c, Math.sin(c.walk) * 1.2); return false };
  if (c.staff === 'bar') {
    const w = BAR.taken.map((x, k) => x && x.bar && x.bar.st === 'wait' ? [x, k] : null).filter(Boolean).sort((a, b) => b[0].bar.t - a[0].bar.t)[0];
    if (!w) { if (walkTo(3.9, -8.05, 1.2)) { c.g.rotation.y = 0; if (c.av) poseAvatar(c, 0, Math.sin(performance.now() / 900) * .4) } return true }
    const [cust, k] = w, sx = BAR.spots[k][0]; if (walkTo(sx, -8.0, 1.6)) { c.g.rotation.y = 0; c.serveT = (c.serveT || 0) + dt; if (c.av) DANCE.pose(c, 'djing', performance.now() / 300, .6, 0);
      if (c.serveT > 3.2) { c.serveT = 0; snd('pour', { at: new THREE.Vector3(sx, 1.1, -7.4), vol: .4 }); serveDrink(cust, cust.bar.want, 'staff') } }
    return true }
  if (c.staff === 'bouncer') {
    if (c.job && (!people.includes(c.job) || c.job.state === 'leaving' && !c.escort)) c.job = null;
    if (!c.job) { const t = people.find(o => o !== c && !o.staff && !o.djNPC && o.state !== 'leaving' && !o.carried && (o.bully && !o.ko || o.grudge && (o.aggro || o.grudge.who !== 'player') || (o.drunk || 0) >= 7));
      if (t) { c.job = t; talk(c, pick(['Oi! You!', 'Right, that’s enough.', 'Not on my watch.']), 1.8) } }
    if (c.job) { const t = c.job, tp = t.g.position;
      if (c.escort) { if (walkTo(0, -.6, 1.4)) { c.escort = false; c.job = null } return true }
      if (walkTo(tp.x, tp.z, 2.6) || p.distanceTo(tp) < .75) { t.grudge = null; t.aggro = false; t.bar && leaveBar(t); if (t.glass) dropGlass(t); BAR.ejected++; talk(c, pick(['Right. OUT.', 'You’re done for tonight, pal.', 'Outside. Now.']), 2.2);
        setTimeout(() => talk(t, pick(['I wasn’t doing nothing!', 'Get off me!', 'This place is RUBBISH anyway!', 'I love you, man…']), 2), 700); t.danceSpot = null; t.bully = false; t.ko = false; t.clubber = false; leave(t); c.escort = true; snd('cheer', { at: tp.clone(), vol: .35 }) }
      return true }
    if (walkTo(1.45, -.95, 1.4)) { c.g.rotation.y = Math.PI; if (c.av) poseAvatar(c, 0, Math.sin(performance.now() / 1500) * .6) } return true }
  return false;
}
/* serving by hand: tap someone waiting at the bar (phone or VR) */
function barServeNear() { const w = BAR.taken.filter(x => x && x.bar && x.bar.st === 'wait').sort((a, b) => b.bar.t - a.bar.t); return w[0] || null }

/* ---------- THE MORNING AFTER: mess on the floor and a mop to clean it ---------- */
let MESSG = null, mopG = null, MOP = { held: false, head: null, stick: null, hand: null, scrubT: 0, target: null }, messTex = {};
function messTexture(k) { if (messTex[k]) return messTex[k];
  return messTex[k] = A.canvasTex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h);
    if (k === 'beer' || k === 'puke' || k === 'blood') { x.fillStyle = k === 'beer' ? 'rgba(214,150,40,.75)' : k === 'puke' ? 'rgba(150,190,60,.85)' : 'rgba(170,8,24,.9)'; for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(64 + (i ? (Math.random() - .5) * 60 : 0), 64 + (i ? (Math.random() - .5) * 60 : 0), i ? 6 + Math.random() * 12 : 30, 0, 7); x.fill() } x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(52, 52, 8, 0, 7); x.fill() }
    else if (k === 'glass') { x.strokeStyle = 'rgba(220,240,255,.9)'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { const a = 30 + Math.random() * 70, b = 30 + Math.random() * 70; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (Math.random() - .5) * 26, b + (Math.random() - .5) * 26); x.lineTo(a + (Math.random() - .5) * 20, b + (Math.random() - .5) * 20); x.closePath(); x.stroke() } x.fillStyle = 'rgba(214,150,40,.45)'; x.beginPath(); x.arc(64, 64, 26, 0, 7); x.fill() }
    else if (k === 'confetti') { const cs = ['#ff3d7f', '#19e5d5', '#ffd23f', '#9b5de5', '#fff']; for (let i = 0; i < 70; i++) { x.fillStyle = cs[i % cs.length]; x.save(); x.translate(10 + Math.random() * 108, 10 + Math.random() * 108); x.rotate(Math.random() * 3); x.fillRect(-3, -2, 7, 4); x.restore() } }
    else if (k === 'cup') { x.fillStyle = 'rgba(214,150,40,.4)'; x.beginPath(); x.arc(70, 70, 24, 0, 7); x.fill(); x.save(); x.translate(60, 58); x.rotate(.6); x.fillStyle = '#d0141b'; x.beginPath(); x.moveTo(-26, -12); x.lineTo(26, -8); x.lineTo(26, 8); x.lineTo(-26, 12); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.fillRect(22, -8, 6, 16); x.restore() } }) }
function makeMess(heads) {
  const spots = []; (BAR.spills || []).forEach(([x, z, k]) => spots.push({ x, z, k })); BAR.spills = [];
  SPLATS.forEach(o => { if (o.m.geometry.parameters.width > .15) spots.push({ x: o.m.position.x, z: o.m.position.z, k: 'blood' }) });
  const n = Math.min(26, 5 + Math.round(heads * .45)); for (let i = 0; i < n; i++) { const p = danceSpot(); spots.push({ x: p[0] + (Math.random() - .5) * .5, z: p[1] + (Math.random() - .5) * .5, k: wpick({ beer: 4, cup: 3, confetti: 2, glass: .6 }) }) }
  for (let i = 0; i < 3; i++) spots.push({ x: 3.1 + Math.random() * 1.7, z: -6.95 + Math.random() * .5, k: wpick({ beer: 3, cup: 2, glass: 1 }) });
  setTimeout(hud, 1500); C.mess = { spots: spots.filter(s => Math.abs(s.x) < 5.4 && s.z > -8.3 && s.z < -.6).slice(0, 40).map(s => ({ ...s, x: +s.x.toFixed(2), z: +s.z.toFixed(2), r: +(Math.random() * 6.3).toFixed(2), s: s.k === 'confetti' ? .7 : s.k === 'cup' ? .32 : .45 + Math.random() * .25 })), day: C.cal.day }; save(); drawMess()
}
function drawMess() {
  if (MESSG) { A.scene.remove(MESSG); MESSG.children.forEach(m => { const k = A.pickables.indexOf(m); if (k >= 0) A.pickables.splice(k, 1); m.material.dispose(); m.geometry.dispose() }) } MESSG = null;
  if (!C.mess || !C.mess.spots || !C.mess.spots.length) return; MESSG = new THREE.Group(); A.scene.add(MESSG);
  C.mess.spots.forEach((s, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s.s, s.s), new THREE.MeshBasicMaterial({ map: messTexture(s.k), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, opacity: s.dirt == null ? 1 : Math.max(.08, s.dirt) }));
    m.rotation.set(-Math.PI / 2, 0, s.r); m.position.set(s.x, .005 + i * .0002, s.z); m.userData = { type: 'mess', spot: s }; MESSG.add(m); A.pickables.push(m); s.m = m }) }
function buildMop() {
  const g = mopG = new THREE.Group(); g.position.set(-5.62, 0, -3.25); A.scene.add(g);
  const wood = new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: .7 }), yel = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: .5 });
  // bucket
  const bk = new THREE.Mesh(new THREE.CylinderGeometry(.17, .14, .3, 16, 1, true), yel); bk.position.set(.12, .15, .1); g.add(bk); const wt = new THREE.Mesh(new THREE.CircleGeometry(.16, 16), new THREE.MeshStandardMaterial({ color: 0x6f8f9a, roughness: .1 })); wt.rotation.x = -Math.PI / 2; wt.position.set(.12, .24, .1); g.add(wt);
  const sign = A.canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#ffd23f'; x.fillRect(0, 0, w, h); x.fillStyle = '#170707'; x.font = '900 46px Archivo,sans-serif'; x.textAlign = 'center'; x.fillText('⚠ MOP', w / 2, 100); x.font = '700 30px Archivo,sans-serif'; x.fillText('tap to', w / 2, 160); x.fillText('pick up', w / 2, 200) });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(.26, .26), new THREE.MeshBasicMaterial({ map: sign })); sg.position.set(.12, .52, .3); sg.rotation.y = .9; g.add(sg);
  const mop = MOP.mesh = new THREE.Group(); const stick = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, 1.3, 8), wood); stick.position.y = .65; mop.add(stick);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, .14, 12), new THREE.MeshStandardMaterial({ color: 0xece4d0, roughness: 1 })); head.position.y = .07; mop.add(head); for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.018, .14, .018), head.material); const a = i / 10 * 6.28; s.position.set(Math.cos(a) * .1, .03, Math.sin(a) * .1); s.rotation.set(Math.sin(a) * .4, 0, -Math.cos(a) * .4); mop.add(s) }
  mop.position.set(-.08, 0, -.05); mop.rotation.z = .12; g.add(mop);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(.5, 1.4, .5), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(0, .7, 0); hit.userData = { type: 'mop' }; g.add(hit); A.pickables.push(hit);
  A.EXT.block.push([-5.95, -5.3, -3.6, -2.9]); drawMess()
}
function toggleMop(h) {
  if (MOP.held) { MOP.held = false; mopG.add(MOP.mesh); MOP.mesh.scale.setScalar(1); MOP.mesh.position.set(-.08, 0, -.05); MOP.mesh.rotation.set(0, 0, .12); MOP.hand = null; A.toast('Mop back by the bucket'); A.ui(); hud(); return }
  MOP.held = true; MOP.hand = h && h.id !== 'screen' ? A.ctrls.find(st => st.h === h) : null; MOP.mesh.scale.setScalar(1); A.scene.add(MOP.mesh); snd('whoosh', { vol: .3 }); A.ui(); hud();
  A.toast(C.mess && C.mess.spots && C.mess.spots.length ? `🧹 Mop up! ${C.mess.spots.length} mess${C.mess.spots.length === 1 ? '' : 'es'} on the floor. ${A.xr() ? 'Sweep the mop over them.' : 'Tap each mess (or walk over it) to scrub it.'}` : '🧹 Got the mop. The floor’s clean though!') }
let _mh2 = null, _mf = null;
function mopTick(dt) {
  if (!MOP.held || !MOP.mesh) return; if (!_mh2) { _mh2 = new THREE.Vector3(); _mf = new THREE.Vector3() } let hx, hz, moving = 0;
  if (MOP.hand && A.xr()) { const st = MOP.hand; st.grip.getWorldPosition(_mh2); _mf.set(0, 0, -1).applyQuaternion(st.grip.getWorldQuaternion(new THREE.Quaternion())); _mf.y = 0; _mf.normalize(); hx = _mh2.x + _mf.x * .45; hz = _mh2.z + _mf.z * .45;
    MOP.mesh.position.set(hx, 0, hz); MOP.mesh.lookAt(_mh2.x, _mh2.y + .3, _mh2.z); MOP.mesh.rotateX(Math.PI / 2); const pv = MOP.prev; moving = pv ? Math.hypot(hx - pv[0], hz - pv[1]) / Math.max(dt, 1e-3) : 0; MOP.prev = [hx, hz] }
  else { A.camera.getWorldPosition(_mh2); A.camera.getWorldDirection(_mf); _mf.y = 0; _mf.normalize(); const scr = MOP.scrubT > 0, sw = Math.sin(performance.now() / (scr ? 110 : 400)) * (scr ? .14 : .02); hx = _mh2.x + _mf.x * .95; hz = _mh2.z + _mf.z * .95;
    // on a phone the mop is held in view: head at the bottom of the screen, handle running off to the bottom right
    if (MOP.mesh.parent !== A.camera) { A.camera.add(MOP.mesh); MOP.mesh.scale.setScalar(.55); MOP.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(.5, -.3, .8).normalize()) }
    MOP.mesh.position.set(.08 + sw, -.4 + Math.abs(sw) * .3, -.92); const pv = MOP.prev; moving = MOP.scrubT > 0 ? 2 : pv ? Math.hypot(_mh2.x - pv[0], _mh2.z - pv[1]) / Math.max(dt, 1e-3) : 0; MOP.prev = [_mh2.x, _mh2.z] }
  if (MOP.scrubT > 0) MOP.scrubT -= dt;
  if (MOP.target && MOP.target.dirt !== 0 && A.camera.getWorldPosition(_mh2).distanceTo(new THREE.Vector3(MOP.target.x, _mh2.y, MOP.target.z)) < 1.3) { MOP.scrubT = Math.max(MOP.scrubT, .3); scrub(MOP.target, dt * 1.1); }
  if (!C.mess || !C.mess.spots) return;
  if (moving > .25) C.mess.spots.forEach(s => { if (Math.hypot(s.x - hx, s.z - hz) < s.s * .5 + (MOP.hand ? .14 : .3)) scrub(s, dt * Math.min(MOP.hand ? 1.6 : 3, .5 + moving * (MOP.hand ? .5 : 1))) });
}
function suds(x, z) { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.02 + Math.random() * .03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 })); b.position.set((Math.random() - .5) * .3, .02, (Math.random() - .5) * .3); g.add(b) } g.position.set(x, 0, z); A.scene.add(g); let t = 0;
  KICK.fx = (KICK.fx || []).concat([dt => { t += dt; g.children.forEach((b, i) => { b.position.y += dt * (.25 + i * .05); b.material.opacity = Math.max(0, .75 - t) }); if (t > .8) { A.scene.remove(g); g.children.forEach(b => { b.geometry.dispose(); b.material.dispose() }); return true } return false }]) }
function scrub(s, amt) { s.dirt = (s.dirt == null ? 1 : s.dirt) - amt; if (Math.random() < amt * 6) suds(s.x, s.z); MOP.squeakT = (MOP.squeakT || 0) - amt; if (MOP.squeakT <= 0) { MOP.squeakT = .35; snd('step', { at: new THREE.Vector3(s.x, .1, s.z), vol: .35, rate: 1.6 }); if (MOP.hand) A.buzz(MOP.hand.h, .2, 20) }
  if (s.m) s.m.material.opacity = Math.max(0, s.dirt);
  if (s.dirt <= 0) { const i = C.mess.spots.indexOf(s); if (i >= 0) C.mess.spots.splice(i, 1); if (s.m) { const k = A.pickables.indexOf(s.m); if (k >= 0) A.pickables.splice(k, 1); s.m.parent && s.m.parent.remove(s.m) } if (MOP.target === s) MOP.target = null;
    snd('blip', { vol: .3, rate: 1.5 }); if (!C.mess.spots.length) { C.mess = null; popAdd(.8); snd('fanfare', { vol: .45 }); A.toast('✨ Spotless! The shop’s ready for customers. Popularity +0.8') } save() } }
function messPick(h, hit) { const s = hit.object.userData.spot; if (!MOP.held) return A.toast(`${{ beer: 'Sticky beer', puke: 'Ew. Sick', blood: 'Blood from the pit', glass: 'Broken glass', cup: 'An empty cup', confetti: 'Confetti' }[s.k] || 'Mess'}. Grab the mop by the counter (left wall).`);
  MOP.target = s; const cp = A.camera.getWorldPosition(new THREE.Vector3()), d = Math.hypot(cp.x - s.x, cp.z - s.z); if (d > 1.2 && !A.xr()) { const k = (d - .8) / d; A.go(new THREE.Vector3(cp.x + (s.x - cp.x) * k, 0, cp.z + (s.z - cp.z) * k)) } MOP.scrubT = 1.2 }
const messN = () => C.mess && C.mess.spots ? C.mess.spots.length : 0;

/* ---------------------------------------------------------------
   INIT
   --------------------------------------------------------------- */
export function init(api) {
  A = api; THREE = api.THREE; DANCE.init(THREE); window.DANCE = DANCE; if (window.__LIBUSER && A.D && A.D.user !== 'Samdiddysam') KEY = KEY0 + ':' + A.D.user; load(); camP = new THREE.Vector3();
  // staff box on the counter
  const bg = new THREE.Group(); bg.position.set(-5.15, 1.03, -1.95); A.scene.add(bg);
  const wood = A.M.crateWood || A.M.wood;
  [[.42, .02, .32, 0, 0, 0], [.42, .16, .02, 0, .08, .15], [.42, .16, .02, 0, .08, -.15], [.02, .16, .32, .2, .08, 0], [.02, .16, .32, -.2, .08, 0]].forEach(([w, h, d, x, y, z]) => A.box(w, h, d, wood, x, y, z, bg));
  const lab = A.canvasTex(512, 160, (x, w, h) => { x.fillStyle = '#ffd23f'; x.fillRect(0, 0, w, h); x.fillStyle = '#170707'; x.textAlign = 'center'; x.font = '54px "Archivo Black",sans-serif'; x.fillText('STAFF BOX', w / 2, 70); x.font = '800 30px Archivo,sans-serif'; x.fillText('drop a record in: it’s yours', w / 2, 120) });
  const lm = new THREE.Mesh(new THREE.PlaneGeometry(.4, .125), new THREE.MeshBasicMaterial({ map: lab })); lm.position.set(0, .09, .162); bg.add(lm);
  const bhit = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, .42), new THREE.MeshBasicMaterial({ visible: false })); bhit.position.y = .12; bhit.userData = { type: 'staffbox' }; bg.add(bhit); A.pickables.push(bhit);
  boxPos = new THREE.Vector3(-5.15, 1.1, -1.95);
  // counter bell: tap it to call the next customer instead of waiting
  const bell = new THREE.Group(); bell.position.set(-4.3, 1.03, -1.62); A.scene.add(bell);
  const bm = new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: .9, roughness: .25 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.045, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), bm); dome.position.y = .012; bell.add(dome);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.055, .06, .012, 20), new THREE.MeshStandardMaterial({ color: 0x1a1a1a })); base.position.y = .006; bell.add(base);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.009, 10, 8), bm); knob.position.y = .06; bell.add(knob);
  const bhit2 = new THREE.Mesh(new THREE.BoxGeometry(.16, .14, .16), new THREE.MeshBasicMaterial({ visible: false })); bhit2.position.y = .05; bhit2.userData = { type: 'counterbell' }; bell.add(bhit2); A.pickables.push(bhit2);
  bellObj = bell; calInit();
  calC = document.createElement('canvas'); calC.width = 512; calC.height = 640; calT = new THREE.CanvasTexture(calC); calT.colorSpace = THREE.SRGBColorSpace;
  const cm = new THREE.Mesh(new THREE.PlaneGeometry(.44, .55), new THREE.MeshStandardMaterial({ map: calT, roughness: .9 })); cm.position.set(-5.955, 1.62, -2.42); cm.rotation.y = Math.PI / 2; A.scene.add(cm); drawCal();
  // tip jar, till drawer, stamp, mystery crate
  jar = new THREE.Mesh(new THREE.CylinderGeometry(.06, .055, .16, 20, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .28, roughness: .05, side: THREE.DoubleSide })); jar.position.set(-4.05, 1.035 + .08, -1.55); jar.userData.n = 0; A.scene.add(jar); jar.position.y = 1.035;
  jar.geometry.translate(0, .08, 0); const jl = A.canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#ffd23f'; x.fillRect(0, 0, w, h); x.fillStyle = '#170707'; x.font = '40px "Permanent Marker",cursive'; x.textAlign = 'center'; x.fillText('TIPS', w / 2, 48) }); const jlm = new THREE.Mesh(new THREE.PlaneGeometry(.09, .025), new THREE.MeshBasicMaterial({ map: jl })); jlm.position.set(0, .09, .062); jar.add(jlm);
  drawer = A.box(.34, .08, .3, A.M.woodDark, -3.95, .92, -1.62); drawer.userData.z0 = -1.62; A.box(.08, .02, .01, A.M.metal, 0, 0, .155, drawer);
  stampObj = new THREE.Group(); stampObj.position.set(-4.75, 1.035, -2.2); A.scene.add(stampObj); A.box(.07, .025, .05, A.M.black, 0, .0125, 0, stampObj); const sh2 = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .07, 10), A.M.red || A.M.wood); sh2.position.y = .06; stampObj.add(sh2); const kn = new THREE.Mesh(new THREE.SphereGeometry(.022, 12, 10), A.M.red || A.M.wood); kn.position.y = .1; stampObj.add(kn);
  const sth = new THREE.Mesh(new THREE.BoxGeometry(.16, .18, .16), new THREE.MeshBasicMaterial({ visible: false })); sth.position.y = .07; sth.userData = { type: 'stamp' }; stampObj.add(sth); A.pickables.push(sth);
  const mc = new THREE.Group(); mc.position.set(-3.2, .62, -2.0); A.scene.add(mc); A.box(.36, .62, .28, A.M.woodDark, -3.2, .31, -2.0); A.EXT.block.push([-3.45, -2.95, -2.2, -1.8]); const cw = A.M.crateWood || A.M.wood;[[.42, .03, .32, 0, .015, 0], [.42, .2, .02, 0, .1, .15], [.42, .2, .02, 0, .1, -.15], [.02, .2, .32, .2, .1, 0], [.02, .2, .32, -.2, .1, 0]].forEach(([a, b, c2, x, y, z]) => A.box(a, b, c2, cw, x, y, z, mc));
  for (let k = 0; k < 6; k++) A.box(.3, .3, .006, new THREE.MeshLambertMaterial({ color: [0x8a6a4a, 0x7a5a3a, 0x9a7a55][k % 3] }), 0, .17, -.11 + k * .045, mc).rotation.x = -.25;
  const ml = A.canvasTex(512, 128, (x, w, h) => { x.fillStyle = '#170707'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd23f'; x.font = '58px "Archivo Black",sans-serif'; x.textAlign = 'center'; x.fillText('MYSTERY ?', w / 2, 84) }); const mlm = new THREE.Mesh(new THREE.PlaneGeometry(.4, .1), new THREE.MeshBasicMaterial({ map: ml })); mlm.position.set(0, .1, .162); mc.add(mlm); const mlm2 = mlm.clone(); mlm2.position.z = -.162; mlm2.rotation.y = Math.PI; mc.add(mlm2);
  const mh = new THREE.Mesh(new THREE.BoxGeometry(.46, .4, .36), new THREE.MeshBasicMaterial({ visible: false })); mh.position.y = .15; mh.userData = { type: 'mystery' }; mc.add(mh); A.pickables.push(mh);
  // serving mark: where the front customer stands
  mark = new THREE.Mesh(new THREE.RingGeometry(.28, .36, 40), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .55, depthWrite: false })); mark.rotation.x = -Math.PI / 2; mark.position.set(SPOTS[0][0], .013, SPOTS[0][1]); mark.visible = false; A.scene.add(mark);
  // Staff Picks stand against the front wall, under the poster
  const ps = new THREE.Group(); ps.position.set(-2.3, 0, -.22); A.scene.add(ps);
  A.box(1.1, .9, .3, A.M.woodDark, 0, .45, 0, ps); const ledge = A.box(1.1, .04, .12, A.M.wood, 0, .92, -.14, ps);
  const sl = A.canvasTex(512, 96, (x, w2, h2) => { x.fillStyle = '#ffd23f'; x.fillRect(0, 0, w2, h2); x.fillStyle = '#170707'; x.font = '60px "Archivo Black",sans-serif'; x.textAlign = 'center'; x.fillText('STAFF PICKS', w2 / 2, 70) });
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(.9, .17), new THREE.MeshBasicMaterial({ map: sl })); sm.position.set(0, .7, -.151); sm.rotation.y = Math.PI; ps.add(sm);
  [-.36, 0, .36].forEach(dx => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.3, .3), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.position.set(dx, 1.09, -.1); m.rotation.set(-.25, Math.PI, 0); m.visible = false; ps.add(m); picksSlots.push(m) });
  const phit = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, .6), new THREE.MeshBasicMaterial({ visible: false })); phit.position.y = .7; phit.userData = { type: 'staffpicks' }; ps.add(phit); A.pickables.push(phit);
  A.EXT.block.push([-2.9, -1.7, -.55, 0]); drawPicks();
  // shop upgrades board on the left wall by the counter
  const uc = document.createElement('canvas'); uc.width = 1024; uc.height = 768; const ut = new THREE.CanvasTexture(uc); ut.colorSpace = THREE.SRGBColorSpace; upsBoard = { c: uc, t: ut };
  const ub = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .825), new THREE.MeshBasicMaterial({ map: ut })); ub.position.set(-5.95, 1.65, -1.05); ub.rotation.y = Math.PI / 2; ub.userData = { type: 'upgrades' }; A.scene.add(ub); A.pickables.push(ub);
  A.box(.03, .88, 1.16, A.M.woodDark, -5.99, 1.65, -1.05); drawUps(); buildUpgradeProps();
  // VR wrist ticket, beside the left hand's guide so they don't overlap
  ticketC = document.createElement('canvas'); ticketC.width = 512; ticketC.height = 360; const tt = new THREE.CanvasTexture(ticketC); tt.colorSpace = THREE.SRGBColorSpace;
  ticket = new THREE.Mesh(new THREE.PlaneGeometry(.15, .105), new THREE.MeshBasicMaterial({ map: tt, depthTest: false })); ticket.renderOrder = 21; ticket.position.set(-.135, .085, .05); ticket.rotation.set(-.85, .35, 0); ticket.visible = false;
  hudEl = document.getElementById('whud');
  const E = A.EXT;
  E.board = drawBoard;
  E.canPlay = own; E.price = al => money(priceOf(al)); E.onShift = () => !!SH;
  E.pick.paper = () => { const r = C.reviews && C.reviews[0]; if (r) A.toast(`📰 ${PAPER} ${starStr(r.stars)} “${r.head}” ${r.body}`) };
  E.pick.cat = catPick; E.pick.fallen = fallenPick; E.pick.usedcrate = () => { renderPanel(); A.openPanel('pwork'); setTimeout(() => { const el = document.getElementById('usedstock'); el && el.scrollIntoView() }, 200) };
  E.pick.mop = h => toggleMop(h); E.pick.mess = messPick; E.pick.bar = () => { const c = barServeNear(); if (c) serveDrink(c); else A.toast(BAR.on ? 'Nobody’s waiting at the bar' : 'The bar opens on DJ nights') };
  E.pick.customer = (h, hit) => { const c = hit.object.userData.cust; if (c && c.bar && c.bar.st === 'wait' && !h.held) return serveDrink(c); if (c && c.clubber && nightOn() && !c.staff && !c.djNPC && !h.held) return showStatus(c); if (c && c.staff) return talk(c, c.staff === 'bar' ? pick(['Busy night!', 'What can I get ya? Oh, it’s you.', 'Glasses won’t wash themselves.']) : pick(['All quiet.', 'Nobody gets past me.', 'You alright, boss?']), 2); if (c && c.djNPC) { if (h.held) return deckRecord(h.held.al); return askDJ() } if (c && c.npc) { if (h.held) return talk(c, pick([`“${h.held.al.t}”? Banger. You’ve good taste.`, `Ooh, ${h.held.al.a}. I saw them years ago.`, 'Lovely. Put that on in the listening room!']), 3); return talk(c, c.npc.intro, 5) } give(h, c) };
  E.pick.bubble = (h, hit) => { const c = hit.object.userData.cust; if (!hit.uv || !c) return; const px = hit.uv.x * 640, py = (1 - hit.uv.y) * 400, r = (c.bRows || []).find(([a, b, cc, d]) => px >= a && px <= cc && py >= b && py <= d); if (r) { snd('blip', { obj: c.g, y: c.look.h + .3, vol: .5 }); r[4]() } else give(h, c) };
  E.pick.staffbox = h => buy(h);
  E.pick.counterbell = () => ringBell();
  E.pick.stamp = h => stampHeld(h);
  E.pick.mystery = h => { if (h.held) return A.toast('Free up a hand to dig in the mystery crate'); const al = pick(A.ALL.filter(a => !a.single && !A.isOut(a.key))); if (!al) return; MYST.add(al.key); A.grabAlbum(h, al); A.toast('Mystery crate: no labels, no idea. You pulled one out!') };
  E.pick.misfile = (h, hit) => refile(hit.object);
  E.moveX = () => rank() >= 2 ? 1.15 : 1;
  E.speakers.push(() => A.areaOf(A.dolly.position.x) === 'home' ? [] : SPK.map(x => x.src));
  listeners.owned.push(() => A.refreshOwned && A.refreshOwned());
  E.findVague = () => !!SH && SH.def.patience <= 80 && C.shifts > 0;
  E.pick.staffpicks = h => setPick(h);
  E.hoverRect = E.hoverRect || {};
  E.hoverRect.upgrades = hit => { const y = (1 - hit.uv.y) * 768, xx = hit.uv.x * 1024, r = upsRows.find(([a, b, f, x0, x1]) => y >= a && y <= b && (x0 == null || (xx >= x0 && xx <= x1))); return r ? [r[3] == null ? 30 : r[3], r[0], r[4] == null ? 994 : r[4], r[1], 1024, 768] : null };
  E.hoverRect.shiftboard = hit => { const y = (1 - hit.uv.y) * 640, xx = hit.uv.x * 1024, rs = boardRows.filter(([a, b]) => y >= a && y <= b); if (!rs.length) return null;
    const r = rs.length > 1 ? rs[xx > 512 ? rs.length - 1 : 0] : rs[0], split = rs.length > 1, right = split && r === rs[rs.length - 1];
    return [r[3] != null ? r[3] : split ? (right ? 520 : 40) : 40, r[0], r[4] != null ? r[4] : split ? (right ? 984 : 504) : 984, r[1], 1024, 640] };
  E.hoverRect.djdesk = hit => { if (!DJ || !DJ.self) return null; const px = hit.uv.x * 1024, py = (1 - hit.uv.y) * 640, c = conCells.find(([a, b, cc, d]) => px >= a && px <= cc && py >= b && py <= d); return c ? [c[0], c[1], c[2], c[3], 1024, 640] : null };
  E.pick.upgrades = (h, hit) => { if (!hit.uv) return; const y = (1 - hit.uv.y) * 768, xx = hit.uv.x * 1024, r = upsRows.find(([a, b, f, x0, x1]) => y >= a && y <= b && (x0 == null || (xx >= x0 && xx <= x1))); if (r) r[2]() };
  E.autoDJ = () => !!SH && has('dj');
  E.trackEnd = () => { if (SH && has('dj')) setTimeout(() => A.shopShuffle(true), 900) };
  listeners.cash.push(drawUps);
  E.pick.shiftboard = (h, hit) => { if (!hit.uv) return; const y = (1 - hit.uv.y) * 640, xx = hit.uv.x * 1024, rs = boardRows.filter(([a, b]) => y >= a && y <= b), r = rs.length > 1 ? rs[xx > 512 ? rs.length - 1 : 0] : rs[0]; if (r) r[2](); else if (!SH) { renderPanel(); A.openPanel('pwork') } };
  E.release.push(h => { if (!h.held) return false; const hp = h.anchor.getWorldPosition(new THREE.Vector3());
    if (hp.distanceTo(boxPos) < .35) { buy(h); return true }
    const c = front(); if (c && hp.distanceTo(pos(c)) < .75) { give(h, c); return true } return false });
  E.find.push(() => { const c = front(); if (c && c.help === 0) { c.help = 1; if (SH) SH.till++; A.toast(`Looked it up: tip halved (${Math.max(0, tillCap() - SH.till)} till lookups left this shift)`) } });
  E.tick.push(tick); E.tick.push(dt => { mopTick(dt); kickTick(dt); catTick(dt); wxTick(dt); if (!neonDone && has('neon2')) placeNeon() }); C.stock = C.stock || []; story(); if (sandbox()) sandboxBoost(); buildCat(); drawUsed(); drawWeather(); placeRon(); drawPaper();
  A.EXT.rackLists = A.EXT.rackLists || []; A.EXT.rackLists.push(lists => { if (SH && SH.def.rsd && C.rsd && C.rsd.day === C.cal.day) { const l = C.rsd.keys.map(k => A.byKey.get(k)).filter(al => al && rsdLeft(al.key) > 0); if (l.length) lists.unshift({ name: 'RSD exclusives', sub: 'limited copies, one each!', list: l }) } }); buildMop();
  E.acts.push((acts, area, held) => {
    const c = front();
    if (SH && c && area !== 'home') {
      if (held && c.req.type !== 'sell') acts.unshift([c.state === 'upsell' ? `Recommend to ${c.name}` : `Give to ${c.name}`, 'y', () => give(A.screenHand, c)]);
      optionsFor(c).forEach(([t, f]) => acts.push([t, '', f]));
    }
    if (SH && area !== 'home') { if (!SH.def.self) acts.unshift([SH.serving ? '🔔 Close the till' : '🔔 Open the till', SH.serving ? '' : 'y', ringBell]); acts.push(['Shop shuffle', '', () => A.shopShuffle()]) }
    if (!SH) NPCS.filter(c => c.npcNear).forEach(c => { acts.push([`💬 ${c.name}: ${c.npc.spec === 'gem' ? 'hidden gem' : c.npc.spec === 'rec' ? 'recommend' : 'old flame'}`, '', () => npcSay(c, c.npc.spec)], [`💬 ${c.name}: deep cut`, '', () => npcSay(c, 'deep')]); if (c.npc.last) acts.push([`📍 Show me (${c.name})`, 'y', () => A.pointAt(c.npc.last, false)]) });
    if (held && DUSTY.has(held.al.key)) acts.unshift(['🧽 Wipe off the dust', 'y', () => cleanHeld(A.screenHand)]);
    if (held && area === 'shop' && held.kind === 'sleeve' && SH && !STAMPED.has(held.al.key)) acts.push(['🔖 Stamp it', '', () => stampHeld(A.screenHand)]);
    if (held && area === 'shop') acts.push([`🏷 ${C.tags[held.al.key] ? TAGN[C.tags[held.al.key]] : 'Price tag'}`, '', () => tagHeld(A.screenHand)]);
    if (held && area !== 'home' && !own(held.al)) acts.push([`Buy for home ${money(priceOf(held.al))}`, '', () => buy(A.screenHand)]);
  });
  document.getElementById('bwork').onclick = () => { renderPanel(); A.openPanel('pwork') };
  document.getElementById('wbody').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; const w = b.dataset.w;
    if (w.startsWith('u:')) return buyUpgrade(w.slice(2));
    if (w.startsWith('dj:')) { const n = nightList()[+w.slice(3)]; if (n && n.spotify) { A.openPanel(null); boardMode = 'playlists'; djLists = null; drawBoard(); return A.toast('Pick a playlist on the chalkboard') } A.openPanel(null); return hostNight(n) }
    if (w === 'pit:go') { A.openPanel(null); return wallGo() }
    if (w.startsWith('pit:')) { A.openPanel(null); return callPit(w.slice(4)) }
    if (w.startsWith('sb:')) return sandboxAction(w);
    if (w.startsWith('sp:')) { const [, i, d] = w.split(':'), it = (C.stock || [])[+i]; if (it) { it.p = d === 'f' ? Math.max(1, Math.round(it.v * 1.15)) : Math.max(1, it.p + (+d)); save(); drawUsed() } return renderPanel() }
    if (w.startsWith('staff:')) { const k = w.slice(6); C.staff = C.staff || {}; C.staff[k] = !C.staff[k]; save(); A.toast(C.staff[k] ? `${STAFF[k].ico} Hired: ${STAFF[k].n} (${money(STAFF[k].fee)} a DJ night)` : `Let the ${STAFF[k].n.toLowerCase()} go`); return renderPanel() }
    if (w.startsWith('djhire:')) { const i = +w.slice(7), d = DJ_ROSTER[i]; if (d.pop && C.pop < d.pop && !sandbox()) return A.toast(`${d.name} only plays shops that are ${d.pop}% popular. You're at ${Math.round(C.pop)}%.`); C.djHire = i; save(); A.toast(`🎧 ${d.name} is your hired DJ`); drawBoard(); return renderPanel() }
    if (w === 'djnext') return cycleDJ(1); if (w === 'djprev') return cycleDJ(-1);
    if (w.startsWith('lt:') && window.CLUB) { window.CLUB.preset(w.slice(3)); drawConsole(); return renderPanel() }
    if (w.startsWith('lp:') && window.CLUB) { window.CLUB.palette(w.slice(3)); drawConsole(); return renderPanel() }
    if (w.startsWith('lf:') && window.CLUB) { const k = w.slice(3), L = window.CLUB.L; window.CLUB.set({ [k]: k === 'lasers' ? (L.lasers ? 0 : 2) : L[k] ? 0 : 1 }); drawConsole(); return renderPanel() }
    if (w.startsWith('lk:') && window.CLUB) { const [, k, st] = w.split(':'), L = window.CLUB.L, lim = { speed: [.2, 2.5], bright: [.2, 1.6], house: [0, 1] }[k]; window.CLUB.set({ [k]: Math.max(lim[0], Math.min(lim[1], +(L[k] + +st).toFixed(2))) }); drawConsole(); return renderPanel() }
    if (w.startsWith('gig:')) { const sel = document.getElementById('gigsel'), n = nightList().filter(x => !x.spotify && !x.band)[sel ? +sel.value : 0]; return bookGig(n, +w.slice(4)) }
    if (w === 'gigstart') { A.openPanel(null); return startGig() } if (w === 'gigcancel') return cancelGig(); if (w === 'djfull') { C.djFull = C.djFull === false; save(); return renderPanel() }
    if (w === 'end') endShift(true); else if (w === 'home') { A.openPanel(null); A.EXT.goHome && A.EXT.goHome() } else if (w[0] === 's') { REPORT = null; startShift(SHIFTS[+w.slice(1)]) } });
  renderPanel(); drawBoard(); drawGigPosters();
  buildCrate(); A.EXT.pick.djcrate = cratePick;
  A.EXT.pick.djdesk = (h, hit) => { if (!hit.uv || !DJ || !DJ.self) return; const px = hit.uv.x * 1024, py = (1 - hit.uv.y) * 640, c = conCells.find(([a, b, cc, d]) => px >= a && px <= cc && py >= b && py <= d); if (c) { c[4](); A.buzz && A.buzz(h, .4, 40) } };
  A.EXT.acts.push(acts => { if (MOP.held) acts.push(['🧹 Put the mop back', '', () => toggleMop()]);
    const w = BAR.on && barServeNear(); if (w && camP.distanceTo(w.g.position) < 4.5) { const D = DRINKS[w.bar.want]; acts.unshift([`${D.n} for ${w.name}${D.p ? ' ' + money(D.p) : ''}`, 'y', () => serveDrink(w)]); if (w.bar.want !== 'water') acts.splice(1, 0, [`💧 Water for ${w.name}`, '', () => serveDrink(w, 'water', 'force')], [`🚫 Refuse ${w.name}${drunkLvl(w) >= 2 ? ' (drunk)' : ''}`, '', () => refuseDrink(w)]) } });
  A.EXT.acts.push(acts => { if (DJ && DJ.self && DJ.on) { acts.unshift(['📣 Hype', '', gigHype]); acts.unshift([DJ.cur ? 'MIX ▶' : 'PLAY ▶', 'y', gigMix]) }
    const me = camP || A.camera.getWorldPosition(new THREE.Vector3()), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(A.camera.getWorldQuaternion(new THREE.Quaternion())); fwd.y = 0; fwd.normalize();
    const H = A.screenHand && A.screenHand.held;
    if (H && H.al && !CRATE.includes(H.al.key) && (!SH || (DJ && DJ.on) || Math.hypot(me.x + 3.4, me.z + 6.95) < 2.5)) acts.push(['📦 Add to DJ crate', '', () => { crateAdd(H.al); A.putBack(A.screenHand) }]);
    if (H && DJ && DJ.on && booth && Math.hypot(me.x + 1.6, me.z + 7.4) < 3.2) { if (DJ.self) { [0, 1].forEach(d => { if (!(d === DJ.live && DJ.cur)) acts.unshift([`💿 Put on deck ${'AB'[d]}`, 'y', () => deckRecord(H.al, d)]) }) } }
    if (djFig && DJ && DJ.on && !DJ.self && djFig.g.position.distanceTo(me) < 3.5) { acts.push(['🎧 Ask the DJ what’s playing', '', askDJ]); if (djFig.g.position.distanceTo(me) < 2.6) acts.push(['🤚 Push the DJ off the decks', '', () => { const d = djFig.g.position.clone().sub(me); d.y = 0; d.normalize(); shove(djFig, d.x * 2.2, d.z * 2.2) }]) }
    let best = null, bd = 1.5; for (const c of people) { if (c === djFig || c.state === 'leaving') continue; const d = c.g.position.clone().sub(me); d.y = 0; const L = d.length(); if (L < bd && d.normalize().dot(fwd) > .55) { bd = L; best = c } }
    const held = people.find(c => c.carried === 'screen');
    if (held && nightOn() && nearDoor(me.x, me.z, 3.2)) acts.unshift([`🚪 Throw ${held.name} out`, 'y', () => throwOut(held)]);
    if (held) { acts.unshift([`⬇️ Put ${held.name} down`, '', () => dropPerson(held, new THREE.Vector3(0, -1, 0))]); acts.unshift([`🤾 Throw ${held.name}`, 'y', () => dropPerson(held, fwd.clone().multiplyScalar(6).add(new THREE.Vector3(0, 3.5, 0)))]) }
    else if (best && best.clubber && nightOn() && !best.staff && !best.djNPC) { acts.push([`🔍 Check ${best.name}`, '', () => showStatus(best)]); if (best.bully || angerOf(best) >= 70) acts.unshift([best.ko ? `✋ Pick up ${best.name}` : `👊 Punch ${best.name}`, 'y', () => { if (best.ko) return grabPerson(best, 'screen'); const d = best.g.position.clone().sub(me); d.y = 0; d.normalize(); shove(best, d.x * 3.4, d.z * 3.4); snd('smack', { obj: best.g, vol: .7 }); pow(best.g.position.clone().add(new THREE.Vector3(0, ((best.av ? best.av.h : best.look.h) || 1.7) * .85, 0))) }]); acts.push([`🤚 Push ${best.name}`, '', () => { const d = best.g.position.clone().sub(me); d.y = 0; d.normalize(); shove(best, d.x * 2.4, d.z * 2.4) }]); if (!best.ko) acts.push([`✋ Pick up ${best.name}`, '', () => grabPerson(best, 'screen')]) }
    else if (best) { acts.push([`🤚 Push ${best.name}`, '', () => { const d = best.g.position.clone().sub(me); d.y = 0; d.normalize(); shove(best, d.x * 2.4, d.z * 2.4) }]); acts.push([`✋ Pick up ${best.name}`, '', () => grabPerson(best, 'screen')]) }
  });
  A.EXT.projectile = (pos, v, hit) => { const sp = Math.hypot(v.x, v.y, v.z); if (sp < 2) return false;
    for (const c of people) { if (hit.has(c) || c.state === 'leaving') continue; const p = c.g.position, h = (c.av ? c.av.h : c.look.h) || 1.7; if (Math.hypot(pos.x - p.x, pos.z - p.z) > .32 || pos.y < .15 || pos.y > h + .12) continue;
      hit.add(c); shove(c, v.x * .45, v.z * .45, sp > 6 ? 'thrown' : 'bump'); snd('smack', { obj: c.g, vol: .6 });
      if (c.mosher && pitOn()) floatText(c, pick(['YEAH!', 'MORE!', '🤘']), '#ff7bd5');
      else { talk(c, pick(['OW!', 'Did you just throw a RECORD at me?!', 'Hey! That’s vinyl abuse!', 'Watch where you’re chucking that!', 'My head!']), 2.2); if (SH && (c.state === 'wait' || c.state === 'upsell')) { c.shoved = (c.shoved || 0) + 1 } popAdd(-.3) }
      return true } return false };
  A.EXT.release.push(h => { if (!crateG || !h.held || !h.held.al || h.id === 'screen') return false; const hp = h.anchor.getWorldPosition(new THREE.Vector3()), cp = crateG.localToWorld(new THREE.Vector3(0, .8, 0)); if (hp.distanceTo(cp) > .4) return false; crateAdd(h.held.al); A.putBack(h); A.buzz(h, .5, 50); return true });
  A.EXT.release.push(h => { if (!booth || !DJ || !DJ.on || !h.held || h.id === 'screen') return false; const hp = h.anchor.getWorldPosition(new THREE.Vector3());
    if (h.held.kind !== 'sleeve' || !booth.userData.pl) return false; for (const P of booth.userData.pl) { if (hp.distanceTo(P.getWorldPosition(new THREE.Vector3())) < .3) { if (!DJ.self) { A.toast(`${djFig ? djFig.name : 'The DJ'} is on the decks. Push them off first!`); return false } A.playOnDeck(h, P); A.buzz(h, .5, 50); return true } } return false });
  A.EXT.grab = (st, hit) => { const c = hit.object.userData.cust; if (!c || hit.distance > 6) return false; if (grabPerson(c, st)) { st.grabbed = c; A.buzz(st.h, .5, 60); return true } return false };
  A.EXT.ungrab = st => { const c = st.grabbed; st.grabbed = null; if (c) dropPerson(c, c.cv ? c.cv.clone().multiplyScalar(1.1) : null) };
  A.EXT.deckPlace = (h, P) => boothPlace(h, P); A.EXT.freeDeck = P => boothP(P) && !!DJ && DJ.on;
  // warm the avatar cache in the background so the first shift starts quickly
  setTimeout(() => { ['Regular browser', 'Student', 'Indie kid', 'Dad on a mission'].forEach((k, i) => setTimeout(() => { const p = AVATARS[k]; if (p && p.length) fetchAvatar(pick(p)[1]).catch(() => {}) }, i * 2500)) }, 8000);
  window.WORK = { makeBully, knockOut, throwOut, showStatus, angerOf, bullyHit, nightOn, STATUS, set speed(v) { speed = v }, C, sorry, sleep, hostNight, nightList, ownFor, get DJ() { return DJ }, popAdd, nextSlot, slotLabel, calStr, hhmm, buildSet, NIGHTS, popN, setBoard: m => { boardMode = m; drawBoard() }, bookGig, startGig, cancelGig, callPit, wallGo, setSandbox, sandbox, sandboxAction, rsdReq, CAT, get STOCK() { return C.stock }, story, crateReq, buyCrate, tackleThief, reviewNight, rsdSetup, isRSD, wxNow, setupBand, BANDS, joinQueue, ringUp, allowBooth, drawMess, people_: () => people, playerHit, get KICK() { return KICK }, get pitMode() { return pitMode }, BAR, get MOP() { return MOP }, serveDrink, toggleMop, startDrunkFight, crateAdd, crateRemove, crateLoad, get CRATE() { return CRATE }, grabPerson, dropPerson, cycleDJ, DJCHOICES, boothMix, takeover, deckRecord, cueTrack, shove, askDJ, pitOn, get djFig() { return djFig }, get people() { return people }, gigLoad, gigMix, gigHype, get conCells() { return conCells }, danceSpot, PROMOS, gigCrowd, drawConsole, NPCS, npcSay, npcPick, spawnNPCs, leftOf, groove, onAir, PEDS, addPed, nextGap, makeWave, SPK, DUSTY, CLEANED, STAMPED, MYST, MIS, addMisfile, refile, stampHeld, cleanHeld, tagHeld, orderIn, sellPlaying, settle, MILESTONES, hallOfFame, floatText, coinsToJar, jar: () => jar, addReturn, RETURNS, setPick, buyUpgrade, SHOP_UPS, repTier, ringBell, hum, confetti, rank, RANKS, get SH() { return SH }, startShift: i => startShift(SHIFTS[i]), give, front, clue, askTill, chat, askMore, offer, confront, endShift, buy, SHIFTS, makeRequest, people, sameAlbum, sameArtist, baseT };
}
