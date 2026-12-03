import test from 'node:test';
import assert from 'node:assert/strict';
import { stablePageURL } from '../public/site-navigation.js';

test('navigation leaves versioned assets for stable pages on each hosting path', () => {
  for (const [base, root] of [
    ['https://example.com/digitalTwin/abcdef123456/', 'https://example.com/digitalTwin/'],
    ['https://example.com/~cosmic/digital-twin/releases/abcdef123456/', 'https://example.com/~cosmic/digital-twin/'],
    ['https://example.com/~cosmic/digital-twin/abcdef123456/', 'https://example.com/~cosmic/digital-twin/'],
    ['http://127.0.0.1:8791/investigate.html', 'http://127.0.0.1:8791/'],
    ['http://127.0.0.1:8791/preview/', 'http://127.0.0.1:8791/'],
  ]) {
    assert.equal(stablePageURL('./learn.html?lesson=2#contact-heading', base), root + 'learn.html?lesson=2#contact-heading');
    assert.equal(stablePageURL('./assembly.html', base), root + 'assembly.html');
    for (const href of ['./assets/model.glb', './assembly-guide/frame.html', 'https://other.com/learn.html', 'mailto:test@example.com', '#tile']) {
      assert.equal(stablePageURL(href, base), null, href);
    }
  }
});
