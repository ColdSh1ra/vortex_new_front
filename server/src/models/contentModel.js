const fs = require('fs').promises;
const { VORTEX_DATA_PATH, MONGODB_URI } = require('../config/constants');
const { createMongoContentStore, connectFromEnv } = require('./mongoContentStore');

/**
 * Where published content lives:
 * - MONGODB_URI set (Vercel): MongoDB, see mongoContentStore.js. vortex.json is only the fallback
 *   while MongoDB holds no catalog or has not been reachable since the instance started.
 * - otherwise (local dev, VPS): the file vortex.json, which uploads replace.
 */
const contentModel = {
  // Tests may swap in another store.
  mongo: MONGODB_URI ? createMongoContentStore({ connect: connectFromEnv }) : null,
  async readFile() {
    return JSON.parse(await fs.readFile(VORTEX_DATA_PATH, 'utf8'));
  },
  async getContent() {
    return (contentModel.mongo && await contentModel.mongo.getContent()) || contentModel.readFile();
  },
};

module.exports = contentModel;
