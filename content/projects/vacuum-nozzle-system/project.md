---
title: "Modular Vacuum Nozzle System"
year: "2026"                                # shown on the home page
timeline: "January–May 2026"              # optional: shown on this page instead of the year
team: "Solo"
context: "Print Production Co-op at Formlabs"
tools: "Onshape, Formlabs Fuse (SLS), Nylon 12 powder"
outcome: "Published on Formlabs' public support site for customers worldwide"
summary: "A modular vacuum nozzle that reaches the parts of Formlabs' Fuse printer the stock nozzle can't."
cover: "images/iterations-overhead.jpg"     # thumbnail on the home page
hero: "images/final-system-lineup.jpg"      # optional: big photo at the top of this page (defaults to the cover)
hero_position: "50% 63%"                    # keeps all four nozzles in view in the home row
order: 1                                    # position on the home page (1 = first)
system_position: "50% 60%"                   # ?rows=system (5:4) crop of the hero: all four nozzles, base top to shelf
hero_graded: "images/final-system-lineup-graded.jpg"# ?rows=system only: a gently graded copy of the hero; the original is unchanged
ball: "images/ball.jpg"                     # the square photo in this project\'s ball on the home page
cloth_ball: "images/cloth-ball.webp"
cloth_order: 1
cloth_weave: "f3e4c8-e3c48e-4"
short_title: "Vacuum Nozzle"
# Extras for this project:
client: "Formlabs"                          # optional: delete this line if there isn't one
home_models:                                # optional: 3D parts that turn as you scroll, beside the photo on the home page (used instead of `second`)
  - "models/base.glb"
  - "models/default-tip.glb"
  - "models/hook-tip.glb"
  - "models/precision-tip.glb"
home_models_poster: "images/turntable-poster.jpg"   # optional: a still of those parts, shown until the 3D has loaded
colour: "#FF6B2C"                           # this project's colour (home panel, page header, accents)
# The project in ten seconds, shown beside the photo.
brief:
  problem: "Fine powder gets into spots on the Fuse printer that the stock vacuum nozzle can't reach, so cleaning between materials was slow."
  did: "Designed a base that stays on the hose and three swappable tips, each for a specific job, locked on with a twist-to-lock bayonet mount. Printed and tested 20+ versions."
  result: "Reached spots the stock nozzle couldn't, and in my testing I barely needed compressed air. Published on [Formlabs' support site](https://formlabs.com/support/Cleaning-all-powder-out-of-a-Fuse-1/) as part of the official Fuse powder-cleaning procedure."
hero_alt: "The nozzle base and its three tips, printed in black nylon, standing in a row on a wooden shelf"   # what the top photo shows, for screen readers and link previews
---

## The problem

At Formlabs I cleaned powder out of the Fuse, our SLS 3D printer, every time we changed materials. The powder gets into every crevice, and spots like the powder troughs and the gaps between the hopper agitator blades were almost impossible to reach with the stock nozzle, a single curved shape that customers print from [Formlabs' support site](https://formlabs.com/support/Printable-parts-for-Formlabs-devices/). Customers had asked about the same problem on the [Formlabs forum](https://forum.formlabs.com/t/sls-vacuum-attachments/44354).

![The stock nozzle stopping above a powder trough inside the printer](images/stock-nozzle-trough.jpg "The stock nozzle can't get down into the powder troughs")
![The stock nozzle caught on the agitator blades in the hopper](images/stock-nozzle-blades.jpg "The stock nozzle can't get between the hopper agitator blades")

## Early ideas

I started by sketching a single all-in-one nozzle with an S-curve to navigate corners, a bellows section so the tip could bend, holes along the length to pull powder from more than just the tip, and different materials for flexibility.

![Pencil sketches of nozzle concepts](images/sketch-concepts.jpg "Sketching the all-in-one nozzle")
![A dimensioned sketch of an S-curve nozzle with a bellows and tip ideas](images/sketch-tips.jpg "S-curve, bellows and tip ideas")

## First prints

My first full-size prints pushed the parts together with an interference fit, where one part is made slightly bigger than the opening it presses into. It held on some prints and slipped on others, because the exact size of a print changes with printer settings and tuning.

![The first full-size printed nozzle prototype](images/prototype-01.jpg "First full-size print, held together with an interference fit")
![An early nozzle prototype held in a hand](images/prototype-05-in-hand.jpg "An early version in hand")

## Switching to a modular system

I realized no single shape could reach every part of the machine well, so I switched to a modular system, with a base that stays on the vacuum hose and tips that twist on and off.

![Base](models/base.glb)
![Default tip](models/default-tip.glb)
![Hook tip](models/hook-tip.glb)
![Precision tip](models/precision-tip.glb)

## Designing the connection

The tips had to lock on firmly on every customer's printer, not just mine. An interference fit was never consistent, because of the printer settings, so I chose a bayonet mount. It locks mechanically, so it fits well whatever the settings and tuning.

![CAD close-up of the bayonet mount between base and tip](images/cad-bayonet-mount.png "The bayonet mount")
![CAD view of the default tip with an alignment arrow](images/cad-default-tip.png "Alignment arrows on each tip")

<!-- Bayonet scene: the tips wait in a row beside the base; once in view, each one in turn flies on, twists to lock and swaps out (once). The tip names under it replay a tip. data-turn is the twist in degrees and data-direction is "clockwise" or "anticlockwise", seen from the hose end. Both come from the STEP files (about 30 degrees to the click, clockwise from the hose end). Models: the base first, then the tips in the same order as the lines below. -->
<div class="bayonet" data-turn="30" data-direction="clockwise" data-models="models/base.glb, models/default-tip.glb, models/hook-tip.glb, models/precision-tip.glb" role="group" aria-label="3D scene: each tip lowers onto the base and twists to lock with the bayonet mount">
<p data-tip="Default tip">General cleaning. It has the same shape as the stock nozzle, remade to fit the modular system.</p>
<p data-tip="Hook tip">Curves into the powder troughs.</p>
<p data-tip="Precision tip">Narrow enough to reach between the hopper agitator blades.</p>
</div>

## Iterating the tips

I thought the Y-tip would be good for bulk powder cleanup, but the vacuum is strong enough that the default tip can do the same job. The shape and curve of the first hook were arbitrary, so I reshaped the final one to follow the actual curve of the troughs.

![Overhead view of many printed prototypes laid out together](images/iterations-overhead.jpg "20+ printed prototypes")
![An early set of printed tips side by side](images/prototype-tip-set.jpg "An early set of tips, including the Y-tip")

![The wide Y-shaped tip prototype](images/prototype-wide-tip.jpg "Y-tip, cut after testing")
![The first hook tip prototype, a simple hook shape](images/prototype-hook-tip-01.jpg "Early hook tip, a generic hook")
![The final hook tip](images/final-hook-tip.jpg "Final hook tip, reshaped to reach into the troughs")

## Testing

Most of my testing went into getting the mechanism right. Then I cleaned every part of the printer with it about five times over three weeks.

One manager helped me brainstorm the mechanism and the modular idea. Testing with my other manager showed me that each tip needs one specific job, and that the default tip belongs in the set, as it is the stock tip for a reason.

I printed the parts in Nylon 12 and Nylon 12 Tough, since users already have them. The bayonet sometimes worked loose, so I tightened the tolerance and added small bumps that lock it in place.

![The stock nozzle stopping above a powder trough](images/in-use-default-tip.mp4 "Before: the stock nozzle at the troughs")
![The hook tip reaching into a powder trough](images/in-use-hook-tip.mp4 "After: the hook tip")
![The stock nozzle caught on the agitator blades](images/in-use-default-nozzle.mp4 "Before: the stock nozzle at the blades")
![The precision tip cleaning between the agitator blades](images/in-use-precision-tip.mp4 "After: the precision tip")

## Shipping it

It's published on Formlabs' support site, as part of the official Fuse powder-cleaning procedure.

- [Printable parts for Formlabs devices](https://formlabs.com/support/Printable-parts-for-Formlabs-devices/)
- [Cleaning all powder out of a Fuse 1 generation printer](https://formlabs.com/support/Cleaning-all-powder-out-of-a-Fuse-1/)

## What I learned

This project taught me to think specifically about how users think and the exact problems they need to solve. I made a lot of assumptions early on, and they led to design decisions that didn't actually help. Testing and talking to people showed me the real value of certain choices, and that led to design decisions backed by reasoning.
