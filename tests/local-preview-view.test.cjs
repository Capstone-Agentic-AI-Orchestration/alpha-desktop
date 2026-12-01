'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { reachableOrigins, permitsRequest } = require('../local-preview-view.cjs');

test('an embedded website reaches its own server and its ready backends, nothing else', () => {
  const reachable = reachableOrigins({ origin: 'http://127.0.0.1:5199', services: [
    { repository: 'acme/shop-be', state: 'ready', origin: 'http://127.0.0.1:61001' },
    { repository: 'acme/payments-be', state: 'failed', origin: 'http://127.0.0.1:61002' },
    { repository: 'acme/evil', state: 'ready', origin: 'https://example.com' }
  ] });
  assert.ok(permitsRequest(reachable, 'http://127.0.0.1:5199/src/main.tsx'));
  assert.ok(permitsRequest(reachable, 'http://127.0.0.1:61001/health'));
  assert.ok(permitsRequest(reachable, 'ws://127.0.0.1:5199/'));
  for (const url of ['http://127.0.0.1:61002/health', 'https://example.com/', 'http://localhost:61001/', 'http://127.0.0.1:3000/', 'http://user:pass@127.0.0.1:61001/'])
    assert.equal(permitsRequest(reachable, url), false, url);
});

test('a preview without backends keeps its single-origin rule', () => {
  const reachable = reachableOrigins({ origin: 'http://127.0.0.1:5199' });
  assert.ok(permitsRequest(reachable, 'http://127.0.0.1:5199/'));
  assert.equal(permitsRequest(reachable, 'http://127.0.0.1:5200/'), false);
});
