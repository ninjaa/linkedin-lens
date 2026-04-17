import { STORAGE_KEYS, STORAGE_CONFIG } from '../shared/constants.js';

/** @returns {Promise<string|null>} */
export async function getApiKey() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.API_KEY);
  return data[STORAGE_KEYS.API_KEY] || null;
}

/** @param {string} key */
export async function saveApiKey(key) {
  await chrome.storage.local.set({ [STORAGE_KEYS.API_KEY]: key });
}

/** @returns {Promise<string>} */
export async function getModelId() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.MODEL_ID);
  return data[STORAGE_KEYS.MODEL_ID] || 'google/gemini-3.1-flash-lite-preview';
}

/** @param {string} modelId */
export async function saveModelId(modelId) {
  await chrome.storage.local.set({ [STORAGE_KEYS.MODEL_ID]: modelId });
}

/** @returns {Promise<import('../shared/types.js').Lens[]>} */
export async function getLenses() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.LENSES);
  return data[STORAGE_KEYS.LENSES] || [];
}

/** @param {import('../shared/types.js').Lens[]} lenses */
export async function saveLenses(lenses) {
  await chrome.storage.local.set({ [STORAGE_KEYS.LENSES]: lenses });
}

/** @param {import('../shared/types.js').Session} session */
export async function saveSession(session) {
  const data = await chrome.storage.local.get(STORAGE_KEYS.SESSIONS);
  const sessions = data[STORAGE_KEYS.SESSIONS] || [];
  const idx = sessions.findIndex((s) => s.id === session.id);
  if (idx >= 0) {
    sessions[idx] = session;
  } else {
    sessions.push(session);
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.SESSIONS]: sessions });
}

/** @returns {Promise<import('../shared/types.js').Session|null>} */
export async function getActiveSession() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.ACTIVE_SESSION);
  return data[STORAGE_KEYS.ACTIVE_SESSION] || null;
}

/** @returns {Promise<import('../shared/types.js').Session[]>} */
export async function getSessions() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.SESSIONS);
  return data[STORAGE_KEYS.SESSIONS] || [];
}

/**
 * Save a classification result, keyed by session.
 * @param {import('../shared/types.js').ClassificationResult} result
 */
export async function saveResult(result) {
  const data = await chrome.storage.local.get(STORAGE_KEYS.RESULTS);
  const results = data[STORAGE_KEYS.RESULTS] || {};
  if (!results[result.sessionId]) {
    results[result.sessionId] = [];
  }
  results[result.sessionId].push(result);
  await chrome.storage.local.set({ [STORAGE_KEYS.RESULTS]: results });

  // Update session counters
  const session = await getActiveSession();
  if (session && session.id === result.sessionId) {
    session.postsProcessed++;
    const hasMatch = result.lensResults.some((lr) => lr.isMatch);
    if (hasMatch) session.matchesFound++;
    await saveSession(session);
    await chrome.storage.local.set({ [STORAGE_KEYS.ACTIVE_SESSION]: session });
  }
}

/**
 * Prune old sessions beyond the max limit.
 * @param {number} [maxSessions]
 */
export async function pruneSessions(maxSessions = STORAGE_CONFIG.MAX_SESSIONS) {
  const data = await chrome.storage.local.get([STORAGE_KEYS.SESSIONS, STORAGE_KEYS.RESULTS]);
  const sessions = data[STORAGE_KEYS.SESSIONS] || [];
  const results = data[STORAGE_KEYS.RESULTS] || {};

  if (sessions.length <= maxSessions) return;

  // Sort oldest first, keep the newest maxSessions
  sessions.sort((a, b) => a.startedAt - b.startedAt);
  const toRemove = sessions.splice(0, sessions.length - maxSessions);

  for (const s of toRemove) {
    delete results[s.id];
  }

  await chrome.storage.local.set({
    [STORAGE_KEYS.SESSIONS]: sessions,
    [STORAGE_KEYS.RESULTS]: results,
  });
}

/** @returns {Promise<number>} bytes used */
export async function getStorageUsage() {
  return new Promise((resolve) => {
    chrome.storage.local.getBytesInUse(null, resolve);
  });
}
