const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const contentService = require('../src/services/contentService');
const router = require('../src/routes/discoveryRoutes');
const catalog = require('../data/vortex.json');

test('llms.txt states the published prices, descriptions and contacts', async (t) => {
  const content = structuredClone(catalog);
  content.en.seo = { car_service: { description: 'Plan <b>workshop</b> jobs' } };
  content.en.settings.pricing_calculator.base_monthly_price = 61;
  content.en.websites = { pricing: { visible: true, tariffs: [
    { name: 'Free', price: 0, currency: 'USD', billing_type: 'free' },
    { name: 'Maximum', price: 500, currency: 'USD', billing_type: 'one_time', extra_payments_note: '+$10' },
  ] } };
  t.mock.method(contentService, 'fetchContent', async () => content);
  const server = express().use(router).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const get = async path => (await fetch(`http://127.0.0.1:${server.address().port}${path}`)).text();

  const english = await get('/llms.txt?lang=en');
  assert.match(english, /^# Vortex\n\n> /);
  assert.match(english, /- Vortex CRM: \$61 per month for 3 manager accounts and 1 store\n/);
  assert.match(english, /- Integration TecDoc: \$25 per month\n/);
  assert.match(english, /- Website plan Free: free\n- Website plan Maximum: 500 USD one-time \(\+\$10\)\n/);
  assert.match(english, /\(https:\/\/crm-vortex\.com\/car-service\?lang=en\): Plan workshop jobs\n/);
  assert.match(english, /\[Čeština\]\(https:\/\/crm-vortex\.com\/\?lang=cz\)/);
  assert.match(english, /support@crm-vortex\.com/);
  assert.doesNotMatch(english, /undefined|NaN|\[object/);
  // The optional CMS sections (seo, websites) may be missing.
  assert.doesNotMatch(await get('/llms.txt'), /undefined|NaN|\[object/);
  const full = await get('/llms-full.txt?lang=en');
  assert.match(full, /## Frequently asked questions/);
  assert.equal(full.split('## Contact\n').length, 2);
});
