const test = require('node:test');
const assert = require('node:assert');
const { parseHFResponse, normalizePredictions, aiStatus } = require('../services/aiProvider');
test('parses flat HF response into sorted top-3', () => {
  const out = parseHFResponse([
    { label: 'Tomato___healthy', score: 0.1 }, { label: 'Tomato___Early_blight', score: 0.8 },
    { label: 'Tomato___Late_blight', score: 0.05 }, { label: 'Potato___healthy', score: 0.03 }]);
  assert.strictEqual(out.length, 3);
  assert.strictEqual(out[0].label, 'Tomato___Early_blight');
  assert.strictEqual(out[0].confidence, 0.8);
});
test('parses nested HF response', () => {
  const out = parseHFResponse([[{ label: 'Apple___healthy', score: 0.9 }]]);
  assert.strictEqual(out[0].label, 'Apple___healthy');
});
test('rejects invalid HF shapes and confidences', () => {
  assert.throws(() => parseHFResponse({ error: 'model not found' }), /unexpected response shape/);
  assert.throws(() => parseHFResponse([{ label: 'X', score: 1.5 }]), /invalid confidence/);
  assert.throws(() => parseHFResponse([]), /unexpected response shape/);
});
test('normalizePredictions derives crop/disease/healthy from labels', () => {
  const out = normalizePredictions([{ label: 'Pepper,_bell___healthy', confidence: 0.7 }]);
  assert.deepStrictEqual([out[0].crop, out[0].diseaseName, out[0].isHealthy], ['Bell Pepper', 'Healthy', true]);
});
test('aiStatus reflects env without exposing secrets', () => {
  const s = aiStatus();
  assert.ok('configured' in s && 'provider' in s && 'model' in s);
  assert.ok(!JSON.stringify(s).toLowerCase().includes('token'));
});
