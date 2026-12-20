const fs = require('fs').promises;
const { VORTEX_DATA_PATH, MONGODB_URI } = require('../config/constants');
const { createMongoContentStore, connectFromEnv } = require('./mongoContentStore');
const deepFreeze = require('../utils/deepFreeze');

/**
 * Where published content lives:
 * - MONGODB_URI set (Vercel): MongoDB, see mongoContentStore.js. vortex.json is only the fallback
 *   while MongoDB holds no catalog or has not been reachable since the instance started.
 * - otherwise (local dev, VPS): the file vortex.json, which uploads replace.
 *
 * getPublished() returns { catalog, version, source }. The catalog is shared and frozen; `version`
 * changes whenever the content does, so callers can cache what they derive from it.
 */
let fileCache = null; // { stamp, catalog }

const contentModel = {
  // Tests may swap in another store.
  mongo: MONGODB_URI ? createMongoContentStore({ connect: connectFromEnv }) : null,
  async readFile() {
    return JSON.parse(await fs.readFile(VORTEX_DATA_PATH, 'utf8'));
  },
  async getPublished() {
    const published = contentModel.mongo && await contentModel.mongo.getPublished();
    if (published) return { catalog: published.catalog, version: published.version, source: 'mongo' };
    // A cheap stat per request; the file is read again only after it was replaced.
    const stat = await fs.stat(VORTEX_DATA_PATH);
    const stamp = `${VORTEX_DATA_PATH}:${stat.mtimeMs}:${stat.size}`;
    if (fileCache?.stamp !== stamp) fileCache = { stamp, catalog: deepFreeze(await contentModel.readFile()) };
    return { catalog: fileCache.catalog, version: fileCache.stamp, source: 'file' };
  },
  async getContent() {
    return (await contentModel.getPublished()).catalog;
  },
};

module.exports = contentModel;
