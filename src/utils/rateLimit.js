function rateLimit(limit, windowMs) {
  const store = new Map();
  return function (req, res, next) {
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || req.connection.remoteAddress || 'ip';
    const key = `${ip}:${req.path}`;
    const now = Date.now();
    const ent = store.get(key);
    if (!ent || (now > ent.reset)) {
      store.set(key, { count: 1, reset: now + windowMs });
      return next();
    }
    if (ent.count < limit) {
      ent.count += 1;
      return next();
    }
    res.status(429).json({ error: 'rate_limited' });
  };
}

module.exports = rateLimit;
