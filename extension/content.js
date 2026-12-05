/*
 * TweetQuery Bulk Actions — content script (isolated world).
 *
 * Owns chrome.runtime messaging, the run loop, rate limiting and progress
 * reporting. The page-world companion (interceptor.js) observes X's own
 * GraphQL traffic and performs the replayed requests. The two halves talk
 * only through window.postMessage on a private channel. No credentials are
 * ever posted across that channel, logged, or sent anywhere but x.com.
 */

(function () {
  'use strict';

  var CHANNEL = 'tweetquery.bulk.v1';
  var discovered = new Map();
  var pending = new Map();
  var requestCounter = 0;
  var currentRun = null;

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (event.source !== window || !data || data.__tq !== CHANNEL) return;
    if (data.kind === 'DISCOVERED') {
      discovered.set(data.op, data.queryId);
    } else if (data.kind === 'RESULT') {
      var resolve = pending.get(data.requestId);
      if (resolve) {
        pending.delete(data.requestId);
        resolve(data.result || { ok: false, error: 'Empty response from page' });
      }
    }
  });

  function findOp(aliases) {
    var list = Array.isArray(aliases) ? aliases : [];
    for (var i = 0; i < list.length; i++) {
      if (discovered.has(list[i])) return list[i];
    }
    return null;
  }

  function requestAction(opAliases, itemKind, id) {
    return new Promise(function (resolve) {
      var requestId = ++requestCounter;
      var timer = setTimeout(function () {
        if (pending.has(requestId)) {
          pending.delete(requestId);
          resolve({ ok: false, error: 'Request timed out' });
        }
      }, 20000);
      pending.set(requestId, function (result) {
        clearTimeout(timer);
        resolve(result);
      });
      window.postMessage({
        __tq: CHANNEL,
        kind: 'PERFORM',
        requestId: requestId,
        opAliases: opAliases,
        itemKind: itemKind,
        id: String(id)
      }, '*');
    });
  }

  function postProgress(payload) {
    try {
      var promise = chrome.runtime.sendMessage({ type: 'RUN_PROGRESS', payload: payload });
      if (promise && typeof promise.catch === 'function') promise.catch(function () {});
    } catch (error) {
      // Popup may be closed; nothing to update.
    }
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function waitCancellable(ms) {
    var end = Date.now() + ms;
    while (Date.now() < end) {
      if (!currentRun || !currentRun.active || currentRun.stop) return false;
      await sleep(Math.min(1000, end - Date.now()));
    }
    return !!(currentRun && currentRun.active && !currentRun.stop);
  }

  function shortId(id) {
    var text = String(id);
    return text.length > 12 ? text.slice(0, 12) + '…' : text;
  }

  async function runQueue(run) {
    var settings = run.settings || {};
    var actions = run.actions;
    var total = actions.reduce(function (sum, action) { return sum + action.ids.length; }, 0);
    var processed = 0;
    var skipped = 0;
    var errors = 0;
    var consecutiveErrors = 0;
    var dryRun = !!settings.dryRun;
    var rpm = Math.max(1, Math.min(60, Number(settings.itemsPerMinute) || 10));
    var baseDelay = 60000 / rpm;

    postProgress({
      processed: 0, total: total, skipped: 0, errors: 0,
      line: 'Run started (' + (dryRun ? 'dry run — no changes will be made' : 'live') + ').',
      done: false
    });

    var finished = false;
    for (var a = 0; a < actions.length && !finished; a++) {
      var action = actions[a];
      for (var i = 0; i < action.ids.length; i++) {
        if (!currentRun || !currentRun.active || currentRun.stop) {
          finished = true;
          break;
        }
        var id = action.ids[i];
        if (processed > 0) {
          var jittered = baseDelay * (0.7 + Math.random() * 0.6); // ±30%
          if (!(await waitCancellable(jittered))) {
            finished = true;
            break;
          }
        }

        var result;
        if (dryRun) {
          result = { ok: true, dry: true };
        } else {
          result = await requestAction(action.opAliases, action.itemKind, id);
          var attempts = 0;
          while (!result.ok && result.rateLimited && attempts < 2) {
            attempts++;
            var waitMs = result.rateLimitReset
              ? Math.max(1000, Math.min(result.rateLimitReset * 1000 - Date.now() + 2000, 300000))
              : 30000;
            postProgress({
              processed: processed, total: total, skipped: skipped, errors: errors,
              line: 'Rate limited by X. Pausing ' + Math.ceil(waitMs / 1000) + 's…',
              done: false
            });
            if (!(await waitCancellable(waitMs))) {
              finished = true;
              break;
            }
            result = await requestAction(action.opAliases, action.itemKind, id);
          }
          if (finished) break;
        }

        processed++;
        var line;
        if (result.ok) {
          consecutiveErrors = 0;
          line = (dryRun ? 'Preview' : 'Done') + ' · ' + action.label + ' · ' + shortId(id) +
            (dryRun ? ' (no change made)' : '');
        } else if (result.status === 404) {
          skipped++;
          consecutiveErrors = 0;
          line = 'Skipped · ' + action.label + ' · ' + shortId(id) + ' (no longer available)';
        } else {
          errors++;
          consecutiveErrors++;
          line = 'Failed · ' + action.label + ' · ' + shortId(id) +
            (result.error ? ' · ' + result.error : ' · HTTP ' + result.status);
        }
        postProgress({ processed: processed, total: total, skipped: skipped, errors: errors, line: line, done: false });

        if (consecutiveErrors >= 5) {
          postProgress({
            processed: processed, total: total, skipped: skipped, errors: errors,
            line: 'Stopped after 5 consecutive errors. Reload x.com and retry.',
            done: true
          });
          if (currentRun) currentRun.active = false;
          return;
        }
      }
    }

    postProgress({
      processed: processed, total: total, skipped: skipped, errors: errors,
      line: 'Run complete.' + (dryRun ? ' No changes were made.' : ''),
      done: true
    });
    if (currentRun) currentRun.active = false;
  }

  async function startRun(run) {
    if (currentRun && currentRun.active) {
      return { ok: false, error: 'A run is already in progress.' };
    }
    if (!run || !Array.isArray(run.actions) || !run.actions.length) {
      return { ok: false, error: 'Select at least one action with items.' };
    }
    var settings = run.settings || {};
    if (!settings.dryRun) {
      var missing = run.actions.filter(function (action) {
        return !findOp(action.opAliases);
      }).map(function (action) { return action.label; });
      if (missing.length) {
        return {
          ok: false,
          error: 'Open x.com, scroll your timeline, then retry. Also perform these actions once manually so TweetQuery can learn their current GraphQL endpoints: ' + missing.join(', ') + '.'
        };
      }
    }
    currentRun = { active: true, stop: false };
    runQueue(run).catch(function (error) {
      postProgress({
        line: 'Run failed: ' + ((error && error.message) || 'unknown error'),
        done: true
      });
      if (currentRun) currentRun.active = false;
    });
    return { ok: true };
  }

  chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    if (!message || typeof message.type !== 'string') return;
    if (message.type === 'PING') {
      sendResponse({ ok: true, endpoints: Array.from(discovered.keys()) });
      return true;
    }
    if (message.type === 'START_RUN') {
      startRun(message.run).then(sendResponse);
      return true;
    }
    if (message.type === 'STOP_RUN') {
      if (currentRun) currentRun.stop = true;
      sendResponse({ ok: true });
      return true;
    }
  });
})();
