import { getConfigValue, getHeaders } from '@dropins/tools/lib/aem/configs.js';
import { CS_FETCH_GRAPHQL, CORE_FETCH_GRAPHQL, rootLink } from './commerce.js';
import { createShopperMcp } from './shopper-mcp.js';

let categoriesRequest;
let featuresRequest;

export function getCatalogCategories() {
  if (!categoriesRequest) {
    const request = getConfigValue('catalog-provider') === 'mcp'
      ? createShopperMcp({
        'commerce-endpoint': getConfigValue('commerce-endpoint'),
        headers: { cs: getHeaders('cs') },
      }).call('categories_data', {}).then((data) => ({ data }))
      : CS_FETCH_GRAPHQL.fetchGraphQl(`
      query StorefrontCategories {
        categories { name urlPath level roles position }
      }
      `);
    categoriesRequest = request.then(({ data, errors }) => {
      if (errors?.length) throw new Error(errors.map(({ message }) => message).join('; '));
      if (!Array.isArray(data?.categories)) throw new Error('ACCS did not return category data.');
      return data.categories
        .filter((category) => (category?.urlPath || (category?.id && category.level > 1))
          && category.name
          && category.roles?.includes('active') && category.roles.includes('show_in_menu'))
        .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
    }).catch((error) => {
      categoriesRequest = undefined;
      throw error;
    });
  }
  return categoriesRequest;
}

export function getStoreFeatures() {
  if (!featuresRequest) {
    featuresRequest = CORE_FETCH_GRAPHQL.fetchGraphQl(`
      query StorefrontFeatures {
        storeConfig {
          company_enabled
          allow_company_registration
          returns_enabled
        }
      }
    `).then(({ data, errors }) => {
      if (errors?.length) throw new Error(errors.map(({ message }) => message).join('; '));
      if (!data?.storeConfig) throw new Error('ACCS did not return store capabilities.');
      return data.storeConfig;
    }).catch((error) => {
      featuresRequest = undefined;
      throw error;
    });
  }
  return featuresRequest;
}

export function getCategoryLink(category) {
  const value = getConfigValue('catalog-provider') === 'mcp' ? category.id : category.urlPath;
  return `${rootLink('/search')}?category=${encodeURIComponent(value)}`;
}

export function showCatalogError(container, error) {
  console.error('Unable to load the active ACCS catalog:', error);
  const alert = document.createElement('div');
  alert.className = 'catalog-error';
  alert.setAttribute('role', 'alert');
  const heading = document.createElement('h2');
  heading.textContent = 'The catalog is unavailable';
  const message = document.createElement('p');
  message.textContent = "We could not load this store's catalog. Try again, or contact the store administrator if the problem continues.";
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Try again';
  retry.addEventListener('click', () => window.location.reload());
  alert.append(heading, message, retry);
  container.replaceChildren(alert);
}
