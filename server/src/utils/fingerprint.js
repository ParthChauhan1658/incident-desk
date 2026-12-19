const crypto = require('crypto');

function makeFingerprint(serviceId, source, title) {
  const raw = [
    String(serviceId),
    (source || '').trim().toLowerCase(),
    title.trim().toLowerCase(),
  ].join('|');
  return crypto.createHash('sha256').update(raw).digest('hex');
}

module.exports = makeFingerprint;