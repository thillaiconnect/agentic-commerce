const DISCOVERY_TOOLS = new Set([
  'product_search', 'product_data', 'products_data', 'categories_data',
]);

function rpcResult(message, id) {
  if (message.id !== id) return undefined;
  if (message.error) throw new Error(message.error.message || 'Shopper MCP request failed.');
  if (!Object.hasOwn(message, 'result')) throw new Error('Shopper MCP returned no result.');
  return message.result;
}

async function readResult(response, id) {
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    const result = rpcResult(await response.json(), id);
    if (result === undefined) throw new Error('Shopper MCP returned an unexpected response ID.');
    return result;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read(); // eslint-disable-line no-await-in-loop
      buffer += decoder.decode(value, { stream: !done });
      let boundary = buffer.match(/\r?\n\r?\n/);
      while (boundary) {
        const event = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const data = event.split(/\r?\n/).filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart()).join('\n');
        if (data) {
          const result = rpcResult(JSON.parse(data), id);
          if (result !== undefined) return result;
        }
        boundary = buffer.match(/\r?\n\r?\n/);
      }
      if (done) throw new Error('Shopper MCP stream ended without a complete response.');
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}

export function createShopperMcp(config, signal = new AbortController().signal) {
  const endpoint = new URL(config['commerce-endpoint']);
  if (endpoint.protocol !== 'https:' || !endpoint.pathname.endsWith('/graphql')) {
    throw new Error('Shopper MCP requires an HTTPS ACCS GraphQL endpoint.');
  }
  endpoint.pathname = endpoint.pathname.replace(/\/graphql$/, '/storefront/mcp');
  endpoint.search = '';
  endpoint.hash = '';
  const catalogHeaders = config.headers?.cs || {};
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  ['Environment-Id', 'Website-Code', 'Store-Code', 'Store-View-Code'].forEach((key) => {
    const entry = Object.entries(catalogHeaders)
      .find(([name]) => name.toLowerCase() === `magento-${key}`.toLowerCase());
    if (!entry?.[1]) throw new Error(`Shopper MCP configuration is missing Magento-${key}.`);
    [, headers[`X-${key}`]] = entry;
  });
  let sequence = 0;
  let initialization;

  async function request(method, params, notification = false) {
    sequence += 1;
    const id = sequence;
    const response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'omit',
      headers,
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
      body: JSON.stringify({
        jsonrpc: '2.0',
        ...(notification ? {} : { id }),
        method,
        ...(params === undefined ? {} : { params }),
      }),
    });
    if (!response.ok) throw new Error(`Shopper MCP request failed (HTTP ${response.status}). Please try again.`);
    const session = response.headers.get('mcp-session-id');
    if (session) headers['Mcp-Session-Id'] = session;
    if (notification) {
      await response.body?.cancel();
      return undefined;
    }
    return readResult(response, id);
  }

  async function initialize() {
    const result = await request('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'eds-multistore-discovery', version: '1.0.0' },
    });
    if (!result.protocolVersion) throw new Error('Shopper MCP did not negotiate a protocol version.');
    headers['MCP-Protocol-Version'] = result.protocolVersion;
    await request('notifications/initialized', undefined, true);
  }

  return {
    async call(name, args) {
      if (!DISCOVERY_TOOLS.has(name)) throw new Error(`Tool "${name}" is not allowed in product discovery.`);
      if (!initialization) {
        initialization = initialize().catch((error) => {
          initialization = undefined;
          throw error;
        });
      }
      await initialization;
      const result = await request('tools/call', { name, arguments: args });
      const text = result.content?.filter((item) => item.type === 'text').map((item) => item.text).join('\n');
      if (result.isError) throw new Error(text || `Shopper MCP ${name} failed.`);
      const data = result.structuredContent || JSON.parse(text);
      if (!data || typeof data !== 'object' || data.errors?.length || data.error) {
        throw new Error(`Shopper MCP ${name} returned invalid catalog data.`);
      }
      return data;
    },
  };
}

export function getDiscoveryProducts(data) {
  const products = data.products || data.items?.map((item) => item.productView);
  if (!Array.isArray(products) || products.some((product) => !product?.sku || !product.name)) {
    throw new Error('Shopper MCP did not return valid products.');
  }
  return products;
}

export function formatDiscoveryPrice(product) {
  const amount = product.price?.final?.amount;
  if (typeof amount?.value !== 'number' || !Number.isFinite(amount.value) || !amount.currency) {
    return 'Price unavailable';
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: amount.currency }).format(amount.value);
}
