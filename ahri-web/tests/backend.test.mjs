import assert from 'node:assert/strict';
import test from 'node:test';
import { handleRequest } from '../backend/main.mjs';

const env = {
  SEA_LION_API_KEY: 'test-sea-lion',
  LANGSEARCH_API_KEY: 'test-langsearch',
  AHRI_ACCESS_TOKEN: 'test-access',
  ALLOWED_ORIGINS: 'https://example.github.io',
};

function request(path, body, headers = {}) {
  return new Request(`https://api.example${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer test-access',
      origin: 'https://example.github.io',
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

test('health no expone secretos', async () => {
  const response = await handleRequest(new Request('https://api.example/health'), { env });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.configured.seaLion, true);
  assert.equal(JSON.stringify(data).includes('test-sea-lion'), false);
});

test('chat usa SEA-LION con thinking desactivado', async () => {
  let sent;
  const fetchMock = async (url, options) => {
    sent = { url, options, body: JSON.parse(options.body) };
    return Response.json({ model: 'test-model', choices: [{ message: { content: 'Hola 🦊' } }] });
  };
  const response = await handleRequest(
    request('/chat', { messages: [{ role: 'user', content: 'Hola' }] }),
    { env, fetch: fetchMock },
  );
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.reply, 'Hola 🦊');
  assert.equal(sent.url, 'https://api.sea-lion.ai/v1/chat/completions');
  assert.equal(sent.body.model, 'aisingapore/Qwen-SEA-LION-v5-27B');
  assert.equal(sent.body.chat_template_kwargs.enable_thinking, false);
  assert.equal(sent.options.headers.authorization, 'Bearer test-sea-lion');
});

test('search numera y limpia fuentes LangSearch', async () => {
  const fetchMock = async () => Response.json({
    data: { webPages: { value: [
      { name: '<b>Fuente</b>', url: 'https://example.com', snippet: 'Texto <i>útil</i>', datePublished: '2026-12-28T00:00:00Z' },
    ] } },
  });
  const response = await handleRequest(request('/search', { query: 'Ahri' }), { env, fetch: fetchMock });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(data.results[0], {
    id: 1,
    title: 'Fuente',
    url: 'https://example.com',
    date: '2026-12-28',
    text: 'Texto útil',
  });
});

test('rechaza token incorrecto y mensajes inválidos', async () => {
  const unauthorized = await handleRequest(
    request('/chat', { messages: [{ role: 'user', content: 'Hola' }] }, { authorization: 'Bearer mal' }),
    { env },
  );
  assert.equal(unauthorized.status, 401);

  const invalid = await handleRequest(request('/chat', { messages: [] }), { env });
  assert.equal(invalid.status, 400);
});

test('CORS respeta origen permitido', async () => {
  const response = await handleRequest(new Request('https://api.example/chat', {
    method: 'OPTIONS',
    headers: { origin: 'https://example.github.io' },
  }), { env });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://example.github.io');
});
