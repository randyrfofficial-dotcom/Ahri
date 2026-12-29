import { createServer } from 'node:http';
import { handleRequest } from './main.mjs';

const port = Number(process.env.PORT || 10000);

export async function nodeHandler(request, response) {
  const host = request.headers.host || 'localhost';
  const url = `https://${host}${request.url || '/'}`;
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  const webRequest = new Request(url, {
    method: request.method,
    headers: request.headers,
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : body,
  });
  const webResponse = await handleRequest(webRequest, { env: process.env });
  response.writeHead(webResponse.status, Object.fromEntries(webResponse.headers));
  response.end(Buffer.from(await webResponse.arrayBuffer()));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  createServer((request, response) => {
    nodeHandler(request, response).catch((error) => {
      console.error(error);
      response.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify({ error: 'Error interno del servidor.' }));
    });
  }).listen(port, '0.0.0.0', () => {
    console.log(`Ahri API escuchando en ${port}`);
  });
}
