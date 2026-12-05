#!/usr/bin/env python3
"""Generate TweetQuery SEO content pages from a single template.
Each page: title, desc, canonical, breadcrumb, TOC, body HTML, internal links.
Re-run after editing PAGES to regenerate all content pages."""

import os, datetime

SITE = "https://tweetquery.com"
OUTDIR = os.path.dirname(os.path.abspath(os.path.join(__file__, "..")))  # site root
UPDATED = "December 2026"

HEAD = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{canon}">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='7' fill='%231d9bf0'/><path d='M8 12h16M8 16h16M8 20h10' stroke='white' stroke-width='2.4' stroke-linecap='round'/></svg>">
<link rel="stylesheet" href="{prefix}style.css">
<script type="application/ld+json">{schema}</script>
</head>
<body>
<header class="top">
  <div class="wrap">
    <div class="brand">Tweet<span>Query</span></div>
    <nav>
      <a href="{prefix}">Search</a>
      <a href="{prefix}#reference">Operators</a>
      <a href="{prefix}#recipes">Recipes</a>
      <a href="{prefix}#faq">FAQ</a>
    </nav>
  </div>
</header>
<main>
<section class="page wrap">
  <div class="breadcrumb"><a href="{prefix}">Home</a> / {crumb}</div>
  <h1>{h1}</h1>
  <p class="lede">{lede}</p>
  <div class="updated">Updated {updated}</div>
  {toc}
  <div class="body">
{body}
  </div>
  <div class="cta">
    <h3>Build this search without the syntax</h3>
    <p>Fill in the filters and TweetQuery writes the X search query for you — free, no account.</p>
    <a href="{prefix}#builder"><button class="primary">Open the search builder</button></a>
  </div>
</section>
</main>
<footer>
  <div class="wrap">
    <div>© 2026 TweetQuery · A free advanced search builder for X.</div>
    <div class="disclaimer">Not affiliated with X Corp. "X" and "Twitter" are trademarks of X Corp.</div>
  </div>
</footer>
</body>
</html>
"""

def page_schema(name, desc):
    return ('{"@context":"https://schema.org","@type":"Article","headline":"%s",'
            '"description":"%s","author":{"@type":"Organization","name":"TweetQuery"},'
            '"publisher":{"@type":"Organization","name":"TweetQuery"}}' % (name, desc))

def breadcrumb_schema(items):
    # items: list of (name, url)
    lds = [{"@type":"ListItem","position":i+1,"name":n,"item":u} for i,(n,u) in enumerate(items)]
    return ('{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":'
            + str(lds).replace("'",'"') + '}')

PAGES = []

# ---------- 1. Operators reference (hub) ----------
PAGES.append(dict(
  slug="search-operators",
  title="X / Twitter Search Operators: The Complete List (2026) | TweetQuery",
  desc="Every X (Twitter) advanced search operator — from, to, since, until, min_faves, filter and more — explained with copy-paste examples. Free, current for 2026.",
  h1="X (Twitter) Search Operators: The Complete List",
  lede="X supports far more search syntax than its own advanced search form exposes. Here's every operator that still works in 2026, grouped by what it does, each with a copy-paste example.",
  crumb="Search Operators",
  toc=["Words","Accounts","Engagement","Filters","Dates","Location","Sources & verification"],
  body="""<p>X's own search bar hides most of its power. Type these operators directly into the X search box, or use them in a <a href="/">search builder</a> that writes them for you. All examples below run as-is.</p>

<h2 id="words">Words</h2>
<ul>
<li><code>term1 term2</code> — posts containing both words (AND is implicit).</li>
<li><code>"exact phrase"</code> — posts containing the exact phrase.</li>
<li><code>(one OR two)</code> — posts containing either word. OR must be uppercase.</li>
<li><code>-term</code> — exclude posts containing the word.</li>
<li><code>#hashtag</code> — posts with that hashtag.</li>
<li><code>lang:en</code> — posts in a language (<code>lang:es</code>, <code>lang:ja</code>, …).</li>
</ul>

<h2 id="accounts">Accounts</h2>
<ul>
<li><code>from:handle</code> — posts sent by an account. The <code>@</code> is optional.</li>
<li><code>to:handle</code> — posts sent to an account (replies aimed at it).</li>
<li><code>@handle</code> — posts mentioning an account.</li>
</ul>

<h2 id="engagement">Engagement</h2>
<ul>
<li><code>min_faves:500</code> — posts with at least 500 likes.</li>
<li><code>min_retweets:100</code> — at least 100 reposts.</li>
<li><code>min_replies:25</code> — at least 25 replies.</li>
</ul>
<p>These are the least-documented operators and the most useful for cutting the long tail. See <a href="/search-by-engagement/">how to find a topic's biggest posts</a>.</p>

<h2 id="filters">Filters</h2>
<ul>
<li><code>filter:replies</code> / <code>-filter:replies</code> — include or exclude replies.</li>
<li><code>filter:retweets</code> / <code>-filter:retweets</code> — reposts.</li>
<li><code>filter:quote</code> — quote posts.</li>
<li><code>filter:images</code> / <code>filter:videos</code> / <code>filter:gifs</code> — media type.</li>
<li><code>filter:links</code> / <code>-filter:links</code> — posts with or without links.</li>
<li><code>-filter:replies -filter:retweets -filter:quote</code> — original posts only.</li>
</ul>

<h2 id="dates">Dates</h2>
<ul>
<li><code>since:2026-01-01</code> — posts from this date onward.</li>
<li><code>until:2026-06-30</code> — posts up to this date.</li>
</ul>
<p>Dates use the <code>YYYY-MM-DD</code> format. Full walkthrough: <a href="/search-by-date/">how to search tweets by date</a>.</p>

<h2 id="location">Location</h2>
<ul>
<li><code>near:"San Francisco"</code> — posts near a place.</li>
<li><code>within:15mi</code> — within a radius of the location. Pair with <code>near:</code>.</li>
</ul>

<h2 id="sources">Sources &amp; verification</h2>
<ul>
<li><code>url:example.com</code> — posts linking a specific domain.</li>
<li><code>filter:verified</code> — posts from verified accounts only.</li>
</ul>

<h2>Combining operators</h2>
<p>Operators stack. The query below finds original posts by one account about a topic, with real traction, from a date window:</p>
<pre><code>from:nytimes climate min_faves:500 since:2026-01-01 until:2026-06-30 -filter:replies</code></pre>
<p>Hand-typing these is where quoting and minus signs usually break. A <a href="/">search builder</a> handles that for you.</p>
"""
))

# ---------- 2. Search by date ----------
PAGES.append(dict(
  slug="search-by-date",
  title="How to Search Tweets by Date (since: / until:) | TweetQuery",
  desc="Search X (Twitter) for tweets from a specific date or date range using since: and until:. Step-by-step, with a free date-range search builder.",
  h1="How to Search X (Twitter) by Date",
  lede="X buries its date filter and never teaches the syntax. Here's how to pull tweets from a specific day, or between two dates, using the since: and until: operators.",
  crumb="Search by Date",
  toc=["The two date operators","Search a single day","Search a date range","Combine with other filters","Why the date filter is hidden"],
  body="""<p>X's date search is one of its most useful and least discoverable features. There's no date picker in the normal search bar — you have to know the operators.</p>

<h2 id="ops">The two date operators</h2>
<ul>
<li><code>since:2026-01-01</code> — returns posts posted on or after January 1, 2026.</li>
<li><code>until:2026-06-30</code> — returns posts up to and including June 30, 2026.</li>
</ul>
<p>Use the <code>YYYY-MM-DD</code> format. Both go straight into the X search box.</p>

<h2 id="single">Search a single day</h2>
<p>Set <code>since:</code> and <code>until:</code> to the same day:</p>
<pre><code>earthquake since:2026-03-14 until:2026-03-14</code></pre>

<h2 id="range">Search a date range</h2>
<p>Different <code>since:</code> and <code>until:</code> values give you a window:</p>
<pre><code>climate min_faves:100 since:2026-01-01 until:2026-03-31</code></pre>

<h2 id="combine">Combine with other filters</h2>
<p>Dates get powerful stacked with accounts and engagement:</p>
<ul>
<li><code>from:handle since:...</code> — everything one account said in a period.</li>
<li><code>"event name" min_faves:500 since:...</code> — the biggest posts about an event as it happened.</li>
<li><code>-filter:replies since:...</code> — original posts only, in a window.</li>
</ul>

<h2 id="why">Why the date filter is hidden</h2>
<p>X's advanced search page exposes a date range, but you have to know where to find it — and it's easy to miss after the rebrand. Typing <code>since:</code> and <code>until:</code> directly is faster once you know them, and a <a href="/">search builder</a> gives you actual date pickers that write the syntax for you.</p>
"""
))

# ---------- 3. Search an account's tweets ----------
PAGES.append(dict(
  slug="search-account-tweets",
  title="How to Search a Specific Account's Tweets (from: / to:) | TweetQuery",
  desc="Search all of someone's X (Twitter) posts — or posts to and mentioning them — with from:, to: and @. Includes combining with dates and engagement.",
  h1="How to Search a Specific Account's Tweets",
  lede="Want everything one person has posted about a topic — or every reply aimed at them? The from:, to: and @ operators do it, and they stack with dates and engagement.",
  crumb="Search an Account",
  toc=["from: — posts by an account","to: — replies to an account","@ — mentions","Search one account on a topic","Find someone's old posts"],
  body="""<p>The single most common advanced search is also the one X makes hardest: see everything one account has said about something.</p>

<h2 id="from">from: — posts by an account</h2>
<pre><code>from:nytimes</code></pre>
<p>Returns posts sent <em>by</em> that account. The <code>@</code> is optional — <code>from:@nytimes</code> works the same.</p>

<h2 id="to">to: — replies to an account</h2>
<pre><code>to:elonmusk</code></pre>
<p>Returns posts directed <em>at</em> that account — mostly replies.</p>

<h2 id="mention">@ — mentions</h2>
<pre><code>@jack climate</code></pre>
<p>Returns posts that mention the account, whether or not they're replies.</p>

<h2 id="topic">Search one account on a topic</h2>
<p>Combine <code>from:</code> with a keyword:</p>
<pre><code>from:nytimes climate</code></pre>
<p>Add engagement and a date window to see only what actually landed:</p>
<pre><code>from:nytimes climate min_faves:500 since:2026-01-01</code></pre>

<h2 id="old">Find someone's old posts</h2>
<p>Point <code>from:</code> at your own handle with a date range and it works as a personal archive search:</p>
<pre><code>from:yourhandle since:2024-01-01 until:2024-12-31</code></pre>
<p>A <a href="/">search builder</a> lets you fill in the handle, topic and dates as form fields instead of memorizing the syntax.</p>
"""
))

# ---------- 4. Search by engagement ----------
PAGES.append(dict(
  slug="search-by-engagement",
  title="How to Find the Most-Liked Tweets (min_faves) | TweetQuery",
  desc="Find viral and high-engagement X (Twitter) posts with min_faves, min_retweets and min_replies. Thresholds, examples, and a free search builder.",
  h1="How to Find the Most-Liked Posts on X",
  lede="min_faves is the least-documented and most useful search operator on X. Set a floor on likes, reposts or replies to cut the long tail and find what actually resonated.",
  crumb="Search by Engagement",
  toc=["The three engagement operators","Picking a threshold","Find the biggest posts on a topic","Find what landed for one account"],
  body="""<p>Search a topic on X and you drown in low-engagement posts. The engagement operators fix that by setting a floor.</p>

<h2 id="ops">The three engagement operators</h2>
<ul>
<li><code>min_faves:500</code> — at least 500 likes.</li>
<li><code>min_retweets:100</code> — at least 100 reposts.</li>
<li><code>min_replies:25</code> — at least 25 replies.</li>
</ul>
<p><code>min_faves</code> is the workhorse — likes are the broadest signal of reach.</p>

<h2 id="threshold">Picking a threshold</h2>
<p>Start high and lower it until you get a manageable number of results:</p>
<ul>
<li>Niche topic: <code>min_faves:50</code></li>
<li>Broad topic: <code>min_faves:500</code></li>
<li>Massive topic or event: <code>min_faves:5000</code></li>
</ul>

<h2 id="topic">Find the biggest posts on a topic</h2>
<pre><code>climate min_faves:1000 -filter:replies</code></pre>
<p>Excluding replies keeps only original posts, so you see what people <em>authored</em>, not the conversation around it.</p>

<h2 id="account">Find what landed for one account</h2>
<pre><code>from:handle min_faves:500</code></pre>
<p>Great for competitive research — see a competitor's top-performing posts at a glance.</p>
<p>Combine with a <a href="/search-by-date/">date range</a> to look at a specific campaign window. Or skip the syntax and use a <a href="/">search builder</a> with a min-likes field.</p>
"""
))

def build():
    for p in PAGES:
        canon = f"{SITE}/{p['slug']}/"
        # toc
        if p.get("toc"):
            toc_html = '<nav class="toc"><b>On this page</b><ul>' + "".join(
                f'<li><a href="#{t.lower().replace(" ","-").replace("&","and")}">{t}</a></li>' for t in p["toc"]) + "</ul></nav>"
        else:
            toc_html = ""
        schema = page_schema(p["h1"], p["desc"])
        html = HEAD.format(
            title=p["title"], desc=p["desc"], canon=canon, prefix="../",
            schema=schema, crumb=p["crumb"], h1=p["h1"], lede=p["lede"],
            updated=UPDATED, toc=toc_html, body=p["body"],
        )
        path = os.path.join(OUTDIR, p["slug"], "index.html")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        open(path, "w").write(html)
        print("wrote", p["slug"], len(html), "bytes")

if __name__ == "__main__":
    build()
