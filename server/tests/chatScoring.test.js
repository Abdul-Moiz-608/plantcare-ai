const test = require('node:test');
const assert = require('node:assert');
const { scoreDisease, rankDiseases, SUFFICIENT_SCORE } = require('../utils/chatScoring');
const { DISEASES, treatmentsFor } = require('../services/seedData');
const diseases = DISEASES.map((d) => ({ name: d[2], crop: { name: d[1] }, description: d[5], causes: d[6],
  symptoms: d[7].map((s) => ({ symptom: s })), treatments: treatmentsFor(d) }));
test('relevant disease ranks first with sufficient score', () => {
  const ranked = rankDiseases('How do I treat early blight on tomato with concentric ring spots?', diseases);
  assert.ok(ranked.length >= 1);
  assert.strictEqual(ranked[0].disease.name, 'Early Blight');
  assert.strictEqual(ranked[0].disease.crop.name, 'Tomato');
  assert.ok(ranked[0].score >= SUFFICIENT_SCORE, `score ${ranked[0].score}`);
});
test('unrelated question scores below threshold', () => {
  const ranked = rankDiseases('What is the weather forecast for tomorrow in the city?', diseases);
  assert.ok(!ranked.length || ranked[0].score < SUFFICIENT_SCORE);
  assert.strictEqual(scoreDisease('', diseases[0]), 0);
});
test('citrus greening query finds huanglongbing', () => {
  const ranked = rankDiseases('orange tree blotchy yellow mottling misshapen fruit huanglongbing', diseases);
  assert.strictEqual(ranked[0].disease.name, 'Huanglongbing (Citrus Greening)');
});
test('general crop care question does not match a disease', () => {
  const ranked = rankDiseases('How often should I water tomato plants in hot weather in Punjab?', diseases);
  assert.ok(!ranked.length || ranked[0].score < SUFFICIENT_SCORE, `score ${ranked[0] && ranked[0].score}`);
});
