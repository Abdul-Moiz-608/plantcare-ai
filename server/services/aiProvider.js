const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { parseLabel } = require('../utils/labelParser');

const TIMEOUT_MS = 30000;
function aiStatus() {
  if (env.aiServiceUrl) return { configured: true, provider: 'ai-service', model: env.hfModelId };
  if (env.hfToken) return { configured: true, provider: 'huggingface', model: env.hfModelId };
  return { configured: false, provider: null, model: env.hfModelId };
}
function validateConfidence(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1) throw new ApiError(502, 'AI_PROVIDER_ERROR', 'AI provider returned an invalid confidence value.');
  return n;
}
// Parse Hugging Face inference output: [{label,score}] or nested [[{label,score}]] (pure, tested).
function parseHFResponse(data) {
  let arr = data;
  if (Array.isArray(arr) && arr.length === 1 && Array.isArray(arr[0])) arr = arr[0];
  if (!Array.isArray(arr) || !arr.length || !arr.every((x) => x && typeof x.label === 'string' && x.score !== undefined)) {
    throw new ApiError(502, 'AI_PROVIDER_ERROR', 'Hugging Face returned an unexpected response shape; the model may not be served by hf-inference.');
  }
  return arr.map((x) => ({ label: x.label, confidence: validateConfidence(x.score) }))
    .sort((a, b) => b.confidence - a.confidence).slice(0, 3);
}
function normalizePredictions(list) {
  if (!Array.isArray(list) || !list.length) throw new ApiError(502, 'AI_PROVIDER_ERROR', 'AI provider returned no predictions.');
  return list.slice(0, 3).map((p) => {
    const label = p.label || (p.crop && p.diseaseName ? `${p.crop}___${String(p.diseaseName).replace(/\s+/g, '_')}` : null);
    if (!label) throw new ApiError(502, 'AI_PROVIDER_ERROR', 'AI provider returned a prediction without a label.');
    const parsed = parseLabel(label);
    return { label, crop: p.crop || parsed.crop, diseaseName: p.diseaseName || parsed.diseaseName,
      isHealthy: parsed.isHealthy, confidence: validateConfidence(p.confidence) };
  }).sort((a, b) => b.confidence - a.confidence);
}
async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try { return await fetch(url, { ...options, signal: controller.signal }); }
  catch (e) {
    throw new ApiError(502, 'AI_PROVIDER_ERROR', e.name === 'AbortError'
      ? 'AI provider timed out. Please try again later.'
      : `Could not reach the AI provider: ${e.message}`);
  } finally { clearTimeout(timer); }
}
async function predictViaAiService(buffer, mimeType, filename) {
  const started = Date.now();
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), filename || 'image.jpg');
  const res = await fetchWithTimeout(`${env.aiServiceUrl}/predict`, { method: 'POST', body: form });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || data.success === false) {
    throw new ApiError(502, 'AI_PROVIDER_ERROR', (data && data.error && data.error.message) || `AI service request failed (HTTP ${res.status}).`);
  }
  const top = Array.isArray(data.topPredictions) && data.topPredictions.length
    ? normalizePredictions(data.topPredictions)
    : normalizePredictions([{ crop: data.crop, diseaseName: data.predictedDisease, confidence: data.confidence }]);
  return { provider: 'ai-service', model: data.model || env.hfModelId,
    inferenceTimeMs: Number.isFinite(data.inferenceTimeMs) ? data.inferenceTimeMs : Date.now() - started,
    threshold: Number.isFinite(data.threshold) ? data.threshold : env.confidenceThreshold, predictions: top };
}
async function predictViaHuggingFace(buffer, mimeType) {
  const started = Date.now();
  const modelPath = env.hfModelId.split('/').map(encodeURIComponent).join('/');
  const res = await fetchWithTimeout(`https://router.huggingface.co/hf-inference/models/${modelPath}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.hfToken}`, 'Content-Type': mimeType },
    body: buffer,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = data && (data.error || data.message) ? String(data.error || data.message) : `HTTP ${res.status}`;
    throw new ApiError(502, 'AI_PROVIDER_ERROR',
      `Hugging Face inference failed (${detail}). The model "${env.hfModelId}" may not be served by hf-inference; check HF_MODEL_ID or configure AI_SERVICE_URL.`);
  }
  return { provider: 'huggingface', model: env.hfModelId, inferenceTimeMs: Date.now() - started,
    threshold: env.confidenceThreshold, predictions: normalizePredictions(parseHFResponse(data)) };
}
// Order: AI_SERVICE_URL -> HF_TOKEN -> 503. Never fabricates a prediction.
async function predict(buffer, mimeType, filename) {
  if (env.aiServiceUrl) return predictViaAiService(buffer, mimeType, filename);
  if (env.hfToken) return predictViaHuggingFace(buffer, mimeType);
  throw new ApiError(503, 'AI_NOT_CONFIGURED', 'No AI provider is configured. Set AI_SERVICE_URL or HF_TOKEN to enable disease detection.');
}
module.exports = { predict, aiStatus, parseHFResponse, normalizePredictions };
