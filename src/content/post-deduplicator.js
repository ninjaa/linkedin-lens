/**
 * Tracks already-processed post IDs to avoid duplicate classification.
 * In-memory set — resets when the content script is reloaded.
 */
export class PostDeduplicator {
  constructor() {
    /** @type {Set<string>} */
    this.seen = new Set();
  }

  /**
   * Check if a post has already been processed.
   * @param {string} postId
   * @returns {boolean}
   */
  isDuplicate(postId) {
    return this.seen.has(postId);
  }

  /**
   * Mark a post as processed.
   * @param {string} postId
   */
  add(postId) {
    this.seen.add(postId);
  }

  /** Clear all tracked posts. */
  clear() {
    this.seen.clear();
  }

  /** @returns {number} */
  get size() {
    return this.seen.size;
  }
}
