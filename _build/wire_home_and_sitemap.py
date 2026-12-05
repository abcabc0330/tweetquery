#!/usr/bin/env python3
"""Regenerate the homepage #guides grid and sitemap.xml from one canonical page list.
Run after gen_pages.py. Keeps index.html links and sitemap in sync automatically."""

import os
import re
import os
os.chdir("/home/abc/tweetquery")

SITE = "https://tweetquery.com"

# (slug, title, blurb) — order = homepage display order
PAGES = [
    ("search-operators", "X search operators: the complete list",
     "Every operator that still works in 2026, grouped by what it does, with copy-paste examples."),
    ("search-by-date", "How to search tweets by date",
     "Pull posts from a specific day or between two dates with since: and until:."),
    ("search-account-tweets", "Search a specific account's tweets",
     "Everything one person posted about a topic — or every reply aimed at them."),
    ("search-by-engagement", "Find the most-liked posts",
     "Cut the long tail with min_faves and find what actually resonated."),
    ("search-by-location", "Search tweets by location",
     "Narrow X to posts near a place with near: and within: — local news and events."),
    ("brand-monitoring", "Brand monitoring on X",
     "Catch untagged mentions, filter complaints from praise, and watch a launch window — free."),
    ("competitor-research", "Competitor research",
     "Their top content, complaints about them, and the unmet needs your product fills."),
    ("find-questions", "Find questions people are asking",
     "Use the ? operator to mine content ideas, sales research and product feedback."),
    ("journalist-verification", "For journalists & fact-checkers",
     "Trace a claim to its first post and surface first-hand accounts."),
    ("job-hunting", "Find jobs on X",
     "Surface hiring posts from real hiring managers, not LinkedIn spam."),
    ("advanced-search-vs-regular", "Advanced vs regular search",
     "Where X's advanced search hides after the rebrand, and what a builder adds."),
    ("search-by-domain", "Search posts linking a website",
     "Find who's sharing your site, monitoring a competitor, or tracking press with url:."),
    ("search-images", "Search posts with images",
     "Source event photos and visual references with filter:images."),
    ("search-videos", "Search video posts",
     "Locate clips of an event or moment with filter:videos."),
    ("real-estate-search", "For real estate agents",
     "Find buyers, sellers, 'just listed' posts and local market chatter."),
    ("crypto-search", "For crypto research",
     "Token sentiment, dev updates and cutting through the shills."),
    ("tweetstorm-alternative", "Tweetstorm.ai alternative",
     "Compare free X search builders — features, no-login, and what each does best."),
]

CARDS = "\n".join(
    f'      <a class="recipe" href="/{slug}/" style="text-decoration:none">'
    f'<h4>{title}</h4><p>{blurb}</p></a>'
    for slug, title, blurb in PAGES
)

GUIDES_BLOCK = (
    '  <section class="info wrap" id="guides">\n'
    '    <h2>Search guides</h2>\n'
    '    <p>Learn the operators, or jump straight to a how-to. Every guide links back to the builder.</p>\n'
    '    <div class="recipes">\n'
    f'{CARDS}\n'
    '    </div>\n'
    '  </section>\n'
)

# --- patch index.html ---
html = open("index.html").read()
pattern = re.compile(r'  <section class="info wrap" id="guides">.*?</section>\n', re.S)
assert pattern.search(html), "guides section not found in index.html"
html = pattern.sub(GUIDES_BLOCK, html, count=1)
open("index.html", "w").write(html)
print("index.html guides updated:", len(PAGES), "links")

# --- regenerate sitemap ---
urls = [""] + ["/tools/", "/pricing/"] + [f"/{slug}/" for slug, _, _ in PAGES]  # static pages + content pages
pri = {"": "1.0", "/search-operators/": "0.9"}
lines = ['<?xml version="1.0" encoding="UTF-8"?>',
         '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for u in urls:
    p = pri.get(u, "0.8" if u in ("", "/search-operators/", "/search-by-date/",
                                   "/search-account-tweets/", "/search-by-engagement/",
                                   "/search-by-location/") else "0.7")
    cf = "weekly" if u == "" else "monthly"
    lines.append(f'  <url><loc>{SITE}{u}</loc><changefreq>{cf}</changefreq><priority>{p}</priority></url>')
lines.append('</urlset>')
open("sitemap.xml", "w").write("\n".join(lines) + "\n")
print("sitemap.xml:", len(urls), "URLs")
