// Next · Dashboard de jovens (liderança)
// Líder, pastor, missionária e a liderança geral/pastoral veem quantos jovens o Next tem,
// pesquisam e filtram por idade. Cada indicador abre um pop-up com as pessoas.
// Dados: lista dos jovens (dbApi.youthOverview), acompanhamento (next_youth_care) e
// contagem manual dos cultos (next_culto_counts). Regras do banco: supabase/jovens.sql.

const YOUTH_CARE = 'next_youth_care';
const CULTO_COUNTS = 'next_culto_counts';
const YOUTH_NEW_DAYS = 30;          // "Novos jovens": cadastro nos últimos 30 dias
const YOUTH_ATTENTION_DAYS = 60;    // atenção automática: novo sem célula / deixou de ser ativo
const YOUTH_AVG_CULTOS = 8;         // média dos últimos 8 cultos contados
const YOUTH_MAX_AGE = 18;           // acima de 18 já é do DEEP: não entra no painel
const AGE_BANDS = [[0, 12, 'Até 12'], [13, 13, '13 anos'], [14, 14, '14 anos'], [15, 15, '15 anos'],
  [16, 16, '16 anos'], [17, 17, '17 anos'], [18, 18, '18 anos']];

const youthState = { rows: null, loading: false, error: '', q: '', min: '', max: '' };

function isYouthLeader() {
  return ['lider', 'pastor', 'missionaria', 'admin'].includes(currentUser.role)
    || ['geral', 'pastoral'].includes(getMinistryAccess().level);
}

// ── Dados ──
function youthCareMap() {
  return new Map(getAll(YOUTH_CARE, []).map(c => [c.id, c]));
}
function youthAge(u) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(u.birthday || ''))) return ageNext(u.birthday);
  const age = Number(u.age);
  return String(u.age ?? '') !== '' && Number.isFinite(age) ? age : null;
}
function youthInCell(u) { return u.hasCell === true || !!u.cellId; }
function yearOf(iso) { return String(iso || '').slice(0, 4); }
function youthPlainText(v) { return slug(v).replace(/-/g, ' '); }
function youthName(id) { return getUsers().find(u => u.id === id)?.name || 'Pessoa removida'; }

function youthAttentionReasons(u, care, now = Date.now()) {
  const reasons = [];
  const recent = ms => ms && now - Number(ms) <= YOUTH_ATTENTION_DAYS * 86400000;
  if (care?.attentionReason) reasons.push(care.attentionReason);
  if (recent(u.createdAt) && !youthInCell(u)) reasons.push('Chegou há pouco e ainda não está em célula');
  if (!care?.active && recent(care?.inactiveAt)) reasons.push(`Deixou de ser ativo em ${new Date(Number(care.inactiveAt)).toLocaleDateString('pt-BR')}`);
  return reasons;
}

function youthCountsList() {
  return getAll(CULTO_COUNTS, []).filter(c => /^cc_\d{4}-\d{2}-\d{2}$/.test(c.id))
    .map(c => ({ ...c, serviceDate: c.id.slice(3) })).sort((a, b) => b.serviceDate.localeCompare(a.serviceDate));
}

function youthFiltered() {
  const q = youthPlainText(youthState.q);
  const min = youthState.min === '' ? null : Number(youthState.min);
  const max = youthState.max === '' ? null : Number(youthState.max);
  return (youthState.rows || []).filter(u => {
    if (q && !youthPlainText(u.name).includes(q)) return false;
    if (min == null && max == null) return true;
    const age = youthAge(u);
    return age != null && (min == null || age >= min) && (max == null || age <= max);
  }).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'));
}

// Os nove indicadores, calculados sobre os jovens filtrados.
function youthMetrics(list) {
  const care = youthCareMap();
  const now = Date.now();
  const year = String(new Date().getFullYear());
  const c = u => care.get(u.id) || {};
  const counts = youthCountsList().slice(0, YOUTH_AVG_CULTOS);
  const avg = counts.length ? Math.round(counts.reduce((s, x) => s + Number(x.count || 0), 0) / counts.length) : null;
  const descubra = list.filter(u => c(u).descubra === 'cursando');
  const baptized = list.filter(u => yearOf(c(u).baptizedAt) === year);
  const conv = list.filter(u => yearOf(c(u).conversionDate) === year && c(u).conversionType);
  return {
    year, care, counts, avg,
    total: list,
    active: list.filter(u => c(u).active),
    fresh: list.filter(u => u.createdAt && now - Number(u.createdAt) <= YOUTH_NEW_DAYS * 86400000),
    discipled: list.filter(u => c(u).disciplerId),
    descubra, baptized, conv,
    returned: conv.filter(u => c(u).conversionType === 'reconciliacao'),
    firstTime: conv.filter(u => c(u).conversionType === 'primeira'),
    cells: list.filter(youthInCell),
    attention: list.filter(u => youthAttentionReasons(u, care.get(u.id), now).length),
  };
}

async function loadYouth(force = false) {
  if (youthState.loading || (youthState.rows && !force)) return;
  youthState.loading = true;
  youthState.error = '';
  try {
    // Quem tem mais de 18 fica de fora; sem data de nascimento continua (não dá para saber a idade).
    youthState.rows = (await dbApi.youthOverview()).filter(u => { const age = youthAge(u); return age == null || age <= YOUTH_MAX_AGE; });
  } catch (err) {
    console.error('[Jovens]', err?.message || err);
    youthState.error = 'Não foi possível carregar os jovens. Confira a conexão e se o jovens.sql foi rodado no Supabase.';
    youthState.rows = youthState.rows || [];
  }
  youthState.loading = false;
  renderYouthDashboard();
}

// Ao abrir a aba: mostra o que já tem e atualiza lista, acompanhamento e contagens.
async function openYouthView() {
  renderYouthDashboard();
  if (!youthState.rows) return;   // a primeira carga já foi pedida pelo render
  if (supabaseClient) await Promise.all([dbApi.pullTable(YOUTH_CARE), dbApi.pullTable(CULTO_COUNTS)]);
  loadYouth(true);
}

// ── Tela ──
const YOUTH_KPIS = [
  { key: 'total',     label: 'Total de jovens',            icon: '👥', tone: 'blue' },
  { key: 'active',    label: 'Jovens ativos',              icon: '🔥', tone: 'green', hint: 'participação recorrente' },
  { key: 'fresh',     label: 'Novos jovens',               icon: '✨', tone: 'cyan', hint: `últimos ${YOUTH_NEW_DAYS} dias` },
  { key: 'avg',       label: 'Média de jovens por culto',  icon: '⛪', tone: 'purple' },
  { key: 'discipled', label: 'Jovens sendo discipulados',  icon: '🤝', tone: 'teal' },
  { key: 'baptized',  label: 'Batismos',                   icon: '💧', tone: 'blue' },
  { key: 'conv',      label: 'Conversões',                 icon: '❤️', tone: 'pink' },
  { key: 'cells',     label: 'Jovens em células',          icon: '🏠', tone: 'yellow' },
  { key: 'attention', label: 'Necessitam de atenção',      icon: '⚠️', tone: 'red' },
];

function youthKpiValue(k, m) {
  if (k.key === 'avg') return { value: m.avg ?? '—', hint: m.counts.length ? `últimos ${m.counts.length} cultos contados` : 'nenhum culto contado' };
  if (k.key === 'baptized') return { value: m.baptized.length, hint: `em ${m.year} · ${m.descubra.length} no Descubra` };
  if (k.key === 'conv') return { value: m.conv.length, hint: `em ${m.year} · ${m.returned.length} ${m.returned.length === 1 ? 'voltou' : 'voltaram'} · ${m.firstTime.length} 1ª vez` };
  const n = m[k.key].length;
  const pct = k.key !== 'total' && m.total.length ? `${Math.round(n / m.total.length * 100)}% dos jovens` : '';
  return { value: n, hint: [k.hint, pct].filter(Boolean).join(' · ') };
}

function renderYouthDashboard() {
  const el = document.getElementById('youthDash');
  if (!el || !isYouthLeader()) return;
  if (!youthState.rows) {
    el.innerHTML = '<p class="safety-note">Carregando os jovens...</p>';
    loadYouth();
    return;
  }
  const list = youthFiltered();
  const m = youthMetrics(list);
  const all = youthState.rows.length;
  const noAge = (youthState.min !== '' || youthState.max !== '') ? youthState.rows.filter(u => youthAge(u) == null).length : 0;
  const bands = AGE_BANDS.map(([a, b, label]) => ({ a, b, label, n: youthState.rows.filter(u => { const x = youthAge(u); return x != null && x >= a && x <= b; }).length }));
  const bandMax = Math.max(1, ...bands.map(x => x.n));
  const filterOn = youthState.q || youthState.min !== '' || youthState.max !== '';
  const ageOn = youthState.min !== '' || youthState.max !== '';
  const bandOn = x => ageOn && String(x.a === 0 ? '' : x.a) === youthState.min && String(x.b) === youthState.max;

  el.innerHTML = `
    ${youthState.error ? `<p class="safety-note youth-error" role="alert">${escapeHtml(youthState.error)}</p>` : ''}
    <form class="youth-filters" data-youth-filters role="search">
      <label class="ficha-field youth-search">Pesquisar
        <input type="search" name="q" value="${escapeHtml(youthState.q)}" placeholder="Nome do jovem" autocomplete="off" />
      </label>
      <label class="ficha-field">Idade de<input type="number" name="min" min="0" max="${YOUTH_MAX_AGE}" inputmode="numeric" value="${escapeHtml(youthState.min)}" /></label>
      <label class="ficha-field">até<input type="number" name="max" min="0" max="${YOUTH_MAX_AGE}" inputmode="numeric" value="${escapeHtml(youthState.max)}" /></label>
      <button class="ficha-chip" type="button" data-youth-clear ${filterOn ? '' : 'hidden'}>Limpar filtros</button>
    </form>
    <p class="youth-count" aria-live="polite">Mostrando ${list.length} de ${all} ${all === 1 ? 'jovem' : 'jovens'}${noAge ? ` · ${noAge} sem data de nascimento ficam fora do filtro de idade` : ''}</p>
    <div class="youth-kpis">
      ${YOUTH_KPIS.map(k => {
        const v = youthKpiValue(k, m);
        return `<button type="button" class="youth-kpi tone-${k.tone}" data-youth-kpi="${k.key}" aria-haspopup="dialog">
          <span class="youth-kpi-top"><strong>${v.value}</strong><span aria-hidden="true">${k.icon}</span></span>
          <span class="youth-kpi-label">${k.label}</span>
          <span class="youth-kpi-hint">${escapeHtml(v.hint || '')}</span>
        </button>`;
      }).join('')}
    </div>
    <div class="dash-grid youth-grid">
      <div class="youth-side">
      <section class="dash-box">
        <div class="youth-box-head"><h3>Jovens por idade</h3>${ageOn ? '<button class="ficha-chip" type="button" data-youth-all>Ver geral</button>' : ''}</div>
        ${bands.map(x => { const on = bandOn(x); return `<button type="button" class="dash-bar youth-band${on ? ' is-on' : ''}${ageOn && !on ? ' is-off' : ''}" data-youth-band="${x.a}-${x.b}" aria-pressed="${on}" aria-label="${x.label}: ${x.n} jovens. ${on ? 'Mostrando esta idade; toque para ver geral' : 'Filtrar esta idade'}">
          <span>${x.label}</span><span class="dash-track"><div style="width:${(x.n / bandMax * 100).toFixed(1)}%"></div></span><strong>${x.n}</strong></button>`; }).join('')}
        <p class="youth-note">${ageOn ? `Mostrando ${youthAgeLabel()}. Toque em "Ver geral" para ver de 12 a 18.` : 'Toque numa idade para filtrar.'}</p>
      </section>
      ${youthCellDonutHtml(list)}
      </div>
      <section class="dash-box youth-list-box">
        <h3>Jovens <span class="youth-pop-n">${list.length}</span></h3>
        ${list.length ? `<ul class="youth-list youth-scroll" tabindex="0" aria-label="Lista de jovens; role para ver todos">${list.map(u => youthRowHtml(u, m.care.get(u.id))).join('')}</ul>`
          : '<p class="safety-note">Nenhum jovem encontrado.</p>'}
      </section>
    </div>`;
  bindYouthDonut(el);

  const form = el.querySelector('[data-youth-filters]');
  form.oninput = e => {
    const { name, value } = e.target;
    if (!(name in youthState)) return;
    youthState[name] = name === 'q' ? value : value.replace(/\D/g, '').slice(0, 3);
    const pos = e.target.selectionStart;
    renderYouthDashboard();
    const again = document.querySelector(`#youthDash [name="${name}"]`);
    again?.focus();
    if (name === 'q' && pos != null) again.setSelectionRange(pos, pos);
  };
  el.querySelector('[data-youth-clear]').onclick = () => { Object.assign(youthState, { q: '', min: '', max: '' }); renderYouthDashboard(); };
  // Tocar numa idade filtra; tocar de novo na mesma (ou em "Ver geral") volta para todos de 12 a 18.
  const showAll = () => { Object.assign(youthState, { min: '', max: '' }); renderYouthDashboard(); };
  el.querySelectorAll('[data-youth-all]').forEach(b => b.onclick = showAll);
  el.querySelectorAll('[data-youth-band]').forEach(b => b.onclick = () => {
    if (b.getAttribute('aria-pressed') === 'true') return showAll();
    const [a, z] = b.dataset.youthBand.split('-');
    Object.assign(youthState, { min: a === '0' ? '' : a, max: z });
    renderYouthDashboard();
  });
  el.querySelectorAll('[data-youth-kpi]').forEach(b => b.onclick = () => openYouthKpi(b.dataset.youthKpi));
  el.querySelectorAll('[data-youth-open]').forEach(b => b.onclick = () => openYouthCard(b.dataset.youthOpen));
}

function youthRowHtml(u, care, detail = '') {
  const age = youthAge(u);
  const tags = [
    care?.active ? '<span class="youth-tag ok">Ativo</span>' : '',
    youthInCell(u) ? '<span class="youth-tag">Célula</span>' : '',
    care?.disciplerId ? '<span class="youth-tag">Discipulado</span>' : '',
  ].join('');
  return `<li><button type="button" class="youth-row" data-youth-open="${escapeHtml(u.id)}">
    <span class="youth-avatar" aria-hidden="true">${escapeHtml(u.initials || String(u.name || '?').slice(0, 2).toUpperCase())}</span>
    <span class="youth-row-main"><strong>${escapeHtml(u.name || 'Sem nome')}</strong>
      <small>${age != null ? `${age} anos` : 'Idade não informada'}${detail ? ` · ${detail}` : ''}</small></span>
    <span class="youth-tags">${tags}</span>
  </button></li>`;
}

// Texto do filtro de idade ativo ("15 anos", "até 12 anos", "de 13 a 16 anos").
function youthAgeLabel() {
  const { min, max } = youthState;
  if (min !== '' && min === max) return `${min} anos`;
  if (min === '') return `até ${max} anos`;
  if (max === '') return `${min} anos ou mais`;
  return `de ${min} a ${max} anos`;
}

// ── Distribuição por célula (rosquinha) ──
// Cores fixas por célula (validadas para daltonismo no claro e no escuro): as 5 células com
// mais jovens no total recebem as cores 1 a 5 e as demais ficam em "Outras células". A ordem
// vem da lista completa, então filtrar não troca a cor de nenhuma célula.
const CELL_SLOTS = 5;
function youthCellName(u) {
  if (u.cellName) return u.cellName;
  const known = (window.NEXT_CELLS || []).find(c => c.id === u.cellId);
  return known?.name || 'Não disse qual célula';   // marcou "estou em célula" no cadastro, sem escolher
}
function youthCellGroups(list) {
  const rank = new Map();
  for (const u of (youthState.rows || []).filter(youthInCell)) rank.set(youthCellName(u), (rank.get(youthCellName(u)) || 0) + 1);
  const order = [...rank.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).map(([name]) => name);
  const slotOf = name => { const i = order.indexOf(name); return i >= 0 && i < CELL_SLOTS ? i + 1 : 0; };
  const groups = new Map();
  for (const u of list.filter(youthInCell)) {
    const name = youthCellName(u);
    const slot = slotOf(name);
    const key = slot ? name : 'Outras células';
    if (!groups.has(key)) groups.set(key, { name: key, slot, people: [], cells: new Set() });
    groups.get(key).people.push(u);
    groups.get(key).cells.add(name);
  }
  // Ordem fixa das fatias: cores 1 a 5 e, por último, "Outras células".
  return [...groups.values()].sort((a, b) => (a.slot || 99) - (b.slot || 99));
}
function youthCellDonutHtml(list) {
  const groups = youthCellGroups(list);
  const inCells = groups.reduce((s, g) => s + g.people.length, 0);
  const without = list.length - inCells;
  if (!inCells) return `<section class="dash-box"><div class="youth-box-head"><h3>Distribuição nas células</h3>${youthState.min !== '' || youthState.max !== '' ? '<button class="ficha-chip" type="button" data-youth-all>Ver geral</button>' : ''}</div><p class="safety-note">Nenhum jovem em célula${list.length ? ' neste filtro' : ''}.</p></section>`;
  const GAP = groups.length > 1 ? 0.8 : 0;   // folga entre as fatias (2px da cor do fundo)
  let offset = 0;
  const arcs = groups.map((g, i) => {
    const pct = g.people.length / inCells * 100;
    const arc = `<circle class="cell-arc cell-c${g.slot}" data-cell-i="${i}" cx="21" cy="21" r="15.9155" pathLength="100" fill="none" stroke-width="6"
      stroke-dasharray="${Math.max(pct - GAP, 0.4).toFixed(2)} ${(100 - Math.max(pct - GAP, 0.4)).toFixed(2)}" stroke-dashoffset="${(25 - offset).toFixed(2)}"
      tabindex="0" role="img" aria-label="${escapeHtml(g.name)}: ${g.people.length} (${Math.round(pct)}%)"></circle>`;
    offset += pct;
    return arc;
  }).join('');
  return `<section class="dash-box youth-cells">
    <div class="youth-box-head"><h3>Distribuição nas células</h3>${youthState.min !== '' || youthState.max !== '' ? '<button class="ficha-chip" type="button" data-youth-all>Ver geral</button>' : ''}</div>
    ${youthState.min !== '' || youthState.max !== '' ? `<p class="youth-note">Só ${youthAgeLabel()}.</p>` : '<p class="youth-note">Todas as células, de 12 a 18 anos.</p>'}
    <div class="cell-donut-wrap">
      <div class="cell-donut">
        <svg viewBox="0 0 42 42" aria-hidden="false" focusable="false">${arcs}</svg>
        <div class="cell-donut-center" aria-live="polite" data-cell-center><strong>${inCells}</strong><span>em células</span></div>
      </div>
      <ul class="cell-legend">${groups.map((g, i) => `<li><button type="button" data-cell-i="${i}">
        <i class="cell-swatch cell-c${g.slot}" aria-hidden="true"></i>
        <span class="cell-legend-name">${escapeHtml(g.name)}${g.slot ? '' : ` <small>(${g.cells.size} ${g.cells.size === 1 ? 'célula' : 'células'})</small>`}</span>
        <span class="cell-legend-val"><strong>${Math.round(g.people.length / inCells * 100)}%</strong> · ${g.people.length}</span>
      </button></li>`).join('')}</ul>
    </div>
    <p class="youth-note">${without ? `${without} ${without === 1 ? 'jovem está' : 'jovens estão'} sem célula e não ${without === 1 ? 'entra' : 'entram'} no gráfico. ` : ''}Toque numa célula para ver os jovens.</p>
  </section>`;
}
function bindYouthDonut(el) {
  const box = el.querySelector('.youth-cells');
  if (!box) return;
  const groups = youthCellGroups(youthFiltered());
  const inCells = groups.reduce((s, g) => s + g.people.length, 0);
  const center = box.querySelector('[data-cell-center]');
  const reset = center.innerHTML;
  const focus = i => {
    const g = groups[i];
    box.classList.toggle('has-focus', i != null);
    box.querySelectorAll('[data-cell-i]').forEach(x => x.classList.toggle('is-on', Number(x.dataset.cellI) === i));
    center.innerHTML = g ? `<strong>${Math.round(g.people.length / inCells * 100)}%</strong><span>${escapeHtml(g.name)}</span>` : reset;
  };
  box.querySelectorAll('[data-cell-i]').forEach(x => {
    const i = Number(x.dataset.cellI);
    x.onmouseenter = x.onfocus = () => focus(i);
    x.onmouseleave = x.onblur = () => focus(null);
    x.onclick = () => openYouthCell(groups[i]);
    x.onkeydown = e => { if (e.key === 'Enter' && x.tagName !== 'BUTTON') openYouthCell(groups[i]); };
  });
}
function openYouthCell(g) {
  if (!g) return;
  const care = youthCareMap();
  const body = youthSection(g.slot ? 'Jovens nesta célula' : 'Jovens em outras células', g.people, care, g.slot ? null : u => escapeHtml(youthCellName(u)));
  const { box } = youthModal('youthKpiPop', escapeHtml(g.name), body, true);
  box.querySelectorAll('[data-youth-open]').forEach(b => b.onclick = () => openYouthCard(b.dataset.youthOpen));
}

// ── Pop-ups ──
function youthModal(id, title, body, wide = false) {
  document.getElementById(id)?.remove();
  const box = document.createElement('div');
  box.className = 'ficha-overlay';
  box.id = id;
  box.innerHTML = `
    <section class="ficha-modal nx-stack youth-modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="${id}Title">
      <header class="youth-modal-head">
        <h2 id="${id}Title">${title}</h2>
        <button class="ficha-chip" type="button" data-close>Fechar</button>
      </header>
      ${body}
    </section>`;
  document.body.appendChild(box);
  const opener = document.activeElement;
  const close = () => { box.remove(); opener?.focus?.(); };
  box.querySelector('[data-close]').onclick = close;
  box.onclick = e => { if (e.target === box) close(); };
  box.onkeydown = e => { if (e.key === 'Escape') close(); };
  box.querySelector('[data-close]').focus();
  return { box, close };
}

function youthSection(title, people, care, detailFn) {
  return `<section class="youth-pop-section">
    <h3>${title} <span class="youth-pop-n">${people.length}</span></h3>
    ${people.length ? `<ul class="youth-list">${people.map(u => youthRowHtml(u, care.get(u.id), detailFn ? detailFn(u, care.get(u.id) || {}) : '')).join('')}</ul>`
      : '<p class="safety-note">Ninguém por aqui.</p>'}
  </section>`;
}

function openYouthKpi(key) {
  const m = youthMetrics(youthFiltered());
  const k = YOUTH_KPIS.find(x => x.key === key);
  const dateBr = iso => formatIsoDate(iso);
  let body = '';
  if (key === 'avg') return openCultoCounts();
  if (key === 'baptized') {
    body = `<p class="youth-pop-lead">Quem está fazendo o Descubra e quem já se batizou em ${m.year}.</p>
      <button class="primary-button" type="button" data-youth-add="baptism">+ Adicionar ao Descubra ou batismo</button>
      ${youthSection('Fazendo o Descubra', m.descubra, m.care)}
      ${youthSection(`Batizados em ${m.year}`, m.baptized, m.care, (u, c) => `batizou em ${dateBr(c.baptizedAt)}${c.certificatePath ? ' · 📄 certificado' : ''}`)}`;
  } else if (key === 'conv') {
    body = `<p class="youth-pop-lead">Conversões registradas em ${m.year}.</p>
      <button class="primary-button" type="button" data-youth-add="conversion">+ Registrar conversão</button>
      ${youthSection('Aceitaram Jesus pela primeira vez', m.firstTime, m.care, (u, c) => dateBr(c.conversionDate))}
      ${youthSection('Voltaram para Jesus', m.returned, m.care, (u, c) => dateBr(c.conversionDate))}`;
  } else {
    const detail = {
      discipled: (u, c) => `com ${escapeHtml(youthName(c.disciplerId))}`,
      attention: (u, c) => escapeHtml(youthAttentionReasons(u, c).join(' · ')),
      fresh: u => `chegou em ${new Date(Number(u.createdAt)).toLocaleDateString('pt-BR')}`,
      cells: u => escapeHtml(u.cellName || ''),
    }[key];
    const lead = {
      active: 'Marque quem participa com frequência na ficha de cada jovem (toque no nome).',
      discipled: 'Escolha o discipulador na ficha de cada jovem.',
      attention: `Entra sozinho quem chegou há até ${YOUTH_ATTENTION_DAYS} dias sem célula ou deixou de ser ativo. Também dá para marcar alguém na ficha, com o motivo.`,
    }[key];
    body = `${lead ? `<p class="youth-pop-lead">${lead}</p>` : ''}${youthSection(k.label, m[key], m.care, detail)}`;
  }
  const { box } = youthModal('youthKpiPop', k.label, body, true);
  box.querySelectorAll('[data-youth-open]').forEach(b => b.onclick = () => openYouthCard(b.dataset.youthOpen, key));
  box.querySelector('[data-youth-add]')?.addEventListener('click', e => openYouthQuickAdd(e.currentTarget.dataset.youthAdd));
}

// Procurar o jovem pelo nome e escolher (usado em batismo e conversão).
function youthPickerHtml() {
  return `<div class="youth-picker">
    <label class="ficha-field">Procure o jovem<input type="search" data-pick-q placeholder="Digite o nome" autocomplete="off" /></label>
    <ul class="youth-pick-list" data-pick-list role="listbox" aria-label="Jovens encontrados"></ul>
    <input type="hidden" name="userId" />
    <p class="youth-picked" data-picked hidden></p>
  </div>`;
}
function bindYouthPicker(root) {
  const q = root.querySelector('[data-pick-q]');
  const ul = root.querySelector('[data-pick-list]');
  const hidden = root.querySelector('[name=userId]');
  const picked = root.querySelector('[data-picked]');
  const draw = () => {
    const t = youthPlainText(q.value);
    const found = t ? (youthState.rows || []).filter(u => youthPlainText(u.name).includes(t)).slice(0, 8) : [];
    ul.innerHTML = found.map(u => `<li><button type="button" role="option" data-pick="${escapeHtml(u.id)}">${escapeHtml(u.name)}${youthAge(u) != null ? ` · ${youthAge(u)} anos` : ''}</button></li>`).join('')
      || (t ? '<li class="youth-note">Nenhum jovem com esse nome.</li>' : '');
  };
  q.oninput = draw;
  ul.onclick = e => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    hidden.value = b.dataset.pick;
    picked.hidden = false;
    picked.innerHTML = `Selecionado: <strong>${escapeHtml(youthState.rows.find(u => u.id === b.dataset.pick)?.name || '')}</strong>`;
    ul.innerHTML = '';
    q.value = '';
  };
}

function openYouthQuickAdd(kind) {
  const today = todayIso();
  const body = kind === 'baptism' ? `
    <form class="panel-form youth-form" data-quick style="box-shadow:none;padding:0;border:0">
      ${youthPickerHtml()}
      <label class="ficha-field">Situação<select name="stage">
        <option value="cursando">Fazendo o Descubra</option><option value="batizado">Batizado</option></select></label>
      <label class="ficha-field" data-baptism-date hidden>Data do batismo<input type="date" name="baptizedAt" max="${today}" value="${today}" /></label>
      <label class="ficha-field">Certificado do Descubra (PDF ou foto, até 5 MB)<input type="file" name="certificate" accept="application/pdf,image/jpeg,image/png,image/webp" /></label>
      <button class="primary-button" type="submit">Salvar</button>
      <p class="form-message" role="status" data-msg></p>
    </form>` : `
    <form class="panel-form youth-form" data-quick style="box-shadow:none;padding:0;border:0">
      ${youthPickerHtml()}
      <label class="ficha-field">Tipo<select name="conversionType">
        <option value="primeira">Aceitou Jesus pela primeira vez</option><option value="reconciliacao">Voltou para Jesus</option></select></label>
      <label class="ficha-field">Data<input type="date" name="conversionDate" max="${today}" value="${today}" required /></label>
      <button class="primary-button" type="submit">Registrar</button>
      <p class="form-message" role="status" data-msg></p>
    </form>`;
  const { box, close } = youthModal('youthQuickPop', kind === 'baptism' ? 'Descubra e batismo' : 'Registrar conversão', body);
  const form = box.querySelector('[data-quick]');
  bindYouthPicker(form);
  const stage = form.elements.stage;
  if (stage) stage.onchange = () => { box.querySelector('[data-baptism-date]').hidden = stage.value !== 'batizado'; };
  form.onsubmit = async e => {
    e.preventDefault();
    const msg = form.querySelector('[data-msg]');
    const userId = form.elements.userId.value;
    if (!userId) { msg.textContent = 'Procure e selecione o jovem.'; return; }
    let patch;
    if (kind === 'baptism') {
      const baptized = stage.value === 'batizado';
      if (baptized && !form.elements.baptizedAt.value) { msg.textContent = 'Informe a data do batismo.'; return; }
      patch = { descubra: baptized ? 'concluido' : 'cursando', baptizedAt: baptized ? form.elements.baptizedAt.value : null };
    } else {
      if (!form.elements.conversionDate.value) { msg.textContent = 'Informe a data.'; return; }
      patch = { conversionType: form.elements.conversionType.value, conversionDate: form.elements.conversionDate.value };
    }
    const ok = await saveYouthCare(userId, patch, form.elements.certificate?.files?.[0], msg, form.querySelector('[type=submit]'));
    if (!ok) return;
    close();
    document.getElementById('youthKpiPop')?.remove();
    openYouthKpi(kind === 'baptism' ? 'baptized' : 'conv');
  };
}

async function saveYouthCare(userId, patch, file, msg, btn) {
  const before = youthCareMap().get(userId) || {};
  if (btn) btn.disabled = true;
  if (msg) msg.textContent = 'Salvando...';
  try {
    if (file) {
      patch.certificatePath = await dbApi.uploadCertificate(userId, file);
      patch.certificateName = file.name.slice(0, 120);
    }
    const saved = await saveItem(YOUTH_CARE, { id: userId, ...patch, updatedAt: Date.now(), updatedBy: currentUser.name });
    if (!saved) {
      if (file) dbApi.removeCertificate(patch.certificatePath);   // não deixa o arquivo solto
      throw new Error(SAVE_FAILED);
    }
    if (file && before.certificatePath && before.certificatePath !== patch.certificatePath) dbApi.removeCertificate(before.certificatePath);
    renderYouthDashboard();
    toast('Acompanhamento salvo.', 'success');
    return true;
  } catch (err) {
    if (btn) btn.disabled = false;
    if (msg) msg.textContent = err?.message || 'Não foi possível salvar. Tente de novo.';
    return false;
  }
}

// Ficha de acompanhamento do jovem.
function openYouthCard(userId, backTo = '') {
  const u = (youthState.rows || []).find(x => x.id === userId);
  if (!u) return;
  const c = youthCareMap().get(userId) || {};
  const auto = youthAttentionReasons(u, { ...c, attentionReason: '' });
  const age = youthAge(u);
  const wa = whatsappLink(u.phone);
  const today = todayIso();
  const mentors = getUsers().filter(p => p.id !== userId
    && (['lider', 'sublider', 'pastor', 'missionaria', 'admin'].includes(p.role) || p.hasServo))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
  if (c.disciplerId && !mentors.some(p => p.id === c.disciplerId)) mentors.unshift({ id: c.disciplerId, name: youthName(c.disciplerId) });
  const sel = (a, b) => (a === b ? 'selected' : '');
  const body = `
    <p class="youth-card-meta">${age != null ? `${age} anos` : 'Idade não informada'} · ${youthInCell(u) ? `Célula${u.cellName ? ' ' + escapeHtml(u.cellName) : ''}` : 'Sem célula'}
      ${u.createdAt ? ` · no Next desde ${new Date(Number(u.createdAt)).toLocaleDateString('pt-BR')}` : ''}
      ${wa ? ` · <a href="${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</p>
    <form class="panel-form youth-form" data-card style="box-shadow:none;padding:0;border:0">
      <label class="youth-check"><input type="checkbox" name="active" ${c.active ? 'checked' : ''} /> Jovem ativo (participa com frequência)</label>
      <label class="ficha-field">Discipulador<select name="disciplerId">
        <option value="">Ninguém ainda</option>
        ${mentors.map(p => `<option value="${escapeHtml(p.id)}" ${sel(p.id, c.disciplerId)}>${escapeHtml(p.name)}</option>`).join('')}
      </select></label>
      <fieldset class="youth-fieldset"><legend>Atenção</legend>
        ${auto.length ? `<p class="youth-note">Automático: ${escapeHtml(auto.join(' · '))}</p>` : ''}
        <label class="youth-check"><input type="checkbox" name="attention" ${c.attentionReason ? 'checked' : ''} /> Precisa de atenção</label>
        <label class="ficha-field" data-reason ${c.attentionReason ? '' : 'hidden'}>Motivo<input name="attentionReason" maxlength="140" value="${escapeHtml(c.attentionReason || '')}" placeholder="Ex.: está afastado, passando por um momento difícil" /></label>
      </fieldset>
      <fieldset class="youth-fieldset"><legend>Descubra e batismo</legend>
        <label class="ficha-field">Descubra<select name="descubra">
          <option value="">Não começou</option>
          <option value="cursando" ${sel(c.descubra, 'cursando')}>Fazendo o Descubra</option>
          <option value="concluido" ${sel(c.descubra, 'concluido')}>Concluiu o Descubra</option>
        </select></label>
        <label class="ficha-field">Data do batismo<input type="date" name="baptizedAt" max="${today}" value="${escapeHtml(c.baptizedAt || '')}" /></label>
        <label class="ficha-field">${c.certificatePath ? 'Trocar o certificado' : 'Certificado do Descubra'} (PDF ou foto, até 5 MB)
          <input type="file" name="certificate" accept="application/pdf,image/jpeg,image/png,image/webp" /></label>
        ${c.certificatePath ? `<button class="ficha-chip" type="button" data-cert>📄 Ver certificado${c.certificateName ? ` (${escapeHtml(c.certificateName)})` : ''}</button>` : ''}
      </fieldset>
      <fieldset class="youth-fieldset"><legend>Conversão</legend>
        <label class="ficha-field">Tipo<select name="conversionType">
          <option value="">Sem registro</option>
          <option value="primeira" ${sel(c.conversionType, 'primeira')}>Aceitou Jesus pela primeira vez</option>
          <option value="reconciliacao" ${sel(c.conversionType, 'reconciliacao')}>Voltou para Jesus</option>
        </select></label>
        <label class="ficha-field">Data<input type="date" name="conversionDate" max="${today}" value="${escapeHtml(c.conversionDate || '')}" /></label>
      </fieldset>
      <button class="primary-button" type="submit">Salvar acompanhamento</button>
      <p class="form-message" role="status" data-msg></p>
    </form>`;
  document.getElementById('youthKpiPop')?.remove();
  const { box, close } = youthModal('youthCardPop', escapeHtml(u.name || 'Jovem'), body);
  const form = box.querySelector('[data-card]');
  form.elements.attention.onchange = () => {
    box.querySelector('[data-reason]').hidden = !form.elements.attention.checked;
    if (form.elements.attention.checked) form.elements.attentionReason.focus();
  };
  box.querySelector('[data-cert]')?.addEventListener('click', async () => {
    try {
      const url = await dbApi.certificateUrl(c.certificatePath);
      const a = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener' });
      if (url.startsWith('data:')) a.download = c.certificateName || 'certificado';
      a.click();
    } catch { toast('Não foi possível abrir o certificado.', 'error'); }
  });
  form.onsubmit = async e => {
    e.preventDefault();
    const f = form.elements;
    const msg = form.querySelector('[data-msg]');
    const reason = f.attention.checked ? f.attentionReason.value.trim().slice(0, 140) : '';
    if (f.attention.checked && !reason) { msg.textContent = 'Escreva o motivo da atenção.'; f.attentionReason.focus(); return; }
    if (f.conversionType.value && !f.conversionDate.value) { msg.textContent = 'Informe a data da conversão.'; return; }
    const active = f.active.checked;
    const patch = {
      active,
      disciplerId: f.disciplerId.value || null,
      attentionReason: reason || null,
      attentionBy: reason ? (reason === c.attentionReason ? c.attentionBy : currentUser.name) : null,
      descubra: f.baptizedAt.value ? 'concluido' : (f.descubra.value || null),
      baptizedAt: f.baptizedAt.value || null,
      conversionType: f.conversionType.value || null,
      conversionDate: f.conversionType.value ? f.conversionDate.value : null,
    };
    if (c.active && !active) patch.inactiveAt = Date.now();
    if (active) patch.inactiveAt = null;
    const ok = await saveYouthCare(userId, patch, f.certificate.files[0], msg, form.querySelector('[type=submit]'));
    if (!ok) return;
    close();
    if (backTo) openYouthKpi(backTo);
  };
}

// Contagem manual de jovens por culto (para a média).
function openCultoCounts() {
  const list = youthCountsList();
  const last = typeof lastCultoIso === 'function' ? lastCultoIso() : todayIso();
  const current = list.find(x => x.serviceDate === last);
  const body = `
    <p class="youth-pop-lead">Digite quantos jovens vieram no culto. A média usa os últimos ${YOUTH_AVG_CULTOS} cultos contados e não muda com os filtros.</p>
    <form class="panel-form youth-form youth-count-form" data-count style="box-shadow:none;padding:0;border:0">
      <label class="ficha-field">Culto de<input type="date" name="date" max="${todayIso()}" value="${last}" required /></label>
      <label class="ficha-field">Jovens presentes<input type="number" name="count" min="0" max="2000" step="1" inputmode="numeric" value="${current ? current.count : ''}" required /></label>
      <button class="primary-button" type="submit">Salvar contagem</button>
      <p class="form-message" role="status" data-msg></p>
    </form>
    ${list.length ? `<table class="dash-table"><thead><tr><th>Culto</th><th>Jovens</th><th>Contado por</th></tr></thead>
      <tbody>${list.slice(0, 12).map(x => `<tr><td>${formatIsoDate(x.serviceDate)}</td><td>${Number(x.count)}</td><td>${escapeHtml(x.by || '—')}</td></tr>`).join('')}</tbody></table>`
      : '<p class="safety-note">Nenhum culto contado ainda.</p>'}`;
  const { box, close } = youthModal('youthCountPop', 'Média de jovens por culto', body);
  const form = box.querySelector('[data-count]');
  form.elements.date.onchange = () => {
    const found = youthCountsList().find(x => x.serviceDate === form.elements.date.value);
    form.elements.count.value = found ? found.count : '';
  };
  form.onsubmit = async e => {
    e.preventDefault();
    const msg = form.querySelector('[data-msg]');
    const date = form.elements.date.value;
    const count = Number(form.elements.count.value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayIso()) { msg.textContent = 'Escolha a data de um culto que já aconteceu.'; return; }
    if (form.elements.count.value === '' || !Number.isInteger(count) || count < 0 || count > 2000) { msg.textContent = 'Digite um número inteiro de 0 a 2000.'; return; }
    const saved = await submitWrite(form, msg, () => saveItem(CULTO_COUNTS, { id: `cc_${date}`, count, by: currentUser.name, updatedAt: Date.now() }));
    if (!saved) return;
    toast('Contagem salva.', 'success');
    close();
    renderYouthDashboard();
    openCultoCounts();
  };
}
