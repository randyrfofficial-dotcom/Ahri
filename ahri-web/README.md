# Ahri Web v0.1

Primera versión web+nube de Ahri, construida localmente y **todavía no publicada**.
Funciona en modo demo sin claves y puede conectarse a un backend serverless que
guarda las claves de SEA-LION y LangSearch solo como secretos del servidor.

## Qué incluye

- Interfaz en español, responsive para Honor 90 Lite y escritorio.
- Chat con historial local de prototipo.
- Búsqueda web opcional con fuentes numeradas cuando el backend está conectado.
- Paneles locales de tareas, memoria, documentos y código con vista previa HTML.
- Ajustes para endpoint backend y token personal opcional.
- Modo demo sin claves.
- Backend portable con `GET /health`, `POST /chat` y `POST /search`.
- Adaptador Node para Render y adaptador de diseño para Supabase Edge Functions.
- Workflow de ejemplo para GitHub Pages en `deploy/github-pages.yml`.

Lo reutilizado del frontend Android: personalidad en español, modelo
`aisingapore/Qwen-SEA-LION-v5-27B`, razonamiento desactivado, formato de
LangSearch con 6 resultados y fuentes numeradas, y la idea de paneles de
tareas/memoria/documentos/código. No se reutilizó Tauri ni el almacenamiento de
claves en el teléfono: en web eso expondría los secretos.

## Arquitectura recomendada

```text
Navegador de Randy
  └─ GitHub Pages (frontend estático público, sin secretos)
       └─ Render Free (backend Node, secretos server-side)
            ├─ SEA-LION (cerebro)
            └─ LangSearch (búsqueda)
```

### Por qué esta ruta

Investigación con fuentes oficiales realizada el 2026-12-28:

| Ruta | Cuba | Gratis / tarjeta | Cuota agotada | Veredicto |
|---|---|---|---|---|
| GitHub Pages | GitHub declara disponibilidad general en Cuba, salvo personas/entidades restringidas | Free en repo público; sin cargos por exceso documentados | Puede limitar o dejar de servir | **Frontend recomendado**, solo uso personal/no comercial |
| Render | No confirmado expresamente por Render | Web service Free sin tarjeta según Render; no añadir método de pago | Suspensión hasta el mes siguiente si no hay pago | **Backend recomendado condicionado** a registro legítimo desde Cuba |
| Vercel Hobby | No confirmado | Hobby sin compra de exceso; tarjeta al registrarse no garantizada | Esperar unos 30 días | Respaldo solo tras confirmación escrita |
| Supabase | Términos exigen no residir ni acceder desde país con sanciones integrales | Free con restricciones/pausa | Gracia y restricciones/402 | **Descartado para acceso desde Cuba** |
| Netlify | Términos prohíben acceso desde país embargado por EE. UU. | Free sin tarjeta | Pausa proyectos | **Descartado** |
| Deno Deploy | No confirmado | Límites completos Free exigen verificar con tarjeta | Pausa | **Descartado**: cierre anunciado hacia abril de 2027 |
| HF Spaces | No confirmado; cumplir sanciones | Static gratis; Gradio/Docker CPU exige plan pago; ZeroGPU 5 min/día | Espera reset | Solo demo/frontend sin secretos |

Fuentes oficiales principales:

- GitHub y Cuba: https://github.com/github/docs/blob/main/content/site-policy/other-site-policies/github-and-trade-controls.md
- GitHub Pages: https://docs.github.com/en/enterprise-cloud@latest/pages/getting-started-with-github-pages/what-is-github-pages
- Límites Pages: https://docs.github.com/api/article?pathname=/en/pages/getting-started-with-github-pages/github-pages-limits
- Render Free: https://render.com/docs/free
- Variables Render: https://render.com/docs/configure-environment-variables
- Vercel Hobby: https://vercel.com/docs/plans/hobby
- Términos Vercel: https://vercel.com/legal/terms
- Términos Supabase: https://supabase.com/terms
- Precios Supabase: https://supabase.com/pricing
- Netlify Free: https://www.netlify.com/pricing/
- Acuerdo Netlify: https://www.netlify.com/pdf/self-serve-subscription-agreement.pdf
- Deno Deploy: https://deno.com/deploy/pricing y https://deno.com/blog/cloudflare
- HF Spaces: https://huggingface.co/docs/hub/spaces-overview

Importante: que OFAC autorice ciertos servicios de comunicaciones/web hosting
no obliga a un proveedor a aceptar la cuenta. Si Render bloquea Cuba, pide
tarjeta o impone una condición incompatible, hay que detenerse. No usar VPN,
ubicación falsa, identidad ajena ni método de pago de otro país.

## Seguridad

- `SEA_LION_API_KEY` y `LANGSEARCH_API_KEY` van solo en secretos del backend.
- Nunca pegarlas en chat, GitHub, `public/config.js` ni en el navegador.
- Configurar `AHRI_ACCESS_TOKEN` con un valor largo creado por Randy para que
  terceros no consuman sus cuotas. Ese token se escribe en Ajustes de la web y
  se guarda solo en `sessionStorage` del navegador.
- Configurar `ALLOWED_ORIGINS` con el origen exacto de GitHub Pages.
- El backend valida método, token, tamaño, mensajes y consulta; limita a
  20 peticiones/minuto por IP en memoria del proceso. Es una protección básica,
  no sustituye autenticación completa ni rate limiting distribuido.
- GitHub Pages es público: no guardar documentos privados ni memoria sensible
  en el frontend. Los paneles v0.1 usan `localStorage` del navegador.

## Probar localmente

Requiere Node 20 o superior. No hay dependencias que instalar.

```bash
cd ahri-web
npm test
npm run build
npm run dev
```

Abrir:

```text
http://localhost:4173
```

Sin endpoint configurado, la web entra en modo demo.

## Publicación paso a paso (cuando Randy lo autorice)

### 1. Subir la carpeta al repo

La carpeta debe quedar en el repo público `randyrfofficial-dotcom/Ahri` como:

```text
ahri-web/
```

No subir `.env` ni claves. El `.gitignore` ya excluye `.env`, `dist/` y
`node_modules/`.

### 2. Crear el backend en Render

1. Entrar en Render con GitHub.
2. Si pide tarjeta, país falso o bloquea Cuba: **detenerse**.
3. Crear un **Web Service** desde el repo `Ahri`.
4. Usar estos valores listos para copiar:

```text
Root Directory: ahri-web
Runtime: Node
Plan: Free
Build Command: npm test
Start Command: node backend/render-server.mjs
Health Check Path: /health
```

5. No añadir método de pago.
6. En Environment, crear estos secretos escribiendo los valores directamente
   en Render, nunca en chat ni GitHub:

```text
SEA_LION_API_KEY
LANGSEARCH_API_KEY
AHRI_ACCESS_TOKEN
ALLOWED_ORIGINS
SEA_LION_MODEL
```

Valores no secretos:

```text
ALLOWED_ORIGINS=https://randyrfofficial-dotcom.github.io
SEA_LION_MODEL=aisingapore/Qwen-SEA-LION-v5-27B
```

`AHRI_ACCESS_TOKEN` debe ser una frase/clave larga inventada por Randy solo
para Ahri Web. No reutilizar la contraseña de Google/GitHub.

7. Cuando Render termine, copiar la URL del servicio, por ejemplo:

```text
https://ahri-api.onrender.com
```

8. Comprobar en el navegador:

```text
https://ahri-api.onrender.com/health
```

Debe responder `ok: true` y mostrar si los secretos están configurados, sin
mostrar sus valores.

Limitaciones Render Free: duerme tras 15 minutos sin tráfico, despierta en
aproximadamente un minuto, 0,1 CPU, 512 MB RAM, 750 horas/mes y 5 GB de ancho
de banda saliente/mes en Hobby según la documentación revisada. Sin método de
pago, al agotar cuota suspende servicios en vez de facturar.

### 3. Publicar el frontend en GitHub Pages

1. En GitHub, crear el archivo:

```text
.github/workflows/ahri-web-pages.yml
```

2. Pegar el contenido de:

```text
ahri-web/deploy/github-pages.yml
```

3. En el repo, ir a **Settings → Pages** y elegir **GitHub Actions** como
   fuente si GitHub lo pide.
4. Ejecutar el workflow **Ahri Web** o hacer un push que toque `ahri-web/**`.
5. La web quedará en una URL parecida a:

```text
https://randyrfofficial-dotcom.github.io/Ahri/
```

GitHub Pages Free exige repo público y uso personal/no comercial. No usarlo
como SaaS, tienda ni para recoger contraseñas/tarjetas.

### 4. Conectar web y backend

1. Abrir Ahri Web.
2. Ir a **Ajustes**.
3. Pegar la URL de Render en **Endpoint del backend**.
4. Escribir el mismo `AHRI_ACCESS_TOKEN` creado en Render.
5. Pulsar **Guardar** y **Probar conexión**.
6. Volver al chat y enviar un mensaje. Activar **Buscar web** solo cuando se
   necesiten fuentes actuales, para cuidar la cuota gratuita de LangSearch.

## Supabase: diseño futuro, no conectar ahora

Supabase sigue en pausa por decisión de Randy y, además, sus términos actuales
son incompatibles con residencia/acceso desde Cuba según la investigación.
El adaptador `supabase/functions/ahri/index.ts` queda solo como referencia
técnica. No desplegarlo ni conectar proyectos de Randy sin autorización
expresa y una revalidación legal/de términos.

Cuando exista una base de datos legítima y gratuita, el diseño futuro es:

- Auth personal de Randy.
- Tablas `conversations`, `messages`, `memories`, `tasks`, `documents`,
  `code_projects` y `reminders`, todas con `user_id`.
- Row Level Security o autorización equivalente por usuario.
- Backend como único lugar con claves de proveedores.
- Sincronización entre web, APK y futuros canales.

## Limitaciones v0.1

- No está publicada.
- Historial, tareas, memoria, documentos y código viven en el navegador.
- No hay cuenta de usuario real; solo token personal opcional.
- No hay memoria sincronizada, segundo plano, recordatorios reales, conectores,
  PDF/Word/Excel, ejecución Python/Git ni voz.
- Render puede tardar en despertar y su acceso desde Cuba no está confirmado
  por el proveedor.
- SEA-LION gratuito es para pruebas de concepto y tiene límites; LangSearch
  también tiene cuota gratuita. Si se agotan, el backend devuelve error claro.

## Siguiente decisión de Randy

Autorizar o no la prueba de registro en Render desde Cuba, sin tarjeta y sin
evasión, para publicar el backend. Si Render lo bloquea, la alternativa es
pedir confirmación escrita a Vercel o buscar otro proveedor que declare
disponibilidad legítima en Cuba.
