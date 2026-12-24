---
title: "Bloom Lamp"
year: "2026"
timeline: "3 weeks, Fall 2026"
team: "Group of 4, with Jade, Zula and Ava"
context: "Digital and Physical Fabrication class"
tools: "Onshape, Arduino, 3D printing"
summary: "A lamp that opens like a flower, but only once you've made the room dark."
cover: "images/final-lit-top.jpg"           # thumbnail (used when sharing the link)
hero: "images/hero-open.jpg"                # big photo at the top of this page and on the home page
second: "images/render-umbrella.jpg"            # beside the hero photo on the home page (a render, so it is labelled)
second_caption: "Render"                    # small grey label under that photo
second_position: "50% 44%"                  # where that photo (and its clip) is cropped in the home row
second_loop: "images/render-loop.mp4"       # plays over that photo on hover (on phones, when it is on screen)
second_loop_start: 4.9                      # seconds: the clip starts on the frame that matches the photo (open and lit)
hero_position: "64% 50%"                    # keeps the right-hand petal in the home row
order: 2                                    # position on the home page (1 = first)
system_position: "60% 50%"                   # ?rows=system (5:4) crop of the hero
system_second_position: "50% 40%"            # ?rows=system (5:4) crop of the render and its clip
hero_graded: "images/hero-open-graded.jpg"   # ?rows=system only: a gently graded copy of the hero; the original is unchanged
ball: "images/ball.jpg"                     # the square photo in this project's ball on the home page
cloth_ball: "images/cloth-ball.webp"
cloth_order: 2
cloth_weave: "dce6d9-8bab8f-7"
# The project in ten seconds, shown beside the photo. Written from Ciaran's voice memo.
brief:
  problem_label: "The idea"
  problem: "We talk a lot about de-stressing and habits we want to build, but they're hard to stick to. What if the objects around us could encourage them?"
  did: "Modeled and printed all the parts, and built the motor mechanism, its electronics, most of the code and the enclosure. Ava started the light sensor circuit, and I helped get it working. When the room gets dark, a light sensor triggers a servo that moves the petal ring."
  result: "In my own tests the petals moved with the light, but not as consistently as I'd hoped. Pulling them closed instead of pushing them open made it a little more consistent."
hero_alt: "Bloom Lamp with its red petals open and its light on"   # what the top photo shows, for screen readers and link previews
---

## Made for the dark

![The finished lamp on a desk in a dark room, glowing with its petals open](images/final-desk.jpg "On a desk at night")
![Front view of the finished lamp, lit, on a desk](images/final-desk-front.jpg "From the front")

## Why a lamp

You have to be active and intentional about changing your habits, so the object works with you instead of purely serving you like a normal lamp. If you really want to use it, you have to make the choice to be in a more relaxed state first.

![A pencil sketch of a lamp opening like a flower](images/sketch-idea.jpg "My first sketch of the idea")
![The team's concept video for the lamp](images/concept-video.mp4 "Concept video, made by my teammates")

## An umbrella

For the mechanism, I was really inspired by umbrellas. I kept thinking about how one pushing motion can expand something, and the vertical motion in an umbrella really does that. So I sketched out how that might work, and worked out that the petals needed to sit around a ring.

![Pencil sketches of several lamp shapes](images/sketch-forms.jpg "Form sketches")
![A sketch working out the petal sizes around a ring](images/sketch-petals.jpg "Sizing the petals around the ring")
![Graphite sketches of two lamp forms built around an umbrella-style runner](images/sketch-mechanism.jpg "Two forms built around an umbrella-style runner")

## Petals that clip on

Each petal is a thin printed frame covered in fabric, and it clips onto the ring. The clip took four or five prints to get right.

![A 3D-printed petal frame held in a hand](images/petal-frame.jpg "A printed petal frame")
![A 3D-printed ring with slots for the petals](images/petal-ring.jpg "The ring the petals clip onto")

## The mechanism

Then I had to figure out how to convert rotational motion to vertical motion. I used a yoke-style mechanism, driven by a servo in the base, then tested it on its own.

![A servo motor with a yoke that pushes the rod](images/mechanism-servo.jpg "The servo and yoke mechanism")
![The mechanism opening and closing the petals on the bench](images/mechanism-test.mp4 "Testing the mechanism")

## Sensor, servo, light

Once we'd tested the light sensor, I built the enclosure. An Arduino reads the sensor and drives the servo and the light.

![Wires, a sensor and a microcontroller on a breadboard](images/electronics-breadboard.jpg "The circuit on a breadboard")
![The microcontroller and wiring tucked inside the lamp base](images/electronics-in-pot.jpg "The electronics inside the base")

![The 3D-printed lamp base](images/pot-printed.jpg "The printed base")
![The lamp fully assembled for the first time](images/first-assembly.jpg "The first full assembly")

## Testing

There were so many joints that had to be pushed the right way, and sometimes the force wasn't going directly into the petals. The joint would just push open instead of pushing the petal. I realized I should probably have fused it to the petal, because right now it's a free-moving joint.

### Pull, not push

Pulling the petals closed with the motor worked better than pushing them open, so I remodeled some of the parts and extended the ring upwards. A joint still broke before the final demo.

![The lamp in a dark room with its light on and the petals moving](images/working-petals.mp4 "My own test in the dark")
![The lit lamp seen from above, light showing through the petals](images/final-lit-top.jpg "Lit from inside, seen from above")

## What I’d change

The project ran three weeks, with only one week of fabrication, so getting a working prototype was the goal. Next time I'd do the mechanism differently, with gears, or with the petals fixed in one position. That way the petals could also be bigger, curve, and come together more easily.

We also wanted to add a sound sensor, so it would only open once the room is quiet too.

This render was made in Blender from my Onshape model, with help from Claude, to try other materials. I picked a walnut base, frosted silicone petals and brass stems.

<figure class="media-item still"><video src="images/render-loop.mp4" width="720" height="720" autoplay muted loop playsinline preload="metadata" aria-label="Render of the Bloom Lamp opening and closing, with a walnut base, frosted petals and brass stems"></video><figcaption>Render, not built</figcaption></figure>
