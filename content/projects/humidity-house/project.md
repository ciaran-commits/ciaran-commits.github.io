---
title: "Humidity House"
year: "2025"
timeline: "2 weeks, Fall 2025"
team: "Solo"
context: "Prototyping for Experience Design class"
tools: "Fusion 360, Arduino, 3D printing"
summary: "A house-shaped sensor for a kid's bedroom that turns the room's humidity into a face that smiles or frowns."
cover: "images/house-front-close.jpg"             # shown on the home page and at the top of this page
hero_position: "50% 20%"                    # the home row shows the whole LED face and the screen
share_position: "50% 17%"                   # optional: the crop for the link preview (defaults to hero_position): the whole face and roof
second: "images/house-open-electronics.jpg" # the photo beside the cover on the home page
order: 5                                    # position on the home page (1 = first)
system_position: "50% 20%"                   # ?rows=system (5:4) crop of the cover: roof to screen
system_second_position: "50% 40%"            # ?rows=system (5:4) crop of the second photo
hero_graded: "images/house-front-close-graded.jpg" # ?rows=system only: a gently graded copy of the cover; the original is unchanged
ball: "images/ball.jpg"                     # the square photo in this project's ball on the home page
cloth_ball: "images/cloth-ball.webp"
cloth_order: 5
cloth_weave: "e3eaee-87a2b8-5"
# The project in ten seconds, shown beside the photo. Written from Ciaran's voice memo.
brief:
  problem: "We learn what room temperature is as kids, but not room humidity, even though it's really important."
  did: "Designed and 3D printed a wall-hung house. An Arduino reads a sensor and switches an LED face between a smile and a frown."
  result: "Holding my hand over the sensor pushed the humidity up, and the face frowned."
hero_alt: "The Humidity House: a white house with a smiling LED face in the roof and a temperature and humidity screen"   # what the top photo shows, for screen readers and link previews
---

## Healthy or too humid

![The house with a smiling face on its roof](images/status-healthy-crop.jpg "Healthy range")
![The house with a frowning face on its roof](images/status-unhealthy-crop.jpg "Too humid")

It smiles from 35% to 45% humidity, frowns below 25% or above 55%, and stays neutral in between.

## Rethinking the thermostat

I wanted something like a thermostat that encourages good humidity habits, and gets kids learning about technology too. The [EPA](https://www.epa.gov/indoor-air-quality-iaq/biological-contaminants-and-indoor-air-quality) suggests keeping indoor humidity between 30% and 50%, and lists mold and dust mites as asthma triggers.

I designed it around John, an 11-year-old persona. The face does most of the work, and the numbers are there when he gets curious. A frown is mostly a flag for him to think of a fix, like opening a window.

![A persona sheet for a child called John](images/persona.png "John, the persona")
![A flow chart of how John uses and reacts to the house over a day](images/user-journey-flow.png "How John might react to the house over time")

## A house, so it feels like home

I chose a house so a kid can read it as "this is my home". I tried different enclosures, starting with an open box to fit the electronics, then modeled the final house.

![Six ink sketches of enclosures, including an apple, a circle and a house, each with a face and a screen](images/early-sketches.jpg "Early sketches")
![An open white 3D-printed box with a slot for the screen](images/first-container.jpg "The first container")
![CAD model of the house with its back panel off and a shelf inside](images/fusion-model.jpg "The Fusion model")

## Screen and wiring

The readings show on a small screen on the front, and a back panel slides off to reach the wiring.

![The house seen from the side](images/house-side.jpg "Side view")
![The house opened up, showing the wiring and the circuit board](images/house-open-electronics.jpg "The electronics inside")

## Testing

I could push the humidity up, but couldn't easily dry the room out, so the low range is untested.

## What I’d change

I'd start with the housing, with proper spots for the sensors. I'd also make it tougher for kids, make the readings clearer than the small screen allows, and test it with real kids.
