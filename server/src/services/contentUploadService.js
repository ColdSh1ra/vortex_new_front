const fs = require('fs').promises;
const path = require('path');
const { VORTEX_DATA_PATH } = require('../config/constants');
const { validateCatalog } = require('./cmsService');
const contentModel = require('../models/contentModel');
const sanitizeContent = require('../security/sanitizeContent');

class ContentUploadError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

// vortex-DD-MM-YYYY-<unix ms>.json, the date in Kyiv time.
function backupFileName(date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', year: 'numeric',
  }).formatToParts(date).map(part => [part.type, part.value]));
  return `vortex-${parts.day}-${parts.month}-${parts.year}-${date.getTime()}.json`;
}

async function replaceFile(file, data) {
  const temporary = `${file}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(temporary, data, { flag: 'wx' });
    await fs.rename(temporary, file);
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
}

let queue = Promise.resolve();

/**
 * Stores a catalog uploaded by the CMS. With MongoDB (contentModel.mongo): as a new version that
 * becomes the published one. Otherwise: first as a dated copy next to vortex.json, then as
 * vortex.json itself (written to a temporary file and renamed, so a reader never sees half a file).
 * Either way the response names the copy in `backup`. Uploads run one at a time per instance;
 * the last one wins.
 */
async function saveUploadedContent(catalog) {
  try {
    validateCatalog(catalog);
    // The site sanitizes on every read; a catalog it cannot sanitize would take the site down.
    await sanitizeContent(structuredClone(catalog));
  } catch {
    throw new ContentUploadError(422, 'CONTENT_INVALID');
  }
  const data = `${JSON.stringify(catalog, null, 2)}\n`;
  const run = queue.then(async () => {
    const savedAt = new Date();
    const backup = backupFileName(savedAt);
    if (contentModel.mongo) {
      const { bytes } = await contentModel.mongo.save(catalog, { version: backup, savedAt, data });
      return { backup, savedAt: savedAt.toISOString(), bytes };
    }
    await fs.writeFile(path.join(path.dirname(VORTEX_DATA_PATH), backup), data, { flag: 'wx' });
    await replaceFile(VORTEX_DATA_PATH, data);
    return { backup, savedAt: savedAt.toISOString(), bytes: Buffer.byteLength(data) };
  });
  queue = run.catch(() => {});
  return run;
}

module.exports = { saveUploadedContent, backupFileName, ContentUploadError };
