// Next · relatórios mensais
// Arquivo carregado por next.html; a ordem dos <script> importa.

// ── Aba "Relatórios": visão geral e pendências ──
// Agrupa por ID, nunca pelo nome. Os filtros selecionam pessoas, preservando a visão dos demais vínculos.
function renderPeopleSummary(rows, month, access) {
  const root = document.getElementById('relPeople');
  if (!root) return;
  root.innerHTML = '';
  const list = document.getElementById('relList');
  const consolidated = access.level === 'geral' || access.level === 'pastoral';
  list.hidden = consolidated;
  list.style.display = consolidated ? 'none' : 'grid';
  if (!consolidated) return;
  const users = new Map(rows.map(p => [p.user.id, p.user]));
  const keys = reportKeySet(month);
  const visible = visibleCoordIds(access);
  const periodRows=reportPairs(access,month);
  root.innerHTML = `<h3 style="margin:0 0 8px">Por pessoa · ${users.size}</h3>
    <p style="color:var(--muted);font-size:.85rem;margin:0 0 12px">Os filtros selecionam pessoas. Cada ficha mostra todas as equipes do mês. Selecione uma equipe para abrir o relatório.${access.level === 'pastoral' ? ' Acesso de consulta.' : ''}</p>` +
    ([...users.values()].map(user => {
      const teams=periodRows.filter(x=>x.user.id===user.id).map(x=>x.coordId);
      const done = teams.filter(id => isReported(keys,user.id,id)).length;
      return `<article class="ficha-readonly" style="margin:0 0 10px">
        <button type="button" data-person="${escapeHtml(user.id)}" style="background:none;border:0;color:var(--ink);font-weight:700;text-align:left;padding:4px 0;cursor:pointer">${escapeHtml(user.name)} · ${done}/${teams.length} · Ver ficha</button>
        <div style="display:flex;flex-wrap:wrap;gap:6px">${teams.map(id => {
          const state = reportStateFor(user.id,month,id,keys);
          return `<button class="ficha-chip" type="button" data-person="${escapeHtml(user.id)}" data-team="${escapeHtml(id)}">${escapeHtml(coordName(id))} ${reportStateBadge(state)}</button>`;
        }).join('')}</div></article>`;
    }).join('') || '<p class="safety-note">Nenhuma pessoa com esses filtros.</p>');
  root.onclick = e => {
    const btn = e.target.closest('[data-person]');
    if (!btn) return;
    if (btn.dataset.team) openServoReport(btn.dataset.person,month,btn.dataset.team);
    else openServoFicha(btn.dataset.person);
  };
}

function renderServoReports() {
  const listEl = document.getElementById('relList');
  if (!listEl) return;

  const access = getMinistryAccess();
  if (!access.level) {
    listEl.innerHTML = `<p class="safety-note">Você não tem acesso aos relatórios.</p>`;
    return;
  }

  const monthSel = document.getElementById('relMonth');
  const areaSel = document.getElementById('relArea');
  const filterSel = document.getElementById('relFilter');

  if (monthSel) {
    const previousMonth=monthSel.value;
    const earliest=getAll(SERVO_FILES_COLLECTION,[]).flatMap(f=>(f.periods||[]).map(p=>p.start||p.knownFrom)).sort()[0]||todayIso();
    const months=[...new Set([...monthOptions(Math.max(12,1+12*(+todayIso().slice(0,4)-Number(earliest.slice(0,4)))+Number(todayIso().slice(5,7))-Number(earliest.slice(5,7)))),...getAll(SERVO_REPORTS_COLLECTION,[]).map(r=>r.month).filter(m=>/^\d{4}-\d{2}$/.test(m))])].sort().reverse();
    monthSel.innerHTML = months.map(m => `<option value="${m}">${escapeHtml(formatMonthKey(m))}</option>`).join('');
    if(previousMonth&&months.includes(previousMonth))monthSel.value=previousMonth;
  }
  if(monthSel&&!monthSel._bound){
    monthSel._bound=true;
    [monthSel, areaSel, filterSel].forEach(el => el.addEventListener('change', renderServoReports));
    listEl.addEventListener('click', (e) => {
      const card = e.target.closest('[data-report-user]');
      if (card) openServoReport(card.dataset.reportUser, monthSel.value, card.dataset.reportCoord);
    });
  }

  // Filtro de área sempre refeito (coordenações podem mudar)
  const vis = visibleCoordIds(access);
  const coords = getCoordinations().filter(c => vis.includes(c.id));
  {
    const current = areaSel.value;
    areaSel.innerHTML = `<option value="">Todas as áreas</option>` +
      coords.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    if ([...areaSel.options].some(o => o.value === current)) areaSel.value = current;
  }

  const month = monthSel.value || currentMonthKey();
  const area = areaSel.value;
  const filter = filterSel.value;
  const keys = reportKeySet(month);
  const pairs = reportPairs(access,month).map(p => ({ ...p, done: isReported(keys, p.user.id, p.coordId) }));

  // Resumo geral (considera todas as áreas visíveis)
  const doneCount = pairs.filter(p => p.done).length;
  const pendingCount = pairs.length - doneCount;
  const pct = pairs.length ? Math.round((doneCount / pairs.length) * 100) : 0;
  const summaryEl = document.getElementById('relSummary');
  if (summaryEl) {
    const chip = (num, label, color) => `
      <div class="servo-stat-card"><div class="stat-num" style="color:${color};">${num}</div><div class="stat-label">${label}</div></div>`;
    summaryEl.innerHTML =
      chip(pairs.length, 'Esperados', 'var(--blue)') +
      chip(doneCount, 'Realizados', '#10b981') +
      chip(pendingCount, 'Pendentes', pendingCount ? '#dc2626' : '#10b981') +
      chip(pct + '%', 'Concluído', pct === 100 ? '#10b981' : '#b45309');
  }

  // Acompanhamento por coordenação
  const byAreaEl = document.getElementById('relByArea');
  if (byAreaEl) {
    byAreaEl.innerHTML = coords.map(c => {
      const group = pairs.filter(p => p.coordId === c.id);
      const done = group.filter(p => p.done).length;
      const missing = group.length - done;
      const p = group.length ? Math.round((done / group.length) * 100) : 0;
      const color = p >= 80 ? '#10b981' : p >= 50 ? '#f59e0b' : '#dc2626';
      return `
        <div style="border:1px solid var(--line);border-radius:10px;padding:12px 14px;background:var(--surface);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="font-size:0.9rem;">${escapeHtml(c.name)}</strong>
            <span style="font-size:0.8rem;font-weight:800;color:${color};">${group.length ? p + '%' : '—'}</span>
          </div>
          <div style="height:6px;background:var(--line);border-radius:99px;overflow:hidden;">
            <div style="height:100%;width:${p}%;background:${color};border-radius:99px;"></div>
          </div>
          <span style="display:block;margin-top:6px;font-size:0.76rem;color:var(--muted);font-weight:700;">
            ${group.length ? `${done} de ${group.length} realizados · ${missing} pendente(s)` : 'Nenhum servo nesta área'}
          </span>
        </div>`;
    }).join('');
  }

  // Lista filtrada
  const rows = pairs.filter(p => {
    if (area && p.coordId !== area) return false;
    if (filter === 'pendentes' && p.done) return false;
    if (filter === 'realizados' && !p.done) return false;
    return true;
  }).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) ||
    String(a.user.name).localeCompare(String(b.user.name), 'pt-BR'));

  const reports = getAll(SERVO_REPORTS_COLLECTION, []);
  renderPeopleSummary(rows, month, access);
  const consultNote = access.level === 'pastoral'
    ? `<p class="safety-note" style="margin:0 0 4px;">👁️ Modo consulta: você pode ler os relatórios, mas não preenchê-los.</p>` : '';

  listEl.innerHTML = consultNote + (rows.map(p => {
    const state = p.done ? 'done' : (month < currentMonthKey() ? 'late' : 'pending');
    const rep = p.done ? reports.find(r => r.userId === p.user.id && r.month === month && r.coordinationId === p.coordId) : null;
    return `
      <button type="button" class="ficha-card" data-report-user="${escapeHtml(p.user.id)}" data-report-coord="${escapeHtml(p.coordId)}">
        ${servoAvatarHtml(p.user, 40)}
        <span style="flex:1;min-width:0;display:grid;gap:3px;">
          <strong style="font-size:0.92rem;">${escapeHtml(p.user.name)}</strong>
          <span style="font-size:0.76rem;color:var(--blue);font-weight:700;">${escapeHtml(coordName(p.coordId))}</span>
          ${rep ? `<span style="font-size:0.74rem;color:var(--muted);">Atualizado em ${new Date(rep.updatedAt || rep.createdAt || Date.now()).toLocaleDateString('pt-BR')} por ${escapeHtml(rep.updatedBy || '—')}${rep.apoioLideranca === 'sim' ? ' · 🤝 Pede apoio da liderança' : ''}</span>` : ''}
        </span>
        ${reportStateBadge(state)}
      </button>`;
  }).join('') || `<p class="safety-note">Nenhum servo encontrado com esses filtros.</p>`);
}

// ── Formulário do relatório mensal (modal) ──
function reportPairs(access=getMinistryAccess(),month=currentMonthKey()){
 const vis=visibleCoordIds(access),pairs=new Map();
 const users=getUsers(),all=access.level==='geral'||access.level==='pastoral';
 const add=(user,coordId)=>pairs.set(user.id+'|'+coordId,{user,coordId});
 for(const user of users){
  const f=rawFile(user.id);
  for(const p of f.periods){
   if(!vis.includes(p.team)||(!all&&!openPeriod(f,p.team)))continue;
   const start=(p.start||p.knownFrom).slice(0,7);
   if(start>month || (p.end&&p.end.slice(0,7)<=month) || (p.status==='inativo'&&!p.end))continue;
   add(user,p.team);
  }
 }
 for(const r of getAll(SERVO_REPORTS_COLLECTION,[])){
  if(r.month!==month||!vis.includes(r.coordinationId))continue;
  const u=users.find(u=>u.id===r.userId);
  if(u&&(all||servantCoordIds(u).includes(r.coordinationId)))add(u,r.coordinationId);
 }
 return [...pairs.values()];
}
function monthWindow(m,now=todayIso()){
 const [y,k]=m.split('-').map(Number);
 return m<=now.slice(0,7)&&now<=isoLocal(new Date(y,k,5));
}
function reportRights(id,m,t){
 const a=getMinistryAccess(),f=rawFile(id),p=openPeriod(f,t);
 const all=['geral','pastoral'].includes(a.level);
 const r=getServoReport(id,m,t);
 const eligible=reportPairs(a,m).some(x=>x.user.id===id&&x.coordId===t);
 const read=!!(all&&r || eligible&&(all||p&&canEditCoordination(t,a)));
 const edit=read&&!!t&&!archivedTeam(t)&&m<=currentMonthKey()&&(a.level==='geral'||(a.level==='coordenacao'&&p&&monthWindow(m)&&canEditCoordination(t,a)));
 const date=m===currentMonthKey()?todayIso():isoLocal(new Date(+m.slice(0,4),+m.slice(5),0));
 const period=f.periods.find(o=>o.team===t&&(o.start||o.knownFrom)<=date&&(!o.end||o.end>=date));
 const simple=r?!!r.simple:!!leaveFor(f,period,date);
 return {read,edit,simple};
}
function reportOverview(r){
 const yn=x=>x==='sim'?'Sim':x==='nao'?'Não':'—';
 return (r.simple?'Acompanhamento simplificado':`Servindo · ${yn(r.servindo)} / Cultos · ${yn(r.frequentaCultos)} / Célula · ${yn(r.emCelula)}`)+' / Contato · '+yn(r.contato);
}
function openServoReport(id,m,t){
 const who=personNext(id),rights=reportRights(id,m,t);
 if(!rights.read||!who)return;
 const old=getServoReport(id,m,t),r=old||{},simple=rights.simple;
 const field=(key,label,initial='')=>{
   const val=r[key]??initial;
   return `<label class="ficha-field">${label}<select name="${key}" required><option value="">Selecione</option><option value="sim" ${val==='sim'?'selected':''}>Sim</option><option value="nao" ${val==='nao'?'selected':''}>Não</option></select></label>`;
 };
 const end=isoLocal(new Date(+m.slice(0,4),+m.slice(5),0));
 const recap=v=>`<article class="ficha-readonly">${reportOverview(v)} · Afastado · ${escapeHtml(v.afastado||'—')} · Apoio · ${escapeHtml(v.apoioLideranca||'—')} · ${formatIsoDate(v.contatoData)}<div>${escapeHtml(v.acoes)} · ${escapeHtml(v.proximosPassos)}</div><small>${escapeHtml(v.updatedBy||v.createdBy)} · ${new Date(v.updatedAt||v.createdAt).toLocaleString('pt-BR')}</small></article>`;
 const modal=nBox('reportOverlay',who.name+' · '+(t?coordName(t):'Arquivo anterior'),`<strong>${formatMonthKey(m)} · ${simple?'Acompanhamento simplificado':'Relatório mensal'}</strong>
 <p class="safety-note">${rights.edit?'Registre apenas ações de cuidado. Não inclua confissões, questões de saúde ou detalhes familiares.':'Somente leitura. Após o dia 5 do mês seguinte, apenas a liderança geral pode corrigir.'}</p>
 ${rights.edit?`<form id="repForm" class="ficha-grid">
 ${simple?'':field('servindo','Serve regularmente?')+field('frequentaCultos','Frequenta os cultos?')+field('emCelula','Participa de célula?',who.hasCell==null?'':who.hasCell?'sim':'nao')+field('afastado','Está afastado?','nao')}
 ${field('contato','Houve contato individual?')}
 ${nInput('Data do contato','contatoData',r.contatoData,'date',`min="${m}-01" max="${end<todayIso()?end:todayIso()}"`)}
 ${field('apoioLideranca','Necessita de apoio reservado?')}
 <label class="ficha-field full">Ações realizadas<textarea name="acoes" maxlength="300">${escapeHtml(r.acoes)}</textarea></label>
 <label class="ficha-field full">Próximos passos<textarea name="proximosPassos" maxlength="300">${escapeHtml(r.proximosPassos)}</textarea></label>
 <button class="primary-button full">Salvar relatório</button></form>`:old?recap(old):'Pendente'}
 ${r.revisions?.length?`<details><summary>Versões anteriores (${r.revisions.length})</summary>${r.revisions.slice().reverse().map(recap).join('')}</details>`:''}`);
 const form=modal.querySelector('form');if(!form)return;
 const sync=()=>{const d=form.elements.contatoData;d.required=form.elements.contato.value==='sim';d.disabled=!d.required;d.parentElement.style.display=d.required?'grid':'none';};
 form.elements.contato.onchange=sync;sync();
 form.onsubmit=async e=>{
  e.preventDefault();
  const rightsNow=reportRights(id,m,t);
  if(!rightsNow.edit||simple!==rightsNow.simple||getServoReport(id,m,t)?.updatedAt!==old?.updatedAt)return alert('O registro mudou. Reabra o relatório.');
  const values={contatoData:'',...Object.fromEntries(new FormData(form))};
  if(simple)values.afastado='sim';
  const {revisions=[],...prior}=r;
  const report={id:r.id||id+'_'+m+'_'+t,userId:id,userName:who.name,month:m,coordinationId:t,simple,...values,
    createdBy:r.createdBy||currentUser.name,createdAt:r.createdAt||Date.now(),updatedBy:currentUser.name,updatedById:currentUser.id,updatedAt:Date.now(),revisions:old?[...revisions,prior]:[]};
  if(!(await submitWrite(form,null,()=>saveItem(SERVO_REPORTS_COLLECTION,report))))return;
  const f=rawFile(id),p=openPeriod(f,t);
  if(p&&m>=(p.start||p.knownFrom).slice(0,7)){
   if(values.apoioLideranca==='sim')p.care=true;
   p.lastContact=getAll(SERVO_REPORTS_COLLECTION,[]).filter(v=>v.userId===id&&v.coordinationId===t&&v.contatoData>=(p.start||p.knownFrom)).map(v=>v.contatoData).sort().pop()||'';
  }
  recordNext(f,(old?'Correção':'Registro')+' do relatório de '+formatMonthKey(m),t);
  storeNext(f);modal.remove();renderServoReports();renderServoFichas();
  if(elNext('fichaOverlay'))openServoFicha(id,t);
  toast('Relatório salvo.','success');
 };
}

