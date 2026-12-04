/* Scrobble Records: the arcade machine.
   Every mini game from the Scrobble Showdown page, on a cabinet in the shop, played by tapping the screen
   (trigger in VR). All questions come from your own scrobbles.
   1 Higher or lower · 2 Time attack · 3 Pointless · 4 Year detective · 5 First contact · 6 Showdown '96 */
let A, THREE, D = null, scr = null, tex = null, cells = [], G = null, hi = {}, lastDraw = 0;
const W = 768, H = 576, LSK = 'ss-arcade-hi';
const GAMES = [
  { id: 'hl', name: 'HIGHER OR LOWER', blurb: 'Which has more plays? Gets closer as your streak grows.' },
  { id: 'time', name: 'TIME ATTACK', blurb: '60 seconds of higher or lower. A wrong answer costs 5 seconds.' },
  { id: 'pointless', name: 'POINTLESS', blurb: 'Five rounds. Pick the right answer with the fewest plays. Lowest wins.' },
  { id: 'quiz', name: 'YEAR DETECTIVE', blurb: 'Number ones, peak years and most-played songs. Ten questions.' },
  { id: 'first', name: 'FIRST CONTACT', blurb: 'Which artist did you scrobble first? Keep the streak going.' },
  { id: 'sd96', name: "SHOWDOWN '96", blurb: 'The bedroom telly game: a shrinking timer, streaks and close calls.' },
];
const rnd = a => a[Math.floor(Math.random() * a.length)], shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
const fmt = n => Number(n).toLocaleString('en-GB');
const snd = (n, o = {}) => A.SFX && A.SFX.play(n, { at: new THREE.Vector3(5.4, 1.3, -6.0), ...o });
const beep = (f, v = .5) => snd('blip', { rate: f / 660, vol: v });

/* ------------------------------------------------------------ questions (same rules as the page) */
let POOL = [], YEARS = [];
function prep() { D = A.D; if (!D || !D.arts) return false; YEARS = Object.keys(D.years || {}).map(Number);
  POOL = [...D.arts.map(a => ({ kind: 'ARTIST', t: a[0], a: '', n: a[1] })), ...(D.trks || []).map(t => ({ kind: 'TRACK', t: t[1], a: t[0], n: t[2] })), ...(D.albs || []).slice(0, 150).map(t => ({ kind: 'ALBUM', t: t[1], a: t[0], n: t[2] }))]; return POOL.length > 10 }
function pairHL(lvl) { const maxR = Math.max(1.15, 3 - lvl * .15); for (let i = 0; i < 400; i++) { const x = rnd(POOL), y = rnd(POOL); if (x === y || x.n === y.n || x.t === y.t) continue; const r = Math.max(x.n, y.n) / Math.min(x.n, y.n); if (r <= maxR && r > 1.03) return [x, y] } return [POOL[0], POOL[5]] }
function qFirst() { let x, y; for (let i = 0; i < 300; i++) { x = rnd(D.arts); y = rnd(D.arts); if (x !== y && Math.abs(x[3] - y[3]) > 86400 * 45) break } return { x, y, ans: x[3] < y[3] ? 0 : 1 } }
function qQuiz() {
  const types = ['top', 'top', 'peak']; if (Object.keys(D.deep || {}).length) types.push('song'); const type = rnd(types);
  if (type === 'top') { const y = rnd(YEARS.filter(v => D.years[v].top.length >= 4)), top = D.years[y].top, right = top[0][0], opts = shuf([right, ...shuf(top.slice(1, 8).map(t => t[0])).slice(0, 3)]);
    return { q: `Number one artist of ${y}?`, opts, ans: opts.indexOf(right), reveal: `${y}: ${top.slice(0, 3).map((t, i) => `${i + 1}. ${t[0]}`).join('  ')}` } }
  if (type === 'peak') { const a = rnd(D.arts.slice(0, 150)), opts = shuf([a[4], ...shuf(YEARS.filter(v => v !== a[4])).slice(0, 3)]).map(String);
    return { q: `Year you played ${a[0]} most?`, opts, ans: opts.indexOf(String(a[4])), reveal: `${a[0]} peaked in ${a[4]}: ${fmt(a[5][a[4]])} plays` } }
  const art = rnd(Object.keys(D.deep)), l = D.deep[art], right = l[0][0], opts = shuf([right, ...shuf(l.slice(1, 8).map(t => t[0])).slice(0, 3)]);
  return { q: `Most played ${art} song?`, opts, ans: opts.indexOf(right), reveal: l.slice(0, 3).map((t, i) => `${i + 1}. ${t[0]}`).join('  ') }
}
const spread = l => { const n = l.length, seg = [[0, Math.min(3, n)], [3, Math.ceil(n / 3)], [Math.ceil(n / 3), Math.ceil(2 * n / 3)], [Math.ceil(2 * n / 3), n]], out = new Set();
  for (const [a, b] of seg) for (let k = 0; k < 20; k++) { const i = a + Math.floor(Math.random() * Math.max(1, b - a)); if (i < n && !out.has(i)) { out.add(i); break } }
  for (let i = 0; out.size < 4 && i < n; i++)out.add(i); return [...out].map(i => l[i]) };
function qPointless() {
  const cats = []; if (Object.keys(D.deep || {}).length) cats.push('track', 'track'); const yrs = YEARS.filter(y => D.years[y].top.length >= 12); if (yrs.length) cats.push('year', 'year');
  const byFirst = {}; D.arts.forEach(a => { const y = new Date(a[3] * 1000).getUTCFullYear(); (byFirst[y] = byFirst[y] || []).push(a) }); const fy = Object.keys(byFirst).filter(y => byFirst[y].length >= 6); if (fy.length) cats.push('first');
  const c = rnd(cats); let title, opts, decoy = null;
  if (c === 'track') { const art = rnd(Object.keys(D.deep)), l = D.deep[art], max = l[0][1], names = new Set(l.map(t => t[0])); title = `${art} songs`; opts = spread(l).map(t => ({ t: t[0], s: Math.round(t[1] / max * 100) })); const d = rnd(D.trks.filter(t => t[0] !== art && !names.has(t[1]))); if (d) decoy = { t: d[1], why: `by ${d[0]}` } }
  else if (c === 'year') { const y = rnd(yrs), top = D.years[y].top, max = top[0][1]; title = `Artists played in ${y}`; opts = spread(top).map(t => ({ t: t[0], s: Math.round(t[1] / max * 100) })); const d = rnd(D.arts.filter(a => !a[5][y])); if (d) decoy = { t: d[0], why: `none in ${y}` } }
  else { const y = rnd(fy), g = byFirst[y].slice().sort((a, b) => b[1] - a[1]), max = g[0][1]; title = `First heard in ${y}`; opts = spread(g).map(a => ({ t: a[0], s: Math.round(a[1] / max * 100) })); const d = rnd(D.arts.filter(a => new Date(a[3] * 1000).getUTCFullYear() != y)); if (d) decoy = { t: d[0], why: `first ${d[2]}` } }
  if (decoy) opts.push({ t: decoy.t, decoy: true, why: decoy.why, s: 100 }); return { title, opts: shuf(opts) }
}

/* ------------------------------------------------------------ game flow */
function start(id) { if (!prep()) return; snd('coin', { vol: .7 }); G = { id, score: 0, streak: 0, round: 0, t0: performance.now(), state: 'q', flash: '', tmax: 8, tq: 8, timeLeft: 60, lastT: performance.now() }; next(); draw() }
function next() {
  G.state = 'q'; G.pick = -1; G.flash = '';
  if (G.id === 'hl' || G.id === 'time' || G.id === 'sd96') { const [x, y] = pairHL(G.id === 'time' ? G.score : G.streak); G.cur = { x, y, ans: x.n > y.n ? 0 : 1 }; if (G.id === 'sd96') { G.tmax = Math.max(3.5, 8 - G.score * .15); G.tq = G.tmax } }
  else if (G.id === 'first') { const q = qFirst(); G.cur = q }
  else if (G.id === 'quiz') { if (G.round >= 10) return over(`${G.score} / 10`); G.cur = qQuiz() }
  else if (G.id === 'pointless') { if (G.round >= 5) return over(`${G.score} points`, true); G.cur = qPointless() }
}
function answer(i) {
  if (!G || G.state !== 'q') return; G.pick = i; const c = G.cur; let right;
  if (G.id === 'pointless') { const o = c.opts[i]; G.score += o.s; G.round++; G.flash = o.decoy ? `TRAP! ${o.why}: 100` : `${o.t}: ${o.s}`; beep(o.decoy ? 140 : o.s < 25 ? 1320 : 660); G.state = 'reveal'; G.until = performance.now() + 1700; return draw() }
  right = i === c.ans;
  if (G.id === 'quiz') { G.round++; if (right) { G.score++; beep(990) } else beep(160); G.flash = right ? 'CORRECT!' : 'NOPE'; G.state = 'reveal'; G.until = performance.now() + 1900; return draw() }
  if (right) { G.streak++; let pts = 1;
    if (G.id === 'sd96') { const mult = 1 + Math.floor(G.streak / 5), close = c.x && Math.abs(c.x.n - c.y.n) <= Math.max(25, Math.max(c.x.n, c.y.n) * .05); pts = (close ? 2 : 1) * mult; G.flash = close ? `CLOSE CALL! +${pts}` : mult > 1 ? `+${pts} x${mult}` : `+${pts}` } else G.flash = 'YES!';
    G.score += pts; beep(880) }
  else { beep(140); if (G.id === 'time') { G.timeLeft -= 5; G.flash = 'WRONG! -5s' } else { G.flash = 'WRONG!'; G.state = 'reveal'; G.until = performance.now() + 1500; G.dead = true; return draw() } }
  G.state = 'reveal'; G.until = performance.now() + (G.id === 'time' ? 650 : 1100); draw();
}
function over(line, lowWins) {
  const best = hi[G.id]; const better = best == null || (lowWins ? G.score < best : G.score > best); if (better && (G.score > 0 || lowWins)) { hi[G.id] = G.score; try { localStorage.setItem(LSK, JSON.stringify(hi)) } catch (e) { } }
  G.state = 'over'; G.line = line; G.newHi = better && (G.score > 0 || lowWins); snd(G.newHi ? 'fanfare' : 'no', { vol: .6 }); draw();
}
function tick() {
  if (!G) return; const now = performance.now(), dt = Math.min(.1, (now - G.lastT) / 1000); G.lastT = now;
  if (G.id === 'time' && G.state !== 'over') { G.timeLeft -= dt; if (G.timeLeft <= 0) { G.timeLeft = 0; return over(`${G.score} right`) } }
  if (G.id === 'sd96' && G.state === 'q') { G.tq -= dt; if (G.tq <= 0) { G.flash = 'TOO SLOW!'; beep(140); G.state = 'reveal'; G.dead = true; G.until = now + 1300 } }
  if (G.state === 'reveal' && now > G.until) { if (G.dead) { G.dead = false; return over(`${G.score}`) } next() }
  if (now - lastDraw > 120) draw();
}

/* ------------------------------------------------------------ drawing: a neon CRT */
const NEON = ['#ff3d7f', '#19e5d5', '#ffd23f', '#9b6dff', '#5bd17a'];
function draw() {
  if (!scr) return; lastDraw = performance.now(); const x = scr.getContext('2d'); cells = [];
  x.fillStyle = '#07041a'; x.fillRect(0, 0, W, H); const g = x.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, W * .7); g.addColorStop(0, 'rgba(60,20,120,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const mono = s => `bold ${s}px "Courier New",monospace`, glow = (c, b = 12) => { x.shadowColor = c; x.shadowBlur = b }, txt = (t, X, Y, s, c, al = 'center', mw) => { x.font = mono(s); x.textAlign = al; x.fillStyle = c; glow(c); x.fillText(t, X, Y, mw); x.shadowBlur = 0 };
  const btn = (t, X, Y, w, h, c, f, s = 22) => { x.strokeStyle = c; x.lineWidth = 3; glow(c, 10); x.strokeRect(X, Y, w, h); x.shadowBlur = 0; x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(X, Y, w, h); const lines = wrapT(x, t, w - 20, s); lines.slice(0, 3).forEach((l, i) => txt(l, X + w / 2, Y + h / 2 - (Math.min(3, lines.length) - 1) * s * .55 + i * s * 1.1 + s * .35, s, '#fff')); cells.push([X, Y, X + w, Y + h, f]) };
  if (!G) {
    txt('SCROBBLE ARCADE', W / 2, 62, 46, NEON[0]); txt('every question comes from your own scrobbles', W / 2, 96, 17, '#b8b0ff');
    GAMES.forEach((gm, i) => { const col = i % 2, row = i >> 1, X = 30 + col * 360, Y = 122 + row * 140, c = NEON[i % 5];
      x.strokeStyle = c; x.lineWidth = 3; glow(c, 12); x.strokeRect(X, Y, 348, 126); x.shadowBlur = 0; x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(X, Y, 348, 126);
      txt(`${i + 1}. ${gm.name}`, X + 16, Y + 36, 24, c, 'left', 320); x.font = mono(14); x.fillStyle = '#d8d4ff'; x.textAlign = 'left'; wrapT(x, gm.blurb, 316, 14).slice(0, 3).forEach((l, k) => x.fillText(l, X + 16, Y + 64 + k * 18));
      txt(hi[gm.id] != null ? `BEST ${hi[gm.id]}` : 'NO SCORE YET', X + 332, Y + 114, 15, '#ffd23f', 'right'); cells.push([X, Y, X + 348, Y + 126, () => start(gm.id)]) });
    if (Math.floor(performance.now() / 600) % 2) txt('PICK A GAME', W / 2, H - 18, 20, '#ffd23f');
  } else {
    const gm = GAMES.find(g2 => g2.id === G.id); txt(gm.name, 24, 36, 24, NEON[GAMES.indexOf(gm) % 5], 'left');
    const sc = G.id === 'quiz' ? `${G.score}/${G.round}` : G.id === 'pointless' ? `ROUND ${Math.min(5, G.round + (G.state === 'q' ? 1 : 0))}/5 · ${G.score} PTS` : `SCORE ${G.score}`;
    txt(sc, W - 24, 36, 22, '#ffd23f', 'right'); btn('MENU', W / 2 - 50, 10, 100, 36, '#888', () => { G = null; draw() }, 16);
    if (G.id === 'time') { x.fillStyle = '#222'; x.fillRect(24, 52, W - 48, 10); x.fillStyle = G.timeLeft > 10 ? '#5bd17a' : '#ff5a63'; x.fillRect(24, 52, (W - 48) * G.timeLeft / 60, 10); txt(`${Math.ceil(G.timeLeft)}s`, W - 24, 82, 18, '#fff', 'right') }
    if (G.id === 'sd96' && G.state === 'q') { x.fillStyle = '#222'; x.fillRect(24, 52, W - 48, 10); x.fillStyle = G.tq / G.tmax > .35 ? '#5bd17a' : '#ff5a63'; x.fillRect(24, 52, (W - 48) * Math.max(0, G.tq / G.tmax), 10) }
    if (G.state === 'over') {
      txt('GAME OVER', W / 2, 190, 64, NEON[0]); txt(G.line, W / 2, 260, 40, '#ffd23f'); if (G.newHi) txt('NEW HIGH SCORE!', W / 2, 310, 30, NEON[4]);
      btn('PLAY AGAIN', W / 2 - 250, 360, 230, 80, NEON[1], () => start(G.id), 26); btn('MENU', W / 2 + 20, 360, 230, 80, NEON[3], () => { G = null; draw() }, 26);
    } else if (G.id === 'quiz') {
      const c = G.cur; txt(c.q, W / 2, 120, 26, '#fff', 'center', W - 40);
      c.opts.forEach((o, i) => { const X = 30 + (i % 2) * 360, Y = 160 + (i >> 1) * 150, col = G.state === 'reveal' ? (i === c.ans ? NEON[4] : i === G.pick ? '#ff5a63' : '#555') : NEON[i % 5]; btn(o, X, Y, 348, 130, col, () => answer(i), 24) });
      if (G.state === 'reveal') { txt(G.flash, W / 2, 486, 28, G.pick === c.ans ? NEON[4] : '#ff5a63'); txt(c.reveal, W / 2, 530, 16, '#d8d4ff', 'center', W - 40) }
    } else if (G.id === 'pointless') {
      const c = G.cur; txt(c.title, W / 2, 104, 26, '#fff', 'center', W - 40); txt('pick a right answer with as FEW plays as you dare', W / 2, 132, 15, '#b8b0ff');
      c.opts.forEach((o, i) => { const Y = 150 + i * 66, rev = G.state === 'reveal'; btn(rev ? `${o.t}  ${o.decoy ? '✕ 100' : o.s}` : o.t, 60, Y, W - 120, 58, rev ? (i === G.pick ? NEON[2] : o.decoy ? '#ff5a63' : '#555') : NEON[i % 5], () => answer(i), 22) });
      if (G.state === 'reveal') txt(G.flash, W / 2, 545, 24, NEON[2]);
    } else {
      const c = G.cur, first = G.id === 'first', cards = first ? [{ kind: `${fmt(c.x[1])} PLAYS`, t: c.x[0], rev: 'FIRST: ' + c.x[2] }, { kind: `${fmt(c.y[1])} PLAYS`, t: c.y[0], rev: 'FIRST: ' + c.y[2] }] : [c.x, c.y].map(o => ({ kind: o.kind, t: o.t, a: o.a, rev: fmt(o.n) + ' PLAYS' }));
      txt(first ? 'WHICH DID YOU SCROBBLE FIRST?' : 'WHICH HAS MORE PLAYS?', W / 2, 112, 26, '#fff');
      cards.forEach((o, i) => { const X = 30 + i * 370, rev = G.state === 'reveal', col = rev ? (i === c.ans ? NEON[4] : '#ff5a63') : NEON[i ? 1 : 0];
        x.strokeStyle = col; x.lineWidth = 4; glow(col, 14); x.strokeRect(X, 140, 338, 300); x.shadowBlur = 0; x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(X, 140, 338, 300);
        txt(o.kind, X + 169, 178, 16, '#b8b0ff'); x.font = mono(26); wrapT(x, o.t, 300, 26).slice(0, 4).forEach((l, k) => txt(l, X + 169, 230 + k * 32, 26, '#fff'));
        if (o.a) txt(o.a, X + 169, 370, 17, '#d8d4ff', 'center', 310); if (rev) txt(o.rev, X + 169, 415, 22, '#ffd23f', 'center', 310); cells.push([X, 140, X + 338, 440, () => answer(i)]) });
      txt('VS', W / 2, 300, 34, NEON[2]); if (G.state === 'reveal') txt(G.flash, W / 2, 500, 34, G.pick === c.ans ? NEON[4] : '#ff5a63');
      if (G.id === 'hl' || G.id === 'first' || G.id === 'sd96') txt(`STREAK ${G.streak}${hi[G.id] != null ? `   BEST ${hi[G.id]}` : ''}`, W / 2, 545, 18, '#d8d4ff');
    }
  }
  x.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < H; y += 3)x.fillRect(0, y, W, 1); // scanlines
  tex.needsUpdate = true;
}
function wrapT(x, t, w, s) { x.font = `bold ${s}px "Courier New",monospace`; const out = []; let ln = ''; for (const wd of String(t).split(/\s+/)) { const tt = ln ? ln + ' ' + wd : wd; if (x.measureText(tt).width > w && ln) { out.push(ln); ln = wd } else ln = tt } if (ln) out.push(ln); return out }

/* ------------------------------------------------------------ the cabinet */
function build() {
  const g = new THREE.Group(); g.position.set(5.5, 0, -6.0); g.rotation.y = -Math.PI / 2; A.scene.add(g);
  const body = new THREE.MeshStandardMaterial({ color: 0x1b1036, roughness: .5 }), side = A.canvasTex(256, 512, (x, w, h) => { x.fillStyle = '#1b1036'; x.fillRect(0, 0, w, h); ['#ff3d7f', '#19e5d5', '#ffd23f'].forEach((c, i) => { x.strokeStyle = c; x.lineWidth = 14; x.beginPath(); x.moveTo(-20, 160 + i * 40); x.lineTo(w + 20, 60 + i * 40); x.stroke() }) });
  const sideM = new THREE.MeshStandardMaterial({ map: side, roughness: .5 });
  const shape = new THREE.Shape([[-.36, 0], [.36, 0], [.36, .95], [.18, 1.12], [.24, 1.75], [.36, 1.9], [-.36, 1.9], [-.36, 0]].map(([a, b]) => new THREE.Vector2(a, b)));
  const sideGeo = new THREE.ExtrudeGeometry(shape, { depth: .04, bevelEnabled: false });
  [-.36, .32].forEach(dx => { const m = new THREE.Mesh(sideGeo, [sideM, body]); m.rotation.y = Math.PI / 2; m.position.set(dx, 0, 0); g.add(m) });
  A.box(.68, .95, .62, body, 0, .475, -.05, g); A.box(.68, .9, .2, body, 0, 1.4, -.28, g); A.box(.68, .12, .45, body, 0, 1.96, -.17, g);
  // control panel, joystick and buttons
  const panel = A.box(.68, .05, .3, new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .4 }), 0, 1.0, .15, g); panel.rotation.x = -.35;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .09, 8), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: .6 })); stick.position.set(-.16, 1.06, .16); g.add(stick);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.026, 14, 10), new THREE.MeshStandardMaterial({ color: 0xd0141b, roughness: .3 })); ball.position.set(-.16, 1.1, .16); g.add(ball);
  [[.05, 0xffd23f], [.13, 0x19b5a5], [.21, 0xff3d7f]].forEach(([dx, c]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .02, 16), new THREE.MeshStandardMaterial({ color: c, roughness: .3, emissive: c, emissiveIntensity: .25 })); b.position.set(dx, 1.045, .15); b.rotation.x = -.35; g.add(b) });
  // the screen
  scr = document.createElement('canvas'); scr.width = W; scr.height = H; tex = new THREE.CanvasTexture(scr); tex.colorSpace = THREE.SRGBColorSpace;
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(.6, .45), new THREE.MeshBasicMaterial({ map: tex })); sm.position.set(0, 1.42, -.1); sm.rotation.x = -.18; sm.userData = { type: 'arcade' }; g.add(sm); A.pickables.push(sm);
  const bez = A.box(.66, .51, .01, new THREE.MeshStandardMaterial({ color: 0x050505 }), 0, 1.42, -.112, g); bez.rotation.x = -.18;
  // lit marquee
  const mq = A.canvasTex(1024, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#2a0b4d'); gr.addColorStop(.5, '#4b1385'); gr.addColorStop(1, '#2a0b4d'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.font = '120px "Permanent Marker",cursive'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff3d7f'; x.shadowBlur = 30; x.fillStyle = '#ffd23f'; x.fillText('SCROBBLE ARCADE', w / 2, h / 2 + 6, w * .92) });
  const mm = new THREE.Mesh(new THREE.PlaneGeometry(.66, .17), new THREE.MeshBasicMaterial({ map: mq })); mm.position.set(0, 1.82, .02); mm.rotation.x = -.1; g.add(mm);
  const glowL = new THREE.PointLight(0x9b6dff, 1.2, 2.4, 2); glowL.position.set(0, 1.5, .4); g.add(glowL);
  A.box(.08, .05, .01, new THREE.MeshStandardMaterial({ color: 0x888888, metalness: .8 }), 0, .7, .265, g); // coin slot
  A.EXT.block.push([5.05, 5.98, -6.42, -5.58]);
  draw();
}

export function init(api) {
  A = api; THREE = A.THREE; try { hi = JSON.parse(localStorage.getItem(LSK) || '{}') } catch (e) { hi = {} }
  build();
  A.EXT.pick.arcade = (h, hit) => { if (!hit.uv) return; const px = hit.uv.x * W, py = (1 - hit.uv.y) * H, c = cells.find(([a, b, cc, d]) => px >= a && px <= cc && py >= b && py <= d); if (c) { A.buzz && A.buzz(h, .25, 20); beep(1200, .25); c[4](); draw() } };
  A.EXT.tick.push(() => { if (G) tick(); else if (performance.now() - lastDraw > 600) draw() });
  window.ARCADE = { start, answer, get G() { return G }, hi, GAMES, draw, menu: () => { G = null; draw() } };
}
