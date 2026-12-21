import { getConfigValue } from '@dropins/tools/lib/aem/configs.js';
import { readBlockConfig } from '../../scripts/aem.js';
import { checkIsAuthenticated, rootLink } from '../../scripts/commerce.js';
import { getStoreFeatures } from '../../scripts/catalog.js';

const containers = {
  registration: ['CompanyRegistration',
    () => import('@dropins/storefront-company-management/containers/CompanyRegistration.js')],
  profile: ['CompanyProfile',
    () => import('@dropins/storefront-company-management/containers/CompanyProfile.js')],
  users: ['CompanyUsers',
    () => import('@dropins/storefront-company-management/containers/CompanyUsers.js')],
  structure: ['CompanyStructure',
    () => import('@dropins/storefront-company-management/containers/CompanyStructure.js')],
  roles: ['RolesAndPermissions',
    () => import('@dropins/storefront-company-management/containers/RolesAndPermissions.js')],
};

function showMessage(block, text) {
  const message = document.createElement('p');
  message.setAttribute('role', 'status');
  message.textContent = text;
  block.replaceChildren(message);
}

export default async function decorate(block) {
  const { view = 'profile' } = readBlockConfig(block);
  try {
    if (!containers[view]) throw new Error('Unsupported company account view.');
    const features = await getStoreFeatures();
    if (!getConfigValue('storefront')?.['company-accounts'] || !features.company_enabled) {
      showMessage(block, 'Company accounts are not available in this store.');
      return;
    }
    if (view === 'registration' && !features.allow_company_registration) {
      showMessage(block, 'Company registration is not available in this store.');
      return;
    }
    const authenticated = checkIsAuthenticated();
    if (view !== 'registration' && !authenticated) {
      showMessage(block, 'Sign in to access your company account.');
      const link = document.createElement('a');
      link.href = rootLink('/customer/login');
      link.textContent = 'Sign in';
      block.append(link);
      return;
    }
    block.replaceChildren();
    await import('../../scripts/initializers/company.js');
    const [name, load] = containers[view];
    const [{ render }, module] = await Promise.all([
      import('@dropins/storefront-company-management/render.js'),
      load(),
    ]);
    const container = module[name];
    await render.render(container, {
      isAuthenticated: authenticated,
      onRedirectLogin: () => { window.location.href = rootLink('/customer/login'); },
      onRedirectAccount: () => { window.location.href = rootLink('/customer/account'); },
    })(block);
    if (view !== 'registration') {
      const switcher = document.createElement('div');
      block.prepend(switcher);
      const [{ render: provider }, { CompanySwitcher }] = await Promise.all([
        import('@dropins/storefront-company-switcher/render.js'),
        import('@dropins/storefront-company-switcher/containers/CompanySwitcher.js'),
      ]);
      await provider.render(CompanySwitcher, {
        onCompanyChange: () => window.location.reload(),
      })(switcher);
    }
  } catch (error) {
    console.error('Unable to load company account:', error);
    showMessage(block, 'Company services could not be loaded. Reload the page to try again.');
    block.firstElementChild.setAttribute('role', 'alert');
  }
}
