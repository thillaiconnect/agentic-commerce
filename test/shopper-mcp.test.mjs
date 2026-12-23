import assert from 'node:assert/strict';
import test from 'node:test';
import { createShopperMcp, getDiscoveryProducts, formatDiscoveryPrice } from '../scripts/shopper-mcp.js';

const config = {
  'commerce-endpoint': 'https://na1.api.commerce.adobe.com/test-tenant/graphql',
  headers: {
    cs: {
      'Magento-Environment-Id': 'test-tenant',
      'Magento-Website-Code': 'base',
      'Magento-Store-Code': 'main_website_store',
      'Magento-Store-View-Code': 'default',
    },
  },
};

function jsonResponse(id, result) {
  return Response.json({ jsonrpc: '2.0', id, result });
}

test('negotiates MCP once, parses split SSE and sends only native guest context', async (t) => {
  const calls = [];
  t.mock.method(global, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({
      url: String(url), headers: { ...options.headers }, body, credentials: options.credentials,
    });
    if (body.method === 'initialize') {
      return Response.json({ id: body.id, result: { protocolVersion: '2024-11-05' } }, {
        headers: { 'Mcp-Session-Id': 'test-session' },
      });
    }
    if (body.method === 'notifications/initialized') return new Response(null, { status: 202 });
    const data = `: keepalive\r\n\r\nevent: message\r\ndata: ${JSON.stringify({
      id: body.id,
      result: { content: [{ type: 'text', text: '{"products":[{"sku":"A","name":"Motor"}]}' }] },
    })}\r\n\r\n`;
    const stream = new ReadableStream({
      start(controller) {
        const bytes = new TextEncoder().encode(data);
        for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7));
        controller.close();
      },
    });
    return new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } });
  });
  const client = createShopperMcp(config, new AbortController().signal);
  assert.equal((await client.call('product_data', { sku: 'A' })).products[0].name, 'Motor');
  await client.call('product_data', { sku: 'A' });
  assert.deepEqual(calls.map(({ body }) => body.method), [
    'initialize', 'notifications/initialized', 'tools/call', 'tools/call',
  ]);
  assert.equal(calls[0].url, 'https://na1.api.commerce.adobe.com/test-tenant/storefront/mcp');
  assert.equal(calls[2].headers['Mcp-Session-Id'], 'test-session');
  assert.equal(calls[2].headers['MCP-Protocol-Version'], '2024-11-05');
  assert.equal(calls[2].headers['X-Store-Code'], 'main_website_store');
  assert.equal(calls[2].credentials, 'omit');
  assert.ok(!calls[2].headers.Authorization);
  assert.ok(!calls[2].headers['X-Customer-Group']);
});

test('rejects mutations before sending a request and refuses missing store context', async (t) => {
  const fetchMock = t.mock.method(global, 'fetch');
  const client = createShopperMcp(config, new AbortController().signal);
  await assert.rejects(client.call('add_to_cart', {}), /not allowed/);
  assert.equal(fetchMock.mock.callCount(), 0);
  assert.throws(() => createShopperMcp({ ...config, headers: {} }, new AbortController().signal), /missing Magento-Environment-Id/);
});

test('independent storefront clients retain their native website, store and view headers', async (t) => {
  const calls = [];
  t.mock.method(global, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({ body, headers: { ...options.headers } });
    if (body.method === 'initialize') {
      return jsonResponse(body.id, { protocolVersion: '2024-11-05' });
    }
    if (body.method === 'notifications/initialized') return new Response(null, { status: 202 });
    return jsonResponse(body.id, { structuredContent: { items: [] } });
  });
  const parts = createShopperMcp(config);
  const courses = createShopperMcp({
    ...config,
    headers: {
      cs: {
        ...config.headers.cs,
        'Magento-Website-Code': 'edu',
        'Magento-Store-Code': 'edu_store',
        'Magento-Store-View-Code': 'edu_en',
      },
    },
  });
  await courses.call('product_search', { phrase: 'accounting' });
  await parts.call('product_search', { phrase: 'motor' });
  const tools = calls.filter(({ body }) => body.method === 'tools/call');
  assert.deepEqual(tools.map(({ headers }) => [
    headers['X-Website-Code'], headers['X-Store-Code'], headers['X-Store-View-Code'],
  ]), [['edu', 'edu_store', 'edu_en'], ['base', 'main_website_store', 'default']]);
  assert.ok(tools.every(({ headers }) => !headers.Authorization && !headers['X-Api-Key']));
});

test('surfaces HTTP failures, retries initialization, and surfaces tool errors', async (t) => {
  let attempts = 0;
  t.mock.method(global, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    if (body.method === 'initialize') {
      attempts += 1;
      if (attempts === 1) return new Response(null, { status: 503 });
      return jsonResponse(body.id, { protocolVersion: '2024-11-05' });
    }
    if (body.method === 'notifications/initialized') return new Response(null, { status: 202 });
    return jsonResponse(body.id, { isError: true, content: [{ type: 'text', text: 'Catalog unavailable' }] });
  });
  const client = createShopperMcp(config, new AbortController().signal);
  await assert.rejects(client.call('product_search', {}), /HTTP 503/);
  await assert.rejects(client.call('product_search', {}), /Catalog unavailable/);
  assert.equal(attempts, 2);
});

test('rejects truncated streams rather than treating missing products as success', async (t) => {
  t.mock.method(global, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    if (body.method === 'initialize') return jsonResponse(body.id, { protocolVersion: '2024-11-05' });
    if (body.method === 'notifications/initialized') return new Response(null, { status: 202 });
    return new Response('event: message\ndata: {"id":3', {
      headers: { 'Content-Type': 'text/event-stream' },
    });
  });
  const client = createShopperMcp(config, new AbortController().signal);
  await assert.rejects(client.call('product_search', {}), /without a complete response/);
});

test('normalizes search/detail shapes and never invents missing prices', () => {
  const product = { sku: 'A', name: 'Motor', price: { final: { amount: { value: 0, currency: 'USD' } } } };
  assert.deepEqual(getDiscoveryProducts({ items: [{ productView: product }] }), [product]);
  assert.deepEqual(getDiscoveryProducts({ products: [product] }), [product]);
  assert.deepEqual(getDiscoveryProducts({ items: [] }), []);
  assert.throws(() => getDiscoveryProducts({}), /valid products/);
  assert.throws(() => getDiscoveryProducts({ items: [{}] }), /valid products/);
  assert.equal(formatDiscoveryPrice(product), '$0.00');
  assert.equal(formatDiscoveryPrice({}), 'Price unavailable');
  assert.equal(formatDiscoveryPrice({ price: { final: { amount: { value: null, currency: 'USD' } } } }), 'Price unavailable');
});
