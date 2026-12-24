---
# The foot of each project page: the next project as one ball on its own cloth, and the contact links. One small page per project, shown in a frame.
standalone: true
templateEngineOverride: njk
eleventyExcludeFromCollections: true
pagination: { data: collections.projects, size: 1, alias: endFor }
---
{%- set t = (endFor.data.short_title or endFor.data.title).split(" ") -%}
<!doctype html>
<html lang="en" class="em-a js">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Next project: {{ endFor.data.title }}</title>
{% include "font.njk" %}
<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/cloth/cloth.css?v={{ "" | clothVersion }}"><link rel="stylesheet" href="/cloth/end.css?v={{ "" | clothVersion }}"><base target="_top">
</head>
<body><main id="main">
<section class="hero plate lab t-4b full" data-back="oat" data-picks="light=warm&type=h&tall=no&sizes=equal&ball=1.35&hl=dim&credit=dark&pnames=grid&dent=more&tone=neutral&arrive=side&finger=grab&font=instrument&weave=real&shade=oat&look=clock&nm=small&surf=glazelite&mutual=soft&pull=1&wear=1&tear=0&pic=open&own={{ endFor.data.cloth_weave or 'f1ead8-cdbf9f-4' }}&lays={{ (endFor.data.cloth_order or 1) % 6 }}" aria-label="Next project and contact">
<h1><span class="lbl">Next project</span><span class="hi"><a href="{{ endFor.url }}">{{ t[0] }}{% if t.length < 2 %} →{% endif %}</a></span>{% if t.length > 1 %} <span class="nm"><a href="{{ endFor.url }}">{{ t.slice(1).join(" ") }} →</a></span>{% endif %}</h1>
<canvas aria-hidden="true"></canvas>
<div class="words"><div class="wrap"><p><a href="/#work">All projects</a></p></div></div>
<div class="name"><a href="#main" tabindex="-1" aria-hidden="true"></a><span class="tilt"></span><strong aria-hidden="true"></strong></div><div class="tag"></div>
<nav class="names" aria-label="Projects"><a href="{{ endFor.url }}" data-ball="{{ endFor.url }}{{ endFor.data.cloth_ball }}">{{ endFor.data.short_title or endFor.data.title }}</a></nav>
<a class="more" href="/#work">View projects ↓</a>
<p class="contact"><a class="mail" href="mailto:{{ site.email }}">{{ site.email }}</a><span class="rest"><a href="{{ site.linkedin }}">LinkedIn</a><a href="/{{ site.resume }}">Resume</a><span>© {{ "" | year }} {{ site.name }}</span></span></p>
</section>
{% include "cloth/early.njk" %}
</main>
<script type="importmap">{ "imports": { "three": "/vendor/three/three.module.min.js", "three/addons/": "/vendor/three/addons/" } }</script>
<link rel="modulepreload" href="/vendor/three/three.module.min.js">
<link rel="modulepreload" href="/cloth/gobo.js?v={{ "" | clothVersion }}">
<script type="module" src="/cloth/cloth.js?v={{ "" | clothVersion }}"></script>
</body>
</html>
