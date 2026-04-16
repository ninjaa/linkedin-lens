import { MSG, QUEUE_CONFIG, STORAGE_KEYS } from '../shared/constants.js';
import { DEFAULT_LENSES } from '../shared/lens-defaults.js';
import { processQueue, addToQueue } from './queue.js';
import { getApiKey, getLenses, getActiveSession, saveSession, saveResult } from './storage.js';
import { classifyPost } from './classifier.js';
import { upsertPerson } from './persons.js';
import { extractAndClassify } from './llm-extractor.js';

// All listeners MUST be registered at module top level for MV3

chrome.runtime.onInstalled.addListener(async (details) => {
  // Seed default lenses on first install
  if (details.reason === 'install') {
    const { lenses } = await chrome.storage.local.get(STORAGE_KEYS.LENSES);
    if (!lenses || lenses.length === 0) {
      await chrome.storage.local.set({ [STORAGE_KEYS.LENSES]: DEFAULT_LENSES });
    }
  }

  // Register content script programmatically for ES module support
  try {
    await chrome.scripting.unregisterContentScripts({ ids: ['linkedin-lens'] }).catch(() => {});
    await chrome.scripting.registerContentScripts([{
      id: 'linkedin-lens',
      matches: ['*://*.linkedin.com/feed*'],
      js: ['src/content/content-script.js'],
      runAt: 'document_idle',
      world: 'ISOLATED',
    }]);
    console.log('[LinkedIn Lens] Content script registered');
  } catch (err) {
    console.error('[LinkedIn Lens] Failed to register content script:', err);
  }

  // Check for pending queue items
  await processQueue();
});

chrome.runtime.onStartup.addListener(async () => {
  // Re-register content script on browser startup
  try {
    await chrome.scripting.unregisterContentScripts({ ids: ['linkedin-lens'] }).catch(() => {});
    await chrome.scripting.registerContentScripts([{
      id: 'linkedin-lens',
      matches: ['*://*.linkedin.com/feed*'],
      js: ['src/content/content-script.js'],
      runAt: 'document_idle',
      world: 'ISOLATED',
    }]);
  } catch (err) {
    console.error('[LinkedIn Lens] Failed to register content script on startup:', err);
  }

  // Resume queue if items are pending
  await processQueue();
});

// Message handler for content script communication
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then(sendResponse).catch((err) => {
    console.error('[LinkedIn Lens] Message handler error:', err);
    sendResponse({ error: err.message });
  });
  return true; // Keep message channel open for async response
});

async function handleMessage(message, sender) {
  switch (message.type) {
    case MSG.START_SESSION: {
      const apiKey = await getApiKey();
      if (!apiKey) {
        return { error: 'No API key configured. Please set your OpenRouter API key in the extension options.' };
      }
      const lenses = await getLenses();
      const activeLenses = lenses.filter((l) => l.active);
      if (activeLenses.length === 0) {
        return { error: 'No active lenses. Please enable at least one lens in settings.' };
      }
      const session = {
        id: crypto.randomUUID(),
        startedAt: Date.now(),
        endedAt: null,
        postsProcessed: 0,
        matchesFound: 0,
        status: 'active',
      };
      await saveSession(session);
      await chrome.storage.local.set({ [STORAGE_KEYS.ACTIVE_SESSION]: session });

      // Set alarm to stop session after 2 minutes
      chrome.alarms.create('session-timeout', { delayInMinutes: 2 });

      return { success: true, sessionId: session.id };
    }

    case MSG.STOP_SESSION: {
      return await stopSession('stopped');
    }

    case MSG.CLASSIFY_POST: {
      const { post } = message;
      await addToQueue(post);
      await processQueue();
      return { success: true, queued: true };
    }

    case MSG.PROCESS_HTML_CHUNK: {
      const { html } = message;
      try {
        const result = await extractAndClassify(html);
        if (!result) return { success: true, extracted: false };

        const { post, lensResults } = result;
        const session = await getActiveSession();

        const classificationResult = {
          postId: post.postId,
          authorName: post.authorName,
          authorHeadline: post.authorHeadline,
          authorProfileUrl: post.authorProfileUrl,
          authorLocation: post.authorLocation,
          sessionId: session?.id || 'unknown',
          lensResults,
          classifiedAt: Date.now(),
        };

        await saveResult(classificationResult);
        await upsertPerson(classificationResult);

        // Update session stats
        if (session) {
          session.postsProcessed = (session.postsProcessed || 0) + 1;
          const matches = lensResults.filter((r) => r.isMatch).length;
          if (matches > 0) session.matchesFound = (session.matchesFound || 0) + 1;
          await saveSession(session);
          await chrome.storage.local.set({ [STORAGE_KEYS.ACTIVE_SESSION]: session });
        }

        return { success: true, extracted: true, authorName: post.authorName };
      } catch (err) {
        console.error('[LinkedIn Lens] HTML chunk processing error:', err);
        return { success: false, error: err.message };
      }
    }

    case MSG.GET_STATE: {
      const session = await getActiveSession();
      const { persons = {} } = await chrome.storage.local.get(STORAGE_KEYS.PERSONS);
      return { session, personCount: Object.keys(persons).length };
    }

    default:
      return { error: `Unknown message type: ${message.type}` };
  }
}

async function stopSession(status) {
  const session = await getActiveSession();
  if (session) {
    session.endedAt = Date.now();
    session.status = status;
    await saveSession(session);
    await chrome.storage.local.remove(STORAGE_KEYS.ACTIVE_SESSION);
  }
  chrome.alarms.clear('session-timeout');
  return { success: true };
}

// Alarm handler for session timeout and queue wake-up
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'session-timeout') {
    await stopSession('completed');
    // Notify content script that session ended
    const tabs = await chrome.tabs.query({ url: '*://*.linkedin.com/*', active: true });
    for (const tab of tabs) {
      chrome.tabs.sendMessage(tab.id, { type: MSG.SESSION_STATUS, status: 'completed' }).catch(() => {});
    }
  } else if (alarm.name === QUEUE_CONFIG.ALARM_NAME) {
    await processQueue();
  }
});
