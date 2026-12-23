// Next · coordenações e níveis de acesso
// Arquivo carregado por next.html; a ordem dos <script> importa.

// ══════════════════════════════════════════════════
//  COORDENAÇÕES + ACESSO MINISTERIAL
//  - Cada coordenação (Integração, Intercessão, Servos...) é um registro
//    em `next_coordinations`. O id é o mesmo valor usado em `servoType` dos servos.
//  - Quem coordena fica em `coordinatorIds` da própria coordenação (fonte única).
//  - Liderança geral e Pastoral são definidas por `ministryAccess` no usuário:
//      'geral'    → vê e edita todas as coordenações
//      'pastoral' → vê todas, somente consulta
//    Quem consta como coordenador de alguma coordenação tem acesso só a ela.
// ══════════════════════════════════════════════════
const COORDINATIONS_COLLECTION = 'next_coordinations';

const DEFAULT_COORDINATIONS = [
  { id: 'Servo', name: 'Suporte', coordinatorIds: [], functions: functionsMap.Servo },
  { id: 'Intercessao', name: 'Intercessão', coordinatorIds: ['usr_22'], functions: functionsMap.Intercessao },
  { id: 'Integracao', name: 'Integração', coordinatorIds: ['usr_20', 'usr_21'], functions: functionsMap.Integracao },
];

function ensureCoordinationsSeed() {
  let stored = [];
  try { stored = JSON.parse(localStorage.getItem(COORDINATIONS_COLLECTION)) || []; } catch { stored = []; }
  if (stored.length) {
    // Atualiza só o catálogo de funções. Mantém responsáveis e registros anteriores.
    for (const c of stored) {
      if (!['Servo','Integracao'].includes(c.id) || c.catalogT04) continue;
      const functions = c.id === 'Integracao' ? ['Integração'] :
        [...new Set([...functionsMap.Servo, ...(c.functions || []).filter(f => generalRole('Servo',f) && !['integracao','intercessao'].includes(slug(f)))])];
      saveItem(COORDINATIONS_COLLECTION, {...c, functions, catalogT04:true});
    }
    return;
  }
  if (!USE_MOCK_DB) return; // No modo real, as coordenações vêm do banco.
  const now = Date.now();
  DEFAULT_COORDINATIONS.forEach((c, i) => {
    saveItem(COORDINATIONS_COLLECTION, { ...c, functions: [...(c.functions || [])], order: i, catalogT04: true, createdAt: now + i });
  });
}

function getCoordinations() {
  ensureCoordinationsSeed();
  return getAll(COORDINATIONS_COLLECTION, []).filter(c => !archivedTeam(c.id)).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
}

function coordName(id) {
  return getCoordinations().find(c => c.id === id)?.name || String(id);
}

function coordFunctions(id) {
  const c = getCoordinations().find(x => x.id === id);
  return (c && Array.isArray(c.functions)) ? c.functions : (functionsMap[id] || []);
}

// ── Níveis de acesso ──
function getMinistryAccess() {
  const rec = getUsers().find(u => u.id === currentUser.id) || currentUser;
  const coordIds = getCoordinations()
    .filter(c => (c.coordinatorIds || []).includes(currentUser.id))
    .map(c => c.id);
  let level = '';
  if (rec.ministryAccess === 'geral') level = 'geral';
  else if (rec.ministryAccess === 'pastoral') level = 'pastoral';
  else if (coordIds.length) level = 'coordenacao';
  return { level, coordIds };
}

function canUseMinistryTools() { return Boolean(getMinistryAccess().level); }

// Coordenações que a pessoa pode VER
function visibleCoordIds(access = getMinistryAccess()) {
  if (access.level === 'geral' || access.level === 'pastoral') return getCoordinations().map(c => c.id);
  return access.level === 'coordenacao' ? access.coordIds : [];
}

// Coordenações que a pessoa pode EDITAR (pastoral é só consulta)
function manageableCoordIds(access = getMinistryAccess()) {
  if (access.level === 'geral') return getCoordinations().map(c => c.id);
  return access.level === 'coordenacao' ? access.coordIds : [];
}

function canEditCoordination(coordId, access = getMinistryAccess()) {
  return manageableCoordIds(access).includes(coordId);
}

function servantCoordIds(user) {
  return [...new Set(user?.servoType || [])].filter(id => !archivedTeam(id));
}

function visibleServants(access = getMinistryAccess()) {
  const vis = visibleCoordIds(access);
  return getUsers().filter(u => u.hasServo && servantCoordIds(u).some(id => vis.includes(id)));
}

function canEditServo(user, access = getMinistryAccess()) {
  const man = manageableCoordIds(access);
  return servantCoordIds(user).some(id => man.includes(id));
}

function ministryAccessLabel(access = getMinistryAccess()) {
  if (access.level === 'geral') return '🔑 Liderança geral';
  if (access.level === 'pastoral') return '🕊️ Pastoral · somente consulta';
  if (access.level === 'coordenacao') return `🧭 Coordenação: ${access.coordIds.map(coordName).join(', ')}`;
  return '';
}

function renderMinistryBadge() {
  const el = document.getElementById('ministryAccessBadge');
  if (!el) return;
  const label = ministryAccessLabel();
  el.innerHTML = label
    ? `<span class="occurrence-badge" style="background:rgba(47,115,248,0.12);color:var(--blue);border:1px solid rgba(47,115,248,0.3);margin-bottom:14px;">${escapeHtml(label)}</span>`
    : '';
}

// Mostra/esconde as abas da Área dos Servos conforme o acesso
function canOpenServoTab(key, access = getMinistryAccess()) {
  if (['minhas-escalas','historico','funcoes'].includes(key)) return !!access.level || hasTeam();
  if (key === 'ocorrencias-jovem') return hasTeam() && canSeeAttendance();
  if (['meu-ministerio','grupo-semana'].includes(key)) return hasTeam();
  if (['presenca','ocorrencias-admin'].includes(key)) return ['geral','coordenacao'].includes(access.level);
  if (key === 'coordenacoes') return access.level === 'geral';
  return ['fichas','relatorios','dashboard'].includes(key) && !!access.level;
}

function applyMinistryTabs() {
  const access = getMinistryAccess();
  const tabs = [...document.querySelectorAll('.servos-tab')];
  const active = tabs.find(t=> t.classList.contains('active') && canOpenServoTab(t.dataset.stab,access));
  const selected = active?.dataset.stab || 'minhas-escalas';
  for (const tab of tabs) {
    const key = tab.dataset.stab;
    const show = canOpenServoTab(key,access);
    const on = show && key === selected;
    tab.disabled = !show;
    tab.style.display = show ? '' : 'none';
    tab.classList.toggle('active',on);
    tab.setAttribute('aria-pressed',String(on));
    tab.setAttribute('aria-controls','stab-'+key);
    document.getElementById('stab-'+key).style.display = on ? '' : 'none';
  }
  updateTabArrows();
  renderMinistryBadge();
  renderNotices();
}

// Cada equipe escala somente os seus integrantes.
function eligibleDeptTypes(dept) {
  return [dept];
}

// ── Tela "Coordenações" (somente liderança geral) ──
function renderCoordinationsAdmin() {
  const listEl = document.getElementById('coordList');
  const accessEl = document.getElementById('coordAccessList');
  if (!listEl) return;

  const access = getMinistryAccess();
  if (access.level !== 'geral') {
    listEl.innerHTML = `<p class="safety-note">Somente a liderança geral gerencia coordenações.</p>`;
    if (accessEl) accessEl.innerHTML = '';
    return;
  }

  // Liga os eventos uma única vez
  if (!listEl._bound) {
    listEl._bound = true;
    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-coord-edit]');
      if (btn) openCoordinationEditor(btn.dataset.coordEdit);
    });
    document.getElementById('coordNewBtn')?.addEventListener('click', () => openCoordinationEditor(''));
    accessEl?.addEventListener('change', onMinistryAccessChange);
  }

  const users = getUsers();
  const nameOf = (id) => users.find(u => u.id === id)?.name || 'Usuário removido';
  const servants = users.filter(u => u.hasServo);

  listEl.innerHTML = getCoordinations().map(c => {
    const count = servants.filter(u => servantCoordIds(u).includes(c.id)).length;
    const coords = (c.coordinatorIds || []).map(nameOf);
    const fnCount = (c.functions || []).length;
    return `
      <article style="border:1px solid var(--line);border-radius:10px;padding:14px;background:var(--surface);display:flex;align-items:center;gap:12px;">
        <div style="flex:1;min-width:0;display:grid;gap:3px;">
          <strong style="font-size:0.98rem;">${escapeHtml(c.name)}</strong>
          <span style="font-size:0.8rem;color:${coords.length ? 'var(--ink)' : '#b45309'};font-weight:700;">
            ${coords.length ? '🧭 ' + escapeHtml(coords.join(' e ')) : '⚠️ Sem coordenador'}
          </span>
          <span style="font-size:0.76rem;color:var(--muted);">${count} servo(s) · ${fnCount} função(ões) de escala</span>
        </div>
        <button type="button" data-coord-edit="${escapeHtml(c.id)}" style="min-height:38px;padding:0 14px;border:1.5px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);font-weight:700;cursor:pointer;">Editar</button>
      </article>`;
  }).join('');

  // Quem tem acesso geral / pastoral
  if (accessEl) {
    const staffRoles = ['lider', 'sublider', 'pastor', 'missionaria', 'admin'];
    const staff = users
      .filter(u => staffRoles.includes(u.role) || u.ministryAccess)
      .sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
    accessEl.innerHTML = staff.map(u => `
      <div class="presenca-row">
        <span style="font-weight:700;font-size:0.9rem;">${escapeHtml(u.name)}
          <span style="display:block;font-size:0.76rem;color:var(--muted);font-weight:500;">${escapeHtml(roleLabels[u.role] || u.role)}</span>
        </span>
        <select data-access-user="${escapeHtml(u.id)}" style="border:1.5px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--surface);color:var(--ink);font-family:inherit;max-width:190px;">
          <option value="" ${!u.ministryAccess ? 'selected' : ''}>Sem acesso geral</option>
          <option value="pastoral" ${u.ministryAccess === 'pastoral' ? 'selected' : ''}>Pastoral (consulta)</option>
          <option value="geral" ${u.ministryAccess === 'geral' ? 'selected' : ''}>Liderança geral</option>
        </select>
      </div>`).join('');
  }
}

function onMinistryAccessChange(e) {
  if (!canManage()) return;
  const sel = e.target.closest('[data-access-user]');
  if (!sel) return;
  const user = getUsers().find(u => u.id === sel.dataset.accessUser);
  if (!user) return;
  const newValue = sel.value;

  if (user.ministryAccess === 'geral' && newValue !== 'geral') {
    const otherGeral = getUsers().filter(u => u.id !== user.id && u.ministryAccess === 'geral').length;
    if (!otherGeral) {
      toast('Precisa existir pelo menos uma pessoa com acesso de liderança geral.', 'warn', 4500);
      renderCoordinationsAdmin();
      return;
    }
  }

  const apply = () => {
    saveItem('next_users', { ...user, ministryAccess: newValue });
    toast(`Acesso de ${user.name} atualizado.`, 'success');
    if (user.id === currentUser.id) { location.reload(); return; }
    setupPermissions();
    renderCoordinationsAdmin();
    applyMinistryTabs();
  };

  if (user.id === currentUser.id && newValue !== 'geral') {
    showConfirm('Você vai perder o seu próprio acesso de liderança geral. Continuar?', apply, () => renderCoordinationsAdmin());
  } else {
    apply();
  }
}

function openCoordinationEditor(coordId) {
  if (getMinistryAccess().level !== 'geral') return;
  document.getElementById('coordOverlay')?.remove();

  const all = getCoordinations();
  const existing = all.find(c => c.id === coordId) || null;
  const c = existing || { name: '', coordinatorIds: [], functions: [] };
  const users = getUsers()
    .filter(u => u.role !== 'responsavel')
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));

  const overlay = document.createElement('div');
  overlay.id = 'coordOverlay';
  overlay.className = 'ficha-overlay';
  overlay.innerHTML = `
    <div class="ficha-modal" role="dialog" aria-modal="true" aria-label="${existing ? 'Editar coordenação' : 'Nova coordenação'}">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
        <h2 style="margin:0;font-size:1.2rem;flex:1;">${existing ? 'Editar coordenação' : 'Nova coordenação'}</h2>
        <button type="button" id="coordClose" aria-label="Fechar" style="border:0;background:transparent;color:var(--muted);font-size:1.6rem;cursor:pointer;">×</button>
      </div>
      <form id="coordForm" class="ficha-grid" novalidate>
        <label class="ficha-field full">Nome da coordenação
          <input id="cName" type="text" maxlength="40" value="${escapeHtml(c.name)}" placeholder="Ex.: Recepção">
        </label>

        <div class="full" style="display:grid;gap:6px;">
          <span style="font-weight:700;font-size:0.84rem;">Coordenadores</span>
          <input id="cSearch" type="search" placeholder="Buscar pessoa..." style="border:1.5px solid var(--line);border-radius:8px;padding:10px 12px;min-height:42px;background:var(--surface);color:var(--ink);font-family:inherit;">
          <div id="cUsers" style="max-height:200px;overflow-y:auto;border:1px solid var(--line);border-radius:8px;padding:6px;display:grid;gap:2px;">
            ${users.map(u => `
              <label data-name="${escapeHtml(String(u.name).toLowerCase())}" style="display:flex;align-items:center;gap:10px;padding:8px;border-radius:6px;font-size:0.88rem;font-weight:600;cursor:pointer;">
                <input type="checkbox" class="c-coord-check" value="${escapeHtml(u.id)}" ${(c.coordinatorIds || []).includes(u.id) ? 'checked' : ''} style="width:18px;height:18px;">
                <span>${escapeHtml(u.name)} <small style="color:var(--muted);font-weight:500;">· ${escapeHtml(roleLabels[u.role] || u.role)}</small></span>
              </label>`).join('')}
          </div>
          <span style="font-size:0.76rem;color:var(--muted);">Coordenadores passam a ver e editar somente os servos desta coordenação.</span>
        </div>

        <label class="ficha-field full">Funções da escala (uma por linha)
          <textarea id="cFunctions" ${coordId === 'Integracao' ? 'readonly' : ''} rows="5" style="border:1.5px solid var(--line);border-radius:8px;padding:10px 12px;background:var(--surface);color:var(--ink);font-family:inherit;font-size:0.9rem;font-weight:500;resize:vertical;" placeholder="Ex.:&#10;Vocal&#10;Violão&#10;Bateria">${escapeHtml((c.functions || []).join('\n'))}</textarea>
        </label>

        <div class="full" style="display:flex;gap:10px;">
          <button class="primary-button" type="submit" style="flex:1;">${existing ? 'Salvar alterações' : 'Criar coordenação'}</button>
          <button type="button" id="coordCancel" style="min-height:44px;padding:0 18px;border:1.5px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);font-weight:700;cursor:pointer;">Cancelar</button>
        </div>
        <p class="form-message full" id="coordMessage" role="status" style="margin:0;"></p>
      </form>
    </div>`;
  document.body.appendChild(overlay);

  const $ = (sel) => overlay.querySelector(sel);
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  $('#coordClose').addEventListener('click', close);
  $('#coordCancel').addEventListener('click', close);

  $('#cSearch').addEventListener('input', () => {
    const term = $('#cSearch').value.trim().toLowerCase();
    overlay.querySelectorAll('#cUsers label').forEach(l => {
      l.style.display = !term || l.dataset.name.includes(term) ? '' : 'none';
    });
  });

  $('#coordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('#coordMessage');
    msg.style.color = '#b91c1c';
    const name = $('#cName').value.trim().slice(0, 40);
    if (name.length < 2) { msg.textContent = 'Informe o nome da coordenação.'; return; }
    if (all.some(x => x.id !== coordId && x.name.toLowerCase() === name.toLowerCase())) {
      msg.textContent = 'Já existe uma coordenação com esse nome.';
      return;
    }

    const coordinatorIds = [...overlay.querySelectorAll('.c-coord-check:checked')].map(i => i.value);
    const functions = [...new Set($('#cFunctions').value.split('\n').map(s => s.trim().slice(0, 40)).filter(Boolean))].slice(0, 30);

    if (coordId === 'Servo' && functions.some(f => ['integracao','intercessao','manutencao'].includes(slug(f)))) {
      msg.textContent = 'Manutenção foi retirada. Integração e Intercessão publicam suas próprias escalas.';
      return;
    }
    let id = coordId;
    if (!id) {
      id = `coord_${slug(name) || 'nova'}`;
      let n = 2;
      while (all.some(x => x.id === id)) id = `coord_${slug(name) || 'nova'}_${n++}`;
    }

    const saved = await saveItem(COORDINATIONS_COLLECTION, {
      ...(existing || {}),
      id, name, coordinatorIds, functions,
      order: existing ? existing.order : all.length,
      updatedAt: Date.now(),
      updatedBy: currentUser.name,
    });
    if (!saved) { msg.textContent = SAVE_FAILED; return; }

    toast(existing ? 'Coordenação atualizada! ✓' : 'Coordenação criada! ✓', 'success');
    setupPermissions();
    renderCoordinationsAdmin();
    applyMinistryTabs();
    close();
  });
}

