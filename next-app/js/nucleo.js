// Next · base: sessão, permissões, dados, modais, feed e agenda
// Arquivo carregado por next.html; a ordem dos <script> importa.

const authApi = typeof NextAuth !== "undefined" ? NextAuth : null;
const dbApi = typeof NextDB !== "undefined" ? NextDB : null;
const currentUser = authApi?.currentUser();

// ── Toast ──────────────────────────────────────────
// Mensagem de "deu certo" só aparece depois que o servidor confirma as gravações em andamento.
function toast(msg, type = 'info', duration = 3200) {
  if ((type === 'success' || type === 'info') && dbApi?.hasPendingWrites?.()) {
    dbApi.writesSettled().then(ok => { if (ok) showToast(msg, type, duration); });
    return;
  }
  showToast(msg, type, duration);
}

function showToast(msg, type, duration) {
  const container = document.getElementById('toastContainer');
  if (!container) { console.log('[toast]', msg); return; }

  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);

  const remove = () => {
    el.classList.add('removing');
    el.addEventListener('animationend', () => el.remove(), { once: true });
  };

  const timer = setTimeout(remove, duration);
  el.addEventListener('click', () => { clearTimeout(timer); remove(); });
}

const SAVE_FAILED = 'Não foi salvo. O que você preencheu continua aqui: tente de novo.';

// Envia um formulário: trava o botão, espera o servidor e devolve true só se gravou.
async function submitWrite(form, message, write) {
  const btn = form?.querySelector('[type=submit], button:not([type])');
  if (btn) btn.disabled = true;
  if (message) message.textContent = 'Salvando...';
  let saved = null;
  try { saved = await write(); } catch (e) { console.error('[gravação]', e); }
  if (btn) btn.disabled = false;
  if (!saved && message) message.textContent = SAVE_FAILED;
  return Boolean(saved);
}

// Mensagem que não chegou ao servidor volta para o campo (se a pessoa não começou outra).
function keepTextOnFailure(sending, input, text) {
  Promise.resolve(sending).then(saved => { if (saved === null && input && !input.value) input.value = text; });
}


// ── Modal de escolha (várias opções, sem "Cancelar/Confirmar" fixos) ──
function showChoiceModal(message, choices) {
  const overlay = document.createElement('div');
  overlay.style.cssText = [
    'position:fixed','inset:0','z-index:99990',
    'background:rgba(8,12,24,0.72)','backdrop-filter:blur(4px)',
    'display:grid','place-items:center','padding:20px',
    'animation:overlayIn 220ms ease forwards'
  ].join(';');

  const box = document.createElement('div');
  box.style.cssText = [
    'background:var(--surface)','border-radius:16px','padding:24px 22px',
    'width:min(380px,100%)','display:grid','gap:16px',
    'box-shadow:0 40px 100px rgba(0,0,0,0.35)',
    'animation:modalUp 300ms cubic-bezier(0.16,1,0.3,1) forwards'
  ].join(';');

  const msg = document.createElement('p');
  msg.style.cssText = 'margin:0;font-size:0.96rem;font-weight:600;color:var(--ink);line-height:1.5;';
  msg.textContent = message;

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-direction:column;gap:8px;';

  const close = () => {
    overlay.style.animation = 'toastOut 220ms ease forwards';
    overlay.addEventListener('animationend', () => overlay.remove(), { once: true });
  };

  choices.forEach((choice) => {
    const btn = document.createElement('button');
    btn.textContent = choice.label;
    btn.type = 'button';
    btn.style.cssText = choice.primary
      ? 'min-height:44px;padding:0 18px;border-radius:10px;border:0;background:var(--blue);color:#fff;font-family:inherit;font-weight:800;cursor:pointer;font-size:0.9rem;'
      : 'min-height:44px;padding:0 18px;border-radius:10px;border:1.5px solid var(--line);background:transparent;color:var(--ink);font-family:inherit;font-weight:700;cursor:pointer;font-size:0.9rem;';
    btn.addEventListener('click', () => { close(); choice.onClick?.(); });
    row.appendChild(btn);
  });

  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  box.append(msg, row);
  overlay.append(box);
  document.body.appendChild(overlay);
}

// ── Modal de confirmação (substitui window.confirm) ──
function showConfirm(message, onConfirm, onCancel) {
  const overlay = document.createElement('div');
  overlay.style.cssText = [
    'position:fixed','inset:0','z-index:99990',
    'background:rgba(8,12,24,0.72)','backdrop-filter:blur(4px)',
    'display:grid','place-items:center','padding:20px',
    'animation:overlayIn 220ms ease forwards'
  ].join(';');

  const box = document.createElement('div');
  box.style.cssText = [
    'background:var(--surface)','border-radius:16px','padding:24px 22px',
    'width:min(360px,100%)','display:grid','gap:16px',
    'box-shadow:0 40px 100px rgba(0,0,0,0.35)',
    'animation:modalUp 300ms cubic-bezier(0.16,1,0.3,1) forwards'
  ].join(';');

  const msg = document.createElement('p');
  msg.style.cssText = 'margin:0;font-size:0.96rem;font-weight:600;color:var(--ink);line-height:1.5;';
  msg.textContent = message;

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;';

  const cancelBtn = document.createElement('button');
  cancelBtn.textContent = 'Cancelar';
  cancelBtn.style.cssText = [
    'min-height:42px','padding:0 18px','border-radius:10px',
    'border:1.5px solid var(--line)','background:transparent',
    'color:var(--muted)','font-family:inherit','font-weight:700',
    'cursor:pointer','font-size:0.88rem'
  ].join(';');

  const confirmBtn = document.createElement('button');
  confirmBtn.textContent = 'Confirmar';
  confirmBtn.style.cssText = [
    'min-height:42px','padding:0 20px','border-radius:10px',
    'border:0','background:#dc2626','color:#fff',
    'font-family:inherit','font-weight:800','cursor:pointer','font-size:0.88rem'
  ].join(';');

  const close = () => {
    overlay.style.animation = 'toastOut 220ms ease forwards';
    overlay.addEventListener('animationend', () => overlay.remove(), { once: true });
  };

  cancelBtn.addEventListener('click', () => { close(); onCancel?.(); });
  confirmBtn.addEventListener('click', () => { close(); onConfirm(); });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) { close(); onCancel?.(); } });

  row.append(cancelBtn, confirmBtn);
  box.append(msg, row);
  overlay.append(box);
  document.body.appendChild(overlay);
  confirmBtn.focus();
}

// ── Detector offline ──
function initOfflineDetector() {
  const banner = document.getElementById('offlineBanner');
  if (!banner) return;

  function update() {
    banner.classList.toggle('visible', !navigator.onLine);
    if (!navigator.onLine) {
      toast('Sem conexão. O que você enviar agora não será salvo.', 'warn', 5000);
    } else {
      toast('Conexão restaurada! ✓', 'success', 2500);
    }
  }

  window.addEventListener('offline', update);
  window.addEventListener('online',  update);

  // Checa no boot silenciosamente (sem toast)
  if (!navigator.onLine) banner.classList.add('visible');
}

if (!currentUser) {
  window.location.href = "index.html";
  throw new Error("Sessao nao encontrada");
}

const roleLabels = {
  jovem: "Jovem",
  responsavel: "Responsável",
  lider: "Líder",
  sublider: "Coordenador",
  pastor: "Pastor",
  missionaria: "Missionária",
  admin: "Administrador",
};

// Cargos de liderança: aparecem no "Falar com a liderança" (o servidor usa a mesma regra).
const LEADER_ROLES = ["lider", "pastor", "missionaria", "admin"];

// Líderes do chat: contas de Líder, Pastor e Missionária (Pastor e Missionária primeiro).
function chatLeaders() {
  const order = { pastor: 0, missionaria: 1 };
  return getUsers()
    .filter(u => ["lider", "pastor", "missionaria"].includes(u.role))
    .sort((a, b) => (order[a.role] ?? 2) - (order[b.role] ?? 2) || String(a.name).localeCompare(String(b.name), "pt-BR"));
}

// Foto do líder: a que ele enviou no perfil (sem foto, a tela mostra as iniciais).
function leaderPhotoFor(user) {
  return user?.photo || "";
}

const cultStages = ["inativo", "Louvor", "Pregação", "Apelo", "Finalizado"];

const permissionsByRole = {
  jovem:      ["home", "agenda", "conteudo", "loja", "oracao", "conversa", "biblerats", "perfil", "configuracoes"],
  responsavel:["home", "agenda", "culto", "perfil", "configuracoes"],
  lider:      ["home", "agenda", "culto", "conteudo", "loja", "conversa", "mensagens", "gestao", "biblerats", "perfil", "configuracoes"],
  sublider:   ["home", "agenda", "culto", "conteudo", "loja", "conversa", "mensagens", "gestao", "biblerats", "perfil", "configuracoes"],
  pastor:     ["home", "agenda", "culto", "conteudo", "loja", "conversa", "mensagens", "gestao", "biblerats", "perfil", "configuracoes"],
  missionaria:["home", "agenda", "culto", "conteudo", "loja", "conversa", "mensagens", "gestao", "biblerats", "perfil", "configuracoes"],
  admin:      ["home", "agenda", "culto", "conteudo", "loja", "gestao", "biblerats", "perfil", "configuracoes", "servos"],
};

const functionsMap = {
  Servo: ["Porta", "Recepção", "Suporte", "Ofertório", "Sub Coordenação", "Coordenação"],
  Integracao: ["Integração"],
  Intercessao: ["Intercessor(a) 1", "Intercessor(a) 2", "Intercessor(a) 3", "Intercessor(a) 4", "Intercessor(a) 5", "Intercessor(a) 6", "Intercessor(a) 7", "Intercessor(a) 8", "Intercessor(a) 9", "Intercessor(a) 10", "Coordenação"],
};


const playlists = [
  {
    id: 'pl1',
    title: "Louvor Next 🔥",
    text: "Setlist para chegar no culto cantando junto.",
    description: "A nossa playlist oficial do culto Next! Músicas selecionadas pela equipe de louvor para você adorar em casa, no trajeto e antes do culto. Chegue aquecido e conectado com Deus.",
    tracks: 18,
    duration: "1h 12min",
    emoji: "🎵",
    color: "#2f73f8",
    spotifyUrl: "https://open.spotify.com/playlist/37i9dQZF1DX8FwnYE6PRoc",
    progress: 76
  },
  {
    id: 'pl2',
    title: "Semana com Deus",
    text: "Músicas para devocional e tempo de oração.",
    description: "Uma curadoria especial para acompanhar seus momentos devocionais. Faixas que preparam o coração para ouvir a voz de Deus durante a semana.",
    tracks: 24,
    duration: "1h 38min",
    emoji: "🙏",
    color: "#8b5cf6",
    spotifyUrl: "https://open.spotify.com/playlist/37i9dQZF1DWTl4y3vgJOXW",
    progress: 52
  },
  {
    id: 'pl3',
    title: "Pré-culto",
    text: "Uma seleção rápida para preparar o coração.",
    description: "30 minutos antes do culto, coloca essa playlist. Músicas de adoração e foco para entrar no culto de coração aberto e pronto para receber.",
    tracks: 9,
    duration: "34min",
    emoji: "⚡",
    color: "#c6ff45",
    spotifyUrl: "https://open.spotify.com/playlist/37i9dQZF1DX1s9knjP51Oa",
    progress: 34
  },
  {
    id: 'pl4',
    title: "Pós-culto",
    text: "Músicas para continuar refletindo após o culto.",
    description: "Depois do culto, mantenha a conexão com Deus. Essa playlist tem músicas mais calmas e reflexivas para você meditar no que foi vivido durante o culto e levar a presença de Deus para o resto da semana.",
    tracks: 31,
    duration: "2h 04min",
    emoji: "🎤",
    color: "#f59e0b",
    spotifyUrl: "https://open.spotify.com/playlist/37i9dQZF1DX186v583rmzp",
    progress: 88
  },
];

const planos = [
  {
    id: 'plan1',
    title: "7 dias em Provérbios",
    text: "Sabedoria para escola, família e amizades.",
    description: "Um plano de leitura para quem quer desenvolver sabedoria prática para o dia a dia. Cada dia traz um capítulo de Provérbios com uma reflexão curta sobre como aplicar na sua vida.",
    days: 7,
    emoji: "📖",
    color: "#f59e0b",
    tag: "Sabedoria",
    verses: [
      { day: 1, ref: "Provérbios 1:1-7", theme: "O início da sabedoria" },
      { day: 2, ref: "Provérbios 3:5-6", theme: "Confiar no Senhor" },
      { day: 3, ref: "Provérbios 4:20-27", theme: "Guardar o coração" },
      { day: 4, ref: "Provérbios 6:6-11", theme: "Diligência e trabalho" },
      { day: 5, ref: "Provérbios 12:1-11", theme: "Disciplina e amor" },
      { day: 6, ref: "Provérbios 17:17-28", theme: "Amizade verdadeira" },
      { day: 7, ref: "Provérbios 31:10-31", theme: "Caráter e fidelidade" },
    ],
    progress: 43
  },
  {
    id: 'plan2',
    title: "Identidade em Cristo",
    text: "Leituras curtas para lembrar quem você é em Deus.",
    description: "Quem você é não depende do que o mundo diz. Este plano vai te reconectar com sua identidade como filho(a) de Deus através de versículos poderosos e reflexões práticas.",
    days: 5,
    emoji: "✨",
    color: "#8b5cf6",
    tag: "Identidade",
    verses: [
      { day: 1, ref: "Efésios 1:3-6", theme: "Escolhidos antes da criação" },
      { day: 2, ref: "João 1:12-13", theme: "Filhos de Deus" },
      { day: 3, ref: "2 Coríntios 5:17", theme: "Nova criação" },
      { day: 4, ref: "Romanos 8:14-17", theme: "Herdeiros de Deus" },
      { day: 5, ref: "Colossenses 3:1-4", theme: "Escondidos em Cristo" },
    ],
    progress: 18
  },
  {
    id: 'plan3',
    title: "Evangelho de Marcos",
    text: "Um passo por dia acompanhando Jesus.",
    description: "O Evangelho de Marcos é o mais dinâmico dos quatro. Acompanhe Jesus em ação — milagres, ensinamentos e o caminho até a cruz — em 16 dias de leitura intensa e transformadora.",
    days: 16,
    emoji: "🦁",
    color: "#10b981",
    tag: "Evangelhos",
    verses: [
      { day: 1, ref: "Marcos 1:1-20", theme: "O começo do evangelho" },
      { day: 2, ref: "Marcos 1:21-45", theme: "Autoridade de Jesus" },
      { day: 3, ref: "Marcos 2:1-17", theme: "Cura e perdão" },
      { day: 4, ref: "Marcos 3:1-19", theme: "Os doze discípulos" },
      { day: 5, ref: "Marcos 4:1-34", theme: "Parábola do semeador" },
      { day: 6, ref: "Marcos 4:35-5:20", theme: "Jesus acalma a tempestade" },
      { day: 7, ref: "Marcos 6:1-29", theme: "Rejeição e missão" },
      { day: 8, ref: "Marcos 6:30-56", theme: "Cinco mil alimentados" },
    ],
    progress: 61
  },
  {
    id: 'plan4',
    title: "Ansiedade & Fé",
    text: "O que a Bíblia diz sobre ansiedade e como vencer.",
    description: "Para quem enfrenta ansiedade no cotidiano, este plano traz versículos terapêuticos e reflexões sobre como a fé transforma nosso estado emocional. 7 dias de paz.",
    days: 7,
    emoji: "🕊️",
    color: "#2f73f8",
    tag: "Saúde Mental",
    verses: [
      { day: 1, ref: "Filipenses 4:6-7", theme: "A paz que excede o entendimento" },
      { day: 2, ref: "Mateus 6:25-34", theme: "Não se preocupe" },
      { day: 3, ref: "Salmo 46:1-11", theme: "Deus é o nosso refugio" },
      { day: 4, ref: "1 Pedro 5:6-7", theme: "Lançar toda ansiedade sobre Ele" },
      { day: 5, ref: "Isaías 41:10", theme: "Não temas" },
      { day: 6, ref: "João 14:27", theme: "Paz eu vos deixo" },
      { day: 7, ref: "Romanos 8:28", theme: "Todas as coisas cooperam" },
    ],
    progress: 0
  },
];

const pageTitle = document.querySelector("#pageTitle");
const navButtons = [...document.querySelectorAll("[data-target]")];
const views = [...document.querySelectorAll(".view")];


let profilePhotoData = "";
let chatTargetName = "";
let chatTargetId = "";
let chatSearchTerm = "";
let currentAgendaFilter = 'todos';
let selectedThreadId = "";

// O cargo é uma identificação. A administração vem do acesso ministerial.
function canManage() {
  return getMinistryAccess().level === 'geral';
}

function canSeeServantStatus() {
  return ['geral','coordenacao'].includes(getMinistryAccess().level);
}

function hasTeam(user = currentUser) {
  return !!user.hasServo && servantCoordIds(user).length > 0;
}

// Conta aprovada: vê a lista completa de pessoas (o servidor aplica a mesma regra).
function isApprovedAccount(user = currentUser) {
  return USE_MOCK_DB || ['lider', 'sublider', 'pastor', 'missionaria', 'admin'].includes(user.role)
    || !!user.approved || !!user.ministryAccess
    || (user.servoType || []).length > 0;
}

// ── Ordenação de pessoas (Fichas e Montar Escalas) ──
// Data de nascimento (birthday AAAA-MM-DD); sem ela, estima pela idade informada.
function birthDateOf(user) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(user?.birthday || ''));
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const age = Number(user?.age);
  if (String(user?.age ?? '') !== '' && Number.isFinite(age)) {
    const d = new Date(); d.setFullYear(d.getFullYear() - age); return d;
  }
  return null;
}

// Faz 18 anos nos próximos 3 meses (só com data de nascimento completa).
function isAlmostDeep(user) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(user?.birthday || ''))) return false;
  const birth = birthDateOf(user);
  const eighteen = new Date(birth.getFullYear() + 18, birth.getMonth(), birth.getDate());
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const limit = new Date(today); limit.setMonth(limit.getMonth() + 3);
  return eighteen > today && eighteen <= limit;
}

function almostDeepBadge() {
  return '<span class="occurrence-badge" style="background:rgba(249,115,22,0.14);color:#c2410c;border:1px solid rgba(249,115,22,0.45);">Quase DEEP</span>';
}

const PEOPLE_SORT_OPTIONS = [['az', 'Ordem alfabética (A-Z)'], ['velhos', 'Mais velhos primeiro'], ['novos', 'Mais novos primeiro']];

// mode: 'az' | 'velhos' | 'novos'. Quem não tem idade informada vai para o fim, em ordem alfabética.
function sortPeople(list, mode = 'az') {
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR', { sensitivity: 'base' });
  if (mode !== 'velhos' && mode !== 'novos') return [...list].sort(byName);
  return [...list].sort((a, b) => {
    const da = birthDateOf(a), db = birthDateOf(b);
    if (!da || !db) return (!da - !db) || byName(a, b);
    return (mode === 'velhos' ? da - db : db - da) || byName(a, b);
  });
}

// Presenças e ocorrências: só liderança (líder, coordenador, pastor, missionária) e quem tem acesso ministerial.
function canSeeAttendance(user = currentUser) {
  return ['lider', 'sublider', 'pastor', 'missionaria', 'admin'].includes(user?.role) || !!getMinistryAccess().level;
}

function canManageAll() {
  return ["pastor", "missionaria", "admin"].includes(currentUser.role);
}

function hasCompletedRequiredJourney(userId) {
  const data = getJourneyData(userId);
  return ["descubra", "avance", "fundamentos"].every((stepId) => Boolean(data[stepId]));
}

function hasServingAccess(user = currentUser) {
  if (!user) return false;
  if(user.role==='jovem'&&dbApi.getOne('next_servo_files',user.id)?.periods?.length)return true;
  if (user.hasServo) return true;
  return user.role === "jovem" && hasCompletedRequiredJourney(user.id);
}

// Liderança, coordenadores, pastor e missionária não precisam da Jornada da Vida
// (certificados) para servir: o perfil deles mostra o acesso no lugar das conquistas.
function isJourneyExempt(user = currentUser) {
  if (!user) return false;
  if (["lider", "sublider", "pastor", "missionaria", "admin"].includes(user.role)) return true;
  return user.id === currentUser?.id && Boolean(getMinistryAccess().level);
}

function allowedViews() {
  const base = new Set(permissionsByRole[currentUser.role] || permissionsByRole.jovem);
  const { level } = getMinistryAccess();
  base.delete('gestao');
  base.delete('servos');
  if (hasServingAccess()) base.add('servir');
  if (hasTeam() || level) {
    base.add('servos');
    base.add('grupos');
  }
  if (level === 'geral' || level === 'coordenacao') {
    base.add('gestao');
    base.add('escalas');
  }
  if (isYouthLeader()) base.add('jovens');
  if (canSeeCells()) base.add('celula');
  return [...base];
}

function canView(target) {
  return allowedViews().includes(target);
}

// Preserva registros históricos no armazenamento. Não reclassificar escalas nem relatórios antigos.
function archivedTeam(id) {
  return ['Midia', 'Louvor', 'Apoio'].includes(id);
}
function getAll(collection, fallback = []) {
  const items = dbApi?.getAll(collection) || [];
  // Escala gravada em formato antigo (ou parcial) chega sem a lista de pessoas: usa lista vazia.
  if (collection === 'next_scales') return items.filter(x => !archivedTeam(x.dept))
    .map(s => (Array.isArray(s.assignments) ? s : { ...s, assignments: [] }));
  if (collection === 'next_applications') return items.filter(x => !archivedTeam(x.dept));
  if (collection === 'next_attendance') {
    const hidden = new Set(dbApi.getAll('next_scales').filter(x => archivedTeam(x.dept)).map(x => x.id));
    return items.filter(a => !hidden.has(a.scaleId));
  }
  return items.length ? items : fallback;
}

function saveItem(collection, item) {
  if(collection==='next_users'&&item.id&&!item.createdAt){
    const before=dbApi.getOne(collection,item.id);
    if(before?.createdAt)item={...item,createdAt:before.createdAt};
  }
  return dbApi?.save(collection, item);
}

function setValue(key, value) {
  return dbApi?.setValue(key, value);
}

function getValue(key, fallback) {
  return dbApi?.getValue(key, fallback) ?? fallback;
}

function uniqueById(items) {
  const seen = new Set();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function getUsers() {
  return uniqueById(authApi?.getMockUsers?.() || []).map(u => {
    // O diretório esconde o ano de nascimento ("0000-MM-DD"): nesse caso não há idade.
    if(u.birthday&&!u.birthday.startsWith('0000'))u={...u,age:ageNext(u.birthday)};
    if (!u.servoType?.length) return u;
    const servoType = servantCoordIds(u);
    return {...u, servoType, hasServo: Boolean(u.hasServo && servoType.length)};
  });
}

function getPosts() {
  return getAll("next_posts", []).slice()
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)).slice(0, 4);
}

// Agenda da pessoa: eventos publicados + os encontros da célula dela (celulas.js).
function getEvents() {
  return [...getAll("next_events", []).filter((event) => !event.isCellEvent && audienceAllowed(event.audience)), ...myCellEvents()];
}

function getProducts() {
  return getAll("next_products", []).filter((product) => product.available !== false);
}

const CONTENT_COLLECTIONS = {
  playlists: "next_playlists",
  planos: "next_planos",
};

function canManageContent() {
  return canManage();
}

function getContentItems(collection, defaults = []) {
  const saved = dbApi?.getAll(collection) || [];
  return uniqueById([...saved, ...defaults]).filter((item) => !item.deleted);
}

function getPlaylists() {
  return getContentItems(CONTENT_COLLECTIONS.playlists, playlists);
}

function getPlanos() {
  return getContentItems(CONTENT_COLLECTIONS.planos, planos);
}

function cleanContentText(value, maxLength = 500) {
  return String(value || "").replace(/[<>]/g, "").trim().slice(0, maxLength);
}

function normalizeContentColor(value, fallback = "#2f73f8") {
  const color = String(value || "").trim();
  return /^#[0-9a-f]{6}$/i.test(color) ? color : fallback;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

function getPlaylistUrl(item) {
  return item.url || item.spotifyUrl || item.youtubeUrl || "";
}

function getPlaylistProvider(item) {
  const url = getPlaylistUrl(item).toLowerCase();
  if (url.includes("spotify.com")) return "Spotify";
  if (url.includes("youtube.com") || url.includes("youtu.be")) return "YouTube";
  return "playlist";
}

function isAcceptedPlaylistUrl(url) {
  try {
    const parsed = new URL(String(url || "").trim());
    const host = parsed.hostname.replace(/^www\./, "");
    return parsed.protocol === "https:" &&
      (host.includes("spotify.com") || host.includes("youtube.com") || host === "youtu.be");
  } catch {
    return false;
  }
}

function formatPlaylistMeta(item) {
  const parts = [];
  if (item.tracks) parts.push(`${item.tracks} músicas`);
  if (item.duration) parts.push(item.duration);
  return parts.join(" · ") || `Disponível no ${getPlaylistProvider(item)}`;
}

function parsePlanVerses(raw) {
  return String(raw || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const [refPart, ...themeParts] = line.split("|");
      const ref = cleanContentText(refPart, 120);
      const theme = cleanContentText(themeParts.join("|"), 180) || ref;
      return { day: index + 1, ref, theme };
    })
    .filter((verse) => verse.ref);
}

function formatPlanVersesInput(plan) {
  return (plan.verses || []).map((verse) => `${verse.ref} | ${verse.theme}`).join("\n");
}

function getMessages() {
  return getAll("next_messages", []);
}

function getPrayers() {
  return getAll("next_prayers", []);
}

function initials(name) {
  return String(name || "JV")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function slug(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function formatAudience(audience) {
  const labels = {
    geral: "Geral",
    jovens: "Jovens",
    responsaveis: "Responsaveis",
    lideres: "Lideres",
  };
  return labels[audience] || audience || "Geral";
}

function formatServoType(types) {
  const access = getMinistryAccess();
  const ids = servantCoordIds({servoType: types}).filter(id => access.level !== "coordenacao" || access.coordIds.includes(id));
  if (!ids.length) return "Sem equipe";
  const names = ids.map(coordName);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}` : names[0];
}

function audienceAllowed(audience) {
  const value = audience || "geral";
  if (canManage() || canManageAll() || currentUser.role === "lider") return true;
  if (value === "servos") return hasTeam() || canUseMinistryTools();
  if (currentUser.role === "responsavel") return ["geral", "responsaveis", "jovens"].includes(value);
  return ["geral", "jovens"].includes(value);
}


function formatTimeAgo(timestamp) {
  if (!timestamp) return "agora";
  const diff = Date.now() - timestamp;
  if (diff < 60000) return "agora";
  if (diff < 3600000) return `${Math.round(diff / 60000)}min`;
  const hours = Math.round(diff / 3600000);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

const LAST_SEEN_KEY = `next_last_seen_msgs:${currentUser?.id}`;

function getLastSeenTimestamp() {
  return Number(localStorage.getItem(LAST_SEEN_KEY)) || 0;
}

function markMessagesAsSeen() {
  localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
  updateUnreadBadge();
}

function updateUnreadBadge() {
  const lastSeen = getLastSeenTimestamp();
  const navConversa = document.querySelector('.nav-item[data-target="conversa"]');
  if (!navConversa) return;

  // Conta mensagens para mim que chegaram depois do último acesso
  const unread = getMessages().filter(m => {
    if (m.senderId === currentUser.id) return false; // próprias não contam
    const { youthId, leaderId } = threadParts(m.threadId);
    const relevant = LEADER_ROLES.includes(currentUser.role) ? leaderId === currentUser.id : youthId === currentUser.id;
    return relevant && m.createdAt > lastSeen;
  }).length;

  // Remove badge anterior (o selo de oração respondida, no mesmo item, é tratado à parte)
  navConversa.querySelector('.nav-badge:not(.prayer-badge)')?.remove();

  if (unread > 0) {
    const badge = document.createElement('span');
    badge.className = 'nav-badge';
    badge.textContent = unread > 9 ? '9+' : String(unread);
    navConversa.appendChild(badge);
  }
}

// ADICIONAR após updateUnreadBadge()
const LAST_SEEN_PRAYER_KEY = `next_last_seen_prayer:${currentUser?.id}`;

// Oração e Conversar ficam na mesma aba do menu ("Falar com a liderança"): o aviso de
// resposta aparece no item do menu e no botão "Pedido de oração" dentro da aba.
function updatePrayerBadge() {
  const targets = document.querySelectorAll('.nav-item[data-target="conversa"], .view-switch-btn[data-target="oracao"]');
  if (!targets.length) return;

  const lastSeen = Number(localStorage.getItem(LAST_SEEN_PRAYER_KEY)) || 0;
  const hasUnread = getPrayers().some(p =>
    p.senderId === currentUser.id && p.reply && (p.repliedAt || 0) > lastSeen
  );

  targets.forEach(target => {
    target.querySelector('.prayer-badge')?.remove();
    if (!hasUnread) return;
    const badge = document.createElement('span');
    badge.className = 'nav-badge prayer-badge';
    badge.textContent = '!';
    badge.title = 'Seu pedido de oração foi respondido';
    target.appendChild(badge);
  });
}

function markPrayerAsSeen() {
  localStorage.setItem(LAST_SEEN_PRAYER_KEY, String(Date.now()));
  updatePrayerBadge();
}

function toggleMenu(open) {
  const mobile = window.matchMedia('(max-width:980px)').matches;
  const expanded = mobile && !!open;
  document.body.classList.toggle('menu-open', expanded);
  const sidebar = document.getElementById('sidebar');
  const btn = document.getElementById('menuToggle');
  btn.setAttribute('aria-expanded', String(expanded));
  sidebar.style.visibility = mobile && !expanded ? 'hidden' : '';
  sidebar.setAttribute('aria-hidden', String(mobile && !expanded));
  if (expanded) sidebar.querySelector('.nav-item.active')?.focus();
}

function setupPermissions() {
  const allowed = new Set(allowedViews());
  for (const btn of navButtons) {
    const show = allowed.has(btn.dataset.target);
    btn.classList.toggle('hidden',!show);
    btn.setAttribute('aria-hidden',String(!show));
    btn.disabled = !show;
  }
  views.forEach(view => view.classList.toggle('blocked-view',!allowed.has(view.id)));
  // Quem também faz pedido de oração vê "Falar com a liderança" com as duas opções;
  // a liderança, que responde em Mensagens, vê só "Conversar".
  applyCellNav();
  const talk = allowed.has('oracao');
  updateConversaNavLabel();
  document.querySelectorAll('.view-switch').forEach(el => { el.hidden = !(talk && allowed.has('conversa')); });
  document.querySelectorAll('.nav-group').forEach(group => {
    group.hidden = !group.querySelector('.nav-item:not(.hidden)');
  });
  const general = canManage();
  const team = canSeeServantStatus();
  document.querySelectorAll('#gestao .panel-form').forEach(panel => {
    const teamOnly = panel.id === 'servoForm' || !!panel.querySelector('#applicationsAdminList');
    panel.classList.toggle('hidden', !(teamOnly ? team : general));
  });
  const heading = document.querySelector('#gestao .section-head h2');
  if (heading) heading.textContent = general ? 'Adicionar conteúdo' : 'Minha equipe';
  const label = document.querySelector('.nav-item[data-target="gestao"]');
  if (label) label.textContent = general ? 'Gestão' : 'Gerir equipe';
  const active = views.find(v => v.classList.contains('active'));
  if (active && !allowed.has(active.id)) setView('home');
}

function setView(target) {
  const nextView = document.getElementById(target);
  if (!nextView || !canView(target)) return;

  views.forEach((view) => view.classList.toggle("active", view.id === target));
  navButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.target === target);
    if (button.dataset.target === target) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });
  // Pedido de oração fica dentro de "Falar com a liderança"
  if (target === "oracao") document.querySelector('.nav-item[data-target="conversa"]')?.classList.add("active");

  pageTitle.textContent = target === "gestao" && !canManage() ? "Gerir equipe" : nextView.dataset.title || "Next";
  const wasOpen = document.body.classList.contains('menu-open');
  toggleMenu(false);
  if (wasOpen) {
    pageTitle.tabIndex = -1;
    pageTitle.focus({preventScroll:true});
    window.scrollTo(0,0);
  }

  if (target === "conversa") {
    markMessagesAsSeen();
    // Garante que o toggle anônimo some para liderança ao abrir a aba
    const isStaff = ["lider", "pastor", "missionaria", "admin"].includes(currentUser.role);
    const anonToggle = document.querySelector(".anon-toggle");
    if (anonToggle) anonToggle.hidden = isStaff;
  }
  if (target === "oracao") markPrayerAsSeen();
  if (target === "grupos") { renderGroupList(); renderGroupChat(); renderChecklist(); }
  if (target === "mensagens") { renderLeaderInbox(); markMessagesAsSeen(); }
  if (target === "gestao") renderAdminLists();
  if (target === "jovens") openYouthView();
  if (target === "celula") openCellsView();
  if (target === "conteudo") renderContent();
  if (target === "culto") renderCultStatus();
  if (target === "perfil") renderPerfil();
  if (target === "escalas") {
    populateScaleEvents();
    renderDynamicScaleFields();
  }
  if (target === "servos") {
    initServoTabs();
    if(document.querySelector('.servos-tab.active')?.dataset.stab==='meu-ministerio')myMinistry();
    renderMyScales();
    renderMyAttendance();
  }
  if (target === "biblerats") renderBibleRats();

  // Fecha o painel de chat mobile ao trocar de aba
  document.querySelectorAll('.chat-layout').forEach(l => closeMobileChat(l));
}

function setupSessionUi() {
  document.querySelector("#roleLabel").textContent = roleLabels[currentUser.role] || "Jovem";
  document.querySelector("#topbarDate").textContent = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  // Esconde botão anônimo para liderança (eles não mandam mensagens anônimas)
  const anonToggle = document.querySelector(".anon-toggle");
  if (anonToggle) {
    const isStaff = ["lider", "pastor", "missionaria", "admin"].includes(currentUser.role);
    anonToggle.style.display = isStaff ? "none" : "";
  }

  // Ajusta label do quick-card de conversa conforme o role
  const isLeader = ["lider", "pastor", "missionaria", "admin"].includes(currentUser.role);
  const conversaCard = document.querySelector('.quick-card[data-target="conversa"]');
  if (conversaCard) {
    const label = conversaCard.querySelector('strong');
    if (label) label.textContent = isLeader ? "Falar com Jovens" : "Falar com Líderes";
  }

  // Ajusta o título da seção de conversa na sidebar também
  updateConversaNavLabel();
}

// Liderança conversa com os jovens; quem também faz pedido de oração vê
// "Falar com a liderança" (Conversar + Pedido de oração na mesma aba).
function updateConversaNavLabel() {
  const label = document.querySelector('.nav-item[data-target="conversa"] .nav-label');
  if (!label) return;
  const isLeader = ["lider", "pastor", "missionaria", "admin"].includes(currentUser.role);
  label.textContent = isLeader ? "Jovens" : canView('oracao') ? "Falar com a liderança" : "Conversar";
}

const WELCOME_VERSES = [
  '"Porque eu sei os planos que tenho para vocês, diz o Senhor, planos de fazê-los prosperar." — Jr 29:11',
  '"Não temas, porque eu sou contigo; não te assombres, porque eu sou teu Deus." — Is 41:10',
  '"Posso todas as coisas naquele que me fortalece." — Fp 4:13',
  '"Confia no Senhor de todo o teu coração e não te estribes no teu próprio entendimento." — Pv 3:5',
  '"Buscai primeiro o reino de Deus e a sua justiça, e todas essas coisas vos serão acrescentadas." — Mt 6:33',
];

function maybeShowWelcome() {
  if (!currentUser?.createdAt) return;
  const isNew = Date.now() - Number(currentUser.createdAt) < 3 * 60 * 1000; // 3 min
  if (!isNew) return;

  const modal = document.getElementById('welcomeModal');
  if (!modal) return;

  document.getElementById('welcomeName').textContent =
    `Bem-vindo(a), ${currentUser.name?.split(' ')[0] || 'jovem'}! 🔥`;
  document.getElementById('welcomeVerse').textContent =
    WELCOME_VERSES[Math.floor(Math.random() * WELCOME_VERSES.length)];

  modal.style.display = 'grid';
  document.getElementById('welcomeClose')?.addEventListener('click', () => { modal.style.display = 'none'; }, { once: true });
}

function renderFeed() {
  const addBtn = document.getElementById('addNoticeBtn');
  if (addBtn) addBtn.hidden = !canPostNotice();
  applyPublishButtons();
  const posts = getPosts();
  const recent = posts.filter(p => Number(p.createdAt) > Date.now() - 7 * 86400000).length;
  const badge = document.getElementById('feedNewBadge');
  if (badge) {
    badge.hidden = !recent;
    badge.textContent = recent === 1 ? '1 novo' : `${recent} novos`;
  }
  document.querySelector("#feedList").innerHTML = !posts.length
    ? '<article class="feed-card feed-empty"><p>Nenhum aviso por enquanto. Quando a liderança publicar, aparece aqui.</p></article>'
    : posts.map(
      (item) => `
        <article class="feed-card">
          <span class="feed-tag">${escapeHtml(item.tag || "Aviso")}</span>
          <div>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.text)}</p>
          </div>
          <span class="feed-time">${item.createdAt ? formatTimeAgo(item.createdAt) : escapeHtml(item.time || "")}</span>
          ${canDeleteNotice(item) ? `<button class="feed-delete" type="button" data-delete-post="${escapeHtml(item.id)}" aria-label="Apagar aviso ${escapeHtml(item.title)}">🗑️</button>` : ""}
        </article>
      `,
    )
    .join("");
}

// Próximo aniversário a partir de hoje (atravessa a virada do ano).
function nextBirthdayInfo(user, today = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(user?.birthday || ''));
  if (!m) return null;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let date = new Date(start.getFullYear(), Number(m[2]) - 1, Number(m[3]));
  if (date < start) date = new Date(start.getFullYear() + 1, Number(m[2]) - 1, Number(m[3]));
  return {
    date,
    inDays: Math.round((date - start) / 86400000),
    turns: date.getFullYear() - Number(m[1]),
  };
}

function whatsappLink(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) digits = '55' + digits;
  return digits.length >= 12 ? `https://wa.me/${digits}` : '';
}

function renderBirthdays() {
  const container = document.querySelector('#birthdayCard');
  if (!container) return;

  // Janela de 7 dias (hoje + 6), inclusive na virada do ano.
  const upcoming = getUsers()
    .map(u => ({ user: u, info: nextBirthdayInfo(u) }))
    .filter(x => x.info && x.info.inDays <= 6)
    .sort((a, b) => a.info.inDays - b.info.inDays || String(a.user.name).localeCompare(String(b.user.name), 'pt-BR'));

  if (!upcoming.length) {
    container.style.display = 'none';
    return;
  }

  container.style.display = 'block';

  // Liderança: lista com nome, dia, idade que completa e atalho para o WhatsApp.
  if (canSeeAttendance()) {
    const when = info => info.inDays === 0 ? 'Hoje 🎉' : info.inDays === 1 ? 'Amanhã'
      : info.date.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
    container.innerHTML = `
      <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
        <span style="font-size:1.4rem;" aria-hidden="true">🎂</span>
        <p class="eyebrow" style="margin:0;">Aniversariantes dos próximos 7 dias</p>
      </div>
      <ul class="birthday-list">
        ${upcoming.map(({ user, info }) => {
          const wa = whatsappLink(user.phone);
          return `<li>
            <div>
              <strong>${escapeHtml(user.name)}</strong>
              <span>${when(info)} · faz ${info.turns} anos</span>
            </div>
            ${wa ? `<a class="birthday-wa" href="${wa}" target="_blank" rel="noopener" aria-label="Mandar mensagem para ${escapeHtml(user.name)} no WhatsApp">WhatsApp</a>` : ''}
          </li>`;
        }).join('')}
      </ul>`;
    return;
  }

  container.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
      <span style="font-size:1.4rem;">🎂</span>
      <div>
        <p class="eyebrow" style="margin:0;">Aniversariantes da semana</p>
        <p style="margin:4px 0 0; font-weight:700; font-size:0.94rem; color:var(--ink);">
          ${upcoming.map(({ user, info }) => `${escapeHtml(String(user.name).split(' ')[0])}${info.inDays === 0 ? ' 🎉' : ` (dia ${info.date.getDate()})`}`).join(' · ')}
        </p>
      </div>
    </div>
  `;
}

const DAILY_VERSES = [
  { text: '“Porque sou eu que conheço os planos que tenho para vocês”, diz o Senhor, “planos de fazê-los prosperar e não de causar dano, planos de dar a vocês esperança e um futuro.”', ref: 'Jr 29:11' },
  { text: 'Por isso não tema, pois estou com você; não tenha medo, pois sou o seu Deus. Eu o fortalecerei e o ajudarei; eu o segurarei com a minha mão direita vitoriosa.', ref: 'Is 41:10' },
  { text: 'Tudo posso naquele que me fortalece.', ref: 'Fp 4:13' },
  { text: 'Confie no Senhor de todo o seu coração e não se apóie em seu próprio entendimento;', ref: 'Pv 3:5' },
  { text: 'Busquem, pois, em primeiro lugar o Reino de Deus e a sua justiça, e todas essas coisas serão acrescentadas a vocês.', ref: 'Mt 6:33' },
  { text: 'O Senhor é o meu pastor; de nada terei falta.', ref: 'Sl 23:1' },
  { text: 'Sejam fortes e corajosos. Não tenham medo nem fiquem apavorados por causa deles, pois o Senhor, o seu Deus, vai com vocês; nunca os deixará, nunca os abandonará.', ref: 'Dt 31:6' },
  { text: 'O amor é paciente, o amor é bondoso. Não inveja, não se vangloria, não se orgulha.', ref: '1 Co 13:4' },
  { text: 'Finalmente, irmãos, tudo o que for verdadeiro, tudo o que for nobre, tudo o que for correto, tudo o que for puro, tudo o que for amável, tudo o que for de boa fama, se houver algo de excelente ou digno de louvor, pensem nessas coisas.', ref: 'Fp 4:8' },
  { text: 'Alegrem-se sempre no Senhor. Novamente direi: Alegrem-se!', ref: 'Fp 4:4' },
  { text: 'Deleite-se no Senhor, e ele atenderá aos desejos do seu coração.', ref: 'Sl 37:4' },
  { text: 'O Senhor protege os simples; quando eu já estava sem forças, ele me salvou.', ref: 'Sl 116:6' },
  { text: 'Porque Deus tanto amou o mundo que deu o seu Filho Unigênito, para que todo o que nele crer não pereça, mas tenha a vida eterna.', ref: 'Jo 3:16' },
  { text: 'Toda a Escritura é inspirada por Deus e útil para o ensino, para a repreensão, para a correção e para a instrução na justiça,', ref: '2 Tm 3:16' },
  { text: 'O Senhor é a minha luz e a minha salvação; de quem terei temor? O Senhor é o baluarte da minha vida; de quem terei medo?', ref: 'Sl 27:1' },
  { text: 'Eles responderam: “Creia no Senhor Jesus e serão salvos, você e os de sua casa”.', ref: 'At 16:31' },
  { text: 'Nada façam por ambição egoísta ou por vaidade, mas por humildade considerem os outros superiores a vocês mesmos.', ref: 'Fp 2:3' },
  { text: '“Venham a mim, todos os que estão cansados e sobrecarregados, e eu darei descanso a vocês.”', ref: 'Mt 11:28' },
  { text: 'Não se amoldem ao padrão deste mundo, mas transformem-se pela renovação da sua mente, para que sejam capazes de experimentar e comprovar a boa, agradável e perfeita vontade de Deus.', ref: 'Rm 12:2' },
  { text: 'Pois Deus não nos deu um espírito de covardia, mas de poder, de amor e de equilíbrio.', ref: '2 Tm 1:7' },
  { text: 'Mas aqueles que esperam no Senhor renovam as suas forças. Voam alto como águias; correm e não ficam exaustos, andam e não se cansam.', ref: 'Is 40:31' },
  { text: 'O Senhor o protegerá de todo o mal, ele protegerá a sua vida.', ref: 'Sl 121:7' },
  { text: 'Finalmente, fortaleçam-se no Senhor e na força do seu poder.', ref: 'Ef 6:10' },
  { text: 'O ladrão vem apenas para roubar, matar e destruir; eu vim para que tenham vida, e a tenham plenamente.', ref: 'Jo 10:10' },
  { text: 'Estou convencido de que aquele que começou boa obra em vocês vai completá-la até o dia de Cristo Jesus.', ref: 'Fp 1:6' },
  { text: 'Graça e paz lhes sejam multiplicadas, pelo pleno conhecimento de Deus e de Jesus, o nosso Senhor.', ref: '2 Pe 1:2' },
  { text: 'Não se amoldem ao padrão deste mundo, mas transformem-se pela renovação da sua mente...', ref: 'Rm 12:2' }, // Nota: No seu array original o Rm 12:2 estava repetido, mantive o mesmo padrão com o texto NVI.
  { text: 'A tua palavra é lâmpada que ilumina os meus passos e luz que clareia o meu caminho.', ref: 'Sl 119:105' },
  { text: 'Dêm graças em todas as circunstâncias, pois esta é a vontade de Deus para vocês em Cristo Jesus.', ref: '1 Ts 5:18' },
  { text: 'Tudo o que fizerem, façam de todo o coração, como para o Senhor, e não para os homens,', ref: 'Cl 3:23' },
];

function renderDailyVerse() {
  const el = document.getElementById('dailyVerseCard');
  if (!el) return;
  const verse = DAILY_VERSES[new Date().getDate() % DAILY_VERSES.length];
  el.innerHTML = `
    <div style="display:flex; gap:12px; align-items:flex-start;">
      <span style="font-size:1.5rem; flex-shrink:0; margin-top:2px;">📖</span>
      <div>
        <p class="eyebrow" style="margin:0 0 5px; color:var(--blue);">Palavra do dia</p>
        <p style="margin:0 0 6px; font-size:0.92rem; font-weight:500; line-height:1.6; color:var(--ink); font-style:italic;">
          "${verse.text}"
        </p>
        <span style="font-size:0.78rem; font-weight:800; color:var(--blue);">— ${verse.ref}</span>
      </div>
    </div>
  `;
}

function renderAgendaFilterOptions() {
  const filterEl = document.querySelector("#agendaFilter");
  if (!filterEl) return;

  if (currentUser.role === "jovem" && !hasTeam() && !canUseMinistryTools()) {
    filterEl.style.display = "none";
    return;
  }

  let options = `<option value="todos">Filtro: Todos</option>`;
  
  if (canManage() || canManageAll() || currentUser.role === "lider") {
    options += `
      <option value="geral">Geral</option>
      <option value="jovens">Jovens</option>
      <option value="responsaveis">Responsáveis</option>
      <option value="servos">Servos</option>
      <option value="lideres">Líderes</option>
    `;
  } else if (currentUser.role === "responsavel") {
    options += `
      <option value="geral">Geral</option>
      <option value="jovens">Jovens</option>
      <option value="responsaveis">Responsáveis</option>
    `;
  } else if (hasTeam() || canUseMinistryTools()) {
    options += `
      <option value="geral">Geral</option>
      <option value="jovens">Jovens</option>
      <option value="servos">Servos</option>
    `;
  }

  filterEl.innerHTML = options;
  filterEl.value = currentAgendaFilter;
}

// Mês aberto na Agenda (0 = atual) e evento selecionado, mantidos quando a tela se redesenha.
const agendaState = { offset: 0, selectedId: null };

function agendaMonthStart() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + agendaState.offset, 1);
}

// Abre a Agenda no mês da data indicada.
function showAgendaMonth(date) {
  const now = new Date();
  agendaState.offset = (date.getFullYear() - now.getFullYear()) * 12 + date.getMonth() - now.getMonth();
  renderCalendar();
}

function eventWeekDay(item) {
  return item.weekDay || new Date(parseEventDate(item)).toLocaleDateString('pt-BR', { weekday: 'long' });
}

function renderCalendar() {
  const month = agendaMonthStart();
  const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const today = new Date().setHours(0, 0, 0, 0);
  const events = getEvents()
    .filter(ev => currentAgendaFilter === 'todos' || (ev.audience || 'geral') === currentAgendaFilter)
    .filter(ev => { const at = parseEventDate(ev); return at >= month.getTime() && at < monthEnd.getTime(); })
    .sort((a, b) => eventStartMs(a) - eventStartMs(b));
  const eventDays = new Set(events.map((event) => String(event.date)));

  // Mantém o evento que a pessoa abriu; senão, o próximo a acontecer.
  let activeIndex = events.findIndex(ev => ev.id === agendaState.selectedId);
  if (activeIndex < 0) activeIndex = events.findIndex(ev => parseEventDate(ev) >= today);
  if (activeIndex < 0) activeIndex = events.length ? 0 : -1;
  const activeDay = events[activeIndex]?.date || (agendaState.offset === 0 ? String(new Date().getDate()) : '');

  document.querySelector("#agendaMonthLabel").textContent = month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  document.querySelector("#calendarStrip").innerHTML = Array.from({ length: new Date(monthEnd - 1).getDate() }, (_, index) => {
    const day = String(index + 1);
    const weekday = new Date(month.getFullYear(), month.getMonth(), index + 1).toLocaleDateString("pt-BR", {
      weekday: "short",
    });
    return `
      <button class="day-chip ${day === String(activeDay) ? "active" : ""}" type="button" data-day="${day}">
        <span>${weekday}</span>
        ${day}
        ${eventDays.has(day) ? '<span class="event-dot"></span>' : ""}
      </button>
    `;
  }).join("");

  document.querySelector("#agendaList").innerHTML = events.length
    ? events
        .map(
          (item, index) => `
            <button class="agenda-card ${index === activeIndex ? "active" : ""}" type="button" data-agenda-index="${index}" data-day="${escapeHtml(item.date)}">
              <div class="agenda-date">${escapeHtml(item.date)}</div>
              <div>
                <h3>${escapeHtml(item.title)}</h3>
                <p>${escapeHtml(eventWeekDay(item))} às ${escapeHtml(item.time || "--")} · ${escapeHtml(item.text || item.detail || "")}</p>
              </div>
              <span class="agenda-audience">${formatAudience(item.audience)}</span>
            </button>
          `,
        )
        .join("")
    : `<article class="agenda-detail"><h3>Nenhum evento neste mês</h3><p>Quando a liderança adicionar algo, aparece aqui.</p></article>`;

  _lastFilteredEvents = events;
  renderAgendaDetail(activeIndex);
}

// ── Início: próximos encontros ──
// O destaque mostra o que vem a seguir na Agenda (para o perfil de cada um) e roda entre
// até 3 itens dos próximos 14 dias. Sábado sem culto nem outro evento na Agenda vira um recado animado.
const NO_CULTO_MESSAGES = [
  ['Pausa pra recarregar! 🔋', 'Aproveite pra descansar e curtir a família.'],
  ['A chama continua acesa! 🔥', 'Que tal chamar um amigo pra orar junto?'],
  ['Fôlego novo pra voltar com tudo! 💙', 'Separe um tempinho a sós com Deus.'],
];
const isCultoEvent = ev => !ev.isCellEvent && /\b(culto|next)\b/i.test(ev.title || '');
const HERO_ROTATE_MS = 7000;
const heroState = { items: [], index: 0, timer: null };

// Início do evento em milissegundos (sem horário legível: considera o fim do dia).
function eventStartMs(ev) {
  const day = parseEventDate(ev);
  if (!day) return null;
  const d = new Date(day);
  const m = /(\d{1,2})\s*[h:]\s*(\d{2})?/i.exec(String(ev.time || ''));
  if (m) d.setHours(Number(m[1]), Number(m[2] || 0), 0, 0); else d.setHours(23, 59, 0, 0);
  return d.getTime();
}

const prettyTime = t => String(t || '').replace(/^(\d{1,2})\s*h\s*00$/i, '$1h').replace(/^(\d{1,2}):00$/, '$1h');

function heroHighlights(now = new Date()) {
  const LIVE_MS = 2 * 3600000;
  const horizon = now.getTime() + 14 * 86400000;
  const items = getEvents()
    .filter(ev => !['cancelled', 'vacation'].includes(ev.cellStatus))
    .map(ev => ({ ev, start: eventStartMs(ev) }))
    .filter(x => x.start && x.start + LIVE_MS > now.getTime());

  // Sábado mais próximo (o de hoje vale até 2h depois das 19h).
  const sat = new Date(now); sat.setHours(19, 0, 0, 0);
  sat.setDate(sat.getDate() + ((6 - sat.getDay() + 7) % 7));
  if (sat.getTime() + LIVE_MS <= now.getTime()) sat.setDate(sat.getDate() + 7);
  const satIso = isoLocal(sat);
  const covered = getEvents().some(ev => {
    if (ev.isCellEvent) return false;
    const iso = isoLocal(new Date(parseEventDate(ev)));
    return iso === satIso || (isCultoEvent(ev) && iso >= isoLocal(now) && iso < satIso);
  });
  // Sem a Agenda baixada (primeiro acesso sem internet), não dá para afirmar que não tem culto.
  if (!covered && localStorage.getItem('next_events') !== null) {
    const next = items.filter(x => isCultoEvent(x.ev) && x.start > sat.getTime()).sort((a, b) => a.start - b.start)[0];
    items.push({ ev: noCultoEvent(sat, now, next), start: sat.getTime() });
  }

  items.sort((a, b) => a.start - b.start);
  const soon = items.filter(x => x.start <= horizon);
  return (soon.length ? soon : items).slice(0, 3).map(x => ({ ...x, live: !x.ev.isNoCulto && x.start <= now.getTime() }));
}

// Recado do sábado sem culto (a frase muda a cada semana) com a data do próximo, se já estiver na Agenda.
function noCultoEvent(sat, now, next) {
  const [title, idea] = NO_CULTO_MESSAGES[Math.floor(sat.getTime() / (7 * 86400000)) % NO_CULTO_MESSAGES.length];
  const when = isoLocal(sat) === isoLocal(now) ? 'Hoje' : 'Neste sábado';
  const back = next
    ? `O próximo já tem data: ${new Date(next.start).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })}${prettyTime(next.ev.time) ? ' às ' + prettyTime(next.ev.time) : ''}!`
    : 'Fique de olho na Agenda: o próximo aparece lá!';
  return { id: 'sem-culto', title, isNoCulto: true, message: `${when} não vai ter culto Next. ${idea} ${back}` };
}

function heroWhen(start, now = new Date()) {
  const d = new Date(start);
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86400000);
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Amanhã';
  const weekday = d.toLocaleDateString('pt-BR', { weekday: 'long' });
  const label = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return days < 7 ? label : `${label}, ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
}

function paintHero() {
  const el = document.getElementById('heroNext');
  const item = heroState.items[heroState.index];
  if (!el || !item) return;
  const { ev, start, live } = item;
  const when = heroWhen(start);
  const time = prettyTime(ev.time);
  const isToday = when === 'Hoje';
  const eyebrow = ev.isNoCulto ? 'Recado do Next' : live ? 'Acontecendo agora' : heroState.index === 0 ? 'Próximo encontro' : 'Em breve';
  const title = /culto next/i.test(ev.title || '')
    ? (isToday ? `Hoje tem Next${time ? ' às ' + time : ''}` : 'Culto Next')
    : ev.title;
  const meta = ev.isNoCulto ? ev.message : [live || isToday ? (live ? 'Agora' : time ? `Hoje às ${time}` : 'Hoje') : `${when}${time ? ' às ' + time : ''}`,
    ev.location, ev.cellStatus === 'pending' && 'a confirmar'].filter(Boolean).join(' · ');
  const many = heroState.items.length > 1;
  el.innerHTML = `
    <p class="eyebrow">${escapeHtml(eyebrow)}</p>
    <h2>${escapeHtml(title)}</h2>
    <p>${escapeHtml(meta)}</p>
    <div class="hero-actions">
      <button class="hero-link" type="button" data-hero-agenda>Ver na agenda</button>
      ${many ? `<div class="hero-dots" role="group" aria-label="Próximos encontros">${heroState.items.map((x, i) =>
        `<button type="button" data-hero-dot="${i}" aria-label="${escapeHtml(x.ev.title)}" aria-pressed="${i === heroState.index}"></button>`).join('')}</div>` : ''}
    </div>`;
}

function renderHeroNext() {
  const el = document.getElementById('heroNext');
  if (!el) return;
  const items = heroHighlights();
  const prevId = heroState.items[heroState.index]?.ev.id;
  heroState.items = items;
  const keep = items.findIndex(x => x.ev.id === prevId);
  heroState.index = keep >= 0 ? keep : 0;
  paintHero();

  if (!el._bound) {
    el._bound = true;
    el.addEventListener('click', e => {
      if (e.target.closest('[data-hero-agenda]')) return setView('agenda');
      const dot = e.target.closest('[data-hero-dot]');
      if (dot) { heroState.index = Number(dot.dataset.heroDot); paintHero(); }
    });
    // Pausa a troca automática enquanto a pessoa está lendo ou usando o teclado ali.
    ['pointerenter', 'focusin'].forEach(t => el.addEventListener(t, () => { el._paused = true; }));
    ['pointerleave', 'focusout'].forEach(t => el.addEventListener(t, () => { el._paused = false; }));
  }
  clearInterval(heroState.timer);
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (items.length > 1 && !reduce) {
    heroState.timer = setInterval(() => {
      if (el._paused || document.hidden) return;
      heroState.index = (heroState.index + 1) % heroState.items.length;
      paintHero();
    }, HERO_ROTATE_MS);
  }
}

let _lastFilteredEvents = [];

function renderAgendaDetail(index) {
  const detail = document.querySelector("#agendaDetail");
  const item = _lastFilteredEvents[index];
  if (item) agendaState.selectedId = item.id;

  if (!item) {
    detail.innerHTML = `
      <p class="eyebrow">Detalhes</p>
      <h3>Nenhum evento selecionado</h3>
      <p>Escolha um dia ou evento da agenda para ver mais informações.</p>
    `;
    return;
  }

  // Encontro de célula: situação do pedido e contato da liderança
  const isCellEvent = Boolean(item.isCellEvent);
  const cellData = isCellEvent ? (window.NEXT_CELLS || []).find(c => c.id === item.cellId) : null;
  let cellActionHtml = '';
  if (isCellEvent) {
    const leaders = cellData ? NextCells.leaderNames(cellData) : 'a liderança';
    const status = item.pendingCell ? 'Pedido enviado · aguardando o líder aceitar'
      : item.childName ? `${item.childName} está nesta célula` : 'Você está nesta célula';
    cellActionHtml = `
      <div style="margin-top:14px;padding:12px 14px;background:rgba(47,115,248,0.07);border:1px solid rgba(47,115,248,0.2);border-radius:10px;">
        <p class="eyebrow" style="color:var(--blue);margin-bottom:4px;">${escapeHtml(status)}</p>
        <p style="font-size:0.88rem;color:var(--muted);">Líderes: ${escapeHtml(leaders)}</p>
        ${cellData?.phones?.length ? `<p style="font-size:0.88rem;color:var(--muted);">Telefone: ${escapeHtml(cellData.phones.join(' · '))}</p>` : ''}
        <button class="ghost-button" id="contactCellLeaderBtn" type="button"
          style="margin-top:10px;font-size:0.85rem;padding:8px 14px;min-height:36px;">
          Entrar em contato com a liderança
        </button>
      </div>
    `;
  }

  detail.innerHTML = `
    <p class="eyebrow">Detalhes do evento</p>
    <h3>${escapeHtml(item.title)}</h3>
    <p>${escapeHtml(item.detail || item.text)}</p>
    <div class="agenda-detail-meta">
      ${isCellEvent ? `<span class="small-badge ${CELL_STATUS[item.cellStatus].badge}">${CELL_STATUS[item.cellStatus].label}</span>` : ''}
      <span class="small-badge">${escapeHtml(eventWeekDay(item))}, ${new Date(parseEventDate(item)).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</span>
      <span class="small-badge">${escapeHtml(item.time || "--")}</span>
      <span class="small-badge">${escapeHtml(item.location || "AD Fonte de Vida")}</span>
      <span class="small-badge">${formatAudience(item.audience)}</span>
      ${item.seriesId ? '<span class="small-badge">🔁 Toda semana</span>' : ''}
    </div>
    ${cellActionHtml}
    ${!isCellEvent && canEditPublished(item) ? `
      <button class="ghost-button" id="deleteEventBtn" data-event-id="${escapeHtml(item.id)}" type="button" style="margin-top: 14px; color: #dc2626; border-color: #fca5a5; background: #fef2f2;">
        Excluir Evento
      </button>
    ` : ""}
  `;

  // Handler: Entrar em contato com líder
  const contactBtn = detail.querySelector('#contactCellLeaderBtn');
  if (contactBtn) {
    contactBtn.addEventListener('click', () => {
    toast('Acesse a aba "Conversar" para falar direto com a liderança da sua célula. 🙌', 'info');
    });
  }
}

