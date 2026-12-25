class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message); this.status = status; this.code = code; this.details = details;
  }
  static badRequest(msg = 'Bad request', code = 'BAD_REQUEST', details) { return new ApiError(400, code, msg, details); }
  static unauthorized(msg = 'Authentication required') { return new ApiError(401, 'UNAUTHORIZED', msg); }
  static forbidden(msg = 'Forbidden') { return new ApiError(403, 'FORBIDDEN', msg); }
  static notFound(msg = 'Not found') { return new ApiError(404, 'NOT_FOUND', msg); }
  static conflict(msg = 'Conflict') { return new ApiError(409, 'CONFLICT', msg); }
}
module.exports = ApiError;
