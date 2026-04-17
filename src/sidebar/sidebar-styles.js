export const SIDEBAR_CSS = `
  :host {
    all: initial;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 13px;
    color: #1a1a1a;
  }

  .ll-sidebar {
    position: fixed;
    top: 0;
    right: 0;
    width: 360px;
    height: 100vh;
    background: #ffffff;
    border-left: 1px solid #e0e0e0;
    box-shadow: -2px 0 8px rgba(0,0,0,0.1);
    z-index: 99999;
    display: flex;
    flex-direction: column;
    transition: transform 0.3s ease;
    overflow: hidden;
  }

  .ll-sidebar.collapsed {
    transform: translateX(320px);
  }

  .ll-toggle {
    position: fixed;
    right: 360px;
    top: 50%;
    transform: translateY(-50%);
    width: 24px;
    height: 60px;
    background: #0a66c2;
    color: white;
    border: none;
    border-radius: 6px 0 0 6px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    z-index: 99999;
    transition: right 0.3s ease;
  }

  .ll-sidebar.collapsed + .ll-toggle {
    right: 40px;
  }

  .ll-header {
    padding: 12px 16px;
    background: #0a66c2;
    color: white;
    flex-shrink: 0;
  }

  .ll-header h2 {
    margin: 0 0 4px 0;
    font-size: 15px;
    font-weight: 600;
  }

  .ll-status {
    font-size: 12px;
    opacity: 0.9;
  }

  .ll-timer {
    font-size: 11px;
    opacity: 0.8;
    margin-top: 2px;
  }

  .ll-controls {
    padding: 8px 16px;
    display: flex;
    gap: 8px;
    border-bottom: 1px solid #e0e0e0;
    flex-shrink: 0;
  }

  .ll-btn {
    padding: 6px 14px;
    border: none;
    border-radius: 16px;
    cursor: pointer;
    font-size: 12px;
    font-weight: 500;
  }

  .ll-btn-primary {
    background: #0a66c2;
    color: white;
  }

  .ll-btn-primary:hover {
    background: #004182;
  }

  .ll-btn-secondary {
    background: #f3f2ef;
    color: #1a1a1a;
  }

  .ll-btn-secondary:hover {
    background: #e0e0e0;
  }

  .ll-btn-secondary.active {
    background: #0a66c2;
    color: white;
  }

  .ll-btn-danger {
    background: #cc1016;
    color: white;
  }

  .ll-tabs {
    display: flex;
    padding: 0 16px;
    border-bottom: 1px solid #e0e0e0;
    overflow-x: auto;
    flex-shrink: 0;
  }

  .ll-tab {
    padding: 8px 12px;
    border: none;
    background: none;
    cursor: pointer;
    font-size: 12px;
    color: #666;
    border-bottom: 2px solid transparent;
    white-space: nowrap;
  }

  .ll-tab.active {
    color: #0a66c2;
    border-bottom-color: #0a66c2;
    font-weight: 600;
  }

  .ll-results {
    flex: 1;
    overflow-y: auto;
    padding: 8px 0;
  }

  .ll-empty {
    text-align: center;
    padding: 40px 16px;
    color: #999;
    font-size: 13px;
  }

  .ll-person-card {
    padding: 12px 16px;
    border-bottom: 1px solid #f0f0f0;
    cursor: default;
  }

  .ll-person-card:hover {
    background: #f8f8f8;
  }

  .ll-person-name {
    font-weight: 600;
    font-size: 14px;
    color: #0a66c2;
    text-decoration: none;
    display: block;
    margin-bottom: 2px;
  }

  .ll-person-name:hover {
    text-decoration: underline;
  }

  .ll-person-headline {
    font-size: 12px;
    color: #666;
    margin-bottom: 2px;
  }

  .ll-person-location {
    font-size: 11px;
    color: #999;
    margin-bottom: 6px;
  }

  .ll-confidence {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 10px;
    font-size: 11px;
    font-weight: 600;
    margin-bottom: 6px;
  }

  .ll-confidence.high {
    background: #e6f4ea;
    color: #137333;
  }

  .ll-confidence.medium {
    background: #fef7e0;
    color: #b06000;
  }

  .ll-confidence.low {
    background: #fce8e6;
    color: #c5221f;
  }

  .ll-sightings {
    font-size: 11px;
    color: #888;
    margin-left: 6px;
  }

  .ll-talking-points {
    margin: 6px 0 0 0;
    padding: 0 0 0 16px;
    font-size: 12px;
    color: #444;
  }

  .ll-talking-points li {
    margin-bottom: 3px;
    line-height: 1.4;
  }

  .ll-reasoning {
    font-size: 11px;
    color: #888;
    margin-top: 4px;
    font-style: italic;
  }

  .ll-export-bar {
    padding: 8px 16px;
    border-top: 1px solid #e0e0e0;
    display: flex;
    gap: 8px;
    flex-shrink: 0;
  }

  .ll-error {
    padding: 12px 16px;
    background: #fce8e6;
    color: #c5221f;
    font-size: 12px;
    border-bottom: 1px solid #f5c6cb;
  }

  .ll-error-close {
    float: right;
    background: none;
    border: none;
    cursor: pointer;
    color: #c5221f;
    font-weight: bold;
  }
`;
