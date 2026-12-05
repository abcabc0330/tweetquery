/*
 * TweetQuery Bulk Actions — page-world companion injected by content.js.
 *
 * Observes X's own GraphQL requests, remembers their current URL, query ID,
 * method, headers and body shape in memory, and can replay one request on
 * demand. Runs in the page's MAIN world so it can wrap window.fetch and XHR.
 * It never posts header values, cookies or any other credential off-page.
 */

(function () {
  'use strict';

  var CHANNEL = 'tweetquery.bulk.v1';
  var templates = new Map();
  var announced = new Set();

  function parseGraphQLUrl(rawUrl) {
    try {
      var u = new URL(String(rawUrl), location.href);
      if (!/(^|\.)x\.com$|(^|\.)twitter\.com$/.test(u.hostname)) return null;
      var match = u.pathname.match(/^\/i\/api\/graphql\/([^/]+)\/([^/?#]+)/);
      if (!match) return null;
      return {
        queryId: decodeURIComponent(match[1]),
        op: decodeURIComponent(match[2]),
        url: u.pathname + u.search
      };
    } catch (error) {
      return null;
    }
  }

  function getCookie(name) {
    var parts = document.cookie ? document.cookie.split(';') : [];
    for (var i = 0; i < parts.length; i++) {
      var pair = parts[i].trim();
      var eq = pair.indexOf('=');
      if (eq > 0 && decodeURIComponent(pair.slice(0, eq).trim()) === name) {
        return decodeURIComponent(pair.slice(eq + 1));
      }
    }
    return null;
  }

  function headerMap(input) {
    var out = {};
    if (!input) return out;
    if (typeof Headers !== 'undefined' && input instanceof Headers) {
      input.forEach(function (value, key) { out[String(key).toLowerCase()] = String(value); });
    } else if (Array.isArray(input)) {
      input.forEach(function (pair) {
        if (Array.isArray(pair) && pair.length >= 2) {
          out[String(pair[0]).toLowerCase()] = String(pair[1]);
        }
      });
    } else if (typeof input === 'object') {
      Object.keys(input).forEach(function (key) {
        out[key.toLowerCase()] = String(input[key]);
      });
    }
    return out;
  }

  // Page requests may carry headers that fetch() itself must set.
  var BLOCKED_HEADERS = {
    cookie: true,
    'content-length': true,
    host: true,
    origin: true,
    referer: true,
    'accept-encoding': true,
    connection: true,
    'proxy-authorization': true
  };

  function replayHeaders(input) {
    var out = {};
    Object.keys(input || {}).forEach(function (key) {
      var lower = key.toLowerCase();
      if (!BLOCKED_HEADERS[lower] && lower.indexOf('sec-') !== 0) {
        out[lower] = input[key];
      }
    });
    return out;
  }

  function variableKeys(itemKind) {
    return itemKind === 'user'
      ? ['user_id', 'userId', 'id']
      : ['tweet_id', 'tweetId', 'id'];
  }

  function setVariable(variables, itemKind, id) {
    var keys = variableKeys(itemKind);
    for (var i = 0; i < keys.length; i++) {
      if (Object.prototype.hasOwnProperty.call(variables, keys[i])) {
        variables[keys[i]] = id;
        return;
      }
    }
    variables[keys[0]] = id;
  }

  function buildBody(template, itemKind, id) {
    var body = template.body;
    if (!body) return null;
    try {
      var json = JSON.parse(body);
      if (json && typeof json === 'object') {
        if (!json.variables || typeof json.variables !== 'object') json.variables = {};
        setVariable(json.variables, itemKind, id);
        if (json.queryId) json.queryId = template.queryId;
        return JSON.stringify(json);
      }
    } catch (error) {
      // Fall through to the textual fallback below.
    }
    var names = variableKeys(itemKind).join('|');
    var pattern = new RegExp('("(?:' + names + ')"\\s*:\\s*")[^"]*(")', 'g');
    if (!pattern.test(body)) {
      throw new Error('Could not adapt the captured request body. Perform the action once manually and retry.');
    }
    pattern.lastIndex = 0;
    return body.replace(pattern, function (all, prefix, suffix) {
      return prefix + id + suffix;
    });
  }

  function buildUrl(template, itemKind, id) {
    var u = new URL(template.url, location.href);
    var raw = u.searchParams.get('variables');
    if (!raw) return template.url;
    try {
      var vars = JSON.parse(raw);
      if (vars && typeof vars === 'object') {
        setVariable(vars, itemKind, id);
        u.searchParams.set('variables', JSON.stringify(vars));
      }
    } catch (error) {
      // Leave the captured URL untouched if its variables are not JSON.
    }
    return u.pathname + u.search;
  }

  function announce(op, queryId) {
    var key = op + '|' + queryId;
    if (announced.has(key)) return;
    announced.add(key);
    // Only the operation name and query ID cross the world boundary.
    window.postMessage({
      __tq: CHANNEL,
      kind: 'DISCOVERED',
      op: op,
      queryId: queryId
    }, '*');
  }

  function capture(detail) {
    if (!detail || typeof detail.url !== 'string') return;
    var info = parseGraphQLUrl(detail.url);
    if (!info) return;
    templates.set(info.op, {
      op: info.op,
      queryId: info.queryId,
      url: info.url,
      method: detail.method || 'POST',
      headers: headerMap(detail.headers),
      body: typeof detail.body === 'string' ? detail.body : null
    });
    announce(info.op, info.queryId);
  }

  function findTemplate(aliases) {
    var list = Array.isArray(aliases) ? aliases : [];
    for (var i = 0; i < list.length; i++) {
      if (templates.has(list[i])) return templates.get(list[i]);
    }
    return null;
  }

  async function perform(payload) {
    var template = findTemplate(payload.opAliases);
    if (!template) return { ok: false, error: 'NO_ENDPOINT' };

    var headers = replayHeaders(template.headers);
    var ct0 = getCookie('ct0');
    if (ct0) headers['x-csrf-token'] = ct0;
    if (!headers['content-type']) headers['content-type'] = 'application/json';
    if (!headers['x-twitter-auth-type']) headers['x-twitter-auth-type'] = 'OAuth2Session';
    if (!headers['x-twitter-active-user']) headers['x-twitter-active-user'] = 'yes';

    var method = String(template.method || 'POST').toUpperCase();
    var url = template.url;
    var body = null;
    if (method === 'GET') {
      url = buildUrl(template, payload.itemKind, payload.id);
    } else {
      body = buildBody(template, payload.itemKind, payload.id);
    }

    var response = await fetch(url, {
      method: method,
      headers: headers,
      body: body,
      credentials: 'include',
      mode: 'cors'
    });

    var reset = response.headers.get('x-rate-limit-reset');
    var remaining = response.headers.get('x-rate-limit-remaining');
    return {
      ok: response.ok,
      status: response.status,
      rateLimitReset: reset ? Number(reset) : null,
      rateLimited: response.status === 429 ||
        (remaining !== null && Number(remaining) <= 0)
    };
  }

  function respond(requestId, result) {
    // Only a status and an error string are posted back — never headers.
    window.postMessage({
      __tq: CHANNEL,
      kind: 'RESULT',
      requestId: requestId,
      result: result
    }, '*');
  }

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (event.source !== window || !data || data.__tq !== CHANNEL || data.kind !== 'PERFORM') return;
    perform(data).then(function (result) {
      respond(data.requestId, result);
    }).catch(function (error) {
      respond(data.requestId, {
        ok: false,
        status: 0,
        error: (error && error.message) ? error.message : 'Request failed'
      });
    });
  });

  var originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function (input, init) {
      try {
        var url = typeof input === 'string' ? input : ((input && input.url) || '');
        capture({
          url: url,
          method: (init && init.method) || (input && input.method) || 'GET',
          headers: (init && init.headers) || (input && input.headers),
          body: (init && typeof init.body === 'string') ? init.body : null
        });
      } catch (error) {
        // Observing must never break the page.
      }
      return originalFetch.apply(this, arguments);
    };
  }

  var XHR = window.XMLHttpRequest;
  if (XHR && XHR.prototype) {
    var originalOpen = XHR.prototype.open;
    var originalSend = XHR.prototype.send;
    var originalSetHeader = XHR.prototype.setRequestHeader;

    XHR.prototype.open = function (method, url) {
      try {
        this.__tqMeta = { method: method || 'GET', url: String(url), headers: {} };
      } catch (error) {
        // Ignore.
      }
      return originalOpen.apply(this, arguments);
    };
    XHR.prototype.setRequestHeader = function (name, value) {
      try {
        if (this.__tqMeta) {
          this.__tqMeta.headers[String(name).toLowerCase()] = String(value);
        }
      } catch (error) {
        // Ignore.
      }
      return originalSetHeader.apply(this, arguments);
    };
    XHR.prototype.send = function (body) {
      try {
        if (this.__tqMeta) {
          capture({
            url: this.__tqMeta.url,
            method: this.__tqMeta.method,
            headers: this.__tqMeta.headers,
            body: typeof body === 'string' ? body : null
          });
        }
      } catch (error) {
        // Ignore.
      }
      return originalSend.apply(this, arguments);
    };
  }
})();
