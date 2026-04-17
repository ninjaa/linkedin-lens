/**
 * LinkedIn Lens content script.
 * Uses dynamic import() since registerContentScripts doesn't support type:"module".
 * Imported modules must be in web_accessible_resources.
 */
(async () => {
  const { MSG } = await import(chrome.runtime.getURL('src/shared/constants.js'));
  const { extractFeedChunks } = await import(chrome.runtime.getURL('src/content/dom-extractor.js'));
  const { AutoScroller } = await import(chrome.runtime.getURL('src/content/auto-scroller.js'));
  const { PostDeduplicator } = await import(chrome.runtime.getURL('src/content/post-deduplicator.js'));
  const { SidebarManager } = await import(chrome.runtime.getURL('src/content/sidebar-manager.js'));

  console.log('[LinkedIn Lens] Content script loaded');

  const deduplicator = new PostDeduplicator();
  const sidebar = new SidebarManager();
  const scroller = new AutoScroller();

  let sessionActive = false;
  let processing = false;

  // Inject sidebar into the page
  await sidebar.inject();

  // Listen for messages from service worker and popup
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === MSG.SESSION_STATUS) {
      if (message.status === 'completed' || message.status === 'stopped') {
        stopScanning();
        sidebar.updateStatus('Session ended');
      }
    }
    // Handle Start from popup
    if (message.type === 'POPUP_START') {
      window.__linkedinLens?.startSession();
    }
  });

  // Listen for storage changes to update sidebar with new persons
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.persons) {
      sidebar.updatePersons(changes.persons.newValue || {});
    }
    if (changes.activeSession) {
      const session = changes.activeSession.newValue;
      if (session) {
        sidebar.updateSessionInfo(session);
      }
    }
  });

  // Observe feed for new posts
  const feedObserver = new MutationObserver(() => {
    if (!sessionActive) return;
    processVisiblePosts();
  });

  async function processVisiblePosts() {
    if (processing) return;
    processing = true;

    try {
      const chunks = extractFeedChunks();
      console.log(`[LinkedIn Lens] Processing ${chunks.length} new HTML chunks`);

      for (const chunk of chunks) {
        // Simple dedup: hash the first 200 chars of HTML
        const chunkKey = simpleHash(chunk.html.substring(0, 200));
        if (deduplicator.isDuplicate(chunkKey)) continue;
        deduplicator.add(chunkKey);

        // Send HTML to service worker for LLM extraction + classification
        try {
          const result = await chrome.runtime.sendMessage({
            type: MSG.PROCESS_HTML_CHUNK,
            html: chunk.html,
          });

          if (result?.extracted) {
            console.log(`[LinkedIn Lens] Extracted & classified: ${result.authorName}`);
            sidebar.updateStatus(`Scanning... found ${result.authorName}`);
          } else if (result?.error) {
            console.warn('[LinkedIn Lens] Chunk processing error:', result.error);
          }
        } catch (err) {
          console.warn('[LinkedIn Lens] Failed to send chunk:', err);
        }
      }
    } finally {
      processing = false;
    }
  }

  function stopScanning() {
    sessionActive = false;
    scroller.stop();
    feedObserver.disconnect();
    sidebar.updateStatus('Stopped');
  }

  function simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return 'chunk_' + Math.abs(hash).toString(36);
  }

  // Expose start/stop functions for the sidebar to call
  window.__linkedinLens = {
    async startSession() {
      if (sessionActive) return;

      const response = await chrome.runtime.sendMessage({ type: MSG.START_SESSION });
      if (response.error) {
        sidebar.showError(response.error);
        return;
      }

      sessionActive = true;
      sidebar.updateStatus('Scanning...');
      sidebar.setSessionId(response.sessionId);

      // Start observing feed mutations
      const feedContainer = document.querySelector('[role="main"]') || document.querySelector('.scaffold-finite-scroll__content');
      if (feedContainer) {
        feedObserver.observe(feedContainer, { childList: true, subtree: true });
      }

      // Process already visible posts
      await processVisiblePosts();

      // Start auto-scrolling
      scroller.start(() => {
        processVisiblePosts();
      });
    },

    async stopSession() {
      stopScanning();
      await chrome.runtime.sendMessage({ type: MSG.STOP_SESSION });
    },

    startAutoScroll() {
      scroller.start(() => {
        if (sessionActive) processVisiblePosts();
      });
    },

    stopAutoScroll() {
      scroller.stop();
    },
  };
})();
