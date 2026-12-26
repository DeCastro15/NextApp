// Next · escalas, disponibilidade, PNG mensal e presença
// Arquivo carregado por next.html; a ordem dos <script> importa.

// ══════════════════════════════════════════════════
//  ESCALAS (Fase 3) — sábados de culto, edição, disponibilidade e PNG mensal
//  Escalas de sábado usam eventId "sab-AAAA-MM-DD": a data é igual em todos os
//  aparelhos, sem depender dos eventos da Agenda (que ficam no navegador).
// ══════════════════════════════════════════════════
const SERVICE_PREFIX = 'sab-';
const MONTHS_PT = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
const SERVICE_TIME = '19h';

function serviceEvent(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return { id: SERVICE_PREFIX + iso, iso, date: String(d), month: MONTHS_PT[m - 1], year: y,
    weekDay: 'sábado', time: SERVICE_TIME, title: 'Culto Next', isService: true };
}

function saturdaysOf(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const out = [];
  for (const d = new Date(y, m - 1, 1); d.getMonth() === m - 1; d.setDate(d.getDate() + 1)) {
    if (d.getDay() === 6) out.push(isoLocal(d));
  }
  return out;
}

// Data (AAAA-MM-DD) de uma escala; vazia para escalas antigas ligadas a eventos da Agenda.
function scaleIso(scale) {
  if (scale?.date) return scale.date;
  if (scale?.eventId?.startsWith(SERVICE_PREFIX)) return scale.eventId.slice(SERVICE_PREFIX.length);
  const ev = getAll('next_events', []).find(e => e.id === scale?.eventId);
  return ev ? isoLocal(new Date(parseEventDate(ev))) : '';
}

// Eventos da Agenda + sábados que têm escala. Usado em toda busca de "evento da escala".
function scaleEvents() {
  const base = getAll('next_events', []);
  const ids = new Set(base.map(e => e.id));
  const extra = [...new Set(getAll('next_scales', []).map(s => s.eventId)
    .filter(id => id?.startsWith(SERVICE_PREFIX) && !ids.has(id)))];
  return [...base, ...extra.map(id => serviceEvent(id.slice(SERVICE_PREFIX.length)))];
}

function findScale(eventId, dept) {
  return getAll('next_scales', []).find(s => s.eventId === eventId && s.dept === dept) || null;
}

function isUnavailable(user, iso) {
  return !!iso && (user?.unavailable || []).includes(iso);
}

function populateScaleEvents() {
  const selectEl = document.querySelector('#scaleEventSelect');
  const monthSel = document.querySelector('#scaleMonthSelect');
  if (!selectEl || !monthSel) return;

  // Coordenações que a pessoa pode escalar (liderança geral: todas; coordenador: as suas)
  const deptSel = document.querySelector('#scaleDeptSelect');
  if (deptSel) {
    const allowed = manageableCoordIds();
    const current = deptSel.value;
    deptSel.innerHTML = getCoordinations().filter(c => allowed.includes(c.id))
      .map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    if (allowed.includes(current)) deptSel.value = current;
  }

  // Mês anterior até 3 meses à frente
  const now = new Date();
  const months = [-1, 0, 1, 2, 3].map(n => {
    const d = new Date(now.getFullYear(), now.getMonth() + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const keepMonth = monthSel.value;
  monthSel.innerHTML = months.map(m => `<option value="${m}">${escapeHtml(formatMonthKey(m))}</option>`).join('');
  monthSel.value = months.includes(keepMonth) ? keepMonth : currentMonthKey();
  fillScaleDates();
}

// Sábados do mês (com indicação de escala publicada) e, à parte, outros eventos da Agenda.
function fillScaleDates() {
  const selectEl = document.querySelector('#scaleEventSelect');
  const month = document.querySelector('#scaleMonthSelect')?.value || currentMonthKey();
  const dept = document.querySelector('#scaleDeptSelect')?.value;
  const keep = selectEl.value;
  const today = todayIso();
  const sats = saturdaysOf(month);
  const label = iso => { const [, m, d] = iso.split('-'); return `Sábado ${d}/${m}`; };
  // O culto de sábado cadastrado na Agenda já está na lista de sábados (só fica à parte se já tiver escala própria).
  const others = getEvents().filter(e => {
    if (e.isService || e.isCellEvent) return false;
    const iso = isoLocal(new Date(parseEventDate(e)));
    return iso.startsWith(month) && !(sats.includes(iso) && isCultoEvent(e) && !getAll('next_scales', []).some(s => s.eventId === e.id));
  });
  selectEl.innerHTML =
    `<optgroup label="Sábados de culto">${sats.map(iso => {
      const done = dept && findScale(SERVICE_PREFIX + iso, dept);
      return `<option value="${SERVICE_PREFIX + iso}">${label(iso)}${done ? ' · publicada' : ''}${iso < today ? ' · passado' : ''}</option>`;
    }).join('')}</optgroup>` +
    (others.length ? `<optgroup label="Outros eventos da Agenda">${others.map(e =>
      `<option value="${escapeHtml(e.id)}">${escapeHtml(e.title)} - Dia ${escapeHtml(e.date)}</option>`).join('')}</optgroup>` : '');
  const values = [...selectEl.options].map(o => o.value);
  selectEl.value = values.includes(keep) ? keep : (sats.find(iso => iso >= today) ? SERVICE_PREFIX + sats.find(iso => iso >= today) : values[0]);

  // Calendário: um botão por sábado, marcado quando já há escala da equipe
  const cal = document.querySelector('#scaleSaturdays');
  if (cal) {
    cal.innerHTML = sats.map(iso => {
      const id = SERVICE_PREFIX + iso;
      const done = dept && findScale(id, dept);
      return `<button type="button" class="scale-day${done ? ' done' : ''}${selectEl.value === id ? ' active' : ''}" data-scale-day="${id}">
        <strong>${iso.slice(8)}</strong><span>${done ? 'Publicada' : 'Sem escala'}</span></button>`;
    }).join('');
    cal.onclick = e => {
      const b = e.target.closest('[data-scale-day]');
      if (!b) return;
      selectEl.value = b.dataset.scaleDay;
      renderDynamicScaleFields();
    };
  }
}

// Desenha as funções e os servos do sábado escolhido. Se algum dado salvo estiver num
// formato inesperado, mostra o aviso na tela em vez de deixar a área em branco.
function renderDynamicScaleFields() {
  try {
    drawScaleFields();
  } catch (e) {
    console.error('[montar escala]', e);
    const container = document.querySelector('#dynamicFunctionsContainer');
    if (container) container.innerHTML = `<p class="safety-note" style="grid-column:1/-1">Não foi possível carregar os servos deste dia (${escapeHtml(e.message)}). Recarregue a página; se continuar, avise o suporte com esta mensagem.</p>`;
  }
}

function drawScaleFields() {
  const dept = document.querySelector('#scaleDeptSelect')?.value;
  const eventId = document.querySelector('#scaleEventSelect')?.value;
  const container = document.querySelector('#dynamicFunctionsContainer');
  const msgEl = document.querySelector('#scaleMessage');
  if (msgEl) msgEl.textContent = '';
  document.querySelectorAll('#scaleSaturdays .scale-day').forEach(b => b.classList.toggle('active', b.dataset.scaleDay === eventId));
  if (!container || !dept) return;

  const funcs = coordFunctions(dept);
  if (!funcs.length) {
    container.innerHTML = `<p class="safety-note">A coordenação ${escapeHtml(coordName(dept))} ainda não tem funções cadastradas. A liderança geral pode cadastrá-las na aba Coordenações.</p>`;
    return;
  }

  const existing = findScale(eventId, dept);
  const iso = eventId?.startsWith(SERVICE_PREFIX) ? eventId.slice(SERVICE_PREFIX.length) : '';
  const assignedTo = f => (existing?.assignments || []).filter(a => a.functionName === f).map(a => a.userId);
  const mine = new Set((existing?.assignments || []).map(a => a.userId));
  const eligible = sortPeople(getUsers().filter(u => u.hasServo && servantCoordIds(u).includes(dept) && isServoSchedulable(u.id, dept)),
    document.querySelector('#scaleSortSelect')?.value);
  // Já escalados em OUTRA equipe no mesmo culto
  const busy = new Set(getAll('next_scales', []).filter(s => s.eventId === eventId && s.id !== existing?.id)
    .flatMap(s => s.assignments.map(a => a.userId)));
  const note = u => busy.has(u.id) ? ' (já escalado)' : isUnavailable(u, iso) ? ' (indisponível)' : '';
  const blocked = u => busy.has(u.id) || (isUnavailable(u, iso) && !mine.has(u.id));

  const del = document.querySelector('#deleteScaleBtn');
  if (del) del.hidden = !existing;
  const save = document.querySelector('#saveScaleBtn');
  if (save) save.textContent = existing ? 'Salvar alterações da escala' : 'Publicar escala da equipe';

  if (dept === 'Integracao') {
    container.innerHTML = `<div style="grid-column:1/-1;display:grid;gap:10px">
      <strong>Integração</strong>
      <p class="safety-note">Selecione quem vai recepcionar os visitantes e integrá-los ao culto e à juventude.</p>
      ${eligible.map(u => `<label class="toggle-row"><input type="checkbox" class="scale-func-assign" data-func="Integração" value="${escapeHtml(u.id)}"
        ${mine.has(u.id) ? 'checked' : ''} ${blocked(u) ? 'disabled' : ''}> ${escapeHtml(u.name)}${note(u)}${isAlmostDeep(u) ? ' ' + almostDeepBadge() : ''}</label>`).join('') || '<p>Nenhum integrante disponível.</p>'}
    </div>`;
    return;
  }
  container.innerHTML = funcs.map(f => {
    const chosen = assignedTo(f)[0] || '';
    return `<label style="display:flex;flex-direction:column;gap:4px;">
      Função: <strong>${escapeHtml(f)}</strong>
      <select class="scale-func-assign" data-func="${escapeHtml(f)}">
        <option value="">-- Selecione --</option>
        ${eligible.map(u => `<option value="${escapeHtml(u.id)}" ${u.id === chosen ? 'selected' : ''} ${blocked(u) && u.id !== chosen ? 'disabled' : ''}>${escapeHtml(u.name)}${note(u)}${isAlmostDeep(u) ? ' · Quase DEEP' : ''}</option>`).join('')}
      </select>
    </label>`;
  }).join('');
}

async function saveScaleFromEditor() {
  const eventId = document.querySelector('#scaleEventSelect').value;
  const dept = document.querySelector('#scaleDeptSelect').value;
  const message = document.querySelector('#scaleMessage');
  if (!canEditCoordination(dept)) { message.textContent = 'Você não tem permissão para montar escalas desta coordenação.'; return; }
  if (!eventId) { message.textContent = 'Selecione um sábado ou evento.'; return; }

  const users = getUsers();
  const assignments = [...document.querySelectorAll('.scale-func-assign')]
    .filter(el => el.value && !el.disabled && (el.type !== 'checkbox' || el.checked))
    .map(el => ({ functionName: el.dataset.func, userId: el.value, userName: users.find(u => u.id === el.value)?.name || 'Servo' }));
  if (!assignments.length) { message.textContent = 'Selecione pelo menos uma pessoa.'; return; }

  const existing = findScale(eventId, dept);
  const busy = new Set(getAll('next_scales', []).filter(s => s.eventId === eventId && s.id !== existing?.id)
    .flatMap(s => s.assignments.map(a => a.userId)));
  if (new Set(assignments.map(a => a.userId)).size !== assignments.length || assignments.some(a => busy.has(a.userId))) {
    message.textContent = 'Escolha cada pessoa uma única vez por culto.'; return;
  }
  const kept = new Set((existing?.assignments || []).map(a => a.userId));
  if (assignments.some(a => !kept.has(a.userId) && !isServoSchedulable(a.userId, dept))) {
    message.textContent = 'Escala não publicada. Confira os vínculos, afastamentos e bloqueios.'; return;
  }
  const iso = eventId.startsWith(SERVICE_PREFIX) ? eventId.slice(SERVICE_PREFIX.length) : '';
  const saved = await saveItem('next_scales', {
    id: existing?.id || `scale_${dept}_${eventId}`, eventId, dept, date: iso, assignments,
    updatedAt: Date.now(), updatedBy: currentUser.name, ...(existing ? {} : { createdAt: Date.now() }),
  });
  if (!saved) { message.textContent = SAVE_FAILED; return; }
  fillScaleDates();
  renderDynamicScaleFields();
  message.textContent = existing ? 'Escala atualizada.' : 'Escala publicada. Veja o quadro em Área dos Servos → Escalas.';
  renderMyScales();
}

function deleteScaleFromEditor() {
  const existing = findScale(document.querySelector('#scaleEventSelect').value, document.querySelector('#scaleDeptSelect').value);
  if (!existing || !canEditCoordination(existing.dept)) return;
  showConfirm('Excluir esta escala? As presenças já registradas para ela deixam de aparecer.', async () => {
    if (!(await dbApi.remove('next_scales', existing.id))) return;
    fillScaleDates();
    renderDynamicScaleFields();
    document.querySelector('#scaleMessage').textContent = 'Escala excluída.';
    renderMyScales();
  });
}

// ── Disponibilidade: o servo marca os sábados em que NÃO pode servir ──
function renderMyAvailability() {
  const root = document.querySelector('#myAvailability');
  if (!root) return;
  if (!hasTeam()) { root.innerHTML = ''; return; }
  const today = todayIso();
  const me = getUsers().find(u => u.id === currentUser.id) || currentUser;
  const now = new Date();
  const next = [0, 1, 2].flatMap(n => {
    const d = new Date(now.getFullYear(), now.getMonth() + n, 1);
    return saturdaysOf(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }).filter(iso => iso >= today).slice(0, 8);
  root.innerHTML = `<p class="eyebrow" style="margin-bottom:6px;">Disponibilidade</p>
    <p class="safety-note" style="margin:0 0 10px;">Toque nos sábados em que você <strong>não</strong> poderá servir. A coordenação vê isso ao montar a escala.</p>
    <div class="scale-saturdays">${next.map(iso => {
      const off = isUnavailable(me, iso);
      return `<button type="button" class="scale-day${off ? ' off' : ''}" data-avail="${iso}" aria-pressed="${off}">
        <strong>${iso.slice(8)}/${iso.slice(5, 7)}</strong><span>${off ? 'Indisponível' : 'Disponível'}</span></button>`;
    }).join('')}</div>`;
  root.onclick = e => {
    const b = e.target.closest('[data-avail]');
    if (!b) return;
    const iso = b.dataset.avail;
    const current = (getUsers().find(u => u.id === currentUser.id)?.unavailable || []).filter(d => d >= todayIso());
    const unavailable = current.includes(iso) ? current.filter(d => d !== iso) : [...current, iso].sort();
    saveItem('next_users', { id: currentUser.id, unavailable });
    currentUser.unavailable = unavailable;
    renderMyAvailability();
  };
}

// ── PNG mensal da equipe (modelo do documento NEXT 2027) ──
async function exportMonthPng() {
  const dept = document.querySelector('#scaleDeptSelect')?.value;
  const month = document.querySelector('#scaleMonthSelect')?.value;
  if (!dept || !month) return;
  if (typeof html2canvas === 'undefined') { toast('Gerador de imagem ainda carregando. Tente de novo.', 'warn'); return; }
  const rows = saturdaysOf(month).map(iso => ({ iso, scale: findScale(SERVICE_PREFIX + iso, dept) })).filter(r => r.scale);
  if (!rows.length) { toast('Nenhuma escala publicada neste mês para esta equipe.', 'warn'); return; }

  const used = coordFunctions(dept).filter(f => rows.some(r => r.scale.assignments.some(a => a.functionName === f)));
  const coord = getCoordinations().find(c => c.id === dept);
  const leaders = (coord?.coordinatorIds || []).map(id => personNext(id)?.name).filter(Boolean).join(' e ');
  const [y, m] = month.split('-').map(Number);
  const title = `${MONTHS_PT[m - 1].charAt(0).toUpperCase()}${MONTHS_PT[m - 1].slice(1)} ${y}`;
  const cell = 'padding:12px 10px;border-top:1px solid rgba(255,255,255,0.12);';
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + Math.max(640, 160 + used.length * 150) + 'px;padding:32px;background:#13233a;color:#fff;font-family:"DM Sans",system-ui,sans-serif;border-radius:16px;';
  box.innerHTML = `
    <div style="font-family:Syne,sans-serif;font-weight:900;font-size:34px;letter-spacing:-0.02em;">NEXT.</div>
    <div style="font-weight:800;font-size:22px;margin-top:14px;">ESCALA | ${escapeHtml(coordName(dept).toUpperCase())}</div>
    <div style="opacity:0.75;margin:4px 0 18px;">${escapeHtml(title)}${leaders ? ' · ' + escapeHtml(leaders) : ''}</div>
    <table style="width:100%;border-collapse:collapse;font-size:15px;">
      <thead><tr><th style="text-align:left;padding:8px 10px;opacity:0.7;font-size:13px;">Data</th>${used.map(f => `<th style="text-align:left;padding:8px 10px;opacity:0.7;font-size:13px;">${escapeHtml(f)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr><td style="${cell}white-space:nowrap;">${r.iso.slice(8)} ${MONTHS_PT[m - 1].slice(0, 3)}</td>${used.map(f =>
        `<td style="${cell}">${escapeHtml(r.scale.assignments.filter(a => a.functionName === f).map(a => a.userName).join(' / ') || '—')}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <div style="margin-top:18px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.12);font-size:12px;letter-spacing:0.06em;opacity:0.7;">COORDENAÇÃO · ${escapeHtml(coordName(dept).toUpperCase())}</div>`;
  document.body.appendChild(box);
  try {
    const canvas = await html2canvas(box, { scale: 2, backgroundColor: null });
    const link = document.createElement('a');
    link.download = `escala-${slug(coordName(dept))}-${month}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    toast('PNG da escala gerado.', 'success');
  } catch {
    toast('Erro ao gerar a imagem. Tente novamente.', 'error');
  } finally {
    box.remove();
  }
}

(function injectScaleStyles() {
  if (document.getElementById('scale-styles')) return;
  const style = document.createElement('style');
  style.id = 'scale-styles';
  style.textContent = `
    .scale-saturdays { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }
    .scale-day { display:grid; gap:2px; min-width:86px; padding:8px 10px; border:1.5px solid var(--line); border-radius:10px;
      background:var(--surface); color:var(--ink); font-family:inherit; cursor:pointer; text-align:left; }
    .scale-day strong { font-size:1rem; }
    .scale-day span { font-size:0.72rem; color:var(--muted); font-weight:700; }
    .scale-day.done { border-color:#10b981; }
    .scale-day.done span { color:#059669; }
    .scale-day.off { border-color:#dc2626; background:rgba(220,38,38,0.06); }
    .scale-day.off span { color:#dc2626; }
    .scale-day.active { outline:2px solid var(--blue); outline-offset:1px; }
    .presenca-btns { display:flex; flex-wrap:wrap; gap:6px; justify-content:flex-end; }
    .presenca-btn.justificada { background:#f59e0b; color:#fff; border-color:#f59e0b; }
    .presenca-btn.cancelado { background:#6b7280; color:#fff; border-color:#6b7280; }
    @media (max-width:560px) { .presenca-row { flex-direction:column; align-items:stretch; } .presenca-btns { justify-content:flex-start; } }
  `;
  document.head.appendChild(style);
})();

// ── Registro após o culto: 4 situações ──
// "present" continua gravado (true só para "serviu") para manter os dados antigos compatíveis.
const ATT_STATUS = {
  serviu:          { label: 'Serviu',               short: '✓ Serviu',        cls: 'presente',    color: '#059669' },
  justificada:     { label: 'Ausência justificada', short: 'Justificada',     cls: 'justificada', color: '#b45309' },
  nao_justificada: { label: 'Ausência não justificada', short: 'Não justificada', cls: 'faltou', color: '#dc2626' },
  cancelado:       { label: 'Cancelado',            short: 'Cancelado',       cls: 'cancelado',   color: '#6b7280' },
};

function attStatus(a) {
  if (!a) return '';
  return a.status || (a.present ? 'serviu' : 'nao_justificada');
}

function attBadge(a) {
  const s = ATT_STATUS[attStatus(a)];
  return s
    ? `<span class="occurrence-badge" style="background:${s.color}1a;color:${s.color};border:1px solid ${s.color}4d;">${s.label}</span>`
    : `<span class="occurrence-badge" style="background:rgba(107,114,128,0.1);color:var(--muted);border:1px solid var(--line);">Sem registro</span>`;
}

// Servos Geral é uma projeção por culto. Nunca cria vínculo, escala extra ou relatório.
function generalRole(dept, role) {
  if (dept === 'Integracao') return 'Integração';
  if (dept === 'Intercessao') return 'Intercessão';
  if (dept !== 'Servo') return null;
  const key = slug(role);
  if (key === 'manutencao') return null;
  if (key === 'integracao') return 'Integração';
  if (key === 'intercessao') return 'Intercessão';
  return role;
}

function generalBoard(ev, scales) {
  const roles = new Map([...coordFunctions('Servo'), 'Integração', 'Intercessão'].map(role => [role, new Map()]));
  for (const scale of scales) {
    for (const item of scale.assignments || []) {
      const role = generalRole(scale.dept, item.functionName);
      if (!role) continue;
      if (!roles.has(role)) roles.set(role, new Map());
      roles.get(role).set(item.userId || item.userName, item.userName);
    }
  }
  const cells = [...roles].map(([role, names]) => `
    <div class="escala-col" style="min-width:0;overflow-wrap:anywhere">
      <div class="escala-role">${escapeHtml(role)}</div>
      <div class="escala-names">${[...names.values()].map(n => `<span>${escapeHtml(n)}</span>`).join('') || '—'}</div>
    </div>`);
  const rows = [];
  for (let i = 0; i < cells.length; i += 2) {
    rows.push(`<div class="escala-grid-row" style="grid-template-columns:repeat(${Math.min(2,cells.length-i)},minmax(0,1fr))">${cells.slice(i,i+2).join('')}</div>`);
  }
  const date = [ev.date, ev.month, ev.year].filter(Boolean).join(' de ');
  return `<article style="margin-bottom:24px">
    <div class="escala-table-wrapper">
      <div class="escala-header-main">NEXT · Servos Geral<br>${escapeHtml(ev.title)} · ${escapeHtml(date)} · ${escapeHtml(ev.time)}</div>
      ${rows.join('')}
      <div class="escala-footer-main">Chegue 30 minutos antes para a oração. Em caso de atraso, avise a coordenação do dia.</div>
    </div>
    <button class="ghost-button" type="button" data-export-culto="${escapeHtml(ev.id)}" style="margin-top:10px">Salvar escala deste culto em PNG</button>
  </article>`;
}

function renderMyScales() {
  const container = document.querySelector('#myActiveScales');
  const geral = document.querySelector('#escalaGeralContainer');
  if (!container || !geral) return;
  const access = getMinistryAccess();
  const allowed = visibleCoordIds(access);
  const scales = getAll('next_scales', []);
  renderMyAvailability();
  const cards = [], boards = [];
  const from = Date.now() - 12 * 3600000;
  const upcoming = scaleEvents().filter(ev => audienceAllowed(ev.audience) && parseEventDate(ev) >= from)
    .sort((a, b) => parseEventDate(a) - parseEventDate(b));
  for (const ev of upcoming) {
    const eventScales = scales.filter(s => s.eventId === ev.id && s.assignments?.length);
    const teams = eventScales.filter(s => ['Servo','Intercessao','Integracao'].includes(s.dept));
    const mine = s => s.assignments.find(a => a.userId === currentUser.id);
    for (const s of eventScales) {
      const assignment = mine(s);
      if (!assignment) continue;
      const name = s.dept === 'Integracao' ? 'Integração' : assignment.functionName;
      cards.push(`<article class="feed-card" style="grid-template-columns:1fr;gap:8px;background:var(--surface)">
        <h3>${escapeHtml(ev.title)} · ${escapeHtml(ev.date)} ${escapeHtml(ev.month)} · ${escapeHtml(ev.time)}</h3>
        <strong>${escapeHtml(coordName(s.dept))}${coordName(s.dept) === name ? '' : ' · ' + escapeHtml(name)}</strong>
      </article>`);
    }
    // O quadro compartilhado contém só a escala publicada, sem dados das fichas.
    if (teams.length && (allowed.some(id => ['Servo','Intercessao','Integracao'].includes(id)) || teams.some(mine))) {
      boards.push(generalBoard(ev, teams));
    }
  }
  container.innerHTML = cards.join('') || '<p class="safety-note">Você não tem uma designação pessoal nesta agenda.</p>';
  geral.innerHTML = boards.length ? '<h2>Servos Geral</h2><p class="safety-note">Suporte, Integração e Intercessão por culto. Um traço indica que ainda não há nomes publicados.</p>' + boards.join('') : '';
}


