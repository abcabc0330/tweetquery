// TweetQuery video resolver Worker
// Resolves a public X (Twitter) post's video(s) and returns direct .mp4 URLs.
// Primary: fxtwitter's public API (well-maintained, structured media).
// Fallback: X syndication endpoint.
// CORS is open so the tools page on tweetquery.pages.dev can call it.
// Also serves an MCP (Streamable HTTP / JSON-RPC 2.0) endpoint at /mcp.

const SYND = "https://cdn.syndication.twimg.com/tweet-result";

export default {
  async fetch(request) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,Mcp-Session-Id,Mcp-Protocol-Version",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const url = new URL(request.url);
    const path = url.pathname;
    if (path === "/mcp") return handleMcp(request, cors);

    if (!["/api/video", "/api/image", "/api/thread"].includes(path)) {
      return json({ error: "Use /api/video?url=..., /api/image?url=..., /api/thread?url=..., or POST /mcp" }, 404, cors);
    }

    const target = url.searchParams.get("url") || "";
    const m = target.match(/(?:x|twitter)\.com\/([A-Za-z0-9_]+)\/status\/(\d+)/);
    if (!m) return json({ error: "Paste a full link like https://x.com/handle/status/123456789" }, 400, cors);
    const [, handle, id] = m;
    if (path === "/api/image") return imageResponse(handle, id, cors);
    if (path === "/api/thread") return threadResponse(handle, id, cors);

    // Video: fxtwitter first, then the X syndication endpoint.
    const media = await resolveMedia(handle, id);
    if (!media) {
      return json({ error: "Could not resolve that post. It may be private, deleted, or have no video." }, 502, cors);
    }

    // Extract highest-bitrate mp4 from each media item
    const videos = extractVideos(media);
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

// Shared fxtwitter fetch for the image and thread endpoints and the MCP tools.
async function fetchFxTweet(handle, id) {
  const fx = await fetch(`https://api.fxtwitter.com/${handle}/status/${id}`, {
    headers: { "User-Agent": "TweetQuery/1.0", Accept: "application/json" },
  });
  if (!fx.ok) return null;
  const j = await fx.json();
  return (j && j.tweet) || null;
}

// fxtwitter post, or null on network/HTTP failure.
async function resolvePost(handle, id) {
  try {
    return await fetchFxTweet(handle, id);
  } catch (e) {
    return null;
  }
}

// Media attached to a post: fxtwitter first, then X syndication for video.
async function resolveMedia(handle, id) {
  const tweet = await resolvePost(handle, id);
  const all = tweet && tweet.media && tweet.media.all;
  if (Array.isArray(all)) return all;
  try {
    const r = await fetch(`${SYND}?id=${id}&lang=en&token=next`, {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "*/*" },
    });
    if (r.ok) {
      const j = await r.json();
      if (j && Array.isArray(j.mediaDetails)) return j.mediaDetails;
    }
  } catch (e) { /* give up below */ }
  return null;
}

function extractVideos(media) {
  const videos = [];
  for (const m of media || []) {
    const vi = m && m.video_info;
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
  return videos;
}

// Original photos attached to a post.
async function imageResponse(handle, id, cors) {
  const tweet = await resolvePost(handle, id);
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
  const tweet = await resolvePost(handle, id);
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

// ---------------------------------------------------------------------------
// MCP server (Streamable HTTP, protocol version 2025-03-26)
// ---------------------------------------------------------------------------

const MCP_TOOLS = [
  {
    name: "get_tweet",
    description: "Fetch a public X/Twitter post by URL: text, author, and public engagement metrics.",
    inputSchema: {
      type: "object",
      properties: { url: { type: "string", description: "Full post URL, e.g. https://x.com/handle/status/123456789" } },
      required: ["url"],
    },
  },
  {
    name: "get_thread",
    description: "Fetch every tweet in a public X/Twitter thread by post URL. Returns one tweet when the post has no thread.",
    inputSchema: {
      type: "object",
      properties: { url: { type: "string", description: "Full post URL, e.g. https://x.com/handle/status/123456789" } },
      required: ["url"],
    },
  },
  {
    name: "count_chars",
    description: "Count text the way X does: URLs count as 23 characters, CJK and emoji as 2, everything else as 1.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string", description: "Text to count" } },
      required: ["text"],
    },
  },
  {
    name: "split_thread",
    description: "Split long text into an array of X-sized chunks of at most 280 weighted characters, breaking at word boundaries. Optional 1/N numbering.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Text to split" },
        numbering: { type: "boolean", description: "Append ' 1/N' style numbering to each chunk" },
      },
      required: ["text"],
    },
  },
  {
    name: "get_video",
    description: "List direct video URLs found on a public X/Twitter post, highest bitrate first.",
    inputSchema: {
      type: "object",
      properties: { url: { type: "string", description: "Full post URL, e.g. https://x.com/handle/status/123456789" } },
      required: ["url"],
    },
  },
  {
    name: "get_images",
    description: "List original image URLs (and alt text) found on a public X/Twitter post.",
    inputSchema: {
      type: "object",
      properties: { url: { type: "string", description: "Full post URL, e.g. https://x.com/handle/status/123456789" } },
      required: ["url"],
    },
  },
];

async function handleMcp(request, cors) {
  const sessionId = request.headers.get("Mcp-Session-Id");
  const headers = { ...cors };
  if (sessionId) headers["Mcp-Session-Id"] = sessionId;

  if (request.method !== "POST") {
    return new Response("Use POST for MCP JSON-RPC requests.\n", {
      status: 405,
      headers: { ...headers, "Allow": "POST", "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return mcpJson(rpcError(null, -32700, "Parse error"), headers);
  }

  const isBatch = Array.isArray(body);
  const responses = [];
  for (const item of (isBatch ? body : [body])) {
    const response = await mcpDispatch(item);
    if (response) responses.push(response);
  }
  if (!responses.length) return new Response(null, { status: 202, headers });
  return mcpJson(isBatch ? responses : responses[0], headers);
}

function mcpJson(body, headers) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

function rpcOk(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

async function mcpDispatch(req) {
  if (!req || typeof req !== "object" || Array.isArray(req) || req.jsonrpc !== "2.0" || typeof req.method !== "string") {
    return rpcError(null, -32600, "Invalid Request");
  }
  const hasId = Object.prototype.hasOwnProperty.call(req, "id");
  const id = hasId ? req.id : null;
  if (!hasId || req.method.startsWith("notifications/")) return null; // notification: 202, no body

  switch (req.method) {
    case "initialize":
      return rpcOk(id, {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "tweetquery", version: "1.0.0" },
      });
    case "ping":
      return rpcOk(id, {});
    case "tools/list":
      return rpcOk(id, { tools: MCP_TOOLS });
    case "tools/call": {
      const params = req.params;
      const name = params && params.name;
      if (typeof name !== "string") return rpcError(id, -32602, "Missing tool name");
      if (!MCP_TOOLS.some((t) => t.name === name)) return rpcError(id, -32602, `Unknown tool: ${name}`);
      const args = params && params.arguments !== undefined ? params.arguments : {};
      if (!args || typeof args !== "object" || Array.isArray(args)) {
        return rpcError(id, -32602, "arguments must be an object");
      }
      try {
        const result = await callMcpTool(name, args);
        return rpcOk(id, { content: [{ type: "text", text: JSON.stringify(result) }] });
      } catch (e) {
        return rpcOk(id, {
          content: [{ type: "text", text: e && e.message ? e.message : String(e) }],
          isError: true,
        });
      }
    }
    default:
      return rpcError(id, -32601, "Method not found");
  }
}

async function callMcpTool(name, args) {
  switch (name) {
    case "get_tweet": {
      const { handle, id } = parseTarget(requireString(args, "url"));
      const tweet = await resolvePost(handle, id);
      if (!tweet) throw new Error("Could not resolve that post. It may be private, deleted, or unavailable.");
      const author = tweet.author || {};
      return {
        url: `https://x.com/${handle}/status/${id}`,
        text: tweet.text || "",
        author: author.screen_name || author.user_name || handle,
        name: author.name || "",
        metrics: {
          likes: numOrNull(tweet.likes !== undefined ? tweet.likes : tweet.favorite_count),
          retweets: numOrNull(tweet.retweets !== undefined ? tweet.retweets : tweet.retweet_count),
          replies: numOrNull(tweet.replies !== undefined ? tweet.replies : tweet.reply_count),
          views: numOrNull(tweet.views !== undefined ? tweet.views : tweet.view_count),
        },
      };
    }
    case "get_thread": {
      const { handle, id } = parseTarget(requireString(args, "url"));
      const tweet = await resolvePost(handle, id);
      if (!tweet) throw new Error("Could not resolve that post. It may be private, deleted, or unavailable.");
      const hasThread = Array.isArray(tweet.thread) && tweet.thread.length > 0;
      const source = hasThread ? tweet.thread : [tweet];
      const tweets = source.map((t) => {
        if (typeof t === "string") return { text: t, author: handle };
        const author = t.author && (t.author.screen_name || t.author.user_name || t.author.name);
        return { text: t.text || "", author: author || handle };
      });
      const result = { url: `https://x.com/${handle}/status/${id}`, count: tweets.length, tweets };
      if (!hasThread) result.note = "This post has no thread data; returning the single tweet.";
      return result;
    }
    case "get_video": {
      const { handle, id } = parseTarget(requireString(args, "url"));
      const media = await resolveMedia(handle, id);
      if (!media) throw new Error("Could not resolve that post. It may be private, deleted, or have no video.");
      const videos = extractVideos(media);
      if (!videos.length) throw new Error("No video found on that post (it may be images-only or text-only).");
      return { url: `https://x.com/${handle}/status/${id}`, videos };
    }
    case "get_images": {
      const { handle, id } = parseTarget(requireString(args, "url"));
      const tweet = await resolvePost(handle, id);
      if (!tweet) throw new Error("Could not resolve that post. It may be private, deleted, or unavailable.");
      const all = tweet.media && tweet.media.all;
      const images = Array.isArray(all)
        ? all.filter((m) => m && m.type === "photo").map((m) => ({ url: m.url, alt_text: m.alt_text || "" }))
        : [];
      if (!images.length) throw new Error("No images found on that post (it may be a video or text-only).");
      return { url: `https://x.com/${handle}/status/${id}`, images };
    }
    case "count_chars": {
      const text = requireString(args, "text");
      const count = countWeighted(text);
      return { count, limit: 280, remaining: Math.max(0, 280 - count), over: Math.max(0, count - 280) };
    }
    case "split_thread": {
      const text = requireString(args, "text");
      return splitThread(text, args.numbering === true);
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

function parseTarget(target) {
  const m = String(target).match(/(?:x|twitter)\.com\/([A-Za-z0-9_]+)\/status\/(\d+)/);
  if (!m) throw new Error("Paste a full link like https://x.com/handle/status/123456789");
  return { handle: m[1], id: m[2] };
}

function requireString(args, key) {
  const value = args[key];
  if (typeof value !== "string" || !value.trim()) throw new Error(`${key} must be a non-empty string`);
  return value.trim();
}

function numOrNull(value) {
  if (value === undefined || value === null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

// X-weighted character count: URLs 23, CJK/emoji 2, everything else 1.
// Mirrors the counter on the tools page so both surfaces agree.
function countWeighted(s) {
  if (!s) return 0;
  s = String(s).replace(/https?:\/\/[^\s<>"']+|www\.[^\s<>"']+/gi, "\u0001");
  let n = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (cp === 1) { n += 23; continue; }
    if (cp === 0xFE0F || cp === 0x200D) continue;
    if ((cp >= 0x1100 && cp <= 0x115F) || (cp >= 0x2E80 && cp <= 0xA4CF) || (cp >= 0xAC00 && cp <= 0xD7A3) ||
        (cp >= 0xF900 && cp <= 0xFAFF) || (cp >= 0xFE10 && cp <= 0xFE6F) || (cp >= 0xFF00 && cp <= 0xFF60) ||
        (cp >= 0xFFE0 && cp <= 0xFFE6) || (cp >= 0x2600 && cp <= 0x27BF) || (cp >= 0x1F000 && cp <= 0x1FAFF) ||
        (cp >= 0x20000 && cp <= 0x3FFFD)) n += 2;
    else n += 1;
  }
  return n;
}

function splitRaw(text, limit) {
  const out = [];
  let cur = "";
  const flush = () => { if (cur) { out.push(cur); cur = ""; } };
  for (const tok of String(text).split(/\s+/).filter(Boolean)) {
    if (countWeighted(tok) > limit) {
      flush();
      let piece = "";
      for (const ch of tok) {
        if (piece && countWeighted(piece + ch) > limit) { out.push(piece); piece = ch; }
        else piece += ch;
      }
      if (piece) out.push(piece);
      continue;
    }
    const next = cur ? cur + " " + tok : tok;
    if (countWeighted(next) <= limit) cur = next;
    else { flush(); cur = tok; }
  }
  flush();
  return out;
}

function splitThread(text, numbering) {
  let reserve = numbering ? 8 : 0;
  let parts = splitRaw(text, 280 - reserve);
  if (numbering) {
    const need = 2 * String(parts.length).length + 2;
    if (need > reserve) { reserve = need; parts = splitRaw(text, 280 - reserve); }
    const total = parts.length;
    parts = parts.map((p, i) => p + " " + (i + 1) + "/" + total);
  }
  return parts;
}
