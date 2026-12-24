// The visitor counter (GoatCounter: no cookies). It counts page views, clicks on the resume, email and LinkedIn links,
// and reaching the end of a project. The numbers are at https://ciaranpratley.goatcounter.com
// To leave your own visits out, open https://ciaranpratley.com/#toggle-goatcounter once in each browser you use.
// It only runs on the live site, never in a preview, and it loads after everything else.
(function () {
  if (location.hostname !== "ciaranpratley.com") return;
  var waiting = [];

  // A label on the link (?ref=resume) is counted as where the visit came from. base.njk keeps it in window.linkLabel.
  window.goatcounter = { referrer: function (r) { return window.linkLabel || r; } };

  function note(name, title) {
    var hit = { path: name, title: title, event: true };
    if (window.goatcounter.count) window.goatcounter.count(hit); else waiting.push(hit);
  }

  function clicked(e) {
    if (e.type === "auxclick" && e.button !== 1) return;
    var a = e.target.closest && e.target.closest("a[href], .footer-copy");
    if (!a) return;
    var to = a.getAttribute("href") || "mailto:";
    if (/^mailto:/.test(to)) note("email-click", "Clicked the email address");
    else if (/\.pdf$/i.test(to)) note("resume-click", "Opened the resume");
    else if (/linkedin\.com\/in\//.test(to)) note("linkedin-click", "Opened LinkedIn");
  }
  function listen(doc) { doc.addEventListener("click", clicked, true); doc.addEventListener("auxclick", clicked, true); }
  listen(document);

  // The end of a project page is a frame with its own links.
  var frame = document.querySelector(".end-cloth iframe");
  if (frame) {
    var inside = function () { try { var d = frame.contentDocument; if (d && !d.counted) { d.counted = true; listen(d); } } catch (e) {} };
    frame.addEventListener("load", inside);
    inside();
  }

  whenShown(function () {
    var end = document.querySelector(".end-cloth, .site-footer"), project = location.pathname.match(/^\/projects\/([^/]+)/);
    if (end && project && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting || !scrollY) return;
        io.disconnect();
        note("end-" + project[1], "Reached the end: " + document.title.split(" · ")[0]);
      }, { threshold: 0.25 });
      io.observe(end);
    }

    function load() {
      var s = document.createElement("script");
      s.async = true;
      s.src = "https://gc.zgo.at/count.js";
      s.dataset.goatcounter = "https://ciaranpratley.goatcounter.com/count";
      s.onload = function () { waiting.splice(0).forEach(function (hit) { window.goatcounter.count(hit); }); };
      document.body.appendChild(s);
    }
    function later() { if (window.requestIdleCallback) requestIdleCallback(load, { timeout: 1500 }); else setTimeout(load, 1); }
    if (document.readyState === "complete") later(); else addEventListener("load", later);
  });
})();
