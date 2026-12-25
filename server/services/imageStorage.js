const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

function storageMode() {
  if (env.imageStorage === 'db' || env.isVercel) return 'db';
  return 'local'; // 'local' and 'auto' (non-Vercel)
}
async function saveImage({ buffer, mimeType, ext, originalName, userId }) {
  if (storageMode() === 'db') {
    const { StoredImage } = require('../models');
    const row = await StoredImage.create({ userId: userId || null, data: buffer, mimeType, originalName: originalName || null, size: buffer.length });
    return { imagePath: `db:${row.id}`, mimeType };
  }
  await fs.mkdir(env.uploadDir, { recursive: true });
  const filename = `${Date.now()}-${crypto.randomBytes(12).toString('hex')}.${ext}`;
  await fs.writeFile(path.join(env.uploadDir, filename), buffer);
  return { imagePath: `local:${filename}`, mimeType };
}
async function readImage(imagePath) {
  if (!imagePath) throw ApiError.notFound('Image not found');
  if (imagePath.startsWith('db:')) {
    const { StoredImage } = require('../models');
    const row = await StoredImage.findByPk(Number(imagePath.slice(3)));
    if (!row) throw ApiError.notFound('Image not found');
    return { buffer: row.data, mimeType: row.mimeType };
  }
  if (imagePath.startsWith('local:')) {
    const filename = path.basename(imagePath.slice(6)); // prevent traversal
    try {
      const buffer = await fs.readFile(path.join(env.uploadDir, filename));
      const ext = path.extname(filename).slice(1).toLowerCase();
      const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      return { buffer, mimeType };
    } catch (e) { throw ApiError.notFound('Image not found'); }
  }
  throw ApiError.notFound('Image not found');
}
async function deleteImage(imagePath) {
  if (!imagePath) return;
  try {
    if (imagePath.startsWith('db:')) {
      const { StoredImage } = require('../models');
      await StoredImage.destroy({ where: { id: Number(imagePath.slice(3)) } });
    } else if (imagePath.startsWith('local:')) {
      await fs.unlink(path.join(env.uploadDir, path.basename(imagePath.slice(6))));
    }
  } catch (e) { /* best-effort cleanup */ }
}
module.exports = { saveImage, readImage, deleteImage, storageMode };
