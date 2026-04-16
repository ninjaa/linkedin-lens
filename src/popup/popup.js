import { MSG, STORAGE_KEYS } from '../shared/constants.js';

const statusEl = document.getElementById('status');
const statsEl = document.getElementById('stats');
const errorEl = document.getElementById('error');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const settingsBtn = document.getElementById('settingsBtn');

async function updateState() {
  try {
    const data = await chrome.storage.local.get([
      STORAGE_KEYS.ACTIVE_SESSION,
      STORAGE_KEYS.PERSONS,
      STORAGE_KEYS.API_KEY,
    ]);

    const session = data[STORAGE_KEYS.ACTIVE_SESSION];
    const persons = data[STORAGE_KEYS.PERSONS] || {};
    const apiKey = data[STORAGE_KEYS.API_KEY];
    const personCount = Object.keys(persons).length;
    const matchCount = Object.values(persons).filter(
      (p) => Object.keys(p.lensAggregates).length > 0
    ).length;

    if (!apiKey) {
      statusEl.textContent = 'No API key set';
      errorEl.textContent = 'Please configure your OpenRouter API key in Settings.';
      errorEl.style.display = 'block';
      startBtn.style.display = 'none';
      stopBtn.style.display = 'none';
      return;
    }

    errorEl.style.display = 'none';

    if (session && session.status === 'active') {
      statusEl.textContent = `Scanning... ${session.postsProcessed} posts processed`;
      startBtn.style.display = 'none';
      stopBtn.style.display = 'block';
    } else {
      statusEl.textContent = 'Ready to scan';
      startBtn.style.display = 'block';
      stopBtn.style.display = 'none';
    }

    statsEl.textContent = `${personCount} people discovered, ${matchCount} matched`;
  } catch (err) {
    statusEl.textContent = 'Error loading state';
  }
}

startBtn.addEventListener('click', async () => {
  // Find the active LinkedIn tab and send start message
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.includes('linkedin.com')) {
    errorEl.textContent = 'Please navigate to your LinkedIn feed first.';
    errorEl.style.display = 'block';
    return;
  }
  // Send to content script via the service worker
  const response = await chrome.runtime.sendMessage({ type: MSG.START_SESSION });
  if (response?.error) {
    errorEl.textContent = response.error;
    errorEl.style.display = 'block';
  } else {
    // Notify content script to start
    chrome.tabs.sendMessage(tab.id, { type: 'POPUP_START' }).catch(() => {});
    await updateState();
  }
});

stopBtn.addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: MSG.STOP_SESSION });
  await updateState();
});

settingsBtn.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

// Initial state
updateState();

// Listen for storage changes to auto-update
chrome.storage.onChanged.addListener(() => {
  updateState();
});
