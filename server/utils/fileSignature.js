// Magic-byte image signature detection (pure, unit-tested).
function detectImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  const b = buffer;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return { ext: 'png', mime: 'image/png' };
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  return null;
}
const MIME_TO_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
function validateImage(buffer, declaredMime) {
  const detected = detectImageType(buffer);
  if (!detected) return { valid: false, reason: 'File signature is not a supported JPG, PNG or WebP image.' };
  if (declaredMime && MIME_TO_EXT[declaredMime] && MIME_TO_EXT[declaredMime] !== detected.ext) {
    return { valid: false, reason: `Declared type ${declaredMime} does not match file signature (${detected.mime}).` };
  }
  return { valid: true, ...detected };
}
module.exports = { detectImageType, validateImage, MIME_TO_EXT };
