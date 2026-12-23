import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveCatalogCustomerGroup, matchesStoreRoot, localizeStoreLink, getStoreContextKey,
} from '../scripts/storefront-config.js';

test('default guest pricing never overrides authenticated customer or company groups', () => {
  const storefront = { 'use-default-guest-pricing': true };
  assert.equal(resolveCatalogCustomerGroup('guest-group', storefront, false), undefined);
  assert.equal(resolveCatalogCustomerGroup('customer-group', storefront, true), 'customer-group');
  assert.equal(resolveCatalogCustomerGroup('company-group', storefront, true), 'company-group');
  assert.equal(resolveCatalogCustomerGroup('guest-group', undefined, false), 'guest-group');
  assert.equal(resolveCatalogCustomerGroup('guest-group', {}, false), 'guest-group');
  assert.equal(resolveCatalogCustomerGroup('guest-group', {
    'use-default-guest-pricing': false,
  }, false), 'guest-group');
});

test('store roots and links match complete path segments, including bare roots', () => {
  for (const pathname of ['/courses', '/courses/', '/courses/search']) {
    assert.equal(matchesStoreRoot(pathname, '/courses/'), true);
  }
  for (const pathname of ['/', '/courses-other', '/courses2/search']) {
    assert.equal(matchesStoreRoot(pathname, '/courses/'), false);
  }
  assert.equal(localizeStoreLink('/search?q=motor#results', '/courses/'), '/courses/search?q=motor#results');
  assert.equal(localizeStoreLink('/courses?category=23', '/courses/'), '/courses?category=23');
  assert.equal(localizeStoreLink('/courses-other', '/courses/'), '/courses/courses-other');
  assert.equal(localizeStoreLink('/search', '/'), '/search');
  assert.equal(localizeStoreLink('https://example.com/', '/courses/'), 'https://example.com/');
  assert.equal(localizeStoreLink('//example.com/', '/courses/'), '//example.com/');
});

test('session context distinguishes stores on the same origin and rejects incomplete context', () => {
  const headers = {
    'Magento-Website-Code': 'base',
    'Magento-Store-Code': 'main_website_store',
    'Magento-Store-View-Code': 'default',
  };
  const parts = getStoreContextKey(headers, '/');
  const courses = getStoreContextKey({
    'magento-website-code': 'edu',
    'magento-store-code': 'edu_store',
    'magento-store-view-code': 'edu_en',
  }, '/courses/');
  assert.notEqual(parts, courses);
  assert.equal(courses, 'edu:edu_store:edu_en:/courses/');
  assert.throws(() => getStoreContextKey({}, '/'), /Missing store context/);
});
