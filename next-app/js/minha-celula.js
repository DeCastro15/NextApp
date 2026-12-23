// Next · aba "Minha célula": encontro da semana, férias, pedidos e participantes
// Arquivo carregado por next.html; a ordem dos <script> importa.
// O líder responde só pela própria célula; a liderança geral, por todas (supabase/celulas.sql).

const CELLS_TABLE = 'next_cells';
const CELL_WEEKS_TABLE = 'next_cell_weeks';
const MAX_CELL_LEADERS = 4;
const cellView = { people: [], error: '' };

const allCells = () => window.NEXT_CELLS || [];
const leadsCell = cell => (NextCells.record(cell).leaders || []).some(l => l.id === currentUser.id);
const ledCells = () => allCells().filter(leadsCell);
const canSeeCells = () => ledCells().length > 0 || ['geral', 'pastoral'].includes(getMinistryAccess().level);
const canAnswerCell = cell => canManage() || leadsCell(cell);
const cellDateLabel = iso => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

// Férias em andamento ou marcadas (as que já passaram não aparecem).
function currentCellVacation(cell) {
  const v = NextCells.vacation(cell);
  return v && v.to >= todayIso() ? v : null;
}

function cellSummary(cell) {
  const v = currentCellVacation(cell);
  if (v && v.from <= todayIso()) return CELL_STATUS.vacation;
  const m = nextCellMeeting(cell);
  return m ? CELL_STATUS[m.status] : CELL_STATUS.vacation;
}

// Nome da aba conforme a pessoa: quem lidera vê "Minha célula".
function applyCellNav() {
  const title = ledCells().length ? 'Minha célula' : 'Células';
  const nav = document.querySelector('.nav-item[data-target="celula"]');
  if (nav) nav.textContent = title;
  const view = document.getElementById('celula');
  if (view) view.dataset.title = title;
}

async function openCellsView() {
  renderCellsView();
  try {
    cellView.people = await dbApi.cellPeople();
    cellView.error = '';
  } catch (e) {
    console.error('[células]', e);
    cellView.error = 'Não foi possível carregar as pessoas da célula. Confira a internet e abra a aba de novo.';
  }
  renderCellsView();
}

function cellPersonHtml(cell, p) {
  const wa = whatsappLink(p.phone);
  const request = p.kind === 'request';
  const canChat = ['lider', 'pastor', 'missionaria', 'admin'].includes(currentUser.role) || canManage();
  return `<li>
    <span class="youth-avatar" aria-hidden="true">${escapeHtml(getProfileInitials(p.name))}</span>
    <div class="cell-person"><strong>${escapeHtml(p.name)}</strong>
      ${request ? `<span>${escapeHtml(p.city || 'Cidade não informada')}${p.status === 'contacted' ? ' · mensagem enviada' : ''}</span>` : ''}</div>
    <div class="cell-person-actions">
      ${wa ? `<a class="ficha-chip" href="${wa}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}
      ${request && canChat && canAnswerCell(cell) ? `<button class="ficha-chip" type="button" data-cell-act="chat" data-id="${escapeHtml(p.id)}">Conversar</button>` : ''}
      ${request && canAnswerCell(cell) ? `<button class="primary-button compact" type="button" data-cell-act="accept" data-id="${escapeHtml(p.id)}">Aceitar</button>` : ''}
    </div></li>`;
}

function cellCardHtml(cell) {
  const answer = canAnswerCell(cell);
  const meeting = nextCellMeeting(cell);
  const vacation = currentCellVacation(cell);
  const people = kind => cellView.people.filter(p => p.cellId === cell.id && p.kind === kind)
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
  const requests = people('request'), members = people('member');
  const act = (name, label, style = 'ghost-button') => `<button class="${style} compact" type="button" data-cell-act="${name}">${label}</button>`;
  const date = meeting && new Date(meeting.iso + 'T12:00:00');
  const list = (title, rows, empty) => `<section class="cell-box"><h4>${title}${rows.length ? ` <span class="cell-count">${rows.length}</span>` : ''}</h4>
    ${rows.length ? `<ul class="cell-people">${rows.map(p => cellPersonHtml(cell, p)).join('')}</ul>` : `<p class="safety-note">${empty}</p>`}</section>`;
  return `
    <div class="cell-leaders-row">
      <span class="cell-label">Líderes</span>
      ${NextCells.leaders(cell).map(l => `<span class="cell-leader"><i aria-hidden="true">${escapeHtml(getProfileInitials(l.name))}</i>${escapeHtml(l.name)}</span>`).join('')}
      ${canManage() ? act('leaders', 'Escolher líderes') : ''}
    </div>
    ${NextCells.record(cell).leaders?.length ? '' : '<p class="cell-warning">Nenhuma conta ligada a esta célula ainda: só a liderança geral consegue responder por ela.</p>'}
    <div class="cell-columns">
      <div class="cell-column">
        <section class="cell-box cell-meeting">
          <h4>Próximo encontro</h4>
          ${meeting ? `
            <div class="cell-date-row">
              <div class="cell-date" aria-hidden="true"><small>${date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small><strong>${date.getDate()}</strong></div>
              <div class="cell-when">
                <strong>${escapeHtml(cellDateLabel(meeting.iso))}, ${escapeHtml(meeting.time)}</strong>
                <span>📍 ${escapeHtml(meeting.location)}</span>
                <span class="small-badge ${CELL_STATUS[meeting.status].badge}">${CELL_STATUS[meeting.status].label}</span>
              </div>
            </div>
            ${answer ? `<div class="cell-actions">
              ${meeting.status === 'confirmed' ? '' : act('confirm', meeting.status === 'cancelled' ? 'Vai ter, sim' : 'Confirmar encontro', 'primary-button')}
              ${act('change', 'Mudar dia, horário ou local')}
              ${meeting.status === 'cancelled' ? '' : act('cancel', 'Não vai ter')}
            </div>` : ''}` : '<p class="safety-note">Sem encontros marcados.</p>'}
        </section>
        <section class="cell-box cell-vacation">
          <div><h4>🏖️ Férias</h4>
            <p>${vacation ? `${vacation.from <= todayIso() ? 'De férias' : 'Marcadas'} de <strong>${formatIsoDate(vacation.from)}</strong> a <strong>${formatIsoDate(vacation.to)}</strong>.` : 'A célula não está de férias.'}</p></div>
          ${answer ? `<div class="cell-actions">${act('vacation', vacation ? 'Mudar datas' : 'Vai ter férias')}${vacation ? act('endvacation', 'Tirar férias da agenda') : ''}</div>` : ''}
        </section>
      </div>
      <div class="cell-column">
        ${cellView.error ? `<p class="cell-warning" role="alert">${escapeHtml(cellView.error)}</p>` : `
          ${list('Pedidos para entrar', requests, 'Nenhum pedido esperando resposta.')}
          ${list('Participantes', members, 'Ninguém ligado a esta célula no app ainda.')}`}
      </div>
    </div>`;
}

// Totais no topo, para quem acompanha todas as células.
function cellStatsHtml() {
  return `<div class="cell-stats">${Object.values(CELL_STATUS).map(s => {
    const n = allCells().filter(c => cellSummary(c) === s).length;
    return `<div class="cell-stat ${s.badge}"><strong>${n}</strong><span>${s.label}</span></div>`;
  }).join('')}</div>`;
}

function renderCellsView() {
  const root = document.getElementById('cellsRoot');
  if (!root || !canSeeCells()) return;
  const open = new Set([...root.querySelectorAll('details[open]')].map(d => d.dataset.cell));
  const mine = ledCells();
  const others = canUseMinistryTools() && getMinistryAccess().level !== 'coordenacao' ? allCells().filter(c => !mine.includes(c)) : [];
  const head = cell => `<span class="cell-head"><strong>${escapeHtml(cell.name)}</strong><small>${escapeHtml(cell.day)} às ${escapeHtml(cell.time)} · ${escapeHtml(cell.city)}</small></span>
    <span class="small-badge ${cellSummary(cell).badge}">${cellSummary(cell).label}</span>`;
  root.innerHTML = (others.length ? cellStatsHtml() : '') + mine.map(cell => `<article class="panel-form cell-panel" data-cell="${cell.id}"><header>${head(cell)}</header>${cellCardHtml(cell)}</article>`).join('')
    + (others.length ? `${mine.length ? '<h3 class="cell-others">Outras células</h3>' : ''}<div class="cell-grid">${others.map(cell => {
      const waiting = cellView.people.filter(p => p.kind === 'request' && p.cellId === cell.id).length;
      return `<details class="panel-form cell-panel" data-cell="${cell.id}" ${open.has(cell.id) ? 'open' : ''}><summary>${head(cell)}
        ${waiting ? `<span class="small-badge">${waiting} ${waiting === 1 ? 'pedido' : 'pedidos'}</span>` : ''}</summary>${cellCardHtml(cell)}</details>`;
    }).join('')}</div>` : '');
}

// Resumo na Gestão e lembrete na Home para quem lidera.
function renderCellsBrief() {
  const el = document.getElementById('cellsBrief');
  if (el && canManage()) {
    const count = s => allCells().filter(c => cellSummary(c) === CELL_STATUS[s]).length;
    const unlinked = allCells().filter(c => !NextCells.record(c).leaders?.length).length;
    const requests = getAll('next_cell_interests', []).filter(i => ['pending', 'contacted'].includes(i.status) && personNext(i.userId)?.cellId !== i.cellId).length;
    el.textContent = [`${count('confirmed')} confirmadas`, `${count('pending')} a confirmar`, `${count('cancelled')} sem encontro`, `${count('vacation')} de férias`,
      `${requests} pedidos esperando`, unlinked ? `${unlinked} sem líder ligado` : ''].filter(Boolean).join(' · ');
  }
  const card = document.getElementById('cellReminderCard');
  if (!card) return;
  const soon = isoLocal(new Date(Date.now() + 7 * 86400000));
  const cell = ledCells().find(c => { const m = nextCellMeeting(c); return m?.status === 'pending' && m.iso <= soon; });
  card.hidden = !cell;
  card.innerHTML = cell ? `
    <span class="call-reminder-icon" aria-hidden="true">🏠</span>
    <div class="call-reminder-text">
      <p class="eyebrow">Minha célula</p>
      <strong>Vai ter célula ${escapeHtml(cellDateLabel(nextCellMeeting(cell).iso))}?</strong>
      <span>Os jovens estão vendo o encontro como "a confirmar".</span>
    </div>
    <button class="primary-button" type="button">Responder</button>` : '';
  if (cell) card.querySelector('button').onclick = () => setView('celula');
}

function refreshCells() {
  applyCellNav();
  renderCellsView();
  renderCellsBrief();
  renderCalendar();
  renderHeroNext();
}

// ── Ações do líder ──
const cellStamp = () => ({ updatedAt: Date.now(), updatedById: currentUser.id });

async function answerCellWeek(cell, meeting, patch) {
  const saved = await saveItem(CELL_WEEKS_TABLE, {
    id: `${cell.id}_${meeting.weekKey}`, cellId: cell.id, weekKey: meeting.weekKey, ...patch, ...cellStamp(),
  });
  refreshCells();
  return saved;
}

function openCellChange(cell, meeting) {
  const [h, m = '00'] = String(meeting.time).split(/[h:]/);
  const { box, close } = youthModal('cellChange', 'Mudar o encontro', `
    <p class="youth-pop-lead">Vale só para esta semana. Os jovens veem o novo dia, horário e local na Agenda.</p>
    <form class="panel-form youth-form" style="box-shadow:none;padding:0;border:0">
      <label class="ficha-field">Dia<input type="date" name="date" min="${todayIso()}" value="${meeting.iso}" required /></label>
      <label class="ficha-field">Horário<input type="time" name="time" value="${escapeHtml(h.padStart(2, '0'))}:${escapeHtml((m || '00').padStart(2, '0'))}" required /></label>
      <label class="ficha-field">Local<input type="text" name="location" maxlength="160" value="${escapeHtml(meeting.location)}" required /></label>
      <button class="primary-button" type="submit">Confirmar com a mudança</button>
      <p class="form-message" role="status" data-msg></p>
    </form>`);
  const form = box.querySelector('form');
  form.onsubmit = async e => {
    e.preventDefault();
    const { date, time, location } = Object.fromEntries(new FormData(form));
    const ok = await submitWrite(form, form.querySelector('[data-msg]'), () => answerCellWeek(cell, meeting,
      { status: 'confirmed', date, time: time.replace(':', 'h'), location: location.trim() }));
    if (!ok) return;
    close();
    toast('Encontro confirmado com a mudança.', 'success');
  };
}

function openCellVacation(cell) {
  const v = currentCellVacation(cell);
  const { box, close } = youthModal('cellVacation', 'Férias da célula', `
    <p class="youth-pop-lead">Nesse período, a Agenda mostra "célula de férias" e não pede confirmação.</p>
    <form class="panel-form youth-form" style="box-shadow:none;padding:0;border:0">
      <label class="ficha-field">De<input type="date" name="from" value="${v?.from || ''}" required /></label>
      <label class="ficha-field">Até<input type="date" name="to" min="${todayIso()}" value="${v?.to || ''}" required /></label>
      <button class="primary-button" type="submit">Salvar férias</button>
      <p class="form-message" role="status" data-msg></p>
    </form>`);
  const form = box.querySelector('form'), msg = form.querySelector('[data-msg]');
  form.onsubmit = async e => {
    e.preventDefault();
    const from = form.elements.from.value, to = form.elements.to.value;
    if (!from || !to || to < from) { msg.textContent = 'A data final precisa ser igual ou depois da inicial.'; return; }
    if (!(await submitWrite(form, msg, () => saveItem(CELLS_TABLE, { id: cell.id, vacation: { from, to }, ...cellStamp() })))) return;
    close();
    refreshCells();
    toast('Férias salvas. A Agenda dos jovens já mostra o período.', 'success');
  };
}

async function acceptCellRequest(cell, request) {
  try {
    await dbApi.acceptCellRequest(request.id, cell);
  } catch (e) {
    console.error('[células]', e);
    toast('Não foi possível aceitar o pedido. Confira a internet e tente de novo.', 'error');
    return;
  }
  if (canManage()) {   // histórico da ficha, como nas mudanças feitas pela Gestão
    const f = rawFile(request.userId);
    recordNext(f, 'Célula • entrou em ' + cell.name, '', 'common');
    storeNext(f);
  }
  toast(`${request.name} agora participa da ${cell.name}.`, 'success');
  await openCellsView();
  refreshCells();
}

async function chatCellRequest(cell, request) {
  const sent = await saveItem('next_messages', {
    id: `msg_${Date.now()}`,
    threadId: chatThreadId(request.userId, currentUser.id),
    leaderId: currentUser.id, leaderName: currentUser.name,
    senderId: currentUser.id, senderName: currentUser.name, senderRole: currentUser.role,
    anonymous: false,
    text: `Oi, ${request.name}! Vi que você demonstrou interesse na ${cell.name}. Que ótimo! Quer que eu te passe mais detalhes sobre como funciona? Estou aqui para te ajudar. 🙌`,
    createdAt: Date.now(),
  });
  if (!sent) return;
  if (request.status !== 'contacted') await saveItem('next_cell_interests', { id: request.id, status: 'contacted' });
  toast(`Mensagem enviada para ${request.name}! Acompanhe pela aba Mensagens.`, 'success');
  openCellsView();
}

// ── Líderes da célula (liderança geral) ──
function openCellLeaders(cell) {
  if (!canManage()) return;
  const chosen = new Set((NextCells.record(cell).leaders || []).map(l => l.id));
  const people = getUsers().filter(u => u.role !== 'responsavel')
    .sort((a, b) => chosen.has(b.id) - chosen.has(a.id) || String(a.name).localeCompare(String(b.name), 'pt-BR'));
  const { box, close } = youthModal('cellLeaders', 'Líderes · ' + escapeHtml(cell.name), `
    <p class="youth-pop-lead">Marque as contas de quem lidera esta célula. Essas pessoas ganham a aba "Minha célula".</p>
    <form class="panel-form youth-form" style="box-shadow:none;padding:0;border:0">
      <label class="ficha-field">Pesquisar<input type="search" name="q" autocomplete="off" placeholder="Nome ou e-mail" /></label>
      <div class="cell-pick">${people.map(u => {
        const full = NextCells.hasSurname(u.name);
        return `<div data-person="${escapeHtml(u.id)}" data-find="${escapeHtml(slug(`${u.name} ${u.email || ''}`))}">
          <label class="youth-check"><input type="checkbox" value="${escapeHtml(u.id)}" ${chosen.has(u.id) ? 'checked' : ''} />
            <span>${escapeHtml(u.name)}<small>${escapeHtml([roleLabels[u.role] || 'Jovem', u.email].filter(Boolean).join(' · '))}</small></span></label>
          ${full ? '' : `<label class="ficha-field" data-full ${chosen.has(u.id) ? '' : 'hidden'}>Nome e sobrenome<input type="text" maxlength="80" value="${escapeHtml(u.name)}" /></label>`}
        </div>`;
      }).join('')}</div>
      <button class="primary-button" type="submit">Salvar líderes</button>
      <p class="form-message" role="status" data-msg></p>
    </form>`);
  const form = box.querySelector('form'), msg = form.querySelector('[data-msg]');
  const rows = [...form.querySelectorAll('[data-person]')];
  form.elements.q.oninput = () => {
    const q = slug(form.elements.q.value);
    rows.forEach(r => { r.hidden = !r.dataset.find.includes(q) && !r.querySelector('[type=checkbox]').checked; });
  };
  form.onchange = e => {
    if (e.target.type !== 'checkbox') return;
    const extra = e.target.closest('[data-person]').querySelector('[data-full]');
    if (extra) extra.hidden = !e.target.checked;
  };
  form.onsubmit = async e => {
    e.preventDefault();
    const picked = rows.filter(r => r.querySelector('[type=checkbox]').checked).map(r => {
      const user = people.find(u => u.id === r.dataset.person);
      const typed = r.querySelector('[data-full] input')?.value.trim().replace(/\s+/g, ' ');
      return { id: user.id, name: typed || user.name, rename: typed && typed !== user.name };
    });
    if (picked.length > MAX_CELL_LEADERS) { msg.textContent = `Escolha até ${MAX_CELL_LEADERS} líderes.`; return; }
    const short = picked.find(p => !NextCells.hasSurname(p.name));
    if (short) { msg.textContent = `Escreva o nome e o sobrenome de ${short.name}.`; return; }
    const ok = await submitWrite(form, msg, async () => {
      for (const p of picked.filter(x => x.rename)) if ((await savePersonal(p.id, { name: p.name })) === null) return null;
      return saveItem(CELLS_TABLE, { id: cell.id, name: cell.name, leaders: picked.map(({ id, name }) => ({ id, name })), ...cellStamp() });
    });
    if (!ok) return;
    close();
    setupPermissions();
    refreshCells();
    toast('Líderes da célula salvos.', 'success');
  };
}

document.getElementById('cellsRoot')?.addEventListener('click', e => {
  const btn = e.target.closest('[data-cell-act]');
  const cell = btn && allCells().find(c => c.id === btn.closest('[data-cell]').dataset.cell);
  if (!cell || !canAnswerCell(cell)) return;
  const meeting = nextCellMeeting(cell);
  const request = cellView.people.find(p => p.id === btn.dataset.id);
  const run = async task => { btn.disabled = true; try { await task(); } finally { btn.disabled = false; } };
  const actions = {
    confirm: () => run(async () => { if (await answerCellWeek(cell, meeting, { status: 'confirmed' })) toast('Encontro confirmado! 🙌', 'success'); }),
    change: () => openCellChange(cell, meeting),
    cancel: () => showConfirm(`Avisar que não vai ter célula ${cellDateLabel(meeting.iso)}?`, async () => {
      if (await answerCellWeek(cell, meeting, { status: 'cancelled' })) toast('A Agenda dos jovens já mostra que não vai ter encontro.', 'success');
    }),
    vacation: () => openCellVacation(cell),
    endvacation: () => showConfirm('Tirar as férias? Os encontros voltam para a Agenda.', async () => {
      if (await saveItem(CELLS_TABLE, { id: cell.id, vacation: null, ...cellStamp() })) toast('Férias retiradas.', 'success');
      refreshCells();
    }),
    leaders: () => openCellLeaders(cell),
    accept: () => run(() => acceptCellRequest(cell, request)),
    chat: () => run(() => chatCellRequest(cell, request)),
  };
  actions[btn.dataset.cellAct]?.();
});
