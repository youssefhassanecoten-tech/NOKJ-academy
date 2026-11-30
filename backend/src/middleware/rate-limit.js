'use strict';
// Small in-memory rate limiter for auth endpoints. No dependency needed. A
// restart clears the counters, which is fine for a small server.

const hits = new Map();

function rateLimit(max, windowMs) {
  return function (req, res, next) {
    const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
    const now = Date.now();
    let record = hits.get(ip);
    if (!record || now - record.start > windowMs) {
      record = { start: now, count: 0 };
      hits.set(ip, record);
    }
    record.count += 1;
    if (record.count > max) {
      return res.status(429).json({ error: 'Too many attempts. Please try again later.' });
    }
    return next();
  };
}

module.exports = { rateLimit };
