import { STORAGE_KEYS, STORAGE_CONFIG } from '../shared/constants.js';
import { DEFAULT_LENSES } from '../shared/lens-defaults.js';

let lenses = [];
let editingLensId = null;

// --- Init ---
document.addEventListener('DOMContentLoaded', async () => {
  await loadApiKey();
  await loadModel();
  await loadLenses();
  await loadStorageInfo();

  // Event listeners
  document.getElementById('saveKey').addEventListener('click', saveApiKey);
  document.getElementById('toggleKey').addEventListener('click', toggleKeyVisibility);
  document.getElementById('saveModel').addEventListener('click', saveModel);
  document.getElementById('addLens').addEventListener('click', () => openLensModal());
  document.getElementById('saveLens').addEventListener('click', saveLens);
  document.getElementById('cancelLens').addEventListener('click', closeLensModal);
  document.getElementById('pruneBtn').addEventListener('click', pruneOldSessions);
});

// --- API Key ---
async function loadApiKey() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.API_KEY);
  const key = data[STORAGE_KEYS.API_KEY] || '';
  document.getElementById('apiKey').value = key;
}

async function saveApiKey() {
  const key = document.getElementById('apiKey').value.trim();
  await chrome.storage.local.set({ [STORAGE_KEYS.API_KEY]: key });
  const status = document.getElementById('keyStatus');
  status.textContent = key ? 'API key saved' : 'API key cleared';
  status.className = 'status success';
  setTimeout(() => { status.textContent = ''; }, 3000);
}

function toggleKeyVisibility() {
  const input = document.getElementById('apiKey');
  const btn = document.getElementById('toggleKey');
  if (input.type === 'password') {
    input.type = 'text';
    btn.textContent = 'Hide';
  } else {
    input.type = 'password';
    btn.textContent = 'Show';
  }
}

// --- Model ---
async function loadModel() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.MODEL_ID);
  document.getElementById('modelId').value = data[STORAGE_KEYS.MODEL_ID] || 'google/gemini-3.1-flash-lite-preview';
}

async function saveModel() {
  const modelId = document.getElementById('modelId').value.trim();
  await chrome.storage.local.set({ [STORAGE_KEYS.MODEL_ID]: modelId || 'google/gemini-3.1-flash-lite-preview' });
}

// --- Lenses ---
async function loadLenses() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.LENSES);
  lenses = data[STORAGE_KEYS.LENSES] || [];
  renderLenses();
}

function renderLenses() {
  const container = document.getElementById('lensList');
  container.innerHTML = '';

  for (const lens of lenses) {
    const card = document.createElement('div');
    card.className = `lens-card ${lens.active ? '' : 'inactive'}`;
    card.innerHTML = `
      <div class="lens-info">
        <div class="lens-name">${escapeHtml(lens.name)}</div>
        <div class="lens-desc">${escapeHtml(lens.description)}</div>
      </div>
      <div class="lens-actions">
        <button class="btn btn-sm" data-toggle="${lens.id}">${lens.active ? 'Disable' : 'Enable'}</button>
        <button class="btn btn-sm" data-edit="${lens.id}">Edit</button>
        <button class="btn btn-sm btn-danger" data-delete="${lens.id}">Delete</button>
      </div>
    `;
    container.appendChild(card);
  }

  // Bind actions
  container.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => toggleLens(btn.dataset.toggle));
  });
  container.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => openLensModal(btn.dataset.edit));
  });
  container.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => deleteLens(btn.dataset.delete));
  });
}

function openLensModal(lensId = null) {
  editingLensId = lensId;
  const modal = document.getElementById('lensModal');
  const title = document.getElementById('modalTitle');

  if (lensId) {
    const lens = lenses.find((l) => l.id === lensId);
    document.getElementById('lensName').value = lens?.name || '';
    document.getElementById('lensDescription').value = lens?.description || '';
    title.textContent = 'Edit Lens';
  } else {
    document.getElementById('lensName').value = '';
    document.getElementById('lensDescription').value = '';
    title.textContent = 'Add Lens';
  }

  modal.style.display = 'flex';
}

function closeLensModal() {
  document.getElementById('lensModal').style.display = 'none';
  editingLensId = null;
}

async function saveLens() {
  const name = document.getElementById('lensName').value.trim();
  const description = document.getElementById('lensDescription').value.trim();

  if (!name || !description) return;

  if (editingLensId) {
    const lens = lenses.find((l) => l.id === editingLensId);
    if (lens) {
      lens.name = name;
      lens.description = description;
    }
  } else {
    lenses.push({
      id: crypto.randomUUID(),
      name,
      description,
      active: true,
      createdAt: Date.now(),
    });
  }

  await chrome.storage.local.set({ [STORAGE_KEYS.LENSES]: lenses });
  closeLensModal();
  renderLenses();
}

async function toggleLens(lensId) {
  const lens = lenses.find((l) => l.id === lensId);
  if (lens) {
    lens.active = !lens.active;
    await chrome.storage.local.set({ [STORAGE_KEYS.LENSES]: lenses });
    renderLenses();
  }
}

async function deleteLens(lensId) {
  if (!confirm('Delete this lens?')) return;
  lenses = lenses.filter((l) => l.id !== lensId);
  await chrome.storage.local.set({ [STORAGE_KEYS.LENSES]: lenses });
  renderLenses();
}

// --- Storage ---
async function loadStorageInfo() {
  const bytesUsed = await new Promise((resolve) =>
    chrome.storage.local.getBytesInUse(null, resolve)
  );
  const data = await chrome.storage.local.get(STORAGE_KEYS.SESSIONS);
  const sessions = data[STORAGE_KEYS.SESSIONS] || [];

  const usedMB = (bytesUsed / (1024 * 1024)).toFixed(2);
  const maxMB = (STORAGE_CONFIG.MAX_STORAGE_BYTES / (1024 * 1024)).toFixed(0);
  const pct = ((bytesUsed / STORAGE_CONFIG.MAX_STORAGE_BYTES) * 100).toFixed(1);

  document.getElementById('storageInfo').textContent =
    `${usedMB} MB / ${maxMB} MB used (${pct}%) — ${sessions.length} sessions stored`;
}

async function pruneOldSessions() {
  if (!confirm(`Keep only the last ${STORAGE_CONFIG.MAX_SESSIONS} sessions?`)) return;

  const data = await chrome.storage.local.get([STORAGE_KEYS.SESSIONS, STORAGE_KEYS.RESULTS]);
  const sessions = (data[STORAGE_KEYS.SESSIONS] || []).sort((a, b) => a.startedAt - b.startedAt);
  const results = data[STORAGE_KEYS.RESULTS] || {};

  if (sessions.length > STORAGE_CONFIG.MAX_SESSIONS) {
    const toRemove = sessions.splice(0, sessions.length - STORAGE_CONFIG.MAX_SESSIONS);
    for (const s of toRemove) delete results[s.id];
    await chrome.storage.local.set({
      [STORAGE_KEYS.SESSIONS]: sessions,
      [STORAGE_KEYS.RESULTS]: results,
    });
  }

  await loadStorageInfo();
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
