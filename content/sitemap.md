---
address: /sitemap.xml
standalone: true
templateEngineOverride: njk
eleventyExcludeFromCollections: true
---
<?xml version="1.0" encoding="utf-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{%- for p in collections.all %}{% if p.url %}
  <url><loc>{{ p.url | absoluteUrl }}</loc></url>
{%- endif %}{% endfor %}
</urlset>
