import { getConfigValue } from '@dropins/tools/lib/aem/configs.js';
import { getCatalogCategories, getCategoryLink, showCatalogError } from '../../scripts/catalog.js';
import { rootLink } from '../../scripts/commerce.js';

export default function decorate(block) {
  const storefront = getConfigValue('storefront');
  const intro = document.createElement('div');
  intro.className = 'storefront-home-intro';
  const heading = document.createElement('h1');
  heading.textContent = storefront.title;
  const description = document.createElement('p');
  description.textContent = storefront.journey === 'industrial'
    ? 'Find the components for your next project. Explore the catalog, review specifications, and manage purchasing in one place.'
    : "Explore this store's catalog and find the products for your next project.";
  const browse = document.createElement('a');
  browse.href = rootLink('/search');
  browse.textContent = 'Browse all products';
  const account = document.createElement('a');
  account.href = rootLink('/customer/account');
  account.textContent = storefront['company-accounts'] ? 'Your purchasing account' : 'Your account';
  const discovery = document.createElement('a');
  discovery.href = rootLink('/discover');
  discovery.textContent = 'Guided product discovery';
  intro.append(heading, description, browse, discovery, account);
  const directory = document.createElement('div');
  directory.className = 'storefront-home-directory';
  const directoryHeading = document.createElement('h2');
  directoryHeading.textContent = 'Shop by category';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = 'Loading categories...';
  directory.append(directoryHeading, status);
  block.replaceChildren(intro, directory);
  getCatalogCategories().then((categories) => {
    status.remove();
    if (!categories.length) {
      const empty = document.createElement('p');
      empty.textContent = 'No categories are available for this store yet.';
      directory.append(empty);
      return;
    }
    const list = document.createElement('ul');
    categories.forEach((category) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = getCategoryLink(category);
      link.textContent = category.name;
      item.append(link);
      list.append(item);
    });
    directory.append(list);
  }).catch((error) => showCatalogError(directory, error));
}
