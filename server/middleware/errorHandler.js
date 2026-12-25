const ApiError = require('../utils/ApiError');
function notFound(req, res, next) { next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`)); }
// Centralized error handler emitting the contract envelope.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'Internal server error';
  let details = err.details;
  if (err.name === 'SequelizeUniqueConstraintError') { status = 409; code = 'CONFLICT'; message = 'A record with these unique values already exists.'; }
  else if (err.name === 'SequelizeValidationError') { status = 400; code = 'VALIDATION_ERROR'; message = 'Validation failed.'; details = err.errors.map((e) => ({ field: e.path, message: e.message })); }
  else if (err.name && err.name.startsWith('SequelizeConnection')) { status = 503; code = 'DATABASE_UNAVAILABLE'; message = 'Database is unavailable. Please try again later.'; }
  else if (err.code === 'LIMIT_FILE_SIZE') { status = 413; code = 'FILE_TOO_LARGE'; message = 'Uploaded file exceeds the maximum allowed size.'; }
  else if (err.name === 'MulterError') { status = 400; code = 'UPLOAD_ERROR'; message = err.message; }
  if (status >= 500 && code === 'INTERNAL_ERROR') { console.error(err); message = 'Internal server error'; }
  const error = { code, message };
  if (details) error.details = details;
  res.status(status).json({ success: false, error });
}
module.exports = { errorHandler, notFound };
