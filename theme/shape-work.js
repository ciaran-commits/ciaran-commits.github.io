// The slow half of the 3D nozzle on the home page: smooth shading and the drawn outlines.
// It runs beside the page (a worker), so scrolling never waits for it. spin.js asks for one part at a time.
// Same math as toCreasedNormals and mergeVertices in three's BufferGeometryUtils (r170), without loading three again.
import { clayEdges } from "./clay.js";

class Attr { constructor(array, itemSize) { this.array = array instanceof Float32Array ? array : new Float32Array(array); this.itemSize = itemSize; } }
class Geo { constructor() { this.attributes = {}; this.index = null; } setAttribute(n, a) { this.attributes[n] = a; } setIndex(i) { this.index = i; } }
const T = { BufferGeometry: Geo, Float32BufferAttribute: Attr, Vector3: class {} };

function merge(geo, tolerance) {
  const P = geo.attributes.position.array, times = 10 ** Math.log10(1 / tolerance), add = (tolerance / 2) * times;
  const seen = new Map(), index = [], out = [];
  for (let i = 0; i < P.length; i += 3) {
    const h = `${~~(P[i] * times + add)},${~~(P[i + 1] * times + add)},${~~(P[i + 2] * times + add)}`;
    let k = seen.get(h);
    if (k === undefined) { seen.set(h, k = out.length / 3); out.push(P[i], P[i + 1], P[i + 2]); }
    index.push(k);
  }
  const g = new Geo();
  g.setAttribute("position", new Attr(out, 3));
  g.setIndex({ array: index });
  return g;
}

function creased(P) {
  const n = P.length / 9, F = new Float64Array(n * 3), at = new Map(), of = new Int32Array(n * 3), lists = [], m = (1 + 1e-10) * 1e2, limit = Math.cos(Math.PI / 3);
  for (let t = 0; t < n; t++) {
    const a = t * 9, b = a + 3, c = a + 6;
    const ux = P[c] - P[b], uy = P[c + 1] - P[b + 1], uz = P[c + 2] - P[b + 2], vx = P[a] - P[b], vy = P[a + 1] - P[b + 1], vz = P[a + 2] - P[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1;
    F[t * 3] = x / l; F[t * 3 + 1] = y / l; F[t * 3 + 2] = z / l;
    for (let k = 0; k < 3; k++) {
      const i = a + k * 3, h = `${~~(P[i] * m)},${~~(P[i + 1] * m)},${~~(P[i + 2] * m)}`;
      let q = at.get(h);
      if (q === undefined) { at.set(h, q = lists.length); lists.push([]); }
      lists[q].push(t); of[t * 3 + k] = q;
    }
  }
  const N = new Float32Array(P.length);
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    let x = 0, y = 0, z = 0;
    for (const o of lists[of[t * 3 + k]]) if (F[t * 3] * F[o * 3] + F[t * 3 + 1] * F[o * 3 + 1] + F[t * 3 + 2] * F[o * 3 + 2] > limit) { x += F[o * 3]; y += F[o * 3 + 1]; z += F[o * 3 + 2]; }
    const l = Math.sqrt(x * x + y * y + z * z) || 1, i = t * 9 + k * 3;
    N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l;
  }
  return N;
}

onmessage = ({ data: { id, pos, index } }) => {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  if (!index.length) throw new Error("no index");
  const Q = new Float32Array(index.length * 3);
  for (let i = 0; i < index.length; i++) for (let r = 0; r < 3; r++) { const v = Q[i * 3 + r] = pos[index[i] * 3 + r]; if (v < lo[r]) lo[r] = v; if (v > hi[r]) hi[r] = v; }
  const nor = creased(Q), mv = [-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2];
  for (let i = 0; i < Q.length; i++) Q[i] += mv[i % 3];
  const src = new Geo(); src.setAttribute("position", new Attr(Q, 3));
  src.computeBoundingBox = () => {}; src.boundingBox = { getSize: () => ({ length: () => Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) }) };
  const e = clayEdges(T, merge, src).attributes, out = [Q, nor, e.position.array, e.n1.array, e.n2.array];
  postMessage({ id, out }, out.map((a) => a.buffer));
};
