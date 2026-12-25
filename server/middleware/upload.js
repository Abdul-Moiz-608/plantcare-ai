const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { validateImage, MIME_TO_EXT } = require('../utils/fileSignature');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxFileSize, files: 1 },
  fileFilter(req, file, cb) {
    if (!MIME_TO_EXT[file.mimetype]) return cb(new ApiError(400, 'INVALID_IMAGE', 'Only JPG, PNG or WebP images are allowed.'));
    return cb(null, true);
  },
});
// After multer: verify magic bytes match the declared MIME type.
function validateUploadedImage({ required = true } = {}) {
  return (req, res, next) => {
    if (!req.file) {
      if (required) return next(new ApiError(400, 'IMAGE_REQUIRED', 'An image file is required (multipart field "image").'));
      return next();
    }
    const result = validateImage(req.file.buffer, req.file.mimetype);
    if (!result.valid) return next(new ApiError(400, 'INVALID_IMAGE', result.reason));
    req.file.detectedExt = result.ext;
    req.file.detectedMime = result.mime;
    return next();
  };
}
module.exports = { upload, validateUploadedImage };
