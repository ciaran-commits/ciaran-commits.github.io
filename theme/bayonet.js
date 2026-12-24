// Bayonet lock scene on the Nozzle page, made from a block like this in project.md:
//   <div class="bayonet" data-turn="30" data-direction="clockwise" data-models="models/base.glb, models/default-tip.glb, ...">
//   <p data-tip="Default tip">Caption from the page's own words.</p> ...
//   </div>
// The base stands on the right with all the tips waiting in a row beside it, so the whole system is in view at once.
// When the scene is mostly on screen it plays by itself, once, in about five seconds: each tip in turn swings up
// over the base, drops onto it and twists to lock with a small click, then swaps out for the next. It never holds the
// page: scrolling carries on as normal. The tip names below replay any tip. It only draws while something moves.
// With "reduce motion" on nothing moves: the default tip is shown locked and the names switch tips instantly.
// Same look as the 3D viewers: light clay with thin dark outlines and a soft floor shadow (clay.js).
//
// Twist it yourself (on screens with a mouse or trackpad only; Ciaran's call, 29 Nov): once the autoplay has finished,
// the locked tip wiggles once and "Drag to twist" fades in. Drag the tip sideways (or use the arrow keys) to twist it
// off: the lock holds until a firm pull, let go early and it springs back and clicks home, twist it most of the way and
// it lifts off and goes back to its place. The scene is turned so the alignment arrows on the tip's collar face you.
// On touch screens and with reduce motion it stays a scene to watch, with the tip names to swap tips.
//
// The twist: `data-turn` is the angle in degrees, `data-direction` is "clockwise" or "anticlockwise", seen from the
// hose end looking up the base. (Clockwise from the hose end is anticlockwise seen from above, a positive turn about
// the up axis.) Both come from Ciaran's STEP files and he checked them (28 Nov): about 30 degrees, clockwise.

import { loadGeometry, clayEdges, clayLineMaterial, clayMaterial } from "./clay.js";

const RAD = (d) => (d * Math.PI) / 180;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = document.documentElement.classList.contains("mouse");   // a mouse or trackpad has been seen (base.njk), not a touch screen
const TWIST = fine && !reduce;                           // twist it yourself (see above)
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

document.querySelectorAll(".bayonet").forEach((track) => {
  const caps = [...track.querySelectorAll(":scope > p[data-tip]")];
  if (!caps.length) return;
  const NAMES = caps.map((p) => p.dataset.tip);
  const TEXT = caps.map((p) => p.textContent.trim());
  const deg = Number(track.dataset.turn) || 90;
  const TURN = RAD(deg) * (/^anti|^counter/i.test(track.dataset.direction || "") ? -1 : 1);
  const models = (track.dataset.models || "").split(",").map((s) => s.trim()).filter(Boolean);

  // The captions (beside the picture on wide screens, under it on phones), the picture, and the tip names under it.
  track.insertAdjacentHTML("beforeend", `
    <div class="bay-stage">
      <div class="bay-cap" aria-live="polite">${NAMES.map((n, k) => `<div class="bay-cap-item"><h3>${esc(n)}</h3><p>${esc(TEXT[k])}</p></div>`).join("")}</div>
      <div class="bay-view">
        <div class="bay-canvas"><p class="bay-status">Loading the 3D parts…</p></div>
        <div class="bay-parts" role="group" aria-label="Lock a tip onto the base">${NAMES.map((n) => `<button type="button" aria-pressed="false">${esc(n)}</button>`).join("")}</div>${TWIST ? `
        <p class="bay-hint">Drag to twist</p>` : ""}
      </div>
    </div>`);
  track.classList.add("is-live");
  if (TWIST) track.classList.add("is-twist");

  // Nothing loads until the block is about a screen and a half away (like the 3D viewers).
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const status = track.querySelector(".bay-status");
    (window.afterArrival || Promise.resolve()).then(() => start(track, { TURN, models })).catch((err) => {   // after the page transition (base.njk)
      console.error(err);
      status.hidden = false;
      status.textContent = "The 3D parts couldn't load.";
    });
  }, { rootMargin: "150% 0px" });
  io.observe(track);
});

async function start(track, { TURN, models }) {
  const stage = track.querySelector(".bay-canvas");
  const status = track.querySelector(".bay-status");
  const caps = [...track.querySelectorAll(".bay-cap-item")];
  const buttons = [...track.querySelectorAll(".bay-parts button")];
  const [THREE, { GLTFLoader }, { toCreasedNormals, mergeVertices }, { MeshoptDecoder }] = await Promise.all([
    import("three"),
    import("three/addons/loaders/GLTFLoader.js"),
    import("three/addons/utils/BufferGeometryUtils.js"),
    import("three/addons/libs/meshopt_decoder.module.js"),
  ]);

  // ---------- Loading ----------
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // The first model is the base; the rest are the tips, in the same order as the captions.
  // (shared with the 3D viewer on the same page, so each file loads once; cloned because the base gets moved)
  const [baseGeo, ...tipGeos] = await Promise.all(models.map(async (src) => (await loadGeometry(THREE, loader, src)).clone()));

  // ---------- Measuring the parts ----------
  // From Ciaran's own CAD (the STEP files in Portfolio/Vaccuum Nozzle, read 28 Nov with
  // portfolio-overnight/tools/bayonet/step_measure.py). The GLBs share the STEP frame: GLB (x, y, z) = STEP (x, z, -y), mm.
  // - The base stands on its hose end at y = 12.3. The bayonet boss on top is a 12.2 mm radius cylinder whose axis
  //   leans 11.4 degrees toward +x (it follows the base's curve). Its top face is centred at (6.02, 154.219, 7.308).
  // - The shoulder a tip's collar rim rests on is 12.0 mm down that axis (the collar is 12.0 mm deep).
  // - Each tip has one pin (3.5 mm across) inside its collar, 5.07 mm above the rim, at -40 degrees (atan2(z, x)).
  // - The L-slot is cut on the +x side of the boss: the pin drops down the entry leg, then the twist runs it along a
  //   channel whose ceiling ramps down (pulling the collar tight onto the shoulder) to a pinch where a small bump on the
  //   ceiling and one on the floor make the click (Ciaran's CAD picture shows them). Past the click the channel is too
  //   narrow for the pin, so the click is the locked position: about 12 degrees past the boss's +x side (measured from
  //   +x toward +z, around the axis). The twist runs that way: anticlockwise seen from the tip end, i.e. clockwise seen
  //   from the hose end, roughly 30 degrees (29 to 39 depending on where in the wide entry the pin starts; data-turn in
  //   project.md sets it).
  const FOOT_Y = 12.3;
  const AXIS = new THREE.Vector3(0.1979, 0.9802, 0).normalize();
  const SEAT = new THREE.Vector3(6.02, 154.219, 7.308).addScaledVector(AXIS, -12.0);   // where the collar's rim lands
  baseGeo.translate(-SEAT.x, -FOOT_Y, -SEAT.z);              // floor at y = 0, the seat over the origin
  const seatY = SEAT.y - FOOT_Y;
  const PIN_TIP = RAD(-40), PIN_LOCKED = RAD(-12);           // the pin's angle in the tip file, and when locked
  const PIN_OFF = PIN_TIP - PIN_LOCKED;                       // turns a tip so its pin sits at the locked spot at yaw 0
  const leanDir = Math.atan2(AXIS.z, AXIS.x);                 // the base's top leans this way (used to frame the view)

  // The tips' collars sit at y = 0 in their files, centred on the up axis: that point lands on the shoulder.
  const tips = tipGeos.map((g) => {
    g.computeBoundingBox();
    const pr = profile(g, 30), top = pr.slice(-10);
    const lean = Math.atan2(avg(top.map((s) => s.cz)), avg(top.map((s) => s.cx)));   // which way its bend points
    return { geo: g, foot: -g.boundingBox.min.y, lean };
  });
  function profile(g, n) {
    const p = g.attributes.position;
    let y0 = Infinity, y1 = -Infinity;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const bins = Array.from({ length: n }, () => ({ xs: [Infinity, -Infinity], zs: [Infinity, -Infinity] }));
    for (let k = 0; k < p.count; k++) {
      const b = bins[Math.min(n - 1, Math.floor(((p.getY(k) - y0) / (y1 - y0)) * n))], x = p.getX(k), z = p.getZ(k);
      b.xs[0] = Math.min(b.xs[0], x); b.xs[1] = Math.max(b.xs[1], x);
      b.zs[0] = Math.min(b.zs[0], z); b.zs[1] = Math.max(b.zs[1], z);
    }
    return bins.map((b) => ({ cx: (b.xs[0] + b.xs[1]) / 2, cz: (b.zs[0] + b.zs[1]) / 2 }));
  }
  function avg(a) { return a.reduce((s, v) => s + v, 0) / a.length; }

  // ---------- Scene (lights match viewer.js) ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;   // soft-edged shadow, as in viewer.js

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 10, 5000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9a9a, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(250, 500, 350);
  scene.add(key);
  // As in viewer.js: the shadow comes from a light almost straight overhead that adds no brightness, so it pools softly
  // under each part like a contact shadow; the shading still comes from the key light. It leans a touch back and to the
  // right, so the pool spills slightly toward the viewer rather than hiding behind the base.
  const above = new THREE.DirectionalLight(0xffffff, 0);
  above.position.set(0.6, 6, -0.7).multiplyScalar(150);
  above.castShadow = true;
  above.shadow.mapSize.set(1024, 1024);
  above.shadow.radius = 16;
  above.shadow.blurSamples = 12;
  above.shadow.bias = -0.0005;
  scene.add(above);
  const rim = new THREE.DirectionalLight(0xffffff, 0.6);
  rim.position.set(-400, 200, -300);
  scene.add(rim);

  const material = clayMaterial(THREE);
  const lineMaterial = clayLineMaterial(THREE);
  function makePart(raw, mat = material, lines = lineMaterial) {
    const m = new THREE.Mesh(toCreasedNormals(raw, Math.PI / 3), mat);
    m.castShadow = true;
    m.add(new THREE.LineSegments(clayEdges(THREE, mergeVertices, raw), lines));
    return m;
  }

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Turn the base so its lean points right in the frame (a little toward the camera), so the curve reads in profile.
  // With twist on, it turns so the alignment arrows on the locked tip's collar (either side of its pin, -12 degrees around
  // the boss when locked) face the camera, a little to the right, so the twist reads as the arrows turning away and back.
  const RIG_YAW = TWIST ? RAD(-12 - 70) : leanDir + RAD(-28);
  const rig = new THREE.Group();
  rig.rotation.y = RIG_YAW;
  scene.add(rig);
  const baseMesh = makePart(baseGeo);
  rig.add(baseMesh);
  const UP = new THREE.Vector3(0, 1, 0);
  const qAxis = new THREE.Quaternion().setFromUnitVectors(UP, AXIS);   // a tip on the boss stands along its axis
  const seat = new THREE.Vector3(0, seatY, 0);

  // Each tip: a holder that moves and turns, with the tip inside turned so its pin is locked when the holder's twist is 0.
  // Twist: the two raised alignment arrows on each tip's collar (3 mm triangles, 0.7 mm proud, either side of the pin,
  // as in Ciaran's CAD) are drawn in the outline ink so they can be seen turning. Picked from the tip's own faces: the
  // ones standing out past the collar's 13.8 mm radius, 2 to 5.6 mm above the rim, about 22 degrees either side of -40.
  const inkMaterial = new THREE.MeshBasicMaterial({ color: 0x1c1d20, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  const holders = tips.map((t) => {
    const holder = new THREE.Group();
    const m = makePart(t.geo);
    m.rotation.y = PIN_OFF;
    holder.add(m);
    rig.add(holder);
    if (TWIST) {
      const P = t.geo.attributes.position, I = t.geo.index.array, arrows = [];
      for (let i = 0; i < I.length; i += 3) {
        let ok = true, cy = 0, ca = 0;
        for (let j = 0; j < 3; j++) {
          const x = P.getX(I[i + j]), y = P.getY(I[i + j]), z = P.getZ(I[i + j]);
          if (Math.hypot(x, z) < 13.85) ok = false;
          cy += y / 3; ca += Math.atan2(z, x) * 180 / Math.PI / 3;
        }
        if (ok && cy > 2 && cy < 5.6 && ((ca > -26 && ca < -10) || (ca > -70 && ca < -54))) for (let j = 0; j < 3; j++) arrows.push(P.getX(I[i + j]), P.getY(I[i + j]), P.getZ(I[i + j]));
      }
      const ag = new THREE.BufferGeometry();
      ag.setAttribute("position", new THREE.Float32BufferAttribute(arrows, 3));
      m.add(new THREE.Mesh(ag, inkMaterial));
    }
    return holder;
  });

  // ---------- Where the tips wait ----------
  // In a row on the floor to the left of the base, bends pointing toward it, a little gap between each.
  const FACING = RAD(28);                                     // bends point right and a little toward the camera
  const v = new THREE.Vector3(), qYaw = (a) => new THREE.Quaternion().setFromAxisAngle(UP, a);
  function xRange(geo, matrix) {                               // the part's left and right edge on screen (world x)
    const p = geo.attributes.position;
    let a = Infinity, b = -Infinity;
    for (let k = 0; k < p.count; k += 3) { v.fromBufferAttribute(p, k).applyMatrix4(matrix); a = Math.min(a, v.x); b = Math.max(b, v.x); }
    return [a, b];
  }
  rig.updateMatrixWorld(true);
  const [baseLeft] = xRange(baseGeo, baseMesh.matrixWorld);
  const wide = tips.map((t) => {
    const worldYaw = t.lean - FACING - PIN_OFF;               // the holder's turn in the world that points the bend right
    return { worldYaw, lr: xRange(t.geo, new THREE.Matrix4().makeRotationY(worldYaw + PIN_OFF)) };
  });
  // The gap between the parts is set when the scene is framed (wider on a wide screen, so the row fills the picture).
  const homes = tips.map(() => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }));
  function placeHomes(gap) {
    let edge = baseLeft - gap;
    for (let k = tips.length - 1; k >= 0; k--) {
      const [l, r] = wide[k].lr, x = edge - r;
      edge = x + l - gap;
      homes[k].pos.set(x, tips[k].foot, 0).applyAxisAngle(UP, -RIG_YAW);   // into the rig's own frame
      homes[k].quat.copy(qYaw(wide[k].worldYaw - RIG_YAW));
    }
  }

  // ---------- The moves ----------
  // Heights are measured along the boss axis from the shoulder (0 = collar resting on it).
  const HOVER = 18;                         // gap between the collar and the shoulder just before it drops on
  const SETTLE = 0.9;                       // the last 0.9 mm it pulls down as the twist seats it
  const ENTRY = -TURN;                      // before the twist the pin sits a turn behind, in the slot's entry leg
  const twist = new THREE.Quaternion();
  const seatPose = (y, yaw, outPos, outQuat) => {
    outPos.copy(seat).addScaledVector(AXIS, y);
    outQuat.copy(qAxis).multiply(twist.setFromAxisAngle(UP, yaw));
  };
  const hoverPos = new THREE.Vector3(), hoverQuat = new THREE.Quaternion();
  seatPose(HOVER, ENTRY, hoverPos, hoverQuat);

  const clamp01 = (u) => Math.min(1, Math.max(0, u));
  const span = (u, a, b) => clamp01((u - a) / (b - a));
  const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const easeOut = (u) => 1 - Math.pow(1 - u, 3);
  const smooth = (u) => u * u * (3 - 2 * u);
  // The twist runs a little past the stop (about 10%) and springs back, so the lock reads as a click.
  const click = (u) => { const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  // The flight between the floor and the boss: a curve that lifts first, swings over, and arrives level. A tip going
  // home swings a little in front, one coming in a little behind, so two tips swapping never pass through each other.
  const bez = (a, c, b, s, out) => out.set(
    (1 - s) * (1 - s) * a.x + 2 * (1 - s) * s * c.x + s * s * b.x,
    (1 - s) * (1 - s) * a.y + 2 * (1 - s) * s * c.y + s * s * b.y,
    (1 - s) * (1 - s) * a.z + 2 * (1 - s) * s * c.z + s * s * b.z);
  const toward = new THREE.Vector3(0, 0, 1).applyAxisAngle(UP, -RIG_YAW);   // toward the camera, in the rig's frame
  const ctrl = homes.map(() => ({ in: new THREE.Vector3(), out: new THREE.Vector3() }));
  function placeFlights() {
    homes.forEach((h, k) => {
      const c = v.copy(h.pos).lerp(hoverPos, 0.3);
      c.y = hoverPos.y + 6;
      ctrl[k].in.copy(c).addScaledVector(toward, -26);
      ctrl[k].out.copy(c).addScaledVector(toward, 30);
    });
  }

  // The whole autoplay takes about 8 s (Ciaran found 5 s too fast): a readable swing in, a visible twist, a short hold.
  const DUR = { in: 1.6, out: 1.0, relock: 1.2, off: 0.7 };
  const LIFT = 3.5;                          // twist: twisted most of the way off, the tip rises this much (mm)
  let offFrom = 0;                           // the twist it had when it was let go to lift off
  const S1 = 0.48, S2 = 0.6;                                // where the swing ends and the drop ends (then 0.64 s of twist)
  // Where tip k is `u` (0 to 1) of the way through a move, written into pos and quat.
  function moving(k, kind, u, pos, quat) {
    const h = homes[k];
    if (kind === "in") {
      if (u < S1) {                                           // swing up and over
        const s = span(u, 0, S1);
        bez(h.pos, ctrl[k].in, hoverPos, easeInOut(s), pos);
        quat.slerpQuaternions(h.quat, hoverQuat, smooth(clamp01(s * 1.18)));
      } else if (u < S2) {                                    // drop onto the boss
        const s = span(u, S1, S2);
        seatPose(SETTLE + (HOVER - SETTLE) * (1 - s * s), ENTRY, pos, quat);
      } else {                                                // twist to the click, pulling down onto the shoulder
        const s = span(u, S2, 1);
        seatPose(SETTLE * (1 - smooth(span(s, 0.35, 0.8))), ENTRY + TURN * click(s), pos, quat);
      }
    } else if (kind === "out") {
      if (u < 0.24) {                                         // untwist
        const s = span(u, 0, 0.24);
        seatPose(SETTLE * s, -TURN * easeInOut(s), pos, quat);
      } else if (u < 0.38) {                                  // lift off
        seatPose(SETTLE + (HOVER - SETTLE) * easeOut(span(u, 0.24, 0.38)), ENTRY, pos, quat);
      } else {                                                // swing home
        const s = span(u, 0.38, 1);
        bez(hoverPos, ctrl[k].out, h.pos, easeInOut(s), pos);
        quat.slerpQuaternions(hoverQuat, h.quat, smooth(clamp01(s * 1.15)));
      }
    } else if (kind === "off") {                              // twist: let go twisted most of the way: lifts off, goes home
      if (u < 0.3) {
        const s = easeOut(span(u, 0, 0.3));
        seatPose(SETTLE + LIFT + (HOVER - SETTLE - LIFT) * s, offFrom + (ENTRY - offFrom) * s, pos, quat);
      } else {
        const s = span(u, 0.3, 1);
        bez(hoverPos, ctrl[k].out, h.pos, easeInOut(s), pos);
        quat.slerpQuaternions(hoverQuat, h.quat, smooth(clamp01(s * 1.15)));
      }
    } else {                                                  // relock: off and straight back on
      const LIFT = HOVER * 0.55;
      if (u < 0.22) { const s = span(u, 0, 0.22); seatPose(SETTLE * s, -TURN * easeInOut(s), pos, quat); }
      else if (u < 0.36) seatPose(SETTLE + (LIFT - SETTLE) * easeOut(span(u, 0.22, 0.36)), ENTRY, pos, quat);
      else if (u < 0.46) seatPose(LIFT, ENTRY, pos, quat);
      else if (u < 0.6) { const s = span(u, 0.46, 0.6); seatPose(SETTLE + (LIFT - SETTLE) * (1 - s * s), ENTRY, pos, quat); }
      else { const s = span(u, 0.6, 1); seatPose(SETTLE * (1 - smooth(span(s, 0.35, 0.8))), ENTRY + TURN * click(s), pos, quat); }
    }
  }
  // When in a move the caption appears (as it clicks) or goes (as it starts to leave).
  const CAP_ON = { in: 0.86, relock: 0.88 };

  // ---------- Timeline ----------
  // A clock in seconds that only runs while the scene is on screen, and a list of moves on it.
  let clock = 0, rate = 1, hurryUntil = 0;
  let hand = 0, spring = null, hinted = false;   // twist: the twist by hand (ENTRY to 0), the spring it eases on
  let moves = [];                            // { k, kind, t0 }
  let rest = tips.map(() => "home");         // where each tip is before any move
  const end = (m) => m.t0 + DUR[m.kind];
  // Puts tip k where it is at time t; returns 1 if its caption should show, plus 2 while it's moving, plus 4 when it
  // rests on the base.
  function stateAt(k, t, pos, quat) {
    let last = null;
    for (const m of moves) if (m.k === k && m.t0 <= t && (!last || m.t0 >= last.t0)) last = m;
    if (last && t < end(last)) {
      const u = (t - last.t0) / DUR[last.kind];
      moving(k, last.kind, u, pos, quat);
      return 2 + (last.kind !== "out" && u >= CAP_ON[last.kind] ? 1 : 0);
    }
    const where = last ? (last.kind === "out" || last.kind === "off" ? "home" : "seat") : rest[k];
    if (where === "home") { pos.copy(homes[k].pos); quat.copy(homes[k].quat); return 0; }
    const off = -hand / TURN;                                 // hand: the twist by hand; 0 when locked
    seatPose(SETTLE * off + LIFT * smooth(span(off, 0.7, 1)), hand, pos, quat);   // most of the way off, it starts to rise
    return 4 | (hand > -0.02 * TURN ? 1 : 0);                 // 4: on the base
  }
  function seatedAfter() {                   // which tip is on the base once every move so far is done
    let s = rest.indexOf("seat");
    [...moves].sort((a, b) => a.t0 - b.t0).forEach((m) => { if (m.kind === "out" || m.kind === "off") { if (s === m.k) s = -1; } else s = m.k; });
    return s;
  }
  // Swap to tip k starting at time t; returns when it clicks into place.
  function swapTo(k, t) {
    const s = seatedAfter();
    if (s === k) { moves.push({ k, kind: "relock", t0: t }); return t + DUR.relock; }
    if (s >= 0) { moves.push({ k: s, kind: "out", t0: t }); t += 0.35; }  // the next one sets off once the boss is clear
    moves.push({ k, kind: "in", t0: t });
    return t + DUR.in;
  }

  // ---------- Camera ----------
  // Framed from every place a tip can be (waiting, flying, locked), so nothing is ever cut off as they move.
  const ELEV = RAD(12);
  let P = new Float32Array(0), Pfull = P, Prest = P;
  const centre = new THREE.Vector3(), cFull = new THREE.Vector3(), cRest = new THREE.Vector3();
  scene.add(above.target);
  const aboveAt = above.position.clone();
  function layout(gap) {
    placeHomes(gap);
    placeFlights();
    const pts = [];
    const sample = (geo, matrix) => {
      const p = geo.attributes.position, step = Math.max(1, Math.floor(p.count / 260));
      for (let k = 0; k < p.count; k += step) { v.fromBufferAttribute(p, k).applyMatrix4(matrix); pts.push(v.x, v.y, v.z); }
    };
    sample(baseGeo, baseMesh.matrixWorld);
    tips.forEach((t, k) => sample(t.geo, new THREE.Matrix4().compose(homes[k].pos, homes[k].quat, v.set(1, 1, 1)).premultiply(rig.matrixWorld).multiply(new THREE.Matrix4().makeRotationY(PIN_OFF))));
    // room for the soft shadow on the floor around each part, which spills a little toward the viewer
    const feet = [new THREE.Vector3(0, 0, 0).applyMatrix4(baseMesh.matrixWorld), ...homes.map((hm) => hm.pos.clone().applyMatrix4(rig.matrixWorld))];
    feet.forEach((f) => { for (let a = 0; a < 12; a++) pts.push(f.x + Math.cos(a / 12 * Math.PI * 2) * 34, 0, f.z + 12 + Math.sin(a / 12 * Math.PI * 2) * 34); });
    Prest = new Float32Array(pts);                            // at rest: the base and the tips waiting in their row
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), mtx = new THREE.Matrix4(), inner = new THREE.Matrix4().makeRotationY(PIN_OFF);
    tips.forEach((t, k) => {
      for (const kind of ["in", "out"]) for (let i = 0; i <= 12; i++) {
        moving(k, kind, i / 12, pos, quat);
        mtx.compose(pos, quat, v.set(1, 1, 1)).premultiply(rig.matrixWorld).multiply(inner);
        sample(t.geo, mtx);
      }
    });
    P = Pfull = new Float32Array(pts);
    const br = new THREE.Box3(); for (let i = 0; i < Prest.length; i += 3) br.expandByPoint(v.set(Prest[i], Prest[i + 1], Prest[i + 2])); br.getCenter(cRest);
    const b = new THREE.Box3(); for (let i = 0; i < P.length; i += 3) b.expandByPoint(v.set(P[i], P[i + 1], P[i + 2])); b.getCenter(centre); cFull.copy(centre);
    const r = Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + 60;   // the shadow covers everything on the floor
    Object.assign(above.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 200, far: 1800 });
    above.shadow.camera.updateProjectionMatrix();
    above.target.position.set(centre.x, 0, centre.z);
    above.position.copy(aboveAt).add(above.target.position);
    return b.max.x - b.min.x;
  }
  let gap = 34;
  layout(gap);

  const M = new THREE.Matrix4(), e = M.elements;
  let frame = { x0: 0, x1: 0, y0: 0, y1: 0 };
  function measure(d) {
    camera.position.set(centre.x, centre.y + Math.sin(ELEV) * d, centre.z + Math.cos(ELEV) * d);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
    M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      const w = e[3] * x + e[7] * y + e[11] * z + e[15];
      const sx = (e[0] * x + e[4] * y + e[8] * z + e[12]) / w, sy = (e[1] * x + e[5] * y + e[9] * z + e[13]) / w;
      if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
    }
    frame = { x0, x1, y0, y1 };
  }
  let w = 0, h = 0, fitW = 0;
  function fit() {
    w = stage.clientWidth; h = stage.clientHeight;
    if (!w || !h) return;
    if (w !== fitW) { fitW = w; if (stage.style.height) { stage.style.height = ""; return; } }   // a new width: start from the CSS height
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    const fillX = 0.94, fillY = 0.92;
    const frameIt = () => {
      let lo = 100, hi = 8000;
      for (let i = 0; i < 26; i++) {
        const mid = (lo + hi) / 2;
        measure(mid);
        if ((frame.x1 - frame.x0) / 2 <= fillX && (frame.y1 - frame.y0) / 2 <= fillY) hi = mid; else lo = mid;
      }
      measure(hi);
    };
    // On a wide picture the height sets the size, so the row spreads out (up to a point) until it fills about 70% of
    // the width, instead of a small cluster with white space beside it.
    const narrow = matchMedia("(max-width: 899px)").matches, roomy = matchMedia("(min-width: 600px)").matches;
    let reach = layout(gap = 34);
    frameIt();
    for (let i = 0; i < 4 && roomy; i++) {
      const fx = (frame.x1 - frame.x0) / 2;
      if (fx >= 0.68) break;
      const next = Math.min(110, gap + (reach * (0.72 / fx - 1)) / tips.length);
      if (next - gap < 1) break;
      reach = layout(gap = next);
      frameIt();
    }
    // On a narrow screen the parts are as wide as the screen allows, so the picture is only as tall as they need.
    if (narrow && (frame.x1 - frame.x0) / 2 > fillX - 0.02) {   // only when the width is what limits the size
      const need = Math.round(h * (((frame.y1 - frame.y0) / 2) / fillY)) + 2;
      const want = Math.max(240, Math.min(Math.round(innerHeight * 0.62), need));
      if (Math.abs(want - h) > 3) { stage.style.height = `${want}px`; return; }   // the resize brings it back here
    } else if (!narrow && stage.style.height) { stage.style.height = ""; return; }
    // a view offset slides the picture so the parts sit in the middle; it never resizes them
    const keep = (o) => { o.pos.copy(camera.position); o.x = ((frame.x0 + frame.x1) / 2) * (w / 2); o.y = -((frame.y0 + frame.y1) / 2) * (h / 2); };
    keep(full);
    full.c.copy(cFull);
    nameW = null;
    // At rest (before the first tip goes up) the camera frames just the base and the waiting row, so they fill the
    // picture; as the first tip lifts off it eases back to the full framing that leaves room for the swing.
    P = Prest; centre.copy(cRest); frameIt(); keep(restCam); restCam.c.copy(cRest);
    P = Pfull; centre.copy(cFull);
    applyFrame(1, true);
    placeCaptions();                                          // the caption lines up with the joint in the full framing
    applyFrame(frameMix(), true);
    dirty = true;
    draw();
  }
  const full = { pos: new THREE.Vector3(), x: 0, y: 0, c: new THREE.Vector3() }, restCam = { pos: new THREE.Vector3(), x: 0, y: 0, c: new THREE.Vector3() };
  const aim = new THREE.Vector3();
  let mixed = -1, firstGo = Infinity;
  const frameMix = () => (reduce || rest.includes("seat") ? 1 : firstGo === Infinity ? 0 : smooth(span(clock, firstGo - 0.25, firstGo + 0.45)));
  function applyFrame(f, force) {
    if (f === mixed && !force) return;
    mixed = f;
    camera.position.lerpVectors(restCam.pos, full.pos, f);
    camera.lookAt(aim.lerpVectors(restCam.c, full.c, f));
    camera.setViewOffset(w, h, restCam.x + (full.x - restCam.x) * f, restCam.y + (full.y - restCam.y) * f, w, h);
    camera.updateProjectionMatrix();
    placeNames();
    dirty = true;
  }
  // Each tip's name sits under its own place in the row (where it waits), so they always read in the same order as the
  // 3D viewer's tabs above (Default, Hook, Precision); the one on the base is the underlined one. If the names would
  // touch (a narrow screen), they go back to one centred row.
  const namesBox = track.querySelector(".bay-parts");
  let nameW = null;                         // the names' widths, measured again whenever the layout or the font changes
  if (document.fonts) document.fonts.ready.then(() => { nameW = null; placeNames(); });
  const foot = new THREE.Vector3();
  function placeNames() {
    if (!w) return;
    if (!nameW || nameW.some((x) => !x)) nameW = buttons.map((b) => b.offsetWidth);
    const xs = homes.map((hm) => { foot.copy(hm.pos).applyMatrix4(rig.matrixWorld).project(camera); return (foot.x + 1) / 2 * w; });
    const order = xs.map((x, k) => k).sort((a, b) => xs[a] - xs[b]);
    let fits = true;
    for (let i = 1; i < order.length; i++) { const a = order[i - 1], b = order[i]; if (xs[b] - xs[a] < (nameW[a] + nameW[b]) / 2 + 14) fits = false; }
    if (xs[order[0]] - nameW[order[0]] / 2 < 0 || xs[order.at(-1)] + nameW[order.at(-1)] / 2 > w) fits = false;
    namesBox.classList.toggle("is-placed", fits);
    buttons.forEach((b, k) => b.style.setProperty("--x", fits ? `${xs[k].toFixed(1)}px` : ""));
  }
  // On wide screens the caption's first line sits level with the joint on screen.
  const joint = new THREE.Vector3();
  function placeCaptions() {
    joint.copy(seat).applyMatrix4(rig.matrixWorld).project(camera);
    track.style.setProperty("--bay-joint", `${Math.round((1 - (joint.y + 1) / 2) * h)}px`);
  }

  // ---------- Drawing (only while something moves) ----------
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion();
  let dirty = true, current = -2;
  const shownCap = caps.map(() => false);
  let capTip = reduce ? 0 : -1;              // the caption showing: the last tip locked on (none until the first click)
  function draw() {
    let any = false, lit = -1, pressed = -1, since = -Infinity;
    if (spring) {
      const u = clamp01((clock - spring.t0) / spring.dur);
      if (spring.wiggle) hand = -RAD(8) * Math.sin(Math.PI * u);   // about 8 degrees toward unlocking and back
      else hand = spring.from + (spring.to - spring.from) * (spring.to === 0 ? click(u) : easeOut(u));
      if (u >= 1) { hand = spring.wiggle ? 0 : spring.to; spring = null; } else any = true;
    }
    for (const m of moves) if (m.kind !== "out" && m.kind !== "off" && m.t0 <= clock && m.t0 > since) { since = m.t0; pressed = m.k; }   // the tip on, or on its way
    if (pressed < 0) pressed = rest.indexOf("seat");
    holders.forEach((hd, k) => {
      const s = stateAt(k, clock, pos, quat);
      if (s & 2) any = true;
      if (s & 1) lit = k;
      if (!hd.position.equals(pos) || !hd.quaternion.equals(quat)) { hd.position.copy(pos); hd.quaternion.copy(quat); dirty = true; }
    });
    if (lit >= 0) capTip = lit;               // it changes as the next tip clicks into place, so it's never blank
    caps.forEach((c, k) => { const on = k === capTip; if (on !== shownCap[k]) { shownCap[k] = on; c.classList.toggle("is-on", on); } });
    applyFrame(frameMix());
    if (pressed !== current) { current = pressed; buttons.forEach((b, k) => b.setAttribute("aria-pressed", String(k === pressed))); placeNames(); }
    if (dirty) { renderer.render(scene, camera); dirty = false; }
    return any;
  }
  let raf = 0, last = 0, onScreen = false;
  const busy = () => !!spring || moves.some((m) => end(m) > clock);
  function wake() { if (!raf && onScreen && !reduce) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    clock += dt * (clock < hurryUntil ? rate : 1);
    draw();
    if (busy()) { if (onScreen) raf = requestAnimationFrame(tick); }
    else if (moves.length) {                                    // all done: fold the moves into where each tip now rests
      rest = rest.map((r, k) => (stateAt(k, clock, pos, quat) & 4 ? "seat" : "home"));
      moves = [];
      if (TWIST) track.querySelector(".bay-hint").textContent = rest.includes("seat") ? "Drag to twist" : "Pick a tip to lock it on";
      if (TWIST && !hinted && rest.includes("seat")) {          // twist: the first time, one small wiggle and the hint
        hinted = true;
        track.classList.add("is-hinted");
        if (fine) { spring = { wiggle: true, t0: clock + 0.3, dur: 0.45 }; wake(); }
      }
    }
  }

  // ---------- Start ----------
  stage.prepend(renderer.domElement);
  status.hidden = true;
  if (reduce) rest = tips.map((_, k) => (k === 0 ? "seat" : "home"));   // no motion: the default tip, locked
  new ResizeObserver(fit).observe(stage);
  fit();
  requestAnimationFrame(() => track.classList.add("is-ready"));        // fade in once there's a frame to show

  // Plays once, by itself, the first time the scene is mostly on screen; pauses if it scrolls away mid-way.
  let played = false;
  new IntersectionObserver((entries) => {
    const en = entries[entries.length - 1];
    onScreen = en.isIntersecting;
    const r = en.boundingClientRect;     // nearly all on screen (the parts stand at the bottom), or its middle well up the screen
    const enough = en.isIntersecting && (en.intersectionRatio >= 0.92 || r.top + r.height / 2 <= innerHeight * 0.6);
    if (!played && enough && !reduce) {
      played = true;
      let t = clock + 0.25;
      firstGo = t;
      tips.forEach((_, k) => { t = swapTo(k, t) + 1.1; });   // a short hold on each click
    }
    if (onScreen) wake();
  }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) }).observe(stage);

  // Twist (mouse and trackpad): once the autoplay is done, a sideways drag (or the arrow keys) twists the locked tip. Leaving the lock
  // takes a firm pull; going the other way it clicks home near the end of its turn; let go early and it springs back.
  if (TWIST) {
    const cv = renderer.domElement;
    cv.tabIndex = 0;
    cv.setAttribute("role", "slider");
    cv.setAttribute("aria-label", "Twist the tip on the base");
    cv.setAttribute("aria-valuemin", "0");
    cv.setAttribute("aria-valuemax", String(Math.round(Math.abs(TURN) * 180 / Math.PI)));
    cv.setAttribute("aria-valuenow", cv.getAttribute("aria-valuemax"));   // starts locked
    const seated = () => rest.indexOf("seat");
    const ready = () => played && !moves.some((m) => end(m) > clock) && seated() >= 0 && !(spring && !spring.wiggle);
    const PX = 150;                                           // pixels of drag for the whole turn
    const say = () => cv.setAttribute("aria-valuenow", String(Math.round((1 + hand / TURN) * Math.abs(TURN) * 180 / Math.PI)));
    // Only the seated tip takes a drag: its box on screen, with a little room around it.
    const box = new THREE.Box3(), corner = new THREE.Vector3();
    function onTip(e) {
      const k = seated();
      if (k < 0) return false;
      const m = holders[k].children[0];
      m.updateWorldMatrix(true, false);
      box.copy(m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox));
      const r = cv.getBoundingClientRect();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(m.matrixWorld).project(camera);
        const sx = (corner.x + 1) / 2 * r.width, sy = (1 - corner.y) / 2 * r.height;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      const px = e.clientX - r.left, py = e.clientY - r.top, pad = 12;
      return px > x0 - pad && px < x1 + pad && py > y0 - pad && py < y1 + pad;
    }
    const letGo = () => {                                     // past 70% it lifts off and goes home; before that it clicks back
      if (hand === 0) return;
      if (-hand / TURN >= 0.7) {
        const k = seated();
        offFrom = hand; hand = 0;
        moves.push({ k, kind: "off", t0: clock });
        say();
      } else spring = { from: hand, to: 0, t0: clock, dur: 0.32 };
      cv.setAttribute("aria-valuenow", cv.getAttribute("aria-valuemax"));
      wake();
    };
    let down = null;
    cv.addEventListener("pointerdown", (e) => { if (ready() && onTip(e)) down = { x: e.clientX, y: e.clientY, on: false, id: e.pointerId }; });
    cv.addEventListener("pointermove", (e) => {
      if (!down) { cv.classList.toggle("is-over", e.pointerType === "mouse" && ready() && onTip(e)); return; }
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.on) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { down = null; return; }   // a scroll, not a twist
        if (Math.abs(dx) < 6) return;
        down.on = true;
        spring = null;
        cv.setPointerCapture(down.id);
        cv.classList.add("is-twisting");
      }
      // Leaving the lock takes a firm pull (about 27 px), then it follows the drag either way.
      hand = Math.max(ENTRY * 1.04, Math.min(0, -(Math.abs(dx) / PX - 0.18) * TURN));
      say(); dirty = true; draw();
    });
    const up = () => { if (down && down.on) { cv.classList.remove("is-twisting"); letGo(); } down = null; };
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    cv.addEventListener("pointerleave", () => cv.classList.remove("is-over"));
    cv.addEventListener("keydown", (e) => {
      if (!ready()) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault();
        spring = null;
        hand = Math.max(ENTRY, hand - 0.25 * TURN);
        say(); dirty = true; draw();
        if (-hand / TURN >= 0.75) letGo();
      } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault();
        letGo();
      }
    });
  }

  // A tip's name locks that tip on (or, if it's already on, takes it off and locks it again).
  buttons.forEach((b, k) => b.addEventListener("click", () => {
    if (reduce) { moves = []; rest = tips.map((_, i) => (i === k ? "seat" : "home")); draw(); return; }
    played = true;
    hand = 0; spring = null;
    if (firstGo === Infinity) firstGo = clock + 0.25;
    moves = moves.filter((m) => m.t0 <= clock);               // forget anything still waiting to start
    const free = Math.max(clock, ...moves.map(end));          // let what's moving finish, but hurry it along
    if (free > clock) { rate = 2.4; hurryUntil = free; }
    swapTo(k, free);
    wake();
  }));
}
