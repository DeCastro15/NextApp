/**
 * Next Youth App — Supabase Configuration
 *
 * COMO CONFIGURAR O SUPABASE:
 * 1. Acesse https://supabase.com e crie um novo projeto
 * 2. Em Settings > API, copie a Project URL e a anon key
 * 3. Cole os valores abaixo
 * 4. Deixe FORCE_MOCK_DB = false
 * 5. Execute o SQL em supabase-schema.sql no editor do Supabase
 * 6. Configure as RLS policies conforme necessário
 *
 * COM FORCE_MOCK_DB = true (ou logado numa conta de teste): tudo fica no localStorage do navegador.
 */

// ---------------------------------------------------------------------------
// NextSecurity — sanitização e proteção contra ataques básicos
// ---------------------------------------------------------------------------
const NextSecurity = (() => {
  const RATE_LIMIT_KEY = 'next_login_attempts';
  const MAX_ATTEMPTS   = 5;
  const LOCKOUT_MS     = 15 * 60 * 1000; // 15 minutos

  /** Remove tags HTML e caracteres perigosos de uma string */
  function sanitize(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;')
      .trim()
      .slice(0, 500); // limita comprimento
  }

  /** Valida e-mail com regex simples */
  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
  }

  /** Retorna true se o IP/browser está em lockout */
  function isLockedOut() {
    try {
      const data = JSON.parse(localStorage.getItem(RATE_LIMIT_KEY) || '{}');
      if (data.lockedUntil && Date.now() < data.lockedUntil) return true;
      return false;
    } catch { return false; }
  }

  /** Retorna segundos restantes do lockout (0 se não há) */
  function lockoutSecondsLeft() {
    try {
      const data = JSON.parse(localStorage.getItem(RATE_LIMIT_KEY) || '{}');
      if (data.lockedUntil && Date.now() < data.lockedUntil) {
        return Math.ceil((data.lockedUntil - Date.now()) / 1000);
      }
      return 0;
    } catch { return 0; }
  }

  /** Registra uma tentativa de login falha */
  function recordFailedAttempt() {
    try {
      const data = JSON.parse(localStorage.getItem(RATE_LIMIT_KEY) || '{}');
      data.attempts = (data.attempts || 0) + 1;
      data.lastAttempt = Date.now();
      if (data.attempts >= MAX_ATTEMPTS) {
        data.lockedUntil = Date.now() + LOCKOUT_MS;
        data.attempts = 0;
      }
      localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(data));
    } catch { /* ignore */ }
  }

  /** Limpa o histórico de tentativas após login bem-sucedido */
  function clearAttempts() {
    localStorage.removeItem(RATE_LIMIT_KEY);
  }

  /** Gera um token CSRF simples para formulários sensíveis */
  function generateCsrfToken() {
    const token = Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map(b => b.toString(16).padStart(2, '0')).join('');
    sessionStorage.setItem('next_csrf', token);
    return token;
  }

  function validateCsrfToken(token) {
    return token && token === sessionStorage.getItem('next_csrf');
  }

  return { sanitize, isValidEmail, isLockedOut, lockoutSecondsLeft, recordFailedAttempt, clearAttempts, generateCsrfToken, validateCsrfToken };
})();

// url: Project URL (botão "Connect" ou Settings → Data API).
// anonKey: a chave pública — "Publishable key" (sb_publishable_...) em Settings → API Keys,
// ou a "anon" antiga (aba Legacy). Nunca a secret/service_role.
const SUPABASE_CONFIG = {
  url: 'https://hsqdsfrxxygiydnoeojo.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhzcWRzZnJ4eHlnaXlkbm9lb2pvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1NzQ1MTcsImV4cCI6MjA5NTE1MDUxN30.vsXLMKQpI0lD-hkN-ohXVHAdxOzvFmkd_yjVsH7n4p4',
};

// Cria o cliente do Supabase sem travar o app: endereço ou chave inválidos em SUPABASE_CONFIG
// deixam o login indisponível (com aviso no console), em vez de interromper este arquivo.
function createSupabaseClient() {
  if (!window.supabase) return null;
  try {
    return window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
  } catch (error) {
    console.error('[Supabase] Confira url e anonKey em SUPABASE_CONFIG:', error.message);
    return null;
  }
}

const FORCE_MOCK_DB = false; // true = tudo só no navegador, sem Supabase (desenvolvimento)

// Contas de teste: desligadas na publicação (Fase 1). Todas as contas entram pelo Supabase.
const ALLOW_TEST_ACCOUNTS = false;

const IS_TEST_SESSION = ALLOW_TEST_ACCOUNTS && (() => {
  try { return JSON.parse(localStorage.getItem('next_session'))?.testAccount === true; } catch { return false; }
})();
const USE_MOCK_DB = FORCE_MOCK_DB || IS_TEST_SESSION; // true = dados locais nesta sessão

// Tabelas guardadas no Supabase (formato { id, data }); o navegador guarda só uma cópia.
// Gestão ministerial (supabase/schema.sql):
const MINISTRY_TABLES = ['next_users', 'next_coordinations', 'next_servo_files', 'next_servo_reports',
  'next_scales', 'next_attendance', 'next_occurrences', 'next_servo_blocks', 'next_applications',
  // Dashboard de jovens (supabase/jovens.sql): só a liderança lê e grava.
  'next_youth_care', 'next_culto_counts',
  // Células (supabase/celulas.sql): líderes, férias e resposta de cada semana.
  'next_cells', 'next_cell_weeks'];
// Conteúdo compartilhado entre as pessoas (supabase/compartilhado.sql):
const SHARED_TABLES = ['next_posts', 'next_events', 'next_products', 'next_playlists', 'next_planos',
  'next_messages', 'next_prayers', 'next_group_messages', 'next_week_group_messages',
  'next_biblerats_posts', 'next_cell_interests', 'next_checklist', 'next_journey_requests'];
const CLOUD_TABLES = [...MINISTRY_TABLES, ...SHARED_TABLES];
// Valores únicos (não listas), guardados na tabela next_settings com id = chave.
const CLOUD_VALUES = ['next_cult_status'];
const CLOUD_KEYS = [...CLOUD_TABLES, ...CLOUD_VALUES];

// ---------------------------------------------------------------------------
// NextAuth — autenticação (mock ou Supabase)
// ---------------------------------------------------------------------------
const NextAuth = (() => {
  const SESSION_KEY = 'next_session';

  async function register(name, email, password) {
    const cleanName  = NextSecurity.sanitize(name);
    const cleanEmail = String(email || '').toLowerCase().trim();
    const cleanPass  = String(password || '').trim();

    if (!cleanName || cleanName.length < 2)          throw new Error('Nome inválido.');
    if (!NextSecurity.isValidEmail(cleanEmail))       throw new Error('E-mail inválido.');
    if (cleanPass.length < 8 || cleanPass.length > 72) throw new Error('A senha precisa ter de 8 a 72 caracteres.');

    if (FORCE_MOCK_DB) {
      const storedUsers = NextDB.getAll('next_users');
      if (storedUsers.some(u => u.email === cleanEmail)) return null;

      const newUser = {
        id: `usr_${Date.now()}`,
        name: cleanName,
        email: cleanEmail,
        password: cleanPass,
        role: 'jovem',
        hasServo: false
      };
      NextDB.save('next_users', newUser);
      const session = { ...newUser };
      delete session.password;
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return session;
    } else {
      const client = authClient();
      if (!client) throw new Error('Serviço indisponível. Tente novamente mais tarde.');
      const { data, error } = await client.auth.signUp({
        email: cleanEmail, password: cleanPass, options: { data: { name: cleanName } },
      });
      if (error) {
        if (/registered|exists/i.test(error.message)) return null;
        throw new Error('Não foi possível criar a conta. Tente novamente.');
      }
      if (!data.session) {
        throw new Error('Conta criada! Confirme o cadastro pelo link enviado ao seu e-mail e depois entre.');
      }
      switchDataMode('nuvem');
      return loadProfile(data.user);
    }
  }

  // Cliente para login/cadastro. Numa sessão de teste o app roda sem Supabase
  // (supabaseClient = null); aqui ele é criado só para trocar para uma conta real.
  let lazyClient = null;
  function authClient() {
    if (FORCE_MOCK_DB) return null;
    if (supabaseClient) return supabaseClient;
    return (lazyClient ||= createSupabaseClient());
  }

  // Dados de teste e dados reais usam as mesmas chaves no navegador:
  // ao trocar de modo, apaga o cache ministerial do modo anterior.
  const DATA_MODE_KEY = 'next_data_mode';
  function switchDataMode(mode) {
    if (localStorage.getItem(DATA_MODE_KEY) === mode) return;
    CLOUD_KEYS.forEach((t) => localStorage.removeItem(t));
    localStorage.setItem(DATA_MODE_KEY, mode);
  }

  // Contas de teste removidas na publicação (Fase 1): só contas reais, pelo Supabase.
  // No modo local de desenvolvimento (FORCE_MOCK_DB = true) as contas vêm do próprio cadastro.
  const MOCK_USERS = [];

  async function login(email, password) {
    // Verificação de rate limiting
    if (NextSecurity.isLockedOut()) {
      const secs = NextSecurity.lockoutSecondsLeft();
      const mins = Math.ceil(secs / 60);
      throw new Error(`Muitas tentativas. Tente novamente em ${mins} minuto(s).`);
    }

    // Sanitização básica de entrada
    const cleanEmail = String(email || '').toLowerCase().trim();
    const cleanPass  = String(password || '').trim();

    if (!NextSecurity.isValidEmail(cleanEmail)) {
      throw new Error('E-mail inválido.');
    }
    if (!cleanPass || cleanPass.length < 4) {
      throw new Error('Senha inválida.');
    }

    if (FORCE_MOCK_DB || ALLOW_TEST_ACCOUNTS) {
      const storedUsers = NextDB.getAll('next_users');
      const user = [...storedUsers, ...MOCK_USERS].find(
        (u) => u.email === cleanEmail && u.password === cleanPass
      );
      if (user) {
        NextSecurity.clearAttempts();
        try { await supabaseClient?.auth.signOut(); } catch { /* sem sessão real */ }
        switchDataMode('teste');
        const session = { ...user, testAccount: !FORCE_MOCK_DB };
        delete session.password;
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        return session;
      }
      if (FORCE_MOCK_DB) {
        NextSecurity.recordFailedAttempt();
        return null;
      }
    }

    const client = authClient();
    if (!client) throw new Error('Serviço indisponível. Tente novamente mais tarde.');
    const { data, error } = await client.auth.signInWithPassword({ email: cleanEmail, password: cleanPass });
    if (error) {
      if (/confirm/i.test(error.message)) throw new Error('Confirme seu e-mail pelo link enviado antes de entrar.');
      NextSecurity.recordFailedAttempt();
      return null;
    }
    NextSecurity.clearAttempts();
    switchDataMode('nuvem');
    return loadProfile(data.user);
  }

  // Lê o perfil do usuário autenticado e guarda como sessão local do app.
  async function loadProfile(authUser) {
    const { data, error } = await authClient().from('next_users').select('data').eq('id', authUser.id).single();
    if (error || !data) throw new Error('Perfil não encontrado. Fale com a liderança.');
    const session = { ...data.data, id: authUser.id, email: authUser.email };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  async function logout() {
    // Este aparelho para de receber as notificações da conta que está saindo.
    try {
      const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();
      if (sub && supabaseClient) {
        await supabaseClient.rpc('nx_push_unsubscribe', { p_endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
    } catch { /* sai mesmo sem rede */ }
    try { await supabaseClient?.auth.signOut(); } catch { /* sai mesmo sem rede */ }
    localStorage.removeItem(SESSION_KEY);
    // Não deixa dados ministeriais de uma pessoa no aparelho para a próxima.
    if (!USE_MOCK_DB) CLOUD_KEYS.forEach((t) => localStorage.removeItem(t));
    window.location.href = 'index.html?logout=1';
  }

  // TODO (migração Supabase): next_celula_popup_snoozed_until está em localStorage.
  // Ao migrar, mover o campo `celula_popup_snoozed_until` para a coluna do usuário
  // no banco (ex: next_users.celula_snooze_until: timestamp).
  // Enquanto mock: comportamento aceitável — snooze some ao limpar cache.
  async function resetPassword(email) {
    // Modo mock: simula envio sem depender do Supabase
    if (FORCE_MOCK_DB) {
      console.info('[Mock] resetPassword chamado para:', email, '— simulando sucesso.');
      return { ok: true, mock: true };
    }

    const client = authClient();

    if (!client) {
      console.error("Supabase não está ligado.");
      return { ok: false, error: "Serviço indisponível. Tente novamente mais tarde." };
    }

    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/reset-password.html',
    });

    if (error) {
      console.error("Erro ao enviar e-mail:", error.message);
      return { ok: false, error: error.message };
    }

    return { ok: true };
  }

  function currentUser() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY));
    } catch {
      return null;
    }
  }

  function updateSession(updates) {
    const user = currentUser();
    if (!user) return;
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...user, ...updates }));
  }

  function getMockUsers() {
    const stored = NextDB.getAll('next_users');
    if (!USE_MOCK_DB) return stored.map(({ password, ...u }) => u);
    const source = stored.length > 0 ? [...stored, ...MOCK_USERS] : MOCK_USERS;
    return source.map(({ password, ...u }) => u);
  }

  // Troca a senha de quem está logado (senha provisória ou troca normal em Configurações).
  async function changePassword(newPassword) {
    const pass = String(newPassword || '');
    if (pass.length < 8 || pass.length > 72) throw new Error('A senha precisa ter de 8 a 72 caracteres.');
    const me = currentUser();
    if (!me) throw new Error('Sessão expirada. Entre novamente.');
    if (supabaseClient) {
      const { error } = await supabaseClient.auth.updateUser({ password: pass });
      if (error) throw new Error(/different|same/i.test(error.message)
        ? 'A nova senha precisa ser diferente da atual.' : 'Não foi possível trocar a senha. Tente novamente.');
    } else {
      // Modo de teste: a senha fica só neste navegador.
      const users = NextDB.getAll('next_users');
      const mine = users.find((u) => u.id === me.id);
      if (mine) { mine.password = pass; localStorage.setItem('next_users', JSON.stringify(users)); }
    }
    return true;
  }

  return { login, logout, currentUser, updateSession, getMockUsers, MOCK_USERS, register, resetPassword, changePassword };
})();

// ---------------------------------------------------------------------------
// NextDB — operações CRUD (mock localStorage, interface idêntica para Supabase)
// ---------------------------------------------------------------------------
// Só conecta ao Supabase quando USE_MOCK_DB = false — evita erros de rede no modo mock
const supabaseClient = USE_MOCK_DB ? null : createSupabaseClient();
window.originalSupabaseClient = supabaseClient; // Mesmo objeto — evita WebSockets duplicados

const NextDB = (() => {
  function getAll(collection) {
    try {
      return JSON.parse(localStorage.getItem(collection)) || [];
    } catch {
      return [];
    }
  }

  function getOne(collection, id) {
    return getAll(collection).find((item) => item.id === id) || null;
  }

  // ── Gravações no servidor ──
  // A tela atualiza na hora; se o servidor recusar (ou faltar conexão), a alteração é
  // desfeita neste aparelho, a pessoa é avisada e quem chamou recebe null/false.
  const pendingWrites = new Set();

  function trackWrite(collection, request, undo) {
    const write = (async () => {
      let error;
      try { ({ error } = await request()); } catch (e) { error = e; }
      if (!error) return true;
      undo();
      reportCloudError(collection, error);
      window.dispatchEvent(new CustomEvent('next:save-failed', { detail: { collection } }));
      return false;
    })();
    pendingWrites.add(write);
    write.finally(() => pendingWrites.delete(write));
    return write;
  }

  const hasPendingWrites = () => pendingWrites.size > 0;
  const writesSettled = async () => (await Promise.all([...pendingWrites])).every(Boolean);

  // Volta só os campos desta gravação (outra alteração mais nova é preservada).
  function undoSave(collection, item, before) {
    const rows = getAll(collection);
    const at = rows.findIndex((i) => i.id === item.id);
    if (at < 0) return;
    if (!before) rows.splice(at, 1);
    else {
      Object.keys(item).forEach((key) => {
        // undefined some do JSON: o campo que não existia antes deixa de existir.
        if (JSON.stringify(rows[at][key]) === JSON.stringify(item[key])) rows[at][key] = before[key];
      });
    }
    localStorage.setItem(collection, JSON.stringify(rows));
  }

  // Devolve o item gravado, ou null se o servidor não aceitou.
  async function save(collection, item) {
    const items = getAll(collection);
    const idx = items.findIndex((i) => i.id === item.id);
    const before = idx >= 0 ? items[idx] : null;
    if (idx >= 0) {
      items[idx] = { ...items[idx], ...item };
    } else {
      // Data de criação só em registro novo (edições parciais não a sobrescrevem).
      if (!item.createdAt) item = { ...item, createdAt: Date.now() };
      items.unshift({ ...item });
    }
    localStorage.setItem(collection, JSON.stringify(items));

    // O servidor mescla os campos enviados e aplica as regras de acesso.
    if (supabaseClient && CLOUD_TABLES.includes(collection)) {
      // A foto de perfil vai para o Storage (campo photoPath); "photo" é só o link temporário local.
      const { photo, ...patch } = item;
      const cloudItem = collection === 'next_users' ? patch : item;
      const ok = await trackWrite(collection,
        () => supabaseClient.rpc('nx_upsert', { p_table: collection, p_id: item.id, p_patch: cloudItem }),
        () => undoSave(collection, item, before));
      if (!ok) return null;
    }
    return item;
  }

  // Várias gravações recusadas em sequência mostram um aviso só (não uma pilha deles).
  let lastCloudErrorToast = 0;
  function reportCloudError(collection, error) {
    console.error(`Erro ao salvar em ${collection}:`, error.message);
    if (Date.now() - lastCloudErrorToast < 3000) return;
    lastCloudErrorToast = Date.now();
    if (typeof window.toast === 'function') {
      const noNetwork = !navigator.onLine || /fetch|network|load failed/i.test(error.message || '');
      window.toast(noNetwork ? 'Sem conexão: a alteração não foi salva. Tente de novo quando a internet voltar.'
        : 'O servidor não aceitou a alteração, e ela não foi salva. Verifique sua permissão.', 'error', 6000);
    }
  }

  async function remove(collection, id) {
    const all = getAll(collection);
    const at = all.findIndex((i) => i.id === id);
    localStorage.setItem(collection, JSON.stringify(all.filter((i) => i.id !== id)));
    if (!supabaseClient || !CLOUD_TABLES.includes(collection)) return true;
    return trackWrite(collection, async () => {
      const { data, error } = await supabaseClient.from(collection).delete().eq('id', id).select('id');
      if (error || data?.length) return { error };
      // Sem permissão, o banco não dá erro: só não apaga nada. Confere se o registro continua lá.
      const { data: still, error: checkError } = await supabaseClient.from(collection).select('id').eq('id', id).maybeSingle();
      return { error: checkError || (still ? { message: 'exclusão não permitida' } : null) };
    }, () => {
      const rows = getAll(collection);
      if (at < 0 || rows.some((i) => i.id === id)) return;
      rows.splice(at, 0, all[at]);
      localStorage.setItem(collection, JSON.stringify(rows));
    });
  }

  // Baixa uma tabela ministerial (já filtrada pelas regras do servidor) para o navegador.
  const BIBLERATS_DAYS = 30; // o feed mostra só o último mês

  async function pullTable(table) {
    let query = supabaseClient.from(table).select('id,data');
    if (table === 'next_biblerats_posts') {
      query = query.gte('created_at', new Date(Date.now() - BIBLERATS_DAYS * 86400000).toISOString());
    }
    const { data, error } = await query;
    if (error) { console.warn(`Falha ao baixar ${table}:`, error.message); return; }
    if (table === 'next_settings') {
      data.forEach((r) => { if (CLOUD_VALUES.includes(r.id)) localStorage.setItem(r.id, JSON.stringify(r.data.value)); });
      return;
    }
    let rows = data.map((r) => ({ ...r.data, id: r.id }));
    if (table === 'next_users') {
      // Diretório (nome, foto, equipes) de todos + cadastro completo de quem a pessoa pode ver.
      const dir = await supabaseClient.from('next_users_directory').select('id,data');
      const full = new Map(rows.map((u) => [u.id, u]));
      rows = (dir.data || []).map((r) => full.get(r.id) || { ...r.data, id: r.id });
      full.forEach((u, id) => { if (!rows.some((r) => r.id === id)) rows.push(u); });
      await signPhotos(rows);
    }
    if (ANON_TABLES.includes(table) && !(await resolveAnonymous(rows))) return;
    localStorage.setItem(table, JSON.stringify(rows));
  }

  // ── Anônimos (supabase/anonimo.sql) ──
  // O servidor grava um código (anon_...) no lugar do autor. Aqui a própria pessoa volta a reconhecer
  // o que escreveu; Pastor e Missionária recebem o nome à parte, sem ele ficar salvo no aparelho.
  const ANON_TABLES = ['next_messages', 'next_prayers'];
  const isAnonId = (id) => String(id || '').startsWith('anon_');
  let anonPeople = new Map();
  const anonName = (alias) => anonPeople.get(alias)?.name || '';

  async function resolveAnonymous(rows) {
    const codesOf = (r) => [r.senderId, String(r.threadId || '').split(':')[1]].filter(isAnonId);
    if (rows.some((r) => codesOf(r).some((code) => !anonPeople.has(code)))) {
      const { data, error } = await supabaseClient.rpc('nx_anon_people');
      if (error) { console.warn('Falha ao identificar as próprias mensagens anônimas:', error.message); return false; }
      const known = new Map((data || []).map((p) => [p.alias, p]));
      // Códigos de outras pessoas ficam marcados para não perguntar de novo ao servidor.
      rows.forEach((r) => codesOf(r).forEach((code) => { if (!known.has(code)) known.set(code, {}); }));
      anonPeople = new Map([...anonPeople, ...known]);
    }
    const me = NextAuth.currentUser()?.id;
    rows.forEach((r) => {
      const [, youth, leader] = String(r.threadId || '').split(':');
      if (anonPeople.get(youth)?.mine) r.threadId = `chat:${me}:${leader}:anon`;
      if (anonPeople.get(r.senderId)?.mine) r.senderId = me;
    });
    return true;
  }

  // ── Fotos de perfil (bucket privado "avatars", pasta = id do usuário) ──
  const PHOTO_BUCKET = 'avatars';
  const PHOTO_MAX_PX = 512;
  const PHOTO_LINK_SECONDS = 12 * 60 * 60;

  // Troca o caminho guardado no banco por um link temporário para exibir a foto.
  async function signPhotos(users) {
    const paths = users.map((u) => u.photoPath).filter(Boolean);
    if (!paths.length) return;
    const { data, error } = await supabaseClient.storage.from(PHOTO_BUCKET).createSignedUrls(paths, PHOTO_LINK_SECONDS);
    if (error) { console.warn('Falha ao gerar links das fotos:', error.message); return; }
    const byPath = new Map(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
    users.forEach((u) => { if (byPath.has(u.photoPath)) u.photo = byPath.get(u.photoPath); });
  }

  // Reduz a imagem (data URL) para no máximo 512px e converte em JPEG.
  function shrinkImage(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, PHOTO_MAX_PX / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Imagem inválida'))), 'image/jpeg', 0.85);
      };
      img.onerror = () => reject(new Error('Imagem inválida'));
      img.src = dataUrl;
    });
  }

  // Envia a foto ao Storage e grava o caminho no cadastro. Retorna o link temporário.
  async function uploadPhoto(userId, dataUrl) {
    const blob = await shrinkImage(dataUrl);
    const path = `${userId}/${Date.now()}.jpg`;
    const { error } = await supabaseClient.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw error;
    const previous = getOne('next_users', userId)?.photoPath;
    const user = { id: userId, photoPath: path };
    await signPhotos([user]);
    await save('next_users', user);
    if (previous) supabaseClient.storage.from(PHOTO_BUCKET).remove([previous]); // limpeza, sem esperar
    return user.photo;
  }

  function getValue(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  async function setValue(key, value) {
    const before = localStorage.getItem(key);
    localStorage.setItem(key, JSON.stringify(value));
    if (!supabaseClient || !CLOUD_VALUES.includes(key)) return true;
    return trackWrite('next_settings',
      () => supabaseClient.rpc('nx_upsert', { p_table: 'next_settings', p_id: key, p_patch: { value } }),
      () => (before === null ? localStorage.removeItem(key) : localStorage.setItem(key, before)));
  }

  async function syncFromCloud() {
    if (!supabaseClient) return;
    await Promise.all([...CLOUD_TABLES, 'next_settings'].map(pullTable));
  }

  // ── LGPD ──
  // O responsável vinculado autoriza a participação do menor (no servidor, só por esta função).
  async function guardianConsent(childId, guardianId) {
    if (supabaseClient) {
      const { error } = await supabaseClient.rpc('nx_guardian_consent', { p_child: childId });
      if (error) { reportCloudError('next_users', error); return false; }
    }
    const users = getAll('next_users');
    const child = users.find((u) => u.id === childId);
    if (child) Object.assign(child, { guardianConsentAt: Date.now(), guardianConsentBy: guardianId });
    localStorage.setItem('next_users', JSON.stringify(users));
    return true;
  }

  // Exclusão definitiva de uma conta e dos dados ligados a ela (liderança geral, com pedido feito).
  // ── Células ──
  // Participantes e pedidos das células de quem chama (o servidor filtra pelas que a pessoa lidera).
  async function cellPeople() {
    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc('nx_cell_people');
      if (error) throw error;
      return (data || []).map((r) => ({ ...r.data, id: r.id }));
    }
    const users = getAll('next_users');
    const byId = new Map(users.map((u) => [u.id, u]));
    return [
      ...users.filter((u) => u.cellId).map((u) => ({ kind: 'member', id: u.id, cellId: u.cellId, name: u.name, phone: u.phone })),
      ...getAll('next_cell_interests').filter((i) => ['pending', 'contacted'].includes(i.status) && byId.get(i.userId)?.cellId !== i.cellId)
        .map((i) => ({ kind: 'request', id: i.id, cellId: i.cellId, userId: i.userId, status: i.status,
          name: byId.get(i.userId)?.name || i.userName, phone: byId.get(i.userId)?.phone, city: i.userCity })),
    ];
  }

  // Aceita o pedido e liga o jovem à célula (no servidor, só o líder dela ou a liderança geral).
  async function acceptCellRequest(requestId, cell) {
    if (supabaseClient) {
      const { error } = await supabaseClient.rpc('nx_cell_accept', { p_request: requestId });
      if (error) throw error;
      await Promise.all([pullTable('next_users'), pullTable('next_cell_interests')]);
      return;
    }
    const request = getOne('next_cell_interests', requestId);
    await save('next_cell_interests', { id: requestId, status: 'confirmed' });
    await save('next_users', { id: request.userId, cellId: cell.id, cellName: cell.name, hasCell: true });
  }

  // ── Dashboard de jovens ──
  // Lista dos jovens com os dados do painel (no servidor, só para a liderança).
  async function youthOverview() {
    if (!supabaseClient) return getAll('next_users').filter((u) => (u.role || 'jovem') === 'jovem');
    const { data, error } = await supabaseClient.rpc('nx_youth_overview');
    if (error) throw error;
    return (data || []).map((r) => ({ ...r.data, id: r.id }));
  }

  // Certificado do Descubra no bucket privado "certificados" (pasta = id do jovem).
  const CERT_BUCKET = 'certificados';
  const CERT_TYPES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  const CERT_MAX_BYTES = 5 * 1024 * 1024;
  async function uploadCertificate(userId, file) {
    const ext = CERT_TYPES[file?.type];
    if (!ext) throw new Error('Envie o certificado em PDF, JPG, PNG ou WEBP.');
    if (file.size > CERT_MAX_BYTES) throw new Error('O certificado pode ter até 5 MB.');
    if (!supabaseClient) {   // modo de teste: guarda o arquivo no próprio navegador
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
        reader.readAsDataURL(file);
      });
    }
    const path = `${userId}/descubra-${Date.now()}.${ext}`;
    const { error } = await supabaseClient.storage.from(CERT_BUCKET).upload(path, file, { contentType: file.type });
    if (error) throw error;
    return path;
  }
  async function certificateUrl(path) {
    if (!path || !supabaseClient || path.startsWith('data:')) return path || '';
    const { data, error } = await supabaseClient.storage.from(CERT_BUCKET).createSignedUrl(path, 300);
    if (error) throw error;
    return data.signedUrl;
  }
  function removeCertificate(path) {
    if (path && supabaseClient && !path.startsWith('data:')) supabaseClient.storage.from(CERT_BUCKET).remove([path]);
  }

  async function eraseUser(userId) {
    if (supabaseClient) {
      const { data: certs } = await supabaseClient.storage.from(CERT_BUCKET).list(userId);
      if (certs?.length) await supabaseClient.storage.from(CERT_BUCKET).remove(certs.map((f) => `${userId}/${f.name}`));
      const { data: files } = await supabaseClient.storage.from(PHOTO_BUCKET).list(userId);
      if (files?.length) await supabaseClient.storage.from(PHOTO_BUCKET).remove(files.map((f) => `${userId}/${f.name}`));
      const { error } = await supabaseClient.rpc('nx_delete_user', { p_user: userId });
      if (error) { reportCloudError('next_users', error); return false; }
      await syncFromCloud();
      return true;
    }
    // Modo de teste: a mesma limpeza, só no navegador.
    const mine = (item) => item.id === userId || item.userId === userId || item.senderId === userId
      || String(item.threadId || '').includes(userId);
    CLOUD_TABLES.forEach((table) => {
      let items = getAll(table);
      if (table === 'next_users') {
        items = items.filter((u) => u.id !== userId).map((u) => (u.guardianId === userId
          ? { ...u, guardianId: null, guardianState: 'pending', guardianConsentAt: null, guardianConsentBy: null } : u));
      } else if (table === 'next_scales') {
        items = items.map((sc) => ({ ...sc, assignments: (sc.assignments || []).filter((a) => a.userId !== userId) }));
      } else if (table === 'next_coordinations') {
        items = items.map((c) => ({ ...c, coordinatorIds: (c.coordinatorIds || []).filter((id) => id !== userId) }));
      } else if (table === 'next_cells') {
        items = items.map((c) => ({ ...c, leaders: (c.leaders || []).filter((l) => l.id !== userId) }));
      } else {
        items = items.filter((item) => !mine(item));
      }
      localStorage.setItem(table, JSON.stringify(items));
    });
    return true;
  }

  // Conta criada pela liderança geral (Gestão → Cadastrar servo), com senha provisória.
  // Na nuvem quem cria é a função do servidor "nx-create-user"; no modo de teste, o navegador.
  async function createAccount({ name, email, password, birthday, phone }) {
    if (supabaseClient) {
      const { data, error } = await supabaseClient.functions.invoke('nx-create-user', {
        body: { name, email, password, birthday, phone },
      });
      if (error) {
        let message = 'Não foi possível criar a conta. Verifique a conexão e tente de novo.';
        try { message = (await error.context.json()).error || message; } catch { /* sem detalhe */ }
        throw new Error(message);
      }
      await pullTable('next_users');
      return data;
    }
    const users = getAll('next_users');
    if ([...users, ...NextAuth.MOCK_USERS].some((u) => u.email === email)) throw new Error('Já existe uma conta com esse e-mail.');
    const [y, m, d] = birthday.split('-').map(Number);
    const now = new Date();
    const age = now.getFullYear() - y - ((now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d)) ? 0 : 1);
    const minor = age < 18;
    const me = NextAuth.currentUser();
    const id = `usr_${Date.now()}`;
    users.push({
      id, name, email, password, role: 'jovem', hasServo: false, servoType: [], birthday, age,
      ...(phone ? { phone } : {}), mustChangePassword: true, createdAt: Date.now(), createdBy: me?.name || '',
      approved: true, approvedAt: Date.now(), approvedBy: me?.name || '',
    });
    localStorage.setItem('next_users', JSON.stringify(users));
    return { id, minor };
  }

  return { getAll, getOne, save, hasPendingWrites, writesSettled, remove, getValue, setValue, syncFromCloud, pullTable, uploadPhoto, anonName, guardianConsent, eraseUser, createAccount,
    cellPeople, acceptCellRequest, youthOverview, uploadCertificate, certificateUrl, removeCertificate };
})();

// ---------------------------------------------------------------------------
// Seed — popula o localStorage na primeira vez (ou repopula se estiver vazio)
// ---------------------------------------------------------------------------
(function seedData() {
  // Usuários de teste: só no modo local. No modo real, as contas vêm do Supabase.
  if (!USE_MOCK_DB) {
    // nada a semear
  } else if (!NextDB.getAll('next_users').length) {
    NextAuth.MOCK_USERS.forEach((u) => NextDB.save('next_users', u));
  } else {
    // Migração (modo teste): adiciona usuários novos e níveis de acesso ministerial
    // em navegadores que já tinham dados salvos. Não sobrescreve o que a liderança alterou.
    try {
      const stored = NextDB.getAll('next_users');
      const byId = new Map(stored.map((u) => [u.id, u]));
      let changed = false;
      NextAuth.MOCK_USERS.forEach((m) => {
        const cur = byId.get(m.id);
        if (!cur) { stored.push({ ...m, createdAt: Date.now() }); changed = true; }
        else if (m.ministryAccess !== undefined && cur.ministryAccess === undefined) { cur.ministryAccess = m.ministryAccess; changed = true; }
      });
      // Correção do nome da coordenadora da Integração (Juliana → Julyana) em dados já salvos.
      const julyana = byId.get('usr_21');
      if (julyana && julyana.name === 'Juliana' && julyana.email === 'juliana@next.com') {
        julyana.name = 'Julyana';
        julyana.email = 'julyana@next.com';
        changed = true;
      }
      // Atualiza somente os três perfis fictícios com os vínculos originais intactos.
      // Escalas, mensagens e relatórios não são transferidos para outra equipe.
      if (USE_MOCK_DB) {
        const initial = {usr_14: ['Midia'], usr_18: ['Servo','Midia','Intercessao'], usr_19: ['Midia','Intercessao']};
        for (const [id, oldTeams] of Object.entries(initial)) {
          const account = byId.get(id);
          const demo = NextAuth.MOCK_USERS.find(x => x.id === id);
          if (!demo || !account?.hasServo || account.name !== demo.name || account.email !== demo.email ||
              JSON.stringify(account.servoType) !== JSON.stringify(oldTeams)) continue;
          account.archivedServoType2026 = account.servoType;
          account.servoType = [...demo.servoType];
          changed = true;
        }
      }
      if (changed) localStorage.setItem('next_users', JSON.stringify(stored));
    } catch (e) { console.warn('Migração de usuários ignorada:', e); }
  }

  // Exemplos de avisos, agenda, loja e status do culto: só no modo teste.
  // No modo real esses dados vêm do Supabase (e nunca são sobrescritos daqui).
  if (USE_MOCK_DB) {
    // Posts/avisos — repopula se não houver nenhum
    const existingPosts = NextDB.getAll('next_posts');
    if (!existingPosts.length) {
      const posts = [
        { id: 'p1', tag: 'Hoje',   title: 'Culto Next às 19h',    text: 'Chegue um pouco antes para sentar com a galera.', time: '2h', createdAt: Date.now() - 7200000   },
        { id: 'p2', tag: 'Aviso',  title: 'Traga sua Bíblia',        text: 'A palavra de hoje vai ter leitura em grupo.',     time: '5h', createdAt: Date.now() - 18000000  },
        { id: 'p3', tag: 'Evento', title: 'Noite do Amigo',          text: 'Convide alguém para o próximo sábado.',           time: '1d', createdAt: Date.now() - 86400000  },
        { id: 'p4', tag: 'Servir', title: 'Inscrições para apoio',   text: 'Fale com um líder se quiser ajudar na recepção.', time: '2d', createdAt: Date.now() - 172800000 },
      ];
      localStorage.setItem('next_posts', JSON.stringify(posts));
    }

    // Eventos / Agenda — repopula se não houver eventos base (ignora eventos de célula)
    const existingEvents = NextDB.getAll('next_events').filter(e => !e.isCellEvent);
    if (!existingEvents.length) {
      const now = new Date();
      const yr = now.getFullYear();
      const mo = now.getMonth();

      function nextWeekday(targetDay) {
        const today = new Date(yr, mo, now.getDate());
        let diff = (targetDay - today.getDay() + 7) % 7 || 7;
        const d = new Date(yr, mo, now.getDate() + diff);
        return d.getMonth() !== mo ? null : d;
      }

      function fmtDay(d)     { return String(d.getDate()); }
      function fmtMonth(d)   { return d.toLocaleDateString('pt-BR', { month: 'long' }); }
      function fmtWeekday(d) { return d.toLocaleDateString('pt-BR', { weekday: 'long' }); }

      const sab = nextWeekday(6);
      const seg = nextWeekday(1);
      const sex = nextWeekday(5);
      const dom = nextWeekday(0);
      const qua = nextWeekday(3);

      const events = [
        sab && { id: 'e1', date: fmtDay(sab), month: fmtMonth(sab), weekDay: fmtWeekday(sab), time: '19h', title: 'Culto Next',                  text: 'Louvor, palavra e comunhão.',              detail: 'Encontro principal da juventude com louvor, palavra e comunhão.',         location: 'AD Fonte de Vida', audience: 'geral'          },
        seg && { id: 'e2', date: fmtDay(seg), month: fmtMonth(seg), weekDay: fmtWeekday(seg), time: '20h00', title: 'Plano de leitura em grupo',     text: 'Início do plano de 7 dias no app.',        detail: 'Começo do plano devocional da semana, para acompanhar em casa.',         location: 'Online',           audience: 'jovens'         },
        sex && { id: 'e3', date: fmtDay(sex), month: fmtMonth(sex), weekDay: fmtWeekday(sex), time: '20h00', title: 'Reunião com responsáveis',      text: 'Alinhamento com líderes e pais.',          detail: 'Conversa rápida com os responsáveis sobre novidades e próximos encontros.', location: 'AD Fonte de Vida', audience: 'responsaveis'  },
        dom && { id: 'e4', date: fmtDay(dom), month: fmtMonth(dom), weekDay: fmtWeekday(dom), time: '18h30', title: 'Noite do Amigo',                text: 'Evento geral da juventude.',               detail: 'Dia para trazer um amigo e participar com a galera do Next.',            location: 'AD Fonte de Vida', audience: 'geral'          },
        qua && { id: 'e5', date: fmtDay(qua), month: fmtMonth(qua), weekDay: fmtWeekday(qua), time: '19h00', title: 'Reunião de Líderes',            text: 'Planejamento do mês de junho.',            detail: 'Alinhamento interno da equipe de liderança.',                            location: 'AD Fonte de Vida', audience: 'lideres'        },
      ].filter(Boolean);

      // Preserva eventos de célula que já existiam, adiciona os base
      const cellEvents = NextDB.getAll('next_events').filter(e => e.isCellEvent);
      localStorage.setItem('next_events', JSON.stringify([...events, ...cellEvents]));
    }

    // Produtos — repopula se não houver nenhum disponível
    const existingProducts = NextDB.getAll('next_products').filter(p => p.available !== false);
    if (!existingProducts.length) {
      const products = [
        { id: 'prod1', title: 'Camiseta Next',  text: 'Azul oficial com logo frontal.',      price: 'R$ 49,90',  available: true },
        { id: 'prod2', title: 'Moletom Next',   text: 'Pré-venda para os jovens.',           price: 'R$ 119,90', available: true },
        { id: 'prod3', title: 'Pulseira Next',  text: 'Modelo simples para usar no culto.',  price: 'R$ 9,90',   available: true },
      ];
      localStorage.setItem('next_products', JSON.stringify(products));
    }

    // Status do culto
    if (!NextDB.getValue('next_cult_status')) {
      NextDB.setValue('next_cult_status', 'inativo');
    }
  }

  // Pedidos de oração — garante que a chave existe
  try {
    const prayers = localStorage.getItem('next_prayers');
    if (prayers === null) localStorage.setItem('next_prayers', '[]');
  } catch { /* ignore */ }
})();