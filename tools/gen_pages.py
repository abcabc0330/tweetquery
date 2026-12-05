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


# ---------- 5. Brand monitoring ----------
PAGES.append(dict(
  slug="brand-monitoring",
  title="Twitter Search for Brand Monitoring (Track Mentions Free) | TweetQuery",
  desc="Track brand mentions on X (Twitter) for free with search operators — catch untagged mentions, filter complaints, and surface praise. No paid tool needed.",
  h1="Twitter Search for Brand Monitoring",
  lede="You don't need a paid listening tool to see what people say about your brand. A handful of search operators catches untagged mentions, complaints and praise — free.",
  crumb="Brand Monitoring",
  toc=["Catch mentions nobody tagged","Separate complaints from praise","Watch a launch window","Excluding your own noise"],
  body="""<p>Paid social-listening tools sell you a dashboard for something X's own search can do. The trick is combining a few operators into saved queries.</p>

<h2 id="untagged">Catch mentions nobody tagged</h2>
<p>Most people talk about a brand without using the @ or the hashtag. Search the brand name plus its common misspellings:</p>
<pre><code>(\"yourbrand\" OR \"your brand\" OR \"yourbrande\") -from:yourhandle</code></pre>
<p>The <code>-from:yourhandle</code> removes your own posts so you only see what others say.</p>

<h2 id="complaints">Separate complaints from praise</h2>
<p>Stack an engagement floor to surface the posts with actual reach — that's where complaints travel:</p>
<pre><code>\"yourbrand\" (angry OR broken OR refund OR \"customer service\") min_faves:50</code></pre>
<p>Flip the words for praise: <code>(love OR amazing OR thanks)</code>. These are your testimonials.</p>

<h2 id="launch">Watch a launch window</h2>
<p>Pair brand monitoring with a <a href="/search-by-date/">date range</a> to see a product launch as it happened:</p>
<pre><code>\"yourbrand\" since:2026-06-01 until:2026-06-08 min_faves:20 -filter:retweets</code></pre>

<h2 id="noise">Excluding your own noise</h2>
<ul>
<li><code>-from:yourhandle</code> — drop your own posts.</li>
<li><code>-filter:retweets</code> — drop people just resharing you.</li>
<li><code>filter:verified</code> — only see what verified accounts say.</li>
</ul>
<p>A <a href="/">search builder</a> lets you save these as reusable filter sets instead of retyping them each week.</p>
"""
))

# ---------- 6. Competitor research ----------
PAGES.append(dict(
  slug="competitor-research",
  title="Twitter Search for Competitor Research | TweetQuery",
  desc="Research competitors on X (Twitter) for free: find their top content, complaints about them, and unmet customer needs with search operators.",
  h1="Twitter Search for Competitor Research",
  lede="See what a competitor's audience loves, what they complain about, and where the gaps are — using search operators, not a paid tool.",
  crumb="Competitor Research",
  toc=["Their top content","Complaints about them","Unmet needs","Comparisons"],
  body="""<p>Competitive research on X is mostly three searches. All of them run free.</p>

<h2 id="top">Their top content</h2>
<p>Find what actually performed for a competitor with an engagement floor:</p>
<pre><code>from:competitor min_faves:500 -filter:replies</code></pre>
<p>That's their greatest hits — the formats and topics worth studying. Full how-to: <a href="/search-by-engagement/">find the most-liked posts</a>.</p>

<h2 id="complaints">Complaints about them</h2>
<pre><code>(\"competitor\") (broken OR scam OR cancel OR disappointed) -from:competitor</code></pre>
<p>Their unhappy customers are your best sales intel — and your best ad copy.</p>

<h2 id="needs">Unmet needs</h2>
<pre><code>(\"competitor\" OR \"alternative to competitor\") (wish OR \"if only\" OR \"why can't\")</code></pre>
<p>People literally write their product requirements into X. This surfaces them.</p>

<h2 id="compare">Comparisons</h2>
<pre><code>\"competitor\" \"alternative\"</code></pre>
<p>See who's shopping for what you sell — and what they're comparing on.</p>
"""
))

# ---------- 7. Find questions ----------
PAGES.append(dict(
  slug="find-questions",
  title="How to Find Questions on Twitter (Content & Sales Research) | TweetQuery",
  desc="Find the questions your audience is asking on X (Twitter) with the ? operator — great for content ideas, sales research and product feedback.",
  h1="How to Find Questions on Twitter",
  lede="People ask their questions on X before they ask anywhere else. The ? operator finds them — a goldmine for content ideas, sales research and product feedback.",
  crumb="Find Questions",
  toc=["The ? operator","Narrow to your niche","Find your audience's questions","Turn questions into content"],
  body="""<p>Every question someone types into X is a topic asking to be answered. The <code>?</code> operator isolates them.</p>

<h2 id="op">The ? operator</h2>
<pre><code>\"how do I\" email marketing ?</code></pre>
<p>X returns posts ending in a question mark that mention your terms. Combine a question word with your topic for the tightest results.</p>

<h2 id="niche">Narrow to your niche</h2>
<ul>
<li><code>(how OR \"how do I\" OR best OR recommend) ? yourtopic</code> — how-to and recommendation asks.</li>
<li><code>? yourtopic -filter:replies</code> — original questions, not answers.</li>
<li><code>? yourtopic min_faves:20</code> — questions with enough reach to matter.</li>
</ul>

<h2 id="audience">Find your audience's questions</h2>
<p>Add <code>-from:yourhandle</code> to exclude yourself, and a <a href="/search-by-date/">recent date window</a> to keep it fresh:</p>
<pre><code>(\"anyone know\" OR \"how do I\" OR recommend) ? yourtopic since:2026-09-01 -from:yourhandle</code></pre>

<h2 id="content">Turn questions into content</h2>
<p>Each question is a post, a blog title, a video, or an FAQ entry. The most-asked ones are your next content calendar — and the words people actually use are your keywords.</p>
"""
))

# ---------- 8. Journalists & verification ----------
PAGES.append(dict(
  slug="journalist-verification",
  title="Twitter Search for Journalists & Fact-Checking | TweetQuery",
  desc="Verify claims and find original sources on X (Twitter) with search operators — trace a claim to its first post, filter to first-hand accounts, search by location.",
  h1="Twitter Search for Journalists & Fact-Checking",
  lede="Tracing a claim to its source is a search problem. These operator combinations find the first post, filter out commentary, and surface first-hand accounts.",
  crumb="For Journalists",
  toc=["Find the original post","Filter to first-hand accounts","Verify with location","Verified sources only"],
  body="""<p>Most verification workflows on X come down to narrowing by account, date, media and location. The operators make it repeatable.</p>

<h2 id="original">Find the original post</h2>
<p>Take a phrase from the claim and pin it to the window it appeared in:</p>
<pre><code>\"exact quote from the claim\" since:2026-06-01 until:2026-06-03 min_faves:100 -filter:retweets</code></pre>
<p>Excluding reposts leaves the people who <em>authored</em> it — the earliest one is your origin.</p>

<h2 id="firsthand">Filter to first-hand accounts</h2>
<ul>
<li><code>-filter:retweets -filter:quote</code> — drop commentary, keep originals.</li>
<li><code>filter:videos</code> — posts with on-the-ground footage.</li>
<li><code>from:knownwitness</code> — a specific source you're tracking.</li>
</ul>

<h2 id="location">Verify with location</h2>
<p>Pair <a href="/search-operators/">location operators</a> with a media filter to find posts filmed where the event happened:</p>
<pre><code>near:\"City Name\" within:25mi filter:videos since:2026-06-01</code></pre>

<h2 id="verified">Verified sources only</h2>
<pre><code>\"claim keyword\" filter:verified url:reuters.com</code></pre>
<p>Narrows to verified accounts linking a specific publication — useful when you need what an outlet actually reported, not the takes about it.</p>
"""
))

# ---------- 9. Job hunting ----------
PAGES.append(dict(
  slug="job-hunting",
  title="How to Search Twitter for Jobs (Find Hiring Posts) | TweetQuery",
  desc="Find job openings on X (Twitter) posted by real people, not LinkedIn spam — search 'hiring' posts with filters for recency and original posts.",
  h1="How to Search X for Jobs",
  lede="Plenty of roles get posted on X by the actual hiring manager — no LinkedIn spam, no ghost jobs. The right search surfaces them while they're fresh.",
  crumb="Job Hunting",
  toc=["The core hiring search","Filter out the noise","Add your field","Catch them early"],
  body="""<p>X has a parallel job market hiding in plain sight: founders and managers posting openings before they hit job boards. The trick is filtering out the engagement-farming reposts.</p>

<h2 id="core">The core hiring search</h2>
<pre><code>\"we're hiring\" -filter:replies since:2026-12-01</code></pre>
<p>Excluding replies keeps original posts by people who can actually hire. A <a href="/search-by-date/">recent date window</a> keeps it fresh.</p>

<h2 id="noise">Filter out the noise</h2>
<ul>
<li><code>"hiring" OR "we're looking for" OR "job opening" OR "joining us"</code> — widen the phrasing.</li>
<li><code>-filter:retweets</code> — drop reshared posts, keep the poster.</li>
<li><code>min_faves:5</code> — cuts the low-effort spam accounts.</li>
</ul>

<h2 id="field">Add your field</h2>
<pre><code>(\"we're hiring\" OR \"looking for\") (engineer OR designer OR writer) -filter:replies since:2026-12-01</code></pre>

<h2 id="early">Catch them early</h2>
<p>Roles get flooded once they pick up engagement. Searching with a tight <code>since:</code> window means you see openings in their first hours — before the pile-on. Pair with your location if you're not remote:</p>
<pre><code>\"we're hiring\" near:\"your city\" within:50mi since:2026-12-01</code></pre>
"""
))


# ---------- 10. X advanced search vs built-in ----------
PAGES.append(dict(
  slug="advanced-search-vs-regular",
  title="X Advanced Search vs Regular Search: What's the Difference | TweetQuery",
  desc="Is X (Twitter) advanced search still available? Where it hides after the rebrand, how it differs from the regular search bar, and what a search builder adds.",
  h1="X Advanced Search vs Regular Search",
  lede="After the rebrand a lot of people assumed advanced search was gone. It wasn't — it just moved. Here's the difference, where to find it, and when a builder is worth it.",
  crumb="Advanced vs Regular Search",
  toc=["Regular search","Advanced search","Where to find it on X","What a builder adds"],
  body="""<p>X's search bar and its advanced search are different tools. Most people only ever touch the first one and never learn what the second can do.</p>

<h2 id="regular">Regular search</h2>
<p>Typing into the X search bar runs a ranked, keyword-style match. It's tuned for recency and engagement, applies some personalization, and quietly ignores most operators you type. Good for scrolling a topic. Bad for precision.</p>

<h2 id="advanced">Advanced search</h2>
<p>Advanced search lets you narrow by exact words, accounts, date range, engagement, language and media. It returns matches, not recommendations. That's what makes it useful for research, monitoring and verification.</p>

<h2 id="where">Where to find it on X</h2>
<p>It still exists. From the search results page, use the filters control near the search box to reach the advanced options, or go to <code>x.com/search-advanced</code> directly. It's easy to miss after the rebrand, which is why many people think it was removed.</p>

<h2 id="builder">What a search builder adds</h2>
<p>X's own advanced form works, but it's hidden and its operator coverage is thinner than what the search engine actually supports. A <a href="/">search builder</a> gives you:</p>
<ul>
<li>All <a href="/search-operators/">23 operators</a> in one place, not just the subset X exposes.</li>
<li>Readable form fields instead of syntax you have to memorize.</li>
<li>A live query you can read, edit and copy before you run it.</li>
</ul>
<p>Both are free. The builder just removes the part where you have to remember the syntax.</p>
"""
))

# ---------- 11. tweetstorm alternative / comparison ----------
PAGES.append(dict(
  slug="tweetstorm-alternative",
  title="Tweetstorm.ai Alternative: Free X Advanced Search Builder | TweetQuery",
  desc="Looking for a tweetstorm.ai alternative for advanced search? Compare free X search builders — features, no-login, and what each does best.",
  h1="Tweetstorm.ai Alternative for Advanced Search",
  lede="Tweetstorm.ai is an X account-management suite — AI writing, scheduling, bulk cleanup — that also includes an advanced search builder. If search is all you need, here's how the free options compare.",
  crumb="Tweetstorm Alternative",
  toc=["What TweetStorm.ai is","Feature comparison","When to use which","Other builders"],
  body="""<p>TweetStorm.ai describes itself on its own site as a set of Twitter automation and management tools: an AI tweet generator, a scheduler with a queue and calendar, six bulk cleanup actions via a browser extension, a bookmark manager, and an advanced search builder. It is a paid suite (free plan, then paid tiers) aimed at running a whole X account.</p>

<h2 id="compare">Feature comparison</h2>
<div class="tablewrap card"><table><thead><tr><th>Capability</th><th>TweetStorm.ai</th><th>TweetQuery</th></tr></thead><tbody>
<tr><td>Advanced search builder</td><td>Yes — part of the suite</td><td>Yes — the whole focus</td></tr>
<tr><td>Free, no account</td><td>Free plan requires signup</td><td>No account needed</td></tr>
<tr><td>AI tweet writing</td><td>Yes</td><td>No</td></tr>
<tr><td>Scheduling / queue</td><td>Yes</td><td>No</td></tr>
<tr><td>Bulk delete / cleanup</td><td>Yes (browser extension)</td><td>No</td></tr>
<tr><td>Account management</td><td>Yes</td><td>No</td></tr>
<tr><td>Saved searches</td><td>On paid plans</td><td>Not yet</td></tr>
</tbody></table></div>

<h2 id="which">When to use which</h2>
<ul>
<li><strong>You want to run a whole X account</strong> — post with AI, schedule threads, bulk-clean old posts. That's TweetStorm's territory; it's a good fit.</li>
<li><strong>You just want to search better</strong> — build a precise query, run it, move on, no signup. That's what <a href="/">TweetQuery</a> is for.</li>
</ul>
<p>They overlap on exactly one feature: the advanced search builder. Everything else in TweetStorm is account automation that TweetQuery deliberately does not do.</p>

<h2 id="others">Other builders</h2>
<p>X's own advanced search at <code>x.com/search-advanced</code> is the built-in option — see <a href="/advanced-search-vs-regular/">how it compares to regular search</a>. A handful of other third-party builders exist, but few are free, no-login, and current with the <code>x.com</code> rebrand.</p>
"""
))

# ---------- 12. Search by location ----------
PAGES.append(dict(
  slug="search-by-location",
  title="How to Search Tweets by Location (near: / within:) | TweetQuery",
  desc="Search X (Twitter) for tweets near a place with the near: and within: operators. Radius examples, event coverage and local news workflows.",
  h1="How to Search X by Location",
  lede="Breaking news, local events, on-the-ground footage — location search narrows X to posts near a place. Here's how near: and within: work, and where they fall short.",
  crumb="Search by Location",
  toc=["The two location operators","Search near a city","Events & breaking news","Limitations"],
  body="""<p>Location search is one of X's most under-documented features. It's great for local news and events — with some caveats.</p>

<h2 id="ops">The two location operators</h2>
<ul>
<li><code>near:"San Francisco"</code> — posts geotagged or inferred to be near that place.</li>
<li><code>within:15mi</code> — within a radius of the location. Pair with <code>near:</code>.</li>
</ul>
<p>You can use <code>km</code> instead of <code>mi</code> if you prefer metric.</p>

<h2 id="city">Search near a city</h2>
<pre><code>protest near:"London" within:25mi since:2026-06-01</code></pre>
<p>Combine with a <a href="/search-by-date/">date range</a> and a media filter for on-the-ground footage:</p>
<pre><code>near:"Tokyo" within:30mi filter:videos</code></pre>

<h2 id="events">Events &amp; breaking news</h2>
<p>For fast-moving local stories, stack location with <a href="/search-by-engagement/">engagement</a> to surface the posts with real reach:</p>
<pre><code>near:"your city" within:50mi min_faves:100 -filter:replies</code></pre>

<h2 id="limits">Limitations</h2>
<p>Location search depends on geotags and X's inference, and <strong>most posts are not geotagged</strong>. That means it surfaces a subset of what is actually posted near a place — useful for finding footage, but never a complete record. Treat it as a lead generator, not a census. When the quoting gets fiddly, a <a href="/">search builder</a> with a location field and distance picker keeps it straight.</p>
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
