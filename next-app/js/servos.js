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
    .presenca-btn.presente { background:#10b981; color:#fff; border-color:#10b981; }
    .presenca-btn.faltou   { background:#dc2626; color:#fff; border-color:#dc2626; }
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
        ${mine ? `<p style="margin:0;font-size:0.88rem;">Função: <strong>${escapeHtml(mine.functionName)}</strong></p><div>${attBadge(att)}</div>`
               : `<p style="margin:0;font-size:0.84rem;color:var(--muted);">${scale.assignments?.length || 0} servo(s) escalado(s)</p>`}
      </article>`;
  }).join('');
}

function parseEventDate(ev) {
  if (!ev) return null;
  try {
    const now = new Date();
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
function renderPresencaPanel() {
  const sel = document.getElementById('presencaScaleSelect');
  const listEl = document.getElementById('presencaList');
  const saveBtn = document.getElementById('savePresencaBtn');
  if (!sel || !listEl) return;

  const editableCoords = manageableCoordIds();
  const events = scaleEvents();
  const scales = getAll('next_scales', []).filter(s => editableCoords.includes(s.dept))
    .map(s => ({ s, iso: scaleIso(s) })).sort((a, b) => b.iso.localeCompare(a.iso)).map(x => x.s);
  const keep = sel.value;
  sel.innerHTML = `<option value="">Selecione...</option>` + scales.map(s => {
    const ev = events.find(e => e.id === s.eventId);
    return `<option value="${escapeHtml(s.id)}">${escapeHtml(ev?.title || 'Culto')} · ${formatIsoDate(scaleIso(s))} (${escapeHtml(coordName(s.dept))})</option>`;
  }).join('');
  if (scales.some(s => s.id === keep)) sel.value = keep;

  function renderList() {
    const scale = scales.find(s => s.id === sel.value);
    if (!scale) { listEl.innerHTML = ''; if (saveBtn) saveBtn.style.display = 'none'; return; }
    const existing = getAll('next_attendance', []).filter(a => a.scaleId === scale.id);
    listEl.innerHTML = (scale.assignments || []).map(a => {
      const current = attStatus(existing.find(x => x.userId === a.userId));
      return `
        <div class="presenca-row" data-user-id="${escapeHtml(a.userId)}">
          <span style="font-weight:700;font-size:0.9rem;">${escapeHtml(a.userName)} <span style="font-size:0.78rem;color:var(--muted);font-weight:500;">${escapeHtml(a.functionName)}</span></span>
          <div class="presenca-btns">${Object.entries(ATT_STATUS).map(([key, st]) =>
            `<button class="presenca-btn ${current === key ? st.cls : ''}" data-status="${key}" type="button" aria-pressed="${current === key}">${st.short}</button>`).join('')}</div>
        </div>`;
    }).join('') || `<p class="safety-note">Nenhum servo nesta escala.</p>`;
    if (saveBtn) saveBtn.style.display = 'block';
  }

  listEl.onclick = e => {
    const btn = e.target.closest('.presenca-btn');
    if (!btn) return;
    btn.parentElement.querySelectorAll('.presenca-btn').forEach(b => {
      Object.values(ATT_STATUS).forEach(st => b.classList.remove(st.cls));
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add(ATT_STATUS[btn.dataset.status].cls);
    btn.setAttribute('aria-pressed', 'true');
  };
  sel.onchange = renderList;
  renderList();

  if (saveBtn && !saveBtn._bound) {
    saveBtn._bound = true;
    saveBtn.addEventListener('click', () => {
      const scale = getAll('next_scales', []).find(s => s.id === sel.value);
      if (!scale || !canEditCoordination(scale.dept)) return;
      const users = getUsers();
      document.querySelectorAll('#presencaList .presenca-row').forEach(row => {
        const status = row.querySelector('.presenca-btn[aria-pressed="true"]')?.dataset.status;
        if (!status) return;
        const userId = row.dataset.userId;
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
      });
      const msgEl = document.getElementById('presencaMessage');
      if (msgEl) msgEl.textContent = 'Registros salvos. ✓';
      toast('Registros do culto salvos! ✓', 'success');
    });
  }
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

