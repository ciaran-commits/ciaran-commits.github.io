// Build-time helper: removes comments from the JavaScript and CSS that ships to the public site.
// The files in theme/ keep their comments for editing; only the built copies lose them.
// It only deletes comments (found with a real parser or a string-aware scanner) and never rewrites code.
// Comments starting with /*! or containing @license are kept. If anything goes wrong, the original text is returned.

import * as acorn from "acorn";

// Remove [start, end) ranges from `src`. A comment alone on its line takes the whole line with it.
function cut(src, ranges) {
  let out = "", pos = 0;
  for (const [s0, e0] of ranges) {
    let s = s0, e = e0;
    let ls = s; while (ls > pos && (src[ls - 1] === " " || src[ls - 1] === "\t")) ls--;
    let le = e; while (le < src.length && (src[le] === " " || src[le] === "\t")) le++;
    const lineStart = ls === pos ? pos === 0 || src[ls - 1] === "\n" : src[ls - 1] === "\n";
    const lineEnd = le >= src.length || src[le] === "\n" || src[le] === "\r";
    if (lineStart && lineEnd) {
      s = ls; e = le;
      if (src[e] === "\r") e++;
      if (src[e] === "\n") e++;
    } else {
      s = ls; // drop the spaces in front of a trailing comment
      if (/\n/.test(src.slice(s0, e0))) { out += src.slice(pos, s) + "\n"; pos = e0; continue; } // keep line breaks (automatic semicolons)
    }
    out += src.slice(pos, s);
    pos = e;
  }
  return out + src.slice(pos);
}

const keep = (text) => text.startsWith("!") || /@license|@preserve/.test(text);

export function stripJs(src) {
  for (const sourceType of ["module", "script"]) {
    try {
      const found = [];
      acorn.parse(src, {
        ecmaVersion: "latest", sourceType, allowAwaitOutsideFunction: true, allowHashBang: true,
        onComment: (block, text, start, end) => { if (!keep(text)) found.push([start, end]); },
      });
      return cut(src, found);
    } catch { /* try the other mode */ }
  }
  return src;
}

export function stripCss(src) {
  try {
    const found = [];
    for (let i = 0; i < src.length; ) {
      const c = src[i];
      if (c === '"' || c === "'") {
        let j = i + 1;
        while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1;
        i = j + 1;
      } else if (c === "/" && src[i + 1] === "*") {
        const j = src.indexOf("*/", i + 2);
        if (j < 0) return src;
        if (!keep(src.slice(i + 2, j))) found.push([i, j + 2]);
        i = j + 2;
      } else i++;
    }
    return cut(src, found);
  } catch {
    return src;
  }
}

// Inline <script> and <style> blocks inside built HTML.
export function stripHtmlCode(html) {
  return html
    .replace(/(<script\b([^>]*)>)([\s\S]*?)(<\/script>)/gi, (all, open, attrs, body, close) => {
      if (/\bsrc=/i.test(attrs) || !body.trim()) return all;
      const type = (/\btype=["']?([^"'\s>]+)/i.exec(attrs) || [])[1];
      if (type && !/^(module|text\/javascript|application\/javascript)$/i.test(type)) return all;
      return open + stripJs(body) + close;
    })
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (all, open, body, close) => open + stripCss(body) + close);
}
