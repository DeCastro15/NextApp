// Next · dashboard da liderança
// Arquivo carregado por next.html; a ordem dos <script> importa.

// ══════════════════════════════════════════════════
//  DASHBOARD DA LIDERANÇA (Fase 4)
//  Liderança geral/pastoral: todas as coordenações. Coordenador: só as suas.
//  Os filtros escolhem pessoas; clicar em um indicador abre a lista correspondente.
// ══════════════════════════════════════════════════
const dashState = { month: '', area: '', status: '', cell: '', presence: '', reports: '', drill: '' };

const DASH_KPIS = [
  { key: 'all',      label: 'Servos cadastrados', test: () => true },
  { key: 'active',   label: 'Servos ativos',      test: r => r.file.status === 'ativo' },
  { key: 'cell',     label: 'Inseridos em células', test: r => r.file.inCell === 'sim' },
  { key: 'nocell',   label: 'Sem célula',         test: r => r.file.inCell !== 'sim' },
  { key: 'done',     label: 'Relatórios realizados', test: r => r.done > 0, count: rows => rows.reduce((n, r) => n + r.done, 0) },
  { key: 'pending',  label: 'Relatórios pendentes',  test: r => r.pending > 0, count: rows => rows.reduce((n, r) => n + r.pending, 0) },
];

function dashPresenceBand(rate) {
  if (rate == null) return 'none';
  return rate >= 80 ? 'high' : rate >= 50 ? 'mid' : 'low';
}

// Uma linha por servo visível, já com os números do mês e da equipe filtrados.
function dashRows(access) {
  const { month, area } = dashState;
  const vis = visibleCoordIds(access);
  const teams = area ? [area] : vis;
  const keys = reportKeySet(month);
  const pairs = reportPairs(access, month).filter(p => teams.includes(p.coordId));
  const range = { from: `${month}-01`, to: `${month}-31` };
  return visibleServants(access)
    .filter(u => servantCoordIds(u).some(t => teams.includes(t)))
    .map(u => {
      const mine = pairs.filter(p => p.user.id === u.id);
      const done = mine.filter(p => isReported(keys, u.id, p.coordId)).length;
      return { user: u, file: getServoFile(u.id, area), stats: getServoStats(u.id, teams, range),
               done, pending: mine.length - done, pendingTeams: mine.filter(p => !isReported(keys, u.id, p.coordId)).map(p => p.coordId) };
    });
}

function dashFilter(rows) {
  const { status, cell, presence, reports } = dashState;
  return rows.filter(r =>
    (!status || (status === '__followup' ? r.file.needsFollowUp : r.file.status === status)) &&
    (!cell || (cell === 'sim' ? r.file.inCell === 'sim' : r.file.inCell !== 'sim')) &&
    (!presence || dashPresenceBand(r.stats.rate) === presence) &&
    (!reports || (reports === 'pendentes' ? r.pending > 0 : r.pending === 0 && r.done > 0)));
}

function renderLeaderDashboard() {
  const filtersEl = document.getElementById('leaderFilters');
  if (!filtersEl) return;
  const access = getMinistryAccess();
  if (!access.level) { filtersEl.innerHTML = ''; return; }
  if (!dashState.month) dashState.month = currentMonthKey();
  const vis = visibleCoordIds(access);
  if (dashState.area && !vis.includes(dashState.area)) dashState.area = '';

  const opt = (v, l, cur) => `<option value="${escapeHtml(v)}" ${v === cur ? 'selected' : ''}>${escapeHtml(l)}</option>`;
  const select = (key, label, options) =>
    `<label class="ficha-field">${label}<select data-dash="${key}">${options}</select></label>`;
  filtersEl.innerHTML =
    select('month', 'Período', monthOptions(12).map(m => opt(m, formatMonthKey(m), dashState.month)).join('')) +
    select('area', 'Coordenação', opt('', 'Todas', dashState.area) + getCoordinations().filter(c => vis.includes(c.id)).map(c => opt(c.id, c.name, dashState.area)).join('')) +
    select('status', 'Status', opt('', 'Todos', dashState.status) + Object.entries(SERVO_STATUS).map(([k, v]) => opt(k, v.label, dashState.status)).join('') + opt('__followup', 'Necessita de acompanhamento', dashState.status)) +
    select('cell', 'Célula', opt('', 'Todos', dashState.cell) + opt('sim', 'Em célula', dashState.cell) + opt('nao', 'Sem célula', dashState.cell)) +
    select('presence', 'Presença em escala', opt('', 'Todas', dashState.presence) + opt('high', '80% ou mais', dashState.presence) + opt('mid', '50% a 79%', dashState.presence) + opt('low', 'Abaixo de 50%', dashState.presence) + opt('none', 'Sem registro', dashState.presence)) +
    select('reports', 'Relatórios', opt('', 'Todos', dashState.reports) + opt('pendentes', 'Com pendência', dashState.reports) + opt('realizados', 'Em dia', dashState.reports));
  filtersEl.onchange = e => {
    const key = e.target.dataset.dash;
    if (!key) return;
    dashState[key] = e.target.value;
    renderLeaderDashboard();
  };

  const all = dashRows(access);
  const rows = dashFilter(all);

  // Indicadores (clicáveis)
  document.getElementById('leaderKpis').innerHTML = DASH_KPIS.map(k => {
    const n = k.count ? k.count(rows) : rows.filter(k.test).length;
    return `<button type="button" class="servo-stat-card dash-kpi${dashState.drill === k.key ? ' active' : ''}" data-kpi="${k.key}" aria-pressed="${dashState.drill === k.key}">
      <div class="stat-label">${k.label}</div><div class="stat-num">${n}</div></button>`;
  }).join('');
  document.getElementById('leaderKpis').onclick = e => {
    const b = e.target.closest('[data-kpi]');
    if (!b) return;
    dashState.drill = dashState.drill === b.dataset.kpi ? '' : b.dataset.kpi;
    renderLeaderDashboard();
  };

  // Acompanhamento mensal por coordenação (% de relatórios realizados)
  const keys = reportKeySet(dashState.month);
  const ids = new Set(rows.map(r => r.user.id));
  const pairs = reportPairs(access, dashState.month).filter(p => ids.has(p.user.id));
  const coords = getCoordinations().filter(c => vis.includes(c.id) && (!dashState.area || c.id === dashState.area));
  document.getElementById('leaderByCoord').innerHTML = `<h3>Acompanhamento mensal por coordenação</h3>` + coords.map(c => {
    const group = pairs.filter(p => p.coordId === c.id);
    const done = group.filter(p => isReported(keys, p.user.id, c.id)).length;
    const pct = group.length ? Math.round(done / group.length * 100) : null;
    return `<div class="dash-bar"><span>${escapeHtml(c.name)}</span>
      <div class="dash-track"><div style="width:${pct ?? 0}%"></div></div><strong>${pct == null ? '—' : pct + '%'}</strong></div>`;
  }).join('');

  // Pendências por área
  const late = dashState.month < currentMonthKey();
  const pendRows = coords.flatMap(c => {
    const reportsMissing = pairs.filter(p => p.coordId === c.id && !isReported(keys, p.user.id, c.id)).length;
    const care = rows.filter(r => servantCoordIds(r.user).includes(c.id) && getServoFile(r.user.id, c.id).needsFollowUp).length;
    return [
      reportsMissing && [c.name, late ? 'Relatórios em atraso' : 'Relatórios pendentes', reportsMissing],
      care && [c.name, 'Necessita de acompanhamento', care],
    ].filter(Boolean);
  }).sort((a, b) => b[2] - a[2]);
  document.getElementById('leaderPending').innerHTML = `<h3>Pendências para acompanhamento</h3>` + (pendRows.length
    ? `<table class="dash-table"><thead><tr><th>Área</th><th>Tipo de pendência</th><th>Qtd.</th></tr></thead><tbody>${pendRows.map(([a, t, n]) =>
        `<tr><td>${escapeHtml(a)}</td><td>${escapeHtml(t)}</td><td>${n}</td></tr>`).join('')}</tbody></table>`
    : '<p class="safety-note">Nenhuma pendência neste período.</p>');

  // Detalhamento do indicador escolhido
  const drillEl = document.getElementById('leaderDrill');
  const kpi = DASH_KPIS.find(k => k.key === dashState.drill);
  drillEl.hidden = !kpi;
  if (!kpi) { drillEl.innerHTML = ''; return; }
  const list = rows.filter(kpi.test).sort((a, b) => String(a.user.name).localeCompare(String(b.user.name), 'pt-BR'));
  drillEl.innerHTML = `<h3>${escapeHtml(kpi.label)} · ${list.length}</h3>` + (list.map(r => `
    <button type="button" class="ficha-card" data-dash-user="${escapeHtml(r.user.id)}">
      ${servoAvatarHtml(r.user, 36)}
      <span style="flex:1;min-width:0;display:grid;gap:3px;">
        <strong>${escapeHtml(r.user.name)}</strong>
        <span style="font-size:0.76rem;color:var(--blue);font-weight:700;">${escapeHtml(formatServoType(r.user.servoType))}</span>
        <span style="display:flex;flex-wrap:wrap;gap:6px;">${servoStatusBadge(r.file.status)}${r.file.needsFollowUp ? servoFollowUpBadge() : ''}
          ${r.pending ? `<span class="occurrence-badge" style="background:rgba(220,38,38,0.1);color:#dc2626;border:1px solid rgba(220,38,38,0.3);">Relatório: ${escapeHtml(r.pendingTeams.map(coordName).join(', '))}</span>` : ''}</span>
        <span style="font-size:0.76rem;color:var(--muted);">${r.file.inCell === 'sim' ? 'Em célula' : 'Sem célula'} · Presença ${r.stats.rate == null ? 'sem registro' : r.stats.rate + '%'}</span>
      </span><span aria-hidden="true" style="color:var(--muted)">›</span>
    </button>`).join('') || '<p class="safety-note">Ninguém com esses filtros.</p>');
  drillEl.onclick = e => {
    const b = e.target.closest('[data-dash-user]');
    if (b) openServoFicha(b.dataset.dashUser, dashState.area);
  };
}

(function injectDashStyles() {
  if (document.getElementById('dash-styles')) return;
  const style = document.createElement('style');
  style.id = 'dash-styles';
  style.textContent = `
    .dash-filters { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:10px; margin-bottom:16px; }
    .dash-kpis { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin-bottom:16px; }
    .dash-kpi { font-family:inherit; color:var(--ink); cursor:pointer; text-align:left; display:grid; gap:8px; }
    .dash-kpi .stat-num { color:var(--ink); margin:0; }
    .dash-kpi:hover, .dash-kpi.active { border-color:var(--blue); box-shadow:0 0 0 2px rgba(47,115,248,0.2); }
    .dash-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:12px; margin-bottom:16px; }
    .dash-box { border:1px solid var(--line); border-radius:12px; padding:14px; background:var(--surface); display:grid; gap:10px; align-content:start; }
    .dash-box h3 { font-size:0.95rem; margin:0; }
    .dash-bar { display:grid; grid-template-columns:minmax(90px,120px) 1fr 44px; align-items:center; gap:10px; font-size:0.86rem; }
    .dash-track { height:8px; background:var(--line); border-radius:99px; overflow:hidden; }
    .dash-track div { height:100%; background:var(--blue); border-radius:99px; }
    .dash-bar strong { text-align:right; }
    .dash-table { width:100%; border-collapse:collapse; font-size:0.84rem; }
    .dash-table th { text-align:left; color:var(--muted); font-weight:700; padding:6px 4px; border-bottom:1px solid var(--line); }
    .dash-table td { padding:8px 4px; border-bottom:1px solid var(--line); }
    @media (max-width:560px) { .dash-kpis { grid-template-columns:repeat(2,minmax(0,1fr)); } }
  `;
  document.head.appendChild(style);
})();

// ── Dashboard ──
function renderServoDashboard() {
  renderLeaderDashboard();
  const summaryEl = document.getElementById('dashboardSummary');
  const byServoEl = document.getElementById('dashboardByServo');
  const byCultEl = document.getElementById('dashboardByCult');
  if (!summaryEl) return;

  const servants = visibleServants();
  const servantIds = new Set(servants.map(u => u.id));
  const visCoords = visibleCoordIds();
  const scales = getAll('next_scales', []).filter(s => visCoords.includes(s.dept));
  const occs = getOccurrences(null).filter(o => servantIds.has(o.userId));
  // Cancelamentos não entram nas métricas.
  const attendance = getAll('next_attendance', []).filter(a => servantIds.has(a.userId) && scales.some(s => s.id === a.scaleId) && attStatus(a) !== 'cancelado');
  const events = scaleEvents();
  const blocks = getAll('next_servo_blocks', []).filter(b => b.until > Date.now());

  const totalServants = servants.filter(u => getServoFile(u.id).status === 'ativo').length;
  const totalScales = scales.length;
  const totalOccs = occs.length;

  summaryEl.innerHTML = `
    <div class="servo-stat-card">
      <div class="stat-num" style="color:var(--blue);">${totalServants}</div>
      <div class="stat-label">Servos Ativos</div>
    </div>
    <div class="servo-stat-card">
      <div class="stat-num" style="color:#10b981;">${totalScales}</div>
      <div class="stat-label">Escalas Criadas</div>
    </div>
    <div class="servo-stat-card">
      <div class="stat-num" style="color:${totalOccs > 0 ? '#dc2626' : '#10b981'};">${totalOccs}</div>
      <div class="stat-label">Ocorrências</div>
    </div>
  `;

  // Por servo
  byServoEl.innerHTML = servants.map(u => {
    const userOccs=visCoords.map(t=>[t,occs.filter(o=>o.userId===u.id&&o.coordinationId===t).length]).filter(x=>x[1]).map(([t,n])=>teamLabel(t)+' · '+n).join(' / ');
    const userAtt = attendance.filter(a => a.userId === u.id);
    const presences = userAtt.filter(a => a.present).length;
    const absences = userAtt.filter(a => !a.present).length;
    const total = userAtt.length;
    const rate = total > 0 ? Math.round((presences / total) * 100) : null;
    const blocked = blocks.some(b => b.userId === u.id);
    const barColor = (rate ?? 100) >= 80 ? '#10b981' : (rate ?? 100) >= 60 ? '#f59e0b' : '#dc2626';

    return `
      <article style="border:1px solid var(--line);border-radius:10px;padding:14px;background:var(--surface);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <div>
            <strong style="font-size:0.92rem;">${escapeHtml(u.name)}</strong>
            <span style="display:block;font-size:0.74rem;color:var(--blue);font-weight:700;">${formatServoType(u.servoType)}</span>
          </div>
          <div style="text-align:right;">
            ${blocked ? `<span class="occurrence-badge" style="background:rgba(220,38,38,0.12);color:#dc2626;border:1px solid rgba(220,38,38,0.3);">🔒</span>` : ''}
            ${userOccs ? `<span class="occurrence-badge" style="background:rgba(251,191,36,0.12);color:#92400e;border:1px solid rgba(251,191,36,0.3);">${userOccs} occ.</span>` : ''}
          </div>
        </div>
        <div style="display:flex;gap:14px;font-size:0.8rem;font-weight:700;color:var(--muted);margin-bottom:8px;">
          <span>✅ ${presences} presente(s)</span>
          <span>❌ ${absences} falta(s)</span>
          ${rate !== null ? `<span style="color:${barColor};">📊 ${rate}%</span>` : ''}
        </div>
        ${rate !== null ? `
          <div style="height:5px;background:var(--line);border-radius:99px;overflow:hidden;">
            <div style="height:100%;width:${rate}%;background:${barColor};border-radius:99px;transition:width 600ms;"></div>
          </div>
        ` : '<p style="font-size:0.78rem;color:var(--muted);margin:0;">Nenhuma presença registrada ainda.</p>'}
      </article>
    `;
  }).join('') || `<p class="safety-note">Nenhum servo cadastrado ainda.</p>`;

  // Por culto
  byCultEl.innerHTML = scales.map(scale => {
    const ev = events.find(e => e.id === scale.eventId);
    const scaleAtt = attendance.filter(a => a.scaleId === scale.id);
    const present = scaleAtt.filter(a => a.present).length;
    const absent = scaleAtt.filter(a => !a.present).length;
    const total = scale.assignments?.length || 0;
    const scaleOccs = occs.filter(o => o.scaleId === scale.id).length;

    return `
      <article style="border:1px solid var(--line);border-radius:10px;padding:14px;background:var(--surface);">
        <strong style="font-size:0.9rem;">${ev ? `${escapeHtml(ev.title)} — Dia ${ev.date}` : 'Evento'}</strong>
        <span style="display:block;font-size:0.76rem;color:var(--blue);font-weight:700;margin-bottom:8px;">Equipe ${escapeHtml(coordName(scale.dept))} · ${total} servo(s) escalado(s)</span>
        <div style="display:flex;gap:14px;font-size:0.8rem;font-weight:700;color:var(--muted);">
          <span>✅ ${present} presente(s)</span>
          <span>❌ ${absent} falta(s)</span>
          ${scaleOccs > 0 ? `<span style="color:#dc2626;">⚠️ ${scaleOccs} ocorrência(s)</span>` : ''}
        </div>
      </article>
    `;
  }).join('') || `<p class="safety-note">Nenhuma escala criada ainda.</p>`;
}

