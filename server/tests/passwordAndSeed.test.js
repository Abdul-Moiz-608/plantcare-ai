const test = require('node:test');
const assert = require('node:assert');
const { validatePassword } = require('../utils/password');
const { DISEASES, treatmentsFor } = require('../services/seedData');
test('password policy', () => {
  assert.strictEqual(validatePassword('short').valid, false);
  assert.strictEqual(validatePassword('long-enough-password').valid, true);
  assert.strictEqual(validatePassword('x'.repeat(129)).valid, false);
  assert.strictEqual(validatePassword(undefined).valid, false);
});
test('every disease has symptoms and safe treatments with sources', () => {
  for (const d of DISEASES) {
    assert.ok(d[7].length >= 2, d[0]);
    const treatments = treatmentsFor(d);
    assert.ok(treatments.length >= 3, d[0]);
    for (const t of treatments) {
      assert.match(t.sourceUrl, /^https?:\/\//, d[0]);
      assert.ok(['extension-guidance', 'general-guidance'].includes(t.verificationStatus), d[0]);
      // No dosage-like instructions (e.g. "2 ml per litre", "5 g/L").
      assert.doesNotMatch(t.description + (t.applicationInstructions || ''), /\d+\s*(ml|g|kg|oz|tbsp|tsp)\s*(\/|per)/i, d[0]);
    }
    const chemical = treatments.find((t) => t.treatmentType === 'chemical');
    if (d[2] !== 'Healthy') {
      assert.ok(chemical, d[0]);
      assert.match(chemical.description, /registered product label and local extension advice/);
    }
  }
});
