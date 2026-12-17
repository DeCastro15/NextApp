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

const SUPABASE_CONFIG = {
  url: 'https://hsqdsfrxxygiydnoeojo.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhzcWRzZnJ4eHlnaXlkbm9lb2pvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk1NzQ1MTcsImV4cCI6MjA5NTE1MDUxN30.vsXLMKQpI0lD-hkN-ohXVHAdxOzvFmkd_yjVsH7n4p4',
};

const FORCE_MOCK_DB = false; // true = tudo só no navegador, sem Supabase (desenvolvimento)

// Contas de teste (MOCK_USERS, senha next2025): entram em modo local, com dados só neste
// navegador, sem tocar no Supabase. Contas reais continuam entrando pelo Supabase.
// ⚠️ Versão final: mudar para false e apagar MOCK_USERS.
const ALLOW_TEST_ACCOUNTS = true;

const IS_TEST_SESSION = ALLOW_TEST_ACCOUNTS && (() => {
  try { return JSON.parse(localStorage.getItem('next_session'))?.testAccount === true; } catch { return false; }
})();
const USE_MOCK_DB = FORCE_MOCK_DB || IS_TEST_SESSION; // true = dados locais nesta sessão

// Tabelas guardadas no Supabase (formato { id, data }); o navegador guarda só uma cópia.
// Gestão ministerial (supabase/schema.sql):
const MINISTRY_TABLES = ['next_users', 'next_coordinations', 'next_servo_files', 'next_servo_reports',
  'next_scales', 'next_attendance', 'next_occurrences', 'next_servo_blocks', 'next_applications'];
// Conteúdo compartilhado entre as pessoas (supabase/compartilhado.sql):
const SHARED_TABLES = ['next_posts', 'next_events', 'next_products', 'next_playlists', 'next_planos',
  'next_messages', 'next_prayers', 'next_group_messages', 'next_week_group_messages',
  'next_biblerats_posts', 'next_cell_interests', 'next_checklist', 'next_journey_requests'];
const CLOUD_TABLES = [...MINISTRY_TABLES, ...SHARED_TABLES];
// Valores únicos (não listas), guardados na tabela next_settings com id = chave.
const CLOUD_VALUES = ['next_cult_status', 'next_cell_week_confirmed'];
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
    if (!cleanPass || cleanPass.length < 6)           throw new Error('A senha deve ter ao menos 6 caracteres.');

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
    if (!window.supabase) return null;
    return (lazyClient ||= window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey));
  }

  // Dados de teste e dados reais usam as mesmas chaves no navegador:
  // ao trocar de modo, apaga o cache ministerial do modo anterior.
  const DATA_MODE_KEY = 'next_data_mode';
  function switchDataMode(mode) {
    if (localStorage.getItem(DATA_MODE_KEY) === mode) return;
    CLOUD_KEYS.forEach((t) => localStorage.removeItem(t));
    localStorage.setItem(DATA_MODE_KEY, mode);
  }

  const MOCK_USERS = [
    { id: 'usr_0',  name: 'Secretaria Next',      email: 'admin@next.com',               password: 'next2025', role: 'admin',       initials: 'AD', ministryAccess: 'geral' },
    { id: 'usr_1',  name: 'Pastor Roberval',       email: 'pastor.roberval@next.com',     password: 'next2025', role: 'pastor',      initials: 'PR', ministryAccess: 'pastoral' },
    { id: 'usr_2',  name: 'Missionária Luciana',   email: 'missionaria.luciana@next.com', password: 'next2025', role: 'missionaria', initials: 'ML', ministryAccess: 'pastoral' },
    { id: 'usr_3',  name: 'Davi',                  email: 'davi@next.com',                password: 'next2025', role: 'lider',       initials: 'DA', ministryAccess: 'geral' },
    { id: 'usr_4',  name: 'Dhara',                 email: 'dhara@next.com',               password: 'next2025', role: 'lider',       initials: 'DH', ministryAccess: 'geral' },
    { id: 'usr_5',  name: 'Matheus',               email: 'matheus@next.com',             password: 'next2025', role: 'lider',       initials: 'MA', ministryAccess: 'geral' },
    { id: 'usr_6',  name: 'Julya',                 email: 'julya@next.com',               password: 'next2025', role: 'lider',       initials: 'JU', ministryAccess: 'geral' },
    { id: 'usr_7',  name: 'João Victor',           email: 'jovem@next.com',               password: 'next2025', role: 'jovem',       initials: 'JV', hasServo: false, age: 16, phone: '', responsible: 'Ana Costa' },
    { id: 'usr_8',  name: 'Maria Santos',          email: 'maria@next.com',               password: 'next2025', role: 'jovem',       initials: 'MS', hasServo: true,  servoType: ["Servo"], age: 15 },
    { id: 'usr_9',  name: 'Pedro Lima',            email: 'pedro@next.com',               password: 'next2025', role: 'jovem',       initials: 'PL', hasServo: false, age: 17 },
    { id: 'usr_10', name: 'Beatriz Rocha',         email: 'bia@next.com',                 password: 'next2025', role: 'jovem',       initials: 'BR', hasServo: false, age: 14 },
    { id: 'usr_11', name: 'Ana Costa',             email: 'responsavel@next.com',         password: 'next2025', role: 'responsavel', initials: 'AC', childName: 'João Victor' },
    { id: 'usr_12', name: 'Ana Ruth',              email: 'ana.ruth@next.com',            password: 'next2025', role: 'sublider',    initials: 'AR', hasServo: true,  servoType: ["Servo"] },
    { id: 'usr_13', name: 'Lucas Almeida',         email: 'lucas@next.com',               password: 'next2025', role: 'jovem',       initials: 'LA', hasServo: true,  servoType: ["Servo"], age: 16 },
    { id: 'usr_14', name: 'Camila Oliveira',       email: 'camila@next.com',              password: 'next2025', role: 'jovem',       initials: 'CO', hasServo: true,  servoType: ["Integracao"], age: 17 },
    { id: 'usr_15', name: 'Samuel Ribeiro',        email: 'samuel@next.com',              password: 'next2025', role: 'jovem',       initials: 'SR' },
    { id: 'usr_18', name: 'Gabriel Mendes',        email: 'gabriel@next.com',             password: 'next2025', role: 'jovem',       initials: 'GM', hasServo: true,  servoType: ["Servo", "Integracao", "Intercessao"], age: 21 },
    { id: 'usr_19', name: 'Letícia Souza',         email: 'leticia@next.com',             password: 'next2025', role: 'jovem',       initials: 'LS', hasServo: true,  servoType: ["Integracao", "Intercessao"], age: 16 },
    { id: 'usr_20', name: 'Pedro',                 email: 'pedro.integracao@next.com',    password: 'next2025', role: 'sublider',    initials: 'PE' },
    { id: 'usr_21', name: 'Julyana',               email: 'julyana@next.com',       password: 'next2025', role: 'sublider',    initials: 'JL' },
    { id: 'usr_22', name: 'Karol',                 email: 'karol@next.com',               password: 'next2025', role: 'sublider',    initials: 'KA' },
    { id: 'usr_23', name: 'Thaís',                 email: 'thais@next.com',               password: 'next2025', role: 'sublider',    initials: 'TH' },
    { id: 'usr_24', name: 'Vitin',                 email: 'vitin@next.com',               password: 'next2025', role: 'sublider',    initials: 'VI' },
    { id: 'usr_25', name: 'Rafael Dias',           email: 'rafael@next.com',              password: 'next2025', role: 'jovem',       initials: 'RD', hasServo: true,  servoType: ["Servo", "Integracao"], age: 19 },
    { id: 'usr_26', name: 'Bianca Torres',         email: 'bianca@next.com',              password: 'next2025', role: 'jovem',       initials: 'BT', hasServo: true,  servoType: ["Servo"], age: 18 },
    { id: 'usr_27', name: 'Thiago Pires',          email: 'thiago@next.com',              password: 'next2025', role: 'jovem',       initials: 'TP', hasServo: true,  servoType: ["Servo"], age: 20 },
  ];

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
const supabaseClient = (!USE_MOCK_DB && window.supabase) ? window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey) : null;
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

  async function save(collection, item) {
    const items = getAll(collection);
    const idx = items.findIndex((i) => i.id === item.id);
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
      const { error } = await supabaseClient.rpc('nx_upsert', { p_table: collection, p_id: item.id, p_patch: cloudItem });
      if (error) reportCloudError(collection, error);
    }
    return item;
  }

  function reportCloudError(collection, error) {
    console.error(`Erro ao salvar em ${collection}:`, error.message);
    if (typeof window.toast === 'function') {
      window.toast('Não foi possível salvar no servidor. Verifique sua permissão ou conexão e recarregue a página.', 'error', 6000);
    }
  }

  async function remove(collection, id) {
    const items = getAll(collection).filter((i) => i.id !== id);
    localStorage.setItem(collection, JSON.stringify(items));
    if (supabaseClient && CLOUD_TABLES.includes(collection)) {
      const { error } = await supabaseClient.from(collection).delete().eq('id', id);
      if (error) reportCloudError(collection, error);
    }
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
    localStorage.setItem(table, JSON.stringify(rows));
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
    localStorage.setItem(key, JSON.stringify(value));
    if (supabaseClient && CLOUD_VALUES.includes(key)) {
      const { error } = await supabaseClient.rpc('nx_upsert', { p_table: 'next_settings', p_id: key, p_patch: { value } });
      if (error) reportCloudError('next_settings', error);
    }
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
  async function eraseUser(userId) {
    if (supabaseClient) {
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
      ...(minor ? {} : { approved: true, approvedAt: Date.now(), approvedBy: me?.name || '' }),
    });
    localStorage.setItem('next_users', JSON.stringify(users));
    return { id, minor };
  }

  return { getAll, getOne, save, remove, getValue, setValue, syncFromCloud, pullTable, uploadPhoto, guardianConsent, eraseUser, createAccount };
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