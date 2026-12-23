// Next · Área dos Servos: abas, presenças e ocorrências
// Arquivo carregado por next.html; a ordem dos <script> importa.

// ══════════════════════════════════════════════════
//  SERVOS — Sistema de tabs, presença, ocorrências e dashboard
// ══════════════════════════════════════════════════

function isLeaderRole(user = currentUser) {
  return ["lider", "sublider", "pastor", "missionaria", "admin"].includes(user.role);
}

// Injeta CSS das tabs de servos uma única vez
(function injectServoStyles() {
  if (document.getElementById('servo-tab-styles')) return;
  const style = document.createElement('style');
  style.id = 'servo-tab-styles';
  style.textContent = `
    .servos-tab {
      white-space:nowrap; padding:8px 16px; border-radius:99px;
      border:1.5px solid var(--line); background:var(--surface);
      color:var(--muted); font-family:inherit; font-weight:700;
      font-size:0.82rem; cursor:pointer; transition:all 180ms;
      flex-shrink:0;
    }
    .servos-tab.active {
      background:var(--blue); color:#fff; border-color:var(--blue);
    }
    #servosTabBar::-webkit-scrollbar { display:none; }
    .servo-stat-card {
      background:var(--surface); border:1px solid var(--line);
      border-radius:12px; padding:14px 12px; text-align:center;
    }
    .servo-stat-card .stat-num {
      font-family:var(--font-body); font-weight:800; font-variant-numeric:tabular-nums;
      font-size:1.8rem; line-height:1; margin-bottom:4px;
    }
    .servo-stat-card .stat-label {
      font-size:0.72rem; font-weight:700; color:var(--muted);
      text-transform:uppercase; letter-spacing:0.04em;
    }
    .presenca-row {
      display:flex; align-items:center; justify-content:space-between;
      padding:12px 14px; border:1px solid var(--line); border-radius:8px;
      background:var(--surface); gap:10px;
    }
    .presenca-btn {
      min-height:34px; padding:0 12px; border-radius:8px;
      border:1.5px solid var(--line); background:transparent;
      font-family:inherit; font-weight:700; font-size:0.8rem; cursor:pointer;
      transition:all 150ms;
    }
    .presenca-row { flex-wrap:wrap; }
    .presenca-btns { display:flex; flex-wrap:wrap; gap:6px; }
    .presenca-btn:disabled { cursor:default; opacity:0.8; }
    .presenca-btn.presente { background:#10b981; color:#fff; border-color:#10b981; }
    .presenca-btn.faltou   { background:#dc2626; color:#fff; border-color:#dc2626; }
    .culto-summary { display:flex; flex-wrap:wrap; gap:8px; align-items:flex-start; }
    .culto-summary details { border:1px solid var(--line); border-radius:8px; background:var(--surface); padding:6px 10px; }
    .culto-summary summary { cursor:pointer; font-weight:800; font-size:0.84rem; }
    .culto-summary ul { margin:6px 0 2px; padding-left:18px; font-size:0.82rem; color:var(--muted); }
    .occurrence-badge {
      display:inline-flex; align-items:center; gap:4px;
      padding:3px 8px; border-radius:99px; font-size:0.72rem; font-weight:800;
    }
    .blocked-servo-warning {
      background:rgba(220,38,38,0.1); border:1px solid rgba(220,38,38,0.3);
      border-radius:10px; padding:12px 14px; font-size:0.86rem; color:#991b1b;
      font-weight:700; display:flex; align-items:center; gap:8px;
    }
  `;
  document.head.appendChild(style);
})();

// ── Tabs internas da aba Servos ──
function initServoTabs() {
  const tabBar = document.getElementById('servosTabBar');
  if (!tabBar) return;

  // Mostra/esconde abas conforme o acesso ministerial (a cada abertura da área)
  applyMinistryTabs();
  if (tabBar._bound) return;
  tabBar._bound = true;

  tabBar.addEventListener('click', (e) => {
    const tab = e.target.closest('.servos-tab');
    if (!tab) return;
    const target = tab.dataset.stab;
    if (!canView('servos') || !canOpenServoTab(target)) return;
    tabBar.querySelectorAll('.servos-tab').forEach(b => b.setAttribute('aria-pressed', String(b === tab)));

    document.querySelectorAll('.servos-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.servos-panel').forEach(p => p.style.display = 'none');

    tab.classList.add('active');
    const panel = document.getElementById(`stab-${target}`);
    if (panel) panel.style.display = '';

    // Renderiza conforme tab ativa
    if(target==='meu-ministerio')myMinistry();
    if (target === 'minhas-escalas') renderMyScales();
    if (target === 'historico') renderPastScales();
    if (target === 'ocorrencias-jovem') renderMyAttendance();
    if (target === 'presenca') renderPresencaPanel();
    if (target === 'ocorrencias-admin') renderOccurrencesAdmin();
    if (target === 'dashboard') renderServoDashboard();
    if (target === 'fichas') renderServoFichas();
    if (target === 'relatorios') renderServoReports();
    if (target === 'coordenacoes') renderCoordinationsAdmin();
    if (target === 'grupo-semana') renderWeekGroupChat();
  });
}

// Setas nas pontas da barra quando há mais abas do que cabem na tela.
function updateTabArrows() {
  const bar = document.getElementById('servosTabBar');
  const wrap = bar?.closest('.tabs-scroll');
  if (!wrap) return;
  const hiddenRight = bar.scrollWidth - bar.clientWidth - bar.scrollLeft;
  wrap.querySelector('[data-tabs-move="-1"]').hidden = bar.scrollLeft < 4;
  wrap.querySelector('[data-tabs-move="1"]').hidden = hiddenRight < 4;
}

(function bindTabArrows() {
  const bar = document.getElementById('servosTabBar');
  const wrap = bar?.closest('.tabs-scroll');
  if (!wrap) return;
  bar.addEventListener('scroll', updateTabArrows, { passive: true });
  new ResizeObserver(updateTabArrows).observe(bar);
  wrap.addEventListener('click', e => {
    const arrow = e.target.closest('[data-tabs-move]');
    if (arrow) bar.scrollBy({ left: Number(arrow.dataset.tabsMove) * bar.clientWidth * 0.7, behavior: 'smooth' });
    // Aba meio escondida: traz inteira para a tela, sem ficar embaixo da seta.
    const tab = e.target.closest('.servos-tab');
    if (tab) tab.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  });
})();

// ── Escalas passadas ──
function renderPastScales() {
  const container = document.getElementById('myPastScales');
  if (!container) return;
  const periodSel = document.getElementById('histPeriod');
  if (periodSel && !periodSel._bound) { periodSel._bound = true; periodSel.addEventListener('change', renderPastScales); }

  const months = Number(periodSel?.value || 12);
  const now = new Date();
  const from = isoLocal(new Date(now.getFullYear(), now.getMonth() - months, now.getDate()));
  const today = todayIso();
  const events = scaleEvents();
  const acc = getMinistryAccess();
  const attendance = getAll('next_attendance', []);

  const past = getAll('next_scales', [])
    .map(scale => ({ scale, iso: scaleIso(scale), ev: events.find(e => e.id === scale.eventId) }))
    .filter(({ scale, iso }) => iso && iso < today && iso >= from && (
      acc.level ? visibleCoordIds(acc).includes(scale.dept) : scale.assignments?.some(a => a.userId === currentUser.id)))
    .sort((a, b) => b.iso.localeCompare(a.iso));

  if (!past.length) {
    container.innerHTML = `<p class="safety-note">Nenhuma escala neste período.</p>`;
    return;
  }

  container.innerHTML = past.map(({ scale, iso, ev }) => {
    const mine = scale.assignments?.find(a => a.userId === currentUser.id);
    const att = attendance.find(a => a.scaleId === scale.id && a.userId === currentUser.id);
    return `
      <article class="feed-card" style="grid-template-columns:1fr;gap:8px;background:var(--surface);opacity:0.9;">
        <span class="feed-tag" style="background:var(--line);color:var(--muted);width:fit-content;padding:2px 8px;">Equipe ${escapeHtml(coordName(scale.dept))}</span>
        <h3 style="margin:4px 0;">${escapeHtml(ev?.title || 'Culto')} · ${formatIsoDate(iso)}</h3>
        ${mine ? `<p style="margin:0;font-size:0.88rem;">Função: <strong>${escapeHtml(mine.functionName)}</strong></p>${canSeeAttendance() ? `<div>${attBadge(att)}</div>` : ''}`
               : `<p style="margin:0;font-size:0.84rem;color:var(--muted);">${scale.assignments?.length || 0} servo(s) escalado(s)</p>`}
      </article>`;
  }).join('');
}

function parseEventDate(ev) {
  if (!ev) return null;
  try {
    // Eventos antigos não guardam o ano: vale o da criação (data no registro ou no id).
    const created = Number(ev.createdAt) || Number(/_(\d{13})$/.exec(String(ev.id || ''))?.[1]);
    const now = created ? new Date(created) : new Date();
    const day = parseInt(ev.date);
    const names='janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
    const ix=names.indexOf(String(ev.month||'').trim().toLowerCase());
    const mo=ix<0?now.getMonth():ix;
    const yr=Number(ev.year)||(now.getFullYear()+(now.getMonth()===11&&mo===0?1:0));
    return new Date(yr, mo, day).getTime();
  } catch { return null; }
}

// ── Minhas presenças e ocorrências (visão do jovem) ──
function renderMyAttendance() {
  const container = document.getElementById('myAttendanceList');
  const badgeEl = document.getElementById('myServoStatusBadge');
  if (!container) return;

  const occurrences=getOccurrences(currentUser.id);
  const attendance = getAll('next_attendance', []).filter(a => a.userId === currentUser.id);
  const scales = getAll('next_scales', []);
  const events = scaleEvents();
  const blocked = isServoBlocked(currentUser.id);
  const occCount = occurrences.length;

  // Badge de status
  if (badgeEl) {
    if (blocked) {
      const unlockDate = new Date(blocked.until).toLocaleDateString('pt-BR');
      badgeEl.innerHTML = `<div class="blocked-servo-warning">🔒 Você está bloqueado da escala até ${unlockDate}. Fale com a liderança.</div>`;
    } else if (occurrences.some(o=>o.coordinationId&&occurrences.filter(x=>x.coordinationId===o.coordinationId).length%3===2)) {
      badgeEl.innerHTML='<p>Há uma equipe com duas ocorrências no ciclo. A terceira na mesma equipe bloqueia todas as escalas por 30 dias.</p>';
    } else if (occCount > 0) {
      badgeEl.innerHTML = `<div style="background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:12px 14px;font-size:0.86rem;color:var(--muted);font-weight:700;">ℹ️ Você tem ${occCount} ocorrência(s) registrada(s).</div>`;
    } else {
      badgeEl.innerHTML = `<div style="background:rgba(16,185,129,0.07);border:1px solid rgba(16,185,129,0.25);border-radius:10px;padding:12px 14px;font-size:0.86rem;color:#059669;font-weight:700;">✅ Nenhuma ocorrência — continue assim!</div>`;
    }
  }

  const myScaleIds = scales.filter(s => s.assignments?.some(a => a.userId === currentUser.id));
  if (!myScaleIds.length && !occurrences.length) {
    container.innerHTML = `<p class="safety-note">Nenhuma escala registrada ainda.</p>`;
    return;
  }

  const rows = myScaleIds.map(scale => {
    const ev = events.find(e => e.id === scale.eventId);
    const att = attendance.find(a => a.scaleId === scale.id);
    const st = ATT_STATUS[attStatus(att)];
    const statusIcon = st ? '' : '⏳';
    const statusLabel = st ? st.label : 'Aguardando';
    const statusColor = st ? st.color : 'var(--muted)';

    return `
      <article class="feed-card" style="grid-template-columns:1fr;gap:6px;background:var(--surface);">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <strong style="font-size:0.95rem;">${ev ? `${escapeHtml(ev.title)} — Dia ${ev.date}` : 'Evento'}</strong>
            <span style="display:block;font-size:0.78rem;color:var(--blue);font-weight:800;">Equipe ${escapeHtml(coordName(scale.dept))}</span>
          </div>
          <span style="font-size:0.8rem;font-weight:800;color:${statusColor};">${statusIcon} ${statusLabel}</span>
        </div>
      </article>
    `;
  }).join('');

  const occRows = occurrences.length ? `
    <div style="margin-top:16px;">
      <p class="eyebrow" style="margin-bottom:8px;">Ocorrências Registradas</p>
      ${occurrences.map(o => `
        <article style="border:1px solid rgba(220,38,38,0.25);border-radius:8px;padding:10px 14px;background:rgba(220,38,38,0.04);margin-bottom:8px;">
          <strong style="font-size:0.88rem;color:#dc2626;">⚠️ ${o.coordinationId?teamLabel(o.coordinationId)+" · ":""}${escapeHtml(o.reason)}</strong>
          ${o.note ? `<p style="margin:4px 0 0;font-size:0.82rem;color:var(--muted);">${escapeHtml(o.note)}</p>` : ''}
          <span style="font-size:0.74rem;color:var(--muted);">${new Date(o.createdAt).toLocaleDateString('pt-BR')} — registrada por ${escapeHtml(o.addedBy || 'Liderança')}</span>
        </article>
      `).join('')}
    </div>
  ` : '';

  container.innerHTML = rows + occRows || `<p class="safety-note">Nenhum registro encontrado.</p>`;
}

// ── Controle de Presença (liderança) ──
// Cada sábado tem duas chamadas por equipe:
//  1. Servindo no culto: quem está na escala (Serviu / Justificada / Não justificada / Cancelado).
//  2. Chamada da equipe: todos os servos da equipe (Presente / Faltou). Quem está escalado aparece
//     já marcado conforme a chamada 1 e não é editado ali.
// A chamada da equipe fica em next_attendance com kind 'culto' (sem scaleId).
const CULTO_ATT = {
  presente: { short: '✓ Presente', cls: 'presente' },
  faltou:   { short: 'Faltou',     cls: 'faltou' },
};

function cultoAttId(iso, dept, userId) { return `cul_${iso}_${dept}_${userId}`; }

// Últimos 12 sábados até hoje + datas passadas de escalas das equipes que a pessoa edita.
function presencaDates() {
  const today = todayIso();
  const out = new Set();
  const d = new Date(); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 1) % 7));
  for (let i = 0; i < 12; i++) { out.add(isoLocal(d)); d.setDate(d.getDate() - 7); }
  const coords = manageableCoordIds();
  getAll('next_scales', []).forEach(s => {
    const iso = scaleIso(s);
    if (iso && iso <= today && coords.includes(s.dept)) out.add(iso);
  });
  return [...out].sort().reverse();
}

function presencaRow(userId, name, sub, options, current, { locked = false, scaleId = '' } = {}) {
  return `
    <div class="presenca-row" data-user-id="${escapeHtml(userId)}"${scaleId ? ` data-scale-id="${escapeHtml(scaleId)}"` : ''}${locked ? ' data-locked="1"' : ''}>
      <span style="font-weight:700;font-size:0.9rem;">${escapeHtml(name)} <span style="font-size:0.78rem;color:var(--muted);font-weight:500;">${sub}</span></span>
      <div class="presenca-btns">${Object.entries(options).map(([key, st]) =>
        `<button class="presenca-btn ${current === key ? st.cls : ''}" data-status="${key}" type="button" aria-pressed="${current === key}"${locked ? ' disabled' : ''}>${st.short}</button>`).join('')}</div>
    </div>`;
}

function pressPresenca(row, status, options) {
  row.querySelectorAll('.presenca-btn').forEach(b => {
    const on = b.dataset.status === status;
    Object.values(options).forEach(st => b.classList.remove(st.cls));
    if (on) b.classList.add(options[b.dataset.status].cls);
    b.setAttribute('aria-pressed', String(on));
  });
}

function pressedPresenca(row) {
  return row.querySelector('.presenca-btn[aria-pressed="true"]')?.dataset.status || '';
}

// Serviu → presente no culto; ausência na escala → faltou; cancelado ou sem marcação → em branco.
function cultoFromServing(status) {
  return status === 'serviu' ? 'presente' : ['justificada', 'nao_justificada'].includes(status) ? 'faltou' : '';
}

function saveServingAttendance(scale, userId, status, users) {
  const existing = getAll('next_attendance', []).find(a => a.scaleId === scale.id && a.userId === userId);
  saveItem('next_attendance', {
    id: existing?.id || `att_${scale.id}_${userId}`, scaleId: scale.id, userId,
    status, present: status === 'serviu', updatedAt: Date.now(), updatedBy: currentUser.name,
  });
  // Só a ausência não justificada gera ocorrência. Corrigindo o registro, a ocorrência automática é anulada.
  const auto = getAll('next_occurrences', []).find(o => o.userId === userId && o.scaleId === scale.id && !o.voided);
  if (status === 'nao_justificada' && !auto) {
    addOccurrence(userId, users.find(u => u.id === userId)?.name || 'Servo', 'Falta sem aviso',
      `Ausência não justificada na escala de ${formatIsoDate(scaleIso(scale))}`, scale.id);
  } else if (status !== 'nao_justificada' && auto) {
    saveItem('next_occurrences', { id: auto.id, voided: true, voidedBy: currentUser.name, voidedAt: Date.now() });
    const f = rawFile(userId); recordNext(f, 'Ocorrência anulada · registro corrigido para ' + ATT_STATUS[status].label, scale.dept); storeNext(f);
  }
}

// ── Lembrete de chamada (Início) ──
// Coordenador que ainda não fez a chamada do último sábado de culto vê um aviso no Início.
const CULTO_START_HOUR = 19;

function lastCultoIso(now = new Date()) {
  const d = new Date(now); d.setHours(0, 0, 0, 0);
  const isSaturday = now.getDay() === 6;
  if (isSaturday && now.getHours() < CULTO_START_HOUR) d.setDate(d.getDate() - 7);
  else d.setDate(d.getDate() - ((d.getDay() + 1) % 7));
  return isoLocal(d);
}

function pendingCallDepts(iso = lastCultoIso()) {
  const { coordIds } = getMinistryAccess();
  if (!coordIds.length) return [];
  const att = getAll('next_attendance', []);
  const scales = getAll('next_scales', []);
  return coordIds.filter(dept => {
    const hasTeam = getUsers().some(u => u.hasServo && servantCoordIds(u).includes(dept));
    if (!hasTeam) return false;
    const scaleIds = new Set(scales.filter(s => s.dept === dept && scaleIso(s) === iso).map(s => s.id));
    return !att.some(a => a.id?.startsWith(`cul_${iso}_${dept}_`) || scaleIds.has(a.scaleId));
  });
}

function renderCallReminder() {
  const card = document.getElementById('callReminderCard');
  if (!card) return;
  const iso = lastCultoIso();
  const pending = pendingCallDepts(iso);
  card.hidden = !pending.length;
  if (!pending.length) { card.innerHTML = ''; return; }
  const names = pending.map(id => escapeHtml(coordName(id))).join(', ');
  card.innerHTML = `
    <span class="call-reminder-icon" aria-hidden="true">✅</span>
    <div class="call-reminder-text">
      <p class="eyebrow">Lembrete de chamada</p>
      <strong>Falta a chamada do culto de ${formatIsoDate(iso)}</strong>
      <span>${pending.length > 1 ? 'Equipes' : 'Equipe'}: ${names}</span>
    </div>
    <button class="primary-button" type="button" data-call-dept="${escapeHtml(pending[0])}" data-call-date="${iso}">Fazer chamada</button>`;
  card.querySelector('button').onclick = e => openCallFor(e.currentTarget.dataset.callDate, e.currentTarget.dataset.callDept);
}

function openCallFor(iso, dept) {
  setView('servos');
  document.querySelector('.servos-tab[data-stab="presenca"]')?.click();
  const dateSel = document.getElementById('presencaDateSelect');
  const deptSel = document.getElementById('presencaDeptSelect');
  if (!dateSel || !deptSel) return;
  if ([...dateSel.options].some(o => o.value === iso)) dateSel.value = iso;
  if ([...deptSel.options].some(o => o.value === dept)) deptSel.value = dept;
  dateSel.onchange?.();
}

function renderPresencaPanel() {
  const dateSel = document.getElementById('presencaDateSelect');
  const deptSel = document.getElementById('presencaDeptSelect');
  const servingEl = document.getElementById('presencaServing');
  const teamEl = document.getElementById('presencaTeam');
  const saveBtn = document.getElementById('savePresencaBtn');
  const msgEl = document.getElementById('presencaMessage');
  if (!dateSel || !deptSel || !servingEl || !teamEl || !saveBtn) return;

  const coords = manageableCoordIds();
  const keepDate = dateSel.value, keepDept = deptSel.value;
  const dates = presencaDates();
  dateSel.innerHTML = dates.map(iso => `<option value="${iso}">${formatIsoDate(iso)}${iso === todayIso() ? ' · hoje' : ''}</option>`).join('');
  if (dates.includes(keepDate)) dateSel.value = keepDate;
  deptSel.innerHTML = getCoordinations().filter(c => coords.includes(c.id))
    .map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
  if (coords.includes(keepDept)) deptSel.value = keepDept;
  deptSel.closest('label').hidden = coords.length < 2;

  const servingOf = (iso, dept) => getAll('next_scales', []).filter(s => s.dept === dept && scaleIso(s) === iso)
    .flatMap(s => (s.assignments || []).map(a => ({ ...a, scaleId: s.id })));

  // Quem está escalado aparece na chamada da equipe com a marcação da lista de cima.
  const syncLocked = () => {
    servingEl.querySelectorAll('.presenca-row').forEach(r => {
      const mirror = teamEl.querySelector(`.presenca-row[data-locked][data-user-id="${CSS.escape(r.dataset.userId)}"]`);
      if (mirror) pressPresenca(mirror, cultoFromServing(pressedPresenca(r)), CULTO_ATT);
    });
  };

  const renderLists = () => {
    if (msgEl) msgEl.textContent = '';
    const iso = dateSel.value, dept = deptSel.value;
    if (!iso || !dept) { servingEl.innerHTML = teamEl.innerHTML = ''; saveBtn.style.display = 'none'; return; }
    const att = getAll('next_attendance', []);
    const serving = servingOf(iso, dept);
    servingEl.innerHTML = serving.map(a => presencaRow(a.userId, a.userName, escapeHtml(a.functionName), ATT_STATUS,
      attStatus(att.find(x => x.scaleId === a.scaleId && x.userId === a.userId)), { scaleId: a.scaleId })).join('')
      || '<p class="safety-note">Nenhuma escala desta equipe neste sábado.</p>';
    const servingIds = new Set(serving.map(a => a.userId));
    const team = sortPeople(getUsers().filter(u => u.hasServo && servantCoordIds(u).includes(dept)), 'az');
    teamEl.innerHTML = team.map(u => servingIds.has(u.id)
      ? presencaRow(u.id, u.name, 'Escalado · marcado na lista de cima', CULTO_ATT, '', { locked: true })
      : presencaRow(u.id, u.name, '', CULTO_ATT, att.find(x => x.id === cultoAttId(iso, dept, u.id))?.status || '')
    ).join('') || '<p class="safety-note">Nenhum servo nesta equipe.</p>';
    syncLocked();
    saveBtn.style.display = 'block';
  };

  servingEl.onclick = e => {
    const btn = e.target.closest('.presenca-btn');
    if (!btn) return;
    pressPresenca(btn.closest('.presenca-row'), btn.dataset.status, ATT_STATUS);
    syncLocked();
  };
  teamEl.onclick = e => {
    const btn = e.target.closest('.presenca-btn:not(:disabled)');
    if (btn) pressPresenca(btn.closest('.presenca-row'), btn.dataset.status, CULTO_ATT);
  };
  dateSel.onchange = deptSel.onchange = renderLists;
  renderLists();

  saveBtn.onclick = () => {
    const iso = dateSel.value, dept = deptSel.value;
    if (!iso || !canEditCoordination(dept)) return;
    const users = getUsers();
    const scales = getAll('next_scales', []);
    let saved = 0;
    servingEl.querySelectorAll('.presenca-row').forEach(row => {
      const status = pressedPresenca(row);
      const scale = scales.find(s => s.id === row.dataset.scaleId);
      if (!status || !scale) return;
      saveServingAttendance(scale, row.dataset.userId, status, users);
      saved++;
    });
    teamEl.querySelectorAll('.presenca-row:not([data-locked])').forEach(row => {
      const status = pressedPresenca(row);
      if (!status) return;
      saveItem('next_attendance', {
        id: cultoAttId(iso, dept, row.dataset.userId), kind: 'culto', serviceDate: iso, dept,
        userId: row.dataset.userId, status, updatedAt: Date.now(), updatedBy: currentUser.name,
      });
      saved++;
    });
    if (msgEl) msgEl.textContent = saved ? 'Chamada salva. ✓' : 'Marque ao menos uma pessoa antes de salvar.';
    if (saved) toast('Chamada do culto salva! ✓', 'success');
  };
}

// ── Ocorrências — funções core ──
function getOccurrences(userId) {
  const scales=getAll('next_scales',[]),access=getMinistryAccess();
  return getAll('next_occurrences',[]).map(o=>({...o,coordinationId:o.coordinationId||scales.find(s=>s.id===o.scaleId)?.dept||''})).filter(o=>!o.voided&&
   (!userId||userId===o.userId)&&(userId===currentUser.id||['geral','pastoral'].includes(access.level)||access.coordIds.includes(o.coordinationId)&&openPeriod(rawFile(o.userId),o.coordinationId)));
}

function isServoBlocked(userId) {
  const blocks = getAll('next_servo_blocks', []);
  const block = blocks.sort((a,b)=>b.until-a.until).find(b => b.userId === userId && b.until > Date.now());
  return block || null;
}

function addOccurrence(userId,userName,reason,note='',scaleId=null,team=''){
 const coordinationId=scaleId?getAll('next_scales',[]).find(s=>s.id===scaleId)?.dept:team;
 const f=rawFile(userId);
 if(!canEditCoordination(coordinationId)||!openPeriod(f,coordinationId))return;
 if(scaleId&&getOccurrences(userId).some(o=>o.scaleId===scaleId))return;
 const occ={id:uidNext(),userId,userName,reason,note,scaleId,coordinationId,addedBy:currentUser.name,createdAt:Date.now()};
 saveItem('next_occurrences',occ);
 recordNext(f,'Ocorrência · '+reason,coordinationId);
 const count=getOccurrences(userId).filter(o=>o.coordinationId===coordinationId).length;
 if(count&&count%3===0){
  saveItem('next_servo_blocks',{id:uidNext(),userId,userName,coordinationId,until:Date.now()+30*86400000,reason:'3 ocorrências na mesma equipe',addedBy:currentUser.name});
  recordNext(f,'Bloqueio geral por 30 dias', '', 'common');
  toast(userName+' está bloqueado em todas as equipes por 30 dias.','warn');
 }
 storeNext(f);return occ;
}

// ── Gerenciar Ocorrências (admin view) ──
function renderOccurrencesAdmin() {
  const servoSel = document.getElementById('occurrenceServoSelect');
  const blockSel = document.getElementById('blockServoSelect');
  const listEl = document.getElementById('allOccurrencesList');
  if (!servoSel) return;

  // Preenche selects de servos (somente os que a pessoa pode editar)
  const servants = getUsers().filter(u => u.hasServo && canEditServo(u));
  const team=elNext('occurrenceTeam');
  team.innerHTML=manageableCoordIds().map(t=>`<option value="${escapeHtml(t)}">${teamLabel(t)}</option>`).join('');
  const opts=users=>'<option value="">Selecione...</option>'+users.map(u=>`<option value="${escapeHtml(u.id)}">${escapeHtml(u.name)}</option>`).join('');
  team.onchange=()=>servoSel.innerHTML=opts(servants.filter(u=>servantCoordIds(u).includes(team.value)));
  team.onchange();
  if(blockSel){blockSel.innerHTML=opts(servants);blockSel.closest('.panel-form').style.display=canManage()?'':'none';}

  // Botão adicionar ocorrência
  const addBtn = document.getElementById('addOccurrenceBtn');
  if (addBtn && !addBtn._bound) {
    addBtn._bound = true;
    addBtn.addEventListener('click', () => {
      const userId = servoSel.value;
      const reason = document.getElementById('occurrenceReason')?.value;
      const note = document.getElementById('occurrenceNote')?.value.trim();
      if (!userId) { toast('Selecione um servo.', 'warn'); return; }
      const servant = getUsers().find(u => u.id === userId);
      if (!servant || !canEditServo(servant)) return;
      if(!addOccurrence(userId,servant.name,reason,note,null,team.value))return;
      const msgEl = document.getElementById('occurrenceMessage');
      if (msgEl) msgEl.textContent = `Ocorrência registrada para ${servant?.name || 'Servo'}. ✓`;
      renderAllOccurrences();
    });
  }

  // Bloquear / desbloquear
  const blockBtn = document.getElementById('blockServoBtn');
  const unblockBtn = document.getElementById('unblockServoBtn');
  if (blockBtn && !blockBtn._bound) {
    blockBtn._bound = true;
    blockBtn.addEventListener('click', () => {
      const userId = blockSel?.value;
      if(!canManage())return;
      if (!getUsers().some(u => u.id === userId && canEditServo(u))) return;
      if (!userId) { toast('Selecione um servo.', 'warn'); return; }
      const servant = getUsers().find(u => u.id === userId);
      const until = Date.now() + 30 * 24 * 3600 * 1000;
      saveItem('next_servo_blocks', {
        id: `block_${Date.now()}_${userId}`,
        userId, userName: servant?.name, until,
        reason: 'Bloqueio manual pela liderança',
        addedBy: currentUser.name,
      });
      const f=rawFile(userId);recordNext(f,'Bloqueio geral por 30 dias','','common');storeNext(f);
      const msgEl = document.getElementById('blockMessage');
      if (msgEl) msgEl.textContent = `${servant?.name || 'Servo'} bloqueado por 1 mês. ✓`;
      toast(`${servant?.name} bloqueado da escala por 1 mês.`, 'warn');
    });
  }
  if (unblockBtn && !unblockBtn._bound) {
    unblockBtn._bound = true;
    unblockBtn.addEventListener('click', () => {
      const userId = blockSel?.value;
      if(!canManage())return;
      if (!getUsers().some(u => u.id === userId && canEditServo(u))) return;
      if (!userId) { toast('Selecione um servo.', 'warn'); return; }
      const servant = getUsers().find(u => u.id === userId);
      const blocks = getAll('next_servo_blocks', []);
      blocks.filter(b => b.userId === userId).forEach(b => {
        saveItem('next_servo_blocks', { ...b, until: 0 });
      });
      const f=rawFile(userId);recordNext(f,'Desbloqueio geral','','common');storeNext(f);
      const msgEl = document.getElementById('blockMessage');
      if (msgEl) msgEl.textContent = `${servant?.name || 'Servo'} desbloqueado. ✓`;
      toast(`${servant?.name} desbloqueado da escala.`, 'success');
    });
  }

  renderAllOccurrences();
}

function renderAllOccurrences() {
  const listEl = document.getElementById('allOccurrencesList');
  if (!listEl) return;
  const visibleIds = new Set(visibleServants().map(u => u.id));
  const occs = getOccurrences(null).filter(o => visibleIds.has(o.userId)).sort((a, b) => b.createdAt - a.createdAt);
  if (!occs.length) {
    listEl.innerHTML = `<p class="safety-note">Nenhuma ocorrência registrada ainda.</p>`;
    return;
  }

  // Agrupa por servo
  const byUser = {};
  occs.forEach(o => {
    const key=o.userId+'|'+o.coordinationId;
    if(!byUser[key])byUser[key]={name:escapeHtml(o.userName)+' · '+(o.coordinationId?teamLabel(o.coordinationId):'Legado'),items:[]};
    byUser[key].items.push(o);
  });

  listEl.innerHTML = Object.entries(byUser).map(([uid, data]) => {
    const blocked = isServoBlocked(data.items[0].userId);
    const count = data.items.length;
    const countColor = count >= 3 ? '#dc2626' : count >= 2 ? '#b45309' : 'var(--muted)';
    return `
      <article style="border:1px solid var(--line);border-radius:10px;padding:14px;background:var(--surface);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong style="font-size:0.95rem;">${escapeHtml(data.name)}</strong>
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:0.78rem;font-weight:800;color:${countColor};">${count} ocorrência(s)</span>
            ${blocked ? `<span class="occurrence-badge" style="background:rgba(220,38,38,0.12);color:#dc2626;border:1px solid rgba(220,38,38,0.3);">🔒 Bloqueado</span>` : ''}
          </div>
        </div>
        ${data.items.map(o => `
          <div style="padding:8px 0;border-top:1px solid var(--line);display:flex;justify-content:space-between;align-items:start;gap:8px;">
            <div>
              <span style="font-size:0.84rem;font-weight:700;color:#dc2626;">⚠️ ${escapeHtml(o.reason)}</span>
              ${o.note ? `<p style="margin:2px 0 0;font-size:0.78rem;color:var(--muted);">${escapeHtml(o.note)}</p>` : ''}
            </div>
            <span style="font-size:0.72rem;color:var(--muted);white-space:nowrap;">${new Date(o.createdAt).toLocaleDateString('pt-BR')}</span>
          </div>
        `).join('')}
      </article>
    `;
  }).join('');
}

