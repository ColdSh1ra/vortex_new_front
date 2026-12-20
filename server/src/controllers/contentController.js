const { createHash, timingSafeEqual } = require('node:crypto');
const cms = require('../services/cmsService');
const { saveUploadedContent } = require('../services/contentUploadService');
const { CMS_UPLOAD_SECRET } = require('../config/constants');
const { endPreview, privacyHeaders, clearPreview } = require('../middleware/cmsPreview');
async function getContent(req, res) {
  try {
    const snapshot = await cms.snapshot({ previewToken: req.cmsPreview?.token });
    if (snapshot.preview) privacyHeaders(res);
    else res.set('Cache-Control', 'no-cache');
    // ?lang=en returns only { en: ... }: pages carry one language and fetch another when switching.
    const language = typeof req.query.lang === 'string' && Object.hasOwn(snapshot.content, req.query.lang) ? req.query.lang : null;
    res.status(200).json(language ? { [language]: snapshot.content[language] } : snapshot.content);
  } catch (error) {
    if (req.cmsPreview) privacyHeaders(res);
    if (error.status === 403) clearPreview(req, res);
    res.status(error.status === 403 ? 403 : 503).set('Retry-After', '60').json({ code: error.status === 403 ? 'PREVIEW_FORBIDDEN' : 'CONTENT_UNAVAILABLE' });
  }
}

const digest = value => createHash('sha256').update(value).digest();
/** Runs before the body is read, so an unauthenticated caller cannot make the server parse megabytes. */
function authorizeUpload(req, res, next) {
  res.set('Cache-Control', 'no-store');
  if (CMS_UPLOAD_SECRET.length < 32) return res.status(503).json({ code: 'CONTENT_UPLOAD_DISABLED' });
  const token = (req.get('authorization') || '').match(/^Bearer[ ]+(\S+)$/i)?.[1];
  if (!token || !timingSafeEqual(digest(token), digest(CMS_UPLOAD_SECRET))) {
    return res.status(401).set('WWW-Authenticate', 'Bearer').json({ code: 'UNAUTHORIZED' });
  }
  next();
}
async function uploadContent(req, res) {
  if (!req.is('application/json')) return res.status(415).json({ code: 'UNSUPPORTED_MEDIA_TYPE' });
  try {
    const saved = await saveUploadedContent(req.body);
    console.info('CMS content uploaded:', saved.backup, `${saved.bytes} bytes`);
    res.status(201).json({ ok: true, ...saved });
  } catch (error) {
    if (error.code === 'CONTENT_INVALID') return res.status(422).json({ code: 'CONTENT_INVALID' });
    console.error('CMS content upload failed:', error.code || error.message);
    // EROFS: read-only filesystem, e.g. a serverless deployment.
    const readOnly = ['EROFS', 'EACCES', 'EPERM'].includes(error.code);
    res.status(readOnly ? 503 : 500).json({ code: readOnly ? 'CONTENT_STORAGE_READ_ONLY' : 'CONTENT_STORAGE_FAILED' });
  }
}
module.exports = { getContent, authorizeUpload, uploadContent, endPreview };
