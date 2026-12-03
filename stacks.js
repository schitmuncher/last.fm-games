/* Scrobble Records: THE STACKS DIRECTORY
   A board at the entrance to The Stacks. Tap a letter, then an artist, and you're taken to the
   crate with their records, opened at the first one. Works by pointing in VR or tapping on screen. */
let A, THREE;
let board = null, bc = null, bt = null, cells = [], view = { mode: 'letters', letter: 'A', page: 0 };
let ARTISTS = new Map(); // letter -> [[artist, firstAlbum, count]]
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
const POS = { x: -6.95, z: -6.95, ry: .35 };

function index() {
  ARTISTS = new Map(); const seen = new Map();
  A.ALL.filter(a => !a.single).forEach(al => { const k = al.a; if (!seen.has(k)) seen.set(k, { a: k, first: al, n: 0 }); seen.get(k).n++ });
  [...seen.values()].sort((p, q) => A.sortKey(p.a).localeCompare(A.sortKey(q.a))).forEach(e => {
    const c = A.sortKey(e.a)[0] || '#', L = /[a-z]/.test(c) ? c.toUpperCase() : '#'; if (!ARTISTS.has(L)) ARTISTS.set(L, []); ARTISTS.get(L).push(e) });
}
function draw() {
  const x = bc.getContext('2d'), W = 768, H = 960; cells = [];
  x.fillStyle = '#141010'; x.fillRect(0, 0, W, H); x.fillStyle = '#d0141b'; x.fillRect(0, 0, W, 120);
  x.fillStyle = '#fff6f2'; x.textAlign = 'center'; x.font = '58px "Archivo Black",sans-serif'; x.fillText('FIND A RECORD', W / 2, 74);
  x.font = '800 24px Archivo,sans-serif'; x.fillStyle = '#ffd23f'; x.fillText(view.mode === 'letters' ? 'Tap the first letter of the artist (“The” is ignored)' : `Artists under ${view.letter}: tap one to go to their crate`, W / 2, 108);
  if (view.mode === 'letters') {
    LETTERS.forEach((L, i) => { const col = i % 6, row = Math.floor(i / 6), cw = 112, ch = 112, x0 = 30 + col * (cw + 6), y0 = 140 + row * (ch + 8), n = (ARTISTS.get(L) || []).length;
      x.fillStyle = n ? '#ffd23f' : '#3a3030'; x.beginPath(); x.roundRect(x0, y0, cw, ch, 16); x.fill();
      x.fillStyle = n ? '#170707' : '#776'; x.font = '64px "Archivo Black",sans-serif'; x.fillText(L, x0 + cw / 2, y0 + 72); x.font = '800 18px Archivo,sans-serif'; x.fillText(n ? `${n} artists` : '', x0 + cw / 2, y0 + 100);
      if (n) cells.push([x0, y0, x0 + cw, y0 + ch, () => { view = { mode: 'artists', letter: L, page: 0 }; draw() }]) });
    const y0 = 760;
    [['7-inch singles', () => goSingles()], ['Lucky dip', () => lucky()]].forEach(([t, f], i) => { const x0 = 30 + i * 360, cw = 348;
      x.fillStyle = '#2a2222'; x.beginPath(); x.roundRect(x0, y0, cw, 90, 18); x.fill(); x.strokeStyle = '#ffd23f'; x.lineWidth = 3; x.stroke();
      x.fillStyle = '#fff6f2'; x.font = '36px "Archivo Black",sans-serif'; x.fillText(t, x0 + cw / 2, y0 + 58); cells.push([x0, y0, x0 + cw, y0 + 90, f]) });
    x.fillStyle = 'rgba(255,246,242,.6)'; x.font = '600 22px Archivo,sans-serif'; x.fillText('Crates run A to Z by artist. Hanging signs show each crate’s range.', W / 2, 910);
  } else {
    const list = ARTISTS.get(view.letter) || [], per = 18, pages = Math.max(1, Math.ceil(list.length / per)); view.page = Math.min(view.page, pages - 1);
    // second-letter tabs: jump straight to "Ba", "Be", "Bl"…
    const subs = []; list.forEach((e, i) => { const k2 = (A.sortKey(e.a).replace(/\s/g, '')[1] || '').toUpperCase(); if (k2 && !subs.some(s2 => s2[0] === k2)) subs.push([k2, i]) });
    const sw = Math.min(56, (W - 48) / Math.max(1, subs.length));
    subs.slice(0, 13).forEach(([k2, i], j) => { const x0 = 24 + j * sw, cur = Math.floor(i / per) === view.page; x.fillStyle = cur ? '#ffd23f' : '#3a3030'; x.beginPath(); x.roundRect(x0, 128, sw - 4, 48, 10); x.fill();
      x.fillStyle = cur ? '#170707' : '#fff6f2'; x.font = '800 22px Archivo,sans-serif'; x.fillText(view.letter + k2.toLowerCase(), x0 + (sw - 4) / 2, 160); cells.push([x0, 128, x0 + sw - 4, 176, () => { view.page = Math.floor(i / per); draw() }]) });
    subs.slice(13, 26).forEach(([k2, i], j) => { const x0 = 24 + j * sw, cur = Math.floor(i / per) === view.page; x.fillStyle = cur ? '#ffd23f' : '#3a3030'; x.beginPath(); x.roundRect(x0, 180, sw - 4, 40, 10); x.fill();
      x.fillStyle = cur ? '#170707' : '#fff6f2'; x.font = '800 20px Archivo,sans-serif'; x.fillText(view.letter + k2.toLowerCase(), x0 + (sw - 4) / 2, 207); cells.push([x0, 180, x0 + sw - 4, 220, () => { view.page = Math.floor(i / per); draw() }]) });
    const top = subs.length > 13 ? 228 : 186;
    list.slice(view.page * per, view.page * per + per).forEach((e, k) => { const col = k % 2, row = Math.floor(k / 2), x0 = 24 + col * 366, y0 = top + row * 62, cw = 354;
      x.fillStyle = k % 4 < 2 ? '#2a2222' : '#231c1c'; x.beginPath(); x.roundRect(x0, y0, cw, 56, 12); x.fill();
      x.textAlign = 'left'; x.fillStyle = '#fff6f2'; x.font = '800 26px Archivo,sans-serif'; x.fillText(e.a, x0 + 14, y0 + 37, cw - 80);
      x.textAlign = 'right'; x.fillStyle = '#ffd23f'; x.font = '800 20px Archivo,sans-serif'; x.fillText(String(e.n), x0 + cw - 12, y0 + 37);
      cells.push([x0, y0, x0 + cw, y0 + 56, () => goArtist(e)]) });
    x.textAlign = 'center';
    [['‹ Letters', 30, () => { view = { mode: 'letters' }; draw() }], ['‹ Page', 290, () => { view.page = (view.page - 1 + pages) % pages; draw() }], ['Page ›', 530, () => { view.page = (view.page + 1) % pages; draw() }]].forEach(([t, x0, f]) => {
      x.fillStyle = '#ffd23f'; x.beginPath(); x.roundRect(x0, 800, 208, 80, 18); x.fill(); x.fillStyle = '#170707'; x.font = '32px "Archivo Black",sans-serif'; x.fillText(t, x0 + 104, 852); cells.push([x0, 800, x0 + 208, 880, f]) });
    x.fillStyle = 'rgba(255,246,242,.7)'; x.font = '600 22px Archivo,sans-serif'; x.fillText(`page ${view.page + 1} of ${pages} · ${list.length} artists`, W / 2, 920);
  }
  bt.needsUpdate = true;
}
function toCrate(al, label) {
  const c = A.crateOf.get(al.key); if (!c) return A.toast('Not in The Stacks');
  c.crate.idx = c.i; c.crate.near = true; A.renderCrate(c.crate); const [pos, y] = A.crateStand(c.crate);
  if (A.xr()) { A.teleportTo(pos); c.crate.g.updateMatrixWorld(); A.turnToward(c.crate.g.getWorldPosition(new THREE.Vector3())) } else { A.go(pos); A.setFace(y) }
  A.pulse(c.crate.front); A.SFX.play('blip', { vol: .6 });
  A.toast(label || `${al.a}: crate ${A.short(c.crate.list[0].a)}–${A.short(c.crate.list[c.crate.list.length - 1].a)}. Flip to see them all.`);
}
function goArtist(e) { toCrate(e.first) }
function goSingles() { const s = A.crates.find(c => c.single); if (!s) return A.toast('No singles crates'); toCrate(s.list[0], '7-inch singles: A to Z by artist') }
function lucky() { const ok = A.crates.filter(c => c.list && c.list.length); const c = ok[Math.floor(Math.random() * ok.length)]; toCrate(c.list[Math.floor(Math.random() * c.list.length)], 'Lucky dip!') }
export function goToBoard() { const p = new THREE.Vector3(POS.x + Math.sin(POS.ry) * 1.3, 0, POS.z + Math.cos(POS.ry) * 1.3); if (A.xr()) { A.teleportTo(p); A.turnToward(new THREE.Vector3(POS.x, 1.3, POS.z)) } else { A.go(p); A.setFace(POS.ry) } view = { mode: 'letters' }; draw() }

export function build(api) {
  A = api; THREE = api.THREE; if (!A.HALL.ok) return; index();
  const g = new THREE.Group(); g.position.set(POS.x, 0, POS.z); g.rotation.y = POS.ry; A.scene.add(g);
  A.box(.08, .6, .08, A.M.black, 0, .3, -.03, g); A.box(.5, .04, .35, A.M.black, 0, .02, -.03, g);
  A.box(1.12, 1.4, .05, A.M.woodDark, 0, 1.32, -.04, g);
  bc = document.createElement('canvas'); bc.width = 768; bc.height = 960; bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 4;
  board = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 1.3), new THREE.MeshBasicMaterial({ map: bt })); board.position.set(0, 1.32, -.01); board.userData = { type: 'stacksdir' }; g.add(board); A.pickables.push(board);
  A.addContactShadow(POS.x, .003, POS.z, .9, .6, POS.ry);
  A.EXT.block.push([POS.x - .45, POS.x + .45, POS.z - .45, POS.z + .45]);
  A.EXT.pick.stacksdir = (h, hit) => { if (!hit.uv) return; const px = hit.uv.x * 768, py = (1 - hit.uv.y) * 960, c = cells.find(([a, b, cc, d]) => px >= a && px <= cc && py >= b && py <= d); if (c) { A.SFX.play('blip', { obj: board, vol: .5 }); c[4]() } };
  draw();
  window.STACKS = { goArtist, goToBoard, view: () => view, cells: () => cells, ARTISTS: () => ARTISTS };
}
