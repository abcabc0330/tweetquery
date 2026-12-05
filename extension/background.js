/*
 * TweetQuery Bulk Actions — background service worker.
 *
 * Only relays messages between the popup and the content script and keeps a
 * small in-memory record of the current run. No network calls, no analytics.
 */

'use strict';

let runState = {
  active: false,
  tabId: null,
  startedAt: null
};

async function messageTab(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (error) {
    return { ok: false, error: 'Could not reach x.com in this tab. Reload the page and retry.' };
  }
}

async function handleMessage(message, sender, sendResponse) {
  if (!message || typeof message.type !== 'string') return;

  switch (message.type) {
    case 'PING_TAB': {
      const tabId = message.tabId;
      if (!tabId) {
        sendResponse({ ok: false, error: 'No active x.com tab found.' });
        return true;
      }
      const reply = await messageTab(tabId, { type: 'PING' });
      sendResponse(reply && reply.ok ? reply : {
        ok: false,
        error: (reply && reply.error) || 'Could not reach x.com in this tab. Reload the page and retry.'
      });
      return true;
    }

    case 'START_RUN': {
      const tabId = message.tabId;
      if (!tabId) {
        sendResponse({ ok: false, error: 'No active x.com tab found.' });
        return true;
      }
      const reply = await messageTab(tabId, { type: 'START_RUN', run: message.run });
      if (reply && reply.ok) {
        runState = { active: true, tabId, startedAt: Date.now() };
      }
      sendResponse(reply || { ok: false, error: 'No reply from the page.' });
      return true;
    }

    case 'STOP_RUN': {
      const tabId = message.tabId || runState.tabId;
      if (tabId) {
        await messageTab(tabId, { type: 'STOP_RUN' });
      }
      sendResponse({ ok: true });
      return true;
    }

    case 'GET_RUN_STATE': {
      sendResponse({ ok: true, state: runState });
      return true;
    }

    case 'RUN_PROGRESS': {
      const payload = message.payload || {};
      if (payload.done) {
        runState = { active: false, tabId: runState.tabId, startedAt: null };
      }
      // Relay to the popup. Content scripts send progress directly too, so
      // the popup only accepts messages marked as relayed here.
      try {
        await chrome.runtime.sendMessage({ type: 'RUN_PROGRESS', payload, relayed: true });
      } catch (error) {
        // No popup open — nothing to update.
      }
      return true;
    }

    default:
      return;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  return handleMessage(message, sender, sendResponse);
});
