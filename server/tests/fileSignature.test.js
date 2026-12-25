const test = require('node:test');
const assert = require('node:assert');
const { detectImageType, validateImage } = require('../utils/fileSignature');
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP')]);
const gif = Buffer.concat([Buffer.from('GIF89a'), Buffer.from([0, 0, 0, 0, 0, 0])]);
test('detects jpg/png/webp magic bytes', () => {
  assert.strictEqual(detectImageType(jpg).ext, 'jpg');
  assert.strictEqual(detectImageType(png).ext, 'png');
  assert.strictEqual(detectImageType(webp).ext, 'webp');
});
test('rejects gif and mismatched declared mime', () => {
  assert.strictEqual(detectImageType(gif), null);
  assert.strictEqual(validateImage(gif, 'image/gif').valid, false);
  assert.strictEqual(validateImage(png, 'image/jpeg').valid, false);
  assert.strictEqual(validateImage(jpg, 'image/jpeg').valid, true);
  assert.strictEqual(validateImage(Buffer.alloc(3), 'image/png').valid, false);
});
