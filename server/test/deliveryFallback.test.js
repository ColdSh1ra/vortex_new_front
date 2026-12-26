// A site request must reach Telegram even when Director (and the CMS on the same host) is down.
// node --test runs each file in its own process, so these env values stay local to this file.
const test = require('node:test');
const assert = require('node:assert/strict');

process.env.RECAPTCHA_SECRET_KEY = 'test-secret';
process.env.RECAPTCHA_ALLOWED_HOSTNAMES = '';
process.env.TELEGRAM_BOT_TOKEN = 'test-bot-token';
process.env.CMS_API_BASE_URL = 'https://cms.invalid/api';
process.env.DIRECTOR_SITE_API = 'https://director.invalid/api';
process.env.DIRECTOR_FORM_SECRET = 'a'.repeat(64);

const http = require('node:http');

const telegramMessages = [];
let directorCalls = 0;
let directorReply = { status: 500, code: 'INTERNAL_ERROR' };
const realFetch = global.fetch;
global.fetch = async (input, init = {}) => {
  const url = String(input);
  if (url.startsWith('http://127.0.0.1')) return realFetch(input, init);
  if (url.startsWith('https://www.google.com/recaptcha/')) {
    return Response.json({ success: true, hostname: 'localhost' });
  }
  if (url.startsWith('https://api.telegram.org/')) {
    const payload = JSON.parse(init.body);
    assert.equal(payload.parse_mode, 'HTML');
    telegramMessages.push(payload.text);
    return Response.json({ ok: true });
  }
  if (url.startsWith('https://director.invalid/')) {
    directorCalls += 1;
    return Response.json({ code: directorReply.code }, { status: directorReply.status });
  }
  if (url.startsWith('https://cms.invalid/')) throw new TypeError('fetch failed');
  throw new Error(`Unexpected request in test: ${url}`);
};

const app = require('../src/app');

async function post(body) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/trial-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  } finally {
    server.close();
  }
}

const base = {
  requested_product: 'vortex',
  name: 'Тест Фолбек',
  total_sum: 300,
  recaptcha_token: 'test-token-not-sent-anywhere',
  elapsed_ms: 10000,
};

test('Director failure still delivers the request to Telegram with a warning', async () => {
  telegramMessages.length = 0;
  const callsBefore = directorCalls;
  const result = await post({ ...base, phone: '+380 50 000 00 01', source_page: 'contact' });
  assert.equal(result.status, 200);
  assert.equal(directorCalls, callsBefore + 1);
  assert.ok(telegramMessages.length > 0);
  for (const message of telegramMessages) {
    assert.match(message, /Тест Фолбек/);
    assert.match(message, /Director недоступний/);
  }
});

test('website package price comes from the local catalog while the CMS and Director are down', async () => {
  telegramMessages.length = 0;
  const result = await post({ ...base, phone: '+380 50 000 00 02', source_page: 'websites', website_package: 'practical' });
  assert.equal(result.status, 200);
  assert.ok(telegramMessages.length > 0);
  for (const message of telegramMessages) {
    assert.match(message, /Розрахована сума: USD 300/);
    assert.doesNotMatch(message, /не перевірено/);
    assert.match(message, /Director недоступний/);
  }
});

test('a rejected signature is reported as a rejection, not as an outage', async () => {
  telegramMessages.length = 0;
  directorReply = { status: 401, code: 'UNAUTHORIZED' };
  try {
    const result = await post({ ...base, phone: '+380 50 000 00 03', source_page: 'contact' });
    assert.equal(result.status, 200);
    assert.ok(telegramMessages.length > 0);
    for (const message of telegramMessages) {
      assert.match(message, /Director відхилив заявку \(HTTP 401: невірний секрет або підпис DIRECTOR_FORM_SECRET\)/);
      assert.doesNotMatch(message, /недоступний/);
    }
  } finally {
    directorReply = { status: 500, code: 'INTERNAL_ERROR' };
  }
});

test('other refusals name the HTTP status and Director code', async () => {
  telegramMessages.length = 0;
  directorReply = { status: 422, code: 'VALIDATION_ERROR' };
  try {
    const result = await post({ ...base, phone: '+380 50 000 00 04', source_page: 'contact' });
    assert.equal(result.status, 200);
    for (const message of telegramMessages) assert.match(message, /Director не прийняв заявку \(HTTP 422, VALIDATION_ERROR\)/);
  } finally {
    directorReply = { status: 500, code: 'INTERNAL_ERROR' };
  }
});
