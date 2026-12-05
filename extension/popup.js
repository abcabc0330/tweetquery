/*
 * TweetQuery Bulk Actions — popup control panel.
 * Export files are parsed locally; no file contents leave this page.
 */

'use strict';

var ACTIONS = [
  { id: 'deleteTweets', label: 'Delete tweets', itemKind: 'tweet', opAliases: ['DeleteTweet'], sources: ['tweetHeaders', 'tweets'] },
  { id: 'deleteLikes', label: 'Delete likes', itemKind: 'tweet', opAliases: ['UnfavoriteTweet'], sources: ['like'] },
  { id: 'unfollowAll', label: 'Unfollow all', itemKind: 'user', opAliases: ['Unfollow', 'UnfollowUser'], sources: ['following'] },
  { id: 'bulkLike', label: 'Bulk like', itemKind: 'tweet', opAliases: ['FavoriteTweet'], sources: ['tweets', 'tweetHeaders'] },
  { id: 'bulkFollow', label: 'Bulk follow', itemKind: 'user', opAliases: ['Follow'], sources: ['following'] },
  { id: 'bulkRetweet', label: 'Bulk retweet', itemKind: 'tweet', opAliases: ['CreateRetweet', 'Retweet'], sources: ['tweets', 'tweetHeaders'] }
];

var datasets = { tweetHeaders: [], tweets: [], like: [], following: [] };
var logs = [];
var running = false;

var els = {
  actions: document.getElementById('actions'),
  runSelected: document.getElementById('runSelected'),
  rpm: document.getElementById('rpm'),
  rpmValue: document.getElementById('rpmValue'),
  dryRun: document.getElementById('dryRun'),
  maxItems: document.getElementById('maxItems'),
  processed: document.getElementById('statProcessed'),
  total: document.getElementById('statTotal'),
  skipped: document.getElementById('statSkipped'),
  errors: document.getElementById('statErrors'),
  progress: document.getElementById('progress'),
  progressBar: document.getElementById('progressBar'),
  log: document.getElementById('log'),
  stopBtn: document.getElementById('stopBtn'),
  endpointStatus: document.getElementById('endpointStatus')
};

function send(message) {
  return new Promise(function (resolve, reject) {
    try {
      var maybePromise = chrome.runtime.sendMessage(message, function (response) {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve(response);
      });
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(resolve).catch(function () {});
      }
    } catch (error) {
      reject(error);
    }
  });
}

function queryActiveTab() {
  return new Promise(function (resolve, reject) {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
      else resolve(tabs && tabs[0]);
    });
  });
}

function isXUrl(url) {
  return typeof url === 'string' && /^https:\/\/(www\.)?(x|twitter)\.com\//.test(url);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function parseExport(text) {
  var start = text.indexOf('window.YTD');
  if (start === -1) throw new Error('not an X export file');
  var eq = text.indexOf('=', start);
  if (eq === -1) throw new Error('missing assignment');
  var raw = text.slice(eq + 1).trim();
  while (raw.charAt(raw.length - 1) === ';') raw = raw.slice(0, -1).trim();
  var rows = JSON.parse(raw);
  if (!Array.isArray(rows)) throw new Error('expected a JSON array');
  return rows;
}

function extractIds(key, rows) {
  var result = [];
  var seen = new Set();
  rows.forEach(function (row) {
    var value;
    if (key === 'tweetHeaders') value = row && row.tweet && row.tweet.tweet_id;
    else if (key === 'tweets') value = row && row.tweet && row.tweet.id_str;
    else if (key === 'like') value = row && row.like && row.like.tweetId;
    else if (key === 'following') value = row && row.following && row.following.user_id;
    if (value !== undefined && value !== null && value !== '') {
      var id = String(value);
      if (!seen.has(id)) {
        seen.add(id);
        result.push(id);
      }
    }
  });
  return result;
}

function idsFor(action) {
  var result = [];
  var seen = new Set();
  action.sources.forEach(function (key) {
    (datasets[key] || []).forEach(function (id) {
      if (!seen.has(id)) {
        seen.add(id);
        result.push(id);
      }
    });
  });
  return result;
}

function setStatus(fileKey, text, kind) {
  var node = document.getElementById('status-' + fileKey);
  node.textContent = text;
  node.className = 'status' + (kind ? ' ' + kind : '');
}

function setEndpointStatus(text, kind) {
  els.endpointStatus.textContent = text;
  els.endpointStatus.className = 'status' + (kind ? ' ' + kind : '');
}

function logLine(text, isError) {
  var now = new Date();
  var time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  logs.push({ text: time + '  ' + text, error: !!isError });
  if (logs.length > 20) logs.shift();
  renderLog();
}

function renderLog() {
  els.log.textContent = '';
  if (!logs.length) {
    var empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No actions yet.';
    els.log.appendChild(empty);
    return;
  }
  logs.forEach(function (entry) {
    var line = document.createElement('div');
    if (entry.error) line.className = 'error';
    line.textContent = entry.text;
    els.log.appendChild(line);
  });
  els.log.scrollTop = els.log.scrollHeight;
}

function renderActions() {
  ACTIONS.forEach(function (action) {
    var row = document.createElement('div');
    row.className = 'action';

    var label = document.createElement('label');
    var checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = action.id;
    checkbox.checked = false;
    var name = document.createElement('span');
    name.textContent = action.label;
    label.appendChild(checkbox);
    label.appendChild(name);

    var count = document.createElement('span');
    count.className = 'count';
    count.id = 'count-' + action.id;
    count.textContent = '0 IDs';

    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Start';
    button.id = 'start-' + action.id;
    button.disabled = true;
    button.addEventListener('click', function () { startRun([action.id]); });

    row.appendChild(label);
    row.appendChild(count);
    row.appendChild(button);
    els.actions.appendChild(row);
  });
}

function updateActionCounts() {
  ACTIONS.forEach(function (action) {
    var count = idsFor(action).length;
    document.getElementById('count-' + action.id).textContent = count + ' IDs';
    document.getElementById('start-' + action.id).disabled = running || count === 0;
  });
  var anySelected = Array.prototype.some.call(
    document.querySelectorAll('.action input[type="checkbox"]:checked'),
    function (checkbox) {
      var action = ACTIONS.find(function (item) { return item.id === checkbox.value; });
      return !!action && idsFor(action).length > 0;
    }
  );
  els.runSelected.disabled = running || !anySelected;
}

function setControlsEnabled(enabled) {
  running = !enabled;
  updateActionCounts();
}

async function handleFile(fileKey, file) {
  if (!file) return;
  try {
    var text = await file.text();
    var rows = parseExport(text);
    var ids = extractIds(fileKey, rows);
    datasets[fileKey] = ids;
    setStatus(fileKey, ids.length + ' IDs found', 'ok');
    logLine('Loaded ' + file.name + ' (' + ids.length + ' IDs).');
  } catch (error) {
    datasets[fileKey] = [];
    setStatus(fileKey, 'Could not parse file', 'bad');
    logLine('Could not read ' + file.name + ': ' + error.message, true);
  }
  updateActionCounts();
}

function buildRun(actionIds) {
  var rpm = clamp(Number(els.rpm.value) || 10, 1, 60);
  var dryRun = els.dryRun.checked;
  var maxItems = clamp(Number(els.maxItems.value) || 100, 1, 1000);
  var remaining = maxItems;
  var actions = [];

  ACTIONS.forEach(function (action) {
    if (actionIds.indexOf(action.id) === -1 || remaining <= 0) return;
    var ids = idsFor(action).slice(0, remaining);
    if (!ids.length) return;
    actions.push({
      id: action.id,
      label: action.label,
      itemKind: action.itemKind,
      opAliases: action.opAliases,
      ids: ids
    });
    remaining -= ids.length;
  });

  if (!actions.length) return null;
  return {
    settings: { itemsPerMinute: rpm, dryRun: dryRun, maxItems: maxItems },
    actions: actions
  };
}

async function startRun(actionIds) {
  if (running) return;
  var run = buildRun(actionIds);
  if (!run) {
    logLine('Load an export file and select an action with items first.', true);
    return;
  }
  var tab;
  try {
    tab = await queryActiveTab();
  } catch (error) {
    logLine(error.message, true);
    return;
  }
  if (!isXUrl(tab && tab.url)) {
    logLine('Open x.com or twitter.com in the active tab and stay logged in.', true);
    return;
  }
  if (!run.settings.dryRun && run.settings.maxItems > 100) {
    logLine('Warning: more than 100 items in one live run increases your account risk.', true);
  }
  try {
    var reply = await send({ type: 'START_RUN', tabId: tab.id, run: run });
    if (!reply || !reply.ok) {
      logLine((reply && reply.error) || 'Could not start the run.', true);
      return;
    }
    running = true;
    setControlsEnabled(false);
    els.stopBtn.disabled = false;
    var total = run.actions.reduce(function (sum, action) { return sum + action.ids.length; }, 0);
    logLine('Started ' + total + ' item(s) in ' + (run.settings.dryRun ? 'preview mode (no changes).' : 'live mode.'));
  } catch (error) {
    logLine(error.message, true);
  }
}

function updateProgress(payload) {
  if (typeof payload.processed === 'number') els.processed.textContent = String(payload.processed);
  if (typeof payload.total === 'number') els.total.textContent = String(payload.total);
  if (typeof payload.skipped === 'number') els.skipped.textContent = String(payload.skipped);
  if (typeof payload.errors === 'number') els.errors.textContent = String(payload.errors);
  var total = Number(els.total.textContent) || 0;
  var processed = Number(els.processed.textContent) || 0;
  var pct = total ? Math.round((processed / total) * 100) : 0;
  els.progressBar.style.width = pct + '%';
  els.progress.setAttribute('aria-valuenow', String(pct));
  if (payload.line) {
    logLine(payload.line, /^(Failed|Stopped|Run failed)/.test(payload.line));
  }
  if (payload.done) {
    running = false;
    els.stopBtn.disabled = true;
    setControlsEnabled(true);
    ping();
  }
}

async function ping() {
  try {
    var tab = await queryActiveTab();
    if (!isXUrl(tab && tab.url)) {
      setEndpointStatus('Open x.com in the active tab to begin.', 'bad');
      return;
    }
    var reply = await send({ type: 'PING_TAB', tabId: tab.id });
    if (!reply || !reply.ok) {
      setEndpointStatus((reply && reply.error) || 'Could not reach the page.', 'bad');
      return;
    }
    var count = (reply.endpoints || []).length;
    if (count) {
      setEndpointStatus('Learned ' + count + ' endpoint(s). Perform each action once manually if one is missing.', 'ok');
    } else {
      setEndpointStatus('Ready. Scroll x.com or perform one action manually to teach endpoints.');
    }
  } catch (error) {
    setEndpointStatus(error.message, 'bad');
  }
}

els.runSelected.addEventListener('click', function () {
  var selected = Array.prototype.map.call(
    document.querySelectorAll('.action input[type="checkbox"]:checked'),
    function (checkbox) { return checkbox.value; }
  );
  startRun(selected);
});

document.querySelectorAll('.action input[type="checkbox"]').forEach(function (checkbox) {
  checkbox.addEventListener('change', updateActionCounts);
});

document.querySelectorAll('input[type="file"]').forEach(function (input) {
  input.addEventListener('change', function () {
    handleFile(input.dataset.file, input.files && input.files[0]);
  });
});

els.rpm.addEventListener('input', function () {
  els.rpmValue.textContent = els.rpm.value;
});

els.stopBtn.addEventListener('click', async function () {
  try {
    var tab = await queryActiveTab();
    await send({ type: 'STOP_RUN', tabId: tab && tab.id });
    logLine('Stop requested — finishing the current item.');
  } catch (error) {
    logLine(error.message, true);
  }
});

chrome.runtime.onMessage.addListener(function (message) {
  if (message && message.type === 'RUN_PROGRESS' && message.relayed) {
    updateProgress(message.payload || {});
  }
});

renderActions();
renderLog();
updateActionCounts();
ping();
