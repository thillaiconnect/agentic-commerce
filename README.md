# Industrial Parts

Industrial Parts uses Adobe Commerce as a Cloud Service with the default
website `base`, store `main_website_store`, and store view `default`.
The same EDS site also serves Online Courses at `/courses` using website
`edu`, store `edu_store`, and store view `edu_en`. There is no hostname-based
store selection or custom domain setup.

The header switches storefronts by full-page navigation. Native path-based
configuration selects the website/store/view before API initialization.
Switching stores signs out the shopper and resets the active cart/company
context; unrelated browser storage is preserved.

Both storefronts use native Shopper MCP for catalog search, categories, details,
and comparison. Discovery requests use the active store's native `X-*` headers
and anonymous context, not shopper authentication or personalized pricing.
Industrial Parts retains its existing Commerce account, cart, checkout and
transactional PDP integrations through GraphQL.

Online Courses is discovery-only: no tuition prices, stock/enrolment availability,
images, cart or account controls. Its category name does not imply every course
is delivered online. The UI shows only courses currently returned by ACCS;
it does not fabricate the remainder of an import or category tree.

- Repository: https://github.com/thillaiconnect/agentic-commerce
- Preview: https://main--agentic-commerce--thillaiconnect.aem.page/
- Published: https://main--agentic-commerce--thillaiconnect.aem.live/
- Content: https://da.live/#/thillaiconnect/agentic-commerce

This project boilerplate is for Edge Delivery Services projects that integrate with Adobe Commerce.

## Documentation

Before using the boilerplate, we recommend you to go through the documentation on <https://experienceleague.adobe.com/developer/commerce/storefront/> and more specifically:

1. [Storefront Developer Tutorial](https://experienceleague.adobe.com/developer/commerce/storefront/get-started/)
1. [AEM Docs](https://www.aem.live/docs/)
1. [AEM Developer Tutorial](https://www.aem.live/developer/tutorial)
1. [The Anatomy of an AEM Project](https://www.aem.live/developer/anatomy-of-a-project)
1. [Web Performance](https://www.aem.live/developer/keeping-it-100)
1. [Markup, Sections, Blocks, and Auto Blocking](https://www.aem.live/developer/markup-sections-blocks)

## Getting Started

Use the [Site Creator Tool](https://da.live/app/adobe-commerce/storefront-tools/tools/site-creator/site-creator) to quickly spin up your own copy of code and content.

Alternatively, you can follow our [Guide](https://experienceleague.adobe.com/developer/commerce/storefront/get-started/) for a more detailed walkthrough.

## Installation

Run `npm install` to install dependencies.

This repo's `.npmrc` sets `ignore-scripts=true`, which disables npm lifecycle scripts (`preinstall`/`install`/`postinstall`) for every package. This is a defense against npm supply-chain attacks that hide malicious code inside those scripts. One consequence is that `npm install` alone will **not** copy the drop-in assets into `scripts/__dropins__` or apply the GraphQL overrides defined in `build.mjs`.

After every `npm install` — initial setup, or any time a `@dropins/*` or `@adobe/*` dependency changes — run:

```bash
npm run install:dropins
```

This copies the built assets from `node_modules/@dropins` and the relevant `@adobe/*` packages into `scripts/__dropins__`, and applies the GraphQL fragment/operation overrides in `build.mjs`. Edge Delivery Services serves the copied files directly, so this step must complete before `npm start` will reflect the correct drop-in behavior.

## Local ACCS preview

Run these commands from this repository:

```bash
npm install
npm run install:dropins
npm start -- --no-open --no-stop-other --port 3000
```

Open `http://localhost:3000`. Content comes from this site's DA preview.
Install AEM Code Sync and configure the DA content source before starting.
Preview and publish authored pages separately from code changes.

The site's Configuration Service folder mapping must contain
`"/products/": "/products/default"` so catalog links resolve to the shared
product-details template. The template must be previewed and published.
Also add `"/courses/products/": "/courses/products/default"` and preview
the course detail template. Author both `/courses.html` and
`/courses/index.html` from the course landing fixture so both `/courses` and
`/courses/` resolve. Other course fixtures are under `content/courses/`.
Fixtures are excluded from direct EDS delivery by `.hlxignore`.

The committed `config.json` contains browser-safe ACCS configuration,
including the public `search_gql` API identifier. Never add private credentials.
After configuration changes, delete only the `storefront-config-v2` entry from the
active origin's browser session storage and reload. If public configuration
is managed in tools.aem.live, keep it consistent with `config.json`.
The new cache key prevents legacy single-store configuration from hiding the
education store during rollout.

The storefront sets `use-default-guest-pricing: true`.
For anonymous shoppers only, this omits the
`Magento-Customer-Group` header and its cache query parameter, using ACCS's
default anonymous pricing context. Authenticated customer/company groups and
all website/store/store-view headers remain unchanged.
This tenant returns null prices for the explicit anonymous group, despite
returning prices in the default anonymous context.

Search currently returns `facets: []`, so attribute/price filter options are
unavailable until facets are configured and returned by ACCS Live Search.
The storefront does not invent filter options or prices.

The header displays the actual cart quantity, including `0` for an empty cart.
Listing/search add-to-cart failures are displayed inline with the ACCS error;
rejected additions do not increase the count. During transaction verification,
ACCS rejected guest additions of `RPC-2828` and `ACM-3030` with
`PERMISSION_DENIED`. Populated-cart checkout and test order placement remain
blocked until ACCS permits an addition.

## Guided storefront discovery with Shopper MCP

The shared `product-discovery-assistant` block powers both storefront catalogs,
including header search and category links. It initializes and calls the hosted
MCP service directly; it is guided discovery, not an LLM chatbot or Brand Concierge.
No new orchestration service or model credentials are introduced.

The block preserves optional authored headings/copy and supports empty cells.
Library examples are `/docs/library/blocks/product-discovery-assistant` and
`/courses/docs/library/blocks/product-discovery-assistant`; edge cases live
under `/drafts/` and `/courses/drafts/`.

Run the focused protocol, routing and context checks with:

```bash
node --test test/storefront-config.test.mjs test/shopper-mcp.test.mjs
```

## Copilot Shopper MCP connection

The workspace-root `.mcp.json` connects Copilot to Adobe's hosted Shopper MCP
server for this ACCS instance and default store. It uses Copilot's native
`mcpServers` format, not the editor-managed `.vscode/mcp.json` format.
No local MCP server, extra npm packages, or shopper credentials are needed.

Open this repository as the workspace folder in VS Code. With the Copilot
session selected, open **Chat: Open Customizations > MCP Servers** and review
the `industrialPartsShopper` connection and trust prompt. If the current
session does not discover the new configuration, start a new session in this
folder. Approve only the intended discovery tool calls.

The connection uses MCP's `X-Environment-Id`, `X-Website-Code`, `X-Store-Code`,
and `X-Store-View-Code` headers. These are different from the storefront
GraphQL API's `Magento-*` headers. The `search_gql` identifier is not required
for this ACCS MCP connection.

The tool allowlist includes only product search, product details, variants,
categories, searchable attributes, and facets. Cart, account, checkout, and
order tools are not enabled in this client configuration. This is a client
tool selection, not a server-side authorization boundary.

Try this in Copilot:

> Use industrialPartsShopper to find electric motors and motor drives.
> Compare the returned products by price, availability, and specifications.
> Retrieve full details for the most relevant SKUs. Use live tool results,
> not invented products or prices. Do not modify carts or place orders.

The tenant currently reports `no_merchandising_facets` for category search.
Use phrase-based `product_search` and `categories_data` with category ID `3`
for the Industrial Parts category tree. The website discovers categories from
the active MCP context rather than reusing the Parts category root for education.
Do not invent facet filters when the service returns none.
Shopper sign-in is not part of this catalog-only Copilot connection.

References:
- [Adobe Shopper MCP connection guide](https://experienceleague.adobe.com/en/docs/commerce/shopper-mcp/set-up/connect)
- [Adobe Shopper MCP tools](https://experienceleague.adobe.com/en/docs/commerce/shopper-mcp/tools-reference)
- [Copilot MCP configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)

## Staying Up to Date

Once you fork or clone this repo, the code is yours — you are not subscribed to updates.

### What a suite release is (and is not)

A suite release — for example "[b2c-march-2026](https://github.com/hlxsites/aem-boilerplate-commerce/tree/b2c-march-2026)" — is a tagged snapshot of this boilerplate at a point in time when a specific combination of drop-in package versions and boilerplate code was tested together and verified to work. That tag is useful as a **starting point** for developers who are setting up a new project. You can find the release notes for each suite release in the [releases](https://experienceleague.adobe.com/developer/commerce/storefront/releases/) page.

If you have already forked or cloned this repo, a new suite release is not an upgrade you need to apply. There is no mechanism that pushes boilerplate code changes into your fork, and nothing will break in your project because a new release tag was created upstream. Treat suite releases the same way you would treat a new major version of a project template: relevant only if you are starting fresh.

### Updating your drop-in dependencies

The only things you need to actively track after forking are your **npm dependencies** — specifically the `@dropins/*` and `@adobe/*` packages (including `@adobe/magento-storefront-event-collector` and `@adobe/magento-storefront-events-sdk`) listed in your `package.json`. Before applying any update, check the release notes for breaking changes and ensure you run `npm run install:dropins` so that the dependencies in your `scripts/__dropins__` directory are updated to the latest build.

These packages follow semantic versioning. Minor and patch releases are non-breaking by contract, so routine updates should be safe to apply.

To see which packages have newer versions available:

```bash
npm outdated
```

To install a specific version:

```bash
npm install @dropins/storefront-cart@2.0.0  # updates the package in node_modules/
npm run install:dropins                     # copies scripts from node_modules into scripts/__dropins__/
```

To update a drop-in to its latest stable release:

```bash
npm install @dropins/storefront-cart@latest
npm run install:dropins
```

Always run `npm run install:dropins` after any drop-in update — it copies the built assets from `node_modules` into `scripts/__dropins__`, which is what Edge Delivery Services serves. Since this repo disables npm lifecycle scripts (see [Installation](#installation)), this step is never run automatically and must always be done manually.

### Automated dependency PRs

This repo includes a GitHub Actions workflow (`.github/workflows/update-dependencies.yaml`) that runs every Monday and opens a pull request when newer stable versions of `@adobe/*` or `@dropins/*` packages are available within the ranges declared in your `package.json` ([semver](https://semver.org/)). The PR includes updated `package.json`, `package-lock.json`, and regenerated dropin assets under `scripts/__dropins__/`. Pre-release packages are held without changes and surfaced in the workflow output. This works similarly to Dependabot or Renovate; once you fork the repo, the workflow runs in your fork so you can review and merge updates at your own pace.

#### Enabling it on your fork/clone

Whether this works out of the box depends on your organization's (or personal account's) default policy for the **"Allow GitHub Actions to create and approve pull requests"** setting — some orgs disable it by default for new repositories. If it's off, the workflow will run "successfully" (it updates `package.json` locally) but silently fail to open the PR, with no obvious error in the run logs. If your fork doesn't get a PR after the workflow runs, check and enable this setting:

1. In your fork/clone, go to **Settings → Actions → General**.
2. Scroll to **Workflow permissions**.
3. Ensure **Read and write permissions** is selected.
4. Check **Allow GitHub Actions to create and approve pull requests**.
5. Click **Save**.

Then verify it works by triggering it manually: go to the **Actions** tab, select **Update Dependencies** in the sidebar, and click **Run workflow**. Confirm a pull request is opened once the run completes (if there are no updates available, no PR will be created — bump a version range in `package.json` to force a test run if needed).

If your GitHub organization disallows the "Allow GitHub Actions to create and approve pull requests" setting at the org level and won't allow individual repos to override it, use a personal access token (PAT) or GitHub App token instead of the default `GITHUB_TOKEN`, which bypasses that restriction:

1. Create a fine-grained PAT (or a GitHub App installation token) with **Contents: Read and write** and **Pull requests: Read and write** permissions scoped to your repo.
2. Store it as a repository secret (e.g. `DEPENDENCY_UPDATE_PAT`) under **Settings → Secrets and variables → Actions**.
3. Update the `token:` input on the `peter-evans/create-pull-request` step in `update-dependencies.yaml` to reference that secret instead of `${{ secrets.GITHUB_TOKEN }}`.

### Pulling boilerplate code changes into your fork (optional)

If you want to incorporate code changes made to this upstream boilerplate after you forked — for example, a new block or a bug fix in `scripts/` — you can do so by adding this repo as a git remote and merging selectively. This is entirely optional. Upstream changes may conflict with modifications you have made to your fork, so expect to resolve conflicts manually. There is no guarantee of a clean merge, and nothing in your project depends on staying in sync with the upstream boilerplate code.

## Analytics loading

Following the upstream [AEM consent gate](https://www.aem.live/developer/cmp-integration#how-consent-gating-works), the Adobe Commerce event SDK and collector (`scripts/consented.js`) load only after consent is granted. Without consent they are not loaded.

- `scripts/consent-check.js` is a placeholder gate: `?consent=accept` (also `true`, `1`, `yes`) grants consent for the page load; anything else declines. It dispatches a `consent.update` event on `window`.
- The Adobe Client Data Layer (ACDL) keeps events and context in memory. Separately, custom code in `scripts/commerce.js` records product-view and purchase history in `localStorage`, independently of consent.
- The `product-recommendations` block can request contextual recommendations using the current product SKU without consent. It only reads and includes local histories in recommendation requests after consent. See the [block README](blocks/product-recommendations/README.md#consent).

| Behaviour | Without consent | After consent |
|-----------|-----------------|---------------|
| ACDL events and context in memory | Active | Active |
| Recording local view/purchase history | Active | Active |
| Loading the analytics SDK and collector | Not loaded | Loaded if analytics is configured |
| Contextual recommendation requests | Available | Available |
| View/purchase history and cart SKUs in recommendation requests | Excluded | May be included |

This gate is not a consent management platform (CMP). The query parameter is a testing placeholder, not a persisted preference. Merchants and implementation partners must replace it with their own CMP integration, connect the decision to consented script loading, and dispatch `consent.update` with `{ detail: { consented: true | false } }` for consumers such as the recommendations block. The placeholder does not provide a complete revocation or data-deletion workflow.

Boilerplate's consent gate does not automatically integrate with Adobe Commerce Cookie Restriction Mode or manage `mg_dnt`. These are separate mechanisms and do not automatically control Boilerplate's custom local-history storage. See the [block's integration guidance](blocks/product-recommendations/README.md#cmp-and-commerce-cookie-restrictions) for the distinction and implementation responsibilities.

## Changelog

Major changes to this boilerplate are described and documented as part of pull requests and tracked via the `changelog` tag. This log documents changes to the canonical starting point — not upgrades that forked implementations must apply. Review it if you are considering pulling specific upstream changes into your fork:

<https://github.com/hlxsites/aem-boilerplate-commerce/issues?q=label%3Achangelog+is%3Aclosed>
