export const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
export const DEFAULT_MODEL = 'google/gemini-3.1-flash-lite-preview';

export const MSG = {
  START_SESSION: 'START_SESSION',
  STOP_SESSION: 'STOP_SESSION',
  SESSION_STATUS: 'SESSION_STATUS',
  CLASSIFY_POST: 'CLASSIFY_POST',
  PROCESS_HTML_CHUNK: 'PROCESS_HTML_CHUNK',
  GET_STATE: 'GET_STATE',
};

export const SESSION_STATUS = {
  ACTIVE: 'active',
  COMPLETED: 'completed',
  STOPPED: 'stopped',
};

export const SCROLL_CONFIG = {
  MIN_DELAY_MS: 5000,
  MAX_DELAY_MS: 15000,
  MIN_DISTANCE_FACTOR: 0.6,
  MAX_DISTANCE_FACTOR: 0.8,
  SESSION_DURATION_MS: 120000, // 2 minutes
};

export const QUEUE_CONFIG = {
  MAX_RETRIES: 3,
  ALARM_NAME: 'linkedin-lens-queue-wake',
  ALARM_PERIOD_MINUTES: 0.4, // ~25 seconds
  BACKOFF_BASE_MS: 1000,
};

export const STORAGE_KEYS = {
  API_KEY: 'apiKey',
  MODEL_ID: 'modelId',
  LENSES: 'lenses',
  SESSIONS: 'sessions',
  RESULTS: 'results',
  PERSONS: 'persons',
  QUEUE: 'queue',
  ACTIVE_SESSION: 'activeSession',
};

export const STORAGE_CONFIG = {
  MAX_SESSIONS: 50,
  MAX_STORAGE_BYTES: 10 * 1024 * 1024, // 10MB
  WARN_THRESHOLD: 0.8,
};
