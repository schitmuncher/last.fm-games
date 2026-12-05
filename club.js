/* Scrobble Records: club lighting for DJ nights.
   Mirror ball (with light spots sweeping the walls), four moving-head beams on a truss (the booth's lights take their colours), a laser fan from above the booth, an LED dance floor and speaker stacks that thump.
   Everything follows the beat: the real bass of the music when it can be measured (previews through the shop's
   3D audio), otherwise the night's tempo. House lights dim while the club is on.
   window.CLUB = { on({bpm, mood, energy}), off(), set energy(0..1), phase, beat, kick() } */
let A, THREE, rig = null, on = false, k = 0, energy = .7, bpm = 120, mood = 'party', pal = null;
let phase = 0, beats = 0, pulse = 0, lastKick = 0, avg = .2, measured = 0, pat = 0, t = 0;
const MB = [-1.3, 2.72, -5.6], BOX = { x0: -5.95, x1: 5.95, y0: .01, y1: 3.18, z0: -8.95, z1: -.05 };
const PALS = {
  party: [0xff2fa0, 0x19e5d5, 0xffd23f, 0x7b5cff],
  hard: [0xff2020, 0xffffff, 0x3dff6a, 0xff7a00],
  chill: [0x3d6bff, 0x9a5cff, 0xff9a3d, 0x2fd6c0],
  disco: [0xffc23d, 0xff4f9a, 0xff7a00, 0xfff2b0],
};
PALS.uv = [0x7a3dff, 0x3d2bff, 0xd13dff, 0x5b8cff]; PALS.ice = [0x9fe8ff, 0xffffff, 0x3da5ff, 0x6bd6ff]; PALS.fire = [0xff3d00, 0xff9a1f, 0xffd23f, 0xff5a1f]; PALS.mono = [0xffffff, 0xdfe8ff, 0xffffff, 0xfff2dd]; PALS.forest = [0x3dff6a, 0x19e5d5, 0xb6ff3d, 0x2fae5a];
/* the lighting desk: presets, palettes, fixtures on/off, speed, brightness, house lights. Saved per night genre. */
export const PRESETS = {
  auto: { name: 'Auto (genre)', palette: null, speed: 1, bright: 1, house: .9, ball: 1, heads: 1, lasers: 1, floor: 1, strobe: 0 },
  party: { name: 'Party', palette: 'party', speed: 1, bright: 1, house: .9, ball: 1, heads: 1, lasers: 1, floor: 1, strobe: 0 },
  rave: { name: 'Rave', palette: 'hard', speed: 1.6, bright: 1.15, house: 1, ball: 0, heads: 1, lasers: 2, floor: 1, strobe: 0 },
  chill: { name: 'Chill', palette: 'chill', speed: .45, bright: .75, house: .6, ball: 1, heads: 1, lasers: 0, floor: 1, strobe: 0 },
  disco: { name: 'Disco', palette: 'disco', speed: .9, bright: 1, house: .7, ball: 1, heads: 1, lasers: 0, floor: 1, strobe: 0 },
  lasershow: { name: 'Laser show', palette: 'forest', speed: 1.2, bright: 1, house: 1, ball: 0, heads: 0, lasers: 2, floor: 0, strobe: 0 },
  spots: { name: 'Spotlights', palette: 'mono', speed: .5, bright: 1, house: .9, ball: 0, heads: 1, lasers: 0, floor: 0, strobe: 0 },
  uv: { name: 'UV glow', palette: 'uv', speed: .7, bright: .9, house: 1, ball: 1, heads: 1, lasers: 0, floor: 1, strobe: 0 },
  rainbow: { name: 'Rainbow', palette: 'rainbow', speed: 1, bright: 1, house: .8, ball: 1, heads: 1, lasers: 1, floor: 1, strobe: 0 },
  metal: { name: 'Metal gig', palette: 'hard', speed: 1.3, bright: 1.15, house: 1, ball: 0, heads: 1, lasers: 0, floor: 0, strobe: 0, blind: 2 },
  concert: { name: 'Concert', palette: 'fire', speed: .7, bright: 1, house: .95, ball: 0, heads: 1, lasers: 0, floor: 0, strobe: 0, blind: 1 },
  strobe: { name: 'Strobe ⚠', palette: 'mono', speed: 1.4, bright: 1.1, house: 1, ball: 0, heads: 1, lasers: 1, floor: 1, strobe: 1 },
};
export const PALNAMES = ['party', 'hard', 'chill', 'disco', 'uv', 'ice', 'fire', 'forest', 'mono', 'rainbow'];
let L = { ...PRESETS.auto, preset: 'auto' }, nightId = '';
const SAVED = (() => { try { return JSON.parse(localStorage.getItem('ss-lights') || '{}') } catch (e) { return {} } })();
const saveL = () => { if (nightId) { SAVED[nightId] = L; try { localStorage.setItem('ss-lights', JSON.stringify(SAVED)) } catch (e) { } } };
const N_SPOT = 110, N_HEAD = 4, N_LASER = 9, FX = 6, FZ = 4;

function softTex(inner = 'rgba(255,255,255,1)') {
  return A.canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, inner); g.addColorStop(.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h) }, null, true);
}
const add = (o, p) => { (p || rig).add(o); return o };
function build() {
  rig = new THREE.Group(); rig.visible = false; A.scene.add(rig);
  const glow = (map, opacity = 1) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false });
  // mirror ball
  const tiles = A.canvasTex(256, 128, (x, w, h) => { for (let i = 0; i < 32; i++) for (let j = 0; j < 16; j++) { const v = 120 + Math.random() * 135 | 0; x.fillStyle = `rgb(${v},${v},${v + 12})`; x.fillRect(i * 8, j * 8, 7, 7) } });
  const ballM = new THREE.MeshBasicMaterial({ map: tiles, toneMapped: false, fog: false });
  const ball = add(new THREE.Mesh(new THREE.SphereGeometry(.2, 32, 16), ballM)); ball.position.set(...MB);
  const wire = add(new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, 3.2 - MB[1] - .2, 6), new THREE.MeshBasicMaterial({ color: 0x222222 }))); wire.position.set(MB[0], (3.2 + MB[1] + .2) / 2, MB[2]);
  // pin spots aimed at the ball from two corners of the ceiling
  const beamTex = A.canvasTex(4, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h) }, null, true);
  const beamGeo = new THREE.ConeGeometry(1, 1, 24, 1, true); beamGeo.translate(0, -.5, 0); beamGeo.rotateX(Math.PI); // apex at origin, opens along +y
  const pin = [[-4.8, 3.1, -8.4], [2.2, 3.1, -2.6]].map(p => { const m = add(new THREE.Mesh(beamGeo, glow(beamTex, .16))); m.position.set(...p); const d = new THREE.Vector3(...MB).sub(m.position); m.scale.set(.09, d.length(), .09); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m });
  // spots the ball throws onto the walls, floor and ceiling
  const dirs = []; for (let i = 0; i < N_SPOT; i++) { const y = -.92 + Math.random() * 1.35, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - y * y); dirs.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)) }
  const spots = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glow(softTex(), .85), N_SPOT)); spots.frustumCulled = false;
  spots.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N_SPOT * 3), 3);
  // truss and moving heads
  const truss = add(new THREE.Mesh(new THREE.BoxGeometry(3.9, .08, .08), new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: .7, roughness: .4 }))); truss.position.set(-1.2, 3.08, -4.1);
  const heads = [-2.75, -1.75, -.75, .25].map((x, i) => {
    const g = add(new THREE.Group()); g.position.set(x, 2.98, -4.1);
    const body = new THREE.Mesh(new THREE.BoxGeometry(.14, .16, .14), new THREE.MeshStandardMaterial({ color: 0x18181c, metalness: .5, roughness: .5 })); body.position.y = .02; g.add(body);
    const aim = new THREE.Group(); g.add(aim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(.045, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); lens.rotation.x = Math.PI / 2; lens.position.y = -.07; aim.add(lens);
    const beam = new THREE.Mesh(beamGeo, glow(beamTex, .3)); beam.rotation.x = Math.PI; beam.position.y = -.07; beam.scale.set(.32, 4.2, .32); aim.add(beam);
    const pool = add(new THREE.Mesh(new THREE.CircleGeometry(.42, 24), glow(softTex(), .6))); pool.rotation.x = -Math.PI / 2;
    return { g, aim, lens, beam, pool };
  });
  // laser fan from above the booth
  const lasers = []; const lg = new THREE.PlaneGeometry(.014, 1); lg.translate(0, .5, 0);
  const laserRoot = add(new THREE.Group()); laserRoot.position.set(-1.6, 2.2, -8.8);
  const lbox = new THREE.Mesh(new THREE.BoxGeometry(.24, .1, .14), new THREE.MeshStandardMaterial({ color: 0x111111 })); laserRoot.add(lbox);
  for (let i = 0; i < N_LASER; i++) { const piv = new THREE.Group(); laserRoot.add(piv); const m = new THREE.MeshBasicMaterial({ color: 0x33ff66, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false });
    const a = new THREE.Mesh(lg, m), b = new THREE.Mesh(lg, m); b.rotation.y = Math.PI / 2; piv.add(a, b); lasers.push({ piv, m, a, b }) }
  // LED dance floor
  const tiles2 = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(.47, .47), new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), FX * FZ));
  tiles2.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(FX * FZ * 3), 3);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  for (let i = 0; i < FX; i++) for (let j = 0; j < FZ; j++) { m4.compose(new THREE.Vector3(-2.6 + i * .5, .008, -6.5 + j * .5), q, new THREE.Vector3(1, 1, 1)); tiles2.setMatrixAt(i * FZ + j, m4) }
  // speaker stacks either side of the booth
  const cone = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: .6 }), cab = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: .8 });
  const woofers = []; [-2.62, -.58].forEach(x => { const g = add(new THREE.Group()); g.position.set(x, 0, -7.3);
    const c = new THREE.Mesh(new THREE.BoxGeometry(.42, 1.15, .4), cab); c.position.y = .575; g.add(c);
    [.35, .82].forEach((y, k2) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(k2 ? .1 : .15, k2 ? .1 : .15, .03, 24), cone); w.rotation.x = Math.PI / 2; w.position.set(0, y, .2); g.add(w); woofers.push(w) }) });
  // fog cannons (on the speaker stacks) and confetti cannons, fired when someone hypes the crowd
  const NF = 220, fog = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glow(softTex('rgba(255,255,255,.9)'), .5), NF)); fog.frustumCulled = false;
  fog.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NF * 3), 3); const fp = []; for (let i = 0; i < NF; i++) fp.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 9, life: 1, s: 0 });
  const NC = 420, conf = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(.035, .022), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), NC)); conf.frustumCulled = false;
  conf.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NC * 3), 3); const cp = []; for (let i = 0; i < NC; i++) cp.push({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), age: 99, col: 0 });
  // wall washes: coloured up-light on the walls round the floor (and a big backlight behind the DJ, for the silhouette)
  const washTex = A.canvasTex(64, 256, (x, w, h) => { const g = x.createLinearGradient(0, h, 0, 0); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h) }, null, true);
  const washes = [[-1.6, -8.6, 0, 3.4, 3.1, 1], [-4.6, -8.6, 0, 1.6, 3.1, 0], [1.6, -8.6, 0, 1.6, 3.1, 0], [3.8, -8.6, 0, 1.6, 3.1, 0], [-5.6, -6.6, Math.PI / 2, 1.8, 3.1, 0], [-5.6, -4.0, Math.PI / 2, 1.8, 3.1, 0], [5.6, -6.4, -Math.PI / 2, 1.8, 3.1, 0], [5.6, -2.6, -Math.PI / 2, 1.8, 3.1, 0]].map(([x, z, r, w, h, back]) => {
    const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(washTex, back ? .75 : .45))); m.position.set(x, h / 2, z); m.rotation.y = r; m.userData.back = !!back;
    const can = add(new THREE.Mesh(new THREE.CylinderGeometry(.06, .07, .12, 12), new THREE.MeshStandardMaterial({ color: 0x111111 }))); can.position.set(x, .06, z + (r ? 0 : .12)); if (r) can.position.x += r > 0 ? .12 : -.12; return m });
  // blinders: two warm-white 4-lamp panels on the truss, facing the crowd; they flash on the big moments
  const lampTex = softTex('rgba(255,236,200,1)'), blinders = [-3.1, .7].map(x => { const g = add(new THREE.Group()); g.position.set(x, 2.95, -4.1); const body = new THREE.Mesh(new THREE.BoxGeometry(.42, .42, .12), new THREE.MeshStandardMaterial({ color: 0x141416 })); g.add(body);
    const lamps = []; for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CircleGeometry(.075, 18), new THREE.MeshBasicMaterial({ color: 0x332211, toneMapped: false, fog: false })); l.position.set((i % 2 - .5) * .19, (Math.floor(i / 2) - .5) * .19, .061); g.add(l); lamps.push(l) }
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), glow(lampTex, 0)); halo.position.z = .08; g.add(halo); g.rotation.x = .35; return { g, lamps, halo } });
  // LED pixel bar along the front of the booth
  const NPX = 18, pix = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(.065, .05), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), NPX)); pix.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NPX * 3), 3);
  for (let i = 0; i < NPX; i++) { const m4 = new THREE.Matrix4().setPosition(-1.6 - .7 + i * (1.4 / (NPX - 1)), .12, -6.968); pix.setMatrixAt(i, m4) }
  rig.userData = { ball, ballM, pin, dirs, spots, heads, lasers, laserRoot, tiles: tiles2, woofers, fog, fp, conf, cp, fx: 0, washes, blinders, pix, flash: 0 };
}
function col(i) { if (L.palette === 'rainbow') { const c = new THREE.Color().setHSL(((i * .17 + t * .08) % 1 + 1) % 1, 1, .55); return c.getHex() } const P = L.palette ? PALS[L.palette] || pal : pal; return P[((i % P.length) + P.length) % P.length] }
function setRGB(attr, i, hex, s) { attr.array[i * 3] = ((hex >> 16) & 255) / 255 * s; attr.array[i * 3 + 1] = ((hex >> 8) & 255) / 255 * s; attr.array[i * 3 + 2] = (hex & 255) / 255 * s }

function fire() { // fog jets + confetti burst
  if (!rig) build(); const U = rig.userData, P = PALS[L.palette] || pal || PALS.party;
  let fi = 0; [-2.62, -.58].forEach(x => { for (let k = 0; k < U.fp.length / 2; k++) { const f = U.fp[fi++]; f.p.set(x, 1.2, -7.25); f.v.set((Math.random() - .5) * .9 + (x < -1.6 ? .35 : -.35), 4.2 + Math.random() * 2.4, .9 + Math.random() * 1.4); f.age = -k * .006; f.life = 1.6 + Math.random() * 1.2; f.s = .25 } });
  U.cp.forEach((c, i) => { const left = i % 2 === 0; c.p.set(left ? -2.62 : -.58, 1.25, -7.15); c.v.set((Math.random() - .5) * 2.2 + (left ? .7 : -.7), 5.5 + Math.random() * 3, 1.2 + Math.random() * 2.6); c.w.set(Math.random() * 12, Math.random() * 12, Math.random() * 12); c.age = -Math.random() * .25; c.col = P[i % P.length];
    const t = new THREE.Color(c.col).offsetHSL(Math.random() * .1 - .05, 0, Math.random() * .2 - .05); setRGB(U.conf.instanceColor, i, t.getHex(), 1) });
  U.conf.instanceColor.needsUpdate = true; U.fx = 1; pulse = 1;
}
function fxTick(dt) {
  const U = rig.userData; if (!U.fx) return; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), cam = A.camera.getWorldQuaternion(new THREE.Quaternion()), P = PALS[L.palette] || pal || PALS.party; let alive = 0;
  U.fp.forEach((f, i) => { f.age += dt; if (f.age < 0 || f.age > f.life) { sc.set(0, 0, 0); m4.compose(f.p, cam, sc); U.fog.setMatrixAt(i, m4); return } alive++;
    f.v.y -= 2.2 * dt; f.v.multiplyScalar(Math.exp(-1.6 * dt)); f.p.addScaledVector(f.v, dt); if (f.p.y > 3.05) { f.p.y = 3.05; f.v.y = 0 } const k = f.age / f.life, s = .3 + k * 1.6;
    sc.set(s, s, s); m4.compose(f.p, cam, sc); U.fog.setMatrixAt(i, m4); const c = new THREE.Color(P[i % P.length]).lerp(new THREE.Color(0xffffff), .55); setRGB(U.fog.instanceColor, i, c.getHex(), (1 - k) * .3) });
  U.fog.instanceMatrix.needsUpdate = true; U.fog.instanceColor.needsUpdate = true;
  U.cp.forEach((c, i) => { c.age += dt; if (c.age < 0) { sc.set(0, 0, 0); m4.compose(c.p, q, sc); U.conf.setMatrixAt(i, m4); alive++; return } if (c.age > 14) { sc.set(0, 0, 0); m4.compose(c.p, q, sc); U.conf.setMatrixAt(i, m4); return } alive++;
    if (c.p.y > .006) { c.v.y -= 9.8 * dt; c.v.multiplyScalar(Math.exp(-(c.v.y < 0 ? 3.2 : .4) * dt)); if (c.v.y < -.9) c.v.y = -.9; c.p.addScaledVector(c.v, dt); c.p.x += Math.sin(c.age * 7 + i) * .25 * dt; c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt; if (c.p.y > 3.15) { c.p.y = 3.15; c.v.y = -.2 } if (c.p.y <= .006) { c.p.y = .004; c.r.set(-Math.PI / 2, 0, c.r.z) } }
    q.setFromEuler(c.r); sc.set(1, 1, 1); m4.compose(c.p, q, sc); U.conf.setMatrixAt(i, m4) });
  U.conf.instanceMatrix.needsUpdate = true; if (!alive) U.fx = 0;
}
function frame(dt) {
  fxTick(dt);
  const sdt = dt * L.speed; t += sdt; const U = rig.userData, strobe = L.strobe && Math.floor(phase * 4) % 2 === 0, e = k * (.35 + .65 * energy) * L.bright * (L.strobe ? (strobe ? 1.6 : .05) : 1), chill = mood === 'chill' && !L.palette;
  // beat: measured bass if we have it, else the tempo clock (always ticking so the phase stays useful)
  const lv = A.SFX && A.SFX.level ? A.SFX.level() : -1, eff = bpm > 140 ? bpm / 2 : bpm;
  phase += dt * eff / 60; let kicked = false;
  if (lv >= 0) { avg += (lv - avg) * Math.min(1, dt * 1.5); if (lv > .3 && lv > avg * 1.22 && t - lastKick > 60 / eff * .6) { kicked = true; measured = t; phase = Math.round(phase) } }
  if (!kicked && t - measured > 2.5 && Math.floor(phase) !== Math.floor(phase - dt * eff / 60)) kicked = true;
  if (kicked) { lastKick = t; beats++; pulse = 1; if (beats % 16 === 0) pat = (pat + 1) % 4 }
  pulse = Math.max(0, pulse - dt * (chill ? 2.5 : 5.5)); const P = chill ? .35 + .3 * pulse : .45 + .55 * pulse;
  // house lights
  A.setClub && A.setClub(k * L.house);
  // the room goes dark (the fixtures don't: they ignore exposure), the haze thickens, blinders flash the crowd on the big hits
  const dark = k * L.house, blindOn = L.blind != null ? L.blind : (mood === 'hard' ? 2 : chill ? 0 : 1);
  if (kicked && blindOn && ((blindOn === 2 && beats % 4 === 0 && energy > .55) || (beats % 32 === 0 && energy > .6))) U.flash = 1;
  U.flash = Math.max(0, U.flash - dt * 4.5);
  if (A.renderer) A.renderer.toneMappingExposure = (A.QS ? A.QS.bright : 1.06) * (1 - .78 * dark) + U.flash * .55 * k;
  if (A.scene && A.scene.fog) { A.scene.fog.density = .032 + .05 * dark; A.scene.fog.color.setRGB(.05 - .03 * dark, .035 - .02 * dark, .03 + .01 * dark) }
  U.blinders.forEach(b => { b.lamps.forEach(l => l.material.color.setRGB(.2 + 1.6 * U.flash, .13 + 1.4 * U.flash, .07 + 1.1 * U.flash)); b.halo.material.opacity = U.flash * .9 * k });
  U.washes.forEach((m, i) => { const c = col(m.userData.back ? Math.floor(beats / 8) : i + Math.floor(beats / 4)), chase = m.userData.back ? 1 : (pat === 1 ? ((beats + i) % 3 === 0 ? 1 : .25) : .6 + .4 * Math.sin(phase * Math.PI + i)); m.material.color.setHex(c).multiplyScalar(k * L.bright * chase * (m.userData.back ? .55 + .45 * P : .7)) });
  const PX = U.pix.instanceColor; for (let i = 0; i < 18; i++) { const on = pat === 0 ? (i + beats) % 3 === 0 : pat === 1 ? Math.abs(i - 8.5) < (phase % 1) * 9 : pat === 2 ? (i % 2) === (beats % 2) : ((i * 5 + beats * 3) % 7) < 3; setRGB(PX, i, col(i + (beats >> 2)), (on ? 1 : .08) * k * L.bright) } PX.needsUpdate = true;
  // ball and its spots
  const rot = t * (chill ? .25 : .45); U.ball.rotation.y = rot; U.ballM.color.setScalar(.45 + .55 * P * k); U.ball.visible = true; U.spots.visible = !!L.ball; U.pin.forEach(m => m.visible = !!L.ball);
  U.pin.forEach(m => m.material.opacity = .16 * k);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), nz = new THREE.Vector3(0, 0, 1), nrm = new THREE.Vector3();
  const cr = Math.cos(rot), sr = Math.sin(rot), tint = col(Math.floor(beats / 8));
  const sb = L.bright * (L.strobe ? (strobe ? 1.4 : .05) : 1); U.dirs.forEach((d, i) => {
    const dx = d.x * cr + d.z * sr, dy = d.y, dz = -d.x * sr + d.z * cr; let best = 1e9, ax = 0, sg = 0;
    const test = (dv, o, lo, hi, a) => { if (Math.abs(dv) < 1e-4) return; const b = dv > 0 ? hi : lo, tt = (b - o) / dv; if (tt > 0 && tt < best) { best = tt; ax = a; sg = dv > 0 ? 1 : -1 } };
    test(dx, MB[0], BOX.x0, BOX.x1, 0); test(dy, MB[1], BOX.y0, BOX.y1, 1); test(dz, MB[2], BOX.z0, BOX.z1, 2);
    p.set(MB[0] + dx * best, MB[1] + dy * best, MB[2] + dz * best); nrm.set(ax === 0 ? -sg : 0, ax === 1 ? -sg : 0, ax === 2 ? -sg : 0); p.addScaledVector(nrm, .012);
    q.setFromUnitVectors(nz, nrm); const s = (.05 + best * .028) * (k > .02 ? 1 : 0); sc.set(s, s, s); m4.compose(p, q, sc); U.spots.setMatrixAt(i, m4);
    setRGB(U.spots.instanceColor, i, i % 3 ? 0xffffff : tint, (.75 * P * k + .25 * k) * sb) });
  U.spots.instanceMatrix.needsUpdate = true; U.spots.instanceColor.needsUpdate = true;
  // moving heads
  const sp = chill ? .35 : mood === 'hard' ? 1.1 : .75, cols = [];
  U.heads.forEach((h, i) => {
    h.g.visible = !!L.heads; h.pool.visible = !!L.heads; if (!L.heads) return;
    const s = i % 2 ? -1 : 1, w = t * sp; let tx, tz;
    if (pat === 0) { tx = Math.sin(w + i * .8) * .7; tz = .35 + Math.cos(w * .7) * .3 } // sweep
    else if (pat === 1) { tx = s * (.25 + .45 * Math.sin(w)); tz = .5 } // fan
    else if (pat === 2) { tx = Math.cos(w * 1.3 + i * 1.57) * .5; tz = .3 + Math.sin(w * 1.3 + i * 1.57) * .45 } // circles
    else { tx = s * Math.sin(w * 1.6) * .6; tz = -.25 - Math.abs(Math.cos(w * .9)) * .45 } // cross towards the booth
    h.aim.rotation.set(tz, 0, tx);
    const c = col(i + Math.floor(beats / (chill ? 16 : 4))), inten = e * (chill ? .7 : P);
    h.beam.material.color.setHex(c).multiplyScalar(inten); h.lens.material.color.setHex(c).multiplyScalar(.4 + inten);
    // where the beam lands on the floor
    const dir = new THREE.Vector3(0, -1, 0).applyEuler(h.aim.rotation), o = h.g.position;
    if (dir.y < -.15 && L.heads) { const tt = (o.y - .012) / -dir.y; h.pool.position.set(o.x + dir.x * tt, .012, o.z + dir.z * tt); const sz = Math.min(2.2, .55 + tt * .2); h.pool.scale.set(sz, sz, 1); h.pool.material.color.setHex(c).multiplyScalar(inten * .9); h.pool.visible = true;
      cols[i] = c } else h.pool.visible = false;
  });
  // lasers: party and hard nights, on alternate phrases, more when the crowd is up for it
  const lzOn = L.lasers === 2 || (L.lasers === 1 && !chill && energy > .45 && Math.floor(beats / 16) % 2 === 1), lc = mood === 'hard' ? 0xff2020 : Math.floor(beats / 32) % 2 ? 0x33ff66 : 0x3dc8ff;
  U.laserRoot.visible = k > .05; const spread = .25 + .2 * Math.sin(t * .9), tilt = -.08 + Math.sin(t * .6) * .1;
  U.lasers.forEach((L, i) => { const f = i / (N_LASER - 1) - .5, yaw = f * spread * 2, len = 8.7 / Math.max(.6, Math.cos(yaw));
    L.piv.rotation.set(Math.PI / 2 + tilt, 0, -yaw, 'YXZ'); L.a.scale.y = L.b.scale.y = len; L.piv.visible = lzOn; L.m.color.setHex(lc).multiplyScalar(k * (.5 + .5 * P)) });
  // LED floor
  U.tiles.visible = !!L.floor; const T = U.tiles.instanceColor;
  for (let i = 0; i < FX; i++) for (let j = 0; j < FZ; j++) { const n = i * FZ + j; let v, c;
    if (pat === 0) { v = (i + j + beats) % 2 ? 1 : .08; c = col(beats >> 2) }
    else if (pat === 1) { v = (beats % FX) === i ? 1 : .12; c = col(j) }
    else if (pat === 2) { const d = Math.hypot(i - 2.5, j - 1.5); v = .5 + .5 * Math.sin(d * 1.6 - phase * Math.PI); c = col(Math.floor(d) + (beats >> 3)) }
    else { v = ((n * 7919 + beats * 31) % 11) < 4 ? 1 : .1; c = col(n + beats) }
    setRGB(T, n, L.strobe && strobe ? 0xffffff : c, v * e * (chill ? .6 : .5 + .5 * pulse)) }
  T.needsUpdate = true;
  window.CLUB.cols = cols;
  U.woofers.forEach((w, i) => { const s = 1 + pulse * (i % 2 ? .06 : .12) * k; w.scale.set(s, 1, s) });
}

export function init(api) {
  A = api; THREE = api.THREE;
  window.CLUB = {
    on(o = {}) { if (!rig) build(); rig.visible = true; on = true; bpm = o.bpm || 120; mood = o.mood || 'party'; pal = PALS[o.palette] || PALS[mood] || PALS.party; if (o.energy != null) energy = o.energy; beats = 0; pat = 0; nightId = o.id || ''; L = SAVED[nightId] ? { ...PRESETS.auto, ...SAVED[nightId] } : { ...PRESETS.auto, preset: 'auto' } },
    get L() { return L }, PRESETS, PALNAMES, get night() { return nightId },
    preset(id) { if (!PRESETS[id]) return; L = { ...PRESETS[id], preset: id }; saveL() },
    set(patch) { L = { ...L, ...patch, preset: 'custom' }; saveL() },
    palette(p) { L = { ...L, palette: p, preset: 'custom' }; saveL() },
    off() { on = false },
    get active() { return on }, get k() { return k },
    get energy() { return energy }, set energy(v) { energy = Math.max(0, Math.min(1, v)) },
    get phase() { return phase }, get beat() { return pulse }, get bpm() { return bpm > 140 ? bpm / 2 : bpm },
    kick() { pulse = 1 },
    hype() { fire(); if (rig) rig.userData.flash = 1 },
  };
  A.EXT.tick.push(dt => {
    if (!rig) return; const want = on ? 1 : 0; if (k === want && !on) return;
    k += Math.sign(want - k) * Math.min(Math.abs(want - k), dt / (on ? 2.5 : 1.5));
    if (k <= 0 && !on) { rig.visible = false; A.setClub && A.setClub(0); if (A.renderer) A.renderer.toneMappingExposure = A.QS ? A.QS.bright : 1.06; if (A.scene && A.scene.fog) { A.scene.fog.density = .032; A.scene.fog.color.setHex(0x0d0908) } return }
    frame(Math.min(dt, .05));
  });
}
