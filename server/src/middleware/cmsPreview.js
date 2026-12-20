const { createCipheriv, createDecipheriv, randomBytes } = require('node:crypto');
const cms = require('../services/cmsService');
const serverKey = require('../security/serverKey');
const COOKIE = 'vortex-cms-preview';
const TTL = 15 * 60 * 1000;
const COOKIE_VALUE = /(?:^|;\s*)vortex-cms-preview=([A-Za-z0-9_-]{40,400})(?:;|$)/;

/*
 * The preview session lives in the cookie itself, not in server memory: on Vercel the next request
 * may reach another function instance. The cookie holds { CMS token, expiry } encrypted with
 * AES-256-GCM, so the visitor can neither read the token nor change the expiry. The key is the
 * same in every instance (see serverKey).
 */
const KEY = serverKey('cms-preview-cookie');
function seal(session) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', KEY, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(session), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}
function unseal(value) {
  try {
    const raw = Buffer.from(value, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', KEY, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const session = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8'));
    return typeof session?.token === 'string' && cms.TOKEN.test(session.token) && Number.isFinite(session.expiresAt) ? session : null;
  } catch { return null; }
}
function privacyHeaders(res) {
  res.set({ 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Referrer-Policy': 'no-referrer' });
}
function clearPreview(req, res) {
  if (!req.headers.cookie?.includes(`${COOKIE}=`)) return;
  res.clearCookie(COOKIE, { path: '/', sameSite: 'lax', httpOnly: true, secure: req.secure || process.env.NODE_ENV === 'production' });
}
function previewError(res, status = 403) {
  privacyHeaders(res);
  if (status === 403) clearPreview(res.req, res);
  return res.status(status).type('html').send('<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow,noarchive"><title>Preview unavailable | Vortex</title><body><h1>Попередній перегляд недоступний</h1><p>Посилання недійсне або строк його дії минув. Відкрийте нове посилання з CMS.</p><p><a href="/">Повернутися на публічний сайт</a></p></body></html>');
}
async function cmsPreview(req, res, next) {
  if (req.path === '/api/content/preview/end' && req.method === 'POST') return next();
  if (/^\/(?:assets|imgs|icons|bgs|fonts)\//.test(req.path)) return next();
  const url = new URL(req.originalUrl, 'http://localhost');
  if (url.searchParams.has('cms_preview')) {
    privacyHeaders(res);
    const tokens = url.searchParams.getAll('cms_preview');
    if (!['GET', 'HEAD'].includes(req.method) || req.path.startsWith('/api/') || tokens.length !== 1 || !cms.TOKEN.test(tokens[0])) return previewError(res);
    try {
      await cms.snapshot({ previewToken: tokens[0] });
      res.cookie(COOKIE, seal({ token: tokens[0], expiresAt: Date.now() + TTL }), { httpOnly: true, sameSite: 'lax', secure: req.secure || process.env.NODE_ENV === 'production', path: '/', maxAge: TTL });
      url.searchParams.delete('cms_preview');
      return res.redirect(303, url.pathname + url.search + url.hash);
    } catch (error) { return previewError(res, error.status === 403 ? 403 : 503); }
  }
  const value = req.headers.cookie?.match(COOKIE_VALUE)?.[1];
  if (value) {
    privacyHeaders(res);
    const session = unseal(value);
    if (!session || session.expiresAt <= Date.now()) {
      if (req.path.startsWith('/api/')) { clearPreview(req, res); return res.status(403).json({ code: 'PREVIEW_FORBIDDEN' }); }
      return previewError(res);
    }
    req.cmsPreview = session;
  }
  next();
}
function endPreview(req, res) {
  clearPreview(req, res);
  privacyHeaders(res);
  res.status(204).end();
}
module.exports = { cmsPreview, endPreview, privacyHeaders, previewError, clearPreview };
