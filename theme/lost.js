// Page not found, made a little goofy (notfound.njk). playground.js runs the balls; this adds two things:
//  - The letters of "Page not found" are physical. A ball that hits a letter makes it jolt and wobble on its foot,
//    and a hard hit on "not" knocks the whole word askew, where it stays (the balls then rest on it where it now sits).
//  - Clicking (or tapping) empty space drops in another project ball where you clicked, up to all five, which pile
//    up. After that, a click makes them all hop. The hint under the links goes once all five are out.
// With reduced motion nothing wobbles, and a dropped ball appears already at rest.
(function () {
  "use strict";
  var hero = document.querySelector(".hb-404");
  var box = hero && hero.querySelector("[data-playground]");
  if (!box) return;
  var hint = hero.querySelector(".lost-hint"), name = hero.querySelector(".hb-name");
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var letters = Array.prototype.slice.call(hero.querySelectorAll(".lost-ch"));
  var notWord = hero.querySelector('.lost-word[data-word="not"]'), tilt = 0, settleTimer = 0;

  // The letter nearest to where the ball touched (page coordinates inside the playground).
  function letterAt(x) {
    var left = box.getBoundingClientRect().left, best = null, bd = Infinity;
    letters.forEach(function (el) {
      var r = el.getBoundingClientRect(), d = Math.abs((r.left + r.right) / 2 - left - x);
      if (d < bd) { bd = d; best = el; }
    });
    return best;
  }

  // A jolt down on its foot, a rock to the side it was hit on, a smaller rock back, then still.
  function wobble(el, speed, dir) {
    var a = Math.min(16, speed / 45) * dir, d = Math.min(9, speed / 100);
    if (el.__wobble) el.__wobble.cancel();
    el.__wobble = el.animate([
      { transform: "none" },
      { transform: "translateY(" + d.toFixed(1) + "px) rotate(" + a.toFixed(1) + "deg)", offset: 0.14 },
      { transform: "translateY(" + (-d * 0.35).toFixed(1) + "px) rotate(" + (-a * 0.5).toFixed(1) + "deg)", offset: 0.42 },
      { transform: "rotate(" + (a * 0.2).toFixed(1) + "deg)", offset: 0.7 },
      { transform: "none" }
    ], { duration: 720, easing: "ease-out" });
  }

  // "not" tips over a little further with each hard hit (up to about 16 degrees either way) and stays there.
  function knock(dir) {
    var from = tilt;
    tilt = Math.max(-16, Math.min(16, tilt + dir * 7));
    if (tilt === from) return;
    notWord.animate([
      { transform: "rotate(" + from + "deg)" },
      { transform: "rotate(" + (tilt + (tilt - from) * 0.35).toFixed(1) + "deg)", offset: 0.35 },
      { transform: "rotate(" + (tilt - (tilt - from) * 0.12).toFixed(1) + "deg)", offset: 0.7 },
      { transform: "rotate(" + tilt + "deg)" }
    ], { duration: 650, easing: "ease-out" });
    notWord.style.transform = "rotate(" + tilt + "deg)";
    // Once it has come to rest, the balls feel the word where it now sits.
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () { if (box.__remeasure) box.__remeasure(); }, 700);
  }

  if (!still) box.__onHit = function (x, y, speed, el) {
    if (el !== name) return;   // only the big letters move; the small lines underneath stay put
    var ch = letterAt(x);
    if (!ch) return;
    var r = ch.getBoundingClientRect(), mid = (r.left + r.right) / 2 - box.getBoundingClientRect().left;
    var dir = x >= mid ? 1 : -1;   // hit on its right shoulder: it rocks to the right
    wobble(ch, speed, dir);
    if (notWord && speed > 380 && ch.parentNode === notWord) {
      var wr = notWord.getBoundingClientRect(), wmid = (wr.left + wr.right) / 2 - box.getBoundingClientRect().left;
      knock(x >= wmid ? 1 : -1);
    }
  };

  // Empty space: another project drops in where you clicked; once all five are out, they all hop instead.
  hero.addEventListener("click", function (e) {
    if (e.target.closest("a, button")) return;
    var r = box.getBoundingClientRect();
    var dropped = box.__drop ? box.__drop(e.clientX - r.left, e.clientY - r.top) : null;
    if (!dropped && box.__hop) box.__hop();
    if (hint && !box.querySelector(".play-ball[data-parked]")) hint.classList.add("is-done");
  });
})();
