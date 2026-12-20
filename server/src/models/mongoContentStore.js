/**
 * Published content kept in MongoDB, for deployments without a writable disk (Vercel).
 *
 * Collections:
 * - content:          { _id: 'published', version, data, savedAt, bytes } — what the site shows;
 * - content_versions: { _id: <version>, data, savedAt, bytes } — every upload, newest VERSION_LIMIT kept.
 *
 * `data` is the catalog as a JSON string, not a document: catalog keys contain dots
 * (`ui["nav.home"]`), which MongoDB field names handle badly, and a string keeps key order.
 *
 * Reads are served from memory. At most once per CHECK_INTERVAL_MS an instance asks MongoDB for the
 * published version id only, and loads the catalog when it changed. While MongoDB is unreachable,
 * the last catalog in memory is served; with nothing in memory, getPublished() returns null and the
 * caller falls back to the bundled vortex.json.
 *
 * The catalog in memory is shared by every request and deep-frozen: callers must not change it.
 */
const deepFreeze = require('../utils/deepFreeze');
const CHECK_INTERVAL_MS = 30_000;
const TIMEOUT_MS = 2_000;
const VERSION_LIMIT = 300;
const PUBLISHED_ID = 'published';

function createMongoContentStore({ connect, now = () => Date.now(), checkIntervalMs = CHECK_INTERVAL_MS, logger = console } = {}) {
  let cache = null; // { version, catalog }
  let checkedAt = -Infinity;
  let refreshing = null;
  let failing = false;

  async function collections() {
    const db = await connect();
    return { published: db.collection('content'), versions: db.collection('content_versions') };
  }

  async function refresh() {
    try {
      const { published } = await collections();
      const head = await published.findOne({ _id: PUBLISHED_ID }, { projection: { version: 1 }, maxTimeMS: TIMEOUT_MS });
      if (head && head.version !== cache?.version) {
        const doc = await published.findOne({ _id: PUBLISHED_ID }, { maxTimeMS: TIMEOUT_MS });
        if (doc) cache = { version: doc.version, catalog: deepFreeze(JSON.parse(doc.data)) };
      }
      if (failing) logger.info('Content store: MongoDB is reachable again.');
      failing = false;
    } catch (error) {
      // Logged once per outage, not on every check.
      if (!failing) logger.error('Content store: MongoDB read failed, serving the last known content:', error.message);
      failing = true;
    } finally {
      checkedAt = now();
    }
  }

  /** { version, catalog } of the published content (frozen), or null when MongoDB has none or was never reachable. */
  async function getPublished() {
    if (now() - checkedAt >= checkIntervalMs) {
      refreshing ??= refresh().finally(() => { refreshing = null; });
      await refreshing;
    }
    return cache;
  }

  /** Stores an upload as a new version and makes it the published one. */
  async function save(catalog, { version, savedAt, data }) {
    const { published, versions } = await collections();
    const bytes = Buffer.byteLength(data);
    await versions.insertOne({ _id: version, data, savedAt, bytes });
    await published.updateOne(
      { _id: PUBLISHED_ID },
      { $set: { version, data, savedAt, bytes } },
      { upsert: true },
    );
    cache = { version, catalog: deepFreeze(structuredClone(catalog)) };
    checkedAt = now();
    // History is a convenience: failing to trim it must not fail the upload.
    try {
      const old = await versions.find({}, { projection: { _id: 1 } }).sort({ savedAt: -1 }).skip(VERSION_LIMIT).toArray();
      if (old.length) await versions.deleteMany({ _id: { $in: old.map(item => item._id) } });
    } catch (error) {
      logger.error('Content store: could not trim old versions:', error.message);
    }
    return { bytes };
  }

  return { getPublished, save, clear: () => { cache = null; checkedAt = -Infinity; } };
}

let client;
/** One MongoClient per function instance, reused across requests. */
function connectFromEnv() {
  if (!client) {
    const { MongoClient } = require('mongodb');
    client = new MongoClient(process.env.MONGODB_URI, {
      appName: 'vortex-site',
      serverSelectionTimeoutMS: TIMEOUT_MS,
      connectTimeoutMS: TIMEOUT_MS,
      maxPoolSize: 5,
    });
    // On Vercel, closes idle connections before the instance is suspended.
    try { require('@vercel/functions').attachDatabasePool(client); } catch { /* not on Vercel */ }
  }
  return client.connect().then(connected => connected.db((process.env.MONGODB_DB || '').trim() || 'vortex_site'));
}

async function closeClient() {
  if (client) await client.close();
  client = undefined;
}

module.exports = { createMongoContentStore, connectFromEnv, closeClient, CHECK_INTERVAL_MS, VERSION_LIMIT };
