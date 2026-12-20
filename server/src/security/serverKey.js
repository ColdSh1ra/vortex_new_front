const { createHmac, randomBytes } = require('node:crypto');
const { CMS_UPLOAD_SECRET, DIRECTOR_FORM_SECRET } = require('../config/constants');

/*
 * A 32-byte key for one purpose (cookie encryption, hashing rate-limit keys), the same in every
 * function instance: derived from a server secret that is already configured. Without one
 * (local development) the key is random per process, which is enough for a single process.
 */
const master = [CMS_UPLOAD_SECRET, DIRECTOR_FORM_SECRET].find((secret) => secret.length >= 32);
const fallback = randomBytes(32);

function serverKey(purpose) {
  return master ? createHmac('sha256', master).update(`vortex:${purpose}`).digest() : createHmac('sha256', fallback).update(purpose).digest();
}

module.exports = serverKey;
