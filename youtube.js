/* YouTube for Scrobble Records: full songs and music videos through the official YouTube IFrame player.
   Finding a song needs your own YouTube Data API key (free, from Google Cloud; it stays in this browser and is
   never sent anywhere but Google). Playing a playlist link works without one.
   If you're signed in to YouTube Premium in this browser, there are no ads. */
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } } };
const CK = 'ss-yt-cache';
let cache = LS.get(CK, {}), player = null, ready = null, box = null, onEnd = null, lastErr = '', cur = null;
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^a-z0-9]/g, '');

export const key = () => (LS.get('ss-yt-key', '') || '').trim();
export const setKey = k => LS.set('ss-yt-key', String(k || '').trim());
export const enabled = () => !!key();
export const problem = () => lastErr;
/* a playlist ID from a link (or the ID itself) */
export function listId(url) { const s = String(url || '').trim(); const m = s.match(/[?&]list=([A-Za-z0-9_-]+)/); return m ? m[1] : /^(PL|OL|RD|UU|FL|LL)[A-Za-z0-9_-]{8,}$/.test(s) ? s : '' }
export const playlistUrl = () => LS.get('ss-yt-pl', '');
export const setPlaylist = u => LS.set('ss-yt-pl', String(u || '').trim());

export async function search(q, n = 8) {
  const ck = q.toLowerCase(); if (cache[ck]) return cache[ck];
  if (!key()) throw new Error('Add a YouTube API key in the Music settings to find songs on YouTube.');
  const r = await fetch('https://www.googleapis.com/youtube/v3/search?' + new URLSearchParams({ part: 'snippet', type: 'video', videoCategoryId: '10', maxResults: String(n), q, key: key() }));
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const m = (j.error && j.error.message) || 'YouTube error ' + r.status; lastErr = /quota/i.test(m) ? 'YouTube’s daily search allowance is used up (it resets at 8am UK time). Songs you’ve already played still work.' : /key/i.test(m) ? 'YouTube didn’t accept that API key. Check it in the Music settings.' : m.replace(/<[^>]+>/g, ''); throw new Error(lastErr) }
  const out = (j.items || []).map(it => ({ id: it.id.videoId, title: decode(it.snippet.title), ch: decode(it.snippet.channelTitle) })).filter(x => x.id);
  cache[ck] = out; const ks = Object.keys(cache); if (ks.length > 500) ks.slice(0, ks.length - 500).forEach(k => delete cache[k]); LS.set(CK, cache); return out;
}
function decode(s) { const t = document.createElement('textarea'); t.innerHTML = s || ''; return t.value }
/* the best video for a song: the artist's own channel, Topic or VEVO, or "official", and not a live/cover/reaction */
export async function findSong(artist, song) {
  const res = await search(`${artist} ${song}`), na = norm(artist), ns = norm(song).slice(0, 14);
  let best = null, bs = -99;
  for (const v of res) { const t = norm(v.title), c = norm(v.ch); let s = 0;
    if (ns && t.includes(ns)) s += 4; if (c.includes(na) || na.includes(c.replace(/topic|vevo|official/g, ''))) s += 3; if (/topic$|vevo$/.test(c)) s += 2; if (/official/.test(v.title.toLowerCase())) s += 1; if (t.includes(na)) s += 1;
    if (/\b(live|cover|reaction|karaoke|lyrics?|8d|slowed|sped up|remix|tutorial|lesson)\b/i.test(v.title) && !/live/i.test(song)) s -= 3; if (s > bs) { bs = s; best = v } }
  return best && bs >= 3 ? best : null;
}
export const thumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/* ---------- the player (a small window in the corner on flat screens; it keeps playing in VR) ---------- */
function makeBox() {
  if (box) return box; box = document.createElement('div'); box.id = 'ytbox';
  box.innerHTML = '<div id="ytp"></div><div class="ytbar"><span id="ytt">YouTube</span><button id="ytbig" title="Show the video on the shop screen">⤢</button><button id="ythide" title="Hide">–</button></div>';
  const st = document.createElement('style'); st.textContent = `#ytbox{position:fixed;right:10px;bottom:96px;width:256px;z-index:30;background:#000;border:2px solid #ff3d3d;border-radius:10px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.5);transition:transform .25s}
#ytbox iframe{display:block;width:256px;height:144px;border:0}#ytbox .ytbar{display:flex;gap:4px;align-items:center;background:#111;color:#fff;font:700 11px Archivo,sans-serif;padding:3px 4px}
#ytbox .ytbar span{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#ytbox button{background:#333;color:#fff;border:0;border-radius:6px;min-width:30px;min-height:26px;font-weight:900}
#ytbox.mini{transform:translateX(calc(100% - 34px))}#ytbox.wall{border:0;border-radius:0;box-shadow:none;background:transparent;right:auto;bottom:auto;left:0;top:0;transform-origin:0 0;pointer-events:none}#ytbox.wall .ytbar{display:none}#ytbox.wall iframe{width:640px;height:360px}#ytbox.off{transform:translateX(-200vw)}`;
  document.head.appendChild(st); document.body.appendChild(box);
  box.querySelector('#ythide').onclick = () => box.classList.toggle('mini');
  box.querySelector('#ytbig').onclick = () => { wallWanted = !wallWanted; LS.set('ss-yt-wall', wallWanted) };
  return box;
}
let wallWanted = LS.get('ss-yt-wall', true);
export const wantWall = () => wallWanted;
function load() {
  if (ready) return ready; makeBox(); box.classList.add('off');
  ready = new Promise((res, rej) => {
    const go = () => { player = new window.YT.Player('ytp', { width: 256, height: 144, playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3 },
      events: { onReady: () => res(player), onStateChange: e => { if (e.data === 0 && onEnd) onEnd(); if (e.data === 1) { const d = player.getVideoData && player.getVideoData(); if (d) { cur = { id: d.video_id, title: d.title }; const t = document.getElementById('ytt'); if (t) t.textContent = d.title } } },
        onError: e => { lastErr = e.data === 101 || e.data === 150 ? 'That video won’t play outside YouTube.' : 'YouTube couldn’t play that.'; if (onEnd) onEnd(true) } } }) };
    if (window.YT && window.YT.Player) return go();
    window.onYouTubeIframeAPIReady = go; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => rej(new Error('Couldn’t load YouTube here.')); document.head.appendChild(s);
    setTimeout(() => rej(new Error('YouTube took too long to load.')), 15000);
  });
  return ready;
}
export function show(on = true) { makeBox(); box.classList.toggle('off', !on) }
export async function play(id, end) { const p = await load(); onEnd = end || null; show(true); p.loadVideoById(id); cur = { id, title: '' }; return true }
export async function playList(idsOrList, end, shuffle = false) {
  const p = await load(); onEnd = end || null; show(true);
  if (typeof idsOrList === 'string') { p.loadPlaylist({ listType: 'playlist', list: idsOrList }); if (shuffle) setTimeout(() => { try { p.setShuffle(true); p.playVideoAt(0) } catch (e) { } }, 1500) }
  else p.loadPlaylist(idsOrList); return true;
}
export function pause() { try { player && player.pauseVideo() } catch (e) { } onEnd = null; if (box) box.classList.add('off'); cur = null }
export function setVolume(v) { try { player && player.setVolume(Math.round(Math.max(0, Math.min(1, v)) * 100)) } catch (e) { } }
export function now() {
  if (!player || !player.getPlayerState) return null; const st = player.getPlayerState(); if (st === -1 || st === 5) return null; const d = player.getVideoData ? player.getVideoData() : {};
  return { id: d.video_id, title: d.title, author: d.author, prog: player.getCurrentTime() || 0, dur: player.getDuration() || 0, playing: st === 1, ended: st === 0, index: player.getPlaylistIndex ? player.getPlaylistIndex() : -1 };
}
export const playing = () => { const n = now(); return !!(n && (n.playing || n.prog > 0) && !n.ended) };
export const current = () => cur;
/* map the player onto a quad on screen (four corners in CSS pixels: tl, tr, br, bl), or put it back in the corner */
export function toWall(c) {
  if (!box) return; if (!c) { if (box.classList.contains('wall')) { box.classList.remove('wall'); box.style.transform = '' } return }
  box.classList.add('wall'); box.style.transform = 'matrix3d(' + homography(640, 360, c).join(',') + ')';
}
function homography(w, h, [p0, p1, p2, p3]) {
  // maps (0,0),(w,0),(w,h),(0,h) to the four corners
  const src = [[0, 0], [w, 0], [w, h], [0, h]], dst = [p0, p1, p2, p3], A = [], b = [];
  for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v) }
  const hh = solve(A, b); if (!hh) return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const [a, bb, c, d, e, f, g, k] = hh; return [a, d, 0, g, bb, e, 0, k, 0, 0, 1, 0, c, f, 0, 1];
}
function solve(A, b) { const n = 8, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-9) return null;[M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k] } }
  return M.map((r, i) => r[n] / r[i]) }
