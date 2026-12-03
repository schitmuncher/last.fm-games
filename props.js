/* Scrobble Records: open-source 3D props.
   - KayKit Furniture Bits by Kay Lousberg (CC0) — assets/kaykit/
   - Boom Box from the Khronos glTF Sample Assets (CC0), textures shrunk to 512px — assets/boombox/
   Models are loaded once, then cloned, so dozens of props cost almost nothing. */
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let THREE = null, loader = null;
const cache = new Map();
export const KK = 0.62; // KayKit units → metres (their single bed is 3 units long)

// what each prop is, how big it should be, and where it goes (floor / wall / ceiling / surface)
export const CATALOGUE = {
  armchair: { name: 'Armchair', file: 'armchair_pillows', place: 'floor' },
  couch: { name: 'Sofa', file: 'couch_pillows', place: 'floor' },
  lamp_standing: { name: 'Floor lamp', file: 'lamp_standing', place: 'floor', light: [0xffc27a, 1.6, 1.45] },
  lamp_table: { name: 'Table lamp', file: 'lamp_table', place: 'surface', scale: .42, light: [0xffc27a, 1, .38] },
  cabinet_small: { name: 'Side cabinet', file: 'cabinet_small', place: 'floor', scale: .5 },
  cabinet: { name: 'Sideboard', file: 'cabinet_medium', place: 'floor', scale: .5 },
  cabinet_deco: { name: 'Dresser with bits', file: 'cabinet_medium_decorated', place: 'floor', scale: .5 },
  shelf: { name: 'Wall shelf', file: 'shelf_B_large_decorated', place: 'wall', scale: .5 },
  shelf_small: { name: 'Small shelf', file: 'shelf_B_small_decorated', place: 'wall', scale: .5 },
  table_low: { name: 'Coffee table', file: 'table_low', place: 'floor', scale: .5 },
  table_small: { name: 'Side table', file: 'table_small', place: 'floor', scale: .55 },
  chair: { name: 'Chair', file: 'chair_C', place: 'floor', scale: .7 },
  stool: { name: 'Stool', file: 'chair_stool_wood', place: 'floor', scale: .7 },
  rug_oval: { name: 'Oval rug', file: 'rug_oval_A', place: 'floor', scale: .6 },
  rug_stripes: { name: 'Striped rug', file: 'rug_rectangle_stripes_A', place: 'floor', scale: .6 },
  cactus: { name: 'Cactus', file: 'cactus_medium_A', place: 'floor', scale: .6 },
  cactus_small: { name: 'Little cactus', file: 'cactus_small_A', place: 'surface', scale: .4 },
  books: { name: 'Books', file: 'book_set', place: 'surface', scale: .45 },
  frame_stand: { name: 'Photo frame', file: 'pictureframe_standing_A', place: 'surface', scale: .35 },
  pillow: { name: 'Cushion', file: 'pillow_A', place: 'surface', scale: .6 },
  bed: { name: 'Single bed', file: 'bed_single_A', place: 'floor', scale: .64 },
  boombox: { name: 'Boom box', file: 'assets/boombox/BoomBox.glb', place: 'surface', width: .46 },
};

export function init(three) { THREE = three; loader = new GLTFLoader() }

function urlOf(file) { return file.endsWith('.glb') ? file : `assets/kaykit/${file}.gltf` }

/* load a prop by catalogue id (or raw KayKit file name). Resolves to a fresh Object3D standing on y = 0. */
export function load(id, opts = {}) {
  const def = CATALOGUE[id] || { file: id }, url = urlOf(def.file);
  if (!cache.has(url)) cache.set(url, new Promise((res, rej) => loader.load(url, g => res(g.scene), undefined, rej)));
  return cache.get(url).then(src => {
    const inner = src.clone(true), o = new THREE.Group(); o.add(inner);
    inner.traverse(m => { if (m.isMesh) { m.castShadow = !!opts.shadow; m.receiveShadow = true } });
    if (def.width) { // size by width (models with arbitrary units)
      const b = new THREE.Box3().setFromObject(inner), w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) || 1, k = def.width / w;
      inner.scale.setScalar(k); const b2 = new THREE.Box3().setFromObject(inner); inner.position.y -= b2.min.y
    } else inner.scale.setScalar(opts.scale ?? def.scale ?? KK);
    if (def.light && opts.light !== false) { const [c, i, y] = def.light, l = new THREE.PointLight(c, i, 4, 2); l.position.y = y; o.add(l); o.userData.light = l }
    o.userData.prop = id; return o;
  });
}
export const ready = () => !!loader;
