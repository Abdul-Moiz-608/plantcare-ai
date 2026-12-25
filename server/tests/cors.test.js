const test = require('node:test');
const assert = require('node:assert/strict');
const { isOriginAllowed } = require('../utils/cors');

test('same-origin Vercel domain is allowed even if not in CLIENT_URL', () => {
  assert.equal(isOriginAllowed('https://plantcare-ai-jade.vercel.app', 'plantcare-ai-jade.vercel.app', ['http://localhost:5173']), true);
});
test('allowlisted cross-origin is allowed', () => {
  assert.equal(isOriginAllowed('http://localhost:5173', 'api.example.com', ['http://localhost:5173']), true);
});
test('unknown cross-origin is rejected', () => {
  assert.equal(isOriginAllowed('https://evil.example.com', 'plantcare-ai-jade.vercel.app', ['http://localhost:5173']), false);
});
test('missing origin (curl/server-to-server) is allowed', () => {
  assert.equal(isOriginAllowed(undefined, 'plantcare-ai-jade.vercel.app', []), true);
});
