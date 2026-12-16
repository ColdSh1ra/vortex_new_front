/**
 * Copies server/data/vortex.json (or VORTEX_DATA_PATH) into MongoDB as the published catalog.
 * Needs MONGODB_URI (and optionally MONGODB_DB) in server/.env or the environment.
 *
 *   npm --prefix server run content:seed            # only when MongoDB has no published catalog yet
 *   npm --prefix server run content:seed -- --force # replace what is published
 */
const { VORTEX_DATA_PATH, MONGODB_URI } = require('../src/config/constants');
const { readFile } = require('../src/models/contentModel');
const { createMongoContentStore, connectFromEnv, closeClient } = require('../src/models/mongoContentStore');
const { validateCatalog } = require('../src/services/cmsService');
const { backupFileName } = require('../src/services/contentUploadService');

async function main() {
  if (!MONGODB_URI) throw new Error('MONGODB_URI не задано.');
  const force = process.argv.includes('--force');
  const db = await connectFromEnv();
  const existing = await db.collection('content').findOne({ _id: 'published' }, { projection: { version: 1 } });
  if (existing && !force) {
    console.log(`У MongoDB уже опубліковано ${existing.version}. Нічого не змінено (--force, щоб замінити).`);
    return;
  }
  const catalog = validateCatalog(await readFile());
  const savedAt = new Date();
  const version = backupFileName(savedAt);
  const store = createMongoContentStore({ connect: async () => db });
  const { bytes } = await store.save(catalog, { version, savedAt, data: `${JSON.stringify(catalog, null, 2)}\n` });
  console.log(`Опубліковано ${VORTEX_DATA_PATH} як ${version} (${bytes} байт) у базі ${db.databaseName}.`);
}

main()
  .catch(error => { console.error('Не вдалося:', error.message); process.exitCode = 1; })
  .finally(closeClient);
