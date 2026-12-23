# Product discovery assistant

Guided, read-only discovery using native Adobe Commerce Shopper MCP tools.
This is not an LLM chatbot. No model key, shopper OAuth token, cart mutation,
or server-side proxy is used.

## Content model

This is an API-driven block. Authors can place a heading and introductory
paragraphs in one or several cells, in any order; all are optional. Keep the
copy explicit that this is guided catalog discovery, not generated AI advice.

| Product Discovery Assistant |
| --- |
| Find the right industrial part |
| Search the live catalog and compare specifications. |

Use a heading style for the title. No endpoint or credentials are authored.
The block preserves authored elements for DA layout editing.

## Tools and context

The shared client in `scripts/shopper-mcp.js` derives the hosted MCP endpoint
and native `X-*` headers from the active storefront configuration. Requests
omit browser credentials and customer tokens and use guest catalog context.
Only `product_search`, `product_data`, `products_data`, and `categories_data`
can be called by this client. The client handles JSON and streamed SSE
responses, initializes the protocol, and sends a session ID if exposed by
the server. The MCP host must allow the storefront and DA layout origins.

The active website/store/view is resolved from the URL before initialization.
Category browsing retrieves that store's categories and uses native category-ID
filters, not invented facets or a hardcoded Parts root. Header category links
and `?q=` searches use the same MCP-backed catalog. Missing Parts prices and
availability are explicitly labeled. Compare two or three products using live full
specifications; selected products remain selected when changing result pages.
Every network request has a 30-second timeout, and errors appear inline.

For the education journey, labels become course-oriented and images, prices
and inventory status are omitted. Course detail URLs stay under `/courses`
and retain the exact SKU in the query string. Imported descriptions are
rendered as text paragraphs, never injected as executable HTML.
Both journeys load the first page automatically; empty results are distinct
from request failures, and the same search controls retry failed requests.

## Test content

- Library: `/docs/library/blocks/product-discovery-assistant`
- Edge case: `/drafts/product-discovery-assistant-edge`
- Shopper journey: `/discover`
- Education library: `/courses/docs/library/blocks/product-discovery-assistant`
- Education edge case: `/courses/drafts/course-catalog-edge`
- Education journey: `/courses`

Local test content is under `content/`. The library page is registered in the
existing DA library's `/docs/library/blocks.json` sheet, using the site's
existing Blocks library tab. Preview content and publish it separately from
the code deployment.
