// Home page: the real CAD parts sit on a turntable and turn as the page scrolls.
// Dragging turns them by hand. Made from `home_models:` in a project's project.md.
// Nothing loads until the page itself has finished loading (so the hero comes first) and the turntable is near the screen.
// The clay look and outlines are shared with the project pages' 3D (clay.js).

const pageLoaded = (document.readyState === "complete" ? Promise.resolve() : new Promise((r) => addEventListener("load", r, { once: true })))
  .then(() => window.afterArrival);   // and after the page transition, if any (base.njk)
// The still of the parts covers the first view, so the 3D loaders and the models (about 400 KB) only load once the visitor
// starts scrolling (or the page opens already scrolled, or the turntable is mostly on screen, or it's touched), and the
// turntable is within about a screen of view.
const scrolled = new Promise((r) => {
  if (scrollY > 0) return r();
  const go = () => { if (scrollY > 0) { removeEventListener("scroll", go); r(); } };
  addEventListener("scroll", go, { passive: true });
});
document.querySelectorAll(".row-model").forEach((box) => {
  let started = false;
  const begin = () => {
    if (started) return;
    started = true;
    near.disconnect(); seen.disconnect();
    pageLoaded.then(() => start(box)).catch((err) => {
      console.error(err);
      box.classList.add("is-failed");
    });
  };
  const near = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) begin(); }, { rootMargin: "100% 0px" });
  const seen = new IntersectionObserver((entries) => { if (entries.some((e) => e.intersectionRatio >= 0.6)) begin(); }, { threshold: 0.6 });
  scrolled.then(() => { if (!started) near.observe(box); });
  seen.observe(box);
  box.addEventListener("pointerdown", begin, { once: true });
  // A press that doesn't drag opens the project, like every other picture on the home page.
  let px = 0, py = 0, moved = 0;
  box.addEventListener("pointerdown", (e) => { px = e.clientX; py = e.clientY; moved = 0; });
  box.addEventListener("pointermove", (e) => { moved = Math.max(moved, Math.hypot(e.clientX - px, e.clientY - py)); });
  box.addEventListener("click", (e) => {
    const link = box.closest(".row")?.querySelector(".row-title a");
    if (!link || moved > 6) return;
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, altKey: e.altKey }));
  });
});

async function start(box) {
  const [THREE, { GLTFLoader }, { toCreasedNormals, mergeVertices }, { MeshoptDecoder }, { loadGeometry, clayEdges, clayLineMaterial, clayMaterial }] = await Promise.all([
    import("three"),
    import("three/addons/loaders/GLTFLoader.js"),
    import("three/addons/utils/BufferGeometryUtils.js"),
    import("three/addons/libs/meshopt_decoder.module.js"),
    import("./clay.js"),
  ]);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  box.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 100);

  // Soft light from above, like a window, with a gentle fill.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa8a8a8, 1.2));
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(-1.5, 6, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 12;
  key.shadow.blurSamples = 16;
  key.shadow.bias = -0.0005;
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 14 });
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.7);
  fill.position.set(4, 2, -2);
  scene.add(fill);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Light clay grey with thin dark outlines, matching the 3D viewers on the project pages.
  const nylon = clayMaterial(THREE);
  const lineMaterial = clayLineMaterial(THREE);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const srcs = box.dataset.models.split(",");
  // The parts are built one at a time in quiet moments (the outlines take a moment each), so scrolling never stutters.
  const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 400 }) : setTimeout(r, 16)));
  const geos = await Promise.all(srcs.map((src) => loadGeometry(THREE, loader, src)));
  const parts = [];
  // the slow math runs in a worker, beside the page. If that can't start, it runs here, as it used to
  const made = await new Promise((done) => {
    let w; const out = [], stop = (r) => { clearTimeout(late); w?.terminate(); done(r); }, late = setTimeout(() => stop(null), 20000);
    try { w = new Worker(new URL("./shape-work.js", import.meta.url), { type: "module" }); } catch { return stop(null); }
    w.onerror = () => stop(null);
    w.onmessage = ({ data }) => { out[data.id] = data.out; if (out.filter(Boolean).length === geos.length) stop(out); };
    geos.forEach((g, id) => w.postMessage({ id, pos: g.attributes.position.array, index: g.index?.array ?? [] }));
  });
  const attr = (a) => new THREE.BufferAttribute(a, 3);
  for (const [i, geo] of geos.entries()) {
    await idle();
    if (made) {
      const [pos, nor, line, n1, n2] = made[i], g = new THREE.BufferGeometry(), l = new THREE.BufferGeometry();
      g.setAttribute("position", attr(pos)); g.setAttribute("normal", attr(nor)); g.computeBoundingBox();
      l.setAttribute("position", attr(line)); l.setAttribute("n1", attr(n1)); l.setAttribute("n2", attr(n2));
      const m = new THREE.Mesh(g, nylon);
      m.castShadow = true;
      m.add(new THREE.LineSegments(l, lineMaterial));
      parts.push(m);
      continue;
    }
    const g = toCreasedNormals(geo, Math.PI / 3);
    g.computeBoundingBox();
    const b = g.boundingBox;
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); // stand it on the floor
    g.computeBoundingBox();
    const m = new THREE.Mesh(g, nylon);
    m.castShadow = true;
    m.add(new THREE.LineSegments(clayEdges(THREE, mergeVertices, g), lineMaterial));
    parts.push(m);
  }

  // The first part (the base) stands in the middle; the tips stand in a ring around it, at true relative size.
  const turntable = new THREE.Group();
  const [centre, ...ring] = parts;
  turntable.add(centre);
  const reach = Math.max(...parts.map((m) => m.geometry.boundingBox.max.x - m.geometry.boundingBox.min.x));
  ring.forEach((m, i) => {
    const a = (i / ring.length) * Math.PI * 2 + 0.4;
    m.position.set(Math.cos(a) * reach * 1.3, 0, Math.sin(a) * reach * 1.3);
    m.rotation.y = -a + Math.PI / 2;
    turntable.add(m);
  });
  const sphere = new THREE.Box3().setFromObject(turntable).getBoundingSphere(new THREE.Sphere());
  const s = 1 / sphere.radius;
  turntable.scale.setScalar(s);
  turntable.position.y = -sphere.center.y * s;
  floor.position.y = turntable.position.y - 0.001;
  scene.add(turntable);

  // Frame what the camera actually sees, not a sphere around it: points on the parts, seen in perspective from the
  // camera's height, at every angle of the turn. The parts then fill the stage and no part is cut off as it turns.
  // Each point gives the least camera distance that keeps it inside the frame; the aim height that needs the least
  // distance overall is found by a simple search. More room at the bottom, for the shadow and the hint.
  const view = new THREE.Vector3(0, 0.62, 1).normalize();
  const upAxis = new THREE.Vector3(0, 1, 0).sub(view.clone().multiplyScalar(view.y)).normalize();
  turntable.updateMatrixWorld(true);
  const pts = [];                          // [right, up, toward camera] for every sample point at every angle
  const q = new THREE.Vector3();
  turntable.children.forEach((m) => {
    const pos = m.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 400));
    const local = [];
    for (let k = 0; k < pos.count; k += step) local.push(new THREE.Vector3().fromBufferAttribute(pos, k).applyMatrix4(m.matrix).multiplyScalar(s).add(turntable.position));
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 24) {
      local.forEach((v) => {
        q.copy(v).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a);
        pts.push(q.x, q.dot(upAxis), q.dot(view));
      });
    }
  });
  const room = { top: 0.07, bottom: 0.16, side: 0.09 };   // empty margin, as a share of half the stage
  function need(aimU, t, aspect) {
    let d = 0;
    for (let k = 0; k < pts.length; k += 3) {
      const x = Math.abs(pts[k]), u = pts[k + 1] - aimU, z = pts[k + 2];
      d = Math.max(d, z + (u > 0 ? u / (1 - room.top) : -u / (1 - room.bottom)) / t, z + x / (t * aspect * (1 - room.side)));
    }
    return d;
  }

  let fitW = 0, fitH = 0;
  function fit() {
    const { clientWidth: w, clientHeight: h } = box;
    if (w === fitW && h === fitH) return;
    fitW = w; fitH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    let a = -1, b = 1;
    for (let i = 0; i < 24; i++) {
      const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3;
      if (need(m1, t, camera.aspect) < need(m2, t, camera.aspect)) b = m2; else a = m1;
    }
    const aim = upAxis.clone().multiplyScalar((a + b) / 2);
    camera.position.copy(view).multiplyScalar(need((a + b) / 2, t, camera.aspect)).add(aim);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    draw();
  }

  // The turn comes from how far the box has travelled up the screen, plus however far it's been dragged.
  // With a poster (a still of the parts at POSTER_ANGLE, shown until the 3D is ready), the 3D starts at that same
  // angle and turns gently to where the scroll says, so the swap from still to live can't be seen.
  // If the framing or the parts change, re-capture images/turntable-poster.jpg from the live renderer at this angle on a 5:4 stage (the row shape).
  const POSTER_ANGLE = 1.0;
  const rest = box.querySelector(".row-model-poster") ? POSTER_ANGLE : 0;   // reduced motion stays here, like the poster
  let settling = rest !== 0 && !reduce;
  let dragged = 0, target = 0, shown = rest, frame = 0;
  function scrollTurn() {
    if (reduce) return rest;
    const r = box.getBoundingClientRect();
    const t = (innerHeight - r.top) / (innerHeight + r.height); // 0 as it enters, 1 as it leaves
    return (Math.min(1, Math.max(0, t)) - 0.5) * Math.PI * 1.4;
  }
  // Off screen there is nothing to see, so nothing is drawn; it catches up the moment the box comes back.
  let visible = true;
  function draw() {
    target = scrollTurn() + dragged;
    if (visible && !frame) frame = requestAnimationFrame(tick);
  }
  function tick() {
    frame = 0;
    const first = !box.classList.contains("is-ready");
    if (!first) shown += (target - shown) * (reduce ? 1 : 0.12); // ease toward the target so the turn feels weighted
    turntable.rotation.y = shown;
    renderer.render(scene, camera);
    if (first) box.classList.add("is-ready"); // only once there's a frame to show (the first matches the poster)
    if (Math.abs(target - shown) > 0.0005) frame = requestAnimationFrame(tick);
    else settling = false;
  }

  let x0 = null;
  box.addEventListener("pointerdown", (e) => { x0 = e.clientX; box.setPointerCapture(e.pointerId); box.classList.add("is-dragging"); });
  box.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    dragged += ((e.clientX - x0) / box.clientWidth) * Math.PI * 1.5;
    x0 = e.clientX;
    draw();
  });
  const end = () => { x0 = null; box.classList.remove("is-dragging"); };
  box.addEventListener("pointerup", end);
  box.addEventListener("pointercancel", end);

  // The shaders are prepared off to the side before the first frame, so the swap from the still to the live parts
  // doesn't stall.
  await idle();
  try { await renderer.compileAsync(scene, camera); } catch {}

  new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) { target = scrollTurn() + dragged; if (!settling) shown = target; draw(); }
  }).observe(box);
  addEventListener("scroll", draw, { passive: true });
  new ResizeObserver(fit).observe(box);
  fit();
  if (!settling) shown = target;
}
