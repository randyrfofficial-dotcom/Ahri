const $ = (selector) => document.querySelector(selector);
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(`ahri-web:${key}`)) ?? fallback; }
    catch { return fallback; }
  },
  set(key, value) { localStorage.setItem(`ahri-web:${key}`, JSON.stringify(value)); },
};

const titles = {
  chat: ['Chat', 'Habla con Ahri desde el navegador.'],
  tasks: ['Tareas', 'Trabajos y seguimiento.'],
  memory: ['Memoria', 'Lo que Ahri recuerda.'],
  docs: ['Documentos', 'Notas y archivos de trabajo.'],
  code: ['Código', 'Proyectos y vista previa.'],
  settings: ['Ajustes', 'Conexión con la nube.'],
};

let messages = store.get('messages', [
  { role: 'assistant', content: 'Hola 🦊 Soy Ahri. Esta es mi primera web: por ahora estoy en modo demo hasta conectar el servidor en la nube.' },
]);
let tasks = store.get('tasks', [
  { id: crypto.randomUUID(), text: 'Probar el APK de Ahri', done: false },
  { id: crypto.randomUUID(), text: 'Publicar Ahri Web', done: false },
]);
let memories = store.get('memories', [
  { id: crypto.randomUUID(), text: 'Todo debe funcionar en la nube, con rutas gratuitas y sin tarjeta.' },
]);
let docs = store.get('docs', [
  { id: crypto.randomUUID(), title: 'Primera nota', content: 'Aquí vivirá el trabajo de Ahri.' },
]);
let selectedDoc = docs[0]?.id || null;

function settings() {
  return {
    endpoint: ($('#endpointInput').value || window.AHRI_CONFIG?.endpoint || '').trim().replace(/\/+$/, ''),
    token: sessionStorage.getItem('ahri-web:token') || '',
  };
}

function updateMode() {
  $('#modeLabel').textContent = settings().endpoint ? 'Conectada a la nube' : 'Modo demo';
}

function renderMessages() {
  const box = $('#messages');
  box.replaceChildren(...messages.map((message) => {
    const el = document.createElement('article');
    el.className = `message ${message.role}${message.error ? ' error' : ''}`;
    el.textContent = message.content;
    return el;
  }));
  box.scrollTop = box.scrollHeight;
  store.set('messages', messages.slice(-80));
}

function demoReply(text, searched) {
  const lower = text.toLowerCase();
  if (lower.includes('hola')) return 'Hola 🦊 Estoy en modo demo, pero ya tengo casa en la web. Cuando conectes el backend, responderé con SEA-LION y podré buscar con LangSearch.';
  if (searched) return 'En modo demo no puedo buscar de verdad todavía. Al conectar el backend, usaré LangSearch y citaré las fuentes [1], [2]…';
  if (lower.includes('tarea')) return 'Puedo ayudarte a organizarla. Déjala también en la pestaña Tareas; en la versión en la nube podré seguirla en segundo plano y avisarte.';
  return 'Te escucho 🦊 Esto es una respuesta demo sin claves. La interfaz ya guarda el historial en este navegador; el cerebro real se conecta desde Ajustes cuando publiques el backend.';
}

async function api(path, body) {
  const { endpoint, token } = settings();
  const response = await fetch(`${endpoint}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `El servidor respondió ${response.status}.`);
  return data;
}

function renderSources(results) {
  const box = $('#sources');
  if (!results?.length) { box.hidden = true; box.replaceChildren(); return; }
  const title = document.createElement('strong');
  title.textContent = 'Fuentes';
  const list = document.createElement('ol');
  for (const result of results) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = result.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = result.title;
    item.append(link, document.createTextNode(result.date ? ` · ${result.date}` : ''));
    list.append(item);
  }
  box.replaceChildren(title, list);
  box.hidden = false;
}

async function sendChat(event) {
  event.preventDefault();
  const input = $('#chatInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  messages.push({ role: 'user', content: text });
  renderMessages();
  $('#sendButton').disabled = true;
  $('#sendButton').textContent = 'Pensando…';
  try {
    const searched = $('#useSearch').checked;
    if (!settings().endpoint) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      renderSources([]);
      messages.push({ role: 'assistant', content: demoReply(text, searched) });
    } else {
      let sources = '';
      if (searched) {
        const found = await api('/search', { query: text });
        renderSources(found.results);
        sources = found.results.map((r) => `[${r.id}] ${r.title} (${r.url})${r.date ? `, ${r.date}` : ''}: ${r.text}`).join('\n');
      } else {
        renderSources([]);
      }
      const data = await api('/chat', {
        messages: messages.filter((m) => !m.error).slice(-24),
        sources,
      });
      messages.push({ role: 'assistant', content: data.reply });
    }
  } catch (error) {
    messages.push({ role: 'assistant', error: true, content: `No pude responder: ${error.message}` });
  } finally {
    $('#sendButton').disabled = false;
    $('#sendButton').textContent = 'Enviar';
    renderMessages();
    input.focus();
  }
}

function renderList(selector, items, renderItem) {
  const list = $(selector);
  list.replaceChildren(...items.map(renderItem));
}

function renderTasks() {
  renderList('#taskList', tasks, (task) => {
    const li = document.createElement('li');
    li.className = task.done ? 'done' : '';
    const label = document.createElement('span');
    label.textContent = task.text;
    const actions = document.createElement('span');
    const toggle = document.createElement('button');
    toggle.textContent = task.done ? 'Reabrir' : 'Completar';
    toggle.onclick = () => { task.done = !task.done; store.set('tasks', tasks); renderTasks(); };
    const remove = document.createElement('button');
    remove.textContent = 'Borrar';
    remove.onclick = () => { tasks = tasks.filter((t) => t.id !== task.id); store.set('tasks', tasks); renderTasks(); };
    actions.append(toggle, remove);
    li.append(label, actions);
    return li;
  });
}

function renderMemories() {
  renderList('#memoryList', memories, (memory) => {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = memory.text;
    const remove = document.createElement('button');
    remove.textContent = 'Olvidar';
    remove.onclick = () => { memories = memories.filter((m) => m.id !== memory.id); store.set('memories', memories); renderMemories(); };
    li.append(label, remove);
    return li;
  });
}

function currentDoc() { return docs.find((doc) => doc.id === selectedDoc); }

function renderDocs() {
  renderList('#docList', docs, (doc) => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.textContent = doc.title || 'Sin título';
    button.onclick = () => { selectedDoc = doc.id; renderDocs(); };
    li.append(button);
    return li;
  });
  const doc = currentDoc();
  $('#docTitle').value = doc?.title || '';
  $('#docContent').value = doc?.content || '';
}

function switchView(view) {
  document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === view));
  document.querySelectorAll('.view').forEach((section) => section.classList.toggle('active', section.id === `view-${view}`));
  $('#viewTitle').textContent = titles[view][0];
  $('#viewSubtitle').textContent = titles[view][1];
}

document.querySelectorAll('.nav-item').forEach((item) => {
  item.addEventListener('click', () => switchView(item.dataset.view));
});
$('#chatForm').addEventListener('submit', sendChat);
$('#chatInput').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    $('#chatForm').requestSubmit();
  }
});
$('#newChat').addEventListener('click', () => {
  messages = [{ role: 'assistant', content: 'Chat nuevo 🦊 ¿Qué hacemos?' }];
  renderSources([]);
  renderMessages();
  switchView('chat');
});
$('#taskForm').addEventListener('submit', (event) => {
  event.preventDefault();
  tasks.unshift({ id: crypto.randomUUID(), text: $('#taskInput').value.trim(), done: false });
  $('#taskInput').value = '';
  store.set('tasks', tasks);
  renderTasks();
});
$('#memoryForm').addEventListener('submit', (event) => {
  event.preventDefault();
  memories.unshift({ id: crypto.randomUUID(), text: $('#memoryInput').value.trim() });
  $('#memoryInput').value = '';
  store.set('memories', memories);
  renderMemories();
});
$('#newDoc').addEventListener('click', () => {
  const doc = { id: crypto.randomUUID(), title: 'Documento nuevo', content: '' };
  docs.unshift(doc);
  selectedDoc = doc.id;
  store.set('docs', docs);
  renderDocs();
});
$('#saveDoc').addEventListener('click', () => {
  const doc = currentDoc();
  if (!doc) return;
  doc.title = $('#docTitle').value.trim() || 'Sin título';
  doc.content = $('#docContent').value;
  store.set('docs', docs);
  renderDocs();
});
$('#deleteDoc').addEventListener('click', () => {
  docs = docs.filter((doc) => doc.id !== selectedDoc);
  selectedDoc = docs[0]?.id || null;
  store.set('docs', docs);
  renderDocs();
});

const defaultCode = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><title>Ahri</title></head>
<body style="font-family:system-ui;padding:2rem">
  <h1>Hola desde Ahri 🦊</h1>
  <p>Edita este HTML y pulsa Vista previa.</p>
</body>
</html>`;
$('#codeInput').value = store.get('code', defaultCode);
function previewCode() {
  const code = $('#codeInput').value;
  store.set('code', code);
  $('#codePreview').srcdoc = code;
}
$('#runCode').addEventListener('click', previewCode);

$('#endpointInput').value = localStorage.getItem('ahri-web:endpoint') || window.AHRI_CONFIG?.endpoint || '';
$('#tokenInput').value = sessionStorage.getItem('ahri-web:token') || '';
$('#saveSettings').addEventListener('click', () => {
  localStorage.setItem('ahri-web:endpoint', $('#endpointInput').value.trim().replace(/\/+$/, ''));
  sessionStorage.setItem('ahri-web:token', $('#tokenInput').value.trim());
  $('#settingsStatus').textContent = settings().endpoint ? 'Guardado. Ahri usará el backend en la nube.' : 'Guardado. Ahri sigue en modo demo.';
  updateMode();
});
$('#testSettings').addEventListener('click', async () => {
  const { endpoint } = settings();
  if (!endpoint) { $('#settingsStatus').textContent = 'Primero escribe el endpoint del backend.'; return; }
  $('#settingsStatus').textContent = 'Probando…';
  try {
    const response = await fetch(`${endpoint}/health`);
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(`respuesta ${response.status}`);
    $('#settingsStatus').textContent = `Conexión correcta. SEA-LION: ${data.configured?.seaLion ? 'configurado' : 'falta secreto'} · LangSearch: ${data.configured?.langSearch ? 'configurado' : 'falta secreto'}.`;
  } catch (error) {
    $('#settingsStatus').textContent = `No pude conectar: ${error.message}`;
  }
});

renderMessages();
renderTasks();
renderMemories();
renderDocs();
previewCode();
updateMode();
