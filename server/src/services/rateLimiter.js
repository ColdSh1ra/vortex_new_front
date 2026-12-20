const { createHmac } = require('node:crypto');
const { MONGODB_URI } = require('../config/constants');
const { connectFromEnv } = require('../models/mongoContentStore');
const serverKey = require('../security/serverKey');

const TIMEOUT_MS = 2_000;
const COLLECTION = 'rate_limits';

/**
 * Counts events per key (an IP address, a phone number) in fixed windows of `windowMs`.
 *
 * With MongoDB (Vercel) the counters are shared by all function instances: collection rate_limits,
 * { _id: "<name>:<hashed key>:<window>", count, expiresAt }, removed by a TTL index when the window
 * ends. Keys are stored as HMAC hashes, never as phone numbers or IP addresses.
 * Without MongoDB, or while it fails, the counters are kept in this instance's memory.
 */
function createRateLimiter({ name, windowMs, max, maxTracked = 10_000, connect = MONGODB_URI ? connectFromEnv : null, now = Date.now, logger = console }) {
  const hashKey = serverKey('rate-limit');
  const memory = new Map(); // key -> { window, count }
  let indexReady = null;
  let failing = false;

  const windowOf = (time) => Math.floor(time / windowMs);
  const idOf = (key, window) => `${name}:${createHmac('sha256', hashKey).update(key).digest('base64url').slice(0, 22)}:${window}`;

  async function collection() {
    const rateLimits = (await connect()).collection(COLLECTION);
    indexReady ??= rateLimits.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch((error) => { indexReady = null; throw error; });
    await indexReady;
    return rateLimits;
  }

  async function withMongo(action, fallback) {
    if (!connect) return fallback();
    try {
      const result = await action(await collection());
      if (failing) logger.info(`Rate limit ${name}: MongoDB is reachable again.`);
      failing = false;
      return result;
    } catch (error) {
      if (!failing) logger.error(`Rate limit ${name}: MongoDB failed, counting in memory:`, error.message);
      failing = true;
      return fallback();
    }
  }

  function memoryCount(key, window) {
    const entry = memory.get(key);
    return entry?.window === window ? entry.count : 0;
  }

  function memoryRecord(key, window) {
    if (!memory.has(key) && memory.size >= maxTracked) {
      for (const [item, entry] of memory) if (entry.window !== window) memory.delete(item);
      // Still full: forget the oldest key rather than grow without bound.
      if (memory.size >= maxTracked) memory.delete(memory.keys().next().value);
    }
    memory.set(key, { window, count: memoryCount(key, window) + 1 });
  }

  return {
    /** True when `key` already has `max` events in the current window. */
    async isLimited(key) {
      const window = windowOf(now());
      const count = await withMongo(
        async (rateLimits) => (await rateLimits.findOne({ _id: idOf(key, window) }, { projection: { count: 1 }, maxTimeMS: TIMEOUT_MS }))?.count ?? 0,
        () => memoryCount(key, window),
      );
      return count >= max;
    },
    /** Counts one event for `key`. */
    async record(key) {
      const window = windowOf(now());
      await withMongo(
        (rateLimits) => rateLimits.updateOne(
          { _id: idOf(key, window) },
          { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * windowMs) } },
          { upsert: true, maxTimeMS: TIMEOUT_MS },
        ),
        () => memoryRecord(key, window),
      );
    },
  };
}

module.exports = { createRateLimiter };
