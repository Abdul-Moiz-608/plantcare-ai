const rateLimit = require('express-rate-limit');
const handler = (req, res) => res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' } });
const base = { standardHeaders: true, legacyHeaders: false, handler };
const generalLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, max: 600 });
const authLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, max: 30 });
const detectionLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, max: 60 });
const chatLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, max: 120 });
module.exports = { generalLimiter, authLimiter, detectionLimiter, chatLimiter };
