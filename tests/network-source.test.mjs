import test from 'node:test';
import assert from 'node:assert/strict';
import { dailySnapshotURL, loadNetworkSnapshot } from '../public/network-source.js';

test('daily file stays outside immutable release paths', () => {
  for (const base of ['https://host/~cosmic/digital-twin/releases/abcdef123456/', 'https://host/~cosmic/digital-twin/abcdef123456/', 'https://host/~cosmic/digital-twin/index.html']) {
    assert.equal(dailySnapshotURL(base), 'https://host/~cosmic/digital-twin/data/network-snapshot.json');
  }
});

test('a shared export revalidates once and errors retain the dated fallback', async () => {
  const requests = [];
  const payload = { capturedAt: '2026-12-03T00:00:00Z' };
  assert.equal(await loadNetworkSnapshot('https://host/release/index.html', async (url, options) => {
    requests.push({ url: String(url), options });
    return { ok: true, json: async () => payload };
  }), payload);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].options.cache, 'no-cache');
  const fallback = await loadNetworkSnapshot('https://host/abcdef123456/', async url => {
    if (String(url).includes('/data/')) return { ok: false, status: 503 };
    assert.equal(String(url), 'https://host/abcdef123456/assets/network-snapshot.json');
    return { ok: true, json: async () => payload };
  });
  assert.equal(fallback, payload);
});
