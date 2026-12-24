---
title: "Living Hinge"
year: "2026"
timeline: "1 month, Fall 2026"
team: "Pair, with Zula"
context: "Physical and Digital Fabrication class"
tools: "Onshape, laser cutting, 3D printing, LED noodle, web"
summary: "A wood lamp you can bend into different shapes, to open up to the person next to you or close yourself off."
cover: "images/hero-lamp.jpg"
hero: "images/hero-lamp.jpg"
second: "images/hero-lit.jpg"
order: 2
system_position: "50% 22%"
system_second_position: "50% 55%"
ball: "images/ball.jpg"
cloth_ball: "images/cloth-ball.webp"
cloth_order: 2
cloth_weave: "f1ead8-a8713c-2"
brief:
  problem_label: "The prompt"
  problem: "Make something that encourages a conversation between people."
  did: "All the 3D modeling for the clips and all the electronics. Zula and I worked on the wood together, from modeling to cutting and engraving."
  result: "A lamp that rolls up, opens out or divides a desk, with an image on it that could change for each person."
hero_alt: "The wood lamp rolled up on a table, glowing orange inside, with a mountain-shaped top edge"
---

## Open or closed

You can close it off as a divider between two people, or open it up and light the space for each other.

![Me working on a laptop in the dark beside the lit divider](images/in-use.mp4 "The divider beside a laptop")

## Ways to stand it

![The divider in an open curve](images/open-lit.jpg "Open, around a workspace")
![The divider closed into a loop, seen from above](images/closed-lit.jpg "Closed, with the ends together")
![The divider with one end curled in](images/curled-lit-tall.jpg "Curled in at one end")

![A slow look along the lit divider](images/lit-pan.mp4 "The light along the bottom edge")

## It started as a desk divider

The first idea was a desk divider that fanned open and closed. It went from a sketch to cardboard to a render, but we settled on a lamp you can mold into shape.

![A sketchbook page titled Desk Divider, with panels and slats turning on poles](images/divider-sketch.jpg "First sketches")
![Hands turning the slats of a small cardboard model around a pencil](images/divider-cardboard.mp4 "Cardboard slats on a pencil")
![Render of a divider made of glowing horizontal vanes, fanned open](images/concept-fan-open.jpg "Render, not built, made with help from Claude")

## Making wood bend

A living hinge is a pattern of small cuts that lets a flat sheet of wood bend. We tried a couple of different patterns, and these vertical slits rolled the best in one direction.

![Two hands bending a small strip of laser-cut wood](images/bend-test.jpg "Bending a test strip")
![A small laser-cut strip with three horses engraved on it](images/horse-swatch.jpg "Testing the engraving on the hinge")

## Any image you want

The mountains and horses are a placeholder. They let us test a bunch of different shapes in one image, but the idea is that everyone gets their own.

![A mountain-shaped panel on the laser cutter](images/panel-on-laser.jpg "Fresh off the laser cutter")
![The bare panel standing in a curve](images/first-panel.jpg "The first full panel, standing on its own")
![A panel engraved with mountains, trees and running horses](images/engraved-panel-crop.jpg "With the scene engraved")

![Two engraved panels curved on a table](images/two-panels.jpg "Two panels, bent into different curves")

## Building the clips

The clips hold the two pieces of wood together at each end. I started with a comb with 11 slots, from 2.5 to 3.5 mm wide, to get the tolerance right. The 3 mm slot won, the same width as the laser-cut wood.

![Slot test](models/slot-test.glb)
![First clip](models/clip-1.glb)
![Longer feet](models/clip-2.glb)
![Shorter, rounded](models/clip-3.glb)
![Final clip](models/end-clip.glb)

From there I gave the feet a wider base to keep it upright, and to make it look and feel nicer while using material efficiently. I added round pockets for washers, to weigh it down, and slots underneath for anti-slip pads, so the lamp keeps its shape. There are magnets inside too, so the two ends can clip together.

## Holding the light

Smaller clips run along the whole bottom edge, with holes to feed the LED noodle through.

![Middle clip](models/middle-clip.glb)

![A thin, flexible LED noodle glowing on a workbench](images/led-test.mp4 "Testing the LED noodle")
![A printed clip holding the ends of two panels upright](images/end-clip-photo.jpg "The end clip in use")

## Ordering your own

We made [Hinge Studio](https://zulawestendorf.github.io/Hinge-Studio/living-hinge-site/) to show how you could order one with your own image. It was mostly Zula, and we both worked on it. It’s a mockup, so nothing is really for sale.

![The Hinge Studio home page, with a glowing mountain divider on a table](images/site-home.jpg "The home page")
![The editor showing the design curled into a lamp](images/site-lamp.jpg "A design curled into a lamp")

## What I'd change

The LED. It got too hot, it was fragile, and it didn’t stay along the bottom very well, so it broke pretty fast. Next time I’d find a more reliable light.
