/**
 * Extract HTML chunks from the LinkedIn feed for LLM-based parsing.
 * Instead of brittle CSS selectors, we find reasonable post-sized
 * DOM regions and send their sanitized HTML to the LLM for extraction.
 *
 * @returns {{ html: string, element: Element }[]}
 */
export function extractFeedChunks() {
  const chunks = [];

  const main = document.querySelector('main') || document.querySelector('[role="main"]');
  if (!main) {
    console.warn('[LinkedIn Lens] No main element found');
    return chunks;
  }

  // Strategy: find candidate post containers by walking the DOM
  // LinkedIn wraps each post in a container. We look for elements that:
  // 1. Contain a profile link (/in/)
  // 2. Have substantial text content (>100 chars)
  // 3. Haven't been processed yet

  const candidates = findPostCandidates(main);
  console.log(`[LinkedIn Lens] Found ${candidates.length} candidate post regions`);

  for (const el of candidates) {
    if (el.dataset.llProcessed) continue;

    const html = sanitizeHtml(el);
    if (html.length < 50) continue;

    // Cap HTML size to keep LLM prompt reasonable
    const trimmedHtml = html.length > 4000 ? html.substring(0, 4000) + '...[truncated]' : html;

    chunks.push({ html: trimmedHtml, element: el });
    el.dataset.llProcessed = 'true';
  }

  return chunks;
}

/**
 * Find DOM elements that likely represent individual posts.
 * Uses a multi-strategy approach but doesn't try to extract data — just finds containers.
 * @param {Element} main
 * @returns {Element[]}
 */
function findPostCandidates(main) {
  // Strategy 1: data-urn activity containers (most reliable when present)
  let containers = main.querySelectorAll('[data-urn*="urn:li:activity"]');
  if (containers.length > 0) return Array.from(containers);

  // Strategy 2: feed update containers
  containers = main.querySelectorAll('.feed-shared-update-v2');
  if (containers.length > 0) return Array.from(containers);

  // Strategy 3: data-id containers
  containers = main.querySelectorAll('[data-id]');
  if (containers.length > 0) return Array.from(containers);

  // Strategy 4: walk up from profile links to find reasonable post boundaries
  const links = main.querySelectorAll('a[href*="/in/"]');
  const seen = new Set();
  const results = [];

  for (const link of links) {
    // Skip links in comments
    if (link.closest('[class*="comment"]')) continue;

    // Walk up to find a container with enough content
    let el = link.parentElement;
    for (let i = 0; i < 10 && el && el !== main; i++) {
      const textLen = el.textContent?.length || 0;
      if (textLen > 150 && textLen < 10000 && !seen.has(el)) {
        // Check it has at least 2 children (not just a text wrapper)
        if (el.children.length >= 2) {
          seen.add(el);
          results.push(el);
          break;
        }
      }
      el = el.parentElement;
    }
  }

  return results;
}

/**
 * Strip unnecessary HTML to reduce token count for the LLM.
 * Keep text content, links, and basic structure.
 * @param {Element} el
 * @returns {string}
 */
function sanitizeHtml(el) {
  // Clone to avoid modifying the live DOM
  const clone = el.cloneNode(true);

  // Remove elements that add noise
  const removeSelectors = [
    'style', 'script', 'svg', 'img', 'video', 'iframe',
    '[class*="social-action"]', // like/comment/share buttons
    '[class*="social-counts"]', // reaction counts
    'button',
  ];
  for (const sel of removeSelectors) {
    clone.querySelectorAll(sel).forEach((n) => n.remove());
  }

  // Strip attributes that waste tokens (keep href for profile URLs)
  stripAttributes(clone);

  return clone.innerHTML.replace(/\s+/g, ' ').trim();
}

/**
 * Remove unnecessary attributes from all elements, keeping only href.
 * @param {Element} root
 */
function stripAttributes(root) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let node = walk.currentNode;
  while (node) {
    const attrs = Array.from(node.attributes || []);
    for (const attr of attrs) {
      if (attr.name === 'href') continue; // keep links
      node.removeAttribute(attr.name);
    }
    node = walk.nextNode();
  }
}

// Debug helper
if (typeof window !== 'undefined') {
  window.__linkedinLensDiag = function () {
    console.log('=== LinkedIn Lens DOM Diagnostic ===');
    const main = document.querySelector('main') || document.querySelector('[role="main"]');
    console.log('main:', !!main);
    console.log('a[href*="/in/"]:', document.querySelectorAll('a[href*="/in/"]').length);
    console.log('[data-urn*="urn:li:activity"]:', document.querySelectorAll('[data-urn*="urn:li:activity"]').length);
    console.log('.feed-shared-update-v2:', document.querySelectorAll('.feed-shared-update-v2').length);
    console.log('[data-id]:', document.querySelectorAll('[data-id]').length);

    const chunks = extractFeedChunks();
    console.log(`Found ${chunks.length} chunks`);
    if (chunks[0]) {
      console.log('First chunk HTML (first 500 chars):', chunks[0].html.substring(0, 500));
    }
    return chunks;
  };
}
