const { createHmac, timingSafeEqual } = require('node:crypto');

const COOKIE_NAME = 'fbc_admin_session';
const SESSION_TTL_SECONDS = 8 * 60 * 60;

function signatureFor(expiresAt, secret) {
  return createHmac('sha256', secret)
    .update(`fbc-admin:${expiresAt}`)
    .digest('hex');
}

function readCookie(req) {
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader !== 'string') return null;

  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0 || part.slice(0, separator).trim() !== COOKIE_NAME) continue;
    return part.slice(separator + 1).trim();
  }
  return null;
}

function constantTimeEqual(left, right) {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

function isAdminRequest(req) {
  const secret = process.env.LOYALTY_ADMIN_TOKEN;
  const cookie = readCookie(req);
  if (!secret || !cookie) return false;

  const [expiresText, signature, ...extra] = cookie.split('.');
  if (extra.length || !/^\d{10}$/.test(expiresText) || !/^[a-f0-9]{64}$/.test(signature || '')) return false;

  const expiresAt = Number(expiresText);
  if (expiresAt <= Math.floor(Date.now() / 1000)) return false;
  return constantTimeEqual(signature, signatureFor(expiresAt, secret));
}

function passwordMatches(password, secret) {
  return typeof password === 'string' && typeof secret === 'string'
    && constantTimeEqual(password, secret);
}

function createSessionCookie(secret) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const value = `${expiresAt}.${signatureFor(expiresAt, secret)}`;
  return `${COOKIE_NAME}=${value}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}`;
}

function clearSessionCookie() {
  return `${COOKIE_NAME}=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

module.exports = {
  clearSessionCookie,
  createSessionCookie,
  isAdminRequest,
  passwordMatches
};
