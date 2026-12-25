const test = require('node:test');
const assert = require('node:assert');
const { refersToDetection } = require('../services/chatbot');
test('general questions do not refer to the linked detection', () => {
  assert.strictEqual(refersToDetection('How often should I water tomato plants?'), false);
  assert.strictEqual(refersToDetection('What fertilizer is best for wheat?'), false);
  assert.strictEqual(refersToDetection('Tell me about potato late blight'), false);
});
test('scan follow-ups refer to the linked detection', () => {
  assert.strictEqual(refersToDetection('How do I treat this disease?'), true);
  assert.strictEqual(refersToDetection('What was my scan result?'), true);
  assert.strictEqual(refersToDetection('How can I cure it?'), true);
});
