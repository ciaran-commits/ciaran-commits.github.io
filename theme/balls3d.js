// The studio hero: draws the project balls as 3D spheres (three.js), each with its photo on the front like a round
// printed label. playground.js runs the physics and calls draw() whenever something needs drawing; this file only
// draws. It gets everything ready (textures uploaded, shaders compiled) before it shows anything, so nothing pops in.
// If WebGL isn't available, or the 3D isn't ready in time, the flat photo balls stay instead.
import * as THREE from "three";

const box = document.querySelector(".hb-play");
const hero = box && box.closest(".hb");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

function failed() { box.dispatchEvent(new Event("studio:3d-failed")); }

if (box) {
  new Promise((done) => {
    (function wait() { box.__balls ? done(box.__balls) : requestAnimationFrame(wait); })();
  }).then(start).catch(failed);
}

async function start(balls) {
  const canvas = document.createElement("canvas");
  canvas.className = "hb-3d";
  canvas.setAttribute("aria-hidden", "true");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) { return failed(); }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  // Reflections come from a grey studio, like a product photo: one small bright softbox to the upper left (one crisp
  // highlight), a strip light behind on the right (a thin bright rim on that edge) and a dark floor (a darker underside).
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x8a8a8a);
  const panel = (w, h, v, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m);
  };
  panel(3.6, 2.6, 10, -3.6, 3.4, 3.8);   // the softbox
  panel(2, 5, 2.2, 4.5, 0.8, -2.5);      // the strip light behind
  panel(12, 12, 0.32, 0, -6, 0);         // the floor: mid-grey, so the edges fall to a soft grey (Ciaran chose the soft edge, 28 Nov)
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(studio, 0.02).texture;
  scene.environmentIntensity = 0.42;
  const key = new THREE.DirectionalLight(0xffffff, 2.4);   // the key light from the upper left, where the shadows fall away from
  key.position.set(-0.9, 1, 0.7);
  scene.add(key);

  // Orthographic camera in page pixels: x to the right, y up (so a ball at page y sits at -y).
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -2000, 2000);
  camera.position.z = 1000;
  let W = 0, H = 0;
  function size() {
    W = box.clientWidth; H = box.clientHeight;
    renderer.setSize(W, H, false);
    camera.right = W; camera.bottom = -H; camera.updateProjectionMatrix();
  }
  size();
  // Re-measure only when the studio changes size (reading its size every frame would make the browser check the
  // layout in the middle of each frame).
  let resized = false;
  if ("ResizeObserver" in window) new ResizeObserver(() => { resized = true; }).observe(box);
  else addEventListener("resize", () => { resized = true; });

  // Soft dark shapes drawn behind the balls: where two balls touch, and each ball's shadow (a dark core right where it
  // touches the surface, and a softer shadow falling away to the lower right, away from the light).
  function blob(stops) {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d", { willReadFrequently: true }), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);   // CPU canvas: uploading it to the 3D card reads it back
    stops.forEach(([o, a]) => gr.addColorStop(o, "rgba(0,0,0," + a + ")"));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  const aoTex = blob([[0, 0.35], [1, 0]]);
  const coreTex = blob([[0, 0.7], [0.45, 0.25], [1, 0]]);
  const castTex = blob([[0, 0.26], [0.55, 0.1], [1, 0]]);
  const flat = new THREE.PlaneGeometry(1, 1), aoPool = [];
  function spot(map, z) {
    const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    m.position.z = z; m.visible = false; scene.add(m);
    return m;
  }
  function aoSpot(i) { return aoPool[i] || (aoPool[i] = spot(aoTex, -500)); }

  // The photo is printed on the front of the ball like a round label: partly wrapped round the curve, so it bulges a
  // little in the middle and bunches up toward the edge, the way a print on a sphere does, while staying readable.
  // (0 would be a flat projection, 1 a full wrap, which crops too much of the photo.)
  const geo = new THREE.SphereGeometry(1, 96, 64);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const WRAP = 0.45;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), rho = Math.hypot(x, y);
    // (The back half, seen only while a fast ball tilts, shows the photo mirrored, which joins up at the edge.)
    const k = z < 0 ? 1 : rho > 1e-6 ? (1 - WRAP) + WRAP * (Math.acos(Math.min(1, z)) / (Math.PI / 2)) / rho : (1 - WRAP) + WRAP * 2 / Math.PI;
    uv.setXY(i, 0.5 + x * 0.5 * k, 0.5 + y * 0.5 * k);
  }
  uv.needsUpdate = true;

  // Each ball's photo is the one its flat ball already shows: wait for that <img> to load (the <picture> picks WebP or
  // JPEG first) and hand the same image to the 3D card, so each photo downloads once. (Balls waiting off-screen on the
  // 404 would never load lazily, so they're asked to load now.)
  const textures = await Promise.all(balls.map((b) => new Promise((done) => {
    const img = b.el.querySelector("img");
    // (A fresh copy of the file it chose, not the <img> itself: with srcset that reports a smaller size than the file
    // really is, which the 3D card can't take. Same address, so it comes from the browser's memory, not the network.)
    const use = () => {
      if (!img.naturalWidth) return done(null);
      const copy = new Image();
      copy.onload = () => {
        const tex = new THREE.Texture(copy);
        tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
        done(tex);
      };
      copy.onerror = () => done(null);
      copy.src = img.currentSrc || img.src;
    };
    img.loading = "eager";
    if (img.complete) use();
    else { img.addEventListener("load", use, { once: true }); img.addEventListener("error", () => done(null), { once: true }); }
  })));
  if (textures.some((t) => !t)) return failed();

  balls.forEach((b, i) => {
    // Semi-gloss resin: the photo under a clear coat, with one crisp highlight. "Clear" (Ciaran's pick, 29 Nov): the studio
    // is only faintly reflected over the photo (40%), so the photo reads first, and the clear coat keeps the highlight sharp.
    const mat = new THREE.MeshPhysicalMaterial({ map: textures[i], metalness: 0, roughness: 0.62, clearcoat: 0.7, clearcoatRoughness: 0.06, envMapIntensity: 0.4 });
    // The photo dims toward the edge of the ball, the way light falls off round a real sphere. And where the ball
    // touches something (another ball, the ground, a letter), that side gets a little darker: less light reaches in there.
    const touch = { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTouch = touch;
      sh.fragmentShader = "uniform vec4 uTouch[4];\n" + sh.fragmentShader.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" +
        // (the photo a touch more colourful (x1.18) and contrasty (x1.12), and only slightly dimmer toward the edge)
        "{ vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.18);\n" +
        "  diffuseColor.rgb = max((c - 0.18) * 1.12 + 0.18, 0.0); }\n" +
        "diffuseColor.rgb *= mix(0.92, 1.0, smoothstep(0.0, 0.85, normal.z));\n" +
        "for (int i = 0; i < 4; i++) diffuseColor.rgb *= 1.0 - uTouch[i].w * smoothstep(0.5, 1.0, dot(normal, uTouch[i].xyz));");
    };
    const mesh = new THREE.Mesh(geo, mat);
    // Squeezes: the outer group turns to the squeeze direction and scales; the inner group turns back,
    // so the photo keeps its own angle while the ball squeezes along any direction.
    const outer = new THREE.Group(), inner = new THREE.Group();
    inner.add(mesh); outer.add(inner); scene.add(outer);
    Object.assign(b, { mesh, outer, inner, touch: touch.value, nt: 0, tx: 0, ty: 0, P: [0, 0, 0], cast: spot(castTex, -600), core: spot(coreTex, -599) });
    outer.visible = false;
  });

  // Get everything onto the graphics card now, so the first frame doesn't stutter.
  textures.forEach((t) => renderer.initTexture(t));
  try { await renderer.compileAsync(scene, camera); } catch (e) { /* older browsers: compiles on first draw instead */ }
  if (box.__flat) { renderer.dispose(); return; }   // too late: the flat balls are already showing

  const shadows = box.querySelector(".hb-shadows");
  box.insertBefore(canvas, shadows ? shadows.nextSibling : box.firstChild);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    box.__draw3d = null; box.__flat = true;
    hero.removeAttribute("data-3d");   // the flat photo balls take over
  });

  const clamp = (v) => Math.max(-1, Math.min(1, v));
  const PRESS_MAX = 0.082;   // the most a ball is squeezed: matches how far playground.js lets two balls press together
  box.__draw3d = function draw(dt) {
    if (resized) { resized = false; if (box.clientWidth !== W || box.clientHeight !== H) size(); }
    let easing = false;
    const k = still ? 1 : 1 - Math.exp(-dt * 6), kOut = still ? 1 : 1 - Math.exp(-dt * 14);

    // How hard is each ball pressed? Where two balls press into each other, each is squeezed along the line between
    // them by its share of the overlap, so the two just touch. Pressed from several sides, the presses combine but
    // never add up to more than the strongest one (pressed from left and right, it's squeezed once, not twice).
    for (const b of balls) { b.cx = b.cy = b.cxy = b.cmax = 0; b.nt = 0; b.loaded = false; }
    // A touch on a ball: the direction to it (page coordinates) and how dark that side gets.
    const addTouch = (b, nx, ny, w) => { if (b.nt < 4 && w > 0.005) b.touch[b.nt++].set(nx, -ny, 0, w); };
    let n = 0;
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const p = balls[i], q = balls[j], dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy);
      if ((p.hidden3d && !p.opening) || (q.hidden3d && !q.opening) || !dist || dist > p.r + q.r + 4) continue;
      const t = p.r / (p.r + q.r), s = Math.min(p.r, q.r) * 0.9, ao = aoSpot(n++);
      ao.visible = true;
      ao.position.set(p.x + dx * t, -(p.y + dy * t), -500);
      ao.scale.set(s, s, 1);
      const near = Math.max(0, Math.min(1, 1 - (dist - p.r - q.r) / (0.25 * Math.min(p.r, q.r)))) * 0.32;
      addTouch(p, dx / dist, dy / dist, near); addTouch(q, -dx / dist, -dy / dist, near);
      if (dist < p.r + q.r + 3) { if (dy > 0.5 * dist) q.loaded = true; else if (dy < -0.5 * dist) p.loaded = true; }   // one rests on the other
      const f = Math.min(PRESS_MAX, (p.r + q.r + 1 - dist) / (p.r + q.r));
      if (f <= 0) continue;
      const nx = dx / dist, ny = dy / dist;
      for (const b of [p, q]) { b.cx += f * nx * nx; b.cy += f * ny * ny; b.cxy += f * nx * ny; b.cmax = Math.max(b.cmax, f); }
    }
    for (let i = n; i < aoPool.length; i++) aoPool[i].visible = false;

    for (const b of balls) {
      // A fast ball tilts a little toward where it's going, then settles back facing you.
      const ttx = still ? 0 : clamp(b.vy / 1800) * 0.5, tty = still ? 0 : clamp(b.vx / 1800) * 0.5;
      b.tx += (ttx - b.tx) * k; b.ty += (tty - b.ty) * k;
      if (Math.abs(ttx - b.tx) > 0.002 || Math.abs(tty - b.ty) > 0.002) easing = true;
      // Hover turns the photo upright; pressing makes the ball give a little.
      const up = Math.round(b.a / (Math.PI * 2)) * Math.PI * 2, shown = b.a + (up - b.a) * b.hk;
      b.mesh.rotation.set(b.tx * (1 - b.hk), b.ty * (1 - b.hk), -shown, "ZXY");
      b.mesh.scale.setScalar(b.r * (1 - 0.03 * b.pk) * (b.grow < 1 ? b.grow : 1));   // (grow: a ball dropped in on the 404)

      // The press from other balls: the squeeze follows the press straight away as it grows (so the balls never cut
      // into each other) and eases back to round when it lets go.
      let qx = b.cx, qy = b.cy, qxy = b.cxy;
      const big = Math.max(qx, qy);
      if (big > b.cmax) { const lim = b.cmax / big; qx *= lim; qy *= lim; qxy *= lim; }
      const P = b.P, kp = qx + qy >= P[0] + P[1] ? 1 : kOut;
      P[0] += (qx - P[0]) * kp; P[1] += (qy - P[1]) * kp; P[2] += (qxy - P[2]) * kp;
      if (Math.abs(qx - P[0]) + Math.abs(qy - P[1]) + Math.abs(qxy - P[2]) > 1e-4) easing = true;
      else { P[0] = qx; P[1] = qy; P[2] = qxy; }
      // Plus the squash and stretch from the physics (landings, speed), along its own axis (page angle th).
      const d = b.d || 0, th = b.th || 0, ct = Math.cos(th), st = Math.sin(th);
      const Cx = P[0] - d * ct * ct, Cy = P[1] - d * st * st, Cxy = P[2] - d * ct * st;
      // Its main directions and amounts; each squeeze makes the ball a little wider the other two ways, keeping its volume.
      const ang = 0.5 * Math.atan2(2 * Cxy, Cx - Cy), ca = Math.cos(ang), sa = Math.sin(ang);
      const f1 = Cx * ca * ca + 2 * Cxy * ca * sa + Cy * sa * sa, f2 = Cx * sa * sa - 2 * Cxy * ca * sa + Cy * ca * ca;
      const a1 = 1 - f1, a2 = 1 - f2, s1 = a1 / Math.sqrt(a2), s2 = a2 / Math.sqrt(a1), sz = 1 / Math.sqrt(a1 * a2);
      // Page angles turn the other way in three.js (its y points up).
      b.outer.rotation.z = -ang; b.inner.rotation.z = ang;
      b.outer.scale.set(s1, s2, sz);
      // Keep the side touching the surface where it is: the ground or a letter under a resting ball, or what it just hit.
      let snx = 0, sny = 0;
      if (d < -0.002) { snx = ct; sny = st; } else if (b.onWall && !b.held) { snx = b.snx; sny = b.sny; }
      let x = b.x, y = b.y;
      if (snx || sny) {
        const u1 = snx * ca + sny * sa, u2 = -snx * sa + sny * ca, sh = b.r * (Math.hypot(s1 * u1, s2 * u2) - 1);
        x += snx * sh; y += sny * sh;
      }
      // Hover lifts the ball a touch off what it's resting on (not when another ball is sitting on it).
      const hop = b.hop = b.loaded ? 0 : 0.035 * b.r * b.hk;
      y -= hop;
      b.outer.position.set(x, -y, 0);
      // The surface it rests on darkens its underside a little, more the closer it is.
      const gap0 = (b.gap || 0) + hop;
      if (gap0 < b.r * 0.3) addTouch(b, 0, 1, 0.22 * (1 - gap0 / (b.r * 0.3)));
      for (let i = b.nt; i < 4; i++) b.touch[i].w = 0;
      const show = !b.hidden3d && b.y > -b.r * 3;
      b.outer.visible = show;
      const showShadow = show || (b.opening && b.y > -b.r * 3);   // opening a project: the ball lifts off, its shadow stays and fades with the page

      // The shadow: a dark core where it touches and a soft shadow falling to the lower right. As the ball rises, the
      // core fades first, and the soft shadow spreads, slides further from the light and fades.
      const gap = b.gap || 0, surf = b.surf === undefined ? H : b.surf;
      // On the letters (a thin shelf seen straight on) the shadows lie flatter and tighter, along the letter tops.
      const lift = gap / b.r + 0.08 * b.hk, spread = 1 + lift * 0.5, fade = Math.max(0, 1 - gap / 420);
      const L = b.onLetters ? 1 : 0, hx = Math.hypot(s1 * ca, s2 * sa);   // hx: how wide the ball is drawn, squeezed or not
      b.core.visible = b.cast.visible = showShadow && fade > 0;
      b.core.material.opacity = Math.exp(-lift * 6);
      b.core.scale.set(b.r * (1.15 - 0.2 * L) * hx, b.r * (0.2 - 0.06 * L), 1);
      b.core.position.set(x, -(surf - b.r * 0.01), -599);
      b.cast.material.opacity = fade * fade / (1 + lift * 0.8) * (1 - 0.35 * L);
      b.cast.scale.set(b.r * (3.1 - 1.1 * L) * hx * spread, b.r * (0.6 - 0.36 * L) * spread, 1);
      b.cast.position.set(x + b.r * (0.65 - 0.25 * L) + gap * 0.45, -(surf - b.r * (0.02 + 0.06 * L)), -600);
    }
    renderer.render(scene, camera);
    return easing;
  };

  // Opening a project: draws just this ball, exactly as it looks now (shading, highlight, the photo's wrap and angle),
  // into a small flat canvas the size of its link, which playground.js hands to the page transition. So the moment of
  // the click shows no change at all: the 3D ball and the picture that grows into the project photo are the same pixels.
  // (A WebGL canvas can be read straight after drawing, in the same task, without keeping its buffer.)
  box.__snap3d = function (target) {
    try {
      box.__draw3d(0);
      const pr = renderer.getPixelRatio(), r = target.r, hop = target.hop || 0;
      const keep = scene.children.map((o) => o.visible);
      scene.children.forEach((o) => { o.visible = o === target.outer || o.isLight; });   // just this ball, still lit
      const sc = target.outer.scale.clone(), ps = target.outer.position.clone(), ms = target.mesh.scale.x;
      target.outer.scale.set(1, 1, 1);                     // round, not squeezed, so it fills its circle exactly
      target.mesh.scale.setScalar(r);                      // and full size: a press's slight give is added on the page (playground.js)
      target.outer.position.set(target.x, -(target.y - hop), 0);
      renderer.render(scene, camera);
      const c = document.createElement("canvas"), side = Math.round(r * 2 * pr);
      c.width = c.height = side;   // (read back from the 3D canvas: a canvas kept on the CPU, as Chrome asks)
      c.getContext("2d", { willReadFrequently: true }).drawImage(canvas, (target.x - r) * pr, (target.y - hop - r) * pr, r * 2 * pr, r * 2 * pr, 0, 0, side, side);
      target.outer.scale.copy(sc); target.outer.position.copy(ps); target.mesh.scale.setScalar(ms);
      scene.children.forEach((o, i) => { o.visible = keep[i]; });
      box.__draw3d(0);   // and straight back to the full scene (without this ball, if it's now hidden) before the screen updates
      return c;
    } catch (e) { return null; }
  };

  // The first copy costs about 25 ms extra (the browser sets up reading back from the 3D canvas); do that once now,
  // in a quiet moment, so a click only costs the few milliseconds of the copy itself.
  (window.requestIdleCallback || setTimeout)(() => { if (!box.__flat && box.__draw3d) box.__snap3d(balls[0]); }, { timeout: 4000 });

  hero.setAttribute("data-3d", "");
  box.__ready3d = true;
  box.dispatchEvent(new Event("studio:3d-ready"));
  if (box.__wake) box.__wake();
}
