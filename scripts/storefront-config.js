export function resolveCatalogCustomerGroup(customerGroupId, storefront, authenticated) {
  return !authenticated && storefront?.['use-default-guest-pricing'] === true
    ? undefined : customerGroupId;
}
