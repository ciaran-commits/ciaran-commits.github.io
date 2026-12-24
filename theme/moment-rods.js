// Nostalgic Light: the clip marked data-moment="rods" is a short silent loop of the three rods lighting up one after
// another (all-three-rods-loop.mp4, cut from Ciaran's clip so a rod lights within a second), playing like any page clip.
// Right under it, a button under each rod ("Left rod", "Middle rod", "Right rod") plays that rod from the full clip
// (data-full, all-three-rods.mp4, with sound) starting the moment it lights, in the same frame, then goes back to the
// loop. "Sound on" is a choice for the buttons; pressed while nothing is playing, it plays the rod that's lit in the loop
// at that moment. With "reduce motion" the loop doesn't play by itself; the buttons still play. Loaded only on pages with
// that clip (project.njk). Without scripts the loop simply plays (or shows its still with play controls).
(function () {
  var v = document.querySelector('video[data-moment="rods"]');
  var fig = v && v.closest("figure"), cap = fig && fig.querySelector("figcaption");
  if (!cap || !v.getAttribute("data-full")) return;

  // In all-three-rods.mp4: one frame before each rod lights, and when it's dark again (measured frame by frame; the file
  // has a keyframe at each start, so the jump is instant). `loop` is where that rod is lit in the short loop.
  var RODS = [
    { label: "Left rod",   word: "Left",   x: 22, from: 12.533, to: 18.45, loop: [[0, 3.0], [9.6, 10]] },
    { label: "Middle rod", word: "Middle", x: 47,   from: 7.5,    to: 12.15, loop: [[3.0, 6.3]] },
    { label: "Right rod",  word: "Right",  x: 75,   from: 0.6,    to: 6.25,  loop: [[6.3, 9.6]] }
  ];
  var sound = cap.querySelector(".sound-toggle");
  var current = null, raf = 0;
  function soundOn() { return !!sound && sound.hasAttribute("data-on"); }

  // The full clip sits exactly over the loop and only shows while a rod is playing.
  var full = document.createElement("video");
  full.className = "rod-full";
  full.src = new URL(v.getAttribute("data-full"), location.href).href;
  full.muted = true; full.playsInline = true; full.setAttribute("playsinline", ""); full.preload = "none";
  full.setAttribute("aria-hidden", "true"); full.tabIndex = -1;
  fig.insertBefore(full, v.nextSibling);
  fig.classList.add("has-rod-full");

  function done() {
    cancelAnimationFrame(raf);
    full.pause(); full.classList.remove("is-on");
    if (current) current.btn.setAttribute("aria-pressed", "false");
    current = null;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && v.hasAttribute("data-was-playing")) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    v.removeAttribute("data-was-playing");
  }
  function watch() {
    if (!current) return;
    if (full.currentTime >= current.to || full.ended) { done(); return; }
    raf = requestAnimationFrame(watch);
  }
  function play(rod) {
    if (current) current.btn.setAttribute("aria-pressed", "false");
    current = rod; rod.btn.setAttribute("aria-pressed", "true");
    if (full.preload !== "auto") full.preload = "auto";
    full.muted = !soundOn();
    try { full.currentTime = rod.from; } catch (e) {}
    var p = full.play(); if (p && p.catch) p.catch(function () {});
    // Cut to it as soon as its first frame is ready (whichever comes first: a new frame shown, the jump done, or 150 ms).
    var shown = false, show = function () {
      if (shown || current !== rod) return;
      shown = true;
      full.classList.add("is-on");
      if (!v.paused) { v.setAttribute("data-was-playing", ""); v.pause(); }
    };
    if (full.requestVideoFrameCallback) full.requestVideoFrameCallback(show);
    full.addEventListener("seeked", show, { once: true });
    setTimeout(show, 150);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(watch);
  }

  // A row of three buttons right under the clip, each centred under its rod (x: the rod's place across the frame, %, averaged over the three takes, which are framed a little differently).
  var row = document.createElement("div");
  row.className = "rod-buttons"; row.setAttribute("role", "group"); row.setAttribute("aria-label", "Play a rod");
  RODS.forEach(function (rod) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "rod-play"; b.style.left = rod.x + "%";
    b.setAttribute("aria-label", "Play the " + rod.label.toLowerCase()); b.setAttribute("aria-pressed", "false");
    b.innerHTML = '<span>' + rod.word + '<span class="rod-play-long"> rod</span></span>';
    b.addEventListener("click", function () { if (current === rod) done(); else play(rod); });
    rod.btn = b;
    row.appendChild(b);
  });
  fig.insertBefore(row, cap);

  // "Sound on" here only changes the buttons' sound (the loop is silent): it unmutes the rod playing now, or plays the
  // rod that's lit in the loop at that moment.
  if (sound) fig.addEventListener("click", function (e) {
    if (e.target !== sound) return;
    e.stopPropagation();
    var on = !soundOn();
    if (on) document.querySelectorAll(".sound-toggle").forEach(function (o) { if (o !== sound && o.hasAttribute("data-on")) o.click(); });
    sound.textContent = on ? "Sound off" : "Sound on"; sound.toggleAttribute("data-on", on);
    sound.setAttribute("aria-label", sound.textContent + (v.getAttribute("aria-label") ? ", " + v.getAttribute("aria-label") : ""));
    if (current) { full.muted = !on; return; }
    if (!on) return;
    var t = v.currentTime % (v.duration || 9.9);
    var lit = RODS.filter(function (r) { return r.loop.some(function (s) { return t >= s[0] && t < s[1]; }); })[0] || RODS[0];
    play(lit);
  }, true);

  // Load the full clip once the loop is near, so a button answers at once; stop a rod that scrolls away.
  if ("IntersectionObserver" in window) {
    var near = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { near.disconnect(); full.preload = "auto"; }
    }, { rootMargin: "60% 0px" });
    var away = new IntersectionObserver(function (es) { if (!es[es.length - 1].isIntersecting && current) done(); });
    (window.whenShown || function (f) { f(); })(function () { near.observe(v); away.observe(v); });
  }
})();
