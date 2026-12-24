import { createHash } from "node:crypto";
// Site configuration. You shouldn't need to edit this file:
// all of the words and photos live in the `content` folder.

import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { imageSize } from "image-size";
import sharp from "sharp";
import Image, { eleventyImageTransformPlugin } from "@11ty/eleventy-img";
import { stripJs, stripCss, stripHtmlCode } from "./strip-code-comments.js";

const INPUT = "content";
const SITE_URL = "https://ciaranpratley.com";

const IMAGE_EXT = /\.(jpe?g|png|gif|webp|avif)$/i;
const VIDEO_EXT = /\.(mp4|webm|mov)$/i;
const MODEL_EXT = /\.glb$/i;
// A video's still picture, shown before it plays: "clip.mp4" uses "clip-poster.jpg" beside it, if there is one.
const POSTER = /-poster\.jpg$/i;

// ---------- helpers ----------

const escapeHtml = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Typesetting, so plain typing still prints well:
// - a number and its unit, or the two sides of a "×", never split across lines (80 × 200 mm, 3 weeks)
// - straight quotes and apostrophes become curly ones (I'm → I’m). Markdown text already gets these from the
//   typographer, so `typeset` is for words that skip it: captions and the fields at the top of each page.
const keepTogether = (s = "") =>
  String(s)
    .replace(/(\d) ?× ?(?=\d)/g, "$1 × ")
    .replace(/(\d) (?=(?:mm|cm|kg|weeks?|days?|hours?|months?|years?)\b)/g, "$1 ");
const typeset = (s = "") =>
  keepTogether(s)
    .replace(/(\w)'(?=\w)/g, "$1’")
    .replace(/([\w.,!?])'/g, "$1’")
    .replace(/'/g, "‘")
    .replace(/(^|[\s(\[—–-])"/g, "$1“")
    .replace(/"/g, "”");

// Folder of a page, relative to the content folder, e.g. "projects/humidity-house".
const pageDir = (inputPath) =>
  path.relative(INPUT, path.dirname(inputPath)).split(path.sep).join("/");

// Turn "images/photo.jpg" (relative to the page) into "/projects/x/images/photo.jpg".
function resolveSrc(src, inputPath) {
  if (/^(https?:)?\/\//.test(src) || src.startsWith("/")) return src;
  const clean = decodeURI(src).replace(/^\.\//, "");
  return "/" + path.posix.join(pageDir(inputPath), clean);
}

// Read an .mp4's picture size and whether it has a sound track, straight from the file.
// (Each track's "tkhd" box ends with its width and height; a sound track's "hdlr" box says "soun".)
function videoInfo(src) {
  try {
    const buf = fs.readFileSync(path.join(INPUT, src));
    let width = 0, height = 0, sound = false;
    for (let i = buf.indexOf("tkhd"); i > 3 && !width; i = buf.indexOf("tkhd", i + 4)) {
      const end = i - 4 + buf.readUInt32BE(i - 4);
      if (end > buf.length) break;
      width = buf.readUInt32BE(end - 8) / 65536;
      height = buf.readUInt32BE(end - 4) / 65536;
    }
    for (let i = buf.indexOf("hdlr"); i > 3; i = buf.indexOf("hdlr", i + 4)) {
      if (buf.toString("latin1", i + 12, i + 16) === "soun") { sound = true; break; }
    }
    return { ar: width && height ? width / height : 9 / 16, sound, width: Math.round(width), height: Math.round(height) };
  } catch {
    return { ar: 9 / 16, sound: false, width: 0, height: 0 }; // phone videos are usually portrait
  }
}

// Width / height of an image, so rows of photos can line up at equal heights.
function aspectRatio(src) {
  if (VIDEO_EXT.test(src)) return videoInfo(src).ar;
  try {
    const dim = imageSize(fs.readFileSync(path.join(INPUT, src)));
    const turned = dim.orientation >= 5 && dim.orientation <= 8;
    return turned ? dim.height / dim.width : dim.width / dim.height;
  } catch {
    console.warn(`[portfolio] Couldn't find image: ${src}`);
    return null;
  }
}

// One row of photos/videos. A single item is shown large; several sit side by side.
function mediaRow(items, { eager = false } = {}) {
  const found = items.map((item) => ({ ...item, ar: aspectRatio(item.src) })).filter((item) => item.ar !== null);
  if (!found.length) return "";
  const count = found.length;
  const rowAr = found.reduce((sum, { ar }) => sum + ar, 0);
  // Download sizes: a lone upright photo is at most about 72% of a laptop screen tall, so it's never drawn wider than
  // about 650 px x its shape; a pair of photos is about a third of a laptop screen each, and half a phone screen.
  const sizes = count === 1
    ? (rowAr < 1.2 ? `(min-width: 700px) ${Math.round(650 * rowAr)}px, 100vw` : "100vw")
    : count === 2 && rowAr < 2.2 ? "(min-width: 900px) 36vw, 50vw" : `(min-width: 700px) ${Math.round(100 / count)}vw, 100vw`;
  // On laptops a row fills the article column (at most 960 px), and each photo gets a share of it that follows its shape.
  const sizesFor = (ar) => (count === 1 && rowAr < 1.2 ? sizes : `(min-width: 1320px) ${Math.round((960 * ar) / rowAr)}px, (min-width: 900px) ${Math.round((75 * ar) / rowAr)}vw, ${sizes.replace("(min-width: 900px) 36vw, ", "")}`);
  const figures = found.map(({ src, alt = "", caption = "", ar }) => {
    // Silent clips play on a loop like moving photos; videos with sound get play controls instead.
    // Videos get their real width and height, so the page doesn't jump when they load.
    const vi = VIDEO_EXT.test(src) ? videoInfo(src) : null;
    const dims = vi && vi.width && vi.height ? ` width="${vi.width}" height="${vi.height}"` : "";
    const media = vi
      ? vi.sound
        ? `<video src="${escapeHtml(src)}"${dims} controls playsinline preload="metadata"${alt ? ` aria-label="${escapeHtml(alt)}"` : ""}></video>`
        : `<video src="${escapeHtml(src)}"${dims} autoplay muted loop playsinline preload="metadata"${alt ? ` aria-label="${escapeHtml(alt)}"` : ""}></video>`
      : `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" sizes="${sizesFor(ar)}"${eager ? ' loading="eager" fetchpriority="high"' : ""}>`;
    const cap = caption ? `<figcaption>${escapeHtml(typeset(caption))}</figcaption>` : "";
    return `<figure class="media-item${caption ? " has-caption" : ""}" style="--ar: ${ar.toFixed(4)}">${media}${cap}</figure>`;
  });
  const rowShape = found.reduce((sum, { ar }) => sum + ar, 0);
  // Most rows line up with the text column; only very wide rows (three or more photos, or panoramas) span the full page.
  // "tall": a single upright or square photo, which keeps its whole shape instead of filling the column.
  const shape = rowShape >= 2.2 ? "wide" : count === 1 && rowShape < 1.2 ? "tall" : "column";
  return `<div class="media" data-count="${count}" data-shape="${shape}" style="--row-ar: ${rowShape.toFixed(4)}; --gaps: ${count - 1}"><div class="media-row">${figures.join("")}</div></div>\n`;
}

// An interactive 3D viewer. Several models get buttons to show each one, plus "All parts".
// On phones a 3D view is only as tall as its parts need (viewer.js works that out once they load). These are those heights,
// measured, so the page holds the right room from the start and the words below don't jump. A model that isn't listed
// still works; its view just settles when it loads.
const PHONE_HEIGHT = {
  "vacuum-nozzle-system/models/base.glb": "calc(252px + 22vw)",
  "living-hinge/models/slot-test.glb": "260px",
  "living-hinge/models/middle-clip.glb": "260px",
};
function viewerBlock(items) {
  const models = items.map(({ src, alt }) => ({ src, name: alt || "Model" }));
  // ![Part](models/part.glb "assembly") on any line: the parts keep their positions from the CAD file (an exploded view).
  const assembly = items.some((item) => item.title === "assembly");
  const buttons =
    models.length > 1
      ? `<div class="viewer-parts" role="group" aria-label="Show part"><button type="button" aria-pressed="true" data-part="all">${assembly ? "Exploded view" : "All parts"}</button>${models
          .map((m, i) => `<button type="button" aria-pressed="false" data-part="${i}">${escapeHtml(m.name)}</button>`)
          .join("")}</div>`
      : "";
  const label = models.length > 1 ? "3D model of the parts" : `3D model: ${models[0].name}`;
  const room = PHONE_HEIGHT[models[0].src.split("/").slice(-3).join("/")];
  return `<figure class="viewer has-caption"${room ? ` style="--phone-h: ${room}"` : ""}${assembly ? ' data-layout="assembly"' : ""} data-models="${escapeHtml(JSON.stringify(models))}" aria-label="${escapeHtml(label)}"><div class="viewer-stage"><p class="viewer-status">Loading 3D model…</p>${buttons}</div><figcaption>3D model, drag to turn</figcaption></figure>
`;
}

// Markdown: a paragraph containing only images becomes a row of photos.
// If every image in it is a .glb 3D model, it becomes a 3D viewer instead.
// Images on consecutive lines sit side by side; a blank line starts a new row.
function mediaRowsPlugin(md) {
  md.core.ruler.push("media_rows", (state) => {
    const { tokens, env } = state;
    const inputPath = env?.page?.inputPath;
    if (!inputPath) return;
    for (let i = 0; i < tokens.length - 2; i++) {
      if (tokens[i].type !== "paragraph_open" || tokens[i + 1].type !== "inline") continue;
      const kids = tokens[i + 1].children || [];
      const images = kids.filter((t) => t.type === "image");
      const onlyImages =
        images.length > 0 &&
        kids.every((t) => t.type === "image" || t.type === "softbreak" || t.type === "hardbreak" || (t.type === "text" && !t.content.trim()));
      if (!onlyImages) continue;
      const items = images.map((t) => {
        const alt = t.content || "";
        return { src: resolveSrc(t.attrGet("src"), inputPath), alt, title: t.attrGet("title") || "", caption: t.attrGet("title") || alt };
      });
      const block = new state.Token("html_block", "", 0);
      block.content = items.every((item) => MODEL_EXT.test(item.src)) ? viewerBlock(items) : mediaRow(items);
      tokens.splice(i, 3, block);
    }
  });
}

// All image/video files in a project's images folder, in name order.
function folderMedia(inputPath) {
  const dir = path.join(path.dirname(inputPath), "images");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => (IMAGE_EXT.test(f) || VIDEO_EXT.test(f)) && !POSTER.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((f) => resolveSrc(`images/${f}`, inputPath));
}

const isProject = (data) => /[\\/]projects[\\/][^\\/]+[\\/]project\.md$/.test(data.page.inputPath);

// ---------- configuration ----------

export default function (eleventyConfig) {
  // Name, contact links and resume file come from the top of content/home.md.
  eleventyConfig.addGlobalData("site", () => {
    const { data } = matter(fs.readFileSync(path.join(INPUT, "home.md"), "utf8"));
    return { url: SITE_URL, ...data };
  });

  // Page addresses and layouts, worked out from where each file lives.
  eleventyConfig.addGlobalData("eleventyComputed", {
    permalink: (data) => {
      const rel = pageDir(data.page.inputPath);
      if (data.draft) return false;
      if (isProject(data)) return `/${rel}/`;
      if (data.page.fileSlug === "home" && rel === "") return "/";
      if (data.endFor) return `/end/${data.endFor.url.split("/").filter(Boolean).pop()}/index.html`;   // the cloth ending shown at the foot of a project page
      if (data.address) return data.address; // a page can set its own address, e.g. `address: /404.html`
      return undefined;
    },
    layout: (data) => {
      if (data.standalone) return false; // `standalone: true` pages (e.g. the sitemap) are built without the site layout
      if (isProject(data)) return "project.njk";
      if (data.page.fileSlug === "home" && pageDir(data.page.inputPath) === "") return "home.njk";
      if (data.page.fileSlug === "404" && pageDir(data.page.inputPath) === "") return "notfound-cloth.njk"; // the cloth, already torn, with one project ball on it
      return "page.njk";
    },
    // `cover` is the home page thumbnail; `hero` (optional) is the big photo at the top of the project page.
    coverSrc: (data) => {
      if (!isProject(data)) return undefined;
      if (data.cover) return resolveSrc(data.cover, data.page.inputPath);
      return folderMedia(data.page.inputPath).find((src) => IMAGE_EXT.test(src));
    },
    heroSrc: (data) => {
      if (!isProject(data)) return undefined;
      const pick = data.hero || data.cover;
      if (pick) return resolveSrc(pick, data.page.inputPath);
      return folderMedia(data.page.inputPath).find((src) => IMAGE_EXT.test(src));
    },
    // `second` (optional) is the photo beside the hero on the home page; defaults to the cover, then the next photo in the folder.
    secondSrc: (data) => {
      if (!isProject(data)) return undefined;
      if (data.second) return resolveSrc(data.second, data.page.inputPath);
      const hero = resolveSrc(data.hero || data.cover || "", data.page.inputPath);
      const cover = data.cover && resolveSrc(data.cover, data.page.inputPath);
      if (cover && cover !== hero) return cover;
      return folderMedia(data.page.inputPath).find((src) => IMAGE_EXT.test(src) && src !== hero);
    },
  });

  eleventyConfig.addCollection("projects", (api) =>
    api
      .getFilteredByGlob(`${INPUT}/projects/*/project.md`)
      .filter((p) => !p.data.draft)
      .sort((a, b) => {
        const oa = a.data.order ?? 999, ob = b.data.order ?? 999;
        if (oa !== ob) return oa - ob;
        const ya = String(a.data.year ?? ""), yb = String(b.data.year ?? "");
        if (ya !== yb) return yb.localeCompare(ya);
        return String(a.data.title).localeCompare(String(b.data.title));
      })
  );

  // Markdown settings: nice quotes/dashes, numbers kept with their units, and photo rows.
  eleventyConfig.amendLibrary("md", (md) => {
    md.set({ typographer: true });
    md.core.ruler.push("keep_together", (state) => {
      for (const t of state.tokens) {
        if (t.type !== "inline" || !t.children) continue;
        for (const c of t.children) if (c.type === "text") c.content = keepTogether(c.content);
      }
    });
    md.use(mediaRowsPlugin);
  });
  // `| typeset` in the layouts: curly quotes and unbreakable number–unit pairs for the fields at the top of each page.
  eleventyConfig.addFilter("typeset", (s) => (s == null ? s : typeset(s)));
  // `| inlineLinks | safe`: [words](https://…) becomes a link in a plain text field; everything else is escaped.
  eleventyConfig.addFilter("inlineLinks", (s) => escapeHtml(s || "").replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>'));

  // Template helpers used by the layouts in theme/.
  // Split a page at its first "## heading": the opening (on the studio band) and the rest.
  eleventyConfig.addFilter("splitIntro", (html = "") => {
    const i = html.search(/<h2[\s>]/);
    return i < 0 ? [html, ""] : [html.slice(0, i), html.slice(i)];
  });
  eleventyConfig.addFilter("hasMedia", (html = "") => /<(img|video)\b|class="viewer[\s"]/.test(html));
  // Wrap each "## Heading" section of a write-up in its own <section class="chapter">, so it can be laid out as a row.
  // Inside a section, each "### Step" with photos becomes a step: its words on the left, its photos beside them.
  const MEDIA_BLOCK = /<div class="media"[\s\S]*?<\/div><\/div>\n?|<figure class="(?:viewer|media-item still)[\s\S]*?<\/figure>\n?/g;
  const step = (part) => {
    const media = part.match(MEDIA_BLOCK);
    if (!media) return part;
    const words = part.replace(MEDIA_BLOCK, "");
    // Photos beside a step's words are drawn at most about 40% of a laptop screen wide (a row of them shares that), so
    // they download that size, not the full-width one. Wide rows go under the words at full width and keep theirs.
    const sized = media.map((m) => {
      if (/data-shape="wide"/.test(m)) return m;
      const c = +((m.match(/data-count="(\d+)"/) || [])[1] || 1);
      return m.replace(/sizes="[^"]*"/g, `sizes="${c === 1 ? "(min-width: 900px) 40vw, 100vw" : `(min-width: 900px) ${Math.round(40 / c)}vw, 50vw`}"`);
    });
    return `<div class="step"><div class="step-text">${words}</div><div class="step-media">${sized.join("")}</div></div>\n`;
  };
  eleventyConfig.addFilter("chapters", (html = "") =>
    html
      .split(/(?=<h2[\s>])/)
      .map((part) => {
        if (!part.startsWith("<h2")) return part;
        const [lead, ...steps] = part.split(/(?=<h3[\s>])/);
        // A section with words and one small photo (a "still" like a render, or a single upright or square photo)
        // is laid out like a step: words on the left, the photo on the right, so there's no empty space beside it.
        // Wide single photos and videos stay big, under the words.
        const h2 = lead.match(/^<h2[\s\S]*?<\/h2>\n?/)?.[0] || "";
        const body = lead.slice(h2.length).trim();
        const media = body.match(MEDIA_BLOCK) || [];
        const shape = media.length === 1 && media[0].match(/data-count="1"[^>]*--row-ar: ([\d.]+)/);
        const small = media.length === 1 && (/media-item still/.test(media[0]) || (shape && +shape[1] < 1.3));
        if (!steps.length && small && body.startsWith("<p")) {
          return `<section class="chapter">${h2}${step(body).replace('class="step"', 'class="step is-lead"')}</section>`;
        }
        return `<section class="chapter">${lead}${steps.map(step).join("")}</section>`;
      })
      .join("")
  );
  // "tall" for portrait or square photos, "wide" for landscape ones (decides how a project's top is laid out).
  eleventyConfig.addFilter("imageShape", (src) => {
    const ar = src && fs.existsSync(path.join(INPUT, src)) ? aspectRatio(src) : null;
    return ar && ar < 1.2 ? "tall" : "wide";
  });
  eleventyConfig.addFilter("imageAr", (src) => ((src && aspectRatio(src)) || 1).toFixed(4));   // width / height
  eleventyConfig.addFilter("anyHomeModels", (projects = []) => projects.some((p) => p.data.home_models && p.data.home_models.length));
  eleventyConfig.addFilter("hasViewer",(html = "") => /class="viewer[\s"]/.test(html));
  eleventyConfig.addFilter("hasBayonet", (html = "") => /class="bayonet[\s"]/.test(html));
  eleventyConfig.addFilter("hasMoment", (html = "") => /data-moment="rods"/.test(html));
  eleventyConfig.addFilter("folderGallery", (inputPath, skip) => {
    const files = folderMedia(inputPath).filter((src) => src !== skip);
    let html = "";
    for (let i = 0; i < files.length; i += 2) html += mediaRow(files.slice(i, i + 2).map((src) => ({ src })));
    return html;
  });
  // A unique name per project photo, so the browser can glide a card's photo into that project's cover.
  eleventyConfig.addFilter("vtName", (url = "") => "cover-" + (String(url).split("/").filter(Boolean).pop() || "home"));
  eleventyConfig.addFilter("metaLine", (data) => [data.client, data.year].filter(Boolean).join(" · "));
  eleventyConfig.addFilter("clothVersion", () => { const dir = new URL("./theme/cloth/", import.meta.url); const hash = createHash("sha1"); for (const f of fs.readdirSync(dir).sort()) hash.update(fs.readFileSync(new URL(f, dir))); return hash.digest("hex").slice(0, 8); });   // changes whenever a cloth file changes, so nobody gets an old script with a new page
  eleventyConfig.addFilter("byClothOrder", (projects) => [...projects].sort((a, b) => (a.data.cloth_order ?? 99) - (b.data.cloth_order ?? 99)));   // the order of the names and balls on the cloth
  eleventyConfig.addFilter("nextProject", (projects, url) => {
    if (!projects || projects.length < 2) return null;
    const i = projects.findIndex((p) => p.url === url);
    return projects[(i + 1) % projects.length];
  });
  eleventyConfig.addFilter("absoluteUrl", (url) => new URL(url, SITE_URL).href);

  // Black and white theme: no project colours. Each project shows one photo, its `hero`
  // (falling back to `cover`), on the home page and at the top of its own page.
  // Optional `hero_position` in project.md moves the crop, e.g. "50% 80%" keeps the bottom in view.
  eleventyConfig.addFilter("heroPosition", (data = {}) =>
    /^[\d.]+% [\d.]+%$/.test(String(data.hero_position || "")) ? `object-position: ${data.hero_position};` : ""
  );

  // Preview image used when a page is shared on LinkedIn, Slack, iMessage, etc.
  eleventyConfig.addAsyncShortcode("shareImage", async (src, alt = "", position = "", fallback = "") => {
    // Always a 1200x630 crop (the size link previews expect). `position` is a project's hero_position, e.g. "50% 63%".
    const pick = [src, fallback].find((s) => s && IMAGE_EXT.test(s) && fs.existsSync(path.join(INPUT, s)));
    if (!pick) return "";
    try {
      const W = 1200, H = 630;
      const m = /^([\d.]+)% ([\d.]+)%$/.exec(String(position || ""));
      const px = m ? Math.min(100, +m[1]) / 100 : 0.5;
      const py = m ? Math.min(100, +m[2]) / 100 : 0.5;
      const file = path.join(INPUT, pick);
      const meta = await sharp(file).metadata();
      const scale = Math.max(W / meta.width, H / meta.height);
      const sw = Math.max(W, Math.round(meta.width * scale));
      const sh = Math.max(H, Math.round(meta.height * scale));
      const name = "share-" + path.basename(pick).replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-") + `-${Math.round(px * 100)}-${Math.round(py * 100)}.jpg`;
      const outDir = path.join(eleventyConfig.directories.output, "img");
      fs.mkdirSync(outDir, { recursive: true });
      await sharp(file)
        .rotate()
        .resize(sw, sh, { fit: "cover" })
        .extract({ left: Math.round((sw - W) * px), top: Math.round((sh - H) * py), width: W, height: H })
        .jpeg({ quality: 82, mozjpeg: true })
        .toFile(path.join(outDir, name));
      return `<meta property="og:image" content="${SITE_URL}/img/${name}">
  <meta property="og:image:width" content="${W}">
  <meta property="og:image:height" content="${H}">${alt ? `
  <meta property="og:image:alt" content="${escapeHtml(alt)}">` : ""}
  <meta name="twitter:card" content="summary_large_image">`;
    } catch {
      return "";
    }
  });
  eleventyConfig.addFilter("year", () => new Date().getFullYear());

  // Photos: resized and converted automatically for fast loading on phones.
  eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
    formats: ["webp", "jpeg"],
    widths: [640, 1080, 1600, 2400],
    sharpOptions: { animated: true },
    failOnError: false,
    htmlOptions: {
      imgAttributes: { loading: "lazy", decoding: "async", sizes: "100vw" },
    },
  });

  // Files copied to the site as they are.
  eleventyConfig.addPassthroughCopy(`${INPUT}/**/*.{pdf,mp4,webm,mov,glb}`);
  eleventyConfig.addPassthroughCopy(`${INPUT}/**/*-poster.jpg`);   // a clip's still picture
  eleventyConfig.addPassthroughCopy({ [`${INPUT}/share-home.jpg`]: "img/share-home.jpg" });   // link-preview card for Home, About and 404
  eleventyConfig.addPassthroughCopy({ "theme/cloth/*.{js,css}": "cloth" });
  eleventyConfig.addPassthroughCopy(`${INPUT}/**/cloth-ball.webp`);
  eleventyConfig.addPassthroughCopy({ "theme/clay.js": "clay.js", "theme/counter.js": "counter.js" });   // the clay look and outlines shared by the 3D scripts
  eleventyConfig.addPassthroughCopy({ "theme/style.css": "style.css", "theme/favicon.png": "favicon.png", "theme/favicon.ico": "favicon.ico", "theme/apple-touch-icon.png": "apple-touch-icon.png", "theme/robots.txt": "robots.txt", "theme/viewer.js": "viewer.js", "theme/lightbox.js": "lightbox.js", "theme/spin.js": "spin.js", "theme/shape-work.js": "shape-work.js", "theme/playground.js": "playground.js", "theme/balls3d.js": "balls3d.js", "theme/bayonet.js": "bayonet.js", "theme/lost.js": "lost.js", "theme/moment-rods.js": "moment-rods.js" });
  // three.js (the 3D) and the Instrument Sans font are served from the site itself, not from other websites.
  // They come from node_modules (installed by `npm ci`, versions fixed in package.json); only the files used are copied.
  // These copies are left exactly as published (the comment stripping below doesn't touch them).
  const THREE_DIR = "node_modules/three";
  const FONT_DIR = "node_modules/@fontsource-variable/instrument-sans";
  const threeAddons = ["loaders/GLTFLoader.js", "controls/OrbitControls.js", "utils/BufferGeometryUtils.js", "libs/meshopt_decoder.module.js"];
  eleventyConfig.addPassthroughCopy({
    [`${THREE_DIR}/build/three.module.min.js`]: "vendor/three/three.module.min.js",
    [`${THREE_DIR}/LICENSE`]: "vendor/three/LICENSE.txt",
    ...Object.fromEntries(threeAddons.map((f) => [`${THREE_DIR}/examples/jsm/${f}`, `vendor/three/addons/${f}`])),
    [`${FONT_DIR}/files/instrument-sans-latin-wght-normal.woff2`]: "fonts/instrument-sans-latin.woff2",
    [`${FONT_DIR}/files/instrument-sans-latin-ext-wght-normal.woff2`]: "fonts/instrument-sans-latin-ext.woff2",
    [`${FONT_DIR}/LICENSE`]: "fonts/OFL.txt",
  });
  eleventyConfig.addWatchTarget("theme/");

  // Notes written as <!-- comments --> in the content or layouts stay in the source files but are removed from the
  // built pages, so they never appear in the public page source. Scripts, styles and <pre> blocks are left untouched.
  // Every <video src="…"> on the site (from photo rows or typed into a page) gets its still picture as `poster`,
  // when a "-poster.jpg" sits beside the clip, and its real width and height if they're missing, so nothing jumps
  // while it loads. (The home rows' hover clips use data-src and stay hidden until they play, so they're skipped.)
  eleventyConfig.addTransform("video-posters", function (content) {
    if (!(this.page.outputPath || "").endsWith(".html")) return content;
    const pageUrl = this.page.url || "/";
    try {
      return content.replace(/<video\b[^>]*>/gi, (tag) => {
        const m = tag.match(/\ssrc="([^"]+)"/);
        if (!m || /\sposter=/.test(tag) || /^(https?:)?\/\//.test(m[1])) return tag;
        const url = decodeURI(new URL(m[1], "https://x" + pageUrl).pathname);
        const poster = url.replace(VIDEO_EXT, "-poster.jpg");
        let extra = "";
        if (poster !== url && fs.existsSync(path.join(INPUT, poster))) extra += ` poster="${escapeHtml(encodeURI(poster))}"`;
        if (!/\swidth=/.test(tag)) {
          const vi = videoInfo(url);
          if (vi.width && vi.height) extra += ` width="${vi.width}" height="${vi.height}"`;
        }
        return extra ? tag.replace(/^<video\b/i, "<video" + extra) : tag;
      });
    } catch {
      return content;
    }
  });

  // Silent looping clips don't download until they're near: `autoplay` is swapped for `data-autoplay` and
  // `preload="none"`, so nothing loads with the page, and a script in base.njk starts each clip about a screen
  // before it scrolls into view (or gives it play controls with "reduce motion"). They're built with `controls` so they can
  // be played without scripts too; the script takes them off. Clips with sound and the home rows'
  // hover clips (data-src) are left as they are.
  eleventyConfig.addTransform("lazy-videos", function (content) {
    if (!(this.page.outputPath || "").endsWith(".html")) return content;
    try {
      return content.replace(/<video\b[^>]*>/gi, (tag) => {
        if (!/\sautoplay\b/i.test(tag) || /\sdata-(src|decor)\b/i.test(tag)) return tag;
        let t = tag.replace(/\sautoplay(="[^"]*")?/i, " data-autoplay");
        t = /\spreload=/i.test(t) ? t.replace(/\spreload="[^"]*"/i, ' preload="none"') : t.replace(/^<video\b/i, '<video preload="none"');
        if (!/\scontrols\b/i.test(t)) t = t.replace(/^<video\b/i, "<video controls");   // playable without scripts; base.njk takes it off
        // Its still picture waits too (`data-poster`; base.njk puts it back about a screen and a half before the clip is
        // seen), so a page doesn't download every clip's still at once (four on the Nozzle page, about 370 KB). Not the
        // Nostalgic Light "tap a rod" clip (data-moment), whose script handles its own still.
        if (!/\sdata-moment=/i.test(t)) t = t.replace(/\sposter="/i, ' data-poster="');
        return t;
      });
    } catch {
      return content;
    }
  });

  // No lonely last word: in the words of every page (not the hero studio), the last two words of each paragraph,
  // caption, list item, heading and fact are joined by a non-breaking space, so a block never ends with one word
  // alone on its last line. Works in every browser (text-wrap: pretty in style.css only does this in some). Only when
  // the block has four or more words and the pair is short, so a narrow column never overflows. A one-letter word
  // ("I", "a") also stays with the word after it, so no line ends on it.
  eleventyConfig.addTransform("no-widows", function (content) {
    if (!(this.page.outputPath || "").endsWith(".html")) return content;
    try {
      return content
        .split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<section class="hb[\s\S]*?<\/section>|<head[\s\S]*?<\/head>)/i)
        .map((part, i) => (i % 2 ? part : part.replace(/(<(p|li|figcaption|h[1-3]|dd)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi, (m, open, tag, inner, close) => {
          if (inner.replace(/<[^>]*>/g, " ").trim().split(/\s+/).length < 4) return m;
          inner = inner.split(/(<[^>]*>)/).map((t, k) => (k % 2 ? t : t.replace(/(^|\s)([IaA]) (?=\S)/g, "$1$2\u00a0"))).join("");
          const glued = inner.replace(/([^\s<>]+) ([^\s<>]+)((?:<\/(?:a|strong|em|span)>)*\s*)$/, (q, a, b, tail) =>
            (a + b).length <= 20 ? a + "\u00a0" + b + tail : q);
          return open + glued + close;
        })))
        .join("");
    } catch {
      return content;
    }
  });

  eleventyConfig.addTransform("strip-comments", function (content) {
    if (!(this.page.outputPath || "").endsWith(".html")) return content;
    try {
      return content
        .split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<pre[\s\S]*?<\/pre>)/i)
        .map((part, i) => (i % 2 ? part : part.replace(/<!--[\s\S]*?-->/g, "")))
        .join("");
    } catch {
      return content;
    }
  });

  // Same for the code: comments are removed from the JavaScript and CSS that ships (inline blocks, and the copied
  // theme files), while the files in theme/ keep their notes. Nothing else is changed. See strip-code-comments.js.
  eleventyConfig.addTransform("strip-code-comments", function (content) {
    if (!(this.page.outputPath || "").endsWith(".html")) return content;
    try {
      return stripHtmlCode(content);
    } catch {
      return content;
    }
  });
  eleventyConfig.on("eleventy.after", () => {
    for (const file of ["cloth/cloth.css", "style.css", "viewer.js", "lightbox.js", "spin.js", "shape-work.js", "playground.js", "balls3d.js", "bayonet.js", "clay.js", "lost.js", "moment-rods.js"]) {
      const out = path.join(eleventyConfig.directories.output, file);
      if (!fs.existsSync(out)) continue;
      const text = fs.readFileSync(out, "utf8");
      fs.writeFileSync(out, file.endsWith(".css") ? stripCss(text) : stripJs(text));
    }
  });

  return {
    dir: { input: INPUT, includes: "../theme", layouts: "../theme/layouts", output: "_site" },
    templateFormats: ["md"],
    markdownTemplateEngine: false,
  };
}
