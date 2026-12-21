import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCatalogCustomerGroup } from '../scripts/storefront-config.js';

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
