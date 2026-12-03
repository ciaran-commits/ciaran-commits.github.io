// The clay look shared by every 3D part on the site (viewer.js, spin.js, bayonet.js): light clay grey with thin grey
// outlines on the edges that show its form, like a shaded CAD view. Tuned with Ciaran on 29 Nov: the first version drew
// every sharp edge in near-black ("a lot of lines"), the next only long edges in light grey ("we lose seeing the
// edges"). Now: edges sharper than about 60 degrees that run at least a tenth of the part's size get a mid-dark line, so
// rims, steps, the collar seam and the bayonet slot read, while small holes, arrow details and short facets don't. To
// drop the lines altogether, make clayEdges return an empty geometry; the shading reads well on its own.
//
// The outline. Only real edges get a line: where two faces meet at a sharp angle (a rim, a hole, a step). The models are
// compressed, which leaves thin sliver faces (some folded over) on smooth curves. A plain angle test draws those as the
// little stray dashes Ciaran noticed on the sides of the nozzle parts. So a sliver is judged together with the faces
// around it and takes the direction of the surface it belongs to, and an edge needs to be sharp both ways. A line starts
// on a clearly sharp edge (over `hi` degrees) and carries on while the edge stays fairly sharp (over `lo`), so a real
// edge is one continuous line. Then little spurs hanging off a line and short stray bits on their own are dropped.
// Each line also remembers the two faces it sits between, so a line on the far side of a part (both faces turned away)
// is never drawn through a thin wall.

export function unpack(THREE, gltf) {
  // The first mesh in a loaded file, as plain numbers at real size (millimetres).
  gltf.scene.updateMatrixWorld(true);
  let mesh;
  gltf.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
  const p = mesh.geometry.attributes.position;
  const arr = new Float32Array(p.count * 3);
  for (let k = 0; k < p.count; k++) { arr[k * 3] = p.getX(k); arr[k * 3 + 1] = p.getY(k); arr[k * 3 + 2] = p.getZ(k); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  geo.setIndex(mesh.geometry.index);
  geo.applyMatrix4(mesh.matrixWorld);
  return geo;
}

// One copy of each model per page: the 3D viewer and the bayonet scene on the Nozzle page use the same four files, so
// each file is fetched and unpacked once and the same geometry is handed to both. Treat it as read-only (clone it
// before moving or changing it).
const geometries = new Map();
export function loadGeometry(THREE, loader, src) {
  const key = new URL(src, location.href).href;
  if (!geometries.has(key)) geometries.set(key, loader.loadAsync(key).then((gltf) => unpack(THREE, gltf)));
  return geometries.get(key);
}

export function clayEdges(THREE, mergeVertices, src, { hi = 60, lo = 50, minLine = 0.1, spur = 0.02 } = {}) {
  src.computeBoundingBox();
  const size = src.boundingBox.getSize(new THREE.Vector3()).length();
  const flat = new THREE.BufferGeometry();
  flat.setAttribute("position", src.attributes.position);
  if (src.index) flat.setIndex(src.index);
  const g = mergeVertices(flat, Math.max(1e-3, size * 1e-5));
  const P = g.attributes.position.array, I = g.index.array, nf = I.length / 3, nv = P.length / 3;
  const lo3 = (k) => Math.floor(k / nv), hi3 = (k) => k % nv;   // an edge key holds its two corner numbers

  // Face normals
  const N = new Float32Array(nf * 3);
  for (let t = 0; t < nf; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    N[t * 3] = nx / l; N[t * 3 + 1] = ny / l; N[t * 3 + 2] = nz / l;
  }

  // Every edge, with the faces either side of it
  const faces = new Map();
  for (let t = 0; t < nf; t++) for (let e = 0; e < 3; e++) {
    const i = I[t * 3 + e], j = I[t * 3 + ((e + 1) % 3)];
    if (i === j) continue;
    const k = i < j ? i * nv + j : j * nv + i;
    const f = faces.get(k);
    if (f) f.push(t); else faces.set(k, [t]);
  }
  // A thin sliver face (the compression leaves many, some folded over) is judged together with the faces around it (by
  // area), so it takes the direction of the surface it belongs to; a well-shaped face is trusted as it is. Each side of an edge is judged without the
  // face across it, so a real corner stays sharp.
  const area = new Float32Array(nf), thin = new Uint8Array(nf);
  for (let t = 0; t < nf; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    area[t] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    const wx = P[c] - P[b], wy = P[c + 1] - P[b + 1], wz = P[c + 2] - P[b + 2];
    const long2 = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, wx * wx + wy * wy + wz * wz);
    thin[t] = (2 * area[t]) / (long2 || 1) < 0.08 ? 1 : 0;   // a sliver: much longer than it is wide
  }
  const nbr = new Int32Array(nf * 3).fill(-1);
  faces.forEach((f) => {
    if (f.length !== 2) return;
    const [x, y] = f;
    for (let r = 0; r < 3; r++) if (nbr[x * 3 + r] < 0) { nbr[x * 3 + r] = y; break; }
    for (let r = 0; r < 3; r++) if (nbr[y * 3 + r] < 0) { nbr[y * 3 + r] = x; break; }
  });
  const side = (t, not, out) => {
    if (!thin[t]) { out[0] = N[t * 3]; out[1] = N[t * 3 + 1]; out[2] = N[t * 3 + 2]; return; }   // a well-shaped face speaks for itself
    let x = N[t * 3] * area[t], y = N[t * 3 + 1] * area[t], z = N[t * 3 + 2] * area[t];
    for (let r = 0; r < 3; r++) {
      const o = nbr[t * 3 + r];
      if (o < 0 || o === not) continue;
      x += N[o * 3] * area[o]; y += N[o * 3 + 1] * area[o]; z += N[o * 3 + 2] * area[o];
    }
    const l = Math.hypot(x, y, z) || 1;
    out[0] = x / l; out[1] = y / l; out[2] = z / l;
  };
  const sa = [0, 0, 0], sb = [0, 0, 0];

  const cosHi = Math.cos((hi * Math.PI) / 180), cosLo = Math.cos((lo * Math.PI) / 180);
  const strong = [], byCorner = new Map(), sides = new Map();
  faces.forEach((f, k) => {
    const fa = f[0], fb = f.length > 1 ? f[1] : f[0];
    let d = -1;                                   // an open edge of the mesh always gets a line
    if (f.length > 1) {                           // sharp both face to face and judged with the faces around
      side(fa, fb, sa); side(fb, fa, sb);
      d = Math.max(N[fa * 3] * N[fb * 3] + N[fa * 3 + 1] * N[fb * 3 + 1] + N[fa * 3 + 2] * N[fb * 3 + 2], sa[0] * sb[0] + sa[1] * sb[1] + sa[2] * sb[2]);
    }
    if (d > cosLo) return;
    sides.set(k, [fa, fb]);
    if (d <= cosHi) strong.push(k);
    for (const v of [lo3(k), hi3(k)]) { const l = byCorner.get(v); if (l) l.push(k); else byCorner.set(v, [k]); }
  });

  // Follow each sharp edge along the fairly sharp edges it joins
  const keep = new Set(strong), stack = [...strong];
  while (stack.length) {
    const k = stack.pop();
    for (const v of [lo3(k), hi3(k)]) for (const k2 of byCorner.get(v)) if (!keep.has(k2)) { keep.add(k2); stack.push(k2); }
  }

  // Drop little spurs: a short run from a loose end back to where it meets a longer line
  const len = (k) => { const i = lo3(k) * 3, j = hi3(k) * 3; return Math.hypot(P[i] - P[j], P[i + 1] - P[j + 1], P[i + 2] - P[j + 2]); };
  const adj = new Map();
  const link = (v, k) => { const l = adj.get(v); if (l) l.add(k); else adj.set(v, new Set([k])); };
  keep.forEach((k) => { link(lo3(k), k); link(hi3(k), k); });
  const across = (k, v) => (lo3(k) === v ? hi3(k) : lo3(k));
  for (let pass = 0; pass < 2; pass++) {
    adj.forEach((ks, v0) => {
      if (ks.size !== 1) return;
      const run = [];
      let v = v0, k = ks.values().next().value, L = 0;
      for (;;) {
        run.push(k); L += len(k);
        if (L > spur * size) return;                 // a long line, not a spur
        v = across(k, v);
        const s = adj.get(v);
        if (s.size !== 2) break;                     // reached a junction (or the other loose end)
        for (const x of s) if (x !== k) { k = x; break; }
      }
      if (adj.get(v).size < 3) return;               // a short stray bit on its own: left for the next step
      run.forEach((x) => { keep.delete(x); adj.get(lo3(x)).delete(x); adj.get(hi3(x)).delete(x); });
    });
  }

  // Drop short stray bits that aren't part of a longer line
  const up = new Int32Array(nv).map((_, i) => i);
  const root = (x) => { while (up[x] !== x) { up[x] = up[up[x]]; x = up[x]; } return x; };
  keep.forEach((k) => { up[root(lo3(k))] = root(hi3(k)); });
  const total = new Map();
  keep.forEach((k) => { const r = root(lo3(k)); total.set(r, (total.get(r) || 0) + len(k)); });

  const pos = [], n1 = [], n2 = [];
  keep.forEach((k) => {
    if (total.get(root(lo3(k))) < minLine * size) return;
    const i = lo3(k) * 3, j = hi3(k) * 3, [fa, fb] = sides.get(k);
    pos.push(P[i], P[i + 1], P[i + 2], P[j], P[j + 1], P[j + 2]);
    for (let r = 0; r < 2; r++) {
      n1.push(N[fa * 3], N[fa * 3 + 1], N[fa * 3 + 2]);
      n2.push(N[fb * 3], N[fb * 3 + 1], N[fb * 3 + 2]);
    }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("n1", new THREE.Float32BufferAttribute(n1, 3));
  out.setAttribute("n2", new THREE.Float32BufferAttribute(n2, 3));
  return out;
}

// The outline's material: a line only draws when at least one of its two faces is turned toward the camera, and it is
// nudged a hair toward the camera (along the line of sight, so it never moves on screen) so it sits cleanly on the faces.
export function clayLineMaterial(THREE) {
  const m = new THREE.LineBasicMaterial({ color: 0x55585d });   // mid-dark: between the first near-black and a too-faint grey (Ciaran, 29 Nov)
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("void main() {", "attribute vec3 n1;\nattribute vec3 n2;\nvarying float vFacing;\nvoid main() {")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec3 toEye = -mvPosition.xyz;
        vFacing = max(dot(normalMatrix * n1, toEye), dot(normalMatrix * n2, toEye));
        mvPosition.xyz *= 0.9985;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", "varying float vFacing;\nvoid main() {\n  if (vFacing < 0.0) discard;");
  };
  m.customProgramCacheKey = () => "clay-line";
  return m;
}

// The clay itself: matte light grey, pushed back a touch so the outlines draw on top of it.
export function clayMaterial(THREE) {
  return new THREE.MeshStandardMaterial({ color: 0xd2d2ce, roughness: 0.95, metalness: 0,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
}
