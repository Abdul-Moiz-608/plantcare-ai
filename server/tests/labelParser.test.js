const test = require('node:test');
const assert = require('node:assert');
const { parseLabel, normalizeLabel, matchDisease } = require('../utils/labelParser');
const { DISEASES, CROPS } = require('../services/seedData');

test('seed catalogue has 14 crops and 38 unique canonical labels', () => {
  assert.strictEqual(CROPS.length, 14);
  assert.strictEqual(DISEASES.length, 38);
  assert.strictEqual(new Set(DISEASES.map((d) => d[0])).size, 38);
});
test('all 38 canonical labels parse with a crop and disease/healthy flag', () => {
  for (const [label, crop, name] of DISEASES) {
    const p = parseLabel(label);
    assert.strictEqual(p.crop, crop, label);
    assert.strictEqual(p.isHealthy, name === 'Healthy', label);
    assert.ok(p.diseaseName.length > 0, label);
  }
});
test('spaced and alias variants normalize to the seeded label', () => {
  const diseases = DISEASES.map((d) => ({ modelLabel: d[0] }));
  const cases = [
    ['Tomato Early blight', 'Tomato___Early_blight'],
    ['Corn Common rust', 'Corn_(maize)___Common_rust_'],
    ['Maize northern leaf blight', 'Corn_(maize)___Northern_Leaf_Blight'],
    ['Bell Pepper Bacterial spot', 'Pepper,_bell___Bacterial_spot'],
    ['Pepper, bell___healthy', 'Pepper,_bell___healthy'],
    ['Cherry Powdery mildew', 'Cherry_(including_sour)___Powdery_mildew'],
    ['Orange Huanglongbing (Citrus greening)', 'Orange___Haunglongbing_(Citrus_greening)'],
    ['Orange Citrus greening', 'Orange___Haunglongbing_(Citrus_greening)'],
    ['Tomato Spider mites Two-spotted spider mite', 'Tomato___Spider_mites Two-spotted_spider_mite'],
    ['Corn Cercospora leaf spot Gray leaf spot', 'Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot'],
  ];
  for (const [input, expected] of cases) {
    assert.strictEqual(matchDisease(input, diseases).modelLabel, expected, input);
    assert.strictEqual(normalizeLabel(input), normalizeLabel(expected), input);
  }
  assert.strictEqual(matchDisease('Banana___Whatever', diseases), null);
});
