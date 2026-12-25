const env = require('../config/env');
const { rankDiseases, scoreDisease, SUFFICIENT_SCORE } = require('../utils/chatScoring');

const SYSTEM_PROMPT = [
  'You are PlantCare AI, a careful plant-health assistant.',
  'Never invent pesticide/product names or dosages. For chemical control, only say to use a product registered for that crop/disease and follow the registered product label and local extension advice.',
  'Clearly distinguish verified database/extension information from general AI guidance.',
  'A photo-based or text-based diagnosis is uncertain; recommend confirming with a local agricultural extension officer or plant clinic, especially before treatment.',
  'If you do not know, say so plainly instead of guessing.',
].join(' ');

function llmConfig() {
  if (env.llmProvider === 'groq' && (env.groqApiKey || env.groqApiKeyFallback)) return { provider: 'groq', model: env.llmModel || 'openai/gpt-oss-120b' };
  if (env.llmProvider === 'gemini' && env.geminiApiKey) return { provider: 'gemini', model: env.llmModel || 'gemini-2.0-flash' };
  if (!env.llmProvider && (env.groqApiKey || env.groqApiKeyFallback)) return { provider: 'groq', model: env.llmModel || 'openai/gpt-oss-120b' };
  if (!env.llmProvider && env.geminiApiKey) return { provider: 'gemini', model: env.llmModel || 'gemini-2.0-flash' };
  return null;
}
function chatbotStatus() {
  const llm = llmConfig();
  return { configured: true, provider: llm ? llm.provider : 'database', llmConfigured: Boolean(llm), llmModel: llm ? llm.model : null };
}
function composeDbAnswer(disease) {
  const cropName = disease.crop ? disease.crop.name : 'the crop';
  const lines = [];
  if (disease.isHealthy) {
    lines.push(`Based on the PlantCare database, ${cropName} in the healthy class shows no disease signs. ${disease.description || ''}`.trim());
  } else {
    lines.push(`Based on the PlantCare database, this matches **${disease.name}** on ${cropName}${disease.scientificName ? ` (${disease.scientificName})` : ''}. ${disease.description || ''}`.trim());
    if (disease.causes) lines.push(`Causes: ${disease.causes}`);
  }
  const symptoms = (disease.symptoms || []).map((s) => s.symptom);
  if (symptoms.length) lines.push(`Typical symptoms: ${symptoms.join('; ')}.`);
  for (const t of disease.treatments || []) {
    lines.push(`${t.treatmentType[0].toUpperCase() + t.treatmentType.slice(1)}: ${t.description}${t.sourceUrl ? ` (Source: ${t.sourceUrl})` : ''}`);
  }
  lines.push('This is database guidance, not a confirmed diagnosis. Please confirm with your local agricultural extension officer before treatment, and follow any registered product label exactly.');
  return lines.join('\n\n');
}
async function callGroq(cfg, messages) {
  const keys = [env.groqApiKey, env.groqApiKeyFallback].filter(Boolean);
  let lastError = null;
  for (const key of keys) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: cfg.model, messages, temperature: 0.3, max_tokens: 700 }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.choices || !data.choices[0]) throw new Error(`Groq request failed (HTTP ${res.status})`);
      return data.choices[0].message.content;
    } catch (e) { lastError = e; }
  }
  throw lastError || new Error('Groq request failed');
}
async function callGemini(cfg, messages) {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n');
  const contents = messages.filter((m) => m.role !== 'system')
    .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.geminiApiKey },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.3, maxOutputTokens: 700 } }),
  });
  const data = await res.json().catch(() => null);
  const text = data && data.candidates && data.candidates[0] && data.candidates[0].content
    && data.candidates[0].content.parts && data.candidates[0].content.parts.map((p) => p.text || '').join('');
  if (!res.ok || !text) throw new Error(`Gemini request failed (HTTP ${res.status})`);
  return text;
}

// True only when the user is actually asking about their linked scan, e.g.
// "how do I treat this disease?" or "what was my result?". General questions
// in a detection-linked session must NOT be anchored to that disease.
function refersToDetection(message) {
  const q = String(message || '').toLowerCase();
  return /\b(this|that|my|the)\s+(disease|detection|scan|result|diagnosis|leaf|plant|problem)\b/.test(q)
    || /\b(scanned|detected|diagnosed)\b/.test(q)
    || /\b(treat|cure|control|manage|fix|prevent)\s+(it|this|that)\b/.test(q)
    || /^\s*(what|how|why)\b[^?]*\b(it|this)\b/.test(q);
}

// DB-first retrieval; else LLM; else explicit no-verified-information reply.
async function answerQuestion({ message, history = [], detectionContext = null }) {
  const { Disease, Crop, DiseaseSymptom, DiseaseTreatment } = require('../models');
  const aboutDetection = Boolean(detectionContext) && refersToDetection(message);
  let contextText = '';
  if (aboutDetection) {
    contextText = ` Context: a detection suggested ${detectionContext.diseaseName || 'an unknown condition'} on ${detectionContext.cropName || 'a crop'} with confidence ${detectionContext.confidence != null ? Math.round(detectionContext.confidence * 100) + '%' : 'unknown'} (status: ${detectionContext.status || 'unknown'}). This is uncertain and not a confirmed diagnosis.`;
  }
  try {
    const diseases = await Disease.findAll({
      include: [
        { model: Crop, as: 'crop', attributes: ['id', 'name', 'scientificName'] },
        { model: DiseaseSymptom, as: 'symptoms' },
        { model: DiseaseTreatment, as: 'treatments' },
      ],
    });
    const plain = diseases.map((d) => d.toJSON());
    // Score ONLY the user's question. Previously the linked detection's
    // disease name was appended, so every question in a detection-linked
    // session matched that same disease and ignored what was asked.
    if (aboutDetection) {
      const linked = plain.find((d) => d.name === detectionContext.diseaseName
        && (!detectionContext.cropName || (d.crop && d.crop.name === detectionContext.cropName)));
      if (linked) return { message: composeDbAnswer(linked), sourceType: 'database' };
    }
    const ranked = rankDiseases(message, plain, 1);
    if (ranked.length && ranked[0].score >= SUFFICIENT_SCORE) {
      return { message: composeDbAnswer(ranked[0].disease), sourceType: 'database' };
    }
  } catch (e) { /* fall through to LLM / none; DB errors surface elsewhere */ }
  const cfg = llmConfig();
  if (cfg) {
    const bounded = history.slice(-10).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.message).slice(0, 2000) }));
    const messages = [{ role: 'system', content: SYSTEM_PROMPT + contextText }, ...bounded, { role: 'user', content: message }];
    try {
      const text = cfg.provider === 'groq' ? await callGroq(cfg, messages) : await callGemini(cfg, messages);
      return { message: `${text.trim()}\n\n(AI-generated guidance, not verified database information. Confirm with your local agricultural extension officer before acting.)`, sourceType: 'llm' };
    } catch (e) {
      return { message: `I could not reach the AI assistant (${e.message}), and I do not have verified database information that matches your question. Please try rephrasing with the crop and symptoms, or consult your local agricultural extension officer.`, sourceType: 'none' };
    }
  }
  return { message: 'I do not have verified information in the PlantCare database that matches your question, and no AI assistant is configured. Please try naming the crop and the symptoms you see, or consult your local agricultural extension officer for a confirmed diagnosis.', sourceType: 'none' };
}
module.exports = { answerQuestion, chatbotStatus, llmConfig, composeDbAnswer, scoreDisease, rankDiseases, refersToDetection, SYSTEM_PROMPT };
