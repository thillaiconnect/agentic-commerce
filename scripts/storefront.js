import { getConfigValue, getRootPath } from '@dropins/tools/lib/aem/configs.js';
import { buildBlock, loadCSS } from './aem.js';
import { rootLink } from './commerce.js';
import {
  getCatalogCategories,
  getCategoryLink,
  getStoreFeatures,
  showCatalogError,
} from './catalog.js';

function createLink(label, href) {
  const link = document.createElement('a');
  link.textContent = label;
  link.href = href;
  return link;
}

function createNavSection() {
  const section = document.createElement('div');
  const wrapper = document.createElement('div');
  wrapper.className = 'default-content-wrapper';
  section.append(wrapper);
  return { section, wrapper };
}

export function createStorefrontSwitcher() {
  const nav = document.createElement('nav');
  nav.className = 'storefront-switcher';
  nav.setAttribute('aria-label', 'Switch storefront');
  const active = getRootPath().replace(/\/$/, '') || '/';
  (getConfigValue('storefront-switcher') || []).forEach(({ name, path }) => {
    const link = createLink(name, path);
    if ((path.replace(/\/$/, '') || '/') === active) link.setAttribute('aria-current', 'page');
    nav.append(link);
  });
  const notice = document.createElement('span');
  notice.textContent = 'Switching stores signs you out and resets the active cart.';
  nav.append(notice);
  return nav;
}

export async function createStorefrontNavigation() {
  const storefront = getConfigValue('storefront');
  const fragment = document.createDocumentFragment();
  const brand = createNavSection();
  brand.wrapper.append(createLink(storefront.name, rootLink('/')));
  const title = document.createElement('span');
  title.className = 'storefront-title';
  title.textContent = storefront.title;
  brand.wrapper.append(title);
  const navigation = createNavSection();
  const list = document.createElement('ul');
  const catalog = document.createElement('li');
  catalog.append('Catalog');
  const categoriesList = document.createElement('ul');
  const allProducts = document.createElement('li');
  allProducts.append(createLink(storefront['read-only'] ? 'All courses' : 'All products', rootLink('/search')));
  categoriesList.append(allProducts);
  try {
    const categories = await getCatalogCategories();
    categories.forEach((category) => {
      const item = document.createElement('li');
      item.append(createLink(category.name, getCategoryLink(category)));
      categoriesList.append(item);
    });
  } catch (error) {
    showCatalogError(categoriesList, error);
  }
  catalog.append(categoriesList);
  const account = document.createElement('li');
  account.append(createLink('My account', rootLink('/customer/account')));
  const orders = document.createElement('li');
  orders.append(createLink('Orders', rootLink('/customer/orders')));
  list.append(catalog);
  if (!storefront['read-only']) list.append(account, orders);
  navigation.wrapper.append(list);
  const tools = createNavSection();
  fragment.append(brand.section, navigation.section, tools.section);
  return fragment;
}

export function createCatalogSearch() {
  const education = getConfigValue('storefront')?.journey === 'education';
  const form = document.createElement('form');
  form.className = 'storefront-search';
  form.action = rootLink('/search');
  form.setAttribute('role', 'search');
  const label = document.createElement('label');
  label.htmlFor = 'catalog-query';
  label.textContent = education ? 'Find a course' : 'Find a part';
  const input = document.createElement('input');
  input.id = 'catalog-query';
  input.name = 'q';
  input.type = 'search';
  input.placeholder = education ? 'Search by course name or code' : 'Search by product name or SKU';
  input.value = new URLSearchParams(window.location.search).get('q') || '';
  const button = document.createElement('button');
  button.type = 'submit';
  button.textContent = 'Search catalog';
  form.append(label, input, button);
  return form;
}

export function createStorefrontFooter() {
  const storefront = getConfigValue('storefront');
  const footer = document.createElement('div');
  footer.className = 'storefront-footer';
  const brand = document.createElement('div');
  const heading = document.createElement('h2');
  heading.textContent = storefront.name;
  const title = document.createElement('p');
  title.textContent = storefront.title;
  brand.append(heading, title);
  footer.append(brand);
  const groups = storefront['read-only'] ? [
    ['Courses', [['All courses', '/search']]],
  ] : [
    ['Catalog', [['All products', '/search'], ['Wishlist', '/wishlist']]],
    ['Your account', [['Sign in', '/customer/login'], ['Create an account', '/customer/create'],
      ['Orders', '/customer/orders'], ['Addresses', '/customer/address']]],
  ];
  if (storefront['company-accounts']) {
    groups.push(['Business purchasing', [
      ['Company account', '/customer/account?view=company-profile'],
      ['Create a company', '/customer/create?company=true'],
      ['Seller-assisted purchasing', '/customer/seller-assisted-purchasing'],
    ]]);
  }
  groups.forEach(([label, links]) => {
    const section = document.createElement('div');
    const sectionHeading = document.createElement('h2');
    sectionHeading.textContent = label;
    const list = document.createElement('ul');
    links.forEach(([text, path]) => {
      const item = document.createElement('li');
      item.append(createLink(text, rootLink(path)));
      list.append(item);
    });
    section.append(sectionHeading, list);
    footer.append(section);
  });
  return footer;
}

export async function prepareStorefront(main) {
  const storefront = getConfigValue('storefront');
  if (!storefront) return;
  document.body.classList.add('storefront');
  document.body.dataset.storefront = storefront.id;
  await loadCSS('/styles/storefront.css');
  if (storefront['read-only']) {
    document.title = `${main.querySelector('h1')?.textContent || storefront.title} | ${storefront.name}`;
    return;
  }
  const params = new URLSearchParams(window.location.search);
  const companyView = params.get('view');
  if ((window.location.pathname === rootLink('/customer/create') && params.get('company') === 'true')
    || (window.location.pathname === rootLink('/customer/account') && companyView?.startsWith('company-'))) {
    const view = companyView?.slice('company-'.length) || 'registration';
    const section = document.createElement('div');
    const heading = document.createElement('h1');
    const titles = {
      registration: 'Create a company account',
      profile: 'Company profile',
      users: 'Company users',
      structure: 'Company structure',
      roles: 'Roles and permissions',
    };
    heading.textContent = titles[view] || 'Company account';
    section.append(heading, buildBlock('commerce-company', [['view', view]]));
    main.replaceChildren(section);
    document.body.classList.remove('columns');
    document.title = `${heading.textContent} | ${storefront.name}`;
    return;
  }
  if (main.querySelector('.commerce-returns-list, .commerce-create-return, .commerce-order-returns')) {
    const features = await getStoreFeatures();
    if (features.returns_enabled === 'disabled') {
      main.querySelectorAll('.commerce-returns-list, .commerce-create-return, .commerce-order-returns')
        .forEach((block) => {
          const message = document.createElement('p');
          message.textContent = 'Returns are not enabled for this store. Contact the store administrator for assistance.';
          block.replaceWith(message);
        });
    }
  }
  if (window.location.pathname === rootLink('/')) {
    const intro = document.createElement('div');
    intro.append(buildBlock('storefront-home', ''));
    const products = document.createElement('div');
    const heading = document.createElement('h2');
    heading.textContent = 'Explore the catalog';
    products.append(heading, getConfigValue('catalog-provider') === 'mcp'
      ? buildBlock('product-discovery-assistant', '')
      : buildBlock('product-list-page', [['pageSize', '12']]));
    main.replaceChildren(intro, products);
    document.title = `${storefront.title} | ${storefront.name}`;
  } else if (window.location.pathname === rootLink('/search')) {
    main.querySelectorAll('.product-recommendations, .enrichment').forEach((block) => block.remove());
    const heading = document.createElement('h1');
    const query = new URLSearchParams(window.location.search).get('q');
    heading.textContent = query ? `Search: ${query}` : 'All products';
    main.firstElementChild.prepend(heading);
    if (getConfigValue('catalog-provider') === 'mcp') {
      main.querySelectorAll('.product-list-page').forEach((block) => {
        block.replaceWith(buildBlock('product-discovery-assistant', ''));
      });
    }
    document.title = `${heading.textContent} | ${storefront.name}`;
  } else if (window.location.pathname.startsWith(rootLink('/products/'))) {
    main.querySelectorAll('.enrichment, .cards').forEach((block) => block.remove());
  }
}
