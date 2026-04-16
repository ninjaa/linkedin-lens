/**
 * Manages the sidebar's Shadow DOM injection and lifecycle.
 * Dynamically imports sidebar-ui.js since content scripts can't use static ES imports.
 */
export class SidebarManager {
  constructor() {
    /** @type {any} */
    this.ui = null;
    this.host = null;
  }

  /** Inject the sidebar into the LinkedIn page using Shadow DOM. */
  async inject() {
    if (this.host) return; // Already injected

    this.host = document.createElement('div');
    this.host.id = 'linkedin-lens-sidebar';
    document.body.appendChild(this.host);

    const shadow = this.host.attachShadow({ mode: 'open' });

    // Dynamically import the sidebar UI module
    const { SidebarUI } = await import(chrome.runtime.getURL('src/sidebar/sidebar-ui.js'));
    this.ui = new SidebarUI(shadow);
  }

  /** Remove the sidebar from the page. */
  remove() {
    if (this.host) {
      this.host.remove();
      this.host = null;
      this.ui = null;
    }
  }

  updatePersons(persons) {
    this.ui?.updatePersons(persons);
  }

  updateStatus(text) {
    this.ui?.updateStatus(text);
  }

  updateSessionInfo(session) {
    this.ui?.updateSessionInfo(session);
  }

  showError(message) {
    this.ui?.showError(message);
  }

  setSessionId(id) {
    this.ui?.setSessionId(id);
  }
}
