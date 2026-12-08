// Offline support: keeps the game's own files cached. last.fm API calls always go to the network.
const CACHE = 'scrobble-showdown-v44';
const FILES = ['./', 'index.html', 'agg.js', 'game.js', 'wall.js', 'stats.js', 'export.js', 'vr.html', 'catalog.json', 'shop.js', 'spotify.js', 'work.js', 'home.js', 'avatars.js', 'sound.js', 'stacks.js', 'props.js', 'mr.js', 'arcade.js', 'club.js', 'hands.js', 'dance.js', 'assets/sfx/ok-lets-go.mp3', 'assets/hands/left.glb', 'assets/hands/right.glb', 'lib/addons/webxr/XRHandModelFactory.js', 'lib/addons/webxr/XRHandMeshModel.js', 'lib/addons/webxr/XRHandPrimitiveModel.js', 'youtube.js', 'lib/addons/loaders/GLTFLoader.js', 'lib/addons/geometries/RoundedBoxGeometry.js', 'lib/addons/webxr/XRControllerModelFactory.js', 'lib/addons/libs/motion-controllers.module.js', 'assets/kaykit/furniturebits_texture.png', 'assets/boombox/BoomBox.glb', 'posters/poster-1.jpg', 'posters/poster-2.jpg', 'posters/poster-3.jpg', 'posters/poster-4.jpg', 'lib/three.module.js', 'lib/VRButton.js', 'lib/addons/utils/BufferGeometryUtils.js', 'lib/addons/environments/RoomEnvironment.js', 'config.js', 'data.json', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first for our own files (so updates show up), cache as the fallback when offline.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
