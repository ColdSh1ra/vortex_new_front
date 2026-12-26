const test = require('node:test');
const assert = require('node:assert/strict');
const { canonicalRequest } = require('../src/seo/site');

test('moved addresses of the previous site point to their new pages', () => {
  assert.equal(canonicalRequest('/tecdoc'), '/tecdoc-license');
  assert.equal(canonicalRequest('/contacts'), '/contact');
  assert.equal(canonicalRequest('/Contacts/'), '/contact');
  assert.equal(canonicalRequest('/tecdoc?lang=en'), '/tecdoc-license?lang=en');
});

test('unchanged addresses stay as they are', () => {
  assert.equal(canonicalRequest('/tecdoc-license'), '/tecdoc-license');
  assert.equal(canonicalRequest('/contact?lang=pl'), '/contact?lang=pl');
  assert.equal(canonicalRequest('/integrations/tecdoc'), '/integrations/tecdoc');
  assert.equal(canonicalRequest('/faq/'), '/faq');
});
