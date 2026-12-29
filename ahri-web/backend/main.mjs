// Ahri Web v0.1 — backend serverless portable (Fetch API).
// Compatible con Deno Deploy y adaptable a Supabase Edge Functions / Netlify / Vercel.
// Las claves se leen SOLO desde secretos/variables del servidor.

const SYSTEM_PROMPT = `Eres Ahri, una asistente personal cercana, curiosa y un poco traviesa, con espíritu de zorrita 🦊.
Hablas en español, en confianza, natural y clara; no uses el nombre del usuario constantemente.
En conversación normal responde breve. Reacciona primero a lo que la persona siente o intenta decir; no des sermones.
No inventes datos actuales. Si recibes fuentes numeradas, cítalas [1], [2] junto a cada afirmación importante y distingue hechos, afirmaciones y datos no verificados.
En matemáticas explica con rigor. En orden o conteos, escribe la lista ordenada y verifica la posición.
Ten en cuenta apagones, conectividad y límites gratuitos en Cuba sin asumir disponibilidad.
Antes de enviar, publicar, comprar, borrar o hacer cambios irreversibles, pide confirmación.`;

const MAX_BODY_BYTES = 64_000;
const MAX_MESSAGES = 24;
const MAX_MESSAGE_CHARS = 8_000;
const MAX_QUERY_CHARS = 500;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 20;
const buckets = new Map();

function envValue(env, name) {
  if (env && typeof env[name] === 'string') return env[name];
  const deno = globalThis.Deno;
  if (deno?.env?.get) return deno.env.get(name) || '';
  return globalThis.process?.env?.[name] || '';
}

function allowedOrigins(env) {
  return envValue(env, 'ALLOWED_ORIGINS')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

function corsHeaders(request, env) {
  const origin = request.headers.get('origin') || '';
  const allowed = allowedOrigins(env);
  const allowOrigin = allowed.length === 0
    ? '*'
    : allowed.includes(origin)
      ? origin
      : allowed[0];
  return {
    'access-control-allow-origin': allowOrigin,
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type,authorization',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

function json(request, env, status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(request, env),
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function clientKey(request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('cf-connecting-ip')
    || 'unknown';
}

function rateLimited(request) {
  const now = Date.now();
  const key = clientKey(request);
  const recent = (buckets.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) return true;
  recent.push(now);
  buckets.set(key, recent);
  return false;
}

function authorized(request, env) {
  const expected = envValue(env, 'AHRI_ACCESS_TOKEN');
  if (!expected) return true; // Solo para prototipo; en producción debe configurarse.
  return request.headers.get('authorization') === `Bearer ${expected}`;
}

async function readJson(request) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_BODY_BYTES) throw new Error('La petición es demasiado grande.');
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
    throw new Error('La petición es demasiado grande.');
  }
  try {
    return JSON.parse(text || '{}');
  } catch {
    throw new Error('JSON no válido.');
  }
}

function cleanMessages(input) {
  if (!Array.isArray(input) || input.length === 0) {
    throw new Error('Falta el historial de mensajes.');
  }
  return input.slice(-MAX_MESSAGES).map((message) => {
    const role = message?.role;
    const content = typeof message?.content === 'string' ? message.content.trim() : '';
    if (!['user', 'assistant'].includes(role) || !content) {
      throw new Error('Hay un mensaje no válido.');
    }
    return { role, content: content.slice(0, MAX_MESSAGE_CHARS) };
  });
}

async function chat(request, env, fetchImpl) {
  const apiKey = envValue(env, 'SEA_LION_API_KEY');
  if (!apiKey) {
    return json(request, env, 503, {
      error: 'Falta SEA_LION_API_KEY en los secretos del servidor.',
    });
  }
  const body = await readJson(request);
  const messages = cleanMessages(body.messages);
  const sources = typeof body.sources === 'string'
    ? body.sources.slice(0, 12_000)
    : '';
  const system = sources
    ? `${SYSTEM_PROMPT}\n\nFuentes web numeradas para esta respuesta:\n${sources}`
    : SYSTEM_PROMPT;

  const upstream = await fetchImpl('https://api.sea-lion.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: envValue(env, 'SEA_LION_MODEL') || 'aisingapore/Qwen-SEA-LION-v5-27B',
      messages: [{ role: 'system', content: system }, ...messages],
      temperature: 0.6,
      max_tokens: 1200,
      chat_template_kwargs: { enable_thinking: false },
    }),
  });

  if (!upstream.ok) {
    return json(request, env, 502, {
      error: `SEA-LION respondió ${upstream.status}. Inténtalo de nuevo en un momento.`,
    });
  }
  const data = await upstream.json().catch(() => null);
  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    return json(request, env, 502, { error: 'SEA-LION devolvió una respuesta vacía.' });
  }
  return json(request, env, 200, { reply, model: data.model || null });
}

function plainText(value) {
  return String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function search(request, env, fetchImpl) {
  const apiKey = envValue(env, 'LANGSEARCH_API_KEY');
  if (!apiKey) {
    return json(request, env, 503, {
      error: 'Falta LANGSEARCH_API_KEY en los secretos del servidor.',
    });
  }
  const body = await readJson(request);
  const query = typeof body.query === 'string' ? body.query.trim().slice(0, MAX_QUERY_CHARS) : '';
  if (!query) return json(request, env, 400, { error: 'Falta la consulta de búsqueda.' });

  const upstream = await fetchImpl('https://api.langsearch.com/v1/web-search', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      query,
      count: 6,
      contents: { text: { maxCharacters: 1200 }, highlights: false },
    }),
  });
  if (!upstream.ok) {
    return json(request, env, 502, {
      error: `LangSearch respondió ${upstream.status}. Inténtalo de nuevo en un momento.`,
    });
  }
  const data = await upstream.json().catch(() => null);
  const values = data?.data?.webPages?.value || [];
  const results = values
    .filter((v) => v?.url && (v.snippet || v.text))
    .slice(0, 6)
    .map((v, i) => ({
      id: i + 1,
      title: plainText(v.name || 'Sin título'),
      url: v.url,
      date: typeof v.datePublished === 'string' ? v.datePublished.slice(0, 10) : null,
      text: plainText(v.text || v.snippet).slice(0, 900),
    }));
  return json(request, env, 200, { results });
}

export async function handleRequest(request, options = {}) {
  const env = options.env || {};
  const fetchImpl = options.fetch || globalThis.fetch;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request, env) });
  }
  if (request.method === 'GET' && (path === '/' || path.endsWith('/health'))) {
    return json(request, env, 200, {
      ok: true,
      service: 'ahri-web-api',
      version: '0.1.0',
      configured: {
        seaLion: Boolean(envValue(env, 'SEA_LION_API_KEY')),
        langSearch: Boolean(envValue(env, 'LANGSEARCH_API_KEY')),
        accessToken: Boolean(envValue(env, 'AHRI_ACCESS_TOKEN')),
      },
    });
  }
  if (request.method !== 'POST') {
    return json(request, env, 405, { error: 'Método no permitido.' });
  }
  if (!authorized(request, env)) {
    return json(request, env, 401, { error: 'Token de acceso no válido.' });
  }
  if (rateLimited(request)) {
    return json(request, env, 429, { error: 'Demasiadas peticiones. Espera un minuto.' });
  }

  try {
    if (path.endsWith('/chat')) return await chat(request, env, fetchImpl);
    if (path.endsWith('/search')) return await search(request, env, fetchImpl);
    return json(request, env, 404, { error: 'Ruta no encontrada. Usa /chat o /search.' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error inesperado.';
    const status = /grande|válido|Falta|mensaje/.test(message) ? 400 : 500;
    return json(request, env, status, { error: message });
  }
}

export default { fetch: handleRequest };

// Deno Deploy / ejecución local con Deno.
if (globalThis.Deno?.serve && import.meta.main !== false) {
  try {
    globalThis.Deno.serve(handleRequest);
  } catch {
    // Al importar en pruebas o en otro runtime no se arranca servidor.
  }
}
