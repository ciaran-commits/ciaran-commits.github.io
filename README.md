# Ciaran Pratley: Portfolio

**Live site:** https://ciaranpratley.com (the old address, https://ciaran-commits.github.io, forwards to it)

Everything you'll ever edit is in the **`content`** folder. When you send changes to GitHub, the site rebuilds itself and goes live in about two minutes. The `theme` folder holds the design and layout; you don't need to touch it.

```
content/
├── home.md                     your name, contact links and the home page's hello and line
├── about.md                    the About page
├── CiaranPratleyResume.pdf     the Resume link
├── share-home.jpg              the link-preview picture for Home and About
└── projects/
    └── humidity-house/         one folder per project
        ├── project.md          the words for this project
        └── images/             its photos and videos
```

---

## Quick jobs

| I want to… | Do this |
|---|---|
| Change words on a project | Open `content/projects/<name>/project.md` and edit the text under the `---` lines. |
| Hide a project | Add the line `draft: true` at the top section. Delete the line to show it again. |
| Change the order | Change `order:` in each `project.md` (1 = first). On the cloth, the names and balls follow `cloth_order:`. |
| Change the home headline | `hero_hello` and `hero_line` in `content/home.md`. A vertical bar in the line marks where it breaks on wide screens. |
| Change the Formlabs line on the cloth | `hero_proof` in `content/home.md`. A vertical bar starts a new line. |
| Change how the cloth looks | `cloth:` in `content/home.md`. It is one long line of settings, so ask Claude. |
| Edit About | `content/about.md`. Your photo is the `photo:` line. |
| New resume | Replace `CiaranPratleyResume.pdf` with your new file, same name. |

## Add a new project

1. **Copy the `_template` folder** and rename it, lowercase with dashes, like `desk-lamp`. The name becomes the page address (`/projects/desk-lamp/`). The template has notes on what to write.
2. **Put your photos in its `images` folder** (see "Photos" below).
3. **Edit `project.md`**, then delete the `draft: true` line when it is ready.
4. **Add `images/ball.jpg`**: a square photo for the project's ball on the home page, plus the line `ball: "images/ball.jpg"`.
   For the cloth on the home page, also add `images/cloth-ball.webp` (square, 768 px, the object on one flat color) and these lines: `cloth_ball: "images/cloth-ball.webp"`, `cloth_order: 7` (its place among the names), `cloth_weave: "e3eaee-87a2b8-5"` (the cloth it sits on at the end of the page before it, in the colors of its ball: ground color, stripe color, pattern; 0 plain, 2 thin window check, 4 stripes, 5 gingham, 6 wide stripes, 7 plaid). If the title is long, add `short_title:` for the name on the cloth. A project without `cloth_ball` is left off the cloth and still shows in the list below. The cloth has been tested with six balls, so check it by eye with more.

## The top section of project.md

The part between the `---` lines holds the details. Keep the quote marks.

```yaml
---
title: "Desk Lamp"
year: "2026"
timeline: "3 weeks, Fall 2026"             # optional: shown instead of the year
team: "Solo"                               # or "Group of 4, I did all the CAD"
context: "Fabrication class, Northeastern" # optional: course, sponsor or internship
tools: "Onshape, Arduino, 3D printing"
summary: "One sentence under the title."
hero: "images/lamp-front.jpg"              # the big photo at the top, and the project's home row
cover: "images/lamp-front.jpg"             # used for link previews and as a fallback for hero
hero_alt: "The lamp on a desk with its light on"   # what the top photo shows (screen readers, link previews)
second: "images/lamp-side.jpg"             # the second photo in the home row
ball: "images/ball.jpg"                    # the square photo for the home page ball
order: 1                                   # position on the home page
brief:                                     # the project in ten seconds, shown beside the top photo
  problem_label: "The idea"                # optional: the heading says "Problem" if you leave this out
  problem: "What it set out to do, and for whom."
  did: "What you designed and built. Name your part if it was a group."
  result: "What really happened. Nothing invented."
---
```

Optional extra lines:

- `client: "Formlabs"`: shown as the client when there is no `context`.
- `outcome: "Published on the Formlabs support site"`: only if it is real.
- `second_caption: "Render"`: a small label under the second photo (use it for renders).
- `second_loop: "images/loop.mp4"`: a silent clip that plays over the second photo on hover. `second_loop_start: 4.9` is the second where it starts, so it matches the photo.
- `second_position: "50% 44%"` and `hero_position: "64% 50%"`: move the crop of the second or main photo in the home row (left-right, top-bottom).
- `row_shape: "square"` or `"4:3"`: the shape of the photos in this project's home row.
- `home_models:` and `home_models_poster:`: 3D parts that turn beside the photo on the home page (only the Nozzle uses this).
- `draft: true`: hide the project.

## Writing the page

Below the top section, write in plain text. A `##` line is a heading, a blank line starts a new paragraph.

```markdown
## Process

Some text.

![The first prototype, cardboard and tape](images/proto.jpg "V1")    ← photo: [words] = description, "words" = caption
![Front](images/lamp-front.jpg)        ← photos on back-to-back lines sit side by side in one row
![Side](images/lamp-side.jpg)

![](images/detail.jpg)                 ← empty [ ] = no description
![Lamp turning on](images/demo.mp4)    ← a video, written the same way

![Base](models/base.glb)               ← a paragraph of only .glb lines becomes a 3D viewer you can turn
![Lid](models/lid.glb)
```

- **Always describe a photo** in the `[ ]`. It is read aloud for blind visitors and shows if the photo fails.
- **3D viewer:** put the `.glb` files in a `models` folder. Add `"assembly"` as the caption (`![Mold](models/mold.glb "assembly")`) to keep the parts where the CAD file put them, with an "Exploded view" button.
- **The Nozzle's twist-and-lock scene** is a `<div class="bayonet" data-turn="30" data-direction="clockwise" data-models="…">` block in its `project.md`. Copy it from there; `data-turn` is the twist in degrees.

## Photos and videos

- **Photos:** JPG or PNG (not HEIC), file names without spaces. The site makes smaller copies by itself. Keep the original at **2400 px wide at most**, and **remove the location (GPS) data**, because this repository is public. In Windows: right-click the photo, **Properties, Details, Remove Properties and Personal Information**.
- **Videos:** MP4, short, and as small as you can (a few MB). Silent clips loop by themselves; clips with sound get play buttons.
- **A video's still picture:** put a JPG with the same name plus `-poster` beside it (`demo.mp4` and `demo-poster.jpg`). It shows while the video loads, and the site picks it up automatically.
- If you don't place any photos in the text, every photo in `images` is shown automatically.

## Publish your changes

**On your computer, with VS Code (recommended)**

1. In VS Code, choose **File → Open Folder** and open `Documents/Portfolio/website`.
2. Make your edits and save.
3. Click the **Source Control** icon in the left sidebar (it looks like a branch). Type a short note such as `Add desk lamp project`, click **Commit** (if asked about staging changes, choose **Yes**), then click **Sync Changes**.
   The first time, a browser window will ask you to sign in to GitHub.
4. Wait about two minutes, then refresh the live site.

**On github.com, from any computer**

Go to [github.com/ciaran-commits/ciaran-commits.github.io](https://github.com/ciaran-commits/ciaran-commits.github.io) and open the file you want. Click the pencil icon to edit, then **Commit changes**. To add photos, open a project's `images` folder and choose **Add file → Upload files**.
If you edit this way, click **Sync Changes** in VS Code before you next edit on your computer, so both copies match.

## If something goes wrong

- **The change isn't showing:** wait a few minutes and refresh. Then open the **Actions** tab on GitHub. A green tick means the site was published. A red cross means something needs fixing; click it to see what. The usual cause is a missing quote mark in the top section of a `.md` file. The live site stays as it was until the problem is fixed.
- **A photo is missing:** check the file name in `project.md` matches exactly, including capitals and `.jpg` vs `.jpeg`.
- **Undo a change:** GitHub keeps every version. Open any file on github.com and click **History**.

## Good to know

- Photos straight from a phone can contain the location where they were taken. The site strips this from the photos visitors see, but the original files stored on GitHub keep it. To remove it on Windows, right-click the photo, choose **Properties → Details → Remove Properties and Personal Information**.
- **Preview on your own computer (optional):** in a terminal inside the `website` folder, run `npm install` once, then `npm start`, and open http://localhost:8080. It updates when you save.
- **Link previews:** when someone shares your site, Home, About and the 404 page show `content/share-home.jpg` (1200 x 630). Each project shows its own top photo.
- **Everything in `content` gets published.** Keep unused photos and videos somewhere else (for example `Portfolio/Archive (unused site media)`), and unfinished projects in `Portfolio/Project drafts (hidden)` until they're ready.
- **Notes to yourself:** in a `.md` file, text between `<!--` and `-->` never appears on the site, not even in the page source.
