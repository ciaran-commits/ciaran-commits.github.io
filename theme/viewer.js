// Interactive 3D viewer for project pages.
// Made automatically from lines like ![Hook tip](models/hook-tip.glb) in project.md.
// Nothing loads until the page has finished loading, so the first screen stays fast. Then, once the visitor scrolls,
// the 3D library loads in a quiet moment, and each model starts loading about a screen and a half before its viewer scrolls into view,
// so it's usually ready by the time it's seen (on phones too).

// The 3D library itself is loaded from the address in base.njk's import map; the clay look and outlines are in clay.js.

import { loadGeometry, clayEdges, clayLineMaterial, clayMaterial } from "./clay.js";

const viewers = document.querySelectorAll(".viewer");
const arrival = window.afterArrival || Promise.resolve();   // base.njk: after the page transition (if any) and a quiet moment
if (viewers.length) {
  const warm = () => arrival.then(() => (window.requestIdleCallback || setTimeout)(() => libs().catch(() => {})));
  // The head start only begins once the visitor starts moving down the page (a scroll, wheel, touch or key), so someone
  // who reads only the first screen never downloads or unpacks the 3D library (about 690 KB), and the page's first
  // seconds stay quiet (this is what phone speed tests measure). A viewer that's already near still loads on its own (below).
  const loaded = document.readyState === "complete" ? Promise.resolve() : new Promise((r) => addEventListener("load", r, { once: true }));
  const moved = new Promise((r) => {
    if (scrollY > 0) return r();
    const kinds = ["scroll", "wheel", "touchstart", "pointerdown", "keydown"];
    const go = () => { kinds.forEach((k) => removeEventListener(k, go)); r(); };
    kinds.forEach((k) => addEventListener(k, go, { passive: true }));
  });
  Promise.all([loaded, moved]).then(warm);
}
function libs() {
  return Promise.all([
    import("three"),
    import("three/addons/loaders/GLTFLoader.js"),
    import("three/addons/controls/OrbitControls.js"),
    import("three/addons/utils/BufferGeometryUtils.js"),
    import("three/addons/libs/meshopt_decoder.module.js"),
  ]);
}

viewers.forEach((box) => {
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    arrival.then(() => start(box)).catch((err) => {
      console.error(err);
      box.querySelector(".viewer-status").textContent = "The 3D model couldn't load.";
    });
  }, { rootMargin: "150% 0px" });
  io.observe(box);
});

async function start(box) {
  const [THREE, { GLTFLoader }, { OrbitControls }, { toCreasedNormals, mergeVertices }, { MeshoptDecoder }] = await libs();

  const stage = box.querySelector(".viewer-stage");
  const status = box.querySelector(".viewer-status");
  const models = JSON.parse(box.dataset.models);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // An "assembly" viewer shows its parts where the CAD file put them (an exploded view), standing upright.
  const assembly = box.dataset.layout === "assembly";

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;   // soft-edged shadow
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9a9a, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(2.5, 5, 3.5);
  scene.add(key);
  // The shadow comes from a light almost straight overhead that adds no brightness, so it pools softly under the
  // part (like a contact shadow) instead of falling off to one side; the shading still comes from the key light.
  const above = new THREE.DirectionalLight(0xffffff, 0);
  above.position.set(0.5, 6, 1.8);   // a touch in front, so the shadow peeks out just behind the part
  above.castShadow = true;
  above.shadow.mapSize.set(1024, 1024);
  above.shadow.radius = 10;
  above.shadow.blurSamples = 16;
  above.shadow.bias = -0.0005;
  Object.assign(above.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 12 });
  scene.add(above);
  const rim = new THREE.DirectionalLight(0xffffff, 0.6);
  rim.position.set(-4, 2, -3);
  scene.add(rim);

  // Light clay grey with thin dark outlines, like a shaded CAD view, so holes and edges stay easy to read.
  const material = clayMaterial(THREE);
  const lineMaterial = clayLineMaterial(THREE);
  function makePart(g) {
    if (!g.userData.edges) g.userData.edges = clayEdges(THREE, mergeVertices, g);
    const m = new THREE.Mesh(g, material);
    m.castShadow = true;
    m.add(new THREE.LineSegments(g.userData.edges, lineMaterial));
    return m;
  }

  // A soft shadow on an invisible floor, so the parts sit on something.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // The parts hang in `group`; `pivot` turns them (the gentle sway) about the same upright line the camera orbits.
  const pivot = new THREE.Group();
  scene.add(pivot);
  const group = new THREE.Group();
  pivot.add(group);
  let bounds = null;   // the space the parts take up as they sway or turn (used to frame them)

  const controls = new OrbitControls(camera, renderer.domElement);
  renderer.domElement.style.touchAction = "pan-y";   // OrbitControls switches touch scrolling off; a swipe up or down on the parts should still scroll the page
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.autoRotateSpeed = 1.3;
  // You can turn the parts right round, including underneath (the floor is only a shadow, seen from above).
  controls.minPolarAngle = Math.PI * 0.04;
  controls.maxPolarAngle = Math.PI * 0.96;
  let touching = false, resume;
  controls.addEventListener("start", () => { touching = true; controls.autoRotate = false; clearTimeout(resume); });
  controls.addEventListener("end", () => {
    resume = setTimeout(() => { touching = false; controls.autoRotate = mode !== "all" && !reduce; }, 2500);
  });

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const cache = new Map();
  function load(i) {
    if (!cache.has(i)) {
      cache.set(i, loadGeometry(THREE, loader, models[i].src).then((geo) => {
        const g = toCreasedNormals(geo, Math.PI / 3);   // smooth curves, crisp edges
        g.computeBoundingBox();
        const b = g.boundingBox;
        const at = new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2);
        g.translate(-at.x, -at.y, -at.z); // stand it on the floor
        g.computeBoundingBox();
        g.userData.at = at;               // where the CAD file put it (used by exploded views)
        return g;
      }));
    }
    return cache.get(i);
  }

  let mode = "all", request = 0, appear = 1, swayT = 0, sized = false;

  async function show(part) {
    const mine = ++request;
    status.hidden = false;
    const picks = part === "all" ? models.map((_, i) => i) : [Number(part)];
    const geos = await Promise.all(picks.map(load));
    if (mine !== request) return;                       // a newer choice arrived while loading
    status.hidden = true;
    mode = part;

    group.clear();
    group.position.set(0, 0, 0);
    group.rotation.set(0, 0, 0);
    pivot.rotation.set(0, 0, 0);
    swayT = 0;
    group.scale.setScalar(1);
    const gap = 16;
    if (part === "all" && assembly) {
      // Exploded view: every part where the CAD file put it. A part hidden inside another (like a strip inside a
      // tube) slides out to the side so you can see it.
      const holder = new THREE.Group();
      const boxes = geos.map((g) => g.boundingBox.clone().translate(g.userData.at));
      geos.forEach((g, i) => {
        const m = makePart(g);
        m.position.copy(g.userData.at);
        const b = boxes[i];
        const outer = boxes.find((o, j) => j !== i && o.min.x <= b.min.x && o.max.x >= b.max.x && o.min.z <= b.min.z && o.max.z >= b.max.z && o.max.y > b.min.y && o.min.y < b.max.y);
        if (outer) m.position.x += outer.max.x - b.min.x + gap;
        holder.add(m);
      });
      group.add(holder);
    } else {
      // Parts stand side by side at their true relative sizes.
      const widths = geos.map((g) => g.boundingBox.max.x - g.boundingBox.min.x);
      let cursor = -(widths.reduce((a, w) => a + w, 0) + gap * (widths.length - 1)) / 2;
      geos.forEach((g, i) => {
        const m = makePart(g);
        m.position.x = cursor + widths[i] / 2;
        cursor += widths[i] + gap;
        group.add(m);
      });
    }

    // Scale everything to a common size and centre it in the frame.
    const sphere = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
    const s = 1 / sphere.radius;
    group.scale.setScalar(s);
    group.position.set(-sphere.center.x * s, -sphere.center.y * s, -sphere.center.z * s);
    const bb = new THREE.Box3().setFromObject(group);
    floor.position.y = bb.min.y - 0.001;   // the shadow sits just under the lowest part
    // For framing: the corners of each part's own tight box (much closer to the parts than one box round them all,
    // so a diagonal exploded view isn't framed by empty corners), and the true widest reach of the parts from the
    // upright line they spin about (from every point of the model, not a box corner).
    group.updateMatrixWorld(true);
    const corners = [], v = new THREE.Vector3();
    let R = 0;
    group.traverse((m) => {
      if (!m.isMesh) return;
      const pb = new THREE.Box3().setFromObject(m, true);
      for (const x of [pb.min.x, pb.max.x]) for (const y of [pb.min.y, pb.max.y]) for (const z of [pb.min.z, pb.max.z]) corners.push(new THREE.Vector3(x, y, z));
      const pos = m.geometry.attributes.position;
      for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(m.matrixWorld); R = Math.max(R, Math.hypot(v.x, v.z)); }
    });
    bounds = { corners, R, y0: bb.min.y, y1: bb.max.y };

    const dir = part === "all" && models.length > 1 ? (assembly ? new THREE.Vector3(0.45, 0.3, 1) : new THREE.Vector3(0, 0.32, 1)) : new THREE.Vector3(2.6, 1.2, 3.6);
    camera.position.copy(dir.normalize());
    controls.target.set(0, 0, 0);
    controls.autoRotate = (part !== "all" || models.length === 1) && !reduce && !touching;
    fit();
    appear = reduce ? 1 : 0;
  }

  // Frame the parts as large as the stage allows, with air around them, above the part buttons. The fit checks every
  // position the parts reach while they sway (or, for a part that spins, the whole circle it sweeps), so nothing is
  // ever cut off as they move.
  const bar = box.querySelector(".viewer-parts");
  const probe = new THREE.Vector3();
  function fit() {
    const { clientWidth: w, clientHeight: h } = stage;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (!bounds) return;
    const reserve = bar ? bar.offsetHeight + 12 : 0;   // the buttons sit over the bottom of the stage
    const avail = h - reserve;
    const multi = mode === "all" && models.length > 1;
    const fillX = multi ? 0.84 : 0.68, fillY = multi ? 0.88 : 0.76;   // how much of the frame the parts may fill (a little tighter since 28 Nov)
    const pts = [];
    if (multi) {
      for (let i = 0; i <= 8; i++) {
        const a = (i / 8 - 0.5) * 2 * 0.42;   // the sway in the animation loop goes 0.42 either way
        bounds.corners.forEach((c) => pts.push(c.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, a)));
      }
    } else {
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2, x = Math.cos(a) * bounds.R, z = Math.sin(a) * bounds.R;
        pts.push(new THREE.Vector3(x, bounds.y0, z), new THREE.Vector3(x, bounds.y1, z));
      }
    }
    // Measured top to bottom (not from the middle), so a view from slightly above, where the parts reach further
    // down the screen than up, is centred on what's actually there instead of leaving a gap at the top.
    let y0 = 0, y1 = 0;
    const fits = (d) => {
      camera.position.setLength(d);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      let mx = 0, lo = Infinity, hi = -Infinity;
      for (const p of pts) {
        probe.copy(p).project(camera);
        if (probe.z > 1 || probe.z < -1) return false;
        mx = Math.max(mx, Math.abs(probe.x));
        lo = Math.min(lo, probe.y); hi = Math.max(hi, probe.y);
      }
      y0 = lo; y1 = hi;
      return mx <= fillX && ((hi - lo) / 2) * h <= fillY * avail;
    };
    let lo = 1.5, hi = 60;
    for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    fits(hi);
    // Phones: the parts are as wide as the screen allows, so the stage is only as tall as the first view needs (set once,
    // so the page never jumps when someone picks a part).
    const phone = matchMedia("(max-width: 699px)").matches;
    if (!phone && stage.style.height) { stage.style.height = ""; sized = false; return; }   // turned sideways or wider: back to the CSS height
    if (!sized && mode === "all" && phone && !box.style.getPropertyValue("--phone-h")) {   // --phone-h: the page already holds the right height
      sized = true;
      const want = Math.max(260, Math.min(h, Math.round(((y1 - y0) / 2) * h / fillY + reserve + 10)));
      if (h - want > 3) { stage.style.height = `${want}px`; return; }   // the resize brings it back here
    }
    // centre the parts in the space above the buttons (a view offset only slides the picture; it never resizes it)
    const shift = ((y1 + y0) / 2) * (h / 2);
    camera.setViewOffset(w, h, 0, reserve / 2 - shift, w, h);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(fit).observe(stage);

  // Drawn every frame while it's on screen (it sways or turns), and not at all once it's scrolled away.
  let last = 0;
  function frame(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (appear < 1) {
      appear = Math.min(1, appear + dt / 0.4);              // fades in over 0.4 s, whatever the screen's frame rate
      const e = 1 - Math.pow(1 - appear, 3);
      group.children.forEach((m) => m.isMesh && m.scale.setScalar(0.94 + 0.06 * e));
      material.transparent = lineMaterial.transparent = e < 1;
      material.opacity = lineMaterial.opacity = e;
    }
    // A row of parts sways gently instead of spinning, so they never hide each other. The sway only moves on while
    // it's swaying, so it carries on from where it was after someone has turned the parts by hand.
    if (mode === "all" && models.length > 1 && !touching && !reduce) { swayT += dt; pivot.rotation.y = Math.sin(swayT * 0.45) * 0.42; }
    controls.update();
    renderer.render(scene, camera);
  }
  new IntersectionObserver((entries) => {
    const on = entries[entries.length - 1].isIntersecting;
    last = 0;
    renderer.setAnimationLoop(on ? frame : null);
  }).observe(box);

  const buttons = box.querySelectorAll(".viewer-parts button");
  buttons.forEach((b) =>
    b.addEventListener("click", () => {
      buttons.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      show(b.dataset.part);
    })
  );

  await show("all");
}
