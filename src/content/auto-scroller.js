import { SCROLL_CONFIG } from '../shared/constants.js';

/**
 * Auto-scroller with randomized delays and distance.
 * Mimics human-like scrolling behavior.
 */
export class AutoScroller {
  constructor() {
    this.running = false;
    this.timeoutId = null;
    this.startTime = null;
    this.onScroll = null;
    this._userScrollHandler = null;
  }

  /**
   * Start auto-scrolling.
   * @param {Function} onScrollCallback - Called after each scroll
   */
  start(onScrollCallback) {
    if (this.running) return;
    this.running = true;
    this.startTime = Date.now();
    this.onScroll = onScrollCallback;

    // Detect manual scrolling — stop auto-scroll if user scrolls
    this._userScrollHandler = () => {
      if (this.running && this._isUserScroll) {
        this.stop();
      }
    };
    this._isUserScroll = false;
    window.addEventListener('wheel', () => { this._isUserScroll = true; }, { once: true });

    this._scheduleNext();
  }

  stop() {
    this.running = false;
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    this._isUserScroll = false;
  }

  _scheduleNext() {
    if (!this.running) return;

    // Check if session duration exceeded
    const elapsed = Date.now() - this.startTime;
    if (elapsed >= SCROLL_CONFIG.SESSION_DURATION_MS) {
      this.stop();
      return;
    }

    // Random delay between MIN and MAX
    const delay = SCROLL_CONFIG.MIN_DELAY_MS +
      Math.random() * (SCROLL_CONFIG.MAX_DELAY_MS - SCROLL_CONFIG.MIN_DELAY_MS);

    this.timeoutId = setTimeout(() => {
      if (!this.running) return;

      // Random scroll distance (0.6-0.8 of viewport)
      const factor = SCROLL_CONFIG.MIN_DISTANCE_FACTOR +
        Math.random() * (SCROLL_CONFIG.MAX_DISTANCE_FACTOR - SCROLL_CONFIG.MIN_DISTANCE_FACTOR);
      const distance = window.innerHeight * factor;

      window.scrollBy({
        top: distance,
        behavior: 'smooth',
      });

      // Call the scroll callback after a brief delay to let DOM update
      setTimeout(() => {
        if (this.onScroll) this.onScroll();
      }, 1000);

      this._scheduleNext();
    }, delay);
  }
}
