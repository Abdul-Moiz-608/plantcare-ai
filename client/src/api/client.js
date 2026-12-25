import axios from 'axios';

/**
 * PlantCare AI API client.
 * - Envelope: { success, data, meta? } / { success:false, error:{code,message,details} }
 * - Session cookie auth (withCredentials) + double-submit CSRF:
 *   token fetched from GET /auth/csrf and sent as X-CSRF-Token on non-GET requests.
 */
export const API_BASE = import.meta.env.VITE_API_URL || '/api';

const client = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

let csrfToken = null;
let csrfPromise = null;

export async function fetchCsrfToken(force = false) {
  if (csrfToken && !force) return csrfToken;
  if (csrfPromise && !force) return csrfPromise;
  csrfPromise = client
    .get('/auth/csrf')
    .then((res) => {
      csrfToken = res.data?.data?.csrfToken || null;
      return csrfToken;
    })
    .catch(() => null)
    .finally(() => { csrfPromise = null; });
  return csrfPromise;
}

export function clearCsrfToken() { csrfToken = null; }

client.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (method !== 'get' && method !== 'head' && method !== 'options') {
    if (!csrfToken) await fetchCsrfToken();
    if (csrfToken) config.headers['X-CSRF-Token'] = csrfToken;
  }
  // Let the browser set the multipart boundary for FormData uploads.
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  return config;
});

client.interceptors.response.use(
  (res) => res,
  async (error) => {
    const config = error.config;
    const code = error.response?.data?.error?.code || '';
    const status = error.response?.status;
    // Stale/rotated CSRF token: refresh once and retry the mutation.
    if (config && !config._csrfRetried && (status === 403) && /csrf/i.test(code + (error.response?.data?.error?.message || ''))) {
      config._csrfRetried = true;
      clearCsrfToken();
      const token = await fetchCsrfToken(true);
      if (token) {
        config.headers = config.headers || {};
        config.headers['X-CSRF-Token'] = token;
        return client.request(config);
      }
    }
    return Promise.reject(error);
  },
);

/** Unwrap the success envelope -> data payload. */
export function dataOf(res) { return res?.data?.data; }
export function metaOf(res) { return res?.data?.meta || null; }

/** Normalise list payloads (array, or {items|results|messages:[...]}). */
export function asArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const key of ['items', 'results', 'messages', 'sessions', 'detections', 'diseases', 'crops', 'reports', 'users', 'feedback']) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  return [];
}

/** Human-readable message from an envelope error / network failure. */
export function errorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;
  const apiError = err.response?.data?.error;
  if (apiError?.message) {
    const details = Array.isArray(apiError.details)
      ? apiError.details.map((d) => (typeof d === 'string' ? d : d?.message)).filter(Boolean)
      : [];
    return details.length ? `${apiError.message} ${details.join(' ')}` : apiError.message;
  }
  if (err.code === 'ERR_NETWORK' || !err.response) {
    return 'Could not reach the PlantCare AI server. Check that the API is running and try again.';
  }
  return fallback;
}

export function errorCode(err) { return err?.response?.data?.error?.code || null; }
export function errorStatus(err) { return err?.response?.status || null; }

/**
 * Resolve an API imageUrl (e.g. "/api/detections/3/image") for <img src>.
 * Same-origin by default; if VITE_API_URL is an absolute URL on another
 * origin, prefix that origin (pair with crossOrigin="use-credentials").
 */
export function resolveImageUrl(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url;
  if (/^https?:\/\//i.test(API_BASE)) {
    try {
      const origin = new URL(API_BASE).origin;
      return url.startsWith('/') ? `${origin}${url}` : `${origin}/${url}`;
    } catch { return url; }
  }
  return url;
}

export const fmtDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};
export const fmtDateOnly = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(undefined, { dateStyle: 'medium' });
};
export const pct = (confidence) =>
  confidence == null || Number.isNaN(Number(confidence)) ? '—' : `${(Number(confidence) * 100).toFixed(1)}%`;

export default client;
