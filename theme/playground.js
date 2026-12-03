// The studio hero on the home page: one ball per project.
// playground.js runs the physics and the interaction; balls3d.js draws the balls as 3D spheres when it can
// (until it's ready, or if it can't, the flat photo balls are shown instead).
//
//  - The balls drop in one after another (once per visit) and land on the floor or on the words: the letters are solid.
//  - The physics runs in fixed steps of 1/360 s, so the balls move the same on every screen, however fast it refreshes.
//  - Once everything has come to rest, the animation stops completely until something is touched.
//  - Like a roly-poly toy, a ball at rest rocks back upright, so its photo ends up the right way up.
//  - Mouse: hovering turns the photo upright and names the project (floating just above the ball); drag to throw; click opens the project.
//  - Touch: swiping up or down scrolls the page as normal; a tap opens the project; a sideways flick throws the ball.
//  - Keyboard: Tab goes from ball to ball (with a ring around it); Enter opens the project.
//  - Reduced motion: the balls are already at rest when the page appears, and nothing moves by itself.
(function () {
  "use strict";
  var box = document.querySelector("[data-playground]");
  if (!box) return;
  var hero = box.closest(".hb");
  var wordsEl = hero.querySelector(".hb-words");
  var floorEl = hero.querySelector(".hb-floor");
  var hint = hero.querySelector(".hb-hint");
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // On touch screens, where there's no hover, each ball's name shows above it for a moment as it first lands,
  // once per visit, so it's clear the balls open the projects (Ciaran turned this on, 28 Nov).
  var namesOnLand = matchMedia("(pointer: coarse)").matches;
  try { if (sessionStorage.getItem("studioNamed") === "1") namesOnLand = false; } catch (e) {}

  // ---------- How the balls feel ----------
  // Tuned by eye on a 120 Hz screen, where the earlier version ran 360 small steps a second; the step is now fixed at that.
  var STEP = 1 / 360;
  var SOLVER = 4;            // collision passes per step, so piles settle without sinking into each other
  var GRAVITY = 1050;        // px/s², light and a little floaty on purpose
  var BOUNCE = 0.56;         // share of an impact's speed that comes back
  var BOUNCE_MIN = 160;      // px/s: slower impacts don't bounce at all, so the balls settle
  var AIR = 0.998;           // speed kept per step in the air
  var GRIP = 0.993;          // speed kept per step while rolling on something
  var REST_SPEED = 12;       // px/s: slower than this...
  var REST_TIME = 0.5;       // ...for this long (and upright, and steady) counts as at rest
  var UPRIGHT = 40;          // roly-poly: pull back to upright (0 turns it off)
  var UPRIGHT_DAMP = 7;      // how quickly the rocking dies down
  var SQUASH_MAX = 0.045;    // at most 4.5% flatter on a hard landing
  var PRESS_W = 45;          // how firmly two balls push back when they meet (a spring): they give a little, like stiff resin
  var PRESS_MAX = 0.082;     // they can press into each other by at most this share of their combined size; balls3d.js
                             // draws each ball squeezed (shorter along the press, a touch wider across) by exactly as much
  var PAD = 4;               // px of cushion around each letter and the photo
  var PAD_TOP = 2;
  var PHOTO_PAD = 24;        // ...and more round the photo of Ciaran, so a ball never crowds his face           // ...and on top of the letters, less, so a resting ball sits on the word instead of hovering over it
  var DROP_GAP = 0.1;        // s between balls dropping in
  var TOUCH = 1.5;           // px: this close counts as touching (for telling resting from balancing)
  var TAU = Math.PI * 2;
  var clamp = function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };

  var balls = Array.prototype.map.call(box.querySelectorAll(".play-ball"), function (el) {
    return {
      el: el, face: el.querySelector(".play-face"), name: el.getAttribute("aria-label") || "",
      base: parseFloat(getComputedStyle(el).getPropertyValue("--d")) || 100,
      r: 50, x: -9999, y: -9999, vx: 0, vy: 0,
      a: 0, wa: 0, upT: null,                      // photo angle, its spin, and the upright angle it's rocking back to
      wait: 0, held: false, rest: false, steady: false, restTime: 0, contacts: [],
      d: 0, dv: 0, th: Math.PI / 2, squashT: 0,    // squash and stretch (amount, its speed, axis)
      hover: false, hk: 0, press: false, pk: 0,    // hover and press, eased from 0 to 1
      hidden3d: false, dragged: false, ax: 0, ay: 0, stuck: 0,
      parked: el.hasAttribute("data-parked")      // page not found: waiting off-screen until a click drops it in (lost.js)
    };
  });
  if (!balls.length) return;
  box.__balls = balls;   // balls3d.js draws these

  // A soft contact shadow under each ball, on a layer behind the balls.
  var shadowLayer = document.createElement("div");
  shadowLayer.className = "hb-shadows";
  shadowLayer.setAttribute("aria-hidden", "true");
  box.prepend(shadowLayer);
  balls.forEach(function (b) {
    b.shadow = document.createElement("span");
    b.shadow.className = "play-shadow";
    shadowLayer.appendChild(b.shadow);
  });

  // ---------- The space: two side walls, the ground, and the words ----------
  var W = 0, H = 0, floorY = 0, side = 16, sideR = 16, walls = [];
  var springs = new Map();   // lines of words currently dipping after a ball landed on them
  var pairs = new Map();     // two balls pressing into each other: how fast they met (decides whether they bounce apart)

  // Ball size follows the hero's size. On their own the balls would sit in one row like beads, so they're made bigger
  // than that, to stack into a pile on and beside the words and fill the hero: up to about 1.6 times on phones
  // (blending back by 700 px wide), and 1.45 times on laptops and wider screens (blending in from 760 px).
  // Tablets (about 700 to 1000 px wide) have a tall studio for their width: sized by width alone the balls sat in one
  // row with the top half empty, so there they also grow with the studio's height (up to 1.6 times when it's about as
  // tall as it is wide). Phones (below about 650 px) and laptops (wide, short studios) come out as before.
  // Tablets held upright (and other portrait screens 700 to 1199 px wide): the studio is sized from the width (style.css),
  // so the balls are too: as big as on a squarer tablet, and allowed to fill a studio that's only a little taller than
  // the pile, so there's no tall band of empty grey above it.
  var portraitTablet = matchMedia("(orientation: portrait) and (min-width: 700px) and (max-width: 1199px)");
  // Phones (600 px wide or less): the balls a little smaller (88%), and a wider clear zone round the portrait (36 px
  // instead of 24), so the pile never crowds his photo (was the phone half of ?balls=clear; default since REVIEW-11).
  function ballScale() {
    if (W <= 600) return clamp(baseScale() * 0.88, 0.5, 2.1);
    return baseScale();
  }
  function baseScale() {
    if (portraitTablet.matches) return clamp(Math.min(H / 330, W / 880 * 1.6), 0.5, 2.1);
    var phone = 1 + 0.57 * clamp((700 - W) / 220, 0, 1), wide = 1 + 0.45 * clamp((W - 760) / 440, 0, 1);
    var tall = 1 + 0.6 * clamp((H / W - 0.45) / 0.45, 0, 1) * clamp((W - 640) / 100, 0, 1);
    return clamp(Math.min(H / 450, W / 880 * phone * tall) * wide, 0.5, 2.1);
  }

  function measure() {
    // Measure the words where they end up, even while they're still rising in (the balls start dropping during the rise):
    // each rise is posed at its end for the moment of measuring, then put back exactly where it was, still running.
    // And take off any dip from a ball landing on them.
    var anims = wordsEl.getAnimations ? wordsEl.getAnimations({ subtree: true }) : [], times = anims.map(function (a) { return a.currentTime; });
    anims.forEach(function (a) { try { a.currentTime = a.effect.getComputedTiming().endTime; } catch (e) {} });
    springs.forEach(function (sp, el) { el.style.translate = ""; });
    springs.clear();
    W = box.clientWidth; H = box.clientHeight; keepOut = null;
    floorY = floorEl ? floorEl.offsetTop : H - 1;
    var s = ballScale();
    balls.forEach(function (b) {
      b.r = Math.round(b.base * s) / 2;
      b.el.style.width = b.el.style.height = b.r * 2 + "px";
      b.shadow.style.width = b.r * 2 + "px";
      b.shadow.style.height = Math.round(b.r * 0.42) + "px";
    });
    // The side walls are the studio's own edges: the balls can roll and be thrown right up to the sides of the screen
    // (Ciaran, 29 Nov: "an invisible barrier" stopped them at the text column before).
    side = 0; sideR = 0;
    walls = [];
    addWall({ x: side, y: -4000 }, { x: side, y: floorY });
    addWall({ x: side, y: floorY }, { x: W - sideR, y: floorY }, null, true);
    addWall({ x: W - sideR, y: floorY }, { x: W - sideR, y: -4000 });
    wordWalls();
    anims.forEach(function (a, i) { try { if (times[i] !== null) a.currentTime = times[i]; } catch (e) {} });
  }

  // A wall is a line segment. `el` (optional) is the line of words it belongs to, which dips when hit;
  // `top` marks surfaces something can rest on (used to place the shadows).
  function addWall(P, Q, el, top) {
    if (Math.abs(P.x - Q.x) < 0.5 && Math.abs(P.y - Q.y) < 0.5) return;
    walls.push({ P: P, Q: Q, el: el || null, top: !!top,
      minX: Math.min(P.x, Q.x), maxX: Math.max(P.x, Q.x), minY: Math.min(P.y, Q.y), maxY: Math.max(P.y, Q.y) });
  }

  // Points along a circle from angle a0 to a1 (radians, y pointing down) around (cx, cy).
  function arc(cx, cy, r, a0, a1, n) {
    var pts = [];
    for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * (i / n); pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); }
    return pts;
  }

  // The words are solid, following the real letters: a skyline along the top of each letter (flat tops, steps
  // between tall and short letters, dips into the gaps between words), plus the round photo. The letter shapes
  // come from the font's own measurements (canvas measureText), placed where each character sits on the page.
  var mctx = document.createElement("canvas").getContext("2d");
  function glyphRows(el, base) {
    var rows = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), node;
    while ((node = walker.nextNode())) {
      var cs = getComputedStyle(node.parentElement);
      mctx.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
      var asc = mctx.measureText("Hg").fontBoundingBoxAscent;
      for (var i = 0; i < node.length; i++) {
        var ch = node.data[i];
        if (/\s/.test(ch)) continue;
        var rg = document.createRange(); rg.setStart(node, i); rg.setEnd(node, i + 1);
        var r = rg.getBoundingClientRect();
        if (!r.width) continue;
        var m = mctx.measureText(ch), baseY = r.top + asc;
        var g = { x0: r.left - m.actualBoundingBoxLeft - base.left - PAD, x1: r.left + m.actualBoundingBoxRight - base.left + PAD,
                  top: baseY - m.actualBoundingBoxAscent - base.top - PAD_TOP, bot: baseY + m.actualBoundingBoxDescent - base.top, row: Math.round(r.top) };
        var row = rows[rows.length - 1];
        if (!row || Math.abs(row.key - g.row) > 4) { row = { key: g.row, g: [] }; rows.push(row); }
        row.g.push(g);
      }
    }
    return rows;
  }
  function wordWalls() {
    var base = box.getBoundingClientRect(), rmin = Infinity;
    balls.forEach(function (b) { rmin = Math.min(rmin, b.r); });
    Array.prototype.forEach.call(wordsEl.children, function (el) {
      var img = el.tagName === "IMG" ? el : el.tagName === "PICTURE" ? el.querySelector("img") : null;
      if (img) {
        // The round photo: a whole circle PHOTO_PAD wider than it (its top half is something to rest on), so no ball comes
        // closer than that to his face from any side, including from below beside the name.
        var pr = img.getBoundingClientRect(), cx = pr.left - base.left + pr.width / 2, cy = pr.top - base.top + pr.width / 2, R = pr.width / 2 + (W <= 600 ? 36 : PHOTO_PAD);
        var pts = arc(cx, cy, R, Math.PI, TAU, 14), low = arc(cx, cy, R, 0, Math.PI, 14);
        for (var k = 0; k < pts.length - 1; k++) addWall(pts[k], pts[k + 1], el, true);
        for (k = 0; k < low.length - 1; k++) addWall(low[k], low[k + 1]);
        return;
      }
      glyphRows(el, base).forEach(function (row) {
        var g = row.g, pts = [{ x: g[0].x0, y: g[0].bot }];
        g.forEach(function (c, i) {
          var prev = g[i - 1];
          if (prev && c.x0 - prev.x1 > 10) pts.push({ x: prev.x1, y: prev.bot }, { x: c.x0, y: c.bot });   // a gap between words: dip into it
          pts.push({ x: c.x0, y: c.top, top: true }, { x: c.x1, y: c.top, top: true });   // (the join from the letter before counts as a top too)
        });
        var last = g[g.length - 1];
        if (W - sideR - last.x1 < 2 * rmin + 6) pts.push({ x: W - sideR, y: last.top, top: true });   // too narrow for a ball beside the line: close the gap
        else pts.push({ x: last.x1, y: floorY + 1 });   // the end of each line is a wall down to the ground: nothing rolls in under the words
        for (var j = 0; j < pts.length - 1; j++) {
          var top = !!pts[j + 1].top;
          addWall(pts[j], pts[j + 1], top ? el : null, top);
        }
      });
    });
  }

  // The highest resting surface under a ball (the ground, a letter or the photo): where its shadow goes. It looks
  // under the middle half of the ball, not just its centre, so a ball rocking on the end of a word or resting across a
  // small gap keeps its shadow on the letters; the shadow drops to the ground only once the ball has really left them.
  function surfaceBelow(x, y, r) {
    var best = floorY, h = r * 0.5, bottom = y + r * 0.85;
    for (var i = 0; i < walls.length; i++) {
      var w = walls[i];
      if (!w.top || w.maxX < x - h || w.minX > x + h || w.P.x === w.Q.x) continue;
      var xs = clamp(x, w.minX, w.maxX), sy = w.P.y + (w.Q.y - w.P.y) * ((xs - w.P.x) / (w.Q.x - w.P.x));
      if (sy >= bottom && sy < best) best = sy;
    }
    return best;
  }

  // ---------- Physics ----------
  // A line of words (or the photo) dips a little when a ball lands on it, then springs back (see `springs` above).
  function kick(el, speed) {
    if (still) return;
    var sp = springs.get(el) || { y: 0, v: 0 };
    sp.v += Math.min(150, speed * 0.13);
    springs.set(el, sp);
  }
  function stepSprings(dt) {
    springs.forEach(function (sp, el) {
      sp.v += (-320 * sp.y - 16 * sp.v) * dt; sp.y += sp.v * dt;
      if (Math.abs(sp.y) < 0.05 && Math.abs(sp.v) < 0.5) { el.style.translate = ""; springs.delete(el); }
      else el.style.translate = "0 " + sp.y.toFixed(2) + "px";
    });
  }

  // Squash and stretch: a small spring along an axis. A landing squashes the ball against the surface, a fast
  // ball stretches a little along its path; both settle quickly. Kept small: the balls are meant to look firm.
  function jolt(b, speed, nx, ny) {
    if (still) return;
    b.dv -= Math.min(1.2, speed / 950);
    b.th = Math.atan2(ny, nx);
    b.squashT = 0.12;
  }
  function stepJelly(b) {
    var sp = Math.hypot(b.vx, b.vy), target = b.rest || b.held ? 0 : Math.min(0.03, Math.max(0, sp - 350) / 12000);
    b.squashT = Math.max(0, b.squashT - STEP);
    if (sp > 250 && b.squashT <= 0 && b.d > -0.01) {
      var diff = Math.atan2(b.vy, b.vx) - b.th;
      diff = Math.atan2(Math.sin(2 * diff), Math.cos(2 * diff)) / 2;   // an axis: +-180 degrees is the same
      b.th += diff * Math.min(1, STEP * 14);
    }
    b.dv += (-600 * (b.d - target) - 26 * b.dv) * STEP;
    b.d = clamp(b.d + b.dv * STEP, -SQUASH_MAX, 0.03);
  }

  // Push a ball out of a wall and bounce it. Records what it's touching, to tell resting from balancing.
  function hitWall(b, w, record) {
    if (b.x + b.r < w.minX - 1 || b.x - b.r > w.maxX + 1 || b.y + b.r < w.minY - 1 || b.y - b.r > w.maxY + 1) return;
    var ex = w.Q.x - w.P.x, ey = w.Q.y - w.P.y, len2 = ex * ex + ey * ey;
    var t = len2 ? ((b.x - w.P.x) * ex + (b.y - w.P.y) * ey) / len2 : 0;
    var corner = t <= 0 || t >= 1;
    t = clamp(t, 0, 1);
    var cx = w.P.x + ex * t, cy = w.P.y + ey * t, dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy), min = b.r + 1;
    if (d >= min + TOUCH || d === 0) return;   // within TOUCH px counts as touching, even without overlapping
    var nx = dx / d, ny = dy / d;
    if (d < min) {
      b.x = cx + nx * min; b.y = cy + ny * min;
      var vn = b.vx * nx + b.vy * ny;
      if (vn < 0 && !b.held) {
        if (w.el && ny < -0.5 && vn < -180) kick(w.el, -vn);
        if (w.el && vn < -150 && box.__onHit) box.__onHit(cx, cy, -vn, w.el);   // page not found: the letter that was hit wobbles (lost.js)
        if (vn < -BOUNCE_MIN) jolt(b, -vn, nx, ny);
        var e = vn < -BOUNCE_MIN ? BOUNCE : 0;
        b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
      }
    }
    if (ny < -0.5) { b.rest = true; b.onWall = true; b.snx = nx; b.sny = ny; }   // resting on it: balls3d.js keeps the ball's bottom here
    if (record) b.contacts.push(!corner && ny < -0.9 ? 9 : nx);   // 9 = resting on something flat
  }

  // Two balls that meet push apart like stiff springs, so they can press into each other a little (drawn as a squeeze).
  // Gentle meetings are damped so they settle; harder ones bounce apart. Runs once per step, before the balls move.
  function pressBalls() {
    for (var i = 0; i < balls.length; i++) {
      for (var j = i + 1; j < balls.length; j++) {
        var p = balls[i], q = balls[j], key = i * 64 + j;
        if (p.wait > 0 || q.wait > 0) continue;
        var dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy), o = p.r + q.r + 1 - dist;
        if (o <= 0 || dist === 0) { pairs.delete(key); continue; }
        var nx = dx / dist, ny = dy / dist, rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
        var vin = pairs.get(key);
        if (vin === undefined || (vin > 0 && Math.abs(rel) < 20)) { vin = Math.max(0, -rel); pairs.set(key, vin); }
        var z = vin > BOUNCE_MIN ? 0.22 : 1.1;
        var acc = PRESS_W * PRESS_W * o - 2 * z * PRESS_W * rel;
        if (acc <= 0) continue;   // contacts only ever push
        var pm = p.held ? 0 : 1, qm = q.held ? 0 : 1, total = pm + qm || 1, dv = acc * STEP / total;
        if (pm) { p.vx -= nx * dv; p.vy -= ny * dv; }
        if (qm) { q.vx += nx * dv; q.vy += ny * dv; }
      }
    }
  }

  // The hard limit: two balls never press in further than fully squeezed (and never pass through each other).
  function collideBalls(record) {
    for (var i = 0; i < balls.length; i++) {
      for (var j = i + 1; j < balls.length; j++) {
        var p = balls[i], q = balls[j];
        if (p.wait > 0 || q.wait > 0) continue;
        var dx = q.x - p.x, dy = q.y - p.y, dist = Math.hypot(dx, dy), min = p.r + q.r + 1;
        if (dist === 0 || dist >= min + TOUCH) continue;
        var nx = dx / dist, ny = dy / dist, limit = min - PRESS_MAX * (p.r + q.r);
        if (dist < limit) {
          var overlap = limit - dist, pm = p.held ? 0 : 1, qm = q.held ? 0 : 1, total = pm + qm || 1;
          p.x -= nx * overlap * (pm / total); p.y -= ny * overlap * (pm / total);
          q.x += nx * overlap * (qm / total); q.y += ny * overlap * (qm / total);
          var rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
          if (rel < 0) {
            var e = (pairs.get(i * 64 + j) || 0) > BOUNCE_MIN ? 0.3 : 0, k = -(1 + e) * rel / total;
            if (pm) { p.vx -= k * nx; p.vy -= k * ny; }
            if (qm) { q.vx += k * nx; q.vy += k * ny; }
          }
        }
        if (ny > 0.5) p.rest = true;    // p sits on q
        if (ny < -0.5) q.rest = true;   // q sits on p
        if (record) { p.contacts.push(-nx); q.contacts.push(nx); }   // touching another ball is never "flat"
      }
    }
  }

  function step() {
    var i, b;
    for (i = 0; i < balls.length; i++) {
      b = balls[i];
      b.rest = false; b.onWall = false; b.contacts.length = 0;
      if (b.wait > 0) { b.wait -= STEP; if (b.wait <= 0 && ready) mark("hero:first-drop"); continue; }
      if (b.held) continue;
      b.vy += GRAVITY * STEP;
      b.vx *= AIR; b.vy *= AIR;
    }
    pressBalls();
    for (i = 0; i < balls.length; i++) {
      b = balls[i];
      if (b.wait > 0 || b.held) continue;
      b.x += b.vx * STEP; b.y += b.vy * STEP;
    }
    for (var n = 0; n < SOLVER; n++) {
      var last = n === SOLVER - 1;
      collideBalls(last);
      for (i = 0; i < balls.length; i++) {
        b = balls[i];
        if (b.wait > 0) continue;
        for (var k = 0; k < walls.length; k++) hitWall(b, walls[k], last);
      }
    }
    for (i = 0; i < balls.length; i++) { escaped(balls[i]); afterStep(balls[i]); }
  }

  // A ball squeezed out of the studio (through the floor or a side, e.g. pressed by a finger into the pile)
  // comes back: it reappears above the pile and falls in again.
  function escaped(b) {
    if (b.wait > 0 || b.held || b.parked) return;
    var out = b.y > floorY + b.r * 0.5 || b.x < side - b.r || b.x > W - sideR + b.r || b.y < -3000 || b.x !== b.x || b.y !== b.y;
    if (!out) return;
    b.x = side + b.r + 2 + Math.random() * Math.max(0, W - side - sideR - 2 * b.r - 4);
    b.y = -b.r - 12; b.vx = 0; b.vy = 0; b.d = b.dv = 0; b.wa = 0; b.upT = null;
    b.restTime = 0; b.stuck = 0; b.landed = true;   // no landing name the second time
  }

  function afterStep(b) {
    if (b.wait > 0 || b.held) { b.restTime = 0; b.upT = null; return; }
    // Landed: on the ground, a letter or the photo, or come to a near stop on another ball (not a bump in mid-air).
    if (b.rest && !b.landed && (b.onWall || Math.hypot(b.vx, b.vy) < 80)) {
      b.landed = true;
      if (namesOnLand && ready && !still) landName(b);
      if (ready) { mark("hero:first-land"); releaseWords(); }   // the first ball has landed: the lines under the name rise in
    }
    if (b.rest) { if (Math.abs(b.vy) < 25) b.vy = 0; b.vx *= GRIP; }
    var speed = Math.hypot(b.vx, b.vy);
    // Steady = resting on something flat, or cradled between contacts on both sides.
    var flat = false, lo = 0, hi = 0;
    for (var i = 0; i < b.contacts.length; i++) {
      var c = b.contacts[i];
      if (c === 9) flat = true; else { if (c < lo) lo = c; if (c > hi) hi = c; }
    }
    b.steady = b.rest && (flat || (lo < -0.12 && hi > 0.12));
    // Balanced on a single point (the dot of an i, the top of another ball): ease it off, the way it would roll.
    if (b.rest && !b.steady && speed < 40) b.vx += (lo + hi < 0 ? -1 : 1) * 600 * STEP;
    // Roly-poly: when resting and slow, the photo rocks back upright (in place). Otherwise the ball simply rolls.
    if (b.rest && speed < 60 && UPRIGHT > 0) {
      if (b.upT === null) b.upT = Math.round(b.a / TAU) * TAU;   // the target stays fixed once chosen
      b.wa += (-UPRIGHT * (b.a - b.upT) - UPRIGHT_DAMP * b.wa) * STEP;
      b.a += b.wa * STEP;
    } else {
      b.upT = null; b.wa = b.vx / b.r; b.a += b.wa * STEP;
    }
    var upright = UPRIGHT <= 0 || (b.upT !== null && Math.abs(b.a - b.upT) < 0.02 && Math.abs(b.wa) < 0.05);
    if (!still) stepJelly(b);
    // Safety net: a ball that hasn't really moved for a second is at rest, whatever it's wedged against.
    if (Math.hypot(b.x - b.ax, b.y - b.ay) > 0.5) { b.ax = b.x; b.ay = b.y; b.stuck = 0; } else b.stuck += STEP;
    if ((speed < REST_SPEED && b.steady && upright && Math.abs(b.d) < 0.002) || b.stuck > 1) b.restTime += STEP;
    else b.restTime = 0;
  }

  function settled() {
    for (var i = 0; i < balls.length; i++) {
      var b = balls[i];
      if (b.parked) continue;
      if (b.held || b.wait > 0 || b.restTime < REST_TIME) return false;
    }
    return true;
  }

  // ---------- Placement ----------
  // Each ball starts above its own column, left to right in project order, and drops straight down. The columns and
  // the timing are uneven (a fixed pattern, not random: the same screen size always gives the same arrangement), and
  // the last ball drops onto the one before it, which sits against the right wall, so the pile looks dropped, not placed.
  function spawn() {
    balls.forEach(function (b) { if (b.parked) { b.x = W / 2; b.y = -9999; b.vx = b.vy = 0; b.wait = Infinity; } });
    var active = balls.filter(function (b) { return !b.parked; });
    var n = active.length, rmax = 0;
    pairs.clear();
    active.forEach(function (b) { rmax = Math.max(rmax, b.r); });
    var JIT = [0.22, -0.3, 0.34, -0.12, 0.08, -0.26, 0.3, -0.1, 0.16, -0.2], GAPS = [0, 0.13, 0.07, 0.15, 0.1, 0.12, 0.08, 0.14, 0.09, 0.11];
    var pile = n >= 4, cols = pile ? n - 1 : n;   // with four or more balls, the last one drops onto its neighbour
    var x0 = W < 700 ? W * 0.2 : W * 0.14, x1 = W - sideR - rmax - Math.max(12, W * 0.03), step = cols > 1 ? (x1 - x0) / (cols - 1) : 0;
    var t = 0.05, nameEl = n === 1 && wordsEl.querySelector(".hb-name"), nameBox = nameEl && nameEl.getBoundingClientRect(), boxLeft = box.getBoundingClientRect().left;
    active.forEach(function (b, i) {
      var x;
      if (pile && i === n - 1) { var nb = active[n - 2]; x = nb.x + nb.r * 0.3; }    // just right of its neighbour's top: rolls into the corner
      else if (pile && i === n - 2) x = W - sideR - b.r - 2;                          // against the right wall
      else if (n === 1 && nameBox) x = nameBox.left - boxLeft + nameBox.width * 0.66;   // a single ball (page not found) lands on the headline
      else x = (cols > 1 ? x0 + step * i : (x0 + x1) / 2) + (i ? step * JIT[i % JIT.length] : 0);
      b.x = clamp(x, side + b.r + 2, W - sideR - b.r - 2); b.y = -b.r - 12;
      b.vx = b.vy = 0; b.a = b.wa = 0; b.upT = null; b.d = b.dv = 0;
      t += i ? DROP_GAP * 0.4 + GAPS[i % GAPS.length] : 0;
      b.wait = t; b.restTime = 0; b.held = false; b.landed = false;
    });
  }
  // Run the physics ahead without drawing, until everything is at rest (used when the drop isn't shown).
  function settleNow() {
    balls.forEach(function (b) { b.landed = true; });   // no landing names when the drop isn't shown
    for (var i = 0; i < 12 / STEP && !settled(); i++) step();
    balls.forEach(function (b) { b.d = b.dv = 0; });
    springs.forEach(function (sp, el) { el.style.translate = ""; });
    springs.clear();
  }

  // ---------- Drawing (the DOM parts: the links, the flat faces, the shadows) ----------
  var flat3d = null;   // whether the flat shadows are the ones showing (checked once per frame)
  function drawBall(b) {
    b.el.style.transform = "translate3d(" + (b.x - b.r).toFixed(2) + "px," + (b.y - b.r).toFixed(2) + "px,0)";
    var up = Math.round(b.a / TAU) * TAU, shown = b.a + (up - b.a) * b.hk;
    // (Opening a project: the flat photo shows upright, exactly where the 3D ball is drawn, lifted if it's hovered.)
    // (With the exact 3D copy, its angle and press are already in the picture: it stays exactly where the ball was drawn.)
    if (b.el.classList.contains("is-snap")) b.face.style.transform = (b.snapHop ? "translateY(" + (-b.snapHop).toFixed(2) + "px)" : "") +
      (b.pk > 0.001 ? " scale(" + (1 - 0.03 * b.pk).toFixed(4) + ")" : "");   // the copy is full size; the press's give is added here
    else b.face.style.transform = (b.el.classList.contains("is-opening") ? (b.hop ? "translateY(" + (-b.hop).toFixed(2) + "px)" : "") : "rotate(" + shown.toFixed(4) + "rad)") +
      (b.pk > 0.001 || b.grow < 1 ? " scale(" + ((1 - 0.03 * b.pk) * (b.grow < 1 ? b.grow : 1)).toFixed(4) + ")" : "");
    // The shadow sits on whatever is below; it shrinks and fades as the ball rises, and a little on hover (as if lifted).
    var surf = surfaceBelow(b.x, b.y, b.r);
    var gap = Math.max(0, surf - (b.y + b.r)), k = Math.max(0, 1 - gap / 420);
    b.surf = surf; b.gap = gap; b.onLetters = surf < floorY - 0.5;   // balls3d.js draws its shadows here
    if (flat3d === null) flat3d = !hero.hasAttribute("data-3d");
    if (!flat3d && !b.hidden3d) return;   // the 3D drawing draws its own shadows (the flat ones are hidden): skip the style writes
    var sc = (0.55 + 0.45 * k) * (1 - 0.12 * b.hk);
    b.shadow.style.transform = "translate3d(" + (b.x - b.r).toFixed(2) + "px," + (surf - b.r * 0.12).toFixed(2) + "px,0) scale(" + sc.toFixed(3) + ")";
    b.shadow.style.opacity = b.hidden3d ? "0" : (k * k * (1 - 0.3 * b.hk)).toFixed(3);
  }

  // Hover and press ease in and out (no overshoot); with reduced motion they switch instantly.
  function easeUI(dt) {
    var moving = false, kh = still ? 1 : 1 - Math.exp(-dt * 12), kp = still ? 1 : 1 - Math.exp(-dt * 25);
    balls.forEach(function (b) {
      var th = b.hover ? 1 : 0, tp = b.press ? 1 : 0;
      b.hk += (th - b.hk) * kh; b.pk += (tp - b.pk) * kp;
      if (Math.abs(th - b.hk) < 0.002) b.hk = th; else moving = true;
      if (Math.abs(tp - b.pk) < 0.002) b.pk = tp; else moving = true;
      if (b.grow < 1) { b.grow += (1 - b.grow) * (1 - Math.exp(-dt * 20)); if (b.grow > 0.997) b.grow = 1; else moving = true; }
    });
    return moving;
  }

  // ---------- The loop: runs only while something is moving and the hero is on screen ----------
  var ready = false, running = false, visible = true, last = 0, acc = 0, drag = null;
  var mouse = { cx: -1e4, cy: -1e4, t: -1e9 }, settledOnce = false;
  // Timing marks for the arrival (performance.getEntriesByType("mark")); each is recorded once, the first time it happens.
  var marked = {};
  function mark(name, again) { if ((marked[name] && !again) || !performance.mark) return; marked[name] = true; try { performance.mark(name); } catch (e) {} }
  // A hovered ball that has rolled or bounced out from under a resting mouse stops being hovered (the browser only
  // notices on the next mouse move).
  function unhoverLeft() {
    var r = null;
    for (var i = 0; i < balls.length; i++) {
      var b = balls[i];
      if (!b.hover || b.hoverBy !== "mouse" || (drag && drag.b === b)) continue;
      r = r || box.getBoundingClientRect();
      if (Math.hypot(mouse.cx - r.left - b.x, mouse.cy - r.top - b.y) > b.r + 2) { b.hover = false; hideName(b); }
    }
  }
  function frame(t) {
    if (!running) return;
    // dt drives the physics and is capped, so after a stall the balls don't leap; eases (hover, press, a ball growing in,
    // the 3D tilt and squeeze) follow the real time that has passed, so on a slow device they still finish on time.
    var real = clamp((t - last) / 1000, 0, 1), dt = Math.min(real, 0.1); last = t;
    var physics = !settled();
    if (physics) {
      acc += dt;
      for (var n = 0; acc >= STEP && n < 120; n++) { step(); acc -= STEP; }
      if (acc >= STEP) acc = 0;   // fell far behind (e.g. a hidden tab): skip ahead rather than fast-forward
    } else acc = 0;
    if (physics) unhoverLeft();
    var easing = easeUI(real);
    if (springs.size) stepSprings(Math.min(dt, 1 / 30));
    flat3d = null; balls.forEach(drawBall);
    placeName();
    balls.forEach(function (b) { if (b.tag) placeTag(b); });
    var more3d = typeof box.__draw3d === "function" ? box.__draw3d(real) : false;
    // The first time everything comes to rest, say so: the first project row below draws its line in then (base.njk).
    if (!physics && !settledOnce) { settledOnce = true; releaseWords(); hero.dispatchEvent(new CustomEvent("studio:settled", { bubbles: true })); }
    if (physics || easing || springs.size || more3d || drag) requestAnimationFrame(frame);
    else running = false;
  }
  function wake() {
    if (!ready || !visible || running) return;
    running = true; last = performance.now();
    requestAnimationFrame(frame);
  }
  box.__wake = wake;
  // For lost.js (page not found): re-measure the words after a letter has been knocked askew, and drop a waiting ball in.
  box.__remeasure = function () { if (!ready) return; measure(); wake(); };
  // A dropped ball appears where you clicked (whole, never under the header or inside the words), grows in over
  // about 0.15 s, and falls from there.
  box.__drop = function (x, y) {
    var b = balls.filter(function (o) { return o.parked; })[0];
    if (!b || !ready) return null;
    var wordsTop = wordsEl.getBoundingClientRect().top - box.getBoundingClientRect().top;
    b.parked = false; b.wait = 0; b.landed = false; b.restTime = 0; b.upT = null; b.d = b.dv = 0;
    b.x = clamp(x, side + b.r + 2, W - sideR - b.r - 2);
    b.y = Math.max(b.r + 6, Math.min(y === undefined ? 0 : y, wordsTop - b.r - 8));
    b.vx = (Math.random() - 0.5) * 60; b.vy = 0; b.grow = still ? 1 : 0.35;
    b.a = (Math.random() - 0.5) * 0.6;
    b.el.removeAttribute("data-parked"); b.el.removeAttribute("tabindex"); b.el.parentNode.removeAttribute("aria-hidden");
    if (still) settleNow();
    balls.forEach(drawBall);
    wake();
    return b;
  };
  box.__hop = function () {   // every ball resting on something gives a little jump
    if (still || !ready) return;
    balls.forEach(function (b) { if (!b.parked && !b.held && b.rest) { b.vy = -260 - Math.random() * 160; b.vx += (Math.random() - 0.5) * 120; b.restTime = 0; } });
    wake();
  };
  new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting;
    if (visible) wake(); else running = false;
  }).observe(hero);

  // ---------- The project name, floating just above the ball ----------
  // Only ever one name on screen for a ball: this label (hover, keyboard or press), or on touch screens its landing
  // name (below), never both. (Ciaran saw "double text" on the Bloom Lamp ball as it fell, 28 Nov.)
  var named = null, hintW = 0, hintH = 0;
  // The headline, the lines under it and the photo, in the hero's coordinates: names never sit on top of them.
  function wordBoxes() {
    if (!keepOut) {
      var base = hero.getBoundingClientRect();
      keepOut = Array.prototype.map.call(wordsEl.children, function (el) {
        var r = el.getBoundingClientRect();
        return { l: r.left - base.left - 6, r: r.right - base.left + 6, t: r.top - base.top - 6, b: r.bottom - base.top + 6 };
      });
    }
    return keepOut;
  }
  function onWords(x, y, w, h) {
    var ks = wordBoxes();
    for (var i = 0; i < ks.length; i++) { var k = ks[i]; if (x < k.r && x + w > k.l && y < k.b && y + h > k.t) return k; }
    return null;
  }
  function placeName() {
    if (!hint || !named) return;
    var b = named, w = hintW, h = hintH, edge = 12;   // (measured once per name, not every frame)
    var x = clamp(b.x - w / 2, edge, W - w - edge);              // centred over the ball, but never off the sides
    var y = b.y - b.r * (1 - 0.03 * b.pk) - 10 - 6 * b.hk - h;   // rises a touch as the hover eases in
    if (y < edge) y = b.y + b.r + 10;                             // no room above (ball near the top): show it below
    // Never across the words: slide it sideways just clear of them (toward the ball's side), else put it above them.
    var k = onWords(x, y, w, h);
    if (k) {
      var nx = b.x > (k.l + k.r) / 2 ? k.r : k.l - w;
      if (nx >= edge && nx <= W - w - edge && Math.abs(nx + w / 2 - b.x) < b.r + w / 2 && !onWords(nx, y, w, h)) x = nx;
      else y = Math.max(edge, Math.min(y, k.t - h));
    }
    hint.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
  }
  // The studio takes on a faint tint of the named project's colour (style.css, "data-tint"); not for a finger on a
  // phone, where a press is usually the start of a scroll.
  // (Home only: the page-not-found studio stays as it is.)
  var tints = !hero.classList.contains("hb-404");
  function tintFor(b) { var m = /\/projects\/([^/]+)/.exec(b.el.getAttribute("href") || ""); return m ? m[1] : ""; }
  function showName(b, noTint) {
    if (!hint) return;
    balls.forEach(function (o) { if (o.tag) { o.tag.remove(); o.tag = null; } });   // a landing name gives way at once
    var fresh = named !== b;
    named = b; hint.textContent = b.name; hintW = hint.offsetWidth; hintH = hint.offsetHeight;
    if (fresh) hint.style.transition = "none";   // jump straight to the new ball, then fade in
    placeName();
    void hint.offsetWidth; hint.style.transition = "";
    hint.classList.add("is-name");
    if (noTint || !tints) document.documentElement.removeAttribute("data-tint");
    else document.documentElement.setAttribute("data-tint", tintFor(b));
  }
  function hideName(b) {
    clearTimeout(b.preTimer); clearTimeout(b.snapTimer);
    if (!hint || named !== b) return;
    named = null; hint.classList.remove("is-name");
    document.documentElement.removeAttribute("data-tint");
  }
  // The landing names (touch screens): a copy of the name label for each ball, shown for about 1.2 s right above the ball,
  // following it. It only shows where it's clear: never over the headline, the line under it, the photo, another ball
  // or another name (so in a pile, the balls underneath stay unnamed rather than cluttered).
  var NAME_TIME = 1200, keepOut = null;
  function landName(b) {
    if (!hint || b.tag || named) return;   // (while a name is showing for a press, no landing names join it)
    try { sessionStorage.setItem("studioNamed", "1"); } catch (e) {}
    wordBoxes();
    var tag = hint.cloneNode(false);
    tag.classList.remove("is-name"); tag.removeAttribute("style");   // a fresh label: hidden until it fades in below
    tag.textContent = b.name; tag.removeAttribute("id");
    hero.appendChild(tag); b.tag = tag; b.tagMode = undefined;
    placeTag(b);
    requestAnimationFrame(function () { tag.classList.add("is-name"); });
    setTimeout(function () { tag.classList.remove("is-name"); }, NAME_TIME);
    setTimeout(function () { tag.remove(); if (b.tag === tag) b.tag = null; }, NAME_TIME + 300);
  }
  // Places a landing name above its ball. First choice: right above it, in the clear. On a phone the pile is cramped
  // and that spot is often taken, so next: in the clear band above the whole pile, straight up from the ball (a row
  // higher if a name is already there). Last: right above the ball even if it crosses another ball's photo (the grey
  // outline keeps it readable). Never over the headline, the lines under it, the photo or another name. Once a name
  // has found a kind of spot it keeps it while that stays clear, so it doesn't jump about as the pile settles.
  function placeTag(b) {
    var tag = b.tag, w = tag.offsetWidth, h = tag.offsetHeight, edge = 8, i;
    var x = clamp(b.x - w / 2, edge, W - w - edge);
    function clear(y, overBalls) {
      if (y < edge) return false;
      for (i = 0; i < keepOut.length; i++) {
        var k = keepOut[i];
        if (x < k.r && x + w > k.l && y < k.b && y + h > k.t) return false;
      }
      for (i = 0; i < balls.length; i++) {
        var o = balls[i];
        if (o === b || o.parked) continue;
        var nx = clamp(o.x, x, x + w), ny = clamp(o.y, y, y + h);   // nearest point of the name to that ball's centre
        if (!overBalls && Math.hypot(o.x - nx, o.y - ny) < o.r + 4) return false;
        if (o.tag && o.tag !== tag && o.tag.style.visibility !== "hidden" && o.tagBox &&
            x < o.tagBox.r && x + w > o.tagBox.l && y < o.tagBox.b && y + h > o.tagBox.t) return false;
      }
      return true;
    }
    var above = b.y - b.r - 10 - h, top = Infinity;
    balls.forEach(function (o) { if (!o.parked && o.y > -o.r) top = Math.min(top, o.y - o.r); });
    var spots = [[0, above]];
    for (var row = 0, y0 = top - 10 - h; row < 3; row++, y0 -= h + 6) spots.push([1, y0]);
    spots.push([2, Math.max(edge, above)]);
    if (b.tagMode !== undefined) spots.sort(function (p, q) { return (q[0] === b.tagMode) - (p[0] === b.tagMode); });
    var y = above, ok = false;
    for (var n = 0; n < spots.length && !ok; n++) if (clear(spots[n][1], spots[n][0] === 2)) { ok = true; y = spots[n][1]; b.tagMode = spots[n][0]; }
    b.tagBox = ok ? { l: x - 6, r: x + w + 6, t: y - 4, b: y + h + 4 } : null;
    tag.style.visibility = ok ? "" : "hidden";
    tag.style.transform = "translate3d(" + x.toFixed(1) + "px," + Math.max(edge, y).toFixed(1) + "px,0)";
    return ok;
  }

  // ---------- Opening a project ----------
  // The ball becomes the page transition's shared element: the browser grows it, from a circle, straight into the
  // project page's top photo (about 450 ms, style.css). To keep that one smooth move:
  //  - the picture handed over is an exact copy of the 3D ball as drawn (balls3d.js), so nothing changes at the click;
  //  - the ball's shadow stays behind and fades with the page, as if the ball lifts off;
  //  - the project's top photo is fetched while the pointer is on the ball (and the page itself, by the speculation
  //    rules in home.njk), so the photo is there as soon as the new page appears.
  // Browsers without page transitions simply open the page.
  var opening = false, warmed = {};
  function warm(b) {
    var url = b.el.href;
    if (warmed[url]) return warmed[url];
    var pic = document.querySelector('.row-photo[data-vt="' + b.el.getAttribute("data-vt") + '"] picture');
    if (!pic) return (warmed[url] = Promise.resolve());
    var src = pic.querySelector("img"), ar = (+src.getAttribute("width") || 1) / (+src.getAttribute("height") || 1);
    var sizes = ar < 1.2 ? "(min-width: 900px) 50vw, 100vw" : "100vw";   // as project.njk sizes a tall or a wide top photo
    // The same picture the project page shows, at the same size (so the browser picks the same file), loaded off-page.
    var p = document.createElement("picture"), img = document.createElement("img");
    pic.querySelectorAll("source").forEach(function (s) { var c = s.cloneNode(false); c.setAttribute("sizes", sizes); p.appendChild(c); });
    p.appendChild(img);
    img.sizes = sizes; img.srcset = src.getAttribute("srcset") || ""; img.src = src.getAttribute("src");
    return (warmed[url] = (img.decode ? img.decode() : Promise.resolve()).catch(function () {}));
  }
  // Start fetching a project page as soon as the pointer rests on its ball or row (Chrome's speculation rules), so
  // the page, and with it the transition, starts without a wait. Other browsers ignore this.
  if (HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
    var rules = document.createElement("script");
    rules.type = "speculationrules";
    rules.textContent = JSON.stringify({ prefetch: [{ where: { href_matches: "/projects/*" }, eagerness: "moderate" }] });
    document.head.appendChild(rules);
  }
  // A mouse resting on a ball is usually about to click it: make the copy of the 3D ball then, in a quiet moment while
  // it's hovered (not on the press, so the press itself shows at once, and not at the click). The key says whether the
  // ball is still drawn exactly the same at the click; if not, the click makes a fresh copy (a few ms).
  function snapKey(b) { return [b.x.toFixed(1), b.y.toFixed(1), b.a.toFixed(3), b.hk.toFixed(2), (b.hop || 0).toFixed(1), b.r].join(" "); }
  // Waits (a few tries, 120 ms apart) until the hovered ball has stopped easing, then makes its copy in a quiet moment.
  function snapSoon(b, tries) {
    if (!b.hover || drag || opening) return;
    var easing = b.hk < 1 || Math.hypot(b.vx, b.vy) > 1;
    if (easing) { if (tries > 0) b.snapTimer = setTimeout(function () { snapSoon(b, tries - 1); }, 120); return; }
    (window.requestIdleCallback || setTimeout)(function () { if (b.hover && !drag && !opening) preSnap(b); }, { timeout: 200 });
  }
  function preSnap(b) {
    b.snapPre = null;
    if (still || !hero.hasAttribute("data-3d") || !box.__snap3d || !b.rest || Math.hypot(b.vx, b.vy) > 1 || (b.hk > 0 && b.hk < 1)) return;
    var c = box.__snap3d(b);
    if (c) b.snapPre = { c: c, key: snapKey(b) };
  }
  // Prerender: a mouse resting on a ball for 150 ms, or pressing it, has the browser build that project's page in the
  // background (Chrome's speculation rules), so the click shows it, and the glide into its top photo starts, at once.
  // One at a time: always the ball the mouse is on now. (It used to stop after two per visit, so after brushing past two
  // other balls, the one you then clicked wasn't prerendered: likely why the click still felt slow, 29 Nov.) Taking
  // the previous rule out lets Chrome drop that page. Not with Data Saver or a slow connection, and not for a finger
  // (a tap is over in a moment, and a touch is often the start of a scroll). The page itself waits until it's really
  // shown before playing clips or loading its 3D (base.njk, whenShown). Browsers without speculation rules simply open
  // the page as before.
  var prerenderRule = null, prerenderUrl = "";
  var canPrerender = !!(HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules"));
  function prerender(b) {
    var url = b.el.href, c = navigator.connection;
    if (!canPrerender || url === prerenderUrl) return;
    if (c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ""))) return;
    if (prerenderRule) prerenderRule.remove();
    prerenderUrl = url;
    prerenderRule = document.createElement("script");
    prerenderRule.type = "speculationrules";
    prerenderRule.textContent = JSON.stringify({ prerender: [{ source: "list", urls: [url] }] });
    document.head.appendChild(prerenderRule);
  }
  function openProject(b) {
    if (opening) return;
    opening = true;
    mark("ball:open", true);
    var url = b.el.href, vt = b.el.getAttribute("data-vt");
    if (still || !vt || !("startViewTransition" in document)) { location.href = url; return; }
    b.opening = true; b.hidden3d = true;
    // The copy made when the button went down, if the ball hasn't moved since (so the click itself does no 3D work).
    var snap = b.snapPre && b.snapPre.key === snapKey(b) ? b.snapPre.c : null;
    if (!snap) snap = hero.hasAttribute("data-3d") && box.__snap3d ? box.__snap3d(b) : null;
    b.snapPre = null;
    if (snap) {
      snap.className = "play-snap";
      snap.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
      b.face.appendChild(snap); b.snapHop = b.hop || 0; b.el.classList.add("is-snap");
      // the photo underneath steps aside, and nothing pale shows round the copy's soft edge
      b.face.style.background = "none"; var ph = b.face.firstElementChild; if (ph && ph !== snap) ph.style.visibility = "hidden";
    }
    b.el.classList.add("is-opening");   // without the 3D copy: this ball's flat photo, upright, in place of the 3D ball
    b.face.style.viewTransitionName = vt;
    // Tell the project page to morph from a circle: which page, and when (base.njk ignores a note that's stale or for another page).
    // (Also in localStorage: a page that was prerendered in the background reads it there too, base.njk.)
    var note = "ball " + new URL(url, location.href).pathname + " " + Date.now();
    try { sessionStorage.setItem("vtFrom", note); } catch (e) {}
    try { localStorage.setItem("vtFrom", note); } catch (e) {}
    drawBall(b);
    wake();
    // Go straight away: the copy above is already in place for the browser's snapshot, and the top photo has been on
    // its way since the hover or the press (warm), so the new page finds it ready. (Waiting here only added lag.)
    warm(b);
    mark("ball:navigate", true);
    location.href = url;
  }
  // Coming back with the Back button (the page is restored as it was): put the ball back.
  addEventListener("pageshow", function (e) {
    try { sessionStorage.removeItem("vtFrom"); localStorage.removeItem("vtFrom"); } catch (x) {}   // a leftover note from a ball click that didn't open its page
    if (!e.persisted) return;
    opening = false;
    balls.forEach(function (b) {
      b.el.classList.remove("is-opening", "is-snap"); b.hidden3d = false; b.opening = false; b.face.style.viewTransitionName = "";
      var snap = b.face.querySelector(".play-snap");
      if (snap) { snap.remove(); b.face.style.background = ""; if (b.face.firstElementChild) b.face.firstElementChild.style.visibility = ""; }
      b.hover = false; b.press = false;
    });
    if (hint) hint.classList.remove("is-name");
    named = null; document.documentElement.removeAttribute("data-tint");
    wake();
  });

  // ---------- Input ----------
  balls.forEach(function (b) {
    var el = b.el;
    el.addEventListener("dragstart", function (e) { e.preventDefault(); });
    // Hover needs the mouse itself to move onto the ball: a ball that falls or rolls under a resting cursor isn't
    // named (and loses its hover once it has moved out from under it, see unhoverLeft).
    function hoverOn(e) {
      if (e.pointerType !== "mouse" || b.hover || (drag && drag.b !== b) || performance.now() - mouse.t > 120) return;
      b.hover = true; b.hoverBy = "mouse"; showName(b); wake(); warm(b);
      clearTimeout(b.preTimer); b.preTimer = setTimeout(function () { if (b.hover) prerender(b); }, 150);
      clearTimeout(b.snapTimer); b.snapTimer = setTimeout(function () { snapSoon(b, 12); }, 450);   // once the hover's upright turn has finished
    }
    el.addEventListener("pointerenter", hoverOn);
    el.addEventListener("pointermove", hoverOn);
    el.addEventListener("pointerleave", function (e) {
      if (e.pointerType !== "mouse") return;
      b.hover = false;
      if (!drag || drag.b !== b) hideName(b);
      wake();
    });
    el.addEventListener("focus", function () { warm(b); if (el.matches(":focus-visible")) { b.hover = true; b.hoverBy = "key"; showName(b); wake(); } });
    el.addEventListener("blur", function () { b.hover = false; hideName(b); wake(); });

    el.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || !ready) return;
      warm(b);
      if (e.pointerType !== "touch") prerender(b);
      var r = box.getBoundingClientRect();
      drag = { b: b, id: e.pointerId, type: e.pointerType, sx: e.clientX, sy: e.clientY,
               ox: e.clientX - r.left - b.x, oy: e.clientY - r.top - b.y, moved: false, samples: [] };
      b.press = true;
      mark("ball:press", true);
      if (e.pointerType === "touch") showName(b, true);    // phones: name the project while it's pressed
      else el.setPointerCapture(e.pointerId);              // touch waits: the gesture might be a scroll
      wake();
    });
    el.addEventListener("pointermove", function (e) {
      if (!drag || drag.b !== b || drag.id !== e.pointerId) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 10 || still) return;                        // a small wobble is still a click
        if (drag.type === "touch" && Math.abs(dy) > Math.abs(dx)) return;    // up or down: the page scrolls
        drag.moved = true; b.held = true; b.press = false; b.vx = b.vy = 0; b.restTime = 0;
        el.classList.add("is-held");
        if (drag.type === "touch") { try { el.setPointerCapture(e.pointerId); } catch (x) {} }
      }
      var r = box.getBoundingClientRect();
      b.x = clamp(e.clientX - r.left - drag.ox, side + b.r + 2, W - sideR - b.r - 2);
      b.y = clamp(e.clientY - r.top - drag.oy, -b.r * 2, floorY - b.r - 1);
      var now = performance.now();
      drag.samples.push({ t: now, x: b.x, y: b.y });
      while (drag.samples.length > 2 && now - drag.samples[0].t > 100) drag.samples.shift();
      wake();
    });
    function release(cancelled) {
      if (!drag || drag.b !== b) return;
      b.press = false;
      if (drag.moved) {
        b.held = false; el.classList.remove("is-held");
        var s = drag.samples, vx = 0, vy = 0, now = performance.now();
        // The throw: the pointer's speed over its last ~80 ms; no throw if it had stopped before letting go.
        if (!cancelled && s.length > 1 && now - s[s.length - 1].t < 80) {
          var a0 = s[0], a1 = s[s.length - 1], dt = Math.max(0.016, (a1.t - a0.t) / 1000);
          vx = (a1.x - a0.x) / dt; vy = (a1.y - a0.y) / dt;
        }
        b.vx = clamp(vx, -2500, 2500); b.vy = clamp(vy, -2500, 2500);
        b.dragged = true;   // so the click that follows doesn't open the project
      }
      if (drag.type === "touch" || !b.hover) hideName(b);
      drag = null;
      wake();
    }
    el.addEventListener("pointerup", function () { release(false); });
    el.addEventListener("pointercancel", function () { release(true); });
    el.addEventListener("click", function (e) {
      e.preventDefault();
      if (b.dragged) { b.dragged = false; return; }
      openProject(b);
    });
  });

  // Where the mouse is (page coordinates) and when it last moved: hover follows the mouse, not the balls (above).
  hero.addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse") { mouse.cx = e.clientX; mouse.cy = e.clientY; mouse.t = performance.now(); }
  }, true);
  hero.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") mouse.cx = mouse.cy = -1e4; });

  // A quick mouse swipe through a ball gives it a gentle nudge and a little hop; a slow or still cursor does nothing.
  var lastMove = null;
  hero.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse" || drag || still || !ready) { lastMove = null; return; }
    var now = performance.now(), r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (lastMove) {
      var dt = Math.max(0.008, (now - lastMove.t) / 1000), mvx = (x - lastMove.x) / dt, mvy = (y - lastMove.y) / dt, sp = Math.hypot(mvx, mvy);
      if (sp > 700) balls.forEach(function (b) {
        var dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
        if (d < b.r + 4 && d > 0) {
          var k = Math.min(1, (sp - 700) / 1500);
          b.vx += (mvx * 0.12 + (dx / d) * 60) * k;
          b.vy += (Math.min(0, mvy) * 0.12 - 90) * k;
          b.restTime = 0; wake();
        }
      });
    }
    lastMove = { t: now, x: x, y: y };
  });
  hero.addEventListener("pointerleave", function () { lastMove = null; });

  // ---------- Resizing ----------
  // When the hero or the words change size (a resized window, a rotated phone), measure again and re-settle the
  // balls straight into their resting places (no new drop).
  var sizeKey = "", resizeTimer = 0;
  function currentKey() { return box.clientWidth + "x" + box.clientHeight + "/" + wordsEl.offsetWidth + "x" + wordsEl.offsetHeight; }
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!ready || currentKey() === sizeKey) return;
      measure(); sizeKey = currentKey();
      spawn(); settleNow();
      balls.forEach(drawBall);
      wake();
    }, 150);
  }
  if ("ResizeObserver" in window) {
    var ro = new ResizeObserver(onResize);
    ro.observe(hero); ro.observe(wordsEl);
  } else addEventListener("resize", onResize);

  // ---------- Starting up ----------
  // Wait for the font (so the letter shapes are the real ones) and for the words to finish rising in (so they're
  // measured where they end up), then for the 3D balls (or give up on them after 2.5 s and keep the flat ones).
  function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  function fontsLoaded() {
    if (!document.fonts) return Promise.resolve();
    var nameEl = wordsEl.querySelector(".hb-name"), fam = nameEl ? getComputedStyle(nameEl).fontFamily : "sans-serif";
    var first = fam.split(",")[0].trim().replace(/^["']|["']$/g, "");
    // The font's own file has to have arrived (its stylesheet may still be loading when this runs).
    function arrived() {
      var ok = false;
      document.fonts.forEach(function (f) { if (f.family.replace(/["']/g, "") === first && f.status === "loaded") ok = true; });
      return ok;
    }
    return Promise.all([document.fonts.load("600 64px " + fam), document.fonts.load("400 24px " + fam)])
      .catch(function () {})
      .then(function () {
        if (arrived()) return;
        return new Promise(function (res) {
          var t = setInterval(function () { if (arrived()) { clearInterval(t); res(); } }, 50);
          setTimeout(function () { clearInterval(t); res(); }, 3000);
        });
      })
      .then(function () { return document.fonts.ready; });
  }
  function wordsSettled() {
    var anims = wordsEl.getAnimations ? wordsEl.getAnimations({ subtree: true }) : [];
    return Promise.all(anims.map(function (a) { return a.finished.catch(function () {}); }));
  }
  function threeReady() {
    return new Promise(function (res) {
      if (box.__ready3d) return res(true);
      box.addEventListener("studio:3d-ready", function () { res(true); }, { once: true });
      box.addEventListener("studio:3d-failed", function () { res(false); }, { once: true });
    });
  }
  // The drop plays once per visit: coming back from a project shows the balls already at rest (a reload drops them again).
  // (Each page remembers its own drop: the page-not-found ball doesn't use up the home page's.)
  var DROP_KEY = box.getAttribute("data-drop-key") || "studioDropped", seen = false;
  try {
    var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    seen = sessionStorage.getItem(DROP_KEY) === "1" && !(nav && nav.type === "reload");
  } catch (e) {}

  // The arrival on the home page (home.njk marks its words "hb-seq"): the name rises first, the balls start dropping
  // about 250 ms into that, and the lines under the name rise once the first ball lands (releaseWords). A return
  // visit or reduced motion shows everything at once. (home.njk also releases the lines after 2.5 s whatever happens.)
  var seq = wordsEl.classList.contains("hb-seq");
  function releaseWords() { if (seq && !wordsEl.classList.contains("is-go")) { mark("hero:lines-rise"); wordsEl.classList.add("is-go"); } }
  if (seq && (still || seen)) releaseWords();
  // Resolves `ms` into the name's own rise (after its delay), counted from when it really started on screen (its
  // animation's `ready`, at the first frame), so the drop never starts before the rise however early this runs.
  function nameUnderway(ms) {
    var el = wordsEl.querySelector(".hb-name"), a = el && el.getAnimations ? el.getAnimations()[0] : null;
    if (!a) return Promise.resolve();
    // (Only a very late first paint, over 6 s, gives up waiting; the balls are never held back longer than that.)
    return Promise.race([a.ready.then(function () {
      if (a.playState === "finished" || a.currentTime === null) return;
      var delay = a.effect.getComputedTiming().delay || 0;
      return wait(Math.max(0, delay + ms - a.currentTime));
    }), wait(6000)]).catch(function () {});
  }
  Promise.race([fontsLoaded(), wait(3000)])
    .then(function () { return seq ? nameUnderway(250) : Promise.race([wordsSettled(), wait(2000)]); })
    .then(function () {
      measure(); sizeKey = currentKey();
      spawn();
      if (still || seen) settleNow();
      return Promise.race([threeReady(), wait(2500).then(function () { return false; })]);
    })
    .then(function (has3d) {
      if (!has3d) box.__flat = true;   // keep the flat photo balls; balls3d.js checks this and stands down
      if (currentKey() !== sizeKey) {   // something moved while waiting (e.g. the font arrived late): measure again
        measure(); sizeKey = currentKey();
        spawn();
        if (still || seen) settleNow();
      }
      try { sessionStorage.setItem(DROP_KEY, "1"); } catch (e) {}
      balls.forEach(drawBall);
      ready = true;
      // Balls already resting in view fade in; ones about to drop from above just appear. The fade is lifted after
      // 300 ms in any case (a timer, not frames), so the balls are always fully solid by then.
      if (balls.some(function (b) { return !b.parked && b.wait <= 0 && b.y > -b.r; })) {
        box.classList.add("is-fade");
        setTimeout(function () { box.classList.remove("is-fade"); }, 300);
      }
      box.classList.add("is-ready");
      wake();
    });
})();
