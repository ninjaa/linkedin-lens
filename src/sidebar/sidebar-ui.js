import { SIDEBAR_CSS } from './sidebar-styles.js';
import { exportToJSON, exportToCSV } from '../shared/export.js';

/**
 * Build and manage the sidebar UI within a Shadow DOM root.
 */
export class SidebarUI {
  /**
   * @param {ShadowRoot} shadowRoot
   */
  constructor(shadowRoot) {
    this.root = shadowRoot;
    this.persons = {};
    this.lenses = [];
    this.activeLensFilter = null; // null = "All"
    this.collapsed = false;
    this.sessionId = null;

    this._render();
    this._loadInitialData();
  }

  async _loadInitialData() {
    const data = await chrome.storage.local.get(['persons', 'lenses']);
    this.persons = data.persons || {};
    this.lenses = (data.lenses || []).filter((l) => l.active);
    this._renderTabs();
    this._renderResults();
  }

  _render() {
    const style = document.createElement('style');
    style.textContent = SIDEBAR_CSS;
    this.root.appendChild(style);

    // Main container
    this.container = document.createElement('div');
    this.container.className = 'll-sidebar';
    this.container.innerHTML = `
      <div class="ll-header">
        <h2>LinkedIn Lens</h2>
        <div class="ll-status" id="ll-status">Ready</div>
        <div class="ll-timer" id="ll-timer"></div>
      </div>
      <div id="ll-error-container"></div>
      <div class="ll-controls">
        <button class="ll-btn ll-btn-primary" id="ll-start">Start Scan</button>
        <button class="ll-btn ll-btn-danger" id="ll-stop" style="display:none">Stop</button>
        <button class="ll-btn ll-btn-secondary" id="ll-autoscroll">Auto-Scroll</button>
      </div>
      <div class="ll-tabs" id="ll-tabs"></div>
      <div class="ll-results" id="ll-results">
        <div class="ll-empty">Click "Start Scan" to begin classifying your feed</div>
      </div>
      <div class="ll-export-bar">
        <button class="ll-btn ll-btn-secondary" id="ll-export-json">Export JSON</button>
        <button class="ll-btn ll-btn-secondary" id="ll-export-csv">Export CSV</button>
      </div>
    `;
    this.root.appendChild(this.container);

    // Toggle button
    this.toggle = document.createElement('button');
    this.toggle.className = 'll-toggle';
    this.toggle.textContent = '\u25C0';
    this.root.appendChild(this.toggle);

    // Event listeners
    this.toggle.addEventListener('click', () => this._toggleCollapse());
    this.root.getElementById('ll-start').addEventListener('click', () => {
      window.__linkedinLens?.startSession();
      this.root.getElementById('ll-start').style.display = 'none';
      this.root.getElementById('ll-stop').style.display = '';
    });
    this.root.getElementById('ll-stop').addEventListener('click', () => {
      window.__linkedinLens?.stopSession();
      this.root.getElementById('ll-start').style.display = '';
      this.root.getElementById('ll-stop').style.display = 'none';
    });
    this.root.getElementById('ll-autoscroll').addEventListener('click', () => {
      const btn = this.root.getElementById('ll-autoscroll');
      const isScrolling = btn.classList.toggle('active');
      btn.textContent = isScrolling ? 'Stop Scroll' : 'Auto-Scroll';
      if (isScrolling) {
        window.__linkedinLens?.startAutoScroll();
      } else {
        window.__linkedinLens?.stopAutoScroll();
      }
    });
    this.root.getElementById('ll-export-json').addEventListener('click', () => {
      exportToJSON(this.persons);
    });
    this.root.getElementById('ll-export-csv').addEventListener('click', () => {
      exportToCSV(this.persons);
    });
  }

  _toggleCollapse() {
    this.collapsed = !this.collapsed;
    this.container.classList.toggle('collapsed', this.collapsed);
    this.toggle.textContent = this.collapsed ? '\u25B6' : '\u25C0';
  }

  _renderTabs() {
    const tabsEl = this.root.getElementById('ll-tabs');
    tabsEl.innerHTML = '';

    // "All" tab
    const allTab = document.createElement('button');
    allTab.className = `ll-tab ${!this.activeLensFilter ? 'active' : ''}`;
    allTab.textContent = 'All';
    allTab.addEventListener('click', () => {
      this.activeLensFilter = null;
      this._renderTabs();
      this._renderResults();
    });
    tabsEl.appendChild(allTab);

    // Per-lens tabs
    for (const lens of this.lenses) {
      const tab = document.createElement('button');
      tab.className = `ll-tab ${this.activeLensFilter === lens.id ? 'active' : ''}`;
      tab.textContent = lens.name;
      tab.addEventListener('click', () => {
        this.activeLensFilter = lens.id;
        this._renderTabs();
        this._renderResults();
      });
      tabsEl.appendChild(tab);
    }
  }

  _renderResults() {
    const resultsEl = this.root.getElementById('ll-results');
    let personList = Object.values(this.persons);

    // Filter by active lens
    if (this.activeLensFilter) {
      personList = personList.filter((p) => p.lensAggregates[this.activeLensFilter]);
    } else {
      // Only show persons who matched at least one lens
      personList = personList.filter((p) => Object.keys(p.lensAggregates).length > 0);
    }

    // Sort by confidence
    personList.sort((a, b) => {
      const confA = this._getDisplayConfidence(a);
      const confB = this._getDisplayConfidence(b);
      return confB - confA;
    });

    if (personList.length === 0) {
      resultsEl.innerHTML = '<div class="ll-empty">No matches yet. Start scanning to find people matching your lenses.</div>';
      return;
    }

    resultsEl.innerHTML = '';
    for (const person of personList) {
      resultsEl.appendChild(this._renderPersonCard(person));
    }
  }

  /**
   * @param {import('../shared/types.js').Person} person
   * @returns {HTMLElement}
   */
  _renderPersonCard(person) {
    const card = document.createElement('div');
    card.className = 'll-person-card';

    const lensId = this.activeLensFilter;
    const agg = lensId ? person.lensAggregates[lensId] : this._getBestAggregate(person);

    if (!agg) return card;

    const conf = agg.highestConfidence;
    const confClass = conf >= 0.7 ? 'high' : conf >= 0.4 ? 'medium' : 'low';
    const confPct = Math.round(conf * 100);

    const talkingPointsHtml = agg.allTalkingPoints
      .slice(0, 4)
      .map((tp) => `<li>${escapeHtml(tp)}</li>`)
      .join('');

    card.innerHTML = `
      <a class="ll-person-name" href="${escapeHtml(person.authorProfileUrl)}" target="_blank">
        ${escapeHtml(person.authorName)}
      </a>
      <div class="ll-person-headline">${escapeHtml(person.authorHeadline)}</div>
      ${person.authorLocation ? `<div class="ll-person-location">${escapeHtml(person.authorLocation)}</div>` : ''}
      <span class="ll-confidence ${confClass}">${confPct}% match</span>
      <span class="ll-sightings">Seen ${agg.sightingCount}x across ${person.sessionIds.length} session${person.sessionIds.length > 1 ? 's' : ''}</span>
      ${!lensId ? `<div style="font-size:11px;color:#666;margin-top:2px">Lens: ${escapeHtml(agg.lensName)}</div>` : ''}
      <ul class="ll-talking-points">${talkingPointsHtml}</ul>
      ${agg.bestReasoning ? `<div class="ll-reasoning">${escapeHtml(agg.bestReasoning)}</div>` : ''}
    `;

    return card;
  }

  _getDisplayConfidence(person) {
    if (this.activeLensFilter) {
      return person.lensAggregates[this.activeLensFilter]?.highestConfidence || 0;
    }
    return Math.max(...Object.values(person.lensAggregates).map((a) => a.highestConfidence), 0);
  }

  _getBestAggregate(person) {
    let best = null;
    for (const agg of Object.values(person.lensAggregates)) {
      if (!best || agg.highestConfidence > best.highestConfidence) {
        best = agg;
      }
    }
    return best;
  }

  // Public update methods called by SidebarManager

  updatePersons(persons) {
    this.persons = persons;
    this._renderResults();
  }

  updateLenses(lenses) {
    this.lenses = lenses.filter((l) => l.active);
    this._renderTabs();
  }

  updateStatus(text) {
    const el = this.root.getElementById('ll-status');
    if (el) el.textContent = text;
  }

  updateTimer(text) {
    const el = this.root.getElementById('ll-timer');
    if (el) el.textContent = text;
  }

  updateSessionInfo(session) {
    if (session.status === 'active') {
      this.updateStatus(`Scanning... ${session.postsProcessed} posts, ${session.matchesFound} matches`);
      this.root.getElementById('ll-start').style.display = 'none';
      this.root.getElementById('ll-stop').style.display = '';
    } else {
      this.updateStatus(`${session.status === 'completed' ? 'Session complete' : 'Stopped'} - ${session.postsProcessed} posts, ${session.matchesFound} matches`);
      this.root.getElementById('ll-start').style.display = '';
      this.root.getElementById('ll-stop').style.display = 'none';
    }
  }

  showError(message) {
    const container = this.root.getElementById('ll-error-container');
    container.innerHTML = `
      <div class="ll-error">
        <button class="ll-error-close">&times;</button>
        ${escapeHtml(message)}
      </div>
    `;
    container.querySelector('.ll-error-close').addEventListener('click', () => {
      container.innerHTML = '';
    });
  }

  setSessionId(id) {
    this.sessionId = id;
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
