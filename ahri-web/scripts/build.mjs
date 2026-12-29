import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const publicDir = join(root, 'public');
const dist = join(root, 'dist');
const required = ['index.html', 'styles.css', 'app.js', 'config.js', 'manifest.webmanifest'];

for (const file of required) {
  const text = await readFile(join(publicDir, file), 'utf8');
  if (/SEA_LION_API_KEY|LANGSEARCH_API_KEY|Bearer\s+[A-Za-z0-9_-]{16,}/.test(text)) {
    throw new Error(`Posible secreto en public/${file}`);
  }
}

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(publicDir, dist, { recursive: true });
console.log(`Ahri Web construida en ${dist}`);
