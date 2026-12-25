const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { parseLabel } = require('../utils/labelParser');

const TIMEOUT_MS = 30000;
function aiStatus() {
  if (env.aiServiceUrl) return { configured: true, provider: 'ai-service', model: env.hfModelId };
  if (env.groqApiKey || env.groqApiKeyFallback) return { configured: true, provider: 'groq-vision', model: env.groqVisionModel };
  if (env.hfToken) return { configured: true, provider: 'huggingface', model: env.hfModelId };
  return { configured: false, provider: null, model: env.groqVisionModel };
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

// --- Groq vision detection -------------------------------------------------
// Uses a multimodal LLM constrained to the 38 PlantVillage classes seeded in
// the database. Confidence is the model's self-reported estimate, not a
// calibrated classifier probability, so the uncertain threshold still applies.
const { DISEASES } = require('./seedData');
const ALLOWED_LABELS = DISEASES.map((d) => d[0]);
const ALLOWED_LABEL_SET = new Set(ALLOWED_LABELS);

function parseGroqVisionResponse(data) {
  const content = data && data.choices && data.choices[0] && data.choices[0].message
    ? data.choices[0].message.content : null;
  if (!content) throw new ApiError(502, 'AI_PROVIDER_ERROR', 'Groq vision returned no content.');
  let parsed;
  try { parsed = JSON.parse(content); } catch {
    throw new ApiError(502, 'AI_PROVIDER_ERROR', 'Groq vision returned invalid JSON.');
  }
  if (parsed.isPlantLeaf === false) {
    throw new ApiError(422, 'NOT_A_LEAF', 'The uploaded image does not appear to show a plant leaf. Please upload a clear photo of a single leaf.');
  }
  if (!Array.isArray(parsed.predictions) || !parsed.predictions.length) {
    throw new ApiError(502, 'AI_PROVIDER_ERROR', 'Groq vision returned no predictions.');
  }
  const seen = new Set();
  const predictions = [];
  for (const p of parsed.predictions) {
    if (!p || !ALLOWED_LABEL_SET.has(p.label) || seen.has(p.label)) continue;
    seen.add(p.label);
    predictions.push({ label: p.label, confidence: validateConfidence(p.confidence) });
  }
  if (!predictions.length) {
    throw new ApiError(502, 'AI_PROVIDER_ERROR', 'Groq vision returned labels outside the known disease catalogue.');
  }
  return predictions.sort((a, b) => b.confidence - a.confidence).slice(0, 3);
}

async function predictViaGroqVision(buffer, mimeType) {
  // Groq base64 image requests are limited to about 4 MB encoded.
  if (buffer.length > 2.9 * 1024 * 1024) {
    throw new ApiError(413, 'IMAGE_TOO_LARGE', 'Image is too large for the AI provider. Please upload an image under 3 MB.');
  }
  const started = Date.now();
  const prompt = [
    'You are a plant pathology image classifier. Examine the leaf image and classify it into exactly one of these PlantVillage classes:',
    ALLOWED_LABELS.join(', '),
    'Reply with JSON only, in this exact shape:',
    '{"isPlantLeaf": true, "predictions": [{"label": "<exact class label>", "confidence": 0.0}, {"label": "<exact class label>", "confidence": 0.0}, {"label": "<exact class label>", "confidence": 0.0}]}',
    'Rules: labels must be copied exactly from the list above; give your top 3 most likely classes with honest confidence values between 0 and 1 that roughly sum to 1; if the image is not a plant leaf, reply {"isPlantLeaf": false, "predictions": []}; if the leaf looks healthy use the matching healthy class; be conservative with confidence when the image is blurry, distant, or ambiguous.',
  ].join('\n');
  const body = JSON.stringify({
    model: env.groqVisionModel,
    temperature: 0,
    max_completion_tokens: 300,
    response_format: { type: 'json_object' },
    messages: [{
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: `data:${mimeType};base64,${buffer.toString('base64')}` } },
      ],
    }],
  });
  const keys = [env.groqApiKey, env.groqApiKeyFallback].filter(Boolean);
  let lastError = null;
  for (const key of keys) {
    try {
      const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const detail = data && data.error && data.error.message ? String(data.error.message) : `HTTP ${res.status}`;
        throw new ApiError(502, 'AI_PROVIDER_ERROR', `Groq vision request failed (${detail}).`);
      }
      return { provider: 'groq-vision', model: env.groqVisionModel, inferenceTimeMs: Date.now() - started,
        threshold: env.confidenceThreshold, predictions: normalizePredictions(parseGroqVisionResponse(data)) };
    } catch (e) {
      if (e.code === 'NOT_A_LEAF') throw e;
      lastError = e;
    }
  }
  throw lastError || new ApiError(502, 'AI_PROVIDER_ERROR', 'Groq vision request failed.');
}

// Order: AI_SERVICE_URL -> Groq vision (main key, then fallback) -> HF_TOKEN -> 503.
async function predict(buffer, mimeType, filename) {
  if (env.aiServiceUrl) return predictViaAiService(buffer, mimeType, filename);
  if (env.groqApiKey || env.groqApiKeyFallback) return predictViaGroqVision(buffer, mimeType);
  if (env.hfToken) return predictViaHuggingFace(buffer, mimeType);
  throw new ApiError(503, 'AI_NOT_CONFIGURED', 'No AI provider is configured. Set GROQ_API_KEY, AI_SERVICE_URL or HF_TOKEN to enable disease detection.');
}
module.exports = { predict, aiStatus, parseHFResponse, parseGroqVisionResponse, normalizePredictions, ALLOWED_LABELS };
