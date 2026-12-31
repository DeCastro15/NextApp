// Arquivos do próprio site: rede primeiro (sempre a versão publicada mais nova) e
// cache só como reserva offline. Por isso não é mais preciso trocar a versão a cada deploy;
// mude CACHE apenas se a lista ASSETS mudar.
const CACHE = 'next-v30';
const ASSETS = [
  './',
  './index.html',
  './next.html',
  './reset-password.html',
  './politica.html',
  './next.css',
  './login.js',
  './login-mobile.js',
  './reset-password.js',
  './sw-register.js',
  './js/celulas-dados.js',
  './js/cadastro-etapas.js',
  './js/privacidade.js',
  './js/notificacoes.js',
  './js/jovens.js',
  './js/minha-celula.js',
  './js/loja-agenda.js',
  './js/olhinho.js',
  './js/contas.js',
  './js/nucleo.js',
  './js/celulas.js',
  './js/conteudo.js',
  './js/mensagens.js',
  './js/perfil-admin.js',
  './js/avisos.js',
  './js/escalas.js',
  './js/biblerats.js',
  './js/jornada.js',
  './js/eventos.js',
  './js/servos.js',
  './js/dashboard.js',
  './js/coordenacoes.js',
  './js/fichas.js',
  './js/relatorios.js',
  './js/grupo-semana.js',
  './js/main.js',
  './supabase-config.js',
  './splash.css',
  './manifest.json',
  './assets/next-logo.svg',
  'https://fonts.googleapis.com/css2?family=Syne:wght@700;800;900&family=DM+Sans:wght@400;500;700&display=swap',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js',
  'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.url.includes('supabase.co')) return;
  const url = new URL(req.url);

  // Site: rede primeiro, guarda a cópia nova e usa o cache só se estiver offline.
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }))
    );
    return;
  }

  // Bibliotecas e fontes externas (versões fixas): cache primeiro.
  event.respondWith(caches.match(req).then(cached => cached || fetch(req)));
});

// Notificações (Web Push): enviadas pela Edge Function "nx-push".
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data?.text() }; }
  event.waitUntil(self.registration.showNotification(data.title || 'Next', {
    body: data.body || '',
    icon: './assets/next-logo.svg',
    tag: data.tag || undefined,
    data: { url: data.url || './next.html' },
  }));
});

// Toque na notificação: volta para o app aberto ou abre um novo.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './next.html', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.registration.scope));
    if (open) return open.focus();
    return self.clients.openWindow(target);
  }));
});
