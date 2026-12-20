const test = require('node:test');
const assert = require('node:assert/strict');
const { createMongoContentStore, VERSION_LIMIT } = require('../src/models/mongoContentStore');
const contentModel = require('../src/models/contentModel');
const { saveUploadedContent } = require('../src/services/contentUploadService');
const local = require('../data/vortex.json');

/** In-memory stand-in for the few collection methods the store uses. */
function fakeDb() {
  const data = { content: new Map(), content_versions: new Map() };
  const calls = { findOne: 0, full: 0 };
  let down = false;
  const pick = (doc, projection) => (projection
    ? Object.fromEntries(Object.keys(projection).filter(key => key in doc).map(key => [key, doc[key]]).concat([['_id', doc._id]]))
    : structuredClone(doc));
  const collection = name => ({
    async findOne(query, { projection } = {}) {
      if (down) throw new Error('connection refused');
      calls.findOne++;
      if (!projection) calls.full++;
      const doc = data[name].get(query._id);
      return doc ? pick(doc, projection) : null;
    },
    async insertOne(doc) {
      if (data[name].has(doc._id)) throw new Error('duplicate key');
      data[name].set(doc._id, structuredClone(doc));
    },
    async updateOne(query, update) {
      data[name].set(query._id, { ...(data[name].get(query._id) || {}), _id: query._id, ...update.$set });
    },
    find() {
      let docs = [...data[name].values()];
      const cursor = {
        sort() { docs.sort((a, b) => b.savedAt - a.savedAt); return cursor; },
        skip(count) { docs = docs.slice(count); return cursor; },
        async toArray() { return docs.map(doc => ({ _id: doc._id })); },
      };
      return cursor;
    },
    async deleteMany({ _id }) { for (const id of _id.$in) data[name].delete(id); },
  });
  return {
    data, calls,
    setDown(value) { down = value; },
    connect: async () => { if (down) throw new Error('connection refused'); return { collection }; },
  };
}

const quiet = { info() {}, error() {} };
const withTitle = title => {
  const catalog = structuredClone(local);
  for (const localized of Object.values(catalog)) localized.homepage.title = title;
  return catalog;
};
const saveTo = (store, catalog, ms) => {
  const savedAt = new Date(ms);
  return store.save(catalog, { version: `v-${ms}`, savedAt, data: JSON.stringify(catalog) });
};

test('an empty MongoDB has no catalog, so the site falls back to vortex.json', async () => {
  const db = fakeDb();
  const store = createMongoContentStore({ connect: db.connect, logger: quiet });
  assert.equal(await store.getPublished(), null);
});

test('saved content is served from memory and reloaded only when another instance publishes', async () => {
  const db = fakeDb();
  let clock = 0;
  const writer = createMongoContentStore({ connect: db.connect, now: () => clock, logger: quiet });
  const reader = createMongoContentStore({ connect: db.connect, now: () => clock, logger: quiet });

  await saveTo(writer, withTitle('FIRST'), 1);
  assert.equal((await writer.getPublished()).catalog.ua.homepage.title, 'FIRST');
  assert.equal((await reader.getPublished()).catalog.ua.homepage.title, 'FIRST');
  // Keys with dots survive the round trip (they are why the catalog is stored as a string).
  assert.equal((await reader.getPublished()).catalog.ua.ui['nav.home'], local.ua.ui['nav.home']);

  const reads = db.calls.findOne;
  await reader.getPublished();
  assert.equal(db.calls.findOne, reads, 'within the interval nothing is read from MongoDB');

  await saveTo(writer, withTitle('SECOND'), 2);
  assert.equal((await reader.getPublished()).catalog.ua.homepage.title, 'FIRST', 'other instances catch up after the interval');
  clock += 30_000;
  const full = db.calls.full;
  assert.equal((await reader.getPublished()).catalog.ua.homepage.title, 'SECOND');
  assert.equal(db.calls.full, full + 1);

  clock += 30_000;
  await reader.getPublished();
  assert.equal(db.calls.full, full + 1, 'an unchanged version is not loaded again');
});

test('while MongoDB is down the last known catalog is served', async () => {
  const db = fakeDb();
  let clock = 0;
  const store = createMongoContentStore({ connect: db.connect, now: () => clock, logger: quiet });
  await saveTo(store, withTitle('KNOWN'), 1);
  db.setDown(true);
  clock += 60_000;
  assert.equal((await store.getPublished()).catalog.ua.homepage.title, 'KNOWN');

  const cold = createMongoContentStore({ connect: db.connect, now: () => clock, logger: quiet });
  assert.equal(await cold.getPublished(), null, 'an instance with nothing in memory falls back to the file');
});

test('the shared catalog is frozen, so no request can change it for the others', async () => {
  const db = fakeDb();
  const store = createMongoContentStore({ connect: db.connect, logger: quiet });
  const catalog = withTitle('ORIGINAL');
  await saveTo(store, catalog, 1);
  catalog.ua.homepage.title = 'CHANGED BY THE CALLER';
  const published = await store.getPublished();
  assert.equal(published.version, 'v-1');
  assert.ok(Object.isFrozen(published.catalog.ua.homepage));
  assert.throws(() => { 'use strict'; published.catalog.ua.homepage.title = 'CHANGED'; }, TypeError);
  assert.equal((await store.getPublished()).catalog.ua.homepage.title, 'ORIGINAL');
});

test(`history keeps the newest ${VERSION_LIMIT} versions`, async () => {
  const db = fakeDb();
  const store = createMongoContentStore({ connect: db.connect, logger: quiet });
  const catalog = withTitle('HISTORY');
  for (let ms = 1; ms <= VERSION_LIMIT + 3; ms++) await saveTo(store, catalog, ms);
  assert.equal(db.data.content_versions.size, VERSION_LIMIT);
  assert.ok(!db.data.content_versions.has('v-3'));
  assert.ok(db.data.content_versions.has('v-4'));
  assert.equal(db.data.content.get('published').version, `v-${VERSION_LIMIT + 3}`);
});

test('uploads go to MongoDB when it is configured, and the site shows them', async t => {
  const db = fakeDb();
  const previous = contentModel.mongo;
  contentModel.mongo = createMongoContentStore({ connect: db.connect, logger: quiet });
  t.after(() => { contentModel.mongo = previous; });

  const saved = await saveUploadedContent(withTitle('UPLOADED'));
  assert.match(saved.backup, /^vortex-\d{2}-\d{2}-\d{4}-\d+\.json$/);
  assert.ok(saved.bytes > 0);
  assert.equal(db.data.content.get('published').version, saved.backup);
  assert.ok(db.data.content_versions.has(saved.backup));
  assert.equal((await contentModel.getContent()).ua.homepage.title, 'UPLOADED');

  // The site reports the version it serves and sanitizes each version only once.
  const cms = require('../src/services/cmsService');
  cms.clear();
  const first = await cms.snapshot();
  const second = await cms.snapshot();
  assert.equal(first.revision, saved.backup);
  assert.equal(first.content.ua.homepage.title, 'UPLOADED');
  assert.equal(second.content, first.content, 'the sanitized catalog is reused while the version is the same');
  assert.ok(Object.isFrozen(first.content.ua));
  cms.clear();

  await assert.rejects(saveUploadedContent({ ua: {} }), { code: 'CONTENT_INVALID' });
  assert.equal(db.data.content_versions.size, 1, 'an invalid catalog is not stored');
});
