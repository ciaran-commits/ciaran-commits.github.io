---
title: "Nostalgic Light"
year: "2026"
timeline: "4 weeks, Fall 2026"
team: "Group of 4, with Zula, Anna and Paige"
context: "Physical and Digital Fabrication class"
tools: "Onshape, Arduino, 3D printing"
summary: "Three glowing rods in a box. Touch one and it lights up and plays its own 8‑bit tune."
cover: "images/hero-lit.jpg"                      # thumbnail (used when sharing the link)
hero: "images/hero-lit.jpg"                       # big photo at the top of this page and on the home page
second: "images/touch-loop-poster.jpg"           # the photo beside it on the home page: a frame of the clip below, so the clip starts without a jump (was images/final-box.jpg)
second_loop: "images/touch-loop.mp4"        # plays over that photo on hover (on phones, when it is on screen)
second_loop_start: 1.68                     # seconds: the clip starts on the frame shown in that photo
order: 4                                    # position on the home page (1 = first)
system_position: "45% 50%"                   # ?rows=system (5:4) crop of the hero
system_second_position: "50% 50%"            # ?rows=system (5:4) crop of the clip and its still (centred, as now)
hero_graded: "images/hero-lit-graded.jpg"    # ?rows=system only: a gently graded copy of the hero; the original is unchanged
ball: "images/ball.jpg"                     # the square photo in this project's ball on the home page
cloth_ball: "images/cloth-ball.webp"
cloth_order: 4
cloth_weave: "38426a-55628e-4-1"
# The project in ten seconds, shown beside the photo. Written from Ciaran's voice memo.
brief:
  problem_label: "The brief"
  problem: "A sensory wall that uses touch to bring out a feeling. We went for nostalgia."
  did: "Led the product vision, modeled every part of the rods that hold the LED strips and copper tape, helped map out the wiring, and tuned the touch sensitivity in the code. I handed the rods to Anna, who soldered and wired them, Zula built the box, and Paige worked on the code and the initial system, with input from all of us."
  result: "Each rod lights up and plays its own tune when you touch it. The copper sensors were unreliable, so most of our code went into telling a real touch from noise."
hero_alt: "A hand touching a glowing rod in a box, with a black-and-white photo of children behind it"   # what the top photo shows, for screen readers and link previews
---

## Touch a rod

<div class="media" data-count="1" data-shape="column" style="--row-ar: 1.7778; --gaps: 0"><div class="media-row"><figure class="media-item has-caption" style="--ar: 1.7778"><video src="images/all-three-rods-loop.mp4" data-moment="rods" data-full="images/all-three-rods.mp4" width="1280" height="720" autoplay muted loop playsinline preload="metadata" aria-label="Touching each rod in turn, and each one lighting up"></video><figcaption>Each rod plays its own tune. <button type="button" class="sound-toggle">Sound on</button></figcaption></figure></div></div>

## The strongest touch wins

The song loops while you hold a rod, and the light fades when you let go. One buzzer can only play one song, so the strongest touch wins.

<div class="media" data-count="1" data-shape="column" style="--row-ar: 1.7778; --gaps: 0"><div class="media-row"><figure class="media-item has-caption" style="--ar: 1.7778"><video src="images/touch-loop.mp4" width="1280" height="720" autoplay muted loop playsinline preload="metadata" aria-label="Me touching a rod, and it lighting up"></video><figcaption><button type="button" class="sound-toggle">Sound on</button></figcaption></figure></div></div>

## Lighting up a moment

In our brainstorm I proposed a wall of hanging strips that light up and chime when you touch them, and Zula came up with nostalgia, so as a team we combined the two. Touching a rod is like lighting up a moment from your past, so the tunes are ones people grew up with, from the old Nokia ringtone to Tetris.

## Tube, caps, copper tape

Each rod is a printed tube with end caps, holding an LED strip and a strip of copper tape that works as the touch sensor. I printed three or four versions of the caps.

![Top cap](models/top-cap.glb "assembly")
![Tube](models/rod-body.glb)
![Spine](models/spine.glb)
![Bottom cap](models/bottom-cap.glb)

![A white tube, two end caps and a strip with copper tape laid out on a table](images/rod-parts.jpg "The tube, its caps and a strip with copper tape")
![A hand holding an end cap and a strip of copper tape beside a white tube](images/copper-tape-in.jpg "Fitting the copper tape strip into an end cap")
![Three finished rods lying side by side](images/three-rods.jpg "Three finished rods")

## Wiring

Three touch sensors, three LED strips and a buzzer, all on one Arduino.

![A breadboard with wires and a microcontroller](images/breadboard.jpg "The circuit on a breadboard")

## The box

We mocked up the box in cardboard first, then built it in black. A black-and-white photo of children sits behind each rod and lights up with it.

![A cardboard mock-up of the box seen from the front](images/mockup-front.jpg "Cardboard mock-up")
![The finished black box with three white rods, each in front of a black-and-white photo](images/box-front.jpg "The finished box, lights off")

## Testing

We gave each rod its own threshold based on its noise level. We only took the average of every few readings, and only the strongest signal counted.

![One rod lighting up when touched on the bench](images/rod-test.mp4 "Testing one rod on the bench")

## What I’d change

Next time I'd use a real speaker instead of the buzzer for better songs, and cleaner code so you could tap every rod at once. I'd also hang the rods instead of standing them up.
