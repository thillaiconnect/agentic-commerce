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

The Industrial Parts category root is `3`. Category browsing uses native
category-ID filters, not invented facets. Missing prices and availability
are explicitly labeled. Compare two or three products using live full
specifications; selected products remain selected when changing result pages.
Every network request has a 30-second timeout, and errors appear inline.

## Test content

- Library: `/docs/library/blocks/product-discovery-assistant`
- Edge case: `/drafts/product-discovery-assistant-edge`
- Shopper journey: `/discover`

Local test content is under `content/`. The library page is registered in the
existing DA library's `/docs/library/blocks.json` sheet, using the site's
existing Blocks library tab. Preview content and publish it separately from
the code deployment.
