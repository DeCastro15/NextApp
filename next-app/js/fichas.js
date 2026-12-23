// Next · ficha do servo e status ministerial
// Arquivo carregado por next.html; a ordem dos <script> importa.

// ══════════════════════════════════════════════════
//  FICHA DO SERVO + STATUS MINISTERIAL
//  Dados da ficha ficam em `next_servo_files` (1 registro por servo, id = id do usuário).
//  A ficha é única e compartilhada entre as coordenações do servo; o histórico mostra quem alterou.
//  Telefone, aniversário e foto continuam vindo do Perfil do próprio servo.
// ══════════════════════════════════════════════════
const SERVO_FILES_COLLECTION = 'next_servo_files';

const SERVO_STATUS = {
  ativo:      { label: 'Ativo',                    color: '#059669', bg: 'rgba(16,185,129,0.12)',  help: 'Servindo normalmente e disponível para escala.' },
  integracao: { label: 'Em integração',            color: '#2f73f8', bg: 'rgba(47,115,248,0.12)',  help: 'Novo servo em processo de adaptação.' },
  afastado:   { label: 'Temporariamente afastado', color: '#b45309', bg: 'rgba(251,191,36,0.18)',  help: 'Fora das escalas por um período definido.' },
  inativo:    { label: 'Inativo',                  color: '#6b7280', bg: 'rgba(107,114,128,0.15)', help: 'Não está servindo atualmente.' },
};

const SERVO_FILE_DEFAULTS = {
  status: 'ativo',
  awayUntil: '',
  needsFollowUp: false,
  role: '',
  joinedAt: '',
  lastFollowUp: '',
  inCell: '',          // '' = não informado | 'sim' | 'nao'
  cellId: '',
  cellName: '',
  cellLeader: '',
  guardianName: '',
  guardianPhone: '',
  history: [],
};

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatIsoDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).split('-');
  return y && m && d ? `${d}/${m}/${y}` : '—';
}

// T06–T08. Uma ficha por pessoa, períodos independentes e histórico imutável pela interface.
const elNext = id => document.getElementById(id);
const personNext = id => getUsers().find(u=>u.id===id);
const teamLabel = id => escapeHtml(coordName(id));
const uidNext = () => Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const isoLocal = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function ageNext(birth, fallback='') {
  if(!birth) return fallback;
  const now=todayIso();
  return +now.slice(0,4)-Number(birth.slice(0,4))-(now.slice(5)<birth.slice(5)?1:0);
}
function recordNext(f,text,coordinationId='',scope='team'){
  f.history.push({at:Date.now(),by:currentUser.name,byId:currentUser.id,text,coordinationId,scope});
}
function storeNext(f) {
  return saveItem(SERVO_FILES_COLLECTION,{...f,updatedAt:Date.now(),updatedBy:currentUser.name});
}
function rawFile(id){
  const row=dbApi.getOne(SERVO_FILES_COLLECTION,id);
  const f={...SERVO_FILE_DEFAULTS,history:[],periods:[],leaves:[],notices:[],...(row||{}),id};
  // Ficha gravada em formato antigo: listas ausentes viram listas vazias.
  for(const k of ['history','periods','leaves','notices'])if(!Array.isArray(f[k]))f[k]=[];
  return f;
}
function openPeriod(f,team){return f.periods.find(p=>p.team===team&&!p.end);}
function mayReadFile(id){
  const a=getMinistryAccess();
  return ['geral','pastoral'].includes(a.level) || (a.level==='coordenacao' && visibleServants(a).some(u=>u.id===id));
}
// Atualiza fichas em formato antigo. Só a liderança geral grava fichas e cadastros de outras
// pessoas; para os demais o servidor recusaria cada gravação (e a ficha ausente já abre vazia).
function migrateRecords(){
  if(!canManage()) return;
  for(const u of getUsers()){
    const f=rawFile(u.id);
    if(f.schema===8) continue;
    if(u.role==='jovem'&&(u.responsible||f.guardianName)&&!u.guardianState&&!u.guardianId)
      saveItem('next_users',{id:u.id,guardianState:'pending'});
    const patch={};
    for(const [k,v] of Object.entries({responsible:f.guardianName,guardianPhone:f.guardianPhone,cellId:f.cellId,cellName:f.cellName}))
      if(v && !u[k]) patch[k]=v;
    if(u.hasCell==null && f.inCell) patch.hasCell=f.inCell==='sim';
    if(!u.guardianState && u.id==='usr_7' && u.responsible==='Ana Costa' && !u.guardianId && personNext('usr_11')?.childName===u.name)
      Object.assign(patch,{guardianId:'usr_11',guardianState:'confirmed'});
    if(Object.keys(patch).length) saveItem('next_users',{id:u.id,...patch});
    if(!u.hasServo && !dbApi.getOne(SERVO_FILES_COLLECTION,u.id))continue;
    const active=(u.hasServo?servantCoordIds(u):[]).filter(t=>getCoordinations().some(c=>c.id===t));
    for (const team of active){
      const period={id:uidNext(),team,start:'',knownFrom:todayIso(),status:f.status==='afastado'?'ativo':f.status,
        role:f.role||'',care:active.length===1&&!!f.needsFollowUp,lastContact:f.lastFollowUp||''};
      f.periods.push(period);
      if (f.status==='afastado') f.leaves.push({id:uidNext(),team,periodId:period.id,start:f.joinedAt||todayIso(),until:f.awayUntil||'',legacy:true});
    }
    if(f.needsFollowUp && active.length!==1) f.legacyCare=true;
    f.schema=8;
    storeNext(f);
  }
}
function changeTeams(id,desired,approved=false){
  const u=personNext(id),f=rawFile(id);
  if(!u) return false;
  const before=servantCoordIds(u),after=[...new Set(desired)];
  const added=after.filter(t=>!before.includes(t)),removed=before.filter(t=>!after.includes(t));
  if([...added,...removed].some(t=>!canEditCoordination(t)||!getCoordinations().some(c=>c.id===t))) return false;
  if(!canManage() && added.some(t=> !approved || !getAll('next_applications',[]).some(a=>a.userId===id&&a.dept===t&&a.status==='pending'))) return false;
  if(!added.length&&!removed.length)return true;
  for(const team of removed){
    const p=openPeriod(f,team);
    if(!p)continue;
    p.end=todayIso();p.closedAt=Date.now();
    for(const n of f.notices) if(n.periodId===p.id&&!n.decision)n.decision='encerrado';
    for(const a of f.leaves) if(a.periodId===p.id&&!a.closed)a.closed=todayIso();
    recordNext(f,'Saída de '+coordName(team),team);
  }
  for(const team of added){
    const returning=f.periods.some(p=>p.team===team);
    f.periods.push({id:uidNext(),team,start:todayIso(),knownFrom:todayIso(),role:'',status:'ativo',care:false});
    recordNext(f,(returning?'Retorno a ':'Entrada em ')+coordName(team),team);
  }
  if(added.length && removed.length)recordNext(f,'Transferência de '+removed.map(coordName).join(', ')+' para '+added.map(coordName).join(', '),'','general');
  for(const a of getAll('next_applications',[]).filter(a=>a.userId===id&&a.status==='pending'&&[...added,...removed].includes(a.dept)))
    saveItem('next_applications',{...a,status:'resolved'});
  f.schema=8;
  storeNext(f);
  saveItem('next_users',{id,hasServo:!!after.length,servoType:after});
  if(id===currentUser.id){Object.assign(currentUser,{hasServo:!!after.length,servoType:after});authApi.updateSession({hasServo:!!after.length,servoType:after});setupPermissions();}
  return true;
}
function liveLeave(a,date=todayIso()){
  return a.start<=date && (!a.until||date<=a.until) && (!a.closed||date<a.closed);
}
function leaveFor(f,p,date=todayIso()){
  return f.leaves.find(a=>liveLeave(a,date)&&(a.global||a.periodId===p?.id));
}
function stateNext(f,p){
  return !p?'inativo':leaveFor(f,p)?'afastado':p.status;
}
function notifyNext(f,source,target,kind){
  f.notices.push({id:uidNext(),source:source.id,team:target.team,periodId:target.id,kind,at:Date.now(),by:currentUser.name});
}
function beginLeave(f,team,until,reply=false){
  const global=!team,p=openPeriod(f,team);
  if((global?!canManage():!p||!canEditCoordination(team))||!until||until<todayIso())return false;
  if(f.leaves.some(a=>liveLeave(a)&&(global?a.global:a.global||a.periodId===p.id)))return false;
  const a={id:uidNext(),team,global,periodId:p?.id,start:todayIso(),until};
  f.leaves.push(a);
  recordNext(f,(global?'Afastamento geral':'Afastamento')+' até '+formatIsoDate(until),team,global?'common':'team');
  if(!reply)for(const other of f.periods.filter(o=>!o.end&&o.team!==team)){
    notifyNext(f,a,other,global?'info':'choice');
  }
  storeNext(f);return true;
}
function stopLeave(f,a){
  if(!a || (a.global?!canManage():!canEditCoordination(a.team)))return;
  a.closed=todayIso();
  recordNext(f,a.global?'Fim do afastamento geral':'Retorno do afastamento',a.team,a.global?'common':'team');
  storeNext(f);
}
function answerLeave(id,nid,answer){
  const f=rawFile(id),n=f.notices.find(x=>x.id===nid);
  if(!n||n.decision||!canEditCoordination(n.team)||openPeriod(f,n.team)?.id!==n.periodId)return;
  const a=f.leaves.find(x=>x.id===n.source);
  if(!a||!liveLeave(a)||!(a.global?['ciente']:['sim','nao']).includes(answer))return;
  if(answer==='sim'&&!beginLeave(f,n.team,a.until,true))return;
  n.decision=answer;n.answeredAt=Date.now();n.answeredBy=currentUser.id;
  recordNext(f,answer==='sim'?'Afastamento aceito':answer==='nao'?'Afastamento não adotado':'Ciência do afastamento geral',n.team);
  storeNext(f);renderNotices();renderServoFichas();
}
function renderNotices(){
  const root=elNext('teamNotices');if(!root)return;
  const rows=[];
  for(const u of visibleServants()){
    const f=rawFile(u.id);
    for(const n of f.notices){
      const a=f.leaves.find(x=>x.id===n.source);
      if(!canEditCoordination(n.team)||n.decision||!a||!liveLeave(a)||openPeriod(f,n.team)?.id!==n.periodId)continue;
      const covered=leaveFor(f,openPeriod(f,n.team));
      if(covered&&!a.global)continue;
      const button=(key,text)=>`<button type="button" class="ficha-chip" data-reply="${key}">${text}</button>`;
      rows.push(`<article class="ficha-readonly" data-id="${escapeHtml(u.id)}" data-note="${n.id}">
        <strong>${teamLabel(n.team)} · ${escapeHtml(u.name)}</strong>
        ${a.global?'A liderança geral suspendeu as escalas em todas as equipes':teamLabel(a.team)+' comunicou um afastamento'} até ${formatIsoDate(a.until)}.
        <div>${a.global?button('ciente','Estou ciente'):button('sim','Afastar também')+button('nao','Manter na equipe')}</div></article>`);
    }
  }
  root.innerHTML=rows.length?`<h3>Avisos de afastamento</h3>${rows.join('')}`:'';
  root.onclick=e=>{const b=e.target.closest('[data-reply]');if(b){const d=b.closest('article').dataset;answerLeave(d.id,d.note,b.dataset.reply);}};
  const badge=elNext('noticeCount');if(badge)badge.textContent=rows.length?' ('+rows.length+')':'';
}
function getServoFile(id,team=''){
  const f=rawFile(id),u=personNext(id)||{},vis=visibleCoordIds();
  const list=f.periods.filter(p=>!p.end&&vis.includes(p.team)&&(!team||team===p.team));
  const statuses=list.map(p=>stateNext(f,p));
  const status=['ativo','integracao','afastado','inativo'].find(k=>statuses.includes(k))||'inativo';
  return {...f,status,needsFollowUp:list.some(p=>p.care)||(!!f.legacyCare&&['geral','pastoral'].includes(getMinistryAccess().level)),
    inCell:u.hasCell==null?'':u.hasCell?'sim':'nao',cellName:u.cellName||'',cellId:u.cellId||''};
}
function isServoSchedulable(id,team){
  const f=rawFile(id),p=openPeriod(f,team);
  return !!p && ['ativo','integracao'].includes(stateNext(f,p)) && !isServoBlocked(id);
}
function savePersonal(id,patch,own=false){
  const user=personNext(id);
  if(!user || !(own?id===currentUser.id:canManage()||canEditServo(user)))return;
  // Foto nova (data URL): no modo real vai para o Supabase Storage, fora do cadastro.
  if(!USE_MOCK_DB&&String(patch.photo||'').startsWith('data:')&&(own||canManage())){
    const image=patch.photo;patch={...patch};delete patch.photo;
    dbApi.uploadPhoto(id,image).then(url=>{
      if(id===currentUser.id){currentUser.photo=url;authApi.updateSession({photo:url});applyProfile(getProfileFromStorage());}
      renderServoFichas();toast('Foto atualizada.','success');
    }).catch(e=>{console.error('[foto]',e);toast('Não foi possível enviar a foto. Tente outra imagem.','error');});
  }
  const allowed=own?['phone']:['phone','cellId','cellName','hasCell'];
  if(own||canManage())allowed.push('name','photo','birthday','age','city','responsible','guardianPhone','guardianEmail');
  const changes=Object.fromEntries(Object.entries(patch).filter(([k,v])=>allowed.includes(k)&&user[k]!==v));
  if(!Object.keys(changes).length)return;
  const f=rawFile(id);
  if(['guardianPhone','responsible','guardianEmail'].some(k=>k in changes && (user[k]||'')!==changes[k])){
    changes.guardianId=null;changes.guardianState=(changes.responsible??user.responsible)?'pending':'';
    recordNext(f,'Indicação de responsável atualizada','','general');
  }
  if('cellId' in changes||'hasCell' in changes)recordNext(f,'Célula • '+(user.cellName||'sem vínculo')+' → '+(changes.cellName??user.cellName??'sem vínculo'),'','common');
  const fields=Object.keys(changes).map(k=>({photo:'foto',phone:'telefone',birthday:'aniversário',age:'idade',name:'nome',city:'cidade',responsible:'responsável',guardianPhone:'telefone do responsável',guardianEmail:'e-mail do responsável'})[k]).filter(Boolean).join(', ');if(fields)recordNext(f,'Cadastro atualizado • '+fields,'','common');
  f.schema=8;storeNext(f);
  const before=Object.fromEntries(Object.keys(changes).map(k=>[k,currentUser[k]]));
  const saving=saveItem('next_users',{id,...changes});
  localStorage.removeItem('nextYouthProfile:'+id);
  if(id===currentUser.id){
    Object.assign(currentUser,changes);authApi.updateSession(changes);
    return saving.then(saved=>{
      if(saved===null){Object.assign(currentUser,before);authApi.updateSession(before);}
      return saved;
    });
  }
  return saving;
}
function renderGuardians(){
  const root=elNext('guardianRequests');if(!root||!canManage())return;
  const users=getUsers(),parents=users.filter(u=>u.role==='responsavel');
  const pending=users.filter(u=>u.guardianState==='pending');
  root.innerHTML='<h3>Confirmação de responsáveis</h3>'+(pending.map(u=>`<article class="ficha-readonly" data-child="${escapeHtml(u.id)}"><strong>${escapeHtml(u.name)}</strong>
    ${escapeHtml([u.responsible,u.guardianPhone,u.guardianEmail].filter(Boolean).join(' · '))}
    <label class="ficha-field">Conta confirmada pela liderança<select><option value="">Selecione após conferir os dados</option>${parents.map(p=>`<option value="${escapeHtml(p.id)}">${escapeHtml(p.name+' · '+p.email)}</option>`).join('')}</select></label>
    <div><button class="ficha-chip" type="button" data-action="confirm">Confirmar vínculo</button><button class="ficha-chip" type="button" data-action="reject">Recusar</button></div></article>`).join('')||'<p class="safety-note">Nenhum vínculo pendente.</p>');
  root.onclick=e=>{
    const btn=e.target.closest('[data-action]');if(!btn||!canManage())return;
    const card=btn.closest('article'),id=card.dataset.child,parent=card.querySelector('select').value,ok=btn.dataset.action==='confirm';
    if(ok&&personNext(parent)?.role!=='responsavel')return toast('Escolha uma conta de responsável.','warn');
    if(personNext(id)?.guardianState!=='pending')return;
    saveItem('next_users',{id,guardianState:ok?'confirmed':'rejected',guardianId:ok?parent:null});
    const f=rawFile(id);recordNext(f,ok?'Responsável confirmado':'Indicação de responsável recusada','','general');storeNext(f);
    renderGuardians();
  };
}

// Indicadores individuais. Cancelamentos não contam; a taxa considera só as escalas confirmadas.
function getServoStats(userId,vis=visibleCoordIds(),range=null){
  // range opcional { from, to } em AAAA-MM-DD: limita às escalas do período.
  const scales = getAll('next_scales', []).filter(s => vis.includes(s.dept) &&
    (!range || ((iso => iso && iso >= range.from && iso <= range.to)(scaleIso(s)))));
  const ids = new Set(scales.map(s => s.id));
  const att = getAll('next_attendance', []).filter(a => a.userId === userId && ids.has(a.scaleId) && attStatus(a) !== 'cancelado');
  const served = att.filter(a => attStatus(a) === 'serviu').length;
  const justified = att.filter(a => attStatus(a) === 'justificada').length;
  const absences = att.length - served;
  const rate = att.length ? Math.round((served / att.length) * 100) : null;
  const assigned = scales.filter(s => s.assignments?.some(a => a.userId === userId)).length;
  const occurrences = getOccurrences(userId).length;
  return { served, absences, justified, unjustified: absences - justified, rate, assigned, occurrences };
}

// Cultos de um servo nas equipes visíveis. Por data: serviu (escala) > cultuou (chamada da equipe) > faltou.
// Ausência na escala conta como falta no culto; cancelamentos não contam.
// Marcas de culto por pessoa e data: { userId: { iso: [{ kind, note }] } }.
// Escala vale como "serviu" ou falta; a chamada da equipe vale como "cultuou" ou falta.
function collectCultoMarks(vis = visibleCoordIds(), onlyUserId = '') {
  const scales = new Map(getAll('next_scales', []).filter(s => vis.includes(s.dept)).map(s => [s.id, s]));
  const out = {};
  const mark = (userId, iso, kind, note = '') => {
    if (!iso) return;
    ((out[userId] ||= {})[iso] ||= []).push({ kind, note });
  };
  getAll('next_attendance', []).forEach(a => {
    if (onlyUserId && a.userId !== onlyUserId) return;
    if (a.kind === 'culto') {
      if (vis.includes(a.dept)) mark(a.userId, a.serviceDate, a.status === 'presente' ? 'cultuou' : 'faltou');
      return;
    }
    const scale = scales.get(a.scaleId), st = attStatus(a);
    if (!scale || st === 'cancelado') return;
    mark(a.userId, scaleIso(scale), st === 'serviu' ? 'serviu' : 'faltou', st === 'serviu' ? '' : 'escalado · ' + ATT_STATUS[st].label.toLowerCase());
  });
  return out;
}

// No mesmo culto vale o melhor registro: serviu > cultuou > faltou.
function cultoKindOf(marks) {
  return ['serviu', 'cultuou', 'faltou'].find(k => marks.some(m => m.kind === k));
}

function getCultoSummary(userId, vis = visibleCoordIds()) {
  const byDate = collectCultoMarks(vis, userId)[userId] || {};
  const out = { faltou: [], cultuou: [], serviu: [] };
  Object.entries(byDate).forEach(([iso, marks]) => {
    const kind = cultoKindOf(marks);
    out[kind].push({ iso, note: kind === 'faltou' ? (marks.find(m => m.note)?.note || '') : '' });
  });
  Object.values(out).forEach(list => list.sort((a, b) => b.iso.localeCompare(a.iso)));
  return out;
}

// "Faltou x cultos | Cultuou em y cultos | Serviu em z cultos": cada item abre as datas.
function cultoSummaryHtml(summary) {
  const plural = n => `${n} ${n === 1 ? 'culto' : 'cultos'}`;
  const item = (list, label) => `<details><summary>${label}</summary>${list.length
    ? `<ul>${list.map(x => `<li>${formatIsoDate(x.iso)}${x.note ? ` · ${escapeHtml(x.note)}` : ''}</li>`).join('')}</ul>`
    : '<ul><li>Nenhuma data.</li></ul>'}</details>`;
  return `<div class="culto-summary">${item(summary.faltou, 'Faltou ' + plural(summary.faltou.length))}${
    item(summary.cultuou, 'Cultuou em ' + plural(summary.cultuou.length))}${
    item(summary.serviu, 'Serviu em ' + plural(summary.serviu.length))}</div>`;
}

function servoStatusBadge(status) {
  const s = SERVO_STATUS[status] || SERVO_STATUS.ativo;
  return `<span class="occurrence-badge" style="background:${s.bg};color:${s.color};border:1px solid ${s.color}33;">${escapeHtml(s.label)}</span>`;
}

function servoFollowUpBadge() {
  return `<span class="occurrence-badge" style="background:rgba(251,191,36,0.16);color:#92400e;border:1px solid rgba(251,191,36,0.45);">🤝 Necessita de acompanhamento</span>`;
}

function servoAvatarHtml(user, size = 44) {
  const base = `width:${size}px;height:${size}px;border-radius:50%;flex-shrink:0;`;
  if (user.photo) {
    return `<img src="${escapeHtml(user.photo)}" alt="" style="${base}object-fit:cover;">`;
  }
  return `<span style="${base}display:grid;place-items:center;background:var(--blue);color:#fff;font-weight:900;font-size:${Math.round(size * 0.36)}px;">${escapeHtml(initials(user.name))}</span>`;
}

// Nomes de quem coordena cada coordenação do servo (para exibição)
function servantCoordinatorsText(user) {
  const users = getUsers();
  return servantCoordIds(user).filter(id => visibleCoordIds().includes(id)).map(id => {
    const c = getCoordinations().find(x => x.id === id);
    const names = (c?.coordinatorIds || []).map(uid => users.find(u => u.id === uid)?.name).filter(Boolean);
    return `${coordName(id)}: ${names.length ? names.join(' e ') : 'sem coordenador'}`;
  });
}

// Injeta CSS da ficha uma única vez
(function injectFichaStyles() {
  if (document.getElementById('ficha-styles')) return;
  const style = document.createElement('style');
  style.id = 'ficha-styles';
  style.textContent = `
    .ficha-card { display:flex; align-items:center; gap:12px; width:100%; text-align:left;
      padding:12px 14px; border:1px solid var(--line); border-radius:10px;
      background:var(--surface); color:var(--ink); font-family:inherit; cursor:pointer; transition:border-color 150ms; }
    .ficha-card:hover { border-color:var(--blue); }
    .ficha-chip { display:inline-flex; align-items:center; gap:6px; padding:6px 10px; border:1px solid var(--line);
      border-radius:99px; background:var(--surface); color:var(--ink); font-family:inherit; font-size:0.78rem; font-weight:700; cursor:pointer; }
    .ficha-chip:hover { border-color:var(--blue); }
    .ficha-field { display:grid; gap:6px; font-weight:700; font-size:0.84rem; }
    .ficha-field input, .ficha-field select {
      border:1.5px solid var(--line); border-radius:8px; padding:10px 12px; min-height:42px;
      background:var(--surface); color:var(--ink); font-family:inherit; font-size:0.9rem; font-weight:500; width:100%; }
    .ficha-field input:disabled, .ficha-field select:disabled, .ficha-field textarea:disabled { opacity:0.65; cursor:not-allowed; }
    .ficha-overlay { position:fixed; inset:0; z-index:9000; background:rgba(8,12,24,0.6);
      display:flex; align-items:flex-end; justify-content:center; padding:0; }
    .ficha-modal { width:min(640px,100%); max-height:92vh; overflow-y:auto; background:var(--surface);
      color:var(--ink); border-radius:16px 16px 0 0; padding:20px 18px 28px; }
    @media (min-width:700px) {
      .ficha-overlay { align-items:center; padding:20px; }
      .ficha-modal { border-radius:16px; }
    }
    .ficha-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
    .ficha-grid .full { grid-column:1 / -1; }
    @media (max-width:520px) { .ficha-grid { grid-template-columns:1fr; } }
    .ficha-readonly { border:1px solid var(--line); border-radius:10px; padding:12px 14px; background:var(--surface); display:grid; gap:6px; font-size:0.86rem; }
    .ficha-readonly span { color:var(--muted); font-weight:700; }
    .ficha-history-item { padding:8px 0; border-top:1px solid var(--line); font-size:0.82rem; }
    .ficha-history-item small { display:block; color:var(--muted); margin-top:2px; }
  `;
  document.head.appendChild(style);
})();

// ── Lista de fichas (aba "Fichas" da Área dos Servos) ──
function renderServoFichas() {
  const listEl = document.getElementById('fichasList');
  const summaryEl = document.getElementById('fichasSummary');
  if (!listEl) return;

  const access = getMinistryAccess();
  if (!access.level) {
    listEl.innerHTML = `<p class="safety-note">Você não tem acesso às fichas.</p>`;
    return;
  }

  const statusSel = document.getElementById('fichasFilterStatus');
  const areaSel = document.getElementById('fichasFilterArea');
  const searchEl = document.getElementById('fichasSearch');
  const sortSel = document.getElementById('fichasSort');

  // Liga os filtros uma única vez
  if (statusSel && !statusSel._bound) {
    statusSel._bound = true;
    statusSel.innerHTML = `<option value="">Todos os status</option>` +
      Object.entries(SERVO_STATUS).map(([k, v]) => `<option value="${k}">${escapeHtml(v.label)}</option>`).join('') +
      `<option value="__followup">Necessita de acompanhamento</option>`;
    if (sortSel) sortSel.innerHTML = PEOPLE_SORT_OPTIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
    [statusSel, areaSel, sortSel].forEach(el => el?.addEventListener('change', renderServoFichas));
    searchEl?.addEventListener('input', renderServoFichas);
    listEl.addEventListener('click', (e) => {
      const card = e.target.closest('[data-ficha-user]');
      if (card) openServoFicha(card.dataset.fichaUser,areaSel?.value);
    });
  }

  // Filtro de área sempre refeito (coordenações podem mudar)
  if (areaSel) {
    const current = areaSel.value;
    const vis = visibleCoordIds(access);
    areaSel.innerHTML = `<option value="">Todas as áreas</option>` +
      getCoordinations().filter(c => vis.includes(c.id))
        .map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    if ([...areaSel.options].some(o => o.value === current)) areaSel.value = current;
  }

  const archive=elNext('archiveList');
  const past=['geral','pastoral'].includes(access.level)?getUsers().filter(u=>!u.hasServo&&rawFile(u.id).periods.length):[];
  archive.innerHTML=past.length?`<details><summary>Fichas arquivadas (${past.length})</summary>${past.map(u=>nBtn(escapeHtml(u.name),`data-archive="${escapeHtml(u.id)}"`)).join(' ')}</details>`:'';
  archive.onclick=e=>{if(e.target.dataset.archive)openServoFicha(e.target.dataset.archive);};
  const servants = visibleServants(access).filter(u=>!areaSel?.value||servantCoordIds(u).includes(areaSel.value));
  const files = Object.fromEntries(servants.map(u => [u.id, getServoFile(u.id,areaSel?.value||'')]));
  const reportedNow = reportKeySet(currentMonthKey());
  const vis = visibleCoordIds(access);

  // Resumo
  if (summaryEl) {
    const count = (fn) => servants.filter(u => fn(files[u.id])).length;
    const chip = (num, label, color) => `
      <div class="servo-stat-card">
        <div class="stat-num" style="color:${color};">${num}</div>
        <div class="stat-label">${label}</div>
      </div>`;
    summaryEl.innerHTML =
      chip(servants.length, 'Cadastrados', 'var(--blue)') +
      chip(count(f => f.status === 'ativo'), 'Ativos', '#10b981') +
      chip(count(f => f.needsFollowUp), 'Acompanhar', '#b45309') +
      chip(count(f => f.inCell === 'nao'), 'Sem célula', '#dc2626');
  }

  // Filtros
  const fStatus = statusSel?.value || '';
  const fArea = areaSel?.value || '';
  const term = (searchEl?.value || '').trim().toLowerCase();

  const filtered = sortPeople(servants, sortSel?.value).filter(u => {
    const f = files[u.id];
    if (fStatus === '__followup' && !f.needsFollowUp) return false;
    if (fStatus && fStatus !== '__followup' && f.status !== fStatus) return false;
    if (fArea && !servantCoordIds(u).includes(fArea)) return false;
    if (term && !String(u.name || '').toLowerCase().includes(term)) return false;
    return true;
  });

  listEl.innerHTML = filtered.map(u => {
    const f = files[u.id];
    const stats = getServoStats(u.id);
    const cellLabel = f.inCell === 'sim' ? `Célula: ${escapeHtml(f.cellName || 'Sim')}`
                    : f.inCell === 'nao' ? 'Sem célula' : 'Célula não informada';
    const pending = f.status !== 'inativo' &&
      servantCoordIds(u).some(cid => vis.includes(cid)&&(!fArea||fArea===cid)&&openPeriod(f,cid)?.status!=='inativo' && !isReported(reportedNow, u.id, cid));
    return `
      <button type="button" class="ficha-card" data-ficha-user="${escapeHtml(u.id)}">
        ${servoAvatarHtml(u)}
        <span style="flex:1;min-width:0;display:grid;gap:4px;">
          <strong style="font-size:0.95rem;">${escapeHtml(u.name)}</strong>
          <span style="font-size:0.76rem;color:var(--blue);font-weight:700;">${escapeHtml(formatServoType(u.servoType))}</span>
          <span style="display:flex;flex-wrap:wrap;gap:6px;">
            ${servoStatusBadge(f.status)}
            ${f.needsFollowUp ? servoFollowUpBadge() : ''}
            ${isAlmostDeep(u) ? almostDeepBadge() : ''}
            ${pending ? '<span class="occurrence-badge" style="background:rgba(107,114,128,0.12);color:var(--muted);border:1px solid var(--line);">📝 Relatório pendente</span>' : ''}
          </span>
          <span style="font-size:0.76rem;color:var(--muted);">${cellLabel}${stats.rate !== null ? ` · Presença ${stats.rate}%` : ''}</span>
        </span>
        <span aria-hidden="true" style="color:var(--muted);font-size:1.2rem;">›</span>
      </button>`;
  }).join('') || `<p class="safety-note">Nenhum servo encontrado com esses filtros.</p>`;
}

// ── Ficha individual (modal) ──
function nInput(label,key,val='',type='text',attrs=''){
 return `<label class="ficha-field">${label}<input name="${key}" type="${type}" value="${escapeHtml(val)}" ${attrs}></label>`;
}
function nBtn(label,attrs=''){return `<button type="button" class="ficha-chip" ${attrs}>${label}</button>`;}
function nBox(id,title,html){
 elNext(id)?.remove();
 const box=document.createElement('div');box.className='ficha-overlay';box.id=id;
 box.innerHTML=`<section class="ficha-modal nx-stack" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}"><header style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2 style="font-size:1.2rem">${escapeHtml(title)}</h2>${nBtn('Fechar','data-close')}</header>${html}</section>`;
 document.body.appendChild(box);
 const close=()=>box.remove();
 box.querySelector('[data-close]').onclick=close;
 box.onclick=e=>{if(e.target===box)close();};
 box.onkeydown=e=>{if(e.key==='Escape')close();};
 box.querySelector('[data-close]').focus();
 return box;
}
function nextCell(u){
 const cell=(window.NEXT_CELLS||[]).find(c=>c.id===u.cellId);
 return cell?[cell.name,NextCells.leaderNames(cell)].join(' · '):u.cellName||(u.hasCell?'Participa · célula a confirmar':u.hasCell===false?'Sem célula':'Não informada');
}
function myMinistry(){
 const u=personNext(currentUser.id),root=elNext('stab-meu-ministerio');
 if(!u||!hasTeam(u)||!root)return;
 const f=rawFile(u.id),events=scaleEvents();
 const assignments=getAll('next_scales',[]).filter(s=>servantCoordIds(u).includes(s.dept)&&s.assignments.some(a=>a.userId===u.id));
 root.innerHTML=`<div class="nx-stack">
 <article class="ficha-readonly">${servoAvatarHtml(u,64)}<strong>${escapeHtml(u.name)}</strong>
 ${escapeHtml([u.phone,formatIsoDate(u.birthday),u.city].filter(Boolean).join(' · '))}
 <span>Célula · ${escapeHtml(nextCell(u))}</span>
 Entrada no NEXT · ${formatIsoDate(f.joinedAt)}
 ${isServoBlocked(u.id)?'Bloqueio de escala até '+new Date(isServoBlocked(u.id).until).toLocaleDateString('pt-BR'):''}</article>
 ${f.periods.filter(p=>!p.end).map(p=>{
 const stats=getServoStats(u.id,[p.team]);
 const coord=getCoordinations().find(c=>c.id===p.team);
 const names=(coord?.coordinatorIds||[]).map(id=>personNext(id)?.name).filter(Boolean);
 return `<article class="ficha-readonly"><strong>${teamLabel(p.team)} · ${escapeHtml(p.role||'Função a definir')}</strong>
 <span>${servoStatusBadge(stateNext(f,p))} Desde ${formatIsoDate(p.start)}</span>
 Coordenação · ${escapeHtml(names.join(' e ')||'A definir')}
 ${canSeeAttendance()?`<div>${stats.assigned} escala(s) · ${stats.served} presença(s) · ${stats.absences} falta(s) · ${stats.rate==null?'Sem chamadas':stats.rate+'% de presença'}</div>`:''}</article>`;
 }).join('')}
 <h3>Próximas escalas</h3>${assignments.map(s=>({s,ev:events.find(e=>e.id===s.eventId)})).filter(({ev})=>ev&&parseEventDate(ev)>=new Date().setHours(0,0,0,0)).sort((a,b)=>parseEventDate(a.ev)-parseEventDate(b.ev)).map(({s,ev})=>`<article class="ficha-readonly">${escapeHtml(ev.title)} · ${ev.date} ${escapeHtml(ev.month)} · ${escapeHtml(ev.time)}<strong>${teamLabel(s.dept)} · ${escapeHtml(s.assignments.find(a=>a.userId===u.id).functionName)}</strong></article>`).join('')||'Nenhuma escala futura.'}</div>`;
}
function openServoFicha(id,requested){
 if(!mayReadFile(id))return;
 const u=personNext(id);if(!u)return;
 const f=rawFile(id),access=getMinistryAccess(),general=canManage(),vis=visibleCoordIds(access);
 const all=general||access.level==='pastoral';
 const live=f.periods.filter(p=>!p.end),own=live.filter(p=>vis.includes(p.team));
 const p=own.find(x=>x.team===requested)||own[0],team=p?.team;
 const edit=!!p&&canEditCoordination(team),canPersonal=edit||general;
 const cells=window.NEXT_CELLS||[];
 const rep=getAll(SERVO_REPORTS_COLLECTION,[]).filter(r=>r.userId===id).sort((a,b)=>b.month.localeCompare(a.month));
 const automatic=f.leaves.filter(a=>!a.closed&&a.until&&a.until<todayIso()).map(a=>{
    const d=new Date(a.until+'T00:00:00');d.setDate(d.getDate()+1);
    return {at:d.getTime(),by:'Sistema',text:a.global?'Fim do afastamento geral':'Retorno do afastamento',coordinationId:a.team,scope:a.global?'common':'team'};
 });
 const history=[...f.history,...automatic].sort((a,b)=>a.at-b.at).filter(h=>all||h.scope==='common'||(h.coordinationId&&own.some(t=>t.team===h.coordinationId)));
 const periods=f.periods.filter(t=>all||own.some(o=>o.team===t.team));
 const away=f.leaves.find(a=>a.global&&liveLeave(a));
 const local=f.leaves.find(a=>!a.global&&p&&a.periodId===p.id&&liveLeave(a));
 const stats=getServoStats(id,all?vis:own.map(o=>o.team));
 const card=(num,label)=>`<div class="servo-stat-card"><div class="stat-num">${num}</div><div class="stat-label">${label}</div></div>`;
 const status=`<div class="ficha-readonly"><strong>${escapeHtml(live.map(t=>coordName(t.team)).join(' · ')||'Ficha arquivada')}</strong>
 <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${card(stats.served,'Vezes que serviu')}${card(stats.absences,'Ausências em escala')}${card(stats.rate==null?'—':stats.rate+'%','Presença em escala')}</div>
 <small>${stats.assigned} escala(s) atribuída(s)${stats.rate==null?' · sem chamadas registradas':''}</small>
 ${cultoSummaryHtml(getCultoSummary(id,all?vis:own.map(o=>o.team)))}
 ${isServoBlocked(id)?'<strong>Bloqueio em todas as equipes até '+new Date(isServoBlocked(id).until).toLocaleDateString('pt-BR')+'</strong>':''}
 ${away?'<strong>Afastamento geral até '+formatIsoDate(away.until)+'</strong>':''}
 ${all&&f.legacyCare?'<strong>Sinalização anterior sem equipe definida</strong>':''}</div>`;
 const guardian=u.guardianState==='confirmed'?personNext(u.guardianId):null;
 const common=`<article class="ficha-readonly">${servoAvatarHtml(u,60)}
 <div>${escapeHtml(u.phone||'Telefone não informado')} · ${formatIsoDate(u.birthday)} · ${escapeHtml(u.age||'—')} anos</div>
 <div>Responsável · ${escapeHtml(guardian?.name||u.responsible||'—')} · ${escapeHtml(guardian?.phone||u.guardianPhone||'—')} ${u.guardianState==='pending'?'(a confirmar)':''}</div>
 <div>Célula · ${escapeHtml(nextCell(u))}</div>
 Entrada no NEXT · ${formatIsoDate(f.joinedAt)}</article>`;
 const profile=canPersonal?`<details><summary>Editar cadastro compartilhado</summary>
 <form id="nxProfile" class="ficha-grid">
 ${general?nInput('Nome','name',u.name,'text','required')+nInput('Nascimento','birthday',u.birthday,'date','max="'+todayIso()+'"')+
 nInput('Cidade','city',u.city)+nInput('Responsável','responsible',u.responsible)+nInput('Telefone do responsável','guardianPhone',u.guardianPhone,'tel')+nInput('E-mail do responsável','guardianEmail',u.guardianEmail,'email')+
 nInput('Entrada no NEXT','joinedAt',f.joinedAt,'date','max="'+todayIso()+'"')+nInput('Atualizar foto','photo','','file','accept="image/*"'):''}
 ${nInput('Telefone','phone',u.phone,'tel')}
 <label class="ficha-field">Célula<select name="cell"><option value="">Manter como está</option><option value="-">Sem célula</option>${cells.map(c=>`<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}</select></label>
 <button class="primary-button full">Salvar cadastro</button></form></details>`:'';
 const control=p?`<article class="ficha-readonly"><strong>${teamLabel(team)} · ${servoStatusBadge(stateNext(f,p))}</strong>
 <div>Função · ${escapeHtml(p.role||'A definir')} · Ingresso · ${formatIsoDate(p.start)}</div>
 <div>Último contato · ${formatIsoDate(p.lastContact)} ${p.care?servoFollowUpBadge():''}</div>
 ${local?'Afastamento da equipe até '+formatIsoDate(local.until):''}
 ${edit?`<form id="nxTeam" class="ficha-grid">
 ${nInput('Função','role',p.role,'text','maxlength="80"')}
 ${nInput('Ingresso na equipe','start',p.start,'date','max="'+todayIso()+'"'+(p.start?' required':''))}
 <label class="ficha-field">Status da equipe<select name="status">${Object.entries(SERVO_STATUS).filter(([k])=>k!=='afastado').map(([k,v])=>`<option value="${k}" ${k===p.status?'selected':''}>${v.label}</option>`).join('')}</select></label>
 <label><input type="checkbox" name="care" ${p.care?'checked':''}> Acompanhamento reservado</label>
 <button class="primary-button full">Salvar vínculo</button></form>
 ${local?nBtn('Encerrar afastamento da equipe','id="endLocal"'):!away?leaveFormNext('localLeave','Afastar nesta equipe e avisar as demais'):''}
 ${nBtn('Encerrar vínculo com esta equipe','id="exitTeam"')}`:''}</article>`:'';
 const box=nBox('fichaOverlay',u.name,status+common+profile+
 (own.length?`<h3>Vínculos ministeriais</h3><div>${own.map(o=>nBtn(teamLabel(o.team),`data-pick="${escapeHtml(o.team)}" aria-pressed="${o===p}"`)).join(' ')}</div>`:'')+control+
 (general&&live.length?(away?nBtn('Encerrar afastamento geral','id="endGeneral"'):leaveFormNext('generalLeave','Afastar de todas as equipes')):'')+
 (general?`<div>${getCoordinations().filter(c=>!live.some(l=>l.team===c.id)).map(c=>nBtn('+ Incluir em '+teamLabel(c.id),`data-join="${escapeHtml(c.id)}"`)).join(' ')}</div>`:'')+
 `<h3>Relatórios mensais</h3>
 ${own.filter(t=>t.status!=='inativo').map(t=>nBtn(teamLabel(t.team)+' · '+(getServoReport(id,currentMonthKey(),t.team)?'Ver mês atual':'Preencher mês atual'),`data-report="${escapeHtml(t.team)}" data-month="${currentMonthKey()}"`)).join('')}
 ${rep.filter(r=>all||r.coordinationId&&!archivedTeam(r.coordinationId)).map(r=>{
 const mayOpen=all||own.some(t=>t.team===r.coordinationId);
 const label=formatMonthKey(r.month)+' · '+(r.coordinationId?teamLabel(r.coordinationId):'Legado');
 return mayOpen?nBtn(label,`data-report="${escapeHtml(r.coordinationId||'')}" data-month="${escapeHtml(r.month)}"`):
 `<div class="ficha-readonly"><strong>${label} · Resumo</strong>${reportOverview(r)}</div>`;
 }).join('')}
 <h3>Períodos de participação</h3>${periods.slice().reverse().map(o=>`<div class="ficha-history-item">${teamLabel(o.team)} · ${formatIsoDate(o.start)} até ${o.end?formatIsoDate(o.end):'hoje'} · ${escapeHtml(o.role||'Função não informada')}</div>`).join('')}
 <details><summary>Linha do tempo</summary>${history.slice().reverse().map(h=>`<div class="ficha-history-item">${h.coordinationId?teamLabel(h.coordinationId)+' · ':''}${escapeHtml(h.text)}<small>${new Date(h.at).toLocaleString('pt-BR')} · ${escapeHtml(h.by)}</small></div>`).join('')||'Sem alterações.'}</details>`);
 const refresh=()=>{box.remove();renderServoFichas();renderNotices();renderServoReports();renderServoOptions();if(mayReadFile(id))openServoFicha(id,team);};
 box.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>openServoFicha(id,b.dataset.pick));
 box.querySelectorAll('[data-report]').forEach(b=>b.onclick=()=>openServoReport(id,b.dataset.month,b.dataset.report));
 box.querySelectorAll('[data-join]').forEach(b=>b.onclick=()=>{if(changeTeams(id,[...servantCoordIds(personNext(id)),b.dataset.join]))refresh();});
 const bind=(key,fn)=>{const b=box.querySelector('#'+key);if(b)b.onclick=fn;};
 bind('exitTeam',()=>{if(confirm('Encerrar o vínculo com '+coordName(team)+' e preservar o histórico?')){changeTeams(id,servantCoordIds(personNext(id)).filter(t=>t!==team));refresh();}});
 for(const [key,global] of [['generalLeave',true],['localLeave',false]]){
  const form=box.querySelector('#'+key);
  if(form)form.onsubmit=e=>{e.preventDefault();if(beginLeave(rawFile(id),global?'':team,form.elements.until.value))refresh();};
 }
 for(const [key,a] of [['endLocal',local],['endGeneral',away]])bind(key,()=>{const fresh=rawFile(id);stopLeave(fresh,fresh.leaves.find(l=>l.id===a.id));refresh();});
 const fm=box.querySelector('#nxTeam');
 if(fm)fm.onsubmit=e=>{
  e.preventDefault();if(!canEditCoordination(team))return;
  const fresh=rawFile(id),period=openPeriod(fresh,team);if(period?.id!==p.id)return;
  const v=Object.fromEntries(new FormData(fm));v.care=!!v.care;
  const previous=fresh.periods.filter(o=>o.team===team&&o.end);
  if(v.start&&previous.some(o=>o.end>v.start))return alert('O ingresso deve ser posterior ao período anterior.');
  for(const [k,label] of Object.entries({role:'Função',status:'Status',start:'Ingresso',care:'Acompanhamento reservado'})){
   if((period[k]??'')===v[k])continue;
   const display=x=>k==='start'?formatIsoDate(x):k==='status'?SERVO_STATUS[x]?.label:k==='care'?(x?'Sim':'Não'):x||'—';
   recordNext(fresh,label+' • '+display(period[k])+' → '+display(v[k]),team);
   period[k]=v[k];
  }
  storeNext(fresh);refresh();
 };
 const form=box.querySelector('#nxProfile');
 if(form)form.onsubmit=async e=>{
   e.preventDefault();const v=Object.fromEntries(new FormData(form));
   const cell=cells.find(c=>c.id===v.cell);
   if(v.cell)Object.assign(v,{cellId:cell?.id||'',cellName:cell?.name||'',hasCell:!!cell});
   delete v.cell;
   if(general){
    if(!canManage())return;
    const photo=v.photo;delete v.photo;
    if(photo?.size){
     if(photo.size>1500000)return alert('Use uma foto de até 1,5 MB.');
     v.photo=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(photo);});
    }
    if(v.birthday){v.age=ageNext(v.birthday);if(v.age<13)return alert('Confira a data de nascimento.');}
    const fresh=rawFile(id);
    if(v.joinedAt!==fresh.joinedAt){fresh.joinedAt=v.joinedAt;recordNext(fresh,'Entrada no NEXT • '+formatIsoDate(v.joinedAt),'','common');storeNext(fresh);}
   }
   savePersonal(id,v);refresh();
 };
}
function leaveFormNext(id,label){
 return `<form id="${id}" class="ficha-readonly">${nInput('Afastar até','until','','date','min="'+todayIso()+'" required')}<button class="ghost-button">${label}</button></form>`;
}

const SERVO_REPORTS_COLLECTION = 'next_servo_reports';

function currentMonthKey() { return todayIso().slice(0, 7); }

function formatMonthKey(key) {
  const [y, m] = String(key).split('-').map(Number);
  const label = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

// Lista de meses (do atual para trás) no formato YYYY-MM
function monthOptions(count = 12) {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}

// O relatório exige uma correspondência exata de pessoa, mês e equipe.
function getServoReport(userId, month, coordId) {
  return getAll(SERVO_REPORTS_COLLECTION, []).find(r =>
    r.userId === userId && r.month === month && (r.coordinationId||'') === coordId) || null;
}

function reportKeySet(month) {
  const set = new Set();
  getAll(SERVO_REPORTS_COLLECTION, []).forEach(r => {
    if (r.month === month && r.coordinationId) set.add(`${r.userId}|${r.coordinationId}`);
  });
  return set;
}

function isReported(set, userId, coordId) {
  return set.has(`${userId}|${coordId}`);
}

function reportStateFor(userId, month, coordId, set) {
  const keys = set || reportKeySet(month);
  if (isReported(keys, userId, coordId)) return 'done';
  return month < currentMonthKey() ? 'late' : 'pending';
}

// Pares (servo × coordenação) que precisam de relatório e que a pessoa pode ver

function reportStateBadge(state) {
  const map = {
    done:    { label: '✓ Realizado', color: '#059669', bg: 'rgba(16,185,129,0.12)' },
    pending: { label: 'Pendente',    color: '#b45309', bg: 'rgba(251,191,36,0.18)' },
    late:    { label: 'Em atraso',   color: '#dc2626', bg: 'rgba(220,38,38,0.12)' },
  };
  const s = map[state] || map.pending;
  return `<span class="occurrence-badge" style="background:${s.bg};color:${s.color};border:1px solid ${s.color}33;">${s.label}</span>`;
}

