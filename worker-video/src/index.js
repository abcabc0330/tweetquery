// TweetQuery video resolver Worker
// Resolves a public X (Twitter) post's video(s) and returns direct .mp4 URLs.
// Primary: fxtwitter's public API (well-maintained, structured media).
// Fallback: X syndication endpoint.
// CORS is open so the tools page on tweetquery.pages.dev can call it.

const SYND = "https://cdn.syndication.twimg.com/tweet-result";

export default {
  async fetch(request) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const url = new URL(request.url);
    const path = url.pathname;
    if (!["/api/video", "/api/image", "/api/thread"].includes(path)) {
      return json({ error: "Use /api/video?url=..., /api/image?url=..., or /api/thread?url=..." }, 404, cors);
    }

    const target = url.searchParams.get("url") || "";
    const m = target.match(/(?:x|twitter)\.com\/([A-Za-z0-9_]+)\/status\/(\d+)/);
    if (!m) return json({ error: "Paste a full link like https://x.com/handle/status/123456789" }, 400, cors);
    const [, handle, id] = m;
    if (path === "/api/image") return imageResponse(handle, id, cors);
    if (path === "/api/thread") return threadResponse(handle, id, cors);


    // Primary: fxtwitter public API
    let media = null;
    try {
      const fx = await fetch(`https://api.fxtwitter.com/${handle}/status/${id}`, {
        headers: { "User-Agent": "TweetQuery/1.0", Accept: "application/json" },
      });
      if (fx.ok) {
        const j = await fx.json();
        const all = j && j.tweet && j.tweet.media && j.tweet.media.all;
        if (Array.isArray(all)) media = all;
      }
    } catch (e) { /* fall through to syndication */ }

    // Fallback: X syndication endpoint
    if (!media) {
      try {
        const r = await fetch(`${SYND}?id=${id}&lang=en&token=next`, {
          headers: { "User-Agent": "Mozilla/5.0", Accept: "*/*" },
        });
        if (r.ok) {
          const j = await r.json();
          if (j && Array.isArray(j.mediaDetails)) media = j.mediaDetails;
        }
      } catch (e) { /* give up below */ }
    }

    if (!media) {
      return json({ error: "Could not resolve that post. It may be private, deleted, or have no video." }, 502, cors);
    }

    // Extract highest-bitrate mp4 from each media item
    const videos = [];
    for (const m of media) {
      const vi = m.video_info;
      if (!vi || !Array.isArray(vi.variants)) continue;
      const mp4s = vi.variants.filter((v) => v.content_type === "video/mp4");
      if (!mp4s.length) continue;
      mp4s.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      videos.push({
        url: mp4s[0].url,
        type: "mp4",
        width: vi.width || null,
        height: vi.height || null,
      });
    }

    if (!videos.length) {
      return json({ error: "No video found on that post (it may be images-only or text-only)." }, 404, cors);
    }
    return json({ id, handle, videos }, 200, cors);
  },
};

function json(obj, status, cors) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", ...cors },
  });
}

// Shared fxtwitter fetch for the image and thread endpoints.
async function fetchFxTweet(handle, id) {
  const fx = await fetch(`https://api.fxtwitter.com/${handle}/status/${id}`, {
    headers: { "User-Agent": "TweetQuery/1.0", Accept: "application/json" },
  });
  if (!fx.ok) return null;
  const j = await fx.json();
  return (j && j.tweet) || null;
}

// Original photos attached to a post.
async function imageResponse(handle, id, cors) {
  let tweet = null;
  try { tweet = await fetchFxTweet(handle, id); } catch (e) { /* handled below */ }
  if (!tweet) {
    return json({ error: "Could not resolve that post. It may be private, deleted, or unavailable." }, 502, cors);
  }
  const all = tweet.media && tweet.media.all;
  const images = Array.isArray(all)
    ? all.filter((m) => m && m.type === "photo").map((m) => ({
        url: m.url,
        alt_text: m.alt_text || "",
      }))
    : [];
  if (!images.length) {
    return json({ error: "No images found on that post (it may be a video or text-only)." }, 404, cors);
  }
  return json({ id, handle, images }, 200, cors);
}

// Thread text, one entry per tweet when fxtwitter supplies a thread array.
async function threadResponse(handle, id, cors) {
  let tweet = null;
  try { tweet = await fetchFxTweet(handle, id); } catch (e) { /* handled below */ }
  if (!tweet) {
    return json({ error: "Could not resolve that post. It may be private, deleted, or unavailable." }, 502, cors);
  }
  const hasThread = Array.isArray(tweet.thread) && tweet.thread.length > 0;
  const source = hasThread ? tweet.thread : [tweet];
  const tweets = source.map((t) => {
    if (typeof t === "string") return { text: t, author: handle };
    const author = t.author && (t.author.screen_name || t.author.user_name || t.author.name);
    return { text: t.text || "", author: author || handle };
  });
  const result = { id, handle, tweets };
  if (!hasThread) {
    result.note = "This post has no thread data; returning the single tweet.";
  }
  return json(result, 200, cors);
}
