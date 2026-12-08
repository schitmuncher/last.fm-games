/* Scrobble Records: SOUND
   Every effect is generated in code (no audio files to licence or download).
   Sounds can be placed in the 3D world (door bell at the door, voices from customers' heads,
   record previews from the turntable) or played flat. Both can be switched off in settings. */
let THREE, listener = null, ctx = null, scene = null;
const BUF = {};
export const S = { spatial: true, sfx: true, vol: .8 };

/* ---------- making the sounds ---------- */
function buf(sec, fill, loop) {
  const sr = ctx.sampleRate, n = Math.floor(sec * sr), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); fill(d, sr, n);
  if (loop) { const f = Math.floor(.08 * sr); for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k } }
  let mx = 0; for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(d[i])); if (mx > 0) for (let i = 0; i < n; i++) d[i] *= .9 / mx;
  return b;
}
const env = (t, a, dcy) => t < a ? t / a : Math.exp(-(t - a) * dcy);
function lowpass(d, k) { let y = 0; for (let i = 0; i < d.length; i++) { y += k * (d[i] - y); d[i] = y } }
function makeAll() {
  const TAU = Math.PI * 2;
  BUF.bell = buf(1.6, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; let v = 0;
    [[0, 1320], [.18, 1760]].forEach(([t0, f]) => { const u = t - t0; if (u > 0) v += (Math.sin(TAU * f * u) + .5 * Math.sin(TAU * f * 2.76 * u) + .25 * Math.sin(TAU * f * 5.4 * u)) * Math.exp(-u * 4) }); d[i] = v } });
  BUF.till = buf(1.1, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; let v = (t < .03 ? (Math.random() * 2 - 1) * (1 - t / .03) : 0) * .8;
    const u = t - .06; if (u > 0) v += (Math.sin(TAU * 2093 * u) + .6 * Math.sin(TAU * 3136 * u) + .3 * Math.sin(TAU * 4186 * u)) * Math.exp(-u * 5) * .7; d[i] = v } });
  BUF.coin = buf(.35, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sign(Math.sin(TAU * (t < .07 ? 988 : 1319) * t)) * env(t, .005, 9) * .5 } });
  BUF.no = buf(.5, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr, f = t < .2 ? 220 : 165; d[i] = ((t * f) % 1 * 2 - 1) * env(t % .22, .01, 8) } lowpass(d, .3) });
  BUF.huff = buf(.6, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * env(t, .08, 6) } lowpass(d, .08) });
  BUF.needle = buf(1.2, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(TAU * 60 * t) * env(t, .005, 18) * .8 + (Math.random() < .002 ? (Math.random() * 2 - 1) : 0) + (Math.random() * 2 - 1) * .04 * Math.exp(-t * 2) } });
  BUF.sleeve = buf(.5, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * Math.min(1, t / .45)) * .7 } lowpass(d, .15) });
  BUF.whoosh = buf(.45, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * Math.min(1, t / .45)) * .6 } lowpass(d, .25) });
  BUF.thud = buf(.25, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.sin(TAU * (70 - t * 120) * t) + (Math.random() * 2 - 1) * .3) * env(t, .002, 22) } lowpass(d, .2) });
  BUF.smack = buf(.2, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = ((Math.random() * 2 - 1) * .9 + Math.sin(TAU * 140 * t) * .5) * env(t, .001, 35) } lowpass(d, .45) });
  BUF.flip = buf(.18, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * env(t, .004, 30) } lowpass(d, .35) });
  BUF.step = buf(.12, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = ((Math.random() * 2 - 1) * .6 + Math.sin(TAU * 90 * t)) * env(t, .003, 45) } lowpass(d, .2) });
  BUF.blip = buf(.12, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sign(Math.sin(TAU * 660 * t)) * env(t, .003, 25) * .4 } });
  BUF.crackle = buf(4, (d, sr) => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .03 + (Math.random() < .0008 ? (Math.random() * 2 - 1) * .6 : 0) }, true);
  BUF.rain = buf(6, (d, sr) => { let b = 0; for (let i = 0; i < d.length; i++) { b = (b + .02 * (Math.random() * 2 - 1)) * .995; d[i] = b * 4 + (Math.random() * 2 - 1) * .12 + (Math.random() < .002 ? (Math.random() * 2 - 1) * .5 : 0) } }, true);
  BUF.murmur = buf(6, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * (.5 + .5 * Math.sin(t * 7.3) * Math.sin(t * 2.1)) } lowpass(d, .05) }, true);
  BUF.cheer = buf(2.2, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * env(t, .25, 1.6) * (.6 + .4 * Math.sin(t * 31)) } lowpass(d, .12) });
  BUF.fanfare = buf(1.4, (d, sr) => { const notes = [[0, 523], [.12, 659], [.24, 784], [.4, 1047]]; for (let i = 0; i < d.length; i++) { const t = i / sr; let v = 0; notes.forEach(([t0, f]) => { const u = t - t0; if (u > 0) v += Math.sign(Math.sin(TAU * f * u)) * .3 * Math.exp(-u * (t0 > .3 ? 2.2 : 7)) }); d[i] = v } });
  BUF.ding = buf(1.2, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.sin(TAU * 2350 * t) + .4 * Math.sin(TAU * 5100 * t)) * Math.exp(-t * 3.5) } });
  // bar sounds: a pint being poured (gurgling noise) and a glass smashing (noise burst with glassy rings)
  BUF.pour = buf(1.0, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1; lp += (n - lp) * (.18 + .1 * Math.sin(TAU * 7 * t)); const glug = .55 + .45 * Math.sin(TAU * (9 + 5 * t) * t); d[i] = lp * glug * Math.min(1, t * 20) * Math.min(1, (1 - t) * 4) * 1.6 } });
  BUF.smash = buf(.7, (d, sr) => { const f = [2630, 3410, 4870, 6120, 7350]; for (let i = 0; i < d.length; i++) { const t = i / sr; let v = (Math.random() * 2 - 1) * Math.exp(-t * 28); f.forEach((q, k) => v += Math.sin(TAU * q * t + k) * .18 * Math.exp(-t * (7 + k * 2))); for (let k = 0; k < 3; k++) { const t0 = .08 + k * .07; if (t > t0) v += (Math.random() * 2 - 1) * .5 * Math.exp(-(t - t0) * 40) } d[i] = v * .8 } });
  // weather, the shop cat, the band and the tag alarm
  BUF.rainloop = buf(4, (d, sr) => { let lp = 0; for (let i = 0; i < d.length; i++) { const n = Math.random() * 2 - 1; lp += (n - lp) * .35; d[i] = (lp * .5 + (Math.random() < .0009 ? (Math.random() - .5) * 1.4 : 0)) * .7 } }, true);
  BUF.purr = buf(2.2, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr, br = .5 + .5 * Math.sin(TAU * .9 * t), pulse = Math.max(0, Math.sin(TAU * 24 * t)) ** 3, n = Math.random() * 2 - 1; d[i] = (pulse * .8 + n * .15) * (Math.sin(TAU * 60 * t) * .5 + .5) * br * Math.min(1, t * 6, (2.2 - t) * 4) } });
  BUF.meow = buf(.6, (d, sr) => { let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, f = 520 + 380 * Math.sin(Math.PI * Math.min(1, t / .5)) - t * 200; ph += TAU * f / sr; const env = Math.sin(Math.PI * Math.min(1, t / .58)); d[i] = (Math.sin(ph) + .45 * Math.sin(2 * ph) + .2 * Math.sin(3 * ph)) * env * .45 } });
  BUF.feedback = buf(1.3, (d, sr) => { let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, f = 1800 + 1400 * t; ph += TAU * f / sr; d[i] = Math.tanh(Math.sin(ph) * 3) * .4 * Math.min(1, t * 3) * Math.min(1, (1.3 - t) * 5) } });
  BUF.alarm = buf(1.5, (d, sr) => { for (let i = 0; i < d.length; i++) { const t = i / sr, on = (t % .3) < .18 ? 1 : 0, f = (t % .6) < .3 ? 2900 : 2300; d[i] = Math.sign(Math.sin(TAU * f * t)) * .3 * on } });
  // DJ scratches: a sung "ahh" pressed on a record, read backwards and forwards like a hand on the platter
  {const sr = ctx.sampleRate, SL = Math.floor(sr * 2.4), src = new Float32Array(SL), f0 = 146, F = [[730, 90, 1], [1090, 110, .5], [2440, 160, .25]];
    const amp = f => F.reduce((s, [c, bw, g]) => s + g * Math.exp(-(((f - c) / bw) ** 2) / 2), 0) + .04;
    const H = []; for (let k = 1; k * f0 < 5200; k++) H.push([k, amp(k * f0)]);
    for (let i = 0; i < SL; i++) { const t = i / sr; let v = 0; for (const [k, A] of H) v += A * Math.sin(TAU * k * f0 * t * (1 + .004 * Math.sin(TAU * 5 * t))); src[i] = v * .55 + (Math.random() * 2 - 1) * .015 }
    // motion(u) gives the record position in seconds at time u (0..1 of the length); fader(u) is the crossfader (1 open, 0 cut)
    const scr = (len, motion, fader = () => 1, gain = 1) => buf(len, (d, sr2) => { let prev = motion(0), hp = 0, hx = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length, pos = motion(u), sp = (pos - prev) * sr2; prev = pos;
        const q = Math.max(0, Math.min(SL - 2, pos * sr)), i0 = q | 0, fr = q - i0, smp = src[i0] * (1 - fr) + src[i0 + 1] * fr, n = Math.random() * 2 - 1; hp = .9 * (hp + n - hx); hx = n;
        const speed = Math.min(1.4, Math.abs(sp)), edge = Math.min(1, u * 60, (1 - u) * 60); d[i] = (smp * Math.min(1, speed * 1.3) + hp * .05 * speed) * fader(u) * edge * gain } });
    const ease = x => .5 - .5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));
    BUF['scr-baby'] = scr(.62, u => .3 + .18 * (u < .25 ? ease(u * 4) : u < .5 ? 1 - ease((u - .25) * 4) : u < .75 ? ease((u - .5) * 4) : 1 - ease((u - .75) * 4)));
    BUF['scr-chirp'] = scr(.5, u => .3 + .16 * (u < .5 ? ease(u * 2) : 1 - ease((u - .5) * 2)), u => (u % .5) < .32 ? 1 : 0);
    BUF['scr-transformer'] = scr(.9, u => .25 + .55 * ease(u), u => Math.floor(u * 12) % 2 ? 0 : 1);
    BUF['scr-flare'] = scr(.7, u => .3 + .2 * (u < .5 ? ease(u * 2) : 1 - ease((u - .5) * 2)), u => (u > .17 && u < .23) || (u > .4 && u < .46) || (u > .66 && u < .72) ? 0 : 1);
    BUF['scr-spinback'] = scr(1.1, u => 2.2 - 1.6 * u - 1.1 * u * u, u => Math.max(0, 1 - u * .9), .9);
    BUF['scr-tear'] = scr(.55, u => .3 + .2 * (u < .4 ? ease(u / .4) : u < .55 ? 1 - .5 * ease((u - .4) / .15) : 1 - .5 - .5 * ease((u - .55) / .45)));
    BUF['scr-brake'] = scr(.95, u => .2 + 1.1 * (u - u * u / 2), u => Math.max(0, 1 - u * u), .8);
  }
  // voice syllables, Animal Crossing style babble: pitch set per customer with playbackRate
  BUF.syl = [0, 1, 2, 3, 4, 5].map(k => buf(.11, (d, sr) => { const f0 = 200 + k * 18, f1 = [700, 400, 900, 300, 600, 500][k]; for (let i = 0; i < d.length; i++) { const t = i / sr;
    d[i] = (Math.sin(TAU * f0 * t) + .7 * Math.sin(TAU * f1 * t) * Math.sin(TAU * f0 * t) + .3 * Math.sin(TAU * f0 * 2 * t)) * Math.sin(Math.PI * t / .11) } }));
}

/* ---------- playing ---------- */
export function unlock() { try { if (ctx && ctx.state !== 'running') ctx.resume() } catch (e) {} }
/* play(name, { at: Vector3 | obj: Object3D, vol, rate, loop }) */
export function play(name, o = {}) {
  if (!ctx || !S.sfx) return null; const b = Array.isArray(BUF[name]) ? BUF[name][Math.floor(Math.random() * BUF[name].length)] : BUF[name]; if (!b) return null;
  unlock();
  const spatial = S.spatial && (o.at || o.obj);
  const a = spatial ? new THREE.PositionalAudio(listener) : new THREE.Audio(listener);
  a.setBuffer(b); a.setVolume((o.vol ?? 1) * S.vol); a.setPlaybackRate(o.rate || 1); a.setLoop(!!o.loop);
  if (spatial) { a.setRefDistance(o.ref || 1.4); a.setRolloffFactor(o.roll || 1.3); a.setDistanceModel('inverse');
    if (o.obj) { a.position.set(0, o.y || 0, 0); o.obj.add(a) } else { a.position.copy(o.at); scene.add(a) } }
  a.play(); if (!o.loop) a.onEnded = () => { a.isPlaying = false; a.removeFromParent(); a.disconnect && a.disconnect() };
  return { stop: () => { try { if (a.isPlaying) a.stop(); a.removeFromParent() } catch (e) {} }, a };
}
/* a customer saying something: a run of pitched syllables from their head */
export function babble(obj, text, pitch = 1, y = 1.6) {
  if (!ctx || !S.sfx) return; const n = Math.min(14, Math.max(3, Math.round(String(text).length / 6)));
  for (let i = 0; i < n; i++) setTimeout(() => { if (obj.parent) play('syl', { obj, y, vol: .35, rate: pitch * (.9 + Math.random() * .25) }) }, i * 95);
}
/* route the turntable's preview through the 3D world so it sounds like it comes from the deck */
let musicNode = null;
/* music comes out of the turntable and, if you've bought them, every speaker around the shop */
/* bass level of the music playing through the shop (0–1), or -1 when it can't be measured (Spotify, no 3D audio) */
let analyser = null, fbuf = null;
export function level() { if (!analyser) return -1; analyser.getByteFrequencyData(fbuf); let s = 0; for (let i = 1; i < 7; i++) s += fbuf[i]; return s / 6 / 255 }
export function musicFrom(audioEl, obj, speakers = []) {
  musicNode && musicNode.stop(); musicNode = null; if (!ctx || !S.spatial || !audioEl.crossOrigin) return false;
  try { unlock(); const src = ctx.createMediaElementSource(audioEl), outs = [];
    analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = .55; src.connect(analyser); fbuf = new Uint8Array(analyser.frequencyBinCount); const an = analyser;
    const mk = (o, ref, vol) => { const p = new THREE.PositionalAudio(listener); p.panner.panningModel = 'HRTF'; p.setRefDistance(ref); p.setRolloffFactor(1.1); p.setVolume(vol); src.connect(p.getOutput()); o.add(p); outs.push(p) };
    mk(obj, 2.2, speakers.length ? .8 : 1); speakers.forEach(o => mk(o, 2.6, .75));
    musicNode = { stop: () => { if (analyser === an) analyser = null; try { src.disconnect(); outs.forEach(p => { try { p.disconnect() } catch (e) {} p.removeFromParent() }) } catch (e) {} } }; return true } catch (e) { return false }
}
/* a short clip of a real song (a customer humming it): spatial from the customer if the host allows it, otherwise flat */
let clipEl = null;
export function clip(url, obj, start = 6, dur = 6, y = 1.6) {
  if (!S.sfx) return; try { clipEl && clipEl.pause() } catch (e) {}
  const go = cors => { const a = new Audio(); if (cors) a.crossOrigin = 'anonymous'; a.src = url; a.volume = .9; clipEl = a;
    a.addEventListener('loadedmetadata', () => { try { a.currentTime = Math.min(start, Math.max(0, (a.duration || 30) - dur - 1)) } catch (e) {} }, { once: true });
    let routed = false; if (cors && ctx && S.spatial && obj) { try { unlock(); const src = ctx.createMediaElementSource(a), p = new THREE.PositionalAudio(listener); p.setNodeSource(src); p.setRefDistance(1.6); p.position.set(0, y, 0); obj.add(p); routed = true; setTimeout(() => { try { p.disconnect(); p.removeFromParent() } catch (e) {} }, (dur + 2) * 1000) } catch (e) {} }
    a.play().then(() => setTimeout(() => { if (clipEl === a) a.pause() }, dur * 1000)).catch(() => { if (cors) go(false) });
    return routed };
  go(true);
}
export function init(three, camera, sc) {
  THREE = three; scene = sc;
  try { listener = new THREE.AudioListener(); camera.add(listener); ctx = listener.context; makeAll() } catch (e) { ctx = null }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, unlock, { passive: true }));
}
export const ready = () => !!ctx;

/* the hype shout ("OK LET'S GO!"): a recorded clip, loud, through a big hall reverb. Plays flat (it's the PA). */
let SHOUT = null, IR = null;
export async function shout(url, o = {}) {
  if (!ctx || !S.sfx) return; unlock();
  try {
    if (!SHOUT) SHOUT = fetch(url).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b));
    const buf = await SHOUT;
    if (!IR) { const len = Math.floor(ctx.sampleRate * 2.6); IR = ctx.createBuffer(2, len, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = IR.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4) * (i < ctx.sampleRate * .012 ? i / (ctx.sampleRate * .012) : 1) } }
    const out = listener ? listener.getInput() : ctx.destination, v = (o.vol == null ? 1 : o.vol) * (S.vol / .8);
    const src = ctx.createBufferSource(), dry = ctx.createGain(), wet = ctx.createGain(), conv = ctx.createConvolver(), pre = ctx.createDelay(.2);
    src.buffer = buf; src.playbackRate.value = o.rate || 1; conv.buffer = IR; pre.delayTime.value = .035; dry.gain.value = 1.1 * v; wet.gain.value = .85 * v;
    src.connect(dry).connect(out); src.connect(pre).connect(conv).connect(wet).connect(out); src.start();
    setTimeout(() => { try { src.disconnect(); conv.disconnect(); wet.disconnect(); dry.disconnect(); pre.disconnect() } catch (e) { } }, 6500);
  } catch (e) { }
}
export const _buf = n => BUF[n];
