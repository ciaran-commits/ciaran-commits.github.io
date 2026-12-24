// Project pages: click a photo to see it full screen. Arrow keys (or a swipe on phones) move between photos; Esc closes.
(function () {
  var imgs = Array.prototype.slice.call(document.querySelectorAll(".project .media-item img"));
  if (!imgs.length || !window.HTMLDialogElement) return;

  var box = document.createElement("dialog");
  box.className = "lightbox";
  box.setAttribute("aria-label", "Photo viewer");
  box.innerHTML =
    '<button type="button" class="lightbox-close" aria-label="Close">Close</button>' +
    '<figure class="lightbox-figure"><img alt=""><figcaption aria-live="polite"></figcaption></figure>' +
    '<div class="lightbox-nav"><button type="button" data-step="-1" aria-label="Previous photo">←</button>' +
    '<span class="lightbox-count" aria-live="polite"></span>' +
    '<button type="button" data-step="1" aria-label="Next photo">→</button></div>';
  document.body.appendChild(box);
  var big = box.querySelector("img"), cap = box.querySelector("figcaption"), count = box.querySelector(".lightbox-count");
  var current = 0;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Timing from the site's motion tokens in style.css (--ease-out, --ease-move, --dur-xs/s/m), so it moves like the rest.
  var css = getComputedStyle(document.documentElement);
  function token(name, fallback) { var v = css.getPropertyValue(name).trim(); return v || fallback; }
  function ms(name, fallback) { var v = parseFloat(token(name, "")); return isNaN(v) ? fallback : v; }
  var EASE_OUT = token("--ease-out", "cubic-bezier(0.2, 0.7, 0.2, 1)"), EASE_MOVE = token("--ease-move", "cubic-bezier(0.32, 0.72, 0, 1)");
  var XS = ms("--dur-xs", 150), S = ms("--dur-s", 250), M = ms("--dur-m", 450);

  // The largest version of a photo (the site makes several sizes of each).
  function largest(img) {
    var pic = img.closest("picture");
    var sets = pic ? Array.prototype.map.call(pic.querySelectorAll("source"), function (s) { return s.srcset; }) : [];
    sets.push(img.srcset || "");
    var best = img.currentSrc || img.src, bestW = 0;
    sets.join(",").split(",").forEach(function (part) {
      var bits = part.trim().split(/\s+/), w = parseInt(bits[1], 10);
      if (bits[0] && w > bestW) { bestW = w; best = bits[0]; }
    });
    return best;
  }

  // Shows the photo straight away from the size already on the page, then swaps in the sharpest version once it's
  // loaded. The next and previous photos load in the background, so moving between them is instant.
  function show(i, fade) {
    current = (i + imgs.length) % imgs.length;
    var img = imgs[current], mine = current;
    var figcap = img.closest("figure") && img.closest("figure").querySelector("figcaption");
    var hi = largest(img);
    big.src = img.currentSrc || img.src;
    if (hi !== big.src) {
      var full = new Image();
      full.src = hi;
      (full.decode ? full.decode() : Promise.resolve()).then(function () { if (mine === current) big.src = hi; }, function () {});
    }
    big.alt = img.alt;
    cap.textContent = figcap ? figcap.textContent : img.alt;
    count.textContent = (current + 1) + " / " + imgs.length;
    if (fade && !reduce && big.animate) big.animate([{ opacity: 0 }, { opacity: 1 }], { duration: S, easing: EASE_OUT });
    [1, -1].forEach(function (d) { new Image().src = largest(imgs[(current + d + imgs.length) % imgs.length]); });
  }

  // Where the photo actually sits inside the viewer (it's scaled to fit, so it may not fill its box).
  function fitted() {
    var r = big.getBoundingClientRect(), img = imgs[current];
    var ratio = (img.naturalWidth || 4) / (img.naturalHeight || 3);
    var w = Math.min(r.width, r.height * ratio);
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: w };
  }
  // The photo grows out of its place on the page, and shrinks back into it on close.
  function flip(back) {
    var from = imgs[current].getBoundingClientRect();
    var onScreen = from.bottom > 0 && from.top < innerHeight && from.width > 0;
    if (reduce || !big.animate || !onScreen) return null;
    var to = fitted();
    var t = "translate(" + (from.left + from.width / 2 - to.x) + "px," + (from.top + from.height / 2 - to.y) + "px) scale(" + from.width / to.w + ")";
    var frames = [{ transform: t }, { transform: "none" }];
    var opts = { duration: back ? S : M, easing: EASE_MOVE };
    var chrome = [{ opacity: 0 }, { opacity: 1 }];
    var bg = [{ backgroundColor: "transparent" }, { backgroundColor: getComputedStyle(box).backgroundColor }];
    if (back) { frames.reverse(); chrome.reverse(); bg.reverse(); }
    box.querySelectorAll(".lightbox-close, .lightbox-nav, .lightbox-figure figcaption").forEach(function (el) {
      el.animate(chrome, { duration: back ? XS : S, delay: back ? 0 : 140, easing: EASE_OUT, fill: "both" });
    });
    box.animate(bg, { duration: back ? S : M, easing: EASE_OUT, fill: back ? "forwards" : "none" });
    return big.animate(frames, opts);
  }

  var closing = false;
  // After moving to other photos, the page behind quietly scrolls to the one being shown, so it shrinks back into its
  // own place (instead of just vanishing), and the keyboard carries on from that photo.
  function done() { box.close(); imgs[current].focus({ preventScroll: true }); }
  function shut() {
    if (closing || !box.open) return;
    var r = imgs[current].getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) imgs[current].scrollIntoView({ block: "center", behavior: "instant" });
    var a = flip(true);
    if (!a) { done(); return; }
    closing = true;
    a.finished.then(function () {
      done();
      closing = false;
      box.getAnimations({ subtree: true }).forEach(function (x) { x.cancel(); });
    });
  }
  box.addEventListener("cancel", function (e) { e.preventDefault(); shut(); });   // Esc shrinks it back too

  imgs.forEach(function (img, i) {
    // A clickable photo needs a name; use its caption when it has no description of its own.
    if (!img.alt) {
      var fc = img.closest("figure") && img.closest("figure").querySelector("figcaption");
      img.alt = fc ? fc.textContent.replace(/^\s*Fig\.?\s*\d+\s*/i, "") : "Photo " + (i + 1);
    }
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-label", "Enlarge photo" + (img.alt ? ": " + img.alt : ""));
    function open() {
      show(i);
      box.classList.toggle("is-flip", !reduce);
      box.showModal();
      flip(false);
    }
    img.addEventListener("click", open);
    img.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
  });

  box.addEventListener("click", function (e) {
    var step = e.target.getAttribute && e.target.getAttribute("data-step");
    if (step) { show(current + Number(step), true); return; }
    if (e.target === box || e.target === big || e.target.classList.contains("lightbox-close")) shut();
  });
  box.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") show(current + 1, true);
    if (e.key === "ArrowLeft") show(current - 1, true);
  });

  // Phones: swipe left or right on the photo to move between photos.
  var startX = null, startY = 0;
  big.addEventListener("touchstart", function (e) {
    if (e.touches.length !== 1) { startX = null; return; }
    startX = e.touches[0].clientX; startY = e.touches[0].clientY;
  }, { passive: true });
  big.addEventListener("touchend", function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      show(current + (dx < 0 ? 1 : -1), true);
      e.preventDefault();   // a swipe isn't also a tap that closes the viewer
    }
  });
})();
