export function resolveCatalogCustomerGroup(customerGroupId, storefront, authenticated) {
  return !authenticated && storefront?.['use-default-guest-pricing'] === true
    ? undefined : customerGroupId;
}

export function matchesStoreRoot(pathname, root) {
  const prefix = root.replace(/\/$/, '');
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function localizeStoreLink(link, root) {
  const prefix = root.replace(/\/$/, '');
  if (!prefix || !link.startsWith('/') || link.startsWith('//')
    || matchesStoreRoot(link.split(/[?#]/)[0], root)) return link;
  return `${prefix}${link}`;
}

export function getStoreContextKey(headers, root) {
  const values = ['Website-Code', 'Store-Code', 'Store-View-Code'].map((suffix) => {
    const entry = Object.entries(headers)
      .find(([name]) => name.toLowerCase() === `magento-${suffix}`.toLowerCase());
    if (!entry?.[1]) throw new Error(`Missing store context: Magento-${suffix}`);
    return entry[1];
  });
  return [...values, root].join(':');
}
