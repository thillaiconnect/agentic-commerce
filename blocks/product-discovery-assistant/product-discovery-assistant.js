import { getConfigValue, getHeaders } from '@dropins/tools/lib/aem/configs.js';
import { getProductLink, getProductSku } from '../../scripts/commerce.js';
import { getCatalogCategories } from '../../scripts/catalog.js';
import {
  createShopperMcp, getDiscoveryProducts, formatDiscoveryPrice,
} from '../../scripts/shopper-mcp.js';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, action) {
  const node = element('button', text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function availability(product) {
  if (product.inStock === true) return 'In stock';
  return product.inStock === false ? 'Out of stock' : 'Availability unavailable';
}

export default function decorate(block) {
  const education = getConfigValue('storefront')?.journey === 'education';
  const plural = education ? 'courses' : 'products';
  const params = new URLSearchParams(window.location.search);
  block.discoveryController?.abort();
  const controller = new AbortController();
  block.discoveryController = controller;
  block.querySelector('.pda-ui')?.remove();
  if (!block.querySelector('h2, h3')) block.prepend(element('h2', education ? 'Explore courses' : 'Product discovery assistant'));
  const ui = element('div', '', 'pda-ui');
  const form = element('form', '', 'pda-search');
  const label = element('label', education ? 'Search by course name or code' : 'Search by product, specification, or SKU');
  const input = element('input');
  input.type = 'search';
  input.name = 'q';
  input.value = params.get('q') || '';
  input.placeholder = education ? 'Try accounting or science' : 'Try motor or pneumatic cylinder';
  label.append(input);
  const submit = element('button', `Find ${plural}`);
  submit.type = 'submit';
  form.append(label, submit);
  const status = element('p', 'Ready to search the live catalog.');
  status.setAttribute('role', 'status');
  const error = element('p', '', 'pda-error');
  error.setAttribute('role', 'alert');
  error.hidden = true;
  const categories = element('div', '', 'pda-categories');
  const results = element('div', '', 'pda-results');
  const pagination = element('div', '', 'pda-pagination');
  const selection = element('div', '', 'pda-selection');
  const selectedLabel = element('p');
  const detail = element('section', '', 'pda-detail');
  detail.setAttribute('aria-label', education ? 'Course details and comparison' : 'Product details and comparison');
  detail.hidden = true;
  const selected = new Map();
  let client;
  let busy = false;
  let page = 1;
  let activeQuery = input.value.trim();
  let categoryId;
  let categoryName;
  let totalPages = 1;
  let compare;
  let clear;

  function report(errorValue) {
    if (controller.signal.aborted || !block.isConnected) return;
    console.error('Product discovery assistant:', errorValue);
    error.textContent = `Unable to load catalog content. ${errorValue.message}`;
    error.hidden = false;
    status.textContent = 'Request failed. Please try again.';
  }

  function updateSelection() {
    selectedLabel.textContent = `${selected.size} of 3 ${plural} selected for comparison.`;
    compare.disabled = busy || selected.size < 2;
    clear.disabled = busy || !selected.size;
    results.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
      checkbox.checked = selected.has(checkbox.value);
      checkbox.disabled = busy || (selected.size === 3 && !checkbox.checked);
    });
  }

  async function run(action) {
    if (busy) return;
    if (!block.isConnected) return;
    busy = true;
    error.hidden = true;
    status.textContent = 'Loading live catalog data...';
    ui.setAttribute('aria-busy', 'true');
    const controls = [...ui.querySelectorAll('button, input')];
    const disabled = controls.map((control) => control.disabled);
    controls.forEach((control) => { control.disabled = true; });
    try {
      if (!client) {
        client = createShopperMcp({
          'commerce-endpoint': getConfigValue('commerce-endpoint'),
          headers: { cs: getHeaders('cs') },
        }, controller.signal);
      }
      await action();
    } catch (requestError) {
      report(requestError);
    } finally {
      busy = false;
      ui.removeAttribute('aria-busy');
      controls.forEach((control, index) => { control.disabled = disabled[index]; });
      updateSelection();
    }
  }

  function productSummary(product, container) {
    container.append(
      element('h3', product.name),
      element('p', `${education ? 'Course reference' : 'SKU'}: ${product.sku}`),
    );
    if (!education) {
      container.append(element('p', formatDiscoveryPrice(product), 'pda-price'), element('p', availability(product)));
    }
    if (product.urlKey) {
      const link = element('a', education ? 'View course' : 'View product');
      link.href = getProductLink(product.urlKey, product.sku);
      if (education) link.search = new URLSearchParams({ sku: product.sku }).toString();
      container.append(link);
    }
  }

  function showDetails(products, title) {
    const heading = element('h2', title);
    heading.tabIndex = -1;
    const cards = element('div', '', 'pda-detail-grid');
    products.forEach((product) => {
      const card = element('article');
      productSummary(product, card);
      const description = new DOMParser().parseFromString(
        product.description || product.shortDescription || 'Description unavailable.',
        'text/html',
      );
      const paragraphs = description.querySelectorAll('p, li');
      if (paragraphs.length) {
        paragraphs.forEach((paragraph) => card.append(element('p', paragraph.textContent)));
      } else {
        card.append(element('p', description.body.textContent));
      }
      const attributes = element('dl');
      product.attributes?.filter((attribute) => (
        attribute.label && ['string', 'number', 'boolean'].includes(typeof attribute.value)
      )).forEach((attribute) => {
        attributes.append(element('dt', attribute.label), element('dd', String(attribute.value)));
      });
      card.append(attributes);
      cards.append(card);
    });
    detail.replaceChildren(heading, cards, button('Close details', () => {
      detail.hidden = true;
      input.focus();
    }));
    detail.hidden = false;
    heading.focus();
  }

  function renderProducts(products) {
    const list = element('ul', '', 'pda-grid');
    products.forEach((product) => {
      const item = element('li');
      const imageURL = product.images?.[0]?.url;
      if (!education && imageURL && URL.canParse(imageURL) && new URL(imageURL).protocol === 'https:') {
        const image = element('img');
        image.src = imageURL;
        image.alt = product.name;
        image.loading = 'lazy';
        image.width = 240;
        image.height = 180;
        item.append(image);
      }
      productSummary(product, item);
      if (product.shortDescription) item.append(element('p', product.shortDescription));
      item.append(button(education ? 'Show course details' : 'Show specifications', () => run(async () => {
        const data = await client.call('product_data', { sku: product.sku });
        const details = getDiscoveryProducts(data);
        if (!details.length) throw new Error('This product is no longer available.');
        showDetails(details, education ? 'Course information' : 'Product specifications');
        status.textContent = `Loaded details for ${product.name}.`;
      })));
      const choice = element('label', '', 'pda-choice');
      const checkbox = element('input');
      checkbox.type = 'checkbox';
      checkbox.value = product.sku;
      choice.append(checkbox, document.createTextNode(`Compare ${product.name}`));
      checkbox.addEventListener('change', () => {
        if (checkbox.checked && selected.size < 3) selected.set(product.sku, product.name);
        else selected.delete(product.sku);
        updateSelection();
      });
      item.append(choice);
      list.append(item);
    });
    results.replaceChildren(list);
  }

  async function search(targetPage = 1) {
    const data = await client.call('product_search', {
      phrase: activeQuery,
      current_page: targetPage,
      page_size: 6,
      ...(categoryId ? { filter: [{ attribute: 'categoryIds', in: [categoryId] }] } : {}),
    });
    const products = getDiscoveryProducts(data);
    if (!Number.isInteger(data.total_count) || data.total_count < 0
      || !Number.isInteger(data.page_info?.total_pages) || data.page_info.total_pages < 0) {
      throw new Error('Shopper MCP returned invalid pagination.');
    }
    page = targetPage;
    totalPages = data.page_info.total_pages;
    renderProducts(products);
    detail.hidden = true;
    const message = `${data.total_count} ${plural} found${categoryName ? ` in ${categoryName}` : ''}${activeQuery ? ` for "${activeQuery}"` : ''}.`;
    status.textContent = message;
    if (!products.length) {
      results.append(element('p', education
        ? 'No matching courses. Try another course name or code.'
        : 'No matching products. Try another product name or SKU.'));
    }
    pagination.replaceChildren();
    if (page > 1) pagination.append(button(`Previous ${plural}`, () => run(() => search(page - 1))));
    if (totalPages > 0) pagination.append(element('span', `Page ${page} of ${totalPages}`));
    if (page < totalPages) pagination.append(button(`Next ${plural}`, () => run(() => search(page + 1))));
  }

  compare = button(`Compare selected ${plural}`, () => run(async () => {
    const data = await client.call('products_data', { skus: [...selected.keys()] });
    const products = getDiscoveryProducts(data);
    if (products.length !== selected.size
      || products.some((product) => !selected.has(product.sku))) {
      throw new Error('One or more selected products are no longer available. Clear the selection and search again.');
    }
    showDetails(products, `Compare ${plural}`);
    status.textContent = `Comparing ${products.length} ${plural} using live catalog data.`;
  }));
  clear = button('Clear selection', () => {
    selected.clear();
    detail.hidden = true;
    updateSelection();
  });
  selection.append(selectedLabel, compare, clear);
  const browse = button('Browse categories', () => run(async () => {
    const entries = await getCatalogCategories();
    categories.replaceChildren();
    entries
      .forEach((category) => {
        categories.append(button(category.name, () => {
          categoryId = category.id;
          categoryName = category.name;
          activeQuery = '';
          input.value = '';
          run(() => search());
        }));
      });
    status.textContent = categories.children.length
      ? 'Choose a category to explore its products.' : 'No categories are available.';
  }));
  const all = button(`Browse all ${plural}`, () => {
    categoryId = undefined;
    categoryName = undefined;
    activeQuery = '';
    input.value = '';
    run(() => search());
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    activeQuery = input.value.trim();
    categoryId = undefined;
    categoryName = undefined;
    run(() => search());
  });
  const actions = element('div', '', 'pda-actions');
  actions.append(browse, all);
  ui.append(form, actions, categories, status, error, selection, results, pagination, detail);
  block.append(ui);
  updateSelection();
  const sku = education && (params.get('sku') || getProductSku());
  run(async () => {
    if (sku) {
      const products = getDiscoveryProducts(await client.call('product_data', { sku }));
      if (!products.length) throw new Error('This course is not available in the active store.');
      showDetails(products, 'Course information');
      status.textContent = `Loaded ${products[0].name}.`;
      document.title = `${products[0].name} | ${getConfigValue('storefront').name}`;
      return;
    }
    if (params.get('category')) {
      const entries = await getCatalogCategories();
      const category = entries.find((entry) => entry.id === params.get('category'));
      if (!category) throw new Error('This category is not available in the active store.');
      categoryId = category.id;
      categoryName = category.name;
    }
    await search();
  });
}
