const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { once } = require('node:events');
const { createRateLimiter } = require('../src/services/rateLimiter');
const cms = require('../src/services/cmsService');
const { cmsPreview } = require('../src/middleware/cmsPreview');
const contentRoutes = require('../src/routes/contentRoutes');
const local = require('../data/vortex.json');

const quiet = { info() {}, error() {} };

/** In-memory stand-in for the rate_limits collection: findOne, updateOne with $inc/$setOnInsert, createIndex. */
function fakeMongo() {
  const docs = new Map();
  const state = { down: false, indexes: [] };
  const collection = {
    async createIndex(spec, options) { state.indexes.push({ spec, options }); },
    async findOne({ _id }) { if (state.down) throw new Error('down'); return docs.get(_id) ?? null; },
    async updateOne({ _id }, update) {
      if (state.down) throw new Error('down');
      const doc = docs.get(_id) ?? { _id, ...update.$setOnInsert, count: 0 };
      doc.count += update.$inc.count;
      docs.set(_id, doc);
    },
  };
  return { docs, state, connect: async () => ({ collection: () => collection }) };
}

test('rate limits are shared through MongoDB, so every function instance sees the same counts', async () => {
  const mongo = fakeMongo();
  let time = 0;
  const options = { name: 'ip', windowMs: 1000, max: 2, connect: mongo.connect, now: () => time, logger: quiet };
  const first = createRateLimiter(options);
  const second = createRateLimiter(options);

  await first.record('203.0.113.7');
  await second.record('203.0.113.7');
  assert.equal(await first.isLimited('203.0.113.7'), true);
  assert.equal(await second.isLimited('203.0.113.7'), true);
  assert.equal(await second.isLimited('198.51.100.1'), false);

  // Stored without the IP address itself, and removed by MongoDB when the window ends.
  const [doc] = mongo.docs.values();
  assert.ok(!doc._id.includes('203.0.113.7'));
  assert.equal(doc.expiresAt.getTime(), 1000);
  assert.deepEqual(mongo.state.indexes[0], { spec: { expiresAt: 1 }, options: { expireAfterSeconds: 0 } });

  time = 1000;
  assert.equal(await first.isLimited('203.0.113.7'), false, 'a new window starts from zero');
});

test('while MongoDB is down the limit is still enforced in memory', async () => {
  const mongo = fakeMongo();
  mongo.state.down = true;
  const limiter = createRateLimiter({ name: 'phone', windowMs: 1000, max: 1, connect: mongo.connect, now: () => 0, logger: quiet });
  await limiter.record('671234567');
  assert.equal(await limiter.isLimited('671234567'), true);
});

test('a preview cookie that was changed or made up is refused', async t => {
  const previous = process.env.CMS_API_BASE_URL;
  process.env.CMS_API_BASE_URL = 'https://cms.example/api';
  const originalFetch = global.fetch;
  global.fetch = async () => new Response(JSON.stringify(local), { headers: { 'Content-Type': 'application/json' } });
  cms.clear();
  t.after(() => {
    global.fetch = originalFetch; cms.clear();
    if (previous === undefined) delete process.env.CMS_API_BASE_URL; else process.env.CMS_API_BASE_URL = previous;
  });
  const app = express();
  app.use(cmsPreview);
  app.use('/api', contentRoutes);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;

  const exchange = await originalFetch(`${base}/?cms_preview=${'c'.repeat(48)}`, { redirect: 'manual' });
  const cookie = exchange.headers.get('set-cookie').split(';')[0];
  await exchange.text();
  const valid = await originalFetch(`${base}/api/content`, { headers: { Cookie: cookie } });
  assert.equal(valid.status, 200);
  await valid.text();

  const value = cookie.slice(cookie.indexOf('=') + 1);
  const flipped = `${value.slice(0, -2)}${value.at(-2) === 'A' ? 'B' : 'A'}${value.at(-1)}`;
  for (const forged of [`vortex-cms-preview=${flipped}`, `vortex-cms-preview=${'A'.repeat(80)}`]) {
    const response = await originalFetch(`${base}/api/content`, { headers: { Cookie: forged } });
    assert.equal(response.status, 403);
    await response.text();
  }
});

test('the content API returns one language with ?lang= and the whole catalog without it', async t => {
  cms.clear();
  const app = express();
  app.use('/api', contentRoutes);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); cms.clear(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const one = await (await fetch(`${base}/api/content?lang=en`)).json();
  assert.deepEqual(Object.keys(one), ['en']);
  assert.equal(one.en.homepage.title, local.en.homepage.title);
  const all = await (await fetch(`${base}/api/content?lang=xx`)).json();
  assert.deepEqual(Object.keys(all).sort(), ['cz', 'en', 'pl', 'sk', 'ua']);
});
