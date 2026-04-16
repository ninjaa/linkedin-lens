import { STORAGE_KEYS, QUEUE_CONFIG } from '../shared/constants.js';
import { classifyPost } from './classifier.js';
import { saveResult, getActiveSession } from './storage.js';
import { upsertPerson } from './persons.js';

let processing = false;

/**
 * Add an extracted post to the persistent queue.
 * @param {import('../shared/types.js').ExtractedPost} post
 */
export async function addToQueue(post) {
  const data = await chrome.storage.local.get(STORAGE_KEYS.QUEUE);
  const queue = data[STORAGE_KEYS.QUEUE] || [];

  // Check if already in queue or already processed
  if (queue.some((item) => item.post.postId === post.postId)) {
    return; // Already queued
  }

  queue.push({
    post,
    retries: 0,
    status: 'pending',
    addedAt: Date.now(),
  });

  await chrome.storage.local.set({ [STORAGE_KEYS.QUEUE]: queue });

  // Ensure wake-up alarm is running
  const alarm = await chrome.alarms.get(QUEUE_CONFIG.ALARM_NAME);
  if (!alarm) {
    chrome.alarms.create(QUEUE_CONFIG.ALARM_NAME, {
      periodInMinutes: QUEUE_CONFIG.ALARM_PERIOD_MINUTES,
    });
  }
}

/**
 * Process pending items in the queue. Serial processing — one at a time.
 */
export async function processQueue() {
  if (processing) return;
  processing = true;

  try {
    // Reset any in-flight items back to pending (recovery after worker restart)
    const initialData = await chrome.storage.local.get(STORAGE_KEYS.QUEUE);
    const initialQueue = initialData[STORAGE_KEYS.QUEUE] || [];
    let needsReset = false;
    for (const item of initialQueue) {
      if (item.status === 'in-flight') {
        item.status = 'pending';
        needsReset = true;
      }
    }
    if (needsReset) {
      await chrome.storage.local.set({ [STORAGE_KEYS.QUEUE]: initialQueue });
    }

    while (true) {
      const data = await chrome.storage.local.get(STORAGE_KEYS.QUEUE);
      const queue = data[STORAGE_KEYS.QUEUE] || [];

      // Find next pending item
      const idx = queue.findIndex((item) => item.status === 'pending');
      if (idx === -1) {
        // No more pending items — clear the wake-up alarm
        chrome.alarms.clear(QUEUE_CONFIG.ALARM_NAME);
        break;
      }

      const item = queue[idx];
      item.status = 'in-flight';
      await chrome.storage.local.set({ [STORAGE_KEYS.QUEUE]: queue });

      try {
        const result = await classifyPost(item.post);

        if (result) {
          // Get the active session ID
          const session = await getActiveSession();
          result.sessionId = session?.id || 'unknown';

          await saveResult(result);
          await upsertPerson(result);
        }

        // Remove processed item from queue
        queue.splice(idx, 1);
        await chrome.storage.local.set({ [STORAGE_KEYS.QUEUE]: queue });
      } catch (err) {
        console.error('[LinkedIn Lens] Classification error:', err);

        item.retries++;
        if (item.retries >= QUEUE_CONFIG.MAX_RETRIES) {
          item.status = 'dead-letter';
          console.warn(`[LinkedIn Lens] Post moved to dead-letter after ${QUEUE_CONFIG.MAX_RETRIES} retries:`, item.post.postId);
        } else {
          item.status = 'pending';
          // Exponential backoff: wait before next attempt
          const backoffMs = QUEUE_CONFIG.BACKOFF_BASE_MS * Math.pow(2, item.retries);
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
        }
        await chrome.storage.local.set({ [STORAGE_KEYS.QUEUE]: queue });

        if (err.message?.startsWith('RATE_LIMIT')) {
          // Stop processing on rate limit, let the alarm retry later
          break;
        }
      }
    }
  } finally {
    processing = false;
  }
}
